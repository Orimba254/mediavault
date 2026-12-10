"""Explicit download-only setup. No media input. Review model licenses before running."""
from pathlib import Path
from huggingface_hub import hf_hub_download, snapshot_download
root = Path(__file__).resolve().parent / 'models'
clip = root / 'clip' / 'open_clip_pytorch_model.bin'
whisper = root / 'whisper'
if not clip.is_file():
    hf_hub_download(repo_id='laion/CLIP-ViT-B-32-laion2B-s34B-b79K', filename=clip.name, local_dir=clip.parent)
else:
    print('Reusing existing OpenCLIP checkpoint (verify trusted provenance).')
if not all((whisper / n).is_file() for n in ('model.bin','config.json','tokenizer.json','vocabulary.txt')):
    snapshot_download(repo_id='Systran/faster-whisper-base', local_dir=whisper)
else:
    print('Reusing existing Whisper model files.')
print('Model files present; actual inference still needs verification.')
