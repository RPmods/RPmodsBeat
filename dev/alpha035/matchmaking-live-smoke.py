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
        page.locator("#signOut").click()
        expect(page.locator("#login")).to_be_visible(timeout=20000)
    assert not errors,errors
    print("PASS live PC/mobile browser arena: real sign-in, match, accept, chart, synchronized start and release",flush=True)
    browser.close()
