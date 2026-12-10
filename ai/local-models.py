"""Offline model runner: one-shot CLI or persistent JSON-lines worker over private stdio."""
import os, sys, json, pathlib, contextlib, gc, time
os.environ['HF_HUB_OFFLINE']='1'
os.environ['TRANSFORMERS_OFFLINE']='1'
os.environ['HF_HUB_DISABLE_TELEMETRY']='1'

class Models:
    def __init__(self):
        self.family=None; self.cached=None; self.label_cache=None
        self.device=os.environ.get('MV_AI_DEVICE','cpu')
        if self.device not in ('cpu','cuda'): raise ValueError('Invalid device')
        self.threads=max(1,min(8,int(os.environ.get('MV_AI_THREADS','2'))))
        self.loads=0
    def clear(self):
        self.cached=None; self.label_cache=None; self.family=None
        gc.collect()
        torch=sys.modules.get('torch')
        if torch is not None and self.device=='cuda': torch.cuda.empty_cache()
    def load(self,family):
        if self.family==family: return self.cached
        self.clear()
        if family=='clip':
            import torch, open_clip
            checkpoint=pathlib.Path(os.environ['MV_CLIP_CHECKPOINT'])
            if not checkpoint.is_file(): raise ValueError('Local checkpoint missing')
            torch.set_num_threads(self.threads)
            if self.device=='cuda' and not torch.cuda.is_available(): raise ValueError('CUDA unavailable')
            model, _, preprocess=open_clip.create_model_and_transforms('ViT-B-32',pretrained=str(checkpoint),device=self.device)
            model.eval(); self.cached=(model,preprocess,open_clip.get_tokenizer('ViT-B-32'))
        elif family=='whisper':
            from faster_whisper import WhisperModel
            path=pathlib.Path(os.environ['MV_WHISPER_MODEL_DIR'])
            if not path.is_dir(): raise ValueError('Local model missing')
            self.cached=WhisperModel(str(path),device=self.device,compute_type='float16' if self.device=='cuda' else 'int8',cpu_threads=self.threads,local_files_only=True)
        else: raise ValueError('Unknown model family')
        self.family=family; self.loads+=1
        return self.cached
    def run(self,task,args):
        if task in ('clip-image','clip-text'):
            model,preprocess,tokenizer=self.load('clip')
            import torch
            from PIL import Image
            with torch.inference_mode():
                if task=='clip-text':
                    vector=model.encode_text(tokenizer([args[0]]).to(self.device))
                    return {'vector':torch.nn.functional.normalize(vector.float(),dim=-1)[0].tolist()}
                labels=json.loads(args[1]);
                if not isinstance(labels,list) or len(labels)>100 or not all(isinstance(x,str) and len(x)<=100 for x in labels): raise ValueError('Invalid labels')
                with Image.open(args[0]) as im: image=preprocess(im.convert('RGB')).unsqueeze(0).to(self.device)
                vector=torch.nn.functional.normalize(model.encode_image(image).float(),dim=-1)
                key=tuple(labels)
                if self.label_cache is None or self.label_cache[0]!=key:
                    text=torch.nn.functional.normalize(model.encode_text(tokenizer(['a photograph of '+x for x in labels]).to(self.device)).float(),dim=-1)
                    self.label_cache=(key,text)
                scores=(vector @ self.label_cache[1].T)[0].tolist()
                return {'vector':vector[0].tolist(),'tags':[{'label':labels[i],'score':scores[i]} for i in sorted(range(len(labels)),key=lambda i:scores[i],reverse=True)[:5] if scores[i]>=0.20]}
        if task=='transcribe':
            model=self.load('whisper')
            segments,info=model.transcribe(args[0],beam_size=1,condition_on_previous_text=False)
            out=[]
            for s in segments:
                out.append({'start':round(s.start,2),'end':round(s.end,2),'text':s.text.strip()[:1000]})
                if len(out)>=300: break
            return {'language':info.language,'segments':out}
        raise ValueError('Unknown task')

def worker():
    # Preserve a private protocol descriptor; redirect native library stdout as well.
    protocol=os.fdopen(os.dup(sys.stdout.fileno()),"w",encoding="utf-8",buffering=1)
    os.dup2(sys.stderr.fileno(),sys.stdout.fileno())
    models=Models()
    for line in sys.stdin:
        req=None
        try:
            if len(line)>65536: raise ValueError('Request too large')
            req=json.loads(line); task=req['task']; args=req['args']
            if not isinstance(args,list) or not all(isinstance(a,str) for a in args): raise ValueError('Invalid arguments')
            before=time.monotonic()
            with contextlib.redirect_stdout(sys.stderr): result=models.run(task,args)
            response={'id':req['id'],'ok':True,'result':result,'family':models.family,'loads':models.loads,'elapsedMs':round((time.monotonic()-before)*1000)}
            encoded=json.dumps(response,allow_nan=False,ensure_ascii=True)
        except Exception as e:
            encoded=json.dumps({'id':req.get('id') if isinstance(req,dict) else None,'ok':False,'error':type(e).__name__})
        print(encoded,file=protocol,flush=True)

if __name__=='__main__':
    try:
        if sys.argv[1]=='serve': worker()
        else:
            with contextlib.redirect_stdout(sys.stderr): result=Models().run(sys.argv[1],sys.argv[2:])
            print(json.dumps(result,allow_nan=False,ensure_ascii=True))
    except Exception as e:
        print(type(e).__name__,file=sys.stderr); sys.exit(1)
