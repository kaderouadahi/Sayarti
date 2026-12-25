# Instructions pour Claude · projet Sayarti

## Le projet

Sayarti (سيارتي, « ma voiture ») est une place de marché d'importation de véhicules vers l'Algérie. Des vendeurs à l'étranger publient des véhicules, des acheteurs en Algérie les réservent, des transitaires proposent un devis d'acheminement, et l'acheteur suit son dossier jusqu'à la remise des clés.

Projet académique : Projet Web avancé et microservices, ING4 Software Engineering, USTHB 2026-2027. Groupe de 6 étudiants (P1 à P6), soutenance à partir du 17 janvier 2027. L'application est fictive : le paiement est simulé et la réglementation est volontairement simplifiée.

**Source de vérité : `docs/Sayarti - Document de conception.pdf`.** En cas de doute sur une règle, une route ou un code HTTP, s'y référer. Les éléments marqués « Proposition » peuvent encore évoluer ; ceux marqués « Décidé » sont acquis.

## Comment m'aider

- Réponds en français. Le code (variables, fonctions) suit les conventions ci-dessous.
- Demande d'abord sur quelle partie (P1 à P6) travaille la personne, et reste dans son périmètre.
- Ne modifie jamais le code d'un autre service ou d'une autre partie sans le signaler clairement.
- Si une demande contredit le document de conception, signale-le avant d'écrire du code.
- Ne fais pas de commit à la place de l'étudiant : propose le message de commit.
- Ne mets jamais de vraie valeur secrète dans le code ou dans `.env.example`.

## Stack

- Back : Node.js avec Express, un projet par service.
- Base : MongoDB avec Mongoose. Un seul conteneur MongoDB, une base par service.
- Front : React. Il ne parle qu'à la passerelle.
- Passerelle d'API : Express.
- Authentification : un seul jeton JWT (durée `JWT_EXPIRES_IN`, 7 jours pour l'instant), mots de passe hachés avec bcrypt.
- Conteneurs : Docker et Docker Compose (obligatoires).
- Tests : collection Postman dans `postman/`.

## Architecture : règles à ne jamais enfreindre

1. **5 microservices, chacun propriétaire de ses données :** `users` (P1), `catalogue` (P2), `dossiers` (P3 et P4), `payments` et `notifications` (P5). Un service ne lit jamais la base d'un autre : il passe par ses routes.
2. **Les appels entre services passent par des routes `/internal/…`,** en REST/JSON synchrone. Chaque service vérifie lui-même la clé interne (`INTERNAL_KEY`) envoyée dans un en-tête HTTP. La passerelle bloque toutes les routes `/internal/` venant de l'extérieur.
3. **C'est toujours le service Dossiers qui appelle les autres services** (Catalogue, Paiement, Notifications, Utilisateurs pour les coordonnées).
4. **La passerelle vérifie le jeton,** puis transmet aux services l'identifiant, le nom, le rôle et le statut de l'utilisateur. Seuls le front et la passerelle ouvrent un port vers l'extérieur.
5. **Les coordonnées (e-mail, téléphone) ne sont jamais copiées :** Dossiers les lit à jour via `GET /internal/users/{id}/contact`. Seul le nom peut être copié, pour les listes.
6. **PUT** pour un formulaire complet (`/vehicles/{id}`, `/users/me`), **PATCH** pour un changement d'état.

## Règles métier clés

- Rôles : acheteur, vendeur, transitaire, admin. Les vendeurs et transitaires doivent être validés par l'admin.
- Publication d'un véhicule refusée (422) s'il a plus de 3 ans ou s'il est diesel.
- Réservation atomique (`findOneAndUpdate` sur un véhicule « disponible ») : une seule réservation réussit, l'autre reçoit 409.
- Un seul dossier actif par acheteur (index unique partiel sur les dossiers actifs).
- Statuts du dossier : Réservé → Vente confirmée → Transitaire choisi → Expédié → Au port → Dédouané → Remis, plus « Litige » et « Annulé ».
- **Les règles de changement de statut sont centralisées dans un seul module du service Dossiers, maintenu par P4.** Les autres parties l'appellent au lieu d'écrire leurs propres vérifications.
- Annulation libre seulement au statut « Réservé ». Ensuite, un participant peut ouvrir un litige jusqu'à l'expédition ; l'admin tranche par annulation, remplacement du transitaire ou rejet, avec une justification.
- Séquestre simulé : argent bloqué à la réservation, libéré au vendeur au statut « Expédié », remboursé en cas d'annulation. Toujours afficher « Simulation pédagogique — aucune transaction réelle ».

## Codes HTTP utilisés

200 succès · 201 création · 400 requête invalide · 401 non authentifié · 403 rôle insuffisant, compte non validé, ou route `/internal/` appelée depuis l'extérieur · 404 introuvable · 409 conflit (e-mail déjà utilisé, véhicule réservé, dossier actif existant, transition interdite, litige hors période…) · 422 règle métier non respectée · 500 erreur imprévue de la passerelle ou d'un service · 503 service appelé indisponible.

## Conventions

- Garder exactement les noms de routes du document de conception.
- Branches Git : `p<numéro>/<sujet>`, par exemple `p4/litiges`. Toute modification passe par une pull request relue par un autre membre.
- Messages de commit en français, à l'impératif présent : « Ajoute la route de réponse à un litige ».
- Variables d'environnement : toujours lues depuis `process.env`, et déclarées dans `.env.example` avec une valeur factice.
- Identité visuelle : les couleurs, la police et les formes sont dans `frontend/src/theme.css`, le logo dans `frontend/src/composants/Logo.jsx`. Les pages utilisent toujours `var(--…)`, jamais une couleur en dur.

## Contrats entre services (validés par le groupe le 21 décembre 2026)

**En-têtes transmis par la passerelle** (les seules valeurs possibles) :
- `X-User-Id` : identifiant de l'utilisateur.
- `X-User-Name` : nom, encodé avec `encodeURIComponent`. À lire avec `decodeURIComponent(req.headers['x-user-name'])`.
- `X-User-Role` : `acheteur`, `vendeur`, `transitaire` ou `admin`.
- `X-User-Status` : `valide` ou `non_valide`. Un acheteur et l'admin sont toujours `valide`.

Dans Express, les en-têtes se lisent en minuscules. La passerelle efface ces en-têtes s'ils viennent de l'extérieur.

**Clé interne :** en-tête `X-Internal-Key`, valeur `process.env.INTERNAL_KEY`. Le service appelé la vérifie lui-même : absente ou fausse, il répond 401.

**Erreurs :** le bon code HTTP et un JSON de forme fixe, avec une phrase propre à chaque erreur :
`res.status(409).json({ message: "Ce véhicule est déjà réservé." })`

**Jeton JWT (créé par P1, vérifié par la passerelle) :** signé en HS256 avec `JWT_SECRET`, il contient les champs `id`, `nom`, `role` et `statut` (noms à respecter exactement), avec les mêmes valeurs que les en-têtes ci-dessus. Les champs `iat` et `exp` s'y ajoutent automatiquement. Convention proposée par P6, annoncée au groupe le 21 décembre 2026.

**Documents déposés :** le service Dossiers les enregistre dans `/data/documents` (volume Docker `documents`). Convention proposée par P6, annoncée au groupe le 21 décembre 2026.
