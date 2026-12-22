const mongoose = require('mongoose');

// Séquestre simulé : aucune transaction réelle.
const paymentSchema = new mongoose.Schema(
  {
    // Un seul paiement par dossier. Pas de ref : les dossiers sont dans une autre base.
    dossierId: { type: String, required: true, unique: true },
    acheteurId: { type: String, required: true },
    acheteurNom: { type: String, required: true, trim: true },
    vendeurId: { type: String, required: true },
    vendeurNom: { type: String, required: true, trim: true },
    // En euros.
    montant: { type: Number, required: true, min: 1 },
    statut: { type: String, required: true, enum: ['bloque', 'libere', 'rembourse'], default: 'bloque' },
  },
  { timestamps: true },
);

module.exports = mongoose.model('Payment', paymentSchema);
