module.exports = function handler(req, res) {
  res.status(400).json({ error: "Email/password sign up is not enabled on Vercel. Use Continue with Google." });
};
