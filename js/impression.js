// Documents à imprimer : A4, fond blanc, lisibles en noir et blanc.
import { html } from './html.js';
import * as L from './logique.js';
import { cite, enClair, lignes, ecrireLignes, versHtml } from './texte.js';
import { nomsComediens, nomsScenes, periode } from './vues.js';

const table = (entetes, lignes, classe = '') => (lignes.length
  ? html`<table class="${classe}"><thead><tr>${entetes.map((e) => html`<th>${e}</th>`)}</tr></thead><tbody>${lignes.map((l) => html`<tr>${l.map((x) => html`<td>${x}</td>`)}</tr>`)}</tbody></table>`
  : html`<p>Rien pour le moment.</p>`);
const titre = (t) => html`<h2>${t}</h2>`;
const court = (iso) => L.formater(iso, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });

function piece(c) {
  const p = c.piece;
  const infos = [['Auteur', p.auteur], ['Traduction', p.traduction], ['Durée', p.duree], ['Représentations', periode(L.representations(c.donnees.cours))], ['Lieu', p.lieu]].filter(([, v]) => v);
  return html`${titre('La pièce')}<p>${p.resume}</p>${infos.map(([k, v]) => html`<p><strong>${k} :</strong> ${v}</p>`)}`;
}
const distribution = (c) => html`${titre('Distribution')}${table(['Comédien', 'Personnages', 'Scènes'], c.donnees.comediens.map((d) => [d.nom, (d.personnages ?? []).join(', '), c.donnees.scenes.filter((s) => L.necessaires(s).includes(d.id)).map((s) => s.court).join(', ')]))}`;
const scenes = (c) => html`${titre('Scènes')}${table(['Scène', 'Page', 'Comédiens', 'Présents sans parler', 'Durée'], c.donnees.scenes.map((s) => [[s.nom, s.titre].filter(Boolean).join(' : '), s.page, nomsComediens(c, s.parlent), nomsComediens(c, s.muets), s.duree && `${s.duree} min`]))}`;
const nomScene = (s) => [s.nom, s.titre].filter(Boolean).join(' : ');
const rien = html`<p>Rien pour le moment.</p>`;
function accessoires(c) {
  const l = c.donnees.scenes.map((s) => [s, c.donnees.accessoires.find((a) => a.scene === s.id)?.texte]).filter(([, t]) => t);
  return html`${titre('Accessoires')}${l.length ? l.map(([s, t]) => html`<div class="ensemble"><h3>${nomScene(s)}</h3>${versHtml(t)}</div>`) : rien}`;
}
function conduite(c) {
  const l = L.conduiteParScene(c.donnees.scenes, c.donnees.conduite).filter((b) => b.textes.length);
  return html`${titre('Conduite')}<p>Vu du public, jardin est à gauche et cour à droite.</p>${l.length ? l.map(({ scene, textes }) => html`<h3>${nomScene(scene)}</h3>
    ${textes.map((x) => html`<div class="moment"><h4>${x.titre}</h4><div>${versHtml(x.texte)}</div></div>`)}`) : rien}`;
}
/** Lignes d'un texte qui citent un comédien, sous forme de liste. */
const citations = (texte, nom) => versHtml(ecrireLignes(lignes(texte).filter((l) => cite(l, nom)).map((l) => ({ ...l, puce: true, niveau: 0 }))));
function calendrier(c) {
  const passes = L.historique(c.donnees.cours, c.auj);
  const jouees = L.representations(c.donnees.cours);
  return html`${jouees.length > 0 && html`${titre('Représentations')}${table(['Date', 'Horaire', 'Lieu', 'Notes'], jouees.map((f) => [court(f.id), f.heure, f.lieu || c.piece.lieu, f.notes]))}`}${titre('Cours à venir')}${table(['Date', 'Horaire et lieu', 'Scènes prévues', 'Notes'], L.prochainsCours(c.donnees.cours, c.piece, c.auj, 12).map((f) => [court(f.id), [f.heure, f.lieu].filter(Boolean).join(', '), nomsScenes(c, f.scenes), f.notes]))}
    ${titre('Historique')}${table(['Date', 'Scènes répétées', 'Présents', 'Notes'], passes.map((f) => [court(f.id), nomsScenes(c, f.scenes), nomsComediens(c, f.presents), f.notes]))}`;
}
function comedien(c, id) {
  const d = c.comedien(id);
  if (!d) return html`<p>Choisissez un comédien.</p>`;
  const cites = (texte) => lignes(texte).some((l) => cite(l, d.nom));
  const accs = c.donnees.scenes.map((s) => [s, c.donnees.accessoires.find((a) => a.scene === s.id)?.texte]).filter(([, x]) => x && cites(x));
  const notes = L.conduiteParScene(c.donnees.scenes, c.donnees.conduite).flatMap((b) => b.textes.filter((x) => cites(x.texte)).map((x) => [b.scene, x]));
  return html`${titre(d.nom)}<p>${(d.personnages ?? []).join(', ')}</p>
    <h3>Ses scènes</h3>${table(['Scène', 'Page', 'Présence'], c.donnees.scenes.filter((s) => L.necessaires(s).includes(id)).map((s) => [[s.nom, s.titre].filter(Boolean).join(' : '), s.page, s.parlent?.includes(id) ? 'Parle' : 'Sans parler']))}
    <h3>Dans la conduite</h3>${table(['Scène', 'Moment', 'Ce qui le cite'], notes.map(([s, x]) => [s.nom, x.titre, citations(x.texte, d.nom)]))}
    <h3>Dans les accessoires</h3>${table(['Scène', 'Ce qui le cite'], accs.map(([s, x]) => [s.nom, citations(x, d.nom)]))}
    <p>Seules les lignes où son prénom est écrit apparaissent ici.</p>`;
}

export const DOCUMENTS = [
  ['dossier', 'Dossier complet', 'portrait'], ['conduite', 'Conduite', 'portrait'], ['accessoires', 'Accessoires', 'portrait'],
  ['calendrier', 'Calendrier et historique', 'portrait'], ['distribution', 'Distribution et scènes', 'portrait'], ['comedien', 'Fiche d’un comédien', 'portrait'],
];
/** Document proposé quand on imprime depuis une partie du site. */
export const DOCUMENT_DE = { distribution: 'distribution', scenes: 'distribution', calendrier: 'calendrier', accessoires: 'accessoires', conduite: 'conduite' };

export function documentImprime(c, type, id) {
  const corps = {
    dossier: () => [[piece, distribution, scenes], [calendrier], [accessoires], [conduite]].map((l) => html`<section class="page">${l.map((f) => f(c))}</section>`),
    conduite: () => conduite(c),
    accessoires: () => accessoires(c),
    calendrier: () => calendrier(c),
    distribution: () => [distribution(c), scenes(c)],
    comedien: () => comedien(c, id),
  }[type]();
  return html`<header><strong>${c.piece.titre || 'Boni Tamari'}</strong><span>Imprimé le ${L.formater(c.auj, { day: 'numeric', month: 'long', year: 'numeric' })}</span></header>${corps}`;
}
export const orientation = (type) => DOCUMENTS.find((d) => d[0] === type)[2];

/** Tableaux pour Excel ou Google Sheets : [nom de fichier, en-têtes, lignes]. */
export function tableur(c, type) {
  const { donnees: d } = c;
  return {
    distribution: () => ['distribution', ['Comédien', 'Personnages', 'Scènes'], d.comediens.map((x) => [x.nom, (x.personnages ?? []).join(', '), d.scenes.filter((s) => L.necessaires(s).includes(x.id)).map((s) => s.nom).join(', ')])],
    scenes: () => ['scenes', ['Scène', 'Titre', 'Résumé', 'Page', 'Durée (min)', 'Parlent', 'Présents sans parler'], d.scenes.map((s) => [s.nom, s.titre, s.resume, s.page, s.duree, nomsComediens(c, s.parlent), nomsComediens(c, s.muets)])],
    cours: () => ['cours', ['Date', 'État', 'Horaire', 'Lieu', 'Scènes', 'Présents', 'Notes'], [...d.cours].sort((a, b) => a.id.localeCompare(b.id)).map((f) => [f.id, { sans: 'Pas de cours', representation: 'Représentation', passe: 'Passé', prevu: 'Prévu' }[L.etatDuCours(f, c.auj)], f.heure, f.lieu, nomsScenes(c, f.scenes), nomsComediens(c, f.presents), f.notes])],
    accessoires: () => ['accessoires', ['Scène', 'Accessoires'], d.scenes.map((s) => [s.nom, enClair(d.accessoires.find((a) => a.scene === s.id)?.texte)]).filter(([, x]) => x)],
    conduite: () => ['conduite', ['Scène', 'Moment', 'Texte'], L.conduiteParScene(d.scenes, d.conduite).flatMap((b) => b.textes.map((x) => [b.scene.nom, x.titre, enClair(x.texte)]))],
  }[type]();
}
export const TABLEURS = [['distribution', 'Distribution'], ['scenes', 'Scènes'], ['cours', 'Cours'], ['accessoires', 'Accessoires'], ['conduite', 'Conduite']];
