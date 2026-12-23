// DR finder Plus — the search engine (one self-contained function; the worker runs it from its text)
// ==== engine (bundled) ====
// A plain function, so the same source can also be started inside a Web Worker
// (see callEngine below): the search then runs off the page and the tabs stay usable.
export function __drEngine(){
const C = (()=>{
// ============================================================
// CUBE MODEL for EDH finder
// Edge slots : 0=UF 1=UB 2=UL 3=UR 4=DF 5=DB 6=DL 7=DR 8=FL 9=FR 10=BL 11=BR
// Corner slots: 0=UFR 1=UFL 2=UBL 3=UBR 4=DFR 5=DFL 6=DBL 7=DBR
// Axis ids   : 0 = UD, 1 = RL, 2 = FB
// ============================================================

const MOVES = ['U','U2',"U'",'D','D2',"D'",'R','R2',"R'",'L','L2',"L'",'F','F2',"F'",'B','B2',"B'"];
const MOVE_INV = {U:"U'","U'":'U',U2:'U2',D:"D'","D'":'D',D2:'D2',
  R:"R'","R'":'R',R2:'R2',L:"L'","L'":'L',L2:'L2',
  F:"F'","F'":'F',F2:'F2',B:"B'","B'":'B',B2:'B2'};
const MOVE_FACE = {}; for (const m of MOVES) MOVE_FACE[m] = m[0];
const FACE_AXIS = {U:0,D:0,R:1,L:1,F:2,B:2};
const MOVE_AXIS = {}; for (const m of MOVES) MOVE_AXIS[m] = FACE_AXIS[m[0]];
const AXIS_NAME = ['U/D','R/L','F/B'];
const AXIS_KEY  = ['UD','RL','FB'];

// amount: 1 = cw, 2 = half, 3 = ccw
const MOVE_AMT = {}; for (const m of MOVES) MOVE_AMT[m] = m.length===1?1:(m[1]==='2'?2:3);
function mkMove(face, amt){ return face + (amt===1?'':(amt===2?'2':"'")); }

// ---------- edge move table (permutation + per-axis flips) ----------
const MT = {
  U:  {cy:[[0,2,1,3]],    fFB:[],         fUD:[0,2,1,3],  fRL:[]},
  U2: {cy:[[0,1],[2,3]],  fFB:[],         fUD:[],         fRL:[]},
  D:  {cy:[[4,7,5,6]],    fFB:[],         fUD:[4,7,5,6],  fRL:[]},
  D2: {cy:[[4,5],[6,7]],  fFB:[],         fUD:[],         fRL:[]},
  F:  {cy:[[0,9,4,8]],    fFB:[0,9,4,8],  fUD:[],         fRL:[]},
  F2: {cy:[[0,4],[8,9]],  fFB:[],         fUD:[],         fRL:[]},
  B:  {cy:[[1,10,5,11]],  fFB:[1,10,5,11],fUD:[],         fRL:[]},
  B2: {cy:[[1,5],[10,11]],fFB:[],         fUD:[],         fRL:[]},
  L:  {cy:[[2,8,6,10]],   fFB:[],         fUD:[],         fRL:[2,8,6,10]},
  L2: {cy:[[2,6],[8,10]], fFB:[],         fUD:[],         fRL:[]},
  R:  {cy:[[3,11,7,9]],   fFB:[],         fUD:[],         fRL:[3,11,7,9]},
  R2: {cy:[[3,7],[9,11]], fFB:[],         fUD:[],         fRL:[]},
  "U'":{cy:[[0,3,1,2]],   fFB:[],         fUD:[0,3,1,2],  fRL:[]},
  "D'":{cy:[[4,6,5,7]],   fFB:[],         fUD:[4,6,5,7],  fRL:[]},
  "F'":{cy:[[0,8,4,9]],   fFB:[0,8,4,9],  fUD:[],         fRL:[]},
  "B'":{cy:[[1,11,5,10]], fFB:[1,11,5,10],fUD:[],         fRL:[]},
  "L'":{cy:[[2,10,6,8]],  fFB:[],         fUD:[],         fRL:[2,10,6,8]},
  "R'":{cy:[[3,9,7,11]],  fFB:[],         fUD:[],         fRL:[3,9,7,11]},
};
// EPERM[mv][p] = source slot (content of src goes to p)
const EPERM = {}, EFLIP = {};  // EFLIP[mv][axis] = Uint8Array(12) applied at destination
for (const mv of MOVES){
  const src = new Int8Array(12); for(let i=0;i<12;i++) src[i]=i;
  for (const cy of MT[mv].cy){
    if (cy.length===4){ const [i,j,k,l]=cy; src[j]=i; src[k]=j; src[l]=k; src[i]=l; }
    else { const [i,j]=cy; src[j]=i; src[i]=j; }
  }
  EPERM[mv]=src;
  const f=[new Uint8Array(12),new Uint8Array(12),new Uint8Array(12)];
  for(const p of MT[mv].fUD) f[0][p]=1;
  for(const p of MT[mv].fRL) f[1][p]=1;
  for(const p of MT[mv].fFB) f[2][p]=1;
  EFLIP[mv]=f;
}

// ---------- facelets (only used to derive corner tables) ----------
// U(0-8) R(9-17) F(18-26) D(27-35) L(36-44) B(45-53)
const SM = {
  U:   [[6,0,2,8],[7,3,1,5],[18,36,45,9],[19,37,46,10],[20,38,47,11]],
  U2:  [[6,2],[8,0],[7,1],[5,3],[18,45],[9,36],[19,46],[10,37],[20,47],[11,38]],
  "U'":[[6,8,2,0],[7,5,1,3],[18,9,45,36],[19,10,46,37],[20,11,47,38]],
  D:   [[29,35,33,27],[28,32,34,30],[26,17,53,44],[15,51,42,24],[25,16,52,43]],
  D2:  [[29,33],[27,35],[28,34],[30,32],[26,53],[44,17],[15,42],[24,51],[25,52],[43,16]],
  "D'":[[29,27,33,35],[28,30,34,32],[26,44,53,17],[15,24,42,51],[25,43,52,16]],
  F:   [[18,20,26,24],[19,23,25,21],[8,15,27,38],[9,29,44,6],[7,12,28,41]],
  F2:  [[18,26],[20,24],[19,25],[21,23],[8,27],[15,38],[9,44],[29,6],[7,28],[12,41]],
  "F'":[[18,24,26,20],[19,21,25,23],[8,38,27,15],[9,6,44,29],[7,41,28,12]],
  B:   [[45,47,53,51],[46,50,52,48],[2,36,33,17],[11,0,42,35],[1,39,34,14]],
  B2:  [[45,53],[47,51],[46,52],[48,50],[2,33],[17,36],[11,42],[0,35],[1,34],[14,39]],
  "B'":[[45,51,53,47],[46,48,52,50],[2,17,33,36],[11,35,42,0],[1,14,34,39]],
  R:   [[9,11,17,15],[10,14,16,12],[8,45,35,26],[20,2,51,29],[5,48,32,23]],
  R2:  [[9,17],[11,15],[10,16],[12,14],[8,35],[26,45],[20,51],[2,29],[5,32],[23,48]],
  "R'":[[9,15,17,11],[10,12,16,14],[8,26,35,45],[20,29,51,2],[5,23,32,48]],
  L:   [[38,44,42,36],[37,41,43,39],[6,24,33,47],[18,27,53,0],[3,21,30,50]],
  L2:  [[38,42],[36,44],[37,43],[39,41],[6,33],[47,24],[18,53],[0,27],[3,30],[50,21]],
  "L'":[[38,36,42,44],[37,39,43,41],[6,47,33,24],[18,0,53,27],[3,50,30,21]],
};
// corner slot -> 3 facelets, ordered so index 0 is the U/D facelet
const CF = [
  [ 8,  9, 20], // 0 UFR : U R F
  [ 6, 18, 38], // 1 UFL : U F L
  [ 0, 36, 47], // 2 UBL : U L B
  [ 2, 45, 11], // 3 UBR : U B R
  [29, 26, 15], // 4 DFR : D F R
  [27, 44, 24], // 5 DFL : D L F
  [33, 53, 42], // 6 DBL : D B L
  [35, 17, 51], // 7 DBR : D R B
];
const FACELET_FACE = f => Math.floor(f/9);                 // 0U 1R 2F 3D 4L 5B
const FACELET_AXIS = f => [0,1,2,0,1,2][FACELET_FACE(f)];
// SLOT_AXES[p][j] = axis of the j-th facelet of slot p
const SLOT_AXES = CF.map(t => t.map(FACELET_AXIS));
// IDX[axis][p] = index within slot p's triple whose facelet lies on that axis
const IDX = [0,1,2].map(a => CF.map((t,p)=> SLOT_AXES[p].indexOf(a)));

function faceletApply(st, mv){
  const r = st.slice();
  for (const cy of SM[mv]){
    if (cy.length===4){ const [a,b,c,d]=cy; r[b]=st[a]; r[c]=st[b]; r[d]=st[c]; r[a]=st[d]; }
    else { const [a,b]=cy; r[b]=st[a]; r[a]=st[b]; }
  }
  return r;
}
// CPERM[mv][p] = source slot, CTW[mv][p] = twist added at destination p
const CPERM = {}, CTW = {};
{
  const solved = []; for(let i=0;i<54;i++) solved.push(i);
  // colour of facelet index in solved state = its face
  const homeSet = CF.map(t => t.map(FACELET_FACE).slice().sort((a,b)=>a-b).join(','));
  for (const mv of MOVES){
    const st = faceletApply(solved, mv);   // st[p] = facelet that now sits at position p
    const cp = new Int8Array(8), tw = new Int8Array(8);
    for (let p=0;p<8;p++){
      const cols = CF[p].map(f => FACELET_FACE(st[f]));
      const key = cols.slice().sort((a,b)=>a-b).join(',');
      const piece = homeSet.indexOf(key);
      cp[p] = piece;
      // rotation: home sticker j of `piece` sits at slot index (j+tw)%3
      // slot index 0 of p currently holds colour cols[0]; find its home index in piece
      const homeCols = CF[piece].map(FACELET_FACE);
      const j = homeCols.indexOf(cols[0]);
      tw[p] = (0 - j + 3) % 3;   // (j + tw) % 3 === 0
    }
    CPERM[mv]=cp; CTW[mv]=tw;
  }
}

// ---------- state ----------
function initState(){
  return {
    ep:new Int8Array([0,1,2,3,4,5,6,7,8,9,10,11]),
    eo:[new Uint8Array(12),new Uint8Array(12),new Uint8Array(12)], // by axis
    cp:new Int8Array([0,1,2,3,4,5,6,7]),
    co:new Uint8Array(8),   // rotation; equals orientation wrt UD axis
  };
}
function applyMove(s, mv){
  const es=EPERM[mv], fl=EFLIP[mv], cs=CPERM[mv], ct=CTW[mv];
  const ep=new Int8Array(12), eo=[new Uint8Array(12),new Uint8Array(12),new Uint8Array(12)];
  for(let p=0;p<12;p++){ const q=es[p]; ep[p]=s.ep[q];
    eo[0][p]=s.eo[0][q]^fl[0][p]; eo[1][p]=s.eo[1][q]^fl[1][p]; eo[2][p]=s.eo[2][q]^fl[2][p]; }
  const cp=new Int8Array(8), co=new Uint8Array(8);
  for(let p=0;p<8;p++){ const q=cs[p]; cp[p]=s.cp[q]; co[p]=(s.co[q]+ct[p])%3; }
  return {ep,eo,cp,co};
}
function applySeq(s, mvs){ let r=s; for(const m of mvs) r=applyMove(r,m); return r; }
// (a phone writes the turn mark as ’ and the like: all read as ')
const scrTokens = t => String(t).replace(/[’‘‛`´′]/g, "'").trim().split(/\s+/).filter(Boolean);
function parseScramble(t){ return scrTokens(t).filter(m=>MOVES.includes(m)); }
// what a scramble holds that is not one of the 18 moves (x, u, U'F, ...)
function badTokens(t){ return scrTokens(t).filter(m=>!MOVES.includes(m)); }
// the face (0U 1R 2F 3D 4L 5B) whose colour each of the 54 stickers shows after the moves,
// in the order U(0-8) R(9-17) F(18-26) D(27-35) L(36-44) B(45-53), each face read row by row
function faceletsOf(seq){
  let st = []; for(let i = 0; i < 54; i++) st.push(i);
  for(const mv of seq) if(SM[mv]) st = faceletApply(st, mv);
  return st.map(FACELET_FACE);
}
function invertSeq(m){ return [...m].reverse().map(x=>MOVE_INV[x]); }

// ---------- derived properties ----------
// slice pieces / positions for each axis (slice perpendicular to that axis)
const SLICE = [ [8,9,10,11], [0,1,4,5], [2,3,6,7] ]; // UD->E, RL->M, FB->S
const IN_SLICE = [0,1,2].map(a=>{ const s=new Uint8Array(12); for(const p of SLICE[a]) s[p]=1; return s; });

function badEdges(s, axis){ let n=0; const e=s.eo[axis]; for(let p=0;p<12;p++) n+=e[p]; return n; }
function eoSolved(s, axis){ const e=s.eo[axis]; for(let p=0;p<12;p++) if(e[p]) return false; return true; }

// corner orientation wrt axis d at slot p
function coAxis(s, d, p){ return ((IDX[d][s.cp[p]] + s.co[p]) - IDX[d][p] + 6) % 3; }
function badCorners(s, d){ let n=0; for(let p=0;p<8;p++) if(coAxis(s,d,p)!==0) n++; return n; }
// DR edges: number of misplaced pieces relative to slice(d)  (0,2,4,6,8)
function badDrEdges(s, d){
  const inS=IN_SLICE[d]; let out=0;
  for(const p of SLICE[d]) if(!inS[s.ep[p]]) out++;
  return out*2;
}
function drm(s, d){ return {e:badDrEdges(s,d), c:badCorners(s,d)}; }
function isDR(s, d){ return badDrEdges(s,d)===0 && badCorners(s,d)===0; }

// ARM for DR axis d with third axis f (f = the axis that is neither d nor the EO axis)
function arm(s, d, f){
  let c=0;
  for(let p=0;p<8;p++){
    const j = (IDX[d][s.cp[p]] + s.co[p]) % 3;    // slot index holding the d-coloured sticker
    if (SLOT_AXES[p][j] === f) c++;
  }
  let e=0; const inD=IN_SLICE[d];
  for(const p of SLICE[f]) if(inD[s.ep[p]]) e++;
  return {e,c};
}

return {faceletsOf,MOVES,MOVE_INV,MOVE_FACE,FACE_AXIS,MOVE_AXIS,AXIS_NAME,AXIS_KEY,MOVE_AMT,mkMove,EPERM,EFLIP,SLOT_AXES,IDX,CPERM,CTW,initState,applyMove,applySeq,parseScramble,badTokens,invertSeq,SLICE,IN_SLICE,badEdges,eoSolved,coAxis,badCorners,badDrEdges,drm,isDR,arm,SM};
})();

const H = (()=>{
// HTR corner subset classification (corner permutation only, in a UD-domino frame)
// corner slots 0=UFR 1=UFL 2=UBL 3=UBR 4=DFR 5=DFL 6=DBL 7=DBR

const FACT=[1,1,2,6,24,120,720,5040,40320];
// The rank adds up, over the slots, how many later slots hold a smaller piece.  For the
// first four that is the piece less the smaller ones before it, for the last four it is
// read off the four alone: so each half has a table by its four pieces.
let RK_A=null, RK_B=null;
function permIndex(p){
  const a=p[0], b=p[1], c=p[2], d=p[3], e=p[4], f=p[5], g=p[6], h=p[7];
  if((a|b|c|d|e|f|g|h)&~7) return permIndex0(p);
  if(!RK_A){ RK_A=new Uint16Array(4096); RK_B=new Uint8Array(4096);
    for(let i=0;i<4096;i++){ const q=[i&7,i>>3&7,i>>6&7,i>>9&7]; let u=0, v=0;
      for(let x=0;x<4;x++){ let n=q[x], m=0; for(let y=0;y<x;y++) if(q[y]<q[x]) n--; for(let y=x+1;y<4;y++) if(q[y]<q[x]) m++;
        u+=n*FACT[7-x]; v+=m*FACT[3-x]; }
      RK_A[i]=u; RK_B[i]=v; } }
  return RK_A[a|b<<3|c<<6|d<<9]+RK_B[e|f<<3|g<<6|h<<9];
}
function permIndex0(p){          // Lehmer code rank of an 8-permutation
  let r=0;
  for(let i=0;i<8;i++){ let c=0; for(let j=i+1;j<8;j++) if(p[j]<p[i]) c++; r+=c*FACT[7-i]; }
  return r;
}
function indexPerm(idx){
  const avail=[0,1,2,3,4,5,6,7], p=new Int8Array(8);
  for(let i=0;i<8;i++){ const f=FACT[7-i]; const k=Math.floor(idx/f); idx%=f; p[i]=avail[k]; avail.splice(k,1); }
  return p;
}
function compose(a,b){ const r=new Int8Array(8); for(let i=0;i<8;i++) r[i]=a[b[i]]; return r; }

// corner permutation induced by each domino move (perm[p] = source slot)
const DOMINO_MOVES = ['U','U2',"U'",'D','D2',"D'",'R2','L2','F2','B2'];
const HALF_MOVES   = ['U2','D2','R2','L2','F2','B2'];
const CPM = {};
for(const m of C.MOVES){
  const s = C.applySeq(C.initState(), [m]);
  CPM[m] = Int8Array.from(s.cp);   // cp[p] = piece at p  == source slot
}
function applyPerm(p, m){ return compose(p, CPM[m]); }   // (p ∘ move)

// ---- reachable corner permutations of the domino group ----
// ---- QT distance to HTR corners (half turns free, U/D quarter turns cost 1) ----
function buildQT(){
  const QT = new Int8Array(40320).fill(-1);
  // H = half-turn corner group
  const H=[]; { const seen=new Set(); let q=[new Int8Array([0,1,2,3,4,5,6,7])]; seen.add(permIndex(q[0]));
    while(q.length){ const nq=[]; for(const p of q) for(const m of HALF_MOVES){ const r=applyPerm(p,m); const i=permIndex(r);
      if(!seen.has(i)){ seen.add(i); nq.push(r);} } q=nq; }
    for(const i of seen) H.push(i); }
  let frontier=[]; for(const i of H){ QT[i]=0; frontier.push(indexPerm(i)); }
  let d=0;
  while(frontier.length){
    d++;
    const next=[];
    for(const p of frontier){
      for(const m of ['U',"U'",'D',"D'"]){
        let r=applyPerm(p,m);
        // then close under free half turns
        const stack=[r];
        while(stack.length){
          const x=stack.pop(); const xi=permIndex(x);
          if(QT[xi]>=0) continue;
          QT[xi]=d; next.push(x);
          for(const h of HALF_MOVES) stack.push(applyPerm(x,h));
        }
      }
    }
    frontier=next;
  }
  return {QT,H};
}
// tetrads
const TETRAD = new Int8Array([0,1,0,1,1,0,1,0]); // A={0,2,5,7} B={1,3,4,6}
function tetradN(p){ let k=0; for(let i=0;i<8;i++) if(TETRAD[i]===0 && TETRAD[p[i]]===1) k++; return 2*k; }
function badPositions(p){ const r=[]; for(let i=0;i<8;i++) if(TETRAD[i]!==TETRAD[p[i]]) r.push(i); return r; }

const AXIS_SIDE = [ // slot -> side (0/1) for UD, RL, FB
  [0,0,0,0,1,1,1,1],   // U=0 D=1
  [0,1,1,0,0,1,1,0],   // R=0 L=1
  [0,0,1,1,0,0,1,1],   // F=0 B=1
];
function distTriple(p){
  const bad = badPositions(p);
  const t=[];
  for(let a=0;a<3;a++){ let k=0; for(const q of bad) if(AXIS_SIDE[a][q]===0) k++; t.push(Math.min(k,bad.length-k)); }
  t.sort((x,y)=>x-y); return t.join('');
}

return {permIndex,indexPerm,DOMINO_MOVES,HALF_MOVES,buildQT,tetradN,badPositions,distTriple};
})();

// the moves of one coordinate value side by side: index value * NM + move
function flatMoves(t, size, mul = 1){
  const n = t.length, o = new Int32Array(size * n);
  for(let k = 0; k < n; k++){ const u = t[k]; for(let x = 0; x < size; x++) o[x * n + k] = u[x] * mul; }
  return o;
}
// Multi-goal BFS on a pair of coordinates.  While the front is small it is pushed outward;
// once it is a good part of what is left, each value not reached yet looks for a neighbour
// on the front instead and stops at the first (the move set holds every inverse), which
// saves most of the work of the last, largest levels.
function bfsPair(sizeA, sizeB, tA, tB, seeds){
  const N = sizeA * sizeB, tab = new Uint8Array(N).fill(255), K = tA.length;
  const fA = flatMoves(tA, sizeA, sizeB), fB = flatMoves(tB, sizeB);
  let fr = [];
  for(const g of seeds) if(tab[g] === 255){ tab[g] = 0; fr.push(g); }
  let seen = fr.length, d = 0;
  for(; fr.length && fr.length * 6 < N - seen; d++){
    const nx = [];
    for(let i = 0; i < fr.length; i++){ const x = fr[i], A = (x / sizeB) | 0, a0 = A * K, b0 = (x - A * sizeB) * K;
      for(let k = 0; k < K; k++){ const y = fA[a0 + k] + fB[b0 + k];
        if(tab[y] === 255){ tab[y] = d + 1; nx.push(y); } } }
    seen += nx.length; fr = nx;
  }
  if(fr.length) for(let more = true; more; d++){
    more = false;
    for(let A = 0, x = 0; A < sizeA; A++){ const a0 = A * K;
      for(let B = 0, b0 = 0; B < sizeB; B++, x++, b0 += K){
        if(tab[x] !== 255) continue;
        for(let k = 0; k < K; k++) if(tab[fA[a0 + k] + fB[b0 + k]] === d){ tab[x] = d + 1; more = true; break; }
      } }
  }
  return tab;
}
const S = (()=>{

// ================= state algebra =================
const MSTATE = {}; for(const m of C.MOVES) MSTATE[m] = C.applySeq(C.initState(), [m]);
// eo may be null: EO is no longer inspected once the EO step is finished, so the
// three flip arrays are simply not carried through the RZP / DR search.
function compose(a,b){
  const ep=new Int8Array(12);
  const keep = a.eo!==null && b.eo!==null;
  const eo = keep? [new Uint8Array(12),new Uint8Array(12),new Uint8Array(12)] : null;
  if(keep){ const a0=a.eo[0],a1=a.eo[1],a2=a.eo[2],b0=b.eo[0],b1=b.eo[1],b2=b.eo[2],e0=eo[0],e1=eo[1],e2=eo[2];
    for(let p=0;p<12;p++){ const q=b.ep[p]; ep[p]=a.ep[q]; e0[p]=a0[q]^b0[p]; e1[p]=a1[q]^b1[p]; e2[p]=a2[q]^b2[p]; } }
  else for(let p=0;p<12;p++) ep[p]=a.ep[b.ep[p]];
  const cp=new Int8Array(8), co=new Uint8Array(8);
  for(let p=0;p<8;p++){ const q=b.cp[p]; cp[p]=a.cp[q]; co[p]=(a.co[q]+b.co[p])%3; }
  return {ep,eo,cp,co};
}
function invert(a){
  const ep=new Int8Array(12);
  const eo = a.eo? [new Uint8Array(12),new Uint8Array(12),new Uint8Array(12)] : null;
  for(let p=0;p<12;p++){ const q=a.ep[p]; ep[q]=p;
    if(eo){ eo[0][q]=a.eo[0][p]; eo[1][q]=a.eo[1][p]; eo[2][q]=a.eo[2][p]; } }
  const cp=new Int8Array(8), co=new Uint8Array(8);
  for(let p=0;p<8;p++){ const q=a.cp[p]; cp[q]=p; co[q]=(3-a.co[p])%3; }
  return {ep,eo,cp,co};
}
const rightMul = (s,m)=>compose(s, MSTATE[m]);
const leftMulInv = (s,m)=>compose(MSTATE[C.MOVE_INV[m]], s);

// ================= coordinates =================
const C12_4=[]; { // combination rank of 4-subset of 12
  const bin=[]; for(let n=0;n<=12;n++){ bin[n]=[]; for(let k=0;k<=4;k++) bin[n][k]= (k===0)?1:(n<k?0:bin[n-1][k-1]+bin[n-1][k]); }
  C12_4.bin=bin;
}
function combRank(pos){ // pos: sorted array of 4 positions
  let r=0,k=4;
  for(let i=11;i>=0 && k>0;i--){ if(pos.includes(i)){ k--; } else { r += C12_4.bin[i][k-1] ? 0:0; } }
  // simpler direct rank
  r=0; let kk=3;
  for(let i=11;i>=0;i--){ if(pos.includes(i)){ r+=C12_4.bin[i][kk]; kk--; if(kk<0) break; } }
  return r;
}
const COMB_LIST=[]; const COMB_ID=new Map();
{ for(let a=0;a<12;a++)for(let b=a+1;b<12;b++)for(let c=b+1;c<12;c++)for(let d=c+1;d<12;d++){
    const key=a*1728+b*144+c*12+d; COMB_ID.set(key, COMB_LIST.length); COMB_LIST.push([a,b,c,d]); } }
function combIdx(arr){ const s=arr.slice().sort((x,y)=>x-y); return COMB_ID.get(s[0]*1728+s[1]*144+s[2]*12+s[3]); }

function combCoord(s,d){ const out=[]; for(let p=0;p<12;p++) if(C.IN_SLICE[d][s.ep[p]]) out.push(p); return combIdx(out); }
function coCoord(s,d){ let r=0; for(let p=6;p>=0;p--) r=r*3+C.coAxis(s,d,p); return r; }

// transition tables
const CB_MOVE = {};   // CB_MOVE[mv] : Int16Array(495)
for(const mv of C.MOVES){
  const t=new Int16Array(495); const src=C.EPERM[mv];
  for(let i=0;i<495;i++){ const set=new Uint8Array(12); for(const p of COMB_LIST[i]) set[p]=1;
    const out=[]; for(let p=0;p<12;p++) if(set[src[p]]) out.push(p); t[i]=combIdx(out); }
  CB_MOVE[mv]=t;
}
const CO_MOVE = [0,1,2].map(d=>{
  const tab={};
  for(const mv of C.MOVES){
    const t=new Int16Array(2187); const src=C.CPERM[mv], tw=C.CTW[mv];
    const delta=new Int8Array(8);
    for(let p=0;p<8;p++) delta[p]=((C.IDX[d][src[p]]+tw[p]-C.IDX[d][p])%3+3)%3;
    for(let i=0;i<2187;i++){
      const v=new Int8Array(8); let x=i,sum=0;
      for(let p=0;p<7;p++){ v[p]=x%3; x=(x-v[p])/3; sum+=v[p]; }
      v[7]=(3-sum%3)%3;
      let r=0; for(let p=6;p>=0;p--) r=r*3+((v[src[p]]+delta[p])%3);
      t[i]=r;
    }
    tab[mv]=t;
  }
  return tab;
});
const coMoveTable=d=>CO_MOVE[d];
const cbMoveTable=()=>CB_MOVE;
function eoMoveSet(eoAxis){
  const set=[];
  for(const f of ['U','D','R','L','F','B']){
    if(C.FACE_AXIS[f]===eoAxis) set.push(f+'2');
    else { set.push(f); set.push(f+'2'); set.push(f+"'"); }
  }
  return set;
}
// ---- DR distance table (within the EO group) ----
const DR_TAB = {};
function drTable(eoAxis, drAxis){
  const key=eoAxis+'_'+drAxis; if(DR_TAB[key]) return DR_TAB[key];
  const mv=eoMoveSet(eoAxis);
  const N=2187*495, tab=new Uint8Array(N).fill(255);
  const goalComb = combIdx(C.SLICE[drAxis]);
  const start = 0*495+goalComb;
  tab[start]=0;
  const co=CO_MOVE[drAxis];
  const cot=mv.map(m=>co[m]), cbt=mv.map(m=>CB_MOVE[m]), NM=mv.length;
  const q=new Int32Array(N); let head=0, tail=0, levelEnd=1;
  q[tail++]=start;
  let d=0;
  while(head<tail){
    const s=q[head++];
    const c=(s/495)|0, b=s%495, nd=tab[s]+1;
    for(let k=0;k<NM;k++){ const ns=cot[k][c]*495+cbt[k][b]; if(tab[ns]===255){ tab[ns]=nd; q[tail++]=ns; } }
  }
  DR_TAB[key]=tab; return tab;
}
// ---- exact distance to the nearest RZP state (DRM in the enabled class set) ----
const BADC=(()=>{ const t=new Uint8Array(2187);
  for(let i=0;i<2187;i++){ let x=i,sum=0,n=0;
    for(let p=0;p<7;p++){ const v=x%3; x=(x-v)/3; sum+=v; if(v) n++; }
    if((3-sum%3)%3) n++; t[i]=n; }
  return t; })();
const BADE=[0,1,2].map(d=>{ const t=new Uint8Array(495), inS=new Uint8Array(12);
  for(const p of C.SLICE[d]) inS[p]=1;
  for(let i=0;i<495;i++){ let k=0; const set=new Uint8Array(12);
    for(const p of COMB_LIST[i]) set[p]=1;
    for(const p of C.SLICE[d]) if(!set[p]) k++;
    t[i]=2*k; }
  return t; });
const RZP_TAB={};
function rzpTable(eoAxis, drAxis, clsSet, sig){
  const key=eoAxis+'_'+drAxis+'_'+sig; if(RZP_TAB[key]) return RZP_TAB[key];
  const mv=eoMoveSet(eoAxis), N=2187*495;
  const tab=new Uint8Array(N).fill(255);
  const bE=BADE[drAxis];
  const q=new Int32Array(N); let head=0, tail=0;
  for(let c=0;c<2187;c++){ const bc=BADC[c];
    for(let b=0;b<495;b++){ if(clsSet.has(bc+'c'+bE[b]+'e')){ const s=c*495+b; tab[s]=0; q[tail++]=s; } } }
  const co=CO_MOVE[drAxis];
  const cot=mv.map(m=>co[m]), cbt=mv.map(m=>CB_MOVE[m]), NM=mv.length;
  while(head<tail){ const s=q[head++]; const c=(s/495)|0, b=s%495, nd=tab[s]+1;
    for(let k=0;k<NM;k++){ const ns=cot[k][c]*495+cbt[k][b]; if(tab[ns]===255){ tab[ns]=nd; q[tail++]=ns; } } }
  RZP_TAB[key]=tab; return tab;
}
// ---- EO distance table ----
const EO_TAB={};
function eoTable(axis){
  if(EO_TAB[axis]) return EO_TAB[axis];
  const tab=new Uint8Array(2048).fill(255); tab[0]=0;
  let fr=[0], d=0;
  const mvs=C.MOVES;
  // eo coordinate: bits of eo[axis][0..10]
  const trans={};
  for(const m of mvs){ const t=new Int16Array(2048); const src=C.EPERM[m], fl=C.EFLIP[m][axis];
    for(let i=0;i<2048;i++){ const v=new Uint8Array(12); let par=0;
      for(let p=0;p<11;p++){ v[p]=(i>>p)&1; par^=v[p]; } v[11]=par;
      let r=0; for(let p=0;p<11;p++) r|=((v[src[p]]^fl[p])<<p);
      t[i]=r; }
    trans[m]=t; }
  const tr=mvs.map(m=>trans[m]);
  while(fr.length){ const nx=[]; for(const s of fr){ const nd=tab[s]+1;
    for(let k=0;k<tr.length;k++){ const ns=tr[k][s]; if(tab[ns]===255){tab[ns]=nd; nx.push(ns);} } } fr=nx; d++; }
  EO_TAB[axis]=tab; return tab;
}
function eoCoord(s,axis){ let r=0; for(let p=0;p<11;p++) r|=(s.eo[axis][p]<<p); return r; }

// ================= HTR labels =================
const RHO_C = [ null, [4,0,3,7,5,1,2,6], [3,2,6,7,0,1,5,4] ];   // RL->UD (z),  FB->UD (x)
const RHO_E = [ null, [9,11,3,7,8,10,2,6,0,4,1,5], [1,5,10,11,0,4,8,9,2,3,6,7] ];
// The finish coordinates of compose(s, b) in the domino frame of axis d (what finishCoords
// gives for toDomino(compose(s, b), d)), without building the states: written to out, and
// the bound returned, or -1 when it is over `most`.  The corners alone often show that.
const DC_CP=new Int8Array(8), DC_EP=new Int8Array(12), DC_UE=new Int8Array(8), DC_SE=new Int8Array(4);
let PC_MIN=null;                 // the least of the corner table's 24 entries, by corner perm
function cornerMin(){
  if(!PC_MIN){ const F=buildFinish(); PC_MIN=new Uint8Array(40320); for(let i=0;i<40320;i++){ let m=255; for(let c=0;c<24;c++) m=Math.min(m,F.pc[i*24+c]); PC_MIN[i]=m; } }
  return PC_MIN;
}
function dominoCoordsIn(s, b, d, most, out){
  const F=buildFinish(), sc=s.cp, bc=b.cp, se=s.ep, be=b.ep;
  if(!PC_MIN) cornerMin();
  if(d===0) for(let i=0;i<8;i++) DC_CP[i]=sc[bc[i]];
  else { const rc=RHO_C[d]; for(let i=0;i<8;i++) DC_CP[rc[i]]=rc[sc[bc[i]]]; }
  const cpi=H.permIndex(DC_CP);
  if(PC_MIN[cpi]>most) return -1;
  if(d===0) for(let i=0;i<12;i++) DC_EP[i]=se[be[i]];
  else { const re=RHO_E[d]; for(let i=0;i<12;i++) DC_EP[re[i]]=re[se[be[i]]]; }
  for(let i=0;i<8;i++) DC_UE[i]=DC_EP[i]; for(let i=0;i<4;i++) DC_SE[i]=DC_EP[8+i]-8;
  const uei=H.permIndex(DC_UE), sei=rank4(DC_SE), x=F.pc[cpi*24+sei], y=F.pe[uei*24+sei], lb=x>y?x:y;
  if(lb>most) return -1;
  out[0]=cpi; out[1]=uei; out[2]=sei; return lb;
}
function toDomino(s, d){
  if(d===0) return {cp:Int8Array.from(s.cp), ep:Int8Array.from(s.ep)};
  const rc=RHO_C[d], re=RHO_E[d];
  const cp=new Int8Array(8), ep=new Int8Array(12);
  for(let i=0;i<8;i++) cp[rc[i]]=rc[s.cp[i]];
  for(let i=0;i<12;i++) ep[re[i]]=re[s.ep[i]];
  return {cp,ep};
}
let QTAB=null;
const SWAP = new Int8Array([4,7,3,0,2,1,5,6]);
const SWAPi = (()=>{ const r=new Int8Array(8); for(let i=0;i<8;i++) r[SWAP[i]]=i; return r; })();
function comp8(a,b){ const r=new Int8Array(8); for(let i=0;i<8;i++) r[i]=a[b[i]]; return r; }
function htrSubset(cp){
  if(!QTAB) QTAB=H.buildQT().QT;
  let p=cp, q=QTAB[H.permIndex(cp)];
  const n0=H.tetradN(cp);
  if(n0>4){ const alt=comp8(SWAPi,cp); const qa=QTAB[H.permIndex(alt)]; if(qa<q){ q=qa; p=alt; } }
  const n=H.tetradN(p), nb=Math.min(n,8-n);
  const shape = nb===4 ? (H.distTriple(p)==='112'?'4b':'4a') : (nb===0?'0c':'2c');
  return {name:shape+q, qt:q, nc:nb};
}
// edges out of HTR: U/D-layer positions holding an edge of the wrong slice-orbit
const ORBIT=new Int8Array(12); for(const p of C.SLICE[1]) ORBIT[p]=1; for(const p of C.SLICE[2]) ORBIT[p]=2; // M=1 S=2 E=0
function htrBadEdges(ep){
  let n=0;
  for(let p=0;p<12;p++){ if(ORBIT[p]===0) continue; if(ORBIT[ep[p]]!==ORBIT[p]) n++; }
  return n;
}

// ================= finish solver (optimal in DR moves) =================
const DM = ['U','U2',"U'",'D','D2',"D'",'R2','L2','F2','B2'];
let FIN=null;
function lehmer8(p,off){ let r=0; const f=[5040,720,120,24,6,2,1,1];
  for(let i=0;i<8;i++){ let c=0; for(let j=i+1;j<8;j++) if(p[j+off]-off<p[i+off]-off) c++; r+=c*f[i]; } return r; }
function lehmer4(p){ let r=0; const f=[6,2,1,1];
  for(let i=0;i<4;i++){ let c=0; for(let j=i+1;j<4;j++) if(p[j]<p[i]) c++; r+=c*f[i]; } return r; }
function buildFinish(){
  if(FIN) return FIN;
  // move tables
  const cpMove={}, ueMove={}, seMove={};
  for(const m of DM){
    const st=C.applySeq(C.initState(),[m]);
    cpMove[m]=Int8Array.from(st.cp); ueMove[m]=Int8Array.from(st.ep.slice(0,8));
    seMove[m]=Int8Array.from([st.ep[8]-8,st.ep[9]-8,st.ep[10]-8,st.ep[11]-8]);
  }
  const CPT={}, UET={}, SET={};
  for(const m of DM){ CPT[m]=new Int32Array(40320); UET[m]=new Int32Array(40320); SET[m]=new Int8Array(24); }
  const r=new Int8Array(8), r2=new Int8Array(8);
  for(let i=0;i<40320;i++){
    const p=H.indexPerm(i);
    for(const m of DM){ const cm=cpMove[m], um=ueMove[m];
      for(let k=0;k<8;k++){ r[k]=p[cm[k]]; r2[k]=p[um[k]]; }
      CPT[m][i]=H.permIndex(r); UET[m][i]=H.permIndex(r2); }
  }
  for(const m of DM){ for(let i=0;i<24;i++){ const p=idx4(i); const q=new Int8Array(4);
    for(let k=0;k<4;k++) q[k]=p[seMove[m][k]]; SET[m][i]=rank4(q); } }
  const bfs=(T)=>TAB ? T===CPT ? TAB.pc : TAB.pe : bfsPair(40320,24,DM.map(m=>T[m]),DM.map(m=>SET[m]),[0]);
  FIN={CPT,UET,SET,pc:bfs(CPT),pe:bfs(UET),
       CP:DM.map(m=>CPT[m]), UE:DM.map(m=>UET[m]), SE:DM.map(m=>SET[m]),
       FC:DM.map(m=>m.charCodeAt(0))};
  return FIN;
}
function idx4(i){ const av=[0,1,2,3], p=new Int8Array(4), f=[6,2,1,1];
  for(let k=0;k<4;k++){ const q=Math.floor(i/f[k]); i%=f[k]; p[k]=av[q]; av.splice(q,1); } return p; }
function rank4(p){ let r=0; const f=[6,2,1,1]; for(let i=0;i<4;i++){ let c=0; for(let j=i+1;j<4;j++) if(p[j]<p[i]) c++; r+=c*f[i]; } return r; }
// the index of the inverse of each 8-permutation and 4-permutation (inverse states' coordinates)
let INV8=null, INV4=null;
function buildInv(){
  if(INV8) return;
  INV8=new Uint16Array(40320); const q=new Int8Array(8);
  for(let i=0;i<40320;i++){ const pp=H.indexPerm(i); for(let k=0;k<8;k++) q[pp[k]]=k; INV8[i]=H.permIndex(q); }
  INV4=new Uint8Array(24); const all=[];
  const gen=(a,u)=>{ if(a.length===4){ all.push(a.slice()); return; } for(let x=0;x<4;x++) if(!(u&(1<<x))){ a.push(x); gen(a,u|(1<<x)); a.pop(); } };
  gen([],0);
  for(const pp of all){ const inv=[0,0,0,0]; pp.forEach((x,k)=>inv[x]=k); INV4[rank4(pp)]=rank4(inv); }
}

function finishCoords(dom){
  const F=buildFinish();
  const cpi=H.permIndex(dom.cp);
  const ue=new Int8Array(8); for(let i=0;i<8;i++) ue[i]=dom.ep[i];
  const uei=H.permIndex(ue);
  const se=new Int8Array(4); for(let i=0;i<4;i++) se[i]=dom.ep[8+i]-8;
  const sei=rank4(se);
  return {cpi,uei,sei, lb:Math.max(F.pc[cpi*24+sei], F.pe[uei*24+sei])};
}
// minDepth lets a caller that is raising the cap one step at a time skip the depths it
// has already proven empty.
function solveFinish(dom, limitSolutions=64, maxDepth=20, minDepth=0, qcap=Infinity){
  const [a,b,c]=fdCoords(dom); return solveFinishC(a,b,c,limitSolutions,maxDepth,minDepth,qcap);
}
function solveFinishC(cpi, uei, sei, limitSolutions, maxDepth, minDepth, qcap){
  buildTail();
  const QC=qcap<99; if(QC){ buildQL(); }
  const NM=DM.length;
  const sols=[];
  for(let depth=Math.max(finH(cpi,uei,sei),minDepth); depth<=maxDepth; depth++){
    const path=new Array(depth);
    // a node is looked at by its parent, so one that cannot be finished costs no call
    const dfs=(a,b,c,rem,dep,lk,q)=>{
      if(rem===0){ if(a===0&&b===0&&c===0&&q<=qcap){ const o=new Array(dep);
          for(let i=0;i<dep;i++) o[i]=DM[path[i]]; sols.push(o); } return; }
      const r=rem-1, a0=a*NM, b0=b*NM, c0=c*NM, l0=(lk<0?NM:lk)*NM;
      for(let k=0;k<NM;k++){
        if(!T_OK[l0+k]) continue;
        const x=T_CP[a0+k], y=T_UE[b0+k], z=T_SE[c0+k];
        if(!finOK(x,y,z,r)) continue;
        const nq=QC?q+qtStep(lk,k):0;
        if(QC && r>0 && qdH(x,y,z,qcap-nq+(DUF[k]===1&&DQ[k]?2:0))>r) continue;
        path[dep]=k;
        dfs(x,y,z,r,dep+1,k,nq);
        if(sols.length>=limitSolutions) return;
      }
    };
    if(finOK(cpi,uei,sei,depth) && !(QC && qdH(cpi,uei,sei,qcap)>depth)) dfs(cpi,uei,sei,depth,0,-1,0);
    if(sols.length) return {len:depth, sols};
  }
  return {len:-1, sols:[]};
}
// Two more phase-2 bounds: the corner permutation with the set of slots holding the four
// U-layer edges, and the U/D edge permutation with the set of slots holding the four
// U-layer corners (40320 x 70 each).  With the two standard tables they make the optimal
// finish search several times faster.
let FX=null;
function buildFX(){
  if(FX) return FX;
  const F=buildFinish(), NM=DM.length;
  const masks=[], mid=new Int16Array(256).fill(-1);
  for(let mk=0;mk<256;mk++){ let c=0; for(let k=0;k<8;k++) if(mk>>k&1) c++;
    if(c===4){ mid[mk]=masks.length; masks.push(mk); } }
  const MI=new Int8Array(40320);
  for(let i=0;i<40320;i++){ const p=H.indexPerm(i); let r=0;
    for(let k=0;k<8;k++) if(p[k]<4) r|=1<<k; MI[i]=mid[r]; }
  // a set moves the same way whichever pieces fill it: move any representative
  const rep=new Int32Array(70).fill(-1); for(let i=0;i<40320;i++) if(rep[MI[i]]<0) rep[MI[i]]=i;
  const mvC=DM.map((m,k)=>{ const t=new Int8Array(70); for(let x=0;x<70;x++) t[x]=MI[F.CP[k][rep[x]]]; return t; });
  const mvU=DM.map((m,k)=>{ const t=new Int8Array(70); for(let x=0;x<70;x++) t[x]=MI[F.UE[k][rep[x]]]; return t; });
  const bfs=(P,M)=>bfsPair(40320,70,P,M,[MI[0]]);
  FX={ MI, mvU, mvC, pcm:TAB ? TAB.pcm : bfs(F.CP,mvU), pem:TAB ? TAB.pem : bfs(F.UE,mvC) };
  T_PC=F.pc; T_PE=F.pe; T_PCM=FX.pcm; T_PEM=FX.pem; T_MI=MI;
  return FX;
}
// the phase-2 bound from coordinates (corner perm a, U/D edge perm b, slice perm c)
let T_PC, T_PE, T_PCM, T_PEM, T_MI;
function finH(a,b,c){
  let h=T_PC[a*24+c]; const y=T_PE[b*24+c]; if(y>h) h=y;
  const z=T_PCM[a*70+T_MI[b]]; if(z>h) h=z; const w=T_PEM[b*70+T_MI[a]]; if(w>h) h=w;
  return h;
}
// ---- the finish searches' own tables ----
// A state and its inverse need the same number of moves, and the two set tables (pcm, pem)
// read different things from the two, so the inverse gives a second bound.  And every DR
// state within TAIL moves of solved is listed with its exact distance (884 000 states,
// 10 MB): a node with that few moves left is either in the list, near enough, or a dead
// end, so the last levels of every search are one lookup instead of a walk.  Both only cut
// branches that hold no solution, so what the searches find, and in which order, stays.
const TAIL=7, TAIL_BITS=21, TAIL_MASK=(1<<TAIL_BITS)-1;
// The large tables can be kept between visits (the worker keeps them in the browser's storage,
// see tabKeep): what tabOut gives, handed to tabIn before anything is built, is taken as it is.
// TAB_VER goes up whenever a table is made another way.
const TAB_VER=1, TAB_Q=6; let TAB=null;
function tabOut(){ buildTail(); buildQ0(); qtLayersTo(TAB_Q-1);
  const t={ pc:FIN.pc, pe:FIN.pe, pcm:FX.pcm, pem:FX.pem, TK, TV, T8, Q0, Q0N };
  for(let q=0;q<TAB_Q;q++){ t['c'+q]=QDC[q]; t['e'+q]=QDE[q]; t['mc'+q]=QMC[q]; t['me'+q]=QME[q]; } return t; }
// every byte counts: read four at a time, what is left over one by one
function tabSum(t){ let h=TAB_VER;
  for(const k of Object.keys(t).sort()){ const a=t[k], n=a.byteLength, w=new Uint32Array(a.buffer,a.byteOffset,n>>2), b=new Uint8Array(a.buffer,a.byteOffset,n);
    h=Math.imul(h^n,0x01000193); for(let i=0;i<w.length;i++) h=Math.imul(h^w[i],0x01000193)^(h>>>15); for(let i=n&~3;i<n;i++) h=Math.imul(h^b[i],0x01000193); }
  return h>>>0; }
function tabIn(t){ if(FIN||FX||TK||Q0||QMC.length) return false; TAB=t; return true; }
let TK=null, TV=null, T_CP, T_UE, T_SE, T_OK, T_PAR;
function tailD(a,b,c){
  const id=a*40320+b; let i=(Math.imul(id,0x9E3779B1)^Math.imul(c,0x85EBCA6B))>>>(32-TAIL_BITS);
  for(;;){ const v=TV[i]; if(v===255) return 99; if(TK[i]===id && (v&31)===c) return v>>5; i=(i+1)&TAIL_MASK; }
}
function buildTail(){
  if(TK) return;
  const F=buildFinish(), N=DM.length; buildFX(); buildInv();
  // moves of one state side by side: index state * 10 + move
  T_CP=new Uint16Array(40320*N); T_UE=new Uint16Array(40320*N); T_SE=new Uint8Array(24*N);
  for(let k=0;k<N;k++){ const c=F.CP[k], u=F.UE[k], e=F.SE[k];
    for(let i=0;i<40320;i++){ T_CP[i*N+k]=c[i]; T_UE[i*N+k]=u[i]; } for(let i=0;i<24;i++) T_SE[i*N+k]=e[i]; }
  T_PAR=new Uint8Array(40320);
  for(let i=0;i<40320;i++){ const pp=H.indexPerm(i); let n=0; for(let x=0;x<8;x++) for(let y=x+1;y<8;y++) if(pp[y]<pp[x]) n^=1; T_PAR[i]=n; }
  DK=new Uint32Array(1<<DEAD_BITS); DV=new Uint32Array(1<<DEAD_BITS);
  // may move k follow move j (j = N: the start)?  not the same face, and opposite faces in
  // one order only (never D then U, L then R, B then F)
  T_OK=new Uint8Array((N+1)*N).fill(1);
  for(let j=0;j<N;j++) for(let k=0;k<N;k++){ const f=DM[j][0], g=DM[k][0];
    if(f===g || (f==='D'&&g==='U') || (f==='L'&&g==='R') || (f==='B'&&g==='F')) T_OK[j*N+k]=0; }
  if(TAB){ TK=TAB.TK; TV=TAB.TV; T8=TAB.T8; return; }
  TK=new Uint32Array(TAIL_MASK+1); TV=new Uint8Array(TAIL_MASK+1).fill(255);
  const add=(a,b,c,d)=>{
    const id=a*40320+b; let i=(Math.imul(id,0x9E3779B1)^Math.imul(c,0x85EBCA6B))>>>(32-TAIL_BITS);
    for(;;){ const v=TV[i]; if(v===255){ TK[i]=id; TV[i]=d<<5|c; return true; }
      if(TK[i]===id && (v&31)===c) return false; i=(i+1)&TAIL_MASK; } };
  let fr=[0,0,0]; add(0,0,0,0);
  for(let d=1; d<=TAIL; d++){ const nx=[];
    for(let i=0;i<fr.length;i+=3){ const a=fr[i]*N, b=fr[i+1]*N, c=fr[i+2]*N;
      for(let k=0;k<N;k++){ const x=T_CP[a+k], y=T_UE[b+k], z=T_SE[c+k];
        if(add(x,y,z,d)) nx.push(x,y,z); } }
    fr=nx; }
  // one more move: only a bit for each state, by its hash (no: more than 8 moves for sure;
  // yes: 8 moves or fewer, or another state's bit - one in twelve)
  T8=new Uint32Array(1<<(T8_BITS-5));
  const bit=(a,b,c)=>{ const h=(Math.imul(a*40320+b,0x9E3779B1)^Math.imul(c,0x85EBCA6B))>>>(32-T8_BITS); T8[h>>>5]|=1<<(h&31); };
  for(let i=0;i<=TAIL_MASK;i++) if(TV[i]!==255){ const id=TK[i], b=id%40320; bit((id-b)/40320, b, TV[i]&31); }
  for(let i=0;i<fr.length;i+=3){ const a=fr[i]*N, b=fr[i+1]*N, c=fr[i+2]*N;
    for(let k=0;k<N;k++) bit(T_CP[a+k],T_UE[b+k],T_SE[c+k]); }
}
const T8_BITS=26; let T8=null;
function near8(a,b,c){ const h=(Math.imul(a*40320+b,0x9E3779B1)^Math.imul(c,0x85EBCA6B))>>>(32-T8_BITS); return (T8[h>>>5]>>>(h&31)&1)===1; }
// can (a,b,c) still be solved in r moves, by every bound at hand?
function finOK(a,b,c,r){
  if(T_PC[a*24+c]>r || T_PE[b*24+c]>r || T_PCM[a*70+T_MI[b]]>r || T_PEM[b*70+T_MI[a]]>r) return false;
  if(r<=TAIL) return tailD(a,b,c)<=r;
  if(r===TAIL+1 && !near8(a,b,c)) return false;
  const x=INV8[a], y=INV8[b];
  return T_PCM[x*70+T_MI[y]]<=r && T_PEM[y*70+T_MI[x]]<=r;
}
// ---- quarter turns on the finish (the counting of the FR subsets research) ----
// U U' D D' count 1; U2 D2, the side half turns and a pair of U and D quarter turns, either
// way (U D', U' D, U D, U' D': U D is U D' and D2), count 0.
// The lower bound (下限qt) of a DR state: 0c0 -> 0 with 0e, else 2; 4a1 -> 1 with 4e,
// else 3; any other subset -> the qt of its corner subset (4b2 2, 2c3 3, ...).  Every
// state has a finish with exactly that many.
const DQ = DM.map(m => (m[0]==='U'||m[0]==='D') && !m.endsWith('2') ? 1 : 0);
const DUF = DM.map(m => m[0]==='U' ? 1 : m[0]==='D' ? 2 : 0);
// qt added by move k after move j (j < 0: none): a pair of U and D takes back the 1
function qtStep(j, k){
  if(!DQ[k]) return 0;
  return j >= 0 && DQ[j] && DUF[j] !== DUF[k] ? -1 : 1;
}
// qt of a written move sequence (any moves; only U/D quarter turns count)
function qtOf(seq){
  let q = 0, pv = '';
  for(const m of seq){
    const f = m[0], amt = C.MOVE_AMT[m];
    if((f === 'U' || f === 'D') && amt !== 2){
      const pf = pv[0], pa = pv ? C.MOVE_AMT[pv] : 2;
      q += (pf && pf !== f && (pf === 'U' || pf === 'D') && pa !== 2) ? -1 : 1;
    }
    pv = m;
  }
  return q;
}
// per corner-permutation and U/D-edge-permutation tables for the bound
let QL = null;
function buildQL(){
  if(QL) return QL;
  const CQ = new Int8Array(40320), CK = new Int8Array(40320), CT = new Int8Array(40320), EB = new Int8Array(40320);
  for(let i = 0; i < 40320; i++){
    const p = H.indexPerm(i), sb = htrSubset(p);
    CQ[i] = sb.qt; CK[i] = sb.name === '0c0' ? 1 : sb.name === '4a1' ? 2 : 0; CT[i] = H.tetradN(p);
    let e = 0; for(let k = 0; k < 8; k++) if(ORBIT[p[k]] !== ORBIT[k]) e++;
    EB[i] = e;
  }
  return (QL = { CQ, CK, CT, EB });
}
// the lower bound from coordinates: corner perm a, U/D edge perm b
function qtLBc(a, b){
  const L = QL; let e = L.EB[b]; const raw = L.CT[a];
  if(raw === 6 || raw === 8 || (raw === 4 && e >= 6)) e = 8 - e;
  return L.CK[a] === 1 ? (e === 0 ? 0 : 2) : L.CK[a] === 2 ? (e === 4 ? 1 : 3) : L.CQ[a];
}
function qtLB(dom){ buildQL(); const ue = new Int8Array(8); for(let i = 0; i < 8; i++) ue[i] = dom.ep[i];
  return qtLBc(H.permIndex(dom.cp), H.permIndex(ue)); }
// the setting a state falls under: its corner subset; 0c0 and 4a1, whose bound depends on
// the bad edges (notation-folded), split in two: '0c0,0e' / '0c0,2-8e', '4a1,4e' / '4a1,0-2e'
// A setting by bad-edge count ('4b2,2e') comes first; without one the subset's own setting
// counts.  qtNE: a state's corner subset and its bad edges (notation-folded).
function qtNE(dom){
  const name = htrSubset(dom.cp).name;
  buildQL(); const ue = new Int8Array(8); for(let i = 0; i < 8; i++) ue[i] = dom.ep[i];
  let e = QL.EB[H.permIndex(ue)]; const raw = QL.CT[H.permIndex(dom.cp)];
  if(raw === 6 || raw === 8 || (raw === 4 && e >= 6)) e = 8 - e;
  return [name, e];
}
function qtOld(n, e){ return n === '0c0' ? (e === 0 ? '0c0,0e' : '0c0,2-8e') : n === '4a1' ? (e === 4 ? '4a1,4e' : '4a1,0-2e') : n; }
function qtLook(qt, n, e){ const v = qt[n + ',' + e + 'e']; return v != null ? v : qt[qtOld(n, e)]; }
// Bounds that know the quarter turns left: for k = 0..QK, the fewest moves that solve the
// corners and the slice (QD[k].c, by corner perm x slice perm), or the U/D edges and the
// slice (QD[k].e), with at most k qt.  A pair of U and D quarter turns is one 2-move step of 0 qt.
// d_k(x) = min( d_k(m x) + |m| over the 0-qt steps, d_{k-1}(m x) + 1 over the quarter
// turns ), filled layer by layer with a bucket queue.  About 20 MB, built when first used.
const QK = 9;
const QDC = [], QDE = [], QMC = [], QME = [];
let QTT = null;
// the layers up to q of all four tables: corner perm (QDC) and U/D edge perm (QDE) with the
// slice perm, corner perm with the slots of the U-layer edges (QMC) and the other way round
// (QME).  Built as the searches ask for them; the same array stands for every later q once
// more quarter turns change nothing.
function qtLayersTo(q){
  if(QMC.length > q) return;
  const F = buildFinish(), X = buildFX();
  if(TAB && !QMC.length) for(let k=0;k<TAB_Q;k++){ QDC[k]=TAB['c'+k]; QDE[k]=TAB['e'+k]; QMC[k]=TAB['mc'+k]; QME[k]=TAB['me'+k]; }
  if(QMC.length > q) return;
  if(!QTT) QTT = [[QDC, F.CP, F.SE, 24, 0], [QDE, F.UE, F.SE, 24, 0], [QMC, F.CP, X.mvU, 70, X.MI[0]], [QME, F.UE, X.mvC, 70, X.MI[0]]]
    .map(([out, T, U, W, g]) => ({ out, n: 0, grow: qtGrow(T, U, W, g) }));
  // (each layer grows out of the one before: past the ones taken over they are made again)
  for(const t of QTT) while(t.out.length <= q){ while(t.n < t.out.length){ t.grow(); t.n++; } t.out.push(t.grow()); t.n++; }
}
// Gives the layers q = 0, 1, ... one a call, over 40320 x W, for the move tables T and U of
// the two coordinates; g: the second coordinate of solved.  A layer starts as the one
// before; only what that one improved can pass a quarter turn on to something better, and
// only what improves now is walked on with the 0-qt steps.
function qtGrow(T, U, W, g){
  const N = 40320 * W;
  // the 0-qt steps: six half turns, then the four U and D pairs (2 moves)
  const flat = (t, n, mul) => { const o = new Int32Array(n * 14), st = [[1], [4], [6], [7], [8], [9], [0, 5], [2, 3], [0, 3], [2, 5], [0], [2], [3], [5]];
    st.forEach(([m, k], i) => { for(let x = 0; x < n; x++){ const y = t[m][x]; o[x * 14 + i] = (k === undefined ? y : t[k][y]) * mul; } });
    return o; };
  let fT = null, fU = null, prev = null, imp = null, B = [];
  const put = (y, v) => { (B[v] || (B[v] = [])).push(y); };
  return () => {
    if(prev && !imp.length) return prev;
    if(!fT){ fT = flat(T, 40320, W); fU = flat(U, W, 1); }
    let d;
    if(!prev){ d = new Uint8Array(N).fill(255); d[g] = 0; put(g, 0); }
    else {
      d = prev.slice();
      for(let i = 0; i < imp.length; i++){ const x = imp[i], a = (x / W) | 0, a0 = a * 14, c0 = (x - a * W) * 14, v = prev[x] + 1;
        for(let m = 10; m < 14; m++){ const y = fT[a0 + m] + fU[c0 + m]; if(v < d[y]){ d[y] = v; put(y, v); } } }
    }
    const nx = [];
    for(let v = 0; v < B.length; v++){
      const L = B[v]; if(!L) continue;
      for(let i = 0; i < L.length; i++){ const x = L[i]; if(d[x] !== v) continue;
        nx.push(x);
        const a = (x / W) | 0, a0 = a * 14, c0 = (x - a * W) * 14;
        for(let m = 0; m < 10; m++){ const y = fT[a0 + m] + fU[c0 + m], w = v + (m < 6 ? 1 : 2); if(w < d[y]){ d[y] = w; put(y, w); } }
      }
      B[v] = null;
    }
    B = []; imp = nx; prev = d;
    if(!imp.length) fT = fU = null;
    return d;
  };
}
// the bound with r qt left (past QK these tables give none)
function qdH(a, b, c, r){
  if(r > QK) return 0;
  if(r < 0) return 99;
  if(QMC.length <= r) qtLayersTo(r);
  const x = QDC[r][a * 24 + c], y = QDE[r][b * 24 + c];
  return x > y ? x : y;
}
// the qt cap a setting gives a state: qt maps a key (see qtKey) to 'min' (the bound only),
// 'p2' (bound + 2) or 'any'
function qtCap(dom, qt){
  if(!qt) return Infinity;
  const [n, e] = qtNE(dom), m = qtLook(qt, n, e);
  if(m !== 'min' && m !== 'p2') return Infinity;
  return qtLB(dom) + (m === 'p2' ? 2 : 0);
}
// the same from coordinates
let CNAME=null;
function qtCapC(a, b, qt){
  if(!qt) return Infinity;
  buildQL();
  if(!CNAME) CNAME=Array.from({length:40320},(_,i)=>htrSubset(H.indexPerm(i)).name);
  let e=QL.EB[b]; const raw=QL.CT[a];
  if(raw===6 || raw===8 || (raw===4 && e>=6)) e=8-e;
  const m=qtLook(qt, CNAME[a], e);
  if(m!=='min' && m!=='p2') return Infinity;
  return qtLBc(a,b)+(m==='p2'?2:0);
}
const FD_UE=new Int8Array(8), FD_SE=new Int8Array(4);
function fdCoords(z){
  for(let i=0;i<8;i++) FD_UE[i]=z.ep[i]; for(let i=0;i<4;i++) FD_SE[i]=z.ep[8+i]-8;
  return [H.permIndex(z.cp), H.permIndex(FD_UE), rank4(FD_SE)];
}
// the phase-2 bound of a domino-frame state
function finishLB(dom){ buildFinish(); buildFX(); const [a,b,c]=fdCoords(dom); return finH(a,b,c); }
// can a domino-frame state {cp, ep} still be finished in r moves, by the bound?
// a state as one number; the inverse of a state, and a state after one more half turn of face
// f2 (named on the whole cube, the DR on axis d), on the coordinates
const dkey=z=>(z[0]*40320+z[1])*24+z[2];
function dinvC(z){ buildInv(); return [INV8[z[0]],INV8[z[1]],INV4[z[2]]]; }
const DTURN={};
// the number (in DM) of move m of the DR group of axis d; the turn tables, state * 10 + move
function dmIndex(m,d){ buildTail(); const k0=m+d; let k=DTURN[k0];
  if(k===undefined){ const w=fdCoords(toDomino(C.applySeq(C.initState(),[m]),d)); k=DTURN[k0]=DM.findIndex((_,i)=>T_CP[i]===w[0]&&T_UE[i]===w[1]&&T_SE[i]===w[2]); }
  return k; }
function turnTables(){ buildTail(); return {CP:T_CP,UE:T_UE,SE:T_SE}; }
function dturn(z,m,d){ const k=dmIndex(m,d); return [T_CP[z[0]*10+k],T_UE[z[1]*10+k],T_SE[z[2]*10+k]]; }
function finWithin(z, r){ const [a,b,c]=fdCoords(z); return finH(a,b,c)<=r; }
// optimal finish length in DR moves
// qcap: the most quarter turns the finish may use (see qtOf)
// What is known of each state's finish length, per quarter-turn cap: the length (>= 0) or,
// after a search that found none, -(lower bound + 1).  The same DR states come up again
// and again (other fixes, other rows, other twins), and most searches only show that
// nothing fits under a bound, which the next search can start from.
// The maps of all the qt caps together are kept to FLC_MAX states (about 100 MB): each
// cap had its own bound before, and with many caps and many searches the worker grew
// to gigabytes.  Clearing only costs time.
const FLC=new Map(), FLC_MAX=1500000; let FLC_N=0;
function finishLen(dom, maxDepth=20, qcap=Infinity){
  const [a,b,c]=fdCoords(dom); return finLenC(a,b,c,maxDepth,qcap);
}
// the same from coordinates
function finLenC(a0,b0,c0,maxDepth,qcap){
  buildTail(); if(qcap<99){ buildQL(); buildQ0(); }
  const QC=qcap<99; if(!QC) qcap=Infinity;
  else if(qcap<0) return -1;
  // every quarter turn changes the corners' parity, so a cap of the other parity is one less
  else if((qcap^T_PAR[a0])&1){ if(--qcap<0) return -1; }
  if(a0===0&&b0===0&&c0===0) return 0;
  if(FLC_N>FLC_MAX){ FLC.clear(); FLC_N=0; }
  let M=FLC.get(qcap); if(!M){ M=new Map(); FLC.set(qcap,M); }
  // a state and its inverse have the same length (and the same quarter turns): one entry
  { const x=INV8[a0], y=INV8[b0]; if(x<a0 || (x===a0 && y<b0)){ a0=x; b0=y; c0=INV4[c0]; } }
  const key=(a0*40320+b0)*24+c0, known=M.get(key);
  let lbK=0;
  if(known!==undefined){ if(known>=0) return known<=maxDepth?known:-1; lbK=-known-1; if(lbK>maxDepth) return -1; }
  const d0=Math.max(finH(a0,b0,c0), QC?qdH(a0,b0,c0,qcap):0, lbK);
  for(let depth=d0; depth<=maxDepth; depth++){
    if(!(QC ? qtOK(a0,b0,c0,depth,qcap) : finOK(a0,b0,c0,depth))) continue;
    if((QC && qcap===0) || finWalk(a0,b0,c0,depth,3,QC?qcap:99)){ if(known===undefined) FLC_N++; M.set(key,depth); return depth; }
  }
  if(known===undefined) FLC_N++;
  M.set(key,-(Math.max(maxDepth,d0-1)+2));
  return -1;
}
// The walk behind finLenC: only whether a finish of `rem` moves within q quarter turns
// exists, so it goes block by block: all the turns of one axis at once (U D' is one step of
// 2 moves and no quarter turn), then another axis.  ax: the axis of the block before.
// Called for rising rem, so a finish found is never shorter than rem.
const FB=(()=>{ const o=[], ix=m=>DM.indexOf(m), U=[-1,0,1,2], D=[-1,3,4,5];
  for(let u=0;u<4;u++) for(let d=0;d<4;d++) if(u||d){ const qu=u&1, qd=d&1;
    o.push([0, U[u]<0?D[d]:U[u], u&&d?D[d]:-1, (u?1:0)+(d?1:0), qu&&qd?0:qu+qd]); }
  for(const [t,x,y] of [[1,'R2','L2'],[2,'F2','B2']]) o.push([t,ix(x),-1,1,0],[t,ix(y),-1,1,0],[t,ix(x),ix(y),2,0]);
  return o; })();
const FB_AX=Int32Array.from(FB,x=>x[0]), FB_M1=Int32Array.from(FB,x=>x[1]), FB_M2=Int32Array.from(FB,x=>x[2]), FB_N=Int32Array.from(FB,x=>x[3]), FB_Q=Int32Array.from(FB,x=>x[4]);
// What a walk has shown to be a dead end is kept in a table of fixed size (a new entry
// overwrites an old one): the state, the axis of the block before it, the quarter turns
// left and the moves left.  The same states come up again through turns that commute, at
// the next depth and in the next search.
const DEAD_BITS=19; let DK=null, DV=null;
function finWalk(a,b,c,rem,ax,q){
  let h=0, id=0, tag=0;
  if(rem>TAIL+1){
    id=a*40320+b; tag=((c*4+ax)*32+(q>30?31:q))+1;
    h=(Math.imul(id,0x9E3779B1)^Math.imul(tag,0x85EBCA6B))>>>(32-DEAD_BITS);
    if(DK[h]===id){ const v=DV[h]; if((v&0xFFFF)===tag && (v>>>16)>=rem) return false; }
  }
  const a1=a*10, b1=b*10, c1=c*10;
  for(let k=0;k<21;k++){
    if(FB_AX[k]===ax) continue;
    const r=rem-FB_N[k], nq=q===99?99:q-FB_Q[k];
    if(r<0 || nq<0) continue;
    const m=FB_M1[k], n=FB_M2[k];
    let x=T_CP[a1+m], y=T_UE[b1+m], z=T_SE[c1+m];
    if(n>=0){ x=T_CP[x*10+n]; y=T_UE[y*10+n]; z=T_SE[z*10+n]; }
    if(nq===0){ if(q0D(x,y,z,FB_AX[k])<=r) return true; continue; }
    if(r===0){ if(x===0&&y===0&&z===0) return true; continue; }
    if(nq===99){ if(!finOK(x,y,z,r)) continue; if(r<=TAIL) return true; }
    else if(!qtOK(x,y,z,r,nq)) continue;
    if(finWalk(x,y,z,r,FB_AX[k],nq)) return true;
  }
  if(rem>TAIL+1){ DK[h]=id; DV[h]=rem<<16|tag; }
  return false;
}
// Every optimal finish at once: L moves, the length finLenC gave, within q quarter turns.
// Gives the states met on the way, from both ends: A holds z.P for every beginning P of
// such a finish, B the states P themselves (the inverse state after the finish's end is
// taken from it), each with the moves left there.  Turns on one axis commute, so a step of
// two gives the state after either one of them too.
const stKey=(a,b,c,r)=>((a*40320+b)*24+c)*32+r;
function finAll(a0,b0,c0,L,q0){
  const A=new Set(), B=new Set(), ok=new Set();
  if(q0<99 && ((q0^T_PAR[a0])&1)) q0--;
  if(q0>=99) q0=99;
  const walk=(a,b,c,rem,ax,q,pa,pb,pc)=>{
    if(rem===0) return a===0&&b===0&&c===0;
    const id=a*40320+b, tag=((c*4+ax)*32+(q>30?31:q))+1, h=(Math.imul(id,0x9E3779B1)^Math.imul(tag,0x85EBCA6B))>>>(32-DEAD_BITS);
    if(DK[h]===id){ const v=DV[h]; if((v&0xFFFF)===tag && (v>>>16)>=rem) return false; }
    const ky=(stKey(a,b,c,rem)*4+ax)*32+(q>30?31:q);
    if(ok.has(ky)) return true;
    let any=false;
    for(let k=0;k<21;k++){
      if(FB_AX[k]===ax) continue;
      const r=rem-FB_N[k], nq=q===99?99:q-FB_Q[k];
      if(r<0 || nq<0) continue;
      const m=FB_M1[k], n=FB_M2[k];
      const x1=T_CP[a*10+m], y1=T_UE[b*10+m], z1=T_SE[c*10+m];
      const x=n<0?x1:T_CP[x1*10+n], y=n<0?y1:T_UE[y1*10+n], z=n<0?z1:T_SE[z1*10+n];
      if(!(nq===99 ? finOK(x,y,z,r) : qtOK(x,y,z,r,nq))) continue;
      const u1=T_CP[pa*10+m], v1=T_UE[pb*10+m], w1=T_SE[pc*10+m];
      const u=n<0?u1:T_CP[u1*10+n], v=n<0?v1:T_UE[v1*10+n], w=n<0?w1:T_SE[w1*10+n];
      if(!walk(x,y,z,r,FB_AX[k],nq,u,v,w)) continue;
      any=true;
      A.add(stKey(x,y,z,r)); B.add(stKey(u,v,w,L-r));
      if(n>=0){ A.add(stKey(x1,y1,z1,r+1)); B.add(stKey(u1,v1,w1,L-r-1));
        A.add(stKey(T_CP[a*10+n],T_UE[b*10+n],T_SE[c*10+n],r+1));
        B.add(stKey(T_CP[pa*10+n],T_UE[pb*10+n],T_SE[pc*10+n],L-r-1)); }
    }
    if(any) ok.add(ky); else { DK[h]=id; DV[h]=rem<<16|tag; }
    return any;
  };
  walk(a0,b0,c0,L,3,q0,0,0,0); B.add(stKey(0,0,0,0));
  return [A,B];
}
// The states that need no quarter turn (half turns and U D pairs: 192 corner and 1152 edge
// permutations) all have their exact number of moves listed, so a walk with no quarter turn
// left is one lookup.  The turns of one axis in a row are one step here too: U D' and then
// U2 D is U' D2, one quarter turn.  So there are two tables: Q0 for any finish, and Q0N for
// one that does not begin on the U-D axis (what is left after a step on it).
let Q0=null, Q0N=null, Q0C=null, Q0E=null;
function q0D(a,b,c,ax){ const i=Q0C[a], j=Q0E[b]; return i<0||j<0 ? 99 : (ax===0?Q0N:Q0)[(i*1152+j)*24+c]; }
function buildQ0(){
  if(Q0) return;
  buildTail();
  // the steps by axis (U-D, R-L, F-B)
  const AXS=[[[1],[4],[1,4],[0,5],[2,3],[0,3],[2,5]], [[6],[7],[6,7]], [[8],[9],[8,9]]], st=AXS.flat();
  const orb=T=>{ const id=new Int16Array(40320).fill(-1), L=[0]; id[0]=0;
    for(let h=0;h<L.length;h++) for(const [m,n] of st){ let y=T[L[h]*10+m]; if(n!==undefined) y=T[y*10+n];
      if(id[y]<0){ id[y]=L.length; L.push(y); } }
    return [id,L]; };
  const [ic,LC]=orb(T_CP), [ie,LE]=orb(T_UE), N=LC.length*LE.length*24;
  Q0C=ic; Q0E=ie;
  if(TAB){ Q0=TAB.Q0; Q0N=TAB.Q0N; return; }
  const next=(s,[m,n])=>{ const c=s%24, t=(s-c)/24, j=t%1152, i=(t-j)/1152;
    let x=T_CP[LC[i]*10+m], y=T_UE[LE[j]*10+m], z=T_SE[c*10+m];
    if(n!==undefined){ x=T_CP[x*10+n]; y=T_UE[y*10+n]; z=T_SE[z*10+n]; }
    return (ic[x]*1152+ie[y])*24+z; };
  // D[x]: the shortest finish whose first step is on axis x, so its next one is not.  Every
  // step's inverse is a step, so the walk back from solved gives the distances.
  const D=[0,1,2].map(()=>new Uint8Array(N).fill(99)), B=[];
  const from=(s,ax,d)=>{ for(let x=0;x<3;x++) if(x!==ax) for(const k of AXS[x]){ const y=next(s,k), e=d+k.length;
    if(D[x][y]>e){ D[x][y]=e; (B[e]||(B[e]=[])).push(y*3+x); } } };
  from(0,3,0);
  for(let d=1; d<B.length; d++) for(const v of B[d]||[]){ const x=v%3, s=(v-x)/3; if(D[x][s]===d) from(s,x,d); }
  Q0=D[0]; Q0N=D[1];
  for(let i=0;i<N;i++){ if(D[2][i]<Q0N[i]) Q0N[i]=D[2][i]; if(Q0N[i]<Q0[i]) Q0[i]=Q0N[i]; }
  Q0[0]=Q0N[0]=0;
}
// The same question with q quarter turns left, by the tables that count them: corners x
// slice and edges x slice (QD), corners x the slots of the four U-layer edges and edges x
// the slots of the four U-layer corners (QM), the last two for the inverse as well.
function qtOK(a,b,c,r,q){
  if(q===0) return q0D(a,b,c,3)<=r;
  if(r<=TAIL){ if(tailD(a,b,c)>r) return false; }
  else if(r===TAIL+1 && !near8(a,b,c)) return false;
  if(q>QK) return finOK(a,b,c,r);
  // the tables that turn most states away come first
  if(QMC.length<=q) qtLayersTo(q);
  const mc=QMC[q], me=QME[q], x=INV8[a], y=INV8[b];
  return me[y*70+T_MI[x]]<=r && mc[a*70+T_MI[b]]<=r && me[b*70+T_MI[a]]<=r && mc[x*70+T_MI[y]]<=r
      && QDC[q][a*24+c]<=r;
}
// ========== optimal finish written through HTR (NISS allowed for the HTR step) ==========
// HTR = corners in the half-turn group (96 permutations) and every U/D-layer edge in its
// own slice orbit (M or S).  For a legal DR state that is exactly membership of the
// half-turn group, since the edge parity then follows the corners.
// Reaching HTR with normal-side moves only depends on the right coset of the state:
// the corner class (40320 / 96 = 420) and which four U/D-layer positions hold M edges (70),
// 29,400 cosets, distances by BFS.  Inverse-side moves change the coset in a way the
// coset alone does not determine, so they are enumerated outright (they are few).
// The finish after HTR uses half turns only, from an exact BFS of the half-turn group.
let HTRT=null;
const HMV=['U2','D2','R2','L2','F2','B2'];
function buildHTR(){
  if(HTRT) return HTRT;
  const F=buildFinish();
  const mst={}; for(const m of C.MOVES) mst[m]=C.applySeq(C.initState(),[m]);
  // the 96 corner permutations of the half-turn group
  const in96=new Int16Array(40320).fill(-1), list96=[0]; in96[0]=0;
  for(let h=0; h<list96.length; h++) for(const m of HMV){
    const n=F.CPT[m][list96[h]]; if(in96[n]<0){ in96[n]=list96.length; list96.push(n); } }
  // corner classes: orbits of a half-turn premove (h then Z: cp[p] = h[cp[p]]), found by
  // flooding with the six half-turn generators
  const gen=HMV.map(m=>mst[m].cp);
  const left=gen.map(g=>{ const t=new Int32Array(40320), q=new Int8Array(8);
    for(let i=0;i<40320;i++){ const pp=H.indexPerm(i); for(let k=0;k<8;k++) q[k]=g[pp[k]]; t[i]=H.permIndex(q); }
    return t; });
  const cls=new Int16Array(40320).fill(-1), rep=[];
  for(let i=0;i<40320;i++){ if(cls[i]>=0) continue;
    const id=rep.length; rep.push(i); cls[i]=id; const st=[i];
    while(st.length){ const x=st.pop(); for(const t of left){ const y=t[x]; if(cls[y]<0){ cls[y]=id; st.push(y); } } } }
  const NC=rep.length;
  const clsMove=DM.map(m=>{ const t=new Int16Array(NC); for(let c=0;c<NC;c++) t[c]=cls[F.CPT[m][rep[c]]]; return t; });
  // edge cosets: which of the U/D-layer positions 0..7 hold an M-orbit edge
  const maskId=new Int16Array(256).fill(-1), masks=[];
  for(let mk=0; mk<256; mk++){ let b=0; for(let k=0;k<8;k++) if(mk>>k&1) b++;
    if(b===4){ maskId[mk]=masks.length; masks.push(mk); } }
  const maskMove=DM.map(m=>{ const e=mst[m].ep, t=new Int16Array(masks.length);
    masks.forEach((mk,i)=>{ let r=0; for(let k=0;k<8;k++) if(mk>>e[k]&1) r|=1<<k; t[i]=maskId[r]; }); return t; });
  const maskOf=ep=>{ let r=0; for(let k=0;k<8;k++) if(ORBIT[ep[k]]===1) r|=1<<k; return maskId[r]; };
  const NE=masks.length, cd=new Uint8Array(NC*NE).fill(255);
  { const c0=cls[0], e0=maskOf(C.initState().ep); let fr=[c0*NE+e0]; cd[fr[0]]=0;
    for(let d=0; fr.length; d++){ const nx=[];
      for(const x of fr){ const c=(x/NE)|0, e=x%NE;
        for(let k=0;k<DM.length;k++){ const y=clsMove[k][c]*NE+maskMove[k][e];
          if(cd[y]===255){ cd[y]=d+1; nx.push(y); } } }
      fr=nx; } }
  // exact half-turn distances over (corner in the 96) x (M, S, E edge permutations)
  const MPOS=[], SPOS=[]; for(let k=0;k<8;k++) (ORBIT[k]===1?MPOS:SPOS).push(k);
  const sub4=(pos,e)=>{ // how a half turn permutes the four slots of one orbit
    const t=new Int8Array(24);
    for(let i=0;i<24;i++){ const pp=idx4(i), q=new Int8Array(4);
      for(let k=0;k<4;k++) q[k]=pp[pos.indexOf(e[pos[k]])]; t[i]=rank4(q); }
    return t; };
  const EPOS=[8,9,10,11];
  const HC=HMV.map(m=>{ const t=new Int16Array(96); for(let c=0;c<96;c++) t[c]=in96[F.CPT[m][list96[c]]]; return t; });
  const HMt=HMV.map(m=>sub4(MPOS,mst[m].ep)), HSt=HMV.map(m=>sub4(SPOS,mst[m].ep)),
        HEt=HMV.map(m=>sub4(EPOS,mst[m].ep));
  const hd=new Uint8Array(96*13824).fill(255);
  { let fr=new Int32Array([0]); hd[0]=0;
    for(let d=0; fr.length; d++){ const nx=[];
      for(const x of fr){ const c=(x/13824)|0, r=x%13824, mi=(r/576)|0, si=((r/24)|0)%24, ei=r%24;
        for(let k=0;k<6;k++){ const y=HC[k][c]*13824+HMt[k][mi]*576+HSt[k][si]*24+HEt[k][ei];
          if(hd[y]===255){ hd[y]=d+1; nx.push(y); } } }
      fr=nx; } }
  const hIdx=(cp,ep)=>{
    const c=in96[H.permIndex(cp)]; if(c<0) return -1;
    const pm=new Int8Array(4), ps=new Int8Array(4), pe=new Int8Array(4);
    for(let k=0;k<4;k++){ const a=MPOS.indexOf(ep[MPOS[k]]), b=SPOS.indexOf(ep[SPOS[k]]);
      if(a<0||b<0) return -1; pm[k]=a; ps[k]=b; pe[k]=ep[8+k]-8; }
    return c*13824+rank4(pm)*576+rank4(ps)*24+rank4(pe);
  };
  HTRT={F,mst,cls,maskOf,NE,cd,hIdx,hd};
  return HTRT;
}
// domino-frame products: Z then m, and the inverse of a state
function rmul(z,m){ const cp=new Int8Array(8), ep=new Int8Array(12);
  for(let p=0;p<8;p++) cp[p]=z.cp[m.cp[p]]; for(let p=0;p<12;p++) ep[p]=z.ep[m.ep[p]]; return {cp,ep}; }
function dinv(z){ const cp=new Int8Array(8), ep=new Int8Array(12);
  for(let p=0;p<8;p++) cp[z.cp[p]]=p; for(let p=0;p<12;p++) ep[z.ep[p]]=p; return {cp,ep}; }
// An optimal finish, written as an HTR step (both sides) and half turns, with the
// shortest HTR among the optimal finishes.
// With normal moves a and inverse moves b the HTR state is Y = inv(b).Z.a, and
//   inv(b).W in H  <=>  inv(W).b in H,
// so once a is fixed, b is looked for from inv(Z.a) with the coset table as its bound.
// The same holds with the sides swapped, so the short side is enumerated (up to 4 moves)
// from both ends.
// Returns { nm, im, fin, htr } in the domino frame: nm normal-side HTR moves, im
// inverse-side HTR moves (as written in parentheses), fin the half-turn finish.
// The same DR state comes up for many candidates (other fixes, other twins, other rows):
// its result is kept, keyed by the state, the finish length asked for and the qt cap.
const HFC=new Map();
function htrFinish(dom, maxA=4, cap=300, fl, qcap=Infinity){
  const [ka,kb,kc]=fdCoords(dom), hk=((ka*40320+kb)*24+kc)+'|'+fl+'|'+qcap;
  if(HFC.has(hk)){ const r=HFC.get(hk); return r && { ...r, nm:r.nm.slice(), im:r.im.slice(), fin:r.fin.slice() }; }
  if(HFC.size>200000) HFC.clear();
  const r=htrFinish1(dom, fl, qcap);
  HFC.set(hk, r);
  return r && { ...r, nm:r.nm.slice(), im:r.im.slice(), fin:r.fin.slice() };
}
// moves and quarter turns (as the qt limits count them) of a line of DR moves, with the
// turns of one axis in a row put together
function lineQt(seq){
  const st=[];
  for(const m of seq){ const ax=C.FACE_AXIS[m[0]], o='URF'.includes(m[0])?0:1; let t=st[st.length-1];
    if(!t||t.ax!==ax) st.push(t={ax,v:[0,0]});
    t.v[o]=(t.v[o]+C.MOVE_AMT[m])%4; if(!t.v[0]&&!t.v[1]) st.pop(); }
  let n=0, q=0;
  for(const {ax,v:[u,d]} of st){ n+=(u?1:0)+(d?1:0); if(ax===0) q+=u&1&&d&1?0:(u&1)+(d&1); }
  return {n,q};
}
function htrFinish1(dom, fl, qcap){
  // every route is looked at (no cap on the routes or on one side's length), so the
  // shortest HTR among the optimal finishes is always found
  const maxA = Infinity, cap = Infinity;
  // The total comes first: the finish is always an optimal DR finish (its length F from
  // the phase-2 solver).  Among the routes of that length, the HTR step (NISS allowed) is
  // the shortest, then a one-sided HTR beats a two-sided one.  A route a (normal), b
  // (inverse), fin (half turns) is written a fin inv(b), so k + hd(Y) >= F with k = |a|+|b|,
  // and the optimal finish cut at its last quarter turn reaches k + hd = F: some k <= F
  // always works.  Every move on the way has to stay on an optimal finish, so the phase-2
  // bound prunes both sides.
  const T=buildHTR(); buildTail();
  const QC=qcap<99; if(QC){ buildQL(); buildQ0(); }
  const FL=fl!=null&&fl>=0?fl:finishLen(dom, 20, qcap);
  if(FL<0) return null;
  const Fn=FIN, CP=Fn.CP, UE=Fn.UE, SE=Fn.SE;
  if(!T.mue){ const t=new Int16Array(40320), e=new Int8Array(12);
    for(let i=0;i<40320;i++){ const pp=H.indexPerm(i); for(let k=0;k<8;k++) e[k]=pp[k]; t[i]=T.maskOf(e); }
    T.mue=t; }
  const face=m=>m[0], opp={U:'D',D:'U',R:'L',L:'R',F:'B',B:'F'};
  const okNext=(lf,f)=> !lf || (lf!==f && !(opp[lf]===f && 'DLB'.includes(lf)));
  const MUE=T.mue, CLS=T.cls, NE=T.NE, CD=T.cd;
  // faces as numbers (U R F D L B = 0..5, none = 6) and the allowed (last, next) pairs
  if(!T.okT){ const FI={U:0,R:1,F:2,D:3,L:4,B:5}, fc='URFDLB';
    T.dmf=DM.map(m=>FI[m[0]]);
    T.okT=new Uint8Array(49);
    for(let l=0;l<7;l++) for(let g=0;g<6;g++) T.okT[l*7+g]=okNext(l===6?'':fc[l],fc[g])?1:0; }
  const DMF=T.dmf, OKT=T.okT, NDM=DM.length;
  const coset=z=>T.cls[H.permIndex(z.cp)]*T.NE+T.maskOf(z.ep);
  const hdOf=z=>{ const i=T.hIdx(z.cp,z.ep); return i<0?255:T.hd[i]; };
  const z0={cp:dom.cp, ep:dom.ep}, zi=dinv(z0);
  const best0=Math.min(T.cd[coset(z0)], T.cd[coset(zi)]);
  const along=(z,path)=>{ for(const m of path) z=rmul(z,T.mst[m]); return z; };
  // the half-turn finish by descent from y (h moves), not opening on the face the HTR step
  // ended on where that can be avoided.  The whole line a fin inv(b) also has to keep to the
  // length and the quarter turns asked for once the turns that meet at the joints are put
  // together (U D' and then U is U2 D': one quarter turn), or the next descent is tried.
  const halfFin=(y0,h0,A,B)=>{
    const Bi=C.invertSeq(B), fin=[];
    const go=(y,d,lf)=>{
      if(d===0){ if(!QC) return true; const w=lineQt(A.concat(fin,Bi)); return w.n===FL&&w.q<=qcap; }
      for(const good of [true,false]) for(let i=0;i<HMV.length;i++){
        if(okNext(lf,face(HMV[i]))!==good) continue;
        const y2=rmul(y,T.mst[HMV[i]]); if(hdOf(y2)!==d-1) continue;
        fin.push(HMV[i]); if(go(y2,d-1,face(HMV[i]))) return true; fin.pop(); }
      return false; };
    return go(y0,h0,A.length?face(A[A.length-1]):'')?fin:null; };
  let pick=null, seen=0;
  const [ha,hb,hc]=fdCoords(z0), ON=finAll(ha,hb,hc,FL,QC?qcap:Infinity);
  // everything below runs on coordinates: corner perm a, U/D edge perm b, slice perm c;
  // a move is a table lookup, and the HTR coset is cls[a] with the M-edge set of b
  for(let k=best0; k<=FL && !pick; k++){
    const hNeed=FL-k; seen=0;
    for(const swap of [false,true]){
      const s=swap?zi:z0, [sa,sb,sc]=fdCoords(s), on=ON[swap?1:0];
      // p: the enumerated side (normal when swap=false), w = s.p
      // qa / qb: quarter turns used on the two sides so far, with the last move index
      const recP=(a,b,c,p,lf,qa,la)=>{
        if(seen>cap*40) return;
        const need=k-p.length;
        // the inverse state's coordinates straight from the tables (no state is built);
        // the state itself is only made where a route is complete
        const va=INV8[a], vb=INV8[b], vc=INV4[c];
        let v0=null; const V0=()=>v0||(v0=dinv(along(s,p)));
        if(CD[CLS[va]*NE+MUE[vb]]<=need){
          // q: the other side, from v = inv(w), exactly `need` moves to the HTR coset
          const recQ=(a2,b2,c2,q,lf2,qb,lb2)=>{
            if(seen>cap*40) return;
            const rem=need-q.length;
            if(QC && qa+qb-(la>=0&&DQ[la]?1:0)-(lb2>=0&&DQ[lb2]?1:0)>qcap) return;
            if(rem===0){ seen++;
              if(qa+qb>qcap) return;
              // swap=false: v = inv(Y);  swap=true: v = Y
              const v=along(V0(),q), y=swap?v:dinv(v), h=hdOf(y); if(h!==hNeed) return;
              const A=swap?q.slice():p.slice(), B=swap?p.slice():q.slice();
              const sc=(A.length&&B.length?1:0);
              if(!pick||sc<pick.sc){ const fin=halfFin(y,h,A,B); if(fin) pick={sc,fin,a:A,b:B}; } return; }
            const left=FL-p.length-q.length-1;
            for(let i=0;i<NDM;i++){ const f=DMF[i]; if(!OKT[lf2*7+f]) continue;
              const na=CP[i][a2], nb=UE[i][b2];
              if(CD[CLS[na]*NE+MUE[nb]]>rem-1) continue;
              const nc=SE[i][c2];
              if(!finOK(na,nb,nc,left)) continue;
              q.push(DM[i]); recQ(na,nb,nc,q,f,QC?qb+qtStep(lb2,i):0,i); q.pop();
              if(pick&&pick.sc===0) return; }
          };
          recQ(va,vb,vc,[],6,0,-1);
          if(pick&&pick.sc===0) return;
        }
        if(p.length>=Math.min(maxA,k)) return;
        const left=FL-p.length-1;
        for(let i=0;i<NDM;i++){ const f=DMF[i]; if(!OKT[lf*7+f]) continue;
          const na=CP[i][a], nb=UE[i][b], nc=SE[i][c];
          // only on along an optimal finish (exactly those: see finAll)
          if(!on.has(stKey(na,nb,nc,left))) continue;
          const qn=QC?qa+qtStep(la,i):0;
          p.push(DM[i]); recP(na,nb,nc,p,f,qn,i); p.pop();
          if(pick&&pick.sc===0) return; }
      };
      recP(sa,sb,sc,[],6,0,-1);
      if(pick&&pick.sc===0) break;
    }
  }
  if(!pick){
    // fallback (should not happen): the optimal finish as it is, read one-sided
    const opt=solveFinish(dom,1,20,0,qcap);
    return opt.len<0 ? null : { nm:opt.sols[0], im:[], fin:[], htr:opt.len };
  }
  return { nm:pick.a, im:pick.b, fin:pick.fin, htr:pick.a.length+pick.b.length };
}
function fromDomino(mvs, d){
  if(d===0) return mvs;
  const map = d===1 ? {U:'R',R:'D',D:'L',L:'U',F:'F',B:'B'} : {U:'B',B:'D',D:'F',F:'U',R:'R',L:'L'};
  // moves are expressed in the rotated frame; invert the rotation for display
  const inv={}; for(const k in map) inv[map[k]]=k;
  return mvs.map(m=>inv[m[0]]+m.slice(1));
}

return {TAB_VER,tabOut,tabSum,tabIn,fdCoords,dkey,dinvC,dturn,dmIndex,turnTables,finH,dominoCoordsIn,cornerMin,finOK,buildTail,solveFinishC,qtLayersTo,finLenC,qtCapC,compose,invert,rightMul,leftMulInv,combCoord,coCoord,eoMoveSet,drTable,eoTable,eoCoord,rzpTable,coMoveTable,cbMoveTable,toDomino,htrSubset,htrBadEdges,buildFinish,solveFinish,fromDomino,finishCoords,htrFinish,finishLen,finishLB,qtOf,qtLB,qtCap};
})();

const SL = (()=>{
// Real slice moves, derived from the facelet model (centers included).

const EF = [[7,19],[1,46],[3,37],[5,10],[28,25],[34,52],[30,43],[32,16],
            [21,41],[23,12],[50,39],[48,14]];
const CFACE=f=>Math.floor(f/9);
const CAXIS=f=>[0,1,2,0,1,2][CFACE(f)];
const CENTERS=[4,13,22,31,40,49];              // U R F D L B

// facelet cycles of the nine slice moves (E turns like D, M like L, S like F)
const SF = {
  E : [[23,14,50,41],[22,13,49,40],[21,12,48,39]],
  M : [[19,28,52,1],[22,31,49,4],[25,34,46,7]],
  S : [[3,10,32,43],[4,13,31,40],[5,16,30,37]],
};
function inv(cy){ return cy.map(c=>[c[0],c[3],c[2],c[1]]); }
function dbl(cy){ const o=[]; for(const c of cy){ o.push([c[0],c[2]]); o.push([c[1],c[3]]); } return o; }
const SLICE_FACELETS = {
  "E":SF.E, "E'":inv(SF.E), "E2":dbl(SF.E),
  "M":SF.M, "M'":inv(SF.M), "M2":dbl(SF.M),
  "S":SF.S, "S'":inv(SF.S), "S2":dbl(SF.S),
};
const SLICE_NAMES = Object.keys(SLICE_FACELETS);

function applyFacelets(st, cyc){
  const r=st.slice();
  for(const cy of cyc){
    if(cy.length===4){ const [a,b,c,d]=cy; r[b]=st[a]; r[c]=st[b]; r[d]=st[c]; r[a]=st[d]; }
    else { const [a,b]=cy; r[b]=st[a]; r[a]=st[b]; }
  }
  return r;
}
// --- edge orientation convention, resolved against the existing move tables ---
// for axis A the reference facelet of a slot is the one on the partner axis P,
// or the one on A itself when the slot has no P facelet
function edgeTables(A, P){
  const solved=[]; for(let i=0;i<54;i++) solved.push(i);
  const slotRef=EF.map(pr=> CAXIS(pr[0])===P?0:(CAXIS(pr[1])===P?1:(CAXIS(pr[0])===A?0:1)));
  const read=(st)=>{                      // -> {ep, eo}
    const ep=new Int8Array(12), eo=new Uint8Array(12);
    for(let p=0;p<12;p++){
      const cols=[CFACE(st[EF[p][0]]), CFACE(st[EF[p][1]])];
      let piece=-1;
      for(let q=0;q<12;q++){ const h=[CFACE(EF[q][0]),CFACE(EF[q][1])];
        if((h[0]===cols[0]&&h[1]===cols[1])||(h[0]===cols[1]&&h[1]===cols[0])) piece=q; }
      ep[p]=piece;
      const hRef=slotRef[piece];                       // home index of the piece's ref sticker
      const homeCol=CFACE(EF[piece][hRef]);
      eo[p] = (cols[slotRef[p]]===homeCol)?0:1;
    }
    return {ep,eo};
  };
  return {read, slotRef};
}
// facelet cycles of the 18 face moves come from cube.mjs
function faceCycles(mv){ return C.SM[mv]; }
function resolveConvention(){
  const solved=[]; for(let i=0;i<54;i++) solved.push(i);
  const pick={};
  for(let A=0;A<3;A++){
    for(const P of [0,1,2]){
      if(P===A) continue;
      const {read}=edgeTables(A,P);
      let ok=true;
      for(const mv of C.MOVES){
        const st=applyFacelets(solved, C.SM[mv]);
        const got=read(st);
        // expected from the existing move tables
        const exp=C.applySeq(C.initState(),[mv]);
        for(let p=0;p<12;p++){ if(got.ep[p]!==exp.ep[p] || got.eo[p]!==exp.eo[A][p]) ok=false; }
      }
      if(ok) pick[A]=P;
    }
  }
  return pick;
}
{ applyFacelets, edgeTables, CAXIS, CFACE, EF };

// ---------- slice move tables (verified convention) ----------
const PARTNER = resolveConvention();          // {0:2, 1:2, 2:1}
const READ = [0,1,2].map(A=>edgeTables(A, PARTNER[A]).read);
const SLICE_TAB = (()=>{
  const solved=[]; for(let i=0;i<54;i++) solved.push(i);
  const tab={};
  for(const nm of SLICE_NAMES){
    const st=applyFacelets(solved, SLICE_FACELETS[nm]);
    const r0=READ[0](st), r1=READ[1](st), r2=READ[2](st);
    const ct=new Int8Array(6);
    for(let i=0;i<6;i++) ct[i]=CENTERS.indexOf(st[CENTERS[i]]);
    tab[nm]={ ep:r0.ep, flip:[r0.eo,r1.eo,r2.eo], ct };
  }
  return tab;
})();
function applySlice(s, nm){
  const t=SLICE_TAB[nm];
  const ep=new Int8Array(12), eo=[new Uint8Array(12),new Uint8Array(12),new Uint8Array(12)];
  for(let p=0;p<12;p++){ const q=t.ep[p]; ep[p]=s.ep[q];
    for(let a=0;a<3;a++) eo[a][p]=s.eo[a][q]^t.flip[a][p]; }
  const ct=new Int8Array(6); const src=s.ct||Int8Array.from([0,1,2,3,4,5]);
  for(let i=0;i<6;i++) ct[i]=src[t.ct[i]];
  return {ep, eo, cp:s.cp, co:s.co, ct};
}
const centersSolved = s => { const c=s.ct; if(!c) return true;
  for(let i=0;i<6;i++) if(c[i]!==i) return false; return true; };

return {SLICE_NAMES,SLICE_TAB,SLICE_FACELETS,applySlice,centersSolved,applyFacelets,edgeTables,CAXIS,CFACE,EF,PARTNER,CENTERS};
})();

const F = (()=>{
// Virtual frames: the 24 cube rotations, with their slice distance.

const FACES=['U','R','F','D','L','B'];
const AX=f=>[0,1,2,0,1,2][FACES.indexOf(f)];
// --- facelet permutation of a rotation, built from face moves + slice moves ---
const SOLVED=(()=>{const a=[];for(let i=0;i<54;i++)a.push(i);return a;})();
function seqFacelets(list){ let st=SOLVED;
  for(const m of list) st=SL.applyFacelets(st, C.SM[m]||SL.SLICE_FACELETS[m]);
  return st; }
const ROT_BASE={ x:["R","M'","L'"], y:["U","E'","D'"], z:["F","S","B'"] };

// --- state <-> facelets ---
const EF=SL.EF, CF=[[8,9,20],[6,18,38],[0,36,47],[2,45,11],[29,26,15],[27,44,24],[33,53,42],[35,17,51]];
const FF=f=>Math.floor(f/9);
const eRef=(()=>{ const P=SL.PARTNER[0];        // convention of axis 0
  return EF.map(pr=> SL.CAXIS(pr[0])===P?0:(SL.CAXIS(pr[1])===P?1:(SL.CAXIS(pr[0])===0?0:1))); })();
function toFacelets(s){
  const fl=new Array(54).fill(-1);
  for(let p=0;p<12;p++){ const q=s.ep[p], o=s.eo[0][p];
    const from=[EF[q][eRef[q]], EF[q][1-eRef[q]]];
    const to  =[EF[p][eRef[p]], EF[p][1-eRef[p]]];
    if(o){ to.reverse(); }
    fl[to[0]]=from[0]; fl[to[1]]=from[1];
  }
  for(let p=0;p<8;p++){ const q=s.cp[p], r=s.co[p];
    for(let j=0;j<3;j++) fl[CF[p][(j+r)%3]] = CF[q][j];
  }
  for(const c of SL.CENTERS) fl[c]=c;
  if(s.ct) for(let i=0;i<6;i++) fl[SL.CENTERS[i]] = SL.CENTERS[s.ct[i]];
  return fl;
}
const READE=[0,1,2].map(a=>SL.edgeTables(a, SL.PARTNER[a]).read);
function fromFacelets(fl){
  const r0=READE[0](fl), r1=READE[1](fl), r2=READE[2](fl);
  const cp=new Int8Array(8), co=new Uint8Array(8);
  const homeSet=CF.map(t=>t.map(FF).slice().sort((a,b)=>a-b).join(','));
  for(let p=0;p<8;p++){
    const cols=CF[p].map(f=>FF(fl[f]));
    const piece=homeSet.indexOf(cols.slice().sort((a,b)=>a-b).join(','));
    cp[p]=piece;
    const home=CF[piece].map(FF);
    co[p]=(0-home.indexOf(cols[0])+3)%3;
  }
  const ct=new Int8Array(6);
  for(let i=0;i<6;i++) ct[i]=SL.CENTERS.indexOf(fl[SL.CENTERS[i]]);
  return {ep:r0.ep, eo:[r0.eo,r1.eo,r2.eo], cp, co, ct};
}
// --- the 24 rotations ---
const ROTS=(()=>{
  const seen=new Map(), out=[];
  const key=fl=>SL.CENTERS.map(c=>fl[c]).join(',');
  let frontier=[{fl:SOLVED, seq:[]}];
  seen.set(key(SOLVED),0); out.push({fl:SOLVED, seq:[], faces:null});
  while(frontier.length){
    const nx=[];
    for(const n of frontier) for(const g of ['x','y','z']){
      const fl=(()=>{ let st=n.fl; for(const m of ROT_BASE[g]) st=SL.applyFacelets(st, C.SM[m]||SL.SLICE_FACELETS[m]); return st; })();
      const k=key(fl);
      if(seen.has(k)) continue;
      seen.set(k,out.length); out.push({fl, seq:n.seq.concat([g])});
      nx.push({fl, seq:n.seq.concat([g])});
    }
    frontier=nx;
  }
  // face map + axis map
  for(const r of out){
    r.map={}; for(let i=0;i<6;i++) r.map[FACES[i]] = FACES[SL.CENTERS.indexOf(r.fl[SL.CENTERS[i]])];
    // r.map[f] = the face whose centre now sits at position f  (inverse view)
    r.axis={}; for(let a=0;a<3;a++){ const f=['U','R','F'][a]; r.axis[a]=AX(r.map[f]); }
  }
  return out;
})();
// slice distance of every rotation (BFS over the nine slice moves)
const ROT_DIST=(()=>{
  const key=fl=>SL.CENTERS.map(c=>fl[c]).join(',');
  const idx=new Map(); ROTS.forEach((r,i)=>idx.set(key(r.fl),i));
  const d=new Int8Array(ROTS.length).fill(-1); d[0]=0;
  let fr=[ROTS[0].fl];
  while(fr.length){ const nx=[];
    for(const fl of fr){ const i=idx.get(key(fl));
      for(const nm of SL.SLICE_NAMES){ const g=SL.applyFacelets(fl, SL.SLICE_FACELETS[nm]);
        const j=idx.get(key(g)); if(d[j]<0){ d[j]=d[i]+1; nx.push(g); } } }
    fr=nx; }
  return d;
})();
// view a state in frame r  (conjugation)
function view(s, ri){
  const fl=toFacelets(s);
  const R=ROTS[ri].fl;
  const out=new Array(54);
  for(let i=0;i<54;i++) out[R[i]] = R[fl[i]];   // conjugate
  return fromFacelets(out);
}

// physically rotate a state (one-sided; not a change of reference frame)
function rotate(s, ri){
  const fl=toFacelets(s), R=ROTS[ri].fl, out=new Array(54);
  for(let i=0;i<54;i++) out[i]=fl[R[i]];
  return fromFacelets(out);
}

return {ROTS,ROT_DIST,view,rotate,toFacelets,fromFacelets};
})();

const X = (()=>{
// Expand slice / wide moves into face moves, renaming the moves that follow.

const EXP = {
  M :{pair:["R","L'"],  rot:"x'"}, "M'":{pair:["R'","L"], rot:'x' }, M2:{pair:["R2","L2"], rot:'x2'},
  E :{pair:["U","D'"],  rot:"y'"}, "E'":{pair:["U'","D"], rot:'y' }, E2:{pair:["U2","D2"], rot:'y2'},
  S :{pair:["F'","B"],  rot:'z' }, "S'":{pair:["F","B'"], rot:"z'"}, S2:{pair:["F2","B2"], rot:'z2'},
  Uw:{pair:["D"], rot:'y' }, "Uw'":{pair:["D'"], rot:"y'"}, Uw2:{pair:["D2"], rot:'y2'},
  Dw:{pair:["U"], rot:"y'"}, "Dw'":{pair:["U'"], rot:'y' }, Dw2:{pair:["U2"], rot:'y2'},
  Rw:{pair:["L"], rot:'x' }, "Rw'":{pair:["L'"], rot:"x'"}, Rw2:{pair:["L2"], rot:'x2'},
  Lw:{pair:["R"], rot:"x'"}, "Lw'":{pair:["R'"], rot:'x' }, Lw2:{pair:["R2"], rot:'x2'},
  Fw:{pair:["B"], rot:'z' }, "Fw'":{pair:["B'"], rot:"z'"}, Fw2:{pair:["B2"], rot:'z2'},
  Bw:{pair:["F"], rot:"z'"}, "Bw'":{pair:["F'"], rot:'z' }, Bw2:{pair:["F2"], rot:'z2'},
};
// rotation index lookup by generator word
const ROTIDX={};
F.ROTS.forEach((r,i)=>ROTIDX[r.seq.join('')||'id']=i);
function rotOf(name){
  const w = {x:'x',"x'":'xxx',x2:'xx',y:'y',"y'":'yyy',y2:'yy',z:'z',"z'":'zzz',z2:'zz'}[name];
  return ROTIDX[w];
}
const IDMAP=(()=>{const m={};for(const f of ['U','R','F','D','L','B']) m[f]=f;return m;})();
function composeMap(acc, name){
  const step=F.ROTS[rotOf(name)].map, out={};
  for(const f of ['U','R','F','D','L','B']) out[f]=acc[step[f]];
  return out;
}
const rename=(m,map)=>map[m[0]]+m.slice(1);
function expandSeq(str){
  const out=[]; let acc=IDMAP;
  for(const m of str.trim().split(/\s+/)){
    if(EXP[m]){ for(const p of EXP[m].pair) out.push(rename(p,acc)); acc=composeMap(acc, EXP[m].rot); }
    else out.push(rename(m,acc));
  }
  // reduce adjacent same-face moves
  const red=[];
  for(const m of out){ const n=red.length;
    if(n && red[n-1][0]===m[0]){ const t=(C.MOVE_AMT[red[n-1]]+C.MOVE_AMT[m])%4;
      red.pop(); if(t) red.push(C.mkMove(m[0],t)); }
    else red.push(m); }
  return red;
}

return {EXP,expandSeq,composeMap};
})();

const FE = (()=>{
// Fast DR-fe predicates.  d = colour axis (CO solved), b = build-face axis.

const EF=SL.EF, FF=f=>Math.floor(f/9), AXOF=c=>[0,1,2,0,1,2][c];
// slot j -> axis of that facelet
const EAXIS = EF.map(pr=>[AXOF(FF(pr[0])), AXOF(FF(pr[1]))]);
// reference facelet index of every slot under the axis-0 convention
const P0 = SL.PARTNER[0];
const EREF = EF.map(pr => EAXIS[EF.indexOf(pr)] && (AXOF(FF(pr[0]))===P0?0:(AXOF(FF(pr[1]))===P0?1:(AXOF(FF(pr[0]))===0?0:1))));
// home index of the d-coloured sticker of every piece (-1 when the piece has none)
const DIDX = [0,1,2].map(d => EF.map((pr,q)=> AXOF(FF(pr[0]))===d?0:(AXOF(FF(pr[1]))===d?1:-1)));

// every corner's d-coloured sticker lies on a b face
function coOnFace(s, d, b){
  for(let p=0;p<8;p++){
    const j=(C.IDX[d][s.cp[p]] + s.co[p]) % 3;
    if(C.SLOT_AXES[p][j]!==b) return false;
  }
  return true;
}
// the four SLICE[d] pieces sit in SLICE[b] positions
function sliceInFace(s, d, b){
  let n=0;
  for(const p of C.SLICE[b]) if(C.IN_SLICE[d][s.ep[p]]) n++;
  return n===4;
}
// fe : d-colour edges whose d sticker is off the b faces
function feCount(s, d, b){
  let n=0;
  for(let p=0;p<12;p++){
    const q=s.ep[p], j=DIDX[d][q];
    if(j<0) continue;                                   // slice piece, carries no d colour
    const slotIdx = (j===EREF[q]) ? (s.eo[0][p]?1-EREF[p]:EREF[p])
                                  : (s.eo[0][p]?EREF[p]:1-EREF[p]);
    if(EAXIS[p][slotIdx]!==b) n++;
  }
  return n;
}
// uniform orientation of the four SLICE[d] pieces with respect to axis e
function sEO(s, d, e){
  let n=0;
  for(let p=0;p<12;p++) if(C.IN_SLICE[d][s.ep[p]]) n+=s.eo[e][p];
  return n===0?1:(n===4?-1:0);
}
// DR-fe on (colour axis d, build face b) with slice-EO axis e
function isDRfe(s, d, b, e){
  return sEO(s,d,e)!==0 && coOnFace(s,d,b) && sliceInFace(s,d,b);
}
// How many slices a DR-fe state is from a DR.  fe alone does not decide it: the slice
// pieces' orientation on the colour axis d does too (for pieces in the b slice it equals
// their orientation on b and is the opposite of the one on the third axis).
//   oriented    : own face -> DR (fe 0) or DR-2s, another face -> DR-1s (fe 4) or DR-3s
//   misoriented : own face -> DR-3s,              another face -> DR-2s
// Build-face moves keep that orientation, and so does a slice, except one on the d axis
// from another face, which flips it - hence the counts.  tseitsei's examples (DR-1s,
// DR-2s, DR-3s and DR-2s 8fe) all come out this way.
function xsType(s, d, b){
  const o = sEO(s, d, d); if(!o) return null;
  const fe = feCount(s, d, b);
  if(b === d) return o > 0 ? (fe === 0 ? 'DR' : 'DR-2s') : 'DR-3s';
  return o > 0 ? (fe === 4 ? 'DR-1s' : 'DR-3s') : 'DR-2s';
}
// classification
const PAIRS=[["U","D'"],["U'","D"],["U2","D2"],["R","L'"],["R'","L"],["R2","L2"],
             ["F","B'"],["F'","B"],["F2","B2"]];
const PAIR_NAMES=["E","E'","E2","M","M'","M2","S","S'","S2"];
function classify(s, d, e){
  // offset 0 : built on its own axis
  if(isDRfe(s,d,d,e)) return {type:xsType(s,d,d), off:0, b:d, fe:feCount(s,d,d)};
  // offset 1 : built on one of the other two faces
  for(let b=0;b<3;b++){
    if(b===d) continue;
    if(!isDRfe(s,d,b,e)) continue;
    return {type:xsType(s,d,b), off:1, b, fe:feCount(s,d,b)};
  }
  // offset 2 : two slice pairs away from a plain DR-fe
  for(let i=0;i<9;i++){
    const v=C.applySeq(s,PAIRS[i]);
    for(let b=0;b<3;b++) if(isDRfe(v,d,b,e)) return {type:'DR-2s', off:2, b, fe:feCount(v,d,b), via:PAIR_NAMES[i]};
  }
  return null;
}

return {sEO,isDRfe,xsType,feCount,coOnFace,sliceInFace,classify,PAIR_NAMES,EAXIS,EREF,DIDX};
})();

const D = (()=>{

const FACE_EDGES = { U:[0,1,2,3], D:[4,5,6,7], F:[0,4,8,9], B:[1,5,10,11],
                            L:[2,6,8,10], R:[3,7,9,11] };
// DRM in the DR-fe sense: corners whose d sticker is off the b faces,
// and d-slice pieces missing from the b slice (counted twice, as usual)
function drmFe(s,d,b){
  let c=0;
  for(let p=0;p<8;p++){ const j=(C.IDX[d][s.cp[p]]+s.co[p])%3; if(C.SLOT_AXES[p][j]!==b) c++; }
  let out=0; for(const p of C.SLICE[b]) if(!C.IN_SLICE[d][s.ep[p]]) out++;
  return {c, e:2*out};
}
// moves that keep the slice EO alive
function rzpMoves(s, d, e, eoAltering){
  const base=S.eoMoveSet(e);
  if(!eoAltering) return base;
  const extra=[];
  for(const f of ['U','D','R','L','F','B']){
    if(C.FACE_AXIS[f]!==e) continue;
    let n=0; for(const p of FACE_EDGES[f]) if(C.IN_SLICE[d][s.ep[p]]) n++;
    if(n===0||n===4){ extra.push(f); extra.push(f+"'"); }
  }
  return extra.length? base.concat(extra) : base;
}
const TRIGGERS_STD = [
  ['R'],['R L'],['R U R'],["R U' R"],['R U2 R','L F2 L'],['R U L'],["R U' L"],
  ['R U2 L','L F2 R'],['R U2 F2 R','R D2 B2 L','L B2 U2 R','L F2 D2 L'],['R U2 D L'],
  ['R L U R L',"R L U' R L"],["R U F2 D' L"],["R U L' U' R"],["R U' R' U' R"],
  ["R F2 U' R"],["F D B2 D' F"],
];
const TRIGGERS_FE = [
  ['F R F',"F' R F"],          // 3c2e
  ["R' F R F'"],               // 4c2e  sledge
  ['M F'],                     // 4c4e  (= R L' U)
  ['M U2 F'],                  // 4c4e  (= R L' B2 U)
  ["F R U' L"],                // 7c8e
  ['R F2 R U R L'],            // 7c8e
  ['R U2 R U R L'],            // 7c8e
  ['R U L2 D R L'],            // 7c8e
  ['R Uw L2 D R L'],           // 7c8e
];
const FE_DRM = ['3c2e','4c2e','4c4e','4c4e','7c8e','7c8e','7c8e','7c8e','7c8e'];
function stdDRM(){
  return TRIGGERS_STD.map(g=>{ const st=C.applySeq(C.initState(), g[0].split(' '));
    const m=C.drm(st,0); return m.c+'c'+m.e+'e'; });
}

return {FACE_EDGES,drmFe,rzpMoves,TRIGGERS_STD,TRIGGERS_FE,FE_DRM,stdDRM};
})();

const P = (()=>{

// ---------- pruning table: distance to "all d stickers on the b faces" + slice in place ----------
const COD=[0,1,2].map(d=>{ // goal co coordinate for each (d,b)
  return [0,1,2].map(b=>{
    const v=new Int8Array(8); let sum=0;
    for(let p=0;p<8;p++){ let found=-1;
      for(let k=0;k<3;k++) if(C.SLOT_AXES[p][(k+C.IDX[d][p])%3]===b) found=k;
      if(found<0) return -1; v[p]=found; sum+=found; }
    if(sum%3!==0) return -1;
    let r=0; for(let p=6;p>=0;p--) r=r*3+v[p];
    return r;
  });
});
const TAB={};
function feTable(d,b){
  const key=d+'_'+b; if(TAB[key]) return TAB[key];
  const goalCo=COD[d][b]; if(goalCo<0){ TAB[key]=null; return null; }
  const N=2187*495, tab=new Uint8Array(N).fill(255);
  const combGoal=(()=>{ // comb coordinate whose occupied set is SLICE[b]
    const s=C.initState(); const tmp={...s};
    // build directly: positions SLICE[b] hold SLICE[d] pieces
    const arr=C.SLICE[b].slice().sort((x,y)=>x-y);
    return S.combCoord({ep:(()=>{const e=new Int8Array(12); let k=0;
        const dp=C.SLICE[d], other=[...Array(12).keys()].filter(i=>!C.IN_SLICE[d][i]);
        let oi=0;
        for(let p=0;p<12;p++){ if(arr.includes(p)) e[p]=dp[k++]; else e[p]=other[oi++]; }
        return e;})()}, d);
  })();
  const start=goalCo*495+combGoal; tab[start]=0;
  const q=new Int32Array(N); let head=0,tail=0; q[tail++]=start;
  const co=S.coMoveTable(d), cb=S.cbMoveTable();
  const mvs=C.MOVES;
  const cot=mvs.map(m=>co[m]), cbt=mvs.map(m=>cb[m]);
  while(head<tail){ const s=q[head++]; const c=(s/495)|0, b2=s%495, nd=tab[s]+1;
    for(let k=0;k<18;k++){ const ns=cot[k][c]*495+cbt[k][b2]; if(tab[ns]===255){ tab[ns]=nd; q[tail++]=ns; } } }
  TAB[key]=tab; return tab;
}
const feDist=(s,d,b)=>{ const t=feTable(d,b); if(!t) return 99;
  return t[S.coCoord(s,d)*495+S.combCoord(s,d)]; };

// ---------- classification for a fixed build face ----------
// d = colour axis, e = axis the slice EO is judged on, b = face the DR-fe is built on
// (b may be e itself).  The type follows FE.xsType.
function classifyFor(s,d,e,b){
  if(!FE.isDRfe(s,d,b,e)) return null;
  return {type:FE.xsType(s,d,b), fe:FE.feCount(s,d,b), off:b===d?0:1};
}

// lower bound on the moves needed to reach any DR-fe reading (used after a NISS switch,
// where the target axes are relabelled)
function feDistAny(st){
  let m=99;
  for(let d=0;d<3;d++) for(let b=0;b<3;b++){
    if(!feTable(d,b)) continue;
    const v=feDist(st,d,b); if(v<m) m=v;
  }
  return m;
}

return {feTable,feDist,classifyFor,feDistAny};
})();

const DR = (()=>{

// ---------- node plumbing ----------
function pushMove(arr, mv){
  const n=arr.length;
  if(n && arr[n-1][0]===mv[0]){ const t=(C.MOVE_AMT[arr[n-1]]+C.MOVE_AMT[mv])%4;
    if(t===0) return null; return arr.slice(0,n-1).concat([C.mkMove(mv[0],t)]); }
  return arr.concat([mv]);
}
const tot=n=>n.nm.length+n.im.length;
const mk=(Xs,Y,nm,im,sn,si,ls)=>({X:Xs,Y,nm,im,sn,si,ls});
const gX=n=>n.X||(n.X=S.invert(n.Y));
const gY=n=>n.Y||(n.Y=S.invert(n.X));
const side=(n,s)=>s==='n'?gX(n):gY(n);
const newStep=n=>mk(n.X,n.Y,n.nm,n.im,[],[],null);
function expand(node, s, mv){
  if(s==='n'){ const nm=pushMove(node.nm,mv); if(!nm) return null;
    return mk(S.rightMul(gX(node),mv), null, nm, node.im, node.sn.concat([mv]), node.si,'n'); }
  const im=pushMove(node.im,mv); if(!im) return null;
  return mk(null, S.rightMul(gY(node),mv), node.nm, im, node.sn, node.si.concat([mv]),'i');
}
const lastFace=(n,s)=>{const a=s==='n'?n.nm:n.im; return a.length?a[a.length-1][0]:'';};
// Slice EO can only be broken by a quarter turn on the EO axis, so the trailing block of
// EO-axis moves must be clockwise quarter turns.  This only holds when the side being
// turned is the side the slice EO is judged on - with NISS slice EO the last move of the
// turned side is unconstrained.
function seoTailOK(node, chk, e){
  const a = chk==='n'? node.sn : node.si;
  if(!a.length) return true;
  let i=a.length-1;
  if(C.FACE_AXIS[a[i][0]]!==e) return false;
  while(i>=0 && C.FACE_AXIS[a[i][0]]===e){ if(C.MOVE_AMT[a[i]]!==1) return false; i--; }
  return true;
}
// The RZP-Xs class is invariant under every b-axis move and every half turn, so only a
// quarter turn off the build face can end the step.
function rzpTailOK(node, chk, b){
  const a = chk==='n'? node.sn : node.si;
  if(!a.length) return true;
  const m=a[a.length-1];
  // clockwise only: X and X' share the same class (they differ by a half turn, which
  // preserves it and is available for free at the start of the next step)
  return C.FACE_AXIS[m[0]]!==b && C.MOVE_AMT[m]===1;
}
const stepEmpty=(n,s)=>((s==='n'?n.sn:n.si).length===0);
const FOPP={U:'D',D:'U',R:'L',L:'R',F:'B',B:'F'}, FORD={U:0,D:1,R:0,L:1,F:0,B:1};
function skip(node,s,mv){ const lf=lastFace(node,s); if(!lf) return false;
  const f=mv[0]; if(f===lf) return !stepEmpty(node,s);
  if(FOPP[lf]===f && FORD[f]<FORD[lf]) return true; return false; }
const slack=(n,s)=>{const st=s==='n'?n.sn:n.si, full=s==='n'?n.nm:n.im;
  return (st.length===0&&full.length>0)?1:0;};
function stepInfo(prev,cur){ const raw=cur.sn.length+cur.si.length;
  const t=cur.nm.length+cur.im.length, p=prev.nm.length+prev.im.length;
  return {n:[...cur.sn], i:[...cur.si], raw, cancel:raw-(t-p), total:t, ls:cur.ls}; }
function fmtStep(st){ const a=[]; if(st.n.length) a.push(st.n.join(' '));
  if(st.i.length) a.push('('+st.i.join(' ')+')'); return a.join(' ')||'.'; }
const fmtCount=st=>st.cancel>0?`${st.raw}-${st.cancel}/${st.total}`:`${st.raw}/${st.total}`;

// ---------- generic step search with a state-dependent move set ----------
function search(start, o){
  const {movesOf, gate, heur, sides, nissDuring, block1Cap, limit}=o;
  let budget=o.budget;
  const out=[], seen=new Set();
  const emit=(n,g)=>{ const k=n.nm.join(' ')+'|'+n.im.join(' ');
    if(seen.has(k)) return; seen.add(k); out.push({node:n, gate:g}); };
  const g0=gate(start); if(g0){ emit(start,g0); return out; }
  const one=(node,s)=>{
    if(out.length>=limit) return;
    const g=gate(node); if(g){ emit(node,g); if(!g.cont) return; }
    const rem=budget-tot(node); if(rem<=0) return;
    if(heur){ const h=heur(node,s); if(h!==null&&h>rem+slack(node,s)) return; }
    for(const mv of movesOf(node,s)){ if(skip(node,s,mv)) continue;
      const nx=expand(node,s,mv); if(!nx||tot(nx)>budget) continue; one(nx,s); }
  };
  // iterative deepening, so that short results are never crowded out by the cap
  for(let lim=tot(start); lim<=o.budget && out.length<limit; lim++){
    budget=lim;
    for(const s of sides) one(start,s);
  }
  budget=o.budget;
  if(nissDuring) for(const s0 of sides){ const s1=s0==='n'?'i':'n';
    const blk=(node,k)=>{ if(out.length>=limit) return;
      const g=gate(node); if(g){ emit(node,g); return; }
      if(tot(node)>=budget) return;
      one(node,s1); if(k>=block1Cap) return;
      for(const mv of movesOf(node,s0)){ if(skip(node,s0,mv)) continue;
        const nx=expand(node,s0,mv); if(!nx||tot(nx)>budget) continue; blk(nx,k+1); } };
    for(const mv of movesOf(start,s0)){ if(skip(start,s0,mv)) continue;
      const nx=expand(start,s0,mv); if(!nx||tot(nx)>budget) continue; blk(nx,1); } }
  return out;
}
const ALL=()=>C.MOVES;

// keep only one of the variants that differ purely in the direction of the last move,
// preferring the clockwise one
function dedupTail(list){
  const groups=new Map(), out=[];
  const lastOf=d=>{ const a=d.step.ls==='i'?d.step.i:d.step.n; return a.length?a[a.length-1]:null; };
  list.forEach((d,idx)=>{
    const a=d.step.ls==='i'?d.step.i:d.step.n;
    if(!a.length){ groups.set('e'+idx,[d]); return; }
    const other=d.step.ls==='i'?d.step.n:d.step.i;
    const key=(d.step.ls||'n')+'|'+other.join(' ')+'|'+a.slice(0,-1).join(' ')+'|'+a[a.length-1][0]
      +'|'+d.type+'|'+d.fe+'|'+d.step.total;
    if(!groups.has(key)) groups.set(key,[]);
    groups.get(key).push(d);
  });
  for(const g of groups.values()){
    g.sort((x,y)=>{ const lx=lastOf(x), ly=lastOf(y);
      return (lx?C.MOVE_AMT[lx]:0)-(ly?C.MOVE_AMT[ly]:0); });
    out.push(g[0]);
  }
  out.sort((x,y)=>x.step.total-y.step.total||fmtStep(x.step).localeCompare(fmtStep(y.step)));
  return out;
}
// ---------- main ----------
function runDRfe(scr,o){ const it=runDRfeGen(scr,o); let r=it.next();
  while(!r.done) r=it.next(); return r.value; }
function* runDRfeGen(scr, o){
  const opt=Object.assign({ seoMax:2, rzpMax:4, dr:{['DR-1s']:10,['DR-2s']:8,['DR-3s']:6,DR:10},
    nissSEO:true, seoND:false, rzpNB:true, rzpND:false, drNB:true, drND:false,
    eoAltering:true, block1Cap:2,
    trgStd:D.TRIGGERS_STD.map(()=>true), trgFe:D.TRIGGERS_FE.map(()=>true),
    maxSEO:200, maxRZP:400, maxDR:80 }, o||{});
  const X0=C.applySeq(C.initState(), C.parseScramble(scr));
  const root=mk(X0,null,[],[],[],[],null);
  const cls=new Set();
  D.stdDRM().forEach((k,i)=>{ if(opt.trgStd[i]) cls.add(k); });
  D.FE_DRM.forEach((k,i)=>{ if(opt.trgFe[i]) cls.add(k); });
  const drBudget=Math.max(...Object.values(opt.dr));
  const results=[]; const units=[]; const seenUnit=new Set(); let unit=0;
  for(let d=0;d<3;d++) for(let e=0;e<3;e++){
    if(e===d) continue;
    for(const mov of ['n','i']) for(const chk of (opt.nissSEO?['n','i']:[mov])){
      const seoNodes=search(newStep(root), {
        movesOf:ALL, budget:opt.seoMax,
        gate:n=>{ const v=FE.sEO(side(n,chk),d,e); if(!v) return null;
                  if(mov===chk && !seoTailOK(n,chk,e)) return null;
                  return {mis:v<0}; },
        heur:null, sides:[mov], nissDuring:opt.seoND&&opt.seoMax>=2,
        block1Cap:opt.seoMax, limit:opt.maxSEO });
      for(const so of seoNodes){
        const uk=d+'_'+e+'_'+chk+'_'+so.node.nm.join(' ')+'|'+so.node.im.join(' ');
        if(seenUnit.has(uk)) continue; seenUnit.add(uk);
        units.push({d,e,chk,so});
      }
    }
  }
  const total=units.length*3; yield {done:0,total};
  {
    for(const u of units){
      const {d,e,chk,so}=u; const sn=so.node;
        const entry={kind:'sEO', d, e, mis:so.gate.mis, chk, step:stepInfo(root,sn), children:[]};
        for(let b=0;b<3;b++){
          if(!P.feTable(d,b)) continue;
          const movesOf=(n,s)=>D.rzpMoves(side(n,s), d, e, opt.eoAltering);
          const bm=D.drmFe(side(sn,chk),d,b), baseKey=bm.c+'c'+bm.e+'e';
          const rzpNodes=search(newStep(sn), {
            movesOf, budget:opt.rzpMax,
            gate:n=>{ const m=D.drmFe(side(n,chk),d,b);
              if(m.c===0&&m.e===0) return null;
              const key=m.c+'c'+m.e+'e';
              if(!cls.has(key)) return null;
              if(tot(n)>0 && key===baseKey) return null;      // the last move must change the DRM
              if(!rzpTailOK(n,chk,b)) return null;
              return {drm:m, cont:true}; },
            heur:null, sides:opt.rzpNB?['n','i']:[chk], nissDuring:opt.rzpND,
            block1Cap:opt.block1Cap, limit:opt.maxRZP });
          for(const rz of rzpNodes){
            const rn=rz.node;
            const rEntry={kind:'RZP', b, drm:rz.gate.drm, step:stepInfo(sn,rn), children:[]};
            const drNodes=search(newStep(rn), {
              movesOf, budget:drBudget,
              gate:n=>{ const c=P.classifyFor(side(n,chk),d,e,b);
                if(!c || c.type==='DR') return null;      // a plain DR belongs to EDH
                if(tot(n)>opt.dr[c.type]) return null;
                return c; },
              heur:(n,s)=>s===chk? P.feDist(side(n,chk),d,b) : P.feDistAny(side(n,s)),
              sides:opt.drNB?['n','i']:[chk], nissDuring:opt.drND,
              block1Cap:opt.block1Cap, limit:opt.maxDR });
            for(const dr of drNodes)
              rEntry.children.push({kind:'DR', ...dr.gate, step:stepInfo(rn,dr.node),
                e, b, da:d, chk, st:side(dr.node,chk),
                seoStep:entry.step, rzpStep:rEntry.step, drm:rEntry.drm, mis:entry.mis, nm:[...dr.node.nm], im:[...dr.node.im], fin:null});
            rEntry.children.sort((a,b2)=>a.step.total-b2.step.total
              || fmtStep(a.step).localeCompare(fmtStep(b2.step)));
            rEntry.children=dedupTail(rEntry.children);
            if(rEntry.children.length) entry.children.push(rEntry);
          }
          unit++; yield {done:Math.min(unit,total), total};
        }
      if(entry.children.length) results.push(entry);
    }
  }
  return results;
}

// ---------- slice fix : reach a genuine DR, then the usual optimal finish ----------
const HMOVES=[0,1,2].map(b=>{
  const qt={0:['U','D'],1:['R','L'],2:['F','B']}[b];
  const out=[]; for(const f of qt){ out.push(f, f+'2', f+"'"); }
  for(const f of ['U','R','F','D','L','B']) if(!qt.includes(f)) out.push(f+'2');
  return out;
});
const SPAIR=[["U","D'"],["U'","D"],["U2","D2"],["R","L'"],["R'","L"],["R2","L2"],
             ["F","B'"],["F'","B"],["F2","B2"]];
function fullDRaxis(s){
  for(let a=0;a<3;a++){
    if(C.badCorners(s,a)||C.badDrEdges(s,a)) continue;
    let ok=true; for(let x=0;x<3;x++){ if(x===a) continue; if(!C.eoSolved(s,x)) ok=false; }
    if(ok) return a;
  }
  return -1;
}
// enumerate sequences over the build-face domino group that use exactly one slice pair

// ---- pruning for the slice-fix setup ----
// A DR-1s becomes a genuine DR only when the four flipped edges are gathered into one
// slice layer, so the distance to that configuration is a lower bound on the setup.
const COMB_LIST=(()=>{const o=[];for(let a=0;a<12;a++)for(let b=a+1;b<12;b++)
  for(let c=b+1;c<12;c++)for(let d=c+1;d<12;d++)o.push([a,b,c,d]);return o;})();
const COMB_ID=new Map(); COMB_LIST.forEach((c,i)=>COMB_ID.set(c.join(','),i));
const combOf=arr=>COMB_ID.get(arr.slice().sort((x,y)=>x-y).join(','));
const GTRANS=[];                 // where each of those moves takes four edges (as COMB_LIST numbers)
const GATHER=[0,1,2].map(b=>{
  const H=HMOVES[b];
  const trans=GTRANS[b]=H.map(m=>{ const st=C.applySeq(C.initState(),[m]); const t=new Int16Array(495);
    for(let i=0;i<495;i++){ const set=new Uint8Array(12); for(const p of COMB_LIST[i]) set[p]=1;
      const out=[]; for(let p=0;p<12;p++) if(set[st.ep[p]]) out.push(p);
      t[i]=combOf(out); }
    return t; });
  const tab=new Uint8Array(495).fill(255); const q=[];
  for(let a=0;a<3;a++){ const i=combOf(C.SLICE[a]); tab[i]=0; q.push(i); }
  for(let h=0;h<q.length;h++){ const cur=q[h];
    for(const t of trans){ const n=t[cur]; if(tab[n]===255){ tab[n]=tab[cur]+1; q.push(n); } } }
  return tab;
});
function fePieces(s, d, b){
  const out=[];
  for(let p=0;p<12;p++){
    const q=s.ep[p], j=FE.DIDX[d][q];
    if(j<0) continue;
    const idx=(j===FE.EREF[q]) ? (s.eo[0][p]?1-FE.EREF[p]:FE.EREF[p])
                               : (s.eo[0][p]?FE.EREF[p]:1-FE.EREF[p]);
    if(FE.EAXIS[p][idx]!==b) out.push(q);
  }
  return out;
}
function gatherDist(s, pieces, b){
  const pos=[]; for(let p=0;p<12;p++) if(pieces.includes(s.ep[p])) pos.push(p);
  if(pos.length!==4) return 0;
  const v=GATHER[b][combOf(pos)];
  return v===255?99:v;
}

// one-slice units.  A slice pair merged with a half turn on the same face is still a
// single slice and still costs two moves, so all four quarter-turn combinations are used.
const SUNIT=(()=>{
  const out=[];
  for(const [a,b] of [['U','D'],['R','L'],['F','B']]){
    for(const x of [a,a+"'"]) for(const y of [b,b+"'"]) out.push([x,y]);
    out.push([a+'2',b+'2']);
  }
  return out;
})();
// setup in the build-face domino group, then exactly one slice unit, ending there:
// any move after the slice would be a DR-preserving move and belongs to the finish
// The slice is always the last move of a step (the four flipped edges are gathered
// first, then sliced), and it can only work when they already sit in one slice layer.
// So: expand H-moves only, and try slices exclusively at gathered nodes.
function gatheredSlice(s, pieces){
  const pos=[]; for(let p=0;p<12;p++) if(pieces.includes(s.ep[p])) pos.push(p);
  if(pos.length!==4) return -1;
  for(let k=0;k<3;k++){ let ok=true; for(const p of pos) if(!C.IN_SLICE[k][p]) ok=false; if(ok) return k; }
  return -1;
}
// The exhaustive form (cut given).  The setup moves make up the DR group of face axis b, so
// where the walk stands is the start with one element of that group after it: the element is
// kept as its finish coordinates (three table steps a move), which also tells a state met again
// from a new one, and the four flipped edges as one number.  The cube itself is only turned
// for a slice that is tried.
const HIX=[null,null,null], SL3=C.SLICE.map(x=>combOf(x));
// The elements a walk has met, with their least cost: a table that is emptied by raising its
// stamp (a scan makes thousands of short walks), one for each walk under way.
const MET=[]; let metN=0;
function metTable(){
  const M=MET[metN]||(MET[metN]={ bits:14, id:new Uint32Array(1<<14), v:new Uint32Array(1<<14), stamp:0, n:0 }); metN++;
  M.n=0; if(++M.stamp>=(1<<21)){ M.v.fill(0); M.stamp=1; }
  return M;
}
// was (id, z) met at this cost or less?  If not, it is noted
function metBefore(M, id, z, cost){
  if(M.n>(1<<M.bits)*0.6){                 // twice the size
    const { id:I, v:V, bits }=M; M.bits++; M.id=new Uint32Array(1<<M.bits); M.v=new Uint32Array(1<<M.bits); M.n=0;
    for(let i=0;i<(1<<bits);i++) if(V[i]>>>11===M.stamp) metBefore(M,I[i],V[i]&31,V[i]>>>5&63);
  }
  const mask=(1<<M.bits)-1, st=M.stamp; let i=(Math.imul(id,0x9E3779B1)^Math.imul(z,0x85EBCA6B))>>>(32-M.bits);
  for(;;){ const v=M.v[i];
    if(v>>>11!==st){ M.id[i]=id; M.v[i]=(st<<11|cost<<5|z)>>>0; M.n++; return false; }
    if(M.id[i]===id && (v&31)===z){ if((v>>>5&63)<=cost) return true; M.v[i]=(st<<11|cost<<5|z)>>>0; return false; }
    i=(i+1)&mask; }
}
// After a slice with two moves left only a state one slice from a DR is of use: those, for each
// DR axis, as the search's coordinates (the DR itself: 1, one slice before it: 2)
let NEAR1=null;
function near1(){
  if(NEAR1) return NEAR1;
  const mv=SUNIT.map(p=>p.map(m=>MOVES.indexOf(m)));
  return NEAR1=[0,1,2].map(a=>{ const T=flatT(a), m=new Map();
    for(const g of prune(a,'DR').goals){ const [e,c,k]=g.split(',').map(Number); m.set((e*2187+c)*495+k,1);
      for(const [x,y] of mv){ const e1=T.eo[T.eo[e*NM+x]*NM+y], c1=T.co[T.co[c*NM+x]*NM+y], k1=T.cb[T.cb[k*NM+x]*NM+y], q=(e1*2187+c1)*495+k1; if(!m.has(q)) m.set(q,2); } }
    return { T, m, mv }; });
}
// (last: the cost at which that is so: a hit there which is no such state is left out)
function sliceWalk(state, b, maxCost, onHit, pieces, cut, last){
  const H=HMOVES[b], n=H.length, OPPF={U:'D',D:'U',R:'L',L:'R',F:'B',B:'F'};
  const { CP, UE, SE } = S.turnTables(), K=HIX[b]||(HIX[b]=H.map(m=>S.dmIndex(m,b))), G=GATHER[b], GT=GTRANS[b];
  const M=metTable(), st=[state], seq=[]; let have=0;
  // the coordinates of each point of the walk on the three axes, when they are asked for
  const N1=pieces||last==null? null : near1(), X=[]; let hx=-1;
  const xAt=d=>{ if(hx<0){ X[0]=[0,1,2].map(a=>[eoIndex(state,a),S.coCoord(state,a),S.combCoord(state,a)]); hx=0; }
    while(hx<d){ const m=MOVES.indexOf(seq[hx]); X[hx+1]=X[hx].map(([e,c,k],a)=>{ const T=N1[a].T; return [T.eo[e*NM+m],T.co[c*NM+m],T.cb[k*NM+m]]; }); hx++; } return X[d]; };
  const useful=(x,u)=>{ for(let a=0;a<3;a++){ const { T, m, mv }=N1[a], [e,c,k]=x[a], p=mv[u][0], q=mv[u][1];
      const c1=T.co[T.co[c*NM+p]*NM+q], k1=T.cb[T.cb[k*NM+p]*NM+q]; if(m.has((T.eo[T.eo[e*NM+p]*NM+q]*2187+c1)*495+k1)) return true; } return false; };
  const at=d=>{ while(have<d){ st[have+1]=C.applyMove(st[have],seq[have]); have++; } return st[d]; };
  let g0=-1; if(pieces){ const pos=[]; for(let p=0;p<12;p++) if(pieces.includes(state.ep[p])) pos.push(p); g0=combOf(pos); }
  const rec=(x,y,z,g,cost,lastFace)=>{
    if(cut!==NO_CUT && cut(at(cost),cost)) return;
    if(metBefore(M,x*40320+y,z,cost)) return;
    if(cost+2<=maxCost){
      const k=pieces? SL3.indexOf(g) : -2;
      if(k!==-1){
        const from=k>=0? 5*k : 0, to=k>=0? 5*k+5 : SUNIT.length, few=N1&&cost+2>=last;
        for(let u=from;u<to;u++){ const p=SUNIT[u];
          if(p[0][0]===lastFace || (few && !useful(xAt(cost),u))) continue;
          onHit(C.applySeq(at(cost),p), seq.concat([p[0],p[1]]), cost+2); }
      }
    }
    if(cost>=maxCost-2) return;
    if(pieces && (G[g]===255?99:G[g])>maxCost-cost-2) return;
    for(let i=0;i<n;i++){ const m=H[i]; if(m[0]===lastFace) continue;
      if(OPPF[lastFace]===m[0] && m[0]<lastFace) continue;
      const k=K[i]; seq.push(m);
      rec(CP[x*10+k],UE[y*10+k],SE[z*10+k],pieces?GT[i][g]:-1,cost+1,m[0]);
      seq.pop(); if(have>cost) have=cost; if(hx>cost) hx=cost; }
  };
  try{ rec(0,0,0,g0,0,''); } finally{ metN--; }
}
const NO_CUT=()=>false;
function oneSliceStep(state, b, maxCost, onHit, pieces, cut, last){
  if(cut) return sliceWalk(state, b, maxCost, onHit, pieces, cut, last);
  const H=HMOVES[b];
  const rec=(s, seq, cost, lastFace)=>{
    if(cost+2<=maxCost){
      const k = pieces? gatheredSlice(s,pieces) : -2;
      if(k!==-1){
        const from = k>=0? 5*k : 0, to = k>=0? 5*k+5 : SUNIT.length;
        for(let u=from;u<to;u++){ const p=SUNIT[u];
          if(p[0][0]===lastFace) continue;
          onHit(C.applySeq(s,p), seq.concat([p[0],p[1]]), cost+2);
        }
      }
    }
    if(cost>=maxCost-2) return;
    if(pieces){ const g=gatherDist(s,pieces,b); if(g>maxCost-cost-2) return; }
    for(const m of H){ if(m[0]===lastFace) continue;
      rec(C.applyMove(s,m), seq.concat([m]), cost+1, m[0]); }
  };
  rec(state, [], 0, '');
}
// Every slice fix in the framework (build-face domino setup, then a slice, once per
// slice the state is away), up to maxCost moves in all, with nothing kept back: each
// stage is walked in full and the next stage starts from every distinct state, once at
// its cheapest cost.  cut(state, cost) may stop a branch (a lower bound past the target).
function feScanAll(state, e, b0, type, da0, maxCost, onDR, cut){
  const seen=new Map();
  // a cube as text of two numbers: the corners and the flips, the edges' places
  const keyOf=s=>{ let c=0, e=0, f=0; const { co, ep, eo }=s; for(let i=0;i<7;i++) c=c*3+co[i];
    for(let i=0;i<11;i++) f=f*2+eo[0][i]; for(let i=0;i<12;i++) e=e*16+ep[i];
    return ((H.permIndex(s.cp)*2187+c)*2048+f)+'.'+e; };
  // every slice still to come costs two moves: a state that is DR-ks under every reading
  // keeps 2(k-1) moves back from this stage for the slices after it
  const minRank=st=>{ let r=3; for(let e2=0;e2<3;e2++){ const c=classifyAny(st,e2); if(c && RANK[c.type]<r) r=RANK[c.type]; } return r; };
  const stage=(st, pre, cost, b, da, rank)=>{
    const pcs = rank===1? fePieces(st, da, b) : null;
    const later = rank>1? 2*(minRank(st)-1) : 0;
    oneSliceStep(st, b, maxCost-cost-Math.max(0, later), (st2, seq, c2)=>{
      const tot=cost+c2, a=fullDRaxis(st2);
      if(a>=0){ onDR(pre.concat(seq), a, tot, S.toDomino(st2,a)); return; }
      if(rank===1) return;
      const cl=classifyAny(st2,e);
      if(!cl || RANK[cl.type]>=rank) return;
      const k=keyOf(st2)+'|'+RANK[cl.type];
      const o=seen.get(k); if(o!==undefined && o<=tot) return;
      seen.set(k, tot);
      stage(st2, pre.concat(seq), tot, cl.b, cl.d, RANK[cl.type]);
    }, pcs && pcs.length===4? pcs : null, cut===NO_CUT? cut : (s, c)=>cut(s, cost+c), maxCost-cost-2);
  };
  stage(state, [], 0, b0, da0, RANK[type]);
}
const RANK={DR:0,'DR-1s':1,'DR-2s':2,'DR-3s':3};
function classifyAny(s,e){                       // best available reading
  let best=null;
  for(let d=0;d<3;d++){ if(d===e) continue;
    for(let b=0;b<3;b++){ const c=P.classifyFor(s,d,e,b);
      if(c && (!best||RANK[c.type]<RANK[best.type])) best={...c,d,b}; } }
  return best;
}
// reduce a DR-fe state to a genuine DR, one slice at a time
// Explore every (H-moves + one slice) continuation up to the depth cap.  Each state that
// reaches a genuine DR is scored by (moves so far) + (lower bound on the optimal finish),
// and the best-scoring candidates are kept - the shortest slice fix is not privileged.
// Walk every (H-moves + one slice) continuation up to the depth cap and hand each
// genuine DR to the callback.  Nothing is discarded here - the caller prunes.
function feScan(state, e, b0, type, da0, stageMax, totalMax, onDR){
  let level=[{st:state, seq:[], cost:0, b:b0, da:da0, rank:RANK[type]}];
  let any=false;
  for(let stage=0; stage<3; stage++){
    const next=[]; const seen=new Set();
    for(const n of level){
      const budget=Math.min(stageMax, totalMax-n.cost);
      if(budget<2) continue;
      const pcs = n.rank===1? fePieces(n.st, n.da, n.b) : null;
      oneSliceStep(n.st, n.b, budget, (st2, seq, cost)=>{
        const a=fullDRaxis(st2);
        if(a>=0){ any=true; onDR(n.seq.concat(seq), a, n.cost+cost, S.toDomino(st2,a)); return; }
        if(any || n.rank===1) return;            // a DR-1s needs no intermediate stage
        if(next.length>3000) return;
        const cl=classifyAny(st2,e);
        if(cl && RANK[cl.type]<n.rank){
          const k=cl.type+'|'+(n.cost+cost)+'|'+seq.join(' ');
          if(!seen.has(k)){ seen.add(k);
            next.push({st:st2, seq:n.seq.concat(seq), cost:n.cost+cost, b:cl.b, da:cl.d, rank:RANK[cl.type]}); }
        }
      }, pcs && pcs.length===4? pcs : null);
    }
    if(any) return;
    next.sort((x,y)=>x.cost-y.cost||x.rank-y.rank);
    level=next.slice(0,8);
    if(!level.length) return;
  }
}
const reduceSeq=a=>{const o=[];for(const m of a){const n=o.length;
  if(n&&o[n-1][0]===m[0]){const t=(C.MOVE_AMT[o[n-1]]+C.MOVE_AMT[m])%4;o.pop();if(t)o.push(C.mkMove(m[0],t));}
  else o.push(m);} return o;};
function computeFeFinish(d, stageMax=7, slack=2, all=false){
  if(d.fin!==null) return d.fin;
  const onI = d.chk==='i';
  const A = onI? d.im : d.nm, B = onI? d.nm : d.im;
  const lin=x=>reduceSeq(onI? B.concat(C.invertSeq(x)) : x.concat(C.invertSeq(B))).length;
  // pass 1 - collect every genuine DR with its cheap lower bound
  const cand=[]; let minLen=99;
  // Thousands of different fixes reach the very same DR state; the optimal finish only
  // depends on that state, so keep one representative per (state, moves-to-DR).
  const seenDR=new Map();
  feScan(d.st, d.e, d.b, d.type, d.da||0, stageMax, stageMax*3, (seq, axis, len, dom)=>{
    if(len<minLen) minLen=len;
    if(len>minLen+slack || cand.length>4000) return;
    const a1=reduceSeq(A.concat(seq));
    const drLen=a1.length+B.length;
    const key=axis+'|'+dom.cp.join(',')+'|'+dom.ep.join(',');
    const old=seenDR.get(key);
    if(old!==undefined && old<=drLen) return;          // an equal or shorter route exists
    let lb=0; try{ lb=S.finishCoords(dom).lb; }catch(err){ lb=0; }
    seenDR.set(key, drLen);
    cand.push({seq, axis, dom, lb, a1, drLen});
  });
  // pass 2 - solve in order of (moves to DR) + (finish bound), stopping when it cannot improve.
  // The bound is loose (typically five or six under the true finish), so also cap how many
  // candidates are actually solved: they are sorted best-first, and the tail almost never
  // improves on what the head already found.
  const use=cand.filter(x=>x.seq.length<=minLen+slack)
                .sort((x,y)=>(x.drLen+x.lb)-(y.drLen+y.lb));
  let best=null, alts=[], solved=0;
  const CAP=all?120:60;
  for(const x of use){
    if(best && x.drLen+x.lb-2>best.total) break;
    if(best && solved>=CAP) break;
    // only a finish short enough to beat the current best is of any use
    const cap = best? Math.min(20, best.total-x.drLen+2) : 20;
    if(cap<x.lb) continue;
    solved++;
    const r=S.solveFinish(x.dom, all?8:1, cap);
    if(r.len<0) continue;
    for(const sol of r.sols){
      const fin=S.fromDomino(sol, x.axis);
      const total=lin(reduceSeq(x.a1.concat(fin)));
      const sub=S.htrSubset(x.dom.cp);
      const item={fix:x.seq, drLen:x.drLen, fin, finLen:r.len, total, axis:x.axis,
                  subset:sub.name, htrE:S.htrBadEdges(x.dom.ep)};
      if(!best || total<best.total){ best={ok:true, ...item, onI}; alts=[item]; }
      else if(all && total===best.total && alts.length<12) alts.push(item);
      if(!all) break;
    }
  }
  d.fin = best? {...best, alts} : {ok:false};
  return d.fin;
}
function collectFe(res){ const o=[];
  for(const s of res) for(const r of s.children) for(const d of r.children) o.push(d);
  return o; }

return {NO_CUT,runDRfe,runDRfeGen,newStep,stepInfo,fmtStep,fmtCount,feScan,feScanAll,computeFeFinish,collectFe};
})();

const W = (()=>{
// wrong-axis EO / RZP / DR

// axis on which the d-coloured sticker of the edge at p currently lies
function stickerAxis(s, p, d){
  const q=s.ep[p], j=FE.DIDX[d][q];
  if(j<0) return -1;                                  // not a d-colour edge
  const idx=(j===FE.EREF[q]) ? (s.eo[0][p]?1-FE.EREF[p]:FE.EREF[p])
                             : (s.eo[0][p]?FE.EREF[p]:1-FE.EREF[p]);
  return FE.EAXIS[p][idx];
}
// "bad" (flipped) in torchlight's sense, judged with layer axis a:
//   in the a-slice  -> the d sticker must lie on a d face
//   otherwise       -> the d sticker must lie on an a face
function isFlipped(s, p, d, a){
  const ax=stickerAxis(s,p,d);
  if(ax<0) return false;
  return C.IN_SLICE[a][p] ? ax!==d : ax!==a;
}
function flippedCount(s, d, a){
  let n=0; for(let p=0;p<12;p++) if(isFlipped(s,p,d,a)) n++;
  return n;
}
// wrong-axis EO on colour axis d:  d-slice edges oriented on d, and exactly 4 flipped
function isWAEO(s, d){
  for(let p=0;p<12;p++) if(C.IN_SLICE[d][s.ep[p]] && s.eo[d][p]) return false;
  const o=[0,1,2].filter(a=>a!==d);
  return flippedCount(s,d,o[0])===4 && flippedCount(s,d,o[1])===4;
}
// moves that preserve wrong-axis EO: quarter turns off the d axis, half turns on it
function waMoves(d){
  const out=[];
  for(const f of ['U','D','R','L','F','B']){
    if(C.FACE_AXIS[f]===d) out.push(f+'2');
    else { out.push(f); out.push(f+'2'); out.push(f+"'"); }
  }
  return out;
}
// RZP: reduce the d-colour corner stickers onto the b faces.
//  Xc = corners whose d sticker is on b   |   Ye = 2 x (non-d-slice edges sitting in the f slice)
//  fs = how many of those edges are flipped
// The face pair we look at also fixes the slice layer:  U/D face -> E slice,
// R/L face -> M slice.  Bad edges are the ones in that slice that do not belong there.
// Xc counts the BAD corners: those whose d-coloured sticker is not on a b face.
// Ye counts the misplaced edges as usual, and fs is how many of those are flipped.
function waRZP(s, d, b){
  let good=0;
  for(let p=0;p<8;p++){ const j=(C.IDX[d][s.cp[p]]+s.co[p])%3; if(C.SLOT_AXES[p][j]===b) good++; }
  let e=0, fs=0;
  for(const p of C.SLICE[b]) if(!C.IN_SLICE[d][s.ep[p]]){ e++; if(isFlipped(s,p,d,b)) fs++; }
  return {c:8-good, e:2*e, fs};
}
const WA_TRIGGERS = [
  {seq:'Rw',    label:'Rw',      drm:'4c4e', fs:0},
  {seq:'R U L', label:'R U L',   drm:'3c2e', fs:1},
  {seq:'R U R', label:'R U R',   drm:'7c8e', fs:1},
];
function isDR(s, d){
  if(C.badCorners(s,d)||C.badDrEdges(s,d)) return false;
  for(let x=0;x<3;x++){ if(x===d) continue; if(!C.eoSolved(s,x)) return false; }
  return true;
}
function anyDR(s){ for(let d=0;d<3;d++) if(isDR(s,d)) return d; return -1; }

return {isFlipped,flippedCount,isWAEO,waMoves,waRZP,WA_TRIGGERS,isDR,anyDR};
})();

const WR = (()=>{

// distance to the DR-like configuration (d-colour corner stickers on b, d-slice edges
// inside the b slice) using only the wrong-axis EO preserving moves
// Lower bound on the moves needed to reach a position where an enabled trigger fires.
// The goal set is every (corner-orientation, slice-placement) coordinate whose DRM matches
// one of the enabled triggers, so the bound stays admissible for a setup+trigger finish.
const CL=(()=>{const o=[];for(let a=0;a<12;a++)for(let b=a+1;b<12;b++)
  for(let c=b+1;c<12;c++)for(let d=c+1;d<12;d++)o.push([a,b,c,d]);return o;})();
const WTAB={};
// One table per (colour axis, face, trigger).  Each is a single-goal BFS over the
// (corner-orientation, slice-placement) coordinate, seeded with the exact DRM+fs that the
// trigger fires on, and the bound adds that trigger's own length.  Taking the minimum over
// the enabled triggers keeps the bound admissible while staying far tighter than one
// multi-goal table over every DRM at once.
const badOf=d=>{ const t=new Uint8Array(2187);
  for(let i=0;i<2187;i++){ const v=new Int8Array(8); let x=i,sum=0;
    for(let p=0;p<7;p++){ v[p]=x%3; x=(x-v[p])/3; sum+=v[p]; }
    v[7]=(3-sum%3)%3; t[i]=v; }
  return t; };
function coBad(d,b){                       // bad corner count for each CO coordinate
  const t=new Uint8Array(2187);
  for(let i=0;i<2187;i++){
    const v=new Int8Array(8); let x=i,sum=0;
    for(let p=0;p<7;p++){ v[p]=x%3; x=(x-v[p])/3; sum+=v[p]; }
    v[7]=(3-sum%3)%3;
    let good=0; for(let p=0;p<8;p++) if(C.SLOT_AXES[p][(v[p]+C.IDX[d][p])%3]===b) good++;
    t[i]=8-good;
  }
  return t;
}
function edgeBad(d,b){                     // Ye for each slice-placement coordinate
  const t=new Uint8Array(495);
  for(let i=0;i<495;i++){ let ov=0; for(const p of CL[i]) if(C.IN_SLICE[b][p]) ov++;
    t[i]=2*(4-ov); }
  return t;
}
function waTable(d, b, drm){
  const kk=d+'_'+b+'_'+drm;
  if(kk in WTAB) return WTAB[kk];
  const cB=coBad(d,b), eB=edgeBad(d,b);
  const N=2187*495, tab=new Uint8Array(N).fill(255);
  const q=new Int32Array(N); let h=0,t=0;
  for(let i=0;i<2187;i++){ const c=cB[i];
    for(let j=0;j<495;j++) if(c+'c'+eB[j]+'e'===drm){ const x=i*495+j; tab[x]=0; q[t++]=x; } }
  if(!t){ WTAB[kk]=null; return null; }
  const mv=W.waMoves(d), co=S.coMoveTable(d), cb=S.cbMoveTable();
  const cot=mv.map(m=>co[m]), cbt=mv.map(m=>cb[m]);
  while(h<t){ const x=q[h++], c=(x/495)|0, e=x%495, nd=tab[x]+1;
    for(let i=0;i<cot.length;i++){ const ns=cot[i][c]*495+cbt[i][e];
      if(tab[ns]===255){ tab[ns]=nd; q[t++]=ns; } } }
  WTAB[kk]=tab; return tab;
}
// Exact distance to a real DR (0c0e) using the wrong-axis EO preserving moves.  Every
// solution ends at a DR, so this is always a valid lower bound and it is far tighter than
// the trigger-DRM tables once the search gets deep.
const DTAB={};
// The DR that a wrong-axis solve reaches always sits on the colour axis d itself, so the
// goal is simply "CO solved and the d-slice edges home" in d's own coordinates.  A single
// goal makes this far tighter than the trigger-DRM tables.
function waDRTable(d){
  const k=''+d; if(k in DTAB) return DTAB[k];
  const N=2187*495, tab=new Uint8Array(N).fill(255);
  const q=new Int32Array(N); let h=0,t=0;
  const goal=S.coCoord(C.initState(),d)*495+S.combCoord(C.initState(),d);
  tab[goal]=0; q[t++]=goal;
  const mv=W.waMoves(d), co=S.coMoveTable(d), cb=S.cbMoveTable();
  const cot=mv.map(m=>co[m]), cbt=mv.map(m=>cb[m]);
  while(h<t){ const x=q[h++], c=(x/495)|0, e=x%495, nd=tab[x]+1;
    for(let i=0;i<cot.length;i++){ const ns=cot[i][c]*495+cbt[i][e];
      if(tab[ns]===255){ tab[ns]=nd; q[t++]=ns; } } }
  DTAB[k]=tab; return tab;
}
// bound = min over enabled triggers of (distance to that trigger's DRM) + (its length)
function waBound(vars, d, b){
  const seen=new Map();
  for(const v of vars){ const cur=seen.get(v.drm);
    if(cur===undefined || v.moves.length<cur) seen.set(v.drm, v.moves.length); }
  const parts=[];
  for(const [drm,len] of seen){ const tb=waTable(d,b,drm); if(tb) parts.push({tb,len}); }
  if(!parts.length) return null;
  // collapse the per-trigger tables into one, so a lookup is a single array read
  const N=2187*495, merged=new Uint8Array(N).fill(99);
  for(const p of parts){ const tb=p.tb, add=p.len;
    for(let i=0;i<N;i++){ const x=tb[i]; if(x===255) continue;
      const v=x+add; if(v<merged[i]) merged[i]=v; } }
  const dt=waDRTable(d);
  if(dt) for(let i=0;i<N;i++){ const x=dt[i];
    if(x!==255 && x>merged[i]) merged[i]=x; }
  return s=>merged[S.coCoord(s,d)*495+S.combCoord(s,d)];
}

// ---- node plumbing (single sided: wrong-axis EO is not NISS preserved) ----
function pushMove(arr, mv){
  const n=arr.length;
  if(n && arr[n-1][0]===mv[0]){ const t=(C.MOVE_AMT[arr[n-1]]+C.MOVE_AMT[mv])%4;
    if(t===0) return null; return arr.slice(0,n-1).concat([C.mkMove(mv[0],t)]); }
  return arr.concat([mv]);
}
const FOPP={U:'D',D:'U',R:'L',L:'R',F:'B',B:'F'}, FORD={U:0,D:1,R:0,L:1,F:0,B:1};
function skip(seq, stepLen, mv){
  if(!seq.length) return false;
  const lf=seq[seq.length-1][0], f=mv[0];
  if(f===lf) return stepLen>0;                       // merging only at a step boundary
  if(FOPP[lf]===f && FORD[f]<FORD[lf]) return true;
  return false;
}
const mk=(st,seq,step)=>({st,seq,step});
// The trailing block of moves on `axis` must be clockwise quarter turns.  Anything else
// either belongs to the next step's move set (so it can be deferred at no cost) or is
// recovered by the half turn that opens the next step.
function tailOK(seq, from, axis){
  if(seq.length<=from) return true;
  let i=seq.length-1;
  if(C.FACE_AXIS[seq[i][0]]!==axis) return false;
  while(i>=0 && C.FACE_AXIS[seq[i][0]]===axis){
    if(C.MOVE_AMT[seq[i]]!==1) return false;
    i--;
  }
  return true;
}
function fmtSeq(a){ return a.length? a.join(' ') : '.'; }
function cnt(step, raw, total){ const can=raw-step;
  return can>0? `${raw}-${can}/${total}` : `${raw}/${total}`; }

// ---- trigger variants: all symmetric images that fit (colour axis d, face b) ----
const VC={};
const VEC={U:[0,1,0],D:[0,-1,0],R:[1,0,0],L:[-1,0,0],F:[0,0,1],B:[0,0,-1]};
const FACEOF=v=>Object.keys(VEC).find(k=>VEC[k].every((x,i)=>x===v[i]));
const SYMS=(()=>{ const out=[], perms=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];
  for(const p of perms) for(let m=0;m<8;m++){
    const s=[(m&1)?-1:1,(m&2)?-1:1,(m&4)?-1:1];
    const sgn=(p[0]===0?(p[1]===1?1:-1):p[0]===1?(p[1]===2?1:-1):(p[1]===0?1:-1));
    const map={};
    for(const f of Object.keys(VEC)){ const v=VEC[f], r=[0,0,0];
      for(let i=0;i<3;i++) r[p[i]]=s[i]*v[i]; map[f]=FACEOF(r); }
    out.push({map, mirror:sgn*s[0]*s[1]*s[2]<0});
  } return out; })();
function waVariants(d, b, enabled){
  const key=d+'_'+b+'_'+enabled.join('');
  if(VC[key]) return VC[key];
  const seen=new Set(), out=[];
  W.WA_TRIGGERS.forEach((t,i)=>{
    if(!enabled[i]) return;
    const base=X.expandSeq(t.seq);                    // Rw -> L, etc.
    for(const sy of SYMS){
      // the reference solve has colour axis FB and face pair UD
      if(C.FACE_AXIS[sy.map['F']]!==d) continue;
      if(C.FACE_AXIS[sy.map['U']]!==b) continue;
      const mv=base.map(m=>{ let a=C.MOVE_AMT[m]; if(sy.mirror&&a!==2) a=4-a;
        return C.mkMove(sy.map[m[0]],a); });
      const k=mv.join(' ');
      if(seen.has(k)) continue; seen.add(k);
      out.push({moves:mv, gi:i, drm:t.drm, fs:t.fs, label:t.label});
    }
  });
  out.sort((x,y)=>x.moves.length-y.moves.length);
  VC[key]=out; return out;
}

// ---- main ----
function runWA(scr, o){ const it=runWAGen(scr,o); let r=it.next();
  while(!r.done) r=it.next(); return r.value; }
function* runWAGen(scrStr, opt0){
  const opt=Object.assign({eoMax:2, rzpMax:3, drMax:11,
    triggers:W.WA_TRIGGERS.map(()=>true), maxEO:200, maxRZP:400, maxDR:200}, opt0||{});
  const X0=C.applySeq(C.initState(), C.parseScramble(scrStr));
  // --- step 1: wrong-axis EO (any of the 18 moves) ---
  const eoNodes=[]; const seenEO=new Set();
  const addEO=(d, st, seq)=>{
    const k=d+'|'+seq.join(' ');
    if(seenEO.has(k)) return;
    seenEO.add(k); eoNodes.push({d, st, seq:[...seq]});
  };
  const eoRec=(st, seq)=>{
    for(let d=0;d<3;d++) if(W.isWAEO(st,d) && tailOK(seq,0,d)){
      addEO(d, st, seq);
      // the counter-clockwise twin of the ending is the same length and is also a
      // wrong-axis EO, but it reaches different RZP classes, so keep it too
      const n=seq.length;
      if(n){ const lm=seq[n-1];
        if(C.FACE_AXIS[lm[0]]===d && C.MOVE_AMT[lm]===1){
          const tw=seq.slice(0,n-1).concat([C.mkMove(lm[0],3)]);
          const st2=C.applyMove(st, C.mkMove(lm[0],2));
          if(W.isWAEO(st2,d)) addEO(d, st2, tw);
        } }
    }
    if(seq.length>=opt.eoMax) return;
    for(const mv of C.MOVES){ if(skip(seq,seq.length,mv)) continue;
      const ns=pushMove(seq,mv); if(!ns||ns.length>opt.eoMax) continue;
      eoRec(C.applyMove(st,mv), ns); }
  };
  eoRec(X0, []);
  const units=[]; for(const e of eoNodes) for(let b=0;b<3;b++) if(b!==e.d) units.push({e,b});
  yield {done:0,total:units.length||1};
  const results=[]; let u=0;
  for(const {e,b} of units){
    const d=e.d, mvSet=W.waMoves(d);
    const vars=waVariants(d,b,opt.triggers);
    if(!vars.length){ u++; yield {done:u,total:units.length}; continue; }
    const want=new Set(vars.map(v=>v.drm+'|'+v.fs));
    const base=W.waRZP(e.st,d,b), baseKey=base.c+'c'+base.e+'e';
    const bound=waBound(vars,d,b);
    if(!bound){ u++; yield {done:u,total:units.length}; continue; }

    const entry={kind:'WAEO', d, b, seq:e.seq, children:[]};
    // --- step 2: wrong-axis RZP ---
    // `step` counts the moves turned inside this step.  The first move of a step may
    // merge into the previous step's last move (B + B2 = B'); that is the same position
    // reached one move earlier, so it costs neither a move nor a step of depth.
    const rzpRec=(st, seq, step, merged)=>{
      const r=W.waRZP(st,d,b);
      const key=r.c+'c'+r.e+'e';
      const f=3-d-b;
      // Only a quarter turn off the build face can change the RZP class, so that is what
      // must end the step.  Both directions have to stay: X and X' land on the same class
      // but at different distances from a DR, so normalising to clockwise loses solutions.
      const last=seq.length? seq[seq.length-1] : null;
      const endsOK = step===0 ||
        (last && C.FACE_AXIS[last[0]]===f && C.MOVE_AMT[last]!==2);
      if(!(r.c===0&&r.e===0) && want.has(key+'|'+r.fs) && (step===0 || key!==baseKey) && endsOK){
        const rEntry={kind:'RZP', drm:r, seq:[...seq], step, children:[]};
        const ok=vars.filter(v=>v.drm===key && v.fs===r.fs);
        if(ok.length){
          let drCap=0;
          const drRec=(s2, sq, sp, dmerged)=>{
            for(const v of ok){
              let x=s2, q=sq;
              for(const m of v.moves){ const nq=pushMove(q,m); if(!nq){ q=null; break; }
                q=nq; x=C.applyMove(x,m); }
              if(!q || q.length>opt.drMax) continue;
              const lm=q[q.length-1];
              if(C.MOVE_AMT[lm]!==1) continue;
              if(W.anyDR(x)<0) continue;
              rEntry.children.push({kind:'DR', seq:[...q], raw:sp+v.moves.length,
                trigger:v.gi, label:v.label, axis:W.anyDR(x), st:x});
            }
            if(sp>=drCap || sq.length>=opt.drMax || rEntry.children.length>=opt.maxDR) return;
            if(sq.length + bound(s2) > opt.drMax) return;
            for(const mv of mvSet){ if(skip(sq,sp,mv)) continue;
              const nq=pushMove(sq,mv); if(!nq||nq.length>opt.drMax) continue;
              drRec(C.applyMove(s2,mv), nq, sp+1, dmerged); }
          };
          for(let lim=0; lim+seq.length<=opt.drMax; lim++){
            drCap=lim;
            drRec(st, seq, 0, false);
            if(rEntry.children.length) break;
          }
        }
        if(rEntry.children.length){
          const seen=new Set(); rEntry.children=rEntry.children.filter(c=>{
            const kk=c.seq.join(' '); if(seen.has(kk)) return false; seen.add(kk); return true; });
          rEntry.children.sort((a,c)=>a.seq.length-c.seq.length);
          entry.children.push(rEntry);
        }
      }
      if(seq.length>=e.seq.length+opt.rzpMax || entry.children.length>=opt.maxRZP) return;
      if(seq.length + bound(st) > opt.drMax) return;
      for(const mv of mvSet){ if(skip(seq,step,mv)) continue;
        const ns=pushMove(seq,mv); if(!ns||ns.length>e.seq.length+opt.rzpMax) continue;
        rzpRec(C.applyMove(st,mv), ns, step+1, merged); }
    };
    rzpRec(e.st, e.seq, 0, false);
    if(entry.children.length) results.push(entry);
    u++; yield {done:u,total:units.length};
  }
  results.sort((a,b2)=>a.seq.length-b2.seq.length);
  return results;
}
function collectWA(res){ const o=[];
  for(const e of res) for(const r of e.children) for(const d of r.children) o.push({e,r,d});
  return o; }
function waFinish(item){
  if(item.d.fin) return item.d.fin;
  const r=S.solveFinish(S.toDomino(item.d.st, item.d.axis), 8);
  if(r.len<0){ item.d.fin={ok:false}; return item.d.fin; }
  let best=null;
  for(const sol of r.sols){ const fin=S.fromDomino(sol, item.d.axis);
    const all=[]; for(const m of item.d.seq.concat(fin)){ const n=all.length;
      if(n&&all[n-1][0]===m[0]){ const t=(C.MOVE_AMT[all[n-1]]+C.MOVE_AMT[m])%4; all.pop(); if(t) all.push(C.mkMove(m[0],t)); }
      else all.push(m); }
    if(!best||all.length<best.total) best={ok:true, fin, finLen:r.len, total:all.length};
  }
  item.d.fin=best; return best;
}

return {runWA,runWAGen,collectWA,waFinish,fmtSeq,cnt,waVariants};
})();

const E = (()=>{

// ---------- trigger library ----------
const TRIGGERS = [
  ['R'],
  ['R L'],
  ['R U R'],
  ["R U' R"],
  ['R U2 R','L F2 L'],
  ['R U L'],
  ["R U' L"],
  ['R U2 L','L F2 R'],
  ['R U2 F2 R','R D2 B2 L','L B2 U2 R','L F2 D2 L'],
  ['R U2 D L'],
  ['R L U R L',"R L U' R L"],
  ["R U F2 D' L"],
  ["R U L' U' R"],
  ["R U' R' U' R"],
  ["R F2 U' R"],
  ["F D B2 D' F"],
];
function triggerInfo(){
  return TRIGGERS.map(g=>{
    const st=C.applySeq(C.initState(), g[0].split(' '));
    const d=C.drm(st,0);
    return {seqs:g, label:g.join(', '), drm:d, key:d.c+'c'+d.e+'e'};
  });
}
// ---- 48 cube symmetries as face relabelings ----
const VEC={U:[0,1,0],D:[0,-1,0],R:[1,0,0],L:[-1,0,0],F:[0,0,1],B:[0,0,-1]};
const FACEOF=v=>Object.keys(VEC).find(k=>VEC[k][0]===v[0]&&VEC[k][1]===v[1]&&VEC[k][2]===v[2]);
const SYMS=(()=>{
  const out=[], perms=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];
  const sgn=p=>((p[0]===0?(p[1]===1?1:-1):p[0]===1?(p[1]===2?1:-1):(p[1]===0?1:-1)));
  for(const p of perms) for(let m=0;m<8;m++){
    const s=[(m&1)?-1:1,(m&2)?-1:1,(m&4)?-1:1];
    const det=sgn(p)*s[0]*s[1]*s[2];
    const map={};
    for(const f of Object.keys(VEC)){ const v=VEC[f], r=[0,0,0];
      for(let i=0;i<3;i++) r[p[i]]=s[i]*v[i];
      map[f]=FACEOF(r); }
    out.push({map, mirror:det<0});
  }
  return out;
})();
const axImg=(map,ax)=>C.FACE_AXIS[map[['U','R','F'][ax]]];
// canonical EO axis of a trigger written for DR = UD: the axis (RL or FB) with no quarter turn
function eAxisOf(mv){
  let qtRL=false, qtFB=false;
  for(const m of mv){ if(C.MOVE_AMT[m]===2) continue;
    if(C.FACE_AXIS[m[0]]===1) qtRL=true; if(C.FACE_AXIS[m[0]]===2) qtFB=true; }
  return qtRL? 2 : 1;   // if R/L quarter turns are used, EO must be on FB
}
// all trigger variants valid for (eoAxis, drAxis); last move canonicalised to clockwise
const VCACHE={};
function variantsFor(eoAxis, drAxis){
  const key=eoAxis+'_'+drAxis; if(VCACHE[key]) return VCACHE[key];
  const f=3-eoAxis-drAxis, seen=new Set(), out=[];
  TRIGGERS.forEach((grp,gi)=>{ for(const seq of grp){
    const mv=seq.split(' '), e0=eAxisOf(mv);
    for(const sy of SYMS){
      if(axImg(sy.map,0)!==drAxis) continue;
      if(axImg(sy.map,e0)!==eoAxis) continue;
      const t=mv.map(m=>{ let a=C.MOVE_AMT[m]; if(sy.mirror&&a!==2) a=4-a; return C.mkMove(sy.map[m[0]],a); });
      const last=t[t.length-1];
      if(C.FACE_AXIS[last[0]]!==f || C.MOVE_AMT[last]===2) continue;
      if(C.FACE_AXIS[t[0][0]]!==f || C.MOVE_AMT[t[0]]===2) continue;
      // canonicalise the whole trailing run on axis f to clockwise
      let bad=false;
      for(let i=t.length-1; i>=0 && C.FACE_AXIS[t[i][0]]===f; i--){
        if(C.MOVE_AMT[t[i]]===2){ bad=true; break; }
        t[i]=C.mkMove(t[i][0],1);
      }
      if(bad) continue;
      // canonical order for adjacent commuting faces (U before D, R before L, F before B)
      for(let i=0;i<t.length-1;i++)
        if(C.FACE_AXIS[t[i][0]]===C.FACE_AXIS[t[i+1][0]] && FORD[t[i+1][0]]<FORD[t[i][0]]){
          const tmp=t[i]; t[i]=t[i+1]; t[i+1]=tmp; }
      const k=t.join(' ');
      if(seen.has(k)) continue; seen.add(k);
      out.push({moves:t, gi, key:k});
    }
  }});
  out.sort((a,b)=>a.moves.length-b.moves.length);
  VCACHE[key]=out; return out;
}

// ---------- move-list helpers ----------
function pushMove(arr, mv){
  const n=arr.length;
  if(n && arr[n-1][0]===mv[0]){
    const t=(C.MOVE_AMT[arr[n-1]]+C.MOVE_AMT[mv])%4;
    if(t===0) return null;
    return arr.slice(0,n-1).concat([C.mkMove(mv[0],t)]);
  }
  return arr.concat([mv]);
}
function reduceSeq(arr){ let o=[]; for(const m of arr){ const r=pushMove(o,m); o = r===null? o.slice(0,-1) : r; } return o; }
const totalOf = n=>n.nm.length+n.im.length;
function mkNode(X,Y,nm,im,sn,si,ls){ return {X,Y,nm,im,sn,si,ls}; }
function newStep(node){ return mkNode(node.X,node.Y,node.nm,node.im,[],[],null); }
// only the side currently being extended is materialised; the opposite side is
// inverted lazily (needed at a NISS switch and when reporting ARM).
const gX=n=>n.X||(n.X=S.invert(n.Y));
const gY=n=>n.Y||(n.Y=S.invert(n.X));
// every gate predicate (EO solved / DR / DRM counts) is invariant under inversion,
// so it may be evaluated on whichever side happens to be materialised.
const gAny=n=>n.X||n.Y;
// drop the three flip arrays once EO is finished: nothing after the EO step reads them
const stripEO=n=>{ const f=x=>x?{ep:x.ep,cp:x.cp,co:x.co,eo:null}:null;
  return mkNode(f(n.X), f(n.Y), n.nm, n.im, [], [], null); };

function expand(node, side, mv){
  if(side==='n'){
    const nm=pushMove(node.nm, mv); if(!nm) return null;
    return mkNode(S.rightMul(gX(node), mv), null, nm, node.im, node.sn.concat([mv]), node.si, 'n');
  } else {
    const im=pushMove(node.im, mv); if(!im) return null;
    return mkNode(null, S.rightMul(gY(node), mv), node.nm, im, node.sn, node.si.concat([mv]), 'i');
  }
}
const lastFace=(node,side)=>{ const a=side==='n'?node.nm:node.im; return a.length?a[a.length-1][0]:''; };
const stepEmpty=(node,side)=>((side==='n'?node.sn:node.si).length===0);
// at a step boundary the next move can merge with the previous step's last move,
// so one move of the heuristic may cost nothing
const slack=(node,side)=>{ const st=side==='n'?node.sn:node.si, full=side==='n'?node.nm:node.im;
  return (st.length===0 && full.length>0)?1:0; };
const FOPP={U:'D',D:'U',R:'L',L:'R',F:'B',B:'F'}, FORD={U:0,D:1,R:0,L:1,F:0,B:1};
function skipMove(node, side, mv){
  const lf=lastFace(node,side); if(!lf) return false;
  const f=mv[0];
  if(f===lf) return !stepEmpty(node,side);          // allow merging only at a step boundary
  if(FOPP[lf]===f && FORD[f]<FORD[lf]) return true; // canonical order for commuting faces
  return false;
}
// the trailing run of moves on `axis` at the end of each non-empty side must consist
// only of clockwise quarter turns (F B is kept; F' B / F B' / F2 B are not)
function tailOK(node, axis){
  for(const a of [node.sn, node.si]){
    if(!a.length) continue;
    let i=a.length-1;
    if(C.FACE_AXIS[a[i][0]]!==axis) return false;
    while(i>=0 && C.FACE_AXIS[a[i][0]]===axis){
      if(C.MOVE_AMT[a[i]]!==1) return false;
      i--;
    }
  }
  return true;
}

// ============ step search ============
function stepSearch(start, opt){
  const {moveSet, budget, gate, heur, sides, nissDuring, block1Cap, limit} = opt;
  const out=[], seen=new Set();
  const emit=(node,g)=>{
    const key=node.nm.join(' ')+'|'+node.im.join(' ');
    if(seen.has(key)) return; seen.add(key);
    out.push({node, gate:g});
  };
  const g0=gate(start); if(g0){ emit(start,g0); return out; }
  const oneSided=(node, side)=>{
    if(out.length>=limit) return;
    const g=gate(node); if(g){ emit(node,g); return; }
    const rem=budget-totalOf(node); if(rem<=0) return;
    const h=heur(node,side);
    if(h!==null && h>rem+slack(node,side)) return;
    for(const mv of moveSet){
      if(skipMove(node,side,mv)) continue;
      const nx=expand(node,side,mv); if(!nx) continue;
      if(totalOf(nx)>budget) continue;
      oneSided(nx, side);
    }
  };
  for(const s of sides) oneSided(start, s);
  if(nissDuring){
    for(const s0 of sides){
      const s1 = s0==='n'?'i':'n';
      const blk1=(node,k)=>{
        if(out.length>=limit) return;
        const g=gate(node); if(g){ emit(node,g); return; }
        if(totalOf(node)>=budget) return;
        oneSided(node, s1);
        if(k>=block1Cap) return;
        for(const mv of moveSet){
          if(skipMove(node,s0,mv)) continue;
          const nx=expand(node,s0,mv); if(!nx) continue;
          if(totalOf(nx)>budget) continue;
          blk1(nx,k+1);
        }
      };
      for(const mv of moveSet){
        if(skipMove(start,s0,mv)) continue;
        const nx=expand(start,s0,mv); if(!nx) continue;
        if(totalOf(nx)>budget) continue;
        blk1(nx,1);
      }
    }
  }
  return out;
}
// DR step = setup (no quarter turn on the third axis) + one complete trigger
function drStep(start, opt){
  const {setupSet, budget, drAxis, f, vars, heur, sides, nissDuring, block1Cap, limit}=opt;
  const out=[], seen=new Set();
  const tryTrig=(node, side)=>{
    for(const v of vars){
      if(totalOf(node)+v.moves.length>budget+0) { /* may still cancel */ }
      let nx=node, ok=true;
      for(const mv of v.moves){ const t=expand(nx,side,mv); if(!t){ok=false;break;} nx=t; }
      if(!ok) continue;
      if(totalOf(nx)>budget) continue;
      if(!C.isDR(gAny(nx),drAxis)) continue;
      if(!tailOK(nx,f)) continue;
      const key=nx.nm.join(' ')+'|'+nx.im.join(' ');
      if(seen.has(key)) continue; seen.add(key);
      out.push({node:nx, trigger:v.gi});
      if(out.length>=limit) return;
    }
  };
  const setup=(node, side)=>{
    if(out.length>=limit) return;
    tryTrig(node, side);
    const rem=budget-totalOf(node); if(rem<1) return;
    const h=heur(node,side); if(h!==null && h>rem+slack(node,side)) return;
    for(const mv of setupSet){
      if(skipMove(node,side,mv)) continue;
      const nx=expand(node,side,mv); if(!nx) continue;
      if(totalOf(nx)>budget) continue;
      setup(nx, side);
    }
  };
  for(const s of sides) setup(start, s);
  if(nissDuring){
    for(const s0 of sides){
      const s1=s0==='n'?'i':'n';
      const blk=(node,k)=>{
        if(out.length>=limit) return;
        setup(node, s1);
        if(k>=block1Cap || totalOf(node)>=budget) return;
        for(const mv of setupSet){
          if(skipMove(node,s0,mv)) continue;
          const nx=expand(node,s0,mv); if(!nx) continue;
          if(totalOf(nx)>budget) continue;
          blk(nx,k+1);
        }
      };
      for(const mv of setupSet){
        if(skipMove(start,s0,mv)) continue;
        const nx=expand(start,s0,mv); if(!nx) continue;
        if(totalOf(nx)>budget) continue;
        blk(nx,1);
      }
    }
  }
  return out;
}
function stepInfo(prev, cur){
  const raw = cur.sn.length + cur.si.length;
  const t   = cur.nm.length + cur.im.length;
  const p   = prev.nm.length + prev.im.length;
  return { n:[...cur.sn], i:[...cur.si], raw, cancel: raw-(t-p), total:t, ls:cur.ls };
}
function fmtStep(st){
  const parts=[];
  if(st.n.length) parts.push(st.n.join(' '));
  if(st.i.length) parts.push('('+st.i.join(' ')+')');
  return parts.join(' ') || '.';
}
function fmtCount(st){ return st.cancel>0 ? `${st.raw}-${st.cancel}/${st.total}` : `${st.raw}/${st.total}`; }
const AXK=['UD','RL','FB'];
const drs=d=>`DR-${d.c}c${d.e}e`;
const ars=a=>`AR-${a.c}c${a.e}e`;

// ============ main ============
function runEDH(scrambleStr, o){
  const it=runEDHGen(scrambleStr,o); let r=it.next();
  while(!r.done) r=it.next();
  return r.value;
}
function* runEDHGen(scrambleStr, o){
  const opt = Object.assign({
    eoMax:4, rzpMax:5, drMax:11,
    eoNiss:true, rzpNissBefore:true, rzpNiss:false, drNissBefore:true, drNiss:false,
    block1Cap:3, triggers:TRIGGERS.map(()=>true),
    maxEO:400, maxRZP:400, maxDR:80, axes:[0,1,2],
  }, o||{});
  const scr = C.parseScramble(scrambleStr);
  const X0 = C.applySeq(C.initState(), scr);
  const root = mkNode(X0, null, [], [], [], [], null);
  const tinfo=triggerInfo(); const cls=new Set();
  tinfo.forEach((t,i)=>{ if(opt.triggers[i]) cls.add(t.key); });
  const clsSig=[...cls].sort().join('|');

  // --- phase 1: EO (cheap, exactly pruned) ---
  const eoList=[];
  for(const eoAxis of opt.axes){
    const eoTab=S.eoTable(eoAxis);
    const eoNodes = stepSearch(newStep(root), {
      moveSet:C.MOVES, budget:opt.eoMax,
      gate:n=>(C.eoSolved(gAny(n),eoAxis)&&tailOK(n,eoAxis))?{}:null,
      heur:(n,side)=>eoTab[S.eoCoord(side==='n'?gX(n):gY(n), eoAxis)],
      sides:['n','i'], nissDuring:opt.eoNiss, block1Cap:opt.eoMax, limit:opt.maxEO,
    });
    for(const eo of eoNodes) eoList.push({eoAxis, enode:eo.node});
  }
  // --- phase 2: RZP + DR ---
  const results=[];
  const totalUnits=eoList.length*2; let unit=0;
  yield {done:0, total:totalUnits};
  {
    for(const {eoAxis, enode} of eoList){
      const mvSet=S.eoMoveSet(eoAxis);
      const drAxes=[0,1,2].filter(a=>a!==eoAxis);
      const entry={ kind:'EO', axis:eoAxis, step:stepInfo(root,enode),
        drms:drAxes.map(a=>({axis:a, drm:C.drm(gAny(enode),a)})), children:[] };
      results.push(entry);
      for(const drAxis of drAxes){
        const f=3-eoAxis-drAxis;
        const drTab=S.drTable(eoAxis, drAxis);
        const rzpTab=S.rzpTable(eoAxis, drAxis, cls, clsSig);
        const rzpNodes = stepSearch(stripEO(enode), {
          moveSet:mvSet, budget:opt.rzpMax,
          gate:n=>{ const s=gAny(n);
                    if(C.isDR(s,drAxis)) return null;
                    if(!tailOK(n,f)) return null;
                    const d=C.drm(s,drAxis); return cls.has(d.c+'c'+d.e+'e')?{drm:d}:null; },
          heur:(n,side)=>rzpTab[S.coCoord(side==='n'?gX(n):gY(n),drAxis)*495
                              +S.combCoord(side==='n'?gX(n):gY(n),drAxis)],
          sides:opt.rzpNissBefore?['n','i']:['n'], nissDuring:opt.rzpNiss,
          block1Cap:Math.min(opt.block1Cap,4), limit:opt.maxRZP,
        });
        for(const rz of rzpNodes){
          const rnode=rz.node;
          const rEntry={ kind:'RZP', axis:drAxis, step:stepInfo(enode,rnode),
            drm:C.drm(gAny(rnode),drAxis),
            armN:C.arm(gX(rnode),drAxis,f), armI:C.arm(gY(rnode),drAxis,f), children:[] };
          const vars=variantsFor(eoAxis,drAxis).filter(v=>opt.triggers[v.gi]);
          const drNodes = drStep(newStep(rnode), {
            setupSet:mvSet.filter(m=>!(C.FACE_AXIS[m[0]]===f && C.MOVE_AMT[m]!==2)),
            budget:opt.drMax, drAxis, f, vars,
            heur:(n,side)=>{ const s=side==='n'?gX(n):gY(n);
              return drTab[S.coCoord(s,drAxis)*495+S.combCoord(s,drAxis)]; },
            sides:opt.drNissBefore?['n','i']:['n'], nissDuring:opt.drNiss,
            block1Cap:opt.block1Cap, limit:opt.maxDR,
          });
          for(const dr of drNodes){
            const dnode=dr.node;
            const st=stepInfo(rnode,dnode);
            const tg=dr.trigger;
            const dom=S.toDomino(gX(dnode), drAxis);
            const sub=S.htrSubset(dom.cp);
            rEntry.children.push({ kind:'DR', axis:drAxis, step:st, trigger:tg,
              qt:sub.qt, subset:sub.name, htrE:S.htrBadEdges(dom.ep), htrC:sub.nc,
              dom, base:st.total, nm:[...dnode.nm], im:[...dnode.im],
              rzpStep:rEntry.step, eoStep:entry.step, eoAxis, finish:null, lb:null });
          }
          rEntry.children.sort((a,b)=>a.step.total-b.step.total||fmtStep(a.step).localeCompare(fmtStep(b.step)));
          if(rEntry.children.length) entry.children.push(rEntry);
        }
        unit++; yield {done:unit, total:totalUnits};
      }
      entry.children.sort((a,b)=>a.step.total-b.step.total);
    }
  }
  results.sort((a,b)=>a.step.total-b.step.total);
  return results;
}

function collectDRs(results){
  const a=[]; for(const e of results) for(const r of e.children) for(const d of r.children) a.push(d);
  a.forEach(finishLB);
  a.sort((x,y)=>(x.base+x.lb)-(y.base+y.lb));
  return a;
}
function computeFinish(d, all, cap){
  if(d.finish && (d.finishAll || !all)) return d.finish;
  d.finishAll = !!all;
  const r=S.solveFinish(d.dom, all?(cap||16):1);
  const sols=r.sols.map(x=>S.fromDomino(x,d.axis));
  const scored=sols.map(s=>{
    const merged=reduceSeq(d.nm.concat(s).concat(C.invertSeq(d.im)));
    return {sol:s, total:merged.length}; });
  scored.sort((a,b)=>a.total-b.total);
  d.finish={ len:r.len, sols:scored.map(x=>x.sol), totals:scored.map(x=>x.total),
             total:scored.length?scored[0].total:-1,
             cancel:scored.length? r.len-(scored[0].total-d.base):0 };
  return d.finish;
}
function finishLB(d){ if(d.lb===null) d.lb=S.finishCoords(d.dom).lb; return d.lb; }

// exact best over all found DRs, using the phase-2 pruning bound as a branch-and-bound filter.
// returns { total, list:[{d, sol, total}] } with every solution attaining the minimum.
function bestSolutions(results, cap, maxItems){
  const it=bestSolutionsGen(results,cap,maxItems); let r=it.next();
  while(!r.done) r=it.next();
  return r.value;
}
function* bestSolutionsGen(results, cap, maxItems){
  const all=[];
  for(const e of results) for(const r of e.children) for(const d of r.children) all.push(d);
  if(!all.length) return null;
  all.forEach(d=>finishLB(d));
  all.sort((a,b)=>(a.base+a.lb)-(b.base+b.lb));
  let bestTotal=Infinity, pool=[], seen=new Set();
  for(let ai=0; ai<all.length; ai++){
    const d=all[ai];
    if(d.base+d.lb-2 > bestTotal+1) break;   // the junction with the inverse side can save two
    yield {done:ai, total:all.length};
    const f=computeFinish(d, true, cap||16);
    for(let i=0;i<f.sols.length;i++){
      const t=f.totals[i];
      if(t>bestTotal+1) continue;
      const it={d, sol:f.sols[i], total:t};
      const k=keyOf(it); if(seen.has(k)) continue; seen.add(k);
      if(t<bestTotal) bestTotal=t;
      if(pool.length<600) pool.push(it);
    }
  }
  pool=pool.filter(x=>x.total<=bestTotal+1);
  let list=pool.filter(x=>x.total===bestTotal);
  const list1=pool.filter(x=>x.total===bestTotal+1);
  if(!list.length) return null;
  // shorter DR first, then fewer QT in the HTR subset, then shorter EO,
  // then computation order (Array.sort is stable)
  list.sort((a,b)=> (a.d.step.total-b.d.step.total)
                 || (a.d.qt-b.d.qt)
                 || (a.d.eoStep.total-b.d.eoStep.total));
  const ord=(a,b)=> (a.d.step.total-b.d.step.total)||(a.d.qt-b.d.qt)||(a.d.eoStep.total-b.d.eoStep.total);
  list1.sort(ord);
  return {total:bestTotal, list:list.slice(0, maxItems||50), list1:list1.slice(0, maxItems||50)};
}
function keyOf(it){ return renderBestItem(it); }
function renderBestItem(it){
  const d=it.d, L=[];
  L.push(`${fmtStep(d.eoStep)} // EO ${d.eoStep.total}`);
  const mid={ n:reduceSeq(d.rzpStep.n.concat(d.step.n)), i:reduceSeq(d.rzpStep.i.concat(d.step.i)) };
  L.push(`${fmtStep(mid)} // ${d.subset},${d.htrE}e ${d.step.total}`);
  L.push(`${it.sol.join(' ')} // finish ${it.total}`);
  return L.join('\n');
}
function renderBest(b, all){
  if(!b) return '';
  return (all? b.list : b.list.slice(0,1)).map(renderBestItem).join('\n\n');
}

return {TRIGGERS,triggerInfo,newStep,fmtStep,fmtCount,runEDH,runEDHGen,bestSolutionsGen,computeFinish,finishLB,bestSolutions,collectDRs,renderBest,renderBestItem,reduceSeq,AXK,drs,ars,variantsFor};
})();



// DR-family exhaustive search: coordinate tables + IDA* over all 18 moves, with NISS.
const box={C,S,FE,P};

const MOVES = C.MOVES, NM = MOVES.length;
const FACE = MOVES.map(m => m[0]);
const AXIS = MOVES.map(m => C.FACE_AXIS[m[0]]);
const AMT  = MOVES.map(m => C.MOVE_AMT[m]);
const OPP = {U:'D',D:'U',R:'L',L:'R',F:'B',B:'F'};
const FACE_OF = m => m[0];
const FIDX = {U:0,D:1,R:2,L:3,F:4,B:5};

// ---- coordinates, per DR axis a ----
// eo: orientation on the axis perpendicular to a that pairs with it (11 free bits)
const eoRef = a => (a === 0 ? 2 : a === 1 ? 2 : 1);
function eoIndex(s, a){ const r = eoRef(a); let v = 0;
  for(let p = 0; p < 11; p++) v = v * 2 + s.eo[r][p]; return v; }

// second EO coordinate: the other perpendicular axis, so both are tracked
const eoRef2 = a => (a === 0 ? 1 : a === 1 ? 0 : 0);
function eoIndex2(s, a){ const r = eoRef2(a); let v = 0;
  for(let p = 0; p < 11; p++) v = v * 2 + s.eo[r][p]; return v; }

const CACHE = {};
function tables(a){
  if(CACHE[a]) return CACHE[a];
  const r = eoRef(a);
  const eoT = MOVES.map(() => new Uint16Array(2048));
  for(let i = 0; i < 2048; i++){
    const s = C.initState(); let x = i, par = 0;
    for(let p = 10; p >= 0; p--){ s.eo[r][p] = x & 1; par ^= x & 1; x >>= 1; }
    s.eo[r][11] = par;
    MOVES.forEach((m, k) => { eoT[k][i] = eoIndex(C.applyMove(s, m), a); });
  }
  const r2 = eoRef2(a);
  const eoT2 = MOVES.map(() => new Uint16Array(2048));
  for(let i = 0; i < 2048; i++){
    const s = C.initState(); let x = i, par = 0;
    for(let p = 10; p >= 0; p--){ s.eo[r2][p] = x & 1; par ^= x & 1; x >>= 1; }
    s.eo[r2][11] = par;
    MOVES.forEach((m, k) => { eoT2[k][i] = eoIndex2(C.applyMove(s, m), a); });
  }
  const coT = MOVES.map(m => S.coMoveTable(a)[m]);
  const cbT = MOVES.map(m => S.cbMoveTable()[m]);
  CACHE[a] = { eoT, eoT2, coT, cbT, r, r2 };
  return CACHE[a];
}

// The three DR axes are the same cube turned, so the tables of axes 1 and 2 are axis 0's with
// the coordinates renamed.  The renaming is found by walking both sets of move tables side
// by side from solved, for a symmetry that takes axis a and its EO axis to axis 0's, and
// it is checked on every value and every move (null: none fits, the table is built outright).
const SYM_MAP = {};
function symMap(a){
  if(SYM_MAP[a] !== undefined) return SYM_MAP[a];
  const T = tables(a), O = tables(0), ax = [0, 0, 0];
  ax[a] = 0; ax[eoRef(a)] = eoRef(0); ax[3 - a - eoRef(a)] = 3 - eoRef(0);
  const F = ['UD', 'RL', 'FB'];
  const pair = (tA, tO, size, xA, xO, mv) => {
    const m = new Int32Array(size).fill(-1), q = [xA]; m[xA] = xO;
    for(let h = 0; h < q.length; h++) for(let k = 0; k < NM; k++){ const y = tA[k][q[h]], z = tO[mv[k]][m[q[h]]];
      if(m[y] < 0){ m[y] = z; q.push(y); } else if(m[y] !== z) return null; }
    return q.length === size ? m : null;
  };
  const I = C.initState();
  for(let g = 0; g < 16; g++){
    const mv = MOVES.map(m => { const x = C.FACE_AXIS[m[0]], s = F[x].indexOf(m[0]) ^ (g >> x & 1);
      const amt = C.MOVE_AMT[m]; return MOVES.indexOf(C.mkMove(F[ax[x]][s], g & 8 ? 4 - amt : amt)); });
    const e = pair(T.eoT, O.eoT, 2048, eoIndex(I, a), eoIndex(I, 0), mv); if(!e) continue;
    const c = pair(T.coT, O.coT, 2187, S.coCoord(I, a), S.coCoord(I, 0), mv); if(!c) continue;
    const b = pair(T.cbT, O.cbT, 495, S.combCoord(I, a), S.combCoord(I, 0), mv); if(!b) continue;
    const inv = m => { const r = new Int32Array(m.length); m.forEach((y, x) => { r[y] = x; }); return r; };
    return (SYM_MAP[a] = { e, c, b, mv, ie: inv(e), ic: inv(c), ib: inv(b) });
  }
  return (SYM_MAP[a] = null);
}
// do axis a's goals on one coordinate pair (wA, wB) correspond to axis 0's?
function sameSeeds(M, wA, wB, seeds, seeds0){
  const nB = wB === 'b' ? 495 : 2187, mA = M[wA], mB = M[wB], s0 = new Set(seeds0), im = new Set();
  for(const x of seeds){ const A = (x / nB) | 0, y = mA[A] * nB + mB[x - A * nB]; if(!s0.has(y)) return false; im.add(y); }
  return im.size === s0.size;
}
// axis a's own copy of one of axis 0's pair tables
function pairFrom0(M, wA, wB, tab0){
  const Z = { e: 2048, c: 2187, b: 495 }, nA = Z[wA], nB = Z[wB], mA = M[wA], mB = M[wB], t = new Uint8Array(nA * nB);
  for(let A = 0, x = 0; A < nA; A++){ const r = mA[A] * nB; for(let B = 0; B < nB; B++, x++) t[x] = tab0[r + mB[B]]; }
  return t;
}

// A pseudo DR is one RLUD-style quadruple away from a real DR.  In coordinates the whole
// family collapses to just a couple of points, so it is an ordinary multi-goal BFS.
const FACES3 = {0:['U','D'],1:['R','L'],2:['F','B']};
function pseudoStates(a){
  const out = [];
  for(const p of [0,1,2]){ if(p === a) continue;
    for(const x of [FACES3[p][0], FACES3[p][0]+"'"])
    for(const y of [FACES3[p][1], FACES3[p][1]+"'"])
    for(const z of [FACES3[a][0], FACES3[a][0]+"'"])
    for(const w of [FACES3[a][1], FACES3[a][1]+"'"])
      out.push(C.applySeq(C.initState(), C.invertSeq([x,y,z,w]))); }
  return out;
}
function coordOf(st, a){
  const r = eoRef(a); let v = 0;
  for(let p = 0; p < 11; p++) v = v * 2 + st.eo[r][p];
  return [v, S.coCoord(st, a), S.combCoord(st, a)];
}
// Pseudo DR on axis a: corners solved, slice edges home, and BOTH perpendicular axes
// carry exactly eight flipped edges.  The eight-flip condition is a set of 495 EO
// coordinates rather than a single value, so the goal is a product set.
const FLIP8 = (() => {
  const out = [];
  for(let mask = 0; mask < 4096; mask++){
    let n = 0; for(let i = 0; i < 12; i++) if(mask >> i & 1) n++;
    if(n !== 8) continue;
    let par = 0; for(let i = 0; i < 11; i++) if(mask >> i & 1) par ^= 1;
    if(((mask >> 11) & 1) !== par) continue;
    let v = 0; for(let p = 0; p < 11; p++) v = v * 2 + ((mask >> p) & 1);
    out.push(v);
  }
  return out;
})();
// DR-Xs: X real slice moves away from a DR.  Applying inv(slice) to the DR goal through
// the move tables gives the coordinate image directly, so each X is a small goal set.
const SLICE_PAIRS = [["R","L'"],["R'","L"],["R2","L2"],["U","D'"],["U'","D"],["U2","D2"],
                     ["F'","B"],["F","B'"],["F2","B2"]];
function drXsGoal(a, k){
  const { eoT, eoT2, coT, cbT } = tables(a);
  const I = C.initState();
  let cur = new Set([[eoIndex(I,a), eoIndex2(I,a), S.coCoord(I,a), S.combCoord(I,a)].join(',')]);
  const step = set => {
    const out = new Set();
    for(const key of set){
      const [e,f,c,b] = key.split(',').map(Number);
      for(const sl of SLICE_PAIRS){
        let e2=e, f2=f, c2=c, b2=b;
        for(const m of C.invertSeq(sl)){ const i = MOVES.indexOf(m);
          e2=eoT[i][e2]; f2=eoT2[i][f2]; c2=coT[i][c2]; b2=cbT[i][b2]; }
        out.add([e2,f2,c2,b2].join(','));
      }
    }
    return out;
  };
  for(let i = 0; i < k; i++) cur = step(cur);
  return [...cur].map(x => x.split(',').map(Number));
}

// DR-0cXe: corners already oriented, X bad edges.  Both counts are functions of the CO
// and slice-placement coordinates alone (verified over 200k samples), so the goal is an
// exhaustive list of (co, comb) pairs and the EO coordinates are unconstrained.
const COMB_LIST = (() => { const o = [];
  for(let x=0;x<12;x++) for(let y=x+1;y<12;y++)
    for(let z=y+1;z<12;z++) for(let w=z+1;w<12;w++) o.push([x,y,z,w]);
  return o; })();
// DR-0cXe: reached from a DR by one of these generators, then closed under the DR moves.
// The generators come from 松木; the DRM label does not match the coordinate reading, so
// the goal is defined by the closure rather than by counting bad pieces.
const ZC_GEN = { 2: "R U2 F2 U2 R", 4: "R U2 D2 L", 8: "R U2 D2 F2 B2 R" };
const ZC_CACHE = {};
function zeroCGoal(a, edges){
  const ck = a + '|' + edges;
  if(ZC_CACHE[ck]) return ZC_CACHE[ck];
  const dm = (() => { const q = FACES3[a], o = [];
    for(const f of q) o.push(f, f + '2', f + "'");
    for(const f of ['U','R','F','D','L','B']) if(!q.includes(f)) o.push(f + '2');
    return o; })();
  // express the generator in the frame of axis a by renaming through the reference frame
  const gen = C.parseScramble(ZC_GEN[edges]);
  const g0 = a === 0 ? gen : rotGen(gen, a);
  // The generator turns one of the two other axes, so its state keeps the EO of the third
  // one.  The same generator on the other axis (F U2 D2 B next to R U2 D2 L) is just as
  // much this family, with the other EO; the closure under the DR moves never links the
  // two, so both are seeded.  The coordinate (EO on eoRef(a), CO, slice placement) still
  // tells them apart exactly: the other EO follows from it (b2 = b1 xor in-slice xor
  // slice-piece).
  const o = [0, 1, 2].filter(t => t !== a), sw = {};
  for(const f of FACES3[o[0]]) sw[f] = FACES3[o[1]][FACES3[o[0]].indexOf(f)];
  for(const f of FACES3[o[1]]) sw[f] = FACES3[o[0]][FACES3[o[1]].indexOf(f)];
  const g1 = g0.map(m => (sw[m[0]] || m[0]) + m.slice(1));
  const enc = st => coordOf(st, a).join(',');
  const seen = new Map(), queue = [];
  for(const g of [g0, g1]){ const st = C.applySeq(C.initState(), g);
    if(!seen.has(enc(st))){ seen.set(enc(st), st); queue.push(st); } }
  while(queue.length){
    const st = queue.shift();
    for(const m of dm){ const t = C.applyMove(st, m), k = enc(t);
      if(!seen.has(k)){ seen.set(k, t); queue.push(t); } }
  }
  const out = [...seen.keys()].map(x => x.split(',').map(Number));
  ZC_CACHE[ck] = out; return out;
}
// rename a UD-frame generator into the frame of axis a
// rename a UD-frame generator into the frame of axis a by swapping the two face pairs
function rotGen(seq, a){
  const map = a === 1 ? {U:'R', D:'L', R:'U', L:'D', F:'F', B:'B'}
                      : {U:'F', D:'B', F:'U', B:'D', R:'R', L:'L'};
  return seq.map(m => map[m[0]] + m.slice(1));
}

// ---- DR-fe family, judged as a predicate ----
// The corner and slice conditions pin (co, comb) to exactly one point per build face, so
// the pruning table is a single-goal BFS on that pair.  The class is then decided from the
// edge orientation, which the last move fixes - hence no need to enumerate eo goals.
const ANCHOR = {};
function anchors(a){
  if(ANCHOR[a]) return ANCHOR[a];
  const out = {};
  for(let t = 0; t < 400000 && Object.keys(out).length < 3; t++){
    let s = C.initState();
    const L = 2 + ((Math.random() * 10) | 0);
    for(let i = 0; i < L; i++) s = C.applyMove(s, MOVES[(Math.random() * NM) | 0]);
    for(let b = 0; b < 3; b++){
      if(out[b]) continue;
      if(box.FE.coOnFace(s, a, b) && box.FE.sliceInFace(s, a, b))
        out[b] = [S.coCoord(s, a), S.combCoord(s, a)];
    }
  }
  ANCHOR[a] = out; return out;
}
// Pseudo DR on colour axis a (the definition 松木 gave): the four non-a-colour edges sit
// in one layer L, every a-colour corner sticker points along L, and all eight a-colour
// edges point away from L.  Verified NISS invariant over 2000 samples.
function isPseudo(st, a){
  for(let L = 0; L < 3; L++){
    let sl = 0;
    for(const p of C.SLICE[L]) if(C.IN_SLICE[a][st.ep[p]]) sl++;
    if(sl !== 4) continue;
    let good = 0;
    for(let p = 0; p < 8; p++){
      const j = (C.IDX[a][st.cp[p]] + st.co[p]) % 3;
      if(C.SLOT_AXES[p][j] === L) good++;
    }
    if(good !== 8) continue;
    if(box.FE.feCount(st, a, L) !== 8) continue;
    // the four slice edges must agree: all flipped or none, on both perpendicular axes
    let uniform = true;
    for(const x of [0, 1, 2]){
      if(x === L) continue;
      let on = 0, tot = 0;
      for(const p of C.SLICE[L]){ tot++; if(st.eo[x][p]) on++; }
      if(on !== 0 && on !== tot){ uniform = false; break; }
    }
    if(uniform) return L;
  }
  return -1;
}

// class of a state, read on colour axis a
function feClass(st, a){
  for(let b = 0; b < 3; b++){
    if(!box.FE.coOnFace(st, a, b) || !box.FE.sliceInFace(st, a, b)) continue;
    for(let e = 0; e < 3; e++){
      if(e === a) continue;
      if(!box.FE.isDRfe(st, a, b, e)) continue;
      return box.FE.xsType(st, a, b);
    }
  }
  return null;
}

// Pseudo DR: the four non-colour edges sit in one layer L, the colour-axis corner
// stickers all point along L, the eight colour edges point away from L, and the slice
// edges are unflipped on the reference axis (L itself when L is the colour axis, the
// third axis otherwise).  Closing each layer's generator under the moves that preserve it
// - quarter turns on L plus every half turn - collapses the whole family to three
// coordinates, matching the predicate on 200k random states.
const PSEUDO_GEN = { 0: "R L F B R L", 1: "R L U D", 2: "F B U D" };
const PSEUDO_CACHE = {};
function pseudoGoal(a){
  if(PSEUDO_CACHE[a]) return PSEUDO_CACHE[a];
  const out = new Set();
  for(const L of [0, 1, 2]){
    const faces = FACES3[L], mv0 = [];
    for(const f of faces) mv0.push(f, f + '2', f + "'");
    for(const f of ['U','R','F','D','L','B']) if(!faces.includes(f)) mv0.push(f + '2');
    // the preserving group has to be rotated along with the generator, otherwise the
    // closure runs in the wrong frame and blows up
    const mv = a === 0 ? mv0 : mv0.map(m => rotGen([m], a)[0]);
    const gen = C.parseScramble(PSEUDO_GEN[L]);
    const st = C.applySeq(C.initState(), a === 0 ? gen : rotGen(gen, a));
    const enc = x => coordOf(x, a).join(',');
    const seen = new Set([enc(st)]), queue = [st];
    out.add(enc(st));
    while(queue.length){
      const cur = queue.shift();
      for(const m of mv){ const t = C.applyMove(cur, m), k = enc(t);
        if(!seen.has(k)){ seen.add(k); out.add(k); queue.push(t); } }
    }
  }
  PSEUDO_CACHE[a] = [...out].map(x => x.split(',').map(Number));
  return PSEUDO_CACHE[a];
}
function pseudoSeeds(a){
  const out = new Set();
  const r = eoRef(a);
  const enc = st => { let v = 0; for(let p = 0; p < 11; p++) v = v * 2 + st.eo[r][p];
    return [v, S.coCoord(st, a), S.combCoord(st, a)]; };
  for(const p of [0,1,2]){ if(p === a) continue;
    for(const x of [FACES3[p][0], FACES3[p][0]+"'"])
    for(const y of [FACES3[p][1], FACES3[p][1]+"'"])
    for(const z of [FACES3[a][0], FACES3[a][0]+"'"])
    for(const w of [FACES3[a][1], FACES3[a][1]+"'"]){
      const st = C.applySeq(C.initState(), C.invertSeq([x,y,z,w]));
      out.add(enc(st).join(',')); } }
  return [...out].map(k => k.split(',').map(Number));
}

// goal = 'DR' (everything solved), 'CO' (CO + slice solved, eo free), 'pseudo'
const PT = {};
// The tables depend only on the axis and the goal - the side a scan starts from does not
// change them - so one copy serves both sides.
function prune(a, goal, side){
  const key = a + '|' + goal;
  if(PT[key]) return PT[key];
  // DR-1s, DR-2s and DR-3s share their tables (the same corner/slice anchors; the class
  // is told apart by feClass at emission), so they are built once and only `want` differs
  if(goal === 'fe2s' || goal === 'fe3s'){
    const b = prune(a, 'fe1s');
    const { p1, p2, p3, ...o } = Object.getOwnPropertyDescriptors(b), t = { ...Object.defineProperties({}, o) };
    return (PT[key] = pairGet({ ...t, kind: goal, want: goal === 'fe2s' ? 'DR-2s' : 'DR-3s' }));
  }
  const { eoT, coT, cbT } = tables(a);
  const I = C.initState();
  const e0 = eoIndex(I, a), c0 = S.coCoord(I, a), b0 = S.combCoord(I, a);
  let s1, s2, s3;
  if(goal === 'DR'){
    s1 = [e0 * 2187 + c0]; s2 = [e0 * 495 + b0]; s3 = [c0 * 495 + b0];
  } else if(goal === 'pseudo'){
    const gs = pseudoGoal(a);
    s1 = gs.map(([e,c]) => e * 2187 + c);
    s2 = gs.map(([e,,b]) => e * 495 + b);
    s3 = gs.map(([,c,b]) => c * 495 + b);
  } else if(goal.startsWith('0c')){
    const gs = zeroCGoal(a, +goal.slice(2, -1));
    s1 = gs.map(([e,c]) => e * 2187 + c);
    s2 = gs.map(([e,,b]) => e * 495 + b);
    s3 = gs.map(([,c,b]) => c * 495 + b);
  } else if(goal === 'fe1s' || goal === 'fe2s' || goal === 'fe3s'){
    // corners and slice pin (co, comb) to one point per build face; the class itself is
    // decided from the edge orientation by feClass at emission time
    const an = anchors(a);
    s1 = []; s2 = []; s3 = [];
    for(const b of Object.keys(an)){
      const [cc, bb] = an[b];
      s3.push(cc * 495 + bb);
      for(let e = 0; e < 2048; e++){ s1.push(e * 2187 + cc); s2.push(e * 495 + bb); }
    }
  } else if(goal.startsWith('dr') && goal.endsWith('s')){
    const gs = drXsGoal(a, +goal.slice(2, -1));
    s1 = gs.map(([e,,c]) => e * 2187 + c);
    s2 = gs.map(([e,,,b]) => e * 495 + b);
    s3 = gs.map(([,,c,b]) => c * 495 + b);
  } else {                                    // CO and slice solved, eo unconstrained
    s1 = []; for(let e = 0; e < 2048; e++) s1.push(e * 2187 + c0);
    s2 = []; for(let e = 0; e < 2048; e++) s2.push(e * 495 + b0);
    s3 = [c0 * 495 + b0];
  }
  const goals = new Set();
  let flipSet = null;
  if(goal === 'DR') goals.add(e0 + ',' + c0 + ',' + b0);
  else if(goal === 'pseudo')
    for(const g of pseudoGoal(a)) goals.add(g.join(','));
  else if(goal.startsWith('dr') && goal.endsWith('s'))
    for(const g of drXsGoal(a, +goal.slice(2, -1))) goals.add(g.join(','));
  else if(goal.startsWith('0c'))
    for(const g of zeroCGoal(a, +goal.slice(2, -1))) goals.add(g.join(','));
  const p0 = a ? prune(0, goal) : null;
  // Axes 1 and 2 use axis 0's tables when their goals correspond (base, sym: see scanFast);
  // their own copies are only made for the few passes that ask for them
  const M = p0 && symMap(a), sym = M && sameSeeds(M, 'e', 'c', s1, p0.s1) && sameSeeds(M, 'e', 'b', s2, p0.s2)
    && sameSeeds(M, 'c', 'b', s3, p0.s3) && goals.size === p0.goals.size
    && [...goals].every(g => { const v = g.split(',').map(Number); return v.length !== 3 || p0.goals.has(M.e[v[0]] + ',' + M.c[v[1]] + ',' + M.b[v[2]]); }) ? M : null;
  const lazy = make => { let t = null; return () => t || (t = make()); };
  const t1 = lazy(() => sym ? pairFrom0(sym, 'e', 'c', p0.p1) : bfsPair(2048, 2187, eoT, coT, s1)),
        t2 = lazy(() => sym ? pairFrom0(sym, 'e', 'b', p0.p2) : bfsPair(2048, 495,  eoT, cbT, s2)),
        t3 = lazy(() => sym ? pairFrom0(sym, 'c', 'b', p0.p3) : bfsPair(2187, 495,  coT, cbT, s3));
  if(!sym){ t1(); t2(); t3(); }
  const p = { t1, t2, t3, s1, s2, s3, near: undefined, sym, base: sym ? p0 : null,
              goals, flipSet, co0: c0, cb0: b0, kind: goal,
              want: goal === 'fe1s' ? 'DR-1s' : goal === 'fe2s' ? 'DR-2s'
                  : goal === 'fe3s' ? 'DR-3s' : null,
              exact: goals.size > 0 };
  pairGet(p);
  PT[key] = p; return p;
}
function pairGet(p){ for(const i of [1, 2, 3]) Object.defineProperty(p, 'p' + i, { get: p['t' + i], configurable: true }); return p; }
const atGoal = (p, e, c, b, e2) => {
  if(p.kind === 'pseudo') return p.goals.has(e + ',' + c + ',' + b);
  if(p.kind === 'DR') return p.goals.has(e + ',' + c + ',' + b);
  if(p.kind.startsWith('0c')) return p.goals.has(e + ',' + c + ',' + b);
  if(p.kind.startsWith('fe')) return true;      // feClass decides at emission
  return p.goals.has(e + ',' + e2 + ',' + c + ',' + b);
};
const hOf = p => (e, c, b) => {
  const x = p.p1[e * 2187 + c], y = p.p2[e * 495 + b], z = p.p3[c * 495 + b];
  return x > y ? (x > z ? x : z) : (y > z ? y : z);
};

// HTR subset is decided by the corner permutation alone, read in the frame where the
// colour-axis stickers all point one way.  For a genuine DR that frame is the DR axis and
// the answer matches the domino conversion exactly (checked on 279 results); for the other
// families the corner frame is what matters, so no domino conversion is involved.
function coFace(st, d){
  for(let b = 0; b < 3; b++){
    let n = 0;
    for(let p = 0; p < 8; p++){
      const j = (C.IDX[d][st.cp[p]] + st.co[p]) % 3;
      if(C.SLOT_AXES[p][j] === b) n++;
    }
    if(n === 8) return b;
  }
  return -1;
}
function htrOf(st, d){
  // The other DR families keep their corners oriented too, but not always with the colour
  // of the search axis (a DR-Xs built on another face, a pseudo DR), so every colour is
  // tried.  Their corner subset is the one of the DR they lead to: a slice fix, the
  // DR-0cXe generators and the pseudo DR quadruples all leave htrSubset unchanged (checked
  // on 2000 random states each, every way back to a DR giving the same subset).
  let b = coFace(st, d), col = d;
  for(let t = 0; b < 0 && t < 3; t++) if(t !== d){ b = coFace(st, t); col = t; }
  if(b < 0) return null;
  const sub = box.S.htrSubset(st.cp);
  // bad edges, counted in the same frame: the two slices other than b must keep their own
  // orbit, while pieces belonging to b's slice play the role of the E layer and are exempt
  const orb = new Int8Array(12);
  const other = [0, 1, 2].filter(x => x !== b);
  for(const p of C.SLICE[other[0]]) orb[p] = 1;
  for(const p of C.SLICE[other[1]]) orb[p] = 2;
  let e = 0;
  for(let p = 0; p < 12; p++){ if(orb[p] === 0) continue; if(orb[st.ep[p]] !== orb[p]) e++; }
  // Fold the edge count the way the notation reads it.  A state with 6 or 8 bad corners
  // is read after a U D' as 2c / 0c, and that same U D' turns e bad edges into 8-e.
  // With 4 bad corners (4a / 4b) a 6e or 8e is read as 2e / 0e.  The raw corner count is
  // the number of corners misoriented on either axis perpendicular to the DR axis.
  const rawC = C.badCorners(st, (d + 1) % 3);
  if(rawC === 6 || rawC === 8 || (rawC === 4 && e >= 6)) e = 8 - e;
  return { face: b, color: col, name: sub.name, edges: e, qt: sub.qt, nc: sub.nc };
}

// ---- search ----
// Last-move rule: only a quarter turn off the goal's "solved face" can complete the step,
// because every other move provably keeps the goal condition (verified numerically).
// For DR that face is the DR axis; for the CO-family goals it is the face CO is solved on.
// Both the final move of a side and the move just before a NISS switch must be a
// CLOCKWISE quarter turn off the DR axis.  X and X' reach the same goal here, so the
// counter-clockwise twin is redundant; refusing to even branch on it also prunes the
// search rather than just de-duplicating the output.
const canEnd = (a, k) => AXIS[k] !== a && AMT[k] === 1;
// A pseudo DR (colour a, layer L) is kept by quarter turns on axis L and by half turns,
// not by quarter turns on axis a - so its last move is a clockwise quarter turn off axis L,
// which may well be on axis a.  (Judging it by canEnd dropped every pseudo DR whose last
// move was on the colour axis.)
// A DR-Xs (colour a, build face b) is kept by quarter turns on axis b and half turns, so
// its last move is a clockwise quarter turn off axis b - on another face that may be a
// quarter turn on the colour axis itself.  (canEnd dropped those and let the b-axis
// spellings through instead.)  The move before a NISS switch is a premove of the final
// frame, kept by quarter turns on the colour axis, so canEnd stays right for it.
const feBuild = (node, a) => { for(let b = 0; b < 3; b++) if(box.FE.coOnFace(node, a, b)) return b; return a; };
const endOK = (p, a, k, node) =>
  p.kind === 'pseudo' ? AMT[k] === 1 && AXIS[k] !== isPseudo(node, a)
  : p.kind && p.kind.startsWith('fe') ? AMT[k] === 1 && AXIS[k] !== feBuild(node, a)
  : canEnd(a, k);

// ---- corner-permutation gate ------------------------------------------------------
// An HTR subset depends on nothing but the corner permutation, so a BFS over all 40320
// corner permutations gives, for any node, the fewest moves that can still land on a
// permutation in the wanted set.  A node whose distance exceeds the moves left cannot
// produce an accepted DR, so its whole subtree goes.  This is only used for the passes
// BEYOND the ordinary depth: the exhaustive search up to the slider is left untouched.
const CPF = [5040, 720, 120, 24, 6, 2, 1, 1];
function cpIndex(p){
  let r = 0;
  for(let i = 0; i < 8; i++){
    let c = 0;
    for(let j = i + 1; j < 8; j++) if(p[j] < p[i]) c++;
    r += c * CPF[i];
  }
  return r;
}
function cpFromIndex(k){
  const av = [0,1,2,3,4,5,6,7], p = [];
  for(let i = 0; i < 8; i++){ const q = Math.floor(k / CPF[i]); k %= CPF[i];
    p.push(av[q]); av.splice(q, 1); }
  return p;
}
let CPMOVE = null, CPNAME = null;
function cpMoveTable(){
  if(CPMOVE) return CPMOVE;
  const base = C.initState();
  const mp = MOVES.map(m => Array.from(C.applyMove(base, m).cp));
  const t = new Int32Array(40320 * NM), q = new Array(8);
  for(let k = 0; k < 40320; k++){
    const p = cpFromIndex(k);
    for(let m = 0; m < NM; m++){
      for(let i = 0; i < 8; i++) q[i] = p[mp[m][i]];
      t[k * NM + m] = cpIndex(q);
    }
  }
  return (CPMOVE = t);
}
function cpNames(){
  if(CPNAME) return CPNAME;
  const a = new Array(40320);
  for(let k = 0; k < 40320; k++) a[k] = S.htrSubset(Int8Array.from(cpFromIndex(k))).name;
  return (CPNAME = a);
}
const CPDIST = {};
// want: list of HTR subset names that may still be accepted
function cpGate(want){
  const key = [...want].sort().join(',');
  if(CPDIST[key]) return CPDIST[key];
  const t = cpMoveTable(), nm = cpNames(), set = new Set(want);
  const d = new Int8Array(40320).fill(99);
  let q = [];
  for(let k = 0; k < 40320; k++) if(set.has(nm[k])){ d[k] = 0; q.push(k); }
  for(let lev = 0; q.length; lev++){
    const nq = [];
    for(const k of q) for(let m = 0; m < NM; m++){
      const n = t[k * NM + m];
      if(d[n] === 99){ d[n] = lev + 1; nq.push(n); }
    }
    q = nq;
  }
  return (CPDIST[key] = d);
}

// A readable EO->RZP->DR solution has an EO on one of the two perpendicular axes finished
// inside the EO limit, and an EO-preserving trigger leaves it finished to the end.  So in
// a deep pass we may demand that one of the two EO coordinates be zero from that depth on.
// The printed EO count can sit below the depth where the coordinate clears (a same-axis
// half turn is pushed out of the stage), so the gate depth carries a slack of 2.
// This gate is for the EO->RZP->DR reading only: wrong-axis and EO-free solutions have
// their own, tighter structure and are not looked for in the gated pass.
const EO_SLACK = 2;
// The move rules look at what came just before, so a scan that continues a sequence has
// to be told how that sequence ended - otherwise it can emit R after R, or reopen an axis
// block, and produce spellings the exhaustive pass would never write.
function seedOf(seq){
  if(!seq || !seq.length) return null;
  const lf = seq[seq.length - 1][0], lax = C.FACE_AXIS[lf];
  let used = 0;
  for(let i = seq.length - 1; i >= 0 && C.FACE_AXIS[seq[i][0]] === lax; i--)
    used |= 1 << FIDX[seq[i][0]];
  return { lf, lax, used, last: seq[seq.length - 1] };
}
// ---- progress ----------------------------------------------------------------------
// A search reports how far it has got as a fraction of the whole job.  Each stage is
// given its share of the bar (prIn), and inside a stage the fraction comes from the
// first two levels of the search tree that have been walked (18 x 18 steps), so the
// bar moves steadily rather than once per axis.
let PR_FN = null, PR_B = 0, PR_S = 1;
// a job that stops now and then, run to its end in one go
function runGen(g){ let r = g.next(); while(!r.done) r = g.next(); return r.value; }
function prSet(f){ if(PR_FN) PR_FN(PR_B + PR_S * (f < 0 ? 0 : f > 1 ? 1 : f)); }
function prIn(b, s, fn){
  const ob = PR_B, os = PR_S;
  PR_B = ob + os * b; PR_S = os * s;
  try{ return fn(); } finally{ PR_B = ob; PR_S = os; }
}
// fraction of a tree walked, from the move index at depth 0 and depth 1
const prTree = (pk, depth, k) => depth === 0 ? (k + 1) / NM : (pk[0] + (k + 1) / NM) / NM;
function prThrottle(fn){
  let last = -1, lt = 0;
  return f => { const t = Date.now();
    if(f >= 1 || (f - last >= 0.002 && t - lt >= 60)){ last = f; lt = t; fn(f); } };
}
// The moves after an EOM start (see rootsFor), as an EO-free solution writes them: EOM,
// then the RZP (EO moves of the EOM's axis, ending at most at position R counted from the
// scramble), then DR moves, then the trigger (its last tail + 1 moves on one side).  So the
// EOM axis's quarter turns come only in the trigger, the other off-axis quarter turns only
// up to R or in the trigger.  Returns -1 (not allowed), 0 (allowed), 1 (allowed, and the
// trigger starts here).  n: the moves after the start on this side, this one included;
// tq: where the trigger started (-1: not yet).  noTrig: the trigger is on the other side.
// After the RZP (no quarter turn off the DR axis allowed any more, the trigger not yet
// begun) only DR moves come, then a trigger of at most T moves.  For each pair table of
// the DR search: the fewest k DR moves to a pair within T of the DR, plus that distance -
// a lower bound on what such a node still needs (the full-move bound says much less, as
// the DR moves cannot change the corner twist or flip at all).
// b: the axis whose quarter turns stay allowed after the RZP instead of the DR axis's (a
// wrong-axis DR: quarter turns on the third axis and half turns keep the RZP).
const DPT = {};
function drPhase(a, T, b = a){
  const key = a + '|' + T + '|' + b;
  if(DPT[key]) return DPT[key];
  const p = prune(a, 'DR'), { eoT, coT, cbT } = tables(a);
  const ks = []; for(let k = 0; k < NM; k++) if(AXIS[k] === b || AMT[k] === 2) ks.push(k);
  const one = (sizeA, sizeB, tA, tB, src) => {
    const N = sizeA * sizeB, d = new Uint8Array(N).fill(255);
    for(let x = 0; x < N; x++) if(src[x] <= T) d[x] = src[x];
    for(let L = 0, more = true; more && L < 40; L++){
      more = false;
      for(let x = 0; x < N; x++){
        if(d[x] !== L) continue;
        const A = (x / sizeB) | 0, B = x - A * sizeB;
        for(const k of ks){ const y = tA[k][A] * sizeB + tB[k][B];
          if(d[y] > L + 1){ d[y] = L + 1; more = true; } }
      }
      if(!more) for(let x = 0; x < N; x++) if(d[x] > L && d[x] !== 255){ more = true; break; }
    }
    return d;
  };
  const q1 = one(2048, 2187, eoT, coT, p.p1), q2 = one(2048, 495, eoT, cbT, p.p2), q3 = one(2187, 495, coT, cbT, p.p3);
  return (DPT[key] = (e, c, b) => { const x = q1[e * 2187 + c], y = q2[e * 495 + b], z = q3[c * 495 + b];
    return x > y ? (x > z ? x : z) : (y > z ? y : z); });
}
// A "lite" search (the DR steps of a DR-0cXe, which only need their moves): a hit's cube
// state is not built unless a check needs it, and no HTR label is read.
let HIT_NODE = true;
// The same shape holds after an EO start (EO -> RZP -> DR moves -> trigger), and after a
// wrong-axis EO start (wa): there the DR axis's quarter turns are not allowed (ax), and the
// third axis's (b) always are.
// (R2 L': a half turn on the same axis just before the RZP's last quarter turn is written
// after it, so it does not count towards R.  hf: the axis of a half turn played just before)
function efMove(tb, tq, n, k, hf){
  if(AMT[k] === 2) return 0;
  if(tb.only) return AXIS[k] === tb.ax ? -1 : 0;         // no RZP step: just no quarter turn on ax
  if(tb.wa){
    if(AXIS[k] === tb.ax) return -1;
    if(AXIS[k] === tb.b) return 0;
  } else if(AXIS[k] === tb.a) return 0;
  if(tq >= 0) return 0;
  if(AXIS[k] !== tb.ax && tb.r + n - (hf === AXIS[k] ? 1 : 0) <= tb.R) return 0;
  return tb.noTrig ? -1 : 1;
}
// the axis of the half turn a sequence ends on (-1: it does not)
const halfAx = q => { const m = q[q.length - 1]; return m && C.MOVE_AMT[m] === 2 ? C.FACE_AXIS[m[0]] : -1; };
// may face fc follow lf?  Opposite faces in one order only; but the start of a continuation
// may put a half turn after the start's last quarter turn against that order (start ... B',
// then F2): the start with the half turn before it is one move longer and may be past its limit
const faceOK = (lf, k, first) => FACE[k] !== lf && !(OPP[lf] === FACE[k] && FACE[k] > lf && !(first && AMT[k] === 2));
// ---- the plain scan ----------------------------------------------------------------
// Every coordinate state within a few moves of the goal, with its exact distance: the three
// pair tables only bound it, so near the goal most of what they let through is a dead end.
// Levels are added while they stay small (NEAR_MAX states), and the level after the last one
// is kept as one bit a state (a hash, so a set bit may be another state's: then the walk
// just goes on).  Only cuts branches without a solution.
const NEAR_MAX = 200000, NEAR_BITS = 20, NB_BITS = 25;
function nearOf(a, p){
  if(p.near !== undefined) return p.near;
  if(!p.exact || (p.kind.startsWith('dr') && p.kind.endsWith('s'))) return (p.near = null);
  const T = flatT(a), M = (1 << NEAR_BITS) - 1, K = new Uint32Array(M + 1), V = new Uint8Array(M + 1).fill(255);
  const add = (k, d) => { let i = Math.imul(k, 0x9E3779B1) >>> (32 - NEAR_BITS);
    while(V[i] !== 255){ if(K[i] === k) return false; i = (i + 1) & M; } K[i] = k; V[i] = d; return true; };
  let fr = [], n = 0;
  for(const g of p.goals){ const [e, c, b] = g.split(',').map(Number), k = (e * 2187 + c) * 495 + b; if(add(k, 0)){ fr.push(k); n++; } }
  let R = 0, bits = null;
  const each = f => { for(let i = 0; i < fr.length; i++){ const k = fr[i], b = k % 495, ec = (k - b) / 495, c = ec % 2187, e = (ec - c) / 2187;
    const e0 = e * NM, c0 = c * NM, b0 = b * NM;
    for(let m = 0; m < NM; m++) f((T.eo[e0 + m] * 2187 + T.co[c0 + m]) * 495 + T.cb[b0 + m]); } };
  while(n + fr.length * 13 < NEAR_MAX * 1.5 && n < NEAR_MAX && fr.length){
    const nx = []; R++; each(k => { if(add(k, R)) nx.push(k); }); n += nx.length; fr = nx; }
  if(fr.length < 500000){ bits = new Uint32Array(1 << (NB_BITS - 5));
    const set = k => { const h = Math.imul(k, 0x85EBCA6B) >>> (32 - NB_BITS); bits[h >>> 5] |= 1 << (h & 31); };
    for(let i = 0; i <= M; i++) if(V[i] !== 255) set(K[i]);
    each(set); }
  return (p.near = { R, K, V, M, bits });
}
const FLAT_T = {};
function flatT(a){
  if(FLAT_T[a]) return FLAT_T[a];
  const { eoT, coT, cbT } = tables(a);
  return (FLAT_T[a] = { eo: flatMoves(eoT, 2048), co: flatMoves(coT, 2187), cb: flatMoves(cbT, 495) });
}
const FLAT_S = {};
function flatSym(a){
  if(FLAT_S[a]) return FLAT_S[a];
  const { eoT, coT, cbT } = tables(0), mv = SYM_MAP[a].mv, pick = t => mv.map(k => t[k]);
  return (FLAT_S[a] = { eo: flatMoves(pick(eoT), 2048), co: flatMoves(pick(coT), 2187), cb: flatMoves(pick(cbT), 495) });
}
// the moves that may follow a move of face f (6: none), without quarter turns on axis ban
const NEXT_MV = {};
function nextMoves(ban){
  const key = ban >= 0 ? ban : -1;
  if(NEXT_MV[key]) return NEXT_MV[key];
  const out = [];
  for(let f = 0; f <= 6; f++){ const lf = 'UDRLFB'[f] || '', L = [];
    for(let k = 0; k < NM; k++){ const fc = FACE[k];
      if(fc === lf || (OPP[lf] === fc && fc > lf)) continue;
      if(key >= 0 && AMT[k] !== 2 && AXIS[k] === key) continue;
      L.push(k); }
    out.push(Int32Array.from(L)); }
  return (NEXT_MV[key] = out);
}
const FNUM = FACE.map(f => FIDX[f]);
// scanSide / scanFrom without a corner gate, an EO gate or a tail ban, on numbers only; the
// same walk in the same order, so the same hits.  e0, c0, b0: the start's coordinates;
// getSt: its cube state, asked for at the first hit.
function scanFast(a, p, maxLen, e0, c0, b0, getSt, onHit, seed, ban, pr){
  // an axis that uses axis 0's tables is walked in axis 0's coordinates: only the start is
  // renamed (and a hit's coordinates back), and T gives each move under its own number
  const sym = p.sym, q0 = p.base || p, { p1, p2, p3 } = q0;
  const T = sym ? flatSym(a) : flatT(a), eo = T.eo, co = T.co, cb = T.cb;
  if(sym){ e0 = sym.e[e0]; c0 = sym.c[c0]; b0 = sym.b[b0]; }
  if(maxLen <= 0 || p1[e0 * 2187 + c0] > maxLen || p2[e0 * 495 + b0] > maxLen || p3[c0 * 495 + b0] > maxLen) return;
  const N = nearOf(p.base ? 0 : a, q0), R = N ? N.R : -1, K = N && N.K, V = N && N.V, M = N && N.M, bits = N && N.bits;
  const near = k => { let i = Math.imul(k, 0x9E3779B1) >>> (32 - NEAR_BITS);
    for(;;){ const v = V[i]; if(v === 255) return 99; if(K[i] === k) return v; i = (i + 1) & M; } };
  const far = (e, c, b, r) => {               // more than r moves away for sure
    if(r <= R) return near((e * 2187 + c) * 495 + b) > r;
    if(r === R + 1 && bits){ const h = Math.imul((e * 2187 + c) * 495 + b, 0x85EBCA6B) >>> (32 - NB_BITS); return (bits[h >>> 5] >>> (h & 31) & 1) === 0; }
    return false; };
  if(N && far(e0, c0, b0, maxLen)) return;
  const path = new Int32Array(maxLen), pk = [0, 0], nxt = nextMoves(ban == null ? -1 : ban), fe = p.kind.startsWith('fe');
  let st0 = null;
  const hit = (k, n, e, c, b) => {
    const seq = []; for(let i = 0; i < n; i++) seq.push(MOVES[path[i]]);
    const node = HIT_NODE || p.want || p.kind !== 'DR' ? C.applySeq(st0 || (st0 = getSt()), seq) : null;
    if(p.want && feClass(node, a) !== p.want) return false;
    const dup = n >= 2 && AMT[path[n - 2]] === 2 && OPP[FACE[path[n - 2]]] === FACE[k];
    if(endOK(p, a, k, node) && !dup){ if(sym) onHit(seq, sym.ie[e], sym.ic[c], sym.ib[b], node); else onHit(seq, e, c, b, node); }
    return true;
  };
  const dfs = (e, c, b, rem, dep, L) => {
    const r = rem - 1, e1 = e * NM, c1 = c * NM, b1 = b * NM;
    for(let i = 0; i < L.length; i++){
      const k = L[i], ne = eo[e1 + k], nc = co[c1 + k], nb = cb[b1 + k];
      const x = p3[nc * 495 + nb];
      if(x <= r){ const y = p1[ne * 2187 + nc]; if(y <= r){ const z = p2[ne * 495 + nb]; if(z <= r){
        path[dep] = k;
        if(pr && dep < 2) pk[dep] = k;
        if(!((x | y | z) === 0 && (fe || (N ? near((ne * 2187 + nc) * 495 + nb) === 0 : atGoal(q0, ne, nc, nb, 0))) && hit(k, dep + 1, ne, nc, nb))
           && r > 0 && !(N && far(ne, nc, nb, r))) dfs(ne, nc, nb, r, dep + 1, nxt[FNUM[k]]);
      } } }
      if(pr && dep < 2){ pk[dep] = k; prSet(prTree(pk, dep, k)); }
    }
  };
  let L0 = nxt[6];
  // a continued sequence: its last block's faces are used up
  if(seed) L0 = nxt[FIDX[seed.lf]].filter(k => !(AXIS[k] === seed.lax && (seed.used & (1 << FNUM[k]))));
  dfs(e0, c0, b0, maxLen, 0, L0);
  if(pr) prSet(1);
}
const isPlain = (p, gate, eoG, ban) => !gate && !eoG && (ban == null || typeof ban === 'number')
  && !(p.kind.startsWith('dr') && p.kind.endsWith('s'));
// the prefix side of scanSwitch in the same plain case: the states before the switch are
// walked in place, and the coordinates of the inverse are read off them directly
const COMB12 = {};
function combMask(){                          // 12-bit set of slots -> the slice coordinate
  if(COMB12.t) return COMB12.t;
  const t = new Int16Array(4096).fill(-1);
  for(const L of COMB_LIST){ const s = { ep: new Int8Array(12) }; let i = 0, j = 0;
    const sl = C.SLICE[0], ot = [...Array(12).keys()].filter(x => !C.IN_SLICE[0][x]);
    for(let q = 0; q < 12; q++) s.ep[q] = L.includes(q) ? sl[i++] : ot[j++];
    t[L.reduce((v, x) => v | 1 << x, 0)] = S.combCoord(s, 0); }
  return (COMB12.t = t);
}
const W3 = [1, 3, 9, 27, 81, 243, 729, 0];
let MVN = null;                               // the moves as arrays: sources, twists, flips
function mvNum(){ return MVN || (MVN = MOVES.map(m => ({ es: C.EPERM[m], cs: C.CPERM[m], ct: C.CTW[m], fl: C.EFLIP[m] }))); }
function switchFast(X, a, pOther, maxLen, onHit, cap, pr){
  const { p1, p2, p3 } = pOther.base || pOther, Y = pOther.sym, r = eoRef(a), CM = combMask(), MV = mvNum(), sl = C.SLICE[a], ID = C.IDX[a], pse = pOther.kind === 'pseudo';
  const lev = []; for(let i = 0; i <= Math.max(cap, 0); i++) lev.push({ ep: new Int8Array(12), eo: new Int8Array(12), cp: new Int8Array(8), co: new Int8Array(8) });
  for(let q = 0; q < 12; q++){ lev[0].ep[q] = X.ep[q]; lev[0].eo[q] = X.eo[r][q]; }
  for(let q = 0; q < 8; q++){ lev[0].cp[q] = X.cp[q]; lev[0].co[q] = X.co[q]; }
  const pre = [], pk = [0, 0], nxt = nextMoves(-1);
  const okEnd = MOVES.map((m, k) => pse ? AMT[k] === 1 : canEnd(a, k));
  const rec = (used, L) => {
    const s = lev[used];
    if(used > 0){
      const k = pre[used - 1], rest = maxLen - used;
      if(rest > 0 && okEnd[k] && !(used >= 2 && AMT[pre[used - 2]] === 2 && OPP[FACE[pre[used - 2]]] === FACE[k])){
        let e = 0, c = 0, m = 0;
        for(let q = 0; q < 12; q++) if(s.eo[q] && s.ep[q] < 11) e |= 1 << (10 - s.ep[q]);
        for(let q = 0; q < 8; q++){ const w = s.cp[q]; if(w < 7) c += W3[w] * ((ID[q] - s.co[q] - ID[w] + 9) % 3); }
        for(let q = 0; q < 4; q++) m |= 1 << s.ep[sl[q]];
        const b = CM[m];
        const e1 = Y ? Y.e[e] : e, c1 = Y ? Y.c[c] : c, b1 = Y ? Y.b[b] : b;
        if(p3[c1 * 495 + b1] <= rest && p1[e1 * 2187 + c1] <= rest && p2[e1 * 495 + b1] <= rest){
          const seq = pre.map(x => MOVES[x]);
          scanFast(a, pOther, rest, e, c, b, () => S.invert(C.applySeq(X, seq)),
            (post, e2, c2, b2, node) => onHit(post, seq.slice(), [e2, c2, b2], node), null, null, false);
        }
      }
    }
    if(used >= cap) return;
    const leaf = used + 1 >= cap, t = lev[used + 1];
    for(let i = 0; i < L.length; i++){
      const k = L[i]; if(leaf && !okEnd[k]) continue;
      const { es, cs, ct } = MV[k], fl = MV[k].fl[r];
      for(let q = 0; q < 12; q++){ const w = es[q]; t.ep[q] = s.ep[w]; t.eo[q] = s.eo[w] ^ fl[q]; }
      for(let q = 0; q < 8; q++){ const w = cs[q]; t.cp[q] = s.cp[w]; t.co[q] = (s.co[w] + ct[q]) % 3; }
      pre.push(k); if(pr && used <= 1) pk[used] = k;
      rec(used + 1, nxt[FNUM[k]]);
      pre.pop();
      if(pr && used <= 1) prSet(prTree(pk, used, k));
    }
  };
  rec(0, nxt[6]);
  if(pr) prSet(1);
}
function scanSide(st, a, p, maxLen, onHit, gate, eoG, seed, ban, pr){
  if(isPlain(p, gate, eoG, ban))
    return scanFast(a, p, maxLen, eoIndex(st, a), S.coCoord(st, a), S.combCoord(st, a), () => st, onHit, seed, ban, pr);
  const st0 = st;
  const pk = [0, 0];
  const { eoT, eoT2, coT, cbT } = tables(a);
  const h = hOf(p);
  const e0 = eoIndex(st, a), f0 = eoIndex2(st, a),
        c0 = S.coCoord(st, a), b0 = S.combCoord(st, a);
  const cpT = gate ? cpMoveTable() : null;
  const g0 = gate ? cpIndex(st.cp) : 0;
  const eoD = eoG ? eoG.lim + EO_SLACK - (eoG.off || 0) : -1;
  const path = [];
  // a tail ban ({ ax, tail }): ax's quarter turns are allowed, but after the first one at
  // most `tail` more moves follow (an EO-free trigger at the end)
  const tb = ban !== null && typeof ban === 'object' ? ban : null;
  if(tb) ban = null;
  let tq = -1;
  const dq = tb && !tb.only && tb.R < Infinity && p.kind === 'DR' ? drPhase(a, tb.tail + 1, tb.wa ? tb.b : a) : null;
  const dfs = (e, f, c, b, g, rem, lf, lax, used) => {
    if(rem === 0) return;
    // (a half turn right after the trigger's first move on the same axis comes before it: R' L2
    // is L2 and then the trigger's R')
    if(tb && tq >= 0 && path.length - tq - (path.length > tq && C.MOVE_AMT[path[tq]] === 2 && C.FACE_AXIS[path[tq][0]] === C.FACE_AXIS[path[tq - 1][0]] ? 1 : 0) >= tb.tail) return;
    // past the RZP: DR moves, then the trigger (or, with the trigger on the other side,
    // nothing that can still make the DR)
    const hf = tb ? halfAx(path) : -1;
    if(dq && tq < 0 && tb.r + path.length >= tb.R && !(tb.r + path.length === tb.R && hf >= 0 && hf !== a)){ if(tb.noTrig || dq(e, c, b) > rem) return; }
    if(h(e, c, b) > rem) return;
    if(gate && gate[g] > rem) return;
    if(eoD >= 0 && path.length > eoD && e !== 0 && f !== 0) return;
    for(let k = 0; k < NM; k++){
      const fc = FACE[k];
      if(!faceOK(lf, k, tb && !path.length)) continue;
      // A quarter turn on the banned axis would undo the stage this scan continues from,
      // which also makes the staged decomposition unique: the root IS that last quarter
      // turn, so no later one may appear.
      if(ban != null && AMT[k] !== 2
         && (Array.isArray(ban) ? ban.includes(AXIS[k]) : (ban >= 0 && AXIS[k] === ban))) continue;
      const ts = tb ? efMove(tb, tq, path.length + 1, k, hf) : 0;
      if(ts < 0) continue;
      // Each axis is turned as one contiguous block: <X><Y> and then neither X nor Y
      // again, since such a move merges into the block that just ended.  `used` records
      // the faces already turned in the current block and resets when the axis changes.
      if(AXIS[k] === lax && (used & (1 << FIDX[fc]))) continue;
      const ne = eoT[k][e], nf = eoT2[k][f], nc = coT[k][c], nb = cbT[k][b];
      const ng = gate ? cpT[g * NM + k] : 0;
      path.push(MOVES[k]);
      // Reaching the target prunes the whole subtree, whether or not this particular node
      // is emitted: the clockwise-ending rule hides X' but X' is just as much a hit, so
      // judging termination by emission alone would let its extensions through.
      let reached = false;
      if(h(ne, nc, nb) === 0 && atGoal(p, ne, nc, nb, nf)){
        const node = HIT_NODE || p.want || p.kind !== 'DR' ? C.applySeq(st0, path) : null;
        const ok = !p.want || feClass(node, a) === p.want;
        if(ok){
          reached = true;
          const n = path.length;
          // Opposite faces commute, but the move order above writes such a pair one way only
          // (R L, never L R), so a hit ending on R L is no duplicate - dropping it lost every
          // solution ending on an opposite-face pair.  Only a half turn before the final
          // move is redundant: it commutes to the end, where it keeps the target.
          const dup = n >= 2 && OPP[path[n-2][0]] === fc && AMT[MOVES.indexOf(path[n-2])] === 2;
          // with a gate on, only a DR whose corners sit in the wanted set is emitted
          if(endOK(p, a, k, node) && !dup && (!gate || gate[ng] === 0))
            onHit(path.slice(), ne, nc, nb, node);
        }
      }
      if(pr && path.length <= 2) pk[path.length - 1] = k;
      const tq0 = tq;
      if(ts > 0) tq = path.length;
      if(!reached) dfs(ne, nf, nc, nb, ng, rem - 1, fc, AXIS[k],
            AXIS[k] === lax ? (used | (1 << FIDX[fc])) : (1 << FIDX[fc]));
      tq = tq0;
      path.pop();
      if(pr && path.length <= 1) prSet(prTree(pk, path.length, k));
    }
  };
  // One depth-first pass to maxLen finds every hit once; iterative deepening would walk
  // the shallow levels again for each length and re-emit their hits.
  const sd = seed || { lf:'', lax:-1, used:0 };
  dfs(e0, f0, c0, b0, g0, maxLen, sd.lf, sd.lax, sd.used);
  if(pr) prSet(1);
}
function eoIndexOf(s, a){ return eoIndex(s, a); }


function scanFrom(st, a, p, maxLen, onHit, gate, eoG, seed, ban){
  if(isPlain(p, gate, eoG, ban))
    return scanFast(a, p, maxLen, eoIndex(st, a), S.coCoord(st, a), S.combCoord(st, a), () => st, onHit, seed, ban, false);
  const st0 = st;
  const { eoT, eoT2, coT, cbT } = tables(a);
  const h = hOf(p);
  const e0 = eoIndex(st, a), f0 = eoIndex2(st, a),
        c0 = S.coCoord(st, a), b0 = S.combCoord(st, a);
  const cpT = gate ? cpMoveTable() : null;
  const g0 = gate ? cpIndex(st.cp) : 0;
  const eoD = eoG ? eoG.lim + EO_SLACK - (eoG.off || 0) : -1;
  const path = [];
  // a tail ban ({ ax, tail }) as in scanSide: ax's quarter turns only in the last moves
  const tb = ban !== null && typeof ban === 'object' && !Array.isArray(ban) ? ban : null;
  if(tb) ban = null;
  let tq = -1;
  const dq = tb && !tb.only && tb.R < Infinity && p.kind === 'DR' ? drPhase(a, tb.tail + 1, tb.wa ? tb.b : a) : null;
  const dfs = (e, f, c, b, g, rem, lf, lax, used) => {
    if(rem === 0) return;
    // (a half turn right after the trigger's first move on the same axis comes before it: R' L2
    // is L2 and then the trigger's R')
    if(tb && tq >= 0 && path.length - tq - (path.length > tq && C.MOVE_AMT[path[tq]] === 2 && C.FACE_AXIS[path[tq][0]] === C.FACE_AXIS[path[tq - 1][0]] ? 1 : 0) >= tb.tail) return;
    // past the RZP: DR moves, then the trigger (or, with the trigger on the other side,
    // nothing that can still make the DR)
    const hf = tb ? halfAx(path) : -1;
    if(dq && tq < 0 && tb.r + path.length >= tb.R && !(tb.r + path.length === tb.R && hf >= 0 && hf !== a)){ if(tb.noTrig || dq(e, c, b) > rem) return; }
    if(h(e, c, b) > rem) return;
    if(gate && gate[g] > rem) return;
    if(eoD >= 0 && path.length > eoD && e !== 0 && f !== 0) return;
    for(let k = 0; k < NM; k++){
      const fc = FACE[k];
      if(!faceOK(lf, k, tb && !path.length)) continue;
      // A quarter turn on the banned axis would undo the stage this scan continues from,
      // which also makes the staged decomposition unique: the root IS that last quarter
      // turn, so no later one may appear.
      if(ban != null && AMT[k] !== 2
         && (Array.isArray(ban) ? ban.includes(AXIS[k]) : (ban >= 0 && AXIS[k] === ban))) continue;
      const ts = tb ? efMove(tb, tq, path.length + 1, k, hf) : 0;
      if(ts < 0) continue;
      // Each axis is turned as one contiguous block: <X><Y> and then neither X nor Y
      // again, since such a move merges into the block that just ended.  `used` records
      // the faces already turned in the current block and resets when the axis changes.
      if(AXIS[k] === lax && (used & (1 << FIDX[fc]))) continue;
      const ne = eoT[k][e], nf = eoT2[k][f], nc = coT[k][c], nb = cbT[k][b];
      const ng = gate ? cpT[g * NM + k] : 0;
      path.push(MOVES[k]);
      // Reaching the target prunes the whole subtree, whether or not this particular node
      // is emitted: the clockwise-ending rule hides X' but X' is just as much a hit, so
      // judging termination by emission alone would let its extensions through.
      let reached = false;
      if(h(ne, nc, nb) === 0 && atGoal(p, ne, nc, nb, nf)){
        const node = HIT_NODE || p.want || p.kind !== 'DR' ? C.applySeq(st0, path) : null;
        const ok = !p.want || feClass(node, a) === p.want;
        if(ok){
          reached = true;
          const n = path.length;
          // Opposite faces commute, but the move order above writes such a pair one way only
          // (R L, never L R), so a hit ending on R L is no duplicate - dropping it lost every
          // solution ending on an opposite-face pair.  Only a half turn before the final
          // move is redundant: it commutes to the end, where it keeps the target.
          const dup = n >= 2 && OPP[path[n-2][0]] === fc && AMT[MOVES.indexOf(path[n-2])] === 2;
          if(endOK(p, a, k, node) && !dup && (!gate || gate[ng] === 0))
            onHit(path.slice(), ne, nc, nb, node);
        }
      }
      const tq0 = tq;
      if(ts > 0) tq = path.length;
      if(!reached) dfs(ne, nf, nc, nb, ng, rem - 1, fc, AXIS[k],
            AXIS[k] === lax ? (used | (1 << FIDX[fc])) : (1 << FIDX[fc]));
      tq = tq0;
      path.pop();
    }
  };
  // One depth-first pass to maxLen finds every hit once; iterative deepening would walk
  // the shallow levels again for each length and re-emit their hits.
  const sd = seed || { lf:'', lax:-1, used:0 };
  dfs(e0, f0, c0, b0, g0, maxLen, sd.lf, sd.lax, sd.used);
}

// Split-NISS.  Switching replaces the state with its inverse and continues, exactly as
// nissy's dfs_niss does.  Writing A on one side then B on the other leaves the state
// inv(A)·B, whose inverse is inv(B)·A - so the written solution is  B-side ++ inv(A-side),
// i.e. the side searched *after* the switch comes first.
// preMax caps the prefix (the side written before the switch).  Every NISS solution is
// found by both directions of the switch, so the X-side scan only takes prefixes up to
// half the length and the Xi-side scan only strictly shorter ones; together they still
// cover every split exactly once, and the long-prefix trees are never walked.
// banO: the ban of the side after the switch when it is not the prefix's own (wrong-axis starts)
function scanSwitch(X, a, p, pOther, maxLen, onHit, gate, eoG, seed, ban, seedOther, preMax, pr, banO){
  if(isPlain(pOther, gate, eoG, ban) && ban == null && !seed && !seedOther && preMax != null)
    return switchFast(X, a, pOther, maxLen, onHit, Math.min(maxLen - 1, preMax), pr);
  const pk = [0, 0];
  const h = hOf(pOther);
  const hs = s => h(eoIndex(s, a), S.coCoord(s, a), S.combCoord(s, a));
  const pre = [];
  const cap = Math.min(maxLen - 1, preMax != null ? preMax : Infinity);
  // A tail ban ({ ax, tail }, an EOM start): ax's quarter turns belong to the trigger, the
  // last moves of ONE side.  So in the prefix they may only start `tail` moves before the
  // switch, and then the other side gets none (ban = ax); a prefix without them leaves
  // the tail ban to the other side.
  const tb = ban !== null && typeof ban === 'object' && !Array.isArray(ban) ? ban : null;
  if(tb) ban = null;
  let tq = -1;
  const dq = tb && !tb.only && tb.R < Infinity && p.kind === 'DR' ? drPhase(a, tb.tail + 1, tb.wa ? tb.b : a) : null;
  const rec = (st, used, lf, lax, mask) => {
    // the flipped state is only needed where a switch can happen (or for the EO gate),
    // so it is built on demand
    let flipped = null;
    const flip = () => flipped || (flipped = S.invert(st));
    // the move just before the switch may be the last move of the sequence this scan is
    // continuing, in which case it comes from the seed rather than from `pre`
    const lastMv = used > 0 ? pre[pre.length - 1] : (seed && seed.last);
    if(lastMv){
      const k = MOVES.indexOf(lastMv);
      // the layer is only known at the end, so a pseudo DR may switch after any clockwise
      // quarter turn; emit() then drops the ones whose switch move keeps the pseudo DR
      const pn = used > 0 ? pre.length : 0;
      const halfBefore = pn >= 2 && OPP[pre[pn - 2][0]] === lastMv[0] && AMT[MOVES.indexOf(pre[pn - 2])] === 2;
      if((pOther.kind === 'pseudo' ? AMT[k] === 1 : canEnd(a, k)) && !halfBefore){
        const rest = maxLen - used;
        // the prefix lives on the inverse side, the post-switch moves on the normal side:
        // inv(node) = inv(post) . X . pre,  i.e. the written solution is post ++ inv(pre)
        if(rest > 0 && hs(flip()) <= rest)
          scanFrom(flip(), a, pOther, rest,
            (post, e2, c2, b2, node) => onHit(post, pre.slice(), [e2,c2,b2], node), gate,
            eoG && { lim: eoG.lim, off: used }, seedOther, banO !== undefined ? banO : tb ? (tq >= 0 ? { ...tb, noTrig: true } : tb) : ban);
      }
    }
    if(used >= cap) return;
    // An EOM start's NISS solution has one short side: the side without the trigger ends on
    // a quarter turn off the DR axis, which can only be an RZP move, at most R - r moves in.
    // Every split is found from both directions with the shorter side as the prefix (see
    // above), so the prefix here is always that side: no trigger in it, and no prefix past
    // the RZP (DR moves after it can no longer end on a switch).
    const hf = tb ? halfAx(pre) : -1;
    if(tb && (tb.r + used >= tb.R + (hf >= 0 && hf !== a ? 1 : 0) || tq >= 0)) return;
    // With a prefix cap there is no distance test on the prefix itself: a longer prefix
    // changes the flipped state from the front, which no table bounds, so that cut lost
    // solutions (checked against an unpruned search); the cap keeps the tree small and
    // the inner scan, which only appends moves, prunes exactly as before.  Without a cap
    // (the non-DR families) the old heuristic cut is kept, as the walk would be too big.
    if(preMax == null){
      if(hs(flip()) > maxLen - used) return;
      if(gate && gate[cpIndex(flip().cp)] > maxLen - used) return;
    }
    // the EO is cumulative over both sides, so the prefix alone must not outrun it
    if(eoG && used > eoG.lim + EO_SLACK
       && eoIndex(flip(), a) !== 0 && eoIndex2(flip(), a) !== 0) return;
    // a child on the last prefix level is only visited to switch there, which needs a
    // clockwise quarter turn off the DR axis as its last move
    const leaf = preMax != null && used + 1 >= cap;
    for(let k = 0; k < NM; k++){
      if(leaf && !(pOther.kind === 'pseudo' ? AMT[k] === 1 : canEnd(a, k))) continue;
      const f = FACE[k];
      if(lf && !faceOK(lf, k, tb && !pre.length)) continue;
      if(ban != null && AMT[k] !== 2
         && (Array.isArray(ban) ? ban.includes(AXIS[k]) : (ban >= 0 && AXIS[k] === ban))) continue;
      // same axis-block rule as the ordinary scan, so the prefix cannot contain a
      // reducible run such as R L' R
      if(AXIS[k] === lax && (mask & (1 << FIDX[f]))) continue;
      const ts = tb ? efMove(tb, tq, pre.length + 1, k, hf) : 0;
      if(ts !== 0) continue;
      pre.push(MOVES[k]);
      if(pr && used <= 1) pk[used] = k;
      const tq0 = tq;
      if(ts > 0) tq = pre.length;
      rec(C.applyMove(st, MOVES[k]), used + 1, f, AXIS[k],
          AXIS[k] === lax ? (mask | (1 << FIDX[f])) : (1 << FIDX[f]));
      tq = tq0;
      pre.pop();
      if(pr && used <= 1) prSet(prTree(pk, used, k));
    }
  };
  const sd = seed || { lf:'', lax:-1, used:0 };
  rec(X, 0, sd.lf, sd.lax, sd.used);
  if(pr) prSet(1);
}

// The state a result leaves in the normal frame: inv(im) . X . nm, i.e. the scramble
// with the inverse moves as premoves followed by the normal moves.  The node a scan
// stores is this state or its inverse, depending on which side the scan started from,
// and an HTR subset is not NISS invariant (4a3 <-> 4b3, 4a4 <-> 4b4, edge counts too), so
// the label is always read from this frame - the same one the RZP class is read from.
function frameNode(X, nm, im){
  return S.compose(S.invert(C.applySeq(C.initState(), im)), C.applySeq(X, nm));
}
// the corner gate runs on whichever frame a scan is in, so it has to accept both
// members of a pair that inversion swaps
const NISS_SWAP = { '4a3':'4b3', '4b3':'4a3', '4a4':'4b4', '4b4':'4a4' };
const nissClosed = want => [...new Set(want.flatMap(n => NISS_SWAP[n] ? [n, NISS_SWAP[n]] : [n]))];

// full search over the three axes, both sides, and a single NISS switch
function search(scrStr, opt){
  const o = Object.assign({ max: 12, goal: 'DR', axes: [0,1,2], niss: true }, opt || {});
  // the scramble as text, or a cube state (the random-state scramble passes a state)
  const X = typeof scrStr === 'string' ? C.applySeq(C.initState(), C.parseScramble(scrStr)) : scrStr;
  const Xi = S.invert(X);
  const out = [], seen = new Set();
  // node: the cube a scan ended on, as seen from the normal side or (inv) from the inverse
  const emit = (nm, im, a, cd, src, node, inv) => {
    const key = a + '|' + nm.join(' ') + '|' + im.join(' ');
    if(seen.has(key)) return;
    // pseudo DR: neither side may end on a move that keeps it, or the solution is a longer
    // spelling of one that stops a move earlier.  Read on the normal-frame state (colour
    // ac, layer Lc): a normal move keeps it if it is a quarter turn on axis Lc, an inverse
    // move (a premove) if it is a quarter turn on axis ac.  Each side ends clockwise.
    if(o.goal === 'pseudo'){
      const z = frameNode(X, nm, im);
      let ac = -1, Lc = -1;
      for(const t of [0, 1, 2]){ const v = isPseudo(z, t); if(v >= 0){ ac = t; Lc = v; break; } }
      if(ac < 0) return;
      const bad = (sq, keep) => {
        if(!sq.length) return false;
        const m = sq[sq.length - 1];
        return C.MOVE_AMT[m] !== 1 || C.FACE_AXIS[m[0]] === keep;
      };
      if(bad(nm, Lc) || bad(im, ac)) return;
    }
    seen.add(key);
    const zf = node && !o.lite ? (inv ? S.invert(node) : node) : null, htr = zf ? htrOf(zf, a) : null;
    // a DR-Xs with a 0c3 / 0c4 corner case has its corners oriented in more than one way: the
    // colour and face are the ones that make it this DR-Xs, in the frame it is played in (the
    // two trade places on the inverse)
    if(htr && /^fe/.test(o.goal)){
      const iv = im.length > nm.length, t = FE_TYPES[o.goal], z2 = iv ? S.invert(zf) : zf;
      const [d, b] = iv ? [htr.face, htr.color] : [htr.color, htr.face];
      const fits = [0, 1, 2].some(e => { if(e === d) return false; const c = P.classifyFor(z2, d, e, b); return !!c && c.type === t; });
      const rd = fits ? null : feReading(z2, t);
      if(rd) [htr.color, htr.face] = iv ? [rd.b, rd.d] : [rd.d, rd.b];
    }
    // side: 'n' and 'i' are single-sided solves, 'niss' uses both
    const side = nm.length && im.length ? 'niss' : (im.length ? 'i' : 'n');
    // the edge count belongs to a real DR; the other families get the corner subset only
    const isDRg = o.goal === 'DR';
    // (the cube states on the way are not kept: long lists of rows are)
    out.push({ axis: a, nm, im, len: nm.length + im.length, src, side,
               htr: htr && (isDRg ? htr.name + ',' + htr.edges + 'e' : htr.name),
               subset: htr && htr.name, htrE: htr && isDRg ? htr.edges : null,
               coFace: htr && htr.face, coColor: htr && htr.color,
               ...(isDRg && zf ? { lb0: S.finishLB(S.toDomino(zf, a)) } : {}) });     // (the least its finish takes)
  };
  const gate = o.want && o.want.length ? cpGate(nissClosed(o.want)) : null;
  const eoG = o.eoGate != null ? { lim: o.eoGate, off: 0 } : null;
  // shares of one axis: the two one-sided scans are cheap, the NISS switches are not
  const SH = o.niss ? [[0, .08], [.08, .08], [.16, .44], [.6, .4]] : [[0, .5], [.5, .5]];
  o.axes.forEach((a, ai) => prIn(ai / o.axes.length, 1 / o.axes.length, () => {
    const p  = prune(a, o.goal, 'n');
    const pi = prune(a, o.goal, 'i');
    prIn(SH[0][0], SH[0][1], () => scanSide(X,  a, p,  o.max,
      (sq,_e,_c,_b,nd) => emit(sq, [], a, null, 'X',  nd, false), gate, eoG, null, null, true));
    prIn(SH[1][0], SH[1][1], () => scanSide(Xi, a, pi, o.max,
      (sq,_e,_c,_b,nd) => emit([], sq, a, null, 'Xi', nd, true), gate, eoG, null, null, true));
    if(o.niss){
      // canonical NISS reading: state = inv(im) . X . nm  (premoves, scramble, normal moves)
      // A switch started from X puts its prefix on the inverse side; started from Xi it is
      // the mirror image.  Recording the base state each node was reached from removes any
      // need to rebuild the composition later.
      // A genuine DR is the same whichever side it is read from, so each split is found
      // by one direction only (prefix caps), with no cut on the prefix.  DR-1s / 2s / 3s
      // (typed by FE.xsType) and pseudo DR are inverse-closed too (colour and build face,
      // or colour and layer, swap places), and so is DR-0cXe (checked on 9000 states), so
      // they split the same way: the old prefix cut they used instead was not admissible
      // and lost NISS solutions (found against a brute-force enumeration).
      const split = o.goal === 'DR' || o.goal === 'pseudo' || /^fe[123]s$/.test(o.goal)
                    || /^0c\de$/.test(o.goal);
      prIn(SH[2][0], SH[2][1], () => scanSwitch(X,  a, p,  pi, o.max,
        (post, pre, cd, nd) => emit(pre, post, a, cd, 'X', nd, true), gate, eoG,
        null, null, null, split ? o.max >> 1 : null, true));
      prIn(SH[3][0], SH[3][1], () => scanSwitch(Xi, a, pi, p,  o.max,
        (post, pre, cd, nd) => emit(post, pre, a, cd, 'Xi', nd, false), gate, eoG,
        null, null, null, split ? (o.max - 1) >> 1 : null, true));
    }
  }));
  out.sort((x, y) => x.len - y.len);
  return out;
}

// ---- staged deep pass -------------------------------------------------------------
// Past the exhaustive depth the whole tree is no longer walked.  Every readable solution
// opens with a stage that is itself short - an EO inside the EO limit, a wrong-axis EO, or
// an EOM for the EO-free reading - so those states are enumerated first and a DR search
// runs from each.  Many move sequences reach the same state and share every continuation,
// so the roots are grouped by state: that grouping is where the saving comes from.  The
// pass only generates candidates; verbalise still judges each one on its own, so an
// over-inclusive root set costs time and never correctness.
function stateKey(s){
  return Array.from(s.ep).join(',') + '/' + Array.from(s.cp).join(',') + '/'
       + Array.from(s.co).join('') + '/' + Array.from(s.eo[0]).join('')
       + Array.from(s.eo[1]).join('') + Array.from(s.eo[2]).join('');
}
// every sequence up to `lim` obeying the move rules, with the state it reaches
function sideWalk(st0, lim, cb){
  const cur = [];
  const rec = (st, lf, lax, used) => {
    cb(cur, st);
    if(cur.length >= lim) return;
    for(let k = 0; k < NM; k++){
      const fc = FACE[k];
      if(fc === lf) continue;
      if(OPP[lf] === fc && fc > lf) continue;
      if(AXIS[k] === lax && (used & (1 << FIDX[fc]))) continue;
      cur.push(MOVES[k]);
      rec(C.applyMove(st, MOVES[k]), fc, AXIS[k],
          AXIS[k] === lax ? (used | (1 << FIDX[fc])) : (1 << FIDX[fc]));
      cur.pop();
    }
  };
  rec(st0, '', -1, 0);
}
// Roots for DR axis `a`.  The first stage's boundary is read on each side independently -
// the last quarter turn of that stage's axis on the normal side and on the inverse side -
// so a root is a PAIR of prefixes (P on the normal side, Q on the inverse side) whose
// lengths add up to at most the stage limit.  That is what makes an EO split across a
// NISS switch a root like any other: it is not a prefix of the search order, but the node
// it stands on is still  inv(Q) . X . P , so the ordinary scans continue it unchanged.
// Each prefix has to END on a quarter turn of the banned axis (or be empty), and the
// continuation may not contain another one: together that pins the boundary exactly where
// the verbaliser reads it, and stops the same solution arriving from several roots.
const WALK = {};
function rootsFor(X, a, lims, trg){
  const pp = [0, 1, 2].filter(x => x !== a);
  const top = Math.max(lims.eo, lims.waEo, lims.efEom);
  if(top < 0) return [];
  // an EOM: one axis off the DR axis shows a label that an enabled EO-free row lists for
  // either of its two axes, read on the node or its inverse (EOM is not NISS invariant)
  const efLab = new Set(EOFREE.flatMap((r, i) => !trg || trg[i] ? [r.fb, r.rl] : []));
  const okEOM = x => st => [st, S.invert(st)].some(t => efLab.has(eomLabel(t, x, a)));
  // (banned axis, limit) for each stage this pass knows how to start from
  const stages = [];
  // With the RZP on, an EO start's moves have the RZP shape (see efMove): the RZP within
  // its limit (per step: from the EO's end), then DR moves, then a trigger of up to 5
  // moves.  The EO axis's quarter turns may only come in the trigger (an EO-breaking one,
  // F D B2 D' F); without the RZP they are not allowed at all, as before.
  const eoBan = x => lims.rzpOn ? { ax: x, tail: 4, a, R: lims.rzp, Rp: lims.rzpS } : { ax: x, only: true, tail: 99, a, R: 99 };
  if(lims.eo    >= 0){ stages.push([eoBan(eoRef(a)), lims.eo, st => eoIndex(st, a) === 0]);
                       stages.push([eoBan(eoRef2(a)), lims.eo, st => eoIndex2(st, a) === 0]); }
  // Wrong-axis EO: read on the cube of the side the RZP is played on (r), as the verbaliser
  // does.  There an EO on axis e ends at the last quarter turn on e on side r and at the last
  // one off e on the other side.
  //  - e = a, the RZP on the trigger's side: the rest is all on side r (the other side can
  //    only go on with moves that no solution ends on);
  //  - e = b, the RZP on the other side from the trigger (Duals): the RZP on side r, then
  //    b's quarter turns, half turns and the trigger on the other one.
  const waSt = [];
  if(lims.waEo >= 0) for(const r of [0, 1]){
    waSt.push({ r, e: a });
    if(lims.waRzp != null) for(const b of pp) waSt.push({ r, e: b, dual: true });
  }
  // EOM on axis x: like an EO it ends on x's last quarter turn, and from there on x's
  // quarter turns may only come in the trigger - the last 4 moves (a "tail" ban)
  if(lims.efEom >= 0) for(const x of pp)
    stages.push([{ ax: x, tail: 3, a, R: lims.efRz != null ? lims.efRz : Infinity }, lims.efEom, okEOM(x)]);
  if(!stages.length && !waSt.length) return [];
  const endsOn = (seq, ban) => {
    if(!seq.length) return true;                 // boundary sits on the other side
    if(ban !== null && typeof ban === 'object') ban = ban.ax;
    if(ban < 0) return true;                     // EO-free: no axis to pin it to
    const m = seq[seq.length - 1];
    return C.FACE_AXIS[m[0]] === ban && C.MOVE_AMT[m] !== 2;
  };
  // the two sides' prefixes, enumerated once each and bucketed by length so that only
  // pairs that can fit inside the limit are ever formed
  // The inverse side starts from solved, so its walk never changes, and the normal side
  // is the same for every DR axis of one scramble: both are kept from the last call.
  const walk = (st0, b, sp) => {
    const out = []; for(let i = 0; i <= top; i++) out.push([]);
    let n0 = 0;
    sideWalk(st0, top, (s, st) => { out[s.length].push({ seq: s.slice(), st });
      if(s.length === 1) prSet(b + sp * (n0++) / NM); });
    return out;
  };
  const kX = stateKey(X) + '|' + top;
  if(!WALK.q || WALK.qTop !== top){ WALK.q = walk(C.initState(), 0.25, 0.25); WALK.qTop = top; }
  if(WALK.pKey !== kX){ WALK.p = walk(X, 0, 0.25); WALK.pKey = kX; }
  const ps = WALK.p, qs = WALK.q;
  const out = [];
  const pairs = [];
  for(let i = 0; i <= top; i++) for(let j = 0; i + j <= top; j++)
    for(const P of ps[i]) for(const Q of qs[j]) pairs.push([P, Q]);
  let iP = 0;
  for(const [P, Q] of pairs){
    if((++iP & 4095) === 0) prSet(0.5 + 0.5 * iP / pairs.length);
    const len = P.seq.length + Q.seq.length;
    let node = null;
    for(const [ban, lim, ok] of stages){
      if(len > lim) continue;
      if(!endsOn(P.seq, ban) || !endsOn(Q.seq, ban)) continue;
      if(!node) node = S.compose(S.invert(Q.st), P.st);
      if(!ok(node)) continue;
      out.push({ nm: P.seq, im: Q.seq, node, len,
                 ban: ban !== null && typeof ban === 'object'
                   ? { ...ban, r: len, R: ban.Rp != null ? len + ban.Rp : ban.R } : ban });
    }
    if(waSt.length && len <= lims.waEo) for(const w of waSt){
      const A = w.r ? Q.seq : P.seq, B = w.r ? P.seq : Q.seq, mb = B[B.length - 1];
      if(!endsOn(A, w.e) || (mb && (C.MOVE_AMT[mb] === 2 || C.FACE_AXIS[mb[0]] === w.e))) continue;
      if(!node) node = S.compose(S.invert(Q.st), P.st);
      if(!W.isWAEO(w.r ? S.invert(node) : node, w.e)) continue;
      const R = lims.waRzp == null ? Infinity : lims.waRzpS != null ? len + lims.waRzpS : lims.waRzp;
      const add = x => out.push({ nm: P.seq, im: Q.seq, node, len, ...x });
      if(!w.dual){
        if(lims.waRzp == null) add({ ban: a, one: w.r });
        else for(const b of pp) add({ ban: { wa: true, ax: a, a, b, tail: 2, r: len, R }, one: w.r });
      } else add({ ban: { wa: true, ax: w.e, a, b: a, tail: 2, r: len, R, noTrig: true }, one: 1 - w.r,
                   banO: { wa: true, ax: a, a, b: w.e, tail: 2, r: 0, R: -1 } });
    }
  }
  return out;
}
function searchStaged(scrStr, opt){
  const o = Object.assign({ max: 12, goal: 'DR', axes: [0,1,2], niss: true,
                            lims: { eo:4, waEo:-1, efEom:-1 }, trg: null }, opt || {});
  const X = C.applySeq(C.initState(), C.parseScramble(scrStr));
  const out = [], seen = new Set();
  const emit = (nm, im, a, node) => {
    const key = a + '|' + nm.join(' ') + '|' + im.join(' ');
    if(seen.has(key)) return;
    seen.add(key);
    const htr = node ? htrOf(frameNode(X, nm, im), a) : null;
    const side = nm.length && im.length ? 'niss' : (im.length ? 'i' : 'n');
    const isDRg = o.goal === 'DR';
    out.push({ axis: a, nm, im, len: nm.length + im.length, src: 'staged',
               side, htr: htr && (isDRg ? htr.name + ',' + htr.edges + 'e' : htr.name),
               subset: htr && htr.name, htrE: htr && isDRg ? htr.edges : null,
               coFace: htr && htr.face, coColor: htr && htr.color });
  };
  const gate = o.want && o.want.length ? cpGate(nissClosed(o.want)) : null;
  o.axes.forEach((a, ai) => prIn(ai / o.axes.length, 1 / o.axes.length, () => {
    const p = prune(a, o.goal, 'n'), pi = prune(a, o.goal, 'i');
    // roots that stand on the same node with the same tails share every continuation
    const groups = new Map();
    // most of the time of this pass goes into forming the roots
    const roots = prIn(0, 0.8, () => rootsFor(X, a, o.lims, o.trg));
    for(const r of roots){
      const sn = seedOf(r.nm), si = seedOf(r.im);
      const k = stateKey(r.node) + '|' + JSON.stringify([r.ban, r.one, r.banO]) + '|' + r.len + '|'
              + (sn ? sn.lf + sn.lax + sn.used : '-') + '|'
              + (si ? si.lf + si.lax + si.used : '-');
      if(!groups.has(k)) groups.set(k, []);
      groups.get(k).push(r);
    }
    // progress: one step per group of roots
    const nG = groups.size; let iG = 0;
    for(const rs of groups.values()){
      prSet(0.8 + 0.2 * (iG++) / nG);
      const r0 = rs[0], budget = o.max - r0.len;
      if(budget <= 0) continue;
      const sn = seedOf(r0.nm), si = seedOf(r0.im), ban = r0.ban;
      const inv = S.invert(r0.node);
      // (a half turn put after the start's last move against the usual order goes back before it)
      const join = (q, c) => { const o = q.concat(c), i = q.length;
        if(i && c.length && OPP[o[i - 1][0]] === o[i][0] && o[i][0] > o[i - 1][0]){ const t = o[i]; o[i] = o[i - 1]; o[i - 1] = t; }
        return o; };
      const put = (cn, ci, nd) => { for(const r of rs) emit(join(r.nm, cn), join(r.im, ci), a, nd); };
      // a wrong-axis start: the rest on the trigger's side alone, or the RZP on the other side
      // first (Duals)
      if(r0.one != null){
        const onI = r0.one === 1;
        scanSide(onI ? inv : r0.node, a, onI ? pi : p, budget, (sq,_e,_c,_b,nd) => onI ? put([], sq, nd) : put(sq, [], nd),
                 gate, null, onI ? si : sn, r0.banO || ban);
        if(r0.banO && o.niss) scanSwitch(onI ? r0.node : inv, a, onI ? p : pi, onI ? pi : p, budget,
          (post, pre, _cd, nd) => onI ? put(pre, post, nd) : put(post, pre, nd), gate, null, onI ? sn : si, ban, onI ? si : sn,
          budget - 1, false, r0.banO);
        continue;
      }
      // carry on, on the normal side or on the inverse side
      scanSide(r0.node, a, p,  budget, (sq,_e,_c,_b,nd) => put(sq, [], nd),
               gate, null, sn, ban);
      scanSide(inv,     a, pi, budget, (sq,_e,_c,_b,nd) => put([], sq, nd),
               gate, null, si, ban);
      // or switch once more, in either direction
      if(o.niss){
        scanSwitch(r0.node, a, p,  pi, budget,
          (post, pre, _cd, nd) => put(pre, post, nd), gate, null, sn, ban, si, budget >> 1);
        scanSwitch(inv,     a, pi, p,  budget,
          (post, pre, _cd, nd) => put(post, pre, nd), gate, null, si, ban, sn,
          (budget - 1) >> 1);
      }
    }
    prSet(1);
  }));
  out.sort((x, y) => x.len - y.len);
  return out;
}

// Read a DR solution as a sequence of named stages, judged from the move string alone.


const AX = ['UD', 'RL', 'FB'];
const axOf = m => C.FACE_AXIS[m[0]];
const isQT = m => C.MOVE_AMT[m] !== 2;

// Every DR trigger of at most 5 moves (DR on UD, EO on FB; moves U D R L F2 B2): a sequence
// that starts and ends on an R/L quarter turn and is the shortest DR from the state it
// solves.  One entry per trigger: the direction of its first or last move does not make
// another trigger (R2 before or after), nor does a symmetry.  Each entry lists the
// spellings that start with R (the first one names it); the 48 symmetries below give the
// rest.  Ordered by length, then DRM.  See the project note "DR トリガー一覧(5手以下)".
const TRIGGERS = [
  ["R"],
  ["R L", "R L'"],
  ["R U R", "R D R", "R D R'", "R D' R", "R D' R'", "R U R'", "R U' R", "R U' R'"],
  ["R U2 R", "R B2 R", "R B2 R'", "R D2 R", "R D2 R'", "R F2 R", "R F2 R'", "R U2 R'"],
  ["R U2 L", "R B2 L", "R B2 L'", "R D2 L", "R D2 L'", "R F2 L", "R F2 L'", "R U2 L'"],
  ["R U L", "R D L", "R D L'", "R D' L", "R D' L'", "R U L'", "R U' L", "R U' L'"],
  ["R U2 D2 L", "R F2 B2 L", "R F2 B2 L'", "R U2 D2 L'"],
  ["R U D2 L", "R U D2 L'", "R U' D2 L", "R U' D2 L'", "R U2 D L", "R U2 D L'", "R U2 D' L", "R U2 D' L'"],
  ["R U2 F2 R", "R B2 D2 L", "R B2 D2 L'", "R B2 D2 R", "R B2 D2 R'", "R B2 U2 L", "R B2 U2 L'", "R B2 U2 R", "R B2 U2 R'", "R D2 B2 L", "R D2 B2 L'", "R D2 B2 R", "R D2 B2 R'", "R D2 F2 L", "R D2 F2 L'", "R D2 F2 R", "R D2 F2 R'", "R F2 D2 L", "R F2 D2 L'", "R F2 D2 R", "R F2 D2 R'", "R F2 U2 L", "R F2 U2 L'", "R F2 U2 R", "R F2 U2 R'", "R U2 B2 L", "R U2 B2 L'", "R U2 B2 R", "R U2 B2 R'", "R U2 F2 L", "R U2 F2 L'", "R U2 F2 R'"],
  ["R B2 U R", "R B2 D' R", "R B2 D' R'", "R B2 U R'", "R F2 D R", "R F2 D R'", "R F2 U' R", "R F2 U' R'"],
  ["R F2 U R", "R B2 D R", "R B2 D R'", "R B2 U' R", "R B2 U' R'", "R F2 D' R", "R F2 D' R'", "R F2 U R'"],
  ["R U B2 R", "R D F2 R", "R D F2 R'", "R D' B2 R", "R D' B2 R'", "R U B2 R'", "R U' F2 R", "R U' F2 R'"],
  ["R U F2 R", "R D B2 R", "R D B2 R'", "R D' F2 R", "R D' F2 R'", "R U F2 R'", "R U' B2 R", "R U' B2 R'"],
  ["R B2 U L", "R B2 D' L", "R B2 D' L'", "R B2 U L'", "R F2 D L", "R F2 D L'", "R F2 U' L", "R F2 U' L'"],
  ["R F2 U L", "R B2 D L", "R B2 D L'", "R B2 U' L", "R B2 U' L'", "R F2 D' L", "R F2 D' L'", "R F2 U L'"],
  ["R U B2 L", "R D F2 L", "R D F2 L'", "R D' B2 L", "R D' B2 L'", "R U B2 L'", "R U' F2 L", "R U' F2 L'"],
  ["R U F2 L", "R D B2 L", "R D B2 L'", "R D' F2 L", "R D' F2 L'", "R U F2 L'", "R U' B2 L", "R U' B2 L'"],
  ["R U D R", "R U D R'", "R U' D' R", "R U' D' R'"],
  ["R U D' R", "R U D' R'", "R U' D R", "R U' D R'"],
  ["R L U R", "R L D L", "R L D L'", "R L D R", "R L D R'", "R L D' L", "R L D' L'", "R L D' R", "R L D' R'", "R L U L", "R L U L'", "R L U R'", "R L U' L", "R L U' L'", "R L U' R", "R L U' R'", "R L' D L", "R L' D L'", "R L' D R", "R L' D R'", "R L' D' L", "R L' D' L'", "R L' D' R", "R L' D' R'", "R L' U L", "R L' U L'", "R L' U R", "R L' U R'", "R L' U' L", "R L' U' L'", "R L' U' R", "R L' U' R'"],
  ["R U R L", "R D R L", "R D R L'", "R D R' L", "R D R' L'", "R D' R L", "R D' R L'", "R D' R' L", "R D' R' L'", "R U R L'", "R U R' L", "R U R' L'", "R U' R L", "R U' R L'", "R U' R' L", "R U' R' L'"],
  ["R U D L", "R U D L'", "R U' D' L", "R U' D' L'"],
  ["R U D' L", "R U D' L'", "R U' D L", "R U' D L'"],
  ["R U D2 R", "R U D2 R'", "R U' D2 R", "R U' D2 R'", "R U2 D R", "R U2 D R'", "R U2 D' R", "R U2 D' R'"],
  ["R U2 D2 R", "R F2 B2 R", "R F2 B2 R'", "R U2 D2 R'"],
  ["R B2 U2 B2 R", "R B2 D2 B2 R", "R B2 D2 B2 R'", "R B2 D2 F2 L", "R B2 D2 F2 L'", "R B2 U2 B2 R'", "R B2 U2 F2 L", "R B2 U2 F2 L'", "R D2 B2 D2 R", "R D2 B2 D2 R'", "R D2 B2 U2 L", "R D2 B2 U2 L'", "R D2 F2 D2 R", "R D2 F2 D2 R'", "R D2 F2 U2 L", "R D2 F2 U2 L'", "R F2 D2 B2 L", "R F2 D2 B2 L'", "R F2 D2 F2 R", "R F2 D2 F2 R'", "R F2 U2 B2 L", "R F2 U2 B2 L'", "R F2 U2 F2 R", "R F2 U2 F2 R'", "R U2 B2 D2 L", "R U2 B2 D2 L'", "R U2 B2 U2 R", "R U2 B2 U2 R'", "R U2 F2 D2 L", "R U2 F2 D2 L'", "R U2 F2 U2 R", "R U2 F2 U2 R'"],
  ["R U L2 U' R", "R D L2 D' R", "R D L2 D' R'", "R D' L2 D R", "R D' L2 D R'", "R U L2 U' R'", "R U' L2 U R", "R U' L2 U R'"],
  ["R D R2 U' R", "R D R2 U' R'", "R D' R2 U R", "R D' R2 U R'", "R U R2 D' R", "R U R2 D' R'", "R U' R2 D R", "R U' R2 D R'"],
  ["R U B2 U' R", "R D F2 D' R", "R D F2 D' R'", "R D' B2 D R", "R D' B2 D R'", "R U B2 U' R'", "R U' F2 U R", "R U' F2 U R'"],
  ["R U2 R U2 R", "R B2 L B2 R", "R B2 L B2 R'", "R B2 L U2 L", "R B2 L U2 L'", "R B2 L' B2 R", "R B2 L' B2 R'", "R B2 L' D2 L", "R B2 L' D2 L'", "R B2 R B2 R", "R B2 R B2 R'", "R B2 R D2 L", "R B2 R D2 L'", "R B2 R' B2 R", "R B2 R' B2 R'", "R B2 R' U2 L", "R B2 R' U2 L'", "R D2 L B2 L", "R D2 L B2 L'", "R D2 L D2 R", "R D2 L D2 R'", "R D2 L' D2 R", "R D2 L' D2 R'", "R D2 L' F2 L", "R D2 L' F2 L'", "R D2 R D2 R", "R D2 R D2 R'", "R D2 R F2 L", "R D2 R F2 L'", "R D2 R' B2 L", "R D2 R' B2 L'", "R D2 R' D2 R", "R D2 R' D2 R'", "R F2 L D2 L", "R F2 L D2 L'", "R F2 L F2 R", "R F2 L F2 R'", "R F2 L' F2 R", "R F2 L' F2 R'", "R F2 L' U2 L", "R F2 L' U2 L'", "R F2 R F2 R", "R F2 R F2 R'", "R F2 R U2 L", "R F2 R U2 L'", "R F2 R' D2 L", "R F2 R' D2 L'", "R F2 R' F2 R", "R F2 R' F2 R'", "R U2 L F2 L", "R U2 L F2 L'", "R U2 L U2 R", "R U2 L U2 R'", "R U2 L' B2 L", "R U2 L' B2 L'", "R U2 L' U2 R", "R U2 L' U2 R'", "R U2 R B2 L", "R U2 R B2 L'", "R U2 R U2 R'", "R U2 R' F2 L", "R U2 R' F2 L'", "R U2 R' U2 R", "R U2 R' U2 R'"],
  ["R D B2 U' L", "R D B2 U' L'", "R D' F2 U L", "R D' F2 U L'", "R U F2 D' L", "R U F2 D' L'", "R U' B2 D L", "R U' B2 D L'"],
  ["R D2 L U2 L", "R B2 L D2 R", "R B2 L D2 R'", "R B2 L' U2 R", "R B2 L' U2 R'", "R B2 R F2 L", "R B2 R F2 L'", "R B2 R' F2 L", "R B2 R' F2 L'", "R D2 L U2 L'", "R D2 L' U2 L", "R D2 L' U2 L'", "R D2 R B2 R", "R D2 R B2 R'", "R D2 R' F2 R", "R D2 R' F2 R'", "R F2 L U2 R", "R F2 L U2 R'", "R F2 L' D2 R", "R F2 L' D2 R'", "R F2 R B2 L", "R F2 R B2 L'", "R F2 R' B2 L", "R F2 R' B2 L'", "R U2 L D2 L", "R U2 L D2 L'", "R U2 L' D2 L", "R U2 L' D2 L'", "R U2 R F2 R", "R U2 R F2 R'", "R U2 R' B2 R", "R U2 R' B2 R'"],
  ["R D2 R U2 L", "R B2 L F2 L", "R B2 L F2 L'", "R B2 L' F2 L", "R B2 L' F2 L'", "R B2 R U2 R", "R B2 R U2 R'", "R B2 R' D2 R", "R B2 R' D2 R'", "R D2 L F2 R", "R D2 L F2 R'", "R D2 L' B2 R", "R D2 L' B2 R'", "R D2 R U2 L'", "R D2 R' U2 L", "R D2 R' U2 L'", "R F2 L B2 L", "R F2 L B2 L'", "R F2 L' B2 L", "R F2 L' B2 L'", "R F2 R D2 R", "R F2 R D2 R'", "R F2 R' U2 R", "R F2 R' U2 R'", "R U2 L B2 R", "R U2 L B2 R'", "R U2 L' F2 R", "R U2 L' F2 R'", "R U2 R D2 L", "R U2 R D2 L'", "R U2 R' D2 L", "R U2 R' D2 L'"],
  ["R U' R U R", "R D R' D' R", "R D R' D' R'", "R D' R D R", "R D' R D R'", "R U R' U' R", "R U R' U' R'", "R U' R U R'"],
  ["R B2 R U R", "R B2 L U L", "R B2 L U L'", "R B2 L' D' L", "R B2 L' D' L'", "R B2 R U R'", "R B2 R' D' R", "R B2 R' D' R'", "R F2 L D L", "R F2 L D L'", "R F2 L' U' L", "R F2 L' U' L'", "R F2 R D R", "R F2 R D R'", "R F2 R' U' R", "R F2 R' U' R'"],
  ["R D L U2 L", "R D L U2 L'", "R D R B2 R", "R D R B2 R'", "R D' L' U2 L", "R D' L' U2 L'", "R D' R' F2 R", "R D' R' F2 R'", "R U L D2 L", "R U L D2 L'", "R U R F2 R", "R U R F2 R'", "R U' L' D2 L", "R U' L' D2 L'", "R U' R' B2 R", "R U' R' B2 R'"],
  ["R D R' U R", "R D R' U R'", "R D' R U' R", "R D' R U' R'", "R U R' D R", "R U R' D R'", "R U' R D' R", "R U' R D' R'"],
  ["R F2 B2 U L", "R F2 B2 D L", "R F2 B2 D L'", "R F2 B2 D' L", "R F2 B2 D' L'", "R F2 B2 U L'", "R F2 B2 U' L", "R F2 B2 U' L'"],
  ["R U B2 U2 R", "R D B2 U2 L", "R D B2 U2 L'", "R D F2 D2 R", "R D F2 D2 R'", "R D' B2 D2 R", "R D' B2 D2 R'", "R D' F2 U2 L", "R D' F2 U2 L'", "R U B2 U2 R'", "R U F2 D2 L", "R U F2 D2 L'", "R U' B2 D2 L", "R U' B2 D2 L'", "R U' F2 U2 R", "R U' F2 U2 R'"],
  ["R U F2 B2 L", "R D F2 B2 L", "R D F2 B2 L'", "R D' F2 B2 L", "R D' F2 B2 L'", "R U F2 B2 L'", "R U' F2 B2 L", "R U' F2 B2 L'"],
  ["R U F2 U2 R", "R D B2 D2 R", "R D B2 D2 R'", "R D F2 U2 L", "R D F2 U2 L'", "R D' B2 U2 L", "R D' B2 U2 L'", "R D' F2 D2 R", "R D' F2 D2 R'", "R U B2 D2 L", "R U B2 D2 L'", "R U F2 U2 R'", "R U' B2 U2 R", "R U' B2 U2 R'", "R U' F2 D2 L", "R U' F2 D2 L'"],
  ["R U L U2 R", "R D L D2 R", "R D L D2 R'", "R D R F2 L", "R D R F2 L'", "R D' L' D2 R", "R D' L' D2 R'", "R D' R' B2 L", "R D' R' B2 L'", "R U L U2 R'", "R U R B2 L", "R U R B2 L'", "R U' L' U2 R", "R U' L' U2 R'", "R U' R' F2 L", "R U' R' F2 L'"],
  ["R U R U R", "R D R D R", "R D R D R'", "R D' R' D' R", "R D' R' D' R'", "R U R U R'", "R U' R' U' R", "R U' R' U' R'"],
  ["R U2 B2 U R", "R D2 B2 D' R", "R D2 B2 D' R'", "R D2 B2 U' L", "R D2 B2 U' L'", "R D2 F2 D R", "R D2 F2 D R'", "R D2 F2 U L", "R D2 F2 U L'", "R U2 B2 D L", "R U2 B2 D L'", "R U2 B2 U R'", "R U2 F2 D' L", "R U2 F2 D' L'", "R U2 F2 U' R", "R U2 F2 U' R'"],
  ["R U2 F2 U R", "R D2 B2 D R", "R D2 B2 D R'", "R D2 B2 U L", "R D2 B2 U L'", "R D2 F2 D' R", "R D2 F2 D' R'", "R D2 F2 U' L", "R D2 F2 U' L'", "R U2 B2 D' L", "R U2 B2 D' L'", "R U2 B2 U' R", "R U2 B2 U' R'", "R U2 F2 D L", "R U2 F2 D L'", "R U2 F2 U R'"],
  ["R U2 L U R", "R D2 L D R", "R D2 L D R'", "R D2 L' D' R", "R D2 L' D' R'", "R D2 R U L", "R D2 R U L'", "R D2 R' U' L", "R D2 R' U' L'", "R U2 L U R'", "R U2 L' U' R", "R U2 L' U' R'", "R U2 R D L", "R U2 R D L'", "R U2 R' D' L", "R U2 R' D' L'"],
  ["R B2 U B2 R", "R B2 D B2 R", "R B2 D B2 R'", "R B2 D' B2 R", "R B2 D' B2 R'", "R B2 U B2 R'", "R B2 U' B2 R", "R B2 U' B2 R'", "R F2 D F2 R", "R F2 D F2 R'", "R F2 D' F2 R", "R F2 D' F2 R'", "R F2 U F2 R", "R F2 U F2 R'", "R F2 U' F2 R", "R F2 U' F2 R'"],
  ["R D R2 U R", "R D R2 U R'", "R D' R2 U' R", "R D' R2 U' R'", "R U R2 D R", "R U R2 D R'", "R U' R2 D' R", "R U' R2 D' R'"],
  ["R U L2 U R", "R D L2 D R", "R D L2 D R'", "R D' L2 D' R", "R D' L2 D' R'", "R U L2 U R'", "R U' L2 U' R", "R U' L2 U' R'"],
  ["R U' R2 U R", "R D' R2 D R", "R D' R2 D R'", "R U' R2 U R'"],
  ["R U2 F2 B2 L", "R B2 U2 D2 L", "R B2 U2 D2 L'", "R D2 F2 B2 L", "R D2 F2 B2 L'", "R F2 U2 D2 L", "R F2 U2 D2 L'", "R U2 F2 B2 L'"],
  ["R U2 L2 U R", "R D2 L2 D R", "R D2 L2 D R'", "R D2 L2 D' R", "R D2 L2 D' R'", "R D2 R2 U R", "R D2 R2 U R'", "R D2 R2 U' R", "R D2 R2 U' R'", "R U2 L2 U R'", "R U2 L2 U' R", "R U2 L2 U' R'", "R U2 R2 D R", "R U2 R2 D R'", "R U2 R2 D' R", "R U2 R2 D' R'"],
  ["R B2 R2 U R", "R B2 R2 D' R", "R B2 R2 D' R'", "R B2 R2 U R'", "R F2 R2 D R", "R F2 R2 D R'", "R F2 R2 U' R", "R F2 R2 U' R'"],
  ["R B2 R2 U2 L", "R B2 L2 D2 L", "R B2 L2 D2 L'", "R B2 L2 U2 L", "R B2 L2 U2 L'", "R B2 R2 D2 L", "R B2 R2 D2 L'", "R B2 R2 U2 L'", "R D2 L2 B2 L", "R D2 L2 B2 L'", "R D2 L2 F2 L", "R D2 L2 F2 L'", "R D2 R2 B2 L", "R D2 R2 B2 L'", "R D2 R2 F2 L", "R D2 R2 F2 L'", "R F2 L2 D2 L", "R F2 L2 D2 L'", "R F2 L2 U2 L", "R F2 L2 U2 L'", "R F2 R2 D2 L", "R F2 R2 D2 L'", "R F2 R2 U2 L", "R F2 R2 U2 L'", "R U2 L2 B2 L", "R U2 L2 B2 L'", "R U2 L2 F2 L", "R U2 L2 F2 L'", "R U2 R2 B2 L", "R U2 R2 B2 L'", "R U2 R2 F2 L", "R U2 R2 F2 L'"],
  ["R B2 R2 U2 R", "R B2 L2 D2 R", "R B2 L2 D2 R'", "R B2 L2 U2 R", "R B2 L2 U2 R'", "R B2 R2 D2 R", "R B2 R2 D2 R'", "R B2 R2 U2 R'", "R D2 L2 B2 R", "R D2 L2 B2 R'", "R D2 L2 F2 R", "R D2 L2 F2 R'", "R D2 R2 B2 R", "R D2 R2 B2 R'", "R D2 R2 F2 R", "R D2 R2 F2 R'", "R F2 L2 D2 R", "R F2 L2 D2 R'", "R F2 L2 U2 R", "R F2 L2 U2 R'", "R F2 R2 D2 R", "R F2 R2 D2 R'", "R F2 R2 U2 R", "R F2 R2 U2 R'", "R U2 L2 B2 R", "R U2 L2 B2 R'", "R U2 L2 F2 R", "R U2 L2 F2 R'", "R U2 R2 B2 R", "R U2 R2 B2 R'", "R U2 R2 F2 R", "R U2 R2 F2 R'"],
  ["R D B2 U R", "R D B2 U R'", "R D' F2 U' R", "R D' F2 U' R'", "R U F2 D R", "R U F2 D R'", "R U' B2 D' R", "R U' B2 D' R'"],
  ["R D L' U2 L", "R D L' U2 L'", "R D R' F2 R", "R D R' F2 R'", "R D' L U2 L", "R D' L U2 L'", "R D' R B2 R", "R D' R B2 R'", "R U L' D2 L", "R U L' D2 L'", "R U R' B2 R", "R U R' B2 R'", "R U' L D2 L", "R U' L D2 L'", "R U' R F2 R", "R U' R F2 R'"],
  ["R D L2 U' R", "R D L2 U' R'", "R D' L2 U R", "R D' L2 U R'", "R U L2 D' R", "R U L2 D' R'", "R U' L2 D R", "R U' L2 D R'"],
  ["R F2 L2 U R", "R B2 L2 D R", "R B2 L2 D R'", "R B2 L2 U' R", "R B2 L2 U' R'", "R F2 L2 D' R", "R F2 L2 D' R'", "R F2 L2 U R'"],
  ["R L U R L", "R L D R L", "R L D R L'", "R L D R' L", "R L D R' L'", "R L D' R L", "R L D' R L'", "R L D' R' L", "R L D' R' L'", "R L U R L'", "R L U R' L", "R L U R' L'", "R L U' R L", "R L U' R L'", "R L U' R' L", "R L U' R' L'", "R L' D R L", "R L' D R L'", "R L' D R' L", "R L' D R' L'", "R L' D' R L", "R L' D' R L'", "R L' D' R' L", "R L' D' R' L'", "R L' U R L", "R L' U R L'", "R L' U R' L", "R L' U R' L'", "R L' U' R L", "R L' U' R L'", "R L' U' R' L", "R L' U' R' L'"],
  ["R U B2 U L", "R D F2 D L", "R D F2 D L'", "R D' B2 D' L", "R D' B2 D' L'", "R U B2 U L'", "R U' F2 U' L", "R U' F2 U' L'"],
  ["R U F2 U' R", "R D B2 D' R", "R D B2 D' R'", "R D' F2 D R", "R D' F2 D R'", "R U F2 U' R'", "R U' B2 U R", "R U' B2 U R'"],
  ["R U L U' R", "R D L D' R", "R D L D' R'", "R D R' D L", "R D R' D L'", "R D' L' D R", "R D' L' D R'", "R D' R D' L", "R D' R D' L'", "R U L U' R'", "R U R' U L", "R U R' U L'", "R U' L' U R", "R U' L' U R'", "R U' R U' L", "R U' R U' L'"],
  ["R U L' U L", "R D L' D L", "R D L' D L'", "R D' L D' L", "R D' L D' L'", "R U L' U L'", "R U' L U' L", "R U' L U' L'"],
  ["R U L' U2 R", "R D L' D2 R", "R D L' D2 R'", "R D R' B2 L", "R D R' B2 L'", "R D' L D2 R", "R D' L D2 R'", "R D' R F2 L", "R D' R F2 L'", "R U L' U2 R'", "R U R' F2 L", "R U R' F2 L'", "R U' L U2 R", "R U' L U2 R'", "R U' R B2 L", "R U' R B2 L'"],
  ["R U R2 F2 R", "R D L2 F2 R", "R D L2 F2 R'", "R D R2 B2 R", "R D R2 B2 R'", "R D' L2 B2 R", "R D' L2 B2 R'", "R D' R2 F2 R", "R D' R2 F2 R'", "R U L2 B2 R", "R U L2 B2 R'", "R U R2 F2 R'", "R U' L2 F2 R", "R U' L2 F2 R'", "R U' R2 B2 R", "R U' R2 B2 R'"],
  ["R U' L U R", "R D L' D' R", "R D L' D' R'", "R D' L D R", "R D' L D R'", "R U L' U' R", "R U L' U' R'", "R U' L U R'"],
  ["R U2 R U R", "R B2 R D L", "R B2 R D L'", "R B2 R' U' L", "R B2 R' U' L'", "R D2 R D R", "R D2 R D R'", "R D2 R' D' R", "R D2 R' D' R'", "R F2 R U L", "R F2 R U L'", "R F2 R' D' L", "R F2 R' D' L'", "R U2 R U R'", "R U2 R' U' R", "R U2 R' U' R'"],
  ["R' U R U2 R", "R D' L' F2 L", "R D' L' F2 L'", "R D' R' D2 R", "R D' R' D2 R'", "R U' L' B2 L", "R U' L' B2 L'", "R U' R' U2 R", "R U' R' U2 R'"],
  ["R B2 L2 U L", "R B2 L2 D' L", "R B2 L2 D' L'", "R B2 L2 U L'", "R F2 L2 D L", "R F2 L2 D L'", "R F2 L2 U' L", "R F2 L2 U' L'"],
  ["R D F2 U' L", "R D F2 U' L'", "R D' B2 U L", "R D' B2 U L'", "R U B2 D' L", "R U B2 D' L'", "R U' F2 D L", "R U' F2 D L'"],
  ["R D L U' L", "R D L U' L'", "R D' L' U L", "R D' L' U L'", "R U L D' L", "R U L D' L'", "R U' L' D L", "R U' L' D L'"],
  ["R D R U2 L", "R D L F2 R", "R D L F2 R'", "R D R U2 L'", "R D' L' B2 R", "R D' L' B2 R'", "R D' R' U2 L", "R D' R' U2 L'", "R U L B2 R", "R U L B2 R'", "R U R D2 L", "R U R D2 L'", "R U' L' F2 R", "R U' L' F2 R'", "R U' R' D2 L", "R U' R' D2 L'"],
  ["R D' R U L", "R D R' U' L", "R D R' U' L'", "R D' R U L'", "R U R' D' L", "R U R' D' L'", "R U' R D L", "R U' R D L'"],
  ["R D2 L U L", "R B2 L D R", "R B2 L D R'", "R B2 L' U' R", "R B2 L' U' R'", "R D2 L U L'", "R D2 L' U' L", "R D2 L' U' L'", "R F2 L U R", "R F2 L U R'", "R F2 L' D' R", "R F2 L' D' R'", "R U2 L D L", "R U2 L D L'", "R U2 L' D' L", "R U2 L' D' L'"],
  ["R F2 R2 U L", "R B2 R2 D L", "R B2 R2 D L'", "R B2 R2 U' L", "R B2 R2 U' L'", "R F2 R2 D' L", "R F2 R2 D' L'", "R F2 R2 U L'"],
  ["R U R2 B2 L", "R D L2 B2 L", "R D L2 B2 L'", "R D R2 F2 L", "R D R2 F2 L'", "R D' L2 F2 L", "R D' L2 F2 L'", "R D' R2 B2 L", "R D' R2 B2 L'", "R U L2 F2 L", "R U L2 F2 L'", "R U R2 B2 L'", "R U' L2 B2 L", "R U' L2 B2 L'", "R U' R2 F2 L", "R U' R2 F2 L'"],
  ["R U2 F2 B2 R", "R B2 U2 D2 R", "R B2 U2 D2 R'", "R D2 F2 B2 R", "R D2 F2 B2 R'", "R F2 U2 D2 R", "R F2 U2 D2 R'", "R U2 F2 B2 R'"],
  ["R U2 L2 U L", "R D2 L2 D L", "R D2 L2 D L'", "R D2 L2 D' L", "R D2 L2 D' L'", "R D2 R2 U L", "R D2 R2 U L'", "R D2 R2 U' L", "R D2 R2 U' L'", "R U2 L2 U L'", "R U2 L2 U' L", "R U2 L2 U' L'", "R U2 R2 D L", "R U2 R2 D L'", "R U2 R2 D' L", "R U2 R2 D' L'"],
  ["R B2 R U' L", "R B2 R U' L'", "R B2 R' D L", "R B2 R' D L'", "R F2 R D' L", "R F2 R D' L'", "R F2 R' U L", "R F2 R' U L'"],
  ["R B2 R' U L", "R B2 R D' L", "R B2 R D' L'", "R B2 R' U L'", "R F2 R U' L", "R F2 R U' L'", "R F2 R' D L", "R F2 R' D L'"],
  ["R B2 U D2 L", "R B2 U D2 L'", "R B2 U2 D' L", "R B2 U2 D' L'", "R F2 U' D2 L", "R F2 U' D2 L'", "R F2 U2 D L", "R F2 U2 D L'"],
  ["R B2 U2 D L", "R B2 U' D2 L", "R B2 U' D2 L'", "R B2 U2 D L'", "R F2 U D2 L", "R F2 U D2 L'", "R F2 U2 D' L", "R F2 U2 D' L'"],
  ["R D R U' R", "R D R U' R'", "R D' R' U R", "R D' R' U R'", "R U R D' R", "R U R D' R'", "R U' R' D R", "R U' R' D R'"],
  ["R D R' U2 R", "R D L' B2 L", "R D L' B2 L'", "R D R' U2 R'", "R D' L F2 L", "R D' L F2 L'", "R D' R U2 R", "R D' R U2 R'", "R U L' F2 L", "R U L' F2 L'", "R U R' D2 R", "R U R' D2 R'", "R U' L B2 L", "R U' L B2 L'", "R U' R D2 R", "R U' R D2 R'"],
  ["R D' R U R", "R D R' U' R", "R D R' U' R'", "R D' R U R'", "R U R' D' R", "R U R' D' R'", "R U' R D R", "R U' R D R'"],
  ["R D2 R U' R", "R D2 R U' R'", "R D2 R' U R", "R D2 R' U R'", "R U2 R D' R", "R U2 R D' R'", "R U2 R' D R", "R U2 R' D R'"],
  ["R U B2 U R", "R D F2 D R", "R D F2 D R'", "R D' B2 D' R", "R D' B2 D' R'", "R U B2 U R'", "R U' F2 U' R", "R U' F2 U' R'"],
  ["R U F2 U R", "R D B2 D R", "R D B2 D R'", "R D' F2 D' R", "R D' F2 D' R'", "R U F2 U R'", "R U' B2 U' R", "R U' B2 U' R'"],
  ["R U L U L", "R D L D L", "R D L D L'", "R D' L' D' L", "R D' L' D' L'", "R U L U L'", "R U' L' U' L", "R U' L' U' L'"],
  ["R U R U L", "R D R D L", "R D R D L'", "R D' R' D' L", "R D' R' D' L'", "R U R U L'", "R U' R' U' L", "R U' R' U' L'"],
  ["R U R' U2 R", "R D L' F2 L", "R D L' F2 L'", "R D R' D2 R", "R D R' D2 R'", "R D' L B2 L", "R D' L B2 L'", "R D' R D2 R", "R D' R D2 R'", "R U L' B2 L", "R U L' B2 L'", "R U R' U2 R'", "R U' L F2 L", "R U' L F2 L'", "R U' R U2 R", "R U' R U2 R'"],
  ["R U2 R U' R", "R D2 R D' R", "R D2 R D' R'", "R D2 R' D R", "R D2 R' D R'", "R U2 R U' R'", "R U2 R' U R", "R U2 R' U R'"],
  ["R B2 L U' R", "R B2 L U' R'", "R B2 L' D R", "R B2 L' D R'", "R F2 L D' R", "R F2 L D' R'", "R F2 L' U R", "R F2 L' U R'"],
  ["R B2 L' U R", "R B2 L D' R", "R B2 L D' R'", "R B2 L' U R'", "R F2 L U' R", "R F2 L U' R'", "R F2 L' D R", "R F2 L' D R'"],
  ["R B2 U D2 R", "R B2 U D2 R'", "R B2 U2 D' R", "R B2 U2 D' R'", "R F2 U' D2 R", "R F2 U' D2 R'", "R F2 U2 D R", "R F2 U2 D R'"],
  ["R B2 U2 D R", "R B2 U' D2 R", "R B2 U' D2 R'", "R B2 U2 D R'", "R F2 U D2 R", "R F2 U D2 R'", "R F2 U2 D' R", "R F2 U2 D' R'"],
  ["R D B2 U L", "R D B2 U L'", "R D' F2 U' L", "R D' F2 U' L'", "R U F2 D L", "R U F2 D L'", "R U' B2 D' L", "R U' B2 D' L'"],
  ["R D F2 U L", "R D F2 U L'", "R D' B2 U' L", "R D' B2 U' L'", "R U B2 D L", "R U B2 D L'", "R U' F2 D' L", "R U' F2 D' L'"],
  ["R D L U L", "R D L U L'", "R D' L' U' L", "R D' L' U' L'", "R U L D L", "R U L D L'", "R U' L' D' L", "R U' L' D' L'"],
  ["R D R U L", "R D R U L'", "R D' R' U' L", "R D' R' U' L'", "R U R D L", "R U R D L'", "R U' R' D' L", "R U' R' D' L'"],
  ["R D R' U2 L", "R D L' B2 R", "R D L' B2 R'", "R D R' U2 L'", "R D' L F2 R", "R D' L F2 R'", "R D' R U2 L", "R D' R U2 L'", "R U L' F2 R", "R U L' F2 R'", "R U R' D2 L", "R U R' D2 L'", "R U' L B2 R", "R U' L B2 R'", "R U' R D2 L", "R U' R D2 L'"],
  ["R D2 L U' L", "R D2 L U' L'", "R D2 L' U L", "R D2 L' U L'", "R U2 L D' L", "R U2 L D' L'", "R U2 L' D L", "R U2 L' D L'"],
  ["R U L' U R", "R D L' D R", "R D L' D R'", "R D R D' L", "R D R D' L'", "R D' L D' R", "R D' L D' R'", "R D' R' D L", "R D' R' D L'", "R U L' U R'", "R U R U' L", "R U R U' L'", "R U' L U' R", "R U' L U' R'", "R U' R' U L", "R U' R' U L'"],
  ["R U L2 U L", "R D L2 D L", "R D L2 D L'", "R D' L2 D' L", "R D' L2 D' L'", "R U L2 U L'", "R U' L2 U' L", "R U' L2 U' L'"],
  ["R U R' U2 L", "R D L' F2 R", "R D L' F2 R'", "R D R' D2 L", "R D R' D2 L'", "R D' L B2 R", "R D' L B2 R'", "R D' R D2 L", "R D' R D2 L'", "R U L' B2 R", "R U L' B2 R'", "R U R' U2 L'", "R U' L F2 R", "R U' L F2 R'", "R U' R U2 L", "R U' R U2 L'"],
  ["R U R2 U L", "R D R2 D L", "R D R2 D L'", "R D' R2 D' L", "R D' R2 D' L'", "R U R2 U L'", "R U' R2 U' L", "R U' R2 U' L'"],
  ["R U' L U L", "R D L' D' L", "R D L' D' L'", "R D' L D L", "R D' L D L'", "R U L' U' L", "R U L' U' L'", "R U' L U L'"],
  ["R U2 L U' L", "R D2 L D' L", "R D2 L D' L'", "R D2 L' D L", "R D2 L' D L'", "R U2 L U' L'", "R U2 L' U L", "R U2 L' U L'"],
  ["R D L2 U L", "R D L2 U L'", "R D' L2 U' L", "R D' L2 U' L'", "R U L2 D L", "R U L2 D L'", "R U' L2 D' L", "R U' L2 D' L'"],
  ["R D R2 U L", "R D R2 U L'", "R D' R2 U' L", "R D' R2 U' L'", "R U R2 D L", "R U R2 D L'", "R U' R2 D' L", "R U' R2 D' L'"],
  ["R D L2 U R", "R D L2 U R'", "R D' L2 U' R", "R D' L2 U' R'", "R U L2 D R", "R U L2 D R'", "R U' L2 D' R", "R U' L2 D' R'"],
  ["R D R U R", "R D R U R'", "R D' R' U' R", "R D' R' U' R'", "R U R D R", "R U R D R'", "R U' R' D' R", "R U' R' D' R'"],
  ["R D R U2 R", "R D L F2 L", "R D L F2 L'", "R D R U2 R'", "R D' L' B2 L", "R D' L' B2 L'", "R D' R' U2 R", "R D' R' U2 R'", "R U L B2 L", "R U L B2 L'", "R U R D2 R", "R U R D2 R'", "R U' L' F2 L", "R U' L' F2 L'", "R U' R' D2 R", "R U' R' D2 R'"],
  ["R D2 L U2 R", "R B2 L D2 L", "R B2 L D2 L'", "R B2 L' U2 L", "R B2 L' U2 L'", "R B2 R F2 R", "R B2 R F2 R'", "R B2 R' F2 R", "R B2 R' F2 R'", "R D2 L U2 R'", "R D2 L' U2 R", "R D2 L' U2 R'", "R D2 R B2 L", "R D2 R B2 L'", "R D2 R' F2 L", "R D2 R' F2 L'", "R F2 L U2 L", "R F2 L U2 L'", "R F2 L' D2 L", "R F2 L' D2 L'", "R F2 R B2 R", "R F2 R B2 R'", "R F2 R' B2 R", "R F2 R' B2 R'", "R U2 L D2 R", "R U2 L D2 R'", "R U2 L' D2 R", "R U2 L' D2 R'", "R U2 R F2 L", "R U2 R F2 L'", "R U2 R' B2 L", "R U2 R' B2 L'"],
  ["R D2 L2 U R", "R D2 L2 U R'", "R D2 L2 U' R", "R D2 L2 U' R'", "R U2 L2 D R", "R U2 L2 D R'", "R U2 L2 D' R", "R U2 L2 D' R'"],
  ["R D2 R U R", "R B2 R U L", "R B2 R U L'", "R B2 R' D' L", "R B2 R' D' L'", "R D2 R U R'", "R D2 R' U' R", "R D2 R' U' R'", "R F2 R D L", "R F2 R D L'", "R F2 R' U' L", "R F2 R' U' L'", "R U2 R D R", "R U2 R D R'", "R U2 R' D' R", "R U2 R' D' R'"],
  ["R D2 R U2 R", "R B2 L F2 R", "R B2 L F2 R'", "R B2 L' F2 R", "R B2 L' F2 R'", "R B2 R U2 L", "R B2 R U2 L'", "R B2 R' D2 L", "R B2 R' D2 L'", "R D2 L F2 L", "R D2 L F2 L'", "R D2 L' B2 L", "R D2 L' B2 L'", "R D2 R U2 R'", "R D2 R' U2 R", "R D2 R' U2 R'", "R F2 L B2 R", "R F2 L B2 R'", "R F2 L' B2 R", "R F2 L' B2 R'", "R F2 R D2 L", "R F2 R D2 L'", "R F2 R' U2 L", "R F2 R' U2 L'", "R U2 L B2 L", "R U2 L B2 L'", "R U2 L' F2 L", "R U2 L' F2 L'", "R U2 R D2 R", "R U2 R D2 R'", "R U2 R' D2 R", "R U2 R' D2 R'"],
  ["R F2 R2 U R", "R B2 R2 D R", "R B2 R2 D R'", "R B2 R2 U' R", "R B2 R2 U' R'", "R F2 R2 D' R", "R F2 R2 D' R'", "R F2 R2 U R'"],
  ["R U R' U R", "R D R' D R", "R D R' D R'", "R D' R D' R", "R D' R D' R'", "R U R' U R'", "R U' R U' R", "R U' R U' R'"],
  ["R U R2 B2 R", "R B2 L2 D' R", "R B2 L2 D' R'", "R B2 L2 U R", "R B2 L2 U R'", "R D L2 B2 R", "R D L2 B2 R'", "R D R2 F2 R", "R D R2 F2 R'", "R D' L2 F2 R", "R D' L2 F2 R'", "R D' R2 B2 R", "R D' R2 B2 R'", "R F2 L2 D R", "R F2 L2 D R'", "R F2 L2 U' R", "R F2 L2 U' R'", "R U L2 F2 R", "R U L2 F2 R'", "R U R2 B2 R'", "R U' L2 B2 R", "R U' L2 B2 R'", "R U' R2 F2 R", "R U' R2 F2 R'"],
  ["R U R2 U R", "R D R2 D R", "R D R2 D R'", "R D' R2 D' R", "R D' R2 D' R'", "R U R2 U R'", "R U' R2 U' R", "R U' R2 U' R'"],
  ["R U R2 U2 R", "R D L2 U2 R", "R D L2 U2 R'", "R D R2 D2 R", "R D R2 D2 R'", "R D' L2 U2 R", "R D' L2 U2 R'", "R D' R2 D2 R", "R D' R2 D2 R'", "R U L2 D2 R", "R U L2 D2 R'", "R U R2 U2 R'", "R U' L2 D2 R", "R U' L2 D2 R'", "R U' R2 U2 R", "R U' R2 U2 R'"],
  ["R U2 R2 U R", "R D2 R2 D R", "R D2 R2 D R'", "R D2 R2 D' R", "R D2 R2 D' R'", "R U2 R2 U R'", "R U2 R2 U' R", "R U2 R2 U' R'"],
  ["R B2 R2 U L", "R B2 R2 D' L", "R B2 R2 D' L'", "R B2 R2 U L'", "R F2 R2 D L", "R F2 R2 D L'", "R F2 R2 U' L", "R F2 R2 U' L'"],
  ["R B2 U D R", "R B2 U D L", "R B2 U D L'", "R B2 U D R'", "R B2 U' D' L", "R B2 U' D' L'", "R B2 U' D' R", "R B2 U' D' R'", "R F2 U D L", "R F2 U D L'", "R F2 U D R", "R F2 U D R'", "R F2 U' D' L", "R F2 U' D' L'", "R F2 U' D' R", "R F2 U' D' R'"],
  ["R B2 U D' R", "R B2 U D' L", "R B2 U D' L'", "R B2 U D' R'", "R F2 U' D L", "R F2 U' D L'", "R F2 U' D R", "R F2 U' D R'"],
  ["R B2 U F2 R", "R B2 D F2 R", "R B2 D F2 R'", "R B2 D' F2 R", "R B2 D' F2 R'", "R B2 U F2 R'", "R B2 U' F2 R", "R B2 U' F2 R'", "R F2 D B2 R", "R F2 D B2 R'", "R F2 D' B2 R", "R F2 D' B2 R'", "R F2 U B2 R", "R F2 U B2 R'", "R F2 U' B2 R", "R F2 U' B2 R'"],
  ["R B2 U R L", "R B2 D R L", "R B2 D R L'", "R B2 D R' L", "R B2 D R' L'", "R B2 D' R L", "R B2 D' R L'", "R B2 D' R' L", "R B2 D' R' L'", "R B2 U R L'", "R B2 U R' L", "R B2 U R' L'", "R B2 U' R L", "R B2 U' R L'", "R B2 U' R' L", "R B2 U' R' L'", "R F2 D R L", "R F2 D R L'", "R F2 D R' L", "R F2 D R' L'", "R F2 D' R L", "R F2 D' R L'", "R F2 D' R' L", "R F2 D' R' L'", "R F2 U R L", "R F2 U R L'", "R F2 U R' L", "R F2 U R' L'", "R F2 U' R L", "R F2 U' R L'", "R F2 U' R' L", "R F2 U' R' L'"],
  ["R B2 U' D R", "R B2 U' D L", "R B2 U' D L'", "R B2 U' D R'", "R F2 U D' L", "R F2 U D' L'", "R F2 U D' R", "R F2 U D' R'"],
  ["R D F2 U R", "R D F2 U R'", "R D' B2 U' R", "R D' B2 U' R'", "R U B2 D R", "R U B2 D R'", "R U' F2 D' R", "R U' F2 D' R'"],
  ["R D L' U L", "R D L' U L'", "R D' L U' L", "R D' L U' L'", "R U L' D L", "R U L' D L'", "R U' L D' L", "R U' L D' L'"],
  ["R D L' U2 R", "R D L' U2 R'", "R D R' F2 L", "R D R' F2 L'", "R D' L U2 R", "R D' L U2 R'", "R D' R B2 L", "R D' R B2 L'", "R U L' D2 R", "R U L' D2 R'", "R U R' B2 L", "R U R' B2 L'", "R U' L D2 R", "R U' L D2 R'", "R U' R F2 L", "R U' R F2 L'"],
  ["R D R U' L", "R D R U' L'", "R D R' U L", "R D R' U L'", "R D' R U' L", "R D' R U' L'", "R D' R' U L", "R D' R' U L'", "R U R D' L", "R U R D' L'", "R U R' D L", "R U R' D L'", "R U' R D' L", "R U' R D' L'", "R U' R' D L", "R U' R' D L'"],
  ["R D' L U L", "R D L' U' L", "R D L' U' L'", "R D' L U L'", "R U L' D' L", "R U L' D' L'", "R U' L D L", "R U' L D L'"],
  ["R L B2 U R", "R L B2 D L", "R L B2 D L'", "R L B2 D' R", "R L B2 D' R'", "R L B2 U R'", "R L B2 U' L", "R L B2 U' L'", "R L F2 D R", "R L F2 D R'", "R L F2 D' L", "R L F2 D' L'", "R L F2 U L", "R L F2 U L'", "R L F2 U' R", "R L F2 U' R'", "R L' B2 D L", "R L' B2 D L'", "R L' B2 D' R", "R L' B2 D' R'", "R L' B2 U R", "R L' B2 U R'", "R L' B2 U' L", "R L' B2 U' L'", "R L' F2 D R", "R L' F2 D R'", "R L' F2 D' L", "R L' F2 D' L'", "R L' F2 U L", "R L' F2 U L'", "R L' F2 U' R", "R L' F2 U' R'"],
  ["R L F2 U R", "R L B2 D R", "R L B2 D R'", "R L B2 D' L", "R L B2 D' L'", "R L B2 U L", "R L B2 U L'", "R L B2 U' R", "R L B2 U' R'", "R L F2 D L", "R L F2 D L'", "R L F2 D' R", "R L F2 D' R'", "R L F2 U R'", "R L F2 U' L", "R L F2 U' L'", "R L' B2 D R", "R L' B2 D R'", "R L' B2 D' L", "R L' B2 D' L'", "R L' B2 U L", "R L' B2 U L'", "R L' B2 U' R", "R L' B2 U' R'", "R L' F2 D L", "R L' F2 D L'", "R L' F2 D' R", "R L' F2 D' R'", "R L' F2 U R", "R L' F2 U R'", "R L' F2 U' L", "R L' F2 U' L'"],
  ["R L U B2 R", "R L D B2 L", "R L D B2 L'", "R L D F2 R", "R L D F2 R'", "R L D' B2 R", "R L D' B2 R'", "R L D' F2 L", "R L D' F2 L'", "R L U B2 R'", "R L U F2 L", "R L U F2 L'", "R L U' B2 L", "R L U' B2 L'", "R L U' F2 R", "R L U' F2 R'", "R L' D B2 L", "R L' D B2 L'", "R L' D F2 R", "R L' D F2 R'", "R L' D' B2 R", "R L' D' B2 R'", "R L' D' F2 L", "R L' D' F2 L'", "R L' U B2 R", "R L' U B2 R'", "R L' U F2 L", "R L' U F2 L'", "R L' U' B2 L", "R L' U' B2 L'", "R L' U' F2 R", "R L' U' F2 R'"],
  ["R L U D2 R", "R L U D2 L", "R L U D2 L'", "R L U D2 R'", "R L U' D2 L", "R L U' D2 L'", "R L U' D2 R", "R L U' D2 R'", "R L U2 D L", "R L U2 D L'", "R L U2 D R", "R L U2 D R'", "R L U2 D' L", "R L U2 D' L'", "R L U2 D' R", "R L U2 D' R'", "R L' U D2 L", "R L' U D2 L'", "R L' U D2 R", "R L' U D2 R'", "R L' U' D2 L", "R L' U' D2 L'", "R L' U' D2 R", "R L' U' D2 R'", "R L' U2 D L", "R L' U2 D L'", "R L' U2 D R", "R L' U2 D R'", "R L' U2 D' L", "R L' U2 D' L'", "R L' U2 D' R", "R L' U2 D' R'"],
  ["R L U F2 R", "R L D B2 R", "R L D B2 R'", "R L D F2 L", "R L D F2 L'", "R L D' B2 L", "R L D' B2 L'", "R L D' F2 R", "R L D' F2 R'", "R L U B2 L", "R L U B2 L'", "R L U F2 R'", "R L U' B2 R", "R L U' B2 R'", "R L U' F2 L", "R L U' F2 L'", "R L' D B2 R", "R L' D B2 R'", "R L' D F2 L", "R L' D F2 L'", "R L' D' B2 L", "R L' D' B2 L'", "R L' D' F2 R", "R L' D' F2 R'", "R L' U B2 L", "R L' U B2 L'", "R L' U F2 R", "R L' U F2 R'", "R L' U' B2 R", "R L' U' B2 R'", "R L' U' F2 L", "R L' U' F2 L'"],
  ["R U D B2 R", "R U D B2 L", "R U D B2 L'", "R U D B2 R'", "R U D F2 L", "R U D F2 L'", "R U D F2 R", "R U D F2 R'", "R U' D' B2 L", "R U' D' B2 L'", "R U' D' B2 R", "R U' D' B2 R'", "R U' D' F2 L", "R U' D' F2 L'", "R U' D' F2 R", "R U' D' F2 R'"],
  ["R U D' B2 R", "R U D' B2 L", "R U D' B2 L'", "R U D' B2 R'", "R U' D F2 L", "R U' D F2 L'", "R U' D F2 R", "R U' D F2 R'"],
  ["R U D' F2 R", "R U D' F2 L", "R U D' F2 L'", "R U D' F2 R'", "R U' D B2 L", "R U' D B2 L'", "R U' D B2 R", "R U' D B2 R'"],
  ["R U F2 U L", "R D B2 D L", "R D B2 D L'", "R D' F2 D' L", "R D' F2 D' L'", "R U F2 U L'", "R U' B2 U' L", "R U' B2 U' L'"],
  ["R U L U R", "R D L D R", "R D L D R'", "R D' L' D' R", "R D' L' D' R'", "R U L U R'", "R U' L' U' R", "R U' L' U' R'"],
  ["R U L' U2 L", "R D L' D2 L", "R D L' D2 L'", "R D R' B2 R", "R D R' B2 R'", "R D' L D2 L", "R D' L D2 L'", "R D' R F2 R", "R D' R F2 R'", "R U L' U2 L'", "R U R' F2 R", "R U R' F2 R'", "R U' L U2 L", "R U' L U2 L'", "R U' R B2 R", "R U' R B2 R'"],
  ["R U R U2 L", "R D L B2 R", "R D L B2 R'", "R D R D2 L", "R D R D2 L'", "R D' L' F2 R", "R D' L' F2 R'", "R D' R' D2 L", "R D' R' D2 L'", "R U L F2 R", "R U L F2 R'", "R U R U2 L'", "R U' L' B2 R", "R U' L' B2 R'", "R U' R' U2 L", "R U' R' U2 L'"],
  ["R U R2 F2 L", "R B2 L2 D L", "R B2 L2 D L'", "R B2 L2 U' L", "R B2 L2 U' L'", "R D L2 F2 L", "R D L2 F2 L'", "R D R2 B2 L", "R D R2 B2 L'", "R D' L2 B2 L", "R D' L2 B2 L'", "R D' R2 F2 L", "R D' R2 F2 L'", "R F2 L2 D' L", "R F2 L2 D' L'", "R F2 L2 U L", "R F2 L2 U L'", "R U L2 B2 L", "R U L2 B2 L'", "R U R2 F2 L'", "R U' L2 F2 L", "R U' L2 F2 L'", "R U' R2 B2 L", "R U' R2 B2 L'"],
  ["R U2 L U L", "R B2 L U R", "R B2 L U R'", "R B2 L' D' R", "R B2 L' D' R'", "R D2 L D L", "R D2 L D L'", "R D2 L' D' L", "R D2 L' D' L'", "R F2 L D R", "R F2 L D R'", "R F2 L' U' R", "R F2 L' U' R'", "R U2 L U L'", "R U2 L' U' L", "R U2 L' U' L'"],
  ["R U2 R U2 L", "R B2 L B2 L", "R B2 L B2 L'", "R B2 L U2 R", "R B2 L U2 R'", "R B2 L' B2 L", "R B2 L' B2 L'", "R B2 L' D2 R", "R B2 L' D2 R'", "R B2 R B2 L", "R B2 R B2 L'", "R B2 R D2 R", "R B2 R D2 R'", "R B2 R' B2 L", "R B2 R' B2 L'", "R B2 R' U2 R", "R B2 R' U2 R'", "R D2 L B2 R", "R D2 L B2 R'", "R D2 L D2 L", "R D2 L D2 L'", "R D2 L' D2 L", "R D2 L' D2 L'", "R D2 L' F2 R", "R D2 L' F2 R'", "R D2 R D2 L", "R D2 R D2 L'", "R D2 R F2 R", "R D2 R F2 R'", "R D2 R' B2 R", "R D2 R' B2 R'", "R D2 R' D2 L", "R D2 R' D2 L'", "R F2 L D2 R", "R F2 L D2 R'", "R F2 L F2 L", "R F2 L F2 L'", "R F2 L' F2 L", "R F2 L' F2 L'", "R F2 L' U2 R", "R F2 L' U2 R'", "R F2 R F2 L", "R F2 R F2 L'", "R F2 R U2 R", "R F2 R U2 R'", "R F2 R' D2 R", "R F2 R' D2 R'", "R F2 R' F2 L", "R F2 R' F2 L'", "R U2 L F2 R", "R U2 L F2 R'", "R U2 L U2 L", "R U2 L U2 L'", "R U2 L' B2 R", "R U2 L' B2 R'", "R U2 L' U2 L", "R U2 L' U2 L'", "R U2 R B2 R", "R U2 R B2 R'", "R U2 R U2 L'", "R U2 R' F2 R", "R U2 R' F2 R'", "R U2 R' U2 L", "R U2 R' U2 L'"],
  ["R B2 U B2 L", "R B2 D' B2 L", "R B2 D' B2 L'", "R B2 U B2 L'", "R F2 D F2 L", "R F2 D F2 L'", "R F2 U' F2 L", "R F2 U' F2 L'"],
  ["R D2 L2 U L", "R D2 L2 U L'", "R D2 L2 U' L", "R D2 L2 U' L'", "R U2 L2 D L", "R U2 L2 D L'", "R U2 L2 D' L", "R U2 L2 D' L'"],
  ["R F2 U F2 L", "R B2 D B2 L", "R B2 D B2 L'", "R B2 U' B2 L", "R B2 U' B2 L'", "R F2 D' F2 L", "R F2 D' F2 L'", "R F2 U F2 L'"],
  ["R U L2 U2 L", "R D L2 D2 L", "R D L2 D2 L'", "R D R2 U2 L", "R D R2 U2 L'", "R D' L2 D2 L", "R D' L2 D2 L'", "R D' R2 U2 L", "R D' R2 U2 L'", "R U L2 U2 L'", "R U R2 D2 L", "R U R2 D2 L'", "R U' L2 U2 L", "R U' L2 U2 L'", "R U' R2 D2 L", "R U' R2 D2 L'"],
  ["R U2 R2 U L", "R D2 R2 D L", "R D2 R2 D L'", "R D2 R2 D' L", "R D2 R2 D' L'", "R U2 R2 U L'", "R U2 R2 U' L", "R U2 R2 U' L'"],
  ["R D B2 U' R", "R D B2 U' R'", "R D' F2 U R", "R D' F2 U R'", "R U F2 D' R", "R U F2 D' R'", "R U' B2 D R", "R U' B2 D R'"],
  ["R D F2 U' R", "R D F2 U' R'", "R D' B2 U R", "R D' B2 U R'", "R U B2 D' R", "R U B2 D' R'", "R U' F2 D R", "R U' F2 D R'"],
  ["R D L U2 R", "R D L U2 R'", "R D R B2 L", "R D R B2 L'", "R D' L' U2 R", "R D' L' U2 R'", "R D' R' F2 L", "R D' R' F2 L'", "R U L D2 R", "R U L D2 R'", "R U R F2 L", "R U R F2 L'", "R U' L' D2 R", "R U' L' D2 R'", "R U' R' B2 L", "R U' R' B2 L'"],
  ["R F2 B2 U R", "R F2 B2 D R", "R F2 B2 D R'", "R F2 B2 D' R", "R F2 B2 D' R'", "R F2 B2 U R'", "R F2 B2 U' R", "R F2 B2 U' R'"],
  ["R F2 R U R", "R B2 L D L", "R B2 L D L'", "R B2 L' U' L", "R B2 L' U' L'", "R B2 R D R", "R B2 R D R'", "R B2 R' U' R", "R B2 R' U' R'", "R F2 L U L", "R F2 L U L'", "R F2 L' D' L", "R F2 L' D' L'", "R F2 R U R'", "R F2 R' D' R", "R F2 R' D' R'"],
  ["R U B2 U' L", "R D F2 D' L", "R D F2 D' L'", "R D' B2 D L", "R D' B2 D L'", "R U B2 U' L'", "R U' F2 U L", "R U' F2 U L'"],
  ["R U B2 U2 L", "R D B2 U2 R", "R D B2 U2 R'", "R D F2 D2 L", "R D F2 D2 L'", "R D' B2 D2 L", "R D' B2 D2 L'", "R D' F2 U2 R", "R D' F2 U2 R'", "R U B2 U2 L'", "R U F2 D2 R", "R U F2 D2 R'", "R U' B2 D2 R", "R U' B2 D2 R'", "R U' F2 U2 L", "R U' F2 U2 L'"],
  ["R U F2 B2 R", "R D F2 B2 R", "R D F2 B2 R'", "R D' F2 B2 R", "R D' F2 B2 R'", "R U F2 B2 R'", "R U' F2 B2 R", "R U' F2 B2 R'"],
  ["R U F2 U' L", "R D B2 D' L", "R D B2 D' L'", "R D' F2 D L", "R D' F2 D L'", "R U F2 U' L'", "R U' B2 U L", "R U' B2 U L'"],
  ["R U F2 U2 L", "R D B2 D2 L", "R D B2 D2 L'", "R D F2 U2 R", "R D F2 U2 R'", "R D' B2 U2 R", "R D' B2 U2 R'", "R D' F2 D2 L", "R D' F2 D2 L'", "R U B2 D2 R", "R U B2 D2 R'", "R U F2 U2 L'", "R U' B2 U2 L", "R U' B2 U2 L'", "R U' F2 D2 R", "R U' F2 D2 R'"],
  ["R U L U' L", "R D L D' L", "R D L D' L'", "R D' L' D L", "R D' L' D L'", "R U L U' L'", "R U' L' U L", "R U' L' U L'"],
  ["R U L U2 L", "R D L D2 L", "R D L D2 L'", "R D R F2 R", "R D R F2 R'", "R D' L' D2 L", "R D' L' D2 L'", "R D' R' B2 R", "R D' R' B2 R'", "R U L U2 L'", "R U R B2 R", "R U R B2 R'", "R U' L' U2 L", "R U' L' U2 L'", "R U' R' F2 R", "R U' R' F2 R'"],
  ["R U' R U L", "R D R' D' L", "R D R' D' L'", "R D' R D L", "R D' R D L'", "R U R' U' L", "R U R' U' L'", "R U' R U L'"],
  ["R U2 B2 U L", "R D2 B2 D' L", "R D2 B2 D' L'", "R D2 B2 U' R", "R D2 B2 U' R'", "R D2 F2 D L", "R D2 F2 D L'", "R D2 F2 U R", "R D2 F2 U R'", "R U2 B2 D R", "R U2 B2 D R'", "R U2 B2 U L'", "R U2 F2 D' R", "R U2 F2 D' R'", "R U2 F2 U' L", "R U2 F2 U' L'"],
  ["R U2 F2 U L", "R D2 B2 D L", "R D2 B2 D L'", "R D2 B2 U R", "R D2 B2 U R'", "R D2 F2 D' L", "R D2 F2 D' L'", "R D2 F2 U' R", "R D2 F2 U' R'", "R U2 B2 D' R", "R U2 B2 D' R'", "R U2 B2 U' L", "R U2 B2 U' L'", "R U2 F2 D R", "R U2 F2 D R'", "R U2 F2 U L'"],
  ["R U2 R U L", "R D2 L U R", "R D2 L U R'", "R D2 L' U' R", "R D2 L' U' R'", "R D2 R D L", "R D2 R D L'", "R D2 R' D' L", "R D2 R' D' L'", "R U2 L D R", "R U2 L D R'", "R U2 L' D' R", "R U2 L' D' R'", "R U2 R U L'", "R U2 R' U' L", "R U2 R' U' L'"],
  ["R D L U R", "R D L U R'", "R D' L' U' R", "R D' L' U' R'", "R U L D R", "R U L D R'", "R U' L' D' R", "R U' L' D' R'"],
  ["R D L2 U' L", "R D L2 U' L'", "R D' L2 U L", "R D' L2 U L'", "R U L2 D' L", "R U L2 D' L'", "R U' L2 D L", "R U' L2 D L'"],
  ["R D R2 U' L", "R D R2 U' L'", "R D' R2 U L", "R D' R2 U L'", "R U R2 D' L", "R U R2 D' L'", "R U' R2 D L", "R U' R2 D L'"],
  ["R U L2 U' L", "R D L2 D' L", "R D L2 D' L'", "R D' L2 D L", "R D' L2 D L'", "R U L2 U' L'", "R U' L2 U L", "R U' L2 U L'"],
  ["R U R2 U' L", "R D R2 D' L", "R D R2 D' L'", "R D' R2 D L", "R D' R2 D L'", "R U R2 U' L'", "R U' R2 U L", "R U' R2 U L'"],
  ["R B2 U2 F2 R", "R B2 D2 B2 L", "R B2 D2 B2 L'", "R B2 D2 F2 R", "R B2 D2 F2 R'", "R B2 U2 B2 L", "R B2 U2 B2 L'", "R B2 U2 F2 R'", "R D2 B2 D2 L", "R D2 B2 D2 L'", "R D2 B2 U2 R", "R D2 B2 U2 R'", "R D2 F2 D2 L", "R D2 F2 D2 L'", "R D2 F2 U2 R", "R D2 F2 U2 R'", "R F2 D2 B2 R", "R F2 D2 B2 R'", "R F2 D2 F2 L", "R F2 D2 F2 L'", "R F2 U2 B2 R", "R F2 U2 B2 R'", "R F2 U2 F2 L", "R F2 U2 F2 L'", "R U2 B2 D2 R", "R U2 B2 D2 R'", "R U2 B2 U2 L", "R U2 B2 U2 L'", "R U2 F2 D2 R", "R U2 F2 D2 R'", "R U2 F2 U2 L", "R U2 F2 U2 L'"],
  ["R D L U' R", "R D L U' R'", "R D L' U R", "R D L' U R'", "R D' L U' R", "R D' L U' R'", "R D' L' U R", "R D' L' U R'", "R U L D' R", "R U L D' R'", "R U L' D R", "R U L' D R'", "R U' L D' R", "R U' L D' R'", "R U' L' D R", "R U' L' D R'"],
  ["R D' L U R", "R D L' U' R", "R D L' U' R'", "R D' L U R'", "R U L' D' R", "R U L' D' R'", "R U' L D R", "R U' L D R'"],
  ["R L U D R", "R L U D L", "R L U D L'", "R L U D R'", "R L U' D' L", "R L U' D' L'", "R L U' D' R", "R L U' D' R'", "R L' U D L", "R L' U D L'", "R L' U D R", "R L' U D R'", "R L' U' D' L", "R L' U' D' L'", "R L' U' D' R", "R L' U' D' R'"],
  ["R L U D' R", "R L U D' L", "R L U D' L'", "R L U D' R'", "R L U' D L", "R L U' D L'", "R L U' D R", "R L U' D R'", "R L' U D' L", "R L' U D' L'", "R L' U D' R", "R L' U D' R'", "R L' U' D L", "R L' U' D L'", "R L' U' D R", "R L' U' D R'"]
];
// the table before 2026-12-13 (16 groups): saved on/off lists of that length are read
// through it
const OLD_TRIGGERS = ['R', 'R L', 'R U R', "R U' R", 'R U2 R', 'R U L', "R U' L", 'R U2 L', 'R U2 F2 R',
                      'R U2 D L', 'R L U R L', "R U F2 D' L", "R U L' U' R", "R U' R' U' R", "R F2 U' R", "F D B2 D' F"];
// Expand every trigger over the 48 cube symmetries so the tail of a solution can be
// matched directly, instead of guessing the trigger length.
const VEC = {U:[0,1,0], D:[0,-1,0], R:[1,0,0], L:[-1,0,0], F:[0,0,1], B:[0,0,-1]};
const FACE_FOR = v => Object.keys(VEC).find(k => VEC[k].every((x, i) => x === v[i]));
const SYMS = (() => {
  const out = [], perms = [[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];
  for(const p of perms) for(let m = 0; m < 8; m++){
    const sg = [(m & 1) ? -1 : 1, (m & 2) ? -1 : 1, (m & 4) ? -1 : 1];
    const det = (p[0] === 0 ? (p[1] === 1 ? 1 : -1)
              : p[0] === 1 ? (p[1] === 2 ? 1 : -1) : (p[1] === 0 ? 1 : -1))
              * sg[0] * sg[1] * sg[2];
    const map = {};
    for(const f of Object.keys(VEC)){
      const v = VEC[f], r = [0, 0, 0];
      for(let i = 0; i < 3; i++) r[p[i]] = sg[i] * v[i];
      map[f] = FACE_FOR(r);
    }
    out.push({ map, mirror: det < 0 });
  }
  return out;
})();
// DRM label of each trigger group, computed from the state it reaches
const TRIGGER_DRM = TRIGGERS.map(g => {
  const st = C.applySeq(C.initState(), g[0].split(' '));
  const m = C.drm(st, 0);
  return m.c + 'c' + m.e + 'e';
});
const TRIGGER_LABEL = TRIGGERS.map(g => g[0]);
const TRIGGER_N = TRIGGERS.map(g => g[0].split(' ').length);
// the settings group triggers of the same length and DRM
const TRIGGER_ROWS = (() => { const rows = [], at = {};
  TRIGGERS.forEach((g, i) => { const k = TRIGGER_N[i] + ':' + TRIGGER_DRM[i];
    if(!(k in at)){ at[k] = rows.length; rows.push({ n: TRIGGER_N[i], drm: TRIGGER_DRM[i], idx: [] }); }
    rows[at[k]].idx.push(i); });
  return rows; })();

// Expansion is cached per enabled-set so toggling triggers stays cheap.
const SET_CACHE = {};
// Opposite faces commute, so one trigger has several equally valid spellings (R D U2 L is
// R U2 D L).  The search emits whichever ordering its own move rules produce, so every
// commuted form has to be in the set or the trigger goes unrecognised.
function commutedForms(seq){
  const out = new Set([seq.join(' ')]);
  const queue = [seq];
  while(queue.length){
    const s = queue.pop();
    for(let i = 0; i + 1 < s.length; i++){
      if(OPP[s[i][0]] !== s[i + 1][0]) continue;
      const a = s.slice();
      const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t;
      const k = a.join(' ');
      if(!out.has(k)){ out.add(k); queue.push(a); }
    }
  }
  return [...out];
}
function triggerSet(enabled){
  const key = enabled ? enabled.map(x => x ? 1 : 0).join('') : 'all';
  if(SET_CACHE[key]) return SET_CACHE[key];
  const set = new Set();
  TRIGGERS.forEach((grp, gi) => {
    if(enabled && !enabled[gi]) return;
    for(const t of grp){
    const base = t.split(' ');
    for(const sy of SYMS){
      const mv = base.map(m => {
        let amt = C.MOVE_AMT[m];
        if(sy.mirror && amt !== 2) amt = 4 - amt;
        return C.mkMove(sy.map[m[0]], amt);
      });
      for(const f of commutedForms(mv)) set.add(f);
    }
    }
  });
  SET_CACHE[key] = set;
  return set;
}
const TRIGGER_SET = triggerSet(null);
// the default (2026-12-16): these triggers, and every trigger of DRM 0c4e or 0c2e
const DEF_TRIGGERS = ['R', 'R L', 'R U R', 'R U2 R', 'R U2 L', 'R U L', 'R U2 F2 R'];
const DEF_TRG_DRM = ['0c4e', '0c2e'];
// the default before (2026-12-13 to 12-15): every row (length + DRM) holding one of these
const OLD_DEF_TRIGGERS = ['R', 'R U2 R', 'R U2 L', 'R U R', 'R U L', 'R U2 D L', 'R U2 F2 R', 'R L',
  'R L U R L', "R U F2 D' L", "R U L' U' R", "R U R' U' R", 'R U2 F2 U2 R', "R F2 U' R", 'R U2 D2 L', "F D B2 D' F"];
// every trigger of at most maxN moves, and the ones named (any spelling of them)
function trgPick(maxN, extra){
  const map = triggerGroups(null), x = new Set();
  for(const t of extra || []) for(const i of (map.get(t) || [])) x.add(i);
  return TRIGGERS.map((_, i) => TRIGGER_N[i] <= maxN || x.has(i));
}
function trgDefault(){
  const map = triggerGroups(null), on = new Set();
  for(const t of DEF_TRIGGERS) for(const i of (map.get(t) || [])) on.add(i);
  return TRIGGERS.map((_, i) => on.has(i) || DEF_TRG_DRM.includes(TRIGGER_DRM[i]));
}
function trgDefaultOld(){
  const map = triggerGroups(null), rows = new Set();
  for(const t of OLD_DEF_TRIGGERS) for(const i of (map.get(t) || [])) rows.add(TRIGGER_N[i] + ':' + TRIGGER_DRM[i]);
  return TRIGGERS.map((_, i) => rows.has(TRIGGER_N[i] + ':' + TRIGGER_DRM[i]));
}
// an on/off list saved for the old 16-group table: each old group switches the trigger
// that now holds it (several old groups can fall into one)
function migrateTrg(old){
  if(!Array.isArray(old) || old.length !== OLD_TRIGGERS.length) return old;
  const map = triggerGroups(null), out = TRIGGERS.map(() => false);
  OLD_TRIGGERS.forEach((t, i) => { if(!old[i]) return; const g = map.get(t); if(g) for(const x of g) out[x] = true; });
  return out;
}
const TRIGGER_LEN = [...new Set(TRIGGERS.flat().map(t => t.split(' ').length))]
  .sort((a, b) => b - a);

// The wrong-axis route uses its own, much smaller trigger table.
// EO-free triggers finish a DR straight from an EO-XsYd state, so they may turn all
// three axes.  Table from the user's own 4-move enumeration; each row carries its RZP
// class and the EO label pair the state must show just before the trigger.
const EOFREE = [
  { rzp:"0c2e 2fs 1fd", tw:"0+0", fb:"2s2d", rl:"3s1d", ev:6.48, t:["R U D' F"] },
  { rzp:"3c2e 2fd", tw:"0+3", fb:"1s3d", rl:"0s2d", ev:7.95, t:["R F R"] },
  { rzp:"2c2e 1fd", tw:"1+1", fb:"1s1d", rl:"0s2d", ev:7.96, t:["F R F' R"] },
  { rzp:"8c8e 4fd", tw:"1+7", fb:"1s7d", rl:"3s5d", ev:8.14, t:["F R B L"] },
  { rzp:"2c2e 1fs 1fd", tw:"1+1", fb:"2s2d", rl:"1s1d", ev:8.4, t:["R U R' F", "F R U' R"] },
  { rzp:"2c2e 1fs 2fd", tw:"1+1", fb:"2s2d", rl:"1s3d", ev:8.45, t:["R F U' R", "F U' R F"] },
  { rzp:"8c8e 2fd", tw:"1+7", fb:"0s4d", rl:"4s4d", ev:8.49, t:["F L U R"] },
  { rzp:"3c4e 1fs 1fd", tw:"0+3", fb:"2s2d", rl:"2s2d", ev:8.57, t:["R U F", "R U D2 F"] },
  { rzp:"8c8e 2fd", tw:"1+7", fb:"1s3d", rl:"3s5d", ev:8.61, t:["L F U R", "L U F R"] },
  { rzp:"8c8e 2fd", tw:"1+7", fb:"2s2d", rl:"2s6d", ev:8.9, t:["L U R F"] },
  { rzp:"6c6e 1fd", tw:"0+6", fb:"2s2d", rl:"1s3d", ev:9.07, t:["R U2 F"] },
  { rzp:"7c6e", tw:"2+5", fb:"2s2d", rl:"1s1d", ev:9.12, t:["R U2 R F", "R U' R F", "F R' U R", "F R' U2 R", "R F2 R B"] },
  { rzp:"4c2e 1fd", tw:"2+2", fb:"1s1d", rl:"0s2d", ev:9.22, t:["F R F R"] },
  { rzp:"6c6e 1fd", tw:"3+3", fb:"2s2d", rl:"1s3d", ev:9.54, t:["R F", "R F2 U2 F", "R U2 R2 F", "R U2 D2 F"] },
  { rzp:"8c8e 2fd", tw:"4+4", fb:"2s2d", rl:"2s6d", ev:9.57, t:["R L F", "R L U2 F"] },
  { rzp:"7c8e 2fd", tw:"2+5", fb:"1s3d", rl:"3s5d", ev:9.59, t:["R F L", "R F U' L", "R U' F L"] },
  { rzp:"5c4e 2fd", tw:"1+4", fb:"1s3d", rl:"1s3d", ev:9.6, t:["R F U R", "R F U2 R", "R U2 F R", "F R U2 F", "F U R F", "F U2 R F"] },
  { rzp:"6c8e 4fd", tw:"0+6", fb:"2s6d", rl:"2s6d", ev:9.68, t:["R F B L"] },
  { rzp:"7c6e 1fd", tw:"2+5", fb:"2s2d", rl:"1s3d", ev:9.75, t:["R U' F", "R U2 D F"] },
  { rzp:"5c4e 1fs 1fd", tw:"1+4", fb:"2s2d", rl:"2s2d", ev:9.82, t:["R F2 U F", "R U R2 F", "R U L2 F", "R B2 U F"] },
  { rzp:"5c4e 1fd", tw:"1+4", fb:"2s2d", rl:"0s2d", ev:9.82, t:["R F2 R F", "R U2 R' F", "R F' U' R"] },
  { rzp:"5c4e 1fs", tw:"1+4", fb:"1s1d", rl:"3s1d", ev:9.91, t:["R F U F"] },
  { rzp:"7c6e 2fd", tw:"2+5", fb:"0s2d", rl:"3s5d", ev:10.06, t:["R F L' F", "F R F' L"] },
  { rzp:"8c8e", tw:"4+4", fb:"2s2d", rl:"2s2d", ev:10.07, t:["R F2 R2 B"] },
  { rzp:"5c4e 1fd", tw:"1+4", fb:"1s1d", rl:"1s3d", ev:10.1, t:["R F R2 F", "F U' R' F"] },
  { rzp:"5c4e 1fs", tw:"1+4", fb:"2s2d", rl:"2s0d", ev:10.14, t:["R U R F"] },
  { rzp:"6c4e 4fd", tw:"0+6", fb:"0s4d", rl:"2s6d", ev:10.15, t:["F R L F"] },
  { rzp:"4c4e 1fd", tw:"2+2", fb:"2s2d", rl:"0s2d", ev:10.17, t:["R U' R' F"] },
  { rzp:"8c8e 2fd", tw:"4+4", fb:"0s4d", rl:"4s4d", ev:10.18, t:["F R L"] },
  { rzp:"7c8e 2fd", tw:"2+5", fb:"0s4d", rl:"4s4d", ev:10.25, t:["F R U' L"] },
  { rzp:"7c8e 1fd", tw:"2+5", fb:"2s2d", rl:"2s4d", ev:10.27, t:["R F2 L F", "R U2 L F", "R F' U L"] },
  { rzp:"6c8e 4fd", tw:"3+3", fb:"1s7d", rl:"3s5d", ev:10.28, t:["F R B' L"] },
  { rzp:"5c6e 2fd", tw:"1+4", fb:"0s2d", rl:"3s5d", ev:10.32, t:["R F L F", "F R F L"] },
  { rzp:"5c6e 1fd", tw:"1+4", fb:"2s2d", rl:"1s3d", ev:10.34, t:["R F2 U' F", "R U' R2 F", "R F2 U B", "L U R2 F"] },
  { rzp:"7c8e 1fd", tw:"2+5", fb:"1s3d", rl:"3s3d", ev:10.35, t:["F R F2 L", "R U F' L"] },
  { rzp:"7c4e 2fd", tw:"2+5", fb:"1s3d", rl:"1s3d", ev:10.39, t:["R F B2 R"] },
  { rzp:"4c4e 1fd", tw:"2+2", fb:"1s1d", rl:"1s3d", ev:10.41, t:["R F' U' F"] },
  { rzp:"6c4e 2fd", tw:"3+3", fb:"1s3d", rl:"1s3d", ev:10.45, t:["R F' U R", "R U' F R"] },
  { rzp:"6c8e 4fd", tw:"3+3", fb:"2s6d", rl:"2s6d", ev:10.56, t:["R F B' L"] },
  { rzp:"3c6e 2fd", tw:"0+3", fb:"1s3d", rl:"2s4d", ev:10.57, t:["R F B2 L"] },
  { rzp:"6c6e 1fs 2fd", tw:"3+3", fb:"2s2d", rl:"3s5d", ev:10.62, t:["R L U F", "R U L' F", "R L U' F"] },
  { rzp:"4c4e 3fd", tw:"2+2", fb:"1s3d", rl:"1s5d", ev:10.62, t:["R L F R", "R L F' R"] },
];

// every written form of a row's triggers (all orientations and mirrors, and the orders
// of commuting moves) -> the row; EOFREE_ROWS_OF keeps every row a form belongs to
const EOFREE_ROWS_OF = new Map();
// a trigger with the quarter turns of its first and its last block (one turn, or two on
// opposite faces, R L') either way: R' F is R F with an R2 in front of it, and a turn of the
// last block the other way only changes the end by a half turn.  The trigger as given is first.
function dirForms(mv){
  const e = mv.length - 1, ax = m => C.FACE_AXIS[m[0]], at = [];
  let a = 0, b = e;
  while(a < e && ax(mv[a + 1]) === ax(mv[0])) a++;
  while(b > 0 && ax(mv[b - 1]) === ax(mv[e])) b--;
  mv.forEach((m, j) => { if((j <= a || j >= b) && C.MOVE_AMT[m] !== 2) at.push(j); });
  const out = [];
  for(let k = 0; k < 1 << at.length; k++)
    out.push(mv.map((m, j) => { const i = at.indexOf(j); return i >= 0 && k >> i & 1 ? C.mkMove(m[0], 4 - C.MOVE_AMT[m]) : m; }));
  return out;
}
// form -> (row -> the triggers of that row it is a form of: R F U' L and R U' F L differ only
// in their first and last directions), for the switches and the recon's trigger name
const EOFREE_T_OF = new Map();
const EOFREE_SET = (() => {
  const set = new Map();
  // first the triggers as written, then with their first / last turn the other way, so a
  // spelling is named after the trigger written that way
  for(const other of [false, true]) EOFREE.forEach((row, i) => { for(const t of row.t){
    const base = t.split(' ');
    for(const sy of SYMS){
      const mv = base.map(m => {
        let amt = C.MOVE_AMT[m];
        if(sy.mirror && amt !== 2) amt = 4 - amt;
        return C.mkMove(sy.map[m[0]], amt);
      });
      for(const f of (other ? dirForms(mv).slice(1) : [mv]).flatMap(commutedForms)){
        set.set(f, row);
        if(!EOFREE_ROWS_OF.has(f)) EOFREE_ROWS_OF.set(f, new Set());
        EOFREE_ROWS_OF.get(f).add(i);
        // which of the row's triggers (as the table writes it) this form is
        if(!EOFREE_T_OF.has(f)) EOFREE_T_OF.set(f, new Map());
        const ts = EOFREE_T_OF.get(f); if(!ts.has(i)) ts.set(i, []);
        if(!ts.get(i).includes(t)) ts.get(i).push(t);
      }
    }
  } });
  return set;
})();
// label pair -> row indices, so a lookup does not rescan the table
const EOFREE_BY_PAIR = (() => {
  const m = new Map();
  EOFREE.forEach((r, i) => {
    for(const k of [r.fb + '|' + r.rl, r.rl + '|' + r.fb]){
      if(!m.has(k)) m.set(k, []);
      if(!m.get(k).includes(i)) m.get(k).push(i);
    }
  });
  return m;
})();
// Several rows share one EO label pair, so the DR class the cube shows at the RZP
// ('3c2e', read with C.drm) picks the row; without a class the first enabled row is used.
// only: the rows whose triggers the solution really ends with (null: any row)
function eofreeRow(a1, a2, enabled, cls, only = null){
  const hits = EOFREE_BY_PAIR.get(a1 + '|' + a2);
  if(!hits) return -1;
  for(const i of hits)
    if((!enabled || enabled[i]) && (!only || only.has(i)) && (!cls || (/fs/.test(cls) ? efFull(EOFREE[i].rzp) === cls
                                                             : EOFREE[i].rzp.split(' ')[0] === cls))) return i;
  return -1;
}
const EOFREE_LEN = [...new Set(EOFREE.flatMap(r => r.t.map(t => t.split(' ').length)))]
  .sort((a, b) => b - a);
function eofreeTail(seq, enabled){
  for(const L of EOFREE_LEN){
    if(L > seq.length) continue;
    // a form can belong to several rows: the first one turned on
    const rows = EOFREE_ROWS_OF.get(seq.slice(seq.length - L).join(' '));
    const i = rows ? [...rows].sort((u, v) => u - v).find(i => !enabled || enabled[i]) : undefined;
    if(i !== undefined) return { len: L, row: EOFREE[i] };
  }
  return null;
}
// the fs / fd counts of an EO-free RZP class: flipped slice edges in the slice, flipped
// DR-layer edges in the DR layers (an edge in its own kind of layer is flipped or not on
// either axis off d, so either one is read)
function efFsFd(st, d){
  const x = (d + 1) % 3;
  let a = 0, b = 0;
  for(let p = 0; p < 12; p++){
    if(!st.eo[x][p]) continue;
    const sp = C.IN_SLICE[d][st.ep[p]], so = C.IN_SLICE[d][p];
    if(sp && so) a++; else if(!sp && !so) b++;
  }
  return a + 'fs ' + b + 'fd';
}
// EO-XsYd read on axis x, for a DR on axis d
function eomLabel(st, x, d){
  let xs = 0, yd = 0;
  for(let p = 0; p < 12; p++){
    if(!st.eo[x][p]) continue;
    if(C.IN_SLICE[d][st.ep[p]]) xs++; else yd++;
  }
  return xs + 's' + yd + 'd';
}

const WA_TRIGGERS = [['R'], ['R U L'], ["R U' L"], ['R U R'], ["R U R'"]];
const WA_SET = (() => {
  const set = new Set();
  for(const grp of WA_TRIGGERS) for(const t of grp){
    const base = t.split(' ');
    for(const sy of SYMS){
      const mv = base.map(m => {
        let amt = C.MOVE_AMT[m];
        if(sy.mirror && amt !== 2) amt = 4 - amt;
        return C.mkMove(sy.map[m[0]], amt);
      });
      for(const f of dirForms(mv).flatMap(commutedForms)) set.add(f);   // (first and last turn either way)
    }
  }
  return set;
})();
// length of a trigger sitting at the very end of `seq`, for a given expanded set
function tailLen(seq, set, lens){
  for(const L of lens){
    if(L > seq.length) continue;
    if(set.has(seq.slice(seq.length - L).join(' '))) return L;
  }
  return 0;
}
const WA_LEN = [...new Set(WA_TRIGGERS.flat().map(t => t.split(' ').length))]
  .sort((a, b) => b - a);
// length of the trigger sitting at the very end of `seq`, or 0 when there is none
function triggerTail(seq, set){
  const S2 = set || TRIGGER_SET;
  for(const L of TRIGGER_LEN){
    if(L > seq.length) continue;
    if(S2.has(seq.slice(seq.length - L).join(' '))) return L;
  }
  return 0;
}

// index (1-based count of moves) of the last quarter turn on `axis`
function lastQT(seq, axis, upto){
  for(let i = (upto === undefined ? seq.length : upto) - 1; i >= 0; i--)
    if(axOf(seq[i]) === axis && isQT(seq[i])) return i + 1;
  return -1;
}

// Stage positions for a solution written as (normal, inverse).  Each stage is found on
// both sides independently and the two cut points are added: an EO is complete once the
// last quarter turn on that axis has been played, counting both sides, and the RZP the
// same way once the trigger has been cut off the end of the side that carries it.
// A half turn on the stage's own axis sitting right before the stage's last quarter turn
// does not belong to the stage, so it is not counted - but it cannot just be left inside
// the printed segment either, or the moves shown would not actually finish the stage.
// The two are on the same axis and therefore commute, so the fix is to swap them: the
// quarter turn moves ahead of the half turns, which then open the next stage.  The
// permutation is untouched, so it is the same solution written in the order that reads
// correctly - D' R2 L becomes D' L R2, an EO of D' L with R2 left over.
function rotateStage(seq, ax, upto){
  const q = lastQT(seq, ax, upto);
  if(q <= 1) return seq;
  let p = q;
  while(p >= 2 && C.MOVE_AMT[seq[p - 2]] === 2 && C.FACE_AXIS[seq[p - 2][0]] === ax) p--;
  if(p === q) return seq;
  return seq.slice(0, p - 1)
            .concat([seq[q - 1]], seq.slice(p - 1, q - 1), seq.slice(q));
}
// spelling -> trigger groups it belongs to, for the enabled set (cached like triggerSet)
const GROUP_CACHE = {};
const GROUP_OF = new WeakMap();                // the same by the settings' own array
function triggerGroups(enabled){
  let m = enabled && GROUP_OF.get(enabled);
  if(!m){ m = triggerGroupsOf(enabled); if(enabled) GROUP_OF.set(enabled, m); }
  return m;
}
function triggerGroupsOf(enabled){
  const key = enabled ? enabled.map(x => x ? 1 : 0).join('') : 'all';
  if(GROUP_CACHE[key]) return GROUP_CACHE[key];
  const map = new Map();
  TRIGGERS.forEach((grp, gi) => {
    if(enabled && !enabled[gi]) return;
    for(const t of grp){
      const base = t.split(' ');
      for(const sy of SYMS){
        const mv = base.map(m => {
          let amt = C.MOVE_AMT[m];
          if(sy.mirror && amt !== 2) amt = 4 - amt;
          return C.mkMove(sy.map[m[0]], amt);
        });
        for(const f of commutedForms(mv)){
          const g = map.get(f);
          if(!g) map.set(f, [gi]); else if(!g.includes(gi)) g.push(gi);
        }
      }
    }
  });
  GROUP_CACHE[key] = map;
  return map;
}
const WA_SPELL_LEN = (() => {
  const m = new Map();
  for(const f of WA_SET) m.set(f, f.split(' ').length);
  return m;
})();
// the three wrong-axis triggers the settings switch (FB-axis DR): R (DR-4c4e 0fs),
// R U L (DR-3c2e 1fs, with R U' L) and R U R (DR-7c8e 1fs, with R U R')
const WA_GROUPS = [{ t:'R', rzp:'DR-4c4e 0fs' }, { t:'R U L', rzp:'DR-3c2e 1fs' }, { t:'R U R', rzp:'DR-7c8e 1fs' }];
// an EO-free RZP class with both counts, zeros included ("3c2e 2fd" -> "3c2e 0fs 2fd");
// the recon leaves the zeros out unless asked
const efFull = r => { const m = /^(\S+)(?: (\d+)fs)?(?: (\d+)fd)?$/.exec(r);
  return m ? m[1] + ' ' + (m[2] || 0) + 'fs ' + (m[3] || 0) + 'fd' : r; };
// the wrong-axis RZP class each trigger group sets up to: [corners, edges, fs] as W.waRZP
// counts them (R: 4c4e 0fs, R U L: 3c2e 1fs, R U R: 7c8e 1fs)
const WA_RZP_CLS = [[4, 4, 0], [3, 2, 1], [7, 8, 1]];
const WA_GROUP_OF = (() => {
  const of = [0, 1, 1, 2, 2], m = new Map();
  WA_TRIGGERS.forEach((grp, gi) => { for(const t of grp){
    const base = t.split(' ');
    for(const sy of SYMS){
      const mv = base.map(x => { let amt = C.MOVE_AMT[x]; if(sy.mirror && amt !== 2) amt = 4 - amt;
                                 return C.mkMove(sy.map[x[0]], amt); });
      for(const f of dirForms(mv).flatMap(commutedForms)) m.set(f, of[gi]);
    } } });
  return m;
})();

// Stage positions for a solution written as (normal, inverse).
//
// The trigger can sit at the end of either side, and the shortest triggers (R) match any
// final quarter turn, so the side cannot be decided from the letters alone.  When the
// scramble state X0 is known, every (side, length) that spells an enabled trigger is
// tried and only the ones the cube agrees with are kept:
//   - the state right before the trigger shows that trigger's own DR class, and
//   - the RZP boundary already shows that same class, so the moves between the RZP and
//     the trigger really are the "wait" moves of the DR (U, D and half turns).
// The RZP boundary is the last quarter turn off the DR axis before the trigger: from
// there on only DR moves are played until the trigger.
// The wrong-axis route is read the same way with its own trigger table: the trigger is
// cut first, so a quarter turn on the DR axis inside the trigger (the U of R U L) no
// longer counts as part of the wrong-axis EO, and the EO boundary is accepted only when
// the cube really shows a wrong-axis EO there.
// Without X0 (unit tests) the old letter-only reading is kept.
// What the move letters alone settle, once the end state is a genuine DR on axis a (the
// search guarantees it; Z below is that state, in the DR group as a permutation):
//  - the DR class in front of a trigger T is that of T alone: the state is Z.inv(T) when T
//    ends the normal side and T.Z when it ends the inverse side, and a DR-group factor on
//    either end changes no corner orientation and no slice membership on axis a;
//  - so is the class at the RZP boundary, as only DR moves come between it and T;
//  - the EO on an axis x at its boundary (the last x quarter turn in front of T) is solved
//    exactly when T, put on the solved cube the same way, leaves it solved.
// These are read from small caches instead of composing the scramble each time.
const TRIG_CLS = new Map(), TRIG_EO = new Map();
// ---- ARM + pairs: whether an RZP is worth switching (NISS) ----------------------------
// For DR axis d and EO axis x, with t the third axis (definitions as in the "ARM/Pairs
// average optimals" sheet; the counts over every corner orientation and E-slice placement
// match the sheet exactly):
//   ARM c: corners whose d-coloured sticker is on a t face; ARM e: d-slice edges sitting
//   in the t slice (for UD DR with EO on FB: E edges in the M slice).
//   pairs: a d-slice edge in a d layer next to a misoriented corner whose d-coloured
//   sticker is on the corner's other side face (the face it does not share with the edge).
const EDGE_NAMES = ['UF','UB','UL','UR','DF','DB','DL','DR','FL','FR','BL','BR'];
const CORNER_NAMES = ['UFR','UFL','UBL','UBR','DFR','DFL','DBL','DBR'];
const LET_AX = { U:0, D:0, R:1, L:1, F:2, B:2 };
const EDGE_ADJ = EDGE_NAMES.map(e => CORNER_NAMES.map((c, k) => [...e].every(ch => c.includes(ch)) ? k : -1).filter(k => k >= 0));
function armPairs(s, d, x){
  const t = 3 - d - x, a = C.arm(s, d, t);
  let p = 0;
  for(let q = 0; q < 12; q++){
    const ax = [...EDGE_NAMES[q]].map(ch => LET_AX[ch]);
    if(!ax.includes(d) || !C.IN_SLICE[d][s.ep[q]]) continue;       // a d-slice edge in a d layer
    const side = ax.find(v => v !== d);
    for(const k of EDGE_ADJ[q]){
      const j = (C.IDX[d][s.cp[k]] + s.co[k]) % 3, f = C.SLOT_AXES[k][j];
      if(f !== d && f !== side) p++;
    }
  }
  return { c: a.c, e: a.e, p };
}
// Switch rules by DR class (blog.uesyuu.com, "ARM+Pairs"): at least `all` pairs always
// switch; with fewer pairs, only the listed ARM (c then e) switch; otherwise never.
const ARM_RULES = {
  '4c4e': { all: 3, by: { 2: ['10','11','20','21','31','32','42'], 1: ['21'], 0: ['42'] } },
  '4c2e': { all: 2, by: { 1: ['10','11','21','31','41'] } },
  '7c8e': { all: 5, by: { 4: ['21','31','43'] } },
};
// Sub-7 rate (per mille) of the DR from a state, by DR class, ARM (c, e) and pairs: the
// share of the (corner orientation, E-slice placement) states of that kind whose optimal DR
// is 6 moves or fewer.  Computed over all 2187 x 495 such states; summed over the classes
// it matches the "Sub-7" tab of the ARM/Pairs sheet (to 0.02 points in 152 of 173 cells,
// within 1.5 points everywhere).  Each entry is "c e pairs : per mille".
const SUB7_SRC = {
  '0c8e': '020:0 030:0 040:0 010:0 000:1000',
  '0c6e': '020:0 010:0 030:0 000:0',
  '0c4e': '020:222 010:500 000:667',
  '0c2e': '010:1000 000:1000',
  '2c8e': '121:0 131:0 120:0 141:0 130:0 111:0 110:0 122:0 112:0 132:0 101:0 021:0 031:0 030:0 040:0 020:0 011:0 022:0 012:0 002:0 221:0 231:0 220:0 232:0 222:0 242:0 211:0 210:0 200:0 230:0 212:0 032:0 010:0',
  '2c6e': '121:0 111:0 110:0 131:0 120:0 130:0 100:0 122:0 112:56 101:0 021:0 020:0 011:0 030:0 010:0 001:0 012:0 002:0 221:0 211:0 210:0 231:0 220:0 232:0 222:0 200:0 212:0 230:0 022:0 000:0',
  '2c4e': '121:56 111:130 110:12 100:0 120:0 112:500 101:111 020:0 011:28 010:0 001:250 000:83 002:389 221:56 211:56 210:102 200:0 220:0 222:111 212:0 012:0',
  '2c2e': '111:583 110:167 100:139 101:750 010:0 001:750 000:389 211:417 210:167 200:31 212:0 002:500',
  '2c0e': '100:1000 000:500 200:500',
  '3c8e': '222:0 232:0 231:0 221:0 233:0 223:0 242:0 212:83 211:21 220:0 210:0 201:0 122:0 131:0 132:0 121:0 141:0 130:0 112:0 111:0 120:0 123:0 113:0 102:0 322:0 332:0 321:0 333:0 343:0 311:0 310:0 300:0 022:0 031:0 040:0 021:0 012:0 030:0 013:0 003:0',
  '3c6e': '222:0 221:6 212:278 211:108 231:0 220:0 232:0 223:0 210:35 201:0 200:0 121:21 122:153 112:60 111:13 131:0 120:0 130:0 110:0 101:0 113:125 102:0 322:188 311:28 332:0 321:21 310:0 333:0 300:0 021:28 012:229 030:0 020:0 011:21 002:83 003:500',
  '3c4e': '221:14 212:403 211:191 210:79 201:46 220:0 222:222 200:19 121:37 111:83 110:5 112:306 101:76 120:19 100:28 102:333 322:111 311:83 300:0 321:222 310:0 020:0 011:139 002:667 010:0 001:278',
  '3c2e': '211:896 210:667 201:875 200:347 111:875 110:333 100:458 101:833 311:1000 300:563 310:1000 010:438 001:1000 000:1000',
  '3c0e': '200:0 100:0 300:0 000:0',
  '4c8e': '123:0 132:0 122:0 141:0 131:0 112:0 113:0 121:0 130:0 114:111 103:0 323:19 333:0 322:0 321:0 343:0 332:0 331:0 320:0 312:0 311:0 310:0 324:0 313:0 334:0 301:0 133:0 120:0 124:111 111:0 023:0 031:0 032:0 040:0 021:0 022:0 013:0 030:0 014:111 012:0 004:222 223:0 232:0 233:0 221:0 242:0 230:0 231:0 222:0 213:0 211:0 220:0 224:0 214:0 212:0 202:0 234:0 210:0 024:0 020:0 423:0 433:0 422:12 421:0 434:0 444:0 432:0 412:0 411:0 410:0 400:0 424:0 420:0',
  '4c6e': '122:36 112:67 113:172 131:0 121:2 130:0 111:16 102:42 120:0 103:139 323:219 312:33 311:0 333:153 322:63 321:16 310:0 332:52 331:0 320:0 300:0 324:750 313:153 301:0 123:139 110:0 114:667 101:0 021:0 022:56 013:0 030:0 020:0 011:0 012:19 003:611 004:722 002:500 222:22 223:121 213:198 211:28 232:17 220:0 221:3 230:0 212:83 210:8 201:0 214:423 202:17 231:0 224:346 200:0 014:167 010:0 423:10 412:56 411:0 433:306 422:23 421:0 410:0 434:667 432:0 400:0 424:0 420:0',
  '4c4e': '121:46 111:120 112:401 102:350 120:19 110:19 101:139 323:861 312:425 311:107 300:23 322:367 321:144 310:15 320:83 313:944 301:46 113:861 100:83 103:889 020:3 011:42 012:241 003:694 010:9 001:222 002:451 222:269 212:652 210:110 213:750 211:312 201:61 220:35 200:53 202:325 221:50 004:1000 000:667 423:583 412:222 411:74 400:3 422:377 421:0 410:0 424:944 420:833 214:1000',
  '4c2e': '110:28 111:292 101:438 100:69 312:625 311:323 300:14 310:97 301:146 102:667 010:28 001:611 002:722 000:500 212:500 210:46 200:46 201:275 211:325 202:556 412:500 411:250 400:0 410:0',
  '4c0e': '100:167 300:0 000:222 200:51 400:0',
  '5c8e': '224:40 233:0 223:10 242:0 232:0 222:3 213:46 212:17 231:0 221:0 214:95 203:0 234:0 225:0 211:0 220:0 424:56 433:20 434:35 423:19 422:0 435:222 444:0 432:0 413:0 412:0 421:0 411:0 401:0 410:0 124:37 132:0 133:0 123:0 141:0 131:0 122:0 114:123 113:40 121:0 130:0 115:0 112:0 104:167 324:71 333:26 334:16 322:3 323:3 343:0 331:0 332:17 321:0 312:0 313:17 311:0 320:0 325:0 314:0 302:0 523:0 534:0 522:0 545:0 533:0 512:0 511:0 500:0 335:0 310:0 230:0 215:1000 023:0 032:0 031:0 040:0 022:0 014:0 013:0 005:0',
  '5c6e': '223:58 213:248 232:0 222:12 212:132 231:0 221:4 202:52 211:52 220:0 203:250 214:476 224:167 210:0 201:111 423:61 424:403 413:56 412:28 433:150 422:52 421:9 411:0 434:194 432:56 401:14 410:0 400:0 122:28 123:83 114:444 113:150 131:14 121:0 130:0 112:83 111:28 103:142 120:0 104:444 102:56 323:103 324:369 312:20 313:78 333:226 321:7 322:38 311:7 331:56 332:57 320:14 301:0 310:0 314:222 302:0 523:0 512:0 511:0 534:333 522:0 533:0 500:0 300:0 230:0 022:0 021:0 013:42 030:0 012:42 004:750 003:250',
  '5c4e': '222:35 212:211 202:111 221:10 211:126 220:0 201:50 210:42 213:365 203:352 200:37 423:204 412:73 411:30 413:259 401:37 422:65 421:46 410:6 400:9 121:42 112:99 111:39 113:315 103:296 120:14 110:6 101:28 102:116 323:204 311:24 312:92 313:222 301:4 321:29 322:79 310:0 320:37 300:0 302:42 523:111 512:0 511:0 500:0 522:56 020:0 012:0 011:28 003:444 002:222',
  '5c2e': '211:48 201:21 210:33 200:16 202:56 412:0 411:0 400:0 401:0 410:0 111:0 110:14 101:33 102:111 100:0 311:31 312:0 300:0 301:12 310:0 512:500 511:167 500:0 302:500 212:500 010:0 002:500 001:83',
  '5c0e': '200:0 400:0 100:0 300:0 500:0 000:0',
  '6c8e': '324:93 333:13 323:33 334:35 343:0 313:13 332:0 322:0 312:0 314:35 303:0 224:18 232:0 234:50 223:11 242:0 231:0 233:16 222:0 213:148 221:0 212:0 220:0 226:0 215:184 225:87 214:120 204:51 024:56 032:0 040:0 022:0 014:0 030:0 016:0 006:0 230:0 216:0 424:51 434:19 422:15 444:0 432:0 420:0 412:0 410:0 426:0 414:75 436:0 402:0 433:8 423:71 435:79 413:25 421:0 411:0 425:152 624:56 635:83 623:0 646:0 634:0 622:0 612:0 611:0 600:0 335:77 321:0 325:0 311:0 124:37 133:0 125:333 132:0 141:0 122:0 114:222 131:0 123:33 115:0 130:0 116:0 121:0 113:0 105:0 331:0 315:154 524:37 535:48 523:33 534:0 522:0 545:0 533:0 521:0 512:0 511:0 510:0 525:333 513:0 536:333 501:0 320:0 326:0 636:0 610:0 023:0 031:0 015:83',
  '6c6e': '323:75 313:102 332:21 322:47 312:32 333:32 302:10 321:20 311:23 303:16 222:0 224:38 213:182 232:11 221:6 223:21 212:106 231:0 220:0 211:89 202:14 210:0 215:295 204:167 214:212 022:0 014:0 030:0 020:0 012:0 004:389 006:500 230:0 203:83 424:186 412:3 434:56 422:23 410:0 432:0 420:0 400:0 426:1000 414:67 402:11 423:101 413:30 433:60 421:25 411:2 401:0 624:21 612:0 635:417 623:10 611:0 634:56 622:0 600:0 324:113 310:0 314:119 301:0 122:60 114:125 131:0 123:139 115:583 130:0 120:0 112:16 104:208 121:39 113:108 105:750 111:56 103:56 331:0 320:0 524:10 512:63 535:500 523:42 511:28 534:229 522:10 510:0 533:0 521:56 500:0 525:250 513:148 501:0 315:438 325:313 425:205 216:500 636:1000 610:0 021:0 013:0 005:667',
  '6c4e': '322:6 312:33 302:6 321:12 311:7 301:0 310:0 222:15 211:8 213:202 202:11 221:0 210:4 212:63 220:0 200:0 204:139 020:0 012:19 004:361 010:0 002:83 201:21 214:208 203:167 424:139 412:12 400:0 422:40 410:0 420:0 414:125 402:15 423:111 411:4 413:61 401:0 421:35 624:222 612:19 600:0 623:111 611:0 622:0 313:118 300:0 303:37 120:0 112:47 104:444 121:0 113:204 110:0 102:33 111:26 103:100 101:0 323:37 320:0 524:167 512:21 500:0 523:44 511:13 522:22 510:0 521:0 513:130 501:0 314:333 610:0 011:0 003:306',
  '6c2e': '311:10 301:0 310:0 300:0 211:0 200:0 202:0 210:0 010:0 002:0 000:0 212:0 201:0 412:14 400:0 410:0 402:0 411:6 401:0 612:0 600:0 611:0 302:0 110:0 102:0 111:0 100:0 101:0 312:0 512:0 500:0 511:0 510:0 501:0 610:0 001:0',
  '6c0e': '300:0 200:0 000:0 400:0 600:0 100:0 500:0',
  '7c8e': '224:0 233:0 234:0 225:222 232:0 223:0 242:0 222:0 213:278 214:690 231:0 221:0 215:967 216:1000 226:1000 205:0 424:120 434:253 435:800 423:63 433:0 422:61 444:0 432:0 413:0 412:0 421:0 411:0 425:394 426:875 415:769 414:215 436:1000 403:0 624:200 635:500 623:0 646:0 634:167 622:0 612:0 611:0 625:667 613:0 636:1000 601:0 324:127 334:231 333:53 323:63 343:0 313:62 332:57 322:45 312:0 325:470 315:657 335:846 314:253 304:0 326:1000 331:0 321:0 316:1000 524:0 535:533 536:833 525:259 533:0 534:0 522:0 523:0 545:0 512:0 513:0 521:0 511:0 514:0 526:1000 502:0 124:222 132:0 133:0 123:44 141:0 131:0 115:708 114:222 122:0 125:667 116:1000 106:1000',
  '7c6e': '222:0 223:10 213:125 214:375 232:0 224:56 231:0 221:0 211:0 212:28 203:0 220:0 215:375 205:250 204:83 423:5 424:99 413:12 412:5 434:83 422:0 433:58 421:0 411:6 432:0 401:0 410:0 425:281 414:83 415:125 403:0 402:0 624:95 612:0 635:208 623:0 611:0 634:250 622:0 600:0 625:167 613:0 601:0 323:35 313:42 333:0 332:0 322:15 312:27 302:0 321:45 311:0 324:147 314:138 304:56 303:17 325:188 315:219 331:0 320:0 523:0 524:35 512:0 513:10 535:0 525:125 533:0 521:0 522:0 511:0 534:83 501:0 510:0 514:111 502:0 122:0 123:0 114:119 113:83 131:0 121:0 130:0 112:0 104:333 115:333 105:292',
  '7c4e': '221:0 211:17 212:135 213:241 203:22 222:0 220:0 210:0 201:0 202:0 204:0 423:74 412:9 411:0 413:29 401:0 422:23 421:0 410:0 400:0 414:0 402:11 403:56 624:56 612:14 600:0 623:97 611:0 622:56 613:0 601:0 322:17 312:13 302:9 321:0 311:0 301:0 310:0 313:19 303:83 323:83 314:0 320:0 523:0 511:0 512:0 513:93 501:0 524:0 521:0 522:0 510:0 500:0 502:0 121:0 112:21 111:0 113:0 103:153 120:0 102:56 104:167',
  '7c2e': '210:21 211:63 201:0 202:0 200:0 412:0 411:0 400:0 401:0 410:0 402:0 612:0 600:0 611:0 601:0 311:0 301:0 310:0 300:0 302:0 312:0 511:0 512:0 500:0 501:0 510:0 111:0 110:0 101:0 102:0',
  '7c0e': '200:0 400:0 600:0 300:0 500:0 100:0',
  '8c8e': '324:0 334:0 333:0 323:0 343:0 314:167 313:0 325:0 315:556 335:0 305:0 524:111 534:0 535:444 523:111 545:0 533:0 525:0 514:167 513:222 515:0 503:0 224:0 233:0 234:0 225:0 232:0 223:0 242:0 215:357 214:0 222:0 216:167 226:250 206:0 424:252 434:208 435:550 423:42 433:0 422:325 444:0 432:0 425:83 413:0 414:0 412:0 426:400 415:300 436:750 416:750 404:0 217:0 231:0 624:83 636:167 634:200 622:0 646:0 625:50 613:0 637:0 635:643 623:150 611:0 626:0 614:0 602:0 612:0 024:278 032:0 040:0 016:500 008:1000 420:0 428:1000 824:278 836:0 848:1000 812:0 800:0',
  '8c6e': '323:0 313:0 333:0 332:0 322:0 312:0 303:0 324:0 314:0 304:0 523:0 524:0 513:0 512:0 534:0 522:0 533:0 514:0 502:0 503:0 222:0 223:0 214:67 213:0 232:0 224:0 231:0 221:0 212:0 204:0 215:250 205:0 423:0 424:28 412:0 413:13 434:0 422:0 433:0 421:0 411:0 432:0 414:0 402:0 425:31 415:63 403:0 404:0 216:500 230:0 624:17 612:0 636:0 634:0 622:0 610:0 625:36 613:0 601:0 623:0 611:0 614:0 602:0 635:0 220:0 206:500 022:0 014:0 030:0 006:1000 410:0 420:0 426:500 416:1000 626:0 600:0 824:0 812:0 836:0 800:0',
  '8c4e': '322:0 312:0 302:0 321:0 311:0 313:0 303:0 523:0 512:0 511:0 513:0 501:0 522:0 502:0 221:0 212:0 211:0 213:0 203:0 222:0 220:0 202:0 204:0 423:0 411:0 412:0 413:33 401:0 422:12 421:0 410:0 402:0 414:167 403:0 214:0 424:0 420:0 624:0 612:0 600:0 622:0 610:0 613:0 601:0 611:0 602:0 623:0 210:0 020:0 012:0 004:667 400:0 404:0 614:0 824:222 812:0 800:0',
  '8c2e': '311:0 301:0 310:0 302:0 512:0 511:0 500:0 501:0 211:0 210:0 201:0 202:0 411:0 412:0 400:0 401:0 410:0 402:0 212:0 612:0 600:0 610:0 601:0 611:0 200:0 010:0 002:0 602:0 812:0 800:0',
  '8c0e': '300:0 500:0 200:0 400:0 600:0 000:1000 800:0',
};
const SUB7 = new Map();
for(const [cls, line] of Object.entries(SUB7_SRC))
  for(const it of line.split(' ')){ const [k, v] = it.split(':'); SUB7.set(cls + '|' + k.slice(0, 2) + '|' + k.slice(2), +v / 10); }
function sub7Of(cls, r){ return SUB7.get(cls + '|' + r.c + r.e + '|' + r.p) || 0; }
// mode 'sub7': switch when that rate is at least pct (every class);
// mode 'table': the ARM + pairs table of the three classes below
// mode 'custom': the (class, ARM, pairs) chosen by hand, as keys "4c4e|21|2"
function armSwitchOK(cls, r, mode, pct, set){
  if(mode === 'sub7') return sub7Of(cls, r) >= pct;
  if(mode === 'custom') return !!set && set.has(cls + '|' + r.c + r.e + '|' + r.p);
  const R = ARM_RULES[cls];
  if(!R) return true;                        // no rule for this class: not cut
  if(r.p >= R.all) return true;
  return (R.by[r.p] || []).includes('' + r.c + r.e);
}
function trigClass(T, side, a){
  const k = a + '|' + side + '|' + T.join(' ');
  let v = TRIG_CLS.get(k);
  if(v === undefined){
    const m = C.drm(C.applySeq(C.initState(), side ? T : C.invertSeq(T)), a);
    TRIG_CLS.set(k, v = m.c + 'c' + m.e + 'e');
  }
  return v;
}
function trigKeepsEO(T, side, x){
  const k = x + '|' + side + '|' + T.join(' ');
  let v = TRIG_EO.get(k);
  if(v === undefined) TRIG_EO.set(k, v = C.eoSolved(C.applySeq(C.initState(), side ? T : C.invertSeq(T)), x));
  return v;
}
// The cube at a cut of a solution: the first i normal moves and the first j inverse moves
// done.  Reading a list asks for the same beginnings over and over (rows share them, and
// each row is read in several ways), so the states are kept along two trees of moves, one
// from the scramble and one from solved, with the cuts of both sides next to them.  What it
// gives is shared: never written to.  Dropped when the scramble changes or it grows large.
const CUT = { x: null, key: '', n: 0, a: null, b: null, m: new Map() }, CUT_MAX = 20000;
const MOVE_NO = Object.fromEntries(MOVES.map((m, k) => [m, k]));
function cutReset(){ CUT.x = null; CUT.key = ''; CUT.n = 0; CUT.a = CUT.b = null; CUT.m = new Map(); }
function cutKey(X0, nm, i, im, j){
  if(CUT.x !== X0 || CUT.n > CUT_MAX){
    const k = stateKey(X0);
    if(k !== CUT.key || CUT.n > CUT_MAX){ cutReset(); CUT.key = k;
      CUT.a = { id: 0, st: X0, ch: [] }; CUT.b = { id: 0, st: C.initState(), ch: [], inv: null }; }
    CUT.x = X0;
  }
  const down = (t, seq, n) => { for(let q = 0; q < n && q < seq.length; q++){ const k = MOVE_NO[seq[q]];
    t = t.ch[k] || (t.ch[k] = { id: ++CUT.n, st: C.applyMove(t.st, seq[q]), ch: [], inv: null }); } return t; };
  CUT.p = down(CUT.a, nm, i); CUT.q = down(CUT.b, im, j);
  return CUT.p.id * 1048576 + CUT.q.id;
}
function cutState(X0, nm, i, im, j){
  const k = cutKey(X0, nm, i, im, j), p = CUT.p, q = CUT.q;
  if(q === CUT.b) return p.st;
  let v = CUT.m.get(k);
  if(!v){ v = S.compose(q.inv || (q.inv = S.invert(q.st)), p.st); CUT.n++; CUT.m.set(k, v); }
  return v;
}
function stages(nm, im, drAxis, trg, X0, waTrg){
  const perp = [0, 1, 2].filter(a => a !== drAxis);
  // only a half turn ON THE SAME AXIS can be pushed out of a stage (D' R2 L is a
  // four-move EO D' L plus a stray R2); rotateStage then writes it in that order
  const trim = (seq, pos, ax) => {
    let p = pos;
    while(p >= 2 && C.MOVE_AMT[seq[p - 2]] === 2 && C.FACE_AXIS[seq[p - 2][0]] === ax) p--;
    return p;
  };
  const at = (seq, ax, upto) => {
    const p = Math.max(0, lastQT(seq, ax, upto));
    return p ? trim(seq, p, ax) : 0;
  };
  const has = (ax) => lastQT(nm, ax) > 0 || lastQT(im, ax) > 0;
  const lastOffAxis = (seq, upto) => {
    for(let k = upto - 1; k >= 0; k--)
      if(C.FACE_AXIS[seq[k][0]] !== drAxis && C.MOVE_AMT[seq[k]] !== 2) return k + 1;
    return 0;
  };
  const stAt = X0 ? (i, j) =>
    cutState(X0, nm, i, im, j) : null;
  const cls = (p) => { const m = C.drm(stAt(p[0], p[1]), drAxis); return m.c + 'c' + m.e + 'e'; };

  const eo = {}, eoPos = {}, eoHas = {};
  for(const x of perp){
    eoPos[x] = [at(nm, x), at(im, x)];
    eo[x] = eoPos[x][0] + eoPos[x][1];
    eoHas[x] = has(x);
  }

  // the RZP boundary in front of a trigger cut at 'cut': the last quarter turn off the DR
  // axis before the trigger, so that only DR moves (DR-axis turns and half turns) come
  // between the RZP and the trigger.  The cube has to show the trigger's class there.
  // Without X0 the old letter reading is kept: last quarter turn on the trigger's axis.
  const rzpBefore = (cut, tax, want) => {
    if(!X0){
      const p = [Math.max(0, lastQT(nm, tax, cut[0])), Math.max(0, lastQT(im, tax, cut[1]))];
      return (p[0] + p[1] === 0) ? cut.slice() : p;
    }
    const q = [lastOffAxis(nm, cut[0]), lastOffAxis(im, cut[1])];
    return q;                               // its class is the trigger's (see trigClass)
  };

  // ---- ordinary (EDH) trigger -------------------------------------------------------
  const groups = triggerGroups(trg);
  const cands = [];
  for(const side of [0, 1]){
    const seq = side ? im : nm;
    for(const L of TRIGGER_LEN){
      if(L > seq.length) continue;
      const gs = groups.get(seq.slice(seq.length - L).join(' '));
      if(!gs) continue;
      const cut = side ? [nm.length, im.length - L] : [nm.length - L, im.length];
      const tax = C.FACE_AXIS[seq[seq.length - 1][0]];
      let want = null;
      if(X0){
        want = trigClass(seq.slice(seq.length - L), side, drAxis);
        if(!gs.some(g => TRIGGER_DRM[g] === want)) continue;
      }
      const p = rzpBefore(cut, tax, want);
      if(!p) continue;
      // the EO boundary on each perpendicular axis, read in front of the trigger: an
      // EO-breaking trigger (F D B2 D' F) turns the EO axis itself, so the EO is the
      // last quarter turn on that axis before the trigger, not the last one overall
      const eoAt = {};
      for(const x of perp) eoAt[x] = [at(nm, x, cut[0]), at(im, x, cut[1])];
      cands.push({ side, len: L, cut, rzpPos: p, rzp: p[0] + p[1], rzpAx: tax, cls: want, eoAt });
      if(!X0) break;                        // letters only: longest match on this side
    }
    if(!X0 && cands.length) break;         // letters only: normal side first
  }
  if(X0) cands.sort((u, v) => u.rzp - v.rzp || v.len - u.len);
  let rzp = -1, rzpAx = -1, rzpPos = [0, 0], trigger = 0;
  if(cands.length){
    const c = cands[0];
    rzp = c.rzp; rzpAx = c.rzpAx; rzpPos = c.rzpPos; trigger = c.len;
  } else if(X0){
    rzp = Infinity;                         // no trigger the cube agrees with: no RZP reading
  } else {
    for(const x of perp){
      const p = [at(nm, x), at(im, x)];
      const v = p[0] + p[1];
      if(v > rzp){ rzp = v; rzpAx = x; rzpPos = p; }
    }
  }

  // ---- wrong-axis ---------------------------------------------------------------
  // Candidates: every wrong-axis trigger at the end of either side, plus "no trigger" (only
  // used when the RZP stage is switched off).  d: the DR axis, t: the axis of the trigger's
  // last move, b: the third one.
  // Neither the wrong-axis EO nor its RZP is NISS invariant: each is read on the cube of the
  // side the RZP is played on (r).
  //  - r is the trigger's side (no switch after the RZP): wrong-axis EO on d, the RZP bringing
  //    the d-colour corners onto the b faces;
  //  - r is the other side (the RZP is switched, "Duals" in Wrongaxis DR): the two axes trade
  //    places - wrong-axis EO on b, the RZP bringing the b-colour corners onto the d faces.
  // On r's cube a wrong-axis EO on axis e is kept by quarter turns off e and half turns on
  // side r, and by quarter turns on e and half turns on the other side (premoves); the RZP
  // class by quarter turns on b and half turns on the trigger's side, and by quarter turns on
  // d and half turns on the other.  So each ends, on each side, at the last quarter turn that
  // is not one of those (all checked on the cube, state by state).
  const viewAt = (p, r) => { const v = stAt(p[0], p[1]); return r ? S.invert(v) : v; };
  const lastOffAx = (q, upto, ax) => { for(let k = upto; k > 0; k--)
    if(C.MOVE_AMT[q[k - 1]] !== 2 && C.FACE_AXIS[q[k - 1][0]] !== ax) return k; return 0; };
  // a position with the half turns of the same axis just before its quarter turn left out
  // (they go after it: see rotateStage)
  const cutHalf = p => [p[0] ? trim(nm, p[0], C.FACE_AXIS[nm[p[0] - 1][0]]) : 0,
                        p[1] ? trim(im, p[1], C.FACE_AXIS[im[p[1] - 1][0]]) : 0];
  // the wrong-axis EO on axis e of side r's cube, before the cut
  const waEnd = (cut, r, e) => { const o = [0, 0], q = [nm, im];
    o[r] = Math.max(0, lastQT(q[r], e, cut[r])); o[1 - r] = lastOffAx(q[1 - r], cut[1 - r], e); return o; };
  const waCands = [];
  for(const side of [0, 1]){
    const seq = side ? im : nm;
    for(const L of WA_LEN){
      if(L > seq.length) continue;
      const tail = seq.slice(seq.length - L).join(' ');
      if(WA_SPELL_LEN.get(tail) !== L) continue;
      const grp = WA_GROUP_OF.get(tail);
      if(waTrg && !waTrg[grp]) continue;
      const cut = side ? [nm.length, im.length - L] : [nm.length - L, im.length];
      const tax = C.FACE_AXIS[seq[seq.length - 1][0]];
      if(!X0){                                // letters only (no cube to check against)
        const ep = [at(nm, drAxis, cut[0]), at(im, drAxis, cut[1])], q = rzpBefore(cut, tax, null);
        const wp = [Math.max(q[0], ep[0]), Math.max(q[1], ep[1])];
        waCands.push({ side, len: L, cut, waPos: ep, wa: ep[0] + ep[1], waAx: drAxis, dual: false, grp, tax,
                       wrzpPos: wp, wrzp: wp[0] + wp[1], cls: null });
        break;
      }
      const want = trigClass(seq.slice(seq.length - L), side, drAxis);
      if(want === '0c0e' || tax === drAxis) continue;
      const bax = 3 - drAxis - tax, ex = WA_RZP_CLS[grp], rp = [0, 0];
      rp[side] = lastOffAx(seq, cut[side], bax); rp[1 - side] = lastOffAx(side ? nm : im, cut[1 - side], drAxis);
      for(const dual of [false, true]){
        const r = dual ? 1 - side : side, e = dual ? bax : drAxis, c2 = dual ? drAxis : bax;
        const ep = waEnd(cut, r, e);
        if(!W.isWAEO(viewAt(ep, r), e)) continue;
        const wp = [Math.max(rp[0], ep[0]), Math.max(rp[1], ep[1])];    // never before the wrong-axis EO
        const k = W.waRZP(viewAt(wp, r), e, c2);
        if(!ex || k.c !== ex[0] || k.e !== ex[1] || k.fs !== ex[2]) continue;
        const e2 = cutHalf(ep), w2 = cutHalf(wp), wq = [Math.max(w2[0], e2[0]), Math.max(w2[1], e2[1])];
        waCands.push({ side, len: L, cut, waPos: e2, wa: e2[0] + e2[1], waAx: e, dual, grp, tax,
                       wrzpPos: wq, wrzp: wq[0] + wq[1], cls: want });
      }
    }
    if(!X0 && waCands.length) break;
  }
  waCands.sort((u, v) => (u.wa - v.wa) || (u.wrzp - v.wrzp) || (u.dual - v.dual));
  // no trigger: wrong-axis EO -> DR, read on the cube of the side the DR is played on
  let waNoTrg = null;
  const waFull = [at(nm, drAxis), at(im, drAxis)];
  if(!X0) waNoTrg = { len: 0, cut: [nm.length, im.length], waPos: waFull, wa: waFull[0] + waFull[1], waAx: drAxis };
  else for(const r of [0, 1]){
    const ep = waEnd([nm.length, im.length], r, drAxis);
    if(!W.isWAEO(viewAt(ep, r), drAxis)) continue;
    const e2 = cutHalf(ep);
    if(!waNoTrg || e2[0] + e2[1] < waNoTrg.wa) waNoTrg = { len: 0, cut: [nm.length, im.length], waPos: e2, wa: e2[0] + e2[1], waAx: drAxis, side: r };
  }
  const w0 = waCands[0];
  const waPos = w0 ? w0.waPos : waFull;
  return { eo, eoPos, eoHas,
           wa: waPos[0] + waPos[1], waPos, waHas: has(drAxis),
           waCands, waNoTrg,
           wrzp: w0 ? w0.wrzp : -1, wrzpPos: w0 ? w0.wrzpPos : [0, 0],
           rzp, rzpAx, rzpPos, cands, trigger,
           total: nm.length + im.length };
}

const LIMITS = { eo:4, rzp:5, dr:11, waEo:2, waRzp:3,
                        nissEO:true, rzpBefore:true, rzpBeforeBy:'all', rzpBeforeLen:3, rzpBeforeN:50, rzpDuring:false, triggers:null, armSw:false, armMode:'sub7', armPct:30,
                        pairEO:false, pairEOMax:4, useRZP:true,
                        eoFree:false, efEom:2, efRzp:3, efTrg:null,
                        edh:true, wrongAxis:true };

// RZP limits by DRM: the RZP's class ("DR-4c4e", "3c2e 1fs", "(DR-0c4e)-4c4e" -> its
// trigger's XcYe) picks its own limit from map, else the stage's limit (base)
// NISS EO whose inverse part flips 6 or 8 edges (the normal part leaves 6 or 8 bad edges on
// the EO axis), e.g. F (F R2 B) (6), U F (F U B) (8).  n68: { 6: on, 8: on } (false: both
// off, anything else: both on); blk68 gives the edge counts left out
function blk68(n68){
  if(n68 === false) return [6, 8];
  if(!n68 || typeof n68 !== 'object') return [];
  return [6, 8].filter(k => n68[k] === false);
}
function eoN68OK(X0, nm, ep, x, n68){
  const bl = blk68(n68);
  if(!bl.length || !X0 || !ep[0] || !ep[1]) return true;
  return !bl.includes(C.badEdges(C.applySeq(X0, nm.slice(0, ep[0])), x));
}
function drmKey(cls){ const m = String(cls == null ? '' : cls).match(/\d+c\d+e/g); return m ? m[m.length - 1] : null; }
// a limit of the whole class first (an EO-free class with its fs and fd: '2c2e 0fs 1fd'), else the DRM's
function rzL(map, cls, base){ if(!map) return base; if(cls != null && map[cls] != null) return map[cls];
  const k = drmKey(cls); return k && map[k] != null ? map[k] : base; }
// Neighbours on opposite faces commute, and the search writes them in one fixed order.  With
// the quarter turn first (D2 U -> U D2) every stage ends on its quarter turn and the half
// turn opens the next stage.  Only a trigger's own first move has to stand behind the half
// turn in front of it (R L2 F' R -> L2 R F' R), so where the other order spells a trigger at
// the end of the side that order is read too (other: is it worth reading? - given that end,
// and the move the turn is swapped with).
function sideOrders(seq, other){
  const q = m => C.MOVE_AMT[m] !== 2, s = seq.slice(), at = [];
  for(let p = 0; p + 2 < s.length; p++){
    const a = s[p], b = s[p + 1];
    if(OPP[a[0]] !== b[0] || !(q(a) || q(b))) continue;
    if(!q(a)){ s[p] = b; s[p + 1] = a; }
    at.push(p);
  }
  const out = [s];
  for(const p of at) if(other([s[p], ...s.slice(p + 2)].join(' '), s[p + 1])){
    const t = s.slice(); t[p] = s[p + 1]; t[p + 1] = s[p]; out.push(t); }
  return out;
}
// the best reading (shortest first step, then shortest RZP) over the orders of both sides;
// the row's own order stays where it reads as short, or through another route.  read(nm, im)
// gives a reading or null, by(r) its [first step, RZP, route]
function bestOrder(nm, im, other, read, by){
  let best = null, bk = null;
  const N = sideOrders(nm, other), I = sideOrders(im, other);
  for(const n of N) for(const i of I){
    const r = read(n, i); if(!r) continue;
    const k = by(r);
    if(!best || k[0] < bk[0] || (k[0] === bk[0] && k[1] < bk[1])){ best = r; bk = k; }
  }
  if(best){ const r = read(nm, im), k = r && by(r); if(r && (k[2] !== bk[2] || (k[0] === bk[0] && k[1] === bk[1]))) return r; }
  return best;
}
function route(nm, im, drAxis, lim, X0){
  if(!X0) return routeAs(nm, im, drAxis, lim, X0);
  const l = lim || {}, G = triggerGroups(l.triggers || null);
  const ef = k => { const rows = EOFREE_ROWS_OF.get(k); return !!rows && (!l.efTrg || [...rows].some(i => l.efTrg[i])); };
  return bestOrder(nm, im, k => (l.edh !== false && G.has(k)) || (l.wrongAxis !== false && WA_SPELL_LEN.has(k)) || (!!l.eoFree && ef(k)),
    (n, i) => { const r = routeAs(n, i, drAxis, lim, X0);
                return r && Object.assign(r, { nm: r.nm || n, im: r.im || i }); }, r => [r.eo, r.mid, r.kind]);
}
function routeAs(nm, im, drAxis, lim, X0){
  let L = Object.assign({}, LIMITS, lim || {});
  const perp = [0, 1, 2].filter(a => a !== drAxis);
  const total = nm.length + im.length;
  if(total > L.dr) return null;
  // Move limits are either running totals (the RZP ends by move N of the whole solution)
  // or per step (the RZP itself takes at most N moves, the DR step after it at most M).
  // The RZP and the DR are switched separately (L.stepR, L.stepD; L.step sets both).
  // Per step, L.rzpS / L.waRzpS / L.efRzpS / L.drS hold the step limits and L.dr is only
  // the overall cap (the deepest search, or the HTR subset's own limit).
  const SR = !!(L.stepR || L.step), SD = !!(L.stepD || L.step);
  // wrong-axis and EO-free count their RZP on their own switches (the EDH one by default)
  const SW = L.stepW != null ? !!L.stepW : SR, SF = L.stepF != null ? !!L.stepF : SR;
  const rzpFits = (e2, mt, tot, stp, sw = SR) => sw ? mt - e2 <= stp : mt <= tot;
  // L.drPer: the DR step's own limit (the moves after the RZP) on top of the whole solution's;
  // one number for every route, or { edh, ar, wa, ef } (after the RZP, the AR, the
  // wrong-axis RZP, the EO-free RZP)
  const drFits = (mt, k = 'edh') => { if(SD && total - mt > L.drS) return false;
    const p = L.drPer != null && typeof L.drPer === 'object' ? L.drPer[k] : L.drPer;
    return p == null || total - mt <= p; };
  const st = stages(nm, im, drAxis, L.triggers, X0, L.waTrg);
  // "NISS EO" allows the EO stage to use both sides;  "NISS RZP" allows the RZP stage to.
  // Turning one off means that stage must live entirely on a single side.
  // A stage spans one side only when it adds moves to just one of the two.
  const oneSided = (from, to) =>
    (to[0] - from[0] === 0) || (to[1] - from[1] === 0);
  // "before step": the RZP may open on the side the EO did not finish on.
  // "during step": the RZP may itself switch sides part-way through.
  const rzpOK = (ep, mp) => {
    const dn = mp[0] - ep[0], di = mp[1] - ep[1];
    if(dn && di) return L.rzpDuring;          // uses both sides -> a switch inside the step
    if(!dn && !di) return true;               // zero-move RZP
    // which side did the EO end on?  the one that has any moves at all.  An EO that uses
    // both sides may have finished on either, so the RZP is not a switch either way.
    if(ep[0] && ep[1]) return true;
    const eoSide = ep[0] ? 'n' : ep[1] ? 'i' : null;
    const rzpSide = dn ? 'n' : 'i';
    if(eoSide && eoSide !== rzpSide) return beforeOn(L, ep[0] + ep[1], eoCnt);
    return true;
  };
  // the scramble's EOs within the EO limits, for 'before step by EO count'
  const eoCnt = () => X0 ? eoCount(X0, { kind: 'eo', max: L.eo, niss: L.nissEO, pair: L.pairEO ? L.pairEOMax : 0, n68: L.niss68 }) : 0;
  // An EO that finishes on the two opposite faces of its own axis (F B, R L, U D) can be
  // given its own budget; when that option is off it just uses the ordinary EO limit.
  const pairEnd = (seq, ax) => {
    if(seq.length < 2) return false;
    const p = seq[seq.length - 2], q = seq[seq.length - 1];
    return C.FACE_AXIS[p[0]] === ax && C.FACE_AXIS[q[0]] === ax
        && OPP[p[0]] === q[0] && C.MOVE_AMT[p] !== 2 && C.MOVE_AMT[q] !== 2;
  };
  // (an EO using both sides may have ended on either: it is of that kind when one side does)
  const eoBudget = (x, ep) => !L.pairEO ? L.eo
    : pairEnd(nm.slice(0, ep[0]), x) || pairEnd(im.slice(0, ep[1]), x) ? L.pairEOMax : L.eo;
  let eoAx = null, eoAt = Infinity;
  // tie-break runs FB -> RL -> UD, so the later axis index wins an equal move count
  for(const x of [...perp].reverse())
    if(st.eoHas[x] && st.eo[x] < eoAt){ eoAt = st.eo[x]; eoAx = x; }
  // the RZP never starts before the EO ended on the same side, so clamp first and judge
  // the limit on the clamped total - otherwise the printed count can exceed the setting
  const midPos = p => [Math.max(p[0], st.rzpPos[0]), Math.max(p[1], st.rzpPos[1])];
  const midTotal = p => { const m = midPos(p); return m[0] + m[1]; };
  // every limit counts from the scramble, so the RZP bound is the cumulative move count,
  // not the number of moves spent inside the RZP stage
  // With the RZP stage switched off the solution is read as EO then DR: every DR that
  // follows an EO inside the limit counts, with no trigger or RZP position involved.
  // EO-free: the DR is built straight from an EO-XsYd state.  The trigger itself is not
  // matched as a string - a row is identified by the EO label PAIR the cube shows at the
  // RZP, which is what the table keys on.  EOM is not NISS invariant, so both sides are
  // read from the actual state rather than from the move letters.
  if(L.eoFree && X0){
    const perp2 = [0, 1, 2].filter(x => x !== drAxis);
    const total = nm.length + im.length;
    const stateAt = (i, j) =>
      cutState(X0, nm, i, im, j);
    // The trigger sits at the end; between the RZP and the trigger only DR moves may
    // appear, so the RZP is the last quarter turn off the DR axis before the trigger.
    // Try each trigger length and keep the first whose label pair names a table row - a
    // row whose triggers (one of them, as written in the table, in any orientation) are
    // the moves the side really ends with, and that is turned on in the settings.  The
    // cube alone is not enough: another ending can leave the same labels and class.
    const lastOff = (seq, upto) => {
      for(let k = upto - 1; k >= 0; k--){
        const m = seq[k];
        if(C.FACE_AXIS[m[0]] !== drAxis && C.MOVE_AMT[m] !== 2) return k + 1;
      }
      return 0;
    };
    // The trigger closes the side that is played last; either side may carry it.  The
    // labels are read on that side's own cube (the inverse side sees the inverse state),
    // since the EO label pair is not NISS invariant (the RZP class itself is).
    const reads = [];
    // the longest RZP the limits can allow: a longer one needs no look at the cube
    const rzTop = (SF ? L.efEom : 0) + Math.max(SF ? L.efRzpS : L.efRzp, ...Object.values(L.efRzpDrm || {}).filter(v => v != null));
    for(let tl = 4; tl >= 1; tl--)
      for(const side of [0, 1]){
        const endN = nm.length, endI = im.length;
        if((side ? endI : endN) < tl) continue;
        const cutN = side ? endN : endN - tl, cutI = side ? endI - tl : endI;
        let only = EOFREE_ROWS_OF.get((side ? im.slice(cutI) : nm.slice(cutN)).join(' '));
        if(!only) continue;
        // a trigger turned off on its own (L.efTOff: 'row|trigger') does not count, though its row is on
        if(L.efTOff && L.efTOff.length){ const tn0 = EOFREE_T_OF.get((side ? im.slice(cutI) : nm.slice(cutN)).join(' '));
          only = new Set([...only].filter(i => !(tn0 && tn0.get(i).every(t => L.efTOff.includes(i + '|' + t)))));
          if(!only.size) continue; }
        const pos = [lastOff(nm, cutN), lastOff(im, cutI)];
        if(pos[0] + pos[1] >= total || pos[0] + pos[1] > rzTop) continue;
        const sAt = stateAt(pos[0], pos[1]), sT = side ? S.invert(sAt) : sAt;
        const lab = [eomLabel(sT, perp2[0], drAxis), eomLabel(sT, perp2[1], drAxis)];
        // the whole RZP class, fs and fd included (both NISS and axis invariant)
        const m = C.drm(sAt, drAxis);
        const ri = eofreeRow(lab[0], lab[1], L.efTrg, m.c + 'c' + m.e + 'e ' + efFsFd(sAt, drAxis), only);
        if(ri >= 0){ const tail = (side ? im.slice(cutI) : nm.slice(cutN)).join(' ');
          const tn = EOFREE_T_OF.get(tail);
          reads.push({ row: EOFREE[ri], pos, len: pos[0] + pos[1], side, lab,
                       trig: (tn && tn.get(ri).find(t => !(L.efTOff || []).includes(ri + '|' + t))) || EOFREE[ri].t[0] }); }
      }
    // of the readings within the limits, the shortest EOM, then the shortest RZP (the longer
    // trigger where they tie), so a solution reads the same from either side
    let efBest = null;
    for(const found of reads) if((SF || found.len <= rzL(L.efRzpDrm, efFull(found.row.rzp), L.efRzp)) && drFits(found.len, 'ef')){
      // The EOM is the EO-XsYd of one of the two axes off the DR axis.  The moves from the
      // EOM to the RZP are that axis's EO moves, which leave its label as it is, so the EOM
      // ends - like an EO - at the last quarter turn on that axis before the RZP, on each
      // side.  Either axis can carry it (the trigger's FB-side label or its RL-side label,
      // as the table lists them); the cheaper one within the limits is taken.  The label is checked on the
      // cube at that point, read on either side's cube, and the one that matches is printed.
      const lastQ = (seq, x, upto) => {
        for(let k = upto - 1; k >= 0; k--){
          const mv = seq[k];
          if(C.FACE_AXIS[mv[0]] === x && C.MOVE_AMT[mv] !== 2) return k + 1;
        }
        return 0;
      };
      const sR = stateAt(found.pos[0], found.pos[1]);
      const half = (seq, p) => { let k = p; const ax = C.FACE_AXIS[seq[p - 1][0]];
        while(k >= 2 && C.MOVE_AMT[seq[k - 2]] === 2 && C.FACE_AXIS[seq[k - 2][0]] === ax) k--; return k; };
      for(const x of perp2){
        const q = [lastQ(nm, x, found.pos[0]), lastQ(im, x, found.pos[1])];
        const sq = stateAt(q[0], q[1]);
        // the same label at the EOM and at the RZP, on one side's cube (the trigger's
        // side first): an EO move of that axis on the other side would change it there
        let lab = null;
        for(const inv of found.side ? [true, false] : [false, true]){
          const a = eomLabel(inv ? S.invert(sq) : sq, x, drAxis);
          if(a === eomLabel(inv ? S.invert(sR) : sR, x, drAxis)){ lab = a; break; }
        }
        if(lab == null) continue;
        // half turns of the same axis right before that turn go after it (F2 B -> B F2), so
        // they are not part of the EOM
        const ep = [q[0] ? half(nm, q[0]) : 0, q[1] ? half(im, q[1]) : 0], e2 = ep[0] + ep[1];
        if(e2 > L.efEom) continue;
        // the RZP is the EOM itself where it adds no move of its own
        const mp = [0, 1].map(s => found.pos[s] === q[s] ? ep[s] : found.pos[s]), mt = mp[0] + mp[1];
        if(SF && mt - e2 > rzL(L.efRzpDrm, efFull(found.row.rzp), L.efRzpS)) continue;
        if(efBest && (efBest.eo < e2 || (efBest.eo === e2 && efBest.mid <= mt))) continue;
        efBest = { kind:'EO-free', eoAxis:drAxis, eo:e2, eoPos:ep, eomLab:lab, eomAx:x,
                   mid:mt, midPos:mp, nm: q[0] ? rotateStage(nm, x, q[0]) : nm, im: q[1] ? rotateStage(im, x, q[1]) : im,
                   st, eoFree:found.row, efTrig:found.trig };
      }
    }
    if(efBest) return efBest;
  }
  // Once a stage axis is picked, the solution is rewritten so that the stage really does
  // end where it is counted to end (rotateStage), and the boundaries are read again from
  // the rewritten form.  Without this the printed EO can show a stray half turn and leave
  // out the quarter turn that actually solves the EO.
  // With the scramble known an axis with no quarter turn at all is still an EO axis: the
  // EO was already there (0 moves).  Every axis is tried, cheapest EO first, ties FB -> RL
  // -> UD, and the EO boundary is checked on the cube.
  const eoOK = (v, p, x) => !X0 || C.eoSolved(
    cutState(X0, v.nm, p[0], v.im, p[1]), x);
  const forAxis = (ax, cut) => {
    const nm2 = rotateStage(nm, ax, cut ? cut[0] : undefined);
    const im2 = rotateStage(im, ax, cut ? cut[1] : undefined);
    const st2 = (nm2 === nm && im2 === im) ? st : stages(nm2, im2, drAxis, L.triggers, X0, L.waTrg);
    return { nm: nm2, im: im2, st: st2, end: [nm2.length, im2.length] };
  };
  // the class the cube shows at a boundary (null without the scramble state)
  const clsAt = (v, p) => {
    if(!X0) return null;
    const s = cutState(X0, v.nm, p[0], v.im, p[1]);
    const m = C.drm(s, drAxis);
    return m.c + 'c' + m.e + 'e';
  };
  // a wrong-axis reading with the half turns that go after a stage's last quarter turn written
  // there (R2 F2 B -> R2 B F2, see rotateStage), and the boundaries read again
  const waWritten = c => {
    let v = { nm, im, st }, c2 = c;
    for(const k of c.len ? ['waPos', 'wrzpPos'] : ['waPos']){
      const src = [v.nm, v.im], out = src.slice();
      for(const s of [0, 1]){
        // the position counts to where the quarter turn will stand: find that turn
        let p = c2[k][s]; if(!p) continue;
        const ax = C.FACE_AXIS[src[s][p - 1][0]];
        while(C.MOVE_AMT[src[s][p - 1]] === 2 && p < src[s].length && C.FACE_AXIS[src[s][p][0]] === ax) p++;
        out[s] = rotateStage(src[s], ax, p);
      }
      if(out[0] === v.nm && out[1] === v.im) continue;
      const st2 = stages(out[0], out[1], drAxis, L.triggers, X0, L.waTrg);
      const c3 = c.len ? st2.waCands.find(d => d.side === c.side && d.len === c.len && d.dual === c.dual) : st2.waNoTrg;
      if(!c3) return null;
      v = { nm: out[0], im: out[1], st: st2 }; c2 = c3;
    }
    return { v, c: c2, end: [v.nm.length, v.im.length] };
  };
  // EO -> AR -> DR (AR, also called JZP: from it the DR is reached with quarter turns on
  // the third axis t only, and half turns).  Read on its own (the page asks for it with the
  // other routes off): the EO ends at its axis's last quarter turn.  The AR belongs to the side
  // the DR step is played on: there it is kept by quarter turns on t and half turns, and on the
  // other side (premoves) by quarter turns on the DR axis and half turns.  So on the DR step's
  // side it ends at the last quarter turn on the DR axis, on the other at the last one on t (a
  // half turn of the same axis just before goes after it, U2 D -> D U2), and it is
  // checked on that side's own cube.  Either side is tried for the DR step.  NISS: before step
  // (the AR opens on the other side from the
  // EO) and during step (the AR uses both sides), as for the RZP.
  if(L.ar && X0){
    const lq = (seq, ax) => { for(let k = seq.length - 1; k >= 0; k--){ const m = seq[k];
        if(C.FACE_AXIS[m[0]] === ax && C.MOVE_AMT[m] !== 2) return k + 1; } return 0; };
    const arOK = (ep, mp) => {
      const dn = mp[0] - ep[0], di = mp[1] - ep[1];
      if(dn && di) return !!L.arDuring;
      if(!dn && !di) return true;
      if(ep[0] && ep[1]) return true;
      const eoSide = ep[0] ? 'n' : ep[1] ? 'i' : null, arSide = dn ? 'n' : 'i';
      return !(eoSide && eoSide !== arSide) || L.arBefore !== false;
    };
    let best = null;
    for(const x of perp){
      const v = forAxis(x), ep = v.st.eoPos[x], e2 = ep[0] + ep[1], t = 3 - drAxis - x;
      if(e2 > eoBudget(x, ep) || !(L.nissEO || oneSided([0,0], ep)) || !eoN68OK(X0, v.nm, ep, x, L.niss68) || !eoOK(v, ep, x)) continue;
      // sd: the side the DR step is played on
      for(const sd of [0, 1]){
        const nm2 = rotateStage(v.nm, sd ? t : drAxis), im2 = rotateStage(v.im, sd ? drAxis : t);
        const ap = [Math.max(ep[0], lq(nm2, sd ? t : drAxis)), Math.max(ep[1], lq(im2, sd ? drAxis : t))], at = ap[0] + ap[1];
        if(ap[1 - sd] !== (sd ? nm2 : im2).length) continue;            // the DR step lives on sd alone
        if(!(L.arStep !== false ? at - e2 <= (L.arS ?? 2) : at <= (L.arMax ?? 6))) continue;
        if(!drFits(at, 'ar') || !arOK(ep, ap)) continue;
        const s0 = cutState(X0, nm2, ap[0], im2, ap[1]);
        const sA = sd ? S.invert(s0) : s0, a = C.arm(sA, drAxis, t);
        if(a.c || a.e || !C.eoSolved(sA, x)) continue;
        if(!best || e2 < best.eo || (e2 === best.eo && (at < best.mid || (at === best.mid && x > best.eoAxis))))
          best = { kind:'EO->AR', eoAxis:x, eo:e2, eoPos:ep, mid:at, midPos:ap,
                   st: (nm2 === v.nm && im2 === v.im) ? v.st : stages(nm2, im2, drAxis, L.triggers, X0, L.waTrg),
                   nm:nm2, im:im2, ar:true };
      }
    }
    if(best) return best;
  }
  if(!L.useRZP){
    if(L.edh && X0){
      const axes = [...perp].reverse().sort((p, q) => st.eo[p] - st.eo[q]);
      for(const x of axes){
        if(st.eo[x] > eoBudget(x, st.eoPos[x])) continue;
        const v = forAxis(x), ep = v.st.eoPos[x], e2 = ep[0] + ep[1];
        // no x quarter turn follows ep, so the EO the DR ends with is already there
        if(e2 <= eoBudget(x, ep) && (L.nissEO || oneSided([0,0], ep)) && eoN68OK(X0, v.nm, ep, x, L.niss68)
           && drFits(e2))
          return { kind:'EO->DR', eoAxis:x, eo:e2, eoPos:ep,
                   mid:e2, midPos:ep, st:v.st, nm:v.nm, im:v.im, noRzp:true };
      }
    } else if(L.edh && eoAx !== null && eoAt <= eoBudget(eoAx, st.eoPos[eoAx])){
      const v = forAxis(eoAx), ep = v.st.eoPos[eoAx], e2 = ep[0] + ep[1];
      if((L.nissEO || oneSided([0,0], ep)) && eoN68OK(X0, v.nm, ep, eoAx, L.niss68) && drFits(e2))
        return { kind:'EO->DR', eoAxis:eoAx, eo:e2, eoPos:ep,
                 mid:e2, midPos:ep, st:v.st, nm:v.nm, im:v.im, noRzp:true };
    }
    // the RZP switch belongs to the EO branch: wrong-axis keeps its own RZP
    L = { ...L, edh: false };
  }
  if(L.edh && X0){
    // every (EO axis, trigger) pair the cube agrees with; the best reading is the shortest
    // EO, then the shortest RZP, then the axis order FB -> RL -> UD
    let best = null;
    for(const x of perp) for(const c of st.cands){
      if(c.eoAt[x][0] + c.eoAt[x][1] > L.eo && !L.pairEO) continue;
      const v = forAxis(x, c.cut);
      const c2 = v.st.cands.find(d => d.side === c.side && d.len === c.len);
      if(!c2) continue;
      const ep = c2.eoAt[x], e2 = ep[0] + ep[1];
      if(e2 > eoBudget(x, ep) || !(L.nissEO || oneSided([0,0], ep)) || !eoN68OK(X0, v.nm, ep, x, L.niss68)) continue;
      const mp = [Math.max(ep[0], c2.rzpPos[0]), Math.max(ep[1], c2.rzpPos[1])];
      const mt = mp[0] + mp[1];
      if(mt < e2 || !rzpFits(e2, mt, rzL(L.rzpDrm, c2.cls, L.rzp), rzL(L.rzpDrm, c2.cls, L.rzpS)) || !drFits(mt)
         || !rzpOK(ep, mp) || !oneSided(mp, v.end)) continue;
      // the class at the RZP boundary is the trigger's, and the EO there is settled by the
      // trigger alone (see trigClass / trigKeepsEO)
      const okEO = trigKeepsEO((c2.side ? v.im : v.nm).slice(-c2.len), c2.side, x);
      if(!okEO) continue;
      // ARM + pairs: an RZP finished on one side and turned into the DR on the other is a
      // switch; keep it only when the state on the new side passes the rule of its class
      if(L.armSw){
        const dn = mp[0] - ep[0], di = mp[1] - ep[1];
        const rzSide = dn && di ? null : dn ? 0 : di ? 1
                     : (ep[0] && !ep[1]) ? 0 : (ep[1] && !ep[0]) ? 1 : null;
        const drSide = c2.side ? 1 : 0;
        if(rzSide !== null && rzSide !== drSide){
          const sN = cutState(X0, v.nm, mp[0], v.im, mp[1]);
          const sw = drSide ? S.invert(sN) : sN;
          if(L.armMode === 'custom' && !L.__armSet) L.__armSet = new Set(L.armSet || []);
          // a class set to always / never switch, whatever its ARM and pairs (L.armForce)
          const fc = L.armForce && L.armForce[drmKey(c2.cls)];
          if(fc === 'never') continue;
          if(fc !== 'always' && !armSwitchOK(c2.cls, armPairs(sw, drAxis, x), L.armMode || 'sub7', L.armPct != null ? L.armPct : 30, L.__armSet)) continue;
        }
      }
      const better = !best || e2 < best.eo || (e2 === best.eo && (mt < best.mid
                   || (mt === best.mid && x > best.eoAxis)));
      if(better) best = { kind:'EO->RZP', eoAxis:x, eo:e2, eoPos:ep, mid:mt, midPos:mp,
                          st:v.st, nm:v.nm, im:v.im };
    }
    if(best) return best;
  } else if(L.edh && eoAx !== null && eoAt <= eoBudget(eoAx, st.eoPos[eoAx])){
    const v = forAxis(eoAx), ep = v.st.eoPos[eoAx], e2 = ep[0] + ep[1];
    if(e2 <= eoBudget(eoAx, ep) && (L.nissEO || oneSided([0,0], ep)) && eoN68OK(X0, v.nm, ep, eoAx, L.niss68)){
      // every trigger reading the cube agrees with, shortest RZP first
      const cs = X0 ? v.st.cands
                    : [{ rzpPos: v.st.rzpPos, cls: null }];
      for(const c of cs){
        const mp = [Math.max(ep[0], c.rzpPos[0]), Math.max(ep[1], c.rzpPos[1])];
        const mt = mp[0] + mp[1];
        // the DR stage itself never switches sides: once the RZP is settled the rest of
        // the solution has to live on one side, otherwise the RZP was not really finished
        if(mt >= e2 && rzpFits(e2, mt, rzL(L.rzpDrm, c.cls, L.rzp), rzL(L.rzpDrm, c.cls, L.rzpS)) && drFits(mt)
           && rzpOK(ep, mp) && oneSided(mp, v.end)
           && (!c.cls || clsAt(v, mp) === c.cls))
          return { kind:'EO->RZP', eoAxis:eoAx, eo:e2, eoPos:ep, mid:mt, midPos:mp,
                   st:v.st, nm:v.nm, im:v.im };
      }
    }
  }
  // a wrong-axis EO of zero moves is legitimate: the scramble may already have it, in
  // which case there is simply no quarter turn on the DR axis to point at
  // with the wrong-axis RZP off: wrong-axis EO -> DR, the EO ending at the solution's last
  // quarter turn on the DR axis (no trigger), as the EO branch reads EO -> DR
  if(L.wrongAxis && L.waUseRZP === false){
    const w = st.waNoTrg && waWritten(st.waNoTrg);
    if(w){
      const { v, c: c2 } = w, ep = c2.waPos, e2 = ep[0] + ep[1];
      if(e2 <= L.waEo && drFits(e2, 'wa') && (L.nissEO || oneSided([0,0], ep)))
        return { kind:'wrong-axis EO->DR', eoAxis:drAxis, eo:e2, eoPos:ep,
                 mid:e2, midPos:ep, st:v.st, nm:v.nm, im:v.im, noRzp:true };
    }
  } else if(L.wrongAxis){
    for(const c of st.waCands){
      if(c.wa > L.waEo) continue;
      const w = waWritten(c);
      if(!w) continue;
      const { v, c: c2, end } = w;
      const ep = c2.waPos, e2 = ep[0] + ep[1];
      const mp = [Math.max(ep[0], c2.wrzpPos[0]), Math.max(ep[1], c2.wrzpPos[1])];
      const mt = mp[0] + mp[1];
      const wc = WA_GROUPS[c2.grp] ? WA_GROUPS[c2.grp].rzp : null;
      if(e2 <= L.waEo && mt >= e2 && rzpFits(e2, mt, rzL(L.waRzpDrm, wc, L.waRzp), rzL(L.waRzpDrm, wc, L.waRzpS), SW) && drFits(mt, 'wa')
         && (L.nissEO || oneSided([0,0], ep)) && rzpOK(ep, mp) && oneSided(mp, end)
         )
        return { kind:'wrong-axis EO->RZP', eoAxis:c2.waAx, eo:e2, eoPos:ep,
                 mid:mt, midPos:mp, st:v.st, nm:v.nm, im:v.im, waGrp: c2.grp };
    }
  }
  return null;
}

// optimal finish from the DR state, using the existing phase-2 solver
function finish(node, drAxis, S){
  const r = S.solveFinish(S.toDomino(node, drAxis), 1);
  if(r.len < 0) return null;
  return S.fromDomino(r.sols[0], drAxis);
}

function describe(nm, im, drAxis, lim, htr, X0){
  const r = route(nm, im, drAxis, lim, X0);
  if(!r) return null;
  // the route may have rewritten the solution so each stage ends where it is counted to
  const NM = r.nm || nm, IM = r.im || im;
  // The RZP line is named by the DR class the cube is standing in at that point, read off
  // the actual state rather than off the trigger table: it comes out the same (a trigger
  // leads from its own class to the DR) and it still has an answer when no trigger was
  // matched.  The class is NISS invariant, so the composed state is the right thing to
  // read it from.
  const drmAt = (mp) => {
    if(!X0) return null;
    const st = cutState(X0, NM, mp[0], IM, mp[1]);
    const m = C.drm(st, drAxis);
    return 'DR-' + m.c + 'c' + m.e + 'e';
  };
  const seg = (a, b) => {
    const n = NM.slice(a[0], b[0]).join(' ');
    const i = IM.slice(a[1], b[1]).join(' ');
    return [n, i ? '(' + i + ')' : ''].filter(Boolean).join(' ') || '.';
  };
  // a later stage never starts before an earlier one ended on the same side, otherwise the
  // slices overlap and the same moves are printed twice
  const midPos = r.midPos;
  const end = [NM.length, IM.length];
  return {
    kind: r.kind, eoAxis: AX[r.eoAxis], nm: NM, im: IM, efTrig: r.efTrig || null,
    lines: r.eoFree
      ? [
          [seg([0,0], r.eoPos), 'EO-' + r.eomLab + (r.eomAx >= 0 ? ' (' + AX[r.eomAx] + ')' : ''), r.eo],
          [seg(r.eoPos, midPos), 'DR-' + efFull(r.eoFree.rzp), r.mid],
          [seg(midPos, end), 'DR (' + AX[drAxis] + (htr ? ', ' + htr : '') + ')', r.st.total],
        ]
      : r.ar
      ? [
          [seg([0,0], r.eoPos), 'EO (' + AX[r.eoAxis] + ')', r.eo],
          // the AR line with the DR class the cube shows there (named JZP in Settings > Names)
          [seg(r.eoPos, midPos), 'AR' + (drmAt(midPos) ? ' ' + drmAt(midPos) : ''), r.mid],
          [seg(midPos, end), 'DR (' + AX[drAxis] + (htr ? ', ' + htr : '') + ')', r.st.total],
        ]
      : r.noRzp
      ? [
          [seg([0,0], r.eoPos),
           (r.kind.startsWith('wrong') ? 'wrong-axis EO' : 'EO') + ' (' + AX[r.eoAxis] + ')', r.eo],
          [seg(r.eoPos, end), 'DR (' + AX[drAxis] + (htr ? ', ' + htr : '') + ')', r.st.total],
        ]
      : [
          [seg([0,0], r.eoPos),
           (r.kind.startsWith('wrong') ? 'wrong-axis EO' : 'EO') + ' (' + AX[r.eoAxis] + ')', r.eo],
          // a wrong-axis RZP is named by its wrong-axis class (corners on the b faces, checked
          // when the reading was made), not by the cube's DR class on the DR axis
          [seg(r.eoPos, midPos), r.waGrp != null && WA_GROUPS[r.waGrp] ? WA_GROUPS[r.waGrp].rzp
             : (drmAt(midPos) || 'RZP'), r.mid],
          [seg(midPos, end), 'DR (' + AX[drAxis] + (htr ? ', ' + htr : '') + ')', r.st.total],
        ],
  };
}
//{ AX };



const GOALS = [
  { id:'DR',    label:'DR',        def:11, max:14 },
  { id:'fe1s',  label:'DR-1s',     def:7,  max:10 },
  { id:'fe2s',  label:'DR-2s',     def:5,  max:10 },
  { id:'fe3s',  label:'DR-3s',     def:5,  max:10 },
  { id:'pseudo',label:'pseudo DR', def:9,  max:11 },
  { id:'0c2e',  label:'DR-0c2e',   def:6,  max:9 },
  { id:'0c4e',  label:'DR-0c4e',   def:6,  max:9 },
  { id:'0c8e',  label:'DR-0c8e',   def:5,  max:9 },
];

// ---- per-HTR-subset move limits ---------------------------------------------------
// A DR is only kept when its own subset allows its length.  The limit is cumulative
// from the scramble, like every other limit here.  Keys are either a bare subset name
// or a name with an edge count ('4a1,4e'), the latter overriding the former.
const SUBSETS = ['0c0','0c3','0c4','2c3','2c4','2c5',
                 '4a1','4a2','4a3','4a4','4b2','4b3','4b4','4b5'];
const SUB_EDGES = [0, 2, 4, 6, 8];
const SUB_DEF = {
  '0c0':11, '0c3':10, '0c4':10,
  '2c3':11, '2c4':10, '2c5':9,
  '4a1':11, '4a2':11, '4a3':11, '4a4':10,
  '4b2':11, '4b3':11, '4b4':10, '4b5':9,
  '4a1,4e':11,
};
const SUB_MAX = 13;                      // highest value the sliders offer
// limit that applies to one result
function subLimit(lim, name, edges){
  if(!lim || !name) return Infinity;
  const k = lim[name + ',' + edges + 'e'];
  if(k != null) return k;
  return lim[name] != null ? lim[name] : Infinity;
}
// deepest length any variant of this subset may reach, which is what the corner gate
// has to go by - the gate only sees corners, so an edge override still opens the subset
function subCeil(lim, name){
  let m = lim[name] != null ? lim[name] : -Infinity;
  for(const e of SUB_EDGES){
    const v = lim[name + ',' + e + 'e'];
    if(v != null && v > m) m = v;
  }
  return m;
}


// canonical written form:  normal moves, then the inverse side in brackets
function fmt(x){
  const n = x.nm.length ? x.nm.join(' ') : '';
  const i = x.im.length ? '(' + x.im.join(' ') + ')' : '';
  return [n, i].filter(Boolean).join(' ') || '.';
}

// Attach the stage breakdown and the optimal finish to every DR result that can be read.
// The optimal finish depends only on the DR state, not on any stage setting, so cache it
// on the node: re-reading a stored search under new limits then costs almost nothing.
// ---- pseudo DR: reading from an EO, and the shortest finish ----------------------
// A pseudo DR on colour axis a with layer L lies in  DR_a . g . G_L , where g is the layer's
// generator and G_L the group that keeps the layer (quarter turns on L, every half turn).
// So it is finished in three parts: moves of G_L, a bridge that undoes a sign pattern of g,
// and an optimal DR finish.  Every pseudo DR starts on a bridge already (the coordinate of
// the state is one of the bridge targets), and a few G_L moves in front open up other DR
// states whose finish can be shorter - that is what the first part is searched for.
//
// The search runs on the finish length: every candidate DR state is tried with a cap equal
// to the length still allowed, so the phase-2 solver never runs deeper than it has to.
// No slack is left for a cancellation between the bridge and the finish: a merged move is
// the same solution as another sign pattern of the bridge, which is enumerated anyway.
const PS_FRAME = {};
function psFrame(a, Labs){
  const key = a + '|' + Labs;
  if(PS_FRAME[key]) return PS_FRAME[key];
  // the generators are written in the UD frame and rotGen swaps UD with the colour axis,
  // so the layer index goes through the same swap
  const L = a === 0 ? Labs : (a === 1 ? [1,0,2][Labs] : [2,1,0][Labs]);
  const mv0 = [];
  for(const f of FACES3[L]) mv0.push(f, f + '2', f + "'");
  for(const f of ['U','R','F','D','L','B']) if(!FACES3[L].includes(f)) mv0.push(f + '2');
  const mv = a === 0 ? mv0 : mv0.map(m => rotGen([m], a)[0]);
  const gen = C.parseScramble(PSEUDO_GEN[L]);
  const g = a === 0 ? gen : rotGen(gen, a);
  // target coordinate -> the bridges that turn a state with that coordinate into a DR
  const target = new Map(), br = [];
  for(let mask = 0; mask < (1 << g.length); mask++){
    const v = g.map((m, i) => (mask >> i & 1) ? C.invertSeq([m])[0] : m);
    const [te, tc, tb] = coordOf(C.applySeq(C.initState(), v), a), k = (te * 2187 + tc) * 495 + tb;
    if(!target.has(k)) target.set(k, []);
    const seq = C.invertSeq(v), q = C.applySeq(C.initState(), seq);
    target.get(k).push(br.length); br.push({ seq, cp: q.cp, ep: q.ep });
  }
  const mvIdx = mv.map(m => MOVES.indexOf(m));
  // distance to the nearest bridge target on two coordinate pairs, under G_L only
  const { eoT, coT, cbT } = tables(a);
  const bfs = (nA, nB, tA, tB, seeds) => {
    const N = nA * nB, d = new Uint8Array(N).fill(255), q = new Int32Array(N);
    let h = 0, t = 0;
    for(const x of seeds) if(d[x] === 255){ d[x] = 0; q[t++] = x; }
    while(h < t){ const x = q[h++], A = (x / nB) | 0, B = x % nB, nd = d[x] + 1;
      for(const i of mvIdx){ const y = tA[i][A] * nB + tB[i][B];
        if(d[y] === 255){ d[y] = nd; q[t++] = y; } } }
    return d;
  };
  const tg = [...target.keys()].map(x => { const b = x % 495, ec = (x - b) / 495, c = ec % 2187; return [(ec - c) / 2187, c, b]; });
  const EB = bfs(2048, 495, eoT, cbT, tg.map(([e, , b]) => e * 495 + b));
  const CB = bfs(2187, 495, coT, cbT, tg.map(([, c, b]) => c * 495 + b));
  return (PS_FRAME[key] = { mvIdx, target, EB, CB, br });
}
// shortest finish from a pseudo DR state, the first part searched up to K moves.
// capF is the longest finish worth finding (a shorter route already exists otherwise).
// A pseudo DR finish is all on the normal side: the HTR ends at its last quarter turn
// (only half turns follow), for the "Split the finish at HTR" option.
function htrSplit(fin){
  let q = 0; for(let k = fin.length - 1; k >= 0; k--) if(C.MOVE_AMT[fin[k]] !== 2){ q = k + 1; break; }
  return { htrText: fin.slice(0, q).join(' ') || '.', restText: fin.slice(q).join(' ') || '.', htrMoves: q };
}
// The finish after a pseudo DR's DR, written like the other families': the same optimal
// length, with the shortest HTR counting both sides (S.htrFinish), split by finWrite.
// node: the DR state in the normal frame; nm / im: every move before the finish (the
// inverse ones as written).  Returns the texts, the line counts and the whole solution.
function psTail(node, axis, fin, nm, im, qt, qcap){
  const dom = S.toDomino(node, axis);
  let hf = null;
  try{ const r = S.htrFinish(dom, 4, 300, fin.length, qcap != null ? qcap : S.qtCap(dom, qt));
       if(r && r.nm.length + r.im.length + r.fin.length === fin.length)
         hf = { nm: S.fromDomino(r.nm, axis), im: S.fromDomino(r.im, axis), fin: S.fromDomino(r.fin, axis) }; }catch(e){}
  if(!hf){ const sp = htrSplit(fin); hf = { nm: fin.slice(0, sp.htrMoves), im: [], fin: fin.slice(sp.htrMoves) }; }
  const fw = finWrite(hf);
  const lin = reduce(nm.concat(hf.nm, hf.fin, C.invertSeq(hf.im), C.invertSeq(im)));
  // counts with the cancellations at each joint: up to the DR, then up to the HTR
  const before = reduce(nm).length + reduce(im).length;
  // the HTR as written (each side to its last quarter turn; later half turns go to the finish)
  const atHTR = reduce(nm.concat(fw.htrN)).length + reduce(im.concat(fw.htrI)).length;
  return { lin, finText: fw.finText, htrText: fw.htrText, restText: fw.restText,
           before, htrMoves: atHTR - before };
}
// psTail for a DR-breaking finish (hf as brkFamily gives it): the texts and counts the same way
function psTailB(hf, nm, im){
  const fw = finWriteB(hf, false);
  const lin = reduce(nm.concat(hf.nm, hf.fin, C.invertSeq(hf.im), C.invertSeq(im)));
  const before = reduce(nm).length + reduce(im).length;
  const atHTR = reduce(nm.concat(fw.htrN || [])).length + reduce(im.concat(fw.htrI || [])).length;
  return { lin, finText: fw.finText, htrText: fw.htrText, restText: fw.restText, before,
           htrMoves: hf.brk ? 0 : atHTR - before };
}
// The corners alone settle most bridges: the corner permutation of the walk's state is kept
// as a number (its moves: CP18), and for each bridge a table gives, for that number, the
// least finish its corners allow in the DR frame.
let CP18 = null; const RHO_IX = {};
function cp18(){
  if(CP18) return CP18;
  const MV = mvNum(), t = new Uint16Array(40320 * NM), q = new Int8Array(8);
  for(let i = 0; i < 40320; i++){ const p = H.indexPerm(i);
    for(let k = 0; k < NM; k++){ const cs = MV[k].cs; for(let x = 0; x < 8; x++) q[x] = p[cs[x]]; t[i * NM + k] = H.permIndex(q); } }
  return (CP18 = t);
}
function bridgeMin(q, a){
  if(q.mn) return q.mn;
  const T = cp18(), mn = new Uint8Array(40320), ks = q.seq.map(m => MOVE_NO[m]);
  let R = RHO_IX[a];
  if(!R){ R = RHO_IX[a] = new Uint8Array(40320); const pm = S.cornerMin(), ep = Int8Array.from({ length: 12 }, (_, x) => x);
    for(let i = 0; i < 40320; i++) R[i] = pm[H.permIndex(S.toDomino({ cp: H.indexPerm(i), ep }, a).cp)]; }
  for(let i = 0; i < 40320; i++){ let x = i; for(let j = 0; j < ks.length; j++) x = T[x * NM + ks[j]]; mn[i] = R[x]; }
  return (q.mn = mn);
}
function psFinish(node, a, Labs, K, capF, qt){
  const { mvIdx, target, EB, CB, br } = psFrame(a, Labs), T = flatT(a), MV = mvNum(), n = mvIdx.length;
  const [e0, c0, b0] = coordOf(node, a);
  const cand = [], seen = new Set(), path = [];
  // the cube along the walk, corner and edge places only, one row a level, and each bridge
  // as one precomputed permutation: the hits run to about a million per scramble
  const lev = []; for(let i = 0; i <= K; i++) lev.push({ cp: new Int8Array(8), ep: new Int8Array(12) });
  lev[0].cp.set(node.cp); lev[0].ep.set(node.ep);
  const co3 = [0, 0, 0, 0], CT = cp18();
  const addHit = (s, list, ci) => {
    for(let i = 0; i < list.length; i++){
      const q = br[list[i]], raw = path.length + q.seq.length;
      if(raw > capF || (q.mn || bridgeMin(q, a))[ci] > capF - raw) continue;
      const lb = S.dominoCoordsIn(s, q, a, capF - raw, co3);
      if(lb < 0) continue;
      const k = ((co3[0] * 40320 + co3[1]) * 24 + co3[2]) * 64 + raw;
      if(seen.has(k)) continue;
      seen.add(k);
      cand.push({ p1: path.concat(list[i]), n0: path.length, a: co3[0], b: co3[1], c: co3[2], lb, raw });
    }
  };
  const dfs = (e, c, b, rem, lf, ci) => {
    const s = lev[path.length], list = target.get((e * 2187 + c) * 495 + b);
    if(list) addHit(s, list, ci);
    if(rem === 0 || EB[e * 495 + b] > rem || CB[c * 495 + b] > rem) return;
    const t = lev[path.length + 1];
    for(let i = 0; i < n; i++){
      const m = mvIdx[i], f = FACE[m];
      if(f === lf || (OPP[lf] === f && f > lf)) continue;
      const ne = T.eo[e * NM + m], nc = T.co[c * NM + m], nb = T.cb[b * NM + m];
      // nothing to do there: no bridge from the state, and none in reach
      if((rem === 1 || EB[ne * 495 + nb] > rem - 1 || CB[nc * 495 + nb] > rem - 1) && !target.has((ne * 2187 + nc) * 495 + nb)) continue;
      const cs = MV[m].cs, es = MV[m].es;
      for(let q = 0; q < 8; q++) t.cp[q] = s.cp[cs[q]];
      for(let q = 0; q < 12; q++) t.ep[q] = s.ep[es[q]];
      path.push(m);
      dfs(ne, nc, nb, rem - 1, f, CT[ci * NM + m]);
      path.pop();
    }
  };
  dfs(e0, c0, b0, K, '', H.permIndex(node.cp));
  if(!cand.length) return null;
  // (a candidate's moves: the walk's, then its bridge's)
  const movesOf = x => x.p1.slice(0, x.n0).map(k => MOVES[k]).concat(br[x.p1[x.n0]].seq);
  // from the pseudo DR: its own subset's limit, less the quarter turns of the pseudo DR's
  // moves before the layer turns (on the layer axis; the layer turns are not counted)
  const capT = qt && qt.__from ? qtCapType(htrOf(node, a), qt) : null;
  const qcOf = x => capT != null ? capT - qtAx(x.p1.slice(0, x.n0).map(k => MOVES[k]), Labs) : S.qtCapC(x.a, x.b, qt);
  let lo = Infinity;
  for(const x of cand) if(x.raw + x.lb < lo) lo = x.raw + x.lb;
  for(let T = lo; T <= capF; T++){
    let best = null;
    for(const x of cand){
      if(x.raw + x.lb > T) continue;
      // every candidate was already tried at each smaller T it qualified for, so only the
      // one new depth is searched (not all depths again, as a plain cap would)
      const qc = x.qc !== undefined ? x.qc : (x.qc = qcOf(x));
      if(qc < 0) continue;
      // (first whether there is a finish that long at all: those lengths are kept)
      if(S.finLenC(x.a, x.b, x.c, T - x.raw, qc) < 0) continue;
      const r = S.solveFinishC(x.a, x.b, x.c, 1, T - x.raw, T - x.raw, qc);
      if(r.len < 0) continue;
      const fin = S.fromDomino(r.sols[0], a);
      if(!best || x.raw + r.len < best.len)
        best = { len: x.raw + r.len, toDR: movesOf(x), fin, drAxis: a, qcap: qc };
    }
    if(best) return best;
  }
  return null;
}
// The number of first steps of one kind a scramble has within a move limit:
//   'eo'  an EO on any axis (pair: the F B limit - an EO with a side that ends on the two
//         faces of its axis has this limit instead),
//   'z'   an EO-0s8d (EO axis e, slice k != e),
//   'sh'  a Shiftable EO (EO axis e, slice a != e; not an EO).
// Counted are the move sequences on the normal side (A) and the inverse side (B), the
// sides with moves each ending on a block on the EO axis with a quarter turn in it (a first
// step ends at its last quarter turn on its axis); with niss off, one side only.  Already
// there counts once.
// The cube is inv(B) + scramble + A.  With Q = inv(B) from solved and T = scramble + A, the
// edge at T-position p is Q-position j = T.ep[p], its flip T.f[p] ^ Q.f[j], its piece
// Q.ep[j]: each kind is a match of a 12-bit pattern of T (bits by j) with one of Q, so both
// sides are walked once and met on the pattern.
const EOC = new Map();
function eoCount(X0, o){
  const kind = o.kind || 'eo', E = Math.max(0, o.max | 0), niss = !!o.niss;
  const bl68 = kind === 'eo' ? blk68(o.n68) : [], no68 = bl68.length > 0;   // NISS EOs leaving these bad-edge counts on the normal side are left out
  const P = kind === 'eo' && o.pair ? Math.max(E, o.pair | 0) : E;
  let key = kind + '|' + E + '|' + P + '|' + niss + '|' + bl68.join(',') + '|';
  for(let p = 0; p < 12; p++) key += X0.ep[p] + ',' + X0.eo[0][p] + X0.eo[1][p] + X0.eo[2][p] + ';';
  if(EOC.has(key)) return EOC.get(key);
  const MV = C.MOVES, NMV = MV.length;
  const MP = MV.map(m => Int8Array.from(C.applyMove(C.initState(), m).ep));
  const MF = MV.map(m => { const st = C.applyMove(C.initState(), m); return [0, 1, 2].map(a => Int8Array.from(st.eo[a])); });
  const INVI = MV.map(m => MV.indexOf(C.MOVE_INV[m]));
  const FC = MV.map(m => 'UDRLFB'.indexOf(m[0])), FA = MV.map(m => C.FACE_AXIS[m[0]]), QT = MV.map(m => C.MOVE_AMT[m] !== 2);
  const SL = [0, 1, 2].map(k => { let v = 0; for(let p = 0; p < 12; p++) if(C.IN_SLICE[k][p]) v |= 1 << p; return v; });
  // (EO axis, slice) pairs
  const CB = kind === 'eo' ? [[0, -1], [1, -1], [2, -1]]
           : [[0, 1], [0, 2], [1, 0], [1, 2], [2, 0], [2, 1]];
  const NC = CB.length, W = 4096;
  // Q side tables: per pair, length and (eo) pair end
  const cnt = CB.map(() => Array.from({ length: P + 1 }, () => [new Int32Array(W), kind === 'eo' ? new Int32Array(W) : null]));
  // EO-0s8d: matches by places (cnt), by pieces (cntP), and by both at once (cntB)
  const cntP = kind === 'z' ? CB.map(() => Array.from({ length: P + 1 }, () => new Int32Array(W))) : null;
  const cntB = kind === 'z' ? CB.map(() => Array.from({ length: P + 1 }, () => new Map())) : null;
  const cntPos = kind === 'sh' ? CB.map(() => Array.from({ length: P + 1 }, () => new Int32Array(W))) : null;
  const W4 = []; if(kind === 'sh') for(let d = 0; d < W; d++){ let c = 0; for(let t = d; t; t &= t - 1) c++; if(c === 4) W4.push(d); }
  // depth-first walk with one state per depth: 0..11 ep, 12 + 12a + p the flip on axis a
  const stack = Array.from({ length: P + 1 }, () => new Int8Array(48));
  const walk = (s0, inv, visit) => {
    stack[0].set(s0);
    // lf / lq: the last move's face and whether it was a quarter turn; bax / bq: the axis of
    // the last block and whether it has a quarter turn; pa: the axis of a pair the
    // sequence ends on (-1 for none)
    const go = (d, lf, lq, bax, bq, pa) => {
      const T = stack[d];
      visit(T, d, bax, bq, pa);
      if(d === P) return;
      const last = d + 1 === P && P > E;      // the last length is only for pair ends
      for(let i = 0; i < NMV; i++){
        const f = FC[i];
        if(f === lf || (lf >= 0 && (lf ^ 1) === f && f > lf)) continue;
        const npa = lf >= 0 && (lf ^ 1) === f && lq && QT[i] ? FA[i] : -1;
        if(last && npa < 0) continue;
        const R = stack[d + 1];
        if(!inv){ const mp = MP[i], mf = MF[i];               // T, then the move
          for(let k = 0; k < 12; k++){ const j = mp[k]; R[k] = T[j];
            R[12 + k] = T[12 + j] ^ mf[0][k]; R[24 + k] = T[24 + j] ^ mf[1][k]; R[36 + k] = T[36 + j] ^ mf[2][k]; } }
        else { const mi = INVI[i], mp = MP[mi], mf = MF[mi];   // the inverse move, then Q
          for(let k = 0; k < 12; k++){ const j = T[k]; R[k] = mp[j];
            R[12 + k] = mf[0][j] ^ T[12 + k]; R[24 + k] = mf[1][j] ^ T[24 + k]; R[36 + k] = mf[2][j] ^ T[36 + k]; } }
        const same = FA[i] === bax;
        go(d + 1, f, QT[i], FA[i], (same ? bq : false) || QT[i], npa);
      }
    };
    go(0, -1, false, -1, false, -1);
  };
  const flat = st => { const r = new Int8Array(48);
    for(let p = 0; p < 12; p++){ r[p] = st.ep[p]; r[12 + p] = st.eo[0][p]; r[24 + p] = st.eo[1][p]; r[36 + p] = st.eo[2][p]; }
    return r; };
  const ends = (d, bax, bq, e) => d === 0 || (bax === e && bq);
  walk(flat(C.initState()), true, (Q, d, bax, bq, pr) => {
    for(let c = 0; c < NC; c++){ const [e, k] = CB[c]; if(!ends(d, bax, bq, e)) continue;
      let v = 0; const o2 = 12 + 12 * e;
      for(let j = 0; j < 12; j++) if(Q[o2 + j]) v |= 1 << j;
      if(kind === 'sh'){ let z = v; for(let j = 0; j < 12; j++) if(SL[k] >> Q[j] & 1) z ^= 1 << j;
        cnt[c][d][0][z]++; cntPos[c][d][v]++; }
      else { cnt[c][d][kind === 'eo' && pr === e ? 1 : 0][v]++;
        if(kind === 'z'){ let z = v; for(let j = 0; j < 12; j++) if(!(SL[k] >> Q[j] & 1)) z ^= 1 << j;
          cntP[c][d][z]++; const m = cntB[c][d], q = v * W + z; m.set(q, (m.get(q) || 0) + 1); } }
    } });
  let total = 0;
  walk(flat(X0), false, (T, d, bax, bq, pr) => {
    for(let c = 0; c < NC; c++){ const [e, k] = CB[c]; if(!ends(d, bax, bq, e)) continue;
      let u = 0, up = 0; const o2 = 12 + 12 * e;
      if(kind === 'z') for(let p = 0; p < 12; p++) if(T[o2 + p]) up |= 1 << T[p];
      for(let p = 0; p < 12; p++){ let b = T[o2 + p]; if(kind === 'z' && !(SL[k] >> p & 1)) b ^= 1; if(b) u |= 1 << T[p]; }
      let pc = 0; if(no68 && d){ for(let t = u; t; t &= t - 1) pc++; }
      for(let lb = 0; lb + d <= P; lb++){
        if(!niss && lb && d) break;
        if(no68 && lb && d && bl68.includes(pc)) break;
        const tot = lb + d, tb = cnt[c][lb];
        if(kind === 'eo'){
          // tb[0]: the inverse side ends off a pair, tb[1]: on one; pr: the normal side does.
          // An EO with a pair on either side has the pair's limit, any other the EO limit
          const pl = o.pair ? tot <= (o.pair | 0) : tot <= E;
          if(pr === e){ if(pl) total += tb[0][u] + tb[1][u]; }
          else total += (tot <= E ? tb[0][u] : 0) + (pl ? tb[1][u] : 0);
        } else if(tot <= E){
          if(kind === 'z') total += tb[0][u] + cntP[c][lb][up] - (cntB[c][lb].get(u * W + up) || 0);
          else { let s = 0; for(const w of W4) s += tb[0][u ^ w]; total += s - cntPos[c][lb][u]; }
        }
      } } });
  if(EOC.size > 200) EOC.clear();
  EOC.set(key, total);
  return total;
}
// NISS before step: an RZP that starts on the other side from the one its first step (the
// EO) ended on.  Allowed always, never, or by the EO: after an EO of at most rzpBeforeLen
// moves ('len'), or while the scramble has fewer than rzpBeforeN first steps of that kind
// within the limits ('count'; count() gives the number).
function beforeOn(S, eoLen, count){
  if(S.rzpBefore === false) return false;
  const by = S.rzpBeforeBy || 'all';
  if(by === 'len') return eoLen <= (S.rzpBeforeLen != null ? S.rzpBeforeLen : 3);
  if(by === 'count') return count() < (S.rzpBeforeN != null ? S.rzpBeforeN : 50);
  return true;
}
// psFinish, kept between jobs: a finish found is the shortest one (any cap), and none found
// means none within that cap.  Working the route out again after a setting changed then
// costs little.
const PSF = { scr: null, m: new Map() };
function psFinishMemo(scramble, node, a, Lb, K, capF, qt){
  if(PSF.scr !== scramble || PSF.m.size > 20000){ PSF.scr = scramble; PSF.m.clear(); }
  const k = stateKey(node) + '|' + a + '|' + Lb + '|' + K + '|' + JSON.stringify(qt || null);
  const o = PSF.m.get(k);
  if(o){ if(o.f) return o.f.len <= capF ? o.f : null;
         if(o.cap >= capF) return null; }
  const f = psFinish(node, a, Lb, K, capF, qt);
  PSF.m.set(k, { f, cap: capF });
  return f && f.len <= capF ? f : null;
}
// The best pseudo DR route: EO on the axis the pseudo DR keeps, no quarter turn on that
// axis after the EO is done, then the shortest finish.  Only the single best is returned.
// Finishes are cached on the rows (as an exact result, or as "nothing up to this length"),
// so re-reading with other limits only computes what was never needed before.
// ---------- DR-Xs finish: slice fix to a genuine DR, then an optimal finish ----------
// The DR-Xs state is read in the normal frame (inverse moves as premoves).  The slice fix
// is the DR-fe one: setup moves in the build face's domino group, then a slice pair, once
// per slice.  It may sit on either side: on the inverse side it is found on the inverted
// state and written in parentheses.  Each genuine DR it reaches gets the same finish as
// the DR tab (an optimal finish, the shortest HTR among those, counting both sides), and
// the shortest total wins.  Cached on the row.
const FE_TYPES = { fe1s:'DR-1s', fe2s:'DR-2s', fe3s:'DR-3s' };
// ---------- reading a DR-Xs as Slice EO -> RZP-Xs -> DR-Xs ----------
// A DR-Xs (colour axis d, built on face b, slice EO judged on axis e) is read the way an
// EDH solution is: a trigger at the end of one side, the RZP-Xs before it, the slice EO
// before that.  Slice EO, RZP-Xs and DR-Xs are not NISS invariant, so the whole reading
// is done in one frame: the normal state, or the inverse state with the sides swapped
// (frame moves A after the scramble, premoves B before it).  Every boundary is checked
// on the cube in that frame:
//  - the trigger: the tail of A or B spells an enabled trigger, and the cube right before
//    it shows that trigger's RZP-Xs class (D.drmFe) on some build face b'.  A face pair
//    such as R L' moves the build face (it is a slice plus a rotation), so the class is
//    read on every face, not only on the face the DR-Xs ends on;
//  - the RZP-Xs: the last quarter turn off the b' axis before the trigger on each side,
//    showing the same class, so only moves that keep the class come between;
//  - the slice EO: the last quarter turn on the e axis before the RZP-Xs on each side
//    (a half turn on that axis right before it is moved after it, as for the EO of the
//    DR routes), or an earlier one when every later e-axis quarter turn keeps the slice
//    EO (an EO-altering RZP move), with the four d-slice edges uniform there and at the
//    RZP-Xs.
// Besides the DR triggers, the DR-Xs ones that turn the e axis are allowed (F R F, the
// sledge, B U' B' R, and the 7c8e ones); their class is read the same way.
const XS_FE_TRIGGERS = ['F R F', "F' R F", "R' F R F'", "B U' B' R", "F R U' L",
                        'R F2 R U R L', 'R U2 R U R L', 'R U L2 D R L', 'R D F2 D B F'];
const XS_FE_CLASS = XS_FE_TRIGGERS.map(t => {
  const m = D.drmFe(C.applySeq(C.initState(), C.invertSeq(t.split(' '))), 0, 0);
  return m.c + 'c' + m.e + 'e';
});
const XS_CACHE = {};
// spelling -> set of RZP-Xs classes, for the enabled DR triggers and DR-Xs triggers
function xsTriggerMap(trg, feTrg){
  const key = (trg ? trg.map(x => x ? 1 : 0).join('') : 'all') + '|'
            + (feTrg ? feTrg.map(x => x ? 1 : 0).join('') : 'all');
  if(XS_CACHE[key]) return XS_CACHE[key];
  const map = new Map();
  const add = (t, cls) => {
    const base = t.split(' ');
    for(const sy of SYMS){
      const mv = base.map(m => { let amt = C.MOVE_AMT[m];
        if(sy.mirror && amt !== 2) amt = 4 - amt; return C.mkMove(sy.map[m[0]], amt); });
      for(const f of commutedForms(mv)){
        const s = map.get(f); if(!s) map.set(f, new Set([cls])); else s.add(cls); }
    }
  };
  TRIGGERS.forEach((grp, gi) => { if(trg && !trg[gi]) return; for(const t of grp) add(t, TRIGGER_DRM[gi]); });
  // the DR triggers are listed with every direction; the DR-Xs ones get theirs here
  XS_FE_TRIGGERS.forEach((t, i) => { if(feTrg && !feTrg[i]) return;
    for(const f of dirForms(t.split(' '))) add(f.join(' '), XS_FE_CLASS[i]); });
  const lens = [...new Set([...map.keys()].map(k => k.split(' ').length))].sort((a, b) => b - a);
  return (XS_CACHE[key] = { map, lens });
}
const XS_SLICE = ['E', 'M', 'S'];
// seoNiss: the slice EO may use both sides; rzpNiss: the RZP-Xs may add moves on both
// sides; drStep: the DR-Xs limit counts the moves after the RZP-Xs (drS, by family)
const XS_DEF = { seo: 2, rzpStep: true, rzp: 4, rzpS: 2, trg: null, feTrg: null,
                 seoNiss: true, rzpNiss: false, drStep: false, drS: null,
                 seoNissLim: null, seoMisLim: null };
// the slice EO's own limit: seoNissLim replaces seo for a slice EO using both sides,
// seoMisLim for a misoriented one (4s); one that is both must keep to both
function seoFits(L, eo, ep2, mis){
  let lim = L.seo;
  const caps = [];
  if(L.seoNissLim != null && ep2[0] && ep2[1]) caps.push(L.seoNissLim);
  if(L.seoMisLim != null && mis) caps.push(L.seoMisLim);
  if(caps.length) lim = Math.min(...caps);
  return eo <= lim;
}
// pieces outside the d slice that are flipped on axis e (the Y of EO-XsYd)
function xsY(st, d, e){
  let n = 0;
  for(let p = 0; p < 12; p++) if(!C.IN_SLICE[d][st.ep[p]] && st.eo[e][p]) n++;
  return n;
}
// A DR-Xs whose moves already pass through a genuine DR (some of its normal moves with some of
// its inverse ones) is only a DR played on: it is not a DR-Xs solution.  Kept on the row.
function viaDR(x, scramble){
  if(x.__vd !== undefined) return x.__vd;
  // every point of a side: after each move, and (two opposite faces commute) after the second
  // of a pair alone
  const cuts = q => { const o = [[]];
    q.forEach((m, k) => { if(k && C.FACE_AXIS[q[k - 1][0]] === C.FACE_AXIS[m[0]]) o.push(q.slice(0, k - 1).concat([m])); o.push(q.slice(0, k + 1)); });
    return o; };
  const X0 = C.applySeq(C.initState(), C.parseScramble(scramble));
  const P = cuts(x.nm).map(q => C.applySeq(X0, q)), Q = cuts(x.im).map(q => S.invert(C.applySeq(C.initState(), q)));
  for(const p of P) for(const q of Q) if(W.anyDR(S.compose(q, p)) >= 0) return (x.__vd = true);
  return (x.__vd = false);
}
function xsRead(x, scramble, lim){
  const r = xsRead0(x, scramble, lim);
  return r && !viaDR(x, scramble) ? r : null;
}
function xsRead0(x, scramble, lim){
  // (two opposite quarter turns too: a slice EO of one move can be either of R L)
  const T = xsTriggerMap((lim || {}).trg, (lim || {}).feTrg);
  return bestOrder(x.nm, x.im, (k, m) => T.map.has(k) || C.MOVE_AMT[m] !== 2, (nm, im) => xsReadAs({ ...x, nm, im }, scramble, lim), r => [r.eo, r.rzp]);
}
function xsReadAs(x, scramble, lim){
  const L = Object.assign({}, XS_DEF, lim || {});
  const type = FE_TYPES[x.goal] || x.type;
  if(!type) return null;
  const X0 = C.applySeq(C.initState(), C.parseScramble(scramble));
  const T = xsTriggerMap(L.trg, L.feTrg);
  let best = null;
  for(const f of ['n', 'i']){
    const Xf = f === 'n' ? X0 : S.invert(X0);
    const A0 = f === 'n' ? x.nm : x.im, B0 = f === 'n' ? x.im : x.nm;
    const memo = new Map();
    const stAt = (A, B, a, b) => {
      const k = A.join(' ') + '|' + B.join(' ') + '|' + a + ',' + b;
      let v = memo.get(k);
      if(!v){ v = cutState(Xf, A, a, B, b);
              memo.set(k, v); }
      return v;
    };
    const end = stAt(A0, B0, A0.length, B0.length);
    // every (d, e, b) the end state is this DR-Xs type on
    const reads = [];
    for(let d = 0; d < 3; d++) for(let e = 0; e < 3; e++){
      if(e === d) continue;
      for(let b = 0; b < 3; b++){ const c = P.classifyFor(end, d, e, b); if(c && c.type === type) reads.push({ d, e, b }); }
    }
    if(!reads.length) continue;
    const lastOff = (seq, upto, ax) => {
      for(let k = upto - 1; k >= 0; k--) if(C.MOVE_AMT[seq[k]] !== 2 && C.FACE_AXIS[seq[k][0]] !== ax) return k + 1;
      return 0;
    };
    // end positions of the quarter turns on the given axes
    const qtsOn = (seq, upto, axes) => { const o = [];
      for(let k = 0; k < upto; k++) if(C.MOVE_AMT[seq[k]] !== 2 && axes.includes(C.FACE_AXIS[seq[k][0]])) o.push(k + 1);
      return o; };
    // the slice EO boundary before rp: the latest move that can change the slice EO on each
    // side by default, an earlier one when the later ones all keep it.  After the scramble
    // only e-axis quarter turns can; before it (premoves) quarter turns on both axes other
    // than d can.  A half turn on the same axis right before the slice EO's last quarter
    // turn is written after it, so the slice EO ends on its quarter turn.
    const seoEnd = (d, e, rp) => {
      const c = 3 - d - e;
      const qa = [0].concat(qtsOn(A0, rp[0], [e])), qb = [0].concat(qtsOn(B0, rp[1], [e, c]));
      const cands = [];
      for(const i of qa) for(const j of qb) cands.push([i, j]);
      cands.sort((u, v) => (u[0] + u[1]) - (v[0] + v[1]));
      if(!L.seoNiss) for(let k = cands.length - 1; k >= 0; k--) if(cands[k][0] && cands[k][1]) cands.splice(k, 1);
      let ep = null;
      for(const [i, j] of cands){
        if(!FE.sEO(stAt(A0, B0, i, j), d, e)) continue;
        let ok = true;
        for(const k of qa) if(ok && k > i && !FE.sEO(stAt(A0, B0, k, j), d, e)) ok = false;
        for(const k of qb) if(ok && k > j && !FE.sEO(stAt(A0, B0, rp[0], k), d, e)) ok = false;
        if(ok){ ep = [i, j]; break; }
      }
      if(!ep) return null;
      const axAt = (seq, p) => C.FACE_AXIS[seq[p - 1][0]];
      const A = ep[0] ? rotateStage(A0, axAt(A0, ep[0]), ep[0]) : A0;
      const B = ep[1] ? rotateStage(B0, axAt(B0, ep[1]), ep[1]) : B0;
      const ep2 = [ep[0] ? Math.max(0, lastQT(A, axAt(A0, ep[0]), ep[0])) : 0,
                   ep[1] ? Math.max(0, lastQT(B, axAt(B0, ep[1]), ep[1])) : 0];
      return { A, B, ep2 };
    };
    // RZP-Xs off: Slice EO -> DR-Xs, the slice EO read before the whole solution
    if(L.rzpOn === false){
      for(const { d, e, b } of reads){
        const rp = [A0.length, B0.length];
        if(!FE.sEO(end, d, e)) continue;
        const se = seoEnd(d, e, rp);
        if(!se) continue;
        const { A, B, ep2 } = se, eo = ep2[0] + ep2[1];
        if(!seoFits(L, eo, ep2, FE.sEO(stAt(A, B, ep2[0], ep2[1]), d, e) < 0)) continue;
        if(!L.seoNiss && ep2[0] && ep2[1]) continue;
        if(L.drStep && L.drS && L.drS[x.goal] != null && A0.length + B0.length - eo > L.drS[x.goal]) continue;
        const sEOst = stAt(A, B, ep2[0], ep2[1]);
        const r = { f, d, e, b, A, B, ep: ep2, rp: [A.length, B.length], eo, rzp: eo, noRzp: true,
                    mis: FE.sEO(sEOst, d, e) < 0, Y: xsY(sEOst, d, e) };
        if(!best || r.eo < best.eo) best = r;
      }
      continue;
    }
    for(const { d, e, b } of reads){
      for(const side of [0, 1]){
        const seq = side ? B0 : A0;
        for(const Ln of T.lens){
          if(Ln > seq.length) continue;
          const cl = T.map.get(seq.slice(seq.length - Ln).join(' '));
          if(!cl) continue;
          const cut = side ? [A0.length, B0.length - Ln] : [A0.length - Ln, B0.length];
          for(let b2 = 0; b2 < 3; b2++){
            const m = D.drmFe(stAt(A0, B0, cut[0], cut[1]), d, b2), want = m.c + 'c' + m.e + 'e';
            if(want === '0c0e' || !cl.has(want)) continue;
            // Moves that keep the RZP-Xs class: half turns, and quarter turns on the build
            // axis after the scramble - but before it (premoves) the colour axis takes that
            // role when the build is shifted (b' != d); inverting swaps the two axes.
            const freeB = b2 === d ? b2 : d;
            const rp = [lastOff(A0, cut[0], b2), lastOff(B0, cut[1], freeB)];
            const mr = D.drmFe(stAt(A0, B0, rp[0], rp[1]), d, b2);
            if(mr.c + 'c' + mr.e + 'e' !== want) continue;
            if(rp[0] < A0.length && rp[1] < B0.length) continue;    // the DR-Xs step is played on one side
            if(!FE.sEO(stAt(A0, B0, rp[0], rp[1]), d, e)) continue;
            // the slice EO boundary: the latest move that can change the slice EO on each
            // side by default, an earlier one when the later ones all keep it.  After the
            // scramble only e-axis quarter turns can; before it (premoves) quarter turns on
            // both axes other than d can.
            const c = 3 - d - e;
            const qa = [0].concat(qtsOn(A0, rp[0], [e])), qb = [0].concat(qtsOn(B0, rp[1], [e, c]));
            const cands = [];
            for(const i of qa) for(const j of qb) cands.push([i, j]);
            cands.sort((u, v) => (u[0] + u[1]) - (v[0] + v[1]));
            if(!L.seoNiss) for(let k = cands.length - 1; k >= 0; k--) if(cands[k][0] && cands[k][1]) cands.splice(k, 1);
            let ep = null;
            for(const [i, j] of cands){
              if(!FE.sEO(stAt(A0, B0, i, j), d, e)) continue;
              let ok = true;
              for(const k of qa) if(ok && k > i && !FE.sEO(stAt(A0, B0, k, j), d, e)) ok = false;
              for(const k of qb) if(ok && k > j && !FE.sEO(stAt(A0, B0, rp[0], k), d, e)) ok = false;
              if(ok){ ep = [i, j]; break; }
            }
            if(!ep) continue;
            // a half turn on the same axis right before the slice EO's last quarter turn is
            // written after it, so the slice EO ends on its quarter turn
            const axAt = (seq, p) => C.FACE_AXIS[seq[p - 1][0]];
            const A = ep[0] ? rotateStage(A0, axAt(A0, ep[0]), ep[0]) : A0;
            const B = ep[1] ? rotateStage(B0, axAt(B0, ep[1]), ep[1]) : B0;
            const ep2 = [ep[0] ? Math.max(0, lastQT(A, axAt(A0, ep[0]), ep[0])) : 0,
                         ep[1] ? Math.max(0, lastQT(B, axAt(B0, ep[1]), ep[1])) : 0];
            const eo = ep2[0] + ep2[1], rz = rp[0] + rp[1];
            if(!seoFits(L, eo, ep2, FE.sEO(stAt(A, B, ep2[0], ep2[1]), d, e) < 0)) continue;
            if(!L.seoNiss && ep2[0] && ep2[1]) continue;
            if(L.rzpStep ? rz - eo > rzL(L.rzpDrm, want, L.rzpS) : rz > rzL(L.rzpDrm, want, L.rzp)) continue;
            if(!L.rzpNiss && rp[0] > ep2[0] && rp[1] > ep2[1]) continue;
            if(L.drStep && L.drS && L.drS[x.goal] != null
               && A0.length + B0.length - rz > L.drS[x.goal]) continue;
            const sEOst = stAt(A, B, ep2[0], ep2[1]);
            const r = { f, d, e, b, b2, freeB, A, B, ep: ep2, rp, cut, cls: want, trig: seq.slice(seq.length - Ln).join(' '),
                        trigSide: side, eo, rzp: rz, mis: FE.sEO(sEOst, d, e) < 0, Y: xsY(sEOst, d, e) };
            if(!best || r.eo < best.eo || (r.eo === best.eo && (r.rzp < best.rzp
               || (r.rzp === best.rzp && Ln > best.trig.split(' ').length)))) best = r;
          }
        }
      }
    }
  }
  if(!best) return null;
  // back to the written sides: in the inverse frame A is the inverse side
  const nm = best.f === 'n' ? best.A : best.B, im = best.f === 'n' ? best.B : best.A;
  const pos = p => best.f === 'n' ? p : [p[1], p[0]];
  const seg = (a, b) => {
    const n = nm.slice(a[0], b[0]).join(' '), i = im.slice(a[1], b[1]).join(' ');
    return [n, i ? '(' + i + ')' : ''].filter(Boolean).join(' ') || '.';
  };
  const E = pos(best.ep), R = pos(best.rp), Z = [nm.length, im.length];
  // the slice EO is written in EO-XsYd form: 0s (or 4s when misoriented) and the bad
  // DR-layer edges Y, which decide the X of the DR-Xs (see the DR-Xs laws); the last line
  // is the DR-Xs, labelled by the caller
  const seoLine = [seg([0, 0], E), 'sEO ' + (best.mis ? 4 : 0) + 's' + best.Y + 'd (' + AX[best.e] + ', '
                   + XS_SLICE[best.d] + '-slice)', best.eo];
  return { ...best, nm, im,
    lines: best.noRzp ? [seoLine, [seg(E, Z), null, nm.length + im.length]]
                      : [seoLine, [seg(E, R), 'RZP-Xs ' + best.cls, best.rzp], [seg(R, Z), null, nm.length + im.length]] };
}
function feReading(st, type){
  for(let d = 0; d < 3; d++) for(let e = 0; e < 3; e++){
    if(e === d) continue;
    for(let b = 0; b < 3; b++){
      const c = P.classifyFor(st, d, e, b);
      if(c && c.type === type) return { d, e, b };
    }
  }
  return null;
}
// most moves a side's end can lose against the finish that follows it: its last block
// on one axis, a quarter turn merging (1), a half turn cancelling (2); a block of half
// turns only could cancel on past it, so it gets no bound
function feSave(seq){
  if(!seq.length) return 0;
  const ax = C.FACE_AXIS[seq[seq.length - 1][0]]; let v = 0, qt = false;
  for(let k = seq.length - 1; k >= 0 && C.FACE_AXIS[seq[k][0]] === ax; k--){
    if(C.MOVE_AMT[seq[k]] === 2) v += 2; else { v += 1; qt = true; } }
  return qt ? v : 99;
}
// ---- the exact optimum of a DR-Xs row needs a bound on (rest of fix + finish) ----
// The fewest moves that solve the corners alone (any of the 18 moves; 40320 x 2187 =
// 88 million states, about 7 s and 88 MB, built on first use): whatever the rest of the
// fix and the finish are, together they solve the corners of the state they start from.
let CDIST = null, CPM = null, CTM = null;
const FACT8 = [1, 1, 2, 6, 24, 120, 720, 5040, 40320];
function cpIdx(p){ let r = 0; for(let i = 0; i < 8; i++){ let c = 0; for(let j = i + 1; j < 8; j++) if(p[j] < p[i]) c++; r += c * FACT8[7 - i]; } return r; }
function ctIdx(o){ let r = 0; for(let i = 0; i < 7; i++) r = r * 3 + o[i]; return r; }
function buildCDist(){
  if(CDIST) return CDIST;
  const NM = MOVES.length;
  CPM = new Uint16Array(40320 * NM); CTM = new Uint16Array(2187 * NM);
  const st = C.initState();
  for(let r = 0; r < 40320; r++){
    const a = [0, 1, 2, 3, 4, 5, 6, 7], p = []; let q = r;
    for(let i = 0; i < 8; i++){ const f = FACT8[7 - i], k = Math.floor(q / f); q %= f; p.push(a.splice(k, 1)[0]); }
    const s0 = C.initState(); for(let i = 0; i < 8; i++) s0.cp[i] = p[i];
    for(let m = 0; m < NM; m++) CPM[r * NM + m] = cpIdx(C.applyMove(s0, MOVES[m]).cp);
  }
  for(let r = 0; r < 2187; r++){
    const s0 = C.initState(); let q = r, sum = 0;
    for(let i = 6; i >= 0; i--){ s0.co[i] = q % 3; q = Math.floor(q / 3); sum += s0.co[i]; }
    s0.co[7] = (3 - sum % 3) % 3;
    for(let m = 0; m < NM; m++) CTM[r * NM + m] = ctIdx(C.applyMove(s0, MOVES[m]).co);
  }
  const N = 40320 * 2187, D = new Uint8Array(N).fill(255);
  D[cpIdx(st.cp) * 2187 + ctIdx(st.co)] = 0;
  for(let d = 0, more = true; more; d++){
    more = false;
    for(let i = 0; i < N; i++){
      if(D[i] !== d) continue;
      const pp = (i / 2187) | 0, tw = i - pp * 2187;
      for(let m = 0; m < NM; m++){
        const j = CPM[pp * NM + m] * 2187 + CTM[tw * NM + m];
        if(D[j] === 255){ D[j] = d + 1; more = true; }
      }
    }
  }
  return (CDIST = D);
}
const cornerDist = st => CDIST[cpIdx(st.cp) * 2187 + ctIdx(st.co)];

// How far the slice fix may go (the DR-Xs settings):
//   { mode: 'len', len }            fixes of at most len moves
//   { mode: 'plus', plus, sep }     the shortest fix + plus; sep: each side its own shortest
//   { mode: 'none' }                no limit: the row's optimum through any fix
const FX_DEF = { mode: 'plus', plus: 2, sep: true, len: 7 };
// The slice fixes of a row and a lower bound on each one's total, cached on the row: the
// fixes are cheap next to the optimal finishes, so a caller that finishes many rows reads
// every row's bound first and finishes the hopeful ones first.  Every fix within the
// limit is enumerated (nothing is kept back), one per DR state at its shortest.
function fePool(x, scramble, goal, fx = FX_DEF){
  const fk = scramble + '|' + JSON.stringify(fx);
  if(x.__fp && x.__fp.key === fk) return x.__fp;
  return poolMemo(scramble, 'f|' + (goal || x.goal) + '|' + rowKey(x) + '|' + fk, () => fePoolMake(x, scramble, goal, fx, fk));
}
function fePoolMake(x, scramble, goal, fx, fk){
  const type = FE_TYPES[goal || x.goal];
  const X = C.applySeq(C.initState(), C.parseScramble(scramble));
  const Z = frameNode(X, x.nm, x.im);
  const sidesOf = Z => { const r = [];
    for(const onI of [false, true]){
      const st = onI ? S.invert(Z) : Z;
      const rd = type && feReading(st, type);
      if(rd) r.push({ onI, st, rd });
    }
    return r; };
  const sides = sidesOf(Z);
  const collect = (sd, maxCost) => {
    const cand = [], seen = new Map();
    DR.feScanAll(sd.st, sd.rd.e, sd.rd.b, type, sd.rd.d, maxCost, (seq, axis, len, dom) => {
      const z = S.fdCoords(dom), key = S.dkey(z) * 3 + axis;
      const old = seen.get(key);
      if(old !== undefined && cand[old].len <= len) return;
      if(old !== undefined){ cand[old] = { seq, axis, len, z }; return; }
      seen.set(key, cand.length); cand.push({ seq, axis, len, z });
    }, DR.NO_CUT);
    return cand;
  };
  const FIX_TOP = 12;                     // the shortest fix is looked for this far at most
  // the fixes of each side of a row (the row itself, or with half turns on its last blocks)
  const fixesOf = sides => {
    const lists = new Map();
    if(fx.mode === 'len'){
      for(const sd of sides) lists.set(sd, collect(sd, fx.len));
      return lists;
    }
    // 'plus', and the start of 'none' (its exact pass comes in feFinish): the shortest
    // fix of each side, by depth
    const plus = fx.mode === 'plus' ? fx.plus : 2, sep = fx.mode === 'plus' ? fx.sep : true;
    const mins = new Map();
    for(const sd of sides){
      for(let L = 2; L <= FIX_TOP; L++){
        const c = collect(sd, L);
        if(c.length){ mins.set(sd, L); lists.set(sd, c); break; }
      }
    }
    const all = [...mins.values()], gmin = all.length ? Math.min(...all) : 99;
    for(const sd of sides){
      if(!mins.has(sd)) continue;
      const top = (sep ? mins.get(sd) : gmin) + plus;
      if(top < mins.get(sd)) { lists.delete(sd); continue; }   // past its own shortest
      if(top > mins.get(sd)) lists.set(sd, collect(sd, top));
    }
    return lists;
  };
  // Every way the last block of each side can turn: a half turn on a face of it (F for F')
  // keeps the DR-Xs and every stage before it, and gives the finish another start, as for
  // the DR rows.  A half turn on the other side changes no fix (it is played before them).
  // (one side's limit may hang on the other side's shortest fix: then each pair is read)
  const pairs = fx.mode === 'plus' && !fx.sep;
  const pool = [], at = new Map();
  const VN = blockVariants(x.nm, -1), VI = blockVariants(x.im, -1), memo = new Map();
  for(const vn of VN) for(const vi of VI){
    const row = { nm: vn.seq, im: vi.seq, en: vn.ed, ei: vi.ed };
    const own = !vn.ed.length && !vi.ed.length;
    const sd2 = own ? sides : sidesOf(frameNode(X, row.nm, row.im));
    if(sd2.length !== sides.length) continue;
    for(const sd of sd2){
      const k = sd.onI ? 'i' + VI.indexOf(vi) : 'n' + VN.indexOf(vn);
      const mk = pairs ? VN.indexOf(vn) + '|' + VI.indexOf(vi) + k : k;
      if(!memo.has(mk)){ const l = fixesOf(pairs ? sd2 : [sd]); memo.set(mk, l.get(sd) || null); }
      const cand = memo.get(mk);
      if(!cand) continue;
      for(const c of cand){
        const e = feEntry(row, sd.onI, c, pool.length, pairs);
        // one entry per DR and quarter turns used, at its shortest (the row as it is first)
        const key = (S.dkey(e.z) * 32 + (qtAx(c.seq, c.axis) & 31)) * 6 + c.axis * 2 + (sd.onI ? 1 : 0);
        const o = at.get(key);
        if(o === undefined){ at.set(key, pool.length); pool.push(e); }
        else if(e.base < pool[o].base){ e.k = pool[o].k; pool[o] = e; }
      }
    }
  }
  pool.sort((u, v) => u.lb - v.lb || u.k - v.k);
  return (x.__fp = { key: fk, X, Z, sides, type, pool, lb: pool.length ? pool[0].lb : 99 });
}
// one fix as a finishing candidate: its DR, the moves so far and a bound on the total
// QT limits "from the DR type" (qt.__from, DR-Xs, pseudo DR, DR-0cXe): the quarter turns
// of every DR move from the DR-type state on (the DR moves before its special part - the
// slice of a slice fix, the layer turns to a DR, the DR-0cXe trigger - and the finish)
// are held to the limit of the DR type's own subset (htrOf: corners and bad edges).
// qtCapType: that limit; qtAx: the quarter turns of a sequence on axis ax, counted like
// qtOf (two opposite faces in a row are 0, whichever way they turn).
function qtCapType(h, qt){
  if(!qt || !h || !h.name) return Infinity;
  const n = h.name, e = h.edges;
  const m = qtLook(qt, n, e);
  if(m !== 'min' && m !== 'p2') return Infinity;
  const lb = n === '0c0' ? (e === 0 ? 0 : 2) : n === '4a1' ? (e === 4 ? 1 : 3) : +n[n.length - 1];
  return lb + (m === 'p2' ? 2 : 0);
}
function qtAx(seq, ax){
  let q = 0, pv = null;
  for(const m of seq){
    const f = m[0];
    if(C.FACE_AXIS[f] === ax && C.MOVE_AMT[m] !== 2)
      q += (pv && pv[0] !== f && C.FACE_AXIS[pv[0]] === ax && C.MOVE_AMT[pv] !== 2) ? -1 : 1;
    pv = m;
  }
  return q;
}
// (x: the row's moves, with the half turns of en / ei on its last blocks).  Lists of them run
// to tens of thousands, so an entry holds numbers: z, its DR's finish coordinates (S.fdCoords,
// as seen from the normal side), worked out from the fix's own (c.z, on the fix's side): a half
// turn on the other side is a turn of the inverse (whole: c.z has it already)
function feEntry(x, onI, c, k, whole){
  let z = c.z; const ed = whole ? null : onI ? x.en : x.ei;
  const q = onI ? x.im : x.nm, r = onI ? x.nm : x.im;
  if(ed && ed.length){ z = S.dinvC(z); for(const { f } of ed) z = S.dturn(z, f + '2', c.axis); if(!onI) z = S.dinvC(z); }
  else if(onI) z = S.dinvC(z);
  // the moves so far, less what each side's end can still lose against the finish: nothing
  // with its last block off the DR axis, as the finish meets it with half turns only and every
  // such turn of the fix or of the row's last block is an entry of its own
  // (a setup's last turn and a slice of half turns can cancel inside the fix too: L2 R2 L2)
  if(c.own === undefined) c.own = reduce(c.seq).length < c.seq.length;
  const joint = c.own || c.seq.length && q.length && C.FACE_AXIS[c.seq[0][0]] === C.FACE_AXIS[q[q.length - 1][0]];
  const sq = joint ? reduce(q.concat(c.seq)) : null, n1 = sq ? sq.length : q.length + c.seq.length;
  const sav = w => w.length && C.FACE_AXIS[w[w.length - 1][0]] !== c.axis ? 0 : feSave(w);
  const base = n1 + r.length - sav(sq || (c.seq.length ? c.seq : q)) - sav(r);
  return { row: x, onI, c, z, base, lb: base + S.finH(z[0], z[1], z[2]), k };
}
// cap: only a total of at most cap is wanted (the caller's best so far + 1); a row that
// cannot get there gives null.  The rows that can are finished exactly as before.
function feFinish(x, scramble, goal, fx = FX_DEF, qt = null, cap = Infinity, brk = null){
  if(x.__ff !== undefined) return x.__ff;
  // DR-breaking finishes can beat the DR-move bound by a little (BRK_SL), as in the DR tab:
  // the DR-move finish is looked for up to the cap + BRK_SL, then its DR gets a breaking one
  const SL = brk && (brk.h1 || brk.ax || brk.h2) ? BRK_SL : 0;
  const cap0 = cap; cap = cap + SL;
  const P0 = fePool(x, scramble, goal, fx);
  const { X } = P0;
  let best = null;
  const capT = qt && qt.__from ? qtCapType(htrOf(frameNode(X, x.nm, x.im), x.axis || 0), qt) : null;
  // The finish is an optimal one, so the candidates go in order of a lower bound on their
  // total; one that cannot beat the best so far is dropped on that bound, then on its
  // exact finish length, before it is routed.
  const run = pool => { let iE = 0;
  for(const e of pool){
    prSet(iE++ / pool.length);
    const { onI, c, z, row } = e, fixN = onI ? [] : c.seq, fixI = onI ? c.seq : [];
    // from the DR-Xs: the slice fix's DR moves use part of the limit (its slices do not)
    const qc = capT != null ? capT - qtAx(c.seq, c.axis) : S.qtCapC(z[0], z[1], qt);
    if(qc < 0) continue;
    let fl = -1;
    if(e.lb > cap) break;
    if(best && e.lb >= best.total) break;
    // only a finish that can still beat the best (and stay within the cap) is worth finding
    const top = Math.min(best ? best.total - 1 : Infinity, cap) - e.base;
    if(top < Infinity){
      fl = S.finLenC(z[0], z[1], z[2], top, qc);
      if(fl < 0) continue;
    }
    {
      const drSt = frameNode(X, row.nm.concat(fixN), row.im.concat(fixI));
      const r = S.htrFinish(S.toDomino(drSt, c.axis), 4, 300, fl, qc);
      if(!r) continue;
      const hn = S.fromDomino(r.nm, c.axis), hi = S.fromDomino(r.im, c.axis),
            hfin = S.fromDomino(r.fin, c.axis);
      const lin = reduce(row.nm.concat(fixN, hn, hfin, C.invertSeq(hi),
                                     C.invertSeq(fixI), C.invertSeq(row.im)));
      if(best && lin.length >= best.total) continue;
      // the linear solution has to solve the scramble
      const chk = C.applySeq(X, lin);
      let ok = true;
      for(let q = 0; q < 12 && ok; q++) if(chk.ep[q] !== q || chk.eo[0][q]) ok = false;
      for(let q = 0; q < 8 && ok; q++) if(chk.cp[q] !== q || chk.co[q] !== 0) ok = false;
      if(!ok) continue;
      const drLen = reduce(row.nm.concat(fixN)).length + reduce(row.im.concat(fixI)).length;
      best = { total: lin.length, lin, row, onI, fix: c.seq, fix0: c.seq, drLen, axis: c.axis,
               sub: htrOf(drSt, c.axis), hf: { nm: hn, im: hi, fin: hfin, htr: r.htr }, ent: e, qc, fl: r.nm.length + r.im.length + r.fin.length };
    }
  } };
  run(P0.pool);
  const extra = [];
  // No limit: every fix that can still beat the best (or reach the cap), whatever its
  // length.  A branch stops when even its corners cannot be solved in time: the moves so
  // far + the corner distance of the state it has reached, less what the joints can
  // cancel (the row's last block against the fix, 2 a move, at most 2 on the slice against
  // the finish (a slice move never cancels outright, or the state before it was a DR
  // already), and the other side's last block against the finish).
  if(fx.mode === 'none'){
    const T = Math.min(best ? best.total - 1 : Infinity, cap);
    if(T < Infinity){
      buildCDist();
      const blk = seq => { if(!seq.length) return 0; const ax = C.FACE_AXIS[seq[seq.length - 1][0]];
        let n = 0; for(let k = seq.length - 1; k >= 0 && C.FACE_AXIS[seq[k][0]] === ax; k--) n++; return n; };
      for(const sd of P0.sides){
        const A = sd.onI ? x.im : x.nm, B = sd.onI ? x.nm : x.im;
        const fixed = A.length + B.length - 2 * blk(A) - 2 - 2 * blk(B);
        const seen = new Map();
        DR.feScanAll(sd.st, sd.rd.e, sd.rd.b, P0.type, sd.rd.d, T - fixed, (seq, axis, len, dom) => {
          const z = S.fdCoords(dom), key = S.dkey(z) * 3 + axis;
          const old = seen.get(key);
          if(old !== undefined && old <= len) return;
          seen.set(key, len);
          const e = feEntry(x, sd.onI, { seq, axis, len, z }, extra.length);
          if(e.lb <= T) extra.push(e);
        }, (st, cost) => fixed + cost + cornerDist(st) > T);
      }
      extra.sort((u, v) => u.lb - v.lb || u.k - v.k);
      run(extra);
    }
  }
  // DR-breaking on the DR of the best DR-move finish (looking at every fix's DR, as the DR tab
  // does with its few twins, takes minutes here: thousands of fixes come that close)
  if(SL && best && best.ent){
    const { onI, c, row } = best.ent;
    const nm2 = row.nm.concat(onI ? [] : c.seq), im2 = row.im.concat(onI ? c.seq : []), drSt = frameNode(X, nm2, im2), dom = S.toDomino(drSt, c.axis);
    const bb = brkFamily(X, nm2, im2, dom, c.axis, best.fl, best.total - 1, brk, best.qc);
    if(bb) best = { total: bb.total, lin: bb.b.lin, row, onI, fix: c.seq, fix0: c.seq,
                    drLen: reduce(nm2).length + reduce(im2).length, axis: c.axis, sub: htrOf(drSt, c.axis), hf: bb.hf };
  }
  if(best){ delete best.ent; delete best.qc; delete best.fl; }
  if(best){
    // An HTR move on the side of the fix that lands on the fix's last face (F B' then F2)
    // is folded into the fix: F B' F2 is the slice F' B', the DR it reaches is just as
    // much a DR (the HTR move is a DR move), and the lines then add up move for move.
    {
      const fix = best.fix.slice(), h = best.hf.brk ? [] : best.onI ? best.hf.im : best.hf.nm;
      const opp = { U:'D', D:'U', R:'L', L:'R', F:'B', B:'F' };
      while(h.length && fix.length){
        const m = h[0], n = fix.length;
        let k = -1;
        if(fix[n - 1][0] === m[0]) k = n - 1;
        else if(n >= 2 && fix[n - 1][0] === opp[m[0]] && fix[n - 2][0] === m[0]) k = n - 2;
        if(k < 0) break;
        const t = (C.MOVE_AMT[fix[k]] + C.MOVE_AMT[m]) % 4;
        if(t) fix[k] = C.mkMove(m[0], t); else fix.splice(k, 1);
        h.shift();
      }
      if(fix.length !== best.fix.length || fix.some((m, i) => m !== best.fix[i])){
        best.fix = fix;
        const fixN = best.onI ? [] : fix, fixI = best.onI ? fix : [];
        const { nm, im } = best.row;
        best.drLen = reduce(nm.concat(fixN)).length + reduce(im.concat(fixI)).length;
        best.sub = htrOf(frameNode(X, nm.concat(fixN), im.concat(fixI)), best.axis);
      }
    }
    // written like the DR tab: the shorter HTR side first, the finish on the longer side;
    // with no HTR moves the finish stays on the side of the slice fix
    const par = a => a.length ? '(' + a.join(' ') + ')' : '';
    best.fixText = best.onI ? par(best.fix) : best.fix.join(' ');
    const fw = finWriteB(best.hf, best.onI);
    best.finText = fw.finText; best.htrText = fw.htrText; best.restText = fw.restText;
    best.htrMoves = htrAdd(best.row.nm.concat(best.onI ? [] : best.fix), best.row.im.concat(best.onI ? best.fix : []), fw);
    if(best.hf.brk) best.brk = best.hf.brk.type;
  }
  x.__ff = best;
  delete x.__fp;
  return best;
}

// A finish kept from finishing settings at least as wide as these (fx and qt that allow
// every fix and finish these do): being optimal among more, it is optimal among these too,
// as long as these still allow it - its fix (as the pool had it, before an HTR move was
// folded in) is among these fixes, and the quarter-turn cap of its DR is the same.
// the printed lines of a row with its finish's half turns on the last blocks (feFinish's row)
function feLines(x, f, lines){
  const L = lines.map(l => l.slice()), r = f && f.row;
  if(r){ editLines(L, x.nm, r.en || [], false); editLines(L, x.im, r.ei || [], true); }
  return L;
}
function feStill(x, scramble, goal, fx, qt, qt0){
  const f = x.__ff; if(!f) return false;
  const P = fePool(x, scramble, goal, fx), fs = (f.fix0 || f.fix).join(' ');
  const e = P.pool.find(e => e.onI === f.onI && e.c.axis === f.axis && e.c.seq.join(' ') === fs
                               && (!f.row || (e.row.nm.join(' ') === f.row.nm.join(' ') && e.row.im.join(' ') === f.row.im.join(' '))));
  if(!!(qt && qt.__from) !== !!(qt0 && qt0.__from)) return false;
  if(qt && qt.__from){
    const h = htrOf(frameNode(P.X, x.nm, x.im), x.axis || 0);
    return !!e && qtCapType(h, qt) === qtCapType(h, qt0);
  }
  return !!e && S.qtCapC(e.z[0], e.z[1], qt) === S.qtCapC(e.z[0], e.z[1], qt0);
}

const PS_K = 4;
// pseudo DR's DR step setting ({ mode: 'len' | 'plus', len, plus }) as the layer part's
// moves for layer L: the layer turns take 4 moves (6 for layer FB-RL "R L F B R L")
const PSX_DEF = { mode: 'plus', len: 8, plus: 4 };
function psKOf(fx, L){
  const f = fx || PSX_DEF, q = PSEUDO_GEN[L] ? PSEUDO_GEN[L].split(' ').length : 4;
  return f.mode === 'len' ? Math.max(0, (f.len != null ? f.len : 8) - q) : (f.plus != null ? f.plus : PS_K);
}
// candidates kept from the EO-first search: all of them (a cap of 3000 dropped the longer
// roots' candidates, so with EO 5 a better route could be lost; the settings' range is
// searched in full)
const PS_CAND_MAX = Infinity;
// ---- pseudo DR reached through an EO ----
// A pseudo DR (colour a, layer L) shows a normal EO on axis 3-a-L and an EO-0s8d on axis L
// when L != a; when L == a it has no normal EO, only an EO-0s8d around slice a on both
// other axes.  The route is searched in that order: every EO and EO-0s8d of up to the EO
// limit (NISS splits allowed), then the pseudo DR from it on one side without a quarter
// turn on the EO axis - so the EO flags stay as they are, exactly as in EO -> DR.
const CANON_SEQ = {};
function canonSeqs(E){
  if(CANON_SEQ[E]) return CANON_SEQ[E];
  const OPPF = { U:'D', D:'U', R:'L', L:'R', F:'B', B:'F' };
  const by = [[[]]];
  for(let n = 1; n <= E; n++){
    const out = [];
    for(const sq of by[n - 1]){
      const lf = sq.length ? sq[sq.length - 1][0] : '';
      for(const m of C.MOVES){
        const f = m[0];
        if(f === lf || (lf && OPPF[lf] === f && f > lf)) continue;
        out.push(sq.concat([m]));
      }
    }
    by.push(out);
  }
  return (CANON_SEQ[E] = by);
}
function pseudoStaged(X0, lim, stageMax, totMax){
  // separate limits for the two EOs: lim.eoN / lim.nissN (normal EO), lim.eo0 / lim.niss0
  // (EO-0s8d); 'NISS during step' off means that EO uses one side only
  const LN = psLim(lim);
  // every EO up to the EO limit (5 is the slider's top; it was cut at 4 before, so with
  // EO 5 a one-sided 5-move EO, and the opposite-face pair EOs of 5 that EO 4 gets as
  // pairs, were left out).  Sequences of up to 4 moves are listed once; those of 5 are
  // made from them as they are needed (900 000 of them would not be kept).
  const E = Math.max(LN.eoN, LN.eo0), by = canonSeqs(Math.min(E, 4)), out = [], seen = new Set();
  const TOP = psEoTop(LN);
  const quarter = m => C.MOVE_AMT[m] !== 2, axOf = m => C.FACE_AXIS[m[0]];
  // One side's sequences are held as numbers: for each, the axis of its last move and, for
  // each EO axis, a 12-bit mask of the pieces it leaves flipped.  With the normal side's
  // pieces (from the scramble) and the inverse side's (from solved), the bad edges of the
  // cube with both sides done are just the bits in which the two masks differ.  A state is
  // only built for the few pairs that make an EO.
  const MV = mvNum(), BITS = new Uint8Array(4096);
  for(let m = 1; m < 4096; m++) BITS[m] = BITS[m >> 1] + (m & 1);
  const step = (ep, a, mk, b, k, ep2, a2, mk2, b2) => {        // one move on row a / b
    const { es, fl } = MV[k]; let x = mk[b], y = mk[b + 1], z = mk[b + 2];
    for(let p = 0; p < 12; p++){ const q = ep[a + es[p]]; if(ep2) ep2[a2 + p] = q;
      x ^= fl[0][p] << q; y ^= fl[1][p] << q; z ^= fl[2][p] << q; }
    mk2[b2] = x; mk2[b2 + 1] = y; mk2[b2 + 2] = z; };
  const rowOf = st => { const mk = new Uint16Array(3);
    for(let e = 0; e < 3; e++) for(let p = 0; p < 12; p++) mk[e] |= st.eo[e][p] << st.ep[p];
    return { ep: Int8Array.from(st.ep), mk }; };
  // (the sequences of a length come in the order of the ones they continue)
  const along = st0 => { const out = [rowOf(st0)];
    for(let n = 1; n < by.length; n++){ const L = by[n], P = by[n - 1], Q = out[n - 1], ep = new Int8Array(L.length * 12), mk = new Uint16Array(L.length * 3); let u = 0;
      for(let w = 0; w < L.length; w++){ const sq = L[w]; while(!P[u].every((m, i) => m === sq[i])) u++;
        step(Q.ep, u * 12, Q.mk, u * 3, MOVE_NO[sq[n - 1]], ep, w * 12, mk, w * 3); }
      out.push({ ep, mk }); }
    return out; };
  const rows = [along(X0), along(C.initState())], SIDE = {};
  // the sequences of one length that end on a quarter turn (a half turn cannot end an EO);
  // 5 moves: a 4-move one and one more
  const seqsOf = (len, inv) => {
    const key = len + (inv ? 'i' : 'n'); if(SIDE[key]) return SIDE[key];
    const T = rows[inv ? 1 : 0];
    if(len === 0) return (SIDE[key] = { n: 1, ax: [-1], mk: T[0].mk, seq: () => [] });
    const L = by[Math.min(len, 4)], ax = [], mk = [], from = [], last = [], t3 = new Uint16Array(3);
    if(len <= 4) L.forEach((sq, u) => { const m = sq[len - 1]; if(!quarter(m)) return;
      ax.push(axOf(m)); from.push(u); const M = T[len].mk; mk.push(M[u * 3], M[u * 3 + 1], M[u * 3 + 2]); });
    else for(let u = 0; u < L.length; u++){ const lf = L[u][3][0];
      for(const m of C.MOVES){ const f = m[0];
        if(f === lf || (OPP[lf] === f && f > lf) || !quarter(m)) continue;
        step(T[4].ep, u * 12, T[4].mk, u * 3, MOVE_NO[m], null, 0, t3, 0);
        ax.push(axOf(m)); from.push(u); last.push(m); mk.push(t3[0], t3[1], t3[2]); } }
    return (SIDE[key] = { n: ax.length, ax: Int8Array.from(ax), mk: Uint16Array.from(mk),
                          seq: len <= 4 ? u => L[from[u]] : u => L[from[u]].concat([last[u]]) });
  };
  // roots by total length, so the shortest come first (0: the scramble is already there)
  // a pair-ending normal EO past the EO limit: the side the EO is judged on (normal if it
  // has moves) ends on the pair, the other side is any sequence
  const pairList = (n, inv) => {
    const key = 'p' + n + (inv ? 'i' : 'n'); if(SIDE[key]) return SIDE[key];
    const L = pairSeqs(n).filter(sq => quarter(sq[sq.length - 1])), mk = new Uint16Array(L.length * 3);
    L.forEach((sq, u) => mk.set(rowOf(C.applySeq(inv ? C.initState() : X0, sq)).mk, u * 3));
    return (SIDE[key] = { n: L.length, ax: Int8Array.from(L, sq => axOf(sq[sq.length - 1])), mk, seq: u => L[u] }); };
  // pv: 0 no pair needed, 1 the pair on the normal side (the inverse when that is all there
  // is), 2 the pair on the inverse side of an EO on both
  for(let n = 0; n <= TOP; n++) for(let i = 0; i <= n; i++) for(const pv of [0, 1, 2]){
    const j = n - i;
    const both = i > 0 && j > 0;
    let okN, ok0, NS, IS;
    if(!pv){
      if(i > E || j > E) continue;
      okN = i + j <= LN.eoN && (LN.nissN || !both); ok0 = i + j <= LN.eo0 && (LN.niss0 || !both);
    } else {
      if(n <= LN.eoN || n > LN.pair || (both && !LN.nissN)) continue;
      okN = true; ok0 = false;
      if(pv === 2 ? !both || j < 2 || i > E : i ? i < 2 || j > E : j < 2) continue;
    }
    if(!okN && !ok0) continue;
    NS = pv === 1 && i ? pairList(i, false) : seqsOf(i, false);
    IS = pv === 2 || (pv && !i) ? pairList(j, true) : seqsOf(j, true);
    for(let u = 0; u < NS.n; u++){
      const qn = i ? NS.ax[u] : null;
      let nmS = null, Fnu = null;
      for(let w = 0; w < IS.n; w++){
        const qi = j ? IS.ax[w] : null;
        if(qn !== null && qi !== null && qn !== qi) continue;
        let any = false;
        for(let e = 0; e < 3 && !any; e++){
          if((qn !== null && qn !== e) || (qi !== null && qi !== e)) continue;
          const bad = BITS[NS.mk[u * 3 + e] ^ IS.mk[w * 3 + e]];
          any = (okN && bad === 0) || (ok0 && bad === 8);
        }
        if(!any) continue;
        if(!nmS){ nmS = NS.seq(u); Fnu = C.applySeq(X0, nmS); }
        const imS = IS.seq(w), Piv = S.invert(C.applySeq(C.initState(), imS));
        const root = S.compose(Piv, Fnu);
        // which EOs end exactly here: each used side ends on a quarter turn on the EO axis
        const kinds = [];
        for(let e = 0; e < 3; e++){
          if((qn !== null && qn !== e) || (qi !== null && qi !== e)) continue;
          if(okN && C.eoSolved(root, e) && !(LN.pair && n > LN.pair && (pairTail(nmS, e) || pairTail(imS, e))) && (!both || !blk68(LN.n68N).includes(C.badEdges(Fnu, e)))) kinds.push({ e, k: -1 });
          if(ok0) for(let k = 0; k < 3; k++) if(k !== e) for(const pc of [false, true]) if(eo0s8d(root, e, k, pc)) kinds.push({ e, k, pc });
        }
        if(!kinds.length) continue;
        const rinv = S.invert(root);
        const rem = Math.min(stageMax, totMax - i - j);
        if(rem <= 0) continue;
        for(const K of kinds){
          const targets = K.k < 0
            ? [0, 1, 2].filter(t => t !== K.e).map(a => ({ a, L: 3 - a - K.e }))
            : [K.pc ? { a: K.e, L: 3 - K.e - K.k } : { a: 3 - K.e - K.k, L: K.e }, { a: K.k, L: K.k }];
          const ban = K.e;
          for(const T of targets){
            for(const side of [0, 1]){
              // a scramble that already sits on an EO gives thousands of roots; the
              // shortest candidates come from the shortest roots, which run first
              if(out.length >= PS_CAND_MAX) return out;
              // seen from the inverse side the colour axis and the layer swap places, so
              // that scan looks for colour L
              const sa = side ? T.L : T.a;
              scanSide(side ? rinv : root, sa, prune(sa, 'pseudo'), rem, path => {
                const nm = side ? nmS : nmS.concat(path), im = side ? imS.concat(path) : imS;
                const node = S.compose(S.invert(C.applySeq(C.initState(), im)),
                                       C.applySeq(X0, nm));
                if(isPseudo(node, T.a) !== T.L) return;
                const key = nm.join(' ') + '|' + im.join(' ');
                if(seen.has(key)) return;
                seen.add(key);
                out.push({ nm, im, node, a: T.a, Lb: T.L, xa: K.e, k: K.k, ep: [i, j],
                           eo: i + j, p: nm.length + im.length });
              }, null, null, seedOf(side ? imS : nmS), ban);
            }
          }
        }
      }
    }
  }
  return out;
}
// EO-0s8d on EO axis e around slice k: four edges good on axis e, the other eight all bad.
// The four are the edges in slice k's places, or (pc) slice k's own pieces, as the other
// EO-XsYd are counted; inverting the cube turns one into the other.
function eo0s8d(st, e, k, pc){
  for(let p = 0; p < 12; p++){
    const inK = C.IN_SLICE[k][pc ? st.ep[p] : p] ? true : false;
    if(st.eo[e][p] ? inK : !inK) return false;
  }
  return true;
}
// the first steps a pseudo DR (colour a, layer Lb) can come from: { e: the EO axis, k: -1 for
// a normal EO, else the slice of the EO-0s8d, pc: read on pieces }
const psOpts = (a, Lb) => Lb !== a
  ? [{ e: 3 - a - Lb, k: -1 }, { e: Lb, k: 3 - a - Lb }, { e: a, k: 3 - a - Lb, pc: true }]
  : [0, 1, 2].filter(e => e !== a).flatMap(e => [{ e, k: a }, { e, k: a, pc: true }]);
// the pseudo route's EO limits; the old { eo, nissEO } form still works for both kinds
function psLim(lim){
  return { eoN: lim.eoN != null ? lim.eoN : lim.eo, eo0: lim.eo0 != null ? lim.eo0 : lim.eo,
           nissN: lim.nissN != null ? lim.nissN : !!lim.nissEO, n68N: lim.n68N,
           niss0: lim.niss0 != null ? lim.niss0 : !!lim.nissEO,
           rzpOn: !!lim.rzpOn, rzp: lim.rzp != null ? lim.rzp : 5, rzpStep: !!lim.rzpStep,
           rzpS: lim.rzpS != null ? lim.rzpS : 1, rzpNiss: lim.rzpNiss !== false, rzpDrm: lim.rzpDrm || null,
           rzpBefore: lim.rzpBefore !== false, rzpBeforeBy: lim.rzpBeforeBy, rzpBeforeLen: lim.rzpBeforeLen, rzpBeforeN: lim.rzpBeforeN,
           trg: lim.trg || null,
           // the EDH option: a normal EO ending on the two faces of its axis (F B) may
           // run to its own limit
           pair: lim.pairEO ? Math.min(5, lim.pairEOMax || 0) : 0,
           // each first step has its own RZP (and may be switched off): n = the normal EO,
           // z = EO-0s8d.  Without them both take the shared RZP settings.
           lanes: lim.lanes || null };
}
// the RZP settings that apply after a normal EO (k < 0) or an EO-0s8d
function psLane(LN, k){
  const L = LN.lanes && LN.lanes[k < 0 ? 'n' : 'z'];
  const by = S => ({ rzpBeforeBy: S.rzpBeforeBy || 'all', rzpBeforeLen: S.rzpBeforeLen, rzpBeforeN: S.rzpBeforeN });
  if(!L) return { on: true, rzpOn: LN.rzpOn, rzp: LN.rzp, rzpStep: LN.rzpStep, rzpS: LN.rzpS, rzpNiss: LN.rzpNiss,
                  rzpBefore: LN.rzpBefore !== false, rzpDrm: LN.rzpDrm || null, ...by(LN) };
  return { on: L.on !== false, rzpOn: !!L.rzpOn, rzp: L.rzp != null ? L.rzp : 5, rzpStep: !!L.rzpStep,
           rzpS: L.rzpS != null ? L.rzpS : 1, rzpNiss: L.rzpNiss !== false, rzpBefore: L.rzpBefore !== false, ...by(L),
           rzpDrm: L.rzpDrm || null, ...(L.trg ? { trg: L.trg } : {}) };
}
// does seq end on two opposite-face quarter turns of axis ax (F B, R L', ...)?
function pairTail(seq, ax){
  if(seq.length < 2) return false;
  const p = seq[seq.length - 2], q = seq[seq.length - 1];
  return C.FACE_AXIS[p[0]] === ax && C.FACE_AXIS[q[0]] === ax && p[0] !== q[0]
      && C.MOVE_AMT[p] !== 2 && C.MOVE_AMT[q] !== 2;
}
// the longest EO the pseudo route starts from
function psEoTop(LN){ return Math.max(Math.max(LN.eoN, LN.eo0), LN.pair > LN.eoN ? LN.pair : 0); }
// canonical sequences of length n that end on an opposite-face quarter-turn pair
const PAIR_SEQ = {};
function pairSeqs(n){
  if(PAIR_SEQ[n]) return PAIR_SEQ[n];
  const base = canonSeqs(Math.max(0, n - 2))[n - 2], out = [];
  const PR = [['U','D'],['R','L'],['F','B']];
  for(const sq of base){
    const lf = sq.length ? sq[sq.length - 1][0] : '';
    for(const [a, b] of PR){
      if(lf && C.FACE_AXIS[lf] === C.FACE_AXIS[a]) continue;
      for(const x of ['', "'"]) for(const y of ['', "'"]) out.push(sq.concat([a + x, b + y]));
    }
  }
  return (PAIR_SEQ[n] = out);
}
// ---- pseudo DR RZP ----
// A pseudo DR is finished by the same triggers as a DR.  On the normal side the moves that
// keep a pseudo DR (colour a, layer L) are quarter turns on axis L and half turns, so a
// trigger there is read as a trigger for "DR axis L"; on the inverse side colour and layer
// swap, so it is read for axis a.  The RZP ends at the last quarter turn off that axis
// before the trigger (on the other side: off its own keep axis), exactly like the DR RZP.
// Only the DR-4c4e, DR-3c2e, DR-4c2e and DR-7c8e triggers are used, and only those the
// DR tab has switched on.
const PS_RZP_CLASSES = ['4c4e', '3c2e', '4c2e', '7c8e'];
function psTrgMask(trg){
  return TRIGGERS.map((g, i) => (!trg || !!trg[i]) && PS_RZP_CLASSES.includes(TRIGGER_DRM[i]));
}
// NISS before step: an RZP played only on the other side from the one the EO ended on is
// a switch at the step's start (an EO on both sides may have ended on either)
// (S: the RZP settings; count: the scramble's first steps of this kind within the limits)
const beforeOK = (ep, mp, S, count) => {
  const dn = mp[0] - ep[0], di = mp[1] - ep[1];
  if((dn > 0) === (di > 0)) return true;
  if(ep[0] && ep[1]) return true;
  const eoSide = ep[0] ? 'n' : ep[1] ? 'i' : null;
  if(!eoSide || eoSide === (dn > 0 ? 'n' : 'i')) return true;
  return beforeOn(S, ep[0] + ep[1], count);
};
function psRZP(c, LN, X0){
  const r0 = psRZPAs(c, LN, X0);
  if(r0) return r0;
  // the same solution in another order (see sideOrders), its EO as long as before
  const G = triggerGroups(psTrgMask(LN.trg));
  return bestOrder(c.nm, c.im, k => G.has(k), (n, i) => {
    const nm = rotateStage(n, c.xa), im = rotateStage(i, c.xa);
    const ep = [Math.max(0, lastQT(nm, c.xa)), Math.max(0, lastQT(im, c.xa))];
    if(ep[0] + ep[1] !== c.eo) return null;
    const r = psRZPAs({ ...c, nm, im, ep }, LN, X0);
    return r && { ...r, nm, im, ep };
  }, r => [0, r.mt]);
}
function psRZPAs(c, LN, X0){
  const groups = triggerGroups(psTrgMask(LN.trg));
  const end = [c.nm.length, c.im.length];
  const keep = [c.Lb, c.a];                       // keep axis: normal side, inverse side
  const lastOff = (seq, upto, ax) => {
    for(let k = upto - 1; k >= 0; k--)
      if(C.MOVE_AMT[seq[k]] !== 2 && C.FACE_AXIS[seq[k][0]] !== ax) return k + 1;
    return 0;
  };
  let best = null;
  for(const side of [0, 1]){
    const seq = side ? c.im : c.nm;
    for(const L of TRIGGER_LEN){
      if(L > seq.length) continue;
      const tail = seq.slice(seq.length - L);
      const gs = groups.get(tail.join(' '));
      if(!gs) continue;
      const m = C.drm(C.applySeq(C.initState(), tail), keep[side]);
      const g = gs.find(x => TRIGGER_DRM[x] === m.c + 'c' + m.e + 'e');
      if(g == null) continue;
      const cut = side ? [end[0], end[1] - L] : [end[0] - L, end[1]];
      const rp = [lastOff(c.nm, cut[0], keep[0]), lastOff(c.im, cut[1], keep[1])];
      const mp = [Math.max(c.ep[0], rp[0]), Math.max(c.ep[1], rp[1])];
      const mt = mp[0] + mp[1];
      if(mp[0] > cut[0] || mp[1] > cut[1]) continue;           // EO runs into the trigger
      if(LN.rzpStep ? mt - c.eo > rzL(LN.rzpDrm, TRIGGER_DRM[g], LN.rzpS) : mt > rzL(LN.rzpDrm, TRIGGER_DRM[g], LN.rzp)) continue;
      if(!LN.rzpNiss && mp[0] - c.ep[0] > 0 && mp[1] - c.ep[1] > 0) continue;
      if(!beforeOK(c.ep, mp, LN, () => !X0 ? 0 : eoCount(X0, c.k < 0
          ? { kind: 'eo', max: LN.eoN, niss: LN.nissN, pair: LN.pair, n68: LN.n68N } : { kind: 'z', max: LN.eo0, niss: LN.niss0 }))) continue;
      if(mp[0] !== end[0] && mp[1] !== end[1]) continue;       // the rest on one side
      if(!best || mt < best.mt) best = { mp, mt, cls: TRIGGER_DRM[g], trig: tail.join(' ') };
    }
  }
  return best;
}
// All results, "from": which first steps each row reads through, one route at a time
// (the same readings as Best solutions, with that route alone switched on)
function drKinds(list, lim, scramble){
  if(Array.isArray(lim)){
    const out = new Map();
    for(const L of lim) for(const [x, ks] of drKinds(list, L, scramble)){
      const o = out.get(x); if(o) for(const k of ks) o.add(k); else out.set(x, new Set(ks)); }
    return out;
  }
  const X0 = C.applySeq(C.initState(), C.parseScramble(scramble));
  const SL = lim.subLim || null, out = new Map();
  const R = [['eo', { edh: true, wrongAxis: false, eoFree: false }],
             ['wa', { edh: false, wrongAxis: true, eoFree: false }],
             ['ef', { edh: false, wrongAxis: false, eoFree: true }]];
  for(const x of list){
    const seq = x.nm.concat(x.im);
    if(!seq.length) continue;
    let L2 = lim;
    if(SL){
      const s = subLimit(SL, x.subset, x.htrE);
      const cap = s === Infinity ? lim.dr : s;
      if(x.len > cap) continue;
      L2 = Object.assign({}, lim, { dr: cap });
    }
    const ks = new Set();
    for(const [k, f] of R){
      let r = null;
      const L3 = Object.assign({}, L2, f);
      if(!mayRead(x.nm, x.im, x.axis, L3)) continue;
      try{ r = route(x.nm, x.im, x.axis, L3, X0); }catch(e){}
      if(r) ks.add(k);
    }
    out.set(x, ks);
  }
  return out;
}
// pseudo DR rows: read from a normal EO ('eo') and / or an EO-0s8d ('z'), with the RZP of
// that first step when it is on (the first part of pseudoRoute, row by row)
function psKinds(list, lim, scramble){
  if(Array.isArray(lim)){
    const out = new Map();
    for(const L of lim) for(const [x, ks] of psKinds(list, L, scramble)){
      const o = out.get(x); if(o) for(const k of ks) o.add(k); else out.set(x, new Set(ks)); }
    return out;
  }
  const X0 = C.applySeq(C.initState(), C.parseScramble(scramble));
  const LN = psLim(lim), out = new Map();
  const one = (to) => to[0] === 0 || to[1] === 0;
  for(const x of list){
    const ks = new Set();
    const node = cutState(X0, x.nm, x.nm.length, x.im, x.im.length);
    let a = -1, Lb = -1;
    for(const t of [0, 1, 2]){ const v = isPseudo(node, t); if(v >= 0){ a = t; Lb = v; break; } }
    if(a < 0){ out.set(x, ks); continue; }
    const opts = psOpts(a, Lb);
    for(const o of opts){
      const kind = o.k < 0 ? 'eo' : 'z';
      if(ks.has(kind)) continue;
      const nm = rotateStage(x.nm, o.e), im = rotateStage(x.im, o.e);
      const ep = [Math.max(0, lastQT(nm, o.e)), Math.max(0, lastQT(im, o.e))];
      const eo = ep[0] + ep[1];
      const pairOK = o.k < 0 && LN.pair && (pairTail(nm.slice(0, ep[0]), o.e) || pairTail(im.slice(0, ep[1]), o.e));
      if(eo > (o.k < 0 ? (pairOK ? LN.pair : LN.eoN) : LN.eo0)) continue;
      if(!(o.k < 0 ? LN.nissN : LN.niss0) && !one(ep)) continue;
      if(o.k < 0 && !eoN68OK(X0, nm, ep, o.e, LN.n68N)) continue;
      const at = cutState(X0, nm, ep[0], im, ep[1]);
      if(!(o.k < 0 ? C.eoSolved(at, o.e) : eo0s8d(at, o.e, o.k, o.pc))) continue;
      const L = psLane(LN, o.k);
      const c = { x, nm, im, node, a, Lb, xa: o.e, k: o.k, ep, eo, p: x.nm.length + x.im.length };
      if(L.rzpOn){ let r = null; try{ r = psRZP(c, { ...LN, ...L }, X0); }catch(e){} if(!r) continue; }
      ks.add(kind);
    }
    out.set(x, ks);
  }
  return out;
}
// (a generator: it stops now and then, so that a worker can answer something else meanwhile)
function pseudoRoute(list, lim, scramble){ return runGen(pseudoRouteG(list, lim, scramble)); }
function* pseudoRouteG(list, lim, scramble){
  const X0 = C.applySeq(C.initState(), C.parseScramble(scramble));
  const LN = psLim(lim);
  const one = (from, to) => to[0] - from[0] === 0 || to[1] - from[1] === 0;
  const cands = [];
  for(const x of list){
    const node = cutState(X0, x.nm, x.nm.length, x.im, x.im.length);
    let a = -1, Lb = -1;
    for(const t of [0, 1, 2]){ const v = isPseudo(node, t); if(v >= 0){ a = t; Lb = v; break; } }
    if(a < 0) continue;
    // Which EO the solution passes through, read on the cube.  A pseudo DR (colour a,
    // layer L) always shows one of these at the end, and so at the end of its EO stage:
    //  - L != a: a normal EO on the third axis 3-a-L, and an EO-0s8d on axis L (the four
    //    edges of slice 3-a-L good, the other eight bad);
    //  - L == a: no normal EO at all (axis a itself keeps 2 to 6 bad edges), but an
    //    EO-0s8d on both perpendicular axes, around slice a.
    // Either EO ends at its last quarter turn on its axis e (after that the flags on axis
    // e never change again, as in EO -> DR), and the cube must show it right there: no bad
    // edge, or exactly the eight edges outside slice k bad.  Solutions whose eight bad
    // edges only line up around slice k later (2s6d at the boundary, say) do not count.
    // (read on pieces the EO-0s8d of L != a is on axis a: the inverse has colour and layer
    // swapped)
    const opts = psOpts(a, Lb);
    // every first step that reads (each has its own RZP); one per state survives below
    for(const o of opts){
      if(!psLane(LN, o.k).on) continue;
      const nm = rotateStage(x.nm, o.e), im = rotateStage(x.im, o.e);
      const ep = [Math.max(0, lastQT(nm, o.e)), Math.max(0, lastQT(im, o.e))];
      const eo = ep[0] + ep[1];
      const pairOK = o.k < 0 && LN.pair && (pairTail(nm.slice(0, ep[0]), o.e) || pairTail(im.slice(0, ep[1]), o.e));
      if(eo > (o.k < 0 ? (pairOK ? LN.pair : LN.eoN) : LN.eo0)) continue;
      if(!(o.k < 0 ? LN.nissN : LN.niss0) && !one([0, 0], ep)) continue;
      if(o.k < 0 && !eoN68OK(X0, nm, ep, o.e, LN.n68N)) continue;
      const at = cutState(X0, nm, ep[0], im, ep[1]);
      if(!(o.k < 0 ? C.eoSolved(at, o.e) : eo0s8d(at, o.e, o.k, o.pc))) continue;
      cands.push({ x, nm, im, node, a, Lb, xa: o.e, k: o.k, ep, eo, p: x.nm.length + x.im.length });
    }
  }
  // the EO-first search: pseudo DRs that really sit on an EO of at most the EO limit,
  // reached in up to 7 more moves
  // A root that ends on a half turn and then a quarter turn on the EO axis (U2 D) only
  // needs the quarter turn: the two commute, so it is written D U2 with the EO ending at
  // D and the U2 opening the next stage, as rotateStage does for the DR routes.
  // (lim.psAfter: the moves after the EO, a setting; 0 = no EO-first search)
  const PA = lim.psAfter != null ? lim.psAfter : 7;
  if(!lim.noStaged && PA > 0) try{ for(const c of pseudoStaged(X0, lim, PA, psEoTop(LN) + PA)){
    const nm = rotateStage(c.nm, c.xa, c.ep[0]), im = rotateStage(c.im, c.xa, c.ep[1]);
    if(nm !== c.nm || im !== c.im){
      c.nm = nm; c.im = im;
      c.ep = [Math.max(0, lastQT(nm, c.xa, c.ep[0])), Math.max(0, lastQT(im, c.xa, c.ep[1]))];
      c.eo = c.ep[0] + c.ep[1];
    }
    if(psLane(LN, c.k).on) cands.push(c);
  } }
  catch(e){}
  prSet(0.3);
  // with a first step's RZP on, only its routes that end on a trigger count
  {
    const keep = [];
    for(const c of cands){
      const L = psLane(LN, c.k);
      if(!L.rzpOn){ keep.push(c); continue; }
      const r = psRZP(c, { ...LN, ...L }, X0);
      if(r){ if(r.nm){ c.nm = r.nm; c.im = r.im; c.ep = r.ep; } c.rz = r; keep.push(c); }
    }
    cands.length = 0; cands.push(...keep);
  }
  // lim.span: from one RZP (the same moves up to the RZP's end, or the EO's without an RZP)
  // only the pseudo DRs up to its shortest + span
  if(lim.span != null){
    const kept = spanKeep(cands, c => { const mp = c.rz ? c.rz.mp : c.ep;
        return c.nm.slice(0, mp[0]).join(' ') + '|' + c.im.slice(0, mp[1]).join(' '); }, c => c.p, lim.span);
    cands.length = 0; cands.push(...kept);
  }
  // one per pseudo DR state (the finish depends only on it), cheapest route first
  const byNode = new Map();
  for(const c of cands){
    const key = Array.from(c.node.cp).join(',') + '|' + Array.from(c.node.co).join(',')
              + '|' + Array.from(c.node.ep).join(',') + '|' + Array.from(c.node.eo[0]).join(',');
    const o = byNode.get(key);
    const mt = x => x.rz ? x.rz.mt : 0;
    // the shortest route; then the shorter EO, a normal EO before an EO-0s8d, the shorter RZP
    if(!o || c.p < o.p || (c.p === o.p && (c.eo < o.eo || (c.eo === o.eo &&
        ((c.k < 0) !== (o.k < 0) ? c.k < 0 : mt(c) < mt(o))))))
      byNode.set(key, c);
  }
  const list2 = [...byNode.values()].sort((u, v) => u.p - v.p || u.eo - v.eo);
  // Finishing every candidate exactly takes minutes, and the best one almost always sits
  // among the shortest.  So: every candidate with a 3-move layer part while a time budget
  // lasts, then the 4-move layer part for the shortest few, each only asked to beat the
  // best so far.
  let best = null;
  // slack 1 keeps a candidate's own result when it only ties the best, for the ranking
  // The finish is counted on its own, but the whole line is what is compared: the last
  // block of each side of the route (the moves on one axis at its end) can cancel with the
  // finish, up to 2 moves for each of its moves, so a finish that much longer than
  // "best - route" can still win.
  const blk = sq => { if(!sq.length) return 0; const ax = C.FACE_AXIS[sq[sq.length - 1][0]]; let n = 0;
    for(let k = sq.length - 1; k >= 0 && C.FACE_AXIS[sq[k][0]] === ax; k--) n++; return n; };
  const BRKP = lim.brk && (lim.brk.h1 || lim.brk.ax || lim.brk.h2) ? lim.brk : null;
  // What the joints can really save: a quarter turn at the end of a side meets half turns only,
  // which turn it round (1 move), unless it is on an axis the finish turns freely there (the
  // layer's on the normal side, the colour's on the inverse); a half turn can cancel (2)
  const joint = (sq, free) => { let v = 0; if(sq.length){ const ax = MOVE_AX[sq[sq.length - 1]];
    for(let k = sq.length - 1; k >= 0 && MOVE_AX[sq[k]] === ax; k--) v += !MOVE_Q[sq[k]] || ax === free ? 2 : 1; } return v; };
  const tryOne = (c, K, slack = 0) => {
    const sav0 = c.sav ?? (c.sav = 2 * blk(c.nm) + 2 * blk(c.im));
    const sav = slack ? sav0 : c.jt ?? (c.jt = joint(c.nm, c.Lb) + joint(c.im, c.a));
    // (with DR-breaking the pass below asks for the same finish within a wider cap: once is enough)
    const capF = best ? best.total - c.p + (BRKP && !slack ? sav0 : sav - 1 + slack) : 30;
    if(capF < 0) return 99;
    const f = psFinishMemo(scramble, c.node, c.a, c.Lb, K, capF, lim.qt);
    if(!f) return 99;
    const lin = reduce(c.nm.concat(f.toDR, f.fin, C.invertSeq(c.im)));
    if(!best || lin.length < best.total) best = { c, f, lin, total: lin.length };
    return lin.length;
  };
  // pass 0: a 1-move layer part for every candidate - cheap, and it gives both a good
  // bound and a ranking; pass 1: 3 moves, best-ranked first, while the time budget lasts;
  // pass 2: 4 moves for the six best-ranked
  // progress: the passes take about 0.2, 0.4 and 0.1 of the bar, by count or by budget
  // Every candidate is finished at the full layer depth: none is left out.  The 1-move
  // pass only gives a first bound and an order (good ones first make the bound tight
  // early); each candidate is then asked only to beat the best so far, which loses nothing.
  for(let i = 0; i < list2.length; i++){ const c = list2[i]; c.est = tryOne(c, 1, 1); prSet(0.3 + 0.2 * (i + 1) / list2.length); yield; }
  const ranked = list2.slice().sort((u, v) => u.est - v.est || u.p - v.p);
  // the DR step (layer part + layer turns): at most len moves, or the shortest (the layer
  // turns alone) + plus; either way a bound on the layer part's moves
  const K = c => psKOf(lim.psFix, c.Lb);
  for(let i = 0; i < ranked.length; i++){ const c = ranked[i]; tryOne(c, K(c)); prSet(0.5 + 0.5 * (i + 1) / ranked.length); yield; }
  // DR-breaking, once the best is known: each route's shortest DR-move finish within the
  // best + BRK_SL (its DR, from the layer turns) gets a breaking finish if that is shorter
  if(BRKP && best) for(const c of ranked){
    const sav = c.sav ?? (c.sav = 2 * blk(c.nm) + 2 * blk(c.im));
    const capF = best.total - c.p + sav;
    if(capF < 0) continue;
    const g = psFinishMemo(scramble, c.node, c.a, c.Lb, K(c), capF, lim.qt);
    if(!g) continue;
    const drNode = C.applySeq(c.node, g.toDR), dom = S.toDomino(drNode, g.drAxis);
    const nm2 = c.nm.concat(g.toDR);
    const bb = brkFamily(X0, nm2, c.im, dom, g.drAxis, g.fin.length, best.total - 1, BRKP,
                         g.qcap != null ? g.qcap : S.qtCap(dom, lim.qt));
    if(bb) best = { c, f: { ...g, fin: bb.b.F, brkHf: bb.hf }, lin: bb.b.lin, total: bb.total };
  }
  if(!best) return null;
  const { c, f } = best;
  const seg = (s, t) => {
    const n = c.nm.slice(s[0], t[0]).join(' ');
    const i = c.im.slice(s[1], t[1]).join(' ');
    return [n, i ? '(' + i + ')' : ''].filter(Boolean).join(' ') || '.';
  };
  const end = [c.nm.length, c.im.length];
  const drNode = C.applySeq(c.node, f.toDR);
  const h = htrOf(drNode, f.drAxis);
  const hp = htrOf(c.node, c.a);
  const pl = 'pseudo DR (' + AX[c.a] + (hp ? ', ' + hp.name : '') + ', layer ' + AX[c.Lb] + ')';
  // the DR line counts the moves it cancels with the pseudo DR (U then D' U' takes 2 off)
  const tl = f.brkHf ? psTailB(f.brkHf, c.nm.concat(f.toDR), c.im)
                     : psTail(drNode, f.drAxis, f.fin, c.nm.concat(f.toDR), c.im, lim.qt, f.qcap);
  const toDRlen = tl.before;
  return {
    kind: 'pseudo', total: tl.lin.length, lin: tl.lin, fin: f.fin,
    finText: tl.finText, htrText: tl.htrText, restText: tl.restText, htrMoves: tl.htrMoves,
    nm: c.nm, im: c.im, axis: c.a, layer: c.Lb, eoAxis: AX[c.xa], eoKind: c.k < 0 ? 'EO' : 'EO-0s8d',
    lines: [
      [seg([0, 0], c.ep), (c.k < 0 ? 'EO (' : 'EO-0s8d (') + AX[c.xa] + ')', c.eo],
      ...(c.rz ? [[seg(c.ep, c.rz.mp), 'pseudo DR-' + c.rz.cls, c.rz.mt],
                  [seg(c.rz.mp, end), pl, c.p]]
               : [[seg(c.ep, end), pl, c.p]]),
      [f.toDR.join(' ') || '.', 'DR (' + AX[f.drAxis] + (h ? ', ' + h.name + ',' + h.edges + 'e' : '')
                                 + ')', toDRlen],
    ],
  };
}

// ---- DR-0cXe reached through an EO or a Shiftable EO ----
// A DR-0cXe on axis a keeps an EO on exactly one of the two other axes, e*.  Two routes
// lead there, each an EO stage that ends at its last quarter turn on its axis e (after
// which the flags on e never change, as in EO -> DR) and then the DR-0cXe stage:
//  - EO -> DR-0cXe: e = e*, and the cube shows an EO on e at that point;
//  - Shiftable EO -> DR-0cXe (Yamamoto's EO-Shifting): e is the third axis, and at that
//    point the good slice-a edges and the bad other edges on axis e number four.  Those
//    four end up in slice a, which is what turns the EO over to e*.  The count is read on
//    pieces, so it only survives moves added on its own side: the DR-0cXe stage then stays
//    on one side, and the count is read in that side's frame.
const ZC_SET = {};
function zcMember(st, a, x){
  const k = a + '|' + x;
  if(!ZC_SET[k]) ZC_SET[k] = new Set(zeroCGoal(a, x).map(g => g.join(',')));
  return ZC_SET[k].has(coordOf(st, a).join(','));
}
// good slice-a edges + bad other edges on axis e (4 = a Shiftable EO when e is not solved)
function shiftCount(st, e, a){
  let n = 0;
  for(let p = 0; p < 12; p++){
    const sl = C.IN_SLICE[a][st.ep[p]] === 1, bad = st.eo[e][p] === 1;
    if(sl !== bad) n++;
  }
  return n;
}
// The RZP stage, read the way EDH reads it: an enabled trigger ends one side, the RZP ends
// at the last quarter turn off the DR axis in front of it, and only DR moves come between.
// Seen with the four pieces that end up in slice a counted as the slice edges (for a
// Shiftable EO: the good slice-a and the bad other edges, flipped over), the DR-0cXe is a
// DR, so the class in front of the trigger is the trigger's own, as for a DR (after a
// Shiftable EO the RZP line writes it (DR-0c4e)-4c4e; after an EO it writes the cube's own
// DR class).
function zcRZP(c, a, set, X0){
  const groups = triggerGroups(set.trg || null);
  const end = [c.nm.length, c.im.length];
  const lastOff = (seq, upto) => {
    for(let k = upto - 1; k >= 0; k--)
      if(C.MOVE_AMT[seq[k]] !== 2 && C.FACE_AXIS[seq[k][0]] !== a) return k + 1;
    return 0;
  };
  let best = null;
  for(const side of [0, 1]){
    const seq = side ? c.im : c.nm;
    for(const L of TRIGGER_LEN){
      if(L > seq.length) continue;
      const tail = seq.slice(seq.length - L);
      const gs = groups.get(tail.join(' '));
      if(!gs) continue;
      const cls = trigClass(tail, side, a);
      if(!gs.some(g => TRIGGER_DRM[g] === cls)) continue;
      const cut = side ? [end[0], end[1] - L] : [end[0] - L, end[1]];
      const rp = [lastOff(c.nm, cut[0]), lastOff(c.im, cut[1])];
      const mp = [Math.max(c.ep[0], rp[0]), Math.max(c.ep[1], rp[1])];
      const mt = mp[0] + mp[1];
      if(mp[0] > cut[0] || mp[1] > cut[1]) continue;           // the EO runs into the trigger
      if(set.rzpStep ? mt - c.eo > rzL(set.rzpDrm, cls, set.rzpS) : mt > rzL(set.rzpDrm, cls, set.rzp)) continue;
      if(!set.rzpNiss && mp[0] - c.ep[0] > 0 && mp[1] - c.ep[1] > 0) continue;
      if(!beforeOK(c.ep, mp, set, () => !X0 ? 0 : eoCount(X0, c.sh
          ? { kind: 'sh', max: set.shN, niss: set.shNiss } : { kind: 'eo', max: set.eoN, niss: set.nissN, pair: set.pair, n68: set.n68N }))) continue;
      if(mp[0] !== end[0] && mp[1] !== end[1]) continue;       // the rest on one side
      if(!best || mt < best.mt) best = { mp, mt, cls, trig: tail.join(' ') };
    }
  }
  return best;
}
// set: { eoN, nissN, pair, shOn, shN, shNiss, eoOn, rzpOn, rzpStep, rzpS, rzp, rzpNiss, trg }
function zcRead(x, scramble, set){
  const Gs = [set, ...Object.values(set.lanes || {})].map(l => triggerGroups(l.trg || null));
  return bestOrder(x.nm, x.im, k => Gs.some(G => G.has(k)), (nm, im) => zcReadAs({ ...x, nm, im }, scramble, set),
                   r => [r.eo, r.lines.length > 2 ? r.lines[1][2] : r.eo]);
}
function zcReadAs(x, scramble, set){
  const X0 = C.applySeq(C.initState(), C.parseScramble(scramble));
  const X = +x.goal.slice(2, -1);
  const node = frameNode(X0, x.nm, x.im);
  const a = [0, 1, 2].find(t => zcMember(node, t, X));
  if(a === undefined) return null;
  const es = [0, 1, 2].find(t => t !== a && C.eoSolved(node, t));
  if(es === undefined) return null;
  const one = ep => ep[0] === 0 || ep[1] === 0;
  // each first step has its own RZP settings (set.lanes.eo / set.lanes.sh), if given
  const laneOf = sh => (set.lanes && set.lanes[sh ? 'sh' : 'eo']) || set;
  const opts = [];
  if(set.eoOn !== false) opts.push({ e: es, sh: false });
  if(set.shOn) opts.push({ e: 3 - a - es, sh: true });
  let pick = null;
  for(const o of opts){
    const nm = rotateStage(x.nm, o.e), im = rotateStage(x.im, o.e);
    const ep = [Math.max(0, lastQT(nm, o.e)), Math.max(0, lastQT(im, o.e))];
    const eo = ep[0] + ep[1];
    const at = frameNode(X0, nm.slice(0, ep[0]), im.slice(0, ep[1]));
    if(!o.sh){
      const pairOK = set.pair && (pairTail(nm.slice(0, ep[0]), o.e) || pairTail(im.slice(0, ep[1]), o.e));
      if(eo > (pairOK ? set.pair : set.eoN)) continue;
      if(!set.nissN && !one(ep)) continue;
      if(!eoN68OK(X0, nm, ep, o.e, set.n68N)) continue;
      if(!C.eoSolved(at, o.e)) continue;
    } else {
      if(eo > set.shN) continue;
      if(!set.shNiss && !one(ep)) continue;
      // the DR-0cXe stage on one side only, and the count read in that side's frame
      const rn = nm.length - ep[0], ri = im.length - ep[1];
      if(rn && ri) continue;
      const fr = ri ? S.invert(at) : at;
      if(C.eoSolved(at, o.e) || shiftCount(fr, o.e, a) !== 4) continue;
      o.fr = fr;
    }
    let rz = null;
    const L = laneOf(o.sh);
    if(L.rzpOn){ rz = zcRZP({ nm, im, ep, eo, sh: o.sh }, a, { ...set, ...L }, X0); if(!rz) continue; }
    if(!pick || eo < pick.eo || (eo === pick.eo && rz && rz.mt < pick.rz.mt))
      pick = { nm, im, ep, eo, e: o.e, sh: o.sh, rz, xs: o.sh ? eomLabel(o.fr, o.e, a) : '' };   // read where it was counted
  }
  if(!pick) return null;
  const c = pick;
  const seg = (s0, t0) => {
    const n = c.nm.slice(s0[0], t0[0]).join(' ');
    const i = c.im.slice(s0[1], t0[1]).join(' ');
    return [n, i ? '(' + i + ')' : ''].filter(Boolean).join(' ') || '.';
  };
  const end = [c.nm.length, c.im.length];
  const len = x.nm.length + x.im.length;
  const hz = htrOf(node, a);
  const zl = 'DR-0c' + X + 'e (' + AX[a] + (hz ? ', ' + hz.name : '') + ')';
  // the RZP line: after a Shiftable EO the class toward the DR-0cXe that the trigger gives,
  // written (DR-0c4e)-4c4e; after a plain EO the cube's own DR class at that point (DR-4c6e)
  let rzLab = '';
  if(c.rz){
    if(c.sh) rzLab = '(DR-0c' + X + 'e)-' + c.rz.cls;
    else { const m = C.drm(frameNode(X0, c.nm.slice(0, c.rz.mp[0]), c.im.slice(0, c.rz.mp[1])), a);
           rzLab = 'DR-' + m.c + 'c' + m.e + 'e'; }
  }
  return {
    kind: c.sh ? 'shift' : 'eo', eo: c.eo, axis: a, eoAxis: c.e, total: len,
    lin: reduce(c.nm.concat(C.invertSeq(c.im))), noFin: true,
    lines: [
      [seg([0, 0], c.ep), c.sh ? 'EO-' + c.xs + ' (' + AX[c.e] + '\u2192' + AX[es] + ')'
                               : 'EO (' + AX[c.e] + ')', c.eo],
      ...(c.rz ? [[seg(c.ep, c.rz.mp), rzLab, c.rz.mt],
                  [seg(c.rz.mp, end), zl, len]]
               : [[seg(c.ep, end), zl, len]]),
    ],
  };
}

// ---- from a DR-0cXe to the end: a DR step, then the optimal finish ----
// The DR step is any DR solution of the DR-0cXe state (the DR search itself, NISS
// allowed), limited like the DR-Xs slice fix: fx = { mode:'len', len } or
// { mode:'plus', plus, sep } (the shortest DR step + plus; with sep the normal, inverse
// and NISS steps each count from their own shortest).  Within that limit the result is
// the optimum, as for a DR route: every DR step is tried, each side's last block may
// meet the finish in every way, and among equal totals the finish with the fewest
// quarter turns is taken.
const ZX_DEF = { mode: 'plus', plus: 2, sep: true, len: 6, trig: true };
// The DR-0cXe triggers: the move shapes that turn a DR-0cXe into a DR at the end of the DR
// step, for a DR on axis a (written for a UD DR; any face, any direction of the turns):
//   0c2e  R U2 F2 U2 R         a side quarter turn, a half turn of a DR face, a half turn of
//                              a face on the third axis, the same DR face, the same side face;
//                              or R U2 B2 D2 L: the opposite DR face and the opposite side face
//   0c4e  R U2 D2 L            a side quarter turn, both DR faces half, the opposite side face
//   0c8e  R U2 D2 F2 B2 R      a side quarter turn, both DR faces, both third-axis faces, the
//                              same side face
// and the same with the DR axis and the third axis swapped inside (R F2 U2 F2 R, R F2 B2 L,
// R F2 B2 U2 D2 R): they set up the same classes from a DR.
// With "Prefer triggers" on, a row's DR steps that end in its class's trigger (on either
// side) are used when there are any, and a DR-0cXe solution with a trigger is shown before
// one without, whatever the lengths.
const ZC_OPP = { U:'D', D:'U', R:'L', L:'R', F:'B', B:'F' };
function zcTrigTail(goal, seq, a){
  const ax = m => C.FACE_AXIS[m[0]], half = m => m[1] === '2', qt = m => !half(m);
  const n = seq.length, t = k => seq[n - k];
  const isSide = m => ax(m) !== a && qt(m);
  // the half turns inside may be on either axis other than the side faces' one: the DR
  // axis or the third axis (R F2 B2 L sets up the same DR-0c4e as R U2 D2 L)
  const inner = (m, q) => half(m) && ax(m) !== ax(q);
  if(goal === '0c4e' && n >= 4){
    const [q1, h1, h2, q2] = [t(4), t(3), t(2), t(1)];
    if(isSide(q1) && isSide(q2) && ZC_OPP[q1[0]] === q2[0] && inner(h1, q1) && inner(h2, q1)
       && ax(h1) === ax(h2) && h1[0] !== h2[0]) return true;
  }
  if(goal === '0c2e' && n >= 5){
    const [q1, h1, g, h2, q2] = [t(5), t(4), t(3), t(2), t(1)];
    // the same side face at both ends with the same inner face (R U2 F2 U2 R), or opposite
    // side faces with opposite inner faces (R U2 B2 D2 L)
    const ends = q1[0] === q2[0] ? h1[0] === h2[0] : ZC_OPP[q1[0]] === q2[0] && ZC_OPP[h1[0]] === h2[0];
    if(isSide(q1) && isSide(q2) && inner(h1, q1) && inner(h2, q1) && ax(h1) === ax(h2) && ends
       && inner(g, q1) && ax(g) !== ax(h1)) return true;
  }
  if(goal === '0c8e' && n >= 6){
    const [q1, a1, a2, b1, b2, q2] = [t(6), t(5), t(4), t(3), t(2), t(1)];
    if(isSide(q1) && isSide(q2) && q1[0] === q2[0] && [a1, a2, b1, b2].every(m => inner(m, q1))
       && ax(a1) === ax(a2) && a1[0] !== a2[0] && ax(b1) === ax(b2) && b1[0] !== b2[0] && ax(a1) !== ax(b1)) return true;
  }
  return false;
}
// a DR step (y.nm, y.im on axis y.axis) ending in the trigger on either side
const zcTrig = (goal, y) => zcTrigTail(goal, y.nm, y.axis) || zcTrigTail(goal, y.im, y.axis);
// the variants of a sequence's last block that differ from it by DR moves of axis dra:
// a half turn on any face of the block, or any turn when the block is on the DR axis
function blockVariants(seq, dra){
  const bl = [];
  if(seq.length){
    const ax = C.FACE_AXIS[seq[seq.length - 1][0]];
    for(let k = seq.length - 1; k >= 0 && C.FACE_AXIS[seq[k][0]] === ax; k--)
      bl.push({ k, f: seq[k][0], a: C.MOVE_AMT[seq[k]] });
  }
  const steps = bl.length && C.FACE_AXIS[bl[0].f] === dra ? [0, 1, 2, 3] : [0, 2];
  const out = [];
  // bl[0] is the last move: going from it backwards, a removal never shifts an index
  // still to be visited
  const rec = (j, s2, ed) => {
    if(j >= bl.length){ out.push({ seq: s2, ed }); return; }
    for(const d of steps){
      if(!d){ rec(j + 1, s2, ed); continue; }
      const b = bl[j], a2 = (b.a + d) % 4, s3 = s2.slice();
      if(a2) s3[b.k] = C.mkMove(b.f, a2); else s3.splice(b.k, 1);
      rec(j + 1, s3, ed.concat([{ f: b.f, a: a2, d }]));
    }
  };
  rec(0, seq.slice(), []);
  return out;
}
// the printed lines with a variant applied: each changed face is the last move of that
// face on its side, in whichever line prints it; a dropped move lowers the later counts
function editLines(lines, seq, ed, inv){
  const out = seq.slice();
  for(const { f, a } of ed){
    let k = -1; for(let j = out.length - 1; j >= 0; j--) if(out[j][0] === f){ k = j; break; }
    if(k < 0) continue;
    const mv = out[k];
    if(a) out[k] = C.mkMove(f, a); else out.splice(k, 1);
    for(let li = lines.length - 1; li >= 0; li--){
      const t = lines[li][0];
      const o = t.indexOf('('), nPart = (o < 0 ? t : t.slice(0, o)).trim(),
            iPart = o < 0 ? '' : t.slice(o).replace(/[()]/g, '').trim();
      const toks = (inv ? iPart : nPart).split(' ').filter(z => z && z !== '.');
      const j = toks.lastIndexOf(mv);
      if(j < 0) continue;
      if(a) toks[j] = C.mkMove(f, a); else toks.splice(j, 1);
      const nTxt = inv ? nPart.replace(/^\.$/, '') : toks.join(' ');
      const iTxt = inv ? toks.join(' ') : iPart;
      lines[li][0] = [nTxt, iTxt ? '(' + iTxt + ')' : ''].filter(Boolean).join(' ') || '.';
      if(!a) for(let lj = li; lj < lines.length; lj++) lines[lj][2] -= 1;
      break;
    }
  }
  return out;
}
// the DR steps of a DR-0cXe row and a lower bound on each total, cached on the row
// Pools kept between jobs (a worker keeps them while it lives), so finishing again after
// a reading setting changed costs no new pool: per scramble, row and settings.
const POOLS = { scr: null, m: new Map() };
const poolMemo = (scramble, key, make) => {
  if(POOLS.scr !== scramble || POOLS.m.size > 6000){ POOLS.scr = scramble; POOLS.m.clear(); }
  let v = POOLS.m.get(key); if(v === undefined){ v = make(); POOLS.m.set(key, v); }
  return v; };
const rowKey = x => x.axis + '|' + x.nm.join(' ') + '|' + x.im.join(' ');
function zcPool(x, scramble, fx = ZX_DEF){
  const fk = scramble + '|' + JSON.stringify(fx);
  if(x.__zp && x.__zp.key === fk) return x.__zp;
  return poolMemo(scramble, 'z|' + x.goal + '|' + rowKey(x) + '|' + fk, () => zcPoolMake(x, scramble, fx, fk));
}
function zcPoolMake(x, scramble, fx, fk){
  const X0 = C.applySeq(C.initState(), C.parseScramble(scramble));
  // the DR-0cXe state as a scramble of its own: the inverse side first, then the normal side
  const S1 = C.invertSeq(x.im).concat(C.parseScramble(scramble), x.nm).join(' ');
  const steps = L => run(S1, { goals: ['DR'], max: { DR: L }, niss: true, lite: true }).DR.list;
  const TOP = 10;
  let list = [];
  if(fx.mode === 'len') list = steps(fx.len);
  else {
    let L = 1; for(; L <= TOP; L++){ list = steps(L); if(list.length) break; }
    if(list.length){
      const mins = {}; for(const y of list) mins[y.side] = Math.min(mins[y.side] ?? 99, y.len);
      const gmin = Math.min(...Object.values(mins));
      const D = Math.min(TOP, gmin + fx.plus + (fx.sep ? 2 : 0));
      // Only as deep as the steps that are kept: each side's own shortest (within D) + plus.
      // The one-sided shortest comes from cheap one-sided searches, the NISS one from NISS
      // searches one length at a time; the list then holds every step the filter below
      // keeps, the same as a search to D would.
      let Dp = D;
      if(fx.sep){
        const steps1 = L2 => run(S1, { goals: ['DR'], max: { DR: L2 }, niss: false, lite: true }).DR.list;
        for(let L2 = gmin + 1; L2 <= D && (mins.n == null || mins.i == null); L2++)
          for(const y of steps1(L2)) mins[y.side] = Math.min(mins[y.side] ?? 99, y.len);
        for(let L2 = gmin + 1; L2 <= D && mins.niss == null; L2++)
          for(const y of steps(L2)) mins[y.side] = Math.min(mins[y.side] ?? 99, y.len);
        Dp = Math.min(D, Math.max(...['n', 'i', 'niss'].filter(t => mins[t] != null && mins[t] <= D).map(t => mins[t] + fx.plus)));
      }
      list = steps(Dp);
      const top = {}; for(const y of list) top[y.side] = Math.min(top[y.side] ?? 99, y.len);
      list = list.filter(y => y.len <= (fx.sep ? top[y.side] : gmin) + fx.plus);
    }
  }
  // prefer the DR steps that end in a trigger, when there are any
  let trig = false;
  if(fx.trig !== false && x.goal){
    const tl = list.filter(y => zcTrig(x.goal, y));
    if(tl.length){ list = tl; trig = true; }
  }
  // one entry per DR step; its last-block variants are opened only when the step can
  // still reach the target.  A variant changes at most the moves of the two last blocks,
  // so its total is at least the step's bound less twice their length.
  const blkLen = seq => { if(!seq.length) return 0; const ax = C.FACE_AXIS[seq[seq.length - 1][0]];
    let n = 0; for(let k = seq.length - 1; k >= 0 && C.FACE_AXIS[seq[k][0]] === ax; k--) n++; return n; };
  const pool = [];
  for(const y of list){
    const N = x.nm.concat(y.nm), I = x.im.concat(y.im);
    const node = frameNode(X0, N, I);
    if(!C.isDR(node, y.axis)) continue;
    const dom = S.toDomino(node, y.axis);
    const D = reduce(N).length + reduce(I).length;
    pool.push({ y, N, I, lb: D + S.finishLB(dom) - 2 * (blkLen(N) + blkLen(I)), k: pool.length });
  }
  pool.sort((u, v) => u.lb - v.lb || u.k - v.k);
  return (x.__zp = { key: fk, X0, pool, trig, lb: pool.length ? pool[0].lb : 99 });
}
// cap: only a total of at most cap is wanted; null when the row cannot get there
// ---- the optimal from one row picked in All results ----
// DR: the optimal finish (in the qt limits, then the fewest quarter turns), over every way
// the last block of each side can meet it - the same as the Best solutions' finish.
// DR-Xs: slice fix and finish (feFinish), DR-0cXe: DR and finish (zcFinish), both exact
// in their settings.  pseudo DR: the best finish with up to 4 layer moves (psFinish).
function drRowFinish(x, scramble, qt, brk = null){
  const X0 = C.applySeq(C.initState(), C.parseScramble(scramble)), a = x.axis;
  const cand = [];
  for(const vn of blockVariants(x.nm, a)) for(const vi of blockVariants(x.im, a)){
    const node = frameNode(X0, vn.seq, vi.seq);
    if(!C.isDR(node, a)) continue;
    const dom = S.toDomino(node, a), D = vn.seq.length + vi.seq.length;
    cand.push({ N: vn.seq, I: vi.seq, node, dom, D, lb: D + S.finishLB(dom) });
  }
  cand.sort((u, v) => u.lb - v.lb);
  let best = null;
  for(const e of cand){
    const top = best ? best.total : Infinity;
    if(e.lb > top) break;
    const qc = S.qtCap(e.dom, qt);
    const fl = S.finishLen(e.dom, Math.min(top - e.D + 2, 30), qc);
    if(fl < 0) continue;
    let q = S.qtLB(e.dom);
    while(q < Math.min(qc, 24) && S.finishLen(e.dom, fl, q) < 0) q++;
    const r = S.htrFinish(e.dom, 4, 300, fl, Math.min(q, qc));
    if(!r) continue;
    const hn = S.fromDomino(r.nm, a), hi = S.fromDomino(r.im, a), hfin = S.fromDomino(r.fin, a);
    const lin = reduce(e.N.concat(hn, hfin, C.invertSeq(hi), C.invertSeq(e.I)));
    const qn = S.qtOf(r.nm.concat(r.fin, C.invertSeq(r.im)));      // in the DR frame
    if(best && (lin.length > best.total || (lin.length === best.total && (qn > best.qt ||
        (qn === best.qt && r.htr >= best.htr))))) continue;
    best = { total: lin.length, lin, qt: qn, htr: r.htr, e, hf: { nm: hn, im: hi, fin: hfin } };
  }
  // DR-breaking finishes that beat the best so far (each variant of the last blocks)
  let bb = null;
  // (a tie in length goes to the one written without a cancellation at the DR joint)
  if(brk && (brk.h1 || brk.ax || brk.h2)) for(const e of cand){
    const top = bb ? bb.lin.length : (best ? best.total : 99) - 1;
    // +2: the finish may cancel into the DR's last moves (B + F B' ... is 2 moves shorter)
    const cap = top - e.D + 2;
    if(cap < 1 || e.lb - BRK_SL > top) continue;
    const r = brkFinish(X0, e.N, e.I, e.dom, a, cap, brk, 1500, S.qtCap(e.dom, qt));
    if(!r || r.lin.length > top) continue;
    const wr = e.D + r.F.length;
    if(!bb || r.lin.length < bb.lin.length || wr < bb.wr) bb = { ...r, e, wr };
  }
  if(bb){
    const e = bb.e, sub = htrOf(e.node, a);
    const seg = [e.N.join(' '), e.I.length ? '(' + e.I.join(' ') + ')' : ''].filter(Boolean).join(' ') || '.';
    if(bb.alt){
      const fw = finWrite(bb.alt, !e.N.length && e.I.length > 0);
      return { total: bb.lin.length, lin: bb.lin, qt: bb.qt,
               lines: [[seg, 'DR (' + AX[a] + (sub ? ', ' + sub.name + ',' + sub.edges + 'e' : '') + ')', e.D]],
               finText: fw.finText, htrText: fw.htrText, restText: fw.restText, htrMoves: htrAdd(e.N, e.I, fw) };
    }
    return { total: bb.lin.length, lin: bb.lin, qt: bb.qt, brk: bb.type,
             lines: [[seg, 'DR (' + AX[a] + (sub ? ', ' + sub.name + ',' + sub.edges + 'e' : '') + ')', e.D]],
             finText: bb.F.join(' '), brkRows: brkRowsOf(bb.rows, e.D, bb.lin.length) };
  }
  if(!best) return null;
  const e = best.e, sub = htrOf(e.node, a);
  const seg = [e.N.join(' '), e.I.length ? '(' + e.I.join(' ') + ')' : ''].filter(Boolean).join(' ') || '.';
  const fw = finWrite(best.hf, !e.N.length && e.I.length > 0);
  return { total: best.total, lin: best.lin, qt: best.qt,
           lines: [[seg, 'DR (' + AX[a] + (sub ? ', ' + sub.name + ',' + sub.edges + 'e' : '') + ')', e.D]],
           finText: fw.finText, htrText: fw.htrText, restText: fw.restText, htrMoves: htrAdd(e.N, e.I, fw) };
}
function rowFinish(x, scramble, g, o = {}){
  x = { ...x, goal: g };
  const segOf = (n, i) => [n.join(' '), i.length ? '(' + i.join(' ') + ')' : ''].filter(Boolean).join(' ') || '.';
  // o.from: the first step (EO, wrong-axis EO, ...) the row is read through, as in Best
  // solutions; without it (or if it does not read) the row is written as one line
  const fr = o.from && o.from !== 'all' ? o.from : null;
  if(g === 'DR'){
    if(fr && (o.drTries || o.drLim)){
      const fl = { edh: fr === 'eo', wrongAxis: fr === 'wa', eoFree: fr === 'ef' };
      for(const L of o.drTries || [o.drLim]){
        let v = null;
        try{ v = verbalise([x], { ...L, ...fl, qt: o.qt }, scramble); }catch(e){}
        if(v && v.length) return v.slice().sort((p, q) => p.total - q.total || (p.qt || 0) - (q.qt || 0))[0];
      }
    }
    return drRowFinish(x, scramble, o.qt, o.brk);
  }
  if(/^fe/.test(g)){
    const f = feFinish(x, scramble, g, o.fx || FX_DEF, o.qt, Infinity, o.brk);
    if(!f) return null;
    let r = null;
    if(fr === 'seo') for(const XS of o.xsTries || [o.xsSet]){
      try{ r = xsRead(x, scramble, XS); }catch(e){}
      if(r) break;
    }
    return { total: f.total, lin: f.lin, lines: [...feLines(x, f, r ? [...r.lines.slice(0, -1), [r.lines[r.lines.length - 1][0], o.lab, x.len]]
                                                       : [[segOf(x.nm, x.im), o.lab, x.len]]),
             [f.fixText || '.', 'slice fix \u2192 DR (' + AX[f.axis] + ', ' + f.sub.name + ',' + f.sub.edges + 'e)', f.drLen]],
             finText: f.finText, htrText: f.htrText, restText: f.restText, htrMoves: f.htrMoves };
  }
  if(/^0c/.test(g)){
    if(fr) for(const Z of o.zcTries || [o.set || {}]){
      const r = zcFinish({ ...x }, scramble, { ...Z, eoOn: fr === 'eo', shOn: fr === 'sh' },
                         o.zfx || ZX_DEF, o.qt);
      if(r) return r;
    }
    return zcFinish(x, scramble, { ...(o.set || {}), rowLab: o.lab }, o.zfx || ZX_DEF, o.qt);
  }
  if(g === 'pseudo'){
    if(fr && (o.psTries || o.psSet)) for(const P of o.psTries || [o.psSet]){
      const ln = P.lanes || {};
      const lim = { ...P, noStaged: true, qt: o.qt, span: null,
                    lanes: { n: { ...(ln.n || {}), on: fr === 'eo' }, z: { ...(ln.z || {}), on: fr === 'z' } } };
      let r = null;
      try{ r = pseudoRoute([x], lim, scramble); }catch(e){}
      if(r) return { ...r, approx: true };
    }
    const X0 = C.applySeq(C.initState(), C.parseScramble(scramble));
    const node = frameNode(X0, x.nm, x.im);
    const f = psFinish(node, x.axis, x.layer, psKOf(o.psSet && o.psSet.psFix, x.layer), 30, o.qt);
    if(!f) return null;
    // the row, its DR, then the finish written as in Best solutions
    const drNode = C.applySeq(node, f.toDR), h = htrOf(drNode, f.drAxis);
    const tl = psTail(drNode, f.drAxis, f.fin, x.nm.concat(f.toDR), x.im, o.qt, f.qcap);
    return { total: tl.lin.length, lin: tl.lin, approx: true,
             lines: [[segOf(x.nm, x.im), o.lab, x.len],
                     [f.toDR.join(' ') || '.', 'DR (' + AX[f.drAxis] + (h ? ', ' + h.name + ',' + h.edges + 'e' : '') + ')', tl.before]],
             finText: tl.finText, htrText: tl.htrText, restText: tl.restText, htrMoves: tl.htrMoves };
  }
  return null;
}
function zcFinish(x, scramble, set, fx = ZX_DEF, qt = null, cap = Infinity){
  if(x.__zf !== undefined) return x.__zf;
  // a row picked by hand (set.rowLab) is finished from its own state, read or not
  const r0 = set && set.rowLab
    ? { lines: [[[x.nm.join(' '), x.im.length ? '(' + x.im.join(' ') + ')' : ''].filter(Boolean).join(' ') || '.',
                 set.rowLab, x.nm.length + x.im.length]] }
    : zcRead(x, scramble, set);
  if(!r0){ delete x.__zp; return (x.__zf = null); }
  const { pool, X0, trig } = zcPool(x, scramble, fx);
  let best = null;
  // from the DR-0cXe: its own subset's limit, less the DR step's quarter turns on the DR
  // axis (the trigger's side turns are not on it)
  const capT = qt && qt.__from ? qtCapType(htrOf(frameNode(X0, x.nm, x.im), x.axis || 0), qt) : null;
  const open = st => {
    const out = [];
    for(const vn of blockVariants(st.N, st.y.axis)) for(const vi of blockVariants(st.I, st.y.axis)){
      const node = frameNode(X0, vn.seq, vi.seq);
      if(!C.isDR(node, st.y.axis) || ![0, 1, 2].every(t => t === st.y.axis || C.eoSolved(node, t))) continue;
      const dom = S.toDomino(node, st.y.axis);
      const D = reduce(vn.seq).length + reduce(vi.seq).length;
      out.push({ y: st.y, N: vn.seq, I: vi.seq, en: vn.ed, ei: vi.ed, dom, D, lb: D + S.finishLB(dom) });
    }
    return out.sort((u, v) => u.lb - v.lb);
  };
  const brk = set && set.brk, SL = brk && (brk.h1 || brk.ax || brk.h2) ? BRK_SL : 0;
  cap = cap + SL;              // (the DR-move finish up to the cap + BRK_SL; its DR then gets a breaking one)
  const qcOf = e => capT != null ? capT - qtAx(e.N.slice(x.nm.length).concat(e.I.slice(x.im.length)), e.y.axis) : S.qtCap(e.dom, qt);
  for(const st of pool){
    if(st.lb > Math.min(best ? best.total : Infinity, cap)) break;
  for(const e of open(st)){
    const top = Math.min(best ? best.total : Infinity, cap);
    if(e.lb > top) break;
    const qc = qcOf(e);
    if(qc < 0) continue;
    const fl = S.finishLen(e.dom, Math.min(top - e.D + 2, 30), qc);
    if(fl < 0) continue;
    // the fewest quarter turns among the optimal finishes
    let q = S.qtLB(e.dom);
    while(q < Math.min(qc, 24) && S.finishLen(e.dom, fl, q) < 0) q++;
    const r = S.htrFinish(e.dom, 4, 300, fl, Math.min(q, qc));
    if(!r) continue;
    const a = e.y.axis;
    const hn = S.fromDomino(r.nm, a), hi = S.fromDomino(r.im, a), hfin = S.fromDomino(r.fin, a);
    const lin = reduce(e.N.concat(hn, hfin, C.invertSeq(hi), C.invertSeq(e.I)));
    if(lin.length > top) continue;
    const qn = S.qtOf(r.nm.concat(r.fin, C.invertSeq(r.im)));      // in the DR frame
    if(best && (lin.length > best.total || (lin.length === best.total && (qn > best.qt ||
        (qn === best.qt && r.htr >= best.htr))))) continue;
    best = { total: lin.length, lin, qt: qn, htr: r.htr, e, hf: { nm: hn, im: hi, fin: hfin }, qc, fl };
  } }
  // DR-breaking on the DR of the best DR-move finish
  if(SL && best){
    const e = best.e;
    const bb = brkFamily(X0, e.N, e.I, e.dom, e.y.axis, best.fl, best.total - 1, brk, best.qc);
    if(bb) best = { total: bb.total, lin: bb.b.lin, qt: bb.b.qt, htr: bb.hf.htr || 0, e, hf: bb.hf };
  }
  delete x.__zp;
  if(!best) return (x.__zf = null);
  // the lines: the reading up to the DR-0cXe, the DR step, the finish
  const e = best.e, y = e.y;
  const lines = r0.lines.map(l => l.slice());
  const seg = (n, i) => [n.join(' '), i.length ? '(' + i.join(' ') + ')' : ''].filter(Boolean).join(' ') || '.';
  const hz = htrOf(frameNode(X0, e.N, e.I), y.axis);
  // The change of the last blocks is written into the DR step's own moves; the DR-0cXe's moves
  // stay as they are (another turn there makes another state): what it changes of them opens
  // the finish on that side instead.
  const own = (y1, ed) => { const o = y1.slice(), open = [];
    for(const { f, a, d } of ed){
      let k = -1; for(let j = o.length - 1; j >= 0 && k < 0; j--) if(o[j][0] === f) k = j;
      if(k < 0 || C.FACE_AXIS[f] !== C.FACE_AXIS[o[o.length - 1][0]]
         || o.slice(k).some(m => C.FACE_AXIS[m[0]] !== C.FACE_AXIS[f])){ open.push(C.mkMove(f, d)); continue; }
      if(a) o[k] = C.mkMove(f, a); else o.splice(k, 1);
    }
    return [o, open]; };
  const [yn, on] = own(y.nm, e.en), [yi, oi] = own(y.im, e.ei);
  const N1 = x.nm.concat(yn), I1 = x.im.concat(yi);
  let hf = best.hf;
  if(on.length || oi.length) hf = hf.brk ? { ...hf, nm: reduce(on.concat(hf.nm, C.invertSeq(oi))) }
                                         : { ...hf, nm: reduce(on.concat(hf.nm)), im: reduce(oi.concat(hf.im)) };
  // (counted with what cancels into the DR-0cXe's moves)
  lines.push([seg(yn, yi), 'DR (' + AX[y.axis] + (hz ? ', ' + hz.name + ',' + hz.edges + 'e' : '') + ')',
              reduce(N1).length + reduce(I1).length]);
  const fw = finWriteB(hf, lines[lines.length - 1][0].startsWith('('));
  return (x.__zf = { total: best.total, lin: best.lin, qt: best.qt, lines, trig, finText: fw.finText,
                     htrText: fw.htrText, restText: fw.restText, htrMoves: htrAdd(N1, I1, fw),
                     ...(best.hf.brk ? { brk: best.hf.brk.type } : {}),
                     fin: hf.nm.concat(hf.fin, C.invertSeq(hf.im)) });
}

// ===== FR subsets (the article "FR subsetの定義・名前の付け方・判断方法") =====
// The corner FR subset (52) and the edge FR subset (22) of a DR state, read in the DR
// frame the way the article reads them: column cycles, then the extra checks.  Checked
// against the definition (classes under FR moves before and after, and mirror): every
// corner and edge state gets the name of its own class, and the number in the name is
// its UT count to FR.
const FRS = (() => {
  const MV = ['U', 'U2', "U'", 'D', 'D2', "D'"];
  const mc = {}, me = {};
  for(const m of MV){ const st = C.applySeq(C.initState(), [m]); mc[m] = Array.from(st.cp); me[m] = Array.from(st.ep.slice(0, 8)); }
  const postC = (p, m) => p.map((_, k) => p[mc[m][k]]), postE = (p, m) => p.map((_, k) => p[me[m][k]]);
  const ringCanon = bits => { const n = bits.length; let best = null;
    for(const b of [bits, bits.slice().reverse()]) for(let r = 0; r < n; r++){
      const t = b.slice(r).concat(b.slice(0, r)).join(''); if(best === null || t < best) best = t; }
    return best; };
  const canon = rs => rs.map(ringCanon).sort((a, b) => a.length - b.length || (a < b ? -1 : a > b ? 1 : 0)).join('・');
  const cs = t => canon(t.split('・').map(r => r.split('').map(Number)));
  // column cycle: down the column to the other layer, then to where that piece's partner is
  const cyc = p => { const pos = new Array(8); p.forEach((x, k) => pos[x] = k);
    const seen = new Array(8).fill(false), rings = [];
    for(let s0 = 0; s0 < 8; s0++){ if(seen[s0]) continue; const r = []; let k = s0;
      while(!seen[k]){ seen[k] = true; r.push(k); const q = (k + 4) % 8; seen[q] = true; r.push(q); k = pos[(p[q] + 4) % 8]; }
      rings.push(r); }
    return rings; };
  // ---- corners ----
  const sigC = p => { const bad = new Set(H.badPositions(p));
    let rings = cyc(p).map(r => r.map(k => bad.has(k) ? 1 : 0));
    if(rings.flat().filter(Boolean).length > 4) rings = rings.map(r => r.map(x => 1 - x));
    return canon(rings); };
  const T = [['0c0','00・00・00・00','0c0:0'],['0c0','0000・0000','0c0:2'],['0c3','00・00・0000','0c3:7α'],['0c3','00000000','0c3:7β'],['0c4','00・000000','0c4:6'],
    ['2c3','00・001001','2c3:3α'],['2c3','00・000011','2c3:3β|2c3:3γ'],['2c3','11・000000','2c3:3δ'],['2c3','00000101','2c3:5'],
    ['2c4','00・000101','2c4:4α'],['2c4','00001001','2c4:4β|2c4:4γ'],['2c4','0000・0101','2c4:4δ'],['2c4','00000011','2c4:6α|2c4:6β'],['2c4','00・00・0011','2c4:6γ|2c4:6δ'],['2c4','00・11・0000','2c4:6ε'],
    ['2c5','00010001','2c5:5α'],['2c5','00・00・0101','2c5:5β'],['2c5','0000・0011','2c5:7α|2c5:7β'],['2c5','00・00・00・11','2c5:7γ'],
    ['4a1','01010101','4a1:1'],['4a1','00110011','4a1:3α|4a1:3β'],['4a1','00・00・1111','4a1:5'],['4a1','11・11・0000','4a1:5'],
    ['4a2','00・00・11・11','4a2:4α'],['4a2','0000・1111','4a2:4β'],['4a2','0101・0101','4a2:6α'],['4a2','0011・0011','4a2:6β|4a2:6γ'],
    ['4a3','00101101',':5α'],['4a3','00・11・0011',':5β'],['4a3','00001111',':5γ'],['4a3','0011・0101',':7'],
    ['4a4','00101011',':6α'],['4a4','00・001111',':6β'],['4a4','11・000011',':6β'],
    ['4b2','00・11・0101','4b2:2α'],['4b2','0011・0011','4b2:2β'],['4b2','00・011011','4b2:4α'],['4b2','11・001001','4b2:4α'],['4b2','00010111','4b2:4β|4b2:4γ'],
    ['4b5','00・010111','4b5:5α'],['4b5','11・000101','4b5:5α'],['4b5','00011011','4b5:5β'],['4b5','00100111','4b5:5β']];
  const TAB = new Map();
  for(const [h, t, n] of T) for(const hh of h === '4a3' ? ['4a3','4b3'] : h === '4a4' ? ['4a4','4b4'] : [h])
    TAB.set(hh + '|' + cs(t), n.startsWith(':') ? hh + n : n);
  const has = (t, list) => list.some(x => cs(x) === t);
  // NISS partners: read again after U2, or after a quarter turn (4b2: both)
  const resolve = (p, n) => {
    if(!n || !n.includes('|')) return n;
    const a = n.split('|')[0], h = a.split(':')[0];
    const u2 = sigC(postC(p, 'U2')), q = sigC(postC(p, 'U'));
    if(h === '2c3') return has(u2, ['00・000011','11・000000']) ? '2c3:3β' : '2c3:3γ';
    if(a === '2c4:4β') return has(u2, ['00001001','0000・0101','00・00・0011']) ? '2c4:4β' : '2c4:4γ';
    if(a === '2c4:6α') return has(u2, ['00000011','00・00・0011','00・11・0000']) ? '2c4:6α' : '2c4:6β';
    if(a === '2c4:6γ') return has(u2, ['00000011','00・11・0000']) ? '2c4:6γ' : '2c4:6δ';
    if(h === '2c5') return has(u2, ['00010001','00・00・0101']) ? '2c5:7α' : '2c5:7β';
    if(h === '4a1') return has(q, ['0011・0011','00・11・0101','00・00・11・11','0000・1111']) ? '4a1:3α' : '4a1:3β';
    if(h === '4a2') return has(q, ['0011・0101','00・11・0011','00・00・1111','11・11・0000']) ? '4a2:6β' : '4a2:6γ';
    if(h === '4b2'){
      if(has(u2, ['00・011011','11・001001'])) return '4b2:4β';
      if(has(u2, ['00・11・0101','0011・0011'])) return '4b2:4γ';
      return has(q, ['00000101','00110011','00・00・1111','11・11・0000']) ? '4b2:4β' : '4b2:4γ';
    }
    return n;
  };
  const corner = cp => { const p = Array.from(cp); return resolve(p, TAB.get(S.htrSubset(p).name + '|' + sigC(p))) || null; };
  // ---- edges (the U/D-layer edges) ----
  const ORB = [0,0,1,1,0,0,1,1];          // M slice (F/B columns) or S slice (L/R)
  const COL = [0,2,1,3,0,2,1,3];          // F 0, L 1, B 2, R 3: clockwise seen from U
  const edge = (ep, four) => {
    let p = Array.from(ep).slice(0, 8);
    let nb = p.filter((x, k) => ORB[x] !== ORB[k]).length;
    if(nb > 4){ if(!four) return nb + 'e'; p = postE(postE(p, 'U'), "D'"); nb = 8 - nb; }
    const bad = k => ORB[p[k]] !== ORB[k];
    const ty = k => { const d = (COL[p[k]] - COL[k] + 4) % 4; return d === 0 ? 's' : d === 2 ? 'o' : d === 1 ? 'cw' : 'ccw'; };
    const rings = cyc(p), bits = rings.map(r => r.map(k => bad(k) ? 1 : 0)), sg = canon(bits);
    const per = [0, 0, 0, 0]; for(let k = 0; k < 8; k++) if(bad(k)) per[COL[k]]++;
    const pl = nb === 0 ? '0e' : nb === 2 ? '2e' : per.every(x => x === 1) ? '4f'
             : per.filter(x => x === 2).length === 2 ? '4h' : '4g';
    const nm = t => pl + ':' + t, all = [0,1,2,3,4,5,6,7];
    const two = () => rings.filter(r => r.length === 2), lng = () => rings.find(r => r.length === 6);
    if(pl === '0e'){
      if(sg === cs('00・00・00・00')){ const t = all.map(ty); return nm(t.every(x => x === t[0]) ? '0' : '4'); }
      if(sg === cs('0000・0000')) return nm('2');
      if(sg === cs('00・00・0000')) return nm('3');
    }
    if(pl === '2e'){
      if(sg === cs('00010001')){ const g = all.filter(k => !bad(k)).map(ty); return nm(g.filter(x => x === g[0]).length === 3 ? '2α' : '3β'); }
      if(sg === cs('00・00・0101')){ const t2 = two(); return nm(ty(t2[0][0]) === ty(t2[1][0]) ? '2β' : '4'); }
      if(sg === cs('00・000101')){ const t0 = ty(two()[0][0]); return nm(lng().filter(k => !bad(k) && ty(k) === t0).length === 3 ? '3α' : '3γ'); }
    }
    if(pl === '4f'){
      if(sg === cs('01010101')){ const g = all.filter(k => !bad(k)).map(ty); return nm(g.every(x => x === g[0]) ? '1' : '3γ'); }
      if(sg === cs('0101・0101')) return nm('2');
      if(sg === cs('00101101')) return nm('3α');
      if(sg === cs('0011・0011')) return nm('3β');
    }
    if(pl === '4g'){
      if(sg === cs('00・011011')){ const t0 = ty(two()[0][0]); return nm(lng().filter(k => !bad(k)).every(k => ty(k) === t0) ? '2' : '3β'); }
      if(sg === cs('001001・11')){ const t0 = ty(two()[0][0]); return nm(lng().filter(k => bad(k)).every(k => ty(k) === t0) ? '2' : '3β'); }
      if(sg === cs('00101101')) return nm('3α');
      if(sg === cs('00・0011・11')) return nm('3γ');
    }
    if(pl === '4h'){
      if(sg === cs('00・0011・11')) return nm('3γ');
      if(sg === cs('0011・0011')) return nm('3β');
      if(sg === cs('00・00・11・11')) return nm('4');
    }
    return pl;
  };
  // "4a1:3α,4h:3β" for a DR state on axis a (null when it is not a DR there)
  const of = (node, a) => {
    if(!C.isDR(node, a)) return null;
    const d = S.toDomino(node, a), c = corner(d.cp);
    if(!c) return null;
    // 6 or 8 bad corners are read as 2 or 0 after a U D', so the edges are read after it too
    let ep = Array.from(d.ep).slice(0, 8);
    if(H.tetradN(d.cp) > 4) ep = postE(postE(ep, 'U'), "D'");
    return c + ',' + edge(ep, /^4/.test(c));
  };
  return { corner, edge, of };
})();
// the FR subset of a found DR row (kept on the row)
function frOf(x, scramble){
  if(x.__fr !== undefined) return x.__fr;
  try{ const X0 = C.applySeq(C.initState(), C.parseScramble(scramble));
       return (x.__fr = FRS.of(frameNode(X0, x.nm, x.im), x.axis)); }catch(e){ return (x.__fr = null); }
}

// ===== DR-breaking finishes =====
// A finish from a DR (UD frame) that leaves the DR on the way.  Three kinds:
//  h1 (HTR-1s):   a kernel s1 W s2 - two opposite-face quarter turns on a side axis, half
//                 turns, two more on the same axis (R L' U2 R' L) - after or before DR moves
//  ax (axis switch, "4a1,4e"): DR moves to a state that is a DR on a second axis too,
//                 then that axis's DR moves (U R2 U | F U2 R2 L2 D2 B')
//  h2 (HTR-2s):   a kernel A Z A' - two slices on two axes, one or two moves, the two slices
//                 back (R' L U' D | R | U D' R L')
// Kernels are DR elements, so "kernel then DR moves" and "DR moves then kernel" are both
// DR-move finishes of a composed state (K then D for the kernel at the end, D then K for
// the kernel at the start).  Only kernels a DR-move sequence of the same length cannot
// replace are kept, one per effect (the shortest).
const BRK = (() => {
  let KS = null, T2 = null;
  const I0 = () => C.initState();
  const stOf = seq => C.applySeq(C.initState(), seq);
  const domOf = s => ({ cp: Int8Array.from(s.cp), ep: Int8Array.from(s.ep) });
  // "a then b" for domino perms
  const cmp = (a, b) => { const cp = new Int8Array(8), ep = new Int8Array(12);
    for(let p = 0; p < 8; p++) cp[p] = a.cp[b.cp[p]];
    for(let p = 0; p < 12; p++) ep[p] = a.ep[b.ep[p]];
    return { cp, ep }; };
  const keyOf = d => d.cp.join('') + '|' + d.ep.join(',');
  const f4 = [6, 2, 1, 1];
  const rank4 = p => { let r = 0; for(let i = 0; i < 4; i++){ let c = 0; for(let j = i + 1; j < 4; j++) if(p[j] < p[i]) c++; r += c * f4[i]; } return r; };
  const idx4 = i => { const av = [0, 1, 2, 3], p = new Int8Array(4);
    for(let k = 0; k < 4; k++){ const q = (i / f4[k]) | 0; i %= f4[k]; p[k] = av.splice(q, 1)[0]; } return p; };
  const okSeq = seq => { for(let i = 1; i < seq.length; i++){
      const a = seq[i - 1][0], b = seq[i][0];
      if(a === b) return false;
      if(C.FACE_AXIS[a] === C.FACE_AXIS[b] && 'URFDLB'.indexOf(a) > 'URFDLB'.indexOf(b)) return false; }
    return true; };
  const seqs = (moves, n) => { let out = [[]];
    const all = [];
    for(let k = 0; k < n; k++){ const nx = [];
      for(const s of out) for(const m of moves){ const t = s.concat([m]); if(okSeq(t)){ nx.push(t); all.push(t); } }
      out = nx; }
    return all; };
  const Q = f => [f, f + "'"];
  const pairs = (a, b) => [[a, b], [a, b + "'"], [a + "'", b], [a + "'", b + "'"]];
  const slices = (a, b) => [[a, b + "'"], [a + "'", b]];
  const AXF = { 0: ['U', 'D'], 1: ['R', 'L'], 2: ['F', 'B'] };
  function kernels(){
    if(KS) return KS;
    const best = new Map();
    const add = (type, parts) => {
      const seq = [].concat(...parts);
      if(!okSeq(seq)) return;
      const s = stOf(seq);
      // a DR as a whole: the edges' orientation too (isDR looks at the corners and the slice)
      if(!W.isDR(s, 0)) return;
      const d = domOf(s), k = keyOf(d);
      const o = best.get(k);
      if(o && o.len <= seq.length) return;
      best.set(k, { type, parts, seq, len: seq.length, dom: d, qt: S.qtOf(seq) });
    };
    // h1: s1 W s2 on a side axis, W 1 to 3 half turns off that axis
    for(const ax of [1, 2]){
      const [a, b] = AXF[ax];
      const H = ['U2', 'D2', ...[1, 2].filter(t => t !== ax).flatMap(t => AXF[t].map(f => f + '2'))];
      const W = seqs(H, 3);
      for(const s1 of pairs(a, b)) for(const w of W) for(const s2 of pairs(a, b)) add('h1', [s1, w.concat(s2)]);
    }
    // h2: A Z A' with two slices on two axes, Z one or two moves
    const ALL = C.MOVES;
    const Z = seqs(ALL, 2);
    for(const x of [0, 1, 2]) for(const y of [0, 1, 2]){ if(x === y) continue;
      for(const a1 of slices(...AXF[x])) for(const a2 of slices(...AXF[y]))
        for(const b2 of slices(...AXF[y])) for(const b1 of slices(...AXF[x]))
          for(const z of Z) add('h2', [a1.concat(a2), z, b2.concat(b1)]);
    }
    // keep a kernel only if no DR-move sequence of its length (or less) does the same
    KS = [...best.values()].filter(k => S.finishLen(k.dom, k.len) < 0);
    KS.sort((u, v) => u.len - v.len);
    return KS;
  }
  // ---- axis switch: DR moves to a DR on a second axis b, then b's DR moves ----
  function tab2(){
    if(T2) return T2;
    const F = S.buildFinish();
    const DMV = ['U','U2',"U'",'D','D2',"D'",'R2','L2','F2','B2'];
    const ueM = DMV.map(m => stOf([m]).ep.slice(0, 8));
    const layer = f => { const e = stOf([f]).ep; const r = new Set(); for(let p = 0; p < 12; p++) if(e[p] !== p) r.add(p); return r; };
    // the 70 ways to place four marked pieces on the eight U/D-layer positions
    const M2I = new Int16Array(256).fill(-1), I2M = [];
    for(let m = 0; m < 256; m++){ let c = 0; for(let k = 0; k < 8; k++) if(m >> k & 1) c++; if(c === 4){ M2I[m] = I2M.length; I2M.push(m); } }
    const MM = ueM.map(pm => { const t = new Int16Array(70);
      for(let i = 0; i < 70; i++){ const m = I2M[i]; let r = 0; for(let p = 0; p < 8; p++) if(m >> pm[p] & 1) r |= 1 << p; t[i] = M2I[r]; }
      return t; });
    // the goal: an HTR (corners in the half-turn group, M edges on M, S on S)
    const g96 = new Uint8Array(40320);
    { const hm = ['U2','D2','R2','L2','F2','B2'], q = [I0()]; g96[0] = 1;
      for(let i = 0; i < q.length; i++) for(const m of hm){ const s2 = C.applyMove(q[i], m), k = H.permIndex(s2.cp);
        if(!g96[k]){ g96[k] = 1; q.push(s2); } } }
    const L1 = layer('F'), L2 = layer('B');
    let tm = 0; for(let p = 0; p < 8; p++) if(!L1.has(p) && !L2.has(p)) tm |= 1 << p;
    const tgt = M2I[tm];
    const dist = new Uint8Array(40320 * 70).fill(255);
    const q = new Int32Array(40320 * 70); let h = 0, t = 0;
    for(let c = 0; c < 40320; c++) if(g96[c]){ dist[c * 70 + tgt] = 0; q[t++] = c * 70 + tgt; }
    while(h < t){ const s2 = q[h++], c = (s2 / 70) | 0, m = s2 % 70, nd = dist[s2] + 1;
      for(let k = 0; k < 10; k++){ const ns = F.CP[k][c] * 70 + MM[k][m]; if(dist[ns] === 255){ dist[ns] = nd; q[t++] = ns; } } }
    const per = { tm, dist, g96 };
    return (T2 = { F, DMV, MM, M2I, per });
  }
  const maskOf = (ep, tm) => { let r = 0; for(let p = 0; p < 8; p++) if(tm >> ep[p] & 1) r |= 1 << p; return r; };
  // the shortest axis-switch finish of at most `cap` moves, or null
  function axisSwitch(D, cap, budget, qcap = Infinity){
    const T = tab2(), F = T.F, P = T.per, dist = P.dist;
    const ue0 = new Int8Array(8); for(let i = 0; i < 8; i++) ue0[i] = D.ep[i];
    const se0 = new Int8Array(4); for(let i = 0; i < 4; i++) se0[i] = D.ep[8 + i] - 8;
    let best = null, B = cap, nodes = 0, done = true;
    const path = [];
    const maxNodes = Infinity;   // no cut: every axis-switch finish within the cap is searched
    // DR moves to an HTR (counted at the move that enters it: half turns after that stay
    // in the HTR and belong to the finish), then a DR finish on axis RL or FB
    const run = (a, u, s, m, dep, lf, inH) => {
      if(++nodes > maxNodes) throw 'time';
      const h = dist[a * 70 + m];
      // a finish on the second axis only helps if it is shorter than the DR-move finish
      // from the same HTR, and no such finish has fewer than 5 moves
      if(dep + h + 5 > B) return;
      if(h === 0 && !inH && (qcap === Infinity || S.qtOf(path.slice(0, dep)) <= qcap)){
        const cp = H.indexPerm(a), ue = H.indexPerm(u), se = idx4(s);
        const ep = new Int8Array(12); for(let i = 0; i < 8; i++) ep[i] = ue[i]; for(let i = 0; i < 4; i++) ep[8 + i] = se[i] + 8;
        for(const b of [1, 2]){
          const db = S.toDomino({ cp, ep }, b);
          if(dep + Math.max(5, S.finishLB(db)) > B) continue;
          const L = S.finishLen(db, B - dep);
          if(L > 0){ best = { b, P: path.slice(0, dep), db, L, len: dep + L }; B = dep + L - 1; }
        }
      }
      for(let k = 0; k < 10; k++){
        const mv = T.DMV[k], f = mv[0];
        if(f === lf) continue;
        if(lf && C.FACE_AXIS[f] === C.FACE_AXIS[lf] && 'URFDLB'.indexOf(lf) > 'URFDLB'.indexOf(f)) continue;
        if(h === 0 && mv[1] === '2') continue;            // stays in the HTR
        path[dep] = mv;
        run(F.CP[k][a], F.UE[k][u], F.SE[k][s], T.MM[k][m], dep + 1, f, h === 0);
      }
    };
    try{ run(H.permIndex(D.cp), H.permIndex(ue0), rank4(se0), T.M2I[maskOf(D.ep, P.tm)], 0, '', false); }
    catch(e){ if(e !== 'time') throw e; done = false; }
    if(!best) return done ? null : { timeout: true };
    const R = S.fromDomino(S.solveFinish(best.db, 1, best.L, best.L).sols[0], best.b);
    // the switch: the moves up to the first quarter turn of axis b (half turns before it
    // keep both DRs)
    const j = R.findIndex(m => C.FACE_AXIS[m[0]] === best.b && m[1] !== '2');
    return { type: 'ax', len: best.len, P: best.P, x: R.slice(0, j + 1), R: R.slice(j + 1), b: best.b, timeout: !done };
  }
  // is a UD-frame domino state an HTR?
  let G96 = null;
  function isHTR(d){
    if(!G96){ G96 = new Set(); const hm = ['U2','D2','R2','L2','F2','B2'];
      const q = [I0()]; G96.add(H.permIndex(q[0].cp));
      for(let i = 0; i < q.length; i++) for(const m of hm){ const s = C.applyMove(q[i], m), k = H.permIndex(s.cp); if(!G96.has(k)){ G96.add(k); q.push(s); } } }
    if(!G96.has(H.permIndex(d.cp))) return false;
    const T = tab2();
    return maskOf(d.ep, T.per.tm) === T.per.tm;
  }
  // the shortest DR-breaking finish of the kinds in `on` ({h1, ax, h2}) of at most cap
  // moves, for a UD-frame DR state D.  Returns the finish in parts (UD frame).
  // qcap: the most quarter turns, counted as the qt limits count them in the UD frame (U, D;
  // a U D' slice is 0; quarter turns of the side faces - R L', a second axis's F B - are
  // not counted)
  function find(D, cap, on, budget = 3000, qcap = Infinity){
    let best = null, B = cap;
    const c3 = [0, 0, 0];                    // the product's coordinates (no state is built)
    if(on.h1 || on.h2){
      S.buildTail();
      for(const K of kernels()){
        if(K.len > B) break;
        if(!on[K.type]) continue;
        for(const end of [true, false]){
          const rem = B - K.len, qc = qcap - K.qt;
          if(qc < 0 || (end ? S.dominoCoordsIn(K.dom, D, 0, rem, c3) : S.dominoCoordsIn(D, K.dom, 0, rem, c3)) < 0
             || !S.finOK(c3[0], c3[1], c3[2], rem)) continue;
          const L = S.finLenC(c3[0], c3[1], c3[2], rem, qc);
          if(L < 0) continue;
          best = { type: K.type, K, end, X: end ? cmp(K.dom, D) : cmp(D, K.dom), L, qc, len: K.len + L }; B = best.len - 1;
        }
      }
    }
    let ax = null;
    if(on.ax && B >= 2){ ax = axisSwitch(D, B, budget, qcap); if(ax && ax.timeout && !ax.len) ax = null; }
    if(ax) return ax;
    if(!best) return null;
    const P = best.L ? S.solveFinish(best.X, 1, best.L, best.L, best.qc).sols[0] : [];
    return { type: best.type, len: best.len, P, parts: best.K.parts, end: best.end };
  }
  // the finish as rows [moves, label] in the UD frame, in the order they are played
  function rows(r, D){
    const out = [];
    if(r.type === 'ax'){
      if(r.P.length){ const d = r.P.reduce((s, m) => cmp(s, domOf(stOf([m]))), D);
        out.push([r.P, isHTR(d) ? 'HTR' : 'setup']); }
      out.push([r.x, 'axis switch'], [r.R, 'finish']);
      return out;
    }
    const kp = r.type === 'h1' ? [[r.parts[0], 'HTR-1s'], [r.parts[1], 'finish']]
                               : [[r.parts[0], 'DR-2s'], [r.parts[1], 'HTR-2s'], [r.parts[2], 'finish']];
    if(r.end){
      if(r.P.length){ const d = r.P.reduce((s, m) => cmp(s, domOf(stOf([m]))), D);
        out.push([r.P, isHTR(d) ? 'HTR' : 'setup']); }
      out.push(...kp);
    } else {
      // the kernel first: its last part no longer ends the solve
      out.push(...kp.slice(0, -1), [kp[kp.length - 1][0], 'DR'], [r.P, 'finish']);
    }
    return out;
  }
  return { kernels, find, rows, tab2, isHTR };
})();
// a DR-breaking finish for a DR twin (normal-side nm2, inverse im2, DR axis ax, the
// UD-frame state dom), as an exact() result, if it beats `cap` moves of finish
const BRK_SL = 2;
const BRK_MEMO = new Map();
function brkFinish(X0, nm2, im2, dom, ax, cap, on, budget = 1500, qcap = Infinity){
  if(!on || cap < 1) return null;
  // the search depends only on the DR state and the limits: kept for the job (DR-Xs and
  // DR-0cXe reach the same DR through several fixes; the DR tab through its twins)
  const mk = JSON.stringify(dom) + '|' + cap + '|' + (on.h1 ? 1 : 0) + (on.ax ? 1 : 0) + (on.h2 ? 1 : 0) + '|' + budget + '|' + qcap;
  let r;
  if(BRK_MEMO.has(mk)) r = BRK_MEMO.get(mk);
  else { r = BRK.find(dom, cap, on, budget, qcap); if(BRK_MEMO.size > 20000) BRK_MEMO.clear(); BRK_MEMO.set(mk, r); }
  if(!r || r.timeout && !r.len) return null;
  const rowsU = BRK.rows(r, dom);
  const qt = S.qtOf([].concat(...rowsU.map(z => z[0])));
  if(qt > qcap) return null;
  const rows = rowsU.map(([mv, lab]) => [S.fromDomino(mv, ax), lab]);
  const F = [].concat(...rows.map(z => z[0]));
  // the axis switch row is named by the DR it makes, as the DR lines are
  const k = rows.findIndex(z => z[1] === 'axis switch');
  // (an empty switch row - the HTR already reached - has no move to name the axis by)
  if(k >= 0 && rows[k][0].length){
    const pre = [].concat(...rows.slice(0, k + 1).map(z => z[0]));
    const xm = rows[k][0];
    const b = C.FACE_AXIS[xm[xm.length - 1][0]];
    const node = frameNode(X0, nm2.concat(pre), im2);
    const sub = C.isDR(node, b) ? htrOf(node, b) : null;
    rows[k][1] = 'DR (' + AX[b] + (sub ? ', ' + sub.name + ',' + sub.edges + 'e' : '') + ')';
  }
  const lin = reduce(nm2.concat(F, C.invertSeq(im2)));
  const st = C.applySeq(X0, lin);
  for(let q = 0; q < 12; q++) if(st.ep[q] !== q || st.eo[0][q]) return null;
  for(let q = 0; q < 8; q++) if(st.cp[q] !== q || st.co[q] !== 0) return null;
  // The same moves are often an ordinary HTR + finish when read on one side: DR moves up
  // to an HTR, then the rest (F B' L2 F' B ... on the normal side is (F2 D2 L2 U') HTR,
  // (L2 U2 L2 B' F L2 B F') finish on the inverse).  Then it is written that way and is
  // not a DR-breaking solution; the side with the shorter HTR is used.
  // (read on whole cubes in the real axis; the HTR test takes the DR-frame form)
  const node0 = frameNode(X0, nm2, im2);
  const drMove = m => C.FACE_AXIS[m[0]] === ax || C.MOVE_AMT[m] === 2;
  const htrAt = (s0, seq) => { let t = s0; if(BRK.isHTR(S.toDomino(t, ax))) return 0;
    for(let k = 0; k < seq.length; k++){ if(!drMove(seq[k])) return -1;
      t = C.applyMove(t, seq[k]); if(BRK.isHTR(S.toDomino(t, ax))) return k + 1; }
    return -1; };
  const G = C.invertSeq(F);
  const kN = htrAt(node0, F), kI = htrAt(S.invert(node0), G);
  let alt = null;
  if(kN >= 0 && (kI < 0 || kN <= kI))
    alt = { nm: F.slice(0, kN), im: [], fin: F.slice(kN), htr: kN };
  else if(kI >= 0)
    alt = { nm: [], im: G.slice(0, kI), fin: C.invertSeq(G.slice(kI)), htr: kI };
  return { F, rows, lin, type: r.type, qt, alt };
}
// DR-breaking for the other families (DR-Xs, pseudo DR, DR-0cXe): their DR (the moves nm2 /
// im2 up to it, the UD-frame state dom, axis ax) gets a breaking finish when it beats the
// DR-move finish (fl moves, or none) and stays within top moves in all; it comes as the
// family's finish record: hf (an HTR + finish when it reads as one) or the moves as they are
function brkFamily(X0, nm2, im2, dom, ax, fl, top, on, qcap){
  if(!on || !(on.h1 || on.ax || on.h2)) return null;
  // a DR whose own DR-move finish is not within top + BRK_SL (fl < 0) is left out, as in the
  // DR tab: a breaking finish saves at most BRK_SL moves on the rows looked at
  if(fl < 0) return null;
  const D = nm2.length + im2.length;
  // +2: the finish may cancel into the DR's last moves; the total is checked after
  const cap = Math.min(fl - 1 + 2, top - D + 2, 22);
  if(cap < 5) return null;
  const b = brkFinish(X0, nm2, im2, dom, ax, cap, on, 1500, qcap);
  if(!b || b.lin.length > top) return null;
  return { b, total: b.lin.length, hf: b.alt ? b.alt : { nm: b.F, im: [], fin: [], htr: 0, brk: b } };
}
// a family's finish texts from its hf: a breaking finish that does not read as an HTR + finish
// is one finish line
// the HTR line's moves after nm / im (the moves up to the DR), what cancels into them taken off
function htrAdd(nm, im, fw){
  return reduce(nm.concat(fw.htrN || [])).length + reduce(im.concat(fw.htrI || [])).length
       - reduce(nm).length - reduce(im).length;
}
function finWriteB(hf, onI){
  return hf.brk ? { finText: hf.nm.join(' ') || '.', htrText: '', restText: '', htrLen: 0 } : finWrite(hf, onI);
}
// the rows of a DR-breaking finish with running counts from n0; the last one carries the total
// (written as one finish line: the steps inside a breaking finish are not named)
function brkRowsOf(rows, n0, total){
  const mv = rows.flatMap(([m]) => m);
  return [[mv.join(' ') || '.', 'finish', total]];
}
// "U (R F')" lines -> "normal|inverse" moves before the last line (a reading's first steps)
function prefixKey(lines){ const n = [], i = [];
  for(const [t] of lines){ let inv = false;
    for(const tok of String(t).replace(/[()]/g, m => ' ' + m + ' ').split(/\s+/)){
      if(!tok || tok === '.') continue;
      if(tok === '(') inv = true; else if(tok === ')') inv = false; else (inv ? i : n).push(tok); } }
  return n.join(' ') + '|' + i.join(' '); }
// keep, of the rows read from one RZP (the same key), those up to that key's shortest + span
function spanKeep(items, keyOf, lenOf, span){
  if(span == null) return items;
  const min = new Map(), ks = items.map(keyOf);
  items.forEach((e, j) => min.set(ks[j], Math.min(min.get(ks[j]) ?? 99, lenOf(e))));
  return items.filter((e, j) => lenOf(e) <= min.get(ks[j]) + span);
}
// Can a row read at all under these limits?  Only what is cheap to see from the moves: how far
// into each side the last quarter turns that a first step has to end on are.  Most rows of a
// long list fail here.  Every bound is the least the reading itself can count (a half turn on
// the same axis next to that quarter turn may be written after it), so a row that reads is
// never turned away.
const EF_LEN = Math.max(...[...EOFREE_ROWS_OF.keys()].map(k => k.split(' ').length));
const MOVE_AX = Object.fromEntries(MOVES.map((m, k) => [m, AXIS[k]])), MOVE_Q = Object.fromEntries(MOVES.map((m, k) => [m, AMT[k] !== 2]));
// where the last quarter turn on axis ax (off: not on it) in the first n moves ends
function lastEnd(q, n, ax, off){
  for(let k = n - 1; k >= 0; k--){ const m = q[k], a = MOVE_AX[m];
    if(!MOVE_Q[m] || (off ? a === ax : a !== ax)) continue;
    return k && !MOVE_Q[q[k - 1]] && MOVE_AX[q[k - 1]] === a ? k : k + 1; }
  return 0;
}
// The triggers of a set as numbers (two opposite faces in one order), to test the end of a
// side against: [their lengths, their codes]
const TAIL_SETS = new Map();
const mvCode = MOVE_NO, pairOrd = (x, y) => (x / 6 | 0) === (y / 6 | 0) && x > y;
function tailCode(q){ let c = 0; for(let k = 0; k < q.length; k++){ let x = q[k];
    if(k + 1 < q.length && pairOrd(x, q[k + 1])) x = q[k + 1]; else if(k && pairOrd(q[k - 1], x)) x = q[k - 1];
    c = c * 19 + x + 1; } return c; }
function tailSet(key, spells){
  let v = TAIL_SETS.get(key);
  if(!v){ const len = new Set(), codes = new Set();
    for(const t of spells()){ const q = t.split(' ').map(m => mvCode[m]); len.add(q.length); codes.add(tailCode(q)); }
    TAIL_SETS.set(key, v = { len: [...len].sort((x, y) => x - y), codes }); }
  return v;
}
// does side q end on one of these triggers, the last quarter turn off the axis keep before it
// within the first R moves?  E, for an EO that must have ended before the trigger (which may
// break it): [axis, moves it may still take on this side] for each EO axis
const TB = [], TREST = [];
function tailFits(q, T, keep, R, E){
  const n = q.length;
  for(const L of T.len){
    if(L > n) break;
    const p = n - L;
    // the trigger may start with either of two opposite faces
    const two = p > 0 && L > 0 && MOVE_AX[q[p - 1]] === MOVE_AX[q[p]];
    for(let alt = 0; alt <= (two ? 1 : 0); alt++){
      TB.length = L; for(let k = 0; k < L; k++) TB[k] = mvCode[q[p + k]];
      if(alt) TB[0] = mvCode[q[p - 1]];
      if(!T.codes.has(tailCode(TB))) continue;
      let r = q;
      if(alt){ r = TREST; r.length = p; for(let k = 0; k < p; k++) r[k] = q[k]; r[p - 1] = q[p]; }
      if(lastEnd(r, p, keep, true) <= R && (!E || lastEnd(r, p, E[0]) <= E[1] || lastEnd(r, p, E[2]) <= E[3])) return true;
    }
  }
  return false;
}
const maxOf = (v, o) => Math.max(v, ...Object.values(o || {}).filter(x => x != null));
function mayRead(nm, im, d, L){
  const N = nm.length, I = im.length, a = (d + 1) % 3, b = (d + 2) % 3;
  const eo = L.pairEO ? Math.max(L.eo, L.pairEOMax) : L.eo;
  if(L.edh !== false || L.ar){
    const na = lastEnd(nm, N, a), ia = lastEnd(im, I, a), nb = lastEnd(nm, N, b), ib = lastEnd(im, I, b), ea = na + ia, eb = nb + ib;
    {
      if(L.edh !== false){
        if(!L.useRZP){ if(ea <= eo || eb <= eo) return true; }
        else {
        const T = tailSet(triggerGroups(L.triggers || null), () => triggerGroups(L.triggers || null).keys());
        const R = (L.stepR || L.step) ? eo + maxOf(L.rzpS, L.rzpDrm) : maxOf(L.rzp, L.rzpDrm);
        if(tailFits(nm, T, d, R - lastEnd(im, I, d, true), [a, eo - ia, b, eo - ib]) || tailFits(im, T, d, R - lastEnd(nm, N, d, true), [a, eo - na, b, eo - nb])) return true; }
      }
      if(L.ar){
        // the AR ends at the last quarter turn on the DR axis on the DR step's side, on the
        // third axis on the other, where nothing follows
        const R = L.arStep !== false ? eo + (L.arS ?? 2) : (L.arMax ?? 6);
        for(const [e, t] of [[ea, b], [eb, a]]) if(e <= eo)
          if(lastEnd(nm, N, d) + lastEnd(im, I, t) <= R || lastEnd(im, I, d) + lastEnd(nm, N, t) <= R) return true;
      }
    }
  }
  if(L.wrongAxis){
    // the wrong-axis EO ends on its axis on one side; the RZP is kept by quarter turns on b on
    // the trigger's side and on the DR axis on the other
    const T = 5, n1 = Math.max(0, N - T), i1 = Math.max(0, I - T);
    let ok = false;
    for(let e = 0; e < 3 && !ok; e++) ok = lastEnd(nm, n1, e) <= L.waEo || lastEnd(im, i1, e) <= L.waEo;
    if(ok){
      if(L.waUseRZP === false) return true;
      const W = tailSet('wa', () => WA_SPELL_LEN.keys());
      const R = (L.stepW != null ? L.stepW : L.stepR || L.step) ? L.waEo + maxOf(L.waRzpS, L.waRzpDrm) : maxOf(L.waRzp, L.waRzpDrm);
      for(const x of [a, b])
        if(tailFits(nm, W, x, R - lastEnd(im, I, d, true)) || tailFits(im, W, x, R - lastEnd(nm, N, d, true))) return true;
    }
  }
  if(L.eoFree){
    const T = EF_LEN + 2, n1 = Math.max(0, N - T), i1 = Math.max(0, I - T);
    if(lastEnd(nm, n1, a) + lastEnd(im, I, a) <= L.efEom || lastEnd(nm, n1, b) + lastEnd(im, I, b) <= L.efEom
       || lastEnd(nm, N, a) + lastEnd(im, i1, a) <= L.efEom || lastEnd(nm, N, b) + lastEnd(im, i1, b) <= L.efEom){
      const key = 'ef' + (L.efTrg ? L.efTrg.map(x => x ? 1 : 0).join('') : '');
      const F = tailSet(key, () => [...EOFREE_ROWS_OF].filter(([, rows]) => !L.efTrg || [...rows].some(i => L.efTrg[i])).map(([k]) => k));
      const R = (L.stepF != null ? L.stepF : L.stepR || L.step) ? L.efEom + maxOf(L.efRzpS, L.efRzpDrm) : maxOf(L.efRzp, L.efRzpDrm);
      if(tailFits(nm, F, d, R - lastEnd(im, I, d, true)) || tailFits(im, F, d, R - lastEnd(nm, N, d, true))) return true;
    }
  }
  return false;
}
function verbalise(list, lim, scramble){
  const X0 = C.applySeq(C.initState(), C.parseScramble(scramble));
  const out = [];
  // With per-subset limits on, the DR bound is the one the result's own subset carries,
  // so a 12-move 4a1,4e survives while a 12-move 4b5 does not.  The limit object is
  // rebuilt once per distinct bound rather than per result.
  const SL = lim.subLim || null;
  const limFor = {};
  const seenTxt = new Set();
  const pend = [];
  const limOf = x => {
    if(!x.nm.length && !x.im.length) return null;
    let L2 = lim;
    if(SL){
      // the subset's own limit replaces the DR slider, which from here on only sets how
      // deep the exhaustive pass went
      const s = subLimit(SL, x.subset, x.htrE);
      const cap = s === Infinity ? lim.dr : s;
      if(x.len > cap) return null;
      L2 = limFor[cap] || (limFor[cap] = Object.assign({}, lim, { dr: cap }));
    }
    return x.len <= (L2.dr != null ? L2.dr : 99) ? L2 : null;
  };
  const read = (x, L2, ix) => {
    const d0 = describe(x.nm, x.im, x.axis, L2, x.htr, X0);
    if(!d0) return;
    pend.push({ x, d0, L2, ix });
    // EO-free is read first, so a row it takes may read as EDH or wrong-axis DR as well: it
    // counts there too, or that route's best could be hidden behind it
    if(d0.kind === 'EO-free'){
      const L3 = { ...L2, eoFree: false }, d1 = describe(x.nm, x.im, x.axis, L3, x.htr, X0);
      if(d1) pend.push({ x, d0: d1, L2: L3, ix });
    }
    // and EDH is read before wrong-axis: a row that reads as both counts as both
    if(L2.wrongAxis && L2.edh !== false && pend[pend.length - 1].x === x && /^EO->(RZP|DR)$/.test(pend[pend.length - 1].d0.kind)){
      const L4 = { ...L2, eoFree: false, edh: false }, d2 = describe(x.nm, x.im, x.axis, L4, x.htr, X0);
      if(d2) pend.push({ x, d0: d2, L2: L4, ix });
    }
  };
  // With no span and no All finish only the rows whose total can come to a route's best + 1
  // matter, so the rows are read below, in order of a bound on their total (lazy)
  const lazy = lim.span == null && !lim.allFinish;
  if(!lazy) list.forEach((x, ix) => { const L2 = limOf(x); if(L2 && mayRead(x.nm, x.im, x.axis, L2)) read(x, L2, ix); });
  // lim.span: of the DRs read from one RZP (the same moves on each side before the DR
  // line, in the same route), keep only those up to the shortest + span moves
  if(lim.span != null && pend.length){
    // the moves of each side before the DR line (moves in brackets are inverse moves)
    const sides = lines => { const n = [], i = [];
      for(const [t] of lines){ let inv = false;
        for(const tok of String(t).replace(/[()]/g, m => ' ' + m + ' ').split(/\s+/)){
          if(!tok || tok === '.') continue;
          if(tok === '(') inv = true; else if(tok === ')') inv = false; else (inv ? i : n).push(tok); } }
      return n.join(' ') + '|' + i.join(' '); };
    const grp = k => k.startsWith('wrong-axis') ? 'wa' : k === 'EO-free' ? 'ef' : k === 'EO->AR' ? 'ar' : 'edh';
    const keyOf = e => grp(e.d0.kind) + '|' + e.x.axis + '|' + sides(e.d0.lines.slice(0, -1));
    const min = new Map();
    for(const e of pend){ e.rk = keyOf(e); min.set(e.rk, Math.min(min.get(e.rk) ?? 99, e.x.len)); }
    for(let j = pend.length - 1; j >= 0; j--) if(pend[j].x.len > min.get(pend[j].rk) + lim.span) pend.splice(j, 1);
  }
  // The finish of each row is an optimal DR finish (the shortest HTR among those), which
  // takes a search per row.  Only a route's best and best+1 are shown, so the rows go in
  // order of a lower bound on their total, and a row whose bound is past the best total
  // found so far plus one cannot be shown and is not finished at all.
  // The search writes every side's last quarter turn clockwise, but X and X' finish the
  // same DR (they differ by X2, a DR move), and a half-turn relabelling changes none of
  // the stage labels, so both twins of each side are tried; the shorter whole solution,
  // then the shorter HTR, wins.  Only the printed letter changes.
  // A side's last block of moves on one axis can meet the finish: a finish opening with
  // X2 turns that block's X into X' (or cancels an X2 in it), and two opposite faces
  // (R L') can both do so.  Every such variant of the block finishes the same DR up to a
  // DR move, keeps every stage label (the change is a half turn on a face of the last
  // block, which keeps every class), and is at most as long, so all of them are tried:
  // the least "DR + optimal finish" over the variants is the row's optimum in the
  // settings, and the exact finishes then only pick among those.
  const blockOf = seq => {
    const r = []; if(!seq.length) return r;
    const ax = C.FACE_AXIS[seq[seq.length - 1][0]];
    for(let k = seq.length - 1; k >= 0 && C.FACE_AXIS[seq[k][0]] === ax; k--)
      r.push({ k, f: seq[k][0], a: C.MOVE_AMT[seq[k]] });
    return r;
  };
  // every way to add a half turn to some faces of the last block (amount 0 drops the move)
  const variantsOf = seq => {
    const bl = blockOf(seq), out = [];
    for(let m = 0; m < (1 << bl.length); m++){
      const ed = [], s2 = seq.slice();
      for(let j = bl.length - 1; j >= 0; j--){
        if(!(m >> j & 1)) continue;
        const b = bl[j], a2 = (b.a + 2) % 4;
        ed.push({ f: b.f, a: a2 });
        if(a2) s2[b.k] = C.mkMove(b.f, a2); else s2.splice(b.k, 1);
      }
      out.push({ seq: s2, ed });
    }
    return out;
  };
  // the finishes depend on the qt limits, so the cached twins carry their key
  const qtKey = JSON.stringify(lim.qt || null);
  const twinsOf = x => {
    if(x.__tw && x.__twK === qtKey) return x.__tw;
    const tw = [];
    for(const vn of variantsOf(x.nm)) for(const vi of variantsOf(x.im)){
      const nm2 = vn.seq, im2 = vi.seq;
      const node = cutState(X0, nm2, nm2.length, im2, im2.length);
      if(!C.isDR(node, x.axis)) continue;
      const dom = S.toDomino(node, x.axis);
      tw.push({ en: vn.ed, ei: vi.ed, nm2, im2, dom, qc: S.qtCap(dom, lim.qt),
                flips: vn.ed.length + vi.ed.length,
                lb: nm2.length + im2.length + S.finishLB(dom), v: undefined });
    }
    tw.lbMin = tw.reduce((m, t) => Math.min(m, t.lb), Infinity);
    x.__twK = qtKey;
    return (x.__tw = tw);
  };
  const exact = (x, t) => {
    if(t.v !== undefined) return t.v;
    // among the optimal finishes, the fewest quarter turns (counted as the qt limits
    // count them): the least q whose capped optimum is still the optimum
    let q = S.qtLB(t.dom);
    const qMax = Math.min(t.qc, 24);
    while(q < qMax && S.finishLen(t.dom, t.fl, q) < 0) q++;
    const r = S.htrFinish(t.dom, 4, 300, t.fl, Math.min(q, t.qc));
    if(!r) return (t.v = null);
    const hf = { nm: S.fromDomino(r.nm, x.axis), im: S.fromDomino(r.im, x.axis),
                 fin: S.fromDomino(r.fin, x.axis), htr: r.htr };
    // the whole solution as one line, with the cancellations at the DR / finish joints
    const tot = reduce(t.nm2.concat(hf.nm, hf.fin, C.invertSeq(hf.im), C.invertSeq(t.im2))).length;
    const qt = S.qtOf(r.nm.concat(r.fin, C.invertSeq(r.im)));      // in the DR frame
    return (t.v = { en: t.en, ei: t.ei, hf, tot, qt, flips: t.flips, lin: {} });
  };
  const grpOf = k => k.startsWith('wrong-axis') ? 'wa' : k === 'EO-free' ? 'ef' : k === 'EO->AR' ? 'ar' : 'edh';
  // A twin that changes letters at the end of a side may change the trigger written there
  // (B D2 F -> B D2 F', or D R -> D R': a trigger not turned on in the settings).  Such a
  // twin keeps its moves (the same solution, the same count), but its changed letters are
  // not written into the stages: the stages print the row's own moves - the trigger as
  // read - and the half turns open the finish on that side, cancelling into the trigger's
  // last move.  A twin whose written solution still reads in the same route under the
  // same settings is written with its letters changed, as before.
  // Per side: the changed letters of a side are moved into the finish only when the
  // written solution does not read otherwise; the fewest sides moved (normal side first).
  // Moving both always reads (the row's own reading).  Returns 0 (none), 1 (normal side),
  // 2 (inverse side) or 3 (both).
  const twToFin = (e, t) => {
    if(!t.en.length && !t.ei.length) return 0;
    const m = e.tf || (e.tf = new Map());
    if(!m.has(t)){
      const reads = (nm, im) => { const d = describe(nm, im, e.x.axis, e.L2 || lim, e.x.htr, X0);
                                  return !!d && grpOf(d.kind) === grpOf(e.d0.kind); };
      let mode = 3;
      for(const k of [0, 1, 2]){
        if((k & 1) && !t.en.length) continue;
        if((k & 2) && !t.ei.length) continue;
        if(reads(k & 1 ? e.x.nm : t.nm2, k & 2 ? e.x.im : t.im2)){ mode = k; break; }
      }
      m.set(t, mode);
    }
    return m.get(t);
  };
  const nMoved = k => (k & 1) + (k >> 1 & 1);
  // DR-breaking finishes can beat the DR-move bound, so with them on, rows up to BRK_SL
  // moves past what can show are still looked at
  const BON = lim.brk && (lim.brk.h1 || lim.brk.ax || lim.brk.h2) ? lim.brk : null;
  const BSL = 0;
  const D = t => t.nm2.length + t.im2.length;
  const loT = t => D(t) + t.fl;
  // pass 1: rows by their cheap bound; the exact finish length of every twin that can
  // still matter, which bounds each route's best total from above as it goes
  const up = {};
  if(lazy){
    // Each row's bound: its moves, the least its DR's finish takes (lb0), less what the turns
    // of its last blocks can change (a quarter turn 1, a half turn that cancels 2).  The rows
    // are read from the lowest bound up; once every route on has a solution whose best + 1
    // (+ BRK_SL with DR-breaking) is below the bound, the rest cannot show.
    const slackOf = q => { let n = 0; if(q.length){ const ax = MOVE_AX[q[q.length - 1]];
      for(let k = q.length - 1; k >= 0 && MOVE_AX[q[k]] === ax; k--) n += MOVE_Q[q[k]] ? 1 : 2; } return n; };
    const B = [], G = [['edh', lim.edh !== false && !lim.ar], ['wa', !!lim.wrongAxis], ['ef', !!lim.eoFree], ['ar', !!lim.ar]].filter(g => g[1]).map(g => g[0]);
    list.forEach((x, ix) => { const L2 = limOf(x); if(!L2 || !mayRead(x.nm, x.im, x.axis, L2)) return;
      if(x.lb0 === undefined) x.lb0 = S.finishLB(S.toDomino(cutState(X0, x.nm, x.nm.length, x.im, x.im.length), x.axis));
      const k = Math.max(0, x.len + x.lb0 - slackOf(x.nm) - slackOf(x.im)); (B[k] || (B[k] = [])).push([x, L2, ix]); });
    const more = BON ? BRK_SL : 0, only = new Map();
    const onlyOf = (L2, act) => { const k = act.join(); let m = only.get(L2); if(!m) only.set(L2, m = {});
      return m[k] || (m[k] = { ...L2, edh: act.includes('edh'), wrongAxis: act.includes('wa'), eoFree: act.includes('ef'), ar: act.includes('ar') }); };
    for(let k = 0; k < B.length; k++){
      if(!B[k]) continue;
      const act = G.filter(g => (up[g] ?? Infinity) + 1 + more >= k);
      if(!act.length) break;
      for(const [x, L2, ix] of B[k]){
        if(act.length < G.length && !mayRead(x.nm, x.im, x.axis, onlyOf(L2, act))) continue;
        const n0 = pend.length; read(x, L2, ix);
        for(let j = n0; j < pend.length; j++){ const e = pend[j], g = grpOf(e.d0.kind); e.tw = twinsOf(x);
          for(const t of e.tw){ const Bu = up[g] ?? Infinity; if(t.lb >= Bu) continue;
            const cap = Bu === Infinity ? 20 : Bu - 1 - D(t);
            if(t.fl === undefined || (t.fl < 0 && t.flCap < cap)){ t.fl = S.finishLen(t.dom, cap, t.qc); t.flCap = cap; }
            if(t.fl >= 0 && D(t) + t.fl < Bu) up[g] = D(t) + t.fl; } }
      }
    }
    pend.sort((u, v) => u.ix - v.ix);
  }
  for(const e of pend) e.tw = twinsOf(e.x);
  pend.forEach((e, j) => { e.nr = j; });
  pend.sort((u, v) => u.tw.lbMin - v.tw.lbMin);
  const live = [];
  for(const e of pend){
    const g = e.g = grpOf(e.d0.kind), Bu = up[g] ?? Infinity;
    if(!lim.allFinish && e.tw.lbMin - BSL > Bu + 1) continue;
    let lo = Infinity, hi = Infinity;
    for(const t of e.tw){
      if(!lim.allFinish && t.lb - BSL > Bu + 1) continue;
      // the finish is only looked for as deep as can still reach the best + 1; a miss is
      // remembered with its depth, so a later, deeper need searches again
      const cap = lim.allFinish || Bu === Infinity ? 20 : Bu + 1 + BSL - D(t);
      if(t.fl === undefined || (t.fl < 0 && t.flCap < cap)){ t.fl = S.finishLen(t.dom, cap, t.qc); t.flCap = cap; }
      if(t.fl < 0) continue;
      lo = Math.min(lo, loT(t)); hi = Math.min(hi, D(t) + t.fl);
    }
    if(lo === Infinity) continue;
    e.lo = lo; e.hi = hi; live.push(e);
    if(hi < Bu) up[g] = hi;
  }
  // pass 2: rows by their exact lower bound; route only the twins that can reach the
  // row's best, and only rows that can reach the route's best + 1
  live.sort((u, v) => u.lo - v.lo || u.hi - v.hi);
  const bestOf = {};
  for(const e of live){
    const B = Math.min(bestOf[e.g] ?? Infinity, up[e.g] ?? Infinity);
    if(!lim.allFinish && e.lo - BSL > B + 1) continue;
    const vs = [];
    for(const t of e.tw){
      if(t.fl === undefined || t.fl < 0 || (!lim.allFinish && loT(t) - BSL > e.hi)) continue;
      if(loT(t) <= e.hi){ const v = exact(e.x, t); if(v) vs.push({ ...v, toFin: twToFin(e, t) }); }
    }
    // ties: fewer quarter turns in the finish, the shorter HTR, the finish that needs no
    // cancellation, then fewer changed letters
    const fLen = v => v.hf.nm.length + v.hf.im.length + v.hf.fin.length;
    vs.sort((u, v) => u.tot - v.tot || (u.wx || 0) - (v.wx || 0) || u.qt - v.qt || nMoved(u.toFin) - nMoved(v.toFin)
                   || u.hf.htr - v.hf.htr || fLen(u) - fLen(v) || u.flips - v.flips);
    if(!vs.length) continue;
    const n0 = out.length;
    const tot = emitOne(e.x, e.d0, vs[0]);
    if(out.length > n0) out[n0].__o = { e };
    if(tot != null && tot < (bestOf[e.g] ?? Infinity)) bestOf[e.g] = tot;
    e.done = tot;
    if(out.length > n0) e.idx = n0;
  }
  // pass 3, DR-breaking: with each route's best known, every twin that a breaking finish
  // could bring to the best + 1 (and below the row's own finish) is searched once, with
  // that as the cap
  if(BON) for(const e of pend){
    if(!e.g) e.g = grpOf(e.d0.kind);
    const B = lim.allFinish ? Infinity : bestOf[e.g] ?? up[e.g] ?? Infinity;
    if(e.tw.lbMin - BRK_SL > B + 1) continue;
    let bv = null;
    for(const t of e.tw){
      // the twin's DR-move finish (or its bound when it was never needed): a breaking one
      // saves at most BRK_SL moves on the rows looked at
      const lo = t.fl !== undefined && t.fl >= 0 ? D(t) + t.fl : t.lb;
      if(lo - BRK_SL > B + 1) continue;
      const lim2 = Math.min(e.done != null ? e.done - 1 : Infinity, B + 1);
      // +2 on the finish's own length: it may cancel into the DR's last moves, so the
      // total (checked below) is what has to fit
      const cap = Math.min(t.fl !== undefined && t.fl >= 0 ? t.fl + 1 : 22, lim2 - D(t) + 2, 22);
      if(cap < 5) continue;
      if(twToFin(e, t)) continue;            // (a breaking finish is written as it is found)
      const b = brkFinish(X0, t.nm2, t.im2, t.dom, e.x.axis, cap, BON, 1500, t.qc);
      if(!b || b.lin.length > lim2) continue;
      const v = { en: t.en, ei: t.ei, tot: b.lin.length, qt: b.qt, flips: t.flips, lin: {},
                  wx: D(t) + b.F.length - b.lin.length,
                  hf: b.alt ? b.alt : { nm: b.F, im: [], fin: [], htr: 0, brk: b } };
      if(!bv || v.tot < bv.tot || (v.tot === bv.tot && v.wx < bv.wx)) bv = v;
    }
    // a row that pass 2 left unfinished may still have a DR-move finish as short as the
    // breaking one: that one is written instead (a breaking finish only where it is shorter)
    if(bv && e.done == null){
      let alt = null;
      for(const t of e.tw){
        const cap = Math.min(20, bv.tot + 2 - D(t));   // +2: a cancellation at the joint
        if(cap < 0) continue;
        if(t.fl === undefined || (t.fl < 0 && t.flCap < cap)){ t.fl = S.finishLen(t.dom, cap, t.qc); t.flCap = cap; }
        if(t.fl < 0 || D(t) + t.fl > bv.tot + 2) continue;
        const v0 = exact(e.x, t), v = v0 && { ...v0, toFin: twToFin(e, t) };
        if(v && v.tot <= bv.tot && (!alt || v.tot < alt.tot || (v.tot === alt.tot && v.qt < alt.qt))) alt = v;
      }
      if(alt) bv = alt;
    }
    if(bv && (e.done == null || bv.tot < e.done)){
      const n0 = out.length;
      const tot = emitOne(e.x, e.d0, bv);
      if(out.length > n0) out[n0].__o = { e, late: true };
      // the row's longer finish from pass 2 gives way to this one
      if(out.length > n0 && e.idx != null) out[e.idx] = null;
      if(tot != null && tot < (bestOf[e.g] ?? Infinity)) bestOf[e.g] = tot;
    }
  }
  function emitOne(x, d0, V){
    // apply the chosen variant to the printed reading: each changed face is the last move
    // of that face on its side (the stage rewrite never moves it past another face), in the
    // sequence and in the line that prints it; a dropped half turn also lowers the counts
    // of that line and the ones after it
    const lines = d0.lines.map(l => l.slice());
    const editIn = (seq, ed, inv) => {
      const out = seq.slice();
      for(const { f, a } of ed){
        let k = -1; for(let j = out.length - 1; j >= 0; j--) if(out[j][0] === f){ k = j; break; }
        if(k < 0) continue;
        const mv = out[k];
        if(a) out[k] = C.mkMove(f, a); else out.splice(k, 1);
        for(let li = lines.length - 1; li >= 0; li--){
          const t = lines[li][0];
          const o = t.indexOf('('), nPart = (o < 0 ? t : t.slice(0, o)).trim(),
                iPart = o < 0 ? '' : t.slice(o).replace(/[()]/g, '').trim();
          const toks = (inv ? iPart : nPart).split(' ').filter(z => z && z !== '.');
          const j = toks.lastIndexOf(mv);
          if(j < 0) continue;
          if(a) toks[j] = C.mkMove(f, a); else toks.splice(j, 1);
          const nTxt = inv ? nPart.replace(/^\.$/, '') : toks.join(' ');
          const iTxt = inv ? toks.join(' ') : iPart;
          lines[li][0] = [nTxt, iTxt ? '(' + iTxt + ')' : ''].filter(Boolean).join(' ') || '.';
          if(!a) for(let lj = li; lj < lines.length; lj++) lines[lj][2] -= 1;
          break;
        }
      }
      return out;
    };
    const d = { ...d0, lines };
    // (toFin: the stages keep the row's own letters, and each changed face's half turn
    // opens the finish on its side instead - the same moves, see twToFin)
    const mvN = !!(V.toFin & 1), mvI = !!(V.toFin & 2);
    const dn = V.en.length && !mvN ? editIn(d0.nm, V.en, false) : d0.nm;
    const di = V.ei.length && !mvI ? editIn(d0.im, V.ei, true) : d0.im;
    const half = ed => ed.map(({ f }) => C.mkMove(f, 2));
    const hf = V.toFin ? { ...V.hf, nm: (mvN ? half(V.en) : []).concat(V.hf.nm),
                                    im: (mvI ? half(V.ei) : []).concat(V.hf.im) } : V.hf;
    // linear solution: DR normal moves, HTR normal moves, the finish, then the inverse
    // side read backwards (HTR inverse moves first, DR inverse moves last)
    const fin = hf.nm.concat(hf.fin, C.invertSeq(hf.im));
    const lk = dn.join(' ') + '|' + di.join(' ');
    if(V.lin[lk] === undefined){
      const r = reduce(dn.concat(fin, C.invertSeq(di)));
      const st = C.applySeq(X0, r);
      let ok = true;
      for(let q = 0; q < 12 && ok; q++) if(st.ep[q] !== q || st.eo[0][q]) ok = false;
      for(let q = 0; q < 8 && ok; q++) if(st.cp[q] !== q || st.co[q] !== 0) ok = false;
      V.lin[lk] = ok ? r : null;
    }
    const lin = V.lin[lk];
    if(!lin) return;
    // Written order: the shorter side of the HTR first, then the longer side, and the
    // finish continues on the longer side so the line reads straight on.  A tie goes to
    // the normal side; with no HTR moves at all the finish stays on the side the DR
    // stage ended on.
    const drInv = d.lines[d.lines.length - 1][0].startsWith('(');
    const fw = hf.brk ? { finText: hf.nm.join(' ') || '.', htrText: '', restText: '', htrLen: 0 }
                      : finWrite(hf, drInv), finText = fw.finText;
    // two search rows can print the very same reading (the same moves found from both
    // ends); show it once
    const key = d.lines.map(l => l[0]).join('|') + '|' + finText;
    if(seenTxt.has(key)) return;
    seenTxt.add(key);
    // the HTR line's moves, with what cancels into the DR line's last moves taken off (a
    // twin whose half turn opens the finish, see twToFin), as psTail counts them
    const htrN = hf.brk ? fw.htrLen : htrAdd(dn, di, fw);
    out.push({ ...x, nm: dn, im: di, seq: dn.concat(di), lines: d.lines, kind: d.kind, efTrig: d.efTrig || null,
               fin, finText, htrText: fw.htrText, restText: fw.restText, htrMoves: htrN,
               htrLen: hf.htr, total: lin.length, lin,
               ...(hf.brk ? { brk: hf.brk.type,
                              brkRows: brkRowsOf(hf.brk.rows, d.lines[d.lines.length - 1][2], lin.length) } : {}) });
    return lin.length;
  }
  const kept = out.filter(Boolean);
  kept.sort((a, b) => a.total - b.total);
  // __o: a solution's place in this order, for lists read in parts by axis (drMerge)
  for(const q of kept){ const { e, late } = q.__o, x = e.x;
    q.__o = [q.total, late ? 1 : 0, late ? 0 : e.lo, late ? 0 : e.hi, e.tw.lbMin, x.len, x.axis, e.nr]; }
  cutReset();
  return kept;
}
// Cancel adjacent moves, looking past the opposite face: B and B2 merge even with an F2
// between them, since opposite faces commute.  Repeat until nothing more collapses.
// How a finish is written.  The HTR on each side ends at that side's last quarter turn;
// the side with the longer HTR carries the finish (a tie: the normal side, or dflt when
// there are no HTR moves at all).  Half turns after the other side's last quarter turn
// are not worth a switch, so they move to the end of the finish side: the linear
// solution stays the same (N + fin + inv(I) = N + fin + inv(T) + inv(I') for I = I' T).
// htrText / restText split the finish at the HTR for the recon option.
function finWrite(hf, dflt){
  const lastQ = a => { for(let k = a.length - 1; k >= 0; k--) if(C.MOVE_AMT[a[k]] !== 2) return k + 1; return 0; };
  const qn = lastQ(hf.nm), qi = lastQ(hf.im);
  const n = hf.nm.slice(0, qn), tn = hf.nm.slice(qn), i = hf.im.slice(0, qi), ti = hf.im.slice(qi);
  const onInv = i.length > n.length || (!i.length && !n.length && !!dflt);
  const par = a => a.length ? '(' + a.join(' ') + ')' : '';
  const j = a => a.filter(Boolean).join(' ');
  let finText, htrText, restText;
  if(!onInv){
    const rest = reduce(tn.concat(hf.fin, C.invertSeq(ti)));
    finText = j([par(i), n.concat(rest).join(' ')]); htrText = j([par(i), n.join(' ')]); restText = rest.join(' ');
  } else {
    const rest = reduce(ti.concat(C.invertSeq(hf.fin), C.invertSeq(tn)));
    finText = j([n.join(' '), par(i.concat(rest))]); htrText = j([n.join(' '), par(i)]); restText = par(rest);
  }
  return { finText: finText || '.', htrText: htrText || '.', restText: restText || '.', htrLen: n.length + i.length,
           htrN: n, htrI: i };
}
function reduce(a){
  let o = a.slice(), again = true;
  while(again){
    again = false;
    for(let i = 0; i < o.length && !again; i++){
      for(let j = i + 1; j < o.length; j++){
        const f = o[i][0], g = o[j][0];
        if(g === f){
          const t = (C.MOVE_AMT[o[i]] + C.MOVE_AMT[o[j]]) % 4;
          const rest = o.slice(0, i).concat(o.slice(i + 1, j), o.slice(j + 1));
          o = t ? rest.slice(0, i).concat([C.mkMove(f, t)], rest.slice(i)) : rest;
          again = true; break;
        }
        if(OPP[f] !== g) break;          // a different axis blocks the merge
      }
    }
  }
  return o;
}

// ---- random-state scramble in the WCA FMC form: R' U' F <random state> R' U' F ----------
// A state is drawn uniformly (any corner and edge permutation of the same parity, any
// orientations with the right sums) and solved in two phases: a DR from the search, then the
// optimal finish in DR moves.  The middle part is the inverse of that solution, worked out
// for the state between the two R' U' F, so the whole scramble reaches the drawn state.  Its
// first move is not on the F/B axis (it would cancel or commute with the F before it) and its
// last move not on the R/L axis (the R' after it).
let EO_REL = null;        // EO_REL[a][piece*12+slot]: the axis-a flag minus the UD-axis flag
function eoRel(){
  if(EO_REL) return EO_REL;
  const T = [null, new Int8Array(144).fill(-1), new Int8Array(144).fill(-1)];
  let st = C.initState();
  for(let k = 0; k < 4000; k++){
    st = C.applyMove(st, C.MOVES[(Math.random() * C.MOVES.length) | 0]);
    for(let p = 0; p < 12; p++) for(const a of [1, 2]) T[a][st.ep[p] * 12 + p] = st.eo[a][p] ^ st.eo[0][p];
  }
  return EO_REL = T;
}
function randomState(rnd){
  const perm = n => { const a = [...Array(n).keys()];
    for(let i = n - 1; i > 0; i--){ const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const par = a => { let c = 0; for(let i = 0; i < a.length; i++) for(let j = i + 1; j < a.length; j++) if(a[i] > a[j]) c ^= 1; return c; };
  const cp = perm(8), ep = perm(12);
  if(par(cp) !== par(ep)) [ep[0], ep[1]] = [ep[1], ep[0]];
  const co = new Uint8Array(8); let cs = 0;
  for(let i = 0; i < 7; i++){ co[i] = Math.floor(rnd() * 3); cs += co[i]; } co[7] = (3 - cs % 3) % 3;
  const T = eoRel(), eo = [new Uint8Array(12), new Uint8Array(12), new Uint8Array(12)]; let es = 0;
  for(let i = 0; i < 11; i++){ eo[0][i] = rnd() < 0.5 ? 1 : 0; es ^= eo[0][i]; } eo[0][11] = es;
  for(let p = 0; p < 12; p++) for(const a of [1, 2]) eo[a][p] = eo[0][p] ^ T[a][ep[p] * 12 + p];
  return { ep: Int8Array.from(ep), eo, cp: Int8Array.from(cp), co };
}
const FMC_PAD = ["R'", "U'", 'F'];
function cancelSeq(a){                     // merge neighbouring turns of one face
  const o = [];
  const amt = m => m.length === 1 ? 1 : m[1] === '2' ? 2 : 3;
  for(const m of a){ const t = o[o.length - 1];
    if(t && t[0] === m[0]){ const n = (amt(t) + amt(m)) % 4; o.pop(); if(n) o.push(m[0] + ['', '', '2', "'"][n]); }
    else o.push(m); }
  return o;
}
// A small two-phase solver of its own (Kociemba's method), so a scramble needs only small
// tables (about half a second to build) and not the DR search's.  Phase 1 reaches the
// domino group <U, D, R2, L2, F2, B2> (corners oriented, F/B-axis EO, E-slice edges in the
// E slice); phase 2 solves inside it.  Each phase has two pruning tables of about a
// million entries.
let TP = null;
function tpTables(){
  if(TP) return TP;
  const MV = C.MOVES, NM = MV.length;
  const P2 = ['U', "U'", 'U2', 'D', "D'", 'D2', 'R2', 'L2', 'F2', 'B2'].map(m => MV.indexOf(m));
  const fact = [1, 1, 2, 6, 24, 120, 720, 5040, 40320];
  const permIdx = (a, n) => { let r = 0; for(let i = 0; i < n; i++){ let c = 0;
    for(let j = i + 1; j < n; j++) if(a[j] < a[i]) c++; r += c * fact[n - 1 - i]; } return r; };
  const permAt = (r, n) => { const pool = [...Array(n).keys()], a = [];
    for(let i = 0; i < n; i++){ const f = fact[n - 1 - i], k = Math.floor(r / f); r %= f; a.push(pool.splice(k, 1)[0]); } return a; };
  // slice: the 4 slots that hold E-slice edges (pieces 8-11), as one of 495 combinations
  const combs = [], cIdx = new Map();
  for(let m = 0; m < 4096; m++){ let c = 0; for(let i = 0; i < 12; i++) c += (m >> i) & 1;
    if(c === 4){ cIdx.set(m, combs.length); combs.push(m); } }
  // phase 1 move tables
  const twM = new Uint16Array(2187 * NM), flM = new Uint16Array(2048 * NM), slM = new Uint16Array(495 * NM);
  const twDec = t => { const a = []; let s2 = 0; for(let i = 0; i < 7; i++){ a.push(t % 3); s2 += t % 3; t = Math.floor(t / 3); } a.push((3 - s2 % 3) % 3); return a; };
  const twEnc = a => { let t = 0; for(let i = 6; i >= 0; i--) t = t * 3 + a[i]; return t; };
  const flDec = f => { const a = []; let s2 = 0; for(let i = 0; i < 11; i++){ a.push(f & 1); s2 ^= f & 1; f >>= 1; } a.push(s2); return a; };
  const flEnc = a => { let f = 0; for(let i = 10; i >= 0; i--) f = f * 2 + a[i]; return f; };
  MV.forEach((m, k) => {
    const cs = C.CPERM[m], ct = C.CTW[m], es = C.EPERM[m], ef = C.EFLIP[m][2];
    for(let t = 0; t < 2187; t++){ const a = twDec(t), b = []; for(let p = 0; p < 8; p++) b.push((a[cs[p]] + ct[p]) % 3); twM[t * NM + k] = twEnc(b); }
    for(let f = 0; f < 2048; f++){ const a = flDec(f), b = []; for(let p = 0; p < 12; p++) b.push(a[es[p]] ^ ef[p]); flM[f * NM + k] = flEnc(b); }
    for(let c = 0; c < 495; c++){ const mm = combs[c]; let n = 0; for(let p = 0; p < 12; p++) if((mm >> es[p]) & 1) n |= 1 << p; slM[c * NM + k] = cIdx.get(n); }
  });
  const slGoal = cIdx.get(0xF00);
  const bfs = (na, nb, mA, mB, moves, startA, startB) => {
    const T = new Int8Array(na * nb).fill(-1); let fr = [startA * nb + startB]; T[fr[0]] = 0;
    for(let d = 0; fr.length; d++){ const nf = [];
      for(const x of fr){ const ia = Math.floor(x / nb), ib = x % nb;
        for(const k of moves){ const y = mA[ia * NM + k] * nb + mB[ib * NM + k]; if(T[y] < 0){ T[y] = d + 1; nf.push(y); } } }
      fr = nf; }
    return T; };
  const all = [...Array(NM).keys()];
  const twSl = bfs(2187, 495, twM, slM, all, 0, slGoal), flSl = bfs(2048, 495, flM, slM, all, 0, slGoal);
  // phase 2: corner permutation, the 8 U/D-layer edges, the 4 E-slice edges (24)
  const cpM = new Uint16Array(40320 * NM), epM = new Uint16Array(40320 * NM), spM = new Uint8Array(24 * NM);
  for(const k of P2){ const m = MV[k], cs = C.CPERM[m], es = C.EPERM[m];
    for(let r = 0; r < 40320; r++){ const a = permAt(r, 8);
      cpM[r * NM + k] = permIdx(cs.map(q => a[q]), 8);
      epM[r * NM + k] = permIdx([...Array(8).keys()].map(p => a[es[p]]), 8); }
    for(let r = 0; r < 24; r++){ const a = permAt(r, 4); spM[r * NM + k] = permIdx([8, 9, 10, 11].map(p => a[es[p] - 8]), 4); } }
  const cpSp = bfs(40320, 24, cpM, spM, P2, 0, 0), epSp = bfs(40320, 24, epM, spM, P2, 0, 0);
  return TP = { MV, NM, P2, twM, flM, slM, slGoal, twSl, flSl, cpM, epM, spM, cpSp, epSp, permIdx, cIdx };
}
// solve a state; `ok(sol)` vets a whole solution; stops at `want` moves or after `ms`
function twoPhase(st, ok, want, ms){
  const T = tpTables(), { MV, NM, P2 } = T, t0 = Date.now();
  const AXF = MV.map(m => C.FACE_AXIS[m[0]]), FACE = MV.map(m => m[0]);
  const tw0 = (() => { let t = 0; for(let i = 6; i >= 0; i--) t = t * 3 + st.co[i]; return t; })();
  const fl0 = (() => { let f = 0; for(let i = 10; i >= 0; i--) f = f * 2 + st.eo[2][i]; return f; })();
  const sl0 = (() => { let m = 0; for(let p = 0; p < 12; p++) if(st.ep[p] >= 8) m |= 1 << p; return T.cIdx.get(m); })();
  let best = null;
  const p1 = [], p2 = [];
  // the same face twice, or an opposite face after its partner in the "wrong" order, is redundant
  const skip = (prev, k) => prev >= 0 && (FACE[prev] === FACE[k] || (AXF[prev] === AXF[k] && 'DLB'.includes(FACE[prev])));
  const phase2 = (cp, ep, sp, rem, prev) => {
    if(cp === 0 && ep === 0 && sp === 0){
      const sol = p1.concat(p2).map(k => MV[k]);
      if(ok(sol) && (!best || sol.length < best.length)) best = sol;
      return true; }
    if(rem === 0 || Math.max(T.cpSp[cp * 24 + sp], T.epSp[ep * 24 + sp]) > rem) return false;
    for(const k of P2){ if(skip(prev, k)) continue;
      p2.push(k);
      const r = phase2(T.cpM[cp * NM + k], T.epM[ep * NM + k], T.spM[sp * NM + k], rem - 1, k);
      p2.pop(); if(r && best && best.length <= want) return true; }
    return false; };
  const stop = () => best && (best.length <= want || Date.now() - t0 > ms);
  const phase1 = (tw, fl, sl, rem, prev) => {
    if(stop()) return;
    if(rem === 0){
      if(tw || fl || sl !== T.slGoal) return;
      // a phase-1 path ending in a phase-2 move would be found shorter; skip it
      if(prev >= 0 && P2.includes(prev) && p1.length) return;
      const s2 = C.applySeq(st, p1.map(k => MV[k]));
      const cp = T.permIdx(s2.cp, 8), ep = T.permIdx(Array.from(s2.ep).slice(0, 8), 8),
            sp = T.permIdx(Array.from(s2.ep).slice(8).map(x => x - 8), 4);
      // phase 2 is kept short (12): a long one is slow to rule out, and another phase-1
      // path nearly always gives a shorter whole
      const cap = Math.min(12, (best ? best.length - 1 : 24) - p1.length);
      for(let d = 0; d <= cap && !stop(); d++) if(phase2(cp, ep, sp, d, prev)) break;
      return; }
    if(Math.max(T.twSl[tw * 495 + sl], T.flSl[fl * 495 + sl]) > rem) return;
    for(let k = 0; k < NM; k++){ if(skip(prev, k)) continue;
      p1.push(k); phase1(T.twM[tw * NM + k], T.flM[fl * NM + k], T.slM[sl * NM + k], rem - 1, k); p1.pop();
      if(stop()) return; } };
  for(let d = 0; d <= 12 && !stop(); d++) phase1(tw0, fl0, sl0, d, -1);
  return best;
}
function randomScramble(opt){
  // random numbers from the browser's cryptographic source where there is one
  const cr = typeof crypto !== 'undefined' && crypto.getRandomValues
    ? () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296 : Math.random;
  const o = Object.assign({ rnd: cr, ms: 600, want: 21 }, opt || {});
  const X = randomState(o.rnd);
  const Pi = C.applySeq(C.initState(), C.invertSeq(FMC_PAD));
  const M = S.compose(S.compose(Pi, X), Pi);          // the state the middle part makes
  // the middle part is the inverse of the solution: its first move (the solution's last)
  // off the F/B axis, its last move (the solution's first) off the R/L axis
  const ok = sol => sol.length && C.FACE_AXIS[sol[0][0]] !== C.FACE_AXIS.R
                    && C.FACE_AXIS[sol[sol.length - 1][0]] !== C.FACE_AXIS.F;
  const sol = twoPhase(M, ok, o.want, o.ms);
  if(!sol) return null;
  return FMC_PAD.concat(C.invertSeq(sol), FMC_PAD).join(' ');
}
function run(scramble, opts){
  const o = Object.assign({ goals:['DR'], max:{}, niss:true, axes:[0,1,2],
                            subLim:null, lims:{ eo:4, waEo:-1, efEom:-1 }, trg:null },
                          opts||{});
  const out = {};
  // progress goes to o.onFrac (0..1 over the whole call), at most every 60 ms
  const prOld = PR_FN;
  if(o.onFrac){ PR_FN = prThrottle(o.onFrac); PR_B = 0; PR_S = 1; }
  try{
  o.goals.forEach((g, gi) => prIn(gi / o.goals.length, 1 / o.goals.length, () => {
    const lim = o.max[g] ?? (GOALS.find(x=>x.id===g)?.def ?? 8);
    const t = Date.now();
    // A subset whose limit runs past the slider needs its own, deeper pass.  Going one
    // length at a time keeps the corner gate as tight as it can be: at each depth only
    // the subsets still allowed there seed the BFS.
    let deep = 0;
    if(g === 'DR' && o.subLim)
      for(const n of SUBSETS) deep = Math.max(deep, subCeil(o.subLim, n));
    const ds = [];
    for(let d = lim + 1; d <= Math.min(deep, SUB_MAX); d++)
      if(SUBSETS.some(n => subCeil(o.subLim, n) >= d)) ds.push(d);
    // the exhaustive pass takes about 60% of the time when deeper passes follow
    const s0 = ds.length ? 0.6 : 1;
    const r = prIn(0, s0, () => {
      const h0 = HIT_NODE; if(o.lite) HIT_NODE = false;
      try{ return search(scramble, { max:lim, goal:g, niss:o.niss, axes:o.axes, lite:!!o.lite }); }
      finally{ HIT_NODE = h0; } });
    ds.forEach((d, di) => prIn(s0 + (1 - s0) * di / ds.length, (1 - s0) / ds.length, () => {
      const want = SUBSETS.filter(n => subCeil(o.subLim, n) >= d);
      const extra = searchStaged(scramble, { max:d, goal:g, niss:o.niss, axes:o.axes,
                                             want, lims:o.lims, trg:o.trg });
      for(const x of extra) if(x.len === d) r.push(x);
    }));
    // A pseudo DR row found from the inverse side carries the inverse state's colour axis
    // and layer, which inversion swaps.  Label it from the normal-frame state instead.
    if(g === 'pseudo'){
      const X = C.applySeq(C.initState(), C.parseScramble(scramble));
      for(const x of r){
        const nd = frameNode(X, x.nm, x.im);
        for(const t of [0, 1, 2]){
          const v = isPseudo(nd, t);
          if(v >= 0){ x.axis = t; x.layer = v; x.coFace = null;
                      const h = htrOf(nd, t);
                      x.htr = (h ? h.name + ', ' : '') + 'layer ' + AX[v];
                      x.subset = h ? h.name : null; x.htrE = null; break; }
        }
      }
    }
    r.sort((x, y) => x.len - y.len);
    out[g] = { ms: Date.now()-t, max: Math.max(lim, Math.min(deep, SUB_MAX)), list: r };
    prSet(1);
  }));
  }finally{ if(o.onFrac){ PR_FN = prOld; PR_B = 0; PR_S = 1; } }
  return out;
}
// ========== the DR rows, kept where they were found ==========
// A scramble with its EO done has 180 000 DR rows.  They stay in the worker that found them:
// the page gets them as a few number arrays (about 30 bytes a row) and asks for readings by the
// settings alone.
function packRows(list){
  const n = list.length, t = list.reduce((m, x) => m + x.nm.length + x.im.length, 0);
  const p = { n, off: new Uint32Array(n + 1), nl: new Uint8Array(n), mv: new Uint8Array(t), ax: new Uint8Array(n),
              sub: new Int8Array(n), e: new Int8Array(n), fc: new Int8Array(n), cc: new Int8Array(n), lb: new Int8Array(n) };
  const or = v => v == null ? -1 : v;
  list.forEach((x, i) => { let o = p.off[i];
    for(const m of x.nm) p.mv[o++] = MOVE_NO[m]; for(const m of x.im) p.mv[o++] = MOVE_NO[m];
    p.off[i + 1] = o; p.nl[i] = x.nm.length; p.ax[i] = x.axis; p.sub[i] = x.subset == null ? -1 : SUBSETS.indexOf(x.subset);
    p.e[i] = or(x.htrE); p.fc[i] = or(x.coFace); p.cc[i] = or(x.coColor); p.lb[i] = or(x.lb0); });
  return p;
}
const packBuffers = p => ['off', 'nl', 'mv', 'ax', 'sub', 'e', 'fc', 'cc', 'lb'].map(k => p[k].buffer);
// row i of a pack, as the search gives it
function rowAt(p, i){
  const o = p.off[i], m = o + p.nl[i], z = p.off[i + 1], nm = [], im = [], un = v => v < 0 ? null : v;
  for(let k = o; k < m; k++) nm.push(MOVES[p.mv[k]]); for(let k = m; k < z; k++) im.push(MOVES[p.mv[k]]);
  const subset = p.sub[i] < 0 ? null : SUBSETS[p.sub[i]], htrE = un(p.e[i]);
  return { axis: p.ax[i], nm, im, len: z - o, side: nm.length && im.length ? 'niss' : im.length ? 'i' : 'n',
           htr: subset && subset + ',' + htrE + 'e', subset, htrE, coFace: un(p.fc[i]), coColor: un(p.cc[i]), lb0: p.lb[i] < 0 ? undefined : p.lb[i] };
}
const unpackRows = p => Array.from({ length: p.n }, (_, i) => rowAt(p, i));
// the rows of the last search: its id, scramble, and the rows by axis
const DRS = { sid: null, scr: '', by: [null, null, null], all: null };
function drSet(sid, scr){ if(DRS.sid !== sid){ DRS.sid = sid; DRS.scr = scr; DRS.by = [null, null, null]; DRS.all = null; } }
function drKeep(sid, scr, axis, list){ drSet(sid, scr); DRS.by[axis] = list; DRS.all = null; return packRows(list); }
function drLoad(sid, scr, pack, axes){ drSet(sid, scr); const L = unpackRows(pack);
  for(const a of axes) DRS.by[a] = L.filter(x => x.axis === a); DRS.all = null; }
// every row of these axes (in order), shortest first, or null when they are not here
function drAll(sid, axes){
  if(DRS.sid !== sid || axes.some(a => !DRS.by[a])) return null;
  const k = axes.join();
  if(!DRS.all) DRS.all = {};
  return DRS.all[k] || (DRS.all[k] = [].concat(...axes.map(a => DRS.by[a])).sort((x, y) => x.len - y.len));
}
// the solutions the rows read as under these settings (verbalise), without what is only kept
// for the next reading
function drRead(sid, axes, lim){
  const L = drAll(sid, axes); if(!L) return null;
  return verbalise(L, lim, DRS.scr).map(q => { const o = { ...q }; delete o.__tw; delete o.__twK; delete o.lb0; return o; });
}
// the first steps each row reads through: a bit a route (1 EO, 2 wrong-axis EO, 4 EO-free), in
// the order of the rows; under any of the settings in lims
function* drKindsG(sid, axes, lims){
  const L = drAll(sid, axes); if(!L) return null;
  const out = new Uint8Array(L.length), X0 = C.applySeq(C.initState(), C.parseScramble(DRS.scr));
  const R = [{ edh: true, wrongAxis: false, eoFree: false }, { edh: false, wrongAxis: true, eoFree: false }, { edh: false, wrongAxis: false, eoFree: true }];
  // the widest settings (the last ones, without an RZP) first: what they read is not asked again
  for(const lim of lims.slice().reverse()){
    const by = new Map(), LS = cap => { let v = by.get(cap); if(!v) by.set(cap, v = R.map(f => ({ ...lim, dr: cap, ...f }))); return v; };
    for(let i = 0; i < L.length; i++){
      if(i % 200 === 0) yield;
      const x = L[i]; if(!x.len || out[i] === 7) continue;
      let cap = lim.dr;
      if(lim.subLim){ const s = subLimit(lim.subLim, x.subset, x.htrE); if(s !== Infinity) cap = s; if(x.len > cap) continue; }
      const V = LS(cap);
      for(let k = 0; k < 3; k++) if(!(out[i] >> k & 1) && mayRead(x.nm, x.im, x.axis, V[k])){
        let r = null; try{ r = route(x.nm, x.im, x.axis, V[k], X0); }catch(e){} if(r) out[i] |= 1 << k; }
    }
  }
  cutReset();
  return out;
}
// ========== All finish: every finish of a given length from a solution's DR-type state ==========
// N, I: the moves up to the DR-type step (DR, DR-Xs, pseudo DR, DR-0cXe, ...) on each side;
// L: the length of everything after it (slice fix, layer turns, HTR, finish).  Every move
// sequence of L moves that solves the state, made of a way into the DR (any moves, at most Kp;
// none when the state is already a DR) and then moves inside the DR group
// only, at most cap of them.  Sequences that only differ in the order of two moves on the
// same axis count once.  Each: its moves (to be played on the normal side), quarter turns,
// and the whole solution's length once moves cancel; only those of the shortest solution are
// kept.  side 'i': the way into the DR is on the inverse side, so the search is on the inverse
// (a finish G there is the normal-side finish G' read backwards: N + G' + I').
// corners and slice edges' distance to a DR on axis d with any moves (built once per axis)
const CC_TAB = {}, FORD = { U: 0, D: 1, R: 2, L: 3, F: 4, B: 5 };
function coCombTable(d){
  if(CC_TAB[d]) return CC_TAB[d];
  const N = 2187 * 495, tab = new Uint8Array(N).fill(255), co = S.coMoveTable(d), cb = S.cbMoveTable();
  const cot = C.MOVES.map(m => co[m]), cbt = C.MOVES.map(m => cb[m]);
  const start = S.coCoord(C.initState(), d) * 495 + S.combCoord(C.initState(), d);
  const q = new Int32Array(N); let head = 0, tail = 0; q[tail++] = start; tab[start] = 0;
  while(head < tail){ const x = q[head++], c = (x / 495) | 0, b = x % 495, nd = tab[x] + 1;
    for(let k = 0; k < cot.length; k++){ const y = cot[k][c] * 495 + cbt[k][b]; if(tab[y] === 255){ tab[y] = nd; q[tail++] = y; } } }
  return CC_TAB[d] = tab;
}
// the EO coordinate (S.eoCoord) of axis x after each move, by move (as in S.eoTable)
const EO_MT = {};
function eoMoveTab(x){
  if(EO_MT[x]) return EO_MT[x];
  return EO_MT[x] = C.MOVES.map(m => { const t = new Int16Array(2048), src = C.EPERM[m], fl = C.EFLIP[m][x];
    for(let i = 0; i < 2048; i++){ const v = new Uint8Array(12); let par = 0;
      for(let p = 0; p < 11; p++){ v[p] = (i >> p) & 1; par ^= v[p]; } v[11] = par;
      let r = 0; for(let p = 0; p < 11; p++) r |= ((v[src[p]] ^ fl[p]) << p);
      t[i] = r; }
    return t; });
}
// o: the card's limits and its own finish - { own: its moves on the normal side, mid: the part
// of a two-sided way into the DR that is on the inverse side (as written; it stays as it is),
// fam: 'dr' | 'xs' | 'ps' | 'zc', goal, axis, layer (of its DR type), qt, fx (the slice fix,
// layer turns or DR step setting) }.  Only finishes the card itself could have taken are
// listed, and its own is always one of them.
function allFinish(scr, N, I0, L, cap = 500, Kp = 0, side = 'n', o = {}){
  const sq = C.parseScramble(scr), inv = side === 'i', mid = o.mid || [], I = I0.concat(mid);
  L -= mid.length;
  const X0 = C.applySeq(C.initState(), inv ? C.invertSeq(sq) : sq);
  const A1 = inv ? I : N, B1 = inv ? N : I;
  const st = cutState(X0, A1, A1.length, B1, B1.length);
  const out = [], seen = new Set();
  let more = false;
  // one key for sequences equal up to the order of same-axis moves; null when some of its own
  // moves cancel (R' L R2: not a shortest way to write it)
  const key = f => {
    if(reduce(f).length < f.length) return null;
    const r = []; let run = [];
    for(const m of f){ if(run.length && C.MOVE_AXIS[m] !== C.MOVE_AXIS[run[0]]){ r.push(...run.sort()); run = []; } run.push(m); }
    r.push(...run.sort()); return r.join(' ');
  };
  // the quarter turns allowed after the DR: the DR's own limit, or the DR type's less what the
  // way in uses of it (the turns on the DR axis; a pseudo DR's before its layer turns)
  const X1 = C.applySeq(C.initState(), sq);
  const capT = o.qt && o.qt.__from && o.fam !== 'dr' ? qtCapType(htrOf(frameNode(X1, N, I0), o.axis || 0), o.qt) : null;
  const gl = o.fam === 'ps' ? PSEUDO_GEN[o.layer].split(' ').length : 0;
  const used = (pre, a) => o.fam === 'ps' ? qtAx(pre.slice(0, Math.max(0, pre.length - gl)), o.layer)
                                          : qtAx(pre, a) + qtAx(mid, a);
  // The way in is held to what the card could take: its limit, and for a DR-Xs only DRs that a
  // slice fix reaches (in no fewer moves than the shortest one), for a DR-0cXe the DR steps
  // that end in a trigger when those are preferred
  let wayOK = null;
  if(![0, 1, 2].some(a => W.isDR(st, a))) try{
    const fx = o.fx, x = { nm: N, im: I0, axis: o.axis || 0, goal: o.goal };
    let K = Infinity;
    if(o.fam === 'xs' && fx){
      const rd = feReading(st, FE_TYPES[o.goal]), at = new Map();
      if(fx.mode !== 'none') K = Math.max(0, ...fePool(x, scr, o.goal, fx).pool.filter(e => e.onI === inv && !(e.row.en || []).length && !(e.row.ei || []).length).map(e => e.c.seq.length));
      const id = (a, dom) => a + '|' + dom.cp.join('') + dom.ep.join(',');
      if(rd) DR.feScanAll(st, rd.e, rd.b, FE_TYPES[o.goal], rd.d, K > 0 && K < Kp ? K : Kp, (seq, a, len, dom) => { const k = id(a, dom);
        if(!(at.get(k) <= len)) at.set(k, len); }, DR.NO_CUT);
      if(rd) wayOK = (s, a, pre) => at.get(id(a, S.toDomino(s, a))) <= pre.length;
    }
    else if(o.fam === 'zc' && fx){
      const P = zcPool(x, scr, fx), on = y => mid.length ? y.nm.length && y.im.length : inv ? !y.nm.length : !y.im.length;
      K = Math.max(0, ...P.pool.filter(e => on(e.y)).map(e => e.y.len)) - mid.length;
      if(P.trig) wayOK = (s, a, pre) => zcTrig(o.goal, { nm: inv ? mid : pre, im: inv ? pre : mid, axis: a });
    }
    else if(o.fam === 'ps') K = psKOf(fx, o.layer) + gl;
    if(K > 0) Kp = Math.min(Kp, K);
  }catch(e){}
  // finishes inside the DR group on axis a, after the way in (pre)
  const fin = (s, a, pre) => {
    const len = L - pre.length; if(len < 0 || more) return;
    const dom = S.toDomino(s, a), qc = capT != null ? capT - used(pre, a) : S.qtCap(dom, o.qt);
    if(qc < 0) return;
    const r = S.solveFinish(dom, cap * 4, len, len, qc);
    if(r.len !== len) return;
    for(const d of r.sols){
      const f = pre.concat(S.fromDomino(d, a)), k = key(f);
      if(k == null || seen.has(k)) continue; seen.add(k);
      if(out.length >= cap){ more = true; return; }
      const fn = inv ? C.invertSeq(mid).concat(C.invertSeq(f)) : f.concat(C.invertSeq(mid));
      out.push({ mv: fn, qt: S.qtOf(d) + qtAx(pre, a), total: reduce(N.concat(fn, C.invertSeq(I0))).length });
    }
  };
  // (a whole DR, the edges' orientation too: a DR-2s has a DR's corners and slice edges)
  const drAx = [0, 1, 2].filter(a => W.isDR(st, a));
  if(drAx.length) for(const a of drAx) fin(st, a, []);
  else {
    // the way in: any moves; a lower bound of the moves to a DR on axis a is the larger of
    // the corners and slice edges' distance and the EO distances on the other two axes
    const K = Math.min(L, Kp), NM = C.MOVES.length;
    for(let a = 0; a < 3; a++){
      // on coordinates (corners, slice edges, EO on the other two axes), by move tables
      const cc = coCombTable(a), [e1, e2] = [0, 1, 2].filter(x => x !== a);
      const t1 = S.eoTable(e1), t2 = S.eoTable(e2), m1 = eoMoveTab(e1), m2 = eoMoveTab(e2);
      const cot = C.MOVES.map(m => S.coMoveTable(a)[m]), cbt = C.MOVES.map(m => S.cbMoveTable()[m]);
      const fc = C.MOVES.map(m => C.MOVE_FACE[m]);
      const pre = [];
      const dfs = (co, cb, x1, x2, lf) => {
        if(more) return;
        const d = cc[co * 495 + cb];
        if(d === 0 && x1 === 0 && x2 === 0){                              // the first DR on the way
          const s = C.applySeq(st, pre); if(W.isDR(s, a) && (!wayOK || wayOK(s, a, pre))) fin(s, a, pre.slice()); return; }
        if(pre.length + Math.max(d, t1[x1], t2[x2]) > K) return;
        // no two moves of one face in a row, and two moves on one axis in one order only
        for(let k = 0; k < NM; k++){ const f = fc[k];
          if(f === lf || (lf && C.FACE_AXIS[f] === C.FACE_AXIS[lf] && FORD[f] < FORD[lf])) continue;
          pre.push(C.MOVES[k]); dfs(cot[k][co], cbt[k][cb], m1[k][x1], m2[k][x2], f); pre.pop(); }
      };
      dfs(S.coCoord(st, a), S.combCoord(st, a), S.eoCoord(st, e1), S.eoCoord(st, e2), null);
    }
  }
  // the card's own finish, first when the search did not come to it (more than cap of them, or
  // turns that open the finish and cancel into the moves before it)
  if(o.own){
    const kO = key(o.own) || o.own.join(' ');
    if(!out.some(x => key(x.mv) === kO)){
      const at = drAx.length ? 0 : (() => { let t = st; const g = inv ? C.invertSeq(o.own) : o.own;
        for(let k = 0; k <= g.length; k++){ if([0, 1, 2].some(a => W.isDR(t, a))) return k; if(k < g.length) t = C.applyMove(t, g[k]); } return 0; })();
      const g = inv ? C.invertSeq(o.own) : o.own, t = C.applySeq(st, g.slice(0, at)), a = [0, 1, 2].find(a => W.isDR(t, a));
      out.unshift({ mv: o.own, qt: a === undefined ? 0 : qtAx(g, a), total: reduce(N.concat(o.own, C.invertSeq(I0))).length });
    }
  }
  const best = Math.min(...out.map(x => x.total));
  const list = out.filter(x => x.total === best).sort((x, y) => x.qt - y.qt);
  return { L: L + mid.length, list, more, best: list.length ? best : null };
}
//{ AX, LIMITS };


  const G = typeof self!=='undefined' ? self : (typeof window!=='undefined' ? window : null);
  if(G) G.__DRCORE={badTokens:C.badTokens,viaDR,eoCount:(scr,o)=>eoCount(C.applySeq(C.initState(),C.parseScramble(scr)),o),facelets:t=>C.faceletsOf(C.parseScramble(t)),frOf,FRS,randomScramble,randomState,armPairs,armSwitchOK,sub7Of,SUB7,ARM_RULES,run,fmt,AX,GOALS,WA_GROUPS,verbalise,feFinish,xsRead,XS_FE_TRIGGERS,XS_FE_CLASS,XS_DEF,LIMITS,TRIGGER_LABEL,TRIGGER_DRM,TRIGGER_N,TRIGGER_ROWS,OLD_TRIGGERS,migrateTrg,trgDefault,trgDefaultOld,trgPick,trgFind:t=>triggerGroups(null).get(t)||null,EOFREE,eofreeTail,eomLabel,
    SUBSETS,SUB_EDGES,SUB_DEF,SUB_MAX,subLimit,subCeil,pseudoRoute,rowAt,zcRead,drKinds,psKinds,prefixKey,spanKeep,fePool,feStill,feLines,FX_DEF,buildCDist,zcPool,zcFinish,ZX_DEF,rowFinish,BRK_SL,
    allFinish,
    // the finish tables the page itself reads the DR rows with (about a second to build)
    warmFinish:()=>{ try{ S.htrFinish(S.toDomino(C.initState(), 0)); }catch(e){} },
    // the qt bounds (about 1.3 s), built apart so the page does not stall twice as long
    warmQt:()=>{ try{ S.finishLen(S.toDomino(C.initState(), 0), 20, 0); S.qtLayersTo(5); }catch(e){} },
    // the progress state, put aside while a worker answers something else in between
    prState:v=>{ const o = [PR_FN, PR_B, PR_S]; if(v) [PR_FN, PR_B, PR_S] = v; return o; },
    tabs:{ ver:S.TAB_VER, out:S.tabOut, sum:S.tabSum, in:S.tabIn },
    runGen,pseudoRouteG,mayRead,packRows,unpackRows,packBuffers,
    drKeep,drLoad,drRead,drKindsG,
    withProgG:function*(g, cb){ const old = PR_FN; PR_FN = prThrottle(cb); PR_B = 0; PR_S = 1;
      try{ return yield* g; } finally{ PR_FN = old; PR_B = 0; PR_S = 1; } },
    // run fn with its progress (0..1) going to cb
    withProg:(fn, cb)=>{ const old = PR_FN; PR_FN = prThrottle(cb); PR_B = 0; PR_S = 1;
      try{ return fn(); } finally{ PR_FN = old; PR_B = 0; PR_S = 1; } }};
}
__drEngine();

