import {chromium,webkit} from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const chrome=process.env.SHIPSITE_BROWSER==='chromium', base=process.env.SHIPSITE_URL;
const b=await (chrome?chromium:webkit).launch();
const r={controls:[],downloads:[],overflow:[],consoleErrors:[],failedRequests:[],realInput:[]};
function pass(name,detail){r.controls.push({name,ok:true,detail})}
async function run(mobile){
 const p=await b.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile});
 p.setDefaultTimeout(12000);
 await p.addInitScript(phone=>{if(phone)delete Navigator.prototype.gpu;const start=OscillatorNode.prototype.start;OscillatorNode.prototype.start=function(...args){window.sound=this.context;return start.apply(this,args)}},mobile);
 p.on('console',m=>{if(m.type()==='error'&&!/report.only/i.test(m.text()))r.consoleErrors.push(m.text())});
 p.on('requestfailed',req=>{if(req.url().startsWith(base))r.failedRequests.push([req.url(),req.failure()])});
 p.on('response',res=>{if(res.status()>=400&&res.url().startsWith(base))r.failedRequests.push([res.url(),res.status()])});
 const t=id=>p.getByTestId('tool-'+id), overflow=async()=>{if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth))r.overflow.push(p.url())};
 async function open(route='/'){await p.waitForTimeout(2800);if(p.url()!=="about:blank")await p.waitForLoadState("networkidle");await p.goto(new URL(route,base).href);await p.waitForTimeout(700);await overflow()}
 async function download(name){const event=p.waitForEvent('download');await t('download').click();const bytes=fs.readFileSync(await (await event).path());assert.equal(bytes.toString('ascii',0,4),'MThd');assert(bytes.length>30&&bytes.includes('MTrk'));r.downloads.push({name,ok:true,type:'MThd',bytes:bytes.length});return bytes}
 async function upload(file){await t('input-file').setInputFiles(file);await t('primary').click();await t('result').or(t('error')).waitFor({timeout:480000});assert(await t('result').isVisible(),await t('error').allTextContents()+ '');await p.waitForTimeout(500);await overflow();return t('note-pitch').evaluateAll(xs=>xs.map(x=>x.value).join(' '))}
 await open();
 if(chrome&&!mobile&&process.env.SHIPSITE_FIXTURES){const manifest=JSON.parse(fs.readFileSync(process.env.SHIPSITE_FIXTURES));const id=manifest.assignments.find(x=>x.tool==='score').fixture;const start=Date.now();const notes=await upload(path.join(process.cwd(),manifest.dir,manifest.fixtures[id].file));r.realInput.push({tool:'score',fixtures:[id],ok:notes==='E4 F4 G4 A4',finished:true,seconds:(Date.now()-start)/1000,detail:notes});await download('printed score');assert.equal(notes,'E4 F4 G4 A4');await open()}
 await p.locator('.page-options summary').click();for(const [key,v] of Object.entries({pages:'1',parts:'1',clefs:'treble',beats:'4'})){await t('input-'+key).fill(v);assert.equal(await t('input-'+key).inputValue(),v);pass(key,v)}await p.locator('.page-options summary').click();
 const notes=await upload('public/sample-score.png');assert.equal(notes,'E5 C5 A4 F4');pass(mobile?'phone upload':'upload and recognize',notes);
 if(!mobile)for(const id of ['input-file','primary','result','input-tempo','download'])assert(await t(id).evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight),id);
 const original=await download('sample MIDI');if(mobile)return;
 await p.getByLabel('Next measure').click();assert.match(await p.locator('.measure-nav').first().innerText(),/2 \/ 2/);await p.getByLabel('Previous measure').click();assert.match(await p.locator('.measure-nav').first().innerText(),/1 \/ 2/);pass('measure navigation','2 and back');
 const play=p.getByRole('button',{name:/audition/i}).first();await play.click();await p.waitForTimeout(350);assert(await p.evaluate(()=>window.sound?.state==='running'&&window.sound.currentTime>0));const seek=p.getByRole('slider').first();const before=Number(await seek.inputValue());await seek.press('ArrowRight');assert(Number(await seek.inputValue())>before);await p.getByRole('button',{name:/pause/i}).first().click();await play.waitFor();pass('play seek pause','active oscillator, seek advanced and Play restored');
 await t('input-tempo').fill('120');await t('note-pitch').first().fill('D5');await t('note-pitch').first().blur();assert.equal(await t('note-pitch').first().inputValue(),'D5');assert(!original.equals(await download('edited MIDI')));pass('tempo and pitch','edited MIDI differs');
 const xmlEvent=p.waitForEvent('download');await t('xml').click();const xml=fs.readFileSync(await (await xmlEvent).path(),'utf8');assert(xml.startsWith('<?xml')&&xml.includes('<step>D</step><octave>5</octave>')&&xml.includes('tempo="120"')&&xml.endsWith('</score-partwise>'));r.downloads.push({name:'edited MusicXML',ok:true,type:'MusicXML',bytes:Buffer.byteLength(xml)});
 await open();await p.getByTestId('sample-run').click();await t('result').waitFor();assert.equal(await t('note-pitch').first().inputValue(),'E5');pass('sample','first pitch E5');
 await open('/contact/');const form=p.locator('form[data-shipsite-contact]');await form.locator('[name=email]').fill('qa@example.com');await form.locator('[name=message]').fill('QA test of score recognition support form. No reply needed.');await form.locator('[type=submit]').click();await form.locator('[role=status]').filter({hasText:/Your message was stored/i}).waitFor();pass('contact',await form.locator('[role=status]').innerText());
}
try{await run(false);if(chrome)await run(true);assert(!r.consoleErrors.length&&!r.failedRequests.length&&!r.overflow.length)}catch(e){console.error(e);process.exitCode=1}finally{await b.close();console.log('VERIFY_LIVE '+JSON.stringify(r))}
