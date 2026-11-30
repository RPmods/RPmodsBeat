"""Local-only integration of the Spark arena and original gameplay."""
import re
from playwright.sync_api import sync_playwright, expect
BASE="http://127.0.0.1:8000"
URL=BASE+"/dev/alpha035/spark-lab.html?rpb-emulator=1"
with sync_playwright() as p:
    browser=p.chromium.launch()
    pages=[]; errors=[]; requests=[[],[]]
    for i,(w,h) in enumerate([(1366,768),(393,873)]):
        ctx=browser.new_context(viewport={"width":w,"height":h},has_touch=i==1,is_mobile=i==1)
        page=ctx.new_page();pages.append(page)
        page.on("pageerror",lambda error:errors.append(str(error)))
        page.on("request",lambda req,i=i:requests[i].append(req.url) if req.method in ("PUT","POST") else None)
        page.goto(URL)
        page.locator("#email").fill("arena-"+("pc" if i==0 else "mobile")+"@example.invalid")
        page.locator("#password").fill("TestOnly-12345")
        page.locator("#loginSubmit").click()
        expect(page.locator("#create")).to_be_enabled(timeout=15000)
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    a,b=pages
    a.locator("#create").click()
    expect(a.locator("#roomCode")).to_have_text(re.compile(r"Código: [A-F0-9]{12}"),timeout=20000)
    code=a.locator("#roomCode").inner_text().split(": ")[1]
    b.locator("#code").fill(code);b.locator("#join").click()
    expect(a.locator("#start")).to_be_disabled()
    for page in pages:
        expect(page.locator("#prepare")).to_be_visible(timeout=20000)
        expect(page.locator("#roster .slot")).to_have_count(2)
        page.locator("#prepare").click()
    for page in pages:
        expect(page.locator("#ready")).to_be_enabled(timeout=120000)
        page.locator("#ready").click()
    expect(a.locator("#start")).to_be_enabled(timeout=20000)
    a.locator("#start").click()
    for page in pages:
        expect(page.locator("#launch")).to_be_enabled(timeout=20000)
        page.locator("#launch").click()
    frames=[page.frame_locator("#frame") for page in pages]
    for i,frame in enumerate(frames):
        expect(frame.locator("#game")).to_be_visible(timeout=30000)
        expect(frame.locator("#game")).to_have_attribute("data-lane","vertical")
        expect(frame.locator("#game")).to_have_attribute("data-mobile-layout","no" if i==0 else "yes")
        expect(frame.locator("#verticalTargets [data-dir]")).to_have_count(4)
        expect(frame.locator("#pAcc")).to_contain_text("Aciertos:")
        assert frame.locator("html").evaluate("e=>e.scrollWidth<=innerWidth+1")
        expect(frame.locator("#hud")).to_have_class(re.compile("visible"),timeout=35000)
    print("PASS Spark original gameplay in PC and mobile with direct realtime database",flush=True)
    # A temporary write failure must not stop local judging or audio.
    for i,(page,frame) in enumerate(zip(pages,frames)):
        def reject_score(route):
            if route.request.method=="PUT" and "/scores/" in route.request.url:route.abort()
            else:route.continue_()
        page.route("**/rpbSparkV1/**",reject_score)
        for attempt in range(4):
            n=frame.locator("#music").evaluate("""a=>{
                const chart=CHERRY_LEVELS.find(l=>l.id==='aiscream').chart;
                return chart.charts.easy.find((n,i,all)=>!n.hold&&n.t>a.currentTime+1&&n.t<a.currentTime+40&&(i===0||all[i-1].t+(all[i-1].hold||0)<n.t-.35));
            }""")
            assert n
            frame.locator("#game").focus()
            frame.locator("#music").evaluate("""(a,t)=>new Promise((resolve,reject)=>{
              const start=performance.now(),check=()=>a.currentTime>=t-.045?resolve():performance.now()-start>45000?reject(Error("Timing stalled")):setTimeout(check,8);check();
            })""",n["t"])
            if i==0:page.keyboard.press("Arrow"+n["d"].capitalize())
            else:
                box=frame.locator('[data-key="'+n["d"]+'"]:visible').first.bounding_box()
                assert box
                page.touchscreen.tap(box["x"]+box["width"]/2,box["y"]+box["height"]/2)
            try:
                expect(frame.locator("#pAcc")).to_have_text(re.compile(r"Aciertos: [1-9][0-9]*/"),timeout=3000)
                break
            except AssertionError:
                if attempt==3:raise
        assert frame.locator("#music").evaluate("a=>!a.paused")
        page.locator("#closeFrame").click()
        page.locator("#arenaMessageAccept").click()
        expect(page.locator("#scores")).to_contain_text(re.compile(r"Tus aciertos [1-9][0-9]*"))
        before=int(re.search(r"Tus aciertos (\d+)",page.locator("#scores").inner_text()).group(1))
        page.reload()
        page.locator("#email").fill("arena-"+("pc" if i==0 else "mobile")+"@example.invalid")
        page.locator("#password").fill("TestOnly-12345")
        page.locator("#loginSubmit").click()
        expect(page.locator("#code")).to_have_value(code,timeout=15000)
        page.locator("#join").click()
        expect(page.locator("#scores")).to_contain_text("Tus aciertos "+str(before),timeout=20000)
        page.unroute("**/rpbSparkV1/**",reject_score)
        expect(page.locator("#net")).to_contain_text("Conectado")
        print("PASS Spark checkpoint recovered after reload with score writes unavailable",i,flush=True)
    for page in pages:
        expect(page.locator("#net")).to_contain_text("Conectado")
        expect(page.locator("#scores")).not_to_have_text("Cherry 0 · Nova 0 · Tus aciertos 0")
    assert not any(":5001/" in url for row in requests for url in row)
    assert not errors,errors
    print("PASS local keyboard and touch grading despite failed score writes; no callable input requests",flush=True)
    for page in pages:page.locator("#leave").click()
    browser.close()
