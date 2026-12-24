import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { useErreurs } from '../erreurs.jsx';
import { useSession } from '../session.jsx';
import Logo from './Logo.jsx';
import { useSortir } from './useSortir.js';

const PAR_ROLE = {
  acheteur: [['/dossiers', 'Mon dossier'], ['/paiements', 'Paiements']],
  vendeur: [['/vendeur/annonces', 'Mes annonces'], ['/dossiers', 'Mes dossiers'], ['/paiements', 'Paiements']],
  transitaire: [['/transitaire/demandes', 'Demandes de devis'], ['/dossiers', 'Mes dossiers']],
  admin: [['/admin/comptes', 'Comptes'], ['/admin/dossiers', 'Dossiers']],
};

export default function Cadre({ children }) {
  const { user } = useSession();
  const { message, fermerErreur } = useErreurs();
  const sortir = useSortir();
  const { key } = useLocation();
  const [ouvert, setOuvert] = useState(false);
  useEffect(() => setOuvert(false), [key]);

  const liens = [
    ['/', 'Accueil'],
    ['/catalogue', 'Catalogue'],
    ...(user
      ? [...(PAR_ROLE[user.role] ?? []), ['/notifications', 'Notifications'], ['/profil', 'Profil']]
      : [['/inscription', 'Créer un compte'], ['/connexion', 'Connexion']]),
  ];
  const enAttente = user?.statut === 'non_valide' && ['vendeur', 'transitaire'].includes(user.role);

  return (
    <>
      <header className="entete">
        <Link to="/" className="marque">
          <Logo titre="" />
          <span>Sayarti</span>
        </Link>
        <button
          type="button"
          className="bouton-menu"
          aria-expanded={ouvert}
          aria-controls="menu"
          onClick={() => setOuvert(!ouvert)}
        >
          Menu
        </button>
        <nav id="menu" className={ouvert ? 'menu ouvert' : 'menu'} aria-label="Menu principal">
          {liens.map(([vers, texte]) => (
            <NavLink key={vers} to={vers}>
              {texte}
            </NavLink>
          ))}
          {user && (
            <button type="button" onClick={() => sortir('/')}>
              Déconnexion
            </button>
          )}
        </nav>
      </header>
      {enAttente && (
        <p className="information" role="status">
          Votre compte attend la validation de l’admin.
        </p>
      )}
      {message && (
        <div className="bandeau-erreur" role="alert">
          <p>{message}</p>
          <button type="button" onClick={fermerErreur}>
            Fermer
          </button>
        </div>
      )}
      <main>{children}</main>
      <footer className="pied">Simulation pédagogique — aucune transaction réelle</footer>
    </>
  );
}
