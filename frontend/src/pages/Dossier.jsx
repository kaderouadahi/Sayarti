import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { api, ErreurApi } from '../api.js';
import Page from '../composants/Page.jsx';
import { useSession } from '../session.jsx';
import { useErreurs } from '../erreurs.jsx';

import Suivi from '../composants/p4/Suivi.jsx';
import Documents from '../composants/p4/Documents.jsx';
import Contacts from '../composants/p4/Contacts.jsx';
import Litiges from '../composants/p4/Litiges.jsx';
import ComparateurDevis from '../composants/ComparateurDevis.jsx';
import Sequestre from '../composants/p5/Sequestre.jsx';

import { titreDossier } from '../composants/p4/constantes.js';
import '../composants/p4/p4.css';

export default function Dossier() {
  const { id } = useParams();
  const { user } = useSession();
  const { afficherErreur } = useErreurs();

  const [d, setD] = useState(null);
  const [devis, setDevis] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [chargementDevis, setChargementDevis] = useState(false);
  const [envoi, setEnvoi] = useState(false);

  const chemin = '/dossiers/' + encodeURIComponent(id);

  const charger = useCallback(async () => {
    setChargement(true);
    try {
      const resultat = await api(chemin);
      if (!resultat?._id) {
        throw new ErreurApi(500, 'Réponse du service Dossiers invalide.');
      }
      setD(resultat);
    } catch (e) {
      afficherErreur(e);
    } finally {
      setChargement(false);
    }
  }, [chemin, afficherErreur]);

  const chargerDevis = useCallback(async () => {
    if (user?.role !== 'acheteur') return;

    setChargementDevis(true);
    try {
      const resultat = await api(
        `${chemin}/quotes`
      );
      setDevis(Array.isArray(resultat) ? resultat : []);
    } catch (e) {
      afficherErreur(e);
    } finally {
      setChargementDevis(false);
    }
  }, [chemin, user?.role, afficherErreur]);

  useEffect(() => {
    setD(null);
    charger();
  }, [charger]);

  useEffect(() => {
    if (user?.role === 'acheteur') {
      chargerDevis();
    }
  }, [chargerDevis, user?.role]);

  function actualiser() {
    charger();
    chargerDevis();
  }

  async function agir(suffixe, methode, corps) {
    setEnvoi(true);
    try {
      await api(chemin + suffixe, { methode, corps });
      await charger();
      return true;
    } catch (e) {
      afficherErreur(e);
      return false;
    } finally {
      setEnvoi(false);
    }
  }

  function apresAcceptation(dossierMisAJour) {
    setD(dossierMisAJour);
    actualiser();
  }

  return (
    <Page titre="Suivi du dossier">
      <div className="p4-layout">

        <Link to={user?.role === 'admin'
          ? '/admin/dossiers'
          : '/dossiers'}>
          ← Retour aux dossiers
        </Link>

        {chargement && !d && <p>Chargement…</p>}

        {!chargement && !d && (
          <button className="bouton" onClick={charger}>
            Réessayer
          </button>
        )}

        {d && (
          <>
            <div className="p4-top">
              <span>Véhicule : {titreDossier(d)}</span>
              <button
                className="p4-link"
                onClick={actualiser}
                disabled={envoi || chargement}
              >
                Actualiser
              </button>
            </div>

            {/* P4 : suivi des étapes */}
            <Suivi
              dossier={d}
              user={user}
              agir={agir}
              envoi={envoi}
            />

            {/* P5 : séquestre, sans le transitaire */}
            {['acheteur', 'vendeur', 'admin'].includes(user?.role) && <Sequestre dossier={d} />}

            {/* P3 : comparaison des devis pour l'acheteur */}
            {user?.role === 'acheteur' &&
              ['vente_confirmee', 'transitaire_choisi'].includes(d.statut) && (
                <section className="p4-panel">
                  <h2>Comparaison des devis</h2>

                  {chargementDevis ? (
                    <p>Chargement des devis…</p>
                  ) : (
                    <ComparateurDevis
                      dossierId={id}
                      devis={devis}
                      peutChoisir={d.statut === 'vente_confirmee'}
                      surAccepte={apresAcceptation}
                    />
                  )}
                </section>
              )}

            {/* P4 : documents et contacts */}
            <div className="p4-grid">
              <Documents
                dossier={d}
                user={user}
                agir={agir}
                envoi={envoi}
                signaler={afficherErreur}
              />

              <Contacts dossier={d} />
            </div>

            {/* P4 : gestion des litiges */}
            <Litiges
              dossier={d}
              user={user}
              agir={agir}
              envoi={envoi}
            />
          </>
        )}
      </div>
    </Page>
  );
}
