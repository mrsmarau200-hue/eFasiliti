// Tiruan ringkas perkhidmatan Google supaya Code.gs boleh diuji dalam Node.
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
module.exports = function () {
  const emel = [], buku = {}, sifat = {}, cache = {}, kunci = { dipegang: false, luar: false };
  const helaian = nama => {
    const sel = [[]]; let maks = 1000;
    const siap = (r, c) => { while (sel.length < r) sel.push([]); while (sel[r - 1].length < c) sel[r - 1].push(''); };
    const tulis = (r, c, x) => { if (r > maks) throw Error('luar julat'); if (r > 1 && !kunci.dipegang) kunci.luar = true; siap(r, c); x = String(x); if (x[0] === '=') throw Error('formula ditulis'); sel[r - 1][c - 1] = x.replace(/^'/, ''); };
    const h = {
      sel, getMaxRows: () => maks, insertRowsAfter: (_, n) => { maks += n; }, setFrozenRows() {},
      getLastRow: () => { let n = sel.length; while (n && !sel[n - 1].join('')) n--; return n; },
      getLastColumn: () => Math.max(...sel.map(r => r.length)),
      deleteRow: r => { if (!kunci.dipegang) kunci.luar = true; sel.splice(r - 1, 1); },
      getRange: (r, c, nr = 1, nc = 1) => ({
        setNumberFormat() { return this; }, setFontWeight() { return this; },
        setValue(x) { tulis(r, c, x); return this; },
        setValues(v) { v.forEach((b, i) => b.forEach((x, j) => tulis(r + i, c + j, x))); return this; },
        getDisplayValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => (sel[r - 1 + i] || [])[c - 1 + j] || ''))
      })
    };
    return h;
  };
  const bait = b => [...b].map(x => (x > 127 ? x - 256 : x));
  const g = {
    ScriptApp: { AuthMode: { FULL: 1 }, requireAllScopes: () => { if (g.emelRosak) throw Error('Kebenaran diperlukan'); } },
    console: { log() {}, error: e => { g.ralatAkhir = e; } }, JSON, Date, Math, Number, String, Object,
    SpreadsheetApp: { getActive: () => ({ getSheetByName: n => buku[n] || null, insertSheet: n => (buku[n] = helaian(n)) }), flush() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => sifat[k] ?? null, setProperty: (k, v) => { sifat[k] = v; }, deleteProperty: k => { delete sifat[k]; } }) },
    CacheService: { getScriptCache: () => ({ get: k => cache[k] ?? null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => !g.sibuk && (kunci.dipegang = true), releaseLock: () => { kunci.dipegang = false; } }) },
    Utilities: {
      getUuid: () => crypto.randomUUID(), DigestAlgorithm: { SHA_256: 1 }, Charset: { UTF_8: 1 },
      computeDigest: (_, s) => bait(crypto.createHash('sha256').update(s).digest()),
      computeHmacSha256Signature: (s, k) => bait(crypto.createHmac('sha256', k).update(s).digest()),
      formatDate: (d, z, f) => { const s = new Date(+d + 8 * 36e5).toISOString(); return f.length > 10 ? s.slice(0, 16).replace('T', ' ') : s.slice(0, 10); }
    },
    Session: { getEffectiveUser: () => ({ getEmail: () => 'pemilik@contoh.my' }) },
    MailApp: { sendEmail: m => { if (kunci.dipegang) throw Error('e-mel dihantar semasa kunci dipegang'); if (g.emelRosak) throw Error('Kebenaran diperlukan'); emel.push(m); } },
    ContentService: { MimeType: { JSON: 1 }, createTextOutput: t => ({ t, setMimeType() { return this; } }) }
  };
  vm.createContext(g);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../apps-script/Code.gs'), 'utf8'), g);
  g.sediakan();
  return { g, emel, buku, kunci, cache, hantar: o => JSON.parse(g.doPost({ postData: { contents: typeof o === 'string' ? o : JSON.stringify(o) } }).t) };
};
