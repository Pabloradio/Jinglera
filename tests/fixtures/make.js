// Generates the small test audio files (mono, 44.1 kHz, 16-bit WAV). Run once: node tests/fixtures/make.js
const fs=require('fs'), path=require('path');
function wav(file, seconds, fill){
  const rate=44100, n=Math.round(seconds*rate), b=Buffer.alloc(44+n*2);
  b.write('RIFF',0); b.writeUInt32LE(36+n*2,4); b.write('WAVE',8); b.write('fmt ',12); b.writeUInt32LE(16,16); b.writeUInt16LE(1,20); b.writeUInt16LE(1,22);
  b.writeUInt32LE(rate,24); b.writeUInt32LE(rate*2,28); b.writeUInt16LE(2,32); b.writeUInt16LE(16,34); b.write('data',36); b.writeUInt32LE(n*2,40);
  for(let i=0;i<n;i++){ const v=Math.max(-1, Math.min(1, fill(i/rate))); b.writeInt16LE(Math.round(v*32000), 44+i*2); }
  fs.writeFileSync(path.join(__dirname, file), b);
}
// a beat every half second over a low tone
wav('Base.wav', 4, t=>0.35*Math.sin(2*Math.PI*110*t) + (t%0.5<0.08 ? 0.5*Math.sin(2*Math.PI*60*t)*(1-(t%0.5)/0.08) : 0));
// a short bright tone
wav('E.wav', 2, t=>0.5*Math.sin(2*Math.PI*660*t)*Math.min(1, t*20, (2-t)*20));
// the same kind of sound, much quieter (for normalising)
wav('Flojo.wav', 3, t=>0.03*Math.sin(2*Math.PI*440*t));
