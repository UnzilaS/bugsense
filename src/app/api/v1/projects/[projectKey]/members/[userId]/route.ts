import { route, readInput } from "@/server/http/route";
import * as projects from "@/modules/projects/service";
import * as projectsSchemas from "@/modules/projects/schemas";

type P = { projectKey: string; userId: string };
export const PATCH = route<P>(async ({ ctx, req, params }) =>
  projects.setProjectMember(ctx, await readInput(req, projectsSchemas.updateProjectMemberSchema, params)),
);
export const DELETE = route<P>(({ ctx, params }) => {
  const d = projectsSchemas.removeProjectMemberSchema.parse(params);
  return projects.removeProjectMember(ctx, d.projectKey, d.userId);
});
