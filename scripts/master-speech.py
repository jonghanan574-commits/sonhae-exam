"""Master the speech excerpts in a staged Pages build. Requires Python, numpy,
scipy and FFmpeg with libmp3lame. Source recordings and v1 URLs stay intact.
"""
import os
import re
import sys
import subprocess
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from scipy import signal, ndimage

SR, SAMPLES, OLD, NEW = 24000, 576, 144, 288
# Zero-phase filters avoid moving the word and drawing cues.
HP = signal.butter(2, 57, 'highpass', fs=SR, output='sos')
HF = signal.butter(3, 4250, 'highpass', fs=SR, output='sos')


def ffmpeg(args, data):
    return subprocess.run(['ffmpeg', '-v', 'error', '-nostdin', '-threads', '1',
                           *args, 'pipe:1'], input=data, stdout=subprocess.PIPE,
                          check=True).stdout


def decode(data):
    return np.frombuffer(ffmpeg(['-f','mp3','-i','pipe:0','-f','f32le'], data), '<f4')


def encode(x):
    # libmp3lame delay + MP3 decoder delay is 1105 samples. Round up to an
    # exact pair of 576-sample frames, then remove those frames and end padding.
    padded = np.pad(x, (2*SAMPLES-1105, 0))
    data = ffmpeg(['-f','f32le','-ar',str(SR),'-ac','1','-i','pipe:0',
                   '-c:a','libmp3lame','-b:a','96k','-reservoir','0',
                   '-write_xing','0','-id3v2_version','0','-f','mp3'],
                  padded.astype('<f4', copy=False).tobytes())
    return data[2*NEW : (len(x)//SAMPLES+2)*NEW]


def level(power):
    return 10*np.log10(np.maximum(power,1e-12))


def db_gain(db):
    return np.power(10.,db/20.).astype(np.float32)


def gain_curve(values):
    # 2 ms control grid, interpolate without step changes.
    following = np.r_[values[1:], values[-1]]
    phase = np.arange(48, dtype=np.float32)/48
    return (values[:,None]+(following-values)[:,None]*phase).reshape(-1)


def clean(x):
    y = signal.sosfiltfilt(HP,x).astype(np.float32)
    # Match voiced levels only. Never normalise pauses, or compress breaths
    # up to the same level as the narration.
    power = np.mean(y.reshape(-1,SAMPLES)**2, axis=1)
    active = power[power > 10**(-45/10)]
    if not len(active):
        raise ValueError('silent source')
    y *= db_gain(np.clip(-19.-level(active.mean()),-1.,1.))
    # A soft knee and short look-ahead reduce sharp sibilants in the high
    # band alone. Do not apply a permanent treble cut to the entire voice.
    hi = signal.sosfiltfilt(HF,y).astype(np.float32)
    power = np.mean(hi.reshape(-1,48)**2, axis=1)
    hf = level(ndimage.gaussian_filter1d(power,1.1))
    excess = hf+26.
    reduction = np.where(excess>=3,excess,np.maximum(0,excess+3)**2/12)
    reduction = np.minimum(16.,reduction*.82)
    ahead = ndimage.maximum_filter1d(reduction,5)
    release = np.exp(-.002/.040)
    tail = signal.lfilter([1.-release],[1.,-release],ahead)
    reduction = ndimage.gaussian_filter1d(np.maximum(ahead,tail),1.)
    y += hi*gain_curve(db_gain(-reduction)-1.)
    # Attenuate very low-level tails between phrases with soft transitions.
    a = y.reshape(-1,48)
    amp = level(ndimage.uniform_filter1d(np.mean(a*a,axis=1),7))
    quiet = np.clip((-55.-ndimage.maximum_filter1d(amp,15))*.9,0,14)
    quiet = ndimage.gaussian_filter1d(quiet,4)
    y *= gain_curve(db_gain(-quiet))
    # A look-ahead gain envelope protects isolated peaks, leaving headroom
    # for reconstruction and optional cues. Avoid waveform clipping.
    peaks = np.max(np.abs(a),axis=1)
    ceiling = 10**(-3./20)
    gain = np.minimum(1.,ceiling/np.maximum(ndimage.maximum_filter1d(peaks,13),1e-7))
    y *= gain_curve(ndimage.gaussian_filter1d(gain,2.,truncate=2.5))
    return y


def master(source):
    data = source.read_bytes()
    frames = len(data)//OLD
    original = decode(data)
    if len(original)!=frames*SAMPLES:
        raise ValueError(f'Unexpected track format {source}')
    x = clean(original)
    for attempt in range(3):
        encoded = encode(x)
        if len(encoded)!=frames*NEW:
            raise ValueError(f'Wrong frame count {source}')
        h = np.frombuffer(encoded,np.uint8).reshape(-1,NEW)
        if not np.all((h[:,0]==255)&(h[:,1]==243)&((h[:,2]&254)==164)&(h[:,4]==0)):
            raise ValueError(f'Not independently decodable {source}')
        out = decode(encoded)
        if len(out)!=len(original) or not np.isfinite(out).all():
            raise ValueError(f'Invalid decoded samples {source}')
        peak = np.max(np.abs(out))
        if peak <= 10**(-2./20):
            break
        x *= 10**(-2.3/20)/peak
    else:
        raise ValueError(f'Insufficient headroom {source}')
    # At most a tiny numerical shift is allowed. A codec delay is a build error.
    a,b = x[::3],out[::3]
    corr = np.sum(a*b)/np.sqrt(np.sum(a*a)*np.sum(b*b))
    if not corr>.98:
        raise ValueError(f'Loss of alignment or fidelity {source} {corr:.5f}')
    return encoded,float(peak),float(corr)


def build(root):
    targets = {'speech-v1':root/'speech-v2','speech-e':root/'speech-p2'}
    jobs = defaultdict(list)
    for old, folder in targets.items():
        folder.mkdir()
        for clip in (root/old).glob('*.mp3'):
            stem,start,count = clip.stem.rsplit('-',2)
            if stem.isdigit():
                n=int(stem)
                stem = f'part-male-{n-100}' if n>100 else f'vod-s8-{n:02d}'
            jobs[root/(stem+'.mp3')].append((int(start),int(count),folder/clip.name))
    for path in root.glob('vod-m7-??.mp3'):
        if re.fullmatch(r'vod-m7-\d\d',path.stem):
            jobs[path].append((0,path.stat().st_size//OLD,root/'speech-v2'/path.name))
    if not all(any((root/old).glob('*.mp3')) for old in targets):
        raise ValueError('Build legacy excerpts before mastering')
    def process(source):
        data,peak,corr = master(source)
        total=0
        for start,count,path in jobs[source]:
            clip=data[start*NEW:(start+count)*NEW]
            if start<0 or count<=0 or len(clip)!=count*NEW:
                raise ValueError(f'Bad slice {path}')
            path.write_bytes(clip)
            total+=len(clip)
        return peak,corr,total
    results=[]
    with ThreadPoolExecutor(max_workers=min(4,os.cpu_count() or 1)) as pool:
        for i,stat in enumerate(pool.map(process,sorted(jobs)),1):
            results.append(stat)
            if i%20==0:
                print('Mastered',i,'of',len(jobs),'sources',flush=True)
    print('Speech sources',len(jobs),'outputs',sum(map(len,jobs.values())),
          'bytes',sum(t[2] for t in results),'peak dBFS',round(20*np.log10(max(t[0] for t in results)),3),
          'minimum correlation',round(min(t[1] for t in results),5))


if __name__=='__main__':
    build(Path(sys.argv[1]).resolve())
