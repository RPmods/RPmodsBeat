import json, tempfile, zipfile
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
root=Path(__file__).resolve().parent
with sync_playwright() as p:
    browser=p.chromium.launch()
    for width,height in [(1366,900),(393,873)]:
        page=browser.new_page(viewport={'width':width,'height':height},accept_downloads=True)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('dialog',lambda d:d.accept())
        page.goto((root/'dist'/'Level-Studio.html').as_uri())
        page.evaluate('localStorage.clear()')
        page.reload()
        expect(page.locator('#inspectorTitle')).to_contain_text('Notas')
        page.locator('#scopeAll').click()
        page.locator('#noteTime').fill('1')
        page.locator('#applyItem').click()
        page.locator('#trackTabs [data-value=rest]').click()
        page.locator('#scopeAll').click()
        page.locator('#spanStart').fill('10')
        page.locator('#spanEnd').fill('18')
        page.locator('#applyItem').click()
        page.locator('#trackTabs [data-value=hud]').click()
        page.locator('#scope input[value=normal]').check()
        page.locator('#spanStart').fill('10')
        page.locator('#spanEnd').fill('18')
        page.locator('#applyItem').click()
        expect(page.locator('#issues')).to_contain_text('Sin errores')
        page.locator('#seek').evaluate("(e)=>{e.value=12;e.dispatchEvent(new Event('input'))}")
        expect(page.locator('#hudPreview')).to_contain_text('oculto')
        page.locator('#difficultyTabs [data-value=easy]').click()
        expect(page.locator('#hudPreview')).to_contain_text('visible')
        expect(page.locator('#itemList')).to_contain_text('No hay elementos')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        page.locator('#exportMode').select_option('update')
        with page.expect_download() as download:
            page.locator('#exportLevel').click()
        with tempfile.TemporaryDirectory() as tmp:
            dest=Path(tmp)/'level.zip'
            download.value.save_as(dest)
            with zipfile.ZipFile(dest) as z:
                assert z.testzip() is None
                chart=json.loads(z.read('level.json'))['chart']
                assert chart['timing']['easy']['cinematicRests']==[]
                assert chart['timing']['normal']['cinematicRests']==[[10,18]]
                assert chart['timing']['hard']['cinematicRests']==[[10,18]]
                assert all(len(chart['charts'][d])==1 for d in ('easy','normal','hard'))
        assert not errors,errors
        print('PASS editor scoped editing and ZIP export',width,height,flush=True)
        page.close()
    browser.close()
