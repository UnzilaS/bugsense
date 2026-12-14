import { route, readInput } from "@/server/http/route";
import * as organization from "@/modules/organization/service";
import * as organizationSchemas from "@/modules/organization/schemas";

type P = { membershipId: string };
export const PATCH = route<P>(async ({ ctx, req, params }) =>
  organization.updateMember(ctx, await readInput(req, organizationSchemas.updateMemberSchema, params)),
);
export const DELETE = route<P>(({ ctx, params }) =>
  organization.removeMember(ctx, organizationSchemas.removeMemberSchema.parse(params).membershipId),
);
