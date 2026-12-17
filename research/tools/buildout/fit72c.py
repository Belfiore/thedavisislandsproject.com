import json,numpy as np
ids=json.load(open('s72_all.json')); raw=json.load(open('labels72_raw.json'))
lab=json.load(open('labels72b.json'))
for y,s in []:
    lab[y]={fo:c for fo,c in zip(ids,s)}
json.dump(lab,open('labels72.json','w'))
fe=json.load(open('feats.json'))
def X_of(v):
    v=np.array(v,float); return np.array([v[1],v[2],v[3],v[4],np.log1p(v[5]),v[6],v[7],v[8],np.log1p(v[10]),v[11],v[12],np.log1p(v[5])/np.log1p(v[9]),np.log1p(v[10])/np.log1p(v[9])])
def fit(X,y,l2=1.0,it=3000):
    w=np.zeros(X.shape[1]); b=0.0
    for _ in range(it):
        p=1/(1+np.exp(-(X@w+b))); g=X.T@(p-y)/len(y)+l2*w/len(y); w-=0.5*g; b-=0.5*(p-y).mean()
    return w,b
models=json.load(open('models.json'))
for y in ['1976','1984','1995']:
    items=[(fo,c) for fo,c in lab[y].items() if c in 'BV' and fo in fe[y]]
    X=np.array([X_of(fe[y][fo]) for fo,_ in items]); t=np.array([1.0 if c=='B' else 0.0 for _,c in items])
    allX=np.array([X_of(v) for v in fe[y].values()]); mu=allX.mean(0); sd=allX.std(0)+1e-9
    Xs=(X-mu)/sd; pl=[]
    for i in range(len(t)):
        m=np.ones(len(t),bool); m[i]=False; w,b=fit(Xs[m],t[m]); pl.append(1/(1+np.exp(-(Xs[i]@w+b))))
    pl=np.array(pl); acc=((pl>0.5)==(t==1)).mean()
    conf=(pl>=0.75)|(pl<=0.25); accc=((pl[conf]>0.5)==(t[conf]==1)).mean() if conf.any() else float('nan')
    w,b=fit(Xs,t)
    models[y]={'w':w.tolist(),'b':b,'mu':mu.tolist(),'sd':sd.tolist(),'n':len(t),'nB':int(t.sum()),'loo_acc':float(acc),'loo_acc_confident':float(accc),'confident_share':float(conf.mean())}
    print(y,'n',len(t),'B',int(t.sum()),'LOO acc %.3f confident-share %.2f acc-confident %.3f'%(acc,conf.mean(),accc),'U',sum(1 for c in lab[y].values() if c=='U'))
json.dump(models,open('models72.json','w'))
