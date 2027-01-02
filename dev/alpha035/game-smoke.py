"""Chromium smoke test of the real experimental game (not just lab).
No production Firebase requests; uses existing game assets on localhost.
Run with a checkout served over HTTP. Does not prove hardware FPS or full-song scores.
"""
import sys, os
import re
from playwright.sync_api import sync_playwright, expect
BASE=(sys.argv[1] if len(sys.argv)>1 else "http://127.0.0.1:8000").rstrip("/")
SIZES=[(360,640,"mobile"),(393,873,"mobile"),(1366,768,"pc"),(1920,1080,"pc")]
SHARD=os.environ.get("RPB_GAME_SMOKE_SHARD","all")
if SHARD not in ("all","mobile","pc"): raise ValueError("Invalid game smoke shard: "+SHARD)
SIZES=[s for s in SIZES if SHARD=="all" or s[2]==SHARD]
with sync_playwright() as p:
    browser=p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
    for width,height,device in SIZES:
        ctx=browser.new_context(viewport={"width":width,"height":height},is_mobile=device=="mobile",has_touch=device=="mobile",device_scale_factor=2)
        page=ctx.new_page()
        page.set_default_timeout(15000)
        errors=[]; external=[]; media_requests=[]; cover_requests=[]
        page.on("pageerror",lambda e: errors.append(str(e)))
        def route_request(route):
            url=route.request.url
            if url.startswith(BASE+"/"):
                if url.split("?")[0].endswith(".mp4"): media_requests.append(url.split("?")[0])
                if url.split("?")[0].endswith("/cover.jpg"): cover_requests.append(url)
                route.continue_()
            else:
                external.append(url)
                route.abort()
        page.route("**/*",route_request)
        ctx.add_init_script("""if(location.origin.startsWith('http://')){for(const k of ['cherrybeat04.profile','cherrybeat03.profile','cherrybeat02.profile','cherrybeat.profile','cherrybeat04.settings']){if(localStorage.getItem(k)===null)localStorage.setItem(k,JSON.stringify({releaseProbe:k,matches:42}));}}""")
        ctx.add_init_script("""(() => {
            window.rpbStartupScenes=[];
            const visible=e=>e&&!e.hidden&&getComputedStyle(e).visibility!=='hidden';
            new MutationObserver(changes=>{
                const intro=changes.find(change=>change.target.id==='rpbStudioIntro')?.target;
                if(!intro)return;
                if(changes.some(change=>change.attributeName==='data-leaving')){
                    const button=document.getElementById('alphaNoticeContinue');
                    window.rpbNoticeHandoff={disabled:button.disabled,inert:button.closest('#alphaNotice').inert};
                    return;
                }
                rpbStartupScenes.push({
                    scene:intro.dataset.scene, intro:visible(intro),
                    titles:intro.querySelectorAll('.rpb-intro-scene[aria-hidden=false]').length,
                    notice:visible(document.getElementById('alphaNotice')),
                    boot:visible(document.getElementById('boot'))
                });
            }).observe(document,{attributes:true,subtree:true,attributeFilter:['data-scene','data-leaving']});
        })();""")
        page.goto(BASE+"/",wait_until="domcontentloaded")
        page.wait_for_function("!!window.CBGame && !!window.RPBProgress && !!window.RPBGacha",polling=80,timeout=30000)
        assert page.evaluate("window.RPB_DEV_MODE && !CBOnline.configured && !CBOnline.active")
        expect(page.locator("#rpbOnlineDemoEntry")).to_be_hidden()
        expect(page.locator("#rpbIntroSkip")).to_have_count(0)
        page.wait_for_function("rpbStartupScenes.some(frame=>frame.scene==='games')")
        centers=page.evaluate("""()=>{
            const rect=el=>el.getBoundingClientRect();
            const center=b=>[b.x+b.width/2,b.y+b.height/2];
            const rings=[...document.querySelectorAll('.rpb-intro-aperture i')];
            const frame=document.querySelector('.rpb-intro-games .liveLogo');
            return {
                viewport:[innerWidth/2,innerHeight/2],
                rings:rings.map(el=>center(rect(el))),
                frame:center(rect(frame)), icon:center(rect(frame.querySelector('img')))
            };
        }""")
        for scene,name in [('projects','RodrigoRPmods'),('studio','RPmods Games')]:
            word=page.locator('.rpb-intro-'+scene+' strong')
            expect(word).to_have_attribute('aria-label',name)
            expect(word).to_have_text(name)
            glyphs=word.locator('.rpb-glyph[aria-hidden=true]')
            assert ''.join(glyphs.all_text_contents())==name.replace(' ','')
            assert glyphs.evaluate_all("els=>els.every((el,i)=>Number(el.style.getPropertyValue('--beat'))===i)")
        assert len(centers['rings'])==3
        for ring in centers['rings']:
            assert max(abs(a-b) for a,b in zip(ring,centers['viewport']))<1,centers
        assert max(abs(a-b) for a,b in zip(centers['frame'],centers['icon']))<1,centers
        intro_frames=[x for x in page.evaluate("rpbStartupScenes") if x["scene"] in ["projects","interlude","studio","portal","games"]]
        assert [x["scene"] for x in intro_frames]==["projects","interlude","studio","portal","games"],intro_frames
        assert [x["titles"] for x in intro_frames]==[1,0,1,0,1],intro_frames
        assert all(x["intro"] and not x["notice"] and not x["boot"] for x in intro_frames),intro_frames
        assert page.locator(".rpb-intro-art img").evaluate("(img) => img.complete && img.naturalWidth >= 768")
        assert page.locator("#rpbStudioIntro").evaluate("e=>e.style.getPropertyValue('--intro-duration')")==("14140ms" if device=="pc" else "10710ms")
        expect(page.locator("#rpbStudioIntro")).to_be_hidden(timeout=18000)
        assert page.evaluate("rpbNoticeHandoff")=={"disabled":True,"inert":True}
        expect(page.locator("#rpbInitialLoad")).to_be_visible(timeout=5000)
        page.wait_for_function("""()=> {
            const img=document.querySelector('#rpbInitialLoad .rpb-wizz-loading img');
            return img?.src.includes('/assets/ui/loading/wizz/') && img.naturalWidth===384;
        }""",timeout=6000)
        assert page.evaluate("""()=>{
            const r=sel=>document.querySelector(sel).getBoundingClientRect();
            const wizz=r('#rpbInitialLoad .rpb-wizz-loading'),cards=r('#rpbInitialLoad .rpb-resource-grid'),bar=r('#rpbInitialProgress');
            return wizz.height>=65 && wizz.bottom<=cards.top && cards.bottom<=bar.top;
        }"""),"Wizz, cards and bar overlap or are out of order"
        for selector in ["#rpbInitialLoad .rpb-resource-grid","#rpbInitialProgress","#rpbInitialDetail"]:
            b=page.locator(selector).bounding_box()
            assert b and b["x"]>=-1 and b["y"]>=-1 and b["x"]+b["width"]<=width+1 and b["y"]+b["height"]<=height+1,(selector,device,b)
        expect(page.locator("#rpbInitialLoad")).to_be_hidden(timeout=40000)
        expect(page.locator("html")).to_have_attribute("data-rpb-preflight","ready")
        assert media_requests and all(u.endswith("/background-lite.mp4") or u.endswith("/assets/tutorial/background.mp4") for u in media_requests),media_requests
        assert any("/assets/tutorial/background.mp4" in u for u in media_requests),media_requests
        assert not any("/assets/tutorial/background-lite.mp4" in u for u in media_requests),media_requests
        expect(page.locator("#rpbInitialTutorial")).to_have_text("10 / 10")
        assert "MB" in page.locator("#rpbInitialDetail").text_content()
        assert "Música" in page.locator("#rpbInitialDetail").text_content()
        expect(page.locator("#rpbInitialCovers")).to_have_text("8 / 8")
        covers=page.evaluate("""async()=>{const status=await RPBMediaCache.status();return status.files.filter(f=>f.path.endsWith("/cover.jpg")).map(f=>f.path)}""")
        assert len(covers)==8,covers
        assert len(cover_requests)==8 and all("rpbMedia=" in u for u in cover_requests),cover_requests
        # The eight normal songs use versioned cached JPEGs in both catalogs.
        # Synth Wars is solo-only and uses the existing event WebP, not a preflight cover.
        page.wait_for_function("""()=>{
            const shared=[...document.querySelectorAll('#soloTracks [data-song]:not([data-song="synth-wars"]):not([data-song="virtual-love-privet-privet-2009-tanin-jazz"]) img,#versusTracks img')];
            const event=document.querySelector('#soloTracks [data-song="synth-wars"] img');
            const single=document.querySelector('#soloTracks [data-song="virtual-love-privet-privet-2009-tanin-jazz"] img');
            return single?.complete&&single.naturalWidth===800&&shared.length===16&&shared.every(i=>i.src.startsWith('blob:')&&i.complete&&i.naturalWidth>0)
                &&event?.complete&&event.naturalWidth>0
                &&new URL(event.src).pathname.endsWith('/assets/levels/synth-wars/Synth-Wars.webp');
        }""",timeout=15000)
        assert page.evaluate("""()=>{
            const covers=scope=>new Map([...document.querySelectorAll(scope+' [data-song]')].map(b=>[b.dataset.song,b.querySelector('img')?.src]));
            const solo=covers('#soloTracks'),versus=covers('#versusTracks');
            return solo.size===10&&versus.size===8&&solo.has('virtual-love-privet-privet-2009-tanin-jazz')&&!versus.has('virtual-love-privet-privet-2009-tanin-jazz')&&solo.has('synth-wars')&&!versus.has('synth-wars')
                &&[...versus].every(([id,src])=>src?.startsWith('blob:')&&solo.get(id)===src);
        }"""),"Expected eight shared versioned covers and two Solo exclusives"
        print("PASS eight versioned shared covers and decoded Solo-only Synth Wars artwork",device,flush=True)
        expect(page.locator("#rpbTutorialOffer")).to_be_hidden()
        expect(page.locator("#alphaNoticeContinue")).to_be_enabled()
        expect(page.locator("#alphaNotice")).to_be_visible()
        tip=page.locator("#rpbFullscreenKeys")
        if device=="pc":
            expect(tip).to_contain_text("F11")
            if width==1366:
                fullscreen=page.locator("#rpbStartupFullscreen")
                expect(fullscreen).to_be_enabled()
                fullscreen.click()
                page.wait_for_function("!!document.fullscreenElement")
                expect(fullscreen).to_have_attribute("aria-pressed","true")
                fullscreen.click()
                page.wait_for_function("!document.fullscreenElement")
        else:
            expect(tip).to_contain_text("Atrás")
        page.locator("#alphaNoticeContinue").click()
        assert page.locator('#deviceChooser').is_hidden() and page.locator('html').get_attribute('data-device')==device
        expect(page.locator("#bootStart")).to_be_visible()
        expect(page.locator("#bootLoad")).to_be_hidden()
        expect(page.locator("#boot .rpb-wizz-loading")).to_be_hidden()
        page.evaluate("""() => {
            window.__rpbMusicStart=null;
            window.__rpbLobbyShown=null;
            const play=CBLobby.play;
            CBLobby.play=()=>{window.__rpbMusicStart??=performance.now();return play()};
            const overlay=document.querySelector('#boot');
            const lobbyObserver=new MutationObserver(()=>{
                if(!overlay.classList.contains('hidden'))return;
                window.__rpbLobbyShown=performance.now();
                lobbyObserver.disconnect();
            });
            lobbyObserver.observe(overlay,{attributes:true,attributeFilter:['class']});
            const progress=document.querySelector('#bootProgress');
            const observer=new MutationObserver(()=>{
                if(!progress.getClientRects().length)return;
                window.__rpbBootBox=progress.getBoundingClientRect().toJSON();
                observer.disconnect();
            });
            observer.observe(document.querySelector('#boot'),{subtree:true,attributes:true});
        }""")
        page.locator("#bootStart").click()
        page.wait_for_function("!!window.__rpbBootBox",polling=80)
        expect(page.locator("#bootLoad .rpb-loading-heading")).to_be_visible()
        expect(page.locator("#boot .rpb-wizz-loading")).to_have_attribute("data-message","0")
        progress=page.evaluate("window.__rpbBootBox")
        assert progress and progress["width"]>=width*.85 and progress["y"]>=height*.82,(width,height,progress)
        expect(page.locator("#boot")).to_have_class(__import__("re").compile("hidden"),timeout=65000)
        expect(page.locator("#home")).to_be_visible()
        assert len(cover_requests)==8,cover_requests
        event=page.locator("#levelEventNotice")
        expect(event).to_be_visible()
        expect(event.get_by_role("button",name="Jugar ahora")).to_be_enabled()
        expect(event.locator(".event-frame")).to_have_css("background-image", __import__("re").compile(".*Synth-Wars.*"))
        expect(page.locator("#rpbRigNotice")).to_be_hidden()
        expect(page.locator("#levelEventLater")).to_be_in_viewport()
        if device=="pc": page.keyboard.press("Escape")
        else: page.locator("#levelEventLater").click()
        expect(event).to_be_hidden()
        assert page.evaluate("sessionStorage.getItem('rpb.level-event.01')")=="1"
        notice=page.locator("#rpbRigNotice")
        expect(notice).to_be_visible(timeout=3000)
        expect(notice).to_contain_text("Pueden presentarse desencajes")
        expect(notice).to_contain_text("movimientos simples")
        expect(notice).to_contain_text("no alteran las notas")
        box=notice.bounding_box()
        assert box and box["x"]>=0 and box["y"]>=0 and box["x"]+box["width"]<=width+1 and box["y"]+box["height"]<=height+1,box
        page.locator("#rpbRigNoticeClose").click()
        expect(notice).to_be_hidden()
        assert page.evaluate("sessionStorage.getItem('rpb.notice.simple-motion.v3')")=="1"
        assert page.locator("#lobbyVolume").input_value()=="15"
        assert page.locator("#volume").input_value()=="40"
        lead=page.evaluate("__rpbLobbyShown-__rpbMusicStart")
        assert 1600<=lead<=2500,lead
        assert page.locator('link[rel="icon"]').get_attribute("href")=="assets/ui/rpmods-beat-32.png"
        expect(page.locator("#boot .rpb-load-brand strong")).to_have_text("Beta v2.6.2")
        expect(page.locator("a[href='alpha0343.html']")).to_have_count(0)
        assert page.title()=="RPmods Beat — Beta v2.6.2"
        expect(page.locator("#rpbCrystalBalance")).to_have_text("0")
        expect(page.locator("#rpbShardBalance")).to_have_text("0")
        expect(page.locator("#rpbLobbyLevel")).to_have_text("Nivel 1")
        xp=page.locator("#rpbLobbyXP").evaluate("bar=>bar.value")
        expect(page.locator("#stageXpTotal")).to_have_text(f"{xp} / 1000 XP")
        expect(page.locator('#updates [data-release="2.6.2"]')).to_have_count(1)
        left=page.locator("#home .lobby-left").bounding_box();stage=page.locator("#home .lobby-stage").bounding_box();right=page.locator("#home .lobby-right").bounding_box()
        if device=="pc": assert left["x"]+left["width"]<=stage["x"]+1 and stage["x"]+stage["width"]<=right["x"]+1,(left,stage,right)
        else:
            actions=page.locator("#home .lobby-bottom").bounding_box()
            assert stage["y"]+stage["height"]<=actions["y"]+1 and actions["y"]+actions["height"]<=right["y"]+1 and right["y"]+right["height"]<=left["y"]+1,(left,stage,right,actions)
        expect(page.locator("#pcLane")).to_have_count(0)
        expect(page.locator("#target")).to_have_count(0)
        expect(page.locator("#runway #boardTurnCount")).to_have_count(1)
        assert page.locator("#verticalTargets span").evaluate_all("(nodes) => nodes.map(n => n.dataset.dir)") == ["left","up","down","right"]
        expected_touch_keys = ["left","up","down","right"] if device=="mobile" else []
        assert page.locator(".touchkeys button").evaluate_all("(nodes) => nodes.map(n => n.dataset.key)") == expected_touch_keys
        artist=page.locator('#lobbyCast [data-artist="neko"]')
        artist.click()
        expect(artist).to_have_attribute("aria-pressed","true")
        expect(page.locator("#lobbyName")).to_have_text("Keeylongas")
        expect(page.locator("#home .live-lobby")).to_have_attribute("data-lead","neko")
        assert page.evaluate('''() => {
            const box = selector => document.querySelector(selector).getBoundingClientRect();
            const name=box("#home .lobby-name"),controls=box("#home .lobby-stage-actions");
            return name.bottom<=controls.top+1 || name.right<=controls.left+1;
        }'''),(device,"artist name overlaps controls")
        page.locator('#lobbyCast [data-artist="ruby"]').click()
        page.locator("#event01Open").click()
        expect(page.locator("#event01Dialog")).to_be_visible()
        page.locator("#synthEvent").click()
        expect(page.locator('#soloTracks [data-song="synth-wars"]')).to_have_attribute('aria-pressed','true')
        expect(page.locator('#songNoteCount')).to_have_text('976')
        page.locator('[data-solo-route="Gary"]').click()
        expect(page.locator('#songNoteCount')).to_have_text('823')
        expect(page.locator('#difficulty [data-diff="easy"]')).to_be_hidden()
        page.locator('#soloTracks [data-song="aiscream"]').click()
        page.evaluate("""document.querySelector('.sidebar .nav[data-page=home]').click()""")
        page.locator("#lobbyFriends").click()
        expect(page.locator("#accountDialog")).to_be_visible()
        page.keyboard.press("Escape")
        expect(page.locator("#accountDialog")).to_be_hidden()
        expect(page.locator("#lobbyDancer")).to_have_attribute("data-paint-char","ruby")
        avatar=page.locator("#lobbyDancer > .motion-canvas")
        expect(avatar).to_have_attribute("data-texture-tier","hd" if device=="pc" else "standard",timeout=15000)
        page.locator("#lobbyGreeting").click()
        expect(page.locator("#lobbyDancer")).to_have_attribute("data-motion-action","greet")
        expect(page.locator("#lobbyDancer")).to_have_attribute("data-motion-action","idle-lobby",timeout=4500)
        def click_page(name):
            if page.locator(".rpb-mobile-nav").is_visible():
                links=page.locator('.rpb-mobile-nav [data-page="'+name+'"]')
                if links.count(): links.click()
                else:
                    page.locator("#rpbMobileMore").click()
                    page.locator('#rpbMobileMenu [data-page="'+name+'"]').click()
            else: page.locator('.sidebar [data-page="'+name+'"]').last.click()
            expect(page.locator("#"+name)).to_have_class(__import__("re").compile("active"))
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1"),(width,height,name,"document overflow")
        def assert_dock():
            boxes=page.evaluate("""() => {
                const n=document.querySelector('.rpb-mobile-nav'),r=n.getBoundingClientRect();
                return {bottom:r.bottom,width:r.width,viewport:innerWidth,height:innerHeight,scroll:n.scrollWidth,client:n.clientWidth,
                  tabs:Array.from(n.querySelectorAll('button')).map(e=>{const b=e.getBoundingClientRect();return {id:e.dataset.page||"more",x:b.x,right:b.right,width:b.width,height:b.height,y:b.y,bottom:b.bottom}})};
            }""")
            assert abs(boxes["bottom"]-boxes["height"])<=1,boxes
            assert abs(boxes["width"]-boxes["viewport"])<=1,boxes
            # The navigation owns real layout space rather than covering the final row.
            assert page.evaluate("""() => {
                const main=document.querySelector('.main'),dock=document.querySelector('.rpb-mobile-nav');
                return main.getBoundingClientRect().bottom<=dock.getBoundingClientRect().top+1;
            }"""),"dock overlaps main"
            assert boxes["scroll"]<=boxes["client"]+1,boxes
            assert [b["id"] for b in boxes["tabs"]]==["home","play","versus","gacha","more"],boxes
            assert all(b["x"]>=0 and b["right"]<=boxes["viewport"]+1 and b["width"]>=44 and b["height"]>=44 and b["bottom"]<=boxes["height"]+1 for b in boxes["tabs"]),boxes
            expect(page.locator("#rpbMobileMore")).to_be_visible()
        def assert_portrait_lobby():
            layout=page.evaluate("""() => {
                const home=document.querySelector('#home'),lobby=home.querySelector('.live-lobby');
                const rect=e=>{const b=e.getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height,r:b.right,b:b.bottom}};
                const pick=s=>rect(home.querySelector(s));
                const original=home.querySelector('#lobbyName'),text=original.textContent;
                original.textContent='Keeylongas — artista de RPmods Beat';
                try {
                    return {viewport:[innerWidth,innerHeight],lobby:rect(lobby),
                        sections:['.lobby-stage','.lobby-bottom','.lobby-right','.lobby-left'].map(pick),
                        stage:[pick('.lobby-dancer'),pick('.lobby-name'),pick('.lobby-stage-actions')],
                        actions:[pick('.lobby-bottom [data-page=play]'),pick('.lobby-bottom [data-page=versus]')],
                        controls:[pick('#lobbyGreeting'),pick('.lobby-stage-actions [data-page=inventory]')],
                        cast:Array.from(home.querySelectorAll('#lobbyCast .lobby-artist'),e=>({...rect(e),artist:e.dataset.artist})),
                        nameFits:original.scrollWidth<=original.clientWidth+1,
                        libraryHidden:getComputedStyle(home.querySelector('.lobby-song')).display==='none'};
                } finally { original.textContent=text; }
            }""")
            sections=layout["sections"]; stage=layout["stage"]
            assert all(abs(s["x"]-layout["lobby"]["x"])<=2 and abs(s["w"]-layout["lobby"]["w"])<=2 for s in sections),layout
            assert all(a["b"]<=b["y"]+1 for a,b in zip(sections,sections[1:])),layout
            assert all(a["b"]<=b["y"]+1 for a,b in zip(stage,stage[1:])),layout
            assert stage[0]["h"]>=140 and sections[0]["h"]>=290 and layout["nameFits"],layout
            for row in [layout["actions"],layout["controls"],layout["cast"]]:
                assert len(row)>=2 and all(abs(x["y"]-row[0]["y"])<=2 and x["w"]>=44 and x["h"]>=44 for x in row),layout
                assert all(a["r"]<=b["x"]+1 for a,b in zip(row,row[1:])),layout
            assert sorted(item["artist"] for item in layout["cast"])==["guizz","meli","neko","ruby","zomby"],layout
            assert layout["libraryHidden"],layout
            assert abs(layout["actions"][0]["w"]-layout["actions"][1]["w"])<=2,layout
        if device=="mobile":
            expect(page.locator(".rpb-mobile-nav")).to_be_visible()
            assert_dock()
            assert_portrait_lobby()
            if width==393:
                # Browser desktop-site mode can report a 980px virtual portrait viewport.
                for w,h in [(320,568),(768,1024),(980,1740)]:
                    page.set_viewport_size({"width":w,"height":h})
                    assert_portrait_lobby()
                    assert_dock()
                page.set_viewport_size({"width":width,"height":height})
                print("PASS full-width portrait lobby at native and desktop-site virtual widths",flush=True)
            expect(page.locator(".sidebar")).to_be_hidden()
            # Secondary menu: all destinations visible, no horizontal overflow, active route.
            page.locator("#rpbMobileMore").click()
            sheet=page.locator("#rpbMobileMenu")
            expect(sheet).to_be_visible()
            expect(page.locator("#rpbMobileMore")).to_have_attribute("aria-expanded","true")
            expect(sheet.locator(".rpb-mobile-menu-grid button")).to_have_count(7)
            expect(sheet.locator(".rpb-mobile-menu-grid button[data-page=shop]")).to_be_visible()
            expect(sheet.locator(".rpb-mobile-menu-grid button[data-page=inventory]")).to_be_visible()
            expect(sheet.locator(".rpb-mobile-menu-grid button[data-page=profile]")).to_be_visible()
            assert page.evaluate("""() => {const s=document.querySelector('#rpbMobileMenu');return s.scrollWidth<=s.clientWidth+1}""")
            sheet.locator('[data-page=shop]').click()
            expect(sheet).to_be_hidden()
            expect(page.locator("#shop")).to_have_class(__import__("re").compile("active"))
            expect(page.locator("#rpbMobileMore")).to_have_class(__import__("re").compile("active"))
            page.locator("#rpbMobileMore").click()
            expect(sheet.locator('[data-page=shop]')).to_have_attribute("aria-current","page")
            page.wait_for_timeout(300)
            page.mouse.click(4,4)
            expect(sheet).to_be_hidden()
            expect(page.locator("#rpbMobileMore")).to_have_attribute("aria-expanded","false")
            click_page("home")
            expect(page.locator('.rpb-mobile-nav [data-page=home]')).to_have_attribute("aria-current","page")
            expect(page.locator("#rpbMobileMore")).not_to_have_class(__import__("re").compile("active"))
            # Main action must be accessible even if smallest viewport needs slight scroll.
            play=page.locator("#home .lobby-play")
            play.scroll_into_view_if_needed()
            expect(play).to_be_in_viewport()
        else:
            expect(page.locator(".rpb-mobile-nav,#rpbMobileMenu,#game .touchkeys")).to_have_count(0)
            expect(page.locator("#touchMode")).to_be_hidden()
            expect(page.locator("#game")).to_have_attribute("data-touch","off")
        # Device defaults and rotation must not discard the selected profile.
        expect(page.locator("#game")).to_have_attribute("data-lane","vertical")
        assert page.evaluate("JSON.parse(localStorage.getItem('rpb-alpha035-dev.settings')).videoQuality")==("lite" if device=="mobile" else "hd")
        if device=="mobile" and width==393:
            page.set_viewport_size({"width":height,"height":width})
            expect(page.locator(".rpb-mobile-nav")).to_be_visible()
            expect(page.locator(".sidebar")).to_be_hidden()
            assert_dock()
            click_page("shop")
            click_page("home")
            expect(page.locator("#game")).to_have_attribute("data-lane","vertical")
            page.set_viewport_size({"width":width,"height":height})
            expect(page.locator(".rpb-mobile-nav")).to_be_visible()
            expect(page.locator(".sidebar")).to_be_hidden()
            assert_dock()
            # A compact viewport keeps the touch dock when using PC graphics settings.
            page.evaluate("document.documentElement.dataset.device='pc'")
            expect(page.locator(".sidebar")).to_be_hidden()
            assert_dock()
            page.evaluate("document.documentElement.dataset.device='mobile'")
            def audit_page(name, anchor):
                click_page(name)
                assert_dock()
                geometry=page.evaluate("""() => {
                    const m=document.querySelector('.main'),p=m.querySelector('.page.active'),r=p.getBoundingClientRect();
                    return {main:m.clientWidth,scroll:m.scrollWidth,page:r.width,left:r.left,right:r.right,viewport:innerWidth};
                }""")
                assert geometry["scroll"]<=geometry["main"]+1, (name,geometry)
                assert geometry["page"]>=geometry["main"]*.88 and geometry["left"]>=-1 and geometry["right"]<=geometry["viewport"]+1,(name,geometry)
                node=page.locator(anchor).first
                node.scroll_into_view_if_needed()
                expect(node).to_be_visible()
                bounds=page.evaluate("""sel => {
                    const e=document.querySelector(sel),b=e.getBoundingClientRect(),d=document.querySelector('.rpb-mobile-nav').getBoundingClientRect(),m=document.querySelector('.main').getBoundingClientRect();
                    return {top:b.top,bottom:b.bottom,width:b.width,height:b.height,dock:d.top,mainTop:m.top,mainBottom:m.bottom,viewport:[innerWidth,innerHeight],hit:document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)?.closest(sel)===e};
                }""",anchor)
                assert bounds["bottom"]<=min(bounds["dock"],bounds["mainBottom"])+1 and bounds["top"]>=bounds["mainTop"]-1 and bounds["width"]>=44 and bounds["height"]>=44 and bounds["hit"],(name,anchor,bounds)
            for compact_width,compact_height in [(320,568),(768,1024),(844,390)]:
                page.set_viewport_size({"width":compact_width,"height":compact_height})
                assert_dock()
                expect(page.locator(".sidebar")).to_be_hidden()
                page.locator("#rpbMobileMore").click()
                expect(page.locator("#rpbMobileMenu")).to_be_visible()
                page.locator('#rpbMobileMenu [data-close="rpbMobileMenu"]').click()
                expect(page.locator("#rpbMobileMenu")).to_be_hidden()
                for name,anchor in [("play","#startNormal"),("versus","#rpbPublicOnlineNotice .versus-entry"),("shop","#shopFocusBuy"),("inventory","#equipCharacter"),("profile","#saveProfile"),("gacha","#spinTen"),("home","#home .lobby-play")]:
                    audit_page(name,anchor)
                # The event entry must remain reachable without moving the Arena modes
                # behind the dock, including on a short landscape display.
                audit_page("versus","#swLobby")
                page.locator("#swLobby").click()
                expect(page.locator("#synthDuel")).to_be_visible()
                expect(page.locator("#swGuest")).to_be_visible()
                expect(page.locator("#swLogin")).to_be_visible()
                expect(page.locator("#swStart")).to_be_hidden()
                page.locator("#swClose").click()
                expect(page.locator("#synthDuel")).to_be_hidden()
            click_page("home")
            page.set_viewport_size({"width":width,"height":height})
            print("PASS five fixed tabs, secondary sheet, compact screens and rotation",width,height,flush=True)
        page.locator("#rpbMissionsOpen").click()
        expect(page.locator("#rpbMissionsDialog")).to_be_visible()
        page.locator('[data-rpb-period="season"]').click()
        assert page.locator("#rpbSeasonTrack .rpb-mission-card").count()==50
        page.locator("#rpbClaimAll").click()
        assert page.evaluate("CBGame.profile().coins")==650
        page.locator("#rpbMissionClose").click()
        click_page("gacha")
        # No hidden collections should be created by opening the gacha.
        expect(page.locator("#featuredRewards .gacha-item, #gachaHistory .gacha-pull")).to_have_count(0)
        def assert_gacha_fits():
            layout=page.evaluate("""() => {
                const main=document.querySelector('.main'), nav=document.querySelector('.rpb-mobile-nav');
                const limit=nav?.getClientRects().length?nav.getBoundingClientRect().top:innerHeight;
                const buttons=['#buyTicket','#spinGacha','#spinTen','[data-gacha-panel=history]'];
                return {viewport:[innerWidth,innerHeight],client:[main.clientWidth,main.clientHeight],
                        scroll:[main.scrollWidth,main.scrollHeight],
                        fits:buttons.every(sel=>{const b=document.querySelector(sel).getBoundingClientRect();return b.top>=0&&b.bottom<=limit&&b.width>=44&&b.height>=44})};
            }""")
            if device=="mobile":
                # A tiny or short display can scroll; every action must remain reachable above the dock.
                assert layout["scroll"][0]<=layout["client"][0]+1,layout
                for sel in ["#buyTicket","#spinGacha","#spinTen","[data-gacha-panel=history]"]:
                    page.locator(sel).scroll_into_view_if_needed()
                    assert page.evaluate("""sel => {
                        const b=document.querySelector(sel).getBoundingClientRect(),m=document.querySelector('.main').getBoundingClientRect(),n=document.querySelector('.rpb-mobile-nav').getBoundingClientRect();
                        return b.top>=m.top-1&&b.bottom<=Math.min(m.bottom,n.top)+1&&b.width>=44&&b.height>=44;
                    }""",sel),(sel,layout)
                page.locator(".main").evaluate("e=>e.scrollTop=0")
            else:
                assert layout["fits"] and all(s<=c+1 for s,c in zip(layout["scroll"],layout["client"])),layout
        assert_gacha_fits()
        if device=="mobile" and width==393:
            for w,h in [(320,568),(667,375),(844,390),(768,1024),(width,height)]:
                page.set_viewport_size({"width":w,"height":h})
                assert_gacha_fits()
        for panel in ["rewards","rates","history"]:
            button=page.locator('[data-gacha-panel="'+panel+'"]')
            button.click()
            detail=page.locator('#rpbGachaDetails [data-gacha-detail="'+panel+'"]')
            expect(detail).to_be_visible()
            assert detail.evaluate("e=>e.scrollWidth<=e.clientWidth+1"),(device,panel)
            if panel=="rewards":
                assert detail.locator(".gacha-art:visible").first.bounding_box()["height"]>=90
                expect(detail.locator(".reward-preview-button[aria-pressed=true]")).to_have_count(1)
            elif panel=="history":
                assert detail.locator(".gacha-history").evaluate("e=>getComputedStyle(e).maxHeight")== "none"
            page.keyboard.press("Escape")
            expect(page.locator("#rpbGachaDetails")).to_be_hidden()
            expect(button).to_be_focused()
        expect(page.locator('#summonTabs button')).to_have_count(4)
        page.locator('#summonTabs [data-banner="winter"]').click()
        expect(page.locator('#summonName')).to_have_text('Winter Resonance')
        expect(page.locator('.summon-showcase')).to_have_attribute('data-banner','winter')
        cast=page.locator('#rpbWinterCast')
        expect(cast).to_be_visible()
        equipped_before=page.evaluate("CBGame.profile().char")
        expect(cast.locator('option[value="meli"]')).to_have_text("Ladyfuyu")
        for char in ['ruby','neko','guizz','zomby','meli']:
            cast.select_option(char)
            version='winter-wallpapers1' if char=='ruby' else 'fuyu2' if char=='meli' else 'winter-fit2'
            winter_urls=page.evaluate("""c=>[true,false].map(hd=>CherryMotion.assets(c,{
                cloth:'winter-'+c,hair:'silver',eyes:'aqua',accessory:'winter-snowflake'
            },hd))""",char)
            assert winter_urls==[[f'assets/skins/winter/{tier}{char}.webp?v={version}'] for tier in ('hd/','')]
            expect(page.locator('#summonArt')).to_have_attribute('data-paint-char',char)
        assert page.evaluate("CBGame.profile().char")==equipped_before
        assert_gacha_fits()
        page.locator('[data-gacha-panel="rewards"]').click()
        expect(page.locator('#featuredRewards .gacha-item')).to_have_count(5)
        page.locator('#featuredRewards .reward-preview-button').first.click()
        expect(page.locator('dialog.tide-preview')).to_be_visible()
        page.locator('dialog.tide-preview button').click()
        page.keyboard.press("Escape")
        banner=page.locator('#summonTabs [data-banner="shark"]')
        banner.click()
        expect(banner).to_be_focused()
        expect(banner).to_have_attribute("aria-pressed","true")
        expect(page.locator("#summonName")).to_contain_text("Pink Tide")
        page.locator('#summonTabs [data-banner="all"]').click()
        page.locator("#buyTicket").click()
        expect(page.locator("#crystalStore")).to_be_visible()
        expect(page.locator("#crystalQty")).to_have_value("1")
        page.locator("#crystalMax").click()
        expect(page.locator("#crystalQty")).to_have_value("16")
        expect(page.locator("#crystalLeft")).to_have_text("10 BC")
        page.locator("#crystalCancel").click()
        assert page.evaluate("CBGame.profile().coins")==650
        page.locator("#buyTicket").click()
        page.locator("#crystalConfirm").click()
        assert page.evaluate("CBGame.profile().coins")==610
        assert page.evaluate("CBGame.profile().tickets")==1
        page.evaluate("window.rpbTestRandom=Math.random;Math.random=()=>.5")
        page.locator("#spinGacha").click()
        page.evaluate("Math.random=window.rpbTestRandom;delete window.rpbTestRandom")
        expect(page.locator("dialog.rpb-resonance")).to_be_visible()
        scene=page.locator("dialog.rpb-resonance").bounding_box()
        assert scene and abs(scene["width"]-width)<=1 and abs(scene["height"]-height)<=1,scene
        expect(page.locator(".rpb-resonance .case-open")).to_have_js_property("complete",True)
        expect(page.locator(".rpb-resonance .coffer-seam")).to_have_count(1)
        for pose,asset in [("closed","coffer-latched"),("open","coffer-unsealed")]:
            chest=page.locator(".rpb-resonance .case-"+pose)
            expect(chest).to_have_attribute("src",f"assets/ui/encore/{asset}.webp")
            chest.evaluate("img=>img.decode()")
        expect(page.locator("#rpbGachaSkip")).to_be_visible()
        # Ordinary single rewards must automatically reach the compact summary without a prize stage click.
        expect(page.locator("#gachaReveal")).to_be_visible(timeout=10000)
        expect(page.locator("dialog.rpb-resonance")).to_have_count(0)
        assert page.locator("#gachaReveal .gacha-item").evaluate("e=>e.getBoundingClientRect().width<=261")
        expect(page.locator("#rpbPityMeter")).to_be_visible()
        assert page.evaluate("CBGame.profile().tickets")==0
        assert page.evaluate("CBGame.profile().gachaHistory.length")==1
        expect(page.locator("#gachaReveal .pull-grid .gacha-item")).to_contain_text("Peach Bloom")
        page.wait_for_function("""() => {
            const c=document.querySelector('#gachaReveal .motion-ready > .motion-canvas');
            if(!c||!c.clientHeight)return false;
            const mobile=document.documentElement.dataset.device==='mobile';
            const density=Math.min(Math.max(devicePixelRatio,mobile?1:1.65),mobile?1.5:2);
            const pixels=Math.min(mobile?768:1536,Math.max(144,Math.round(Math.min(c.clientWidth,c.clientHeight)*density)));
            return Math.abs(c.width-pixels)<=20&&c.width===c.height;
        }""")
        page.locator("#gachaReveal .close-rewards").click()
        if width in [393,1366]:
            page.locator("#buyTicket").click()
            page.locator("#crystalQty").fill("16")
            expect(page.locator("#crystalConfirm")).to_be_disabled()
            page.locator("#crystalQty").fill("10")
            expect(page.locator("#crystalTotal")).to_have_text("400 BC")
            page.locator("#crystalConfirm").click()
            assert page.evaluate("CBGame.profile().coins")==210
            assert page.evaluate("CBGame.profile().tickets")==10
            coins_before=page.evaluate("CBGame.profile().coins")
            if device=="pc":
                page.evaluate("""() => {
                    window.rpbPhaseTrace=[];
                    const observer=new MutationObserver(()=>{
                        const current=document.querySelector('dialog.rpb-resonance');
                        if(current && rpbPhaseTrace.at(-1)!==current.dataset.phase)rpbPhaseTrace.push(current.dataset.phase);
                        if(!current && rpbPhaseTrace.length)observer.disconnect();
                    });
                    observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['data-phase']});
                }""")
            # Guarantee coverage of the new wallet prizes without making reveal timing random.
            page.evaluate("""() => {
                const original=window.RPBGacha;
                window.rpbSmokeGacha=original;
                window.RPBGacha={...original,rollBatch:(...args)=>{
                    const rolls=[.5,.12,.5,.05];
                    return original.rollBatch(...args,()=>rolls.shift()??.5);
                }};
            }""")
            page.locator("#spinTen").click()
            page.evaluate("window.RPBGacha=window.rpbSmokeGacha;delete window.rpbSmokeGacha")
            expect(page.locator("dialog.rpb-resonance")).to_be_visible()
            if device=="mobile": page.keyboard.press("Escape")
            else:
                tiers=page.locator('.rpb-pull-signals li').evaluate_all("nodes=>nodes.map(n=>n.dataset.rarity)")
                assert len(tiers)==10
                premium=[i for i,r in enumerate(tiers) if r=='mystery']
                awarded=page.evaluate("CBGame.profile().gachaHistory.slice(0,10).reverse().map(x=>x.rarity)")
                assert premium==[i for i,r in enumerate(awarded) if r in ('epic','legendary','exotic')]
                for index in range(10):
                    expect(page.locator('.rpb-prize-counter')).to_have_text(f'RECOMPENSA {index+1} / 10',timeout=13000)
                    expect(page.locator('.rpb-prize-next')).to_be_enabled(timeout=6500)
                    expect(page.locator('.rpb-pull-signals li[data-revealed=yes]')).to_have_count(index+1)
                    expect(page.locator('.rpb-resonance')).to_have_attribute('data-rarity',awarded[index])
                    page.locator('.rpb-prize-next').click()
            expect(page.locator("dialog.rpb-resonance")).to_have_count(0,timeout=10000)
            expect(page.locator("#gachaReveal .pull-grid .gacha-item")).to_have_count(10)
            icons=page.locator("#gachaReveal .currency-prize img")
            expect(icons).to_have_count(2)
            assert icons.evaluate_all("""async images=>{
                await Promise.all(images.map(img=>img.decode()));
                return images.every(img=>{
                    const card=img.closest('.gacha-item');
                    const r=img.getBoundingClientRect(),c=card.getBoundingClientRect();
                    return r.width>0 && r.height>0 && r.top>=c.top && r.bottom<=c.bottom &&
                        r.left>=c.left && r.right<=c.right && Math.abs(r.left+r.right-c.left-c.right)<4 &&
                        r.bottom<=card.querySelector('b').getBoundingClientRect().top+1;
                });
            }"""), "Wallet reward artwork clipped or misaligned"
            if device=="mobile":
                expect(page.locator("#gachaReveal .gacha-item:visible")).to_have_count(4)
                next_rewards=page.get_by_role("button",name="Siguientes premios")
                next_rewards.click()
                next_rewards.click()
                expect(page.locator("#gachaReveal .gacha-item:visible")).to_have_count(2)
                expect(page.locator(".gacha-reward-pager span")).to_have_text("9–10 / 10")
            else:
                expect(page.locator("#gachaReveal .gacha-item:visible")).to_have_count(10)
                assert "charge" in page.evaluate("rpbPhaseTrace")
                assert "prize" in page.evaluate("rpbPhaseTrace")
            assert page.locator("#gachaReveal .currency-prize").count()==2
            rewards=page.evaluate("CBGame.profile().gachaHistory.slice(0,10)")
            assert sum(r["id"]=="bcr-one" for r in rewards)==1
            assert sum(r["id"]=="bc-five" for r in rewards)==1
            assert page.evaluate("CBGame.profile().tickets")==1
            assert page.evaluate("CBGame.profile().coins")==coins_before+5
            assert page.evaluate("CBGame.profile().gachaHistory.length")==11
            page.locator("#gachaReveal .close-rewards").click()
            print("PASS real 10-pull reveal and single debit",device,flush=True)
        # Exercise static composition deliberately; live previews use another canvas.
        click_page("home")
        expect(page.locator('#lobbyMotionToggle')).to_have_count(0)
        page.evaluate("document.getElementById('settingsBtn').click();document.getElementById('"+('mobileMainMotion' if device=='mobile' else 'pcMainMotion')+"').checked=false;document.getElementById('saveSettings').click()")
        click_page("shop")
        preview=page.locator("#shopGrid .item-art[role=button]").first
        preview.click()
        expect(page.locator("#shopFocusName")).to_have_text(preview.get_attribute("aria-label").replace("Vista previa de ",""))
        page.locator('#shopFilters [data-filter="set"]').click()
        first_set=page.locator('#shopGrid [aria-label="Vista previa de Peach Pop"]')
        first_set.click()
        page.wait_for_function("""() => {
            const c=document.querySelector('#shopPreview .costume-canvas:not([hidden])');
            return c && c.width===Math.min(c.dataset.textureTier==='hd'?1536:768,Math.ceil(Math.min(c.parentElement.clientWidth,c.parentElement.clientHeight)*Math.min(Math.max(devicePixelRatio,document.documentElement.dataset.device==='mobile'?1:2),2)));
        }""")
        assert page.evaluate("""() => {
            const select=name=>Array.from(document.querySelectorAll('#shopGrid .item-art')).find(e=>e.ariaLabel==='Vista previa de '+name).click();
            const avatar=document.querySelector('#shopPreview');
            const canvas=avatar.querySelector('.costume-canvas');
            const original=canvas.toDataURL();
            select('Emerald Star');
            select('Moonlight Set');
            window.__rpbOldShopImage=original;
            return canvas===avatar.querySelector('.costume-canvas')&&!canvas.hidden&&canvas.toDataURL()===original
                && !avatar.style.backgroundImage.includes('assets/rig/') && document.querySelector('#shopFocusName').textContent==='Moonlight Set';
        }""")
        page.wait_for_function("""() => {
            const c=document.querySelector('#shopPreview .costume-canvas');
            return c && c.toDataURL()!==window.__rpbOldShopImage && c.width===Math.min(c.dataset.textureTier==='hd'?1536:768,Math.ceil(Math.min(c.parentElement.clientWidth,c.parentElement.clientHeight)*Math.min(Math.max(devicePixelRatio,document.documentElement.dataset.device==='mobile'?1:2),2)));
        }""")
        page.evaluate("delete window.__rpbOldShopImage")
        # Live preview swaps must also retain the complete old frame while decoding.
        click_page('home')
        page.evaluate("document.getElementById('settingsBtn').click();document.getElementById('"+('mobileMainMotion' if device=='mobile' else 'pcMainMotion')+"').checked=true;document.getElementById('saveSettings').click()")
        click_page('shop')
        page.locator('#shopGrid [aria-label="Vista previa de Peach Pop"]').click()
        page.wait_for_function("""() => {
            const c=document.querySelector('#shopPreview .motion-canvas');
            return c && JSON.parse(c.dataset.motionLook).cloth==='rose';
        }""")
        assert page.evaluate("""() => {
            const avatar=document.querySelector('#shopPreview'),canvas=avatar.querySelector('.motion-canvas'),before=canvas.toDataURL();
            for(const name of ['Emerald Star','Moonlight Set'])Array.from(document.querySelectorAll('#shopGrid .item-art')).find(e=>e.ariaLabel==='Vista previa de '+name).click();
            return canvas===avatar.querySelector('.motion-canvas') && canvas.toDataURL()===before && avatar.classList.contains('motion-ready');
        }"""),'animated preview flashed or discarded its decoded frame'
        page.wait_for_function("""() => {
            const c=document.querySelector('#shopPreview .motion-canvas');
            return c && JSON.parse(c.dataset.motionLook).cloth==='violet' && JSON.parse(c.dataset.motionLook).eyes==='aqua'
                && c.dataset.textureTier===(document.documentElement.dataset.device==='pc'?'hd':'standard');
        }""")
        print('PASS static and animated shop previews retain complete frames during rapid selections',device,flush=True)
        page.locator("#shopGridSearch").fill("Aurora Stage")
        expect(page.locator("#shopGrid .shop-item:visible")).to_have_count(1)
        expect(page.locator("#shopGrid .shop-item:visible")).to_contain_text("Aurora Stage")
        expect(page.locator("#shopFocusName")).to_have_text("Aurora Stage")
        wallet_and_look="() => {const p=CBGame.profile();return [p.coins,p.tickets,p.owned,p.looks,p.char]}"
        before_fit=page.evaluate(wallet_and_look)
        page.locator("#shopTry").click()
        expect(page.locator("#fitTitle")).to_have_text("Aurora Stage")
        page.locator('#rpbFitting button[data-view="face"]').click()
        page.locator("#fitCompare").click()
        expect(page.locator("#fitBefore .fit-portrait")).to_be_visible()
        page.locator("#fitWipe").press("ArrowRight")
        expect(page.locator("#fitWipe")).to_have_value("51")
        page.locator("#fitClose").click()
        expect(page.locator("#rpbFitting")).to_have_count(0)
        assert page.evaluate(wallet_and_look)==before_fit
        page.locator("#shopGridSearch").fill("no-result-rpb-1234")
        expect(page.locator("#shopGridEmpty")).to_be_visible()
        expect(page.locator("#shopFocusBuy")).to_be_disabled()
        expect(page.locator("#shopTry")).to_be_disabled()
        page.locator("#shopGridSearch").clear()
        expect(page.locator("#shopGridEmpty")).to_be_hidden()
        def check_cards(grid):
            layout=page.locator("#"+grid).evaluate("""grid=>{
                const cards=[...grid.querySelectorAll('.shop-item')];
                const rect=node=>node.getBoundingClientRect();
                const bar=rect(document.getElementById(grid.id+'Pager'));
                const styles=getComputedStyle(grid);
                const capacity=Number(styles.getPropertyValue('--catalog-columns'))*Number(styles.getPropertyValue('--catalog-rows'));
                const faults=[];
                for(const [i,card] of cards.entries()){
                    const a=rect(card),button=rect(card.querySelector('button')),art=rect(card.querySelector('.item-art'));
                    if(a.width<1||a.height<1||art.height<45||button.height<30||button.bottom>a.bottom+1||button.top<art.bottom-1)faults.push(['action',i,a,button,art]);
                    if(a.bottom>bar.top+1)faults.push(['pager',i,a.bottom,bar.top]);
                    for(const other of cards.slice(i+1)){
                        const b=rect(other);
                        if(Math.min(a.right,b.right)>Math.max(a.left,b.left)+1 && Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top)+1)faults.push(['overlap',i,a,b]);
                    }
                }
                return {mounted:cards.length,capacity,faults};
            }""")
            assert 0<layout["mounted"]<=layout["capacity"] and not layout["faults"],(device,width,height,grid,layout)
        check_cards("shopGrid")
        click_page("inventory")
        previous=page.evaluate("CBGame.profile()")
        try:
            page.evaluate("""() => {
                const p=CBGame.profile();
                p.char='ruby';
                p.owned=['exotic-galaxy','legend-nebula','legend-rose','set-peach','set-emerald','set-moon','set-honey','set-sweet','set-aurora','set-nightwave','set-jade','set-cherry','set-velvet-sunset','set-frost-encore'];
                CBGame.useProfile(p);
            }""")
            check_cards("inventoryGrid")
            first_id=page.locator("#inventoryGrid .shop-item").first.get_attribute("data-item")
            page.locator("#inventoryGridPager button").last.click()
            check_cards("inventoryGrid")
            assert page.locator("#inventoryGrid .shop-item").first.get_attribute("data-item")!=first_id
            page.locator("#inventoryGridPager button").first.click()
            page.locator("#inventoryGrid .item-art").first.click()
            expect(page.locator("#rpbFitting")).to_be_visible()
            page.locator("#fitClose").click()
            expect(page.locator("#rpbFitting")).to_have_count(0)
        finally:
            page.evaluate("p=>CBGame.useProfile(p)",previous)
        print("PASS catalog rows, actions and pager separation",device,width,height,flush=True)
        page.locator("#inventoryGridSearch").fill("no-result-rpb-1234")
        expect(page.locator("#inventoryGridEmpty")).to_be_visible()
        page.locator("#inventoryGridSearch").clear()
        click_page("profile")
        assert page.evaluate("""() => {
            const rect=s=>document.querySelector(s).getBoundingClientRect();
            const profile=rect('.profilecard'), avatar=rect('#profileSprite'), name=rect('#nameInput');
            const actions=rect('#profile .cloud-card:not(.backup-panel)'), backup=rect('#profile .backup-panel');
            return avatar.right<=name.left+1 && avatar.bottom<=profile.bottom+1 &&
                rect('#saveProfile').bottom<=profile.bottom+1 && rect('#friendsOpen').bottom<=actions.bottom+1 &&
                actions.bottom<=backup.top+1;
        }"""),(device,width,height,"profile overlap")
        page.locator("#rpbRankProfile").click()
        expect(page.locator("#rankDialog")).to_be_visible()
        expect(page.locator("#rankStatus")).to_contain_text("Inicia sesión")
        page.evaluate("""window.__rpbRankList=CBOnline.rankList;CBOnline.rankList=async(song,diff,hash)=>[{name:'Test Artist',accuracy:9876,mine:true}]""")
        page.locator("#rankDiff").select_option("hard")
        expect(page.locator("#rankRows .rank-row[data-mine=yes]")).to_contain_text("98.76%")
        page.locator("#rpbRankRefresh").click()
        expect(page.locator("#rankRows .rank-row")).to_have_count(1)
        page.locator("#rankClose").click()
        page.evaluate("CBOnline.rankList=window.__rpbRankList;delete window.__rpbRankList")
        print("PASS catalog search and ranking dialog states",device,flush=True)
        click_page("play")
        yokai=page.locator('#soloTracks [data-song="yokai-watch-ed-1"]')
        expect(yokai).to_be_visible()
        expect(page.locator('#soloTracks .track-option')).to_have_count(10)
        page.locator("#rpbSongSearch").fill("Tanin Jazz")
        page.locator('#soloTracks [data-song="virtual-love-privet-privet-2009-tanin-jazz"]').click()
        expect(page.locator('#soloTracks .solo-choice')).to_have_count(1)
        expect(page.locator('#soloTracks .solo-choice')).to_have_attribute("data-level","hard")
        expect(page.locator("#songNoteCount")).to_have_text("578")
        expect(page.locator("#songHoldCount")).to_have_text("37")
        expect(page.locator("#rankOpen")).to_be_disabled()
        page.locator("#rpbSongSearch").fill("")
        yokai.click()
        expect(page.locator('#soloTracks .solo-choice')).to_have_count(3)
        gera=page.locator('#soloTracks [data-song="yokai-gera-gera-po"]')
        page.locator("#soloOrder").select_option("title")
        page.locator("#rpbSongSearch").fill("asphyxia")
        page.locator("#soloRandom").click()
        expect(page.locator(".song-title h2")).to_have_text("asphyxia")
        page.locator('#soloTracks [data-level="hard"]').click()
        expect(page.locator("#songNoteCount")).to_have_text("652")
        page.locator('#soloTracks [data-level="normal"]').click()
        expect(page.locator(".solo-records")).to_contain_text("Mis marcas")
        page.locator("#rpbSongSearch").fill("")
        page.locator("#soloOrder").select_option("original")
        gera.click()
        expect(page.locator("#rpbPracticeAudio")).to_be_visible()
        expect(page.locator("#rpbPracticeLanguage")).to_have_value("ja")
        page.locator("#rpbPracticeLanguage").select_option("en")
        expect(page.locator("#startNormal")).to_contain_text("Entrenar canción")
        page.locator("#rpbPracticeOpen").click()
        expect(page.locator("#rpbPracticeTrackInfo")).to_contain_text("Inglés")
        page.locator('#rpbPractice [data-close="rpbPractice"]').click()
        expect(page.locator("#rpbPracticeLanguage")).to_have_value("en")
        page.locator("#rpbPracticeLanguage").select_option("ja")
        expect(page.locator("#startNormal")).to_contain_text("Jugar canción")
        expect(page.locator("#rpbSongPreview")).to_have_js_property("muted",True)
        page.wait_for_function("document.querySelector('#rpbSongPreview').getAttribute('src')?.includes('yokai-gera-gera-po/background-lite.mp4') || document.querySelector('#rpbSongPreview').src.startsWith('blob:')",timeout=10000)
        page.wait_for_function("""()=>{const v=document.querySelector("#rpbSongPreview");return v.readyState>=2&&!v.paused&&v.currentTime>0&&v.classList.contains("preview-ready")&&getComputedStyle(v).opacity==="1"}""",timeout=25000)
        if device=="pc":
            # Desktop layouts without the stage flag must still show the banner.
            assert page.evaluate("""()=>{const b=document.body,old=b.getAttribute("data-rpb-layout"),v=document.getElementById("rpbSongPreview");b.removeAttribute("data-rpb-layout");try{return getComputedStyle(v).display!=="none"&&getComputedStyle(v).visibility==="visible"&&v.getBoundingClientRect().width>0;}finally{if(old!==null)b.setAttribute("data-rpb-layout",old);}}""")
        preview_clock=page.evaluate("document.getElementById('rpbSongPreview').currentTime")
        page.wait_for_function("""t=>{const v=document.getElementById('rpbSongPreview');return !v.paused&&v.readyState>=2&&v.getBoundingClientRect().width>0&&Math.abs(v.currentTime-t)>.12}""",arg=preview_clock,timeout=8000)
        prefetch=page.evaluate("RPBPreviewStatus()")
        assert prefetch["started"],prefetch
        assert all(p.endswith('/background-lite.mp4') for p in prefetch["attempted"]),prefetch
        page.wait_for_function("!RPBPreviewStatus().prefetching",timeout=8000)
        if width in [393,1366]:
            # Catalog video is intrinsic to the scene; no extra click on desktop OS settings.
            page.emulate_media(reduced_motion="reduce")
            expect(page.locator(".rpb-preview-action")).to_have_count(0)
            page.wait_for_function("""()=>{const v=document.getElementById('rpbSongPreview');return !v.paused&&v.readyState>=2&&getComputedStyle(v).display!=='none'&&getComputedStyle(v).opacity==='1'}""",timeout=25000)
            reduced_clock=page.evaluate("document.getElementById('rpbSongPreview').currentTime")
            page.wait_for_function("""t=>Math.abs(document.getElementById('rpbSongPreview').currentTime-t)>.12""",arg=reduced_clock,timeout=8000)
            page.emulate_media(reduced_motion="no-preference")
        print("PASS song card language, Lite prefetch and advancing muted preview",device,flush=True)
        asphyxia=page.locator('#soloTracks [data-song="asphyxia-co-shu-nie"]')
        expect(asphyxia).to_be_visible()
        asphyxia.click()
        expect(page.locator(".song-title h2")).to_have_text("asphyxia")
        page.locator("#rpbSongSearch").fill("asphyxia")
        expect(asphyxia).to_be_visible()
        expect(yokai).to_be_hidden()
        page.locator("#rpbSongSearch").fill("")
        page.locator("#rpbSongFavorite").click()
        page.locator("#rpbSongFilter").select_option("fav")
        expect(asphyxia).to_be_visible()
        expect(yokai).to_be_hidden()
        page.locator("#rpbSongFilter").select_option("all")
        page.locator("#rpbSongFavorite").click()
        page.locator("#rpbDownloadsOpen").click()
        expect(page.locator("#rpbDownloads")).to_be_visible()
        expect(page.locator("#rpbDownloadList")).to_contain_text("asphyxia")
        expect(page.locator("#rpbDownloadList")).to_contain_text("Vídeo HD")
        page.locator('#rpbDownloads [data-close="rpbDownloads"]').click()
        expect(page.locator("#rpbDownloads")).to_be_hidden()
        print("PASS song library search, favorites and download dialog",device,flush=True)
        for difficulty, count in [("easy","162"),("normal","262"),("hard","652")]:
            page.locator('#difficulty [data-diff="'+difficulty+'"]').click()
            expect(page.locator("#songNoteCount")).to_have_text(count)
        expert_counts={"aiscream":"696","nakano":"737","yokai-watch-ed-1":"712","asphyxia-co-shu-nie":"652","yokai-gera-gera-po":"354","unity":"929","dreamers":"497","hana-ni-natte":"793"}
        for song,count in expert_counts.items():
            page.locator(f'#soloTracks [data-song="{song}"]').click()
            expect(page.locator("#songNoteCount")).to_have_text(count)
        page.locator('#difficulty [data-diff=normal]').click()
        page.locator('#soloTracks [data-song="aiscream"]').click()
        assert page.locator(".music-library").evaluate("(e)=>getComputedStyle(e).borderImageSource.includes('console-panel-frame')")
        assert page.locator("#startNormal").evaluate("(e)=>getComputedStyle(e).borderImageSource.includes('console-button-primary')")
        assert page.locator("#rankOpen").evaluate("(e)=>getComputedStyle(e).borderImageSource.includes('console-button-secondary')")
        expect(page.locator("#songDensity i")).to_have_count(24)
        note_count=page.locator("#songNoteCount").inner_text()
        page.locator("#difficulty [data-diff=easy]").click()
        expect(page.locator("#difficulty [data-diff=easy]")).to_have_attribute("aria-pressed","true")
        assert page.locator("#songNoteCount").inner_text()!=note_count
        page.locator('#difficulty [data-diff=normal]').click()
        # Preserve the underlying poster even once cached Lite playback becomes visible.
        assert page.locator(".song-stage").evaluate("(e)=>getComputedStyle(e).backgroundImage.includes('music-studio')")
        page.wait_for_function("""()=>{const v=document.getElementById('rpbSongPreview');return (v.src.includes('aiscream/background-lite.mp4')||v.src.startsWith('blob:'))&&v.classList.contains('preview-ready')&&!v.paused}""",timeout=25000)
        assert page.locator(".song-stage").evaluate("(e)=>getComputedStyle(e).backgroundImage.includes('music-studio')")
        click_page("home")
        click_page("versus")
        expect(page.locator("#rpbOnlineMain")).to_be_visible()
        expect(page.locator("#rpbPrivateEntry")).to_be_visible()
        expect(page.locator("#stageCherry[data-artist]")).to_be_visible()
        expect(page.locator("#stageNova[data-artist]")).to_be_visible()
        assert page.evaluate('''() => {
            const art=document.querySelector("#stageCherry").dataset.artist;
            const rival=document.querySelector("#stageNova").dataset.artist;
            const cards=[...document.querySelectorAll("#rpbPublicOnlineNotice .versus-entry")].map(x=>x.getBoundingClientRect());
            return art===document.querySelector('#lobbyCast [aria-pressed="true"]').dataset.artist &&
                art!==rival && cards.length===3 && cards.every((r,i)=>r.height>=44 && (!i||r.top>=cards[i-1].bottom-1));
        }'''),(device,"arena artists and modes")
        assert page.locator("#rpbPublicOnlineNotice").evaluate("(e)=>getComputedStyle(e).backgroundImage.includes('versus-arena')")
        expect(page.locator("#rpbTraining .arena-select")).to_be_hidden()
        page.locator("#rpbVersusPractice").click()
        expect(page.locator("#rpbTraining .arena-select")).to_be_visible()
        for size in range(1,6):
            page.locator(f'#teamModes [data-team="{size}"]').click()
            expect(page.locator("#versusFormation")).to_have_text(f"{size}v{size}")
            page.locator("#matchSearch").click()
            expect(page.locator("#queue")).to_be_visible()
            expect(page.locator("#queue .rpb-queue-team")).to_have_count(2)
            expect(page.locator("#queue .rpb-queue-slot")).to_have_count(size*2)
            expect(page.locator("#queueText")).to_contain_text("simulados")
            if size==5 and device=="mobile":
                page.set_viewport_size({"width":height,"height":width})
            expect(page.locator("#cancelQueue")).to_have_count(0)
            page.keyboard.press("Escape")
            expect(page.locator("#queue")).to_be_hidden()
            expect(page.locator("#songLoad")).to_be_hidden()
            if size==5 and device=="mobile":
                page.set_viewport_size({"width":width,"height":height})
        print("PASS local team queue 1v1 to 5v5 and cancellation",device,width,height,flush=True)
        click_page("home")
        if device=="mobile":
            page.locator("#rpbMobileMore").click()
            page.locator('#rpbMobileMenu [data-rpb-open="settingsBtn"]').click()
        else: page.locator("#settingsBtn").click()
        expect(page.locator("#rpbAdaptiveMotion")).to_have_js_property("checked",True)
        # Use a fixed budget for the exact particle-count assertions below.
        page.locator("#rpbAdaptiveMotion").evaluate("el=>el.click()")
        page.locator("#rpbCalibrationOpen").click()
        expect(page.locator("#rpbCalibration")).to_be_visible()
        expect(page.locator("#rpbCalApply")).to_be_disabled()
        page.locator('#rpbCalibration [data-close="rpbCalibration"]').click()
        expect(page.locator("#rpbCalibration")).to_be_hidden()
        expect(page.locator("#rpbSettingsAccount")).to_have_count(0)
        page.locator('#settings [data-close="settings"]').first.click()
        page.locator('#headerName').locator('xpath=ancestor::button[1]').click()
        page.locator('#tempoProfile').get_by_role('button', name='Iniciar sesión').click()
        expect(page.locator("#accountDialog")).to_be_visible()
        expect(page.locator("#accountGuest a[href='alpha0343.html']")).to_have_count(0)
        expect(page.locator("#accountLogin")).to_be_disabled()
        expect(page.locator("#accountRegister")).to_be_disabled()
        expect(page.locator("#rpbOfflineAccount")).to_be_visible()
        expect(page.locator("#rpbOfflineAccount")).to_contain_text("Juega como invitado")
        expect(page.locator("#rpbOfflineAccount [data-close=accountDialog]")).to_be_visible()
        expect(page.locator("#accountMenu")).to_be_hidden()
        expect(page.locator("#accountLoginView")).to_be_hidden()
        expect(page.locator("#accountRegisterView")).to_be_hidden()
        expect(page.locator("#accountRecoverView")).to_be_hidden()
        page.locator("#accountClose").click()
        if width in [393,1366]:
            if device=="mobile":
                page.locator("#rpbMobileMore").click()
                page.locator('#rpbMobileMenu [data-rpb-open="settingsBtn"]').click()
            else: page.locator("#settingsBtn").click()
            expect(page.locator("#videoQuality")).to_have_value("lite" if device=="mobile" else "hd")
            expect(page.locator("#pcPixiNotes,#pcPixiCharacters,#mobilePixiNotes,#mobilePixiCharacters")).to_have_count(0)
            expect(page.locator("[data-rpb-auto-notes]:visible")).to_be_visible()
            page.locator("#videoEnabled").check()
            quality="hd" if device=="mobile" else "lite"
            page.locator("#videoQuality").select_option(quality)
            page.locator("#saveSettings").click()
            if device=="mobile":
                page.locator("#rpbMobileMore").click()
                page.locator('#rpbMobileMenu [data-rpb-open="settingsBtn"]').click()
            else: page.locator("#settingsBtn").click()
            expect(page.locator("#videoQuality")).to_have_value(quality)
            assert page.evaluate("RPBRenderPreferences.enabled('notes')===RPBRenderPreferences.probe()")
            assert page.evaluate("CherryMotion.backend()")== "Canvas 2D sprites"
            assert page.evaluate("JSON.parse(localStorage.getItem('rpb-alpha035-dev.settings')).videoQuality")==quality
            expect(page.locator("#deviceProfile")).to_be_hidden()
            expect(page.locator("#deviceProfile")).to_have_value(device)
            expect(page.locator("[data-rpb-auto-notes]:visible")).to_be_visible()
            other="pc" if device=="mobile" else "mobile"
            prefs=page.evaluate("JSON.parse(localStorage.getItem('rpb-alpha035-dev.settings')).videoQualityByDevice")
            assert prefs[device]==quality and prefs[other]==("hd" if other=="pc" else "lite"),prefs
            page.locator("#videoEnabled").uncheck()
            expect(page.locator("#videoQuality")).to_be_disabled()
            page.locator("#videoEnabled").check()
            playback_quality="lite" if device=="mobile" else "hd"
            page.locator("#videoQuality").select_option(playback_quality)
            page.locator("#"+("mobileParticles" if device=="mobile" else "pcParticles")).check()
            page.locator("#saveSettings").click()
            print("PASS video preference persistence",device,flush=True)
            click_page("play")
            yokai.click()
            expect(page.locator(".song-title h2")).to_have_text("Yokai Watch ED 1")
            expect(page.locator("#songTempo")).to_have_text("125 BPM")
            for diff,notes in [("easy","211"),("normal","319"),("hard","712")]:
                page.locator('#difficulty [data-diff="'+diff+'"]').click()
                expect(page.locator("#songNoteCount")).to_have_text(notes)
            page.locator('#difficulty [data-diff="normal"]').click()
            # All current songs have a unique palette and title animation.
            themes=page.evaluate("""() => {
                const intro=document.querySelector('#intro'),h=intro.querySelector('h1'),original=intro.dataset.song,classes=intro.className;
                intro.classList.add('local-prelude','visible','title-enter');
                try{return ['aiscream','nakano','yokai-watch-ed-1','asphyxia-co-shu-nie'].map(id=>{
                    intro.dataset.song=id;
                    return [getComputedStyle(h).color,getComputedStyle(h).animationName];
                });}finally{intro.dataset.song=original;intro.className=classes;}
            }""")
            assert len({x[0] for x in themes})==4,themes
            if not page.evaluate("matchMedia('(prefers-reduced-motion: reduce)').matches"):
                assert len({x[1] for x in themes})==4,themes
            page.evaluate("""() => {
                window.rpbTitleAudio=[];
                window.rpbTitleStarted=null;
                const title=document.querySelector("#intro");
                new MutationObserver(()=>{if(title.classList.contains("local-prelude"))window.rpbTitleStarted??=performance.now()}).observe(title,{attributes:true,attributeFilter:["class"]});
                document.addEventListener('playing',event=>{
                    if(!['music','bg'].includes(event.target.id))return;
                    const title=document.querySelector('#intro'),a=event.target;
                    rpbTitleAudio.push({id:a.id,title:title.classList.contains('visible'),opacity:Number(getComputedStyle(title).opacity),time:a.currentTime,at:performance.now()});
                },true);
            }""")
            page.locator("#startNormal").click()
            expect(page.locator("#songLoad #rpbLoadingCover")).to_be_visible()
            expect(page.locator("#songLoad #loadTitle")).to_have_text("Yokai Watch ED 1")
            assert page.locator("#rpbLoadingCover").evaluate("e=>e.src.startsWith(\'blob:\')")
            assert page.locator("#rpbLoadingArtist").text_content().strip()
            expect(page.locator("#intro")).to_have_class(__import__("re").compile("local-prelude"),timeout=55000)
            expect(page.locator("#intro h1")).to_have_text("Yokai Watch ED 1")
            expect(page.locator("#intro")).to_have_css("background-image","none")
            expect(page.locator("#intro")).to_have_css("background-color","rgb(0, 0, 0)")
            expect(page.locator("#intro .song-intro-motif")).to_be_hidden()
            expect(page.locator("#intro .introline")).to_be_hidden()
            if not page.evaluate("matchMedia('(prefers-reduced-motion: reduce)').matches"):
                expect(page.locator("#intro .rpb-title-letter")).to_have_count(len("Yokai Watch ED 1".replace(" ","")))
                assert page.locator("#intro h1").get_attribute("aria-label")=="Yokai Watch ED 1"
            assert page.locator("#intro .song-intro-content").evaluate("e=>getComputedStyle(e).textAlign==='center'")
            assert page.evaluate("""() => {
                const a=document.querySelector('#music'),v=document.querySelector('#bg');
                return a.paused&&v.paused&&a.currentTime<.05&&v.currentTime<.05;
            }"""),"audio/video advanced during title"
            page.wait_for_timeout(900)
            assert page.evaluate("document.querySelector('#music').paused&&document.querySelector('#bg').paused"),"early media playback"
            page.wait_for_function("!document.getElementById('game').classList.contains('hidden') || !document.getElementById('songReady').classList.contains('hidden') || document.getElementById('songLoadStatus').textContent.startsWith('No se pudo cargar')",timeout=65000)
            if page.locator("#songReady").is_visible(): page.locator("#songReady").click()
            assert not page.locator("#songLoadStatus").inner_text().startswith("No se pudo cargar"),page.locator("#songLoadStatus").inner_text()
            expect(page.locator("#game")).to_be_visible()
            page.wait_for_function("document.getElementById(\'music\').currentTime > 0.5",timeout=15000)
            page.wait_for_function("document.getElementById('bg').readyState>=2 && !document.getElementById('bg').paused",timeout=20000)
            trace=page.evaluate("rpbTitleAudio")
            assert {x["id"] for x in trace}=={"music","bg"} and all(not x["title"] and x["opacity"]==0 for x in trace),trace
            dwell=page.evaluate("rpbTitleAudio.find(x=>x.id==='music').at-rpbTitleStarted")
            assert 4400<=dwell<=7500,dwell
            print("PASS extended title and audio/video start after fade",device,flush=True)
            expected_video="/assets/levels/yokai-watch-ed-1/background"+("-lite" if device=="mobile" else "")+".mp4"
            assert any(u.endswith(expected_video) for u in media_requests),media_requests
            assert page.evaluate("document.getElementById('bg').src.startsWith('blob:') && document.getElementById('music').src.startsWith('blob:')")
            assert page.evaluate("async p => (await RPBMediaCache.status()).files.some(f=>f.path===p)",expected_video.lstrip("/"))
            assert page.evaluate("Math.abs(document.getElementById('music').duration-251.69)<0.1")
            page.wait_for_function("Math.abs(document.getElementById('bg').currentTime-document.getElementById('music').currentTime)<0.5",timeout=12000)
            assert page.locator("#hud").evaluate("e=>getComputedStyle(e).visibility==='hidden' && Number(getComputedStyle(e).opacity)===0"),"HUD visible before chart start"
            assert page.locator("#tint").evaluate("e=>Number(getComputedStyle(e).opacity)===0"),"video dimmed during intro"
            page.evaluate("""() => {const c=CHERRY_LEVELS.find(x=>x.id==='yokai-watch-ed-1').chart;document.getElementById('music').currentTime=CBChart.startFor(c,'normal')+.05;}""")
            page.wait_for_function("document.getElementById('hud').classList.contains('visible') && !document.getElementById('game').classList.contains('chart-intro')")
            # Sample the actual canvas at the pressed receptor, then verify cleanup.
            # The button and backdrop must stay fixed during the effect.
            # Keep the judgment clock stable across the trusted keyboard event.
            perfect_key=page.evaluate("""() => {
                const settings=JSON.parse(localStorage.getItem('rpb-alpha035-dev.settings'));
                const chart=CHERRY_LEVELS.find(x=>x.id==='yokai-watch-ed-1').chart;
                const note=chart.charts.normal.find(n=>n.t>=music.currentTime+.05&&!n.hold);
                const receptor=document.querySelector('#verticalTargets [data-dir="'+note.d+'"]');
                const size=[receptor.offsetLeft,receptor.offsetTop,receptor.offsetWidth,receptor.offsetHeight];
                const time=note.t+settings.offset/1000-.018;
                Object.defineProperty(music,'currentTime',{configurable:true,get:()=>time});
                document.activeElement?.blur();
                return {key:settings.bindings[note.d],dir:note.d,size};
            }""")
            try:
                page.keyboard.press(perfect_key["key"])
                page.wait_for_function("""dir=>{
                    const c=document.querySelector('#boardFx canvas.lane-sparks');
                    const index=CB31.directions.indexOf(dir);
                    const x=Math.round(c.width*(index+.5)/4);
                    const width=Math.min(Math.floor(c.width/8),36);
                    return c.getContext('2d').getImageData(x-width,0,2*width,c.height)
                        .data.some((value,i)=>i%4===3&&value>0);
                }""",arg=perfect_key["dir"],timeout=1500)
                perfect_fx=page.evaluate("""({dir,size}) => {
                    const receptor=document.querySelector('#verticalTargets [data-dir="'+dir+'"]');
                    const after=[receptor.offsetLeft,receptor.offsetTop,receptor.offsetWidth,receptor.offsetHeight];
                    return {stable:size.every((value,index)=>value===after[index]),
                      grade:document.querySelector('#game').dataset.judgement,
                      extra:document.querySelectorAll('.perfect-key-fx,.perfect-camera-light,#boardFx .board-burst').length};
                }""",perfect_key)
                assert perfect_fx=={"stable":True,"grade":"perfect","extra":0},perfect_fx
                expect(page.locator('#boardFx canvas.lane-sparks')).to_have_count(1)
                page.wait_for_function("""()=>{
                    const c=document.querySelector('#boardFx canvas.lane-sparks');
                    return !c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(v=>v);
                }""",timeout=2000)
            finally:
                page.evaluate("delete music.currentTime")
            print("PASS graded canvas burst and cleanup",device,flush=True)
            if device=="mobile":
                # A long timing message used to create a third row over the touch controls.
                layout=page.evaluate("""() => {
                    const box=el=>el.getBoundingClientRect();
                    const controls=[...document.querySelectorAll('#game .touchkeys button')];
                    const panel=box(document.getElementById('skillPanel'));
                    const skill=box(document.getElementById('skillButton'));
                    const foot=box(document.querySelector('#game .rhythm-foot'));
                    return {bottom:Math.max(foot.bottom,skill.bottom,panel.bottom),height:skill.height,
                        pads:controls.map(el=>{
                            const r=box(el);
                            return {y:r.top,end:r.bottom,w:r.width,h:r.height,
                                free:[.15,.5,.85].every(k=>el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height*k)))};
                        })};
                }""")
                assert layout["height"]>=44 and len(layout["pads"])==4, layout
                for pad in layout["pads"]:
                    assert pad["free"] and min(pad["w"],pad["h"])>=44, layout
                    assert layout["bottom"]<=pad["y"] and pad["end"]<=height+1, layout
                for button in ["#pauseBtn","#fullBtn"]:
                    size=page.locator(button).bounding_box()
                    assert size and size["width"]>=43.99 and size["height"]>=43.99,(button,size)
            print("PASS real video playback and audio sync",device,playback_quality,flush=True)
            page.locator("#pauseBtn").click()
            expect(page.locator("#pauseOverlay")).to_be_visible()
            page.locator("#resumeBtn").click()
            page.wait_for_function("!document.getElementById('music').paused")
            before=page.evaluate("CBGame.profile().matches")
            # Verify the dedicated SOLO replay on both physical viewport profiles.
            # Seeking exercises layout and lifecycle, not full-song accuracy.
            expect(page.locator("#game")).to_have_attribute("data-mode","solo")
            avatar=page.locator("#game .stage .player-dancer")
            expect(avatar).to_be_visible()
            # At the countdown even an explicitly visible motion layer must stay suppressed.
            assert avatar.evaluate('''el=>{
                const game=el.closest('#game'), sprite=el.querySelector('#pSprite');
                const old=game.dataset.duel, child=document.createElement('canvas');
                child.style.visibility='visible';
                sprite.append(child);
                try {
                    game.dataset.duel='yes';
                    return getComputedStyle(sprite).display==='none' && !child.getClientRects().length;
                } finally {
                    child.remove();
                    if(old===undefined)delete game.dataset.duel;else game.dataset.duel=old;
                }
            }''')
            assert avatar.evaluate("""el=>getComputedStyle(el.querySelector('#pSprite')).display!=='none'""")
            a=avatar.bounding_box()
            assert a and a["width"]>0 and a["height"]>0,(device,a)
            assert avatar.evaluate("""el=>{
                const hud=el.closest('.hud'),oldTransition=el.style.transition;
                const wasOutro=hud.classList.contains('outro');
                el.style.transition='none';hud.classList.add('outro');
                const transform=new DOMMatrixReadOnly(getComputedStyle(el).transform);
                hud.classList.toggle('outro',wasOutro);el.style.transition=oldTransition;
                return Math.abs(transform.a-1)<.00001&&Math.abs(transform.d-1)<.00001;
            }"""), 'The outro must keep the avatar at its gameplay scale'
            page.evaluate("const a=document.getElementById('music');a.currentTime=Math.max(0,a.duration-0.25)")
            expect(page.locator("#resultOverlay")).to_be_visible(timeout=20000)
            expect(page.locator('#game[data-recital="solo"][data-recital-phase="review"] .recital-wave svg')).to_be_visible()
            expect(page.locator('#teamReview .recital-wave path[stroke]')).to_have_count(1)
            art=page.locator("#teamReview .cin-rows.solo .cin-art")
            expect(art).to_be_visible()
            box=art.bounding_box()
            assert box and box["height"]>=(115 if device=="mobile" else 210),(device,box)
            assert box["x"]>=-1 and box["x"]+box["width"]<=width+1,(device,box)
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),(device,"SOLO replay overflow")
            expect(page.locator("#teamReview .cin-skip")).to_be_visible()
            assert page.evaluate("document.getElementById('walletCount').textContent===CBGame.profile().coins.toLocaleString('es-PE')")
            # Exercise both paths through the same result lifecycle.
            if device=="pc":
                page.locator("#teamReview .cin-skip").click()
            expect(page.locator("#resultHome")).to_be_visible(timeout=25000)
            expect(page.locator('#game[data-recital-phase="score"] #recitalStats .recital-stat')).to_have_count(3)
            assert page.evaluate('''() => {
                const bounds = sel => document.querySelector(sel).getBoundingClientRect();
                const stats=bounds('#recitalStats'), grades=bounds('#resultGradeGrid'), actions=bounds('#winnerActions');
                const panel=document.querySelector('#resultOverlay .resultmodal');
                return stats.bottom<=grades.top+1 && grades.bottom<=actions.top+1 && panel.scrollWidth<=panel.clientWidth+1;
            }'''),(device,'recital layout')
            podium=page.locator("#teamWinner .winner-team-art").bounding_box()
            assert podium and min(podium["width"],podium["height"])>=130,(device,podium)
            expect(page.locator("#resultGradeGrid dd")).to_have_count(4)
            expect(page.locator("#rpbResultAnalysis summary")).to_be_visible()
            expect(page.locator("#rpbResultAnalysis .rpb-result-bars span")).to_have_count(16)
            assert page.evaluate("CBGame.profile().matches")==before+1
            page.locator("#resultHome").click()
            expect(page.locator("#songLoad")).to_have_class(__import__("re").compile("return-loading"))
            page.wait_for_function("songProgressLoad.value===100")
            expect(page.locator("#songLoad")).to_have_class(__import__("re").compile("loading-done"),timeout=3000)
            expect(page.locator("#songLoad")).to_be_hidden(timeout=3000)
            expect(page.locator("#rpbRigNotice")).to_be_hidden()
            expect(page.locator("#game[data-recital],#game[data-recital-film]")).to_have_count(0)
            expect(page.locator(".final-summary > #resultDetail")).to_have_count(1)
            print("PASS SOLO replay geometry and results transition",width,height,flush=True)
            expect(page.locator("#play")).to_be_visible()
            print("PASS audio and practice return",width,height,flush=True)
            # Exercise the new song on real media at both viewport profiles.
            click_page("play")
            asphyxia.click()
            page.locator('#difficulty [data-diff="hard"]').click()
            page.locator("#startNormal").click()
            expect(page.locator("#intro")).to_have_class(__import__("re").compile("local-prelude"),timeout=55000)
            expect(page.locator("#intro h1")).to_have_text("asphyxia")
            page.wait_for_function("!music.paused && music.currentTime>1.5",timeout=25000)
            page.wait_for_function("bg.readyState>=2 && !bg.paused",timeout=20000)
            assert abs(page.locator("#music").evaluate("a=>a.duration")-212.193)<.1
            assert any(u.endswith("/assets/levels/asphyxia-co-shu-nie/background"+("-lite" if device=="mobile" else "")+".mp4") for u in media_requests)
            expect(page.locator("#hud")).to_have_class(__import__("re").compile("visible"))
            # Real engine accepts an entire 3-key chord in reverse chart order.
            # Pin the chart clock while the three trusted input events cross
            # the test runner boundary. Real audio playback is checked above.
            chord=page.evaluate("""() => {
                const c=CBChart.withAlphaChords(CHERRY_LEVELS.find(l=>l.id==='asphyxia-co-shu-nie'));
                const ns=c.charts.hard,first=ns.find(n=>n.t<89 && ns.filter(q=>q.t===n.t).length===3);
                if(!first)throw Error('No test chord');
                const saved=JSON.parse(localStorage.getItem('rpb-alpha035-dev.settings')||'{}');
                const keys=saved.bindings||{left:'ArrowLeft',right:'ArrowRight',up:'ArrowUp',down:'ArrowDown'};
                const time=first.t+(Number(saved.offset)||0)/1000;
                let clock=time;
                Object.defineProperty(music,'currentTime',{configurable:true,get:()=>clock,set:value=>{clock=value;}});
                document.activeElement?.blur();
                return ns.filter(n=>n.t===first.t).reverse().map(n=>({dir:n.d,key:keys[n.d]}));
            }""")
            try:
                if device=="mobile":
                    for note in chord:
                        page.locator(f'.touchkeys [data-key="{note["dir"]}"]').tap()
                else:
                    for note in chord:
                        page.keyboard.down(note["key"])
                    for note in chord:
                        page.keyboard.up(note["key"])
                # A backwards tick refreshes the throttled HUD without advancing past the chord.
                page.evaluate("music.currentTime-=.001")
                expect(page.locator("#pAcc")).to_contain_text("3 combo",timeout=5000)
            finally:
                page.evaluate("delete music.currentTime")
            print("PASS three-note chord in reverse direction order",device,flush=True)
            # Ordinary Expert SOLO uses a deterministic flow; audio speed stays 1x.
            for fraction,minimum,maximum in [(0.66,84,94),(0.77,135,149),(0.81,84,96),(0.90,149,163)]:
                target=page.evaluate("""p=>{const ns=CBChart.withAlphaChords(CHERRY_LEVELS.find(l=>l.id==='asphyxia-co-shu-nie')).charts.hard;
                    const first=ns[0].t,last=Math.max(...ns.map(n=>n.t+(n.hold||0)));
                    return first+(last-first)*p+Number(JSON.parse(localStorage.getItem('rpb-alpha035-dev.settings')||'{}').offset||0)/1000;}""",fraction)
                page.evaluate("t=>music.currentTime=t",target)
                page.wait_for_function(r"""([lo,hi])=>{const rate=Number(document.querySelector('#rpbScrollRate').textContent.match(/\d+/)?.[0]);return rate>=lo&&rate<=hi}""",arg=[minimum,maximum],timeout=4000)
                assert page.evaluate("music.playbackRate===1 && bg.playbackRate===1")
            print("PASS Expert visual flow without audio speed changes",device,flush=True)
            # Reload the song before the following rest checks to avoid seeking backwards through consumed notes.
            page.locator("#pauseBtn").click()
            page.locator("#restartBtn").click()
            page.wait_for_function("!music.paused && music.currentTime>1.5",timeout=25000)
            page.evaluate("music.currentTime=94")
            page.wait_for_function("game.classList.contains('cinematic-rest')",timeout=10000)
            # Return before the rest ends, and retain the measured board geometry.
            board=page.locator("#runway")
            width_before=board.evaluate("e=>e.clientWidth")
            page.evaluate("music.currentTime=106.55")
            page.wait_for_function("!game.classList.contains('cinematic-rest') && getComputedStyle(document.querySelector('#hud .rhythm')).visibility==='visible'",timeout=10000)
            assert board.evaluate("e=>e.clientWidth")==width_before
            page.wait_for_function("Number(getComputedStyle(document.querySelector('#hud .rhythm')).opacity)>.95",timeout=3000)
            page.evaluate("music.currentTime=133")
            page.wait_for_function("music.currentTime>=133.05")
            assert not page.locator("#game").evaluate("e=>e.classList.contains('cinematic-rest')"),"Short rest must keep board visible"
            page.wait_for_function("Math.abs(bg.currentTime-music.currentTime)<.5",timeout=12000)
            page.evaluate("document.getElementById('pauseBtn').click()")
            expect(page.locator("#pauseOverlay")).to_be_visible()
            page.locator("#quitBtn").click()
            expect(page.locator("#songLoad")).to_have_class(__import__("re").compile("return-loading"))
            page.wait_for_function("songProgressLoad.value===100")
            expect(page.locator("#songLoad")).to_have_class(__import__("re").compile("loading-done"),timeout=3000)
            expect(page.locator("#songLoad")).to_be_hidden(timeout=3000)
            expect(page.locator("#play")).to_be_visible()
            print("PASS asphyxia expert real media, cinematic rest and board recovery",device,flush=True)
            # Segment training must never persist rewards, history, or an official record.
            click_page("play")
            asphyxia.click()
            before_practice=page.evaluate("CBGame.profile()")
            page.locator("#rpbPracticeOpen").click()
            expect(page.locator("#rpbPractice")).to_be_visible()
            page.locator("#rpbPracticeFrom").fill("0")
            page.locator("#rpbPracticeTo").fill("5")
            page.locator("#rpbPracticeRate").select_option("0.75")
            page.locator("#rpbRandomLanes").check()
            page.locator("#rpbScrollMode").select_option("wave")
            page.locator("#rpbPracticeGo").click()
            page.wait_for_function("!music.paused && music.currentTime>.5 && music.playbackRate===.75",timeout=55000)
            assert page.evaluate("bg.playbackRate") == .75
            expect(page.locator("#rpbScrollRate")).to_contain_text("%")
            assert page.evaluate("music.playbackRate===.75"),"Visual curve must not change audio rate"
            page.evaluate("music.currentTime=5.42")
            expect(page.locator("#rpbPracticeRepeat")).to_be_visible(timeout=10000)
            assert page.evaluate("CBGame.profile()")==before_practice
            assert page.evaluate("music.playbackRate===1 && bg.playbackRate===1")
            page.locator('#rpbPractice [data-close="rpbPractice"]').click()
            print("PASS isolated fragment training, reduced speed, and unchanged profile",device,flush=True)
            # Full-song challenge takes the original chart duration and leaves ranked profile unchanged.
            page.locator("#rpbPracticeOpen").click()
            page.locator("#rpbRandomLanes").check()
            page.locator("#rpbScrollMode").select_option("random")
            page.locator("#rpbChallengeGo").click()
            page.wait_for_function("!music.paused && music.currentTime>.5 && music.playbackRate===1",timeout=55000)
            expect(page.locator("#rpbScrollRate")).to_contain_text("%")
            page.evaluate("music.currentTime=Math.max(0,music.duration-.01)")
            expect(page.locator("#songLoad")).to_have_class(re.compile("return-loading"),timeout=15000)
            expect(page.locator("#rpbPracticeRepeat")).to_be_visible(timeout=10000)
            assert page.evaluate("CBGame.profile()")==before_practice
            page.locator('#rpbPractice [data-close="rpbPractice"]').click()
            print("PASS full challenge with random lanes, dynamic speed, unranked profile and original audio rate",device,flush=True)
            # Select English in the song card itself; confirm the actual resource and no ranked reward.
            gera.click()
            page.locator("#rpbPracticeLanguage").select_option("en")
            before_alt=page.evaluate("CBGame.profile()")
            with page.expect_request(lambda req: "/yokai-gera-gera-po/song-en.mp3" in req.url,timeout=30000):
                page.locator("#startNormal").click()
            page.wait_for_function("!music.paused && music.currentTime>.5",timeout=55000)
            assert page.evaluate("music.playbackRate===1")
            page.evaluate("music.currentTime=Math.max(0,music.duration-.01)")
            expect(page.locator("#rpbPracticeRepeat")).to_be_visible(timeout=15000)
            assert page.evaluate("CBGame.profile()")==before_alt
            page.locator('#rpbPractice [data-close="rpbPractice"]').click()
            print("PASS real English track selected from card, no ranked reward",device,flush=True)
            # A verified audio download remains playable when the required video cannot be fetched.
            target_video="assets/levels/yokai-watch-ed-1/background"+("-lite" if device=="mobile" else "")+".mp4"
            assert page.evaluate("path=>RPBMediaCache.remove([path])",target_video)
            requested=[]
            def missing_video(route):
                requested.append(route.request.url)
                route.fulfill(status=404,body="")
            blocked=re.compile(r"/"+re.escape(target_video)+r"\?rpbMedia=")
            page.route(blocked,missing_video)
            page.locator('#soloTracks [data-song="yokai-watch-ed-1"]').click()
            expect(page.locator("#songLoad")).to_be_hidden(timeout=12000)
            page.locator("#startNormal").click()
            expect(page.locator("#songAudioOnly")).to_be_visible(timeout=45000)
            expect(page.locator("#songReady")).to_have_text("Reintentar descarga")
            expect(page.locator("#songLoadStatus")).to_contain_text("solo con audio")
            assert requested, target_video
            page.locator("#songAudioOnly").click()
            page.wait_for_function("!music.paused && music.currentTime>.5",timeout=30000)
            assert page.evaluate("music.src.startsWith('blob:') && !bg.hasAttribute('src') && CBGame.tutorialPreferences().video===true")
            page.unroute(blocked,missing_video)
            print("PASS SOLO audio-only recovery preserves video preference",device,flush=True)
        assert page.evaluate("['cherrybeat04.profile','cherrybeat03.profile','cherrybeat02.profile','cherrybeat.profile','cherrybeat04.settings'].every(k=>localStorage.getItem(k)===JSON.stringify({releaseProbe:k,matches:42}))")
        assert not any("firebase" in u or "googleapis" in u for u in external),external
        assert not errors,errors
        print("PASS real game menus",width,height,device,flush=True)
        ctx.close()
    # Reopen with video disabled before startup. Audio and tutorial art must still load.
    if SHARD!="mobile":
        ctx=browser.new_context(viewport={"width":1366,"height":768},reduced_motion="reduce")
        ctx.add_init_script("""localStorage.setItem('rpb-alpha035-dev.settings',JSON.stringify({video:false,deviceProfile:'pc'}));""")
        page=ctx.new_page()
        startup_media=[]
        def track_startup(route):
            url=route.request.url
            if url.startswith(BASE+"/"):
                if url.split("?")[0].endswith((".mp3",".mp4")):
                    startup_media.append(url.split("?")[0])
                route.continue_()
            else:
                route.abort()
        page.route("**/*",track_startup)
        page.goto(BASE+"/",wait_until="domcontentloaded")
        expect(page.locator("html")).to_have_attribute("data-rpb-preflight","ready",timeout=60000)
        expect(page.locator("#rpbInitialTutorial")).to_have_text("9 / 9")
        expect(page.locator("#rpbInitialVideos")).to_have_text("0 / 0 · desactivados")
        assert any(u.endswith("/assets/tutorial/song.mp3") for u in startup_media),startup_media
        assert not any(u.endswith(".mp4") for u in startup_media),startup_media
        page.locator("#alphaNoticeContinue").click()
        page.locator("#bootStart").click()
        expect(page.locator("#boot")).to_be_hidden(timeout=65000)
        assert not any(u.endswith(".mp4") for u in startup_media),startup_media
        assert page.evaluate("RPBPreviewStatus().attempted.length===0")
        print("PASS saved video-off preference prevents startup and lobby video prefetch",flush=True)
        ctx.close()
    browser.close()

