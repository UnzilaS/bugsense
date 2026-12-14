import { route, readInput } from "@/server/http/route";
import * as organization from "@/modules/organization/service";
import * as organizationSchemas from "@/modules/organization/schemas";

export const GET = route(({ ctx }) => organization.getOrganization(ctx));
export const PATCH = route(async ({ ctx, req }) =>
  organization.updateOrganization(ctx, await readInput(req, organizationSchemas.updateOrganizationSchema, {})),
);
