/* Club Office V3 - Phase 2 campus (PixiJS 7, vendored). Exact 2:1 iso: screen x=(X-Y)*16, y=(X+Y)*8-Z. */
var DOG_NAME="Bravo";
function V3main(){"use strict";
var $=function(i){return document.getElementById(i);};
var Q=new URLSearchParams(location.search);
var CANVAS=!!(window.V3R&&V3R.mode==="canvas");
/* reduced motion: prefers-reduced-motion, ?rm=1 or the Motion toggle (js/power.js); kept in a variable so the toggle applies live */
var RM=window.COPower?COPower.rm():((window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches)||Q.get("rm")==="1");
function showErr(t){var e=$("err");e.textContent=t;e.hidden=false;}
if(!window.PIXI){showErr("Game renderer did not load. The Ops view still works.");return;}
PIXI.BaseTexture.defaultOptions.scaleMode=PIXI.SCALE_MODES.NEAREST;PIXI.settings.ROUND_PIXELS=true;
var app;try{app=new PIXI.Application({resizeTo:window,backgroundAlpha:0,antialias:false,resolution:1,forceCanvas:CANVAS});}catch(e){if(!CANVAS&&window.V3fallback){V3fallback("WebGL could not start");}else if(window.V3static){V3static("The graphics renderer could not start");}else showErr("Graphics are not available here. The Ops view still works.");return;}
CANVAS=app.renderer.type!==PIXI.RENDERER_TYPE.WEBGL;if(CANVAS&&PIXI.detectCompressedTextures&&PIXI.extensions){try{PIXI.extensions.remove(PIXI.detectCompressedTextures);}catch(e){}} /* PIXI 7 bug: compressed-texture detection needs a WebGL context */if(window.V3R){V3R.mode=CANVAS?"canvas":"webgl";if(CANVAS&&window.V3badge)V3badge();}
$("stage").appendChild(app.view);
if(window.V3hideStill)window.V3hideStill();
if(!CANVAS)app.view.addEventListener("webglcontextlost",function(ev){ev.preventDefault();setTimeout(function(){if(app.renderer.context&&app.renderer.context.isLost){var u=new URL(location.href);u.searchParams.set("renderer","canvas");location.replace(u.toString());}},2500);},false);
var A="assets/out/",W,MW,MH,TX={},ATL={};
function wp(X,Y,Z){return{x:(X-Y)*16,y:(X+Y)*8-(Z||0)};}
function sub(tex,f){return new PIXI.Texture(tex.baseTexture,new PIXI.Rectangle(f[0],f[1],f[2],f[3]));}
function hash(a,b){return Math.abs((a*73856093)^(b*19349663));}
/* ---------------- layers ---------------- */
var camRoot=new PIXI.Container(),world=new PIXI.Container(),backdrop=new PIXI.Container(),water=new PIXI.Container(),terrain=new PIXI.Container(),objs=new PIXI.Container(),fx=new PIXI.Container(),lights=new PIXI.Container();
objs.sortableChildren=true;app.stage.addChild(camRoot);camRoot.addChild(world);[backdrop,water,terrain,objs,fx].forEach(function(c){world.addChild(c);});camRoot.addChild(lights);lights.blendMode=PIXI.BLEND_MODES.ADD;
var CMF=PIXI.ColorMatrixFilter||(PIXI.filters&&PIXI.filters.ColorMatrixFilter);var cm=(CMF&&!CANVAS)?new CMF():null;if(cm)world.filters=[cm];
/* Canvas 2D has no filters: approximate the time-of-day colour matrix with a tint layer drawn source-atop (only over world pixels, never the CSS sky) */
var tintG=null,tintKey="";if(CANVAS){tintG=new PIXI.Graphics();tintG.blendMode=PIXI.BLEND_MODES.SRC_ATOP;camRoot.addChildAt(tintG,1);}
function canvasTint(r,g,b){var m=(r+g+b)/3,a=Math.max(0,Math.min(.62,(1-m)*2.1));function ch(x){return a<.01?0:Math.max(0,Math.min(255,Math.round(255*(.38*(x-(1-a))/a))));}
 var col=(ch(r)<<16)|(ch(g)<<8)|ch(b),k=col+"|"+a.toFixed(3);if(k===tintKey)return;tintKey=k;tintG.clear();if(a<.01)return;tintG.beginFill(col,a);tintG.drawRect(-6000,-6000,12000,12000);tintG.endFill();}
/* ---------------- load ---------------- */
var CORE=["tiles","tiles2","atlas-props","mountains-R0","mountains-R1","mountains-L0","mountains-L1","shadow"];
var WINDOW_DOG=[6,16];
/* Phase A: the "playing with Bravo" spot. It used to be [43,43], directly behind the bot at bravo-play2 (43.6,44.2), so the bot hid him (audit shot 09).
   [45,43] is beside the play spots, in front of bravo-play1 and level with bravo-play2. */
var BRAVO_EVENT_TILE=[45,43];
var SHEETS=["pierce-nopigeon","emi","lumi","axel","copi","plata","pierce","hermes","quest","claw","clubby","bravo","surge"];
var t0=performance.now();
/* Tiled map support (v4-oss): ?map=tmj loads the Tiled export and converts it in the browser.
   Default stays world.json (built from world.tmj by tools/tmj2world.py), so there is no runtime cost. */
function tmjToWorld(t){var MW=t.width,MH=t.height,P={},L={};t.properties.forEach(function(p){P[p.name]=p.value;});t.layers.forEach(function(l){L[l.name]=l;});
 var CH=P.wsc_chars,g=L.ground.data,h=L.height.data,b=L.block.data,w=JSON.parse(P.wsc_extra),x,y,s,r;w.MW=MW;w.MH=MH;w.G=[];w.HGT=[];w.block=[];
 for(x=0;x<MW;x++){s="";r=[];for(y=0;y<MH;y++){s+=CH[g[y*MW+x]-1];r.push(h[y*MW+x]?1:0);if(b[y*MW+x])w.block.push([x,y]);}w.G.push(s);w.HGT.push(r);}
 ["props","furn","spots"].forEach(function(n){w[n]=L[n].objects.map(function(o){var d=JSON.parse(o.properties.filter(function(p){return p.name==="json";})[0].value);
  if(Math.abs(d.X-o.x/16)>1e-6)d.X=Math.round(o.x/16*1e4)/1e4;if(Math.abs(d.Y-o.y/16)>1e-6)d.Y=Math.round(o.y/16*1e4)/1e4;return d;});});return w;}
var MAPSRC=/[?&]map=tmj/.test(location.search)?"tmj":"json";
fetch(A+(MAPSRC==="tmj"?"world.tmj":"world.json")).then(function(r){return r.json();}).then(function(w){if(MAPSRC==="tmj")w=tmjToWorld(w);if(/[?&](map=|wtest)/.test(location.search))window.V3._w0=JSON.stringify(w);W=w;window.V3.mapSrc=MAPSRC;MW=w.MW;MH=w.MH;ATL=w.atlas;
 var list=CORE.map(function(n){return A+n+".png";});w.buildings.forEach(function(b){["base","front","roof"].forEach(function(k){list.push(A+"bld/"+b.id+"-"+k+".png");});});
 return Promise.all([PIXI.Assets.load(list),fetch(A+"tiles.json").then(function(r){return r.json();}),fetch(A+"tiles2.json").then(function(r){return r.json();})]);
}).then(function(res){build(res[1],res[2]);window.V3.loadCoreMs=Math.round(performance.now()-t0);
 /* lazy: characters after the world is on screen */
 return PIXI.Assets.load(SHEETS.map(function(n){return A+n+"-sheet.png";}));
}).then(function(){makeActors();window.V3.ready=true;window.V3.loadAllMs=Math.round(performance.now()-t0);}).catch(function(e){showErr("Could not load game art: "+e.message+". The Ops view still works.");console.error(e);});
function T(n){return PIXI.Texture.from(A+n+".png");}
function AT(n){var f=ATL[n];if(!f)return PIXI.Texture.EMPTY;return sub(PIXI.Texture.from(A+"atlas-props.png"),f);}
/* ---------------- nav grid ---------------- */
var BLD=[],BAT=null,ROOM=null,BLOCK={};
function lvl(x,y){if(x<0||y<0||x>=MW||y>=MH)return 0;var t=W.G[x][y];if(t==="S")return .5;return W.HGT[x][y];}
function tileAt(x,y){return(x<0||y<0||x>=MW||y>=MH)?"#":W.G[x][y];}
function walkT(x,y,dog){var t=tileAt(x,y);if(t==="#"||t==="w")return false;if(BLOCK[x*64+y])return false;if(t==="x"&&dog)return false;return true;}
function isDoor(b,ax,line,t){for(var i=0;i<b.doors.length;i++){var d=b.doors[i];if(d[0]===ax&&d[1]===line&&d[2]===t)return true;}return false;}
function isIDoor(b,ax,line,t){for(var i=0;i<b.idoors.length;i++){var d=b.idoors[i];if(d[0]===ax&&d[1]===line&&d[2]===t)return true;}return false;}
function edgeOK(ax,ay,bx,by){/* orthogonal neighbours */
 var A1=BAT[ax*64+ay],B1=BAT[bx*64+by];
 if(A1!==B1){var b=A1||B1;if(ax!==bx){var line=Math.max(ax,bx);return isDoor(b,"x",line,ay);}else{var l2=Math.max(ay,by);return isDoor(b,"y",l2,ax);}}
 if(A1){var ra=ROOM[ax*64+ay],rb=ROOM[bx*64+by];if(ra!==rb){if(ax!==bx)return isIDoor(A1,"x",Math.max(ax,bx),ay);return isIDoor(A1,"y",Math.max(ay,by),ax);}}
 var la=lvl(ax,ay),lb=lvl(bx,by);return Math.abs(la-lb)<=.5;}
function canStep(ax,ay,bx,by,dog){if(!walkT(bx,by,dog))return false;var dx=bx-ax,dy=by-ay;
 if(dx&&dy){if(!walkT(ax+dx,ay,dog)||!walkT(ax,ay+dy,dog))return false;if(!edgeOK(ax,ay,ax+dx,ay)||!edgeOK(ax+dx,ay,bx,by)||!edgeOK(ax,ay,ax,ay+dy)||!edgeOK(ax,ay+dy,bx,by))return false;return true;}
 return edgeOK(ax,ay,bx,by);}
function Heap(){this.a=[];}Heap.prototype.push=function(n,f){var a=this.a;a.push([f,n]);var i=a.length-1;while(i>0){var p=(i-1)>>1;if(a[p][0]<=a[i][0])break;var t=a[p];a[p]=a[i];a[i]=t;i=p;}};
Heap.prototype.pop=function(){var a=this.a,top=a[0],last=a.pop();if(a.length){a[0]=last;var i=0;for(;;){var l=2*i+1,r=l+1,m=i;if(l<a.length&&a[l][0]<a[m][0])m=l;if(r<a.length&&a[r][0]<a[m][0])m=r;if(m===i)break;var t=a[m];a[m]=a[i];a[i]=t;i=m;}}return top[1];};
function astarRef(s,t,dog){var K=function(x,y){return x*64+y;};if(s[0]===t[0]&&s[1]===t[1])return[s];var g={},came={},closed={},h=new Heap(),sk=K(s[0],s[1]);g[sk]=0;h.push(sk,0);var n=0;
 while(h.a.length&&n++<20000){var ck=h.pop();if(closed[ck])continue;closed[ck]=1;var cx=(ck/64)|0,cy=ck%64;if(cx===t[0]&&cy===t[1]){var p=[[cx,cy]];while(came[ck]!=null){ck=came[ck];p.unshift([(ck/64)|0,ck%64]);}return p;}
  for(var dx=-1;dx<=1;dx++)for(var dy=-1;dy<=1;dy++){if(!dx&&!dy)continue;var nx=cx+dx,ny=cy+dy,nk=K(nx,ny);if(closed[nk])continue;if(!canStep(cx,cy,nx,ny,dog))continue;var g2=g[ck]+(dx&&dy?1.414:1);if(g[nk]==null||g2<g[nk]){g[nk]=g2;came[nk]=ck;var hx=Math.abs(nx-t[0]),hy=Math.abs(ny-t[1]);h.push(nk,g2+Math.max(hx,hy)+.414*Math.min(hx,hy));}}}
 return null;}
/* v4-oss: typed-array A*. Same search order, costs, heuristic and tie-breaking as astarRef (paths are identical),
   but walkability/door checks are precomputed once into an 8-bit step mask per tile (the grid is static after build). */
var NB=[[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]],SMASK=[null,null],AG=new Float64Array(4096),AC=new Int32Array(4096),AS=new Uint32Array(4096),AGEN=0;
function stepMask(dog){var m=SMASK[dog?1:0];if(m)return m;m=new Uint8Array(4096);for(var x=0;x<MW;x++)for(var y=0;y<MH;y++){var v=0;for(var k=0;k<8;k++)if(canStep(x,y,x+NB[k][0],y+NB[k][1],dog))v|=1<<k;m[x*64+y]=v;}SMASK[dog?1:0]=m;return m;}
function astar(s,t,dog){if(s[0]===t[0]&&s[1]===t[1])return[s];var M=stepMask(dog),G=AG,C=AC,S=AS,gen=(AGEN+=2),tx=t[0],ty=t[1];
 if(gen>4e9){AS.fill(0);AGEN=gen=2;}
 /* S[k]===gen: open (g valid), S[k]===gen+1: closed */
 var h=new Heap(),sk=s[0]*64+s[1];if(s[0]<0||s[1]<0||s[0]>=64||s[1]>=64)return astarRef(s,t,dog);G[sk]=0;C[sk]=-1;S[sk]=gen;h.push(sk,0);var n=0;
 while(h.a.length&&n++<20000){var ck=h.pop();if(S[ck]===gen+1)continue;S[ck]=gen+1;var cx=(ck/64)|0,cy=ck%64;
  if(cx===tx&&cy===ty){var p=[[cx,cy]];while(C[ck]>=0){ck=C[ck];p.unshift([(ck/64)|0,ck%64]);}return p;}
  var mk=M[ck],gc=G[ck];for(var k=0;k<8;k++){if(!(mk&(1<<k)))continue;var dx=NB[k][0],dy=NB[k][1],nx=cx+dx,ny=cy+dy,nk=nx*64+ny;if(S[nk]===gen+1)continue;
   var g2=gc+(dx&&dy?1.414:1);if(S[nk]!==gen||g2<G[nk]){G[nk]=g2;C[nk]=ck;S[nk]=gen;var hx=Math.abs(nx-tx),hy=Math.abs(ny-ty);h.push(nk,g2+Math.max(hx,hy)+.414*Math.min(hx,hy));}}}
 return null;}
/* ---------------- build ---------------- */
var waterTiles=[],WT=[],lightSpots=[],culls=[],buildings={},furnSprites=[],props=[];
function build(TJ,TJ2){
 BAT=new Array(64*64);ROOM=new Array(64*64);
 W.buildings.forEach(function(b){BLD.push(b);buildings[b.id]=b;for(var x=b.x0;x<b.x1;x++)for(var y=b.y0;y<b.y1;y++){BAT[x*64+y]=b;b.rooms.forEach(function(r){if(x>=r.x0&&x<r.x1&&y>=r.y0&&y<r.y1)ROOM[x*64+y]=r.id;});}});
 W.block.forEach(function(p){BLOCK[p[0]*64+p[1]]=1;});
 var TT=PIXI.Texture.from(A+"tiles.png"),T2=PIXI.Texture.from(A+"tiles2.png");var tf=function(n){return sub(TT,TJ[n]);};
 var grass=[tf("grass0"),tf("grass1"),tf("grass2"),tf("grass3")],path=[tf("path0"),tf("path1")];for(var i=0;i<4;i++)WT.push(tf("water"+i));
 var cL=tf("cliffL"),cR=tf("cliffR"),sL=sub(T2,TJ2.stoneL),sR=sub(T2,TJ2.stoneR);
 for(var s=0;s<MW+MH;s++)for(var x=0;x<MW;x++){var y=s-x;if(y<0||y>=MH)continue;var t=W.G[x][y],L=W.HGT[x][y]*16;if(t==="S")L=0;var p=wp(x,y,L);
  if(t==="w"||t==="b"||t==="d"){var sp=new PIXI.Sprite(WT[(x+y)%4]);sp.ph=(x+y)%4;sp.position.set(p.x-16,p.y);water.addChild(sp);waterTiles.push(sp);}
  else{var tex=(t==="p"||t==="S")?path[hash(x,y)%2]:grass[hash(x,y)%4];var g=new PIXI.Sprite(tex);g.position.set(p.x-16,p.y);terrain.addChild(g);}
  if(L>0){/* terrace retaining wall faces where the neighbour is lower */
   if(y+1<MH&&W.HGT[x][y+1]===0&&W.G[x][y+1]!=="S"){var a=new PIXI.Sprite(sL);a.position.set(p.x-16,p.y+8);terrain.addChild(a);}
   if(x+1<MW&&W.HGT[x+1][y]===0&&W.G[x+1][y]!=="S"){var b2=new PIXI.Sprite(sR);b2.position.set(p.x,p.y+8);terrain.addChild(b2);}}
  if(x===MW-1){var off=0;if(L>0){var sr=new PIXI.Sprite(sR);sr.position.set(p.x,p.y+8);terrain.addChild(sr);off=16;}for(var k=0;k<2;k++){var r=new PIXI.Sprite(cR);r.position.set(p.x,p.y+8+off+k*12);terrain.addChild(r);}}
  if(y===MH-1){var off2=0;if(L>0){var sl=new PIXI.Sprite(sL);sl.position.set(p.x-16,p.y+8);terrain.addChild(sl);off2=16;}for(k=0;k<2;k++){var l=new PIXI.Sprite(cL);l.position.set(p.x-16,p.y+8+off2+k*12);terrain.addChild(l);}}
 }
 terrain.cacheAsBitmap=true;
 /* mountain backdrop along the two back edges */
 var T0=-6,MWp=MW*16;for(var j=0;j*320<MWp;j++){var w0=Math.min(320,MWp-j*320),tr=PIXI.Texture.from(A+"mountains-R"+(j%2)+".png"),r0=new PIXI.Sprite(new PIXI.Texture(tr.baseTexture,new PIXI.Rectangle(0,0,w0,tr.height)));r0.position.set(j*320,.5*j*320+T0-152);backdrop.addChild(r0);
  var tl=PIXI.Texture.from(A+"mountains-L"+((j+1)%2)+".png"),wl=Math.min(320,MH*16-j*320),l0=new PIXI.Sprite(new PIXI.Texture(tl.baseTexture,new PIXI.Rectangle(320-wl,0,wl,tl.height)));var x1=-j*320;l0.position.set(x1-wl,.5*j*320+T0-152);backdrop.addChild(l0);}

 /* buildings */
 W.buildings.forEach(function(b){var c=new PIXI.Container();c.sortableChildren=true;c.position.set(b.ox,b.oy);c.b=b;b.c=c;
  var base=new PIXI.Sprite(T("bld/"+b.id+"-base"));base.zIndex=-1e9;c.addChild(base);
  var fr=new PIXI.Sprite(T("bld/"+b.id+"-front"));fr.zIndex=1e9;c.addChild(fr);b.front=fr;
  var rf=new PIXI.Sprite(T("bld/"+b.id+"-roof"));rf.zIndex=1e9+1;c.addChild(rf);b.roof=rf;b.fade=1;b.target=1;
  var P0=wp(b.x0,b.y1,b.z),P1=wp(b.x1,b.y1,b.z),P2=wp(b.x1,b.y0,b.z),top=b.ridge;var P3=wp(b.x1,b.y0,top),P4=wp(b.x0,b.y0,top),P5=wp(b.x0,b.y1,top);
  c.hitArea=new PIXI.Polygon([P0,P1,P2,P3,P4,P5].map(function(p){return new PIXI.Point(p.x-b.ox,p.y-b.oy);}));c.eventMode="static";c.cursor="pointer";
  c.on("pointertap",function(ev){if(dragging)return;if(focused!==b.id)focusB(b.id);});
  b.zKey=(b.x0+b.x1+b.y0+b.y1)/2;c.zIndex=b.zKey*1000;objs.addChild(c);culls.push({o:c,x:b.ox,y:b.oy,w:b.w,h:b.h});
  (b.windows||[]).forEach(function(wi){var q=wp(wi[1],wi[2],wi[3]-20);var front=wi[0]==="y"?wi[2]>=b.y1:wi[1]>=b.x1;lightSpots.push(front?{x:q.x,y:q.y,r:.9,win:true,b:b}:{x:q.x,y:q.y,r:.9,inside:true,b:b});});});
 /* furniture (inside building containers, depth by X+Y) */
 W.furn.forEach(function(f){var b=buildings[f.b],sp=new PIXI.Sprite(AT(f.n));sp.anchor.set(.5,1);var p=wp(f.X,f.Y,b.floorZ);p.y+=(f.dy||0);sp.position.set(Math.round(p.x-b.ox),Math.round(p.y-b.oy));if(f.f)sp.scale.x=-1;sp.zIndex=(f.X+f.Y)*1000;b.c.addChild(sp);furnSprites.push({s:sp,f:f});
  if(f.obj){sp.eventMode="static";sp.cursor="pointer";sp.on("pointertap",function(){if(!dragging&&focused===f.b)objCard(f.obj,f.b);});}
  if(f.L)lightSpots.push({x:p.x+f.L[0],y:p.y+f.L[1],r:f.L[2],b:b,inside:true});});
 /* outdoor props */
 W.props.forEach(function(d){if(BRG[d.n]){makeBridge(d);return;}var sp=new PIXI.Sprite(AT(d.n));sp.anchor.set(.5,1);var L=lvAt(d.X,d.Y)*16;var p=wp(d.X,d.Y,L);sp.position.set(Math.round(p.x),Math.round(p.y+(d.dy||0)));if(d.f)sp.scale.x=-1;
  var z=d.z!=null?(d.z<0?-1e7+d.X+d.Y:zFor(d.X+d.z,d.Y+d.z)):zFor(d.X,d.Y);sp.zIndex=z;objs.addChild(sp);var pr={s:sp,d:d,by:sp.y};if(/^waterfall|fountain/.test(d.n)){pr.wf=waterFrames(d.n);pr.ph=0;if(/fountain/.test(d.n))FOUNT={x:sp.x,y:sp.y-sp.height*.86,w:sp.width};}props.push(pr);
  culls.push({o:sp,x:sp.x-sp.width/2,y:sp.y-sp.height,w:Math.abs(sp.width),h:sp.height});
  if(d.card){sp.eventMode="static";sp.cursor="pointer";sp.on("pointertap",function(){if(!dragging)areaCard(d.card,d);});}
  if(d.L){var gx=p.x+d.L[0],gy=p.y+d.L[1],beh=null;BLD.forEach(function(b){if(z<b.zKey*1000&&gx>b.ox&&gx<b.ox+b.w&&gy>b.oy&&gy<b.oy+b.h)beh=b;});lightSpots.push({x:gx,y:gy,r:d.L[2],behind:beh});}});
 W.stairs.forEach(function(s){var sp=new PIXI.Sprite(AT("steps-stone"));sp.anchor.set(.5,.8);var p=wp(s[0]+.5,s[1]+.5,8);sp.position.set(p.x,p.y);sp.scale.set(.6);sp.zIndex=zFor(s[0]+.2,s[1]+.2);objs.addChild(sp);});
 /* glow + petals */
 var cv=document.createElement("canvas");cv.width=cv.height=64;var g2=cv.getContext("2d"),gr=g2.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,"rgba(255,214,140,.9)");gr.addColorStop(.35,"rgba(255,170,80,.35)");gr.addColorStop(1,"rgba(255,150,60,0)");g2.fillStyle=gr;g2.fillRect(0,0,64,64);var GT=PIXI.Texture.from(cv);GLOWT=GT;
 lightSpots.forEach(function(L){var s=new PIXI.Sprite(GT);s.anchor.set(.5);s.scale.set(L.r*(L.win?.8:1.1));s.position.set(L.x,L.y);s.alpha=0;lights.addChild(s);L.s=s;});
 var pc=document.createElement("canvas");pc.width=3;pc.height=2;var pg=pc.getContext("2d");pg.fillStyle="#ffb7d0";pg.fillRect(0,0,3,2);pg.fillStyle="#ff8fb8";pg.fillRect(2,1,1,1);PT=PIXI.Texture.from(pc);
 var fc=document.createElement("canvas");fc.width=fc.height=8;var fg=fc.getContext("2d"),fr2=fg.createRadialGradient(4,4,0,4,4,4);fr2.addColorStop(0,"rgba(230,255,150,1)");fr2.addColorStop(1,"rgba(200,255,120,0)");fg.fillStyle=fr2;fg.fillRect(0,0,8,8);FT=PIXI.Texture.from(fc);
 var rc=document.createElement("canvas");rc.width=1;rc.height=10;var rg=rc.getContext("2d");rg.fillStyle="rgba(205,225,255,.9)";rg.fillRect(0,0,1,10);RT=PIXI.Texture.from(rc);
 var dc=document.createElement("canvas");dc.width=dc.height=2;var dg=dc.getContext("2d");dg.fillStyle="#e6f6ff";dg.fillRect(0,0,2,2);DT=PIXI.Texture.from(dc);
 layoutCam(true);app.ticker.add(tick);window.V3.world=true;}
/* Phase 3: animated water - 4 frames made by sliding highlight bands down the blue/white water pixels of the atlas art */
function waterFrames(n){var f=ATL[n],img=PIXI.Texture.from(A+"atlas-props.png").baseTexture.resource.source,w=f[2],h=f[3],cv=document.createElement("canvas");cv.width=w;cv.height=h;var g=cv.getContext("2d");g.drawImage(img,f[0],f[1],w,h,0,0,w,h);var src=g.getImageData(0,0,w,h),out=[];
 for(var k=0;k<4;k++){var id=g.createImageData(w,h),o=id.data,px=src.data;for(var y=0;y<h;y++)for(var x=0;x<w;x++){var i=(y*w+x)*4,r=px[i],gg=px[i+1],b=px[i+2];o[i]=r;o[i+1]=gg;o[i+2]=b;o[i+3]=px[i+3];if(!px[i+3])continue;
  var wat=(b>r+28&&b>=gg-12&&b>110)||(r>195&&gg>215&&b>228);if(!wat)continue;var band=((y-k*3+((x*7)%5))%10+10)%10;var dl=band<2?42:(band===5?-18:0);o[i]=Math.max(0,Math.min(255,r+dl));o[i+1]=Math.max(0,Math.min(255,gg+dl));o[i+2]=Math.max(0,Math.min(255,b+dl*.6));}
  var c2=document.createElement("canvas");c2.width=w;c2.height=h;c2.getContext("2d").putImageData(id,0,0);out.push(PIXI.Texture.from(c2));}return out;}
var BRG={"bridge-red":{zc:49,zm:10,arch:1},"bridge-stone":{zc:39,zm:8,arch:1},"bridge-wood":{zc:30,zm:3,arch:0}},BRIDGES=[];
/* Bridge = base sprite (behind walkers) + front-railing overlay (in front of walkers). Overlay is cut from the same pixels:
   everything below the deck centre line, plus non-deck pixels in a narrow band just above it (the front railing). */
function makeBridge(d){var cfg=BRG[d.n],f=ATL[d.n],img=PIXI.Texture.from(A+"atlas-props.png").baseTexture.resource.source;
 var w=f[2],h=f[3],cv=document.createElement("canvas");cv.width=w;cv.height=h;var g=cv.getContext("2d");if(d.f){g.translate(w,0);g.scale(-1,1);}g.drawImage(img,f[0],f[1],w,h,0,0,w,h);
 var id=g.getImageData(0,0,w,h),px=id.data,ov=g.createImageData(w,h),o=ov.data,line=function(c){return h-cfg.zc+.5*(c-w/2);};
 var deck={};for(var c=0;c<w;c++){var y0=Math.round(line(c));for(var yy=y0-1;yy<=y0+1;yy++){if(yy<0||yy>=h)continue;var i=(yy*w+c)*4;if(px[i+3])deck[(px[i]>>4)+","+(px[i+1]>>4)+","+(px[i+2]>>4)]=1;}}
 for(c=0;c<w;c++){var L=line(c);for(var y=0;y<h;y++){var k=(y*w+c)*4;if(!px[k+3])continue;var key=(px[k]>>4)+","+(px[k+1]>>4)+","+(px[k+2]>>4);
  if(y>L+1||(y>L-9&&!deck[key])){o[k]=px[k];o[k+1]=px[k+1];o[k+2]=px[k+2];o[k+3]=px[k+3];}}}
 var oc=document.createElement("canvas");oc.width=w;oc.height=h;oc.getContext("2d").putImageData(ov,0,0);
 var dy=cfg.zc-cfg.zm,p=wp(d.X,d.Y,0),half=w/32;
 var base=new PIXI.Sprite(sub(PIXI.Texture.from(A+"atlas-props.png"),f));base.anchor.set(.5,1);if(d.f)base.scale.x=-1;base.position.set(Math.round(p.x),Math.round(p.y+dy));base.zIndex=zFor(d.X-half-.5,d.Y-.5);objs.addChild(base);
 var front=new PIXI.Sprite(PIXI.Texture.from(oc));front.anchor.set(.5,1);front.position.set(base.x,base.y);front.zIndex=zFor(d.X+half+.5,d.Y+.5);objs.addChild(front);
 [base,front].forEach(function(s){culls.push({o:s,x:s.x-w/2,y:s.y-h,w:w,h:h});});BRIDGES.push({X:d.X,Y:d.Y,half:half,zm:cfg.zm,arch:cfg.arch,front:front});}
function deckZ(X,Y){for(var i=0;i<BRIDGES.length;i++){var b=BRIDGES[i];if(Math.abs(Y-b.Y)<.6&&Math.abs(X-b.X)<b.half){var t=(X-b.X)/b.half;return Math.round(b.arch?b.zm*(1-t*t):Math.min(b.zm,(1-Math.abs(t))*b.zm*4));}}return 0;}
var PT,FT,RT,DT,GLOWT,FOUNT=null,petals=[],flies=[],rain=[],drops=[],snow=[],streaks=[],birds=[],clouds=[],stakes=[],SNT=null,STT=null,BDT=null,nextBirds=0;
function lvAt(X,Y){var x=Math.floor(X),y=Math.floor(Y);var b=BAT&&BAT[x*64+y];if(b)return b.floorZ/16;return lvl(x,y);}
function zFor(X,Y){var z=X+Y;for(var i=0;i<BLD.length;i++){var b=BLD[i];var sx=(X-Y)*16;if(sx<(b.x0-b.y1)*16-24||sx>(b.x1-b.y0)*16+24)continue;if(X>=b.x0&&X<b.x1&&Y>=b.y0&&Y<b.y1)continue;var front=X>=b.x1||Y>=b.y1;
  if(front&&z<=b.zKey)z=b.zKey+.01+(X+Y)*1e-4;else if(!front&&z>=b.zKey)z=b.zKey-.01-(100-X-Y)*1e-4;}return z*1000;}
/* ---------------- characters (Phase 3) ---------------- */
var BOTS=[["emilia","Emi","emi"],["lumi","Lumi","lumi"],["dealer","Axel","axel"],["rental","Copi","copi"],["finance","Plata","plata"],["postman","Pierce","pierce"],["hermes","Juno","hermes"],["quest","Quest","quest"],["claw","Holt","claw"]];
/* robot sheet = 8x4 cells of 64px. 0-3 walk front, 4-7 walk back, 8 idle, 9 blink, 10 sit, 11 type, 12-13 personal act, 14 wave, 15 coffee/act,
   16 idle(B), 17 read, 18 sketch, 19 cook, 20 eat, 21 sip, 22 lift, 23 squat, 24 garden, 25 water, 26 game, 27 sleep, 28-29 talk, 30 celebrate, 31 pet */
var FRM={emi:{coffee:[12,13],act:[15,18]},lumi:{coffee:[12,13],act:[15]},clubby:{coffee:[12,21],act:[13,15]},def:{coffee:[15,21],act:[12,13]}};
var ANIM={read:[17],sketch:[18],cook:[19,16],eat:[20,20,16],lift:[22,8],squat:[23,8],garden:[24],water:[25],game:[26],sleep:[27],talk:[28,29],celebrate:[30],pet:[31],wave:[14],sit:[10]};
var PERS={emilia:{w:{sketch:5,"cafe-counter":2,koi1:2,fountain1:1,"tree-shade":1,game2:1},soc:{coffee:2,meal:2,gaming:1,bravo:2,walk:1},fav:"Creative; sketches under the central cherry tree"},
 lumi:{w:{"lumi-bench":4,"cafe-counter":4,terrace1:3,"cafe-seat1":2,fountain2:2,picnic1:2,kitchen:1},soc:{coffee:4,meal:3,gaming:1,bravo:2,walk:2},fav:"Social; coffee at the Cafe, and her own lantern-lit bench by the koi pond where she watches the posts go out"},
 dealer:{w:{garage:4,lift:6,yoga:3,picnic2:1,"office-coffee":1,"walk-park":1},soc:{coffee:1,meal:3,gaming:2,bravo:2,walk:3},fav:"Energetic; lives at the Gym and tinkers in his garage next to it (Prius on the lift)"},
 rental:{w:{carport:4,water1:5,water2:4,water3:3,koi2:1,kitchen:1},soc:{coffee:1,meal:2,gaming:1,bravo:3,walk:1},fav:"Gardener; tends the plots and checks on the Priuses in his carport. Wears a copilot headset"},
 finance:{w:{counting:5,"read-chair":6,"bench-park":3,"cafe-counter":1,hammock1:1},soc:{coffee:1,meal:2,gaming:.3,bravo:1,walk:.5},fav:"Studious; reads in the Library and tallies the day in the silver-roofed counting house"},
 postman:{w:{"post-office":4,patrol:6,fountain1:1,"office-coffee":1},soc:{coffee:1,meal:1,gaming:.5,bravo:2,walk:1},fav:"Security and mail; patrols the campus every night, sorts mail at the post-office corner, satchel over his shoulder"},
 hermes:{w:{deliver:6,"cafe-seat1":1,terrace2:1,game3:1},soc:{coffee:2,meal:1,gaming:1,bravo:1,walk:1},fav:"Messenger; always on the move"},
 quest:{w:{falls:4,dock1:4,dock2:1,hammock2:1,koi2:1,"walk-terrace":1},soc:{coffee:1,meal:1,gaming:1,bravo:1,walk:3},fav:"Explorer; waterfalls, docks and trails"},
 claw:{w:{"holt-seat":5,"holt-desk":3,"claw-bench":5,arcade:4,cook:2,tv:1},soc:{coffee:.5,meal:1,gaming:4,bravo:1,walk:.5},fav:"Editor; his library window seat, a red pencil and a \"not yet\" stamp. Also tinkers at the robot-arm bench"}};
var SP={},taken={},actors=[],dog=null,clubby=null,surge=null;
function Actor(id,name,sheet,isDog){var a=this;a.id=id;a.name=name;a.sheet=sheet;a.dog=!!isDog;var cell=isDog?40:64;var tex=PIXI.Texture.from(A+sheet+"-sheet.png"),cols=Math.round(tex.width/cell),rows=Math.round(tex.height/cell);a.F=[];for(var r=0;r<rows;r++)for(var c=0;c<cols;c++)a.F.push(sub(tex,[c*cell,r*cell,cell,cell]));
 a.fr=FRM[sheet]||FRM.def;a.sp=new PIXI.Sprite(a.F[8]);a.sp.anchor.set(.5,1-1/cell);a.sh=new PIXI.Sprite(PIXI.Texture.from(A+"shadow.png"));a.sh.anchor.set(.5);a.sh.scale.set(isDog?.7:.95);a.sh.alpha=.75;
 a.c=new PIXI.Container();a.c.addChild(a.sh);a.c.addChild(a.sp);a.c.eventMode="static";a.c.cursor="pointer";a.c.hitArea=new PIXI.Rectangle(-16,-cell+4,32,cell);a.c.on("pointertap",function(){if(!dragging)tapActor(a);});
 a.X=0;a.Y=0;a.path=[];a.act=null;a.t=Math.random()*5;a.flip=false;a.dir="down";a.until=0;a.blinkAt=2+Math.random()*3;a.head=isDog?30:60;a.hist=[];
 var plain=isDog||id==="clubby"||id==="surge";var p=document.createElement("div");p.className="pill"+(plain?" dog":"");p.innerHTML=plain?'<span></span>':'<i></i><span></span>';p.querySelector("span").textContent=isDog?DOG_NAME:(id==="clubby"?"Clubby (host)":name);p.addEventListener("click",function(){tapActor(a);});$("labels").appendChild(p);a.pill=p;
 var bb=document.createElement("div");bb.className="bub";bb.hidden=true;$("labels").appendChild(bb);a.bub=bb;}
function tapActor(a){if(a===dog)return dogTap();if(a===surge)return surgeCard();charCard(a);}
Actor.prototype.tile=function(){return[Math.floor(this.X),Math.floor(this.Y)];};
Actor.prototype.place=function(){var x=Math.floor(this.X),y=Math.floor(this.Y),b=BAT[x*64+y]||null;var Z=b?b.floorZ:lvl(x,y)*16+deckZ(this.X,this.Y);var p=wp(this.X,this.Y,Z);this.b=b;this.wx=p.x;this.wy=p.y;
 var par=b?b.c:objs;if(this.c.parent!==par)par.addChild(this.c);
 if(b){this.c.position.set(Math.round(p.x-b.ox),Math.round(p.y-b.oy));this.c.zIndex=(this.X+this.Y)*1000+1;}else{this.c.position.set(Math.round(p.x),Math.round(p.y));this.c.zIndex=zFor(this.X,this.Y)+1;}};
function routeTo(a,X,Y,tile){var s=a.tile();var nav=a.dog||a===surge;if(!walkT(s[0],s[1],nav)){s=nearestWalk(s,nav);}var t=tile||[Math.floor(X),Math.floor(Y)];var p=astar(s,t,nav);
 if(!p){a.path=[];return false;}a.path=p.slice(1).map(function(q){return[q[0]+.5,q[1]+.5];});a.path.push([X,Y]);return true;}
function nearestWalk(s,dog){for(var d=1;d<8;d++)for(var dx=-d;dx<=d;dx++)for(var dy=-d;dy<=d;dy++)if(walkT(s[0]+dx,s[1]+dy,dog))return[s[0]+dx,s[1]+dy];return s;}
function stepActor(a,dt){if(!a.path.length)return false;var w=a.path[0],dx=w[0]-a.X,dy=w[1]-a.Y,d=Math.hypot(dx,dy),sp=(a.dog?(a.fast?3.4:2.1):(a===surge?1.1:1.7))*dt;
 if(d<=sp){a.X=w[0];a.Y=w[1];a.path.shift();}else{a.X+=dx/d*sp;a.Y+=dy/d*sp;}
 var sx=dx-dy,sy=dx+dy;if(Math.abs(sx)+Math.abs(sy)>.001){a.dir=sy>=0?"down":"up";a.flip=a.dog?(sy>=0?sx>0:sx<0):(sy>=0?sx<0:sx>0);}return true;}
function makeActors(){W.spots.forEach(function(s){SP[s.id]=s;});
 BOTS.forEach(function(b,i){var a=new Actor(b[0],b[1],b[2]);var st=W.spots.filter(function(s){return s.owner===b[0]&&s.k==="desk";})[0];a.desk=st?st.id:"desk-spare";
  var start=[[11,19],[16,24],[22,30],[6,20],[9,21],[20,18],[24,22],[30,27],[14,26]][i];a.X=start[0]+.5;a.Y=start[1]+.5;if(Q.get("start")==="desk"){var ds=SP[a.desk];a.X=ds.X;a.Y=ds.Y;}a.place();actors.push(a);});
 clubby=new Actor("clubby","Clubby","clubby");var h=SP.host;clubby.X=h.X;clubby.Y=h.Y;clubby.act="host";clubby.place();actors.push(clubby);
 dog=new Actor("dog",DOG_NAME,"bravo",true);dog.X=17.5;dog.Y=27.5;dog.mode="wander";dog.until=0;dog.place();actors.push(dog);
 surge=new Actor("surge","Surge","surge");surge.c.visible=false;surge.on=false;surge.next=now()+(Q.get("surge")==="1"?1:60+Math.random()*120);surge.X=25.5;surge.Y=35.5;
 surge.glow=new PIXI.Sprite(GLOWT);surge.glow.anchor.set(.5);surge.glow.tint=0xb388ff;surge.glow.scale.set(.6);surge.glow.alpha=0;lights.addChild(surge.glow);
 actors.forEach(function(a){function gl(t,sc){var g=new PIXI.Sprite(GLOWT);g.anchor.set(.5);g.tint=t;g.scale.set(sc);g.alpha=0;g.blendMode=PIXI.BLEND_MODES.ADD;a.c.addChild(g);return g;}if(a.id==="lumi"){a.chest=gl(0xffd98a,.28);a.fly=gl(0xd9ff70,.2);}if(a.id==="finance")a.visor=gl(0x6dffb0,.42);if(a.id==="postman"){a.pvisor=gl(0xffb14a,.36);var t2=PIXI.Texture.from(A+"pierce-nopigeon-sheet.png");a.F1=a.F;a.F2=[];for(var r2=0;r2<4;r2++)for(var c2=0;c2<8;c2++)a.F2.push(sub(t2,[c2*64,r2*64,64,64]));}if(a.id==="postman"){a.torch=new PIXI.Sprite(GLOWT);a.torch.anchor.set(.5);a.torch.scale.set(.9);a.torch.tint=0xfff3c4;a.torch.alpha=0;lights.addChild(a.torch);}});
 window.OPS&&OPS.on(function(ev){if(ev.type==="state"){var nm=OPS.name(ev.id),L={working:"started working",blocked:"needs help",available:"is idle (no open job)",notconnected:"is not connected",queued:"has a job queued",waiting:"is waiting",offline:"went offline",unknown:"has an unrecognised state",stale:"has a stale status",stale:"status is stale"};if(ev.to!=="stale"&&ev.from!=="stale")toast("Live: "+nm+" "+(L[ev.to]||ev.to)+(ev.task&&(ev.to==="working"||ev.to==="blocked")?" \u2014 "+ev.task:""));}if(ev.type==="done"&&ev.verified){var a=byId(ev.id);if(a)a.doneUntil=now()+3.5;noteDone();} /* Phase A fix: now() is in SECONDS; the old +3500 kept the Done bubble and celebrate pose up for ~58 min */ /* Phase A: celebrate only on a verified-complete signal, never on a session going quiet */if(ev.type==="update"||ev.type==="state")decideAll(ev.type==="state");});
 decideAll(true);fillFind();}
function byId(id){for(var i=0;i<actors.length;i++)if(actors[i].id===id)return actors[i];return null;}
function bots(){return actors.filter(function(a){return BOTS.some(function(b){return b[0]===a.id;});});}
function now(){return performance.now()/1000;}
function live(a){var b=window.OPS&&OPS.bots[a.id];return b?b:{st:"unknown",task:""};}
function isReal(a){var L=live(a),s=L.st;return s==="working"||s==="blocked"||s==="queued"||s==="waiting"||(s==="offline"&&L.why==="reported");}
function etHour(){var qt=Q.get("time");if(qt&&/^\d{1,2}:\d{2}$/.test(qt)){var p=qt.split(":");return +p[0]+(+p[1])/60;}try{var s=new Date().toLocaleTimeString("en-US",{timeZone:"America/New_York",hour12:false,hour:"2-digit",minute:"2-digit"}).split(":");return(+s[0]%24)+(+s[1])/60;}catch(e){return new Date().getHours();}}
/* Looks round: Lumi's chest light pulses (brighter at night) and her firefly buddy glows at night; Plata's visor glows while counting;
   Pierce's pigeon rides on his cap, and hops onto the post-office roof while he sorts mail there. */
var LOW={10:5,11:5,23:9,24:9,27:11,31:9,22:0};
function looksTick(a,tn){var f=a.F.indexOf(a.sp.texture),dy=(LOW[f]||0)+a.sp.y,sx=a.sp.scale.x<0?-1:1,n=isNight();
 if(a.chest){var pu=.5+.5*Math.sin(tn*2.4);a.chest.position.set(-2*sx,-26+dy);a.chest.alpha=n?.5+.4*pu:.12+.12*pu;a.fly.position.set(18*sx+Math.sin(tn*1.3)*1.5,-31+dy+Math.cos(tn*1.7)*1.5);a.fly.alpha=n?.55+.4*Math.sin(tn*3.3):0;}
 if(a.visor){var on=a.act==="counting"&&!a.path.length;a.visor.position.set(0,-44+dy);a.visor.alpha+=((on?.45+.15*Math.sin(tn*3):0)-a.visor.alpha)*.1;}if(a.pvisor){var idle=!a.path.length;a.pvisor.position.set(0,-36+dy);a.pvisor.alpha+=((idle?.38+.1*Math.sin(tn*2.4):.2)-a.pvisor.alpha)*.12;}
 if(a.F2){var perch=a.act==="post-office"&&!a.path.length;var want=perch?a.F2:a.F1;if(a.F!==want){var i=a.F.indexOf(a.sp.texture);a.F=want;if(i>=0)a.sp.texture=a.F[i];}if(!roofPigeon)props.forEach(function(p){if(p.d.n==="pigeon")roofPigeon=p;});if(roofPigeon)roofPigeon.s.visible=perch;}}
var roofPigeon=null;
function isNight(){if(todMode==="night")return true;if(todMode==="day"||todMode==="sunset")return false;var h=etHour();return h>=22||h<6;}
/* simulated weather: auto = deterministic per ET hour (about 1 hour in 5 is rainy); clearly labelled as simulated */
var wxMode=Q.get("weather")||"auto";
/* Phase 5: simulated weather = clear | rain | snow | wind. Auto = deterministic per ET hour; in winter the wet hours fall as snow.
   Season comes from today's ET date (or ?season=). Everything here is labelled simulated in the UI. */
function etMonth(){try{return+new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",month:"numeric"}).format(new Date());}catch(e){return new Date().getMonth()+1;}}
function season(){var q=Q.get("season");if(/^(spring|summer|autumn|winter)$/.test(q||""))return q;var m=etMonth();return m===12||m<=2?"winter":m<=5?"spring":m<=8?"summer":"autumn";}
function wxNow(){if(wxMode!=="auto")return wxMode;var d=new Date(),k=d.getUTCFullYear()*1e4+(d.getUTCMonth()+1)*100+d.getUTCDate(),h=Math.floor(etHour()),x=hash(k,h);if(x%5===0)return season()==="winter"?"snow":"rain";if(x%7===3)return"wind";return"clear";}
function isRain(){var w=wxNow();return w==="rain"||w==="snow";}
function release(a){if(a.act&&taken[a.act]===a.id)delete taken[a.act];}
/* reliability (pod1 fix): atomic spot reservation. A spot belongs to one bot. A claim succeeds only if the spot is free, already ours,
   or its recorded holder no longer has it as its activity (stale entry). Cached pod choices are re-validated before use. */
function holder(key){var o=taken[key];if(!o)return null;var b=byId(o);return b&&b.act===key?o:null;}
function reserve(a,key){var o=holder(key);if(o&&o!==a.id)return false;taken[key]=a.id;return true;}
function podFor(a){var k=a.podKey;if(k){var h=holder(k);if(!h||h===a.id)return k;}return a.podKey=freePod(a);}
/* v4-oss: light local activity state monitor (no library). Logs every activity transition and checks invariants:
   R1 a bot whose verified status is working/blocked/queued/waiting sits at its own desk as a real activity;
   R2 a bot without a verified real status never shows a real activity (fiction never looks like work);
   R3 no two bots hold the same spot; R4 every path step is to a neighbouring tile.
   A rule only counts as broken if it stays broken for more than 3 s (bots need time to react to a new status). */
var FSM={log:[],n:0,viol:{},bad:[],checks:0};
function fsmState(a,key,real){if(real)return key&&key===a.desk?"work":"real-pod";if(!key)return"idle";if(a.ev)return"event";if(key==="patrol"||key==="deliver"||key==="wander")return key;if(/^pod\d/.test(key))return"rest";return"leisure";}
function fsmNote(a,key,real){FSM.n++;var to=fsmState(a,key,real),from=a._fs||"idle";a._fs=to;FSM.log.push({t:+now().toFixed(1),id:a.id,from:from,to:to,act:key,st:live(a).st});if(FSM.log.length>300)FSM.log.shift();}
function fsmCheck(){try{fsmCheck0();}catch(e){FSM.err=String(e);}}
function fsmCheck0(){if(typeof actors==="undefined"||!actors.length)return;FSM.checks++;var t=now(),seen={},cur={};
 bots().forEach(function(a){if(a.id==="clubby")return;var L=live(a),st=L.st,work=st==="working"||st==="blocked"||st==="queued"||st==="waiting";
  if(work&&!(a.act===a.desk&&a.real))cur[a.id+"|R1"]=1;
  if(a.real&&!isReal(a))cur[a.id+"|R2"]=1;
  if(a.act&&SP[a.act]&&!/^(patrol|deliver|wander)$/.test(a.act)){if(seen[a.act])cur[a.id+"|R3|"+a.act]=1;seen[a.act]=a.id;}
  var px=Math.floor(a.X),py=Math.floor(a.Y);for(var i=0;i<a.path.length;i++){var q=a.path[i];if(i>0&&(Math.abs(q[0]-a.path[i-1][0])>1||Math.abs(q[1]-a.path[i-1][1])>1)){cur[a.id+"|R4"]=1;break;}}});
 for(var k in FSM.viol)if(!cur[k])delete FSM.viol[k];
 for(k in cur){if(!FSM.viol[k])FSM.viol[k]=t;else if(t-FSM.viol[k]>3&&FSM.bad.indexOf(k)<0){FSM.bad.push(k);if(FSM.bad.length>50)FSM.bad.shift();}}}
setInterval(fsmCheck,1000);
function setAct(a,key,real,dur){if(a.act===key&&a.real===real&&(a.path.length||a.arrived))return;fsmNote(a,key,real);release(a);a.act=key;a.real=real;a.lastAct=key;a.arrived=false;a.until=now()+(dur||(28+Math.random()*24));
 if(!real&&key){a.hist.unshift(key);a.hist.length=Math.min(a.hist.length,4);}
 if(key==="patrol"){a.leg=0;a.route=W.patrol;nextLeg(a);return;}if(key==="deliver"){a.leg=0;a.route=W.deliver.slice().sort(function(){return Math.random()-.5;});nextLeg(a);return;}
 if(key==="wander"){var t;for(var i=0;i<40;i++){t=[Math.floor(Math.random()*MW),Math.floor(Math.random()*MH)];if(walkT(t[0],t[1])&&!BAT[t[0]*64+t[1]])break;}routeTo(a,t[0]+.5,t[1]+.5,t);return;}
 var s=SP[key];if(!s||!reserve(a,key)){a.act=null;a.until=now()+1;return;}if(!routeTo(a,s.X,s.Y,s.t)){delete taken[key];a.act=null;a.until=now()+1;}}
function nextLeg(a){var p=a.route[a.leg%a.route.length];a.leg++;routeTo(a,p[0]+.5,p[1]+.5,p);a.legUntil=0;}
/* personal leisure: personality weight x time-of-day routine x weather x nearby bots x no-repeat history */
function spotScore(a,k,base){var s=SP[k],h=etHour(),w=base;if(!s)return w;
 if(isRain()&&!s.b)w*=.15;else if(isRain()&&s.b)w*=1.6;
 if(s.a==="sleep"&&h>=13.5&&h<16)w*=3;
 if((s.a==="eat"||s.a==="cook")&&((h>=12&&h<13.5)||(h>=18&&h<19.5)))w*=3;
 if(s.a==="coffee"&&h>=8&&h<10.5)w*=2;
 if(s.a==="game"&&h>=19)w*=2;
 var near=bots().filter(function(o){return o!==a&&!o.path.length&&Math.hypot(o.X-s.X,o.Y-s.Y)<3.5;}).length;if(near)w*=1+.4*near*((PERS[a.id].soc.coffee||1)/2);
 var i=a.hist.indexOf(k);if(i===0)w*=.08;else if(i===1)w*=.3;else if(i>1)w*=.6;return w;}
function pickLeisure(a){var P=PERS[a.id],w={},k;for(k in P.w){if(k==="patrol"||k==="deliver"){if(!isRain()||Math.random()<.4)w[k]=P.w[k]*(a.hist[0]===k?.3:1);continue;}if(SP[k]&&(!taken[k]||taken[k]===a.id))w[k]=spotScore(a,k,P.w[k]);}
 w.wander=isRain()?.1:.5;var tot=0;for(k in w)tot+=w[k];var x=Math.random()*tot;for(k in w){x-=w[k];if(x<=0)return k;}return"wander";}
function freePod(a){for(var i=1;i<=9;i++){var k="pod"+i,h=holder(k);if(!h||h===a.id)return k;}return null;}
function decide(a,force){if(a.id==="clubby"||a.dog||a===surge)return;var L=live(a);
 if(L.st==="working"||L.st==="blocked"||L.st==="queued"||L.st==="waiting"){leaveEvent(a);setAct(a,a.desk,true,1e9);return;}
 if(L.st==="offline"&&L.why==="reported"){leaveEvent(a);var p0=podFor(a);if(p0)setAct(a,p0,true,1e9);return;}
 if(a.ev)return;
 if(isNight()){if(a.id==="postman"){a.real=false;setAct(a,"patrol",false,90);return;}var pk=podFor(a);if(pk){setAct(a,pk,false,60);return;}}
 if(a.real||!a.act||force&&!a.act||now()>a.until){a.real=false;setAct(a,pickLeisure(a),false);}}
function decideAll(force){if(!actors.length)return;bots().forEach(function(a){var wantReal=isReal(a);if(force||wantReal!==!!a.real)decide(a,true);});}
var doneTimes=[];function noteDone(){var t=now();doneTimes=doneTimes.filter(function(x){return t-x<120;});doneTimes.push(t);if(doneTimes.length>=3){confetti();doneTimes=[];}}
/* ---------------- social events (all simulated) ---------------- */
var GROUPS={coffee:{label:"coffee break together",sets:[["office-coffee","coffee2"],["cafe-counter","cafe-seat1","cafe-seat2"],["terrace1","terrace2"]],min:2,dur:[35,55],talk:1},
 meal:{label:"group meal",sets:[["cook","kitchen","dine1","dine2","dine3"]],min:3,dur:[45,70],talk:1},
 gaming:{label:"gaming session",sets:[["arcade","tv","game2","game3"]],min:2,dur:[40,60],talk:0},
 bravo:{label:"playing with Bravo",sets:[["bravo-play1","bravo-play2"]],min:1,dur:[25,35],talk:0},
 walk:{label:"walking together",min:2,dur:[45,65],talk:1}};
var WALKS=[["walk-park","walk-park2"],["walk-dock","walk-dock2"],["walk-terrace","walk-terrace2"],["walk-torii","walk-torii2"]];
var events=[],nextSocial=now()+8,evSeq=0;
function groupWeight(k){var h=etHour(),r=isRain();if(isNight())return 0;
 if(k==="coffee")return((h>=9.5&&h<11)||(h>=14.5&&h<16))?3:1;
 if(k==="meal")return((h>=12&&h<13.5)||(h>=18&&h<19.5))?6:.15;
 if(k==="gaming")return(h>=19||r)?3:.5;
 if(k==="bravo")return r?0:1;if(k==="walk")return r?0:1;return 0;}
function free(a){return!isReal(a)&&!a.ev&&!(a.petUntil>now())&&!(a.id==="postman"&&isNight());}
function startEvent(k,force){var g=GROUPS[k];if(!g)return null;var cand=bots().filter(free);if(events.some(function(e){return e.k===k;}))return null;
 var set=null;if(g.sets){var sets=g.sets.filter(function(s){if(isRain()&&s.some(function(id){return SP[id]&&!SP[id].b;}))return false;return s.every(function(id){return SP[id];});});
  sets=sets.map(function(s){return s.filter(function(id){return!taken[id]||cand.some(function(c){return taken[id]===c.id;});});}).filter(function(s){return s.length>=g.min;});if(!sets.length)return null;set=sets[Math.floor(Math.random()*sets.length)];}
 else set=WALKS[Math.floor(Math.random()*WALKS.length)];
 var cx=SP[set[0]].X,cy=SP[set[0]].Y;cand.forEach(function(a){a._s=(PERS[a.id].soc[k]||1)*(1+Math.random())-Math.hypot(a.X-cx,a.Y-cy)/30;});cand.sort(function(p,q){return q._s-p._s;});
 var n=Math.min(set.length,cand.length,k==="walk"?2:(k==="bravo"?2:2+Math.floor(Math.random()*(set.length-1))));if(n<g.min)return null;
 var ev={id:++evSeq,k:k,label:g.label,who:[],end:now()+g.dur[0]+Math.random()*(g.dur[1]-g.dur[0]),talkAt:now()+6,phase:0,set:set};
 for(var i=0;i<n;i++){var a=cand[i];a.ev=ev;ev.who.push(a);var key=set[i];if(taken[key]&&taken[key]!==a.id){var o=byId(taken[key]);if(o){release(o);if(o.act===key&&!o.real&&!o.ev){o.act=null;o.path=[];o.until=0;}}}
  if(k==="walk"&&i===1){var L=ev.who[0];a.real=false;release(a);a.act="meet";routeTo(a,L.X+.6,L.Y,[Math.floor(L.X),Math.floor(L.Y)]);a.arrived=false;a.until=ev.end;}
  else if(k==="walk"){release(a);a.act="meet-wait";a.path=[];a.arrived=true;a.until=ev.end;}
  else setAct(a,key,false,ev.end-now());}
 events.push(ev);if(k==="bravo"){dog.mode="event";dog.ev=ev;dog.until=ev.end;routeDog(BRAVO_EVENT_TILE);}return ev;}
function leaveEvent(a){var ev=a.ev;if(!ev)return;a.ev=null;ev.who=ev.who.filter(function(x){return x!==a;});}
function endEvent(ev){events=events.filter(function(e){return e!==ev;});ev.who.forEach(function(a){a.ev=null;release(a);a.act=null;a.until=0;});if(dog.ev===ev){dog.ev=null;dog.mode="wander";dog.until=0;}}
function socialTick(tn){
 if(isNight()&&events.length){events.slice().forEach(endEvent);decideAll(true);}
 events.slice().forEach(function(ev){if(tn>ev.end||ev.who.length<(GROUPS[ev.k].min)){endEvent(ev);return;}
  if(ev.k==="walk"){var L=ev.who[0],F=ev.who[1];if(ev.phase===0&&!F.path.length&&Math.hypot(F.X-L.X,F.Y-L.Y)<1.6){ev.phase=1;ev.talkAt=tn;var s0=SP[ev.set[0]],s1=SP[ev.set[1]];setTimeout(function(){if(L.ev!==ev)return;var h0=holder(ev.set[0]),h1=holder(ev.set[1]);if((h0&&h0!==L.id)||(h1&&h1!==F.id))return;L.act=ev.set[0];taken[ev.set[0]]=L.id;routeTo(L,s0.X,s0.Y,s0.t);L.arrived=false;F.act=ev.set[1];taken[ev.set[1]]=F.id;routeTo(F,s1.X,s1.Y,s1.t);F.arrived=false;},2600);}}
  var arrived=ev.who.filter(function(a){return!a.path.length;});
  if(GROUPS[ev.k].talk&&arrived.length>=2&&tn>ev.talkAt){var a=arrived[Math.floor(Math.random()*arrived.length)];a.talkUntil=tn+2.4;ev.talkAt=tn+3+Math.random()*3;}});
 if(tn>nextSocial){nextSocial=tn+18+Math.random()*14;if(events.length<2){var ks=Object.keys(GROUPS),tot=0,w={};ks.forEach(function(k){w[k]=groupWeight(k);tot+=w[k];});
  if(tot>0&&Math.random()<.6){var x=Math.random()*tot;for(var i=0;i<ks.length;i++){x-=w[ks[i]];if(x<=0){startEvent(ks[i]);break;}}}}}
 /* nearby idle bots occasionally chat */
 var idle=bots().filter(function(a){return!a.real&&!a.path.length&&a.arrived&&!a.ev&&SP[a.act]&&SP[a.act].a!=="sleep";});
 for(var i=0;i<idle.length;i++)for(var j=i+1;j<idle.length;j++){var p=idle[i],q=idle[j];if(Math.hypot(p.X-q.X,p.Y-q.Y)<2.2&&!(p.talkUntil>tn-6)&&Math.random()<.004){p.talkUntil=tn+2.2;q.talkUntil=tn+4.6;}}}
/* ---------------- Bravo ---------------- */
var lastTap=0;
function dogTap(){var t=now();dog.path=[];heartAt(dog);if(t-lastTap<3){dog.pose=16;dog.poseUntil=t+2.5;}else{dog.hopT=t;}lastTap=t;if(dog.mode==="nap"){dog.mode="sit";dog.until=t+3;}}
function dogThink(){var t=now();if(dog.path.length||t<dog.until||dog.hold)return;if(dog.mode==="event")return;var r=Math.random();dog.pose=null;
 if(isNight()||Q.get("dog")==="nap"){dog.mode="nap";routeDog([40,44]);dog.hold=30;return;}
 var holt=byId("claw");if(holt&&holt.act==="holt-seat"&&!holt.path.length&&r<.35){dog.mode="window";routeDog(WINDOW_DOG);dog.hold=10;return;}
 if(r<.08||(byId("finance")&&byId("finance").act==="counting"&&r<.3)){dog.mode="pbench";routeDog([51,31]);dog.hold=16;return;}
 if(r<.16){dog.mode="house";routeDog([40,44]);dog.hold=14;return;}
 if(r<.2){dog.mode="lie";routeDog([22,26]);dog.hold=12;return;}
 if(r<.3){dog.mode="play";routeDog([43,42]);dog.hold=7;return;}
 var outs=bots().filter(function(a){return!a.b&&!a.path.length&&!isReal(a);});
 if(r<.68&&outs.length){var b=outs[Math.floor(Math.random()*outs.length)];dog.mode="follow";dog.with=b;routeDog(nextTo(b));dog.hold=8;return;}
 var c=dog.tile(),tt;for(var i=0;i<30;i++){tt=[c[0]+Math.floor(Math.random()*13)-6,c[1]+Math.floor(Math.random()*13)-6];if(walkT(tt[0],tt[1],true))break;}dog.mode="wander";routeDog(tt);dog.hold=3+Math.random()*3;}
/* Phase A: Bravo picks a tile beside or in front of the bot first (X+Y >= the bot's), so the bot's sprite can't cover him */
function nextTo(b){var x=Math.floor(b.X),y=Math.floor(b.Y),N=[[1,-1],[-1,1],[1,0],[0,1],[1,1],[-1,0],[0,-1],[-1,-1]];for(var i=0;i<N.length;i++){var t=[x+N[i][0],y+N[i][1]];if(walkT(t[0],t[1],true)&&!BAT[t[0]*64+t[1]])return t;}return nearestWalk([x,y],true);}
function routeDog(tt){if(!walkT(tt[0],tt[1],true))tt=nearestWalk(tt,true);routeTo(dog,tt[0]+.5,tt[1]+.5,tt);dog.petDone=false;dog.arr=0;}
function dogArrive(tn){if(dog.path.length)return;if(!dog.arr){dog.arr=tn;if(dog.mode==="window"||dog.mode==="pbench")heartAt(dog);}if(dog.hold){dog.until=tn+dog.hold;dog.hold=0;}var since=tn-dog.arr;
 if(dog.mode==="follow"&&dog.with&&!dog.petDone){dog.petDone=true;var b=dog.with;dog.flip=b.X<dog.X;if(!b.path.length&&!isReal(b)&&Math.hypot(b.X-dog.X,b.Y-dog.Y)<1.8){b.petUntil=tn+2.6;b.faceL=b.X>dog.X;}dog.pose=13;dog.poseUntil=tn+2.6;heartAt(dog);if(Math.random()<.3){setTimeout(function(){dog.pose=16;dog.poseUntil=now()+2;},2600);}}}
/* ---------------- Surge (rare night visitor, simulated) ---------------- */
function surgeTick(tn,dt){var s=surge;if(!s)return;var night=isNight();
 if(!s.on){if(night&&tn>s.next){var pts=W.surge||[[25,35]];var p=pts[s.forceIdx!=null?s.forceIdx%pts.length:Math.floor(Math.random()*pts.length)];s.forceIdx=null;var t=walkT(p[0],p[1],true)?p:nearestWalk(p,true);s.X=t[0]+.5;s.Y=t[1]+.5;s.on=true;s.phase="appear";s.ph0=tn;s.c.visible=true;s.path=[];s.leave=tn+28+Math.random()*16;s.place();}
  else{s.c.visible=false;s.glow.alpha=0;s.pill.style.display="none";}return;}
 if(!night&&s.phase!=="vanish"){s.phase="vanish";s.ph0=tn;}
 if(s.phase==="appear"&&tn-s.ph0>1.4){s.phase="stay";s.nextMove=tn+4;}
 if(s.phase==="stay"){if(tn>s.leave){s.phase="vanish";s.ph0=tn;s.path=[];}else if(!s.path.length&&tn>s.nextMove){var c=s.tile(),tt=[c[0]+Math.floor(Math.random()*7)-3,c[1]+Math.floor(Math.random()*7)-3];if(walkT(tt[0],tt[1],true))routeTo(s,tt[0]+.5,tt[1]+.5,tt);s.nextMove=tn+6+Math.random()*5;}}
 if(s.phase==="vanish"&&tn-s.ph0>1.4){s.on=false;s.c.visible=false;s.glow.alpha=0;s.pill.style.display="none";s.next=tn+(Q.get("surge")==="1"?20:360+Math.random()*420);return;}
 stepActor(s,dt);s.t+=dt;var f;if(s.phase==="appear")f=13;else if(s.phase==="vanish")f=14;else if(s.path.length)f=(s.dir==="down"?[0,1,2,3]:[4,5,6,7])[Math.floor(s.t*5)%4];
 else{var near=bots().some(function(a){return Math.hypot(a.X-s.X,a.Y-s.Y)<3;});var k=Math.floor(s.t/2.2)%5;f=near&&k===1?11:[8,10,8,15,8][k];if(f===8&&(s.t%3)<.15)f=9;}
 s.sp.texture=s.F[f];s.sp.scale.x=s.path.length?(s.flip?-1:1):1;s.c.alpha=s.phase==="appear"?Math.min(1,(tn-s.ph0)/1.2):(s.phase==="vanish"?Math.max(0,1-(tn-s.ph0)/1.3):.95);s.place();
 var sc=worldToScreen(s.wx,s.wy-s.head-2);s.pill.style.display="";s.pill.style.opacity=String(s.c.alpha);s.pill.style.left=Math.round(sc.x)+"px";s.pill.style.top=Math.round(sc.y)+"px";s.glow.position.set(s.wx,s.wy-36);s.glow.alpha=.55*s.c.alpha;}
function surgeCard(){var c=openCard();el("h3","",c,"Surge");el("div","",c,"A rare night visitor in a purple hood. Surge is not a bot in status.json; these appearances are simulated and only happen at night.");}
/* ---------------- animation ---------------- */
function loopF(arr,t,sp){return arr[Math.floor(t/(sp||1.2))%arr.length];}
function animate(a,dt){a.t+=dt;var f,moving=a.path.length>0,oy=0,tn=now();
 if(a.dog){if(a.hopT&&tn-a.hopT<.6){f=22;oy=-Math.round(Math.sin((tn-a.hopT)/.6*Math.PI)*8);}
  else if(moving){f=(a.dir==="down"?[0,1,2,3]:[4,5,6,7])[Math.floor(a.t*8)%4];}
  else if(a.pose!=null&&tn<a.poseUntil)f=a.pose;
  else if(a.mode==="nap"||a.mode==="pbench")f=18;else if(a.mode==="window")f=loopF([9,8,14,15,9],a.t,.7);else if(a.mode==="house"){f=tn-a.arr<5?19:17;}else if(a.mode==="lie")f=17;
  else if(a.mode==="play"||a.mode==="event")f=loopF([21,22,20,14,15],a.t,.8);
  else if(a.mode==="wander"&&tn-a.arr<1.6)f=23;else f=loopF([14,15],a.t,.25);
  if(f===22&&!(a.hopT&&tn-a.hopT<.6)&&!RM)oy=-Math.round(Math.abs(Math.sin(a.t*4))*5);if(a.mode==="pbench"&&!moving)oy=-6;
  a.sp.texture=a.F[f]||a.F[8];a.sp.y=oy;a.sp.scale.x=a.flip?-1:1;return;}
 var s=a.act&&SP[a.act],an=s?s.a:"idle";if(a.act==="patrol")an=isNight()?"idle":"idle";if(a.act==="deliver")an="act";if(a.ev&&a.ev.k==="walk")an="idle";
 if(moving){f=(a.dir==="down"?[0,1,2,3]:[4,5,6,7])[Math.floor(a.t*7)%4];oy=(Math.floor(a.t*7)%2)?-1:0;}
 else if(a.petUntil&&tn<a.petUntil)f=31;
 else if(a.doneUntil&&tn<a.doneUntil){f=30;oy=RM?0:-Math.round(Math.abs(Math.sin(tn*6))*4);}
 else if(a.talkUntil&&tn<a.talkUntil&&an!=="sleep"&&an!=="type"&&an!=="back")f=loopF([28,29],a.t,.45);
 else{var L=live(a);if(a.real&&L.st!=="working"&&an==="type")an=L.st==="offline"?"sleep":"idle";
  if(an==="type"){f=11;oy=RM?0:((Math.floor(a.t*4)%2)?-1:0);}
  else if(an==="back"){f=4;}
  else if(an==="coffee"){var c=a.fr.coffee;f=(a.t%5)<3.4?c[0]:c[1];}
  else if(an==="act"){f=loopF(a.fr.act,a.t,1.6);}
  else if(ANIM[an]){f=loopF(ANIM[an],a.t,an==="lift"||an==="squat"?.9:1.4);if(an==="celebrate"&&!RM)oy=-Math.round(Math.abs(Math.sin(a.t*5))*4);}
  else if(an==="host"){var k=Math.floor(a.t/2.5)%6;f=k===2?14:(k===4?15:(k===5?13:((a.t%3)<.15?9:8)));}
  else{f=8;if(a.t>a.blinkAt){f=9;if(a.t>a.blinkAt+.14)a.blinkAt=a.t+2.5+Math.random()*3;}}}
 a.sp.texture=a.F[f];a.sp.y=oy;a.sp.scale.x=moving?(a.flip?-1:1):(a.faceL?-1:1);}
function heartAt(a){var s=worldToScreen(a.wx,a.wy-a.head);var h=document.createElement("div");h.className="bub";h.style.left=s.x+"px";h.style.top=s.y+"px";h.style.color="#e11d48";h.textContent="\u2665";$("labels").appendChild(h);var st=performance.now();(function up(){var k=(performance.now()-st)/1200;h.style.top=(s.y-k*30)+"px";h.style.opacity=String(1-k);if(k<1&&!RM)requestAnimationFrame(up);else h.remove();})();}
function confetti(){if(RM)return;var cols=["#ef5b30","#22c55e","#60a5fa","#facc15","#e879f9"];for(var i=0;i<60;i++){var d=document.createElement("div");d.style.cssText="position:fixed;width:6px;height:6px;pointer-events:none;z-index:20;left:"+(Math.random()*100)+"%;top:-10px;background:"+cols[i%5];document.body.appendChild(d);(function(d,v,x0){var st=performance.now();(function up(){var k=(performance.now()-st)/2600;d.style.transform="translate("+(Math.sin(k*9+x0)*30)+"px,"+(k*innerHeight*1.1)+"px)";if(k<1)requestAnimationFrame(up);else d.remove();})();})(d,0,i);}}
/* ---------------- time of day ---------------- */
var todMode=Q.get("tod")||"auto";
function todWeights(){var h=etHour();if(todMode==="day")return{d:1,s:0,n:0};if(todMode==="sunset")return{d:0,s:1,n:0};if(todMode==="night")return{d:0,s:0,n:1};
 var s=Math.max(0,1-Math.abs(h-18)/1.2)+Math.max(0,1-Math.abs(h-6.3)/0.9);s=Math.min(1,s);var day=h>=7&&h<17.4?1:(h>=6&&h<7?(h-6):(h>=17.4&&h<19?Math.max(0,(19-h)/1.6):0));var n=Math.max(0,1-day-s);return{d:Math.max(0,day-s*.5),s:s,n:n};}
var SKY={d:["#7cc6ff","#cdeeff"],s:["#4b2a7a","#ff8a6b"],n:["#0a0f2c","#25205a"]};
function applyTod(){var w=todWeights(),sum=w.d+w.s+w.n||1;w.d/=sum;w.s/=sum;w.n/=sum;
 if(cm||tintG){var r=w.d+w.s*1.05+w.n*.55,g=w.d+w.s*.86+w.n*.62,b=w.d+w.s*.82+w.n*.95;var wn=wxNow();if(wn==="rain"){r*=.84;g*=.86;b*=.92;}else if(wn==="snow"){r*=.93;g*=.96;b*=1.05;}if(cm)cm.matrix=[r,0,0,0,0,0,g,0,0,0,0,0,b,0,0,0,0,0,1,0];else canvasTint(r,g,b);}
 var gl=Math.min(1,w.n+w.s*.55);lightSpots.forEach(function(L){if(!L.s)return;var a=gl*(L.win?.75:.95);if(L.win&&L.b&&L.b.front)a*=L.b.front.alpha;if(L.inside&&L.b)a*=(1-L.b.fade);if(L.behind)a*=(1-L.behind.fade);L.s.alpha=a;});
 var key=w.n>=.5?"n":(w.s>=.5?"s":"d"),c=SKY[key];if(isRain()&&key==="d")c=wxNow()==="snow"?["#aab6c6","#e6ebf2"]:["#8796ab","#c3ccd8"];var stars=key==="n"?"radial-gradient(1px 1px at 12% 18%,#fff 99%,transparent),radial-gradient(1px 1px at 33% 9%,#fff 99%,transparent),radial-gradient(1px 1px at 58% 14%,#fff 99%,transparent),radial-gradient(1px 1px at 76% 6%,#fff 99%,transparent),radial-gradient(1px 1px at 88% 22%,#fff 99%,transparent),radial-gradient(1px 1px at 22% 30%,#fff 99%,transparent),":"";
 var bg=stars+"linear-gradient(180deg,"+c[0]+","+c[1]+")";if($("stage").dataset.bg!==bg){$("stage").style.background=bg;$("stage").dataset.bg=bg;}return key;}
function syncTodBtns(){Array.prototype.forEach.call(document.querySelectorAll("#tod .btn"),function(x){x.classList.toggle("on",x.dataset.t===todMode);x.setAttribute("aria-pressed",x.dataset.t===todMode?"true":"false");});}
Array.prototype.forEach.call(document.querySelectorAll("#tod .btn"),function(b){b.addEventListener("click",function(){todMode=b.dataset.t;syncTodBtns();decideAll(true);});});syncTodBtns();
function wxChanged(){if(isRain()){bots().forEach(function(a){if(!a.real&&!a.ev&&SP[a.act]&&!SP[a.act].b)a.until=0;});events.slice().forEach(function(e){if(e.who.some(function(a){return SP[a.act]&&!SP[a.act].b;}))endEvent(e);});}decideAll(true);}
function wxLabel(){return"Weather: "+(wxMode==="auto"?"auto ("+wxNow()+")":wxMode);}
(function(){var b=document.getElementById("wx");if(!b)return;b.textContent=wxLabel();b.title="Simulated weather";b.onclick=function(){var C=["auto","rain","snow","wind","clear"];wxMode=C[(C.indexOf(wxMode)+1)%C.length];b.textContent=wxLabel();wxChanged();};})();
/* ---------------- camera ---------------- */
var userZoom=+(Q.get("zoom")||0),S=userZoom||1,camX=0,camY=0,tgt=null,focused=null,dragging=false;
function focusCenter(){var b=focused&&buildings[focused];if(b){var p=wp((b.x0+b.x1)/2,(b.y0+b.y1)/2,b.floorZ+20);return p;}var q=Q.get("at");if(q){var a=q.split(",");return wp(+a[0],+a[1],0);}return wp(16,20,0);}
function fitS(){if(userZoom)return userZoom;var b=focused&&buildings[focused];if(!b)return 1;var s=Math.floor(Math.min((app.screen.width-(app.screen.width>800?380:20))/(b.w+20),(app.screen.height-80)/(b.h+20)));return Math.max(1,Math.min(3,s));}
function layoutCam(snap){S=fitS();var c=focusCenter();var off=(focused&&app.screen.width>800)?-180:0;var tx=Math.round(app.screen.width/2+off-c.x*S),ty=Math.round(app.screen.height/2-c.y*S+20);if(snap||RM){camX=tx;camY=ty;tgt=null;}else tgt={x:tx,y:ty};apply();}
function apply(){camRoot.scale.set(S);camRoot.position.set(Math.round(camX),Math.round(camY));}
function worldToScreen(x,y){return{x:camX+x*S,y:camY+y*S};}
window.addEventListener("resize",function(){setTimeout(function(){layoutCam(true);},50);});
function zoomBy(d){var cx=app.screen.width/2,cy=app.screen.height/2,wx=(cx-camX)/S,wy=(cy-camY)/S;var ns=S+d;if(S<=1&&d<0)ns=S/2;if(S<1&&d>0)ns=S*2;ns=Math.max(.5,Math.min(4,ns));userZoom=S=ns;camX=cx-wx*S;camY=cy-wy*S;tgt=null;apply();}
$("zIn").onclick=function(){zoomBy(1);};$("zOut").onclick=function(){zoomBy(-1);};
var pd=null,ptrs={},pinch=null;
function pinchDist(){var k=Object.keys(ptrs);if(k.length<2)return 0;var a=ptrs[k[0]],b=ptrs[k[1]];return Math.hypot(a.x-b.x,a.y-b.y);}
app.view.style.touchAction="none";
app.view.addEventListener("pointerdown",function(e){ptrs[e.pointerId]={x:e.clientX,y:e.clientY};if(Object.keys(ptrs).length>=2){pinch={d:pinchDist()};pd=null;dragging=true;return;}pd={x:e.clientX,y:e.clientY,cx:camX,cy:camY};dragging=false;});
function pinchMove(){var d=pinchDist();if(!pinch||!d)return;var r=d/pinch.d;if(r>1.25){zoomBy(1);pinch.d=d;}else if(r<.8){zoomBy(-1);pinch.d=d;}}
window.addEventListener("pointercancel",function(e){delete ptrs[e.pointerId];if(Object.keys(ptrs).length<2)pinch=null;});
window.addEventListener("pointermove",function(e){if(ptrs[e.pointerId]){ptrs[e.pointerId]={x:e.clientX,y:e.clientY};}if(pinch){pinchMove();return;}if(!pd)return;var dx=e.clientX-pd.x,dy=e.clientY-pd.y;if(!dragging&&Math.hypot(dx,dy)>6)dragging=true;if(dragging){tgt=null;camX=pd.cx+dx;camY=pd.cy+dy;apply();}});
window.addEventListener("pointerup",function(e){delete ptrs[e.pointerId];if(Object.keys(ptrs).length<2)pinch=null;pd=null;setTimeout(function(){dragging=false;},0);});
app.view.addEventListener("wheel",function(e){e.preventDefault();zoomBy(e.deltaY<0?1:-1);},{passive:false});
function focusB(id){var prev=focused;focused=id;BLD.forEach(function(b){b.target=b.id===id?0:1;});userZoom=0;layoutCam(false);$("back").hidden=false;buildingCard(id);}
function unfocus(){focused=null;BLD.forEach(function(b){b.target=1;});userZoom=0;layoutCam(false);$("back").hidden=true;$("card").hidden=true;}
$("back").onclick=unfocus;
/* ---------------- cards ---------------- */
function el(t,c,p,txt){var e=document.createElement(t);if(c)e.className=c;if(txt!=null)e.textContent=txt;if(p)p.appendChild(e);return e;}
function closeCard(){var c=$("card");if(c.hidden)return false;c.hidden=true;if(lastFocus&&document.body.contains(lastFocus))try{lastFocus.focus();}catch(e){}lastFocus=null;return true;}
var lastFocus=null;function openCard(){var c=$("card");c.innerHTML="";$("ops").hidden=true;var x=el("button","x",c,"X");x.setAttribute("aria-label","Close card");x.title="Close (Esc)";x.onclick=closeCard;c.hidden=false;
 if(kbMode){var ae=document.activeElement;if(ae&&ae!==document.body&&ae.offsetParent!==null)lastFocus=ae;setTimeout(function(){try{x.focus();}catch(e){}},0);}return c;}
function btn(p,t,f){var b=el("button","btn",p,t);b.style.color="#0d1630";b.style.background="#fff";b.style.borderColor="#0d1630";b.style.margin="2px";b.onclick=f;return b;}
/* Phase A: say "walking to ..." until the bot has actually arrived (it used to say "at the desk" while still walking) */
function toward(s){var l=s&&s.label||"";return/^at /.test(l)?"walking to "+l.slice(3):l?"on the way, next: "+l:"walking";}
function doing(a){var L=live(a),s=a.act&&SP[a.act],mv=a.path.length>0;if(a.ev&&!a.real)return(mv?"on the way, next: ":"")+a.ev.label+(a.ev.who.length>1?" with "+a.ev.who.filter(function(x){return x!==a;}).map(function(x){return x.name;}).join(", "):"");if(a.act==="patrol"&&isNight())return"night patrol with a flashlight";if(a.id==="clubby")return"hosting at Reception";if(a.act==="patrol")return"patrolling the campus";if(a.act==="deliver")return"walking a delivery route";if(a.act==="wander")return"taking a walk";
 if(a.real&&L.st==="working")return mv?toward(s)+" to work":"working "+(s?s.label:"");if(a.real&&L.st==="offline"&&L.why==="reported")return mv?"heading to the Bunk House (offline)":"offline, resting in the Bunk House";if(a.real)return OPS.label[L.st]+" "+(mv?"("+toward(s)+")":(s?s.label:""));return mv?toward(s):(s?s.label:"walking");}
function buildingCard(id){var b=buildings[id],c=openCard();el("h3","",c,b.name);el("div","mut",c,"Roof and front walls lifted. Tap furniture to inspect it.");
 el("h4","",c,"Rooms and who is inside");var ul=el("ul","",c);b.rooms.forEach(function(r){var inn=actors.filter(function(a){var t=a.tile();return!a.dog&&ROOM[t[0]*64+t[1]]===r.id&&BAT[t[0]*64+t[1]]===b;});var li=el("li","",ul);el("b","",li,r.name+": ");li.appendChild(document.createTextNode(inn.length?inn.map(function(a){return a.name+(a.id==="clubby"?" (host)":(a.real?" ("+OPS.label[live(a).st]+")":" (simulated leisure)"));}).join(", "):"nobody right now"));});
 el("h4","",c,"Objects");var box=el("div","",c);W.furn.filter(function(f){return f.b===id&&f.obj;}).forEach(function(f){var o=OBJ[f.obj];if(o&&!box.querySelector('[data-o="'+f.obj+'"]')){var bt=btn(box,o[0],function(){objCard(f.obj,id);});bt.dataset.o=f.obj;}});
 if(!box.children.length)el("div","mut",box,"Nothing selectable here yet.");}
var OBJ={"window-seat":["Holt's window seat","A library window seat, Holt's wish. Bravo comes by the window to visit."],"desk-holt":["Holt's desk","A red pencil, a \"not yet\" stamp, a lamp and a small pet crab. Holt's wish. No headset: he says he already lives in one."],corkboard:["Lumi's corkboard","Colourful sticky notes, one per scheduled post (decor, not live data), and a tiny desk lamp. Lumi's wish."],"keyboard-axel":["Axel's key board","A wall board full of little tagged keys, and a pile of title folders on his desk (decor, not live data). Axel's wish."],"keyrack-copi":["Copi's key rack","Tiny tagged car keys on the wall by his desk (decor). Copi's wish."],"mc-screens":["Mission screens","Wall of screens. Phase 3 will show live jobs from status.json here."],"mc-console":["Console","Pierce's station while status.json says he is working."],"desk-hermes":["Dispatch desk","Juno' desk; used only for real work."],
 holo:["Holo table","AI Lab centrepiece (decor)."],armbench:["Robot-arm bench","Holt's tinkering spot (leisure)."],"desk-quest":["Quest's desk","Used only while status.json says Quest is working."],"desk-copi":["Copi's desk","Used only for real work."],"desk-claw":["Holt's desk","Holt is not in status.json yet, so it shows as no data."],
 "desk-emi":["Emi's desk","Content Studio desk; used only for real work."],board:["Team board","Live jobs from status.json."],board2:["Office board","Decor for now."],armchair:["Reading chair","Plata's favourite leisure spot."],"desk-plata":["Plata's desk","Library desk; used only for real work."],
 reception:["Reception desk","Clubby hosts here. Clubby is a host character, not a status bot."],"desk-lumi":["Lumi's desk","Main Office; used only for real work."],"desk-axel":["Axel's desk","Main Office; used only for real work."],"desk-spare":["Spare desk","Free workstation for the next bot."],coffee:["Coffee station","Leisure spot."],
 meeting:["Glass meeting room","Kept empty: there is no meeting data, so no meeting is invented."],"cafe-counter":["Cafe counter","Espresso and pastries. Leisure spot."],kitchen:["Kitchen","Cooking spot (leisure)."],dining:["Dining table","Leisure."],tv:["Big screen","Gaming lounge."],arcade:["Arcade cabinet","Holt likes this one."],treadmill:["Treadmill","Gym."],weights:["Dumbbell rack","Axel's favourite."],pod:["Charging pod","Bots charge here at night (ET) or while offline."]};
var AREA={carport:["Copi's carport","Beside the Clubhouse: a row of little Priuses, Copi's wish. Copi drops by to check on them (simulated leisure)."],garage:["Axel's garage","One-bay garage beside his green-roof Gym: a Prius up on the lift, a rolling red toolbox, and a generic paper temp tag hanging on the wall (no numbers). Axel's wish; he works on the car in his leisure time (simulated)."],"lumi-lantern":["Lumi's lantern and bench","A small stone lantern that glows softly at night (her name means light) and a bench where Lumi watches the posts go out. Lumi's wish."],counting:["Plata's counting house","Silver roof, a wooden desk, a brass abacus and a shiny silver piggy bank on the shelf. The bench beside it is where Bravo naps. Plata's wish."],postoffice:["Post-office corner","Pierce's wish: a wooden mail cart, a wall of cubby mailboxes (one per bot) and a carrier pigeon on the roof. Pierce sorts mail here in his leisure time (simulated)."],fountain:["WSC fountain","The illuminated centrepiece of the plaza."],cherry:["Central cherry tree","Emi sketches here."],koi:["Koi pond","Leisure spot."],waterfall:["Waterfall","Fed by the mountains."],garden:["Garden plots","Copi's vegetable and flower beds."],picnic:["Picnic area","Park leisure spot."],hammock:["Hammock area","On the terrace by the pines."],
 doghouse:["Bravo's doghouse","Bravo naps here at night and stops by for his bowl during the day. Made with love."],dock:["Dock","Quest's lookout over the lake."],boats:["Boats","Decor for now."],torii:["Torii gate","Entrance to the south trail."],signpost:["Signpost","HQ this way."],"reserved-sw":["Reserved land","Fenced and staked plot kept open for Juno's and Quest's wishes (they have not picked yet)."],"reserved-ne":["Reserved land","Staked terrace plot kept open for Juno's and Quest's wishes (they have not picked yet)."],terrace:["Cafe terrace","Outdoor seating."]};
/* Phase 4: the HQ team board lists the open jobs exactly as reported in status.json (nothing invented) */
function openJobs(){var o=[];if(!window.OPS)return o;OPS.roster.forEach(function(r){var b=OPS.bots[r[0]];if(b&&/^(working|blocked|queued|waiting)$/.test(b.st))o.push({id:r[0],name:b.name,st:b.st,task:b.task});});return o;}
function boardCard(c){var J=openJobs();el("h4","",c,"Open jobs (live, status.json)");var ul=el("ul","",c);if(!J.length)el("li","",ul,OPS.stale()?"Status feed paused; last known jobs are not shown as current.":window.OPS&&OPS.lastOk()?"No open jobs reported right now.":"Status feed not read yet.");
 J.forEach(function(j){var li=el("li","",ul);el("span","dot "+j.st,li);li.appendChild(document.createTextNode(j.name+" \u00b7 "+OPS.label[j.st]+(j.task?": "+j.task:"")));});
 var fa=OPS&&OPS.fileAge&&OPS.fileAge();el("div","mut",c,"Updates every few seconds."+(fa?" File last changed "+fa.ago+".":""));}
var boardTxt=null;function boardTick(){if(!boardTxt){furnSprites.forEach(function(f){if(f.f.obj==="board"&&!boardTxt){boardTxt=new PIXI.Text("",{fontFamily:"monospace",fontSize:9,fontWeight:"900",fill:0xffffff,stroke:0x14284b,strokeThickness:3});boardTxt.anchor.set(.5,1);boardTxt.resolution=2;boardTxt.position.set(f.s.x,f.s.y-f.s.height-2);boardTxt.zIndex=f.s.zIndex+1;f.s.parent.addChild(boardTxt);}});if(!boardTxt)return;}
 var n=openJobs().length,t=window.OPS&&OPS.stale()?"status stale":window.OPS&&OPS.lastOk()?(n?n+" open job"+(n>1?"s":""):"no open jobs"):"no live data";if(boardTxt.text!==t)boardTxt.text=t;}
function toast(t){var T=$("toasts");if(!T)return;var d=el("div","toast",T,t);setTimeout(function(){if(d.parentNode)d.parentNode.removeChild(d);},6500);while(T.children.length>3)T.removeChild(T.firstChild);}
function jumpTo(a){var hud=$("hud"),mt=$("menuT");if(hud)hud.classList.remove("open");if(mt){mt.setAttribute("aria-expanded","false");mt.classList.remove("on");}botList(false);if(a===dog){S=userZoom=Math.max(S,2.5);var p=wp(a.X,a.Y,0);camX=Math.round(app.screen.width/2-p.x*S);camY=Math.round(app.screen.height/2-p.y*S)+(innerWidth<=760?36:0);apply();dogTap();return;}focusBot(a.id);}
function fillFind(){var bar=$("find");if(!bar)return;bar.innerHTML="";actors.filter(function(a){return!a.dog&&a!==surge;}).concat(dog?[dog]:[]).forEach(function(a){var b=document.createElement("button");b.type="button";b.textContent=a.name;var L=a.dog||a.id==="clubby"?null:live(a);if(L&&L.st)b.className=L.st;b.setAttribute("aria-label","Show "+a.name+" in the village");b.onclick=function(){jumpTo(a);};bar.appendChild(b);});}
function focusBot(id){var a=byId(id);if(!a)return null;if(a.b){focusB(a.b.id);}else if(focused)unfocus();setTimeout(function(){S=userZoom=Math.max(S,2.5);camX=Math.round(app.screen.width/2-a.wx*S);camY=Math.round(app.screen.height/2-(a.wy-24)*S)+(innerWidth<=760?36:0);tgt=null;apply();charCard(a);},a.b?950:10);return a.id;}
function objCard(k,bid){var o=OBJ[k];if(!o)return;var c=openCard();el("h3","",c,o[0]);el("div","",c,o[1]);if(k==="board")boardCard(c);btn(c,"Back to "+buildings[bid].name,function(){buildingCard(bid);});}
function areaCard(k,d){var o=AREA[k];if(!o)return;var c=openCard();el("h3","",c,o[0]);el("div","",c,o[1]);if(k==="postoffice"){el("h4","",c,"Cubby mailboxes");var g=el("div","cubbies",c);g.style.cssText="display:grid;grid-template-columns:repeat(5,1fr);gap:3px;margin-top:4px";["Emi","Lumi","Axel","Copi","Plata","Pierce","Juno","Quest","Holt","Clubby"].forEach(function(n){var b=el("div","",g,n);b.style.cssText="border:2px solid #7a4a22;background:#e9cf9b;border-radius:2px;font-size:10px;font-weight:800;text-align:center;padding:6px 0 2px";});}var near=actors.filter(function(a){return Math.hypot(a.X-d.X,a.Y-d.Y)<4;});el("h4","",c,"Nearby");el("div","",c,near.length?near.map(function(a){return a.name;}).join(", "):"nobody");}
function charCard(a){var c=openCard();el("h3","",c,a.name+(a.id==="clubby"?" (host)":""));
 if(a.id==="clubby"){el("div","",c,"Clubby is the club host character. Not a bot in status.json, so it has no live status.");el("h4","",c,"Doing now");var d0=el("div","",c,"Hosting at Reception");el("span","tag sim",d0,"simulated");return;}
 var L=live(a);el("h4","",c,"Live status (status.json)");var d=el("div","",c);el("span","dot "+L.st,d);d.appendChild(document.createTextNode(OPS.label[L.st]+(L.task?": "+L.task:"")));
 var si=OPS.startInfo?OPS.startInfo(a.id):null;if(si)el("div","mut",c,si.src==="browser"?"Start time not reported; first seen working by this page at "+OPS.fmt(si.t):"Started "+(OPS.when?OPS.when(si.t):OPS.fmt(si.t))+(si.src==="feed"?" (reported by the status feed)":" (recorded by the status sync, within about 5 min)"));if(L.why==="missing")el("div","mut",c,"Not reported in status.json.");else if(L.st==="stale"&&L.why==="feed")el("div","mut",c,"Status feed paused; this may be out of date.");else if(L.note)el("div","mut",c,L.note);
 el("h4","",c,"Doing now");var dn=el("div","",c,doing(a));el("span","tag "+(a.real?"real":"sim"),dn,a.real?"real work (status feed)":"simulated leisure");
 el("h4","",c,"Desk");el("div","",c,SP[a.desk]?SP[a.desk].label:"-");
 el("h4","",c,"Completed tasks (verified)");var ul=el("ul","",c),H=OPS.history(a.id);if(!H.length)el("li","",ul,L.st==="notconnected"?"None. Not connected, so no tasks can be seen.":"None verified yet.");H.slice(0,5).forEach(function(j){var li=el("li","",ul,String(j.task)+" - "+(OPS.when?OPS.when(j.end):OPS.fmt(j.end)));if(j.src)el("span","tag"+(j.src==="local"?" sim":""),li,j.src==="sync"?"recorded":"this browser");});
 if(OPS.hist)btn(c,"Full history",function(){OPS.hist(true);});
 el("h4","",c,"Personality");el("div","",c,PERS[a.id].fav);el("div","mut",c,"Weather: "+wxNow()+" (simulated) \u00b7 Season: "+season());}
/* ---------------- main loop ---------------- */
var wT=0,fpsS=[],lastCull=0;
function tick(){var dt=Math.min(.1,app.ticker.deltaMS/1000);wT+=dt;var tn=now();
 if(tgt){camX+=(tgt.x-camX)*Math.min(1,dt*6);camY+=(tgt.y-camY)*Math.min(1,dt*6);if(Math.abs(tgt.x-camX)<.5&&Math.abs(tgt.y-camY)<.5){camX=tgt.x;camY=tgt.y;tgt=null;}apply();}
 BLD.forEach(function(b){var a=b.fade+(b.target-b.fade)*Math.min(1,dt*(RM?99:5));b.fade=a;b.roof.alpha=a;b.front.alpha=a;b.roof.visible=b.front.visible=a>.02;});
 if(wT>.28){wT=0;waterTiles.forEach(function(s){if(s.renderable){s.ph=(s.ph+1)%4;s.texture=WT[s.ph];}});}
 props.forEach(function(p){if(p.d.a==="bob"&&!RM)p.s.y=p.by+Math.round(Math.sin(tn*1.4+p.d.X)*1.5);if(p.d.a==="pigeon"&&!RM){var k=Math.floor(tn*2.2)%9;p.s.y=p.by-(k===3||k===7?2:0)+(k===5?1:0);p.s.scale.x=(Math.floor(tn/4.3)%2)?-1:1;}if(p.wf&&!RM&&p.s.renderable!==false){var ph=Math.floor(tn*7)%4;if(ph!==p.ph){p.ph=ph;p.s.texture=p.wf[ph];}}});
 /* culling (manual, view rect in world px) */
 if(tn-lastCull>.2){lastCull=tn;var vx=-camX/S-64,vy=-camY/S-64,vw=app.screen.width/S+128,vh=app.screen.height/S+128;culls.forEach(function(c){c.o.renderable=!(c.x>vx+vw||c.x+c.w<vx||c.y>vy+vh||c.y+c.h<vy);});waterTiles.forEach(function(s){s.renderable=!(s.x>vx+vw||s.x+32<vx||s.y>vy+vh||s.y+16<vy);});}
 particles(dt);
 /* Phase 3: big trees and rocks turn see-through while a character stands behind them */
 if(tn-(window._occT||0)>.15){window._occT=tn;props.forEach(function(p){var h=p.s.height;if(h<70||!p.s.renderable||!/tree|pine|maple|sakura|bamboo|boulder|palm/.test(p.d.n))return;var w=Math.abs(p.s.width),x0=p.s.x-w/2,y0=p.s.y-h,hit=false;
  for(var i=0;i<actors.length&&!hit;i++){var a=actors[i];if(a.b||a.wx==null||!a.c.visible)continue;if(a.c.zIndex<p.s.zIndex&&a.wx>x0+6&&a.wx<x0+w-6&&a.wy>y0+8&&a.wy-40<p.s.y-6)hit=true;}
  if(!hit&&surge&&surge.on&&surge.c.zIndex<p.s.zIndex&&surge.wx>x0+6&&surge.wx<x0+w-6&&surge.wy>y0+8&&surge.wy-40<p.s.y-6)hit=true;p.tgtA=hit?.42:1;});}
 props.forEach(function(p){if(p.tgtA!=null&&p.s.alpha!==p.tgtA){p.s.alpha+=(p.tgtA-p.s.alpha)*Math.min(1,dt*(RM?99:8));if(Math.abs(p.s.alpha-p.tgtA)<.02)p.s.alpha=p.tgtA;}});
 actors.forEach(function(a){if(a.dog||a.id==="clubby")return;if(!a.path.length){if(!a.arrived){a.arrived=true;a.t=0;a.faceL=!!(SP[a.act]&&SP[a.act].face===1);}if((a.act==="patrol"||a.act==="deliver")&&!a.real){if(!a.legUntil)a.legUntil=tn+(a.act==="deliver"?3:2);else if(tn>a.legUntil){if(tn>a.until)decide(a,true);else nextLeg(a);}}else if(!a.real&&!a.ev&&tn>a.until)decide(a,true);}stepActor(a,dt);animate(a,dt);a.place();
  if(a.chest||a.visor||a.F2)looksTick(a,tn);if(a.torch){var on=isNight()&&a.act==="patrol";a.torch.alpha+=((on?.95:0)-a.torch.alpha)*Math.min(1,dt*4);var fw=(a.dir==="down"?1:-1);a.torch.position.set(a.wx+(a.flip?-1:1)*fw*10,a.wy-4+fw*6);}});
 socialTick(tn);surgeTick(tn,dt);boardTick();buildStakes();smoothZoom();buildTempTag();
 if(clubby){animate(clubby,dt);clubby.place();}
 if(dog){dogThink();stepActor(dog,dt);dogArrive(tn);animate(dog,dt);dog.place();}
 var tod=applyTod();
 actors.forEach(function(a){if(a.wx==null)return;if(a===surge&&!a.on){a.pill.style.display="none";return;}var s=worldToScreen(a.wx,a.wy-a.head-2);var hidden=a.b&&a.b.fade>.6;var off=s.x<-60||s.y<-40||s.x>app.screen.width+60||s.y>app.screen.height+40;a.pill.style.display=off?"none":"";a.pill.style.opacity=hidden?".72":"1";a.pill.style.left=Math.round(s.x)+"px";a.pill.style.top=Math.round(s.y)+"px";
  if(!a.dog&&a.id!=="clubby"&&a!==surge){var L=live(a);a.pill.className="pill "+L.st;var bt="",cls="";if(a.doneUntil&&tn<a.doneUntil){bt="Done \u2713";cls="done";}else if(L.st==="blocked"&&!a.path.length){bt="?";cls="help";}else if(!a.path.length&&SP[a.act]&&SP[a.act].a==="sleep"&&a.arrived){bt="z z";cls="";}else if(a.talkUntil&&tn<a.talkUntil&&!a.real){bt="\u00b7 \u00b7 \u00b7";cls="";}else if(L.st==="working"&&!a.path.length&&focused&&a.b&&a.b.id===focused){bt=L.task||"Working";}
   a.bub.hidden=!bt||off||(hidden&&cls==="");if(bt){a.bub.textContent=bt;a.bub.className="bub "+cls;a.bub.style.left=Math.round(s.x)+"px";a.bub.style.top=Math.round(s.y-20)+"px";}}});
 var f=app.ticker.FPS;fpsS.push(f);if(fpsS.length>300)fpsS.shift();window.V3.fps=Math.round(fpsS.reduce(function(x,y){return x+y;},0)/fpsS.length);
 if(Math.floor(tn)!==window.V3._s){window.V3._s=Math.floor(tn);try{$("clock").textContent=new Date().toLocaleTimeString("en-US",{timeZone:"America/New_York",hour:"numeric",minute:"2-digit"})+" ET \u00b7 "+(tod==="d"?"day":tod==="s"?"sunset":"night");}catch(e){}}}
var partBudget=40;
function cvTex(w,h,f){var c=document.createElement("canvas");c.width=w;c.height=h;f(c.getContext("2d"));return PIXI.Texture.from(c);}
function atmosInit(){if(SNT)return;SNT=cvTex(3,3,function(g){g.fillStyle="#fff";g.fillRect(1,0,1,3);g.fillRect(0,1,3,1);});STT=cvTex(22,1,function(g){g.fillStyle="rgba(255,255,255,.9)";g.fillRect(0,0,22,1);});
 BDT=[cvTex(7,4,function(g){g.fillStyle="#2b2f45";g.fillRect(0,0,1,1);g.fillRect(1,1,2,1);g.fillRect(3,2,1,1);g.fillRect(4,1,2,1);g.fillRect(6,0,1,1);}),cvTex(7,4,function(g){g.fillStyle="#2b2f45";g.fillRect(0,2,1,1);g.fillRect(1,1,2,1);g.fillRect(3,1,1,1);g.fillRect(4,1,2,1);g.fillRect(6,2,1,1);})];
 for(var i=0;i<3;i++){var c=new PIXI.Sprite(GLOWT);c.anchor.set(.5);c.tint=0x0a1020;c.scale.set(5+i*1.5,2.4+i*.6);c.alpha=0;c.ph=i*1.7;c.zIndex=1e9;fx.addChild(c);clouds.push(c);}}
/* day birds cross the view now and then; soft cloud shadows drift by on clear/windy days (both decoration) */
function atmosTick(dt,vx,vy,vw,vh,night,wn){var tn=now(),day=!night&&(wn==="clear"||wn==="wind");
 if(day&&!birds.length&&tn>nextBirds){var n=3+Math.floor(Math.random()*3),y0=vy+vh*(.15+Math.random()*.3),dir=Math.random()<.5?1:-1;for(var i=0;i<n;i++){var b=new PIXI.Sprite(BDT[0]);b.anchor.set(.5);b.scale.set(dir*1.6,1.6);b.x=(dir>0?vx-20:vx+vw+20)-dir*i*9;b.y=y0+(i%2)*6+i*2;b.dir=dir;b.ph=Math.random()*6;b.zIndex=1e9;fx.addChild(b);birds.push(b);}nextBirds=tn+18+Math.random()*20;}
 for(var j=birds.length-1;j>=0;j--){var q=birds[j];q.ph+=dt*7;q.texture=BDT[Math.floor(q.ph)%2];q.x+=q.dir*(wn==="wind"?70:45)*dt;q.y+=Math.sin(q.ph*.3)*3*dt;if(q.x<vx-60||q.x>vx+vw+60||night){fx.removeChild(q);birds.splice(j,1);}}
 clouds.forEach(function(c,i){c.visible=day&&!RM;if(!c.visible)return;c.ph+=dt*(wn==="wind"?.03:.012);var t=(c.ph%1),X=6+t*44,Y=10+i*16+Math.sin(t*6)*2,p=wp(X,Y,0);c.x=p.x;c.y=p.y;c.alpha=.08*Math.min(1,Math.sin(Math.PI*t)*3);});}
var stakesBuilt=false;function buildStakes(){if(stakesBuilt||!W.reserved)return;stakesBuilt=true;
 /* V3-052: wooden stakes + rope along the open sides of the reserved plots, so the saved ground reads as reserved */
 var lines=[[[50,0.6],[50,13]],[[50,13],[55.6,13]],[[14,41.4],[14,55.6]]];lines.forEach(function(L){var a=L[0],b=L[1],d=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.round(d/2));var prev=null;
  for(var i=0;i<=n;i++){var X=a[0]+(b[0]-a[0])*i/n,Y=a[1]+(b[1]-a[1])*i/n;if(BLOCK[Math.floor(X)*64+Math.floor(Y)]&&i&&i<n)continue;var p=wp(X,Y,lvl(Math.min(MW-1,Math.floor(X)),Math.min(MH-1,Math.floor(Y)))*16);
   var g=new PIXI.Graphics();g.beginFill(0x3b2412).drawRect(-2,-13,4,14).endFill();g.beginFill(0x8a5a2b).drawRect(-1,-13,2,13).endFill();g.beginFill(0xd9b26a).drawRect(-2,-13,4,2).endFill();g.beginFill(0xffffff).drawRect(-2,-9,4,2).endFill();
   g.position.set(Math.round(p.x),Math.round(p.y));g.zIndex=(X+Y)*1000;objs.addChild(g);stakes.push(g);
   if(prev){var r=new PIXI.Graphics();r.lineStyle(1,0xe8d7a8,1);r.moveTo(prev.x-g.x,prev.y-g.y-10);r.quadraticCurveTo((prev.x-g.x)/2,(prev.y-g.y)/2-7,0,-10);r.position.copyFrom(g.position);r.zIndex=g.zIndex-1;objs.addChild(r);stakes.push(r);}prev=g.position.clone();}});}
/* V3-050: below 1x the pixel art is minified with linear filtering instead of nearest, so the overview does not shimmer */
var smoothOn=false;function smoothZoom(){var want=S<1;if(want===smoothOn)return;smoothOn=want;var m=want?PIXI.SCALE_MODES.LINEAR:PIXI.SCALE_MODES.NEAREST;Object.keys(PIXI.utils.BaseTextureCache).forEach(function(k){var b=PIXI.utils.BaseTextureCache[k];if(b&&b.scaleMode!==m)b.scaleMode=m;});}
/* V3-040: tiny generated lo-fi soundscape. Off by default; starts only after a tap on "Sound". */
var SND={on:false,ac:null};
function sndStart(){if(SND.ac){SND.ac.resume();return;}var C=window.AudioContext||window.webkitAudioContext;if(!C)return;var ac=new C(),M=ac.createGain();M.gain.value=.18;M.connect(ac.destination);SND.ac=ac;SND.M=M;
 var lp=ac.createBiquadFilter();lp.type="lowpass";lp.frequency.value=900;lp.connect(M);
 var nb=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate),d=nb.getChannelData(0);for(var i=0;i<d.length;i++)d[i]=Math.random()*2-1;
 var rn=ac.createBufferSource();rn.buffer=nb;rn.loop=true;var rf=ac.createBiquadFilter();rf.type="lowpass";rf.frequency.value=1200;var rg=ac.createGain();rg.gain.value=0;rn.connect(rf);rf.connect(rg);rg.connect(M);rn.start();SND.rain=rg;
 var CH=[[174.6,220,261.6,329.6],[164.8,196,246.9,293.7],[146.8,174.6,220,261.6],[130.8,164.8,196,246.9]],ci=0;
 function chord(){if(!SND.on)return;var t=ac.currentTime;CH[ci%4].forEach(function(f,k){var o=ac.createOscillator(),g=ac.createGain();o.type=k?"triangle":"sine";o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.05,t+.6);g.gain.linearRampToValueAtTime(0,t+3.9);o.connect(g);g.connect(lp);o.start(t);o.stop(t+4);});
  if(Math.random()<.6){var c=ac.createBufferSource(),cg=ac.createGain();c.buffer=nb;cg.gain.value=.025;var hp=ac.createBiquadFilter();hp.type="highpass";hp.frequency.value=3000;c.connect(hp);hp.connect(cg);cg.connect(M);c.start(t,Math.random(),.05);}
  var night=isNight();if(!night&&Math.random()<.5){var b=ac.createOscillator(),bg=ac.createGain();b.type="sine";b.frequency.setValueAtTime(2600,t+1);b.frequency.exponentialRampToValueAtTime(3400,t+1.12);bg.gain.setValueAtTime(0,t+1);bg.gain.linearRampToValueAtTime(.03,t+1.03);bg.gain.linearRampToValueAtTime(0,t+1.15);b.connect(bg);bg.connect(M);b.start(t+1);b.stop(t+1.2);}
  if(night){for(var j=0;j<3;j++){var cr=ac.createOscillator(),crg=ac.createGain(),tt=t+.5+j*.18;cr.frequency.value=4300;crg.gain.setValueAtTime(0,tt);crg.gain.linearRampToValueAtTime(.012,tt+.02);crg.gain.linearRampToValueAtTime(0,tt+.09);cr.connect(crg);crg.connect(M);cr.start(tt);cr.stop(tt+.1);}}
  SND.rain.gain.setTargetAtTime(wxNow()==="rain"?.05:0,t,.8);ci++;SND.timer=setTimeout(chord,4000);}
 SND.chord=chord;}
function sndToggle(){SND.on=!SND.on;var b=$("snd");if(b){b.textContent="Sound: "+(SND.on?"on":"off");b.setAttribute("aria-pressed",SND.on?"true":"false");b.classList.toggle("on",SND.on);}
 if(SND.on){sndStart();if(SND.ac){SND.ac.resume();clearTimeout(SND.timer);SND.chord();}}else{clearTimeout(SND.timer);if(SND.ac)SND.ac.suspend();}}
(function(){var b=document.getElementById("snd");if(b)b.addEventListener("click",sndToggle);})();
/* V3-037: keyboard + screen reader. Esc closes the card / ops view, arrows (or WASD) pan, + / - zoom, B opens the bot list. */
var kbMode=false;document.addEventListener("pointerdown",function(){kbMode=false;},true);
document.addEventListener("keydown",function(e){var t=e.target,typing=t&&(/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)||t.isContentEditable);if(typing||e.metaKey||e.ctrlKey||e.altKey)return;kbMode=true;var k=e.key;
 if(k==="Escape"){if(closeCard()){e.preventDefault();return;}var o=$("ops");if(!o.hidden){o.hidden=true;$("bOps").classList.remove("on");$("bOps").setAttribute("aria-expanded","false");$("bOps").focus();e.preventDefault();return;}var bl=$("botlist");if(bl&&!bl.hidden){botList(false);e.preventDefault();}return;}
 var inList=t&&t.closest&&t.closest("#botlist,#ops,#card,#hist,#hudMore");var P={ArrowLeft:[1,0],ArrowRight:[-1,0],ArrowUp:[0,1],ArrowDown:[0,-1],a:[1,0],d:[-1,0],w:[0,1],s:[0,-1]}[k];
 if(P&&!inList&&!(t&&t.tagName==="BUTTON"&&/^[wasd]$/.test(k))){camX+=P[0]*80;camY+=P[1]*80;tgt=null;apply();e.preventDefault();return;}
 if((k==="+"||k==="=")&&!inList){zoomBy(.5);e.preventDefault();return;}if((k==="-"||k==="_")&&!inList){zoomBy(-.5);e.preventDefault();return;}
 if((k==="b"||k==="B")&&!inList){botList(true);e.preventDefault();}});
function botList(show){var bl=$("botlist"),bb=$("bBots");if(!bl)return;if(show===undefined)show=bl.hidden;bl.hidden=!show;if(bb){bb.setAttribute("aria-expanded",show?"true":"false");bb.classList.toggle("on",show);}if(!show){if(bb)bb.focus();return;}
 bl.innerHTML="";el("h3","",bl,"Bots in the village");var ul=el("ul","",bl);actors.filter(function(a){return!a.dog&&a!==surge;}).concat(dog?[dog]:[]).forEach(function(a){var li=el("li","",ul),b=el("button","btn",li,a.name+(a.id==="clubby"?" (host)":""));
  var L=a.dog||a.id==="clubby"?null:live(a);b.setAttribute("aria-label",a.name+(L?", status "+(OPS.label[L.st]||"no data"):"")+". Show in the village");b.onclick=function(){jumpTo(a);};});
 var f=ul.querySelector("button");if(f)f.focus();}
(function(){var b=$("bBots");if(b)b.addEventListener("click",function(){botList();});})();
var tagBuilt=false;function buildTempTag(){if(tagBuilt)return;tagBuilt=true;
 /* V3-067: generic paper temp tag (the word TEMP only; no business name, no numbers) hanging on the wall by Axel's toolbox */
 var tex=PIXI.Texture.from(A+"temp-tag.png");var sp=new PIXI.Sprite(tex);sp.anchor.set(.5,1);
 var X=21.55,Y=39.35,L=lvl(Math.floor(X),Math.floor(Y))*16,p=wp(X,Y,L);
 sp.position.set(Math.round(p.x)+6,Math.round(p.y)-10);sp.zIndex=zFor(X,Y)+2;objs.addChild(sp);props.push({s:sp,d:{n:"temp-tag",X:X,Y:Y,card:"garage"}});}
function particles(dt){if(RM)return;var night=isNight()||todMode==="night";var fps=window.V3.fps||60;if(fps<35)partBudget=Math.max(8,partBudget-1);else if(fps>50)partBudget=Math.min(40,partBudget+1);
 var vx=-camX/S,vy=-camY/S,vw=app.screen.width/S,vh=app.screen.height/S;
 var wn=wxNow(),wet=wn==="rain";if(wet)night=true;var snowy=wn==="snow";var sea=season(),windy=wn==="wind";atmosInit();
 var ns=snowy?Math.max(110,partBudget*5):0;while(snow.length<ns){var f=new PIXI.Sprite(SNT);f.position.set(vx+Math.random()*vw,vy+Math.random()*vh);f.ph=Math.random()*6;f.sp=10+Math.random()*14;f.alpha=.75+Math.random()*.25;fx.addChild(f);snow.push(f);}while(snow.length>ns)fx.removeChild(snow.pop());
 snow.forEach(function(f){f.ph+=dt;f.x+=Math.sin(f.ph*1.3)*8*dt-4*dt;f.y+=f.sp*dt;if(f.y>vy+vh||f.x<vx-10){f.x=vx+Math.random()*(vw+20);f.y=vy-6;}});
 var nw=windy?Math.round(partBudget*.6):0;while(streaks.length<nw){var k=new PIXI.Sprite(STT);k.position.set(vx+Math.random()*vw,vy+Math.random()*vh);k.alpha=0;k.ph=Math.random();fx.addChild(k);streaks.push(k);}while(streaks.length>nw)fx.removeChild(streaks.pop());
 streaks.forEach(function(k){k.ph+=dt*.5;k.x+=140*dt;k.alpha=.35*Math.sin(Math.PI*Math.min(1,k.ph));if(k.ph>1||k.x>vx+vw){k.ph=0;k.x=vx-30+Math.random()*vw*.5;k.y=vy+Math.random()*vh;}});
 atmosTick(dt,vx,vy,vw,vh,night,wn);
 var nr=wet?Math.max(90,partBudget*4):0;while(rain.length<nr){var r=new PIXI.Sprite(RT);r.position.set(vx+Math.random()*vw,vy+Math.random()*vh);r.rotation=.18;r.alpha=.8;fx.addChild(r);rain.push(r);}while(rain.length>nr)fx.removeChild(rain.pop());
 rain.forEach(function(r){r.x-=40*dt;r.y+=220*dt;if(r.y>vy+vh||r.x<vx-10){r.x=vx+Math.random()*(vw+40);r.y=vy-8;}});
 if(FOUNT){var nd=Math.min(24,partBudget);while(drops.length<nd){var q=new PIXI.Sprite(DT);q.life=Math.random();fx.addChild(q);drops.push(q);q.zIndex=1e9;}drops.forEach(function(q){q.life+=dt*.9;if(q.life>1){q.life=0;q.vx=(Math.random()-.5)*16;q.vy=-22-Math.random()*12;q.x=FOUNT.x+(Math.random()-.5)*4;q.y=FOUNT.y;}q.x+=q.vx*dt;q.vy+=60*dt;q.y+=q.vy*dt;q.alpha=.9*(1-q.life);});}
 var np=night||snowy||sea==="winter"?0:partBudget;while(petals.length<np){var p=new PIXI.Sprite(PT);p.tint=sea==="autumn"?0xe8892f:sea==="summer"?0xb8e07a:0xffffff;p.position.set(vx+Math.random()*vw,vy+Math.random()*vh);p.vx=6+Math.random()*8;p.vy=8+Math.random()*10;p.ph=Math.random()*6;fx.addChild(p);petals.push(p);}
 while(petals.length>np){fx.removeChild(petals.pop());}
 petals.forEach(function(p){p.ph+=dt*(windy?4:2);p.x+=(p.vx*(windy?5:1)+Math.sin(p.ph)*6)*dt;p.y+=p.vy*dt;if(p.y>vy+vh||p.x>vx+vw||p.x<vx-20||p.y<vy-40){p.x=vx+Math.random()*vw;p.y=vy-10;}});
 var nf=night&&!snowy?Math.round(partBudget*.6):0;while(flies.length<nf){var q=new PIXI.Sprite(FT);q.anchor.set(.5);q.blendMode=PIXI.BLEND_MODES.ADD;var c=[[46,31],[28,12],[47,18],[20,25],[40,28]][flies.length%5];var w2=wp(c[0]+Math.random()*4-2,c[1]+Math.random()*4-2,10);q.bx=w2.x;q.by=w2.y;q.ph=Math.random()*6;lights.addChild(q);flies.push(q);}
 while(flies.length>nf)lights.removeChild(flies.pop());flies.forEach(function(q){q.ph+=dt;q.x=q.bx+Math.sin(q.ph*.7)*14;q.y=q.by+Math.cos(q.ph*.9)*8;q.alpha=.5+.5*Math.sin(q.ph*3);});}
/* hidden-tab pause, idle frame cap and the Motion toggle live in js/power.js (Phase F) */
if(window.COPower)COPower.attach(app,{onRM:function(v){RM=v;fx.visible=!v;}});else document.addEventListener("visibilitychange",function(){if(document.hidden)app.ticker.stop();else app.ticker.start();});
window.V3={ready:false,doing:function(id){var a=byId(id);if(!a||a.dog||a===surge)return null;if(a.id==="clubby")return{text:"hosting at Reception",real:false};return{text:doing(a),real:!!a.real,walking:a.path.length>0};},
 dogCoverActors:function(){var d0=dog.sp.getBounds(),A2=d0.width*d0.height,o=[];if(!A2)return o;actors.forEach(function(a){if(a===dog||!a.c.visible||a.c.parent!==dog.c.parent||a.c.zIndex<=dog.c.zIndex)return;var b=a.sp.getBounds(),w=Math.min(b.right,d0.right)-Math.max(b.left,d0.left),h=Math.min(b.bottom,d0.bottom)-Math.max(b.top,d0.top);if(w>0&&h>0)o.push({id:a.id,frac:+(w*h/A2).toFixed(2)});});return o;},
 power:function(){return window.COPower?COPower.state():null;},rm:function(){return RM;},botList:function(v){botList(v);return!$("botlist").hidden;},kb:function(){return kbMode;},camPos:function(){return[Math.round(camX),Math.round(camY),S];},sound:function(){sndToggle();return SND.on;},focusBot:focusBot,boardText:function(){return boardTxt?boardTxt.text:null;},openJobs:openJobs,boardCard:function(){objCard("board","hq");return $("card").textContent;},toasts:function(){return[].map.call(document.querySelectorAll("#toasts .toast"),function(d){return d.textContent;});},looks:function(){var L=byId("lumi"),P=byId("finance"),Q=byId("postman");return{chest:L&&L.chest?+L.chest.alpha.toFixed(2):null,fly:L&&L.fly?+L.fly.alpha.toFixed(2):null,visor:P&&P.visor?+P.visor.alpha.toFixed(2):null,pierceNoPigeon:Q?Q.F===Q.F2:null,roofPigeon:roofPigeon?roofPigeon.s.visible:null};},dogCover:function(){var d0=dog.c.getBounds(),d={left:d0.left,right:d0.right,top:d0.top,bottom:d0.top+d0.height*.6},A2=(d.right-d.left)*(d.bottom-d.top),o=[];props.concat(furnSprites).forEach(function(p){var s=p.s;if(!s||!s.renderable||!s.visible||s.alpha<.5||s.parent!==dog.c.parent||s.zIndex<=dog.c.zIndex)return;var b=s.getBounds(),w=Math.min(b.right,d.right)-Math.max(b.left,d.left),h=Math.min(b.bottom,d.bottom)-Math.max(b.top,d.top);if(w>0&&h>0&&w*h>A2*.25)o.push((p.d&&p.d.n)||(p.f&&p.f.n)||"?");});return o;},windowDog:WINDOW_DOG,event:function(k){var e=startEvent(k,true);return e?{k:e.k,who:e.who.map(function(a){return a.id;}),spots:e.who.map(function(a){return a.act;})}:null;},
 events:function(){return events.map(function(e){return{k:e.k,who:e.who.map(function(a){return a.id;}),spots:e.who.map(function(a){return a.act;}),arrived:e.who.filter(function(a){return!a.path.length;}).length};});},
 surge:function(){if(!surge)return null;if(arguments[0]==="now"){surge.next=0;if(arguments[1]!=null){surge.forceIdx=arguments[1];surge.on=false;}}return{on:!!surge.on,phase:surge.phase||null,X:+surge.X.toFixed(1),Y:+surge.Y.toFixed(1)};},
 weather:function(m){if(m){wxMode=m;var b=document.getElementById("wx");if(b)b.textContent=wxLabel();wxChanged();}return wxNow();},season:season,flock:function(){nextBirds=0;},atmos:function(){return{wx:wxNow(),season:season(),rain:rain.length,snow:snow.length,petals:petals.length,streaks:streaks.length,birds:birds.length,clouds:clouds.filter(function(c){return c.visible;}).length,flies:flies.length,stakes:stakes.length,smooth:smoothOn,sound:SND.on};},
 dog:function(){return{mode:dog.mode,pose:dog.pose,X:+dog.X.toFixed(1),Y:+dog.Y.toFixed(1),path:dog.path.length,frame:dog.F.indexOf(dog.sp.texture)};},
 frame:function(id){var a=id==="surge"?surge:byId(id);return a?{f:a.F.indexOf(a.sp.texture),n:a.F.length,w:a.F[0].width,h:a.F[0].height,ev:a.ev?a.ev.k:null,talk:!!(a.talkUntil>now())}:null;},
 spotIn:function(k){var s=SP[k];return s?!!s.b:null;},zdbg:function(){var o={};props.forEach(function(p){if(/carport|garage|post-office|counting/.test(p.d.n))o[p.d.n]=[p.s.zIndex,p.s.parent===objs,p.s.x,p.s.y,p.s.alpha];});BLD.forEach(function(b){o[b.id]=[b.c.zIndex,b.c.parent===objs,b.zKey];});var c=byId("rental");o.copi=[c.c.zIndex,c.X,c.Y,c.act];return o;},areaCardTest:function(k){var p=W.props.filter(function(d){return d.card===k;})[0];if(!p)return"";areaCard(k,p);return $("card").textContent;},endEvents:function(){events.slice().forEach(endEvent);nextSocial=now()+120;return events.length;},dogTo:function(m,id){if(m==="window"){dog.mode="window";routeDog(WINDOW_DOG);dog.hold=10;return m;}if(m==="pbench"){dog.mode="pbench";routeDog([51,31]);dog.hold=16;return m;}if(m==="house"){dog.mode="house";routeDog([40,44]);dog.hold=14;}else if(m==="pet"){var b=id?byId(id):bots().filter(function(a){return!isReal(a)&&!a.b;})[0];if(b){b.path=[];dog.mode="follow";dog.with=b;routeDog(nextTo(b));dog.hold=6;return b.id;}}return dog.mode;},
 card:function(id){var a=byId(id);if(a)tapActor(a);return $("card").textContent;},surgeCard:function(){surgeCard();return $("card").textContent;},_torch:function(){var p=byId("postman");return{wx:p.wx,wy:p.wy,tx:p.torch.x,ty:p.torch.y,a:p.torch.alpha,par:p.c.parent===objs,b:p.b?p.b.id:null};},torch:function(){var p=byId("postman");return p&&p.torch?+p.torch.alpha.toFixed(2):null;},pinchTest:function(r){var s0=S;ptrs={a:{x:100,y:100},b:{x:200,y:100}};pinch={d:100};ptrs.b={x:100+100*r,y:100};pinchMove();ptrs={};pinch=null;return[s0,S];},
 waterAnim:function(){return props.filter(function(p){return p.wf;}).map(function(p){return p.d.n+":"+p.ph;});},fps:0,focus:function(id){focusB(id||"hq");},back:unfocus,tapDog:function(){dogTap();},tod:function(m){todMode=m;syncTodBtns();decideAll(true);},
 actors:function(){return actors.map(function(a){return{id:a.id,X:+a.X.toFixed(2),Y:+a.Y.toFixed(2),b:a.b?a.b.id:null,act:a.act,real:!!a.real,path:a.path.length};});},
 go:function(id,k){var a=byId(id);if(a&&(SP[k]||k==="patrol"||k==="deliver")&&!a.real)setAct(a,k,false,120);},
 route:function(s,t,dog){var p=astar(s,t,dog);return p?p.length:null;},spots:function(){var o={};W.spots.forEach(function(s){var p=astar([16,24],s.t);o[s.id]=p?p.length:null;});return o;},
 cam:function(x,y,s){if(s)userZoom=S=s;var p=wp(x,y,0);camX=Math.round(app.screen.width/2-p.x*S);camY=Math.round(app.screen.height/2-p.y*S);tgt=null;apply();},
 stats:function(){var n=0,r=0;(function c(o){n++;if(o.renderable&&o.visible)r++;(o.children||[]).forEach(c);})(app.stage);return{objects:n,renderableish:r,renderer:app.renderer.type===PIXI.RENDERER_TYPE.WEBGL?"webgl":app.renderer.type===PIXI.RENDERER_TYPE.CANVAS?"canvas":"other",reason:window.V3R?V3R.reason:"",tint:tintKey,S:S};},
 confetti:confetti,tile:function(x,y){return tileAt(x,y);},walk:function(x,y,d){return walkT(x,y,d);},step:function(a,b,c,d){return canStep(a,b,c,d);},astar:function(s,t,dog){return astar(s,t,dog);},astarRef:function(s,t,dog){return astarRef(s,t,dog);},fsmProbe:function(id){var a=byId(id);if(!a)return false;a.real=true;fsmCheck();return Object.keys(FSM.viol).filter(function(k){return k.indexOf(id+"|")===0;});},fsm:function(){var c={};FSM.log.forEach(function(e){var k=e.from+">"+e.to;c[k]=(c[k]||0)+1;});return{err:FSM.err||null,transitions:FSM.n,checks:FSM.checks,broken:FSM.bad.slice(),pending:Object.keys(FSM.viol),counts:c,last:FSM.log.slice(-8)};},worldData:function(){return window.V3._w0?JSON.parse(window.V3._w0):null;},walkHash:function(dog){var h=0,x,y;for(x=0;x<MW;x++)for(y=0;y<MH;y++)if(walkT(x,y,dog))h=(h*31+x*64+y+1)|0;return h;},grid:function(){return[MW,MH];},fade:function(id){return buildings[id].fade;},bridges:function(){return BRIDGES.length;},nBuildings:function(){return BLD.length;},inside:function(x,y){var b=BAT[x*64+y];return b?b.id:null;}};
}
