import { guardConfigConnection } from '@/services/api/configValue';

/** A change that spans several config entries stopped halfway. Some entries may be saved. */
export class PartialMutationError extends Error {
  readonly cause: unknown;

  constructor(cause: unknown) {
    super(cause instanceof Error ? cause.message : String(cause ?? 'Mutation failed'));
    this.name = 'PartialMutationError';
    this.cause = cause;
  }
}

export const isPartialMutationError = (error: unknown): error is PartialMutationError =>
  error instanceof PartialMutationError;

export async function runMutationWithRecovery<T>(
  action: (assertConnection: () => void) => Promise<T>,
  refresh: () => Promise<unknown>
): Promise<T> {
  const assertConnection = guardConfigConnection();
  try {
    return await action(assertConnection);
  } catch (error: unknown) {
    assertConnection();
    try {
      await refresh();
    } catch {
      // Preserve the original mutation error; refresh is best-effort recovery.
    }
    throw new PartialMutationError(error);
  }
}
