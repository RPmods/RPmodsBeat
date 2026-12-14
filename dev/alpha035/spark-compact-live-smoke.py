"""Local emulator regression for the compact arena, social inbox and a party duel."""
import json
import os
from urllib.parse import urlsplit
from urllib.request import Request, urlopen
from uuid import uuid4
from playwright.sync_api import sync_playwright, expect

BASE = "http://127.0.0.1:8000"
URL = BASE + "/dev/alpha035/spark-lab.html?rpb-emulator=1&rpb-party-ui=1&rpb-auto=1"
PASSWORD = "TestOnly-12345"
RUN = uuid4().hex[:6]
LOCAL_PORTS = {8000, 9000, 9099}


def local_requests(route):
    url = urlsplit(route.request.url)
    if url.scheme == "http" and url.hostname == "127.0.0.1" and url.port in LOCAL_PORTS:
        route.continue_()
    else:
        route.abort()



def player(label):
    name = label + " " + RUN
    email = label.lower() + "." + RUN + "@example.invalid"
    with urlopen(Request(
        "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key",
        data=json.dumps({"email": email, "password": PASSWORD, "returnSecureToken": True}).encode(),
        headers={"Content-Type": "application/json"},
    )) as reply:
        uid = json.load(reply)["localId"]
    with urlopen(Request(
        "http://127.0.0.1:9000/users/" + uid + ".json?ns=demo-rpb-alpha035-default-rtdb",
        data=json.dumps({"profile": {"name": name, "char": "ruby"}}).encode(),
        method="PUT", headers={"Content-Type": "application/json", "Authorization": "Bearer owner"},
    )):
        pass
    return name, email


def social(page, tab="friends"):
    toggle = page.locator("#arenaSocialOpen")
    if toggle.get_attribute("aria-expanded") != "true":
        toggle.click()
    expect(toggle).to_have_attribute("aria-expanded", "true")
    page.locator('#arenaSocialTabs [data-tab="' + tab + '"]').click()


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("RPB_CHROMIUM"))
    format_name = os.getenv("RPB_PARTY_FORMAT", "duel")
    count = int(os.getenv("RPB_PARTY_SIZE", "3"))
    players = [player(label) for label in ["Leader", "Rival", "Guest", "Fourth", "Fifth"][:count]]
    pages = []
    errors = []
    for i, (name, email) in enumerate(players):
        page = browser.new_page(
            viewport={"width": 360 if i == 1 else 1366, "height": 640 if i == 1 else 768},
            is_mobile=i == 1, has_touch=i == 1,
        )
        page.route("**/*", local_requests)
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(URL)
        page.locator("#email").fill(email)
        page.locator("#password").fill(PASSWORD)
        page.locator("#loginSubmit").click()
        expect(page.locator("#authDialog")).to_be_hidden(timeout=15000)
        expect(page.locator("#rpbPartySlots .rpb-party-seat")).to_have_count(5)
        expect(page.locator("#rpbPartySlots .rpb-party-seat").first).to_contain_text(name, timeout=12000)
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        assert page.evaluate("document.querySelector('main').getBoundingClientRect().height<=innerHeight+2")
        pages.append(page)
    host, rival, guest = pages[:3]
    rival.locator('#arenaViews [data-view="match"]').click()
    expect(rival.locator("#arenaFormats")).to_be_visible()
    expect(rival.locator("#rpbParty")).to_be_hidden()
    assert rival.evaluate("document.querySelector('main').getBoundingClientRect().height<=innerHeight+2")
    rival.locator('#arenaViews [data-view="party"]').click()

    # Add and accept a friend using the same public directory and inbox as the live arena.
    social(rival)
    expect(rival.locator("#workspace")).to_be_hidden()
    assert rival.locator("#arenaSocial").evaluate("el=>getComputedStyle(el).position")=="relative"
    social(host)
    assert host.evaluate("""() => {
        const box = id => document.getElementById(id).getBoundingClientRect();
        return box('workspace').right <= box('arenaSocial').left && !document.querySelector('dialog[open]');
    }""")
    host.locator("#arenaSocialClose").click()
    expect(rival.locator("#arenaSocialStatus")).to_be_empty(timeout=12000)
    rival.locator("#arenaSocialClose").click()
    social(host, "add")
    host.locator("#arenaFriendID").fill(players[1][0])
    host.locator("#arenaFriendForm button").click()
    expect(host.locator("#arenaSocialStatus")).to_contain_text("Solicitud enviada", timeout=12000)
    host.locator("#arenaSocialClose").click()
    expect(rival.locator("#arenaActivityToast")).to_contain_text("solicitud de amistad", timeout=18000)
    rival.locator("#arenaActivityToastOpen").click()
    rival.locator("#arenaRequests").get_by_role("button", name="Aceptar").click()
    rival.locator("#arenaSocialClose").click()

    host.locator("#rpbPartyCreatePrivate").click()
    expect(host.locator("#rpbPartyState")).to_contain_text("Eres el líder")
    social(rival)
    rival.locator("#arenaFriends").get_by_role("button", name="Solicitar unirme").click(timeout=25000)
    expect(rival.locator("#arenaSocialStatus")).to_contain_text("Solicitud enviada")
    rival.locator("#arenaSocialClose").click()
    expect(host.locator("#arenaActivityToast")).to_contain_text("pidió entrar", timeout=18000)
    host.locator("#arenaActivityToastOpen").click()
    host.locator("#arenaGroupActivity").get_by_role("button", name="Aceptar").click()
    host.locator("#arenaSocialClose").click()
    expect(rival.locator("#arenaActivityToast")).to_contain_text("invitó", timeout=18000)
    rival.locator("#arenaActivityAccept").click()
    expect(rival.locator("#arenaActivityToastTitle")).to_have_text("Confirmado",timeout=15000)
    expect(rival.locator("#arenaActivityAccept")).to_be_hidden()
    for page in [host, rival]:
        expect(page.locator('#rpbPartySlots [data-occupied="yes"]')).to_have_count(2, timeout=18000)

    # A third member remains in the original party while the duel plays.
    host.locator("#rpbPartyCodesOpen").click()
    host.locator("#rpbPartyCreate").click()
    code = host.locator("#rpbPartyCode")
    expect(code).to_be_visible()
    for page in pages[2:]:
        page.locator("#rpbPartyCodesOpen").click()
        page.locator("#rpbPartyInput").fill(code.inner_text())
        page.locator("#rpbPartyJoin").click()
        expect(page.locator("#rpbPartyCodes")).to_be_hidden()
    host.locator("#rpbPartyCodesClose").click()
    expect(host.locator('#rpbPartySlots [data-occupied="yes"]')).to_have_count(count, timeout=15000)
    host.locator('#arenaModes [data-mode="private"]').click()
    host.locator("#songChoice").select_option("nakano")
    host.locator("#difficulty").select_option("normal")
    expect(host.locator("#rpbPartyDuel")).to_be_visible()
    host.locator("#rpbPartyFormat").select_option(format_name)
    playing = count
    if format_name == "duel":
        host.locator("#rpbPartyDuelOpponent").select_option(label=players[1][0])
        playing = 2
    elif format_name == "pairs":
        playing = 4
    host.locator("#rpbPartyDuelStart").click()
    if format_name != "duel":
        expect(host.locator("#roomCode")).to_have_text("2v2 privado del grupo" if format_name == "pairs" else "Todos contra todos", timeout=15000)

    for page in pages[playing:]:
        expect(page.locator("#rpbPartyState")).to_contain_text("Hay una partida interna en curso", timeout=18000)
        expect(page.locator("#frameOverlay")).to_be_hidden()
    for page in pages[:playing]:
        expect(page.locator("#frameOverlay")).to_have_attribute("data-phase", "playing", timeout=110000)
        expect(page.locator("#roster .slot:visible")).to_have_count(playing)
    checkpoint=host.evaluate("""() => Object.entries(sessionStorage).find(([key])=>key.startsWith('rpb-alpha035-dev.spark.'))?.[1]""")
    room_id=json.loads(checkpoint)["id"]
    with urlopen(Request("http://127.0.0.1:9000/rpbSparkV1/"+room_id+"/meta.json?ns=demo-rpb-alpha035-default-rtdb",headers={"Authorization":"Bearer owner"})) as response:
        meta=json.load(response)
    assert (meta["song"],meta["difficulty"])==("nakano","normal"),meta
    print(f"PASS {format_name} with {playing} players and {count-playing} in waiting", flush=True)
    if format_name=="duel":
        child=host.frame_locator("#frame")
        expect(child.locator("#hud")).to_have_class(__import__("re").compile("visible"),timeout=30000)
        host.wait_for_function("Object.keys(sessionStorage).some(key=>key.startsWith('rpb-alpha035-dev.spark.'))")
        state=host.evaluate("""() => Object.entries(sessionStorage).find(([key])=>key.startsWith('rpb-alpha035-dev.spark.'))?.[1]""")
        assert state, "Match checkpoint expected"
        match=json.loads(state)
        child.locator("#game").evaluate("""() => {
            requestAnimationFrame(() => {
                for(let i=0;i<4;i++)window.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true}));
            });
        }""")
        expect(host.locator("#arenaMessageTitle")).to_have_text("Partida interrumpida")
        expect(host.locator("#frameOverlay")).to_be_hidden()
        expect(rival.locator("#frameOverlay")).to_have_attribute("data-phase","playing")
        departure_url="http://127.0.0.1:9000/rpbSparkV1/"+match["id"]+"/departures/"+str(match["slot"])+".json?ns=demo-rpb-alpha035-default-rtdb"
        from time import monotonic, sleep
        deadline=monotonic()+10
        while True:
            with urlopen(Request(departure_url,headers={"Authorization":"Bearer owner"})) as response:
                if isinstance(json.load(response),int):break
            assert monotonic()<deadline,"Existing abandonment was not recorded"
            sleep(.15)
        host.locator("#arenaMessageAccept").click()
        print("PASS fair-play exit uses the existing departure record and the rival continues",flush=True)
    assert not errors, errors
    print("PASS compact phone views, friend request, presence, join approval, invite notification and direct invitation acceptance", flush=True)
