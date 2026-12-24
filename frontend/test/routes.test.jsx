import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CLE, adresse, cliquer, fauxFetch, ouvrirSession, rendre, session, titre } from './outils.jsx';

const menu = () => {
  const nav = screen.getByRole('navigation');
  return [...nav.querySelectorAll('a, button')].map((e) => e.textContent);
};

const lien = (nom) => within(screen.getByRole('navigation')).getByRole('link', { name: nom });

async function seConnecter(reponse) {
  const faux = fauxFetch(200, reponse);
  fireEvent.change(screen.getByLabelText('Adresse e-mail'), { target: { value: 'a@b.dz' } });
  fireEvent.change(screen.getByLabelText('Mot de passe'), { target: { value: 'x' } });
  await cliquer(screen.getByRole('button', { name: 'Se connecter' }));
  return faux;
}

const COMMUN = ['Notifications', 'Profil', 'Déconnexion'];

describe('menu', () => {
  it('visiteur', async () => {
    await rendre();
    expect(menu()).toEqual(['Accueil', 'Catalogue', 'Créer un compte', 'Connexion']);
  });

  it.each([
    ['acheteur', ['Mon dossier', 'Paiements']],
    ['vendeur', ['Mes annonces', 'Mes dossiers', 'Paiements']],
    ['transitaire', ['Demandes de devis', 'Mes dossiers']],
    ['admin', ['Comptes', 'Dossiers']],
  ])('%s', async (role, liens) => {
    ouvrirSession(session(role));
    await rendre();
    expect(menu()).toEqual(['Accueil', 'Catalogue', ...liens, ...COMMUN]);
  });

  it('le bouton du menu s’ouvre et se referme au changement de page', async () => {
    await rendre();
    const bouton = screen.getByRole('button', { name: 'Menu' });
    expect(bouton.getAttribute('aria-expanded')).toBe('false');
    expect(document.getElementById(bouton.getAttribute('aria-controls'))).not.toBeNull();
    await cliquer(bouton);
    expect(bouton.getAttribute('aria-expanded')).toBe('true');
    await cliquer(lien('Catalogue'));
    expect(bouton.getAttribute('aria-expanded')).toBe('false');
  });
});

const PUBLIQUES = [
  ['/', 'Importez votre voiture en Algérie'],
  ['/connexion', 'Connexion'],
  ['/inscription', 'Créer un compte'],
  ['/catalogue', 'Catalogue'],
  ['/vehicules/42', 'Fiche du véhicule'],
  ['/nimporte/quoi', 'Page introuvable'],
];

const TOUS = ['acheteur', 'vendeur', 'transitaire', 'admin'];
const PROTEGEES = [
  ['/profil', TOUS, 'Mon profil'],
  ['/admin/comptes', ['admin'], 'Comptes'],
  ['/vendeur/annonces', ['vendeur'], 'Mes annonces'],
  ['/transitaire/demandes', ['transitaire'], 'Demandes de devis'],
  ['/dossiers', TOUS, 'Dossiers'],
  ['/dossiers/7', TOUS, 'Suivi du dossier'],
  ['/admin/dossiers', ['admin'], 'Tous les dossiers'],
  ['/paiements', TOUS, 'Paiements'],
  ['/notifications', TOUS, 'Notifications'],
];

describe('accès aux pages', () => {
  it.each(PUBLIQUES)('%s est publique', async (chemin, attendu) => {
    await rendre(chemin);
    expect(titre()).toBe(attendu);
    expect(adresse()).toBe(chemin);
  });

  it.each(PROTEGEES)('%s : visiteur redirigé vers la connexion', async (chemin) => {
    await rendre(chemin);
    expect(adresse()).toBe('/connexion');
  });

  it.each(PROTEGEES.flatMap(([chemin, roles, attendu]) => TOUS.map((role) => [chemin, role, roles.includes(role) ? attendu : 'Accès refusé'])))(
    '%s pour %s : %s',
    async (chemin, role, attendu) => {
      ouvrirSession(session(role));
      await rendre(chemin);
      expect(titre()).toBe(attendu);
    },
  );

  it('indique qui réalise l’écran', async () => {
    ouvrirSession(session());
    await rendre('/notifications');
    expect(screen.getByText('Écran à réaliser par P5')).toBeTruthy();
  });

  it('ramène le visiteur à la page demandée, avec sa query', async () => {
    await rendre('/dossiers/7?onglet=documents');
    const reponse = session('acheteur');
    const faux = await seConnecter(reponse);
    expect(adresse()).toBe('/dossiers/7?onglet=documents');
    expect(titre()).toBe('Suivi du dossier');
    expect(JSON.parse(faux.mock.calls[0][1].body)).toEqual({ email: 'a@b.dz', motDePasse: 'x' });
    expect(faux.mock.calls[0][0]).toMatch(/\/auth\/login$/);
    expect(JSON.parse(localStorage.getItem(CLE))).toEqual(reponse);
  });

  it('transitaire non validé : page d’attente, puis reconnexion', async () => {
    ouvrirSession(session('transitaire', 'non_valide'));
    await rendre('/transitaire/demandes');
    expect(titre()).toBe('Compte en attente de validation');
    expect(screen.getByRole('status').textContent).toMatch(/attend la validation/);
    await cliquer(screen.getByRole('button', { name: 'Se reconnecter' }));
    expect(adresse()).toBe('/connexion');
    expect(localStorage.getItem(CLE)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('vendeur non validé : accède à ses annonces, avec l’information', async () => {
    ouvrirSession(session('vendeur', 'non_valide'));
    await rendre('/vendeur/annonces');
    expect(titre()).toBe('Mes annonces');
    expect(screen.getByRole('status').textContent).toMatch(/attend la validation/);
  });

  it('accueil : les sept statuts dans l’ordre', async () => {
    await rendre();
    const etapes = within(screen.getByRole('list', { name: 'De la réservation à la remise des clés' })).getAllByRole('heading');
    expect(etapes.map((e) => e.textContent)).toEqual(['Réservé', 'Vente confirmée', 'Transitaire choisi', 'Expédié', 'Au port', 'Dédouané', 'Remis']);
  });
});

describe('session', () => {
  it('supprime un jeton expiré au chargement', async () => {
    ouvrirSession(session('acheteur', 'valide', Date.now() / 1000 - 1));
    await rendre('/profil');
    expect(adresse()).toBe('/connexion');
    expect(localStorage.getItem(CLE)).toBeNull();
  });

  it.each([
    ['pas du JSON', '{oups'],
    ['jeton indéchiffrable', JSON.stringify({ token: 'abc', user: { role: 'acheteur' } })],
    ['utilisateur absent', JSON.stringify({ token: session().token })],
    ['null', 'null'],
  ])('supprime une session illisible : %s', async (_, valeur) => {
    localStorage.setItem(CLE, valeur);
    await rendre('/profil');
    expect(adresse()).toBe('/connexion');
    expect(localStorage.getItem(CLE)).toBeNull();
  });

  it('déconnexion volontaire depuis une page protégée : accueil, sans message', async () => {
    ouvrirSession(session());
    await rendre('/profil');
    await cliquer(screen.getByRole('button', { name: 'Déconnexion' }));
    expect(adresse()).toBe('/');
    expect(localStorage.getItem(CLE)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
