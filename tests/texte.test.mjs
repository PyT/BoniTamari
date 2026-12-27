import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../js/texte.js';

const aller = (t) => T.ecrireLignes(T.lignes(t));
test('relit ce qu’il écrit', () => {
  for (const t of ['- a\n  - **b** et _c_\n- d', 'intro\n- **gras _et italique_**', '- 2 \\* 3 \\_ \\\\ fin']) assert.equal(aller(t), t);
  assert.equal(aller('\n- \n  \n- a\n'), '- a');
});
test('ne saute pas de niveau', () => {
  assert.equal(aller('    - a\n      - b'), '- a\n  - b');
});
test('affiche des listes imbriquées et échappe le HTML', () => {
  assert.equal(T.versHtml('- a\n  - b\n- <script>').toString(), '<ul><li>a<ul><li>b</li></ul></li><li>&lt;script&gt;</li></ul>');
  assert.equal(T.versHtml('x\n- **y**').toString(), '<p>x</p><ul><li><b>y</b></li></ul>');
});
test('repère un prénom en mot entier, avec ou sans accent', () => {
  const c = (t, n) => T.cite(T.lignes(t)[0], n);
  assert.ok(c('- Zoe entre', 'Zoé') && c('- la lettre de **Zoé**.', 'Zoé') && c('- Al, Bo', 'Al'));
  assert.ok(!c('- Alba entre', 'Al') && !c('- Zoé-Lou', 'Zoé') && !c('- zoé', 'Zoé') && !c('- a', ''));
  assert.match(T.versHtml('- Al\n- Bo', 'Al').toString(), /<li><mark>Al<\/mark><\/li><li>Bo/);
});
test('texte clair pour les tableurs', () => {
  assert.equal(T.enClair('- **a**\n  - b'), '• a\n   • b');
});
