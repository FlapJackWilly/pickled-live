// A rare win gets its own ending. Pickled: 11-0. Golden Pickle: 11-0 and the other side never served.
// Someone who taps in 11 points in a hurry just to see it gets told off instead.
//
// PB1Pickle.play(kind, { us, them, call, secs }) covers the screen and resolves true when it's over, or false if this
// phone can't draw it (play something else). kind: "pickle", "golden" or "nope". A tap ends it. The app plays this same file.
(() => {
"use strict";
const FRAG = `#version 300 es
precision highp float;
uniform vec2 R;uniform float T,G,X,Y,Z,W,LIT;uniform int LOW;uniform sampler2D LABEL;out vec4 o;
// T time. G how gold. X lid height. Y pickles dropped. Z label. W gold climbing the brine. LIT lights.
#define PI 3.14159265
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
// Warts: soft bumps in cells that wrap around the pickle.
float warts(vec2 q){vec2 i=floor(q),f=fract(q);float b=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=i+vec2(x,y);vec2 k=vec2(mod(c.x,12.),c.y);vec2 r=vec2(x,y)+.5+.34*(vec2(h1(k),h1(k+7.7))-.5)*2.-f;float s=.22+.2*h1(k+3.1);b=max(b,smoothstep(s,0.,length(r))*(.5+.5*h1(k+9.)));}return b;}
float pickle(vec3 p,float rough){
  p.x+=.2*p.y*p.y-.06;float y=clamp(p.y,-.6,.6),r=.285-.075*pow(abs(p.y)/.88,2.);float d=length(vec3(p.x,p.y-y,p.z))-r;
  if(d>.12)return d*.8;float a=atan(p.z,p.x);
  d-=.010*sin(a*6.+sin(p.y*4.)*.7);d-=.030*rough*warts(vec2(a/(2.*PI)*12.+6.,p.y*6.5+20.));
  float s=length(vec2(length(p.xz-vec2(.02*sin(p.y*20.),0.))-.028,max(abs(p.y-.93)-.07,0.)))-.012;return smin(d,s,.09)*.72;}
float cyl(vec3 p,float r,float h,float e){vec2 d=abs(vec2(length(p.xz),p.y))-vec2(r-e,h-e);return min(max(d.x,d.y),0.)+length(max(d,0.))-e;}
float jar(vec3 p){float b=cyl(p-vec3(0,-.16,0),.66,.74,.13),n=cyl(p-vec3(0,.62,0),.5,.16,.03);return smin(b,n,.12);}
float lid(vec3 p){p.y-=.79+X;p.xz*=rot(X*7.);float a=atan(p.z,p.x);return cyl(p,.565+.008*sin(a*44.)*step(abs(p.y),.1),.125,.03);}
vec3 slot(int i,vec3 p){float k=float(i);vec3 c=i==0?vec3(-.27,-.18,.12):i==1?vec3(.27,-.24,.1):vec3(.02,-.12,-.26);float f=clamp(Y*3.-k,0.,1.);float e=1.-pow(1.-f,3.);
  c.y+=(1.-f)*(1.-f)*3.2+sin(T*1.3+k*2.)*.012*e;p-=c;p.xy*=rot((k-1.)*.09+(1.-e)*(k-1.)*.6);p.xz*=rot(k*2.1);return p/.82;}
float inside(vec3 p){float d=9.;for(int i=0;i<3;i++){if(Y*3.<float(i))break;d=min(d,pickle(slot(i,p),1.)*.82);}return d;}
// The arena, as metal and wet skin see it: banks of lights in the dark.
vec3 env(vec3 r){vec3 c=mix(vec3(.012,.018,.05),vec3(.03,.05,.13),smoothstep(-.2,.9,r.y));
  float top=smoothstep(.05,.0,abs(r.y-.72)-.10)*smoothstep(.05,.0,abs(fract(atan(r.x,r.z)/PI*3.)-.5)-.27);c+=vec3(1.,.97,.9)*top*2.6;
  c+=vec3(.75,.85,1.)*smoothstep(.09,.0,abs(r.x-.82)-.06)*smoothstep(-.6,.2,r.y)*1.5;c+=vec3(1.,.9,.75)*smoothstep(.08,.0,abs(r.x+.86)-.05)*smoothstep(-.7,.1,r.y)*1.2;
  c+=vec3(.05,.12,.35)*smoothstep(.12,.0,abs(r.y+.12));return c*(.15+.85*LIT);}
vec3 gold(vec3 n,vec3 v,float ao){vec3 r=reflect(v,n);float f=pow(1.-max(dot(n,-v),0.),5.);vec3 F=mix(vec3(1.,.67,.22),vec3(1.,.95,.8),f);vec3 e=env(r)+.35*env(normalize(r+n*.6))+vec3(.62,.6,.55)*smoothstep(.55,1.,r.z+r.y*.35-r.x*.2)*(.15+.85*LIT);return F*(e*1.05+vec3(.22,.15,.06)*(.4+.6*LIT))*ao;}
vec3 skin(vec3 n,vec3 v,vec3 p,float w){vec3 L=normalize(vec3(-.5,.9,.7)),r=reflect(v,n);float d=max(dot(n,L),0.),f=pow(1.-max(dot(n,-v),0.),3.);
  vec3 b=mix(vec3(.085,.17,.02),vec3(.34,.44,.075),w);b*=.8+.4*n2(p.xy*9.+p.z*5.);vec3 c=b*(.22+1.5*d)+b*vec3(1.1,1.2,.3)*pow(clamp(dot(v,-L)*.5+.5,0.,1.),2.)*.35;
  c+=pow(max(dot(r,L),0.),46.)*.9;c+=env(r)*(.05+.55*f);return c*(.12+.88*LIT);}
// Glass, brine, whatever's floating in it, then the label and the lid.
vec4 jarred(vec3 q,vec3 d,int n){float t=max(0.,-dot(q,d)-1.9);vec3 p;bool hit=false;bool L=false;
  for(int i=0;i<n;i++){p=q+d*t;float a=jar(p),b=lid(p);float k=min(a,b);if(k<.002){hit=true;L=b<a;break;}t+=k*.9;if(t>9.)break;}
  if(!hit){ // still falling in from above
    if(Y<1.){float u=max(0.,-dot(q,d)-2.);for(int i=0;i<44;i++){p=q+d*u;float k=inside(p);if(k<.002){vec2 e=vec2(.002,0);vec3 m=normalize(vec3(inside(p+e.xyy)-inside(p-e.xyy),inside(p+e.yxy)-inside(p-e.yxy),inside(p+e.yyx)-inside(p-e.yyx)));return vec4(skin(m,d,p*2.,.5),1.);}u+=k*.9;if(u>7.)break;}}return vec4(0.);}
  vec2 e=vec2(.002,0);
  if(L){vec3 m=normalize(vec3(lid(p+e.xyy)-lid(p-e.xyy),lid(p+e.yxy)-lid(p-e.yxy),lid(p+e.yyx)-lid(p-e.yyx)));vec3 c=mix(env(reflect(d,m))*vec3(.75,.8,.9)+vec3(.05,.06,.09)*LIT,gold(m,d,1.),G);return vec4(c,1.);}
  vec3 m=normalize(vec3(jar(p+e.xyy)-jar(p-e.xyy),jar(p+e.yxy)-jar(p-e.yxy),jar(p+e.yyx)-jar(p-e.yyx)));
  vec3 r=refract(d,m,.86);if(dot(r,r)<.1)r=d;float s=.02,far=0.;vec3 c=vec3(0.);bool got=false;float lev=.44+.02*sin(p.x*6.+T*3.)*(1.-smoothstep(1.,1.3,Y))*step(.02,Y);
  for(int i=0;i<46;i++){vec3 z=p+r*s;if(jar(z)>.03)break;float k=inside(z);if(k<.003){vec3 w=normalize(vec3(inside(z+e.xyy)-inside(z-e.xyy),inside(z+e.yxy)-inside(z-e.yxy),inside(z+e.yyx)-inside(z-e.yyx)));float g=smoothstep(-.1,.1,W-z.y);c=mix(skin(w,r,z*2.,.55+.3*sin(z.y*30.+z.x*20.)),gold(w,r,1.),g);got=true;break;}s+=clamp(k*.85,.012,.12);}
  far=s;vec3 z=p+r*s*.5;float wet=smoothstep(.02,-.02,p.y-lev);float g=smoothstep(-.12,.12,W-p.y);vec3 tint=mix(vec3(.50,.78,.22),vec3(1.,.66,.16),g);
  vec3 back=mix(vec3(.02,.03,.07),mix(vec3(.16,.27,.05),vec3(.55,.31,.05),g),wet)*(.25+.75*LIT);if(!got)c=back*(.7+.6*smoothstep(-.8,.5,p.y));c=mix(c,c*pow(tint,vec3(far*1.1))+back*.22*far,wet);
  // bubbles, and the light through the brine
  vec2 bq=vec2(p.x*9.,p.y*9.-T*1.6);vec2 bi=floor(bq);float bb=smoothstep(.16,.05,length(fract(bq)-.5+(vec2(h1(bi),h1(bi+3.))-.5)*.5))*step(.82,h1(bi+6.));c+=bb*wet*mix(vec3(.35,.5,.2),vec3(1.,.75,.3),g)*.5*LIT;
  float f=pow(1.-max(dot(m,-d),0.),3.);c=mix(c,env(reflect(d,m)),.07+.6*f);c+=smoothstep(.03,.0,abs(p.y-lev))*.22*LIT*step(.02,wet+.5);
  // the label, slapped on
  if(Z>0.){float a=atan(p.x,p.z);vec2 u=vec2(a/1.55*.5+.5,(p.y+.62)/.80);float k=Z;u=(u-.5)/k+.5;if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.&&p.z>0.){vec4 lb=texture(LABEL,u);vec3 pc=lb.rgb*lb.rgb*(.35+.95*max(dot(m,normalize(vec3(-.4,.6,.9))),0.));float gm=G*smoothstep(.25,.6,lb.r);pc=mix(pc,gold(normalize(m+vec3(0,(lb.r-.5)*.1,0)),d,1.),gm);c=mix(c,pc*(.15+.85*LIT),min(1.,k));}}
  return vec4(c,1.);}
void main(){vec2 uv=(gl_FragCoord.xy-.5*R)/min(R.x,R.y*.62);uv.y-=.10;vec3 q=vec3(0.,.12,4.3),d=normalize(vec3(uv*vec2(1.,1.),-2.05));d.yz*=rot(.02);
  int n=LOW==1?60:96;
  // the hall: beams, haze, a floor that shines
  vec3 warm=mix(vec3(.32,.42,1.),vec3(1.,.72,.25),G);vec3 bg=mix(vec3(.0006,.0009,.004),vec3(.006,.011,.042),exp(-dot(uv,uv)*2.4))*(.4+LIT);
  for(int i=0;i<4;i++){float x=(float(i)-1.5)*.62;vec2 a=uv-vec2(x,1.45);a*=rot(-x*.34+sin(T*.5+float(i)*1.7)*.07);float b=smoothstep(.34,.0,abs(a.x)/(.12-a.y*.42))*smoothstep(-2.6,.1,a.y);bg+=warm*b*b*.10*LIT;}
  float fl=-1.12;vec3 c=bg;bool floorHit=d.y<0.&&(fl-q.y)/d.y>0.&&(fl-q.y)/d.y<14.;vec4 j=jarred(q,d,n);bool ob=j.a>0.;if(ob)c=j.rgb;
  if(!ob&&floorHit){float t=(fl-q.y)/d.y;vec3 p=q+d*t;vec3 rd=vec3(d.x,-d.y,d.z);float g=length(p.xz);vec3 base=vec3(.0015,.003,.012)+warm*.055*exp(-g*g*.45)*LIT;
    vec3 rf=vec3(0.);if(g<2.6){rd=normalize(rd+vec3((n2(p.xz*40.)-.5)*.02,0,0));j=jarred(p+vec3(0,.002,0),rd,40);if(j.a>0.)rf=j.rgb;}
    c=base+rf*.30*exp(-max(0.,g-.4)*.5);c=mix(c,bg,smoothstep(3.,12.,t));}
  c=c/(1.+c*.32);c=pow(max(c,0.),vec3(.4545));c+= (h1(gl_FragCoord.xy+T)-.5)*.012;o=vec4(c,1.);}
`;
// Too fast: a curtain that starts to go up, and thinks better of it. Nothing behind it gives the real ones away.
const CURTAIN = `#version 300 es
precision highp float;
uniform vec2 R;uniform float T,LIT,RED;out vec4 o;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
vec3 hall(vec2 uv,vec3 warm){vec3 c=mix(vec3(.0008,.0012,.005),vec3(.007,.013,.05),exp(-dot(uv,uv)*2.))*(.35+LIT);
  for(int i=0;i<5;i++){float x=(float(i)-2.)*.46;vec2 a=uv-vec2(x,1.5);a*=rot(-x*.36+sin(T*.45+float(i)*1.7)*.07);float w=.10-a.y*.36;float b=smoothstep(.5,.0,abs(a.x)/w)*smoothstep(-2.7,.1,a.y);c+=warm*b*b*.09*LIT*(.8+.4*n2(uv*3.+vec2(T*.12,-T*.05)+float(i)*9.));}return c;}
vec4 fin(vec3 c,vec2 uv){c*=1.-.30*dot(uv,uv);c=max(c-vec3(.0012,.0013,.0016),0.);c=c/(1.+c*.30);c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,1.14);c=pow(max(c,0.),vec3(.4545));c+=(h1(gl_FragCoord.xy+fract(T))-.5)*.012;return vec4(c,1.);}
uniform float UP,SW,SX,SR;
float fold(vec2 p){float s=SW*sin(T*11.-p.y*3.)*exp(-max(0.,p.y+1.1)*.55);float x=p.x+s*.05+.022*sin(p.y*1.7+p.x*3.+T*.5);float pinch=.5+.5*smoothstep(2.4,-1.,p.y);
  float w=x*23.+1.1*sin(x*5.3)+.5*sin(x*11.7+1.);float a=1.-abs(sin(w*.5));a=pow(a,.85);a=1.-a*a;float b=sin(x*57.+1.3+sin(x*9.)*1.6)*.5+.5;return (a*.100+b*.013*(1.2-pinch))*(.70+.40*pinch);}
float hem(float x){return -1.10+UP+.028*(1.-fold(vec2(x,-1.1))*8.)*smoothstep(0.,.1,UP)+.012*sin(x*9.+T*2.)*smoothstep(0.,.1,UP);}
vec3 velvet(vec2 p,vec3 d){vec2 e=vec2(.006,0);float h=fold(p);vec3 n=normalize(vec3(fold(p-e.xy)-fold(p+e.xy),(fold(p-e.yx)-fold(p+e.yx))*.6,.012));float f=pow(1.-max(n.z,0.),1.5);
  vec3 L=normalize(vec3(SX-p.x,.9-p.y*.2,2.6));float df=max(dot(n,L),0.);float sp=smoothstep(SR,SR*.62,length((p-vec2(SX,.30))*vec2(1.,.86)));float li=sp*1.0+.16*LIT;
  vec3 base=mix(vec3(.012,.035,.26),vec3(.20,.008,.016),RED);vec3 sheen=mix(vec3(.16,.32,1.),vec3(1.,.14,.10),RED);float grain=.85+.3*n2(p*vec2(260.,90.));
  vec3 c=base*(df*2.0*li+.035)*grain+sheen*f*li*.50*(.25+.75*df)*grain;c*=.10+.90*pow(smoothstep(0.,.095,h),1.5);
  float y=p.y-hem(p.x);float t1=smoothstep(.000,.006,y-.085)*smoothstep(.150,.144,y);float fr=step(y,.085);vec3 g=vec3(1.,.66,.20)*(df*1.5*li+.05)+vec3(1.,.85,.5)*pow(max(dot(reflect(d,n),L),0.),12.)*li;
  c=mix(c,g*(.8+.3*sin(p.x*90.)),t1);c=mix(c,g*(.35+.75*pow(abs(sin(p.x*70.+h*40.)),.6))*(.6+y*5.),fr);return c;}
vec3 back(vec2 p){float y=clamp((p.y+1.12)/.9,0.,1.);vec3 c=mix(vec3(1.9,2.1,.95),vec3(.45,.75,.12),y);float ry=0.;for(int i=0;i<7;i++){float a=(float(i)-3.)*.30+.05*sin(T*.9+float(i)*2.);ry+=smoothstep(.10,.0,abs(p.x-(p.y+1.35)*tan(a)*1.6)/(.35+(p.y+1.12)))*.34;}return c*(.50+ry*1.1)*exp(-p.x*p.x*.55);}
vec3 wall(vec2 p,vec3 d){return p.y>hem(p.x)?velvet(p,d):back(p)*smoothstep(0.,.05,UP);}
void main(){vec2 uv=(gl_FragCoord.xy-.5*R)/min(R.x,R.y*.62);uv.y-=.09;vec3 q=vec3(0.,.12,4.3),d=normalize(vec3(uv,-2.05));float t=-q.z/d.z;vec2 p=(q+d*t).xy;float leak=smoothstep(0.,.45,UP);vec3 c;
  if(p.y>-1.12){c=wall(p,d);c+=vec3(.55,.8,.18)*leak*.55*exp(-max(0.,p.y-hem(p.x))*3.2)*exp(-p.x*p.x*.5);c*=mix(1.,.18,smoothstep(1.5,2.5,p.y));}
  else{float s=(-1.12-q.y)/d.y;vec3 f=q+d*s;vec3 rd=normalize(vec3(d.x+(n2(f.xz*vec2(30.,8.))-.5)*.03,-d.y,d.z));float s2=-f.z/rd.z;vec2 r=(f+rd*s2).xy;vec3 m=wall(r,rd);float plank=abs(fract(f.x*2.6)-.5);vec3 wood=mix(vec3(.016,.012,.014),vec3(.03,.021,.02),n2(f.xz*vec2(14.,2.)))*(1.-.6*smoothstep(.485,.5,plank));
    float sp=smoothstep(1.15,.2,length((f.xz-vec2(SX,1.1))*vec2(1.,.8)));c=wood*(LIT*.5+sp*3.4)+m*.20*exp(-f.z*.35);float fan=exp(-f.z*.55)*exp(-f.x*f.x*.35);c+=vec3(.75,1.,.26)*leak*fan*.9*(.8+.4*n2(f.xz*3.));}
  // the beam from the spotlight, just enough to see where it comes from
  vec2 a=uv-vec2(SX*.25,1.35);a*=rot(SX*.30);c+=mix(vec3(.5,.6,1.),vec3(1.,.5,.4),RED)*.022*smoothstep(.5,0.,abs(a.x)/(.04-a.y*.32))*smoothstep(-1.5,.2,a.y);o=fin(c,uv);}
`;
const F = '"Barlow Condensed","Arial Narrow",sans-serif', B = "Barlow,system-ui,sans-serif", LIME = "#d4f53d", GOLD = "#ffcf5a";
const c01 = x => Math.max(0, Math.min(1, x)), part = (t, a, b) => c01((t - a) / (b - a)), out = x => 1 - (1 - x) ** 3, inn = x => x * x * x, mix = (a, b, x) => a + (b - a) * x, buzz = p => { try { navigator.vibrate?.(p); } catch {} };
const G2 = ["#fff3c4", "#ffcf5a", "#e59a1c"], P2 = ["#d4f53d", "#fff", "#8fb52a"], and = s => String(s || "").replace(/ & /g, " and ");
let live = false;

const clock = n => { n = Math.max(1, Math.round(n || 1)); return n < 60 ? `${n} second${n === 1 ? "" : "s"}` : `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`; };

// ── What's printed on the jar ───────────────────────────────────────────────
function label(kind, o) {
  const c = document.createElement("canvas"); c.width = 1280; c.height = 700; const x = c.getContext("2d"), g = kind === "golden", ink = g ? "#ffd978" : "#1d3a10";
  x.fillStyle = g ? "#17120a" : "#f3ecd2"; x.fillRect(0, 0, 1280, 700); x.strokeStyle = ink; x.lineWidth = 12; x.strokeRect(34, 34, 1212, 632); x.lineWidth = 4; x.strokeRect(56, 56, 1168, 588); x.fillStyle = ink; x.textAlign = "center"; x.textBaseline = "middle";
  const w = (s, y, z, max = 860) => { x.font = `italic 900 ${z}px ${F}`; const v = x.measureText(s).width; if (v > max) x.font = `italic 900 ${z * max / v}px ${F}`; x.fillText(s, 640, y); }, line = s => { x.font = `700 58px ${B}`; const v = x.measureText(s).width; if (v > 900) x.font = `700 ${58 * 900 / v}px ${B}`; x.fillText(s, 640, 560); };
  w(g ? "Golden Pickle" : "Pickled", 212, 250); x.fillRect(180, 352, 920, 8); w(o.them, 436, 128);
  line(g ? `Never got to serve. ${o.call}` : `Packed fresh today. ${o.call}`); return c;
}

// ── What the sign says ──────────────────────────────────────────────────────
// A different one each time.
const SIGNS = [["Nice thumbs", "Now try it with a paddle."], ["Did they blink?", "The other team is still parking."], ["Not so fast", "The ball filed a complaint."], ["Warm-up's over", "Your paddle never left the bag."], ["Nice try, champ", "Nobody even got sweaty."]];
let turn = Math.floor(Math.random() * SIGNS.length);

// ── One at a time ───────────────────────────────────────────────────────────
async function play(kind, o = {}) {
  if (live) return false; o = { us: "", them: "", call: kind === "golden" ? "11-0-2" : "11-0", secs: 0, ...o }; const gold = kind === "golden", nope = kind === "nope", sign = nope ? SIGNS[turn++ % SIGNS.length] : null;
  try { await Promise.race([Promise.all([document.fonts.load(`italic 900 80px "Barlow Condensed"`), document.fonts.load("600 20px Barlow"), document.fonts.load("700 20px Barlow")]), new Promise(r => setTimeout(r, 900))]); } catch {}
  const st = document.createElement("div"), cv = document.createElement("canvas"), fx = document.createElement("canvas"); st.id = "pbpickle"; st.setAttribute("role", "dialog"); st.setAttribute("aria-modal", "true"); st.tabIndex = -1;
  st.setAttribute("aria-label", nope ? `No, no, no... ${sign[0]}. 11 points in ${clock(o.secs)}? ${sign[1]} You must earn the Pickled animations! Tap to continue` : `${gold ? "Golden Pickle" : "Pickled"}! ${and(o.us)} beat ${and(o.them)}, ${o.call}. Tap to continue`);
  st.style.cssText = "position:fixed;inset:0;z-index:70;background:#020308;overflow:hidden;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;outline:none;opacity:0;transition:opacity .16s"; for (const c of [cv, fx]) { c.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block"; st.append(c); }
  const gl = cv.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" }), g = fx.getContext("2d"); if (!gl) return false;
  let pr; try {
    const mk = (t, s) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); return h; }; pr = gl.createProgram(); const fs = mk(gl.FRAGMENT_SHADER, (nope ? CURTAIN : FRAG).trim()); gl.attachShader(pr, mk(gl.VERTEX_SHADER, "#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}")); gl.attachShader(pr, fs); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw Error(gl.getShaderInfoLog(fs) || gl.getProgramInfoLog(pr) || "link"); gl.useProgram(pr);
    if (!nope) { gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, label(kind, o)); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const e of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, e, gl.CLAMP_TO_EDGE); }
  } catch (e) { console.warn("pickle:", e); return false; }
  live = true; document.body.append(st); st.focus({ preventScroll: true }); requestAnimationFrame(() => { st.style.opacity = 1; });
  const U = {}, u = k => U[k] ??= gl.getUniformLocation(pr, k); let W = 1, H = 1, q = window.PB_Q || 1.25, low = 0, slow = 0, last = 0, bits = [], fired = {}, flash = 0, fc = "255,255,255", shake = 0;
  const fit = () => { W = st.clientWidth || innerWidth; H = st.clientHeight || innerHeight; const d = Math.min(devicePixelRatio || 1, 2), k = Math.min(d, q); fx.width = W * d; fx.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); cv.width = Math.round(W * k); cv.height = Math.round(H * k); gl.viewport(0, 0, cv.width, cv.height); }; fit(); addEventListener("resize", fit);

  // Words, sparks and a flash over the top.
  const word = (s, x, y, size, color = "#fff", a = 1, k = 1, max = W * .9) => { if (a <= 0) return; g.save(); g.globalAlpha = a; g.translate(x, y); g.scale(k, k); g.font = `italic 900 ${size}px ${F}`; const w = g.measureText(s).width; if (w > max) g.font = `italic 900 ${size * max / w}px ${F}`; g.textAlign = "center"; g.textBaseline = "middle"; g.shadowColor = "rgba(0,0,0,.75)"; g.shadowBlur = 22; g.fillStyle = color; g.fillText(s, 0, 0); g.restore(); };
  const leaf = h => { const f = g.createLinearGradient(0, -h / 2, 0, h / 2); f.addColorStop(0, "#fff6cf"); f.addColorStop(.42, "#ffd45e"); f.addColorStop(.54, "#c98612"); f.addColorStop(1, "#ffe08a"); return f; };
  const plain = (s, y, size, a) => { if (a <= 0) return; g.save(); g.globalAlpha = a; g.font = `600 ${size}px ${B}`; const w = g.measureText(s).width; if (w > W * .92) g.font = `600 ${size * W * .92 / w}px ${B}`; g.textAlign = "center"; g.textBaseline = "middle"; g.shadowColor = "#000"; g.shadowBlur = 12; g.fillStyle = "#fff"; g.fillText(s, W / 2, y); g.restore(); };
  const burst = (x, y, n, cols, v = 1, up = .2) => { const far = Math.min(W, H * .6); for (let i = 0; i < n; i++) { const a = Math.random() * 7, s = (.25 + Math.random()) * far * v; bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - far * up, t: 0, l: .6 + Math.random() * 1.1, r: 1 + Math.random() * 2.6, c: cols[i % cols.length] }); } };
  const flecks = n => { for (let i = 0; i < n; i++) bits.push({ x: Math.random() * W, y: H * (.35 + Math.random() * .65), vx: (Math.random() - .5) * 16, vy: -18 - Math.random() * 40, t: 0, l: 1.6 + Math.random() * 1.8, r: .8 + Math.random() * 1.8, c: "#ffe3a0", soft: 1 }); };
  const once = (k, t, at, f) => { if (t >= at && !fired[k]) { fired[k] = 1; if (t < at + .4) f(); } }, slam = (t, at) => mix(2.7, 1, out(part(t, at, at + .34)));

  const show = { // ── The jar ──
    win(t) {
      const lit = .25 + .75 * out(part(t, 0, .6)), lid = part(t, 1.85, 2.3), lab = part(t, 2.75, 2.95), pour = gold ? part(t, 3.3, 4.7) : 0, at = gold ? 4.75 : 3.1, X = W / 2, far = Math.min(W, H * .6);
      [.8, 1.22, 1.66].forEach((a, i) => once("p" + i, t, a, () => { shake = 5; buzz(20); burst(X + far * (i - 1) * .1, H * .33, 16, ["#cfe88a", "#eaffb0"], .4, .5); })); once("lid", t, 2.27, () => { shake = 15; flash = .5; buzz(90); burst(X, H * .27, 34, ["#fff", "#cfd8ff"], .8); }); once("lab", t, 2.9, () => { shake = 10; flash = .25; buzz(60); });
      once("g", t, 3.4, () => { fc = "255,200,90"; }); if (gold && t > 3.5 && t < 5.2 && Math.random() < .35) flecks(2); once("gg", t, 4.72, () => { if (gold) { flash = .6; shake = 12; buzz([90, 40, 140]); burst(X, H * .42, 80, G2, .9); } }); if (gold && t > 5 && Math.random() < .2) flecks(1);
      const size = Math.min(W * .27, H * .15), y = H * .835, a = part(t, at + .35, at + .7); if (t > at) word(gold ? "Golden Pickle" : "Pickled", X, y, size, gold ? leaf(size * .8) : "#fff", c01((t - at) * 6), slam(t, at));
      plain(gold ? `${o.us} never lost a rally. ${o.them} never served.` : `${o.us} shut out ${o.them}, ${o.call.split("-").slice(0, 2).join(" to ")}.`, y + size * .62, Math.min(19, Math.max(15, W * .046)), a); word(o.call, X, H * .085 + 8, Math.min(W * .13, 54, H * .1), gold ? GOLD : LIME, a, mix(1.5, 1, out(a)));
      return { X: mix(2.6, 0, inn(lid)), Y: part(t, .45, 1.75), Z: lab > 0 ? mix(1.5, 1, out(lab)) : 0, W: gold ? mix(-1.3, 1.2, pour) : -9, G: gold ? out(part(t, 3.6, 4.7)) : 0, LIT: lit * (1 + (gold ? .35 * Math.max(0, 1 - Math.abs(t - 4.7) * 2) : 0)) };
    },
    // Up it goes, light pouring out. Then it slams, and a sign on chains shakes its head: one swing for every no.
    nope(t) {
      const X = W / 2, io = x => x * x * (3 - 2 * x), at = [2.9, 3.35, 3.8], n = at.filter(a => t >= a).length, far = Math.min(W, H * .62);
      // At the very end somebody back there can't help it: one quick peek, and shut again.
      const first = t < 1.75 ? .42 * io(part(t, .55, 1.7)) + .012 * Math.sin(t * 30) * part(t, .5, .6) * (1 - part(t, 1.5, 1.7)) : .42 * (1 - inn(part(t, 1.95, 2.12))), peek = .11 * io(part(t, 6.0, 6.45)) * (1 - part(t, 6.75, 6.83));
      once("d", t, 2.12, () => { shake = 18; flash = .22; buzz(140); }); at.forEach((a, i) => once("n" + i, t, a, () => { shake = 7; buzz(70); })); once("k", t, 6.83, () => { shake = 9; buzz(60); });
      const dr = part(t, 2.42, 2.8); if (dr > 0) {
        const w = Math.min(W * .86, far * .88), h = w * .56, by = mix(-h * 1.5, H * .345, out(dr)) + (t > 2.8 ? Math.sin((t - 2.8) * 26) * 6 * Math.exp(-(t - 2.8) * 7) : 0), sw = t < 2.9 ? 0 : t < 4.25 ? Math.sin((t - 2.9) / .45 * Math.PI) * .055 : Math.sin((t - 4.25) / .45 * Math.PI) * -.055 * Math.exp(-(t - 4.25) * 2.4);
        const say = (s, y, size, color) => { g.font = `600 ${size}px ${B}`; const v = g.measureText(s).width, m = w * .88; if (v > m) g.font = `600 ${size * m / v}px ${B}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = color; g.fillText(s, 0, y); };
        g.save(); g.translate(X, -H * .25); g.rotate(sw); g.translate(0, H * .25 + by); g.strokeStyle = "#c9b27a"; g.lineWidth = 3; for (const d of [-1, 1]) for (let y = -h / 2 - 5; y > -H * 1.3; y -= 15) { g.beginPath(); g.ellipse(d * w * .36, y, 3.6, 7.5, 0, 0, 7); g.stroke(); }
        g.shadowColor = "rgba(0,0,0,.75)"; g.shadowBlur = 38; g.shadowOffsetY = 20; const br = g.createLinearGradient(0, -h / 2, 0, h / 2); [[0, "#ffe9ad"], [.45, "#d79a2e"], [.55, "#a86d14"], [1, "#f2c765"]].forEach(c => br.addColorStop(...c)); g.fillStyle = br; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 16); g.fill();
        g.shadowColor = "transparent"; const p = g.createLinearGradient(0, -h / 2, 0, h / 2); p.addColorStop(0, "#161b33"); p.addColorStop(1, "#070a18"); g.fillStyle = p; g.beginPath(); g.roundRect(-w / 2 + 9, -h / 2 + 9, w - 18, h - 18, 9); g.fill();
        word(sign[0], 0, -h * .20, h * .33, "#fff", 1, 1, w * .86); const z = Math.max(15, Math.min(24, h * .11)); say(`11 points in ${clock(o.secs)}?`, h * .10, z, "#ffe0a0"); say(sign[1], h * .10 + z * 1.5, z, "#fff"); g.restore();
      }
      if (n) word(["", "No,", "No, no,", "No, no, no..."][n], X, H * .645, Math.min(W * .22, H * .11, 116), "#fff", 1, mix(1.35, 1, out(part(t, at[n - 1], at[n - 1] + .2))));
      const size = Math.min(W * .15, H * .078, 80); if (t > 4.5) word("You must earn", X, H * .835, size, "#fff", c01((t - 4.5) * 7), slam(t, 4.5)); if (t > 4.7) word("the Pickled animations!", X, H * .835 + size * .98, size, LIME, c01((t - 4.7) * 7), slam(t, 4.7)); once("e", t, 4.75, () => { shake = 7; buzz(60); });
      const drop = t > 6.8 ? .45 * Math.exp(-(t - 6.83) * 3) * part(t, 6.8, 6.83) : 0;
      return { LIT: mix(.1, 1, out(part(t, 0, .5))), RED: 0, UP: Math.max(first, peek), SW: part(t, 2.1, 2.12) * Math.exp(-(t - 2.1) * 1.9) + .25 * part(t, .5, .8) * (1 - part(t, 1.6, 1.9)) + drop, SX: t < 2.9 || t > 4.25 ? 0 : Math.sin((t - 2.9) / .45 * Math.PI) * .16, SR: mix(.5, 1.25, out(part(t, 0, .6))) };
    }
  };
  const END = nope ? 8.2 : gold ? 8.6 : 6.6, scene = nope ? show.nope : show.win;
  return await new Promise(done => {
    let t0 = 0, over = false; const end = () => { if (over) return; over = true; clearTimeout(stop); removeEventListener("resize", fit); removeEventListener("keydown", key, true); st.style.opacity = 0; setTimeout(() => { st.remove(); gl.getExtension("WEBGL_lose_context")?.loseContext(); live = false; done(true); }, 200); }, born = performance.now(), key = e => { if (["Escape", "Enter", " "].includes(e.key)) { e.preventDefault(); e.stopPropagation(); end(); } }, stop = setTimeout(end, END * 1000 + 6000);
    st.addEventListener("pointerdown", e => { e.preventDefault(); e.stopPropagation(); if (performance.now() - born > 600) end(); }); st.addEventListener("click", e => e.stopPropagation()); addEventListener("keydown", key, true);
    const frame = now => {
      if (over) return; if (!t0) t0 = now; const t = window.PB_T ?? (now - t0) / 1000, dt = Math.min(.05, (now - last) / 1000 || 0); if (last && now - last > 30 && ++slow > 12 && q > .6 && !window.PB_Q) { q = Math.max(.6, q * .8); low = q < .8 ? 1 : 0; slow = 0; fit(); } last = now; if (t > END) return end();
      g.clearRect(0, 0, W, H); let s; try { s = scene(t); } catch (e) { console.warn("pickle:", e); return end(); } shake *= .88; cv.style.transform = `translate(${Math.sin(now * .09) * shake * .5}px,${Math.cos(now * .075) * shake * .5}px) scale(1.03)`;
      gl.uniform2f(u("R"), cv.width, cv.height); gl.uniform1i(u("LOW"), low); gl.uniform1f(u("T"), t); for (const k in s) gl.uniform1f(u(k), s[k]); gl.drawArrays(gl.TRIANGLES, 0, 3);
      bits = bits.filter(b => { b.t += dt; if (b.t > b.l) return false; if (!b.soft) { b.vy += Math.min(W, H * .6) * 1.1 * dt; b.vx *= .985; } b.x += b.vx * dt; b.y += b.vy * dt; g.globalAlpha = b.soft ? Math.sin(b.t / b.l * Math.PI) : 1 - b.t / b.l; g.fillStyle = b.c; g.beginPath(); g.arc(b.x, b.y, b.r, 0, 7); g.fill(); return true; }); g.globalAlpha = 1;
      if (flash > .01) { g.fillStyle = `rgba(${fc},${flash})`; g.fillRect(0, 0, W, H); flash *= .84; } requestAnimationFrame(frame);
    }; requestAnimationFrame(frame);
  });
}
window.PB1Pickle = { play: (k, o) => play(k, o).catch(e => { console.warn("pickle:", e); live = false; document.getElementById("pbpickle")?.remove(); return false; }), get live() { return live; } };
})();
