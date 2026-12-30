import { useEffect, useState } from 'react';
import { api } from '../../api.js';
import { formaterPrix } from '../../utils/dossiers.js';
import { STATUTS_PAIEMENT } from './constantes.js';

const INDISPONIBLE = 'Paiement indisponible pour le moment.';

export default function Sequestre({ dossier }) {
  const [vue, setVue] = useState(null);

  // Dépend de l'objet dossier : chaque dossier relu recharge aussi son paiement.
  useEffect(() => {
    let actif = true;
    api('/payments/dossier/' + encodeURIComponent(dossier._id))
      .then((p) => {
        if (actif) setVue(Object.hasOwn(STATUTS_PAIEMENT, p?.statut) ? { paiement: p } : { message: INDISPONIBLE });
      })
      .catch((e) => {
        if (actif) setVue({ message: e.statut === 404 ? 'Aucun paiement enregistré pour ce dossier.' : INDISPONIBLE });
      });
    return () => { actif = false; };
  }, [dossier]);

  const paiement = vue?.paiement;
  const statut = STATUTS_PAIEMENT[paiement?.statut];

  return (
    <section className="p4-panel">
      <h2>Séquestre</h2>
      {!vue && <p>Chargement…</p>}
      {vue?.message && <p>{vue.message}</p>}
      {paiement && (
        <>
          <div className="dossier-carte-entete">
            <span className={paiement.statut === 'libere' ? 'dossier-statut devis-badge-bleu' : 'dossier-statut'}>
              {statut.libelle}
            </span>
            <div className="dossier-carte-prix">
              <strong>{formaterPrix(paiement.montant)}</strong>
            </div>
          </div>
          <p>{statut.phrase}</p>
        </>
      )}
      <p className="dossiers-simulation">Simulation pédagogique — aucune transaction réelle</p>
    </section>
  );
}
