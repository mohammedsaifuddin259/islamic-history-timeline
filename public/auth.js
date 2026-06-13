const authStatus = document.querySelector("#authStatus");
const signinForm = document.querySelector("#signinForm");
const signupForm = document.querySelector("#signupForm");
const verificationHelp = document.querySelector("#verificationHelp");
const developmentVerifyLink = document.querySelector("#developmentVerifyLink");

const authErrors = {
  google_not_configured: "Google sign in is not configured yet.",
  invalid_google_state: "Google sign in expired. Please try again.",
  missing_google_code: "Google did not return a sign-in code. Please try again.",
  google_email_not_verified: "Your Google email is not verified.",
  google_signin_failed: "Google sign in failed. Please try again."
};

function showUrlError() {
  if (!authStatus) return;
  const error = new URLSearchParams(window.location.search).get("error");
  if (error && authErrors[error]) {
    authStatus.textContent = authErrors[error];
  }
}

async function authRequest(url, form) {
  const payload = Object.fromEntries(new FormData(form).entries());
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || "Something went wrong.");
  }
  return data;
}

function handleAuth(form, url, successText, options = {}) {
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    authStatus.textContent = "Please wait...";
    try {
      const data = await authRequest(url, form);
      authStatus.textContent = data.message || successText;
      if (options.showVerification) {
        if (verificationHelp) verificationHelp.hidden = false;
        if (data.developmentLink) {
          developmentVerifyLink.href = data.developmentLink;
          developmentVerifyLink.hidden = false;
        }
        return;
      }
      window.location.href = "/#add-entry";
    } catch (error) {
      authStatus.textContent = error.message;
    }
  });
}

if (signinForm) {
  handleAuth(signinForm, "/api/auth/signin", "Signed in. Opening the timeline...");
}

if (signupForm) {
  handleAuth(signupForm, "/api/auth/signup", "Account created. Please check your email.", {
    showVerification: true
  });
}

showUrlError();
