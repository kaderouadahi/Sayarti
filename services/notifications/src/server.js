const mongoose = require('mongoose');
const { loadConfig } = require('./config');
const { createApp } = require('./app');

async function start() {
  const { port, mongoUri, dbName } = loadConfig();
  try {
    await mongoose.connect(mongoUri, { dbName });
  } catch (err) {
    // Jamais err.message ni l'URI : ils peuvent contenir un mot de passe.
    console.error(`Connexion à MongoDB impossible (${err.name}).`);
    process.exit(1);
  }
  createApp().listen(port, (err) => {
    if (err) {
      console.error(`Écoute impossible sur le port ${port} (${err.code}).`);
      process.exit(1);
    }
    console.log(`Service Notifications prêt : connecté à MongoDB (base ${dbName}), port ${port}.`);
  });
}
start();
