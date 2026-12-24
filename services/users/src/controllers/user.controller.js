const User = require('../models/user.model');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_NOM_LENGTH = 100;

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

    if (
      typeof nom !== 'string' || !nom.trim() ||
      typeof email !== 'string' || !email.trim() ||
      typeof telephone !== 'string' || !telephone.trim()
    ) {
      return res.status(400).json({ message: 'Les champs nom, email et telephone sont obligatoires.' });
    }

    const cleanNom = nom.trim();
    const cleanEmail = email.toLowerCase().trim();
    const cleanTelephone = telephone.trim();

    if (cleanNom.length > MAX_NOM_LENGTH) {
      return res.status(400).json({ message: `Le nom ne doit pas dépasser ${MAX_NOM_LENGTH} caractères.` });
    }

    if (!EMAIL_REGEX.test(cleanEmail)) {
      return res.status(400).json({ message: 'Adresse e-mail invalide.' });
    }

    const user = await User.findByIdAndUpdate(
      req.user.id,
      { $set: { nom: cleanNom, email: cleanEmail, telephone: cleanTelephone } },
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

    const targetUser = await User.findById(req.params.id);
    if (!targetUser) {
      return res.status(404).json({ message: 'Utilisateur introuvable.' });
    }

    if (['acheteur', 'admin'].includes(targetUser.role)) {
      return res.status(422).json({
        message: 'La validation ne s’applique qu’aux comptes vendeur et transitaire.',
      });
    }

    targetUser.statut = statut;
    await targetUser.save();

    return res.status(200).json(serializeUser(targetUser));
  } catch (err) {
    return next(err);
  }
}

module.exports = { getMe, updateMe, listUsers, updateVerification };
