"""Browser test of tutorial preflight, using the actual committed local audio. No production Firebase."""
import sys, re, os, time
from playwright.sync_api import sync_playwright, expect
BASE=(sys.argv[1] if len(sys.argv)>1 else "http://127.0.0.1:8000").rstrip("/")
def return_to_lobby(page,action):
    began=time.monotonic()
    action.click()
    loader=page.locator("#songLoad")
    expect(loader).to_be_visible(timeout=4000)
    expect(loader.locator("#loadTitle")).to_have_text("Volviendo al lobby")
    assert page.evaluate("document.getElementById('shell').inert")
    expect(loader).to_be_hidden(timeout=12000)
    assert time.monotonic()-began>=4.8
    assert page.evaluate("!document.getElementById('shell').inert")
    expect(page.locator("#home")).to_be_visible()

with sync_playwright() as p:
    browser=p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
    shard=os.environ.get('RPB_TUTORIAL_SMOKE_SHARD','all')
    assert shard in ('all','pc','mobile'),shard
    sizes=[(1366,768),(360,640)]
    for width,height in [(w,h) for w,h in sizes if shard=='all' or (w>=700)==(shard=='pc')]:
        context=browser.new_context(viewport={"width":width,"height":height},has_touch=width<700)
        page=context.new_page();errors=[];video_attempts=[];audio_attempts=[];art_attempts=[]
        fail_hd=width<700
        page.on("pageerror",lambda e:errors.append(str(e)))
        def mock(route):
            url=route.request.url
            if "/assets/tutorial/song.mp3" in url:
                audio_attempts.append(url)
                route.continue_()
            elif "/assets/tutorial/wizz/" in url:
                art_attempts.append(url)
                route.continue_()
            elif "/assets/tutorial/background" in url:
                video_attempts.append(url)
                # Mobile exercises failed HD preflight and retry. Lite must never be requested.
                if fail_hd or url.split("?")[0].endswith("/background-lite.mp4"):
                    route.fulfill(status=404,body="")
                else:
                    route.continue_()
            elif url.startswith(BASE+"/"): route.continue_()
            else: route.abort()
        page.route("**/*",mock)
        page.goto(BASE+"/",wait_until="domcontentloaded")
        page.wait_for_function("!!window.CBGame?.tutorialPreferences")
        expect(page.locator("#rpbInitialLoad")).to_be_visible(timeout=25000)
        expect(page.locator("#rpbInitialLoad")).to_be_hidden(timeout=40000)
        expect(page.locator("html")).to_have_attribute("data-rpb-preflight","ready")
        expect(page.locator("#alphaNoticeContinue")).to_be_visible(timeout=25000)
        page.locator("#alphaNoticeContinue").click()
        assert page.locator('#deviceChooser').is_hidden() and page.locator('html').get_attribute('data-device')==("pc" if width>=700 else "mobile")
        page.locator("#bootStart").click()
        expect(page.locator("#bootLoad")).to_be_visible()
        expect(page.locator("#rpbTutorialOffer")).to_be_visible(timeout=70000)
        assert page.locator("#bootProgress").evaluate("e=>e.value")==100
        assert len(audio_attempts)==1 and "rpbMedia=" in audio_attempts[0],audio_attempts
        assert len(art_attempts)==8 and all("rpbMedia=" in u for u in art_attempts),art_attempts
        assert video_attempts and all(u.split("?")[0].endswith("/background.mp4") and "rpbMedia=" in u for u in video_attempts),video_attempts
        cached=page.evaluate("""async()=>{const s=await RPBMediaCache.status();return s.files.map(f=>f.path)}""")
        assert "assets/tutorial/song.mp3" in cached,cached
        assert sum(p.startswith("assets/tutorial/wizz/") for p in cached)==8,cached
        assert ("assets/tutorial/background.mp4" in cached)==(width>=700),cached
        expect(page.locator("#rpbInitialTutorial")).to_have_text("10 / 10" if width>=700 else "9 / 10")
        preflight_video_count=len(video_attempts)
        preflight_audio_count=len(audio_attempts)
        if width<700:
            # Decline once, then verify the event remains available.
            return_to_lobby(page,page.locator("#tutOfferNo"))
            expect(page.locator("#rpbTutorialOffer")).to_be_hidden()
            assert page.evaluate("localStorage.getItem('rpb.firstBeat.offer.v1')")=="declined"
            expect(page.locator("#boot")).to_have_class(re.compile("hidden"),timeout=70000)
            page.locator("#levelEventLater").click()
            page.locator("#event01Open").click()
            page.locator("#tutEventPlay").click()
        else: page.locator("#tutOfferYes").click()
        expect(page.locator("#rpbTutorial")).to_be_visible()
        if width<700:
            expect(page.locator("#tutDialogueTitle")).to_have_text("Tutorial no disponible",timeout=40000)
            expect(page.locator("#tutDialogueText")).to_contain_text("vídeo HD")
            assert page.locator("#tutAudio").evaluate("e=>e.paused")
            failed_count=len(video_attempts)
            fail_hd=False
            page.locator("#tutActions button").first.click()
        expect(page.locator("#tutDialogueTitle")).to_contain_text("Soy Wizz",timeout=40000)
        assert page.locator("#tutAudio").evaluate("e=>e.src.startsWith('blob:')&&e.duration>88.25")
        assert len(audio_attempts)==preflight_audio_count,audio_attempts
        assert len(art_attempts)==8,art_attempts
        assert page.locator("#tutVideo").evaluate("e=>e.src.startsWith('blob:') && e.readyState>=2 && !e.hidden && e.videoWidth===1920 && e.videoHeight===1080 && e.muted")
        assert all(u.split("?")[0].endswith("/background.mp4") for u in video_attempts),video_attempts
        if width>=700:
            assert len(video_attempts)==preflight_video_count,video_attempts
        else:
            assert len(video_attempts)==failed_count+1,video_attempts
        assert page.evaluate("async()=> (await RPBMediaCache.status()).files.some(f=>f.path==='assets/tutorial/background.mp4')")
        print("PASS verified HD tutorial video, cache reuse or explicit retry, no Lite",width,height,flush=True)
        assert page.evaluate("document.getElementById('rpbTutorial').scrollWidth<=innerWidth+1")
        assert page.evaluate("!CBGame.songs().some(s=>s.id==='tutorial')")
        expect(page.locator("#tutDialoguePortrait")).to_be_visible()
        assert page.locator("#tutDialoguePortrait .tut-base").evaluate("e=>e.complete && e.naturalWidth>0")
        expect(page.locator("#tutDialoguePortrait")).to_have_attribute("data-expression","happy")
        if page.locator("#rpbTutorial").get_attribute("data-effects")=="on":
            assert page.locator("#tutDialoguePortrait").evaluate("e=>getComputedStyle(e).animationName")== "wizz-happy-talk"
        # Idle is separate from gestures and audio; verify in the opening dialogue.
        idle=page.locator("#tutDialoguePortrait .tut-idle-sprite")
        expect(idle).to_have_count(1)
        assert idle.evaluate("e=>getComputedStyle(e).animationName")=="wizz-soft-idle"
        assert idle.evaluate("""async e=>{const first=getComputedStyle(e).transform;await new Promise(r=>setTimeout(r,450));return getComputedStyle(e).transform!==first}""")
        if width>=1001:
            page.emulate_media(reduced_motion="reduce")
            expect(page.locator("#tutIdleToggle")).to_have_count(0)
            expect(page.locator("#rpbTutorial")).to_have_attribute("data-idle-motion","on")
            assert idle.evaluate("e=>getComputedStyle(e).animationName")=="wizz-soft-idle"
            assert idle.evaluate("""async e=>{const first=getComputedStyle(e).transform;await new Promise(r=>setTimeout(r,350));return getComputedStyle(e).transform!==first}""")
            page.emulate_media(reduced_motion="no-preference")
        if width>=1001:
            assert page.evaluate("""()=>{const d=document.querySelector(".tut-dialogue").getBoundingClientRect(),b=document.querySelector("#tutBoard").getBoundingClientRect();return d.right<=b.left+1 && d.left>=0 && d.bottom<=innerHeight+1}"""),"Dialogue overlaps desktop board"
        if width>=700:
            # A browser can leave play() pending forever when media is stalled.
            page.evaluate("""() => {
                const a=document.getElementById('tutAudio'), play=a.play.bind(a);
                a.play=()=>{a.play=play;return new Promise(()=>{});};
            }""")
            page.locator("#tutActions button").first.click()
            expect(page.locator("#tutExit")).to_have_text("Cancelar / Salir")
            expect(page.locator("#tutDialogueTitle")).to_have_text("¡Uy, un pequeño problema!",timeout=14000)
            expect(page.locator("#tutActions button").last).to_have_text("Salir al lobby")
        page.locator("#tutActions button").first.click()
        page.wait_for_function("!document.getElementById('tutAudio').paused")
        if width>=700:
            # Simulate the playback clock stopping after a successful start.
            expect(page.locator("#rpbTutorial")).to_have_attribute("data-scene","playing")
            page.evaluate("document.getElementById('tutAudio').pause()")
            expect(page.locator("#tutCover")).to_be_visible(timeout=14000)
            expect(page.locator("#tutDialogueTitle")).to_have_text("¡Uy, un pequeño problema!")
            page.locator("#tutActions button").first.click()
            page.wait_for_function("!document.getElementById('tutAudio').paused")
        # play() may advance before the asynchronous scene handoff completes.
        expect(page.locator("#rpbTutorial")).to_have_attribute("data-scene","playing")
        # An HD seek can temporarily lower readyState even after play() resolves.
        # Require decoded, synchronized and advancing video, not a single frame
        # sampled during the browser's asynchronous media transition.
        page.wait_for_function("""() => {
            const v=document.getElementById('tutVideo'), a=document.getElementById('tutAudio');
            return !v.paused && !v.hidden && !v.seeking && v.readyState>=2 &&
                Math.abs(v.currentTime-a.currentTime)<.5;
        }""", timeout=8000)
        frame_sample=page.locator("#tutVideo").evaluate("e=>({t:e.currentTime,frames:e.getVideoPlaybackQuality().totalVideoFrames})")
        page.wait_for_function("""start => {
            const v=document.getElementById('tutVideo'),a=document.getElementById('tutAudio');
            return !v.paused && !v.hidden && !v.seeking && v.readyState>=2 &&
                v.currentTime>start.t+.15 && v.getVideoPlaybackQuality().totalVideoFrames>start.frames &&
                Math.abs(v.currentTime-a.currentTime)<.5;
        }""", arg=frame_sample, timeout=5000)
        print("PASS HD video frames advancing in sync after playback recovery",width,height,flush=True)
        expect(page.locator("#tutGuideBubble")).to_be_visible()
        expect(page.locator("#tutActorPortrait")).to_be_visible()
        expect(page.locator("#tutActorPortrait .tut-motion-sprite")).to_have_count(1)
        expect(page.locator("#tutDialoguePortrait")).not_to_be_visible()
        if page.locator("#rpbTutorial").get_attribute("data-idle-motion")=="on":
            # Sample the independent idle, even if general hit effects are disabled.
            page.wait_for_function("""()=>getComputedStyle(document.querySelector('#tutActorPortrait .tut-idle-sprite')).animationName==='wizz-soft-idle'""")
            # Sample actual artwork geometry during the audio clock, not just animation names.
            movement=page.evaluate("""async ()=>{
                const el=document.querySelector('#tutActorPortrait .tut-idle-sprite'),a=document.getElementById('tutAudio');
                const positions=[],transforms=new Set(),start=performance.now(),clock=a.currentTime;
                const idleY=()=>new DOMMatrixReadOnly(getComputedStyle(el).transform).m42;
                const idleAnimation=getComputedStyle(el).animationName;
                while(performance.now()-start<900){
                    positions.push(idleY());
                    transforms.add(getComputedStyle(el).transform);
                    await new Promise(requestAnimationFrame);
                }
                return {travel:Math.max(...positions)-Math.min(...positions),width:el.clientWidth,frames:transforms.size,clock:a.currentTime-clock,idleAnimation};
            }""")
            assert movement['clock']>.3 and movement['frames']>3 and movement['idleAnimation']=="wizz-soft-idle" and movement['travel']>movement['width']*.005,movement
            print("PASS actual tutorial sprite motion",width,height,movement,flush=True)
        assert page.locator(".tut-receptor svg").count()==4
        assert page.locator(".tut-receptor").first.evaluate("e=>Math.abs(e.clientWidth-e.clientHeight)<2")
        assert page.locator(".tut-receptor").evaluate_all("es=>new Set(es.map(e=>getComputedStyle(e).borderTopColor)).size===4")
        # A window switch can blur the browser without changing document.hidden.
        page.wait_for_function("document.getElementById('tutAudio').currentTime>=5.35",timeout=12000,polling="raf")
        page.evaluate("window.dispatchEvent(new Event('blur'))")
        expect(page.locator("#tutDialogueTitle")).to_have_text("¡Te estaba esperando!")
        expect(page.locator("#tutCover")).to_be_visible()
        assert page.evaluate("document.getElementById('tutAudio').paused")
        expect(page.locator("#tutMisses")).to_have_text("0")
        frozen=page.evaluate("document.getElementById('tutAudio').currentTime")
        page.wait_for_timeout(400)
        assert abs(page.evaluate("document.getElementById('tutAudio').currentTime")-frozen)<.05
        page.evaluate("window.dispatchEvent(new Event('focus'))")
        assert page.evaluate("document.getElementById('tutAudio').paused")
        page.locator("#tutActions button").first.click()
        expect(page.locator("#rpbTutorial")).to_have_attribute("data-scene","playing")
        expect(page.locator("#tutLane0 .tut-note:visible").first).to_be_visible(timeout=3000)
        # Let the first ten notes run on the real media clock, including the
        # first hit. This tests normal gameplay rather than two racing seeks.
        page.wait_for_function("document.getElementById('tutAudio').currentTime>=6.25",timeout=12000,polling="raf")
        page.keyboard.press("ArrowLeft")
        expect(page.locator("#tutHits")).to_have_text("1")
        expect(page.locator("#tutCombo")).to_have_text("1")
        expect(page.locator("#tutGuideTitle")).to_have_text("¡Eso es!")
        expect(page.locator("#tutActorPortrait")).to_have_attribute("data-face","happy")
        if page.locator("#rpbTutorial").get_attribute("data-effects")=="on":
            expect(page.locator("#tutActorPortrait .tut-motion-sprite")).to_have_attribute("data-gesture","left",timeout=1000)
        expect(page.locator("#tutGuideTitle")).to_have_text("¡No pasa nada!",timeout=6000)
        expect(page.locator("#tutCombo")).to_have_text("0")
        expect(page.locator("#tutDialogueTitle")).to_have_text("¿Qué tal te fue?",timeout=18000)
        expect(page.locator("#tutCover")).to_be_visible()
        assert page.evaluate("document.getElementById('tutAudio').paused")
        assert page.evaluate("Number(document.getElementById('tutHits').textContent)+Number(document.getElementById('tutMisses').textContent)") == 10
        page.locator("#tutActions button").nth(1).click()
        expect(page.locator("#tutDialogueTitle")).to_contain_text("Escuchemos a nuestro ritmo")
        page.locator("#tutActions button").first.click()
        expect(page.locator("#tutDialogueTitle")).to_contain_text("controles" if width < 700 else "El teclado es tuyo")
        if width>=700:
            modes=page.locator("#tutControls select").first
            modes.select_option("advanced")
            modes.select_option("custom")
            rows=page.locator("#tutControls .rpb-keybind-row")
            expect(rows).to_have_count(4)
            assert rows.evaluate_all("""rows=>{
                const r=rows.map(e=>e.getBoundingClientRect()), status=document.querySelector('#tutControls .rpb-keybind-status').getBoundingClientRect();
                return r[1].left-r[0].right>=10 && r[2].top-r[0].bottom>=10 && status.top>=r[3].bottom &&
                    rows.every((e,i)=>{const k=e.querySelector('kbd').getBoundingClientRect();return k.left>=r[i].left&&k.right<=r[i].right&&k.bottom<=r[i].bottom;});
            }""")
            expect(page.locator("#tutActions button").first).to_be_disabled()
            rows.nth(0).click()
            page.keyboard.press("a")
            rows.nth(1).click()
            page.keyboard.press("a")
            expect(page.locator("#tutControls .rpb-keybind-status")).to_contain_text("ya está asignada")
            page.keyboard.press("w")
            for i,key in enumerate(["s","d"],2):
                rows.nth(i).click()
                page.keyboard.press(key)
        page.locator("#tutActions button").first.click()
        if width>=700: assert page.evaluate("CBGame.tutorialPreferences().bindings.left")=="a"
        expect(page.locator("#tutDialogueTitle")).to_have_text("¡Muy bien!")
        expect(page.locator("#tutControls .tut-goal")).to_contain_text("pulso")
        for end, title in [(33.21,"¡Subimos un poquito!"),(55.11,"¿Listo para el desafío?"),(90.13,"¡Lo lograste! ♡")]:
            page.locator("#tutActions button").first.click()
            expect(page.locator("#rpbTutorial")).to_have_attribute("data-scene","playing")
            page.wait_for_function("!document.getElementById('tutAudio').paused && !document.getElementById('tutAudio').seeking")
            if width>=700 and end==55.11:
                # Play the first authored sustained note and first chord at
                # their real timestamps, instead of only seeking across them.
                hits_before=int(page.locator("#tutHits").text_content())
                page.wait_for_function("document.getElementById('tutAudio').currentTime>=35.33",timeout=8000,polling="raf")
                page.keyboard.down("w")
                expect(page.locator("#tutHoldHint")).to_be_visible()
                # Interrupt an active sustained note: it must be playable again,
                # not silently lost or counted as a miss when a key is released.
                misses_before=int(page.locator("#tutMisses").text_content())
                page.evaluate("window.dispatchEvent(new Event('blur'))")
                page.keyboard.up("w")
                expect(page.locator("#tutDialogueTitle")).to_have_text("¡Te estaba esperando!")
                expect(page.locator("#tutMisses")).to_have_text(str(misses_before))
                expect(page.locator("#tutHits")).to_have_text(str(hits_before))
                page.locator("#tutActions button").first.click()
                expect(page.locator("#rpbTutorial")).to_have_attribute("data-scene","playing")
                page.wait_for_function("document.getElementById('tutAudio').currentTime>=35.33",timeout=8000,polling="raf")
                page.keyboard.down("w")
                expect(page.locator("#tutHoldHint")).to_be_visible()
                page.wait_for_function("document.getElementById('tutAudio').currentTime>=36.35",timeout=5000,polling="raf")
                page.keyboard.up("w")
                expect(page.locator("#tutHits")).to_have_text(str(hits_before+1))
                page.wait_for_function("document.getElementById('tutAudio').currentTime>=44.57",timeout=12000,polling="raf")
                page.keyboard.down("a")
                page.keyboard.down("d")
                page.keyboard.up("a")
                page.keyboard.up("d")
                expect(page.locator("#tutHits")).to_have_text(str(hits_before+3))
            # The fixture now supports real seeking; wait for the media clock
            # to settle and verify the actual next dialogue and pause.
            page.evaluate("(t)=>document.getElementById('tutAudio').currentTime=t",end)
            expect(page.locator("#tutDialogueTitle")).to_have_text(title,timeout=40000)
            if title=="¡Subimos un poquito!":
                expect(page.locator("#tutActions button").nth(1)).to_have_text("Repetir Fácil")
                if width>=700:
                    before=page.evaluate("Number(document.getElementById('tutHits').textContent)+Number(document.getElementById('tutMisses').textContent)")
                    assert before==42
                    page.locator("#tutActions button").nth(1).click()
                    expect(page.locator("#tutPhase")).to_have_text("Fácil")
                    expect(page.locator("#tutCover")).to_be_hidden()
                    expect(page.locator("#rpbTutorial")).to_have_attribute("data-scene","playing")
                    page.wait_for_function("!document.getElementById('tutAudio').paused && !document.getElementById('tutAudio').seeking")
                    assert page.evaluate("Number(document.getElementById('tutHits').textContent)+Number(document.getElementById('tutMisses').textContent)")==10
                    page.evaluate("document.getElementById('tutAudio').currentTime=33.21")
                    expect(page.locator("#tutCover")).to_be_visible(timeout=40000)
                    expect(page.locator("#rpbTutorial")).to_have_attribute("data-scene","dialogue")
                    expect(page.locator("#tutDialogueTitle")).to_have_text("¡Subimos un poquito!")
                    after=page.evaluate("Number(document.getElementById('tutHits').textContent)+Number(document.getElementById('tutMisses').textContent)")
                    assert after==before,(before,after)
            if title=="¡Lo lograste! ♡":
                expect(page.locator(".tut-result-row")).to_have_count(4)
                expect(page.locator("#tutActions button").nth(1)).to_have_text("Repetir Experto")
            expect(page.locator("#tutCover")).to_be_visible()
            assert page.evaluate("document.getElementById('tutAudio').paused")
        return_to_lobby(page,page.locator("#tutActions button").first)
        expect(page.locator("#rpbTutorial")).to_be_hidden()
        assert page.evaluate("localStorage.getItem('rpb.firstBeat.offer.v1')")=="completed"
        if width>=700:
            expect(page.locator("#boot")).to_have_class(re.compile("hidden"),timeout=70000)
            page.locator("#levelEventLater").click()
            page.locator("#event01Open").click()
            page.locator("#tutEventPlay").click()
            expect(page.locator("#tutDialogueTitle")).to_contain_text("Soy Wizz",timeout=40000)
            page.evaluate("""() => {
                const a=document.getElementById('tutAudio'), play=a.play.bind(a);
                a.play=()=>{a.play=play;return new Promise(()=>{});};
            }""")
            page.locator("#tutActions button").first.click()
            expect(page.locator("#tutExit")).to_have_text("Cancelar / Salir")
            return_to_lobby(page,page.locator("#tutExit"))
            expect(page.locator("#rpbTutorial")).to_be_hidden()
            assert page.evaluate("!RPBTutorial.active && document.getElementById('tutAudio').paused")
        assert not errors,errors
        print("PASS tutorial onboarding, staged practice, saved controls, no catalog entry",width,height,flush=True)
        context.close()
    browser.close()
