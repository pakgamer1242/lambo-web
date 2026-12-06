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

(function(){
  var track=document.querySelector('.track'), copy=document.getElementById('copy'), bar=document.getElementById('bar');
  var canvas=document.getElementById('gl'), loadEl=document.getElementById('load'), hint=document.getElementById('hint');
  var reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var target=0, cur=0, mx=0, my=0;

  function progress(){
    var max=track.offsetHeight-window.innerHeight;
    return Math.min(1,Math.max(0,(window.scrollY-track.offsetTop)/max));
  }
  var chaps=document.querySelectorAll('.chap');
  function ui(p){
    copy.style.transform='translateY('+(-p*55)+'vh)';
    copy.style.opacity=Math.max(0,1-p*6);
    hint.style.opacity=Math.min(1,Math.max(0,(p-.9)*10));bar.style.opacity=Math.max(0,1-p*7);bar.style.pointerEvents=p>.12?'none':'';
    for(var i=0;i<chaps.length;i++){var d=Math.abs(p-(i+1)/3);chaps[i].style.opacity=Math.max(0,1-d/.09);chaps[i].style.transform='translateY('+((p-(i+1)/3)*-60)+'px)';}
  }
  window.addEventListener('scroll',function(){target=progress()},{passive:true});
  window.addEventListener('pointermove',function(e){mx=e.clientX/innerWidth-.5;my=e.clientY/innerHeight-.5},{passive:true});

  function hasGL(){try{var c=document.createElement('canvas');return !!(c.getContext('webgl')||c.getContext('experimental-webgl'));}catch(e){return false;}}
  if(typeof THREE==='undefined'||!THREE.GLTFLoader||!hasGL()){
    document.documentElement.classList.add('nogl');loadEl.textContent=typeof THREE==='undefined'?'3D needs an internet connection':'3D view is not available on this device';
    window.addEventListener('scroll',function(){ui(target)},{passive:true});ui(0);return;}

  var V=THREE.Vector3,carObj=null,spin=0,spinT=0;
  var renderer=new THREE.WebGLRenderer({canvas:canvas,antialias:true,alpha:true});
  renderer.setClearColor(0x000000,0);
  renderer.outputEncoding=THREE.sRGBEncoding;
  var scene=new THREE.Scene();
  var camera=new THREE.PerspectiveCamera(32,1,.1,80);

  /* LOOK: true = realistic studio lighting and reflections, false = flat colours with no lighting */
  var REALISTIC=true;
  var EXPOSURE=1;      /* overall brightness of the car */
  var REFLECT=.7;     /* how glossy the body paint is: 0 = matte, 1 = very glossy */
  var SHADE=0;         /* flat mode only: 0 = no shading, 1 = strong top light */

  /* a soft studio sky: light overhead fading to a dark horizon, with two wide soft glows at the sides.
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

  /* soft ground shadow */
  (function(){
    var cv=document.createElement('canvas');cv.width=cv.height=256;var cx=cv.getContext('2d');
    var g=cx.createRadialGradient(128,128,10,128,128,128);
    g.addColorStop(0,'rgba(0,0,0,.8)');g.addColorStop(.6,'rgba(0,0,0,.32)');g.addColorStop(1,'rgba(0,0,0,0)');
    cx.fillStyle=g;cx.fillRect(0,0,256,256);
    var m=new THREE.Mesh(new THREE.PlaneGeometry(3.4,6.4),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(cv),transparent:true,depthWrite:false}));
    m.rotation.x=-Math.PI/2;m.position.y=.004;scene.add(m);
  })();

  /* tight, dark contact shadow right under the tyres */
  (function(){
    var cv=document.createElement('canvas');cv.width=cv.height=256;var cx=cv.getContext('2d');
    var g=cx.createRadialGradient(128,128,20,128,128,128);
    g.addColorStop(0,'rgba(0,0,0,.95)');g.addColorStop(.7,'rgba(0,0,0,.6)');g.addColorStop(1,'rgba(0,0,0,0)');
    cx.fillStyle=g;cx.fillRect(0,0,256,256);
    var m=new THREE.Mesh(new THREE.PlaneGeometry(2.5,5.5),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(cv),transparent:true,depthWrite:false}));
    m.rotation.x=-Math.PI/2;m.position.y=.005;scene.add(m);
  })();
  /* load the model file that sits beside this page */
  /* body paint: metallic base under a glossy clear coat */
  var paintColor=new THREE.Color('#1b3cc2').convertSRGBToLinear();
  var bodyMat=REALISTIC
    ?new THREE.MeshPhysicalMaterial({color:paintColor,metalness:.25,roughness:.35,clearcoat:.6,clearcoatRoughness:.12,envMapIntensity:REFLECT,side:THREE.DoubleSide})
    :new THREE.MeshLambertMaterial({color:paintColor,side:THREE.DoubleSide});
  /* paint picker: hex values are sRGB, so convert for the linear renderer */
  var swatches=document.querySelectorAll('.paint button'),pname=document.getElementById('pname');
  Array.prototype.forEach.call(swatches,function(btn){btn.addEventListener('click',function(){
    bodyMat.color.set(btn.getAttribute('data-c')).convertSRGBToLinear();
    Array.prototype.forEach.call(swatches,function(b){b.setAttribute('aria-pressed',b===btn?'true':'false')});
    pname.textContent=btn.getAttribute('data-n');
    document.documentElement.style.setProperty('--accent',btn.getAttribute('data-a')||'#b4c3ee');});});
  var glassMat=REALISTIC
    ?new THREE.MeshPhysicalMaterial({color:0x0a0e16,metalness:0,roughness:.05,transparent:true,opacity:.45,envMapIntensity:1,side:THREE.DoubleSide,depthWrite:false})
    :new THREE.MeshLambertMaterial({color:0x2a303c,transparent:true,opacity:.4,side:THREE.DoubleSide,depthWrite:false});
  var maxAniso=renderer.capabilities.getMaxAnisotropy();
  /* realistic mode: keep the model's own materials, just tune them */
  function finish(m){
    if(m.transmission)m.transmission=0;
    if(m.envMapIntensity!==undefined)m.envMapIntensity=.6;
    if(m.roughness!==undefined)m.roughness=Math.max(m.roughness,.35);
    if(m.name==='material_14'||m.name==='material_19'){m.color.setRGB(.03,.03,.035);m.metalness=0;m.roughness=.85;}
    ['map','normalMap','roughnessMap','metalnessMap'].forEach(function(k){if(m[k])m[k].anisotropy=maxAniso;});
    m.needsUpdate=true;return m;
  }
  /* rebuild any other part as a plain colour/texture material: same colour, no reflections */
  function plain(m){
    return new THREE.MeshLambertMaterial({map:m.map||null,color:m.color?m.color.clone():new THREE.Color(1,1,1),transparent:m.transparent,opacity:m.opacity,alphaTest:m.alphaTest||0,side:THREE.DoubleSide});
  }
  /* download with a real progress bar */
  function load(url){
    var lp=document.getElementById('lp'),lt=document.getElementById('lt');
    return fetch(url).then(function(r){
      if(!r.ok)throw new Error('http '+r.status);
      var total=+r.headers.get('Content-Length')||0;
      if(!r.body||!r.body.getReader)return r.arrayBuffer();
      var rd=r.body.getReader(),chunks=[],got=0;
      return (function pump(){return rd.read().then(function(x){
        if(x.done){var out=new Uint8Array(got),o=0;chunks.forEach(function(c){out.set(c,o);o+=c.length;});return out.buffer;}
        chunks.push(x.value);got+=x.value.length;
        if(total&&lp){var f=Math.min(1,got/total);lp.style.width=(f*100)+'%';lt.textContent='Loading 3D model '+Math.round(f*100)+'%';}
        return pump();});})();
    });
  }
  function loadModel(){
    function onLoad(gltf){
      var car=gltf.scene;
      var painted=0;
      try{car.traverse(function(o){
        if(!o.isMesh)return;
        var arr=Array.isArray(o.material)?o.material:[o.material];
        arr=arr.map(function(m){
          if(/glass/i.test(m.name||'')||(m.transparent&&m.opacity<.9))return glassMat;
          if(m.name==='material_20'){painted++;return bodyMat;}
          return REALISTIC?finish(m):plain(m);
        });
        o.material=Array.isArray(o.material)?arr:arr[0];
      });}catch(err){console.error(err);}
      if(!painted){loadEl.className='';loadEl.textContent='Body paint not applied: no part named material_20 in this model';}
      /* the model is 17 units long and faces +z: scale to 4.4, centre it, sit it on the floor */
      var box=new THREE.Box3().setFromObject(car),size=box.getSize(new V());
      car.scale.multiplyScalar(4.4/size.z);
      box.setFromObject(car);var c=box.getCenter(new V());
      car.position.x-=c.x;car.position.z-=c.z;car.position.y-=box.min.y;
      scene.add(car);carObj=car;
      loadEl.className='done';
    }
    load('lamborghini_venevo.glb?v=5').then(function(buf){
      var declared=new DataView(buf).getUint32(8,true);
      if(buf.byteLength!==declared){loadEl.textContent='lamborghini_venevo.glb is incomplete: '+buf.byteLength+' of '+declared+' bytes. Upload the file again.';return;}
      new THREE.GLTFLoader().parse(buf,'',onLoad,function(err){loadEl.textContent='Could not read the 3D model: '+((err&&err.message)||err);});
    }).catch(function(){loadEl.textContent='Could not load lamborghini_venevo.glb. Keep it beside index.html and open the page through a web server (GitHub Pages or a local server).';});
  }
  window.addEventListener('error',function(e){loadEl.className='';loadEl.textContent='3D error: '+(e.message||'unknown');});
  setTimeout(function(){try{loadModel();}catch(err){loadEl.textContent='3D error: '+err.message;}},30);

  /* camera path: wide front -> headlamp -> flank -> rear quarter */
  var S=[{p:[0,1,4],t:[0,.4,1.2],f:32},{p:[1.5,.9,4],t:[.72,.44,1.75],f:26},{p:[4.4,.8,.4],t:[0,.45,0],f:30},{p:[-2.8,1.2,-4.6],t:[0,.5,-1.4],f:30}],k=1;
  function ease(x){return x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2}
  var tp=new V(),tt=new V(),a=new V(),b=new V();
  function place(p){
    var s=Math.min(2.999,p*3),i=Math.floor(s),e=ease(s-i),A=S[i],B=S[i+1];
    a.set(A.p[0],A.p[1],A.p[2]);b.set(B.p[0],B.p[1],B.p[2]);tp.lerpVectors(a,b,e);
    a.set(A.t[0],A.t[1],A.t[2]);b.set(B.t[0],B.t[1],B.t[2]);tt.lerpVectors(a,b,e);
    tp.sub(tt).multiplyScalar(k).add(tt);
    var m=(i===0?1-e:0)*(reduce?0:1);
    tp.x+=mx*.7*m;tp.y+=-my*.3*m;
    camera.position.copy(tp);camera.lookAt(tt);
    camera.fov=A.f+(B.f-A.f)*e;camera.updateProjectionMatrix();
  }
  function resize(){
    var w=canvas.clientWidth,h=canvas.clientHeight,narrow=w<720;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
    renderer.setSize(w,h,false);camera.aspect=w/h;
    k=narrow?1.55:1;S[0].p[0]=S[0].t[0]=narrow?0:-1.1;
    
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize',resize);resize();target=progress();cur=target;

  /* drag to turn the car once the scroll story has finished */
  var drag=false,lx=0;
  canvas.addEventListener('pointerdown',function(e){if(cur<.9)return;drag=true;lx=e.clientX;try{canvas.setPointerCapture(e.pointerId);}catch(x){}});
  canvas.addEventListener('pointermove',function(e){if(!drag)return;spinT+=(e.clientX-lx)*.008;lx=e.clientX;});
  ['pointerup','pointercancel'].forEach(function(n){canvas.addEventListener(n,function(){drag=false;});});
  (function loop(){
    requestAnimationFrame(loop);
    cur+=(target-cur)*(reduce?1:.08);
    if(cur<.9)spinT=0;spin+=(spinT-spin)*.12;if(carObj)carObj.rotation.y=spin;
    ui(cur);place(cur);renderer.render(scene,camera);
  })();
})();