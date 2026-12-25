"""Plays the built game in a phone-sized browser and takes pictures. python3 tests/play.py <folder for pictures>"""
import http.server, json, sys, threading, functools, time
from pathlib import Path
from playwright.sync_api import sync_playwright

DIST = Path(__file__).resolve().parent.parent / 'dist'
OUT = Path(sys.argv[1] if len(sys.argv) > 1 else '/tmp/shots'); OUT.mkdir(parents=True, exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(DIST)))
threading.Thread(target=server.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{server.server_port}/'
errors, done = [], []
def check(name, ok, why=''):
    done.append(name); print('ok  ' if ok else 'FAIL', name, why)
    if not ok: errors.append(name)

def open_game(browser, size=(393, 852), save=None, **more):
    ctx = browser.new_context(viewport={'width': size[0], 'height': size[1]}, device_scale_factor=2, has_touch=True, is_mobile=True, permissions=['clipboard-read', 'clipboard-write'], **more)
    page = ctx.new_page(); page.clock.install()
    page.on('pageerror', lambda e: (errors.append(str(e)), print('PAGE ERROR', e)))
    page.on('console', lambda m: m.type == 'error' and (errors.append(m.text), print('CONSOLE', m.text)))
    if save: page.add_init_script(f"localStorage.getItem('touch-bass-save') || localStorage.setItem('touch-bass-save', {json.dumps(json.dumps(save))})")
    page.goto(URL); page.wait_for_timeout(400)
    return page
def saved(page):
    page.wait_for_timeout(450)
    return json.loads(page.evaluate("localStorage.getItem('touch-bass-save')"))
def shot(page, name): page.screenshot(path=str(OUT / f'{name}.png'))
def later(page, minutes):
    """The person closes the game and comes back: only the clock moves."""
    page.clock.fast_forward(minutes * 60_000); page.wait_for_timeout(200)

with sync_playwright() as p:
    browser = p.chromium.launch()
    page = open_game(browser)
    shot(page, '01-welcome')
    page.click('[data-do="hello:no"]'); page.wait_for_timeout(300); shot(page, '02-idle')
    check('nothing happens until energy is used', (page.wait_for_timeout(1500), saved(page)['ms'])[1] == 180_000)
    page.click('[data-do=fish]', force=True); page.wait_for_timeout(500); shot(page, '03-fishing')
    page.wait_for_function("document.querySelector('#feed .catch')", timeout=40000); page.wait_for_timeout(700); shot(page, '04-first-bite')
    check('he fishes by himself, with no taps', saved(page)['used'] > 0 and saved(page)['bag']['worm'] < 10)
    page.click('[data-do=stop]'); kept = saved(page)['ms']; later(page, 5); check('stopping keeps the rest of the energy', saved(page)['ms'] == kept and 0 < kept < 180_000, f'{kept / 1000:.0f}s kept')
    page.click('[data-do=fish]', force=True); page.wait_for_timeout(100); later(page, 30); page.wait_for_timeout(300); shot(page, '05-away')
    after = saved(page)
    check('the energy ran out by itself while away', after['ms'] == 0 and after['fishing'] is None and after['caught'] > 4, f"{after['caught']} fish")
    check('the haul is shown', page.locator('.haul .tile').count() > 0); page.click('#modal .btn')
    check('fish paid coins', after['coins'] > 0, str(after['coins']))
    page.wait_for_timeout(300); check('with no energy the button sends you moving', page.locator('.cast[data-do="tab:move"]').count() == 1); shot(page, '05-empty')

    page.click('#tabs [data-do="tab:move"]'); page.wait_for_timeout(350); shot(page, '06-move')
    steps = saved(page)['steps']
    page.evaluate("navigator.clipboard.writeText('steps 8,123 count\\ncalories 412.6 kcal\\nminutes 34')")
    page.click('[data-do=claim]'); page.wait_for_timeout(500); shot(page, '07-claimed')
    s = saved(page)
    check('the Shortcut text pays out', (s['steps'], s['kcal']) == (steps + 8123, 412), f"{s['steps']} steps, {s['kcal']} calories")
    check('walking counts without a Watch', s['total']['min'] == 81, str(s['total']))
    page.click('[data-do=claim]'); page.wait_for_timeout(300)
    check('claiming twice pays once', saved(page)['steps'] == s['steps'])
    page.evaluate("navigator.clipboard.writeText('hello')"); page.click('[data-do=claim]'); page.wait_for_timeout(300)
    check('a wrong clipboard opens the paste box', page.locator('#paste').count() == 1)

    page.click('[data-do="start:gym"]'); page.wait_for_timeout(1300); shot(page, '08-workout')
    page.click('[data-do=drop]')

    page.click('#tabs [data-do="tab:shop"]'); page.wait_for_timeout(350); shot(page, '09-rods')
    for k in range(3):
        if k: page.click(f'.hero [data-do^="pick-rod:"]')
        page.click('[data-do=buy-rod]'); page.wait_for_timeout(120)
    s2 = saved(page); check('calories buy rods', s2['rods'] == 4 and s2['kcal'] < 412 and s2['steps'] == s['steps'], f"{s2['rods']} rods, {s2['kcal']} left")
    page.click('#sheet [data-do="shelf:bait"]'); page.wait_for_timeout(300); shot(page, '10-bait')
    page.click('[data-do="buy-bait:shrimp:10"]'); page.wait_for_timeout(200); page.locator('[data-do="bait:shrimp"]').count() and page.click('[data-do="bait:shrimp"]')
    s3 = saved(page); check('steps buy bait', s3['bag'].get('shrimp') == 10 and s3['steps'] == s2['steps'] - 750 and s3['bait'] == 'shrimp')
    page.click('#sheet [data-do="shelf:luck"]'); page.wait_for_timeout(300); shot(page, '11-luck')
    page.click('#sheet [data-do="shelf:buddies"]'); page.wait_for_timeout(300); shot(page, '12-buddies')
    page.click('#tabs [data-do="tab:dex"]'); page.wait_for_timeout(350); shot(page, '13-dex')
    page.click('#tabs [data-do="tab:you"]'); page.wait_for_timeout(350); shot(page, '14-you')
    page.click('[data-do^="goal:"]'); page.wait_for_timeout(200); check('goals pay', len(saved(page)['goals']) == 1)
    page.click('[data-do=export]'); code = page.evaluate("navigator.clipboard.readText()"); mine = saved(page)
    page.reload(); page.wait_for_timeout(500); check('the game is there after a restart', saved(page) == mine)

    late = {**mine, 'rods': 50, 'rod': 24, 'avatar': 6, 'buddies': 11, 'buddy': 10, 'luck': 22, 'xp': 900_000, 'coins': 1_834_000, 'kcal': 9_312, 'steps': 48_211, 'ms': 41 * 60_000, 'bait': 'nugget', 'bag': {'nugget': 42, 'golden': 9}, 'total': {'steps': 1_204_000, 'kcal': 60_000, 'min': 5_000}, 'isOnboarded': True, 'fishing': None}
    for i, rod in enumerate([24, 41, 35, 43, 30, 20]):
        g = open_game(browser, save={**late, 'place': i, 'rod': rod, 'avatar': i * 2, 'buddy': i + 4}); shot(g, f'20-place-{i}')
        if i == 5:
            for tab in ('shop', 'dex', 'you'): g.click(f'#tabs [data-do="tab:{tab}"]'); g.wait_for_timeout(350); shot(g, f'21-late-{tab}')
            g.click('#tabs [data-do="tab:fish"]')
            g.click('[data-do=fish]', force=True); g.wait_for_timeout(9000); shot(g, '22-late-fishing'); g.evaluate("document.querySelector('#reveal .btn')?.click()")
            g.evaluate("performance.mark('a')")
            fps = g.evaluate("new Promise(r=>{let n=0,t=performance.now();const f=()=>{n++;performance.now()-t<2000?requestAnimationFrame(f):r(n/2)};f()})")
            check('smooth enough in the busiest place', fps > 40, f'{fps:.0f} frames a second')
        g.context.close()
    last = open_game(browser, save=late)
    other = last.context.new_page(); other.goto(URL); other.wait_for_timeout(400); other.click('#tabs [data-do="tab:shop"]'); other.click('#sheet [data-do="shelf:luck"]'); other.click('[data-do=buy-luck]'); other.wait_for_timeout(500)
    luck = saved(other)['luck']; last.click('#tabs [data-do="tab:shop"]'); last.click('#sheet [data-do="shelf:luck"]'); last.click('[data-do=buy-luck]'); check('two open copies keep each other\'s purchases', saved(last)['luck'] == luck + 1 == late['luck'] + 2)
    last.context.close()
    typing = open_game(browser, save={**late, 'place': 0}); typing.click('[data-do=fish]', force=True); typing.click('#tabs [data-do="tab:you"]'); typing.click('[data-do=import]'); typing.fill('#code', 'half a code'); later(typing, 10); typing.click('[data-do=load]')
    check('a haul does not wipe a half-typed save code', typing.locator('#code').count() == 1 and typing.input_value('#code') == 'half a code')
    typing.context.close()
    for name, size in {'se': (320, 568), 'mini': (375, 667), 'max': (440, 956)}.items():
        g = open_game(browser, size, save={**late, 'place': 0, 'rod': 3})
        shot(g, f'30-{name}')
        g.click('[data-do=fish]', force=True); g.wait_for_function("document.querySelector('#feed .catch')", timeout=40000); g.evaluate("document.querySelector('#reveal .btn')?.click()"); g.wait_for_timeout(600); shot(g, f'31-{name}-fishing')
        overlap = g.evaluate("(()=>{const a=document.querySelector('#feed .catch').getBoundingClientRect(),b=document.querySelector('#controls').getBoundingClientRect();return a.bottom-b.top})()")
        check(f'the last catch clears the buttons on {name}', overlap <= 2, f'{overlap:.0f}px over')
        wide = g.evaluate("document.documentElement.scrollWidth - innerWidth"); check(f'nothing sticks out sideways on {name}', wide <= 0)
        g.context.close()
    browser.close()
print(f'{len(done)} checks, {len(errors)} problems'); sys.exit(bool(errors))
