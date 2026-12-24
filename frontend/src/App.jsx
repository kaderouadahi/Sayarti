import { Route, Routes, useLocation } from 'react-router';
import Cadre from './composants/Cadre.jsx';
import GardeErreur from './composants/GardeErreur.jsx';
import Protection from './composants/Protection.jsx';
import { FournisseurErreurs } from './erreurs.jsx';
import { ROUTES } from './routes.jsx';
import { FournisseurSession } from './session.jsx';

export default function App() {
  const { pathname } = useLocation();
  return (
    <FournisseurSession>
      <FournisseurErreurs>
        <Cadre>
          <GardeErreur key={pathname}>
            <Routes>
              {ROUTES.map((route) => (
                <Route key={route.chemin} path={route.chemin} element={<Protection route={route} />} />
              ))}
            </Routes>
          </GardeErreur>
        </Cadre>
      </FournisseurErreurs>
    </FournisseurSession>
  );
}
