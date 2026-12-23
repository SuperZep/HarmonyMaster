#!/usr/bin/env node
// Genera en.html, fr.html, es.html, de.html e i rispettivi manifest da index.html (che resta la sola sorgente).
// Uso: cd i18n && npm install && npm run build
// Le traduzioni stanno in i18n/<lingua>.json, con il testo italiano come chiave.
// Il comando elenca i testi nuovi senza traduzione (restano in italiano) e quelli che non servono più.
const fs = require('fs'), path = require('path');
const L = require('./lib.js');
const ROOT = path.join(__dirname, '..'), SITE = 'https://superzep.github.io/HarmonyMaster/';
const LANGS = { en: 'en_GB', fr: 'fr_FR', es: 'es_ES', de: 'de_DE' };
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const skip = new Set(JSON.parse(fs.readFileSync(path.join(__dirname, 'skip.json'), 'utf8')));

// parole che nel codice sono anche identificatori: come stringa intera non si toccano
const IDS = new Set(['tensione', 'energia', 'ballata', 'canta', 'percorso', 'testo', 'giro', 'giri', 'accordi']);
// testi confrontati nel codice con ===: vanno tradotti anche lì
const COMPARED = ['fuori estensione', 'tutte nella stessa direzione', 'tastiera'];
// la stessa parola con due significati: conta l'elenco in cui si trova
function contextKey(u) {
  const a = u.parent;
  if (!a || a.type !== 'ArrayExpression' || !a.elements[0]) return null;
  const first = a.elements[0].value, second = a.elements[1] && a.elements[1].value;
  if (u.flat === 'Italiano' && first === 'it' && a.elements.length === 3) return 'Italiano (menu)';
  if (u.flat === 'piano' && first === 'tronco') return 'piano (verso)';
  if (u.flat === 'sdrucciola' && first === 'tronca') return 'sdrucciola (parola)';
  if (u.flat === 'fondamentale' && second === '1° rivolto') return 'fondamentale (posizione)';
  return null;
}
const codeish = k => !/[ À-ÿ]/.test(k) && /^[-a-z0-9_.:#\[\]="'>()@\/*,%{}]+$/.test(k);
const NB = '\u00a0';
function frenchSpaces(s) { // spazio insecabile prima di : ; ! ? » % e dopo «, fuori dai tag
  return s.split(/(<[^>]*>)/).map((p, i) => i % 2 ? p : p.replace(/ ([:;!?»%])/g, NB + '$1').replace(/« /g, '«' + NB)).join('');
}

function build(lang) {
  const dict = JSON.parse(fs.readFileSync(path.join(__dirname, lang + '.json'), 'utf8'));
  const missing = new Set(), used = new Set();
  const look = key => {
    if (!Object.prototype.hasOwnProperty.call(dict, key)) return null;
    used.add(key); return lang === 'fr' ? frenchSpaces(dict[key]) : dict[key];
  };
  // traduce un testo appiattito; restituisce null se non cambia niente
  const translate = (flat, whole) => {
    let changed = false;
    const out = L.segment(flat).map(s => {
      if (s.raw !== undefined) return s.raw;
      const { key, map } = L.keyOf(s.t);
      if (whole && s.t === flat && IDS.has(key)) return s.t;
      const v = look(key);
      if (v === null) { if (!skip.has(key) && !codeish(key) && !/^[PMm]:/.test(key)) missing.add(key); return s.t; }
      changed = true; return L.unkey(v, map);
    }).join('');
    return changed ? out : null;
  };
  // sostituisce le unità in un pezzo di codice, anche annidate
  const script = code => {
    const edits = [];
    L.scanScript(code, 0, u => {
      const ck = contextKey(u);
      const flat = ck ? look(ck) : translate(u.flat, true);
      if (flat !== null) edits.push({ start: u.start, end: u.end, u, flat });
    });
    edits.sort((a, b) => a.start - b.start || b.end - a.end);
    const render = (from, to, skipEdit) => {
      let out = '', pos = from;
      for (const e of edits) {
        if (e === skipEdit || e.start < pos || e.end > to || e.start < from) continue;
        if (skipEdit && e.start === skipEdit.start && e.end === skipEdit.end) continue;
        out += code.slice(pos, e.start) + L.emit(e.u, e.flat, i => render(e.u.exprs[i].start, e.u.exprs[i].end, e));
        pos = e.end;
      }
      return out + code.slice(pos, to);
    };
    let js = render(0, code.length, null);
    COMPARED.forEach(w => { const v = look(w); if (v) js = js.replace(new RegExp("([=!]==)'" + w + "'", 'g'), (_, op) => op + JSON.stringify(v)); });
    return js;
  };

  // testata: attributi content e titolo
  const b0 = html.indexOf('<body>');
  let head = html.slice(0, b0).replace(/(<meta (?:name|property)="(?:apple-mobile-web-app-title|description|og:site_name|og:title|og:description|og:image:alt|twitter:title|twitter:description|twitter:image:alt|claude:search)" content=")([^"]*)"/g, (m, a, t) => { const v = look(t); if (v === null) { missing.add(t); return m; } return a + v.replace(/"/g, '&quot;') + '"'; })
    .replace(/<title>([^<]*)<\/title>/, (m, t) => '<title>' + (look(t) || t) + '</title>');
  const must = (s, a, b) => { if (!s.includes(a)) throw Error('manca in index.html: ' + a); return s.replace(a, b); };
  head = must(head, '<html lang="it">', '<html lang="' + lang + '">');
  head = must(head, 'content="it_IT"', 'content="' + LANGS[lang] + '"');
  head = must(head, '<meta property="og:url" content="' + SITE + '">', '<meta property="og:url" content="' + SITE + lang + '.html">');
  head = must(head, "var here='it'", "var here='" + lang + "'");
  head = must(head, "var LANG='it'", "var LANG='" + lang + "'");

  // corpo: HTML e script
  const parts = html.slice(b0).split(/(<script\b[^>]*>[\s\S]*?<\/script>)/);
  const body = parts.map((p, i) => {
    if (i % 2 === 0) { const t = translate(p, false); return t === null ? p : t; }
    const m = /^(<script\b[^>]*>)([\s\S]*)(<\/script>)$/.exec(p);
    return m[2].trim() && !/type="application\/json"/.test(m[1]) ? m[1] + script(m[2]) + m[3] : p;
  }).join('');
  const note = '<!-- Generato da i18n/build.js a partire da index.html: non modificare a mano -->\n';
  fs.writeFileSync(path.join(ROOT, lang + '.html'), head.replace('<head>\n', '<head>\n' + note) + body);

  const mf = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8'));
  for (const k of ['name', 'short_name', 'description']) mf[k] = look(mf[k]) || mf[k];
  mf.lang = lang; mf.start_url = './' + lang + '.html';
  fs.writeFileSync(path.join(ROOT, 'manifest.' + lang + '.webmanifest'), JSON.stringify(mf, null, 2) + '\n');
  return { missing: [...missing], unused: Object.keys(dict).filter(k => !used.has(k)) };
}

let bad = 0;
for (const lang of Object.keys(LANGS)) {
  const r = build(lang);
  console.log(`${lang}.html: ${r.missing.length} testi senza traduzione, ${r.unused.length} traduzioni non usate`);
  r.missing.slice(0, 40).forEach(k => console.log('  manca:  ' + k.slice(0, 160)));
  r.unused.slice(0, 40).forEach(k => console.log('  inutile: ' + k.slice(0, 160)));
  bad += r.missing.length;
}
process.exitCode = bad ? 1 : 0;
