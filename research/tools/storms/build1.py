
import json, csv, os, re, math, datetime, collections, shutil, hashlib
WK='/workspace/davis-islands/work/storms'; R='/workspace/davis-islands/repo-storms/research'; D=R+'/datasets/storms'
for sub in ['','/gauges','/tracks','/outages','/flood-model','/demolitions','/nfip']: os.makedirs(D+sub,exist_ok=True)
UTC=datetime.timezone.utc
def edt(tstr):  # 'YYYY-MM-DD HH:MM' UTC -> local (America/New_York); all 2024 storm dates are EDT (UTC-4)
    d=datetime.datetime.strptime(tstr,'%Y-%m-%d %H:%M').replace(tzinfo=UTC)
    off=-4 if (d.month>3 and d.month<11) or (d.month==11 and d.day<3) else -5
    return (d+datetime.timedelta(hours=off)).strftime('%Y-%m-%dT%H:%M')+('-04:00' if off==-4 else '-05:00')
# ---------- stations ----------
ST={'8726674':'East Bay','8726607':'Old Port Tampa','8726520':'St. Petersburg','8726384':'Port Manatee','8726724':'Clearwater Beach','8726667':'McKay Bay Entrance'}
meta={'8726674':(27.9231,-82.4214,'2019-09-09',''),'8726607':(27.8578,-82.5528,'1991-07-17',''),'8726520':(27.7606,-82.6269,'1947 (record start per NHC)',''),'8726384':(27.6387,-82.5621,'',''),'8726724':(27.9783,-82.8317,'',''),'8726667':(27.9133,-82.425,'1976-03-24','2020-05-20')}
with open(D+'/gauges/stations.csv','w',newline='') as fh:
    w=csv.writer(fh); w.writerow(['station_id','name','lat','lon','established','removed','mhhw_minus_navd88_ft','datum_epoch','distance_to_davis_islands_center_km','notes'])
    for s,n in ST.items():
        d=json.load(open(f'{WK}/datums_{s}.json')); dd={x['name']:x['value'] for x in (d.get('datums') or [])}
        off=round(dd['MHHW']-dd['NAVD88'],2) if 'MHHW' in dd and 'NAVD88' in dd else ''
        la,lo,est,rem=meta[s]
        km=round(math.hypot((la-27.915)*111.0,(lo+82.455)*111.0*math.cos(math.radians(27.915))),1)
        note={'8726674':'Closest operating NOAA tide gauge to Davis Islands in 2024 (Hillsborough Bay side).','8726667':'Removed 2020-05-20; no 2022-2024 data. The assignment brief listed 8726607 as McKay Bay and 8726667 as Old Port Tampa; CO-OPS metadata shows the reverse.','8726607':'Old Port Tampa (western Hillsborough Bay / Old Tampa Bay side).'}.get(s,'')
        w.writerow([s,n,la,lo,est,rem,off,d.get('epoch',''),km,note])
# ---------- hourly series + peaks ----------
rows=[]; peaks=[]
for storm,(a,z) in {'helene':('2024-09-25','2024-09-29'),'milton':('2024-10-08','2024-10-12'),'debby':('2024-08-03','2024-08-07'),'idalia':('2023-08-29','2023-09-01'),'ian':('2022-09-27','2022-10-01')}.items():
    for s in ['8726674','8726607','8726520','8726384','8726724']:
        try:
            om=json.load(open(f'{WK}/{storm}_{s}_MHHW_water_level.json'))['data']; on=json.load(open(f'{WK}/{storm}_{s}_NAVD_water_level.json'))['data']
            pm=json.load(open(f'{WK}/{storm}_{s}_MHHW_predictions.json'))['predictions']
        except Exception: continue
        nv={x['t']:x['v'] for x in on}; pv={x['t']:float(x['v']) for x in pm}
        ser=[(x['t'],float(x['v']),float(nv[x['t']]) if nv.get(x['t']) not in (None,'') else None,pv.get(x['t']),x.get('q')) for x in om if x['v']!='']
        if storm in ('helene','milton'):
            for t,vm,vn,p,q in ser:
                if t.endswith(':00'):
                    rows.append([storm,s,ST[s],t.replace(' ','T')+'Z',edt(t),vm,vn,p,round(vm-p,3) if p is not None else '',q])
        mx=max(ser,key=lambda r:r[1]); mn=min(ser,key=lambda r:r[1])
        res=[(t,vm-p) for t,vm,vn,p,q in ser if p is not None]
        rx=max(res,key=lambda r:r[1]); rn=min(res,key=lambda r:r[1])
        peaks.append([storm,s,ST[s],mx[1],mx[2],mx[0].replace(' ','T')+'Z',edt(mx[0]),mn[1],mn[2],mn[0].replace(' ','T')+'Z',edt(mn[0]),round(rx[1],2),rx[0].replace(' ','T')+'Z',round(rn[1],2),rn[0].replace(' ','T')+'Z',ser[0][4],'6-minute verified water level minus NOAA tide prediction (MHHW), computed by this project'])
with open(D+'/gauges/water-levels-2024-helene-milton-hourly.csv','w',newline='') as fh:
    w=csv.writer(fh); w.writerow(['storm','station_id','station_name','time_utc','time_local','water_level_ft_mhhw','water_level_ft_navd88','predicted_tide_ft_mhhw','residual_surge_ft','quality_flag']); w.writerows(rows)
with open(D+'/gauges/storm-peaks.csv','w',newline='') as fh:
    w=csv.writer(fh); w.writerow(['storm','station_id','station_name','max_ft_mhhw','max_ft_navd88','max_time_utc','max_time_local','min_ft_mhhw','min_ft_navd88','min_time_utc','min_time_local','max_residual_ft','max_residual_time_utc','min_residual_ft','min_residual_time_utc','quality_flag','residual_method']); w.writerows(peaks)
print('hourly rows',len(rows),'peaks',len(peaks))
# monthly extremes
mm=json.load(open(f'{WK}/monthly_means.json'))
with open(D+'/gauges/monthly-extremes-tampa-bay.csv','w',newline='') as fh:
    w=csv.writer(fh); w.writerow(['station_id','station_name','year','month','highest_ft_mhhw','lowest_ft_mhhw','inferred_flag'])
    for s,rs in mm.items():
        for r in rs: w.writerow([s,ST[s],r['year'],r['month'],r.get('highest',''),r.get('lowest',''),r.get('inferred','')])
# East Bay helene threshold timing (6-min)
om=json.load(open(f'{WK}/helene_8726674_NAVD_water_level.json'))['data']
ser=[(x['t'],float(x['v'])) for x in om if x['v']!='']
timing={}
for thr in [5.54-1.98+0.0, 6.15, 7.0]:
    above=[t for t,v in ser if v>=thr]
    if above: timing[str(thr)]=(above[0],above[-1],len(above)*6/60)
print('timing',timing)
json.dump(timing,open(WK+'/eastbay_timing.json','w'))
