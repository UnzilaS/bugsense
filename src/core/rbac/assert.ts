import { ForbiddenError } from "@/core/errors";
import { can, type Actor, type Permission } from "./permissions";

export function assertCan(actor: Actor, permission: Permission): void {
  if (!can(actor, permission)) throw new ForbiddenError();
}
