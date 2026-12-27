"""Player-facing online UI at the production URL, fully intercepted.
No external Firebase requests or real accounts. Fixtures test geometry, not live networking.
"""
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect
import json, mimetypes, time
ROOT=Path(__file__).resolve().parents[2]
ORIGIN="https://rpmods.github.io"
URL=ORIGIN+"/RPmodsBeat/dev/alpha035/spark-lab.html?rpb-online=1"
CODE="ABCDEF123456"
PARTY_CODE="ABCDEF432156"
PARTY={"meta":{"host":"fixture-user"},"open":True,"members":{
    "0":{"uid":"fixture-user","name":"Veterano","char":"ruby","look":{"cloth":"winter-ruby"}},
    "1":{"uid":"fixture-raven","name":"Zombyexx","char":"zomby","look":{"cloth":"winter-zomby"}},
    "2":{"uid":"fixture-gizz","name":"Gizz","char":"guizz","look":{"cloth":"violet","hair":"peach","eyes":"aqua","accessory":"moon"}},
    "3":{"uid":"fixture-key","name":"Key","char":"neko"},
}}
ROOM={"meta":{"host":"fixture-user","size":5,"song":"aiscream","difficulty":"easy","hash":"4b09400d","durationMs":261991,"revision":"team-sync-v2","createdAt":int(time.time()*1000)},"slots":{str(i):{"uid":"fixture-user" if i==0 else "fixture-"+str(i),"ready":i%2==0,"at":int(time.time()*1000)} for i in range(10)}}
with sync_playwright() as p:
    browser=p.chromium.launch()
    for w,h in [(320,568),(360,640),(393,873),(768,1024),(844,390),(1366,768),(1920,1080)]:
        ctx=browser.new_context(viewport={"width":w,"height":h},has_touch=w<1000)
        page=ctx.new_page()
        errors=[]; unexpected=[]; profile_writes=[]; profile_record={"profile":{"name":"Veterano","char":"ruby","coins":7500,"tickets":23,"matches":12,"wins":8,"owned":["exotic-galaxy","winter-cloth-ruby"],"looks":{"ruby":{"cloth":"winter-ruby"}}},"updatedAt":1234,"redemptions":{"legacy":1}}
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.add_init_script("""window.EventSource=class extends EventTarget {constructor(){super();setTimeout(()=>this.dispatchEvent(new MessageEvent('put',{data:JSON.stringify({path:'/',data:ROOM_FIXTURE})})),10)}close(){}};""".replace("ROOM_FIXTURE",json.dumps(ROOM)))
        def route_request(route):
            url=urlparse(route.request.url)
            if url.hostname=="rpmods.github.io" and url.path=="/favicon.ico":
                route.fulfill(status=204)
            elif route.request.method=="OPTIONS" and url.hostname in ["identitytoolkit.googleapis.com","securetoken.googleapis.com","rpmodsbeat-default-rtdb.firebaseio.com"]:
                route.fulfill(status=204,headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"GET,POST,PUT,OPTIONS","Access-Control-Allow-Headers":"*"})
            elif url.hostname=="rpmods.github.io" and url.path.startswith("/RPmodsBeat/"):
                path=(ROOT/url.path.removeprefix("/RPmodsBeat/")).resolve()
                if path.is_file() and path.is_relative_to(ROOT):
                    mime=mimetypes.guess_type(str(path))[0] or "application/octet-stream"
                    if path.name=="firebase-config.js":
                        route.fulfill(content_type="application/javascript",body='window.CB_FIREBASE={projectId:"rpmodsbeat",databaseURL:"https://rpmodsbeat-default-rtdb.firebaseio.com",apiKey:"fixture-key"};')
                    else: route.fulfill(path=str(path),content_type=mime)
                else: route.abort()
            elif url.hostname=="identitytoolkit.googleapis.com" and url.path.endswith("accounts:lookup"):
                route.fulfill(json={"users":[{"emailVerified":True}]},headers={"Access-Control-Allow-Origin":"*"})
            elif url.hostname=="identitytoolkit.googleapis.com":
                route.fulfill(json={"idToken":"fixture-token","localId":"fixture-user","refreshToken":"fixture-refresh","expiresIn":"3600"},headers={"Access-Control-Allow-Origin":"*"})
            elif url.hostname=="securetoken.googleapis.com":
                route.fulfill(json={"id_token":"fixture-token","user_id":"fixture-user","refresh_token":"fixture-refresh","expires_in":"3600"},headers={"Access-Control-Allow-Origin":"*"})
            elif url.hostname=="rpmodsbeat-default-rtdb.firebaseio.com":
                if url.path=="/users/fixture-user.json" and route.request.method=="PUT":
                    assert route.request.headers.get("if-match")=='"fixture-etag"'
                    record=route.request.post_data_json
                    assert record["redemptions"].get("legacy")==1
                    assert all(record["redemptions"].get(k,0)>=v for k,v in profile_record["redemptions"].items())
                    profile_writes.append(record)
                    profile_record.update(record)
                codes={"/codes/fixture-gift.json":{"enabled":True,"repeatable":False,"coins":500,"tickets":10},"/codes/fixture-expired.json":{"enabled":True,"repeatable":False,"coins":99,"expiresAt":1},"/codes/fixture-disabled.json":{"enabled":False,"repeatable":False,"coins":100}}
                fixtures={f"/rpbSparkV1/{CODE}.json":ROOM,f"/rpbSparkPartyV1/{PARTY_CODE}.json":PARTY,"/users/fixture-user.json":profile_record,**codes}
                payload=fixtures.get(url.path)
                route.fulfill(body=json.dumps(payload),content_type="application/json",headers={"Access-Control-Allow-Origin":"*","Access-Control-Expose-Headers":"ETag","ETag":'"fixture-etag"'})
            else:
                unexpected.append(route.request.url);route.abort()
        page.route("**/*",route_request)
        page.goto(URL,wait_until="domcontentloaded")
        expect(page.locator("#onlineHeading")).to_have_text("Versus Arena")
        expect(page.locator("#authDialog")).to_be_hidden()
        expect(page.locator("#roomPanel")).to_be_hidden()
        expect(page.locator("#rpbPartySlots .rpb-party-seat")).to_have_count(5)
        expect(page.locator("#rpbPartySlots [data-self=yes]")).to_have_count(1)
        expect(page.locator("#rpbPartyShare")).to_be_hidden()
        page.locator("#rpbPartyCodesOpen").click()
        expect(page.locator("#rpbPartyJoinBox")).to_be_visible()
        page.locator("#rpbPartyCodesClose").click()
        expect(page.locator("#rpbPartyStart")).to_be_hidden()
        expect(page.locator("#rpbPartyLeave")).to_be_hidden()
        if w<=720: page.locator('#arenaViews [data-view="match"]').click()
        page.locator("#match").click()
        expect(page.locator("#authWarning")).to_be_visible()
        page.locator("#warningRegister").click()
        expect(page.locator("#register")).to_be_visible()
        page.locator("#registerBack").click()
        expect(page.locator("#login")).to_be_visible()
        def geometry():
            # Measure each visible element in one DOM snapshot. Separate visibility and
            # bounding-box RPCs can race live roster updates, even on a correct layout.
            report=page.evaluate("""() => {
                const rect=e=>{const b=e.getBoundingClientRect();return {x:b.x,y:b.y,width:b.width,height:b.height}};
                const visible=e=>e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden';
                const selectors=["#rpbParty","#rpbPartyJoinBox","#rpbPartyInput","#rpbPartyCreate","#rpbPartyFriends","#rpbPartyInvites","#setupPanel","#roomPanel","#loginSubmit","#roomCode","#copyRoomCode","#roster .team","#roster .slot","#match","#create","#join"];
                return {width:document.documentElement.scrollWidth,inner:innerWidth,
                    boxes:selectors.flatMap(s=>Array.from(document.querySelectorAll(s)).filter(visible).map(e=>({selector:s,...rect(e)}))),
                    panels:["#setupPanel","#roomPanel"].map(s=>document.querySelector(s)).filter(visible).map(rect)};
            }""")
            assert report["width"]<=report["inner"]+1,(w,h,"horizontal overflow")
            for b in report["boxes"]:
                assert b["width"]>0 and b["height"]>0 and b["x"]>=-1 and b["x"]+b["width"]<=w+1,(w,h,b)
            if len(report["panels"])==2:
                a,b=report["panels"]
                assert a["x"]+a["width"]<=b["x"]+1 or a["y"]+a["height"]<=b["y"]+1,(w,h,a,b)
        geometry()
        page.locator("#email").fill("fixture@example.invalid")
        page.locator("#password").fill("fixture-only")
        page.locator("#loginSubmit").click()
        expect(page.locator("#status")).to_have_text("Listo para jugar")
        page.reload(wait_until="domcontentloaded")
        expect(page.locator("#status")).to_have_text("Listo para jugar")
        expect(page.locator("#authDialog")).to_be_hidden()
        expect(page.locator("#signOut")).not_to_have_attribute("hidden","")
        expect(page.locator("#rpbPartySlots [data-self=yes] strong")).to_have_text("Veterano")
        expect(page.locator("#rpbPartySlots [data-self=yes] canvas.costume-canvas")).to_be_visible()
        assert page.evaluate("performance.getEntriesByType('resource').some(e=>e.name.includes('/assets/skins/winter/ruby.webp'))")
        geometry()
        # Public and private controls are deliberately mutually exclusive.
        if w<=720: page.locator('#arenaViews [data-view="match"]').click()
        expect(page.locator("#arenaModes [data-mode=public]")).to_have_attribute("aria-pressed","true")
        expect(page.locator("#code")).to_be_hidden()
        expect(page.locator("#match")).to_be_visible()
        page.locator("#arenaModes [data-mode=private]").click()
        expect(page.locator("#arenaModes [data-mode=private]")).to_have_attribute("aria-pressed","true")
        expect(page.locator("#match")).to_be_hidden()
        expect(page.locator("#code")).to_be_hidden()
        page.locator("#arenaJoinArea summary").click()
        expect(page.locator("#code")).to_be_visible()
        expect(page.locator("#create")).to_be_visible()
        geometry()
        if w==393:
            page.evaluate("(code)=>sessionStorage.setItem('rpb-alpha035-dev.spark.fixture-user',JSON.stringify({id:code,slot:0,hash:'4b09400d',start:0,trace:'',expires:Date.now()+600000}))",CODE)
            page.reload(wait_until="domcontentloaded")
            expect(page.locator("#status")).to_have_text("Listo para jugar")
            expect(page.locator("#arenaModes [data-mode=private]")).to_have_attribute("aria-pressed","true")
            expect(page.locator("#code")).to_be_visible()
            expect(page.locator("#code")).to_have_value(CODE)
            expect(page.locator("#notice")).to_contain_text("recuperar tu sala anterior")
            print("PASS saved room recovery opens private join controls",flush=True)
        page.locator("#code").fill(CODE)
        page.locator("#join").click()
        expect(page.locator("#roster .slot")).to_have_count(10)
        expect(page.locator("#net")).to_have_text("Conectado")
        expect(page.locator("#roomSetup")).to_be_hidden()
        expect(page.locator("#copyRoomCode")).to_be_visible()
        expect(page.locator("#roster .slot:visible")).to_have_count(10)
        # Name fetches and the 200ms render loop must preserve all existing slots.
        page.evaluate("window.__rpbSlots=Array.from(document.querySelectorAll('#roster .slot'))")
        page.wait_for_timeout(450)
        assert page.evaluate("window.__rpbSlots.length===10 && window.__rpbSlots.every((e,i)=>e.isConnected&&e===document.querySelectorAll('#roster .slot')[i])"),(w,h,"roster nodes replaced during updates")
        expect(page.locator("#roster .slot:visible")).to_have_count(10)
        geometry()
        assert not any(t in page.locator("main").inner_text().lower() for t in ["escrituras","evaluación local","cuenta de prueba","experimental"]),(w,h,page.locator("main").inner_text())
        assert not errors,errors
        assert not unexpected,unexpected
        print("PASS mocked production UI login and 5v5 roster",w,h,flush=True)
        if w==1366:
            # The same authenticated identity must appear in the real public Profile.
            page.evaluate("sessionStorage.setItem('rpb.resonance.return','1')")
            # Clear the fixture in the destination because the Arena being left
            # can write its final checkpoint during pagehide.
            page.add_init_script("""if (window === parent &&
                location.pathname === '/RPmodsBeat/index.html' &&
                new URLSearchParams(location.search).get('resume') === 'lobby') {
                sessionStorage.removeItem('rpb-alpha035-dev.spark.fixture-user');
            }""")
            page.goto(ORIGIN+"/RPmodsBeat/index.html?resume=lobby",wait_until="domcontentloaded")
            expect(page.locator("#boot")).to_have_class(__import__("re").compile("hidden"))
            page.locator('.sidebar [data-page="profile"]').last.click()
            expect(page.locator("#accountOpen")).to_have_text("Mi cuenta",timeout=20000)
            page.locator("#accountOpen").click()
            expect(page.locator("#accountSigned")).to_be_visible()
            expect(page.locator("#accountUID")).to_have_text("fixture-user")
            expect(page.locator("#headerName")).to_have_text("Veterano")
            assert page.evaluate("CBGame.profile().coins")==7500
            assert page.evaluate("CBGame.profile().tickets")==23
            assert page.evaluate("CBGame.profile().owned.includes('exotic-galaxy')")
            assert not profile_writes, "Login must never replace an existing cloud profile"
            page.evaluate("RPBAccountProfile.save({...CBGame.profile(),matches:13})")
            expect(page.locator("#cloudState")).to_have_text("Progreso de cuenta sincronizado",timeout=15000)
            assert len(profile_writes)==1 and profile_record["profile"]["matches"]==13
            assert profile_record["profile"]["coins"]==7500 and profile_record["redemptions"]=={"legacy":1}
            page.locator("#accountClose").click()
            page.locator("#headerName").click()
            page.locator("#tempoProfile").get_by_role("button",name="Cerrar sesión").click()
            expect(page.locator("#accountOpen")).to_have_text("Iniciar sesión")
            page.locator("#accountOpen").click()
            page.locator("#accountMenu [data-auth-view='login']").click()
            expect(page.locator("#accountLoginView")).to_be_visible()
            page.locator("#accountMail").fill("fixture@example.invalid")
            page.locator("#accountPass").fill("fixture-only")
            page.locator("#accountLogin").click()
            expect(page.locator("#accountDialog")).to_be_hidden(timeout=20000)
            expect(page.locator("#accountOpen")).to_have_text("Mi cuenta")
            page.locator("#accountOpen").click()
            expect(page.locator("#accountSigned")).to_be_visible(timeout=20000)
            assert page.url.startswith(ORIGIN+"/RPmodsBeat/index.html")
            page.locator("#accountClose").click()
            page.locator("#settingsBtn").click()
            page.locator('[data-settings="redeem"]').click()
            def redeem_code(code,expected):
                page.locator("#redeemInput").fill(code)
                page.locator("#redeemBtn").click()
                expect(page.locator("#redeemStatus")).to_contain_text(expected,timeout=15000)
                expect(page.locator("#redeemBtn")).to_be_enabled()
            before=len(profile_writes)
            redeem_code("  FIXTURE-GIFT  ","Canje sincronizado")
            assert len(profile_writes)==before+1
            assert profile_record["redemptions"]=={"legacy":1,"fixture-gift":1}
            assert profile_record["profile"]["coins"]==8000 and profile_record["profile"]["tickets"]==33
            assert page.evaluate("CBGame.profile().coins===8000 && CBGame.profile().tickets===33")
            redeem_code("fixture-gift","Código ya utilizado")
            redeem_code("fixture-expired","Código no disponible")
            redeem_code("fixture-disabled","Código no disponible")
            redeem_code("fixture-missing","Código no disponible")
            assert len(profile_writes)==before+1
            page.evaluate("document.getElementById('settings').close()")
            print("PASS account code redemption, duplicate and invalid codes, existing history and ETag",flush=True)
            page.locator('.sidebar [data-page="versus"]').last.click()
            arena=page.frame_locator("#rpbVersusFrame")
            expect(arena.locator('#arenaModes [data-mode="public"]')).to_have_attribute("aria-pressed","true")
            expect(page.locator("#rpbPrivateEntry")).to_be_hidden()
            expect(page.locator("#rpbTraining > summary")).to_be_visible()
            expect(arena.locator("#onlineBack")).to_be_hidden()
            arena.locator('#arenaModes [data-mode="private"]').click()
            expect(arena.locator('#arenaModes [data-mode="private"]')).to_have_attribute("aria-pressed","true")
            expect(arena.locator("#arenaJoinArea")).to_be_visible()
            expect(arena.locator("#code")).to_be_hidden()
            arena.locator("#arenaJoinArea summary").click()
            expect(arena.locator("#code")).to_be_visible()
            expect(arena.locator(".arena-inline-title")).to_be_hidden()
            expect(arena.locator(".arena-banner")).to_be_hidden()
            expect(page.locator("#versus #rpbVersusOverlay")).to_be_visible()
            assert page.locator("#rpbVersusOverlay").evaluate("panel=>getComputedStyle(panel).position!=='fixed'")
            expect(arena.locator("#rpbPartyCreatePrivate")).to_be_visible()

            expect(arena.locator("#match")).to_be_hidden()
            arena.locator('#arenaModes [data-mode="public"]').click()
            expect(arena.locator("#status")).to_have_text("Listo para jugar",timeout=20000)
            expect(arena.locator("#authDialog")).to_be_hidden()
            assert arena.locator("#arenaSocialOpen").evaluate("button=>{button.click();return document.querySelector('#arenaSocial').getAnimations().some(a=>a.playState==='running')}")
            expect(arena.locator("#arenaSocial")).to_be_visible()
            expect(arena.locator("#arenaSocialOpen")).to_have_attribute("aria-expanded","true")
            arena.locator('#arenaSocialTabs [data-tab="add"]').click()
            expect(arena.locator("#arenaFriendForm")).to_be_visible()
            assert arena.locator("#arenaFriendForm").evaluate("form=>form.querySelector('input').getBoundingClientRect().bottom<form.querySelector('button').getBoundingClientRect().top")
            arena.locator("#arenaSocialClose").click()
            expect(arena.locator("#arenaSocial")).to_be_hidden()
            page.locator('.sidebar [data-page="home"]').last.click()
            expect(page.locator("#rpbVersusOverlay")).to_be_hidden()
            page.locator('.sidebar [data-page="versus"]').last.click()
            expect(arena.locator("#status")).to_have_text("Listo para jugar",timeout=20000)
            expect(page.locator("#boot")).to_have_class(__import__("re").compile("hidden"))
            print("PASS shared RPmods ID across actual Profile and Versus",flush=True)
        if w in (393,1366):
            page.evaluate("(id)=>sessionStorage.setItem('rpb.spark.party.v1',JSON.stringify({id,uid:'fixture-user'}))",PARTY_CODE)
            page.goto(URL,wait_until="domcontentloaded")
            if w<=720: page.locator('#arenaViews [data-view="party"]').click()
            seats=page.locator("#rpbPartySlots .rpb-party-seat")
            expect(seats.locator("strong")).to_have_text(["Veterano","Zombyexx","Gizz","Key","Plaza libre"])
            for i in range(3):
                avatar=seats.nth(i).locator("canvas.costume-canvas")
                expect(avatar).to_be_visible()
                assert avatar.evaluate("""c=>{
                    const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
                    return pixels.some((value,i)=>i%4===3&&value>0);
                }""")
            legacy_art=seats.nth(3).locator(".rpb-party-avatar")
            assert legacy_art.evaluate("e=>getComputedStyle(e).backgroundImage.includes('/assets/rig/neko/base.png')")
            # Dye the base texture; the retired cloth overlay must not be requested.
            expect(seats.nth(2).locator(".rpb-party-avatar")).to_have_attribute("data-costume","violet")
            for asset in ["skins/winter/zomby.webp","rig/guizz/base.png","rig/guizz/hair-peach.png","rig/guizz/eyes-aqua.png","ui/moon.svg"]:
                assert page.evaluate("asset=>performance.getEntriesByType('resource').some(e=>e.name.includes('/assets/'+asset))",asset),asset
            assert not page.evaluate("performance.getEntriesByType('resource').some(e=>e.name.includes('/assets/rig/guizz/cloth-violet'))")
            assert not errors,errors
            geometry()
            print("PASS rendered winter and tinted base outfits plus legacy party member",w,h,flush=True)
        ctx.close()
    browser.close()
