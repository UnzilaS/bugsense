import { route, readInput } from "@/server/http/route";
import * as ai from "@/modules/ai/service";
import * as aiSchemas from "@/modules/ai/schemas";

type P = { projectKey: string; generationId: string };
export const GET = route<P>(({ ctx, params }) => {
  const d = aiSchemas.generationRefSchema.parse(params);
  return ai.getGeneration(ctx, d.projectKey, d.generationId);
});
/** Pin, save to the library, retitle or tag. */
export const PATCH = route<P>(async ({ ctx, req, params }) =>
  ai.updateGeneration(ctx, await readInput(req, aiSchemas.updateGenerationSchema, params)),
);
