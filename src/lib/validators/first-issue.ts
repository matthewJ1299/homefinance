import type { ZodError } from "zod";

/** The first thing wrong, in words. `error.message` is the whole list as JSON. */
export function firstIssue(error: ZodError): string {
  return error.issues[0]?.message ?? "Check what you entered and try again.";
}
