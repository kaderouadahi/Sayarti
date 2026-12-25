import { ROLES } from './constantes.js';
export default function Contacts({ dossier:d }) {
  return <section className="p4-panel">
    <h2>Coordonnées</h2>
    {d.erreurCoordonnees ? <p role="alert" className="p4-alert">{d.erreurCoordonnees}</p> :
    !d.contacts?.length ? <p>Les coordonnées des autres participants sont accessibles après le choix du transitaire.</p> :
    <div className="p4-contacts">{d.contacts.map(p=><article key={p.id||p.role}><h3>{ROLES[p.role]}</h3><strong>{p.nom}</strong><span>{p.email||'E-mail non renseigné'}</span><span>{p.telephone||'Téléphone non renseigné'}</span></article>)}</div>}
  </section>;
}
