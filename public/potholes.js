// Potholes: broken edges, loose stone and real depth (traced per pixel), water after rain, and wheels that drop into them
'use strict';
const Pits = {
  list: [], map: new Map(), m: null,
  build(T, inTun, onBr) {
    if (this.m) { gl.deleteVertexArray(this.m.vao); gl.deleteBuffer(this.m.vb); gl.deleteBuffer(this.m.eb); } this.list = []; this.map = new Map(); const r = rng(6161), d = [], ix = []; let n = 0;
    const gap = t => [78, 17, 105, 90, 105, 30, 1e9][t] * (Land.on ? 4.5 : 1) || 90, add = (s, o, R, D) => { if (Math.abs(o) > HW - R - .5 || Tube.rail(s, o, 2.4 + R) || o > -.6 && Stunt.at(s, 12, 4)) return; const q = { s, d: o, R, e: .62 + r() * .38, a: r() * 6.283, D, k: r() }; this.list.push(q); for (const b of [-1, 0, 1]) { const k = Math.floor((s + b * 2) / 8); if (!this.map.has(k)) this.map.set(k, []); if (!this.map.get(k).includes(q)) this.map.get(k).push(q); }
      const p = T.pos(s, o), c = Math.cos(q.a), z = Math.sin(q.a), g = R * 1.95; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const x = u * g, y = v * g * q.e; d.push(p[0] + x * c + y * z, p[1] - x * z + y * c, u * 1.95, v * 1.95, s, o, q.a, R, q.k, q.e, D, 0); } ix.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4; };
    for (const [a, b] of T.roads) { let s = a + (a ? 20 : 90); while (s < b - 20) { const tn = inTun(s), t = Sky.type(s), G = onBr(s) ? 260 : tn ? 42 : gap(t); s += G * (.35 + r() * 1.3); if (s > b - 20 || T.other(T.mod(s)) !== null && T.br(s)) continue; // worn where the tyres run
        const lane = (Math.floor(r() * 4) - 1.5) * 5.0, o = lane + (r() < .5 ? -.85 : .85) + (r() - .5) * .9, R = .30 + Math.pow(r(), 1.7) * .95; add(s, o, R, .05 + R * .085); if (r() < .42) for (let i = 0, m = 1 + Math.floor(r() * 3); i < m; i++) add(s + (r() - .5) * 2.6, o + (r() - .5) * 1.5, .14 + r() * .20, .035 + r() * .02); } }
    // broken stretches: the road has given way across most of its width, with one way through
    for (const [a, b] of T.roads) { let s = a + (a ? 260 : 520) + r() * 300; while (s < b - 90 && !Land.on) { if (!inTun(s) && !inTun(s + 40) && !onBr(s) && !onBr(s + 40) && T.other(T.mod(s)) === null && T.other(T.mod(s + 40)) === null && Math.abs(T.at(s).k) < .014) { const free = [-7, -2.2, 2.2, 7][Math.floor(r() * 4)]; for (let i = 0, m = 22 + Math.floor(r() * 8); i < m; i++) { const o = -8.8 + r() * 17.6, R = .55 + r() * r() * .85; if (Math.abs(o - free) < R + 1.55) continue; add(s + r() * 36, o, R, .07 + R * .085); } s += 380; } s += 260 + r() * 420; } }
    this.m = n ? mesh([4, 4, 4], d, ix) : null;
  },
  draw(vp, eye, mode) { if (!this.m || mode !== 0) return; gl.enable(gl.BLEND); gl.depthMask(false); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -3); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); common(P.pit, vp, eye, mode); setCars(); U.tex('uRefl', RT.refl.tex, 1); U.v2('uRes', RT.w, RT.h); draw(this.m); gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.BLEND); gl.depthMask(true); },
  ahead(me, want) { const u = me.u, K = Math.floor((me.s + Math.max(9, u * .75)) / 8); let b = null, m = 9; for (const k of [K, K + 1, K + 2]) for (const q of this.map.get(k) || []) { if (q.R < .5) continue; const g = Math.abs(q.d - want) - q.R - .95; if (g < 0 && Math.abs(q.s - me.s) > 5 && q.s > me.s && q.s - me.s < 9 + u * 1.1 && q.s - me.s < m * 99) { b = q; m = (q.s - me.s) / 99; } } return b; },
  // each wheel that rolls into one drops, kicks the body and climbs out again
  feel(c, dt) {
    if (c.pl > .0005) { const q = c.pl * (1 - Math.exp(-1 / 60 * 11)); c.pl -= q; c.u *= 1 - q; if (c === player || c.wild_) for (let w = 0; w < 4; w++) c.w[w] *= 1 - q; } const sp = c.u; if (Math.abs(sp) < 1 || c.tum || c.rig || c.van || c.y > .05 || c.air) return; const L = this.map.get(Math.floor(c.s / 8)); c.pit = c.pit || [0, 0, 0, 0]; if (!L) { c.pit.fill(0); return; } const a = c.h - (c.th ?? c.h), ca = Math.cos(a), sa = Math.sin(a), M = c.M;
    for (let i = 0; i < 4; i++) { const px = i < 2 ? M.axF : M.axR, py = (i % 2 ? -1 : 1) * (i < 2 ? M.trF : M.trR), s = c.s + px * ca - py * sa, d = c.d + px * sa + py * ca; let dep = 0; for (const q of L) { const st = Math.abs(sp) * dt * .5, ds = Math.max(0, Math.abs(q.s - s) - st), f = Math.hypot(ds, q.d - d) / (q.R + .08); if (f < 1) dep = Math.max(dep, q.D * (1 - f * f * .6)); }
      if (dep && c.lift) c.lift[i] = -dep * .62; if (dep && !c.pit[i]) { const k = clamp(dep / .11, .15, 1.25) * clamp(Math.abs(sp) / 20, .2, 1.3), g = i % 2 ? -1 : 1, big = clamp((dep - .05) / .07, 0, 1) * clamp((Math.abs(sp) - 9) / 22, 0, 1.2), lo = 1 - .010 * k - .048 * big; c.vp += (i < 2 ? .40 : -.34) * k; c.vr += g * .34 * k; c.pl = Math.min(.16, (c.pl || 0) + 1 - lo); if (c === player || c.wild_) { c.r += g * (.035 * k + .075 * big) * Math.sign(sp); } if (game.state === 'race' && game.set.dmgm && big > .1) c.dm.hp = Math.max(Math.min(.175, c.dm.hp), c.dm.hp - .0026 * big); if (big > .45 && Math.hypot(c.x - player.x, c.z - player.z) < 60) { const L_ = Sky.day ? 1 : .4; for (let j = 0; j < 4; j++) if (game.puffs.length < 220) game.puffs.push({ p: [c.x + Math.sin(c.h) * px + Math.cos(c.h) * py, .12, c.z + Math.cos(c.h) * px - Math.sin(c.h) * py], v: [(Math.random() - .5) * 3 + Math.sin(c.h) * sp * .3, 1 + Math.random(), (Math.random() - .5) * 3 + Math.cos(c.h) * sp * .3], r: .12, g: 1.2, c: [.17, .15, .12].map(x => x * L_), a: .30, l: .8 }); Damage.spray(c, c.x + Math.sin(c.h) * px, c.z + Math.cos(c.h) * px, 5, [.06, .058, .055], 0, 0, 3); } if (c === player) { game.shake = Math.max(game.shake, .42 * k + .35 * big); Sound.thud(1.6 + 4.2 * k + 3 * big); Barrier.rumble(Math.min(1, .5 * k + .4 * big), 110); if (big > .5 && Math.abs(sp) > 22 && hintT <= 0) hint('Pothole!', .7); } } else if (!dep && c.pit[i]) c.vp -= (i < 2 ? .16 : -.14) * Math.min(1, Math.abs(sp) / 16); c.pit[i] = dep; }
  }
};
SH.pit = [`layout(location=0) in vec4 a; layout(location=1) in vec4 b; layout(location=2) in vec4 c; uniform mat4 uVP; out vec3 P; out vec2 Q; flat out vec4 B,K; void main(){P=vec3(a.x,.002,a.y);Q=a.zw;B=b;K=c;gl_Position=uVP*vec4(P,1);}`,
G_COMMON + `in vec3 P; in vec2 Q; flat in vec4 B,K; out vec4 O; uniform sampler2D uRefl; uniform vec2 uRes; uniform vec4 uCar[8]; uniform float uCY[8]; uniform int uCarN;

#ifdef LITE
const int MS=4;
#else
const int MS=9;
#endif
float rad(vec2 q){float a=atan(q.y,q.x),k=K.x*40.,n=textureLod(uNoise,q*.21+K.x*3.1,0.).b;return length(q)/(.80+.15*sin(a*2.+k)+.11*sin(a*3.+k*1.7)+.09*abs(sin(a*2.5+k*2.3))+.07*sin(a*7.+k)+.05*sin(a*13.-k)+.42*(n-.5));}
float dep(vec2 q){float r=rad(q),b=textureLod(uNoise,q*.17*(B.w+.3)+K.x*5.7,0.).b;return smoothstep(1.,.91,r)*.46+smoothstep(.80,.64,r+(b-.5)*.55)*(.40+.34*(b-.3));}
void main(){vec3 V=normalize(uCam-P);float c=cos(B.z),s=sin(B.z);vec2 q=Q;float Z=K.z*1.75;vec2 dr=-vec2(V.x*c-V.z*s,(V.x*s+V.z*c)/K.y)/max(V.y,.09)/B.w*Z;
  float t=0.,h=dep(q);for(int i=1;i<=MS;i++){if(h<=t)break;t=float(i)/float(MS);h=dep(q+dr*t);}t=min(t,max(h,t-.11));q+=dr*t;
  float r=rad(q),in_=smoothstep(1.03,.95,r),e=.05,h0=dep(q);vec2 g=vec2(dep(q+vec2(e,0.))-h0,dep(q+vec2(0.,e))-h0)/e*Z/B.w;vec3 nl=normalize(vec3(g.x,1.,g.y));vec3 N=normalize(vec3(nl.x*c+nl.z*s,nl.y,-nl.x*s+nl.z*c));
  vec2 w=P.xz+vec2(dr.x*c+dr.y*s,-dr.x*s+dr.y*c)*t*B.w;vec2 w2=mat2(.79,.61,-.61,.79)*w;vec4 n1=texture(uNoise,w*.83),n2=texture(uNoise,w2*1.37),n3=texture(uNoise,w2*3.9+n1.rg*.3);
  float st=smoothstep(.60,.70,n3.b*.6+n1.b*.5),wall=smoothstep(.10,.40,length(g)),low=smoothstep(.42,.62,h0);
  vec3 alb=mix(vec3(.115,.100,.080),vec3(.058,.047,.036),low)*(.65+.7*n2.b);alb=mix(alb,vec3(.17,.16,.145)*(.6+.8*n2.a),st*.75);alb=mix(alb,vec3(.026,.025,.026)*(.6+.9*n3.a),wall*.85);N=normalize(N+vec3(n3.r-.5,0.,n3.g-.5)*.8*(1.-wall*.5));
  float ring=smoothstep(1.85,1.0,r+(n2.b-.5)*1.1)*(1.-in_),crumb=smoothstep(.60,.68,n3.b*.6+n2.a*.5)*smoothstep(1.85,1.05,r+(n1.b-.5)*.8),crk=smoothstep(.035,.008,abs(n1.a-.5))*smoothstep(1.85,1.2,r);
  float al=max(in_,max(ring*.55,max(crumb*.85,crk*.85)));if(in_<.5)alb=mix(mix(vec3(.105,.097,.084)*(.7+.6*n2.b),vec3(.19,.18,.16),crumb),vec3(.008),max(crk*(1.-crumb),smoothstep(1.10,1.03,r)*.6));
  float sh=1.;if(uDay>.5&&in_>.1){vec2 sd=vec2(uSunD.x*c-uSunD.z*s,(uSunD.x*s+uSunD.z*c)/K.y)/max(uSunD.y,.2)/B.w*Z;for(int i=1;i<=3;i++){float k=float(i)*.25;if(dep(q+sd*k*h0)<h0*(1.-k)-.10)sh-=.30;}}
  float ao=1.-.62*h0*in_;for(int i=0;i<uCarN;i++){vec2 o=P.xz-uCar[i].xy;if(dot(o,o)>60.||uCY[i]>.7)continue;vec2 f=uCar[i].zw,k=abs(vec2(dot(o,vec2(f.y,-f.x)),dot(o,f)))-vec2(.82,2.05);float b=length(max(k,0.))+min(max(k.x,k.y),0.);ao*=mix(.03,1.,smoothstep(-.32,.75,b));}
  float tn=inT(B.x);vec3 E=street(B.x,B.y,0.,vec3(N.x*.5,N.y,0.))+vec3(.05,.045,.05)+mix(uGrd,uSkyA,N.y*.5+.5)*(1.-.95*tn)+uSunC*max(dot(N,uSunD),0.)*shad(P)*max(sh,.1);vec3 col=alb*mix(1.,.62,clamp(uWet,0.,1.))*E*ao;
  float wl=smoothstep(.40,.48,h0)*in_*smoothstep(.2,.9,uWet+.5*tn)*(1.-uSnow);if(wl>0.){float F=.03+.97*pow(1.-max(V.y,0.),5.);vec2 uv=gl_FragCoord.xy/uRes+(n2.rg-.5)*.006;col=mix(col,vec3(.030,.024,.017)*E*ao+textureLod(uRefl,uv,1.).rgb*F*mix(.2,1.,ao),wl);}
  al*=1.-.85*uSnow;O=vec4(fog(col,P)*al,al);}`];
