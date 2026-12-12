
"use strict";
/* =====================================================================
   JINGLERA — jingle cart wall. Single file, no dependencies.
   Copyright (c) 2026 Juan Pablo Jiménez Carranza. All rights reserved (see LICENSE).
   The MP3 encoder block (lamejs, LGPL-3.0) keeps its own licence.
   Runs on the web at jinglera.com (Google Drive, disk folder or browser storage)
   and as a downloaded file (disk folder or browser storage).
   ===================================================================== */
const APP_VERSION = "0.66.0";
/* Mute (the speaker by the volume): only on this device and until the app is closed, so it never stays silent by surprise */
let muted=false;
function masterLevel(){ return muted ? 0 : set().masterVol; }
function setMuted(on){
  muted=!!on; document.body.classList.toggle("muted", muted);
  const b=document.getElementById("mutebtn");
  if(b){ b.innerHTML = muted ? ICON.mute : ICON.vol; b.setAttribute("aria-pressed", muted ? "true" : "false"); b.title = muted ? tr("Sin sonido: toca para volver a oír") : tr("Silenciar todo"); }
  Audio_.setMaster(masterLevel());
  toast(muted ? tr("Sin sonido: los jingles siguen en marcha pero no se oyen. Toca el altavoz para volver a oírlos.") : tr("Sonido activado"));
}
const DRIVE = "Google Drive";
const ROOT_NAME = "Jinglera";
const AUDIO_EXT = /\.(mp3|wav|wave|bwf|ogg|oga|opus|m4a|aac|mp4|flac|webm|aif|aiff|aifc|weba|mp2|mpa|m2a|mpga)$/i;
const COLORS = ["#c92a2a","#d9480f","#e67700","#5c940d","#2b8a3e","#087f5b","#0b7285","#1864ab","#364fc7","#5f3dc4","#862e9c","#a61e4d","#495057","#212529"];

/* Conditions of a colour category: [type, how it reads in the list] */
const COND_TYPES = [["name","el nombre contiene"],["noname","el nombre NO contiene"],["between","dura entre"],["more","dura más de"],["less","dura menos de"],["acap","es una acapella"],["loop","está en bucle"],["duck","tiene ducking"]];
const DEFAULT_SETTINGS = {
  trigger:"down",          // "down" = plays on touch (lowest latency), "up" = on finger release
  others:"crossfade",      // when firing another one: "crossfade" (fade out) | "cut" | "mix"
  crossfadeMs:300,
  autoDedupe:true,         // repeated audio (the same file content loaded more than once) is merged on its own, with «Deshacer»
  retap:"stop",            // when tapping one that is playing: "stop" | "restart" | "ignore" | "overlap"
  stopFadeMs:150,
  stopAllFadeMs:600,
  warnSec:5,
  timeMode:"remaining",    // "remaining" | "elapsed" | "both" | "none"
  masterVol:1,
  layout:"auto",           // "auto" = fit the available space | "fixed" = fixed rows and columns
  rows:4, cols:4, gap:8,
  dropMode:"swap",         // "swap" | "insert"
  longPressMs:450,
  cancelOnLongPress:true,  // with trigger on touch: cuts the sound if it turns into a long press
  swipeOnTiles:true,
  fontScale:1,
  theme:"auto",            // "auto" | "dark" | "light"
  showEmptyPlus:true,
  showHandles:"corner",    // row/column handles: "all" | "corner" | "none"
  gapMode:"separators",    // huecos: "separators" | "fixed" | "list"
  mp3Mode:"off",           // convert added audio to MP3: "off" | "256" | "320"
  bundleMp3:"320",         // audio inside the HTML copy: "off" | "256" | "320"
  swipeZone:"down",        // strip for swiping between panels: "always" | "down" | "never"
  tileShape:"square",      // "square" | "fill" | "4:3" | "3:2" | "16:9" | "3:4"
  tileRadius:12,
  hotkeys:true,
  fnKeys:true,
  // automatic colours for jingles without a colour of their own; the first rule that matches wins
  colorRules:[{id:"short",name:"Cortos",on:false,c:"#e67700",conds:[{t:"less",a:5}]},{id:"long",name:"Largos",on:false,c:"#1864ab",conds:[{t:"more",a:60}]},{id:"acap",name:"Acapellas",on:false,c:"#862e9c",conds:[{t:"acap"}]}],             // F1–F12 fire tiles 1–12 of the panel on screen
  startFS:false,           // no longer used (0.54): full screen is always by hand, with its button
  escStops:true,
  autosave:true,
  autosaveDelayMs:2000,
  conflict:"newest",       // "newest" | "remote" | "local" | "ask"
  missing:"keep",          // "keep" | "remove"
  preload:"adjacent",      // "adjacent" | "all" | "page"
  keepAlive:true,
  confirmDelete:true,
  tileNumbers:true,        // show each tile's number
  pulse:true,              // tiles move with the sound while they play
  duckDb:-12,              // level of the others while a «ducking» jingle plays
  duckAttackMs:120, duckReleaseMs:600,
  normTarget:-16,          // loudness target for «Normalize» (LUFS)
  autoNorm:false,          // normalize audio when it is added
  normMode:"gain",         // "gain" = a gain stored in the tile | "file" = a normalized copy of the file replaces it
  detectAcapella:true      // offer ducking for audio whose name says it is an a cappella
};
const DEVICE_DEFAULTS = { appInstalled:false, lastVer:"", knownShows:[], knownAudios:[], knownAt:{}, knownSig:null, openShow:"", recentShows:[], sendTo:[], uploadLocal:"ask", gLibraryId:"", mp3AskAt:0, firstUse:0, supportAskAt:0, installAskAt:0, gPath:"", mode:"", pickerOk:false, gEmail:"", gStore:false, srv:false, srvEnd:null, shareDays:30, received:[], gRootId:"", lastRemoteAt:0, lang:"auto", source:"auto", sinkId:"", driveRootId:"", lastPage:0, appCopySig:"", pending:false, unisonHelp:0, activeSet:"", libW:0, dupKeep:[], played:{} };

/* ------------------------------- utils ------------------------------- */
const $ = (s, el=document) => el.querySelector(s);
const uid = () => Math.random().toString(36).slice(2,10) + Date.now().toString(36).slice(-4);
const clamp = (v,a,b) => Math.max(a, Math.min(b, v));
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const fmtTime = s => { if(!isFinite(s)||s<0) s=0; if(s<10) return s.toFixed(1); const m=Math.floor(s/60), r=Math.floor(s%60); return m+":"+String(r).padStart(2,"0"); };
const stripExt = n => n.replace(/\.[^.]+$/,"");
const pageLabel = folder => folder.replace(/^\d+\s*[-_.]?\s*/,"") || folder;
const isAudioName = n => AUDIO_EXT.test(n);
const textColorFor = hex => { const h=hex.replace("#",""); if(h.length<6) return "#fff"; const r=parseInt(h.slice(0,2),16),g=parseInt(h.slice(2,4),16),b=parseInt(h.slice(4,6),16); return (0.299*r+0.587*g+0.114*b)>170?"#111":"#fff"; };
function b64ToBytes(b64){ const bin=atob(b64.replace(/\s/g,"")); const u=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) u[i]=bin.charCodeAt(i); return u; }
async function blobToB64(blob){ const buf=new Uint8Array(await blob.arrayBuffer()); let s=""; const CH=0x8000; for(let i=0;i<buf.length;i+=CH) s+=String.fromCharCode.apply(null, buf.subarray(i,i+CH)); return btoa(s); }
function mimeFor(name){ const e=(name.split(".").pop()||"").toLowerCase(); return ({mp3:"audio/mpeg",wav:"audio/wav",wave:"audio/wav",ogg:"audio/ogg",oga:"audio/ogg",opus:"audio/ogg",m4a:"audio/mp4",mp4:"audio/mp4",aac:"audio/aac",flac:"audio/flac",webm:"audio/webm",weba:"audio/webm",aif:"audio/aiff",aiff:"audio/aiff",aifc:"audio/aiff",bwf:"audio/wav",mp2:"audio/mpeg",mpa:"audio/mpeg",m2a:"audio/mpeg",mpga:"audio/mpeg"})[e]||"application/octet-stream"; }
const IN_FRAME = (()=>{ try{ return window.self!==window.top; }catch(e){ return true; } })();
const HAS_CLAUDE = !!(window.claude && typeof window.claude.use==="function");
const HAS_FSA = typeof window.showDirectoryPicker==="function";

