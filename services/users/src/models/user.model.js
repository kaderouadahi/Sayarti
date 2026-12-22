const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    nom: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true, unique: true },
    telephone: { type: String, required: true, trim: true },
    // Contient le hachage bcrypt, jamais le mot de passe en clair.
    motDePasse: { type: String, required: true, select: false },
    role: { type: String, required: true, enum: ['acheteur', 'vendeur', 'transitaire', 'admin'] },
    statut: {
      type: String,
      required: true,
      enum: ['valide', 'non_valide'],
      // Vendeurs et transitaires attendent la validation de l'admin.
      default() {
        return ['vendeur', 'transitaire'].includes(this.role) ? 'non_valide' : 'valide';
      },
    },
  },
  { timestamps: true },
);

module.exports = mongoose.model('User', userSchema);
