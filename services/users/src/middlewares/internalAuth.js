function internalAuth(req, res, next) {
  const providedKey = req.get('x-internal-key');
  const expectedKey = process.env.INTERNAL_KEY;

  if (!expectedKey || !providedKey || providedKey !== expectedKey) {
    return res.status(401).json({ message: 'Clé interne invalide ou absente.' });
  }

  return next();
}

module.exports = internalAuth;
