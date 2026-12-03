import { generateCodeVerifier, generateState } from "arctic";
import { NextResponse, type NextRequest } from "next/server";
import { getGoogle, safeNext } from "@/lib/server/google";

// Step 1 of logging in: send the user to Google's account picker.
// "state" and "codeVerifier" are one-time secrets kept in short-lived cookies;
// the callback checks them so nobody can fake a login response.
export async function GET(request: NextRequest) {
  const { origin, searchParams } = request.nextUrl;
  const google = await getGoogle(origin);
  if (!google) {
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent("Google login isn't set up yet. See BACKEND.md.")}`,
    );
  }

  const state = generateState();
  const codeVerifier = generateCodeVerifier();
  const url = google.createAuthorizationURL(state, codeVerifier, ["openid", "profile", "email"]);
  url.searchParams.set("prompt", "select_account");

  const response = NextResponse.redirect(url);
  const cookie = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: 60 * 10,
  };
  response.cookies.set("google_oauth_state", state, cookie);
  response.cookies.set("google_code_verifier", codeVerifier, cookie);
  response.cookies.set("login_next", safeNext(searchParams.get("next")), cookie);
  return response;
}
