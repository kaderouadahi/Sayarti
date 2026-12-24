const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const User = require('../models/user.model');

const ROLES_AUTORISES_INSCRIPTION = ['acheteur', 'vendeur', 'transitaire'];
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_NOM_LENGTH = 100;
const MIN_PASSWORD_LENGTH = 8;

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

async function register(req, res, next) {
  try {
    const { nom, email, telephone, motDePasse, role } = req.body || {};

    if (!nom || !email || !telephone || !motDePasse || !role) {
      return res.status(400).json({ message: 'Tous les champs obligatoires (y compris le rôle) sont requis.' });
    }

    const cleanNom = String(nom).trim();
    const cleanEmail = String(email).toLowerCase().trim();
    const cleanTelephone = String(telephone).trim();
    const cleanPassword = String(motDePasse);
    const requestedRole = typeof role === 'string' ? role.trim().toLowerCase() : '';

    if (!cleanNom || !cleanEmail || !cleanTelephone || !requestedRole) {
      return res.status(400).json({ message: 'Tous les champs obligatoires (y compris le rôle) sont requis.' });
    }

    if (cleanNom.length > MAX_NOM_LENGTH) {
      return res.status(400).json({ message: `Le nom ne doit pas dépasser ${MAX_NOM_LENGTH} caractères.` });
    }

    if (!EMAIL_REGEX.test(cleanEmail)) {
      return res.status(400).json({ message: 'Adresse e-mail invalide.' });
    }

    if (cleanPassword.length < MIN_PASSWORD_LENGTH) {
      return res.status(400).json({
        message: `Le mot de passe doit contenir au moins ${MIN_PASSWORD_LENGTH} caractères.`,
      });
    }

    if (requestedRole === 'admin') {
      return res.status(403).json({ message: 'La création du rôle admin est interdite.' });
    }

    if (!ROLES_AUTORISES_INSCRIPTION.includes(requestedRole)) {
      return res.status(400).json({ message: 'Rôle invalide.' });
    }

    const passwordHash = await bcrypt.hash(cleanPassword, 10);

    const user = await User.create({
      nom: cleanNom,
      email: cleanEmail,
      telephone: cleanTelephone,
      motDePasse: passwordHash,
      role: requestedRole,
    });

    return res.status(201).json(serializeUser(user));
  } catch (err) {
    return next(err);
  }
}

async function login(req, res, next) {
  try {
    const { email, motDePasse } = req.body || {};

    if (!email || !motDePasse) {
      return res.status(400).json({ message: 'E-mail et mot de passe requis.' });
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail }).select('+motDePasse');

    if (!user) {
      return res.status(401).json({ message: 'Identifiants invalides.' });
    }

    const passwordValid = await bcrypt.compare(String(motDePasse), user.motDePasse);
    if (!passwordValid) {
      return res.status(401).json({ message: 'Identifiants invalides.' });
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      return res.status(500).json({ message: 'Configuration JWT manquante.' });
    }

    const token = jwt.sign(
      { id: user._id.toString(), nom: user.nom, role: user.role, statut: user.statut },
      secret,
      { algorithm: 'HS256', expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    return res.status(200).json({
      token,
      user: serializeUser(user),
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { register, login };
