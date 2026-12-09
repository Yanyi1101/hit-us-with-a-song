"use strict";
const $ = s => document.querySelector(s);
const all = s => [...document.querySelectorAll(s)];
const files=["rose","blue","candlelight","garden","silver","curtain"].map(name=>""+name+".webp");
const stocks=["#efc5d0","#d0d8d6","#f6e9c9","#f2e9ce","#f0efeb","#f2dec0"];
const tracks = [
  { id: "505-arctic-monkeys", title: "505", artist: "Arctic Monkeys" },
  { id: "shake-it-out", title: "Shake It Out", artist: "Florence + The Machine" },
  { id: "fix-you", title: "Fix You", artist: "Coldplay" },
  { id: "love-story", title: "Love Story", artist: "Taylor Swift" },
  { id: "viva-la-vida", title: "Viva La Vida", artist: "Coldplay" }
];
const trackLabel = track => track ? track.title + " — " + track.artist : "";
const normaliseName = value => value.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
let selectedTrack = null, chosen = null, selectedLyricId = "", submissionId = null;
const scenes=all(".scene"), languages=["en","es","zh-Hans"];
let language="en", region="auto", scene="opening", paper=0, mode="throw", notice="", writeError=false, missed=false;
const langIndex=()=>languages.indexOf(language);
const t=key=>translations[key][langIndex()];
const reduced=()=>matchMedia("(prefers-reduced-motion: reduce)").matches;
let opened = false, delivered = null, archiveView = "playlist";
let stored;
try{stored=JSON.parse(localStorage.getItem("hit-us-architecture-locale"));}catch{}
if(languages.includes(stored?.language)) language=stored.language;
if([...$("#region").options].some(o=>o.value===stored?.region)) region=stored.region;
function saveLocale(){try{localStorage.setItem("hit-us-architecture-locale",JSON.stringify({language,region}));}catch{}}
function recommendation(){
  if(region!=="auto") return ({MX:"es",ES:"es",CN:"zh-Hans"})[region]||"en";
  for(const tag of navigator.languages){if(/^en\b/i.test(tag))return "en";if(/^es\b/i.test(tag))return "es";if(/^zh(?!.*(?:Hant|TW|HK|MO))/i.test(tag))return "zh-Hans";}return "en";
}
function receipt(){
  const place=region==="auto"?new Intl.Locale(navigator.language).region:region;
  const formatter=new Intl.DateTimeFormat(place?language+"-"+place:language,{dateStyle:"medium",timeZone:"UTC"});
  const date=iso=>formatter.format(new Date(iso+"T12:00:00Z"));
  const fields = receiptCopy(date);
  $("#receipt-rows").replaceChildren(...fields.map(([label,value])=>{
    const key=label[langIndex()],val=Array.isArray(value)?value[langIndex()]:value;
    const row=document.createElement("div"),dt=document.createElement("dt"),dd=document.createElement("dd");dt.textContent=key;dd.textContent=val;row.append(dt,dd);return row;
  }));
}
function paint(){
  document.documentElement.lang=language;$("#lang").value=language;$("#region").value=region;$("#current").textContent=$("#lang").selectedOptions[0].textContent;
  all("[data-t]").forEach(el=>el.textContent=t(el.dataset.t));
  document.title = t("campaign") + " · " + t("theatre");
  $('meta[name="description"]').content = t("meta");
  const regions = new Intl.DisplayNames([language], {type:"region"});
  for (const option of $("#region").options) if (option.value !== "auto") option.textContent = regions.of(option.value);
  const displayLanguage = new Intl.DisplayNames([language], {type:"language"});
  $("#current").textContent = displayLanguage.of(language);
  for (const option of $("#lang").options) option.textContent = displayLanguage.of(option.value);
  if (delivered) {
    $("#delivered-words").textContent = delivered.feedback;
    $("#delivered-via").textContent = t("via") + " · " + t(delivered.gesture || "simpleName");
  }
  const paperSrc = i => language === "en" ? files[i] : files[i].replace(".webp", "." + language + ".webp");
  const image = $("#front img");
  const src = paperSrc(paper);
  if (scene === "write" && image.getAttribute("src") !== src) {
    image.hidden = true;
    image.onload = () => { image.hidden = false; };
    image.src = src;
  }
  const cover = 'url("' + new URL(src, location.href).href + '")';
  $("#folio").style.setProperty("--art",cover);
  const suggested=recommendation();
  $("#suggest").hidden=suggested===language;$("#suggest").textContent=t("suggest")+" · "+$("#lang option[value='"+suggested+"']").textContent;
  $("#flip").textContent=t($("#folio").classList.contains("turned")?"cover":"turn");
  $("#instructions").textContent=t(mode+"Hint");$("#song-status").textContent=notice?t(notice):trackLabel(chosen);
  $("#write-status").textContent=writeError?t("needText"):"";$("#drop-status").textContent=$("#arena").classList.contains("in-range") ? t("ready") : missed ? t("miss") : "";
  all(".songname").forEach(el=>el.textContent=trackLabel(selectedTrack));$("#front img").alt=paperNames[paper][langIndex()];
  all("#papers button").forEach((b,i)=>{b.setAttribute("aria-label",paperNames[i][langIndex()]);b.title=paperNames[i][langIndex()];b.querySelector(".paper-name").textContent=b.title;});
  $("#message").placeholder=t("feedbackPlaceholder");
  $("#message").setAttribute("aria-invalid", String(writeError));
  renderLyrics();
  updateGreeting();
  receipt();
}
$("#lang").onchange=e=>{language=e.target.value;paint();saveLocale();};
$("#region").onchange=e=>{region=e.target.value;paint();saveLocale();};
$("#suggest").onclick=()=>{language=recommendation();paint();saveLocale();$("#lang").focus();};
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&$("#settings").open){$("#settings").open=false;$("#settings summary").focus();}});
document.addEventListener("pointerdown",e=>{if(!$("#settings").contains(e.target))$("#settings").open=false;});
// Only completed interactions unlock another scene. The URL never grants access.
function canVisit(id) {
  switch (id) {
    case "opening": return true;
    case "find": return opened && !delivered;
    case "write": return opened && Boolean(selectedTrack) && !delivered;
    case "send": return opened && Boolean(selectedTrack && msg.value.trim()) && !delivered;
    case "confirmation": case "updates": return Boolean(delivered);
    default: return false;
  }
}
function show(id, animate = true) {
  if (!canVisit(id)) return;
  if (scene === "send" && id !== scene) stopDelivery();
  scene = id;
  scenes.forEach(el => el.hidden = el.id !== id);
  $("#home").hidden = id === "updates";
  $("footer").hidden = id !== "updates";
  $('nav a[href="#updates"]').hidden = !delivered;
  const active = $("#"+id);
  paint();
  $("main").scrollTo({top:0,behavior:"instant"});
  if (animate) {
    active.querySelector("h1,h2")?.focus({preventScroll:true});
    if (!reduced()) {
      const final = id === "confirmation";
      active.animate([
        {opacity:0, transform: final ? "perspective(900px) rotateX(-7deg) translateY(12px)" : "translateY(7px)"},
        {opacity:1, transform:"none"}
      ], {duration:final ? 520 : 260,easing:"cubic-bezier(.2,.7,.2,1)"});
    }
  }
  canonicalUrl();
}
function canonicalUrl() {
  const hash = scene === "opening" ? "" : "#" + (scene === "updates" ? archiveView : scene);
  if (location.hash !== hash) history.replaceState(null,"",location.pathname + location.search + hash);
}
window.addEventListener("hashchange", canonicalUrl);
function enter(){resetTear();opened = true;show("find");}
$("#enter").onclick=enter;
all("[data-back]").forEach(b=>b.onclick=()=>show(b.dataset.back));
const stage=$("#home");
stage.addEventListener("pointermove",e=>{
  if(e.pointerType==="touch"||reduced())return;
  const r=stage.getBoundingClientRect();
  stage.style.setProperty("--pan",(0.5-(e.clientX-r.left)/r.width)*10+"px");
  stage.style.setProperty("--rise",(0.5-(e.clientY-r.top)/r.height)*6+"px");
});
let tear=null,tearTimer;
const poster=$("#poster"),rim=$("#rim"),wrap=$(".poster-wrap");
function resetTear(){clearTimeout(tearTimer);tear=null;poster.style.clipPath="";rim.getContext("2d").clearRect(0,0,rim.width,rim.height);$("#opening").classList.remove("dragging");}
function drawTear(distance){
  const {x,y,w,h}=tear, radius=distance*1.25;
  const points=Array.from({length:64},(_,i)=>{
    const a=i*Math.PI/32,r=radius*(1+.085*Math.sin(i*4.3)+.06*Math.cos(i*2.6));
    return [x+r*Math.cos(a),y+r*.72*Math.sin(a)];
  });
  const inner=[...points,points[0]].map(([a,b])=>a+"px "+b+"px").join(",");
  poster.style.clipPath="polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,"+inner+",0 0)";
  rim.width=w;rim.height=h;const ctx=rim.getContext("2d");ctx.beginPath();points.forEach(([a,b],i)=>i?ctx.lineTo(a,b):ctx.moveTo(a,b));ctx.closePath();ctx.strokeStyle="#fff7e2";ctx.lineWidth=4;ctx.shadowColor="#443323";ctx.shadowBlur=5;ctx.stroke();
  wrap.style.setProperty("--pull",Math.min(24,distance/4)+"px");
}
wrap.onpointerdown=e=>{if(tear||!e.isPrimary||e.button!==0)return;const r=wrap.getBoundingClientRect();tear={id:e.pointerId,start:e.clientX,x:e.clientX-r.left,y:e.clientY-r.top,w:wrap.clientWidth,h:wrap.clientHeight};wrap.setPointerCapture(e.pointerId);$("#opening").classList.add("dragging");};
wrap.onpointermove=e=>{if(!tear||tear.id!==e.pointerId||tear.done)return;const d=Math.abs(e.clientX-tear.start);drawTear(d);if(d>=Math.min(105,tear.w*.28)){tear.done=true;drawTear(d*1.6);tearTimer=setTimeout(enter,reduced()?0:240);}};
wrap.onpointerup=()=>{if(!tear?.done)resetTear();};wrap.onpointercancel=resetTear;
function linkedFields() {
  const active = Boolean($("#url").value.trim());
  $("#link-details").hidden = !active;
  for (const input of all("#link-details input")) {
    input.disabled = !active;
    input.required = active;
  }
}
function filterTracks() {
  const query = normaliseName($("#search").value);
  const hits = tracks.filter(track => normaliseName(trackLabel(track)).includes(query));
  $("#tracks").replaceChildren(...hits.map(track => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = trackLabel(track);
    button.setAttribute("aria-pressed", String(track === chosen));
    button.onclick = () => {
      chosen = track;
      $("#url").value = "";
      linkedFields();
      filterTracks();
    };
    return button;
  }));
  notice = hits.length ? "" : "empty";
  paint();
}
$("#search").oninput = () => { chosen = null; filterTracks(); };
$("#url").oninput = () => { chosen = null; linkedFields(); filterTracks(); };
$("#song-form").onsubmit = event => {
  event.preventDefault();
  let track = chosen;
  const raw = $("#url").value.trim();
  if (raw) {
    let url;
    try { url = new URL(raw); } catch {}
    if (!url || !["http:", "https:"].includes(url.protocol)) {
      notice = "needSong"; paint(); return;
    }
    const title = $("#link-title").value.trim(), artist = $("#link-artist").value.trim();
    if (!title || !artist) {
      notice = "needMetadata"; paint(); $(title ? "#link-artist" : "#link-title").focus(); return;
    }
    const match = tracks.find(item => normaliseName(item.title) === normaliseName(title) && normaliseName(item.artist) === normaliseName(artist));
    const id = "link:" + [artist, title].map(value => encodeURIComponent(normaliseName(value))).join("/");
    track = { ...(match || { id, title, artist }), link: url.href };
  }
  if (!track) { notice = "needSong"; paint(); return; }
  if (track.id !== selectedTrack?.id) {
    selectedLyricId = "";
    $("#lyric-entry").value = "";
  }
  selectedTrack = track;
  submissionId ??= crypto.randomUUID();
  notice = "";
  show("write");
};
function currentLyrics() {
  return (licensedLyrics.get(selectedTrack?.id) || []).filter(lyric => lyric.id && lyric.text && lyric.rightsReference);
}
function renderLyrics() {
  const lyrics = currentLyrics();
  const select = $("#licensed-lyric");
  select.replaceChildren(new Option(t("lyricSkip"), ""), ...lyrics.map(lyric => new Option(lyric.text, lyric.id)));
  select.value = selectedLyricId;
  select.disabled = !lyrics.length;
  $("#licensed-options").hidden = !lyrics.length;
  $("#lyric-entry").placeholder = t("lyricPlaceholder");
}
$("#licensed-lyric").onchange = event => {
  selectedLyricId = event.target.value;
  const excerpt = currentLyrics().find(item => item.id === selectedLyricId);
  $("#lyric-entry").value = excerpt?.text || "";
};
$("#lyric-entry").oninput = () => {
  selectedLyricId = "";
  $("#licensed-lyric").value = "";
};
function updateGreeting(){
  const choice=$("#greeting").value;
  $("#custom-label").hidden=choice!=="custom";
  const line=$("#salutation");
  line.textContent=choice==="none"?"":choice==="custom"?$("#custom-greeting").value:t(choice);
  line.hidden=!line.textContent;
}
$("#greeting").onchange=()=>{updateGreeting();if($("#greeting").value==="custom")$("#custom-greeting").focus();};
$("#custom-greeting").oninput=updateGreeting;
function flip(back){
  $("#greeting-controls").hidden=!back;
  $(".verso").inert=!back;$("#folio").classList.toggle("turned",back);$("#message").disabled=!back;
  $("#flip").setAttribute("aria-pressed",String(back));paint();
  if(back)(writeError ? $("#message") : $("#lyric-entry")).focus({preventScroll:!writeError});
}
function selectPaper(i){
  paper=i;
  for (const element of [$("#folio"), $("#parcel")]) {
    element.style.setProperty("--paper-position", (i * 20) + "%");
    element.style.setProperty("--stock", stocks[i]);
  }
  $("#folio").dataset.paper=String(i);
  all("#papers button").forEach((b,n)=>b.setAttribute("aria-pressed",String(n===i)));paint();
}
files.forEach((_, i) => {
  const button = document.createElement("button");
  const preview = document.createElement("span");
  const name = document.createElement("span");
  preview.className = "paper-preview";
  name.className = "paper-name";
  button.style.setProperty("--angle", [-4,2,3,-2,3,-3][i] + "deg");
  button.style.setProperty("--paper-position", (i * 20) + "%");
  button.style.setProperty("--stock", stocks[i]);
  button.append(preview, name);
  button.onclick = () => { selectPaper(i); flip(false); };
  $("#papers").append(button);
});
$("#flip").onclick=()=>flip(!$("#folio").classList.contains("turned"));
const msg=$("#message"),quill=$("#quill");
function nib(x,y){quill.style.left=x+"px";quill.style.top=y+"px";}
msg.onpointermove=e=>{const r=$(".verso").getBoundingClientRect();nib(e.clientX-r.left,e.clientY-r.top);};
function writingNib(){
  const cs=getComputedStyle(msg),mirror=document.createElement("div");mirror.style.cssText="position:fixed;left:-10000px;top:0;white-space:pre-wrap;overflow-wrap:anywhere;visibility:hidden";
  mirror.style.font=cs.font;mirror.style.lineHeight=cs.lineHeight;mirror.style.width=msg.clientWidth+"px";mirror.textContent=msg.value.slice(0,msg.selectionEnd);
  const mark=document.createElement("span");mark.textContent="\u200b";mirror.append(mark);document.body.append(mirror);
  nib(msg.offsetLeft+Math.min(msg.clientWidth-17,mark.offsetLeft),msg.offsetTop+Math.max(12,Math.min(msg.clientHeight,mark.offsetTop-msg.scrollTop+parseFloat(cs.lineHeight))));mirror.remove();
}
msg.oninput=()=>{msg.removeAttribute("aria-invalid");writeError=false;$("#write-status").textContent="";writingNib();};msg.onkeyup=writingNib;msg.onfocus=writingNib;
$("#to-send").onclick=()=>{if(!msg.value.trim()){writeError=true;flip(true);return;}show("send");};
const arena=$("#arena"),parcel=$("#parcel"),target=$("#target");
let drag=null,deliveryTimer,flight;
// Mouse and touch users can keep writing after choosing ink. Keyboard users
// retain the radio group's native arrow-key navigation.
let writingField = msg;
for (const field of [msg, $("#lyric-entry")]) {
  field.addEventListener("focus", () => { writingField = field; });
}
let inkPointer = false;
$("#inks").onpointerdown = () => { inkPointer = true; };
$("#inks").onpointercancel = $("#inks").onkeydown = () => { inkPointer = false; };
$("#inks").onclick = event => {
  if (inkPointer && event.target.matches('input[name="ink"]')) {
    inkPointer = false;
    writingField.focus({preventScroll:true});
  }
};
$("#inks").onchange=e=>$("#folio").style.setProperty("--writing-ink",e.target.value);
function stopDelivery(){
  clearTimeout(deliveryTimer);
  if(flight){flight.cancel();flight=null;}
  resetParcel();
}
function resetParcel(){drag=null;parcel.classList.remove("grip");arena.classList.remove("dropped","in-range","holding");parcel.style.removeProperty("--dx");parcel.style.removeProperty("--dy");}
function setMode(m){stopDelivery();mode=m;missed=false;arena.dataset.mode=m;all("[data-mode]").filter(b=>b.tagName==="BUTTON").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.mode===m)));paint();}
all("#modes button").forEach(b=>b.onclick=()=>setMode(b.dataset.mode));
function finish(gesture = mode) {
  if (scene !== "send") return;
  if (!selectedTrack) { show("find"); return; }
  const personalFeedback = msg.value.trim();
  if (!personalFeedback) { writeError = true; show("write"); flip(true); return; }
  const lyric = currentLyrics().find(item => item.id === selectedLyricId);
  localLetters.save({
    submissionId,
    songId: selectedTrack.id,
    songTitle: selectedTrack.title,
    artistName: selectedTrack.artist,
    songLink: selectedTrack.link || null,
    selectedLyric: lyric ? { id: lyric.id, text: lyric.text, rightsReference: lyric.rightsReference } : null,
    userEnteredLyric: lyric ? null : ($("#lyric-entry").value.trim() || null),
    personalFeedback,
    selectedGesture: gesture
  });
  delivered = { feedback: personalFeedback, gesture };
  submissionId = null;
  show("confirmation");
}
$("#simple").onclick = () => finish(null);
parcel.onpointerdown=e=>{if(drag||arena.classList.contains("dropped")||!e.isPrimary||e.button!==0)return;drag={x:e.clientX,y:e.clientY,id:e.pointerId};missed=false;$("#drop-status").textContent="";parcel.classList.add("grip");arena.classList.add("holding");parcel.setPointerCapture(e.pointerId);};
function inDropZone(event){
  const zone=$("#drop-zone").getBoundingClientRect(), ball=parcel.getBoundingClientRect();
  const contains=(x,y)=>x>=zone.left && x<=zone.right && y>=zone.top && y<=zone.bottom;
  return contains(event.clientX,event.clientY) || contains(ball.left+ball.width/2,ball.top+ball.height/2);
}
parcel.onpointermove=e=>{
  if(drag?.id!==e.pointerId)return;
  parcel.style.setProperty("--dx",e.clientX-drag.x+"px");
  parcel.style.setProperty("--dy",e.clientY-drag.y+"px");
  const ready=inDropZone(e);
  if(ready!==arena.classList.contains("in-range")){
    arena.classList.toggle("in-range",ready);
    $("#drop-status").textContent=ready?t("ready"):"";
  }
};
parcel.onpointerup=e=>{
  if(drag?.id!==e.pointerId)return;
  const flick=mode==="throw" && e.clientX-drag.x>=Math.min(56,arena.clientWidth*.12);
  if(!flick && !inDropZone(e)){resetParcel();missed=true;paint();return;}
  drag=null;
  const ball=parcel.getBoundingClientRect(), landing=target.getBoundingClientRect();
  const dx=landing.left+landing.width*(mode==="mail"?.31:.5)-ball.left-ball.width/2;
  const dy=landing.top+landing.height*(mode==="mail"?.38:.54)-ball.top-ball.height/2;
  arena.classList.add("in-range","dropped");
  if(reduced()){finish();return;}
  const shot=mode==="throw";
  const poses=[{translate:"0px 0px",scale:1,opacity:1}];
  if(shot)poses.push({translate:dx*.55+"px "+(Math.min(dy,0)-66)+"px",scale:.8,rotate:"12deg",opacity:1,offset:.48});
  poses.push({translate:dx+"px "+dy+"px",scale:.35,opacity:0});
  const duration=shot?640:360;
  flight=parcel.animate(poses,{duration,easing:shot?"linear":"ease-in",fill:"forwards"});
  deliveryTimer=setTimeout(()=>{
    arena.classList.remove("in-range","holding");
    deliveryTimer=setTimeout(finish,mode==="mail"?360:100);
  },duration);
};
parcel.onpointercancel=()=>{resetParcel();paint();};
$("#restart").onclick=()=>{opened=false;delivered=null;archiveView="playlist";$("#receipt-output").hidden=true;$("#print-key").dataset.t="printKey";$("#print-key").setAttribute("aria-expanded","false");$("#receipt-history").open=false;const firstInk=$("#inks input");firstInk.checked=true;$("#folio").style.setProperty("--writing-ink",firstInk.value);selectedTrack=chosen=submissionId=null;selectedLyricId=notice="";$("#lyric-entry").value="";writeError=false;msg.value="";$("#greeting").value="dear";$("#custom-greeting").value="";$("#song-form").reset();linkedFields();selectPaper(0);flip(false);filterTracks();setMode("throw");show("opening");};
function openView(id) {
  if (!delivered || !["playlist","actions","concert","receipts"].includes(id)) return;
  archiveView = id;
  all(".display article").forEach(el => el.hidden = el.id !== id);
  all(".rack button").forEach(el => el.setAttribute("aria-pressed",String(el.dataset.view === id)));
  if (scene !== "updates") show("updates"); else canonicalUrl();
  const heading = $("#"+id+" h3");
  heading.tabIndex = -1;
  heading.focus({preventScroll:true});
  if (matchMedia("(max-width:700px)").matches) heading.scrollIntoView({block:"start",behavior:reduced()?"instant":"smooth"});
}
all("[data-view]").forEach(b => b.onclick = () => openView(b.dataset.view));
all('a[href="#home"]').forEach(link => link.onclick = event => {
  event.preventDefault();
  resetTear();
  show(delivered ? "confirmation" : "opening");
});
$('nav a[href="#updates"]').onclick = event => { event.preventDefault(); openView(archiveView); };
$("#track-receipt").onclick = event => { event.preventDefault(); openView("receipts"); };
let feedAnimation;
$("#print-key").onclick=()=>{
  const output=$("#receipt-output"), sheet=output.querySelector(".receipt");
  output.hidden=false;
  $("#print-key").setAttribute("aria-expanded","true");
  $("#print-key").dataset.t="reprint";$("#print-key").textContent=t("reprint");
  feedAnimation?.cancel();
  if(!reduced())feedAnimation=sheet.animate([{transform:"translateY(-100%)"},{transform:"translateY(0)"}],{duration:1050,easing:"cubic-bezier(.2,.52,.36,1)"});
};
selectPaper(0);flip(false);filterTracks();setMode("throw");
show("opening", false);

// Reloading this tab resumes its draft. A new visit always opens on the poster.
const journeyKey = "hit-us-paper-journey:v1";
const draftFields = ["search","url","link-title","link-artist","greeting","custom-greeting","message","lyric-entry"];
window.addEventListener("pagehide", () => {
  const draft = {
    scene, opened, selectedTrack, choice:chosen?.id, submissionId, paper, mode,
    selectedLyricId, delivered, archiveView, turned:$("#folio").classList.contains("turned"),
    ink:$("#inks input:checked").value, printed:!$("#receipt-output").hidden,
    historyOpen:$("#receipt-history").open,
    fields:Object.fromEntries(draftFields.map(id => [id,document.getElementById(id).value]))
  };
  try { sessionStorage.setItem(journeyKey,JSON.stringify(draft)); } catch {}
});
function resumeJourney() {
  if (!["reload","back_forward"].includes(performance.getEntriesByType("navigation")[0]?.type)) return;
  let draft;
  try { draft = JSON.parse(sessionStorage.getItem(journeyKey)); } catch { return; }
  if (!draft?.opened || !draft.fields) return;
  opened = true;
  for (const id of draftFields) document.getElementById(id).value = draft.fields[id] || "";
  selectedTrack = draft.selectedTrack;
  chosen = tracks.find(track => track.id === draft.choice) || null;
  submissionId = draft.submissionId;
  selectedLyricId = draft.selectedLyricId;
  delivered = draft.delivered;
  linkedFields();
  filterTracks();
  selectPaper(files[draft.paper] ? draft.paper : 0);
  const ink = all("#inks input").find(input => input.value === draft.ink);
  if (ink) { ink.checked = true; $("#folio").style.setProperty("--writing-ink", ink.value); }
  setMode(draft.mode);
  flip(draft.turned);
  if (draft.printed && delivered) {
    $("#receipt-output").hidden = false;
    $("#print-key").dataset.t = "reprint";
    $("#print-key").setAttribute("aria-expanded","true");
    $("#receipt-history").open = draft.historyOpen;
  }
  if (delivered) archiveView = draft.archiveView || "playlist";
  if (draft.scene === "updates" && delivered) openView(draft.archiveView);
  else show(canVisit(draft.scene) ? draft.scene : "find", false);
}
resumeJourney();

window.addEventListener("pageshow", event => {
  if (!event.persisted) return;
  try {
    const saved = JSON.parse(localStorage.getItem("hit-us-architecture-locale"));
    if (languages.includes(saved?.language)) {
      language = saved.language;
      region = saved.region;
      paint();
    }
  } catch {}
});
