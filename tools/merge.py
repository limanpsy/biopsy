import json,csv,re,sys,datetime,collections
S=sys.argv[1]; OUT=sys.argv[2]
gem=json.load(open(S+'/gem/data.json'))
gptd=json.load(open(S+'/gpt/dataset.json'))
recs=list(csv.DictReader(open(S+'/gpt/records.csv',encoding='utf-8-sig')))
def ndoi(u):
    m=re.search(r'(10\.\d{4,9}/[^\s?#"]+)',u or '',re.I); return m.group(1).lower().rstrip('.') if m else ''
def ntitle(t): return re.sub(r'[^a-z0-9]','',(t or '').lower())[:120]
def isow(d):
    y,w,_=datetime.date.fromisoformat(d).isocalendar(); return f'{y}-W{w:02d}'
def big(s): s=re.sub(r'\s','',s); return {s[i:i+2] for i in range(len(s)-1)}
items=[]; idx={}
def tnorm(t):
    if '综述' in t or '荟萃' in t: return '综述/荟萃'
    if '会议' in t: return '会议'
    return '期刊论文'
for it in gem['items']:
    x=dict(id=it['id'],ch=it['chapter'],sec=it['section'],type=tnorm(it['type']),label=it['type'],date=it['pub_date'],
           week=isow(it['pub_date']),title=it['title'],cn=it['cn_title'],venue=it['venue'],authors='',
           cite=it['citation'],url=it['url'],core=it['core_view'],core2='',src=['Gemini'],note='')
    items.append(x)
    for k in (ndoi(it['url']),'t:'+ntitle(it['title'])):
        if k and k!='t:': idx[k]=x
    m=re.match(r'PMID-(\d+)',it['id'])
    if m: idx['p:'+m.group(1)]=x
# section text for auto-assign
secs={c['id']:[(s['code'],big(s['title']+''.join(s['key_points']))) for s in c['sections']] for c in gem['chapters']}
dup=0
for r in recs:
    doi=(r['DOI'] or '').lower().strip(); keys=[doi, 'p:'+r['PMID'] if r['PMID'] else '', 't:'+ntitle(r['原题名'])]
    hit=next((idx[k] for k in keys if k and k!='t:' and k in idx),None)
    if hit:
        dup+=1
        if 'ChatGPT' not in hit['src']: hit['src'].append('ChatGPT')
        if r['中文要点'] and r['中文要点'] not in hit['core']: hit['core2']=r['中文要点']
        continue
    ch=int(r['章号']); b=big(r['中文要点']+r['原题名'])
    sec=max(secs[ch],key=lambda s:len(b&s[1]))[0]
    yr=r['日期'][:4]; au=r['作者或报告者'].strip()
    cite=(f"{au} ({yr}). " if au else f"({yr}). ")+r['原题名'].rstrip('.')+'. '+r['出处']+'.'
    if doi: cite+=f' https://doi.org/{doi}'
    if r['议程编号']: cite+=f" [议程 {r['议程编号']}]"
    url=r['原文链接'] or (f'https://doi.org/{doi}' if doi else '')
    x=dict(id=('PMID-'+r['PMID']) if r['PMID'] else (doi or 'C-'+str(len(items))),ch=ch,sec=sec,type=tnorm(r['类型']),label=r['类型'],
           date=r['日期'],week=isow(r['日期']),title=r['原题名'],cn='',venue=r['出处'],authors=au,cite=cite,url=url,
           core=r['中文要点'],core2='',src=['ChatGPT'],note=r['日期口径'],agenda=r['会议来源链接'])
    items.append(x)
    for k in keys:
        if k and k!='t:': idx[k]=x
for x in items: x['core']=x['core'][:200]; x['core2']=x['core2'][:200]
items.sort(key=lambda x:(x['date'],x['id']),reverse=True)
# weeks
d0=datetime.date(2024,12,2); weeks=[]
while d0<=datetime.date(2026,12,6):
    weeks.append(dict(w=isow(d0.isoformat()),s=d0.isoformat(),e=(d0+datetime.timedelta(6)).isoformat())); d0+=datetime.timedelta(7)
weeks.reverse()
# outline + textbook pages from GPT
chs=[]
for c in gem['chapters']:
    g=gptd['chapters'].get(str(c['id']))
    c=dict(c); c['tb_topics']=[dict(p=t['page'],n=t['name'],tags=t['tags']) for t in g['topics']] if g else []
    c['tb_intro']=g['intro'] if g else ''
    chs.append(c)
mods=[{k:v for k,v in m.items() if k!='chapters'}|{'chapters':[c['id'] if isinstance(c,dict) else c for c in m['chapters']]} for m in gem['modules']]
out=dict(modules=mods,chapters=chs,weeks=weeks,items=items,
  stats=dict(total=len(items),dup=dup,gem=len(gem['items']),gpt=len(recs),types=collections.Counter(x['type'] for x in items),
             both=sum(len(x['src'])>1 for x in items)),
  confSources=gptd['confSources'],
  gen=datetime.date.today().isoformat())
open(OUT,'w').write('window.DATA='+json.dumps(out,ensure_ascii=False,separators=(',',':'))+';')
print(out['stats'], len(weeks), weeks[-1], weeks[0])
print(mods[0])
