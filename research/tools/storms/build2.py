
import json, csv, os, re, math, datetime, collections, shutil
WK='/workspace/davis-islands/work/storms'; R='/workspace/davis-islands/repo-storms/research'; D=R+'/datasets/storms'
lat0,lon0=27.915,-82.455
def dist(a,b,c,d):
    Rr=3440.065; p1,p2=math.radians(a),math.radians(c); dl=math.radians(d-b); dp=p2-p1
    h=math.sin(dp/2)**2+math.cos(p1)*math.cos(p2)*math.sin(dl/2)**2
    return 2*Rr*math.asin(math.sqrt(h))
H={s['id']:s for s in json.load(open(WK+'/hurdat2_parsed.json'))}
hermine=[k for k,s in H.items() if s['name']=='HERMINE' and k.endswith('2016')]; jos=[k for k,s in H.items() if s['name']=='JOSEPHINE' and k.endswith('1996')]
print(hermine,jos)
IDS=['AL061921','AL071926','AL041928','AL031935','AL061946','AL051950','AL051960','AL141968','AL021982','AL051985','AL101996','AL032004','AL062004','AL112004']+hermine+['AL112017','AL292020','AL092022','AL102023','AL042024','AL092024','AL142024']
pts=[]; feats=[]; closest={}
for sid in IDS:
    s=H[sid]; P=s['pts']
    def ts(p): return datetime.datetime.strptime(p['date']+p['time'],'%Y%m%d%H%M')
    best=None
    for i in range(len(P)-1):
        a,b=P[i],P[i+1]; ta,tb=ts(a),ts(b); n=max(int((tb-ta).total_seconds()/900),1)
        for k in range(n+1):
            f=k/n; la=a['lat']+(b['lat']-a['lat'])*f; lo=a['lon']+(b['lon']-a['lon'])*f; d=dist(lat0,lon0,la,lo)
            if best is None or d<best[0]: best=(d,ta+(tb-ta)*f,a['wind']+(b['wind']-a['wind'])*f,la,lo)
    closest[sid]=dict(nm=round(best[0]),mi=round(best[0]*1.15078),utc=best[1].strftime('%Y-%m-%dT%H:%MZ'),wind_kt=round(best[2]),lat=round(best[3],2),lon=round(best[4],2),side='west' if best[4]<lon0 else 'east',name=s['name'])
    keep=[p for p in P if dist(lat0,lon0,p['lat'],p['lon'])<=300] if sid not in ('AL092024','AL142024') else P
    for p in keep:
        pts.append([sid,s['name'],ts(p).strftime('%Y-%m-%dT%H:%MZ'),p['rec'],p['status'],p['lat'],p['lon'],p['wind'],p['pres'] if p['pres']>0 else '',round(dist(lat0,lon0,p['lat'],p['lon'])),*[x if x!='-999' else '' for x in p['r34']],*[x if x!='-999' else '' for x in p['r50']],*[x if x!='-999' else '' for x in p['r64']],p['rmw'] if p['rmw'] not in ('-999','') else ''])
    feats.append({'type':'Feature','id':sid,'properties':{'hurdat_id':sid,'name':s['name'],'points':len(P),'closest_approach_nm':closest[sid]['nm'],'closest_approach_utc':closest[sid]['utc'],'source_ref':'src-1206','note':'Full best track; points are 6-hourly plus special records. Closest approach interpolated at 15-minute steps.'},'geometry':{'type':'LineString','coordinates':[[p['lon'],p['lat']] for p in P]}})
with open(D+'/tracks/hurdat2-track-points.csv','w',newline='') as fh:
    w=csv.writer(fh); w.writerow(['hurdat_id','name','time_utc','record','status','lat','lon','max_wind_kt','min_pressure_mb','distance_to_davis_islands_nm','r34_ne_nm','r34_se_nm','r34_sw_nm','r34_nw_nm','r50_ne_nm','r50_se_nm','r50_sw_nm','r50_nw_nm','r64_ne_nm','r64_se_nm','r64_sw_nm','r64_nw_nm','rmw_nm']); w.writerows(pts)
json.dump({'type':'FeatureCollection','name':'storm-tracks-hurdat2','features':feats},open(D+'/tracks/storm-tracks.geojson','w'))
json.dump(closest,open(WK+'/closest.json','w'),indent=1)
print('track pts',len(pts))
# outages
o=json.load(open(WK+'/psc_teco_hillsborough.json'))
with open(D+'/outages/teco-hillsborough-psc-2024.csv','w',newline='') as fh:
    w=csv.writer(fh); w.writerow(['storm','report_time_local','utility','county','accounts','accounts_out','pct_out','source_file','note'])
    for r in o:
        note=''
        if r['storm']=='helene' and r['accounts_out']==0: note='Zero after 7,623 repeated for five reports; may be end of reporting rather than full restoration (cfl-1205).'
        if r['storm']=='milton' and r['accounts_out']==0: note='Last report in series.'
        w.writerow([r['storm'],r['report_time_local']+'-04:00','Tampa Electric','Hillsborough',r['accounts'],r['accounts_out'],r['pct_out'],r['source_file'],note])
# flood model files
for a,b in [('parcel_flood_estimates.csv','parcel-flood-estimates-helene.csv'),('flood_threshold_4m.png','flood-threshold-4m.png'),('flood_threshold_4m.json','flood-threshold-4m.json'),('flood_threshold_4m.pgw','flood-threshold-4m.pgw'),('flood_area_stats.json','flood-area-stats.json')]:
    shutil.copy(WK+'/'+a, D+'/flood-model/'+b)
# NFIP aggregates
rows=json.load(open(WK+'/nfip_claims_33606_2017on.json'))
BG=['12057005401'+str(i) for i in range(1,7)]
agg=collections.defaultdict(lambda:collections.Counter())
for r in rows:
    ev=r.get('floodEvent') or ('unnamed '+(r.get('dateOfLoss') or '')[:7])
    geo=r.get('censusGeoid') or ''
    area='davis_islands_tract_5401' if geo in BG else 'zip_33606_other'
    for key in [(ev,area,geo if area.startswith('davis') else 'all'),(ev,area,'ALL')]:
        c=agg[key]; c['claims']+=1
        tot=(r.get('amountPaidOnBuildingClaim') or 0)+(r.get('amountPaidOnContentsClaim') or 0)+(r.get('amountPaidOnIncreasedCostOfComplianceClaim') or 0)
        c['claims_with_payment']+= 1 if tot>0 else 0
        for k in ['amountPaidOnBuildingClaim','amountPaidOnContentsClaim','amountPaidOnIncreasedCostOfComplianceClaim','buildingDamageAmount','contentsDamageAmount']: c[k]+=r.get(k) or 0
with open(D+'/nfip/nfip-claims-by-event.csv','w',newline='') as fh:
    w=csv.writer(fh); w.writerow(['flood_event','area','census_block_group','claims','claims_with_payment','paid_building_usd','paid_contents_usd','paid_icc_usd','paid_total_usd','assessed_building_damage_usd','assessed_contents_damage_usd'])
    for (ev,area,geo),c in sorted(agg.items(), key=lambda t:(-t[1]['claims'] if t[0][2]=='ALL' else 0, t[0])):
        if geo=='all': continue
        tot=c['amountPaidOnBuildingClaim']+c['amountPaidOnContentsClaim']+c['amountPaidOnIncreasedCostOfComplianceClaim']
        w.writerow([ev,area,geo,c['claims'],c['claims_with_payment'],round(c['amountPaidOnBuildingClaim']),round(c['amountPaidOnContentsClaim']),round(c['amountPaidOnIncreasedCostOfComplianceClaim']),round(tot),round(c['buildingDamageAmount']),round(c['contentsDamageAmount'])])
pol=json.load(open(WK+'/nfip_policies_di_2024-09-26.json'))
pc=collections.Counter(); 
for p in pol: pc[(p['censusGeoid'],p.get('occupancyType'))]+=p.get('policyCount') or 1
with open(D+'/nfip/nfip-policies-in-force-2024-09-26.csv','w',newline='') as fh:
    w=csv.writer(fh); w.writerow(['census_block_group','occupancy_type_code','policies'])
    for (g,oc),n in sorted(pc.items()): w.writerow([g,oc,n])
base=list(csv.DictReader(open(R+'/datasets/parcels/hcpa-parcels-davis-islands-2026-12-15.csv')))
sfr=sum(1 for b in base if b['dor_code'] in ('0100','0106'))
occ11=sum(n for (g,oc),n in pc.items() if oc==11)
print('sfr parcels',sfr,'occ11 policies',occ11, 'ratio',round(occ11/sfr,3), 'policy records',len(pol),'policies',sum(pc.values()))
json.dump(dict(sfr=sfr,occ11=occ11),open(WK+'/sfr_policy.json','w'))
