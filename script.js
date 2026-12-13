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

/* ===== easier navigation: page rail, animated jumps, fly to the car's camera stops ===== */
(function(){
  var root=document.documentElement,track=document.querySelector('.track'),rail=document.getElementById('rail');
  if(!track)return;
  var reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches,anim=0,ticking=false;
  function heroY(k){return track.offsetTop+(k/3)*.92*(track.offsetHeight-window.innerHeight);}   /* scroll position of camera stop k: 0 front, 1 headlamp, 2 flank, 3 rear */
  function endAnim(){cancelAnimationFrame(anim);root.style.scrollBehavior='';['wheel','touchstart','keydown'].forEach(function(n){window.removeEventListener(n,endAnim);});}
  function scrollToY(y){
    endAnim();
    y=Math.max(0,Math.round(y));
    var y0=window.scrollY,d=y-y0;
    if(reduce||Math.abs(d)<4){window.scrollTo(0,y);return;}
    var dur=Math.min(1400,520+Math.abs(d)*.16),t0=performance.now();
    root.style.scrollBehavior='auto';
    ['wheel','touchstart','keydown'].forEach(function(n){window.addEventListener(n,endAnim,{passive:true});});   /* any manual scroll takes over */
    (function step(now){
      var q=Math.min(1,(now-t0)/dur),e=q<.5?4*q*q*q:1-Math.pow(-2*q+2,3)/2;
      window.scrollTo(0,y0+d*e);
      if(q<1)anim=requestAnimationFrame(step);else endAnim();
    })(t0);
  }
  window.venenoGo=function(k){scrollToY(heroY(k));};
  var btns=[].slice.call(document.querySelectorAll('#rail button')),secs=[];
  btns.forEach(function(b,i){
    var g=b.getAttribute('data-go'),hero=g.charAt(0)==='h';
    if(!hero){var el=document.getElementById(g);if(el)secs.push({i:i,el:el});}
    b.addEventListener('click',function(){
      if(hero)scrollToY(heroY(+g.slice(1)));
      else{var t=document.getElementById(g);if(t)scrollToY(t.getBoundingClientRect().top+window.scrollY);}
    });
  });
  function mark(){
    ticking=false;
    var y=window.scrollY,vh=window.innerHeight,end=track.offsetTop+track.offsetHeight,idx;
    if(y<end-vh*.5){var p=Math.min(1,Math.max(0,(y-track.offsetTop)/(track.offsetHeight-vh)/.92));idx=Math.round(p*3);}
    else{idx=3;secs.forEach(function(s){if(s.el.getBoundingClientRect().top<vh*.45)idx=s.i;});}
    btns.forEach(function(b,i){var on=i===idx;b.classList.toggle('on',on);if(on)b.setAttribute('aria-current','location');else b.removeAttribute('aria-current');});
    if(rail)rail.classList.toggle('hint',y<40);
  }
  window.addEventListener('scroll',function(){if(!ticking){ticking=true;requestAnimationFrame(mark);}},{passive:true});
  window.addEventListener('resize',mark);mark();
  /* links like #story glide there instead of racing through the whole hero */
  document.addEventListener('click',function(e){
    var a=e.target.closest&&e.target.closest('a[href^="#"]');if(!a)return;
    var id=a.getAttribute('href').slice(1),el=id==='top'?null:document.getElementById(id);
    if(id!=='top'&&!el)return;
    e.preventDefault();
    scrollToY(el?el.getBoundingClientRect().top+window.scrollY:0);
    if(history.replaceState)history.replaceState(null,'','#'+id);
  });
})();

/* ===== 3D scene ===== */
(function(){
  var root=document.documentElement;
  var track=document.querySelector('.track'),copy=document.getElementById('copy'),bar=document.getElementById('bar'),hint=document.getElementById('hint'),cue=document.getElementById('cue'),engineEl=document.getElementById('engine'),studioEl=document.getElementById('studio');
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
    if(studioEl){studioEl.style.opacity=Math.max(0,1-p*7);studioEl.style.pointerEvents=p>.12?'none':'';}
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
  var night=0,nightCur=0,hemi=null,keyL=null,engLight=null,autoCover=false,film={on:false,t0:0,i:-1,ended:false,prev:null,tm:[]},wheelMats=[],envMats=[],wheelTarget=new THREE.Color(1,1,1);

  /* ---- inspect: what each part of the model is. Keys are the model's material names; edit the text freely. ---- */
  var PARTS={
    'engine':['V12 engine','A 6.5-litre, 60-degree naturally aspirated V12 (L539): 750 PS at 8,400 rpm and 690 N\u00b7m at 5,500 rpm.'],
    'material_12':['Bucket seats','Lamborghini-patented Forged Composite seats, shaped for low weight.'],
    'material_11':['Cockpit tub','The carbon-fibre cockpit, wrapped in CarbonSkin, a flexible carbon fabric.'],
    'material_10':['Dashboard and scuttle','A spare, functional interior with carbon throughout.'],
    'material':['Front structure','Carbon-fibre monocoque with an aluminium front subframe, carried over from the Aventador.'],
    'wheel':['Wheels and tyres','Centre-lock wheels, 20 inches at the front and 21 at the rear, with Pirelli P Zero tyres.'],
    'material_5':['Brake discs','Carbon-ceramic brakes, cooled by carbon-fibre turbine rings on the wheels.'],
    'material_14':['Suspension','Racing pushrod suspension with horizontally mounted spring and damper units.'],
    'material_19':['Suspension','Racing pushrod suspension with horizontally mounted spring and damper units.'],
    'material_3':['Body panels','Carbon-fibre bodywork shaped by airflow, with separated fenders as on an endurance racer.'],
    'material_9':['Body panels','Carbon-fibre bodywork shaped by airflow, with separated fenders as on an endurance racer.'],
    'material_15':['Body panels','Carbon-fibre bodywork shaped by airflow, with separated fenders as on an endurance racer.'],
    'material_17':['Body panels','Carbon-fibre bodywork shaped by airflow, with separated fenders as on an endurance racer.'],
    'material_20':['Painted bodywork','The painted carbon shell. Change its colour with the paint picker.'],
    'lamp':['Lights','Y-shaped light signatures at the front and the rear.'],
    'Vt_Liu':['Lights','Y-shaped light signatures at the front and the rear.'],
    'Vt_Liu.001':['Lights','Y-shaped light signatures at the front and the rear.'],
    'Vt_Liu.002':['Windscreen trim','The trim along the base of the windscreen.'],
    'glass':['Glass','Windscreen and light covers.'],
    'logo':['Badges','The bull badges on the nose and tail.'],
    'material_18':['Number plate','A racing prototype with a registration plate.']
  };
  var GHOST={'material_3':1,'material_9':1,'material_15':1,'material_17':1,'material_20':1,'material':1,'lamp':1,'Vt_Liu':1,'Vt_Liu.001':1,'Vt_Liu.002':1,'glass':1,'logo':1,'material_18':1};   /* parts that fade in x-ray */
  var EXD={'material_20':[0,1.7,0],'material_3':[0,1.3,0],'material_9':[0,1,0],'material_15':[0,.75,0],'material_17':[0,.5,0],'material':[0,.3,.3],'lamp':[0,.9,0],'Vt_Liu':[0,.9,0],'Vt_Liu.001':[0,.9,-.5],'Vt_Liu.002':[0,.9,0],'glass':[0,1.2,0],'logo':[0,1,0],'material_18':[0,.2,-.7],'engine':[0,.25,-1.1],'material_10':[0,.15,0],'material_11':[0,.05,0],'material_12':[0,.4,0]};   /* exploded view: how far each part lifts or slides */
  var VIEWS={int:{p:[.9,1.6,-1],t:[0,.35,.3],f:38},eng:{p:[-1.9,1.9,-4.3],t:[0,.6,-1.3],f:32},ex:{p:[6.2,3,6.4],t:[0,.9,.1],f:32}};
  var partMats={},ghostMats=[],exItems=[],selMats=[],engHot=[],engHotOn=false,mode='ext',xray=0,xrayCur=0,xrayShown=-1,exploded=0,exCur=0,exShown=0,viewE=0,hlColor=new THREE.Color('#b4c3ee');

  /* ---- doors, hood and engine cover: the model is one fused shell, so each lid is cut out of the body panels
         at load time along the boxes below (car coordinates: x sideways, y up, z forward, car is 4.4 long).
         Add ?regions=1 to the page address to see the boxes and tune them. ---- */
  var LIDS={
    doorL:{name:'left door',box:{min:[.5,.2,-.82],max:[1.2,.95,.7]},hinge:[.9,.2,.7],ax:1.05,tz:-.3},
    doorR:{name:'right door',box:{min:[-1.2,.2,-.82],max:[-.5,.95,.7]},hinge:[-.9,.2,.7],ax:1.05,tz:.3},
    hood:{name:'hood',box:{min:[-.55,.4,.9],max:[.55,1.1,1.85]},hinge:[0,.62,.9],ax:-.95,tz:0},
    cover:{name:'engine cover',box:{min:[-.55,.62,-1.85],max:[.55,1.1,-.55]},hinge:[0,.8,-.55],ax:.9,tz:0}
  };
  var CARVE={'material_3':1,'material_9':1,'material_15':1,'material_17':1,'material_20':1};
  var lids={},AXX=new THREE.Vector3(1,0,0),AXZ=new THREE.Vector3(0,0,1),qa=new THREE.Quaternion(),qb=new THREE.Quaternion();
  function clipPoly(poly,axis,val,keepLess){   /* keep the part of a polygon on one side of an axis-aligned plane */
    var out=[],n=poly.length;
    for(var i=0;i<n;i++){
      var p=poly[i],q=poly[(i+1)%n],dp=keepLess?val-p[axis]:p[axis]-val,dq=keepLess?val-q[axis]:q[axis]-val;
      if(dp>=0)out.push(p);
      if((dp>=0)!==(dq>=0)){var t=dp/(dp-dq),c=new Array(8);for(var k=0;k<8;k++)c[k]=p[k]+(q[k]-p[k])*t;out.push(c);}
    }
    return out;
  }
  function splitBox(poly,box,inside,outside){   /* inside the box -> inside[], the rest -> outside[] */
    var cur=poly;
    for(var ax=0;ax<3;ax++)for(var s=0;s<2;s++){
      if(cur.length<3)return;
      var val=s?box.max[ax]:box.min[ax],keep=clipPoly(cur,ax,val,!!s),drop=clipPoly(cur,ax,val,!s);
      if(drop.length>=3)outside.push(drop);
      cur=keep;
    }
    if(cur.length>=3)inside.push(cur);
  }
  function carveLids(car){
    car.updateMatrixWorld(true);
    var inv=new THREE.Matrix4().copy(car.matrixWorld).invert(),ids=Object.keys(LIDS),tv=new V();
    function polyGeo(polys,hasUV){
      var pos=[],nor=[],uv=[];
      polys.forEach(function(p){for(var i=1;i<p.length-1;i++)[p[0],p[i],p[i+1]].forEach(function(q){
        tv.set(q[0],q[1],q[2]).applyMatrix4(inv);pos.push(tv.x,tv.y,tv.z);nor.push(q[3],q[4],q[5]);uv.push(q[6],q[7]);
      });});
      var g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));
      if(hasUV)g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
      return g;
    }
    function lidFor(id){
      if(lids[id])return lids[id];
      var piv=new THREE.Object3D(),hl=new V(LIDS[id].hinge[0],LIDS[id].hinge[1],LIDS[id].hinge[2]).applyMatrix4(inv);
      piv.position.copy(hl);car.add(piv);
      return lids[id]={pivot:piv,hl:hl,open:0,cur:0,shown:0};
    }
    var list=[];car.traverse(function(o){if(o.isMesh&&CARVE[o.userData.part])list.push(o);});
    list.forEach(function(o){
      var g=o.geometry,P=g.attributes.position,N=g.attributes.normal,U=g.attributes.uv,I=g.index,n=I?I.count:P.count;
      var mw=o.matrixWorld,nmw=new THREE.Matrix3().getNormalMatrix(mw),v=new V(),rest=[],bucket={};
      ids.forEach(function(id){bucket[id]=[];});
      function vert(i){
        v.fromBufferAttribute(P,i).applyMatrix4(mw);var r=[v.x,v.y,v.z,0,1,0,0,0];
        if(N){v.fromBufferAttribute(N,i).applyMatrix3(nmw).normalize();r[3]=v.x;r[4]=v.y;r[5]=v.z;}
        if(U){r[6]=U.getX(i);r[7]=U.getY(i);}
        return r;
      }
      for(var t=0;t<n;t+=3){
        var a=vert(I?I.getX(t):t),b=vert(I?I.getX(t+1):t+1),c=vert(I?I.getX(t+2):t+2),hit=false;
        for(var q=0;q<ids.length&&!hit;q++){
          var bx=LIDS[ids[q]].box;hit=true;
          for(var ax=0;ax<3;ax++){var lo=Math.min(a[ax],b[ax],c[ax]),hi=Math.max(a[ax],b[ax],c[ax]);if(hi<bx.min[ax]||lo>bx.max[ax]){hit=false;break;}}
        }
        if(!hit){rest.push([a,b,c]);continue;}
        var cur=[[a,b,c]];
        ids.forEach(function(id){var nxt=[];cur.forEach(function(poly){splitBox(poly,LIDS[id].box,bucket[id],nxt);});cur=nxt;});
        cur.forEach(function(p){rest.push(p);});
      }
      if(!ids.some(function(id){return bucket[id].length;}))return;   /* nothing of this panel is inside a lid */
      var body=new THREE.Mesh(polyGeo(rest,!!U),o.material);body.userData.part=o.userData.part;car.add(body);
      ids.forEach(function(id){
        if(!bucket[id].length)return;
        var L=lidFor(id),m=new THREE.Mesh(polyGeo(bucket[id],!!U),o.material);
        m.userData.part=o.userData.part;m.position.copy(L.hl).negate();L.pivot.add(m);
      });
      o.parent.remove(o);
    });
    if(/[?&]regions=1/.test(location.search))ids.forEach(function(id){var b=LIDS[id].box;scene.add(new THREE.Box3Helper(new THREE.Box3(new V(b.min[0],b.min[1],b.min[2]),new V(b.max[0],b.max[1],b.max[2])),0xff3366));});
  }
  function viewDef(){return mode==='int'?VIEWS.int:mode==='eng'?VIEWS.eng:VIEWS.ex;}
  function collectParts(car){
    car.traverse(function(o){
      if(!o.isMesh)return;
      var nm=o.userData.part,ms=Array.isArray(o.material)?o.material:[o.material];
      ms.forEach(function(m){
        if(!m.userData.k){m.userData.k=1;m.userData.o0=m.opacity;m.userData.t0=m.transparent;m.userData.d0=m.depthWrite;if(m.emissive){m.userData.e0=m.emissive.clone();m.userData.ei0=m.emissiveIntensity;}}
        (partMats[nm]=partMats[nm]||[]);if(partMats[nm].indexOf(m)<0)partMats[nm].push(m);
        if(GHOST[nm]&&ghostMats.indexOf(m)<0)ghostMats.push(m);
      });
      var d=EXD[nm];if(d)exItems.push({o:o,w0:o.getWorldPosition(new V()),d:new V(d[0],d[1],d[2])});
    });
    engHot=(partMats.engine||[]).filter(function(m){return m.emissive;});
  }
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
    hemi=new THREE.HemisphereLight(0xdfe6ff,0x1a1d26,.55);scene.add(hemi);
    keyL=new THREE.DirectionalLight(0xffffff,.25);keyL.position.set(3,6,5);scene.add(keyL);
    engLight=new THREE.SpotLight(0xfff1dd,0,9,.55,.6,1);engLight.position.set(0,3.2,-1.3);engLight.target.position.set(0,.5,-1.3);scene.add(engLight);scene.add(engLight.target);   /* lights the engine bay in the Engine view */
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
    if(m.envMapIntensity!==undefined){m.envMapIntensity=.6;envMats.push(m);}
    if(m.name==='wheel')wheelMats.push(m);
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
        if(m.name==='wheel')wheelMats.push(c);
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
      o.userData.part=(Array.isArray(o.material)?o.material[0]:o.material).name;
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
    try{carveLids(car);}catch(err){console.warn('doors, hood and engine cover skipped',err);}
    collectParts(car);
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
  var eng={state:'off',t0:0,rpm:0,rev:false,thr:0,cut:false,cutT:0,wasRev:false,spd:0,gear:-1,t100:0},IDLE=900,REDLINE=8400,lampBoost=0,soundOn=true,shown=-1,shakeAmp=0,kick=0;
  var elStart=document.getElementById('start'),elStartTxt=document.getElementById('startTxt'),elRev=document.getElementById('rev'),elSnd=document.getElementById('snd'),elRpm=document.getElementById('rpmNum'),elBar=document.getElementById('rpmBar'),elLaunch=document.getElementById('launch'),elSpd=document.getElementById('spd'),elSpdNum=document.getElementById('spdNum'),elSpdT=document.getElementById('spdT');
  var AC=null,au=null;
  function audioInit(){
    var Ctx=window.AudioContext||window.webkitAudioContext;if(!Ctx)return;
    if(!AC)AC=new Ctx();
    if(AC.state==='suspended')AC.resume();
    if(au)return;
    /* chain: harmonic oscillators -> soft saturation -> exhaust resonances -> brightness filter -> limiter cut -> master */
    var master=AC.createGain();master.gain.value=0;master.connect(AC.destination);
    var cut=AC.createGain();cut.gain.value=1;cut.connect(master);
    var lp=AC.createBiquadFilter();lp.type='lowpass';lp.frequency.value=900;lp.Q.value=.7;lp.connect(cut);
    function peak(f,q,g,next){var b=AC.createBiquadFilter();b.type='peaking';b.frequency.value=f;b.Q.value=q;b.gain.value=g;b.connect(next);return b;}
    var f3=peak(1250,1.2,4,lp),f2=peak(420,1.6,5,f3),f1=peak(140,1.1,7,f2);
    var curve=new Float32Array(1024);for(var i=0;i<1024;i++){var x=i/512-1;curve[i]=Math.tanh(x*2.4)/Math.tanh(2.4);}
    var shaper=AC.createWaveShaper();shaper.curve=curve;shaper.oversample='2x';shaper.connect(f1);
    var pre=AC.createGain();pre.gain.value=.6;pre.connect(shaper);
    function wave(n,amp){var re=new Float32Array(n+1),im=new Float32Array(n+1);for(var k=1;k<=n;k++)im[k]=amp(k);return AC.createPeriodicWave(re,im);}
    var wFire=wave(24,function(k){return 1/Math.pow(k,1.2)*(k%2?1:.85);});   /* the bark of a firing pulse train */
    var wLump=wave(14,function(k){return 1/k;});                            /* once-per-turn lumpiness */
    var parts=[[wFire,1,.5],[wFire,1.004,.3],[wLump,1/6,.3],[wFire,.5,.2],[wFire,2,.1]].map(function(d){
      var o=AC.createOscillator();o.setPeriodicWave(d[0]);var g=AC.createGain();g.gain.value=d[2];o.connect(g);g.connect(pre);o.start();return{o:o,m:d[1]};
    });
    var buf=AC.createBuffer(1,AC.sampleRate,AC.sampleRate),ch=buf.getChannelData(0);for(var q=0;q<ch.length;q++)ch[q]=Math.random()*2-1;
    var ns=AC.createBufferSource();ns.buffer=buf;ns.loop=true;
    var nf=AC.createBiquadFilter();nf.type='bandpass';nf.frequency.value=700;nf.Q.value=.6;
    var ng=AC.createGain();ng.gain.value=0;ns.connect(nf);nf.connect(ng);ng.connect(f2);ns.start();   /* intake and exhaust rush */
    var st=AC.createOscillator();st.type='sawtooth';
    var stl=AC.createBiquadFilter();stl.type='lowpass';stl.frequency.value=900;
    var sg=AC.createGain();sg.gain.value=0;st.connect(stl);stl.connect(sg);sg.connect(master);st.start();
    au={master:master,cut:cut,lp:lp,pre:pre,parts:parts,nf:nf,ng:ng,ns:ns,st:st,sg:sg};
  }
  function audioUpdate(){
    if(!au)return;
    var t=AC.currentTime,r=eng.rpm,n=Math.min(1,r/REDLINE),thr=eng.thr,f=Math.max(14,r/60*6),on=soundOn&&eng.state!=='off';   /* a V12 fires 6 times per turn */
    au.parts.forEach(function(p){p.o.frequency.setTargetAtTime(f*p.m,t,.03);});
    au.lp.frequency.setTargetAtTime(700+n*3600+thr*2400,t,.06);   /* brighter with revs and with throttle */
    au.pre.gain.setTargetAtTime(.55+thr*.9+n*.35,t,.08);          /* more growl under load */
    au.nf.frequency.setTargetAtTime(500+r*.35,t,.06);
    au.ng.gain.setTargetAtTime(on?.012+n*.05+thr*n*.16:0,t,.08);
    au.cut.gain.setTargetAtTime(eng.cut?.3:1,t,.012);             /* rev limiter flutter */
    au.master.gain.setTargetAtTime(on?Math.min(.3,.14+n*.08+thr*.08):0,t,.05);
    au.st.frequency.setTargetAtTime(150+r*1.4,t,.03);
    au.sg.gain.setTargetAtTime(on&&eng.state==='crank'?.05:0,t,.04);
  }
  function pops(count){   /* crackle on the overrun when you lift off */
    if(!AC||!au||!soundOn)return;
    var t0=AC.currentTime;
    for(var i=0;i<count;i++){
      var t=t0+.04+Math.random()*.9,s=AC.createBufferSource();s.buffer=au.ns.buffer;
      var g=AC.createGain(),amp=.12+Math.random()*.2;
      g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(amp,t+.004);g.gain.exponentialRampToValueAtTime(.001,t+.07+Math.random()*.06);
      var f=AC.createBiquadFilter();f.type='lowpass';f.frequency.value=500+Math.random()*900;
      s.connect(f);f.connect(g);g.connect(au.master);s.start(t,Math.random());s.stop(t+.2);
    }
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
    if(elLaunch)elLaunch.disabled=eng.state!=='run';
  }
  function startEngine(){if(eng.state!=='off')return;eng.state='crank';eng.t0=performance.now();audioInit();syncEngineUI();}
  function stopEngine(){if(eng.state==='off')return;eng.state='stopping';eng.rev=false;eng.t100=0;syncEngineUI();}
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
    if(eng.state!=='run'&&eng.state!=='launch'){eng.thr*=.9;eng.cut=false;eng.wasRev=false;}
    if(eng.state==='crank'){
      eng.rpm=60+180*Math.min(1,dt/500)+Math.sin(dt*.04)*40;
      if(dt>1000){eng.state='catch';eng.t0=now;thump(.5);}
    }else if(eng.state==='catch'){
      eng.rpm=IDLE+(2200-IDLE)*Math.exp(-dt/380);
      if(dt>1600){eng.state='run';syncEngineUI();}
    }else if(eng.state==='run'){
      var tg;
      if(eng.wasRev&&!eng.rev&&eng.rpm>3500)pops(3+Math.round(eng.rpm/2500));   /* crackle on lift-off */
      eng.wasRev=eng.rev;
      if(eng.rev){
        eng.thr+=(1-eng.thr)*.18;
        if(!eng.cut&&eng.rpm>REDLINE*.965){eng.cut=true;eng.cutT=now;}   /* rev limiter: a brief fuel cut, then back on */
        else if(eng.cut&&now-eng.cutT>45)eng.cut=false;
        tg=eng.cut?REDLINE*.9:REDLINE*.99;
      }else{
        eng.cut=false;eng.thr+=(0-eng.thr)*.1;
        tg=IDLE+Math.sin(now*.0021)*18+Math.sin(now*.0047)*10;
      }
      eng.rpm+=(tg-eng.rpm)*(eng.rev?(eng.cut?.25:(eng.rpm>REDLINE*.9?.14:.05)):.06);
    }else if(eng.state==='launch'){   /* 0 to 100 in 2.9 s, then on towards top speed, shifting through the gears */
      var ts=dt/1000,sp=355*(1-Math.exp(-ts/8.6)),B=[0,75,125,175,225,280,340,400],g=0;
      while(g<6&&sp>=B[g+1])g++;
      if(g!==eng.gear){if(eng.gear>=0){eng.cut=true;eng.cutT=now;}eng.gear=g;}
      if(eng.cut&&now-eng.cutT>90)eng.cut=false;
      var r0=g?5600:3200;
      eng.rpm+=((r0+(8300-r0)*(sp-B[g])/(B[g+1]-B[g]))-eng.rpm)*.3;
      eng.spd=sp;eng.thr=1;
      if(!eng.t100&&sp>=100)eng.t100=ts;
      if(ts>11){eng.state='run';eng.wasRev=true;eng.cut=false;syncEngineUI();}
    }else if(eng.state==='stopping'){
      eng.rpm*=.93;
      if(eng.rpm<40){eng.rpm=0;eng.state='off';audioStop();syncEngineUI();}
    }
    audioUpdate();
    var n=Math.min(1,eng.rpm/REDLINE);
    /* lights come up as the engine catches, and go down as it stops */
    var lt=eng.state==='crank'?.25:(eng.state==='catch'||eng.state==='run')?1:0;
    lampBoost+=(lt-lampBoost)*.08;
    pools.forEach(function(m){m.material.opacity=lampBoost*(.55+.45*nightCur);});
    /* the whole car trembles, more as the revs climb */
    shakeAmp+=((eng.rpm>0&&!reduce?.0007+.0016*n*n:0)-shakeAmp)*.08;   /* smoothed, so the car never jumps */
    kick+=((eng.cut?1:0)-kick)*.3;
    var a=shakeAmp,n1=Math.sin(now*.031)+Math.sin(now*.057+2.1),n2=Math.sin(now*.037+.7)+Math.sin(now*.071+4.2);
    if(carObj&&carBase){
      carObj.position.set(carBase.x+n1*a*.5,carBase.y+n2*a,carBase.z-kick*.0025);
      if(mirrorObj)mirrorObj.position.set(carObj.position.x,-carObj.position.y,carObj.position.z);
    }
    shkx=n1*a*.3;shky=n2*a*.3;
    if(elSpd){
      var showS=eng.state==='launch'||(eng.state==='run'&&eng.t100>0);
      if(elSpd.hidden===showS)elSpd.hidden=!showS;
      if(showS){elSpdNum.textContent=Math.round(eng.spd);var tt=eng.t100?'0\u2013100 in '+eng.t100.toFixed(1)+' s':'';if(elSpdT.textContent!==tt)elSpdT.textContent=tt;}
    }
    var sh=Math.round(eng.rpm/10)*10;
    if(sh!==shown){shown=sh;if(elRpm)elRpm.textContent=sh;if(elBar)elBar.style.transform='scaleX('+n+')';root.style.setProperty('--rev',n.toFixed(3));}
    return n;
  }

  /* ---- studio: wheel colour, night mode, shareable build link, launch, click blips ---- */
  var elNight=document.getElementById('night'),elShare=document.getElementById('share'),elShareTxt=document.getElementById('shareTxt'),wsw=[].slice.call(document.querySelectorAll('.wheels button')),quiet=true;
  function setWheel(btn){wheelTarget.set(btn.getAttribute('data-w')).convertSRGBToLinear();wsw.forEach(function(b){b.setAttribute('aria-pressed',b===btn?'true':'false');});}
  wsw.forEach(function(b){b.addEventListener('click',function(){setWheel(b);});});
  function setNight(on){night=on?1:0;root.classList.toggle('night',!!on);if(elNight)elNight.setAttribute('aria-pressed',on?'true':'false');}
  if(elNight)elNight.addEventListener('click',function(){setNight(!night);});
  if(elShare)elShare.addEventListener('click',function(){
    var wn='Stock';wsw.forEach(function(b){if(b.getAttribute('aria-pressed')==='true')wn=b.getAttribute('data-n');});
    var u=location.origin+location.pathname+'?paint='+encodeURIComponent(pname.textContent)+'&wheels='+encodeURIComponent(wn)+(night?'&night=1':'');
    var done=function(t){elShareTxt.textContent=t;setTimeout(function(){elShareTxt.textContent='Copy build link';},1800);};
    if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(u).then(function(){done('Link copied');},function(){done('Copy failed');});else done('Copy failed');
  });
  (function(){   /* a shared link restores paint, wheels and night mode */
    var q=new URLSearchParams(location.search),pa=q.get('paint'),wh=q.get('wheels');
    if(pa)Array.prototype.forEach.call(swatches,function(b){if(b.getAttribute('data-n')===pa)b.click();});
    if(wh)wsw.forEach(function(b){if(b.getAttribute('data-n')===wh)setWheel(b);});
    if(q.get('night')==='1')setNight(true);
    quiet=false;
  })();
  if(elLaunch)elLaunch.addEventListener('click',function(){if(eng.state!=='run')return;eng.state='launch';eng.t0=performance.now();eng.gear=-1;eng.t100=0;eng.spd=0;syncEngineUI();});
  function blip(f){
    if(quiet||!soundOn)return;var Ctx=window.AudioContext||window.webkitAudioContext;if(!Ctx)return;
    if(!AC)AC=new Ctx();if(AC.state==='suspended')AC.resume();
    var t=AC.currentTime,o=AC.createOscillator(),g=AC.createGain();o.type='sine';o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f*1.5,t+.07);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.05,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+.12);o.connect(g);g.connect(AC.destination);o.start(t);o.stop(t+.14);
  }
  document.addEventListener('click',function(e){var t=e.target.closest&&e.target.closest('.hot,.rail button,.studio button,.paint button');if(t)blip(t.classList.contains('hot')?760:540);});

  /* ---- inspect controls: views, x-ray, exploded view, click any part for details ---- */
  var vbtn=[].slice.call(document.querySelectorAll('#views [data-v]')),elX=document.getElementById('xray'),elEx=document.getElementById('explode'),
      elPart=document.getElementById('part'),elPN=document.getElementById('partName'),elPT=document.getElementById('partText'),elPX=document.getElementById('partX');
  function syncInspect(){
    vbtn.forEach(function(b){b.setAttribute('aria-pressed',b.getAttribute('data-v')===mode?'true':'false');});
    elX.setAttribute('aria-pressed',xray?'true':'false');elEx.setAttribute('aria-pressed',exploded?'true':'false');
    root.classList.toggle('inspecting',mode!=='ext'||!!exploded||!!xray||!elPart.hidden);root.classList.toggle('engview',mode==='eng');
  }
  vbtn.forEach(function(b){b.addEventListener('click',function(){
    mode=b.getAttribute('data-v');exploded=0;xray=mode==='ext'?0:1;
    if(mode==='eng'&&lids.cover){xray=0;if(!lids.cover.open){lids.cover.open=1;autoCover=true;}}   /* the Engine view lifts the cover */
    else if(autoCover&&lids.cover){lids.cover.open=0;autoCover=false;}
    if(mode==='eng'&&window.venenoGo)window.venenoGo(3);   /* the engine controls live at the end of the scroll */
    syncInspect();syncLids();
  });});
  elX.addEventListener('click',function(){xray=xray?0:1;syncInspect();});
  elEx.addEventListener('click',function(){exploded=exploded?0:1;if(exploded){mode='ext';xray=0;}syncInspect();});
  function setSel(name){
    selMats.forEach(function(m){if(m.userData.e0){m.emissive.copy(m.userData.e0);m.emissiveIntensity=m.userData.ei0;}});
    selMats=(name&&partMats[name]||[]).filter(function(m){return m.emissive&&lampMats.indexOf(m)<0;});
    if(selMats.length)hlColor.set((getComputedStyle(root).getPropertyValue('--accent')||'#b4c3ee').trim());
    selMats.forEach(function(m){m.emissive.copy(hlColor);});
  }
  function showPart(name){
    var d=name&&PARTS[name];
    if(!d){elPart.hidden=true;setSel(null);syncInspect();return;}
    elPN.textContent=d[0];elPT.textContent=d[1];elPart.hidden=false;setSel(name);syncInspect();
  }
  elPX.addEventListener('click',function(){showPart(null);});
  var ray=new THREE.Raycaster(),ndc=new THREE.Vector2(),pd=null;
  canvas.addEventListener('pointerdown',function(e){pd={x:e.clientX,y:e.clientY,t:performance.now()};});
  canvas.addEventListener('pointerup',function(e){
    if(!pd||!carObj)return;
    var dx=e.clientX-pd.x,dy=e.clientY-pd.y,dt=performance.now()-pd.t;pd=null;
    if(dx*dx+dy*dy>36||dt>500)return;   /* a drag is not a click */
    var r=canvas.getBoundingClientRect();ndc.set((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height)*2+1);
    ray.setFromCamera(ndc,camera);
    var hits=ray.intersectObject(carObj,true),hit=null;
    for(var i=0;i<hits.length;i++){var pn=hits[i].object.userData.part;if(xrayCur>.5&&GHOST[pn])continue;hit=pn;break;}   /* in x-ray, click through the shell */
    showPart(hit);
  });
  window.addEventListener('keydown',function(e){if(e.key==='Escape'&&!elPart.hidden)showPart(null);});

  function syncLids(){   /* pin labels and the Open all button follow the real state */
    var any=false;
    [].forEach.call(document.querySelectorAll('.hot[data-open]'),function(el){
      var id=el.getAttribute('data-open'),L=lids[id];if(!L)return;
      el.querySelector('span').textContent=(L.open?'Close ':'Open ')+LIDS[id].name;el.setAttribute('aria-pressed',L.open?'true':'false');
    });
    Object.keys(lids).forEach(function(id){if(lids[id].open)any=true;});
    var b=document.getElementById('openall');if(b){b.textContent=any?'Close all':'Open all';b.setAttribute('aria-pressed',any?'true':'false');}
  }
  var elAll=document.getElementById('openall');
  if(elAll)elAll.addEventListener('click',function(){
    var ids=Object.keys(lids),any=ids.some(function(id){return lids[id].open;});
    ids.forEach(function(id){lids[id].open=any?0:1;});syncLids();
  });
  /* ---- the film: a scripted detail reel (badge, wheels, lamps, doors, V12, tail lights) ---- */
  /* The edit follows the cut rhythm of the reference reel: 18 shots, most about 2.4 s, with a few quick 1.2 s cuts and a long final hold. */
  var SHOTS=[
    {d:1.87,cap:['01','The Bull'],p0:[.35,.5,3.4],p1:[.1,.46,2.9],t0:[0,.42,2.15],t1:[0,.42,2.15],f0:26,f1:24},
    {d:2.43,cap:['02','Centre-lock wheels'],p0:[2.4,.35,2.4],p1:[2,.4,1.6],t0:[.95,.36,1.3],t1:[.95,.36,1.3],f0:24,f1:24},
    {d:2.4,cap:['03','Fenders set apart'],p0:[2.6,.45,3.6],p1:[2,.5,3],t0:[.5,.5,1.7],t1:[.5,.5,1.7],f0:26,f1:26},
    {d:2.43,cap:['04','Veneno Roadster'],p0:[3.8,.9,4.6],p1:[3,.8,3.6],t0:[0,.45,.4],t1:[0,.45,.4],f0:34,f1:32},
    {d:3.6,cap:['05','Scissor doors'],p0:[2.8,.8,2.4],p1:[2.8,.9,-1.2],t0:[.9,.6,1],t1:[.9,.7,-1],f0:30,f1:30,go:function(){filmLids(['doorL','doorR'],1);}},
    {d:1.3,cap:['06','Open top'],p0:[1.9,1.2,1.4],p1:[1.5,1.2,1],t0:[.7,.95,.5],t1:[.7,.95,.5],f0:22,f1:22},
    {d:2.34,cap:['07','Y-shaped headlamps'],p0:[1.9,.8,3.4],p1:[1.3,.7,2.8],t0:[.7,.5,1.8],t1:[.7,.5,1.8],f0:24,f1:24,go:function(){filmLids(['doorL','doorR'],0);}},
    {d:2.46,cap:['08','Shaped by airflow'],p0:[-2.4,1.9,-3.8],p1:[-1.9,1.7,-3.2],t0:[0,.8,-1.4],t1:[0,.8,-1.4],f0:30,f1:30,go:function(){filmLids(['cover'],1);}},
    {d:2.4,cap:['09','Carbon-fibre shell'],p0:[-.6,1.5,-3],p1:[-.3,1.3,-2.5],t0:[0,.9,-1.6],t1:[0,.9,-1.6],f0:24,f1:24},
    {d:2.47,cap:['10','6.5-litre V12'],p0:[-1,1.6,-2.4],p1:[-.6,1.4,-2],t0:[0,.7,-1.3],t1:[0,.7,-1.3],f0:26,f1:26,go:function(){
      mode='eng';filmLater(function(){if(eng.state==='run')eng.rev=true;},300);}},
    {d:2.4,cap:['11','750 PS at 8,400 rpm'],p0:[-2.2,2.2,-4.6],p1:[-1.2,2,-3.4],t0:[0,.7,-1.3],t1:[0,.7,-1.3],f0:32,f1:28},
    {d:2.43,cap:['12','Y-shaped tail lights'],p0:[-1.4,.8,-3.6],p1:[-.9,.7,-3],t0:[-.4,.6,-2.1],t1:[-.4,.6,-2.1],f0:26,f1:26,go:function(){eng.rev=false;filmLids(['cover'],0);mode='ext';}},
    {d:2.4,cap:['13','Rear for downforce'],p0:[1.6,1.2,-3.4],p1:[1.2,1.1,-3],t0:[0,.85,-2],t1:[0,.85,-2],f0:26,f1:26},
    {d:1.2,cap:['14','Carbon throughout'],p0:[1,1.7,-.9],p1:[.8,1.6,-.6],t0:[.15,.45,-.1],t1:[.15,.45,-.1],f0:40,f1:40,go:function(){filmLids(['doorL','doorR'],1);}},
    {d:1.24,cap:['15','Spare and functional'],p0:[.6,1.4,.9],p1:[.4,1.3,.7],t0:[0,.6,.4],t1:[0,.6,.4],f0:36,f1:36},
    {d:2.46,cap:['16','Built like a prototype'],p0:[2.4,.5,.9],p1:[2,.45,.5],t0:[.9,.3,-.1],t1:[.9,.3,-.1],f0:26,f1:26},
    {d:1.2,cap:['17','355 km/h'],p0:[4.4,.7,.4],p1:[4,.7,.4],t0:[0,.5,.4],t1:[0,.5,.4],f0:30,f1:30,go:function(){filmLids(['doorL','doorR'],0);}},
    {d:4.57,cap:['18','Only nine were built'],p0:[-5.2,1.2,-6],p1:[-4.2,1.3,-5.2],t0:[0,.5,0],t1:[0,.5,0],f0:34,f1:34}
  ];
  var FILM_LEN=SHOTS.reduce(function(s,x){return s+x.d;},0);
  var elFilm=document.getElementById('film'),elDip=document.getElementById('filmDip'),elCap=document.getElementById('filmCap'),elPlay=document.getElementById('playFilm'),elStartBtn=document.getElementById('start'),elTrack=document.getElementById('filmAudio');
  function trackStart(){if(!elTrack||!soundOn)return;try{elTrack.currentTime=0;elTrack.volume=.85;var pr=elTrack.play();if(pr&&pr.catch)pr.catch(function(){});}catch(e){}}
  function trackStop(){if(elTrack){try{elTrack.pause();}catch(e){}}}
  function filmLids(ids,v){ids.forEach(function(id){if(lids[id])lids[id].open=v;});syncLids();}
  function filmLater(fn,ms){film.tm.push(setTimeout(fn,ms));}
  function filmCam(now){
    var t=Math.max(0,(now-film.t0)/1000),acc=0,i=0;
    while(i<SHOTS.length-1&&t>=acc+SHOTS[i].d){acc+=SHOTS[i].d;i++;}
    var s=SHOTS[i],u=Math.min(1,(t-acc)/s.d),e=u<.5?2*u*u:1-Math.pow(-2*u+2,2)/2;
    if(i!==film.i){
      film.i=i;elCap.querySelector('b').textContent=s.cap[0];elCap.querySelector('span').textContent=s.cap[1];
      elCap.classList.remove('in');void elCap.offsetWidth;elCap.classList.add('in');
      if(s.go)s.go();
    }
    e=e*.7+u*.3;
    a.set(s.p0[0],s.p0[1],s.p0[2]);b.set(s.p1[0],s.p1[1],s.p1[2]);tp.lerpVectors(a,b,e);
    a.set(s.t0[0],s.t0[1],s.t0[2]);b.set(s.t1[0],s.t1[1],s.t1[2]);tt.lerpVectors(a,b,e);
    if(!reduce){tp.x+=Math.sin(now*.0007)*.015;tp.y+=Math.sin(now*.0009)*.01;}   /* a touch of handheld drift */
    camera.position.copy(tp);camera.lookAt(tt);camera.fov=s.f0+(s.f1-s.f0)*e;camera.updateProjectionMatrix();
    var edge=Math.min(t-acc,acc+s.d-t);
    elDip.style.opacity=(i===SHOTS.length-1&&u>=1)?0:(film.t0>now?1:(edge<.2?(1-edge/.2):0)).toFixed(2);   /* quick dip to black between shots */
    if(t>=FILM_LEN-2&&!film.ended){film.ended=true;elFilm.classList.add('ended');var rp=document.getElementById('filmReplay');if(rp)rp.focus();}
  }
  function startFilm(){
    if(film.on||!ready)return;
    film.on=true;film.ended=false;film.i=-1;
    film.prev={night:night,mode:mode,xray:xray,ex:exploded,engine:eng.state!=='off'};
    mode='ext';xray=0;exploded=0;showPart(null);syncInspect();setNight(true);
    Object.keys(lids).forEach(function(id){lids[id].open=0;});syncLids();
    root.classList.add('filming');elFilm.hidden=false;elFilm.classList.remove('ended');
    requestAnimationFrame(function(){elFilm.classList.add('on');});
    window.dispatchEvent(new Event('resize'));
    if(eng.state==='off'&&elStartBtn&&!elStartBtn.disabled)elStartBtn.click();   /* the V12 needs to be running for shot 6 */
    film.t0=performance.now()+400;trackStart();
    document.body.style.overflow='hidden';
    document.getElementById('filmSkip').focus();
  }
  function closeFilm(){
    if(!film.on)return;
    film.on=false;film.tm.forEach(clearTimeout);film.tm=[];eng.rev=false;trackStop();
    root.classList.remove('filming');elFilm.classList.remove('on','ended');elFilm.hidden=true;
    var p=film.prev||{};mode=p.mode||'ext';xray=p.xray||0;exploded=p.ex||0;setNight(!!p.night);
    Object.keys(lids).forEach(function(id){lids[id].open=0;});syncLids();syncInspect();
    if(!p.engine&&eng.state==='run'&&elStartBtn)elStartBtn.click();
    document.body.style.overflow='';window.dispatchEvent(new Event('resize'));
    if(elPlay)elPlay.focus();
  }
  function replayFilm(){
    film.tm.forEach(clearTimeout);film.tm=[];eng.rev=false;film.i=-1;film.ended=false;elFilm.classList.remove('ended');trackStart();
    mode='ext';Object.keys(lids).forEach(function(id){lids[id].open=0;});syncLids();film.t0=performance.now()+400;
  }
  if(elPlay)elPlay.addEventListener('click',startFilm);
  var elPlay2=document.getElementById('playFilm2');if(elPlay2)elPlay2.addEventListener('click',startFilm);
  document.getElementById('filmSkip').addEventListener('click',closeFilm);
  document.getElementById('filmClose').addEventListener('click',closeFilm);
  document.getElementById('filmReplay').addEventListener('click',replayFilm);
  window.addEventListener('keydown',function(e){if(e.key==='Escape'&&film.on)closeFilm();});

  /* ---- pins on the car: each one flies to that part's camera stop ---- */
  var hv=new V(),hn=new V();
  var hots=[].slice.call(document.querySelectorAll('.hot')).map(function(el){
    var p=el.getAttribute('data-p').split(',').map(Number),nn=el.getAttribute('data-n').split(',').map(Number);
    el.addEventListener('click',function(){
      if(el.hasAttribute('data-open')){var L=lids[el.getAttribute('data-open')];if(L){L.open=L.open?0:1;syncLids();}return;}
      if(el.hasAttribute('data-stop')){if(window.venenoGo)window.venenoGo(+el.getAttribute('data-stop'));return;}
      var rv=el.getAttribute('data-reveal');if(rv&&lids[rv]&&!lids[rv].open){lids[rv].open=1;syncLids();}
      var on=!el.classList.contains('open');   /* card pins open a short info card */
      [].forEach.call(document.querySelectorAll('.hot.open'),function(x){x.classList.remove('open');x.setAttribute('aria-expanded','false');});
      if(on){el.classList.add('open');el.setAttribute('aria-expanded','true');}
    });
    return{el:el,p:new V(p[0],p[1],p[2]),n:new V(nn[0],nn[1],nn[2]).normalize(),stop:el.hasAttribute('data-stop')?+el.getAttribute('data-stop'):-9,eng:el.classList.contains('eng'),open:el.getAttribute('data-open'),o:-1,x:0,y:0};
  });
  function placeHots(p){
    var w=canvas.clientWidth,h=canvas.clientHeight,show=ready&&introE>.95;
    hots.forEach(function(pt){
      var o=0;
      if(show&&(!pt.eng||mode==='eng')){
        hv.copy(pt.p).project(camera);
        hn.copy(camera.position).sub(pt.p).normalize();
        var facing=hn.dot(pt.n);   /* above 0 when the pin faces the camera, so pins on the far side stay hidden */
        if(pt.open&&!lids[pt.open]){}else if(hv.z<1&&Math.abs(hv.x)<.94&&Math.abs(hv.y)<.9&&facing>.12&&Math.abs(p-pt.stop/3)>.07)o=Math.min(1,(facing-.12)*4);
        pt.x=(hv.x*.5+.5)*w;pt.y=(-hv.y*.5+.5)*h;
      }
      if(pt.o===0&&o===0)return;
      pt.o=o;
      if(o<.5&&pt.el.classList.contains('open')){pt.el.classList.remove('open');pt.el.setAttribute('aria-expanded','false');}
      pt.el.style.opacity=o.toFixed(2);pt.el.style.pointerEvents=o>.5?'auto':'none';pt.el.tabIndex=o>.5?0:-1;
      pt.el.classList.toggle('flip',pt.x>w*.58);
      pt.el.style.transform='translate3d('+pt.x.toFixed(1)+'px,'+pt.y.toFixed(1)+'px,0)';
    });
  }

  /* ---- drag (or arrow keys) to look around the car once the scroll reaches the end ---- */
  canvas.addEventListener('pointerdown',function(e){if(cur<.9&&viewE<.5)return;dragging=true;lastX=e.clientX;try{canvas.setPointerCapture(e.pointerId);}catch(x){}});
  canvas.addEventListener('pointermove',function(e){if(!dragging)return;orbit=Math.max(-1.6,Math.min(1.6,orbit+(e.clientX-lastX)*.006));lastX=e.clientX;});
  ['pointerup','pointercancel'].forEach(function(n){canvas.addEventListener(n,function(){dragging=false;});});
  window.addEventListener('keydown',function(e){
    if(e.key==='Escape')[].forEach.call(document.querySelectorAll('.hot.open'),function(x){x.classList.remove('open');x.setAttribute('aria-expanded','false');});
    if(cur<.9&&viewE<.5)return;
    if(e.key==='ArrowLeft')orbit=Math.max(-1.6,orbit-.15);else if(e.key==='ArrowRight')orbit=Math.min(1.6,orbit+.15);
  });

  /* ---- camera path: wide front -> headlamp -> flank -> rear quarter ---- */
  var S=[{p:[0,1,4],t:[0,.4,1.2],f:32},{p:[1.5,.9,4],t:[.72,.44,1.75],f:26},{p:[5.3,.85,.4],t:[0,.45,0],f:30},{p:[-2.8,1.2,-4.6],t:[0,.5,-1.4],f:30}],k=1;
  function ease(x){return x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2}
  var tp=new V(),tt=new V(),a=new V(),b=new V();
  function place(p,now){
    if(film.on){filmCam(now);return;}
    var s=Math.min(2.999,p*3),i=Math.floor(s),e=ease(s-i),A=S[i],B=S[i+1];
    a.set(A.p[0],A.p[1],A.p[2]);b.set(B.p[0],B.p[1],B.p[2]);tp.lerpVectors(a,b,e);
    a.set(A.t[0],A.t[1],A.t[2]);b.set(B.t[0],B.t[1],B.t[2]);tt.lerpVectors(a,b,e);
    tp.sub(tt).multiplyScalar(k).add(tt);
    var m=(i===0?1-e:0)*(reduce?0:1);
    tp.x+=mx*.7*m+shkx;tp.y+=-my*.3*m+shky;
    var w=Math.max(0,1-p*8);   /* gentle idle sway while the car is still in the opening view */
    if(!reduce){tp.x+=Math.sin(now*.00042)*.05*w;tp.y+=Math.sin(now*.0006)*.02*w;}
    tp.sub(tt).multiplyScalar(1+(1-introE)*.45).add(tt);   /* arrival: start far back and glide in */
    var fv=A.f+(B.f-A.f)*e;
    if(viewE>.002){   /* interior / engine / exploded views take over the camera */
      var VW=viewDef(),e2=ease(Math.min(1,viewE));
      a.set(VW.p[0],VW.p[1],VW.p[2]);b.set(VW.t[0],VW.t[1],VW.t[2]);a.sub(b).multiplyScalar(k).add(b);
      tp.lerp(a,e2);tt.lerp(b,e2);fv+=(VW.f-fv)*e2;
    }
    var yaw=orbitCur-(1-introE)*.55;   /* ...while swinging round from the side */
    if(yaw){   /* swing around the car, keeping it centred */
      var c=Math.cos(yaw),sn=Math.sin(yaw),x=tp.x,z=tp.z;
      tp.x=x*c+z*sn;tp.z=-x*sn+z*c;
      if(orbitCur){var o=Math.min(1,Math.abs(orbitCur)*1.2);tt.x*=1-o;tt.z*=1-o;}
    }
    camera.position.copy(tp);camera.lookAt(tt);
    camera.fov=fv;camera.updateProjectionMatrix();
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
    if(cur<.9&&viewE<.5)orbit=0;
    if(cur<.85&&!film.on&&eng.state!=='off')stopEngine();   /* scrolled away: switch the engine off */
    if(introT0&&introE<1){var q=Math.min(1,(now-introT0)/2600);introE=1-Math.pow(1-q,3);}
    if(!reduce)canvas.style.opacity=introE<1?introE:'';
    if(lampMats.length&&introT0){var ms=now-introT0,lf=ms<700?0:ms<1100?(Math.floor(ms/65)%2?1:.12):ms<1300?.25:1;lampMats.forEach(function(m){m.emissiveIntensity=Math.min(1.15+.5*nightCur,(.45*lf+lampBoost*(.5+.35*rn))*(1+.5*nightCur));});}
    bodyMat.color.lerp(paintTarget,reduce?1:.1);paintMats.forEach(function(m){if(m!==bodyMat)m.color.copy(bodyMat.color);});
    if(REALISTIC){flash*=.94;bodyMat.envMapIntensity=REFLECT*(1+(reduce?0:.1*Math.sin(now*.0009)+flash*.9+rn*.06))*(1-.55*nightCur);}
    nightCur+=(night-nightCur)*(reduce?1:.05);
    renderer.toneMappingExposure=EXPOSURE*(1-.4*nightCur);
    if(hemi)hemi.intensity=.55*(1-.85*nightCur);if(keyL)keyL.intensity=.25*(1-.85*nightCur);
    envMats.forEach(function(m){m.envMapIntensity=.6*(1-.6*nightCur);});
    wheelMats.forEach(function(m){m.color.lerp(wheelTarget,reduce?1:.1);});
    Object.keys(lids).forEach(function(id){   /* swing the doors, hood and engine cover */
      var L=lids[id];L.cur+=(L.open-L.cur)*(reduce?1:.06);
      if(Math.abs(L.cur-L.shown)>.0004){
        var e3=ease(Math.min(1,Math.max(0,L.cur)));
        qa.setFromAxisAngle(AXX,LIDS[id].ax*e3);qb.setFromAxisAngle(AXZ,LIDS[id].tz*e3);
        L.pivot.quaternion.copy(qb).multiply(qa);L.shown=L.cur;
      }
    });
    xrayCur+=(xray-xrayCur)*(reduce?1:.08);exCur+=(exploded-exCur)*(reduce?1:.07);
    viewE+=(((mode!=='ext'||exploded)?1:0)-viewE)*(reduce?1:.07);
    if(Math.abs(xrayCur-xrayShown)>.002){   /* x-ray: the shell fades so the inside shows */
      var xon=xrayCur>.01;
      ghostMats.forEach(function(m){var want=xon||m.userData.t0;if(m.transparent!==want){m.transparent=want;m.needsUpdate=true;}m.depthWrite=xon?false:m.userData.d0;m.opacity=m.userData.o0*(1-.9*xrayCur);});
      xrayShown=xrayCur;
    }
    if(exItems.length&&(exCur>.0005||exShown>0)){   /* exploded view: lift each layer away */
      var ex=exCur<.0005?0:exCur,tw=new V();
      exItems.forEach(function(it){it.o.position.copy(it.o.parent.worldToLocal(tw.copy(it.w0).addScaledVector(it.d,ex)));});
      exShown=ex;
    }
    if(engLight)engLight.intensity+=((mode==='eng'?2.5:0)-engLight.intensity)*(reduce?1:.08);
    if(mirrorObj)mirrorObj.visible=xrayCur<.03&&exCur<.03;
    if(engHot.length){   /* the V12 glows as the revs climb while you inspect it */
      var hot=mode==='eng'?.1+(eng.rpm>0?Math.min(1,eng.rpm/REDLINE)*.6:0):0;
      if(hot>.001||engHotOn){engHot.forEach(function(m){if(selMats.indexOf(m)>=0)return;if(hot>.001){m.emissive.setRGB(1,.35,.08);m.emissiveIntensity=hot;}else{m.emissive.copy(m.userData.e0);m.emissiveIntensity=m.userData.ei0;}});engHotOn=hot>.001;}
    }
    if(selMats.length){var pu=reduce?.4:.32+.18*Math.sin(now*.006);selMats.forEach(function(m){m.emissiveIntensity=pu;});}
    orbitCur+=(orbit-orbitCur)*(reduce?1:.1);
    ui(cur);
    if(!film.on&&window.scrollY>track.offsetTop+track.offsetHeight)return;   /* hero is off screen: don't draw */
    place(cur,now);renderer.render(scene,camera);placeHots(cur);
  })();
})();
