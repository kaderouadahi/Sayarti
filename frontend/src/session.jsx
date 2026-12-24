import { createContext, useContext, useState } from 'react';
import { CLE_SESSION } from './api.js';

const Contexte = createContext(null);
export const useSession = () => useContext(Contexte);

function lirePayload(jeton) {
  const binaire = atob(jeton.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'));
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(binaire, (c) => c.charCodeAt(0))));
}

// Une session illisible ou expirée est supprimée.
function lireSession() {
  const brut = localStorage.getItem(CLE_SESSION);
  if (brut === null) return null;
  try {
    const session = JSON.parse(brut);
    if (session.user.role && lirePayload(session.token).exp * 1000 > Date.now()) return session;
  } catch {
    // illisible
  }
  localStorage.removeItem(CLE_SESSION);
  return null;
}

export function FournisseurSession({ children }) {
  const [session, setSession] = useState(lireSession);

  const connecter = ({ token, user }) => {
    localStorage.setItem(CLE_SESSION, JSON.stringify({ token, user }));
    setSession({ token, user });
  };
  const deconnecter = () => {
    localStorage.removeItem(CLE_SESSION);
    setSession(null);
  };

  return <Contexte value={{ token: session?.token, user: session?.user, connecter, deconnecter }}>{children}</Contexte>;
}
