const { Router } = require('express');
const mongoose = require('mongoose');
const Notification = require('../models/notification.model');

const router = Router();

// Filtre des notifications de l'utilisateur ; l'admin reçoit aussi celles adressées à son rôle.
const pourDestinataire = ({ id, role }) =>
  role === 'admin' ? { $or: [{ destinataireId: id }, { destinataireRole: 'admin' }] } : { destinataireId: id };

router.get('/me', async (req, res) => {
  res.json(await Notification.find(pourDestinataire(req.user)).sort({ createdAt: -1 }));
});

router.patch('/:id/read', async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ message: 'Identifiant de notification invalide.' });
  }
  const updated = await Notification.findOneAndUpdate(
    { _id: id, ...pourDestinataire(req.user) },
    { lu: true },
    { returnDocument: 'after' },
  );
  if (updated) return res.json(updated);

  // Lecture seule, pour choisir entre 404 et 403.
  if (!(await Notification.findById(id))) return res.status(404).json({ message: 'Notification introuvable.' });
  res.status(403).json({ message: 'Cette notification ne vous est pas destinée.' });
});

module.exports = router;
