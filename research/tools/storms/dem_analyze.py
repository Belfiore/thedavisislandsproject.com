
import numpy as np, json, csv, os, zlib, struct
os.chdir('/workspace/davis-islands/work/storms')
from pyproj import Transformer
ft=np.load('dem2m_ft_navd88.npy'); thr=np.load('flood_threshold_2m_ft.npy'); meta=json.load(open('dem2m_meta.json'))
x0,y1,res=meta['x0'],meta['y1'],meta['res']; H,W=ft.shape
t=Transformer.from_crs(4326,26917,always_xy=True); ti=Transformer.from_crs(26917,4326,always_xy=True)
def pip_mask(rings):
    # rings in lon/lat -> utm, returns cell indices inside outer ring minus holes
    R=[np.array([t.transform(x,y) for x,y in ring]) for ring in rings]
    xs=np.concatenate([r[:,0] for r in R]); ys=np.concatenate([r[:,1] for r in R])
    c0=max(int((xs.min()-x0)/res),0); c1=min(int((xs.max()-x0)/res)+1,W)
    r0=max(int((y1-ys.max())/res),0); r1=min(int((y1-ys.min())/res)+1,H)
    if c1<=c0 or r1<=r0: return None
    cx=x0+(np.arange(c0,c1)+0.5)*res; cy=y1-(np.arange(r0,r1)+0.5)*res
    X,Y=np.meshgrid(cx,cy); inside=np.zeros(X.shape,bool)
    for r in R:
        xa,ya=r[:,0],r[:,1]; xb,yb=np.roll(xa,-1),np.roll(ya,-1)
        for i in range(len(xa)):
            cond=((ya[i]>Y)!=(yb[i]>Y)) & (X < (xb[i]-xa[i])*(Y-ya[i])/((yb[i]-ya[i]) or 1e-12)+xa[i])
            inside^=cond
    return (r0,r1,c0,c1,inside)
raw=json.load(open('/workspace/davis-islands/work/batch3/parcels_raw.json')); feats=raw if isinstance(raw,list) else raw['features']
base={r['folio']:r for r in csv.DictReader(open('/workspace/davis-islands/repo-storms/research/datasets/parcels/hcpa-parcels-davis-islands-2026-12-15.csv'))}
WLS=[('oldporttampa_peak',7.618),('eastbay_peak',8.054)]
out=[]
for f in feats:
    a=f['attributes']
    if a['FOLIO'] not in base: continue
    b=base[a['FOLIO']]
    m=pip_mask(f['geometry']['rings'])
    lon,lat=float(b['centroid_lon']),float(b['centroid_lat']); ux,uy=t.transform(lon,lat)
    cc=int((ux-x0)/res); rr=int((y1-uy)/res)
    gc=float(ft[rr,cc]); tc=float(thr[rr,cc])
    row=dict(folio=a['FOLIO'],dor_code=b['dor_code'],centroid_lon=lon,centroid_lat=lat,ground_ft_navd88_centroid=round(gc,2))
    if m:
        r0,r1,c0,c1,ins=m; g=ft[r0:r1,c0:c1][ins]; th=thr[r0:r1,c0:c1][ins]
        if g.size:
            row.update(ground_ft_min=round(float(np.nanmin(g)),2),ground_ft_median=round(float(np.nanmedian(g)),2),ground_ft_max=round(float(np.nanmax(g)),2),cells=int(g.size))
            for nm,wl in WLS:
                fl=(th<=wl)
                row[f'flooded_share_{nm}']=round(float(fl.mean()),3)
                row[f'depth_ft_centroid_{nm}']=round(wl-gc,2) if tc<=wl else 0.0
                row[f'depth_ft_median_ground_{nm}']=round(max(wl-float(np.nanmedian(g)),0),2) if fl.mean()>0 else 0.0
    out.append(row)
keys=sorted(set(k for r in out for k in r), key=lambda k:['folio','dor_code','centroid_lon','centroid_lat'].index(k) if k in ['folio','dor_code','centroid_lon','centroid_lat'] else 10)
with open('parcel_flood_estimates.csv','w',newline='') as fh:
    w=csv.DictWriter(fh,fieldnames=keys); w.writeheader(); [w.writerow(r) for r in out]
import statistics
gm=[r['ground_ft_median'] for r in out if 'ground_ft_median' in r]
print('parcels',len(out),'ground median ft quartiles',np.percentile(gm,[5,25,50,75,95]).round(2))
for nm,wl in WLS:
    d=[r[f'depth_ft_centroid_{nm}'] for r in out if f'depth_ft_centroid_{nm}' in r]
    fl=[x for x in d if x>0]
    print(nm,wl,'parcels with centroid flooded',len(fl),'of',len(d),'depth quartiles',np.percentile(fl,[10,25,50,75,90]).round(2) if fl else None, 'max',max(fl) if fl else None)
    print('  parcels any part flooded', sum(1 for r in out if r.get(f'flooded_share_{nm}',0)>0))
# area stats within tract 54.01 land
tr=json.load(open('tiger_tigerWMS_Census2020_6.json'))
rings=[f for f in tr['features'] if f['attributes']['GEOID']=='12057005401'][0]['geometry']['rings']
r0,r1,c0,c1,ins=pip_mask(rings)
g=ft[r0:r1,c0:c1]; th=thr[r0:r1,c0:c1]
land=ins & (g>=1.0)
stats={'land_cells_2m':int(land.sum()),'land_area_acres':round(float(land.sum()*4/4046.86),1)}
for wl in [3,4,5,6,7,7.618,8.054,9,10]:
    fl=land & (th<=wl); flu=land & (g<=wl)
    stats[f'wl_{wl}']={'connected_flooded_acres':round(float(fl.sum()*4/4046.86),1),'share':round(float(fl.sum()/land.sum()),3),'unconnected_below_wl_acres':round(float(flu.sum()*4/4046.86),1)}
    dd=(wl-g)[fl]
    if dd.size: stats[f'wl_{wl}'].update(depth_ft_p25=round(float(np.percentile(dd,25)),2),depth_ft_median=round(float(np.median(dd)),2),depth_ft_p75=round(float(np.percentile(dd,75)),2),depth_ft_max=round(float(dd.max()),2))
stats['land_ground_ft_percentiles_5_25_50_75_95']=[round(float(v),2) for v in np.percentile(g[land],[5,25,50,75,95])]
json.dump(stats,open('flood_area_stats.json','w'),indent=1); print(json.dumps(stats)[:2500])
# threshold PNG at 4 m (min threshold of 2x2 block)
h4,w4=H//2,W//2
t4=thr[:h4*2,:w4*2].reshape(h4,2,w4,2).min(axis=(1,3))
v=np.where(np.isfinite(t4),np.clip(np.round(t4*10),0,254),255).astype('uint8')
v[t4<1.0]=0  # water/bay
def png(fn,arr):
    h,w=arr.shape; raw=b''.join(b'\x00'+arr[i].tobytes() for i in range(h))
    def chunk(tp,data): c=struct.pack('>I',len(data))+tp+data; return c+struct.pack('>I',zlib.crc32(tp+data)&0xffffffff)
    open(fn,'wb').write(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,0,0,0,0))+chunk(b'IDAT',zlib.compress(raw,9))+chunk(b'IEND',b''))
png('flood_threshold_4m.png',v)
corners={k:ti.transform(*xy) for k,xy in dict(nw=(x0,y1),ne=(x0+w4*4,y1),sw=(x0,y1-h4*4),se=(x0+w4*4,y1-h4*4)).items()}
json.dump(dict(crs='EPSG:26917',pixel_size_m=4.0,width=int(w4),height=int(h4),upper_left_x=x0,upper_left_y=y1,corners_lonlat=corners,encoding='uint8 value = flood threshold in tenths of a foot NAVD88 (value/10 = lowest bay water level, ft NAVD88, at which the cell is reached by surface water from the bay; 0 = open water or below 1 ft; 255 = no data). Threshold is the minimum over 2x2 block of 2 m cells.'),open('flood_threshold_4m.json','w'),indent=1)
# worldfile
open('flood_threshold_4m.pgw','w').write(f'4.0\n0.0\n0.0\n-4.0\n{x0+2.0}\n{y1-2.0}\n')
print('png bytes',os.path.getsize('flood_threshold_4m.png'))
