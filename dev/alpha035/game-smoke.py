"""Chromium smoke test of the real experimental game (not just lab).
No production Firebase requests; uses existing game assets on localhost.
Run with a checkout served over HTTP. Does not prove hardware FPS or full-song scores.
"""
import sys
from playwright.sync_api import sync_playwright, expect
BASE=(sys.argv[1] if len(sys.argv)>1 else "http://127.0.0.1:8000").rstrip("/")
SIZES=[(360,640,"mobile"),(393,873,"mobile"),(1366,768,"pc"),(1920,1080,"pc")]
with sync_playwright() as p:
    browser=p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
    for width,height,device in SIZES:
        ctx=browser.new_context(viewport={"width":width,"height":height},is_mobile=device=="mobile",has_touch=device=="mobile")
        page=ctx.new_page()
        page.set_default_timeout(15000)
        errors=[]; external=[]; media_requests=[]
        page.on("pageerror",lambda e: errors.append(str(e)))
        def route_request(route):
            url=route.request.url
            if url.startswith(BASE+"/"):
                if url.endswith(".mp4"): media_requests.append(url)
                route.continue_()
            else:
                external.append(url)
                route.abort()
        page.route("**/*",route_request)
        ctx.add_init_script("""if(location.origin.startsWith('http://')){for(const k of ['cherrybeat04.profile','cherrybeat03.profile','cherrybeat02.profile','cherrybeat.profile','cherrybeat04.settings']){if(localStorage.getItem(k)===null)localStorage.setItem(k,JSON.stringify({releaseProbe:k,matches:42}));}}""")
        page.goto(BASE+"/",wait_until="domcontentloaded")
        page.wait_for_function("!!window.CBGame && !!window.RPBProgress && !!window.RPBGacha")
        assert page.evaluate("window.RPB_DEV_MODE && !CBOnline.configured && !CBOnline.active")
        expect(page.locator("#rpbOnlineDemoEntry")).to_be_hidden()
        expect(page.locator("#rpbStudioIntro")).to_be_visible()
        if width==393:
            expect(page.locator("#rpbStudioIntro")).to_have_attribute("data-scene","projects")
            expect(page.locator("#alphaNotice")).to_be_hidden()
            expect(page.locator("#boot")).to_be_hidden()
            expect(page.locator("#rpbStudioIntro")).to_have_attribute("data-scene","between",timeout=6000)
            expect(page.locator("#rpbStudioIntro")).to_have_attribute("data-scene","games",timeout=4000)
            expect(page.locator("#alphaNotice")).to_be_hidden()
            expect(page.locator("#boot")).to_be_hidden()
            expect(page.locator("#rpbStudioIntro")).to_be_hidden(timeout=6500)
            print("PASS full independent studio sequence",device,flush=True)
        else:
            page.locator("#rpbIntroSkip").click()
        expect(page.locator("#alphaNotice")).to_be_visible()
        page.locator("#alphaNoticeContinue").click()
        page.locator('[data-device-choice="'+device+'"]').click()
        expect(page.locator("#bootStart")).to_be_visible()
        expect(page.locator("#bootLoad")).to_be_hidden()
        page.locator("#bootStart").click()
        expect(page.locator("#bootProgress")).to_be_visible()
        progress=page.locator("#bootProgress").bounding_box()
        assert progress and progress["width"]>=width*.85,(width,progress)
        expect(page.locator("#boot")).to_have_class(__import__("re").compile("hidden"),timeout=65000)
        expect(page.locator("#home")).to_be_visible()
        expect(page.locator("a[href='alpha0343.html']")).to_have_count(0)
        assert page.title()=="RPmods Beat — Alpha 0.35"
        expect(page.locator("#rpbCrystalBalance")).to_have_text("0")
        expect(page.locator("#rpbShardBalance")).to_have_text("0")
        expect(page.locator("#rpbLobbyLevel")).to_have_text("Nivel 1")
        left=page.locator("#home .lobby-left").bounding_box();stage=page.locator("#home .lobby-stage").bounding_box();right=page.locator("#home .lobby-right").bounding_box()
        if device=="pc": assert left["x"]+left["width"]<=stage["x"]+1 and stage["x"]+stage["width"]<=right["x"]+1,(left,stage,right)
        else:
            actions=page.locator("#home .lobby-bottom").bounding_box()
            assert stage["y"]+stage["height"]<=actions["y"]+1 and actions["y"]+actions["height"]<=right["y"]+1 and right["y"]+right["height"]<=left["y"]+1,(left,stage,right,actions)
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
            assert boxes["scroll"]<=boxes["client"]+1,boxes
            assert [b["id"] for b in boxes["tabs"]]==["home","play","versus","gacha","more"],boxes
            assert all(b["x"]>=0 and b["right"]<=boxes["viewport"]+1 and b["width"]>=44 and b["height"]>=44 and b["bottom"]<=boxes["height"]+1 for b in boxes["tabs"]),boxes
            expect(page.locator("#rpbMobileMore")).to_be_visible()
        if device=="mobile":
            expect(page.locator(".rpb-mobile-nav")).to_be_visible()
            assert_dock()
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
            expect(page.locator(".rpb-mobile-nav")).to_be_hidden()
        # Device defaults and rotation must not discard the selected profile.
        expect(page.locator("#game")).to_have_attribute("data-lane","vertical" if device=="mobile" else "horizontal")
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
            # Even a saved PC gameplay preference must not restore the horizontal legacy menu.
            page.evaluate("document.documentElement.dataset.device='pc'")
            expect(page.locator(".sidebar")).to_be_hidden()
            assert_dock()
            page.evaluate("document.documentElement.dataset.device='mobile'")
            for compact_width,compact_height in [(320,568),(768,1024),(844,390)]:
                page.set_viewport_size({"width":compact_width,"height":compact_height})
                assert_dock()
                expect(page.locator(".sidebar")).to_be_hidden()
                page.locator("#rpbMobileMore").click()
                expect(page.locator("#rpbMobileMenu")).to_be_visible()
                page.locator('#rpbMobileMenu [data-close="rpbMobileMenu"]').click()
                expect(page.locator("#rpbMobileMenu")).to_be_hidden()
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
        left=page.locator("#gacha .gacha-left").bounding_box();right=page.locator("#gacha .gacha-right").bounding_box()
        if device=="mobile": assert left["y"]+left["height"] <= right["y"]+1,(left,right,"gacha overlap")
        page.locator("#buyTicket").click()
        assert page.evaluate("CBGame.profile().tickets")==1
        page.locator("#spinGacha").click()
        expect(page.locator("dialog.rpb-resonance")).to_be_visible()
        expect(page.locator("#rpbGachaSkip")).to_be_visible()
        page.locator("#rpbGachaSkip").click()
        expect(page.locator("dialog.rpb-resonance")).to_have_count(0)
        expect(page.locator("#rpbPityMeter")).to_be_visible()
        assert page.evaluate("CBGame.profile().tickets")==0
        assert page.evaluate("CBGame.profile().gachaHistory.length")==1
        page.locator("#gachaReveal .pull-grid .gacha-item").first.wait_for()
        page.locator("#gachaReveal .close-rewards").click()
        if width in [393,1366]:
            for _ in range(10): page.locator("#buyTicket").click()
            assert page.evaluate("CBGame.profile().tickets")==10
            page.locator("#spinTen").click()
            expect(page.locator("dialog.rpb-resonance")).to_be_visible()
            if device=="mobile": page.keyboard.press("Escape")
            expect(page.locator("dialog.rpb-resonance")).to_have_count(0,timeout=10000)
            expect(page.locator("#gachaReveal .pull-grid .gacha-item")).to_have_count(10)
            assert page.evaluate("CBGame.profile().tickets")==0
            assert page.evaluate("CBGame.profile().gachaHistory.length")==11
            page.locator("#gachaReveal .close-rewards").click()
            print("PASS real 10-pull reveal and single debit",device,flush=True)
        click_page("shop")
        preview=page.locator("#shopGrid .item-art[role=button]").first
        preview.click()
        expect(page.locator("#shopFocusName")).to_have_text(preview.get_attribute("aria-label").replace("Vista previa de ",""))
        page.locator("#shopGridSearch").fill("Aurora Stage")
        expect(page.locator("#shopGrid .shop-item:visible")).to_have_count(1)
        expect(page.locator("#shopGrid .shop-item:visible")).to_contain_text("Aurora Stage")
        page.locator("#shopGridSearch").fill("no-result-rpb-1234")
        expect(page.locator("#shopGridEmpty")).to_be_visible()
        page.locator("#shopGridSearch").clear()
        expect(page.locator("#shopGridEmpty")).to_be_hidden()
        click_page("inventory")
        page.locator("#inventoryGridSearch").fill("no-result-rpb-1234")
        expect(page.locator("#inventoryGridEmpty")).to_be_visible()
        page.locator("#inventoryGridSearch").clear()
        click_page("profile")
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
        for name in ["versus","play","home"]: click_page(name)
        click_page("versus")
        expect(page.locator("#rpbOnlineMain")).to_be_visible()
        expect(page.locator("#rpbTraining .arena-select")).to_be_hidden()
        page.locator("#rpbTraining summary").click()
        expect(page.locator("#rpbTraining .arena-select")).to_be_visible()
        for size in range(1,6):
            page.locator(f'#teamModes [data-team="{size}"]').click()
            page.locator("#matchSearch").click()
            expect(page.locator("#queue")).to_be_visible()
            expect(page.locator("#queue .rpb-queue-team")).to_have_count(2)
            expect(page.locator("#queue .rpb-queue-slot")).to_have_count(size*2)
            expect(page.locator("#queueText")).to_contain_text("simulados")
            if size==5 and device=="mobile":
                page.set_viewport_size({"width":height,"height":width})
                expect(page.locator("#cancelQueue")).to_be_visible()
            if size%2:
                page.locator("#cancelQueue").click()
            else:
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
        page.locator("#rpbSettingsAccount").click()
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
            prefix="mobile" if device=="mobile" else "pc"
            other_prefix="pc" if device=="mobile" else "mobile"
            page.locator("#"+prefix+"PixiNotes").check()
            page.locator("#"+prefix+"PixiCharacters").check()
            page.locator("#videoEnabled").check()
            quality="hd" if device=="mobile" else "lite"
            page.locator("#videoQuality").select_option(quality)
            page.locator("#saveSettings").click()
            if device=="mobile":
                page.locator("#rpbMobileMore").click()
                page.locator('#rpbMobileMenu [data-rpb-open="settingsBtn"]').click()
            else: page.locator("#settingsBtn").click()
            expect(page.locator("#videoQuality")).to_have_value(quality)
            expect(page.locator("#"+prefix+"PixiNotes")).to_be_checked()
            expect(page.locator("#"+prefix+"PixiCharacters")).to_be_checked()
            assert page.evaluate("RPBRenderPreferences.enabled('notes') && RPBRenderPreferences.enabled('characters')")
            page.locator("#"+prefix+"PixiNotes").uncheck()
            page.locator("#"+prefix+"PixiCharacters").uncheck()
            assert page.evaluate("JSON.parse(localStorage.getItem('rpb-alpha035-dev.settings')).videoQuality")==quality
            # Switching the device selector must restore each profile's own preference.
            other="pc" if device=="mobile" else "mobile"
            page.locator("#deviceProfile").select_option(other)
            expect(page.locator("#"+other_prefix+"PixiNotes")).not_to_be_checked()
            expect(page.locator("#"+other_prefix+"PixiCharacters")).not_to_be_checked()
            expect(page.locator("#videoQuality")).to_have_value("hd" if other=="pc" else "lite")
            page.locator("#videoQuality").select_option("lite" if other=="pc" else "hd")
            page.locator("#deviceProfile").select_option(device)
            expect(page.locator("#videoQuality")).to_have_value(quality)
            page.locator("#deviceProfile").select_option(other)
            expect(page.locator("#videoQuality")).to_have_value("lite" if other=="pc" else "hd")
            page.locator("#deviceProfile").select_option(device)
            page.locator("#videoEnabled").uncheck()
            expect(page.locator("#videoQuality")).to_be_disabled()
            page.locator("#videoEnabled").check()
            playback_quality="lite" if device=="mobile" else "hd"
            page.locator("#videoQuality").select_option(playback_quality)
            page.locator("#saveSettings").click()
            print("PASS video preference persistence",device,flush=True)
            click_page("play")
            page.locator("#startNormal").click()
            page.wait_for_function("!document.getElementById('game').classList.contains('hidden') || !document.getElementById('songReady').classList.contains('hidden') || document.getElementById('songLoadStatus').textContent.startsWith('No se pudo cargar')",timeout=65000)
            if page.locator("#songReady").is_visible(): page.locator("#songReady").click()
            assert not page.locator("#songLoadStatus").inner_text().startswith("No se pudo cargar"),page.locator("#songLoadStatus").inner_text()
            expect(page.locator("#game")).to_be_visible()
            page.wait_for_function("document.getElementById(\'music\').currentTime > 0.5",timeout=15000)
            page.wait_for_function("document.getElementById('bg').readyState>=2 && !document.getElementById('bg').paused",timeout=20000)
            expected_video="/background-lite.mp4" if device=="mobile" else "/background.mp4"
            assert any(u.endswith(expected_video) for u in media_requests),media_requests
            page.wait_for_function("Math.abs(document.getElementById('bg').currentTime-document.getElementById('music').currentTime)<0.5",timeout=12000)
            if device=="mobile":
                for button in ["#pauseBtn","#fullBtn"]:
                    size=page.locator(button).bounding_box()
                    assert size and size["width"]>=44 and size["height"]>=44,(button,size)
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
            a=avatar.bounding_box()
            assert a and a["width"]>0 and a["height"]>0,(device,a)
            page.evaluate("const a=document.getElementById('music');a.currentTime=Math.max(0,a.duration-0.25)")
            expect(page.locator("#resultOverlay")).to_be_visible(timeout=20000)
            art=page.locator("#teamReview .cin-rows.solo .cin-art")
            expect(art).to_be_visible()
            box=art.bounding_box()
            assert box and box["height"]>=(115 if device=="mobile" else 210),(device,box)
            assert box["x"]>=-1 and box["x"]+box["width"]<=width+1,(device,box)
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),(device,"SOLO replay overflow")
            expect(page.locator("#resultHome")).to_be_visible(timeout=25000)
            assert page.evaluate("CBGame.profile().matches")==before+1
            page.locator("#resultHome").click()
            print("PASS SOLO replay geometry and results transition",width,height,flush=True)
            expect(page.locator("#home")).to_be_visible()
            print("PASS audio and practice return",width,height,flush=True)
        assert page.evaluate("['cherrybeat04.profile','cherrybeat03.profile','cherrybeat02.profile','cherrybeat.profile','cherrybeat04.settings'].every(k=>localStorage.getItem(k)===JSON.stringify({releaseProbe:k,matches:42}))")
        assert not any("firebase" in u or "googleapis" in u for u in external),external
        assert not errors,errors
        print("PASS real game menus",width,height,device,flush=True)
        ctx.close()
    browser.close()
