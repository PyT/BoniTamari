// Gabarits HTML : toute valeur insérée est échappée, sauf un autre gabarit.
class Brut {
  constructor(t) { this.t = t; }
  toString() { return this.t; }
}
const ECHAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const texte = (v) => {
  if (v === null || v === undefined || v === false || v === true) return '';
  if (v instanceof Brut) return v.t;
  if (Array.isArray(v)) return v.map(texte).join('');
  return String(v).replace(/[&<>"']/g, (c) => ECHAP[c]);
};
export const html = (morceaux, ...valeurs) =>
  new Brut(morceaux.reduce((r, m, i) => r + texte(valeurs[i - 1]) + m));
