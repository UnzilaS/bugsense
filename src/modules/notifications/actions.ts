"use server";

import { z } from "zod";
import { runAction } from "@/server/http/action";
import * as service from "./service";
import { markReadSchema } from "./schemas";

export async function markReadAction(input: unknown) {
  return runAction(markReadSchema, input, service.markRead);
}
export async function markAllReadAction() {
  return runAction(z.object({}).optional(), {}, (ctx) => service.markAllRead(ctx));
}
