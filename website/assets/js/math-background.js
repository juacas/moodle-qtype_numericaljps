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
const sources=[...Array.from({length:6},(_,i)=>graph(i)),...formulas.map(t=>svg(`<text x="10" y="49" fill="#176fc1" stroke="none" font-family="Georgia,serif" font-style="italic" font-size="29">${t}</text>`,400,70))];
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
float a=texture2D(tex,v).a*.40;
a+=(texture2D(tex,v+vec2(d.x,0.)).a+texture2D(tex,v-vec2(d.x,0.)).a+texture2D(tex,v+vec2(0.,d.y)).a+texture2D(tex,v-vec2(0.,d.y)).a)*.15;
float ink=1.-smoothstep(reveal-.05,reveal,uv.x);
vec3 color=vec3(.09,.44,.76);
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
for(let i=0;i<count;i++)motifs.push({id:i,phase:random(i+1),rate:.028+random(i+40)*.016,index:i%5===0?i%6:6+i%formulas.length,angle:(random(i+70)-.5)*.38});render();}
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
const graph=m.index<6,base=graph?330:390;
const fade=ease(0,.16,life)*(1-ease(.76,1,life));
const alpha=options.opacity*fade*(.35+.65*ease(.05,.55,life));
gl.uniform1f(u.reveal,Math.min(1.1,life*7));gl.uniform1f(u.blur,life>.8?(life-.8)*24:Math.max(0,(.32-life)*5));
gl.bindTexture(gl.TEXTURE_2D,textures[m.index]);
draw(px,py,base*scale,(graph?260:68.25)*scale,m.angle+Math.sin(time*.13+m.id)*.045,alpha);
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
