import { route, readInput, readListParams } from "@/server/http/route";
import * as projects from "@/modules/projects/service";
import * as projectsSchemas from "@/modules/projects/schemas";

export const GET = route(({ ctx, req }) => projects.listProjects(ctx, readListParams(req)));
export const POST = route(async ({ ctx, req }) =>
  projects.createProject(ctx, await readInput(req, projectsSchemas.createProjectSchema, {})),
);
