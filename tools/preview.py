"""Local preview of the Jekyll site without Ruby: renders the templates with python-liquid.

Covers only what this site uses (layouts, includes with parameters, site.posts, site.data,
relative_url, date). GitHub Pages does the real build. Output: preview/<baseurl>/...
Usage: python tools/preview.py   then serve ./preview and open /hunters/
"""
import datetime as dt
import os
import re
import shutil

import markdown
import yaml
from liquid import Environment, DictLoader

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
cfg = yaml.safe_load(open(os.path.join(ROOT, '_config.yml'), encoding='utf-8'))
BASE = cfg.get('baseurl', '')
OUT = os.path.join(ROOT, 'preview')


def split_fm(text):
    m = re.match(r'^---\s*\n(.*?)\n---\s*\n?(.*)$', text, re.S)
    return (yaml.safe_load(m.group(1)) or {}, m.group(2)) if m else ({}, text)


def jekyllish(src):
    src = src.replace('{% seo %}', '<title>{{ page.title | default: site.title }}</title>').replace('{% feed_meta %}', '')
    src = src.replace('%-d', '%d')

    def inc(m):
        name, args = m.group(1), m.group(2).strip()
        pairs = re.findall(r'(\w+)=("[^"]*"|\S+)', args)
        return "{% include '" + name + "'" + ''.join(f", {k}: {v}" for k, v in pairs) + " %}"
    return re.sub(r'{%-?\s*include\s+([\w./-]+)\s*(.*?)\s*-?%}', inc, src)


def read(path):
    return open(path, encoding='utf-8').read()


files = {}
for d in ('_layouts', '_includes'):
    for f in os.listdir(os.path.join(ROOT, d)):
        fm, body = split_fm(read(os.path.join(ROOT, d, f)))
        body = jekyllish(body)
        if d == '_includes':
            body = body.replace('include.', '')
        files[(d, f)] = (fm, body)

env = Environment(loader=DictLoader({f: b for (d, f), (fm, b) in files.items() if d == '_includes'}))
env.filters['relative_url'] = lambda s: BASE + str(s)

posts = []
for f in sorted((x for x in os.listdir(os.path.join(ROOT, '_posts')) if x.endswith('.md')), reverse=True):
    fm, body = split_fm(read(os.path.join(ROOT, '_posts', f)))
    slug = re.sub(r'^\d{4}-\d{2}-\d{2}-', '', f[:-3])
    fm['url'] = '/writeups/' + slug + '/'
    fm['date'] = dt.datetime.combine(fm['date'], dt.time()) if isinstance(fm['date'], dt.date) else fm['date']
    fm['content_md'] = body
    posts.append(fm)

DD = os.path.join(ROOT, '_data')
data = {f[:-4]: yaml.safe_load(read(os.path.join(DD, f))) for f in os.listdir(DD)} if os.path.isdir(DD) else {}
site = dict(cfg, posts=posts, data=data, time=dt.datetime.now())


def render_layout(name, page, content):
    fm, body = files[('_layouts', name + '.html')]
    html = env.from_string(body).render(site=site, page=page, content=content)
    return render_layout(fm['layout'], page, html) if fm.get('layout') else html


def write(rel, html):
    p = os.path.join(OUT, BASE.strip('/'), rel)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    open(p, 'w', encoding='utf-8').write(html)


shutil.rmtree(OUT, ignore_errors=True)
fm, body = split_fm(read(os.path.join(ROOT, 'index.html')))
page = dict(fm, title=None)
write('index.html', render_layout(fm['layout'], page, env.from_string(jekyllish(body)).render(site=site, page=page)))
for p in posts:
    html = markdown.markdown(p['content_md'], extensions=['fenced_code', 'tables', 'attr_list', 'sane_lists'])
    write(p['url'].strip('/') + '/index.html', render_layout('post', p, html))
shutil.copytree(os.path.join(ROOT, 'assets'), os.path.join(OUT, BASE.strip('/'), 'assets'))
print('preview built:', OUT, 'posts', len(posts))
