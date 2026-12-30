const Dossier = require('../models/dossier.model');
const services = require('../services/interne');
const httpError = require('../utils/httpError');
const { charger, idsParticipants } = require('../utils/accesDossier');
const { ETAPES, STATUTS, APRES_EXPEDITION, changerStatut } = require('../utils/statuts');

async function details(req, res) {
  const d = await charger(req.params.id, req.user, true);
  const contacts = [];
  let erreurCoordonnees;
  // Le détail reste consultable en cas de panne Users ; les coordonnées ne sont jamais inventées.
  if (req.user.role === 'admin' || (d.transitaireId && (d.statut === 'transitaire_choisi' || APRES_EXPEDITION.includes(d.statut) || ['remis', 'litige'].includes(d.statut)))) {
    try {
      const resultats = await Promise.all(['acheteur', 'vendeur', 'transitaire']
        .filter(role => d[role + 'Id'] && (req.user.role === 'admin' || d[role + 'Id'] !== req.user.id))
        .map(async role => ({ ...await services.contact(d[role + 'Id']), role })));
      contacts.push(...resultats);
    } catch { erreurCoordonnees = 'Coordonnées temporairement indisponibles (service Utilisateurs).'; }
  }
  return res.json({ ...d.toObject(), contacts, ...(erreurCoordonnees ? { erreurCoordonnees } : {}) });
}

async function listeAdmin(req, res) {
  const statut = req.query.statut;
  if (statut !== undefined && !STATUTS.includes(statut)) throw httpError(400, 'Statut inconnu.');
  return res.json(await Dossier.find(statut ? { statut } : {}).sort({ createdAt: -1 }));
}

const LIBELLES = { expedie: 'Expédié', au_port: 'Au port', dedouane: 'Dédouané', remis: 'Remis' };

async function avancer(req, res) {
  const d = await charger(req.params.id, req.user, true);
  const vers = req.body?.statut;
  if (!STATUTS.includes(vers)) throw httpError(400, 'Statut invalide.');
  const admin = req.user.role === 'admin';
  if (!admin && req.user.role !== 'transitaire') throw httpError(403, 'Seul le transitaire choisi peut faire avancer le dossier.');
  if (admin) {
    if (vers !== 'remis' || !APRES_EXPEDITION.includes(d.statut)) throw httpError(409, 'Clôture administrative impossible.');
  } else {
    if (!['transitaire_choisi', ...APRES_EXPEDITION].includes(d.statut) || ETAPES[ETAPES.indexOf(d.statut) + 1] !== vers) {
      throw httpError(409, 'Vous devez respecter l’ordre des étapes.');
    }
  }
  if (vers === 'expedie') {
    if (!d.paiementId) throw httpError(503, 'Paiement indisponible pour ce dossier.');
    try { await services.libererPaiement(d.paiementId); }
    catch { throw httpError(503, 'Le paiement n’a pas été confirmé. Le statut reste inchangé.'); }
  }
  const maj = await changerStatut(d._id, d.statut, vers, req.user.id, {}, { exception: admin ? 'cloture_admin' : undefined });
  await Promise.all(idsParticipants(d).filter(id => id !== req.user.id)
    .map(id => services.notifier(id, d._id, 'changement_statut', 'Le dossier est passé au statut : ' + LIBELLES[vers] + '.')));
  return res.json(maj);
}
module.exports = { details, listeAdmin, avancer };
