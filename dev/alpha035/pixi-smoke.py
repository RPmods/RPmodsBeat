"""Real PixiJS integration test in Chromium software WebGL (not a GPU benchmark)."""
import sys
from playwright.sync_api import sync_playwright, expect
BASE=(sys.argv[1] if len(sys.argv)>1 else "http://127.0.0.1:8000").rstrip("/")
with sync_playwright() as p:
    for device,width,height in [("pc",1366,768),("mobile",393,873)]:
        browser=p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        page=browser.new_page(viewport={"width":width,"height":height},is_mobile=device=="mobile",has_touch=device=="mobile",reduced_motion="reduce")
        errors=[]
        warnings=[]
        failures=[]
        pixi_requests=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.on("console",lambda message:warnings.append(message.text) if message.type=="warning" else None)
        page.on("requestfailed",lambda request:failures.append(request.url) if request.url.startswith(BASE+"/") else None)
        page.on("request",lambda request:pixi_requests.append(request.url) if "/vendor/pixi/" in request.url else None)
        def route(r):
            if r.request.url.startswith(BASE+"/"): r.continue_()
            else: r.abort()
        page.route("**/*",route)
        page.goto(BASE+"/alpha035.html")
        try:
            page.wait_for_function("!!window.CBGame && !!window.RPBPixiNotes",timeout=30000)
        except Exception:
            print("STARTUP DIAGNOSTIC",device,errors,failures,warnings,flush=True)
            raise
        expect(page.locator("#rpbStudioIntro")).to_be_hidden(timeout=18000)
        page.locator("#alphaNoticeContinue").click(timeout=65000)
        assert page.locator('#deviceChooser').is_hidden() and page.locator('html').get_attribute('data-device')==device
        expect(page.locator("#bootStart")).to_be_visible()
        expect(page.locator("#bootLoad")).to_be_hidden()
        page.locator("#bootStart").click()
        if page.evaluate('RPBTutorial.needsOffer()'):
            expect(page.locator('#rpbTutorialOffer')).to_be_visible(timeout=60000)
            page.locator('#tutOfferNo').click()
        expect(page.locator("#boot")).to_have_class(__import__("re").compile("hidden"),timeout=65000)
        page.locator('#levelEventLater').click(timeout=15000)
        expect(page.locator("#songLoad")).to_be_hidden(timeout=12000)
        if device=="mobile":
            page.locator("#rpbMobileMore").click()
            page.locator('#rpbMobileMenu [data-rpb-open="settingsBtn"]').click()
        else: page.locator("#settingsBtn").click()
        page.locator("#videoEnabled").uncheck()
        expect(page.locator("#pcPixiNotes,#pcPixiCharacters,#mobilePixiNotes,#mobilePixiCharacters")).to_have_count(0)
        expect(page.locator("[data-rpb-auto-notes]:visible")).to_contain_text("GPU")
        page.locator("#saveSettings").click()
        assert page.evaluate("RPBRenderPreferences.enabled('notes') && RPBRenderPreferences.enabled('characters')")
        assert page.evaluate("CherryMotion.backend()")== "Canvas 2D sprites"
        assert page.evaluate("CherryMotion.pixiCanvas()===null")
        # This test exercises the retained mesh with a non-Wizz artist.
        # Wizz's own sprite renderer is verified independently by the avatar suites.
        page.evaluate("CherryMotion.setLegacyDiagnostics(true);CBGame.useProfile({...CBGame.profile(),char:'neko'})")
        page.locator("#home .lobby-bottom [data-page=play]").click()
        page.locator("#startNormal").click()
        expect(page.locator("#songLoad")).to_be_visible()
        page.wait_for_function("!document.getElementById('game').classList.contains('hidden')",timeout=65000)
        page.wait_for_function("document.getElementById('music').currentTime > .5",timeout=15000)
        page.wait_for_function("RPBPixiNotes.status()==='pixi-webgl'",timeout=15000)
        assert page.evaluate("PIXI.VERSION")== "8.19.0"
        assert len(pixi_requests)==1, pixi_requests
        page.evaluate("document.getElementById('music').currentTime=CBChart.startFor(CHERRY_LEVELS[0].chart,'normal')+.05")
        page.wait_for_function("document.getElementById('hud').classList.contains('visible')")
        page.wait_for_function("document.querySelector('#notesLayer.rpb-pixi-active canvas') && RPBPixiNotes.snapshot().notes>0",timeout=15000)
        expect(page.locator("#notesLayer canvas")).to_be_visible()
        expect(page.locator("#notesLayer > .note, #notesLayer > .hold-tail")).to_have_count(0)
        # Render a held chart note in a single call so software WebGL speed
        # cannot cause the playback clock to skip the test window.
        held=page.evaluate("""() => {
            const n={...CHERRY_LEVELS[0].chart.charts.normal.find(n=>n.hold>0),id:-1};
            const painted=RPBPixiNotes.draw([n],0,1,n.t+.12,240,180,48,{n},CB31.directions,()=>'');
            const held=RPBPixiNotes.snapshot(), canvas=document.querySelector('#notesLayer canvas');
            const empty=()=>RPBPixiNotes.draw([],0,0,n.t,240,180,48,null,CB31.directions,()=>'');
            empty();
            const resting=canvas.hidden&&RPBPixiNotes.snapshot().notes===0;
            const frames=RPBPixiNotes.snapshot().frames;
            empty();
            const skipped=frames===RPBPixiNotes.snapshot().frames;
            RPBPixiNotes.draw([n],0,1,n.t+.12,240,180,48,{n},CB31.directions,()=>'');
            return {painted,...held,resting,skipped,resumed:!canvas.hidden};
        }""")
        assert held["painted"] and held["notes"]==1 and held["holds"]==1,held
        assert held["resting"] and held["skipped"] and held["resumed"],held
        # Test the displayed character's own canvas, not the shared intermediate
        # WebGL surface (its contents can change between character draws).
        def painted(renderer):
            page.wait_for_function("""renderer => [...document.querySelectorAll('#game .motion-ready .motion-canvas')]
                .some(c=>c.dataset.motionRenderer===renderer&&c.getClientRects().length)""",arg=renderer,timeout=30000)
            # Read the committed surface between game frames to avoid starving software WebGL.
            for _ in range(8):
                if page.evaluate("""renderer => [...document.querySelectorAll('#game .motion-ready .motion-canvas')].some(c=>{
                    if(c.dataset.motionRenderer!==renderer||!c.getClientRects().length)return false;
                    const probe=document.createElement('canvas');probe.width=probe.height=64;
                    const ctx=probe.getContext('2d',{willReadFrequently:true});ctx.drawImage(c,0,0,64,64);
                    const pixels=ctx.getImageData(0,0,64,64).data;
                    let count=0;for(let i=3;i<pixels.length;i+=4)if(pixels[i]>32)count++;
                    return count>30;
                })""",renderer):
                    return
                page.wait_for_timeout(350)
            raise AssertionError(f"{renderer} canvas contains no visible character")
        try:
            page.wait_for_function("CherryMotion.pixiStatus().state==='ready' && CherryMotion.pixiStatus().draws>0",timeout=20000)
            painted("pixi")
        except Exception:
            print("PIXIMESH DIAGNOSTIC",page.evaluate("""() => ({
                status:CherryMotion.pixiStatus(),time:document.getElementById('music').currentTime,
                canvases:Array.from(document.querySelectorAll('#game .motion-canvas')).map(c=>({
                    renderer:c.dataset.motionRenderer,width:c.width,height:c.height,visible:!!c.getClientRects().length
                }))
            })"""),warnings,errors,flush=True)
            raise
        if device=="pc":
            page.evaluate("music.playbackRate=1")
            page.evaluate("document.getElementById('pauseBtn').click()")
            expect(page.locator("#pauseOverlay")).to_be_visible(timeout=10000)
            page.evaluate("document.getElementById('quitBtn').click()")
            expect(page.locator('#songLoad')).to_have_class(__import__('re').compile('return-loading'))
            expect(page.locator('#songLoad')).to_be_hidden(timeout=10000)
            assert page.evaluate("CBGame.startCpuMatch({song:'aiscream',difficulty:'normal',size:5,botLevel:'standard'})")
            page.wait_for_function("document.getElementById('game').dataset.teamSize==='5' && music.currentTime>.6",timeout=55000)
            page.wait_for_function("CherryMotion.pixiStatus().peakBatch>=5",timeout=20000)
            status=page.evaluate("CherryMotion.pixiStatus()")
            assert status["draws"]>status["batches"],status
            expect(page.locator("#notesLayer > .note, #notesLayer > .hold-tail")).to_have_count(0)
            print("PASS shared character atlas submitted",status["peakBatch"],"actors in one render",flush=True)
            page.evaluate("document.getElementById('pauseBtn').click()")
            expect(page.locator("#pauseOverlay")).to_be_visible(timeout=10000)
            page.evaluate("document.getElementById('quitBtn').click()")
            expect(page.locator('#songLoad')).to_have_class(__import__('re').compile('return-loading'))
            expect(page.locator('#songLoad')).to_be_hidden(timeout=10000)
            page.evaluate("document.querySelector('.sidebar [data-page=play]').click()")
            page.locator("#startNormal").click()
            page.wait_for_function("game.dataset.mode==='solo' && !music.paused && music.currentTime>.5",timeout=25000)
            page.evaluate("music.currentTime=CBChart.startFor(CHERRY_LEVELS[0].chart,'normal')+.05")
            page.wait_for_function("document.getElementById('hud').classList.contains('visible')")
        # Keep the compatibility sprite available after simulated loss.
        page.evaluate("CherryMotion.pixiCanvas().dispatchEvent(new Event('webglcontextlost',{cancelable:true}))")
        page.wait_for_function("CherryMotion.pixiStatus().state==='fallback' && CherryMotion.backend()!=='PixiJS mesh'")
        painted("rigid-fallback")
        print("PASS character mesh and fallback",device,flush=True)
        # Exercise the recovery handler deterministically; real driver loss still requires device tests.
        page.evaluate("""() => {
            const target=CHERRY_LEVELS[0].chart.charts.normal.find(note=>note.t>music.currentTime+2);
            music.playbackRate=1;
            music.currentTime=target.t-.42;
        }""")
        page.wait_for_function("RPBPixiNotes.snapshot().notes>0",timeout=18000)
        page.evaluate("music.playbackRate=.125")
        page.locator("#notesLayer canvas").evaluate("(e)=>e.dispatchEvent(new Event('webglcontextlost',{cancelable:true}))")
        page.wait_for_function("RPBPixiNotes.status()==='fallback' && !document.getElementById('notesLayer').classList.contains('rpb-pixi-active')")
        page.evaluate("music.playbackRate=1")
        page.wait_for_function("Array.from(document.querySelectorAll('#notesLayer > .note')).some(e=>getComputedStyle(e).visibility==='visible')",timeout=18000)
        page.evaluate("document.getElementById('pauseBtn').click()")
        expect(page.locator("#pauseOverlay")).to_be_visible(timeout=10000)
        page.evaluate("document.getElementById('quitBtn').click()")
        expect(page.locator("#songLoad")).to_be_hidden(timeout=10000)
        expect(page.locator("#play")).to_be_visible()
        assert not errors,errors
        print("PASS local PixiJS, device defaults and fallback",device,width,height,flush=True)
        browser.close()
