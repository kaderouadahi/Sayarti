const { Router } = require('express');
const Payment = require('../models/payment.model');

const router = Router();

router.get('/me', async (req, res) => {
  const { id } = req.user;
  res.json(await Payment.find({ $or: [{ acheteurId: id }, { vendeurId: id }] }).sort({ createdAt: -1 }));
});

router.get('/dossier/:id', async (req, res) => {
  const payment = await Payment.findOne({ dossierId: req.params.id });
  if (!payment) return res.status(404).json({ message: 'Paiement introuvable.' });
  // Écart voulu avec le document de conception : le transitaire choisi reçoit 403, car un paiement
  // n'enregistre pas le transitaire et Paiement n'appelle jamais Dossiers.
  const { id, role } = req.user;
  if (role !== 'admin' && id !== payment.acheteurId && id !== payment.vendeurId) {
    return res.status(403).json({ message: "Vous n'avez pas accès à ce paiement." });
  }
  res.json(payment);
});

module.exports = router;
