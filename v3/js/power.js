/* Club Office V3 - power and motion module (Phase F). Plain ES5, no dependencies. Load before game.js.
   - Reduced motion: on if the OS asks (prefers-reduced-motion), with ?rm=1, or with the Motion button (remembered in this browser).
   - Hidden tab: the render loop stops while the tab is hidden and restarts when it is visible again.
   - Battery-friendly: after IDLE_S seconds with no input the frame rate is capped (30 fps; 20 fps if the battery is low and not charging).
     Any pointer, wheel, key or touch input lifts the cap straight away. ?fps=N forces a cap (for testing on real hardware). */
(function(){"use strict";
var Q=new URLSearchParams(location.search),KEY="clubOffice.v3.motion",IDLE_S=20,IDLE_FPS=30,LOW_BATT_FPS=20;
var mq=window.matchMedia?matchMedia("(prefers-reduced-motion: reduce)"):null;
function stored(){try{return localStorage.getItem(KEY);}catch(e){return null;}}
function computeRM(){var s=stored();if(Q.get("rm")==="1")return true;if(Q.get("rm")==="0")return false;if(s==="reduced")return true;if(s==="full")return false;return!!(mq&&mq.matches);}
var rm=computeRM(),app=null,opts={},lastInput=Date.now(),lowBatt=false,forced=+Q.get("fps")||0,cap=0,paused=false,pauses=0;
function setBodyClass(){if(document.body)document.body.classList.toggle("rm",rm);}
function label(){var b=document.getElementById("motion");if(!b)return;b.textContent="Motion: "+(rm?"reduced":"full");b.setAttribute("aria-pressed",rm?"true":"false");}
function applyCap(){if(!app)return;var idle=(Date.now()-lastInput)/1000>IDLE_S;var want=forced||(lowBatt?LOW_BATT_FPS:(idle||rm)?IDLE_FPS:0);if(want!==cap){cap=want;app.ticker.maxFPS=want;}}
function input(){lastInput=Date.now();if(cap&&!forced)applyCap();}
["pointerdown","pointermove","wheel","keydown","touchstart"].forEach(function(t){window.addEventListener(t,input,{passive:true,capture:true});});
function vis(){if(!app)return;if(document.visibilityState==="hidden"){if(!paused){paused=true;pauses++;app.ticker.stop();}}else if(paused){paused=false;lastInput=Date.now();app.ticker.start();}}
document.addEventListener("visibilitychange",vis);
if(mq&&mq.addEventListener)mq.addEventListener("change",function(){if(stored()==null&&!Q.get("rm"))set(mq.matches,false);});
try{if(navigator.getBattery)navigator.getBattery().then(function(b){function u(){lowBatt=!b.charging&&b.level<=.2;applyCap();}u();b.addEventListener("levelchange",u);b.addEventListener("chargingchange",u);}).catch(function(){});}catch(e){}
function set(v,remember){rm=!!v;if(remember){try{localStorage.setItem(KEY,rm?"reduced":"full");}catch(e){}}setBodyClass();label();applyCap();if(opts.onRM)try{opts.onRM(rm);}catch(e){}}
document.addEventListener("DOMContentLoaded",function(){setBodyClass();label();var b=document.getElementById("motion");if(b)b.addEventListener("click",function(){set(!rm,true);});});
if(document.readyState!=="loading"){setBodyClass();label();var b0=document.getElementById("motion");if(b0)b0.addEventListener("click",function(){set(!rm,true);});}
window.COPower={rm:function(){return rm;},
 attach:function(a,o){app=a;opts=o||{};applyCap();vis();if(rm&&opts.onRM)opts.onRM(rm);setInterval(applyCap,1000);},
 setReducedMotion:function(v){set(v,true);},
 state:function(){return{reducedMotion:rm,maxFPS:app?app.ticker.maxFPS:null,idle:(Date.now()-lastInput)/1000>IDLE_S,lowBattery:lowBatt,forcedFPS:forced,paused:paused,tickerStarted:app?app.ticker.started:null,pauses:pauses};},
 _idleNow:function(){lastInput=0;applyCap();return cap;}};
})();
