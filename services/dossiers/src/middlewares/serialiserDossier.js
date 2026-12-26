const httpError = require('../utils/httpError');
// Compose déploie une seule instance Dossiers. Le verrou par dossier protège
// les opérations P3/P4 qui impliquent plusieurs collections ou services.
const actifs = new Set();
module.exports = function serialiserDossier(handler) {
  return async (req, res, next) => {
    const id = req.params.id?.toLowerCase();
    if (!id) return handler(req, res, next);
    if (actifs.has(id)) throw httpError(409, 'Une opération est déjà en cours sur ce dossier.');
    actifs.add(id);
    try { return await handler(req, res, next); }
    finally { actifs.delete(id); }
  };
};
