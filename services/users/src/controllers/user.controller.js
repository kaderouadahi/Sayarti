const User = require('../models/user.model');

function serializeUser(user) {
  return {
    id: user._id.toString(),
    nom: user.nom,
    email: user.email,
    telephone: user.telephone,
    role: user.role,
    statut: user.statut,
  };
}

async function getMe(req, res, next) {
  try {
    const user = await User.findById(req.user.id).lean();
    if (!user) {
      return res.status(404).json({ message: 'Utilisateur introuvable.' });
    }

    return res.status(200).json(serializeUser(user));
    
  } catch (err) {
    return next(err);
  }
}

async function updateMe(req, res, next) {
  try {
    
    const { nom, telephone, email } = req.body || {};
    const updates = {};

    if (typeof nom === 'string' && nom.trim()) updates.nom = nom.trim();
    
    if (typeof telephone === 'string' && telephone.trim()) updates.telephone = telephone.trim();
    
    if (typeof email === 'string' && email.trim()) updates.email = email.toLowerCase().trim();

    const user = await User.findByIdAndUpdate(
      req.user.id,
      { $set: updates },
      { new: true, runValidators: true }
    ).lean();

    if (!user) {
      return res.status(404).json({ message: 'Utilisateur introuvable.' });
    }

    return res.status(200).json(serializeUser(user));
  } catch (err) {
    return next(err);
  }
}

async function listUsers(req, res, next) {
  try {
    const users = await User.find().sort({ createdAt: -1 }).lean();
    return res.status(200).json(users.map(serializeUser));
  } catch (err) {
    return next(err);
  }
}

async function updateVerification(req, res, next) {
  try {
    const { statut } = req.body || {};

    if (!['valide', 'non_valide'].includes(statut)) {
      return res.status(400).json({ message: 'Statut de vérification invalide.' });
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { $set: { statut } },
      { new: true, runValidators: true }
    ).lean();

    if (!user) {
      return res.status(404).json({ message: 'Utilisateur introuvable.' });
    }

    return res.status(200).json(serializeUser(user));
  } catch (err) {
    return next(err);
  }
}

module.exports = { getMe, updateMe, listUsers, updateVerification };
