const { cookie } = require("../_auth");

module.exports = function handler(req, res) {
  res.setHeader("Set-Cookie", cookie("session", "", 0));
  res.status(200).json({ ok: true });
};
