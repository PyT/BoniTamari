// Texte libre des accessoires et de la conduite.
// Enregistré en texte simple, une ligne par paragraphe : « - » pour une puce,
// deux espaces de plus par niveau, **gras**, _italique_, \ avant un signe à garder.
import { html } from './html.js';

const NIVEAU_MAX = 3;

/** Lignes d'un texte : { puce, niveau, morceaux: [{ t, gras, italique }] }. */
export function lignes(texte) {
  let precedent = -1; // niveau de la puce juste avant, pour ne pas sauter de niveau
  return String(texte ?? '').split('\n').filter((l) => l.trim()).map((l) => {
    const [, espaces, contenu] = /^( *)- (.*)$/.exec(l) ?? [];
    const puce = contenu !== undefined;
    const niveau = puce ? Math.min(Math.floor(espaces.length / 2), precedent + 1, NIVEAU_MAX) : 0;
    precedent = puce ? niveau : -1;
    return { puce, niveau, morceaux: morceaux(puce ? contenu : l.trim()) };
  });
}
function morceaux(l) {
  const r = [];
  let [gras, italique, t] = [false, false, ''];
  const finir = () => { if (t) r.push({ t, gras, italique }); t = ''; };
  for (let i = 0; i < l.length; i++) {
    if (l[i] === '\\' && i + 1 < l.length) t += l[++i];
    else if (l.startsWith('**', i)) { finir(); gras = !gras; i++; } else if (l[i] === '_') { finir(); italique = !italique; } else t += l[i];
  }
  finir();
  return r;
}
const brutDe = (l) => l.morceaux.map((m) => m.t).join('');

/** L'inverse de « lignes ». Les lignes vides disparaissent. */
export function ecrireLignes(liste) {
  return liste.filter((l) => brutDe(l).trim()).map((l) => {
    let [gras, italique, r] = [false, false, ''];
    for (const m of l.morceaux) {
      if (Boolean(m.gras) !== gras) { r += '**'; gras = !gras; }
      if (Boolean(m.italique) !== italique) { r += '_'; italique = !italique; }
      r += m.t.replace(/[\\*_]/g, '\\$&');
    }
    if (italique) r += '_';
    if (gras) r += '**';
    if (l.puce) return `${'  '.repeat(l.niveau)}- ${r.trim()}`;
    // Un paragraphe qui commence par un tiret deviendrait une puce.
    return r.trim();
  }).join('\n');
}

const sansAccent = (t) => t.normalize('NFD').replace(/\p{M}/gu, '');
/** Vrai si la ligne cite ce prénom, en mot entier, avec ou sans accents. */
export function cite(ligne, nom) {
  if (!nom) return false;
  const motif = sansAccent(nom).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^\\p{L}\\p{N}-])${motif}($|[^\\p{L}\\p{N}-])`, 'u').test(sansAccent(brutDe(ligne)));
}

/** Affichage. « nom » surligne les lignes qui citent ce comédien. */
export function versHtml(texte, nom = '') {
  const l = lignes(texte);
  const contenu = (x) => {
    const m = x.morceaux.map((y) => {
      const t = y.italique ? html`<i>${y.t}</i>` : y.t;
      return y.gras ? html`<b>${t}</b>` : t;
    });
    return cite(x, nom) ? html`<mark>${m}</mark>` : m;
  };
  let i = 0;
  const liste = (niveau) => {
    const items = [];
    while (i < l.length && l[i].puce && l[i].niveau >= niveau) {
      const x = l[i++];
      const suite = i < l.length && l[i].puce && l[i].niveau > niveau ? liste(niveau + 1) : '';
      items.push(html`<li>${contenu(x)}${suite}</li>`);
    }
    return html`<ul>${items}</ul>`;
  };
  const blocs = [];
  while (i < l.length) blocs.push(l[i].puce ? liste(0) : html`<p>${contenu(l[i++])}</p>`);
  return html`${blocs}`;
}

/** Texte sans mise en forme, pour les tableurs. */
export const enClair = (texte) => lignes(texte).map((l) => `${l.puce ? `${'   '.repeat(l.niveau)}• ` : ''}${brutDe(l)}`).join('\n');

/** Relit une zone d'édition du navigateur. Seuls le gras, l'italique et les puces sont gardés. */
export function depuisZone(zone) {
  const r = [];
  let ligne = null;
  const fermer = () => { if (ligne) r.push(ligne); ligne = null; };
  const visiter = (n, etat) => {
    if (n.nodeType === 3) {
      const t = n.data.replace(/[\s\u00a0\u200b]+/g, ' ');
      if (!ligne && !t.trim()) return;
      ligne ??= { puce: etat.puce, niveau: Math.max(0, etat.niveau), morceaux: [] };
      ligne.morceaux.push({ t, gras: etat.gras, italique: etat.italique });
      return;
    }
    if (n.nodeType !== 1 || /^(SCRIPT|STYLE)$/.test(n.tagName)) return;
    if (n.tagName === 'BR') { fermer(); return; }
    const e = { ...etat };
    const { fontWeight: poids, fontStyle: style } = n.style;
    if (/^(B|STRONG)$/.test(n.tagName) || poids === 'bold' || Number(poids) >= 600) e.gras = true;
    if (poids === 'normal' || poids === '400') e.gras = false;
    if (/^(I|EM)$/.test(n.tagName) || style === 'italic') e.italique = true;
    if (style === 'normal') e.italique = false;
    const liste = /^(UL|OL)$/.test(n.tagName);
    const bloc = liste || /^(LI|P|DIV|H\d|BLOCKQUOTE)$/.test(n.tagName);
    if (liste) { e.niveau = Math.min(etat.niveau + 1, NIVEAU_MAX); e.puce = true; }
    if (bloc) fermer();
    for (const x of n.childNodes) visiter(x, e);
    if (bloc) fermer();
  };
  for (const x of zone.childNodes) visiter(x, { gras: false, italique: false, puce: false, niveau: -1 });
  fermer();
  return ecrireLignes(r);
}
