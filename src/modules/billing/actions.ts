"use server";

import { runAction } from "@/server/http/action";
import * as service from "./service";
import { setCancelAtPeriodEndSchema } from "./schemas";

export async function setCancelAtPeriodEndAction(input: unknown) {
  return runAction(setCancelAtPeriodEndSchema, input, service.setCancelAtPeriodEnd);
}
