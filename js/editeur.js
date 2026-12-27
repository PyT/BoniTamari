// Zone de texte avec sa barre d'outils, commune aux accessoires et à la conduite.
import { html } from './html.js';
import { depuisZone, versHtml } from './texte.js';

const OUTILS = [
  ['bold', 'Gras', html`<b>G</b>`], ['italic', 'Italique', html`<i>I</i>`],
  ['insertUnorderedList', 'Puces', html`<svg aria-hidden="true" width="22" height="18" viewBox="0 0 22 18"><path d="M8 3h14M8 9h14M8 15h14" stroke="currentColor" stroke-width="2.5"/><circle cx="2.5" cy="3" r="2.2"/><circle cx="2.5" cy="9" r="2.2"/><circle cx="2.5" cy="15" r="2.2"/></svg>`],
  ['indent', 'Décaler en sous-puce', html`<svg aria-hidden="true" width="22" height="18" viewBox="0 0 22 18"><path d="M10 3h12M10 9h12M10 15h12M1 5l4 4-4 4" fill="none" stroke="currentColor" stroke-width="2.5"/></svg>`],
  ['outdent', 'Revenir d’un niveau', html`<svg aria-hidden="true" width="22" height="18" viewBox="0 0 22 18"><path d="M10 3h12M10 9h12M10 15h12M6 5 2 9l4 4" fill="none" stroke="currentColor" stroke-width="2.5"/></svg>`],
  ['undo', 'Annuler la dernière frappe', '↶'], ['redo', 'Rétablir', '↷'],
];
const BASCULES = ['bold', 'italic', 'insertUnorderedList'];

export const editeur = (nom) => html`<div class="editeur"><div class="barre-outils" role="toolbar" aria-label="Mise en forme">${OUTILS.map(([ordre, titre, signe]) => html`<button type="button" data-ordre="${ordre}" title="${titre}" aria-label="${titre}" ${BASCULES.includes(ordre) ? html`aria-pressed="false"` : ''}>${signe}</button>`)}</div>
  <div class="zone texte" contenteditable="true" role="textbox" aria-multiline="true" aria-label="${nom}" spellcheck="true"></div></div>`;

/** Branche l'éditeur contenu dans « racine » et rend { lire, ecrire, viser }. */
export function brancher(racine) {
  const zone = racine.querySelector('.zone');
  const barre = racine.querySelector('.barre-outils');
  const niveau = () => {
    let n = 0;
    for (let x = getSelection().anchorNode; x && x !== zone; x = x.parentNode) if (/^(UL|OL)$/.test(x.nodeName)) n++;
    return n;
  };
  const etat = () => {
    const dedans = zone.contains(getSelection().anchorNode);
    for (const o of BASCULES) barre.querySelector(`[data-ordre="${o}"]`).setAttribute('aria-pressed', String(dedans && document.queryCommandState(o)));
  };
  // Le bouton ne doit pas prendre la sélection à la zone.
  barre.addEventListener('mousedown', (e) => e.preventDefault());
  barre.addEventListener('click', (e) => {
    const ordre = e.target.closest('[data-ordre]')?.dataset.ordre;
    if (!ordre) return;
    if (!zone.contains(getSelection().anchorNode)) viser();
    const n = niveau();
    // Décaler n'a de sens que dans une liste, et la première marche reste une puce.
    if (!(ordre === 'indent' && (n === 0 || n > 3)) && !(ordre === 'outdent' && n < 2)) {
      document.execCommand('styleWithCSS', false, false);
      document.execCommand(ordre);
    }
    etat();
  });
  document.addEventListener('selectionchange', () => { if (zone.isConnected) etat(); });
  // On colle le texte seul, sans la mise en forme d'origine.
  zone.addEventListener('paste', (e) => {
    e.preventDefault();
    const l = e.clipboardData.getData('text/plain').split(/\r?\n/).map((x) => x.replace(/^\s*[-•*–]\s+/, '').trim()).filter(Boolean);
    if (l.length < 2) document.execCommand('insertText', false, l[0] ?? '');
    else document.execCommand('insertHTML', false, html`<ul>${l.map((x) => html`<li>${x}</li>`)}</ul>`.toString());
  });
  zone.addEventListener('drop', (e) => e.preventDefault());
  function viser() {
    zone.focus();
    const s = getSelection();
    s.selectAllChildren(zone);
    s.collapseToEnd();
  }
  return {
    lire: () => depuisZone(zone),
    ecrire(texte) { zone.innerHTML = texte ? versHtml(texte).toString() : '<ul><li><br></li></ul>'; },
    viser,
  };
}
