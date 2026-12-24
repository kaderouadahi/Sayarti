import { Navigate, useLocation } from 'react-router';
import AccesRefuse from '../pages/AccesRefuse.jsx';
import CompteEnAttente from '../pages/CompteEnAttente.jsx';
import { useSession } from '../session.jsx';

export default function Protection({ route: { page: Page, roles, valide } }) {
  const { user } = useSession();
  const emplacement = useLocation();
  if (roles) {
    if (!user) return <Navigate to="/connexion" state={{ de: emplacement }} replace />;
    if (!roles.includes(user.role)) return <AccesRefuse />;
    if (valide && user.statut === 'non_valide') return <CompteEnAttente />;
  }
  return <Page />;
}
