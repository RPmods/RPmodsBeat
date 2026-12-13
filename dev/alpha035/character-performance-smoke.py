"""Exercise full motion on both devices, shared GPU parts and Canvas recovery."""
from http.server import ThreadingHTTPServer
from threading import Thread
from pathlib import Path
import os, runpy
from playwright.sync_api import sync_playwright, expect

root=Path(__file__).resolve().parents[2]
handler=runpy.run_path(str(root/'dev/alpha035/serve-alpha.py'))['Handler']
class Quiet(handler):
    def log_message(self,*_): pass
base='http://127.0.0.1:8102/'
with ThreadingHTTPServer(('127.0.0.1',8102),Quiet) as server:
    thread=Thread(target=server.serve_forever,daemon=True);thread.start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required','--enable-unsafe-swiftshader'])
            for device,w,h in [('pc',1600,950),('mobile',393,873)]:
                page=browser.new_page(viewport={'width':w,'height':h},is_mobile=device=='mobile',has_touch=device=='mobile',reduced_motion='reduce')
                errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
                page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
                page.goto(base)
                page.locator('#alphaNoticeContinue').click(timeout=65000)
                page.locator('[data-device-choice='+device+']').click();page.locator('#bootStart').click()
                if page.evaluate('RPBTutorial.needsOffer()'):
                    expect(page.locator('#rpbTutorialOffer')).to_be_visible(timeout=60000)
                    page.locator('#tutOfferNo').click()
                expect(page.locator('#boot')).to_be_hidden(timeout=65000)
                expect(page.locator('#songLoad')).to_be_hidden(timeout=12000)
                page.emulate_media(reduced_motion='no-preference')
                # Exercise the real lobby trigger and the match emitters under
                # each device's effects preference.
                page.evaluate("""() => {
                    const menu=document.getElementById('rpbMenuFx');
                    menu.checked=true;menu.dispatchEvent(new Event('change'));
                }""")
                page.locator('#lobbyGreeting').click()
                expect(page.locator('.lobby-beat-sparks i')).to_have_count(14 if device=='pc' else 8)
                expect(page.locator('.lobby-beat-sparks')).to_have_count(0,timeout=2500)
                page.emulate_media(reduced_motion='reduce')
                page.locator('#lobbyGreeting').click()
                expect(page.locator('.lobby-beat-sparks')).to_have_count(0)
                page.wait_for_function("!document.getElementById('lobbyGreeting').dataset.playing")
                page.emulate_media(reduced_motion='no-preference')
                # Main idle must keep running even with decorative menu effects disabled.
                page.evaluate("document.documentElement.dataset.rpbMenuFx='off'")
                page.wait_for_function("document.querySelector('#lobbyDancer .motion-canvas')?.dataset.motionRenderer",timeout=20000)
                assert page.locator('#lobbyDancer').get_attribute('data-motion-action')=='idle-lobby'
                first=page.locator('#lobbyDancer canvas').screenshot()
                page.wait_for_timeout(650)
                assert first!=page.locator('#lobbyDancer canvas').screenshot(),'idle stopped'
                page.screenshot(path=str(Path(os.environ.get('TEMP','/tmp'))/f'rpb-performance-lobby-{device}.png'))
                if device=='pc':
                    lobby=page.locator('#lobbyDancer .motion-canvas')
                    expect(lobby).to_have_attribute('data-pose-pixels','1536',timeout=15000)
                    page.locator('#lobbyGreeting').click()
                    expect(lobby).to_have_attribute('data-pose-image','greeting',timeout=2500)
                    expect(lobby).to_have_attribute('data-pose-pixels','1536')
                page.evaluate("""() => {
                    const stage=document.createElement('div');stage.id='motionAudit';
                    stage.style.cssText='position:fixed;inset:0;z-index:99999;background:#1d2037;display:grid;grid-template-columns:repeat(4,1fr);align-items:center';
                    window.auditActors=['ruby','neko','guizz','zomby'].map(c=>{
                        const el=document.createElement('div');el.style.cssText='position:relative;aspect-ratio:1;width:100%;max-height:90vh';
                        const label=document.createElement('b');label.textContent=c;label.style.cssText='position:absolute;bottom:0;color:white';
                        el.append(label);stage.append(el);return {el,c,look:{}};
                    });document.body.append(stage);
                    window.auditFrame=(action,time,start=0)=>auditActors.forEach(a=>a.motion=CherryMotion.update(a.el,a.c,a.look,action,time,action+start,1,{start,quiet:true,final:true}));
                    window.auditShape=()=>auditActors.map(({el,c})=>{
                        const cv=el.querySelector('canvas'),w=cv.width;
                        const rgba=cv.getContext('2d').getImageData(0,0,w,w).data;
                        let top=w,floor=-1;
                        const rows=[];
                        for(let y=0;y<w;y++){
                            let min=w,max=-1;
                            for(let x=0;x<w;x++)if(rgba[(y*w+x)*4+3]>160){min=Math.min(min,x);max=x;}
                            if(max<0)continue;
                            top=Math.min(top,y);floor=y+1;rows[y]=max-min+1;
                        }
                        const height=floor-top;
                        const head=rows.slice(Math.round(top+height*.20),Math.round(top+height*.32)).filter(Boolean).sort((a,b)=>a-b);
                        return {c,w,height,head:head[Math.floor(head.length/2)],pixels:Number(cv.dataset.posePixels)};
                    });
                    auditFrame('idle-lobby',1);
                }""")
                page.wait_for_function("auditActors.every(({el})=>el.classList.contains('motion-ready'))",timeout=20000)
                for clip,time,pose in [('greet',.6,'greeting'),('strike-up',.17,'hit'),('victory',.58,'celebration'),('defeat',.35,'miss')]:
                    page.wait_for_function("""([clip,time,pose])=>{
                        auditFrame(clip,time);
                        return auditActors.every(({el})=>el.querySelector('.motion-canvas')?.dataset.poseImage===pose);
                    }""",arg=[clip,time,pose],timeout=12000)
                    page.screenshot(path=str(Path(os.environ.get('TEMP','/tmp'))/f'rpb-authored-{pose}-{device}.png'))
                page.evaluate("auditActors.forEach(a=>a.look={hair:'ocean',cloth:'violet',eyes:'aqua'});auditFrame('idle-lobby',1)")
                page.wait_for_function("auditActors.every(({el})=>JSON.parse(el.querySelector('canvas')?.dataset.motionLook||'{}').cloth==='violet')")
                page.evaluate("auditFrame('idle-lobby',1.5)")
                page.wait_for_timeout(200)
                page.screenshot(path=str(Path(os.environ.get('TEMP','/tmp'))/f'rpb-performance-cast-{device}.png'))
                frames=[]
                for clip,time in [('strike-left',.13),('strike-right',.13),('strike-up',.15),('strike-down',.14),('victory',.58),('defeat',.35),('victory-idle',.6),('defeat-idle',.8)]:
                    page.evaluate('([clip,time])=>auditFrame(clip,time)',[clip,time]);page.wait_for_timeout(100)
                    # Allow the transition to finish, then sample the exact hold pose again.
                    page.evaluate('([clip,time])=>auditFrame(clip,time+.1)',[clip,time]);page.wait_for_timeout(100)
                    frames.append(page.locator('#motionAudit canvas').first.screenshot())
                assert len(set(frames))>=6,'direction and result poses must be distinct'
                assert page.locator('#motionAudit canvas').first.get_attribute('data-motion-renderer')=='stage-poses'
                # Compare real pixels in protected areas throughout each gesture, after factoring out the small translation.
                page.evaluate("""() => {
                    const anchors=[[146,74,188,104],[218,271,43,107],[174,379,126,72]];
                    const sleeves=[[106,290,98,62],[276,290,98,62]];
                    window.auditColors=()=>auditActors.map(({el,c,motion})=>{
                        const cv=el.querySelector('canvas'),scale=cv.width/480,ctx=cv.getContext('2d');
                        const dx=Math.round(Math.max(-10,Math.min(10,motion.x*.38))*scale);
                        const dy=Math.round(Math.max(-11,Math.min(8,motion.y*.38))*scale);
                        const irises=CBRigData[c].eyes.map(([x,y,w,h])=>[x-w*.4,y-h*.45,w*.8,h*.5]);
                        return [...anchors,...irises,...sleeves].map(([x,y,w,h])=>ctx.getImageData(Math.round(x*scale)+dx,Math.round(y*scale)+dy,
                          Math.round(w*scale),Math.round(h*scale)).data);
                    });
                    window.auditDifference=(before)=>{
                        const after=auditColors();
                        return after.map((actor,i)=>actor.map((region,j)=>{
                            const base=before[i][j];
                            let count=0,delta=0;
                            for(let k=0;k<region.length;k++)if(Math.abs(region[k]-base[k])>2){
                                count++;delta+=Math.abs(region[k]-base[k]);
                            }
                            return {fraction:count/region.length,mean:delta/region.length};
                        }));
                    };
                }""")
                for outfit in ('original','winter','layered'):
                    page.evaluate("""outfit=>{
                        const fixtures={
                            ruby:{cloth:'legend-rose',hair:'plum',eyes:'aqua',accessory:'moon'},
                            neko:{cloth:'legend-rose',hair:'silver',eyes:'amber',accessory:'moon'},
                            guizz:{cloth:'legend-rose',hair:'plum',eyes:'aqua',accessory:'fx-legend-rose'},
                            zomby:{cloth:'zomby-starmap',hair:'emerald',eyes:'emerald',accessory:'moon'}
                        };
                        auditActors.forEach(a=>a.look=outfit==='original'?{}:outfit==='winter'?{cloth:'winter-'+a.c}:fixtures[a.c]);
                        auditFrame('idle-lobby',4);
                    }""",outfit)
                    pixels=1536 if device=='pc' else 768
                    page.wait_for_function("""([pixels,outfit])=>auditActors.every(({el,look})=>{
                        const cv=el.querySelector('.motion-canvas');
                        return Number(cv?.dataset.posePixels)===pixels&&cv.dataset.poseImage==='idle'&&cv.dataset.motionLook===JSON.stringify(look);
                    })""",arg=[pixels,outfit],timeout=15000)
                    page.evaluate("""() => {
                        auditFrame('idle-lobby',4.18);
                        window.idleColors=auditColors();
                    }""")
                    idle=page.evaluate('auditShape()')
                    if outfit!='layered':
                        page.wait_for_function("""()=>{
                            auditFrame('idle-lobby',5);
                            return auditActors.every(({el})=>el.querySelector('canvas').hasAttribute('data-cel'));
                        }""",timeout=15000)
                    for action,active_pose,peak in [('greet','greeting',.57),('strike-up','hit',.19),('victory','celebration',.58),('defeat','miss',.35)]:
                        page.evaluate("auditFrame('idle-lobby',10,10)")
                        for age in (.04,.12,peak,peak+.15,1.05,1.5,1.97):
                            page.evaluate('([action,age])=>auditFrame(action,10+age,10)',[action,age])
                            if age==peak:
                                assert page.locator(f'#motionAudit [data-pose-image={active_pose}]').count()==4
                            colors=page.evaluate("auditDifference(idleColors)")
                            for before,after,regions in zip(idle,page.evaluate('auditShape()'),colors):
                                assert before['w']==after['w'] and after['pixels']==pixels,(outfit,before,after)
                                assert abs(before['height']-after['height'])<=2,(outfit,action,age,before,after)
                                assert abs(before['head']-after['head'])<=2,(outfit,action,age,before,after)
                                assert all(r['mean']<.4 and r['fraction']<.037 for r in regions[:-2]),(outfit,action,age,before,regions)
                                if outfit=='layered':
                                    assert all(r['mean']<.05 and r['fraction']<.003 for r in regions[-2:]),(outfit,action,age,'equipped sleeve changed',regions[-2:])
                            if outfit!='layered' and age==peak and action in ('greet','strike-up','victory'):
                                assert page.locator('#motionAudit [data-cel=illustrated]').count()==4
                        if action=='greet':
                            page.evaluate("auditFrame('greet',14,14);auditFrame('greet',14.65,14)")
                            page.screenshot(path=str(Path(os.environ.get('TEMP','/tmp'))/f'rpb-continuity-greet-{outfit}-{device}.png'))
                        page.evaluate("auditFrame('idle-lobby',16,16);auditFrame('idle-lobby',16.22,16)")
                        assert all(r['mean']<.4 and r['fraction']<.037 for c in page.evaluate("auditDifference(idleColors)") for r in c)
                    # Replaying a greeting continues from the current illustration position.
                    page.evaluate("auditFrame('greet',30,30);auditFrame('greet',30.57,30)")
                    before=page.locator('#motionAudit canvas').first.screenshot()
                    page.evaluate("auditFrame('greet',30.57,30.57)")
                    assert page.locator('#motionAudit canvas').first.screenshot()==before
                # The same illustrated jacket must decode and fit every artist.
                page.evaluate("auditActors.forEach(a=>a.look={cloth:'stage-regalia',hair:'ocean',eyes:'aqua'});auditFrame('idle-lobby',3)")
                page.wait_for_timeout(900);page.evaluate("auditFrame('idle-lobby',3.2)");page.wait_for_timeout(100)
                page.screenshot(path=str(Path(os.environ.get('TEMP','/tmp'))/f'rpb-performance-regalia-{device}.png'))
                assert page.evaluate("auditActors.every(({el,c})=>el.querySelector('canvas').dataset.motionRenderer==='stage-poses')")
                if device=='pc':
                    # Switching renderers replaces each instance asynchronously.
                    # Warm WebGL, wait for the new canvases and submit one synchronized batch.
                    assert page.evaluate("""async () => {
                        CherryMotion.setLegacyDiagnostics(true);
                        RPBRenderPreferences.apply({pcPixiCharacters:true},'pc');
                        return await CherryMotion.warmRenderer();
                    }"""),page.evaluate("CherryMotion.pixiStatus()")
                    page.evaluate("""() => {
                        auditActors.forEach(a=>a.previousCanvas=a.el.querySelector('.motion-canvas'));
                        auditFrame('idle-lobby',3.4);
                    }""")
                    page.wait_for_function("""() => auditActors.every(a=>{
                        const cv=a.el.querySelector('.motion-canvas');
                        return cv && cv!==a.previousCanvas && cv.dataset.character===a.c && a.el.classList.contains('motion-ready');
                    })""",timeout=20000)
                    page.evaluate("auditFrame('idle-lobby',3.7)")
                    try:
                        page.wait_for_function("CherryMotion.pixiStatus().state==='ready'&&CherryMotion.pixiStatus().peakBatch>=4",timeout=20000)
                    except Exception:
                        print('BATCH DIAGNOSTIC',page.evaluate("({status:CherryMotion.pixiStatus(),actors:auditActors.map(a=>({c:a.c,renderer:a.el.querySelector('canvas')?.dataset.motionRenderer}))})"),flush=True)
                        raise
                    assert page.evaluate("auditActors.every(({el})=>el.querySelector('.motion-canvas').dataset.motionRenderer==='pixi')")
                    page.evaluate("CherryMotion.pixiCanvas().dispatchEvent(new Event('webglcontextlost',{cancelable:true}));auditFrame('idle-lobby',4.0)")
                    page.wait_for_function("auditActors.every(({el})=>el.querySelector('canvas').dataset.motionRenderer==='rigid-fallback')")
                    page.screenshot(path=str(Path(os.environ.get('TEMP','/tmp'))/'rpb-performance-fallback.png'))
                assert not errors,errors
                print('PASS',device,'lobby idle, illustrated gestures, intact customized outfits, lobby effects and renderer recovery',flush=True)
                page.close()
            browser.close()
    finally:
        server.shutdown();thread.join()
