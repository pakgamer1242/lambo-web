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
  if('IntersectionObserver' in window){
    var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target);}});},{threshold:.15,rootMargin:'0px 0px -6% 0px'});
    Array.prototype.forEach.call(document.querySelectorAll('.pg .kick,.pg h2,.story p,.prov p,.row,.grid>div,.units>div,footer span'),function(el){
      var idx=Array.prototype.indexOf.call(el.parentNode.children,el);
      el.style.setProperty('--d',(Math.min(idx,6)*.08)+'s');el.classList.add('reveal');io.observe(el);
    });
  }
  Array.prototype.forEach.call(document.querySelectorAll('.row,.grid>div,.units>div'),function(c){
    c.addEventListener('pointermove',function(e){var r=c.getBoundingClientRect();c.style.setProperty('--mx',(e.clientX-r.left)+'px');c.style.setProperty('--my',(e.clientY-r.top)+'px');});
  });
})();

/* ===== 3D scene ===== */
(function(){
  var root=document.documentElement;
  var track=document.querySelector('.track'),copy=document.getElementById('copy'),bar=document.getElementById('bar'),hint=document.getElementById('hint'),cue=document.getElementById('cue');
  var canvas=document.getElementById('gl'),loadEl=document.getElementById('load'),loadTxt=document.getElementById('loadTxt'),loadFill=document.getElementById('lpFill');
  var reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var target=0,cur=0,mx=0,my=0,orbit=0,orbitCur=0,dragging=false,lastX=0,ready=false;
  var introE=reduce?1:0,introT0=0,flash=0,wheelAngle=0,introSpin=0,spinners=[],lampMats=[];
  if(!reduce)canvas.style.opacity=0;

  function say(t){loadEl.className='';loadTxt.textContent=t;}
  function progress(){
    var max=track.offsetHeight-window.innerHeight;
    return Math.min(1,Math.max(0,(window.scrollY-track.offsetTop)/max));
  }
  var chaps=document.querySelectorAll('.chap');
  function ui(p){
    copy.style.transform='translateY('+(-p*55)+'vh)';
    copy.style.opacity=Math.max(0,1-p*6);
    bar.style.opacity=Math.max(0,1-p*7);bar.style.pointerEvents=p>.12?'none':'';
    for(var i=0;i<chaps.length;i++){var d=Math.abs(p-(i+1)/3);chaps[i].style.opacity=Math.max(0,1-d/.09);chaps[i].style.transform='translateY('+((p-(i+1)/3)*-60)+'px)';}
    if(hint)hint.style.opacity=Math.max(0,Math.min(1,(p-.94)/.06));
    if(cue)cue.style.opacity=Math.max(0,1-p*10);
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
    pname.textContent=btn.getAttribute('data-n');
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
  function makeSpinners(R){
    R.updateMatrixWorld(true);
    var wheels=[];
    R.traverse(function(o){var m=o.material;if(o.isMesh&&m&&!Array.isArray(m)&&m.name==='wheel')wheels.push(o);});
    wheels.forEach(function(mesh){
      var ctr=new THREE.Box3().setFromObject(mesh).getCenter(new V());   /* centre of a round wheel = its hub */
      var pivot=new THREE.Group();pivot.position.copy(R.worldToLocal(ctr));
      R.add(pivot);pivot.updateMatrixWorld(true);pivot.attach(mesh);spinners.push(pivot);
    });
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
    if(!reduce){
      try{makeSpinners(car);if(mirror)makeSpinners(mirror);}catch(err){console.warn('wheel spin skipped',err);}
      introSpin=.5;
    }
    introT0=performance.now();ready=true;
    if(!painted)say('Body paint not applied: no part named material_20 in this model');
    else loadEl.className='done';
  }
  window.addEventListener('error',function(e){if(!ready)say('3D error: '+(e.message||'unknown'));});
  setTimeout(function(){
    tryModel(0).then(onLoad).catch(function(){
      noGL('Could not load the 3D model. Keep lamborghini_venevo.lite.glb (or lamborghini_venevo.glb) beside index.html and open the page through a web server.');
    });
  },30);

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
    tp.x+=mx*.7*m;tp.y+=-my*.3*m;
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
    cur+=(target-cur)*(reduce?1:.08);
    if(cur<.9)orbit=0;
    if(introT0&&introE<1){var q=Math.min(1,(now-introT0)/2600);introE=1-Math.pow(1-q,3);}
    if(!reduce)canvas.style.opacity=introE<1?introE:'';
    if(lampMats.length&&introT0){var ms=now-introT0,lf=ms<700?0:ms<1100?(Math.floor(ms/65)%2?1:.12):ms<1300?.25:1;lampMats.forEach(function(m){m.emissiveIntensity=.45*lf;});}
    bodyMat.color.lerp(paintTarget,reduce?1:.1);paintMats.forEach(function(m){if(m!==bodyMat)m.color.copy(bodyMat.color);});
    if(REALISTIC){flash*=.94;bodyMat.envMapIntensity=REFLECT*(1+(reduce?0:.1*Math.sin(now*.0009)+flash*.9));}
    if(spinners.length){introSpin*=.94;wheelAngle+=(cur*40-wheelAngle)*.12+introSpin;spinners.forEach(function(p){p.rotation.x=wheelAngle;});}
    orbitCur+=(orbit-orbitCur)*(reduce?1:.1);
    ui(cur);
    if(window.scrollY>track.offsetTop+track.offsetHeight)return;   /* hero is off screen: don't draw */
    place(cur,now);renderer.render(scene,camera);
  })();
})();