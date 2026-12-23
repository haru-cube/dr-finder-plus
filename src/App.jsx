// DR finder Plus — the page
import { useState, useMemo, useEffect, useRef, Fragment } from "react";
import { AX, CAP, CSS, LABEL, STOPPED, __Wn, __scrQ, askRows, callEngine, drAt, drJoin, engineWarm, feSplit, laneOf, scrFill, scrMake, scrQSave, stopEngine } from "./worker.js";
import { BRK_OPTS, METH_DEF, Branch, BrkOpts, CUBE_COL, Car, CellRange, Check, CountSwitch, CubeNet, DRM_DEF, DrmHd, EO_AX_ROWS, LazyFold, GearIcon, GroupRows, HELP_CFG, Help, LIM_PLUS, NAMES, NAME_OPTS, NissBox, NumIn, Opener, PREF_DEF, PREF_KEYS, PREF_PAGES, PREF_VER, PSec, RECON_SAMPLES, RZP_DEF, ReconPreview, Route, RzpStage, STAGE_C, Seg, Slider, SolCard, Stage, Switch, TRG_DEF_SET, TrgRows, coRead, copyText, drLabel, drmConv, drmKeyOf, drmMap, drmOwnN, drmT, drmTop, eoLabel, famLabel, fixDrm, fixTrg, fxNarrower, nMoves, nissSum, nmT, qtNarrower, reconSample, reconText, sepOf, stageOf, useRzp } from "./controls.jsx";
import { addPresets, makeFile, openFile, readPref, readSearch, listsOf, SEARCH_VER } from "./settings.js";
import { set__NAMES, set__HELP_CFG, set__LIM_PLUS } from "./controls.jsx";
import { Chev, Dialog, copyLater, roveKey, say } from "./controls.jsx";
// the version shown by the title (and in package.json): raised only for a large change, not for
// small changes such as a default or a new Settings option
export const APP_VER = '1.1.2';

export default function DRFinderPlus(){
  const A = typeof window!=='undefined' ? window.__DRCORE : null;
  const TRG    = A ? A.TRIGGER_LABEL : [];
  const TRGDRM = A ? A.TRIGGER_DRM   : [];

  const [scr,setScr]=useState('');
  const [stab,setStab]=useState('DR');   // which family the settings panel edits
  const [ltab,setLtab]=useState('DR');   // which family All results shows (own tabs, apart from the settings)
  const [tab,setTab]=useState('opt');    // which list the output shows
  const [busy,setBusy]=useState(''); const [err,setErr]=useState('');
  // (the tables are built in the workers; without one the page builds them when it needs them)
  useEffect(() => { try{ engineWarm(); }catch(e){} }, []);

  // stage limits for the DR breakdown
  const [eoMax,setEoMax]=useState(4), [rzpMax,setRzpMax]=useState(5), [drMax,setDrMax]=useState(11);
  const [waEo,setWaEo]=useState(1),   [waRzp,setWaRzp]=useState(3);
  const [nissEO,setNissEO]=useState(true);
  const [rzpBefore,setRzpBefore]=useState(true), [rzpDuring,setRzpDuring]=useState(false);
  const [rzpBy,setRzpBy]=useState('all'), [rzpByLen,setRzpByLen]=useState(3), [rzpByN,setRzpByN]=useState(50);
  // RZP details: cut the switches (NISS from the RZP to the DR) that fail the ARM + pairs rule
  const [armSw,setArmSw]=useState(false), [openRzpD,setOpenRzpD]=useState(false);
  const [armMode,setArmMode]=useState('sub7'), [armPct,setArmPct]=useState(30);
  const [armCls,setArmCls]=useState('4c4e');
  const [armOpenC,setArmOpenC]=useState({});     // the Switch rule's classes that are open
  // classes set to switch always / never, whatever their ARM and pairs: { '4c4e': 'always' | 'never' }
  const [armForce,setArmForce]=useState({});
  // the custom rule: for each "class|ARM", the fewest pairs at which it switches (it switches
  // at that many pairs or more), or -1 for never.  The search takes it as the keys
  // "class|ARM|pairs" that switch.
  const [armThr,setArmThr]=useState({});
  // the thresholds that follow a rule: the fewest pairs from which every (ARM, pairs) of
  // the table, up to the most pairs, passes it
  const thrOf = pass => { if(!A) return {};
    const by = {};
    for(const [k] of A.SUB7){ const [cls, arm, pr] = k.split('|'); (by[cls + '|' + arm] = by[cls + '|' + arm] || []).push(+pr); }
    const o = {};
    for(const [ka, ps] of Object.entries(by)){ ps.sort((x, y) => y - x);
      let n = -1; for(const p of ps){ if(pass(ka + '|' + p)) n = p; else break; }
      o[ka] = n; }
    return o; };
  // the custom rule's default (nothing set yet): the sub-7 rate rule at 30 %
  const armThr30 = useMemo(() => !A ? {} : thrOf(k => { const [cls, arm, pr] = k.split('|');
    return A.armSwitchOK(cls, { c: +arm[0], e: +arm[1], p: +pr }, 'sub7', 30); }), [A]);
  const armThrE = Object.keys(armThr).length ? armThr : armThr30;
  const armSet = useMemo(() => { const o = [];
    for(const [k, n] of Object.entries(armThrE)) if(n >= 0) for(let p = n; p <= 12; p++) o.push(k + '|' + p);
    return o; }, [armThrE]);
  // a custom-rule chip being dragged: its key, where it started, how far it has moved, the row under it
  const [armDrag,setArmDrag]=useState(null);
  const [armSel,setArmSel]=useState(null);   // the chip picked by a tap: it gets Up / Down buttons
  // default trigger set: the rows (length + DRM) of the triggers in the engine's DEF_TRIGGERS
  const TRG_DEF = () => A && A.trgDefault ? A.trgDefault() : TRG.map(t => TRG_DEF_SET.has(t));
  const [trg,setTrg]=useState(TRG_DEF);
  const [openTrg,setOpenTrg]=useState(false), [openNiss,setOpenNiss]=useState(null);
  const [copied,setCopied]=useState(false);
  const [cpKey,setCpKey]=useState(null);   // which solution's Copy was just pressed
  const [subOn,setSubOn]=useState(true);    // HTR subset limits on, or the DR limit alone
  // DR-breaking finishes after a DR (the DR tab): off by default; which kinds
  const BRK_DEF = { h1: true, ax: false, h2: false };
  const [brkOn,setBrkOn]=useState(false), [brkT,setBrkT]=useState(BRK_DEF), [openBrk,setOpenBrk]=useState(false);
  const brkE = brkOn && (brkT.h1 || brkT.ax || brkT.h2) ? brkT : null;
  // DRs read from one RZP (the same first steps): only those up to that RZP's shortest + span
  const [spanOn,setSpanOn]=useState(false), [span,setSpan]=useState(1), [openSpan,setOpenSpan]=useState(false);
  // the DR step's own limit, on top of the whole solution's: at most drPer moves after the RZP
  // (the same for every route, or one each after the RZP, the AR, the wrong-axis RZP, the EO-free RZP)
  const DRPER_DEF = { edh: 7, ar: 7, wa: 7, ef: 7 };
  const [drPerOn,setDrPerOn]=useState(false), [drPer,setDrPer]=useState(7);
  const [drPerSame,setDrPerSame]=useState(true), [drPerR,setDrPerR]=useState(DRPER_DEF);
  const drPerV = drPerOn ? (drPerSame ? drPer : { ...drPerR }) : null;
  const [openDrD,setOpenDrD]=useState(false);   // the DR stage's details: DR-breaking, one RZP
  const spanE = spanOn ? span : null;
  // the same for DR-Xs (one RZP-Xs), pseudo DR and DR-0cXe (one RZP)
  const FSPAN_DEF = { xs: { on: false, n: 1 }, ps: { on: false, n: 1 }, zc: { on: false, n: 1 } };
  const [fspan,setFspan]=useState(FSPAN_DEF);
  const spanOfF = f => f === 'dr' ? spanE : (fspan[f].on ? fspan[f].n : null);
  const spanGet = f => f === 'dr' ? { on: spanOn, n: span } : fspan[f];
  const spanSet = (f, v) => { if(f === 'dr'){ if(v.on !== undefined) setSpanOn(v.on); if(v.n !== undefined) setSpan(v.n); }
                              else setFspan(o => ({ ...o, [f]: { ...o[f], ...v } })); };
  // the same "Details" row as the DR stage of the DR tab (no switch on the row itself)
  const spanOpener = f => {
    const parts = [];
    if(spanGet(f).on) parts.push('from one RZP +' + spanGet(f).n);
    if(f === 'ps' && psAfter !== 7) parts.push(psAfter ? 'from the EO +' + psAfter : 'from the EO off');
    return <Opener label="Details" onClick={()=>setOpenSpan(f)}
                   count={parts.length ? <span className="cnt-s">{parts.join(', ')}</span> : 'default'}/>; };
  // quarter turns allowed in every finish after a DR, by corner subset: 'min' (the lower
  // bound only), 'p2' (bound + 2) or 'any'
  // 0c0 and 4a1 by bad edges, as their lower bound depends on them; with the bound shown
  const QT_SUBS = ['0c0,0e','0c0,2-8e','0c3','0c4','2c3','2c4','2c5',
                   '4a1,4e','4a1,0-2e','4a2','4a3','4a4','4b2','4b3','4b4','4b5'];
  const QT_NAME = { '0c0,2-8e': '0c0,2e\u20138e', '4a1,0-2e': '4a1,0e/2e' };
  const qtMin = n => n === '0c0,0e' ? 0 : n.startsWith('0c0') ? 2 : n === '4a1,4e' ? 1 : n.startsWith('4a1') ? 3 : +n[2];
  const QT_DEF = () => Object.fromEntries(QT_SUBS.map(n => [n, 'min']));
  // the qt limits are shared by every DR family: all four always hold the same table
  // (kept per family so the finishes still read their own; qtFam only says which tab
  // opened the dialog)
  const QT_FAMS = ['dr', 'xs', 'ps', 'zc'];
  const QT_ALL_DEF = () => Object.fromEntries(QT_FAMS.map(f => [f, QT_DEF()]));
  const qtSame = t => Object.fromEntries(QT_FAMS.map(f => [f, { ...QT_DEF(), ...t }]));
  const [qtSubF,setQtSubF]=useState(QT_ALL_DEF);
  const [qtFam,setQtFam]=useState('dr');
  const qtSub = qtSubF[qtFam];
  const setQtSub = v => setQtSubF(o => qtSame(typeof v === 'function' ? v(o[qtFam]) : v));
  // a saved table from before (one per family): the DR tab's one for all
  const setQtSubAll = v => setQtSubF(v && typeof v === 'object' ? qtSame(v.dr || v[QT_FAMS.find(f => v[f])] || {}) : QT_ALL_DEF());
  const QT_OPT = [['min','min'],['p2','min +2'],['any','any']];
  // every subset by bad-edge count ('4b2,2e'); a setting by count comes first, else the
  // subset's own (QT_SUBS) counts, as in the engine
  const QT_E4 = [0, 2, 4], QT_E8 = [0, 2, 4, 6, 8];
  const qtOld = (n, e) => n === '0c0' ? (e === 0 ? '0c0,0e' : '0c0,2-8e') : n === '4a1' ? (e === 4 ? '4a1,4e' : '4a1,0-2e') : n;
  const qtLook = (t, n, e) => t[n + ',' + e + 'e'] ?? t[qtOld(n, e)] ?? 'min';
  const qtMinNE = (n, e) => n === '0c0' ? (e === 0 ? 0 : 2) : n === '4a1' ? (e === 4 ? 1 : 3) : +n[2];
  const QT_CELLS = ['0c0','0c3','0c4','2c3','2c4','2c5','4a1','4a2','4a3','4a4','4b2','4b3','4b4','4b5']
    .flatMap(n => (n[0] === '4' ? QT_E4 : QT_E8).map(e => [n, e]));
  const qtSetAll = v => Object.fromEntries([...QT_SUBS.map(n => [n, v]), ...QT_CELLS.map(([n, e]) => [n + ',' + e + 'e', v])]);
  const qtValsOf = f => [...new Set(QT_CELLS.map(([n, e]) => qtLook(qtSubF[f], n, e)))];
  // DR-Xs, pseudo DR, DR-0cXe: the quarter turns counted from the DR-type state ('from',
  // the slice / layer turns / trigger not counted, against the DR type's subset) or only
  // after the DR ('after', against the DR's subset)
  const [qtModeF,setQtModeF]=useState({ xs:'after', ps:'after', zc:'after' });
  const QT_FAM_NAME = { xs:'DR-Xs', ps:'pseudo DR', zc:'DR-0cXe' };
  const qtFromOn = f => f !== 'dr' && qtModeF[f] === 'from';
  const qtEOf = f => qtValsOf(f).some(v => v !== 'any') ? (qtFromOn(f) ? { ...qtSubF[f], __from: true } : qtSubF[f]) : null;
  const qtCountOf = f => { const v = qtValsOf(f);
    // the summary on an opener: 'QT min', 'QT min +2', 'QT any' or 'QT mixed'
    const c = 'QT ' + (v.length === 1 ? (QT_OPT.find(o=>o[0]===v[0])||[,''])[1] : 'mixed');
    return f === 'dr' || c === 'QT any' ? c : c + (qtFromOn(f) ? ', from ' + nmT(QT_FAM_NAME[f]) : ', after DR'); };
  const qtVals = qtValsOf(qtFam);
  const qtAll = qtVals.length === 1 ? qtVals[0] : null;
  const qtE = qtEOf('dr'), qtXs = qtEOf('xs'), qtPs = qtEOf('ps'), qtZc = qtEOf('zc');
  const qtCount = qtCountOf('dr');
  // 0c0 and 4a1's other edge counts stay just under them
  const QT_ROWS = [['0c0,0e'],['0c0,2-8e'],['4a1,4e'],['4a1,0-2e'],['4a2'],['4b2'],['0c3'],['4a3','4b3'],['2c3'],
                   ['0c4'],['4a4','4b4'],['2c4'],['4b5'],['2c5']];
  const [openPref,setOpenPref]=useState(false);
  const [setFold,setSetFold]=useState(() => { try{ return localStorage.getItem('drfp-setfold') === '1'; }catch(e){ return false; } });   // the settings panel folded (one column only)
  useEffect(() => { try{ localStorage.setItem('drfp-setfold', setFold ? '1' : '0'); }catch(e){} }, [setFold]);
  const [prefPage,setPrefPage]=useState(null);   // null: the Settings home, or one group
  const [prevS,setPrevS]=useState('edh');         // the Recon preview's sample
  // a Recon setting: when it changes nothing on the sample in the preview, the first sample
  // it does change comes up, so every change shows
  const setR = o => {
    const X = "R' U' F ... R' U' F", f0 = { ...pref, scr: X }, f1 = { ...pref, ...o, scr: X };
    const shows = id => { const q = reconSample(id); return reconText(q, f0) !== reconText(q, f1); };
    if(!shows(prevS)){ const hit = RECON_SAMPLES.map(x => x[0]).find(shows); if(hit) setPrevS(hit); }
    setPref(o);
  };
  // Settings saved by an older version (in the browser or in a file): brought up to this one
  const fixPref = v => {
           // saved before these settings changed: the RZP line choice moves to two switches,
           // and the finish split / "slice fix" take their new defaults
           if(!v.ver || v.ver < PREF_VER){
             if(v.rzpLine){ v.rzpOwn = v.rzpLine === 'line'; v.rzpComma = v.rzpLine === 'comma'; }
             if(!v.ver || v.ver < 2){ delete v.htrLine; delete v.fixName; }
             // the misoriented slice EO's default name became the full one
             // version 6: the colour and face are off by default (the saved value goes back to it)
             if(!v.ver || v.ver < 6){ delete v.famCF; if(v.comma === false) delete v.comma; }
             // version 7: the longest solution shown is a Search setting, no limit by default
             if(!v.ver || v.ver < 7) delete v.maxSolF;
             // version 8: the RZP is on its own line by default (the saved value goes back to it)
             if(!v.ver || v.ver < 8) delete v.rzpOwn;
             if(!v.ver || v.ver < 4){ if(v.misName === 'misoriented sEO') v.misName = 'misoriented Slice EO'; }
             // version 5: one comma setting for every line, the DR label as two choices, no
             // "other" names
             if(!v.ver || v.ver < 5){
               if(v.drLabel){ v.drWord = v.drLabel === 'bare' ? 'sub' : 'both'; v.drAx = v.drLabel === 'axis'; }
               if(v.seoName === 'other') v.seoName = 'Slice EO';
               if(v.misName === 'other') v.misName = 'misoriented Slice EO';
               for(const k of ['drLabel', 'famParen', 'eoAxP', 'rzpComma', 'seoOther', 'misOther']) delete v[k]; }
             // (version 3's own clean-up: later versions keep these choices)
             if(!v.ver || v.ver < 3){ delete v.rzpLine; delete v.label; delete v.famLabel;
                                      delete v.seoName; delete v.eoAx; delete v.eoAxF; }
             v.ver = PREF_VER;
           }
           if(!('rzpComma' in v) && v.rzpOwn === false) v.rzpComma = v.comma !== false;
           if(v.eoAx === true && !('axEO' in v))
             for(const [k] of EO_AX_ROWS) v[k] = v.eoAxA ? 'axis' : 'ax';
           delete v.eoAx; delete v.eoAxA;
    return v; };
  const readP = v => readPref(fixPref({ ...v }), PREF_DEF, true);
  const [pref,setPrefRaw]=useState(() => {
    try{ const v = JSON.parse(localStorage.getItem('drfp-settings') || 'null');
         if(v && typeof v === 'object') return readP(v).snap; }catch(e){}
    return { ...PREF_DEF };
  });
  // the family names chosen in Settings, for nmT (set on every render, before the children)
  set__NAMES({ xs: NAME_OPTS.xs.includes(pref.nameXs) ? pref.nameXs : 'DR-Xs',
            ps: NAME_OPTS.ps.includes(pref.namePs) ? pref.namePs : 'pseudo DR',
            ar: NAME_OPTS.ar.includes(pref.nameAr) ? pref.nameAr : 'AR', drm: pref.drmOrder === 'ec' ? 'ec' : 'ce' });
  set__HELP_CFG({ on: pref.helpOn !== false, lang: pref.helpLang === 'ja' ? 'ja' : 'en' });
  set__LIM_PLUS(pref.limPlus ? 1 : 0);
  const P1 = LIM_PLUS;
  const setPref = patch => setPrefRaw(o => { const n = { ...o, ...patch };
    try{ localStorage.setItem('drfp-settings', JSON.stringify(n)); }catch(e){} return n; });
  // the EO-free table comes from the engine; declare it before anything reads it
  const EF = A ? A.EOFREE : [];
  // an EO-free class with its fs and fd written out ('2c2e 1fd' -> '2c2e 0fs 1fd'), as in the recon;
  // the EO-free triggers are grouped by it, and its own RZP limit goes by it too
  const efF = r => { const m = /^(\S+)(?: (\d+)fs)?(?: (\d+)fd)?$/.exec(r); return m ? m[1] + ' ' + (m[2] || 0) + 'fs ' + (m[3] || 0) + 'fd' : r; };
  // a limit saved by the DRM alone (before 2026-12-17) goes to each of its classes
  const efDrmFix = d => { const m = { ...d.m }; let ch = false;
    for(const k of Object.keys(m)) if(!/fs/.test(k)){ for(const r of EF) if(r.rzp.split(' ')[0] === k && m[efF(r.rzp)] == null) m[efF(r.rzp)] = m[k];
      delete m[k]; ch = true; }
    return ch ? { ...d, m } : d; };
  const [useRZP,setUseRZP]=useState(true);
  // How the RZP and the DR limits count, each on its own: 'total' = moves of the whole
  // solution so far (as before), 'step' = moves inside that step only, from 0.  Switching
  // converts the current limit, so EO 4 / RZP 5 becomes EO 4 / RZP +1.  The wrong-axis
  // and EO-free RZPs follow the RZP switch.
  const [stepR,setStepR]=useState(true), [stepD,setStepD]=useState(false);
  // pseudo DR route: the EO it passes through, normal EO or EO-0s8d, each with its own
  // move limit and NISS-during-step switch
  // the normal EO is the EDH one (its limit, NISS and F B option); EO-0s8d has its own
  const [psEo0,setPsEo0]=useState(1), [psNiss0,setPsNiss0]=useState(false);
  // pseudo DR: the moves before the layer turns in its DR step, and the EO-first search's
  // moves after the EO (0 = off); both were fixed inside before (4 and 7)
  const [psFixMode,setPsFixMode]=useState('plus'), [psFixLen,setPsFixLen]=useState(8), [psFixPlus,setPsFixPlus]=useState(4);
  const [psAfter,setPsAfter]=useState(7);
  const psFix = { mode: psFixMode, len: psFixLen, plus: psFixPlus };
  // DR-0cXe routes: EO -> DR-0cXe (the EO settings are the EDH ones) and Shiftable EO -> DR-0cXe
  const [zcOnR,setZcOnR]=useState(true), [openZc,setOpenZc]=useState(true);
  const [zcEoOnR,setZcEoOn]=useState(true), [zcShOnR,setZcShOn]=useState(true);
  const [zcSh,setZcSh]=useState(1), [zcShNiss,setZcShNiss]=useState(false);
  // DR-0cXe: two ways in (EO, Shiftable EO), each with its own RZP
  const zcRE = useRzp(RZP_DEF, TRG_DEF), zcRS = useRzp(RZP_DEF, TRG_DEF);
  const [zcOpenE,setZcOpenE]=useState(true), [zcOpenS,setZcOpenS]=useState(true);
  // the DR step after a DR-0cXe: at most n moves, or the shortest + n
  const [zcDrMode,setZcDrMode]=useState('plus'), [zcDrLen,setZcDrLen]=useState(6);
  const [zcDrPlus,setZcDrPlus]=useState(1), [zcDrSep,setZcDrSep]=useState(true);
  const [zcDrTrig,setZcDrTrig]=useState(true);     // prefer DR steps that end in a DR-0cXe trigger
  const zcFx = { mode: zcDrMode, len: zcDrLen, plus: zcDrPlus, sep: zcDrSep, trig: zcDrTrig };
  const [openPs,setOpenPs]=useState(true);
  // pseudo DR: two ways in (EO, EO-0s8d), each with its own switch and RZP
  const psRN = useRzp(RZP_DEF, TRG_DEF), psRZ = useRzp(RZP_DEF, TRG_DEF);
  const [psLaneNR,setPsLaneN]=useState(true), [psLaneZR,setPsLaneZ]=useState(true);
  const [psOpenN,setPsOpenN]=useState(true), [psOpenZ,setPsOpenZ]=useState(true);
  // DR-Xs read as Slice EO -> RZP-Xs -> DR-Xs
  const [xsOnRR,setXsOnR]=useState(true), [openXs,setOpenXs]=useState(true), [openXsT,setOpenXsT]=useState(false);
  // DR-Xs read as CO first (CO -> insert -> DR-Xs): the second way in, under Slice EO
  const [xsCoOnR,setXsCoOn]=useState(true), [xsCoMax,setXsCoMax]=useState(4), [xsCoNiss,setXsCoNiss]=useState(true);
  const [xsOpenS,setXsOpenS]=useState(true), [xsOpenC,setXsOpenC]=useState(true);
  // how far the slice fix may go: 'len' (at most n moves) or 'plus' (the shortest + n,
  // each side its own shortest when xsFixSep)
  const [xsFixMode,setXsFixMode]=useState('plus'), [xsFixLen,setXsFixLen]=useState(7);
  const [xsFixPlus,setXsFixPlus]=useState(1), [xsFixSep,setXsFixSep]=useState(true);
  const xsFx = { mode: xsFixMode, len: xsFixLen, plus: xsFixPlus, sep: xsFixSep };
  const [xsSeo,setXsSeo]=useState(1), [xsRzpStep,setXsRzpStep]=useState(true);
  // the RZP-Xs and wrong-axis RZP stages can be switched off (Slice EO -> DR-Xs,
  // wrong-axis EO -> DR), as the EO branch's RZP
  const [xsRzpOn,setXsRzpOn]=useState(true), [waRzpOn,setWaRzpOn]=useState(true);
  const [xsRzp,setXsRzp]=useState(2), [xsRzpS,setXsRzpS]=useState(1);
  const [xsTrg,setXsTrg]=useState(null), [xsFeTrg,setXsFeTrg]=useState(null);
  // NISS in the slice EO and inside the RZP-Xs step; the DR-Xs limits counted on the whole
  // solution or after the RZP-Xs (per family)
  const [xsSeoNiss,setXsSeoNiss]=useState(true), [xsRzpNiss,setXsRzpNiss]=useState(false);
  // Slice EO details: their own move limits for a NISS slice EO and a misoriented one
  const [xsSnOn,setXsSnOn]=useState(false), [xsSn,setXsSn]=useState(1);
  const [xsSmOn,setXsSmOn]=useState(false), [xsSm,setXsSm]=useState(1);
  const [openSeo,setOpenSeo]=useState(false);
  // DR-Xs counts the whole solution only (the per-step choice was taken out)
  const xsDrStep = false, setXsDrStep = () => {};
  const [xsDrS,setXsDrS]=useState({ fe1s:6, fe2s:3, fe3s:3 });
  const [rzpS,setRzpS]=useState(1), [drS,setDrS]=useState(6);
  const [waRzpS,setWaRzpS]=useState(1), [efRzpS,setEfRzpS]=useState(1);
  // RZP limits by DRM (EDH, wrong-axis, EO-free, RZP-Xs; the pseudo DR and DR-0cXe ways in keep theirs in useRzp)
  const [rzpDrm,setRzpDrm]=useState(DRM_DEF), [waRzpDrm,setWaRzpDrm]=useState(DRM_DEF);
  const [efRzpDrm,setEfRzpDrm]=useState(DRM_DEF), [xsRzpDrm,setXsRzpDrm]=useState(DRM_DEF);
  // wrong-axis and EO-free count their RZP on their own switches
  const [stepW,setStepW]=useState(true), [stepF,setStepF]=useState(true);
  const [waTrg,setWaTrg]=useState([true, true, true]);
  const WAG = A ? A.WA_GROUPS : [];
  const [openWaT,setOpenWaT]=useState(false);
  const [eoFreeR,setEoFree]=useState(true);
  const [edhR,setEdh]=useState(true), [wrongAxisR,setWrongAxis]=useState(true);
  // EO -> AR -> DR: its AR step (per step +0..3, whole 0..7) and NISS (before / during step)
  const [arOnR,setArOn]=useState(true), [openAr,setOpenAr]=useState(false);
  // the ten methods can be taken out in Settings (Methods): a method taken out is off for the
  // search and gone from the settings panel, whatever its own switch says (kept as it was)
  const M = { ...METH_DEF, ...(pref.meth || {}) };
  const edh = edhR && M.edh, arOn = arOnR && M.ar, wrongAxis = wrongAxisR && M.wa, eoFree = eoFreeR && M.ef;
  const xsOnR = xsOnRR && M.xsSe, xsCoOn = xsCoOnR && M.xsCo, zcEoOn = zcEoOnR && M.zcEo, zcShOn = zcShOnR && M.zcSh;
  const psLaneN = psLaneNR && M.psEo, psLaneZ = psLaneZR && M.ps08;
  const famOn = { DR: M.edh || M.ar || M.wa || M.ef, Xs: M.xsSe || M.xsCo, zc: M.zcEo || M.zcSh, ps: M.psEo || M.ps08 };
  useEffect(() => { if(!famOn[stab]){ const k = ['DR', 'Xs', 'ps', 'zc'].find(x => famOn[x]); if(k) setStab(k); } },
            [stab, famOn.DR, famOn.Xs, famOn.zc, famOn.ps]);
  const [arStep,setArStep]=useState(true), [arS,setArS]=useState(1), [arMax,setArMax]=useState(6);
  const [arBefore,setArBefore]=useState(true), [arDuring,setArDuring]=useState(false);
  const [openC,setOpenC]=useState(false), [openEF,setOpenEF]=useState(false), [openDRr,setOpenDRr]=useState(true);
  // per-HTR-subset move limits; keys are a subset name or a name with an edge count
  const [subLim,setSubLim]=useState(()=>A ? {...A.SUB_DEF} : {});
  const SUBS = A ? A.SUBSETS : [], SUB_E = A ? A.SUB_EDGES : [];
  // rows of the subset tables: by lower-bound qt, within one qt 0c, 4a, 4b, 2c; 4a3/4b3 and
  // 4a4/4b4 swap under NISS, so they share a row (a value set there goes to both)
  const SUB_ROWS = [['0c0'],['4a1'],['4a2'],['4b2'],['0c3'],['4a3','4b3'],['2c3'],
                    ['0c4'],['4a4','4b4'],['2c4'],['4b5'],['2c5']].filter(ks => ks.every(k => SUBS.includes(k)));
  const SUB_ORD = ['0c0','4a1','4a2','4b2','0c3','4a3','4b3','2c3','0c4','4a4','4b4','2c4','4b5','2c5'];
  // the subset limits by row, as the QT limits: 0c0 and 4a1 split by their lower-bound qt
  // (0c0,0e / 0c0,2e-8e, 4a1,4e / 4a1,0e,2e); each row opens one line per bad-edge count.
  // The corner subsets 4a/4b have 0, 2 or 4 bad edges, 0c/2c 0 to 8.
  const SUB_GROUPS = (() => { const E4 = [0, 2, 4], E8 = [0, 2, 4, 6, 8];
    const g = (k, label, subs, e) => ({ k, label, subs, e });
    const one = ks => g(ks.join('/'), ks.join('/'), ks, ks[0][0] === '4' ? E4 : E8);
    return [g('0c0,0e', '0c0,0e', ['0c0'], [0]), g('0c0,2-8e', '0c0,2e\u20138e', ['0c0'], [2, 4, 6, 8]),
            g('4a1,4e', '4a1,4e', ['4a1'], [4]), g('4a1,0-2e', '4a1,0e,2e', ['4a1'], [0, 2]),
            ...[['4a2'],['4b2'],['0c3'],['4a3','4b3'],['2c3'],['0c4'],['4a4','4b4'],['2c4'],['4b5'],['2c5']].map(one)]
      .filter(x => x.subs.every(n => SUBS.includes(n))); })();
  const [openSubG,setOpenSubG]=useState({});
  const SUB_MIN = 4;                                  // the sliders run 4..13 moves (as the inputs did)
  const [dview,setDview]=useState(null);             // DR details: null, 'sub' or 'qt'
  const subCount = !subOn ? 'off' : SUBS.length ? (() => { const vs = SUBS.map(n=>A.subCeil(subLim,n));
                                                  return Math.min(...vs)+'–'+Math.max(...vs); })() : '—';
  const [openSub,setOpenSub]=useState(false);
  const [efEom,setEfEomRaw]=useState(1), [efRzp,setEfRzpRaw]=useState(2);
  // the EO-free triggers run by expected length; on by default down to the R F row
  const EF_DEF = () => { const i = EF.findIndex(r => r.t.includes('R F'));
    return EF.map((_, k) => i < 0 ? true : k <= i); };
  // each trigger of each row has its own switch (efTT, in the order of EFT); a row is on (efTrg,
  // what the engine searches with) while any of its triggers is, and efTOff names the triggers
  // turned off in a row that is on, which the reading then leaves out
  const EFT = EF.flatMap((r, ri) => r.t.map(t => ({ ri, t })));
  const eftOf = rows => EFT.map(x => !!(rows && rows[x.ri]));
  const EFT_DEF = () => eftOf(EF_DEF());
  const [efTT,setEfTTRaw]=useState(EFT_DEF);
  const setEfTT = v => setEfTTRaw(Array.isArray(v) && v.length === EFT.length ? v.map(Boolean) : EFT_DEF());
  // (kept between draws: a new array each time would look like a changed setting)
  const efTrg = useMemo(() => EF.map((_, i) => EFT.some((x, j) => x.ri === i && efTT[j])), [efTT.join()]);
  const efTOff = EFT.filter((x, j) => !efTT[j] && efTrg[x.ri]).map(x => x.ri + '|' + x.t);
  const setEfTrg = rows => setEfTTRaw(eftOf(rows));
  const setEfEom = v => { setEfEomRaw(v); if(!stepF && efRzp < v) setEfRzpRaw(v); };
  const setEfRzp = v => { setEfRzpRaw(v); if(efEom > v) setEfEomRaw(v); };
  const [pct,setPct]=useState(0);
  const [openA,setOpenA]=useState(true), [openB,setOpenB]=useState(false);
  const [openEO,setOpenEO]=useState(false);   // false, or whose EO details: 'dr', 'ps', 'zc'
  // pseudo DR's and DR-0cXe's normal EO have their own settings (EDH's are the DR tab's)
  const [pairEO,setPairEO]=useState(true), [pairEOMax,setPairEOMax]=useState(4);
  // NISS EO whose inverse part flips 6 or 8 edges (F (F R2 B), U F (F U B)): on by default
  // { 6: on, 8: on }, one switch each (a saved true / false: both)
  const N68 = v => v === false ? { 6: false, 8: false } : v && typeof v === 'object' ? { 6: v[6] !== false, 8: v[8] !== false } : { 6: true, 8: true };
  const [niss68,setNiss68R]=useState(N68);
  const setNiss68 = v => setNiss68R(o => N68(typeof v === 'function' ? v(o) : v));
  // the EO (max moves, NISS EO, FB-type EO) is one setting for every DR family: pseudo DR and
  // DR-0cXe use the DR tab's, and changing it on any tab changes it on all of them
  const eoS = { max: eoMax, setMax: v => setEO(v), niss: nissEO, setNiss: setNissEO,
                pair: pairEO, setPair: setPairEO, pairMax: pairEOMax, setPairMax: setPairEOMax, n68: niss68, setN68: setNiss68 };
  // pseudo DR and DR-0cXe use the DR tab's EO ("Same as DR", the default) or their own
  const useOwnEo = () => {
    const [same, setSameRaw] = useState(true);
    const [o, setO] = useState({ max: 4, niss: true, pair: true, pairMax: 4, n68: N68() });
    return { same, o, setO, setSame: v => { if(!v) setO({ max: eoMax, niss: nissEO, pair: pairEO, pairMax: pairEOMax, n68: niss68 }); setSameRaw(v); } };
  };
  const psEoX = useOwnEo(), zcEoX = useOwnEo(), arEoX = useOwnEo();     // (AR: "Same as EDH")
  const eoOf = X => X.same ? eoS : { max: X.o.max, setMax: v => X.setO(o => ({ ...o, max: v })),
    niss: X.o.niss, setNiss: v => X.setO(o => ({ ...o, niss: v })), pair: X.o.pair, setPair: v => X.setO(o => ({ ...o, pair: v })),
    pairMax: X.o.pairMax, setPairMax: v => X.setO(o => ({ ...o, pairMax: v })),
    n68: N68(X.o.n68), setN68: v => X.setO(o => ({ ...o, n68: N68(v) })) };
  const psE = eoOf(psEoX), zcE = eoOf(zcEoX), arE = eoOf(arEoX);

  // the other families
  const [on,setOn]=useState({fe1s:true, fe2s:true, fe3s:false, pseudo:true,
                             '0c2e':true, '0c4e':true, '0c8e':false});
  // no switch of its own: pseudo DR is searched while one of its ways in is on, and the
  // DR-0cXe routes are read while one of theirs is (with both off, its plain states show)
  useEffect(() => { const v = psLaneN || psLaneZ; setOn(o => o.pseudo === v ? o : { ...o, pseudo: v }); }, [psLaneN, psLaneZ]);
  useEffect(() => { setZcOnR(zcEoOn || zcShOn); }, [zcEoOn, zcShOn]);
  const [lim,setLim]=useState({fe1s:8, fe2s:6, fe3s:5, pseudo:10,
                               '0c2e':6, '0c4e':6, '0c8e':5});
  // the "+1 on every step" setting turned off: bring every step limit back under its top,
  // also on the tabs that are not shown (their sliders are not there to do it)
  useEffect(() => { if(P1) return;
    const c = (set, m) => set(v => Math.min(v, m));
    c(setEoMax, 5); c(setRzpS, 2); c(setRzpMax, 7); c(setDrMax, 13);
    c(setWaEo, 2); c(setWaRzpS, 2); c(setWaRzp, 4); c(setEfEomRaw, 2); c(setEfRzpS, 2); c(setEfRzpRaw, 4);
    c(setXsSeo, 2); c(setXsRzpS, 2); c(setXsRzp, 4); c(setXsCoMax, 5); c(setXsFixLen, 7); c(setXsFixPlus, 2);
    c(setArS, 3); c(setArMax, 7); c(setZcSh, 2); c(setZcDrLen, 8); c(setZcDrPlus, 2); c(setPsEo0, 2); c(setPairEOMax, 5); c(setPsFixPlus, 6); c(setPsFixLen, 12); c(setPsAfter, 9);
    for(const X of [psEoX, zcEoX]) X.setO(o => ({ ...o, max: Math.min(o.max, 5), pairMax: Math.min(o.pairMax, 5) }));
    for(const [r, w] of [[zcRE, 7], [zcRS, 4], [psRN, 7], [psRZ, 4]]){ c(r.setS, 2); c(r.setMax, w);
      r.setDrm(o => drmConv(o, v => Math.min(v, r.step ? 2 : w))); }
    setRzpDrm(o => drmConv(o, v => Math.min(v, stepR ? 2 : 7))); setWaRzpDrm(o => drmConv(o, v => Math.min(v, stepW ? 2 : 4)));
    setEfRzpDrm(o => drmConv(o, v => Math.min(v, stepF ? 2 : 4))); setXsRzpDrm(o => drmConv(o, v => Math.min(v, xsRzpStep ? 2 : 4)));
    setLim(o => Object.fromEntries(Object.entries(o).map(([g, v]) => [g, CAP[g] != null ? Math.min(v, CAP[g]) : v])));
  }, [P1]);

  const [res,setRes]=useState(null), [raw,setRaw]=useState(null);
  // the scramble the stored results belong to, so a new one can clear them
  const [resScr,setResScr]=useState('');
  const [allF,setAllF]=useState({});     // All finish lists by card key
  useEffect(() => { setAllF({}); }, [res, resScr]);
  // the same scramble, spaces aside: the results still belong to the box
  const normScr = t => (t || '').trim().replace(/\s+/g, ' ');
  const sameScr = !!resScr && normScr(resScr) === normScr(scr);
  const prefR = { ...pref, scr: resScr };   // the recon settings, with the scramble of the results
  const [openOpt,setOpenOpt]=useState({}), [openPlus,setOpenPlus]=useState({});
  const [sort,setSort]=useState('len'), [side,setSide]=useState('all'), [axf,setAxf]=useState('all');
  const [colf,setColf]=useState('all'), [facef,setFacef]=useState('all');   // DR-Xs / pseudo DR: colour and face
  useEffect(() => { try{
    const bg = pref.theme === 'light' ? '#f4f5f7' : '#15171c';
    document.documentElement.style.background = bg; document.body.style.background = bg;
    document.documentElement.style.colorScheme = pref.theme === 'light' ? 'light' : 'dark';
    const tc = document.querySelector('meta[name=theme-color]'); if(tc) tc.content = bg;
  }catch(e){} }, [pref.theme]);
  const [lenfOf,setLenfOf]=useState({});
  const [subfOf,setSubfOf]=useState({});        // All results: one HTR subset only, per family
  const [edgefOf,setEdgefOf]=useState({});      // ... and, within it, one bad-edge count        // All results: one move count only, per family
  const [show,setShow]=useState({});

  const subLimE = subOn ? subLim : null;
  const resetAll = () => {
    setBrkOn(false); setBrkT(BRK_DEF); setSpanOn(false); setSpan(1); setDrPerOn(false); setDrPer(7); setDrPerSame(true); setDrPerR(DRPER_DEF); setFspan(FSPAN_DEF);
    setXsSeoNiss(true); setXsRzpNiss(false); setXsRzpOn(true); setWaRzpOn(true); setXsDrStep(false); setXsDrS({ fe1s:6, fe2s:3, fe3s:3 });
    setXsOnR(true); setXsSeo(1); setXsRzpStep(true); setXsRzp(2); setXsRzpS(1); setXsTrg(null); setXsFeTrg(null);
    setXsFixMode('plus'); setXsFixLen(7); setXsFixPlus(1); setXsFixSep(true);
    setSubOn(true); if(A) setSubLim({...A.SUB_DEF}); setQtSubF(QT_ALL_DEF());
    setEoMax(4); setRzpMax(5); setDrMax(11); setWaEo(1); setWaRzp(3);
    setStepR(true); setStepD(false); setRzpS(1); setDrS(6); setWaRzpS(1); setEfRzpS(1);
    setStepW(true); setStepF(true); setWaTrg([true, true, true]);
    setArOn(true); setArStep(true); setArS(1); setArMax(6); setArBefore(true); setArDuring(false);
    setPsEo0(1); setPsNiss0(false); setPsFixMode('plus'); setPsFixLen(8); setPsFixPlus(4); setPsAfter(7);
    setZcOnR(true); setZcEoOn(true); setZcShOn(true); setZcSh(1); setZcShNiss(false);
    zcRE.reset(); zcRS.reset(); setZcOpenE(true); setZcOpenS(true);
    setZcDrMode('plus'); setZcDrLen(6); setZcDrPlus(1); setZcDrSep(true);
    psRN.reset(); psRZ.reset(); setPsLaneN(true); setPsLaneZ(true); setPsOpenN(true); setPsOpenZ(true);
    psEoX.setSame(true); zcEoX.setSame(true); arEoX.setSame(true);
    setNissEO(true); setNiss68(true); setRzpBefore(true); setRzpDuring(false); setRzpBy('all'); setRzpByLen(3); setRzpByN(50);
    setPairEO(true); setPairEOMax(4); setTrg(TRG_DEF()); setUseRZP(true); setEoFree(true); setEdh(true); setWrongAxis(true); setEfEomRaw(1); setEfRzpRaw(2); setEfTTRaw(EFT_DEF());
    setOn({fe1s:true, fe2s:true, fe3s:false, pseudo:true,
           '0c2e':true, '0c4e':true, '0c8e':false});
    setLim({fe1s:8, fe2s:6, fe3s:5, pseudo:10, '0c2e':6, '0c4e':6, '0c8e':5});
    loadSnap(defSnap());           // and every other saved setting: the Standard preset
  };
  // ---- the search settings (the left panel), kept in the browser and in named presets ----
  // (a setting added here needs its line in SPEC, settings.js, too)
  const SV = {
    eoMax:[eoMax,setEoMax], rzpMax:[rzpMax,setRzpMax], drMax:[drMax,v=>setDrMax(Math.min(12, v))], waEo:[waEo,setWaEo], waRzp:[waRzp,setWaRzp],
    nissEO:[nissEO,setNissEO], niss68:[niss68,setNiss68], rzpBefore:[rzpBefore,setRzpBefore], rzpDuring:[rzpDuring,setRzpDuring], trg:[trg,setTrg],
    rzpBy:[rzpBy,setRzpBy], rzpByLen:[rzpByLen,setRzpByLen], rzpByN:[rzpByN,setRzpByN],
    armSw:[armSw,setArmSw], armMode:[armMode,setArmMode], armPct:[armPct,setArmPct], armThr:[armThr,setArmThr], armForce:[armForce,v=>setArmForce(v && typeof v === 'object' ? v : {})],
    subOn:[subOn,setSubOn], brkOn:[brkOn,setBrkOn], brkT:[brkT,setBrkT], spanOn:[spanOn,setSpanOn], span:[span,setSpan], drPerOn:[drPerOn,setDrPerOn], drPer:[drPer,setDrPer], drPerSame:[drPerSame,setDrPerSame], drPerR:[drPerR,v=>setDrPerR({ ...DRPER_DEF, ...(v || {}) })],
    fspan:[fspan,setFspan], qtSubF:[qtSubF,setQtSubAll], qtModeF:[qtModeF,v=>setQtModeF(v && typeof v === 'object' ? { xs:'after', ps:'after', zc:'after', ...v } : { xs:'after', ps:'after', zc:'after' })], useRZP:[useRZP,setUseRZP], stepR:[stepR,setStepR],
    psEo0:[psEo0,setPsEo0], psNiss0:[psNiss0,setPsNiss0], psFixMode:[psFixMode,setPsFixMode], psFixLen:[psFixLen,setPsFixLen], psFixPlus:[psFixPlus,setPsFixPlus], psAfter:[psAfter,setPsAfter], zcOnR:[zcOnR,setZcOnR], zcEoOn:[zcEoOnR,setZcEoOn],
    zcShOn:[zcShOnR,setZcShOn], zcSh:[zcSh,setZcSh], zcShNiss:[zcShNiss,setZcShNiss], zcDrMode:[zcDrMode,setZcDrMode],
    zcDrLen:[zcDrLen,setZcDrLen], zcDrPlus:[zcDrPlus,setZcDrPlus], zcDrSep:[zcDrSep,setZcDrSep], zcDrTrig:[zcDrTrig,setZcDrTrig],
    psLaneN:[psLaneNR,setPsLaneN], psLaneZ:[psLaneZR,setPsLaneZ], xsOnR:[xsOnRR,setXsOnR], xsCoOn:[xsCoOnR,setXsCoOn],
    xsCoMax:[xsCoMax,setXsCoMax], xsCoNiss:[xsCoNiss,setXsCoNiss], xsFixMode:[xsFixMode,setXsFixMode],
    xsFixLen:[xsFixLen,setXsFixLen], xsFixPlus:[xsFixPlus,setXsFixPlus], xsFixSep:[xsFixSep,setXsFixSep], xsSeo:[xsSeo,setXsSeo],
    xsRzpStep:[xsRzpStep,setXsRzpStep], xsRzp:[xsRzp,setXsRzp], xsRzpS:[xsRzpS,setXsRzpS], xsTrg:[xsTrg,setXsTrg],
    xsFeTrg:[xsFeTrg,setXsFeTrg], xsSeoNiss:[xsSeoNiss,setXsSeoNiss], xsRzpNiss:[xsRzpNiss,setXsRzpNiss], xsSnOn:[xsSnOn,setXsSnOn], xsSn:[xsSn,setXsSn],
    xsSmOn:[xsSmOn,setXsSmOn], xsSm:[xsSm,setXsSm],
    xsRzpOn:[xsRzpOn,setXsRzpOn], waRzpOn:[waRzpOn,setWaRzpOn],
    rzpDrm:[rzpDrm,v=>setRzpDrm(fixDrm(v))], waRzpDrm:[waRzpDrm,v=>setWaRzpDrm(fixDrm(v))],
    efRzpDrm:[efRzpDrm,v=>setEfRzpDrm(efDrmFix(fixDrm(v)))], xsRzpDrm:[xsRzpDrm,v=>setXsRzpDrm(fixDrm(v))],
    xsDrStep:[xsDrStep,setXsDrStep], xsDrS:[xsDrS,setXsDrS], rzpS:[rzpS,setRzpS], waRzpS:[waRzpS,setWaRzpS],
    efRzpS:[efRzpS,setEfRzpS], stepW:[stepW,setStepW], stepF:[stepF,setStepF], waTrg:[waTrg,setWaTrg],
    eoFree:[eoFreeR,setEoFree], edh:[edhR,setEdh], arOn:[arOnR,setArOn], arStep:[arStep,setArStep], arS:[arS,setArS],
    arMax:[arMax,setArMax], arBefore:[arBefore,setArBefore], arDuring:[arDuring,setArDuring], wrongAxis:[wrongAxisR,setWrongAxis], subLim:[subLim,setSubLim],
    efEom:[efEom,setEfEomRaw], efRzp:[efRzp,setEfRzpRaw], efTrg:[efTrg,setEfTrg], efTT:[efTT,setEfTT], pairEO:[pairEO,setPairEO],
    pairEOMax:[pairEOMax,setPairEOMax], on:[on,setOn], lim:[lim,setLim],
    psEoSame:[psEoX.same,psEoX.setSame], psEoOwn:[psEoX.o,psEoX.setO], zcEoSame:[zcEoX.same,zcEoX.setSame], zcEoOwn:[zcEoX.o,zcEoX.setO],
    arEoSame:[arEoX.same,arEoX.setSame], arEoOwn:[arEoX.o,arEoX.setO] };
  const SH = { zcRE, zcRS, psRN, psRZ };
  const snapNow = () => { const o = {};
    for(const [k, [v]] of Object.entries(SV)) o[k] = v;
    for(const [k, h] of Object.entries(SH)) o['h_' + k] = h.snap();
    return o; };
  // a custom rule kept before the thresholds (a list of keys): read as thresholds
  const armOld = v => { if(!Array.isArray(v.armSet) || v.armThr || !v.armSet.length) return v;
    const S = new Set(v.armSet); return { ...v, armThr: thrOf(k => S.has(k)) }; };
  const loadSnap = v => { if(!v || typeof v !== 'object') return;
    v = armOld(v);
    for(const [k, [, set]] of Object.entries(SV)) if(k in v && v[k] !== undefined){
      if(k === 'trg'){ const t = fixTrg(v[k]); set(t || TRG_DEF()); }
      else if(k === 'xsTrg') set(fixTrg(v[k]));
      else set(v[k]); }
    for(const [k, h] of Object.entries(SH)) if(v['h_' + k]) h.load(v['h_' + k]); };
  // Saved settings (this browser's, a preset's, a file's), read for this version (settings.js):
  // lists: the names of the triggers they were saved with, ver: the version of the settings
  const TAB = useMemo(() => !A ? null : { trg: { names: TRG, find: A.trgFind, def: TRG_DEF(), old: a => a.length === A.OLD_TRIGGERS.length ? A.migrateTrg(a) : null },
    fe: { names: A.XS_FE_TRIGGERS, def: A.XS_FE_TRIGGERS.map(() => true) }, wa: { names: WAG.map(g => g.t), def: WAG.map(() => true) },
    eft: { names: EFT.map(x => x.t), def: EFT_DEF() } }, [A]);
  const readS = (v, lists, ver, plus = !!pref.limPlus) => !TAB || !v || typeof v !== 'object' ? { snap: v, changed: [], unknown: [], gone: [] }
    : readSearch(armOld(v), { def: defSnap(), tab: TAB, cap: CAP, subs: A.SUBSETS, efRows: EF.map(r => r.t.length), plus }, lists || listsOf(TAB), ver || SEARCH_VER);
  // what this browser keeps was saved with these names (none kept: before they were)
  const [kept] = useState(() => { try{ return JSON.parse(localStorage.getItem('drfp-lists') || 'null') || {}; }catch(e){ return {}; } });
  const readKept = v => readS(v, kept.lists || {}, kept.ver || 1);
  // ---- built-in presets: the defaults (Standard), and two made from them ----
  const RZP_SNAP = (max = RZP_DEF.max) => ({ on: RZP_DEF.on, step: RZP_DEF.step, max, s: RZP_DEF.s, niss: RZP_DEF.niss,
                            before: true, by: 'all', byLen: 3, byN: 50, trg: null, drm: DRM_DEF });
  const defSnap = () => ({
    eoMax: 4, rzpMax: 5, drMax: 11, waEo: 1, waRzp: 3, nissEO: true, niss68: N68(), rzpBefore: true, rzpDuring: false, trg: TRG_DEF(),
    rzpBy: 'all', rzpByLen: 3, rzpByN: 50, armSw: false, armMode: 'sub7', armPct: 30, armThr: {}, armForce: {},
    subOn: true, brkOn: false, brkT: BRK_DEF, spanOn: false, span: 1, drPerOn: false, drPer: 7, drPerSame: true, drPerR: { edh: 7, ar: 7, wa: 7, ef: 7 }, fspan: FSPAN_DEF, qtSubF: QT_ALL_DEF(),
    qtModeF: { xs: 'after', ps: 'after', zc: 'after' }, useRZP: true, stepR: true,
    psEo0: 1, psNiss0: false, psFixMode: 'plus', psFixLen: 8, psFixPlus: 4, psAfter: 7, zcOnR: true, zcEoOn: true, zcShOn: true, zcSh: 1, zcShNiss: false, zcDrMode: 'plus',
    zcDrLen: 6, zcDrPlus: 1, zcDrSep: true, zcDrTrig: true, psLaneN: true, psLaneZ: true, xsOnR: true, xsCoOn: true,
    xsCoMax: 4, xsCoNiss: true, xsFixMode: 'plus', xsFixLen: 7, xsFixPlus: 1, xsFixSep: true, xsSeo: 1,
    xsRzpStep: true, xsRzp: 2, xsRzpS: 1, xsTrg: null, xsFeTrg: null, xsSeoNiss: true, xsRzpNiss: false,
    xsSnOn: false, xsSn: 1, xsSmOn: false, xsSm: 1, xsRzpOn: true, waRzpOn: true,
    rzpDrm: DRM_DEF, waRzpDrm: DRM_DEF, efRzpDrm: DRM_DEF, xsRzpDrm: DRM_DEF,
    xsDrStep: false, xsDrS: { fe1s: 6, fe2s: 3, fe3s: 3 }, rzpS: 1, waRzpS: 1, efRzpS: 1, stepW: true, stepF: true,
    waTrg: [true, true, true], eoFree: true, edh: true, arOn: true, arStep: true, arS: 1, arMax: 6,
    arBefore: true, arDuring: false, wrongAxis: true, subLim: A ? { ...A.SUB_DEF } : subLim,
    efEom: 1, efRzp: 2, efTrg: EF_DEF(), efTT: EFT_DEF(), pairEO: true, pairEOMax: 4,
    on: { fe1s: true, fe2s: true, fe3s: false, pseudo: true, '0c2e': true, '0c4e': true, '0c8e': false },
    lim: { fe1s: 8, fe2s: 6, fe3s: 5, pseudo: 10, '0c2e': 6, '0c4e': 6, '0c8e': 5 },
    psEoSame: true, psEoOwn: { max: 4, niss: true, pair: true, pairMax: 4, n68: N68() },
    zcEoSame: true, zcEoOwn: { max: 4, niss: true, pair: true, pairMax: 4, n68: N68() },
    arEoSame: true, arEoOwn: { max: 4, niss: true, pair: true, pairMax: 4, n68: N68() },
    h_zcRE: RZP_SNAP(), h_zcRS: RZP_SNAP(4), h_psRN: RZP_SNAP(), h_psRZ: RZP_SNAP(4) });   // (EO-0s8d, Shiftable EO: whole RZP up to 4)
  const qtAllOf = v => Object.fromEntries(QT_FAMS.map(f => [f, Object.fromEntries(QT_SUBS.map(n => [n, v]))]));
  const BUILTIN = [
    ['Beginner', 'EDH only',
     () => { const d = defSnap();
       return { ...d, wrongAxis: false, eoFree: false, arOn: false, xsOnR: false, xsCoOn: false,
                psLaneN: false, psLaneZ: false, zcEoOn: false, zcShOn: false,
                on: { ...d.on, pseudo: false }, zcOnR: false,     // (these follow the ways in)
                pairEO: false, stepR: false, rzpMax: 5,
                trg: A && A.trgPick ? A.trgPick(3, ['R U2 F2 R']) : d.trg,
                armSw: true, armMode: 'sub7', armPct: 30, spanOn: true, span: 1 }; }],
    ['Standard', 'Defaults', defSnap],
    ['Advanced', 'EO 5, every trigger, no HTR subset limits',
     () => { const d = defSnap(), all = a => (a || []).map(() => true);
       const r = { ...RZP_SNAP(), niss: true, trg: all(TRG) };
       return { ...d, eoMax: 5, trg: all(TRG), xsTrg: all(TRG), xsFeTrg: A ? A.XS_FE_TRIGGERS.map(() => true) : null,
                waTrg: [true, true, true], efTrg: all(EF), efTT: EFT.map(() => true),
                rzpDuring: true, arDuring: true, xsRzpNiss: true, zcShNiss: true, psNiss0: true,
                h_zcRE: r, h_zcRS: { ...r, max: 4 }, h_psRN: { ...r }, h_psRZ: { ...r, max: 4 },
                subOn: false, brkOn: true, brkT: { h1: true, ax: true, h2: true }, qtSubF: qtAllOf('any'), xsCoMax: 5 }; }]];
  // the same settings, whatever order the keys were saved in
  const stabK = v => v && typeof v === 'object' ? Array.isArray(v) ? v.map(stabK)
    : Object.fromEntries(Object.keys(v).sort().map(k => [k, stabK(v[k])])) : v;
  const sameSnap = (a, b) => JSON.stringify(stabK(a)) === JSON.stringify(stabK(b));
  const snapJ = JSON.stringify(snapNow());
  const loadedRef = useRef(false);
  const [presets,setPresets]=useState(() => { try{ const p = JSON.parse(localStorage.getItem('drfp-presets') || '{}') || {};
    return Object.fromEntries(Object.entries(p).map(([n, v]) => [n, readKept(v).snap])); }catch(e){ return {}; } });
  useEffect(() => {                                     // once: the settings of the last visit
    try{ let v = JSON.parse(localStorage.getItem('drfp-search') || 'null');
      // 4a1,4e's default went from 12 to 11 (2026-12-15): a saved 12 is the old default
      if(v && v.subLim && v.subLim['4a1,4e'] === 12 && !localStorage.getItem('drfp-sub411'))
        v = { ...v, subLim: { ...v.subLim, '4a1,4e': 11 } };
      localStorage.setItem('drfp-sub411', '1');
      // the defaults changed (2026-12-16): a saved value equal to the old default becomes the new
      // one, once (FB-type EO 5 -> 4, slice fix and DR-0cXe's DR shortest +2 -> +1, the triggers)
      const D = typeof window !== 'undefined' && window.__DRCORE;
      if(v && !localStorage.getItem('drfp-def1216') && D && D.trgDefaultOld){
        const oldT = JSON.stringify(D.trgDefaultOld()), isOld = t => Array.isArray(t) && JSON.stringify(t) === oldT;
        v = { ...v };
        if(v.pairEOMax === 5) v.pairEOMax = 4;
        if(v.xsFixPlus === 2) v.xsFixPlus = 1;
        if(v.zcDrPlus === 2) v.zcDrPlus = 1;
        for(const k of ['psEoOwn', 'zcEoOwn', 'arEoOwn']) if(v[k] && v[k].pairMax === 5) v[k] = { ...v[k], pairMax: 4 };
        if(isOld(v.trg)) v.trg = D.trgDefault();
        if(isOld(v.xsTrg)) v.xsTrg = null;
        for(const k of ['h_zcRE', 'h_zcRS', 'h_psRN', 'h_psRZ']) if(v[k] && isOld(v[k].trg)) v[k] = { ...v[k], trg: null };
        localStorage.setItem('drfp-def1216', '1');
      }
      // the RZP limit settings saved by the first versions (2026-12-15/16) come back to the
      // default once: Same for all, and every DRM Same as RZP under Per DRM
      if(v && !localStorage.getItem('drfp-drm1216')){
        v = { ...v };
        for(const k of ['rzpDrm', 'waRzpDrm', 'efRzpDrm', 'xsRzpDrm']) if(k in v) v[k] = DRM_DEF;
        for(const k of ['h_zcRE', 'h_zcRS', 'h_psRN', 'h_psRZ']) if(v[k] && v[k].drm) v[k] = { ...v[k], drm: DRM_DEF };
      }
      localStorage.setItem('drfp-drm1216', '1');
      // the DR limit is 11 by default and 12 at most (2026-12-16; for half a day the default was
      // 12): a saved 12 from that time goes back to 11, once (a saved 13 is cut to 12 on loading)
      if(v && localStorage.getItem('drfp-dr12') && !localStorage.getItem('drfp-dr11') && v.drMax === 12) v = { ...v, drMax: 11 };
      localStorage.setItem('drfp-dr11', '1');
      if(v) loadSnap(readKept(v).snap);
      // from here on everything kept is in this version's form
      if(TAB){ localStorage.setItem('drfp-presets', JSON.stringify(presets));
        localStorage.setItem('drfp-lists', JSON.stringify({ ver: SEARCH_VER, lists: listsOf(TAB) })); } }catch(e){}
    loadedRef.current = true; }, []);
  // ---- undo / redo of the left-hand settings: each change is a step (changes within 0.7 s of
  // each other, a slider being dragged, are one step); loading, undo and redo, and what follows
  // from them by itself within 0.4 s, are not steps
  const histRef = useRef({ back: [], fwd: [], last: null, t: 0, quiet: 0 });
  const [histN, setHistN] = useState([0, 0]);
  const UNDO_MAX = 100;
  useEffect(() => { histRef.current.quiet = Date.now() + 800; }, []);      // the load settles first
  useEffect(() => {
    const h = histRef.current, now = Date.now();
    if(h.last === null || now < h.quiet){ h.last = snapJ; return; }
    if(snapJ === h.last) return;
    if(now - h.t > 700){ h.back.push(h.last); if(h.back.length > UNDO_MAX) h.back.shift(); }
    h.fwd = []; h.t = now; h.last = snapJ;
    setHistN([h.back.length, 0]);
  }, [snapJ]);
  const histGo = dir => { const h = histRef.current, from = dir < 0 ? h.back : h.fwd, to = dir < 0 ? h.fwd : h.back;
    if(!from.length) return;
    const v = from.pop(); to.push(h.last); h.last = v; h.t = 0; h.quiet = Date.now() + 400;
    try{ loadSnap(JSON.parse(v)); }catch(e){}
    setHistN([h.back.length, h.fwd.length]); };
  // Ctrl/Cmd + Z, Ctrl/Cmd + Shift + Z (or Ctrl + Y), outside text boxes
  useEffect(() => {
    const k = e => { if(!(e.ctrlKey || e.metaKey)) return;
      const t = e.target, tag = t && t.tagName;
      if(tag === 'INPUT' && !['range', 'checkbox', 'radio', 'button'].includes(t.type) || tag === 'TEXTAREA' || (t && t.isContentEditable)) return;
      const z = e.key === 'z' || e.key === 'Z', y = e.key === 'y' || e.key === 'Y';
      if(z && !e.shiftKey){ e.preventDefault(); histGo(-1); }
      else if((z && e.shiftKey) || y){ e.preventDefault(); histGo(1); } };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); });
  useEffect(() => { if(!loadedRef.current) return;
    try{ localStorage.setItem('drfp-search', snapJ); }catch(e){} }, [snapJ]);
  const savePresets = p => { setPresets(p); try{ localStorage.setItem('drfp-presets', JSON.stringify(p)); }catch(e){} };
  // ---- the settings in a file: the search settings (with the saved presets) from Presets, the
  // overall ones from Settings.  Importing reads any of them for this version (settings.js) and
  // says what it had to change.
  const [incPre,setIncPre]=useState(true);
  const [fileMsg,setFileMsg]=useState(null);     // [ok, text, details]
  const fileRef = useRef(null);
  const fileOut = w => {
    const o = makeFile(w === 'search' ? { search: snapNow(), ...(incPre && Object.keys(presets).length ? { presets } : {}) }
                                      : { settings: Object.fromEntries(Object.keys(PREF_DEF).map(k => [k, pref[k]])) }, TAB, APP_VER, new Date().toISOString());
    const d = new Date(), pad = n => String(n).padStart(2, '0');
    const name = 'dr-finder-plus-' + w + '-' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '.json';
    const url = URL.createObjectURL(new Blob([JSON.stringify(o)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    setFileMsg([true, 'Exported ' + name]);
  };
  const fileTake = (w, text) => {
    const o = openFile(text);
    if(!o){ setFileMsg([false, 'Not a DR finder Plus settings file. Nothing was changed.']); return; }
    // the part this dialog is about; a file with only the other one gives that
    const hasS = !!(o.search || o.presets), S = hasS && (w === 'search' || !o.settings), P = !!o.settings && !S;
    const got = [], more = [], ch = [], un = [], gone = [], add = r => { ch.push(...r.changed); un.push(...r.unknown); gone.push(...r.gone); return r.snap; };
    const cut = (a, n = 6) => a.slice(0, n).join(', ') + (a.length > n ? ' and ' + (a.length - n) + ' more' : '');
    if(P){ const n = add(readP(o.settings)); setPrefRaw(n); got.push('Settings');
      try{ localStorage.setItem('drfp-settings', JSON.stringify(n)); }catch(e){} }
    if(S && o.search){ const a = readS(o.search, o.lists, o.ver, true), b = readS(o.search, o.lists, o.ver, false);
      if(!pref.limPlus && !sameSnap(a.snap, b.snap)){ setPref({ limPlus: true }); more.push('"+1 on every step limit" is now on: the file goes past the usual limits.'); }
      loadSnap(add(a)); got.push('search settings'); }
    if(S && o.presets){ const q = Object.fromEntries(Object.entries(o.presets).filter(([, v]) => v && typeof v === 'object').map(([n, v]) => [n, add(readS(v, o.lists, o.ver, true))]));
      const { presets: all, added } = addPresets(presets, q, sameSnap);
      savePresets(all); if(added || !o.search) got.push(added ? added + ' preset' + (added === 1 ? '' : 's') : 'no new presets'); }
    const u = a => [...new Set(a)];
    if(ch.length) more.push('Changed to fit this version: ' + cut(u(ch)) + '.');
    if(gone.length) more.push('Triggers not in this version: ' + cut(u(gone)) + '.');
    if(un.length) more.push(u(un).length + (u(un).length === 1 ? ' setting' : ' settings') + ' not in this version, left out.');
    setFileMsg(got.length ? [true, 'Imported ' + got.join(' and ') + '.', more] : [false, 'The file is empty. Nothing was changed.']);
  };
  const fileIn = (w, f) => { if(!f) return;
    const rd = new FileReader();
    rd.onload = () => { try{ fileTake(w, rd.result); }catch(e){ setFileMsg([false, 'The file could not be read.']); } };
    rd.onerror = () => setFileMsg([false, 'The file could not be read.']);
    rd.readAsText(f);
  };
  const fileSec = w => (
    <PSec title="Export / Import">
      <div className="prow file-bt">
        <button type="button" className="ghost" onClick={()=>fileOut(w)}>Export</button>
        <button type="button" className="ghost" onClick={()=>{ setFileMsg(null); fileRef.current && fileRef.current.click(); }}>Import</button>
        <input ref={fileRef} type="file" accept=".json,application/json" hidden aria-label="Settings file"
               onChange={e=>{ fileIn(w, e.target.files && e.target.files[0]); e.target.value = ''; }}/>
      </div>
      {w === 'search' && Object.keys(presets).length > 0 && <Check on={incPre} onChange={setIncPre}>Export saved presets too</Check>}
      <div role="status">{fileMsg && <div className={'file-msg' + (fileMsg[0] ? '' : ' bad')}>{fileMsg[1]}
        {(fileMsg[2] || []).map(t => <p key={t}>{t}</p>)}</div>}</div>
    </PSec>);
  const [openPre,setOpenPre]=useState(false), [preName,setPreName]=useState('');
  const cl = (v, m) => Math.max(0, Math.min(m, v));
  // where the RZP ends at the latest, counted on the whole solution
  const rzpEnd = useRZP ? (stepR ? eoMax + rzpS : rzpMax) : eoMax;
  const toStepR = on => {
    if(on === stepR) return;
    if(on) setRzpS(cl(rzpMax - eoMax, 2 + P1)); else setRzpMax(Math.min(7 + P1, eoMax + rzpS));
    setRzpDrm(o => drmConv(o, on ? v => cl(v - eoMax, 2 + P1) : v => Math.min(7 + P1, eoMax + v)));
    setStepR(on);
  };
  const toStepW = on => { if(on === stepW) return;
    if(on) setWaRzpS(cl(waRzp - waEo, 2 + P1)); else setWaRzp(Math.min(4 + P1, waEo + waRzpS));
    setWaRzpDrm(o => drmConv(o, on ? v => cl(v - waEo, 2 + P1) : v => Math.min(4 + P1, waEo + v)));
    setStepW(on); };
  const toStepAr = on => { if(on === arStep) return;
    if(on) setArS(cl(arMax - arE.max, 3 + P1)); else setArMax(Math.min(7 + P1, arE.max + arS));
    setArStep(on); };
  const toStepF = on => { if(on === stepF) return;
    if(on) setEfRzpS(cl(efRzp - efEom, 2 + P1)); else setEfRzpRaw(Math.min(4 + P1, efEom + efRzpS));
    setEfRzpDrm(o => drmConv(o, on ? v => cl(v - efEom, 2 + P1) : v => Math.min(4 + P1, efEom + v)));
    setStepF(on); };
  const toStepD = on => {
    if(on === stepD) return;
    if(on) setDrS(cl(drMax - rzpEnd, 10));
    else setDrMax(Math.min(14, rzpEnd + drS));
    setStepD(on);
  };
  const setEO  = v => { setEoMax(v);
                        if(!stepR && rzpMax < v) setRzpMax(v);
                        if(!stepD && drMax < v) setDrMax(v); };
  const setRZP = v => { setRzpMax(v); if(eoMax > v) setEoMax(v); if(!stepD && drMax < v) setDrMax(v); };
  const setDR  = v => { setDrMax(v);
                        if(!stepR && rzpMax > v){ setRzpMax(v); if(eoMax > v) setEoMax(v); }
                        else if(eoMax > v) setEoMax(v); };
  const setWaEOv  = v => { setWaEo(v);  if(!stepW && waRzp < v) setWaRzp(v); };
  const setWaRZPv = v => { setWaRzp(v); if(waEo > v) setWaEo(v); };

  // The deepest DR the enabled routes can use.  With the DR counted per step it is where
  // the RZP can end at the latest plus the DR step, over the routes that are on (capped
  // at 14, the deepest exhaustive search offered).
  const drDepth = !stepD ? drMax : Math.min(14, Math.max(
    edh ? rzpEnd + drS : 0,
    wrongAxis ? (!waRzpOn ? waEo : stepW ? waEo + waRzpS : waRzp) + drS : 0,
    eoFree ? (stepF ? efEom + efRzpS : efRzp) + drS : 0, 1));
  const xsTrgE = xsTrg || TRG_DEF(), xsFeE = xsFeTrg || (A ? A.XS_FE_TRIGGERS.map(() => true) : []);
  const xsDrPer = xsDrStep && xsOnR;
  const xsSet = { on: xsOnR, rzpOn: xsRzpOn, seo: xsSeo, rzpStep: xsRzpStep, rzp: xsRzp, rzpS: xsRzpS, trg: xsTrgE, feTrg: xsFeE,
                  rzpDrm: drmMap(xsRzpDrm),
                  seoNiss: xsSeoNiss, rzpNiss: xsRzpNiss,
                  seoNissLim: xsSeoNiss && xsSnOn ? xsSn : null, seoMisLim: xsSmOn ? xsSm : null, drStep: xsDrPer, drS: xsDrPer ? xsDrS : null,
                  co: { on: xsCoOn, max: xsCoMax, niss: xsCoNiss } };
  const coOf = x => { const r = coRead(x.nm, x.im, xsSet.co); return r && !(A && A.viaDR(x, resScr)) ? r : null; };
  // the latest the RZP-Xs can end, and the DR-Xs limits as searched (per step: that plus
  // the step, up to the family's cap)
  const xsRzEnd = !xsRzpOn ? xsSeo : xsRzpStep ? xsSeo + xsRzpS : xsRzp;
  const limE = xsDrPer ? { ...lim, ...Object.fromEntries(['fe1s','fe2s','fe3s']
                   .map(g => [g, Math.min(CAP[g], xsRzEnd + xsDrS[g])])) } : lim;
  const toXsDrStep = v => { if(v === xsDrStep) return;
    if(v) setXsDrS(Object.fromEntries(['fe1s','fe2s','fe3s'].map(g => [g, Math.max(0, Math.min(9, lim[g] - xsRzEnd))])));
    else setLim(o => ({ ...o, ...Object.fromEntries(['fe1s','fe2s','fe3s'].map(g => [g, Math.min(CAP[g], xsRzEnd + xsDrS[g])])) }));
    setXsDrStep(v); };
  const xsKey = JSON.stringify(xsSet);
  // per-step and whole-solution RZP-Xs limits follow each other like the DR tab's
  const toXsStep = on => { if(on === xsRzpStep) return;
    if(on) setXsRzpS(Math.max(0, Math.min(2 + P1, xsRzp - xsSeo))); else setXsRzp(Math.min(4 + P1, xsSeo + xsRzpS));
    setXsRzpDrm(o => drmConv(o, on ? v => Math.max(0, Math.min(2 + P1, v - xsSeo)) : v => Math.min(4 + P1, xsSeo + v)));
    setXsRzpStep(on); };
  const zcSet = { eoN: zcE.max, nissN: zcE.niss, n68N: zcE.n68, pair: zcE.pair ? Math.min(5, zcE.pairMax) : 0,
                  eoOn: zcEoOn, shOn: zcShOn, shN: zcSh, shNiss: zcShNiss,
                  ...zcRE.plain(),
                  lanes: { eo: zcRE.plain(), sh: zcRS.plain() }, span: spanOfF('zc'), brk: brkE };
  const zcKey = JSON.stringify(zcSet);
  const psSet = { eoN: psE.max, eo0: psEo0, nissN: psE.niss, n68N: psE.n68, niss0: psNiss0, pairEO: psE.pair, pairEOMax: psE.pairMax,
                  ...psRN.plain(), trg: psRN.plain().trg, qt: qtPs,
                  lanes: { n: { on: psLaneN, ...psRN.plain() }, z: { on: psLaneZ, ...psRZ.plain() } }, span: spanOfF('ps'),
                  psFix, psAfter, brk: brkE };
  // Search runs everything that is switched on, whichever settings tab is open: the DR
  // routes (one DR search covers EDH, wrong-axis and EO-free), DR-Xs, pseudo DR and
  // DR-0cXe.  Each result is shown as soon as it is in.
  // What the DR search covered: the depth, the HTR subset limits, NISS, and the stages
  // the deeper pass (subset limits past the depth) starts from.  A later setting that
  // needs more than this asks for a new search.
  const drNiss = nissEO || rzpBefore || rzpDuring;
  // the number of EOs (or the first steps of a way in) the scramble in the box has within
  // the given limits, shown next to 'before step by EO count' (memoised in the engine)
  const cntOf = o => { if(!A || !A.eoCount || !scr.trim()) return null;
    try{ return A.eoCount(scr, o); }catch(e){ return null; } };
  // (the EO-free EOM is a start too, so EO-free solutions past the depth are found)
  // the RZP limits by DRM, as the DR readings take them (null: the stage's limit for all)
  const drmLims = { rzpDrm: drmMap(rzpDrm), waRzpDrm: drmMap(waRzpDrm), efRzpDrm: drmMap(efRzpDrm) };
  const drLims = { eo: eoMax, waEo: wrongAxis ? waEo : -1, efEom: eoFree ? efEom : -1,
                   efRz: eoFree ? (stepF ? efEom + drmTop(efRzpDrm, efRzpS) : drmTop(efRzpDrm, efRzp)) : -1,
                   rzpOn: edh && useRZP, rzp: stepR ? rzpMax : drmTop(rzpDrm, rzpMax), rzpS: stepR ? drmTop(rzpDrm, rzpS) : null,
                   waRzp: wrongAxis && waRzpOn ? (stepW ? waRzp : drmTop(waRzpDrm, waRzp)) : null,
                   waRzpS: stepW && waRzpOn ? drmTop(waRzpDrm, waRzpS) : null };
  const drCover = { d: drDepth, sub: subLimE, niss: drNiss, lims: drLims };
  const drStale = (() => {
    const c = raw && raw.cover; if(!c) return false;
    const ceil = L => L ? Math.max(...Object.values(L)) : 0;
    if(drDepth > c.d || (drNiss && !c.niss)) return true;
    // the deeper pass ran up to the old subset limits
    const deepNow = subLimE ? Math.max(drDepth, ceil(subLimE)) : drDepth;
    if(subLimE) for(const [n, v] of Object.entries(subLimE)) if(v > c.d && v > ((c.sub || {})[n] ?? c.d)) return true;
    if(deepNow > c.d && (drLims.eo > c.lims.eo || drLims.waEo > c.lims.waEo)) return true;
    return false;
  })();
  // a family searched less deep than its limit now asks for
  const deeper = g => !!res && on[g] && res['__d_' + g] != null && limE[g] > res['__d_' + g];
  const stopRef = useRef(false);
  // the time left, from the time so far and the share done (the bar's weights are rough,
  // so this is an estimate); shown once there is enough to go on
  const t0Ref = useRef(0), etaRef = useRef(null);
  const etaText = () => {
    const E = etaRef.current, el = (Date.now() - t0Ref.current) / 1000;
    if(!E || !t0Ref.current || el < 1.5) return '';
    // the job running now: its expected time less what it has used (or, once it is
    // past that, what its share done says), then the jobs still to come
    const j = E.jobs[E.i], est = E.estOf(j), used = (Date.now() - E.t) / 1000;
    // a job running past its usual time: go by its share done, and if it reports none,
    // say so rather than guess
    let cur = est - used;
    if(E.f > 0.05) cur = Math.max(cur, used * (1 - E.f) / E.f);
    if(cur <= 0) return '';
    // the time left is no longer shown (asked to remove it); the estimate is kept for later
    return '';
  };
  // a random-state scramble in the WCA FMC form, put in the scramble box
  const [rndBusy,setRndBusy]=useState(false);
  // Past scrambles: every scramble searched, newest first (the same scramble moves back to the top).
  const HIST_KEY = 'drfp-scrhist', HIST_MAX = 300;
  const [hist,setHist]=useState(() => { try{ const v = JSON.parse(localStorage.getItem(HIST_KEY) || '[]');
    return Array.isArray(v) ? v.filter(x => x && typeof x.s === 'string') : []; }catch(e){ return []; } });
  const [openHist,setOpenHist]=useState(false);
  const histSet = f => setHist(h => { const n = f(h); try{ localStorage.setItem(HIST_KEY, JSON.stringify(n)); }catch(e){} return n; });
  const histAdd = t => { const k = t.trim().replace(/\s+/g, ' '); if(!k) return;
    histSet(h => [{ s: k, t: Date.now() }, ...h.filter(x => x.s !== k)].slice(0, HIST_MAX)); };
  const histTime = t => { const d = new Date(t), z = n => String(n).padStart(2, '0'), now = new Date();
    return (d.getFullYear() !== now.getFullYear() ? d.getFullYear() + '-' : '') +
      z(d.getMonth() + 1) + '-' + z(d.getDate()) + ' ' + z(d.getHours()) + ':' + z(d.getMinutes()); };
  const randomScr = () => {
    if(__scrQ.length){ setScr(__scrQ.shift()); scrQSave(); scrFill(); return; }
    setRndBusy(true);
    const wait = () => (scrFill() || Promise.resolve()).then(() => {
      if(__scrQ.length){ setScr(__scrQ.shift()); scrQSave(); scrFill(); } });
    wait().catch(() => scrMake().then(t => t && setScr(t))).catch(() => {}).finally(() => setRndBusy(false));
  };
  const stop = () => { stopRef.current = true; stopEngine(); };
  // Each search has a number; results reach the page only from the latest one, so a search
  // still running when the scramble changes cannot put its results back (see below)
  const genRef = useRef(0);
  // only: { dr, xs, ps, zc } - search again just those parts, for the scramble of the
  // results now shown, keeping the rest (the settings changed after the search)
  // only: the parts to search again (after the dialog); only.fin: finish again only, with
  // no search (a reading or finishing setting changed - done on its own, see below)
  const go = async (only = null) => {
    const fin = only && only.fin;
    setErr(''); if(!fin){ setOpenOpt({}); setOpenPlus({}); setShow({}); }
    if(!A){ setErr('engine not loaded'); return; }
    const part = !!only;
    const scr0 = part ? resScr : scr;
    if(!scr0.trim()){ setErr('Enter a scramble.'); return; }
    // a move it cannot read would give another scramble: say which, and do not search
    { const bad = A.badTokens(scr0); if(bad.length){ setErr('Cannot read: ' + bad.join(' ')); return; } }
    if(!part) histAdd(scr0);
    const useNiss = drNiss;
    const gen = ++genRef.current, live = () => genRef.current === gen;
    if(part){ if(only.dr) setRaw(null); }
    else { setRes(null); setRaw(null); setResScr(scr); }
    const out = part ? { ...(res || {}) } : {};
    // Work already done is carried over to the rows a new search finds again (the same moves
    // on the same axis): the readings and finishes of the DR rows (kept per qt setting), and
    // the DR-Xs / DR-0cXe finishes while their finishing settings are unchanged.
    const rk = x => x.axis + '|' + x.nm.join(' ') + '|' + x.im.join(' ');
    const carry = (oldL, newL, keys) => {
      if(!oldL) return;
      const m = new Map(); for(const x of oldL) m.set(rk(x), x);
      for(const x of newL){ const o = m.get(rk(x)); if(!o) continue;
        for(const k of keys) if(o[k] !== undefined) x[k] = o[k]; }
    };
    const xsKeep = part && res && res.__xsQt === JSON.stringify([qtXs, xsFx, brkE]);
    // What each DR-Xs row knows of its finish goes along when it still holds: the finish of
    // these very finishing settings (kept per setting on the row, __ffBy, so going back to
    // a setting costs nothing), the last one's when the setting is the same, or one from
    // wider settings (a narrower slice fix or qt limit now), which the worker checks.  Only
    // a finish from other, not wider, settings is dropped.
    const xsFK = JSON.stringify([qtXs, xsFx, brkE]);
    const xsNar = new Map();
    const xsWider = k => { if(!xsNar.has(k)){ let v = false;
        try{ const [q, f, b] = JSON.parse(k);
             v = JSON.stringify(b ?? null) === JSON.stringify(brkE) && fxNarrower(f, xsFx) && qtNarrower(q, qtXs); }catch(e){}
        xsNar.set(k, v); } return xsNar.get(k); };
    const xsRow = ({ __ffBy, __fp, ...x }) => {
      const c = __ffBy && __ffBy[xsFK];
      if(c) return { ...x, __ff: c.ff, __ffCap: c.cap, __ffK: xsFK };
      if(x.__ff === undefined && x.__ffCap === undefined) return x;
      const k = x.__ffK !== undefined ? x.__ffK : res && res.__xsQt;    // (rows from before the tag)
      if(k === xsFK || (k && xsWider(k))) return { ...x, __ffK: k };
      const { __ff, __ffCap, __ffK, ...y } = x; return y;
    };
    const zcKeep = part && res && res.__zcK === JSON.stringify([zcSet, zcFx, qtZc]);
    // a DR-0cXe row's finishes are kept per setting too (__zfBy): going back to a setting
    // takes them as they were
    const zcFK = JSON.stringify([zcSet, zcFx, qtZc]);
    const zcRow = ({ __zfBy, ...x }) => {
      if(__zfBy && __zfBy[zcFK] !== undefined) return { ...x, __zf: __zfBy[zcFK] };
      if(zcKeep) return x;
      const { __zf, __zp, ...y } = x; return y;
    };
    // like DR: a family is searched only when one of its ways in (its EO-like steps) is on
    const XS = fin ? (fin.xs ? ['fe1s','fe2s','fe3s'].filter(g => out[g]) : [])
      : ['fe1s','fe2s','fe3s'].filter(g => on[g] && (xsOnR || xsCoOn) && (!part || out[g] || only.xs));
    const ZC = fin ? (fin.zc ? ['0c2e','0c4e','0c8e'].filter(g => out[g]) : [])
      : ['0c2e','0c4e','0c8e'].filter(g => on[g] && zcOnR && famOn.zc && (!part || out[g] || only.zc));
    const doDR = !fin && (edh || wrongAxis || eoFree || arOn) && (!part || only.dr);
    // the jobs in order, each with a rough weight (its share of the time) for the bar
    const jobs = [];
    if(fin){
      if(XS.length) jobs.push({ k:'feFin', w:4 });
      if(fin.ps && out.pseudo){
        // a setting met before (since this pseudo DR search) takes its route as it was
        const hit = out.pseudo.routeBy && out.pseudo.routeBy[JSON.stringify(psSet)];
        if(hit){ out.pseudo = { ...out.pseudo, route: hit }; if(live()) setRes({ ...out }); }
        else jobs.push({ k:'psRoute', w:1 });
      }
      if(ZC.length) jobs.push({ k:'zcFin', w:2 });
      if(!jobs.length) return;
    } else {
    if(doDR) for(const ax of [0, 1, 2]) jobs.push({ k:'DR', ax, w:3 });
    for(const g of XS) if(!part || deeper(g) || !out[g]) jobs.push({ k:'fam', g, w:.5 });
    if(XS.length && (!part || only.xs)) jobs.push({ k:'feFin', w:4 });
    if(on.pseudo && (!part || only.ps)) jobs.push({ k:'fam', g:'pseudo', w:3 });
    for(const g of ZC) if(!part || deeper(g) || !out[g]) jobs.push({ k:'fam', g, w:.5 });
    if(ZC.length && zcOnR && (!part || only.zc)) jobs.push({ k:'zcFin', w:2 });
    }
    if(!jobs.length){ setErr('Nothing is switched on.'); return; }
    const W = jobs.reduce((t, j) => t + j.w, 0);
    t0Ref.current = Date.now();
    let doneW = 0;
    const fail = e => { if(String(e && e.message) !== STOPPED) setErr(String(e.message||e));
                        setBusy(''); setPct(0); };
    // the DR rows stay in the worker; the page holds a pack of them (see drJoin)
    const packs = [null, null, null], sid = String(Date.now()) + Math.random();
    const giveRaw = () => { const axes = [0, 1, 2].filter(x => packs[x]);
      const r = { sid, axes, at: [0, 1, 2].map(drAt), pack: drJoin(packs), scramble: scr0, cover: drCover }; r.n = r.pack.n; setRaw(r); return r; };
    let reading = null;
    stopRef.current = false;
    // the time left: each job's time from the last searches (kept in the browser), or
    // from the bar's rough weights before there is one
    const jk = j => j.k + (j.g || '') + (j.ax != null ? j.ax : '');
    let jobT = {}; try{ jobT = JSON.parse(localStorage.getItem('drfp-jobt') || '{}') || {}; }catch(e){}
    const estOf = j => jobT[jk(j)] != null ? jobT[jk(j)] : j.w * 2;
    etaRef.current = { jobs, i: 0, f: 0, t: Date.now(), estOf };
    // DR comes first: its three axes run before anything else starts, so the DR results are
    // out as soon as they can be (the other lanes would otherwise share the device with it).
    // After that the jobs run lane by lane (see laneOf): the lanes side by side, each one's
    // jobs in order (a family's finishing after its search); the bar adds up every job's share
    const kindOf = j => j.k === 'DR' ? 'dr' : (j.k === 'feFin' || XS.includes(j.g)) ? 'xs'
                      : (j.k === 'zcFin' || ZC.includes(j.g)) ? 'zc' : 'ps';
    const fr = jobs.map(() => 0);
    const bar = () => setPct(Math.min(100, jobs.reduce((t, j, i) => t + j.w * fr[i], 0) * 100 / W));
    const laneJobs = new Map(), drList = [];
    jobs.forEach((j, ji) => { if(j.k === 'DR'){ drList.push([ji, j]); return; }
      const l = laneOf(kindOf(j)); if(!laneJobs.has(l)) laneJobs.set(l, []); laneJobs.get(l).push([ji, j]); });
    let failed = false;
    const laneEnd = new Map();             // when each worker is done with its own jobs
    const runLane = async ([L, list]) => {
      const call = (op, a, onP, onF) => callEngine(op, a, onP, onF, L);
      for(const [ji, j] of list){
        if(stopRef.current || failed) return;
        const tj = Date.now();
        const inJob = f => { fr[ji] = f; bar(); };
        inJob(0);
        try{
          if(j.k === 'DR'){
            setBusy('searching DR — ' + AX[j.ax] + ' axis');
            await new Promise(r => setTimeout(r, 20));
            packs[j.ax] = await call('DR', { scr: scr0, sid, opt:{ goals:['DR'], max:{DR:drDepth},
                                    niss:useNiss, axes:[j.ax], subLim:subLimE,
                                    lims:drLims, trg: eoFree ? efTrg : null } }, null, inJob);
          } else if(j.k === 'fam'){
            setBusy('searching ' + LABEL[j.g]);
            await new Promise(r => setTimeout(r, 20));
            out[j.g] = await call('family', { scr: scr0, g:j.g, label:LABEL[j.g],
                                       opt:{ goals:[j.g], max:{[j.g]:limE[j.g]}, niss:true },
                                       ps:psSet, feMax: 0 },
                                     l => { setBusy(l); }, inJob);
            out['__d_' + j.g] = limE[j.g];                    // how deep this family was searched
            // the pseudo DR route of this search, kept by its setting (a new search starts over)
            if(j.g === 'pseudo' && out.pseudo && out.pseudo.route && out.pseudo.route.key)
              out.pseudo = { ...out.pseudo, routeBy: { [out.pseudo.route.key]: out.pseudo.route } };
            if(part && res && res[j.g]){
              if(XS.includes(j.g)) carry(res[j.g].list, out[j.g].list, ['__ff', '__ffCap', '__ffK', '__ffBy']);
              if(ZC.includes(j.g)) carry(res[j.g].list, out[j.g].list, ['__zf', '__zp', '__zfBy']);
            }
            if(live()) setRes({...out});
          } else if(j.k === 'psRoute'){
            setBusy('finishing pseudo DR');
            const route = await call('psRoute', { scr: scr0, list: out.pseudo.list, ps: psSet },
                                     l => { setBusy(l); }, inJob);
            out.pseudo = { ...out.pseudo, route,
                           routeBy: { ...(out.pseudo.routeBy || {}), ...(route && route.key ? { [route.key]: route } : {}) } };
            if(live()) setRes({...out});
          } else if(j.k === 'zcFin'){
            setBusy('finishing DR-0cXe');
            const fin = await call('zcFin', { scr: scr0, max: Infinity, set: zcSet, fx: zcFx, qt: qtZc,
                                       lim: Object.fromEntries(ZC.map(g => [g, lim[g]])),
                                       // a finish kept from the last time would be reused as it is
                                       lists: Object.fromEntries(ZC.map(g => [g, out[g].list.map(zcRow)])) },
                                     l => { setBusy(l); }, inJob);
            for(const g of ZC){ const old = out[g].list;
              out[g] = { ...out[g], list: fin[g].map((x, i) => x.__zf === undefined ? x
                : { ...x, __zfBy: { ...((old[i] && old[i].__zfBy) || {}), [zcFK]: x.__zf } }) }; }
            out.__zcK = JSON.stringify([zcSet, zcFx, qtZc]);
            if(live()) setRes({...out});
          } else {
            // slice fix and finish for the shortest FE_FIN_MAX rows of each DR-Xs family
            setBusy('finishing DR-Xs');
            const job = { scr: scr0, max: FE_FIN_MAX, xs: xsSet, qt: qtXs, fx: xsFx, key: xsFK, brk: brkE,
                                       lists: Object.fromEntries(XS.map(g => [g, out[g].list.map(xsRow)])) };
            // with three workers or more, the ones that are free share the rows
            const fin = __Wn >= 3 ? await feSplit(job, Array.from({ length: __Wn }, (_, l) => l === L ? null : laneEnd.get(l)), l => { setBusy(l); }, inJob)
                                  : await call('feFin', job, l => { setBusy(l); }, inJob);
            // the rows come back in order; each keeps what it knows under these settings
            for(const g of XS){ const old = out[g].list;
              out[g] = { ...out[g], list: fin[g].map((x, i) => (x.__ff === undefined && x.__ffCap === undefined) ? x
                : { ...x, __ffBy: { ...((old[i] && old[i].__ffBy) || {}), [xsFK]: { ff: x.__ff, cap: x.__ffCap } } }) }; }
            out.__xsQt = JSON.stringify([qtXs, xsFx, brkE]);
            out.__xsK = JSON.stringify([xsSet, qtXs, xsFx]);
            out.__xsCo = JSON.stringify({ ...xsSet.co, all: !xsSet.on && !xsSet.co.on });
            if(live()) setRes({...out});
          }
        }catch(e){ if(!failed){ failed = true; fail(e); } return; }
        fr[ji] = 1; bar();
        { const sec = (Date.now() - tj) / 1000, k = jk(j);
          jobT[k] = jobT[k] != null ? 0.5 * jobT[k] + 0.5 * sec : sec;
          try{ localStorage.setItem('drfp-jobt', JSON.stringify(jobT)); }catch(e){} }
      }
    };
    if(drList.length){
      // (side by side when each axis has a worker of its own)
      if(__Wn >= 3) await Promise.all(drList.map(e => runLane([drAt(e[1].ax), [e]])));
      else await runLane([laneOf('dr'), drList]);
      // the breakdown is read again from the rows whenever a stage setting changes, so tweaking
      // limits never costs another search.  The first reading is asked for at once, before the
      // other families' jobs
      if(!stopRef.current && !failed && live() && packs.some(Boolean)){
        const r = giveRaw(); reading = Promise.all([askRead(r, 'main', verbL), arOn ? askRead(r, 'ar', verbArL) : null]); }
    }
    if(!stopRef.current && !failed) { const all = [...laneJobs.entries()], go1 = new Map(); let start; const begun = new Promise(r => { start = r; });
      for(const e of all) laneEnd.set(e[0], begun.then(() => go1.get(e[0])));
      for(const e of all) go1.set(e[0], runLane(e));
      start(); await Promise.all([...go1.values()]); }
    if(stopRef.current){
      // stopped between the DR axes: what was found so far is still shown
      if(live() && packs.some(Boolean) && !reading) giveRaw();
      setBusy(''); setPct(0); return; }
    if(failed) return;
    if(reading) await reading;
    setPct(100);
    setBusy(''); setPct(0);
  };

  // ---- list rendering, shared by the four family tabs ----
  const SIDE_LABEL = { n:'normal', i:'inverse', niss:'NISS' };
  const FE_FIN_MAX = Infinity;     // every DR-Xs row is finished (rows that cannot reach the best + 1 are skipped exactly)
  // the Slice EO -> RZP-Xs reading of a DR-Xs row, for the current settings (kept)
  const xrOf = useMemo(() => { const m = new Map(); return x => { let r = m.get(x);
      if(r === undefined){ r = null; try{ r = A.xsRead(x, resScr, xsSet); }catch(e){} m.set(x, r); } return r; }; }, [res, A, resScr, xsKey]);
  const isXsG = g => g === 'fe1s' || g === 'fe2s' || g === 'fe3s';
  // a DR-Xs or pseudo DR row's colour and face, as the solver sees them (traded on the
  // inverse: a row played on the inverse, or mostly so); null for the other families
  const cfOf = x => {
    if(!isXsG(x.goal) && x.goal !== 'pseudo') return null;
    let c = x.goal === 'pseudo' ? x.axis : (x.coColor != null ? x.coColor : x.axis);
    let fa = x.goal === 'pseudo' ? x.layer : x.coFace;
    if(fa == null) return null;
    if(x.side === 'i' || (x.side === 'niss' && x.im.length > x.nm.length)) [c, fa] = [fa, c];
    return [c, fa];
  };
  // plain: every row within the limits (the All results list), not only the readable ones
  const listOf = (goals, plain, anyLen) => {
    const lenf = lenfOf[goals.join()] ?? 'all';
    if(!res) return [];
    let all = [];
    for(const g of goals){
      if(!on[g]) continue;                               // family switched off
      const src2 = res[g];
      if(!src2) continue;
      // a stored search may be deeper than the slider now reads, so filter on display.
      const cap = limE[g];
      all = all.concat(src2.list
        .filter(x => x.len <= cap)
        .map(x => ({ ...x, goal: g, __o: x })));
    }
    if(side !== 'all') all = all.filter(x=>x.side===side);
    const cfF = goals.some(g => isXsG(g) || g === 'pseudo');
    if(!cfF && axf !== 'all')  all = all.filter(x=>AX[x.coFace!=null?x.coFace:x.axis]===axf);
    if(cfF && colf !== 'all')  all = all.filter(x=>{ const cf = cfOf(x); return cf && AX[cf[0]] === colf; });
    if(cfF && facef !== 'all') all = all.filter(x=>{ const cf = cfOf(x); return cf && AX[cf[1]] === facef; });
    if(plain && !anyLen && lenf !== 'all') all = all.filter(x=>x.len===lenf);
    const subf = subfOf[goals.join()] ?? 'all';
    if(plain && !anyLen && subf !== 'all') all = all.filter(x=>x.subset===subf);
    const edgef = subf === 'all' ? 'all' : edgefOf[goals.join()] ?? 'all';
    if(plain && !anyLen && edgef !== 'all') all = all.filter(x=>x.htrE===edgef);
    // HTR subset order: the subset tables' order (by lower-bound qt), then fewer bad edges
    const subKey = x => { const i = SUB_ORD.indexOf(x.subset); return (i < 0 ? 99 : i) * 20 + (x.htrE || 0); };
    const key = { len:x=>x.len, axis:x=>x.coFace!=null?x.coFace:x.axis,
                  side:x=>({n:0,i:1,niss:2})[x.side], sub:subKey }[sort];
    return all.sort((a,b)=>key(a)-key(b) || a.len-b.len);
  };
  // The DR rows for All results: the numbers of the rows that pass the filters, in order, and
  // what the filter buttons offer.  Worked out on the pack (no row object is made but for the
  // rows shown), again only when a filter or the rows change.
  const drList = useRef({});
  const drRows = (runs, mask, need) => {
    if(!raw || !A) return { rows: [], lens: [], subs: [], edgesOf: {} };
    const f = 'DR', lenf = lenfOf[f] ?? 'all', subf = subfOf[f] ?? 'all', edgef = subf === 'all' ? 'all' : edgefOf[f] ?? 'all';
    const key = JSON.stringify([raw.sid, raw.n, side, axf, lenf, subf, edgef, sort, runs, need, subOn ? subLim : drDepth]);
    const c = drList.current; if(c.key === key && c.mask === mask) return c.out;
    const p = raw.pack, SUBS = A.SUBSETS, len = i => p.off[i + 1] - p.off[i], MN = Object.fromEntries('UDRLFB'.split('').flatMap((c, k) => [[c, 3 * k], [c + '2', 3 * k + 1], [c + "'", 3 * k + 2]]));
    // each row's bound is its own HTR subset limit, which may run past the slider
    const capM = new Map(), capOfRow = i => { if(!subOn) return drDepth; const k = p.sub[i] * 32 + p.e[i]; let v = capM.get(k);
      if(v === undefined) capM.set(k, v = A.subLimit(subLim, SUBS[p.sub[i]], p.e[i])); return v; };
    const has = (a, b, mv) => { for(let i = a; i + mv.length <= b; i++){ let j = 0; while(j < mv.length && p.mv[i + j] === mv[j]) j++; if(j === mv.length) return true; } return false; };
    const R = runs.map(r => ({ inv: r.inv, mv: r.mv.map(m => MN[m]) })), anyInv = R.some(r => r.inv);
    const moves = i => { const a = p.off[i], m = a + p.nl[i], b = p.off[i + 1];
      return R.every(r => anyInv ? (r.inv ? has(m, b, r.mv) : has(a, m, r.mv)) : has(a, m, r.mv) || has(m, b, r.mv)); };
    const lens = new Set(), subs = new Set(), edgesOf = {}, sk = subf === 'all' ? null : SUBS.indexOf(subf), rows = [];
    for(let i = 0; i < p.n; i++){
      const l = len(i); if(l > capOfRow(i)) continue;
      if(side !== 'all'){ const nl = p.nl[i], sd = nl && nl < l ? 'niss' : nl < l ? 'i' : 'n'; if(sd !== side) continue; }
      if(axf !== 'all' && AX[p.fc[i] >= 0 ? p.fc[i] : p.ax[i]] !== axf) continue;
      lens.add(l); if(p.sub[i] >= 0){ subs.add(p.sub[i]); if(p.e[i] >= 0) (edgesOf[SUBS[p.sub[i]]] = edgesOf[SUBS[p.sub[i]]] || new Set()).add(p.e[i]); }
      if(lenf !== 'all' && l !== lenf) continue;
      if(sk != null && p.sub[i] !== sk) continue;
      if(edgef !== 'all' && p.e[i] !== edgef) continue;
      if(R.length && !moves(i)) continue;
      if(need && !(mask && (need === 'any' ? mask[i] : mask[i] & need))) continue;
      rows.push(i);
    }
    // the rows are in order of moves already; the other orders keep it within a group
    const ord = SUBS.map(n => { const i = SUB_ORD.indexOf(n); return (i < 0 ? 99 : i) * 20; });
    const kf = { axis: i => p.fc[i] >= 0 ? p.fc[i] : p.ax[i], side: i => { const l = len(i), nl = p.nl[i]; return nl && nl < l ? 2 : nl < l ? 1 : 0; },
                 sub: i => (p.sub[i] < 0 ? 1980 : ord[p.sub[i]]) + Math.max(0, p.e[i]) }[sort];
    let out = rows;
    if(kf){ const g = new Map(); for(const i of rows){ const k = kf(i); if(!g.has(k)) g.set(k, []); g.get(k).push(i); }
      out = [].concat(...[...g.keys()].sort((x, y) => x - y).map(k => g.get(k))); }
    c.key = key; c.mask = mask; return (c.out = { rows: out, lens: [...lens], subs: [...subs].map(k => SUBS[k]), edgesOf });
  };
  const drRowAt = i => ({ ...A.rowAt(raw.pack, i), goal: 'DR', ix: i });
  const Controls = ({ lens, fam, subs = [], edgesOf = {} }) => {
    const lenf = lenfOf[fam] ?? 'all', setLenf = v => setLenfOf(o => ({ ...o, [fam]: v }));
    const subf = subfOf[fam] ?? 'all', setSubf = v => { setSubfOf(o => ({ ...o, [fam]: v })); setEdgefOf(o => ({ ...o, [fam]: 'all' })); };
    const edgef = edgefOf[fam] ?? 'all', setEdgef = v => setEdgefOf(o => ({ ...o, [fam]: v }));
    const eOpts = subf === 'all' ? [] : [...(edgesOf[subf] || [])].sort((a, b) => a - b);
    const subOpts = [...new Set(subs.concat(subf === 'all' ? [] : [subf]))]
      .sort((a, b) => (SUB_ORD.indexOf(a) + 99) % 99 - (SUB_ORD.indexOf(b) + 99) % 99);
    return (
    <div className="ctrl">
      <span><span className="cl">moves</span> <Seg label="moves" small inline value={lenf} onChange={setLenf}
                       options={[['all','all'], ...[...new Set(lens.concat(lenf === 'all' ? [] : [lenf]))]
                                   .sort((a,b)=>a-b).map(n=>[n, String(n)])]}/></span>
      <span><span className="cl">sort</span> <Seg label="sort" small inline value={sort} onChange={setSort}
                      options={[['len','moves'],['axis','axis'],['side','side'],['sub','HTR subset']]}/></span>
      {subOpts.length > 0 && <span><span className="cl">HTR subset</span> <Seg label="HTR subset" small inline value={subf} onChange={setSubf}
                      options={[['all','all'], ...subOpts.map(n => [n, n])]}/></span>}
      {eOpts.length > 1 && <span><span className="cl">bad edges</span> <Seg label="bad edges" small inline value={edgef} onChange={setEdgef}
                      options={[['all','all'], ...eOpts.map(n => [n, n + 'e'])]}/></span>}
      {/fe|pseudo/.test(fam)
        ? <><span><span className="cl">color</span> <Seg label="color" small inline value={colf} onChange={setColf}
                            options={[['all','all'],['UD','UD'],['RL','RL'],['FB','FB']]}/></span>
            <span><span className="cl">face</span> <Seg label="face" small inline value={facef} onChange={setFacef}
                            options={[['all','all'],['UD','UD'],['RL','RL'],['FB','FB']]}/></span></>
        : <span><span className="cl">axis</span> <Seg label="axis" small inline value={axf} onChange={setAxf}
                          options={[['all','all'],['UD','UD'],['RL','RL'],['FB','FB']]}/></span>}
      <span><span className="cl">side</span> <Seg label="side" small inline value={side} onChange={setSide}
                      options={[['all','all'],['n','normal'],['i','inverse'],['niss','NISS']]}/></span>
    </div>
  ); };
  // All results: a picked row is finished from its own state (in a worker job), and the
  // optimal from there shows under it; the results are kept per row and settings
  const [pick,setPick]=useState(null);
  const [rowRes,setRowRes]=useState({});
  // All results: search by moves. Turn marks are read as ' / 2 (’ ` ´ count as '),
  // a move without a turn mark matches any turn of that face (R matches R, R', R2)
  const [mq,setMq]=useState('');
  // All results as CSV: the rows now listed (after the filters), one per line
  const [csvDone,setCsvDone]=useState('');
  const csvOf = (rows, head1 = true) => {
    const q = v => { const t = String(v == null ? '' : v); return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
    const head = ['solution', 'type', 'moves', 'side', 'scramble'];
    return [...(head1 ? [head.join(',')] : []), ...rows.map(x => [A.fmt(x), typeOf(x), x.len, SIDE_LABEL[x.side] || x.side, resScr].map(q).join(','))].join('\n');
  };
  // a long list a part at a time, so the page goes on answering
  const CSV_N = 3000;
  const csvLong = async (rows, full) => { const o = [];
    for(let i = 0; i < rows.length; i += CSV_N){ o.push(csvOf(full(rows.slice(i, i + CSV_N)), !i)); await new Promise(r => setTimeout(r, 0)); }
    return o.join('\n'); };
  // All results: only the rows a first step reads through (EO, wrong-axis EO, ...), read
  // with that route alone switched on and the rest of the settings as they are
  const [fromOf,setFromOf]=useState({});
  // (settings are compared by their values)
  const valKey = o => JSON.stringify(o, (k, v) => v === Infinity ? 'inf' : v);
  // the DR reading settings (as Best solutions reads them), for the from filter and the recon
  const drLimR = { eo:eoMax, rzp:rzpMax, dr:drDepth, waEo, waRzp,
    stepR, stepD, rzpS, drS, drPer: drPerV, waRzpS, efRzpS, stepW, stepF, waTrg, waUseRZP: waRzpOn,
    nissEO, niss68, rzpBefore, rzpBeforeBy: rzpBy, rzpBeforeLen: rzpByLen, rzpBeforeN: rzpByN,
    rzpDuring, triggers:trg, pairEO, pairEOMax, useRZP, armSw, armMode, armPct, armSet, armForce,
    efEom, efRzp, efTrg, efTOff, subLim:subLimE, qt: qtE, brk: brkE, ...drmLims };
  const FROM_OPTS = {
    DR: [['all','all'],['eo','EO'],['wa','wrong-axis EO'],['ef','EO-free']],
    Xs: [['all','all'],['seo','slice EO'],['co','CO']],
    ps: [['all','all'],['eo','EO'],['z','EO-0s8d']],
    zc: [['all','all'],['eo','EO'],['sh','Shiftable EO']] };
  const fromNow = fromOf[ltab] || 'all';
  // the words in the "from" notes: the family listed, and the EO chosen (or EO-like steps)
  const fromVars = (() => { const ja = HELP_CFG.lang === 'ja';
    const fam = nmT({ DR:'DR', Xs:'DR-Xs', ps:'pseudo DR', zc:'DR-0cXe' }[ltab]);
    const opt = (FROM_OPTS[ltab] || []).find(([k]) => k === fromNow);
    const eo = fromNow === 'all' || !opt ? (ja ? 'EO類' : 'EO-like steps') : opt[1];
    return { fam, eo }; })();
  // "from" reads every first step within its own (EO) settings: the RZP as set, then the
  // RZP opened up (any length, NISS, every trigger), then no RZP at all
  const ALLT = n => Array.from({ length: n }, () => true);
  const drOpen = { ...drLimR, armSw: false, rzp: 20, rzpS: 20, stepR: false, waRzp: 20, waRzpS: 20, stepW: false,
                   rzpDrm: null, waRzpDrm: null, efRzpDrm: null,
                   efRzp: 20, efRzpS: 20, stepF: false, rzpBefore: true, rzpBeforeBy: 'all', rzpDuring: true,
                   triggers: ALLT(TRG.length), waTrg: ALLT(3), efTrg: ALLT(EF.length), efTOff: [], waUseRZP: true };
  const drTries = [drLimR, drOpen, { ...drOpen, useRZP: false, waUseRZP: false }];
  const xsTries = [xsSet, { ...xsSet, rzpOn: true, rzpStep: false, rzp: 20, rzpNiss: true, drStep: false, rzpDrm: null,
                            trg: ALLT(TRG.length), feTrg: ALLT(A ? A.XS_FE_TRIGGERS.length : 0) },
                   { ...xsSet, rzpOn: false, drStep: false }];
  const laneOpen = L => ({ ...L, rzpStep: false, rzp: 20, rzpNiss: true, rzpBefore: true, rzpBeforeBy: 'all', trg: ALLT(TRG.length) });
  const psOpenR = { ...psSet, rzpStep: false, rzp: 20, rzpNiss: true, trg: ALLT(TRG.length),
                    lanes: { n: laneOpen(psSet.lanes.n), z: laneOpen(psSet.lanes.z) } };
  const psTries = [psSet, psOpenR, { ...psOpenR, rzpOn: false, lanes: { n: { ...psOpenR.lanes.n, rzpOn: false }, z: { ...psOpenR.lanes.z, rzpOn: false } } }];
  const zcOpenR = { ...zcSet, rzpStep: false, rzp: 20, rzpNiss: true, trg: ALLT(TRG.length),
                    lanes: { eo: laneOpen(zcSet.lanes.eo), sh: laneOpen(zcSet.lanes.sh) } };
  const zcTries = [zcSet, zcOpenR, { ...zcOpenR, rzpOn: false, lanes: { eo: { ...zcOpenR.lanes.eo, rzpOn: false }, sh: { ...zcOpenR.lanes.sh, rzpOn: false } } }];
  // "from RZP" (its own switch, apart from the EO kinds): only the rows that read through an
  // RZP within the RZP settings (the settings as they are, the first of the tries)
  const [rzpFOf,setRzpFOf]=useState({});
  const rzpNow = !!rzpFOf[ltab];
  // Read in a worker (a long list takes seconds): the masks of the last question asked, kept
  // for the settings met before
  const kdRef = useRef({ m: new Map(), run: null, ids: new WeakMap(), n: 0 }), [, kdTick] = useState(0);
  const kdNeed = !!A && (fromNow !== 'all' || rzpNow) && (ltab === 'DR' ? !!raw : !!res);
  const kdGs = { Xs: ['fe1s','fe2s','fe3s'], ps: ['pseudo'], zc: ['0c2e','0c4e','0c8e'] }[ltab] || [];
  const kdTry = !kdNeed ? null : ltab === 'DR' ? (rzpNow ? [drLimR] : drTries) : ltab === 'Xs' ? (rzpNow ? [xsSet] : xsTries)
              : ltab === 'ps' ? (rzpNow ? [psSet] : psTries) : (rzpNow ? [zcSet] : zcTries);
  const kdId = l => { const K = kdRef.current; if(!K.ids.has(l)) K.ids.set(l, ++K.n); return K.ids.get(l); };
  const kdKey = !kdNeed ? '' : ltab + '|' + (ltab === 'DR' ? raw.sid : kdGs.map(g => res[g] ? kdId(res[g].list) : 0).join()) + '|' + valKey([kdTry, ltab === 'Xs' ? xsSet.co : 0]);
  useEffect(() => { const K = kdRef.current; if(!kdKey || K.m.has(kdKey) || K.run) return;
    const done = v => { K.run = null; if(v){ if(K.m.size > 12) K.m.delete(K.m.keys().next().value); K.m.set(kdKey, v); } kdTick(t => t + 1); };
    const lists = Object.fromEntries(kdGs.filter(g => res && res[g]).map(g => [g, res[g].list.map(({ nm, im, axis, len, layer, coColor, coFace }) => ({ nm, im, axis, len, layer, coColor, coFace }))]));
    K.run = ltab === 'DR' ? askRows(raw, 'kinds', { lims: kdTry }) : callEngine('famKinds', { scr: resScr, lists, tries: kdTry, co: xsSet.co }, null, null, laneOf(ltab === 'Xs' ? 'xs' : ltab));
    K.run.then(v => done(ltab === 'DR' ? { dr: v || new Uint8Array(0) }
      : { at: new Map(kdGs.filter(g => lists[g]).flatMap(g => lists[g].map((x, i) => [g + x.axis + '|' + A.fmt(x), v[g][i]]))) }), e => done(String(e && e.message) === STOPPED ? null : { dr: new Uint8Array(0), at: new Map() })); });
  const kdNow = kdKey ? kdRef.current.m.get(kdKey) : null, kdBusy = !!kdKey && !kdNow;
  // the kinds' bits (see drKindsG, famKinds)
  const kdBits = { DR: { eo: 1, wa: 2, ef: 4 }, Xs: { seo: 1, co: 2 }, ps: { eo: 1, z: 2 }, zc: { eo: 1, sh: 2 } }[ltab];
  const kindsAt = x => { if(!kdKey) return null; if(!kdNow) return new Set();
    const v = x.goal === 'DR' ? kdNow.dr[x.ix] : kdNow.at.get(x.goal + x.axis + '|' + A.fmt(x));
    return new Set(Object.keys(kdBits).filter(k => v & kdBits[k])); };
  const fromOK = x => {
    const ks = kindsAt(x);
    if(!ks) return true;
    return fromNow === 'all' ? ks.size > 0 : ks.has(fromNow);
  };
  // the first step a picked row's recon is written from
  const fromOfRow = x => { if(fromNow !== 'all') return fromNow;
    const ks = rzpNow ? kindsAt(x) : null; return ks && ks.size ? [...ks][0] : 'all'; };
  // The move search.  Moves are matched as written: R is R only (not R' or R2).  Without
  // ( ) the moves are looked for on either side, each side on its own; moves in ( ) are
  // looked for on the inverse side only, and then the moves outside ( ) on the normal side.
  const qMoves = t => (String(t).match(/[UDRLFB][2'’‘`´]*/gi) || []).map(m =>
    m[0].toUpperCase() + (m.includes('2') ? '2' : /['’‘`´]/.test(m) ? "'" : ''));
  const parseQ = q => {
    const t = String(q).split('//')[0], runs = [];
    const re = /\(([^()]*)\)?|([^()]+)/g; let m;
    while((m = re.exec(t))){
      const inv = m[0][0] === '(', mv = qMoves(inv ? m[1] : m[2]);
      if(mv.length) runs.push({ inv, mv });
    }
    return runs;
  };
  const hasRun = (seq, mv) => {
    for(let i = 0; i + mv.length <= seq.length; i++)
      if(mv.every((w, j) => seq[i + j] === w)) return true;
    return false;
  };
  const mqRuns = parseQ(mq);
  const matchMoves = (x, runs) => {
    if(!runs.length) return true;
    if(!runs.some(r => r.inv)) return runs.every(r => hasRun(x.nm, r.mv) || hasRun(x.im, r.mv));
    return runs.every(r => hasRun(r.inv ? x.im : x.nm, r.mv));
  };
  const famOf = g => g === 'DR' ? 'dr' : /^fe/.test(g) ? 'xs' : g === 'pseudo' ? 'ps' : 'zc';
  // a family row's label: "DR-1s (RL, 4a3, layer UD)" - the corner colour, the subset and
  // the face the colour points to (pseudo DR rows carry "4b2, layer UD" in htr already)
  const famRowLab = x => /^fe/.test(x.goal)
    ? LABEL[x.goal] + ' (' + AX[x.coColor != null ? x.coColor : x.axis] + (x.htr ? ', ' + x.htr : '')
      + (x.coFace != null ? ', layer ' + AX[x.coFace] : '') + ')'
    : LABEL[x.goal] + ' (' + AX[x.coFace != null ? x.coFace : x.axis] + (x.htr ? ', ' + x.htr : '') + ')';
  // the All results type column: DR-Xs and pseudo DR always with colour and face, as the
  // solver sees them (traded on the inverse: a row played on the inverse, or mostly so)
  const typeOf = x => nmT(typeOf0(x));
  const typeOf0 = x => {
    if(!/^fe/.test(x.goal) && x.goal !== 'pseudo')
      return LABEL[x.goal] + ' ' + AX[x.coFace != null ? x.coFace : x.axis] + (x.htr ? ' ' + x.htr : '');
    const cf = cfOf(x);
    if(!cf) return LABEL[x.goal] + ' ' + AX[x.coColor != null ? x.coColor : x.axis] + (x.subset ? ' ' + x.subset : '');
    return LABEL[x.goal] + (x.subset ? ' ' + x.subset : '') + ' ' + AX[cf[0]] + '-color ' + AX[cf[1]] + '-face';
  };
  const rowLab = x => famRowLab(x);
  const rowKey = x => {
    const f = famOf(x.goal);
    return [resScr, x.goal, A.fmt(x), JSON.stringify(qtEOf(f)),
            f === 'xs' ? JSON.stringify(xsFx) : f === 'zc' ? JSON.stringify([zcSet, zcFx]) : JSON.stringify(brkE),
            fromNow, rzpNow ? 'rzp' : '', fromNow === 'all' && !rzpNow ? '' : f === 'dr' ? JSON.stringify(drLimR) : f === 'xs' ? xsKey
              : f === 'ps' ? JSON.stringify(psSet) : ''].join('|');
  };
  const pickRow = x => {
    const k = rowKey(x);
    if(pick === k){ setPick(null); return; }
    setPick(k);
    if(rowRes[k] !== undefined) return;
    setRowRes(o => ({ ...o, [k]: 'busy' }));
    const { __ff, __fp, __zf, __zp, __o, ...xc } = x;
    callEngine('rowFin', { x: xc, scr: resScr, g: x.goal, qt: qtEOf(famOf(x.goal)), fx: xsFx,
                           set: zcSet, zfx: zcFx, lab: rowLab(x),
                           from: fromOfRow(x), drLim: drLimR, xsSet, psSet,
                           drTries: rzpNow ? [drLimR] : drTries, xsTries: rzpNow ? [xsSet] : xsTries,
                           psTries: rzpNow ? [psSet] : psTries, zcTries: rzpNow ? [zcSet] : zcTries,
                           brk: brkE })
      .then(r => setRowRes(o => ({ ...o, [k]: r ? { ...r, goal: x.goal, axis: x.axis, layer: x.layer } : null })))
      .catch(() => setRowRes(o => { const n = { ...o }; delete n[k]; return n; }));
  };
  // called as a function, not as <List/>: a component made anew on every render would be
  // mounted afresh each time, and the search box would lose its focus after every letter
  const List = ({goals,name}) => {
    const isDR = goals[0] === 'DR', dl = isDR ? drRows(mqRuns, kdNow && kdNow.dr, !kdKey ? 0 : fromNow === 'all' ? 'any' : kdBits[fromNow]) : null;
    const rows = isDR ? dl.rows : listOf(goals, true).filter(x => matchMoves(x, mqRuns) && fromOK(x));
    const every = isDR ? null : listOf(goals, true, true);
    const lens = isDR ? dl.lens : [...new Set(every.map(x=>x.len))];
    const subs = isDR ? dl.subs : [...new Set(every.map(x=>x.subset).filter(Boolean))];
    const edgesOf = isDR ? dl.edgesOf : {}; if(!isDR) for(const x of every) if(x.subset && x.htrE != null) (edgesOf[x.subset] = edgesOf[x.subset] || new Set()).add(x.htrE);
    // (the DR rows are numbers until they are shown or written out)
    const full = q => isDR ? q.map(drRowAt) : q;
    const n = show[name] || 40;
    // has this family been searched for the scramble now in the box?
    const searched = sameScr && goals.some(g =>
      g === 'DR' ? !!raw : !!(res && res[g]));
    return (
      <div>
        <Controls lens={lens} subs={subs} edgesOf={edgesOf} fam={goals.join()}/>
        <div className="ctrl"><span><span className="cl">from <Help k="from" name="from" vars={fromVars}/></span> <Seg label="from" small inline value={fromNow}
          onChange={v => setFromOf(o => ({ ...o, [ltab]: v }))} options={FROM_OPTS[ltab]}/></span></div>
        <div className="ctrl"><span><span className="cl">from RZP <Help k="fromRzp" name="from RZP" vars={fromVars}/></span> <Seg label="from RZP" small inline value={rzpNow ? 'on' : 'off'}
          onChange={v => setRzpFOf(o => ({ ...o, [ltab]: v === 'on' }))}
          options={[['off','off'],['on','within the RZP settings']]}/></span></div>
        <div className="mq">
          <input type="text" value={mq} onChange={e=>setMq(e.target.value)} spellCheck={false}
                 aria-label="Search by moves" placeholder="R' U' F"/>
          {mq && <button type="button" onClick={()=>setMq('')} aria-label="Clear search">Clear</button>}
          <Help k="mq" name="Search by moves"/>
        </div>
        <div className="list-hd">
          <p className="stat" role="status" data-reading={kdBusy || undefined}>{kdBusy ? '…' : rows.length.toLocaleString() + ' results'}{mq ? ' for "' + mq + '"' : ''}</p>
          <span className="csv-bt">
            <button type="button" className="ghost" disabled={!rows.length} onClick={()=>{
              const ok = () => { setCsvDone('copy'); setTimeout(()=>setCsvDone(''), 1200); };
              if(rows.length > CSV_N && copyLater(csvLong(rows, full), ok)) return;
              try{ copyText(csvOf(full(rows))); ok(); }catch(e){} }}>
              {csvDone === 'copy' ? 'Copied' : 'Copy CSV'}</button>
            <button type="button" className="ghost" disabled={!rows.length} onClick={async ()=>{
              const blob = new Blob([rows.length > CSV_N ? await csvLong(rows, full) : csvOf(full(rows))], { type: 'text/csv' });
              const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
              a.download = (name + ' results.csv').replace(/[^A-Za-z0-9 ._-]/g, ''); a.click();
              setTimeout(() => URL.revokeObjectURL(a.href), 1000); }}>Download CSV</button>
          </span>
        </div>
        {rows.length===0
          ? <div className="empty"><span>{kdBusy ? '…' : searched ? 'No results' : 'Not searched'}</span></div>
          : <>
              <div className="tbl" role="group" aria-label={rows.length.toLocaleString() + ' results. Press one for its finish.'}>
                <div className="tr th" aria-hidden="true"><span>solution</span><span>type</span>
                  <span className="n">moves</span><span>side</span></div>
                {full(rows.slice(0,n)).map((x,i)=>{ const k = rowKey(x), sel = pick === k, rr0 = rowRes[k],
                  rr = rr0 && typeof rr0 === 'object' && fromOfRow(x) === 'co' ? { ...rr0, coFirst: true } : rr0;
                  return (<Fragment key={i}>
                    <div className={'tr pick' + (sel ? ' sel' : '')} role="button" tabIndex={0} aria-expanded={sel}
                         onClick={()=>pickRow(x)} onKeyDown={e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); pickRow(x); } }}>
                      <code>{A.fmt(x)}</code>
                      <span className="ty">{typeOf(x)}{pref.frShow && x.goal === 'DR' && A.frOf
                        && (() => { const fr = A.frOf(x, resScr); return fr ? <span className="frs">{fr}</span> : null; })()}</span>
                      <span className="n">{x.len}<span className="sr"> moves</span></span>
                      <span className="sd">{SIDE_LABEL[x.side]}</span>
                    </div>
                    {sel && <div className="tr-fin">
                      {rr === 'busy' || rr === undefined ? <p className="stat" role="status">Finding the optimal…</p>
                       : rr ? <SolCard pref={prefR} q={rr} onCopy={copyQA('row:' + k, rr)} copied={cpOf('row:' + k)} {...allFOf('row:' + k, rr)}/>
                       : <p className="stat">No finish found</p>}
                    </div>}
                  </Fragment>); })}
              </div>
              {rows.length>n &&
                <button type="button" className="ghost more" onClick={()=>setShow({...show,[name]:n+100})}>
                  Show {Math.min(100,rows.length-n)} more</button>}
            </>}
      </div>
    );
  };

  // recompute the readable solutions from the stored search whenever the stage settings
  // change - no re-search, just a re-reading
  // only a stage setting or a new search changes the reading, so switching tabs (also
  // while a search runs) reuses it
  const verbL = { eo:eoMax, rzp:rzpMax, dr:drDepth, waEo, waRzp,
                  stepR, stepD, rzpS, drS, drPer: drPerV, waRzpS, efRzpS, stepW, stepF, waTrg, waUseRZP: waRzpOn,
                  nissEO, niss68, rzpBefore, rzpBeforeBy: rzpBy, rzpBeforeLen: rzpByLen, rzpBeforeN: rzpByN,
                  rzpDuring, triggers:trg, armSw, armMode, armPct, armSet, armForce,
                  pairEO, pairEOMax, useRZP, eoFree,
                  efEom, efRzp, efTrg, efTOff, subLim:subLimE,
                  edh, wrongAxis, qt: qtE, brk: brkE, span: spanE, ...drmLims };
  // The worker that holds the rows reads them (up to a few seconds for a long list).  Each
  // reading is kept by its settings, so going back to a setting costs nothing; meanwhile the
  // last one stays (dimmed), and of settings changed in a row only the last is read.
  const rd = useRef({ sid: null, m: new Map(), run: {}, last: {} }), [, rdTick] = useState(0);
  const askRead = (r, kind, lim) => {
    const Q = rd.current, key = kind + valKey(lim);
    if(Q.sid !== r.sid) rd.current = { sid: r.sid, m: new Map(), run: {}, last: {} };
    const T = rd.current;
    if(T.m.has(key)) return Promise.resolve();
    if(T.run[kind]) return T.run[kind];
    const end = v => { T.run[kind] = null; if(v){ if(T.m.size > 60) T.m.delete(T.m.keys().next().value); T.m.set(key, v); } rdTick(t => t + 1); };
    return (T.run[kind] = askRows(r, 'read', { lim }).then(v => end(v || []), e => end(String(e && e.message) === STOPPED ? null : [])));
  };
  const readOf = (kind, lim) => { const T = rd.current; if(!raw || T.sid !== raw.sid) return null;
    const v = T.m.get(kind + valKey(lim)); if(v) T.last[kind] = v; return v || null; };
  const verbNow = readOf('main', verbL), verb = !raw ? null : verbNow || (rd.current.sid === raw.sid && rd.current.last.main) || null;
  // EO -> AR -> DR, read on its own (the other routes off), so its best is its own even
  // where a solution also reads as EDH
  const verbArL = { eo:arE.max, rzp:rzpMax, dr:drDepth, waEo, waRzp,
                    stepR, stepD, rzpS, drS, drPer: drPerV, waRzpS, efRzpS, stepW, stepF, waTrg, waUseRZP: waRzpOn,
                    nissEO: arE.niss, niss68: arE.n68, rzpBefore, rzpDuring, triggers:trg, pairEO: arE.pair, pairEOMax: arE.pairMax, useRZP,
                    eoFree: false, edh: false, wrongAxis: false,
                    ar: true, arStep, arS, arMax, arBefore, arDuring,
                    efEom, efRzp, efTrg, efTOff, subLim:subLimE, qt: qtE, brk: brkE, span: spanE };
  const verbArNow = arOn ? readOf('ar', verbArL) : null, verbAr = !raw || !arOn ? null : verbArNow || (rd.current.sid === raw.sid && rd.current.last.ar) || null;
  const reading = !!raw && (!verbNow || (arOn && !verbArNow));
  useEffect(() => { if(!raw) return; if(!verbNow) askRead(raw, 'main', verbL); if(arOn && !verbArNow) askRead(raw, 'ar', verbArL); });
  // the best pseudo DR reached from an EO, with its shortest finish; only the best is
  // shown, since the finish search is bounded by it and a +1 list would not be complete
  // worked out with the search (it takes a few seconds), for the EO settings of that search
  const psR = res && res.pseudo && res.pseudo.route;
  // one best per way in (n: EO, z: EO-0s8d); a result from before the split is the EO one
  const psBy = !psR || !psR.val ? {} : psR.val.lines ? { n: psR.val } : psR.val;
  const psRoute = psBy.n || psBy.z || null;
  const psStale = !!psR && psR.key !== JSON.stringify(psSet);
  const xsCoWas = res && res.__xsCo ? JSON.parse(res.__xsCo) : null;
  const xsCoStale = !!xsCoWas && !xsCoWas.all && xsCoOn
    && (!xsCoWas.on || xsCoMax > xsCoWas.max || (xsCoNiss && !xsCoWas.niss));
  const xsStale = !!res && ((res.__xsQt !== undefined && res.__xsQt !== JSON.stringify([qtXs, xsFx, brkE])) || xsCoStale);
  const zcStale = !!res && res.__zcK !== undefined && res.__zcK !== JSON.stringify([zcSet, zcFx, qtZc]);
  // results that the settings now ask more of than the search gave: offer to search those
  // parts again (once per change of settings, unless declined)
  const XSG = ['fe1s','fe2s','fe3s'], ZCG = ['0c2e','0c4e','0c8e'];
  // a family left out of the last search (its ways in were all off) and switched on since
  // (the results may hold only the DR rows, in raw, when no other family was searched)
  const notRun = g => !!resScr && (!!res || !!raw) && on[g] && !(res && res['__d_' + g] != null);
  // the dialog asks only for what needs a search (deeper, or a family not searched yet);
  // a reading or finishing setting is dealt with on its own below
  const staleOf = { dr: drStale, xs: XSG.some(deeper) || ((xsOnR || xsCoOn) && XSG.some(notRun)),
                    ps: deeper('pseudo') || notRun('pseudo'),
                    zc: ZCG.some(deeper) || (zcOnR && ZCG.some(notRun)) };
  const staleKey = JSON.stringify(staleOf) + '|' + resScr;
  const [noRe,setNoRe]=useState(null);
  // A new scramble clears every result (all families, All results, opened rows); a search
  // still running is stopped, and its results are no longer taken.  Only spaces differ: kept.
  useEffect(() => {
    if(!resScr || sameScr) return;
    genRef.current++;
    if(busy) stop();
    setRes(null); setRaw(null); setResScr('');
    setPick(null); setRowRes({}); setNoRe(null);
    setOpenOpt({}); setOpenPlus({}); setShow({}); setErr('');
  }, [scr]);
  // the per-result note stays only as a reminder after "No" (the dialog asks first)
  // with the question turned off (Settings > Search), the results stay and carry the note
  const askOn = pref.askRe !== false;
  const staleNote = noRe === staleKey || (!askOn && Object.values(staleOf).some(Boolean));
  const askNow = askOn && !busy && sameScr && Object.values(staleOf).some(Boolean) && noRe !== staleKey;
  // shown once the settings have rested a moment, so moving a slider is not interrupted
  const setKey = askNow ? staleKey + '|' + JSON.stringify([drCover, limE, qtXs, xsFx, psSet, zcSet, qtZc]) : '';
  const [askK,setAskK]=useState('');
  useEffect(() => { if(!setKey){ setAskK(''); return; }
    const t = setTimeout(() => setAskK(setKey), 800); return () => clearTimeout(t); }, [setKey]);
  const askRe = askNow && askK === setKey;
  // A reading or finishing setting changed: the rows found stay as they are (the search
  // covered the settings), and only the finishing work runs again, on its own, once the
  // settings rest - the rows already finished are reused (a finish kept with the bound it
  // was worked out to), so mostly only the rows newly in play are finished.
  const xsFinK = JSON.stringify([xsSet, qtXs, xsFx]), zcFinK = JSON.stringify([zcSet, zcFx, qtZc]);
  const xsRefin = !!res && res.__xsK !== undefined && res.__xsK !== xsFinK && !staleOf.xs && (xsOnR || xsCoOn);
  const zcRefin = !!res && res.__zcK !== undefined && res.__zcK !== zcFinK && !staleOf.zc && zcOnR;
  const psRefin = psStale && !staleOf.ps && on.pseudo && !!(res && res.pseudo);
  const refinKey = !busy && sameScr && (xsRefin || zcRefin || psRefin)
    ? JSON.stringify([xsRefin && xsFinK, zcRefin && zcFinK, psRefin && JSON.stringify(psSet)]) : '';
  useEffect(() => { if(!refinKey) return;
    const t = setTimeout(() => go({ fin: { xs: xsRefin, zc: zcRefin, ps: psRefin } }), 700);
    return () => clearTimeout(t); }, [refinKey]);
  // each route gets its own best, so turning one on never hides another's shortest
  const ROUTES = [
    { id:'edh',  name:'EDH',            on:edh,
      pick:q => q.kind==='EO->RZP' || q.kind==='EO->DR' },
    { id:'ar',   name:'AR',             on:arOn, own:true,
      pick:q => q.kind==='EO->AR' },
    { id:'wa',   name:'wrong-axis DR',  on:wrongAxis,
      pick:q => q.kind.startsWith('wrong-axis') },
    { id:'ef',   name:'EO-free',        on:eoFree,
      pick:q => q.kind==='EO-free' },
  ];
  // DR-Xs in the optimal tab: every DR-Xs result whose slice fix and finish were worked
  // out, written as stages like the other routes, best total first
  const XS_GOALS = ['fe1s', 'fe2s', 'fe3s'];
  const xsOn = XS_GOALS.some(g => on[g]);
  const xsSearched = sameScr && XS_GOALS.some(g => on[g] && res && res[g]);
  // the finishes come in one job after the searches; until then a row has no __ff at all
  const xsFinished = xsSearched && XS_GOALS.some(g => on[g] && res[g] && res[g].list.some(x => x.__ff !== undefined));
  // DR-0cXe has no finish here, so its best is the shortest state
  const ZC_GOALS = ['0c2e', '0c4e', '0c8e'];
  const zcOn = ZC_GOALS.some(g => on[g]);
  const zcSearched = sameScr && ZC_GOALS.some(g => on[g] && res && res[g]);
  const zcDone = sameScr && ZC_GOALS.every(g => !on[g] || (res && res[g]));
  // with the route on, the EO / Shiftable EO -> DR-0cXe reading of each row, best first
  // the stickers of the scramble typed in, for the cube net
  const netFl = useMemo(() => { try{ return A && pref.net ? A.facelets(scr) : null; }catch(e){ return null; } }, [A, scr, pref.net]);
  // each way in (EO, Shiftable EO) on its own: { e: group, s: group }
  const zcRoute = useMemo(() => {
    if(!A || !res || !zcOnR || !sameScr) return null;
    const out = {};
    // only the rows with a finish (DR step + optimal finish): none until the finishing has
    // run.  It has run once the result carries its settings (__zcK), even when no row could
    // be read (then: No solution, not "Not finished")
    const fin = res.__zcK !== undefined
             || ZC_GOALS.some(g => on[g] && res[g] && res[g].list.some(x => x.__zf !== undefined));
    out.__fin = fin;
    for(const [l, st] of [['e', { ...zcSet, shOn: false }], ['s', { ...zcSet, eoOn: false }]]){
      if(l === 'e' ? !zcEoOn : !zcShOn) continue;
      const all = [];
      for(const g of ZC_GOALS){
        if(!on[g] || !res[g]) continue;
        for(const x of res[g].list){
          if(x.len > lim[g]) continue;
          const f = fin && x.__zf && x.__zf.lanes ? x.__zf[l] : null;
          if(!f) continue;
          let r = null;
          try{ r = A.zcRead({ ...x, goal: g }, resScr, st); }catch(e){}
          if(r) all.push({ ...f, goal: g, axis: x.axis, eo: r.eo, kind: r.kind });
        }
      }
      // with "Prefer triggers", the solutions whose DR step ends in a trigger come first
      const hasT = zcDrTrig && all.some(q => q.trig);
      const use = hasT ? all.filter(q => q.trig) : all;
      use.sort((u, v) => u.total - v.total || u.eo - v.eo);
      const b = use.length ? use[0].total : 0;
      out[l] = { all: use, best: b, opt: use.filter(q => q.total === b), plus: use.filter(q => q.total === b + 1) };
    }
    return out;
  }, [res, A, resScr, scr, zcOnR, zcKey, on, lim, zcDrTrig, zcEoOn, zcShOn]);
  // the DR search goes one axis at a time; while it runs the DR lists are partial
  const drPartial = !!busy && busy.startsWith('searching DR \u2014');
  // each way in on its own: s (Slice EO -> RZP-Xs) and c (CO first)
  const xsBy = (() => {
    const xsRows = xsSearched && A ? listOf(XS_GOALS) : [];
    // the finished rows a way in reads (rd), up to the best + 1: in order of their totals, so
    // the longer ones are not read
    const first = (rows, rd, mk) => { const all = []; let b = 0;
      for(const x of rows.filter(x => x.__ff).sort((u, v) => u.__ff.total - v.__ff.total)){
        if(all.length && x.__ff.total > b + 1) break;
        const r = rd(x); if(!r) continue;
        if(!all.length) b = x.__ff.total;
        all.push(mk(x, r)); }
      return { all, best: b, opt: all.filter(q => q.total === b), plus: all.filter(q => q.total === b + 1) }; };
    const fixLine = f => [f.fixText || '.', 'slice fix \u2192 DR (' + AX[f.axis] + ', '
                             + f.sub.name + ',' + f.sub.edges + 'e)', f.drLen];
    const finOf = f => ({ finText: f.finText, htrText: f.htrText, restText: f.restText, htrMoves: f.htrMoves,
                          fin: f.lin, lin: f.lin, total: f.total });
    const out = {};
    if(xsOnR){
      // from one RZP-Xs: only the rows up to its shortest + span (rows read through it)
      const xsSp = spanOfF('xs'), rd = x => xrOf(x.__o.goal ? x.__o : (x.__o.goal = x.goal, x.__o));
      const use = xsSp == null ? xsRows : A.spanKeep(xsRows.filter(rd), x => A.prefixKey(rd(x).lines.slice(0, -1)), x => x.len, xsSp);
      out.s = first(use, rd, (x, r) => { const f = x.__ff, k = r.lines.length - 1;
        return { lines: [...A.feLines(x, f, [...r.lines.slice(0, k), [r.lines[k][0], famRowLab(x), x.len]]), fixLine(f)], goal: x.goal, axis: x.axis, ...finOf(f) }; });
    }
    if(xsCoOn)
      out.c = first(xsRows, coOf, x => { const f = x.__ff;
        return { coFirst: true, lines: [...A.feLines(x, f, [[A.fmt(x), famRowLab(x), x.len]]), fixLine(f)], goal: x.goal, axis: x.axis, ...finOf(f) }; });
    return out;
  })();
  const xs = xsBy.s && xsBy.s.all.length ? xsBy.s : xsBy.c || xsBy.s || { all: [], best: 0, opt: [], plus: [] };
  const groups = ROUTES.filter(r => r.on).map(r => {
    const src = r.own ? verbAr : verb;
    const all = src ? src.filter(r.pick) : [];
    const b = all.length ? all[0].total : 0;
    return { ...r, all, best:b,
             opt: all.filter(q=>q.total===b), plus: all.filter(q=>q.total===b+1) };
  });

  // screen readers hear when a search starts and ends (not every percent)
  const wasBusy = useRef(false);
  useEffect(() => { const b = !!busy; if(b === wasBusy.current) return; wasBusy.current = b;
    const best = groups.filter(g => g.all.length).map(g => nmT(g.name) + ' ' + g.best + ' moves').join(', ');
    say(b ? 'Searching' : 'Search ended. ' + best); }, [!!busy]);

  const FAMS = [['DR','DR'],['Xs','DR-Xs'],['ps','pseudo DR'],['zc','DR-0cXe']];
  // kind 'recon': the stage lines as "moves // label count"; 'sol': the one-line solution
  const copyQ = (key, q, kind) => {
    const txt = kind === 'sol' ? q.lin.join(' ') : reconText(q, prefR);
    copyText(txt);
    const k2 = key + '|' + kind;
    setCpKey(k2); setTimeout(() => setCpKey(k => k === k2 ? null : k), 1500);
  };
  const cpOf = key => cpKey && cpKey.startsWith(key + '|') ? cpKey.slice(key.length + 1) : null;
  // ---- All finish: every finish of the same length after a card's DR, listed under the card
  // (by the card's key; cleared with each new search).  A move text's normal and inverse moves
  // (every bracketed group is the inverse).
  // one key for move lists equal up to the order of moves on the same axis (as the engine's)
  const AXF = { U: 0, D: 0, R: 1, L: 1, F: 2, B: 2 };
  const mvKey = f => { const r = []; let run = [];
    for(const m of f){ if(run.length && AXF[m[0]] !== AXF[run[0][0]]){ r.push(...run.sort()); run = []; } run.push(m); }
    r.push(...run.sort()); return r.join(' '); };
  const C_inv = a => a.slice().reverse().map(m => m.endsWith("'") ? m[0] : m.endsWith('2') ? m : m + "'");
  const sidesAll = t => { const n = [], i = []; String(t || '').replace(/\(([^()]*)\)|([^()]+)/g, (m, a, b) => {
      const tk = (a != null ? a : b).split(/[\s,]+/).filter(x => x && x !== '.'); (a != null ? i : n).push(...tk); return m; });
    return [n, i]; };
  const allFOf = (key, q) => {
    if(!q || q.noFin || q.brkRows || !q.lines || !A || !A.allFinish) return {};
    // from the DR-type step (DR, DR-Xs, pseudo DR, DR-0cXe ...): the first line of the DR stage;
    // everything after it (slice fix, layer turns ..., then HTR and finish) is the finish counted
    const dt = q.lines.findIndex(r => stageOf(r[1]) === 'dr');
    if(dt < 0) return {};
    const N = [], I = [], Tn = [], Ti = [];
    q.lines.forEach((r, j) => { const [n, i] = sidesAll(r[0]); if(j <= dt){ N.push(...n); I.push(...i); } else { Tn.push(...n); Ti.push(...i); } });
    const way = Tn.length + Ti.length;                     // the shown way from the DR-type state into the DR
    // (a way on both sides: its inverse part stays, the list turns over the rest)
    const mid = Tn.length && Ti.length ? Ti.slice() : [];
    const side = Ti.length && !Tn.length ? 'i' : 'n';      // the side that way is on (the search's side)
    const [fn, fi] = sidesAll(q.finText || (q.fin || []).join(' '));
    Tn.push(...fn); Ti.push(...fi);
    const L = Tn.length + Ti.length;
    if(!L) return {};
    // the shown finish played on the normal side; the list is written on the inverse side when
    // the card's is all there
    // the list is written on the side of the way into the DR (with no way: the finish's side)
    const inv = way ? side === 'i' : !Tn.length, ownF = mvKey(Tn.concat(C_inv(Ti))), from = q.lines[dt][1];
    const cur = allF[key];
    return { all: cur, onAll: () => {
      if(cur){ setAllF(o => ({ ...o, [key]: { ...cur, open: !cur.open } })); return; }
      setAllF(o => ({ ...o, [key]: { open: true, res: 'busy', inv, ownF, from, key: mvKey } }));
      const g = q.goal || (q.kind === 'pseudo' ? 'pseudo' : 'DR'), f = famOf(g);
      callEngine('allFin', { scr: resScr, n: N, i: I, L, cap: 500, kp: way + 2, side,
                             o: { own: Tn.concat(C_inv(Ti)), mid, fam: f, goal: g, axis: q.axis, layer: q.layer, qt: qtEOf(f),
                                  fx: f === 'xs' ? xsFx : f === 'zc' ? zcFx : f === 'ps' ? psFix : null } })
        .then(r => setAllF(o => o[key] ? ({ ...o, [key]: { ...o[key], res: r || null } }) : o))
        .catch(() => setAllF(o => { const n = { ...o }; delete n[key]; return n; }));
    } };
  };
  // the copy keys also carry the All finish list's Copy (kind 'allf', with its text)
  const copyQA = (key, q) => (kind, txt) => {
    if(kind !== 'allf') return copyQ(key, q, kind);
    copyText(txt); const k2 = key + '|allf'; setCpKey(k2); setTimeout(() => setCpKey(k => k === k2 ? null : k), 1500); };
  // one route's best solutions: the first one shown, the rest of the best and the +1
  // ones behind folds
  // the Finish limit (0: no limit), one for every DR family: longer solutions stay out of
  // Best solutions.  It is kept under the DR key; the other keys follow it.
  const capOf = () => { const m = pref.maxSolF || PREF_DEF.maxSolF; return m.dr || 0; };
  const capG = (g, cap) => !cap || !g ? g : { ...g, opt: g.best <= cap ? g.opt : [], plus: g.best + 1 <= cap ? g.plus : [] };
  const overMsg = cap => 'No solution within ' + cap;
  // called as a function, like List: as <Best/> it would be mounted afresh on every render, and a
  // button just pressed in it would lose the focus
  const Best = ({ id, name, g: g0, stale }) => { const cap = capOf(id), g = capG(g0, cap); return cap && g0.best > cap
    ? <Empty name={name} msg={overMsg(cap)}/> : (
    <section className="rcard">
      <div className="rcard-hd"><h2>{nmT(name)}</h2>
        <span className="best"><b>{g.best}</b><span className="sr"> moves</span></span></div>
      {stale && <p className="stat">Old settings</p>}
      <SolCard pref={prefR} q={g.opt[0]} onCopy={copyQA(id + ':0', g.opt[0])} copied={cpOf(id + ':0')} {...allFOf(id + ':0', g.opt[0])}/>
      {pref.others !== false && g.opt.length > 1 && (
        <button type="button" className="fold" aria-expanded={!!openOpt[id]} onClick={() => setOpenOpt({ ...openOpt, [id]: !openOpt[id] })}>
          <Car open={openOpt[id]}/>
          +{g.opt.length - 1} at {g.best}<span className="sr"> moves, other solutions</span></button>)}
      {pref.others !== false && openOpt[id] && g.opt.slice(1).map((q, i) => (
        <SolCard pref={prefR} key={i} q={q} onCopy={copyQA(id + ':o' + i, q)} copied={cpOf(id + ':o' + i)} {...allFOf(id + ':o' + i, q)}/>))}
      {pref.others !== false && g.plus.length > 0 && (
        <button type="button" className="fold" aria-expanded={!!openPlus[id]} onClick={() => setOpenPlus({ ...openPlus, [id]: !openPlus[id] })}>
          <Car open={openPlus[id]}/>
          {g.plus.length} at {g.best + 1}<span className="sr"> moves, other solutions</span></button>)}
      {pref.others !== false && openPlus[id] && g.plus.map((q, i) => (
        <SolCard pref={prefR} key={i} q={q} onCopy={copyQA(id + ':p' + i, q)} copied={cpOf(id + ':p' + i)} {...allFOf(id + ':p' + i, q)}/>))}
    </section>
  ); };
  // the EO details dialog edits the EO of the family it was opened from
  const eoD = openEO === 'ps' ? psE : openEO === 'zc' ? zcE : openEO === 'ar' ? arE : eoS;
  const PS_CLS = ['4c4e', '3c2e', '4c2e', '7c8e'];   // the classes the pseudo DR RZP reads
  // RZP limits by DRM, in a trigger dialog: the mode (switching to "by DRM" starts every
  // class at the stage's limit, or at its own from before) and the per-row sliders
  // RZP limits by DRM, in a trigger dialog: each DRM takes the stage's limit or has its own
  // (which starts at the stage's); rows of the same DRM share it
  const drmCtl = (d, setD, base, plus, max, _keys, kf = drmKeyOf) => ({ d,
    mode: same => setD(o => ({ ...o, same })), reset: () => setD(DRM_DEF),
    lim: d.same ? null : { max, plus,
      own: k => d.m[kf(k)] != null,
      get: k => { const v = d.m[kf(k)]; return v != null ? v : base; },
      setOwn: (k, on) => setD(o => { const m = { ...o.m }, kk = kf(k);
        if(on) m[kk] = Math.min(base, max); else delete m[kk]; return { ...o, m }; }),
      set: (k, v) => setD(o => ({ ...o, m: { ...o.m, [kf(k)]: v } })) } });
  const laneCtl = (r, wMax, keys) => drmCtl(r.drm, r.setDrm, r.step ? r.s : r.max, r.step, (r.step ? 2 : wMax) + P1, keys);
  const TRK = A ? A.TRIGGER_DRM : [];
  const ctlDr = drmCtl(rzpDrm, setRzpDrm, stepR ? rzpS : rzpMax, stepR, (stepR ? 2 : 7) + P1, TRK);
  const ctlWa = drmCtl(waRzpDrm, setWaRzpDrm, stepW ? waRzpS : waRzp, stepW, (stepW ? 2 : 4) + P1, WAG.map(g => g.rzp));
  const ctlEf = drmCtl(efRzpDrm, setEfRzpDrm, stepF ? efRzpS : efRzp, stepF, (stepF ? 2 : 4) + P1, EF.map(r => r.rzp), efF);
  const ctlXs = drmCtl(xsRzpDrm, setXsRzpDrm, xsRzpStep ? xsRzpS : xsRzp, xsRzpStep, (xsRzpStep ? 2 : 4) + P1,
                       [...TRK, ...(A ? A.XS_FE_CLASS : [])]);
  const byDrm = d => false;           // (the stage's limit stays for the DRMs without their own)
  const drmNote = d => { const n = drmOwnN(d); return n ? <span className="cnt-s"> · {n} by DRM</span> : null; };
  // the trigger dialog: the DR tab's set or one RZP lane's own
  const TRG_T = { dr: { trg, set: setTrg, name: 'DR triggers', ctl: ctlDr },
                  psn: { trg: psRN.trgE, set: psRN.setTrg, name: 'pseudo DR (EO): triggers', ps: true, ctl: laneCtl(psRN, 7, PS_CLS) },
                  psz: { trg: psRZ.trgE, set: psRZ.setTrg, name: 'pseudo DR (EO-0s8d): triggers', ps: true, ctl: laneCtl(psRZ, 4, PS_CLS) },
                  zce: { trg: zcRE.trgE, set: zcRE.setTrg, name: 'DR-0cXe (EO): triggers', ctl: laneCtl(zcRE, 7, TRK) },
                  zcs: { trg: zcRS.trgE, set: zcRS.setTrg, name: 'DR-0cXe (Shiftable EO): triggers', ctl: laneCtl(zcRS, 4, TRK) } };
  const tD = TRG_T[openTrg] || TRG_T.dr;
  // the NISS dialog of one RZP lane, with the scramble's count of its first steps
  const NISS_T = { psn: { r: psRN, name: 'pseudo DR (EO): NISS', o: { kind: 'eo', max: psE.max, niss: psE.niss, pair: psE.pair ? Math.min(5, psE.pairMax) : 0, n68: psE.n68 } },
                   psz: { r: psRZ, name: 'pseudo DR (EO-0s8d): NISS', o: { kind: 'z', max: psEo0, niss: psNiss0 } },
                   zce: { r: zcRE, name: 'DR-0cXe (EO): NISS', o: { kind: 'eo', max: zcE.max, niss: zcE.niss, pair: zcE.pair ? Math.min(5, zcE.pairMax) : 0, n68: zcE.n68 } },
                   zcs: { r: zcRS, name: 'DR-0cXe (Shiftable EO): NISS', o: { kind: 'sh', max: zcSh, niss: zcShNiss } } };
  const nD = NISS_T[openNiss];
  // the longest solution shown in Best solutions, the same for every family
  // the QT limits, under the stage that ends in the DR
  const qtOpener = f => <Opener label="QT limits" count={qtCountOf(f)}
                                onClick={()=>{ setQtFam(f); setDview('qt'); setOpenSub(true); }}/>;
  // (nothing is listed before the first search)
  const Empty = ({ name, msg }) => msg === 'Not searched' && !raw && !res ? null : (<div className="empty"><b>{nmT(name)}</b><span>{nmT(msg)}</span></div>);

  const anyDlg = !!(openPref || openXsT || openHist || openEO || openRzpD || openSub || openDrD || openBrk || openPre || openSeo
                    || openSpan || openEF || openWaT || nD || openTrg);

  return (
    <div className={'wrap' + (pref.theme === 'light' ? ' light' : '') + ' sz-' + pref.size + (pref.btn === 'l' ? ' bt-l' : pref.btn === 'xl' ? ' bt-xl' : '')
                    + (pref.layout === 'stack' ? ' stack' : pref.layout === 'side' ? ' side' : '') + (pref.best2 ? ' best2' : '')}
         style={{ '--z': pref.zoom || 1 }}>
      <style>{CSS}</style>
      <div className="shell">

      <a className="skip" href="#results" onClick={e => { e.preventDefault(); const m = document.getElementById('results'); if(m){ m.focus({ preventScroll: true }); m.scrollIntoView(); } }}>Skip to results</a>
      <header className="top">
        <h1>DR finder Plus <span className="ver">ver. {APP_VER}</span></h1>
        <button type="button" className="top-set" onClick={()=>{ setPrefPage(null); setFileMsg(null); setOpenPref(true); }} aria-label="Settings" title="Settings">
          <GearIcon/>
        </button>
      </header>

      <section className="scr" aria-label="Scramble">
        <div className="scr-box">
          <input type="text" value={scr} onChange={e=>setScr(e.target.value)} spellCheck={false}
                 aria-label="Scramble" placeholder="Scramble" autoCapitalize="characters" autoCorrect="off" autoComplete="off"
                 enterKeyHint="search" aria-invalid={!!err} aria-describedby={err ? 'scr-err' : undefined}
                 onKeyDown={e => { if(e.key === 'Enter' && !busy) go(); }}/>
          <button type="button" className={'go' + (busy ? ' stop' : '')} onClick={busy ? stop : () => go()}>
            {busy ? 'Stop' : 'Search'}</button>
          {busy && <div className="prog" role="progressbar" aria-label="Search" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.floor(pct)} style={{width:pct+'%'}}/>}
        </div>
        {/* Random scramble and the history: quiet text buttons under the bar, away from Search */}
        <div className="scr-ln">
          <button type="button" className="rnd-t" disabled={!!busy || rndBusy} onClick={randomScr}
                  title="Random-state scramble (WCA FMC form)">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
              <rect x="3.5" y="3.5" width="17" height="17" rx="3.5"/>
              <circle cx="8.5" cy="8.5" r="1.3" fill="currentColor" stroke="none"/><circle cx="15.5" cy="8.5" r="1.3" fill="currentColor" stroke="none"/>
              <circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none"/>
              <circle cx="8.5" cy="15.5" r="1.3" fill="currentColor" stroke="none"/><circle cx="15.5" cy="15.5" r="1.3" fill="currentColor" stroke="none"/>
            </svg>
            {rndBusy ? 'Random scramble \u2026' : 'Random scramble'}</button>
          <button type="button" className="rnd-t" onClick={()=>setOpenHist(true)} title="Scrambles searched before">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3.5 12a8.5 8.5 0 1 0 2.5-6"/><path d="M3.5 4v4.5H8"/><path d="M12 7.5V12l3 2"/>
            </svg>
            Past scrambles{hist.length > 0 && <span className="n">{hist.length}</span>}</button>
          <div className="scr-st">
            {err ? <span className="err" id="scr-err" role="alert">{err}</span>
                 : busy ? <><span>{nmT(busy)}</span><span className="pc">{Math.floor(pct)}%{etaText()}</span></>
                 : null}
          </div>
        </div>
        {pref.net && A && <div className="scr-net"><CubeNet fl={netFl} col={pref.faceCol}/></div>}
      </section>

      <div className="main">
      <aside className={'panel set' + (setFold ? ' shut' : '')} aria-labelledby="set-h">
        {/* in one column (a phone) the panel folds, so the results are within reach */}
        <h2 id="set-h" className="sr">Search settings</h2>
        <button type="button" className="set-h" aria-expanded={!setFold} aria-controls="set-p" onClick={()=>setSetFold(v=>!v)}>
          Search settings<Chev open={!setFold}/></button>
        <div className="set-in">
        {FAMS.filter(([k]) => famOn[k]).length > 1 && <Seg label="Method family" tabs="set" value={stab} onChange={setStab} options={FAMS.filter(([k]) => famOn[k])}/>}
        {!Object.values(famOn).some(Boolean) && <p className="note">Every method is taken out in Settings (Methods).</p>}

        <div id="set-p" role={FAMS.filter(([k]) => famOn[k]).length > 1 ? 'tabpanel' : undefined}
             aria-labelledby={FAMS.filter(([k]) => famOn[k]).length > 1 ? 'set-t-' + stab : undefined}>
        {stab==='DR' && famOn.DR && <>
        <Route title="DR" flow="EO / wrong-axis EO / EOM → RZP → DR" on={edh || wrongAxis || eoFree}
               open={openDRr} onOpen={()=>setOpenDRr(v=>!v)}>
          {M.edh && <Branch name="EO" on={edh} setOn={setEdh}
                  open={openA} onOpen={()=>setOpenA(v=>!v)}>
            <Stage k="eo" name="EO">
              <Slider label="Max moves" value={eoMax} max={5} color="var(--eo)" onChange={setEO}/>
              <Check on={nissEO} onChange={setNissEO}>NISS EO</Check>
              <Opener label="Details" count={pairEO ? <span className="cnt-s">FB {pairEOMax}</span> : 'default'} onClick={()=>setOpenEO('dr')}/>
            </Stage>
            <Stage k="rzp" name="RZP" off={!useRZP}
                   right={<Switch on={useRZP} onChange={setUseRZP} label="RZP"/>}>
              <div className={'stack' + (useRZP ? '' : ' dis')} inert={!(useRZP) ? '' : undefined}>
                <CountSwitch step={stepR} onSet={toStepR}/>
                <div className={byDrm(rzpDrm) ? 'drm-off' : ''}>
                {stepR
                  ? <Slider label="Moves in step" value={rzpS} max={2} color="var(--rzp)" plus onChange={setRzpS} show={byDrm(rzpDrm) ? () => 'by DRM' : undefined}/>
                  : <Slider label="Max moves" value={rzpMax} max={7} color="var(--rzp)" onChange={setRZP} show={byDrm(rzpDrm) ? () => 'by DRM' : undefined}/>}
                </div>
                <Opener label="NISS" count={nissSum(rzpBefore, rzpBy, rzpByLen, rzpByN, rzpDuring, armSw)} onClick={()=>setOpenRzpD(true)}/>
                <Opener label="Triggers" count={<>{trg.filter(Boolean).length+'/'+trg.length}{drmNote(rzpDrm)}</>} onClick={()=>setOpenTrg('dr')}/>
              </div>
            </Stage>
          </Branch>}
          {M.ar && <Branch name="AR" on={arOn} setOn={setArOn}
                  open={openAr} onOpen={()=>setOpenAr(v=>!v)}>
            {/* the EO: the EO branch's (EDH) settings, or its own */}
            <Stage k="eo" name="EO">
              <Check on={arEoX.same} onChange={arEoX.setSame} help="sameEoAr">Same as EDH</Check>
              <Slider label="Max moves" value={arE.max} max={5} color="var(--eo)" onChange={arE.setMax}/>
              <Check on={arE.niss} onChange={arE.setNiss}>NISS EO</Check>
              <Opener label="Details" count={arE.pair ? <span className="cnt-s">FB {arE.pairMax}</span> : 'default'} onClick={()=>setOpenEO('ar')}/>
            </Stage>
            <Stage k="rzp" name="AR">
              <CountSwitch step={arStep} onSet={toStepAr}/>
              {arStep
                ? <Slider label="Moves in step" value={arS} max={3} color="var(--rzp)" plus onChange={setArS}/>
                : <Slider label="Max moves" value={arMax} max={7} color="var(--rzp)" onChange={setArMax}/>}
              <Check on={arBefore} onChange={setArBefore} help="arNiss">NISS before</Check>
              <Check on={arDuring} onChange={setArDuring}>NISS during</Check>
            </Stage>
          </Branch>}
          {M.wa && <Branch name="wrong-axis" on={wrongAxis} setOn={setWrongAxis}
                  open={openB} onOpen={()=>setOpenB(v=>!v)}>
            <Stage k="eo" name="wrong-axis EO">
              <Slider label="Max moves" value={waEo} max={2} color="var(--eo)" onChange={setWaEOv}/>
            </Stage>
            <Stage k="rzp" name="RZP" off={!waRzpOn} right={<Switch on={waRzpOn} onChange={setWaRzpOn} label="wrong-axis RZP"/>}>
              <div className={'stack' + (waRzpOn ? '' : ' dis')} inert={!(waRzpOn) ? '' : undefined}>
              <CountSwitch step={stepW} onSet={toStepW}/>
              <div className={byDrm(waRzpDrm) ? 'drm-off' : ''}>
              {stepW
                ? <Slider label="Moves in step" value={waRzpS} max={2} color="var(--rzp)" plus onChange={setWaRzpS} show={byDrm(waRzpDrm) ? () => 'by DRM' : undefined}/>
                : <Slider label="Max moves" value={waRzp} max={4} color="var(--rzp)" onChange={setWaRZPv} show={byDrm(waRzpDrm) ? () => 'by DRM' : undefined}/>}
              </div>
              <Opener label="Triggers" count={<>{waTrg.filter(Boolean).length + '/' + waTrg.length}{drmNote(waRzpDrm)}</>} onClick={()=>setOpenWaT(true)}/>
              </div>
            </Stage>
          </Branch>}
          {M.ef && <Branch name="EO-free" on={eoFree} setOn={setEoFree}
                  open={openC} onOpen={()=>setOpenC(v=>!v)}>
            <Stage k="eo" name="EOM">
              <Slider label="Max moves" value={efEom} max={2} color="var(--eo)" onChange={setEfEom}/>
            </Stage>
            <Stage k="rzp" name="RZP">
              <CountSwitch step={stepF} onSet={toStepF}/>
              <div className={byDrm(efRzpDrm) ? 'drm-off' : ''}>
              {stepF
                ? <Slider label="Moves in step" value={efRzpS} max={2} color="var(--rzp)" plus onChange={setEfRzpS} show={byDrm(efRzpDrm) ? () => 'by DRM' : undefined}/>
                : <Slider label="Max moves" value={efRzp} max={4} color="var(--rzp)" onChange={setEfRzp} show={byDrm(efRzpDrm) ? () => 'by DRM' : undefined}/>}
              </div>
              <Opener label="Triggers" count={<>{efTT.filter(Boolean).length+'/'+efTT.length}{drmNote(efRzpDrm)}</>} onClick={()=>setOpenEF(true)}/>
            </Stage>
          </Branch>}
          <Stage k="dr" name="DR">
            <Slider label="Max moves" value={drMax} max={12} color="var(--dr)" onChange={setDR}/>
            <Opener label="Details" count={[drPerOn && 'step ' + (drPerSame ? drPer : 'by route'), spanOn && 'RZP +' + span]
                      .filter(Boolean).join(', ') || 'off'} onClick={()=>setOpenDrD(true)}/>
            <Opener label="HTR subsets" count={<span className="cnt-s">{(subOn ? subCount + ' moves' : 'moves off') + ', ' + qtCount}</span>}
                    onClick={()=>{ setQtFam('dr'); setDview('sub'); setOpenSub(true); }}/>
            <Opener label="DR-breaking" count={BRK_OPTS.filter(([k]) => brkT[k]).map(([, n]) => n).join(', ') || 'none'}
                    sw={{ on: brkOn, onChange: setBrkOn }} onClick={()=>setOpenBrk(true)}/>
          </Stage>
        </Route>
        </>}

        {stab==='Xs' && famOn.Xs && (
        <Route title="DR-Xs" flow="Slice EO → RZP-Xs → DR-Xs" on={on.fe1s || on.fe2s || on.fe3s}
               open={openXs} onOpen={()=>setOpenXs(v=>!v)}>
          {M.xsSe && <Branch name="Slice EO" on={xsOnR} setOn={setXsOnR}
                  open={xsOpenS} onOpen={()=>setXsOpenS(v=>!v)}>
          <Stage k="eo" name="Slice EO">
            <Slider label="Max moves" value={xsSeo} max={2} color="var(--eo)" onChange={setXsSeo}/>
            <Opener label="Details" onClick={()=>setOpenSeo(true)}
                    count={<span className="cnt-s">{[xsSeoNiss ? 'NISS' : 'no NISS',
                      xsSeoNiss && xsSnOn ? 'NISS ' + xsSn : null, xsSmOn ? 'mis ' + xsSm : null].filter(Boolean).join(', ')}</span>}/>
          </Stage>
          <Stage k="rzp" name="RZP-Xs" off={!xsRzpOn} right={<Switch on={xsRzpOn} onChange={setXsRzpOn} label="RZP-Xs"/>}>
            <div className={'stack' + (xsRzpOn ? '' : ' dis')} inert={!(xsRzpOn) ? '' : undefined}>
            <CountSwitch step={xsRzpStep} onSet={toXsStep}/>
            <div className={byDrm(xsRzpDrm) ? 'drm-off' : ''}>
            {xsRzpStep
              ? <Slider label="Moves in step" value={xsRzpS} max={2} color="var(--rzp)" plus onChange={setXsRzpS} show={byDrm(xsRzpDrm) ? () => 'by DRM' : undefined}/>
              : <Slider label="Max moves" value={xsRzp} max={4} color="var(--rzp)" onChange={setXsRzp} show={byDrm(xsRzpDrm) ? () => 'by DRM' : undefined}/>}
            </div>
            <div className={xsOnR ? '' : 'dis'} inert={!(xsOnR) ? '' : undefined}><Check on={xsRzpNiss} onChange={setXsRzpNiss}>NISS during</Check></div>
            <Opener label="Triggers" onClick={()=>setOpenXsT(true)}
                    count={<>{(xsTrgE.filter(Boolean).length + xsFeE.filter(Boolean).length) + '/' + (xsTrgE.length + xsFeE.length)}{drmNote(xsRzpDrm)}</>}/>
            </div>
          </Stage>
          </Branch>}
          {M.xsCo && <Branch name="CO" on={xsCoOn} setOn={setXsCoOn}
                  open={xsOpenC} onOpen={()=>setXsOpenC(v=>!v)}>
          <Stage k="eo" name="CO">
            <Slider label="Max moves" value={xsCoMax} max={5} color="var(--eo)" onChange={setXsCoMax}/>
            <Check on={xsCoNiss} onChange={setXsCoNiss}>NISS CO</Check>
          </Stage>
          </Branch>}
          <Stage k="dr" name="DR-Xs">
            {['fe1s','fe2s','fe3s'].map(g=>(
              <div key={g} className={'fam'+(on[g]?'':' off')} role="group" aria-label={LABEL[g]}>
                <div className="fam-hd"><span>{LABEL[g]}</span>
                  <Switch on={on[g]} onChange={v=>setOn({...on,[g]:v})} label={LABEL[g]}/></div>
                {xsDrPer
                  ? <Slider label="Moves in step" value={xsDrS[g]} max={9} color="var(--dr)" plus
                            onChange={v=>setXsDrS(o=>({...o,[g]:v}))}/>
                  : <Slider label="Max moves" value={lim[g]} max={CAP[g]} color="var(--dr)"
                            onChange={v=>setLim({...lim,[g]:v})}/>}
              </div>))}
            <div className={xsOnR ? '' : 'dis'} inert={!(xsOnR) ? '' : undefined}>{spanOpener('xs')}</div>
          </Stage>
          <Stage k="dr" name="DR">
            <Seg label="Limit by" small value={xsFixMode} onChange={setXsFixMode}
                 options={[['len','max'],['plus','shortest +n']]}/>
            {xsFixMode === 'len'
              ? <Slider label="Max moves" value={xsFixLen} max={7} color="var(--dr)" onChange={v=>setXsFixLen(Math.max(3, v))}/>
              : <>
                  <Slider label="Moves over the shortest" value={xsFixPlus} max={2} color="var(--dr)" plus onChange={setXsFixPlus}/>
                  <Check on={xsFixSep} onChange={setXsFixSep} help="perSide">Per side (NISS)</Check>
                </>}
            {qtOpener('xs')}
          </Stage>
        </Route>)}

        {stab==='zc' && famOn.zc && (
        <Route title="DR-0cXe" flow="EO / Shiftable EO → RZP → DR-0cXe" on={on["0c2e"] || on["0c4e"] || on["0c8e"]}
               open={openZc} onOpen={()=>setOpenZc(v=>!v)}>
          {M.zcEo && <Branch name="EO" on={zcEoOn} setOn={setZcEoOn}
                  open={zcOpenE} onOpen={()=>setZcOpenE(v=>!v)}>
            <Stage k="eo" name="EO">
              <Check on={zcEoX.same} onChange={zcEoX.setSame} help="sameEo">Same as DR</Check>
              <Slider label="Max moves" value={zcE.max} max={5} color="var(--eo)" onChange={zcE.setMax}/>
              <Check on={zcE.niss} onChange={zcE.setNiss}>NISS EO</Check>
              <Opener label="Details" count={zcE.pair ? <span className="cnt-s">FB {zcE.pairMax}</span> : 'default'} onClick={()=>setOpenEO('zc')}/>
            </Stage>
            <RzpStage r={zcRE} eoTop={zcE.max} onTrg={()=>setOpenTrg('zce')} onNiss={()=>setOpenNiss('zce')}/>
          </Branch>}
          {M.zcSh && <Branch name="Shiftable EO" on={zcShOn} setOn={setZcShOn}
                  open={zcOpenS} onOpen={()=>setZcOpenS(v=>!v)}>
            <Stage k="eo" name="Shiftable EO">
              <Slider label="Max moves" value={zcSh} max={2} color="var(--eo)" onChange={setZcSh}/>
              <Check on={zcShNiss} onChange={setZcShNiss}>NISS during</Check>
            </Stage>
            <RzpStage r={zcRS} eoTop={zcSh} wMax={4} onTrg={()=>setOpenTrg('zcs')} onNiss={()=>setOpenNiss('zcs')}/>
          </Branch>}
          <Stage k="dr" name="DR-0cXe">
            {['0c2e','0c4e','0c8e'].map(g=>(
              <div key={g} className={'fam'+(on[g]?'':' off')} role="group" aria-label={LABEL[g]}>
                <div className="fam-hd"><span>{LABEL[g]}</span>
                  <Switch on={on[g]} onChange={v=>setOn({...on,[g]:v})} label={LABEL[g]}/></div>
                <Slider label="Max moves" value={lim[g]} max={CAP[g]} color="var(--dr)"
                        onChange={v=>setLim({...lim,[g]:v})}/>
              </div>))}
            <div className={zcOnR ? '' : 'dis'} inert={!(zcOnR) ? '' : undefined}>{spanOpener('zc')}</div>
          </Stage>
          <Stage k="dr" name="DR">
            <Seg label="Limit by" small value={zcDrMode} onChange={setZcDrMode}
                 options={[['len','max'],['plus','shortest +n']]}/>
            {zcDrMode === 'len'
              ? <Slider label="Max moves" value={zcDrLen} max={8} color="var(--dr)" onChange={v=>setZcDrLen(Math.max(1, v))}/>
              : <>
                  <Slider label="Moves over the shortest" value={zcDrPlus} max={2} color="var(--dr)" plus onChange={setZcDrPlus}/>
                  <Check on={zcDrSep} onChange={setZcDrSep} help="perSide">Per side (NISS)</Check>
                  <Check on={zcDrTrig} onChange={setZcDrTrig} help="zcTrig">Prefer triggers</Check>
                </>}
            {qtOpener('zc')}
          </Stage>
        </Route>)}

        {stab==='ps' && famOn.ps && (
        <Route title="pseudo DR" flow="EO or EO-0s8d → RZP → pseudo DR" on={on.pseudo}
               open={openPs} onOpen={()=>setOpenPs(v=>!v)}>
          {M.psEo && <Branch name="EO" on={psLaneN} setOn={setPsLaneN}
                  open={psOpenN} onOpen={()=>setPsOpenN(v=>!v)}>
            <Stage k="eo" name="EO">
              <Check on={psEoX.same} onChange={psEoX.setSame} help="sameEo">Same as DR</Check>
              <Slider label="Max moves" value={psE.max} max={5} color="var(--eo)" onChange={psE.setMax}/>
              <Check on={psE.niss} onChange={psE.setNiss}>NISS EO</Check>
              <Opener label="Details" count={psE.pair ? <span className="cnt-s">FB {psE.pairMax}</span> : 'default'} onClick={()=>setOpenEO('ps')}/>
            </Stage>
            <RzpStage r={psRN} eoTop={psE.max} onTrg={()=>setOpenTrg('psn')} onNiss={()=>setOpenNiss('psn')}/>
          </Branch>}
          {M.ps08 && <Branch name="EO-0s8d" on={psLaneZ} setOn={setPsLaneZ}
                  open={psOpenZ} onOpen={()=>setPsOpenZ(v=>!v)}>
            <Stage k="eo" name="EO-0s8d">
              <Slider label="Max moves" value={psEo0} max={2} color="var(--eo)" onChange={setPsEo0}/>
              <Check on={psNiss0} onChange={setPsNiss0}>NISS during</Check>
            </Stage>
            <RzpStage r={psRZ} eoTop={psEo0} wMax={4} onTrg={()=>setOpenTrg('psz')} onNiss={()=>setOpenNiss('psz')}/>
          </Branch>}
          <Stage k="dr" name="pseudo DR">
            <Slider label="Max moves" value={lim.pseudo} max={CAP.pseudo} color="var(--dr)"
                    onChange={v=>setLim({...lim, pseudo:v})}/>
            {spanOpener('ps')}
          </Stage>
          <Stage k="dr" name="DR">
            <Seg label="Limit by" small value={psFixMode} onChange={setPsFixMode}
                 options={[['len','max'],['plus','shortest +n']]}/>
            {psFixMode === 'len'
              ? <Slider label="Max moves" value={psFixLen} max={12} color="var(--dr)" onChange={v=>setPsFixLen(Math.max(4, v))}/>
              : <Slider label="Moves over the shortest" value={psFixPlus} max={6} color="var(--dr)" plus onChange={setPsFixPlus}/>}
            {qtOpener('ps')}
          </Stage>
        </Route>)}

        </div>
        <div className="set-ft">
          <span className="hist-bt">
            <button type="button" className="ghost" disabled={!histN[0]} onClick={()=>histGo(-1)}
                    title="Undo: back to the settings before the last change (Ctrl+Z)" aria-label="Undo the last settings change">
              <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M7.5 5 3.5 9l4 4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/><path d="M3.8 9h8.2a4.5 4.5 0 0 1 0 9H9" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/></svg></button>
            <button type="button" className="ghost" disabled={!histN[1]} onClick={()=>histGo(1)}
                    title="Redo: forward again (Ctrl+Shift+Z)" aria-label="Redo the settings change">
              <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M12.5 5l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/><path d="M16.2 9H8a4.5 4.5 0 0 0 0 9h3" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/></svg></button>
          </span>
          <button type="button" className="ghost" onClick={()=>{ setFileMsg(null); setOpenPre(true); }}>Presets / Export</button>
          <button type="button" className="ghost" onClick={resetAll}>Reset defaults</button>
        </div>
        </div>
      </aside>

      <main id="results" tabIndex={-1} aria-labelledby="res-h">
        <h2 id="res-h" className="sr">Results</h2>
        <div className="res-bar">
          <Seg label="Results" tabs="res" value={tab==='opt'?'opt':'list'} onChange={setTab}
               options={[['opt','Best solutions'],['list','All results']]}/>
        </div>
        <div id="res-p" role="tabpanel" aria-labelledby={'res-t-' + (tab === 'opt' ? 'opt' : 'list')}>
        {tab==='opt' && <div className={'bgrid' + (pref.best2 ? ' two' : '')}><div className="bgrid-in">
          {/* two columns run top to bottom (EDH, wrong-axis DR, EO-free, ...), the break where
              the two halves are about the same height */}
          <div className={'bfam' + (reading ? ' rding' : '')} data-reading={reading || undefined} aria-busy={reading}>
          {groups.map(g => g.all.length
            ? <Fragment key={g.id}>{Best({ id: g.id, name: g.name, g: g, stale: drStale && staleNote })}</Fragment>
            : <Empty key={g.id} name={g.name}
                     msg={(busy && (!raw || raw.n === 0 || drPartial)) || (raw && !(g.own ? verbAr : verb)) ? '\u2026'
                          : raw ? (drStale && staleNote ? 'Old settings' : 'No solution') : 'Not searched'}/>)}
          </div>

          {/* each family's ways in on their own, like DR's routes */}
          <div className="bfam">
          {xsOn && [['s', xsOnR, 'DR-Xs'], ['c', xsCoOn, 'CO first']].map(([l, o, nm]) => o && (
            xsBy[l] && xsBy[l].all.length
            ? <Fragment key={l}>{Best({ id: 'xs' + l, name: nm, g: xsBy[l], stale: xsStale && staleNote })}</Fragment>
            : <Empty key={l} name={nm} msg={busy && !xsFinished ? '\u2026'
                                      : !xsSearched ? 'Not searched' : 'No solution'}/>))}
          </div>

          <div className="bfam">
          {on.pseudo && [['n', psLaneN, 'pseudo DR'], ['z', psLaneZ, 'EO-0s8d']].map(([l, o, nm]) => {
            if(!o) return null;
            const q = psBy[l];
            return q && !(capOf('ps') && q.total > capOf('ps'))
            ? <section className="rcard" key={l}>
                <div className="rcard-hd"><h2>{nmT(nm)}</h2>
                  <span className="best"><b>{q.total}</b><span className="sr"> moves</span></span></div>
                {psStale && staleNote && <p className="stat">Old settings</p>}
                <SolCard pref={prefR} q={q} onCopy={copyQA('ps' + l, q)} copied={cpOf('ps' + l)} {...allFOf('ps' + l, q)}/>
              </section>
            : <Empty key={l} name={nm} msg={!(res && res.pseudo) ? (busy ? '\u2026' : 'Not searched')
                                          : q ? overMsg(capOf('ps')) : 'No solution'}/>; })}
          </div>

          <div className="bfam">
          {zcOn && zcOnR && [['e', zcEoOn, 'DR-0cXe'], ['s', zcShOn, 'Shiftable EO']].map(([l, o, nm]) => o && (
            zcRoute && zcRoute[l] && zcRoute[l].all.length
            ? <Fragment key={l}>{Best({ id: 'zc' + l, name: nm, g: zcRoute[l], stale: zcStale && staleNote })}</Fragment>
            : <Empty key={l} name={nm} msg={busy && (!zcDone || !(zcRoute && zcRoute.__fin)) ? '\u2026' : !zcSearched ? 'Not searched'
                                           : !(zcRoute && zcRoute.__fin) ? 'Not finished' : 'No solution'}/>))}
          </div>
        </div></div>}

        {tab!=='opt' && <div className="ltab"><Seg label="Results of" tabs="lst" value={ltab} onChange={setLtab} options={FAMS}/></div>}
        {tab!=='opt' && <div id="lst-p" role="tabpanel" aria-labelledby={'lst-t-' + ltab}>
        {ltab==='DR' && List({ goals: ['DR'], name: 'DR' })}
        {ltab==='Xs' && List({ goals: ['fe1s','fe2s','fe3s'], name: 'DR-Xs' })}
        {ltab==='ps' && List({ goals: ['pseudo'], name: 'pseudo DR' })}
        {ltab==='zc' && List({ goals: ['0c2e','0c4e','0c8e'], name: 'DR-0cXe' })}
        </div>}
        </div>
      </main>
      </div>
      </div>

      {askRe && !anyDlg && (
      <Dialog ask onClose={()=>setNoRe(staleKey)} title={'Search ' + Object.entries(staleOf).filter(([, v]) => v)
        .map(([k]) => nmT(({ dr:'DR', xs:'DR-Xs', ps:'pseudo DR', zc:'DR-0cXe' })[k])).join(', ') + ' again?'}>
        <div className="ask-bt">
          {/* to the setting that turns this question off (Settings > Search) */}
          <button type="button" className="ask-set" aria-label="Settings: Ask to search again"
                  title="Settings: Ask to search again" onClick={()=>{ setPrefPage('Search'); setOpenPref(true); }}><GearIcon size={18}/></button>
          <button type="button" className="ghost" onClick={()=>setNoRe(staleKey)}>No</button>
          <button type="button" className="go small" data-first onClick={()=>go(staleOf)}>Yes</button>
        </div>
      </Dialog>)}

      {openPref && (
      <Dialog onClose={()=>setOpenPref(false)} title={<>{prefPage != null
              ? <span className="pref-crumb"><button type="button" className="ghost pref-back" onClick={()=>setPrefPage(null)}><span aria-hidden="true">&lsaquo; </span>Settings</button>{prefPage}</span>
              : <span>Settings</span>}</>} cls="pref" page={prefPage}
        actions={<><button type="button" className="ghost" onClick={()=>setPref(prefPage && PREF_KEYS[prefPage]
              ? Object.fromEntries(PREF_KEYS[prefPage].map(k => [k, PREF_DEF[k]])) : { ...PREF_DEF })}>Default</button></>}>
            {prefPage == null && (<div className="pref-home">
              {PREF_PAGES.map(([k]) => (
                <button type="button" key={k} className="pref-go" onClick={()=>setPrefPage(k)}>
                  <span className="pg-n">{k}</span><span className="pg-c"><Chev/></span></button>))}
            </div>)}
            {prefPage == null && fileSec('settings')}
            {prefPage === 'Names' && (<>
            <PSec title="Families">
              <div className="prow col"><span>DR-Xs</span>
                <Seg label="DR-Xs" small raw value={NAMES.xs} onChange={v=>setPref({ nameXs: v })}
                     options={NAME_OPTS.xs.map(n => [n, n])}/></div>
              <div className="prow col"><span>pseudo DR</span>
                <Seg label="pseudo DR" small raw value={NAMES.ps} onChange={v=>setPref({ namePs: v })}
                     options={NAME_OPTS.ps.map(n => [n, n])}/></div>
              <div className="prow col"><span>AR (EO → AR → DR)</span>
                <Seg label="AR (EO → AR → DR)" small raw value={NAMES.ar} onChange={v=>setPref({ nameAr: v })}
                     options={NAME_OPTS.ar.map(n => [n, n])}/></div>
            </PSec>
            <PSec title="DRM">
              <div className="prow col"><span>Corners and edges</span>
                <Seg label="Corners and edges" small raw value={pref.drmOrder === 'ec' ? 'ec' : 'ce'} onChange={v=>setPref({ drmOrder: v })}
                     options={[['ce','4c4e (XcYe)'],['ec','4e4c (YeXc)']]}/></div>
            </PSec>
            <PSec title="Slice EO">
              <div className="prow col"><span>Slice EO</span>
                <Seg label="Slice EO" small raw value={pref.seoName} onChange={v=>setPref({ seoName: v })}
                     options={[['Slice EO','Slice EO'],['sEO','sEO']]}/></div>
              <div className="prow col"><span>misoriented Slice EO</span>
                <Seg label="misoriented Slice EO" small raw value={pref.misName} onChange={v=>setPref({ misName: v })}
                     options={[['misoriented Slice EO','misoriented Slice EO'],['misoriented sEO','misoriented sEO'],
                               ['mis-sEO','mis-sEO']]}/></div>
            </PSec>
            </>)}
            {prefPage === 'Recon' && (<>
            {/* the recon of a sample as the settings write it, kept in view while they change;
                the lines a change touched light up */}
            <div className="prev-wrap">
              <div className="prev-hd">
                <Seg label="Preview" small raw inline value={prevS} onChange={setPrevS}
                     options={RECON_SAMPLES.map(([k, n]) => [k, nmT(n)])}/></div>
              <ReconPreview id={prevS} f={{ ...prefR, scr: "R' U' F ... R' U' F" }}/></div>

            <PSec title="Comments">
              <div className="prow"><span>Comment mark</span>
                <input type="text" className="pin" value={pref.mark} maxLength={4} aria-label="Comment mark"
                       onChange={e=>setR({ mark: e.target.value })}/></div>
              <Check on={pref.markSp !== false} onChange={v=>setR({ markSp: v })}>Space after mark</Check>
              <Check on={pref.comma !== false} onChange={v=>setR({ comma: v })} help="comma">Commas between parts</Check>
              <Check on={!!pref.lower} onChange={v=>setR({ lower: v })}>Lower-case labels</Check>
            </PSec>

            <PSec title="Move count">
              <div className="prow col"><span>Count</span>
                <Seg label="Count" small value={pref.count} onChange={v=>setR({ count: v })}
                     options={[['total','total'],['step','step'],['both','step/total'],['none','off']]}/></div>
              <div className={'sub-set' + (pref.count === 'none' ? ' dis' : '')} inert={(pref.count === 'none') ? '' : undefined}>
                <Check on={pref.paren} onChange={v=>setR({ paren: v })}>Count in ( )</Check>
                <div className={pref.count === 'total' ? 'dis' : ''} inert={(pref.count === 'total') ? '' : undefined}>
                  <Check on={!!pref.cancelN} onChange={v=>setR({ cancelN: v }, prevS === 'sh' ? null : 'ps')} help="cancelN">Cancellations as 8-1</Check></div></div>
            </PSec>

            <PSec title="Lines">
              <div className="prow"><span className="chk-l"><span>Empty step</span><Help k="empty" name="Empty step"/></span>
                <input type="text" className="pin" value={pref.empty == null ? '.' : pref.empty} maxLength={4}
                       aria-label="Empty step" onChange={e=>setR({ empty: e.target.value })}/></div>
              <Check on={pref.rzpOwn !== false} onChange={v=>setR({ rzpOwn: v })} help="rzpOwn">RZP on own line</Check>
              <div className={'sub-set' + (pref.rzpOwn !== false ? ' dis' : '')} inert={(pref.rzpOwn !== false) ? '' : undefined}>
                <Check on={!!pref.rzpComma} onChange={v=>setR({ rzpComma: v })} help="rzpComma">Comma after RZP</Check></div>
              <div className={'sub-set prow' + (pref.rzpOwn !== false ? '' : ' dis')} inert={!(pref.rzpOwn !== false) ? '' : undefined}><span>Named</span>
                <Seg label="Named" small raw inline value={pref.rzpLab || 'rzp'} onChange={v=>setR({ rzpLab: v })}
                     options={[['cls','DR-4c4e'],['rzp','RZP'],['rzpcls','RZP 4c4e']]}/></div>
              <Check on={pref.htrLine} onChange={v=>setR({ htrLine: v })} help="htrLine">Split finish at HTR</Check>
              <div className="prow"><span>Last line</span>
                <Seg label="Last line" small raw inline value={pref.finLab === 'solved' ? 'solved' : 'finish'} onChange={v=>setR({ finLab: v })}
                     options={[['finish','finish'],['solved','solved']]}/></div>
            </PSec>

            <PSec title="EO axes">
              {EO_AX_ROWS.map(([k, name, lab, smp]) => {
                const ax = /\u2192/.test(lab) ? 'RL\u2192FB' : /\((\w+)/.exec(lab)[1];
                return (<div className="prow col" key={k}><span>{name}</span>
                  <Seg label={name} small raw value={pref[k] || 'off'} onChange={v=>setR({ [k]: v }, prevS === smp ? null : smp)}
                       options={[['off','off'],['ax',ax],['axis',ax + '-axis'],['paren','(' + ax + ')']]}/>
                  {k === 'axSEO' && <div className={'sub-set' + (pref.axSEO && pref.axSEO !== 'off' ? '' : ' dis')} inert={!(pref.axSEO && pref.axSEO !== 'off') ? '' : undefined}>
                    <Check on={pref.seoSlice !== false} onChange={v=>setR({ seoSlice: v }, 'xs')}>Slice name (E-slice)</Check></div>}
                  {k === 'axSH' && <div className={'sub-set prow' + (pref.axSH && pref.axSH !== 'off' ? '' : ' dis')} inert={!(pref.axSH && pref.axSH !== 'off') ? '' : undefined}><span>Axes</span>
                    <Seg label="Axes" small raw inline value={pref.shAxW || 'both'} onChange={v=>setR({ shAxW: v }, 'sh')}
                         options={[['both','RL\u2192FB'],['from','RL'],['to','FB']]}/></div>}
                </div>); })}
            </PSec>

            <PSec title="EO lines">
              <Check on={pref.seoXsYd !== false} onChange={v=>setR({ seoXsYd: v }, 'xs')}>Slice EO: EO-XsYd</Check>
              <div className="prow col"><span>Shiftable EO</span>
                <Seg label="Shiftable EO" small raw value={pref.shLab || 'xs'} onChange={v=>setR({ shLab: v }, 'sh')}
                     options={[['xs','EO-XsXd'],['name','Shiftable EO'],['both','Shiftable EO (EO-XsXd)']]}/></div>
              <div className={pref.rzpOwn !== false && pref.rzpLab !== 'rzp' ? '' : 'dis'} inert={!(pref.rzpOwn !== false && pref.rzpLab !== 'rzp') ? '' : undefined}
                   title="Shows on an RZP line of its own, named by its class">
                <Check on={pref.zeroF} onChange={v=>setR({ zeroF: v }, 'ef')} help="zeroF">EO-free: 0fs / 0fd</Check></div>
              <Check on={pref.efTrgName !== false} onChange={v=>setR({ efTrgName: v }, 'ef')} help="efTrgName">EO-free: trigger name</Check>
              <p className="fam-ex"><code>{eoLabel('EO (UD)', pref)}</code><br/><code>{eoLabel('sEO 0s4d (FB, E-slice)', pref)}</code><br/><code>{eoLabel('EO-2s2d (RL\u2192FB)', pref)}</code></p>
            </PSec>

            <PSec title="DR lines">
              <Seg label="DR line" small value={pref.drWord || 'space'} onChange={v=>setR({ drWord: v })}
                   options={[['space','DR 4b2 2e'],['dr','DR'],['sub','HTR subset'],['both','both']]}/>
              <Check on={!!pref.drAx} onChange={v=>setR({ drAx: v })}>DR axis</Check>
              <Check on={!!pref.drNoE} onChange={v=>setR({ drNoE: v })}>No edge count</Check>
              <Check on={pref.fixName === true} onChange={v=>setR({ fixName: v }, 'xs')} help="fixName">DR-Xs: "slice fix"</Check>
              <p className="fam-ex"><code>{drLabel('DR (FB, 4a1,4e)', pref)}</code></p>
            </PSec>

            <PSec title={nmT('DR-Xs, pseudo DR and DR-0cXe lines')}>
              <Check on={pref.famSub !== false} onChange={v=>setR({ famSub: v }, prevS === 'ps' || prevS === 'sh' ? null : 'xs')}>HTR subset</Check>
              <Check on={!!pref.famCF} onChange={v=>setR({ famCF: v }, prevS === 'ps' || prevS === 'sh' ? null : 'xs')} help="cf">Colour and face</Check>
              <div className={'prow' + (pref.famSub === false ? ' dis' : '')} inert={(pref.famSub === false) ? '' : undefined}><span>{nmT('DR-Xs')}</span>
                <Seg label={nmT('DR-Xs')} small inline value={pref.xsStyle === 'short' ? 'short' : 'name'} onChange={v=>setR({ xsStyle: v }, 'xs')}
                     options={[['name','DR-1s' + sepOf(pref) + '4b2'],['short','4b2-1s']]}/></div>
              <p className="fam-ex"><code>{famLabel('DR-1s (FB, 4b2, layer UD)', pref)}</code><br/>
                <code>{famLabel('pseudo DR (FB, 4b2, layer UD)', pref)}</code></p>
            </PSec>

            <PSec title="Layout">
              <Check on={!!pref.scrLine} onChange={v=>setR({ scrLine: v })}>Scramble in Copy recon</Check>
              <Check on={pref.align} onChange={v=>setR({ align: v })}>Align comments</Check>
              <Check on={pref.full} onChange={v=>setR({ full: v })}>Whole solution line</Check>
              <div className={'sub-set' + (pref.full ? '' : ' dis')} inert={!(pref.full) ? '' : undefined}>
                <Check on={pref.fullCount} onChange={v=>setR({ fullCount: v })}>with its move count</Check></div>
            </PSec>
            </>)}
            {prefPage === 'Display' && (<>
            <PSec title="Appearance">
              <div className="prow"><span>Theme</span>
                <Seg label="Theme" small inline value={pref.theme} onChange={v=>setPref({ theme: v })}
                     options={[['dark','dark'],['light','light']]}/></div>
              <div className="prow"><span>Text size</span>
                <Seg label="Text size" small inline value={pref.size} onChange={v=>setPref({ size: v })}
                     options={[['s','small'],['m','normal'],['l','large']]}/></div>
              <div className="prow"><span>Button size</span>
                <Seg label="Button size" small inline value={pref.btn || 'm'} onChange={v=>setPref({ btn: v })}
                     options={[['m','normal'],['l','large'],['xl','larger']]}/></div>
              <div className="prow"><span>Object size</span>
                <span className="zrow">
                  <input type="range" min={70} max={150} step={1} aria-label="Object size"
                         value={Math.round((pref.zoom || 1) * 100)}
                         onChange={e=>setPref({ zoom: +e.target.value / 100 })}/>
                  <span className="zval">{Math.round((pref.zoom || 1) * 100)}%</span>
                  <button type="button" className="ghost" onClick={()=>setPref({ zoom: 1 })}>Default</button>
                </span></div>
              <div className="prow"><span>Layout</span>
                <Seg label="Layout" small inline value={pref.layout} onChange={v=>setPref({ layout: v })}
                     options={[['auto','auto'],['side','side by side'],['stack','one column']]}/></div>
            </PSec>
            <PSec title="Best solutions">
              <Check on={pref.others !== false} onChange={v=>setPref({ others: v })} help="others">Other solutions</Check>
              <Check on={!!pref.best2} onChange={v=>setPref({ best2: v })} help="best2">Two columns (wide screens)</Check>
              <Check on={pref.solLine !== false} onChange={v=>setPref({ solLine: v })} help="solLine">Solution line and Copy solution</Check>
              <Check on={!!pref.frShow} onChange={v=>setPref({ frShow: v })} help="frShow">FR subsets in All results</Check>
            </PSec>
            <PSec title="(?) notes">
              <Check on={pref.helpOn !== false} onChange={v=>setPref({ helpOn: v })} aria="(?) notes">Show</Check>
              <div className={'prow' + (pref.helpOn !== false ? '' : ' dis')} inert={!(pref.helpOn !== false) ? '' : undefined}><span>Language</span>
                <Seg label="Language" small raw inline value={pref.helpLang === 'ja' ? 'ja' : 'en'} onChange={v=>setPref({ helpLang: v })}
                     options={[['en','English'],['ja','日本語']]}/></div>
            </PSec>
            <PSec title="Cube net">
              <Check on={!!pref.net} onChange={v=>setPref({ net: v })} aria="Cube net">Show</Check>
              <div className="prow"><span>Colours</span>
                <button type="button" className="ghost" onClick={()=>setPref({ faceCol: { ...PREF_DEF.faceCol } })}>Default</button></div>
              {'UFRLBD'.split('').map(fc => {
                const cur = (pref.faceCol || PREF_DEF.faceCol)[fc];
                return (<div className="prow" key={fc}><span>{fc}</span>
                  <span className="swr" role="radiogroup" aria-label={fc + ' face colour'} onKeyDown={roveKey}>
                    {Object.keys(CUBE_COL).map(c => (
                      <button type="button" key={c} role="radio" aria-checked={cur === c} aria-label={c} tabIndex={cur === c ? 0 : -1}
                              title={c} className={'sw-c' + (cur === c ? ' on' : '')} style={{ '--sc': CUBE_COL[c] }}
                              onClick={()=>setPref({ faceCol: { ...(pref.faceCol || PREF_DEF.faceCol), [fc]: c } })}/>))}
                  </span></div>); })}
              <div className="net-prev"><CubeNet fl={A ? A.facelets('') : null} col={pref.faceCol}/></div>
            </PSec>
            </>)}
            {prefPage === 'Methods' && (<>
            {[['DR', [['edh', 'EO (EDH)'], ['ar', 'AR'], ['wa', 'wrong-axis'], ['ef', 'EO-free']]],
              ['DR-Xs', [['xsSe', 'Slice EO'], ['xsCo', 'CO first']]],
              ['pseudo DR', [['psEo', 'EO'], ['ps08', 'EO-0s8d']]],
              ['DR-0cXe', [['zcEo', 'EO'], ['zcSh', 'Shiftable EO']]]].map(([fam, ms]) => (
              <PSec key={fam} title={nmT(fam)}>
                {ms.map(([k, l]) => <Check key={k} on={M[k]} onChange={v=>setPref({ meth: { ...M, [k]: v } })}>{nmT(l)}</Check>)}
              </PSec>))}
            </>)}
            {prefPage === 'Search' && (<>
            <PSec title="Finish">
              <div className="prow"><span className="chk-l"><span>Max moves of a solution</span><Help k="maxSol" name="Max moves of a solution"/></span>
                <span className="maxsol">
                  <NumIn min={10} max={40} label="Max moves of a solution" placeholder="∞"
                         value={capOf() || null}
                         onCommit={v=>{ const c = v >= 10 && v <= 40 ? v : 0; setPref({ maxSolF: { dr: c, xs: c, ps: c, zc: c } }); }}/>
                  <button type="button" className={'ghost' + (capOf() ? '' : ' on')}
                          onClick={()=>setPref({ maxSolF: { dr: 0, xs: 0, ps: 0, zc: 0 } })}>no limit</button>
                </span></div>
            </PSec>
            <PSec title="Step limits">
              <Check on={!!pref.limPlus} onChange={v=>setPref({ limPlus: v })} help="limPlus">+1 on every step limit</Check>
            </PSec>
            <PSec title="After a change">
              <Check on={pref.askRe !== false} onChange={v=>setPref({ askRe: v })} help="askRe">Ask to search again</Check>
            </PSec>
            </>)}
      </Dialog>)}

      {openXsT && (
      <Dialog onClose={()=>setOpenXsT(false)} title={<>{nmT('DR-Xs triggers')}</>} cls="pref" many
        actions={<><button type="button" className="ghost" onClick={()=>{setXsTrg(TRG.map(()=>true)); setXsFeTrg(A.XS_FE_TRIGGERS.map(()=>true));}}>All</button>
            <button type="button" className="ghost" onClick={()=>{setXsTrg(TRG.map(()=>false)); setXsFeTrg(A.XS_FE_TRIGGERS.map(()=>false));}}>None</button>
            <button type="button" className="ghost" onClick={()=>{setXsTrg(null); setXsFeTrg(null); ctlXs.reset();}}>Default</button></>}>
            <DrmHd ctl={ctlXs}/>
            <h3>DR triggers</h3>
            <TrgRows trg={xsTrgE} set={setXsTrg} lim={ctlXs.lim} sub/>
            <h3>{nmT('DR-Xs triggers')}</h3>
            {A && <GroupRows sub trg={xsFeE} set={setXsFeTrg} lim={ctlXs.lim}
                       items={A.XS_FE_TRIGGERS.map((t, i) => ({ label: t, drm: A.XS_FE_CLASS[i], n: nMoves(t) }))}/>}
      </Dialog>)}

      {openHist && (
      <Dialog onClose={()=>setOpenHist(false)} title={<>Past scrambles</>}
        actions={<>{hist.length > 0 && <button type="button" className="ghost" onClick={()=>{
              if(window.confirm('Remove all ' + hist.length + ' past scrambles?')) histSet(() => []); }}>Clear all</button>}</>}>
            {hist.length ? (
            <ul className="hist">
              {hist.map(x => (
              <li key={x.s}>
                <button type="button" className={'hs' + (x.s === scr.trim().replace(/\s+/g, ' ') ? ' cur' : '')}
                        onClick={()=>{ setScr(x.s); setOpenHist(false); }} title="Put this scramble in the box">
                  <code>{x.s}</code><small>{histTime(x.t)}</small>
                </button>
                <button type="button" className="hx" aria-label={'Remove ' + x.s} title="Remove"
                        onClick={e=>{ const d = e.currentTarget.closest('[role=dialog]'); histSet(h => h.filter(y => y.s !== x.s)); if(d) d.focus(); say('Removed'); }}>
                  <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/></svg></button>
              </li>))}
            </ul>)
            : <p className="hist-e">None yet</p>}
      </Dialog>)}

      {openEO && (
      <Dialog onClose={()=>setOpenEO(false)} title={<>{nmT({ dr:'EO details', ar:'AR: EO details', ps:'pseudo DR: EO details', zc:'DR-0cXe: EO details' }[openEO])}</>}
        actions={<><button type="button" className="ghost" onClick={()=>{eoD.setPair(true);eoD.setPairMax(4);eoD.setN68(N68());}}>Default</button></>}>
            <Check on={eoD.pair} onChange={eoD.setPair} help="eoDet">FB-type EO</Check>
            {eoD.pair && <Slider label="Max moves" value={eoD.pairMax} max={5}
                               color="var(--eo)" onChange={eoD.setPairMax}/>}
            <div className="nis-sec"/>
            <div className={eoD.niss ? '' : 'dis'} inert={!(eoD.niss) ? '' : undefined}>
              <Check on={eoD.n68[6]} onChange={v=>eoD.setN68({ ...eoD.n68, 6: v })} help="niss6">NISS 6EO</Check>
              <Check on={eoD.n68[8]} onChange={v=>eoD.setN68({ ...eoD.n68, 8: v })} help="niss8">NISS 8EO</Check>
            </div>
      </Dialog>)}

      {openRzpD && (
      <Dialog onClose={()=>setOpenRzpD(false)} title={<>DR: NISS</>}
        actions={<><button type="button" className="ghost" onClick={()=>{ setRzpBefore(true); setRzpBy('all'); setRzpByLen(3); setRzpByN(50); setRzpDuring(false);
              setArmSw(false); setArmMode('sub7'); setArmPct(30); setArmThr({}); setArmForce({}); }}>Default</button></>}>
            <NissBox before={rzpBefore} setBefore={setRzpBefore} by={rzpBy} setBy={setRzpBy} len={rzpByLen} setLen={setRzpByLen}
                     n={rzpByN} setN={setRzpByN} during={rzpDuring} setDuring={setRzpDuring}
                     cnt={rzpBy === 'count' ? cntOf({ kind: 'eo', max: eoMax, niss: nissEO, pair: pairEO ? pairEOMax : 0, n68: niss68 }) : null}/>
            <div className="nis-sec"/>
            <Check on={armSw} onChange={setArmSw} help="armSw">ARM + pairs switch</Check>
            <div className={'prow' + (armSw ? '' : ' dis')} inert={!(armSw) ? '' : undefined}><span>Rule</span>
              <Seg label="Rule" small value={armMode} options={[['sub7','sub-7 rate'],['table','table'],['custom','custom']]}
                   onChange={m => { if(m === 'custom' && !Object.keys(armThr).length && A)
                       setArmThr(armThr30);          // the custom rule starts from sub-7 rate 30 %
                     setArmMode(m); }}/></div>
            <div className={'prow' + (armSw && armMode === 'sub7' ? '' : ' dis')} inert={!(armSw && armMode === 'sub7') ? '' : undefined}><span className="chk-l"><span>Min sub-7</span><Help k="armPct" name="Min sub-7"/></span>
              <span className="zrow">
                <input type="range" min={0} max={100} step={5} aria-label="Min sub-7"
                       value={armPct} onChange={e=>setArmPct(+e.target.value)}/>
                <span className="zval">{armPct}%</span>
              </span></div>
            {(() => {
              // the classes of the selected DR triggers, in the order of the trigger list; each is a
              // row that opens to its table
              const classes = [...new Set(TRGDRM.filter((c, i) => trg[i]))];
              const arName = k => drmT('AR-' + k[0] + 'c' + k[1] + 'e');
              const custom = armMode === 'custom';
              const cellsOf = cls => A ? [...A.SUB7].filter(([k]) => k.startsWith(cls + '|'))
                .map(([k, v]) => { const [, arm, pr] = k.split('|'); return { arm, p: +pr, v }; }) : [];
              const thrOfC = (cls, arm) => { const n = armThrE[cls + '|' + arm]; return n == null ? -1 : n; };
              const passes = (cls, c) => custom ? (thrOfC(cls, c.arm) >= 0 && c.p >= thrOfC(cls, c.arm))
                : armMode === 'sub7' ? c.v >= armPct
                : (() => { const R = A && A.ARM_RULES[cls]; if(!R) return true;
                           return c.p >= R.all || (R.by[c.p] || []).includes(c.arm); })();
              // a class can be set to switch always / never, whatever its ARM and pairs, on top of
              // the rule (which stays as it was for the classes left to it)
              const forceOf = cls => armForce[cls] || 'rule';
              const setForce = (list, v) => { if(v !== 'rule') setArmSw(true);
                setArmForce(o => { const q = { ...o };
                  for(const c of list){ if(v === 'rule') delete q[c]; else q[c] = v; } return q; }); };
              const sumOf = cls => { const f = armForce[cls]; if(f) return f;
                const cs = cellsOf(cls), y = cs.filter(c => passes(cls, c)).length;
                return y === cs.length ? 'always' : !y ? 'never' : y + ' of ' + cs.length + ' switch'; };
              const tableOf = cls => {
                const cells = cellsOf(cls);
                const pairs = [...new Set(cells.map(c => c.p))].sort((x, y) => y - x);
                const rate = (arm, p) => { const c = cells.find(x => x.arm === arm && x.p === p); return c ? c.v : null; };
                // custom: each ARM sits in the row of its threshold (it switches at that many pairs
                // or more), or in "never" below 0 pairs; it is dragged to another row to change it
                const arms = [...new Set(cells.map(c => c.arm))]
                  .sort((x, y) => Math.max(...cells.filter(c => c.arm === y).map(c => c.v)) - Math.max(...cells.filter(c => c.arm === x).map(c => c.v)));
                const thr = arm => thrOfC(cls, arm);
                const rows = [...pairs, -1];
                const setThr = (arm, n) => setArmThr(o => ({ ...(Object.keys(o).length ? o : armThr30), [cls + '|' + arm]: n }));
                // the row under the pointer (the dragged chip itself sits under it, so look through it)
                const rowAt = e => { const td = document.elementsFromPoint(e.clientX, e.clientY)
                    .find(el => el.matches && el.matches('td[data-thr]'));
                  return td && td.dataset.cls === cls ? +td.dataset.thr : null; };
                const chip = (arm, at) => { const k = cls + '|' + arm, d = armDrag && armDrag.k === k ? armDrag : null;
                  const v = at >= 0 ? rate(arm, at) : null;
                  return <button type="button" aria-pressed={armSel === k} className={'arm-c arm-b' + (d && d.moved ? ' drag' : '')}
                    aria-label={arName(arm) + (at >= 0 ? ', switches at ' + at + ' pairs or more' : ', never switches') + '. Arrow keys move it.'}
                    style={d && d.moved ? { transform: 'translate(' + d.dx + 'px,' + d.dy + 'px)' } : undefined}
                    onKeyDown={e => { const r = rows.indexOf(at);
                      if(e.key === 'ArrowUp' && r > 0){ e.preventDefault(); step(arm, r - 1, '.arm-b'); }
                      if(e.key === 'ArrowDown' && r < rows.length - 1){ e.preventDefault(); step(arm, r + 1, '.arm-b'); } }}
                    onPointerDown={e => { if(e.button) return; try{ e.currentTarget.setPointerCapture(e.pointerId); }catch(_){}
                      setArmDrag({ k, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0, moved: false, over: at }); }}
                    onPointerMove={e => { if(!d) return; const dx = e.clientX - d.x0, dy = e.clientY - d.y0;
                      setArmDrag({ ...d, dx, dy, moved: d.moved || Math.hypot(dx, dy) > 5, over: rowAt(e) }); }}
                    onPointerUp={e => { if(!d) return; const to = d.moved ? rowAt(e) : null;
                      setArmDrag(null); if(!d.moved) setArmSel(o => o === k ? null : k); if(to != null && to !== at) setThr(arm, to); }}
                    onPointerCancel={() => setArmDrag(null)}>{arName(arm)}{v != null && <> <i>{v.toFixed(1)}%</i></>}</button>; };
                // a chip with its Up / Down buttons once pressed; the focus goes with it to its new row
                const step = (arm, r, what) => { setThr(arm, rows[r]); const q = '[data-arm="' + cls + '|' + arm + '"] ' + what;
                  setTimeout(() => { const el = document.querySelector(q) ; if(el) (el.disabled ? el.parentElement.querySelector('.arm-b') : el).focus(); }, 0); };
                const picked = (arm, at) => { const r = rows.indexOf(at), k = cls + '|' + arm;
                  return <span key={arm} className="arm-pk" data-arm={k}>{chip(arm, at)}{armSel === k && <>
                    <button type="button" className="ghost up" disabled={r <= 0} aria-label={'Move ' + arName(arm) + ' up'} onClick={() => step(arm, r - 1, '.up')}><span aria-hidden="true">↑</span></button>
                    <button type="button" className="ghost dn" disabled={r >= rows.length - 1} aria-label={'Move ' + arName(arm) + ' down'} onClick={() => step(arm, r + 1, '.dn')}><span aria-hidden="true">↓</span></button></>}</span>; };
                return custom ? (
                  <table className="arm-t">
                    <thead><tr><th scope="col">pairs</th><th scope="col">switches at this many pairs or more</th></tr></thead>
                    <tbody>{rows.map(pr => (
                      <tr key={pr}><td>{pr >= 0 ? pr : 'never'}</td>
                        <td data-thr={pr} data-cls={cls} className={armDrag && armDrag.moved && armDrag.k.startsWith(cls + '|') && armDrag.over === pr ? 'arm-over' : ''}>
                          {arms.filter(a => thr(a) === pr).map(a => picked(a, pr))}</td></tr>))}</tbody>
                  </table>) : (
                  <table className="arm-t">
                    <thead><tr><th scope="col">pairs</th><th scope="col">switch</th><th scope="col">do not switch</th></tr></thead>
                    <tbody>{pairs.map(pr => {
                      const row = cells.filter(c => c.p === pr).sort((x, y) => y.v - x.v);
                      const yes = row.filter(c => passes(cls, c)), no = row.filter(c => !passes(cls, c));
                      const list = l => l.map(c => <span className="arm-c" key={c.arm}>{arName(c.arm)} <i>{c.v.toFixed(1)}%</i></span>);
                      return (<tr key={pr}><td>{pr}</td>
                        <td>{!no.length ? <b>always</b> : !yes.length ? <b>never</b> : list(yes)}</td>
                        <td>{no.length && yes.length ? list(no) : ''}</td></tr>);
                    })}</tbody>
                  </table>); };
              return (<div className={armSw ? '' : 'dimmed'}>
                <div className="arm-hd">
                  <h3 className="arm-h chk-l">Switch rule<Help k="armTbl" name="Switch rule"/></h3>
                  <span className="arm-all" role="group" aria-label="All classes">all
                    <button type="button" className="ghost" onClick={() => setForce(classes, 'rule')}>Rule</button>
                    <button type="button" className="ghost" onClick={() => setForce(classes, 'always')}>Always</button>
                    <button type="button" className="ghost" onClick={() => setForce(classes, 'never')}>Never</button></span>
                </div>
                {classes.map(cls => { const op = !!armOpenC[cls];
                  return (
                  <div key={cls} className="arm-cls">
                    <div className="arm-row">
                      <button type="button" className="opener" aria-expanded={op} onClick={() => setArmOpenC(o => ({ ...o, [cls]: !o[cls] }))}>
                        <span className="mv">{drmT('DR-' + cls)}</span>
                        <span className="cnt">{sumOf(cls)}</span>
                        <Chev open={op}/>
                      </button>
                      <Seg label={'Switch rule, ' + drmT('DR-' + cls)} small value={forceOf(cls)} onChange={v => setForce([cls], v)}
                           options={[['rule', 'Rule'], ['always', 'Always'], ['never', 'Never']]}/>
                    </div>
                    <LazyFold open={op}><div className={'arm-in' + (armForce[cls] ? ' dimmed' : '')}>
                      {tableOf(cls)}
                      {armMode === 'table' && !(A && A.ARM_RULES[cls]) && <p className="note">No rule: always switches</p>}
                    </div></LazyFold>
                  </div>); })}
              </div>);
            })()}
      </Dialog>)}

      {openSub && (() => {
        const dr = qtFam === 'dr';
        const qtO = m => [['min', '≤' + m], ['p2', '≤' + (m + 2)], ['any', 'any']];
        const close = () => { setOpenSub(false); setDview(null); };
        // one value for a set of cells, or null when they differ
        const one = vs => vs.every(v => v === vs[0]) ? vs[0] : null;
        const putQ = (subs, es, all, v) => setQtSub(o => { const q = { ...o };
          for(const n of subs){ for(const e of es) q[n + ',' + e + 'e'] = v; if(all) for(const e of es) q[qtOld(n, e)] = v; }
          return q; });
        const putM = (subs, es, v) => { if(!Number.isFinite(v)) return; setSubLim(o => { const q = { ...o };
          for(const n of subs) for(const e of es) q[n + ',' + e + 'e'] = v; return q; }); };
        const mvCell = (label, lo, hi, on) => dr && (
          <div className={'hq-mv' + (subOn ? '' : ' dimmed')} inert={subOn ? undefined : ''}>
            <CellRange label={label} lo={lo} hi={hi} min={SUB_MIN} max={A.SUB_MAX} onChange={on}/>
            <span className="sub-v">{lo === hi ? lo : lo + '–' + hi}</span>
          </div>);
        return (
      <Dialog onClose={close} title={<>{dr ? 'HTR subsets' : nmT({ xs:'DR-Xs: ', ps:'pseudo DR: ', zc:'DR-0cXe: ' }[qtFam]) + 'QT limits'}</>}
        actions={<><button type="button" className="ghost" onClick={()=>{
              if(dr){ setSubOn(true); setSubLim({...A.SUB_DEF}); }
              setQtSub(QT_DEF()); }}>Default</button></>}>
            {!dr && <>
              <div className="dsec-hd"><span>count<Help k="qtMode" name="QT count"/></span>
                <Seg label="QT count" small value={qtModeF[qtFam]} onChange={v=>setQtModeF(o=>({ ...o, [qtFam]: v }))}
                     options={[['from', 'from ' + nmT(QT_FAM_NAME[qtFam])], ['after', 'after DR']]}/></div>
            </>}
            {dr && <div className="dsec-hd"><span>Moves<Help k="sub" name="HTR subset limits"/></span>
              <Switch on={subOn} onChange={setSubOn} label="HTR subset limits"/></div>}
            <div className="dsec-hd hq-all"><span>QT, all<Help k="qtLim" name="QT limits"/></span>
              <Seg label="QT, all" small value={qtAll} onChange={v=>setQtSub(qtSetAll(v))} options={QT_OPT}/></div>
            <div className="hq">
              <div className={'hq-row hd' + (dr ? '' : ' qo')}><span>HTR subset</span>{dr && <span>moves</span>}<span>QT</span></div>
              {SUB_GROUPS.map(gr => {
                const cells = gr.subs.flatMap(n => gr.e.map(e => [n, e]));
                const mv = cells.map(([n, e]) => A.subLimit(subLim, n, e));
                const lo = Math.min(...mv), hi = Math.max(...mv);
                const qv = one(cells.map(([n, e]) => qtLook(qtSub, n, e)));
                const m = qtMinNE(gr.subs[0], gr.e[0]);
                const multi = gr.e.length > 1, open = !!openSubG[gr.k];
                return (
                <div key={gr.k}>
                  <div className={'hq-row' + (dr ? '' : ' qo')} style={{ '--c': STAGE_C.dr }}>
                    <button type="button" className="opener" aria-expanded={multi ? open : undefined} disabled={!multi}
                            onClick={()=>setOpenSubG(o=>({ ...o, [gr.k]: !o[gr.k] }))}>
                      <span className="mv">{gr.label}</span>
                      {multi && <Chev open={open}/>}
                    </button>
                    {mvCell(gr.label, lo, hi, v => putM(gr.subs, gr.e, v))}
                    <Seg label={'QT, ' + gr.label} small raw value={qv} onChange={v=>putQ(gr.subs, gr.e, true, v)} options={qtO(m)}/>
                  </div>
                  {multi && <LazyFold open={open}>
                    <div className="hq-sub">
                      {gr.e.map(e => { const v = A.subLimit(subLim, gr.subs[0], e), nm = gr.subs.map(n => n + ',' + e + 'e').join('/');
                        return (
                        <div className={'hq-row' + (dr ? '' : ' qo')} key={e} style={{ '--c': STAGE_C.dr }}>
                          <span className="hq-nm">{nm}</span>
                          {mvCell(nm, v, v, x => putM(gr.subs, [e], x))}
                          <Seg label={'QT, ' + nm} small raw value={one(gr.subs.map(n => qtLook(qtSub, n, e)))}
                               onChange={x=>putQ(gr.subs, [e], false, x)} options={qtO(qtMinNE(gr.subs[0], e))}/>
                        </div>); })}
                    </div></LazyFold>}
                </div>); })}
            </div>
      </Dialog>); })()}

      {openDrD && (
      <Dialog onClose={()=>setOpenDrD(false)} title={<>DR details</>} cls="pref det"
        actions={<><button type="button" className="ghost" onClick={()=>{
              setDrPerOn(false); setDrPer(7); setDrPerSame(true); setDrPerR(DRPER_DEF); setSpanOn(false); setSpan(1); }}>Default</button></>}>
            <section>
              <div className="dsec-hd"><h3 className="chk-l">Step limit<Help k="drPer" name="Step limit"/></h3><Switch on={drPerOn} onChange={setDrPerOn} label="Step limit"/></div>
              <div className={drPerOn ? '' : 'dis'} inert={!(drPerOn) ? '' : undefined}>
                <Seg label="Step limit" small value={drPerSame ? 'same' : 'each'} onChange={k=>{
                       if(k === 'each' && drPerSame) setDrPerR({ edh: drPer, ar: drPer, wa: drPer, ef: drPer });
                       setDrPerSame(k === 'same'); }}
                     options={[['same', 'same for all'], ['each', 'by route']]}/>
                {drPerSame
                  ? <Slider label="Max moves from RZP" cap="from RZP" value={drPer} max={10} color="var(--dr)" onChange={v=>setDrPer(Math.max(1, v))}/>
                  : [['edh', 'from RZP'], ['ar', 'from AR'], ['wa', 'from wrong-axis RZP'], ['ef', 'from EO-free RZP']].map(([k, l]) => (
                      <Slider key={k} label={'Max moves ' + l} cap={l} value={drPerR[k]} max={10} color="var(--dr)"
                              onChange={v=>setDrPerR(o=>({ ...o, [k]: Math.max(1, v) }))}/>))}
              </div>
            </section>
            <section>
              <div className="dsec-hd"><h3 className="chk-l">From one RZP<Help k="span" name="From one RZP"/></h3><Switch on={spanOn} onChange={setSpanOn} label="From one RZP"/></div>
              <div className={spanOn ? '' : 'dis'} inert={!(spanOn) ? '' : undefined}>
                <Seg label="From one RZP" value={span} onChange={setSpan} options={[0, 1, 2].map(n => [n, 'shortest +' + n])}/>
              </div>
            </section>
      </Dialog>)}

      {openBrk && (
      <Dialog onClose={()=>setOpenBrk(false)} title={<>DR-breaking</>} cls="pref det"
        actions={<><button type="button" className="ghost" onClick={()=>{ setBrkOn(false); setBrkT(BRK_DEF); }}>Default</button></>}>
            <section>
              <div className="dsec-hd"><h3 className="chk-l">DR-breaking<Help k="brk" name="DR-breaking"/></h3><Switch on={brkOn} onChange={setBrkOn} label="DR-breaking"/></div>
              <div>
                <BrkOpts t={brkT} setT={setBrkT} off={!brkOn}/>
              </div>
            </section>
      </Dialog>)}

      {openPre && (
      <Dialog onClose={()=>setOpenPre(false)} title={<>Presets</>} cls="pref">
            <PSec title="Ready-made">
            {BUILTIN.map(([n, note, mk]) => { const cur = openPre && sameSnap(snapNow(), mk());
              return (
              <div className="prow pre-bi" key={n}>
                <span className="pre-nm">{n}{cur && <span className="pre-cur">in use</span>}
                  <span className="pre-note">{note}</span></span>
                <span className="pre-bt">
                  <button type="button" className="ghost" aria-label={'Load ' + n} onClick={()=>{ loadSnap(mk()); setOpenPre(false); }}>Load</button>
                </span></div>); })}
            </PSec>
            <PSec title="Saved">
            <div className="prow"><input type="text" className="pin wide" value={preName} placeholder="name"
                     aria-label="Preset name" onChange={e=>setPreName(e.target.value)}/>
              <button type="button" className="ghost" disabled={!preName.trim()}
                      onClick={()=>{ savePresets({ ...presets, [preName.trim()]: snapNow() }); setPreName(''); }}>
                Save</button></div>
            {Object.keys(presets).sort().map(n => (
              <div className="prow" key={n}><span>{n}</span>
                <span className="pre-bt">
                  <button type="button" className="ghost" aria-label={'Load ' + n} onClick={()=>{ loadSnap(readS(presets[n]).snap); setOpenPre(false); }}>Load</button>
                  <button type="button" className="ghost" aria-label={'Overwrite ' + n} onClick={()=>{ savePresets({ ...presets, [n]: snapNow() }); say('Overwritten'); }}>Overwrite</button>
                  <button type="button" className="ghost" aria-label={'Delete ' + n} onClick={e=>{ const p = { ...presets }, d = e.currentTarget.closest('[role=dialog]'); delete p[n]; savePresets(p); if(d) d.focus(); say('Deleted'); }}>Delete</button>
                </span></div>))}
            </PSec>
            {fileSec('search')}
      </Dialog>)}

      {openSeo && (
      <Dialog onClose={()=>setOpenSeo(false)} title={<>Slice EO details</>}
        actions={<><button type="button" className="ghost" onClick={()=>{ setXsSeoNiss(true); setXsSnOn(false); setXsSn(1); setXsSmOn(false); setXsSm(1); }}>Default</button></>}>
            <div className="dsec-hd"><h3 className="chk-l">NISS slice EO</h3>
              <Switch on={xsSeoNiss} onChange={setXsSeoNiss} label="NISS slice EO"/></div>
            <div className={'dsec-hd' + (xsSeoNiss ? '' : ' dis')} inert={!(xsSeoNiss) ? '' : undefined}><h3 className="chk-l">NISS slice EO limit<Help k="seoNissLim" name="NISS slice EO limit"/></h3>
              <Switch on={xsSnOn} onChange={setXsSnOn} label="NISS slice EO limit"/></div>
            <div className={xsSeoNiss && xsSnOn ? '' : 'dis'} inert={!(xsSeoNiss && xsSnOn) ? '' : undefined}>
              <Slider label="Max moves" value={xsSn} max={2} color="var(--eo)" onChange={setXsSn} fixed/>
            </div>
            <div className="dsec-hd"><h3 className="chk-l">Misoriented limit<Help k="seoMisLim" name="Misoriented limit"/></h3>
              <Switch on={xsSmOn} onChange={setXsSmOn} label="Misoriented limit"/></div>
            <div className={xsSmOn ? '' : 'dis'} inert={!(xsSmOn) ? '' : undefined}>
              <Slider label="Max moves" value={xsSm} max={2} color="var(--eo)" onChange={setXsSm} fixed/>
            </div>
      </Dialog>)}

      {openSpan && (
      <Dialog onClose={()=>setOpenSpan(false)} title={<>{nmT(({ dr:'DR', xs:'DR-Xs', ps:'pseudo DR', zc:'DR-0cXe' })[openSpan])} details</>}
        actions={<><button type="button" className="ghost" onClick={()=>{ spanSet(openSpan, { on: false, n: 1 }); if(openSpan === 'ps') setPsAfter(7); }}>Default</button></>}>
            <div className="dsec-hd"><h3 className="chk-l">From one {openSpan === 'xs' ? 'RZP-Xs' : 'RZP'}<Help k="span" name="From one RZP"/></h3>
              <Switch on={spanGet(openSpan).on} onChange={v=>spanSet(openSpan, { on: v })} label="From one RZP"/></div>
            <div className={spanGet(openSpan).on ? '' : 'dis'} inert={!(spanGet(openSpan).on) ? '' : undefined}>
              <Seg label="From one RZP" value={spanGet(openSpan).n} onChange={v=>spanSet(openSpan, { n: v })} options={[0, 1, 2, 3].map(n => [n, 'shortest +' + n])}/>
            </div>
            {openSpan === 'ps' && <>
              <div className="dsec-hd"><h3 className="chk-l">From EO<Help k="psAfter" name="From EO"/></h3>
                <Switch on={psAfter > 0} onChange={v=>setPsAfter(v ? 7 : 0)} label="From EO"/></div>
              <div className={psAfter > 0 ? '' : 'dis'} inert={!(psAfter > 0) ? '' : undefined}>
                <Slider label="Moves after the EO" value={psAfter || 7} max={9} min={1} color="var(--dr)" plus onChange={setPsAfter}/>
              </div></>}
      </Dialog>)}

      {openEF && (
      <Dialog onClose={()=>setOpenEF(false)} title={<>EO-free triggers</>} many
        actions={<><button type="button" className="ghost" onClick={()=>setEfTTRaw(EFT.map(()=>true))}>All</button>
            <button type="button" className="ghost" onClick={()=>{ setEfTTRaw(EFT_DEF()); ctlEf.reset(); }}>Default</button>
            <button type="button" className="ghost" onClick={()=>setEfTTRaw(EFT.map(()=>false))}>None</button>
            <button type="button" className="ghost" onClick={()=>{
              const txt = EFT.map((x,j)=> efTT[j]
                ? x.t+'\t'+efF(EF[x.ri].rzp)+'\t'+EF[x.ri].fb+' / '+EF[x.ri].rl : null)
                .filter(Boolean).join('\n');
              try{ copyText(txt); }catch(e){}
            }}>Copy</button></>}>
            <DrmHd ctl={ctlEf}/>
            <GroupRows trg={efTT} set={setEfTTRaw} lim={ctlEf.lim} wide oneDrm
                       items={EFT.map(x => ({ label: x.t, drm: efF(EF[x.ri].rzp), n: nMoves(x.t) }))}/>
      </Dialog>)}

      {openWaT && (
      <Dialog onClose={()=>setOpenWaT(false)} title={<>wrong-axis triggers</>} many
        actions={<><button type="button" className="ghost" onClick={()=>setWaTrg(WAG.map(()=>true))}>All</button>
            <button type="button" className="ghost" onClick={()=>setWaTrg(WAG.map(()=>false))}>None</button>
            <button type="button" className="ghost" onClick={()=>{ setWaTrg(WAG.map(()=>true)); ctlWa.reset(); }}>Default</button>
            <button type="button" className="ghost" onClick={()=>{
              const txt = WAG.map((g,i)=> waTrg[i] ? g.t+'\t'+g.rzp : null).filter(Boolean).join('\n');
              try{ copyText(txt); setCopied(true);
                   setTimeout(()=>setCopied(false),1200); }catch(e){}
            }}>{copied ? 'Copied' : 'Copy'}</button></>}>
            <DrmHd ctl={ctlWa}/>
            <GroupRows trg={waTrg} set={setWaTrg} lim={ctlWa.lim}
                       items={WAG.map(g => ({ label: g.t, drm: g.rzp.replace(/^DR-/, '').split(' ')[0], n: nMoves(g.t), k: g.rzp.replace(/^DR-/, '') }))}/>
      </Dialog>)}

      {nD && (
      <Dialog onClose={()=>setOpenNiss(null)} title={<>{nmT(nD.name)}</>}
        actions={<><button type="button" className="ghost" onClick={()=>{ const r = nD.r; r.setBefore(RZP_DEF.before); r.setBy(RZP_DEF.by);
              r.setByLen(RZP_DEF.byLen); r.setByN(RZP_DEF.byN); r.setNiss(RZP_DEF.niss); }}>Default</button></>}>
            <NissBox before={nD.r.before} setBefore={nD.r.setBefore} by={nD.r.by} setBy={nD.r.setBy} len={nD.r.byLen} setLen={nD.r.setByLen}
                     n={nD.r.byN} setN={nD.r.setByN} during={nD.r.niss} setDuring={nD.r.setNiss}
                     cnt={nD.r.by === 'count' ? cntOf(nD.o) : null}/>
      </Dialog>)}

      {openTrg && (
      <Dialog onClose={()=>setOpenTrg(false)} title={<>{tD.name}</>} many
        actions={<><button type="button" className="ghost" onClick={()=>tD.set(TRG.map(()=>true))}>All</button>
            <button type="button" className="ghost" onClick={()=>tD.set(TRG.map(()=>false))}>None</button>
            <button type="button" className="ghost" onClick={()=>{ tD.set(TRG_DEF()); tD.ctl.reset(); }}>Default</button>
            <button type="button" className="ghost" onClick={()=>{
              const txt = TRG.map((t,i)=> tD.trg[i] ? t+'\t'+TRGDRM[i] : null)
                .filter(Boolean).join('\n');
              try{ copyText(txt); setCopied(true);
                   setTimeout(()=>setCopied(false),1200); }catch(e){}
            }}>{copied ? 'Copied' : 'Copy'}</button></>}>
            <DrmHd ctl={tD.ctl}/>
            <TrgRows trg={tD.trg} set={tD.set} dis={tD.ps ? (i => !PS_CLS.includes(TRGDRM[i])) : null} lim={tD.ctl.lim}/>
      </Dialog>)}
      <div id="drfp-say" className="sr" role="status"/>
    </div>
  );
}

