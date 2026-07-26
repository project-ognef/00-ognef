/**
 * Uniform JSON envelopes for the control API.
 *
 * Failures always carry a machine-readable `code` so the UI can distinguish "not
 * configured" from "denied by policy" from "the network rejected it" — three states that
 * must never collapse into one red toast.
 */

export type ApiError = { error: { code: string; message: string; detail?: unknown } };

export const ok = <T>(body: T, init?: ResponseInit) => Response.json(body, init);

export const fail = (code: string, message: string, status = 400, detail?: unknown) =>
  Response.json({ error: { code, message, ...(detail === undefined ? {} : { detail }) } } satisfies ApiError, {
    status,
  });

/** Never leak a stack trace or a credential-bearing message to the client. */
export const failFromError = (error: unknown, fallbackCode = "internal_error", status = 500) => {
  const message = error instanceof Error ? error.message : "Unexpected error";
  const code = (error as { code?: string } | null)?.code ?? fallbackCode;
  return fail(code, message, status);
};

export const readJson = async <T>(request: Request): Promise<T | null> => {
  try {
    return (await request.json()) as T;
  } catch {
    return null;
  }
};
