import { route, readInput } from "@/server/http/route";
import * as projects from "@/modules/projects/service";
import * as projectsSchemas from "@/modules/projects/schemas";

type P = { projectKey: string };
export const GET = route<P>(({ ctx, params }) =>
  projects.getProject(ctx, projectsSchemas.projectKeySchema.parse(params).projectKey),
);
export const PATCH = route<P>(async ({ ctx, req, params }) =>
  projects.updateProject(ctx, await readInput(req, projectsSchemas.updateProjectSchema, params)),
);
export const DELETE = route<P>(({ ctx, params }) =>
  projects.deleteProject(ctx, projectsSchemas.projectKeySchema.parse(params).projectKey),
);
