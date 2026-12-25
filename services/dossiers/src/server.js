const express = require('express');
const { connectDB } = require('./config/db');
const userContext = require('./middlewares/userContext');
const errorHandler = require('./middlewares/errorHandler');
const dossierRoutes = require('./routes/dossier.routes');
const quoteRoutes = require('./routes/quote.routes');
const Dossier = require('./models/dossier.model');
const Quote = require('./models/quote.model');

const app = express();
app.use(express.json());

app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.use('/dossiers', userContext, dossierRoutes, quoteRoutes);
// P4 : ajouter ici les routes de suivi, documents et litiges.

app.use((req, res) => {
  res.status(404).json({ message: 'Route introuvable.' });
});

app.use(errorHandler);

const port = Number(process.env.DOSSIERS_PORT || 3003);

async function start() {
  await connectDB();
  // Les index uniques doivent exister avant la première demande.
  await Promise.all([Dossier.init(), Quote.init()]);
  app.listen(port, () => {
    console.log(`Service dossiers à l’écoute sur le port ${port}`);
  });
}

if (require.main === module) {
start().catch((err) => {
  console.error('Échec du démarrage du service dossiers :');
  console.error(err);
  process.exit(1);
});
}

module.exports = app;
