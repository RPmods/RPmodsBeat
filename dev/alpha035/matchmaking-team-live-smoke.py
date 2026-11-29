"""Real ten-account room, two full graphical clients plus eight authenticated API test clients."""
import time, re
from playwright.sync_api import sync_playwright, expect
BASE="http://127.0.0.1:8000"
AUTH="http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key"
CALL="http://127.0.0.1:5001/demo-rpb-alpha035/us-central1/matchmakingDemo"
URL=BASE+"/dev/alpha035/matchmaking-lab.html?rpb-emulator=1"
with sync_playwright() as p:
    browser=p.chromium.launch()
    api=p.request.new_context()
    errors=[];pages=[];tokens=[];media=[[],[]]
    names=["pc","mobile"]+["team-"+str(i) for i in range(1,9)]
    def call(i,action,**data):
        response=api.post(CALL,data={"data":{"action":action,**data}},headers={"Authorization":"Bearer "+tokens[i]},timeout=15000)
        assert response.ok,(i,action,response.status,response.text())
        return response.json()["result"]
    for name in names:
        response=api.post(AUTH,data={"email":"arena-"+name+"@example.invalid","password":"TestOnly-12345","returnSecureToken":True})
        assert response.ok,response.text()
        tokens.append(response.json()["idToken"])
    for i,(width,height) in enumerate([(1366,768),(393,873)]):
        ctx=browser.new_context(viewport={"width":width,"height":height},has_touch=i==1,is_mobile=i==1)
        page=ctx.new_page();pages.append(page)
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.on("request",lambda req,i=i:media[i].append(req.url) if req.url.endswith(".mp4") else None)
        page.route("**/*",lambda r:r.continue_() if r.request.url.startswith((BASE+"/","http://127.0.0.1:9099/","http://127.0.0.1:5001/")) else r.abort())
        page.goto(URL)
        page.locator("#email").fill("arena-"+names[i]+"@example.invalid")
        page.locator("#password").fill("TestOnly-12345")
        page.locator("#signIn").click()
        expect(page.locator("#join")).to_be_enabled(timeout=20000)
        page.locator("#size").select_option("5")
        page.locator("#difficulty").select_option("easy")
        page.locator("#join").click()
        expect(page.locator("#status")).to_have_text("Buscando jugadores…",timeout=15000)
    for i in range(2,10):call(i,"join",size=5,difficulty="easy")
    for page in pages:expect(page.locator("#accept")).to_be_visible(timeout=20000)
    offers=[call(i,"status")["reservation"] for i in range(10)]
    room_id=offers[0]["id"]
    assert all(o["id"]==room_id and o["required"]==10 for o in offers)
    for page in pages:page.locator("#accept").click()
    for i in range(2,10):call(i,"respond",id=room_id,accept=True)
    for page in pages:expect(page.locator("#prepareMain")).to_be_visible(timeout=20000)
    rooms=[call(i,"status")["room"] for i in range(10)]
    assert all(r["id"]==room_id and r["size"]==5 and r["required"]==10 and r["config"]==rooms[0]["config"] for r in rooms)
    assert {(r["team"],r["slot"]) for r in rooms}=={(team,slot) for team in ("cherry","nova") for slot in range(5)}
    cfg=rooms[0]["config"]
    for i in range(2,10):call(i,"loaded",id=room_id,song=cfg["song"],hash=cfg["hash"],revision=cfg["revision"])
    for page in pages:page.locator("#prepareMain").click()
    for i,page in enumerate(pages):
        expect(page.locator("#mainStatus")).to_contain_text("Gameplay principal preparado",timeout=120000)
        expect(page.locator("#mainFrameOverlay")).to_be_hidden()
        expect(page.locator("#loaded")).to_be_enabled()
        assert any(u.endswith("/"+("background.mp4" if i==0 else "background-lite.mp4")) for u in media[i]),media[i]
    assert call(2,"status")["room"]["loaded"]==8
    for page in pages:page.locator("#loaded").click()
    for page in pages:
        expect(page.locator("#launchMain")).to_be_enabled(timeout=20000)
        page.locator("#launchMain").click()
    frames=[page.frame_locator("#mainFrame") for page in pages]
    for i,frame in enumerate(frames):
        expect(frame.locator("#game")).to_be_visible(timeout=20000)
        expect(frame.locator("#game")).to_have_attribute("data-team-size","5")
        expect(frame.locator("#game")).to_have_attribute("data-lane","horizontal" if i==0 else "vertical")
        expect(frame.locator("#allyStrip .squad-member")).to_have_count(5)
        expect(frame.locator("#enemyStrip .squad-member")).to_have_count(5)
        expect(frame.locator("#allyStrip .local-player")).to_have_count(1)
        assert frame.locator("#allyStrip .local-player").evaluate("(el)=>[...el.parentElement.children].indexOf(el)")==rooms[i]["slot"]
        expect(frame.locator(".livebadge")).to_contain_text("ONLINE DEMO")
        expect(frame.locator("#skillPanel")).to_be_hidden()
        expect(frame.locator("#pauseBtn")).to_be_hidden()
        expect(frame.locator("#hud")).to_have_class(re.compile("visible"),timeout=35000)
        expect(frame.locator("#teamBonus")).to_be_visible()
        expect(frame.locator("#teamBonus")).to_contain_text("SINCRONÍA")
        assert frame.locator("html").evaluate("el=>el.scrollWidth<=innerWidth+1")
        assert frame.locator("#music").evaluate("a=>!a.paused&&a.currentTime>0")
        # Route count derives from the actual assigned chart, not the full solo chart.
        expected=frame.locator("#music").evaluate("""(a,r)=>{
          const chart=CHERRY_LEVELS.find(l=>l.id===r.config.song).chart;
          return CBTeam33.assignedRoute(chart.charts[r.config.difficulty],r.size,r.slot,chart.teamSections?.[r.config.difficulty]||[],r.id).length;
        }""",rooms[i])
        expect(frame.locator("#pAcc")).to_contain_text("/"+str(expected))
    scheduled=[call(i,"status")["room"] for i in range(10)]
    assert all(r["status"]=="scheduled" and r["loaded"]==10 and r["startAt"]==scheduled[0]["startAt"] for r in scheduled)
    assert all(x["points"]==0 for team in scheduled[0]["teamPerformance"].values() for x in team)
    print("PASS live 5v5: ten distinct authenticated slots, 10/10 barrier, original PC/mobile team HUD and canonical personal routes",flush=True)
    # Exercise one real keyboard/touch event per graphical client with the assigned route.
    for i,(page,frame) in enumerate(zip(pages,frames)):
        for attempt in range(4):
            note=frame.locator("#music").evaluate("""(a,r)=>{
              const chart=CHERRY_LEVELS.find(l=>l.id===r.config.song).chart;
              const route=CBTeam33.assignedRoute(chart.charts[r.config.difficulty],r.size,r.slot,chart.teamSections?.[r.config.difficulty]||[],r.id);
              return route.find((n,j)=>!n.hold&&n.t>a.currentTime+1&&n.t<a.currentTime+50&&(j===0||route[j-1].t+(route[j-1].hold||0)<n.t-.35));
            }""",rooms[i])
            assert note,"No upcoming isolated tap in assigned route"
            frame.locator("#game").focus()
            frame.locator("#music").evaluate("""(a,t)=>new Promise((resolve,reject)=>{
              const start=performance.now(),check=()=>a.currentTime>=t-.045?resolve():performance.now()-start>55000?reject(Error("Timing stalled")):setTimeout(check,8);check();
            })""",note["t"])
            if i==0:page.keyboard.press("Arrow"+note["d"].capitalize())
            else:
                button=frame.locator('[data-key="'+note["d"]+'"]:visible').first
                box=button.bounding_box();assert box
                page.touchscreen.tap(box["x"]+box["width"]/2,box["y"]+box["height"]/2)
            try:
                expect(frame.locator("#pAcc")).to_have_text(re.compile(r"Confirmados: [1-9][0-9]*/"),timeout=3500)
                break
            except AssertionError:
                if attempt==3:raise
        assert call(i,"status")["room"]["performance"]["hits"]>=1
    status=call(2,"status")["room"]
    assert sum(v["hits"] for team in status["teamPerformance"].values() for v in team)>=2
    assert all(0<=score["base"]<=13000 and 0<=score["bonus"]<=1500 and score["total"]==score["base"]+score["bonus"] for score in status["teamScores"].values())
    for i,frame in enumerate(frames):
        own=rooms[i]["team"];rival="nova" if own=="cherry" else "cherry"
        expect(frame.locator("#pScore")).to_have_text(re.compile(r"^0*"+str(status["teamScores"][own]["total"])+r"$"),timeout=10000)
        expect(frame.locator("#bScore")).to_have_text(re.compile(r"^0*"+str(status["teamScores"][rival]["total"])+r"$"),timeout=10000)
    print("PASS live 5v5 canonical team totals and synchronization HUD",flush=True)
    print("PASS live 5v5 original keyboard and touch input, team totals visible to other authenticated participant",flush=True)
    # Play the full original song without a seek or Admin clock adjustment.
    for page in pages:
        expect(page.locator("#mainFrameOverlay")).to_be_hidden(timeout=330000)
        expect(page.locator("#matchResult")).to_be_visible(timeout=20000)
        expect(page.locator("#resultTotals")).to_contain_text("Sincronía")
        expect(page.locator("#inputPad")).to_be_hidden()
    finals=[call(i,"status")["room"]["result"] for i in range(10)]
    assert all(result==finals[0] for result in finals)
    assert finals[0]["experimental"] and sum(v["hits"] for team in finals[0]["teams"].values() for v in team["players"])>=2
    for team in finals[0]["teams"].values():
        assert team["points"]==team["base"]+team["bonus"] and 0<=team["points"]<=14500
    assert pages[0].locator("#resultTotals").inner_text()==pages[1].locator("#resultTotals").inner_text()
    call(9,"leave")
    for page in pages:expect(page.locator("#matchResult")).to_be_visible()
    for i in range(2,9):assert call(i,"leave")["status"]=="idle"
    pages[1].locator("#leave").click()
    expect(pages[1].locator("#status")).to_have_text("Listo para buscar",timeout=20000)
    expect(pages[0].locator("#matchResult")).to_be_visible()
    pages[0].locator("#leave").click()
    expect(pages[0].locator("#status")).to_have_text("Listo para buscar",timeout=20000)
    for i in range(10):assert call(i,"status")["status"]=="idle"
    assert not errors,errors
    print("PASS full-length 5v5, identical sealed results for ten accounts and independent result exit",flush=True)
    browser.close()
    api.dispose()
