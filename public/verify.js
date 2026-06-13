const verifyStatus = document.querySelector("#verifyStatus");
const verifyTitle = document.querySelector("#verifyTitle");
const continueLink = document.querySelector("#continueLink");

async function verifyEmail() {
  const token = new URLSearchParams(window.location.search).get("token");
  if (!token) {
    verifyTitle.textContent = "Missing Link";
    verifyStatus.textContent = "This verification link is missing a token.";
    return;
  }

  const response = await fetch(`/api/auth/verify?token=${encodeURIComponent(token)}`);
  const data = await response.json();
  if (!response.ok) {
    verifyTitle.textContent = "Could Not Verify";
    verifyStatus.textContent = data.error || "Verification failed.";
    return;
  }

  verifyTitle.textContent = "Email Verified";
  verifyStatus.textContent = `Welcome, ${data.user.name}. Your account is ready.`;
  continueLink.hidden = false;
}

verifyEmail().catch(() => {
  verifyTitle.textContent = "Could Not Verify";
  verifyStatus.textContent = "Something went wrong while verifying your email.";
});
