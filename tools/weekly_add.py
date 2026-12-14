"""周度增量更新：python3 tools/weekly_add.py updates/<周次>.json assets/data.js
JSON 格式：{"week_end": "YYYY-MM-DD", "items": [ {ch, sec, type, label, date, title, cn, venue, authors, doi, url, core, note} ... ]}
- 周次列表自动延伸到 week_end 所在 ISO 周（即使该周没有条目，也会作为空周出现）
- 按 DOI / 标题去重；core 截断到 200 字；重算统计与生成日期"""
import json,re,sys,datetime,collections
src,out=sys.argv[1],sys.argv[2]
upd=json.load(open(src,encoding='utf-8'))
s=open(out,encoding='utf-8').read(); D=json.loads(s[s.index('=')+1:].rstrip().rstrip(';'))
def isow(d):
    y,w,_=datetime.date.fromisoformat(d).isocalendar(); return f'{y}-W{w:02d}'
nt=lambda t:re.sub(r'[^a-z0-9]','',(t or '').lower())[:120]
seen={x['id'].lower() for x in D['items']}|{'t:'+nt(x['title']) for x in D['items']}
added=0
for it in upd['items']:
    doi=(it.get('doi') or '').lower()
    iid=it.get('id') or doi or f"C-{len(D['items'])}"
    if iid.lower() in seen or 't:'+nt(it['title']) in seen: continue
    au=it.get('authors','').strip(); yr=it['date'][:4]
    cite=it.get('cite') or ((f"{au} ({yr}). " if au else f"({yr}). ")+it['title'].rstrip('.')+'. '+it['venue']+'.'+(f' https://doi.org/{doi}' if doi else ''))
    D['items'].append(dict(id=iid,ch=it['ch'],sec=it['sec'],type=it['type'],label=it.get('label',it['type']),date=it['date'],
        week=isow(it['date']),title=it['title'],cn=it.get('cn',''),venue=it['venue'],authors=au,cite=cite,
        url=it.get('url') or (f'https://doi.org/{doi}' if doi else ''),core=it['core'][:200],core2='',note=it.get('note',''),agenda=it.get('agenda','')))
    seen.add(iid.lower()); added+=1
D['items'].sort(key=lambda x:(x['date'],x['id']),reverse=True)
end=datetime.date.fromisoformat(upd['week_end']); last=datetime.date.fromisoformat(D['weeks'][0]['s'])
while last+datetime.timedelta(7)<=end:
    last+=datetime.timedelta(7)
    D['weeks'].insert(0,dict(w=isow(last.isoformat()),s=last.isoformat(),e=(last+datetime.timedelta(6)).isoformat()))
D['stats']=dict(total=len(D['items']),types=collections.Counter(x['type'] for x in D['items']))
D['gen']=datetime.date.today().isoformat()
open(out,'w',encoding='utf-8').write('window.DATA='+json.dumps(D,ensure_ascii=False,separators=(',',':'))+';')
print('added',added,'total',D['stats'],'weeks',len(D['weeks']),D['weeks'][0])
