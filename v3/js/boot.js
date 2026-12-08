/* Club Office V3 boot (extracted from game.js in Phase F, unchanged logic): pick WebGL, then Canvas 2D, then a still picture, then start V3main(). Load after game.js. */
/* ---------------- renderer selection: WebGL first, Canvas 2D fallback, then a still picture ---------------- */
(function(){var Q=new URLSearchParams(location.search),want=(Q.get("renderer")||"").toLowerCase();
 window.V3R={mode:"webgl",reason:""};
 function el(i){return document.getElementById(i);}
 window.V3badge=function(){var b=el("rmode");if(!b)return;b.textContent="Lightweight mode · "+(V3R.mode==="static"?"still picture":"Canvas 2D")+" (no WebGL)";b.title=V3R.reason;b.hidden=false;};
 function showStill(){var st=el("stage");if(st&&!st.querySelector("img.still")){var im=new Image();im.className="still";im.alt="Club Office campus";im.src="assets/out/campus-still.jpg";st.appendChild(im);}}
 window.V3hideStill=function(){var st=el("stage"),im=st&&st.querySelector("img.still");if(im)im.remove();var e=el("err");if(e)e.hidden=true;};
 window.V3static=function(why){V3R.mode="static";V3R.reason=why||"no renderer";showStill();V3badge();
  var e=el("err");if(e){e.textContent="The live village could not start, so a still picture of the campus is shown. Live status, the Ops view and History still work.";e.hidden=false;}};
 window.V3fallback=function(why){V3R.mode="canvas";V3R.reason=why;showStill();var s=document.createElement("script");s.src="vendor/pixi-legacy.min.js";s.onload=function(){try{V3main();}catch(e){console.error(e);V3static("Canvas renderer failed");}};s.onerror=function(){V3static("Canvas renderer did not load");};document.head.appendChild(s);};
 function hasGL(){try{return!!(window.PIXI&&PIXI.utils&&PIXI.utils.isWebGLSupported());}catch(e){return false;}}
 if(want==="static"){V3static("forced by ?renderer=static");return;}
 if(want==="canvas"){V3fallback("forced by ?renderer=canvas");return;}
 if(!window.PIXI||!hasGL()){V3fallback(window.PIXI?"WebGL is not available":"main renderer did not load");return;}
 V3main();})();
