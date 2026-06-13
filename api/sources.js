const { readJson } = require("./_data");

module.exports = function handler(req, res) {
  res.status(200).json({ sources: readJson("sources.json", []) });
};
