/* ------------------------------ languages ------------------------------ */
/* Texts are written in Spanish in the code. A translator walks the screen and replaces each text
   with its version in the chosen language; texts with variable data («Quitado «X»») are matched by pattern.
   Anything marked with data-notr (jingle and panel names) is never translated. */
const LANGS = { es:"Español", en:"English", pt:"Português", fr:"Français", it:"Italiano", de:"Deutsch", pl:"Polski", ca:"Català", gl:"Galego", eu:"Euskara" };
const LORDER = ["en","pt","fr","it","de","ca","gl","eu","pl"];
const I18N = /*I18N-START*//*I18N-END*/;
let LANG = "es";
const TR = { exact:new Map(), pats:[], cache:new Map() };
function detectLang(pref){
  if(pref && pref!=="auto" && LANGS[pref]) return pref;
  const ls = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language||"en"];
  for(const l of ls){ const b=String(l).toLowerCase().split(/[-_]/)[0]; if(LANGS[b]) return b; }
  return "en";
}
function setupI18n(lang){
  LANG = lang; document.documentElement.lang = lang;
  TR.exact.clear(); TR.pats=[]; TR.cache.clear();
  if(lang==="es") return;
  const li = LORDER.indexOf(lang);
  for(const [k,arr] of Object.entries(I18N)){
    const v = arr && arr[li]; if(!v) continue;
    TR.exact.set(k, v);
    if(!/\{\d+\}/.test(k)) continue;
    const parts = k.split(/(\{\d+\})/); const nums=[]; const noRec=new Set(); let src="^", lit=0;
    parts.forEach((x,i)=>{
      const m=/^\{(\d+)\}$/.exec(x);
      if(m){ nums.push(m[1]); src+="([\\s\\S]+?)"; if(/«$/.test(parts[i-1]||"") || /^»/.test(parts[i+1]||"")) noRec.add(m[1]); }
      else { src+=x.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"); lit+=x.replace(/\s/g,"").length; }
    });
    TR.pats.push({ re:new RegExp(src+"$"), out:v, nums, noRec, lit });
  }
  TR.pats.sort((a,b)=>b.lit-a.lit);
}
function trCore(sx, depth){
  const key=depth+"|"+sx; if(TR.cache.has(key)) return TR.cache.get(key);
  let r = TR.exact.get(sx);
  if(r==null){
    for(const p of TR.pats){
      const m=p.re.exec(sx); if(!m) continue;
      const caps={};
      p.nums.forEach((n,i)=>{ let c=m[i+1]; if(depth<3 && !p.noRec.has(n)) c=trPiece(c, depth+1); caps[n]=c; });
      r = p.out.replace(/\{(\d+)\}/g, (_,n)=>caps[n]!=null?caps[n]:"");
      break;
    }
  }
  if(r==null) r=sx;
  if(TR.cache.size>5000) TR.cache.clear();
  TR.cache.set(key, r); return r;
}
function trPiece(sx, depth=0){
  if(LANG==="es" || !sx) return sx;
  const m=/^(\s*)([\s\S]*?)(\s*)$/.exec(sx); const core=m[2].replace(/\s+/g," ");
  if(!core || !/[A-Za-zÀ-ÿ]/.test(core)) return sx;
  const t=trCore(core, depth); return t===core ? sx : m[1]+t+m[3];
}
/* For texts that do not go through the screen (default names, files) */
function tr(es, ...args){ const base = LANG==="es" ? es : (TR.exact.get(es) || es); return base.replace(/\{(\d+)\}/g, (_,n)=>args[n-1]!=null?args[n-1]:""); }
const TR_ATTRS=["title","placeholder","aria-label","data-info","data-tip"];
function trSkip(el){ return !!(el && el.closest && el.closest("[data-notr],script,style,textarea")); }
function trNode(n){
  if(n.nodeType===3){
    if(n._trOut===n.data || trSkip(n.parentElement)) return;
    const v=trPiece(n.data); n._trOut=v; if(v!==n.data) n.data=v;
  } else if(n.nodeType===1){
    if(n.hasAttribute("data-notr") || /^(SCRIPT|STYLE|TEXTAREA)$/.test(n.tagName)) return;
    for(const a of TR_ATTRS){ const v=n.getAttribute(a); if(v){ const t=trPiece(v); if(t!==v) n.setAttribute(a,t); } }
    for(const c of n.childNodes) trNode(c);
  }
}
function startI18n(){
  if(LANG==="es") return;
  trNode(document.body);
  new MutationObserver(ms=>{
    for(const m of ms){
      if(m.type==="childList") m.addedNodes.forEach(trNode);
      else if(m.type==="characterData") trNode(m.target);
      else if(m.type==="attributes"){ const el=m.target; if(trSkip(el)) continue; const v=el.getAttribute(m.attributeName); if(v){ const t=trPiece(v); if(t!==v) el.setAttribute(m.attributeName,t); } }
    }
  }).observe(document.body, { childList:true, subtree:true, characterData:true, attributes:true, attributeFilter:TR_ATTRS });
}

