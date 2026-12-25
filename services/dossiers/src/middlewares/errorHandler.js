function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  if (err?.type === 'entity.too.large') return res.status(422).json({ message: 'Le fichier ou la requête dépasse la taille autorisée.' });
  if (err && err.name === 'CastError') {
    return res.status(400).json({ message: 'Identifiant invalide.' });
  }

  const status = err && Number.isInteger(err.status) ? err.status : 500;
  if (status === 500) {
    console.error(err);
  }
  const message = status === 500 ? 'Erreur interne du service dossiers.' : err.message;

  return res.status(status).json({ message });
}

module.exports = errorHandler;
