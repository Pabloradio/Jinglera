// Extracts the visible Spanish texts from the Jinglera code (literals, concatenations and templates).
// Usage: python3 tools/build.py && node i18n/extract.js index.html out.json   (needs acorn and acorn-walk)
// Reads the app's whole script from the built page (src/app/*.js joined in build order).
const fs = require('fs');
const acorn = require('acorn');
const walk = require('acorn-walk');
const html = fs.readFileSync(process.argv[2], 'utf8');
const js = html.match(/<script id="jg-script">([\s\S]*?)<\/script>/)[1];
const jsClean = js.replace(/\/\*I18N-START\*\/[\s\S]*?\/\*I18N-END\*\//, '{}');
const ast = acorn.parse(jsClean, { ecmaVersion: 2022, sourceType: 'script' });
const out = new Map();
const PH = '\u0001';
const looksHuman = t => {
  const core = t.replace(/\{\d+\}/g, '').trim();
  if (!/[A-Za-zÁÉÍÓÚáéíóúñÑ]{2,}/.test(core)) return false;
  if (/^(https?:|audio\/|text\/|application\/|image\/)/.test(core)) return false;
  if (/[{}=]|=>|\bfunction\b|\$\(|^[#.\[]|^[a-z]+[A-Z]\w*$/.test(core) || (/;/.test(core) && !/\s\S+\s/.test(core))) return false;
  if (/^[a-z0-9_:-]+$/.test(core) && !/[áéíóúñ]/.test(core)) return false;   // identifiers
  if (/^[A-Z0-9_]+$/.test(core) && core.length < 4) return false;
  if (/^(Segoe|Roboto|Consolas|Georgia|ui-monospace|system-ui|Arial|Inter)/.test(core)) return false;
  return /\s/.test(core) || /[áéíóúñ¿¡«»…ÁÉÍÓÚÑ]/.test(core) || /^[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+[.:…]?$/.test(core) || /^[A-ZÁÉÍÓÚÑ]{4,}$/.test(core);
};
function addSegments(text, where) {
  // splits on HTML tags and on placeholders that fill a whole segment; numbers them {n}
  const attrs = [...text.matchAll(/\b(?:title|placeholder|aria-label|data-info)="([^"]*)"/g)].map(m => m[1]);
  const pieces = text.replace(/<[^>]*>/g, '\u0002').split('\u0002').concat(attrs);
  for (let piece of pieces) {
    piece = piece.replace(/&nbsp;/g, ' ');
    let n = 0;
    const seg = piece.replace(new RegExp(PH, 'g'), () => '{' + (++n) + '}').replace(/\s+/g, ' ').trim();
    if (!seg || !looksHuman(seg)) continue;
    if (!out.has(seg)) out.set(seg, where);
  }
}
function flatten(node, parts) {
  if (node.type === 'BinaryExpression' && node.operator === '+') { flatten(node.left, parts); flatten(node.right, parts); }
  else if (node.type === 'Literal' && typeof node.value === 'string') parts.push(node.value);
  else if (node.type === 'TemplateLiteral') parts.push(templateText(node));
  else parts.push(PH);
}
function templateText(node) {
  let s = '';
  node.quasis.forEach((q, i) => { s += q.value.cooked; if (i < node.expressions.length) s += PH; });
  return s;
}
walk.fullAncestor(ast, (node, state, ancestors) => {
  const parent = ancestors[ancestors.length - 2];
  if (node.type === 'BinaryExpression' && node.operator === '+') {
    if (parent && parent.type === 'BinaryExpression' && parent.operator === '+') return;
    const parts = []; flatten(node, parts);
    if (parts.some(p => p !== PH)) addSegments(parts.join(''), node.start);
  } else if (node.type === 'TemplateLiteral') {
    if (parent && parent.type === 'BinaryExpression' && parent.operator === '+') return;
    addSegments(templateText(node), node.start);
  } else if (node.type === 'Literal' && typeof node.value === 'string') {
    if (parent && parent.type === 'BinaryExpression' && parent.operator === '+') return;
    if (parent && parent.type === 'Property' && parent.key === node) return;
    if (parent && (parent.type === 'BinaryExpression' && /[=!]==?/.test(parent.operator))) return;
    addSegments(node.value, node.start);
  }
});
// static HTML texts outside the script (none: the app is rendered from JS)
const keys = [...out.keys()];
fs.writeFileSync(process.argv[3], JSON.stringify(keys, null, 1));
console.log(keys.length, 'texts');
