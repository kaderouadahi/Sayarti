import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { api } from '../api.js';
import { useErreurs } from '../erreurs.jsx';
import sayartiVisuel from '../assets/sayarti.jpg'; // ou '/sayarti.jpg' si placé dans public/

const ROLES = [
  { valeur: 'acheteur', libelle: 'Acheteur' },
  { valeur: 'vendeur', libelle: 'Vendeur' },
  { valeur: 'transitaire', libelle: 'Transitaire' },
];

export default function Inscription() {
  const { afficherErreur, fermerErreur } = useErreurs();
  const naviguer = useNavigate();

  const [role, setRole] = useState('acheteur');
  const [nom, setNom] = useState('');
  const [email, setEmail] = useState('');
  const [telephone, setTelephone] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [envoi, setEnvoi] = useState(false);

  async function envoyer(evenement) {
    evenement.preventDefault();
    fermerErreur();
    setEnvoi(true);

    try {
      await api('/auth/register', {
        methode: 'POST',
        corps: {
          nom: nom.trim(),
          email: email.trim(),
          telephone: telephone.trim(),
          motDePasse,
          role,
        },
      });

      const enAttente = role === 'vendeur' || role === 'transitaire';
      naviguer('/connexion', {
        replace: true,
        state: {
          message: enAttente
            ? 'Compte créé. Votre compte est en attente de validation par l’administrateur avant de publier un véhicule ou d’envoyer un devis.'
            : 'Compte créé. Vous pouvez maintenant vous connecter.',
        },
      });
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
            Déjà inscrit ? <Link to="/connexion">Se connecter</Link>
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
          <h1>Créer un compte</h1>

          <div
            role="tablist"
            aria-label="Type de compte"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              background: 'var(--fond-champ)',
              borderRadius: 'var(--rayon)',
              overflow: 'hidden',
            }}
          >
            {ROLES.map((item) => {
              const actif = role === item.valeur;
              return (
                <button
                  key={item.valeur}
                  type="button"
                  role="tab"
                  aria-selected={actif}
                  onClick={() => setRole(item.valeur)}
                  style={{
                    minHeight: '46px',
                    border: 0,
                    cursor: 'pointer',
                    fontWeight: actif ? 600 : 500,
                    background: actif ? 'var(--bleu)' : 'transparent',
                    color: actif ? 'var(--texte-sur-bleu)' : 'var(--encre)',
                  }}
                >
                  {item.libelle}
                </button>
              );
            })}
          </div>

          <form
            className="formulaire"
            onSubmit={envoyer}
            style={{ maxWidth: 'none', gap: '20px' }}
          >
            <div className="champ">
              <label htmlFor="nom" style={{ fontSize: '13px', color: 'var(--texte-secondaire)' }}>
                Nom complet
              </label>
              <input
                id="nom"
                name="nom"
                type="text"
                placeholder="Karim Benali"
                autoComplete="name"
                value={nom}
                onChange={(e) => setNom(e.target.value)}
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
              <label htmlFor="email" style={{ fontSize: '13px', color: 'var(--texte-secondaire)' }}>
                Adresse e-mail
              </label>
              <input
                id="email"
                name="email"
                type="email"
                placeholder="exemple@domaine.com"
                autoComplete="email"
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
                htmlFor="telephone"
                style={{ fontSize: '13px', color: 'var(--texte-secondaire)' }}
              >
                Téléphone
              </label>
              <input
                id="telephone"
                name="telephone"
                type="tel"
                placeholder="+213 555 00 00 00"
                autoComplete="tel"
                value={telephone}
                onChange={(e) => setTelephone(e.target.value)}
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
                autoComplete="new-password"
                minLength={8}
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

            <button type="submit" className="bouton" disabled={envoi} style={{ width: '100%' }}>
              {envoi ? 'Création…' : 'Créer mon compte'}
            </button>

            <p
              className="information"
              role="status"
              style={{
                background: 'transparent',
                padding: 0,
                fontSize: '13px',
                color: 'var(--texte-secondaire)',
              }}
            >
              Un compte vendeur ou transitaire doit être validé par l’admin avant de publier un
              véhicule ou d’envoyer un devis.
            </p>
          </form>
        </div>
      </section>
    </div>
  );
}