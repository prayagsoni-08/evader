"""Rebuild Evader's original synthetic soundtrack and UI click. No recordings or samples."""
import numpy as np
import wave
import subprocess
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / 'assets'
OUT.mkdir(parents=True, exist_ok=True)
SR=32000
BPM=102
BEAT=60/BPM
LENGTH=round(16*4*BEAT*SR)
rng=np.random.default_rng(87012)
mix=np.zeros((LENGTH,2),dtype=np.float64)

def hz(midi): return 440*2**((midi-69)/12)

def add(x, seconds, pan=0):
    start=round(seconds*SR)
    idx=(start+np.arange(len(x)))%LENGTH
    np.add.at(mix[:,0],idx,x*np.sqrt((1-pan)/2))
    np.add.at(mix[:,1],idx,x*np.sqrt((1+pan)/2))

def pluck(note,duration,amp):
    t=np.arange(round(duration*SR))/SR
    f=hz(note)
    env=(1-np.exp(-t*110))*np.exp(-t*6.5)*np.minimum(1,(duration-t)*45)
    return amp*env*(np.sin(2*np.pi*f*t)+.25*np.sin(4*np.pi*f*t)+.1*np.sin(6*np.pi*f*t))

def bass(note,duration,amp):
    t=np.arange(round(duration*SR))/SR
    f=hz(note)
    env=np.minimum(t*40,1)*np.minimum((duration-t)*10,1)*np.exp(-t*1.8)
    return amp*env*(np.sin(2*np.pi*f*t)+.17*np.sin(4*np.pi*f*t))

def pad(note,duration,amp):
    t=np.arange(round(duration*SR))/SR
    f=hz(note)
    env=np.sin(np.pi*t/duration)**1.5
    return amp*env*(np.sin(2*np.pi*f*t)+.25*np.sin(2*np.pi*(f+.28)*t)+.15*np.sin(4*np.pi*f*t))

def beatdrum(amp):
    t=np.arange(round(.20*SR))/SR
    return amp*np.sin(2*np.pi*(48*t+42*(1-np.exp(-t*40))/40))*np.exp(-t*19)*np.minimum(1,t*300)

def tick(amp):
    t=np.arange(round(.045*SR))/SR
    n=rng.normal(0,1,len(t))
    return amp*np.diff(n,prepend=0)*np.exp(-t*110)*np.minimum(1,t*400)

# Original repeating harmonic progression and asymmetric rhythmic motif.
chords=[(38,[50,57,60,65]),(34,[50,53,58,62]),(43,[50,55,58,62]),(33,[49,55,57,64])]
motifs=[(0,1,2,1,3,2),(1,0,3,1,2,0),(0,2,1,3,1,2),(2,0,1,2,3,1)]
for bar in range(16):
    root,notes=chords[bar//2%4]
    start=bar*4*BEAT
    for i,n in enumerate(notes[:3]):
        add(pad(n,4.7*BEAT,.035),start-.35*BEAT,(-.65,.4,0)[i])
    for pos in (0,1.5,2.5):
        add(bass(root, .7*BEAT, .16 if pos==0 else .105), start+pos*BEAT)
    for i,pos in enumerate((.25,1,1.75,2.5,3,3.5)):
        n=notes[motifs[bar%4][i]]+12
        x=pluck(n,.55,.075 if i in (0,3) else .045)
        add(x,start+pos*BEAT,(-.42,.36)[i%2])
        add(x*.16,start+pos*BEAT+.75*BEAT,(.35,-.4)[i%2])
    for pos in (0,2,3.5):
        add(beatdrum(.14 if pos==0 else .075),start+pos*BEAT)
    for pos in (0.5,1.5,2.5,3.5):
        add(tick(.015),start+pos*BEAT,.4 if pos%2<1 else -.4)

mix=np.tanh(mix*1.7)
mix*=.82/max(np.max(np.abs(mix)),1e-9)

def writewav(path,data):
    data=np.asarray(data)
    with wave.open(str(path),'wb') as f:
        f.setnchannels(1 if data.ndim==1 else data.shape[1])
        f.setsampwidth(2); f.setframerate(SR)
        f.writeframes((np.clip(data,-1,1)*32767).astype('<i2').tobytes())

writewav(OUT/'heist-theme.wav',mix)
t=np.arange(round(.10*SR))/SR
ui=.25*(np.sin(2*np.pi*780*t)+.45*np.sin(2*np.pi*1300*t))*np.exp(-t*70)*np.minimum(1,t*600)
writewav(OUT/'ui-click.wav',ui)

for name,bitrate in [('heist-theme','64k'),('ui-click','48k')]:
    subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(OUT/(name+'.wav')),'-codec:a','libmp3lame','-b:a',bitrate,str(OUT/(name+'.mp3'))],check=True)
    (OUT/(name+'.wav')).unlink()
