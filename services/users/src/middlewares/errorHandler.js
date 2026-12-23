function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  if (err && err.code === 11000) {
    return res.status(409).json({ message: 'Cette adresse e-mail est déjà utilisée.' });
  }

  if (err && err.name === 'CastError') {
    return res.status(400).json({ message: 'Identifiant invalide.' });
  }

  if (err && err.name === 'ValidationError') {
    return res.status(422).json({ message: 'Données invalides.' });
  }

  const status = err && Number.isInteger(err.status) ? err.status : 500;
  const message =
    status === 500
      ? 'Erreur interne du service utilisateurs.'
      : err.message || 'Erreur de requête.';

  return res.status(status).json({ message });
}

module.exports = errorHandler;
