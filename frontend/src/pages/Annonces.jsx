import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api.js';
import Page from '../composants/Page.jsx';
import { useErreurs } from '../erreurs.jsx';
import { useSession } from '../session.jsx';

const FORMULAIRE_VIDE = {
  marque: '',
  modele: '',
  annee: '',
  datePremiereCirculation: '',
  kilometrage: '',
  motorisation: 'essence',
  prix: '',
  villeDepart: '',
  paysDepart: 'France',
  photosTexte: '',
};

const FORMATEUR_EUR = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
});

const FORMATEUR_KM = new Intl.NumberFormat('fr-FR');

function extraireVehicules(reponse) {
  if (Array.isArray(reponse)) return reponse;
  if (Array.isArray(reponse?.items)) return reponse.items;
  if (Array.isArray(reponse?.vehicles)) return reponse.vehicles;
  return [];
}

function formaterStatut(statut) {
  if (statut === 'disponible') return 'Disponible';
  if (statut === 'reserve') return 'Réservé';
  if (statut === 'vendu') return 'Vendu';
  return statut || '—';
}

function formaterDateInput(valeur) {
  if (!valeur) return '';
  const texte = String(valeur);
  return texte.length >= 10 ? texte.slice(0, 10) : texte;
}

function vehiculeVersFormulaire(vehicule) {
  return {
    marque: vehicule.marque ?? '',
    modele: vehicule.modele ?? '',
    annee: vehicule.annee != null ? String(vehicule.annee) : '',
    datePremiereCirculation: formaterDateInput(vehicule.datePremiereCirculation),
    kilometrage: vehicule.kilometrage != null ? String(vehicule.kilometrage) : '',
    motorisation: vehicule.motorisation ?? 'essence',
    prix: vehicule.prix != null ? String(vehicule.prix) : '',
    villeDepart: vehicule.villeDepart ?? '',
    paysDepart: vehicule.paysDepart ?? 'France',
    photosTexte: Array.isArray(vehicule.photos) ? vehicule.photos.join('\n') : '',
  };
}

function construireCorps(formulaire) {
  const photos = formulaire.photosTexte
    .split(/\r?\n/)
    .map((url) => url.trim())
    .filter(Boolean);

  return {
    marque: formulaire.marque.trim(),
    modele: formulaire.modele.trim(),
    annee: Number(formulaire.annee),
    datePremiereCirculation: formulaire.datePremiereCirculation,
    kilometrage: Number(formulaire.kilometrage),
    motorisation: formulaire.motorisation,
    prix: Number(formulaire.prix),
    villeDepart: formulaire.villeDepart.trim(),
    paysDepart: formulaire.paysDepart.trim(),
    photos,
  };
}

export default function Annonces() {
  const { user } = useSession();
  const { afficherErreur, fermerErreur } = useErreurs();

  const [annonces, setAnnonces] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [formulaire, setFormulaire] = useState(FORMULAIRE_VIDE);
  const [idEdition, setIdEdition] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  const [confirmation, setConfirmation] = useState('');

  async function chargerAnnonces() {
    setChargement(true);
    try {
      const donnees = await api('/vehicles/mine');
      setAnnonces(extraireVehicules(donnees));
    } catch (erreur) {
      afficherErreur(erreur);
    } finally {
      setChargement(false);
    }
  }

  const compteNonValide = user?.statut === 'non_valide';

  useEffect(() => {
    if (compteNonValide) return;
    chargerAnnonces();
  }, [compteNonValide]);

  function mettreAJourChamp(event) {
    const { name, value } = event.target;
    setFormulaire((courant) => ({ ...courant, [name]: value }));
  }

  function commencerEdition(vehicule) {
    fermerErreur();
    setConfirmation('');
    setIdEdition(vehicule._id ?? vehicule.id);
    setFormulaire(vehiculeVersFormulaire(vehicule));
  }

  function annulerEdition() {
    setIdEdition(null);
    setFormulaire(FORMULAIRE_VIDE);
  }

  async function soumettreFormulaire(event) {
    event.preventDefault();
    fermerErreur();
    setConfirmation('');
    setEnvoi(true);

    const corps = construireCorps(formulaire);
    try {
      if (idEdition) {
        await api(`/vehicles/${encodeURIComponent(idEdition)}`, {
          methode: 'PUT',
          corps,
        });
        setConfirmation('Annonce mise à jour.');
      } else {
        await api('/vehicles', {
          methode: 'POST',
          corps,
        });
        setConfirmation('Annonce publiée.');
      }
      setIdEdition(null);
      setFormulaire(FORMULAIRE_VIDE);
      await chargerAnnonces();
    } catch (erreur) {
      afficherErreur(erreur);
    } finally {
      setEnvoi(false);
    }
  }

  async function supprimerAnnonce(vehicule) {
    const id = vehicule._id ?? vehicule.id;
    const libelle = `${vehicule.marque ?? ''} ${vehicule.modele ?? ''}`.trim() || 'cette annonce';
    if (!window.confirm(`Supprimer ${libelle} ?`)) return;

    fermerErreur();
    setConfirmation('');
    try {
      await api(`/vehicles/${encodeURIComponent(id)}`, { methode: 'DELETE' });
      if (idEdition === id) annulerEdition();
      setConfirmation('Annonce supprimée.');
      await chargerAnnonces();
    } catch (erreur) {
      afficherErreur(erreur);
    }
  }

  if (compteNonValide) {
    return (
      <Page titre="Mes annonces">
        <div className="annonces-attente" role="status">
          <p className="annonces-attente-titre">Votre compte attend la validation de l’admin.</p>
          <p>Votre compte doit être validé par l’administrateur avant de publier un véhicule.</p>
        </div>
      </Page>
    );
  }

  return (
    <Page titre="Mes annonces">


      {confirmation && (
        <p className="information" role="status">
          {confirmation}
        </p>
      )}

      <div className="annonces-layout">
        <section className="annonces-formulaire-bloc" aria-label="Formulaire d’annonce">
          <h2>{idEdition ? 'Modifier l’annonce' : 'Publier un véhicule'}</h2>
          <p className="annonces-aide">
            Véhicules de 3 ans maximum, sans diesel. La date de première circulation ne peut pas être
            dans le futur.
          </p>

          <form className="formulaire annonces-formulaire" onSubmit={soumettreFormulaire}>
            <div className="annonces-grille-2">
              <div className="champ">
                <label htmlFor="annonce-marque">Marque</label>
                <input
                  id="annonce-marque"
                  name="marque"
                  type="text"
                  value={formulaire.marque}
                  onChange={mettreAJourChamp}
                  required
                />
              </div>

              <div className="champ">
                <label htmlFor="annonce-modele">Modèle</label>
                <input
                  id="annonce-modele"
                  name="modele"
                  type="text"
                  value={formulaire.modele}
                  onChange={mettreAJourChamp}
                  required
                />
              </div>
            </div>

            <div className="annonces-grille-2">
              <div className="champ">
                <label htmlFor="annonce-annee">Année</label>
                <input
                  id="annonce-annee"
                  name="annee"
                  type="number"
                  min="2000"
                  max="2030"
                  value={formulaire.annee}
                  onChange={mettreAJourChamp}
                  required
                />
              </div>

              <div className="champ">
                <label htmlFor="annonce-date">Mise en circulation</label>
                <input
                  id="annonce-date"
                  name="datePremiereCirculation"
                  type="date"
                  value={formulaire.datePremiereCirculation}
                  onChange={mettreAJourChamp}
                  required
                />
              </div>
            </div>

            <div className="annonces-grille-2">
              <div className="champ">
                <label htmlFor="annonce-km">Kilométrage (km)</label>
                <input
                  id="annonce-km"
                  name="kilometrage"
                  type="number"
                  min="0"
                  value={formulaire.kilometrage}
                  onChange={mettreAJourChamp}
                  required
                />
              </div>

              <div className="champ">
                <label htmlFor="annonce-prix">Prix (€)</label>
                <input
                  id="annonce-prix"
                  name="prix"
                  type="number"
                  min="1"
                  value={formulaire.prix}
                  onChange={mettreAJourChamp}
                  required
                />
              </div>
            </div>

            <div className="annonces-grille-2">
              <div className="champ">
                <label htmlFor="annonce-motorisation">Motorisation</label>
                <select
                  id="annonce-motorisation"
                  name="motorisation"
                  value={formulaire.motorisation}
                  onChange={mettreAJourChamp}
                >
                  <option value="essence">Essence</option>
                  <option value="hybride">Hybride</option>
                  <option value="electrique">Électrique</option>
                </select>
              </div>

              <div className="champ">
                <label htmlFor="annonce-pays">Pays de départ</label>
                <input
                  id="annonce-pays"
                  name="paysDepart"
                  type="text"
                  value={formulaire.paysDepart}
                  onChange={mettreAJourChamp}
                  required
                />
              </div>
            </div>

            <div className="champ">
              <label htmlFor="annonce-ville">Ville de départ</label>
              <input
                id="annonce-ville"
                name="villeDepart"
                type="text"
                value={formulaire.villeDepart}
                onChange={mettreAJourChamp}
                required
              />
            </div>

            <div className="champ">
              <label htmlFor="annonce-photos">Photos (URLs, une par ligne)</label>
              <textarea
                id="annonce-photos"
                name="photosTexte"
                rows="3"
                wrap="off"
                value={formulaire.photosTexte}
                onChange={mettreAJourChamp}
              />
            </div>

            <div className="annonces-actions-form">
              <button type="submit" className="bouton" disabled={envoi || compteNonValide}>
                {envoi
                  ? 'Enregistrement…'
                  : idEdition
                    ? 'Enregistrer les modifications'
                    : 'Publier l’annonce'}
              </button>
              {idEdition && (
                <button
                  type="button"
                  className="bouton annonces-bouton-secondaire"
                  onClick={annulerEdition}
                >
                  Annuler
                </button>
              )}
            </div>
          </form>
        </section>

        <section className="annonces-liste-bloc" aria-label="Liste de mes annonces">
          <h2>Véhicules publiés: {annonces.length}</h2>

          {chargement ? (
            <p role="status">Chargement de vos annonces…</p>
          ) : annonces.length === 0 ? (
            <p>Vous n’avez pas encore publié d’annonce.</p>
          ) : (
            <ul className="annonces-liste">
              {annonces.map((vehicule) => {
                const id = vehicule._id ?? vehicule.id;
                const verrouille = vehicule.statut !== 'disponible';
                const lieu = [vehicule.villeDepart, vehicule.paysDepart].filter(Boolean).join(', ');
                const prix =
                  typeof vehicule.prix === 'number' ? FORMATEUR_EUR.format(vehicule.prix) : '—';
                const km =
                  typeof vehicule.kilometrage === 'number'
                    ? `${FORMATEUR_KM.format(vehicule.kilometrage)} km`
                    : '—';

                return (
                  <li key={id} className="annonce-carte">
                    <div className="annonce-entete">
                      <div>
                        <h3>
                          <Link to={`/vehicules/${id}`}>
                            {vehicule.marque} {vehicule.modele}
                          </Link>
                        </h3>
                        <p className="annonce-meta">
                          {[vehicule.annee, vehicule.motorisation, km, lieu]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      </div>
                      <div className="annonce-droite">
                        <span className="annonce-prix">{prix}</span>
                        <span className="annonce-statut">{formaterStatut(vehicule.statut)}</span>
                      </div>
                    </div>

                    <div className="annonce-actions">
                      <button
                        type="button"
                        className="bouton annonces-bouton-secondaire"
                        disabled={verrouille}
                        onClick={() => commencerEdition(vehicule)}
                      >
                        Modifier
                      </button>
                      <button
                        type="button"
                        className="bouton annonces-bouton-danger"
                        disabled={verrouille}
                        onClick={() => supprimerAnnonce(vehicule)}
                      >
                        Supprimer
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </Page>
  );
}