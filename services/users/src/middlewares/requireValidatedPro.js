function requireValidatedPro(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ message: 'Authentification requise.' });
  }

  const isPro = req.user.role === 'vendeur' || req.user.role === 'transitaire';
  if (isPro && req.user.statut !== 'valide') {
    return res.status(403).json({ message: 'Compte professionnel non validé.' });
  }

  return next();
}

module.exports = requireValidatedPro;
