import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { adresse, cliquer, ouvrirSession, rendre, session } from './outils.jsx';

const VEHICULE = { _id: 'v1', marque: 'Peugeot', modele: '208', statut: 'disponible', prix: 15000 };
const PHRASE = 'Seul un acheteur peut réserver un véhicule.';
const json = (statut, corps) => new Response(JSON.stringify(corps), { status: statut });
const bouton = () => screen.queryByRole('button', { name: 'Réserver ce véhicule' });

// Le GET renvoie le véhicule (ou le dossier après navigation) ; le POST est propre à chaque test.
function fauxServeur(post = async () => json(201, { _id: 'd9' }), vehicule = VEHICULE) {
  const faux = vi.fn(async (url, options) => {
    if (options.method === 'POST') return post();
    if (url.includes('/vehicles/')) return json(200, vehicule);
    return json(200, url.endsWith('/quotes') ? [] : { _id: 'd9', statut: 'reserve', vehicule, historique: [], documents: [], litiges: [], contacts: [] });
  });
  vi.stubGlobal('fetch', faux);
  return faux;
}
const envois = (faux) => faux.mock.calls.filter(([, options]) => options.method === 'POST');

describe('réservation depuis la fiche véhicule', () => {
  it('le visiteur est envoyé vers la connexion, sans POST', async () => {
    const faux = fauxServeur();
    await rendre('/vehicules/v1');
    await cliquer(bouton());
    expect(adresse()).toBe('/connexion');
    expect(envois(faux)).toHaveLength(0);
  });

  it('l’acheteur réserve et arrive sur son dossier', async () => {
    ouvrirSession(session('acheteur'));
    const faux = fauxServeur();
    await rendre('/vehicules/v1');
    await cliquer(bouton());
    const [[url, options]] = envois(faux);
    expect(url.endsWith('/dossiers')).toBe(true);
    expect(options.method).toBe('POST');
    expect(JSON.parse(options.body)).toEqual({ vehiculeId: 'v1' });
    expect(adresse()).toBe('/dossiers/d9');
  });

  it.each(['vendeur', 'transitaire', 'admin'])('%s : une phrase à la place du bouton', async (role) => {
    ouvrirSession(session(role));
    fauxServeur();
    await rendre('/vehicules/v1');
    expect(bouton()).toBeNull();
    expect(screen.getByText(PHRASE)).toBeTruthy();
  });

  it('véhicule indisponible : le message d’indisponibilité reste', async () => {
    ouvrirSession(session('vendeur'));
    fauxServeur(undefined, { ...VEHICULE, statut: 'reserve' });
    await rendre('/vehicules/v1');
    expect(screen.getByText('Ce véhicule n’est plus disponible à la réservation.')).toBeTruthy();
    expect(screen.queryByText(PHRASE)).toBeNull();
  });

  it('une erreur 409 est affichée et le bouton redevient actif', async () => {
    ouvrirSession(session('acheteur'));
    fauxServeur(async () => json(409, { message: 'Vous avez déjà un dossier actif.' }));
    await rendre('/vehicules/v1');
    await cliquer(bouton());
    expect(screen.getByRole('alert').textContent).toContain('Vous avez déjà un dossier actif.');
    expect(bouton().disabled).toBe(false);
    expect(adresse()).toBe('/vehicules/v1');
  });

  it('bouton désactivé pendant l’envoi : un double clic n’envoie qu’un POST', async () => {
    ouvrirSession(session('acheteur'));
    const faux = fauxServeur(() => new Promise(() => {}));
    await rendre('/vehicules/v1');
    await cliquer(bouton());
    expect(bouton().disabled).toBe(true);
    await cliquer(bouton());
    expect(envois(faux)).toHaveLength(1);
  });
});
