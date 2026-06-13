const {
  ONE_WEEK,
  STATE_COOKIE,
  appUrl,
  cookie,
  createSessionToken,
  parseCookies,
  redirect
} = require("../../_auth");

async function exchangeGoogleCode(req, code) {
  const body = new URLSearchParams({
    code,
    client_id: process.env.GOOGLE_CLIENT_ID || "",
    client_secret: process.env.GOOGLE_CLIENT_SECRET || "",
    redirect_uri: `${appUrl(req)}/auth/google/callback`,
    grant_type: "authorization_code"
  });

  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body
  });
  const tokenData = await tokenResponse.json();
  if (!tokenResponse.ok) {
    throw new Error(tokenData.error_description || tokenData.error || "Google token exchange failed.");
  }

  const userResponse = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${tokenData.access_token}` }
  });
  const googleUser = await userResponse.json();
  if (!userResponse.ok) {
    throw new Error(googleUser.error_description || googleUser.error || "Could not read Google user profile.");
  }
  return googleUser;
}

module.exports = async function handler(req, res) {
  try {
    const cookies = parseCookies(req);
    const requestUrl = new URL(req.url, appUrl(req));
    const state = requestUrl.searchParams.get("state");
    const code = requestUrl.searchParams.get("code");

    if (!state || state !== cookies[STATE_COOKIE]) {
      redirect(res, "/signin.html?error=invalid_google_state");
      return;
    }
    if (!code) {
      redirect(res, "/signin.html?error=missing_google_code");
      return;
    }

    const profile = await exchangeGoogleCode(req, code);
    if (!profile.email_verified) {
      redirect(res, "/signin.html?error=google_email_not_verified");
      return;
    }

    const user = {
      id: profile.sub,
      name: profile.name || profile.email,
      email: profile.email,
      emailVerified: true,
      provider: "google"
    };

    redirect(res, "/#add-entry", [
      cookie("session", createSessionToken(user), ONE_WEEK),
      cookie(STATE_COOKIE, "", 0)
    ]);
  } catch (error) {
    console.error(error);
    redirect(res, "/signin.html?error=google_signin_failed");
  }
};
