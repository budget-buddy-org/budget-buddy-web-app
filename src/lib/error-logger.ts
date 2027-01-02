import { reportError } from './faro';

export interface ErrorContext {
  source?: string;
  [key: string]: unknown;
}

/**
 * Logs an error with optional context.
 * In development, logs structured details to the console.
 */
export function logError(error: unknown, context?: ErrorContext): void {
  const message = error instanceof Error ? error.message : String(error);
  const stack = error instanceof Error ? error.stack : undefined;

  if (import.meta.env.DEV) {
    console.error('[ErrorLogger]', { message, stack, context });
  } else {
    // Production: log minimally to avoid leaking internals
    void reportError(context?.source);
    console.error('[ErrorLogger]', message, context?.source ?? '');
  }
}
