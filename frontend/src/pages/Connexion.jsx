import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { api } from '../api.js';
import Page from '../composants/Page.jsx';
import { useErreurs } from '../erreurs.jsx';
import { useSession } from '../session.jsx';

// Formulaire minimal : P1 le remplacera.
export default function Connexion() {
  const { connecter } = useSession();
  const { afficherErreur } = useErreurs();
  const naviguer = useNavigate();
  const { state } = useLocation();
  const [envoi, setEnvoi] = useState(false);

  async function envoyer(evenement) {
    evenement.preventDefault();
    const { email, motDePasse } = Object.fromEntries(new FormData(evenement.currentTarget));
    setEnvoi(true);
    try {
      connecter(await api('/auth/login', { methode: 'POST', corps: { email, motDePasse } }));
      naviguer(state?.de ?? '/', { replace: true });
    } catch (erreur) {
      afficherErreur(erreur);
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <Page titre="Connexion">
      <form className="formulaire" onSubmit={envoyer}>
        <div className="champ">
          <label htmlFor="email">Adresse e-mail</label>
          <input id="email" name="email" type="email" autoComplete="username" required />
        </div>
        <div className="champ">
          <label htmlFor="motDePasse">Mot de passe</label>
          <input id="motDePasse" name="motDePasse" type="password" autoComplete="current-password" required />
        </div>
        <button type="submit" className="bouton" disabled={envoi}>
          Se connecter
        </button>
      </form>
    </Page>
  );
}
