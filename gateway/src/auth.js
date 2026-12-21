const jwt = require('jsonwebtoken');
const claims = require('./claims');

const PUBLIC = ['/auth/register', '/auth/login'];
const CATALOGUE = /^\/vehicles(\/(?!mine\/?$)[^/]+)?\/?$/;
const ROLES = ['acheteur', 'vendeur', 'transitaire', 'admin'];
const STATUTS = ['valide', 'non_valide'];
const nonEmpty = (v) => (typeof v === 'string' || typeof v === 'number') && String(v).trim() !== '';

module.exports = (secret) => (req, res, next) => {
  // Catalogue public, mais /vehicles/mine reste protégé ; un jeton éventuel est ignoré.
  if ((req.method === 'POST' && PUBLIC.includes(req.cleanPath)) || (req.method === 'GET' && CATALOGUE.test(req.cleanPath))) {
    delete req.headers.authorization;
    return next();
  }

  const match = /^Bearer (\S+)$/.exec(req.headers.authorization || '');
  if (!req.headers.authorization) return res.status(401).json({ message: "Jeton d'authentification manquant." });
  if (!match) return res.status(401).json({ message: "Format du jeton d'authentification invalide." });

  let payload;
  try {
    payload = jwt.verify(match[1], secret, { algorithms: ['HS256'] });
  } catch {
    return res.status(401).json({ message: 'Jeton invalide ou expiré.' });
  }
  const { ID, NAME, ROLE, STATUS } = claims;
  if (!nonEmpty(payload[ID]) || !nonEmpty(payload[NAME]) || !ROLES.includes(payload[ROLE]) || !STATUTS.includes(payload[STATUS])) {
    return res.status(401).json({ message: 'Contenu du jeton invalide.' });
  }
  req.headers['x-user-id'] = String(payload[ID]);
  req.headers['x-user-name'] = encodeURIComponent(payload[NAME]);
  req.headers['x-user-role'] = payload[ROLE];
  req.headers['x-user-status'] = payload[STATUS];
  delete req.headers.authorization;
  next();
};
