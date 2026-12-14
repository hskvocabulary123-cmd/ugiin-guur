import json,base64,io,sys
from PIL import Image
d=json.load(open('/mnt/project-files/website/v2/data.json'))
out=[];dst='/mnt/project-files/platform/worker/public/books/'
import os;os.makedirs(dst,exist_ok=True)
for b in d['books']:
    if b.get('hidden'): continue
    src=b['images'][0]['src'];raw=base64.b64decode(src.split(',',1)[1])
    im=Image.open(io.BytesIO(raw)).convert('RGB');im.thumbnail((360,520))
    im.save(dst+b['id']+'.jpg',quality=82,optimize=True)
    out.append({k:b.get(k) for k in ['id','title','vol','sub','desc','price','old','badge','saleTag','specs','preorder']})
    print(b['id'],im.size,os.path.getsize(dst+b['id']+'.jpg'))
json.dump({'shop':'https://hskvocabulary123-cmd.github.io/ugiin-guur/','delivery':d['settings'].get('delivery'),'bundleFreeDelivery':bool(d['settings'].get('bundleFreeDelivery')),'books':out},open(dst+'books.json','w'),ensure_ascii=False,indent=0)
