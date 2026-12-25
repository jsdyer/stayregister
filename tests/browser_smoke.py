"""Exercise a real choice under the project prefix at phone and desktop widths."""
import functools,threading,shutil,os,tempfile,json
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
root=Path(__file__).resolve().parents[1]
slug=json.loads((root/'tool.json').read_text())['id']
cfg=json.loads((root/'collection.json').read_text())
out=root/'browser-checks'
out.mkdir(exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
with tempfile.TemporaryDirectory() as t, sync_playwright() as p:
    shutil.copytree(root/'dist',Path(t)/slug)
    http=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=t))
    threading.Thread(target=http.serve_forever,daemon=True).start()
    b=p.chromium.launch(executable_path=os.getenv('CHROME_BIN') or None,args=['--disable-gpu'])
    for w in (320,390,1280):
        errors=[]
        tab=b.new_page(accept_downloads=True,viewport={'width':w,'height':880})
        tab.on('pageerror',lambda e:errors.append(str(e)))
        tab.route('**/assets/tool-metrics.js',lambda route:route.fulfill(content_type='application/javascript',body=''))
        tab.goto(f'http://127.0.0.1:{http.server_port}/{slug}/')
        assert not errors,errors
        assert tab.locator('h1').is_visible()
        control=tab.locator('#'+cfg['selector'])
        result=tab.locator('#result')
        assert control.is_visible() and result.is_visible(),slug
        initial=result.inner_text().strip()
        assert initial and control.locator('option').count()>1,slug
        assert tab.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(slug,w,'initial')
        control.focus()
        before=control.evaluate('s=>s.selectedIndex')
        control.select_option(index=1 if before==0 else 0)
        tab.wait_for_function('s=>document.querySelector("#result").innerText.trim()!==s',arg=initial,timeout=3500)
        assert tab.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(slug,w,'selection')
        assert not errors,errors
        assert result.inner_text().strip() and 'NaN' not in result.inner_text()
        tab.screenshot(path=out/f'{slug}-{w}.png')
        base=f'http://127.0.0.1:{http.server_port}/{slug}/'
        tab.goto(base+'#ward=10&date=2026-12-24&view=answer')
        get=tab.locator
        expect(get('#math')).to_contain_text('2,551 of 8,462')
        expect(get('#actual')).to_have_text('30')
        assert get('#cases svg').count()==100 and get('#cases .marked').count()==30
        assert get('#recordLink').get_attribute('href')=='#ward=10&date=2026-12-24&view=answer'
        assert get('#proof').inner_text().find('Ward 10')!=-1
        get('#next').click()
        assert get('#question').is_visible()
        get('#cases svg').nth(29).click()
        assert get('#guess').input_value()=='30'
        get('#minus').click()
        assert get('#guess').input_value()=='29'
        get('#plus').click()
        get('#reveal').click()
        expect(get('#grade')).to_contain_text('Exactly right')
        expect(get('#round')).to_contain_text('1 stamp')
        assert 'guess=' not in tab.url
        visited={get('#station').input_value()}
        for n in range(4):
            get('#next').click()
            visited.add(get('#station').input_value())
            get('#guess').press('Home')
            get('#guess').press('ArrowRight')
            assert get('#guess').input_value()=='1'
            get('#reveal').press('Enter')
        assert len(visited)==5 and get('#answers li').count()==5
        assert get('#review').is_visible()
        get('.quick [data-jump=compare]').click()
        get('#flip').click()
        assert get('#a').input_value()=='13' and get('#b').input_value()=='11'
        assert get('#amtA').text_content()=='924' and get('#amtB').text_content()=='790'
        get('#rates').click()
        assert get('#amtA').text_content()=='13.4' and get('#amtB').text_content()=='14.8'
        assert get('#nameB').text_content().endswith('#2')
        assert tab.url.endswith('#ward=13&date=2026-12-24&view=compare&other=11&mode=rate')
        tab.reload()
        expect(get('#nameB')).to_contain_text('University-Rosedale')
        assert get('#mode').input_value()=='rate'
        get('#a').select_option('11')
        assert get('#b').input_value()=='13'
        get('#duel [data-jump=map]').click()
        get('#mode').select_option('count')
        assert get('#amount').inner_text()=='790'
        get('#filter').fill('Toronto Centre')
        assert get('#list button').count()==1
        get('#list button').click()
        assert get('#chosen').inner_text()=='Toronto Centre'
        assert get('#station').input_value()=='13'
        with tab.expect_download() as download:get('#wardMap a[download]').click()
        assert '2026-12-24,10,Spadina-Fort York,2551,80730' in download.value.path().read_text()
        tab.goto(base+'#ward=10&date=1980-01-01&view=answer')
        expect(get('#missing')).to_be_visible()
        expect(get('#question')).to_be_visible()
        assert tab.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        assert not errors,errors
        tab.close()
    b.close()
    http.shutdown()
print(slug,'browser checks passed')
