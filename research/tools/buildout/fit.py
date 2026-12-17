import json,numpy as np
L=json.load(open('labels_raw.json')); fe=json.load(open('feats.json'))
names={'val_a':json.load(open('val_a.json')),'val_b':json.load(open('val_b.json')),'val_c':json.load(open('val_c.json')),'t38':json.load(open('t38.json')),'t57':json.load(open('t57.json')),'t82':json.load(open('t82.json')),'t38b':json.load(open('t38b.json')),'chk57':json.load(open('chk57.json')),'mm1938':json.load(open('mm1938.json')),'mm1957':json.load(open('mm1957.json')),'v65a':json.load(open('v65a.json')),'v65b':json.load(open('v65b.json'))}
lab={}
for sh,d in L.items():
    for y,s in d.items():
        for fo,c in zip(names[sh],s): lab.setdefault(y,{})[fo]=c
json.dump(lab,open('labels.json','w'))
def X_of(v):
    v=np.array(v,float); return np.array([v[1],v[2],v[3],v[4],np.log1p(v[5]),v[6],v[7],v[8],np.log1p(v[10]),v[11],v[12],np.log1p(v[5])/np.log1p(v[9]),np.log1p(v[10])/np.log1p(v[9])])
def fit(X,y,l2=1.0,it=3000):
    w=np.zeros(X.shape[1]); b=0.0
    for _ in range(it):
        p=1/(1+np.exp(-(X@w+b))); g=X.T@(p-y)/len(y)+l2*w/len(y); w-=0.5*g; b-=0.5*(p-y).mean()
    return w,b
models={}
for y in ['1938','1957','1965','1982']:
    items=[(fo,c) for fo,c in lab[y].items() if c in 'BV' and fo in fe[y]]
    X=np.array([X_of(fe[y][fo]) for fo,_ in items]); t=np.array([1.0 if c=='B' else 0.0 for _,c in items])
    allX=np.array([X_of(v) for v in fe[y].values()]); mu=allX.mean(0); sd=allX.std(0)+1e-9
    Xs=(X-mu)/sd
    # LOO
    pl=[]
    for i in range(len(t)):
        m=np.ones(len(t),bool); m[i]=False; w,b=fit(Xs[m],t[m]); pl.append(1/(1+np.exp(-(Xs[i]@w+b))))
    pl=np.array(pl)
    acc=((pl>0.5)==(t==1)).mean()
    conf=(pl>0.75)|(pl<0.25); acc_conf=((pl[conf]>0.5)==(t[conf]==1)).mean() if conf.any() else float('nan')
    w,b=fit(Xs,t)
    models[y]={'w':w.tolist(),'b':b,'mu':mu.tolist(),'sd':sd.tolist(),'n':len(t),'nB':int(t.sum()),'loo_acc':float(acc),'loo_acc_confident':float(acc_conf),'confident_share':float(conf.mean())}
    print(y,'n',len(t),'B',int(t.sum()),'LOO acc %.2f  confident-share %.2f acc-confident %.2f'%(acc,conf.mean(),acc_conf), 'U labels',sum(1 for c in lab[y].values() if c=='U'))
json.dump(models,open('models.json','w'))
