import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api.js';
import Page from '../composants/Page.jsx';
import { useErreurs } from '../erreurs.jsx';

const FILTRES_INITIAUX = {
  marque: '',
  modele: '',
  annee: '',
  prixMax: '35000',
  motorisation: '',
};

const FORMATEUR_EUR = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
});

const FORMATEUR_KM = new Intl.NumberFormat('fr-FR');

function construireCheminVehicles(filtres) {
  const params = new URLSearchParams();
  for (const [cle, valeur] of Object.entries(filtres)) {
    const propre = String(valeur ?? '').trim();
    if (propre !== '') params.set(cle, propre);
  }
  const chaine = params.toString();
  return chaine ? `/vehicles?${chaine}` : '/vehicles';
}

function extraireVehicules(reponse) {
  if (Array.isArray(reponse)) return reponse;
  if (Array.isArray(reponse?.items)) return reponse.items;
  if (Array.isArray(reponse?.vehicles)) return reponse.vehicles;
  return [];
}

function formaterMotorisation(motorisation) {
  const cle = String(motorisation ?? '').trim().toLowerCase();
  if (cle === 'electrique' || cle === 'électrique') return 'électrique';
  if (cle === 'hybride') return 'hybride';
  if (cle === 'essence') return 'essence';
  return motorisation || '—';
}



export default function Catalogue() {
  const { afficherErreur } = useErreurs();
  const [brouillon, setBrouillon] = useState(FILTRES_INITIAUX);
  const [filtresActifs, setFiltresActifs] = useState(FILTRES_INITIAUX);
  const [vehicules, setVehicules] = useState([]);
  const [chargement, setChargement] = useState(true);

  useEffect(() => {
    let actif = true;
    setChargement(true);

    api(construireCheminVehicles(filtresActifs))
      .then((donnees) => {
        if (!actif) return;
        setVehicules(extraireVehicules(donnees));
      })
      .catch((erreur) => {
        if (!actif) return;
        afficherErreur(erreur);
      })
      .finally(() => {
        if (actif) setChargement(false);
      });

    return () => {
      actif = false;
    };
  }, [filtresActifs, afficherErreur]);

  function mettreAJourChamp(event) {
    const { name, value } = event.target;
    setBrouillon((courant) => ({ ...courant, [name]: value }));
  }

  function soumettreFiltres(event) {
    event.preventDefault();
    setFiltresActifs({ ...brouillon });
  }

  function reinitialiserFiltres() {
    setBrouillon(FILTRES_INITIAUX);
    setFiltresActifs(FILTRES_INITIAUX);
  }

  return (
    <div className="catalogue-page">
      <>
        <Page titre="Catalogue" />

        <form className="catalogue-filtres" onSubmit={soumettreFiltres} aria-label="Filtrer le catalogue">
          <div className="catalogue-filtres-interieur">
            <div className="champ catalogue-champ">
              <label htmlFor="filtre-marque">Marque</label>
              <input
                id="filtre-marque"
                name="marque"
                type="text"
                placeholder="Toutes"
                value={brouillon.marque}
                onChange={mettreAJourChamp}
              />
            </div>

            <div className="champ catalogue-champ">
              <label htmlFor="filtre-modele">Modèle</label>
              <input
                id="filtre-modele"
                name="modele"
                type="text"
                placeholder="Tous"
                value={brouillon.modele}
                onChange={mettreAJourChamp}
              />
            </div>

            <div className="champ catalogue-champ">
              <label htmlFor="filtre-annee">Année</label>
              <input
                id="filtre-annee"
                name="annee"
                type="number"
                min="2000"
                max="2030"
                placeholder="Toutes"
                value={brouillon.annee}
                onChange={mettreAJourChamp}
              />
            </div>

            <div className="champ catalogue-champ">
              <label htmlFor="filtre-prix-max">Prix maximum</label>
              <input
                id="filtre-prix-max"
                name="prixMax"
                type="number"
                min="0"
                step="500"
                placeholder="35 000 €"
                value={brouillon.prixMax}
                onChange={mettreAJourChamp}
              />
            </div>

            <div className="champ catalogue-champ">
              <label htmlFor="filtre-motorisation">Motorisation</label>
              <select
                id="filtre-motorisation"
                name="motorisation"
                value={brouillon.motorisation}
                onChange={mettreAJourChamp}
              >
                <option value="">Toutes</option>
                <option value="essence">Essence</option>
                <option value="hybride">Hybride</option>
                <option value="electrique">Électrique</option>
              </select>
            </div>
            <div className="catalogue-actions-filtres">
              <button type="submit" className="bouton bouton-inverse catalogue-filtrer-btn" disabled={chargement}>
                Filtrer
              </button>
              <button
                type="button"
                className="bouton catalogue-reinitialiser-btn"
                disabled={chargement}
                onClick={reinitialiserFiltres}
              >
                Réinitialiser
              </button>
            </div>
          </div>
        </form>

        <div className="contenu">
          {chargement ? (
            <p role="status">Chargement du catalogue…</p>
          ) : vehicules.length === 0 ? (
            <p>Aucun véhicule ne correspond à ces critères.</p>
          ) : (
            <ul className="catalogue-grille">
              {vehicules.map((vehicule) => {
                const id = vehicule._id ?? vehicule.id;
                const photo = Array.isArray(vehicule.photos) ? vehicule.photos[0] : '';
                const lieu = [vehicule.villeDepart, vehicule.paysDepart].filter(Boolean).join(', ');
                const km =
                  typeof vehicule.kilometrage === 'number'
                    ? `${FORMATEUR_KM.format(vehicule.kilometrage)} km`
                    : null;
                const prix =
                  typeof vehicule.prix === 'number' ? FORMATEUR_EUR.format(vehicule.prix) : null;

                return (
                  <li key={id} className="carte-vehicule">
                    <Link to={`/vehicules/${id}`} className="carte-vehicule-lien">
                      <div className="carte-vehicule-visuel">
                        {photo ? (
                          <img
                            src={photo}
                            alt={`${vehicule.marque ?? ''} ${vehicule.modele ?? ''}`.trim()}
                            loading="lazy"
                          />
                        ) : (
                          <span className="carte-vehicule-sans-photo">Photo à venir</span>
                        )}
                      </div>
                      <div className="carte-vehicule-corps">
                        <div className="carte-vehicule-entete">
                          <h2>
                            {vehicule.marque} {vehicule.modele}
                          </h2>
                          {prix && <span className="carte-vehicule-prix">{prix}</span>}
                        </div>
                        <p className="carte-vehicule-meta">
                          {[
                            vehicule.annee,
                            formaterMotorisation(vehicule.motorisation),
                            km,
                            lieu,
                          ]
                            .filter(Boolean)
                            .join(', ')}
                        </p>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </>
    </div>
  );
}