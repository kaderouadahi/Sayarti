import { useState } from 'react';
import { api } from '../../api.js';
import { date } from './constantes.js';
export default function Documents({ dossier:d,user,agir,envoi,signaler }) {
  const [download,setDownload] = useState(null);
  async function telecharger(doc) {
    setDownload(doc._id);
    try {
      const blob = await api('/dossiers/'+d._id+'/documents/'+doc._id,{format:'blob'});
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href=url; a.download=doc.nom; a.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    } catch(e){ signaler(e); }
    finally {setDownload(null);}
  }
  async function envoyer(e) {
    e.preventDefault();
    const formulaire=e.currentTarget;
    const data=new FormData(formulaire);
    if (await agir('/documents','POST',data)) formulaire.reset();
  }
  return <section className="p4-panel">
    <h2>Documents</h2>
    {!(d.documents||[]).length && <p>Aucun document déposé.</p>}
    <ul className="p4-docs">{(d.documents||[]).map(doc=><li key={doc._id}>
      <div><strong>{doc.nom}</strong><small>{doc.deposeParNom} · {date(doc.date)}</small></div>
      <button type="button" disabled={download!==null} onClick={()=>telecharger(doc)} className="p4-link">{download===doc._id?'Téléchargement…':'Télécharger'}</button>
    </li>)}</ul>
    {user.role!=='admin' && <form className="p4-form" onSubmit={envoyer}>
      <label>Ajouter un justificatif (PDF, PNG, JPEG, 10 Mo max)
        <input type="file" name="file" accept=".pdf,.png,.jpg,.jpeg" required/>
      </label>
      <button className="bouton" disabled={envoi}>Déposer le document</button>
    </form>}
  </section>;
}
