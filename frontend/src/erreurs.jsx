import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { ErreurApi, SESSION_EXPIREE, surSessionExpiree } from './api.js';
import { useSession } from './session.jsx';

const Contexte = createContext(null);
export const useErreurs = () => useContext(Contexte);

export function FournisseurErreurs({ children }) {
  const emplacement = useLocation();
  const naviguer = useNavigate();
  const { deconnecter } = useSession();
  // Le message est attaché à une adresse : il s'efface dès qu'on la quitte.
  const [erreur, setErreur] = useState(null);
  const chemin = useRef(emplacement.pathname);
  chemin.current = emplacement.pathname;

  useEffect(() => {
    setErreur((e) => (e?.chemin === emplacement.pathname ? e : null));
  }, [emplacement.pathname]);

  useEffect(() => {
    surSessionExpiree(() => {
      deconnecter();
      setErreur({ message: SESSION_EXPIREE, chemin: '/connexion' });
      if (chemin.current !== '/connexion') naviguer('/connexion', { state: { de: emplacement } });
    });
  });

  const afficherErreur = useCallback((e) => {
    const attendue = e instanceof ErreurApi;
    if (!attendue) console.error(e);
    // La session expirée a déjà son message, sur la page de connexion.
    if (e?.message === SESSION_EXPIREE) return;
    setErreur({ message: attendue ? e.message : 'Une erreur inattendue s’est produite.', chemin: chemin.current });
  }, []);

  const message = erreur?.chemin === emplacement.pathname ? erreur.message : null;
  return <Contexte value={{ message, afficherErreur, fermerErreur: () => setErreur(null) }}>{children}</Contexte>;
}
