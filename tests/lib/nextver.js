// Pretends a new release has been published: sw.js and app-VERSION.html (and index.html) of a made-up next version.
// Tests serve these instead of the built files while «on» is true.
const fs=require('fs');
module.exports=function(ROOT){
  const idx=fs.readFileSync(ROOT+'/index.html','utf8'), V=/APP_VERSION = "([^"]+)"/.exec(idx)[1];
  const N=V.replace(/(\d+)$/, d=>String(+d+50));
  const sw=fs.readFileSync(ROOT+'/sw.js','utf8').replace('const VERSION = "'+V+'"', 'const VERSION = "'+N+'"');
  const page=idx.replace('APP_VERSION = "'+V+'"', 'APP_VERSION = "'+N+'"');
  const x={ V, N, on:false, badPage:false,
    // the answer for path p while the new release is «on», or null to serve the built file
    body(p){ if(!x.on) return null;
      if(p==='/sw.js') return sw;
      if(p==='/app-'+N+'.html') return x.badPage ? idx : page;   // badPage: the CDN hands out the old page, so the install fails
      if(p==='/index.html') return page;
      return null; } };
  return x;
};
