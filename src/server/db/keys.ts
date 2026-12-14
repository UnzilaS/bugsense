import "server-only";
import type { CounterEntity } from "@/generated/prisma/client";
import type { TenantTx } from "./tenant";

const KEY_INFIX: Record<CounterEntity, string> = {
  REQUIREMENT: "R",
  TEST_CASE: "TC",
  TEST_PLAN: "TP",
  DEFECT: "D",
};

/**
 * Allocate the next human key for a project, e.g. PAY-TC-104.
 * Must run inside the same transaction as the insert that uses it.
 */
export async function nextKey(
  tx: TenantTx,
  project: { id: string; key: string; organizationId: string },
  entity: CounterEntity,
): Promise<{ number: number; key: string }> {
  const counter = await tx.projectCounter.upsert({
    where: { projectId_entity: { projectId: project.id, entity } },
    update: { next: { increment: 1 } },
    create: { organizationId: project.organizationId, projectId: project.id, entity, next: 2 },
  });
  const number = counter.next - 1;
  return { number, key: `${project.key}-${KEY_INFIX[entity]}-${number}` };
}
