// Settings that outlive a version: the search settings, the saved presets and the overall
// settings, as they are kept in the browser and in an exported file.  Nothing here draws or
// touches the page, so it can be tested on its own (npm test).
//
// What keeps an old file working after the settings change:
//  - every setting is checked one by one: a missing one takes its default, one out of range the
//    nearest value, one that makes no sense its default, and one this version does not know is
//    left out.  The rest is always taken.
//  - on/off lists of triggers go with the names of their triggers, so a table with triggers
//    added, removed or in another order still switches the right ones.
//
// WHEN YOU CHANGE A SETTING (see also CONTRIBUTING.md)
//  - new setting: a line in SPEC, and its default in defSnap (App.jsx).
//  - renamed setting: a line in RENAMED.  Old name: never use it again for something else.
//  - a value that now means something else: raise SEARCH_VER and add a step to STEPS.
//  - a trigger table: nothing to do.
export const FILE_APP = 'DR finder Plus settings', FILE_VER = 2, SEARCH_VER = 1;
export const RENAMED = {                       // old name: new name
};
export const STEPS = [                         // [the version it brings the settings to, what it does to them]
  // [2, s => { if(s.eoMax === 9) s.eoMax = 5; }],
];
// the settings: name in messages, and what they may be.
//   B on/off · [lo, hi] a number ('+1 on every step limit' allows one more) · [lo, hi, 0] a number
//   without that · 'a b c' one of these · 'T:x' a trigger list · {..} a group · others: see fit()
const B = 'B', EO_OWN = { max: ['max', [0, 5]], niss: ['NISS EO', B], pair: ['FB-type EO', B], pairMax: ['FB-type EO max', [0, 5]], n68: ['NISS 6EO / 8EO', 'n68'] };
const SPAN1 = { on: ['on', B], n: ['+n', [0, 3, 0]] };
const RZP = top => ({ on: ['RZP', B], step: ['RZP total / step', B], max: ['RZP max', [0, top]], s: ['RZP step', [0, 2]],
  niss: ['NISS during', B], before: ['NISS before', B], by: ['NISS before, when', 'all len count'], byLen: ['EO length', [0, 5, 0]], byN: ['EO count', [1, 9999, 0]],
  trg: ['triggers', 'T:trg'], drm: ['RZP limits by DRM', 'drm step 2 ' + top] });
export const SPEC = {
  eoMax: ['EO max', [0, 5]], nissEO: ['NISS EO', B], niss68: ['NISS 6EO / 8EO', 'n68'], pairEO: ['FB-type EO', B], pairEOMax: ['FB-type EO max', [0, 5]],
  useRZP: ['RZP', B], stepR: ['RZP total / step', B], rzpMax: ['RZP max', [0, 7]], rzpS: ['RZP step', [0, 2]],
  rzpBefore: ['NISS before', B], rzpDuring: ['NISS during', B], rzpBy: ['NISS before, when', 'all len count'], rzpByLen: ['EO length', [0, 5, 0]], rzpByN: ['EO count', [1, 9999, 0]],
  trg: ['DR triggers', 'T:trg'], rzpDrm: ['RZP limits by DRM', 'drm stepR 2 7'],
  armSw: ['ARM + pairs switch', B], armMode: ['switch rule', 'sub7 table custom'], armPct: ['Min sub-7', [0, 100, 0]], armThr: ['custom switch rule', 'armThr'], armForce: ['switch rule by class', 'armForce'],
  edh: ['EO (EDH)', B], arOn: ['AR', B], arStep: ['AR total / step', B], arS: ['AR step', [0, 3]], arMax: ['AR max', [0, 7]], arBefore: ['AR NISS before', B], arDuring: ['AR NISS during', B],
  arEoSame: ['AR: Same as EDH', B], arEoOwn: ['AR: EO', EO_OWN],
  wrongAxis: ['wrong-axis', B], waEo: ['wrong-axis EO max', [0, 2]], waRzpOn: ['wrong-axis RZP', B], stepW: ['wrong-axis RZP total / step', B],
  waRzp: ['wrong-axis RZP max', [0, 4]], waRzpS: ['wrong-axis RZP step', [0, 2]], waTrg: ['wrong-axis triggers', 'T:wa'], waRzpDrm: ['wrong-axis RZP limits by DRM', 'drm stepW 2 4'],
  eoFree: ['EO-free', B], efEom: ['EO-free EO max', [0, 2]], stepF: ['EO-free RZP total / step', B], efRzp: ['EO-free RZP max', [0, 4]], efRzpS: ['EO-free RZP step', [0, 2]],
  efTT: ['EO-free triggers', 'T:eft'], efRzpDrm: ['EO-free RZP limits by DRM', 'drm stepF 2 4'],
  drMax: ['DR max', [0, 12, 0]], subOn: ['HTR subset limits', B], subLim: ['HTR subset limits', 'subLim'],
  qtSubF: ['QT limits', 'qt'], qtModeF: ['QT count', { xs: ['DR-Xs', 'after from'], ps: ['pseudo DR', 'after from'], zc: ['DR-0cXe', 'after from'] }],
  brkOn: ['DR-breaking', B], brkT: ['DR-breaking', { h1: ['HTR-1s', B], ax: ['4a1,4e', B], h2: ['HTR-2s', B] }],
  spanOn: ['From one RZP', B], span: ['From one RZP', [0, 3, 0]], fspan: ['From one RZP', { xs: ['DR-Xs', SPAN1], ps: ['pseudo DR', SPAN1], zc: ['DR-0cXe', SPAN1] }],
  drPerOn: ['Step limit', B], drPerSame: ['Step limit, same for all', B], drPer: ['Step limit', [1, 10]],
  drPerR: ['Step limit', { edh: ['EO', [1, 10]], ar: ['AR', [1, 10]], wa: ['wrong-axis', [1, 10]], ef: ['EO-free', [1, 10]] }],
  xsOnR: ['Slice EO', B], xsSeo: ['Slice EO max', [0, 2]], xsSeoNiss: ['NISS slice EO', B], xsSnOn: ['NISS slice EO limit', B], xsSn: ['NISS slice EO limit', [0, 2, 0]],
  xsSmOn: ['Misoriented limit', B], xsSm: ['Misoriented limit', [0, 2, 0]],
  xsRzpOn: ['RZP-Xs', B], xsRzpStep: ['RZP-Xs total / step', B], xsRzp: ['RZP-Xs max', [0, 4]], xsRzpS: ['RZP-Xs step', [0, 2]], xsRzpNiss: ['RZP-Xs NISS during', B],
  xsTrg: ['DR-Xs triggers', 'T:trg'], xsFeTrg: ['DR-Xs slice triggers', 'T:fe'], xsRzpDrm: ['RZP-Xs limits by DRM', 'drm xsRzpStep 2 4'],
  xsCoOn: ['CO first', B], xsCoMax: ['CO max', [0, 5]], xsCoNiss: ['NISS CO', B],
  xsDrStep: ['DR-Xs total / step', B], xsDrS: ['DR-Xs step', { fe1s: ['DR-1s', [0, 9]], fe2s: ['DR-2s', [0, 9]], fe3s: ['DR-3s', [0, 9]] }],
  xsFixMode: ['DR-Xs: DR, limit by', 'len plus'], xsFixLen: ['DR-Xs: DR max', [3, 7]], xsFixPlus: ['DR-Xs: DR shortest +n', [0, 2]], xsFixSep: ['DR-Xs: per side', B],
  psLaneN: ['pseudo DR from EO', B], psLaneZ: ['pseudo DR from EO-0s8d', B], psEoSame: ['pseudo DR: Same as DR', B], psEoOwn: ['pseudo DR: EO', EO_OWN],
  psEo0: ['EO-0s8d max', [0, 2]], psNiss0: ['EO-0s8d NISS during', B], psAfter: ['pseudo DR: From EO', [0, 9]],
  psFixMode: ['pseudo DR: DR, limit by', 'len plus'], psFixLen: ['pseudo DR: DR max', [4, 12]], psFixPlus: ['pseudo DR: DR shortest +n', [0, 6]],
  zcOnR: ['DR-0cXe', B], zcEoOn: ['DR-0cXe from EO', B], zcShOn: ['DR-0cXe from Shiftable EO', B], zcEoSame: ['DR-0cXe: Same as DR', B], zcEoOwn: ['DR-0cXe: EO', EO_OWN],
  zcSh: ['Shiftable EO max', [0, 2]], zcShNiss: ['Shiftable EO NISS during', B],
  zcDrMode: ['DR-0cXe: DR, limit by', 'len plus'], zcDrLen: ['DR-0cXe: DR max', [1, 8]], zcDrPlus: ['DR-0cXe: DR shortest +n', [0, 2]], zcDrSep: ['DR-0cXe: per side', B], zcDrTrig: ['Prefer triggers', B],
  on: ['families searched', { fe1s: ['DR-1s', B], fe2s: ['DR-2s', B], fe3s: ['DR-3s', B], pseudo: ['pseudo DR', B], '0c2e': ['DR-0c2e', B], '0c4e': ['DR-0c4e', B], '0c8e': ['DR-0c8e', B] }],
  lim: ['max', { fe1s: ['DR-1s', 'cap fe1s'], fe2s: ['DR-2s', 'cap fe2s'], fe3s: ['DR-3s', 'cap fe3s'], pseudo: ['pseudo DR', 'cap pseudo'], '0c2e': ['DR-0c2e', 'cap 0c2e'], '0c4e': ['DR-0c4e', 'cap 0c4e'], '0c8e': ['DR-0c8e', 'cap 0c8e'] }],
  h_psRN: ['pseudo DR from EO', RZP(7)], h_psRZ: ['pseudo DR from EO-0s8d', RZP(4)], h_zcRE: ['DR-0cXe from EO', RZP(7)], h_zcRS: ['DR-0cXe from Shiftable EO', RZP(4)] };
// the overall settings, the same way
const AX4 = 'off ax axis paren', COL = 'white yellow green blue red orange', M_ON = l => [l, B];
export const PSPEC = {
  meth: ['Methods', { edh: M_ON('EDH'), ar: M_ON('AR'), wa: M_ON('wrong-axis'), ef: M_ON('EO-free'), xsSe: M_ON('Slice EO'), xsCo: M_ON('CO first'), psEo: M_ON('pseudo DR, EO'), ps08: M_ON('pseudo DR, EO-0s8d'), zcEo: M_ON('DR-0cXe, EO'), zcSh: M_ON('Shiftable EO') }],
  nameXs: ['DR-Xs name', ['DR-Xs', 'DR-fe'], 1], namePs: ['pseudo DR name', ['pseudo DR', 'DR-RLUD', 'DR-2s 8fe'], 1], nameAr: ['AR name', 'AR JZP'], drmOrder: ['DRM', 'ce ec'],
  seoName: ['Slice EO name', ['Slice EO', 'sEO'], 1], misName: ['misoriented Slice EO name', ['misoriented Slice EO', 'misoriented sEO', 'mis-sEO'], 1],
  mark: ['Comment mark', 'text'], empty: ['Empty step', 'text'], markSp: ['Space after mark', B], comma: ['Commas between parts', B], lower: ['Lower-case labels', B],
  count: ['Move count', 'total step both none'], paren: ['Count in ( )', B], cancelN: ['Cancellations as 8-1', B],
  rzpOwn: ['RZP on own line', B], rzpComma: ['Comma after RZP', B], rzpLab: ['RZP line', 'cls rzp rzpcls'], htrLine: ['Split finish at HTR', B], finLab: ['Last line', 'finish solved'],
  axEO: ['EO axis', AX4], axWA: ['wrong-axis EO axis', AX4], ax08: ['EO-0s8d axis', AX4], axSEO: ['Slice EO axis', AX4], axSH: ['Shiftable EO axis', AX4], axEOM: ['EO-free axis', AX4],
  seoSlice: ['Slice name', B], shAxW: ['Shiftable EO axes', 'both from to'], seoXsYd: ['Slice EO: EO-XsYd', B], shLab: ['Shiftable EO line', 'xs name both'], zeroF: ['EO-free: 0fs / 0fd', B], efTrgName: ['EO-free: trigger name', B],
  drWord: ['DR line', 'space dr sub both'], drAx: ['DR axis', B], drNoE: ['No edge count', B], fixName: ['"slice fix"', B], famSub: ['HTR subset', B], famCF: ['Colour and face', B], xsStyle: ['DR-Xs line', 'name short'],
  scrLine: ['Scramble in Copy recon', B], align: ['Align comments', B], full: ['Whole solution line', B], fullCount: ['with its move count', B],
  theme: ['Theme', 'dark light'], size: ['Text size', 's m l'], btn: ['Button size', 'm l xl'], zoom: ['Object size', 'zoom'], layout: ['Layout', 'auto side stack'],
  others: ['Other solutions', B], best2: ['Two columns', B], solLine: ['Solution line', B], frShow: ['FR subsets', B], helpOn: ['(?) notes', B], helpLang: ['Language', 'en ja'],
  net: ['Cube net', B], faceCol: ['Colours', { U: ['U', COL], D: ['D', COL], F: ['F', COL], B: ['B', COL], R: ['R', COL], L: ['L', COL] }],
  maxSolF: ['Max moves of a solution', 'maxSol'], limPlus: ['+1 on every step limit', B], askRe: ['Ask to search again', B],
  efDeep: ['', 'keep'], feMax: ['', 'keep'], zcMax: ['', 'keep'] };
// names of settings that are gone: left out without a word
const GONE = new Set(['ver', 'rzpLine', 'label', 'famLabel', 'drLabel', 'famParen', 'eoAxP', 'seoOther', 'misOther', 'eoAx', 'eoAxA', 'eoAxF', 'feRows', 'zcRows', 'armSet', 'efTrg']);
// the trigger tables of the files that do not name their triggers (12/2026)
export const LISTS_1 = {
  trg: `R,R L,R U R,R U2 R,R U2 L,R U L,R U2 D2 L,R U D2 L,R U2 F2 R,R B2 U R,R F2 U R,R U B2 R,R U F2 R,R B2 U L,R F2 U L,R U B2 L,R U F2 L,R U D R,R U D' R,R L U R,R U R L,R U D L,R U D' L,R U D2 R,R U2 D2 R,R B2 U2 B2 R,R U L2 U' R,R D R2 U' R,R U B2 U' R,R U2 R U2 R,R D B2 U' L,R D2 L U2 L,R D2 R U2 L,R U' R U R,R B2 R U R,R D L U2 L,R D R' U R,R F2 B2 U L,R U B2 U2 R,R U F2 B2 L,R U F2 U2 R,R U L U2 R,R U R U R,R U2 B2 U R,R U2 F2 U R,R U2 L U R,R B2 U B2 R,R D R2 U R,R U L2 U R,R U' R2 U R,R U2 F2 B2 L,R U2 L2 U R,R B2 R2 U R,R B2 R2 U2 L,R B2 R2 U2 R,R D B2 U R,R D L' U2 L,R D L2 U' R,R F2 L2 U R,R L U R L,R U B2 U L,R U F2 U' R,R U L U' R,R U L' U L,R U L' U2 R,R U R2 F2 R,R U' L U R,R U2 R U R,R' U R U2 R,R B2 L2 U L,R D F2 U' L,R D L U' L,R D R U2 L,R D' R U L,R D2 L U L,R F2 R2 U L,R U R2 B2 L,R U2 F2 B2 R,R U2 L2 U L,R B2 R U' L,R B2 R' U L,R B2 U D2 L,R B2 U2 D L,R D R U' R,R D R' U2 R,R D' R U R,R D2 R U' R,R U B2 U R,R U F2 U R,R U L U L,R U R U L,R U R' U2 R,R U2 R U' R,R B2 L U' R,R B2 L' U R,R B2 U D2 R,R B2 U2 D R,R D B2 U L,R D F2 U L,R D L U L,R D R U L,R D R' U2 L,R D2 L U' L,R U L' U R,R U L2 U L,R U R' U2 L,R U R2 U L,R U' L U L,R U2 L U' L,R D L2 U L,R D R2 U L,R D L2 U R,R D R U R,R D R U2 R,R D2 L U2 R,R D2 L2 U R,R D2 R U R,R D2 R U2 R,R F2 R2 U R,R U R' U R,R U R2 B2 R,R U R2 U R,R U R2 U2 R,R U2 R2 U R,R B2 R2 U L,R B2 U D R,R B2 U D' R,R B2 U F2 R,R B2 U R L,R B2 U' D R,R D F2 U R,R D L' U L,R D L' U2 R,R D R U' L,R D' L U L,R L B2 U R,R L F2 U R,R L U B2 R,R L U D2 R,R L U F2 R,R U D B2 R,R U D' B2 R,R U D' F2 R,R U F2 U L,R U L U R,R U L' U2 L,R U R U2 L,R U R2 F2 L,R U2 L U L,R U2 R U2 L,R B2 U B2 L,R D2 L2 U L,R F2 U F2 L,R U L2 U2 L,R U2 R2 U L,R D B2 U' R,R D F2 U' R,R D L U2 R,R F2 B2 U R,R F2 R U R,R U B2 U' L,R U B2 U2 L,R U F2 B2 R,R U F2 U' L,R U F2 U2 L,R U L U' L,R U L U2 L,R U' R U L,R U2 B2 U L,R U2 F2 U L,R U2 R U L,R D L U R,R D L2 U' L,R D R2 U' L,R U L2 U' L,R U R2 U' L,R B2 U2 F2 R,R D L U' R,R D' L U R,R L U D R,R L U D' R`.split(','),
  fe: `F R F,F' R F,R' F R F',B U' B' R,F R U' L,R F2 R U R L,R U2 R U R L,R U L2 D R L,R D F2 D B F`.split(','),
  wa: `R,R U L,R U R`.split(','),
  eft: `R U D' F,R F R,F R F' R,F R B L,R U R' F,F R U' R,R F U' R,F U' R F,F L U R,R U F,R U D2 F,L F U R,L U F R,L U R F,R U2 F,R U2 R F,R U' R F,F R' U R,F R' U2 R,R F2 R B,F R F R,R F,R F2 U2 F,R U2 R2 F,R U2 D2 F,R L F,R L U2 F,R F L,R F U' L,R U' F L,R F U R,R F U2 R,R U2 F R,F R U2 F,F U R F,F U2 R F,R F B L,R U' F,R U2 D F,R F2 U F,R U R2 F,R U L2 F,R B2 U F,R F2 R F,R U2 R' F,R F' U' R,R F U F,R F L' F,F R F' L,R F2 R2 B,R F R2 F,F U' R' F,R U R F,F R L F,R U' R' F,F R L,F R U' L,R F2 L F,R U2 L F,R F' U L,F R B' L,R F L F,F R F L,R F2 U' F,R U' R2 F,R F2 U B,L U R2 F,F R F2 L,R U F' L,R F B2 R,R F' U' F,R F' U R,R U' F R,R F B' L,R F B2 L,R L U F,R U L' F,R L U' F,R L F R,R L F' R`.split(',') };

const obj = v => !!v && typeof v === 'object' && !Array.isArray(v), has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const DRM_RE = /^\d+c\d+e(?: \d+fs)?(?: \d+fd)?$/;

// An on/off list saved with the names `was`, for the table `now`: each trigger takes the switch of
// the trigger of that name (find: the places in `now` of a name, however it is written), a new
// one its default.  gone: the names that were on and are not in the table any more.
export function byName(list, was, now, def, find){
  const at = new Map(now.map((n, i) => [n, i])), got = now.map(() => null), gone = [];
  was.forEach((n, i) => { const to = at.has(n) ? [at.get(n)] : (find ? find(n) || [] : []);
    if(!to.length && list[i]) gone.push(n);
    for(const j of to) got[j] = !!got[j] || !!list[i]; });
  return { list: got.map((v, i) => v === null ? !!def[i] : v), gone }; }

// ctx: { def (the default settings), tab: { trg, fe, wa, eft: { names, find?, def, old? } }, cap, subs, plus }
// Gives { snap, changed: [labels], unknown: [names], gone: [trigger names] }; snap is always complete.
export function readSearch(raw0, ctx, lists, ver){
  const note = { changed: [], unknown: [], gone: [] }, raw = obj(raw0) ? { ...raw0 } : {};
  for(const [a, b] of Object.entries(RENAMED)) if(has(raw, a)){ if(!has(raw, b)) raw[b] = raw[a]; delete raw[a]; }
  for(const [v, f] of STEPS) if((ver || 1) < v) f(raw);
  // the EO-free triggers by row (before they had a switch each): every trigger of a row
  if(!has(raw, 'efTT') && Array.isArray(raw.efTrg) && raw.efTrg.length === ctx.efRows.length) raw.efTT = ctx.efRows.flatMap((n, i) => Array(n).fill(!!raw.efTrg[i]));
  const snap = fitGroup(SPEC, raw, ctx.def, '', { ...ctx, lists: lists || {}, top: raw }, note);
  return { snap, changed: [...new Set(note.changed)], unknown: note.unknown, gone: [...new Set(note.gone)] }; }
export function readPref(raw, def, plus){
  const note = { changed: [], unknown: [], gone: [] };
  const snap = fitGroup(PSPEC, obj(raw) ? raw : {}, def, '', { plus, lists: {}, tab: {} }, note);
  snap.ver = def.ver;
  return { snap, changed: [...new Set(note.changed)], unknown: note.unknown, gone: [] }; }

function fitGroup(spec, raw, def, pre, c, note){
  const out = {};
  for(const [k, [label, kind]] of Object.entries(spec)){
    const name = pre ? pre + ': ' + label : label;
    out[k] = !has(raw, k) || raw[k] === undefined ? def[k] : fit(kind, raw[k], def[k], name, c, note, raw); }
  for(const k of Object.keys(raw)) if(!has(spec, k) && !GONE.has(k)) note.unknown.push(k);
  return out; }

function fit(kind, v, def, name, c, note, own){
  const bad = d => { note.changed.push(name); return d; };
  const num = (x, lo, hi, d) => { if(typeof x !== 'number' || !Number.isFinite(x)) return bad(d);
    const y = Math.max(lo, Math.min(hi, Math.round(x))); return y === x ? x : bad(y); };
  const P = c.plus ? 1 : 0;
  if(kind === 'B') return typeof v === 'boolean' ? v : bad(def);
  if(Array.isArray(kind) && typeof kind[0] === 'number') return num(v, kind[0], kind[1] + (kind[2] === 0 ? 0 : P), def);
  if(Array.isArray(kind)) return kind.includes(v) ? v : bad(def);
  if(typeof kind === 'object') return obj(v) ? fitGroup(kind, v, def, name, c, note) : bad(def);
  if(kind.startsWith('T:')) return trigs(kind.slice(2), v, def, name, c, note);
  if(kind.startsWith('drm ')){
    if(!obj(v) || !obj(v.m)) return bad(def);
    const [, by, s, t] = kind.split(' '), step = by === 'step' ? own.step !== false : (by in c.top ? c.top[by] : c.def[by]) !== false, m = {};
    for(const [k, n] of Object.entries(v.m)){ if(!DRM_RE.test(k)){ bad(0); continue; } m[k] = num(n, 0, +(step ? s : t) + P, 0); }
    return { same: v.same !== false, m }; }
  if(kind.startsWith('cap ')) return num(v, 0, c.cap[kind.slice(4)] + P, def);      // a family's own top
  switch(kind){
    case 'n68': return typeof v === 'boolean' ? { 6: v, 8: v } : obj(v) ? { 6: v[6] !== false, 8: v[8] !== false } : bad(def);
    case 'keep': return def;
    case 'text': return typeof v === 'string' ? (v.length <= 4 ? v : bad(v.slice(0, 4))) : bad(def);
    case 'zoom': return typeof v === 'number' && Number.isFinite(v) ? (v >= .7 && v <= 1.5 ? v : bad(Math.max(.7, Math.min(1.5, v)))) : bad(def);
    case 'maxSol': { if(!obj(v)) return bad(def); const n = v.dr || 0, ok = n === 0 || (Number.isInteger(n) && n >= 10 && n <= 40), m = ok ? n : bad(0);
      return Object.fromEntries(Object.keys(def).map(k => [k, m])); }
    // the subsets, and the ones with a bad-edge count of their own: only what is there
    case 'subLim': { if(!obj(v)) return bad(def); const o = {};
      for(const s of c.subs) o[s] = has(v, s) ? num(v[s], 4, 13, def[s]) : def[s];
      for(const [k, n] of Object.entries(v)) if(!has(o, k)){ const m = /^(\w+),[02468]e$/.exec(k); if(m && c.subs.includes(m[1])) o[k] = num(n, 4, 13, o[m[1]]); else bad(0); }
      return o; }
    case 'qt': { if(!obj(v)) return bad(def); const o = {};
      for(const f of Object.keys(def)){ const t = obj(v[f]) ? v[f] : v.dr; o[f] = { ...def[f] };
        if(obj(t)) for(const [k, x] of Object.entries(t)) if((has(def[f], k) || c.subs.some(s => k.startsWith(s + ','))) && ['min', 'p2', 'any'].includes(x)) o[f][k] = x; else bad(0); }
      return o; }
    case 'armThr': { if(!obj(v)) return bad(def); const o = {}; for(const [k, n] of Object.entries(v)) if(/^\d+c\d+e\|\d\d$/.test(k) && Number.isInteger(n) && n >= -1 && n <= 12) o[k] = n; else bad(0); return o; }
    case 'armForce': { if(!obj(v)) return bad(def); const o = {}; for(const [k, x] of Object.entries(v)) if(/^\d+c\d+e$/.test(k) && ['always', 'never', 'rule'].includes(x)){ if(x !== 'rule') o[k] = x; } else bad(0); return o; } }
  // one of these words
  return kind.split(' ').includes(v) ? v : bad(def); }

function trigs(t, v, def, name, c, note){
  if(v === null) return def === null ? null : def;                   // null: whatever the default is
  const T = c.tab[t]; if(!Array.isArray(v)){ note.changed.push(name); return def; }
  let was = c.lists[t];
  if(!Array.isArray(was) || was.length !== v.length) was = LISTS_1[t].length === v.length ? LISTS_1[t] : null;
  if(!was){ const o = T.old && T.old(v); if(o) return o; note.changed.push(name); return def; }
  const r = byName(v, was, T.names, T.def, T.find); note.gone.push(...r.gone);
  return r.list; }

// ---- the file ----
export const listsOf = tab => Object.fromEntries(Object.entries(tab).map(([k, t]) => [k, t.names]));
export function makeFile(parts, tab, appVer, when){
  const o = { app: FILE_APP, ver: FILE_VER, appVer, saved: when };
  if(parts.search || parts.presets){ o.searchVer = SEARCH_VER; o.lists = listsOf(tab); }
  return { ...o, ...parts }; }
// the text of a file: { search, presets, settings, lists, ver } or null when it is not one of ours
export function openFile(text){
  let o = null; try{ o = JSON.parse(String(text).replace(/^\uFEFF/, '')); }catch(e){}
  if(!obj(o) || o.app !== FILE_APP) return null;
  return { search: obj(o.search) ? o.search : null, presets: obj(o.presets) ? o.presets : null, settings: obj(o.settings) ? o.settings : null,
           lists: obj(o.lists) ? o.lists : {}, ver: Number.isInteger(o.searchVer) ? o.searchVer : 1 }; }
// presets added to the ones there: the same name with other settings gets a number, so
// nothing saved here is replaced
export function addPresets(mine, more, same){
  const out = { ...mine }; let n = 0;
  for(const [k0, v] of Object.entries(more)){ const base = k0.trim().slice(0, 80); if(!base) continue;
    let k = base, i = 2; while(has(out, k) && !same(out[k], v)) k = base + ' (' + i++ + ')';
    if(!has(out, k)) n++;
    Object.defineProperty(out, k, { value: v, enumerable: true, configurable: true, writable: true }); }
  return { presets: out, added: n }; }
