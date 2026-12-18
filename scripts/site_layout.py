"""Run python3 scripts/site_layout.py after editing the homepage. Use --check in CI."""
import argparse
import re
from pathlib import Path
from urllib.parse import urlsplit
from html.parser import HTMLParser

PUBLIC = Path(__file__).resolve().parents[1] / 'public'
HOME = (PUBLIC / 'index.html').read_text(encoding='utf-8')
TEMPLATES = [r'<header\b.*?</header>', r'<footer\b.*?</footer>',
             r'<script type="application/json" id="directory-data">.*?</script>']
COUNT = re.compile(r'(<b>[^<]+</b><small>)\d+ tools')
COUNTS = {m[1]: m[0] for m in COUNT.finditer(HOME)}


class Page(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.ids = set()
        self.links = []
        self.feed(html)

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if 'id' in attrs:
            self.ids.add(attrs['id'])
        if tag == 'a' and attrs.get('href'):
            self.links.append(attrs['href'])


def sync(html):
    for pattern in TEMPLATES:
        replacement = re.search(pattern, HOME, re.S)[0]
        if pattern == TEMPLATES[-1] and 'id="directory-data"' not in html:
            continue
        if '<html lang="th"' in html and pattern != TEMPLATES[-1]:
            replacement = replacement.replace(' class=', ' lang="en" class=', 1)
        html, count = re.subn(pattern, lambda _: replacement, html, flags=re.S)
        if count != 1:
            raise ValueError('Expected exactly one instance of ' + pattern)
    if 'id="directory-data"' in html:
        html = COUNT.sub(lambda m: COUNTS.get(m[1], m[0]), html)
    return html


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    pages, errors = {}, []
    for path in sorted(PUBLIC.glob('*.html')):
        original = path.read_text(encoding='utf-8')
        updated = sync(original)
        if updated != original:
            if args.check:
                errors.append(f'{path.name} differs from the homepage layout')
            else:
                path.write_text(updated, encoding='utf-8')
        pages['/' if path.stem == 'index' else '/' + path.stem] = Page(updated)
    for route, page in pages.items():
        for href in page.links:
            url = urlsplit(href)
            if url.netloc and url.netloc != 'markscalc.online' or url.scheme not in ('', 'https', 'http'):
                continue
            target = url.path or route
            if target not in pages or (url.fragment and url.fragment not in pages[target].ids):
                errors.append(f'{route} → {href}')
    if errors:
        raise SystemExit('\n'.join(errors))
    print(f'Checked shared layout and internal links across {len(pages)} pages.')


if __name__ == '__main__':
    main()
