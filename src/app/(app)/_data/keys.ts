/** The project key from a human key like "PAY-TC-104". Safe on client and server. */
export const projectOf = (key: string) => key.split("-")[0]?.toUpperCase() ?? ""

/** "IN_PROGRESS" → "in_progress" */
export const lower = <T extends string>(v: string) => v.toLowerCase() as T

/** "in_progress" → "IN_PROGRESS" */
export const upper = <T extends string>(v: string) => v.toUpperCase() as T
