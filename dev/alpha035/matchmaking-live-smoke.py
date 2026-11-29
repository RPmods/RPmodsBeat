"""Two real browser sessions with real Auth, Functions and RTDB emulators."""
from playwright.sync_api import sync_playwright, expect
BASE="http://127.0.0.1:8000"
URL=BASE+"/dev/alpha035/matchmaking-lab.html?rpb-emulator=1"
with sync_playwright() as p:
    browser=p.chromium.launch()
    errors=[]
    pages=[]
    for side,viewport in [("pc",{"width":1366,"height":768}),("mobile",{"width":393,"height":873})]:
        context=browser.new_context(viewport=viewport,has_touch=side=="mobile",is_mobile=side=="mobile")
        page=context.new_page()
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.route("**/*",lambda r:r.continue_() if r.request.url.startswith((BASE+"/","http://127.0.0.1:9099/","http://127.0.0.1:5001/")) else r.abort())
        page.goto(URL)
        page.locator("#email").fill("arena-"+side+"@example.invalid")
        page.locator("#password").fill("TestOnly-12345")
        page.locator("#signIn").click()
        expect(page.locator("#join")).to_be_enabled(timeout=20000)
        expect(page.locator("#status")).to_have_text("Listo para buscar",timeout=20000)
        pages.append(page)
    a,b=pages
    a.locator("#join").click()
    expect(a.locator("#status")).to_have_text("Buscando jugadores…",timeout=20000)
    b.locator("#join").click()
    for page in pages:
        expect(page.locator("#accept")).to_be_visible(timeout=20000)
    for page in pages:
        page.locator("#accept").click()
    for page in pages:
        expect(page.locator("#loaded")).to_be_enabled(timeout=20000)
        expect(page.locator("#song")).to_contain_text("Ruta compatible")
        expect(page.locator('.team[data-mine="true"] .slot')).to_have_text("Tú")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
    assert a.locator("#song").inner_text()==b.locator("#song").inner_text()
    assert a.locator('.team[data-mine="true"]').get_attribute("id")!=b.locator('.team[data-mine="true"]').get_attribute("id")
    for page in pages:
        page.locator("#loaded").click()
    for page in pages:
        expect(page.locator("#status")).to_have_text("Inicio programado",timeout=20000)
        expect(page.locator("#progressText")).to_contain_text("2/2")
        expect(page.locator("#clock")).to_have_text("Inicio alcanzado · gameplay pendiente",timeout=20000)
    for page in pages:
        expect(page.locator("#preview")).to_be_enabled(timeout=20000)
        page.locator("#preview").click()
        page.wait_for_function("!document.getElementById('previewAudio').paused && document.getElementById('previewAudio').currentTime>0 && document.getElementById('previewAudio').readyState>=2",timeout=15000)
    t_a=a.evaluate("document.getElementById('previewAudio').currentTime")
    t_b=b.evaluate("document.getElementById('previewAudio').currentTime")
    assert abs(t_a-t_b)<1.5,(t_a,t_b)
    print("PASS live PC/mobile audio preview aligned to shared room clock",flush=True)
    # Reload a client without leaving the reservation; credentials are never persisted.
    b.reload()
    expect(b.locator("#login")).to_be_visible()
    b.locator("#email").fill("arena-mobile@example.invalid")
    b.locator("#password").fill("TestOnly-12345")
    b.locator("#signIn").click()
    expect(b.locator("#status")).to_have_text("Inicio programado",timeout=20000)
    expect(b.locator("#progressText")).to_contain_text("2/2")
    expect(b.locator("#song")).to_have_text(a.locator("#song").inner_text())
    expect(b.locator("#inputPad")).to_be_visible(timeout=10000)
    expect(b.locator("#preview")).to_be_enabled(timeout=20000)
    b.locator("#preview").click()
    b.wait_for_function("!document.getElementById('previewAudio').paused && document.getElementById('previewAudio').readyState>=2",timeout=15000)
    assert abs(a.evaluate("document.getElementById('previewAudio').currentTime")-b.evaluate("document.getElementById('previewAudio').currentTime"))<1.5
    print("PASS live mobile reload and verified re-login preserves room, route and shared playback",flush=True)
    b.locator("#leave").click()
    for page in pages:
        expect(page.locator("#status")).to_have_text("Listo para buscar",timeout=20000)
        assert page.evaluate("document.getElementById('previewAudio').paused && !document.getElementById('previewAudio').hasAttribute('src')")
    # Second real match: use the original full gameplay on both devices.
    requests=[[],[]]
    inputs=[[],[]]
    for index,page in enumerate(pages):
        page.on("request",lambda req,i=index:requests[i].append(req.url) if req.url.endswith(".mp4") else None)
        def log_input(req,i=index):
            if "matchmakingDemo" in req.url and req.method=="POST":
                data=(req.post_data_json or {}).get("data",{})
                if data.get("action")=="input":inputs[i].append({k:data[k] for k in ("note","direction","edge")})
        page.on("request",log_input)
        page.locator("#difficulty").select_option("easy")
        page.locator("#join").click()
    for page in pages:
        expect(page.locator("#accept")).to_be_visible(timeout=20000)
        page.locator("#accept").click()
    for page in pages:
        expect(page.locator("#prepareMain")).to_be_visible(timeout=20000)
        page.locator("#prepareMain").click()
    for index,page in enumerate(pages):
        expect(page.locator("#mainStatus")).to_contain_text("Gameplay principal preparado",timeout=90000)
        expect(page.locator("#mainFrameOverlay")).to_be_hidden()
        expect(page.locator("#loaded")).to_be_enabled()
        assert any(url.endswith("/"+("background.mp4" if index==0 else "background-lite.mp4")) for url in requests[index]),requests[index]
    profiles=[page.evaluate("localStorage.getItem('rpb-alpha035-dev.profile')") for page in pages]
    for page in pages:
        page.locator("#loaded").click()
    for page in pages:
        expect(page.locator("#launchMain")).to_be_enabled(timeout=20000)
        page.locator("#launchMain").click()
    frames=[page.frame_locator("#mainFrame") for page in pages]
    for index,frame in enumerate(frames):
        expect(frame.locator("#game")).to_be_visible(timeout=20000)
        expect(frame.locator("#game")).to_have_attribute("data-lane","horizontal" if index==0 else "vertical")
        expect(frame.locator("#skillPanel")).to_be_hidden()
        frame.locator("#music").evaluate("""a=>new Promise((resolve,reject)=>{
            const start=performance.now(),check=()=>{if(!a.paused&&a.readyState>=2&&a.currentTime>0)resolve(true);else if(performance.now()-start>15000)reject(Error('Audio did not start'));else setTimeout(check,50);};check();
        })""")
        frame.locator("#bg").evaluate("""v=>new Promise((resolve,reject)=>{
            const start=performance.now(),check=()=>{if(!v.paused&&v.readyState>=2&&Math.abs(v.currentTime-document.getElementById('music').currentTime)<.5)resolve(true);else if(performance.now()-start>20000)reject(Error('Video not synchronized'));else setTimeout(check,100);};check();
        })""")
        expect(frame.locator(".livebadge")).to_contain_text("ONLINE DEMO",timeout=15000)
        assert frame.locator("html").evaluate("(el)=>el.scrollWidth<=innerWidth+1")
    t_a=frames[0].locator("#music").evaluate("(a)=>a.currentTime")
    t_b=frames[1].locator("#music").evaluate("(a)=>a.currentTime")
    assert abs(t_a-t_b)<1.5,(t_a,t_b)
    print("PASS full original gameplay: PC HD and mobile Lite, canonical room clock, original HUD, no skill rewards",flush=True)
    # Try physical browser events against upcoming original tap notes, not fabricated scores.
    for index,(page,frame) in enumerate(zip(pages,frames)):
        expect(frame.locator("#hud")).to_have_class(__import__("re").compile("visible"),timeout=35000)
        frame.locator("#game").focus()
        for attempt in range(4):
            note=frame.locator("#music").evaluate("""a=>{
                const title=document.getElementById('intro').querySelector('h1').textContent;
                const chart=CHERRY_LEVELS.find(l=>l.chart.title===title).chart;
                const t=a.currentTime;
                return chart.charts.easy.find((n,i,all)=>!n.hold&&n.t>t+1&&n.t<t+35&&(i===0||all[i-1].t+(all[i-1].hold||0)<n.t-.35));
            }""")
            assert note,"No upcoming tap note"
            target=note["t"]
            frame.locator("#game").focus()
            frame.locator("#music").evaluate("""(a,t)=>new Promise(resolve=>{
                const check=()=>a.currentTime>=t-.045?resolve():setTimeout(check,8);check();
            })""",target)
            if index==0:
                page.keyboard.press("Arrow"+note["d"].capitalize())
            else:
                button=frame.locator('[data-key="'+note["d"]+'"]:visible').first
                bounds=button.bounding_box()
                assert bounds,bounds
                page.touchscreen.tap(bounds["x"]+bounds["width"]/2,bounds["y"]+bounds["height"]/2)
            try:
                expect(frame.locator("#pAcc")).to_have_text(__import__("re").compile(r"Confirmados: [1-9][0-9]*/"),timeout=3500)
                break
            except AssertionError:
                print("INPUT DIAGNOSTIC",index,attempt,note,inputs[index][-3:],frame.locator("#rpbDemoReceipt").inner_text(),frame.locator("#game").evaluate("e=>({focus:document.activeElement?.id,clock:document.getElementById(\'music\').currentTime})"),flush=True)
                if attempt==3:raise
        print("PASS original gameplay confirmed input",index,flush=True)
    # A full song, not a client-side seek: both sessions see the same authoritative result.
    for page in pages:
        expect(page.locator("#mainFrameOverlay")).to_be_hidden(timeout=330000)
        expect(page.locator("#matchResult")).to_be_visible(timeout=20000)
        expect(page.locator("#resultPersonal")).to_contain_text(__import__("re").compile(r"Aciertos: [1-9][0-9]*"))
        expect(page.locator("#inputPad")).to_be_hidden()
    assert a.locator("#resultTotals").inner_text()==b.locator("#resultTotals").inner_text()
    print("PASS full-length real PC/mobile match, identical authoritative totals and cleanup",flush=True)
    assert [page.evaluate("localStorage.getItem('rpb-alpha035-dev.profile')") for page in pages]==profiles
    totals=a.locator("#resultTotals").inner_text()
    b.locator("#leave").click()
    expect(b.locator("#status")).to_have_text("Listo para buscar",timeout=20000)
    expect(a.locator("#matchResult")).to_be_visible(timeout=10000)
    expect(a.locator("#resultTotals")).to_have_text(totals)
    a.locator("#leave").click()
    for page in pages:
        expect(page.locator("#status")).to_have_text("Listo para buscar",timeout=20000)
        page.locator("#signOut").click()
        expect(page.locator("#login")).to_be_visible(timeout=20000)
    assert not errors,errors
    print("PASS live PC/mobile browser arena: real sign-in, match, accept, chart, synchronized start and release",flush=True)
    browser.close()
