import { act, cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { afterEach, vi } from 'vitest';
import App from '../src/App.jsx';

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

export const CLE = 'sayarti.session';
const base64url = (objet) => Buffer.from(JSON.stringify(objet), 'utf8').toString('base64url');

export function session(role = 'acheteur', statut = 'valide', exp = Date.now() / 1000 + 3600) {
  const user = { id: '1', nom: 'Amélie Bénali', role, statut };
  return { token: `${base64url({ alg: 'HS256' })}.${base64url({ ...user, exp })}.signature`, user };
}

export const ouvrirSession = (s) => localStorage.setItem(CLE, JSON.stringify(s));

export function fauxFetch(statut, corps) {
  const faux = vi.fn(async () => {
    const texte = corps === undefined || typeof corps === 'string' ? corps : JSON.stringify(corps);
    return new Response(texte ?? null, { status: statut });
  });
  vi.stubGlobal('fetch', faux);
  return faux;
}

function Adresse() {
  const { pathname, search } = useLocation();
  return <p data-testid="adresse">{pathname + search}</p>;
}

export async function rendre(chemin = '/') {
  await act(async () => {
    render(
      <MemoryRouter initialEntries={[chemin]}>
        <App />
        <Adresse />
      </MemoryRouter>,
    );
  });
}

export const adresse = () => screen.getByTestId('adresse').textContent;
export const titre = () => screen.getByRole('heading', { level: 1 }).textContent;
export const cliquer = (element) => act(async () => element.click());
