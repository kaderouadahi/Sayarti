function errorHandler(err, req, res, next) {
  if (err && err.code === 11000) {
    return res.status(409).json({ message: 'Cette adresse e-mail est déjà utilisée.' });
  }

  if (err && err.name === 'ValidationError') {
    return res.status(400).json({ message: err.message || 'Données invalides.' });
  }

  if (err && err.name === 'CastError') {
    return res.status(400).json({ message: 'Identifiant invalide.' });
  }

  const statusCode = err && Number.isInteger(err.statusCode) ? err.statusCode : 500;
  if (statusCode === 500) {
    console.error(err);
  }

  const message = statusCode === 500
    ? 'Erreur interne du serveur.'
    : (err.message || 'Requête invalide.');

  return res.status(statusCode).json({ message });
}

module.exports = errorHandler;
