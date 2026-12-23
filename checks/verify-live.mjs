import {chromium,webkit} from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
const {SHIPSITE_URL:url,SHIPSITE_BROWSER:engine,SHIPSITE_FIXTURES:file}=process.env;
const browser=await ({chromium,webkit})[engine].launch();
const report={controls:[],downloads:[],overflow:[],failedRequests:[],consoleErrors:[],realInput:[]};
const check=(name,ok,detail)=>report.controls.push({name,ok,detail:String(detail)});
try {
for(const mobile of engine==='chromium'?[false,true]:[false]){
 const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile});
 page.setDefaultTimeout(12000);
 if(mobile)await page.addInitScript(()=>{delete Navigator.prototype.gpu});
 page.on('console',m=>{if(m.type()==='error'&&!/report.only/i.test(m.text()))report.consoleErrors.push(m.text())});
 page.on('pageerror',e=>report.consoleErrors.push(e.message));
 const fail=r=>{if(new URL(r.url()).origin===new URL(url).origin)report.failedRequests.push(r.url())};
 page.on('requestfailed',fail);page.on('response',r=>{if(r.status()>=400)fail(r)});
 const open=async route=>{await page.goto(new URL(route,url).href);await page.waitForTimeout(550);await width()};
 async function width(){if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))report.overflow.push(page.url())}
 const t=id=>page.getByTestId('tool-'+id);
 const pitches=()=>t('note-pitch').evaluateAll(es=>es.map(e=>e.value).join(' '));
 async function download(){const [d]=await Promise.all([page.waitForEvent('download'),t('download').click()]);const data=fs.readFileSync(await d.path());const type=data.toString('ascii',0,4);report.downloads.push({name:d.suggestedFilename(),type,bytes:data.length,ok:type==='MThd'&&data.includes('MTrk')&&data.length>40})}
 await open('/');
 if(!mobile&&engine==='chromium'){
 const manifest=JSON.parse(fs.readFileSync(file));const fixture=manifest.fixtures['score-png'];const start=Date.now();
 await t('input-page').setInputFiles(path.join(process.cwd(),manifest.dir,fixture.file));await t('primary').click();
 await t('note-pitch').first().waitFor({timeout:480000});const detail=await pitches();report.realInput.push({tool:'score',fixtures:['score-png'],seconds:(Date.now()-start)/1000,finished:true,ok:detail==='E4 F4 G4 A4',detail});await download();await open('/');
 }
 await t('sample').first().click();await t('note-pitch').first().waitFor();await width();const notes=await pitches();check('sample',notes==='B5 A5 G5 F5',notes);
 if(!mobile){await page.evaluate(()=>scrollTo(0,0));await page.waitForTimeout(600);const bounds=await page.locator('.drop-zone,[data-testid=tool-primary],.note-editor,[data-testid=tool-download],.player,[data-testid=tool-input-tempo]').evaluateAll(es=>es.map(e=>Math.round(e.getBoundingClientRect().bottom)));check('fit',bounds.every(v=>v>0&&v<=900),bounds)}
 await download();
 for(const play of await t('play').all()){
 const slider=play.locator('..').locator('input[type=range]');await play.click();await page.waitForTimeout(440);await page.waitForFunction(el=>Number(el.value)>0,await slider.elementHandle(),{timeout:3000});const pos=Number(await slider.inputValue());check('play',pos>0&&await play.getAttribute('aria-label')==='Pause',pos);await slider.press('End');await slider.press('Home');await slider.press('ArrowRight');await slider.click();await page.waitForTimeout(150);const seek=Number(await slider.inputValue());check('seek',seek>35&&seek<80,seek);await play.click();check('pause',await play.getAttribute('aria-pressed')==='false'&&await play.getAttribute('aria-label')!=='Pause',await play.innerText());
 }
 await t('input-tempo').fill('112');await t('input-tempo').blur();await t('note-pitch').first().fill('C5');await t('note-pitch').first().press('Enter');check('edit',(await pitches()).startsWith('C5')&&await t('input-tempo').inputValue()==='112',await pitches());await download();
 await page.getByRole('button',{name:/add note/i}).click();check('add',await t('note-pitch').count()===5,await pitches());
 await page.locator('.page-options summary').click();await t('input-pages').fill('1');for(const key of ['clef','meter','sensitivity']){const input=t('input-'+key);await input.selectOption({index:1});check(key,await input.evaluate(e=>e.selectedIndex===1),await input.inputValue())}
 await page.waitForTimeout(1200);await open('/contact/');const form=page.locator('[data-shipsite-contact]');await form.locator('[name=email]').fill('check@example.com');await form.locator('[name=message]').fill('Automated preview check of score conversion support. No reply needed.');await form.locator('button[type=submit]').click();await page.waitForTimeout(3000);const status=await form.locator('[role=status]').innerText();check('contact',/stored|sent|received|thank/i.test(status),status);
 await page.close();
}
}catch(error){check('workflow',false,error.stack);console.error(error)}finally{await browser.close()}
console.log('VERIFY_LIVE '+JSON.stringify(report));if([...report.controls,...report.downloads,...report.realInput].some(x=>!x.ok)||report.failedRequests.length||report.consoleErrors.length||report.overflow.length)process.exitCode=1;
