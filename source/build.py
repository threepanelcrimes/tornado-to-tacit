"""Generate a review site and a minimal HTML/CSS patch, without network access."""
import argparse
import difflib
import hashlib
import json
from pathlib import Path
import re

HERE = Path(__file__).resolve().parent
UPSTREAM = '520f16636b908eb812276296fe6f0a39b8cf12b5'


def read(name):
    return (HERE / name).read_text(encoding='utf-8')


def change(text, anchor, replacement):
    if text.count(anchor) != 1:
        raise ValueError(f'Unexpected Starfish markup at {anchor!r}')
    return text.replace(anchor, replacement)


def guide(html):
    html = change(html, '</style>', read('integrate.css') + '</style>')
    intro = '    <a class="to" href="#how-h">'
    panel = '    <div id="sfc-tornado" hidden></div>'
    html = change(html, intro, read('integrate.html') + intro)
    return change(html, panel, read('privacy.html') + panel)


def web(html, page):
    # Review labeling and local navigation only. Keep the upstream CSP intact.
    head = '<meta name="referrer" content="no-referrer">\n<meta name="robots" content="noindex,nofollow">'
    html = change(html, '<head>', '<head>\n' + head)
    html = re.sub(r'^<link rel="(?:preconnect|canonical)"[^>]*>\n', '', html, flags=re.M)
    html = re.sub(r'^<meta (?:property="og:[^"]+"|name="twitter:[^"]+")[^>]*>\n', '', html, flags=re.M)
    if page in ('index.html', 'starfish/index.html', 'starfish/wallet/index.html'):
        banner = ('<div role="note" style="padding:7px 12px;text-align:center;'
                  'font:500 13px/1.45 system-ui,sans-serif;background:#fff0d9;color:#6a370a">'
                  'Review build · Uses live contracts · Do not use real funds or notes</div>')
        html = change(html, '<body>', '<body>\n' + banner)
    if page in ('index.html', 'starfish/index.html'):
        nav = ('<nav aria-label="Sections"><a href="/" %s>Migration</a>'
               '<a href="/starfish/" %s>Starfish</a></nav>') % (
                   'aria-current="page"' if page == 'index.html' else '',
                   'aria-current="page"' if page != 'index.html' else '')
        html = re.sub(r'<nav aria-label="Sections">.*?</nav>', nav, html)
        if page == 'index.html':
            html = change(html, 'href="/starfish/wallet/">Open wallet', 'href="/starfish/docs/privacy/" target="_blank" rel="noopener noreferrer">Privacy ↗')
            html = re.sub(r'<title>.*?</title>', '<title>From Tornado to Tacit · Migration review</title>', html)
            html = re.sub(r'<meta name="description" content="[^"]+">', '<meta name="description" content="A guided review of Tornado Cash ETH migration to Starfish.">', html)
            html = change(html, '</head>', '<script src="/migration-entry.js"></script>\n</head>')
    if page == 'starfish/docs/index.html':
        # Other Tacit products and the optional download stay on their canonical site.
        html = re.sub(r'href="(/(?:starfish/app/|tac/tide/|bold/|pepe/|spx/|tacit-v1/)[^"]*)"',r'href="https://tacit.finance\1" rel="noopener noreferrer"',html)
    return html


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('dapp', type=Path, help='Unmodified dapp directory from z0r0z/tacit at '+UPSTREAM)
    parser.add_argument('output', type=Path, help='New directory to create')
    args = parser.parse_args()
    files = {}
    for name, digest in json.loads(read('release-files.json')).items():
        if not re.fullmatch('[a-zA-Z0-9._/-]+',name) or '..' in name or name.startswith('/'):
            raise ValueError('Unexpected asset name')
        data = (args.dapp / name).read_bytes()
        if hashlib.sha256(data).hexdigest() != digest:
            raise ValueError(f'{name} differs from {UPSTREAM}. Use a clean checkout with LF line endings.')
        files[name] = data
    original = files['starfish/index.html'].decode('utf-8')
    patched = guide(original)
    rel = 'dapp/starfish/index.html'
    delta = 'diff --git a/'+rel+' b/'+rel+'\n'+''.join(difflib.unified_diff(
        original.splitlines(True), patched.splitlines(True), 'a/'+rel, 'b/'+rel))
    files['starfish/index.html'] = files['index.html'] = patched.encode()
    files['migration-entry.js'] = read('entry.js').encode()
    for name in list(files):
        if name.endswith('.html'):
            files[name] = web(files[name].decode('utf-8'),name).encode()
    files['rewards/index.html'] = read('points.html').encode()
    files['LICENSE.txt'] = (HERE.parent/'LICENSE.txt').read_bytes()
    args.output.mkdir(parents=True, exist_ok=False)
    (args.output/'Starfish-onboarding.patch').write_bytes(delta.encode())
    sums = []
    for name, data in sorted(files.items()):
        output = args.output/'site'/name
        output.parent.mkdir(parents=True,exist_ok=True)
        output.write_bytes(data)
        sums.append(hashlib.sha256(data).hexdigest()+'  site/'+name+'\n')
    (args.output/'SHA256SUMS').write_bytes(''.join(sums).encode())
    print('Wrote', len(files), 'files to', args.output/'site')


if __name__ == '__main__':
    main()
