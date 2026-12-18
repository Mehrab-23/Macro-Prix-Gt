// Circuit, city geometry and shaders
'use strict';
const HW = 10.5, WALL = 10.75, LAT = WALL - 1.1;
let track, NL, LS, LOC, CITY = 'dhaka';
function makeTrack(loc) {
  const C = [[0, -430, 46], [0, 340, 34], [165, 340, 30], [165, 520, 42], [420, 520, 62], [530, 300, 110], [385, 110, 52], [560, -60, 48], [560, -300, 52], [320, -300, 28], [320, -455, 36], [120, -560, 70]];
  const P = [], nC = C.length;
  if (loc.geo) for (const q of loc.geo) P.push(geoXZ(loc, q[0], q[1])); else
  for (let i = 0; i < nC; i++) {
    const a = C[(i + nC - 1) % nC], b = C[i], c = C[(i + 1) % nC];
    let u = [a[0] - b[0], a[1] - b[1]], w = [c[0] - b[0], c[1] - b[1]]; const lu = Math.hypot(...u), lw = Math.hypot(...w); u = u.map(x => x / lu); w = w.map(x => x / lw);
    const th = Math.acos(clamp(u[0] * w[0] + u[1] * w[1], -1, 1)), t = b[2] / Math.tan(th / 2), bis = [u[0] + w[0], u[1] + w[1]], lb = Math.hypot(...bis), dc = b[2] / Math.sin(th / 2);
    const o = [b[0] + bis[0] / lb * dc, b[1] + bis[1] / lb * dc], p0 = [b[0] + u[0] * t, b[1] + u[1] * t], p1 = [b[0] + w[0] * t, b[1] + w[1] * t];
    const a0 = Math.atan2(p0[1] - o[1], p0[0] - o[0]); let da = Math.atan2(p1[1] - o[1], p1[0] - o[0]) - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    for (let k = 0; k <= 16; k++) P.push([o[0] + b[2] * Math.cos(a0 + da * k / 16), o[1] + b[2] * Math.sin(a0 + da * k / 16)]);
  }
  const resample = (pts, ds) => {
    const L = [0]; for (let i = 0; i < pts.length; i++) { const q = pts[(i + 1) % pts.length]; L.push(L[i] + Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1])); }
    const len = L[pts.length], n = Math.round(len / ds), o = []; let j = 0;
    for (let i = 0; i < n; i++) { const s = i * len / n; while (L[j + 1] < s) j++; const t = (s - L[j]) / (L[j + 1] - L[j] || 1), q = pts[(j + 1) % pts.length]; o.push([lerp(pts[j][0], q[0], t), lerp(pts[j][1], q[1], t)]); }
    return { o, len, n };
  };
  let r = resample(P, 1).o; const n1 = r.length;
  for (let it = 0; it < 90; it++) r = r.map((p, i) => { const a = r[(i + n1 - 1) % n1], b = r[(i + 1) % n1]; return [p[0] * .5 + (a[0] + b[0]) * .25, p[1] * .5 + (a[1] + b[1]) * .25]; });
  if (loc.geo) for (let go = 0; go < 80; go++) { // ease corners tighter than the barriers allow
    let hit = 0; const L = 5, q = r.map((p, i) => { const a = r[(i + n1 - L) % n1], b = r[(i + L) % n1], u = Math.hypot(p[0] - a[0], p[1] - a[1]), v = Math.hypot(b[0] - p[0], b[1] - p[1]), w = Math.hypot(b[0] - a[0], b[1] - a[1]); return 2 * Math.abs((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0])) / (u * v * w + 1e-6); }), w = new Uint8Array(n1);
    q.forEach((k, i) => { if (k > 1 / 25) { hit = 1; for (let j = -26; j <= 26; j++) w[(i + j + n1) % n1] = 1; } }); if (!hit) break;
    for (let it = 0; it < 25; it++) r = r.map((p, i) => { if (!w[i]) return p; const a = r[(i + n1 - 1) % n1], b = r[(i + 1) % n1]; return [p[0] * .5 + (a[0] + b[0]) * .25, p[1] * .5 + (a[1] + b[1]) * .25]; });
  }
  const f = resample(r, 2), n = f.n, ds = f.len / n, X = f.o.map(p => p[0]), Z = f.o.map(p => p[1]), H = [], K = [];
  for (let i = 0; i < n; i++) { const a = (i + n - 1) % n, b = (i + 1) % n; H.push(Math.atan2(X[b] - X[a], Z[b] - Z[a])); }
  const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  for (let i = 0; i < n; i++) K.push(wrap(H[(i + 1) % n] - H[(i + n - 1) % n]) / (2 * ds)); // + = left
  const len = f.len, mod = s => ((s % len) + len) % len;
  const at = s => { s = mod(s) / ds; const i = Math.floor(s) % n, j = (i + 1) % n, t = s - Math.floor(s); return { x: lerp(X[i], X[j], t), z: lerp(Z[i], Z[j], t), h: H[i] + wrap(H[j] - H[i]) * t, k: lerp(K[i], K[j], t) }; };
  const pos = (s, d) => { const a = at(s); return [a.x + Math.cos(a.h) * d, a.z - Math.sin(a.h) * d, a.h]; };
  const near = (x, z, hint) => {
    let bi = 0, bd = 1e9; if (hint === undefined) { for (let i = 0; i < n; i++) { const d = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } } }
    else { const h = Math.round(mod(hint) / ds); for (let k = -14; k <= 14; k++) { const i = (h + k + n) % n, d = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } } }
    const dx = x - X[bi], dz = z - Z[bi], sh = Math.sin(H[bi]), ch = Math.cos(H[bi]); return { s: mod(bi * ds + dx * sh + dz * ch), d: dx * ch - dz * sh, h: H[bi], i: bi };
  };
  // tunnels: the straightest stretch inside each window; a split one has a wall down the middle
  const tuns = []; for (let [f0, f1, L, sp, tag] of loc.tunnels || []) { if (f0.length) [f0, f1] = [f0, f1].map(q => near(...geoXZ(loc, ...q)).i / n); const m = Math.round(L / ds); let best = 1e9, b0 = 0; for (let a = Math.floor(f0 * n); a < f1 * n - m; a += 3) { let t = 0, mx = 0; for (let i = a - 12; i < a + m + 12; i++) { const k = Math.abs(K[(i + n) % n]); t += k; mx = Math.max(mx, k); } t += mx * 260; if (t < best) { best = t; b0 = a; } } tuns.push([b0 * ds, (b0 + m) * ds, sp, tag]); }
  // racing line: relax an elastic band inside the kerbs, then a speed profile
  const step = 3, m = Math.floor(n / step), off = new Float64Array(m), lim = HW - 2.4;
  const px = (i, d) => X[i * step] + Math.cos(H[i * step]) * d, pz = (i, d) => Z[i * step] - Math.sin(H[i * step]) * d;
  const lo = new Float64Array(m).fill(-lim), hi = new Float64Array(m).fill(lim); for (const t of tuns) if (t[2]) { let k = 0; for (let i = Math.floor(t[1] / ds) + 4; i < t[1] / ds + 90; i++) k += K[i % n]; const g = k > 0 ? -1 : 1; for (let i = Math.floor((t[0] - 75) / ds / step); i <= (t[1] + 14) / ds / step; i++) { const j = (i + m) % m; if (g > 0) lo[j] = 3; else hi[j] = -3; } }
  for (let it = 0; it < 1500; it++) for (let i = 0; i < m; i++) {
    const I = q => (i + q + m) % m, tx = (4 * (px(I(-1), off[I(-1)]) + px(I(1), off[I(1)])) - px(I(-2), off[I(-2)]) - px(I(2), off[I(2)])) / 6, tz = (4 * (pz(I(-1), off[I(-1)]) + pz(I(1), off[I(1)])) - pz(I(-2), off[I(-2)]) - pz(I(2), off[I(2)])) / 6;
    const c = Math.cos(H[i * step]), s = Math.sin(H[i * step]); off[i] = clamp(lerp(off[i], (tx - X[i * step]) * c - (tz - Z[i * step]) * s, .9), lo[i], hi[i]);
  }
  for (const t of tuns) t.line = off[Math.floor(t[0] / ds / step) % m] < 0 ? -1 : 1;
  const line = new Float64Array(n), vt = new Float64Array(n); for (let i = 0; i < n; i++) { const f = i / step, a = Math.floor(f) % m; line[i] = lerp(off[a], off[(a + 1) % m], f - Math.floor(f)); }
  const lp = i => { i = (i + n) % n; return [X[i] + Math.cos(H[i]) * line[i], Z[i] - Math.sin(H[i]) * line[i]]; };
  const lk = new Float64Array(n);
  for (let i = 0; i < n; i++) { const a = lp(i - 4), b = lp(i), c = lp(i + 4), h1 = Math.atan2(b[0] - a[0], b[1] - a[1]), h2 = Math.atan2(c[0] - b[0], c[1] - b[1]); lk[i] = wrap(h2 - h1) / (4 * ds); }
  for (let i = 0; i < n; i++) { const k = Math.max(Math.abs(lk[i]), 1e-4), mu = 10.3; vt[i] = Math.min(90, Math.sqrt(mu / Math.max(k - .0004, 1e-5))); }
  for (let q = 0; q < 2; q++) for (let i = n - 1; i >= 0; i--) { const j = (i + 1) % n; vt[i] = Math.min(vt[i], Math.sqrt(vt[j] ** 2 + 2 * ds * (8.7 + .0005 * vt[j] ** 2))); }
  return { X, Z, H, K, n, ds, len, at, pos, near, mod, wrap, line, vt, lk, tuns, minR: 1 / Math.max(...K.map(Math.abs)) };
}
const LAMP_H = 8.7;
const tunAt = s => track.tuns.find(t => s > t[0] - 4 && s < t[1] + 4), inTun = s => !!tunAt(s), splitAt = s => track.tuns.find(t => t[2] && s > t[0] - 2 && s < t[1] + 2), lampOf = i => W.lamps[Math.floor(track.mod((i + .5) * LS) / LS)];
const lampRGB = i => V.mul(LOC.lamps[Math.sin(i / NL * 6 * Math.PI + .6) > 0 ? 0 : 1], LOC.lampK);

const SKY_GL = `
uniform float uDay; uniform vec3 uSunD,uSunC,uZen,uHor,uSkyA,uGrd;
vec3 skyC(vec3 d){float y=max(d.y,0.),g=max(dot(d,uSunD),0.);vec3 c=mix(uHor,uZen,pow(y,.52));return c+uSunC*(.10*pow(g,5.)+.16*pow(g,40.))*(1.-.6*y);}
`;
const G_COMMON = SKY_GL + `
uniform highp sampler2DShadow uShM; uniform mat4 uShVP; uniform float uShOn,uShT;
const float HW=${HW.toFixed(2)},WL=${WALL.toFixed(2)},LH=${LAMP_H.toFixed(2)};
uniform vec4 uTn[4],uSt; uniform float LS,NL,TL,uFogK,uWet,uSeason,uRain,uSnow,uMud,uPrec; uniform vec3 uLA,uLB,uAir;
uniform vec3 uCam; uniform float uTime; uniform sampler2D uNoise;
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 lampC(float i){return sin(mod(i,NL)/NL*18.849556+.6)>0.?uLA:uLB;}
float inT(float s){vec4 a=vec4(uTn[0].x,uTn[1].x,uTn[2].x,uTn[3].x),b=vec4(uTn[0].y,uTn[1].y,uTn[2].y,uTn[3].y),q=clamp((s-a)/6.+.5,0.,1.)*clamp((b-s)/6.+.5,0.,1.);return max(max(q.x,q.w),max(q.y,q.z));}
float inTs(float s){vec4 q=step(vec4(uTn[0].x,uTn[1].x,uTn[2].x,uTn[3].x)-4.,vec4(s))*step(vec4(s),vec4(uTn[0].y,uTn[1].y,uTn[2].y,uTn[3].y)+4.);return max(max(q.x,q.w),max(q.y,q.z));}
float tnP(float s){return s>uTn[0].x-8.&&s<uTn[0].y+8.?s-uTn[0].w:s>uTn[1].x-8.&&s<uTn[1].y+8.?s-uTn[1].w:s>uTn[3].x-8.&&s<uTn[3].y+8.?s-uTn[3].w:s-uTn[2].w;}
vec3 fog(vec3 c,vec3 p){float d=distance(p,uCam);vec3 f=uAir+vec3(.016,.010,.006)*exp(-max(p.y,0.)*.02);if(uDay>.5){vec3 v=(p-uCam)/max(d,1e-3);v.y=max(v.y,.015);f=skyC(normalize(v))*.92;}return mix(f,c,exp(-d*uFogK));}
#ifdef LITE
float shad(vec3 p){return 1.;}
#else
float shad(vec3 p){vec4 q=uShVP*vec4(p,1.);vec3 c=q.xyz*.5+.5;float a=h21(floor(gl_FragCoord.xy))*6.283;vec2 r=vec2(cos(a),sin(a))*uShT,u=vec2(-r.y,r.x);c.z-=.0009;float s=textureLod(uShM,vec3(c.xy+r,c.z),0.)+textureLod(uShM,vec3(c.xy-r,c.z),0.)+textureLod(uShM,vec3(c.xy+u,c.z),0.)+textureLod(uShM,vec3(c.xy-u,c.z),0.);return mix(s*.25,1.,max(1.-uShOn,clamp((max(abs(q.x),abs(q.y))-.85)*7.7,0.,1.)));}
#endif
vec3 leafC(float h){return uSeason<.5?mix(vec3(.60,.32,.40),vec3(.72,.55,.58),h):h<.4?vec3(.40,.15,.02):h<.75?vec3(.46,.27,.035):vec3(.24,.055,.02);}
#ifdef LITE
vec4 litter(vec2 p,float dens){return vec4(0);}
#else
vec4 litter(vec2 p,float dens){if(uSeason>2.5||uSeason>.5&&uSeason<1.5)return vec4(0);float sp=uSeason<.5?.075:.125;vec4 o=vec4(0);vec2 w=fwidth(p)/sp;float far=smoothstep(.25,.9,max(w.x,w.y));
  for(int k=0;k<2;k++){vec2 g=p/sp+float(k)*vec2(13.7,5.3);vec2 id=floor(g),f=fract(g)-.5;float h=h21(id+float(k)*31.);if(h<dens){float a=h21(id+7.)*6.283;f-=(vec2(h21(id+3.),h21(id+9.))-.5)*.5;f=mat2(cos(a),-sin(a),sin(a),cos(a))*f;float e=length(f*vec2(1.,1.9));o=vec4(leafC(h21(id+17.))*(.7+.6*h21(id+23.)),smoothstep(.24,.19,e));if(o.a>.5)break;}}
  return mix(o,vec4(leafC(.5),dens*.28),far);}
#endif
vec3 dayE(vec3 p,vec3 n,float s){return mix(uGrd,uSkyA,n.y*.5+.5)*(1.-.95*inT(s))+uSunC*(max(dot(n,uSunD),0.)*shad(p+n*.06));}
// street lighting solved in track space (along, height, across)
vec3 street(float s,float d,float y,vec3 n){
  vec3 o=vec3(0);float b=floor(s/LS);float t=inT(s);
  if(t<1.)for(float j=-1.;j<=1.;j++){float i=b+j;float ls=(i+.5)*LS;if(inTs(ls)>.5)continue;vec3 L=vec3(ls-s,LH-y,(mod(i,2.)<.5?-1.:1.)*8.2-d);float r2=dot(L,L);L/=sqrt(r2);
    o+=lampC(i)*max(dot(n,L),0.)*smoothstep(.05,.75,L.y)*(95./r2);}
  if(t>0.){vec3 L1=normalize(vec3(0,5.9-y,5.4-d)),L2=normalize(vec3(0,5.9-y,-5.4-d));float ts=tnP(s),p=.5+.5*cos(ts*.3927);float lk=mod(floor(ts/16.+.5),5.);bool sb=s>uSt.x-8.&&s<uSt.y+8.;if(sb){p=.5+.5*cos(ts*.7854);lk=mod(floor(ts/8.+.5),5.);}p=sb?.50+1.60*p*p*(lk>3.5?.15:1.):.07+p*p*p*(lk<.5||abs(lk-3.)<.5?1.:lk>3.5?.35+.65*step(.3,fract(sin(floor(uTime*9.))*43.7)):.04);o+=t*(sb?vec3(1.12,.76,.43):vec3(1.,.58,.25))*p*(max(dot(n,L1),0.)/(1.+.07*pow(length(vec2(5.9-y,5.4-d)),2.))+max(dot(n,L2),0.)/(1.+.07*pow(length(vec2(5.9-y,-5.4-d)),2.)))*1.7;
#ifndef MATSH
    if(sb){vec3 L=vec3(0,4.-y,12.6-d);float r2=dot(L,L);o+=vec3(1.,.95,.82)*smoothstep(uSt.w+9.,uSt.w-3.,abs(s-uSt.z))*max(dot(n,L/sqrt(r2)),0.)*1.9/(1.+.045*r2);}
#endif
    }
  return o;}
`;
const HEADS = `
uniform vec4 uCar[8]; uniform float uHL[8],uCY[8]; uniform int uCarN; uniform float uHead;
vec3 heads(vec3 p,vec3 n){vec3 o=vec3(0);for(int i=0;i<uCarN;i++){vec2 q=p.xz-uCar[i].xy;vec2 f=uCar[i].zw;float a=dot(q,f)-1.9,l=dot(q,vec2(f.y,-f.x));if(a<.1||a>95.)continue;
  float w=.9+a*.30;float b=exp(-l*l/(w*w))*smoothstep(.2,6.,a)/(1.+a*a*.0055);b*=1.-.35*exp(-pow((a-9.)/4.,2.))*0.;float cut=smoothstep(.75+a*.022,.45+a*.004,p.y-uCY[i]);
  vec3 L=normalize(vec3(-f.x*a,.65-p.y+uCY[i],-f.y*a));o+=vec3(.86,.93,1.)*b*uHL[i]*(.10+.9*cut)*max(mix(dot(n,L),1.,.12),0.)*8.5;}return o*uHead;}
`;
const SH = {};
SH.road = [`layout(location=0) in vec4 a; uniform mat4 uVP; out vec3 P; out vec2 sd; uniform float uLen; void main(){P=vec3(a.x,a.z>uLen+9.?-.014:0.,a.y);sd=a.zw;gl_Position=uVP*vec4(P,1);}`,
G_COMMON + HEADS + `in vec3 P; in vec2 sd; out vec4 O; uniform sampler2D uRefl,uLine,uSurf; uniform highp sampler2DArray uMat; uniform vec2 uRes; uniform int uMode; uniform float uAssist,uSpeed; uniform vec3 uDirt; uniform vec4 uUG; uniform vec3 uUGc; uniform float uLen;
float ln(float x,float w){float a=fwidth(x);return smoothstep(w+a,w-a*.2,abs(x));}
void main(){
  vec3 Vv=uCam-P;float D=length(Vv);Vv/=D;float s=sd.x,d=sd.y;
  vec4 n1=texture(uNoise,P.xz*.9),n2=texture(uNoise,P.xz*.11),n3=texture(uNoise,P.xz*.017+.3),n4=texture(uNoise,P.xz*4.1);
  float fade=exp(-D*.035);
  float tun=inT(s);
  float pud=smoothstep(.50,.66,n3.b*.62+n2.b*.38+.05*(abs(d)/HW)-.14*(1.-uWet*(1.-tun)-.35*tun))*(1.-tun*.25);
  float wet=clamp(mix(mix(.30,1.,uWet),.12,tun),0.,1.);vec4 sf=texture(uSurf,vec2((s+(n2.b-.5)*3.+(n1.b-.5)*.9)/TL,.5));int ty=int(sf.r*10.2+.5);
  vec2 px=dFdx(P.xz),py=dFdy(P.xz);vec2 tS=vec2(dFdx(s)*py.y-dFdy(s)*px.y,dFdy(s)*px.x-dFdx(s)*py.x)*sign(px.x*py.y-px.y*py.x);tS/=max(length(tS),1e-9);vec2 tD=vec2(tS.y,-tS.x),bp=vec2(0);float gk=1.,pk=0.,pnt=1.;
  // measured-size stone, brick and concrete from the material pictures; large stains, wear and joints on top
  float agg=n4.b*.6+n1.b*.4,ld=texture(uLine,vec2(s/TL,.5)).r,ad=abs(d);int L_=ty==6?0:ty==5?1:min(ty,4);vec2 mu=ty==3?vec2(s/1.60,d/1.62):ty==4?vec2(s/1.84,d/1.88):ty==2?vec2(s,d)/2.2:P.xz/1.9;
  vec4 mA=texture(uMat,vec3(mu,float(L_*2))),mB=texture(uMat,vec3(mu,float(L_*2+1)));vec2 mu2=mat2(.8,.6,-.6,.8)*mu*.43+.37;vec4 mC=texture(uMat,vec3(mu2,float(L_*2)));vec3 alb=mA.rgb*mA.rgb*.4,alt=mC.rgb*mC.rgb*.4;float ht=mA.a;vec2 tn=mB.rg*2.-1.;bool stn=ty<3||ty==6;
  if(stn)alb=mix(alb,alt,.18+.45*n2.b);float macro=(.62+.50*n3.b+.34*(n2.b-.3))*(.90+.22*n3.a);alb*=macro;
  float lc=ad<3.5?ad-1.95:ad<7.?ad-5.25:ad-8.7,wp=exp(-pow((abs(lc)-.86)/.34,2.)),oil=exp(-pow(lc/.42,2.))*smoothstep(.30,.72,n1.b*.45+n3.a*.55);if(stn){alb*=1.-.13*wp;alb*=1.-.34*oil;}float rf=mB.b-.16*wp-.10*oil;
  float jn=min(abs(ad-3.5),abs(ad-7.))+(n1.b-.5)*.05;if(ty<2||ty==6)alb*=1.-.55*smoothstep(.016+fwidth(d),.0,jn)*smoothstep(.35,.55,n2.a);
  if(ty==1||ty==0||ty==6){vec2 w=P.xz+(n1.rg-.5)*.16+(n4.rg-.5)*.03;float c1=abs(texture(uNoise,w*.061).b-.5),c2=abs(texture(uNoise,w.yx*.043+.37).a-.5),c3=abs(texture(uNoise,w*.17).a-.5),k=ty==1?1.:.45;vec3 cw=vec3(.0020,.0018,.0030)*(.4+1.2*n1.a)*k+.6*fwidth(vec3(c1,c2,c3));float ck=max(max(smoothstep(cw.x,0.,c1),smoothstep(cw.y,0.,c2)*step(.5,k)),smoothstep(cw.z,0.,c3)*smoothstep(.50,.62,n3.b)*step(.5,k));ck*=exp(-D*.018);alb*=1.-.78*ck;ht-=ck;
    vec2 pc=vec2(s/11.,(d+HW)/5.25),id=floor(pc),pf=fract(pc);float ph=h21(id);vec2 p0=vec2(h21(id+3.),h21(id+7.))*.35,p1=p0+vec2(.22+.35*h21(id+11.),.25+.3*h21(id+13.));vec2 pe=min(pf-p0,p1-pf)*vec2(11.,5.25)+(n1.rg-.5)*.05;float ins=min(pe.x,pe.y);if(ph>(ty==1?.62:.86)&&ins>-.04){float seal=smoothstep(.045,.02,abs(ins));alb=mix(alb,alt*(ph>.9?1.15:.70),step(0.,ins)*.8);alb=mix(alb,vec3(.018),seal*.75);rf=mix(rf,.45,seal);}}
  else if(ty==2){vec2 g=vec2(s/5.,(d+HW)/3.5);float h=h21(floor(g));alb*=.80+.34*h;vec2 f=abs(fract(g)-.5),w=fwidth(g);float j=max(smoothstep(.5-.0035-w.x,.5-.001,f.x),smoothstep(.5-.0045-w.y,.5-.001,f.y));alb*=1.-.70*j;float cr=abs(texture(uNoise,P.xz*.05+h).b-.5);alb*=1.-.6*smoothstep(.0022+.6*fwidth(cr),0.,cr)*step(.72,h);}
  else if(ty==5){ // dirt: ruts, stones, mud when wet
    alb=uDirt*mix(vec3(.172,.122,.080),vec3(.104,.074,.050),n2.b)*(.50+.75*mix(.5,n1.b,.8)+.35*n3.a);float ru=1e3;for(int i=0;i<3;i++){float c=i==0?ld:i==1?-2.9:3.1;c+=sin(s*.031+float(i)*2.)*.5;ru=min(ru,abs(abs(d-c+(n2.a-.5)*.5)-.80));}float rut=smoothstep(.42,.08,ru);
    alb*=1.-.36*rut;vec4 nA=texture(uNoise,mat2(.80,.60,-.60,.80)*P.xz*3.71+.2),nB=texture(uNoise,mat2(.28,.96,-.96,.28)*P.xz*6.13);float peb=smoothstep(.61,.72,nA.a*.5+nB.b*.5)*fade*.5;alb=mix(alb,vec3(.24,.21,.17)*mix(vec3(1.),uDirt,.6)*(.5+n1.a),peb*.8);alb*=mix(vec3(1.),vec3(.74,.66,.58),smoothstep(.25,1.,wet));gk=mix(.05,.30,smoothstep(.4,1.,wet));pk+=(rut*.20-.06)*step(.35,uWet);bp+=(n1.rg-.5)*2.2+(nB.rg-.5)*2.4*fade;pnt=0.;alb*=.55+.95*ht;stn=true;rf=1.;}
  if(ty==5)tn*=.8;if(ty==3||ty==4){pnt=ty==3?0.:.0;pk-=.16*smoothstep(.3,.6,ht);if(ty==4&&abs(ad-HW+1.3)<.25)alb=alt.ggg*1.4*vec3(1.05,1.,.93);}
  alb*=mix(1.25,.82,wet);bp+=tn*(stn?1.5:3.4)*exp(-D*.02);gk*=mix(1.1,.35,rf);
  float mud=ty==5?0.:clamp(smoothstep(HW-2.5,HW+.2,abs(d)+(n2.b-.5)*3.4)*.80*(1.-step(.5,sf.b))+sf.g*(.35+.75*exp(-pow((abs(d-ld)-.8)/.55,2.)))*smoothstep(.15,.6,n1.b+sf.g*.4),0.,1.)*max(uMud,tun*.95);alb*=1.-tun*(.28+.5*smoothstep(.50,.70,n3.a*.5+n2.b*.5));float rub=exp(-pow((abs(d-ld)-.82)/.30,2.))*smoothstep(.25,.6,n2.a*.5+n3.b*.5);if(stn)alb*=1.-.30*rub;alb=mix(alb,mix(vec3(.175,.115,.068),vec3(.085,.055,.034),smoothstep(.3,1.,wet))*(.45+.9*agg),mud*(.35+.45*n1.b)*(1.-.4*ht));gk*=1.-.65*mud;
  // paint
  float wear=smoothstep(.34,.62,n1.b*.34+n2.a*.42+n4.b*.12+ht*.34-.20*wp-.06*step(.5,float(ty)));
  float opn=1.-step(.5,sf.b),m=ln(abs(d)-HW+.45,.06)*opn,ye=step(ad,.6);
  m=max(m,ln(abs(abs(d)-HW*.5)-HW/6.,.06)*step(fract(s/9.),.36));m=max(m,max(ln(abs(d)-.15,.055),0.)*(1.-smoothstep(120.,200.,D)));
  float cw=(1.-tun)*step(h11(floor(s/170.)+3.),.6)*step(abs(mod(s,170.)-60.),1.9)*step(.5,fract(d/1.05))*step(abs(d),HW-.9);m=max(m,cw*(1.-smoothstep(60.,120.,D)));
  float st=s>uLen*.5?s-uLen:s;
  float gs=step(-74.,st)*step(st,-2.);float gi=mod(-st,8.);float sideg=mod(floor(-st/8.),2.)<.5?1.:-1.;
  m=max(m,gs*(ln(gi-1.5,.07)*step(abs(d-sideg*2.6),1.25)+step(gi,2.6)*step(1.5,gi)*ln(abs(d-sideg*2.6)-1.2,.06)));
  alb=mix(alb,mix(vec3(.40,.395,.365),vec3(.36,.225,.030),ye*step(cw,.5))*(.62+.5*agg)*(1.-.5*mud),m*wear*.86*pnt*(ty==1?.72:1.)*(1.-.7*mud));rf=mix(rf,.6,m*wear*pnt);pud=clamp(pud+pk*smoothstep(0.,.8,uWet)*(1.-tun)+(.9*uRain+.25*tun)*smoothstep(HW-1.5,HW-.5,abs(d)+(n2.b-.5)*1.2)*opn,0.,1.);
  if(abs(st)<1.){vec2 c=floor(vec2(st+1.,d+20.)*2.);alb=mix(vec3(.02),vec3(.42),mod(c.x+c.y,2.))*(.6+.6*agg);}
  alb*=mix(1.,ty==5?.80:.60,pud);if(ty==5)alb=mix(alb,vec3(.115,.074,.042),pud*.8);
  vec4 lf=litter(P.xz,(.04+.34*smoothstep(HW-3.3,HW-.1,abs(d)+(n2.b-.5)*2.5))*(uSeason<.5?.8:1.))*(1.-tun);alb=mix(alb,lf.rgb*mix(1.,.6,wet),lf.a);gk*=1.-.5*lf.a;pud*=1.-.8*lf.a;
  float sn=0.;if(uSnow>0.){float q=.16+.40*smoothstep(1.0,3.6,abs(d-ld))+.34*smoothstep(HW-2.9,HW-.2,abs(d))+(n2.b-.5)*.75+(n1.b-.5)*.28;sn=smoothstep(.62-.30*uSnow,.80-.30*uSnow,q)*(1.-tun);float tr=exp(-pow((abs(d-ld)-.8)/.28,2.));sn*=1.-.75*tr*(1.-.5*uSnow);vec3 sc=vec3(.60,.64,.72)*(.72+.42*agg);alb=mix(alb,mix(vec3(.20,.20,.215),sc,smoothstep(.25,.85,sn)),smoothstep(0.,.35,sn));gk*=1.-.92*smoothstep(0.,.5,sn);pud*=1.-sn;bp=bp*(1.-sn)+(n1.rg-.5)*1.6*sn;}
  vec3 N=normalize(vec3((n1.r-.5)*.5+(n4.r-.5)*.9*fade,4.5+pud*9.,(n1.g-.5)*.5+(n4.g-.5)*.9*fade));
  vec2 bw=stn?bp:tS*bp.x+tD*bp.y;N=normalize(N+vec3(bw.x,0.,bw.y)*.22*(1.-pud));

#ifndef LITE
  if(uRain>0.&&tun<.5&&D<32.){vec2 o=vec2(0);for(int k=0;k<2;k++){vec2 g=P.xz*(k==0?3.1:4.7)+float(k)*3.7;vec2 id=floor(g);float h=h21(id+float(k)*17.),t=fract(uTime*(1.1+.5*h)+h*9.);vec2 f=fract(g)-.5-(vec2(h,h21(id+5.))-.5)*.4;float r=length(f);o+=f/max(r,.02)*sin((r-t*.5)*62.)*smoothstep(.07,.0,abs(r-t*.5))*(1.-t);}N=normalize(N+vec3(o.x,0.,o.y)*(.06+.16*pud)*smoothstep(32.,8.,D));}
#endif

  // contact shadow and lamp shadows from cars
  float ao=1.,sh=1.;for(int i=0;i<uCarN;i++){vec2 q=P.xz-uCar[i].xy;if(dot(q,q)>60.||uCY[i]>.8)continue;vec2 f=uCar[i].zw;vec2 c=vec2(dot(q,vec2(f.y,-f.x)),dot(q,f));
    vec2 e=abs(c)-vec2(.82,2.05);float bd=length(max(e,0.))+min(max(e.x,e.y),0.)+uCY[i]*1.3;ao*=mix(.03,1.,smoothstep(-.32,.75,bd));
    float b=floor(s/LS);for(float j=-1.;j<=1.;j++){float ls=(b+j+.5)*LS;vec2 to=vec2(ls-s,(mod(b+j,2.)<.5?-1.:1.)*8.2-d);vec2 o=to*.085;vec2 e2=abs(c+vec2(o.y,o.x))-vec2(.75,1.85);float b2=length(max(e2,0.))+min(max(e2.x,e2.y),0.);sh*=mix(.72,1.,smoothstep(-.25,.45,b2));}}
  float sdw=shad(P+N*.06);vec3 E=street(s,d,0.,vec3(N.x*.5,N.y,0.))*sh+vec3(.05,.045,.05)+mix(uGrd,uSkyA,N.y*.5+.5)*(1.-.95*tun)+uSunC*max(dot(N,uSunD),0.)*sdw;
  vec3 H=heads(P,N);
  vec3 col=alb*(E+H)*ao*mix(.62+.5*ht,1.,max(pud,smoothstep(10.,40.,D)));if(uDay>.5){vec3 hv=normalize(Vv+uSunD);float sp_=mix(9.,70.,1.-rf)*(1.+2.*wet);col+=uSunC*sdw*ao*pow(max(dot(N,hv),0.),sp_)*(.018+.22*pow(1.-max(dot(hv,Vv),0.),4.))*(sp_*.06+.3)*(1.-pud);}
  float nv=max(dot(N,Vv),0.02);
  // specular sparkle of wet aggregate under lamps
  float F=.02+.98*pow(1.-nv,5.);
  vec3 R;
  if(uMode==0){
    vec2 uv=gl_FragCoord.xy/uRes;float blur=mix(1.,.10,pud)*mix(1.,.5,wet);
    vec2 w=(vec2(n1.r,n1.g)-.5)*vec2(.018,.05)*blur+(vec2(n4.r,n4.g)-.5)*vec2(.012,.05)*fade*blur;
    float sp=.055*blur*(.35+6./(6.+D));float lod=mix(.2,2.6,blur);
    R=textureLod(uRefl,uv+w,lod).rgb*.32+textureLod(uRefl,uv+w+vec2(0,sp*.5),lod).rgb*.22+textureLod(uRefl,uv+w-vec2(0,sp*.5),lod).rgb*.2+textureLod(uRefl,uv+w*1.6+vec2(0,sp*1.3),lod+.7).rgb*.14+textureLod(uRefl,uv+w*1.6-vec2(0,sp*1.2),lod+.7).rgb*.12;
    col+=R*F*mix(.14,1.,wet)*mix(.62,1.,pud)*mix(.25,1.,ao)*mix(gk,1.,pud);
  } else col+=(uDay>.5?skyC(vec3(0,.4,0))*.5:vec3(.02,.018,.02))*F;
  if(uUGc.r+uUGc.g+uUGc.b>0.){vec2 q=P.xz-uUG.xy;if(dot(q,q)<30.){vec2 f=uUG.zw;vec2 c=abs(vec2(dot(q,vec2(f.y,-f.x)),dot(q,f)))-vec2(.72,1.85);float bd=length(max(c,0.))+min(max(c.x,c.y),0.);col+=uUGc*(alb*7.+.05+.16*F)*exp(-max(bd,0.)*3.1)*smoothstep(-.9,.05,bd);}}
  if(uMode==0&&uAssist>.5){vec4 q=texture(uLine,vec2(s/TL,.5));float over=uSpeed-q.g;float a=ln(d-q.r,.16)*step(.35,fract(s/3.))*smoothstep(90.,40.,D)*smoothstep(4.,12.,D);
    col=mix(col,mix(mix(vec3(.04,.5,.55),vec3(.9,.55,.05),smoothstep(-3.,1.,over)),vec3(1.1,.04,.03),smoothstep(1.,6.,over)),a*.6);}
  O=vec4(fog(col,P),1);}`];

SH.ground = [`layout(location=0) in vec4 a; uniform mat4 uVP; uniform vec4 uMB; uniform float uPl,uWy; out vec3 P; void main(){P=vec3(uMB.x+a.x*uMB.z,uPl>.5?uWy:-.06,uMB.y+a.y*uMB.z);gl_Position=uVP*vec4(P,1);}`,
G_COMMON + `in vec3 P; out vec4 O; vec3 quayE(vec3 p){return uDay>.5?uSkyA*.75+uSunC*.22:vec3(.16,.15,.16);} uniform vec4 uMB; uniform sampler2D uMask,uRefl; uniform vec2 uRes; uniform int uMode; uniform float uPl,uWy; float msk(vec2 p){return texture(uMask,(p-uMB.xy)/uMB.w+.5).r;}
void main(){float mk=msk(P.xz);if(uPl<.5&&mk>.5)discard;
  if(uPl>.5&&mk<.5){vec3 e=(uCam-P);e/=max(e.y,1e-3);float y=1.;for(int i=8;i>=1;i--)y=mix(y,float(i)*.125,step(.5,textureLod(uMask,((P.xz+e.xz*(-uWy)*float(i)*.125)-uMB.xy)/uMB.w+.5,0.).r));vec3 hp=P+e*(-uWy)*y;y=hp.y;if(y>-.08)discard;vec2 u=vec2(hp.x+hp.z,hp.y);vec4 z=texture(uNoise,u*vec2(.11,.4));vec2 b=vec2(u.x/1.5,u.y/.62);b.x+=.5*mod(floor(b.y),2.);vec2 f=abs(fract(b)-.5);float j=max(smoothstep(.47,.49,f.x),smoothstep(.44,.48,f.y))*exp(-length(uCam-P)*.02);vec3 c=vec3(.20,.19,.17)*(.5+.6*z.b+.25*h21(floor(b)))*(1.-.5*j);c*=mix(.35,1.,smoothstep(uWy,uWy+1.3,y));O=vec4(fog(c*quayE(hp),P),1);return;}
  float n=texture(uNoise,P.xz*.05).b,n2=texture(uNoise,P.xz*.31).b;vec3 col=mix(vec3(.030,.029,.031),vec3(.012,.022,.010),smoothstep(.4,.6,texture(uNoise,P.xz*.006).b))*(.4+n*.6+n2*.4);
  if(uSeason<.5)col=mix(col,vec3(.018,.034,.013)*(.4+n*.6+n2*.4),.6);else if(uSeason>1.5&&uSeason<2.5)col=mix(col,vec3(.042,.028,.010)*(.4+n*.6+n2*.4),.7);if(uSnow>0.)col=mix(col,vec3(.088,.098,.125)*(.55+.5*n+.2*n2),uSnow*smoothstep(.25,.5,n2*.6+n*.4+.15*uSnow));
  float w=uPl>.5?1.:0.;
  if(w>.01){vec3 V=uCam-P;float D=length(V);V/=D;vec2 p=P.xz;vec2 g=vec2(0);float f=.045;for(int i=0;i<3;i++){vec4 q=texture(uNoise,p*f+uTime*vec2(.010,.007)*(float(i)+1.)*(i==1?-1.:1.));g+=(q.rg-.5)*(i==0?1.:.7);f*=2.9;}
    float F=.03+.97*pow(1.-clamp(V.y,0.,1.),5.);vec3 R=vec3(.02,.018,.024);
    if(uMode==0){vec2 uv=gl_FragCoord.xy/uRes;vec2 o=g*vec2(.035,.10)*(.35+5./(5.+D*.12));float sp=.05*(.4+6./(6.+D*.1));R=vec3(0);for(int i=0;i<6;i++){float t=(float(i)-2.5)/2.5;R+=textureLod(uRefl,uv+o*(1.+t*.5)+vec2(0,t*sp),1.6).rgb;}R/=6.;}
    if(uDay>.5&&uMode!=0)R=skyC(normalize(vec3(-V.x,abs(V.y)+.1,-V.z)));vec3 wc=vec3(.003,.006,.008)+uDay*vec3(.020,.050,.052)*(uSkyA+uSunC*.3)+R*(F*.85+.06);if(uDay>.5){vec3 h=normalize(V+uSunD);wc+=uSunC*pow(max(dot(normalize(vec3(g.x*1.1,1.,g.y*1.1)),h),0.),380.)*5.*shad(vec3(P.x,0.,P.z));}col=mix(col,wc,w);}
  if(uDay>.5&&w<.5)col=min(col*4.2,vec3(.75))*dayE(P,vec3(0,1,0),-9.);
  O=vec4(fog(col,P),1);}`];

// static props: kind 0 lit, 1 emissive, 2 tunnel tile, 3 pavement
SH.prop = [`layout(location=0) in vec3 a; layout(location=1) in vec3 n; layout(location=2) in vec4 c; layout(location=3) in vec2 sd; uniform mat4 uVP; out vec3 P,N; uniform float uTime; out vec4 C; out vec2 SD; void main(){P=a;if(c.a>6.5&&c.a<7.5){float t=uTime*1.1;P.y*=.22+.78*pow(.5+.5*sin(sd.x*1.3-t*2.2),2.)*(.55+.45*sin(t*.37+sd.x*.11));}N=n;C=c;SD=sd;gl_Position=uVP*vec4(P,1);}`,
G_COMMON + HEADS + `in vec3 P,N; in vec4 C; in vec2 SD; out vec4 O; uniform int uMode; uniform sampler2D uWreck; uniform float uCell;
void main(){vec3 V=normalize(uCam-P),n=normalize(N);if(dot(n,V)<0.)n=-n;vec3 alb=C.rgb;float k=C.a;bool leaf=k>7.5&&k<8.5;vec3 nw=n;vec3 nt=leaf?normalize(vec3(0,.55+.3*n.y,-sign(SD.y)*.6)):abs(n.y)>.7?vec3(0,sign(n.y),0):vec3(0,n.y,-sign(SD.y)*sqrt(max(1.-n.y*n.y,0.)));float ss=k<7.5&&k>3.5?-9.:SD.x;vec3 DE=dayE(P,nw,ss);vec3 E0=k>3.5&&k<7.5?vec3(0):street(SD.x,SD.y,P.y,nt)+heads(P,n);
  if(n.y>.8&&k<4.5)for(int i=0;i<min(uCarN,3);i++){vec2 q=P.xz-uCar[i].xy;if(abs(P.y-uCY[i])>.4||dot(q,q)>14.)continue;vec2 f=uCar[i].zw,e=abs(vec2(dot(q,vec2(f.y,-f.x)),dot(q,f)))-vec2(.82,2.05);float b=length(max(e,0.))+min(max(e.x,e.y),0.);float o=mix(.10,1.,smoothstep(-.32,.75,b));alb*=o;}
  bool wl=k<.5&&abs(SD.y)>WL-.2&&abs(SD.y)<WL+.55&&P.y<1.22;float cx=SD.x/uCell;
  if(k<.5&&abs(SD.y)>WL-.2&&abs(SD.y)<WL+.55&&P.y<1.22&&uCell>0.&&SD.x>=0.){vec2 w=texture(uWreck,vec2(SD.x/TL,.5)).rg;if((SD.y>0.?w.g:w.r)>.5)discard;}
  if(k>.5&&k<1.5||k>6.5&&k<7.5){O=vec4(fog(alb*(k>2.?(.35+.65*texture(uNoise,P.xy*.4).b)*(1.-.4*uDay):uDay>.5?mix(.10,1.,inT(SD.x)):1.),P),1);return;}
  if(k>4.2&&k<4.5){O=vec4(fog(alb*(uDay>.5?1.5:1.),P),1);return;}
  if(k>3.5&&k<4.5){float u=.42+.58*max(dot(n,normalize(vec3(.45,-.30,.62))),0.)+.25*max(dot(n,normalize(vec3(-.6,-.2,-.5))),0.);if(uDay>.5){O=vec4(fog(min(alb*.5,vec3(.82))*(.85+.3*texture(uNoise,P.xy*.05+P.z*.05).b)*DE,P),1);return;}O=vec4(fog(alb*u*(.75+.5*texture(uNoise,P.xy*.05+P.z*.05).b)*.75,P),1);return;}
  if(k>4.5&&k<5.5){vec3 q=n;float lo=atan(q.z,q.x),la=asin(clamp(q.y,-1.,1.));float t=uTime*.18;vec2 cl=vec2(lo*46.*max(cos(la),.15),la*46.);vec2 gr=abs(fract(cl)-.5);float px=length(fwidth(cl));float dots=mix(smoothstep(.46,.28,length(gr)),.55,smoothstep(.25,.9,px));
    float m=mod(uTime*.055,3.);float a1=texture(uNoise,vec2(lo*.10+t*.12,la*.16-t*.05)).b,a2=texture(uNoise,vec2(lo*.21-t*.08,la*.3+t*.1)+a1*.35).a;
    vec3 A=.5+.5*cos(6.283*(a1*1.6+a2+vec3(0.,.33,.62))+t*2.);vec3 B=mix(vec3(.02,.05,.25),vec3(.1,.75,1.2),smoothstep(.45,.75,a2))+vec3(1.,.9,.7)*smoothstep(.78,.86,a2);vec3 Cc=mix(vec3(1.3,.25,.03),vec3(1.4,.95,.2),a2)*smoothstep(.25,.7,a1+a2*.4);
    vec3 c=mix(mix(A,B,smoothstep(.8,1.,m)),Cc,smoothstep(1.8,2.,m));c=mix(c,A,smoothstep(2.8,3.,m));O=vec4(fog(c*c*dots*(1.9-.9*uDay)+uDay*.05*skyC(reflect(-V,n)),P),1);return;}
  if(k>5.5&&k<6.5){vec2 g=SD/vec2(3.3,3.5);vec2 id=floor(g),f=fract(g);vec2 a2=fwidth(g);float e=smoothstep(.12,.12+a2.x+.02,f.x)*smoothstep(.12,.12+a2.x+.02,1.-f.x)*smoothstep(.2,.2+a2.y+.02,f.y)*smoothstep(.1,.1+a2.y+.02,1.-f.y);float den=fract(dot(alb,vec3(31.7,17.3,9.1)));den=clamp(C.a-5.5,.05,.95);float h=h21(id+floor(alb.xy*90.));float on=step(h,den);vec3 lc=alb*(.35+1.1*h11(h*77.));float far=smoothstep(.35,1.2,max(a2.x,a2.y));
    vec3 c=mix(vec3(.010,.011,.014)+alb*.02,lc*on*1.5,e);c=mix(c,alb*(den*.85)*(.5+h),far);if(uDay>.5){vec3 R=reflect(-V,n);R.y=abs(R.y);vec3 E=DE;float Fr=.10+.9*pow(1.-max(dot(n,V),0.),4.);vec3 wl=min(alb*.34,vec3(.7))*(.85+.3*h21(id*.37))*E,gl=skyC(R)*mix(.16,.75,Fr)+alb*.03*E;c=mix(wl,gl,mix(e,.55,far))+lc*on*e*.05;}O=vec4(fog(c,P),1);return;}
  float s=SD.x,d=SD.y;vec2 tg=vec2(0,1);float gl=.0;vec4 nz=texture(uNoise,vec2(s,P.y+d)*.23);
  if(k>1.5&&k<2.5){vec2 t=vec2(s*1.25,P.y*2.5);vec2 f=abs(fract(t)-.5);vec2 w=fwidth(t)+.001;float g=1.-max(smoothstep(.47-w.x,.48+w.x,f.x),smoothstep(.45-w.y,.47+w.y,f.y))*exp(-length(uCam-P)*.02);
    alb=mix(vec3(.03),vec3(.235,.215,.175)*(.62+.38*h21(floor(t))),g);float ms=step(.70,texture(uNoise,floor(t)*.031).b*.6+h21(floor(t)+3.)*.4);alb=mix(alb,vec3(.085,.078,.068)*(.5+nz.a),ms);float wt=texture(uNoise,vec2(s*.23,P.y*.016)).b;if(P.y>2.&&P.y<2.35)alb=mix(alb,vec3(.26,.030,.018),.8*g);alb*=1.-.86*smoothstep(.44,.66,wt);alb=mix(alb,mix(vec3(.018,.017,.015),vec3(.020,.032,.012),smoothstep(.4,.7,nz.a)),smoothstep(1.9,.1,P.y+(nz.b-.5)*2.2)*.9);alb*=mix(1.,.30,smoothstep(3.4,5.6,P.y+nz.b*.8));gl=.22;}
  else if(k>7.5&&k<8.5){float q=texture(uNoise,P.xz*.35+P.y*.2).b;float lf=step(C.r*1.25,C.g),th=h11(floor(s*3.)+d);

#ifndef LITE
    if(lf>.5&&C.r<.0801){float lz=texture(uNoise,(P.xz+P.y*.7)*1.15).a*.5+texture(uNoise,(P.zy+P.x*.4)*1.9).b*.5;if(lz<.43)discard;alb*=.45+1.1*lz;n=normalize(n+(texture(uNoise,P.xy*2.3+P.z).rgb-.5)*1.3);}
#endif

    if(lf>.5){float z=texture(uNoise,P.xz*.9+P.y*.63).b*.6+texture(uNoise,P.zx*2.3+P.y*1.7).a*.4;bool palm=C.r>.0801;
      if(uSeason<.5){alb=th<.55&&!palm?mix(vec3(.40,.19,.25),vec3(.50,.32,.36),q)*(z>.42?1.:.55):alb*vec3(1.2,1.45,1.1);}
      else if(uSeason>1.5&&uSeason<2.5){if(!palm){if(z>.60)discard;alb=(th<.35?vec3(.34,.12,.018):th<.7?vec3(.38,.22,.028):vec3(.24,.05,.02))*(.65+.8*z);}else alb=mix(alb,vec3(.20,.15,.05),.4);}
      else if(uSeason>2.5){if(!palm){discard;}alb=mix(alb,vec3(.55,.60,.68),uSnow*smoothstep(.40,.6,z+.1)*.8);}}
    else if(uSnow>0.&&normalize(N).y>.15)alb=mix(alb,vec3(.55,.60,.68),uSnow*.85);vec3 E=E0*.8+vec3(.05,.047,.05)+DE*1.1+lf*uSunC*.14;O=vec4(fog(alb*(.35+1.1*q)*E,P),1);return;}
  else if(k>2.5){vec2 t=vec2(s*1.6,d*1.6);vec2 f=abs(fract(t)-.5);alb*=(.75+.35*h21(floor(t)))*(1.-.4*smoothstep(.45,.49,max(f.x,f.y))*exp(-length(uCam-P)*.05));gl=.25;}
  else alb*=.65+.6*nz.b;
  if(k>2.5&&k<3.5&&uSeason!=1.){vec4 lf=litter(P.xz,.42);alb=mix(alb,lf.rgb,lf.a);}
  if(wl){float q=smoothstep(.55,.02,P.y+(nz.b-.5)*.5);alb=mix(alb,vec3(.13,.088,.054),q*.65*uMud);}
  if(uSnow>0.&&k<7.&&normalize(N).y>.5&&inT(s)<.5)alb=mix(alb,vec3(.60,.64,.72)*(.75+.4*nz.b),uSnow*smoothstep(.22,.42,nz.b+.12*uSnow));
  if((wl||k>8.5)&&uCell>0.&&P.y<.95){float jx=abs(fract(cx+.5)-.5)*uCell;alb*=mix(.28,1.,smoothstep(.006,.020+fwidth(SD.x),jx));}
  if(k>8.5){float e=clamp(length(N)-1.,0.,1.);vec2 u=vec2(s,P.y);float a1=texture(uNoise,u*.31).b,a2=texture(uNoise,u*.83+a1*.12).a,a3=texture(uNoise,u*2.6).b;
    float ex=smoothstep(.56,.72,e+(a3-.5)*.12);vec3 fn=normalize(cross(dFdx(P),dFdy(P)));if(dot(fn,V)<0.)fn=-fn;vec4 st=texture(uNoise,u*11.),s2=texture(uNoise,u*27.);float stone=smoothstep(.52,.60,st.b);vec3 raw=mix(vec3(.50,.485,.45),mix(vec3(.30,.25,.21),vec3(.22,.23,.25),step(.5,st.a)),stone*.75)*(.45+.5*a3+.5*s2.b);alb=mix(alb,raw,ex);n=normalize(mix(n,fn,ex*.85)+(vec3(st.a,a2,st.b)-.5)*.55*ex);alb*=mix(1.,.45+.75*clamp(dot(n,vec3(0.,.55,0.))+.75,0.,1.),ex);}  // normal in track space: across component recovered from side
  vec3 E=E0+vec3(.045,.04,.045)+DE;
  vec3 col=alb*E;float F=.04+.5*pow(1.-max(dot(n,V),0.),5.);
  col+=E*gl*F*.25;O=vec4(fog(col,P),1);}`];

SH.bld = [`layout(location=0) in vec3 a; layout(location=1) in vec3 n; layout(location=2) in vec4 iA; layout(location=3) in vec4 iB; layout(location=4) in vec3 iC; uniform mat4 uVP; uniform vec3 uCam; out vec3 P,L,N; flat out vec4 A,B; flat out vec2 C; flat out float Y0; out vec3 E;
void main(){L=a*vec3(iB.x,iB.z,iB.y);L.y+=iC.z;float c=cos(iA.z),s=sin(iA.z);vec3 w=vec3(L.x*s+L.z*c,L.y,L.x*c-L.z*s);P=w+vec3(iA.x,0,iA.y);N=n;A=iA;B=iB;C=iC.xy;Y0=iC.z;vec3 e=uCam-vec3(iA.x,0,iA.y);E=vec3(e.x*s+e.z*c,e.y,e.x*c-e.z*s);gl_Position=uVP*vec4(P,1);}`,
G_COMMON + `in vec3 P,L,N; flat in vec4 A,B; flat in vec2 C; flat in float Y0; in vec3 E; out vec4 O; uniform float uWall,uNeon,uDusk;
vec3 pal(float h){return h<.45?vec3(1.,.72,.42):h<.72?vec3(1.,.86,.66):h<.9?vec3(.78,.90,1.):vec3(.55,.75,1.);}
vec3 shop(float h){return h<.3?vec3(1.,.80,.55):h<.5?vec3(.75,.9,1.):h<.65?vec3(1.,.35,.30):h<.78?vec3(.35,.9,.95):h<.9?vec3(1.,.62,.25):vec3(.95,.4,.8);}
void main(){
  float seed=B.w,s=A.w+L.x,d=C.y+L.z;vec3 dir=normalize(L-E),V=normalize(uCam-P);vec3 col;int sty=int(C.x+.5),gar=0;if(sty>19){gar=2;sty-=20;}else if(sty>9){gar=1;sty-=10;}bool pl=sty==8;if(pl)sty=0;float ca=cos(A.z),sa=sin(A.z);vec3 wn=vec3(N.x*sa+N.z*ca,N.y,N.x*ca-N.z*sa);
  bool xf=abs(N.x)>.5;float u=xf?L.z+B.y:L.x+B.x,W=(xf?B.y:B.x)*2.;vec3 rd=xf?vec3(dir.z,dir.y,abs(dir.x)):vec3(dir.x,dir.y,abs(dir.z));float face=xf?1.7*sign(N.x):sign(N.z),st=float(min(sty,3));
  float px=length(fwidth(vec2(u,L.y))),det=smoothstep(1.6,.5,px),top=Y0+B.z-L.y;
  // material of the plot: brick, limestone, render or concrete
  float m=h11(seed*7.1),br=h11(seed*3.3);vec3 trim=vec3(.46,.43,.37);vec3 wall=m<.42?mix(vec3(.29,.105,.068),vec3(.25,.155,.10),br):m<.68?vec3(.44,.405,.34)*(.75+.4*br):m<.84?mix(vec3(.42,.37,.29),vec3(.30,.31,.31),br):vec3(.29,.285,.275)*(.7+.5*br);bool brick=m<.42;
  if(uWall>.5){float q=h11(seed*12.7);brick=q<.22;wall=(q<.22?vec3(.36,.16,.095):q<.40?vec3(.30,.43,.39):q<.56?vec3(.52,.44,.22):q<.70?vec3(.50,.27,.22):q<.85?vec3(.44,.43,.40):vec3(.30,.38,.48))*(.65+.5*br);}
  if(pl){brick=false;m=.9;wall=br<.16?vec3(.46,.40,.27):br<.32?vec3(.23,.31,.33):br<.48?vec3(.42,.25,.19):br<.64?vec3(.30,.36,.25):br<.80?vec3(.50,.48,.42):vec3(.36,.27,.36);float cb=fract(L.y/.145);wall*=mix(1.,.80+.24*cb,smoothstep(.09,.02,px))*(1.-.45*smoothstep(.10,.02,cb)*smoothstep(.06,.015,px));}
  vec4 nz=texture(uNoise,vec2(u,L.y)*.07+seed);float stn=texture(uNoise,vec2(u*.33+seed*9.,L.y*.021)).b;float soot=.74+.40*nz.b-.30*smoothstep(.50,.80,stn);
  vec3 tn=xf?vec3(N.x,0,0):vec3(0,0,N.z);vec3 lit=street(s,d,L.y,tn)*.80+vec3(.016,.013,.016)*(1.+1.5*exp(-L.y*.06))+dayE(P,wn,s);
  if(abs(N.y)>.5){vec3 a=vec3(.20,.195,.185)*(.6+.8*texture(uNoise,P.xz*.21).b);if(sty==4)a=trim*.8;if(uSnow>0.)a=mix(a,vec3(.66,.69,.75),uSnow*.95);O=vec4(fog(a*(dayE(P,wn,s)+vec3(.05)*(1.-uDay)),P),1);return;}
  if(sty==4){vec3 a=mix(trim,wall*1.25,.35)*soot;O=vec4(fog(a*lit,P),1);return;}
  if(sty==5){vec3 a=mix(vec3(.30,.31,.32),wall*.8,step(.6,br))*(.75+.25*step(.5,fract(L.y*5.)))*soot;O=vec4(fog(a*lit,P),1);return;}
  if(sty==6){float b=abs(fract(u*7.)-.5);if(px<.05&&b<.34&&L.y-Y0>.07&&top>.07)discard;O=vec4(fog(vec3(.055)*lit,P),1);return;}
  // reflection of sky and the buildings opposite
  vec3 R=reflect(-V,normalize(wn+vec3(h11(floor(u/1.5)+seed*31.)-.5,(h11(floor(L.y/3.5)+seed*17.)-.5)*.6,h11(floor(u/1.5)*3.+seed*7.)-.5)*.030));float nv=max(dot(wn,V),0.);vec3 refl=vec3(.018,.016,.024)*3.+vec3(.05,.035,.022)*nz.a;
  if(uDay>.5){float az=atan(R.z,R.x)*7.+L.y*.004;float sk=(.06+.34*h11(floor(az)+seed*5.))*smoothstep(150.,20.,L.y);float bh=h21(vec2(floor(az),floor(R.y*38.)));vec3 bc=mix(vec3(.34,.31,.28),vec3(.16,.17,.19),step(.5,bh))*(uSkyA*.8+uSunC*.14);refl=mix(skyC(R),bc,smoothstep(.012,-.012,R.y-sk));}
  float Fr=.07+.93*pow(1.-nv,4.2);float gh=4.4,y=L.y-gh;

#ifndef LITE
  if(brick&&px<.10){vec2 b=vec2(u/.235,L.y/.078);b.x+=.5*mod(floor(b.y),2.);vec2 f=abs(fract(b)-.5);float k=smoothstep(.10,.02,px);float j=max(smoothstep(.455,.485,f.x),smoothstep(.40,.46,f.y));wall=mix(wall,mix(wall*(.72+.56*h21(floor(b))),vec3(.33,.31,.28),j*.75),k);}
  else if(!brick&&m<.68&&uWall<.5&&px<.16){vec2 b=vec2(u/1.15,L.y/.52);b.x+=.5*mod(floor(b.y),2.);vec2 f=abs(fract(b)-.5)*vec2(1.15,.52),w=vec2(.575,.26)-f;wall*=1.-.45*smoothstep(.014,.004,min(w.x,w.y))*smoothstep(.16,.04,px);wall*=.93+.14*h21(floor(b));}
#endif

  wall*=soot;
  if(gar>0&&!xf&&N.z*C.y<0.&&L.y<3.95&&abs(u-W*.5)<3.3){float a=abs(u-W*.5);if(a<2.9&&L.y<3.5){if(gar==1)discard;float r=fract(L.y*6.5);vec3 c=mix(vec3(.30,.31,.32),mix(vec3(.10,.20,.16),vec3(.30,.09,.06),step(.5,br)),step(.45,m))*(.72+.38*smoothstep(.0,.5,r)*smoothstep(1.,.6,r))*soot;if(L.y<.22)c=mix(vec3(.5,.38,.03),vec3(.02),step(.5,fract((u+L.y)*2.5)));O=vec4(fog(c*lit,P),1);return;}O=vec4(fog(trim*.62*soot*lit,P),1);return;}
  if(sty==7&&L.y>3.95){float fy=fract((L.y-3.95)/3.1)*3.1,bx=abs(fract(u/7.5)-.5)*7.5;if(fy<1.15||fy>2.95||bx>3.5||top<.9){O=vec4(fog(vec3(.36,.35,.32)*soot*(fy>1.08&&fy<1.15?.6:1.)*lit,P),1);return;}float z=1.7/max(rd.z,.05);vec2 q=vec2(u,fy)+rd.xy*z;float cx=fract(q.x/2.7)-.5,h=h21(vec2(floor(q.x/2.7),floor(L.y/3.1)+seed*40.));vec3 bg=vec3(.030,.029,.027)+vec3(.25,.22,.16)*step(2.55,fy)*step(.6,fract(u*.27));cx*=2.7;bool body=abs(cx)<.92&&q.y>.2&&q.y<.92,cab=abs(cx)<.66+.2*(1.4-q.y)&&q.y>=.92&&q.y<1.42;
    if(h<.72&&(body||cab)&&q.y<2.9){vec3 cc=h<.14?vec3(.5):h<.28?vec3(.05):h<.42?vec3(.32,.03,.03):h<.56?vec3(.05,.09,.25):vec3(.22);bg=cab?vec3(.015)+refl*.15:cc*(.35+.5*uSkyA+.10)*(q.y>.55&&q.y<.70&&abs(cx)>.55?1.9:1.);}O=vec4(fog(bg,P),1);return;}
  if(y<0.&&Y0<.1){ // shopfronts
    float sw=W/max(1.,floor(W/6.));float id=floor(u/sw);float h=h21(vec2(id+face*13.,seed*91.));vec2 f=vec2(fract(u/sw)*sw,L.y);
    float open=step(uDay>.5?.22:.36,h);vec3 sc=shop(h11(h*77.));
    float gx=step(.3,f.x)*step(f.x,sw-.3)*step(.55,f.y)*step(f.y,3.3);
    vec3 ro=vec3(f.x,f.y,0.);vec3 t=vec3((rd.x>0.?sw-f.x:f.x)/max(abs(rd.x),1e-3),(rd.y>0.?3.4-f.y:f.y)/max(abs(rd.y),1e-3),6./max(rd.z,1e-3));float tm=min(t.x,min(t.y,t.z));vec3 q=ro+rd*tm;
    vec3 in_=sc*(.35+.9*exp(-q.z*.22));if(tm==t.y&&rd.y>0.){float g=step(.7,fract(q.x*.5))*step(.5,fract(q.z*.5));in_=mix(sc*.4,vec3(5.),g);}else if(tm==t.y)in_*=.35;else{float shv=step(.5,fract(q.y*1.7))*.5+.5;float it=h21(floor(vec2(q.x*4.+q.z*4.,q.y*3.4))+id);in_*=shv*mix(vec3(.4),mix(vec3(.75),vec3(.6+it,1.1-.5*it,.5+.8*h11(it*9.)),.35),.8);}
    float ml=abs(fract(f.x/1.45)-.5),mull=1.-smoothstep(.465,.475,ml);mull*=1.-smoothstep(.03,.02,abs(f.y-2.65));
    vec3 shut=vec3(.10,.10,.11)*(.6+.4*step(.5,fract(L.y*7.)))*(1.+uDay);vec3 frame=mix(vec3(.02),vec3(.10,.08,.06),step(.5,h11(h*31.)))*(lit+.15);
    vec3 glass=in_*mix(1.5,.30,uDay*(1.-.8*uDusk))+refl*mix(.35,1.,Fr)*(uDay>.5?.55:1.);glass*=mix(1.,.55+.45*smoothstep(3.3,2.7,f.y),uDay);
    vec3 base=mix(trim*.8,wall,step(.4,br))*soot;col=mix(base*lit*(f.y<.55?.75:1.),open>.5?mix(frame,glass,mull):shut*lit,gx);
    float bd=step(3.45,f.y)*step(f.y,4.12)*step(.2,f.x)*step(f.x,sw-.2);vec3 sgn=sc*(.35+2.4*step(abs(f.y-3.8),.10)*step(sw*.2,f.x)*step(f.x,sw*.8));if(uDay>.5)sgn=mix(sc*.32,vec3(.75),step(abs(f.y-3.8),.10)*step(sw*.2,f.x)*step(f.x,sw*.8)*step(.25,fract(f.x*2.3)))*lit;col=mix(col,open>.5?sgn:wall*lit*.6,bd);
  } else {
    vec2 cell,mg;if(st<.5){cell=vec2(2.6,3.3);mg=vec2(.24,.22);}else if(st<1.5){cell=vec2(1.55,3.6);mg=vec2(.035,.075);}else if(st<2.5){cell=vec2(4.2,3.2);mg=vec2(.04,.27);}else{cell=vec2(3.2,3.1);mg=vec2(.17,.16);}
    cell.x=W/max(1.,floor(W/cell.x));float Yb=Y0<.1?0.:Y0-gh;y-=Yb;cell.y=(B.z-(Y0<.1?gh:0.)-1.1)/max(1.,floor((B.z-(Y0<.1?gh:0.)-1.1)/cell.y));
    vec2 g=vec2(u,y)/cell;vec2 id=floor(g),f=fract(g);float h=h21(id+seed*57.+face*31.);float occ=h11(seed*5.7)*.35+.13;
    float fl=h21(vec2(id.y,seed*33.+face));if(st>.5&&st<2.5)occ=fl<.34?.8:.10;float on=step(h,occ);
    vec2 a2=fwidth(g);vec2 e=smoothstep(mg-a2,mg+a2,f)*smoothstep(mg-a2,mg+a2,1.-f);float win=e.x*e.y*step(1.1,top);
    vec2 cs=cell;vec2 lp=f*cs;float dep=4.5;vec3 t=vec3((rd.x>0.?cs.x-lp.x:lp.x)/max(abs(rd.x),1e-3),(rd.y>0.?cs.y-lp.y:lp.y)/max(abs(rd.y),1e-3),dep/max(rd.z,1e-3));float tm=min(t.x,min(t.y,t.z));vec3 q=vec3(lp,0)+rd*tm;
    float h2=h11(h*131.+3.);vec3 lc=pal(h2)*(.45+1.4*h11(h*71.));vec3 in_=lc*.55*exp(-q.z*.10);if(tm==t.y)in_=rd.y>0.?lc*(.7+3.*exp(-dot(vec2(q.x-cs.x*.5,q.z-1.8),vec2(q.x-cs.x*.5,q.z-1.8))*2.5)):lc*.14;else if(tm==t.z)in_*=.45+.55*step(q.y,cs.y*.4+h2*1.2);
    float cur=step(.55,h11(h*17.));float cu=smoothstep(.10,.36,abs(f.x-.5));in_=mix(in_,lc*.34*(.8+.2*sin(f.x*70.)),cur*cu);in_=mix(lc*.42,in_,det);
    vec3 glass;if(uDay>.5){vec3 tint=st>.5&&st<1.5?mix(vec3(.55,.72,.80),mix(vec3(.60,.74,.66),vec3(.72,.62,.50),step(.66,br)),step(.33,br)):vec3(.82,.88,.90);float bl=step(.62,h11(h*23.)),bh=1.-mg.y-h11(h*41.)*.55;vec3 rm=vec3(.035,.037,.040)+mix(vec3(0),vec3(.34,.32,.28)*(uSkyA*.6+uSunC*.06),max(cur*cu,bl*step(bh,f.y))*det);glass=rm+(uDusk>.5?in_*on*.85:lc*on*.10)+refl*tint*max(Fr,st>.5&&st<1.5?.34:.13);glass*=.45+.55*smoothstep(1.-mg.y,1.-mg.y-.13,f.y)*smoothstep(mg.x-.01,mg.x+.05,f.x);}
    else glass=on*in_*1.05+Fr*refl+vec3(.004);
    vec3 wl=wall;if(st>.5&&st<1.5)wl=mix(vec3(.05,.055,.06),vec3(.20,.20,.21),step(.6,m))*soot;
    vec2 fw=vec2(.055,.06)/cell;vec2 ib=step(mg+fw,f)*step(mg+fw,1.-f);float inr=ib.x*ib.y;if(cell.x*(1.-2.*mg.x)>1.15)inr*=1.-smoothstep(fw.x*.55,fw.x*.45,abs(f.x-.5));if(st<.5||st>2.5)inr*=1.-smoothstep(fw.y*.6,fw.y*.5,abs(f.y-.56));vec3 fc=(h11(seed*47.)<.55?vec3(.50,.49,.46):vec3(.045,.045,.05))*lit;glass=mix(glass,mix(fc,glass,inr),smoothstep(.20,.05,px));
    float inx=step(mg.x-.03,f.x)*step(mg.x-.03,1.-f.x),nr=smoothstep(.22,.06,px);if(st<.5||st>2.5){float sill=step(mg.y-.045,f.y)*step(f.y,mg.y)*inx,sh=step(mg.y-.085,f.y)*step(f.y,mg.y-.045)*inx,lin=step(1.-mg.y,f.y)*step(f.y,1.-mg.y+.07)*inx*step(.45,h11(seed*61.));wl=mix(wl,trim*soot,max(sill,lin)*nr);wl*=1.-.5*sh*nr*step(1.1,top);}else wl*=1.-.35*step(.93,f.y);
    col=mix(wl*lit,glass,win);if(Y0>.1&&L.y-Y0<.35)col=trim*.8*lit;
    if(uDay<.5){if(h11(seed*19.)>mix(.80,.35,uNeon)&&Y0+B.z>mix(38.,16.,uNeon)&&top<.8)col=shop(h11(seed*23.))*1.8;if(h11(seed*29.)>mix(.90,.45,uNeon)&&B.z>mix(30.,12.,uNeon)){float ed=min(u,W-u);col+=shop(h11(seed*31.))*2.2*step(ed,.14);}}
  }
  O=vec4(fog(col,P),1);}`];

SH.sign = [`layout(location=0) in vec3 a; layout(location=1) in vec4 uv; layout(location=2) in float bs; uniform mat4 uVP; out vec3 P; out vec4 T; flat out float B; void main(){P=a;T=uv;B=bs;gl_Position=uVP*vec4(a,1);}`,
G_COMMON + `in vec3 P; in vec4 T; flat in float B; out vec4 O; uniform sampler2D uAtlas,uWreck; uniform float uCell; void main(){if(B!=0.){float s=abs(B);for(int i=-1;i<=1;i++){vec2 w=texture(uWreck,vec2((s+float(i)*1.3)/TL,.5)).rg;if((B>0.?w.g:w.r)>.5)discard;}}vec3 c=texture(uAtlas,T.xy).rgb;c=pow(c,vec3(2.2));float fl=1.;float k=h11(T.w);if(k>.9)fl=.7+.3*step(.3,h11(floor(uTime*9.)+k*99.));
  vec3 o=T.z<.5?c*(T.z*2.):c*T.z*fl;if(uDay>.5)o=c*(T.z*.22+uSkyA*.85+uSunC*.22*shad(P));O=vec4(fog(o,P),1);}`];

SH.sky = [`out vec2 q; void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);q=p;gl_Position=vec4(p,1.,1.);}`,
SKY_GL+`in vec2 q; out vec4 O; uniform mat4 uIVP; uniform sampler2D uNoise; uniform float uOver; uniform float uTime; uniform vec3 uSkyT;
void main(){vec4 a=uIVP*vec4(q,1,1),b=uIVP*vec4(q,-1,1);vec3 d=normalize(a.xyz/a.w-b.xyz/b.w);float y=max(d.y,0.);vec2 u=d.xz/(y+.12);
  float c=texture(uNoise,u*.035+uTime*.0004).b*.6+texture(uNoise,u*.11-uTime*.0003).b*.3+texture(uNoise,u*.37).b*.1;c=smoothstep(.36,.72,c);
  vec3 g=mix(vec3(.042,.028,.022),vec3(.0075,.008,.014),pow(y,.42));g+=c*mix(vec3(.030,.020,.016),vec3(.010,.010,.013),pow(y,.5));O=vec4(g*uSkyT,1);
  if(uDay>.5){vec3 k=skyC(d);float a1=texture(uNoise,u*.030+uTime*.0005).b*.58+texture(uNoise,u*.083-uTime*.0003).b*.27+texture(uNoise,u*.27).b*.10+(texture(uNoise,u*.81+uTime*.0008).a-.5)*.09+(texture(uNoise,u*2.3).b-.5)*.035+.025,a2=texture(uNoise,u*.030+uTime*.0005+uSunD.xz*.012).b*.58+texture(uNoise,u*.083-uTime*.0003+uSunD.xz*.02).b*.27+.075;float cv=smoothstep(.56-.30*uOver,.80-.22*uOver,a1)*smoothstep(.0,.10,y);float lit=clamp(.62+(a1-a2)*3.2,0.,1.);float gs=max(dot(d,uSunD),0.);
    vec3 cc=mix(uZen*.75+uHor*.35,uHor*1.05+uSunC*.22,lit)+uSunC*.35*pow(gs,9.);cc=mix(cc,uSkyA*1.15,uOver);k=mix(k,cc,cv*.88);k+=uSunC*(1.-cv)*(1.-uOver)*(smoothstep(.99955,.99975,gs)*26.+.7*pow(gs,420.));k=mix(uHor*.94,k,smoothstep(-.02,.10,d.y));O=vec4(k,1);}}`];

SH.glow = [`layout(location=0) in vec2 a; layout(location=1) in vec4 p; layout(location=2) in vec4 c; uniform mat4 uVP; uniform vec3 uR,uU; out vec2 q; out vec4 C; out vec3 W; void main(){q=a;C=c;W=p.xyz+(uR*a.x+uU*a.y)*p.w;gl_Position=uVP*vec4(W,1);}`,
`in vec2 q; in vec4 C; in vec3 W; out vec4 O; uniform vec3 uCam; void main(){float r=length(q);if(r>1.)discard;float g=C.a>.5?pow(1.-r,2.)*.5:exp(-r*r*7.)*.35+exp(-r*r*70.)*1.2;g*=1.-r;O=vec4(C.rgb*g*smoothstep(.5,3.,distance(W,uCam)),0);}`];

SH.puff = [`layout(location=0) in vec2 a; layout(location=1) in vec4 p; layout(location=2) in vec4 c; uniform mat4 uVP; uniform vec3 uR,uU; out vec2 q; out vec4 C; flat out float id; void main(){q=a;C=c;id=float(gl_InstanceID);gl_Position=uVP*vec4(p.xyz+(uR*a.x+uU*a.y)*p.w,1);}`,
`in vec2 q; in vec4 C; flat in float id; out vec4 O; uniform sampler2D uNoise; uniform float uPuff; void main(){float r=dot(q,q);if(r>1.)discard;float n=texture(uNoise,q*.16+id*.137).b;float a=(1.-r)*(1.-r)*smoothstep(.25,.75,n)*C.a;O=vec4(C.rgb*uPuff*a,a);}`];

SH.car = [`layout(location=0) in vec3 a; layout(location=1) in vec3 n; layout(location=2) in float m; layout(location=3) in vec4 dl; layout(location=4) in vec3 dn; uniform mat4 uVP,uM; uniform float uScale,uInside; uniform vec2 uGZ; uniform vec4 uAx,uShape,uPop; out vec3 P,N,L,LN; out vec4 DM; flat out int K; void main(){vec3 a_=a;float mb=0.;int k_=int(m+.5);if(k_>=40)k_-=40;
  if(uGZ.x<=0.&&(uPop.x>0.||uPop.y!=0.||uPop.z!=0.)&&uScale==1.){float q=abs(a.x),zN=uShape.x,rf=uAx.z+.053,rr=uAx.w+.053;
    if(uPop.x>0.&&(k_==0||k_==1||k_==12)&&a.z>.79&&a.y>.42){float fb=q<.46?mix(zN-.33,zN-.40,q/.46):mix(zN-.40,zN-.62,(q-.46)/.14),sx=mix(.66,.60,clamp((a.z-.78)/(zN-1.40),0.,1.));if(q<sx&&a.z<fb){float z=a.z-.78;a_.y+=z*sin(uPop.x)+.012*step(.0001,uPop.x);a_.z-=z*(1.-cos(uPop.x));mb=1.;}}
    if(uPop.y!=0.&&(k_==0||k_==2||k_==14||k_==29)&&a.z>uAx.x+rf*.90&&a.y<.475){float w=clamp(.5+.5*sign(uPop.y)*a.x/.85,0.,1.);a_.y-=abs(uPop.y)*(.02+.13*w*w);a_.z+=abs(uPop.y)*.07*w;a_.x+=sign(uPop.y)*.02*w;mb=1.;}
    if(uPop.z!=0.&&(k_==0||k_==2||k_==14||k_==29||k_==3)&&a.z<uAx.y-rr*.90&&a.y<.485){float w=clamp(.5+.5*sign(uPop.z)*a.x/.85,0.,1.);a_.y-=abs(uPop.z)*(.02+.13*w*w);a_.z-=abs(uPop.z)*.07*w;mb=1.;}}
  if(uGZ.x>0.){if(a.z>.6)a_.z=.6+(a.z-.6)*uGZ.x;else if(a.z<-.6)a_.z=-.6+(a.z+.6)*uGZ.y;}vec4 w=uM*vec4((a_+dl.xyz)*uScale,1);P=w.xyz;N=mat3(uM)*(n+dn);DM=vec4(dl.w,length(dl.xyz),mb,0);L=a;LN=n;K=int(m+.5);gl_Position=uVP*w;if(K>=40){K-=40;if(uInside>.5)gl_Position=vec4(2.,2.,2.,1.);}}`,
G_COMMON + `in vec3 P,N,L,LN; flat in int K; out vec4 O; uniform samplerCube uEnv; uniform sampler2D uAtlas; uniform vec3 uPaint; uniform vec4 uFin; uniform vec4 uLP[6]; uniform vec3 uLC[6]; uniform float uBrake,uHeadOn,uRev; uniform vec4 uAx; uniform vec3 uDoor; uniform vec4 uGlassA; uniform vec4 uGlassB; uniform vec4 uShape; uniform int uMode; uniform float uRimC; uniform vec3 uCal;
uniform vec4 uCar[8]; uniform float uHL[8]; uniform int uCarN,uSelf; uniform vec4 uLamp,uCrack; in vec4 DM; uniform float uInside; uniform sampler2D uScr,uMir,uLiv; uniform float uLivOn,uCoat,uCop,uTy; uniform vec3 uTyC; uniform vec4 uRoof,uRimK; uniform vec3 uInt,uAcc,uAmb,uEyeP,uShat; uniform float uFill; uniform vec2 uDirt; uniform int uGone,uOnly; uniform vec4 uPop,uRub[2]; uniform vec3 uSg; uniform vec2 uSoot;
int pnl(vec3 p,int k){float a=abs(p.x),zN=uShape.x,zT=uShape.y,rf=uAx.z+.053,rr=uAx.w+.053;
  if(k==0){float fb=a<.46?mix(zN-.33,zN-.40,a/.46):mix(zN-.40,zN-.62,(a-.46)/.14),sx=mix(.66,.60,clamp((p.z-.78)/(zN-1.40),0.,1.)),cl=mix(.50,.46,clamp((p.z-uAx.x-rf*.93)/max(zN-.30-uAx.x-rf*.93,.05),0.,1.));
    if(p.z>.78&&p.y>.42&&a<sx&&p.z<fb)return 0;
    if(uFin.w>.5&&p.z<uGlassB.x-.02&&p.y>.6&&a<.62&&p.z>mix(zT+.22,zT+.30,min(a/.6,1.)))return 1;
    if(p.z>uAx.x+rf*.90&&p.y<cl)return 2;
    if(p.z<uAx.y-rr*.90&&p.y<.485)return 3;
    if(p.z>uDoor.x+.05-(p.y-.6)*.25&&p.z<zN-.44&&a>.5&&(p.z>.78||a>.67)&&(p.y>cl||p.z<uAx.x))return p.x>0.?4:5;
    if(a>.70&&p.y>.25&&p.y<1.0&&p.z<uDoor.x+.05-(p.y-.6)*.25&&p.z>uDoor.y+(p.y-.38)*(uDoor.z-uDoor.y)/.8+.01)return p.x>0.?6:7;return -1;}
  if(k==1)return uFin.w>.5&&p.z<uGlassB.x-.02?1:-1;
  if(k>1&&uFin.w>.5&&(k<5||k==12)&&p.y>.84&&p.y<1.16&&a<.62&&p.z<uGlassB.x-.02&&p.z>uGlassB.y-.02)return 1;
  if((k==2||k==4||k==12||k==29)&&a>.70&&p.y>.25&&p.y<.86&&p.z<uDoor.x+.02&&p.z>uDoor.y)return p.x>0.?6:7;
  if(k>1&&k<5&&a>.6&&p.y>.25&&p.y<.84&&p.z>uAx.x-rf-.22&&p.z<uAx.x+rf+.12)return p.x>0.?4:5;
  if(k==12)return a>.6&&p.y<.84&&p.z>uAx.x-rf-.12&&p.z<uAx.x+rf+.12?(p.x>0.?4:5):-1;
  if(k==29){if(p.z>1.45)return p.y<.50?2:p.x>0.?4:5;return p.z<zT+.55&&p.y<.52?3:-1;}
  if(k==2||k==14)return p.z>zN-.14&&p.y<.5&&a<.95?2:-1;
  return -1;}
vec2 livUV(vec3 p,vec3 n){vec3 a=abs(n);vec2 q;if(a.y>a.x&&a.y>a.z*.9)q=vec2(1024.+(p.x+1.2)/2.4*512.,(p.z+2.4)/4.8*1024.);else{float v=(1.45-p.y)/1.35*256.;if(a.x>a.z*.9)q=p.x>0.?vec2((2.4-p.z)/4.8*1024.,v):vec2((p.z+2.4)/4.8*1024.,256.+v);else q=p.z>0.?vec2((p.x+1.2)/2.4*512.,512.+v):vec2(512.+(1.2-p.x)/2.4*512.,512.+v);}return q/vec2(1536.,1024.);}
vec2 intUV(vec3 p,vec3 n){vec2 q;if(abs(p.x)>.70&&abs(n.x)>.5){float u=(p.z-uEyeP.z+1.)/1.75;q=vec2(640.+(p.x>0.?u:1.-u)*384.,768.+clamp((uEyeP.y-.18-p.y)/.62,0.,1.)*255.);}else q=vec2((.8-p.x)/1.6*640.,768.+clamp((.96-(p.z-uEyeP.z)-(p.y-uEyeP.y))/1.16,0.01,1.)*255.);return q/vec2(1536.,1024.);}
float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,e=b-a;return length(q-e*clamp(dot(q,e)/dot(e,e),0.,1.));}
float cv(float d){float w=fwidth(d)*.75+1e-5;return smoothstep(w,-w,d);} // filled coverage of signed distance
float quadd(vec2 p,vec2 a,vec2 b,vec2 c,vec2 d){vec2 v[4]=vec2[4](a,b,c,d);float o=dot(p-a,p-a),s=1.;for(int i=0,j=3;i<4;j=i,i++){vec2 e=v[j]-v[i],w=p-v[i];vec2 q=w-e*clamp(dot(w,e)/dot(e,e),0.,1.);o=min(o,dot(q,q));bvec3 k=bvec3(p.y>=v[i].y,p.y<v[j].y,e.x*w.y>e.y*w.x);if(all(k)||all(not(k)))s=-s;}return s*sqrt(o);}
float hex(vec2 p){p*=vec2(1.,1.1547);vec2 a=mod(p,vec2(1.,1.7320508))-vec2(.5,.8660254),b=mod(p+vec2(.5,.8660254),vec2(1.,1.7320508))-vec2(.5,.8660254);vec2 g=dot(a,a)<dot(b,b)?a:b;g=abs(g);return .5-max(g.x,dot(g,vec2(.5,.8660254)));}
float D_GGX(float nh,float a){float a2=a*a;float d=nh*nh*(a2-1.)+1.;return a2/(3.14159*d*d);}
void main(){
  vec3 V=normalize(uCam-P),n=normalize(N);float dist=distance(uCam,P);if(dot(n,V)<0.&&K!=0&&K!=1)n=-n;
  vec3 alb=vec3(.02),F0=vec3(.04),emi=vec3(0);float rough=.5,coat=0.,ao=1.,flake=0.;float ax=abs(L.x);vec3 ln=normalize(LN);
  if(K<30&&DM.z>.01&&DM.z<.99)discard;if(uOnly>=0){if(pnl(L,K)!=uOnly)discard;}else if(uGone!=0&&(K<15||K==29)){int q=pnl(L,K);if(q>=0&&(uGone>>q&1)==1)discard;}
  if(K==16){vec3 t=pow(texture(uScr,LN.xy).rgb,vec3(2.2));float g=.04*pow(1.-abs(dot(normalize(cross(dFdx(P),dFdy(P))),V)),3.);O=vec4(t*.62+vec3(.002,.0025,.004)+g,0.);return;}
  if(K==17&&uInside>.5){vec3 t=texture(uMir,vec2(LN.x,1.-LN.y)).rgb;O=vec4(min(t,vec3(5.))*.72*vec3(.94,.97,1.)+.003,0.);return;}
  if(K==18){O=vec4(uAmb,0.);return;}
  bool paint=K==12;vec4 lv=vec4(0);if(uLivOn>.5&&uInside<1.5){if(K==15)lv=texture(uLiv,intUV(L,ln));else if(K==0||K==1||K==12)lv=textureLod(uLiv,livUV(L,ln),max(0.,log2(.25*dist)));}
  if(uInside>.5&&K==0&&ln.y>.25&&L.z<1.02&&L.z>-1.75&&ax<.80)discard;
  if(K==0){
    vec2 zy=vec2(L.z,L.y);float rf=distance(zy,vec2(uAx.x,uAx.z)),rr=distance(zy,vec2(uAx.y,uAx.w));
    float raf=uAx.z+.053,rar=uAx.w+.053;if(ax>(uCop>4.5?.72:.5)&&(rf<raf||rr<rar)&&uMode<9)discard;
    paint=true;float bl=0.,gap=1e3;float side=smoothstep(.35,.6,abs(ln.x));
    float zN=uShape.x,zT=uShape.y,hy=uShape.z,ty=uShape.w;
    // panel gaps
    bool cop=abs(uCop-1.)<.5,vin=uCop>1.1&&uCop<1.4;float bend=max(L.z-(uAx.x+raf),uAx.y-rar-L.z);
    if(cop&&!vin){if(ax>.75){float q=min(abs(L.z-uDoor.x),abs(L.z+.13));q=L.y>.30?q:9.;q=min(q,seg(zy,vec2(uDoor.y,1.2),vec2(uDoor.y,.74)));q=min(q,seg(zy,vec2(uDoor.y,.74),vec2(uDoor.y+.10,.50)));q=min(q,seg(zy,vec2(uDoor.y+.10,.50),vec2(uDoor.y+.14,.30)));q=min(q,seg(zy,vec2(uDoor.y+.14,.30),vec2(uDoor.x,.30)));gap=q;}
      if(bend>0.)gap=min(gap,abs(L.y-.535));if(ln.y>.4){vec2 xz=vec2(ax,L.z);gap=min(gap,seg(xz,vec2(.80,1.02),vec2(.78,zN-.20)));gap=min(gap,seg(xz,vec2(.78,zN-.20),vec2(0.,zN-.16)));gap=min(gap,seg(xz,vec2(.78,-1.84),vec2(.76,zT+.10)));}}
    else{if(ax>.75){float y0=.235,y1=1.2;gap=min(gap,seg(zy,vec2(uDoor.x,.30),vec2(uDoor.x+.05,.60)));gap=min(gap,seg(zy,vec2(uDoor.x+.05,.60),vec2(uDoor.x-.10,y1)));
      gap=min(gap,seg(zy,vec2(uDoor.x,.30),vec2(uDoor.x-.07,y0)));gap=min(gap,seg(zy,vec2(uDoor.x-.07,y0),vec2(uDoor.y+.10,y0)));gap=min(gap,seg(zy,vec2(uDoor.y+.10,y0),vec2(uDoor.y,.38)));gap=min(gap,seg(zy,vec2(uDoor.y,.38),vec2(uDoor.z,y1)));
      gap=min(gap,seg(zy,vec2(uAx.x+raf*.93,.50),vec2(zN-.30,.46)));gap=min(gap,seg(zy,vec2(uAx.y-rar*.93,.50),vec2(zT+.20,.47)));}
    if(ln.y>.4){vec2 xz=vec2(ax,L.z);gap=min(gap,seg(xz,vec2(.66,.78),vec2(.60,zN-.62)));gap=min(gap,seg(xz,vec2(.60,zN-.62),vec2(.46,zN-.40)));gap=min(gap,seg(xz,vec2(.46,zN-.40),vec2(0.,zN-.33)));
      gap=min(gap,seg(xz,vec2(.64,-1.1),vec2(.60,zT+.30)));gap=min(gap,seg(xz,vec2(.60,zT+.30),vec2(0.,zT+.22)));}}
    if(uCop>2.5&&uCop<3.5&&ln.y>.3&&L.z>1.5){vec2 q=abs(vec2(ax-.625,L.z-1.885))-vec2(.160,.148);gap=min(gap,abs(max(q.x,q.y)));}
    if(ax>.7&&abs(ln.x)>.5&&!cop){float k=uCop<.5?.50+.10*smoothstep(.9,-.6,L.z):uCop<2.5?.60+.04*smoothstep(1.,-1.2,L.z):uCop<3.5?.535:.47+.17*smoothstep(1.,-.9,L.z),d=(L.y-k)/.030;k=exp(-d*d)*smoothstep(uAx.y-.1,uAx.y+.5,L.z)*smoothstep(uAx.x+.1,uAx.x-.5,L.z);n=normalize(n+vec3(0.,(d>0.?.42:-.34)*k,0.));ao*=1.-.22*k*step(d,0.);} // body crease
    float gl=cv(gap-.0028);float gs=smoothstep(.014,.0,gap);
    // black openings
    float o=1e3;vec2 fx=vec2(ax,L.y);
    if(vin){if(L.z>1.5&&ln.z>.05){vec2 q=abs(fx-vec2(0.,.425))/vec2(.445,.066);o=(pow(pow(q.x,2.5)+pow(q.y,2.5),.4)-1.)*.066;vec2 r=abs(fx-vec2(0.,.235))-vec2(.40,.030);o=min(o,length(max(r,0.))+min(max(r.x,r.y),0.)-.012);}
      if(ax>.7)for(int i=0;i<4;i++){float f=float(i);o=min(o,seg(zy,vec2(uDoor.y-.135-f*.062,.43),vec2(uDoor.y-.165-f*.062,.60))-.017);}
      if(ax>.7)for(int i=0;i<3;i++){float f=float(i);o=min(o,seg(zy,vec2(uAx.x-raf-.065-f*.052,.44),vec2(uAx.x-raf-.085-f*.052,.58))-.013);}
      if(L.z<zT+.35&&ln.z<-.15){vec2 q=abs(fx-vec2(0.,ty))-vec2(.76,.092);o=min(o,length(max(q,0.))+min(max(q.x,q.y),0.)-.0);q=abs(fx-vec2(0.,.30))-vec2(.62,.10);o=min(o,length(max(q,0.))+min(max(q.x,q.y),0.)-.02);}}
    else if(cop){if(L.z>1.5&&ln.z>.2){vec2 q=abs(fx-vec2(0.,hy-.005))-vec2(.455,.062);o=max(q.x,q.y);q=abs(fx-vec2(0.,.375))-vec2(.62,.050);o=min(o,max(q.x,q.y));}}else{
    if(L.z>1.5&&ln.z>.05){o=min(o,quadd(fx,vec2(-.1,.185),vec2(.40,.185),vec2(.33,.335),vec2(-.1,.335)));o=min(o,quadd(fx,vec2(.50,.175),vec2(.86,.20),vec2(.84,.41),vec2(.60,.345)));}
    if(uFin.w>.5&&ax>.7)o=min(o,quadd(zy,vec2(uDoor.y-.06,.36),vec2(uDoor.y-.20,.40),vec2(uDoor.y-.30,.70),vec2(uDoor.y-.10,.64)));
    else if(ax>.7)o=min(o,quadd(zy,vec2(uAx.x-raf-.04,.40),vec2(uAx.x-raf-.13,.40),vec2(uAx.x-raf-.17,.66),vec2(uAx.x-raf-.02,.64)));
    if(L.z<zT+.35&&ln.z<-.15){o=min(o,quadd(fx,vec2(-.1,.47),vec2(.74,.50),vec2(.84,ty-.02),vec2(-.1,ty-.02)));o=min(o,quadd(fx,vec2(-.1,.15),vec2(.80,.15),vec2(.70,.40),vec2(-.1,.40)));}}
    float op=cv(o);vec2 hp=abs(ln.x)>.6?zy:vec2(L.x,L.y);float hx=hex(hp*46.);float mesh_=mix(smoothstep(.04,.10,hx),.55,smoothstep(1.5,7.,dist));if(vin)mesh_=mix(max(smoothstep(.36,.44,abs(fract(L.y*38.)-.5)),smoothstep(.36,.44,abs(fract((abs(ln.x)>.6?L.z:L.x)*38.)-.5))),.35,smoothstep(3.,10.,dist));else if(cop)mesh_=mix(smoothstep(.25,.40,abs(fract(L.y*42.)-.5)),.5,smoothstep(4.,12.,dist));float chr=0.;if(cop&&!vin&&L.z>1.5&&ln.z>.2)chr=cv(abs(o+.005)-.006)*step(.5,L.y);
    // lower body in carbon
    float low=cv(L.y-(.20+.0*L.z))*step(.35,ax);
    // headlamps
    float lamp=0.,ref=0.,amb=0.;if(vin){if(L.z>1.3&&ln.z>-.2){vec2 a=fx-vec2(.665,hy);float wk=L.x>0.?uLamp.x:uLamp.y;lamp=cv((length(a/vec2(.112,.104))-1.)*.10);float c=length(a+vec2(0.,.006)),rg=cv(abs(c-.076)-.0065),bl=cv(c-.070),fl=.55+.45*smoothstep(.2,.4,abs(fract(a.x*60.)-.5));ref=lamp*max(rg,bl*fl);emi+=lamp*wk*uHeadOn*bl*(exp(-c*c*1500.)*vec3(13.,11.6,8.8)+fl*vec3(1.1,.98,.72));emi+=lamp*(1.-wk)*step(.72,h21(floor(a*90.)))*vec3(.05);
        vec2 b=fx-vec2(.60,.405);float tu=cv(length(b)-.034);lamp=max(lamp,tu);emi+=tu*vec3(.60,.20,.015)*(.35+.7*uHeadOn)*wk;}}
    else if(cop&&L.z>zN-.30&&(ln.z>.1||ax>.80)){vec2 a=vec2(ax,L.y)-vec2(0.,hy-.005);lamp=cv(max(abs(a.x-.735)-.260,abs(a.y)-.062));amb=step(.868,ax)*lamp;float wk=L.x>0.?uLamp.x:uLamp.y,e=0.;vec2 r=vec2(abs(abs(a.x-.665)-.088),a.y);float c=length(r);ref=lamp*(1.-amb);ref*=.55+.45*step(.10,fract(ax*46.))*step(c,.060)+.3*step(.060,c);e=exp(-c*c*2600.)*(1.-amb)*lamp;emi+=wk*uHeadOn*(e*vec3(13.,12.4,10.6)+lamp*(1.-amb)*vec3(.55,.52,.45));emi+=amb*vec3(.50,.17,.015)*(.4+uHeadOn*.8)*wk;ref*=step(abs(abs(a.x-.665)-.0),.172);}
    else if(L.z>1.3&&ln.z>-.2&&!cop){vec2 a=vec2(ax,L.y);float u=ax-.715,v=L.y-hy-.022-u*.19;
      if(uCop<.5){float lo=hy-.055+(ax-.55)*.16,hi=hy+.02+(ax-.55)*.22;float h=quadd(a,vec2(.50,hy-.045),vec2(.93,hy+.015),vec2(.90,hy+.105),vec2(.56,hy+.012));lamp=cv(h);
      float rim=cv(abs(h+.006)-.0025)*lamp;float drl=cv(abs(a.y-(hy-.033+(ax-.5)*.14))-.0065)*step(.53,ax)*step(ax,.90);
      vec2 g=vec2((ax-.63)/.085,(a.y-(hy+.018+(ax-.63)*.17))/.026);float c=abs(fract(g.x)-.5)*.085,pr=0.;if(g.x>0.&&g.x<3.)pr=cv(length(vec2(c,g.y*.026))-.021);
      vec2 pc=vec2((fract(g.x)-.5)*.085,g.y*.026);float core=exp(-dot(pc,pc)*9000.);
      emi+=lamp*(drl*vec3(7.5,8.6,10.)*(.5+uHeadOn)+pr*(core*vec3(13.,14.5,17.)*uHeadOn+vec3(.25,.28,.33)*uHeadOn)+rim*.05);}
      else if(uCop<2.5){float d=(length(vec2(u/.168,v/.066))-1.)*.066;lamp=cv(d);float c=length(vec2(abs(u)-.068,v)),pr=cv(c-.036);emi+=lamp*(cv(abs(d+.009)-.0045)*vec3(8.5,7.8,6.4)*(.45+uHeadOn)+pr*(exp(-c*c*2600.)*vec3(13.,11.8,9.4)*uHeadOn+vec3(.34,.31,.26)*(.3+uHeadOn)));}
      else if(uCop<3.5){float b=abs(L.y-.437);if(ln.z>.15){lamp=cv(b-.026)*step(ax,.90);float am=cv(max(abs(ax-.655)-.115,b-.020));emi+=am*vec3(.95,.30,.015)*(.55+.45*step(.25,fract(ax*62.)))*(.55+.6*uHeadOn);}}
      else if(uCop<4.5){lamp=cv(max(abs(u)-.185,abs(v)-.040));vec2 q=vec2(abs(fract((u+.17)/.085)-.5)*.085,abs(v+.010));float px=cv(max(q.x,q.y)-.0185)*step(abs(u),.17),c=dot(q,q);emi+=lamp*(px*(vec3(.30,.36,.46)*(.4+uHeadOn)+uHeadOn*exp(-c*5200.)*vec3(9.5,12.5,17.))+cv(abs(v-.027)-.0045)*step(abs(u),.178)*vec3(4.6,6.8,10.)*(.5+uHeadOn));}
      else{float b=v+u*.04,ln_=max(abs(b-.018)-.0065,abs(u)-.185),st_=max(abs(u-.170+.35*(b-.018))-.0085,abs(b+.045)-.066);lamp=cv(min(max(abs(b-.003)-.034,abs(u)-.195),st_-.012));vec2 q=vec2(abs(u+.045)-.062,b+.010);float c=length(q*vec2(.62,1.));emi+=lamp*(cv(min(ln_,st_))*vec3(6.2,7.6,9.4)*(.5+uHeadOn)+cv(c-.0125)*(vec3(.25,.29,.36)+uHeadOn*exp(-c*c*9000.)*vec3(12.,14.,17.)));} // hooked blade with two slim projectors
      float wk=L.x>0.?uLamp.x:uLamp.y;emi*=wk;if(wk<.5&&lamp>.5){float s=h21(floor(vec2(L.x,L.y)*70.+floor(L.z*40.)));emi+=vec3(.05,.055,.06)*step(.72,s);}}
    // tail lamps
    float tl=0.;if(vin){if(L.z<zT+.45&&ln.z<-.05){float tw=L.x>0.?uLamp.z:uLamp.w,c=1.,d=1.;c=length(fx-vec2(.655,ty));d=length(fx-vec2(.47,ty));float m1=cv(c-.068),m2=cv(d-.068),r1=.6+.4*step(.3,fract(c*70.)),r2=.6+.4*step(.3,fract(d*70.));tl=max(m1,m2);emi+=tw*(m1*r1*vec3(1.5,.030,.015)*(exp(-c*c*420.)*(.5+4.2*uBrake)+.22+.7*uBrake)+m2*r2*vec3(1.3,.026,.013)*(exp(-d*d*420.)*(.35+4.2*uBrake)+.16+.7*uBrake));emi+=uRev*cv(d-.026)*vec3(3.6,3.5,3.2);}}
    else if(cop&&L.z<zT+.40&&(ln.z<-.15||ax>.84)){vec2 a=vec2(ax-.745,L.y-ty);tl=cv(max(abs(a.x)-.205,abs(a.y)-.072));float wr=step(ax,.625)*tl,tw=L.x>0.?uLamp.z:uLamp.w,rb=.72+.28*step(.16,fract(L.y*62.))*step(.12,fract(ax*40.));float cr=exp(-pow(length(a-vec2(.03,.0))/.085,2.));emi+=tw*(1.-wr/max(tl,.01))*tl*rb*vec3(.85,.018,.010)*(.16+(.35+cr*1.1)*(.35+5.5*uBrake));emi+=wr*(vec3(.10,.10,.095)+uRev*vec3(4.));}
    else if(L.z<zT+.55&&ln.z<-.05&&uCop>1.5){float y=L.y-ty+.004,tw=L.x>0.?uLamp.z:uLamp.w,on=0.,dim=0.,rv=0.;
      if(uCop<2.5){float c=length(vec2(abs(ax-.685)-.086,y));tl=cv(c-.067);on=cv(abs(c-.049)-.0085);dim=cv(c-.034)*step(.695,ax);rv=cv(c-.030)*step(ax,.685);} // two rings a side
      else if(uCop<3.5){tl=cv(max(abs(ax-.765)-.135,abs(y)-.078));on=cv(max(abs(ax-.868)-.016,abs(y)-.066));float f=abs(fract(y/.046+.5)-.5)*.046;dim=cv(max(abs(ax-.765)-.070,max(f-.0085,abs(y)-.060)));on=max(on,dim*.55);rv=cv(max(abs(ax-.660)-.016,abs(y)-.060));} // upright bar with three fingers
      else if(uCop<4.5){float x=ax-abs(y)*.9,f=fract(x*10.5);tl=cv(abs(y)-.042)*step(ax,.90);on=step(.18,f)*step(f,.62)*cv(abs(y)-.032)*step(.12,x)*step(ax,.885)*(.25+.95*smoothstep(.1,.85,ax));rv=cv(max(abs(ax-.075),abs(y))-.020);} // a row of arrows, brighter outwards
      else{float a=max(abs(y)-.0075,max(.16-ax,ax-.905)),b=max(abs(ax-.890+y*.10)-.0095,abs(y+.085)-.090),c=max(abs(y+.030)-.0035,max(.30-ax,ax-.86));tl=cv(min(min(a,b),c)-.011);on=cv(min(a,b));dim=cv(c);rv=cv(max(abs(ax-.10),abs(y))-.018);}
      emi+=tw*tl*(on*vec3(5.2,.10,.045)*(.5+1.9*uBrake)+dim*vec3(.8,.015,.008)*(.3+6.*uBrake)+vec3(.030,.001,.001))+tl*rv*(vec3(.07)+uRev*vec3(3.5));}
    else if(L.z<zT+.55&&ln.z<-.05&&!cop){float y=L.y-ty-.02;float wv=.0;tl=cv(abs(y)-.021)*step(ax,.90);float strip=cv(abs(y)-.0075)*step(ax,.885);float seg_=.75+.25*step(.12,fract(ax*38.));
      float tw=L.x>0.?uLamp.z:uLamp.w;tw*=1.-.0*ax;if(uLamp.z+uLamp.w<1.9&&ax<.25)tw*=step(.35,h11(floor(uTime*14.)));emi+=tw*strip*seg_*vec3(5.5,.11,.05)*(.5+1.9*uBrake)+tw*tl*vec3(.35,.008,.004)*(.4+2.*uBrake)+uRev*tl*step(.60,ax)*step(ax,.70)*vec3(3.);}
    float blk=max(max(op,lamp),max(tl,low));
    n=normalize(n+gs*.0);ao*=1.-.75*gs*(1.-blk);ao*=mix(1.,.35,smoothstep(.26,.12,L.y));
    ao*=mix(.55,1.,smoothstep(0.,.10,min(abs(rf-raf),abs(rr-rar))));
    if(ref>.02||chr>.5){paint=false;alb=vec3(.02);F0=vec3(.62,.62,.60);rough=chr>.5?.16:.22;coat=0.;}else if(blk>.01||gl>.01){paint=false;vec3 pk=uPaint;
      if(op>=max(lamp,max(tl,low))){alb=vec3(.012)*mesh_;rough=.6;coat=.05*mesh_;ao*=mix(.15,1.,mesh_);}
      else if(low>=max(lamp,tl)){alb=vec3(.016);rough=.35;coat=.6;vec2 w=floor(hp*170.);alb*=.7+.6*mod(w.x+w.y,2.)*smoothstep(4.,1.,dist);}
      else{alb=vec3(.010);coat=1.;rough=.3;}
      if(blk<.5&&gl<.5)paint=true;else if(gl>blk){alb=vec3(.004);coat=0.;}
      if(paint)ao*=1.-.6*max(blk,gl);}
  } else if(K==1){
    float T=cv(0.);float sideN=abs(ln.x);coat=1.;alb=vec3(.006);rough=.25;
    vec2 zy=vec2(L.z,L.y);float roof=0.;
    // windscreen / side glass seals
    float hx=uGlassA.y; // header z
    float gs=1e3;gs=min(gs,abs(L.z-hx-.06*(1.-ax*ax*2.))+step(ln.z,-.9)*0.+(ax>.56?9.:0.));
    float pill=abs(ax-mix(.585,.70,smoothstep(hx,uGlassA.x,L.z)))-.028;float ap=cv(pill)*step(hx-.05,L.z);
    float bp=ax>.5?cv(abs(L.z-uGlassB.w-.0)-.03):0.;
    roof=cv(max(abs(ln.y)>.0?ax-.545+.10*smoothstep(-.3,-1.6,L.z):1.,max(L.z-hx-.06*(1.-ax*ax*2.)+.035,uGlassB.x-L.z)));
    float rs=cv(max(ax-.43+.12*smoothstep(uGlassB.x,uGlassB.y,L.z),max(L.z-uGlassB.x+.05,uGlassB.y-L.z)));
    if(uGlassB.z>.5&&rs>.5){float k=fract((L.z)*8.5);float sl=smoothstep(.0,.12,k)*smoothstep(.62,.5,k);alb=vec3(.02)*sl;coat=sl;ao=mix(.10,1.,sl);n=normalize(n+vec3(0,0,0)+(sl*.25)*vec3(0,.6,0));}
    float tailp=cv(max(L.z-uGlassB.y,-9.));float flank=cv(max(L.z-uGlassA.w-.0,-9.))*step(.5,ax)+0.;
    // painted roof rails and rear flanks
    float side=step(.43-.12*smoothstep(uGlassB.x,uGlassB.y,L.z)+.03,ax);
    float fl=cv(L.z-uGlassA.w+(L.y-.95)*.55)*side;float pt=max(max(tailp,fl),(uFin.z>.5||lv.a>.15||uRoof.a>.5)?roof:0.),sm=1e3,pg=0.;float rz=mix(uGlassB.x,hx,.5),rl=(hx-uGlassB.x)*.5;
    if(roof>.5&&uCop>1.5&&uCop<2.5){float d=max(ax-.345+.05*smoothstep(-.2,-1.,L.z),abs(L.z-rz)-rl+.10);d=length(max(vec2(ax-.30+.05*smoothstep(-.2,-1.,L.z),abs(L.z-rz)-rl+.145),0.))-.045;pg=cv(d);sm=abs(d)-.004;} // glass panel in the roof
    else if(roof>.5&&uCop>2.5&&uCop<3.5){vec2 q=vec2(ax-.365,abs(L.z-rz)-rl+.06);sm=abs(max(q.x,q.y))-.0025;vec2 f=vec2(ax-.325,abs(L.z-rz)-rl+.10);float sc=length(f);sm=min(sm,abs(sc-.014)-.0025);} // bolted roof hatch
    else if(roof>.5){sm=abs(ax-(uCop>3.5?.21+.10*(L.z-rz)/max(rl,.1):.40))-.0025;}
    pt*=1.-pg;
    if(uCrack.w>0.&&pt<.5&&(L.z>hx-.1?length(L.xz-uCrack.xz)<.2+uCrack.w*1.1:ax>.5&&uCrack.w>.6)){vec2 q=L.z>hx-.1?vec2(L.x,L.z*1.3)-vec2(uCrack.x,uCrack.z*1.3):vec2(L.z-.1,L.y-1.)*1.2;float r=length(q),an=atan(q.y,q.x);float wob=texture(uNoise,q*.6).b*1.6;
      float ry=abs(fract(an*2.3+wob)-.5)*r*.43,rg=abs(fract(r*(9.-4.*min(r,1.))+texture(uNoise,q*.9).r*1.3+.35*h11(floor(an*2.3+wob)))-.5)*.1;float w_=.0012+fwidth(r)*.6;float ck=max(smoothstep(w_,0.,ry),smoothstep(w_,0.,rg)*.6*step(h21(vec2(floor(an*2.3+wob),floor(r*8.))),.6));ck=max(ck,smoothstep(.09,.03,r)*.8);ck*=smoothstep(.2+uCrack.w*1.1,.1,r);emi+=ck*vec3(.10,.11,.12)*(.4+textureLod(uEnv,n,5.).rgb*6.);n=normalize(n+vec3(ck*.2,0,ck*.2));}
    bool scr=L.z>hx-.05&&ax<mix(.585,.70,smoothstep(hx,uGlassA.x,L.z));bool gls=pt<.5&&ap<.5&&bp<.5&&roof<.5;
    if(gls){bool sd=!scr&&ax>.43&&L.z>uGlassA.w-.25,rg=!scr&&!sd&&rs>.5&&uGlassB.z<.5;float ed=texture(uNoise,vec2(L.z*1.7,L.y*2.3)).b;
      float sv=sd?(L.x>0.?uSg.x:uSg.y):rg?uSg.z:0.;
      if(sd&&(L.x>0.?uShat.x:uShat.y)>.5){float t1=abs(fract(L.z*6.3+ed*1.1)-.5)*2.,t2=abs(fract(L.z*4.1+ed*.8+.3)-.5)*2.,lo=.870+.085*t1*t1+.03*ed,hi=.548+.060*t2*t2,e1=L.y-lo,e2=ax-hi;if(e1>0.&&e2>0.)discard;float eg=smoothstep(.012,.0,min(abs(e1),abs(e2)));emi+=eg*vec3(.16,.19,.19)*(.4+textureLod(uEnv,n,5.).rgb*5.);sv=max(sv,.55);}
      if(rg&&uShat.z>.5){float t=abs(fract(L.z*7.1+ed)-.5)*2.,e=.40-.09*t*t-ax;if(e>0.)discard;emi+=smoothstep(-.014,0.,e)*vec3(.16,.19,.19)*(.4+textureLod(uEnv,n,5.).rgb*5.);}
      if(sv>0.){vec2 q=sd?vec2(L.z,L.y*1.1):L.xz;vec2 c0=sd?vec2(.05+uGlassA.w*.3,1.02):vec2(.05,uGlassB.x-.28);float rr_=length(q-c0),hx2=hex(q*(34.+10.*texture(uNoise,q*.7).b)+texture(uNoise,q*2.3).rg*1.6),on=smoothstep(sv*1.25,sv*1.25-.22,rr_+.25*ed);float ce=smoothstep(.085+fwidth(q.x)*9.,.02,hx2)*on;float an=atan(q.y-c0.y,q.x-c0.x),ry=abs(fract(an*1.9+texture(uNoise,q*.6).b*1.4)-.5)*rr_*.5;float ra=smoothstep(.0016+fwidth(rr_)*.6,0.,ry)*smoothstep(sv*1.6,sv*1.2,rr_);emi+=max(ce*.55,ra)*vec3(.095,.108,.112)*(.4+textureLod(uEnv,n,5.).rgb*6.);n=normalize(n+vec3(0.,ce*.25,ce*.2));rough=mix(rough,.45,.6*on);}
      if(scr&&uCrack.w>.93){float hr=length((L.xz-uCrack.xz)*vec2(1.,1.25)),ha=atan(L.z-uCrack.z,L.x-uCrack.x),hl=(.11+.9*(uCrack.w-.93))*(.72+.5*abs(fract(ha*1.75+ed*.5)-.5)*2.);if(hr<hl)discard;emi+=smoothstep(.016,0.,hr-hl)*vec3(.17,.20,.20)*(.4+textureLod(uEnv,n,5.).rgb*5.);}
      if(scr&&uCrack.w>.75){vec2 c=floor(L.xz*95.);float g=h21(c);emi+=smoothstep(.75,1.,uCrack.w)*step(uInside>.5?.93:.45,g)*vec3(.020,.023,.024)*(.4+textureLod(uEnv,n,5.).rgb*5.);rough=mix(rough,.5,.6*smoothstep(.75,1.,uCrack.w));}}
    if(pt>.5&&cv(sm)>.5){alb=vec3(.004);coat=0.;rough=.8;ao=.4;}else if(pt>.5)paint=true;else{ // glass: slight interior glow
      if(ap>.5||bp>.5||(roof>.5)){alb=vec3(.009);rough=.2;if(roof>.5){vec2 w=floor(L.xz*74.);float tw=step(1.5,mod(w.x+w.y,4.));alb=mix(vec3(.026),mix(vec3(.009),vec3(.027),tw),smoothstep(8.,2.5,dist));rough=mix(.24,.40,tw);if(pg>.5){alb=vec3(.004);rough=.2;}}}
      else if(gls&&rs>.5&&uGlassB.z<.5){float hl=abs(fract((L.z-uGlassB.y)*15.)-.5);alb=vec3(.005)+.030*smoothstep(.10,.04,hl)*step(ax,.36)*smoothstep(7.,3.,dist);}
      else if(L.z>hx-.1||ax>.5){alb=vec3(.004);float st=exp(-pow((L.y-.80)/.07,2.));emi+=vec3(.010,.016,.022)*st*step(hx,L.z);}}
    if((uGone&1)==1&&L.z>uGlassA.x-.05){alb=vec3(.010);rough=.8;coat=0.;emi=vec3(0);paint=false;ao=.5;} // scuttle panel under the bonnet edge
    if(uInside>.5){bool solid=(L.z<hx+.03&&ax<.605)||ap>.5||bp>.5||pt>.5||roof>.5||(uGlassB.z>.5&&rs>.5);if(!solid){if(uCrack.w>0.&&scr&&dot(emi,vec3(1))>.018+.02*step(.75,uCrack.w)){O=vec4(min(emi*1.6,vec3(.5)),0.);return;}

#ifndef LITE
      if(uPrec>0.&&scr){vec2 w=vec2(L.x,(uGlassA.x-L.z)*1.2);float T=1.35,ph=fract(uTime/T),ag=3.,an=.08+1.62*(.5-.5*cos(6.2832*ph));for(int i=0;i<2;i++){vec2 q=w-vec2(i==0?.50:-.10,-.03);q.x=-q.x;float r=length(q),a=atan(q.y,q.x);if(r<.60&&a>.04&&a<1.74){if(abs(a-an)*r<.0055&&r>.05){O=vec4(.003,.003,.0035,0.);return;}float c=acos(clamp(1.-2.*(a-.08)/1.62,-1.,1.))/6.2832;ag=min(ag,min(fract(ph-c),fract(ph+c))*T);}}
        for(int k=0;k<2;k++){vec2 g=w*(k==0?58.:105.);vec2 id=floor(g);float h=h21(id+float(k)*37.);vec2 f=fract(g)-.5-(vec2(h21(id+2.),h21(id+5.))-.5)*.35;float r=.14+.22*h21(id+8.);if(h<min(ag*.30,.42)*uPrec&&length(f)<r){vec2 m=f/r;vec3 c=textureLod(uEnv,normalize(-V+vec3(m.x*-.9,-m.y*1.1+.25,0.)),1.5).rgb;O=vec4(c*(.75+.5*m.y)+vec3(.004),0.);return;}}}
#endif

      discard;}paint=false;emi=vec3(0);alb=vec3(.020,.019,.021)*(.7+.6*texture(uNoise,L.xz*9.+L.y*7.).b);rough=.85;coat=0.;ao=.55;}
  } else if(K==15){float lg=texture(uNoise,L.xz*7.+L.y*5.).b,fg=texture(uNoise,L.xz*31.+L.yx*23.).b;alb=mix(uInt,pow(lv.rgb,vec3(2.2))*.55,lv.a)*(.65+.7*fg);rough=.62;coat=.10;n=normalize(n+(vec3(fg,lg,texture(uNoise,L.zy*29.).a)-.5)*.10);ao=.6;emi+=vec3(.0020,.0017,.0018);}
  else if(K==2){alb=vec3(.016);rough=.35;coat=.7;vec2 w=floor(L.xz*170.+L.y*170.);alb*=.6+.8*mod(w.x+w.y,2.)*smoothstep(4.,1.,dist);}
  else if(K==3){alb=vec3(.006);rough=.9;ao=.35;}
  else if(K==14){float hx=hex(L.xy*38.);float g=mix(smoothstep(.05,.12,hx),.5,smoothstep(2.,9.,dist));alb=vec3(.02)*(1.-g);F0=vec3(.05)*(1.-g);rough=.45;ao=mix(1.,.12,g);}
  else if(K==4){alb=vec3(0);F0=vec3(.62,.58,.55);rough=.22;}
  else if(K==7){alb=vec3(.014);rough=.75;float r=length(L.yz),an=atan(L.y,L.z),x=abs(L.x);if(x<.125&&r>.335){float gr;
      if(uTy<.5)gr=step(abs(x-.038),.0055)+step(.94,fract(an*9.+x*4.))*step(.062,x);
      else if(uTy<1.5)gr=step(x,.011)+step(fract(an*8.+x*9.),.30)*step(.018,x);
      else{float a=fract(an*13.+step(.04,x)*.5+abs(fract(L.x*18.)-.5)*.35);gr=step(a,.22)+step(abs(x-.042),.006);vec2 g=vec2(an*13./2.,L.x*14.);vec2 f=fract(g)-.5;float st=step(length(f*vec2(.30,.45)),.055)*step(.35,h21(floor(g)))*smoothstep(9.,3.,dist);alb+=st*.45;rough=mix(rough,.3,st);}
      gr=min(gr,1.);alb*=1.-.85*gr;ao*=1.-.6*gr;}
    else{float sg=fract(an/3.14159+.12),t=cv(abs(r-.303)-.0065)*step(.10,sg)*step(sg,.72);alb=mix(alb,uTyC*.55,t);float m=step(abs(r-.303),.009)*step(.77,sg)*step(sg,.97)*step(.45,fract(an*17.));alb=mix(alb,uTyC*.45,m);alb*=1.+.4*step(.93,fract(r*110.))*(1.-t);}}
  else if(K==8){alb=vec3(0);F0=uRimC>.5?vec3(.55,.56,.58):vec3(.085,.085,.09);rough=uRimC>.5?.20:.28;coat=uRimC>.5?.0:.7;ao=mix(.35,1.,smoothstep(.02,.10,L.x));if(uRimK.a>.5){F0=mix(vec3(.05),uRimK.rgb,.55);alb=uRimK.rgb*.4;coat=.7;}}
  else if(K==9){alb=vec3(0);float r=length(L.yz);F0=r<.1?vec3(.06):vec3(.42,.40,.39)*(.85+.15*sin(r*900.));rough=.34;float a=atan(L.y,L.z);if(r>.1){vec2 h=vec2(fract(a*7.64+r*9.)-.5,fract(r*26.)-.5);if(length(h*vec2(r/7.64*26.,1.))<.2)F0=vec3(.02);}ao=.6;emi=vec3(1.,.16,.02)*uRev*0.;}
  else if(K==10){alb=(uInside>.5?uAcc:uCal)*.5;coat=.8;rough=.35;ao=.7;}
  else if(K==11){alb=vec3(.02);if(abs(L.y-.56)<.054&&abs(L.x)<.255&&LN.z<-.5){vec2 q=vec2(-L.x/.51+.5,(L.y-.506)/.108);q.x=1.-q.x;alb=pow(texture(uAtlas,vec2(mix(.7505,.9995,1.-q.x),mix(.4950,.3900,q.y))).rgb,vec3(2.2))*.7;emi=alb*.5*uHeadOn;}rough=.4;coat=.3;}
  else if(K==19){alb=vec3(.06);F0=vec3(.34,.34,.35)*(.75+.5*texture(uNoise,L.xz*5.+L.y*3.).b);rough=.48;ao=.75;}
  else if(K==29){alb=vec3(.02);F0=vec3(.78,.78,.76);rough=.10;coat=0.;}
  else if(K==25){vec2 q=LN.xy;n=normalize(cross(dFdx(P),dFdy(P)));if(dot(n,V)<0.)n=-n;float wk=L.x>0.?uLamp.x:uLamp.y;rough=.2;alb=vec3(.03);
    {vec2 c=(q-.5)*vec2(1.25,1.);float d=length(c),fl=.55+.45*step(.12,fract(q.x*11.))*step(.10,fract(q.y*7.));F0=vec3(.55)*fl;emi=wk*uHeadOn*(exp(-d*d*52.)*vec3(8.5,7.6,5.8)+vec3(.62,.53,.38)*fl*(1.-.45*d));}}
  else if(K==26){vec3 c=L.z>0.?vec3(.80,.25,.015):vec3(.62,.015,.010);alb=c*.5;coat=1.;rough=.25;emi=c*(.10+.75*uHeadOn)*(.7+.3*step(.3,fract(L.z*60.)));}
  else if(K==20){alb=vec3(.018);rough=.55;ao=.8;}
  else if(K==21){alb=uPaint*.22+vec3(.022);rough=.5;coat=.15;ao=.7;}
  else if(K==22){alb=uCal*.55;rough=.42;coat=.45;ao=.9;}
  else if(K==23){alb=vec3(.42,.41,.36);rough=.45;coat=.2;ao=.8;}
  else if(K==24){alb=vec3(.50,.17,.015);rough=.5;ao=.85;}
  else if(K==13||K==17){if(K==17){n=normalize(cross(dFdx(P),dFdy(P)));if(dot(n,V)<0.)n=-n;}alb=vec3(0);F0=vec3(.8);rough=.04;}

#ifndef LITE
  if(uRain>0.&&K<2&&uInside<.5&&dist<9.&&coat>.2&&inT(0.)<2.){vec2 g=(abs(ln.y)>.5?L.xz:L.zy)*62.;vec2 id=floor(g);float h=h21(id);vec2 f=fract(g)-.5-(vec2(h,h21(id+3.))-.5)*.5;float b=smoothstep(.30,.10,length(f))*step(.45,h)*smoothstep(9.,3.,dist);vec2 o=f*b*2.2;n=normalize(n+(abs(ln.y)>.5?vec3(o.x,0.,o.y):vec3(0.,o.y,o.x)));}
#endif

  if((uGone!=0||uOnly>=0)&&(K<2||K==12)&&dot(N,V)<-.08){n=-n;paint=false;emi=vec3(0);alb=uPaint*.10+vec3(.012);F0=vec3(.04);rough=.7;coat=0.;ao=.6;} // unpainted inner side
  if(uInside>.5&&K!=0&&K!=1&&K<19)emi+=alb*uFill*(.55+.45*dot(n,V));
  float nvR=dot(n,V);float nv=clamp(nvR,.001,1.);
  if(paint){coat=uCoat;vec3 b=uPaint;if(K==1&&uRoof.a>.5&&(abs(uCop-1.)>.5||L.z>uGlassB.x+(uCop>1.1?.22:-.03)&&ax<.60&&ln.y>.5))b=uRoof.rgb;b=mix(b,pow(lv.rgb,vec3(2.2)),lv.a);float mt=uFin.x*(1.-.75*lv.a);F0=mix(vec3(.04),b,mt);alb=b*(1.-mt)*.8;rough=uFin.y;
    if(dist<9.&&uFin.x>.2&&uFin.x<.97&&uCoat>.5){vec3 c=floor(L*420.);float h=h21(c.xy+c.z*7.3);vec3 r=vec3(h,h11(h*91.+c.x),h11(h*57.+c.y))-.5;flake=smoothstep(9.,1.5,dist);F0*=1.+flake*.55*(h-.5);n=normalize(n+r*.02*flake);}}
  if(DM.x>.01&&K!=13){float side=step(.6,ax)*step(abs(ln.z),.7);vec2 q=side>.5?vec2(L.z*.16,L.y*2.6):vec2(L.x*.55,L.y*2.2+L.z*.35);float st_=texture(uNoise,q*1.7).b*.55+texture(uNoise,q*6.3+.4).a*.45,bl_=texture(uNoise,(L.xy+L.zz)*.9).b;
    float wr=DM.x*1.02-.56*(1.-st_)-.20*(1.-bl_);float pr=smoothstep(.04,.14,wr),mt=smoothstep(.26,.36,wr);
    if(paint||K==0||K==12){vec3 un=mix(vec3(.17,.165,.16),vec3(.05),mt);alb=mix(alb,un,pr);F0=mix(F0,mix(vec3(.03),vec3(.150,.146,.142),mt),pr);rough=mix(rough,mix(.80,.64,mt),pr);coat*=1.-pr;n=normalize(n+(vec3(st_,bl_,texture(uNoise,q*9.).b)-.5)*.34*pr);}
    if((paint||K==0||K==12)&&side>.5){vec4 rb=L.x>0.?uRub[0]:uRub[1];float s1=texture(uNoise,vec2(L.z*.11+rb.a,L.y*5.3)).b*.6+texture(uNoise,vec2(L.z*.31,L.y*17.)).a*.4,k=smoothstep(.02,.10,DM.x)*smoothstep(.55,.64,s1+.10*rb.a)*step(.01,rb.a)*(1.-smoothstep(.62,.80,s1));alb=mix(alb,rb.rgb*.62,k*.88);F0=mix(F0,vec3(.035),k);rough=mix(rough,.62,k);coat*=1.-.8*k;}
    if(K==2||K==14){alb=mix(alb,vec3(.06),pr*.6);coat*=1.-.8*pr;rough=mix(rough,.75,pr);}
    rough=mix(rough,max(rough,.42),DM.x*.4);coat*=1.-.75*DM.x;ao*=1.-.35*smoothstep(.03,.28,DM.y)*(1.-st_*.6);}
  if(uSoot.x>.01&&uInside<.5&&(K<3||K==12||K==14||K==29||K>18)){float nn=texture(uNoise,L.xy*1.3+L.z*.8).b*.6+texture(uNoise,L.xz*4.7).a*.4,q=smoothstep(.15,.60,uSoot.x*1.25*exp(-pow((L.z-uSoot.y)/1.05,2.))*smoothstep(.25,.75,L.y+.12*nn)-.42*nn+.12);alb=mix(alb,vec3(.012,.011,.010),q*.94);F0=mix(F0,vec3(.02),q);rough=mix(rough,.92,q);coat*=1.-q;flake*=1.-q;if(K<2)emi*=1.-.7*q;}
  if(uDirt.x>.01&&uInside<.5&&(K<3||K==7||K==8||K==11||K==12||K==14)){float nn=texture(uNoise,L.xy*1.1+L.z*.6).b*.6+texture(uNoise,(L.xz+L.yy)*4.3).a*.4;float h=K==7||K==8?.62:smoothstep(1.05,.12,L.y);vec2 wb=vec2(L.z-uAx.x+.42,L.z-uAx.y+.42);if(K!=7&&K!=8)h+=.55*smoothstep(.9,.2,L.y)*(exp(-wb.x*wb.x*7.)+exp(-wb.y*wb.y*7.))+.12;if(K==1)h*=.45;
    float q=smoothstep(.02,.34,uDirt.x*h*1.35-nn*.62)*.93;vec3 dc=mix(vec3(.150,.100,.060),vec3(.30,.31,.33),uDirt.y)*(.7+.5*nn);alb=mix(alb,dc,q);F0=mix(F0,vec3(.03),q);rough=mix(rough,.9,q);coat*=1.-q;flake*=1.-q;if(K==0)emi*=1.-.55*q;}
  vec3 R=reflect(-V,n);
  vec3 col=emi;
  // ground-facing parts see mostly dark road
  float gnd=clamp(.5+n.y*.5,0.,1.);
  vec3 irr=textureLod(uEnv,n,5.5).rgb;float cl=.04+.96*pow(1.-nv,5.);cl*=coat;
  vec3 Fm=F0+(max(vec3(1.-rough),F0)-F0)*pow(1.-nv,5.);
  float selfOcc=mix(1.,smoothstep(-.55,.25,R.y+L.y*.35),K<2||paint?.7:.2);
  col+=ao*(1.-cl)*(alb*irr+Fm*textureLod(uEnv,R,rough*6.5).rgb*selfOcc);
  col+=cl*textureLod(uEnv,normalize(reflect(-V,normalize(mix(n,normalize(N)*sign(dot(normalize(N),V)+1e-4),.8)))),.0).rgb*mix(ao,1.,.4)*selfOcc;
  for(int i=0;i<6;i++){vec3 l=uLP[i].xyz-P;float r2=dot(l,l);l/=sqrt(r2);float nl=dot(n,l);if(nl<=0.)continue;vec3 h=normalize(l+V);float nh=max(dot(n,h),0.),a=max(rough*rough,.01);
    float at=uLP[i].w*smoothstep(.05,.7,l.y)/r2;vec3 sp=F0*D_GGX(nh,max(a,.02))*.25;float cs=coat*(.04+.96*pow(1.-max(dot(h,V),0.),5.))*D_GGX(nh,.0045)*.25;
    col+=uLC[i]*at*nl*ao*(alb*.32+min(sp,vec3(6.))*.6+min(cs,40.)*.5);}
  if(uDay>.5){float nl=dot(n,uSunD);if(nl>0.){vec3 h=normalize(uSunD+V);float nh=max(dot(n,h),0.),a=max(rough*rough,.012);float sh=shad(P+normalize(N)*.05);vec3 sp=F0*D_GGX(nh,max(a,.02))*.25;float cs=coat*(.04+.96*pow(1.-max(dot(h,V),0.),5.))*D_GGX(nh,.006)*.25;col+=uSunC*sh*nl*ao*(alb+min(sp,vec3(6.))*.8+min(cs,40.)*.5);}col*=1.;}
  // headlamps of cars behind
  for(int i=0;i<uCarN;i++){if(i==uSelf)continue;vec2 q=P.xz-uCar[i].xy;vec2 f=uCar[i].zw;float a=dot(q,f)-2.,l=dot(q,vec2(f.y,-f.x));if(a<.2||a>60.)continue;float w=.9+a*.28;float b=exp(-l*l/(w*w))/(1.+a*a*.01);vec3 ld=normalize(vec3(-f.x,.02,-f.y));col+=uHL[i]*vec3(.86,.93,1.)*b*max(dot(n,ld),0.)*ao*(alb*1.2+F0*.5+coat*.06)*1.5;}
  O=vec4(fog(col,P),0.);}`];

const FS_TRI = `out vec2 uv; void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;
SH.copy = [FS_TRI, `in vec2 uv; out vec4 O; uniform sampler2D uT; void main(){O=texture(uT,uv);}`];
// soft contact shadows in corners, under cars and along walls, worked out from the depth picture
SH.ao = [FS_TRI, `in vec2 uv; out vec4 O; uniform sampler2D uD; uniform vec4 uPr; uniform vec2 uPx,uSh;
float Z(vec2 u){return uPr.w/(min(textureLod(uD,u+uPx*.25,0.).r,.99999)*2.-1.+uPr.z);}
vec3 P(vec2 u){float z=Z(u);return vec3((u*2.-1.+uSh)*uPr.xy*z,z);}
void main(){float d0=textureLod(uD,uv+uPx*.25,0.).r;vec3 p=P(uv);if(d0>.99999||p.z>240.){O=vec4(1);return;}vec3 a=P(uv+vec2(uPx.x,0))-p,b=p-P(uv-vec2(uPx.x,0)),c=P(uv+vec2(0,uPx.y))-p,e=p-P(uv-vec2(0,uPx.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(e.z)?c:e));if(dot(n,p)>0.)n=-n;
  float s=0.,j=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))*6.2832;for(int k=0;k<2;k++){float R=k==0?clamp(p.z*.03,.28,2.2):clamp(p.z*.11,1.1,7.);vec2 r=R/(uPr.xy*p.z)*.5;r=min(r,vec2(.16));float q=0.;for(int i=0;i<7;i++){float t=(float(i)+.6)/7.,g=j+float(i)*2.399+float(k)*1.3;vec3 v=P(uv+vec2(cos(g),sin(g))*r*sqrt(t))-p;float l=dot(v,v);q+=max(0.,dot(v,n)-.012*p.z*.12-.015)*step(l,R*R*5.)/(l+R*R*.06);}s+=q*R*(k==0?.30:.21)/7.*2.;}
  float o=clamp(1.-s,0.,1.);O=vec4(mix(o*o*.55+o*.45,1.,smoothstep(90.,240.,p.z)),p.z,0.,1.);}`];
SH.mblur = [FS_TRI, `in vec2 uv; out vec4 O; uniform sampler2D uA; uniform vec2 uAP; float AO(){vec3 s=vec3(0);vec2 c=texture(uA,uv).rg;for(int i=-2;i<2;i++)for(int j=-2;j<2;j++){vec2 a=texture(uA,uv+(vec2(i,j)+.5)*uAP).rg;float w=exp(-abs(a.y-c.y)*14./(1.+c.y*.35));s+=vec3(a.x*w,w,0.);}return (s.x+.15)/(s.y+.15);}
uniform sampler2D uT,uD; uniform mat4 uIVP,uPVP; uniform float uAmt;
void main(){vec4 c=texture(uT,uv);float z=texture(uD,uv).r;vec4 w=uIVP*vec4(vec3(uv,z)*2.-1.,1);w/=w.w;vec4 p=uPVP*w;vec2 v=(uv-(p.xy/p.w*.5+.5))*uAmt*c.a;float l=length(v);if(l>.07)v*=.07/l;
  float ao=AO();ao=mix(ao,1.,clamp(dot(c.rgb,vec3(.33))*.10-.25,0.,1.));if(l<.0006){O=vec4(c.rgb*ao,1);return;}float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;vec3 s=vec3(0);float n=0.;for(int i=0;i<9;i++){vec4 q=texture(uT,uv+v*((float(i)+j)/8.-.5));float k=q.a*.999+.001;s+=q.rgb*k;n+=k;}O=vec4(s/n*ao,1);}`];
SH.down = [FS_TRI, `in vec2 uv; out vec4 O; uniform sampler2D uT; uniform vec2 uPx; uniform float uFirst;
vec3 S(vec2 o){vec3 c=min(texture(uT,uv+o*uPx).rgb,vec3(60.));if(uFirst>.5){c/=1.+max(c.r,max(c.g,c.b))*.25;}return c;}
void main(){vec3 a=S(vec2(0))*4.+S(vec2(-1,-1))+S(vec2(1,-1))+S(vec2(-1,1))+S(vec2(1,1));a/=8.;if(uFirst>.5){a/=max(1.-max(a.r,max(a.g,a.b))*.25,.05);}O=vec4(a,1);}`];
SH.up = [FS_TRI, `in vec2 uv; out vec4 O; uniform sampler2D uT; uniform vec2 uPx; uniform float uK; void main(){vec3 c=vec3(0);c+=texture(uT,uv+uPx*vec2(-1,0)).rgb*2.+texture(uT,uv+uPx*vec2(1,0)).rgb*2.+texture(uT,uv+uPx*vec2(0,1)).rgb*2.+texture(uT,uv+uPx*vec2(0,-1)).rgb*2.;c+=texture(uT,uv+uPx).rgb+texture(uT,uv-uPx).rgb+texture(uT,uv+uPx*vec2(1,-1)).rgb+texture(uT,uv+uPx*vec2(-1,1)).rgb;O=vec4(c/12.*uK,1);}`];
SH.final = [FS_TRI, `in vec2 uv; out vec4 O; uniform sampler2D uT,uB; uniform vec2 uRes; uniform float uTime,uExp,uFade,uLook,uPost,uGr;
vec3 aces(vec3 v){v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);}
void main(){vec2 c=uv-.5;float r=dot(c,c);vec2 px=1./uRes;vec3 a=texture(uT,uv).rgb;a.r=texture(uT,uv+c*r*.003).r;a.b=texture(uT,uv-c*r*.003).b;
  vec3 s=(texture(uT,uv+vec2(px.x,0)).rgb+texture(uT,uv-vec2(px.x,0)).rgb+texture(uT,uv+vec2(0,px.y)).rgb+texture(uT,uv-vec2(0,px.y)).rgb)*.25;vec3 sh=(a-s)/(1.+abs(a-s)*4.);float hk=max(1.,uRes.y/1080.);vec2 p2=px*hk*1.6;vec3 s2=(texture(uT,uv+p2).rgb+texture(uT,uv-p2).rgb+texture(uT,uv+vec2(p2.x,-p2.y)).rgb+texture(uT,uv-vec2(p2.x,-p2.y)).rgb)*.25;vec3 d2=a-s2;a+=sh*.40+d2/(1.+abs(d2)*7.)*.26;
  a=max(a,0.)+texture(uB,uv).rgb*.085;a*=uExp*(uLook>.5?1.13-r*.62:1.-r*.75);a=aces(a);a=pow(a,vec3(1./2.2));
  float l=dot(a,vec3(.30,.59,.11)),t=floor(uTime*24.);vec2 gp=floor(gl_FragCoord.xy/max(1.,floor(uRes.y/1080.+.35)));float g=fract(sin(dot(gp+fract(uTime)*91.,vec2(12.9898,78.233)))*43758.5453)-.5;
  if(uLook>.5){ // warm 1970s print film: lifted blacks, soft shoulder, cream highlights, green-blue shadows, halation, coarse grain
    vec3 b2=texture(uB,uv).rgb*uExp;a+=vec3(.11,.040,.012)*b2/(1.+b2);float gc=fract(sin(dot(floor(gp*.5)+t*7.,vec2(39.346,11.135)))*24634.6345)-.5;
    if(uLook<1.5){a=mix(vec3(l),a,mix(.95,1.16,uPost));a=max(vec3(a.r*1.04+.010,a.g*.985+a.r*.012,a.b*mix(.80,.94,uPost)+l*.07*(1.-uPost*.6)),0.);a=mix(a,a*a*(3.-2.*a),.36);a=a*mix(.925,.95,uPost)+vec3(.036,.031,.035)*mix(1.,.6,uPost);a+=vec3(.035,.018,-.022)*mix(1.,.6,uPost)*smoothstep(.35,.95,l)+vec3(-.014,.006,.014)*smoothstep(.40,.05,l);}
    else{a=vec3(l*.96+dot(a,vec3(.06,-.02,-.04)));a=mix(a,a*a*(3.-2.*a),.55)*.91+.040;a*=vec3(1.035,1.,.93);}
    a*=1.05-r*r*1.1-r*.12;a+=(g*.032+gc*.017)*(1.15-l)*uGr;
    float dn=fract(sin(t*12.9898)*43758.5453);vec2 dp=vec2(fract(dn*7.1),fract(dn*13.7));float ds=length((uv-dp)*vec2(uRes.x/uRes.y,1.));if(dn>.80)a=mix(a,vec3(.82,.78,.70),smoothstep(.0030,.0012,ds)*.55);
  }else a+=g*.022*(1.-a);
  O=vec4(a*uFade,1);}`];

// ---------- geometry ----------
function makeNoise() {
  const N = 256, h = new Float32Array(N * N), h2 = new Float32Array(N * N), r = rng(7);
  const oct = (o, f, a) => { const g = []; for (let i = 0; i < f * f; i++) g.push(r()); const q = t => t * t * (3 - 2 * t); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N * f, v = y / N * f, i = Math.floor(u), j = Math.floor(v), a0 = q(u - i), b0 = q(v - j), G = (p, s) => g[(s % f) * f + p % f]; o[y * N + x] += a * lerp(lerp(G(i, j), G(i + 1, j), a0), lerp(G(i, j + 1), G(i + 1, j + 1), a0), b0); } };
  [[4, .5], [8, .27], [16, .15], [32, .1], [64, .07], [128, .05]].forEach(([f, a]) => { oct(h, f, a); oct(h2, f, a); });
  const nrm = a => { let lo = 9, hi = -9; a.forEach(x => { lo = Math.min(lo, x); hi = Math.max(hi, x); }); a.forEach((x, i) => a[i] = (x - lo) / (hi - lo)); }; nrm(h); nrm(h2);
  const d = new Uint8Array(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, dx = h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N], dy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x]; d[i * 4] = clamp(128 + dx * 900, 0, 255); d[i * 4 + 1] = clamp(128 + dy * 900, 0, 255); d[i * 4 + 2] = h[i] * 255; d[i * 4 + 3] = h2[i] * 255; }
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  return t;
}
// Sign atlas 2048x1536: 16 wide (512x256), then 16 tall (128x512); the last wide cell row end holds the plate
const WIDE = [['Hotel Orbit', '#120a2a', '#ff4f8b'], ['Night Market', '#b3121d', '#fff3d6'], ['Lucky Diner', '#0b2b3a', '#56e0ff'], ['Arcade', '#1b0f3d', '#ffd447'], ['Tea House', '#0d3b2a', '#f4ffe6'], ['Cinema Nova', '#f2efe6', '#c3132b'], ['Open all night', '#06121f', '#ffffff'], ['Garage 88', '#f0b400', '#14110a'],
  ['Wavelength FM', '#0a4fd0', '#ffffff'], ['Velo Tyres', '#e0e4ea', '#101318'], ['Brightwater', '#073b5c', '#b8f1ff'], ['Koru Audio', '#17181c', '#ff6a3d'], ['Start', '#0a0a0c', '#ffffff'], ['City centre', '#0b4d92', '#ffffff'], ['Harbour', '#0f6a45', '#ffffff'], ['plate', '#f2f2ee', '#14161a']];
const TALL = [['HOTEL', '#16091f', '#ff5a93'], ['RAMEN', '#c01822', '#ffffff'], ['BOOKS', '#f3eee0', '#21408f'], ['KARAOKE', '#0e1030', '#ffe14d'], ['SUSHI', '#0b0b0c', '#ff8a3d'], ['COFFEE', '#3a1d10', '#ffe9c9'], ['BAR', '#05131a', '#4df0ff'], ['PARKING', '#0a57c8', '#ffffff'], ['CINEMA', '#8e0f2a', '#ffe7b0'], ['JAZZ', '#100a2c', '#a99bff'], ['DINER', '#083a37', '#8affea'], ['SPA', '#e9f5ee', '#157a56'], ['NOODLE', '#ffcc2e', '#a3150d'], ['MUSIC', '#111216', '#ff4d4d'], ['24 H', '#ffffff', '#d5122c'], ['HOSTEL', '#122a5c', '#ffffff']];
function makeAtlas() {
  const WD = LOC.wide || WIDE, TL_ = LOC.tall, FN = LOC.font || '"Barlow Semi Condensed", "Arial Narrow", Arial, sans-serif';
  const c = document.createElement('canvas'); c.width = 2048; c.height = 2048; const x = c.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle';
  WD.forEach(([t, b, f], i) => {
    const X = i % 4 * 512, Y = (i >> 2) * 256; x.fillStyle = b; x.fillRect(X, Y, 512, 256); x.save(); x.beginPath(); x.rect(X, Y, 512, 256); x.clip(); x.fillStyle = x.strokeStyle = f;
    if (t === 'plate') { x.font = '700 ' + (LOC.tallTurn ? 104 : 140) + 'px ' + FN; x.fillText(LOC.plate || 'NM 24 07', X + 256, Y + 140, 450); x.lineWidth = 8; x.strokeRect(X + 10, Y + 44, 492, 180); }
    else if (t === 'Start') { for (let a = 0; a < 16; a++) for (let q = 0; q < 2; q++) if ((a + q) % 2) { x.fillRect(X + a * 32, Y + q * 24, 32, 24); x.fillRect(X + a * 32, Y + 208 + q * 24, 32, 24); } x.font = '700 120px "Barlow Semi Condensed", Arial, sans-serif'; x.fillText('START', X + 256, Y + 132, 470); }
    else {
      if (i === 13 || i === 14) { x.lineWidth = 6; x.strokeRect(X + 12, Y + 12, 488, 232); x.beginPath(); x.moveTo(X + 420, Y + 70); x.lineTo(X + 455, Y + 115); x.lineTo(X + 432, Y + 115); x.lineTo(X + 432, Y + 190); x.lineTo(X + 408, Y + 190); x.lineTo(X + 408, Y + 115); x.lineTo(X + 385, Y + 115); x.fill(); }
      else if (i % 3 === 0) { x.lineWidth = 10; x.beginPath(); x.arc(X + 256, Y + 128, 230, .15, Math.PI - .15); x.stroke(); } else if (i % 3 === 1) { x.fillRect(X + 40, Y + 205, 432, 10); }
      const w = t.split(' '), two = t.length > 9 && w.length > 1; x.font = `700 ${two ? 88 : 108}px ${FN}`; const cx = i === 13 || i === 14 ? X + 200 : X + 256, mw = i === 13 || i === 14 ? 330 : 450;
      if (two) { const k = Math.ceil(w.length / 2); x.fillText(w.slice(0, k).join(' '), cx, Y + 76, mw); x.fillText(w.slice(k).join(' '), cx, Y + 160, mw); } else x.fillText(t, cx, Y + 122, mw);
    } x.restore();
  });
  TALL.forEach(([t, b, f], i) => { if (TL_) t = TL_[i]; const X = i * 128; x.fillStyle = b; x.fillRect(X, 1536, 128, 512); x.strokeStyle = x.fillStyle = f; x.lineWidth = 5; x.strokeRect(X + 8, 1544, 112, 496); const n = t.length, p = 480 / n; if (LOC.tallTurn) { x.save(); x.translate(X + 64, 1792); x.rotate(-Math.PI / 2); x.font = '700 84px ' + FN; x.fillText(t, 0, 4, 460); x.restore(); return; } x.font = `700 ${Math.min(104, p * 1.02)}px "Barlow Semi Condensed", Arial, sans-serif`; [...t].forEach((l, k) => x.fillText(l, X + 64, 1552 + p * (k + .54), 96)); });
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  return t;
}
// world geometry in 32 bytes a corner instead of 48
function packed(pd, n, idx) {
  const b = new ArrayBuffer(n * 32), F = new Float32Array(b), I = new Int8Array(b), H = new Uint16Array(b), f = new Float32Array(1), u = new Uint32Array(f.buffer), half = v => { f[0] = v; const x = u[0], s = x >>> 16 & 0x8000, e = (x >>> 23 & 255) - 112; return e <= 0 ? s : e >= 31 ? s | 0x7bff : s | e << 10 | x >>> 13 & 1023; };
  for (let i = 0; i < n; i++) { const a = i * 12, o = i * 8; F[o] = pd[a]; F[o + 1] = pd[a + 1]; F[o + 2] = pd[a + 2]; for (let j = 0; j < 3; j++) I[i * 32 + 12 + j] = Math.round(clamp(pd[a + 3 + j], -1, 1) * 127); for (let j = 0; j < 4; j++) H[i * 16 + 8 + j] = half(pd[a + 6 + j]); F[o + 6] = pd[a + 10]; F[o + 7] = pd[a + 11]; }
  const vao = gl.createVertexArray(), vb = gl.createBuffer(), eb = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, b, gl.STATIC_DRAW); [[3, gl.FLOAT, false, 0], [3, gl.BYTE, true, 12], [4, gl.HALF_FLOAT, false, 16], [2, gl.FLOAT, false, 24]].forEach(([s, t, q, o], l) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, t, q, 32, o); }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, eb); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); gl.bindVertexArray(null); return { vao, vb, eb, n: idx.length, count: 0 };
}
const kit_ = { small: f => f() };
function buildCity() {
  const R = rng(20), T = track, W = {}, n = T.n;
  { // road ribbons
    const d = [], ix = []; let v = 0; for (const [a, b] of T.ir) for (let i = a; i <= b; i++) { const c = T.ix(i), s = i * T.ds; for (const q of [-HW - .4, 0, HW + .4]) d.push(T.X[c] + Math.cos(T.H[c]) * q, T.Z[c] - Math.sin(T.H[c]) * q, s, q); if (i < b) { const o = a ? T.other(s) : null, p = q => { const g = T.pos(s + T.ds * .5, q); return Math.abs(T.near(g[0], g[1], o).d); }; if (o === null || Math.max(p(-HW), p(0), p(HW)) > HW - .4) ix.push(v, v + 1, v + 3, v + 1, v + 4, v + 3, v + 1, v + 2, v + 4, v + 2, v + 5, v + 4); } v += 3; }
    W.road = mesh([4], d, ix); W.ground = mesh([4], [-1, -1, 0, 0, 1, -1, 0, 0, 1, 1, 0, 0, -1, 1, 0, 0], [0, 1, 2, 0, 2, 3]);
  }
  let pd = new Float32Array(1 << 22), pn = 0; window.PN = () => pn; const pi = []; Foliage.clear(); const pv = (p, m, c, k, s, d) => { const o = pn * 12; if (o + 12 > pd.length) { const b = new Float32Array(pd.length * 2); b.set(pd); pd = b; } pd[o] = p[0]; pd[o + 1] = p[1]; pd[o + 2] = p[2]; pd[o + 3] = m[0]; pd[o + 4] = m[1]; pd[o + 5] = m[2]; pd[o + 6] = c[0]; pd[o + 7] = c[1]; pd[o + 8] = c[2]; pd[o + 9] = k; pd[o + 10] = s; pd[o + 11] = d; return pn++; };
  const strip = (prof, col, k, s0, s1, both, step = 1) => { // extrude profile [[d,y],...] along the track
    const a0 = Math.round(s0 / T.ds), a1 = Math.round(s1 / T.ds), far_ = prof.some(q => q[0] > 13), fx = prof[0][0] > 10 ? 1 : 0;
    for (const sg of both ? [1, -1] : [1]) for (let j = 0; j < prof.length - 1; j++) {
      const A = prof[j], B = prof[j + 1], l = Math.hypot(B[0] - A[0], B[1] - A[1]), nd = -(B[1] - A[1]) / l * sg, ny = (B[0] - A[0]) / l;
      let lc = 0; for (let i = a0, st_; i <= a1; i = i === a1 ? a1 + 1 : Math.min(a1, i + st_)) { const c = T.ix(i), zn = T.forks.length && prof[0][0] > 9 ? T.other(i * T.ds) : null, cut = fx && !far_ && Land.on && !!Sea.at(i * T.ds, sg) || fx && Fix.cut(i * T.ds, sg, far_) || fx && j < (prof[0][1] === 0 && prof[1][1] === 4.6 ? 1 : 9) && Tube.side(i * T.ds, sg) || zn !== null && !(far_ ? [11.4, 14, 17.2].every(q => T.cl(i * T.ds, q * sg, .3)) : T.cl(i * T.ds, sg * (WALL + .2))); st_ = zn === null && !(fx && Land.on && Sea.edge(i * T.ds, sg)) && !(fx && (Beach.open(i * T.ds, sg, 24) || Fix.at(i * T.ds, sg, 14) || Tube.near(i * T.ds, 4))) && i % 5 === 0 && T.other(i * T.ds + 10) === null && [0, 2, 5, 7].every(q => Math.abs(T.K[T.ix(c + q)]) < .0015) && !(typeof col === 'function' && col(c, 0)[1] !== col(T.ix(c + 10), 0)[1]) ? 5 : 1; const ch = Math.cos(T.H[c]), sh = Math.sin(T.H[c]), m = [ch * nd, ny, -sh * nd], C = typeof col === 'function' ? col(c, j) : col;
        for (const q of [A, B]) pv([T.X[c] + ch * q[0] * sg, q[1], T.Z[c] - sh * q[0] * sg], m, C, k, i * T.ds, q[0] * sg);
        if (i > a0 && !cut && !lc) pi.push(pn - 4, pn - 3, pn - 2, pn - 3, pn - 1, pn - 2); lc = cut; }
    }
  };
  const pbox = (c, h, yaw, col, k, s, d) => { const ch = Math.cos(yaw), sh = Math.sin(yaw), w = (x, y, z) => [c[0] + x * ch + z * sh, c[1] + y, c[2] - x * sh + z * ch]; const f = (a, b, e, g, m) => { const M = [m[0] * ch + m[2] * sh, m[1], -m[0] * sh + m[2] * ch]; const i = pn; for (const q of [a, b, e, g]) pv(w(q[0] * h[0], q[1] * h[1], q[2] * h[2]), M, col, k, s, d); pi.push(i, i + 1, i + 2, i, i + 2, i + 3); };
    f([1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1], [1, 0, 0]); f([-1, -1, 1], [-1, 1, 1], [-1, 1, -1], [-1, -1, -1], [-1, 0, 0]); f([-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1], [0, 1, 0]); if (c[1] - h[1] > 1.3) f([-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1], [0, -1, 0]); f([-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1], [0, 0, 1]); f([1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1], [0, 0, -1]); };
  // water mask: open water, then land along the road
  { const X0 = Math.min(...T.X), X1 = Math.max(...T.X), Z0 = Math.min(...T.Z), Z1 = Math.max(...T.Z), S = Math.max(X1 - X0, Z1 - Z0) + 1500, cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2, M = 2048, cv = document.createElement('canvas'); cv.width = cv.height = M; const x = cv.getContext('2d', { willReadFrequently: true }), q = (a, b) => [(a - cx) / S * M + M / 2, (b - cz) / S * M + M / 2]; x.fillStyle = '#000'; x.fillRect(0, 0, M, M); x.fillStyle = '#fff'; x.lineJoin = 'round';
    for (const p of LOC.water) { x.beginPath(); for (let i = 0; i < p.length; i += 2) x.lineTo(...q(...geoXZ(LOC, p[i], p[i + 1]))); x.fill(); }
    x.beginPath(); for (let i = 0; i < n; i += 2) x.lineTo(...q(T.X[i], T.Z[i])); x.closePath(); if (LOC.loopWater) x.fill(); x.strokeStyle = '#000'; x.lineWidth = (LOC.loopWater || 21) * 2 / S * M; x.stroke(); x.fillStyle = '#fff'; for (const p of LOC.river || []) { x.beginPath(); for (let i = 0; i < p.length; i += 2) x.lineTo(...q(...geoXZ(LOC, p[i], p[i + 1]))); x.fill(); }
    const d = x.getImageData(0, 0, M, M).data, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const w1 = (a, b) => { const [u, v] = q(a, b), i = Math.floor(u), j = Math.floor(v); return i >= 0 && j >= 0 && i < M && j < M && d[(j * M + i) * 4] > 100; }; W.mask = t; W.mb = [cx, cz, 3400, S]; W.wet = (a, b, r = 0) => Land.on ? Land.wet(a, b, r) : w1(a, b) || r > 0 && [[1, 0], [-1, 0], [0, 1], [0, -1], [.7, .7], [-.7, .7], [.7, -.7], [-.7, -.7]].some(([i, j]) => w1(a + i * r, b + j * r)); }
  { // wherever the road is over water it becomes a bridge
    T.bridges = []; let a = -1; for (let i = 0; i <= n; i++) { const w = i < n && W.wet(T.X[i], T.Z[i]); if (w && a < 0) a = i; if (!w && a >= 0) { if ((i - a) * T.ds > 18) T.bridges.push([a * T.ds - 3, i * T.ds + 3, LOC.brType || 'girder']); a = -1; } } }
  const onBr = (s, m = 0) => T.bridges.some(b => s > b[0] - m && s < b[1] + m), land = []; { let a = 0; for (const b of T.bridges) { land.push([a, b[0]]); a = b[1]; } land.push([a, T.len]); } const side = T.roads.slice(1);
  Metro.plan(T); Houses.plan(T); Streets.plan(T, W, inTun, onBr); Fix.wet = W.wet; Fix.plan(T, inTun, onBr); Tube.plan(T); Stunt.plan(T, inTun, onBr); if (Land.on) Land.make(T); Sea.plan(T);
  // concrete wall with painted corner sections, steel rail on top
  const wallK = new Uint8Array(T.nT); for (const [a, b] of T.ir) for (let c = a; c < b; c++) { let k = 0; for (let q = -18; q <= 6; q += 6) k = Math.max(k, Math.abs(T.K[T.ix(c - q)])); wallK[c] = k > .012 ? 1 : 0; }
  const wallC = c => { if (Land.on) { const s = c * T.ds; if (Land.zone('beach', s)) return [.33, .25, .16]; if (!wallK[c]) return onBr(s, 6) ? [.40, .35, .28] : [.36, .31, .245]; } if (wallK[c]) return Math.floor(c / 2) % 2 ? [.55, .05, .035] : [.62, .61, .58]; return [.30, .295, .28]; };
  for (const [a, b] of T.roads) strip([[WALL + .5, 0], [WALL + .34, .9], [WALL + .18, .92], [WALL + .12, .34], [WALL - .05, .16], [WALL - .05, 0]].reverse(), wallC, 0, a, b, true);
  if (!Land.on) for (const [a, b] of T.roads) strip([[WALL + .2, 1.04], [WALL + .16, 1.10], [WALL + .2, 1.16]], [.42, .43, .45], 0, a, b, true);
  side.forEach(([a, b], i) => { if (!Land.on || T.forks[i].town) strip([[WALL + .4, .12], [17.4, .12]], Land.on ? [.235, .205, .165] : [.15, .145, .14], 3, a, b, true); });
  if (Land.on) for (const z of Land.z) { if (z[0] === 'beach') continue; for (const [a, b] of z[1] < z[2] ? [[z[1], z[2]]] : [[z[1], T.len], [0, z[2]]]) strip([[WALL + .4, .14], [17.4, .16], [17.5, .0]], [.235, .205, .165], 3, a, b, true); } else for (const [a, b] of land) if (b - a > 4) strip([[WALL + .4, .14], [17.4, .16]], [.15, .145, .14], 3, a, b, true); if (!Land.on) for (const b of T.bridges) strip([[WALL + .4, .14], [WALL + 3.0, .16], [WALL + 3.0, -1.5], [WALL + 2.2, -1.7]], [.15, .145, .14], 3, b[0] - 1, b[1] + 1, true);
  for (const [a, b] of T.roads) for (let s = a + 2; s < b; s += 4) for (const g of [1, -1]) { if (Land.on || !T.cl(s, g * (WALL + .2), .1) || Fix.cut(s, g) || Tube.side(s, g)) continue; const p = T.pos(s, g * (WALL + .24)); pbox([p[0], 1.0, p[1]], [.03, .13, .03], p[2], [.3, .3, .32], 0, s, g * (WALL + .25)); }
  // tunnels: tiled bores, strip lights, portals; split ones get a dividing wall with a crash cushion
  for (const [t0, t1, sp, tag] of T.tuns) { if (tag !== 'sub') {
    strip([[11.6, 0], [11.6, 4.6], [10.6, 5.9], [sp ? .46 : 0, 6.2]], [1, 1, 1], 2, t0, t1, true); if (sp) strip([[.46, 6.2], [.46, 0]], [1, 1, 1], 2, t0, t1, true);
    for (let s = t0 + 8; s < t1 - 4; s += 16) for (const d of [-5.4, 5.4]) { const p = T.pos(s, d); pbox([p[0], 5.93, p[1]], [.15, .05, 1.1], p[2], (q => q === 0 || q === 3 ? [6.5, 3.4, 1.2] : q === 4 ? [2.6, 1.3, .45] : [.07, .06, .05])(Math.round((s - t0 - 8) / 16) % 5), 1, s, d); pbox([p[0], 5.99, p[1]], [.24, .05, 1.25], p[2], [.10, .10, .10], 0, s, d); }
    for (let s = t0 + 2; s < t1 - 2; s += 4) for (const g of [1, -1]) { if (Tube.side(s, g, 3)) continue; const p = T.pos(s, g * 11.38); pbox([p[0], 4.15, p[1]], [.09, .09, 2.02], p[2], [.22, .10, .06], 0, s, g * 11.3); pbox([p[0], 3.82, p[1]], [.05, .05, 2.02], p[2], [.20, .20, .19], 0, s, g * 11.3); if (Math.round((s - t0) / 4) % 6 === 1) { pbox([p[0], 2.6, p[1]], [.07, 1.6, .07], p[2], [.22, .10, .06], 0, s, g * 11.3); const q = T.pos(s + 1.2, g * 11.45); pbox([q[0], 2.2, q[1]], [.03, .30, .22], q[2], [.50, .05, .04], 0, s, g * 11.3); const e = T.pos(s + 6, g * 11.44); pbox([e[0], 2.5, e[1]], [.03, .14, .34], e[2], [.2, 2.2, .7], 1, s, g * 11.3); } } } // pipes, hydrants, exit signs
    for (const [s, o] of [[t0, -1], [t1, 1]]) { const p = T.pos(s, 0), C = LOC.portal || [.30, .285, .26]; pbox([p[0], 7.7, p[1]], [17.4, 1.6, .9], p[2], C, 0, s, 0); pbox([p[0], 9.45, p[1]], [17.8, .22, 1.2], p[2], V.mul(C, 1.15), 0, s, 0); pbox([p[0], 6.32, p[1]], [11.7, .16, 1.0], p[2], V.mul(C, .8), 0, s, 0); for (const g of [1, -1]) { const q = T.pos(s, g * 14.6); pbox([q[0], 3.1, q[1]], [2.95, 3.1, .95], q[2], C, 0, s, g * 14.6); const e = T.pos(s, g * 11.9); pbox([e[0], 3.1, e[1]], [.35, 3.1, 1.05], e[2], V.mul(C, 1.15), 0, s, g * 14); }
      if (sp) { const q = T.pos(s + o * .9, 0); pbox([q[0], .55, q[1]], [.46, .55, .9], q[2], [.62, .44, .02], 0, s, 0); for (let i = 0; i < 4; i++) { const e = T.pos(s + o * (.25 + i * .42), 0); pbox([e[0], .56, e[1]], [.475, .56, .10], e[2], [.015, .015, .015], 0, s, 0); } const w = T.pos(s, 0); pbox([w[0], 3.1, w[1]], [.46, 3.1, .9], w[2], C, 0, s, 0); } }
    { const a = Math.round(t0 / T.ds), b = Math.round(t1 / T.ds); for (let i = a; i < b; i += 4) { const p = T.pos((i + 2) * T.ds, 0); pbox([p[0], 8.9, p[1]], [17.4, .5, 4.6], p[2], [.11, .11, .105], 0, i * T.ds, 0); } } }
  const FINE = [], small = f => { const a = pi.length; f(); FINE.push([a, pi.length]); }; kit_.small = small; small(() => Drains.build(T, strip, pbox, pv, pi, onBr));
  // street lamps
  const glow = []; W.lamps = [];
  for (let i = 0; i < Math.floor(T.tl / LS); i++) {
    const s = (i + .5) * LS, g = i % 2 ? 1 : -1; const lq = T.pos(s, g * 10); if (i >= NL && !T.br(s) || inTun(s) || !T.cl(s, g * 11.6, .6) || Metro.near(lq[0], lq[1]) < 6) { W.lamps.push(null); continue; } const b = T.pos(s, g * 11.6), h = T.pos(s, g * 8.2), m = T.pos(s, g * 9.9), c = lampRGB(i);
    if (Beach.open(s, g, 3) || Land.on && Monu.GATES.some(q => Math.abs(q[0] - s) < 6)) { W.lamps.push(null); continue; }
    if (Land.on) { const I = [.030, .060, .050], q = T.pos(s, g * 11.75), x = (y, w, hh, col, k = 0, u = 0) => pbox([q[0], y, q[1]], [w, hh, w], b[2] + u, col, k, s, g * (k ? 5 : 11.6)); x(.35, .17, .35, I); x(.78, .12, .08, I); x(2.1, .055, 1.4, I); x(3.5, .10, .06, I); x(3.62, .20, .05, I); x(3.95, .13, .28, V.mul(c, 9 / LOC.lampK), 1); for (const [e, f] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const o = [q[0] + Math.cos(b[2]) * e * .17 + Math.sin(b[2]) * f * .17, 3.95, q[1] - Math.sin(b[2]) * e * .17 + Math.cos(b[2]) * f * .17]; pbox(o, [.018, .30, .018], b[2], I, 0, s, g * 11.6); } x(4.28, .25, .04, I); x(4.38, .16, .07, I); x(4.5, .06, .08, I); glow.push(q[0], 3.95, q[1], 1.5, c[0] * 1.3, c[1] * 1.3, c[2] * 1.3, 0); W.lamps.push({ p: [h[0], LAMP_H, h[1]], c }); continue; }
    pbox([b[0], 4.4, b[1]], [.075, 4.4, .075], b[2], [.09, .09, .10], 0, s, g * 11.6); pbox([b[0], .6, b[1]], [.14, .6, .14], b[2], [.09, .09, .10], 0, s, g * 11.6);
    pbox([m[0], 8.82, m[1]], [1.75, .05, .05], m[2], [.09, .09, .10], 0, s, g * 10); pbox([h[0], 8.8, h[1]], [.42, .07, .16], h[2], [.1, .1, .11], 0, s, g * 8); pbox([h[0], 8.71, h[1]], [.36, .02, .12], h[2], V.mul(c, 42 / LOC.lampK), 1, s, g * 5);
    glow.push(h[0], 8.65, h[1], 2.8, c[0] * 2.1, c[1] * 2.1, c[2] * 2.1, 0); W.lamps.push({ p: [h[0], LAMP_H, h[1]], c });
  }
  // signs
  const sd = [], si = []; let sn = 0, board = 0;
  const signQ = (a, b, c, d, uv, e) => { const id = Math.floor(R() * 999) + .5; [[a, uv[0], uv[3]], [b, uv[2], uv[3]], [c, uv[2], uv[1]], [d, uv[0], uv[1]]].forEach(([p, u, v]) => sd.push(...p, u, v, e, id, board)); si.push(sn, sn + 1, sn + 2, sn, sn + 2, sn + 3); sn += 4; };
  const wideUV = i => [(i % 4) * .25 + .001, (i >> 2) / 8 + .001, (i % 4) * .25 + .249, (i >> 2) / 8 + 1 / 8 - .001], tallUV = i => [i / 16 + .0005, 3 / 4 + .001, (i + 1) / 16 - .0005, .999];
  // panel centred at track (s,d), facing oncoming traffic (across) or the road (along)
  const across = (s, d, y, w, h, uv, e, two) => { const a = T.pos(s, d + w / 2), b = T.pos(s, d - w / 2); signQ([a[0], y - h / 2, a[1]], [b[0], y - h / 2, b[1]], [b[0], y + h / 2, b[1]], [a[0], y + h / 2, a[1]], uv, e); if (two) { const q = T.pos(s + .22, d + w / 2), r = T.pos(s + .22, d - w / 2); signQ([r[0], y - h / 2, r[1]], [q[0], y - h / 2, q[1]], [q[0], y + h / 2, q[1]], [r[0], y + h / 2, r[1]], uv, e); } };
  const along = (s, d, y, w, h, uv, e, tilt = 0) => { const g = Math.sign(d), a = T.pos(s - g * w / 2, d), b = T.pos(s + g * w / 2, d), a2 = T.pos(s - g * w / 2, d + g * tilt), b2 = T.pos(s + g * w / 2, d + g * tilt); signQ([a[0], y - h / 2, a[1]], [b[0], y - h / 2, b[1]], [b2[0], y + h / 2, b2[1]], [a2[0], y + h / 2, a2[1]], uv, e); };
  Streets.sign = (a, b, y0, y1, uv) => signQ([a[0], y0, a[2]], [b[0], y0, b[2]], [b[0], y1, b[2]], [a[0], y1, a[2]], uv, 1.1);
  // gantries
  const gantry = (s, cells, e, w) => { for (const g of [1, -1]) { const p = T.pos(s, g * 11.4); pbox([p[0], 3.9, p[1]], [.16, 3.9, .16], p[2], [.2, .2, .21], 0, s, g * 11.4); } const p = T.pos(s, 0); for (const y of [6.2, 7.7]) pbox([p[0], y, p[1]], [11.5, .08, .08], p[2], [.2, .2, .21], 0, s, 0); cells.forEach(([d, c]) => { const q = T.pos(s + .05, d); pbox([q[0], 6.95, q[1]], [w / 2 + .06, w / 4 + .06, .07], q[2], [.05, .05, .05], 0, s, d); across(s - .06, d, 6.95, w, w / 2, wideUV(c), e, false); }); };
  gantry(.5, [[0, 12], [5.6, 9], [-5.6, 11]], 2.2, 4.2);
  for (const f of T.forks) { const s = f.sa - 26, g = f.side; if (!inTun(s) && !onBr(s, 4)) gantry(s, [[g * 5.2, f.name], [-g * 5.2, f.main]], 1.5, 4.8); }
  for (const [s, a, b] of T.forks.length ? [] : Land.on ? [[640, 3, 4], [T.len * .40, 4, 3], [T.len * .80, 13, 14]] : [[640, 13, 14], [T.len * .62, 14, 13], [T.len * .86, 13, 14]]) if (!inTun(s)) gantry(s, [[5.2, a], [-5.2, b]], .9, 4.6);
  if (!Land.on) for (const [a, b] of T.roads) for (let s = a + 14; s < b; s += 22) for (const g of [1, -1]) { if (T.other(s) !== null || Fix.at(s, g, 4)) continue; const k = Math.abs(T.at(s).k); if (k > .006 || inTun(s) || R() < .25) continue; board = g * s; along(s, g * (WALL + .045), .60, 3.0, .50, (u => [u[0], u[1] + .055, u[2], u[3] - .055])(wideUV([8, 9, 10, 11][Math.floor(R() * 4)])), .20, .05); board = 0; }
  // modelling kit for landmarks, trees and street furniture
  const keep = [], tri = (a, b, c, col, k, s = 0) => { const m = V.norm(V.cross(V.sub(b, a), V.sub(c, a))), i = pn; for (const q of [a, b, c]) pv(q, m, col, k, s, 0); pi.push(i, i + 1, i + 2); };
  const kit = { small: f => small(f), tri, glow: (x, y, z, r, c) => glow.push(x, y, z, r, ...c, 0), box: (c, h, y, col, k) => pbox(c, h, y, col, k, 0, 0), free: (x, z, r) => { for (const [a, b] of T.ir) for (let i = a; i < b; i += 4) if ((T.X[i] - x) ** 2 + (T.Z[i] - z) ** 2 < (r + 9) ** 2) return false; keep.push([x, z, r]); return true; },
    panel(a, b, c, d, uv, col, k, den) { const m = V.norm(V.cross(V.sub(b, a), V.sub(c, a))), i = pn; [a, b, c, d].forEach((q, j) => pv(q, m, col, k === 6 ? 5.5 + (den || .5) : k, uv ? uv[j][0] : 0, uv ? uv[j][1] : 0)); pi.push(i, i + 1, i + 2, i, i + 2, i + 3); },
    face(a, b, h, w, col, den) { this.panel(a, b, [b[0], h, b[2]], [a[0], h, a[2]], [[0, 0], [w, 0], [w, h], [0, h]], col, 6, den); },
    beam(a, b, r, col, k, flat = 1, s = 0, d = 0) { const u = V.norm(V.sub(b, a)), t = Math.abs(u[1]) > .9 ? [1, 0, 0] : [0, 1, 0], x = V.norm(V.cross(u, t)), y = V.cross(x, u), P = (c, i) => V.add(c, V.add(V.mul(x, [1, 1, -1, -1][i] * r), V.mul(y, [1, -1, -1, 1][i] * r * flat))); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, q = [P(a, i), P(b, i), P(b, j), P(a, j)], m = V.norm(V.add(V.sub(P(a, i), a), V.sub(P(a, j), a))), v = pn; for (const p of q) pv(p, m, col, k, s, d); pi.push(v, v + 1, v + 2, v, v + 2, v + 3); } },
    surf(nu, nv, f, col, k, s = 0, d = 0, c) { const b = pn; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const p = f(i / nu, j / nv), e = .003, a = V.sub(f(Math.min(1, i / nu + e), j / nv), f(Math.max(0, i / nu - e), j / nv)), g = V.sub(f(i / nu, j / nv + e), f(i / nu, j / nv - e)); let m = V.norm(V.cross(g, a)); if (i === 0) m = [0, 1, 0]; if (i === nu) m = [0, -1, 0]; pv(p, m, col, k, s, d); } for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = b + i * (nv + 1) + j, e = a + nv + 1; pi.push(a, e, a + 1, e, e + 1, a + 1); } },
    ball(c, r, col, k, q = 6, s = 0, d = 0, nz = 0) { this.surf(q, q * 2, (u, v) => { const a = u * Math.PI, b = v * 2 * Math.PI, w = 1 + nz * (Math.sin(b * 3 + c[0]) * .5 + Math.sin(a * 5 + b * 2 + c[2]) * .5); return [c[0] + r[0] * w * Math.sin(a) * Math.cos(b), c[1] + r[1] * w * Math.cos(a), c[2] + r[2] * w * Math.sin(a) * Math.sin(b)]; }, col, k, s, d); } };
  if (!Land.on) for (const b of T.bridges) Bridges.build(kit, T, b, strip);
  for (const l of Metro.lines) for (let s = -10; s < l.len + 20; s += 8) { const a = Metro.at(l, s); const o = s < 0 ? s : s > l.len ? s - l.len : 0; keep.push([a[0] + Math.sin(a[2]) * o, a[1] + Math.cos(a[2]) * o, Math.abs(s - l.st * l.len) < 38 ? 10.5 : o ? 9 : 5]); }
  if (LANDMARKS[CITY]) LANDMARKS[CITY](kit, (lo, la) => geoXZ(LOC, lo, la), T);
  if (CITY === 'singapore') for (const [a, b, r] of [[103.86315, 1.28995, 46], [103.8555, 1.2894, 75], [103.8531, 1.28595, 42], [103.8608, 1.2835, 190], [103.8593, 1.2863, 60], [103.8637, 1.2820, 90]]) keep.push([...geoXZ(LOC, a, b), r]);
  if (CITY === 'vegas') for (const [a, b, r] of [[-115.1618, 36.1209, 84], [-115.1683, 36.1176, 60], [-115.17085, 36.1125, 48], [-115.17215, 36.1121, 22], [-115.1765, 36.1128, 160], [-115.17075, 36.1215, 14]]) keep.push([...geoXZ(LOC, a, b), r]);
  const palm = (x, z, s, d, h) => { const lean = (R() - .5) * 1.2; let p = [x, 0, z]; for (let i = 1; i <= 3; i++) { const q = [x + lean * (i / 3) ** 2, h * i / 3, z + lean * .6 * (i / 3) ** 2]; kit.beam(p, q, .20 - i * .025, [.20, .15, .10], 8, 1, s, d); p = q; } const N = 11; for (let i = 0; i < N; i++) { const a = i / N * 6.283 + R() * .3, L = 2.6 + R() * .8, up = .5 + R() * .7; let e = p; for (let j = 1; j <= 3; j++) { const t = j / 3, q = [p[0] + Math.cos(a) * L * t, p[1] + up * Math.sin(t * 2.4) * 1.2 - t * t * 1.9, p[2] + Math.sin(a) * L * t], w = .34 * (j === 3 ? .4 : 1), w0 = j === 1 ? .12 : .34, n0 = [-Math.sin(a), 0, Math.cos(a)], A = V.add(e, V.mul(n0, w0)), B = V.add(e, V.mul(n0, -w0)), C = V.add(q, V.mul(n0, -w)), D = V.add(q, V.mul(n0, w)), v = pn; for (const o of [A, B, C, D]) pv(o, [0, .8, .2], [.09, .20, .06], 8, s, d); pi.push(v, v + 1, v + 2, v, v + 2, v + 3); e = q; } } };
  if (LOC.trees === 'palm') for (let s = 8; s < T.len - 6; s += 13) for (const g of [1, -1]) { if (R() > LOC.treeP || onBr(s, 14) || inTun(s) || inTun(s + 5)) continue; const q = s + R() * 5, d = g * (14.0 + R() * .8), p = T.pos(q, d); palm(p[0], p[1], q, d, 8 + R() * 4); }
  if (LOC.parked === 'cng') for (let s = 30; s < T.len - 20; s += 14 + R() * 46) { // parked green auto-rickshaws
    const g = R() < .5 ? 1 : -1, d = g * 12.9, p = T.pos(s, d), y = p[2] + (g < 0 ? Math.PI : 0), ch = Math.cos(y), sh = Math.sin(y), w = (a, b, c) => [p[0] + c * sh + a * ch, b + .15, p[1] + c * ch - a * sh], G = [.02, .20, .07]; if (Math.abs(T.at(s).k) > .01 || onBr(s, 8) || inTun(s)) continue; const bx = (c, h, col, k = 0) => pbox(w(...c), h, y, col, k, s, d);
    bx([0, .62, -.35], [.62, .32, .85], G); bx([0, 1.02, -1.05], [.60, .42, .12], G); bx([0, 1.62, -.25], [.64, .05, .98], [.02, .02, .022]); for (const a of [-.6, .6]) { bx([a, 1.25, .62], [.03, .38, .03], G); bx([a, 1.25, -.5], [.02, .34, .3], [.02, .10, .04]); } kit.panel(w(-.58, .34, .6), w(.58, .34, .6), w(.30, .95, 1.12), w(-.30, .95, 1.12), 0, [.03, .30, .10], 0); kit.panel(w(-.55, 1.0, .78), w(.55, 1.0, .78), w(.55, 1.6, .66), w(-.55, 1.6, .66), 0, [.05, .06, .07], 0); bx([0, .72, 1.02], [.26, .26, .16], G); for (const a of [-.2, .2]) bx([a, .82, 1.19], [.07, .07, .02], [.8, .75, .5]); for (const [a, c] of [[0, .98], [-.56, -.75], [.56, -.75]]) bx([a, .24, c], [.06, .22, .22], [.015, .015, .015]); }
  if (LOC.neon) for (let s = 70; s < T.len - 60; s += 62 + R() * 40) { // roadside marquee signs
    const g = R() < .5 ? 1 : -1, d = g * 19.2, p = T.pos(s, d); if (Math.abs(T.at(s).k) > .004) continue; const c = [[3, .5, .4], [3, 2, .5], [.4, 1.4, 3], [2.6, .5, 2.4]][Math.floor(R() * 4)], w = 8, y = 13.5, k = Math.floor(R() * 8); for (const o of [-2.6, 2.6]) pbox([p[0] + Math.cos(p[2]) * o, 4.6, p[1] - Math.sin(p[2]) * o], [.22, 4.6, .22], p[2], [.2, .2, .22], 0, s, d); pbox([p[0], y, p[1]], [w / 2 + .25, w / 4 + .25, .3], p[2], [.05, .05, .05], 0, s, d); for (const e of [1, -1]) pbox([p[0], y + e * (w / 4 + .4), p[1]], [w / 2 + .4, .1, .35], p[2], c, 1, s, d); across(s - .34, d, y, w, w / 2, wideUV(k), 2.3, false); const q = T.pos(s, d); pbox([q[0], 9.2, q[1]], [w / 2 - .6, .9, .22], p[2], V.mul(c, .5), 1, s, d); keep.push([p[0], p[1], 5]); }
  // buildings
  const plots = Plots.make(kit), bd = plots.big, rects = [], open = (LOC.open || []).map(o => [...geoXZ(LOC, o[0], o[1]), ...geoXZ(LOC, o[2], o[3]), o[4]]); const clear = (x, z, r) => { for (const [a, b] of T.ir) for (let i = a; i < b; i += 3) if ((T.X[i] - x) ** 2 + (T.Z[i] - z) ** 2 < r * r) return false; return true; };
  const corners = q => [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => [q.x + Math.sin(q.h) * q.hx * a + Math.cos(q.h) * q.hz * b, q.z + Math.cos(q.h) * q.hx * a - Math.sin(q.h) * q.hz * b]);
  const hit = (p, q) => { if ((p.x - q.x) ** 2 + (p.z - q.z) ** 2 > (p.r + q.r) ** 2) return false; for (const t of [p, q]) for (const a of [[Math.sin(t.h), Math.cos(t.h)], [Math.cos(t.h), -Math.sin(t.h)]]) { let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const c of p.c) { const v = c[0] * a[0] + c[1] * a[1]; a0 = Math.min(a0, v); a1 = Math.max(a1, v); } for (const c of q.c) { const v = c[0] * a[0] + c[1] * a[1]; b0 = Math.min(b0, v); b1 = Math.max(b1, v); } if (a1 < b0 + .1 || b1 < a0 + .1) return false; } return true; };
  const tryB = (x, z, h, hx, hz, H, s, d, min) => { for (const [a, b, c, e, r] of open) { const ux = c - a, uz = e - b, t = clamp(((x - a) * ux + (z - b) * uz) / (ux * ux + uz * uz), 0, 1); if ((a + ux * t - x) ** 2 + (b + uz * t - z) ** 2 < (r + Math.min(hx, hz)) ** 2) return false; } for (const [a, b, r] of keep) if ((a - x) ** 2 + (b - z) ** 2 < (r + Math.max(hx, hz)) ** 2) return false; const q = { x, z, h, hx, hz, r: Math.hypot(hx, hz) }; q.c = corners(q); if (Grand.list.some(o => hit(q, o.box))) Grand.cut = 1; for (const c of q.c.concat([[x, z]], q.c.map((c, i) => [(c[0] + q.c[(i + 1) % 4][0]) / 2, (c[1] + q.c[(i + 1) % 4][1]) / 2]))) if (!clear(c[0], c[1], min)) return false; for (const o of rects) if (hit(q, o)) return false; rects.push(q); plots.plot(x, z, h, s, hx, hz, H, R(), Math.floor(R() * 4), d); return true; };
  const mark = () => [bd.length, plots.det.length, pi.length, FINE.length, glow.length, sd.length, si.length, sn, Garages.cars.length, Garages.doors.length, Foliage.items.length], undo = m => { bd.length = m[0]; plots.det.length = m[1]; pi.length = m[2]; FINE.length = m[3]; glow.length = m[4]; sd.length = m[5]; si.length = m[6]; sn = m[7]; Garages.cars.length = m[8]; Garages.doors.length = m[9]; Foliage.items.length = m[10]; };
  Grand.plan(T, corners); Streets.reserve(T, rects, corners); Fix.reserve(T, rects, corners); Tube.reserve(T, rects, corners);
  if (!Land.on) for (const [r0, r1] of T.roads) for (const g of [1, -1]) { let s = r0 + 3; while (s < r1 - 8) { const mk = mark(); Grand.cut = 0; let vt, p_; const hx = LOC.bw[0] + R() * LOC.bw[1], hz = 8 + R() * 7; let ok = false; const bk = LOC.back && R() < .6 ? LOC.back + R() * 14 : 0; if (s + hx < r1 + 4 && R() >= (LOC.gap || 0)) { const p = T.pos(s + hx, g * (17.6 + bk + hz)); const H = LOC.bh(p[0], p[1], R); p_ = p; vt = Houses.in(s + hx); Houses.on = vt; ok = !W.wet(p[0], p[1], Math.max(hx, hz)) && tryB(p[0], p[1], p[2], hx, hz, H, s + hx, g * (17.6 + bk + hz), 17); Houses.on = 0;
        if (ok && !vt && !inTun(s + hx) && !inTun(s) && !inTun(s + 2 * hx)) { const r = R(); if (r < (LOC.neon ? .9 : .62)) { const k = Math.floor(R() * 16), h = 5 + R() * 3.5, y = 5.4 + h / 2 + R() * 2; across(s + 1 + R() * hx, g * 15.9, y, h / 4, h, tallUV(k), 2.0 + R(), true); } if (r > .42 && H > 16) { const w = Math.min(hx * 1.7, 12), k = (q => q === 3 || q === 4 ? q + 2 : q)(Math.floor(R() * 12)); along(s + hx, g * (17.5 + bk), r > .85 ? 13 : 7.2, w, w / 2 * .999, wideUV(k), r > .85 ? 2.4 : 1.6); } } } if ((Grand.cut || vt && Grand.list.length) && ok) { undo(mk); if (!Grand.cut) Grand.rows.push({ x: p_[0], z: p_[1], h: p_[2], hx, hz, g }); } s += ok ? hx * 2 + .3 + (R() < .12 ? 6 : 0) : 3; } }
  if (!Land.on) small(() => Grime.build(T, kit, pbox)); Streets.build(T, kit, tryB, R, across, wideUV, glow); Routes.islands(T, kit); Fix.build(kit, T); Tube.build(kit, T); Stunt.build(kit, T); Riv.build(T); Leap.clear();
  if (!Land.on) for (let i = 0; i < Math.min(3600, 900 * T.len / 3000); i++) { const s = R() * T.len, g = R() < .5 ? 1 : -1, d = g * (54 + R() * (LOC.geo ? 300 : 170)), p = T.pos(s, d); const a = 10 + R() * 9, b = 10 + R() * 9; const mk = mark(); Grand.cut = 0; if (!W.wet(p[0], p[1], Math.max(a, b)) && tryB(p[0], p[1], p[2], a, b, Math.max(LOC.bh(p[0], p[1], R), LOC.ring[0] + R() * R() * LOC.ring[1]), 99999, d, 38) && Grand.cut) undo(mk); }
  if (LOC.trees === 'rain') small(() => Green.place(T, W, kit, rects, pbox, inTun, onBr)); Grand.build(T); for (const [p, r, c] of Grand.gl || []) glow.push(...p, r, ...c, 0);
  { const d = [], ix = []; let k = 0; for (const [N, u, v] of [[[1, 0, 0], [0, 0, 1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [1, 0, 0], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, 1]]]) { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = [0, 1, 2].map(i => N[i] + u[i] * a + v[i] * b); d.push(p[0], N[1] ? 1 : (p[1] + 1) / 2, p[2], ...N); } ix.push(k, k + 1, k + 2, k, k + 2, k + 3); k += 4; }
    W.bld = mesh([3, 3], d, ix, { sizes: [4, 4, 3], data: bd }); W.det = Plots.chunk(plots.det).map((c, i, A) => c.length ? Object.assign(mesh([3, 3], d, ix, { sizes: [4, 4, 3], data: c }), { at: T.pos((i + .5) / A.length * T.tl, 0) }) : null).filter(Boolean); }
  const cells = new Map(); let fr = 0; FINE.sort((a, b) => a[0] - b[0]); for (let i = 0; i < pi.length; i += 3) { while (fr < FINE.length && i >= FINE[fr][1]) fr++; const fine = fr < FINE.length && i >= FINE[fr][0] ? 1 : 0; const a = pi[i] * 12, b = pi[i + 1] * 12, c = pi[i + 2] * 12, x = (pd[a] + pd[b] + pd[c]) / 3, z = (pd[a + 2] + pd[b + 2] + pd[c + 2]) / 3, k = fine + ',' + Math.round(x / 130) + ',' + Math.round(z / 130); let q = cells.get(k); if (!q) cells.set(k, q = { x: Math.round(x / 130) * 130, z: Math.round(z / 130) * 130, r: 92, top: 0, fine, ix: [] }); q.ix.push(pi[i], pi[i + 1], pi[i + 2]); q.top = Math.max(q.top, pd[a + 1], pd[b + 1], pd[c + 1]); }
  const sorted = new Uint32Array(pi.length); let at = 0; W.cells = []; for (const q of [...cells.values()].sort((a, b) => a.fine - b.fine)) { sorted.set(q.ix, at); W.cells.push({ x: q.x, z: q.z, r: q.r, top: q.top, fine: q.fine, i0: at, n: q.ix.length }); at += q.ix.length; }
  W.prop = packed(pd, pn, sorted); W.near = (x, z, R, m) => { gl.bindVertexArray(W.prop.vao); const pl = m ? [[1, 0], [-1, 0], [1, 1], [-1, 1]].map(([g, i]) => { const q = [0, 4, 8, 12].map(j => m[j + 3] + g * m[j + i]), l = Math.hypot(q[0], q[1], q[2]) || 1; return q.map(v => v / l); }) : []; const sees = c => { const h0 = c.top / 2, r = Math.hypot(c.r, h0 + 8 + (Land.on ? 14 : 0)), h = h0 + (c.lh ??= Land.h(c.x, c.z)); for (const p of pl) if (p[0] * c.x + p[1] * h + p[2] * c.z + p[3] < -r) return false; return true; }; let a = -1, b = 0; const go = () => { if (a >= 0) gl.drawElements(gl.TRIANGLES, b - a, gl.UNSIGNED_INT, a * 4); a = -1; }; for (const c of W.cells) { const d = Math.hypot(c.x - x, c.z - z) - c.r; if ((d < (c.fine ? Math.min(R, 150) : R) || !c.fine && c.top > 20 && d < R * 6) && sees(c)) { if (a < 0) a = c.i0; b = c.i0 + c.n; } else go(); } go(); }; W.sign = mesh([3, 4, 1], sd, si); W.wallC = s => wallC(T.ix(Math.round(s / T.ds)));
  W.glow = mesh([2], [-1, -1, 1, -1, 1, 1, -1, 1], [0, 1, 2, 0, 2, 3], { sizes: [4, 4], data: glow });
  W.free = () => { for (const m of [W.road, W.ground, W.bld, W.prop, W.sign, W.glow, ...W.det]) { gl.deleteVertexArray(m.vao); gl.deleteBuffer(m.vb); gl.deleteBuffer(m.eb); if (m.ib) gl.deleteBuffer(m.ib); } gl.deleteTexture(W.mask); };
  W.stats = { buildings: bd.length / 11, details: plots.det.length / 11, signs: sn / 4, props: pn };
  return W;
}
