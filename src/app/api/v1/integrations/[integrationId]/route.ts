import { route, readInput } from "@/server/http/route";
import * as integrations from "@/modules/integrations/service";
import * as integrationsSchemas from "@/modules/integrations/schemas";

type P = { integrationId: string };
export const PATCH = route<P>(async ({ ctx, req, params }) =>
  integrations.updateIntegration(ctx, await readInput(req, integrationsSchemas.updateIntegrationSchema, params)),
);
export const DELETE = route<P>(({ ctx, params }) =>
  integrations.deleteIntegration(ctx, integrationsSchemas.integrationRefSchema.parse(params).integrationId),
);
