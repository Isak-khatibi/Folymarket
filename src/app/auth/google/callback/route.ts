import { decodeIdToken } from "arctic";
import { NextResponse, type NextRequest } from "next/server";
import { getGoogle, safeNext } from "@/lib/server/google";
import { createSession } from "@/lib/server/session";
import { upsertGoogleUser } from "@/lib/server/users";

type GoogleClaims = {
  sub: string;
  email: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
};

// Step 2 of logging in: Google sends the user back here with a one-time code.
// We swap the code for Google's ID token (who they are), save the user, and
// start a session.
export async function GET(request: NextRequest) {
  const { origin, searchParams } = request.nextUrl;
  const fail = (message: string) =>
    NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(message)}`);

  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const storedState = request.cookies.get("google_oauth_state")?.value;
  const codeVerifier = request.cookies.get("google_code_verifier")?.value;
  const next = safeNext(request.cookies.get("login_next")?.value);

  if (!code || !state || !storedState || !codeVerifier || state !== storedState) {
    return fail("Login expired or was cancelled. Please try again.");
  }

  const google = await getGoogle(origin);
  if (!google) return fail("Google login isn't set up yet.");

  let claims: GoogleClaims;
  try {
    const tokens = await google.validateAuthorizationCode(code, codeVerifier);
    // The ID token came straight from Google over HTTPS, so it can be trusted
    // without checking its signature again.
    claims = decodeIdToken(tokens.idToken()) as GoogleClaims;
  } catch {
    return fail("Google didn't accept the login. Please try again.");
  }
  if (!claims.email || claims.email_verified === false) {
    return fail("Your Google account needs a verified email.");
  }

  const userId = await upsertGoogleUser({
    sub: claims.sub,
    email: claims.email,
    name: claims.name ?? claims.email.split("@")[0],
    picture: claims.picture ?? null,
  });
  const session = await createSession(userId);

  const response = NextResponse.redirect(`${origin}${next}`);
  response.cookies.set(session.name, session.value, session.options);
  for (const name of ["google_oauth_state", "google_code_verifier", "login_next"]) {
    response.cookies.delete(name);
  }
  return response;
}
