// ATTENTION P4 : les règles de changement de statut doivent être centralisées ici.
// Version minimale écrite pour les besoins de P3 ; à compléter par P4.
const Dossier = require('../models/dossier.model');
const httpError = require('./httpError');

// Change le statut en une seule opération : réussit seulement si le dossier
// est encore au statut « de ». Deux demandes simultanées ne passent pas toutes les deux.
async function changerStatut(dossierId, de, vers, auteurId, champs = {}) {
  const dossier = await Dossier.findOneAndUpdate(
    { _id: dossierId, statut: de },
    { $set: { statut: vers, ...champs }, $push: { historique: { statut: vers, auteurId } } },
    { new: true },
  );
  if (!dossier) {
    throw httpError(409, 'Cette action n’est pas possible au statut actuel du dossier.');
  }
  return dossier;
}

// Revient en arrière quand un autre service n'a pas répondu.
async function annulerChangement(dossierId, de, vers) {
  const dossier = await Dossier.findOne({ _id: dossierId, statut: vers });
  if (!dossier) return;
  dossier.statut = de;
  dossier.historique.pop();
  await dossier.save();
}

module.exports = { changerStatut, annulerChangement };
