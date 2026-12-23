const express = require('express');
const { connectDB, seedAdmin } = require('./config/db');

const authRoutes = require('./routes/auth.routes');
const userRoutes = require('./routes/user.routes');
const internalRoutes = require('./routes/internal.routes');
const errorHandler = require('./middlewares/errorHandler');

const app = express();
app.use(express.json());

app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.use('/auth', authRoutes);
app.use('/users', userRoutes);
app.use('/internal', internalRoutes);

app.use((req, res) => {
  res.status(404).json({ message: 'Route introuvable.' });
});

app.use(errorHandler);

const port = Number(process.env.USERS_PORT || process.env.PORT || 3001);

async function start() {
  await connectDB();
  await seedAdmin();

  app.listen(port, () => {
    console.log(`Service users à l’écoute sur le port ${port}`);
  });
}

start().catch((err) => {
  console.error('Échec du démarrage du service users :', err.message);
  process.exit(1);
});
