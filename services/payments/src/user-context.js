module.exports = (req, res, next) => {
  const id = req.get('X-User-Id');
  const role = req.get('X-User-Role');
  if (!id || !role) return res.status(401).json({ message: "En-têtes d'authentification manquants." });
  req.user = { id, role };
  next();
};
