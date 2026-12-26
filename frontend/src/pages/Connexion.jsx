import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { api } from '../api.js';
import { useErreurs } from '../erreurs.jsx';
import { useSession } from '../session.jsx';
import sayartiVisuel from '../assets/sayarti.jpg'; // ou '/sayarti.jpg' si placé dans public/

export default function Connexion() {
  const { connecter } = useSession();
  const { afficherErreur, fermerErreur } = useErreurs();
  const naviguer = useNavigate();
  const { state } = useLocation();

  const [email, setEmail] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [envoi, setEnvoi] = useState(false);

  const destination = state?.de ?? '/';

  async function envoyer(evenement) {
    evenement.preventDefault();
    fermerErreur();
    setEnvoi(true);

    try {
      const donnees = await api('/auth/login', {
        methode: 'POST',
        corps: {
          email: email.trim(),
          motDePasse,
        },
      });
      connecter(donnees);
      naviguer(destination, { replace: true });
    } catch (erreur) {
      afficherErreur(erreur);
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))',
        background: 'var(--blanc)',
      }}
    >
      <aside
        aria-label="Visuel Sayarti"
        style={{
          backgroundImage: `url(${sayartiVisuel})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundColor: 'var(--perle)',
          padding: '24px var(--marge-page)',
          minHeight: '280px',
        }}
      >
        <Link
          to="/"
          style={{
            fontSize: '22px',
            fontWeight: 600,
            textDecoration: 'none',
            color: 'var(--encre)',
          }}
        >
          Sayarti
        </Link>
      </aside>

      <section
        style={{
          display: 'flex',
          flexDirection: 'column',
          padding: '24px var(--marge-page) 40px',
          background: 'var(--blanc)',
        }}
      >
        <header style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <p style={{ margin: 0, fontSize: '14px', color: 'var(--texte-secondaire)' }}>
            Pas encore de compte ? <Link to="/inscription">Créer un compte</Link>
          </p>
        </header>

        <div
          style={{
            width: '100%',
            maxWidth: '440px',
            margin: 'auto',
            display: 'grid',
            gap: '24px',
          }}
        >
          <h1>Connexion</h1>

          {state?.message && (
            <p className="information" role="status">
              {state.message}
            </p>
          )}

          <form
            className="formulaire"
            onSubmit={envoyer}
            style={{ maxWidth: 'none', gap: '20px' }}
          >
            <div className="champ">
              <label
                htmlFor="email"
                style={{ fontSize: '13px', color: 'var(--texte-secondaire)' }}
              >
                Adresse e-mail
              </label>
              <input
                id="email"
                name="email"
                type="email"
                placeholder="exemple@domaine.com"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                style={{
                  border: 0,
                  borderBottom: '1px solid var(--ligne)',
                  borderRadius: 0,
                  padding: '6px 0',
                  minHeight: '40px',
                  background: 'transparent',
                }}
              />
            </div>

            <div className="champ">
              <label
                htmlFor="motDePasse"
                style={{ fontSize: '13px', color: 'var(--texte-secondaire)' }}
              >
                Mot de passe
              </label>
              <input
                id="motDePasse"
                name="motDePasse"
                type="password"
                placeholder="••••••••••"
                autoComplete="current-password"
                value={motDePasse}
                onChange={(e) => setMotDePasse(e.target.value)}
                required
                style={{
                  border: 0,
                  borderBottom: '1px solid var(--ligne)',
                  borderRadius: 0,
                  padding: '6px 0',
                  minHeight: '40px',
                  background: 'transparent',
                }}
              />
            </div>

            <button
              type="submit"
              className="bouton"
              disabled={envoi}
              style={{ width: '100%' }}
            >
              {envoi ? 'Connexion…' : 'Se connecter'}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}