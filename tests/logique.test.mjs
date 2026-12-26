import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logique.js';

const s = (id, ordre, parlent, plus = {}) => ({ id, ordre, parlent, ...plus });

test('classe les scènes selon le nombre d’absents', () => {
  const r = L.classer([s('a', 1, ['x', 'y']), s('b', 2, ['x', 'z']), s('c', 3, ['z', 'w']), s('d', 4, [])], ['x', 'y']);
  assert.deepEqual(r.jouables.map((e) => e.scene.id), ['a']);
  assert.deepEqual(r.presque.map((e) => [e.scene.id, e.manque]), [['b', ['z']]]);
  assert.deepEqual(r.impossibles.map((e) => e.scene.id), ['c', 'd']);
});
test('les présences muettes comptent, sauf si on les ignore', () => {
  const sc = s('a', 1, ['x'], { muets: ['y'] });
  assert.deepEqual(L.absents(sc, ['x']), ['y']);
  assert.deepEqual(L.absents(sc, ['x'], false), []);
});
test('un groupe joue à partir de son minimum', () => {
  const sc = s('a', 1, ['p', 'c1', 'c2', 'c3', 'c4'], { groupe: ['c1', 'c2', 'c3', 'c4'], groupeMin: 3 });
  assert.deepEqual(L.absents(sc, ['p', 'c1', 'c2', 'c3']), []);
  assert.deepEqual(L.absents(sc, ['c1', 'c2', 'c3']), ['p']);
  assert.deepEqual(L.absents(sc, ['p', 'c1', 'c2']), ['c3', 'c4']);
  assert.deepEqual(L.absents({ ...sc, groupeMin: null }, ['p', 'c1', 'c2', 'c3']), ['c4']);
});
test('cours hebdomadaire, vacances et cours exceptionnel', () => {
  const piece = { jourCours: 2, debutSaison: '2026-12-01', finSaison: '2027-06-30' };
  const cours = [{ id: '2026-12-29', etat: 'sans' }, { id: '2027-01-09', etat: 'cours' }];
  assert.equal(L.coursDuJour('2026-12-22', cours, piece).automatique, true);
  assert.equal(L.coursDuJour('2026-12-23', cours, piece), null);
  assert.equal(L.coursDuJour('2026-11-24', cours, piece), null);
  assert.equal(L.coursDuJour('2026-12-22', cours, {}), null);
  assert.deepEqual(L.prochainsCours(cours, piece, '2026-12-26', 3).map((c) => c.id), ['2027-01-05', '2027-01-09', '2027-01-12']);
});
test('vacances scolaires et représentations', () => {
  const piece = { jourCours: '2', zone: 'C', finSaison: '2027-06-23' };
  const cours = [{ id: '2027-01-05', etat: 'sans' }, { id: '2027-01-31', etat: 'cours' }, { id: '2027-06-24', etat: 'representation' }];
  const dates = L.prochainsCours(cours, piece, '2026-12-26', 40).map((c) => c.id);
  assert.deepEqual(dates.slice(0, 7), ['2027-01-12', '2027-01-19', '2027-01-26', '2027-01-31', '2027-02-02', '2027-02-23', '2027-03-02']);
  assert.equal(dates.at(-1), '2027-06-22');
  assert.ok(!dates.includes('2027-04-06') && dates.includes('2027-04-20'));
  assert.equal(L.vacancesDuJour('2027-01-04', piece), '');
  assert.equal(L.vacancesDuJour('2027-02-23', { zone: 'A' }), 'Vacances d’hiver');
  assert.equal(L.vacancesDuJour('2026-12-29', {}), '');
  assert.equal(L.coursDuJour('2027-02-09', [{ id: '2027-02-09', etat: 'cours' }], piece).etat, 'cours');
  assert.deepEqual(L.historique(cours, '2027-12-01').map((c) => c.id), ['2027-01-31']);
  assert.equal(L.representations(cours).length, 1);
});
test('dimanche (jour 0) est un jour de cours valable', () => {
  assert.ok(L.coursDuJour('2026-12-27', [], { jourCours: 0 }));
});
test('compte seulement les répétitions passées', () => {
  const cours = [
    { id: '2026-12-01', etat: 'cours', scenes: ['a'] }, { id: '2026-12-15', etat: 'cours', scenes: ['a', 'b'] },
    { id: '2026-12-08', etat: 'sans', scenes: ['a'] }, { id: '2027-01-05', etat: 'cours', scenes: ['a'] },
  ];
  assert.deepEqual(L.repetitions(cours, '2026-12-26'), { a: { nombre: 2, derniere: '2026-12-15' }, b: { nombre: 1, derniere: '2026-12-15' } });
});
test('dates', () => {
  assert.equal(L.ajouterJours('2027-03-27', 2), '2027-03-29');
  assert.equal(L.formater('2026-12-01'), 'mardi 1er décembre');
  assert.equal(L.formater('2026-12-11'), 'vendredi 11 décembre');
  assert.equal(L.formater('2026-12-21'), 'lundi 21 décembre');
  const g = L.grilleDuMois(2027, 1);
  assert.equal(g[0][4], '2027-01-01');
  assert.equal(g.flat().filter(Boolean).length, 31);
});
test('signale les entrées et sorties incohérentes', () => {
  const sc = [s('a', 1, []), s('b', 2, [])];
  const l = (id, ordre, type, cote, scene = 'a') => ({ id, scene, ordre, type, cote, qui: ['x'] });
  const p = (lignes) => L.incoherences(sc, lignes).map((i) => i.ligne);
  assert.deepEqual(p([l('1', 1, 'sortie', 'cour')]), ['1']);
  assert.deepEqual(p([l('1', 1, 'entree', 'cour'), l('2', 2, 'entree', 'cour')]), ['2']);
  assert.deepEqual(p([l('1', 1, 'entree', 'cour'), l('2', 2, 'sortie', 'cour'), l('3', 3, 'entree', 'jardin')]), ['3']);
  assert.deepEqual(p([l('1', 1, 'entree', 'cour'), l('2', 2, 'sortie', 'cour'), l('3', 3, 'entree', 'cour')]), []);
  assert.deepEqual(p([l('n', 9, 'noir'), l('2', 1, 'sortie', 'cour', 'b')]), []);
});
test('numérote les noirs à la fin de leur scène', () => {
  const lignes = [{ id: 'n', scene: 'a', type: 'noir', ordre: 0 }, { id: 'l', scene: 'a', type: 'entree', ordre: 5 }, { id: 'm', scene: 'b', type: 'entree', ordre: 1 }];
  assert.deepEqual(L.numeroter([s('a', 1), s('b', 2)], lignes), { l: 1, n: 2, m: 3 });
});
test('CSV sûr et lisible par Excel', () => {
  assert.equal(L.csv(['a', 'b'], [['x;y', '=1+1'], ['d"e', null]]), '\uFEFFa;b\r\n"x;y";\'=1+1\r\n"d""e";');
});
test('refuse une sauvegarde abîmée', () => {
  assert.throws(() => L.lireSauvegarde('nope'), /pas une sauvegarde/);
  assert.throws(() => L.lireSauvegarde('{"format":"bonitamari-1","donnees":{"scenes":[{"id":"../x"}]}}'), /abîmée/);
  assert.equal(L.lireSauvegarde('{"format":"bonitamari-1","donnees":{}}').scenes.length, 0);
});
