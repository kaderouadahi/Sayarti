import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api, ErreurApi } from '../api.js';
import Page from '../composants/Page.jsx';
import { STATUTS_PAIEMENT } from '../composants/p5/constantes.js';
import { useErreurs } from '../erreurs.jsx';
import { formaterDate, formaterPrix, titreVehicule } from '../utils/dossiers.js';

export default function Paiements() {
  const { afficherErreur, fermerErreur } = useErreurs();
  const [donnees, setDonnees] = useState(null);
  const [erreur, setErreur] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let actif = true;
    // Les dossiers ne servent qu'à nommer les paiements : leur panne ne bloque pas la page.
    const dossiers = api('/dossiers/me')
      .then((v) => (Array.isArray(v) ? v : []))
      .catch(() => []);
    api('/payments/me')
      .then(async (paiements) => {
        if (!Array.isArray(paiements)) throw new ErreurApi(500, 'Réponse du service Paiement invalide.');
        const liste = await dossiers;
        if (actif) setDonnees({ paiements, dossiers: liste });
      })
      .catch((e) => {
        if (actif) {
          setErreur(true);
          afficherErreur(e);
        }
      });
    return () => { actif = false; };
  }, [revision, afficherErreur]);

  function reessayer() {
    fermerErreur();
    setErreur(false);
    setRevision((n) => n + 1);
  }

  return (
    <Page titre="Paiements">
      <div className="dossiers-entete-actions">
        <p className="dossiers-simulation">Simulation pédagogique — aucune transaction réelle</p>
      </div>

      {erreur ? (
        <button type="button" className="bouton" onClick={reessayer}>Réessayer</button>
      ) : !donnees ? (
        <p role="status">Chargement…</p>
      ) : donnees.paiements.length === 0 ? (
        <div className="dossier-vide-bloc">
          <p>Aucun paiement vous concernant.</p>
        </div>
      ) : (
        <ul className="dossiers-liste">
          {donnees.paiements.map((p) => {
            const statut = STATUTS_PAIEMENT[p.statut];
            const dossier = donnees.dossiers.find((d) => d._id === p.dossierId);
            return (
              <li key={p._id} className="dossier-carte p5-carte">
                <div className="dossier-carte-entete">
                  <div>
                    <span className={p.statut === 'libere' ? 'dossier-statut devis-badge-bleu' : 'dossier-statut'}>
                      {statut?.libelle ?? p.statut}
                    </span>
                    <h3>{dossier ? titreVehicule(dossier) : `Dossier ${String(p.dossierId).slice(-8)}`}</h3>
                  </div>
                  <div className="dossier-carte-prix">
                    <strong>{formaterPrix(p.montant)}</strong>
                  </div>
                </div>

                {statut && <p>{statut.phrase}</p>}

                <dl className="dossier-participants-resume">
                  <div>
                    <dt>Vendeur</dt>
                    <dd>{p.vendeurNom}</dd>
                  </div>
                  <div>
                    <dt>Acheteur</dt>
                    <dd>{p.acheteurNom}</dd>
                  </div>
                </dl>

                <p className="dossier-meta">Bloqué le {formaterDate(p.createdAt)}</p>
                {statut && p.statut !== 'bloque' && (
                  <p className="dossier-meta">{statut.libelle} le {formaterDate(p.updatedAt)}</p>
                )}

                {dossier && (
                  <div className="dossier-actions">
                    <Link to={`/dossiers/${p.dossierId}`} className="bouton">Voir le dossier</Link>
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
