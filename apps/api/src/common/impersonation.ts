import { ForbiddenException } from "@nestjs/common";

/** Block dangerous mutations while a platform admin is in support/impersonation mode. */
export function assertNotImpersonating(user: { impersonatorId?: string | null }) {
  if (user?.impersonatorId) {
    throw new ForbiddenException({
      code: "IMPERSONATION_FORBIDDEN",
      message:
        "This action is blocked during support impersonation. Exit support mode and retry as platform admin.",
    });
  }
}
