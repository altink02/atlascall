export const AUTH_MODE_COOKIE = "atlascall_auth_mode";
export const ACCESS_TOKEN_COOKIE = "atlascall_access_token";
export const REFRESH_TOKEN_COOKIE = "atlascall_refresh_token";

export type AuthMode = "demo" | "real";

export const COOKIE_OPTS = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};
