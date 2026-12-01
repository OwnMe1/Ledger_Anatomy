#!/usr/bin/env python3
import json, os, sys
from pathlib import Path
import numpy as np, soundfile as sf
from kokoro import KPipeline
ROOT=Path(__file__).resolve().parent.parent
timeline=Path(sys.argv[1] if len(sys.argv)>1 else ROOT/'briefs/hsbc-sinaloa.timeline.json')
d=json.load(open(timeline))
outdir=ROOT/'public'/'episode'/'voice'
outdir.mkdir(parents=True,exist_ok=True)
pipes={}
rows=[]
for f in d['frames']:
    v=f.get('voice')
    if not v: continue
    voice=v['voice']; speed=float(v['speed']); text=v['text'].strip()
    lang='b' if voice.startswith(('bm_','bf_')) else 'a'
    if lang not in pipes: pipes[lang]=KPipeline(lang_code=lang)
    gen=pipes[lang](text, voice=voice, speed=speed)
    chunks=[a for _,_,a in gen]
    if not chunks: raise RuntimeError('no audio '+f['id'])
    audio=np.concatenate(chunks) if len(chunks)>1 else chunks[0]
    out=outdir/f"{f['id']}.wav"
    sf.write(out,audio,24000)
    dur=len(audio)/24000
    rows.append({'id':f['id'],'dur':round(dur,3),'words':len(text.split()),'text':text,'voice':voice,'speed':speed})
    print(f"{f['id']} {dur:6.2f}s {len(text.split()):3d}w", flush=True)
json.dump(rows,open(ROOT/'out'/'tts_durations.json','w'),indent=2)
total=sum(r['dur'] for r in rows)
print('TOTAL',round(total,2),'s =',round(total/60,2),'min; lines',len(rows))
