/* ---- audio formats the browser cannot decode ----
   MPEG-1/2 Layer II (MP2: .mp2/.mpa, or inside a broadcast WAV/BWF), AIFF/AIFC, WAV with ADPCM or 64-bit float, RF64/BW64.
   Pure JavaScript, no dependencies: it runs inside a worker (see Codecs) so a long file never blocks the board.
   sniff(bytes) says who decodes a file: null = the browser; {native:[start,length]} = the browser, only that part
   (MP3 inside a WAV); {js:"…"} = this decoder. decode(bytes) returns {sampleRate, channels:[Float32Array…]}, or {native} too.
   It must stay self-contained (no outside names): the worker is built from its source text. */
function AudioCodecs(){
  "use strict";
  const MAX_SAMPLES = 48000*60*60;   // per channel: 1 hour at 48 kHz, so a damaged or hostile file cannot eat the memory
  const MAX_CH = 8;
  const tag = (u, o) => String.fromCharCode(u[o], u[o+1], u[o+2], u[o+3]);
  const le16 = (u, o) => u[o] | (u[o+1]<<8), le32 = (u, o) => (u[o] | (u[o+1]<<8) | (u[o+2]<<16) | (u[o+3]<<24))>>>0;
  const be16 = (u, o) => (u[o]<<8) | u[o+1], be32 = (u, o) => ((u[o]<<24) | (u[o+1]<<16) | (u[o+2]<<8) | u[o+3])>>>0;
  function fail(msg){ throw new Error(msg); }

  /* ---------- MPEG audio frame headers ---------- */
  const BR = [[0,32,48,56,64,80,96,112,128,160,192,224,256,320,384], [0,8,16,24,32,40,48,56,64,80,96,112,128,144,160]];   // Layer II kbit/s: MPEG-1, MPEG-2/2.5
  const SR = [44100, 48000, 32000];
  function header(u, o){
    if(o+4 > u.length || u[o]!==0xFF || (u[o+1]&0xE0)!==0xE0) return null;
    const ver=(u[o+1]>>3)&3, layer=(u[o+1]>>1)&3, bri=u[o+2]>>4, sri=(u[o+2]>>2)&3;
    if(ver===1 || layer===0 || bri===15 || sri===3) return null;
    const lsf = ver!==3, sampleRate = SR[sri] >> (ver===3 ? 0 : ver===2 ? 1 : 2);
    const h = { layer:4-layer, lsf, sampleRate, crc:!(u[o+1]&1), pad:(u[o+2]>>1)&1, mode:u[o+3]>>6, ext:(u[o+3]>>4)&3, bri };
    h.channels = h.mode===3 ? 1 : 2;
    if(h.layer===2){ if(!bri) return h.size=0, h; h.kbps=BR[lsf?1:0][bri]; h.size=Math.floor(144000*h.kbps/sampleRate)+h.pad; }
    else if(h.layer===1){ h.size=0; }
    else { const k=[[0,32,40,48,56,64,80,96,112,128,160,192,224,256,320],[0,8,16,24,32,40,48,56,64,80,96,112,128,144,160]][lsf?1:0][bri]; h.size=bri ? Math.floor((lsf?72000:144000)*k/sampleRate)+h.pad : 0; }
    return h;
  }
  function skipId3(u, o){ while(o+10<=u.length && u[o]===0x49 && u[o+1]===0x44 && u[o+2]===0x33) o += 10 + ((u[o+6]&127)<<21 | (u[o+7]&127)<<14 | (u[o+8]&127)<<7 | (u[o+9]&127)) + (u[o+5]&0x10 ? 10 : 0); return o; }
  /* First frame of a stream: a header whose next frame also starts where it should (so stray 0xFF bytes do not fool it) */
  function firstFrame(u, start, end, maxScan){
    const stop=Math.min(end-4, start+maxScan);
    for(let o=start; o<stop; o++){
      const h=header(u, o); if(!h || !h.size) continue;
      // the next two frames must follow, alike (a short file may end sooner)
      let ok=true, n=o+h.size;
      for(let k=0; k<2 && ok && n+4<=end; k++){ const h2=header(u, n); ok = !!(h2 && h2.size && h2.layer===h.layer && h2.sampleRate===h.sampleRate); if(ok) n+=h2.size; }
      if(ok && (n+4>end ? o===start : true)) return { o, h };
    }
    return null;
  }

  /* ---------- MPEG-1/2 Layer II decoder (ISO/IEC 11172-3 and 13818-3) ---------- */
  // Quantization classes: levels, bits per codeword, grouped (three samples in one codeword)
  const Q = [[3,5,1],[5,7,1],[7,3,0],[9,10,1],[15,4,0],[31,5,0],[63,6,0],[127,7,0],[255,8,0],[511,9,0],[1023,10,0],[2047,11,0],[4095,12,0],[8191,13,0],[16383,14,0],[32767,15,0],[65535,16,0]];
  const q = n => [3,5,7,9,15,31,63,127,255,511,1023,2047,4095,8191,16383,32767,65535].indexOf(n);
  // Allocation tables: rows of [nbal, classes…] and how many subbands use each row
  const row = (nbal, levels) => ({ nbal, cls:[-1].concat(levels.map(q)) });
  const HI0=row(4,[3,7,15,31,63,127,255,511,1023,2047,4095,8191,16383,32767,65535]), HI1=row(4,[3,5,7,9,15,31,63,127,255,511,1023,2047,4095,8191,65535]),
        HI2=row(3,[3,5,7,9,15,31,65535]), HI3=row(2,[3,5,65535]);
  const LO0=row(4,[3,5,9,15,31,63,127,255,511,1023,2047,4095,8191,16383,32767]), LO1=row(3,[3,5,9,15,31,63,127]);
  const LS0=row(4,[3,5,7,9,15,31,63,127,255,511,1023,2047,4095,8191,16383]), LS1=row(3,[3,5,9,15,31,63,127]), LS2=row(2,[3,5,9]);
  const rep = (r, n) => Array(n).fill(r);
  const TABLES = [
    [].concat(rep(HI0,3), rep(HI1,8), rep(HI2,12), rep(HI3,4)),   // B.2a: 27 subbands
    [].concat(rep(HI0,3), rep(HI1,8), rep(HI2,12), rep(HI3,7)),   // B.2b: 30
    [].concat(rep(LO0,2), rep(LO1,6)),                            // B.2c: 8
    [].concat(rep(LO0,2), rep(LO1,10)),                           // B.2d: 12
    [].concat(rep(LS0,4), rep(LS1,7), rep(LS2,19)),               // MPEG-2 low sampling rates (13818-3 B.1): 30
  ];
  function pickTable(h){
    if(h.lsf) return TABLES[4];
    const perCh = h.kbps / h.channels;
    if((h.sampleRate===48000 && perCh>=56) || (perCh>=56 && perCh<=80)) return TABLES[0];
    if(h.sampleRate!==48000 && perCh>=96) return TABLES[1];
    if(h.sampleRate!==32000 && perCh<=48) return TABLES[2];
    return TABLES[3];
  }
  const SCALE = new Float64Array(64); for(let i=0;i<63;i++) SCALE[i]=Math.pow(2, 1-i/3);   // index 63 is not allowed: silence
  // Synthesis window D[i] of the standard (Table 3-B.3), in units of 1/65536
  const WIN = new Float64Array([0,-1,-1,-1,-1,-1,-1,-2,-2,-2,-2,-3,-3,-4,-4,-5,-5,-6,-7,-7,-8,-9,-10,-11,-13,-14,-16,-17,-19,-21,-24,-26,-29,-31,-35,-38,-41,-45,-49,-53,-58,-63,-68,-73,-79,-85,-91,-97,-104,-111,-117,-125,-132,-139,-147,-154,-161,-169,-176,-183,-190,-196,-202,-208,213,218,222,225,227,228,228,227,224,221,215,208,200,189,177,163,146,127,106,83,57,29,-2,-36,-72,-111,-153,-197,-244,-294,-347,-401,-459,-519,-581,-645,-711,-779,-848,-919,-991,-1064,-1137,-1210,-1283,-1356,-1428,-1498,-1567,-1634,-1698,-1759,-1817,-1870,-1919,-1962,-2001,-2032,-2057,-2075,-2085,-2087,-2080,-2063,2037,2000,1952,1893,1822,1739,1644,1535,1414,1280,1131,970,794,605,402,185,-45,-288,-545,-814,-1095,-1388,-1692,-2006,-2330,-2663,-3004,-3351,-3705,-4063,-4425,-4788,-5153,-5517,-5879,-6237,-6589,-6935,-7271,-7597,-7910,-8209,-8491,-8755,-8998,-9219,-9416,-9585,-9727,-9838,-9916,-9959,-9966,-9935,-9863,-9750,-9592,-9389,-9139,-8840,-8492,-8092,-7640,-7134,6574,5959,5288,4561,3776,2935,2037,1082,70,-998,-2122,-3300,-4533,-5818,-7154,-8540,-9975,-11455,-12980,-14548,-16155,-17799,-19478,-21189,-22929,-24694,-26482,-28289,-30112,-31947,-33791,-35640,-37489,-39336,-41176,-43006,-44821,-46617,-48390,-50137,-51853,-53534,-55178,-56778,-58333,-59838,-61289,-62684,-64019,-65290,-66494,-67629,-68692,-69679,-70590,-71420,-72169,-72835,-73415,-73908,-74313,-74630,-74856,-74992,75038,74992,74856,74630,74313,73908,73415,72835,72169,71420,70590,69679,68692,67629,66494,65290,64019,62684,61289,59838,58333,56778,55178,53534,51853,50137,48390,46617,44821,43006,41176,39336,37489,35640,33791,31947,30112,28289,26482,24694,22929,21189,19478,17799,16155,14548,12980,11455,9975,8540,7154,5818,4533,3300,2122,998,-70,-1082,-2037,-2935,-3776,-4561,-5288,-5959,6574,7134,7640,8092,8492,8840,9139,9389,9592,9750,9863,9935,9966,9959,9916,9838,9727,9585,9416,9219,8998,8755,8491,8209,7910,7597,7271,6935,6589,6237,5879,5517,5153,4788,4425,4063,3705,3351,3004,2663,2330,2006,1692,1388,1095,814,545,288,45,-185,-402,-605,-794,-970,-1131,-1280,-1414,-1535,-1644,-1739,-1822,-1893,-1952,-2000,2037,2063,2080,2087,2085,2075,2057,2032,2001,1962,1919,1870,1817,1759,1698,1634,1567,1498,1428,1356,1283,1210,1137,1064,991,919,848,779,711,645,581,519,459,401,347,294,244,197,153,111,72,36,2,-29,-57,-83,-106,-127,-146,-163,-177,-189,-200,-208,-215,-221,-224,-227,-228,-228,-227,-225,-222,-218,213,208,202,196,190,183,176,169,161,154,147,139,132,125,117,111,104,97,91,85,79,73,68,63,58,53,49,45,41,38,35,31,29,26,24,21,19,17,16,14,13,11,10,9,8,7,7,6,5,5,4,4,3,3,2,2,2,2,1,1,1,1,1,1].map(x=>x/65536));
  // 32-point DCT-II (Lee's algorithm): X[m] = sum S[k] cos(m(2k+1)pi/64)
  const DCT_COS = []; for(let n=32;n>=2;n>>=1){ const c=new Float64Array(n/2); for(let i=0;i<n/2;i++) c[i]=0.5/Math.cos((2*i+1)*Math.PI/(2*n)); DCT_COS[n]=c; }
  const SCR = []; for(let n=16;n>=1;n>>=1) SCR[n]=[new Float64Array(n), new Float64Array(n), new Float64Array(n), new Float64Array(n)];
  function dct(x, n, out){
    if(n===2){ const p=x[0], r=x[1]; out[0]=p+r; out[1]=(p-r)*DCT_COS[2][0]; return; }
    const h=n>>1, c=DCT_COS[n], t=SCR[h], a=t[0], b=t[1], A=t[2], B=t[3];
    for(let i=0;i<h;i++){ const p=x[i], r=x[n-1-i]; a[i]=p+r; b[i]=(p-r)*c[i]; }
    dct(a, h, A); dct(b, h, B);
    for(let i=0;i<h-1;i++){ out[2*i]=A[i]; out[2*i+1]=B[i]+B[i+1]; }
    out[n-2]=A[h-1]; out[n-1]=B[h-1];
  }
  function Synth(){
    const V=new Float64Array(1024), X=new Float64Array(32); let off=0;
    // 32 subband samples in, 32 PCM samples out at out[pos]
    this.run = (S, out, pos) => {
      dct(S, 32, X);
      off = (off-64) & 1023;
      for(let i=0;i<16;i++) V[off+i]=X[16+i];
      V[off+16]=0;   // X[32] is always 0
      for(let i=17;i<=48;i++) V[off+i]=-X[48-i];
      for(let i=49;i<64;i++) V[off+i]=-X[i-48];
      for(let j=0;j<32;j++){
        let s=0;
        for(let i=0;i<8;i++){ s += WIN[i*64+j]*V[(off+i*128+j)&1023] + WIN[i*64+32+j]*V[(off+i*128+96+j)&1023]; }
        out[pos+j]=s;
      }
    };
  }
  function Bits(u, o, end){ this.u=u; this.p=o*8; this.end=end*8; }
  Bits.prototype.read = function(n){ let v=0; while(n--){ const p=this.p++; v = (v<<1) | (p<this.end ? (this.u[p>>3]>>(7-(p&7)))&1 : 0); } return v>>>0; };

  function decodeMpeg(u, start, end){
    const first=firstFrame(u, start, end, 65536);
    if(!first) fail("no MPEG audio frames");
    if(first.h.layer!==2) fail("MPEG layer "+first.h.layer+" is not decoded here");
    const sampleRate=first.h.sampleRate, nch=first.h.channels;
    let cap=Math.min(MAX_SAMPLES, Math.ceil((end-start)/Math.max(24, first.h.size-1))*1152+1152);
    let outs=[]; for(let c=0;c<nch;c++) outs.push(new Float32Array(cap));
    const syn=[new Synth(), new Synth()], S=new Float64Array(32), blk=new Float64Array(32);
    const alloc=[new Int8Array(32), new Int8Array(32)], scf=[[],[]], sam=[[],[]];
    for(let c=0;c<2;c++) for(let s=0;s<32;s++){ scf[c].push(new Int8Array(3)); sam[c].push(new Float64Array(3)); }
    let o=first.o, n=0;
    while(o+4<=end){
      const h=header(u, o);
      if(!h || h.layer!==2 || !h.size || h.sampleRate!==sampleRate || o+h.size>end){
        if(h && h.layer===2 && h.size && o+h.size>end) break;   // the last frame is cut short
        o++; continue;                                           // lost: look for the next frame
      }
      if(n+1152 > cap){ if(cap>=MAX_SAMPLES) break; cap=Math.min(MAX_SAMPLES, cap*2); outs=outs.map(a=>{ const b=new Float32Array(cap); b.set(a); return b; }); }
      const b=new Bits(u, o+4+(h.crc?2:0), o+h.size), ch=h.channels, tab=pickTable(h), sbl=tab.length;
      const bound = h.mode===1 ? Math.min(sbl, (h.ext+1)*4) : (ch===1 ? sbl : sbl);
      for(let s=0;s<sbl;s++){
        const r=tab[s];
        if(s<bound) for(let c=0;c<ch;c++) alloc[c][s]=r.cls[b.read(r.nbal)];
        else { const v=r.cls[b.read(r.nbal)]; alloc[0][s]=alloc[1][s]=v; }
      }
      const scfsi=[[],[]];
      for(let s=0;s<sbl;s++) for(let c=0;c<ch;c++) if(alloc[c][s]>=0) scfsi[c][s]=b.read(2);
      for(let s=0;s<sbl;s++) for(let c=0;c<ch;c++) if(alloc[c][s]>=0){
        const f=scf[c][s];
        switch(scfsi[c][s]){
          case 0: f[0]=b.read(6); f[1]=b.read(6); f[2]=b.read(6); break;
          case 1: f[0]=f[1]=b.read(6); f[2]=b.read(6); break;
          case 2: f[0]=f[1]=f[2]=b.read(6); break;
          default: f[0]=b.read(6); f[1]=f[2]=b.read(6);
        }
      }
      const readTriplet = (k, dst) => {
        const [L, nb, grouped] = Q[k];
        if(grouped){ let v=b.read(nb); for(let i=0;i<3;i++){ const code=v%L; v=(v/L)|0; dst[i]=(2*code-(L-1))/L; } }
        else for(let i=0;i<3;i++) dst[i]=(2*b.read(nb)-(L-1))/L;
      };
      for(let gr=0; gr<12; gr++){
        const part=gr>>2;
        for(let s=0;s<sbl;s++){
          if(s<bound){ for(let c=0;c<ch;c++){ const k=alloc[c][s]; if(k>=0) readTriplet(k, sam[c][s]); else sam[c][s].fill(0); } }
          else { const k=alloc[0][s]; if(k>=0){ readTriplet(k, sam[0][s]); sam[1][s].set(sam[0][s]); } else { sam[0][s].fill(0); sam[1][s].fill(0); } }
        }
        for(let c=0;c<nch;c++){
          for(let i=0;i<3;i++){
            for(let s=0;s<32;s++) S[s] = (s<sbl && alloc[c][s]>=0) ? sam[c][s][i]*SCALE[scf[c][s][part]] : 0;
            syn[c].run(S, blk, 0);
            outs[c].set(blk, n+gr*96+i*32);
          }
        }
      }
      n+=1152; o+=h.size;
    }
    if(!n) fail("no MPEG audio frames");
    return { sampleRate, channels:outs.map(a=>a.subarray(0, n)) };
  }

  /* ---------- PCM, A-law, µ-law, ADPCM ---------- */
  function newOut(nch, frames){ if(nch<1 || nch>MAX_CH) fail("channels"); if(frames>MAX_SAMPLES) fail("too long"); const a=[]; for(let c=0;c<nch;c++) a.push(new Float32Array(frames)); return a; }
  function alaw(v){ v^=0x55; const s=v&0x80, e=(v>>4)&7, m=v&15; let x = e ? ((m<<4)+0x108)<<(e-1) : (m<<4)+8; return (s ? x : -x)/32768; }
  function ulaw(v){ v=~v&255; const s=v&0x80, e=(v>>4)&7, m=v&15; const x=(((m<<3)+0x84)<<e)-0x84; return (s ? -x : x)/32768; }
  const ALAW=new Float32Array(256), ULAW=new Float32Array(256); for(let i=0;i<256;i++){ ALAW[i]=alaw(i); ULAW[i]=ulaw(i); }
  /* Interleaved samples: kind int|uint|float|alaw|ulaw, bytes per sample, big-endian or not */
  function pcm(u, start, len, nch, kind, bytes, big){
    if(!(bytes>=1 && bytes<=8) || nch<1 || !(len>0) || start+len>u.length) fail("no samples");
    const frames=Math.floor(len/(bytes*nch)), out=newOut(nch, frames), dv=new DataView(u.buffer, u.byteOffset+start, frames*bytes*nch);
    let p=0;
    for(let i=0;i<frames;i++) for(let c=0;c<nch;c++, p+=bytes){
      let v;
      if(kind==="float"){ v = bytes===8 ? dv.getFloat64(p, !big) : dv.getFloat32(p, !big); v = v>1 ? 1 : v<-1 ? -1 : v===v ? v : 0; }   // a damaged file must not blast the speakers
      else if(kind==="alaw") v=ALAW[dv.getUint8(p)];
      else if(kind==="ulaw") v=ULAW[dv.getUint8(p)];
      else if(bytes===1) v = kind==="uint" ? (dv.getUint8(p)-128)/128 : dv.getInt8(p)/128;
      else if(bytes===2) v=dv.getInt16(p, !big)/32768;
      else if(bytes===3){ const b0=dv.getUint8(p), b1=dv.getUint8(p+1), b2=dv.getUint8(p+2); let x = big ? (b0<<16)|(b1<<8)|b2 : (b2<<16)|(b1<<8)|b0; if(x&0x800000) x-=0x1000000; v=x/8388608; }
      else v=dv.getInt32(p, !big)/2147483648;
      out[c][i]=v;
    }
    return out;
  }
  const IMA_STEP=[7,8,9,10,11,12,13,14,16,17,19,21,23,25,28,31,34,37,41,45,50,55,60,66,73,80,88,97,107,118,130,143,157,173,190,209,230,253,279,307,337,371,408,449,494,544,598,658,724,796,876,963,1060,1166,1282,1411,1552,1707,1878,2066,2272,2499,2749,3024,3327,3660,4026,4428,4871,5358,5894,6484,7132,7845,8630,9493,10442,11487,12635,13899,15289,16818,18500,20350,22385,24623,27086,29794,32767];
  const IMA_IDX=[-1,-1,-1,-1,2,4,6,8];
  const clamp16 = v => v<-32768 ? -32768 : v>32767 ? 32767 : v;
  function imaAdpcm(u, start, len, nch, align){
    if(align<4*nch) fail("block");
    const per=(align/nch-4)*2+1, blocks=Math.floor(len/align), out=newOut(nch, blocks*per);
    for(let k=0;k<blocks;k++){
      const b=start+k*align, base=k*per;
      for(let c=0;c<nch;c++){
        let pred=(le16(u,b+4*c)<<16)>>16, idx=Math.min(88, u[b+4*c+2]); out[c][base]=pred/32768;
        let n=1;
        for(let g=0; n<per; g++){
          const gp=b+4*nch+(g*nch+c)*4;
          for(let j=0;j<8 && n<per;j++,n++){
            const nib=(u[gp+(j>>1)]>>((j&1)*4))&15, st=IMA_STEP[idx];
            const d=((2*(nib&7)+1)*st)>>3;
            pred=clamp16(nib&8 ? pred-d : pred+d); idx=Math.min(88, Math.max(0, idx+IMA_IDX[nib&7]));
            out[c][base+n]=pred/32768;
          }
        }
      }
    }
    return out;
  }
  const MS_ADAPT=[230,230,230,230,307,409,512,614,768,614,512,409,307,230,230,230];
  function msAdpcm(u, start, len, nch, align, fmt, fmtLen){
    const per = fmtLen>=22 ? le16(u, fmt+18) : 0, ncoef = fmtLen>=24 ? le16(u, fmt+20) : 0;
    if(!per || !ncoef || fmtLen<22+ncoef*4 || align<7*nch) fail("ms adpcm");
    const c1=[], c2=[]; for(let i=0;i<ncoef;i++){ c1.push((le16(u,fmt+22+4*i)<<16)>>16); c2.push((le16(u,fmt+24+4*i)<<16)>>16); }
    const blocks=Math.floor(len/align), out=newOut(nch, blocks*per);
    for(let k=0;k<blocks;k++){
      const b=start+k*align, base=k*per, st=[];
      for(let c=0;c<nch;c++){
        const pi=Math.min(ncoef-1, u[b+c]), s16=o=>(le16(u,o)<<16)>>16;
        st.push({ a:c1[pi], b:c2[pi], d:s16(b+nch+2*c), s1:s16(b+3*nch+2*c), s2:s16(b+5*nch+2*c) });
        out[c][base]=st[c].s2/32768; if(per>1) out[c][base+1]=st[c].s1/32768;
      }
      let p=b+7*nch, n=2, c=0;
      while(n<per && p<b+align){
        for(let half=0; half<2; half++){
          const nib=half ? u[p]&15 : u[p]>>4, s=st[c], sn=nib&8 ? nib-16 : nib;
          const v=clamp16(((s.s1*s.a + s.s2*s.b)>>8) + sn*s.d);
          s.s2=s.s1; s.s1=v; s.d=Math.max(16, (MS_ADAPT[nib]*s.d)>>8);
          if(n<per) out[c][base+n]=v/32768;
          if(++c===nch){ c=0; n++; }
        }
        p++;
      }
    }
    return out;
  }

  /* ---------- containers ---------- */
  function riff(u){
    if(u.length<12) return null;
    const id=tag(u,0); if((id!=="RIFF" && id!=="RF64" && id!=="BW64") || tag(u,8)!=="WAVE") return null;
    const r={ big64:id!=="RIFF" }; let o=12, ds64=0;
    while(o+8<=u.length){
      const ck=tag(u,o); let size=le32(u,o+4);
      if(ck==="ds64" && size>=24){ ds64 = le32(u,o+16) + le32(u,o+20)*4294967296; }
      if(ck==="data"){ if(r.big64 && size===0xFFFFFFFF) size=ds64; r.data=o+8; r.len=Math.min(size || u.length, u.length-o-8); if(r.fmt) break; }
      if(ck==="fmt " && size>=16){ r.fmt=o+8; r.fmtLen=size; r.tag=le16(u,o+8); r.nch=le16(u,o+10); r.rate=le32(u,o+12); r.align=le16(u,o+20); r.bits=le16(u,o+22);
        if(r.tag===0xFFFE && size>=40) r.tag=le16(u,o+32); }
      if(r.fmt && r.data) break;
      o += 8 + size + (size&1);
    }
    return r.fmt && r.data!==undefined ? r : null;
  }
  function ext80(u, o){   // IEEE 754 80-bit extended (AIFF sample rate)
    const e=((u[o]&127)<<8)|u[o+1], m=be32(u,o+2)*4294967296+be32(u,o+6);
    return (u[o]&128 ? -1 : 1) * m * Math.pow(2, e-16383-63);
  }
  function aiff(u){
    if(u.length<12 || tag(u,0)!=="FORM" || (tag(u,8)!=="AIFF" && tag(u,8)!=="AIFC")) return null;
    const r={ aifc:tag(u,8)==="AIFC", codec:"NONE" }; let o=12;
    while(o+8<=u.length){
      const ck=tag(u,o), size=be32(u,o+4);
      if(ck==="COMM" && size>=18){ r.nch=be16(u,o+8); r.frames=be32(u,o+10); r.bits=be16(u,o+14); r.rate=ext80(u,o+16); if(r.aifc && size>=22) r.codec=tag(u,o+26); }
      if(ck==="SSND" && size>=8){ r.data=o+16+be32(u,o+8); r.len=Math.max(0, Math.min(size-8, u.length-r.data)); }
      o += 8 + size + (size&1);
    }
    return r.nch && r.data!==undefined ? r : null;
  }

  function sniff(u){
    const w=riff(u);
    if(w){
      if(w.tag===0x55) return { native:[w.data, w.len] };   // MP3 inside a WAV: the browser decodes the MP3 itself
      if(w.tag===0x50 || w.tag===2 || w.tag===0x11 || (w.tag===3 && w.bits===64) || w.big64) return { js:"wav" };
      return null;
    }
    if(aiff(u)) return { js:"aiff" };
    if(u.length<4 || ["fLaC","OggS","\x1aE\xdf\xa3"].includes(tag(u,0)) || (u.length>8 && tag(u,4)==="ftyp")) return null;   // FLAC, Ogg, WebM, MP4
    const f=firstFrame(u, skipId3(u, 0), u.length, 4096);
    if(f && f.h.layer===2) return { js:"mpeg" };
    return null;
  }
  function decode(u){
    const r=decodeAny(u);
    if(r.native) return r;
    if(!(r.sampleRate>=3000 && r.sampleRate<=768000) || !r.channels.length || !r.channels[0].length) fail("not playable");
    return r;
  }
  function decodeAny(u){
    const w=riff(u);
    if(w){
      if(w.tag===0x50){
        const f=firstFrame(u, w.data, w.data+w.len, 65536);
        if(f && f.h.layer!==2) return { native:[w.data, w.len] };
        return decodeMpeg(u, w.data, w.data+w.len);
      }
      const rate=w.rate; let ch;
      if(w.tag===1) ch=pcm(u, w.data, w.len, w.nch, w.bits<=8 ? "uint" : "int", Math.ceil(w.bits/8), false);
      else if(w.tag===3) ch=pcm(u, w.data, w.len, w.nch, "float", w.bits===64 ? 8 : 4, false);
      else if(w.tag===6) ch=pcm(u, w.data, w.len, w.nch, "alaw", 1, false);
      else if(w.tag===7) ch=pcm(u, w.data, w.len, w.nch, "ulaw", 1, false);
      else if(w.tag===0x11) ch=imaAdpcm(u, w.data, w.len, w.nch, w.align);
      else if(w.tag===2) ch=msAdpcm(u, w.data, w.len, w.nch, w.align, w.fmt, w.fmtLen);
      else fail("WAV format "+w.tag);
      return { sampleRate:rate, channels:ch };
    }
    const a=aiff(u);
    if(a){
      const c=a.codec.toLowerCase(), by=Math.ceil(a.bits/8);
      const len=Math.min(a.len, a.frames*a.nch*(c==="alaw"||c==="ulaw" ? 1 : c==="fl32" ? 4 : c==="fl64" ? 8 : by));
      let ch;
      if(c==="none" || c==="twos") ch=pcm(u, a.data, len, a.nch, "int", by, true);
      else if(c==="sowt") ch=pcm(u, a.data, len, a.nch, "int", by, false);
      else if(c==="in24") ch=pcm(u, a.data, len, a.nch, "int", 3, true);
      else if(c==="in32") ch=pcm(u, a.data, len, a.nch, "int", 4, true);
      else if(c==="fl32") ch=pcm(u, a.data, len, a.nch, "float", 4, true);
      else if(c==="fl64") ch=pcm(u, a.data, len, a.nch, "float", 8, true);
      else if(c==="alaw") ch=pcm(u, a.data, len, a.nch, "alaw", 1, true);
      else if(c==="ulaw") ch=pcm(u, a.data, len, a.nch, "ulaw", 1, true);
      else if(c==="raw ") ch=pcm(u, a.data, len, a.nch, "uint", 1, true);
      else fail("AIFF compression "+a.codec);
      return { sampleRate:a.rate, channels:ch };
    }
    return decodeMpeg(u, skipId3(u, 0), u.length);
  }
  return { sniff, decode };
}
/* Decodes a stored file into an AudioBuffer of ctx (an AudioContext or OfflineAudioContext). What the browser cannot
   decode (MP2, broadcast WAV, AIFF in Chrome/Firefox…) goes to AudioCodecs in a worker, so the board never freezes. */
const Codecs = (() => {
  let lib=null, worker=null, seq=0; const jobs=new Map();
  function sniff(u){ try{ return (lib || (lib=AudioCodecs())).sniff(u); }catch(e){ return null; } }
  function getWorker(){
    if(worker) return worker;
    const src = "var C=("+AudioCodecs+")();self.onmessage=function(e){var id=e.data.id,r;"
      + "try{r=C.decode(new Uint8Array(e.data.buf));}catch(x){self.postMessage({id:id,error:String(x&&x.message||x)});return;}"
      + "if(r.native){var u=new Uint8Array(e.data.buf),b=u.slice(r.native[0],r.native[0]+r.native[1]).buffer;self.postMessage({id:id,native:b},[b]);return;}"
      + "self.postMessage({id:id,sampleRate:r.sampleRate,channels:r.channels},r.channels.map(function(c){return c.buffer;}));};";
    worker = new Worker(URL.createObjectURL(new Blob([src], { type:"text/javascript" })));
    worker.onmessage = e => { const j=jobs.get(e.data.id); if(!j) return; jobs.delete(e.data.id); e.data.error ? j.rej(new Error(e.data.error)) : j.res(e.data); };
    worker.onerror = e => { for(const j of jobs.values()) j.rej(new Error(e.message||"error del decodificador")); jobs.clear(); worker=null; };
    return worker;
  }
  const native = (ctx, ab) => new Promise((res,rej)=>{ const r=ctx.decodeAudioData(ab, res, rej); if(r && r.then) r.then(res,rej); });
  function toBuffer(ctx, r){
    let rate=r.sampleRate, chans=r.channels, buf;
    try{ buf=ctx.createBuffer(chans.length, chans[0].length, rate); }
    catch(e){   // a browser that refuses this sample rate: resample (linear) to the context's own
      const k=rate/ctx.sampleRate, n=Math.floor(chans[0].length/k);
      chans=chans.map(c=>{ const o=new Float32Array(n); for(let i=0;i<n;i++){ const x=i*k, j=Math.floor(x), f=x-j; o[i]=c[j]*(1-f)+(c[j+1]??c[j])*f; } return o; });
      rate=ctx.sampleRate; buf=ctx.createBuffer(chans.length, n, rate);
    }
    chans.forEach((c,i)=>buf.getChannelData(i).set(c));
    return buf;
  }
  async function decode(ab, ctx){
    const s=sniff(new Uint8Array(ab));
    if(!s) return native(ctx, ab);
    if(s.native) return native(ctx, ab.slice(s.native[0], s.native[0]+s.native[1]));
    const r = await new Promise((res,rej)=>{ const id=++seq; jobs.set(id,{res,rej}); getWorker().postMessage({ id, buf:ab }, [ab]); });
    return r.native ? native(ctx, r.native) : toBuffer(ctx, r);
  }
  return { decode, sniff };
})();

