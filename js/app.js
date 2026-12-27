import { config } from './config.js';
import { html } from './html.js';
import * as L from './logique.js';
import { ouvrirMagasin, nouvelId } from './magasin.js';
import { SCHEMAS } from './schemas.js';
import { brancher, editeur } from './editeur.js';
import * as V from './vues.js';
import { DOCUMENTS, DOCUMENT_DE, TABLEURS, documentImprime, orientation, tableur } from './impression.js';

const $ = (s, racine = document) => racine.querySelector(s);
const $$ = (s, racine = document) => [...racine.querySelectorAll(s)];
const souvenir = {
  lire: (cle) => { try { return localStorage.getItem(cle); } catch { return null; } },
  garder: (cle, v) => { try { localStorage.setItem(cle, v); } catch { /* sans importance */ } },
};

const c = {
  donnees: Object.fromEntries(L.COLLECTIONS.map((x) => [x, []])), journal: [], piece: {},
  auj: L.aujourdhui(), jour: '', mois: '', presents: null, avecMuets: true, coursCible: '', focus: null, edition: null, parPersonnage: souvenir.lire('scenes-par') === 'personnages',
  comedien: (id) => c.donnees.comediens.find((d) => d.id === id),
};
c.jour = c.auj;
c.mois = c.auj.slice(0, 7);
let magasin;
let recu = false;

// ---------- Affichage ----------
const dessins = { distribution: V.distribution, scenes: V.scenes, repeter: V.repeter, calendrier: V.calendrier, accessoires: V.accessoires, conduite: V.conduite };

/** Redessine des parties en gardant le focus clavier et le défilement des tableaux. */
function dessiner(...parties) {
  if (!parties.length) parties = ['piece', ...Object.keys(dessins)];
  const actif = document.activeElement;
  const partieActive = actif?.closest?.('[data-partie]')?.dataset.partie;
  const reperes = actif?.dataset?.action && { ...actif.dataset };
  const ident = actif?.id;
  for (const p of parties) {
    const cible = $(`[data-partie="${p}"]`);
    const defilements = $$('.defile', cible).map((d) => d.scrollLeft);
    cible.innerHTML = (p === 'piece' ? V.infosPiece(c) : dessins[p](c)).toString();
    // Sur téléphone, les tableaux deviennent des fiches : chaque case porte son titre.
    for (const table of $$('table:not(.grille)', cible)) {
      const titres = $$('thead th', table).map((x) => x.textContent);
      for (const l of $$('tbody tr', table)) [...l.children].forEach((x, i) => { x.dataset.t = titres[i]; });
    }
    $$('.defile', cible).forEach((d, i) => { d.scrollLeft = defilements[i] ?? 0; });
  }
  if (partieActive && parties.includes(partieActive)) {
    const zone = $(`[data-partie="${partieActive}"]`);
    const retour = ident ? document.getElementById(ident)
      : reperes && $$(`[data-action="${reperes.action}"]`, zone).find((e) => e.dataset.id === reperes.id && e.dataset.col === reperes.col);
    retour?.focus({ preventScroll: true });
  }
  const suivi = c.comedien(c.focus);
  $('#suivi').hidden = !suivi;
  if (suivi) $('#suivi').innerHTML = html`<span><strong>${suivi.nom}</strong> est en évidence</span><button data-action="fiche" data-id="${suivi.id}">Sa fiche</button><button data-action="suivre" data-id="${suivi.id}">Tout montrer</button>`.toString();
  $('#depart').hidden = !recu || c.donnees.scenes.length + c.donnees.comediens.length > 0;
}

let minuterie;
function annoncer(texte, erreur = false) {
  const m = $('#message');
  m.textContent = texte;
  m.className = erreur ? 'erreur' : '';
  // Un popover passe au-dessus des fenêtres ouvertes.
  if (m.matches(':popover-open')) m.hidePopover();
  m.showPopover();
  clearTimeout(minuterie);
  minuterie = setTimeout(() => { m.hidePopover(); }, erreur ? 9000 : 4000);
}

// Prénom qui signe les modifications ; null tant qu'on ne l'a pas demandé sur cet appareil.
let prenom = souvenir.lire('bonitamari-prenom');
function retenirPrenom(v) {
  prenom = v.trim();
  souvenir.garder('bonitamari-prenom', prenom);
  $('#prenom').value = prenom;
}
/** Demande le prénom avant la première modification. On peut passer. */
function demanderPrenom() {
  if (prenom !== null) return undefined;
  const d = $('#signature');
  d.innerHTML = html`<form method="dialog"><h2>Qui êtes-vous ?</h2><p>Votre prénom signera vos modifications. Il ne sera demandé qu’une fois sur cet appareil.</p>
    <div class="champ"><label for="signe">Votre prénom</label><input id="signe" list="prenoms" maxlength="40" autocomplete="given-name"></div><datalist id="prenoms">${c.donnees.comediens.map((x) => html`<option value="${x.nom}"></option>`)}</datalist>
    <div class="actions"><button class="plein" value="ok">Enregistrer</button><button value="passer" formnovalidate>Passer</button></div></form>`.toString();
  d.returnValue = '';
  d.showModal();
  return new Promise((fini) => {
    d.addEventListener('close', () => { retenirPrenom(d.returnValue === 'ok' ? $('#signe').value : ''); fini(); }, { once: true });
  });
}

async function ecrire(operations, texte = 'Enregistré') {
  await demanderPrenom();
  try {
    const r = await magasin.ecrire(operations, prenom);
    annoncer(r === 'attente' ? 'Pas de réseau : la modification partira dès son retour. Gardez la page ouverte.' : texte);
    return true;
  } catch (e) {
    console.error(e);
    annoncer(e?.code === 'permission-denied' ? 'Enregistrement refusé. Reconnectez-vous avec le mot de passe de la troupe.' : 'L’enregistrement a échoué. Vérifiez le réseau et recommencez.', true);
    return false;
  }
}

function recevoir(donnees, journal) {
  for (const col of L.COLLECTIONS) c.donnees[col] = (donnees[col] ?? []).filter((d) => !L.TEXTES.includes(col) || L.estTexte(d)).sort(L.parOrdre);
  c.piece = c.donnees.piece.find((p) => p.id === 'piece') ?? {};
  // Le journal peut encore citer les listes d'avant le texte libre.
  c.journal = journal.filter((j) => L.COLLECTIONS.includes(j.col) && (!L.TEXTES.includes(j.col) || L.estTexte(j.apres ?? j.avant)));
  const ids = c.donnees.comediens.map((d) => d.id);
  // Au premier affichage, tout le monde est coché.
  if (c.presents === null && ids.length) c.presents = ids;
  if (c.focus && !ids.includes(c.focus)) c.focus = null;
  recu = true;
  c.presents ??= [];
  dessiner();
  if (!ids.length) c.presents = null;
  if ($('#journal').open) ouvrirJournal();
}

// ---------- Formulaires ----------
const dialogue = $('#formulaire');
let formulaire = null; // { col, id, origine, initial }

function champ(def, v, d) {
  const id = `f-${def.nom}`;
  const aide = def.aide ? html`<small id="${id}-aide">${def.aide}</small>` : '';
  const lien = def.aide ? `${id}-aide` : '';
  const boite = (contenu, groupe = false) => (groupe
    ? html`<fieldset data-champ="${def.nom}"><legend>${def.titre}</legend>${aide}<div class="choix">${contenu}</div></fieldset>`
    : html`<div class="champ" data-champ="${def.nom}"><label for="${id}">${def.titre}</label>${aide}${contenu}</div>`);
  const cases = (liste, nom) => liste.map((x) => html`<label class="case"><input type="checkbox" name="${def.nom}" value="${x.id}" ${(v ?? []).includes(x.id) ? 'checked' : ''}> ${nom(x)}</label>`);
  switch (def.type) {
    case 'long': return boite(html`<textarea id="${id}" name="${def.nom}" rows="4" aria-describedby="${lien}">${v}</textarea>`);
    case 'liste': return boite(html`<textarea id="${id}" name="${def.nom}" rows="3" aria-describedby="${lien}">${(v ?? []).join('\n')}</textarea>`);
    case 'choix': return boite(html`<select id="${id}" name="${def.nom}">${def.options.map(([cle, t]) => html`<option value="${cle}" ${String(v ?? '') === cle ? 'selected' : ''}>${t}</option>`)}</select>`);
    case 'personnages': return boite(cases(c.donnees.comediens.flatMap((x) => x.personnages ?? []).map((p) => ({ id: p })), (x) => x.id), true);
    case 'comediens': return boite(cases(c.donnees.comediens, (x) => x.nom), true);
    case 'scenes': return boite(cases(c.donnees.scenes, (x) => (d.proposees?.includes(x.id) ? html`${x.nom} <em>jouable</em>` : x.nom)), true);
    case 'case': return html`<label class="case seule" data-champ="${def.nom}"><input type="checkbox" name="${def.nom}" ${v ? 'checked' : ''}> ${def.titre}</label>`;
    default: return boite(html`<input id="${id}" name="${def.nom}" type="${{ nombre: 'number', date: 'date' }[def.type] ?? 'text'}" value="${v}" ${def.requis ? 'required' : ''} ${def.type === 'nombre' ? 'min="0" inputmode="numeric"' : ''} maxlength="${def.max ?? 300}" aria-describedby="${lien}">`);
  }
}

function lireFormulaire() {
  const f = $('form', dialogue);
  const saisie = new FormData(f);
  const d = {};
  for (const def of SCHEMAS[formulaire.col].champs) {
    const brut = saisie.get(def.nom);
    d[def.nom] = {
      comediens: () => saisie.getAll(def.nom), scenes: () => saisie.getAll(def.nom), personnages: () => saisie.getAll(def.nom), case: () => brut !== null,
      liste: () => String(brut).split('\n').map((x) => x.trim()).filter(Boolean),
      nombre: () => (brut === '' ? null : Number(brut)),
    }[def.type]?.() ?? (['comediens', 'scenes', 'personnages', 'case', 'liste', 'nombre'].includes(def.type) ? null : String(brut ?? '').trim());
  }
  return d;
}

const trouver = (col, id) => c.donnees[col].find((d) => d.id === id);
const empreinte = (d) => (d ? JSON.stringify(Object.entries(d).sort(([a], [b]) => a.localeCompare(b))) : '');

function ouvrirFormulaire(col, id, valeurs = {}) {
  const origine = trouver(col, id);
  const d = { ...origine, ...valeurs };
  const existe = Boolean(origine);
  formulaire = { col, id, existe, empreinte: empreinte(origine), insiste: false, base: Object.fromEntries(Object.entries(d).filter(([k]) => k !== 'proposees' && k !== 'automatique')) };
  const titre = col === 'cours' ? L.formater(id) : SCHEMAS[col].titre;
  dialogue.innerHTML = html`<form method="dialog" novalidate><h2>${titre}</h2><div class="champs">${SCHEMAS[col].champs.map((def) => champ(def, d[def.nom], d))}</div>
    <p class="erreur" role="alert" hidden></p>
    <div class="actions"><button class="plein" type="submit" value="ok">Enregistrer</button><button type="button" data-action="fermer">Annuler</button>
    ${existe && col !== 'piece' && html`<button type="button" class="lien danger" data-action="supprimer">${col === 'cours' ? 'Effacer cette fiche' : 'Supprimer'}</button>`}</div></form>`.toString();
  montrerChamps();
  if (!dialogue.open) dialogue.showModal();
}
function montrerChamps() {
  const d = lireFormulaire();
  for (const def of SCHEMAS[formulaire.col].champs) {
    if (def.si) $(`[data-champ="${def.nom}"]`, dialogue).hidden = !def.si(d);
  }
}
function refuser(texte) {
  const p = $('.erreur', dialogue);
  p.textContent = texte;
  p.hidden = false;
  p.scrollIntoView({ block: 'nearest' });
}
/** Vrai si quelqu'un d'autre a changé l'élément pendant la saisie ; un second clic passe outre. */
function modifieAilleurs() {
  if (formulaire.insiste || empreinte(trouver(formulaire.col, formulaire.id)) === formulaire.empreinte) return false;
  formulaire.insiste = true;
  refuser('Quelqu’un a modifié cet élément pendant votre saisie. Recommencez pour remplacer sa version, ou annulez pour la voir.');
  return true;
}

async function enregistrerFormulaire() {
  const { col, id, base } = formulaire;
  const d = lireFormulaire();
  const manque = SCHEMAS[col].champs.find((def) => def.requis && !d[def.nom]);
  if (manque) return refuser(`Il manque : ${manque.titre.toLowerCase()}.`);
  if (modifieAilleurs()) return undefined;
  const fini = { ...base, ...d, id };
  for (const def of SCHEMAS[col].champs) if (def.si && !def.si(d)) delete fini[def.nom];
  if (col !== 'piece' && col !== 'cours') fini.ordre ??= Math.max(0, ...c.donnees[col].map((x) => x.ordre ?? 0)) + 1;
  // Un personnage renommé garde ses scènes.
  const suites = col === 'comediens' ? L.renommer(c.donnees.scenes, base?.personnages, fini.personnages).map((s) => ({ col: 'scenes', id: s.id, donnees: s })) : [];
  dialogue.close();
  if (!await ecrire([{ col, id, donnees: fini }, ...suites])) {
    // Rouvre avec la saisie pour ne rien perdre.
    ouvrirFormulaire(col, id, fini);
  }
  return undefined;
}

/** Supprime un élément et retire les liens vers lui dans les autres. */
function operationsSuppression(col, id) {
  const ops = [{ col, id, donnees: null }];
  const liens = { comediens: ['parlent', 'muets', 'groupe', 'presents'], scenes: ['scenes'] }[col] ?? [];
  for (const autre of L.COLLECTIONS) {
    for (const d of c.donnees[autre]) {
      if (col === 'scenes' && L.TEXTES.includes(autre) && d.scene === id) { ops.push({ col: autre, id: d.id, donnees: null }); continue; }
      const touches = liens.filter((l) => Array.isArray(d[l]) && d[l].includes(id));
      if (touches.length) ops.push({ col: autre, id: d.id, donnees: { ...d, ...Object.fromEntries(touches.map((l) => [l, d[l].filter((x) => x !== id)])) } });
    }
  }
  return ops;
}

function deplacer(col, id, sens) {
  const l = c.donnees[col];
  const i = l.findIndex((d) => d.id === id);
  if (!l[i + sens]) return undefined;
  const nouveau = [...l];
  [nouveau[i], nouveau[i + sens]] = [nouveau[i + sens], nouveau[i]];
  // Réattribue les mêmes rangs, triés, et les rend distincts si besoin.
  const rangs = l.map((d) => d.ordre ?? 0).sort((a, b) => a - b);
  for (let k = 1; k < rangs.length; k++) if (rangs[k] <= rangs[k - 1]) rangs[k] = rangs[k - 1] + 0.001;
  return ecrire(nouveau.map((d, k) => ({ col, id: d.id, donnees: { ...d, ordre: rangs[k] } })).filter((op) => op.donnees.ordre !== trouver(col, op.id).ordre), 'Déplacé');
}

// ---------- Texte libre : accessoires et conduite ----------
const redaction = $('#redaction');
let texteOuvert = null; // { col, id, scene, moment, base, empreinte, zone, insiste, quitte }
const nomDeScene = (id) => c.donnees.scenes.find((s) => s.id === id)?.nom ?? 'Scène supprimée';
const nomDeMoment = (m) => L.MOMENTS.find(([cle]) => cle === m)?.[1].toLowerCase();
const titreTexte = (d) => [nomDeScene(d.scene), nomDeMoment(d.moment)].filter(Boolean).join(', ');

function ouvrirRedaction(titre, choix = '') {
  redaction.innerHTML = html`<form method="dialog"><h2>${titre}</h2>${choix}${editeur(titre)}
    <p class="erreur" role="alert" hidden></p>
    <div class="actions"><button class="plein" type="submit">Enregistrer</button><button type="button" data-action="fermer-redaction">Annuler</button></div></form>`.toString();
  texteOuvert = { zone: brancher(redaction) };
}
/** Charge le texte visé dans l'éditeur. */
function viserTexte(col, scene, moment) {
  const id = moment ? L.idConduite(scene, moment) : scene;
  const d = trouver(col, id);
  Object.assign(texteOuvert, { col, id, scene, moment, base: d?.texte ?? '', empreinte: empreinte(d), insiste: false });
  texteOuvert.zone.ecrire(texteOuvert.base);
  texteOuvert.lu = texteOuvert.zone.lire();
}
const texteModifie = () => texteOuvert.zone.lire() !== texteOuvert.lu;

function rediger(col, id) {
  const d = trouver(col, id);
  const [scene, moment] = col === 'conduite' ? [d.scene, d.moment] : [id];
  ouvrirRedaction(col === 'conduite' ? titreTexte(d) : `Accessoires, ${nomDeScene(id)}`);
  viserTexte(col, scene, moment);
  redaction.showModal();
  texteOuvert.zone.viser();
}
/** Nouvelle note de conduite : on choisit la scène et le moment. */
function noter(sceneChoisie) {
  const scene = sceneChoisie || c.donnees.scenes[0].id;
  const pris = L.conduiteParScene(c.donnees.scenes, c.donnees.conduite).find((b) => b.scene.id === scene).textes.map((x) => x.moment);
  const moment = (sceneChoisie && L.MOMENTS.find(([m]) => !pris.includes(m))?.[0]) || 'debut';
  ouvrirRedaction('Note de conduite', html`<div class="visee"><div class="champ"><label for="note-scene">Scène</label><select id="note-scene">${c.donnees.scenes.map((s) => html`<option value="${s.id}" ${s.id === scene ? 'selected' : ''}>${s.nom}</option>`)}</select></div>
    <fieldset><legend>Moment</legend><div class="choix">${L.MOMENTS.map(([m, t]) => html`<label class="case"><input type="radio" name="note-moment" value="${m}" ${m === moment ? 'checked' : ''}> ${t}</label>`)}</div></fieldset></div>`);
  viserTexte('conduite', scene, moment);
  redaction.showModal();
  if (sceneChoisie) texteOuvert.zone.viser();
}
/** Change la scène ou le moment sans perdre ce qui est déjà écrit. */
function changerVisee() {
  const scene = $('#note-scene').value;
  const moment = $('[name=note-moment]:checked', redaction).value;
  const saisie = texteModifie() ? texteOuvert.zone.lire() : '';
  if (saisie && texteOuvert.base) {
    // Le texte ouvert existait déjà : on ne le recopie pas ailleurs.
    $('#note-scene').value = texteOuvert.scene;
    $(`[name=note-moment][value=${texteOuvert.moment}]`, redaction).checked = true;
    avertir('Enregistrez d’abord cette note, puis ajoutez-en une autre.');
    return;
  }
  viserTexte('conduite', scene, moment);
  // La saisie en cours s'ajoute à la suite du texte déjà enregistré à cet endroit.
  if (saisie) texteOuvert.zone.ecrire([texteOuvert.base, saisie].filter(Boolean).join('\n'));
}
function avertir(texte) {
  const p = $('.erreur', redaction);
  p.textContent = texte;
  p.hidden = false;
}
async function enregistrerTexte() {
  const { col, id, scene, moment } = texteOuvert;
  const texte = texteOuvert.zone.lire();
  if (!texteModifie()) { redaction.close(); return; }
  if (!texteOuvert.insiste && empreinte(trouver(col, id)) !== texteOuvert.empreinte) {
    texteOuvert.insiste = true;
    avertir('Quelqu’un a modifié ce texte pendant votre saisie. Enregistrez encore pour remplacer sa version, ou annulez pour la voir.');
    return;
  }
  const bouton = $('[type=submit]', redaction);
  bouton.disabled = true;
  // Un texte vidé disparaît. En cas d'échec, la fenêtre reste ouverte avec la saisie.
  const ok = await ecrire([{ col, id, donnees: texte ? { id, scene, ...(moment && { moment }), texte } : null }]);
  bouton.disabled = false;
  if (ok) redaction.close();
}
function fermerRedaction() {
  if (texteModifie() && !texteOuvert.quitte) {
    texteOuvert.quitte = true;
    $('[data-action=fermer-redaction]', redaction).textContent = 'Abandonner mon texte';
    avertir('Votre texte n’est pas enregistré.');
    return;
  }
  redaction.close();
}
redaction.addEventListener('submit', (e) => { e.preventDefault(); enregistrerTexte(); });
redaction.addEventListener('cancel', (e) => { e.preventDefault(); fermerRedaction(); });
redaction.addEventListener('change', (e) => { if (e.target.closest('.visee')) changerVisee(); });

// ---------- Journal, impression, fichiers ----------
const NOMS = { piece: 'La pièce', comediens: 'Comédien', scenes: 'Scène', cours: 'Cours', accessoires: 'Accessoires', conduite: 'Conduite' };
function ouvrirJournal() {
  const quand = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  const d = $('#journal');
  d.innerHTML = html`<h2>Dernières modifications</h2>${c.journal.length ? html`<ul class="journal">${c.journal.map((j) => {
    const x = j.apres ?? j.avant ?? {};
    const nom = j.col === 'cours' ? L.formater(j.id) : L.TEXTES.includes(j.col) ? titreTexte(x) : x.nom || '';
    return html`<li><div><strong>${NOMS[j.col]}${nom && ` : ${nom}`}</strong><span class="doux">${j.avant ? (j.apres ? 'modifié' : 'supprimé') : 'ajouté'}${j.par && ` par ${j.par}`}, ${quand.format(j.le)}</span></div><button data-action="annuler-modif" data-id="${j.cle}">${j.avant ? 'Remettre l’ancienne version' : 'Retirer'}</button></li>`;
  })}</ul>` : html`<p>Aucune modification.</p>`}<div class="actions"><button data-action="fermer">Fermer</button></div>`.toString();
  if (!d.open) d.showModal();
}

let apercu = { type: 'dossier', id: null };
function ouvrirApercu(type, id = null) {
  apercu = { type, id: id ?? apercu.id ?? c.donnees.comediens[0]?.id };
  const a = $('#apercu');
  a.innerHTML = html`<div class="barre"><label for="doc-type">Document</label><select id="doc-type">${DOCUMENTS.map(([cle, t]) => html`<option value="${cle}" ${cle === type ? 'selected' : ''}>${t}</option>`)}</select>
    ${type === 'comedien' && html`<label for="doc-qui">Comédien</label><select id="doc-qui">${c.donnees.comediens.map((d) => html`<option value="${d.id}" ${d.id === apercu.id ? 'selected' : ''}>${d.nom}</option>`)}</select>`}
    <button class="plein" data-action="lancer-impression">Imprimer ou enregistrer en PDF</button><button data-action="fermer">Fermer</button></div>
    <div class="feuille ${orientation(type)}">${documentImprime(c, type, apercu.id)}</div>`.toString();
  $('#format-page').textContent = `@page { size: A4 ${orientation(type)}; margin: 14mm; }`;
  if (!a.open) a.showModal();
  a.scrollTop = 0;
}

function telecharger(nom, contenu, type) {
  const url = URL.createObjectURL(new Blob([contenu], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: nom });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

let aImporter = null;
async function lireFichier(fichier) {
  if (!fichier) return;
  try {
    aImporter = L.lireSauvegarde(await fichier.text());
    const n = Object.values(aImporter).reduce((t, l) => t + l.length, 0);
    const d = $('#confirmer');
    const plein = L.COLLECTIONS.some((col) => c.donnees[col].length);
    d.innerHTML = html`<h2>Importer ce fichier ?</h2><p>Il contient ${n} éléments.${plein && ' Ils remplaceront toutes les données actuelles du site, pour toute la troupe. Téléchargez d’abord une sauvegarde si vous avez un doute.'}</p>
      <div class="actions"><button class="plein" data-action="importer">Importer</button><button data-action="fermer">Annuler</button></div>`.toString();
    d.showModal();
  } catch (e) {
    annoncer(e.message, true);
  }
}
function importer() {
  const ops = [];
  for (const col of L.COLLECTIONS) {
    const gardes = new Set(aImporter[col].map((d) => d.id));
    for (const d of c.donnees[col]) if (!gardes.has(d.id)) ops.push({ col, id: d.id, donnees: null });
    for (const d of aImporter[col]) if (empreinte(trouver(col, d.id)) !== empreinte(d)) ops.push({ col, id: d.id, donnees: d });
  }
  c.presents = null;
  return ecrire(ops, 'Données importées');
}

// ---------- Actions ----------
const actions = {
  edition: ({ id }) => { const avant = c.edition; c.edition = avant === id ? null : id; dessiner(...new Set([id, avant].filter((x) => x && dessins[x]))); },
  modifier: ({ col, id }) => ouvrirFormulaire(col, id),
  ajouter: ({ col }) => ouvrirFormulaire(col, nouvelId()),
  rediger: ({ col, id }) => rediger(col, id),
  noter: ({ id }) => noter(id),
  'fermer-redaction': fermerRedaction,
  monter: ({ col, id }) => deplacer(col, id, -1),
  descendre: ({ col, id }) => deplacer(col, id, 1),
  suivre: ({ id }) => { c.focus = c.focus === id ? null : id; dessiner(); },
  present: ({ id }) => { c.presents = c.presents.includes(id) ? c.presents.filter((x) => x !== id) : [...c.presents, id]; dessiner('repeter'); },
  tous: () => { c.presents = c.donnees.comediens.map((d) => d.id); dessiner('repeter'); },
  personne: () => { c.presents = []; dessiner('repeter'); },
  'scenes-par': ({ id }) => { c.parPersonnage = id === 'personnages'; souvenir.garder('scenes-par', id); dessiner('scenes'); },
  muets: () => { c.avecMuets = !c.avecMuets; dessiner('repeter'); },
  reporter: () => {
    const iso = $('#cours-cible').value;
    const jouables = L.classer(c.donnees.scenes, c.presents, c.avecMuets).jouables.map((e) => e.scene.id);
    ouvrirFormulaire('cours', iso, { ...L.coursDuJour(iso, c.donnees.cours, c.piece), presents: c.presents, proposees: jouables });
  },
  jour: ({ id }) => { c.jour = id; dessiner('calendrier'); },
  aller: ({ id }) => { c.jour = id; c.mois = id.slice(0, 7); dessiner('calendrier'); },
  mois: ({ id }) => {
    if (id === '0') { c.mois = c.auj.slice(0, 7); c.jour = c.auj; } else {
      const [a, m] = c.mois.split('-').map(Number);
      c.mois = L.versIso(new Date(Date.UTC(a, m - 1 + Number(id), 1, 12))).slice(0, 7);
    }
    dessiner('calendrier');
  },
  cours: ({ id }) => { c.jour = id; dessiner('calendrier'); ouvrirFormulaire('cours', id, L.coursDuJour(id, c.donnees.cours, c.piece) ?? { etat: 'cours' }); },
  imprimer: ({ id }) => ouvrirApercu(DOCUMENT_DE[id] ?? 'dossier'),
  fiche: ({ id }) => ouvrirApercu('comedien', id),
  'lancer-impression': () => window.print(),
  journal: ouvrirJournal,
  'annuler-modif': ({ id }) => { const j = c.journal.find((x) => x.cle === id); return j && ecrire([{ col: j.col, id: j.id, donnees: j.avant }], 'Ancienne version remise'); },
  fermer: (_, e) => e.target.closest('dialog').close(),
  supprimer: (_, e) => {
    const b = e.target;
    if (!b.dataset.sur) { b.dataset.sur = '1'; b.textContent = 'Confirmer la suppression'; return undefined; }
    if (modifieAilleurs()) return undefined;
    dialogue.close();
    return ecrire(operationsSuppression(formulaire.col, formulaire.id), 'Supprimé. « Dernières modifications » permet de revenir en arrière.');
  },
  importer: (_, e) => { e.target.closest('dialog').close(); return importer(); },
  'choisir-fichier': () => $('#fichier').click(),
  sauvegarder: () => telecharger(`bonitamari-${c.auj}.sauvegarde.json`, JSON.stringify({ format: 'bonitamari-1', le: c.auj, donnees: c.donnees }, null, 1), 'application/json'),
  tableur: () => { const [nom, e, l] = tableur(c, $('#tableur').value); telecharger(`bonitamari-${nom}-${c.auj}.csv`, L.csv(e, l), 'text/csv;charset=utf-8'); },
  sortir: () => magasin.deconnecter(),
};

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-action]');
  if (b && b.type !== 'checkbox') actions[b.dataset.action]?.(b.dataset, e);
});
document.addEventListener('change', (e) => {
  if (e.target.id === 'muets') actions.muets();
  else if (e.target.id === 'cours-cible') c.coursCible = e.target.value;
  else if (e.target.id === 'doc-type') ouvrirApercu(e.target.value);
  else if (e.target.id === 'doc-qui') ouvrirApercu('comedien', e.target.value);
  else if (e.target.id === 'prenom') retenirPrenom(e.target.value);
  else if (e.target.id === 'fichier') { lireFichier(e.target.files[0]); e.target.value = ''; } else if (dialogue.contains(e.target)) montrerChamps();
});
dialogue.addEventListener('submit', (e) => { e.preventDefault(); enregistrerFormulaire(); });

// Le menu indique la partie que l'on lit.
function suivreMenu() {
  const repere = innerHeight * 0.35;
  let courante = 'piece';
  for (const [id] of V.PARTIES) if (document.getElementById(id).getBoundingClientRect().top <= repere) courante = id;
  if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) courante = 'conduite';
  for (const a of $$('#menu a')) {
    const ici = a.hash === `#${courante}`;
    if (ici && !a.hasAttribute('aria-current')) {
      a.setAttribute('aria-current', 'true');
      const barre = a.parentElement;
      barre.scrollTo({ left: a.offsetLeft - barre.clientWidth / 2 + a.offsetWidth / 2 });
    } else if (!ici) a.removeAttribute('aria-current');
  }
}
let prevu = false;
addEventListener('scroll', () => { if (!prevu) { prevu = true; requestAnimationFrame(() => { prevu = false; if (!$('#site').hidden) suivreMenu(); }); } }, { passive: true });

// La date change si la page reste ouverte jusqu'au lendemain.
document.addEventListener('visibilitychange', () => { const j = L.aujourdhui(); if (!document.hidden && j !== c.auj) { c.auj = j; if (recu) dessiner(); } });

// ---------- Démarrage ----------
$('#menu div').innerHTML = html`${V.PARTIES.map(([id, t]) => html`<a href="#${id}">${t}</a>`)}`.toString();
$('#tableur').innerHTML = html`${TABLEURS.map(([id, t]) => html`<option value="${id}">${t}</option>`)}`.toString();
$('#prenom').value = prenom ?? '';

$('#connexion').addEventListener('submit', async (e) => {
  e.preventDefault();
  const b = $('#connexion button');
  const erreur = $('#connexion .erreur');
  b.disabled = true;
  erreur.hidden = true;
  try {
    await magasin.connecter($('#motdepasse').value);
    $('#motdepasse').value = '';
  } catch (x) {
    console.error(x);
    erreur.textContent = { 'auth/too-many-requests': 'Trop d’essais. Attendez quelques minutes.', 'auth/network-request-failed': 'Pas de réseau.' }[x.code] ?? 'Ce mot de passe ne convient pas.';
    erreur.hidden = false;
  }
  b.disabled = false;
});

try {
  // Sans base ni mot de passe, le site en ligne reste fermé. Le mode essai ne marche qu'en local.
  if (!(config.firebase && config.compteTroupe) && !['localhost', '127.0.0.1'].includes(location.hostname)) {
    $('#ferme').hidden = false;
    throw new Error('Firebase n’est pas encore configuré.');
  }
  magasin = await ouvrirMagasin(config);
  document.body.classList.toggle('essai', !magasin.partage);
  magasin.suivreConnexion((ouvert) => {
    $('#connexion').hidden = ouvert;
    $('#site').hidden = !ouvert;
    $('#menu').hidden = !ouvert;
    $('[data-partie="piece"]').hidden = !ouvert;
    if (ouvert) {
      magasin.ecouter((d, j) => { const premier = !recu; recevoir(d, j); if (premier) { if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView(); suivreMenu(); } }, (e) => { console.error(e); annoncer('La lecture des données est refusée ou interrompue. Rechargez la page, puis reconnectez-vous.', true); });
    }
  });
} catch (e) {
  console.error(e);
  if ($('#ferme').hidden) annoncer('Le site n’a pas pu démarrer. Rechargez la page.', true);
}
