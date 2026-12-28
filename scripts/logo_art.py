# The logos on the boards of the chains, as public/logo/<chain>-<form>-<tone>.webp. Tone: c = on a light board, w = on a dark one, as the companies use them.
#   VUNGTAU_DATA=... uv run --with pillow --with numpy python scripts/logo_art.py      reads $VUNGTAU_DATA/logo/goc (files from Wikimedia, or from the company's own site: katinat, cellphones, dienthoaivui, pnj, canifa)
import os,numpy as np
from PIL import Image,ImageFilter
G=os.environ['VUNGTAU_DATA']+'/logo/goc/';G2=G[:-4]+'tai-moi/';O=os.path.join(os.path.dirname(__file__),'../public/logo/');os.makedirs(O,exist_ok=True)
def load(n,box=None,key=None):          # box: part of the file as fractions; key: 'white' or 'corner' = background colour to clear
    f=next(g+n+e for g in(G,G2) for e in('.png','.jpg','.webp') if os.path.exists(g+n+e));im=Image.open(f).convert('RGBA')
    if box:w,h=im.size;im=im.crop((int(box[0]*w),int(box[1]*h),int(box[2]*w),int(box[3]*h)))
    a=np.asarray(im).astype(float)/255
    if key:
        k=np.ones(3) if key=='white' else a[3,3,:3];d=np.abs(a[...,:3]-k).max(-1);al=np.clip(d/.45,0,1);c=np.where(al[...,None]>0,k+(a[...,:3]-k)/np.maximum(al,.02)[...,None],0);a=np.dstack([np.clip(c,0,1),al*a[...,3]])
    return a
sat=lambda a:a[...,:3].max(-1)-a[...,:3].min(-1)
def white(a,keep=lambda a:np.zeros(a.shape[:2],bool)):k=keep(a)[...,None];return np.dstack([np.where(k,a[...,:3],1),a[...,3]])
def save(name,a,size=512):
    y,x=np.where(a[...,3]>.1);a=a[y.min():y.max()+1,x.min():x.max()+1];im=Image.fromarray((a*255).round().astype('uint8'))
    r=min(size/im.width,256/im.height,1);im=im.resize((max(1,round(im.width*r)),max(1,round(im.height*r))),Image.LANCZOS);im.save(O+name+'.webp',quality=88,method=6)
def both(n,forms,a,dark=None):
    for f in forms:save(f'{n}-{f}-c',a);save(f'{n}-{f}-w',white(a) if dark is None else dark)
yellow=lambda a:(a[...,0]>.8)&(a[...,1]>.55)&(a[...,2]<.5)
a=load('acb');both('acb',['full','word'],a)
a=load('agribank_v');mark=a.copy();n=a.shape[1];x=np.where(a[...,3].max(0)>.1)[0];gap=next(i for i in range(x[0]+40,n) if a[:,i,3].max()<.1);both('agribank',['full'],a,white(a,lambda q:np.arange(n)[None,:].repeat(q.shape[0],0)<gap))
a=load('bhx',(.03,.1,.97,.9),'corner');both('bhx',['full'],a,a)
a=load('dmx',(.03,.1,.97,.9),'corner');both('dmx',['full'],a,a)
a=load('tgdd',(.03,.1,.97,.9),'corner');both('tgdd',['full'],a,a)
a=load('bidv');both('bidv',['full'],a,white(a,yellow))
a=load('bitis_v');both('bitis',['full'],a)
a=load('circlek',(.02,.08,.935,.8));w=np.clip((a[...,1]-.25)/.6,0,1);r=np.dstack([np.ones(a.shape[:2]+(3,)),w]);save('circlek-full-w',r);red=r.copy();red[...,:3]=(.93,.19,.14);save('circlek-full-c',red)
h,wd=r.shape[:2];k0=np.where(r[...,3].max(0)>.3)[0];k0=max(i for i in range(int(wd*.6),wd-9) if r[:,i,3].max()<.2 and i<wd*.8);k=r[:,k0:];save('circlek-mark-w',k);save('circlek-mark-c',red[:,k0:])
a=load('familymart');both('familymart',['full'],a,white(a,lambda q:np.arange(q.shape[1])[None,:].repeat(q.shape[0],0)<q.shape[1]*.2))
a=load('fptshop');both('fptshop',['full'],a,white(a,lambda q:sat(q)>.25))
a=load('gs25');both('gs25',['full'],a,white(a,lambda q:np.arange(q.shape[1])[None,:].repeat(q.shape[0],0)>q.shape[1]*.51))
a=load('hdbank',(0,0,1,.78),'white');both('hdbank',['full','word'],a,white(a,yellow))
a=load('highlands5g');h,w=a.shape[:2];a[int(h*.86):,int(w*.88):,3]=0;save('highlands-full-c',a)      # on a dark or red board the emblem is a red disc with a white rim
yy,xx=np.mgrid[0:h,0:w];ys,xs=np.where(a[...,3]>.1);x0,x1,y0,y1=xs.min(),xs.max(),ys.min(),ys.max();e=np.hypot((xx-(x0+x1)/2)/((x1-x0)/2),(yy-(y0+y1)/2)/((y1-y0)/2));disc=np.clip((1-e)*120,0,1);t=a[...,3:];save('highlands-full-w',np.dstack([t+(1-t)*np.array([.62,.12,.16]),disc]))
a=load('honda');both('honda',['full'],a)
a=load('longchau');save('longchau-full-w',a);d=a.copy();g=sat(a)<.25;d[g,:3]=(.11,.22,.53);save('longchau-full-c',d)
a=load('mixue_v');both('mixue',['full'],a,white(a,lambda q:np.arange(q.shape[1])[None,:].repeat(q.shape[0],0)<q.shape[1]*.27))
m=a[:,:int(a.shape[1]*.27)];both('mixue',['mark'],m,m)
a=load('mobifone');both('mobifone',['word'],a)
a=load('ocb');both('ocb',['full'],a,white(a,yellow))
a=load('petrolimex_p');row=a[...,3].max(1);gap=next(i for i in range(a.shape[0]//2,a.shape[0]) if row[i]<.05);trim=lambda q:q[np.ix_(np.where(q[...,3].max(1)>.1)[0],np.arange(q.shape[1]))][:,np.where(q[...,3].max(0)>.1)[0].min():np.where(q[...,3].max(0)>.1)[0].max()+1]
m,t=trim(a[:gap]),trim(a[gap:]);both('petrolimex',['mark'],m,m);both('petrolimex',['stack'],a,np.vstack([a[:gap],white(a[gap:])]))
hh=round(t.shape[0]*1.7);mm=np.asarray(Image.fromarray((m*255).astype('uint8')).resize((round(m.shape[1]*hh/m.shape[0]),hh),Image.LANCZOS))/255.;o=np.zeros((hh,mm.shape[1]+t.shape[0]//3+t.shape[1],4));o[:,:mm.shape[1]]=mm;y=(hh-t.shape[0])//2;w_=o.copy();o[y:y+t.shape[0],-t.shape[1]:]=t;w_[y:y+t.shape[0],-t.shape[1]:]=white(t);both('petrolimex',['full'],o,w_)
a=load('pharmacity');h,w=a.shape[:2];yy,xx=np.mgrid[0:h,0:w];d=h/2-np.hypot(np.maximum(np.abs(xx-w/2)-(w/2-h/2),0),yy-h/2);pill=np.clip(d,0,1);t=a[...,3:];both('pharmacity',['word'],np.dstack([a[...,:3]*t+(1-t),pill]))
save('pharmacity-word-w',np.dstack([a[...,:3]*t+(1-t),pill]))
if os.path.exists(G+'trungnguyen.png'):a=load('trungnguyen');both('trungnguyen',['full'],a)
a=load('phuclong_v');both('phuclong',['full'],a,a)
a=load('pizzacompany');both('pizzacompany',['full'],a,a)
if os.path.exists(G+'pizzahut2010.png'):a=load('pizzahut2010');both('pizzahut',['full'],a,white(a,lambda q:sat(q)>.4))
a=load('pvoil',(.38,0,1,.72));both('pvoil',['full'],a,a)
a=load('sacombank');both('sacombank',['word'],a)
a=load('seabank');both('seabank',['full'],a,white(a,lambda q:(sat(q)>.3)&(np.arange(q.shape[1])[None,:]<q.shape[1]*.23)))
a=load('techcombank_v');both('techcombank',['full'],a,white(a,lambda q:sat(q)>.4))
a=load('vietcombank');both('vietcombank',['full'],a,white(a,lambda q:np.arange(q.shape[0])[:,None].repeat(q.shape[1],1)<q.shape[0]*.55))
a=load('vietinbank',(0,0,1,.7));both('vietinbank',['full'],a)
w_=a.copy();w_[:,int(a.shape[1]*.785):,3]=0;both('vietinbank',['word'],w_)
a=load('viettel');both('viettel',['word'],a)
a=load('vinaphone');both('vinaphone',['word'],a)
a=load('namabank',(.03,.4,.97,.6),'corner');save('namabank-word-c',a);y=a.copy();y[...,:3]=(.98,.76,.13);save('namabank-word-w',y)
a=load('winmart',(0,0,1,.72));both('winmart',['full','word'],a)
a=load('vnpost');both('vnpost',['full'],a,white(a,yellow))
a=load('vinfast');h=a.shape[0];both('vinfast',['full'],a);both('vinfast',['mark'],a[:int(h*.8)])
def tint(a,c):return np.dstack([np.broadcast_to(np.array(c,float),a.shape[:2]+(3,)),a[...,3]])
def crop(a):y,x=np.where(a[...,3]>.1);return a[y.min():y.max()+1,x.min():x.max()+1]
def fit(a,h):im=Image.fromarray((np.clip(a,0,1)*255).round().astype('uint8'));return np.asarray(im.resize((max(1,round(im.width*h/im.height)),h),Image.LANCZOS))/255.
def beside(a,b,gap):                      # two parts next to each other, middles level
    h=max(a.shape[0],b.shape[0]);o=np.zeros((h,a.shape[1]+gap+b.shape[1],4));o[(h-a.shape[0])//2:(h-a.shape[0])//2+a.shape[0],:a.shape[1]]=a;o[(h-b.shape[0])//2:(h-b.shape[0])//2+b.shape[0],-b.shape[1]:]=b;return o
def over(a,b,gap):return beside(a.transpose(1,0,2),b.transpose(1,0,2),gap).transpose(1,0,2)
blank=lambda a,axis,lo,hi:next(i for i in range(int(a.shape[axis]*lo),int(a.shape[axis]*hi)) if a[...,3].max(1-axis)[i]<.05)      # first empty row (axis 0) or column (1) in a share of the picture
a=load('jt');both('jt',['full'],a);both('jt',['mark'],crop(a[:,:int(a.shape[1]*.535)]))
a=load('adidas');both('adidas',['full'],a)
a=load('kia');both('kia',['full'],a)
a=load('skechers');both('skechers',['word'],a)
a=load('mazda');y=blank(a,0,.6,.95);m,t=crop(a[:y]),crop(a[y:]);both('mazda',['full'],beside(fit(m,200),fit(t,96),24))
a=load('lining');y=blank(a,0,.5,.8);m,t=crop(a[:y]),crop(a[y:]);both('lining',['full'],beside(fit(t,110),fit(m,130),30))
a=load('scb');both('scb',['full'],a)
a=load('vpbank');both('vpbank',['full'],a,white(a,lambda q:np.arange(q.shape[1])[None,:].repeat(q.shape[0],0)<q.shape[1]*.27))
a=load('tpbank');n=np.arange(a.shape[1])[None,:]<a.shape[1]*.245;a[int(a.shape[0]*.64):]=0;both('tpbank',['word'],a,white(a,lambda q:n.repeat(q.shape[0],0)))
a=load('msb');h,w=a.shape[:2];a[int(h*.72):,int(w*.42):,3]=0;both('msb',['full'],a);both('msb',['mark'],crop(a[:,:int(w*.42)]))
a=load('baoviet',(0,0,1,.74));w=a.shape[1];m=a[:,int(w*.74):];both('baoviet',['word'],a,white(a,lambda q:np.arange(w)[None,:].repeat(q.shape[0],0)>w*.74));both('baoviet',['mark'],m,m)
a=load('canifa');b=a[int(a.shape[0]*.22):int(a.shape[0]*.78),int(a.shape[1]*.1):int(a.shape[1]*.9)].copy();b[...,3]=1-b[...,3];both('canifa',['word'],tint(b,(.89,.14,.1)),tint(b,(1,1,1)))
a=load('pnj');w=a.shape[1];x=blank(a,1,.35,.5);m,t=crop(a[:,:x]),crop(a[:,x:]);dark=white(a,lambda q:np.arange(w)[None,:].repeat(q.shape[0],0)<x)
both('pnj',['full'],a,dark);m,t=fit(m,150),fit(t,100);both('pnj',['stack'],over(m,t,18),over(m,white(t),18))
a=load('cellphones');both('cellphones',['full'],tint(a,(.84,0,.13)),a)
a=load('dienthoaivui');a[...,3]*=np.clip((a[...,1]-.35)/.55,0,1)      # without its red halo
both('dienthoaivui',['word'],tint(a,(.84,.1,.17)),tint(a,(1,1,1)))
a=load('katinat');both('katinat',['word'],a,a)
a=crop(load('doji',(.08,.18,.58,.68),'white'));x=blank(a,1,.2,.45);m,t=fit(a[:,:x],200),a[:,x:]      # on red the emblem is the white line round and between its petals
al=np.pad(m[...,3],8);wide=np.asarray(Image.fromarray((al*255).astype('uint8')).filter(ImageFilter.MaxFilter(13)).filter(ImageFilter.GaussianBlur(1)))/255.;line=np.dstack([np.ones(al.shape+(3,)),np.clip(wide-al,0,1)])
t=crop(t);both('doji',['mark'],m,line);both('doji',['full'],beside(m,fit(t,170),40),beside(line,fit(white(t),170),40))
# From logo/tai-moi. Company sites: cholon, eximbank, hasaki, ankhang, milano, thtrue, vuanem, vna, saigontourist; Wikimedia Commons: mb, oceanbank, saigonbank, guardian. An .svg there has a .png of 1024 px beside it (resvg).
left=lambda a,k:np.arange(a.shape[1])[None,:].repeat(a.shape[0],0)<a.shape[1]*k
top=lambda a,k:np.arange(a.shape[0])[:,None].repeat(a.shape[1],1)<a.shape[0]*k
part=lambda a,m:crop(np.dstack([a[...,:3],a[...,3]*m]))
a=load('cholon_new');both('cholon',['full'],a,a);b=a[4:-4,8:-22].copy();al=np.clip((1-b[...,0])/.8,0,1)*b[...,3];b[...,3]=al;both('cholon',['word'],tint(b,(.05,.33,.62)))
a=load('eximbank');both('eximbank',['full'],a);both('eximbank',['word'],part(a,left(a,.83)))
a=load('oceanbank');both('oceanbank',['stack'],over(fit(part(a,left(a,.23)),64),part(a,~left(a,.23)),10));a=np.dstack([a[...,:3],a[...,3]*(left(a,.23)|top(a,.735))]);both('oceanbank',['full'],a)
a=load('saigonbank_wm');both('saigonbank',['full'],a)
a=load('saigontourist_net');save('saigontourist-full-c',a[:int(a.shape[0]*.69)])
a=load('mb');both('mbbank',['full'],a,white(a,lambda q:left(q,.44)))
a=load('guardian');al=np.clip((a[...,2]-.2)/.7,0,1);g=np.dstack([np.ones(a.shape[:2]+(3,)),al]);both('guardian',['word'],tint(g,(.96,.51,.13)),g)
a=load('ankhang_thuong');both('ankhang',['full'],a)
save('milano-word-c',load('milano'));save('milano-word-w',load('milano_w'))
a=load('thtrue1');both('thtrue',['word'],a,white(a,lambda q:(q[...,0]>q[...,2]+.05)&left(q,.33)&~left(q,.2)))
a=load('vuanem');save('vuanem-full-c',a);save('vuanem-full-w',load('vuanem_w'))
a=load('vna');gold=sat(a)>.25;l,t,s=part(a,gold),part(a,~gold&left(a,.86)&~top(a,.5)),part(a,~gold&~left(a,.86)&~top(a,.5));both('vna',['stack'],np.where((gold[...,None]),a,tint(a,(.09,.38,.5)))*np.dstack([np.ones(a.shape[:2]+(3,)),left(a,.86)|top(a,.5)]),a*np.dstack([np.ones(a.shape[:2]+(3,)),left(a,.86)|top(a,.5)]))
l,s=fit(l,150),fit(s,140);h=lambda c,k:beside(beside(l,tint(t,c),26),tint(s,k),30);both('vna',['full'],h((.09,.38,.5),(.13,.2,.45)),h((1,1,1),(1,1,1)))
def sharp(a,k):q=fit(a,a.shape[0]*k);return np.dstack([q[...,:3],np.clip((q[...,3]-.5)*k*.6+.5,0,1)])      # enlarged small letters without the blur
a=load('hasaki_icon');h=a.shape[0];yy,xx=np.mgrid[0:h,0:h];e=crop(tint(np.dstack([a[...,:3],np.clip((a[...,0]-.35)/.55,0,1)*(np.hypot(xx-h/2,yy-h/2)<h*.46)]),(1,1,1)));t=crop(sharp(load('hasaki_clinic')[32:46],8))      # gold on the black fronts of the shops, green on a light board
for tone,c in(('c',(.18,.44,.32)),('w',(.88,.72,.38))):save('hasaki-word-'+tone,tint(t,c));save('hasaki-full-'+tone,tint(beside(fit(e,190),t,90),c));save('hasaki-stack-'+tone,tint(over(fit(e,250),t,50),c))
print(len(os.listdir(O)),'files',sum(os.path.getsize(O+f) for f in os.listdir(O))//1024,'KB')
