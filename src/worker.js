// DR finder Plus — background search (Web Workers) and the calls into the engine
import { __coLib } from "./controls.jsx";
import { __drEngine } from "./engine.js";
// ==== background search ====
// The searches take seconds, so they run in a Web Worker built from the engine's own
// source; the page keeps answering clicks meanwhile.  Every job also has a main-thread
// version, used whenever a worker cannot be started or fails, so nothing depends on it.
export function __drWorkerMain(){
  const A = self.__DRCORE, live = new Map();
  // The large finish tables (83 MB, some 30 MB on disk) are kept in the browser's storage, so the next visit,
  // and the workers after a Stop, take them from there instead of building them (some seconds).
  // They carry a version and a checksum; whatever goes wrong - no storage, no room, a damaged
  // or older copy - they are built as before.
  const db = () => new Promise((res, rej) => { const r = indexedDB.open('drfp-tables', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('t'); r.onsuccess = () => res(r.result); r.onerror = r.onblocked = () => rej(r.error); });
  const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const tabTake = async () => { try{ const d = await db();
      try{ const v = await req(d.transaction('t').objectStore('t').get('finish'));
        return !!v && v.ver === A.tabs.ver && v.sum === A.tabs.sum(v.t) && A.tabs.in(v.t); } finally{ d.close(); } }catch(e){ return false; } };
  const tabKeep = async () => { try{ const d = await db(); try{ const t = A.tabs.out(), x = d.transaction('t', 'readwrite');
      x.objectStore('t').put({ ver: A.tabs.ver, sum: A.tabs.sum(t), t }, 'finish');
      await new Promise((res, rej) => { x.oncomplete = res; x.onerror = x.onabort = () => rej(x.error); }); } finally{ d.close(); } }catch(e){} };
  // A worker's first warm job.  On a first visit one worker builds the tables and keeps them;
  // the others wait for that and take them over, instead of all building the same at once.
  // One that waited in vain (nothing could be kept) builds its own without holding the rest up.
  let fresh = true;
  const warmBy = run => { if(!fresh) return run(); fresh = false;
    const L = self.navigator && navigator.locks, name = 'drfp-tables';
    return new Promise((res, rej) => {
      const go = async (got, keep) => { const r = run(); r.then(res, rej); await r; if(!got) await keep(); };
      const own = async () => go(await tabTake(), tabKeep);
      tabTake().then(got => got || !L ? go(got, tabKeep)
        : L.request(name, { ifAvailable: true }, l => l && own().then(() => true))
           .then(ok => ok || L.request(name, () => {}).then(tabTake).then(g => go(g, () => L.request(name, { ifAvailable: true }, l => l && tabKeep())))))
       .catch(rej); }); };
  self.onmessage = (ev) => {
    const { id, op, a } = ev.data;
    // what another worker has found for the same work (see feFin)
    if(op === 'bound'){ const c = live.get(id); if(c) c.b = a; return; }
    const ctx = { b: null, tell: b => self.postMessage({ id, tell: b }) };
    live.set(id, ctx);
    const run = () => __drRun(A, op, a, (label, frac) => self.postMessage({ id, progress: label, frac }), ctx);
    (op === 'warm' ? warmBy(run) : run()).then(
      out => { live.delete(id); self.postMessage({ id, ok:true, out }, out && out.mv && out.off ? A.packBuffers(out) : []); }).catch(
      e => {   // (also when the answer itself could not be sent: the page then does the job)
        live.delete(id); self.postMessage({ id, ok:false, err: String((e && e.message) || e) }); });
  };
}
// A job, stopping for a moment every 25 ms where it can (__drJobG's yields): meanwhile the
// worker answers short questions - a reading, a finish - that come during a long finishing job
export async function __drRun(A, op, a, prog, ctx){
  const g = __drJobG(A, op, a, prog, ctx), now = () => performance.now();
  let t = now(), r = g.next();
  while(!r.done){
    if(now() - t > 25){
      const st = A.prState();
      await new Promise(res => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); res(); }; c.port2.postMessage(0); });
      A.prState(st); t = now();
    }
    r = g.next();
  }
  return r.value;
}
// one unit of search work; runs the same way in the worker and on the page
// prog(label, frac): a new status line (or null to keep it) and how far the job is (0..1)
export function __drJob(A, op, a, prog){ return A.runGen(__drJobG(A, op, a, prog)); }
export function* __drJobG(A, op, a, prog, ctx){
  // build one family's pruning tables ahead of time (a one-move search does just that)
  // (and the finish's own: every family's rows are finished in its worker, DR's too)
  if(op === 'warm'){ A.run('', { goals:[a.g], max:{[a.g]:1}, niss:false }); yield;
    A.warmFinish(); yield; A.warmQt(); return null; }
  const frac = (b, s) => f => prog(null, b + s * f);
  if(op === 'rowFin') return A.rowFinish(a.x, a.scr, a.g, a);
  if(op === 'allFin') return A.allFinish(a.scr, a.n, a.i, a.L, a.cap, a.kp, a.side, a.o);
  if(op === 'scramble') return A.randomScramble({});
  if(op === 'feFin'){
    // DR-Xs: slice fix and finish for the shortest rows of each family, cached on them;
    // progress counts rows over all the families
    // with the Slice EO -> RZP-Xs reading on, only the rows it reads are finished
    // each row's ways in (Slice EO, CO): Best solutions shows each one's best on its own,
    // so each keeps its own bound below
    const gs = Object.keys(a.lists);
    const pick = {};
    for(const g of gs){
      const L = a.lists[g], ix = [];
      for(let i = 0; i < L.length && ix.length < a.max; i++){
        const co = a.xs && a.xs.co;
        const ln = [];
        if(a.xs && (a.xs.on || (co && co.on))){ let r = null;
          if(a.xs.on){ try{ r = A.xsRead({ ...L[i], goal: g }, a.scr, a.xs); }catch(e){} }
          if(r) ln.push('s');
          if(co && co.on && __coLib().coRead(L[i].nm, L[i].im, co) && !A.viaDR(L[i], a.scr)) ln.push('c');
          if(!ln.length) continue; }
        else ln.push('s');
        ix.push([i, ln]);
      }
      pick[g] = ix;
    }
    // Only the best total and the ones a move longer are shown, so the rows are finished
    // hopeful ones first and each only within the best so far + 1.  First every row's slice
    // fixes and their lower bound (cheap), then the rows in order of that bound; a row that
    // cannot reach the cap is dropped.  The rows that can are finished exactly as before,
    // so the best and +1 lists come out the same (checked on 3 scrambles, 194 rows).
    const rows = [];
    for(const g of gs) for(const [i, ln] of pick[g]) rows.push({ g, x: a.lists[g][i], ln });
    const N = Math.max(1, rows.length);
    prog('finishing DR-Xs \u2014 slice fixes', 0);
    const fx = a.fx || A.FX_DEF;
    for(let j = 0; j < rows.length; j++){ const r = rows[j]; yield;
      try{ r.ord = A.fePool(r.x, a.scr, r.g, fx).lb; }catch(e){ r.ord = 99; }
      // with no limit a longer fix may beat the pool's bound: it orders the rows but
      // never drops one (each row's own exact pass prunes against the cap instead)
      r.lb = fx.mode === 'none' ? 0 : r.ord;
      prog(null, 0.25 * (j + 1) / N);
    }
    rows.sort((u, v) => u.ord - v.ord);
    // A finish made with other finishing settings (x.__ffK) comes only when those were at
    // least as wide as these (a narrower slice fix or qt limit now; the page sees to that).
    // One these settings still allow stays as it is (optimal among more, so among these);
    // any other only tells that the row needs at least as many moves as it did.
    if(a.key){
      const picked = new Map(rows.map(r => [r.x, r.g]));
      for(const g of gs) for(const x of a.lists[g]){
        if(x.__ffK === undefined || x.__ffK === a.key || !x.__ff) continue;
        let q0 = null; try{ q0 = JSON.parse(x.__ffK)[0]; }catch(e){}
        if(picked.has(x) && A.feStill(x, a.scr, picked.get(x), fx, a.qt, q0)) continue;
        const opt = x.__ffCap == null || x.__ff.total <= x.__ffCap;
        x.__ffCap = opt ? x.__ff.total - 1 : x.__ffCap;
        delete x.__ff;
      }
    }
    // Each way in needs its own best and every row of it up to that best + 1.  A finish
    // found within its cap (x.__ffCap) is the row's optimum; one found above it is only a
    // finish (the optimum is somewhere above the cap), and none at all means the row needs
    // more than the cap.  First every row is finished within the best of both ways + 1 (as
    // one bound, the quickest); then each way in looks again at its rows that are not known
    // up to its own best + 1.
    const best = { s: Infinity, c: Infinity };
    const SLB = a.brk && (a.brk.h1 || a.brk.ax || a.brk.h2) ? A.BRK_SL : 0;
    // finishes kept from the last time (the same finishing settings) bound each way's best
    // from the start, so a change of reading (often a narrower one) finishes only the rows
    // the new best + 1 needs, not every row again with no bound
    for(const r of rows) if(r.x.__ff) for(const l of r.ln) best[l] = Math.min(best[l], r.x.__ff.total);
    const known = x => x.__ff && (x.__ffCap == null || x.__ff.total <= x.__ffCap) ? Infinity
                     : x.__ffCap != null ? x.__ffCap : -1;
    const fin = (r, cap, fr0, fr1) => {
      const x = r.x;
      if(known(x) >= cap) return;
      if(r.lb - SLB > cap){ if(x.__ff === undefined) x.__ff = null; x.__ffCap = Math.max(known(x), r.lb - SLB - 1); return; }
      delete x.__ff;
      let f = null;
      try{ f = A.withProg(() => A.feFinish(x, a.scr, r.g, fx, a.qt, cap, a.brk), q => prog(null, fr0 + (fr1 - fr0) * q)); }
      catch(e){ x.__ff = null; }
      x.__ffCap = cap;
      if(f) for(const l of r.ln) if(f.total < best[l]) best[l] = f.total;
    };
    for(let j = 0; j < rows.length; j++){ const r = rows[j]; yield;
      if(j % 5 === 0) prog('finishing DR-Xs \u2014 ' + j + ' / ' + rows.length, 0.25 + 0.7 * j / N);
      fin(r, Math.min(best.s, best.c) + 1, 0.25 + 0.7 * j / N, 0.25 + 0.7 * (j + 1) / N);
    }
    // each way in: its rows not yet known up to its own best + 1
    for(const l of ['s', 'c']){
      const L = rows.filter(r => r.ln.includes(l));
      for(let k = 0; k < L.length; k++){
        if(known(L[k].x) >= best[l] + 1) continue;
        yield;
        prog('finishing DR-Xs \u2014 checking', 0.95 + 0.05 * k / L.length);
        fin(L[k], best[l] + 1, 0.95, 0.95);
      }
    }
    for(const r of rows){ delete r.x.__fp; if(r.x.__ff === undefined) r.x.__ff = null; }
    // every row now holds what is known of it under these settings
    if(a.key) for(const g of gs) for(const x of a.lists[g]) x.__ffK = a.key;
    prog(null, 1);
    return a.lists;
  }
  // the same work a few rows at a time, for several workers (see feSplit): first which ways in
  // read each row and the bound its slice fixes give, then the finishes
  if(op === 'feOrd'){
    const fx = a.fx || A.FX_DEF, co = a.xs && a.xs.co, out = [], { coRead } = __coLib();
    for(const { g, x } of a.rows){ yield;
      const ln = [];
      if(a.xs && (a.xs.on || (co && co.on))){ let r = null;
        if(a.xs.on){ try{ r = A.xsRead({ ...x, goal: g }, a.scr, a.xs); }catch(e){} }
        if(r) ln.push('s');
        if(co && co.on && coRead(x.nm, x.im, co) && !A.viaDR(x, a.scr)) ln.push('c'); }
      else ln.push('s');
      let ord = 99, keep = false;
      if(ln.length){
        try{ ord = A.fePool(x, a.scr, g, fx).lb; }catch(e){}
        if(a.key && x.__ffK !== undefined && x.__ffK !== a.key && x.__ff){ let q0 = null; try{ q0 = JSON.parse(x.__ffK)[0]; }catch(e){}
          keep = A.feStill(x, a.scr, g, fx, a.qt, q0); }
        delete x.__fp;
      }
      out.push({ ln, ord, keep });
    }
    return out;
  }
  if(op === 'feRow'){
    let f = null;
    try{ f = A.feFinish(a.x, a.scr, a.g, a.fx || A.FX_DEF, a.qt, a.cap, a.brk); }catch(e){}
    return f || null;
  }
  if(op === 'zcFin'){
    // DR-0cXe: the DR step and the optimal finish, for the rows the route reads, hopeful
    // ones first and each only within the best so far + 1 (as for DR-Xs).  Each way in (EO,
    // Shiftable EO) is read and finished on its own with its own bounds, as Best solutions
    // shows each one's best; a row's result is { lanes: true, e: ..., s: ... }.
    const fx = a.fx || A.ZX_DEF, rows = [];
    const lanes = [['e', { ...a.set, shOn: false }], ['s', { ...a.set, eoOn: false }]]
      .filter(([l]) => l === 'e' ? a.set.eoOn !== false : !!a.set.shOn);
    for(const g of Object.keys(a.lists)){
      let n = 0;
      for(const x of a.lists[g]){
        if(x.len > a.lim[g] || n >= a.max) continue;
        let any = false;
        for(const [l, st] of lanes){
          const xg = { ...x, goal: g, __zf: undefined };
          let r = null; try{ r = A.zcRead(xg, a.scr, st); }catch(e){}
          if(!r) continue;
          any = true; rows.push({ x, xg, r, l, st });
        }
        if(any) n++;
      }
    }
    const out = new Map();
    const put = (x, l, f) => { const o = out.get(x) || (x.__zf && x.__zf.lanes ? { ...x.__zf } : { lanes: true });
      o[l] = f; out.set(x, o); };
    // from one RZP only up to its shortest + span (the rest are not finished or shown)
    if(a.set && a.set.span != null){
      const kept = new Set(A.spanKeep(rows, e => e.l + '|' + e.xg.goal + '|' + A.prefixKey(e.r.lines.slice(0, -1)),
                                      e => e.x.len, a.set.span));
      for(const e of rows) if(!kept.has(e)) put(e.x, e.l, null);
      rows.splice(0, rows.length, ...rows.filter(e => kept.has(e)));
    }
    const N = Math.max(1, rows.length);
    // one DR-step pool per row, shared by its ways in
    const pools = new Map();
    for(let j = 0; j < rows.length; j++){ const r = rows[j]; yield;
      if(j % 5 === 0) prog('finishing DR-0cXe — DR steps ' + j + ' / ' + rows.length, 0.4 * j / N);
      try{ let P = pools.get(r.x); if(!P){ P = A.zcPool(r.xg, a.scr, fx); pools.set(r.x, P); } else r.xg.__zp = P;
           r.ord = P.lb; r.trig = P.trig; }catch(e){ r.ord = 99; r.trig = false; }
    }
    // rows with a trigger first (they are shown first), each group with its own bound
    rows.sort((u, v) => (v.trig - u.trig) || u.ord - v.ord);
    const best = { e: Infinity, s: Infinity }, bestT = { e: Infinity, s: Infinity };
    for(let j = 0; j < rows.length; j++){ const r = rows[j]; yield;
      if(j % 5 === 0) prog('finishing DR-0cXe — ' + j + ' / ' + rows.length, 0.4 + 0.6 * j / N);
      const prev = r.x.__zf && r.x.__zf.lanes ? r.x.__zf[r.l] : undefined;   // kept from an earlier search
      let f = prev !== undefined ? prev : null;
      // a row without a trigger only matters while no trigger solution was found
      const bd = r.trig ? bestT[r.l] : (bestT[r.l] < Infinity ? -1 : best[r.l]);
      const SLZ = a.set && a.set.brk && (a.set.brk.h1 || a.set.brk.ax || a.set.brk.h2) ? A.BRK_SL : 0;
      if(prev === undefined && r.ord - SLZ <= bd + 1){
        if(!r.xg.__zp && pools.get(r.x)) r.xg.__zp = pools.get(r.x);
        try{ f = A.zcFinish(r.xg, a.scr, r.st, fx, a.qt, bd + 1); }catch(e){ f = null; }
      }
      put(r.x, r.l, f);
      if(f && f.total < best[r.l]) best[r.l] = f.total;
      if(f && f.trig && f.total < bestT[r.l]) bestT[r.l] = f.total;
    }
    for(const [x, o] of out) x.__zf = o;
    prog(null, 1);
    return a.lists;
  }
  // DR: one axis; with a.sid its rows stay here and a pack of them is given (see drKeep)
  if(op === 'DR'){ const L = A.run(a.scr, { ...a.opt, onFrac: frac(0, 1) }).DR.list;
    return a.sid ? A.drKeep(a.sid, a.scr, a.opt.axes[0], L) : L; }
  // the readings of those rows; null when they are not here (the worker was started again)
  if(op === 'load'){ A.drLoad(a.sid, a.scr, a.pack, a.axes); return true; }
  if(op === 'read') return A.drRead(a.sid, a.axes, a.lim);
  if(op === 'kinds') return yield* A.drKindsG(a.sid, a.axes, a.lims);
  // the first steps the rows of the other families read through (All results, from): for each
  // family a bit mask a row, under any of the settings of a.tries
  if(op === 'famKinds'){
    const out = {}, { coRead } = __coLib();
    for(const g of Object.keys(a.lists)){
      const L = a.lists[g], m = out[g] = new Uint8Array(L.length);
      if(g === 'pseudo'){
        for(let i = 0; i < L.length; i += 50){ const part = L.slice(i, i + 50), ks = A.psKinds(part, a.tries, a.scr);
          part.forEach((x, k) => { const s = ks.get(x); if(s) m[i + k] = (s.has('eo') ? 1 : 0) | (s.has('z') ? 2 : 0); }); yield; }
        continue;
      }
      for(let i = 0; i < L.length; i++){ const x = { ...L[i], goal: g }; if(i % 20 === 0) yield;
        if(/^fe/.test(g)){
          for(const S of a.tries){ let r = null; try{ r = A.xsRead(x, a.scr, S); }catch(e){} if(r){ m[i] |= 1; break; } }
          // CO first: within the CO moves and NISS, whether or not the CO way in is on
          if(coRead(x.nm, x.im, { ...a.co, on: true })) m[i] |= 2;
        } else for(const S of a.tries){
          try{ if(A.zcRead(x, a.scr, { ...S, eoOn: true, shOn: false })) m[i] |= 1; }catch(e){}
          try{ if(A.zcRead(x, a.scr, { ...S, eoOn: false, shOn: true })) m[i] |= 2; }catch(e){}
        }
      }
    }
    return out;
  }
  // pseudo DR: each way in (EO, EO-0s8d) on its own, as Best solutions shows each one's
  // best: { key, val: { n: route, z: route } }
  function* psRoutes(list, ps, scr, f0){
    try{ const Ls = ps.lanes || {}, val = {};
         const ways = ['n', 'z'].filter(k => Ls[k] ? Ls[k].on !== false : k === 'n');
         for(let i = 0; i < ways.length; i++){ const k = ways[i];
           const only = { ...ps, lanes: Object.fromEntries(['n', 'z'].map(m => [m, { ...(Ls[m] || {}), on: m === k }])) };
           val[k] = yield* A.withProgG(A.pseudoRouteG(list, only, scr), frac(f0 + (1 - f0) * i / ways.length, (1 - f0) / ways.length));
         }
         return { key: JSON.stringify(ps), val }; }
    catch(e){ return null; }
  }
  // the pseudo DR route again, for new settings, from the rows already found (no search of
  // the family; the short pass from the EOs runs again, it takes well under a second)
  if(op === 'psRoute'){ prog('finishing pseudo DR', 0); return yield* psRoutes(a.list, a.ps, a.scr, 0); }
  // the finishing work after the search gets its share of the bar
  const sh = a.g === 'pseudo' ? 0.55 : a.feMax ? 0.4 : 1;
  const r = A.run(a.scr, { ...a.opt, onFrac: frac(0, sh) })[a.g];
  if(a.g === 'pseudo'){
    prog('finishing pseudo DR from EO', sh);
    r.route = yield* psRoutes(r.list, a.ps, a.scr, sh);
  }
  if(a.feMax){
    // DR-Xs: slice fix and finish for the shortest rows, cached on them
    const n = Math.min(r.list.length, a.feMax);
    for(let i = 0; i < n; i++){
      prog(i % 5 === 0 ? 'finishing ' + a.label + ' \u2014 ' + i + ' / ' + n : null, sh + (1 - sh) * i / n);
      try{ A.feFinish(r.list[i], a.scr, a.g, a.fx || A.FX_DEF, a.qt); }catch(e){ r.list[i].__ff = null; }
    }
  }
  prog(null, 1);
  return r;
}
export let __W = null, __Wbroken = false, __Wseq = 0;
export const __Wpend = new Map();
// The pruning tables take a few seconds per family the first time.  Once the page is up,
// the worker builds them one family at a time while nothing else is queued, so the first
// search does not pay for them.  A search started meanwhile waits for at most the one
// family being built.
// [family, lane]: each lane's worker builds the tables its own jobs use
export const drAt = x => __Wn >= 3 ? x : laneOf('dr');       // the worker that searches DR axis x
export const WARM_ALL = [['DR', 'dr'], ['fe1s', 'xs'], ['pseudo', 'ps'], ['0c2e', 'zc'], ['0c4e', 'zc']];   // fe2s, fe3s share fe1s's tables
export const __warmQ = [];
// Random scrambles come from a worker of their own, so a search or the table building in
// the main worker never holds them up.  It starts building its tables when the page opens
// and keeps three scrambles made ahead; a press of Random takes one at once and the worker
// makes the next.
export let __SW = null, __SWbroken = false, __SWseq = 0;
export const __SWpend = new Map(), __scrQ = [];
// the scrambles made ahead are also kept in the browser, so on the next visit the first
// press of Random is answered at once (each one is used only once)
export const SCRQ_KEY = 'drfp-scrq';
export const scrQSave = () => { try{ localStorage.setItem(SCRQ_KEY, JSON.stringify(__scrQ)); }catch(e){} };
try{ const q = JSON.parse(localStorage.getItem(SCRQ_KEY) || '[]');
     if(Array.isArray(q)) for(const t of q) if(typeof t === 'string' && /^R' U' F .+ R' U' F$/.test(t)) __scrQ.push(t); }catch(e){}
export let __scrFilling = null;
export function scrWorker(){
  if(__SW || __SWbroken) return __SW;
  try{
    const src = __drEngine.toString() + '\n__drEngine();\n' + __coLib.toString() + '\n' + __drJobG.toString() + '\n' + __drRun.toString()
              + '\n(' + __drWorkerMain.toString() + ')();';
    const w = new Worker(URL.createObjectURL(new Blob([src], { type:'text/javascript' })));
    w.onmessage = ev => { const m = ev.data, p = __SWpend.get(m.id);
      if(!p || 'progress' in m || 'frac' in m) return;
      __SWpend.delete(m.id); if(m.ok) p.res(m.out); else p.rej(new Error('scramble')); };
    w.onerror = ev => { if(ev && ev.preventDefault) ev.preventDefault();
      __SWbroken = true; __SW = null; try{ w.terminate(); }catch(e){}
      const ps = [...__SWpend.values()]; __SWpend.clear(); for(const p of ps) p.rej(new Error('scramble')); };
    __SW = w;
  }catch(e){ __SWbroken = true; __SW = null; }
  return __SW;
}
export function scrMake(){
  const w = scrWorker();
  if(!w) return callEngine('scramble', {});        // no second worker: the main one, or the page
  return new Promise((res, rej) => { const id = ++__SWseq; __SWpend.set(id, { res, rej });
    w.postMessage({ id, op:'scramble', a:{} }); });
}
// keep three made ahead (one job at a time)
// (with three ready the worker is let go after a while: its tables are not needed until the
// next one is, and building them takes about two seconds)
let __SWrest = null;
export function scrFill(){
  clearTimeout(__SWrest);
  if(!__scrFilling && __scrQ.length >= 3 && __SW)
    __SWrest = setTimeout(() => { if(__SW && !__SWpend.size){ try{ __SW.terminate(); }catch(e){} __SW = null; } }, 20000);
  if(__scrFilling || __scrQ.length >= 3) return __scrFilling;
  __scrFilling = scrMake().then(t => { __scrFilling = null; if(t){ __scrQ.push(t); scrQSave(); } scrFill(); return t; },
                                e => { __scrFilling = null; throw e; });
  return __scrFilling;
}
export let __warmOn = false;
export function engineWarm(){
  if(__warmOn) return;
  // (the DR axes are searched side by side with three workers or more)
  __warmQ.length = 0; __warmQ.push(...(__Wn >= 3 ? [['DR', 1], ['DR', 2]] : []), ...WARM_ALL);
  __warmOn = true;
  // one queue per worker, run side by side; a worker with a job in hand is left alone
  const next = l => {
    if(__Wbroken) return;
    const k = __warmQ.findIndex(([, kind]) => (typeof kind === 'number' ? kind : laneOf(kind)) === l);
    if(k < 0) return;
    if([...__Wpend.values()].some(p => p.w === __Ws[l])){ setTimeout(() => next(l), 500); return; }
    const [g] = __warmQ.splice(k, 1)[0];
    callEngine('warm', { g }, null, null, l).then(() => next(l), () => next(l));
  };
  const lanes = () => [...new Set(Object.values(LANE_MAP[__Wn]))];
  // the scramble worker goes first (its tables are small), so Random is ready within about
  // a second; the search tables are built after that, without the two competing for the CPU
  let started = false;
  const start = () => { if(started) return; started = true;
    for(const l of lanes()) if(engineWorker(l)) setTimeout(() => next(l), 50); };
  try{ const f = scrFill(); if(f) f.then(start, start); else start(); }catch(e){ start(); }
  setTimeout(start, 4000);
}
// Search workers.  The jobs fall into four lanes - DR, DR-Xs, pseudo DR, DR-0cXe - that
// do not wait for each other, so each lane can have a worker of its own and run on its
// own core.  A worker only builds the tables of its own lanes.  Smaller devices fold the
// lanes onto fewer workers (one worker: everything in order, as before).
export const __Wn = (() => { try{
  const c = (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 2;
  const m = (typeof navigator !== 'undefined' && navigator.deviceMemory) || 8;
  return Math.max(1, Math.min(4, c - 1, m < 4 ? 2 : 4)); }catch(e){ return 1; } })();
// lanes onto workers, balanced on the time each lane takes (DR-Xs and DR-0cXe the most)
export const LANE_MAP = { 1:{ dr:0, xs:0, ps:0, zc:0 }, 2:{ dr:0, zc:0, xs:1, ps:1 },
                   3:{ dr:0, ps:0, xs:1, zc:2 }, 4:{ dr:0, xs:1, ps:2, zc:3 } };
export const laneOf = kind => LANE_MAP[__Wn][kind] || 0;
export const __Ws = [];
export function engineWorker(l = 0){
  if(__Wbroken) return null;
  if(__Ws[l]) return __Ws[l];
  try{
    const src = __drEngine.toString() + '\n__drEngine();\n' + __coLib.toString() + '\n' + __drJobG.toString() + '\n' + __drRun.toString()
              + '\n(' + __drWorkerMain.toString() + ')();';
    const url = URL.createObjectURL(new Blob([src], { type:'text/javascript' }));
    const w = new Worker(url);
    w.onmessage = ev => {
      const m = ev.data, p = __Wpend.get(m.id);
      if(!p) return;
      if('progress' in m || 'frac' in m){
        if(m.progress != null && p.onProg) p.onProg(m.progress);
        if(m.frac != null && p.onFrac) p.onFrac(m.frac);
        return; }
      __Wpend.delete(m.id);
      if(m.ok) p.res(m.out); else p.fallback();      // retried on the page
    };
    // a worker that cannot even load (blocked, or the source does not stand alone) is
    // given up for good, and whatever it held is redone on the page
    w.onerror = ev => {
      if(ev && ev.preventDefault) ev.preventDefault();
      __Wbroken = true;
      for(let k = 0; k < __Ws.length; k++) if(__Ws[k] === w) __Ws[k] = null;
      try{ w.terminate(); }catch(e){}
      const ps = [...__Wpend.entries()].filter(([, p]) => p.w === w);
      for(const [id, p] of ps){ __Wpend.delete(id); p.fallback(); }
    };
    __Ws[l] = w; if(l === 0) __W = w;
  }catch(e){ __Wbroken = true; }
  return __Ws[l] || null;
}
// Stop: the workers are thrown away mid-job (their tables go with them and are rebuilt on
// the next search) and every job they held ends with STOPPED.  On the page (no worker) a
// job cannot be cut short; the search then stops before the next job.
export const STOPPED = '__stopped';
export function stopEngine(){
  for(let k = 0; k < __Ws.length; k++){ const w = __Ws[k]; if(!w) continue; __Ws[k] = null; try{ w.terminate(); }catch(e){} }
  __W = null;
  const ps = [...__Wpend.values()]; __Wpend.clear();
  for(const p of ps) p.rej && p.rej(new Error(STOPPED));
  // the tables are built again, lane by lane, while nothing else runs
  __warmOn = false; __warmQ.length = 0; setTimeout(engineWarm, 1500);
}
export function callEngine(op, a, onProg, onFrac, lane = 0){
  const A = typeof window!=='undefined' ? window.__DRCORE : null;
  // warming up is only worth it off the page; on the page it would just block it
  const local = op === 'warm' ? () => Promise.resolve(null)
                              : () => new Promise((res, rej) => setTimeout(() => {
    __drRun(A, op, a, (l, f) => { if(l != null && onProg) onProg(l);
                                  if(f != null && onFrac) onFrac(f); }).then(res, rej);
  }, 20));
  const w = engineWorker(lane);
  if(!w) return local();
  return new Promise((res, rej) => {
    const id = ++__Wseq;
    __Wpend.set(id, { res, rej, onProg, onFrac, w, fallback: () => local().then(res, rej) });
    try{ w.postMessage({ id, op, a }); }
    catch(e){ __Wpend.delete(id); local().then(res, rej); }
  });
}

// The DR rows on the page: the packs of the axes as one, shortest first (the axes in order),
// so that row i is the worker's row i
export function drJoin(packs){
  const P = packs.filter(Boolean); if(!P.length) return null; if(P.length === 1) return P[0];
  const n = P.reduce((m, p) => m + p.n, 0), t = P.reduce((m, p) => m + p.mv.length, 0), o = { n, off: new Uint32Array(n + 1), mv: new Uint8Array(t) };
  const K = Object.keys(P[0]).filter(k => k !== 'n' && k !== 'off' && k !== 'mv');
  for(const k of K) o[k] = new P[0][k].constructor(n);
  const cnt = new Uint32Array(66); for(const p of P) for(let i = 0; i < p.n; i++) cnt[p.off[i + 1] - p.off[i] + 1]++;
  for(let l = 1; l < 66; l++) cnt[l] += cnt[l - 1];
  const at = P.map(p => new Uint32Array(p.n));
  P.forEach((p, j) => { for(let i = 0; i < p.n; i++){ const l = p.off[i + 1] - p.off[i], r = at[j][i] = cnt[l]++; o.off[r + 1] = l; } });
  for(let i = 0; i < n; i++) o.off[i + 1] += o.off[i];
  P.forEach((p, j) => { for(let i = 0; i < p.n; i++){ const r = at[j][i]; o.mv.set(p.mv.subarray(p.off[i], p.off[i + 1]), o.off[r]); for(const k of K) o[k][r] = p[k][i]; } });
  return o;
}
// Ask the workers that hold the rows (raw.at: each axis's worker); one that was started again
// (Stop) gets its rows first.  With several, each reads its own axes and the answers are put
// in the order one worker would give.
export async function askRows(raw, op, a){
  const W = [...new Set(raw.axes.map(x => raw.at[x]))];
  const part = await Promise.all(W.map(async l => {
    const axes = raw.axes.filter(x => raw.at[x] === l), ask = () => callEngine(op, { ...a, sid: raw.sid, axes }, null, null, l);
    let r = await ask();
    if(r == null){ await callEngine('load', { sid: raw.sid, scr: raw.scramble, axes, pack: raw.pack }, null, null, l); r = await ask(); }
    return r; }));
  if(op === 'read'){
    const all = part.length === 1 ? part[0] || [] : [].concat(...part.map(p => p || []))
      .sort((u, v) => { for(let k = 0; k < u.__o.length; k++) if(u.__o[k] !== v.__o[k]) return u.__o[k] - v.__o[k]; return 0; });
    for(const q of all) delete q.__o;
    return all;
  }
  if(part.length === 1 || part.some(p => !p)) return part[0];
  const p = raw.pack, out = new Uint8Array(p.n), of = {}, n = W.map(() => 0); W.forEach((l, k) => raw.axes.forEach(x => { if(raw.at[x] === l) of[x] = k; }));
  for(let i = 0; i < p.n; i++){ const k = of[p.ax[i]]; out[i] = part[k][n[k]++]; }
  return out;
}
// DR-Xs finishing on several workers: what the job feFin does in one, with the rows handed out
// one after another to the workers that are free (free: for each worker a promise that it is
// done with its own jobs).  A row's finish does not depend on the cap it is looked for with,
// only whether it is found, so every row up to a way in's best + 1 comes out the same.
export async function feSplit(a, free, onP, onF){
  const gs = Object.keys(a.lists), all = [];
  for(const g of gs) for(const x of a.lists[g]) all.push({ g, x, own: -1 });
  const none = a.fx && a.fx.mode === 'none', SLB = a.brk && (a.brk.h1 || a.brk.ax || a.brk.h2) ? 2 : 0;
  let stop = false;
  // hand out work: take(l, done) gives a promise of one piece of work for worker l, or null;
  // done() ends this round.  Each round has its own done and hands out nothing once it is over:
  // a worker that comes free only later must not end, or add to, the round after it
  const share = async take => { let left = free.length, over = false;
    try{ await new Promise((res, rej) => {
      // (a worker still at its own jobs is not waited for once there is nothing left to do)
      const done = () => { over = true; res(); };
      free.forEach(async (p, l) => { try{ await p; while(!over && !stop){ const w = take(l, done); if(!w) break; await w; } if(!--left) res(); }catch(e){ stop = true; rej(e); } }); });
    } finally{ over = true; } };
  let at = 0, open = 0;
  if(onP) onP('finishing DR-Xs \u2014 slice fixes');
  if(all.length) await share((l, done) => { if(at >= all.length) return null;
    const part = all.slice(at, at += 6); open++;
    return callEngine('feOrd', { scr: a.scr, xs: a.xs, fx: a.fx, qt: a.qt, key: a.key, rows: part.map(({ g, x }) => ({ g, x })) }, null, null, l)
      .then(r => { r.forEach((o, i) => Object.assign(part[i], o, { own: l })); open--; if(onF) onF(0.25 * Math.min(1, at / all.length)); if(at >= all.length && !open) done(); }); });
  // a finish made with other settings stays when these still allow it; if not, it tells that
  // the row needs at least as many moves
  if(a.key) for(const { x, keep } of all){ if(x.__ffK === undefined || x.__ffK === a.key || !x.__ff || keep) continue;
    const opt = x.__ffCap == null || x.__ff.total <= x.__ffCap; x.__ffCap = opt ? x.__ff.total - 1 : x.__ffCap; delete x.__ff; }
  const rows = all.filter(r => r.ln.length); for(const r of rows) r.lb = none ? 0 : r.ord;
  rows.sort((u, v) => u.ord - v.ord);
  const best = { s: Infinity, c: Infinity };
  for(const r of rows) if(r.x.__ff) for(const l of r.ln) best[l] = Math.min(best[l], r.x.__ff.total);
  const known = x => x.__ff && (x.__ffCap == null || x.__ff.total <= x.__ffCap) ? Infinity : x.__ffCap != null ? x.__ffCap : -1;
  // every row of L finished within cap(), the hopeful ones first
  const pass = async (L, cap, f0, f1, say) => {
    const todo = L.slice(); let run = 0, n = 0;
    const next = (l, done) => { const end = () => { if(!todo.length && !run) done(); };
      for(;;){
        if(!todo.length){ end(); return null; }
        const mine = todo.findIndex(r => r.own === l), r = todo.splice(mine < 0 ? 0 : mine, 1)[0], x = r.x, c = cap();
        n++; if(known(x) >= c) continue;
        if(r.lb - SLB > c){ if(x.__ff === undefined) x.__ff = null; x.__ffCap = Math.max(known(x), r.lb - SLB - 1); continue; }
        run++; if(onP) onP(say(n, L.length)); if(onF) onF(f0 + (f1 - f0) * n / Math.max(1, L.length));
        const { __ff, __ffCap, __ffK, ...y } = x;
        return callEngine('feRow', { scr: a.scr, x: y, g: r.g, fx: a.fx, qt: a.qt, cap: c, brk: a.brk }, null, null, l)
          .then(f => { run--; x.__ff = f; x.__ffCap = c; if(f) for(const k of r.ln) if(f.total < best[k]) best[k] = f.total; end(); });
      } };
    if(L.length) await share(next);
  };
  await pass(rows, () => Math.min(best.s, best.c) + 1, 0.25, 0.95, (n, N) => 'finishing DR-Xs \u2014 ' + n + ' / ' + N);
  for(const k of ['s', 'c']) await pass(rows.filter(r => r.ln.includes(k) && known(r.x) < best[k] + 1), () => best[k] + 1, 0.95, 1, () => 'finishing DR-Xs \u2014 checking');
  for(const r of rows) if(r.x.__ff === undefined) r.x.__ff = null;
  if(a.key) for(const { x } of all) x.__ffK = a.key;
  if(onF) onF(1);
  return a.lists;
}

export const AX = ['UD','RL','FB'];
export const LABEL = { DR:'DR', fe1s:'DR-1s', fe2s:'DR-2s', fe3s:'DR-3s', pseudo:'pseudo DR',
                '0c2e':'DR-0c2e', '0c4e':'DR-0c4e', '0c8e':'DR-0c8e' };
export const CAP   = { DR:14, fe1s:10, fe2s:10, fe3s:10, pseudo:11, '0c2e':9, '0c4e':9, '0c8e':9 };
export const CSS = `
  @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=IBM+Plex+Sans:wght@400;500;600;700&display=swap');
  .wrap{--bg:#15171c;--panel:#1c1f26;--sunk:#111318;--line:#2a2e38;--line2:#3a3f4c;
    --row:#23262e;--row2:#2f3440;--cell:#363b48;
    --txt:#f0f2f6;--mut:#b6bdca;--dim:#9aa2b2;--edge:#747d90;--sel:#3d4453;--focus:#9ccbff;
    --eo:#76b4ff;--rzp:#f0995b;--dr:#6fc884;--htr:#cbb042;--fin:#df92d8;--err:#ff8a80;
    --mono:"IBM Plex Mono",ui-monospace,Menlo,Consolas,monospace;
    background:var(--bg);color:var(--txt);min-height:100vh;width:100%;
    padding:1.4rem 1.5rem 3rem;
    font-family:"IBM Plex Sans","Helvetica Neue",Helvetica,Arial,sans-serif;
    --r:1rem;font-size:calc(.92*var(--r));line-height:1.55;-webkit-font-smoothing:antialiased}
  .wrap,.wrap *,.wrap *::before,.wrap *::after{box-sizing:border-box}
  /* results of the settings before, while the new ones are being read (only when it takes a moment) */
  .rding{opacity:.55;transition:opacity .15s .25s}
  /* no blue flash where a tap lands on a phone (the pressed state shows it instead) */
  .wrap,.wrap *{-webkit-tap-highlight-color:transparent}
  :where(.wrap) button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer}
  .wrap :focus-visible{outline:2px solid var(--focus);outline-offset:2px;border-radius:4px}
  .wrap [tabindex="-1"]:focus{outline:none}
  .wrap .seg button:focus-visible,.wrap .opener:focus-visible,.wrap .hs:focus-visible,.wrap .br-tg:focus-visible,.wrap .tr:focus-visible{outline:2px solid var(--focus);outline-offset:-2px}
  .shell{max-width:1240px;margin:0 auto}
  /* Object size: the content and the dialogs scale, the page background stays full size */
  .shell, .modal-bg{zoom:var(--z,1)}
  .wrap{--b:1} .wrap.bt-l{--b:1.22} .wrap.bt-xl{--b:1.5}      /* Button size */
  .wrap.sz-s{--r:.92rem} .wrap.sz-l{--r:1.16rem}
  .wrap.light{--bg:#f4f5f7;--panel:#ffffff;--sunk:#f7f8fa;--line:#dfe2e8;--line2:#c3c8d1;
    --row:#eff1f4;--row2:#e2e5eb;--cell:#d3d7df;
    --txt:#14171d;--mut:#454b57;--dim:#5a616e;--edge:#7f8795;--sel:#cfd5df;--focus:#1a5fd0;--eo:#2a62a8;--rzp:#964a00;--dr:#19713a;--htr:#735b00;
    --fin:#8a4385;--err:#b92020}
  .wrap .top-set{margin-left:auto;margin-right:-.35rem;display:inline-flex;align-items:center;justify-content:center;width:calc(2.1rem*var(--b));height:calc(2.1rem*var(--b));padding:0;line-height:0;
    border:0;background:none;color:var(--mut);border-radius:6px}
  .wrap .top-set:hover{color:var(--txt);background:var(--row)}

  /* top: title, then the scramble with its Search button and progress */
  .top{display:flex;align-items:center;gap:.9rem;margin-bottom:.9rem}
  .top h1{font-size:calc(1.75*var(--r));font-weight:700;margin:0;letter-spacing:-.015em;line-height:1.15}
  .top h1 .ver{font-size:calc(.8*var(--r));font-weight:500;color:var(--dim);letter-spacing:0;margin-left:.35rem;font-family:var(--mono)}
  .top p{margin:0;color:var(--mut);font-size:calc(.88*var(--r))}
  .scr{margin-bottom:1.3rem}
  .scr-box{position:relative;display:flex;align-items:stretch;background:var(--sunk);
    border:1px solid var(--line);border-radius:10px;overflow:hidden}
  .scr-box:focus-within{border-color:var(--line2)}
  .wrap .scr-box input:focus-visible,.wrap .mq input:focus-visible{outline:none}
  .scr-box input{flex:1;min-width:0;background:transparent;border:0;outline:0;
    padding:.85rem 1rem;color:var(--txt);font-family:var(--mono);font-size:calc(.95*var(--r));
    letter-spacing:.01em}
  .scr-box input::placeholder{color:var(--dim)}
  .go{margin:.35rem;padding:0 1.3rem;border-radius:7px;background:var(--txt);
    color:var(--bg);font-weight:600;white-space:nowrap}
  .go:hover:not(:disabled){opacity:.88}
  /* quiet text buttons under the scramble, away from Search: Random scramble, then the history */
  /* Random scramble and Past scrambles: outlined buttons with an icon under the bar, apart from
     the filled Search button */
  .scr-ln{display:flex;flex-wrap:wrap;align-items:center;gap:.5rem;margin-top:.7rem}
  .rnd-t{display:inline-flex;align-items:center;gap:.45rem;min-height:calc(2rem*var(--b));padding:.25rem .8rem .25rem .65rem;
    border:1px solid var(--line2);border-radius:7px;background:var(--panel);color:var(--txt);
    font-size:calc(.88*var(--r));font-weight:500;white-space:nowrap}
  .rnd-t svg{flex:none;color:var(--mut)}
  .rnd-t .n{color:var(--dim);font-weight:400;font-variant-numeric:tabular-nums}
  .rnd-t:hover:not(:disabled){border-color:var(--txt)}
  .rnd-t:hover:not(:disabled) svg{color:var(--txt)}
  .rnd-t:disabled{opacity:.5;cursor:default}
  .hist{list-style:none;margin:0;padding:0}
  .hist li{display:flex;align-items:flex-start;gap:.4rem;border-bottom:1px solid var(--line)}
  .hist li:last-child{border-bottom:0}
  .hist .hs{flex:1;min-width:0;text-align:left;background:none;padding:.55rem .3rem;color:var(--txt);border-radius:6px}
  .hist .hs:hover{background:var(--sunk)}
  .hist .hs code{display:block;font-family:var(--mono);font-size:calc(.88*var(--r));white-space:normal;word-break:break-word;line-height:1.45}
  .hist .hs small{display:block;color:var(--dim);font-size:calc(.8*var(--r));margin-top:.15rem}
  .hist .hs.cur code{font-weight:700}
  .hist .hx{display:inline-flex;align-items:center;justify-content:center;width:calc(1.9rem*var(--b));height:calc(1.9rem*var(--b));margin-top:.25rem;color:var(--dim);border-radius:6px}
  .hist .hx:hover{color:var(--txt);background:var(--row)}
  .hist-e{color:var(--mut);font-size:calc(.88*var(--r));margin:0}
  .go:disabled{opacity:.5;cursor:default}
  .go.stop{background:transparent;color:var(--txt);box-shadow:inset 0 0 0 1px var(--line2)}
  .prog{position:absolute;left:0;bottom:0;height:3px;background:var(--dr);
    transition:width .12s linear}
  .scr-st{display:flex;justify-content:flex-end;gap:1rem;flex:1;min-width:0;margin-left:.4rem;font-size:calc(.84*var(--r));color:var(--mut)}
  .scr-st .pc{font-family:var(--mono);color:var(--txt)}
  .scr-st .err{color:var(--err)}
  .scr-net{margin-top:.5rem}
  .net{display:block}
  .net .net-bg{fill:var(--net-bg, #0d0d0d)}
  .net-prev{margin:.4rem 0 .2rem}
  .swr{display:inline-flex;gap:.35rem;flex-wrap:wrap;justify-content:flex-end}
  .sw-c{width:calc(1.55rem*var(--b));height:calc(1.55rem*var(--b));border-radius:6px;border:1px solid var(--line);background:var(--sc);padding:0;cursor:pointer}
  .sw-c.on{outline:2px solid var(--txt);outline-offset:2px}

  /* two columns: settings on the left, results on the right */
  .main{display:grid;grid-template-columns:minmax(0,370px) minmax(0,1fr);gap:1.4rem;
    align-items:start}
  .panel{background:var(--panel);border:1px solid var(--line);border-radius:12px;
    padding:.9rem .95rem 1rem}
  .set{align-self:start}
  .set-ft{display:flex;justify-content:flex-end;gap:.6rem;margin-top:.9rem}
  .hist-bt{display:flex;gap:.4rem;margin-right:auto}
  .hist-bt button{display:inline-flex;align-items:center;justify-content:center;padding:.28rem .55rem;color:var(--txt)}
  .hist-bt svg path{stroke-width:2.1}
  .set-ft button:disabled{opacity:.45;cursor:default}
  .link{color:var(--mut);font-size:calc(.84*var(--r))}
  .link:hover{color:var(--txt)}

  /* segmented control */
  .seg{display:flex;background:var(--sunk);border-radius:9px;
    padding:3px;gap:2px;box-shadow:inset 0 0 0 1px var(--line)}
  .seg button{flex:1;min-height:calc(1.75rem*var(--b));padding:.2rem .5rem;border-radius:6px;font-size:calc(.84*var(--r));font-weight:500;
    color:var(--mut);white-space:nowrap;transition:background .12s,color .12s}
  .seg button:hover{color:var(--txt)}
  .seg button.on{background:var(--sel);color:var(--txt);font-weight:600}
  .seg.sm button{min-height:calc(1.5rem*var(--b));padding:.1rem .5rem;font-size:calc(.8*var(--r))}
  .seg.inline{display:inline-flex;flex-wrap:wrap}

  /* switch */
  .sw{position:relative;width:calc(32px*var(--b));height:calc(18px*var(--b));border-radius:999px;background:var(--sel);
    flex:none;transition:background .15s}
  .sw::after{content:"";position:absolute;inset:-7px -6px}      /* a larger place to press than it looks */
  .sw span{position:absolute;top:calc(3px*var(--b));left:calc(3px*var(--b));width:calc(12px*var(--b));height:calc(12px*var(--b));border-radius:50%;
    background:var(--mut);transition:transform .15s,background .15s}
  .sw:not(.on):hover{background:var(--edge)}
  .wrap .sw:focus-visible{border-radius:999px}
  .sw.on{background:var(--txt)}
  .sw.on span{transform:translateX(calc(14px*var(--b)));background:var(--bg)}
  .dim-t{color:var(--dim)}
  .pref-home{display:flex;flex-direction:column;gap:.5rem}
  .pref-go{display:flex;align-items:center;justify-content:space-between;gap:1rem;min-height:calc(2.4rem*var(--b));
    text-align:left;padding:.3rem .9rem;border-radius:9px;background:var(--sunk);border:1px solid var(--line);color:var(--txt)}
  .pref-go:hover{background:var(--row)}
  .pref-go .pg-n{font-weight:600}
  .pref-go .pg-c{display:inline-flex;color:var(--mut)}
  .pref-crumb{display:inline-flex;align-items:center;gap:.6rem;font-weight:600}
  .pref-back{padding:.2rem .5rem}
  .arm-t{border-collapse:collapse;margin:.6rem 0 .4rem;font-size:.9em}
  .arm-t th,.arm-t td{padding:.25rem .6rem;border-bottom:1px solid var(--line, rgba(128,128,128,.25));text-align:left;vertical-align:top}
  .arm-t th{color:var(--mut);font-weight:500}
    .arm-h{margin:1rem 0 .5rem;font-size:.95em}
  .arm-c{display:inline-block;margin:0 .7rem .15rem 0;white-space:nowrap}
  .arm-pk{display:inline-flex;align-items:center;gap:.25rem;margin-right:.3rem}
  .arm-pk .ghost{min-width:1.75rem;padding:.15rem .4rem}
  .arm-b[aria-pressed=true]{background:var(--sel)}
  .arm-b{background:var(--row2);border:0;border-radius:6px;padding:.2rem .5rem;color:inherit;font:inherit;cursor:grab;touch-action:none}
  .arm-b.drag{position:relative;z-index:5;cursor:grabbing;opacity:.85}
  .arm-t td.arm-over{background:color-mix(in srgb, var(--rzp) 16%, transparent)}
  .arm-b:hover{border-color:var(--txt)}
  .arm-c i{font-style:normal;color:var(--mut);font-size:.9em}
  .arm-t td:first-child{width:3rem}
  .arm-t td[data-thr]{height:2.3rem}
  .modal-body .note{color:var(--mut);font-size:.85em;margin:.2rem 0 0}
  .chk-l{display:inline-flex;align-items:center;gap:.45rem}
  .stg-q,.br-q{display:inline-flex;align-items:center;margin:0 .4rem}
  .stg-hd .stg-q{margin-right:auto}
  .br-hd.hq .br-tg{flex:0 1 auto}
  .br-hd.hq .br-q{margin:0 auto 0 0}
  .qm{position:relative;flex:none;width:calc(1rem*var(--b));height:calc(1rem*var(--b));border-radius:50%;border:0;background:var(--row2);color:var(--mut);
      font-size:calc(0.66rem*var(--b));font-weight:600;line-height:1;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0}
  .qm::after{content:"";position:absolute;inset:-8px}
  .qm:hover,.qm.on{color:var(--txt);background:var(--sel)}
  .wrap .qm:focus-visible{border-radius:50%}
  .tip{position:fixed;z-index:1000;display:block;width:max-content;max-width:min(340px,calc(100vw - 16px));max-height:calc(100vh - 16px);overflow:auto;
       background:var(--tip-b,#e9ecf2);color:#14171d;border-radius:9px;padding:.7rem .9rem;font-size:calc(.88*var(--r));font-weight:400;line-height:1.55;
       text-align:left;white-space:normal;box-shadow:0 6px 18px rgba(0,0,0,.35);pointer-events:none}
  .wrap.light .tip{--tip-b:#23262e;color:#f0f2f6}
  .tip-p{display:block}
  .tip-eg{display:block;margin-top:.45rem;font:.92em/1.5 var(--mono);white-space:pre-wrap}
  .chk{display:flex;align-items:center;justify-content:space-between;gap:.6rem;
    font-size:calc(.84*var(--r));color:var(--mut);padding:.15rem 0;min-height:calc(1.95rem*var(--b))}

  /* a route: header with its switch, then its stages on a rail */
  .route{border-top:1px solid var(--line);padding:.7rem 0 .2rem}
  .route:first-of-type{border-top:0}
  .route-hd{display:flex;align-items:center;gap:.6rem}
  .route-tg{flex:1;display:flex;align-items:baseline;gap:.5rem;text-align:left;min-width:0}
  .route-t{flex:1;margin:0;font-weight:600;font-size:calc(.92*var(--r));white-space:nowrap}
  .route-f{color:var(--dim);font-size:calc(.8*var(--r));white-space:nowrap;overflow:hidden;
    text-overflow:ellipsis}
  .car{display:inline-flex;align-items:center;justify-content:center;flex:none;width:1.25rem;height:1.25rem;
    border-radius:5px;color:var(--mut);align-self:center}
  .car.open{transform:rotate(90deg)}
  .acc{display:grid;grid-template-rows:0fr;transition:grid-template-rows .24s ease}
  .acc.open{grid-template-rows:1fr}
  .acc-in{min-height:0;overflow:hidden;padding-right:5px;margin-right:-5px}
  @media (prefers-reduced-motion: reduce){ .acc{transition:none} }
  button:hover > .car{background:var(--line);color:var(--txt)}
  @media (prefers-reduced-motion: reduce){ .car{transition:none} }
    .rail{position:relative;margin:.7rem 0 .3rem;padding-left:1.3rem}
  .rail::before{content:"";position:absolute;left:5px;top:.6rem;bottom:1rem;width:1px;
    background:#4a5060}
  .stg{position:relative;padding-bottom:.85rem}
  .stg:last-child{padding-bottom:.2rem}
  .stg-hd{display:flex;align-items:center;gap:.55rem;margin-bottom:.35rem}
  .stg-dot{position:absolute;left:calc(-1.3rem + 1px);top:.42rem;width:9px;height:9px;
    border-radius:50%;background:var(--c);box-shadow:0 0 0 3px var(--panel)}
  .stg-name{font-weight:600;font-size:calc(.88*var(--r));color:var(--c)}
  .stg-hd .sw{margin-left:auto}
  /* a part that is off loses its colour, not its contrast; one that does nothing now is inert (.dis) */
  .stg.off,.br.off .stg,.br.off [style*="--c"],.fam.off [style*="--c"]{--c:var(--dim)!important}
  .stg-body > * + *{margin-top:.45rem}
  .alt > * + *{margin-top:.45rem}
  .alt-name{font-weight:600;font-size:calc(.88*var(--r));color:var(--c)}
  .stg-body > .alt-or{margin-top:.4rem}
  .stg-body > .alt-or + .alt{margin-top:.2rem}
  .alt-or{text-align:center;color:var(--dim);font-size:calc(.8*var(--r))}
  /* ways into a route: each hangs off the route's line on a short line of its own
     (├─), with its own stages; the route's line runs on to the stages they share */
  .br-lbl{font-size:calc(.8*var(--r));color:var(--dim);margin:0 0 .3rem}
  .br{position:relative;margin:0 0 .55rem}
  .br-hd{position:relative;display:flex;align-items:center;gap:.5rem}
  /* a way's open / closed mark sits on the route's line, where the stage dots are */
  .br-hd .car{position:absolute;left:calc(-1.3rem + 5.5px - .625rem);top:50%;margin-top:-.625rem;
    background:var(--panel)}
  .br-hd button:hover > .car{background:var(--line)}
  .br-tg{min-height:calc(1.6rem*var(--b));flex:1;display:flex;align-items:center;gap:.4rem;min-width:0;text-align:left;padding:.15rem 0}
  .br-txt{display:flex;flex-direction:column;min-width:0;gap:.05rem}
  .br-l1{display:flex;align-items:baseline;gap:.45rem;min-width:0}
  .br-n{font-weight:600;font-size:calc(.88*var(--r));color:var(--txt);white-space:nowrap}
  .br-tag{font-size:calc(.8*var(--r));color:var(--dim);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .br-s{font-size:calc(.8*var(--r));color:var(--dim);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .br.off .br-n{color:var(--dim)}
  /* a way's stages sit on the route's own line, with the stages they lead to */
  .br-rail{position:relative;margin:.5rem 0 0}
  /* the fold clips its content: reach left over the route's line so the dots show */
  .br .acc-in{margin-left:-1.3rem;padding-left:1.3rem}
  .br-rail .stg:last-child{padding-bottom:.35rem}
  .alt-hd{display:flex;align-items:center;gap:.55rem}
  .alt-hd .sw{margin-left:auto}
  .alt.off > :not(.alt-hd){--c:var(--dim)}
  .note{color:var(--mut);font-size:calc(.8*var(--r));margin:0}

  /* move-count meter: one cell per move */
  .mtr-hd{display:flex;justify-content:flex-end;align-items:baseline;font-size:calc(.8*var(--r));
    color:var(--mut);line-height:1.4}
  .mtr-cap{margin-right:auto;color:var(--mut);font-size:calc(.84*var(--r))}
  .watrg code{font-family:var(--mono);margin-right:.5em;color:var(--txt)}
  .mtr-v{font-family:var(--mono);font-weight:600;font-size:calc(.92*var(--r));color:var(--c)}
  .mtr{display:flex;align-items:center;gap:2px;height:calc(24px*var(--b));cursor:pointer;touch-action:pan-y;border-radius:3px}
  .mtr > span{height:calc(12px*var(--b))}
  .mtr .z{flex:0 0 8px;border-radius:2px;background:var(--cell)}
  .mtr .z.f{background:var(--c);opacity:.6}
  .mtr .c{flex:1;border-radius:2px;background:var(--cell)}
  .mtr .c.f{background:var(--c)}
  .mtr .c.k5{box-shadow:inset -1px 0 0 0 var(--bg)}
  @media (hover:hover){ .mtr:hover .c:not(.f):not(.h){background:var(--edge)} }

  .opener{display:flex;align-items:center;gap:.6rem;width:100%;min-height:calc(2.05rem*var(--b));padding:.25rem .55rem .25rem .75rem;
    border-radius:8px;background:var(--row);font-size:calc(.84*var(--r));font-weight:500;text-align:left;
    transition:background .12s}
  .opener:hover{background:var(--row2)}
  .opener:active{background:var(--line)}
  .opener .cnt{margin-left:auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
    color:var(--c,var(--mut));font-family:var(--mono);font-size:calc(.8*var(--r));font-weight:400;text-align:right}
  .opener .cnt .cnt-s{font-family:"IBM Plex Sans",system-ui,sans-serif;font-size:calc(.8*var(--r))}
  .opener .mv{white-space:nowrap}
  .chev{flex:none;display:inline-flex;align-items:center;justify-content:center;width:1.1rem;
    color:var(--dim);font-size:calc(1*var(--r));line-height:1;transition:transform .15s,color .12s}
  .opener:hover .chev{color:var(--txt)}
  .chev.dn{transform:rotate(90deg)}
  /* rows that open a list (triggers, subsets, classes): the count sits next to the name */
  .trows .opener .cnt, .subrow .opener .cnt, .arm-row .opener .cnt{margin-left:0;color:var(--mut)}
  .trows .opener .chev, .subrow .opener .chev, .arm-row .opener .chev{margin-left:auto}
  .trows .gh{font-size:calc(.84*var(--r));font-weight:600;color:var(--mut);margin:.9rem 0 .35rem}
  .trows > div:first-child .gh{margin-top:0}
  .trows .opener-sw{margin-top:.3rem}
  .trows .opener .mv{font-family:var(--mono)}
  .trg-in{margin:.4rem 0 .5rem 1rem;grid-template-columns:repeat(auto-fill,minmax(150px,1fr))}

  .fam{border-top:1px solid var(--line);padding:.75rem 0 .2rem;--c:var(--dr)}
  .fam:first-of-type{border-top:0}
  .fam-hd{display:flex;align-items:center;justify-content:space-between;
    font-weight:600;font-size:calc(.92*var(--r));margin-bottom:.45rem}

  /* results */
  .res-bar{display:flex;align-items:center;gap:.8rem;margin-bottom:.9rem;flex-wrap:wrap}
  .res-bar .seg{min-width:260px}
  .rcard{margin-bottom:1.25rem}
  /* Best solutions in two columns when there is room (the page widens for it): down the
     left column first, broken where the halves are about even */
  .wrap.best2 .shell{max-width:1880px}
  .bgrid{container-type:inline-size}
  .bfam{display:contents}
  @container (min-width:900px){
    .bgrid.two .bgrid-in{column-count:2;column-gap:1.4rem}
    .bgrid.two .rcard, .bgrid.two .empty{break-inside:avoid}
  }
  .rcard-hd{display:flex;align-items:baseline;gap:.6rem;margin-bottom:.15rem}
  .rcard-hd h2{font-size:calc(.98*var(--r));font-weight:600;margin:0}
  .best{font-size:calc(.92*var(--r));color:var(--mut)}
  .best b{font-size:calc(1.15*var(--r));color:var(--txt);font-variant-numeric:tabular-nums}
  .stat{color:var(--mut);font-size:calc(.84*var(--r));margin:0 0 .7rem}
  .empty{display:flex;align-items:baseline;gap:.7rem;padding:.65rem .95rem;
    border:1px solid var(--line);border-radius:9px;margin-bottom:.55rem;font-size:calc(.88*var(--r))}
  .empty b{font-weight:600}
  .empty span{color:var(--mut)}

  /* one solution: stage lines on a rail, then the whole solution with a copy button */
  .sol{background:var(--sunk);border:1px solid var(--line);border-radius:9px;
    padding:.7rem .85rem .6rem;margin-top:.55rem}
  .sol-top{display:flex;align-items:flex-start;gap:.8rem}
  /* the copy column: Copy recon at the top, All finish at the height of the finish line */
  .sol-top{position:relative}
  .cpc{min-height:calc(3.3rem*var(--b) + .5rem);position:relative;align-self:stretch;display:flex;flex-direction:column;align-items:stretch;width:7.2rem}
  .cpc .allf{position:absolute;right:0;left:0;top:var(--fy,auto);bottom:auto;transform:translateY(-50%)}
  .cpc .allf.on{border-color:var(--fin,var(--line));color:var(--txt)}
  .allf-p{margin-top:.7rem;border-top:1px solid var(--line);padding-top:.6rem}
  .allf-hd{display:flex;align-items:center;justify-content:space-between;gap:.6rem;font-size:calc(.84*var(--r));color:var(--mut);margin-bottom:.35rem}
  .allf-l{list-style:none;margin:0;padding:0;font-family:var(--mono);font-size:calc(.84*var(--r));max-height:18rem;overflow:auto}
  .allf-l li{display:flex;justify-content:space-between;gap:1rem;padding:.12rem .3rem;border-radius:5px}
  .allf-l li.own{background:var(--row)}
  .allf-l code{white-space:pre-wrap;overflow-wrap:anywhere}
  .allf-n{color:var(--dim);white-space:nowrap;font-size:calc(.8*var(--r))}
  .rc{flex:1;min-width:0;font-family:var(--mono);font-size:calc(.88*var(--r));line-height:1.75}
  .rl{position:relative;padding-left:1.1rem;white-space:pre-wrap;overflow-wrap:anywhere}
  .rl::before{content:"";position:absolute;left:2px;top:.62em;width:7px;height:7px;
    border-radius:50%;background:var(--c)}
  .rl.lk::after{content:"";position:absolute;left:5px;bottom:calc(100% - .55em);height:1.1em;
    width:1px;background:var(--line2)}
  .rl.blank::before,.rl.whole::before,.rl.blank::after,.rl.whole::after{display:none}
  .rl.whole{color:var(--mut)}
  .rmk{color:var(--dim)}
  .rcm{color:var(--c)}
  .ghost.done{color:var(--dr);box-shadow:inset 0 0 0 1px var(--dr)}
  .sol-lin{display:flex;align-items:center;gap:.7rem;margin-top:.55rem;padding-top:.55rem;
    border-top:1px solid var(--line)}
  .sol-lin code{flex:1;font-family:var(--mono);font-size:calc(.84*var(--r));color:var(--mut);
    overflow-wrap:anywhere}
  .sol-lin .ghost{width:7.2rem;flex:none}
  .ghost{min-height:calc(1.65rem*var(--b));padding:.15rem .7rem;border-radius:7px;background:var(--row);
    font-size:calc(.8*var(--r));font-weight:500;color:var(--txt);white-space:nowrap;transition:background .12s,color .12s}
  .ghost:disabled{color:var(--dim)}
  .ghost:hover{color:var(--txt);background:var(--row2)}
  .ghost:active{background:var(--line)}
  .fold{display:flex;align-items:center;gap:.3rem;min-height:calc(1.7rem*var(--b));padding-right:.5rem;color:var(--mut);font-size:calc(.84*var(--r));
    margin-top:.3rem}
  .fold:hover{color:var(--txt)}

  /* list view */
  .ctrl{display:flex;flex-wrap:wrap;align-items:flex-start;gap:.45rem 1.4rem;margin-bottom:.45rem}
  .ctrl .cl{display:inline-flex;align-items:center;gap:.35rem;flex:none;min-height:calc(1.5rem*var(--b) + 6px)}
  .ctrl > span{display:flex;align-items:flex-start;gap:.5rem;min-width:0;font-size:calc(.8*var(--r));color:var(--mut)}
  .tbl{border:1px solid var(--line);border-radius:9px;overflow:hidden;background:var(--sunk)}
  .tr{display:grid;grid-template-columns:minmax(0,1fr) minmax(8.5rem,30%) 3.4rem 4.6rem;gap:.9rem;
    padding:.42rem .85rem;align-items:baseline;border-top:1px solid var(--line)}
  .tr:first-child{border-top:0}
  .tr.pick{cursor:pointer}
  .tr.pick:hover{background:var(--row)}
  .tr.sel{background:var(--row2)}
  .tr-fin{padding:.6rem .7rem .8rem;border-top:1px solid var(--line);background:var(--panel)}
  .ltab{margin-bottom:.9rem}
  /* a setting that only matters with another one: always shown, greyed out and inert when off */
  .dis{opacity:.5;pointer-events:none;user-select:none}
  .stack{display:flex;flex-direction:column;gap:inherit}
  .stg-body .stack{gap:.45rem}
  .sub-set{margin-left:1.1rem}
  .pref h4{margin:1rem 0 .35rem;font-size:calc(.84*var(--r));font-weight:600;color:var(--mut)}
  /* Settings: each group of settings in its own panel */
  .psec{border:1px solid var(--line);border-radius:10px;padding:.55rem .8rem .6rem;margin:0 0 .75rem;background:var(--sunk)}
  .psec > .ph{font-weight:600;margin:0 0 .35rem;font-size:calc(.8*var(--r));color:var(--txt)}
  .psec-b{display:flex;flex-direction:column;gap:.15rem}
  .psec .fam-ex{margin:.35rem 0 0;line-height:1.7}
  .psec .seg:not(.inline){margin:.15rem 0 .2rem}
  /* a setting with choices: the name on the left, the choices on the right at their own width
     (on a narrow screen they go under the name) */
  .prow.col .seg{flex:0 1 auto;margin-left:auto;flex-wrap:wrap;justify-content:flex-end}
  .prow.col .seg button{flex:0 0 auto;padding-left:.75rem;padding-right:.75rem}
  @media (max-width:560px){
    .prow.col{flex-direction:column;align-items:stretch;gap:.3rem}
    .prow.col .seg{margin-left:0}
    .prow.col .seg button{flex:1 1 auto}
  }
  /* the recon preview stays in view above the Recon settings */
  .prev-wrap{position:sticky;top:-1rem;z-index:2;margin:-1rem -.6rem .8rem;padding:.7rem .6rem .75rem;
    background:var(--panel);border-bottom:1px solid var(--line)}
  .prev-hd{display:flex;align-items:center;justify-content:space-between;gap:.5rem;flex-wrap:wrap;margin-bottom:.4rem}
  .prev-hd .seg{flex-wrap:wrap}
  .prev-hd .seg button{padding:.25rem .45rem;font-size:calc(.8*var(--r))}
  .modal-body .prev-wrap pre.prev{margin:0;max-height:11rem;overflow:auto;font-size:calc(.84*var(--r));white-space:pre}
  .fmt-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.4rem;margin:.3rem 0 .6rem}
  .fmt{padding:.45rem .6rem;border:1px solid var(--line);border-radius:7px;background:var(--sunk);
    color:var(--mut);text-align:left}
  .fmt code{font-family:var(--mono);font-size:calc(.88*var(--r))}
  .fmt.on{border-color:transparent;background:var(--sel);color:var(--txt)}
  .pin.wide{width:12rem}
  .pre-bt{display:flex;gap:.4rem}
  .file-inc{display:flex;flex-direction:column;margin:.35rem 0}
  .prow.file-bt{justify-content:flex-start;gap:.5rem}
  .pref-home + .psec{margin-top:1rem}
  .file-msg{margin:.4rem 0 0;font-size:calc(.84*var(--r));color:var(--mut)}
  .file-msg.bad{color:var(--bad,#e5736b)}
  .pre-bi{align-items:flex-start}
  .pre-nm{display:flex;flex-wrap:wrap;align-items:baseline;gap:.15rem .5rem;min-width:0;flex:1}
  .pre-note{flex-basis:100%;font-size:.82em;color:var(--mut);line-height:1.4}
  .pre-cur{font-size:.75em;color:var(--mut);border:1px solid var(--line);border-radius:999px;padding:0 .45rem}
  .det section{padding:.2rem 0 1rem}
  .det section + section{border-top:1px solid var(--line);padding-top:1rem}
  .det .dsec-hd{display:flex;align-items:center;justify-content:space-between;margin-bottom:.6rem}
  .det .dsec-hd h3{margin:0}
  .list-hd{margin-bottom:.5rem}
  .list-hd .stat{margin:0}
  .list-hd{display:flex;align-items:center;justify-content:space-between;gap:.6rem;flex-wrap:wrap}
  .csv-bt{display:flex;gap:.4rem}
  .fam-ex{margin:.2rem 0 .4rem 1.1rem;color:var(--mut)}
  .fam-ex code{font-family:var(--mono);font-size:calc(.88*var(--r))}
  .ask{width:min(26rem,calc(100% - 2rem));padding:1.1rem 1.2rem 1rem;border:1px solid var(--line2);
    border-radius:10px;background:var(--panel);font-size:calc(.92*var(--r));line-height:1.5}
  .ask p{margin:0 0 1rem}
  .ask-bt{display:flex;justify-content:flex-end;align-items:center;gap:.6rem}
  .ask-set{margin-right:auto;display:inline-flex;align-items:center;justify-content:center;width:2rem;height:2rem;
    padding:0;border:0;background:none;color:var(--mut);border-radius:6px;line-height:0}
  .ask-set:hover{color:var(--txt)}
  .modal-bg.mid{align-items:center}
  .go.small{margin:0;padding:.35rem 1rem}
  .mq{display:flex;align-items:center;gap:.5rem;margin:.7rem 0 .6rem;background:var(--sunk);
    border:1px solid var(--line);border-radius:8px;padding:0 .7rem}
  .mq:focus-within{border-color:var(--line2)}
  .mq input{flex:1;min-width:0;background:transparent;border:0;outline:0;padding:.5rem 0;
    color:var(--txt);font-family:var(--mono);font-size:calc(.88*var(--r))}
  .mq input::placeholder{color:var(--dim)}
  .mq button{color:var(--mut);font-size:calc(.84*var(--r));padding:.2rem .3rem}
  .tr.th{font-size:calc(.8*var(--r));color:var(--dim);background:var(--panel)}
  .tr code{font-family:var(--mono);font-size:calc(.84*var(--r));overflow-wrap:anywhere}
  .tr.th .n{font-family:inherit;font-size:inherit}
  .tr .ty{font-size:calc(.8*var(--r));color:var(--mut);white-space:nowrap}
  .tr .ty .frs{display:block;font-family:var(--mono);font-size:calc(.8*var(--r));opacity:.85}
  .tr .n{font-family:var(--mono);font-size:calc(.84*var(--r));text-align:right}
  .tr .sd{font-size:calc(.8*var(--r));color:var(--mut)}
  .tr .sub{grid-column:1 / -1;display:grid;grid-template-columns:minmax(0,1fr) auto;
    gap:.1rem .9rem;padding-left:1rem;font-size:calc(.8*var(--r));color:var(--mut)}
  .tr .sub code{font-size:calc(.8*var(--r));color:var(--txt)}
  .more{display:block;margin:.7rem auto 0}

  /* dialogs */
  .modal-bg{position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:50;display:flex;
    align-items:flex-start;justify-content:center;padding:2.5rem 1rem}
  .modal{background:var(--panel);border:1px solid var(--line);border-radius:12px;width:100%;
    max-width:700px;max-height:calc(100vh - 5rem);display:flex;flex-direction:column;
    box-shadow:0 24px 70px rgba(0,0,0,.55)}
  .modal-hd{display:flex;align-items:center;gap:.5rem;padding:.7rem 1rem;
    border-bottom:1px solid var(--line);font-weight:600;font-size:calc(.95*var(--r))}
  .modal-hd h2,.ask h2{margin:0;font-size:inherit;font-weight:600}
  .modal-hd h2{margin-right:auto;min-width:0}
  .ask h2{font-size:calc(1*var(--r));margin-bottom:1rem}
  .modal-ac{display:flex;flex-wrap:wrap;gap:.4rem}
  .mclose{display:inline-flex;align-items:center;justify-content:center;width:calc(1.9rem*var(--b));height:calc(1.9rem*var(--b));margin:-.15rem -.3rem -.15rem 0;color:var(--mut);border-radius:6px}
  .mclose:hover{color:var(--txt);background:var(--row)}
  .modal-body{padding:1rem;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:var(--line2) transparent}
  .modal-bg{overscroll-behavior:contain}
  .modal-body pre{background:var(--sunk);border:1px solid var(--line);border-radius:8px;
    padding:.7rem .8rem;font-family:var(--mono);font-size:calc(.8*var(--r));line-height:1.7;
    margin:0 0 .8rem;overflow-x:auto}
  .trg{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:.35rem}
  .chip:disabled{opacity:.45;cursor:default}
  .chip{display:flex;align-items:center;gap:.5rem;min-height:calc(1.95rem*var(--b));padding:.25rem .65rem;border-radius:7px;
    border:1px solid var(--line2);font-size:calc(.84*var(--r));color:var(--mut);text-align:left}
  .chip.on{border-color:transparent;background:var(--sel);color:var(--txt)}
  .chip::before{content:"";flex:none;width:.55rem;height:.55rem;border-radius:50%;box-shadow:inset 0 0 0 1.5px var(--edge)}
  .chip.on::before{background:var(--txt);box-shadow:none}
  .chip .mv{font-family:var(--mono)}
  .chip .k{margin-left:auto;font-size:calc(.8*var(--r));font-family:var(--mono);color:var(--rzp)}
  .chip:not(.on) .k{color:var(--dim)}
  .subgrid{display:flex;flex-direction:column;gap:.25rem}
  .dsec-hd > span:not(.seg){display:inline-flex;align-items:center;gap:.45rem}
  .dsec-hd h3{font-size:inherit;margin:0}
  .dsec-hd{display:flex;align-items:center;justify-content:space-between;gap:.8rem;font-weight:600;font-size:calc(.88*var(--r));margin:.2rem 0 .55rem}
  .dsec-hd ~ .dsec-hd{margin-top:1.3rem;padding-top:1rem;border-top:1px solid var(--line)}
  
  .zrow{display:flex;align-items:center;gap:.6rem}
  .zrow input[type=range]{width:11rem;accent-color:var(--txt)}
  .zval{font-family:var(--mono);font-size:calc(.84*var(--r));min-width:3.2em;text-align:right;color:var(--mut)}
  .modal-hd .mback{font-size:calc(1.1*var(--r));line-height:1;padding:.1rem .5rem;margin-right:.2rem}
  .modal-body > .opener-sw + .opener-sw, .modal-body > .opener + .opener, .modal-body > .opener-sw + .opener{margin-top:.5rem}
  .qtgrid{display:flex;flex-direction:column;gap:.35rem}
  .qtsub{display:flex;align-items:center;justify-content:space-between;gap:.8rem}
  .qtsub .sname{font-family:var(--mono);font-size:calc(.84*var(--r));white-space:nowrap}
  .qtsub .qtmin{color:var(--dim);font-size:calc(.8*var(--r));margin-left:.5rem}
  .subrow{display:grid;grid-template-columns:3.4rem repeat(6,1fr);gap:.3rem;align-items:center}
  .subrow.hd{font-size:calc(.8*var(--r));color:var(--dim);padding-bottom:.15rem}
  .subrow.hd span{text-align:center}
  .subrow.hd span:first-child{text-align:left}
  .subrow .sname{font-family:var(--mono);font-size:calc(.84*var(--r))}
  .subrow input{width:100%;min-width:0;padding:.3rem .1rem;text-align:center;
    font-family:var(--mono);font-size:calc(.8*var(--r));border-radius:5px;border:1px solid var(--line2);
    background:var(--sunk);color:var(--txt)}
  .subrow input::placeholder{color:var(--dim)}
  .lrows .opener-sw{margin-top:.3rem}
  .maxsol{display:flex;align-items:center;gap:.4rem}
  .maxsol input{width:4rem;padding:.3rem .1rem;text-align:center;font-family:var(--mono);font-size:calc(.84*var(--r));
    border-radius:5px;border:1px solid var(--line2);background:var(--sunk);color:var(--txt)}
  .maxsol .ghost.on{border-color:var(--txt);color:var(--txt)}
  .lrows .opener .mv{font-family:var(--mono)}
  .lrows input{width:4rem;padding:.3rem .1rem;text-align:center;flex:none;
    font-family:var(--mono);font-size:calc(.8*var(--r));border-radius:5px;border:1px solid var(--line2);
    background:var(--sunk);color:var(--txt)}
  .lrows input::placeholder{color:var(--dim)}
  .lsub{margin:.3rem 0 .4rem 1rem;display:flex;flex-direction:column;gap:.25rem}
  .lsub .lone{display:flex;align-items:center;gap:.6rem}
  .lsub .lone span{flex:1;font-family:var(--mono);font-size:calc(.84*var(--r))}
  
  .sub-lbl{display:flex;align-items:center;gap:.3rem;font-size:calc(.84*var(--r));color:var(--mut);margin:.55rem 0 -.1rem}
  .arm-hd{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:.4rem .8rem;margin:.6rem 0 .3rem}
  .arm-hd .arm-h{margin:0}
  .arm-all{display:flex;align-items:center;gap:.4rem;font-size:calc(.8*var(--r));color:var(--mut)}
  .arm-cls{margin-top:.3rem}
  .arm-in{margin:.35rem 0 .6rem .8rem}
  .arm-row{display:grid;grid-template-columns:1fr auto;align-items:center;gap:.6rem}
  @media (max-width:560px){ .arm-row{grid-template-columns:1fr;gap:.3rem} .arm-row .seg{justify-self:end} }
  .arm-in > .note{margin:0 0 .3rem}
  .drm-hd{margin-bottom:.4rem}
  .trg-row{display:grid;grid-template-columns:minmax(6.5rem,8.5rem) auto auto 1fr;align-items:center;gap:.6rem;margin-top:.3rem}
  .trg-row .opener{min-width:0}
  @media (min-width:641px){ .trows.wide .trg-row{grid-template-columns:minmax(10rem,11.5rem) auto auto 1fr} }
  .trg-row.off .opener .cnt{color:var(--dim)}
  .trg-row .tl-sl{display:grid;grid-template-columns:1fr 2.4rem;align-items:center;gap:.5rem;min-width:0}
  .trg-row .tl-sl.same{opacity:.5;pointer-events:none}
  @media (max-width:640px){ .trg-row{grid-template-columns:auto 1fr auto;row-gap:.35rem} .trg-row .opener{grid-column:1 / 3} .trg-row .seg{grid-column:1} .trg-row .tl-sl{grid-column:2 / 4} }
  .subrow{display:grid;grid-template-columns:9.5rem 1fr 3.4rem;align-items:center;gap:.7rem;margin-top:.3rem}
  .subrow.one{grid-template-columns:8.5rem 1fr 3.4rem;margin-top:0}
  .subrow .opener{min-width:0}
  .subrow .opener:disabled{cursor:default}
  .sub-nm{font-family:var(--mono);font-size:calc(.84*var(--r))}
  /* folding lists: the height eases open and shut; the page keeps room for a scrollbar */
  .lfold{display:grid;grid-template-rows:0fr;transition:grid-template-rows .2s ease}
  .lfold.open{grid-template-rows:1fr}
  .lfold-in{min-height:0;overflow:hidden;padding:0 5px;margin:0 -5px}
  @media (prefers-reduced-motion:reduce){ .lfold{transition:none} }
  .modal-body{scrollbar-gutter:stable both-edges;padding-left:.6rem;padding-right:.6rem}
  .hq{display:flex;flex-direction:column}
  .hq-row{display:grid;grid-template-columns:8.5rem minmax(0,1fr) auto;align-items:center;gap:.7rem;margin-top:.3rem}
  .hq-row.qo{grid-template-columns:minmax(0,1fr) auto}
  .hq-row.hd{font-size:calc(.8*var(--r));color:var(--dim);margin-top:0}
  .hq-row.hd span:last-child{text-align:right}
  .hq-row .opener{min-width:0}
  .hq-row .opener:disabled{cursor:default}
  .hq-row .opener .chev{margin-left:auto}
  .hq-row .opener .mv{font-family:var(--mono)}
  .hq-row .seg{justify-self:end}
  .hq-row .seg button{min-width:2.5rem}
  .hq-mv{display:grid;grid-template-columns:minmax(0,1fr) 3rem;align-items:center;gap:.5rem;min-width:0}
  .hq-mv.dimmed{opacity:.5;pointer-events:none}
  .hq-sub{margin:.15rem 0 .45rem 1rem}
  .hq-sub .hq-row{grid-template-columns:7.5rem minmax(0,1fr) auto;margin-top:.2rem}
  .hq-sub .hq-row.qo{grid-template-columns:minmax(0,1fr) auto}
  .hq-nm{font-family:var(--mono);font-size:calc(.84*var(--r));padding-left:.2rem}
  .hq-all{margin-top:.9rem}
  @media (max-width:560px){ .hq-row, .hq-sub .hq-row{grid-template-columns:minmax(0,1fr) auto;row-gap:.35rem}
    .hq-row .hq-mv{grid-column:1 / -1;order:3} .hq-row.hd span:nth-child(2){display:none} }
  .sub-v{font-family:var(--mono);font-weight:600;font-size:calc(.92*var(--r));color:var(--c);text-align:right;white-space:nowrap}
  .mtr .c.h{background:var(--c);opacity:.4}
  @media (max-width:520px){ .subrow{grid-template-columns:7.2rem 1fr 3rem;gap:.5rem} .subrow.one{grid-template-columns:6.2rem 1fr 3rem} }

  @media (max-width:1000px){
    .wrap:not(.side) .main{grid-template-columns:minmax(0,1fr)}
  }
  .wrap.stack .main{grid-template-columns:minmax(0,1fr)}
  .set-h{display:flex;align-items:center;justify-content:space-between;width:100%;min-height:calc(1.8rem*var(--b));font-size:calc(.92*var(--r))!important;font-weight:600!important}
  .set-in{margin-top:.6rem}
  .set.shut .set-in{display:none}
  .set.shut{padding-bottom:.9rem}
  /* side by side the panel is always open, with no button to fold it */
  @media (min-width:1001px){ .wrap:not(.stack) .set-h{display:none}
    .wrap:not(.stack) .set .set-in{display:block;margin-top:0} .wrap:not(.stack) .set.shut{padding-bottom:1rem} }
  @media (max-width:1000px){ .wrap.side .set .set-in{display:block} .wrap.side .set-h{display:none} }
  .wrap.stack .set{max-width:640px}
  .opener-sw{display:flex;align-items:center;gap:.6rem}
  .opener-sw .opener{flex:1;min-width:0}
  .opener-sw.off .opener .cnt{color:var(--dim)}
  .pref h3{font-size:calc(.88*var(--r));font-weight:600;margin:1.1rem 0 .5rem;color:var(--txt)}
  .pref h3:first-child{margin-top:0}
  .nis{display:flex;flex-direction:column}
  .nis-sec{margin:.7rem 0 .3rem;border-top:1px solid var(--line)}
  .nis-by{padding-left:.9rem;border-left:2px solid var(--line);margin:.05rem 0 .2rem}
  .nis-n{display:inline-flex;align-items:center;gap:.5rem}
  .nis-c{font-family:var(--mono);font-size:calc(.8*var(--r));color:var(--dim);min-width:4.5em}
  .prow{display:flex;align-items:center;justify-content:space-between;gap:.8rem;
    font-size:calc(.84*var(--r));color:var(--mut);padding:.2rem 0;flex-wrap:wrap}
  .pin{width:4.5rem;padding:.25rem .45rem;border-radius:6px;border:1px solid var(--line2);
    background:var(--sunk);color:var(--txt);font-family:var(--mono);font-size:calc(.84*var(--r));text-align:center}
  .modal-body pre.prev{margin-top:.7rem;white-space:pre-wrap;word-break:break-word}
  @media (max-width:560px){
    .wrap{padding:.9rem 1rem 2rem}
    .top{position:relative;justify-content:center;min-height:2.6rem}
    .wrap .top-set{position:absolute;right:0;top:0}
    /* the version on its own line under the name */
    .top h1{text-align:center}
    .top h1 .ver{display:block;margin:.15rem 0 0}
    /* the scramble on its own line, Search full width below it */
    .scr-box{flex-direction:column}
    .scr-box .go{margin:0 .45rem .45rem;padding:.6rem}
    .scr-box input,.mq input,.pin,.maxsol input{font-size:16px}
    /* the dialog's buttons on a line of their own, under its name */
    .modal-hd.many{flex-wrap:wrap}
    .modal-hd.many .modal-ac{order:3;flex-basis:100%}
    .modal-hd.many .ghost{flex:1}
    .tr{grid-template-columns:minmax(0,1fr) auto;gap:.1rem .9rem;padding:.5rem .85rem}
    .tr .ty{grid-column:1;grid-row:2;white-space:normal}
    .tr .n{grid-column:2;grid-row:1}
    .tr .sd{grid-column:2;grid-row:2;text-align:right}
    .ctrl > span{width:100%}
    .ctrl .cl{width:5.5rem;white-space:nowrap}
    .zrow{width:100%} .zrow input[type=range]{flex:1;width:auto;min-width:0}
    .tr.th{display:none}
    .res-bar{gap:.4rem}
    .res-bar .seg{min-width:0;flex:1 1 100%}
    .scr-st{flex-basis:100%;margin:0;justify-content:space-between}
    .modal-bg{padding:1rem .6rem}
    .modal{max-height:calc(100vh - 2rem)}
    /* the copy buttons go under the text, so the recon and the solution keep the full width */
    .sol-top{flex-direction:column;gap:.45rem}
    .sol-top .cp{align-self:auto}
    .cpc{flex-direction:row;justify-content:flex-end;gap:.45rem;width:auto;min-height:0}
    .cpc .allf{position:static;transform:none}
    .sol-lin{flex-direction:column;align-items:stretch;gap:.45rem}
    .sol-lin .ghost{align-self:flex-end;width:auto}
  }
  @media (prefers-reduced-motion:reduce){
    .wrap *{transition:none!important}
  }
  /* only for screen readers; the link shows when it has the focus */
  .sr{position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
  .skip{position:absolute;left:1rem;top:-6rem;z-index:60;padding:.6rem 1rem;border-radius:8px;background:var(--txt);color:var(--bg);font-weight:600;text-decoration:none}
  .skip:focus{top:.6rem}
  main{min-width:0;scroll-margin-top:.8rem}
  @media (prefers-contrast:more){
    .wrap{--mut:var(--txt);--dim:var(--txt);--line:#8a92a3;--line2:#aab1bf;--edge:#c5cbd7}
    .seg button.on,.sw{box-shadow:inset 0 0 0 1px var(--edge)}
    .wrap.light{--line:#6b7280;--line2:#4b5563;--edge:#30363f}
  }
  /* Windows high contrast: the fills are system colours, or they would vanish */
  @media (forced-colors:active){
    .sw{border:1px solid ButtonText} .sw.on{background:Highlight;forced-color-adjust:none} .sw span{background:ButtonText;forced-color-adjust:none} .sw.on span{background:HighlightText}
    .seg{border:1px solid ButtonText} .seg button.on{background:Highlight;color:HighlightText;forced-color-adjust:none}
    .mtr > span{border:1px solid ButtonText} .mtr .f{background:Highlight;forced-color-adjust:none} .mtr .h{background:GrayText;forced-color-adjust:none}
    .stg-dot,.rl::before{background:CanvasText;forced-color-adjust:none} .chip.on{border-color:Highlight} .chip.on::before{background:Highlight;forced-color-adjust:none}
    .prog{background:Highlight;forced-color-adjust:none} .sw-c,.net rect{forced-color-adjust:none} .opener,.ghost,.go{border:1px solid ButtonText}
  }
`;

