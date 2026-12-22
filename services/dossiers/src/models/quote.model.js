const mongoose = require('mongoose');

const quoteSchema = new mongoose.Schema(
  {
    // Même base que les dossiers.
    dossierId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'Dossier' },
    transitaireId: { type: String, required: true },
    transitaireNom: { type: String, required: true, trim: true },
    // Montants en euros.
    transport: { type: Number, required: true, min: 0 },
    fraisPort: { type: Number, required: true, min: 0 },
    fraisDedouanement: { type: Number, required: true, min: 0 },
    mode: { type: String, required: true, enum: ['roulier', 'conteneur'] },
    delaiSemaines: { type: Number, required: true, min: 1, validate: Number.isInteger },
    dateValidite: { type: Date, required: true },
    statut: { type: String, required: true, enum: ['en_attente', 'accepte', 'refuse', 'expire', 'retire'], default: 'en_attente' },
  },
  { timestamps: true, toJSON: { virtuals: true } },
);

// Calculé, jamais enregistré.
quoteSchema.virtual('total').get(function () {
  return this.transport + this.fraisPort + this.fraisDedouanement;
});

// Un seul devis en attente par transitaire et par dossier.
quoteSchema.index(
  { dossierId: 1, transitaireId: 1 },
  { unique: true, partialFilterExpression: { statut: 'en_attente' } },
);

module.exports = mongoose.model('Quote', quoteSchema);
