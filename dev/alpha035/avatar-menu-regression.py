"""Real menu controls with OS motion reduction, saved FX-off and paused avatars."""
from http.server import ThreadingHTTPServer
from threading import Thread
from pathlib import Path
import os,runpy,json
from playwright.sync_api import sync_playwright,expect
root=Path(__file__).resolve().parents[2]
Handler=runpy.run_path(str(root/'dev/alpha035/serve-alpha.py'))['Handler']
class Quiet(Handler):
 def log_message(self,*_):pass
base='http://127.0.0.1:8103/'
out=Path(os.environ.get('TEMP','/tmp'))/'rpb-avatar-audit';out.mkdir(exist_ok=True)
with ThreadingHTTPServer(('127.0.0.1',8103),Quiet) as server:
 thread=Thread(target=server.serve_forever,daemon=True);thread.start()
 try:
  with sync_playwright() as pw:
   browser=pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required','--enable-unsafe-swiftshader'])
   for device,w,h in [('pc',1440,950),('mobile',393,873)]:
    page=browser.new_page(viewport={'width':w,'height':h},is_mobile=device=='mobile',has_touch=device=='mobile',reduced_motion='reduce')
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
    page.add_init_script("localStorage.setItem('rpb.resonance.menu-fx.v1',JSON.stringify({pc:false,mobile:false}))")
    page.goto(base);page.locator('#alphaNoticeContinue').click(timeout=65000);assert page.locator('#deviceChooser').is_hidden() and page.locator('html').get_attribute('data-device')==device;page.locator('#bootStart').click()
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
    expect(page.locator('#lobbyMotionToggle')).to_have_count(0)
    page.evaluate("""() => {
     window.avatarTrace=[];const update=CherryMotion.update;
     CherryMotion.update=function(...args){const pose=update(...args);if(['lobbyDancer','wardrobeSprite'].includes(args[0].id))avatarTrace.push({id:args[0].id,clip:args[3],ra:pose.ra,la:pose.la,y:pose.y,head:pose.head});return pose;};
     document.getElementById('settingsBtn').click();
    }""")
    page.locator('#effectsEnabled').uncheck();page.locator('#saveSettings').click()
    page.locator('#lobbyGreeting').click()
    page.wait_for_function("avatarTrace.some(x=>x.id==='lobbyDancer'&&x.clip==='greet'&&Math.abs(x.head)>1&&Math.abs(x.y)>1)",timeout=12000)
    expect(page.locator('#lobbyMotionToggle')).to_have_count(0)
    page.wait_for_function("avatarTrace.some(x=>x.id==='lobbyDancer'&&x.clip==='idle-lobby')",timeout=6000)
    page.screenshot(path=str(out/f'lobby-controls-{device}.png'))
    page.evaluate("document.querySelector('.sidebar [data-page=inventory]').click()")
    page.wait_for_function("avatarTrace.some(x=>x.id==='wardrobeSprite'&&x.clip==='wardrobe-wave')",timeout=10000)
    expect(page.locator('#wardrobeMotionToggle')).to_have_count(0)
    for button,clip in [('#nextMotion','wardrobe-bow'),('#prevMotion','wardrobe-wave'),('#wardrobeReplay','wardrobe-wave')]:
     page.evaluate('avatarTrace=[]');page.locator(button).click()
     page.wait_for_function("clip=>avatarTrace.some(x=>x.id==='wardrobeSprite'&&x.clip===clip&&(Math.abs(x.head)+Math.abs(x.y)>2))",arg=clip,timeout=10000)
    page.screenshot(path=str(out/f'wardrobe-controls-{device}.png'))
    if device=='pc':
     assert page.evaluate("""() => {const a=document.getElementById('wardrobeSprite').getBoundingClientRect(),b=document.getElementById('equipCharacter').getBoundingClientRect();return a.height>=250&&a.top+a.height*.95<=b.top+12;}"""),'actor is tiny or feet are hidden behind transport'
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),'horizontal overflow'
    assert not errors,errors
    print('PASS',device,'OS reduce + FX off: real greeting, idle opt-in, pause, manual pose and replay',flush=True)
    if device=='pc':
     # Inspect the actual decoded mask bytes, not just file presence or dimensions.
     mask_result=page.evaluate("""async () => {
      const load=url=>new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=reject;im.src=url;});
      const alpha=async(url,points)=>{const im=await load(url),cv=document.createElement('canvas');cv.width=im.width;cv.height=im.height;const ctx=cv.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,0,0);return points.map(([x,y])=>ctx.getImageData(Math.round(x*im.width/480),Math.round(y*im.height/480),1,1).data[3]);};
      for(const hair of ['plum','ocean','emerald','peach','silver','rose']){
       const a=await alpha('assets/rig/neko/hair-'+hair+'-hd.webp?v=avatar4',[[195,100],[205,104],[240,95]]);if(a.some(x=>x<220))throw Error('fringe cutoff '+hair+' '+a);
      }
      for(const c of ['neko','ruby'])for(const cloth of ['mint','violet','gold','rose','blue','crimson','galaxy','legend-nebula','legend-rose','epic-ocean','epic-dream']){
       const a=await alpha('assets/rig/'+c+'/cloth-'+cloth+'-hd.webp?v=avatar4',[[220,357],[261,357],[220,367],[261,367]]);if(a.some(x=>x>5))throw Error('stocking bleed '+c+' '+cloth+' '+a);
      }
      return 'six hair masks and 22 garment masks';
     }""")
     print('PASS decoded assets:',mask_result,flush=True)
     page.emulate_media(reduced_motion='no-preference')
     page.wait_for_timeout(4800)
     for c in ['ruby','neko','guizz','zomby']:
      for hair,cloth in [('ocean','violet'),('peach','gold'),('emerald','blue')]:
       page.evaluate("([c,hair,cloth])=>{localStorage.setItem('rpb.avatar-motion.v1','off');CBGame.useProfile({...CBGame.profile(),char:c,looks:{[c]:{hair,cloth,eyes:'violet',accessory:'fx-legend-prism-bloom',cosmeticVersion:2}}})}",[c,hair,cloth])
       page.wait_for_timeout(450)
       page.locator('#wardrobeSprite').screenshot(path=str(out/f'{c}-{hair}-{cloth}.png'))
     print('PASS captured 12 real wardrobe combinations across all four artists',flush=True)
     for c in ['ruby','neko','guizz','zomby']:
      page.evaluate("c=>{CBGame.useProfile({...CBGame.profile(),char:c,looks:{[c]:{hair:'ocean',cloth:'mint',eyes:'aqua',accessory:'moon',cosmeticVersion:2}}});document.querySelector('.sidebar [data-page=home]').click()}",c)
      page.locator('#lobbyGreeting').click();page.wait_for_timeout(650)
      page.locator('#home .lobby-stage').screenshot(path=str(out/f'live-sleeves-{c}.png'))
     print('PASS captured actual live lobby greetings for all four artists',flush=True)
    page.close()
   browser.close()
 finally:
  server.shutdown();thread.join()
