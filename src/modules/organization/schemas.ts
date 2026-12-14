import { z } from "zod";
import { OrgRole, MembershipStatus } from "@/generated/prisma/enums";
import { id, shortText } from "@/shared/validation";

export const updateOrganizationSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/, "Use lowercase letters, digits and dashes.")
    .optional(),
  settings: z.record(z.string(), z.unknown()).optional(),
});

export const inviteMemberSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  name: shortText.optional(),
  role: z.enum(OrgRole).default("MEMBER"),
});

export const updateMemberSchema = z.object({
  membershipId: id,
  role: z.enum(OrgRole).optional(),
  status: z.enum(MembershipStatus).optional(),
});

export const removeMemberSchema = z.object({ membershipId: id });

export type UpdateOrganizationInput = z.infer<typeof updateOrganizationSchema>;
export type InviteMemberInput = z.infer<typeof inviteMemberSchema>;
export type UpdateMemberInput = z.infer<typeof updateMemberSchema>;
