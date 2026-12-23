function requireRole(...roles) {
  return (req, res, next) => {

    
    if (!req.user || !req.user.role) {
      return res.status(401).json({ message: 'Authentification requise.' });
    }

    
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Acces refusé pour ce role.' });
    }

    
    return next();
  };
}

module.exports = requireRole;
