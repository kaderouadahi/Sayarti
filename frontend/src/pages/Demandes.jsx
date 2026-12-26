import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import Page from '../composants/Page.jsx';
import { useErreurs } from '../erreurs.jsx';
import {
  formaterDate,
  formaterPrix,
  LIBELLES_MODE,
  LIBELLES_STATUT_DEVIS,
  lieuVehicule,
  titreVehicule,
} from '../utils/dossiers.js';

function dateParDefaut() {
  const d = new Date();
  d.setDate(d.getDate() + 14);
  return d.toISOString().slice(0, 10);
}

const FORMULAIRE_INITIAL = {
  transport: '',
  fraisPort: '',
  fraisDedouanement: '',
  mode: 'roulier',
  delaiSemaines: '3',
  dateValidite: dateParDefaut(),
};

export default function Demandes() {
  const { afficherErreur } = useErreurs();

  const [demandes, setDemandes] = useState([]);
  const [mesDevis, setMesDevis] = useState({});
  const [chargement, setChargement] = useState(true);
  const [ouvertId, setOuvertId] = useState(null);
  const [form, setForm] = useState(FORMULAIRE_INITIAL);
  const [envoi, setEnvoi] = useState(false);
  const [notice, setNotice] = useState('');

  const chargerDemandes = useCallback(async () => {
    setChargement(true);
    try {
      const liste = await api('/dossiers/awaiting-quotes');
      const dossiers = Array.isArray(liste) ? liste : [];
      setDemandes(dossiers);

      // Charge le devis propre à ce transitaire pour chaque dossier affiché.
      const paires = await Promise.all(
        dossiers.map(async (d) => {
          const id = d._id || d.id;
          try {
            const quotes = await api(`/dossiers/${encodeURIComponent(id)}/quotes`);
            return [id, Array.isArray(quotes) ? quotes : []];
          } catch {
            return [id, []];
          }
        }),
      );
      setMesDevis(Object.fromEntries(paires));
    } catch (erreur) {
      afficherErreur(erreur);
    } finally {
      setChargement(false);
    }
  }, [afficherErreur]);

  useEffect(() => {
    chargerDemandes();
  }, [chargerDemandes]);

  function ouvrirFormulaire(id) {
    setOuvertId((actuel) => (actuel === id ? null : id));
    setForm({ ...FORMULAIRE_INITIAL, dateValidite: dateParDefaut() });
    setNotice('');
  }

  function majChamp(champ, valeur) {
    setForm((f) => ({ ...f, [champ]: valeur }));
  }

  const totalApercu =
    (Number(form.transport) || 0) +
    (Number(form.fraisPort) || 0) +
    (Number(form.fraisDedouanement) || 0);

  async function soumettreDevis(event, dossierId) {
    event.preventDefault();
    setEnvoi(true);
    setNotice('');
    try {
      const corps = {
        transport: Number(form.transport),
        fraisPort: Number(form.fraisPort),
        fraisDedouanement: Number(form.fraisDedouanement),
        mode: form.mode,
        delaiSemaines: Number.parseInt(form.delaiSemaines, 10),
        dateValidite: new Date(`${form.dateValidite}T23:59:59`).toISOString(),
      };
      const cree = await api(`/dossiers/${encodeURIComponent(dossierId)}/quotes`, {
        methode: 'POST',
        corps,
      });
      setMesDevis((actuels) => ({
        ...actuels,
        [dossierId]: [cree, ...(actuels[dossierId] ?? [])],
      }));
      setOuvertId(null);
      setNotice('Votre devis a bien été envoyé à l’acheteur.');
    } catch (erreur) {
      afficherErreur(erreur);
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <Page titre="Demandes de devis">
      <p className="dossiers-intro">
        Les coordonnées des participants s’affichent uniquement après sélection de votre devis par
        l’acheteur. Les frais du transitaire sont réglés hors plateforme.
      </p>

      {notice && (
        <p className="information" role="status">
          {notice}
        </p>
      )}

      {chargement ? (
        <p role="status">Chargement des demandes…</p>
      ) : demandes.length === 0 ? (
        <p className="dossier-vide">Aucun dossier en attente de devis pour le moment.</p>
      ) : (
        <ul className="dossiers-liste">
          {demandes.map((dossier) => {
            const id = dossier._id || dossier.id;
            const quotes = mesDevis[id] ?? [];
            const dejaEnAttente = quotes.some((q) => q.statut === 'en_attente');
            const retire = quotes.some((q) => q.statut === 'retire');
            const dernier = quotes[0];
            const estOuvert = ouvertId === id;

            return (
              <li key={id} className="dossier-carte">
                <div className="dossier-carte-entete">
                  <div>
                    <h3>{titreVehicule(dossier)}</h3>
                    <p className="dossier-meta">
                      Départ : {lieuVehicule(dossier)} · Demande du {formaterDate(dossier.createdAt)}
                    </p>
                  </div>

                  {!dejaEnAttente && !retire && (
                    <button
                      type="button"
                      className="bouton"
                      onClick={() => ouvrirFormulaire(id)}
                    >
                      {estOuvert ? 'Fermer' : 'Proposer un devis'}
                    </button>
                  )}
                </div>

                {dernier && (
                  <p className="dossier-meta">
                    Votre dernier devis : <strong>{formaterPrix(dernier.total)}</strong> (
                    {LIBELLES_MODE[dernier.mode] || dernier.mode}, {dernier.delaiSemaines} sem.,
                    valide jusqu’au {formaterDate(dernier.dateValidite)}) —{' '}
                    <strong>{LIBELLES_STATUT_DEVIS[dernier.statut] || dernier.statut}</strong>.
                  </p>
                )}

                {retire && (
                  <p className="dossier-meta">
                    Vous avez été retiré de ce dossier et ne pouvez plus soumettre de devis.
                  </p>
                )}

                {estOuvert && (
                  <form
                    className="devis-formulaire"
                    onSubmit={(e) => soumettreDevis(e, id)}
                  >
                    <div className="annonces-grille-2">
                      <label className="champ">
                        <span>Transport maritime (€)</span>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          required
                          value={form.transport}
                          onChange={(e) => majChamp('transport', e.target.value)}
                        />
                      </label>

                      <label className="champ">
                        <span>Frais de port (€)</span>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          required
                          value={form.fraisPort}
                          onChange={(e) => majChamp('fraisPort', e.target.value)}
                        />
                      </label>

                      <label className="champ">
                        <span>Frais de dédouanement (€)</span>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          required
                          value={form.fraisDedouanement}
                          onChange={(e) => majChamp('fraisDedouanement', e.target.value)}
                        />
                      </label>

                      <label className="champ">
                        <span>Mode d’acheminement</span>
                        <select
                          value={form.mode}
                          onChange={(e) => majChamp('mode', e.target.value)}
                        >
                          <option value="roulier">Roulier</option>
                          <option value="conteneur">Conteneur</option>
                        </select>
                      </label>

                      <label className="champ">
                        <span>Délai estimé (semaines)</span>
                        <input
                          type="number"
                          min="1"
                          step="1"
                          required
                          value={form.delaiSemaines}
                          onChange={(e) => majChamp('delaiSemaines', e.target.value)}
                        />
                      </label>

                      <label className="champ">
                        <span>Date de validité</span>
                        <input
                          type="date"
                          required
                          value={form.dateValidite}
                          onChange={(e) => majChamp('dateValidite', e.target.value)}
                        />
                      </label>
                    </div>

                    <div className="devis-formulaire-pied">
                      <p className="devis-apercu-total">
                        Total calculé : <strong>{formaterPrix(totalApercu)}</strong>
                      </p>
                      <button type="submit" className="bouton" disabled={envoi}>
                        {envoi ? 'Envoi…' : 'Envoyer le devis'}
                      </button>
                    </div>
                  </form>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Page>
  );
}
