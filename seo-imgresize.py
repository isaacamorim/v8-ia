import os, sys, shutil
from PIL import Image
APPLY = '--apply' in sys.argv
MAXSIDE = 1920
BACKUP = './Imgs/_backup_resize'
skip_dirs = {'node_modules','.git','.venv','.vs','.vscode','Imgs backup 22_05_26','pdfs','Reposicao','_backup_resize'}
exts = {'.png','.jpg','.jpeg','.webp'}
targets=[]
for root,dirs,files in os.walk('.'):
    dirs[:] = [d for d in dirs if d not in skip_dirs]
    for fn in files:
        e=os.path.splitext(fn)[1].lower()
        if e not in exts: continue
        p=os.path.join(root,fn)
        try:
            with Image.open(p) as im: w,h=im.size
        except Exception: continue
        if max(w,h) > MAXSIDE:
            targets.append((p,w,h,os.path.getsize(p)))
before=sum(t[3] for t in targets)
after_est=0
print("%d imagens a redimensionar (lado>%dpx). MAXSIDE=%d"%(len(targets),MAXSIDE,MAXSIDE))
for p,w,h,sz in sorted(targets,key=lambda x:-x[3]):
    scale=MAXSIDE/max(w,h); nw,nh=int(round(w*scale)),int(round(h*scale))
    print("  %7.0fKB %5dx%-5d -> %4dx%-4d  %s"%(sz/1024,w,h,nw,nh,p.replace(os.sep,'/')))
    if APPLY:
        # backup
        rel=os.path.relpath(p,'.'); bpath=os.path.join(BACKUP,rel)
        os.makedirs(os.path.dirname(bpath),exist_ok=True)
        if not os.path.exists(bpath): shutil.copy2(p,bpath)
        with Image.open(p) as im:
            im=im.convert(im.mode)
            im.thumbnail((MAXSIDE,MAXSIDE), Image.LANCZOS)
            ext=os.path.splitext(p)[1].lower()
            if ext=='.webp': im.save(p,'WEBP',quality=82,method=6)
            elif ext in ('.jpg','.jpeg'): im.save(p,'JPEG',quality=85,optimize=True,progressive=True)
            else: im.save(p,'PNG',optimize=True)
        after_est+=os.path.getsize(p)
print("\npeso desses arquivos ANTES: %.1f MB"%(before/1e6))
if APPLY: print("peso DEPOIS: %.1f MB (economia %.1f MB)"%(after_est/1e6,(before-after_est)/1e6))
else: print("(dry-run — rode com --apply; backup em %s)"%BACKUP)
