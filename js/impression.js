// Documents à imprimer : A4, fond blanc, lisibles en noir et blanc.
import { html } from './html.js';
import * as L from './logique.js';
import { COTES, ETATS, PLACES, POSITIONS, TYPES, libelle } from './schemas.js';
import { nomsComediens, nomsScenes, periode, titreTransition } from './vues.js';

const table = (entetes, lignes, classe = '') => (lignes.length
  ? html`<table class="${classe}"><thead><tr>${entetes.map((e) => html`<th>${e}</th>`)}</tr></thead><tbody>${lignes.map((l) => html`<tr>${l.map((x) => html`<td>${x}</td>`)}</tr>`)}</tbody></table>`
  : html`<p>Rien pour le moment.</p>`);
const titre = (t) => html`<h2>${t}</h2>`;
const court = (iso) => L.formater(iso, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
const coteTexte = (v) => ({ cour: 'Cour →', jardin: '← Jardin' })[v] ?? libelle(COTES, v);

function piece(c) {
  const p = c.piece;
  const infos = [['Auteur', p.auteur], ['Traduction', p.traduction], ['Durée', p.duree], ['Représentations', periode(L.representations(c.donnees.cours))], ['Lieu', p.lieu]].filter(([, v]) => v);
  return html`${titre('La pièce')}<p>${p.resume}</p>${infos.map(([k, v]) => html`<p><strong>${k} :</strong> ${v}</p>`)}`;
}
const distribution = (c) => html`${titre('Distribution')}${table(['Comédien', 'Personnages', 'Scènes'], c.donnees.comediens.map((d) => [d.nom, (d.personnages ?? []).join(', '), c.donnees.scenes.filter((s) => L.necessaires(s).includes(d.id)).map((s) => s.court).join(', ')]))}`;
const scenes = (c) => html`${titre('Scènes')}${table(['Scène', 'Page', 'Comédiens', 'Présents sans parler', 'Durée'], c.donnees.scenes.map((s) => [[s.nom, s.titre].filter(Boolean).join(' : '), s.page, nomsComediens(c, s.parlent), nomsComediens(c, s.muets), s.duree && `${s.duree} min`]))}`;
const accessoires = (c) => html`${titre('Accessoires')}${c.donnees.scenes.map((s) => {
  const l = c.donnees.accessoires.filter((a) => a.scenes?.includes(s.id));
  return l.length > 0 && html`<div class="ensemble"><h3>${s.nom}</h3>${table(['', 'Accessoire', 'Qui', 'Place au début', 'État'], l.map((a) => ['☐', a.nom, nomsComediens(c, a.qui), libelle(PLACES, a.place), libelle(ETATS, a.etat)]), 'coches')}</div>`;
})}${(() => {
  const l = c.donnees.accessoires.filter((a) => !a.scenes?.length);
  return l.length > 0 && html`<div class="ensemble"><h3>Sans scène</h3>${table(['', 'Accessoire', 'Qui'], l.map((a) => ['☐', a.nom, nomsComediens(c, a.qui)]), 'coches')}</div>`;
})()}`;
const decors = (c) => html`${titre('Décors')}${table(['', 'Élément', 'Scènes', 'Position'], c.donnees.decors.map((d) => ['☐', d.nom, nomsScenes(c, d.scenes), libelle(POSITIONS, d.position)]), 'coches')}`;
function conduite(c) {
  const no = L.numeroter(c.donnees.scenes, c.donnees.conduite);
  return html`${titre('Conduite')}<p>Vu du public, jardin est à gauche et cour à droite.</p>${L.conduiteParScene(c.donnees.scenes, c.donnees.conduite).map(({ scene, lignes, transitions }) => html`
    <h3>${scene.nom}${scene.titre && ` : ${scene.titre}`}</h3>
    ${table(['N°', 'Repère', 'Action', 'Qui', 'Côté'], lignes.map((l) => [no[l.id], l.repere, l.action || libelle(TYPES, l.type), nomsComediens(c, l.qui), l.type === 'musique' ? 'Musique' : coteTexte(l.cote)]), 'conduite')}
    ${transitions.map((t) => html`<div class="noir-papier"><strong>${titreTransition(c, t, scene)}</strong>
      ${[['Repère', [t.repere]], ['Sort', t.sortent], ['Entre', t.entrent], ['Se met en place', t.place], ['Musique', [t.musique]], ['Repère de fin', [t.repereFin]]].map(([k, v]) => { const x = (v ?? []).filter(Boolean); return x.length > 0 && html`<p><strong>${k} :</strong> ${x.join(' ; ')}</p>`; })}</div>`)}`)}`;
}
function calendrier(c) {
  const passes = L.historique(c.donnees.cours, c.auj);
  const jouees = L.representations(c.donnees.cours);
  return html`${jouees.length > 0 && html`${titre('Représentations')}${table(['Date', 'Horaire', 'Lieu', 'Notes'], jouees.map((f) => [court(f.id), f.heure, f.lieu || c.piece.lieu, f.notes]))}`}${titre('Cours à venir')}${table(['Date', 'Horaire et lieu', 'Scènes prévues', 'Notes'], L.prochainsCours(c.donnees.cours, c.piece, c.auj, 12).map((f) => [court(f.id), [f.heure, f.lieu].filter(Boolean).join(', '), nomsScenes(c, f.scenes), f.notes]))}
    ${titre('Historique')}${table(['Date', 'Scènes répétées', 'Présents', 'Notes'], passes.map((f) => [court(f.id), nomsScenes(c, f.scenes), nomsComediens(c, f.presents), f.notes]))}`;
}
function comedien(c, id) {
  const d = c.comedien(id);
  if (!d) return html`<p>Choisissez un comédien.</p>`;
  const no = L.numeroter(c.donnees.scenes, c.donnees.conduite);
  const nomScene = (s) => c.donnees.scenes.find((x) => x.id === s)?.nom;
  const siennes = L.conduiteParScene(c.donnees.scenes, c.donnees.conduite).flatMap((b) => b.lignes).filter((l) => l.qui?.includes(id));
  const changements = c.donnees.conduite.filter((l) => L.TRANSITIONS.includes(l.type))
    .flatMap((t) => [...(t.sortent ?? []), ...(t.entrent ?? []), ...(t.place ?? [])].filter((x) => new RegExp(`(^|[^\\p{L}])${d.nom.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}])`, 'u').test(x)).map((x) => [`Après ${nomScene(t.scene)}`, x]));
  return html`${titre(d.nom)}<p>${(d.personnages ?? []).join(', ')}</p>
    <h3>Ses scènes</h3>${table(['Scène', 'Page', 'Présence'], c.donnees.scenes.filter((s) => L.necessaires(s).includes(id)).map((s) => [[s.nom, s.titre].filter(Boolean).join(' : '), s.page, s.parlent?.includes(id) ? 'Parle' : 'Sans parler']))}
    <h3>Ses entrées, sorties et actions</h3>${table(['N°', 'Scène', 'Repère', 'Action', 'Côté'], siennes.map((l) => [no[l.id], nomScene(l.scene), l.repere, l.action || libelle(TYPES, l.type), coteTexte(l.cote)]))}
    <h3>Ses changements dans les noirs</h3>${table(['Quand', 'Quoi'], changements)}
    <h3>Ses accessoires</h3>${table(['', 'Accessoire', 'Scènes', 'Place au début'], c.donnees.accessoires.filter((a) => a.qui?.includes(id)).map((a) => ['☐', a.nom, nomsScenes(c, a.scenes), libelle(PLACES, a.place)]), 'coches')}`;
}

export const DOCUMENTS = [
  ['dossier', 'Dossier complet', 'portrait'], ['conduite', 'Conduite', 'landscape'], ['materiel', 'Accessoires et décors', 'portrait'],
  ['calendrier', 'Calendrier et historique', 'portrait'], ['distribution', 'Distribution et scènes', 'portrait'], ['comedien', 'Fiche d’un comédien', 'portrait'],
];
/** Document proposé quand on imprime depuis une partie du site. */
export const DOCUMENT_DE = { distribution: 'distribution', scenes: 'distribution', calendrier: 'calendrier', accessoires: 'materiel', decors: 'materiel', conduite: 'conduite' };

export function documentImprime(c, type, id) {
  const corps = {
    dossier: () => [[piece, distribution, scenes], [calendrier], [accessoires, decors], [conduite]].map((l) => html`<section class="page">${l.map((f) => f(c))}</section>`),
    conduite: () => conduite(c),
    materiel: () => [accessoires(c), decors(c)],
    calendrier: () => calendrier(c),
    distribution: () => [distribution(c), scenes(c)],
    comedien: () => comedien(c, id),
  }[type]();
  return html`<header><strong>${c.piece.titre || 'Hécube, pas Hécube'}</strong><span>Imprimé le ${L.formater(c.auj, { day: 'numeric', month: 'long', year: 'numeric' })}</span></header>${corps}`;
}
export const orientation = (type) => DOCUMENTS.find((d) => d[0] === type)[2];

/** Tableaux pour Excel ou Google Sheets : [nom de fichier, en-têtes, lignes]. */
export function tableur(c, type) {
  const { donnees: d } = c;
  const no = L.numeroter(d.scenes, d.conduite);
  const nomScene = (s) => d.scenes.find((x) => x.id === s)?.nom ?? '';
  return {
    distribution: () => ['distribution', ['Comédien', 'Personnages', 'Scènes'], d.comediens.map((x) => [x.nom, (x.personnages ?? []).join(', '), d.scenes.filter((s) => L.necessaires(s).includes(x.id)).map((s) => s.nom).join(', ')])],
    scenes: () => ['scenes', ['Scène', 'Titre', 'Résumé', 'Page', 'Durée (min)', 'Parlent', 'Présents sans parler'], d.scenes.map((s) => [s.nom, s.titre, s.resume, s.page, s.duree, nomsComediens(c, s.parlent), nomsComediens(c, s.muets)])],
    cours: () => ['cours', ['Date', 'État', 'Horaire', 'Lieu', 'Scènes', 'Présents', 'Notes'], [...d.cours].sort((a, b) => a.id.localeCompare(b.id)).map((f) => [f.id, { sans: 'Pas de cours', representation: 'Représentation', passe: 'Passé', prevu: 'Prévu' }[L.etatDuCours(f, c.auj)], f.heure, f.lieu, nomsScenes(c, f.scenes), nomsComediens(c, f.presents), f.notes])],
    accessoires: () => ['accessoires', ['Accessoire', 'Scènes', 'Qui', 'Place au début', 'État', 'Notes'], d.accessoires.map((a) => [a.nom, nomsScenes(c, a.scenes), nomsComediens(c, a.qui), libelle(PLACES, a.place), libelle(ETATS, a.etat), a.notes])],
    decors: () => ['decors', ['Élément', 'Scènes', 'Position', 'Notes'], d.decors.map((x) => [x.nom, nomsScenes(c, x.scenes), libelle(POSITIONS, x.position), x.notes])],
    conduite: () => ['conduite', ['N°', 'Scène', 'Type', 'Repère', 'Action', 'Qui', 'Côté', 'Durée (s)', 'Sort', 'Entre', 'Se met en place', 'Musique', 'Repère de fin'], L.conduiteParScene(d.scenes, d.conduite).flatMap((b) => [...b.lignes, ...b.transitions]).map((l) => [no[l.id], nomScene(l.scene), libelle(TYPES, l.type), l.repere, l.action, nomsComediens(c, l.qui), l.cote ? libelle(COTES, l.cote) : '', l.duree, (l.sortent ?? []).join(' ; '), (l.entrent ?? []).join(' ; '), (l.place ?? []).join(' ; '), l.musique, l.repereFin])],
  }[type]();
}
export const TABLEURS = [['distribution', 'Distribution'], ['scenes', 'Scènes'], ['cours', 'Cours'], ['accessoires', 'Accessoires'], ['decors', 'Décors'], ['conduite', 'Conduite']];
