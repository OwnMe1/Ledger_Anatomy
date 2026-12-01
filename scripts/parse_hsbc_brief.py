#!/usr/bin/env python3
import csv, json, re
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
rows=[]
for fn in ['briefs/hsbc-sinaloa.act1_2.tsv','briefs/hsbc-sinaloa.act3_4.tsv']:
    with open(ROOT/fn) as f:
        for x in csv.DictReader(f,delimiter='|'):
            rows.append(x)

def t2s(t):
    m,s=t.split(':'); return int(m)*60+int(s)

frames=[]
for i,r in enumerate(rows):
    fr=t2s(r['time'])
    dur=int(r['dur'])
    typ=r['type'].split()[0]
    vtxt=r['voice'].strip()
    is_verdict=typ.startswith('вердикт')
    voice=None
    if vtxt and vtxt!='—':
        voice={'text':vtxt,'voice':'af_bella' if is_verdict else 'am_fenrir','speed':1.0 if is_verdict else 1.07}
    frames.append({
        'id':f'f{i+1:03d}','time':r['time'],'from':fr,'to':fr+dur,'dur':dur,
        'type':typ,'type_label':r['type'],'event':r['event'],'voice':voice,
        'transition':r['transition'],'role':r['role'],'music':r['music'],
        'index':i+1,
    })
out={'title':'HSBC and the Sinaloa Cartel: how a global bank became a laundry','fps':30,'width':1920,'height':1080,'duration':frames[-1]['to'],'frames':frames}
(ROOT/'briefs/hsbc-sinaloa.timeline.json').write_text(json.dumps(out,indent=2,ensure_ascii=False)+'\n')
print('frames',len(frames),'duration',out['duration'])
words=sum(len(f['voice']['text'].split()) for f in frames if f['voice'])
print('words',words)
