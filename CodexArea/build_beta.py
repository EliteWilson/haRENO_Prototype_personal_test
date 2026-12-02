from pathlib import Path
from html.parser import HTMLParser
import re, shutil, argparse
from beta_assets import referenced_assets
BASE=Path(__file__).resolve().parent
DEV=BASE/'Dev'
arguments=argparse.ArgumentParser(description='Compile Dev templates into a static Beta package.')
arguments.add_argument('--version', required=True, help='Output folder, e.g. Beta_v2')
version=arguments.parse_args().version
if not re.fullmatch(r'Beta_v\d+',version): raise SystemExit('Invalid version folder')
OUT=BASE.parent/'Demo'/version
if OUT.exists(): raise SystemExit('Output exists; refusing to overwrite: '+str(OUT))
class Hosts(HTMLParser):
    def __init__(self):
        super().__init__(); self.roots=[]; self.stack=[]; self.order=[]
    def handle_starttag(self,tag,attrs):
        attrs=dict(attrs)
        if tag=='ha-template':
            node={'id':attrs['id'],'children':[]}
            (self.stack[-1]['children'] if self.stack else self.roots).append(node)
            self.stack.append(node); self.order.append(node)
        elif tag=='template' and self.stack:
            self.stack[-1]['src']=attrs['data-src']
    def handle_endtag(self,tag):
        if tag=='ha-template': self.stack.pop()
entry=(DEV/'_test_index.html').read_text(encoding='utf-8')
parser=Hosts(); parser.feed(entry)
head=entry.split('<body',1)[0]
critical_styles=re.findall(r'<style\b[^>]*>(.*?)</style>',head,re.S)
head=re.sub(r'<style\b[^>]*>.*?</style>','',head,flags=re.S)
head=re.sub(r'\s*<link\b[^>]*href="brush-effects.css"[^>]*>','',head)
head=re.sub(r'\s*<script\b[^>]*src="(?:brush-effects.js|template/components.js)"[^>]*>\s*</script>','',head)
head=head.replace('</head>','  <script src="main.js" defer></script>\n</head>')
css=[*critical_styles,(DEV/'main.css').read_text(encoding='utf-8'),(DEV/'brush-effects.css').read_text(encoding='utf-8')]
js=['// Static '+version+': content is already present in index.html.\ndocument.body.classList.add("js-enabled");',
    (DEV/'brush-effects.js').read_text(encoding='utf-8')]
for node in parser.order:
    source=(DEV/node['src']).read_text(encoding='utf-8')
    node['html']=re.search(r'<template\b[^>]*>(.*?)</template>',source,re.S).group(1).strip()
    for style in re.findall(r'<style\b[^>]*>(.*?)</style>',source,re.S):
        # Both views remain readable when scripting is disabled.
        style=style.replace('body[data-page=', 'body.js-enabled[data-page=')
        css.append('\n/* '+node['src']+' */\n'+style.strip())
    for script in re.findall(r'<script\b[^>]*>(.*?)</script>',source,re.S):
        js.append('\n// '+node['src']+'\n(() => {\n"use strict";\nconst root = document.getElementById('+repr(node['id'])+');\nconst reduced = matchMedia("(prefers-reduced-motion:reduce)").matches;\n'+script.strip()+'\n})();')
def render(node):
    content=node['html']
    if node['children']:
        assert re.search(r'<slot\b[^>]*>\s*</slot>',content)
        content=re.sub(r'<slot\b[^>]*>\s*</slot>',lambda _: '\n'.join(map(render,node['children'])),content)
    key=node['id'].zfill(2) if node['id'].isdigit() else node['id']
    return f'<ha-template id="{node["id"]}" data-template="{key}">\n{content}\n</ha-template>'
body_match=re.search(r'<body\b[^>]*>',entry)
assert body_match, 'Missing body element'
body_start=entry[body_match.end():]
# Preserve the non-template prelude, including the Meta noscript fallback.
body_prelude=body_start.split('<ha-template',1)[0].strip()
html=head+body_match.group(0)+'\n'+body_prelude+'\n'+'\n'.join(map(render,parser.roots))+'\n</body>\n</html>\n'
css.append('''
/* Readable static fallback when JavaScript is unavailable. */
body:not(.js-enabled) .menu-toggle { display: none; }
body:not(.js-enabled) .desktop-nav { display: flex; flex-wrap: wrap; gap: 10px; }
body:not(.js-enabled) .header-inner { flex-wrap: wrap; }
body:not(.js-enabled) .feature-scroll { height: auto; }
body:not(.js-enabled) .feature-pin { position: relative; top: auto; height: auto; overflow: visible; }
body:not(.js-enabled) .feature-viewport { overflow: visible; cursor: auto; user-select: auto; }
body:not(.js-enabled) .feature-track { display: block; height: auto; }
body:not(.js-enabled) .feature-panel { height: auto; padding-bottom: 50px; }
body:not(.js-enabled) .feature-pagination { display: none; }
body:not(.js-enabled) .desktop-features { display: block; }
body:not(.js-enabled) .m-feature-scroll { display: none; }
''')
js.append((DEV/'main.js').read_text(encoding='utf-8'))
js.append('document.body.dataset.ready = "true";\nwindow.dispatchEvent(new Event("ha:ready"));\n')
css_text='\n'.join(css)
# CSS imports must precede all style rules, including the extracted critical CSS.
import_pattern=r'''@import\s+(?:url\([^)]*\)|["'][^"']+["'])[^;]*;'''
imports=re.findall(import_pattern,css_text,re.I)
css_text='\n'.join(dict.fromkeys(imports))+'\n'+re.sub(import_pattern,'',css_text,flags=re.I)
documents={'index.html':html, 'main.css':css_text, 'main.js':'\n'.join(js)}
# Only ship the runtime tracking files, not Meta_Tag documentation/test pages.
meta_files={}
for name in ('meta-config.js','meta-base.js','meta-events.js'):
    relative='Meta_Tag/'+name
    if f'src="{relative}"' in head:
        source=DEV/relative
        if not source.is_file(): raise FileNotFoundError('Missing tracking script: '+relative)
        meta_files[relative]=source.read_text(encoding='utf-8')
if meta_files and len(meta_files)!=3: raise ValueError('Meta tracking requires config, base and events together')
documents.update(meta_files)
assets=referenced_assets(DEV,documents)
if OUT.exists(): raise SystemExit('Output exists; refusing to overwrite: '+str(OUT))
OUT.mkdir(parents=True)
(OUT/'index.html').write_text(html,encoding='utf-8')
(OUT/'main.css').write_text(css_text,encoding='utf-8')
(OUT/'main.js').write_text('\n'.join(js),encoding='utf-8')
for relative,source in meta_files.items():
    target=OUT/relative
    target.parent.mkdir(parents=True,exist_ok=True)
    shutil.copy2(DEV/relative,target)
for relative in sorted(assets):
    target=OUT/relative
    target.parent.mkdir(parents=True,exist_ok=True)
    shutil.copy2(DEV/relative,target)
assert '<template' not in html and '<slot' not in html
print('Built Demo/'+version+': '+str(len(parser.order))+' static templates, '+str(len(assets))+' referenced assets, '+str(len(meta_files))+' tracking scripts')
