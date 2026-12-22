const mongoose = require('mongoose');

// Le contrôle « plus de 3 ans ou diesel » (422) se fait dans le service Catalogue
// avant l'enregistrement, pas ici.
const vehicleSchema = new mongoose.Schema(
  {
    // Identifiant reçu dans X-User-Id : pas de ref, les utilisateurs sont dans une autre base.
    vendeurId: { type: String, required: true },
    vendeurNom: { type: String, required: true, trim: true },
    marque: { type: String, required: true, trim: true },
    modele: { type: String, required: true, trim: true },
    paysDepart: { type: String, required: true, trim: true },
    villeDepart: { type: String, required: true, trim: true },
    annee: { type: Number, required: true, validate: Number.isInteger },
    datePremiereCirculation: { type: Date, required: true },
    kilometrage: { type: Number, required: true, min: 0 },
    // En euros.
    prix: { type: Number, required: true, min: 1 },
    motorisation: { type: String, required: true, enum: ['essence', 'hybride', 'electrique'] },
    // Adresses ou chemins des images.
    photos: [String],
    statut: { type: String, required: true, enum: ['disponible', 'reserve', 'vendu'], default: 'disponible' },
  },
  { timestamps: true },
);

module.exports = mongoose.model('Vehicle', vehicleSchema);
