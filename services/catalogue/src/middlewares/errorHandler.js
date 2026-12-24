function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  if (err && err.name === 'CastError') {
    return res.status(400).json({ message: 'Identifiant invalide.' });
  }
  if (err && err.name === 'ValidationError') {
    return res.status(422).json({ message: 'Données du véhicule invalides.' });
  }

  const status = err && Number.isInteger(err.status) ? err.status : 500;
  if (status === 500) {
    console.error(err);
  }

  const message =
    status === 500
      ? 'Erreur interne du service catalogue.'
      : err.message || 'Erreur de requête.';

  return res.status(status).json({ message });
}

module.exports = errorHandler;