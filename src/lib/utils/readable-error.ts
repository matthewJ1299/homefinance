/**
 * What to tell someone about a failure.
 *
 * Services throw a plain `Error` with words meant for people. Anything else --
 * the database driver's own errors, a TypeError -- names tables and code, so it
 * goes to the log and the person gets the fallback.
 */
export function readableError(err: unknown, fallback: string): string {
  if (err instanceof Error && err.name === "Error" && !("code" in err)) return err.message;
  console.error("[action]", err);
  return fallback;
}

/** Postgres' "that value is already taken". */
export function isUniqueViolation(err: unknown): boolean {
  return (err as { code?: unknown } | null)?.code === "23505";
}
