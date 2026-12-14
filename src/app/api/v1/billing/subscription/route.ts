import { route, readInput } from "@/server/http/route";
import * as billing from "@/modules/billing/service";
import * as billingSchemas from "@/modules/billing/schemas";

/** { cancelAtPeriodEnd: boolean } */
export const PATCH = route(async ({ ctx, req }) =>
  billing.setCancelAtPeriodEnd(ctx, await readInput(req, billingSchemas.setCancelAtPeriodEndSchema, {})),
);
