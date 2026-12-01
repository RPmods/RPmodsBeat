"""Local-only integration of the Spark arena and original gameplay."""
import re
from playwright.sync_api import sync_playwright, expect
BASE="http://127.0.0.1:8000"
URL=BASE+"/dev/alpha035/spark-lab.html?rpb-emulator=1&rpb-auto=1"
with sync_playwright() as p:
    browser=p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    pages=[]; errors=[]; requests=[[],[]]
    for i,(w,h) in enumerate([(1366,768),(393,873)]):
        ctx=browser.new_context(viewport={"width":w,"height":h},has_touch=i==1,is_mobile=i==1)
        ctx.add_init_script("""(() => {
            window.rpbPreludeProbe={seen:false,early:[],starts:[]};
            document.addEventListener('DOMContentLoaded',()=>{
                const title=document.querySelector('#intro'),a=document.querySelector('#music'),v=document.querySelector('#bg');
                if(!title||!a||!v)return;
                const probe=window.rpbPreludeProbe;
                function check(){
                    if(title.classList.contains('local-prelude')&&title.classList.contains('visible')){
                        probe.seen=true;
                        if(!a.paused||!v.paused||a.currentTime>.05||v.currentTime>.05)probe.early.push('media advanced during title');
                    }
                }
                new MutationObserver(check).observe(title,{attributes:true,attributeFilter:['class']});
                for(const media of [a,v])media.addEventListener('playing',()=>{
                    if(media===a&&a.muted&&!probe.seen)return; // silent browser authorization, before the title
                    const visible=title.classList.contains('visible'),opacity=Number(getComputedStyle(title).opacity);
                    probe.starts.push({id:media.id,visible,opacity});
                    if(visible||opacity!==0)probe.early.push('playing while title visible');
                });
                for(const media of [a,v])media.addEventListener('timeupdate',check);
            });
        })()""")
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
    expect(a.locator("#start")).to_be_disabled()
    expect(a.locator("#prepare")).to_be_hidden()
    expect(a.locator("#frame")).not_to_have_attribute("src",re.compile(".+"))
    b.locator("#code").fill(code);b.locator("#join").click()
    for page in pages:
        expect(page.locator("#roster .slot[data-occupied=yes]")).to_have_count(2)
        expect(page.locator("#prepare")).to_be_hidden()
        expect(page.locator("#ready")).to_be_hidden()
        expect(page.locator("#frame")).not_to_have_attribute("src",re.compile(".+"))
    expect(a.locator("#start")).to_be_enabled(timeout=20000)
    a.locator("#start").click()
    for page in pages:
        expect(page.locator("#roster .slot[data-ready=yes]")).to_have_count(2,timeout=150000)
        expect(page.locator("#frameOverlay")).to_be_visible(timeout=30000)
    frames=[page.frame_locator("#frame") for page in pages]
    for i,frame in enumerate(frames):
        expect(frame.locator("#game")).to_be_visible(timeout=30000)
        expect(frame.locator("#game")).to_have_attribute("data-lane","vertical")
        expect(frame.locator("#game")).to_have_attribute("data-mobile-layout","no" if i==0 else "yes")
        expect(frame.locator("#verticalTargets [data-dir]")).to_have_count(4)
        expect(frame.locator("#pAcc")).to_contain_text("Aciertos:")
        assert frame.locator("html").evaluate("e=>e.scrollWidth<=innerWidth+1")
        expect(frame.locator("#hud")).to_have_class(re.compile("visible"),timeout=35000)
        probe=frame.locator("html").evaluate("()=>window.rpbPreludeProbe")
        assert probe["seen"] and not probe["early"] and any(x["id"]=="music" for x in probe["starts"]),probe
    print("PASS synchronized title finishes before audible song on PC and phone",flush=True)
    print("PASS Spark original gameplay in PC and mobile with direct realtime database",flush=True)
    assert not errors,errors
    print("PASS automatic shared preparation, readiness barrier and synchronized gameplay",flush=True)
    for page in pages:page.context.close()
    # New independent 5v5 search with two humans, one deterministic song and eight virtual places.
    URL=BASE+"/dev/alpha035/spark-lab.html?rpb-emulator=1&rpb-auto=1&rpb-mixed=1"
    pages=[]
    for i,(w,h) in enumerate([(1366,768),(393,873)]):
        ctx=browser.new_context(viewport={"width":w,"height":h},has_touch=i==1,is_mobile=i==1)
        ctx.add_init_script("""(() => {
            window.rpbPreludeProbe={seen:false,early:[],starts:[]};
            document.addEventListener('DOMContentLoaded',()=>{
                const title=document.querySelector('#intro'),a=document.querySelector('#music'),v=document.querySelector('#bg');
                if(!title||!a||!v)return;
                const probe=window.rpbPreludeProbe;
                function check(){
                    if(title.classList.contains('local-prelude')&&title.classList.contains('visible')){
                        probe.seen=true;
                        if(!a.paused||!v.paused||a.currentTime>.05||v.currentTime>.05)probe.early.push('media advanced during title');
                    }
                }
                new MutationObserver(check).observe(title,{attributes:true,attributeFilter:['class']});
                for(const media of [a,v])media.addEventListener('playing',()=>{
                    if(media===a&&a.muted&&!probe.seen)return; // silent browser authorization, before the title
                    const visible=title.classList.contains('visible'),opacity=Number(getComputedStyle(title).opacity);
                    probe.starts.push({id:media.id,visible,opacity});
                    if(visible||opacity!==0)probe.early.push('playing while title visible');
                });
                for(const media of [a,v])media.addEventListener('timeupdate',check);
            });
        })()""")
        page=ctx.new_page();pages.append(page);page.on("pageerror",lambda e:errors.append(str(e)))
        page.goto(URL)
        page.locator("#email").fill("arena-"+("pc" if i==0 else "mobile")+"@example.invalid")
        page.locator("#password").fill("TestOnly-12345")
        page.locator("#loginSubmit").click()
        expect(page.locator("#match")).to_be_enabled(timeout=15000)
        page.locator("#size").select_option("5")
    a,b=pages
    for page in pages:
        page.evaluate("""() => {
            const overlay=document.querySelector('#frameOverlay');
            window.rpbFrameVisibility=[];
            new MutationObserver(records=>{
                // Use the next mutation's old state to reconstruct each transition,
                // including a hide/show within the same observer delivery.
                for(let i=0;i<records.length;i++){
                    const before=records[i].oldValue!==null;
                    const after=i+1<records.length?records[i+1].oldValue!==null:overlay.hidden;
                    if(before!==after)rpbFrameVisibility.push({hidden:after,phase:overlay.dataset.phase});
                }
            }).observe(overlay,{attributes:true,attributeFilter:['hidden'],attributeOldValue:true});
        }""")
    a.locator("#match").click();b.locator("#match").click()
    for page in pages:
        expect(page.locator("#roster .slot[data-occupied=yes]")).to_have_count(2,timeout=15000)
        expect(page.locator("#roster .slot[data-cpu=yes]")).to_have_count(8,timeout=60000)
        expect(page.locator("#frameOverlay")).to_be_visible(timeout=90000)
    for frame in [page.frame_locator("#frame") for page in pages]:
        expect(frame.locator("#game")).to_be_visible(timeout=120000)
        expect(frame.locator("#game")).to_have_attribute("data-team-size","5")
    for page in pages:
        frame=page.frame_locator("#frame")
        expect(frame.locator("#rpbStudioIntro")).to_be_hidden()
        expect(frame.locator("#alphaNotice")).to_be_hidden()
        expect(frame.locator("#boot")).to_be_hidden()
        expect(frame.locator("#shell")).to_be_hidden()
        history=page.evaluate("rpbFrameVisibility")
        assert [entry["hidden"] for entry in history]==[False], ("automatic preparation hid the game frame",history)
    print("PASS continuous Casual loading and no repeated boot/menu",flush=True)
    # Use real emulator time, not a forged client clock or bypassed score rules.
    # The songs are under five minutes; the two clients finish concurrently.
    for page in pages:
        frame=page.frame_locator("#frame")
        expect(frame.locator("#teamReview")).to_be_visible(timeout=320000)
        expect(frame.locator("#teamReview .cin-player")).to_have_count(10)
    for page in pages:
        frame=page.frame_locator("#frame")
        expect(frame.locator("#winnerStage")).to_be_visible(timeout=25000)
        expect(frame.locator("#teamWinner .podium-member")).to_have_count(10)
        expect(frame.locator("#resultMode")).to_contain_text("VERSUS ONLINE")
        expect(frame.locator("#rewardText")).to_contain_text(re.compile(r"Resultados sincronizados|Confirmaciones recibidas"))
        expect(page.locator("#frameOverlay")).to_be_visible()
        history=page.evaluate("rpbFrameVisibility")
        assert [entry["hidden"] for entry in history]==[False], ("frame interrupted before results",history)
    for page in pages:
        page.frame_locator("#frame").locator("#againBtn").click()
        expect(page.locator("#frameOverlay")).to_be_hidden()
        history=page.evaluate("rpbFrameVisibility")
        assert [entry["hidden"] for entry in history]==[False,True], ("unexpected exit transitions",history)
    print("PASS Casual 5v5 final replay, podium and return to arena on both devices",flush=True)
    assert not errors,errors
    print("PASS two human clients, eight virtual slots, expert public 5v5, automatic synchronized start",flush=True)
    browser.close()
