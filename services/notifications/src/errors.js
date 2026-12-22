const notFound = (req, res) => res.status(404).json({ message: 'Route introuvable.' });

// Gestionnaire d'erreurs final.
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  if (res.headersSent) return res.destroy();
  if (err.status >= 400 && err.status < 500) return res.status(400).json({ message: 'Requête illisible.' });
  console.error(err);
  res.status(500).json({ message: 'Erreur interne du service Notifications.' });
};
module.exports = { notFound, errorHandler };
