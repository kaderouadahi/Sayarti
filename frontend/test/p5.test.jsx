import { act, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { formaterDate, formaterPrix } from '../src/utils/dossiers.js';
import { cliquer, ouvrirSession, rendre, session } from './outils.jsx';

const SIMULATION = 'Simulation pédagogique — aucune transaction réelle';
const INDISPONIBLE = 'Paiement indisponible pour le moment.';
const STATUTS = [
  ['bloque', 'Bloqué', 'Le montant sera versé au vendeur quand le dossier passera à « Expédié ».'],
  ['libere', 'Libéré', 'Le montant a été versé au vendeur.'],
  ['rembourse', 'Remboursé', 'Le montant a été rendu à l’acheteur.'],
];
const DOSSIER = { _id: '7', statut: 'reserve', acheteurId: '1', vendeurId: 'v', vehicule: { marque: 'Peugeot', modele: '208', annee: 2025 }, historique: [], documents: [], litiges: [], contacts: [] };
const PAIEMENT = { _id: 'p1', dossierId: '7', acheteurNom: 'Amine Acheteur', vendeurNom: 'Victor Vendeur', montant: 15000, statut: 'bloque', createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-20T10:00:00Z' };
const notif = (autres) => ({ _id: 'n1', dossierId: '7', type: 'changement_statut', message: 'le dossier a changé', lu: false, createdAt: '2026-12-10T10:00:00Z', ...autres });

const json = (statut, corps) => new Response(JSON.stringify(corps), { status: statut });
const PANNE = [503, { message: 'Panne du service.' }];

// Chaque route vaut [statut, corps] ou une fonction qui renvoie une promesse de réponse.
function serveur(routes) {
  const faux = vi.fn(async (url, { method }) => {
    const route = routes[`${method} ${new URL(url).pathname}`] ?? [404, {}];
    return typeof route === 'function' ? route() : json(...route);
  });
  vi.stubGlobal('fetch', faux);
  return faux;
}
function differe() {
  const d = {};
  d.route = () => new Promise((resoudre) => { d.repondre = (statut, corps) => act(async () => resoudre(json(statut, corps))); });
  return d;
}
const appels = (faux, fin, methode = 'GET') => faux.mock.calls.filter(([url, o]) => url.endsWith(fin) && o.method === methode).length;
const principal = () => document.querySelector('main').textContent;
const bandeau = () => screen.queryByRole('alert');
const bouton = (name) => screen.queryByRole('button', { name });
const accueil = () => cliquer(within(screen.getByRole('navigation')).getByRole('link', { name: 'Accueil' }));

async function ouvrir(chemin, routes, role = 'acheteur') {
  ouvrirSession(session(role));
  const faux = serveur(routes);
  await rendre(chemin);
  return faux;
}

describe('séquestre sur la page du dossier', () => {
  const routes = (paiement = [200, PAIEMENT]) => ({
    'GET /dossiers/7': [200, DOSSIER],
    'GET /dossiers/7/quotes': [200, []],
    'GET /payments/dossier/7': paiement,
  });
  const bloc = () => screen.getByRole('heading', { name: 'Séquestre' }).closest('section').textContent;

  it.each(STATUTS)('%s : statut, montant, phrase et simulation', async (statut, libelle, phrase) => {
    await ouvrir('/dossiers/7', routes([200, { ...PAIEMENT, statut }]));
    for (const texte of [libelle, formaterPrix(15000), phrase, SIMULATION]) expect(bloc()).toContain(texte);
  });

  it('404 : aucun paiement enregistré', async () => {
    await ouvrir('/dossiers/7', routes([404, { message: 'Paiement introuvable.' }]));
    expect(bloc()).toContain('Aucun paiement enregistré pour ce dossier.');
    expect(bandeau()).toBeNull();
  });

  it('503 : message dans le bloc, suivi affiché, pas de bandeau', async () => {
    await ouvrir('/dossiers/7', routes(PANNE));
    expect(bloc()).toContain(INDISPONIBLE);
    expect(screen.getByRole('heading', { name: 'Suivi de l’importation' })).toBeTruthy();
    expect(bandeau()).toBeNull();
  });

  it('statut inconnu : paiement indisponible', async () => {
    await ouvrir('/dossiers/7', routes([200, { ...PAIEMENT, statut: 'autre' }]));
    expect(bloc()).toContain(INDISPONIBLE);
    expect(bandeau()).toBeNull();
  });

  it.each(['acheteur', 'vendeur', 'admin'])('visible pour le rôle %s', async (role) => {
    await ouvrir('/dossiers/7', routes(), role);
    expect(bloc()).toContain('Bloqué');
  });

  it('transitaire : ni bloc ni requête', async () => {
    const faux = await ouvrir('/dossiers/7', routes(), 'transitaire');
    expect(screen.queryByRole('heading', { name: 'Séquestre' })).toBeNull();
    expect(faux.mock.calls.some(([url]) => url.includes('/payments'))).toBe(false);
  });

  it('« Actualiser » recharge le paiement', async () => {
    const r = routes();
    await ouvrir('/dossiers/7', r);
    r['GET /payments/dossier/7'] = [200, { ...PAIEMENT, statut: 'libere' }];
    await cliquer(bouton('Actualiser'));
    expect(bloc()).toContain('Libéré');
  });
});

describe('page Paiements', () => {
  const routes = (paiements = [PAIEMENT], dossiers = [DOSSIER]) => ({
    'GET /payments/me': [200, paiements],
    'GET /dossiers/me': [200, dossiers],
  });

  it.each(STATUTS)('%s : détail et dates', async (statut, libelle, phrase) => {
    await ouvrir('/paiements', routes([{ ...PAIEMENT, statut }]));
    for (const texte of [libelle, phrase, formaterPrix(15000), 'Victor Vendeur', 'Amine Acheteur', `Bloqué le ${formaterDate(PAIEMENT.createdAt)}`, SIMULATION]) {
      expect(principal()).toContain(texte);
    }
    if (statut === 'bloque') expect(principal()).not.toContain(formaterDate(PAIEMENT.updatedAt));
    else expect(principal()).toContain(`${libelle} le ${formaterDate(PAIEMENT.updatedAt)}`);
  });

  it('dossier trouvé : véhicule et lien', async () => {
    await ouvrir('/paiements', routes());
    expect(principal()).toContain('Peugeot 208 (2025)');
    expect(screen.getByRole('link', { name: 'Voir le dossier' }).getAttribute('href')).toBe('/dossiers/7');
  });

  it('dossier introuvable : fin de l’identifiant, sans lien', async () => {
    await ouvrir('/paiements', routes([{ ...PAIEMENT, dossierId: 'abcdef0123456789' }]));
    expect(principal()).toContain('Dossier 23456789');
    expect(screen.queryByRole('link', { name: 'Voir le dossier' })).toBeNull();
  });

  it('panne de /dossiers/me seule : les paiements restent, sans bandeau', async () => {
    await ouvrir('/paiements', { ...routes(), 'GET /dossiers/me': PANNE });
    expect(principal()).toContain('Victor Vendeur');
    expect(principal()).toContain('Dossier 7');
    expect(bandeau()).toBeNull();
  });

  it('liste vide', async () => {
    await ouvrir('/paiements', routes([]));
    expect(principal()).toContain('Aucun paiement vous concernant.');
  });

  it('panne puis « Réessayer »', async () => {
    const r = { ...routes(), 'GET /payments/me': PANNE };
    await ouvrir('/paiements', r);
    expect(bandeau().textContent).toContain('Panne du service.');
    expect(principal()).not.toContain('Aucun paiement');
    r['GET /payments/me'] = [200, [PAIEMENT]];
    await cliquer(bouton('Réessayer'));
    expect(bandeau()).toBeNull();
    expect(principal()).toContain('Victor Vendeur');
  });

  it('réponse qui n’est pas un tableau : erreur', async () => {
    await ouvrir('/paiements', routes({}));
    expect(bandeau()).not.toBeNull();
    expect(bouton('Réessayer')).not.toBeNull();
    expect(principal()).not.toContain('Aucun paiement');
  });
});

describe('page Notifications', () => {
  const routes = (liste) => ({ 'GET /notifications/me': [200, liste] });
  const marquer = () => screen.queryAllByRole('button', { name: 'Marquer comme lue' });

  it.each([['changement_statut', 'Suivi'], ['devis_recu', 'Devis'], ['litige', 'Litige']])('%s : %s, message, date et lien', async (type, libelle) => {
    await ouvrir('/notifications', routes([notif({ type })]));
    for (const texte of [libelle, 'le dossier a changé', formaterDate('2026-12-10T10:00:00Z')]) expect(principal()).toContain(texte);
    expect(screen.getByRole('link', { name: 'Voir le dossier' }).getAttribute('href')).toBe('/dossiers/7');
  });

  it.each([
    [0, 'Aucune notification non lue'],
    [1, '1 notification non lue'],
    [2, '2 notifications non lues'],
  ])('compteur avec %i non lue(s)', async (n, texte) => {
    await ouvrir('/notifications', routes([0, 1].map((i) => notif({ _id: `n${i}`, lu: i >= n }))));
    expect(screen.getByText(texte)).toBeTruthy();
    expect(screen.queryAllByText('Non lue')).toHaveLength(n);
    expect(marquer()).toHaveLength(n);
  });

  it('marquer comme lue : une seule ligne change, sans recharger', async () => {
    const patch = differe();
    const faux = await ouvrir('/notifications', { ...routes([notif(), notif({ _id: 'n2' })]), 'PATCH /notifications/n1/read': patch.route });
    const [premier, second] = marquer();
    await cliquer(premier);
    expect(premier.disabled).toBe(true);
    expect(second.disabled).toBe(false);
    await patch.repondre(200, notif({ lu: true }));
    expect(appels(faux, '/notifications/n1/read', 'PATCH')).toBe(1);
    expect(appels(faux, '/notifications/me')).toBe(1);
    expect(marquer()).toHaveLength(1);
    expect(screen.queryAllByText('Non lue')).toHaveLength(1);
    expect(screen.getByText('1 notification non lue')).toBeTruthy();
  });

  it('PATCH en échec (503, puis réponse sans _id) : bandeau, reste non lue', async () => {
    const r = { ...routes([notif()]), 'PATCH /notifications/n1/read': PANNE };
    await ouvrir('/notifications', r);
    for (const reponse of [PANNE, [200, {}]]) {
      r['PATCH /notifications/n1/read'] = reponse;
      await cliquer(marquer()[0]);
      expect(bandeau()).not.toBeNull();
      expect(marquer()[0].disabled).toBe(false);
      expect(screen.getByText('1 notification non lue')).toBeTruthy();
    }
  });

  it('liste vide : le message seul', async () => {
    await ouvrir('/notifications', routes([]));
    expect(document.querySelector('main .contenu').textContent).toBe('Vous n’avez aucune notification.');
  });

  it('panne puis « Réessayer »', async () => {
    const r = { 'GET /notifications/me': PANNE };
    await ouvrir('/notifications', r);
    expect(bandeau().textContent).toContain('Panne du service.');
    expect(principal()).not.toContain('aucune notification');
    r['GET /notifications/me'] = [200, [notif()]];
    await cliquer(bouton('Réessayer'));
    expect(bandeau()).toBeNull();
    expect(principal()).toContain('le dossier a changé');
  });

  it('réponse qui n’est pas un tableau : erreur', async () => {
    await ouvrir('/notifications', routes({}));
    expect(bandeau()).not.toBeNull();
    expect(bouton('Réessayer')).not.toBeNull();
    expect(principal()).not.toContain('aucune notification');
  });
});

describe.each([['/paiements', '/payments/me'], ['/notifications', '/notifications/me']])('%s', (page, route) => {
  it('une erreur n’envoie pas de deuxième requête', async () => {
    const faux = await ouvrir(page, { [`GET ${route}`]: PANNE });
    await act(async () => new Promise((r) => setTimeout(r, 20)));
    expect(appels(faux, route)).toBe(1);
  });

  it('une erreur arrivée après un changement de page n’affiche rien', async () => {
    const get = differe();
    const faux = await ouvrir(page, { [`GET ${route}`]: get.route });
    expect(appels(faux, route)).toBe(1);
    await accueil();
    await get.repondre(...PANNE);
    expect(bandeau()).toBeNull();
    if (page !== '/notifications') return;

    const patch = differe();
    serveur({ [`GET ${route}`]: [200, [notif()]], 'PATCH /notifications/n1/read': patch.route });
    await cliquer(within(screen.getByRole('navigation')).getByRole('link', { name: 'Notifications' }));
    await cliquer(screen.getByRole('button', { name: 'Marquer comme lue' }));
    await accueil();
    await patch.repondre(...PANNE);
    expect(bandeau()).toBeNull();
  });
});
