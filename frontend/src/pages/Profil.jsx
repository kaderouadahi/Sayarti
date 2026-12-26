import { startTransition, useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../api.js';
import Page from '../composants/Page.jsx';
import { useErreurs } from '../erreurs.jsx';
import { useSession } from '../session.jsx';

export default function Profil() {
  const { utilisateur, deconnecter } = useSession();
  const { afficherErreur, fermerErreur } = useErreurs();
  const naviguer = useNavigate();

  const [nom, setNom] = useState('');
  const [email, setEmail] = useState('');
  const [telephone, setTelephone] = useState('');
  const [role, setRole] = useState('');
  const [statut, setStatut] = useState('');
  const [chargement, setChargement] = useState(true);
  const [envoi, setEnvoi] = useState(false);

  const LIBELLES_STATUT = {
      valide: 'Validé',
      non_valide: 'En attente',
    };

  useEffect(() => {
    let actif = true;

    async function chargerProfil() {
      setChargement(true);
      try {
        const donnees = await api('/users/me');
        if (!actif) return;
        setNom(donnees?.nom ?? utilisateur?.nom ?? '');
        setEmail(donnees?.email ?? utilisateur?.email ?? '');
        setTelephone(donnees?.telephone ?? '');
        setRole(donnees?.role ?? utilisateur?.role ?? '');
        setStatut(donnees?.statut ?? utilisateur?.statut ?? '');
      } catch (erreur) {
        if (actif) afficherErreur(erreur);
      } finally {
        if (actif) setChargement(false);
      }
    }

    chargerProfil();
    return () => {
      actif = false;
    };
  }, [afficherErreur, utilisateur]);

  async function enregistrer(evenement) {
    evenement.preventDefault();
    fermerErreur();
    setEnvoi(true);

    const emailPropre = email.toLowerCase().trim();
    const nomPropre = nom.trim();
    const telephonePropre = telephone.trim();

    try {
      await api('/users/me', {
        methode: 'PUT',
        corps: {
          nom: nomPropre,
          email: emailPropre,
          telephone: telephonePropre,
        },
      });

      // La page change en même temps que la session, sinon la protection efface le message.
      startTransition(() => {
        naviguer('/connexion', {
          replace: true,
          state: {
            message: 'Profil mis à jour. Veuillez vous reconnecter.',
          },
        });
        deconnecter();
      });
    } catch (erreur) {
      afficherErreur(erreur);
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <Page titre="Mon profil">
      {role && ['vendeur', 'transitaire'].includes(role) && statut !== 'valide' && (
        <p className="information" role="status">
          Votre compte est en attente de validation par l’administrateur. Après validation,
          reconnectez-vous pour obtenir un jeton à jour.
        </p>
      )}

      {chargement ? (
        <p className="information" role="status">
          Chargement du profil…
        </p>
      ) : (
        <form className="formulaire" onSubmit={enregistrer}>
          <div className="champ">
            <label htmlFor="profil-role">Rôle</label>
            <input id="profil-role" type="text" value={role} readOnly disabled />
          </div>

          <div className="champ">
            <label htmlFor="profil-statut">Statut du compte</label>
            <input
              id="profil-statut"
              type="text"
              value={LIBELLES_STATUT[statut] ?? 'En attente'}
              readOnly
              disabled
            />
          </div>

          <div className="champ">
            <label htmlFor="profil-nom">Nom complet</label>
            <input
              id="profil-nom"
              name="nom"
              type="text"
              value={nom}
              onChange={(e) => setNom(e.target.value)}
              required
            />
          </div>

          <div className="champ">
            <label htmlFor="profil-email">Adresse e-mail</label>
            <input
              id="profil-email"
              name="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="champ">
            <label htmlFor="profil-telephone">Téléphone</label>
            <input
              id="profil-telephone"
              name="telephone"
              type="tel"
              value={telephone}
              onChange={(e) => setTelephone(e.target.value)}
              required
            />
          </div>
          <div className="dossier-actions">
            <button type="submit" className="bouton" disabled={envoi}>
              {envoi ? 'Enregistrement…' : 'Enregistrer'}
            </button>
            {typeof deconnecter === 'function' && (
              <button
                type="button"
                className="bouton bouton-inverse"
                onClick={deconnecter}
              >
                Se déconnecter
              </button>
            )}
          </div>
        </form>
      )}
    </Page>
  );
}