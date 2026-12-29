const { Router } = require('express');
const Notification = require('../models/notification.model');

const router = Router();

router.post('/notifications', async (req, res) => {
  // Seuls ces cinq champs sont lus : « lu » reste à sa valeur par défaut.
  const { destinataireId, destinataireRole, dossierId, type, message } = req.body || {};
  try {
    const notification = await Notification.create({ destinataireId, destinataireRole, dossierId, type, message });
    res.status(201).json(notification);
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).json({ message: 'Données de la notification manquantes ou invalides.' });
    }
    throw err;
  }
});

module.exports = router;
