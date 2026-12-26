// Réglages de la base Firebase. Tant que « firebase » vaut null, le site
// fonctionne en mode essai : les données restent dans le navigateur.
// Ces valeurs ne sont pas secrètes : ce sont les règles (firestore.rules)
// et le mot de passe de la troupe qui protègent les données.
export const config = {
  firebase: null,
  // Adresse de l'utilisateur commun créé dans Firebase Authentication.
  compteTroupe: '',
};
