const mongoose = require('mongoose');

async function connectDB() {
    const uri = process.env.MONGO_URI;
    const dbName = process.env.CATALOGUE_DB || 'catalogue';

    if (!uri) {
        throw new Error('MONGO_URI manquant dans les variables d’environnement.');
    }

    await mongoose.connect(uri, { dbName });
    console.log(`Connecté à MongoDB (base: ${dbName})`);
}

module.exports = { connectDB };