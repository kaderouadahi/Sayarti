import { useState } from 'react';
import { api } from '../api.js';
import { useErreurs } from '../erreurs.jsx';
import { formaterDate, formaterPrix, LIBELLES_MODE, LIBELLES_STATUT_DEVIS } from '../utils/dossiers.js';

export default function ComparateurDevis({ dossierId, devis = [], peutChoisir = false, surAccepte }) {
  const { afficherErreur } = useErreurs();
  const [enCoursId, setEnCoursId] = useState(null);

  if (devis.length === 0) {
    return <p className="dossier-vide">Aucun devis reçu pour le moment.</p>;
  }

  const valides = devis.filter((d) => d.statut === 'en_attente');
  const totalDe = (d) =>
    typeof d.total === 'number'
      ? d.total
      : (d.transport ?? 0) + (d.fraisPort ?? 0) + (d.fraisDedouanement ?? 0);

  const prixMin = valides.length > 0 ? Math.min(...valides.map(totalDe)) : null;
  const delaiMin = valides.length > 0 ? Math.min(...valides.map((d) => d.delaiSemaines)) : null;

  async function choisirDevis(quoteId) {
    setEnCoursId(quoteId);
    try {
      const dossierMisAJour = await api(
        `/dossiers/${encodeURIComponent(dossierId)}/quotes/${encodeURIComponent(quoteId)}/accept`,
        { methode: 'PATCH' },
      );
      if (surAccepte) surAccepte(dossierMisAJour);
    } catch (erreur) {
      afficherErreur(erreur);
    } finally {
      setEnCoursId(null);
    }
  }

  return (
    <ul className="devis-grille" aria-label="Comparaison des devis">
      {devis.map((d) => {
        const id = d._id || d.id;
        const total = totalDe(d);
        const estActif = d.statut === 'en_attente';
        const moinsCher = estActif && valides.length > 1 && total === prixMin;
        const plusRapide = estActif && valides.length > 1 && d.delaiSemaines === delaiMin;

        return (
          <li
            key={id}
            className={`devis-carte${d.statut === 'accepte' ? ' devis-carte-acceptee' : ''}`}
          >
            <div className="devis-badges">
              {moinsCher && <span className="devis-badge devis-badge-bleu">Le moins cher</span>}
              {plusRapide && <span className="devis-badge">Le plus rapide</span>}
              {!moinsCher && !plusRapide && (
                <span className="devis-badge devis-badge-neutre">
                  {LIBELLES_STATUT_DEVIS[d.statut] || d.statut}
                </span>
              )}
            </div>

            <h3>{d.transitaireNom || 'Transitaire'}</h3>

            <dl className="devis-lignes">
              <div>
                <dt>Transport</dt>
                <dd>{formaterPrix(d.transport)}</dd>
              </div>
              <div>
                <dt>Port</dt>
                <dd>{formaterPrix(d.fraisPort)}</dd>
              </div>
              <div>
                <dt>Dédouanement</dt>
                <dd>{formaterPrix(d.fraisDedouanement)}</dd>
              </div>
              <div>
                <dt>Mode</dt>
                <dd>{LIBELLES_MODE[d.mode] || d.mode}</dd>
              </div>
              <div>
                <dt>Délai estimé</dt>
                <dd>
                  {d.delaiSemaines} {d.delaiSemaines > 1 ? 'semaines' : 'semaine'}
                </dd>
              </div>
              <div>
                <dt>Valide jusqu’au</dt>
                <dd>{formaterDate(d.dateValidite)}</dd>
              </div>
            </dl>

            <div className="devis-total">
              <span>Total</span>
              <strong>{formaterPrix(total)}</strong>
            </div>

            {peutChoisir && estActif && (
              <button
                type="button"
                className="bouton devis-choisir"
                disabled={enCoursId !== null}
                onClick={() => choisirDevis(id)}
              >
                {enCoursId === id ? 'Validation…' : 'Choisir ce devis'}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
