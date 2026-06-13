module.exports = function handler(req, res) {
  res.status(400).json({ error: "Email/password sign in is not enabled on Vercel. Use Continue with Google." });
};
