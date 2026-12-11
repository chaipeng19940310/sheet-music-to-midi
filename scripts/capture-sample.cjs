const { chromium } = require('playwright');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve('dist');
const mime = {'.js':'text/javascript','.css':'text/css','.png':'image/png','.html':'text/html','.mp4':'video/mp4','.vtt':'text/vtt'};
const server = http.createServer((req,res)=>{
  const url = new URL(req.url,'http://localhost');
  const pathname = decodeURIComponent(url.pathname);
  const f = path.join(root,pathname.endsWith('/') ? pathname+'index.html' : pathname);
  if (!f.startsWith(root+path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) {res.writeHead(404).end(); return;}
  res.setHeader('Content-Type', mime[path.extname(f)] || 'application/octet-stream');
  fs.createReadStream(f).pipe(res);
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser = await chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required']});
 try {
 const page = await browser.newPage({viewport:{width:1000,height:1000}});
 await page.addInitScript(()=>{
  // Tap the converter's Web Audio output, without changing its synth or routing.
  const connect = AudioNode.prototype.connect;
  const streams = new WeakMap();
  AudioNode.prototype.connect = function(dest,...args){
   if(dest === this.context.destination && this.context instanceof AudioContext){
    let tap = streams.get(this.context);
    if(!tap){
     tap = this.context.createMediaStreamDestination();
     streams.set(this.context,tap);
     const recorder = new MediaRecorder(tap.stream);
     window.captureRecorder = recorder;
     const chunks=[];
     window.captureAudio = new Promise(resolve=>{
      recorder.ondataavailable = e=> chunks.push(e.data);
      recorder.onstop = async()=>resolve(Array.from(new Uint8Array(await new Blob(chunks).arrayBuffer())));
     });
     recorder.start();
    }
    connect.call(this,tap);
   }
   return connect.call(this,dest,...args);
  };
 });
 page.on('pageerror',e=>console.log('BOOT',e.message)); page.on('requestfailed',r=>console.log('FAIL',r.url(),r.failure()));
 await page.goto(`http://127.0.0.1:${server.address().port}/`);
 page.on('pageerror',e=>console.log('PAGE',e.message)); page.on('response',r=>{if(r.status()>=400) console.log(r.status(),r.url())}); await page.waitForTimeout(3000);
 const sample = page.getByTestId('tool-sample').first();
 await sample.click();
 const result = page.getByTestId('tool-result');
 await result.waitFor({timeout:7000}).catch(async e=>{console.log(await page.locator('.tool-card').innerText());throw e;});
 const box = await result.boundingBox();
 console.log('result bounds',box);
 const frame = name=>result.screenshot({path:`.cache/capture/${name}.png`,animations:'disabled'});
 const measures=[];
 for(let i=0;i<2;i++){
  await page.locator('.measure-nav span').filter({hasText:`Measure ${i+1} /`}).waitFor();
  const notes=await result.locator('[data-note]').evaluateAll(rows=>rows.map(r=>({pitch:r.dataset.pitch,beats:Number(r.dataset.beats)})));
  measures.push({number:i+1,notes});
  await frame(`measure-${i+1}`);
  if(i===0) await result.getByRole('button',{name:'Next measure'}).click();
 }
 const play = result.locator('.play-strip').getByTestId('tool-play');
 await play.click();
 await page.waitForFunction(()=>window.captureRecorder?.state === 'recording');
 const frames=[];
 const start=Date.now();
 for(let i=0;i<16;i++){
  await frame(`play-${String(i).padStart(2,'0')}`);
  frames.push(Date.now()-start);
  await page.waitForTimeout(Math.max(0,(i+1)*250-(Date.now()-start)));
 }
 const audio=await page.evaluate(()=>{window.captureRecorder.stop();return window.captureAudio;});
 fs.writeFileSync('.cache/capture/listen.webm',Buffer.from(audio));
 const dlPromise=page.waitForEvent('download');
 await result.getByTestId('tool-download').click();
 const dl=await dlPromise;
 await dl.saveAs('.cache/capture/result.mid');
 assert.equal(fs.readFileSync('.cache/capture/result.mid').subarray(0,4).toString(),'MThd');
 const data = {source:'/sample-score.png',page:1,measures,frames};
 fs.writeFileSync('.cache/capture/result.json',JSON.stringify(data,null,2)+'\n');
 console.log(JSON.stringify(data));
 } finally {await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});