/* Club Office V3 - live status layer + ops dashboard.
   Independent of the game renderer: works even if WebGL/Pixi fails.
   Source of truth: ../status.json (read-only, never written). */
(function(){"use strict";
var $=function(i){return document.getElementById(i);};
var ROSTER=[["hermes","Juno"],["quest","Quest"],["lumi","Lumi"],["emilia","Emi"],["dealer","Axel"],["rental","Copi"],["finance","Plata"],["postman","Pierce"],["claw","Holt"]];
var ALIAS={openclaw:"claw",holt:"claw",juno:"hermes",emi:"emilia",axel:"dealer",copi:"rental",plata:"finance",pierce:"postman"};
var NAMEOF={};ROSTER.forEach(function(r){NAMEOF[r[0]]=r[1];ALIAS[r[1].toLowerCase()]=r[0];ALIAS[r[0]]=r[0];});
var STATES=["working","available","queued","waiting","blocked","offline","unknown","stale","notconnected"];
/* Phase A: "available" is shown as "idle" (a quiet session is not proof a bot is free), and bots without a real feed are "not connected". */
var LABEL={working:"working",available:"idle",queued:"queued",waiting:"waiting",blocked:"needs help",offline:"offline",unknown:"no data",stale:"stale data",notconnected:"not connected"};
/* Bots with a real status source today (the Mac session reader). Used ONLY when status.json has no per-bot "connected" flag (legacy feed).
   Everyone else is "not connected" unless the feed reports an active state for them. */
var LEGACY_CONNECTED={hermes:1,quest:1};
var STALE_MS=20000;
/* Freshness rules (shown in the legend). Ages come from each bot's own timestamp if the file has one, otherwise the file's "updated" time. */
var WORK_FRESH_MS=2*3600e3,AVAIL_FRESH_MS=12*3600e3,ACTIVE_OFF_MS=24*3600e3,SYNC_LATE_MS=90*60e3;
var RULES=[["working","Reported working (or needs help / queued / waiting) in the last 2 hours."],["available","Connected, and reported no open job in the last 12 hours. Idle is not the same as free to take work."],["notconnected","This bot does not send status to Club Office yet, so the page can't tell what it's doing. Anything it does in the village is simulated leisure."],["stale","Reported working, but more than 2 hours ago, so it can't be confirmed. Also used for everyone if the page can't reach status.json for 20 seconds."],["offline","Reported offline, not listed in status.json, or no report for over 12 hours (24 hours if it was working)."]];
function clean(s,n){s=String(s==null?"":s).replace(/[\u0000-\u001f\u007f]/g," ").replace(/\s+/g," ").trim();
 /* never surface anything that looks like a secret or an internal prompt */
 if(/(sk-[A-Za-z0-9]{8,}|api[_-]?key|password|passwd|secret|token\s*[:=]|bearer\s+[a-z0-9]|system prompt|BEGIN [A-Z ]*PRIVATE KEY)/i.test(s))return"(hidden)";
 return s.length>n?s.slice(0,n-1)+"\u2026":s;}
function classify(raw){var s=String(raw==null?"":raw).toLowerCase().trim().replace(/[_-]+/g," ");
 if(s==="working")return"working";
 if(/^(blocked|error|failed|failing|stuck|needs help|help)$/.test(s))return"blocked";
 if(/^(not connected|unconnected|no feed|no source)$/.test(s))return"notconnected";
 if(/^(offline|down|disconnected|unreachable)$/.test(s))return"offline";
 if(/^(queued|pending|scheduled)$/.test(s))return"queued";
 if(/^(waiting|waiting on input|awaiting)$/.test(s))return"waiting";
 if(/^(available|idle|sleeping|asleep|off|off duty|resting|done|standby|paused)$/.test(s))return"available";
 return"unknown";}
var B={};ROSTER.forEach(function(r){B[r[0]]={id:r[0],name:r[1],st:"unknown",task:"",raw:"",seen:false,rep:"unknown",why:"",at:0,note:"",since:0,conn:null};});
var listeners=[],lastOk=0,lastData=null,first=true,SRV=null,srvOk=0;
var HK="clubOffice.v3.history",SK="clubOffice.v3.seenDone",CK="clubOffice.v3.current",FK="clubOffice.v3.feed";
function ls(k){try{var v=JSON.parse(localStorage.getItem(k)||"null");return v&&typeof v==="object"?v:{};}catch(e){return{};}}
function lss(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}}
var HIST=ls(HK),SEEN=ls(SK),CUR=ls(CK),FEED=(function(){var f=ls(FK);return Array.isArray(f.l)?f.l.slice(0,40):[];})(),FILTER="all";
function feedAdd(e){FEED.unshift(e);FEED=FEED.slice(0,40);lss(FK,{l:FEED});}
function emit(ev){listeners.forEach(function(f){try{f(ev);}catch(e){}});}
function apply(d){
 if(!d||typeof d!=="object"||!Array.isArray(d.bots))throw new Error("bad shape");
 var nw={};d.bots.slice(0,50).forEach(function(e){if(!e||typeof e!=="object")return;var id=typeof e.id==="string"?ALIAS[e.id.trim().toLowerCase()]:null;if(!id&&typeof e.name==="string")id=ALIAS[e.name.trim().toLowerCase()];if(!id||nw[id])return;nw[id]={st:classify(e.state),task:clean(e.task,80),raw:clean(e.state,24),at:tsParse(e.updated||e.since||e.last_seen||e.ts),since:tsParse(e.since),conn:typeof e.connected==="boolean"?e.connected:null,vd:vdParse(e.verified_done)};});
 var now=Date.now(),fileAt=tsParse(d.updated),checked=tsParse(d.checked);
 Object.keys(B).forEach(function(id){var b=B[id],n=nw[id];var was=b.st,wasRep=b.rep;
  if(!n){b.rep="missing";b.task="";b.seen=false;b.at=0;b.since=0;b.conn=null;}else{
   /* connection: explicit per-bot flag wins; legacy feeds fall back to the known list (an active state also proves a live source) */
   var conn=n.conn!==null?n.conn:(!!LEGACY_CONNECTED[id]||ACTIVE(n.st));b.conn=conn;
   b.rep=conn?n.st:"notconnected";b.task=conn&&ACTIVE(n.st)?n.task:"";b.seen=true;b.since=n.since&&n.since<=now?n.since:0;
   /* freshness: new-format feeds (per-bot "since" + file "checked" heartbeat) are confirmed at the last heartbeat; legacy feeds use the bot's own time */
   b.at=Math.min(now,(b.since&&checked)?Math.max(b.since,checked):(n.at||fileAt||0));}
  fresh(b,now);
  if(b.rep==="working"){if(!CUR[id]||CUR[id].task!==b.task)CUR[id]={task:b.task,start:b.since||0,seen:now};else if(b.since)CUR[id].start=b.since;}
  else if(CUR[id]&&wasRep==="working"&&(b.rep==="available")){ /* Phase A: a session going quiet is NOT a completed task. Logged as "session ended", no celebration. */
   var et=CUR[id].task;if(!first)emit({type:"ended",id:id,task:et});delete CUR[id];}
  else if(CUR[id]&&b.rep!=="working"&&b.rep!=="blocked"&&b.rep!=="unknown"&&b.rep!=="missing"){delete CUR[id];}
  if(n&&n.vd)verifiedDone(id,n.vd.key,n.vd.task,n.vd.t,true);
  if(!first&&was!==b.st){feedAdd({id:id,from:was,to:b.st,task:b.task,ended:et||"",t:now});emit({type:"state",id:id,from:was,to:b.st,task:b.task});}});
 var ks=Object.keys(SEEN);if(ks.length>200){ks.sort(function(a,b){return SEEN[a]-SEEN[b];});ks.slice(0,ks.length-200).forEach(function(k){delete SEEN[k];});}
 lss(HK,HIST);lss(SK,SEEN);lss(CK,CUR);
 if(!first)setTimeout(renderHist,0);
 lastData={updated:clean(d.updated,40),note:clean(d.note,160),checked:tsParse(d.checked),fileAt:fileAt};first=false;emit({type:"update"});}
function markStale(){var stale=lastOk&&Date.now()-lastOk>STALE_MS;if(stale){Object.keys(B).forEach(function(id){if(B[id].st!=="stale"){B[id].prev=B[id].st;}B[id].st="stale";B[id].why="feed";B[id].note="The page can't reach status.json right now; showing the last known data as stale.";});emit({type:"update"});}
 var n=$("notice");n.textContent=lastOk?"Status feed paused - showing last known data as stale":"Status feed unavailable - all bots shown as no data";n.hidden=false;}
function poll(){var p;try{p=fetch("../status.json?t="+Date.now(),{cache:"no-store"});}catch(e){p=Promise.reject(e);}
 p.then(function(r){if(!r.ok)throw new Error("http "+r.status);return r.json();}).then(function(d){apply(d);lastOk=Date.now();$("notice").hidden=true;render();})
 .catch(function(){if(Date.now()-lastOk>STALE_MS||!lastOk)markStale();render();});}
/* "YYYY-MM-DD HH:MM ET" (as written in status.json) -> ms, using the real America/New_York offset for that date */
function etParse(str){var m=/^(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})/.exec(String(str||""));if(!m)return null;
 var guess=Date.UTC(+m[1],+m[2]-1,+m[3],+m[4],+m[5]);try{var p=new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",hour12:false,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit"}).formatToParts(new Date(guess)),o={};p.forEach(function(x){o[x.type]=x.value;});
 var asET=Date.UTC(+o.year,+o.month-1,+o.day,+o.hour%24,+o.minute);return guess+(guess-asET);}catch(e){return null;}}
/* ISO-8601 (with zone) or "YYYY-MM-DD HH:MM ET" -> ms */
function tsParse(v){if(v==null||v==="")return 0;if(typeof v==="number")return v>1e12?v:v*1000;v=String(v).trim();if(/ET$|^\d{4}-\d{2}-\d{2} \d{1,2}:\d{2}$/.test(v))return etParse(v)||0;var t=Date.parse(v);return isNaN(t)?0:t;}
function ACTIVE(st){return st==="working"||st==="blocked"||st==="queued"||st==="waiting";}
/* derive the shown state from the reported state + how old the report is */
function fresh(b,now){var age=b.at?now-b.at:Infinity,r=b.rep,when=b.at?ago(b.at):"never";
 if(r==="notconnected"){b.st="notconnected";b.why="notconnected";b.note=b.name+" doesn't send status to Club Office yet, so the page can't tell whether "+b.name+" is working. What you see in the village is simulated leisure.";return;}
 if(r==="missing"){b.st="offline";b.why="missing";b.note="Not listed in status.json, so shown as offline.";return;}
 if(r==="unknown"){b.st="unknown";b.why="unknown";b.note="status.json has a state this page doesn't recognise ("+(b.raw||"blank")+").";return;}
 if(r==="offline"){b.st="offline";b.why="reported";b.note="Reported offline ("+when+").";return;}
 if(ACTIVE(r)){if(age<=WORK_FRESH_MS){b.st=r;b.why="fresh";b.note="Last report "+when+".";}else if(age<=ACTIVE_OFF_MS){b.st="stale";b.why="aged";b.note="Last reported "+LABEL[r]+" "+when+"; not confirmed since, so shown as stale.";}else{b.st="offline";b.why="aged";b.note="Last reported "+LABEL[r]+" "+when+"; no report for over a day, so shown as offline.";}return;}
 if(age<=AVAIL_FRESH_MS){b.st="available";b.why="fresh";b.note="No open job reported (last report "+when+").";}else{b.st="offline";b.why="aged";b.note="Last reported idle "+when+"; no report for over 12 hours, so shown as offline.";}}
/* verified completion hook (Phase A): the ONLY thing that triggers a "Done" celebration.
   Today no source sends it. Feed form: bots[].verified_done = {key, task?, t?}; the future HQ adapter can call OPS.verifiedDone(id,key,task,t). Each key counts once. */
function vdParse(v){if(!v||typeof v!=="object")return null;var k=clean(v.key,64);if(!k)return null;return{key:k,task:clean(v.task,80),t:tsParse(v.t)};}
function verifiedDone(id,key,task,t,fromApply){id=ALIAS[String(id||"").toLowerCase()]||null;key=clean(key,64);if(!id||!key)return false;var sk="v|"+id+"|"+key;if(SEEN[sk])return false;var now=Date.now();SEEN[sk]=now;
 var L=Array.isArray(HIST[id])?HIST[id]:[];L.unshift({task:clean(task,80)||"a job",end:t&&t<=now?t:now,verified:true});HIST[id]=L.slice(0,8);lss(HK,HIST);lss(SK,SEEN);
 if(!first||!fromApply)emit({type:"done",id:id,task:clean(task,80),verified:true});if(!fromApply){render();renderHist();}return true;}
/* when did the current working state start? feed "since" > the sync's recorded transition > first seen by this browser (labelled) */
function startInfo(id){var b=B[id];if(!b||b.st!=="working")return null;if(b.since)return{t:b.since,src:"feed"};
 if(SRV){var last=null;SRV.events.forEach(function(e){if(e.id===id&&(!last||e.t>last.t))last=e;});if(last&&last.to==="working")return{t:last.t,src:"sync"};}
 var c=CUR[id];if(c&&(c.seen||c.start))return{t:c.seen||c.start,src:"browser"};return null;}
function ago(ms){var m=Math.max(0,Math.round((Date.now()-ms)/60000));if(m<1)return"just now";if(m<60)return m+" min ago";var h=Math.floor(m/60);if(h<48)return h+" h "+(m%60)+" min ago";return Math.floor(h/24)+" days ago";}
function fileAge(){var t=lastData&&etParse(lastData.updated);return t?{ms:t,ago:ago(t),old:Date.now()-t>864e5}:null;}
function counts(){var c={};STATES.forEach(function(k){c[k]=0;});Object.keys(B).forEach(function(id){c[B[id].st]++;});return c;}
function chip(){var e=$("live");if(!e)return;var c=counts();var open=c.working+c.queued+c.waiting;e.innerHTML="";var d=document.createElement("span");d.className="dot "+(c.blocked?"blocked":c.working?"working":lastOk?"available":"unknown");e.appendChild(d);
 var stale=lastOk&&Date.now()-lastOk>STALE_MS;if(stale)d.className="dot stale";e.appendChild(document.createTextNode(stale?"status feed paused (stale)":lastOk?(c.working+" working"+(c.blocked?" \u00b7 "+c.blocked+" need help":"")+(c.queued+c.waiting?" \u00b7 "+(c.queued+c.waiting)+" waiting":"")):"no live data"));e.title="Live from status.json - tap for the Ops view";e.setAttribute("aria-label","Live status: "+e.textContent+". Open the Ops view");}
function fmt(ms){try{return new Date(ms).toLocaleTimeString("en-US",{timeZone:"America/New_York",hour:"numeric",minute:"2-digit"})+" ET";}catch(e){return"";}}
function el(t,c,p,txt){var e=document.createElement(t);if(c)e.className=c;if(txt!=null)e.textContent=txt;if(p)p.appendChild(e);return e;}
function keep(st){if(FILTER==="all")return true;if(FILTER==="working")return st==="working";if(FILTER==="blocked")return st==="blocked";if(FILTER==="waiting")return st==="waiting"||st==="queued";return st==="available"||st==="offline"||st==="unknown"||st==="stale"||st==="notconnected";}
function render(){chip();var P=$("ops");if(P.hidden)return;P.innerHTML="";var x=el("button","x",P,"X");x.onclick=function(){P.hidden=true;$("bOps").classList.remove("on");};
 el("h3","",P,"Ops view");var fa=fileAge();el("div","mut",P,"Live from status.json"+(lastData&&lastData.updated?" \u00b7 file updated "+lastData.updated+(fa?" ("+fa.ago+")":""):"")+(lastOk?" \u00b7 read "+fmt(lastOk):" \u00b7 not read yet"));
 if(fa&&fa.old)el("div","warn",P,"The status file has not changed for over a day, so states may be out of date.");
 var sl=syncLate();if(sl)el("div","warn",P,sl);
 legend(P);var c=counts(),fb=el("div","filters",P);[["all","All "+ROSTER.length],["working","Working "+c.working],["blocked","Needs help "+c.blocked],["waiting","Waiting / queued "+(c.waiting+c.queued)],["quiet","Idle / offline / not connected "+(c.available+c.offline+c.unknown+c.stale+c.notconnected)]].forEach(function(f){var b=el("button","fbtn"+(FILTER===f[0]?" on":""),fb,f[1]);b.setAttribute("aria-pressed",FILTER===f[0]?"true":"false");b.onclick=function(){FILTER=f[0];render();};});
 var t=el("table","",P),h=el("tr","",el("thead","",t));["Bot","State","Job (as reported)","Last report","In the village"].forEach(function(s){el("th","",h,s);});var tb=el("tbody","",t);
 ROSTER.forEach(function(r){var b=B[r[0]];if(!keep(b.st))return;var tr=el("tr","row",tb),td=el("td","",tr);tr.tabIndex=0;tr.title="Show "+b.name+" in the village";tr.onclick=tr.onkeydown=function(ev){if(ev.type==="keydown"&&ev.key!=="Enter"&&ev.key!==" ")return;if(window.V3&&V3.focusBot){P.hidden=true;$("bOps").classList.remove("on");V3.focusBot(r[0]);}};el("span","dot "+b.st,td);td.appendChild(document.createTextNode(b.name));el("td","",tr,LABEL[b.st]);el("td","",tr,b.task||(b.why==="missing"?"not in status.json":b.st==="unknown"?"unrecognised state":"-"));el("td","mut",tr,b.st==="notconnected"?"no feed":b.at?ago(b.at):"-");villageCell(el("td","",tr),r[0]);tr.title=b.note||tr.title;});
 if(!tb.children.length){var er=el("tr","",tb);var ed=el("td","",er,"No bots in this group right now.");ed.colSpan=5;}

 el("h4","",P,"Recent activity");var fu=el("ul","",P),ev=activity(10);if(!ev.length)el("li","",fu,"No changes recorded yet. Changes appear here as status.json updates.");ev.forEach(function(f){actLi(fu,f);});
 el("h4","",P,"Recently completed (verified)");var ul=el("ul","",P),all=completed(null);
 if(!all.length)el("li","",ul,"None verified yet. No source sends a verified-complete signal today; a session going quiet is not counted as a finished task.");all.slice(0,8).forEach(function(j){var li=el("li","",ul,(NAMEOF[j.id]||j.id)+": "+j.task+" \u00b7 "+when(j.end));el("span","tag"+(j.src==="local"?" sim":""),li,j.src==="sync"?"recorded":"this browser");});
 el("div","mut",P,"Open History for every bot.");
 if(lastData&&lastData.note)el("div","mut",P,"Note from file: "+lastData.note);}
/* what the bot is doing in the village right now, and whether that is real work or simulated leisure (asks the renderer if it is running) */
function villageCell(td,id){var d=window.V3&&V3.doing?V3.doing(id):null;if(!d){td.textContent="-";return;}td.appendChild(document.createTextNode(d.text));el("span","tag"+(d.real?" real":" sim"),td,d.real?"real work":"simulated");}
function syncLate(){var c=lastData&&lastData.checked;if(!c)return"";var a=Date.now()-c;return a>SYNC_LATE_MS?"The public status sync last checked in "+ago(c)+", so this page may be behind.":"";}
function when(ms){var d=Date.now()-ms;return d<864e5?fmt(ms):fmtDay(ms);}
function fmtDay(ms){try{return new Date(ms).toLocaleString("en-US",{timeZone:"America/New_York",month:"short",day:"numeric",hour:"numeric",minute:"2-digit"})+" ET";}catch(e){return"";}}
var LEGOPEN=false;
function legend(P){var k=el("div","legkey",P);[["working","working \u2264 2 h"],["available","idle \u2264 12 h"],["notconnected","not connected"],["stale","stale"],["offline","offline"]].forEach(function(r){var s=el("span","",k);el("span","dot "+r[0],s);s.appendChild(document.createTextNode(r[1]));});
 var d=el("details","legend",P);d.open=LEGOPEN;d.addEventListener("toggle",function(){LEGOPEN=d.open;});el("summary","",d,"Status legend and freshness rules");var u=el("ul","",d);RULES.forEach(function(r){var li=el("li","",u);el("span","dot "+r[0],li);el("b","",li,LABEL[r[0]]+": ");li.appendChild(document.createTextNode(r[1]));});
 var li=el("li","",u);el("span","dot unknown",li);el("b","",li,LABEL.unknown+": ");li.appendChild(document.createTextNode("status.json has a state this page doesn't recognise."));
 el("div","mut",d,"Ages use each bot's own timestamp when status.json has one, otherwise the file's \"updated\" time. The page checks status.json every 4 seconds.");}
/* server history (history.json, written by the public sync from status changes) */
function loadHist(){var p;try{p=fetch("../history.json?t="+Date.now(),{cache:"no-store"});}catch(e){p=Promise.reject(e);}
 p.then(function(r){if(!r.ok)throw new Error("http "+r.status);return r.json();}).then(function(d){if(!d||typeof d!=="object")throw new Error("bad");var ev=[],dn=[];
  (Array.isArray(d.events)?d.events:[]).slice(0,400).forEach(function(e){var id=e&&typeof e.id==="string"?ALIAS[e.id.toLowerCase()]:null,t=e&&tsParse(e.t);if(!id||!t)return;ev.push({id:id,from:classify(e.from)==="unknown"&&e.from==="missing"?"missing":classify(e.from),to:e.to==="missing"?"missing":classify(e.to),task:clean(e.task,80),t:t,src:"sync"});});
  (Array.isArray(d.done)?d.done:[]).slice(0,400).forEach(function(e){var id=e&&typeof e.id==="string"?ALIAS[e.id.toLowerCase()]:null,t=e&&tsParse(e.t);if(!id||!t)return;dn.push({id:id,task:clean(e.task,80)||"a job",end:t,src:"sync",verified:e.verified===true});});
  SRV={events:ev,done:dn,started:tsParse(d.started),generated:tsParse(d.generated)};srvOk=Date.now();emit({type:"history"});render();renderHist();}).catch(function(){});}
function activity(n,id){var L=[];if(SRV)SRV.events.forEach(function(e){if(!id||e.id===id)L.push(e);});
 FEED.forEach(function(f){if(id&&f.id!==id)return;var dup=L.some(function(e){return e.src==="sync"&&e.id===f.id&&e.to===f.to&&Math.abs(e.t-f.t)<20*60e3;});if(!dup)L.push({id:f.id,from:f.from,to:f.to,task:f.task,ended:f.ended,t:f.t,src:"local"});});
 L.sort(function(a,b){return b.t-a.t;});return n?L.slice(0,n):L;}
/* Phase A: only VERIFIED completions count. The sync's old "done" list (working -> idle) is a session ending, so it is not listed here. */
function completed(id){var L=[];if(SRV)SRV.done.forEach(function(e){if(e.verified&&(!id||e.id===id))L.push(e);});
 Object.keys(HIST).forEach(function(k){if(id&&k!==id)return;(Array.isArray(HIST[k])?HIST[k]:[]).forEach(function(j){if(!j||j.verified!==true)return;var t=clean(j.task,80)||"a job";var dup=L.some(function(e){return e.src==="sync"&&e.id===k&&e.task===t&&Math.abs(e.end-j.end)<20*60e3;});if(!dup)L.push({id:k,task:t,end:j.end,src:"local"});});});
 L.sort(function(a,b){return b.end-a.end;});return L;}
function lab(s){return s==="missing"?"not listed":(LABEL[s]||s);}
function actLi(u,f){var li=el("li","",u,when(f.t)+" \u00b7 "+(NAMEOF[f.id]||f.id)+": "+lab(f.from)+" \u2192 "+lab(f.to)+(f.task&&ACTIVE(f.to)?" ("+clean(f.task,60)+")":""));el("span","tag"+(f.src==="local"?" sim":""),li,f.src==="sync"?"recorded":"this browser");if(f.from==="working"&&f.to==="available"){var et=endedTask(f);if(et)li.insertBefore(document.createTextNode(" (was: "+et+")"),li.firstChild.nextSibling);el("span","tag",li,"session ended, not a verified task");}return li;}
/* the task a session was on when it went quiet: the sync's unverified "done" entry at that time, or what this browser saw */
function endedTask(f){if(f.ended)return clean(f.ended,60);var m=null;if(SRV)SRV.done.forEach(function(e){if(!e.verified&&e.id===f.id&&Math.abs(e.end-f.t)<20*60e3)m=e;});return m?clean(m.task,60):"";}
function renderHist(){var P=$("hist");if(!P||P.hidden)return;P.innerHTML="";var x=el("button","x",P,"X");x.setAttribute("aria-label","Close history");x.onclick=function(){toggleHist(false);};
 el("h3","",P,"History");el("div","mut",P,SRV?"Recorded by the public status sync"+(SRV.started?" since "+fmtDay(SRV.started):"")+", plus changes seen in this browser. Kept across page loads.":"Shared history file not available yet; showing changes seen in this browser (kept across page loads).");
 var sel=el("div","filters",P);[["all","All bots"]].concat(ROSTER.map(function(r){return[r[0],r[1]];})).forEach(function(f){var b=el("button","fbtn"+(HFILTER===f[0]?" on":""),sel,f[1]);b.setAttribute("aria-pressed",HFILTER===f[0]?"true":"false");b.onclick=function(){HFILTER=f[0];renderHist();};});
 var ids=HFILTER==="all"?ROSTER.map(function(r){return r[0];}):[HFILTER];
 if(HFILTER==="all"){el("h4","",P,"Completed tasks by bot");var t=el("table","",P),h=el("tr","",el("thead","",t));["Bot","Now","Verified done","Last verified"].forEach(function(s){el("th","",h,s);});var tb=el("tbody","",t);
  ids.forEach(function(id){var b=B[id],C=completed(id),tr=el("tr","row",tb),td=el("td","",tr);tr.tabIndex=0;el("span","dot "+b.st,td);td.appendChild(document.createTextNode(b.name));el("td","",tr,LABEL[b.st]);el("td","",tr,String(C.length));el("td","",tr,C.length?C[0].task+" \u00b7 "+when(C[0].end):"-");tr.onclick=tr.onkeydown=function(ev){if(ev.type==="keydown"&&ev.key!=="Enter"&&ev.key!==" ")return;HFILTER=id;renderHist();};});
  el("h4","",P,"Recent activity");var u=el("ul","",P),A=activity(25);if(!A.length)el("li","",u,"No changes recorded yet.");A.forEach(function(f){actLi(u,f);});}
 else{var b=B[HFILTER];var d=el("div","",P);el("span","dot "+b.st,d);d.appendChild(document.createTextNode(b.name+": "+LABEL[b.st]+(b.task?" - "+b.task:"")));if(b.note)el("div","mut",P,b.note);
  el("h4","",P,"Completed tasks (verified)");var u2=el("ul","",P),C2=completed(HFILTER);if(!C2.length)el("li","",u2,"None verified yet.");C2.slice(0,20).forEach(function(j){var li=el("li","",u2,j.task+" \u00b7 "+when(j.end));el("span","tag"+(j.src==="local"?" sim":""),li,j.src==="sync"?"recorded":"this browser");});
  el("h4","",P,"Activity");var u3=el("ul","",P),A3=activity(20,HFILTER);if(!A3.length)el("li","",u3,"No changes recorded yet.");A3.forEach(function(f){actLi(u3,f);});
  if(window.V3&&V3.focusBot){var g=el("button","fbtn",P,"Show "+b.name+" in the village");g.onclick=function(){toggleHist(false);V3.focusBot(HFILTER);};}}
 el("div","mut",P,"Only real state changes from the status feed are listed; simulated leisure in the village is never recorded here. A task counts as completed only when a verified-complete signal arrives (none are sent yet). A session going quiet is shown as working \u2192 idle.");}
var HFILTER="all";
function toggleHist(on){var P=$("hist");if(!P)return;P.hidden=on===undefined?!P.hidden:!on;var b=$("bHist");if(b){b.classList.toggle("on",!P.hidden);b.setAttribute("aria-expanded",P.hidden?"false":"true");}if(!P.hidden){$("card").hidden=true;$("ops").hidden=true;$("bOps").classList.remove("on");$("bOps").setAttribute("aria-expanded","false");renderHist();loadHist();}}
if($("bHist"))$("bHist").addEventListener("click",function(){toggleHist();});
/* compact menu on phones: the same buttons, folded into one menu window */
(function(){var m=$("menuT"),hud=$("hud");if(!m||!hud)return;function set(o){hud.classList.toggle("open",o);m.setAttribute("aria-expanded",o?"true":"false");m.classList.toggle("on",o);}
 m.addEventListener("click",function(){set(!hud.classList.contains("open"));});
 $("hudMore").addEventListener("click",function(e){var b=e.target&&e.target.closest&&e.target.closest("button");if(b&&!/^(zOut|zIn)$/.test(b.id)&&!b.closest("#tod")&&b.id!=="wx"&&b.id!=="snd")set(false);});
 document.addEventListener("keydown",function(e){var t=e.target;if(t&&(/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)||t.isContentEditable)||e.metaKey||e.ctrlKey||e.altKey)return;
  if(e.key==="Escape"){if(hud.classList.contains("open")){set(false);m.focus();}var h=$("hist");if(h&&!h.hidden){toggleHist(false);$("bHist").focus();}}
  else if((e.key==="h"||e.key==="H")&&!(t&&t.closest&&t.closest("#botlist,#ops,#card,#hist"))){toggleHist();e.preventDefault();}});})();
function toggleOps(){var P=$("ops");P.hidden=!P.hidden;$("bOps").classList.toggle("on",!P.hidden);$("bOps").setAttribute("aria-expanded",P.hidden?"false":"true");if(!P.hidden){$("card").hidden=true;if($("hist")&&!$("hist").hidden)toggleHist(false);render();}}
$("bOps").addEventListener("click",toggleOps);if($("live"))$("live").addEventListener("click",toggleOps);
window.OPS={bots:B,label:LABEL,history:function(id){return completed(id);},activity:activity,completed:completed,serverHistory:function(){return SRV;},rules:RULES,thresholds:{work:WORK_FRESH_MS,avail:AVAIL_FRESH_MS,activeOff:ACTIVE_OFF_MS},hist:function(on){toggleHist(on);return!$("hist").hidden;},renderHist:renderHist,ago:ago,when:when,current:function(id){return CUR[id]||null;},startInfo:startInfo,verifiedDone:function(id,key,task,t){return verifiedDone(id,key,task,t,false);},legacyConnected:LEGACY_CONNECTED,on:function(f){listeners.push(f);},fmt:fmt,render:render,lastOk:function(){return lastOk;},stale:function(){return!!(lastOk&&Date.now()-lastOk>STALE_MS);},feed:function(){return FEED.slice();},counts:counts,fileAge:fileAge,etParse:etParse,filter:function(f){if(f)FILTER=f;render();return FILTER;},roster:ROSTER,name:function(id){return NAMEOF[id]||id;}};
/* Phase F: no polling while the tab is hidden (saves about 1.2 MB an hour per background tab); catch up as soon as it is visible again */
var resumeAt=0,polls=0;function hid(){return document.visibilityState==="hidden";}
function tickPoll(){if(hid())return;polls++;poll();}
document.addEventListener("visibilitychange",function(){if(!hid()){resumeAt=Date.now();tickPoll();loadHist();}});
poll();setInterval(tickPoll,4000);loadHist();setInterval(function(){if(!hid())loadHist();},60000);setInterval(function(){if(hid()||Date.now()-resumeAt<STALE_MS)return;if(lastOk&&Date.now()-lastOk>STALE_MS)markStale();},5000);
window.OPS.polls=function(){return polls;};
})();
