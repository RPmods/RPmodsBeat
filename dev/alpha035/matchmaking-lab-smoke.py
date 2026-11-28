"""Responsive arena UI test with intercepted demo endpoints, not a real network match."""
import sys, json, time
from playwright.sync_api import sync_playwright, expect
BASE=(sys.argv[1] if len(sys.argv)>1 else "http://127.0.0.1:8000").rstrip("/")
URL=BASE+"/dev/alpha035/matchmaking-lab.html"
with sync_playwright() as p:
    browser=p.chromium.launch()
    for width,height in [(360,640),(393,873),(873,393),(1366,768),(1920,1080)]:
        page=browser.new_page(viewport={"width":width,"height":height},has_touch=width<1000)
        errors=[];calls=[];fail_leave=[False];finish=[False];state={"status":"idle"};config={"song":"aiscream","title":"AI♡SCREAM！","duration":261.991,"hash":"4b09400d","revision":"team-sync-v2","difficulty":"normal","size":5}
        page.on("pageerror",lambda error:errors.append(str(error)))
        def route(r):
            url=r.request.url
            if url.startswith(BASE+"/"):r.continue_();return
            if not (url.startswith("http://127.0.0.1:9099/") or url.startswith("http://127.0.0.1:5001/")):r.abort();return
            headers={"access-control-allow-origin":"*","access-control-allow-headers":"content-type,authorization","access-control-allow-methods":"POST,OPTIONS"}
            if r.request.method=="OPTIONS":r.fulfill(status=204,headers=headers);return
            data=r.request.post_data_json
            if ":9099/" in url:
                calls.append("auth")
                r.fulfill(json={"idToken":"local-test-token"},headers=headers);return
            assert r.request.headers.get("authorization")=="Bearer local-test-token"
            q=data["data"];action=q["action"];calls.append(action)
            t=int(time.time()*1000)
            if action=="join":
                assert q["size"]==5
                state.clear();state.update(status="pending",reservation={"id":"offer","size":5,"accepted":1,"required":10,"acceptedByMe":False,"expiresAt":t+30000})
            elif action=="respond":
                if not q["accept"]:state.clear();state.update(status="idle")
                else:
                    state.update(status="ready",room={"id":"offer","status":"loading","size":5,"team":"nova","slot":2,"config":config,"loaded":9,"required":10,"loadedByMe":False,"expiresAt":t+60000})
            elif action=="loaded":
                assert all(q[k]==config[k] for k in ["song","hash","revision"])
                state["room"].update(status="scheduled",loaded=10,loadedByMe=True,startAt=t+5000)
            elif action=="status" and finish[0] and state.get("room"):
                player={"points":1200,"hits":10,"notes":100,"judged":10,"misses":90}
                state["room"].update(startAt=t-263000,result={"winner":"nova","teams":{"cherry":{"points":0,"players":[player]*5},"nova":{"points":6000,"players":[player]*5}},"experimental":True})
            elif action=="leave":
                if fail_leave[0]:
                    fail_leave[0]=False
                    r.fulfill(status=503,json={"error":{"message":"Fallo de red de prueba"}},headers=headers);return
                state.clear();state.update(status="idle")
            r.fulfill(json={"result":{**state,"serverNow":t}},headers=headers)
        page.route("**/*",route)
        page.goto(URL)
        expect(page.locator("#blocked")).to_be_visible()
        expect(page.locator("#workspace")).to_be_hidden()
        assert not calls
        page.goto(URL+"?rpb-emulator=1")
        page.locator("#email").fill("demo@example.invalid")
        page.locator("#password").fill("TestOnly123")
        page.locator("#signIn").click()
        expect(page.locator("#account")).to_be_visible()
        expect(page.locator("#join")).to_be_enabled()
        page.locator("#size").select_option("5")
        page.locator("#join").click()
        expect(page.locator("#accept")).to_be_visible()
        expect(page.locator(".slot")).to_have_count(10)
        page.locator("#decline").click()
        expect(page.locator("#status")).to_have_text("Listo para buscar")
        page.locator("#join").click()
        page.locator("#accept").click()
        expect(page.locator("#loaded")).to_be_enabled()
        expect(page.locator("#song")).to_contain_text("Ruta compatible")
        expect(page.locator("#routePreview")).to_be_visible()
        expect(page.locator("#routeSummary")).to_contain_text("P3 ·")
        expect(page.locator(".routeCue")).to_have_count(4)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
        expect(page.locator("#nova")).to_have_attribute("data-mine","true")
        expect(page.locator("#nova .slot").nth(2)).to_have_text("Tú")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1"),(width,height)
        page.locator("#loaded").click()
        expect(page.locator("#status")).to_have_text("Inicio programado")
        expect(page.locator("#progressText")).to_contain_text("10/10")
        expect(page.locator("#inputPad")).to_be_visible(timeout=10000)
        expect(page.locator("#inputPad button")).to_have_count(4)
        for button in page.locator("#inputPad button").all():
            bounds=button.bounding_box()
            assert bounds and bounds["height"]>=44 and bounds["width"]>=44,(width,height,bounds)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1")

        finish[0]=True
        expect(page.locator("#matchResult")).to_be_visible(timeout=10000)
        expect(page.locator("#resultWinner")).to_have_text("Victoria")
        expect(page.locator("#resultPersonal")).to_contain_text("Fallos: 90")
        expect(page.locator("#inputPad")).to_be_hidden()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
        page.locator("#leave").click()
        expect(page.locator("#status")).to_have_text("Listo para buscar")
        expect(page.locator("#matchResult")).to_be_hidden()
        expect(page.locator("#inputPad")).to_be_hidden()
        fail_leave[0]=True
        page.locator("#signOut").click()
        expect(page.locator("#notice")).to_contain_text("Fallo de red de prueba")
        expect(page.locator("#account")).to_be_visible()
        page.locator("#signOut").click()
        expect(page.locator("#login")).to_be_visible()
        assert not errors,errors
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1"),(width,height)
        print("PASS responsive online arena UI with intercepted demo transport",width,height,flush=True)
        page.close()
    browser.close()
