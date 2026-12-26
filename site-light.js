// Живой свет над картиной. Три перелива, и у каждого есть источник:
//   лучи   солнце за деревьями режет утренний туман
//   вода   то же солнце дробится в реке и лужах
//   роса   верхушки травы вспыхивают там, куда только что дошёл свет, и под рукой
// И туман у края картины: она растворяется в цвете страницы, на этом тумане и стоит рассказ.
// Живёт от руки, от солнца и от того, что картина появилась на экране. Оставили в покое, вода и трава успокаиваются, и кадров больше нет.
//
//   const shine = light({ canvas, view, mist: '#d3dce6' })     холст лежит поверх картины, складывается светом сам, смешивание в стилях не нужно
//                                                              один холст можно переставлять с картины на картину: цвет тумана тогда даёт view(): mist снизу, mistTop сверху
//   shine.draw(now)                                            после кадра картины; вернул true, нужен ещё один
//   shine.point(x, y)                                          рука, в точках картины        shine.rest()  затихнуть сразу
//   shine.ready                                                обещание: true, когда нарисован первый кадр и край держит холст; false, если видеокарты нет
import { at as hour } from './scene.js';
import * as WORLDS from './worlds.js';

const HEAD = `#version 300 es
precision highp float; precision highp sampler2D;`;
const RECT = `${HEAD}
layout(location=0) in vec2 p; uniform vec4 uRect; uniform vec2 uWin; out vec2 px; out vec2 q; void main(){ q=p; px=mix(uRect.xy,uRect.zw,p); gl_Position=vec4(px/uWin*vec2(2.,-2.)+vec2(-1.,1.),0.,1.); }`;
const GRAIN = `fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))`;
const NOISE = `${HEAD}
in vec2 q; out vec4 o; float h(vec2 p,float n){ p=mod(p,n); return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float g(vec2 p,float n){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h(i,n),h(i+vec2(1,0),n),f.x),mix(h(i+vec2(0,1),n),h(i+1.,n),f.x),f.y); }
float f(vec2 p,float n){ float v=0.,a=.5; for(int i=0;i<5;++i){ v+=g(p,n)*a; p*=2.; n*=2.; a*=.5; } return v/.97; } void main(){ o=vec4(f(q*4.,4.),f(q*7.+3.,7.),f(q*vec2(5.)+9.,5.),1.); }`;

// Туман и преграды: в цвете сколько тумана между глазом и предметом, в прозрачности сколько неба видно. На дальних горах лучей не бывает.
const VEIL = `${HEAD}
in vec2 q; out vec4 o; uniform sampler2D D; uniform vec3 uZ; void main(){ vec2 d=texture(D,q).rg; float z=uZ.x*exp(d.g*uZ.y); o=vec4(vec3((1.-exp(-z*uZ.z))*smoothstep(9e3,3e3,z)*d.r),d.r); }`;
// Луч: какая доля пути от солнца до точки свободна. Два прохода по двенадцать шагов дают сто сорок четыре. Тем же проходом потом вытягивается готовый рисунок.
const RAY = `${HEAD}
in vec2 px; out vec4 o; uniform sampler2D T; uniform vec2 uWin,uSun; uniform vec3 uK;
void main(){ vec4 s=vec4(0.); float w=0.; for(int i=0;i<12;++i){ float t=(float(i)+uK.z)*uK.x,a=exp(-t*uK.y); vec2 p=uSun+(px-uSun)*exp(-t); s+=texture(T,vec2(p.x,uWin.y-p.y)/uWin)*a; w+=a; } o=s/w; }`;
// Остаётся только рисунок: насколько здесь светлее, чем по соседним углам вокруг солнца. Небо в сравнение не идёт, у самой кромки леса рисунок гаснет.
const FAN = `${HEAD}
in vec2 px; out vec4 o; uniform sampler2D uRay,uVeil; uniform vec2 uWin,uSun; vec2 uv(vec2 p){ return vec2(p.x,uWin.y-p.y)/uWin; }
void main(){ vec2 d=px-uSun; float c=texture(uRay,uv(px)).a,s=c*.02,w=.02,n=s,u=w,g=s,h=w; for(int i=-8;i<=8;++i){ float a=float(i)*.026,k=cos(a*4.); vec2 p=uv(uSun+mat2(cos(a),sin(a),-sin(a),cos(a))*d); float b=texture(uRay,p).a; k*=1.-texture(uVeil,p).a; k*=k; s+=b*k; w+=k; if(abs(i)<4){ n+=b*k; u+=k; } if(abs(i)<2){ g+=b*k; h+=k; } }
	float m=s/w,f=n/u,e=g/h,r=(c-m)/(m+.014)*.5+(c-f)/(f+.014)*.9+(c-e)/(e+.014)*2.2,in_=1.-texture(uVeil,uv(px)).a; for(int i=1;i<5;++i){ in_*=1.-texture(uVeil,uv(px-vec2(0.,uWin.y*.0065*float(i*i)))).a; } o=vec4(min(vec2(max(r,0.),max(-r,0.)),vec2(6.))*in_,0.,1.); }`;
const BEAM = `${HEAD}
in vec2 px; out vec4 o; uniform sampler2D uVeil,uFan,uNoise; uniform vec2 uWin,uMid,uSun; uniform vec3 uCol; uniform vec3 uM; uniform float uDeg;
void main(){ vec2 u=vec2(px.x,uWin.y-px.y)/uWin,v=(px-uMid)*uDeg; vec4 m=texture(uVeil,u); vec2 f=texture(uFan,u).rg; float t=length((px-uSun)*uDeg*vec2(1.,1.15));
	float n=texture(uNoise,vec2(v.x*.06-uM.z,v.y*.17-uM.z*.3)).r*.62+texture(uNoise,vec2(v.x*.15+uM.z*1.6,v.y*.36)).g*.38;
	float k=smoothstep(.13,.60,m.r)*(1.-m.a)*exp(-t/uM.y)*smoothstep(0.,.5,t)*smoothstep(.06,.30,(px.y-uSun.y)/max(1.,length(px-uSun)))*mix(.62,1.20,n)*uM.x; o=vec4(uCol*f.x/(1.+f.x*.55)*k,f.y/(1.+f.y*.8)*k*.30); o.rgb+=(${GRAIN}-.5)/255.*step(.002,max(o.r,o.a)); }`;

// Роса: маска настоящих верхушек травы. Красный и зелёный: верхушка при низком и высоком солнце, синий: при какой высоте до неё доходит свет, прозрачность: свой угол вспышки у каждой травинки.
const TIPS = `${HEAD}
in vec2 q; out vec4 o; uniform sampler2D A,B,C,D; uniform vec4 uS,uH; uniform vec2 uPx; uniform float uWet;
vec4 sun(vec2 p){ vec4 s=vec4(texture(A,p).rgb,texture(B,p).r); return s*s*uS; } float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
void main(){ vec3 d=texture(D,q).rgb,c=texture(C,q).rgb; float m=max(c.r,max(c.g,c.b)); float grass=smoothstep(.62,.48,c.b/m)*smoothstep(.55,.72,c.g/m)*smoothstep(.35,.9,d.r)*(uWet>.5?smoothstep(.5,.25,d.b):step(d.b,.05));
	if(grass<.01){ o=vec4(0.); return; } vec4 s=sun(q),b=vec4(0.); for(int i=0;i<12;++i){ float a=float(i)*2.4,r=sqrt((float(i)+.5)/12.); b+=sun(q+vec2(cos(a)*5.,sin(a)*9.)*r*uPx); } b/=12.;
	vec2 l=vec2(s.x+s.y,s.z+s.w)*.5,n=vec2(b.x+b.y,b.z+b.w)*.5,t=clamp((l/(n+.004)-1.05)*.95,0.,1.)*clamp(n*20.,0.,1.); float top=max(max(s.x,s.y),max(s.z,s.w))*.45+1e-4;
	float e=s.x>top?uH.x*top/s.x:s.y>top?mix(uH.x,uH.y,(top-s.x)/(s.y-s.x)):s.z>top?mix(uH.y,uH.z,(top-s.y)/(s.z-s.y)):mix(uH.z,uH.w,.5); vec2 cell=floor(q/uPx/vec2(4.,11.)+vec2(0.,h(floor(q.xx/uPx.x/4.))*3.)); o=vec4(t*grass,e/18.,h(cell)); }`;
// След руки: маленькое поле, куда рука ложится мазком и где он тает. Красное тает быстро, от него вздрагивает трава; зелёное медленно, оно раздвигает туман.
const TOUCH = `${HEAD}
in vec2 px; out vec4 o; uniform sampler2D T; uniform vec2 uWin; uniform vec4 uSeg,uK; uniform float uSoft;
void main(){ vec2 u=vec2(px.x,uWin.y-px.y)/uWin,e=1./vec2(textureSize(T,0)); vec4 c=texture(T,u); c=mix(c,(texture(T,u+vec2(e.x,0.))+texture(T,u-vec2(e.x,0.))+texture(T,u+vec2(0.,e.y))+texture(T,u-vec2(0.,e.y)))*.25,uSoft);
	vec2 d=uSeg.zw-uSeg.xy; vec2 r=(px-uSeg.xy-d*clamp(dot(px-uSeg.xy,d)/max(dot(d,d),1e-3),0.,1.))*vec2(1.,1.3)/uK.x; float s=exp(-dot(r,r))*uK.y; o=vec4(max(c.r*uK.z,s),max(c.g*uK.w,s),0.,1.); }`;
// Свет приходит на траву волной: от солнца к глазу. Первое число сама волна, второе: дошла ли.
const WAVE = `uniform vec3 uCome; vec2 wave(vec2 p,float own){ float a=.25+abs(p.x-uCome.y)/uCome.z*1.9+own*.45,b=uCome.x-a; return vec2(exp(-b*b*(b<0.?22.:5.)),smoothstep(-.15,.7,b)); }`;
const DEW = `${HEAD}
in vec2 q; in vec2 px; out vec4 o; uniform sampler2D uTips; uniform vec2 uMove; uniform vec4 uGo,uSky; uniform vec3 uCol; uniform sampler2D uTouch; uniform vec2 uWin; ${WAVE}
void main(){ vec4 t=texture(uTips,q); float tip=mix(t.r,t.g,uGo.y); if(tip<.02){ discard; } float hand=texture(uTouch,vec2(px.x,uWin.y-px.y)/uWin).r;
	float near=(uGo.x-t.b*18.)/2.4,come=exp(-near*near),ph=t.a+dot(uMove,vec2(.9,.6))*(.7+t.a)+uGo.x*.10+uGo.z*(.04+.05*t.a)+hand*.7,x=(px.x-uSky.x)/uSky.y,az=.14+.86*exp(-x*x*6.);
	vec2 w=wave(px,t.a); vec3 f=.5+.5*cos(6.2832*(ph+vec3(-.03,0.,.035))); f*=f; f*=f; f=mix(f,vec3(1.),w.x*.5+hand*.3); vec3 k=f*tip*((.45+1.1*come)*w.y+2.2*hand+2.6*w.x)*max(az,w.x*.7)*uSky.z; o=vec4(uCol*k/(1.+k*.6),0.); }`;

// Точки света: грани волн и самые крупные капли. Каждая вспыхивает, когда угол между солнцем, ею и глазом подошёл.
const DOTS = `${HEAD}
layout(location=0) in vec4 a; layout(location=1) in vec4 b; uniform sampler2D uTips; uniform vec4 uBox; uniform vec2 uWin,uMid,uMove,uSun; uniform float uDeg,uTime,uE,uK,uElev,uHigh; uniform vec3 uCol; uniform vec2 uGo; uniform sampler2D uTouch; ${WAVE} out vec3 col; out vec3 r;
vec2 sea(vec2 q,float t){ vec2 s=vec2(0.); vec3 w[5]=vec3[5](vec3(.98,.2,2.6),vec3(-.64,.77,1.7),vec3(.5,-.866,1.15),vec3(-.95,-.31,.8),vec3(.1,.995,.55)); for(int i=0;i<5;++i){ float k=6.2832/w[i].z; s+=w[i].xy*sin(dot(q,w[i].xy)*k-sqrt(k)*1.5*t+float(i)*1.9); } return s*.55; }
void main(){ vec2 v=a.xy+uMove*a.w,px=uMid+vec2(v.x,-v.y)/uDeg; float stir=texture(uTouch,vec2(px.x,uWin.y-px.y)/uWin).r; float da=v.x-uSun.x,size,p,wide=1.,hot=b.w*b.w; vec3 s;
	if(a.z<0.){ vec4 t=texture(uTips,vec2((a.x-uBox.x)/(uBox.z-uBox.x),(uBox.w-a.y)/(uBox.w-uBox.y))); float tip=mix(t.r,t.g,uHigh),near=(uElev-t.b*18.)/2.4; tip=smoothstep(.30,.60,tip); vec2 wv=wave(px,b.z); stir+=wv.x*.8; float th=6.2832*(b.z+dot(uMove,vec2(cos(b.w*6.2832),sin(b.w*6.2832)))*1.4+uElev*.23)+sin(uTime*(.8+b.w*1.3)+b.z*40.)*(.30*uE+1.5*stir),d=.03+.10*b.w*b.w;
		s=pow(max(vec3(0.),cos(vec3(th-d,th,th+d))),vec3(110.)); p=tip*((.4+1.1*exp(-near*near))*wv.y+1.1*stir)*(.2+.8*exp(-da*da/22.))*(.35+1.2*hot)*uGo.x; size=b.x; }
	else { float h=uSun.y*.0174533,g=max(.001,-v.y*.0174533),az=-da*.0174533; vec2 f=(sea(b.xy,uTime)+vec2(cos(b.z*6.2832),sin(b.z*6.2832))*.75*sqrt(b.w))*(.058+.050*uE+.09*stir),want=vec2(clamp(az/(g+max(h,0.)+.03),-.17,.17),(max(h,0.)-g)*.5),m=(f-want)/vec2(.028,.012); s=vec3(exp(-dot(m,m))); p=(.30+1.45*exp(-az*az/.0011)+stir)*(.50+.95*hot)*uGo.y; wide=mix(1.25,2.3,smoothstep(20.,160.,a.z)); size=.55+.5*clamp(30./a.z,0.,1.)+.25*b.z; }
	col=mix(uCol,vec3(1.,.97,.9),.35+.4*hot)*s*p; float k=max(col.r,max(col.g,col.b)); size*=.8+.35*min(k,1.2); r=vec3(size,size*wide+2.6+1.6*min(k,1.),wide); gl_PointSize=2.*r.y*uK; gl_Position=k<.012?vec4(2.,2.,2.,1.):vec4(px/uWin*vec2(2.,-2.)+vec2(-1.,1.),0.,1.); }`;
const DOTF = `${HEAD}
in vec3 col; in vec3 r; out vec4 o; void main(){ vec2 q=(gl_PointCoord*2.-1.)*r.y; float d=length(vec2(q.x/r.z,q.y)); o=vec4(col*(smoothstep(r.x+.6,r.x-.6,d)+exp(-dot(q,q)/(1.6+r.y))*.13*max(col.r,col.g)),0.); }`;

// Туман у края: у самой кромки ровно цвета страницы, выше рвётся клочьями, у солнца чуть тёплый. Он ближе всего к глазу, поэтому за рукой едет сильнее.
const PAPER = `${HEAD}
in vec2 px; out vec4 o; uniform sampler2D uNoise,uTouch; uniform vec2 uWin,uSun; uniform vec3 uTone,uCol; uniform vec4 uP;
void main(){ float y=(uP.z>0.?uWin.y-px.y:px.y)/uWin.y/uP.x,x=(px.x+uP.w)/uWin.y,T=uP.y,s=uP.z>0.?.12:.63; vec2 tu=vec2(px.x,uWin.y-px.y)/uWin,te=vec2(.012,.02); float open=texture(uTouch,tu).g; vec2 way=vec2(texture(uTouch,tu+vec2(te.x,0.)).g-texture(uTouch,tu-vec2(te.x,0.)).g,texture(uTouch,tu+vec2(0.,te.y)).g-texture(uTouch,tu-vec2(0.,te.y)).g); x+=way.x*.10; y=max(0.,y+way.y*.25);
	float low=texture(uNoise,vec2(x*.17+T*.003,s)).r; vec2 a=vec2(x*.52+T*.010,y*.15+s); float n=texture(uNoise,a).r,m=texture(uNoise,a*vec2(2.3,2.9)+vec2(-T*.016,n*.22)).g,l=texture(uNoise,a*vec2(5.2,7.)+vec2(T*.024,m*.2)).b;
	float h=.40+1.25*smoothstep(.30,.72,low)+1.15*(n*.5+m*.32+l*.18-.5),d=clamp(1.-(y-.02)/max(h,.18),0.,1.); d=uP.z>0.?d*d*(3.-2.*d):d*d*mix(1.,3.-2.*d,.35); d*=1.-.84*open*smoothstep(.02,.60,y+.08*open); d=mix(d,1.,smoothstep(.14,.015,y)); float r=(px.x-uSun.x)/uWin.y; vec3 c=mix(uTone,mix(uTone,uCol,.46),(1.-d)*exp(-r*r*2.4)); o=vec4(c*d,d); o.rgb+=(${GRAIN}-.5)/255.*step(d,.99)*d; }`;

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), step = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k), rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const chance = (n) => () => { n = n + 0x6D2B79F5 | 0; let t = Math.imul(n ^ n >>> 15, 1 | n); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

export function light({ canvas, view, mist, mistTop, worlds = WORLDS }) {
	canvas.style.mixBlendMode = 'normal'; let first, me = null; const ready = new Promise((r) => { first = r; }), begin = () => { try { me = build({ canvas, view, mist, mistTop, worlds, drawn: () => first(true) }); } catch (e) { me = null; console.warn('свет:', e?.message || e); } if (!me) { first(false); } };
	begin(); canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); me = null; }); canvas.addEventListener('webglcontextrestored', begin);
	return { draw(now) { if (!me) { return false; } try { return me.draw(now); } catch (e) { me = null; first(false); console.warn('свет:', e?.message || e); return false; } }, point: (x, y) => me?.point(x, y), rest: () => me?.rest(), ready };
}
function build({ canvas, view, mist, mistTop, worlds, drawn }) {
	const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
	if (!gl || !gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) { return null; }
	const info = gl.getExtension('WEBGL_debug_renderer_info'), later = gl.getExtension('KHR_parallel_shader_compile'); if (/swiftshader|basic render|llvmpipe|software/i.test(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER))) { return null; }

	// Видеокарта -----------------------------------------------------------------------------------------------------------------------------------
	const shader = (src, kind) => { const s = gl.createShader(kind); gl.shaderSource(s, src); gl.compileShader(s); return s; }, make = (v, f) => { const p = gl.createProgram(), a = shader(v, gl.VERTEX_SHADER), b = shader(f, gl.FRAGMENT_SHADER); gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p); return { p, a, b }; };
	const progs = Object.fromEntries(Object.entries({ noise: NOISE, veil: VEIL, ray: RAY, fan: FAN, beam: BEAM, tips: TIPS, dew: DEW, paper: PAPER, touch: TOUCH }).map(([k, f]) => [k, make(RECT, f)])); progs.dots = make(DOTS, DOTF);
	const names = (g) => { if (g.u) { return g.u; } if (!gl.getProgramParameter(g.p, gl.LINK_STATUS)) { throw new Error(gl.getShaderInfoLog(g.a) || gl.getShaderInfoLog(g.b) || gl.getProgramInfoLog(g.p)); } g.u = {}; for (let i = 0; i < gl.getProgramParameter(g.p, gl.ACTIVE_UNIFORMS); ++i) { const a = gl.getActiveUniform(g.p, i); g.u[a.name.replace('[0]', '')] = [gl.getUniformLocation(g.p, a.name), a.type]; } return g.u; };
	// шейдеры видеокарта собирает сама, страница в это время живёт; что ещё не собрано, того на картине пока нет
	const built = (...list) => list.every((n) => { const g = progs[n]; return g.ok ||= !later || gl.getProgramParameter(g.p, later.COMPLETION_STATUS_KHR); }), wait = async (...list) => { while (!gl.isContextLost() && !built(...list)) { await new Promise((r) => setTimeout(r, 16)); } };
	const use = (name, set) => { const g = progs[name], u = names(g); gl.useProgram(g.p); let unit = 0; for (const k in set) { const l = u[k], v = set[k]; if (!l) { continue; } if (l[1] === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(l[0], unit++); } else if (typeof v === 'number') { gl.uniform1f(l[0], v); } else { gl[l[1] === gl.FLOAT_VEC2 ? 'uniform2fv' : l[1] === gl.FLOAT_VEC3 ? 'uniform3fv' : 'uniform4fv'](l[0], v); } } gl.activeTexture(gl.TEXTURE0); };
	const knob = (wrap, mip) => { for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE]]) { gl.texParameteri(gl.TEXTURE_2D, k, v); } };
	const target = (w, h, half, wrap, mip) => { const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, half ? gl.RGBA16F : gl.RGBA8, w, h, 0, gl.RGBA, half ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null); knob(wrap, mip); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; };
	const drop = (x) => { if (x) { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.f); } }, onto = (x) => { gl.bindFramebuffer(gl.FRAMEBUFFER, x ? x.f : null); gl.viewport(0, 0, x ? x.w : canvas.width, x ? x.h : canvas.height); };
	const quad = gl.createVertexArray(), buffer = (data) => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); }; gl.bindVertexArray(quad); buffer(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1])); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
	const rect = (name, set, r, win) => { use(name, { uRect: r, uWin: win, ...set }); gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
	// картинку разбирает не главный поток, в видеопамять она уходит по одной за кадр
	const picture = async (src, wide = 0) => {
		if (globalThis.packed) { src = await globalThis.packed(src); } const how = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' };
		try { const a = await fetch(src); if (!a.ok) { throw 0; } const i = await createImageBitmap(await a.blob(), how); if (!wide || i.width <= wide) { return i; } const s = await createImageBitmap(i, { ...how, resizeWidth: wide, resizeHeight: Math.round(wide * i.height / i.width), resizeQuality: 'medium' }); i.close(); return s; } catch { const i = new Image(); i.src = src; await i.decode(); return i; }
	}, frame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r))), texture = async (i) => { await frame(); const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, i); gl.generateMipmap(gl.TEXTURE_2D); knob(false, true); i.close?.(); return t; };

	// Где в мире вода, трава и преграды: берётся из тех же картинок, из которых он нарисован, поэтому сцену можно пересчитать, и свет ляжет сам ------------------
	const known = new Map();
	async function learn(id) {
		const W = worlds[id], out = { plans: [], n: 0, since: 0 }; if (!W || W.photo || !W.plans) { return out; } const dots = [], any = chance(11), plans = W.plans.filter((p) => p.pics); let grass = null;
		for (const p of plans) {
			const pic = await picture(p.pics[3], 1100), [x0, y0, x1, y1] = p.box, ln = Math.log(p.z[1] / p.z[0]), w = pic.width, h = pic.height, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(pic, 0, 0); const d = x.getImageData(0, 0, w, h).data;
			out.plans.push({ t: await texture(pic), box: p.box, move: p.move || 0, z: [p.z[0], ln] }); if (p.z[0] < 40) { grass = p; } await frame();
			// вода только сплошная: блестящая кромка брони это не вода
			const wet = (i) => { const a = d[i] / 255, b = d[i + 2] / 255; return a < .6 ? 0 : p.wet ? step(.30, .62, b * b) : b / a; }, sea = []; for (let i = w * 8; i < d.length - w * 8; i += 4) { if (wet(i) > .6 && wet(i - 12) > .5 && wet(i + 12) > .5 && wet(i - w * 8) > .5 && wet(i + w * 8) > .5) { sea.push(i); } } if (sea.length < 60) { continue; }
			const far = (i) => p.z[0] * Math.exp(d[i + 1] / 255 * ln), L = Array.from({ length: 301 }, () => far(sea[any() * sea.length | 0])).sort((a, b) => a - b)[150] * .0061; for (let n = Math.min(9000, sea.length * 5), left = 4200; n > 0 && left > 0; --n) { const i = sea[any() * sea.length | 0], k = i / 4, ax = x0 + (x1 - x0) * (k % w + any()) / w, z = far(i), off = (ax - W.sun[0] + .4) / 2.6; if (any() > .16 + .84 * Math.exp(-off * off)) { continue; } --left; dots.push(ax, y1 - (y1 - y0) * ((k / w | 0) + any()) / h, z, p.move || 0, z * Math.tan(ax * .0174533) / L, z / L, any(), any()); }
			await frame();
		}
		if (grass) {
			const pics = []; let w = 0, h = 0; for (const f of grass.pics) { const i = await picture(f); w ||= Math.min(2048, i.width); h ||= Math.round(w * i.height / i.width); pics.push(await texture(i)); } await wait('tips'); await frame(); const t = target(w, h); onto(t); gl.disable(gl.BLEND);
			rect('tips', { A: pics[0], B: pics[1], C: pics[2], D: pics[3], uS: grass.scale.slice(0, 4), uH: W.suns, uPx: [1 / w, 1 / h], uWet: grass.wet ? 1 : 0 }, [0, h, w, 0], [w, h]); for (const x of pics) { gl.deleteTexture(x); } out.tips = { ...t, box: grass.box, move: grass.move || 0 };
			const [x0, y0, x1, y1] = grass.box; for (let n = 0; n < 9000; ++n) { dots.push(x0 + (x1 - x0) * any(), y0 + (y1 - y0) * any(), -1, grass.move || 0, .75 + .7 * any() ** 2, 0, any(), any()); }
		}
		if (dots.length) { out.n = dots.length / 8; out.vao = gl.createVertexArray(); gl.bindVertexArray(out.vao); buffer(new Float32Array(dots)); for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); } } return out;
	}
	const world = (id) => { if (!known.has(id)) { known.set(id, null); learn(id).catch((e) => { console.warn('свет:', e.message); return { plans: [], n: 0, since: 0 }; }).then((w) => { known.set(id, w); woken = true; }); } return known.get(id); };

	// Жизнь: E сколько силы в воде и траве, T их часы. Следы руки живут сами по себе. ---------------------------------------------------------------------------
	let E = 1, T = 0, last = 0, came = 0, sunny = 0, was = null, woken = true, spare = 1, easy = 0, healed = false, slow = [], hand = null, trail = 0, field = null, fit = null, fan = '', noise = null; const tone = (h) => tones[h] ||= rgb(h), tones = {}; let home = null;
	function size(v) { const k = Math.min(v.S || 1, 1.25, Math.sqrt(2.4e6 / (v.w * v.h))) * spare, key = [v.w, v.h, k].join(); if (fit?.key === key) { return; } for (const n of ['veil', 'a', 'b']) { drop(fit?.[n]); } canvas.width = Math.round(v.w * k); canvas.height = Math.round(v.h * k); const q = (n) => [Math.max(8, Math.round(v.w / n)), Math.max(8, Math.round(v.h / n))]; fit = { key, k, veil: target(...q(2)), a: target(...q(4), true), b: target(...q(4), true) }; fan = ''; }

	function draw(now) {
		const v = view(); if (!v || !v.w || !v.h || document.hidden || gl.isContextLost()) { return false; }
		// не успевает, рисует мельче; картину долго не звали, значит, она только что появилась на экране
		const gap = last ? now - last : 1e4, dt = clamp(gap / 1000, 0, .05); if (gap < 90) { slow.push(gap); if (slow.length > 45) { slow.shift(); const mean = slow.reduce((a, b) => a + b) / 45; if (spare > .5 && mean > 21) { spare *= .74; slow = []; easy = 0; } else if (spare < 1 && !healed && mean < 17.6 && ++easy > 200) { spare = Math.min(1, spare / .74); healed = true; } } } else { slow = []; } if (gap > 1500 || home !== canvas.parentElement) { home = canvas.parentElement; E = 1; came = trail = 0; hand = null; slow = []; field?.forEach(drop); field = null; } last = now;
		if (was && was.id === v.id) { E += (1 - E) * (1 - Math.exp(-Math.abs(v.day - was.day) * 26 - (Math.abs(v.move[0] - was.move[0]) + Math.abs(v.move[1] - was.move[1])) * 2.2)); } was = { id: v.id, day: v.day, move: [...v.move] };
		const w0 = known.get(v.id); if (v.calm) { E = .5; came = 9; trail = 0; } else { E *= Math.exp(-dt / 5.5); if (E < .015) { E = 0; } T += dt * (.22 + .78 * Math.sqrt(E)); came += w0 && sunny > .3 ? dt : 0; trail = Math.max(0, trail - dt); }
		if (!built('noise', 'paper')) { return true; } size(v); if (!noise) { noise = target(256, 256, false, true, true); onto(noise); gl.disable(gl.BLEND); rect('noise', {}, [0, 0, 1, 1], [1, 1]); gl.bindTexture(gl.TEXTURE_2D, noise.t); gl.generateMipmap(gl.TEXTURE_2D); }
		woken = false; const w = world(v.id), W = worlds[v.id] || WORLDS.strategiya, h = hour(W.day, v.day), top = Math.max(...h.sun, 1e-4), sun = h.sun.map((x) => (x / top) ** (1 / 2.2)), up = step(-.04, .10, v.day) * step(-.34, .22, ((v.mid[1] - (v.sun?.[1] || 0)) * v.deg)), clear = (1 - (v.night || 0)) ** 2 * (1 - (v.blur || 0)); if (w) { w.since += w.since ? dt : .001; if (v.calm) { w.since = 9; } }
		sunny = up; const fade = w ? step(0, .9, w.since) : 0, win = [v.w, v.h], s = v.sun || [0, 0, 0], sd = [(s[0] - v.mid[0]) * v.deg, (v.mid[1] - s[1]) * v.deg], power = clear * fade * up;
		const place = (p) => { const x = (d) => v.mid[0] + (d + v.move[0] * p.move) / v.deg, y = (d) => v.mid[1] - (d + v.move[1] * p.move) / v.deg; return [x(p.box[0]), y(p.box[3]), x(p.box[2]), y(p.box[1])]; };

		// рука ложится в поле мазком от прошлого места до нового
		field ||= [0, 1].map(() => { const x = target(128, 72, true); onto(x); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); return x; });
		if (trail > 0 && built('touch')) { const { x, y, px, py } = hand || { x: -1e4, y: -1e4, px: -1e4, py: -1e4 }, far = Math.hypot(x - px, y - py); onto(field[1]); gl.disable(gl.BLEND); rect('touch', { T: field[0].t, uSeg: [px, py, x, y], uK: [clamp(v.w * .045, 46, 96), clamp(far / 14), Math.exp(-dt / .55), Math.exp(-dt / 1.5)], uSoft: clamp(dt * 9, 0, .5) }, [0, 0, ...win], win); field.reverse(); if (hand) { hand.px = x; hand.py = y; } }

		// преграды и лучи считаются заново, только когда солнце или планы сдвинулись
		const beams = w?.plans.length && built('veil', 'ray', 'fan', 'beam') ? (v.shown ?? 1) * power * step(1.02, .42, v.day) : 0;
		if (beams > .01) { const key = [v.id, ...s, ...v.move, v.deg].map((x) => typeof x === 'number' ? x.toFixed(3) : x).join(); if (fan !== key) { fan = key; onto(fit.veil); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE_MINUS_SRC_ALPHA); for (const p of w.plans) { rect('veil', { D: p.t, uZ: [...p.z, .0026] }, place(p), win); }
			gl.disable(gl.BLEND); const all = [0, 0, ...win], from = [s[0], s[1]]; onto(fit.a); rect('ray', { T: fit.veil.t, uSun: from, uK: [.0125, 1.6, .5] }, all, win); onto(fit.b); rect('ray', { T: fit.a.t, uSun: from, uK: [.15, 1.6, 0] }, all, win); onto(fit.a); rect('fan', { uRay: fit.b.t, uVeil: fit.veil.t, uSun: from }, all, win); onto(fit.b); rect('ray', { T: fit.a.t, uSun: from, uK: [.05, .8, 0] }, all, win); } }

		onto(null); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
		if (beams > .01) { rect('beam', { uVeil: fit.veil.t, uFan: fit.b.t, uNoise: noise.t, uMid: v.mid, uSun: [s[0], s[1]], uCol: sun, uM: [beams * 3.5, 9, T * .012], uDeg: v.deg }, [0, clamp(s[1], 0, v.h), ...win], win); }
		gl.blendFunc(gl.ONE, gl.ONE); const dry = step(1.7, .5, v.day), elev = h.elev, high = step(3, 9, elev), come = [v.mistTop ?? mistTop ? came * .55 - .2 : came, s[0], v.w];
		if (w?.tips && power > .01 && built('dew')) { rect('dew', { uTips: w.tips.t, uMove: v.move, uSky: [s[0], v.w, power * dry * .85, 0], uGo: [elev, high, T, 0], uCol: mix(sun, [1, 1, 1], .35), uTouch: field[0].t, uCome: come }, place(w.tips), win); }
		if (w?.n && power > .01 && built('dots')) { use('dots', { uTips: w.tips?.t || noise.t, uBox: w.tips?.box || [0, 0, 1, 1], uWin: win, uMid: v.mid, uMove: v.move, uSun: sd, uDeg: v.deg, uTime: T, uE: E, uK: fit.k, uElev: elev, uHigh: high, uCol: mix(sun, [1, 1, 1], .30), uGo: [power * dry, power], uTouch: field[0].t, uCome: come }); gl.bindVertexArray(w.vao); gl.drawArrays(gl.POINTS, 0, w.n); }
		gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); [v.mist ?? mist, v.mistTop ?? mistTop].forEach((hex, i) => { if (hex) { const H = v.h * (i ? .46 : .30); rect('paper', { uNoise: noise.t, uTouch: field[0].t, uSun: [s[0], s[1]], uTone: tone(hex), uCol: sun, uP: [i ? .20 : .105, T, i ? -1 : 1, v.move[0] * .42 / v.deg * (i ? -.1 : 1)] }, i ? [0, 0, v.w, H] : [0, v.h - H, v.w, v.h], win); } });
		if (drawn) { const go = drawn; drawn = null; requestAnimationFrame(go); } return !w || woken || !v.calm && (E > 0 || trail > 0 || came < 6 && sunny > .3);
	}
	function point(x, y) { if (hand && Math.hypot(x - hand.x, y - hand.y) < 400) { hand.x = x; hand.y = y; trail = 6; } else { hand = { x, y, px: x, py: y }; } }
	function rest() { E = trail = 0; hand = null; }
	return { draw, point, rest };
}
