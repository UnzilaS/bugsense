"use server";

import { runAction } from "@/server/http/action";
import * as service from "./service";
import {
  inviteMemberSchema,
  removeMemberSchema,
  updateMemberSchema,
  updateOrganizationSchema,
} from "./schemas";

export async function updateOrganizationAction(input: unknown) {
  return runAction(updateOrganizationSchema, input, service.updateOrganization);
}

export async function inviteMemberAction(input: unknown) {
  return runAction(inviteMemberSchema, input, service.inviteMember);
}

export async function updateMemberAction(input: unknown) {
  return runAction(updateMemberSchema, input, service.updateMember);
}

export async function removeMemberAction(input: unknown) {
  return runAction(removeMemberSchema, input, (ctx, d) => service.removeMember(ctx, d.membershipId));
}
