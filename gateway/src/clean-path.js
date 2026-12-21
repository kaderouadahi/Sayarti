const path = require('node:path');

// Calcule UNE fois les formes du chemin (la query est ignorée) :
// req.midPath = décodé + minuscules + « \ » et « // » fusionnés en « / » (le proxy transforme « \ » en « / » après notre contrôle) ; req.cleanPath = idem avec « . » et « .. » résolus.
module.exports = (req, res, next) => {
  const url = req.originalUrl;
  const q = url.indexOf('?');
  // Le proxy coupe l'URL au « # » après notre contrôle.
  if (url.includes('#')) return res.status(400).json({ message: 'Chemin de la requête invalide.' });
  try {
    req.midPath = decodeURIComponent(q < 0 ? url : url.slice(0, q)).toLowerCase().replace(/[\\/]+/g, '/');
  } catch {
    return res.status(400).json({ message: 'Chemin de la requête invalide.' });
  }
  req.cleanPath = path.posix.normalize(req.midPath);
  next();
};
