const { Router } = require('express');
const mongoose = require('mongoose');
const Payment = require('../models/payment.model');

const router = Router();

router.post('/payments', async (req, res) => {
  // Seuls ces six champs sont lus : le statut reste celui par défaut (« bloque »).
  const { dossierId, acheteurId, acheteurNom, vendeurId, vendeurNom, montant } = req.body || {};
  try {
    const payment = await Payment.create({ dossierId, acheteurId, acheteurNom, vendeurId, vendeurNom, montant });
    res.status(201).json(payment);
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).json({ message: 'Données du paiement manquantes ou invalides.' });
    }
    if (err.code === 11000) return res.status(409).json({ message: 'Un paiement existe déjà pour ce dossier.' });
    throw err;
  }
});

// Passe un paiement « bloque » au statut visé. La demande répétée reste un succès.
const changerStatut = (vise, conflit) => async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ message: 'Identifiant de paiement invalide.' });
  }
  // Filtre sur « bloque » : de deux demandes simultanées, une seule modifie le paiement.
  const updated = await Payment.findOneAndUpdate(
    { _id: id, statut: 'bloque' },
    { statut: vise },
    { returnDocument: 'after' },
  );
  if (updated) return res.json(updated);

  const payment = await Payment.findById(id);
  if (!payment) return res.status(404).json({ message: 'Paiement introuvable.' });
  if (payment.statut === vise) return res.json(payment);
  res.status(409).json({ message: conflit });
};

router.patch(
  '/payments/:id/release',
  changerStatut('libere', 'Ce paiement a déjà été remboursé : il ne peut plus être libéré.'),
);
router.patch(
  '/payments/:id/refund',
  changerStatut('rembourse', 'Ce paiement a déjà été libéré : il ne peut plus être remboursé.'),
);

module.exports = router;
