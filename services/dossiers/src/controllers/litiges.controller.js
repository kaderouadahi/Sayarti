const Dossier = require('../models/dossier.model');
const Quote = require('../models/quote.model');
const services = require('../services/interne');
const httpError = require('../utils/httpError');
const { charger, idsParticipants, litigeOuvert } = require('../utils/accesDossier');
const { AVANT_EXPEDITION, changerStatut } = require('../utils/statuts');

const MOTIFS = ['ne_repond_plus','vehicule_non_conforme','transitaire_n_avance_pas','frais_non_payes','aucun_devis_exploitable','autre'];
const ROLES = ['acheteur','vendeur','transitaire'];
const DECISIONS = ['annulation','remplacement_transitaire','rejet'];
function texte(v, nom) {
  if (typeof v !== 'string' || !v.trim() || v.trim().length > 5000) throw httpError(400, nom + ' obligatoire (5000 caractères maximum).');
  return v.trim();
}
async function notifierTous(d, message, extras = []) {
  await Promise.all([...new Set([...idsParticipants(d), ...extras].filter(Boolean))]
    .map(id => services.notifier(id, d._id, 'litige', message)));
}
async function ouvrir(req,res) {
  const d = await charger(req.params.id, req.user);
  if (!AVANT_EXPEDITION.includes(d.statut) || litigeOuvert(d)) throw httpError(409, 'Un litige ne peut être ouvert qu’avant l’expédition, après confirmation.');
  const { motif, partieVisee, piecesJointes = [] } = req.body || {};
  if (!MOTIFS.includes(motif)) throw httpError(400, 'Motif inconnu.');
  const description = texte(req.body?.description, 'Description');
  if (motif === 'aucun_devis_exploitable') {
    if (partieVisee) throw httpError(400, 'Ce motif ne vise aucun participant.');
    if (d.statut !== 'vente_confirmee' || await Quote.exists({ dossierId: d._id, statut: 'en_attente', dateValidite: { $gt: new Date() } })) {
      throw httpError(409, 'Des devis exploitables existent ou un transitaire est déjà choisi.');
    }
  } else if (!ROLES.includes(partieVisee) || partieVisee === req.user.role || !d[partieVisee+'Id']) {
    throw httpError(400, 'Choisissez un autre participant du dossier.');
  }
  if (!Array.isArray(piecesJointes) || piecesJointes.some(id => typeof id !== 'string' || !d.documents.id(id))) {
    throw httpError(400, 'Les pièces jointes doivent appartenir au dossier.');
  }
  d.litiges.push({ auteurId: req.user.id, auteurRole: req.user.role, partieVisee: partieVisee || undefined, motif, description, piecesJointes: [...new Set(piecesJointes)] });
  const maj = await changerStatut(d._id,d.statut,'litige',req.user.id,
    { statutAvantLitige: d.statut, litiges: d.litiges.map(l => l.toObject()) }, { exception: 'ouverture_litige' });
  await Promise.all([notifierTous(d,'Un litige a été ouvert.'),services.notifierAdmin(d._id,'Un litige nécessite votre intervention.')]);
  return res.status(201).json(maj);
}
async function repondre(req,res) {
  const d = await charger(req.params.id, req.user);
  const l = litigeOuvert(d);
  if (d.statut !== 'litige' || !l) throw httpError(409,'Aucun litige ouvert.');
  if (req.user.role !== l.partieVisee || d[l.partieVisee+'Id'] !== req.user.id) throw httpError(403,'Seule la partie visée peut répondre.');
  if (l.reponse || l.dateReponse || l.remboursementConfirme) throw httpError(409,'Une réponse a déjà été donnée ou la résolution a commencé.');
  l.reponse = texte(req.body?.reponse,'Réponse');
  l.dateReponse = new Date();
  await d.save();
  await Promise.all([notifierTous(d,'Une réponse au litige a été déposée.'),services.notifierAdmin(d._id,'Une réponse au litige est disponible.')]);
  return res.json(d);
}
async function resoudre(req,res) {
  const d = await charger(req.params.id, req.user, true);
  const l = litigeOuvert(d);
  if (d.statut !== 'litige' || !l) throw httpError(409,'Aucun litige ouvert.');
  const { decision } = req.body || {};
  if (!DECISIONS.includes(decision)) throw httpError(400,'Décision invalide.');
  const justification = texte(req.body?.justification,'Justification');
  if (l.remboursementConfirme && decision !== 'annulation') throw httpError(409,'Le remboursement est confirmé : seule l’annulation peut être terminée.');
  let vers = d.statutAvantLitige;
  if (!AVANT_EXPEDITION.includes(vers)) throw httpError(409,'Statut précédent invalide.');
  const champs = {};
  let extras = [];
  if (decision === 'annulation') {
    if (l.partieVisee === 'transitaire') throw httpError(409,'Un transitaire en faute doit être remplacé.');
    if (!d.paiementId) throw httpError(503,'Paiement indisponible.');
    if (!l.remboursementConfirme) {
      try { await services.rembourser(d.paiementId); }
      catch { throw httpError(503,'Remboursement non confirmé : le dossier reste en litige.'); }
      l.remboursementConfirme = true;
      await d.save();
    }
    try { await services.libererVehicule(d.vehiculeId); }
    catch { throw httpError(503,'Remboursement confirmé, remise en vente non confirmée. Réessayez l’annulation.'); }
    await Quote.updateMany({ dossierId: d._id, statut: { $in: ['en_attente','accepte'] } }, { statut: 'refuse' });
    vers = 'annule';
  } else if (decision === 'remplacement_transitaire') {
    if (vers !== 'transitaire_choisi' || !d.transitaireId || l.partieVisee !== 'transitaire') throw httpError(409,'Aucun transitaire visé à remplacer.');
    const anciens = await Quote.find({ dossierId: d._id }).select('transitaireId');
    extras = anciens.map(q=>q.transitaireId);
    await Quote.updateMany({ dossierId:d._id, transitaireId:d.transitaireId },{ statut:'retire' });
    await Quote.updateMany({ dossierId:d._id, statut:'refuse', dateValidite:{ $gt:new Date() } },{ statut:'en_attente' });
    await Quote.updateMany({ dossierId:d._id, statut:{ $in:['en_attente','refuse'] }, dateValidite:{ $lte:new Date() } },{ statut:'expire' });
    champs.transitaireId = null;
    champs.transitaireNom = null;
    vers = 'vente_confirmee';
  }
  l.decision = decision;
  l.justification = justification;
  l.dateDecision = new Date();
  const maj = await changerStatut(d._id,'litige',vers,req.user.id,
    { ...champs, statutAvantLitige:null, litiges:d.litiges.map(x=>x.toObject()) },{ exception:'resolution_litige' });
  await notifierTous(d,'Le litige a été résolu : '+decision.replaceAll('_',' ')+'.',extras);
  return res.json(maj);
}
module.exports = { ouvrir,repondre,resoudre };
