// Règles du site, sans affichage ni base de données, pour pouvoir les tester.

export const COLLECTIONS = ['piece', 'comediens', 'scenes', 'cours', 'accessoires', 'decors', 'conduite'];

export const parOrdre = (a, b) => (a.ordre ?? 0) - (b.ordre ?? 0) || String(a.id).localeCompare(String(b.id));

/** Comédiens nécessaires à une scène, avec ou sans les présences muettes. */
export function necessaires(scene, avecMuets = true) {
  return [...new Set([...(scene.parlent ?? []), ...(avecMuets ? scene.muets ?? [] : [])])];
}

/**
 * Absents qui empêchent de jouer la scène. Les membres du groupe (le chœur)
 * peuvent manquer tant que le nombre minimum du groupe est atteint.
 */
export function absents(scene, presents, avecMuets = true) {
  const la = new Set(presents);
  const manquants = necessaires(scene, avecMuets).filter((id) => !la.has(id));
  const groupe = scene.groupe ?? [];
  const minimum = scene.groupeMin || groupe.length;
  const presentsDuGroupe = groupe.filter((id) => la.has(id)).length;
  if (groupe.length && presentsDuGroupe >= minimum) return manquants.filter((id) => !groupe.includes(id));
  return manquants;
}

/** Range les scènes en trois groupes selon les présents. */
export function classer(scenes, presents, avecMuets = true) {
  const r = { jouables: [], presque: [], impossibles: [] };
  for (const scene of [...scenes].sort(parOrdre)) {
    const manque = absents(scene, presents, avecMuets);
    // Une scène sans distribution connue ne peut pas être annoncée jouable.
    const vide = necessaires(scene, avecMuets).length === 0;
    const cle = vide || manque.length > 1 ? 'impossibles' : manque.length === 1 ? 'presque' : 'jouables';
    r[cle].push({ scene, manque, vide });
  }
  return r;
}

// Les dates sont des textes AAAA-MM-JJ, calculés en UTC pour éviter
// les décalages d'heure d'été.
export const versDate = (iso) => new Date(`${iso}T12:00:00Z`);
export const versIso = (date) => date.toISOString().slice(0, 10);
export function aujourdhui(maintenant = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${maintenant.getFullYear()}-${p(maintenant.getMonth() + 1)}-${p(maintenant.getDate())}`;
}
export function ajouterJours(iso, n) {
  const d = versDate(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return versIso(d);
}
export const formater = (iso, options = { weekday: 'long', day: 'numeric', month: 'long' }) =>
  new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', ...options }).format(versDate(iso)).replace(/\b1 (?=[a-zéû]{3,})/, '1er ');

// Vacances scolaires officielles : du premier jour au dernier jour inclus
// (la veille de la reprise). Source : service-public.gouv.fr, fiche A18563.
// À compléter chaque année.
const TOUTES = ['A', 'B', 'C', 'corse'];
const VACANCES = [
  ['Vacances de la Toussaint', '2026-10-17', '2026-11-01', TOUTES],
  ['Vacances de Noël', '2026-12-19', '2027-01-03', TOUTES],
  ['Vacances d’hiver', '2027-02-13', '2027-02-28', ['A', 'corse']],
  ['Vacances d’hiver', '2027-02-20', '2027-03-07', ['B']],
  ['Vacances d’hiver', '2027-02-06', '2027-02-21', ['C']],
  ['Vacances de printemps', '2027-04-10', '2027-04-25', ['A', 'corse']],
  ['Vacances de printemps', '2027-04-17', '2027-05-02', ['B']],
  ['Vacances de printemps', '2027-04-03', '2027-04-18', ['C']],
  ['Vacances d’été', '2027-07-03', '2027-08-31', TOUTES],
];
/** Nom des vacances ce jour-là, ou une chaîne vide. */
export const vacancesDuJour = (iso, piece = {}) =>
  VACANCES.find(([, debut, fin, zones]) => zones.includes(piece.zone) && iso >= debut && iso <= fin)?.[0] ?? '';

/**
 * Fiche d'un jour : celle enregistrée, sinon le cours hebdomadaire prévu,
 * sinon null (jour ordinaire).
 */
export function coursDuJour(iso, cours, piece = {}) {
  const fiche = cours.find((c) => c.id === iso);
  if (fiche) return fiche;
  const { jourCours, debutSaison, finSaison } = piece;
  if (jourCours === undefined || jourCours === null || jourCours === '') return null;
  if (versDate(iso).getUTCDay() !== Number(jourCours)) return null;
  if ((debutSaison && iso < debutSaison) || (finSaison && iso > finSaison)) return null;
  if (vacancesDuJour(iso, piece)) return null;
  return { id: iso, etat: 'cours', heure: piece.heureCours ?? '', lieu: piece.lieuCours ?? '', presents: [], scenes: [], notes: '', automatique: true };
}

/** « sans », « representation », « passe » ou « prevu ». Le jour même compte comme prévu. */
const estCours = (fiche) => fiche.etat !== 'sans' && fiche.etat !== 'representation';
export function etatDuCours(fiche, auj) {
  if (!estCours(fiche)) return fiche.etat;
  return fiche.id < auj ? 'passe' : 'prevu';
}

export function prochainsCours(cours, piece, auj, nombre = 8) {
  const r = [];
  for (let i = 0, jour = auj; i < 400 && r.length < nombre; i++, jour = ajouterJours(jour, 1)) {
    const fiche = coursDuJour(jour, cours, piece);
    if (fiche && estCours(fiche)) r.push(fiche);
  }
  return r;
}

export const historique = (cours, auj) =>
  cours.filter((c) => estCours(c) && c.id < auj).sort((a, b) => b.id.localeCompare(a.id));

export const representations = (cours) =>
  cours.filter((c) => c.etat === 'representation').sort((a, b) => a.id.localeCompare(b.id));

/** Pour chaque scène : nombre de répétitions passées et date de la dernière. */
export function repetitions(cours, auj) {
  const r = {};
  for (const c of historique(cours, auj)) {
    for (const s of c.scenes ?? []) {
      r[s] ??= { nombre: 0, derniere: c.id };
      r[s].nombre++;
    }
  }
  return r;
}

/** Semaines (du lundi au dimanche) d'un mois ; null hors du mois. */
export function grilleDuMois(annee, mois) {
  const premier = new Date(Date.UTC(annee, mois - 1, 1, 12));
  const nb = new Date(Date.UTC(annee, mois, 0, 12)).getUTCDate();
  const cases = Array((premier.getUTCDay() + 6) % 7).fill(null);
  for (let j = 1; j <= nb; j++) cases.push(versIso(new Date(Date.UTC(annee, mois - 1, j, 12))));
  while (cases.length % 7) cases.push(null);
  return Array.from({ length: cases.length / 7 }, (_, i) => cases.slice(i * 7, i * 7 + 7));
}

export const TRANSITIONS = ['noir', 'enchainement'];

/** Conduite dans l'ordre du spectacle : pour chaque scène, ses lignes puis sa transition. */
export function conduiteParScene(scenes, lignes) {
  return [...scenes].sort(parOrdre).map((scene) => {
    const siennes = lignes.filter((l) => l.scene === scene.id).sort(parOrdre);
    return {
      scene,
      lignes: siennes.filter((l) => !TRANSITIONS.includes(l.type)),
      transitions: siennes.filter((l) => TRANSITIONS.includes(l.type)),
    };
  });
}

/**
 * Incohérences d'entrées et de sorties. Après un noir, chacun a pu se placer
 * ou sortir sans que ce soit une ligne : sa position redevient inconnue.
 */
export function incoherences(scenes, lignes) {
  const r = [];
  const etat = new Map(); // id -> { enScene: true | false | undefined, cote, rang }
  let rang = 0;
  const voir = (id) => etat.get(id) ?? { enScene: etat.has('*') ? undefined : false };
  for (const bloc of conduiteParScene(scenes, lignes)) {
    for (const l of bloc.lignes) {
      rang++;
      for (const id of l.qui ?? []) {
        const e = voir(id);
        if (l.type === 'sortie') {
          if (e.enScene === false) r.push({ ligne: l.id, comedien: id, probleme: 'sort sans être entré' });
          etat.set(id, { enScene: false, cote: l.cote, rang });
        } else if (l.type === 'entree') {
          if (e.enScene === true) r.push({ ligne: l.id, comedien: id, probleme: 'entre alors qu’il est déjà en scène' });
          const opposes = [e.cote, l.cote].sort().join() === 'cour,jardin';
          if (opposes && rang - e.rang <= 2) {
            r.push({ ligne: l.id, comedien: id, probleme: `vient de sortir à ${e.cote} et rentre à ${l.cote}` });
          }
          etat.set(id, { enScene: true, cote: l.cote, rang });
        } else if (!e.enScene) {
          // Qui agit est en scène, même si son entrée n'est pas notée.
          etat.set(id, { enScene: true, rang });
        }
      }
    }
    if (bloc.transitions.some((t) => t.type === 'noir')) {
      etat.clear();
      etat.set('*', {});
    }
  }
  return r;
}

/** Numéros affichés de la conduite, recalculés à chaque changement. */
export function numeroter(scenes, lignes) {
  const r = {};
  let n = 0;
  for (const b of conduiteParScene(scenes, lignes)) for (const l of [...b.lignes, ...b.transitions]) r[l.id] = ++n;
  return r;
}

/** Texte CSV pour Excel français : point-virgule, et pas de formule exécutable. */
export function csv(entetes, lignes) {
  const cellule = (v) => {
    let t = String(v ?? '');
    if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`;
    return /[";\n\r]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t;
  };
  return '\uFEFF' + [entetes, ...lignes].map((l) => l.map(cellule).join(';')).join('\r\n');
}

/** Vérifie une sauvegarde avant de l'importer. Lève une erreur lisible. */
export function lireSauvegarde(texte) {
  let brut;
  try {
    brut = JSON.parse(texte);
  } catch {
    throw new Error('Ce fichier n’est pas une sauvegarde du site.');
  }
  if (brut?.format !== 'bonitamari-1' || typeof brut.donnees !== 'object' || !brut.donnees) {
    throw new Error('Ce fichier n’est pas une sauvegarde du site.');
  }
  const r = {};
  for (const col of COLLECTIONS) {
    const liste = brut.donnees[col] ?? [];
    if (!Array.isArray(liste) || liste.some((d) => !d || typeof d.id !== 'string' || !/^[\w-]{1,60}$/.test(d.id))) {
      throw new Error(`La partie « ${col} » de la sauvegarde est abîmée.`);
    }
    r[col] = liste;
  }
  return r;
}
