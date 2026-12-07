"""每周增量更新：python3 tools/weekly_update.py assets/data.js new1.json [new2.json ...]
新条目 JSON 字段：ch, sec, type, date, title, venue, authors, doi, url, core"""
import json, re, sys, datetime, collections
P = sys.argv[1]
s = open(P, encoding='utf-8').read()
D = json.loads(s[len('window.DATA='):].rstrip().rstrip(';'))
def isow(d):
    y, w, _ = datetime.date.fromisoformat(d).isocalendar(); return f'{y}-W{w:02d}'
def ntitle(t): return re.sub(r'[^a-z0-9]', '', (t or '').lower())[:120]
def ndoi(u):
    m = re.search(r'(10\.\d{4,9}/[^\s?#"]+)', u or '', re.I); return m.group(1).lower().rstrip('.') if m else ''
seen = set()
for x in D['items']:
    seen |= {k for k in (ndoi(x['url']), ndoi(x['cite']), 't:' + ntitle(x['title'])) if k and k != 't:'}
secs = {c['id']: {s_['code'] for s_ in c['sections']} for c in D['chapters']}
added = skipped = 0
for f in sys.argv[2:]:
    for r in json.load(open(f, encoding='utf-8')):
        doi = ndoi(r.get('doi') or r.get('url'))
        keys = {k for k in (doi, 't:' + ntitle(r['title'])) if k and k != 't:'}
        if keys & seen or r['sec'] not in secs.get(int(r['ch']), ()):
            skipped += 1; continue
        datetime.date.fromisoformat(r['date'])
        au = (r.get('authors') or '').strip().rstrip('.')
        cite = (f"{au}. " if au else '') + f"({r['date'][:4]}). {r['title'].rstrip('.')}. {r['venue']}."
        if doi: cite += f' https://doi.org/{doi}'
        typ = r['type'] if r['type'] in ('期刊论文', '综述/荟萃', '会议') else '期刊论文'
        D['items'].append(dict(id=doi or 'W-' + ntitle(r['title'])[:40], ch=int(r['ch']), sec=r['sec'], type=typ, label=typ,
            date=r['date'], week=isow(r['date']), title=r['title'], cn='', venue=r['venue'], authors=au, cite=cite,
            url=r.get('url') or (f'https://doi.org/{doi}' if doi else ''), core=r['core'][:200], core2='',
            note=r.get('note') or ('会议报告' if typ == '会议' else '在线发表'), agenda=r.get('agenda', '')))
        seen |= keys; added += 1
D['items'].sort(key=lambda x: (x['date'], x['id']), reverse=True)
# 周表延伸到最新条目所在周
last = datetime.date.fromisoformat(D['weeks'][0]['s'])
maxd = datetime.date.fromisoformat(max(x['date'] for x in D['items']))
while last + datetime.timedelta(7) <= maxd:
    last += datetime.timedelta(7)
    D['weeks'].insert(0, dict(w=isow(last.isoformat()), s=last.isoformat(), e=(last + datetime.timedelta(6)).isoformat()))
D['stats'] = dict(total=len(D['items']), types=collections.Counter(x['type'] for x in D['items']))
D['gen'] = datetime.date.today().isoformat()
open(P, 'w', encoding='utf-8').write('window.DATA=' + json.dumps(D, ensure_ascii=False, separators=(',', ':')) + ';')
print(f'added {added}, skipped {skipped}, total {len(D["items"])}, weeks {len(D["weeks"])} {D["weeks"][-1]["w"]}..{D["weeks"][0]["w"]}')
