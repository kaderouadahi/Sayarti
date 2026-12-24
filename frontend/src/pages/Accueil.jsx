import { Link } from 'react-router';

const ETAPES = [
  ['Réservé', 'Vous réservez. Le prix du véhicule est bloqué.'],
  ['Vente confirmée', 'Le vendeur confirme la vente.'],
  ['Transitaire choisi', 'Vous comparez les devis et choisissez un transitaire.'],
  ['Expédié', 'Le transitaire expédie la voiture. Le vendeur est payé.'],
  ['Au port', 'Le transitaire signale l’arrivée au port.'],
  ['Dédouané', 'Le transitaire a fait passer la douane.'],
  ['Remis', 'Le transitaire vous remet les clés.'],
];

export default function Accueil() {
  return (
    <>
      <div className="bandeau-titre">
        <h1>Importez votre voiture en Algérie</h1>
        <p>Vous la réservez chez un vendeur à l’étranger. Un transitaire s’occupe du port et de la douane.</p>
        <Link to="/catalogue" className="bouton">
          Voir le catalogue
        </Link>
      </div>
      <section className="parcours">
        <h2 id="parcours">De la réservation à la remise des clés</h2>
        <ol aria-labelledby="parcours">
          {ETAPES.map(([statut, texte]) => (
            <li key={statut}>
              <h3>{statut}</h3>
              <p>{texte}</p>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
