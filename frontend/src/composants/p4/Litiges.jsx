import {useState} from 'react';
import { MOTIFS, DECISIONS, ROLES, date } from './constantes.js';

function Ouvrir({d,user,agir,envoi}) {
  const [motif,setMotif]=useState('ne_repond_plus');
  async function envoyer(e) {
    e.preventDefault();
    const f=e.currentTarget; const data=new FormData(f);
    const corps={motif,description:data.get('description'),piecesJointes:data.getAll('piecesJointes')};
    if(motif!=='aucun_devis_exploitable') corps.partieVisee=data.get('partieVisee');
    if(await agir('/disputes','POST',corps)) f.reset();
  }
  const cibles=['acheteur','vendeur','transitaire'].filter(r=>r!==user.role&&d[r+'Id']);
  return <form className="p4-form" onSubmit={envoyer}>
    <h3>Ouvrir un litige</h3>
    <label>Motif<select value={motif} onChange={e=>setMotif(e.target.value)}>
      {Object.entries(MOTIFS).map(([v,l])=><option key={v} value={v}>{l}</option>)}
    </select></label>
    {motif!=='aucun_devis_exploitable' && <label>Partie visée<select name="partieVisee" required><option value="">Choisir</option>{cibles.map(r=><option key={r} value={r}>{ROLES[r]}</option>)}</select></label>}
    <label>Description<textarea name="description" maxLength={5000} rows={4} required/></label>
    {!!d.documents?.length && <fieldset><legend>Pièces jointes (facultatives)</legend>{d.documents.map(doc=><label className="p4-check" key={doc._id}><input type="checkbox" name="piecesJointes" value={doc._id}/>{doc.nom}</label>)}</fieldset>}
    <button className="bouton" disabled={envoi}>Ouvrir et geler le dossier</button>
  </form>;
}
function Reponse({agir,envoi}) {
  return <form className="p4-form" onSubmit={async e=>{e.preventDefault();const f=e.currentTarget;if(await agir('/disputes/reply','PATCH',{reponse:new FormData(f).get('reponse')})) f.reset();}}>
    <label>Votre réponse (une seule possible)<textarea name="reponse" maxLength={5000} required rows={4}/></label>
    <button disabled={envoi} className="bouton">Envoyer la réponse</button>
  </form>;
}
function Resolution({d,l,agir,envoi}) {
  const choices = l.remboursementConfirme ? ['annulation'] : ['annulation', ...(d.statutAvantLitige==='transitaire_choisi' && d.transitaireId ? ['remplacement_transitaire'] : []), 'rejet'];
  return <form className="p4-form" onSubmit={async e=>{e.preventDefault(); const f=e.currentTarget;const corps=Object.fromEntries(new FormData(f));if(window.confirm('Confirmer cette décision ?') && await agir('/disputes/resolve','PATCH',corps)) f.reset();}}>
    <h3>Décision de l’administrateur</h3>
    {l.remboursementConfirme && <p className="p4-alert">Remboursement confirmé. Terminer la remise en vente en réessayant l’annulation.</p>}
    <label>Décision<select name="decision" required defaultValue=""><option value="" disabled>Choisir</option>{choices.map(v=><option key={v} value={v}>{DECISIONS[v]}</option>)}</select></label>
    <label>Justification obligatoire<textarea name="justification" maxLength={5000} rows={4} required/></label>
    <button className="bouton" disabled={envoi}>Appliquer la décision</button>
  </form>;
}
export default function Litiges({dossier:d,user,agir,envoi}) {
  const ouvert=d.litiges?.find(l=>!l.decision);
  const eligible=user.role!=='admin' && ['vente_confirmee','transitaire_choisi'].includes(d.statut) && !ouvert;
  return <section className="p4-panel"><h2>Litiges</h2>
    {!d.litiges?.length && <p>Aucun litige enregistré.</p>}
    {d.litiges?.map(l=><article className="p4-dispute" key={l._id}>
      <h3>{MOTIFS[l.motif]} — {l.decision?'Résolu':'Ouvert'}</h3>
      <small>{date(l.dateOuverture)} · Auteur : {ROLES[l.auteurRole]} · Partie visée : {ROLES[l.partieVisee]||'Aucune'}</small>
      <p>{l.description}</p>
      {!!l.piecesJointes?.length && <p>Pièces jointes : {l.piecesJointes.map(id=>d.documents?.find(doc=>doc._id===id)?.nom||id).join(', ')}</p>}
      {l.reponse && <p><strong>Réponse :</strong> {l.reponse} <small>{date(l.dateReponse)}</small></p>}
      {l.decision && <p><strong>Décision : {DECISIONS[l.decision]}</strong> — {l.justification} <small>{date(l.dateDecision)}</small></p>}
    </article>)}
    {eligible && <Ouvrir d={d} user={user} agir={agir} envoi={envoi}/>}
    {ouvert && user.role===ouvert.partieVisee && d[user.role+'Id']===user.id && !ouvert.reponse && !ouvert.remboursementConfirme && <Reponse agir={agir} envoi={envoi}/>}
    {ouvert && user.role==='admin' && <Resolution d={d} l={ouvert} agir={agir} envoi={envoi}/>}
  </section>;
}
