import { route, readInput } from "@/server/http/route";
import * as integrations from "@/modules/integrations/service";
import * as integrationsSchemas from "@/modules/integrations/schemas";

export const GET = route(({ ctx }) => integrations.listIntegrations(ctx));
export const POST = route(async ({ ctx, req }) =>
  integrations.createIntegration(ctx, await readInput(req, integrationsSchemas.createIntegrationSchema, {})),
);
