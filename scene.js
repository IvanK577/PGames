// Картина и полоса под ней. Землю, технику, лес и горы посчитал Blender: каждый план отдельно, со своими источниками света и глубиной.
// Небо, дымку, туман, солнце и свет на полосе считает шейдер, поэтому солнце идёт плавно, тени не двоятся, планы сдвигаются за указателем.
// Сам по себе не рисует: draw() зовут, когда что-то изменилось.
const HEAD = `#version 300 es
precision highp float; precision highp sampler2D;`;
const QUAD = `${HEAD}
layout(location=0) in vec2 p; uniform vec4 uBox; out vec2 q; void main(){ q=vec2(p.x,1.-p.y); gl_Position=vec4(mix(uBox.xy,uBox.zw,p)*2.-1.,0.,1.); }`;

// Воздух: сколько света приходит с направления v (градусы: вправо от середины кадра, вверх от горизонта). Тем же светится дымка перед далёким.
const AIR = `
uniform vec4 uCam; uniform vec2 uSun; uniform vec3 uZen,uMid,uWarm,uHor,uAway,uNear,uWide,uFar; uniform vec4 uAir; uniform vec4 uFog;
vec2 look(){ return (gl_FragCoord.xy-uCam.xy)*uCam.z; }
vec3 air(vec2 v){
	float e=.5*(v.y+sqrt(v.y*v.y+.09)); vec2 d=(v-uSun)*vec2(uAir.z,1.); float t=length(d),k=(v.x-uSun.x)/uAir.w,side=1./(1.+k*k);
	vec3 low=mix(mix(uMid,uWarm,.35),uWarm,side),h=mix(uAway,uHor,side);
	return uZen+(uMid-uZen)*exp(-e/uAir.y)+(low-uMid)*exp(-e/uAir.x)+(h-low)*exp(-e/(uAir.x*.36))+uNear*exp(-t*1.9)+uWide*exp(-t/1.9)+uFar*exp(-t/6.5); }`;

const NOISE = `${HEAD}
in vec2 q; out vec4 o;
vec2 h2(vec2 p){ p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))); return fract(sin(p)*43758.5453)*2.-1.; }
float g(vec2 p,vec2 per){ vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);
	#define C(a,b) dot(h2(mod(i+vec2(a,b),per)),f-vec2(a,b))
	return mix(mix(C(0,0),C(1,0),u.x),mix(C(0,1),C(1,1),u.x),u.y); }
float f(vec2 p,vec2 per,int n){ float v=0.,a=.5; for(int i=0;i<n;++i){ v+=g(p,per)*a; p*=2.; per*=2.; a*=.52; } return v; }
void main(){ vec2 a=vec2(4.,4.),w=vec2(f(q*a+3.,a,4),f(q*a+9.,a,4)); float soft=f((q*a)+w*.9,a,6),bill=0.,m=.5; vec2 p=q*a+w*.5,r=a; for(int i=0;i<6;++i){ bill+=abs(g(p,r))*m; p*=2.; r*=2.; m*=.5; }
	vec2 l=vec2(3.,12.); float str=f(q*l+w*vec2(.6,1.6),l,6); vec2 k=vec2(2.,2.); o=vec4(soft*.9+.5,1.-bill*1.6,str*.95+.5,f(q*k+20.,k,3)*1.1+.5); }`;

const SKY = `${HEAD}${AIR}
in vec2 q; out vec4 o; uniform sampler2D uNoise; uniform vec3 uDisc,uCloud,uCloudLit; uniform vec4 uOrb; uniform vec4 uStreak;
void main(){ vec2 v=look(); vec3 c=air(v); float e=max(v.y,.02);
	vec2 k=vec2((v.x+uStreak.x)*.030/(1.+e*.05),log(e+.35)*.55+uStreak.y); vec4 n=texture(uNoise,k),n2=texture(uNoise,k*vec2(2.7,2.1)+.37);
	float d=smoothstep(uStreak.z,uStreak.z+.30,n.b*.72+n2.b*.28)*smoothstep(.05,.9,e)*exp(-e/uStreak.w);
	float t=length((v-uSun)*vec2(.55,1.)); vec3 lit=uCloudLit*exp(-t/2.6)+uCloud; c=mix(c,lit*(.75+.5*n2.r),d*.8);
	float r=length(v-uSun),R=uOrb.x,w=uCam.z*.75,m=smoothstep(R+w,R-w,r)*uOrb.y,mu=sqrt(max(0.,1.-r*r/(R*R)));
	vec3 limb=pow(vec3(max(mu,.02)),vec3(.16,.34,.62)); float low=clamp((v.y-uSun.y)/(2.*R)+.5,0.,1.); vec3 disc=uDisc*limb*mix(vec3(1.,.72,.45),vec3(1.),mix(1.,low,uOrb.w));
	o=vec4(mix(c,c*.25+disc,m),1.); }`;

const PLAN = `${HEAD}${AIR}
in vec2 q; out vec4 o; uniform sampler2D A,B,C,D,uNoise; uniform vec4 uS,uSunW; uniform vec2 uS2; uniform vec3 uSunL,uGlowL,uDomeL; uniform vec4 uZ; uniform vec4 uLow; uniform vec3 uGain; uniform vec4 uPool; uniform vec4 uCover;
void main(){ vec3 d=texture(D,q).rgb; float al=d.r; if(al<.003){ discard; }
	vec2 v=look(); vec3 a=texture(A,q).rgb,b=texture(B,q).rgb,c=texture(C,q).rgb; a*=a; b*=b;
	float sun=dot(vec4(a,b.r)*uS,uSunW); vec3 col=c*(uSunL*sun*uGain.x+uGlowL*b.g*uS2.x*uGain.y+uDomeL*b.b*uS2.y*uGain.z);
	float z=uZ.x*exp(d.g*uZ.y);
	// тень облака: уходит справа налево, дальнее освещается чуть раньше ближнего
	if(uCover.y>0.){ float n=texture(uNoise,vec2(v.x*.05+.2,log(z)*.4)).r-.5; float k=smoothstep(-uCover.z,uCover.z,v.x-uCover.x+n*5.+log(z)*.35); col-=c*uSunL*sun*uGain.x*uCover.y*(1.-k); col+=c*uSunL*sun*uGain.x*uCover.w*k*(1.-k)*4.; }
	// Блестящее отражает живое небо. Вода и лужи: небо, перевёрнутое через горизонт, и дорожка от солнца; броня и глина: небо повыше.
	if(d.b>.02){ float m=uPool.w>.5?d.b*d.b:d.b/max(al,.01); vec2 w=uPool.z>0.?vec2(v.x*.0174533,1.)*(uPool.z/max(-v.y*.0174533,.0015)):vec2(v.x,v.y*3.); vec2 n=texture(uNoise,w*uPool.x).ra-.5,n2=texture(uNoise,w*uPool.x*3.7+.31).ra-.5; vec2 rip=(n*.65+n2*.5)*uPool.y;
		float wet=uPool.w>.5&&uPool.z<=0.?smoothstep(.30,.62,m):1.; vec2 u=mix(vec2(v.x+1.5,5.),vec2(v.x+rip.x,-v.y+abs(rip.y)*.8),wet); float s=length((u-uSun)*vec2(1.,.55)); vec3 sky=air(u)*.9+(uNear*5.+uWide)*smoothstep(.55,.12,s)*wet;
		col=uPool.w>.5?col+sky*m*al:mix(col,sky*al,m); }
	// дымка по глубине и туман, который лежит в низине
	float s=v.y*.0174533,f=uLow.x,H=uLow.y,h0=exp(f/H),n=texture(uNoise,vec2(v.x*.055+uLow.w,log(z)*.31)).r;
	float run=abs(s)>1e-4?H*(exp(clamp((f-z*s)/H,-40.,6.))-h0)/-s:h0*z; float tau=z*.001*uFog.x+max(0.,run)*uLow.z*mix(.25,1.75,n);
	vec3 T=exp(-tau*vec3(.86,1.,1.18)); float kk=(v.x-uSun.x)/2.6; vec3 far=mix(mix(uMid,uAway,.5),air(vec2(v.x,max(v.y,uFog.y))),.30+.60/(1.+kk*kk))*uFog.z; o=vec4(col*T+far*(1.-T)*al,al); }`;

const MIST = `${HEAD}${AIR}
in vec2 q; out vec4 o; uniform sampler2D uNoise; uniform vec4 uM,uN; uniform vec3 uTint;
void main(){ vec2 v=look(); float n=texture(uNoise,vec2(v.x*uN.x+uN.z,v.y*uN.y+uN.w)).r,n2=texture(uNoise,vec2(v.x*uN.x*2.7+uN.w,v.y*uN.y*1.9-uN.z)).g;
	float t=v.y-uM.x-(n-.5)*uM.z*2.-(n2-.5)*uM.z*.7; float a=clamp(uM.w*exp(-max(0.,t)/uM.y)*mix(.35,1.25,n)*smoothstep(-1.,.4,n2+.6),0.,1.); float k=(v.x-uSun.x)/2.2,near=1./(1.+k*k); vec3 c=mix(mix(uMid,uAway,.55),air(vec2(v.x,max(v.y,uFog.y))),.18+.62*near)*uTint; o=vec4(c*a,a); }`;

const DOWN = `${HEAD}
in vec2 q; out vec4 o; uniform sampler2D T; uniform vec4 uPx; void main(){ vec2 u=vec2(q.x,1.-q.y),d=uPx.xy; vec3 c=texture(T,u).rgb*.25;
	c+=(texture(T,u+d*vec2(1.,1.)).rgb+texture(T,u+d*vec2(-1.,1.)).rgb+texture(T,u+d*vec2(1.,-1.)).rgb+texture(T,u+d*vec2(-1.,-1.)).rgb)*.125;
	c+=(texture(T,u+d*vec2(2.,0.)).rgb+texture(T,u+d*vec2(-2.,0.)).rgb+texture(T,u+d*vec2(0.,2.)).rgb+texture(T,u+d*vec2(0.,-2.)).rgb)*.0625; o=vec4(min(c,vec3(uPx.z)),1.); }`;
const UP = `${HEAD}
in vec2 q; out vec4 o; uniform sampler2D T; uniform vec4 uPx; void main(){ vec2 u=vec2(q.x,1.-q.y),d=uPx.xy; vec3 c=texture(T,u).rgb*4.;
	c+=(texture(T,u+vec2(d.x,0.)).rgb+texture(T,u-vec2(d.x,0.)).rgb+texture(T,u+vec2(0.,d.y)).rgb+texture(T,u-vec2(0.,d.y)).rgb)*2.;
	c+=texture(T,u+d).rgb+texture(T,u-d).rgb+texture(T,u+vec2(d.x,-d.y)).rgb+texture(T,u+vec2(-d.x,d.y)).rgb; o=vec4(c/16.*uPx.z,1.); }`;
// Не в фокусе: светлое расплывается кружками, как в объективе. Второй короткий проход закрывает промежутки между пробами первого.
const BLUR = `${HEAD}
in vec2 q; out vec4 o; uniform sampler2D T; uniform vec4 uPx; void main(){ vec2 u=vec2(q.x,1.-q.y); vec3 s=vec3(0.); float w=0.,a=.3; mat2 r=mat2(-.7373688,.6754904,-.6754904,-.7373688); vec2 d=vec2(cos(a),sin(a));
	for(int i=0;i<int(uPx.w);++i){ d=r*d; float k=sqrt((float(i)+.5)/uPx.w); vec3 c=min(texture(T,u+d*k*uPx.xy).rgb,vec3(14.)); float g=mix(1.,.6+.4*smoothstep(.55,1.,k)+dot(c,vec3(.10)),uPx.z); s+=c*g; w+=g; } o=vec4(s/w,1.); }`;

const LAST = `${HEAD}
in vec2 q; out vec4 o; uniform sampler2D T,G,F,uNoise; uniform vec4 uOut; uniform vec4 uVeil; uniform vec3 uVeilC; uniform vec4 uGrade;
vec3 film(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){ vec2 u=vec2(q.x,1.-q.y); vec3 c=texture(T,u).rgb,g=texture(G,u).rgb; if(uOut.z>0.){ c=mix(c,texture(F,u).rgb,uOut.z); } c=mix(c,g,uOut.y);
	vec2 v=(u-.5)*vec2(uOut.w,1.); c*=1.-uGrade.x*smoothstep(.25,1.05,length(v));
	if(uVeil.x>0.){ vec2 k=u*vec2(uOut.w,1.); float n=texture(uNoise,k*.20+vec2(uVeil.z,.1)).r,n2=texture(uNoise,k*.5+vec2(-uVeil.z*1.7,.6)).g; float d=uVeil.x*2.05-mix(u.y,1.-u.x,uVeil.y)*.95-(n-.5)*.9-(n2-.5)*.3; float a=smoothstep(0.,.62,d)*uVeil.w; c=mix(c,mix(uVeilC*mix(.95,1.04,n),g,.20),a); }
	c=film(c*uOut.x); float l=dot(c,vec3(.2126,.7152,.0722)); c=pow(max(mix(vec3(l),c,uGrade.y),0.),vec3(1./2.2));
	c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.; o=vec4(c,1.); }`;

// Готовый снимок вместо планов: в свой цвет, время суток меняет только силу и теплоту света
const PHOTO = `${HEAD}
in vec2 q; out vec4 o; uniform sampler2D T; uniform vec4 uFit; uniform vec3 uTint;
void main(){ vec3 y=min(pow(texture(T,(q-.5)*uFit.xy+uFit.zw).rgb,vec3(2.2)),vec3(.985)),a=2.51-2.43*y,b=.03-.59*y,c=-.14*y; o=vec4((-b+sqrt(b*b-4.*a*c))/(2.*a)*uTint,1.); }`;

// Полоса: подоконник под картиной. В тени холодная, где лёг свет тёплая; у края света видно, что она штукатурная.
const SILL = `${HEAD}
in vec2 q; out vec4 o; uniform sampler2D uNor; uniform vec4 uSize; uniform vec4 uSeg[4]; uniform vec3 uLitC[4]; uniform vec3 uShade,uShade2; uniform vec4 uRake; uniform vec4 uWarm;
void main(){ vec2 p=q*uSize.xy; float u=uSize.z,v=q.y,top=uSize.w; vec3 s=texture(uNor,p/(uRake.w*u)).rgb; vec2 n=(s.rg*2.-1.)*uRake.z; float a=s.b*2.-1.;
	float light=0.,near=1e4; vec3 warm=vec3(0.),bounce=vec3(0.); float lean=(.5-v)*uRake.x;
	for(int i=0;i<4;++i){ vec4 g=uSeg[i]; if(g.z<=0.||g.w<=0.){ continue; } float l0=g.x+lean,l1=g.y+lean,pen=(.7+v*1.6)*u; float l=(g.x<=0.?1.:smoothstep(l0-pen,l0+pen,p.x))*smoothstep(l1+pen,l1-pen,p.x)*g.w; float d=min(abs(p.x-l1),g.x<=0.?1e4:abs(p.x-l0)); if(l>light){ light=l; warm=uLitC[i]; } near=min(near,d); bounce+=uLitC[i]*g.w*exp(-max(0.,max(p.x-l1,l0-p.x))/(38.*u)); }
	// свет идёт справа сверху почти вдоль камня: рельеф сильнее всего виден у самого края света
	float edge=exp(-near/(90.*u)),rake=dot(n,vec2(.86,-.51)),big=texture(uNor,p/(uRake.w*u*3.1)+.37).b*2.-1.;
	vec3 lit=warm*(1.+rake*mix(.26,.85,edge)+a*.045+big*.035)*mix(1.035,.955,v);
	vec3 sh=mix(uShade,uShade2,v)*(1.+n.y*-.34+n.x*.10+a*.10+big*.08)+bounce*uWarm.x*(1.+rake*.6)*(1.-light);
	vec3 c=mix(sh,lit,light);
	// верхняя кромка: узкая грань, которая ловит небо
	float t=p.y/top; if(t<1.){ c=mix(uWarm.yzw,warm*1.16+.03,light)*mix(1.06,.95,t)*(1.+a*.06); } c*=1.-.24*exp(-max(0.,p.y-top)/(3.4*u))*step(1.,t)*(1.-.45*light); c+=vec3(1.,.96,.9)*exp(-abs(p.y-top)/(.55*u))*mix(.06,.16,light);
	c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.; o=vec4(c,1.); }`;

// Цвет экрана в свет сцены: обратная кривая плёнки. Так небо задаётся тем цветом, каким его увидит человек.
export const seen = (hex, much = 1) => [1, 3, 5].map((i) => { const y = Math.min(.985, (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2), a = 2.51 - 2.43 * y, b = .03 - .59 * y, c = -.14 * y; return (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a) * much; });
// Свет сцены в цвет экрана, для первого кадра и для окна без видеокарты
export const film = (c) => `rgb(${c.map((x) => Math.round(255 * Math.min(1, Math.max(0, x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14))) ** (1 / 2.2))).join(' ')})`;
export const mix = (a, b, k) => Array.isArray(a) ? a.map((x, i) => x + (b[i] - x) * k) : a + (b - a) * k;
// Время суток: значения между ключами
export const at = (keys, t) => { let i = 0; while (i < keys.length - 2 && t > keys[i + 1].t) { ++i; } const a = keys[i], b = keys[i + 1], k = Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t))), out = {}; for (const n in a) { if (n !== 't') { out[n] = mix(a[n], b[n], k); } } return out; };

export class Scene {
	constructor(canvas) {
		const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
		if (!gl || !gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) { throw new Error('нет WebGL2'); }
		// без настоящей видеокарты рисовал бы процессор, по полсекунды на кадр: лучше картина не в фокусе
		const info = gl.getExtension('WEBGL_debug_renderer_info'); if (/swiftshader|basic render|llvmpipe|software/i.test(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER))) { throw new Error('рисует процессор'); }
		this.canvas = canvas; this.worlds = new Map();
		const vs = (src, kind) => { const s = gl.createShader(kind); gl.shaderSource(s, src); gl.compileShader(s); return s; }, vert = vs(QUAD, gl.VERTEX_SHADER); this.later = gl.getExtension('KHR_parallel_shader_compile');
		const prog = (fs) => { const p = gl.createProgram(), s = vs(fs, gl.FRAGMENT_SHADER); gl.attachShader(p, vert); gl.attachShader(p, s); gl.linkProgram(p); return { p, s }; };
		this.know = (x) => { const { p, s } = x; if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { throw new Error(gl.getProgramInfoLog(p) || gl.getShaderInfoLog(s) || 'шейдер'); } const u = x.u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); ++i) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = [gl.getUniformLocation(p, a.name), a.type]; } return u; };
		this.prog = {}; for (const [k, v] of Object.entries({ noise: NOISE, sky: SKY, plan: PLAN, mist: MIST, down: DOWN, up: UP, blur: BLUR, last: LAST, sill: SILL, photo: PHOTO })) { this.prog[k] = prog(v); }
		const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
		this.probe = this.target(64, 40, gl.RGBA8, gl.UNSIGNED_BYTE); this.seen = new Uint8Array(64 * 40 * 4); this.plaster = this.dot([128, 128, 255]);
	}
	// Видеокарта собирает шейдеры сама по себе, окно в это время живёт
	async ready() { const gl = this.gl, x = this.later; if (x) { while (Object.values(this.prog).some(({ p }) => !gl.getProgramParameter(p, x.COMPLETION_STATUS_KHR))) { await new Promise((r) => setTimeout(r, 8)); } } this.cloud(); return this; }
	cloud() { if (this.noise) { return; } const gl = this.gl; this.noise = this.target(1024, 1024, gl.RGBA8, gl.UNSIGNED_BYTE, true); this.use('noise', {}, this.noise); gl.bindTexture(gl.TEXTURE_2D, this.noise.t); gl.generateMipmap(gl.TEXTURE_2D); }
	knob(wrap, mip) { const gl = this.gl; for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE]]) { gl.texParameteri(gl.TEXTURE_2D, k, v); } }
	target(w, h, inner, type, wrap) { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, gl.RGBA, type, null); this.knob(wrap, wrap); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; }
	dot(c) { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([...c, 255])); this.knob(true); return t; }
	// Картинку разбирает не главный поток, в видеопамять она уходит по одной за кадр: полоса в это время едет ровно
	// half: картина всё равно не в фокусе, вдвое меньшая выглядит так же и занимает вчетверо меньше памяти
	async pic(src, wrap, half) {
		if (globalThis.packed) { src = await globalThis.packed(src); } const gl = this.gl; let i;
		try { const a = await fetch(src); if (!a.ok) { throw 0; } i = await createImageBitmap(await a.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); } catch { i = new Image(); if (src.startsWith('http')) { i.crossOrigin = 'anonymous'; } i.src = src; await i.decode(); }
		if (half) { try { const s = await createImageBitmap(i, { resizeWidth: i.width >> 1, resizeHeight: i.height >> 1, resizeQuality: 'medium', colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); i.close?.(); i = s; } catch {} }
		const mine = this.line, last = (async () => { await mine; await new Promise((r) => setTimeout(r, 0)); })(); this.line = last; await last; if (gl.isContextLost()) { return null; }
		const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, i); gl.generateMipmap(gl.TEXTURE_2D); this.knob(wrap, true); i.close?.(); return t;
	}
	// w, h точки экрана, sill высота полосы внизу
	size(w, h, sill) {
		if (this.w === w && this.h === h - sill && this.s === sill) { return; }
		const gl = this.gl; this.canvas.width = w; this.canvas.height = h; this.w = w; this.h = h - sill; this.s = sill;
		for (const x of [this.hdr, this.soft, this.even, ...this.chain || [], ...this.rise || []]) { if (x) { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.f); } }
		const make = (a, b) => this.target(Math.max(2, a), Math.max(2, b), gl.RGBA16F, gl.HALF_FLOAT); this.hdr = make(w, this.h); this.soft = make(w >> 1, this.h >> 1); this.even = make(w >> 1, this.h >> 1); this.chain = []; this.rise = [];
		for (let i = 1; i <= 6; ++i) { this.chain.push(make(w >> i, this.h >> i)); if (i < 6) { this.rise.push(make(w >> i, this.h >> i)); } }
	}
	use(name, set, to, box = [0, 0, 1, 1], port) {
		const gl = this.gl, x = this.prog[name], p = x.p, u = x.u || this.know(x); gl.useProgram(p); let unit = 0; set = { uBox: box, ...set };
		for (const k in set) { const l = u[k]; if (!l) { continue; } const v = set[k]; if (l[1] === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(l[0], unit++); } else if (typeof v === 'number') { gl.uniform1f(l[0], v); } else { gl[l[1] === gl.FLOAT_VEC2 ? 'uniform2fv' : l[1] === gl.FLOAT_VEC3 ? 'uniform3fv' : 'uniform4fv'](l[0], v); } }
		gl.activeTexture(gl.TEXTURE0); gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.f : null); gl.viewport(...(port || [0, 0, to ? to.w : this.w, to ? to.h : this.h])); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
	}
	// В видеопамяти все миры, пока окно на виду; лишние (больше четырёх) отпускаются, а пока идёт игра, остаётся только тот, что на экране
	load(id, world, half) {
		if (half) { id += ' half'; }
		if (!this.worlds.has(id)) { this.worlds.set(id, (async () => { if (world.photo) { return { ...world, tex: await this.pic(world.photo, false, half), plans: [] }; } return { ...world, plans: await Promise.all(world.plans.map(async (p) => p.mist ? p : { ...p, tex: await Promise.all(p.pics.map((f) => this.pic(f, false, half))) })) }; })()); }
		const job = this.worlds.get(id); this.worlds.delete(id); this.worlds.set(id, job); while (this.worlds.size > 4) { this.free([...this.worlds.keys()].find((k) => k !== this.hold && k !== id)); } return job; // hold: мир, который сейчас на экране
	}
	async free(id) { const job = this.worlds.get(id); this.worlds.delete(id); const w = await job.catch(() => null); if (w) { for (const t of [w.tex, ...w.plans.flatMap((p) => p.tex || [])]) { if (t) { this.gl.deleteTexture(t); } } } }
	empty(but) { for (const id of [...this.worlds.keys()]) { if (id !== but) { this.free(id); } } }
	// f: { world, day (−.35 ночь … 1 утро), sun: [x, y] градусы, deg: градусов в точке, mid: [x, y] где на экране середина сцены и горизонт, move: сдвиг указателя, orb: размер солнца,
	//      blur: 0…1 не в фокусе, veil: [сколько тумана, откуда, фаза, плотность], veilc, flash: вспышка света, sill: полоса }   S: точек экрана в точке окна
	draw(f, S = 1, probe = true) {
		this.cloud(); const gl = this.gl, W = f.world, k = at(W.day, f.day), flash = 1 + (f.flash || 0), air = { uCam: [f.mid[0] * S, this.h - f.mid[1] * S, f.deg / S, 0], uSun: f.sun, uZen: k.zen, uMid: k.mid, uWarm: k.warm, uHor: k.hor, uAway: k.away, uNear: k.near.map((x) => x * flash), uWide: k.wide.map((x) => x * flash), uFar: k.far, uAir: W.air, uFog: [k.haze, W.fogline ?? -.15, 1, 0] };
		gl.disable(gl.BLEND); if (W.tex) { const A = W.ratio, a = this.w / this.h, sx = a > A ? 1 : a / A, sy = a > A ? A / a : 1, z = .965, [fx, fy] = W.focus; this.use('photo', { T: W.tex, uFit: [sx * z, sy * z, Math.max(sx * z / 2, Math.min(1 - sx * z / 2, fx)) + f.move[0] * .004, Math.max(sy * z / 2, Math.min(1 - sy * z / 2, fy)) + f.move[1] * .004], uTint: k.tint.map((x) => x * flash) }, this.hdr); } else { this.use('sky', { ...air, uNoise: this.noise.t, uDisc: k.disc, uOrb: [f.orb, f.orbShow ?? 1, 1, k.low], uCloud: k.cloud, uCloudLit: k.lit, uStreak: W.streak }, this.hdr); }
		gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
		const e = k.elev, H = W.suns, w = [0, 0, 0, 0]; if (e <= H[0]) { w[0] = Math.max(0, e / H[0]) ** 1.5; } else { for (let i = 0; i < 3; ++i) { if (e <= H[i + 1] || i === 2) { const t = Math.min(1, (e - H[i]) / (H[i + 1] - H[i])); w[i] = 1 - t; w[i + 1] = t; break; } } }
		const spot = (x, y) => [(f.mid[0] + x / f.deg) * S / this.w, 1 - (f.mid[1] - y / f.deg) * S / this.h];
		for (const p of W.plans) {
			const m = p.move || 0, dx = f.move[0] * m, dy = f.move[1] * m, cam = { ...air, uCam: [air.uCam[0] + dx / f.deg * S, air.uCam[1] + dy / f.deg * S, f.deg / S, 0], uSun: [f.sun[0] - dx, f.sun[1] - dy], uFog: [k.haze * (p.haze ?? 1), W.fogline ?? -.15, 1, 0] };
			if (p.mist) { const [a, b, c, d] = p.mist; this.use('mist', { ...cam, uNoise: this.noise.t, uM: [a, b, c, d * k.mist * (f.mist ?? 1)], uN: p.grain, uTint: k.mistc }, this.hdr); continue; }
			const [x0, y0, x1, y1] = p.box, a = spot(x0 + dx, y0 + dy), b = spot(x1 + dx, y1 + dy);
			this.use('plan', { ...cam, A: p.tex[0], B: p.tex[1], C: p.tex[2], D: p.tex[3], uNoise: this.noise.t, uS: p.scale.slice(0, 4), uS2: p.scale.slice(4), uSunW: w, uSunL: k.sun.map((x) => x * flash), uGlowL: k.glow, uDomeL: k.dome, uZ: [p.z[0], Math.log(p.z[1] / p.z[0]), 0, 0], uLow: [p.low?.[0] ?? -10, p.low?.[1] ?? 5, (p.low?.[2] ?? 0) * k.mist, p.low?.[3] ?? 0], uGain: p.gain || [1, 1, 1], uPool: [p.pool?.[0] ?? .9, p.pool?.[1] ?? .5, p.pool?.[2] ?? 0, p.wet ? 1 : 0], uCover: f.cover || [0, 0, 1, 0] }, this.hdr, [...a, ...b]);
		}
		gl.disable(gl.BLEND);
		let from = this.hdr; for (const c of this.chain) { this.use('down', { T: from.t, uPx: [1 / from.w, 1 / from.h, 60, 0] }, c); from = c; }
		for (let i = this.rise.length - 1; i >= 0; --i) { const to = this.rise[i]; this.use('up', { T: from.t, uPx: [1 / from.w, 1 / from.h, 1, 0] }, to); gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, W.spread ?? .55); gl.blendFunc(gl.ONE_MINUS_CONSTANT_ALPHA, gl.CONSTANT_ALPHA); this.use('up', { T: this.chain[i].t, uPx: [0, 0, 1, 0] }, to); gl.disable(gl.BLEND); from = to; }
		const blur = f.blur || 0; if (blur > 0) { const r = blur * (W.lens ?? .030); this.use('blur', { T: this.chain[r * this.h > 9 ? 1 : 0].t, uPx: [r * this.h / this.w, r, 1, 72] }, this.soft); this.use('blur', { T: this.soft.t, uPx: [r * .22 * this.h / this.w, r * .22, 0, 24] }, this.even); }
		const last = { T: this.hdr.t, G: this.rise[Math.min(3, Math.round(blur * 3))].t, // чем сильнее расфокус, тем шире свечение: резкого в нём не остаётся
			 F: this.even.t, uNoise: this.noise.t, uOut: [W.exposure ?? 1, W.bloom ?? .12, Math.min(1, blur * 6), this.w / this.h], uVeil: f.veil || [0, 0, 0, 1], uVeilC: f.veilc || k.mid, uGrade: [W.edge ?? .2, W.rich ?? 1, 0, 0] };
		if (probe) { this.use('last', last, this.probe); gl.readPixels(0, 0, 64, 40, gl.RGBA, gl.UNSIGNED_BYTE, this.seen); }
		this.use('last', last, null, undefined, [0, this.s, this.w, this.h]);
		if (f.sill) { const s = f.sill; this.use('sill', { uNor: this.plaster, uSize: [this.w, this.s, S * s.unit, s.top * S * s.unit], uSeg: s.seg.flatMap((g) => [g[0] * S, g[1] * S, g[2], g[3]]), uLitC: s.lit.flat(), uShade: s.shade, uShade2: s.shade2, uRake: [s.lean * S, 0, s.relief, s.grain], uWarm: [s.bounce, ...s.rim] }, null, undefined, [0, 0, this.w, this.s]); }
		return k;
	}
	// Яркость картины под прямоугольником (доли картины 0…1): [самая тёмная, средняя, самая светлая]
	light(x0, y0, x1, y1) {
		let lo = 1, hi = 0, sum = 0, n = 0; const c = (v) => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; };
		for (let y = Math.floor(y0 * 40); y < Math.ceil(y1 * 40); ++y) { for (let x = Math.floor(x0 * 64); x < Math.ceil(x1 * 64); ++x) { const i = ((39 - Math.max(0, Math.min(39, y))) * 64 + Math.max(0, Math.min(63, x))) * 4, l = .2126 * c(this.seen[i]) + .7152 * c(this.seen[i + 1]) + .0722 * c(this.seen[i + 2]); lo = Math.min(lo, l); hi = Math.max(hi, l); sum += l; ++n; } }
		return [lo, sum / Math.max(1, n), hi];
	}
}
