# Sayarti — P4 : suivi, documents et litiges

Archive différentielle préparée à partir de `Sayarti-main.zip` et du code P3 dans
`sayarti_p3.zip`. À superposer à la racine de la branche `p4/suivi-dossiers`
qui contient déjà le travail de P3. Ne pas l'utiliser comme un projet autonome.
Aucun secret, node_modules, dossier .git, configuration Docker ni changement dans
Users, Catalogue, Paiement ou Notifications n'est fourni.

## Fonctionnalités

- Suivi des sept statuts, transitions P3 et P4 centralisées dans `utils/statuts.js`.
- Historique, autorisation du transitaire choisi, clôture exceptionnelle admin.
- Détail du dossier, liste personnelle et filtre administrateur.
- Pièces justificatives dans le volume existant `/data/documents` (PDF, PNG,
  JPEG, max. 10 Mio, vérification des premiers octets, nom de stockage aléatoire,
  téléchargement protégé). Les valeurs MIME sont indicatives, pas une analyse antivirus.
- Coordonnées lues à jour via Users ; avertissement dans le détail si ce service est indisponible.
- Litige avant expédition, gel, réponse unique, rejet, remplacement du
  transitaire et annulation ; notification des participants et de l'admin.
- Appels REST réels au Paiement, Catalogue, Users et Notifications.
- Les pages React utilisées par P4 sont Dossiers, Dossier et AdminDossiers. Le
  dossier détail contient un emplacement pour les futures actions P3.

## Installation (PowerShell, à la racine du projet existant)

1. `git switch p4/suivi-dossiers` puis `git status` (vérifier qu'il n'y a
   pas de modifications locales à préserver).
2. Décompresser le ZIP **directement à la racine de Sayarti**, en fusionnant les
   dossiers et acceptant le remplacement des fichiers P4/partagés inclus.
   Comparer les changements avec `git diff` si une autre personne les a édités
   depuis les ZIP d'origine.
3. `docker compose up -d --build dossiers frontend`
4. `docker compose ps` puis `docker compose logs --tail=30 dossiers frontend`.
5. Frontend : http://localhost:5173 ; passerelle : http://localhost:8080.

Aucun changement de .env, aucun npm install supplémentaire et aucune migration
des données ne sont requis. Les nouveaux champs MongoDB sont optionnels.

## Tests automatisés isolés

Dans PowerShell, lorsque les conteneurs sont en cours d'exécution :

```powershell
docker compose exec dossiers mkdir -p /app/test
docker compose cp services/dossiers/test/p4.test.js dossiers:/app/test/p4.test.js
docker compose exec dossiers node --test test/p4.test.js
docker compose exec frontend mkdir -p /app/test
docker compose cp frontend/test/. frontend:/app/test
docker compose exec frontend npm test
```

Les tests backend utilisent le vrai Express, les modèles Mongoose, une base
simulée en mémoire et des serveurs HTTP simulés. Ils ne changent pas MongoDB de
développement et n'appellent pas les autres conteneurs.
Résultat obtenu lors de la préparation : 9 scénarios backend réussis, 105 tests
React réussis (98 existants + 7 P4), compilation Vite réussie. Les tests Docker,
Postman et MongoDB réel restent à effectuer sur le PC.

## API (via la passerelle, Bearer JWT)

| Méthode | Route | Rôle / corps |
|---|---|---|
| GET | /dossiers/:id | participants ou admin |
| GET | /dossiers?statut=litige | admin (filtre facultatif) |
| PATCH | /dossiers/:id/status | transitaire choisi ou admin ; JSON `{"statut":"expedie"}` |
| GET | /dossiers/:id/documents | participants ou admin |
| POST | /dossiers/:id/documents | participant ; multipart/form-data, champ `file` |
| GET | /dossiers/:id/documents/:docId | participants ou admin, téléchargement |
| POST | /dossiers/:id/disputes | participant ; `motif, partieVisee, description, piecesJointes` |
| PATCH | /dossiers/:id/disputes/reply | partie visée ; `{"reponse":"..."}` |
| PATCH | /dossiers/:id/disputes/resolve | admin ; `{"decision":"rejet","justification":"..."}` |

Le détail renvoie `contacts` (tableau), et `erreurCoordonnees` si Users ne répond pas.
Les statuts et décisions utilisent les chaînes du modèle commun, pas les libellés affichés.
`partieVisee` est omis si le motif est `aucun_devis_exploitable`.

## Tests Postman et intégration

Importer `postman/P4.postman_collection.json`. Renseigner les variables
`tokenAcheteur`, `tokenVendeur`, `tokenTransitaire`, `tokenAdmin`, `tokenExterne`
avec de vrais JWT de comptes de test (professionnels validés). Les identifiants
`dossierId`, `dossierAnnulationId`, `dossierRemplacementId` désignent des
dossiers de test différents et appartenant aux comptes correspondants. Créer des
dossiers via les routes P3 (avec P5 fonctionnel), puis sélectionner un devis.
Pour l'ouverture sans expédition, un dossier à `transitaire_choisi` est le point
de départ. Choisir manuellement un PDF à la requête multipart ; la collection
enregistre le docId automatiquement. La section 07 exige un dossier distinct.
Ne pas exécuter toutes les sections en bloc sur un même dossier : elles
modifient les statuts. Ne jamais utiliser des dossiers réels.

Ordre recommandé :
1. Tests automatisés P4 isolés, puis test P3 dans sa branche.
2. Tests Postman P4 avec les dossiers P3 créés et les vrais services disponibles.
3. Branche `integration/dossiers` : tests bout en bout P3 + P4, et scénarios
   transversaux avec les autres services avant la pull request vers main.

## Décisions et points à valider en groupe

- Le dépôt initial contenait les services Paiement et Notifications sans leurs
  routes métier. P4 ne simule pas leurs succès en production ; la route
  d'expédition et l'annulation renvoient bien 503 si le paiement n'est pas confirmé.
  Les tests automatisés utilisent des simulations isolées pour vérifier ces scénarios.
- L'admin peut confirmer une clôture exceptionnelle après expédition ; il lui
  revient de vérifier que le transitaire ne répond plus (aucune preuve automatique
  n'est fournie dans le contrat).
- Restrictions d'upload choisies pour le projet : PDF/PNG/JPEG, 10 Mio.
- Le verrou des opérations est partagé entre les routes P3/P4 au sein de
  l'unique instance Dossiers prévue par Docker Compose ; le changement de
  statut est également atomique dans MongoDB. Pour plusieurs répliques, il
  faudra un verrou distribué. Les appels entre services ne sont pas une
  transaction distribuée : le journal de remboursement évite un double
  remboursement lorsque Catalogue échoue après un remboursement confirmé.
  Une coupure après l'effet distant mais avant sa confirmation nécessite
  des opérations idempotentes chez P5/P2 et/ou une réconciliation.
- Le code P3 transmis n'incluait pas ses écrans React ; ils restent sous sa
  responsabilité (réservation, confirmation et devis). Les modèles et API P3
  sont réutilisés. Les fichiers partagés `server.js`, `statuts.js`,
  `interne.js`, les routes P3, le modèle Dossier et `api.js` ont été adaptés
  pour intégrer P4 sans réécrire les contrôleurs P3.
- À vérifier en intégration P3/P2 : la réponse du Catalogue à reserve est un
  véhicule à plat dans le ZIP main, tandis que P3 lit `reservation.vehicule`
  pour le résumé. Signaler au binôme/P2 si le résumé manque. La route Catalogue
  release utilise findByIdAndUpdate avec un filtre objet : faire confirmer
  son comportement par P2. Ces fichiers hors périmètre n'ont pas été modifiés.

## Commit proposé (aucun commit ou push effectué ici)

```powershell
git status
git add services/dossiers/src services/dossiers/test frontend/src frontend/test/p4.test.jsx postman/P4.postman_collection.json README_P4.md
git diff --cached --stat
git commit -m "Ajoute le suivi, les documents et les litiges des dossiers"
git push -u origin p4/suivi-dossiers
```

Vérifier l'absence de .env et node_modules dans les changements prévus.
