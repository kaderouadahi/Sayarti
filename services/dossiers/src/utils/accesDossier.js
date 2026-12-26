const mongoose = require('mongoose');
const Dossier = require('../models/dossier.model');
const httpError = require('./httpError');

function participant(dossier, user) {
  return ['acheteur', 'vendeur', 'transitaire'].includes(user.role)
    && !!user.id && dossier[user.role + 'Id'] === user.id;
}
async function charger(id, user, adminAutorise = false) {
  if (!mongoose.isValidObjectId(id)) throw httpError(400, 'Identifiant invalide.');
  const dossier = await Dossier.findById(id);
  if (!dossier) throw httpError(404, 'Dossier introuvable.');
  if (!(adminAutorise && user.role === 'admin') && !participant(dossier, user)) {
    throw httpError(403, 'Vous ne participez pas à ce dossier.');
  }
  return dossier;
}
const idsParticipants = (d) => [...new Set([d.acheteurId, d.vendeurId, d.transitaireId].filter(Boolean))];
function litigeOuvert(d) { return d.litiges.find(l => !l.decision); }
module.exports = { participant, charger, idsParticipants, litigeOuvert };
