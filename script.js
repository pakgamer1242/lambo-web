(function(){
  var track=document.querySelector('.track'), copy=document.getElementById('copy'), bar=document.getElementById('bar');
  var canvas=document.getElementById('gl'), loadEl=document.getElementById('load');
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
    bar.style.opacity=Math.max(0,1-p*7);
    for(var i=0;i<chaps.length;i++){var d=Math.abs(p-(i+1)/3);chaps[i].style.opacity=Math.max(0,1-d/.09);chaps[i].style.transform='translateY('+((p-(i+1)/3)*-60)+'px)';}
  }
  window.addEventListener('scroll',function(){target=progress()},{passive:true});
  window.addEventListener('pointermove',function(e){mx=e.clientX/innerWidth-.5;my=e.clientY/innerHeight-.5},{passive:true});

  if(typeof THREE==='undefined'||!THREE.GLTFLoader){
    document.documentElement.classList.add('nogl');loadEl.textContent='3D needs an internet connection';
    window.addEventListener('scroll',function(){ui(target)},{passive:true});ui(0);return;}

  var V=THREE.Vector3;
  var renderer=new THREE.WebGLRenderer({canvas:canvas,antialias:true,alpha:true});
  renderer.setClearColor(0x000000,0);
  renderer.outputEncoding=THREE.sRGBEncoding;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=.9;
  var scene=new THREE.Scene();
  var camera=new THREE.PerspectiveCamera(32,1,.1,80);

  /* studio reflections: a grey room with soft boxes, baked to an env map */
  (function(){
    var env=new THREE.Scene();
    env.add(new THREE.Mesh(new THREE.SphereGeometry(20,32,16),new THREE.MeshBasicMaterial({color:0x4a4c53,side:THREE.BackSide})));
    function box(w,h,x,y,z,i){
      var m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:new THREE.Color(i,i,i),side:THREE.DoubleSide}));
      m.position.set(x,y,z);m.lookAt(0,0,0);env.add(m);
    }
    box(14,6,0,9,2,9); box(3,9,-10,3,2,6); box(3,9,10,3,2,6); box(16,5,0,3,12,2.2); box(12,4,0,2,-12,3);
    var pm=new THREE.PMREMGenerator(renderer);
    scene.environment=pm.fromScene(env,0.02).texture;
    pm.dispose();
  })();
  var key=new THREE.DirectionalLight(0xffffff,.7);key.position.set(3,6,5);scene.add(key);

  /* soft ground shadow */
  (function(){
    var cv=document.createElement('canvas');cv.width=cv.height=256;var cx=cv.getContext('2d');
    var g=cx.createRadialGradient(128,128,10,128,128,128);
    g.addColorStop(0,'rgba(0,0,0,.8)');g.addColorStop(.6,'rgba(0,0,0,.32)');g.addColorStop(1,'rgba(0,0,0,0)');
    cx.fillStyle=g;cx.fillRect(0,0,256,256);
    var m=new THREE.Mesh(new THREE.PlaneGeometry(3.4,6.4),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(cv),transparent:true,depthWrite:false}));
    m.rotation.x=-Math.PI/2;m.position.y=.004;scene.add(m);
  })();

  (function(){var cv=document.createElement('canvas');cv.width=cv.height=256;var cx=cv.getContext('2d');
    var g=cx.createRadialGradient(128,128,36,128,128,128);g.addColorStop(0,'rgba(180,195,238,0)');g.addColorStop(.6,'rgba(180,195,238,.5)');g.addColorStop(1,'rgba(180,195,238,0)');
    cx.fillStyle=g;cx.fillRect(0,0,256,256);
    var m=new THREE.Mesh(new THREE.PlaneGeometry(3.2,6.2),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(cv),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
    m.rotation.x=-Math.PI/2;m.position.y=.006;scene.add(m);})();
  /* load the model file that sits beside this page */
  var bodyMat=new THREE.MeshPhysicalMaterial({color:new THREE.Color(.10,.16,.43),metalness:.15,roughness:.3,clearcoat:1,clearcoatRoughness:.05,envMap:scene.environment,envMapIntensity:.5,side:THREE.DoubleSide});
  var trimMat=new THREE.MeshStandardMaterial({color:0x6a6a6e,metalness:.2,roughness:.4,envMap:scene.environment,envMapIntensity:.6,side:THREE.DoubleSide});
  var glassMat=new THREE.MeshPhysicalMaterial({color:0x9aa1aa,metalness:0,roughness:.02,transparent:true,opacity:.3,envMapIntensity:1.6,side:THREE.DoubleSide,depthWrite:false});
  function loadModel(){
    function onLoad(gltf){
      var car=gltf.scene;
      var painted=0;
      try{car.traverse(function(o){
        if(!o.isMesh)return;
        var arr=Array.isArray(o.material)?o.material:[o.material];
        arr=arr.map(function(m){
          if(m.transmission)m.transmission=0;
          if(/glass/i.test(m.name||'')||(m.transparent&&m.opacity<.9))return glassMat;
          if(m.name==='material_20'){painted++;return bodyMat;}
          if(m.name==='material_9'){trimMat.map=m.map;trimMat.needsUpdate=true;return trimMat;}
          if(m.envMapIntensity!==undefined){m.envMapIntensity=1.25;m.needsUpdate=true;}
          if(m.name==='material_14'||m.name==='material_19'){m.color.setRGB(.04,.04,.05);m.needsUpdate=true;}
          return m;
        });
        o.material=Array.isArray(o.material)?arr:arr[0];
      });}catch(err){console.error(err);}
      if(!painted){loadEl.className='';loadEl.textContent='Body paint not applied: no part named material_20 in this model';}
      /* the model is 17 units long and faces +z: scale to 4.4, centre it, sit it on the floor */
      var box=new THREE.Box3().setFromObject(car),size=box.getSize(new V());
      car.scale.multiplyScalar(4.4/size.z);
      box.setFromObject(car);var c=box.getCenter(new V());
      car.position.x-=c.x;car.position.z-=c.z;car.position.y-=box.min.y;
      scene.add(car);
      loadEl.className='done';
    }
    fetch('lamborghini_venevo.glb?v=4').then(function(r){if(!r.ok)throw new Error('http '+r.status);return r.arrayBuffer();}).then(function(buf){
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

  (function loop(){
    requestAnimationFrame(loop);
    cur+=(target-cur)*(reduce?1:.08);
    ui(cur);place(cur);renderer.render(scene,camera);
  })();
})();
