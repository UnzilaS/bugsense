import { z } from "zod";
import { ProjectRole, ProjectStatus } from "@/generated/prisma/enums";
import { id, listParamsSchema, optionalText, projectKey, shortText } from "@/shared/validation";

export const listProjectsSchema = listParamsSchema;

export const createProjectSchema = z.object({
  key: projectKey,
  name: z.string().trim().min(2).max(80),
  description: optionalText,
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  currentRelease: shortText.optional(),
  leadId: id.optional(),
});

export const updateProjectSchema = z.object({
  projectKey,
  name: z.string().trim().min(2).max(80).optional(),
  description: optionalText,
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  currentRelease: shortText.optional().nullable(),
  leadId: id.optional().nullable(),
  status: z.enum(ProjectStatus).optional(),
});

export const projectKeySchema = z.object({ projectKey });

export const addProjectMemberSchema = z.object({
  projectKey,
  userId: id,
  role: z.enum(ProjectRole),
});

export const updateProjectMemberSchema = addProjectMemberSchema;
export const removeProjectMemberSchema = z.object({ projectKey, userId: id });
export const starProjectSchema = z.object({ projectKey, starred: z.boolean() });

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
export type AddProjectMemberInput = z.infer<typeof addProjectMemberSchema>;
