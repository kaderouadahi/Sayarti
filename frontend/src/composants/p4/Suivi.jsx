import { ETAPES, LIBELLES, date } from './constantes.js';

export default function Suivi({ dossier:d, user, agir, envoi }) {
  const atteint = d.statut === 'litige' ? d.statutAvantLitige : d.statut === 'annule' ? null : d.statut;
  const index = ETAPES.indexOf(atteint);
  const suivant = user.role === 'transitaire' && user.id === d.transitaireId && index >= 2 && index < 6 && d.statut !== 'litige'
    ? ETAPES[index+1] : null;
  const cloture = user.role === 'admin' && ['expedie','au_port','dedouane'].includes(d.statut);
  return <section className="p4-panel">
    <h2>Suivi de l’importation</h2>
    <p className="p4-etat">Statut actuel : <strong>{LIBELLES[d.statut]}</strong></p>
    <ol className="p4-timeline">
      {ETAPES.map((s,i) => {
        const h = [...(d.historique || [])].reverse().find(x=>x.statut===s);
        return <li className={i===index?'p4-current':i<index?'p4-done':''} key={s} aria-current={i===index?'step':undefined}>
          <span className="p4-step">{i+1}</span>
          <div><strong>{LIBELLES[s]}</strong>{i<=index && h && <small>{date(h.date)}</small>}</div>
        </li>;
      })}
    </ol>
    {d.statut === 'litige' && <p className="p4-alert">Dossier gelé jusqu’à la décision de l’administrateur.</p>}
    {d.statut === 'annule' && <p className="p4-alert">Le dossier est annulé.</p>}
    {suivant && <button className="bouton" disabled={envoi} onClick={()=>agir('/status','PATCH',{statut:suivant})}>Passer à : {LIBELLES[suivant]}</button>}
    {cloture && <button className="bouton" disabled={envoi} onClick={()=>{if(window.confirm('Confirmer la clôture exceptionnelle ? À utiliser si le transitaire ne répond plus.')) agir('/status','PATCH',{statut:'remis'});}}>Clôturer exceptionnellement (Remis)</button>}
    <details><summary>Historique complet</summary><ul className="p4-history">{(d.historique||[]).map((h,i)=><li key={h._id||i}>{date(h.date)} — {LIBELLES[h.statut]}</li>)}</ul></details>
    <small>Simulation pédagogique — aucune transaction réelle.</small>
  </section>;
}
