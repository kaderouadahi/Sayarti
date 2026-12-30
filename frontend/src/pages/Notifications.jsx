import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { api, ErreurApi } from '../api.js';
import Page from '../composants/Page.jsx';
import { useErreurs } from '../erreurs.jsx';
import { formaterDate } from '../utils/dossiers.js';

const TYPES = { changement_statut: 'Suivi', devis_recu: 'Devis', litige: 'Litige' };
const REPONSE_INVALIDE = 'Réponse du service Notifications invalide.';

function LigneNotification({ notification: n, surLue }) {
  const { afficherErreur, fermerErreur } = useErreurs();
  const [envoi, setEnvoi] = useState(false);
  const monte = useRef(true);

  useEffect(() => {
    monte.current = true;
    return () => { monte.current = false; };
  }, []);

  async function marquerLue() {
    fermerErreur();
    setEnvoi(true);
    try {
      const reponse = await api(`/notifications/${encodeURIComponent(n._id)}/read`, { methode: 'PATCH' });
      if (!reponse?._id) throw new ErreurApi(500, REPONSE_INVALIDE);
      if (monte.current) surLue(reponse);
    } catch (e) {
      if (monte.current) afficherErreur(e);
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <li className="dossier-carte p5-carte">
      <div className="dossier-carte-entete">
        <div>
          <h3>{TYPES[n.type] ?? n.type}</h3>
          <p className="dossier-meta">{formaterDate(n.createdAt)}</p>
        </div>
        {!n.lu && <span className="devis-badge devis-badge-bleu">Non lue</span>}
      </div>
      <p>{n.message}</p>
      <div className="dossier-actions">
        <Link to={`/dossiers/${n.dossierId}`} className="bouton">Voir le dossier</Link>
        {!n.lu && (
          <button type="button" className="bouton annonces-bouton-secondaire" disabled={envoi} onClick={marquerLue}>
            Marquer comme lue
          </button>
        )}
      </div>
    </li>
  );
}

export default function Notifications() {
  const { afficherErreur, fermerErreur } = useErreurs();
  const [liste, setListe] = useState(null);
  const [erreur, setErreur] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let actif = true;
    api('/notifications/me')
      .then((v) => {
        if (!Array.isArray(v)) throw new ErreurApi(500, REPONSE_INVALIDE);
        if (actif) setListe(v);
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

  const remplacer = (lue) => setListe((l) => l.map((n) => (n._id === lue._id ? lue : n)));
  const nonLues = liste?.filter((n) => !n.lu).length;
  const s = nonLues > 1 ? 's' : '';

  return (
    <Page titre="Notifications">
      {erreur ? (
        <button type="button" className="bouton" onClick={reessayer}>Réessayer</button>
      ) : !liste ? (
        <p role="status">Chargement…</p>
      ) : liste.length === 0 ? (
        <div className="dossier-vide-bloc">
          <p>Vous n’avez aucune notification.</p>
        </div>
      ) : (
        <>
          <p className="dossiers-intro" role="status">
            {nonLues === 0 ? 'Aucune notification non lue' : `${nonLues} notification${s} non lue${s}`}
          </p>
          <ul className="dossiers-liste">
            {liste.map((n) => (
              <LigneNotification key={n._id} notification={n} surLue={remplacer} />
            ))}
          </ul>
        </>
      )}
    </Page>
  );
}
