# Sayarti

**سيارتي · « ma voiture »**

Place de marché d'importation de véhicules vers l'Algérie. Des vendeurs à l'étranger publient des véhicules, des acheteurs en Algérie les réservent, et des transitaires proposent un devis pour l'acheminement. L'acheteur suit ensuite son dossier étape par étape, jusqu'à la remise des clés.

Projet Web avancé et microservices · ING4 Software Engineering · USTHB 2026-2027.

Le document de conception complet se trouve dans [`docs/`](docs/).

---

## Stack technique

| Élément | Choix |
|---|---|
| Front | React |
| Back | Node.js avec Express |
| Base de données | MongoDB : un seul conteneur, une base par service |
| Passerelle d'API | Express |
| Authentification | JWT et bcrypt |
| Conteneurs | Docker et Docker Compose |
| Tests | Postman |

---

## Guide de l'arborescence

```
Sayarti/
├── README.md                  ← ce fichier
├── .env.example               ← modèle des variables d'environnement (à copier en .env)
├── .gitignore                 ← fichiers que Git ignore (node_modules, .env…)
├── .gitattributes             ← force les fins de ligne Linux (évite les plantages Docker sous Windows)
├── docker-compose.yml         ← lance tout le projet en une commande
│
├── docs/                      ← documentation du projet
│   └── Sayarti - Document de conception.pdf
│
├── gateway/                   ← P6 · passerelle d'API : point d'entrée unique, vérifie le jeton,
│                                bloque les routes /internal/
│
├── services/                  ← les 5 microservices, chacun indépendant avec sa propre base
│   ├── users/                 ← P1 · comptes, rôles, connexion, validation des comptes, coordonnées
│   ├── catalogue/             ← P2 · annonces de véhicules, filtres, réservation atomique
│   ├── dossiers/              ← P3 et P4 · réservation, devis, suivi en 7 statuts, documents, litiges
│   ├── payments/              ← P5 · séquestre simulé (bloqué, libéré, remboursé)
│   └── notifications/         ← P5 · notifications dans l'application
│
├── frontend/                  ← application React : squelette par P6, écrans par chacun
│
└── postman/                   ← P6 · collection de tests Postman
```

**Règles à retenir :**
- chaque service est seul propriétaire de ses données : un service ne lit jamais la base d'un autre, il passe par ses routes ;
- les routes appelées uniquement entre services commencent par `/internal/` et ne sont pas accessibles depuis l'extérieur ;
- le front ne parle qu'à la passerelle, jamais directement aux services.

---

## Lancer le projet

**Prérequis :** Git, et Docker Desktop (avec WSL2 sous Windows).

```bash
git clone https://github.com/kaderouadahi/Sayarti.git
cd Sayarti
cp .env.example .env        # puis remplir les vraies valeurs dans .env
docker compose up --build
```

Sous PowerShell, remplacer `cp` par `Copy-Item .env.example .env`.

La commande complète échoue encore : `services/dossiers` n'a pas de Dockerfile, et `services/catalogue` n'a ni `package-lock.json` ni `src/server.js`. La commande qui marche aujourd'hui (un `.env` rempli est nécessaire) :

```bash
docker compose up --build mongo gateway users payments notifications frontend
```

`catalogue` et `dossiers` s'ajouteront à cette liste quand ils seront prêts.

Si le port 8080 est déjà pris (par Steam, par exemple), changer `GATEWAY_PORT` dans `.env`.

Pour arrêter : `docker compose down`. Attention, l'option `-v` efface toutes les données.

---

## Travailler sur le front

Lancer les services avec Docker, sans `frontend` (sinon le port 5173 est déjà pris) :

```bash
docker compose up --build mongo gateway users payments notifications
```

Puis, dans un autre terminal (il faut Node 22.22 ou plus) :

```bash
cd frontend
npm install
npm run dev
```

Ouvrir http://localhost:5173, et non `127.0.0.1`, que la passerelle refuse. `npm test` lance les tests.

**Remplacer sa page :** chaque écran a son fichier dans `frontend/src/pages/`. Remplacer son contenu suffit. Les adresses et les droits d'accès sont dans `frontend/src/routes.jsx`.

**Appeler la passerelle :** toujours avec `api()`, qui ajoute le jeton, et afficher les erreurs avec `afficherErreur()` :

```jsx
import { api } from '../api.js';
import { useErreurs } from '../erreurs.jsx';

const { afficherErreur } = useErreurs();

try {
  const vehicules = await api('/vehicles');
  await api('/users/me', { methode: 'PUT', corps: formulaire });
} catch (erreur) {
  afficherErreur(erreur);
}
```

**Couleurs :** toujours `var(--bleu)`, `var(--perle)`… définies dans `frontend/src/theme.css`, jamais une couleur en dur. Les styles vont dans `frontend/src/styles.css`, et les classes `.bouton` et `.champ` sont prêtes à l'emploi.

---

## Règles Git du groupe

1. **La branche `main` est protégée :** personne ne pousse directement dessus.
2. **Une branche par fonctionnalité,** nommée `p<numéro>/<sujet>`, par exemple `p4/litiges` ou `p2/catalogue-filtres`.
3. **Chaque modification passe par une pull request,** relue par au moins une autre personne avant d'être fusionnée.
4. **Le fichier `.env` n'est jamais publié :** seul `.env.example` va sur GitHub, avec des valeurs factices.
5. **Des messages de commit clairs,** qui disent ce qui change : `Ajoute la route de réponse à un litige`.
