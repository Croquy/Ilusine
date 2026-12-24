const { chromium } = require('playwright'); const fs=require('fs');
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:1000,height:600}});
p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto('file:///home/claude/ilusine/pc/dist/ilusine-pc.html?zoom=22&look=4,1');
const buf=[...fs.readFileSync('/tmp/claude-0/test.glb')];
await p.evaluate(a=>window.__placeGLB(new Uint8Array(a).buffer,'test.glb'),buf);
await p.waitForTimeout(1500); console.log(await p.textContent('#hud')); await b.close();})();
