// npm test: do files from before still read?  Run it after changing a setting or a trigger table.
import assert from "node:assert/strict";
import "./self.js";
import "../src/engine.js";
import { SPEC, PSPEC, LISTS_1, readSearch, readPref, makeFile, openFile, addPresets, byName } from "../src/settings.js";
import { PREF_DEF } from "../src/controls.jsx";
import { CAP } from "../src/worker.js";

const A = globalThis.__DRCORE, eft = A.EOFREE.flatMap(r => r.t), efR = A.EOFREE.findIndex(r => r.t.includes('R F'));
const tab = { trg: { names: A.TRIGGER_LABEL, find: A.trgFind, def: A.trgDefault(), old: a => a.length === A.OLD_TRIGGERS.length ? A.migrateTrg(a) : null },
  fe: { names: A.XS_FE_TRIGGERS, def: A.XS_FE_TRIGGERS.map(() => true) }, wa: { names: A.WA_GROUPS.map(g => g.t), def: A.WA_GROUPS.map(() => true) },
  eft: { names: eft, def: A.EOFREE.flatMap((r, i) => r.t.map(() => i <= efR)) } };
// some valid value for every setting (the middle of its range, the first word, ...)
const QT = Object.fromEntries(['dr', 'xs', 'ps', 'zc'].map(f => [f, Object.fromEntries(A.SUBSETS.map(s => [s, 'min']))]));
const mk = (spec, prev = null) => Object.fromEntries(Object.entries(spec).map(([k, [, q]]) => [k, val(q, k)]));
const val = (q, k) => q === 'B' ? true : Array.isArray(q) ? typeof q[0] === 'number' ? Math.floor((q[0] + q[1]) / 2) : q[0] : typeof q === 'object' ? mk(q)
  : q.startsWith('T:') ? k === 'trg' || q !== 'T:trg' ? tab[q.slice(2)].def : null : q.startsWith('drm ') ? { same: true, m: {} } : q.startsWith('cap ') ? 5
  : q === 'n68' ? { 6: true, 8: true } : q === 'subLim' ? { ...A.SUB_DEF } : q === 'qt' ? QT : q === 'armThr' || q === 'armForce' ? {} : q.split(' ')[0];
const def = mk(SPEC), ctx = { def, tab, cap: CAP, subs: A.SUBSETS, efRows: A.EOFREE.map(r => r.t.length), plus: false };
const names = (list, t = tab.trg.names) => t.filter((_, i) => list[i]).sort();
const cases = [];
const test = (n, f) => cases.push([n, f]);

test('what is written comes back the same', () => {
  const o = openFile(JSON.stringify(makeFile({ search: def }, tab, 'x', 'now')));
  const r = readSearch(o.search, ctx, o.lists, o.ver);
  assert.deepEqual(r.snap, def); assert.deepEqual([r.changed, r.unknown, r.gone], [[], [], []]); });
test('triggers go by name: another order, one gone, one new', () => {
  const was = [...tab.trg.names].reverse().filter(n => n !== 'R L U R'), on = was.map((n, i) => i % 3 === 0);
  const r = readSearch({ trg: [...on, true] }, ctx, { trg: [...was, 'X Y'] }, 1);
  assert.deepEqual(names(r.snap.trg).filter(n => n !== 'R L U R'), was.filter((_, i) => on[i]).sort());
  assert.equal(r.snap.trg[tab.trg.names.indexOf('R L U R')], tab.trg.def[tab.trg.names.indexOf('R L U R')]);
  assert.deepEqual(r.gone, ['X Y']); });
test('files that do not name their triggers (to 12/2026) still switch the same ones', () => {
  for(const [k, t] of [['trg', 'trg'], ['xsFeTrg', 'fe'], ['waTrg', 'wa'], ['efTT', 'eft']]){
    const on = LISTS_1[t].map((_, i) => i % 2 === 0), r = readSearch({ [k]: on }, ctx, {}, 1), left = LISTS_1[t].filter((n, i) => on[i] && !r.gone.includes(n));
    assert.deepEqual(names(r.snap[k], tab[t].names).filter(n => LISTS_1[t].includes(n)), left.filter(n => tab[t].names.includes(n)).sort()); } });
test('the first trigger table (16) still reads', () => {
  const r = readSearch({ trg: A.OLD_TRIGGERS.map(t => t === 'R') }, ctx, {}, 1); assert.deepEqual(names(r.snap.trg), ['R']); });
test('missing, out of range, wrong and unknown settings', () => {
  const r = readSearch({ eoMax: 99, rzpS: 'two', rzpBy: 'moon', nissEO: 1, subLim: { '0c0': 40, '4b2,2e': 9, zz: 3 }, lim: { pseudo: 8 }, h_zcRS: { max: 9, trg: null },
    rzpDrm: { same: false, m: { '4c4e': 1, 'bad': 1 } }, waTrg: 'no', newThing: 5, __proto__: { polluted: 1 } }, ctx, {}, 1);
  assert.equal(r.snap.eoMax, 5); assert.equal(r.snap.rzpS, def.rzpS); assert.equal(r.snap.rzpBy, def.rzpBy); assert.equal(r.snap.nissEO, def.nissEO);
  assert.equal(r.snap.subLim['0c0'], 13); assert.equal(r.snap.subLim['4b2,2e'], 9); assert.equal(r.snap.subLim['0c3'], def.subLim['0c3']); assert.ok(!('zz' in r.snap.subLim));
  assert.equal(r.snap.lim.pseudo, 8); assert.equal(r.snap.lim.fe1s, def.lim.fe1s); assert.equal(r.snap.h_zcRS.max, 4); assert.deepEqual(r.snap.rzpDrm.m, { '4c4e': 1 });
  assert.deepEqual(r.unknown, ['newThing']); assert.deepEqual(Object.keys(r.snap), Object.keys(SPEC)); });
test('+1 on every step limit', () => {
  assert.equal(readSearch({ eoMax: 6 }, { ...ctx, plus: true }, {}, 1).snap.eoMax, 6); assert.equal(readSearch({ eoMax: 6 }, ctx, {}, 1).snap.eoMax, 5); });
test('any value at all in any setting never breaks the reading', () => {
  const junk = [null, 0, -1, 1e9, NaN, '', 'x', [], [1], {}, { m: 1 }, { m: { a: 'b' } }, true, undefined];
  for(const k of Object.keys(SPEC)) for(const j of junk){ const r = readSearch({ [k]: j }, ctx, {}, 1); assert.equal(r.snap[k] === undefined, false, k); }
  for(const k of Object.keys(PSPEC)) for(const j of junk) assert.equal(readPref({ [k]: j }, PREF_DEF, false).snap[k] === undefined, false, k); });
test('the overall settings: every one is known, and comes back', () => {
  assert.deepEqual(Object.keys(PREF_DEF).filter(k => k !== 'ver').sort(), Object.keys(PSPEC).sort());
  const r = readPref(PREF_DEF, PREF_DEF, false); assert.deepEqual(r.snap, PREF_DEF); assert.deepEqual(r.changed, []); });
test('not a settings file', () => { for(const t of ['', '{', '[]', '{"app":"x"}', 'null', '5']) assert.equal(openFile(t), null); });
test('presets of the same name are kept apart', () => {
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), r = addPresets({ a: 1, b: 2 }, { a: 1, b: 3, c: 4 }, same);
  assert.deepEqual(r, { presets: { a: 1, b: 2, 'b (2)': 3, c: 4 }, added: 2 }); });

let bad = 0; for(const [n, f] of cases){ try{ f(); console.log('ok   ' + n); }catch(e){ bad++; console.log('FAIL ' + n + '\n' + (e && e.message)); } }
process.exitCode = bad ? 1 : 0;
