const Quote = require('../models/quote.model');
const services = require('../services/interne');
const httpError = require('../utils/httpError');
const { changerStatut } = require('../utils/statuts');
const { trouverDossier } = require('./dossier.controller');

// Passe à « expiré » les devis dont la date de validité est dépassée.
function expirerDevis(dossierId) {
  return Quote.updateMany(
    { dossierId, statut: 'en_attente', dateValidite: { $lt: new Date() } },
    { statut: 'expire' },
  );
}

function lireDevis(body = {}) {
  const { transport, fraisPort, fraisDedouanement, mode, delaiSemaines } = body;
  const montants = [transport, fraisPort, fraisDedouanement];
  const dateValidite = new Date(body.dateValidite || '');

  if (!montants.every((m) => Number.isFinite(m) && m >= 0)) {
    throw httpError(400, 'Les trois montants doivent être des nombres positifs ou nuls.');
  }
  if (!['roulier', 'conteneur'].includes(mode)) {
    throw httpError(400, 'Le mode doit être « roulier » ou « conteneur ».');
  }
  if (!Number.isInteger(delaiSemaines) || delaiSemaines < 1) {
    throw httpError(400, 'Le délai doit être un nombre entier de semaines (au moins 1).');
  }
  if (Number.isNaN(dateValidite.getTime())) {
    throw httpError(400, 'La date de validité est invalide.');
  }
  if (dateValidite <= new Date()) {
    throw httpError(422, 'La date de validité doit être dans le futur.');
  }
  return { transport, fraisPort, fraisDedouanement, mode, delaiSemaines, dateValidite };
}

// POST /dossiers/:id/quotes
async function createQuote(req, res) {
  const dossier = await trouverDossier(req.params.id);
  if (dossier.statut !== 'vente_confirmee') {
    throw httpError(409, 'Ce dossier n’attend pas de devis.');
  }
  if (await Quote.exists({ dossierId: dossier._id, transitaireId: req.user.id, statut: 'retire' })) {
    throw httpError(403, 'Vous avez été retiré de ce dossier.');
  }

  const devis = lireDevis(req.body);
  await expirerDevis(dossier._id);

  let quote;
  try {
    quote = await Quote.create({
      ...devis,
      dossierId: dossier._id,
      transitaireId: req.user.id,
      transitaireNom: req.user.nom,
    });
  } catch (err) {
    if (err.code === 11000) throw httpError(409, 'Vous avez déjà un devis en attente sur ce dossier.');
    throw err;
  }

  await services.notifier(dossier.acheteurId, dossier._id, 'devis_recu', 'Vous avez reçu un nouveau devis.');
  return res.status(201).json(quote);
}

// GET /dossiers/:id/quotes : l'acheteur et l'admin voient tout, un transitaire seulement le sien.
async function getQuotes(req, res) {
  const dossier = await trouverDossier(req.params.id);
  const filtre = { dossierId: dossier._id };

  if (req.user.role === 'transitaire') filtre.transitaireId = req.user.id;
  if (req.user.role === 'acheteur' && dossier.acheteurId !== req.user.id) {
    throw httpError(403, 'Ce dossier n’est pas le vôtre.');
  }

  await expirerDevis(dossier._id);
  return res.json(await Quote.find(filtre).sort({ createdAt: -1 }));
}

// PATCH /dossiers/:id/quotes/:quoteId/accept
async function acceptQuote(req, res) {
  const { _id: dossierId, acheteurId } = await trouverDossier(req.params.id);
  if (acheteurId !== req.user.id) throw httpError(403, 'Ce dossier n’est pas le vôtre.');

  await expirerDevis(dossierId);
  const quote = await Quote.findOne({ _id: req.params.quoteId, dossierId });
  if (!quote) throw httpError(404, 'Devis introuvable.');
  if (quote.statut === 'expire') throw httpError(422, 'Ce devis a expiré.');
  if (quote.statut !== 'en_attente') throw httpError(409, 'Ce devis ne peut plus être accepté.');

  const dossier = await changerStatut(dossierId, 'vente_confirmee', 'transitaire_choisi', req.user.id, {
    transitaireId: quote.transitaireId,
    transitaireNom: quote.transitaireNom,
  });

  quote.statut = 'accepte';
  await quote.save();
  await Quote.updateMany({ dossierId, statut: 'en_attente' }, { statut: 'refuse' });

  await services.notifier(quote.transitaireId, dossierId, 'changement_statut', 'Votre devis a été accepté.');
  await services.notifier(dossier.vendeurId, dossierId, 'changement_statut', 'Le transitaire a été choisi.');
  return res.json(dossier);
}

module.exports = { createQuote, getQuotes, acceptQuote };
