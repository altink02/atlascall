/**
 * Shared Zod error formatting.
 *
 * The API standardises on Zod 4, where a failed parse exposes `.issues`.
 * Zod 3 exposed the same array as `.errors`; the fallback keeps this helper
 * correct for objects thrown across package boundaries or by older plugins.
 * Ten controllers used to inline `.error.errors.map(...)` themselves, which is
 * exactly the kind of duplication that silently breaks on a major upgrade.
 */
type ZodIssueLike = { message: string };

type ZodErrorLike = {
  issues?: ZodIssueLike[];
  errors?: ZodIssueLike[];
};

export function zodErrorMessage(error: unknown, fallback = "Invalid request"): string {
  if (!error || typeof error !== "object") return fallback;
  const candidate = error as ZodErrorLike;
  const issues = Array.isArray(candidate.issues)
    ? candidate.issues
    : Array.isArray(candidate.errors)
      ? candidate.errors
      : [];
  const message = issues
    .map((issue) => issue?.message)
    .filter((message): message is string => Boolean(message))
    .join("; ");
  return message || fallback;
}
