type ErrorReporter = {
  captureException?: (error: unknown, context?: Record<string, unknown>) => void;
};

type ReportingWindow = Window & {
  __courierwiseErrorReporter?: ErrorReporter;
};

export function reportApplicationError(
  error: unknown,
  context: Record<string, unknown> = {},
) {
  if (typeof window === "undefined") return;
  try {
    (window as ReportingWindow).__courierwiseErrorReporter?.captureException?.(
      error,
      context,
    );
  } catch {
    // Error reporting must never interrupt the error boundary.
  }
}
