"""Local browser regression for wallet exchange, new artwork and ordered rewards."""
from http.server import ThreadingHTTPServer
from threading import Thread
from pathlib import Path
import os,runpy
from playwright.sync_api import sync_playwright,expect
root=Path(__file__).resolve().parents[2]
handler=runpy.run_path(str(root/'dev/alpha035/serve-alpha.py'))['Handler']
class Quiet(handler):
 def log_message(self,*_):pass
base='http://127.0.0.1:8101/'
with ThreadingHTTPServer(('127.0.0.1',8101),Quiet) as server:
 thread=Thread(target=server.serve_forever,daemon=True);thread.start()
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required','--enable-unsafe-swiftshader'])
   for device,w,h in [('pc',1440,900),('mobile',393,873)]:
    page=browser.new_page(viewport={'width':w,'height':h},is_mobile=device=='mobile',has_touch=device=='mobile',reduced_motion='reduce')
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
    page.goto(base)
    page.locator('#alphaNoticeContinue').click()
    assert page.locator('#deviceChooser').is_hidden() and page.locator('html').get_attribute('data-device')==device;page.locator('#bootStart').click()
    expect(page.locator('#boot')).to_be_hidden(timeout=65000)
    page.locator('#levelEventLater').click(timeout=15000)
    page.evaluate("CBGame.useProfile({...CBGame.profile(),tickets:10,coins:1165,rpbGacha:{shards:36,pity:{standard:{exotic:59,epic:0}}}})")
    page.locator('#rpbShardBalance').click()
    expect(page.locator('#rpbCurrencyGuide')).to_be_visible()
    page.locator('#rpbExchangeShards').click()
    assert page.evaluate('CBGame.profile().rpbGacha.shards')==26
    assert page.evaluate('CBGame.profile().tickets')==11
    page.locator('#rpbCurrencyGuide form button').click()
    page.evaluate("document.querySelector('.sidebar [data-page=gacha]').click()")
    page.evaluate("Math.random=()=>.04")
    if device=='pc':page.emulate_media(reduced_motion='no-preference')
    page.locator('#spinTen').click()
    expect(page.locator('.rpb-prize-stage')).to_be_visible(timeout=15000)
    for index in range(10):
     expect(page.locator('.rpb-prize-counter')).to_have_text(f'RECOMPENSA {index+1} / 10')
     expect(page.locator('.rpb-prize-next')).to_be_enabled(timeout=7000)
     expect(page.locator('.rpb-pull-signals li[data-revealed=yes]')).to_have_count(index+1)
     if index==0:
      page.screenshot(path=str(Path(os.environ['TEMP'])/f'rpb-collection-{device}.png'))
     page.locator('.rpb-prize-next').click()
    expect(page.locator('#gachaReveal')).to_be_visible()
    assert any(x['rarity']=='exotic' for x in page.evaluate('CBGame.profile().gachaHistory'))
    assert any(x['rarity']=='legendary' for x in page.evaluate('CBGame.profile().gachaHistory'))
    assert page.evaluate('CBGame.profile().tickets')==1
    assert page.evaluate('CBGame.profile().gachaHistory.length')==10
    page.locator('#gachaReveal .close-rewards').click()
    page.evaluate("document.querySelector('.sidebar [data-page=shop]').click()")
    expect(page.locator('#shopGrid .shop-item:visible').first).to_be_visible()
    page.wait_for_timeout(750)
    page.screenshot(path=str(Path(os.environ['TEMP'])/f'rpb-new-shop-{device}.png'))
    page.evaluate("document.querySelector('.sidebar [data-page=inventory]').click()")
    expect(page.locator('#wardrobeSprite')).to_be_visible(timeout=12000)
    page.wait_for_timeout(750)
    page.screenshot(path=str(Path(os.environ['TEMP'])/f'rpb-new-wardrobe-{device}.png'))
    if device=='pc':
     assert page.evaluate("(()=>{const grid=document.getElementById('inventoryGrid'),pager=document.getElementById('inventoryGridPager');return !pager||pager.getBoundingClientRect().top>=grid.getBoundingClientRect().bottom-1})()")
    assert not errors,errors
    print('PASS',device,'exchange, ordered ten rewards, premium tiers, single debit, summary',flush=True)
    page.close()
   browser.close()
 finally:
  server.shutdown();thread.join()
