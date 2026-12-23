function userContext(req, res, next) {
  const id = req.get('x-user-id');
  const role = req.get('x-user-role');
  const statut = req.get('x-user-status');
  const rawName = req.get('x-user-name');

  if (!id || !role || !statut) {
    return res.status(401).json({ message: 'En-têtes d’authentification manquants.' });
  }


  
  let nom = '';
  if (typeof rawName === 'string' && rawName.length > 0) {
    try {
      nom = decodeURIComponent(rawName);
    } catch {
      return res.status(400).json({ message: 'En-tête x-user-name invalide.' });
    }
  }

  

  req.user = { id, nom, role, statut };
  return next();
}

module.exports = userContext;
