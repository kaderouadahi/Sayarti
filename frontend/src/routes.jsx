import Accueil from './pages/Accueil.jsx';
import AdminComptes from './pages/AdminComptes.jsx';
import AdminDossiers from './pages/AdminDossiers.jsx';
import Annonces from './pages/Annonces.jsx';
import Catalogue from './pages/Catalogue.jsx';
import Connexion from './pages/Connexion.jsx';
import Demandes from './pages/Demandes.jsx';
import Dossier from './pages/Dossier.jsx';
import Dossiers from './pages/Dossiers.jsx';
import Inscription from './pages/Inscription.jsx';
import Introuvable from './pages/Introuvable.jsx';
import Notifications from './pages/Notifications.jsx';
import Paiements from './pages/Paiements.jsx';
import Profil from './pages/Profil.jsx';
import Vehicule from './pages/Vehicule.jsx';

const CONNECTE = ['acheteur', 'vendeur', 'transitaire', 'admin'];

// Sans « roles », la page est publique. « valide » exige un compte validé par l'admin.
export const ROUTES = [
  { chemin: '/', page: Accueil },
  { chemin: '/connexion', page: Connexion },
  { chemin: '/inscription', page: Inscription },
  { chemin: '/profil', page: Profil, roles: CONNECTE },
  { chemin: '/admin/comptes', page: AdminComptes, roles: ['admin'] },
  { chemin: '/catalogue', page: Catalogue },
  { chemin: '/vehicules/:id', page: Vehicule },
  { chemin: '/vendeur/annonces', page: Annonces, roles: ['vendeur'] },
  { chemin: '/transitaire/demandes', page: Demandes, roles: ['transitaire'], valide: true },
  { chemin: '/dossiers', page: Dossiers, roles: CONNECTE },
  { chemin: '/dossiers/:id', page: Dossier, roles: CONNECTE },
  { chemin: '/admin/dossiers', page: AdminDossiers, roles: ['admin'] },
  { chemin: '/paiements', page: Paiements, roles: CONNECTE },
  { chemin: '/notifications', page: Notifications, roles: CONNECTE },
  { chemin: '*', page: Introuvable },
];
