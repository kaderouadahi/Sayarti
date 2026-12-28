const Dossier = require('../models/dossier.model');
const services = require('../services/interne');
const httpError = require('../utils/httpError');
const { changerStatut, annulerChangement } = require('../utils/statuts');

// POST /dossiers : scénario 1, la réservation.
async function createDossier(req, res) {
  const { vehiculeId } = req.body || {};
  if (typeof vehiculeId !== 'string' || !vehiculeId.trim()) {
    throw httpError(400, 'Le champ vehiculeId est obligatoire.');
  }

  // 1. Créer le dossier. L'index unique refuse un second dossier actif.
  let dossier;
  try {
    dossier = await Dossier.create({
      acheteurId: req.user.id,
      acheteurNom: req.user.nom,
      vehiculeId: vehiculeId.trim(),
      historique: [{ statut: 'reserve', auteurId: req.user.id }],
    });
  } catch (err) {
    if (err.code === 11000) throw httpError(409, 'Vous avez déjà un dossier actif.');
    throw err;
  }

  // 2 et 3. Réserver le véhicule, puis bloquer l'argent. En cas d'échec, tout défaire.
  let vehiculeReserve = false;
  let paiementId;
  try {
    const reservation = await services.reserverVehicule(dossier.vehiculeId);
    vehiculeReserve = true;

    const paiement = await services.creerPaiement({
      dossierId: String(dossier._id),
      acheteurId: dossier.acheteurId,
      acheteurNom: dossier.acheteurNom,
      vendeurId: reservation.vendeurId,
      vendeurNom: reservation.vendeurNom,
      montant: reservation.prix,
    });

    paiementId = paiement._id || paiement.id;

    // Le Catalogue renvoie le véhicule à plat.
    const { marque, modele, paysDepart, villeDepart, annee } = reservation;
    dossier.set({
      vendeurId: reservation.vendeurId,
      vendeurNom: reservation.vendeurNom,
      prix: reservation.prix,
      vehicule: { marque, modele, paysDepart, villeDepart, annee },
      paiementId,
    });
    await dossier.save();
  } catch (err) {
    if (paiementId) {
      await services.rembourser(paiementId)
        .catch((e) => console.error(`Paiement ${paiementId} du dossier ${dossier._id} non remboursé : ${e.message}`));
    }
    if (vehiculeReserve) {
      await services.libererVehicule(dossier.vehiculeId)
        .catch((e) => console.error(`Véhicule ${dossier.vehiculeId} non libéré : ${e.message}`));
    }
    await dossier.deleteOne()
      .catch((e) => console.error(`Dossier ${dossier._id} non supprimé : ${e.message}`));
    throw err;
  }

  await services.notifier(dossier.vendeurId, dossier._id, 'changement_statut', 'Un acheteur a réservé votre véhicule.');
  return res.status(201).json(dossier);
}

// GET /dossiers/me : les dossiers où l'on est participant.
async function getMyDossiers(req, res) {
  const { id } = req.user;
  const dossiers = await Dossier.find({
    $or: [{ acheteurId: id }, { vendeurId: id }, { transitaireId: id }],
  }).sort({ createdAt: -1 });
  return res.json(dossiers);
}

// GET /dossiers/awaiting-quotes : résumé seulement, sans l'identité des participants.
async function getAwaitingQuotes(req, res) {
  const dossiers = await Dossier.find({ statut: 'vente_confirmee' })
    .select('vehicule createdAt statut')
    .sort({ createdAt: -1 });
  return res.json(dossiers);
}

async function trouverDossier(id) {
  const dossier = await Dossier.findById(id);
  if (!dossier) throw httpError(404, 'Dossier introuvable.');
  return dossier;
}

// PATCH /dossiers/:id/confirm-sale
async function confirmSale(req, res) {
  const { vendeurId, remboursementConfirme } = await trouverDossier(req.params.id);
  if (vendeurId !== req.user.id) throw httpError(403, 'Ce dossier ne concerne pas vos véhicules.');
  if (remboursementConfirme) {
    throw httpError(409, 'L’acheteur a déjà été remboursé : terminez l’annulation au lieu de confirmer la vente.');
  }

  const dossier = await changerStatut(req.params.id, 'reserve', 'vente_confirmee', req.user.id);
  try {
    await services.vendreVehicule(dossier.vehiculeId);
  } catch (err) {
    await annulerChangement(dossier._id, 'reserve', 'vente_confirmee');
    throw err;
  }

  await services.notifier(dossier.acheteurId, dossier._id, 'changement_statut', 'La vente est confirmée.');
  return res.json(dossier);
}

// PATCH /dossiers/:id/cancel : seulement au statut « Réservé ».
async function cancelDossier(req, res) {
  const trouve = await trouverDossier(req.params.id);
  const { acheteurId, vendeurId, statut, paiementId } = trouve;
  const concerne = req.user.role === 'acheteur' ? acheteurId : vendeurId;
  if (concerne !== req.user.id) throw httpError(403, 'Ce dossier n’est pas le vôtre.');

  if (statut !== 'reserve') throw httpError(409, 'Cette action n’est pas possible au statut actuel du dossier.');
  // Réservation encore en cours : annuler maintenant laisserait l'argent bloqué.
  if (!paiementId) throw httpError(409, 'La réservation n’est pas terminée : le paiement n’est pas encore enregistré.');

  // Le dossier reste « reserve » tant que tout n'est pas fini : l'annulation peut être relancée.
  if (!trouve.remboursementConfirme) {
    await services.rembourser(paiementId);
    trouve.remboursementConfirme = true;
    await trouve.save();
  }
  try {
    await services.libererVehicule(trouve.vehiculeId);
  } catch {
    throw httpError(503, 'Le remboursement est fait, mais le véhicule n’est pas remis en vente. Relancez l’annulation.');
  }
  const dossier = await changerStatut(req.params.id, 'reserve', 'annule', req.user.id);

  const autre = req.user.role === 'acheteur' ? dossier.vendeurId : dossier.acheteurId;
  await services.notifier(autre, dossier._id, 'changement_statut', 'La réservation a été annulée.');
  return res.json(dossier);
}

module.exports = { createDossier, getMyDossiers, getAwaitingQuotes, confirmSale, cancelDossier, trouverDossier };
