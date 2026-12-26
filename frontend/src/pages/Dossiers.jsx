import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api.js';
import Page from '../composants/Page.jsx';
import { useErreurs } from '../erreurs.jsx';
import { useSession } from '../session.jsx';
import {
  formaterDate,
  formaterPrix,
  LIBELLES_STATUT,
  lieuVehicule,
  titreVehicule,
} from '../utils/dossiers.js';

export default function Dossiers() {
  const { user } = useSession();
  const { afficherErreur } = useErreurs();

  const [dossiers, setDossiers] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [actionId, setActionId] = useState(null);
  const [notice, setNotice] = useState('');

  const chargerDossiers = useCallback(async () => {
    setChargement(true);
    try {
      const donnees = await api('/dossiers/me');
      setDossiers(Array.isArray(donnees) ? donnees : []);
    } catch (erreur) {
      afficherErreur(erreur);
    } finally {
      setChargement(false);
    }
  }, [afficherErreur]);

  useEffect(() => {
    chargerDossiers();
  }, [chargerDossiers]);

  async function executerAction(id, action, messageSucces) {
    setActionId(`${id}:${action}`);
    setNotice('');
    try {
      const misAJour = await api(`/dossiers/${encodeURIComponent(id)}/${action}`, {
        methode: 'PATCH',
      });
      setDossiers((liste) => liste.map((d) => ((d._id || d.id) === id ? misAJour : d)));
      setNotice(messageSucces);
    } catch (erreur) {
      afficherErreur(erreur);
    } finally {
      setActionId(null);
    }
  }

  const titre = user?.role === 'acheteur' ? 'Mon dossier' : 'Mes dossiers';

  return (
  <Page titre="Dossiers">
          <div className="dossiers-entete-actions">
        <p className="dossiers-simulation">Simulation pédagogique — aucune transaction réelle</p>
        {user?.role === 'transitaire' && (
          <Link to="/transitaire/demandes" className="bouton">
            Voir les demandes de devis
          </Link>
        )}
        {user?.role === 'admin' && (
          <Link to="/admin/dossiers" className="bouton">
            Gérer tous les dossiers
          </Link>
        )}
      </div>

      {notice && (
        <p className="information" role="status">
          {notice}
        </p>
      )}

      {chargement ? (
        <p role="status">Chargement des dossiers…</p>
      ) : dossiers.length === 0 ? (
        <div className="dossier-vide-bloc">
          <p>Vous n’avez aucun dossier pour le moment.</p>
          {user?.role === 'acheteur' && (
            <Link to="/catalogue" className="bouton">
              Parcourir le catalogue
            </Link>
          )}
        </div>
      ) : (
        <ul className="dossiers-liste">
          {dossiers.map((dossier) => {
            const id = dossier._id || dossier.id;
            const estReserve = dossier.statut === 'reserve';
            const estVenteConfirmee = dossier.statut === 'vente_confirmee';
            const enCours = actionId?.startsWith(`${id}:`);

            return (
              <li key={id} className="dossier-carte">
                <div className="dossier-carte-entete">
                  <div>
                    <span className={`dossier-statut dossier-statut-${dossier.statut}`}>
                      {LIBELLES_STATUT[dossier.statut] || dossier.statut}
                    </span>
                    <h3>{titreVehicule(dossier)}</h3>
                    <p className="dossier-meta">
                      Départ : {lieuVehicule(dossier)} · Créé le {formaterDate(dossier.createdAt)}
                    </p>
                  </div>
                  <div className="dossier-carte-prix">
                    <strong>{formaterPrix(dossier.prix)}</strong>
                    <span>Prix du véhicule</span>
                  </div>
                </div>

                <dl className="dossier-participants-resume">
                  {dossier.vendeurNom && (
                    <div>
                      <dt>Vendeur</dt>
                      <dd>{dossier.vendeurNom}</dd>
                    </div>
                  )}
                  {dossier.acheteurNom && user?.role !== 'acheteur' && (
                    <div>
                      <dt>Acheteur</dt>
                      <dd>{dossier.acheteurNom}</dd>
                    </div>
                  )}
                  {dossier.transitaireNom && (
                    <div>
                      <dt>Transitaire</dt>
                      <dd>{dossier.transitaireNom}</dd>
                    </div>
                  )}
                </dl>

                <div className="dossier-actions">
                  <Link to={`/dossiers/${id}`} className="bouton">
                    {user?.role === 'acheteur' && estVenteConfirmee
                      ? 'Comparer les devis'
                      : 'Ouvrir le dossier'}
                  </Link>

                  {user?.role === 'vendeur' && estReserve && (
                    <>
                      <button
                        type="button"
                        className="bouton"
                        disabled={enCours}
                        onClick={() =>
                          executerAction(id, 'confirm-sale', 'La vente a été confirmée.')
                        }
                      >
                        {actionId === `${id}:confirm-sale`
                          ? 'Confirmation…'
                          : 'Confirmer la vente'}
                      </button>
                      <button
                        type="button"
                        className="bouton annonces-bouton-danger"
                        disabled={enCours}
                        onClick={() =>
                          executerAction(
                            id,
                            'cancel',
                            'La vente a été refusée et le véhicule remis en vente.',
                          )
                        }
                      >
                        {actionId === `${id}:cancel` ? 'Refus…' : 'Refuser la vente'}
                      </button>
                    </>
                  )}

                  {user?.role === 'acheteur' && estReserve && (
                    <button
                      type="button"
                      className="bouton annonces-bouton-secondaire"
                      disabled={enCours}
                      onClick={() =>
                        executerAction(
                          id,
                          'cancel',
                          'Réservation annulée. Le véhicule est remis en vente.',
                        )
                      }
                    >
                      {actionId === `${id}:cancel` ? 'Annulation…' : 'Annuler la réservation'}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Page>
  );
}
