import { Link } from 'react-router';
import Page from '../composants/Page.jsx';

export default function Introuvable() {
  return (
    <Page titre="Page introuvable">
      <p>
        <Link to="/">Retour à l’accueil</Link>
      </p>
    </Page>
  );
}
