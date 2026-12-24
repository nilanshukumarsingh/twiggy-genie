export type ErrorCode =
  | "DIET_RESTRICTION"
  | "ALLERGEN_CONFLICT"
  | "ALLERGEN_INFORMATION_UNKNOWN"
  | "RESTAURANT_CLOSED"
  | "RESTAURANT_MISMATCH"
  | "DISH_NOT_FOUND"
  | "OUT_OF_BUDGET"
  | "INSUFFICIENT_ORDER_CONFIRMATION"
  | "CONFIRMATION_EXPIRED"
  | "CART_VERSION_MISMATCH"
  | "HIGH_VALUE_APPROVAL_REQUIRED"
  | "ORDER_NOT_CANCELLABLE"
  | "FORBIDDEN"
  | "UNAUTHORIZED"
  | "VALIDATION_ERROR"
  | "NOT_FOUND"
  | "CONFLICT"
  | "INTERNAL_ERROR";

export class AppError extends Error {
  public readonly code: ErrorCode;
  public readonly statusCode: number;
  public readonly details?: Record<string, unknown>;

  constructor(
    code: ErrorCode,
    message: string,
    statusCode = 400,
    details?: Record<string, unknown>
  ) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }

  toJSON() {
    return {
      error: {
        code: this.code,
        message: this.message,
        ...(this.details ? { details: this.details } : {}),
      },
    };
  }
}

export function isAppError(err: unknown): err is AppError {
  return err instanceof AppError;
}
