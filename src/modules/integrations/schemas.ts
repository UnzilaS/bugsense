/** Integration inputs. Client-importable. Secrets are never sent here: only a reference to one. */
import { z } from "zod";
import { IntegrationProvider, IntegrationStatus } from "@/generated/prisma/enums";
import { id, shortText } from "@/shared/validation";

const config = z.record(z.string().max(60), z.union([z.string().max(500), z.number(), z.boolean(), z.null()]));
/** Reference to a secret in the secret manager, e.g. "vercel-env:JIRA_TOKEN_ACME". */
const credentialsRef = z.string().trim().max(200).regex(/^[\w:\-./]+$/, "Use a secret reference, not the secret itself.");

export const createIntegrationSchema = z.object({
  provider: z.enum(IntegrationProvider),
  name: shortText.min(2),
  config: config.default({}),
  credentialsRef: credentialsRef.optional(),
});

export const updateIntegrationSchema = z.object({
  integrationId: id,
  name: shortText.min(2).optional(),
  config: config.optional(),
  credentialsRef: credentialsRef.nullable().optional(),
  status: z.enum(IntegrationStatus).optional(),
});

export const integrationRefSchema = z.object({ integrationId: id });

export type CreateIntegrationInput = z.infer<typeof createIntegrationSchema>;
export type UpdateIntegrationInput = z.infer<typeof updateIntegrationSchema>;
