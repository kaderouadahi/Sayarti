import { useCallback,useEffect,useState } from 'react';
import { Link,useParams } from 'react-router';
import { api, ErreurApi } from '../api.js';
import Page from '../composants/Page.jsx';
import { useSession } from '../session.jsx';
import { useErreurs } from '../erreurs.jsx';
import Suivi from '../composants/p4/Suivi.jsx';
import Documents from '../composants/p4/Documents.jsx';
import Contacts from '../composants/p4/Contacts.jsx';
import Litiges from '../composants/p4/Litiges.jsx';
import {titreDossier} from '../composants/p4/constantes.js';
import '../composants/p4/p4.css';

export default function Dossier() {
  const {id}=useParams();
  const {user}=useSession();
  const {afficherErreur}=useErreurs();
  const [d,setD]=useState(null);
  const [chargement,setChargement]=useState(true);
  const [envoi,setEnvoi]=useState(false);
  const chemin='/dossiers/'+encodeURIComponent(id);
  const charger=useCallback(async()=>{setChargement(true);try{const resultat=await api(chemin);if(!resultat?._id)throw new ErreurApi(500,'Réponse du service Dossiers invalide.');setD(resultat);}catch(e){afficherErreur(e);}finally{setChargement(false);}},[chemin,afficherErreur]);
  useEffect(()=>{setD(null);charger();},[charger]);
  async function agir(suffixe,methode,corps) {
    setEnvoi(true);
    try { await api(chemin+suffixe,{methode,corps});await charger();return true; }
    catch(e){afficherErreur(e);return false;}
    finally{setEnvoi(false);}
  }
  return <Page titre="Suivi du dossier">
    <div className="p4-layout">
      <Link to={user.role==='admin'?'/admin/dossiers':'/dossiers'}>← Retour aux dossiers</Link>
      {chargement && !d && <p>Chargement…</p>}
      {!chargement && !d && <button className="bouton" onClick={charger}>Réessayer</button>}
      {d && <>
        <div className="p4-top"><span>Véhicule : {titreDossier(d)}</span><button className="p4-link" onClick={charger} disabled={envoi||chargement}>Actualiser</button></div>
        <Suivi dossier={d} user={user} agir={agir} envoi={envoi}/>
        {/* P3 : intégrer ici les actions de réservation/devis dans une section séparée. */}
        <div className="p4-grid"><Documents dossier={d} user={user} agir={agir} envoi={envoi} signaler={afficherErreur}/><Contacts dossier={d}/></div>
        <Litiges dossier={d} user={user} agir={agir} envoi={envoi}/>
      </>}
    </div>
  </Page>;
}
