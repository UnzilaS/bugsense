import { route, readInput } from "@/server/http/route";
import * as organization from "@/modules/organization/service";
import * as organizationSchemas from "@/modules/organization/schemas";

export const GET = route(({ ctx }) => organization.listMembers(ctx));
export const POST = route(async ({ ctx, req }) =>
  organization.inviteMember(ctx, await readInput(req, organizationSchemas.inviteMemberSchema, {})),
);
