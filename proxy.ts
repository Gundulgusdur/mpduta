import { NextResponse, type NextRequest } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  SESSION_REFRESH_THRESHOLD_MS,
  SESSION_TTL_MS,
  parseSessionToken,
  signSessionToken,
} from "@/lib/admin/session-token";

/**
 * Proxy (dulu middleware) untuk area admin:
 * - Sesi sliding: bila token valid dan sisa umurnya < 12 jam, terbitkan ulang
 *   cookie dengan masa berlaku 24 jam baru. Otorisasi & cek DB tetap dilakukan
 *   di server (isAdmin/getAdminSession) — proxy hanya menyegarkan cookie.
 */
export function proxy(request: NextRequest) {
  const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
  const payload = parseSessionToken(token);
  if (!payload) return NextResponse.next();

  const remaining = payload.exp - Date.now();
  if (remaining > SESSION_REFRESH_THRESHOLD_MS) return NextResponse.next();

  const refreshed = signSessionToken({
    userId: payload.userId,
    sv: payload.sv,
    exp: Date.now() + SESSION_TTL_MS,
  });
  if (!refreshed) return NextResponse.next();

  const response = NextResponse.next();
  response.cookies.set(ADMIN_COOKIE_NAME, refreshed, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
  return response;
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*"],
};
