"""Real viewport/animation checks for Resonance. Uses no external services."""
from http.server import ThreadingHTTPServer
from threading import Thread
from pathlib import Path
import os,runpy,sys
from playwright.sync_api import sync_playwright,expect

root=Path(__file__).resolve().parents[2]
handler=runpy.run_path(str(root/'dev/alpha035/serve-alpha.py'))['Handler']
class Quiet(handler):
 def log_message(self,*_):pass
base='http://127.0.0.1:8105/'
out=Path(os.environ.get('TEMP','/tmp'))/'rpb-resonance-studio'
out.mkdir(exist_ok=True)

def visible_bounds(page,selectors):
 for selector in selectors:
  node=page.locator(selector)
  expect(node).to_be_visible()
  box=node.bounding_box();size=page.viewport_size
  assert box['x']>=-1 and box['y']>=-1,(selector,box,size)
  assert box['x']+box['width']<=size['width']+1,(selector,box,size)
  assert box['y']+box['height']<=size['height']+1,(selector,box,size)
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'), 'Horizontal overflow'

with ThreadingHTTPServer(('127.0.0.1',8105),Quiet) as server:
 thread=Thread(target=server.serve_forever,daemon=True);thread.start()
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required','--enable-unsafe-swiftshader'])
   for device,w,h in [('pc',1440,900),('mobile',393,873)]:
    page=browser.new_page(viewport={'width':w,'height':h},is_mobile=device=='mobile',has_touch=device=='mobile',reduced_motion='reduce')
    errors=[];missing=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('response',lambda r:missing.append(r.url) if r.status>=400 else None)
    page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
    page.goto(base)
    page.locator('#alphaNoticeContinue').click(timeout=65000)
    assert page.locator('#deviceChooser').is_hidden() and page.locator('html').get_attribute('data-device')==device;page.locator('#bootStart').click()
    if page.evaluate('RPBTutorial.needsOffer()'):
        expect(page.locator('#rpbTutorialOffer')).to_be_visible(timeout=60000)
        page.locator('#tutOfferNo').click()
    expect(page.locator('#boot')).to_be_hidden(timeout=65000)
    page.locator('#levelEventLater').click(timeout=15000)
    expect(page.locator('#songLoad')).to_be_hidden(timeout=12000)
    # A first-time player can dismiss the release notice before using lobby controls.
    expect(page.locator('#rpbRigNotice')).to_be_visible(timeout=3000)
    page.locator('#rpbRigNoticeClose').click()
    expect(page.locator('#rpbRigNotice')).to_be_hidden()
    assert page.evaluate("sessionStorage.getItem('rpb.notice.simple-motion.v3')")=="1"
    page.evaluate("CBGame.useProfile({...CBGame.profile(),tickets:20,coins:1200,rpbGacha:{shards:0,pity:{standard:{exotic:79,epic:0}}}})")
    page.evaluate("document.querySelector('.sidebar [data-page=gacha]').click()")
    # Reduced motion keeps each cover static and the free rehearsal accessible.
    expect(page.locator('#rpbStudioIntro .rpb-glyph')).to_have_count(0)
    covers=set()
    for banner in ['classic','shark','winter','all']:
     page.locator('#summonTabs [data-banner='+banner+']').click()
     cover=page.locator('#gacha .summon-showcase')
     expect(cover).to_have_attribute('data-banner',banner)
     covers.add(cover.evaluate("el=>getComputedStyle(el).getPropertyValue('--cover')"))
    assert len(covers)==4 and all('url(' in c for c in covers),covers
    sizes=[(1440,900),(1366,768),(1024,640),(900,650)] if device=='pc' else [(393,873),(360,640),(320,568),(667,375),(844,390),(873,393),(768,1024)]
    for width,height in sizes:
     page.set_viewport_size({'width':width,'height':height});page.wait_for_timeout(350)
     visible_bounds(page,['#rpbRehearse','#summonTabs','#summonName','#summonArt','#spinGacha','#spinTen','#buyTicket','#rpbPityPanel','#gacha .gacha-shortcuts'])
     for selector in ['#spinGacha','#spinTen','#buyTicket','[data-gacha-panel=history]']:
      box=page.locator(selector).bounding_box()
      assert box['width']>=44 and box['height']>=44,(selector,box)
      assert page.locator(selector).evaluate("""e=>{
       const r=e.getBoundingClientRect(),nav=document.querySelector('.rpb-mobile-nav'),main=document.querySelector('#shell .main');
       const limit=nav?.getClientRects().length?Math.min(main.getBoundingClientRect().bottom,nav.getBoundingClientRect().top):innerHeight;
       const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
       return r.bottom<=limit+1 && (hit===e||e.contains(hit));
      }"""),(selector,'Action is cropped or blocked')
     page.screenshot(path=str(out/f'{device}-{width}x{height}.png'))
     if device=='pc':
      assert page.locator('.sidebar').is_visible() and not page.locator('.rpb-mobile-nav').count()
     if width<1000:
      # Include actual geometry so a failing viewport is identifiable in CI.
      layout=page.evaluate("""() => {
       const box=s=>{const e=document.querySelector(s),r=e.getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,height:r.height,scrollHeight:e.scrollHeight,clientHeight:e.clientHeight}};
       return {show:box('.summon-showcase'),tabs:box('#summonTabs'),copy:box('.summon-copy'),title:box('#summonName')};
      }""")
      show,tabs,copy,title=(layout[k] for k in ('show','tabs','copy','title'))
      assert copy['top']>=tabs['bottom']-1 and copy['bottom']<=show['bottom']+1, ('Banner text overlaps the tabs or is cropped',device,width,height,layout)
      assert title['top']>=copy['top']-1 and title['bottom']<=show['bottom']+1, ('Banner title is cropped',device,width,height,layout)
      assert title['height']>0 and copy['scrollHeight']<=copy['clientHeight']+1, ('Banner copy overflow',device,width,height,layout)
     assert page.evaluate("""() => {
      const main=document.querySelector('#shell .main'),dock=document.querySelector('.rpb-mobile-nav');
      return main.scrollHeight<=main.clientHeight+1 && (!dock?.getClientRects().length||document.querySelector('#gacha').getBoundingClientRect().bottom<=dock.getBoundingClientRect().top+1);
     }"""), 'Gacha scrolls or overlaps the navigation dock'
    if '--layouts' in sys.argv:
     print('PASS',device,'layouts',flush=True);page.close();continue
    page.set_viewport_size({'width':w,'height':h})
    page.evaluate('Math.random=()=>.04')
    page.emulate_media(reduced_motion='no-preference')
    # Exercise the actual free preview, including a normal exit and an interruption.
    wallet="() => {const p=CBGame.profile();return [p.coins,p.tickets,p.rpbGacha,p.gachaHistory,p.owned]}"
    before=page.evaluate(wallet)
    page.locator('#rpbRehearse').click()
    expect(page.locator('#resonanceHarbor')).to_have_attribute('data-demo','true')
    expect(page.locator('#resonanceHarbor video')).to_have_count(0)
    expect(page.locator('.rpb-prize-next')).to_be_enabled(timeout=10000)
    expect(page.locator('.rpb-prize-acquisition')).to_have_text('MUESTRA · NO SE ENTREGA')
    visible_bounds(page,['.rpb-prize-art','.rpb-prize-stage h2','.rpb-prize-next'])
    # The rehearsal can switch to another rarity without touching the wallet.
    choices=page.locator('.harbor-replay button')
    expect(choices).to_have_count(4)
    visible_bounds(page,['.harbor-replay'])
    page.locator('.harbor-replay button[data-tier=legendary]').click()
    expect(page.locator('.rpb-prize-next')).to_be_enabled(timeout=10000)
    expect(page.locator('#resonanceHarbor')).to_have_attribute('data-rarity','legendary')
    expect(page.locator('.harbor-replay [aria-pressed=true]')).to_have_text('LEGENDARIO')
    page.locator('.rpb-prize-next').click()
    expect(page.locator('#resonanceHarbor')).to_have_count(0)
    page.locator('#rpbRehearse').click()
    page.keyboard.press('Escape')
    expect(page.locator('#resonanceHarbor')).to_have_count(0)
    expect(page.locator('#gachaReveal')).to_be_hidden()
    assert before==page.evaluate(wallet), 'Preview changed the profile'
    page.locator('#spinTen').click()
    expect(page.locator('.rpb-resonance')).to_be_visible()
    # Read the committed results from the same profile that paid for the draw.
    # The card front deliberately hides the exact premium rarity until its turn.
    tiers=page.evaluate("CBGame.profile().gachaHistory.slice(0,10).reverse().map(x=>x.rarity)")
    assert len(tiers)==10
    premium=[i for i,r in enumerate(tiers) if r in ('epic','legendary','exotic')]
    assert premium, 'Pity fixture must include a premium reward'
    expect(page.locator('.rpb-pull-signals li')).to_have_count(10)
    assert page.locator('.rpb-pull-signals li').evaluate_all("nodes=>nodes.map(n=>n.dataset.rarity)")==['mystery' if i in premium else 'rare' for i in range(10)]
    expect(page.locator('.rpb-pull-signals li[data-revealed=yes]')).to_have_count(0)
    expect(page.locator('.rpb-gate-prop')).to_be_visible()
    expect(page.locator('.rpb-vfx-canvas')).to_be_visible()
    page.wait_for_timeout(700)
    particle_stamp="""() => {
     const c=document.querySelector('.rpb-vfx-canvas'),data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
     let sum=0;for(let i=3;i<data.length;i+=4)sum+=data[i];return {sum,width:c.width};
    }"""
    first=page.evaluate(particle_stamp)
    page.wait_for_timeout(160)
    second=page.evaluate(particle_stamp)
    assert first['sum']>0 and second['sum']>0 and first['sum']!=second['sum'], 'Particles are missing or static'
    assert first['width']<=w*1.5+1, 'VFX canvas exceeds its DPR budget'
    if device=='pc':
     page.set_viewport_size({'width':3840,'height':2160});page.wait_for_timeout(180)
     assert page.evaluate("(()=>{const c=document.querySelector('.rpb-vfx-canvas');return c.width<=1920 && c.height<=1080})()"), '4K VFX exceeds its backing surface budget'
     page.set_viewport_size({'width':w,'height':h});page.wait_for_timeout(100)
    page.screenshot(path=str(out/f'{device}-charge.png'))
    expect(page.locator('.rpb-prize-stage')).to_be_visible(timeout=15000)
    for index in range(10):
     expect(page.locator('.rpb-prize-counter')).to_have_text(f'RECOMPENSA {index+1} / 10',timeout=13000)
     expect(page.locator('.rpb-pull-signals li[aria-current=step]')).to_have_count(1)
     assert page.locator('.rpb-prize-art').evaluate('''el=>{
       const animations=el.getAnimations().filter(animation=>!animation.effect.pseudoElement);
       return animations.length>0&&animations.every(animation=>animation.effect.getKeyframes().every(frame=>{
         const transform=frame.transform||'none';
         const matrix=new DOMMatrixReadOnly(transform);
         return !frame.filter&&(!frame.scale||frame.scale==='none'||frame.scale==='1')&&Math.abs(matrix.a-1)<.00001&&Math.abs(matrix.d-1)<.00001;
       }));
     }'''), 'Prize animation changes the equipped artwork scale or colors'
     expect(page.locator('.rpb-prize-next')).to_be_enabled(timeout=7000)
     expect(page.locator('.rpb-pull-signals li[data-revealed=yes]')).to_have_count(index+1)
     assert page.locator('.rpb-pull-signals li[data-revealed=yes]').evaluate_all("nodes=>nodes.map(n=>n.dataset.rarity)")==tiers[:index+1]
     assert page.locator('.rpb-pull-signals li').evaluate_all("nodes=>nodes.map(n=>n.dataset.rarity)")[index+1:]==['mystery' if i in premium else 'rare' for i in range(index+1,10)]
     expect(page.locator('.rpb-resonance')).to_have_attribute('data-rarity',tiers[index])
     visible_bounds(page,['.rpb-prize-art','.rpb-prize-stage h2','.rpb-prize-next','.rpb-pull-signals'])
     if index<2:page.screenshot(path=str(out/f'{device}-prize-{index}.png'))
     page.locator('.rpb-prize-next').click()
    expect(page.locator('#gachaReveal')).to_be_visible(timeout=15000)
    assert page.evaluate('CBGame.profile().tickets')==10
    assert page.evaluate('CBGame.profile().gachaHistory.length')==10
    page.wait_for_timeout(1000)  # Capture the completed summary entrance, not partially transparent cards.
    for width,height in sizes:
     page.set_viewport_size({'width':width,'height':height});page.wait_for_timeout(100)
     visible_bounds(page,['#gachaReveal .pull-heading','#gachaReveal .pull-grid','#gachaReveal .close-rewards'])
     page.screenshot(path=str(out/f'{device}-summary-{width}x{height}.png'))
    page.set_viewport_size({'width':w,'height':h})
    page.locator('#gachaReveal .close-rewards').click()
    # Escape safely completes the presentation without charging again or leaving a canvas behind.
    page.locator('#spinGacha').click()
    expect(page.locator('.rpb-resonance')).to_be_visible()
    page.keyboard.press('Escape')
    expect(page.locator('.rpb-resonance')).to_have_count(0)
    expect(page.locator('.rpb-vfx-canvas')).to_have_count(0)
    assert page.evaluate('CBGame.profile().tickets')==9
    page.locator('#gachaReveal .close-rewards').click()
    page.emulate_media(reduced_motion='reduce')
    # Force a premium reward so the reduced-motion individual reveal stays covered.
    page.evaluate('Math.random=()=>.001')
    page.locator('#spinGacha').click()
    expect(page.locator('.rpb-resonance')).to_have_attribute('data-presentation','still')
    expect(page.locator('.rpb-vfx-canvas')).to_have_count(0)
    expect(page.locator('.rpb-prize-next')).to_be_visible(timeout=7000)
    expect(page.locator('.rpb-prize-next')).to_be_enabled()
    for width,height in sizes:
     page.set_viewport_size({'width':width,'height':height});page.wait_for_timeout(100)
     visible_bounds(page,['.rpb-prize-art','.rpb-prize-stage h2','.rpb-prize-next','.rpb-pull-signals'])
    page.locator('.rpb-prize-next').click()
    expect(page.locator('#gachaReveal')).to_be_visible()
    assert page.evaluate('CBGame.profile().tickets')==8
    assert page.evaluate('CBGame.profile().gachaHistory.length')==12
    page.locator('#gachaReveal .close-rewards').click()
    # Reset only the fixture pity counters to force a non-premium outcome.
    page.evaluate("""()=>{const p=CBGame.profile();p.rpbGacha.pity={};CBGame.useProfile(p);Math.random=()=>.5;}""")
    page.locator('#spinGacha').click()
    expect(page.locator('.rpb-resonance')).to_be_visible()
    expect(page.locator('#gachaReveal')).to_be_visible(timeout=8000)
    expect(page.locator('.rpb-resonance')).to_have_count(0)
    assert page.evaluate('CBGame.profile().tickets')==7
    assert page.evaluate('CBGame.profile().gachaHistory.length')==13
    assert page.locator('#gachaReveal .gacha-item').evaluate("e=>e.getBoundingClientRect().width<=261")
    page.locator('#gachaReveal .close-rewards').click()
    assert not errors,errors
    assert not missing,missing
    print('PASS',device,'viewport layouts, ten ordered prizes, particles, debit and cleanup',flush=True)
    page.close()
   browser.close()
 finally:
  server.shutdown();thread.join()
