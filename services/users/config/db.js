const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const User = require('../models/user.model');

async function connectDB() {
  const uri = process.env.MONGO_URI;
  const dbName = process.env.USERS_DB || 'users';

  if (!uri) {
    throw new Error('MONGO_URI manquant dans les variables d’environnement.');
  }

  await mongoose.connect(uri, { dbName });
  console.log(`Connecté à MongoDB (base: ${dbName})`);
}

async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password) {
    return;
  }

  const normalizedEmail = email.toLowerCase().trim();
  const exists = await User.findOne({ email: normalizedEmail });
  if (exists) {
    return;
  }

  const motDePasse = await bcrypt.hash(password, 10);
  await User.create({
    nom: 'Administrateur Sayarti',
    email: normalizedEmail,
    telephone: '0000000000',
    motDePasse,
    role: 'admin',
    statut: 'valide',
  });

  console.log('Compte administrateur initialisé.');
}

module.exports = { connectDB, seedAdmin };
