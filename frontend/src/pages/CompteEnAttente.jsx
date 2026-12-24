import Page from '../composants/Page.jsx';
import { useSortir } from '../composants/useSortir.js';

export default function CompteEnAttente() {
  const sortir = useSortir();
  return (
    <Page titre="Compte en attente de validation">
      <p>Une fois votre compte validé par l’admin, reconnectez-vous pour accéder à cette page.</p>
      <button type="button" className="bouton" onClick={() => sortir('/connexion')}>
        Se reconnecter
      </button>
    </Page>
  );
}
