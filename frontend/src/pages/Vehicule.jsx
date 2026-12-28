import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { api } from '../api.js';
import Page from '../composants/Page.jsx';
import { useErreurs } from '../erreurs.jsx';
import { useSession } from '../session.jsx';

const FORMATEUR_EUR = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
});

const FORMATEUR_KM = new Intl.NumberFormat('fr-FR');

const FORMATEUR_MOIS = new Intl.DateTimeFormat('fr-FR', {
  month: 'long',
  year: 'numeric',
});

function formaterMiseEnCirculation(dateValeur, annee) {
  if (dateValeur) {
    const date = new Date(dateValeur);
    if (!Number.isNaN(date.getTime())) {
      const texte = FORMATEUR_MOIS.format(date);
      return texte.charAt(0).toUpperCase() + texte.slice(1);
    }
  }
  return annee ? String(annee) : '—';
}

function formaterMotorisation(motorisation) {
  const cle = String(motorisation ?? '').trim().toLowerCase();
  if (cle === 'electrique' || cle === 'électrique') return 'Électrique';
  if (cle === 'hybride') return 'Hybride';
  if (cle === 'essence') return 'Essence';
  return motorisation || '—';
}

export default function Vehicule() {
  const { id } = useParams();
  const naviguer = useNavigate();
  const emplacement = useLocation();
  const { user } = useSession();
  const { afficherErreur } = useErreurs();

  const [vehicule, setVehicule] = useState(null);
  const [photoActive, setPhotoActive] = useState(0);
  const [chargement, setChargement] = useState(true);
  const [messageReservation, setMessageReservation] = useState('');
  const [reservationEnCours, setReservationEnCours] = useState(false);

  useEffect(() => {
    let actif = true;
    setChargement(true);
    setPhotoActive(0);
    setMessageReservation('');

    api(`/vehicles/${encodeURIComponent(id)}`)
      .then((donnees) => {
        if (!actif) return;
        setVehicule(donnees?.vehicle ?? donnees);
      })
      .catch((erreur) => {
        if (!actif) return;
        setVehicule(null);
        afficherErreur(erreur);
      })
      .finally(() => {
        if (actif) setChargement(false);
      });

    return () => {
      actif = false;
    };
  }, [id, afficherErreur]);

  async function gererReservation() {
    if (!vehicule || reservationEnCours) return;

    if (!user) {
      naviguer('/connexion', { state: { de: emplacement } });
      return;
    }

    if (user.role !== 'acheteur') {
      setMessageReservation(
        'Seul un compte acheteur peut réserver un véhicule.'
      );
      return;
    }

    setReservationEnCours(true);
    setMessageReservation('');

    try {
      const dossier = await api('/dossiers', {
        methode: 'POST',
        corps: { vehiculeId: vehicule._id || vehicule.id },
      });

      naviguer(`/dossiers/${dossier._id || dossier.id}`);
    } catch (erreur) {
      afficherErreur(erreur);
    } finally {
      setReservationEnCours(false);
    }
  }

  if (chargement) {
    return (
      <Page titre="Fiche du véhicule">
        <p role="status">Chargement du véhicule…</p>
      </Page>
    );
  }

  if (!vehicule) {
    return (
      <Page titre="Fiche du véhicule">
        <p>Ce véhicule est introuvable.</p>
        <Link to="/catalogue" className="bouton">
          ← Retour au catalogue
        </Link>
      </Page>
    );
  }

  const photos = Array.isArray(vehicule.photos)
    ? vehicule.photos.filter(Boolean)
    : [];

  const imagePrincipale = photos[photoActive] ?? photos[0] ?? '';

  const titre =
    `${vehicule.marque ?? ''} ${vehicule.modele ?? ''}`.trim() ||
    'Véhicule';

  const lieu =
    [vehicule.villeDepart, vehicule.paysDepart]
      .filter(Boolean)
      .join(', ') || '—';

  const prix =
    typeof vehicule.prix === 'number'
      ? FORMATEUR_EUR.format(vehicule.prix)
      : '—';

  const km =
    typeof vehicule.kilometrage === 'number'
      ? `${FORMATEUR_KM.format(vehicule.kilometrage)} km`
      : '—';

  const vendeurNom =
    vehicule.vendeur?.nom ||
    vehicule.vendeurNom ||
    vehicule.sellerName ||
    (vehicule.vendeurId
      ? `Vendeur #${String(vehicule.vendeurId).slice(-6)}`
      : 'Vendeur partenaire');

  const vendeurValide =
    vehicule.vendeur?.valide ?? vehicule.vendeurValide ?? true;

  const estDisponible = vehicule.statut === 'disponible';

  return (
    <div className="vehicule-page">
      <div className="vehicule-retour-barre">
        <Link to="/catalogue" className="vehicule-retour-lien">
          <span aria-hidden="true">←</span> Retour au catalogue
        </Link>
      </div>

      <Page titre={titre}>
        <div className="vehicule-layout">
          <section
            className="vehicule-galerie"
            aria-label="Photos du véhicule"
          >
            <div className="vehicule-photo-principale">
              {imagePrincipale ? (
                <img
                  src={imagePrincipale}
                  alt={`${titre} — photo ${photoActive + 1}`}
                />
              ) : (
                <span className="carte-vehicule-sans-photo">
                  Aucune photo disponible
                </span>
              )}
            </div>

            {photos.length > 1 && (
              <div className="vehicule-miniatures">
                {photos.map((url, index) => (
                  <button
                    key={`${url}-${index}`}
                    type="button"
                    className={
                      index === photoActive
                        ? 'vehicule-miniature actif'
                        : 'vehicule-miniature'
                    }
                    onClick={() => setPhotoActive(index)}
                    aria-label={`Afficher la photo ${index + 1}`}
                  >
                    <img src={url} alt="" />
                  </button>
                ))}
              </div>
            )}
          </section>

          <aside className="vehicule-colonne-droite">
            <div className="vehicule-encart-bleu">
              <p className="vehicule-prix">{prix}</p>

              <p className="vehicule-note">
                Le prix est bloqué à la réservation, puis versé au vendeur
                quand la voiture est expédiée.
              </p>

              {estDisponible ? (
                <>
                  <button
                    type="button"
                    className="bouton bouton-inverse vehicule-reserver"
                    disabled={reservationEnCours}
                    onClick={gererReservation}
                  >
                    {reservationEnCours
                      ? 'Réservation…'
                      : 'Réserver ce véhicule'}
                  </button>

                  {messageReservation && (
                    <p className="vehicule-note" role="status">
                      {messageReservation}
                    </p>
                  )}
                </>
              ) : (
                <p className="vehicule-note">
                  Ce véhicule n’est plus disponible à la réservation.
                </p>
              )}

              <p className="vehicule-simulation">
                Simulation pédagogique — aucune transaction réelle
              </p>
            </div>

            <section
              className="vehicule-details"
              aria-label="Caractéristiques du véhicule"
            >
              <dl className="vehicule-specs">
                <div className="vehicule-spec">
                  <dt>Mise en circulation</dt>
                  <dd>
                    {formaterMiseEnCirculation(
                      vehicule.datePremiereCirculation,
                      vehicule.annee
                    )}
                  </dd>
                </div>

                <div className="vehicule-spec">
                  <dt>Kilométrage</dt>
                  <dd>{km}</dd>
                </div>

                <div className="vehicule-spec">
                  <dt>Motorisation</dt>
                  <dd>
                    {formaterMotorisation(vehicule.motorisation)}
                  </dd>
                </div>

                <div className="vehicule-spec">
                  <dt>Lieu</dt>
                  <dd>{lieu}</dd>
                </div>

                <div className="vehicule-spec">
                  <dt>Vendeur</dt>
                  <dd>
                    {vendeurNom}
                    {vendeurValide ? ', validé' : ''}
                  </dd>
                </div>
              </dl>

              <p className="vehicule-coordonnees">
                Les coordonnées du vendeur s’affichent dès que vous avez
                choisi un transitaire.
              </p>
            </section>
          </aside>
        </div>
      </Page>
    </div>
  );
}