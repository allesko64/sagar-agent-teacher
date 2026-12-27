import { type NextRequest, NextResponse } from "next/server";
import { auth } from "./server/auth";
import { localMode } from "./server/settings";

// Exchange Neon's callback verifier before the library or game loads the profile.
export function proxy(request: NextRequest) {
  if (
    localMode() ||
    !process.env.NEON_AUTH_BASE_URL ||
    !request.nextUrl.searchParams.has("neon_auth_session_verifier")
  ) {
    return NextResponse.next();
  }
  return auth().middleware({ publicRoutes: ["/", "/play"] })(request);
}

export const config = { matcher: ["/", "/play"] };
