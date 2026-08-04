/**
 * Narrowing helper for `catch` bindings: `unknown` is the honest type there,
 * and `catch (e) { (e as Error).message }` lies about anything thrown that is
 * not an Error.
 */
export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** First line only — for the many one-line warnings that quote a stack-y message. */
export function errorSummary(error: unknown): string {
  return errorMessage(error).split('\n')[0] ?? '';
}
