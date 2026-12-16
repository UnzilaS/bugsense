import { z } from "zod";
import { MembershipStatus } from "@/generated/prisma/enums";
import { WORKSPACE_ROLES } from "@/core/rbac/workspace-roles";
import { id, shortText } from "@/shared/validation";

export const workspaceNameSchema = z
  .string()
  .trim()
  .min(2, "Use at least 2 characters.")
  .max(80, "Use at most 80 characters.");

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/, "Use 2 to 40 lowercase letters, digits and dashes.");

export const createWorkspaceSchema = z.object({ name: workspaceNameSchema });

/** Organization details collected in onboarding and editable in Settings → Workspace. */
export const orgProfileSchema = z.object({
  industry: z.string().trim().max(60).optional(),
  size: z.enum(["1-10", "11-50", "51-200", "201-1000", "1000+"]).optional(),
  website: z
    .string()
    .trim()
    .max(200)
    .refine((v) => v === "" || /^https?:\/\/[^\s.]+\.[^\s]+$/i.test(v), "Use a full URL, like https://acme.com")
    .optional(),
  timezone: z.string().trim().max(60).optional(),
});

/** Testing preferences chosen in onboarding; defaults for new projects and AI generation. */
export const testingPreferencesSchema = z.object({
  methodologies: z.array(z.enum(["MANUAL", "AUTOMATED", "EXPLORATORY", "BDD", "REGRESSION", "PERFORMANCE", "SECURITY", "ACCESSIBILITY"])).max(8).default([]),
  frameworks: z.array(z.string().trim().min(1).max(40)).max(12).default([]),
  platforms: z.array(z.enum(["WEB", "IOS", "ANDROID", "API", "DESKTOP"])).max(5).default([]),
  defaultPriority: z.enum(["CRITICAL", "HIGH", "MEDIUM", "LOW"]).default("MEDIUM"),
  releaseCadence: z.enum(["DAILY", "WEEKLY", "BIWEEKLY", "MONTHLY", "QUARTERLY"]).optional(),
  aiAssist: z.boolean().default(true),
});

export const ONBOARDING_STEPS = ["welcome", "workspace", "details", "project", "invite", "preferences", "done"] as const;
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

export const onboardingProgressSchema = z.object({
  step: z.enum(ONBOARDING_STEPS),
  complete: z.boolean().optional(),
});

export const updateOrganizationSchema = z.object({
  name: workspaceNameSchema.optional(),
  slug: slugSchema.optional(),
  profile: orgProfileSchema.optional(),
  testing: testingPreferencesSchema.optional(),
  settings: z.record(z.string(), z.unknown()).optional(),
});

export const workspaceRoleSchema = z.enum(WORKSPACE_ROLES);

export const inviteMemberSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  name: shortText.optional(),
  role: workspaceRoleSchema.default("QA_ENGINEER"),
});

export const updateMemberSchema = z.object({
  membershipId: id,
  role: workspaceRoleSchema.optional(),
  status: z.enum(MembershipStatus).optional(),
});

export const removeMemberSchema = z.object({ membershipId: id });
export const resendInviteSchema = z.object({ membershipId: id });

export type CreateWorkspaceInput = z.infer<typeof createWorkspaceSchema>;
export type UpdateOrganizationInput = z.infer<typeof updateOrganizationSchema>;
export type InviteMemberInput = z.infer<typeof inviteMemberSchema>;
export type UpdateMemberInput = z.infer<typeof updateMemberSchema>;
export type TestingPreferences = z.infer<typeof testingPreferencesSchema>;
export type OrgProfile = z.infer<typeof orgProfileSchema>;
