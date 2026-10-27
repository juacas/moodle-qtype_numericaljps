/* SVG equations and graphs rendered on a white WebGL canvas. Adapted from the supplied background demo. */
(()=>{'use strict';
const canvas=document.getElementById('math-background');
const options={speed:.65,opacity:.28};
const minMotifs=24,maxMotifs=80,pixelsPerMotif=18000;
const pointerRange=16,pointerParallax=3.5,pointerSmoothing=.10;
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
let paused=reduced.matches, destroyed=false, time=0,last=0,raf=0,W=innerWidth,H=innerHeight;
let pointer=[0,0],smooth=[0,0];
const listeners=[];function on(el,type,fn){el.addEventListener(type,fn);listeners.push(()=>el.removeEventListener(type,fn));}
const formulas=['y = ax² + bx + c','tan² θ + 1 = sec² θ','sin² θ + cos² θ = 1','y = ½ x + 2','f(x) = 4 + 6x + 2x²','y = ax³ + bx² + cx + d','cot² θ + 1 = csc² θ','f(x) = (x + 3)² − 2','y = −x + 5','eⁱᶿ = cos θ + i sin θ','∇ × E = −∂B/∂t','∫ x² dx = x³/3 + C','det(A − λI) = 0','P(A|B) = P(A∩B)/P(B)'];
function svg(body,w=400,h=280){return `<svg xmlns="http://www.w3.org/2000/svg" width="${w*2}" height="${h*2}" viewBox="0 0 ${w} ${h}"><g fill="none" stroke="#176fc1" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</g></svg>`;}
function graph(kind){let ticks='';for(let i=-4;i<=4;i++){if(i)ticks+=`<path stroke-width="1" d="M${200+i*28} 134v12 M194 ${140+i*25}h12"/>`;}
let curve='';
if(kind===0)curve='<path d="M98 22 Q200 490 302 22"/>';
if(kind===1)curve='<circle cx="200" cy="140" r="88"/>';
if(kind===2)curve='<path d="M72 240L322 40 M72 40L322 240"/>';
if(kind===3)curve='<path d="M75 240L200 46L325 240"/>';
if(kind===4)curve='<path d="M65 250 C135 -290 250 560 335 25"/>';
if(kind===5)curve='<path d="M215 20 Q215 115 335 121 M65 159 Q185 159 185 260"/>';
return svg(`<g stroke-width="1.15"><path d="M35 140H360 M200 265V15"/><path fill="#176fc1" stroke="none" d="M360 140l-12 -4v8z M200 15l-4 12h8z"/>${[0,4].includes(kind)?ticks:''}</g>${curve}`);}
function csvTable(){return svg(`<g stroke-opacity=".58" stroke-width="1.35"><path d="M18 12h364v162H18z M18 48h364 M18 80h364 M18 112h364 M18 144h364 M142 12v162 M264 12v162"/></g><g fill="#176fc1" fill-opacity=".9" stroke="none" font-family="ui-monospace,monospace" font-size="15"><text x="29" y="36">time_s</text><text x="153" y="36">voltage_V</text><text x="276" y="36">sample</text><text x="29" y="70">0.00</text><text x="153" y="70">1.24</text><text x="276" y="70">0</text><text x="29" y="102">0.01</text><text x="153" y="102">1.31</text><text x="276" y="102">1</text><text x="29" y="134">0.02</text><text x="153" y="134">1.18</text><text x="276" y="134">2</text><text x="29" y="166">0.03</text><text x="153" y="166">0.96</text><text x="276" y="166">3</text></g>`,400,186);}
function codeCard(){return svg(`<g stroke="none" font-family="ui-monospace,monospace" font-size="17"><text x="15" y="37" fill="#3475b8">frequency</text><text x="110" y="37" fill="#38506a">=</text><text x="128" y="37" fill="#16826e">1200</text><text x="15" y="77" fill="#3475b8">times</text><text x="64" y="77" fill="#38506a">=</text><text x="82" y="77" fill="#d17a36">[0, 0.01, 0.02]</text><text x="15" y="117" fill="#3475b8">signal</text><text x="72" y="117" fill="#38506a">=</text><text x="90" y="117" fill="#7658ad">frequency</text><text x="185" y="117" fill="#38506a">*</text><text x="204" y="117" fill="#7658ad">times</text><text x="15" y="157" fill="#3475b8">outputvars</text><text x="104" y="157" fill="#38506a">=</text><text x="122" y="157" fill="#d17a36">[signal]</text></g>`,400,186);}
function graph3D(){let paths='';const project=(i,j)=>{const u=i-8.5,v=j-8.5;const z=Math.exp(-(u*u+v*v)/10);const x=200+(u-v)*11;const y=184+(u+v)*4.7-z*88;return [x,y];};for(let i=0;i<18;i++){let row='',col='';for(let j=0;j<18;j++){const a=project(i,j),b=project(j,i);row+=(j?'L':'M')+a[0].toFixed(1)+' '+a[1].toFixed(1)+' ';col+=(j?'L':'M')+b[0].toFixed(1)+' '+b[1].toFixed(1)+' ';}paths+=`<path d="${row}"/><path d="${col}"/>`;}const origin=[200,184];return svg(`<g stroke-opacity=".64" stroke-width="1.05">${paths}<path stroke-width="1.8" d="M${origin[0]} ${origin[1]}l112 49 M${origin[0]} ${origin[1]}l-112 49 M${origin[0]} ${origin[1]}v-128"/></g><g fill="#176fc1" fill-opacity=".85" stroke="none" font-family="ui-monospace,monospace" font-size="14"><text x="320" y="242">x</text><text x="69" y="242">y</text><text x="190" y="46">z</text></g>`,400,280);}
const sources=[...Array.from({length:6},(_,i)=>graph(i)),...formulas.map(t=>svg(`<text x="10" y="49" fill="#176fc1" stroke="none" font-family="Georgia,serif" font-style="italic" font-size="29">${t}</text>`,400,70)),csvTable(),codeCard(),graph3D()];
const sourceSizes=[...Array.from({length:6},()=>[400,280]),...formulas.map(()=>[400,70]),[400,186],[400,186],[400,280]];
const urls=sources.map(s=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(s));
// Alternativa estática si WebGL no está disponible.
function fallback(){canvas.style.backgroundImage=`linear-gradient(rgba(255,255,255,.78),rgba(255,255,255,.78)),url("${urls[0]}"),url("${urls[7]}")`;canvas.style.backgroundSize='cover,520px 390px,440px 220px';canvas.style.backgroundPosition='center,0 0,160px 100px';}
let gl;
try { gl=canvas.getContext('webgl',{alpha:false,antialias:false,powerPreference:'low-power'}); }
catch (error) { fallback(); return; }
if(!gl){fallback();return;}
try {
function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
const vs=shader(gl.VERTEX_SHADER,`attribute vec2 p;uniform vec2 resolution,center,size;uniform float angle;varying vec2 uv;void main(){uv=p*.5+.5;vec2 a=p*size*.5;float c=cos(angle),s=sin(angle);a=mat2(c,s,-s,c)*a+center;gl_Position=vec4(a/resolution*2.-1.,0.,1.);}`);
const fs=shader(gl.FRAGMENT_SHADER,`precision mediump float;
varying vec2 uv;uniform sampler2D tex;uniform float opacity,background,reveal,blur;uniform vec2 resolution;
void main(){if(background>.5){gl_FragColor=vec4(1.,1.,1.,1.);}else{
vec2 v=vec2(uv.x,1.-uv.y);vec2 d=vec2(.00125,.0035)*blur;
vec4 source=texture2D(tex,v);float a=source.a*.40;
a+=(texture2D(tex,v+vec2(d.x,0.)).a+texture2D(tex,v-vec2(d.x,0.)).a+texture2D(tex,v+vec2(0.,d.y)).a+texture2D(tex,v-vec2(0.,d.y)).a)*.15;
float ink=1.-smoothstep(reveal-.05,reveal,uv.x);
vec3 blue=vec3(.09,.44,.76);vec3 color=source.a>.08?mix(blue,source.rgb,.55):blue;
gl_FragColor=vec4(color,a*opacity*ink);}}`);
const program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);
const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);const pos=gl.getAttribLocation(program,'p');gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
const u={};for(const n of ['resolution','center','size','angle','opacity','background','tex','reveal','blur'])u[n]=gl.getUniformLocation(program,n);gl.uniform1i(u.tex,0);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
const textures=[];let motifs=[];
// Deterministic particles: each equation travels towards the camera, then fades
// before its depth wraps. A new position is chosen for the next appearance.
function random(n){const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);}
function resize(){W=innerWidth;H=innerHeight;const d=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(W*d);canvas.height=Math.round(H*d);gl.viewport(0,0,canvas.width,canvas.height);motifs=[];
const count=Math.max(minMotifs,Math.min(maxMotifs,Math.round(W*H/pixelsPerMotif)));
for(let i=0;i<count;i++){let index;if(i%9===0)index=20;else if(i%9===1)index=21;else if(i%9===2)index=22;else if(i%5===0)index=i%6;else index=6+i%formulas.length;motifs.push({id:i,phase:random(i+1),rate:.028+random(i+40)*.016,index,angle:(random(i+70)-.5)*.38});}render();}
function draw(x,y,w,h,a,opacity){gl.uniform2f(u.center,x,y);gl.uniform2f(u.size,w,h);gl.uniform1f(u.angle,a);gl.uniform1f(u.opacity,opacity);gl.drawArrays(gl.TRIANGLES,0,6);}
function ease(a,b,x){let t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);}
function render(){if(destroyed||textures.length!==sources.length)return;
gl.uniform2f(u.resolution,W,H);gl.uniform1f(u.background,1);gl.bindTexture(gl.TEXTURE_2D,textures[0]);draw(W/2,H/2,W,H,0,1);gl.uniform1f(u.background,0);
const particles=motifs.map(m=>{const travel=time*m.rate+m.phase;return {...m,cycle:Math.floor(travel),life:travel%1};}).sort((a,b)=>a.life-b.life);
for(const m of particles){const life=m.life;const z=3.6-life*3.05;const scale=1.5/z;const seed=m.id*19+m.cycle*137;
const x=(random(seed+3)-.5)*W*1.6,y=(random(seed+7)-.5)*H*1.65;
const cameraX=Math.sin(time*.12)*28,cameraY=Math.cos(time*.09)*18;
const px=W/2+(x+cameraX+smooth[0]*pointerParallax)*scale;
const py=H/2+(y+cameraY+smooth[1]*pointerParallax+Math.sin(time*.22+m.id)*12)*scale;
const size=sourceSizes[m.index],base=size[0];
const fade=ease(0,.16,life)*(1-ease(.76,1,life));
const alpha=options.opacity*fade*(.35+.65*ease(.05,.55,life));
gl.uniform1f(u.reveal,Math.min(1.1,life*7));gl.uniform1f(u.blur,life>.8?(life-.8)*24:Math.max(0,(.32-life)*5));
gl.bindTexture(gl.TEXTURE_2D,textures[m.index]);
draw(px,py,base*scale,size[1]*scale,m.angle+Math.sin(time*.13+m.id)*.045,alpha);
}}
function frame(now){raf=0;if(destroyed||document.hidden)return;const dt=last?Math.min((now-last)/1000,.05):0;last=now;if(!paused){time+=dt*options.speed;smooth[0]+=(pointer[0]-smooth[0])*pointerSmoothing;smooth[1]+=(pointer[1]-smooth[1])*pointerSmoothing;}render();if(!paused)raf=requestAnimationFrame(frame);}
function start(){last=0;if(!raf&&!document.hidden)raf=requestAnimationFrame(frame);}
function setPaused(value){paused=value;if(paused){cancelAnimationFrame(raf);raf=0;render();}else start();}
Promise.all(urls.map(url=>new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=reject;img.src=url;}))).then(images=>{for(const img of images){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);textures.push(t);}resize();setPaused(paused);}).catch(()=>fallback());
on(window,'resize',resize);on(window,'pointermove',e=>{pointer=[(e.clientX/W-.5)*2*pointerRange,(.5-e.clientY/H)*2*pointerRange];});on(document,'visibilitychange',()=>{cancelAnimationFrame(raf);raf=0;last=0;if(!document.hidden)start();});on(reduced,'change',e=>setPaused(e.matches));on(canvas,'webglcontextlost',e=>{e.preventDefault();cancelAnimationFrame(raf);raf=0;fallback();});
window.mathBackground={pause:()=>setPaused(true),resume:()=>setPaused(false),setSpeed:n=>{if(Number.isFinite(n))options.speed=Math.max(0,Math.min(n,2));},setOpacity:n=>{if(Number.isFinite(n))options.opacity=Math.max(0,Math.min(n,1));render();},destroy:()=>{destroyed=true;cancelAnimationFrame(raf);listeners.forEach(fn=>fn());textures.forEach(t=>gl.deleteTexture(t));gl.deleteBuffer(buffer);gl.deleteProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);canvas.remove();}};
} catch (error) {
    // Invalid or unsupported WebGL shaders still leave a readable static background.
    fallback();
}
})();
