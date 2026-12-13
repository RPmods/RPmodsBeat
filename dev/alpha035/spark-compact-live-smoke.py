"""Local emulator regression for the compact arena, social inbox and a party duel."""
import json
from urllib.request import Request, urlopen
from uuid import uuid4
from playwright.sync_api import sync_playwright, expect

BASE = "http://127.0.0.1:8000"
URL = BASE + "/dev/alpha035/spark-lab.html?rpb-emulator=1&rpb-party-ui=1&rpb-auto=1"
PASSWORD = "TestOnly-12345"
RUN = uuid4().hex[:6]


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
    if not page.locator("#arenaSocial").is_visible():
        page.locator("#arenaSocialOpen").click()
    page.locator('#arenaSocialTabs [data-tab="' + tab + '"]').click()


with sync_playwright() as playwright:
    browser = playwright.chromium.launch()
    players = [player(label) for label in ["Leader", "Rival", "Guest"]]
    pages = []
    errors = []
    for i, (name, email) in enumerate(players):
        page = browser.new_page(
            viewport={"width": 360 if i == 1 else 1366, "height": 640 if i == 1 else 768},
            is_mobile=i == 1, has_touch=i == 1,
        )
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
    host, rival, guest = pages
    rival.locator('#arenaViews [data-view="match"]').click()
    expect(rival.locator("#arenaFormats")).to_be_visible()
    expect(rival.locator("#rpbParty")).to_be_hidden()
    assert rival.evaluate("document.querySelector('main').getBoundingClientRect().height<=innerHeight+2")
    rival.locator('#arenaViews [data-view="party"]').click()

    # Add and accept a friend using the same public directory and inbox as the live arena.
    social(rival)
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
    rival.locator("#arenaActivityToastOpen").click()
    rival.locator("#arenaGroupActivity").get_by_role("button", name="Unirme").click()
    for page in [host, rival]:
        expect(page.locator('#rpbPartySlots [data-occupied="yes"]')).to_have_count(2, timeout=18000)

    # A third member remains in the original party while the duel plays.
    host.locator("#rpbPartyCodesOpen").click()
    host.locator("#rpbPartyCreate").click()
    code = host.locator("#rpbPartyCode")
    expect(code).to_be_visible()
    guest.locator("#rpbPartyCodesOpen").click()
    guest.locator("#rpbPartyInput").fill(code.inner_text())
    guest.locator("#rpbPartyJoin").click()
    guest.locator("#rpbPartyCodesClose").click()
    host.locator("#rpbPartyCodesClose").click()
    expect(host.locator('#rpbPartySlots [data-occupied="yes"]')).to_have_count(3, timeout=15000)
    host.locator("#rpbPartyDuel summary").click()
    host.locator("#rpbPartyDuelOpponent").select_option(label=players[1][0])
    host.locator("#rpbPartyDuelStart").click()
    expect(guest.locator("#rpbPartyState")).to_contain_text("Hay un duelo en curso", timeout=18000)
    expect(guest.locator("#frameOverlay")).to_be_hidden()
    for page in [host, rival]:
        expect(page.locator("#frameOverlay")).to_have_attribute("data-phase", "playing", timeout=110000)
        expect(page.locator("#roster .slot")).to_have_count(2)
    assert not errors, errors
    print("PASS compact phone views, friend request, presence, join approval, invite notification and reserved 1v1 with an observer", flush=True)
