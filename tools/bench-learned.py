"""Each learned instrument against its own recordings, note by note (LEADS.md, section 8): the attack (its shape over
the first 150 ms in 5 ms blocks, overshoot, rise, the pop above 3 kHz, the noise in it) and the sustain (the noise
between the harmonics, brightness). The worklet is rendered in Node (tools/render-learned.ts).

Usage: python3 -I tools/bench-learned.py [worklet.ts] [instrument ...]   (MODELS=<dir> to try other models)
"""
import json, subprocess, sys, os, numpy as np
FS=48000; SP=os.path.dirname(os.path.abspath(__file__)); TMP=os.environ.get('TMPDIR','/tmp')
def decode(p):
    raw=subprocess.run(['ffmpeg','-loglevel','error','-i',p,'-f','f32le','-ac','1','-ar',str(FS),'-'],capture_output=True,check=True).stdout
    return np.frombuffer(raw,np.float32).astype(float)
def render(name,pitch,dyn,worklet):
    out=f'{TMP}/bench-learned.f32'
    subprocess.run(['node',f'{SP}/render-learned.ts',f"{os.environ.get('MODELS','public/models')}/{name}.json",str(pitch),str(dyn),'1.2',out],check=True,env={**os.environ,**({'WORKLET':worklet} if worklet else {})})
    return np.fromfile(out,np.float32).astype(float)
def db(x): return 10*np.log10(x+1e-20)
def measure(x,f0):
    on=int(np.argmax(np.abs(x)>np.abs(x).max()*0.01)); x=x[on:]
    w=int(0.002*FS); env=np.array([np.mean(x[i:i+w]**2) for i in range(0,int(0.1*FS),w)])
    sus=np.mean(x[int(0.3*FS):int(0.6*FS)]**2)
    over=db(env.max()/sus); rise=np.argmax(env>sus*0.5)*2
    b=int(0.005*FS); st=np.mean(x[int(0.15*FS):int(0.3*FS)]**2)
    L=max(b,int(2*FS/f0)); shape=np.array([db(np.mean(x[max(0,i+b//2-L//2):max(0,i+b//2-L//2)+L]**2)/st) for i in range(0,int(0.15*FS),b)])
    def hf(a,b): 
        s=x[int(a*FS):int(b*FS)]; S=np.abs(np.fft.rfft(s*np.hanning(len(s))))**2; fq=np.fft.rfftfreq(len(s),1/FS)
        return S[fq>3000].sum()/len(s)
    pop=db(hf(0,0.025)/hf(0.3,0.6))
    def inharm(a,n):
        s=x[int(a*FS):int(a*FS)+n]; S=np.abs(np.fft.rfft(s*np.hanning(n),n*4))**2; fq=np.fft.rfftfreq(n*4,1/FS)
        k=np.round(fq/f0); away=(np.abs(fq-k*f0)>0.25*f0)&(fq>0.5*f0)
        return db(S[away].sum()/S.sum()), float((S*fq).sum()/S.sum())
    a_inh,_=inharm(0,1024); s_inh,cent=inharm(0.35,8192)
    return dict(shape=shape,over=over,rise=rise,pop=pop,a_inh=a_inh,s_inh=s_inh,cent=cent)
args=sys.argv[1:]; worklet=args.pop(0) if args and args[0].endswith('.ts') else None; names=args or ['clarinet','sax','flute','violin','trumpet','trombone','harmonica']
print(f"{'':16s}{'overshoot':>10s}{'rise ms':>8s}{'pop >3k':>9s}{'attack noise':>13s}{'sustain noise':>14s}{'centroid':>9s}")
for name in names:
    man=json.load(open(f'public/sounds/{name}/manifest.json'))
    model=json.load(open(f"{os.environ.get('MODELS','public/models')}/{name}.json"))
    top=max(s['velocity'] for s in man['samples'])
    ss=sorted([s for s in man['samples'] if s['velocity']==top and s.get('rr',1)==1],key=lambda s:s['pitch'])
    for s in [ss[len(ss)//4],ss[3*len(ss)//4]]:
        lay=next(l for l in model['layers'] if l['pitch']==s['pitch'] and l['velocity']==s['velocity'])
        f0=lay['f0']
        R=measure(decode(f"public/sounds/{name}/{s['file']}"),f0)
        L=measure(render(name,69+12*np.log2(f0/440),s['velocity'],worklet),f0)
        err=np.mean(np.abs(np.clip(R['shape'],-30,20)-np.clip(L['shape'],-30,20)))
        print(f"{name[:9]+' '+str(s['pitch']):12s} attack shape off by {err:4.1f} dB on average (first 150 ms)")
        for tag,m in (('rec',R),('ours',L)):
            print(f"{name[:9]+' '+str(s['pitch']):12s}{tag:>4s}{m['over']:9.1f}dB{m['rise']:7d}{m['pop']:8.1f}dB{m['a_inh']:11.1f}dB{m['s_inh']:12.1f}dB{m['cent']:8.0f}")
