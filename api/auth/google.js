const crypto = require("crypto");
const { STATE_COOKIE, appUrl, cookie, redirect } = require("../_auth");

module.exports = function handler(req, res) {
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    redirect(res, "/signin.html?error=google_not_configured");
    return;
  }

  const state = crypto.randomBytes(24).toString("hex");
  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", process.env.GOOGLE_CLIENT_ID);
  authUrl.searchParams.set("redirect_uri", `${appUrl(req)}/auth/google/callback`);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", "openid email profile");
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("prompt", "select_account");

  redirect(res, authUrl.toString(), [cookie(STATE_COOKIE, state, 600)]);
};
