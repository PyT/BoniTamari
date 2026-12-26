// Affichage de chaque partie. Chaque fonction reçoit le contexte et rend du HTML.
import { html } from './html.js';
import * as L from './logique.js';
import { COTES, ETATS, PLACES, POSITIONS, TYPES, libelle } from './schemas.js';

export const PARTIES = [['piece', 'La pièce'], ['distribution', 'Distribution'], ['scenes', 'Scènes'], ['repeter', 'Répéter'], ['calendrier', 'Calendrier'], ['accessoires', 'Accessoires'], ['decors', 'Décors'], ['conduite', 'Conduite']];

const majuscule = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const pluriel = (n, un, plusieurs = `${un}s`) => `${n} ${n > 1 ? plusieurs : un}`;
const fleche = (sens) => html`<svg aria-hidden="true" width="18" height="12" viewBox="0 0 18 12"><path d="${sens === 'jardin' ? 'M17 6H2M7 1 2 6l5 5' : 'M1 6h15M11 1l5 5-5 5'}" fill="none" stroke="currentColor" stroke-width="2.5"/></svg>`;
export function cote(valeur, options = COTES) {
  const t = libelle(options, valeur);
  if (valeur === 'jardin') return html`<span class="cote jardin">${fleche('jardin')}${t}</span>`;
  if (valeur === 'cour') return html`<span class="cote cour">${t}${fleche('cour')}</span>`;
  return html`<span class="${valeur ? '' : 'vide'}">${t}</span>`;
}
const etiquette = (e) => html`<span class="etiquette ${e}">${libelle(ETATS, e)}</span>`;
const averifier = (d) => (d.aVerifier ? html` <span class="averifier">À vérifier</span>` : '');
const estompe = (c, ids) => (c.focus && !(ids ?? []).includes(c.focus) ? 'estompe' : '');

export const nomsComediens = (c, ids) => (ids ?? []).map((id) => c.comedien(id)?.nom).filter(Boolean).join(', ');
export const nomsScenes = (c, ids) => {
  const liste = c.donnees.scenes.filter((s) => (ids ?? []).includes(s.id));
  return liste.map((s) => s.court).join(', ');
};
const scenesEnClair = (c, ids) => c.donnees.scenes.filter((s) => (ids ?? []).includes(s.id)).map((s) => s.nom).join(', ');

function tete(c, id, intro = '', actions = true) {
  const titre = PARTIES.find((p) => p[0] === id)[1];
  const edite = c.edition === id;
  return html`<div class="tete"><div><h2>${titre}</h2>${intro && html`<p class="doux">${intro}</p>`}</div>
    ${actions && html`<div class="actions">
      <button data-action="edition" data-id="${id}" aria-pressed="${String(edite)}" class="${edite ? 'plein' : ''}">${edite ? 'Terminer' : 'Modifier'}</button>
      <button data-action="imprimer" data-id="${id}">Imprimer</button></div>`}</div>`;
}
const ajouter = (c, partie, col, texte, plus = '') =>
  c.edition === partie && html`<button class="plein ajouter" data-action="ajouter" data-col="${col}" data-plus="${plus}">${texte}</button>`;
function outils(c, partie, col, d, i, n) {
  if (c.edition !== partie) return '';
  return html`<div class="outils"><button data-action="modifier" data-col="${col}" data-id="${d.id}" aria-label="Modifier ${d.nom ?? d.action ?? 'cette ligne'}">Modifier</button>
    ${n > 1 && html`<button data-action="monter" data-col="${col}" data-id="${d.id}" aria-label="Monter" ${i === 0 ? 'disabled' : ''}>↑</button><button data-action="descendre" data-col="${col}" data-id="${d.id}" aria-label="Descendre" ${i === n - 1 ? 'disabled' : ''}>↓</button>`}</div>`;
}
const vide = (t) => html`<p class="doux">${t}</p>`;

/** « Du 24 au 28 juin 2027 » */
export function periode(l) {
  if (!l.length) return '';
  const [a, b] = [l[0].id, l.at(-1).id];
  const fin = L.formater(b, { day: 'numeric', month: 'long', year: 'numeric' });
  if (a === b) return `Le ${fin}`;
  return `Du ${L.formater(a, a.slice(0, 7) === b.slice(0, 7) ? { day: 'numeric' } : { day: 'numeric', month: 'long' })} au ${fin}`;
}

export function infosPiece(c) {
  const p = c.piece;
  const prochain = L.prochainsCours(c.donnees.cours, p, c.auj, 1)[0];
  const infos = [
    ['Auteur', p.auteur], ['Traduction', p.traduction], ['Durée', p.duree], ['Lieu', p.lieu],
    ['Prochain cours', prochain && majuscule(L.formater(prochain.id))],
    ['Représentations', periode(L.representations(c.donnees.cours)) || 'Dates à fixer'],
  ].filter(([, v]) => v);
  return html`<h1>${p.titre || 'Hécube, pas Hécube'}</h1>${p.resume && html`<p class="resume">${p.resume}</p>`}
    <dl class="infos">${infos.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>
    <button class="clair" data-action="modifier" data-col="piece" data-id="piece">Modifier</button>`;
}

export function distribution(c) {
  const l = c.donnees.comediens;
  return html`${tete(c, 'distribution', 'Touchez un prénom pour le suivre dans toute la page.')}
    <div class="cartes">${l.map((d, i) => html`<div class="carte ${c.focus === d.id ? 'suivi' : estompe(c, [d.id])}">
      <h3><button class="prenom" data-action="suivre" data-id="${d.id}" aria-pressed="${String(c.focus === d.id)}">${d.nom}</button></h3>
      <p class="doux">${(d.personnages ?? []).join(', ') || 'Aucun personnage'}</p>${outils(c, 'distribution', 'comediens', d, i, l.length)}</div>`)}</div>
    ${ajouter(c, 'distribution', 'comediens', 'Ajouter un comédien')}`;
}

export function scenes(c) {
  const { comediens, scenes: l } = c.donnees;
  if (!l.length) return html`${tete(c, 'scenes')}${vide('Aucune scène.')}${ajouter(c, 'scenes', 'scenes', 'Ajouter une scène')}`;
  const rep = L.repetitions(c.donnees.cours, c.auj);
  return html`${tete(c, 'scenes', 'Case pleine : le comédien parle. Case vide cerclée : il est en scène sans parler.')}
    <div class="defile"><table class="grille"><thead><tr><th scope="col">Comédien</th>${l.map((s) => html`<th scope="col"><abbr title="${s.nom}">${s.court}</abbr></th>`)}</tr></thead>
    <tbody>${comediens.map((d) => html`<tr class="${estompe(c, [d.id])}"><th scope="row">${d.nom}</th>${l.map((s) => {
      const parle = s.parlent?.includes(d.id);
      const muet = !parle && s.muets?.includes(d.id);
      return html`<td>${(parle || muet) && html`<span role="img" class="${parle ? 'parle' : 'muet'}" aria-label="${parle ? 'parle' : 'présent sans parler'}"></span>`}</td>`;
    })}</tr>`)}</tbody></table></div>
    <div class="liste">${l.map((s, i) => html`<article class="scene ${estompe(c, L.necessaires(s))}">
      <h3>${s.nom}${s.titre && html` <span class="titre">${s.titre}</span>`}${averifier(s)}</h3>
      <div>${s.resume && html`<p>${s.resume}</p>`}<p>${nomsComediens(c, L.necessaires(s)) || 'Distribution à compléter'}</p>${s.note && html`<p class="note">${s.note}</p>`}</div>
      <p class="doux">${[s.page && `Page ${s.page}`, s.duree && `${s.duree} min`, rep[s.id] ? `Répétée ${rep[s.id].nombre} fois, dernière le ${L.formater(rep[s.id].derniere, { day: 'numeric', month: 'long' })}` : 'Jamais répétée'].filter(Boolean).join(' · ')}</p>
      ${outils(c, 'scenes', 'scenes', s, i, l.length)}</article>`)}</div>
    ${ajouter(c, 'scenes', 'scenes', 'Ajouter une scène')}`;
}

export function repeter(c) {
  const { comediens, scenes: l } = c.donnees;
  const r = L.classer(l, c.presents, c.avecMuets);
  const rep = L.repetitions(c.donnees.cours, c.auj);
  const nb = comediens.filter((d) => c.presents.includes(d.id)).length;
  const prochains = L.prochainsCours(c.donnees.cours, c.piece, c.auj, 6);
  const minutes = (e) => e.reduce((t, { scene }) => t + (Number(scene.duree) || 0), 0);
  const colonne = (cle, titre, sous, detail) => html`<div class="groupe ${cle}"><h3>${r[cle].length} ${titre}</h3><p class="doux">${sous}</p>
    <ul>${r[cle].map((e) => html`<li class="${estompe(c, L.necessaires(e.scene, c.avecMuets))}"><span class="nom">${e.scene.nom}</span><span class="doux">${detail(e)}</span></li>`)}</ul></div>`;
  const duree = minutes(r.jouables);
  return html`${tete(c, 'repeter', 'Cochez les présents, les scènes se rangent toutes seules.', false)}
    <p class="fort" id="nb-presents">Qui est là ? ${pluriel(nb, 'présent')} sur ${comediens.length}</p>
    <div class="puces" role="group" aria-labelledby="nb-presents">${comediens.map((d) => html`<button class="puce" data-action="present" data-id="${d.id}" aria-pressed="${String(c.presents.includes(d.id))}">${d.nom}</button>`)}</div>
    <div class="reglages"><button class="lien" data-action="tous">Tout le monde est là</button><button class="lien" data-action="personne">Tout décocher</button>
      <label><input type="checkbox" id="muets" data-action="muets" ${c.avecMuets ? 'checked' : ''}> Compter les présences muettes</label></div>
    <div class="groupes" aria-live="polite">
      ${colonne('jouables', r.jouables.length > 1 ? 'jouables' : 'jouable', duree ? `Tout le monde est là, ${duree} min en tout` : 'Tout le monde est là', (e) => html`${rep[e.scene.id] ? `vue le ${L.formater(rep[e.scene.id].derniere, { day: 'numeric', month: 'short' })}` : html`<span class="jamais">jamais répétée</span>`}${e.scene.note && e.scene.aVerifier && ', distribution à vérifier'}`)}
      ${colonne('presque', r.presque.length > 1 ? 'presque jouables' : 'presque jouable', 'Il manque une personne', (e) => `sans ${nomsComediens(c, e.manque)}`)}
      ${colonne('impossibles', r.impossibles.length > 1 ? 'impossibles' : 'impossible', 'Il manque au moins deux personnes', (e) => (e.vide ? 'distribution à compléter' : `sans ${nomsComediens(c, e.manque)}`))}
    </div>
    ${prochains.length > 0 && html`<div class="reporter"><label for="cours-cible">Reporter dans le cours du</label>
      <select id="cours-cible">${prochains.map((p) => html`<option value="${p.id}" ${p.id === c.coursCible ? 'selected' : ''}>${L.formater(p.id)}</option>`)}</select>
      <button class="plein" data-action="reporter">Reporter</button></div>`}`;
}

export function ficheDuCours(c, iso) {
  const f = L.coursDuJour(iso, c.donnees.cours, c.piece);
  const jour = majuscule(L.formater(iso));
  const conge = L.vacancesDuJour(iso, c.piece);
  if (!f) return html`<h3>${jour}</h3><p class="doux">${conge ? `${conge}, pas de cours.` : 'Rien de prévu.'}</p><button data-action="cours" data-id="${iso}">Ajouter un cours</button>`;
  const e = L.etatDuCours(f, c.auj);
  return html`<h3>${jour}</h3><p class="etat">${{ sans: 'Pas de cours', passe: 'Cours passé', prevu: 'Cours prévu', representation: 'Représentation' }[e]}</p>
    ${e !== 'sans' && html`<dl>${(f.heure || f.lieu) && html`<dt>Quand et où</dt><dd>${[f.heure, f.lieu].filter(Boolean).join(', ')}</dd>`}
      ${e !== 'representation' && html`<dt>${e === 'passe' ? 'Scènes répétées' : 'Scènes prévues'}</dt><dd>${scenesEnClair(c, f.scenes) || (e === 'passe' ? 'Non renseigné' : 'À choisir')}</dd>
      <dt>Présents</dt><dd>${nomsComediens(c, f.presents) || (e === 'passe' ? 'Non renseigné' : 'À cocher')}</dd>`}</dl>`}
    ${f.notes && html`<dl><dt>Notes</dt><dd class="lignes">${f.notes}</dd></dl>`}
    <button data-action="cours" data-id="${iso}">${e === 'passe' ? 'Noter ce qu’on a fait' : 'Modifier ce jour'}</button>`;
}

export function calendrier(c) {
  const [a, m] = c.mois.split('-').map(Number);
  const mois = [0, 1].map((n) => { const d = new Date(Date.UTC(a, m - 1 + n, 1, 12)); return [d.getUTCFullYear(), d.getUTCMonth() + 1]; });
  const passes = L.historique(c.donnees.cours, c.auj);
  const jouees = L.representations(c.donnees.cours);
  return html`<div class="tete"><div><h2>Calendrier</h2><p class="doux">Touchez un jour pour voir ou remplir sa fiche.</p></div>
      <div class="actions"><button data-action="mois" data-id="-1" aria-label="Mois précédent">←</button><button data-action="mois" data-id="0">Aujourd’hui</button><button data-action="mois" data-id="1" aria-label="Mois suivant">→</button><button data-action="imprimer" data-id="calendrier">Imprimer</button></div></div>
    <div class="mois">${mois.map(([an, mo]) => html`<div><h3>${majuscule(L.formater(`${an}-${String(mo).padStart(2, '0')}-01`, { month: 'long', year: 'numeric' }))}</h3>
      <div class="jours">${['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'].map((j) => html`<span class="doux entete">${j}</span>`)}
      ${L.grilleDuMois(an, mo).flat().map((iso) => {
        if (!iso) return html`<span></span>`;
        const f = L.coursDuJour(iso, c.donnees.cours, c.piece);
        const e = f ? L.etatDuCours(f, c.auj) : L.vacancesDuJour(iso, c.piece) ? 'vacances' : '';
        const mot = { sans: ', pas de cours', passe: ', cours passé', prevu: ', cours prévu', representation: ', représentation', vacances: ', vacances scolaires' }[e] ?? '';
        return html`<button class="jour ${e} ${iso === c.auj ? 'auj' : ''}" data-action="jour" data-id="${iso}" aria-pressed="${String(iso === c.jour)}" aria-label="${L.formater(iso)}${mot}">${Number(iso.slice(8))}</button>`;
      })}</div></div>`)}
      <div class="fiche" aria-live="polite">${ficheDuCours(c, c.jour)}</div></div>
    <p class="legende doux"><span><i class="passe"></i>Cours passé</span><span><i class="prevu"></i>Cours prévu</span><span><s>12</s> Pas de cours</span><span><i class="vacances"></i>Vacances scolaires</span><span><i class="representation"></i>Représentation</span></p>
    ${jouees.length > 0 && html`<h3>Représentations</h3><ul class="dates">${jouees.map((f) => html`<li><button class="lien" data-action="aller" data-id="${f.id}">${majuscule(L.formater(f.id))}</button>${[f.heure, f.lieu].filter(Boolean).map((x) => `, ${x}`).join('')}</li>`)}</ul>`}
    <h3>Historique</h3>${passes.length ? html`<div class="defile"><table><thead><tr><th scope="col">Cours</th><th scope="col">Scènes répétées</th><th scope="col">Présents</th><th scope="col">Notes</th></tr></thead>
    <tbody>${passes.map((f) => html`<tr class="${estompe(c, f.presents)}"><th scope="row"><button class="lien" data-action="cours" data-id="${f.id}">${majuscule(L.formater(f.id, { day: 'numeric', month: 'long', year: 'numeric' }))}</button></th><td>${scenesEnClair(c, f.scenes)}</td><td>${nomsComediens(c, f.presents)}</td><td class="lignes">${f.notes}</td></tr>`)}</tbody></table></div>` : vide('Aucun cours noté pour l’instant. Touchez un jour passé pour écrire ce que vous avez répété.')}`;
}

export function accessoires(c) {
  const l = c.donnees.accessoires;
  return html`${tete(c, 'accessoires')}${l.length ? html`<div class="defile"><table><thead><tr><th scope="col">Accessoire</th><th scope="col">Scènes</th><th scope="col">Qui</th><th scope="col">Place au début</th><th scope="col">État</th></tr></thead>
    <tbody>${l.map((d, i) => html`<tr class="${estompe(c, d.qui)}"><th scope="row">${d.nom}${averifier(d)}${d.notes && html`<span class="doux sous">${d.notes}</span>`}${outils(c, 'accessoires', 'accessoires', d, i, l.length)}</th><td>${nomsScenes(c, d.scenes)}</td><td>${nomsComediens(c, d.qui)}</td><td>${cote(d.place, PLACES)}</td><td>${etiquette(d.etat || 'trouver')}</td></tr>`)}</tbody></table></div>` : vide('Aucun accessoire.')}
    ${ajouter(c, 'accessoires', 'accessoires', 'Ajouter un accessoire')}`;
}

export function decors(c) {
  const l = c.donnees.decors;
  const noirs = L.conduiteParScene(c.donnees.scenes, c.donnees.conduite).flatMap((b) => b.transitions.filter((t) => t.sortent?.length || t.entrent?.length).map((t) => ({ t, scene: b.scene })));
  return html`${tete(c, 'decors')}${l.length ? html`<div class="defile"><table><thead><tr><th scope="col">Élément</th><th scope="col">Scènes</th><th scope="col">Position</th></tr></thead>
    <tbody>${l.map((d, i) => html`<tr><th scope="row">${d.nom}${averifier(d)}${d.notes && html`<span class="doux sous">${d.notes}</span>`}${outils(c, 'decors', 'decors', d, i, l.length)}</th><td>${nomsScenes(c, d.scenes)}</td><td>${cote(d.position, POSITIONS)}</td></tr>`)}</tbody></table></div>` : vide('Aucun décor.')}
    ${noirs.length > 0 && html`<h3 class="espace">Changements entre les scènes</h3>${noirs.map(({ t, scene }) => blocTransition(c, t, scene, false))}`}
    ${ajouter(c, 'decors', 'decors', 'Ajouter un élément')}`;
}

export function sceneSuivante(c, scene) {
  return c.donnees.scenes[c.donnees.scenes.findIndex((s) => s.id === scene.id) + 1];
}
export function titreTransition(c, t, scene) {
  const suite = sceneSuivante(c, scene);
  const vers = suite ? `, de ${scene.nom} à ${suite.nom}` : ' final';
  return t.type === 'noir' ? `Noir${suite && t.duree ? `, ${t.duree} secondes` : ''}${vers}` : `Enchaînement sans noir${vers}`;
}
function blocTransition(c, t, scene, avecOutils = true) {
  const col = (titre, v) => (v?.length ? html`<div><p class="doux">${titre}</p>${v.map((x) => html`<p class="fort">${x}</p>`)}</div>` : '');
  return html`<div class="noir"><h4>${titreTransition(c, t, scene)}${averifier(t)}</h4>
    <div class="colonnes">${col('Repère', t.repere && [t.repere])}${col('Sort', t.sortent)}${col('Entre', t.entrent)}${col('Se met en place', t.place)}${col('Musique', t.musique && [t.musique])}${col('Repère de fin', t.repereFin && [t.repereFin])}</div>
    ${avecOutils && outils(c, 'conduite', 'conduite', { ...t, nom: 'ce noir' }, 0, 1)}</div>`;
}

export function conduite(c) {
  const { scenes: ls, conduite: lc } = c.donnees;
  const alertes = L.incoherences(ls, lc);
  const no = L.numeroter(ls, lc);
  const edite = c.edition === 'conduite';
  return html`${tete(c, 'conduite', 'Vu du public, jardin est à gauche et cour à droite.')}
    ${alertes.length > 0 && html`<p class="alerte">${pluriel(alertes.length, 'point')} à regarder dans les entrées et sorties, ${alertes.length > 1 ? 'signalés' : 'signalé'} plus bas.</p>`}
    ${L.conduiteParScene(ls, lc).map(({ scene, lignes, transitions }) => html`<section class="bloc"><h3>${scene.nom}${scene.titre && html` <span class="titre">${scene.titre}</span>`}</h3>
      ${lignes.length ? html`<div class="defile"><table class="conduite"><thead><tr><th scope="col">N°</th><th scope="col">Repère</th><th scope="col">Action</th><th scope="col">Qui</th><th scope="col">Côté</th></tr></thead>
      <tbody>${lignes.map((d, i) => html`<tr class="${estompe(c, d.qui)}"><th scope="row">${no[d.id]}</th><td>${d.repere}</td><td><span class="fort">${d.action || libelle(TYPES, d.type)}</span>${averifier(d)}
        ${alertes.filter((a) => a.ligne === d.id).map((a) => html`<span class="alerte sous">${c.comedien(a.comedien)?.nom} ${a.probleme}</span>`)}${outils(c, 'conduite', 'conduite', d, i, lignes.length)}</td><td>${nomsComediens(c, d.qui)}</td><td>${d.type === 'musique' ? 'Musique' : cote(d.cote)}</td></tr>`)}</tbody></table></div>` : vide('Aucune ligne.')}
      ${edite && html`<button data-action="ajouter" data-col="conduite" data-plus="${scene.id}">Ajouter une ligne</button>`}
      ${transitions.length ? transitions.map((t) => blocTransition(c, t, scene)) : html`<p class="transition doux">${sceneSuivante(c, scene) ? 'Passage à la scène suivante : à définir' : 'Fin du spectacle : à définir'}${edite && html` <button data-action="ajouter" data-col="conduite" data-plus="${scene.id}" data-type="noir">Décrire le noir</button>`}</p>`}
    </section>`)}`;
}
