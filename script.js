/* flip-clock numbers: every digit is a split-flap card that ticks 0-9 until it lands on the real value */
(function(){
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches||typeof Element.prototype.animate!=='function'||!('IntersectionObserver' in window))return;
  var STEP=80;
  function half(cls){var h=document.createElement('span');h.className='h '+cls;var i=document.createElement('i');i.textContent='0';h.appendChild(i);return h;}
  function setText(h,v){h.firstChild.textContent=v;}
  function makeCell(to){
    var el=document.createElement('span');el.className='fd';
    var t=half('t'),bt=half('bt'),ft=half('f ft'),fb=half('f fb');
    el.appendChild(t);el.appendChild(bt);el.appendChild(ft);el.appendChild(fb);
    var c={el:el,cur:0,to:to};
    c.flip=function(next,done){
      setText(ft,c.cur);setText(bt,c.cur);setText(t,next);setText(fb,next);
      var a=ft.animate([{transform:'rotateX(0deg)'},{transform:'rotateX(-90deg)'}],{duration:STEP/2,easing:'ease-in',fill:'forwards'});
      var b=fb.animate([{transform:'rotateX(90deg)'},{transform:'rotateX(0deg)'}],{duration:STEP/2,delay:STEP/2,easing:'ease-out',fill:'both'});
      b.onfinish=function(){setText(ft,next);setText(bt,next);a.cancel();b.cancel();c.cur=next;done();};
    };
    return c;
  }
  function build(el){
    var nodes=Array.prototype.slice.call(el.childNodes),cells=[];
    var sr=document.createElement('span');sr.className='sr';sr.textContent=el.textContent;
    var vis=document.createElement('span');vis.className='fv';vis.setAttribute('aria-hidden','true');
    nodes.forEach(function(n){
      if(n.nodeType===3){
        n.nodeValue.split(/(\d)/).forEach(function(part){
          if(part==='')return;
          if(/^\d$/.test(part)){var c=makeCell(+part);cells.push(c);vis.appendChild(c.el);}
          else vis.appendChild(document.createTextNode(part));
        });
      }else vis.appendChild(n);
    });
    if(!cells.length){nodes.forEach(function(n){el.appendChild(n);});return null;}
    el.textContent='';el.appendChild(sr);el.appendChild(vis);
    return cells;
  }
  function run(c){
    var steps=c.to+10,n=0;
    (function next(){if(n>=steps)return;n++;c.flip((c.cur+1)%10,next);})();
  }
  var jobs=new Map();
  var io=new IntersectionObserver(function(entries){
    entries.forEach(function(e){
      if(!e.isIntersecting)return;
      io.unobserve(e.target);
      jobs.get(e.target).forEach(function(c,i){setTimeout(function(){run(c);},i*140);});
    });
  },{threshold:.5});
  Array.prototype.forEach.call(document.querySelectorAll('.grid b,.units b,.row strong'),function(el){
    var cells=build(el);if(cells){jobs.set(el,cells);io.observe(el);}
  });
})();

/* ===== page motion: scroll progress, reveals on scroll, card spotlight, drifting year ===== */
(function(){
  var reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var root=document.documentElement,year=document.querySelector('.story .year'),ticking=false;
  function frame(){
    ticking=false;
    var max=root.scrollHeight-window.innerHeight;
    root.style.setProperty('--sp',max>0?Math.min(1,window.scrollY/max):0);
    if(year&&!reduce){var r=year.getBoundingClientRect();if(r.bottom>0&&r.top<window.innerHeight)year.style.setProperty('--yx',((r.top+r.height/2-window.innerHeight/2)*-.12).toFixed(1)+'px');}
  }
  window.addEventListener('scroll',function(){if(!ticking){ticking=true;requestAnimationFrame(frame);}},{passive:true});
  window.addEventListener('resize',frame);frame();
  if(reduce)return;
  /* hero numbers count up once the page has settled */
  Array.prototype.forEach.call(document.querySelectorAll('.facts b'),function(el,i){
    var to=parseFloat(el.textContent),dec=(el.textContent.split('.')[1]||'').length;
    el.textContent=(0).toFixed(dec);
    setTimeout(function(){
      var t0=performance.now(),dur=1700;
      (function tick(now){var q=Math.min(1,(now-t0)/dur),e=1-Math.pow(1-q,3);el.textContent=(to*e).toFixed(dec);if(q<1)requestAnimationFrame(tick);})(t0);
    },1500+i*150);
  });
  /* every block below the hero animates in its own way as it scrolls into view */
  if('IntersectionObserver' in window){
    var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target);}});},{threshold:.15,rootMargin:'0px 0px -6% 0px'});
    [['.pg .kick','r-left'],['.pg h2','r-lines'],['.story p,.prov p','r-up'],['.story .year','r-wipe'],['.row','r-left'],['.grid>div','r-pop'],['.units>div','r-pop'],['footer span','r-up'],['.tri','r-draw']].forEach(function(k){
      Array.prototype.forEach.call(document.querySelectorAll(k[0]),function(el){
        var idx=Array.prototype.indexOf.call(el.parentNode.children,el);
        el.style.setProperty('--d',k[1]==='r-draw'?'0s':(Math.min(idx,6)*.09)+'s');
        if(k[1]==='r-lines'){   /* headings rise line by line */
          var parts=el.innerHTML.split(/<br\s*\/?>/i);
          el.setAttribute('aria-label',parts.join(' ').replace(/<[^>]+>/g,''));
          el.innerHTML=parts.map(function(t,li){return '<span class="ln" style="--li:'+li+'"><i>'+t+'</i></span>';}).join('');
        }
        el.classList.add('reveal',k[1]);io.observe(el);
      });
    });
  }
  Array.prototype.forEach.call(document.querySelectorAll('.row,.grid>div,.units>div'),function(c){
    c.addEventListener('pointermove',function(e){var r=c.getBoundingClientRect();c.style.setProperty('--mx',(e.clientX-r.left)+'px');c.style.setProperty('--my',(e.clientY-r.top)+'px');});
  });
})();

/* ===== 3D scene ===== */
(function(){
  var root=document.documentElement;
  var track=document.querySelector('.track'),copy=document.getElementById('copy'),bar=document.getElementById('bar'),hint=document.getElementById('hint'),cue=document.getElementById('cue'),engineEl=document.getElementById('engine');
  var canvas=document.getElementById('gl'),loadEl=document.getElementById('load'),loadTxt=document.getElementById('loadTxt'),loadFill=document.getElementById('lpFill');
  var reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var target=0,cur=0,mx=0,my=0,orbit=0,orbitCur=0,dragging=false,lastX=0,ready=false;
  var introE=reduce?1:0,introT0=0,flash=0,lampMats=[],carObj=null,mirrorObj=null,carBase=null,shkx=0,shky=0;
  if(!reduce)canvas.style.opacity=0;

  function say(t){loadEl.className='';loadTxt.textContent=t;}
  function progress(){
    var max=track.offsetHeight-window.innerHeight;
    return Math.min(1,Math.max(0,(window.scrollY-track.offsetTop)/max/.92));   /* the last 8% of the scroll holds the final view */
  }
  var chaps=document.querySelectorAll('.chap');
  function ui(p){
    copy.style.transform='translateY('+(-p*55)+'vh)';
    copy.style.opacity=Math.max(0,1-p*6);
    bar.style.opacity=Math.max(0,1-p*7);bar.style.pointerEvents=p>.12?'none':'';
    for(var i=0;i<chaps.length;i++){var d=Math.abs(p-(i+1)/3);chaps[i].style.opacity=Math.max(0,1-d/.09);chaps[i].style.transform='translateY('+((p-(i+1)/3)*-60)+'px)';}
    if(hint)hint.style.opacity=Math.max(0,Math.min(1,(p-.94)/.06));
    if(cue)cue.style.opacity=Math.max(0,1-p*10);
    if(engineEl){var ev=Math.max(0,Math.min(1,(p-.95)/.04));engineEl.style.opacity=ev;engineEl.style.pointerEvents=ev>.6?'auto':'none';}
    canvas.style.cursor=p>.9?'grab':'';
  }
  window.addEventListener('scroll',function(){target=progress()},{passive:true});
  window.addEventListener('pointermove',function(e){mx=e.clientX/innerWidth-.5;my=e.clientY/innerHeight-.5},{passive:true});

  /* no WebGL, no internet or no model: show the still artwork instead of an empty stage */
  function noGL(msg){
    root.classList.add('nogl');say(msg);
    window.addEventListener('scroll',function(){ui(target)},{passive:true});ui(0);
  }
  if(typeof THREE==='undefined'||!THREE.GLTFLoader){noGL('3D needs an internet connection');return;}

  var V=THREE.Vector3;
  var renderer;
  try{renderer=new THREE.WebGLRenderer({canvas:canvas,antialias:true,alpha:true});}
  catch(err){noGL('This browser cannot show the 3D model');return;}
  renderer.setClearColor(0x000000,0);
  renderer.outputEncoding=THREE.sRGBEncoding;
  var scene=new THREE.Scene();
  var camera=new THREE.PerspectiveCamera(32,1,.1,80);

  /* ---- settings you can change ---- */
  var REALISTIC=true;   /* true = studio reflections, false = flat colours with no lighting */
  var EXPOSURE=1;       /* overall brightness of the car */
  var REFLECT=.7;       /* how glossy the body paint is: 0 = matte, 1 = very glossy */
  var FLOOR=true;       /* faint reflection of the car on the floor (desktop only) */
  var SHADE=0;          /* flat mode only: 0 = no shading, 1 = strong top light */

  /* a soft studio sky: light overhead fading to a dark horizon, with wide soft glows at the sides.
     Everything is smooth-edged, so the car gets broad natural sheen and no white patches. */
  function studioEnv(){
    var W=1024,H=512,cv=document.createElement('canvas');cv.width=W;cv.height=H;var cx=cv.getContext('2d');
    var g=cx.createLinearGradient(0,0,0,H);
    g.addColorStop(0,'#b8c4e8');g.addColorStop(.3,'#6f7896');g.addColorStop(.47,'#262b3b');g.addColorStop(.52,'#0c0e15');g.addColorStop(1,'#050608');
    cx.fillStyle=g;cx.fillRect(0,0,W,H);
    function glow(x,y,r,a){var rg=cx.createRadialGradient(x,y,0,x,y,r);rg.addColorStop(0,'rgba(255,255,255,'+a+')');rg.addColorStop(1,'rgba(255,255,255,0)');cx.fillStyle=rg;cx.fillRect(x-r,y-r,2*r,2*r);}
    glow(W*.2,H*.38,150,.5);glow(W*.8,H*.38,150,.5);glow(W*.5,H*.25,220,.35);
    var tex=new THREE.CanvasTexture(cv);tex.encoding=THREE.sRGBEncoding;tex.mapping=THREE.EquirectangularReflectionMapping;
    var pm=new THREE.PMREMGenerator(renderer);var out=pm.fromEquirectangular(tex).texture;pm.dispose();tex.dispose();return out;
  }
  if(REALISTIC){
    renderer.toneMapping=THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure=EXPOSURE;
    scene.environment=studioEnv();
    scene.add(new THREE.HemisphereLight(0xdfe6ff,0x1a1d26,.55));
    var key=new THREE.DirectionalLight(0xffffff,.25);key.position.set(3,6,5);scene.add(key);
  }else{
    scene.add(new THREE.HemisphereLight(0xffffff,new THREE.Color(1-SHADE,1-SHADE,1-SHADE),1));
  }

  /* soft shadow, plus a tight dark one right under the tyres */
  function shadow(w,d,y,inner,stops){
    var cv=document.createElement('canvas');cv.width=cv.height=256;var cx=cv.getContext('2d');
    var g=cx.createRadialGradient(128,128,inner,128,128,128);
    stops.forEach(function(s){g.addColorStop(s[0],s[1]);});
    cx.fillStyle=g;cx.fillRect(0,0,256,256);
    var m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(cv),transparent:true,depthWrite:false}));
    m.rotation.x=-Math.PI/2;m.position.y=y;scene.add(m);
  }
  shadow(3.4,6.4,.004,10,[[0,'rgba(0,0,0,.8)'],[.6,'rgba(0,0,0,.32)'],[1,'rgba(0,0,0,0)']]);
  shadow(2.5,5.5,.005,20,[[0,'rgba(0,0,0,.95)'],[.7,'rgba(0,0,0,.6)'],[1,'rgba(0,0,0,0)']]);

  /* soft light pools on the floor: white ahead of the car, red behind it */
  var pools=[];
  function pool(rgb,w,d,x,z){
    var cv=document.createElement('canvas');cv.width=cv.height=128;var cx=cv.getContext('2d');
    var g=cx.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'rgba('+rgb+',1)');g.addColorStop(.5,'rgba('+rgb+',.35)');g.addColorStop(1,'rgba('+rgb+',0)');
    cx.fillStyle=g;cx.fillRect(0,0,128,128);
    var m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(cv),transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));
    m.rotation.x=-Math.PI/2;m.position.set(x,.008,z);scene.add(m);pools.push(m);return m;
  }
  pool('255,244,220',1.5,3.6,-.55,3.9);pool('255,244,220',1.5,3.6,.55,3.9);
  pool('255,40,30',1.1,1.8,-.5,-2.9);pool('255,40,30',1.1,1.8,.5,-2.9);

  /* ---- materials ---- */
  var paintColor=new THREE.Color('#1b3cc2').convertSRGBToLinear();
  var bodyMat=REALISTIC
    ?new THREE.MeshPhysicalMaterial({color:paintColor,metalness:.25,roughness:.35,clearcoat:.6,clearcoatRoughness:.12,envMapIntensity:REFLECT,side:THREE.DoubleSide})
    :new THREE.MeshLambertMaterial({color:paintColor,side:THREE.DoubleSide});
  var glassMat=REALISTIC
    ?new THREE.MeshPhysicalMaterial({color:0x0a0e16,metalness:0,roughness:.05,transparent:true,opacity:.45,envMapIntensity:1,side:THREE.DoubleSide,depthWrite:false})
    :new THREE.MeshLambertMaterial({color:0x2a303c,transparent:true,opacity:.4,side:THREE.DoubleSide,depthWrite:false});
  var maxAniso=renderer.capabilities.getMaxAnisotropy();
  function finish(m){   /* realistic mode: keep the model's own materials, just tune them */
    if(m.transmission)m.transmission=0;
    if(m.envMapIntensity!==undefined)m.envMapIntensity=.6;
    if(m.roughness!==undefined)m.roughness=Math.max(m.roughness,.35);
    if(m.name==='material_14'||m.name==='material_19'){m.color.setRGB(.03,.03,.035);m.metalness=0;m.roughness=.85;}
    if(m.name==='lamp'&&m.map){m.emissiveMap=m.map;m.emissive=new THREE.Color(1,1,1);m.emissiveIntensity=0;lampMats.push(m);}   /* lamps glow; they flicker on when the car arrives */
    ['map','normalMap','roughnessMap','metalnessMap'].forEach(function(k){if(m[k])m[k].anisotropy=maxAniso;});
    m.needsUpdate=true;return m;
  }
  function plain(m){    /* flat mode: same colour, no reflections */
    var n=new THREE.MeshLambertMaterial({map:m.map||null,color:m.color?m.color.clone():new THREE.Color(1,1,1),transparent:m.transparent,opacity:m.opacity,alphaTest:m.alphaTest||0,side:THREE.DoubleSide});
    n.name=m.name;return n;
  }

  /* ---- paint picker: also recolours the page accent ---- */
  var paintMats=[bodyMat],paintTarget=paintColor.clone();
  var swatches=document.querySelectorAll('.paint button'),pname=document.getElementById('pname');
  Array.prototype.forEach.call(swatches,function(btn){btn.addEventListener('click',function(){
    paintTarget.set(btn.getAttribute('data-c')).convertSRGBToLinear();   /* hex is sRGB, the renderer is linear */
    flash=1;
    Array.prototype.forEach.call(swatches,function(b){b.setAttribute('aria-pressed',b===btn?'true':'false')});
    pname.textContent=btn.getAttribute('data-n');pname.classList.remove('swap');void pname.offsetWidth;pname.classList.add('swap');
    if(btn.getAttribute('data-a')){root.style.setProperty('--accent',btn.getAttribute('data-a'));root.style.setProperty('--accent-rgb',btn.getAttribute('data-r'));}
  });});

  /* ---- faint floor reflection: a mirrored copy of the car that fades out just below the floor ---- */
  function fadeShader(shader){
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nvarying float vFloorY;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvFloorY=(modelMatrix*vec4(transformed,1.0)).y;');
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>','#include <common>\nvarying float vFloorY;')
      .replace('#include <dithering_fragment>','#include <dithering_fragment>\ngl_FragColor.a*=0.24*clamp(1.0+vFloorY*1.1,0.0,1.0);');
  }
  function addReflection(car){
    var mirror=car.clone(true);
    mirror.traverse(function(o){
      if(!o.isMesh)return;
      var arr=(Array.isArray(o.material)?o.material:[o.material]).map(function(m){
        var c=m.clone();c.transparent=true;c.depthWrite=false;c.onBeforeCompile=fadeShader;
        c.customProgramCacheKey=function(){return 'floorfade';};
        if(m===bodyMat)paintMats.push(c);
        return c;
      });
      o.material=Array.isArray(o.material)?arr:arr[0];
    });
    mirror.scale.y*=-1;mirror.position.y=-car.position.y;
    scene.add(mirror);
    return mirror;
  }

  /* ---- loading: tries the small model first, falls back to the original, shows real progress ---- */
  var MODELS=['lamborghini_venevo.lite.glb?v=1','lamborghini_venevo.glb?v=4'];
  function setPct(got,total){
    if(total){var p=Math.min(1,got/total);loadTxt.textContent='Loading 3D model '+Math.round(p*100)+'%';if(loadFill)loadFill.style.width=(p*100)+'%';}
    else loadTxt.textContent='Loading 3D model '+(got/1048576).toFixed(1)+' MB';
  }
  function getBuffer(url){
    return fetch(url).then(function(r){
      if(!r.ok)throw new Error('http '+r.status);
      var total=+r.headers.get('Content-Length')||0;
      if(!r.body||!r.body.getReader)return r.arrayBuffer();
      var reader=r.body.getReader(),chunks=[],got=0;
      return (function pump(){return reader.read().then(function(x){
        if(x.done){var out=new Uint8Array(got),o=0;chunks.forEach(function(c){out.set(c,o);o+=c.length;});return out.buffer;}
        chunks.push(x.value);got+=x.value.length;setPct(got,total);return pump();
      });})();
    });
  }
  function parse(buf){
    return new Promise(function(res,rej){
      var declared=new DataView(buf).getUint32(8,true);
      if(buf.byteLength!==declared){rej(new Error('incomplete download'));return;}
      var L=new THREE.GLTFLoader();
      if(window.MeshoptDecoder&&L.setMeshoptDecoder)L.setMeshoptDecoder(window.MeshoptDecoder);
      L.parse(buf,'',res,rej);
    });
  }
  function tryModel(i){
    if(i>=MODELS.length)return Promise.reject(new Error('no model could be loaded'));
    if(loadFill)loadFill.style.width='0%';
    return getBuffer(MODELS[i]).then(parse).catch(function(err){console.warn(MODELS[i]+': '+(err&&err.message),err);return tryModel(i+1);});
  }
  function onLoad(gltf){
    var car=gltf.scene,painted=0;
    try{car.traverse(function(o){
      if(!o.isMesh)return;
      var arr=(Array.isArray(o.material)?o.material:[o.material]).map(function(m){
        if(/glass/i.test(m.name||'')||(m.transparent&&m.opacity<.9))return glassMat;
        if(m.name==='material_20'){painted++;return bodyMat;}
        return REALISTIC?finish(m):plain(m);
      });
      o.material=Array.isArray(o.material)?arr:arr[0];
    });}catch(err){console.error(err);}
    /* the model is 17 units long and faces +z: scale to 4.4, centre it, sit it on the floor */
    var box=new THREE.Box3().setFromObject(car),size=box.getSize(new V());
    car.scale.multiplyScalar(4.4/size.z);
    box.setFromObject(car);var c=box.getCenter(new V());
    car.position.x-=c.x;car.position.z-=c.z;car.position.y-=box.min.y;
    scene.add(car);
    var mirror=null;
    car.updateMatrixWorld(true);
    if(FLOOR&&REALISTIC&&canvas.clientWidth>=720&&(navigator.hardwareConcurrency||4)>=4){try{mirror=addReflection(car);}catch(err){console.warn('floor reflection skipped',err);}}
    carObj=car;mirrorObj=mirror;carBase=car.position.clone();
    introT0=performance.now();ready=true;
    var st=document.getElementById('start');if(st)st.disabled=false;
    if(!painted)say('Body paint not applied: no part named material_20 in this model');
    else loadEl.className='done';
  }
  window.addEventListener('error',function(e){if(!ready)say('3D error: '+(e.message||'unknown'));});
  setTimeout(function(){
    tryModel(0).then(onLoad).catch(function(){
      noGL('Could not load the 3D model. Keep lamborghini_venevo.lite.glb (or lamborghini_venevo.glb) beside index.html and open the page through a web server.');
    });
  },30);

  /* ---- engine: start button, crank and catch, idle, hold-to-rev, synthesised V12 sound ---- */
  var eng={state:'off',t0:0,rpm:0,rev:false},IDLE=900,REDLINE=8400,lampBoost=0,soundOn=true,shown=-1;
  var elStart=document.getElementById('start'),elStartTxt=document.getElementById('startTxt'),elRev=document.getElementById('rev'),elSnd=document.getElementById('snd'),elRpm=document.getElementById('rpmNum'),elBar=document.getElementById('rpmBar');
  var AC=null,au=null;
  function audioInit(){
    var Ctx=window.AudioContext||window.webkitAudioContext;if(!Ctx)return;
    if(!AC)AC=new Ctx();
    if(AC.state==='suspended')AC.resume();
    if(au)return;
    var master=AC.createGain();master.gain.value=0;master.connect(AC.destination);
    var lp=AC.createBiquadFilter();lp.type='lowpass';lp.frequency.value=400;lp.Q.value=.8;lp.connect(master);
    var parts=[['sawtooth',1,.5,0],['sawtooth',2.005,.26,6],['square',.5,.38,-4],['triangle',3.01,.14,3]].map(function(d){
      var o=AC.createOscillator();o.type=d[0];o.detune.value=d[3];var g=AC.createGain();g.gain.value=d[2];o.connect(g);g.connect(lp);o.start();return{o:o,m:d[1]};
    });
    var buf=AC.createBuffer(1,AC.sampleRate,AC.sampleRate),ch=buf.getChannelData(0);for(var i=0;i<ch.length;i++)ch[i]=Math.random()*2-1;
    var ns=AC.createBufferSource();ns.buffer=buf;ns.loop=true;
    var nf=AC.createBiquadFilter();nf.type='bandpass';nf.frequency.value=500;nf.Q.value=.7;
    var ng=AC.createGain();ng.gain.value=0;ns.connect(nf);nf.connect(ng);ng.connect(lp);ns.start();
    var st=AC.createOscillator();st.type='sawtooth';var sg=AC.createGain();sg.gain.value=0;st.connect(sg);sg.connect(master);st.start();
    au={master:master,lp:lp,parts:parts,nf:nf,ng:ng,ns:ns,st:st,sg:sg};
  }
  function audioUpdate(){
    if(!au)return;
    var t=AC.currentTime,r=eng.rpm,n=Math.min(1,r/REDLINE),f=Math.max(18,r/60*6),on=soundOn&&eng.state!=='off';   /* a V12 fires 6 times per turn */
    au.parts.forEach(function(p){p.o.frequency.setTargetAtTime(f*p.m,t,.03);});
    au.lp.frequency.setTargetAtTime(300+r*.5,t,.05);
    au.nf.frequency.setTargetAtTime(250+r*.18,t,.05);
    au.ng.gain.setTargetAtTime(on?.04+n*.2:0,t,.08);
    au.master.gain.setTargetAtTime(on?Math.min(.3,.12+n*.2):0,t,.05);
    au.st.frequency.setTargetAtTime(150+r*1.4,t,.03);
    au.sg.gain.setTargetAtTime(on&&eng.state==='crank'?.05:0,t,.04);
  }
  function thump(v){   /* the bang when the engine catches */
    if(!AC||!au||!soundOn)return;
    var t=AC.currentTime,s=AC.createBufferSource();s.buffer=au.ns.buffer;
    var g=AC.createGain();g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+.35);
    var f=AC.createBiquadFilter();f.type='lowpass';f.frequency.value=700;
    s.connect(f);f.connect(g);g.connect(AC.destination);s.start(t);s.stop(t+.4);
  }
  function audioStop(){
    if(!au)return;var a=au;au=null;a.master.gain.setTargetAtTime(0,AC.currentTime,.05);
    setTimeout(function(){try{a.parts.forEach(function(p){p.o.stop();});a.ns.stop();a.st.stop();}catch(e){}},400);
  }
  function syncEngineUI(){
    var on=eng.state!=='off';
    if(elStart)elStart.setAttribute('aria-pressed',on?'true':'false');
    if(elStartTxt)elStartTxt.textContent=on?'Stop engine':'Start engine';
    if(engineEl)engineEl.classList.toggle('on',on);
    if(elRev)elRev.disabled=eng.state!=='run';
  }
  function startEngine(){if(eng.state!=='off')return;eng.state='crank';eng.t0=performance.now();audioInit();syncEngineUI();}
  function stopEngine(){if(eng.state==='off')return;eng.state='stopping';eng.rev=false;syncEngineUI();}
  if(elStart)elStart.addEventListener('click',function(){if(eng.state==='off')startEngine();else stopEngine();});
  if(elRev){
    var revOn=function(){if(eng.state==='run')eng.rev=true;},revOff=function(){eng.rev=false;};
    elRev.addEventListener('pointerdown',function(e){e.preventDefault();revOn();});
    ['pointerup','pointerleave','pointercancel','blur'].forEach(function(n){elRev.addEventListener(n,revOff);});
    elRev.addEventListener('keydown',function(e){if(e.key===' '||e.key==='Enter'){e.preventDefault();revOn();}});
    elRev.addEventListener('keyup',revOff);
  }
  if(elSnd)elSnd.addEventListener('click',function(){soundOn=!soundOn;elSnd.setAttribute('aria-pressed',soundOn?'true':'false');});
  document.addEventListener('visibilitychange',function(){if(document.hidden)stopEngine();});
  function engineStep(now){
    var dt=now-eng.t0;
    if(eng.state==='crank'){
      eng.rpm=60+180*Math.min(1,dt/500)+Math.sin(dt*.04)*40;
      if(dt>1000){eng.state='catch';eng.t0=now;thump(.5);}
    }else if(eng.state==='catch'){
      eng.rpm=IDLE+(2200-IDLE)*Math.exp(-dt/380);
      if(dt>1600){eng.state='run';syncEngineUI();}
    }else if(eng.state==='run'){
      var tg=eng.rev?REDLINE*.88:IDLE+Math.sin(now*.0021)*18+Math.sin(now*.0047)*10;
      eng.rpm+=(tg-eng.rpm)*(eng.rev?.045:.06);
    }else if(eng.state==='stopping'){
      eng.rpm*=.93;
      if(eng.rpm<40){eng.rpm=0;eng.state='off';audioStop();syncEngineUI();}
    }
    audioUpdate();
    var n=Math.min(1,eng.rpm/REDLINE);
    /* lights come up as the engine catches, and go down as it stops */
    var lt=eng.state==='crank'?.25:(eng.state==='catch'||eng.state==='run')?1:0;
    lampBoost+=(lt-lampBoost)*.08;
    pools.forEach(function(m){m.material.opacity=lampBoost*.55;});
    /* the whole car trembles, more as the revs climb */
    var a=eng.rpm>0&&!reduce?.0012+.0045*n:0,n1=Math.sin(now*.083)+Math.sin(now*.151+2.1),n2=Math.sin(now*.097+.7)+Math.sin(now*.173+4.2);
    if(carObj&&carBase){
      carObj.position.set(carBase.x+n1*a*.5,carBase.y+n2*a,carBase.z);
      if(mirrorObj)mirrorObj.position.set(carObj.position.x,-carObj.position.y,carObj.position.z);
    }
    shkx=n1*a*.3;shky=n2*a*.3;
    var sh=Math.round(eng.rpm/10)*10;
    if(sh!==shown){shown=sh;if(elRpm)elRpm.textContent=sh;if(elBar)elBar.style.transform='scaleX('+n+')';}
    return n;
  }

  /* ---- drag (or arrow keys) to look around the car once the scroll reaches the end ---- */
  canvas.addEventListener('pointerdown',function(e){if(cur<.9)return;dragging=true;lastX=e.clientX;try{canvas.setPointerCapture(e.pointerId);}catch(x){}});
  canvas.addEventListener('pointermove',function(e){if(!dragging)return;orbit=Math.max(-1.6,Math.min(1.6,orbit+(e.clientX-lastX)*.006));lastX=e.clientX;});
  ['pointerup','pointercancel'].forEach(function(n){canvas.addEventListener(n,function(){dragging=false;});});
  window.addEventListener('keydown',function(e){
    if(cur<.9)return;
    if(e.key==='ArrowLeft')orbit=Math.max(-1.6,orbit-.15);else if(e.key==='ArrowRight')orbit=Math.min(1.6,orbit+.15);
  });

  /* ---- camera path: wide front -> headlamp -> flank -> rear quarter ---- */
  var S=[{p:[0,1,4],t:[0,.4,1.2],f:32},{p:[1.5,.9,4],t:[.72,.44,1.75],f:26},{p:[5.3,.85,.4],t:[0,.45,0],f:30},{p:[-2.8,1.2,-4.6],t:[0,.5,-1.4],f:30}],k=1;
  function ease(x){return x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2}
  var tp=new V(),tt=new V(),a=new V(),b=new V();
  function place(p,now){
    var s=Math.min(2.999,p*3),i=Math.floor(s),e=ease(s-i),A=S[i],B=S[i+1];
    a.set(A.p[0],A.p[1],A.p[2]);b.set(B.p[0],B.p[1],B.p[2]);tp.lerpVectors(a,b,e);
    a.set(A.t[0],A.t[1],A.t[2]);b.set(B.t[0],B.t[1],B.t[2]);tt.lerpVectors(a,b,e);
    tp.sub(tt).multiplyScalar(k).add(tt);
    var m=(i===0?1-e:0)*(reduce?0:1);
    tp.x+=mx*.7*m+shkx;tp.y+=-my*.3*m+shky;
    var w=Math.max(0,1-p*8);   /* gentle idle sway while the car is still in the opening view */
    if(!reduce){tp.x+=Math.sin(now*.00042)*.05*w;tp.y+=Math.sin(now*.0006)*.02*w;}
    tp.sub(tt).multiplyScalar(1+(1-introE)*.45).add(tt);   /* arrival: start far back and glide in */
    var yaw=orbitCur-(1-introE)*.55;   /* ...while swinging round from the side */
    if(yaw){   /* swing around the car, keeping it centred */
      var c=Math.cos(yaw),sn=Math.sin(yaw),x=tp.x,z=tp.z;
      tp.x=x*c+z*sn;tp.z=-x*sn+z*c;
      if(orbitCur){var o=Math.min(1,Math.abs(orbitCur)*1.2);tt.x*=1-o;tt.z*=1-o;}
    }
    camera.position.copy(tp);camera.lookAt(tt);
    camera.fov=A.f+(B.f-A.f)*e;camera.updateProjectionMatrix();
  }
  function resize(){
    var w=canvas.clientWidth,h=canvas.clientHeight,narrow=w<720,asp=w/h;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
    renderer.setSize(w,h,false);camera.aspect=asp;
    /* on a tall phone screen pull the camera back so more of the car fits */
    k=narrow?Math.max(1.4,Math.min(2.6,1.2+.6/asp)):1;
    S[0].p[0]=S[0].t[0]=narrow?0:-1.1;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize',resize);resize();target=progress();cur=target;

  (function loop(){
    requestAnimationFrame(loop);
    var now=performance.now();
    var rn=engineStep(now);
    cur+=(target-cur)*(reduce?1:.08);
    if(cur<.9)orbit=0;
    if(cur<.85&&eng.state!=='off')stopEngine();   /* scrolled away: switch the engine off */
    if(introT0&&introE<1){var q=Math.min(1,(now-introT0)/2600);introE=1-Math.pow(1-q,3);}
    if(!reduce)canvas.style.opacity=introE<1?introE:'';
    if(lampMats.length&&introT0){var ms=now-introT0,lf=ms<700?0:ms<1100?(Math.floor(ms/65)%2?1:.12):ms<1300?.25:1;lampMats.forEach(function(m){m.emissiveIntensity=.45*lf+lampBoost*(.7+.5*rn);});}
    bodyMat.color.lerp(paintTarget,reduce?1:.1);paintMats.forEach(function(m){if(m!==bodyMat)m.color.copy(bodyMat.color);});
    if(REALISTIC){flash*=.94;bodyMat.envMapIntensity=REFLECT*(1+(reduce?0:.1*Math.sin(now*.0009)+flash*.9+rn*.12*Math.sin(now*.05)));}
    orbitCur+=(orbit-orbitCur)*(reduce?1:.1);
    ui(cur);
    if(window.scrollY>track.offsetTop+track.offsetHeight)return;   /* hero is off screen: don't draw */
    place(cur,now);renderer.render(scene,camera);
  })();
})();