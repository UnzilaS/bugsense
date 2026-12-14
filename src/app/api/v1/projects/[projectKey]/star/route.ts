import { route, readInput } from "@/server/http/route";
import * as projects from "@/modules/projects/service";
import * as projectsSchemas from "@/modules/projects/schemas";

type P = { projectKey: string };
export const PUT = route<P>(async ({ ctx, req, params }) => {
  const d = await readInput(req, projectsSchemas.starProjectSchema, params);
  return projects.starProject(ctx, d.projectKey, d.starred);
});
