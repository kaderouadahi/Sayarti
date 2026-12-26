import {useEffect,useState} from 'react';
import {Link} from 'react-router';
import {api,ErreurApi} from '../../api.js';
import {useErreurs} from '../../erreurs.jsx';
import {LIBELLES,titreDossier,date} from './constantes.js';
import './p4.css';
export default function ListeDossiers({admin=false}) {
  const [filtre,setFiltre]=useState('');
  const [items,setItems]=useState(null);
  const [erreur,setErreur]=useState(false);
  const [revision,setRevision]=useState(0);
  const {afficherErreur}=useErreurs();
  useEffect(()=>{
    let actif=true;
    setItems(null);setErreur(false);
    api(admin?'/dossiers'+(filtre?'?statut='+encodeURIComponent(filtre):''):'/dossiers/me')
      .then(v=>{if(!Array.isArray(v))throw new ErreurApi(500,'Réponse du service Dossiers invalide.');if(actif)setItems(v);})
      .catch(e=>{if(actif){setErreur(true);afficherErreur(e);}});
    return ()=>{actif=false;};
  },[admin,filtre,revision,afficherErreur]);
  return <div className="p4-layout">
    <div className="p4-top">{admin && <label>Filtrer par statut <select value={filtre} onChange={e=>setFiltre(e.target.value)}><option value="">Tous</option>{Object.entries(LIBELLES).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>}
    <button className="p4-link" onClick={()=>setRevision(n=>n+1)}>Actualiser</button></div>
    {!items && !erreur && <p>Chargement…</p>}
    {erreur && <p role="alert">Impossible de charger les dossiers. Réessayez.</p>}
    {items?.length===0 && <p>Aucun dossier à afficher.</p>}
    {items?.map(d=><article className="p4-panel p4-list-row" key={d._id}>
      <div><h3>{titreDossier(d)}</h3><small>{date(d.createdAt)}</small><p>{LIBELLES[d.statut]||d.statut}</p></div>
      <Link className="bouton" to={'/dossiers/'+d._id}>Voir le dossier</Link>
    </article>)}
  </div>;
}
