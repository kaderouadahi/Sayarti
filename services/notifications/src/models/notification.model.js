const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    destinataireId: {
      type: String,
      required() {
        return !this.destinataireRole;
      },
    },
    // Sert à avertir l'admin d'un litige, car Dossiers ne connaît pas son identifiant.
    destinataireRole: { type: String, enum: ['admin'] },
    dossierId: { type: String, required: true },
    type: { type: String, required: true, enum: ['changement_statut', 'devis_recu', 'litige'] },
    message: { type: String, required: true, trim: true },
    lu: { type: Boolean, default: false },
  },
  { timestamps: true },
);

module.exports = mongoose.model('Notification', notificationSchema);
