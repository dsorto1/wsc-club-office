/* Club Office V3 - live status layer + ops dashboard.
   Independent of the game renderer: works even if WebGL/Pixi fails.
   Source of truth: ../status.json (read-only, never written). */
(function(){"use strict";
var $=function(i){return document.getElementById(i);};
var ROSTER=[["hermes","Juno"],["quest","Quest"],["lumi","Lumi"],["emilia","Emi"],["dealer","Axel"],["rental","Copi"],["finance","Plata"],["postman","Pierce"],["claw","Holt"]];
var ALIAS={openclaw:"claw",holt:"claw",juno:"hermes",emi:"emilia",axel:"dealer",copi:"rental",plata:"finance",pierce:"postman"};
var NAMEOF={};ROSTER.forEach(function(r){NAMEOF[r[0]]=r[1];ALIAS[r[1].toLowerCase()]=r[0];ALIAS[r[0]]=r[0];});
var STATES=["working","available","queued","waiting","blocked","offline","unknown","stale"];
var LABEL={working:"working",available:"available",queued:"queued",waiting:"waiting",blocked:"needs help",offline:"offline",unknown:"no data",stale:"stale data"};
var STALE_MS=20000;
function clean(s,n){s=String(s==null?"":s).replace(/[\u0000-\u001f\u007f]/g," ").replace(/\s+/g," ").trim();
 /* never surface anything that looks like a secret or an internal prompt */
 if(/(sk-[A-Za-z0-9]{8,}|api[_-]?key|password|passwd|secret|token\s*[:=]|bearer\s+[a-z0-9]|system prompt|BEGIN [A-Z ]*PRIVATE KEY)/i.test(s))return"(hidden)";
 return s.length>n?s.slice(0,n-1)+"\u2026":s;}
function classify(raw){var s=String(raw==null?"":raw).toLowerCase().trim().replace(/[_-]+/g," ");
 if(s==="working")return"working";
 if(/^(blocked|error|failed|failing|stuck|needs help|help)$/.test(s))return"blocked";
 if(/^(offline|down|disconnected|unreachable)$/.test(s))return"offline";
 if(/^(queued|pending|scheduled)$/.test(s))return"queued";
 if(/^(waiting|waiting on input|awaiting)$/.test(s))return"waiting";
 if(/^(available|idle|sleeping|asleep|off|off duty|resting|done|standby|paused)$/.test(s))return"available";
 return"unknown";}
var B={};ROSTER.forEach(function(r){B[r[0]]={id:r[0],name:r[1],st:"unknown",task:"",raw:"",seen:false};});
var listeners=[],lastOk=0,lastData=null,first=true;
var HK="clubOffice.v3.history",SK="clubOffice.v3.seenDone",CK="clubOffice.v3.current",FK="clubOffice.v3.feed";
function ls(k){try{var v=JSON.parse(localStorage.getItem(k)||"null");return v&&typeof v==="object"?v:{};}catch(e){return{};}}
function lss(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}}
var HIST=ls(HK),SEEN=ls(SK),CUR=ls(CK),FEED=(function(){var f=ls(FK);return Array.isArray(f.l)?f.l.slice(0,40):[];})(),FILTER="all";
function feedAdd(e){FEED.unshift(e);FEED=FEED.slice(0,40);lss(FK,{l:FEED});}
function emit(ev){listeners.forEach(function(f){try{f(ev);}catch(e){}});}
function apply(d){
 if(!d||typeof d!=="object"||!Array.isArray(d.bots))throw new Error("bad shape");
 var nw={};d.bots.slice(0,50).forEach(function(e){if(!e||typeof e!=="object")return;var id=typeof e.id==="string"?ALIAS[e.id.trim().toLowerCase()]:null;if(!id&&typeof e.name==="string")id=ALIAS[e.name.trim().toLowerCase()];if(!id||nw[id])return;nw[id]={st:classify(e.state),task:clean(e.task,80),raw:clean(e.state,24)};});
 var now=Date.now();
 Object.keys(B).forEach(function(id){var b=B[id],n=nw[id];var was=b.st;
  if(!n){b.st="unknown";b.task="";b.seen=false;}else{b.st=n.st;b.task=n.st==="working"||n.st==="blocked"||n.st==="queued"||n.st==="waiting"?n.task:"";b.seen=true;}
  if(b.st==="working"){if(!CUR[id]||CUR[id].task!==b.task)CUR[id]={task:b.task,start:now};}
  else if(CUR[id]&&was==="working"&&(b.st==="available")){ /* verified completion: working -> available, observed live */
   var key=id+"|"+CUR[id].task+"|"+CUR[id].start;
   if(!SEEN[key]){SEEN[key]=now;var L=Array.isArray(HIST[id])?HIST[id]:[];L.unshift({task:CUR[id].task||"a job",end:now});HIST[id]=L.slice(0,8);if(!first)emit({type:"done",id:id,task:CUR[id].task});}
   delete CUR[id];}
  else if(CUR[id]&&b.st!=="working"&&b.st!=="blocked"&&b.st!=="unknown"){delete CUR[id];}
  if(!first&&was!==b.st){feedAdd({id:id,from:was,to:b.st,task:b.task,t:now});emit({type:"state",id:id,from:was,to:b.st,task:b.task});}});
 var ks=Object.keys(SEEN);if(ks.length>200){ks.sort(function(a,b){return SEEN[a]-SEEN[b];});ks.slice(0,ks.length-200).forEach(function(k){delete SEEN[k];});}
 lss(HK,HIST);lss(SK,SEEN);lss(CK,CUR);
 lastData={updated:clean(d.updated,40),note:clean(d.note,160)};first=false;emit({type:"update"});}
function markStale(){var stale=lastOk&&Date.now()-lastOk>STALE_MS;if(stale){Object.keys(B).forEach(function(id){if(B[id].st!=="stale"){B[id].prev=B[id].st;}B[id].st="stale";});emit({type:"update"});}
 var n=$("notice");n.textContent=lastOk?"Status feed paused - showing last known data as stale":"Status feed unavailable - all bots shown as no data";n.hidden=false;}
function poll(){var p;try{p=fetch("../status.json?t="+Date.now(),{cache:"no-store"});}catch(e){p=Promise.reject(e);}
 p.then(function(r){if(!r.ok)throw new Error("http "+r.status);return r.json();}).then(function(d){apply(d);lastOk=Date.now();$("notice").hidden=true;render();})
 .catch(function(){if(Date.now()-lastOk>STALE_MS||!lastOk)markStale();render();});}
/* "YYYY-MM-DD HH:MM ET" (as written in status.json) -> ms, using the real America/New_York offset for that date */
function etParse(str){var m=/^(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})/.exec(String(str||""));if(!m)return null;
 var guess=Date.UTC(+m[1],+m[2]-1,+m[3],+m[4],+m[5]);try{var p=new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",hour12:false,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit"}).formatToParts(new Date(guess)),o={};p.forEach(function(x){o[x.type]=x.value;});
 var asET=Date.UTC(+o.year,+o.month-1,+o.day,+o.hour%24,+o.minute);return guess+(guess-asET);}catch(e){return null;}}
function ago(ms){var m=Math.max(0,Math.round((Date.now()-ms)/60000));if(m<1)return"just now";if(m<60)return m+" min ago";var h=Math.floor(m/60);if(h<48)return h+" h "+(m%60)+" min ago";return Math.floor(h/24)+" days ago";}
function fileAge(){var t=lastData&&etParse(lastData.updated);return t?{ms:t,ago:ago(t),old:Date.now()-t>864e5}:null;}
function counts(){var c={};STATES.forEach(function(k){c[k]=0;});Object.keys(B).forEach(function(id){c[B[id].st]++;});return c;}
function chip(){var e=$("live");if(!e)return;var c=counts();var open=c.working+c.queued+c.waiting;e.innerHTML="";var d=document.createElement("span");d.className="dot "+(c.blocked?"blocked":c.working?"working":lastOk?"available":"unknown");e.appendChild(d);
 var stale=lastOk&&Date.now()-lastOk>STALE_MS;if(stale)d.className="dot stale";e.appendChild(document.createTextNode(stale?"status feed paused (stale)":lastOk?(c.working+" working"+(c.blocked?" \u00b7 "+c.blocked+" need help":"")+(c.queued+c.waiting?" \u00b7 "+(c.queued+c.waiting)+" waiting":"")):"no live data"));e.title="Live from status.json - tap for the Ops view";e.setAttribute("aria-label","Live status: "+e.textContent+". Open the Ops view");}
function fmt(ms){try{return new Date(ms).toLocaleTimeString("en-US",{timeZone:"America/New_York",hour:"numeric",minute:"2-digit"})+" ET";}catch(e){return"";}}
function el(t,c,p,txt){var e=document.createElement(t);if(c)e.className=c;if(txt!=null)e.textContent=txt;if(p)p.appendChild(e);return e;}
function keep(st){if(FILTER==="all")return true;if(FILTER==="working")return st==="working";if(FILTER==="blocked")return st==="blocked";if(FILTER==="waiting")return st==="waiting"||st==="queued";return st==="available"||st==="offline"||st==="unknown"||st==="stale";}
function render(){chip();var P=$("ops");if(P.hidden)return;P.innerHTML="";var x=el("button","x",P,"X");x.onclick=function(){P.hidden=true;$("bOps").classList.remove("on");};
 el("h3","",P,"Ops view");var fa=fileAge();el("div","mut",P,"Live from status.json"+(lastData&&lastData.updated?" \u00b7 file updated "+lastData.updated+(fa?" ("+fa.ago+")":""):"")+(lastOk?" \u00b7 read "+fmt(lastOk):" \u00b7 not read yet"));
 if(fa&&fa.old)el("div","warn",P,"The status file has not changed for over a day, so states may be out of date.");
 var c=counts(),fb=el("div","filters",P);[["all","All "+ROSTER.length],["working","Working "+c.working],["blocked","Needs help "+c.blocked],["waiting","Waiting / queued "+(c.waiting+c.queued)],["quiet","Available / no data "+(c.available+c.offline+c.unknown+c.stale)]].forEach(function(f){var b=el("button","fbtn"+(FILTER===f[0]?" on":""),fb,f[1]);b.setAttribute("aria-pressed",FILTER===f[0]?"true":"false");b.onclick=function(){FILTER=f[0];render();};});
 var t=el("table","",P),h=el("tr","",el("thead","",t));["Bot","State","Job (as reported)"].forEach(function(s){el("th","",h,s);});var tb=el("tbody","",t);
 ROSTER.forEach(function(r){var b=B[r[0]];if(!keep(b.st))return;var tr=el("tr","row",tb),td=el("td","",tr);tr.tabIndex=0;tr.title="Show "+b.name+" in the village";tr.onclick=tr.onkeydown=function(ev){if(ev.type==="keydown"&&ev.key!=="Enter"&&ev.key!==" ")return;if(window.V3&&V3.focusBot){P.hidden=true;$("bOps").classList.remove("on");V3.focusBot(r[0]);}};el("span","dot "+b.st,td);td.appendChild(document.createTextNode(b.name));el("td","",tr,LABEL[b.st]);el("td","",tr,b.task||(b.st==="unknown"?"not in status.json":"-"));});
 if(!tb.children.length){var er=el("tr","",tb);var ed=el("td","",er,"No bots in this group right now.");ed.colSpan=3;}
 el("h4","",P,"Activity (observed live in this browser)");var fu=el("ul","",P);if(!FEED.length)el("li","",fu,"No changes seen yet. Changes appear here as status.json updates.");FEED.slice(0,10).forEach(function(f){el("li","",fu,fmt(f.t)+" \u00b7 "+(NAMEOF[f.id]||f.id)+": "+(LABEL[f.from]||f.from)+" \u2192 "+(LABEL[f.to]||f.to)+(f.task&&(f.to==="working"||f.to==="blocked")?" ("+clean(f.task,60)+")":""));});
 el("h4","",P,"Recently completed (this browser)");var ul=el("ul","",P),all=[];Object.keys(HIST).forEach(function(id){(Array.isArray(HIST[id])?HIST[id]:[]).forEach(function(j){all.push({n:NAMEOF[id]||id,t:clean(j.task,80),e:j.end});});});all.sort(function(a,b){return b.e-a.e;});
 if(!all.length)el("li","",ul,"None observed yet.");all.slice(0,8).forEach(function(j){el("li","",ul,j.n+": "+j.t+" \u00b7 "+fmt(j.e));});
 if(lastData&&lastData.note)el("div","mut",P,"Note from file: "+lastData.note);}
function toggleOps(){var P=$("ops");P.hidden=!P.hidden;$("bOps").classList.toggle("on",!P.hidden);$("bOps").setAttribute("aria-expanded",P.hidden?"false":"true");if(!P.hidden){$("card").hidden=true;render();}}
$("bOps").addEventListener("click",toggleOps);if($("live"))$("live").addEventListener("click",toggleOps);
window.OPS={bots:B,label:LABEL,history:function(id){return Array.isArray(HIST[id])?HIST[id]:[];},current:function(id){return CUR[id]||null;},on:function(f){listeners.push(f);},fmt:fmt,render:render,lastOk:function(){return lastOk;},stale:function(){return!!(lastOk&&Date.now()-lastOk>STALE_MS);},feed:function(){return FEED.slice();},counts:counts,fileAge:fileAge,etParse:etParse,filter:function(f){if(f)FILTER=f;render();return FILTER;},roster:ROSTER,name:function(id){return NAMEOF[id]||id;}};
poll();setInterval(poll,4000);setInterval(function(){if(lastOk&&Date.now()-lastOk>STALE_MS)markStale();},5000);
})();
