// Gestionnaire d'erreurs final.
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  if (res.headersSent) return res.destroy();
  res.status(500).json({ message: 'Erreur interne de la passerelle.' });
};
module.exports = { errorHandler };
