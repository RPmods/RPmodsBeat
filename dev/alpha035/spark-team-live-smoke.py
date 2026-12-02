"""Real ten-account Spark room: two graphical clients, eight authenticated test peers."""
import re, time
from playwright.sync_api import sync_playwright, expect
BASE="http://127.0.0.1:8000"
URL=BASE+"/dev/alpha035/spark-lab.html?rpb-emulator=1"
AUTH="http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key"
DB="http://127.0.0.1:9000/rpbSparkV1/"
TS={".sv":"timestamp"}
with sync_playwright() as p:
    browser=p.chromium.launch()
    api=p.request.new_context()
    pages=[];errors=[];peers=[];writes=[[],[]];media=[[],[]]
    for i,(w,h) in enumerate([(1366,768),(393,873)]):
        ctx=browser.new_context(viewport={"width":w,"height":h},has_touch=i==1,is_mobile=i==1)
        page=ctx.new_page();pages.append(page)
        page.on("pageerror",lambda error:errors.append(str(error)))
        page.on("request",lambda req,i=i:writes[i].append(time.monotonic()) if req.method=="PUT" and "/scores/" in req.url else None)
        page.on("request",lambda req,i=i:media[i].append(req.url.split("?")[0]) if req.url.split("?")[0].endswith(".mp4") else None)
        page.goto(URL)
        page.locator("#email").fill("arena-"+("pc" if i==0 else "mobile")+"@example.invalid")
        page.locator("#password").fill("TestOnly-12345")
        page.locator("#loginSubmit").click()
        expect(page.locator("#create")).to_be_enabled(timeout=15000)
    a,b=pages
    a.locator("#size").select_option("5")
    a.locator("#create").click()
    expect(a.locator("#roomCode")).to_have_text(re.compile(r"Código: [A-F0-9]{12}"),timeout=20000)
    code=a.locator("#roomCode").inner_text().split(": ")[1]
    def request(peer,path="",body=None):
        url=DB+code+path+".json?ns=demo-rpb-alpha035-default-rtdb&auth="+peer["idToken"]
        response=api.get(url,timeout=15000) if body is None else api.put(url,data=body,timeout=15000)
        assert response.ok,(path,response.status,response.text())
        return response.json()
    for i,slot in enumerate([1,2,3,4,6,7,8,9],1):
        res=api.post(AUTH,data={"email":"arena-team-"+str(i)+"@example.invalid","password":"TestOnly-12345","returnSecureToken":True})
        assert res.ok
        peer=res.json();peer["slot"]=slot;peers.append(peer)
        request(peer,"/slots/"+str(slot),{"uid":peer["localId"],"ready":True,"at":TS})
    b.locator("#code").fill(code);b.locator("#join").click()
    for page in pages:
        expect(page.locator("#roster .slot")).to_have_count(10)
        expect(page.locator("#prepare")).to_be_visible(timeout=20000)
        page.locator("#prepare").click()
    for i,page in enumerate(pages):
        expect(page.locator("#ready")).to_be_enabled(timeout=120000)
        assert any(url.endswith("/"+("background.mp4" if i==0 else "background-lite.mp4")) for url in media[i]),media[i]
        page.locator("#ready").click()
    expect(a.locator("#start")).to_be_enabled(timeout=20000)
    a.locator("#start").click()
    for page in pages:
        expect(page.locator("#launch")).to_be_enabled(timeout=20000)
        page.locator("#launch").click()
    frames=[page.frame_locator("#frame") for page in pages]
    for i,frame in enumerate(frames):
        expect(frame.locator("#game")).to_be_visible(timeout=30000)
        expect(frame.locator("#game")).to_have_attribute("data-team-size","5")
        expect(frame.locator("#game")).to_have_attribute("data-lane","vertical")
        expect(frame.locator("#game")).to_have_attribute("data-mobile-layout","no" if i==0 else "yes")
        expect(frame.locator("#verticalTargets [data-dir]")).to_have_count(4)
        expect(frame.locator("#allyStrip .squad-member")).to_have_count(5)
        expect(frame.locator("#enemyStrip .squad-member")).to_have_count(5)
        expect(frame.locator("#allyStrip .local-player")).to_have_count(1)
        expect(frame.locator("#playerName")).to_have_text("TEAM CHERRY" if i==0 else "TEAM NOVA")
        # The team HUD may now fade in before chart start to allow the full note approach.
        # Read time and visibility atomically to avoid crossing the threshold between assertions.
        opening=frame.locator("#music").evaluate("""a=>{
            const c=CHERRY_LEVELS.find(l=>l.id==='aiscream').chart;
            const saved=JSON.parse(localStorage.getItem('rpb-alpha035-dev.settings')||'{}');
            const rate=Math.min(1.5,Math.max(.85,Number(saved.speed)||1));
            const offset=(Number(saved.offset)||0)/1000;
            const threshold=Math.max(0,Math.min(CBChart.startFor(c,'easy'),c.charts.easy[0].t+offset-1.25/rate-.60));
            const bonus=document.getElementById('teamBonus'),hud=document.getElementById('hud');
            return {time:a.currentTime,threshold,hidden:getComputedStyle(bonus).visibility==='hidden'||getComputedStyle(bonus).display==='none',hudVisible:hud.classList.contains('visible')};
        }""")
        if opening["time"]<opening["threshold"]-.15:
            assert opening["hidden"] and not opening["hudVisible"],opening
        expect(frame.locator("#hud")).to_have_class(re.compile(r"\bvisible\b"),timeout=35000)
        expect(frame.locator("#teamBonus")).to_be_visible(timeout=10000)
        assert frame.locator("html").evaluate("e=>e.scrollWidth<=innerWidth+1")
        assert frame.locator("#music").evaluate("e=>!e.paused&&e.currentTime>0")
    print("PASS Spark 5v5 ten real authenticated slots, HD/Lite and original team HUD",flush=True)
    for i,(page,frame) in enumerate(zip(pages,frames)):
        page.bring_to_front()
        for attempt in range(8):
            note=frame.locator("#music").evaluate("""(a,id)=>{
                const chart=CHERRY_LEVELS.find(l=>l.id==='aiscream').chart;
                const route=CBTeam33.assignedRoute(chart.charts.easy,5,0,chart.teamSections?.easy||[],id);
                // Use a safely isolated note, not the beginning of a potentially overlapping hold.
                return route.find((n,j)=>!n.hold&&n.t>a.currentTime+1.5&&n.t<a.currentTime+55&&(j===0||route[j-1].t+(route[j-1].hold||0)<n.t-.65)&&(j===route.length-1||route[j+1].t>n.t+.35));
            }""",code)
            assert note,(i,attempt,"No isolated upcoming note")
            frame.locator("#game").focus()
            frame.locator("#music").evaluate("""(a,t)=>new Promise((resolve,reject)=>{
                const start=performance.now(),check=()=>a.currentTime>=t-.025?resolve():performance.now()-start>60000?reject(Error("Timing stalled")):setTimeout(check,8);check();
            })""",note["t"])
            if i==0:page.keyboard.press("Arrow"+note["d"].capitalize())
            else:
                box=frame.locator('[data-key="'+note["d"]+'"]:visible').first.bounding_box()
                assert box
                page.touchscreen.tap(box["x"]+box["width"]/2,box["y"]+box["height"]/2)
            try:
                expect(frame.locator("#pAcc")).to_have_text(re.compile(r"Aciertos: [1-9][0-9]*/"),timeout=3000)
                break
            except AssertionError:
                if attempt==7:raise
    # Wait for the original song to finish, without advancing the media or server clock.
    for page in pages:
        expect(page.locator("#frameOverlay")).to_be_hidden(timeout=330000)
        expect(page.locator("#rpbArenaReturn")).to_be_hidden(timeout=8500)
        expect(page.locator("#result")).to_be_visible(timeout=20000)
    for peer in peers:
        request(peer,"/scores/"+str(peer["slot"]),{"seq":1,"trace":"","final":True,"at":TS})
    for page in pages:expect(page.locator("#result")).to_have_text(re.compile(r"^Resultado final · (Empate|Cherry gana|Nova gana)$"),timeout=30000)
    assert a.locator("#result").inner_text()==b.locator("#result").inner_text()
    data=request(peers[0])
    assert len([s for s in data["scores"] if s and s["final"]])==10 if isinstance(data["scores"],list) else len(data["scores"])==10
    for times in writes:
        assert all(y-x>=1.8 for x,y in zip(times,times[1:])),times
        assert len(times)<=140,len(times)
    assert not errors,errors
    print("PASS Spark complete 5v5 song, identical casual results, ten final snapshots and bounded upload cadence",flush=True)
    for page in pages:page.locator("#leave").click()
    browser.close();api.dispose()
