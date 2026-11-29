"""Real PixiJS integration test in Chromium software WebGL (not a GPU benchmark)."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
BASE=(sys.argv[1] if len(sys.argv)>1 else "http://127.0.0.1:8000").rstrip("/")
BUNDLE=Path(sys.argv[2] if len(sys.argv)>2 else "/tmp/rpb-pixi/package/dist/pixi.min.js")
assert BUNDLE.is_file(),BUNDLE
with sync_playwright() as p:
    browser=p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
    for device,width,height in [("pc",1366,768),("mobile",393,873)]:
        page=browser.new_page(viewport={"width":width,"height":height},is_mobile=device=="mobile",has_touch=device=="mobile")
        errors=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        def route(r):
            if r.request.url.startswith(BASE+"/"): r.continue_()
            elif r.request.url=="https://cdn.jsdelivr.net/npm/pixi.js@8.19.0/dist/pixi.min.js": r.fulfill(path=BUNDLE,content_type="application/javascript")
            else: r.abort()
        page.route("**/*",route)
        page.goto(BASE+"/alpha035.html")
        page.wait_for_function("!!window.CBGame && !!window.RPBPixiNotes")
        page.locator("#rpbIntroSkip").click()
        page.locator("#alphaNoticeContinue").click()
        page.locator('[data-device-choice="'+device+'"]').click()
        expect(page.locator("#bootStart")).to_be_visible()
        expect(page.locator("#bootLoad")).to_be_hidden()
        page.locator("#bootStart").click()
        expect(page.locator("#boot")).to_have_class(__import__("re").compile("hidden"),timeout=65000)
        if device=="mobile":
            page.locator("#rpbMobileMore").click()
            page.locator('#rpbMobileMenu [data-rpb-open="settingsBtn"]').click()
        else: page.locator("#settingsBtn").click()
        page.locator("#videoEnabled").uncheck()
        prefix="mobile" if device=="mobile" else "pc"
        page.locator("#"+prefix+"PixiNotes").check()
        page.locator("#"+prefix+"PixiCharacters").check()
        page.locator("#saveSettings").click()
        assert page.evaluate("RPBRenderPreferences.enabled('notes') && RPBRenderPreferences.enabled('characters')")
        page.locator("#home .lobby-bottom [data-page=play]").click()
        page.locator("#startNormal").click()
        page.wait_for_function("!document.getElementById('game').classList.contains('hidden')",timeout=65000)
        page.wait_for_function("document.getElementById('music').currentTime > .5",timeout=15000)
        page.wait_for_function("RPBPixiNotes.status()==='pixi-webgl'",timeout=15000)
        page.evaluate("document.getElementById('music').currentTime=15.5")
        page.wait_for_function("document.querySelector('#notesLayer.rpb-pixi-active canvas') && document.querySelector('#notesLayer > .note')",timeout=15000)
        expect(page.locator("#notesLayer canvas")).to_be_visible()
        # Test the displayed character's own canvas, not the shared intermediate
        # WebGL surface (its contents can change between character draws).
        def painted(renderer):
            return page.wait_for_function("""renderer => Array.from(document.querySelectorAll('#game .motion-ready .motion-canvas')).some(c=>{
                if(c.dataset.motionRenderer!==renderer||!c.getClientRects().length)return false;
                const probe=document.createElement('canvas');probe.width=probe.height=64;
                const ctx=probe.getContext('2d');ctx.drawImage(c,0,0,64,64);
                const pixels=ctx.getImageData(0,0,64,64).data;
                let count=0;for(let i=3;i<pixels.length;i+=4)if(pixels[i]>32)count++;
                return count>30;
            })""",arg=renderer,timeout=30000)
        page.wait_for_function("CherryMotion.pixiStatus().state==='ready' && CherryMotion.pixiStatus().draws>0",timeout=20000)
        try:
            painted("pixi")
        except Exception:
            print("PIXIMESH DIAGNOSTIC",page.evaluate("""() => ({
                status:CherryMotion.pixiStatus(),time:document.getElementById('music').currentTime,
                canvases:Array.from(document.querySelectorAll('#game .motion-canvas')).map(c=>({
                    renderer:c.dataset.motionRenderer,width:c.width,height:c.height,visible:!!c.getClientRects().length
                }))
            })"""),flush=True)
            raise
        # Keep the original mesh renderer available after simulated loss.
        page.evaluate("CherryMotion.pixiCanvas().dispatchEvent(new Event('webglcontextlost',{cancelable:true}))")
        page.wait_for_function("CherryMotion.pixiStatus().state==='fallback' && CherryMotion.backend()!=='PixiJS mesh'")
        painted("legacy")
        print("PASS character mesh and fallback",device,flush=True)
        # Exercise the recovery handler deterministically; real driver loss still requires device tests.
        page.locator("#notesLayer canvas").evaluate("(e)=>e.dispatchEvent(new Event('webglcontextlost',{cancelable:true}))")
        page.wait_for_function("RPBPixiNotes.status()==='fallback' && !document.getElementById('notesLayer').classList.contains('rpb-pixi-active')")
        page.wait_for_function("Array.from(document.querySelectorAll('#notesLayer > .note')).some(e=>getComputedStyle(e).visibility==='visible')")
        page.locator("#pauseBtn").click()
        page.locator("#quitBtn").click()
        expect(page.locator("#home")).to_be_visible()
        assert not errors,errors
        print("PASS real PixiJS activated via settings and fallback",device,width,height,flush=True)
        page.close()
    browser.close()
