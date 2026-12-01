from pathlib import Path
import zipfile, shutil
root=Path(__file__).resolve().parent
html=(root/'index.html').read_text(encoding='utf-8')
css=(root/'studio.css').read_text(encoding='utf-8')
html=html.replace('<link rel="stylesheet" href="studio.css">','<style>'+css+'</style>')
for src, path in [('../../chart-schema.js',root.parents[1]/'chart-schema.js'),('model.js',root/'model.js'),('zip.js',root/'zip.js'),('studio.js',root/'studio.js')]:
    anchor='<script src="'+src+'"></script>'
    assert html.count(anchor)==1,anchor
    code=path.read_text(encoding='utf-8')
    assert '</script' not in code.lower(),src
    html=html.replace(anchor,'<script>\n'+code+'\n</script>')
out=root/'dist'
out.mkdir(exist_ok=True)
(out/'Level-Studio.html').write_text(html,encoding='utf-8')
shutil.copyfile(root/'LEEME.md',out/'LEEME.md')
with zipfile.ZipFile(root/'CherryBeat-Level-Studio-2.0.zip','w',zipfile.ZIP_DEFLATED) as z:
    for p in sorted(out.iterdir()):z.write(p,p.name)
with zipfile.ZipFile(root/'CherryBeat-Level-Studio-2.0.zip') as z:
    assert z.testzip() is None
    assert set(z.namelist())=={'Level-Studio.html','LEEME.md'}
sample=root/'sample.test.zip'
if sample.exists():
    with zipfile.ZipFile(sample) as z:
        assert z.testzip() is None
        assert z.read('assets/levels/test/song.mp3')==bytes([1,2,3])
    sample.unlink()
print('PASS standalone HTML and ZIP integrity')
