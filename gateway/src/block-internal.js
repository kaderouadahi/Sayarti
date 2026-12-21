const isInternal = (p) => p === '/internal' || p.startsWith('/internal/');

// Testé sur la forme avant ET après résolution des « .. » (sinon /internal/x/..%2f..%2fusers/... passerait).
module.exports = (req, res, next) => {
  if (isInternal(req.midPath) || isInternal(req.cleanPath)) {
    return res.status(403).json({ message: "Cette route n'est pas accessible depuis l'extérieur." });
  }
  next();
};
