"""Two real browser clients and the Firebase emulator exercise the eight Beta routes."""
import re
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

# Arena and the public client must ship the same exact release.
HOME = (Path(__file__).resolve().parents[2] / "index.html").read_text(encoding="utf-8")
RELEASE = re.search(r"<title>RPmods Beat — (Beta v[0-9]+\.[0-9]+\.[0-9]+)</title>", HOME)
assert RELEASE, "Missing public release version"
BASE = "http://127.0.0.1:8000"
ARENA = BASE + "/dev/alpha035/spark-lab.html?rpb-emulator=1&rpb-expert=1"
SONGS = {
    "aiscream": "5644274c",
    "nakano": "fe6b7059",
    "yokai-watch-ed-1": "265ff203",
    "asphyxia-co-shu-nie": "e58feeff",
    "yokai-gera-gera-po": "7e1085f0",
    "unity": "7c4f55e3",
    "dreamers": "81c40b67",
    "hana-ni-natte": "5cbc64ab",
}
ROOM_CODE = re.compile(r"Código: ([A-F0-9]{12})")


def enter(page, player, url):
    page.goto(url)
    page.locator("#email").fill(f"arena-{player}@example.invalid")
    page.locator("#password").fill("TestOnly-12345")
    page.locator("#loginSubmit").click()
    expect(page.locator("#create")).to_be_enabled(timeout=15000)


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
    a = browser.new_page(viewport={"width": 1366, "height": 768})
    b = browser.new_page(viewport={"width": 393, "height": 873}, is_mobile=True, has_touch=True)
    errors = []
    for page, player in [(a, "pc"), (b, "mobile")]:
        page.on("pageerror", lambda error: errors.append(str(error)))
        enter(page, player, ARENA)
        expect(page).to_have_title("RPmods Beat · Versus | " + RELEASE.group(1))
        assert page.locator("#songChoice option").evaluate_all("options=>options.map(option=>option.value)") == list(SONGS)

    # Launching GERA leaves both clients in gameplay, so run that case last.
    for song in sorted(SONGS, key=lambda key: key == "yokai-gera-gera-po"):
        route_hash = SONGS[song]
        requests = []

        def capture(request):
            if request.method == "PUT" and "/meta.json" in request.url:
                requests.append(request.post_data_json)

        a.on("request", capture)
        a.locator("#songChoice").select_option(song)
        a.locator("#difficulty").select_option("hard")
        cover = a.locator("#arenaSongCover")
        expect(cover).to_have_attribute("src", re.compile(r"/" + song + r"/cover\.jpg"))
        expect(cover).to_have_js_property("complete", True)
        assert cover.evaluate("img=>img.naturalWidth") > 0
        a.locator("#create").click()
        expect(a.locator("#roomCode")).to_have_text(ROOM_CODE, timeout=20000)
        code = ROOM_CODE.search(a.locator("#roomCode").inner_text())[1]
        a.remove_listener("request", capture)
        assert any(meta["song"] == song and meta["hash"] == route_hash for meta in requests), requests
        b.locator("#code").fill(code)
        b.locator("#join").click()
        for page in [a, b]:
            expect(page.locator("#roomCode")).to_contain_text(code)
            expect(page.locator("#roster .slot")).to_have_count(2)
            expect(page.locator("#prepare")).to_be_visible(timeout=20000)
        if song not in ("aiscream", "nakano"):
            for page in [a, b]:
                page.locator("#prepare").click()
            for page in [a, b]:
                expect(page.locator("#ready")).to_be_enabled(timeout=90000)
            if song == "yokai-gera-gera-po":
                for page in [a, b]:
                    page.locator("#ready").click()
                expect(a.locator("#start")).to_be_enabled(timeout=20000)
                a.locator("#start").click()
                for page in [a, b]:
                    expect(page.locator("#launch")).to_be_enabled(timeout=20000)
                    page.locator("#launch").click()
                    expect(page.frame_locator("#frame").locator("#game")).to_be_visible(timeout=30000)
                print("PASS GERA GERA PO Expert starts on desktop and mobile", flush=True)
                continue
        b.locator("#leave").click()
        expect(b.locator("#status")).to_have_text("Listo para jugar")
        a.locator("#leave").click()
        expect(a.locator("#status")).to_have_text("Listo para jugar")
        print("PASS Beta Expert private room and kit", song, flush=True)

    a.close()
    b.close()
    a, b = browser.new_page(), browser.new_page()
    for page, player, draw in [(a, "pc", 0.99), (b, "mobile", 0.01)]:
        page.on("pageerror", lambda error: errors.append(str(error)))
        enter(page, player, ARENA + "&rpb-mixed=1")
        page.evaluate("value=>{Math.random=()=>value}", draw)
    with a.expect_request(lambda req: req.method == "PUT" and "/meta.json" in req.url) as created:
        a.locator("#match").click()
    meta = created.value.post_data_json
    assert meta["song"] == "hana-ni-natte" and meta["hash"] == SONGS[meta["song"]] and meta["publicMatch"]
    expect(a.locator("#roomCode")).to_have_text(ROOM_CODE, timeout=20000)
    b.locator("#match").click()
    expect(b.locator("#roomCode")).to_have_text(a.locator("#roomCode").inner_text(), timeout=20000)
    expect(b.locator("#roster .slot")).to_have_count(2)
    print("PASS Beta Expert public matchmaking shares one room and one route", flush=True)
    assert not errors, errors
    browser.close()
