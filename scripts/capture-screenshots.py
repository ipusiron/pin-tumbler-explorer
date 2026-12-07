"""Capture the two documented learning states in Japanese and English.

Requires an existing Python Playwright installation and Chromium browser.
No dependencies are installed and no external requests are allowed.
Usage: python scripts/capture-screenshots.py --out assets
"""
from argparse import ArgumentParser
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect


def set_range(page, selector, value):
    # The sliders sit in folded sections, so set them without a pointer.
    page.locator(selector).evaluate(
        '(e,v)=>{e.value=String(v);e.dispatchEvent(new Event("input",{bubbles:true}));}',
        value,
    )


def main():
    root = Path(__file__).resolve().parent.parent
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, default=root / 'assets', help='Output directory for the four PNG files.')
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    (args.out / 'en').mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        try:
            for lang in ('ja', 'en'):
                context = browser.new_context(viewport={'width': 1280, 'height': 1000}, color_scheme='light', reduced_motion='reduce')
                context.route('**/*', lambda route: route.continue_() if urlparse(route.request.url).scheme in ('file', 'data') else route.abort())
                page = context.new_page()
                errors = []
                page.on('pageerror', lambda error: errors.append(str(error)))
                page.on('console', lambda message: errors.append(message.text) if message.type == 'error' else None)
                page.goto((root / 'index.html').as_uri() + '?lang=' + lang)
                expect(page.locator('html')).to_have_attribute('lang', lang)
                destination = args.out / ('en' if lang == 'en' else '')
                # Key B all the way in: all five pins line up and the plug can turn.
                page.locator('#key-B').click()
                page.locator('#key-action').click()
                expect(page.locator('#panel-key')).to_have_attribute('data-insertion', '1')
                expect(page.locator('#panel-key')).to_have_attribute('data-angle', '0')
                expect(page.locator('#alignment')).to_contain_text('5/5')
                expect(page.locator('#turn-action')).to_be_enabled()
                # Move the pointer off the buttons so none is drawn hovered.
                page.mouse.move(0, 0)
                page.locator('#panel-key > .card').screenshot(path=str(destination / 'screenshot1.png'), caret='initial')
                # Tension on, with the first pinched driver pin staying up after
                # the pick is lowered, and the top view of the holes opened.
                page.locator('#tab-tool').click()
                page.locator('label[for="tool-tension"] .switch-track').click()
                expect(page.locator('#panel-tool')).to_have_attribute('data-binding', '3')
                page.locator('#tool-side [data-tool-pin="2"]').click()
                set_range(page, '#tool-lift', 2)
                page.locator('#tool-release').dispatch_event('click')
                expect(page.locator('#panel-tool')).to_have_attribute('data-set-count', '1')
                expect(page.locator('#panel-tool')).to_have_attribute('data-binding', '5')
                page.locator('#tool-top-fold > summary').click()
                expect(page.locator('#tool-top')).to_be_visible()
                page.mouse.move(0, 0)
                page.locator('#panel-tool > .card').screenshot(path=str(destination / 'screenshot2.png'), caret='initial')
                if errors:
                    raise RuntimeError('\n'.join(errors))
                context.close()
        finally:
            browser.close()
    print('Created screenshot1.png and screenshot2.png, plus their en/ versions.')


if __name__ == '__main__':
    main()
