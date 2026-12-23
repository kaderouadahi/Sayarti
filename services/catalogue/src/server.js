const express = require('express');
const cors = require('cors');
const { connectDB } = require('./config/db');
const vehiclesRoutes = require('./routes/vehicles.routes');
const internalRoutes = require('./routes/internal.routes');
const errorHandler = require('./middlewares/errorHandler');

const app = express();
app.use(cors({ origin: process.env.FRONTEND_ORIGIN || '*' }));
app.use(express.json());

app.get('/health', (req, res) => res.status(200).json({ status: 'ok' }));

app.use('/vehicles', vehiclesRoutes);
app.use('/internal', internalRoutes);

app.use((req, res) => res.status(404).json({ message: 'Route introuvable.' }));
app.use(errorHandler);

const port = Number(process.env.CATALOGUE_PORT || process.env.PORT || 3002);

connectDB()
    .then(() => {
        app.listen(port, () => console.log(`Service catalogue à l’écoute sur le port ${port}`));
    })
    .catch((err) => {
        console.error('Échec du démarrage du service catalogue :', err.message);
        process.exit(1);
    });