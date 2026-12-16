"use server";

import { prisma } from "@/server/db/client";
import { requireUser } from "@/server/auth/session";
import { isClerkConfigured } from "@/env";
import { toActionError } from "@/server/http/errors";
import type { ActionResult } from "@/shared/types";

/**
 * Copy the signed-in user's name and photo from Clerk into our database right away,
 * after they edit their profile (the user.updated webhook does the same later).
 */
export async function syncMyProfileAction(): Promise<ActionResult<{ name: string }>> {
  try {
    const me = await requireUser();
    if (!isClerkConfigured() || !me.clerkUserId) return { ok: true, data: { name: me.name } };
    const { clerkClient } = await import("@clerk/nextjs/server");
    const cu = await (await clerkClient()).users.getUser(me.clerkUserId);
    const name = [cu.firstName, cu.lastName].filter(Boolean).join(" ") || me.name;
    await prisma.user.update({ where: { id: me.id }, data: { name, avatarUrl: cu.imageUrl } });
    return { ok: true, data: { name } };
  } catch (err) {
    return { ok: false, error: toActionError(err) };
  }
}
