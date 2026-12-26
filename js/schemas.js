// Champs de chaque formulaire. « si » n'affiche un champ que dans certains cas.
const noir = (d) => d.type === 'noir';
const transition = (d) => d.type === 'noir' || d.type === 'enchainement';
const ligne = (d) => !transition(d);
const JOURS = [['', 'Pas de cours régulier'], ['1', 'Lundi'], ['2', 'Mardi'], ['3', 'Mercredi'], ['4', 'Jeudi'], ['5', 'Vendredi'], ['6', 'Samedi'], ['0', 'Dimanche']];

export const COTES = [['', 'À préciser'], ['cour', 'Cour'], ['jardin', 'Jardin'], ['fond', 'Fond'], ['salle', 'Salle'], ['plateau', 'Plateau']];
export const TYPES = [['entree', 'Entrée'], ['sortie', 'Sortie'], ['action', 'Action'], ['musique', 'Musique'], ['noir', 'Noir vers la scène suivante'], ['enchainement', 'Enchaînement sans noir']];
export const ETATS = [['trouver', 'À trouver'], ['fabriquer', 'À fabriquer'], ['pret', 'Prêt']];
export const PLACES = [['', 'À préciser'], ['cour', 'Cour'], ['jardin', 'Jardin'], ['plateau', 'Plateau'], ['comedien', 'Sur le comédien']];
export const POSITIONS = [['', 'À préciser'], ['centre', 'Centre'], ['cour', 'Cour'], ['jardin', 'Jardin'], ['fond', 'Fond']];
export const libelle = (liste, v) => liste.find(([cle]) => cle === (v ?? ''))?.[1] ?? '';

const verifier = { nom: 'aVerifier', titre: 'À vérifier', type: 'case' };

export const SCHEMAS = {
  piece: {
    titre: 'La pièce', champs: [
      { nom: 'titre', titre: 'Titre', type: 'texte', requis: true },
      { nom: 'auteur', titre: 'Auteur', type: 'texte' },
      { nom: 'traduction', titre: 'Traduction', type: 'texte' },
      { nom: 'resume', titre: 'Résumé', type: 'long' },
      { nom: 'duree', titre: 'Durée', type: 'texte', aide: 'Par exemple : 1 h 40' },
      { nom: 'lieu', titre: 'Lieu des représentations', type: 'texte' },
      { nom: 'jourCours', titre: 'Jour du cours', type: 'choix', options: JOURS },
      { nom: 'heureCours', titre: 'Horaire du cours', type: 'texte' },
      { nom: 'lieuCours', titre: 'Lieu du cours', type: 'texte' },
      { nom: 'zone', titre: 'Vacances scolaires sans cours', type: 'choix', options: [['', 'Ne pas en tenir compte'], ['A', 'Zone A'], ['B', 'Zone B'], ['C', 'Zone C'], ['corse', 'Corse']], aide: 'Un cours ajouté à la main pendant les vacances reste affiché' },
      { nom: 'debutSaison', titre: 'Premier cours de la saison', type: 'date' },
      { nom: 'finSaison', titre: 'Dernier cours de la saison', type: 'date' },
    ],
  },
  comediens: {
    titre: 'Comédien', champs: [
      { nom: 'nom', titre: 'Prénom', type: 'texte', requis: true },
      { nom: 'personnages', titre: 'Personnages', type: 'liste', aide: 'Un personnage par ligne' },
    ],
  },
  scenes: {
    titre: 'Scène', champs: [
      { nom: 'nom', titre: 'Nom', type: 'texte', requis: true, aide: 'Par exemple : Scène 3' },
      { nom: 'court', titre: 'Numéro court', type: 'texte', requis: true, max: 4, aide: 'Pour l’en-tête du tableau' },
      { nom: 'titre', titre: 'Titre', type: 'texte' },
      { nom: 'resume', titre: 'Résumé', type: 'long' },
      { nom: 'page', titre: 'Page du texte', type: 'nombre' },
      { nom: 'duree', titre: 'Durée en minutes', type: 'nombre' },
      { nom: 'parlent', titre: 'Comédiens qui parlent', type: 'comediens' },
      { nom: 'muets', titre: 'Présents sans parler', type: 'comediens' },
      { nom: 'groupe', titre: 'Groupe qui peut jouer incomplet', type: 'comediens', aide: 'Par exemple le chœur' },
      { nom: 'groupeMin', titre: 'Minimum de présents dans ce groupe', type: 'nombre', aide: 'Vide : tout le groupe est nécessaire' },
      { nom: 'note', titre: 'Question ou remarque', type: 'long' },
      verifier,
    ],
  },
  cours: {
    titre: 'Cours', champs: [
      { nom: 'etat', titre: 'Ce jour-là', type: 'choix', options: [['cours', 'Il y a cours'], ['sans', 'Pas de cours'], ['representation', 'Représentation']] },
      { nom: 'heure', titre: 'Horaire', type: 'texte', si: (d) => d.etat !== 'sans' },
      { nom: 'lieu', titre: 'Lieu', type: 'texte', si: (d) => d.etat !== 'sans' },
      { nom: 'presents', titre: 'Présents', type: 'comediens', si: (d) => d.etat === 'cours' },
      { nom: 'scenes', titre: 'Scènes', type: 'scenes', aide: 'Prévues, puis réellement répétées', si: (d) => d.etat === 'cours' },
      { nom: 'notes', titre: 'Notes', type: 'long' },
    ],
  },
  accessoires: {
    titre: 'Accessoire', champs: [
      { nom: 'nom', titre: 'Accessoire', type: 'texte', requis: true },
      { nom: 'scenes', titre: 'Scènes', type: 'scenes' },
      { nom: 'qui', titre: 'Utilisé par', type: 'comediens' },
      { nom: 'place', titre: 'Place au début de la scène', type: 'choix', options: PLACES },
      { nom: 'etat', titre: 'État', type: 'choix', options: ETATS },
      { nom: 'notes', titre: 'Notes', type: 'long' },
      verifier,
    ],
  },
  decors: {
    titre: 'Élément de décor', champs: [
      { nom: 'nom', titre: 'Élément', type: 'texte', requis: true },
      { nom: 'scenes', titre: 'Scènes', type: 'scenes' },
      { nom: 'position', titre: 'Position', type: 'choix', options: POSITIONS },
      { nom: 'notes', titre: 'Notes', type: 'long' },
      verifier,
    ],
  },
  conduite: {
    titre: 'Ligne de conduite', champs: [
      { nom: 'scene', titre: 'Scène', type: 'scene', requis: true },
      { nom: 'type', titre: 'Type', type: 'choix', options: TYPES },
      { nom: 'repere', titre: 'Repère', type: 'texte', aide: 'La réplique ou le geste qui déclenche' },
      { nom: 'action', titre: 'Ce qui se passe', type: 'texte', si: ligne },
      { nom: 'qui', titre: 'Qui', type: 'comediens', si: ligne },
      { nom: 'cote', titre: 'Côté', type: 'choix', options: COTES, si: ligne },
      { nom: 'duree', titre: 'Durée en secondes', type: 'nombre', si: noir },
      { nom: 'sortent', titre: 'Ce qui sort', type: 'liste', aide: 'Un élément par ligne : quoi, par qui, de quel côté', si: transition },
      { nom: 'entrent', titre: 'Ce qui entre', type: 'liste', aide: 'Un élément par ligne : quoi, par qui, de quel côté', si: transition },
      { nom: 'place', titre: 'Qui sort, qui se met en place', type: 'liste', aide: 'Une personne par ligne', si: transition },
      { nom: 'musique', titre: 'Musique', type: 'texte', si: transition },
      { nom: 'repereFin', titre: 'Repère de fin', type: 'texte', si: noir },
      verifier,
    ],
  },
};
