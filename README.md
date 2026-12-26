# Site de la troupe

Une page pour préparer la pièce : distribution, scènes, simulateur de répétition, calendrier, accessoires, décors et conduite. Le site est statique ; les données sont dans Firebase.

**Ce dépôt est public.** N'y mettez ni sauvegarde, ni texte de la pièce, ni mot de passe. Les noms et la conduite restent dans Firebase.

## Mettre en ligne

1. Dans Firebase, créez une base Firestore en mode production et un utilisateur commun (Authentication, e-mail et mot de passe).
2. Dans `firestore.rules`, vérifiez que l'UID est bien le « User UID » de cet utilisateur, puis collez le fichier dans Firestore, onglet « Rules », et publiez.
3. Dans `js/config.js`, collez `firebaseConfig`, le nom de la base et l'e-mail de l'utilisateur commun. Ces valeurs ne sont pas secrètes, le mot de passe l'est.
4. Dans GitHub, « Settings », « Pages » : déployez la branche `main`, dossier racine.
5. Dans Firebase, Authentication, « Settings », « Authorized domains » : ajoutez `<compte>.github.io`.
6. Ouvrez le site et connectez-vous. Si la base est vide, le site propose d'importer une sauvegarde.

Tant que `firebase` vaut `null`, le site en ligne reste fermé. En local, il passe en mode essai : les données restent dans le navigateur.

## Ce qui est protégé

L'adresse et le code sont publics. Les données ne sont envoyées par Firebase qu'après le mot de passe de la troupe, qui n'est écrit nulle part dans le code. Chaque appareil retient la connexion : on ne tape le mot de passe qu'une fois, sauf si le navigateur efface ses données ou après « Se déconnecter ».

## Changer le mot de passe

Dans Firebase, Authentication, « Users ». Si vous recréez l'utilisateur, son UID change : mettez à jour les règles.

## Développer

`npm test` vérifie les règles du site. `python3 -m http.server` l'ouvre en local. `npm run firebase` reconstruit `js/firebase.js` après une mise à jour de la bibliothèque.
