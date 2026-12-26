import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import Page from '../composants/Page.jsx';
import { useErreurs } from '../erreurs.jsx';

const ACTIONS_VERIFICATION = [
  { statut: 'valide', libelle: 'Valider' },
  { statut: 'non_valide', libelle: 'Retirer la validation' },
];

const LIBELLES_STATUT = {
  valide: 'Validé',
  non_valide: 'En attente',
};

export default function AdminComptes() {
  const { afficherErreur, fermerErreur } = useErreurs();

  const [comptes, setComptes] = useState([]);
  const [filtreRole, setFiltreRole] = useState('pros');
  const [filtreStatut, setFiltreStatut] = useState('tous');
  const [chargement, setChargement] = useState(true);
  const [enCoursId, setEnCoursId] = useState('');
  const [message, setMessage] = useState('');

  const chargerComptes = useCallback(async () => {
    setChargement(true);
    try {
      const donnees = await api('/users');
      const liste = Array.isArray(donnees) ? donnees : donnees?.utilisateurs ?? [];
      setComptes(liste);
    } catch (erreur) {
      afficherErreur(erreur);
    } finally {
      setChargement(false);
    }
  }, [afficherErreur]);

  useEffect(() => {
    chargerComptes();
  }, [chargerComptes]);

  async function changerVerification(id, statut) {
    fermerErreur();
    setMessage('');
    setEnCoursId(id);

    try {
      await api(`/users/${id}/verification`, {
        methode: 'PATCH',
        corps: { statut },
      });

      setComptes((courants) =>
        courants.map((compte) =>
          (compte.id ?? compte._id) === id ? { ...compte, statut } : compte
        )
      );

      setMessage(
        'Statut mis à jour. L’utilisateur doit se reconnecter pour obtenir un JWT à jour.'
      );
    } catch (erreur) {
      afficherErreur(erreur);
    } finally {
      setEnCoursId('');
    }
  }

  const comptesFiltres = comptes.filter((compte) => {
    const okRole =
      filtreRole === 'tous'
        ? true
        : filtreRole === 'pros'
          ? ['vendeur', 'transitaire'].includes(compte.role)
          : compte.role === filtreRole;

    const okStatut = filtreStatut === 'tous' ? true : compte.statut === filtreStatut;
    return okRole && okStatut;
  });

  return (
    <Page titre="Comptes">
      <p className="information" role="status">
        Seuls les comptes vendeur et transitaire passent par la validation administrateur ;
        les comptes acheteur et admin ne sont pas concernés.
      </p>

      {message && (
        <p className="information" role="status">
          {message}
        </p>
      )}

      <div className="dossiers-entete-actions">
        <div className="champ">
          <label htmlFor="filtre-role">Rôle</label>
          <select
            id="filtre-role"
            value={filtreRole}
            onChange={(e) => setFiltreRole(e.target.value)}
          >
            <option value="pros">Vendeurs &amp; transitaires</option>
            <option value="vendeur">Vendeurs uniquement</option>
            <option value="transitaire">Transitaires uniquement</option>
            <option value="tous">Tous les comptes</option>
          </select>
        </div>

        <div className="champ">
          <label htmlFor="filtre-statut">Statut</label>
          <select
            id="filtre-statut"
            value={filtreStatut}
            onChange={(e) => setFiltreStatut(e.target.value)}
          >
            <option value="tous">Tous les statuts</option>
            <option value="non_valide">En attente</option>
            <option value="valide">Validé</option>
          </select>
        </div>
        <button
          type="button"
          className="bouton bouton-inverse"
          onClick={chargerComptes}
          disabled={chargement}
        >
          Actualiser
        </button>
      </div>

      {chargement ? (
        <p className="information" role="status">
          Chargement des comptes…
        </p>
      ) : comptesFiltres.length === 0 ? (
        <div className="dossier-vide-bloc">
          <p className="dossier-vide">Aucun compte à afficher pour ce filtre.</p>
        </div>
      ) : (
        <ul className="dossiers-liste">
          {comptesFiltres.map((compte) => {
            const id = compte.id ?? compte._id;
            const estPro = ['vendeur', 'transitaire'].includes(compte.role);
            const estValide = compte.statut === 'valide';
            const libelleStatut =
              LIBELLES_STATUT[compte.statut] ?? 'En attente';
            return (
              <li key={id} className="dossier-carte">
                <div className="dossier-carte-entete">
                  <div>
                    <span
                      className={
                        estValide
                          ? 'dossier-statut dossier-statut-transitaire_choisi'
                          : 'dossier-statut'
                      }
                    >
                      {libelleStatut}
                    </span>
                    <h3>{compte.nom ?? 'Sans nom'}</h3>
                    <p className="dossier-meta">
                      {compte.email} — {compte.telephone ?? 'Téléphone non renseigné'}
                    </p>
                  </div>
                  <div className="dossier-carte-prix">
                    <span>Rôle</span>
                    <strong>{compte.role}</strong>
                  </div>
                </div>
                {estPro && (
                  <div className="dossier-actions">
                    {ACTIONS_VERIFICATION.map((action) => (
                      <button
                        key={action.statut}
                        type="button"
                        className={
                          action.statut === 'valide'
                            ? 'bouton'
                            : 'bouton annonces-bouton-secondaire'
                        }
                        disabled={enCoursId === id || compte.statut === action.statut}
                        onClick={() => changerVerification(id, action.statut)}
                      >
                        {enCoursId === id ? 'Mise à jour…' : action.libelle}
                      </button>
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Page>
  );
}