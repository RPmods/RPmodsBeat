"""Automatic room discovery, access boundaries and rollover on the Auth/RTDB emulator."""
import re, time
from playwright.sync_api import sync_playwright, expect
BASE="http://127.0.0.1:8000"
URL=BASE+"/dev/alpha035/spark-lab.html?rpb-emulator=1"
AUTH="http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key"
DB="http://127.0.0.1:9000/"
TS={".sv":"timestamp"}
with sync_playwright() as p:
    browser=p.chromium.launch()
    api=p.request.new_context()
    errors=[];pages=[];users=[]
    for i,name in enumerate(["pc","mobile","team-1","team-2","team-3","team-4"]):
        email="arena-"+name+"@example.invalid"
        res=api.post(AUTH,data={"email":email,"password":"TestOnly-12345","returnSecureToken":True})
        assert res.ok
        users.append(res.json())
        ctx=browser.new_context(viewport={"width":393 if i%2 else 1366,"height":873 if i%2 else 768},has_touch=i%2==1,is_mobile=i%2==1)
        page=ctx.new_page();pages.append(page)
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.goto(URL)
        page.locator("#email").fill(email)
        page.locator("#password").fill("TestOnly-12345")
        page.locator("#login button").click()
        expect(page.locator("#match")).to_be_enabled(timeout=15000)
        page.locator("#size").select_option("2")
    def call(i,path,method="GET",body=None,ok=True):
        auth="" if i is None else "&auth="+users[i]["idToken"]
        url=DB+path+".json?ns=demo-rpb-alpha035-default-rtdb"+auth
        res=api.fetch(url,method=method,**({} if body is None else {"data":body}))
        assert res.ok==ok,(method,path,res.status,res.text())
        return res.json()
    def code(page):
        expect(page.locator("#roomCode")).to_have_text(re.compile(r"Código: [A-F0-9]{12}"),timeout=25000)
        return page.locator("#roomCode").inner_text().split(": ")[1]
    # Four overlapping search requests must converge on the same 2v2 room.
    for page in pages[:4]:page.locator("#match").click()
    codes=[code(page) for page in pages[:4]]
    assert len(set(codes))==1,codes
    room_id=codes[0];root="rpbSparkV1/"+room_id;bucket="rpbSparkQueueV1/2_aiscream_easy"
    room=call(0,root);slots=room["slots"]
    members=list(slots.values()) if isinstance(slots,dict) else slots
    assert len(members)==4 and {s["uid"] for s in members}=={u["localId"] for u in users[:4]}
    assert call(0,bucket)==room_id
    for page in pages[:4]:
        expect(page.locator("#roster .slot")).to_have_count(4)
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    call(None,bucket,ok=False)
    call(0,"rpbSparkQueueV1",ok=False)
    call(0,"rpbSparkV1",ok=False)
    host=next(i for i,u in enumerate(users) if u["localId"]==room["meta"]["host"])
    outsider=next(i for i in range(4) if i!=host)
    call(outsider,root+"/slots/0","PUT",{"uid":users[outsider]["localId"],"ready":True,"at":TS},False)
    call(host,root+"/start","PUT",TS,False)
    call(outsider,root+"/start","PUT",TS,False)
    call(outsider,root+"/scores/0","PUT",{"seq":1,"trace":"p","final":False,"at":TS},False)
    call(host,"rpbSparkQueueV1/5_nakano_hard","PUT",room_id,False)
    print("PASS Spark concurrent 2v2 search, unique slots, no directory enumeration, owner and readiness rules",flush=True)
    # A full room must not block later players; a cancelled host room must not leave a permanent queue lock.
    pages[4].locator("#match").click()
    second=code(pages[4])
    assert second!=room_id and call(4,bucket)==second
    pages[4].locator("#leave").click()
    expect(pages[4].locator("#status")).to_have_text("Listo para jugar",timeout=15000)
    pages[5].locator("#match").click()
    third=code(pages[5])
    assert third not in (room_id,second) and call(5,bucket)==third
    call(5,bucket,"PUT",room_id,False)
    third_root="rpbSparkV1/"+third
    call(5,third_root+"/slots/1","PUT",{"uid":users[5]["localId"],"ready":True,"at":TS},False)
    # A reconnect before scheduled start must reset an old readiness confirmation.
    call(5,third_root+"/slots/0","PUT",{"uid":users[5]["localId"],"ready":True,"at":TS})
    pages[5].reload()
    pages[5].locator("#email").fill("arena-team-4@example.invalid")
    pages[5].locator("#password").fill("TestOnly-12345")
    pages[5].locator("#login button").click()
    expect(pages[5].locator("#code")).to_have_value(third,timeout=15000)
    pages[5].locator("#join").click()
    assert code(pages[5])==third
    current=call(5,third_root)["slots"]
    assert current[0 if isinstance(current,list) else "0"]["ready"] is False
    print("PASS Spark reconnect resets stale readiness before song start",flush=True)
    for page in pages[:4]:
        expect(page.locator("#roomCode")).to_contain_text(room_id)
    assert not errors,errors
    print("PASS Spark full-room rollover and cancelled-room replacement without disrupting the previous room",flush=True)
    # Direct-rule tests use the original full test room, without the gameplay UI.
    for slot,member in enumerate(members):
        i=next(j for j,u in enumerate(users) if u["localId"]==member["uid"])
        call(i,root+"/slots/"+str(slot),"PUT",{"uid":member["uid"],"ready":True,"at":TS})
    call(host,root+"/start","PUT",TS)
    call(host,root+"/slots/0","PUT",{"uid":users[host]["localId"],"ready":False,"at":TS},False)
    first={"seq":1,"trace":"p","final":False,"at":TS}
    call(host,root+"/scores/0","PUT",first,False)
    time.sleep(7.4)
    call(outsider,root+"/scores/0","PUT",first,False)
    call(host,root+"/scores/0","PUT",{**first,"trace":"999"},False)
    call(host,root+"/scores/0","PUT",{**first,"trace":"p"*2049},False)
    call(host,root+"/scores/0","PUT",{**first,"final":True},False)
    call(host,root+"/scores/0","PUT",first)
    call(host,root+"/scores/0","PUT",{**first,"seq":2,"trace":"pg"},False)
    time.sleep(1.7)
    call(host,root+"/scores/0","PUT",{**first,"seq":3,"trace":"pg"},False)
    call(host,root+"/scores/0","PUT",{**first,"seq":2,"trace":"pg"})
    time.sleep(1.7)
    call(host,root+"/scores/0","PUT",{**first,"seq":3,"trace":"p"},False)
    call(host,root,"DELETE",ok=False)
    call(host,"rpbSecure/users/"+users[host]["localId"],"PUT",{"balance":99999},False)
    print("PASS Spark score ownership, allowed alphabet/length, minimum cadence, sequential writes, final time and wallet isolation",flush=True)
    browser.close();api.dispose()
