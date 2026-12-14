"use server";

import { runAction } from "@/server/http/action";
import * as service from "./service";
import {
  addProjectMemberSchema,
  createProjectSchema,
  projectKeySchema,
  removeProjectMemberSchema,
  starProjectSchema,
  updateProjectSchema,
} from "./schemas";

export async function createProjectAction(input: unknown) {
  return runAction(createProjectSchema, input, service.createProject);
}
export async function updateProjectAction(input: unknown) {
  return runAction(updateProjectSchema, input, service.updateProject);
}
export async function deleteProjectAction(input: unknown) {
  return runAction(projectKeySchema, input, (ctx, d) => service.deleteProject(ctx, d.projectKey));
}
export async function setProjectMemberAction(input: unknown) {
  return runAction(addProjectMemberSchema, input, service.setProjectMember);
}
export async function removeProjectMemberAction(input: unknown) {
  return runAction(removeProjectMemberSchema, input, (ctx, d) =>
    service.removeProjectMember(ctx, d.projectKey, d.userId),
  );
}
export async function starProjectAction(input: unknown) {
  return runAction(starProjectSchema, input, (ctx, d) => service.starProject(ctx, d.projectKey, d.starred));
}
