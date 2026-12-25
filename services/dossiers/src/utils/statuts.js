// Module commun P3/P4 : seules les transitions définies ici sont autorisées.
const Dossier = require('../models/dossier.model');
const httpError = require('./httpError');

const ETAPES = ['reserve', 'vente_confirmee', 'transitaire_choisi', 'expedie', 'au_port', 'dedouane', 'remis'];
const STATUTS = [...ETAPES, 'litige', 'annule'];
const AVANT_EXPEDITION = ['vente_confirmee', 'transitaire_choisi'];
const APRES_EXPEDITION = ['expedie', 'au_port', 'dedouane'];

function transitionAutorisee(de, vers, exception) {
  if (exception === 'cloture_admin') return APRES_EXPEDITION.includes(de) && vers === 'remis';
  if (exception === 'ouverture_litige') return AVANT_EXPEDITION.includes(de) && vers === 'litige';
  if (exception === 'resolution_litige') return de === 'litige' && ['annule', ...AVANT_EXPEDITION].includes(vers);
  return (ETAPES.indexOf(de) >= 0 && ETAPES[ETAPES.indexOf(de) + 1] === vers && vers !== undefined)
    || (de === 'reserve' && vers === 'annule');
}

// Signature compatible P3. Les contrôleurs contrôlent qui peut demander la transition.
async function changerStatut(dossierId, de, vers, auteurId, champs = {}, options = {}) {
  if (!transitionAutorisee(de, vers, options.exception)) {
    throw httpError(409, 'Transition de statut interdite.');
  }
  const dossier = await Dossier.findOneAndUpdate(
    { _id: dossierId, statut: de, ...options.filtre },
    { $set: { ...champs, statut: vers }, $push: { historique: { statut: vers, auteurId } } },
    { new: true, runValidators: true },
  );
  if (!dossier) throw httpError(409, 'Cette action n’est pas possible au statut actuel du dossier.');
  return dossier;
}

// Compensation de P3 : uniquement pour les transitions que P3 peut annuler.
async function annulerChangement(dossierId, de, vers) {
  if (de !== 'reserve' || !['vente_confirmee', 'annule'].includes(vers)) {
    throw httpError(409, 'Compensation interdite.');
  }
  await Dossier.findOneAndUpdate({ _id: dossierId, statut: vers },
    { $set: { statut: de }, $pop: { historique: 1 } });
}

module.exports = { ETAPES, STATUTS, AVANT_EXPEDITION, APRES_EXPEDITION, transitionAutorisee, changerStatut, annulerChangement };
