import { act, fireEvent, screen, within } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ErreurApi, api } from '../src/api.js';
import { useErreurs } from '../src/erreurs.jsx';
import { ROUTES } from '../src/routes.jsx';
import { CLE, adresse, cliquer, fauxFetch, ouvrirSession, rendre, session, titre } from './outils.jsx';

const EXPIREE = 'Session expirée, reconnectez-vous.';
const appeler = (...args) => act(() => api(...args).catch((e) => e));
const alerte = () => screen.queryByRole('alert')?.querySelector('p').textContent ?? null;

const nbRoutes = ROUTES.length;
afterEach(() => ROUTES.splice(nbRoutes));

function PageEssai() {
  const { afficherErreur } = useErreurs();
  return (
    <>
      <button onClick={() => api('/vehicles').catch(afficherErreur)}>Appeler</button>
      <button onClick={() => afficherErreur(new TypeError('détail interne'))}>Bug</button>
    </>
  );
}

function PageDouble() {
  const { afficherErreur } = useErreurs();
  const deux = () => ['/users/me', '/notifications'].forEach((c) => api(c).catch(afficherErreur));
  return <button onClick={deux}>Deux appels</button>;
}

function PageChargement() {
  const { afficherErreur } = useErreurs();
  useEffect(() => { api('/vehicles').catch(afficherErreur); }, [afficherErreur]);
  return null;
}

describe('401', () => {
  it('deux appels simultanés : le message de session expirée reste affiché', async () => {
    ROUTES.push({ chemin: '/essai', page: PageDouble, roles: ['acheteur'] });
    ouvrirSession(session());
    await rendre('/essai');
    fauxFetch(401, { message: 'Jeton invalide ou expiré.' });
    await cliquer(screen.getByRole('button', { name: 'Deux appels' }));
    expect(adresse()).toBe('/connexion');
    expect(alerte()).toBe(EXPIREE);
  });

  it.each(['/profil', '/catalogue'])('depuis %s : déconnecte et affiche le message sur la connexion', async (chemin) => {
    ouvrirSession(session());
    await rendre(chemin);
    fauxFetch(401, { message: 'Jeton invalide ou expiré.' });
    const erreur = await appeler('/users/me');
    expect(adresse()).toBe('/connexion');
    expect(localStorage.getItem(CLE)).toBeNull();
    expect(alerte()).toBe(EXPIREE);
    expect(erreur.message).toBe(EXPIREE);
  });

  it('garde le message quand la page elle-même affiche l’erreur, puis ramène à la page', async () => {
    ROUTES.push({ chemin: '/essai', page: PageEssai, roles: ['acheteur'] });
    ouvrirSession(session());
    await rendre('/essai');
    fauxFetch(401, { message: 'Jeton invalide ou expiré.' });
    await cliquer(screen.getByRole('button', { name: 'Appeler' }));
    expect(adresse()).toBe('/connexion');
    expect(alerte()).toBe(EXPIREE);
    fauxFetch(200, session());
    fireEvent.change(screen.getByLabelText('Adresse e-mail'), { target: { value: 'a@b.dz' } });
    fireEvent.change(screen.getByLabelText('Mot de passe'), { target: { value: 'x' } });
    await cliquer(screen.getByRole('button', { name: 'Se connecter' }));
    expect(adresse()).toBe('/essai');
    expect(alerte()).toBeNull();
  });

  it('à la connexion : garde le message du service, sans déconnecter', async () => {
    ouvrirSession(session());
    await rendre('/connexion');
    fauxFetch(401, { message: 'Identifiants invalides.' });
    fireEvent.change(screen.getByLabelText('Adresse e-mail'), { target: { value: 'a@b.dz' } });
    fireEvent.change(screen.getByLabelText('Mot de passe'), { target: { value: 'faux' } });
    await cliquer(screen.getByRole('button', { name: 'Se connecter' }));
    expect(alerte()).toBe('Identifiants invalides.');
    expect(localStorage.getItem(CLE)).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Se connecter' }).disabled).toBe(false);
  });

  it('une vieille requête ne ferme pas une session plus récente', async () => {
    ouvrirSession(session('acheteur'));
    await rendre('/profil');
    let repondre;
    vi.stubGlobal('fetch', () => new Promise((r) => { repondre = r; }));
    const vieille = api('/users/me').catch((e) => e);
    ouvrirSession(session('vendeur'));
    await act(async () => {
      repondre(new Response(null, { status: 401 }));
      await vieille;
    });
    expect(adresse()).toBe('/profil');
    expect(localStorage.getItem(CLE)).not.toBeNull();
  });
});

describe('api()', () => {
  it.each([400, 401, 403, 404, 409, 422, 500, 503, 418])('%i : message du service, sinon message français', async (statut) => {
    fauxFetch(statut, { message: 'Phrase du service.' });
    await expect(api('/x')).rejects.toMatchObject({ statut, message: 'Phrase du service.' });
    fauxFetch(statut, '<html>Bad gateway</html>');
    const erreur = await api('/x').catch((e) => e);
    expect(erreur).toBeInstanceOf(ErreurApi);
    expect(erreur.statut).toBe(statut);
    expect(erreur.message).toMatch(/^[A-ZÉ].*\.$/);
  });

  it('donne un message par défaut différent à chaque code', async () => {
    const messages = [];
    for (const statut of [400, 401, 403, 404, 409, 422, 500, 503, 418]) {
      fauxFetch(statut);
      messages.push((await api('/x').catch((e) => e)).message);
    }
    expect(new Set(messages).size).toBe(9);
  });

  it('passerelle injoignable : statut 0', async () => {
    vi.stubGlobal('fetch', async () => { throw new TypeError('fetch failed'); });
    await expect(api('/x')).rejects.toMatchObject({ statut: 0, message: 'Le serveur ne répond pas. Réessayez dans un instant.' });
  });

  it('envoie le jeton et le JSON, renvoie le JSON ou null', async () => {
    const s = session();
    ouvrirSession(s);
    let faux = fauxFetch(201, { id: 3 });
    expect(await api('/dossiers', { methode: 'POST', corps: { a: 1 } })).toEqual({ id: 3 });
    expect(faux.mock.calls[0]).toEqual([
      'http://passerelle.test/dossiers',
      { method: 'POST', headers: { Authorization: `Bearer ${s.token}`, 'Content-Type': 'application/json' }, body: '{"a":1}' },
    ]);
    fauxFetch(204);
    expect(await api('/x')).toBeNull();
  });

  it('sans session : pas d’en-tête ; un FormData part tel quel', async () => {
    const faux = fauxFetch(200);
    const corps = new FormData();
    await api('/x', { methode: 'POST', corps });
    expect(faux.mock.calls[0][1].headers).toEqual({});
    expect(faux.mock.calls[0][1].body).toBe(corps);
  });
});

describe('bandeau et écran de secours', () => {
  it.each([403, 404, 409, 422, 503])('%i : le bandeau s’affiche, se ferme et disparaît au changement de page', async (statut) => {
    ROUTES.push({ chemin: '/essai', page: PageEssai });
    await rendre('/essai');
    fauxFetch(statut, { message: `Erreur ${statut}.` });
    const bouton = screen.getByRole('button', { name: 'Appeler' });
    await cliquer(bouton);
    expect(alerte()).toBe(`Erreur ${statut}.`);
    await cliquer(screen.getByRole('button', { name: 'Fermer' }));
    expect(alerte()).toBeNull();
    await cliquer(bouton);
    await cliquer(within(screen.getByRole('navigation')).getByRole('link', { name: 'Accueil' }));
    expect(alerte()).toBeNull();
  });

  it('page qui charge des données à l’affichage : une erreur ne relance pas la requête', async () => {
    ROUTES.push({ chemin: '/essai', page: PageChargement });
    const faux = fauxFetch(503, { message: 'Service indisponible.' });
    await rendre('/essai');
    await act(() => new Promise((r) => setTimeout(r, 50)));
    expect(alerte()).toBe('Service indisponible.');
    expect(faux).toHaveBeenCalledTimes(1);
  });

  it('erreur inattendue : message générique, détail en console', async () => {
    const console_ = vi.spyOn(console, 'error').mockImplementation(() => {});
    ROUTES.push({ chemin: '/essai', page: PageEssai });
    await rendre('/essai');
    await cliquer(screen.getByRole('button', { name: 'Bug' }));
    expect(alerte()).toBe('Une erreur inattendue s’est produite.');
    expect(document.body.textContent).not.toContain('détail interne');
    expect(console_).toHaveBeenCalled();
  });

  it('page qui plante : écran de secours, puis les autres pages remarchent', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    ROUTES.push({ chemin: '/plante', page: () => { throw new Error('détail interne'); } });
    await rendre('/plante');
    expect(titre()).toBe('Cette page a rencontré un problème');
    expect(screen.getByRole('button', { name: 'Recharger la page' })).toBeTruthy();
    expect(document.body.textContent).not.toContain('détail interne');
    await cliquer(within(screen.getByRole('navigation')).getByRole('link', { name: 'Catalogue' }));
    expect(titre()).toBe('Catalogue');
  });
});
