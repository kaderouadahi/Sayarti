import { startTransition } from 'react';
import { useNavigate } from 'react-router';
import { useSession } from '../session.jsx';

// Déconnexion volontaire : la page change en même temps que la session, sans passer par la protection.
export function useSortir() {
  const naviguer = useNavigate();
  const { deconnecter } = useSession();
  return (vers) =>
    startTransition(() => {
      naviguer(vers);
      deconnecter();
    });
}
