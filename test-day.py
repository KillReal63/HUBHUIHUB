"""Run with the project's Python environment. Starts its own disposable, seeded preview."""
from pathlib import Path
import subprocess
import sys
import uuid
from playwright.sync_api import sync_playwright, expect


def verify(url):
    base = url.split('/?')[0]
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        context = browser.new_context(viewport={'width':390,'height':844},timezone_id='Asia/Dubai',service_workers='block')
        page = context.new_page()
        page.set_default_timeout(5000)
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('dialog', lambda dialog: dialog.accept())
        q = page.locator

        def read(name):
            return context.request.get(base+'/api/'+name).json()

        def action(locator, module, code=200):
            with page.expect_response(lambda r: r.request.method=='POST' and r.url==base+'/api/'+module) as result:
                locator.click()
            assert result.value.status == code, result.value.text()
            expect(q('.day-content')).not_to_have_attribute('inert','')

        def fit():
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), page.url
            assert not page.evaluate('''() => [...document.querySelectorAll('main button, main input, main summary, dialog[open] a')]
                .some(n => n.getBoundingClientRect().right>innerWidth+1)'''), page.url

        def expand(title):
            summary = q('.day-fold>summary').filter(has_text=title)
            if not summary.evaluate('node => node.parentElement.open'):
                summary.click()

        for path in ('/', '/?view=timeline', '/?view=sections', '/?view=now'):
            page.goto(base+path,wait_until='networkidle')
            expect(q('html')).to_have_attribute('data-day-view','now')
            expect(q('.day-tabs, [aria-label="Вид главной"]')).to_have_count(0)
            expect(q('.day-focus')).to_have_count(1)
        expect(q('[data-event*="|example|09"] small')).to_contain_text('Во время еды')
        expect(q('.day-score strong')).to_have_text('1 / 6')
        for width in (320,390,900):
            page.set_viewport_size({'width':width,'height':844})
            for theme in ('air','garden','tiles','night'):
                for size in ('100%','130%'):
                    page.evaluate('([theme,size])=>{document.documentElement.dataset.hubTheme=theme;document.documentElement.style.fontSize=size}',[theme,size])
                    fit()
        page.set_viewport_size({'width':320,'height':844})
        q('.day-menu-open').click()
        expect(q('.day-menu nav a')).to_have_count(6)
        fit()
        page.keyboard.press('Escape')
        page.evaluate("localStorage.setItem('my-day-home-view','sections')")
        page.goto(base+'/',wait_until='networkidle')
        expect(q('html')).to_have_attribute('data-day-view','now')
        q('.day-steps summary').click()
        action(q('.day-step').first,'tasks')
        assert list(read('tasks')['state']['tasks'][1]['subtaskDone'].values()) == [['code']]
        assert len(read('tasks')['state']['done']) == 1
        check = q('[data-event^="order|"] :is(.day-check,.day-primary)')
        action(check,'tasks')
        expect(q('.day-score strong')).to_have_text('2 / 6')
        expand('Выполнено')
        action(check,'tasks')
        assert len(read('tasks')['state']['done']) == 1
        dose = q('[data-event*="|example|09"] :is(.day-check,.day-primary)')
        action(dose,'state')
        state = read('state')['state']
        assert len(state['taken'])==len(state['fixed'])==1
        expand('Выполнено')
        q('[data-event*="|example|09"] a').click()
        expect(q('#schedule .record-target')).to_be_visible()
        expect(q('#schedule .record-target [data-take]')).to_have_text('Отменить')
        q('.app-back').click()
        expand('Выполнено')
        expect(dose).to_have_attribute('aria-pressed','true')
        action(dose,'state')
        assert not read('state')['state']['fixed']
        expand('Покупки')
        action(q('[aria-label="Хлеб"]'),'food')
        assert read('food')['state']['manualShopping'][0]['done']
        expand('Питание')
        action(page.get_by_text('В дневник',exact=True),'food')
        assert len(read('food')['state']['meals'])==1
        q('summary').filter(has_text='Что посмотреть').click()
        action(q('[aria-label^="Просмотрено ·"]'),'watch')
        assert read('watch')['state']['items'][0]['watched']
        expand('Тренировка')
        action(page.get_by_text('Начать',exact=True),'gym')
        action(q('.day-lift .day-check').first,'gym')
        expect(q('.day-lift .day-check').first).to_have_attribute('aria-pressed','true')
        q('.day-lift a').first.click()
        expect(q('#session-form')).to_be_visible()
        q('[data-repeat-sets]').click()
        expect(q('[data-set-weight]').first).to_have_value('30')
        expect(q('[data-set-weight]').nth(1)).to_have_value('32.5')
        expect(q('[data-set-reps]').nth(1)).to_have_value('11')
        q('[data-adjust="2.5"]').nth(1).click()
        q('[data-adjust="-1"]').nth(1).click()
        expect(q('[data-set-weight]').nth(1)).to_have_value('35')
        expect(q('[data-set-reps]').nth(1)).to_have_value('10')
        expect(q('.set-change').nth(1)).to_have_text('+2,5 кг · −1 повт.')
        for theme in ('original','logbook','studio','sport'):
            page.evaluate("theme=>{document.documentElement.dataset.theme=theme;document.documentElement.style.fontSize='130%'}",theme)
            fit()
        page.get_by_text('Сохранить прогресс',exact=True).click()
        expect(q('#notice')).to_have_text('Прогресс сохранён')
        saved = read('gym')['state']
        assert saved['sessions'][-1]['exercises'][0]['sets'][1]['weight'] == 35
        assert saved['days'][0]['exercises'][0]['weight'] == 30
        assert saved['sessions'][0]['exercises'][0]['sets'][1]['weight'] == 32.5
        page.goto(base+'/',wait_until='networkidle')
        expect(q('.day-lift')).to_contain_text(['35 кг'])
        action(page.get_by_text('Завершить тренировку',exact=True),'gym')
        assert read('gym')['state']['sessions'][-1]['finishedAt']
        current = read('food')
        assert context.request.post(base+'/api/food',headers={'Origin':base},data={
            'version':current['version'],'operation':str(uuid.uuid4()),'command':'shopping-add','name':'Вода'}).ok
        expand('Покупки')
        action(q('[aria-label="Хлеб"]'),'food',409)
        expect(q('[aria-label="Вода"]')).to_be_visible()
        assert read('food')['state']['manualShopping'][0]['done']
        page.route('**/api/watch',lambda r:r.fulfill(status=500,json={'error':'test'}))
        q('[aria-label="Обновить"]').click()
        expect(q('.day-error')).to_contain_text('Что посмотреть')
        expect(check).to_be_visible()
        page.unroute('**/api/watch')
        page.route('**/api/state',lambda r:r.fulfill(status=401,json={}))
        q('[aria-label="Обновить"]').click()
        expect(q('#auth')).to_be_visible()
        expect(q('[data-event]')).to_have_count(0)
        page.unroute('**/api/state')
        page.goto(base+'/?view=classic',wait_until='networkidle')
        expect(q('main nav a')).to_have_count(6)
        expect(q('#hub-today')).to_be_visible()
        page.goto(base+'/',wait_until='networkidle')
        expect(q('#hub-today')).to_be_visible()
        q('.day-entry').click()
        expect(q('html')).to_have_attribute('data-day-view','now')
        assert not errors, errors
        browser.close()
        print('PASS: Now, legacy links, mobile fit, six apps, quick saves, gym progression, conflict, failed module, 401, classic')


if __name__ == '__main__':
    with subprocess.Popen([sys.executable,'preview-local.py','--demo','--port','0'],
                          cwd=Path(__file__).parent,stdout=subprocess.PIPE,text=True) as server:
        try:
            ready = server.stdout.readline().strip()
            assert ready.startswith('Demo ready: '), ready
            verify(ready.split()[-1])
        finally:
            server.terminate()
