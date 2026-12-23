// Estrae i testi traducibili da index.html e li sostituisce con le traduzioni.
// I testi sono individuati con l'albero sintattico (acorn), non con espressioni regolari sul codice:
// una catena 'a '+x+' b' o un template `a ${x} b` diventa un solo testo «a {0} b».
const acorn = require('acorn');
const PO = '\uE000', PC = '\uE001';               // delimitano i segnaposto nel testo appiattito
const ATTR = /(\s(?:title|aria-label|placeholder|alt|label|data-tip)=")([^"]*)(")/g;
const INLINE = /^<\/?(?:b|i|em|strong|sub|sup)(?:\s[^>]*)?>$/i;
const VOIDINL = /^<\/?(?:b|i|em|strong|sub|sup)\b/i;
const LETTERS = /[A-Za-zÀ-ÿ]{2,}/;

const strip = s => s.replace(/\uE000\d+\uE001/g, ' ').replace(/<[^>]*>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\\u[0-9a-f]{4}/gi, ' ');
const hasText = s => LETTERS.test(strip(s));

// Divide un testo appiattito in segmenti: {raw} resta com'è, {t} va tradotto.
function segment(flat) {
  const out = [];
  const pushText = s => {
    // toglie spazi, punteggiatura isolata, segnaposto e tag in linea ai bordi
    const lead = /^(?:\s|&nbsp;)*/.exec(s)[0]; let core = s.slice(lead.length);
    const tail = /(?:\s|&nbsp;)*$/.exec(core)[0]; core = core.slice(0, core.length - tail.length);
    if (lead) out.push({ raw: lead });
    if (core) out.push(hasText(core) ? { t: core } : { raw: core });
    if (tail) out.push({ raw: tail });
  };
  const pushTag = s => {
    let last = 0, m; ATTR.lastIndex = 0;
    while ((m = ATTR.exec(s))) { out.push({ raw: s.slice(last, m.index) + m[1] }); if (m[2]) pushText(m[2]); last = m.index + m[0].length - m[3].length; }
    out.push({ raw: s.slice(last) });
  };
  let rest = flat;
  // inizio dentro un tag: …">testo   (il pezzo prima apparteneva a un'altra stringa)
  const g = rest.indexOf('>'), l = rest.indexOf('<');
  if (g >= 0 && (l < 0 || g < l) && /^[^\s<]*"|^\s[a-z-]+=|^>/.test(rest)) { pushTag(rest.slice(0, g + 1)); rest = rest.slice(g + 1); }
  let buf = '';
  while (rest) {
    const a = rest.search(/<[a-z\/!]/i);
    if (a < 0) { buf += rest; break; }
    buf += rest.slice(0, a); rest = rest.slice(a);
    const e = rest.indexOf('>');
    const tag = e < 0 ? rest : rest.slice(0, e + 1);
    rest = rest.slice(tag.length);
    if (INLINE.test(tag) && !/title=|aria-label=/.test(tag)) buf += tag;
    else { if (buf) pushText(buf); buf = ''; pushTag(tag); }
  }
  if (buf) pushText(buf);
  return out;
}
// chiave: segnaposto rinumerati da {0} in ordine di comparsa
function keyOf(t) {
  const map = []; const key = t.replace(/\uE000(\d+)\uE001/g, (_, n) => { let i = map.indexOf(n); if (i < 0) { i = map.length; map.push(n); } return '{' + i + '}'; });
  return { key, map };
}
const unkey = (s, map) => s.replace(/\{(\d+)\}/g, (_, i) => { if (map[i] === undefined) throw Error('segnaposto {' + i + '} inesistente: ' + s); return PO + map[i] + PC; });

/* ---- JavaScript ---- */
const SKIPCALL = /(?:^|\.)(?:\$|getElementById|querySelector|querySelectorAll|closest|matches|createElement|createElementNS|addEventListener|removeEventListener|getItem|setItem|removeItem|getAttribute|removeAttribute|hasAttribute|toggleAttribute|getPropertyValue|setProperty|cv|matchMedia|getContext|createTreeWalker|dispatchEvent|getExtension|parse|has|jget|jset)$/;
const isStr = n => n.type === 'Literal' && typeof n.value === 'string' || n.type === 'TemplateLiteral';
function chain(n) { return n.type === 'BinaryExpression' && n.operator === '+' ? [...chain(n.left), n.right] : [n]; }

function scanScript(code, off, visit) {
  const ast = acorn.parse(code, { ecmaVersion: 'latest' });
  const src = n => code.slice(n.start, n.end);
  const simple = n => /^(Identifier|MemberExpression|CallExpression|Literal|TemplateLiteral|ThisExpression|ArrayExpression)$/.test(n.type);
  function kids(n) { const r = []; for (const k in n) { if (k === 'type' || k === 'start' || k === 'end') continue; const v = n[k]; if (Array.isArray(v)) v.forEach(x => x && x.type && r.push(x)); else if (v && typeof v.type === 'string') r.push(v); } return r.sort((a, b) => a.start - b.start); }
  function unit(n, parts, tpl, parent) { // parts: stringhe o nodi
    const exprs = []; let flat = '';
    parts.forEach(p => { if (typeof p === 'string') flat += p; else { flat += PO + exprs.length + PC; exprs.push(p); } });
    visit({ start: n.start + off, end: n.end + off, flat, exprs, tpl, node: n, parent, src, simple, off });
    exprs.forEach(e => walk(e, n));
  }
  function walk(n, parent) {
    if (n.type === 'CallExpression' && n.arguments.length && SKIPCALL.test(src(n.callee).slice(-40))) { walk(n.callee, n); n.arguments.slice(/setItem|setProperty/.test(src(n.callee).slice(-12)) ? 1 : 0).forEach(a => { if (!(a.type === 'Literal')) walk(a, n); }); return; }
    if (n.type === 'CallExpression' && /(classList\.\w+|\.setAttribute|Attribute)$/.test(src(n.callee).slice(-40))) {
      const c = src(n.callee); walk(n.callee, n);
      if (/classList/.test(c)) { n.arguments.slice(1).forEach(a => walk(a, n)); return; }
      const nm = n.arguments[0] && n.arguments[0].value; if (/^(title|aria-label|placeholder|alt|label|content|aria-valuetext)$/.test(nm)) walk(n.arguments[1], n); else if (n.arguments[1] && n.arguments[1].type !== 'Literal') walk(n.arguments[1], n); return;
    }
    if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && n.callee.property.name === 'split' && isStr(n.callee.object)) return; // elenchi di parole per l'analisi dei versi
    if (n.type === 'CallExpression' && n.callee.name === 'cv') return; // nomi dei colori CSS
    if (n.type === 'Property' && !n.computed && n.value.type === 'Literal' && /^(id|p)$/.test(n.key.name) && !/\s/.test(n.value.value)) return; // identificativi: id del giro, giro di una sezione
    if (n.type === 'Property' && !n.computed) { walk(n.value, n); return; }
    if (n.type === 'MemberExpression') { walk(n.object, n); if (n.computed && n.property.type !== 'Literal') walk(n.property, n); return; }
    if (n.type === 'BinaryExpression' && n.operator !== '+') { [n.left, n.right].forEach(x => { if (!(x.type === 'Literal')) walk(x, n); }); return; }
    if (n.type === 'SwitchCase') { n.consequent.forEach(x => walk(x, n)); return; }
    if (n.type === 'AssignmentExpression' && n.left.type === 'MemberExpression' && /\.(className|type|id|value|href|download|cssText|fillStyle|strokeStyle|font|responseType)$|\.style\.\w+$/.test(src(n.left)) && n.right.type === 'Literal') { walk(n.left, n); return; }
    if (n.type === 'ArrayExpression' && n.elements.length >= 3 && n.elements.slice(0, 3).every(Boolean) && isStr(n.elements[0]) && isStr(n.elements[1]) && n.elements[2].type === 'Literal' && typeof n.elements[2].value === 'number' && n.elements[2].value > 1000 && n.elements.length < 10) { n.elements.slice(3).forEach(x => x && walk(x, n)); return; } // [titolo, autore, anno, nota]
    if (n.type === 'BinaryExpression') {
      const c = chain(n); let i = c.findIndex(isStr);
      if (i >= 0) {
        // gli operandi prima della prima stringa restano insieme: potrebbero essere somme di numeri
        const parts = [];
        if (i > 1) { let p = n; for (let k = 0; k < c.length - i; k++) p = p.left; parts.push(p); } else if (i === 1) parts.push(c[0]);
        c.slice(i).forEach(x => { if (x.type === 'Literal' && typeof x.value === 'string') parts.push(x.value); else if (x.type === 'TemplateLiteral') x.quasis.forEach((q, k) => { parts.push(q.value.cooked); if (x.expressions[k]) parts.push(x.expressions[k]); }); else parts.push(x); });
        return unit(n, parts, false, parent);
      }
    }
    if (n.type === 'Literal') { if (typeof n.value === 'string') unit(n, [n.value], false, parent); return; }
    if (n.type === 'TaggedTemplateExpression') { n.quasi.expressions.forEach(x => walk(x, n)); return; }
    if (n.type === 'TemplateLiteral') { const parts = []; n.quasis.forEach((q, k) => { parts.push(q.value.cooked); if (n.expressions[k]) parts.push(n.expressions[k]); }); return unit(n, parts, true, parent); }
    kids(n).forEach(k => walk(k, n));
  }
  walk(ast, null);
}
const q1 = s => "'" + s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/[\u0000-\u001f\u2028\u2029]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')).replace(/<\/script/gi, '<\\/script') + "'";
const qt = s => s.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${').replace(/\r/g, '\\r').replace(/[\u0000-\u0009\u000b-\u001f\u2028\u2029]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')).replace(/<\/script/gi, '<\\/script');
// ricompone il codice dal testo appiattito; ex(i) dà il codice (già tradotto) dell'espressione i
function emit(u, flat, ex) {
  const toks = flat.split(/\uE000(\d+)\uE001/);
  if (u.tpl) return '`' + toks.map((t, i) => i % 2 ? '${' + ex(+t) + '}' : qt(t)).join('') + '`';
  const out = []; toks.forEach((t, i) => { if (i % 2) out.push(u.simple(u.exprs[+t]) ? ex(+t) : '(' + ex(+t) + ')'); else if (t) out.push(q1(t)); });
  if (!out.length) return "''";
  if (toks[0] === '' && toks.length > 1 && !(u.exprs.length && toks[1] === '0' && u.flat.startsWith(PO + '0' + PC) && toks[2])) out.unshift("''");
  return out.join('+');
}
module.exports = { segment, keyOf, unkey, scanScript, emit, hasText, PO, PC, INLINE, VOIDINL };
