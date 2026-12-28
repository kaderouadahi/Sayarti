// Réservation et annulation (P3) : vrai serveur Express, Mongoose en mémoire, faux services voisins.
const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');
const Dossier = require('../src/models/dossier.model');
const app = require('../src/server');

const id = () => String(new mongoose.Types.ObjectId());
const ids = { acheteur: id(), vendeur: id() };
const vehiculeId = id();
const paiementId = id();

// Tel que le Catalogue le renvoie : à plat.
const VEHICULE = {
  _id: vehiculeId,
  vendeurId: ids.vendeur,
  vendeurNom: 'Vendeur test',
  marque: 'Peugeot',
  modele: '208',
  paysDepart: 'France',
  villeDepart: 'Marseille',
  annee: 2025,
  prix: 15000,
  statut: 'reserve',
};

let dossiers; // La « base » : identifiant -> dossier.
let appels; // Requêtes reçues par les faux voisins.
let pannes; // Fin de chemin -> code HTTP renvoyé à la place du succès.
let echecs; // Écritures en base qui doivent échouer.
let apiUrl;
let serveur;
let voisins;
const originaux = [];

const copie = (dossier) => dossier && new Dossier(dossier.toObject());
function remplacer(cible, nom, faux) {
  const ancien = cible[nom];
  originaux.push(() => { cible[nom] = ancien; });
  cible[nom] = faux;
}
const ecouter = (s) => new Promise((resolve) => {
  s.listen(0, '127.0.0.1', () => resolve(`http://127.0.0.1:${s.address().port}`));
});

function repondreVoisin(req, res) {
  let texte = '';
  req.on('data', (morceau) => { texte += morceau; });
  req.on('end', () => {
    const corps = texte ? JSON.parse(texte) : undefined;
    appels.push({ chemin: req.url, corps });
    const repondre = (statut, donnees) => {
      res.writeHead(statut, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(donnees));
    };
    const panne = Object.keys(pannes).find((fin) => req.url.endsWith(fin));
    if (panne) return repondre(pannes[panne], { message: 'Panne simulée.' });
    if (req.url.endsWith('/refund')) return repondre(200, { _id: paiementId, statut: 'rembourse' });
    if (req.url === '/internal/payments') return repondre(201, { ...corps, _id: paiementId, statut: 'bloque' });
    return repondre(200, VEHICULE);
  });
}

before(async () => {
  remplacer(Dossier, 'create', async (champs) => {
    const dossier = new Dossier(champs);
    await dossier.validate();
    dossiers.set(dossier.id, copie(dossier));
    return dossier;
  });
  remplacer(Dossier, 'findById', async (cle) => copie(dossiers.get(String(cle))) ?? null);
  remplacer(Dossier, 'findOneAndUpdate', async (filtre, maj) => {
    const dossier = dossiers.get(String(filtre._id));
    if (!dossier || dossier.statut !== filtre.statut) return null;
    dossier.set(maj.$set);
    if (maj.$push) dossier.historique.push(maj.$push.historique);
    if (maj.$pop) dossier.historique.pop();
    return copie(dossier);
  });
  remplacer(Dossier.prototype, 'save', async function save() {
    if (echecs.save) throw echecs.save;
    await this.validate();
    dossiers.set(this.id, copie(this));
    return this;
  });
  remplacer(Dossier.prototype, 'deleteOne', async function deleteOne() {
    appels.push({ chemin: 'deleteOne' });
    if (echecs.deleteOne) throw echecs.deleteOne;
    dossiers.delete(this.id);
  });

  voisins = http.createServer(repondreVoisin);
  const url = await ecouter(voisins);
  for (const nom of ['PAYMENTS_URL', 'CATALOGUE_URL', 'NOTIFICATIONS_URL']) process.env[nom] = url;
  process.env.INTERNAL_KEY = 'cle-test-non-reelle';
  serveur = http.createServer(app);
  apiUrl = await ecouter(serveur);
});

after(async () => {
  originaux.reverse().forEach((restaurer) => restaurer());
  await Promise.all([serveur, voisins].map((s) => new Promise((resolve) => s.close(resolve))));
});

beforeEach(() => {
  dossiers = new Map();
  appels = [];
  pannes = {};
  echecs = {};
});

function requete(methode, chemin, { role = 'acheteur', uid = ids[role], corps } = {}) {
  return fetch(`${apiUrl}/dossiers${chemin}`, {
    method: methode,
    headers: {
      'Content-Type': 'application/json',
      'X-User-Id': uid,
      'X-User-Name': role,
      'X-User-Role': role,
      'X-User-Status': 'valide',
    },
    body: corps && JSON.stringify(corps),
  });
}
const reserver = () => requete('POST', '', { corps: { vehiculeId } });
const annuler = (dossierId, options) => requete('PATCH', `/${dossierId}/cancel`, options);
const confirmer = (dossierId) => requete('PATCH', `/${dossierId}/confirm-sale`, { role: 'vendeur' });
const nombreAppels = (fin) => appels.filter((a) => a.chemin.endsWith(fin)).length;

// Un dossier « Réservé » complet, déjà en base.
function dossierEnBase(champs = {}) {
  const dossier = new Dossier({
    acheteurId: ids.acheteur,
    acheteurNom: 'Acheteur test',
    vendeurId: ids.vendeur,
    vehiculeId,
    paiementId,
    historique: [{ statut: 'reserve' }],
    ...champs,
  });
  dossiers.set(dossier.id, dossier);
  return dossier.id;
}

describe('réservation', () => {
  it('réussie : 201, résumé complet, paiement enregistré', async () => {
    const reponse = await reserver();
    assert.equal(reponse.status, 201);
    const { _id } = await reponse.json();
    const dossier = dossiers.get(_id).toObject();
    assert.deepEqual(dossier.vehicule, {
      marque: 'Peugeot', modele: '208', paysDepart: 'France', villeDepart: 'Marseille', annee: 2025,
    });
    assert.equal(dossier.paiementId, paiementId);
    assert.equal(appels.find((a) => a.chemin === '/internal/payments').corps.montant, 15000);
  });
});

describe('annulation avant la création du paiement', () => {
  it('sans paiement : 409, aucun appel, statut inchangé', async () => {
    const dossierId = dossierEnBase({ paiementId: undefined });
    const reponse = await annuler(dossierId);
    assert.equal(reponse.status, 409);
    assert.match((await reponse.json()).message, /paiement/);
    assert.equal(appels.length, 0);
    assert.equal(dossiers.get(dossierId).statut, 'reserve');
  });

  it('contrôles dans l’ordre : 404, 403, puis statut avant paiement', async () => {
    assert.equal((await annuler(id())).status, 404);
    const sansPaiement = dossierEnBase({ paiementId: undefined });
    assert.equal((await annuler(sansPaiement, { uid: id() })).status, 403);
    for (const champs of [{ paiementId: undefined }, {}]) {
      const reponse = await annuler(dossierEnBase({ statut: 'vente_confirmee', ...champs }));
      assert.equal(reponse.status, 409);
      assert.match((await reponse.json()).message, /statut actuel/);
    }
    assert.equal(appels.length, 0);
  });
});

describe('annulation et pannes des services voisins', () => {
  for (const role of ['acheteur', 'vendeur']) {
    it(`annulation par le ${role} : 200, un remboursement, une remise en vente`, async () => {
      const dossierId = dossierEnBase();
      assert.equal((await annuler(dossierId, { role })).status, 200);
      assert.equal(dossiers.get(dossierId).statut, 'annule');
      assert.equal(nombreAppels('/refund'), 1);
      assert.equal(nombreAppels('/release'), 1);
    });
  }

  it('panne du Paiement : 503, rien d’enregistré, la vente reste possible', async () => {
    const dossierId = dossierEnBase();
    pannes = { '/refund': 503 };
    assert.equal((await annuler(dossierId)).status, 503);
    assert.equal(dossiers.get(dossierId).statut, 'reserve');
    assert.equal(dossiers.get(dossierId).remboursementConfirme, false);
    assert.equal(nombreAppels('/release'), 0);
    assert.equal((await confirmer(dossierId)).status, 200);
  });

  it('panne du Catalogue après remboursement : vente refusée, puis relance sans second remboursement', async () => {
    const dossierId = dossierEnBase();
    pannes = { '/release': 503 };
    let reponse = await annuler(dossierId);
    assert.equal(reponse.status, 503);
    assert.match((await reponse.json()).message, /remboursement est fait.*[Rr]elancez l’annulation/);
    assert.equal(dossiers.get(dossierId).statut, 'reserve');
    assert.equal(dossiers.get(dossierId).remboursementConfirme, true);

    reponse = await confirmer(dossierId);
    assert.equal(reponse.status, 409);
    assert.match((await reponse.json()).message, /déjà été remboursé.*annulation/);
    assert.equal(nombreAppels('/sold'), 0);

    pannes = {};
    assert.equal((await annuler(dossierId)).status, 200);
    assert.equal(dossiers.get(dossierId).statut, 'annule');
    assert.equal(nombreAppels('/refund'), 1);
  });

  for (const code of [404, 409]) {
    it(`Catalogue en ${code} après remboursement : 503 aussi`, async () => {
      const dossierId = dossierEnBase();
      pannes = { '/release': code };
      assert.equal((await annuler(dossierId)).status, 503);
      assert.equal(dossiers.get(dossierId).statut, 'reserve');
    });
  }
});

describe('réservation défaite après un échec', () => {
  const erreurSave = () => Object.assign(new Error('Enregistrement impossible.'), { status: 422 });
  const nettoyage = () => appels
    .map((a) => a.chemin)
    .filter((chemin) => /refund$|release$|^deleteOne$/.test(chemin))
    .map((chemin) => chemin.split('/').pop());

  it('save() échoue après le paiement : remboursement, remise en vente, suppression', async () => {
    echecs.save = erreurSave();
    assert.equal((await reserver()).status, 422);
    assert.deepEqual(nettoyage(), ['refund', 'release', 'deleteOne']);
    assert.equal(dossiers.size, 0);
  });

  it('remboursement aussi en échec : nettoyage terminé, identifiants journalisés', async (t) => {
    const journal = t.mock.method(console, 'error', () => {});
    echecs.save = erreurSave();
    pannes = { '/refund': 503 };
    assert.equal((await reserver()).status, 422);
    const { dossierId } = appels.find((a) => a.chemin === '/internal/payments').corps;
    assert.deepEqual(nettoyage(), ['refund', 'release', 'deleteOne']);
    assert.equal(dossiers.size, 0);
    const lignes = journal.mock.calls.map((c) => c.arguments.join(' ')).join('\n');
    assert.ok(lignes.includes(paiementId) && lignes.includes(dossierId), lignes);
  });

  it('suppression aussi en échec : l’erreur d’origine est renvoyée', async (t) => {
    const journal = t.mock.method(console, 'error', () => {});
    echecs = { save: erreurSave(), deleteOne: new Error('Suppression impossible.') };
    const reponse = await reserver();
    assert.equal(reponse.status, 422);
    assert.equal((await reponse.json()).message, 'Enregistrement impossible.');
    assert.match(journal.mock.calls.map((c) => c.arguments.join(' ')).join('\n'), /Suppression impossible/);
  });

  it('paiement non créé : remise en vente et suppression, aucun remboursement', async () => {
    pannes = { '/internal/payments': 503 };
    assert.equal((await reserver()).status, 503);
    assert.deepEqual(nettoyage(), ['release', 'deleteOne']);
    assert.equal(dossiers.size, 0);
  });
});
