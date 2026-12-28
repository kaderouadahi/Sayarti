const mongoose = require('mongoose');

// Les règles de changement de statut sont dans le module de P4, pas ici.
const STATUTS = ['reserve', 'vente_confirmee', 'transitaire_choisi', 'expedie', 'au_port', 'dedouane', 'remis', 'litige', 'annule'];
const ROLES_LITIGE = ['acheteur', 'vendeur', 'transitaire'];

const historiqueSchema = new mongoose.Schema({
  statut: { type: String, required: true, enum: STATUTS },
  auteurId: String,
  date: { type: Date, default: Date.now },
});

const documentSchema = new mongoose.Schema({
  nom: { type: String, required: true },
  // Nom du fichier dans /data/documents.
  fichier: { type: String, required: true },
  mimeType: String,
  taille: Number,
  deposeParId: { type: String, required: true },
  deposeParNom: { type: String, required: true },
  date: { type: Date, default: Date.now },
});

const litigeSchema = new mongoose.Schema({
  auteurId: { type: String, required: true },
  auteurRole: { type: String, required: true, enum: ROLES_LITIGE },
  // Absente pour le motif aucun_devis_exploitable.
  partieVisee: { type: String, enum: ROLES_LITIGE },
  motif: {
    type: String,
    required: true,
    enum: ['ne_repond_plus', 'vehicule_non_conforme', 'transitaire_n_avance_pas', 'frais_non_payes', 'aucun_devis_exploitable', 'autre'],
  },
  description: { type: String, required: true, trim: true },
  // Identifiants de documents du dossier.
  piecesJointes: [String],
  dateOuverture: { type: Date, default: Date.now },
  reponse: String,
  dateReponse: Date,
  // Un litige sans décision est ouvert.
  decision: { type: String, enum: ['annulation', 'remplacement_transitaire', 'rejet'] },
  justification: String,
  dateDecision: Date,
  // Journal de compensation : éviter de rembourser deux fois si Catalogue échoue.
  remboursementConfirme: { type: Boolean, default: false },
});

// Le dossier est créé avant la réponse du Catalogue : vendeur, prix et véhicule
// ne peuvent donc pas être obligatoires.
// Jamais d'e-mail ni de téléphone ici : ils sont lus au service Utilisateurs.
const dossierSchema = new mongoose.Schema(
  {
    acheteurId: { type: String, required: true },
    acheteurNom: { type: String, required: true, trim: true },
    vehiculeId: { type: String, required: true },
    statut: { type: String, required: true, enum: STATUTS, default: 'reserve' },
    vendeurId: String,
    vendeurNom: String,
    transitaireId: String,
    transitaireNom: String,
    // En euros.
    prix: { type: Number, min: 1 },
    // Résumé du véhicule.
    vehicule: {
      marque: String,
      modele: String,
      paysDepart: String,
      villeDepart: String,
      annee: { type: Number, validate: Number.isInteger },
    },
    statutAvantLitige: { type: String, enum: ['vente_confirmee', 'transitaire_choisi'] },
    paiementId: String,
    // Évite un second remboursement, et la vente d'un véhicule déjà remboursé.
    remboursementConfirme: { type: Boolean, default: false },
    historique: [historiqueSchema],
    documents: [documentSchema],
    litiges: [litigeSchema],
  },
  { timestamps: true },
);

// Un seul dossier actif par acheteur. MongoDB refuse $nin et $ne dans un index partiel.
dossierSchema.index(
  { acheteurId: 1 },
  {
    unique: true,
    partialFilterExpression: { statut: { $in: STATUTS.filter((s) => !['remis', 'annule'].includes(s)) } },
  },
);

module.exports = mongoose.model('Dossier', dossierSchema);
