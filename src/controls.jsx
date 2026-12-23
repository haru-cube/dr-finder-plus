// DR finder Plus — settings, names, notes and the small controls the page is built from
import { useState, useEffect, useLayoutEffect, useRef, useMemo, useId, Fragment } from "react";
// A short message for screen readers (the page keeps one polite live region for them)
let sayT = 0;
export function say(t){
  const el = typeof document !== 'undefined' && document.getElementById('drfp-say');
  if(!el) return;
  el.textContent = ''; clearTimeout(sayT); sayT = setTimeout(() => { el.textContent = t; }, 60);
}
// A dialog over the page.  While it is open the page behind is inert, the focus is inside it,
// Escape and a press outside close it, and closing puts the focus back where it was.
// page: which of its pages shows (a new page starts at the top); many: its buttons get a line
// of their own on a phone; ask: a small question box.
export function Dialog({ title, actions, onClose, children, cls, page, many, ask }){
  const box = useRef(null), down = useRef(false), closeR = useRef(onClose), id = useId();
  closeR.current = onClose;
  const enter = () => { const b = box.current; if(b) (b.querySelector('[data-first]') || b).focus({ preventScroll: true }); };
  useLayoutEffect(() => {
    const from = document.activeElement, shell = document.querySelector('.shell');
    if(shell) shell.setAttribute('inert', '');
    enter();
    return () => { if(shell) shell.removeAttribute('inert');
      if(from && from.isConnected && from !== document.body) from.focus({ preventScroll: true }); };
  }, []);
  const first = useRef(true);
  useLayoutEffect(() => { if(first.current){ first.current = false; return; } enter(); }, [page]);
  useEffect(() => {
    const k = e => { if(e.key === 'Escape' && !e.isComposing && !e.defaultPrevented){ e.preventDefault(); closeR.current(); } };
    document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k); }, []);
  return (
    <div className={'modal-bg' + (ask ? ' mid' : '')}
         onPointerDown={e => { down.current = e.target === e.currentTarget; }}
         onClick={e => { if(down.current && e.target === e.currentTarget) onClose(); }}>
      <div className={ask ? 'ask' : 'modal'} ref={box} tabIndex={-1} role={ask ? 'alertdialog' : 'dialog'} aria-modal="true" aria-labelledby={id}>
        {ask ? <><h2 id={id}>{title}</h2>{children}</> : <>
        <div className={'modal-hd' + (many ? ' many' : '')}>
          <h2 id={id}>{title}</h2>
          {actions && <span className="modal-ac">{actions}</span>}
          <button type="button" className="mclose" aria-label="Close" onClick={onClose}>
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg></button>
        </div>
        <div className={'modal-body' + (cls ? ' ' + cls : '')} key={page || ''}>{children}</div></>}
      </div>
    </div>);
}
// The small chevron of a row that opens something
export const Chev = ({ open }) => (
  <span className={'chev' + (open ? ' dn' : '')} aria-hidden="true">
    <svg viewBox="0 0 16 16" width="12" height="12"><path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
  </span>);
// Arrow keys, Home and End in a group of choices or tabs: move to that one and take it
export function roveKey(e){
  const bs = [...e.currentTarget.querySelectorAll('[role=radio],[role=tab]')], n = bs.length, i = bs.indexOf(document.activeElement);
  if(i < 0 || e.altKey || e.ctrlKey || e.metaKey) return;
  const d = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
  const j = d ? (i + d + n) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
  if(j < 0) return;
  e.preventDefault(); bs[j].focus(); bs[j].click();
}
// ---- small controls, kept outside the main component so React keeps them mounted ----
export const STAGE_C = { eo:'var(--eo)', rzp:'var(--rzp)', dr:'var(--dr)', htr:'var(--htr)', fin:'var(--fin)' };
// which stage a solution line belongs to, from its label
export function stageOf(lab){
  if(lab == null) return 'dr';
  if(lab === 'CO') return 'eo';
  if(/^pseudo DR-\d+c\d+e/.test(lab)) return 'rzp';
  if(/^finish/.test(lab)) return 'fin';
  if(/^HTR/.test(lab)) return 'htr';
  if(/^(wrong-axis EO|EOM|EO\b|EO-0s8d|EO-\ds\dd|sEO|mis-sEO)/.test(lab)) return 'eo';
  if(/^DR-0c\d+e \((UD|RL|FB)[,)]/.test(lab)) return 'dr';      // a DR-0cXe route's goal
  if(/^\(DR-0c\d+e\)-/.test(lab)) return 'rzp';
  if(/^slice fix/.test(lab)) return 'dr';
  if(/^DR-\d+c\d+e/.test(lab) || /^RZP/.test(lab)) return 'rzp';
  if(/^(AR|JZP)\b(?!-)/.test(lab)) return 'rzp';
  return 'dr';
}
// Trigger settings: one row per length and DRM with a switch for all of its triggers;
// pressing the row opens its triggers, each with its own on/off.  items[i]: { label, drm,
// n, k? } (k: a note on the chip); dis(i): one this use cannot take (shown, not switchable)
// the head of a trigger dialog: one RZP limit for every DRM, or a limit set DRM by DRM
export function DrmHd({ ctl }){
  return (
    <div className="dsec-hd drm-hd"><span className="chk-l"><span>RZP limit</span><Help k="rzpDrm" name="RZP limit"/></span>
      <Seg label="RZP limit" small value={ctl.d.same ? 'same' : 'drm'} onChange={v => ctl.mode(v === 'same')}
           options={[['same', 'Same for all'], ['drm', 'Per DRM']]}/></div>);
}
// A list that folds open under its row: it slides open and shut (its height eases from 0)
// instead of pushing the rows below in one jump.  Built on first opening and kept after,
// so closing slides too; while shut it is inert (no focus, no clicks).
export function LazyFold({ open, children }){
  const [shown, setShown] = useState(open), [ex, setEx] = useState(open);
  useEffect(() => {
    if(!open){ setEx(false); return; }
    setShown(true);
    let id = requestAnimationFrame(() => { id = requestAnimationFrame(() => setEx(true)); });
    return () => cancelAnimationFrame(id);
  }, [open]);
  return (
    <div className={'lfold' + (ex ? ' open' : '')} inert={ex ? undefined : ''}>
      <div className="lfold-in">{shown && children}</div>
    </div>);
}
// oneDrm: one row per DRM whatever the triggers' lengths, under the shortest one's length
// (the EO-free triggers); otherwise one row per length and DRM (the DR triggers)
export function GroupRows({ items, trg, set, dis, lim, wide, oneDrm, sub }){   // sub: under a heading of its own
  const [open, setOpen] = useState({});
  const rows = [], at = {};
  items.forEach((it, i) => { const k = oneDrm ? it.drm : it.n + ':' + it.drm;
    if(!(k in at)){ at[k] = rows.length; rows.push({ n: it.n, drm: it.drm, idx: [] }); }
    const r = rows[at[k]]; r.idx.push(i); r.n = Math.min(r.n, it.n); });
  if(oneDrm) for(const r of rows) r.idx.sort((a, b) => items[a].n - items[b].n);   // the shorter triggers first
  // by moves, then corners, edges (and an EO-free class's fs, fd)
  const num = d => (d.match(/\d+/g) || [0, 0]).map(Number);
  const cmpN = (a, b) => { for(let i = 0; i < Math.max(a.length, b.length); i++){ const x = (a[i] || 0) - (b[i] || 0); if(x) return x; } return 0; };
  rows.sort((u, v) => u.n - v.n || cmpN(num(u.drm), num(v.drm)));
  const ns = [...new Set(rows.map(r => r.n))], H = sub ? 'h4' : 'h3';
  return (
    <div className={'trows' + (wide ? ' wide' : '')}>
      {ns.map(n => (
        <div key={n}>
          <H className="gh">{n} move{n > 1 ? 's' : ''}</H>
          {rows.filter(r => r.n === n).map(r => {
            const k = n + ':' + r.drm, ok = r.idx.filter(i => !dis || !dis(i));
            const on = ok.filter(i => trg[i]).length;
            return (
              <div key={k} className={ok.length ? '' : 'dis'} inert={!(ok.length) ? '' : undefined}>
                <div className={(lim ? 'trg-row' : 'opener-sw') + (on ? '' : ' off')}>
                  <button type="button" className="opener" aria-expanded={!!open[k]}
                          onClick={() => setOpen(o => ({ ...o, [k]: !o[k] }))}>
                    <span className="mv">{drmT(r.drm)}</span>
                    <span className="cnt">{on}/{ok.length}</span>
                    <Chev open={open[k]}/>
                  </button>
                  <Switch on={ok.length > 0 && on === ok.length} label={n + ' moves ' + drmT(r.drm)}
                          onChange={v => { const a = [...trg]; for(const i of ok) a[i] = v; set(a); }}/>
                  {/* the RZP limit of this DRM: the stage's, or one of its own (shared by its rows) */}
                  {lim && ok.length > 0 && (() => { const own = lim.own(r.drm), v = lim.get(r.drm);
                    return <>
                      <Seg label={'RZP limit, ' + drmT(r.drm)} small value={own ? 'drm' : 'same'} onChange={x => lim.setOwn(r.drm, x === 'drm')}
                           options={[['same', 'Same as RZP'], ['drm', 'By DRM']]}/>
                      <span className={'tl-sl' + (own ? '' : ' same')} inert={own ? undefined : ''} style={{ '--c': 'var(--rzp)' }}>
                        <CellRange label={'RZP limit, ' + drmT(r.drm)} lo={v} hi={v} min={0} max={lim.max}
                                   onChange={x => lim.set(r.drm, x)}/>
                        <span className="sub-v">{lim.plus ? '+' + v : v}</span>
                      </span></>; })()}
                </div>
                <LazyFold open={!!open[k]}>
                  <div className="trg trg-in">
                    {r.idx.map(i => (
                      <button type="button" key={i} className={'chip' + (trg[i] ? ' on' : '')} aria-pressed={!!trg[i]}
                              disabled={!!(dis && dis(i))}
                              onClick={() => { const a = [...trg]; a[i] = !a[i]; set(a); }}>
                        <span className="mv">{items[i].label}</span>
                        {items[i].k && <span className="k">{drmT(items[i].k)}</span>}
                      </button>))}
                  </div>
                </LazyFold>
              </div>); })}
        </div>))}
    </div>);
}
// the DR trigger table (the engine's 181 triggers)
export function TrgRows({ trg, set, dis, lim, sub }){
  const A = typeof window !== 'undefined' ? window.__DRCORE : null;
  if(!A || !A.TRIGGER_ROWS) return null;
  const items = A.TRIGGER_LABEL.map((l, i) => ({ label: l, drm: A.TRIGGER_DRM[i], n: A.TRIGGER_N[i] }));
  return <GroupRows items={items} trg={trg} set={set} dis={dis} lim={lim} sub={sub}/>;
}
export const nMoves = t => t.trim().split(/\s+/).length;
// a number box that can be cleared while typing; a whole number is handed on as it is typed
export function NumIn({ value, placeholder, onCommit, min, max, label }){
  const [t, setT] = useState(value == null ? '' : String(value));
  useEffect(() => { setT(value == null ? '' : String(value)); }, [value]);
  return <input type="number" min={min} max={max} aria-label={label} value={t} placeholder={placeholder}
                onChange={ev => { const v = ev.target.value; setT(v);
                  if(v !== '' && Number.isInteger(+v)) onCommit(+v); }}
                onBlur={() => setT(value == null ? '' : String(value))}/>;
}
export function Switch({ on, onChange, label }){
  return (
    <button type="button" role="switch" aria-checked={!!on} aria-label={label}
            className={'sw' + (on ? ' on' : '')}
            onClick={e => { e.stopPropagation(); e.preventDefault(); onChange(!on); }}><span/></button>
  );
}
// Other names for the families, chosen in Settings: every place that shows the name (tabs,
// headings, recon, All results, CSV, notes) goes through nmT.  The labels used inside the
// program keep the standard names.
export const NAME_OPTS = {
  xs: ['DR-Xs', 'DR-fe'],
  ps: ['pseudo DR', 'DR-RLUD', 'DR-2s 8fe'],
  ar: ['AR', 'JZP'],
};
export let NAMES = { xs: 'DR-Xs', ps: 'pseudo DR', ar: 'AR', drm: 'ce' };
// a DRM (and ARM) written corners first (4c4e) or edges first (4e4c); HTR subsets such as
// 2c3,4e are not of this form and stay as they are
export function drmT(t){
  if(typeof t !== 'string' || NAMES.drm !== 'ec') return t;
  return t.replace(/(^|[^\w,])(\d+)c(\d+)e(?![\w])/g, '$1$3e$2c');
}
export function nmT(t){
  if(typeof t !== 'string') return t;
  t = drmT(t);
  if(NAMES.xs !== 'DR-Xs') t = t.replace(/DR-Xs/g, NAMES.xs);
  if(NAMES.ps !== 'pseudo DR') t = t.replace(/[Pp]seudo DR/g, NAMES.ps);
  // the AR route and stage (not ARM, nor the AR-2c1e classes of ARM + pairs)
  if(NAMES.ar !== 'AR') t = t.replace(/\bAR\b(?![-\w])/g, NAMES.ar);
  return t;
}
export function Check({ on, onChange, children, aria, help }){
  return (
    <div className="chk">            {/* only the switch itself toggles */}
      <span className="chk-l"><span>{nmT(children)}</span>{help && <Help k={help} name={aria || children}/>}</span>
      <Switch on={on} onChange={onChange} label={aria || children}/>
    </div>
  );
}
// (?) help: a short note, and an example where one helps, shown when the (?) is clicked
export const HELP = {
  eo: ['EO of the edges on one axis. Max moves is the EO step; pseudo DR and DR-0cXe use the same one unless their "Same as DR" is off.'],
  nissEO: ['Allow the EO to use both sides (normal and inverse).'],
  askRe: ["After a change of settings that the results do not cover (a deeper limit, or a family not searched yet), a box asks whether to search those parts again. Off: nothing is asked and nothing is searched; the results stay as they are, marked \"Old settings\""],
  limPlus: ["Raises the top of every step's move limit by one (not Finish). Searches with the higher limits can take much longer. When it is turned off, the limits above the old tops come back down."],
  armPct: ["Looks at the ARM and the number of pairs, and switches only when the chance of a DR in 6 moves or fewer after the switch is at least this much. You can also make your own rule by choosing ARM + pairs yourself (custom)."],
  rzpBy: ["Decides NISS before step by the EO. By EO length: only after an EO of at most this many moves. By EO count: only while the scramble has fewer EOs than this within the EO settings (max moves, NISS EO, F B option; for Shiftable EO and EO-0s8d, those steps instead). 'Now' is the count for the scramble in the box."],
  rzpDuring: ['Allow the RZP itself to use both sides.'],
  cancelN: ['When a line writes more moves than it adds, because moves cancel into it, the count shows both: 8-1 is 8 moves written, 1 cancelled.', "U' L2 D' L B L2 D' L // DR 4b2 2e (8-1/11)"],
  mq: ["Shows the solutions that contain these moves in a row, as written: R U F does not match R U F' or R U2 F. Without ( ) the moves are looked for on both the normal and the inverse side; in ( ) only on the inverse side. R U (F) looks for R U on the normal side and F on the inverse side."],
  sameEoAr: ["On: the AR route uses the EO branch's (EDH) EO settings - max moves, NISS EO, FB-type EO - and changing them here changes EDH too. Off: the AR route has its own."],
  arNiss: ["EO -> AR -> DR. The AR (also called JZP) is a state from which the DR is reached with quarter turns on the third axis (R and L for EO on FB and DR on UD) and half turns only. The AR step ends at the last quarter turn on the DR axis; the DR step after it uses one side. Before step: the AR may open on the side the EO did not end on. During step: the AR may use both sides."],
  armSw: ["A switch (the RZP finished on one side, the trigger and the DR on the other) is kept only when the state after the switch meets the ARM + pairs rule of its class (blog.uesyuu.com). Applies to the EO branch."],
  armTbl: ["AR-XcYe after the switch: X corners whose DR-colour sticker faces the third axis, Y DR-slice edges in the third axis's slice. %: the chance of a DR in 6 moves or fewer. Always / Never: that class switches always / never; the rule is kept for the others. Custom: drag an ARM to the fewest pairs it switches at, or press it and use its arrows."],
  zcTrig: ["Prefer DR steps that end in a DR-0cXe trigger (any face, any direction), even when a solution without one is shorter.", "0c2e: R U2 F2 U2 R, R D2 F2 D2 R, R U2 B2 D2 L, R D2 B2 U2 L (and R F2 U2 F2 R ...)\n0c4e: R U2 D2 L, R F2 B2 L\n0c8e: R U2 D2 F2 B2 R, R F2 B2 U2 D2 R"],
  eoDet: ["FB-type EO: set a separate move limit for EOs that end with opposite quarter turns (F B and the like)."],
  qtLim: ['The most quarter turns a finish after the DR may use, by HTR subset: the least the subset needs, that +2, or any. Shared by every DR type.'],
  drPer: ['The DR step\'s own limit: at most this many moves from the end of the RZP to the DR, on top of Max moves (the whole solution). A DR with a long RZP and a short DR step and one with a short RZP and a long DR step are told apart.'],
  niss6: ['NISS EOs whose inverse part solves 6 bad edges (the normal part leaves 6 on the EO axis). Off: these EOs are not used. Only EOs with moves on both sides are affected.', 'F (F R2 B), R F (B U2 F)'],
  niss8: ['NISS EOs whose inverse part solves 8 bad edges (the normal part leaves 8 on the EO axis). Off: these EOs are not used. Only EOs with moves on both sides are affected.', 'F (U2 F B), U F (F U B)'],
  rzp: ['From the end of the EO to the trigger. "total" limits the moves of the whole solution up to the end of the RZP, "step" only the RZP\'s own moves.'],
  rzpBefore: ['Allow the RZP to start on the other side from the one the EO ended on.'],
  during: ['Allow the moves of this step to be split between the normal and inverse sides.'],
  wa: ['Start from an EO on another axis than the DR\'s (wrong-axis EO); a wrong-axis trigger (R, R U L, R U R) then makes the DR.'],
  ef: ['Start from an EOM (an edge state that no axis has oriented); the RZP ends with an EO-free trigger, which makes the EO and the DR together.'],
  eom: ['The moves until the EOM, an EO-XsYd that one of the selected EO-free triggers can finish.'],
  dr: ['Max moves of the DR, counted on the whole solution. Details: Step limit and From one RZP. HTR subsets: move and QT limits by subset. DR-breaking: finishes that leave the DR.'],
  fin: ['Max moves: the longest whole solution shown in Best solutions, shared by every DR family. Details > QT limits: the quarter turns allowed in the finish, per HTR subset (min qt = the fewest that subset can have).'],
  sub: ["Set the move limit to keep for each HTR subset. Open a subset for a limit per bad-edge count."],
  brk: ["Search for finishes after the DR that break the DR."],
  span: ["Among the DR variations found from the same RZP, keep only those up to the shortest DR from it + n moves. At +1, a +2 variation is not kept.",
         'shortest +1: from an RZP with a 9-move DR, an 11-move DR is not used'],
  seo: ['Start from a slice EO, then RZP-Xs and a trigger make the DR-Xs (as EO → RZP → DR).'],
  seoNiss: ['Allow the slice EO to use both sides.'],
  rzpDrm: ['Same for all: every trigger takes the RZP stage\'s limit. Per DRM: each DRM (the RZP\'s class, 4c4e, 3c2e, …) takes the stage\'s limit (Same as RZP) or one of its own (By DRM), counted as the RZP stage counts (total or step). Rows of the same DRM share it.'],
  psAfter: ['Besides the search up to Max moves, pseudo DRs are also looked for from every EO (and EO-0s8d) in its range: up to this many more moves, without a quarter turn on the EO axis. These can be longer than Max moves. Each move more takes several times longer.'],
  qtMode: ['from …: the quarter turns of every DR move from the DR type on are held to the limit of its own subset; the slice of a slice fix (R L\'), the layer turns of a pseudo DR (R L U D) and the DR-0cXe trigger (R U2 D2 L) are not counted. after DR: only the finish after the DR, against the DR\'s subset.',
    "4b2-1s (4b2,2e), min qt: (DR moves 1) R L' (DR moves 2) with 2 qt in all"],
  seoNissLim: ['A slice EO with moves on both sides uses this limit instead of Max moves. If it is also misoriented, it must keep to both own limits.'],
  seoMisLim: ['A misoriented slice EO (EO-4sYd) uses this limit instead of Max moves. If it also uses NISS, it must keep to both own limits.'],
  rzpXs: ['From the end of the slice EO to the trigger of the DR-Xs.'],
  co: ['Read the DR-Xs as CO first: take the slices out of its moves, and the rest orients the corners. Max moves counts that CO, both sides together.',
       "R' U' B // CO\ninsert\nR' U' R L' D // DR-1s"],
  coNiss: ['Allow the CO to have moves on both sides.'],
  drxs: ['DR-1s / 2s / 3s: the corners are in a DR, and the edges are 1, 2 or 3 slices away from it.'],
  fix: ['A slice (R L\') with setup moves for each slice, to get a real DR. Limit it by moves, or by moves over the shortest fix.'],
  perSide: ["Off: take the shortest move count to a DR over the normal and inverse sides together, and use up to that + n. On: try the shortest + n separately on the normal side and the inverse side."],
  sh: ['An EO on one axis whose 4 slice edges, once in the slice, give the EO of another axis (EO-Shifting).'],
  zc: ['DR-0cXe: the corners are in a DR and the edges are not; a move sequence like R U2 D2 L with DR moves makes it from a DR.'],
  zcDr: ['The moves from the DR-0cXe to a real DR.'],
  eo0: ['EO-0s8d: the 4 edges of one slice are good and the other 8 bad. A pseudo DR has an EO or an EO-0s8d.'],
  ps: ['pseudo DR: a DR whose corner colour and layer are on different axes; up to 4 layer moves (R L U D type) make it a DR.'],
  from: ["Show only the {fam} found from the {eo} within the settings."],
  fromRzp: ["Show only the {fam} found from an RZP within the settings."],
  empty: ["What to write when a step has 0 moves."],
  htrLine: ["Write the finish in two lines: up to HTR, and the rest. Off: the part after the DR is one line."],
  zeroF: ["Also write the fs / fd counts of EO-free RZP labels when they are 0.", 'DR-6c6e 0fs 1fd'],
  efTrgName: ["Write the EO-free trigger the RZP used, as the trigger table writes it.", 'DR-6c6e 1fd (R F trigger)'],
  maxSol: ["The longest solution Best solutions shows, for every DR family. Empty: no limit."],
  cf: ["color: the axis of the colour the corners are oriented to. face: the axis of the faces that colour points to. NISS swaps them."],
  fixName: ["Start the slice fix line with \"slice fix\".", 'slice fix, 4b2,2e'],
  best2: ['On a wide screen, Best solutions is laid out in two columns, and the page widens to make room.'],
  frShow: ['In All results (DR), the FR subset pair of each DR under its type, e.g. 4a1:3α,4h:3β.'],
  solLine: ['The line under each solution: the whole solution on one line and its Copy solution button. Off: the cards end with the recon (Copy recon stays). Also for the solutions opened from All results.'],
  others: ["Under each best solution, the other solutions of the same length (+2 at 22) and one move longer (5 at 23). Off: only the best one."],
  comma: ["Put a comma between the parts of every comment. Off: a space.", 'DR, 4a1,4e, FB\nDR 4a1,4e FB'],
  rzpOwn: ["Write the RZP on a line of its own. Off: the RZP moves open the DR line."],
  rzpComma: ["When the RZP moves open the DR line, put a comma after them.", "U R, F2 L2 U' R // DR 2c3 4e"],
  sameEo: ["Use the EO settings of DR (Max moves, NISS EO, pairs). Off: this family has EO settings of its own."],
  h1: ["Search for finishes after the DR like R L' U2 R' L.", "U D R2 U // HTR\nR' L // HTR-1s\nU2 R' L // finish"],
  h2: ["Search for finishes after the DR like R L' U D' R U' D R' L.", "R' L U' D // DR-2s\nR // HTR-2s\nU D' R L' // finish"],
  ax: ["Search for finishes after the DR like F U2 R2 L2 D2 B.", "U R2 U // HTR\nF // DR (FB, 4a1,4e)\nU2 R2 L2 D2 B' // finish"],
};
// the same notes in Japanese (Settings > Display > (?) language); the examples stay as they are
export const HELP_JA = {
  eo: 'ある1つの軸についてのエッジの向き。Max moves は EO の段階の手数です。pseudo DR と DR-0cXe も、「Same as DR」をオフにしない限り同じ設定を使います。',
  nissEO: 'EO で両側（normal と inverse）の手を使ってよいことにします。',
  askRe: "設定を変えて、いまの結果がその設定の分を含まなくなったとき（手数を深くした、まだ探していないファミリーを ON にした など）、その部分をもう一度探すかを聞きます。OFF にすると聞かず、探し直しもしません。結果はそのまま残り、「Old settings」と出ます。",
  limPlus: "Finish 以外のすべての step で、手数の上限を1つ上げます。上限を上げた探索はかなり遅くなることがあります。OFF に戻すと、元の上限を超えた値は上限まで下がります。",
  armPct: "ARMとpair数を調べ、スイッチした後に6手以内で DR になる確率が、この値以上のときだけスイッチします。ARM+pairを自分で選んで基準を作ることもできます（custom）。",
  rzpBy: "NISS before step を EO で決めます。EO length：EO がこの手数以下のときだけ使います。EO count：EO の設定（手数・NISS EO・F B）の範囲にある EO がこの数より少ないときだけ使います（Shiftable EO・EO-0s8d はそれぞれの数）。Now は入力中のスクランブルでの数です。",
  rzpDuring: 'RZP の中で両側の手を使ってよいことにします。',
  cancelN: '打ち消しがあって、書いた手数がその行で増えた手数より多いときに、両方を書きます。8-1 は、8手書いて1手打ち消したことを表します。',
  mq: '入力した手が、書いたとおりに続けて含まれる解を出します。R U F では R U F\' や R U2 F は出ません。( ) を付けなければ normal 側と inverse 側の両方を、( ) を付けると inverse 側だけを探します。R U (F) は normal 側の R U と inverse 側の F です。',
  sameEoAr: "ON のとき、AR の EO は EO の枝（EDH）と同じ設定（手数、NISS EO、FB型 EO）を使い、ここで変えると EDH も変わります。OFF にすると AR だけの設定になります。",
  arNiss: "EO → AR → DR です。AR（JZP とも呼びます）は、第3の軸（FB 軸の EO・UD 軸の DR なら R と L）の1/4回転と半回転だけで DR にできる状態です。AR の段階は DR 軸の最後の1/4回転までで、その後の DR の段階は片側だけです。before step: EO が終わった側と反対の側で AR を始めてもよい。during step: AR の途中で両側を使ってもよい。",
  armSw: "スイッチ（RZP を片側で終え、トリガーと DR を反対側で行う読み）は、スイッチ後の状態がそのクラスの ARM + pairs の基準を満たすときだけ残します（blog.uesyuu.com）。EO の枝に効きます。",
  armTbl: "スイッチ後の AR-XcYe：X は DR の色が第3の軸を向いているコーナーの数、Y は第3の軸のスライスにある DR スライスのエッジの数です。% は6手以内で DR になる確率です。Always / Never にしたクラスは、規則に関係なくいつもスイッチする / しません。custom では、ARM をスイッチを始めるペア数の行へドラッグするか、押してから矢印で動かします。",
  zcTrig: "DR-0cXe のトリガー（どの面・どの向きでも。R U2 D2 L と R F2 B2 L のように、中の半回転は DR 軸でも第3軸でもよい）で終わる DR の解を、トリガーのない解より短くなくても優先します。",
  eoDet: "FB型の EO: 対面のQT（F Bなど）で終わるEOの手数の上限を別に設定できます。",
  qtLim: 'DR の後のフィニッシュで使える QT の上限を HTR subset ごとに決めます。その subset の最少、最少 +2、制限なしから選びます。DR の種類すべてで共通です。',
  drPer: "DR の段だけの上限です。RZP の終わりから DR までを、この手数以内にします。全体の Max moves とは別に効きます（両方を満たす解だけを使います）。",
  niss6: "inverse 側が 6 本の悪いエッジを揃える NISS EO（normal 側の後に EO 軸の悪いエッジが 6 本残るもの）です。OFF にすると、この EO は使いません。両側に手のある EO だけが対象です。例：F (F R2 B)、R F (B U2 F)",
  niss8: "inverse 側が 8 本の悪いエッジを揃える NISS EO（normal 側の後に EO 軸の悪いエッジが 8 本残るもの）です。OFF にすると、この EO は使いません。両側に手のある EO だけが対象です。例：F (U2 F B)、U F (F U B)",
  rzp: 'EO の終わりからトリガーまで。total は RZP の終わりまでの解全体の手数、step は RZP だけの手数を制限します。',
  rzpBefore: 'EO が終わった側と反対の側から RZP を始めてよいことにします。',
  during: 'この段階の手を normal 側と inverse 側に分けてよいことにします。',
  wa: 'DR と別の軸の EO（wrong-axis EO）から始め、wrong-axis のトリガー（R、R U L、R U R）で DR にします。',
  ef: 'EOM（どの軸の EO も揃っていないエッジの状態）から始め、RZP の最後の EO-free トリガーで EO と DR を同時に作ります。',
  eom: 'EOM（選んだ EO-free トリガーで仕上げられる EO-XsYd）までの手数。',
  dr: 'DR の解全体の手数の上限。Details に HTR subset limits、DR-breaking、From one RZP があります。',
  fin: 'Max moves: Best solutions に出す解全体の最大手数（DR類で共通）。Details の QT limits: 仕上げで使ってよい1/4回転の数を HTR subset ごとに決めます（min qt はその subset の最少）。',
  sub: "HTR subset ごとに採用する手数の上限を設定できます。",
  brk: "DR-breakingなDR後の解答を探します。",
  span: "同じ RZP から見つかる DR バリエーションのうち、そこからの最短の DR + n 手までだけを採用します。+1で設定されているとき、+2手バリエーションは採用しません。",
  seo: 'Slice EO から始め、RZP-Xs とトリガーで DR-Xs にします（EO → RZP → DR と同じ形）。',
  seoNiss: 'Slice EO で両側の手を使ってよいことにします。',
  rzpDrm: 'Same for all：すべてのトリガーに RZP の段階の手数制限を使います。Per DRM：DRM（RZP のクラス。4c4e、3c2e など）ごとに、RZP の段階の手数（Same as RZP）か、その DRM だけの手数（By DRM）を選びます。数え方は RZP の段階と同じ（whole solution / per step）。同じ DRM の行は同じ設定です。',
  psAfter: 'Max moves までの探索とは別に、範囲内の EO（と EO-0s8d）から、EO 軸の1/4回転を使わずにこの手数まで進めて pseudo DR を探します。Max moves より長い pseudo DR も見つかります。1手増やすと数倍の時間がかかります。',
  qtMode: 'from …：DR類になった時からの DR の手の QT を、その DR類の subset の上限で数えます（slice fix の R L\'、pseudo DR の層の手、DR-0cXe のトリガーは数えない）。after DR：DR にした後の仕上げの QT を、その DR の subset で数えます。',
  seoNissLim: '両側に手のある Slice EO は、Max moves の代わりにこの上限を使います。misoriented でもあるときは、両方の上限を守ります。',
  seoMisLim: 'misoriented Slice EO（EO-4sYd）は、Max moves の代わりにこの上限を使います。NISS でもあるときは、両方の上限を守ります。',
  rzpXs: 'Slice EO の終わりから DR-Xs のトリガーまで。',
  co: 'DR-Xs を CO first で読みます。手順からスライスを消すと、残りがコーナーの向きを揃える手順（CO）になります。Max moves はその CO の両側の合計の手数です。',
  coNiss: 'CO の手が両側にあってよいことにします。',
  drxs: 'DR-1s / 2s / 3s: コーナーは DR で、エッジが DR からスライス1〜3つ分ずれた状態。',
  fix: 'スライスごとに、セットアップの手とスライス（R L\'）で本当の DR にします。手数で制限するか、最短の slice fix からの差で制限します。',
  perSide: "OFFならnormal/inverse両方のうち、DRにできる最短手数+n手でDRにします。ONのときは normal 側と inverse 側で別々に最短+n手を試します。",
  sh: 'ある軸の EO で、4本のエッジをスライスに入れると別の軸の EO になるもの（EO-Shifting）。',
  zc: 'DR-0cXe: コーナーは DR で、エッジは DR でない状態。DR から R U2 D2 L のような手順と DR の手で作れます。',
  zcDr: 'DR-0cXe から本当の DR までの手数。',
  eo0: 'EO-0s8d: 1つのスライスの4本が good で、残りの8本が bad の状態。pseudo DR は EO か EO-0s8d を持ちます。',
  ps: 'pseudo DR: コーナーの色と層が別の軸にある DR。層の手（R L U D 型）4手以内で DR になります。',
  from: "設定範囲の{eo}から見つかる{fam}だけを出します。",
  fromRzp: "設定範囲の RZP から見つかる{fam}だけを出します。",
  empty: "0手のときに書く文字。",
  htrLine: "仕上げを HTR までと、その後の2行に分けて書きます。OFFならDR後は1行です。",
  zeroF: "EO-free RZP のfs/fdラベルが0のときも書きます。",
  efTrgName: "EO-free の RZP で使ったトリガーを、トリガー表の書き方で書きます。",
  maxSol: "Best solutions に出す解の最大手数です（全ファミリー共通）。空欄で制限なし。",
  cf: "color: コーナーが揃っている色の軸。face: その色が向いている面の軸。NISS で入れ替わります。",
  fixName: "slice fix の行の先頭に「slice fix」と書きます。",
  best2: '広い画面では Best solutions を2列に並べます。そのぶんページの幅も広げます。',
  frShow: 'All results（DR）の各行の type の下に、FR subset の組（例 4a1:3α,4h:3β）を出します。',
  solLine: '各解の下の行（1行にした解と Copy solution のボタン）を出すかどうかです。OFF にすると、カードは recon の行で終わります（Copy recon は残ります）。All results の行から開いた解も同じです。',
  others: "最良の解の下に、同じ手数のほかの解（+2 at 22）と、1手長い解（5 at 23）を出します。オフにすると最良の1つだけを出します。",
  comma: "すべてのコメントで、区切りにコンマを入れます。オフにすると空白で区切ります。",
  rzpOwn: "RZP を1行で書きます。オフにすると RZP の手を DR の行の先頭に書きます。",
  rzpComma: "RZP の手を DR の行の先頭に書くとき、RZP の後ろにコンマを入れます。",
  sameEo: "DR と同じ EO の設定（Max moves・NISS EO・pairs）を使います。オフにすると、このファミリーだけの EO の設定になります。",
  h1: "R L' U2 R' LのようなDR後の解答を探します。",
  h2: "R L' U D' R U' D R' LのようなDR後の解答を探します。",
  ax: "F U2 R2 L2 D2 BのようなDR後の解答を探します。",
};
// (?) on or off, and its language: set from the settings on every render, like NAMES
export let HELP_CFG = { on: true, lang: 'en' };
// Settings > Search "one more move on every step": added to each step slider's top (not Finish)
export let LIM_PLUS = 0;
// The note opens on a click and closes on a second click, a click anywhere else, scrolling
// or Escape.  It has fixed coordinates, so a dialog's scrolling box does not clip it.
export function Help({ k, name, vars }){   // vars: words put in for {name} in the note
  const [tip, setTip] = useState(null), btn = useRef(null), box = useRef(null);
  const h = HELP[k];
  const show = () => setTip({ x: 0, y: 0, vis: false });
  // placed above the (?) when there is room, else below, and kept inside the window.  The page
  // and the dialogs are scaled (Object size), so the coordinates are taken back to their scale.
  useLayoutEffect(() => { if(!tip || tip.vis || !box.current) return;
    const r = btn.current.getBoundingClientRect(), t = box.current.getBoundingClientRect();
    const host = btn.current.closest('.shell, .modal-bg'), z = host ? parseFloat(getComputedStyle(host).zoom) || 1 : 1;
    const W = window.innerWidth, H = window.innerHeight, g = 8;
    const x = Math.max(g, Math.min(r.left - 12, W - t.width - g));
    let y = r.top - g - t.height; if(y < g) y = r.bottom + g;
    y = Math.max(g, Math.min(y, H - t.height - g));
    setTip({ x: x / z, y: y / z, vis: true }); }, [tip]);
  useEffect(() => { if(!tip) return;
    const off = () => setTip(null);
    const down = e => { if(!btn.current || !btn.current.contains(e.target)) setTip(null); };
    const key = e => { if(e.key === 'Escape'){ e.stopPropagation(); setTip(null); } };
    window.addEventListener('scroll', off, true); window.addEventListener('resize', off);
    document.addEventListener('pointerdown', down, true); document.addEventListener('keydown', key, true);
    return () => { window.removeEventListener('scroll', off, true); window.removeEventListener('resize', off);
      document.removeEventListener('pointerdown', down, true); document.removeEventListener('keydown', key, true); }; }, [tip]);
  if(!h || !HELP_CFG.on) return null;
  const ja = HELP_CFG.lang === 'ja' && !!HELP_JA[k];
  let txt = ja ? HELP_JA[k] : h[0];
  if(vars) for(const [a, b] of Object.entries(vars)) txt = txt.split('{' + a + '}').join(b);
  return (<>
    <button type="button" ref={btn} className={'qm' + (tip ? ' on' : '')} aria-label={'About ' + (name || k)} aria-expanded={!!tip}
            onClick={e=>{ e.stopPropagation(); e.preventDefault(); if(tip) setTip(null); else show(); }}><span aria-hidden="true">?</span></button>
    {/* a live region, so a screen reader reads the note as it opens */}
    <span role="status" className="tip-w">{tip && (
      <span ref={box} className="tip" style={{ left: tip.x, top: tip.y, visibility: tip.vis ? undefined : 'hidden' }}>
        <span className="tip-p" lang={ja ? 'ja' : undefined}>{nmT(txt)}</span>{h[1] && <span className="tip-eg">{nmT(h[1])}</span>}
      </span>)}</span>
  </>);
}
export const BRK_OPTS = [['h1', 'HTR-1s'], ['h2', 'HTR-2s'], ['ax', '4a1,4e']];
export function BrkOpts({ t, setT, off }){   // off: dimmed, but the notes still open
  return BRK_OPTS.map(([k, name]) => (
    <div className="chk" key={k}>
      <span className="chk-l"><span className={off ? 'dim-t' : ''}>{name}</span><Help k={k} name={name}/></span>
      <span className={off ? 'dis' : ''} inert={(off) ? '' : undefined}><Switch on={t[k]} onChange={v=>setT(o=>({ ...o, [k]: v }))} label={name}/></span>
    </div>));
}
// One choice of a few.  label: its name for screen readers.  tabs: the choices are tabs that
// switch a panel (its id: tabs + '-p', named by the tab tabs + '-t-' + key).  One stop for the
// Tab key; the arrow keys go through the choices.
export function Seg({ value, options, onChange, small, inline, raw, label, tabs }){   // raw: labels as given (no renaming)
  const at = options.some(([k]) => k === value) ? value : options[0] && options[0][0];
  return (
    <div className={'seg' + (small ? ' sm' : '') + (inline ? ' inline' : '')} role={tabs ? 'tablist' : 'radiogroup'} aria-label={label} onKeyDown={roveKey}>
      {options.map(([k, l]) => { const on = value === k;
        const p = tabs ? { role: 'tab', id: tabs + '-t-' + k, 'aria-selected': on, 'aria-controls': tabs + '-p' } : { role: 'radio', 'aria-checked': on };
        return (
        <button type="button" key={k} {...p} tabIndex={k === at ? 0 : -1} lang={k === 'ja' ? 'ja' : undefined}
                className={on ? 'on' : ''} onClick={() => onChange(k)}>{raw ? l : nmT(l)}</button>); })}
    </div>
  );
}
export const CountSwitch = ({ step, onSet }) => (
  <Seg label="Count" small value={step ? 's' : 'w'} onChange={k => onSet(k === 's')}
       options={[['w', 'total'], ['s', 'step']]}/>
);
// A foldable body that opens and closes smoothly (its height eases between 0 and its
// content's); closed, it stays in the page but cannot be reached.
export const Fold = ({ open, children }) => (
  <div className={'acc' + (open ? ' open' : '')} inert={open ? undefined : ''} aria-hidden={!open}>
    <div className="acc-in">{children}</div>
  </div>
);
// The open / closed mark of a foldable header: a chevron that turns down when open.
export const Car = ({ open }) => (
  <span className={'car' + (open ? ' open' : '')} aria-hidden="true">
    <svg viewBox="0 0 16 16" width="14" height="14"><path d="M6 3.5 10.5 8 6 12.5" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
  </span>
);
// The RZP settings of one way into a route (each first step has its own).
export const RZP_DEF = { on: true, step: true, max: 5, s: 1, niss: false, before: true, by: 'all', byLen: 3, byN: 50 };
// trgDef: the default trigger set (each way in keeps its own; null = the default)
export const TRG_DEF_SET = new Set(['R', 'R L', 'R U R', 'R U2 R', 'R U L', 'R U2 L', 'R U2 F2 R']);
// a saved on/off list of triggers: one for the old 16-group table is read through it; one
// of any other wrong length is dropped (null: the default)
export function fixTrg(a){
  const A = typeof window !== 'undefined' ? window.__DRCORE : null;
  if(!Array.isArray(a) || !A) return a;
  if(a.length === A.TRIGGER_LABEL.length) return a;
  if(a.length === A.OLD_TRIGGERS.length) return A.migrateTrg(a);
  return null;
}
// RZP limits by DRM: "same" (the stage's limit for every class) or one limit per DRM
// (XcYe), in the stage's own count (whole solution or per step)
// same: one limit, the stage's, for every DRM (the switch at the top of the trigger dialog);
// otherwise m holds the DRMs with a limit of their own and every other DRM takes the stage's.
// m is kept while "same" is on, so switching back brings the DRMs' own limits back.
export const DRM_DEF = { same: true, m: {} };
export const fixDrm = v => v && typeof v === 'object' && v.m && typeof v.m === 'object'
  ? { same: v.same !== false, m: { ...v.m } } : DRM_DEF;
export const drmMap = d => !d || d.same || !Object.keys(d.m || {}).length ? null : d.m;
export const drmOwnN = d => d && !d.same ? Object.keys(d.m || {}).length : 0;
export const drmKeyOf = c => { const m = String(c == null ? '' : c).match(/\d+c\d+e/g); return m ? m[m.length - 1] : String(c); };
// the deepest any class may go (a search bound), and the same map with each value changed
export const drmTop = (d, base) => drmOwnN(d) ? Math.max(base, ...Object.values(d.m)) : base;
export const drmConv = (d, f) => ({ ...d, m: Object.fromEntries(Object.entries(d.m).map(([k, v]) => [k, f(v)])) });
export function useRzp(d = RZP_DEF, trgDef = null){
  const [on, setOn] = useState(d.on), [step, setStep] = useState(d.step);
  const [max, setMax] = useState(d.max), [s, setS] = useState(d.s), [niss, setNiss] = useState(d.niss);
  const [before, setBefore] = useState(d.before !== false);
  // before step by the EO: 'all' (always), 'len' (EO of at most byLen), 'count' (fewer EOs than byN)
  const [by, setBy] = useState(d.by || 'all'), [byLen, setByLen] = useState(d.byLen ?? 3), [byN, setByN] = useState(d.byN ?? 50);
  const [trg, setTrg] = useState(null);
  const [drm, setDrm] = useState(DRM_DEF);         // RZP limits by DRM: { same, m: { XcYe: limit } }
  const trgE = trg || (trgDef ? trgDef() : null);
  return { on, setOn, step, setStep, max, setMax, s, setS, niss, setNiss, before, setBefore, by, setBy, byLen, setByLen, byN, setByN, trgE, setTrg,
           drm, setDrm,
           reset(){ setOn(d.on); setStep(d.step); setMax(d.max); setS(d.s); setNiss(d.niss); setBefore(d.before !== false);
                    setBy(d.by || 'all'); setByLen(d.byLen ?? 3); setByN(d.byN ?? 50); setTrg(null); setDrm(DRM_DEF); },
           snap(){ return { on, step, max, s, niss, before, by, byLen, byN, trg, drm }; },
           load(v){ if(!v) return; if('on' in v) setOn(v.on); if('step' in v) setStep(v.step); if('max' in v) setMax(v.max);
                    if('s' in v) setS(v.s); if('niss' in v) setNiss(v.niss); if('before' in v) setBefore(v.before);
                    if('by' in v) setBy(v.by); if('byLen' in v) setByLen(v.byLen); if('byN' in v) setByN(v.byN);
                    if('trg' in v) setTrg(fixTrg(v.trg)); if('drm' in v) setDrm(fixDrm(v.drm)); },
           plain(){ return { rzpOn: on, rzpStep: step, rzp: max, rzpS: s, rzpNiss: niss, rzpBefore: before,
                             rzpBeforeBy: by, rzpBeforeLen: byLen, rzpBeforeN: byN, trg: trgE, rzpDrm: drmMap(drm) }; } };
}
// The NISS row of an RZP stage, at a glance: "before, during", "before EO \u2264 3", ...
export const nissSum = (before, by, len, n, during, arm) => {
  const p = [];
  if(before) p.push(by === 'len' ? 'before EO \u2264 ' + len : by === 'count' ? 'before < ' + n + ' EOs' : 'before');
  if(during) p.push('during');
  if(arm) p.push('ARM + pairs');
  return p.length ? <span className="cnt-s">{p.join(', ')}</span> : 'off';
};
// "max 4 · RZP +1": a way in, at a glance
export const laneSum = (eo, r) => 'max ' + eo + (r.on ? ' \u00b7 RZP ' + (r.step ? '+' + r.s : r.max) : ' \u00b7 no RZP');
// The NISS settings of an RZP (in its NISS dialog): before step (always, or by the EO) and
// during step.  cnt: the scramble's EO count.
export function NissBox({ before, setBefore, by, setBy, len, setLen, n, setN, during, setDuring, cnt, children }){
  return (
    <div className="nis">
      <Check on={before} onChange={setBefore} help="rzpBefore">before</Check>
      <div className={'nis-by' + (before ? '' : ' dis')} inert={!(before) ? '' : undefined}>
        <div className="prow"><span className="chk-l"><span>when</span><Help k="rzpBy" name="before, by the EO"/></span>
          <Seg label="when" small value={by} onChange={setBy} options={[['all','always'],['len','EO length'],['count','EO count']]}/></div>
        {by === 'len' && <div className="prow"><span>EO at most</span>
          <Seg label="EO at most" small raw value={len} onChange={setLen} options={[0, 1, 2, 3, 4, 5].map(k => [k, String(k)])}/></div>}
        {by === 'count' && <div className="prow"><span>Fewer EOs than</span>
          <span className="nis-n"><input type="number" className="pin" min={1} max={9999} value={n} aria-label="EO count limit"
                 onChange={e => { const v = Math.round(+e.target.value); if(e.target.value !== '' && v >= 1) setN(Math.min(9999, v)); }}/>
            <span className="nis-c">{cnt == null ? '' : 'now ' + cnt}</span></span></div>}
      </div>
      <Check on={during} onChange={setDuring} help="rzpDuring">during</Check>
      {children}
    </div>
  );
}
export function RzpStage({ r, eoTop, off, onTrg, onNiss, wMax = 7, sMax = 2 }){
  // switching whole solution <-> per step keeps the same limit where it can
  const toStep = v => {
    if(v === r.step) return;
    const f = v ? x => Math.max(0, Math.min(sMax, x - eoTop)) : x => Math.min(wMax, eoTop + x);
    if(v) r.setS(f(r.max)); else r.setMax(f(r.s));
    r.setDrm(o => drmConv(o, f));
    r.setStep(v);
  };
  const byD = false, nOwn = drmOwnN(r.drm);
  return (
    <Stage k="rzp" name="RZP" off={off || !r.on} right={<Switch on={r.on} onChange={r.setOn} label="RZP"/>}>
      <div className={'stack' + (r.on ? '' : ' dis')} inert={!(r.on) ? '' : undefined}>
        <CountSwitch step={r.step} onSet={toStep}/>
        <div className={byD ? 'drm-off' : ''}>
        {r.step
          ? <Slider label="Moves in step" value={r.s} max={sMax} color="var(--rzp)" plus onChange={r.setS} show={byD ? () => 'by DRM' : undefined}/>
          : <Slider label="Max moves" value={r.max} max={wMax} color="var(--rzp)" onChange={r.setMax} show={byD ? () => 'by DRM' : undefined}/>}
        </div>
        {onNiss && <Opener label="NISS" count={nissSum(r.before, r.by, r.byLen, r.byN, r.niss)} onClick={onNiss}/>}
        {onTrg && r.trgE && <Opener label="Triggers" count={<>{r.trgE.filter(Boolean).length + '/' + r.trgE.length}{nOwn > 0 && <span className="cnt-s"> · {nOwn} by DRM</span>}</>} onClick={onTrg}/>}
      </div>
    </Stage>
  );
}
// One of the ways into a route.  All of them hang off the route's line, each on its own
// short line with its own stages, and the route's line runs on past them to the stages
// they share: "start from one of these, then go on below".
export function Branch({ name, path, tag, on, setOn, sum, open, onOpen, children, help }){
  return (
    <div className={'br' + (on ? '' : ' off')} role="group" aria-label={nmT(path || name) + ' route'}>
      <div className={'br-hd' + (help ? ' hq' : '')}>
        <button type="button" className="br-tg" onClick={onOpen} aria-expanded={open}>
          <Car open={open}/>
          <span className="br-txt">
            <span className="br-l1"><span className="br-n">{nmT(path || name)}</span>
              {tag && <span className="br-tag">{tag}</span>}</span>
          </span>
        </button>
        {help && <span className="br-q"><Help k={help} name={name}/></span>}
        <Switch on={on} onChange={setOn} label={name}/>
      </div>
      <Fold open={open}><div className="br-rail">{children}</div></Fold>
    </div>
  );
}
// The pointer on a row of cells.  A mouse or pen sets it at once and drags; a finger sets it
// with a tap or a sideways drag, so scrolling the page over a row does not change it.
function useCellDrag(at, set){
  const d = useRef(null);
  const take = e => { try{ e.currentTarget.setPointerCapture(e.pointerId); }catch(_){} d.current.live = true; set(at(e)); };
  return {
    onPointerDown: e => { if(e.button) return; d.current = { x: e.clientX, y: e.clientY, live: false }; if(e.pointerType !== 'touch') take(e); },
    onPointerMove: e => { const s = d.current; if(!s) return; if(s.live){ set(at(e)); return; }
      const dx = Math.abs(e.clientX - s.x), dy = Math.abs(e.clientY - s.y); if(dx > 6 && dx > dy) take(e); },
    onPointerUp: e => { const s = d.current; d.current = null; if(s && !s.live) set(at(e)); },
    onPointerCancel: () => { d.current = null; } };
}
// arrow keys step by one, Home and End go to the ends (lo, hi: the values a step starts from)
const cellKey = (e, lo, hi, min, max, set) => {
  const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
  const v = d ? Math.max(min, Math.min(max, (d < 0 ? lo : hi) + d)) : e.key === 'Home' ? min : e.key === 'End' ? max : null;
  if(v != null){ e.preventDefault(); set(v); } };
const mvs = v => v === 1 || v === '1' ? ' move' : ' moves';
// A move limit as a row of cells, one per move: click or drag to set it, arrow keys step it.
// The narrow cell at the left is 0.
export function Slider({ label, value, max: max0, onChange, color, plus, min = 0, show, fixed, cap }){   // cap: a caption shown at the left
  const max = max0 + (fixed ? 0 : LIM_PLUS);
  const ref = useRef(null);
  // the top went down (the +1 setting turned off): bring the value down with it
  useEffect(() => { if(value > max) onChange(max); }, [max]);
  const at = e => {
    const r = ref.current.getBoundingClientRect();
    const x = e.clientX - r.left, z = min > 0 ? 0 : 10;
    if(x < z) return 0;
    return Math.max(1, Math.min(max, Math.ceil((x - z) / Math.max(1, r.width - z) * max)));
  };
  const set = v => { v = Math.max(min, v); if(v !== value) onChange(v); };
  const drag = useCellDrag(at, set);
  const cells = [];
  for(let k = 1; k <= max; k++)
    cells.push(<span key={k} className={'c' + (k <= value ? ' f' : '') + (k % 5 === 0 && k < max ? ' k5' : '')}/>);
  // only the number shows (+1 where it counts from the step before); screen readers get "4 moves"
  const t = show ? show(value) : null;
  return (
    <div style={{ '--c': color }}>
      <div className="mtr-hd" aria-hidden="true">{cap && <span className="mtr-cap">{cap}</span>}
        {t != null ? <span className="mtr-v">{t}</span>
          : <span className="mtr-v">{plus ? '+' + value : value}</span>}</div>
      <div ref={ref} className="mtr" role="slider" tabIndex={0} aria-label={label}
           aria-valuemin={min} aria-valuemax={max} aria-valuenow={value}
           aria-valuetext={t != null ? String(t) : (plus ? '+' : '') + value + mvs(value)}
           {...drag} onKeyDown={e => cellKey(e, value, value, min, max, set)}>
        {min === 0 && <span className={'z' + (value === 0 ? ' f' : '')}/>}{cells}
      </div>
    </div>
  );
}
// A limit from min to max as a row of cells, one per move (HTR subset limits).  A row that
// holds several values (lo < hi) fills up to lo and shades lo..hi; setting it sets them all.
export function CellRange({ label, lo, hi, min, max, onChange }){
  const ref = useRef(null);
  const fin = v => Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : max;
  const a = fin(lo), b = fin(hi);
  // the cell under the pointer (a 0 is the thin cell at the left, as in the other sliders)
  const at = e => { const ks = ref.current.children;
    for(let i = 0; i < ks.length; i++){ const r = ks[i].getBoundingClientRect(); if(e.clientX <= r.right + 1) return min + i; }
    return max; };
  const set = v => { if(!(v === a && v === b)) onChange(v); };
  const drag = useCellDrag(at, set);
  const cells = [];
  for(let v = min; v <= max; v++)
    cells.push(<span key={v} className={(v === 0 ? 'z' : 'c') + (v <= a ? ' f' : v <= b ? ' h' : '')}/>);
  return (
    <div ref={ref} className="mtr crng" role="slider" tabIndex={0} aria-label={label}
         aria-valuemin={min} aria-valuemax={max} aria-valuenow={b} aria-valuetext={(a === b ? b : a + '\u2013' + b) + mvs(b)}
         {...drag} onKeyDown={e => cellKey(e, a, b, min, max, set)}>{cells}</div>
  );
}
export function Stage({ k, name, right, off, children, help }){
  return (
    <div className={'stg' + (off ? ' off' : '')} style={{ '--c': STAGE_C[k] }} role="group" aria-label={nmT(name) + ' step'}>
      <div className="stg-hd"><span className="stg-dot"/><span className="stg-name">{nmT(name)}</span>
        {help && <span className="stg-q"><Help k={help} name={name}/></span>}{right}</div>
      <div className="stg-body">{children}</div>
    </div>
  );
}
export function Route({ title, flow, on, onToggle, open, onOpen, children }){
  return (
    <section className={'route' + (on ? '' : ' off')}>
      {/* always open, with no heading: the family tab above already names it */}
      <div className="rail">{children}</div>
    </section>
  );
}
export function Opener({ label, count, onClick, sw }){
  const b = (
    <button type="button" className="opener" onClick={onClick}>
      <span>{label}</span><span className="cnt">{count}</span><Chev/>
    </button>
  );
  if(!sw) return b;
  return <div className={'opener-sw' + (sw.on ? '' : ' off')}>{b}<Switch on={sw.on} onChange={sw.onChange} label={label}/></div>;
}
// General settings: how a recon is written, how the page looks, how much DR-Xs finishing
// a search does.  Kept in the browser between visits.
// (a setting added here needs its line in PSPEC, settings.js, too)
export const PREF_VER = 8;
export const PREF_DEF = { ver: PREF_VER, meth: { edh: true, ar: true, wa: true, ef: true, xsSe: true, xsCo: true, psEo: true, ps08: true, zcEo: true, zcSh: true }, scrLine:false, nameXs:'DR-Xs', namePs:'pseudo DR', nameAr:'AR', drmOrder:'ce', helpOn:true, helpLang:'en', limPlus:false, askRe:true, efDeep:false, mark:'//', count:'both', paren:true, htrLine:true, fixName:false, empty:'.', zeroF:false, efTrgName:true,
                   finLab:'finish', rzpLab:'rzp', shLab:'xs', drNoE:false, lower:false, cancelN:false, markSp:true,
                   famSub:true, famCF:false, xsStyle:'name',
                   axEO:'off', axWA:'off', ax08:'off', axSEO:'off', axSH:'off', axEOM:'off', seoSlice:true, shAxW:'both',
                   seoName:'Slice EO', misName:'misoriented Slice EO', seoXsYd:true,
                   drWord:'space', drAx:false, rzpOwn:true, rzpComma:false, comma:true,
                   net:false, others:true, best2:false, solLine:true, frShow:false, faceCol:{ U:'white', D:'yellow', F:'green', B:'blue', R:'red', L:'orange' },
                   align:false, full:false, fullCount:true,
                   theme:'dark', size:'m', btn:'m', zoom:1, layout:'auto', feMax:120, zcMax:120,
                   maxSolF:{ dr:0, xs:0, ps:0, zc:0 } };
// The Settings pages (home: one button each) and the settings each page's Default resets
export const PREF_PAGES = [['Names', 'Other names for DR-Xs, pseudo DR, Slice EO and misoriented Slice EO'],
                    ['Recon', 'How the recon is written: comments, move counts, lines, labels, layout'],
                    ['Display', 'Theme and sizes, Best solutions, (?) notes, cube net'],
                    ['Search', 'Step limits +1, asking to search again after a change'],
                    ['Methods', 'Take whole methods (EDH, AR, wrong-axis, EO-free, Slice EO, CO first ...) out of the search and the panel']];
export const PREF_KEYS = {
  Names: ['nameXs', 'namePs', 'nameAr', 'drmOrder', 'seoName', 'misName'],
  Recon: ['mark', 'markSp', 'comma', 'lower', 'count', 'paren', 'cancelN', 'empty', 'rzpOwn', 'rzpComma', 'rzpLab', 'htrLine',
          'finLab', 'axEO', 'axWA', 'ax08', 'axSEO', 'axSH', 'axEOM', 'seoSlice', 'shAxW', 'seoXsYd', 'shLab', 'zeroF', 'efTrgName', 'drWord', 'drAx', 'drNoE', 'fixName', 'famSub',
          'famCF', 'xsStyle', 'scrLine', 'align', 'full', 'fullCount'],
  Display: ['theme', 'size', 'btn', 'zoom', 'layout', 'others', 'best2', 'solLine', 'frShow', 'helpOn', 'helpLang', 'net', 'faceCol'],
  Search: ['maxSolF', 'limPlus', 'askRe'],
  Methods: ['meth'] };
// the ten methods (Settings, Methods): all in by default
export const METH_DEF = { edh: true, ar: true, wa: true, ef: true, xsSe: true, xsCo: true, psEo: true, ps08: true, zcEo: true, zcSh: true };
// Recon samples for the Settings preview: one per kind of solution, each with the lines
// the Recon settings act on (an RZP, a cancellation, an HTR split, a Slice EO, a Shiftable
// EO, an EO-free RZP...), so every setting shows what it changes.  Lines are written as
// the search gives them: [moves, label, count so far].
export const RECON_SAMPLES = [
  ['edh', 'EO', { lines: [["U (B' R U')", 'EO (UD)', 4], ["B'", 'DR-4c4e', 5], ["(D2 L D2 B2 L' F)", 'DR (RL, 4b2,2e)', 11]],
    htrText: "(L) R' D2 L' U2 F2 R", restText: 'F2 D2 B2 R2', htrMoves: 7, total: 22 }],
  ['wa', 'wrong-axis', { lines: [['R B', 'wrong-axis EO (UD)', 2], ['.', 'DR-4c4e 0fs', 2], ["(L2 B2 R2 F' D2 B' U2 L)", 'DR (UD, 2c4,2e)', 10]],
    htrText: "(U') U2 F2 U' F2 U' F2 R2 U", restText: 'F2 U2 L2', htrMoves: 9, total: 22 }],
  ['xs', 'DR-Xs', { lines: [['R', 'sEO 0s6d (FB, E-slice)', 1], ['.', 'RZP-Xs 4c4e', 1],
      ['(U2 D F2 D2 F2 R)', 'DR-1s (FB, 2c5, layer UD)', 7], ["(F2 U2 R2 B' D2 F' R L')", 'slice fix \u2192 DR (UD, 2c3,2e)', 15]],
    htrText: "U B2 R2 U B2 U'", restText: 'B2', htrMoves: 6, total: 22 }],
  ['ps', 'pseudo DR', { lines: [['(L2 D)', 'EO-0s8d (FB)', 2], ['.', 'pseudo DR-4c4e', 2],
      ["L U2 B2 R2 B' R B' L", 'pseudo DR (RL, 4b4, layer FB)', 10], ["L' R' B' F'", 'DR (FB, 4b4,4e)', 12]],
    finText: "(L' U2 L D2 R2 B2 R' D2 L)", total: 21 }],
  ['sh', 'Shiftable EO', { lines: [['.', 'EO-2s2d (RL\u2192FB)', 0], ['.', '(DR-0c4e)-3c2e', 0],
      ['F2 U2 B U B', 'DR-0c4e (UD, 4b2)', 5], ["(U B2 R' F2 B2 L')", 'DR (UD, 2c3,2e)', 11]],
    htrText: "(U' B2 L2 U R2 F2 U')", restText: '(F2 D2 B2 F2)', htrMoves: 7, total: 21 }],
  ['ef', 'EO-free', { efTrig: 'R F', lines: [['.', 'EO-2s2d (FB)', 0], ["L'", 'DR-6c6e 0fs 1fd', 1], ["(F2 L2 F2 U2 D' L2 F2 R)", 'DR (UD, 2c5,2e)', 9]],
    htrText: "F U2 B (U2 B' R2 B D2 B')", restText: '(R2 D2 F2 D2)', htrMoves: 9, total: 22 }],
];
// a sample as a recon: its one-line solution (normal moves, then the inverse moves undone,
// same-face turns merged) for "Add the whole solution"
export function reconSample(id){
  const e = RECON_SAMPLES.find(x => x[0] === id) || RECON_SAMPLES[0], q = { ...e[2], fin: [] };
  const N = [], I = [];
  for(const t of [...q.lines.map(l => l[0]), q.htrText || q.finText || '', q.restText || '']){ const [n, i] = mvSides(t || '.'); N.push(...n); I.push(...i); }
  const amt = m => m.length === 1 ? 1 : m[1] === '2' ? 2 : 3, mk = (f, a) => a === 1 ? f : a === 2 ? f + '2' : f + "'";
  const lin = [];
  for(const m of [...N, ...I.slice().reverse().map(m => mk(m[0], 4 - amt(m) === 4 ? 2 : (4 - amt(m)) % 4 || 2))]){
    const t = lin[lin.length - 1];
    if(t && t[0] === m[0]){ const a = (amt(t) + amt(m)) % 4; lin.pop(); if(a) lin.push(mk(m[0], a)); } else lin.push(m);
  }
  return { ...q, lin };
}
// The preview: the recon of a sample as the settings write it
export function ReconPreview({ id, f }){
  return <pre className="prev">{reconText(reconSample(id), f)}</pre>;
}
// a group of settings on a Settings page
// Is the finishing setting b at most as wide as a (every slice fix or DR step b allows, a
// allows too)?  'none' is no limit; 'plus' counts from each side's own shortest (sep) or
// from the shorter side's, which is never more.
export const fxNarrower = (a, b) => !!a && !!b && (a.mode === 'none' || (a.mode === b.mode &&
  (b.mode === 'len' ? b.len <= a.len : b.mode === 'plus' ? b.plus <= a.plus && (a.sep || !b.sep) : false)));
// ... and the qt limits b (by HTR subset: min qt, min qt + 2, no limit; null: none)
export const QT_RANK = v => v === 'min' ? 0 : v === 'p2' ? 1 : 2;
export const qtNarrower = (a, b) => [...new Set([...Object.keys(a || {}), ...Object.keys(b || {})])]
  .every(k => QT_RANK((b || {})[k]) <= QT_RANK((a || {})[k]));
// The Settings gear (the header button, and the way from a question to its setting)
export const GearIcon = ({ size = 20 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="3"/>
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
  </svg>
);
export const PSec = ({ title, children }) => (
  <section className="psec"><h3 className="ph">{title}</h3><div className="psec-b">{children}</div></section>
);
// A recon as written by the settings: one entry per stage line and the finish, with the
// moves padded when the comments are lined up, then the whole solution if asked for.
// The separator between the parts of a comment ("DR, 4a1,4e, FB"): a comma, or a space
// when commas are turned off.  One setting for every recon line.
export const sepOf = f => f.comma === false ? ' ' : ', ';
// the DR line's label: "DR", the HTR subset, or both (f.drWord: dr / sub / both), and the
// axis after them if f.drAx: DR, 4a1,4e, FB / 4a1,4e / DR, FB
export const DR_LAB = /^((?:slice fix \u2192 )?DR) \((UD|RL|FB)(?:, ([^)]*))?\)$/;
// a DR-Xs slice fix line is written "slice fix" + the DR label, or the DR label alone
// f.drWord 'space' writes "DR 4b2 2e" (DR, the subset and its edges, spaces between);
// f.drNoE leaves the edge count out (DR 4b2)
export function drLabel(lab, f = PREF_DEF){
  const m = DR_LAB.exec(lab);
  if(!m) return null;
  const w = f.drWord || 'space', P = [];
  let sub = m[3];
  if(sub && f.drNoE) sub = sub.split(',')[0];
  if(m[1] !== 'DR' && f.fixName === true) P.push('slice fix');
  if(w === 'space'){
    P.push('DR'); if(sub) P.push(sub.replace(/,/g, ' ')); if(f.drAx) P.push(m[2]);
    return P.join(' ');
  }
  if(w !== 'sub' || !sub) P.push('DR');
  if(w !== 'dr' && sub) P.push(sub);
  if(f.drAx) P.push(m[2]);
  return P.join(sepOf(f));
}
// the goal line of DR-Xs, pseudo DR and DR-0cXe, from "pseudo DR (FB, 4b2, layer UD)" (the
// colour axis, the corner subset, the face the colour points to; DR-0cXe has an axis only).
// f.famSub writes the subset, f.famCF the colour and face (the axis for DR-0cXe), each after
// the separator; f.xsStyle 'short' writes a DR-Xs as "4b2-1s".  inv: the step to the goal was
// played on the inverse, where colour and face trade places, so they are written as the
// solver sees them.
export const FAM_LAB = /^(DR-[123]s|pseudo DR|DR-0c\d+e) \((UD|RL|FB)(?:, ([0-9][a-z][0-9]*))?(?:, layer (UD|RL|FB))?\)$/;
export function famLabel(lab, f = PREF_DEF, inv = false){
  const m = FAM_LAB.exec(lab);
  if(!m) return null;
  let [, n, ax, sub, face] = m;
  const parts = [];
  if(f.famSub !== false && sub){
    if(f.xsStyle === 'short' && /^DR-[123]s$/.test(n)) n = sub + n.slice(2);
    else parts.push(sub);
  }
  if(f.famCF){
    if(face){ if(inv) [ax, face] = [face, ax]; parts.push(ax + '-color', face + '-face'); }
    else parts.push(ax + '-axis');
  }
  return [n, ...parts].join(sepOf(f));
}
// the slice EO's name (sEO 0s2d / a misoriented one, 4s) and the EO axis of an EO line
// ("EO (UD)", "EO-0s8d (FB)", "sEO 0s2d (FB, E-slice)", "EO-2s2d (FB→RL)")
// The slice EO is written by its name and its EO-XsYd (f.seoXsYd): Slice EO, EO-0s4d
export function eoLabel(lab, f = PREF_DEF){
  let L = lab;
  const sm = /^sEO (\d)s(\d+d)(.*)$/.exec(L);
  if(sm){
    const mis = sm[1] === '4';
    const nm = (mis ? f.misName : f.seoName) || (mis ? 'misoriented Slice EO' : 'Slice EO');
    L = nm + (f.seoXsYd !== false ? sepOf(f) + 'EO-' + sm[1] + 's' + sm[2] : '') + sm[3];
  }
  const m = /^(.*EO[^()]*?) \(([^()]*)\)$/.exec(L);
  if(!m) return L.trim();
  let base = m[1].trim();
  const parts = m[2].split(', ');
  // a Shiftable EO (EO-2s2d, the EO moving from one axis to another): written as
  // EO-2s2d (f.shLab 'xs'), Shiftable EO, or Shiftable EO (EO-2s2d)
  if(/^EO-\ds\dd$/.test(base) && /\u2192/.test(parts[0]))
    base = f.shLab === 'name' ? 'Shiftable EO' : f.shLab === 'both' ? 'Shiftable EO (' + base + ')' : base;
  if(!/^(UD|RL|FB)(→(UD|RL|FB))?$/.test(parts[0])) return L.trim();
  // the axis, set for each kind of EO line on its own (EO_AX_ROWS): off, UD, UD-axis or (UD)
  const kind = sm ? 'axSEO' : /^wrong-axis EO$/.test(base) ? 'axWA' : /^EO-0s8d$/.test(m[1].trim()) ? 'ax08'
             : /\u2192/.test(parts[0]) ? 'axSH' : /^EO-\ds\dd$/.test(m[1].trim()) ? 'axEOM' : 'axEO';
  const how = f[kind] || (f.eoAx === true ? (f.eoAxA ? 'axis' : 'ax') : 'off');
  if(how === 'off') return base;
  let ax = parts[0];
  // a Shiftable EO's axes: from -> to (f.shAxW 'both'), the one it starts on, or the one it ends on
  if(kind === 'axSH' && f.shAxW && f.shAxW !== 'both'){ const [a0, a1] = ax.split('\u2192'); ax = f.shAxW === 'from' ? a0 : a1; }
  if(how === 'axis') ax += '-axis';
  // a slice EO's slice (E-slice) after the axis, unless left out
  const P = [ax, ...(kind === 'axSEO' && f.seoSlice === false ? [] : parts.slice(1))];
  return how === 'paren' ? base + ' (' + P.join(sepOf(f)) + ')' : [base, ...P].join(sepOf(f));
}
// the EO lines whose axis is set on its own, and the sample each shows on
export const EO_AX_ROWS = [['axEO', 'EO', 'EO (UD)', 'edh'], ['axWA', 'wrong-axis EO', 'wrong-axis EO (UD)', 'wa'],
                    ['ax08', 'EO-0s8d', 'EO-0s8d (FB)', 'ps'], ['axSEO', 'Slice EO', 'sEO 0s6d (FB, E-slice)', 'xs'],
                    ['axSH', 'Shiftable EO', 'EO-2s2d (RL\u2192FB)', 'sh'], ['axEOM', 'EOM (EO-free)', 'EO-2s2d (FB)', 'ef']];
// a stage line "U (R F')" as its normal and inverse moves
export const mvSides = t => { const n = (t.match(/^[^()]*/) || [''])[0].trim(), i = (t.match(/\(([^()]*)\)/) || [, ''])[1].trim();
  const tk = x => x && x !== '.' ? x.split(/\s+/) : []; return [tk(n), tk(i)]; };
// the RZP moves written in front of the DR moves, with a comma where the RZP ends if asked
export function joinRzp(a, b, comma){
  const [an, ai] = mvSides(a), [bn, bi] = mvSides(b);
  const N = an.slice(), I = ai.slice();
  if(comma){
    let put = false;
    if(an.length && bn.length){ N[N.length - 1] += ','; put = true; }
    if(ai.length && bi.length){ I[I.length - 1] += ','; put = true; }
    if(!put && an.length) N[N.length - 1] += ',';
    else if(!put && ai.length) I[I.length - 1] += ',';
  }
  N.push(...bn); I.push(...bi);
  return [N.join(' '), I.length ? '(' + I.join(' ') + ')' : ''].filter(Boolean).join(' ') || '.';
}
// CO first: a move sequence with the slices taken out.  Two neighbouring turns of opposite
// faces become a slice and one face turn (D U' = [E'] and a y', R2 L = [M2] L'), the cube
// rotation that comes with the slice relabels every later move, and the slice is dropped:
// the corners are the same up to that rotation, so the result is a CO sequence for the
// same corners (the colour may now point at another face).  A 180-degree slice is taken
// when there is a choice, then the one that leaves R, F or U.  Same-face turns are merged
// and half turns at the end are dropped (they keep the CO).
export function __coLib(){
const CO_CYC = { U: 'FLBR', D: 'FRBL', R: 'FUBD', L: 'FDBU', F: 'URDL', B: 'ULDR' };
const CO_OPP = { U: 'D', D: 'U', R: 'L', L: 'R', F: 'B', B: 'F' };
const coAmt = m => m.length === 1 ? 1 : m[1] === '2' ? 2 : 3;
const coMv = (f, a) => { a = ((a % 4) + 4) % 4; return a === 0 ? null : f + (a === 1 ? '' : a === 2 ? '2' : "'"); };
// the face that a rotation in face r's direction, q quarter turns, brings onto face x
const coRel = (x, r, q) => { const c = CO_CYC[r], i = c.indexOf(x);
  if(i < 0) return x; return c[(((i - q) % 4) + 4) % 4]; };
function coReduce(seq){
  let s = seq.slice();
  const merge = () => { const o = [];
    for(const m of s){ const t = o[o.length - 1];
      if(t && t[0] === m[0]){ const n = coMv(m[0], coAmt(t) + coAmt(m)); o.pop(); if(n) o.push(n); }
      else o.push(m); }
    s = o; };
  merge();
  for(let guard = 0; guard < 60; guard++){
    const i = s.findIndex((m, k) => k + 1 < s.length && CO_OPP[m[0]] === s[k + 1][0]);
    if(i < 0) break;
    const A = s[i][0], a = coAmt(s[i]), B = s[i + 1][0], b = coAmt(s[i + 1]);
    // keep B: rotation in A's direction a times, slice -a; keep A: rotation in B's direction b times, slice -b
    const opt = [{ keep: B, r: A, q: a, sl: (4 - a) % 4 }, { keep: A, r: B, q: b, sl: (4 - b) % 4 }];
    opt.sort((u, v) => (v.sl === 2) - (u.sl === 2) || ('URF'.includes(v.keep) ? 1 : 0) - ('URF'.includes(u.keep) ? 1 : 0));
    const o = opt[0], rest = coMv(o.keep, a + b);
    const after = s.slice(i + 2).map(m => coRel(m[0], o.r, o.q) + m.slice(1));
    s = s.slice(0, i).concat(rest ? [rest] : [], after);
    merge();
  }
  while(s.length && s[s.length - 1][1] === '2') s.pop();
  return s;
}
  // a DR-Xs row read as CO first: the CO each side reduces to, within the CO settings
  // (max moves, both sides only with NISS CO); null when it does not fit
  function coRead(nm, im, co){
    if(!co || !co.on) return null;
    const cn = coReduce(nm), ci = coReduce(im);
    if(cn.length + ci.length > co.max) return null;
    if(!co.niss && cn.length && ci.length) return null;
    return { cn, ci };
  }
  return { coReduce, coRead };
}
export const { coReduce, coRead } = __coLib();
// an RZP line's label (not a DR-0cXe goal line, "DR-0c4e (UD, 4b2)", which starts the same way)
export const isRzpLab = lab => !FAM_LAB.test(lab) && /^(DR-\d+c\d+e|pseudo DR-\d+c\d+e|RZP|\(DR-0c\d+e\)-)/.test(lab);
export function reconParts(q, f = PREF_DEF){
  let rows = q.lines.slice();
  if(!q.noFin){
    // the finish in one line, or split at the HTR (the HTR count is the line before it
    // plus the HTR moves); a DR-breaking finish is written in its own steps
    if(q.brkRows) rows.push(...q.brkRows);
    else if(f.htrLine && q.htrText && q.restText && q.restText !== '.'){
      const prevN = rows.length ? rows[rows.length - 1][2] : 0;
      rows.push([q.htrText, 'HTR', prevN + (q.htrMoves || 0)], [q.restText, 'finish', q.total]);
    } else rows.push([q.finText || q.fin.join(' '), 'finish', q.total]);
  }
  // DR-Xs as CO first: the steps up to the DR-Xs become the CO they reduce to, "insert",
  // and the DR-Xs itself
  if(q.coFirst){
    const k = rows.findIndex(r => /^DR-[123]s /.test(r[1]));
    if(k >= 0){
      const N = [], I = [];
      for(let j = 0; j <= k; j++){ const [n, i] = mvSides(rows[j][0]); N.push(...n); I.push(...i); }
      const cn = coReduce(N), ci = coReduce(I);
      const co = [cn.join(' '), ci.length ? '(' + ci.join(' ') + ')' : ''].filter(Boolean).join(' ') || '.';
      const dx = [N.join(' '), I.length ? '(' + I.join(' ') + ')' : ''].filter(Boolean).join(' ') || '.';
      // (the DR-Xs line writes every move again, so its count gets no "8-3")
      rows = [[co, 'CO', cn.length + ci.length], ['insert', null, null], [dx, rows[k][1], rows[k][2], true], ...rows.slice(k + 1)];
    }
  }
  // EO-free RZP classes: 0fs / 0fd only when asked
  if(!f.zeroF) rows = rows.map((r, k) => k && /^(EOM|EO-\ds\dd)/.test(rows[k - 1][1]) && /^DR-/.test(r[1])
                                        ? [r[0], r[1].replace(/ 0f[sd]/g, ''), r[2]] : r);
  // a step of no moves: the mark (default "."), or nothing; the very first step is written
  // on the side the solution goes on with, so (.) when that is the inverse
  const em = f.empty == null ? '.' : f.empty;
  rows = rows.map((r, k) => {
    if(r[0] !== '.') return r;
    let t = em;
    if(k === 0 && em){
      const nx = rows.slice(1).find(x => x[0] !== '.');
      if(nx){ const [nn, ni] = mvSides(nx[0]); if(!nn.length && ni.length) t = '(' + em + ')'; }
    }
    return [t, r[1], r[2]];
  });
  // without an RZP line the RZP moves open the DR line (the search still went through it)
  // (the comma after the RZP is its own setting, f.rzpComma, apart from the commas in the comments)
  const rzpMode = f.rzpOwn === false ? (f.rzpComma ? 'comma' : 'merge') : 'line';
  if(rzpMode !== 'line'){
    const out = [];
    for(let k = 0; k < rows.length; k++){
      const r = rows[k], nx = rows[k + 1];
      if(isRzpLab(r[1]) && nx && nx[1] !== 'finish' && !/^slice fix/.test(nx[1])){
        out.push([joinRzp(r[0], nx[0], rzpMode === 'comma'), nx[1], nx[2]]); k++;
      } else out.push(r);
    }
    rows = out;
  }
  // an RZP on its own line: its class (DR-4c4e), "RZP", or "RZP 4c4e" (f.rzpLab)
  if(rzpMode === 'line' && f.rzpLab && f.rzpLab !== 'cls')
    rows = rows.map(r => {
      if(!r[1] || !isRzpLab(r[1])) return r;
      if(/^RZP-Xs/.test(r[1])) return f.rzpLab === 'rzp' ? [r[0], 'RZP-Xs', r[2]] : r;
      if(f.rzpLab === 'rzp') return [r[0], 'RZP', r[2]];
      return [r[0], 'RZP ' + r[1].replace(/^(pseudo )?DR-/, '').replace(/^\(DR-/, '('), r[2]];
    });
  let prev = 0;
  // which side a line was played on: its own moves, or the line before for an empty one
  const invAt = k => { for(let j = k; j >= 0; j--){ const [n, i] = mvSides(rows[j][0]);
      if(n.length || i.length) return i.length > n.length; } return false; };
  // EO-free: the trigger the RZP used, as the table writes it, on the line after the EOM
  // (the RZP's own line, or the DR line that holds it)
  const kTrg = f.efTrgName !== false && q.efTrig
    ? rows.findIndex((r, j) => j && r[1] && /^(EOM|EO-\ds\dd)/.test(rows[j - 1][1] || '')) : -1;
  const parts = rows.map(([mv, lab, n, whole], k) => {
    if(lab == null) return { mv, com: '', stage: 'dr', bare: true };       // "insert"
    const st = n - prev; prev = n;
    const dl = drLabel(lab, f), fl = famLabel(lab, f, invAt(k));
    let L = lab === 'finish' ? (f.finLab || 'finish') : dl != null ? dl : fl != null ? fl : eoLabel(lab, f);
    L = nmT(L);
    if(f.lower) L = L.toLowerCase();
    if(k === kTrg) L += ' (' + q.efTrig + ' trigger)';
    // a line that writes more moves than it adds (moves cancel into it): "8-1" (f.cancelN)
    const [wn, wi] = mvSides(String(mv).replace(/,/g, ' ')), wr = wn.length + wi.length;
    const sc = f.cancelN && !whole && wr > st ? wr + '-' + (wr - st) : '' + st;
    const cn = f.count === 'total' ? '' + n : f.count === 'step' ? sc
             : f.count === 'both' ? sc + '/' + n : '';
    const c = cn ? ' ' + (f.paren ? '(' + cn + ')' : cn) : '';
    return { mv, com: L + c, stage: stageOf(lab), fin: lab === 'finish' };
  });
  const w = f.align ? Math.max(...parts.filter(p => !p.bare).map(p => p.mv.length)) : 0;
  for(const p of parts) p.mvP = f.align ? p.mv.padEnd(w) : p.mv;
  const mark = f.mark || '//', msp = f.markSp === false ? '' : ' ';   // "// EO" or "//EO"
  const full = f.full ? q.lin.join(' ') + (f.fullCount ? ' (' + q.total + ')' : '') : null;
  const scrL = f.scrLine && f.scr ? f.scr.trim() : null;    // the scramble above the copied recon, if asked
  return { parts, mark, msp, full, scrL };
}
// the same recon as plain text, for the clipboard
export function reconText(q, f = PREF_DEF){
  const { parts, mark, msp, full, scrL } = reconParts(q, f);
  const out = parts.map(p => p.bare ? p.mv : (p.mvP.trim() ? p.mvP + ' ' : p.mvP) + mark + msp + p.com);
  if(scrL) out.unshift(scrL, '');
  if(full != null) out.push('', full);
  return out.join('\n');
}
// Copying a selection from a card gives plain text: the colours and the stage dots stay
// on the page.
export const plainCopy = e => {
  const t = (window.getSelection && window.getSelection().toString()) || '';
  if(!t) return;
  e.clipboardData.setData('text/plain', t);
  e.preventDefault();
};
// Copy to the clipboard.  Where the page sits in a frame that blocks the clipboard API (the
// call fails, or never settles), the text is copied through a hidden text box instead, so the
// clipboard never keeps what an earlier button put there.
// a long text still being made (a promise), copied without the hidden box, which takes seconds
// for one that long; false when the browser cannot
export function copyLater(p, done){
  try{
    if(!navigator.clipboard || !navigator.clipboard.write || typeof ClipboardItem === 'undefined') return false;
    navigator.clipboard.write([new ClipboardItem({ 'text/plain': p.then(t => new Blob([t], { type: 'text/plain' })) })])
      .then(() => { say('Copied'); done(); }, () => p.then(t => { copyText(t); done(); }));
    return true;
  }catch(e){ return false; }
}
export function copyText(txt){
  const viaBox = () => {
    const ta = document.createElement('textarea');
    ta.value = txt; ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
    document.body.appendChild(ta); ta.select(); try{ ta.setSelectionRange(0, txt.length); }catch(e){}
    try{ document.execCommand('copy'); }catch(e){}
    document.body.removeChild(ta);
  };
  // the hidden box first: it works inside the click itself, where frames allow it (the focus
  // goes back to the button after it)
  const was = document.activeElement;
  viaBox();
  if(was && was.focus) was.focus({ preventScroll: true });
  say('Copied');
  try{ if(navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).catch(() => {}); }catch(e){}
}
// The six standard cube colours, and the cube net: U above F, then L F R B, then D below F
// (each face as seen from outside, the U face's top row at the back).  fl: the face whose
// colour each sticker shows (engine order U R F D L B); col: the colour of each face.
export const CUBE_COL = { white:'#f2f2f2', yellow:'#ffd400', green:'#08a045', blue:'#1a5fd0', red:'#d11f2e', orange:'#ff7d0f' };
export const NET_POS = { U:[1,0], L:[0,1], F:[1,1], R:[2,1], B:[3,1], D:[1,2] };
export function CubeNet({ fl, col }){
  if(!fl) return null;
  const C0 = col || PREF_DEF.faceCol, ORD = 'URFDLB', s = 11, g = 3, fw = 3 * s;
  const hex = fi => CUBE_COL[C0[ORD[fi]]] || '#888';
  const W = 4 * fw + 3 * g, H = 3 * fw + 2 * g;
  return (
    <svg className="net" viewBox={'-1 -1 ' + (W + 2) + ' ' + (H + 2)} width={W + 2} height={H + 2} role="img"
         aria-label="Cube net of the scramble">
      {ORD.split('').map((f, fi) => { const [cx, cy] = NET_POS[f], x0 = cx * (fw + g), y0 = cy * (fw + g);
        return (<g key={f}>
          <rect x={x0 - 1} y={y0 - 1} width={fw + 2} height={fw + 2} rx={2.5} className="net-bg"/>
          {Array.from({ length: 9 }, (_, k) => (
            <rect key={k} x={x0 + (k % 3) * s + 0.6} y={y0 + Math.floor(k / 3) * s + 0.6}
                  width={s - 1.2} height={s - 1.2} rx={1.6} fill={hex(fl[fi * 9 + k])}/>))}
        </g>); })}
    </svg>);
}
// The All finish list under a card: every finish of the same length from its DR-type step
// that gives the shortest solution (all.res from the engine's allFinish), each written on the
// side the card's finish is on, with its quarter turns; the card's own finish is marked.
function AllFinish({ all, onCopy, copied }){
  const r = all.res;
  if(r === 'busy') return <div className="allf-p"><p className="stat" role="status">Finding every finish…</p></div>;
  if(!r || !r.list.length) return <div className="allf-p"><p className="stat">No finish of {r ? r.L : '?'} moves from the {all.from || 'DR'}.</p></div>;
  const txt = x => all.inv ? '(' + invSeq(x.mv).join(' ') + ')' : x.mv.join(' ');
  return (
    <div className="allf-p">
      <div className="allf-hd"><span>{r.list.length}{r.more ? '+' : ''} finish{r.list.length === 1 ? '' : 'es'}, {r.L} moves ({r.best}){r.more ? ', first 500' : ''}</span>
        <button type="button" className={'ghost' + (copied === 'allf' ? ' done' : '')}
                onClick={() => onCopy('allf', r.list.map(txt).join('\n'))}>{copied === 'allf' ? 'Copied' : 'Copy'}</button></div>
      <ol className="allf-l">
        {r.list.map((x, i) => { const t = txt(x);
          return (<li key={i} className={all.key && all.key(x.mv) === all.ownF ? 'own' : ''}><code>{t}</code>
            <span className="allf-n">{x.qt} qt</span></li>); })}
      </ol>
    </div>);
}
const invSeq = a => a.slice().reverse().map(m => m.endsWith("'") ? m[0] : m.endsWith('2') ? m : m + "'");
// copied: which of this card's buttons was just used ('recon' or 'sol'), or null
// all / onAll: the All finish list (open, its result) and its button (none for a finish that
// breaks the DR or a card without a finish)
export function SolCard({ q, onCopy, copied, pref, all, onAll }){
  // the scramble line goes only into Copy recon (reconText), not onto the card
  const { parts, mark, msp, full } = reconParts(q, pref);
  const finAt = onAll ? parts.map(p => !!p.fin).lastIndexOf(true) : -1;
  // All finish sits in the Copy recon column at the height of the finish line: the line's
  // middle, measured from the top of the card (again whenever the card changes size)
  const topRef = useRef(null), finRef = useRef(null), [fy, setFy] = useState(null);
  useLayoutEffect(() => {
    if(finAt < 0) return;
    const at = () => { const t = topRef.current, f = finRef.current; if(!t || !f) return;
      const a = t.getBoundingClientRect(), b = f.getBoundingClientRect();
      setFy(Math.round(b.top - a.top + b.height / 2)); };
    at();
    if(typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(at); ro.observe(topRef.current); return () => ro.disconnect();
  }, [finAt, q, pref]);
  return (
    <div className="sol" role="group" aria-label={q.total + ' move solution'} onCopy={plainCopy}>
      <div className="sol-top" ref={topRef}>
        <div className="rc">
          {parts.map((p, i) => (
            <div key={i} ref={i === finAt ? finRef : null} className={'rl' + (i ? ' lk' : '')} style={{ '--c': STAGE_C[p.stage] }}>
              {p.bare ? <span className="rmv">{p.mv}</span>
                : <><span className="rmv">{p.mvP}</span>{' '}<span className="rmk">{mark}</span>{msp}
                    <span className="rcm">{p.com}</span></>}
            </div>))}
          {full != null && <><div className="rl blank">{' '}</div>
            <div className="rl whole"><span className="rmv">{full}</span></div></>}
        </div>
        <div className="cpc">
          <button type="button" className={'ghost cp' + (copied === 'recon' ? ' done' : '')}
                  onClick={() => onCopy('recon')}>{copied === 'recon' ? 'Copied' : 'Copy recon'}</button>
          {finAt >= 0 && <button type="button" className={'ghost cp allf' + (all && all.open ? ' on' : '')}
                                 style={fy != null ? { '--fy': fy + 'px' } : null}
                                 aria-expanded={!!(all && all.open)} onClick={onAll}>All finish</button>}
        </div>
      </div>
      {finAt >= 0 && all && all.open && <AllFinish all={all} onCopy={onCopy} copied={copied}/>}
      {/* the one-line solution and its Copy button (Settings > Display > Solution line) */}
      {pref.solLine !== false && <div className="sol-lin">
        <code>{full == null ? q.lin.join(' ') : ''}</code>
        <button type="button" className={'ghost' + (copied === 'sol' ? ' done' : '')}
                onClick={() => onCopy('sol')}>{copied === 'sol' ? 'Copied' : 'Copy solution'}</button>
      </div>}
    </div>
  );
}

export function set__NAMES(v){ NAMES = v; }
export function set__HELP_CFG(v){ HELP_CFG = v; }
export function set__LIM_PLUS(v){ LIM_PLUS = v; }
