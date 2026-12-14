import "server-only";
import type { AiGenerationKind, Prisma } from "@/generated/prisma/client";
import type { Permission } from "@/core/rbac/permissions";
import type { ServiceContext } from "@/server/auth/session";
import { authorize, canMap, requireProject } from "@/server/auth/authorize";
import { logActivity, notify } from "@/server/activity";
import { filterList, orderByFrom, pageWindow, toPage } from "@/server/db/pagination";
import { userRefs } from "@/server/users";
import { ConflictError, NotFoundError, ValidationError } from "@/core/errors";
import type { ListParams } from "@/shared/types";
import { insertTestCase } from "@/modules/test-cases/service";
import {
  draftOutputSchema,
  type AddMessageInput,
  type CreateConversationInput,
  type DraftOutput,
  type RequestGenerationInput,
  type ReviewDraftsInput,
  type UpdateGenerationInput,
  type UsageQuery,
} from "./schemas";

/** Which project permission each kind of AI task needs. */
export const GENERATION_PERMISSION: Record<AiGenerationKind, Permission> = {
  TEST_CASES: "ai:generate_tests",
  EDGE_CASES: "ai:generate_tests",
  DEFECT_DRAFT: "defect:create",
  REGRESSION_SELECTION: "ai:regression_select",
  REQUIREMENT_REVIEW: "ai:quality_check",
  RISK_ANALYSIS: "ai:quality_check",
};

/** Kinds whose output is a list of draft test cases a reviewer can accept. */
const DRAFT_KINDS: AiGenerationKind[] = ["TEST_CASES", "EDGE_CASES"];

// ======================================================================= conversations

async function findConversation(ctx: ServiceContext, conversationId: string) {
  // Conversations are private to the user who started them.
  const c = await ctx.db.aIConversation.findFirst({
    where: { id: conversationId, userId: ctx.actor.userId, deletedAt: null },
  });
  if (!c) throw new NotFoundError("Conversation");
  return c;
}

export async function listConversations(ctx: ServiceContext, params: ListParams = {}) {
  const where: Prisma.AIConversationWhereInput = { userId: ctx.actor.userId, deletedAt: null };
  if (params.q) where.title = { contains: params.q, mode: "insensitive" };
  const projectKey = filterList(params.filters?.project)?.[0];
  if (projectKey) {
    const { project } = await requireProject(ctx, projectKey);
    where.projectId = project.id;
  }
  const { skip, take } = pageWindow(params);
  const [rows, total] = await Promise.all([
    ctx.db.aIConversation.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip,
      take,
      include: {
        project: { select: { key: true, name: true } },
        messages: { orderBy: { createdAt: "desc" }, take: 1, select: { content: true, role: true } },
        _count: { select: { messages: true } },
      },
    }),
    ctx.db.aIConversation.count({ where }),
  ]);
  const items = rows.map((c) => ({
    id: c.id,
    title: c.title,
    project: c.project,
    messageCount: c._count.messages,
    lastMessage: c.messages[0]?.content.slice(0, 200) ?? null,
    updatedAt: c.updatedAt,
  }));
  return toPage(items, total, skip, take);
}

export async function getConversation(ctx: ServiceContext, conversationId: string) {
  const c = await findConversation(ctx, conversationId);
  const [messages, generations, project] = await Promise.all([
    ctx.db.aIMessage.findMany({ where: { conversationId: c.id }, orderBy: { createdAt: "asc" } }),
    ctx.db.aIGeneration.findMany({
      where: { conversationId: c.id },
      orderBy: { createdAt: "asc" },
      select: { id: true, kind: true, status: true, title: true, itemsProduced: true, itemsAccepted: true },
    }),
    c.projectId
      ? ctx.db.project.findFirst({ where: { id: c.projectId }, select: { key: true, name: true } })
      : null,
  ]);
  return {
    id: c.id,
    title: c.title,
    project,
    messages: messages.map((m) => ({
      id: m.id,
      role: m.role,
      content: m.content,
      model: m.model,
      createdAt: m.createdAt,
    })),
    generations,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  };
}

export async function createConversation(ctx: ServiceContext, input: CreateConversationInput) {
  const project = input.projectKey ? (await requireProject(ctx, input.projectKey)).project : null;
  const c = await ctx.db.aIConversation.create({
    data: {
      organizationId: ctx.actor.organizationId,
      projectId: project?.id,
      userId: ctx.actor.userId,
      title: input.title,
      messages: input.message ? { create: [{ role: "USER", content: input.message }] } : undefined,
    },
  });
  return { id: c.id, title: c.title };
}

/**
 * Store the user's message. The assistant reply is produced by the AI worker
 * (the Claude call), which appends an ASSISTANT message with `appendAssistantMessage`.
 */
export async function addMessage(ctx: ServiceContext, input: AddMessageInput) {
  const c = await findConversation(ctx, input.conversationId);
  const m = await ctx.db.$transaction(async (tx) => {
    const msg = await tx.aIMessage.create({
      data: { organizationId: ctx.actor.organizationId, conversationId: c.id, role: "USER", content: input.content },
    });
    await tx.aIConversation.update({ where: { id: c.id }, data: { updatedAt: new Date() } });
    return msg;
  });
  return { id: m.id, role: m.role, content: m.content, createdAt: m.createdAt };
}

/** Used by the AI worker to record the model's reply and its usage. */
export async function appendAssistantMessage(
  ctx: ServiceContext,
  conversationId: string,
  reply: { content: string; model: string; inputTokens: number; outputTokens: number; costMicroUsd?: bigint },
) {
  const c = await findConversation(ctx, conversationId);
  return ctx.db.$transaction(async (tx) => {
    const msg = await tx.aIMessage.create({
      data: {
        organizationId: ctx.actor.organizationId,
        conversationId: c.id,
        role: "ASSISTANT",
        content: reply.content,
        model: reply.model,
        inputTokens: reply.inputTokens,
        outputTokens: reply.outputTokens,
      },
    });
    await tx.aIUsage.create({
      data: {
        organizationId: ctx.actor.organizationId,
        userId: ctx.actor.userId,
        feature: "chat",
        model: reply.model,
        inputTokens: reply.inputTokens,
        outputTokens: reply.outputTokens,
        costMicroUsd: reply.costMicroUsd ?? BigInt(0),
      },
    });
    await tx.aIConversation.update({ where: { id: c.id }, data: { updatedAt: new Date() } });
    return { id: msg.id };
  });
}

export async function renameConversation(ctx: ServiceContext, conversationId: string, title: string) {
  const c = await findConversation(ctx, conversationId);
  await ctx.db.aIConversation.update({ where: { id: c.id }, data: { title } });
  return { id: c.id, title };
}

export async function deleteConversation(ctx: ServiceContext, conversationId: string) {
  const c = await findConversation(ctx, conversationId);
  await ctx.db.aIConversation.update({ where: { id: c.id }, data: { deletedAt: new Date() } });
  return { id: c.id };
}

// ======================================================================= generations

async function findGeneration(ctx: ServiceContext, projectId: string, generationId: string) {
  const g = await ctx.db.aIGeneration.findFirst({ where: { id: generationId, projectId } });
  if (!g) throw new NotFoundError("AI generation");
  return g;
}

function parseDrafts(output: Prisma.JsonValue | null): DraftOutput {
  const parsed = draftOutputSchema.safeParse(output ?? { items: [] });
  return parsed.success ? parsed.data : { items: [] };
}

function generationDto(
  g: Prisma.AIGenerationGetPayload<{ include: { requirement: { select: { key: true; title: true } } } }>,
  refs: Map<string, import("@/shared/types").UserRef>,
) {
  return {
    id: g.id,
    kind: g.kind,
    status: g.status,
    title: g.title,
    requirement: g.requirement,
    itemsProduced: g.itemsProduced,
    itemsAccepted: g.itemsAccepted,
    model: g.model,
    confidence: g.confidence,
    pinned: g.pinned,
    saved: g.savedAt !== null,
    savedAt: g.savedAt,
    tags: g.tags,
    error: g.error,
    requestedBy: g.requestedById ? refs.get(g.requestedById) ?? null : null,
    createdAt: g.createdAt,
    completedAt: g.completedAt,
  };
}

export async function listGenerations(ctx: ServiceContext, projectKey: string, params: ListParams = {}) {
  const { project } = await requireProject(ctx, projectKey, "project:view");
  const where: Prisma.AIGenerationWhereInput = { projectId: project.id };
  const f = params.filters ?? {};
  const kinds = filterList(f.kind) as AiGenerationKind[] | undefined;
  if (kinds) where.kind = { in: kinds };
  const statuses = filterList(f.status) as Prisma.AIGenerationWhereInput["status"][] | undefined;
  if (statuses) where.status = { in: statuses as never };
  if (f.pinned === "true") where.pinned = true;
  if (f.saved === "true") where.savedAt = { not: null };
  if (params.q) where.title = { contains: params.q, mode: "insensitive" };
  const { skip, take } = pageWindow(params);
  const orderBy = orderByFrom(params.sort, ["createdAt", "title", "status"], [{ createdAt: "desc" }]);
  const [rows, total] = await Promise.all([
    ctx.db.aIGeneration.findMany({
      where,
      orderBy,
      skip,
      take,
      include: { requirement: { select: { key: true, title: true } } },
    }),
    ctx.db.aIGeneration.count({ where }),
  ]);
  const refs = await userRefs(rows.map((r) => r.requestedById));
  return toPage(rows.map((g) => generationDto(g, refs)), total, skip, take);
}

export async function getGeneration(ctx: ServiceContext, projectKey: string, generationId: string) {
  const { project, projectRole } = await requireProject(ctx, projectKey, "project:view");
  const g = await ctx.db.aIGeneration.findFirst({
    where: { id: generationId, projectId: project.id },
    include: { requirement: { select: { key: true, title: true } } },
  });
  if (!g) throw new NotFoundError("AI generation");
  const refs = await userRefs([g.requestedById]);
  return {
    ...generationDto(g, refs),
    input: g.input,
    output: DRAFT_KINDS.includes(g.kind) ? parseDrafts(g.output) : g.output,
    can: canMap(ctx, ["ai:review_drafts", GENERATION_PERMISSION[g.kind]], projectRole),
  };
}

/**
 * Queue an AI task. The record starts PENDING; the AI worker runs the model call
 * and fills in the output with `completeGeneration` (or `failGeneration`).
 */
export async function requestGeneration(ctx: ServiceContext, input: RequestGenerationInput) {
  const { project } = await requireProject(ctx, input.projectKey, GENERATION_PERMISSION[input.kind]);
  let requirement: { id: string; key: string; title: string } | null = null;
  if (input.requirementKey) {
    requirement = await ctx.db.requirement.findFirst({
      where: { projectId: project.id, key: input.requirementKey, deletedAt: null },
      select: { id: true, key: true, title: true },
    });
    if (!requirement) throw new NotFoundError("Requirement");
  }
  if (input.conversationId) await findConversation(ctx, input.conversationId);
  if (DRAFT_KINDS.includes(input.kind) && !requirement && !input.instructions) {
    throw new ValidationError("Pick a requirement or describe what to test.");
  }
  const g = await ctx.db.aIGeneration.create({
    data: {
      organizationId: ctx.actor.organizationId,
      projectId: project.id,
      conversationId: input.conversationId,
      requirementId: requirement?.id,
      kind: input.kind,
      title: input.title ?? (requirement ? `${kindLabel(input.kind)} for ${requirement.key}` : kindLabel(input.kind)),
      input: { instructions: input.instructions ?? null, count: input.count ?? null },
      requestedById: ctx.actor.userId,
    },
  });
  await logActivity(ctx.db, ctx, {
    action: "ai.generation_requested",
    entityType: "AIGeneration",
    entityId: g.id,
    projectId: project.id,
    summary: g.title,
    metadata: { kind: g.kind },
  });
  return { id: g.id, status: g.status, title: g.title };
}

function kindLabel(kind: AiGenerationKind) {
  return {
    TEST_CASES: "Test cases",
    EDGE_CASES: "Edge cases",
    DEFECT_DRAFT: "Defect draft",
    REGRESSION_SELECTION: "Regression selection",
    REQUIREMENT_REVIEW: "Requirement review",
    RISK_ANALYSIS: "Risk analysis",
  }[kind];
}

/** Called by the AI worker when the model call succeeds. Records output and usage. */
export async function completeGeneration(
  ctx: ServiceContext,
  generationId: string,
  result: {
    output: unknown;
    model: string;
    promptVersion?: string;
    confidence?: number;
    usage: { inputTokens: number; outputTokens: number; cacheReadTokens?: number; cacheWriteTokens?: number; costMicroUsd?: bigint; latencyMs?: number; stopReason?: string };
  },
) {
  const g = await ctx.db.aIGeneration.findFirst({ where: { id: generationId } });
  if (!g) throw new NotFoundError("AI generation");
  if (g.status !== "PENDING" && g.status !== "RUNNING") throw new ConflictError("This generation has already finished.");
  let output = result.output as Prisma.InputJsonValue;
  let itemsProduced = 0;
  if (DRAFT_KINDS.includes(g.kind)) {
    const drafts = draftOutputSchema.parse(result.output);
    output = drafts as unknown as Prisma.InputJsonValue;
    itemsProduced = drafts.items.length;
  }
  await ctx.db.$transaction(async (tx) => {
    await tx.aIGeneration.update({
      where: { id: g.id },
      data: {
        status: "COMPLETED",
        output,
        itemsProduced,
        model: result.model,
        promptVersion: result.promptVersion,
        confidence: result.confidence,
        completedAt: new Date(),
      },
    });
    await tx.aIUsage.create({
      data: {
        organizationId: ctx.actor.organizationId,
        generationId: g.id,
        userId: g.requestedById,
        feature: g.kind.toLowerCase(),
        model: result.model,
        inputTokens: result.usage.inputTokens,
        outputTokens: result.usage.outputTokens,
        cacheReadTokens: result.usage.cacheReadTokens ?? 0,
        cacheWriteTokens: result.usage.cacheWriteTokens ?? 0,
        costMicroUsd: result.usage.costMicroUsd ?? BigInt(0),
        latencyMs: result.usage.latencyMs,
        stopReason: result.usage.stopReason,
      },
    });
    await notify(tx, ctx, {
      userId: g.requestedById,
      type: "AI",
      title: `${g.title} is ready to review`,
      body: itemsProduced ? `${itemsProduced} drafts` : undefined,
      entityType: "AIGeneration",
      entityId: g.id,
    });
  });
  return { id: g.id, status: "COMPLETED" as const, itemsProduced };
}

export async function failGeneration(ctx: ServiceContext, generationId: string, error: string) {
  const g = await ctx.db.aIGeneration.findFirst({ where: { id: generationId } });
  if (!g) throw new NotFoundError("AI generation");
  await ctx.db.aIGeneration.update({
    where: { id: g.id },
    data: { status: "FAILED", error: error.slice(0, 2000), completedAt: new Date() },
  });
  return { id: g.id, status: "FAILED" as const };
}

/**
 * Accept or reject draft test cases. Accepted drafts become real test cases
 * (source AI, linked to the generation's requirement). Each draft can be reviewed once.
 */
export async function reviewDrafts(ctx: ServiceContext, input: ReviewDraftsInput) {
  const { project, projectRole } = await requireProject(ctx, input.projectKey, "ai:review_drafts");
  authorize(ctx, "testcase:edit", projectRole);
  const g = await findGeneration(ctx, project.id, input.generationId);
  if (!DRAFT_KINDS.includes(g.kind)) throw new ValidationError("This generation has no drafts to review.");
  if (g.status !== "COMPLETED" && g.status !== "PARTIALLY_ACCEPTED") {
    throw new ConflictError("This generation is not ready for review.");
  }
  const drafts = parseDrafts(g.output);
  const overlap = input.accept.filter((i) => input.reject.includes(i));
  if (overlap.length) throw new ValidationError("A draft cannot be both accepted and rejected.");
  for (const i of [...input.accept, ...input.reject]) {
    const d = drafts.items[i];
    if (!d) throw new ValidationError(`Draft ${i} does not exist.`);
    if (d.acceptedKey || d.rejected) throw new ConflictError(`Draft ${i} was already reviewed.`);
  }
  const created: { key: string; title: string }[] = [];
  await ctx.db.$transaction(async (tx) => {
    for (const i of input.accept) {
      const d = { ...drafts.items[i]!, ...(input.edits?.[String(i)] ?? {}) };
      const tc = await insertTestCase(tx, ctx, project, {
        title: d.title,
        preconditions: d.preconditions ?? null,
        testData: d.testData ?? null,
        steps: d.steps,
        type: d.type,
        priority: d.priority,
        automation: d.automation,
        status: "READY",
        tags: d.tags,
        module: input.module,
        folder: input.folder,
        isRegression: false,
        requirementIds: g.requirementId ? [g.requirementId] : [],
        source: "AI",
        aiGenerationId: g.id,
      });
      drafts.items[i] = { ...d, acceptedKey: tc.key };
      created.push({ key: tc.key, title: tc.title });
    }
    for (const i of input.reject) drafts.items[i] = { ...drafts.items[i]!, rejected: true };
    const accepted = drafts.items.filter((d) => d.acceptedKey).length;
    await tx.aIGeneration.update({
      where: { id: g.id },
      data: {
        output: drafts as unknown as Prisma.InputJsonValue,
        itemsAccepted: accepted,
        status: accepted > 0 && accepted < drafts.items.length ? "PARTIALLY_ACCEPTED" : "COMPLETED",
      },
    });
  });
  await logActivity(ctx.db, ctx, {
    action: "ai.drafts_reviewed",
    entityType: "AIGeneration",
    entityId: g.id,
    projectId: project.id,
    summary: g.title,
    metadata: { accepted: created.map((c) => c.key), rejected: input.reject.length },
  });
  return { created, rejected: input.reject.length };
}

/** Pin, save to the AI library, retitle or tag a generation. */
export async function updateGeneration(ctx: ServiceContext, input: UpdateGenerationInput) {
  const { project } = await requireProject(ctx, input.projectKey, "project:view");
  const g = await findGeneration(ctx, project.id, input.generationId);
  // Anyone who can see the project may save results to the library; changing someone
  // else's generation needs the permission for its kind.
  if (g.requestedById !== ctx.actor.userId) {
    await requireProject(ctx, input.projectKey, GENERATION_PERMISSION[g.kind]);
  }
  const updated = await ctx.db.aIGeneration.update({
    where: { id: g.id },
    data: {
      pinned: input.pinned,
      savedAt: input.saved === undefined ? undefined : input.saved ? g.savedAt ?? new Date() : null,
      tags: input.tags,
      title: input.title,
    },
  });
  return { id: updated.id, pinned: updated.pinned, saved: updated.savedAt !== null, tags: updated.tags, title: updated.title };
}

// ======================================================================= usage

/** Token and cost totals for the organization (Owners and Admins). Defaults to this month. */
export async function getUsageSummary(ctx: ServiceContext, query: UsageQuery = {}) {
  authorize(ctx, "org:view_ai_usage");
  const now = new Date();
  const from = query.from ?? new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const to = query.to ?? now;
  const where: Prisma.AIUsageWhereInput = { createdAt: { gte: from, lte: to } };
  const [totals, byFeature, byModel, rows, sub] = await Promise.all([
    ctx.db.aIUsage.aggregate({
      where,
      _sum: { inputTokens: true, outputTokens: true, cacheReadTokens: true, costMicroUsd: true },
      _count: { _all: true },
    }),
    ctx.db.aIUsage.groupBy({ by: ["feature"], where, _sum: { inputTokens: true, outputTokens: true, costMicroUsd: true }, _count: { _all: true } }),
    ctx.db.aIUsage.groupBy({ by: ["model"], where, _sum: { inputTokens: true, outputTokens: true, costMicroUsd: true }, _count: { _all: true } }),
    ctx.db.aIUsage.findMany({ where, select: { createdAt: true, inputTokens: true, outputTokens: true, costMicroUsd: true } }),
    ctx.db.subscription.findFirst({ select: { aiCreditsMonthly: true } }),
  ]);
  const byDay = new Map<string, { tokens: number; costUsd: number; calls: number }>();
  for (const r of rows) {
    const day = r.createdAt.toISOString().slice(0, 10);
    const cur = byDay.get(day) ?? { tokens: 0, costUsd: 0, calls: 0 };
    cur.tokens += r.inputTokens + r.outputTokens;
    cur.costUsd += Number(r.costMicroUsd) / 1e6;
    cur.calls += 1;
    byDay.set(day, cur);
  }
  const usd = (v: bigint | null | undefined) => Math.round(Number(v ?? BigInt(0)) / 1e4) / 100;
  const totalTokens = (totals._sum.inputTokens ?? 0) + (totals._sum.outputTokens ?? 0);
  return {
    from,
    to,
    calls: totals._count._all,
    inputTokens: totals._sum.inputTokens ?? 0,
    outputTokens: totals._sum.outputTokens ?? 0,
    cacheReadTokens: totals._sum.cacheReadTokens ?? 0,
    costUsd: usd(totals._sum.costMicroUsd),
    creditsMonthly: sub?.aiCreditsMonthly ?? 0,
    creditsUsed: totalTokens,
    byFeature: byFeature.map((f) => ({
      feature: f.feature,
      calls: f._count._all,
      tokens: (f._sum.inputTokens ?? 0) + (f._sum.outputTokens ?? 0),
      costUsd: usd(f._sum.costMicroUsd),
    })),
    byModel: byModel.map((m) => ({
      model: m.model,
      calls: m._count._all,
      tokens: (m._sum.inputTokens ?? 0) + (m._sum.outputTokens ?? 0),
      costUsd: usd(m._sum.costMicroUsd),
    })),
    byDay: [...byDay.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([day, v]) => ({ day, ...v, costUsd: Math.round(v.costUsd * 100) / 100 })),
  };
}

/** Drafts waiting for review in projects the actor can review (for the Tasks inbox). */
export async function pendingReviews(ctx: ServiceContext) {
  const rows = await ctx.db.aIGeneration.findMany({
    where: { status: { in: ["COMPLETED", "PARTIALLY_ACCEPTED"] }, kind: { in: DRAFT_KINDS }, requestedById: ctx.actor.userId },
    orderBy: { completedAt: "desc" },
    take: 50,
    include: { project: { select: { key: true, name: true } } },
  });
  return rows
    .map((g) => {
      const d = parseDrafts(g.output);
      const pending = d.items.filter((i) => !i.acceptedKey && !i.rejected).length;
      return { id: g.id, title: g.title, project: g.project, pending, completedAt: g.completedAt };
    })
    .filter((g) => g.pending > 0);
}
