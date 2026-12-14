import { route, readInput } from "@/server/http/route";
import * as projects from "@/modules/projects/service";
import * as projectsSchemas from "@/modules/projects/schemas";

type P = { projectKey: string };
/** Add a member or change their role. */
export const POST = route<P>(async ({ ctx, req, params }) =>
  projects.setProjectMember(ctx, await readInput(req, projectsSchemas.addProjectMemberSchema, params)),
);
