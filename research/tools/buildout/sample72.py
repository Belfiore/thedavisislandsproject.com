import json,numpy as np,random,subprocess
fe=json.load(open('feats.json')); M=json.load(open('models.json'))
def X_of(v):
    v=np.array(v,float); return np.array([v[1],v[2],v[3],v[4],np.log1p(v[5]),v[6],v[7],v[8],np.log1p(v[10]),v[11],v[12],np.log1p(v[5])/np.log1p(v[9]),np.log1p(v[10])/np.log1p(v[9])])
rows={r['folio']:r for r in json.load(open('buildout_rows.json'))}
pre={}
for y in ['1976','1984','1995']:
    ids=list(fe[y]); X=np.array([X_of(fe[y][f]) for f in ids]); mu=X.mean(0); sd=X.std(0)+1e-9; Xs=(X-mu)/sd
    sc=np.zeros(len(ids))
    for m in ['1965','1982']:
        w=np.array(M[m]['w']); b=M[m]['b']; sc+=1/(1+np.exp(-(Xs@w+b)))
    pre[y]=dict(zip(ids,(sc/2).tolist()))
elig=[f for f in fe['1976'] if 1<=rows[f]['area_m2']<=3000]
random.seed(7203); rnd=random.sample(elig,40)
avg={f:np.mean([pre[y][f] for y in pre]) for f in elig}
low=[f for f in sorted(elig,key=lambda f:avg[f]) if f not in rnd][:40]
for y in pre:
    s=np.array(list(pre[y].values())); print(y,'pre>=.75',(s>=.75).sum(),'<=.25',(s<=.25).sum())
print('low avg range',round(avg[low[0]],3),round(avg[low[-1]],3))
json.dump(pre,open('pre72.json','w'))
for nm,ids in [('r72a',rnd),('t72a',low)]:
    json.dump(ids,open(nm+'.json','w'))
    for k in range(2):
        json.dump(ids[k*20:(k+1)*20],open('%s_%d.json'%(nm,k+1),'w'))
        subprocess.run(['python3','chips2.py','%s_%d.json'%(nm,k+1),'1976,1984,1995','%s_%d.jpg'%(nm,k+1),'2'],check=True)
