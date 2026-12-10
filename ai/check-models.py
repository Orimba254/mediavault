"""Opt-in local inference smoke test using a generated image and optional approved speech file."""
import argparse, json, math, os, pathlib, subprocess, sys, tempfile

def invoke(task, *args):
    runner=pathlib.Path(__file__).with_name('local-models.py')
    p=subprocess.run([sys.executable,str(runner),task,*map(str,args)],capture_output=True,text=True,timeout=180,check=True)
    return json.loads(p.stdout)

def check_vector(out):
    v=out['vector']
    if len(v)!=512 or not all(math.isfinite(x) for x in v) or abs(math.sqrt(sum(x*x for x in v))-1)>0.01:
        raise ValueError('Invalid embedding')

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--whisper-file',help='Authorized non-sensitive audio/video containing speech')
    args=parser.parse_args(); failed=False
    if os.environ.get('MV_CLIP_CHECKPOINT'):
        try:
            from PIL import Image, ImageDraw
            with tempfile.TemporaryDirectory() as tmp:
                p=pathlib.Path(tmp)/'fixture.png'; im=Image.new('RGB',(256,256),'white'); ImageDraw.Draw(im).rectangle((48,48,208,208),fill='blue'); im.save(p)
                out=invoke('clip-image',p,json.dumps(['blue square','water tank','printed sign'])); check_vector(out); check_vector(invoke('clip-text','a blue square'))
            print('PASS: OpenCLIP image and text inference (not an accuracy benchmark).')
        except Exception as exc:
            failed=True; print('FAIL: OpenCLIP inference:',type(exc).__name__)
    else: print('SKIP: OpenCLIP checkpoint not configured.')
    if args.whisper_file:
        try:
            if not os.environ.get('MV_WHISPER_MODEL_DIR'): raise ValueError('Whisper model not configured')
            p=pathlib.Path(args.whisper_file).resolve(strict=True)
            out=invoke('transcribe',p)
            if not out.get('segments') or not any(s.get('text','').strip() for s in out['segments']): raise ValueError('No speech recognized')
            print('PASS: Whisper returned speech segments (accuracy requires manual review).')
        except Exception as exc:
            failed=True; print('FAIL: Whisper inference:',type(exc).__name__)
    else: print('SKIP: Supply --whisper-file with a non-sensitive speech recording to test Whisper.')
    return 1 if failed else 0
if __name__=='__main__': sys.exit(main())
