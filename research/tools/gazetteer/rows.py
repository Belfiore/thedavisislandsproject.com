# Gazetteer rows, batch 100xx. Each row is a dict; see build_gazetteer.py.
CATS = ['Parks and green space','Sports and recreation','Water: basins, marinas, ramps, channels, beaches','Hotels and lodging','Clubs and gathering places','Schools','Churches','Civic and health','Aviation','Businesses (Village and elsewhere)','Lost places']
R = []
def row(cat, name, rid, refs, status, years, address, c, desc, claims, sources, alts=None, new=False, kind='place', notes=None, lost_note=None):
    R.append(dict(category=cat, name=name, record_id=rid, record_refs=refs, status=status, years=years, address=address, coord=c,
                  description=desc, claim_ids=claims, source_ids=sources, alternate_names=alts or [], new_in_batch_100xx=new, kind=kind, notes=notes, lost_note=lost_note))
Y = lambda label, s=None, e=None, p='unknown': {'label': label, 'start': s, 'end': e, 'precision': p}

# ---- Parks and green space
row('Parks and green space','Marjorie Park','plc-0008',['plc-0008','lm-9512'],'present',Y('1924-present','1924'),'Columbia Drive, Davis Islands','lm:lm-9512',
    'Marjorie Park, announced in September 1924 and deeded to the city in December 1924, is the island\'s main waterfront park along the yacht basin.',[],['src-10049'],kind='park')
row('Parks and green space','Davis Islands Park (Davis Islands Playground)','plc-9511',['plc-9511','lm-9518'],'present',Y('City park; opening date not yet found'),'155 Columbia Drive','lm:lm-9518',
    'Davis Islands Park, listed by the City as Davis Islands Park, 155 Columbia Drive, holds the playground, the baseball fields and the basketball and pickleball courts.',['clm-10044'],['src-10034','src-10049'],alts=['Davis Islands Playground'],kind='park')
row('Parks and green space','Davis Islands Dog Park','plc-10007',['plc-10007','plc-9304'],'present',Y('Opening date not found'),'1002 Severn St (City listing, shared with the dog beach)','osm:way28938150',
    'The City lists the Davis Islands Dog Park & Dog Beach at 1002 Severn St, and OpenStreetMap maps the dog park as its own fenced area at the south-east end of the island.',['clm-10050'],['src-10033','src-10003'],new=True,kind='park')
row('Parks and green space','Park at Road Apex (triangular green, no verified public name)','plc-10012',['plc-10012'],'present',Y('Not known'),'106 E Davis Blvd (HCPA site address)','hcpa:1950050000',
    'The City assessor labels the triangular parcel at 106 E Davis Blvd, where East and West Davis Boulevard split, "PARK AT ROAD APEX"; no verified public name has been found.',[],['src-10001'],new=True,kind='park',notes='Other unnamed OSM leisure=common greens and medians exist; not listed individually because they have no names.')

# ---- Sports
row('Sports and recreation','Roy Jenkins Pool (Davis Islands Swimming Pool, 1929)','bld-0010',['bld-0010','lm-9513'],'present',Y('1929-present','1929'),'154 Columbia Drive','lm:lm-9513',
    'The Davis Islands swimming pool, opened in 1929 and later named Roy Jenkins Pool, is the island\'s public pool.',[],['src-10049'],kind='pool')
row('Sports and recreation','Sandra W. Freedman Tennis Complex','plc-9306',['plc-9306','lm-9514'],'present',Y('Tennis on the island from 1925; complex renamed for Sandra Freedman'),'59 Columbia Drive (OSM address)','lm:lm-9514',
    'The Sandra W. Freedman Tennis Complex on Columbia Drive is the island\'s public tennis centre, successor to the original Davis Islands tennis courts.',[],['src-10049','src-10024'],kind='tennis')
row('Sports and recreation','Davis Islands baseball fields (Bayshore Little League complex)','plc-10001',['plc-10001'],'present',Y('Opening date not found'),'181 Columbia Drive (Bayshore Little League address)','osm:way541414682',
    'Bayshore Little League plays at its Davis Islands complex overlooking Hillsborough Bay, with fields named Majors, Minors, Marina and Tee Ball & Farm, inside Davis Islands Park.',['clm-10045','clm-10046'],['src-10037','src-10003'],new=True,kind='ballfield')
row('Sports and recreation','Davis Islands basketball and pickleball courts','plc-10002',['plc-10002'],'present',Y('Pickleball lines added by May 2025'),'155 Columbia Drive','osm:way541414674',
    'The City lists 2 multi-purpose pickleball courts at Davis Islands, 155 Columbia Drive, and reported in May 2025 that a basketball court there was resurfaced for basketball and pickleball.',['clm-10047'],['src-10035','src-10036','src-10003'],new=True,kind='court')
row('Sports and recreation','Private pickleball courts and gym at 337 E Davis Blvd','biz-0074',['biz-0074','bld-0033'],'present',Y('Observed 2022-2026','2022'),'337 E Davis Blvd','bld:bld-0033',
    'The former bank building at 337 E Davis Blvd has held private pickleball courts and a gym since at least 2022.',[],[],kind='court')
row('Sports and recreation','Fast Swim Academy (swim school at Roy Jenkins Pool)','biz-10020',['biz-10020'],'present',Y('Current City tax receipt, 2026'),'154 Columbia Dr','hcpa:1950330000',
    'The City business tax receipt list shows Fast Swim Academy at 154 Columbia Dr, the address of Roy Jenkins Pool.',['clm-10061'],['src-10004'],new=True,kind='business')

# ---- Water
row('Water: basins, marinas, ramps, channels, beaches','Marjorie Park Marina (Davis Islands Yacht Basin)','plc-9301',['plc-9301','lm-9302'],'present',Y('1926-present','1926'),'97 Columbia Dr','lm:lm-9302',
    'Marjorie Park Marina, the municipal yacht basin beside Marjorie Park, has served boaters since 1926.',[],['src-10049','src-10050'],alts=['Marjorie Park Yacht Basin','Davis Islands Yacht Basin','Municipal Yacht Basin'],kind='marina')
row('Water: basins, marinas, ramps, channels, beaches','Davis Island Yacht Club basin and grounds','plc-9302',['plc-9302','lm-9303'],'present',Y('1933-present','1933'),'1315 Severn Ave','lm:lm-9303',
    'The Davis Island Yacht Club, founded in 1933, occupies the south end of the island with its own basin.',[],['src-10049','src-10050'],kind='marina')
row('Water: basins, marinas, ramps, channels, beaches','Davis Islands Seaplane Basin','plc-9303',['plc-9303','lm-9304'],'present',Y('1935-present','1935'),'South-east shore, Severn Ave','gnis:Seaplane Basin',
    'The Seaplane Basin, built with the airport in the 1930s, is the sheltered water on the south-east shore used by seaplanes and boats.',['clm-10053'],['src-10005','src-10049'],kind='basin')
row('Water: basins, marinas, ramps, channels, beaches','Davis Islands Seaplane Basin boat ramp','plc-10003',['plc-10003','plc-9303'],'present',Y('Opening date not found'),'846 Severn Ave','osm:node318157981',
    'The City lists the Davis Island Seaplane Basin boat ramp at 846 Severn Ave as one ramp with two lanes and a dock, open 24 hours.',['clm-10048'],['src-10032','src-10003'],new=True,kind='ramp',notes='OSM maps two unnamed slipways near the basin; node 318157981 is used as an approximate ramp position (interpretation).')
row('Water: basins, marinas, ramps, channels, beaches','Davis Islands Seaplane Basin beach and park','plc-10006',['plc-10006','plc-9303'],'present',Y('Opening date not found'),'864 Severn Ave','hcpa:1693201000',
    'The City beaches page lists Davis Islands Seaplane Basin at 864 Severn Ave, and the assessor labels that parcel Seaplane Basin Park.',['clm-10049'],['src-10031','src-10001'],new=True,kind='beach')
row('Water: basins, marinas, ramps, channels, beaches','Davis Islands Dog Beach and Davis Islands Beach','plc-9304',['plc-9304','lm-9304'],'present',Y('Opening date not found'),'1002 Severn St','lm:lm-9304',
    'The Davis Islands beach and dog beach lie on the south-east shore beside the Seaplane Basin.',[],['src-10033','src-10049'],kind='beach')
row('Water: basins, marinas, ramps, channels, beaches','Davis Islands Seawall','plc-9305',['plc-9305'],'present',Y('From 1925','1925'),'Perimeter of Davis Islands',None,
    'The seawall built around the filled islands from 1925 still defines the Davis Islands shoreline.',[],[],kind='infrastructure',notes='Linear feature; no single point coordinate.')
row('Water: basins, marinas, ramps, channels, beaches','Seddon Channel','plc-10004',['plc-10004'],'present',Y('Dredged channel; date not researched'),'North and west side of Davis Islands','gnis:Seddon Channel',
    'Seddon Channel is the dredged ship channel between Davis Islands and Harbour Island on the north and west.',['clm-10051'],['src-10005','src-10003'],new=True,kind='channel')
row('Water: basins, marinas, ramps, channels, beaches','Sparkman Channel','plc-10005',['plc-10005'],'present',Y('Dredged channel; date not researched'),'East of the northern part of Davis Islands','gnis:Sparkman Channel',
    'Sparkman Channel is the dredged ship channel on the east side of the northern part of Davis Islands.',['clm-10052'],['src-10005'],new=True,kind='channel')
row('Water: basins, marinas, ramps, channels, beaches','Currituck Channel','plc-0015',['plc-0015'],'present',Y('Not researched'),'Davis Islands canal',None,
    'Currituck Channel is one of the named canals of Davis Islands.',[],[],kind='channel',notes='No sourced point coordinate recorded in this batch.')
row('Water: basins, marinas, ramps, channels, beaches','Tampa Bay Boating Adventures','biz-10023',['biz-10023'],'present',Y('Current, 2026'),'801 Severn Ave','hcpa:1693200000',
    'Tampa Bay Boating Adventures, a boat tour and charter business, gives its address as 801 Severn Ave on Davis Island.',['clm-10059'],['src-10046','src-10004'],new=True,kind='business',notes='Coordinate is the airport parcel centroid (801 shares the airport area); approximate.')

# ---- Hotels and lodging
row('Hotels and lodging','Hotel Mirasol (The Mirasol)','lm-9503',['bld-0007','plc-9505','lm-9503','biz-0004'],'present',Y('1926-present','1926'),'84 Davis Blvd','lm:lm-9503',
    'The Mirasol, the largest of the Davis-era hotels, opened in 1926 and still stands on Davis Boulevard.',[],['src-10049','src-10020'],kind='hotel')
row('Hotels and lodging','Palace of Florence Apartments (Palazzo Firenze)','lm-9504',['bld-0008','plc-9506','lm-9504'],'present',Y('1925-present; seasonal hotel, later apartments','1925'),'45 Davis Blvd','lm:lm-9504',
    'The Palace of Florence first opened as a seasonal hotel and now serves as an apartment building.',[],['src-10049','src-10020'],kind='hotel')
row('Hotels and lodging','Palmerin Hotel (Hudson Manor)','lm-9505',['bld-0015','lm-9505','biz-0003'],'present',Y('1926-present','1926'),'115 E Davis Blvd','lm:lm-9505',
    'The Palmerin Hotel, now Hudson Manor, opened in 1926 with a restaurant popular for decades.',[],['src-10049','src-10020'],kind='hotel')
row('Hotels and lodging','Spanish Apartments (Villa de Leon, Ponce de Leon Apartments)','lm-9506',['bld-9501','plc-9507','lm-9506'],'present',Y('1925-present','1925'),'16 Davis Blvd','lm:lm-9506',
    'The Spanish Apartments, now Villa de Leon, were among the six Davis Islands apartment buildings counted in 1927.',['clm-10042'],['src-10049','src-10020','src-10027'],kind='apartments')
row('Hotels and lodging','Biscayne Hotel (later Casa del Mirasol, Casa del Sol, Davis Islands Hotel)','bld-4202',['bld-4202','plc-10009'],'lost',Y('1925-1979; hotel, apartments, then Berkeley Preparatory School','1925','1979','year'),'100-106 Biscayne Avenue','hcpa:1961160000',
    'The Biscayne Hotel of 1925 later became Casa del Mirasol, Casa del Sol and the Davis Islands Hotel, then Berkeley Preparatory School, and was demolished in 1979.',['clm-10025'],['src-10028','src-10020'],alts=['Hotel Biscayne','Casa Del Mirasol','Casa del Sol Hotel','Davis Islands Hotel'],kind='hotel',notes='Coordinate is the neighbouring church parcel (211 Como St) centroid, used only as an approximate location (block_approximate); the hotel site is now townhouses.',lost_note='Demolished 1979')
R[-1]['coord_override_precision']='block_approximate'
row('Hotels and lodging','Islands Club (Davis Islands Motor Hotel)','biz-0094',['biz-0094'],'lost',Y('Closed by 1989; bought with the hotel by Berkeley in 1962'),'102 Biscayne Ave (adjoining the hotel)','hcpa:1961160000',
    'The Islands Club stood next to the Biscayne Hotel and was bought with it by Berkeley Preparatory School in 1962.',[],['src-10029'],kind='hotel',notes='Approximate location only.',lost_note='Gone; date not established in this batch')
R[-1]['coord_override_precision']='block_approximate'
row('Hotels and lodging','Venetian Apartments','lm-9507',['bld-9502','plc-9508','lm-9507'],'lost',Y('1925-1965','1925','1965','year'),'2 Davis Blvd','lm:lm-9507',
    'The Venetian Apartments at the north end of Davis Boulevard were demolished for the second Davis Islands bridge.',[],['src-10049','src-10020'],kind='apartments',lost_note='Demolished 1965')
row('Hotels and lodging','Boulevard Apartments (now the Ritz Apartments)','plc-0004',['plc-0004'],'present',Y('Standing by 1927; completed shortly after Davis\'s death, per Kite-Powell'),'58 Davis Blvd','hcpa:1947880000',
    'The Boulevard Apartments, one of six apartment buildings on the island in 1927, are now the Ritz Apartments.',['clm-10042'],['src-10020','src-10027','src-10004','src-10001'],alts=['Ritz Apartments','Suncoast Ritz'],kind='apartments')
row('Hotels and lodging','Royal Poinciana Apartments','plc-0004',['plc-0004'],'unknown',Y('Listed among the 1927 apartment buildings'),'Not established',None,
    'The Royal Poinciana Apartments were one of the six Davis Islands apartment buildings counted in 1927.',['clm-10042'],['src-10020'],kind='apartments',notes='Address and survival not established in this batch.')
row('Hotels and lodging','Flora Dora Apartments','plc-0004',['plc-0004'],'present',Y('Listed among the 1927 apartment buildings; still in use per Kite-Powell'),'Not established',None,
    'The Flora Dora Apartments were one of the six Davis Islands apartment buildings counted in 1927 and are still in use.',['clm-10042'],['src-10020'],kind='apartments',notes='Address not established in this batch.')
row('Hotels and lodging','Apartment building at 48 Davis Boulevard (1927)','plc-0004',['plc-0004'],'unknown',Y('Listed among the 1927 apartment buildings'),'48 Davis Boulevard (1927 numbering)',None,
    'Kite-Powell lists an apartment building at 48 Davis Boulevard among the six on the island in 1927.',['clm-10042'],['src-10020'],kind='apartments',notes='Identity and survival not established.')
row('Hotels and lodging','Augustine and Columbia Apartments','plc-0004',['plc-0004'],'present',Y('Opened by mid-1928; still in use per Kite-Powell'),'Columbia Drive',None,
    'The Augustine and Columbia Apartments opened on Columbia Drive by mid-1928, adding twenty-three apartments.',['clm-10042'],['src-10020'],kind='apartments',notes='Street numbers and coordinates not established.')
row('Hotels and lodging','Kornell Apartments','bld-0011',['bld-0011'],'present',Y('Opened 1930','1930'),'25 Davis Blvd','hcpa:1947210000',
    'The red brick Kornell Apartments opened at 25 Davis Boulevard in 1930, the first departure from Mediterranean architecture in a Davis Islands commercial building.',['clm-10042'],['src-10020','src-10001'],kind='apartments')
row('Hotels and lodging','Cadillac Apartments ("The Cadilac")','plc-10010',['plc-10010'],'lost',Y('1927 to about 2017','1927','2017','approximate'),'91 Davis Blvd (corner of Bering Street and Davis Boulevard)','hcpa:1963080074',
    'The Cadillac Apartments at 91 East Davis, dated 1927 by a tour guide, came down about 2017 for The Islander condominium.',['clm-10040'],['src-10027','src-10039','src-10001'],alts=['The Cadilac'],new=True,kind='apartments',lost_note='Demolished about 2017')
row('Hotels and lodging','Bayview Apartments','plc-0004',['plc-0004'],'present',Y('1926 per the tour guide','1926'),'511-513 Columbia Drive','osm:node0' if False else None,
    'The tour guide describes the three-storey apartments at 511-513 Columbia Drive as the 1926 Bayview Apartments.',[],['src-10027','src-10004'],kind='apartments',notes='City tax receipts list BAYVIEW I and BAYVIEW II at 511 and 513 COLUMBIA DR. Coordinates not looked up in this batch.')
row('Hotels and lodging','Davis Arms Hotel (planned, never completed)','bld-0014',['bld-0014'],'never_built',Y('Projected 1925; not completed','1925'),'Between Blanca Avenue and the waterfront at the end of Biscayne Boulevard',None,
    'The Davis Arms Hotel was the only one of the original planned Davis Islands hotels that was never completed.',['clm-10043'],['src-10020'],kind='hotel',lost_note='Never completed')
row('Hotels and lodging','Ronald McDonald House (lodging for families of hospital patients)','bld-10006',['bld-10006'],'present',Y('Opening year not verified'),'35 Columbia Drive (OSM); assessor parcels at 30 Columbia Dr and 35 Davis Blvd','osm:node0' if False else 'bld:bld-10006',
    'The Ronald McDonald House on Columbia Drive provides lodging for families of hospital patients near Tampa General Hospital.',['clm-10056'],['src-10003','src-10001'],new=True,kind='lodging')

# ---- Clubs
row('Clubs and gathering places','Davis Islands Coliseum','lm-9502',['bld-0006','plc-9501','lm-9502'],'lost',Y('1925-1967','1925','1967','year'),'90 Chesapeake Ave / Danube Ave','lm:lm-9502',
    'The Davis Islands Coliseum, opened in 1925, was the island\'s dance and entertainment hall until it was lost in 1967.',[],['src-10049'],kind='club',lost_note='Lost 1967')
row('Clubs and gathering places','Davis Islands Country Club clubhouse and golf course','lm-9508',['plc-9502','bld-9503','lm-9508'],'lost',Y('1926-1966','1926','1966','year'),'501 Bosphorous Ave','lm:lm-9508',
    'The Davis Islands Country Club and its nine-hole golf course occupied the southern island from the late 1920s until the clubhouse was demolished by 1966.',[],['src-10049','src-10023'],kind='club',lost_note='Demolished by 1966')
row('Clubs and gathering places','The Merry Makers Club','lm-9501',['bld-0035','plc-9509','lm-9501','biz-0063'],'present',Y('1926-present','1926'),'124 Danube Ave','lm:lm-9501',
    'The Merry Makers Club, built in 1926 as a young adults\' club, still stands at 124 Danube Ave.',[],['src-10049'],kind='club')
row('Clubs and gathering places','Davis Islands Garden Club','plc-9307',['plc-9307','bld-9309','lm-9515'],'present',Y('Club organized 1936; clubhouse 1957','1936'),'81 Columbia Drive','lm:lm-9515',
    'The Davis Island Garden Club, organized in 1936, rechartered in 1946 and given its Marjorie Park site in the 1950s, still meets in its clubhouse at 81 Columbia Drive.',['clm-10057'],['src-10040','src-10049'],alts=['Davis Island Garden Circle'],kind='club')
row('Clubs and gathering places','Davis Island Yacht Club clubhouse','plc-9302',['plc-9302','bld-9306','lm-9303'],'present',Y('1933-present','1933'),'1315 Severn Ave','lm:lm-9303',
    'The Davis Island Yacht Club clubhouse stands at the south end of the island.',[],['src-10049'],kind='club')
row('Clubs and gathering places','Junior League of Tampa Headquarters','bld-9507',['bld-9507','lm-9519'],'present',Y('Dedicated 1964','1964'),'87 Columbia Dr','lm:lm-9519',
    'The Junior League of Tampa headquarters, dedicated in 1964, stands on land that was part of Marjorie Park.',[],['src-10049'],kind='club')
row('Clubs and gathering places',"Librero's School & Dance Club (Librero's Dance Studio)",'biz-10001',['biz-10001','bld-10001','occ-10001'],'lost',Y('Studio founded 1979; at 150 E Davis from 1985; closed about 2025','1979','2025','year'),'150 E Davis Blvd','bld:bld-10001',
    "Librero's School & Dance Club, the ballroom and Latin dance studio founded in 1979, taught at 150 E Davis Blvd from 1985 until its owners retired around 2025.",['clm-10001','clm-10002','clm-10003','clm-10004','clm-10007'],['src-10006','src-10007','src-10008','src-10009','src-10001'],alts=["Librero's Dance Studio"],new=True,kind='dance studio',lost_note='Closed about 2025 (owners retired; corporation dissolved June 17, 2025)')
row('Clubs and gathering places','Dancing On The Boulevard','biz-10002',['biz-10002','occ-10002'],'unknown',Y('LLC filed March 12, 2025','2025'),'150 East Davis Boulevard (filing address; see cfl-1001)','bld:bld-10001',
    'Dancing On The Boulevard LLC was filed in March 2025 with principal address 150 East Davis Boulevard, but one listing places it off the island.',['clm-10005','clm-10006'],['src-10010','src-10011','src-10012'],new=True,kind='dance studio')
row('Clubs and gathering places','Catholic Women\'s Club (1926)','plc-10011',['plc-10011','bld-4203'],'lost',Y('1926; later a residence','1926'),'31 Aegean Street (tour guide) or north end of Davis Boulevard (1931 Sanborn)',None,
    'A Catholic Women\'s Club building of 1926 is placed at 31 Aegean Street by a tour guide and at the north end of Davis Boulevard by the 1931 Sanborn map.',['clm-10041'],['src-10027'],new=True,kind='club',lost_note='Converted to a residence',notes='Location conflict cfl-1006.')
row('Clubs and gathering places','Kerenoff School of Ballet (in the former Country Club clubhouse)','biz-10028',['biz-10028','bld-9503','occ-10018'],'lost',Y('1952','1952'),'501 Bosphorous Ave','lm:lm-9508',
    'The former Country Club clubhouse housed the Kerenoff School of Ballet in 1952.',['clm-10035'],['src-9511'],new=True,kind='dance studio')
row('Clubs and gathering places','Tampa Power Squadron headquarters','biz-10029',['biz-10029'],'unknown',Y('Not established'),'Columbia Drive near the Garden Club and Junior League (tour guide)',None,
    'A tour guide places the headquarters of the Tampa Power Squadron, a boating education group, on Columbia Drive.',['clm-10066'],['src-10027'],new=True,kind='club')
row('Clubs and gathering places','Marjorie Park Gatehouse (1925)','plc-0008',['plc-0008'],'unknown',Y('1925 per the tour guide','1925'),'Marjorie Park, near Bosphorus',None,
    'A tour guide describes a 1925 Marjorie Park Gatehouse with original Davis Islands motifs.',[],['src-10027'],kind='structure',notes='Survival not verified.')

# ---- Schools
row('Schools','Seaborn Day School Davis Island (former D. P. Davis Properties Administration Building)','biz-10005',['biz-10005','bld-0003','occ-10005','lm-9509'],'present',Y('Seaborn school in the building from 1930; present organization dates from 1981 (see cfl-1005)','1930'),'30 Davis Boulevard (historically 32 Davis Boulevard)','lm:lm-9509',
    'Seaborn Day School Davis Island occupies the former D. P. Davis Properties Administration Building at 30 Davis Boulevard, where a Seaborn school is recorded from 1930.',['clm-10012','clm-10013','clm-10014','clm-10015','clm-10016','clm-10017'],['src-10015','src-10016','src-10017','src-10018','src-10019','src-4212','src-10001'],alts=['Seaborn Day Schools','Seaborn Academy','Sea Born Academy','Sea Born School'],new=True,kind='school')
row('Schools','Tampa Pinnacle Academy','biz-10006',['biz-10006','bld-10004','occ-10006'],'present',Y('Building built 1960; school dates not found','1960'),'207 Como St','bld:bld-10004',
    'Tampa Pinnacle Academy, a private school for children with exceptionalities, is at 207 Como St.',['clm-10018'],['src-10042','src-10001'],new=True,kind='school')
row('Schools','Berkeley Preparatory School, Davis Islands campus','biz-10007',['biz-10007','bld-4202','occ-10007','plc-10009'],'lost',Y('1963-1978','1963','1978','year'),'102 Biscayne Ave','hcpa:1961160000',
    'Berkeley Preparatory School used the former Davis Islands Hotel at 102 Biscayne Ave as its campus from 1963 until 1978.',['clm-10019'],['src-10029','src-10028'],new=True,kind='school',lost_note='Moved 1978-1979; building demolished 1979',notes='Approximate location only.')
R[-1]['coord_override_precision']='block_approximate'
row('Schools','Hillsborough Community College, Davis Islands (Gordon Keller Conference Center and district administration)','bld-10005',['bld-10005'],'present',Y('Building built 1973','1973'),'39 Columbia Drive','bld:bld-10005',
    'Hillsborough Community College uses the buildings at 39 Columbia Drive, named on OpenStreetMap as the Gordon Keller Conference Center, which a tour guide calls the old Gordon Keller Nursing Building.',['clm-10021','clm-10022'],['src-10001','src-10003','src-10027'],new=True,kind='school')
row('Schools','Lindamood-Bell Learning Center (Davis Islands location)','biz-10008',['biz-10008','bld-0011','occ-10008'],'unknown',Y('Assessor label current at extract date'),'25 Davis Blvd','hcpa:1947210000',
    'The assessor labels 25 Davis Blvd as the Lindamood-Bell Learning Center, but Lindamood-Bell now lists its Tampa center on Avion Park Drive.',['clm-10020'],['src-10001','src-10026','src-10047'],new=True,kind='school')

# ---- Churches
row('Churches','South Tampa Fellowship, Davis Islands campus (formerly Davis Islands Community Church and Davis Islands Baptist Church)','bld-9505',['bld-9505','plc-9510','lm-9516'],'present',Y('Worship center built 1962; assessor year built 1973 for 211 Como St','1962'),'97 Biscayne Ave (church) / 211 Como St (assessor)','lm:lm-9516',
    'The church on Davis Islands began as Davis Islands Community Church, became Davis Islands Baptist Church in 1999 and is now the Davis Islands campus of South Tampa Fellowship.',['clm-10023','clm-10024'],['src-10030','src-10001','src-10003','src-10049'],alts=['Davis Islands Community Church','Davis Islands Baptist Church'],kind='church')

# ---- Civic and health
row('Civic and health','Tampa General Hospital (formerly Tampa Municipal Hospital)','plc-1202',['plc-1202','bld-0009','lm-9301'],'present',Y('Opened 1927','1927'),'1 Tampa General Cir','lm:lm-9301',
    'Tampa General Hospital opened in 1927 as Tampa Municipal Hospital with 186 beds, alongside the Gordon Keller School of Nursing.',['clm-10055'],['src-10041','src-10049'],kind='hospital')
row('Civic and health','Gordon Keller Historical Marker','plc-1202',['plc-1202'],'present',Y('Erected 1979','1979'),'Courtyard of Tampa General Hospital',None,
    'A 1979 Tampa Historical Society marker for Gordon Keller stands in the courtyard of Tampa General Hospital.',['clm-10054'],['src-10038'],kind='marker',notes='HMDB gives a position only to hundredths of a minute; not used.')
row('Civic and health','Tampa Fire Rescue Station No. 17','bld-9506',['bld-9506','plc-9512','lm-9517'],'present',Y('Opened 1958','1958'),'601 E Davis Blvd','lm:lm-9517',
    'Fire Station No. 17, opened in 1958, serves Davis Islands from 601 E Davis Blvd.',[],['src-10049','src-10022'],kind='civic')
row('Civic and health','Davis Islands post office (contract unit in Davis Islands Pharmacy)','biz-0067',['biz-0067','bld-0028'],'present',Y('Observed 2015-2022'),'232 E Davis Blvd','bld:bld-0028',
    'The Davis Islands post office operates as a contract unit inside Davis Islands Pharmacy at 232 E Davis Blvd.',[],[],kind='civic')
row('Civic and health','Davis Islands bridges and Royal Palm Way gateway','plc-9503',['plc-9503','bld-0002','lm-9510'],'present',Y('Temporary bridge 1924; permanent bridge 1920s; twin spans 1960s','1924'),'North end of Davis Islands','lm:lm-9510',
    'The Davis Islands bridges link the island to Hyde Park; the second span replaced the Venetian Apartments site in the 1960s.',[],['src-10049','src-10024'],kind='bridge')
row('Civic and health','Coast Guard Prevention Offices','biz-10027',['biz-10027'],'unknown',Y('Building built 1996','1996'),'151 Columbia Dr','hcpa:1962850020',
    'The assessor labels 151 Columbia Dr as Coast Guard Prevention Offices.',['clm-10065'],['src-10001'],new=True,kind='civic')
row('Civic and health','Gordon Keller School of Nursing (1927)','plc-1202',['plc-1202'],'lost',Y('Opened with the hospital in 1927','1927'),'Hospital campus, north end of Davis Islands',None,
    'The Gordon Keller School of Nursing opened alongside Tampa Municipal Hospital in 1927.',['clm-10055'],['src-10041','src-10027'],kind='school',lost_note='Closed; date not researched')

# ---- Aviation
row('Aviation','Peter O. Knight Airport (KTPF)','plc-1201',['plc-1201','bld-0012','lm-9305'],'present',Y('1935-present','1935'),'825 Severn Ave','lm:lm-9305',
    'Peter O. Knight Airport, opened in 1935 at the south end of the island, is Tampa\'s downtown general aviation airport.',[],['src-10049'],kind='airport')
row('Aviation','Peter O. Knight seaplane base (Seaplane Basin)','plc-9303',['plc-9303'],'present',Y('1930s'),'Seaplane Basin, south-east shore','gnis:Seaplane Basin',
    'The seaplane basin beside the airport served seaplanes from the 1930s.',[],['src-10005','src-10025'],kind='seaplane base')
row('Aviation','Atlas Aviation of Tampa (airport FBO)','biz-10021',['biz-10021'],'present',Y('Serving Tampa since 2004','2004'),'825 Severn Avenue','hcpa:1693200000',
    'Atlas Aviation is the fixed-base operator at Peter O. Knight Airport, 825 Severn Avenue, and says it has served Tampa since 2004.',['clm-10058'],['src-10045','src-10004'],new=True,kind='business')
row('Aviation','Sarasota Avionics','biz-10022',['biz-10022'],'present',Y('Current City tax receipt, 2026'),'845 Severn Ave','hcpa:1693200000',
    'The City business tax receipt list shows Sarasota Avionics at 845 Severn Ave, at the airport.',['clm-10060'],['src-10004'],new=True,kind='business',notes='Coordinate approximate (airport parcel centroid).')

# ---- Businesses: new in this batch
BC='Businesses (Village and elsewhere)'
def biz(name, rid, refs, status, years, address, c, desc, claims, sources, new=True, notes=None, alts=None, lost_note=None):
    row(BC, name, rid, refs, status, years, address, c, desc, claims, sources, alts=alts, new=new, kind='business', notes=notes, lost_note=lost_note)
biz('Dental practice at 33 Davis Blvd (Obeck Comprehensive Dental; earlier VanEpoel and Krist)','biz-10003',['biz-10003','bld-10002','occ-10003'],'present',Y('Founded on Davis Island 1965; building built 1966','1965'),'33 Davis Boulevard','bld:bld-10002',
    'The dental practice at 33 Davis Boulevard says it was founded on Davis Island in 1965 and is now Obeck Comprehensive Dental.',['clm-10008','clm-10009','clm-10010'],['src-10013','src-10001','src-10004'],alts=['Obeck Comprehensive Dental'])
biz('Florida Special Care Dentistry','biz-10004',['biz-10004','bld-10003','occ-10004'],'present',Y('Current, 2026'),'1 Davis Boulevard, Suite 103 (Tampa Medical Plaza)','bld:bld-10003',
    'Florida Special Care Dentistry is a dental practice at 1 Davis Boulevard, Suite 103, near Tampa General Hospital.',['clm-10011'],['src-10014'])
biz('Fit Bowl Co','biz-10009',['biz-10009','bld-0023','occ-10009'],'present',Y('Opened 2017','2017'),'214 E Davis Blvd (City tax receipt, OSM); 212 E. Davis Blvd. (own site)',  'bld:bld-0023',
    'Fit Bowl Co opened as a walk-up acai bowl window on Davis Islands in 2017 and later moved next door to a larger space.',['clm-10026'],['src-10043','src-10004','src-10003'],notes='Address conflict cfl-1003.')
biz('Butter Boutique Tampa','biz-10010',['biz-10010','bld-0024','occ-10010'],'present',Y('Current City tax receipt, 2026'),'215 E Davis Blvd','bld:bld-0024',
    'The City business tax receipt list shows Butter Boutique Tampa at 215 E Davis Blvd.',['clm-10027'],['src-10004'])
biz('DI Pilates','biz-10011',['biz-10011','bld-0026','occ-10011'],'present',Y('Current, 2026'),'245 E Davis Blvd','bld:bld-0026',
    'DI Pilates is a pilates studio that gives its address as 245 E Davis Blvd.',['clm-10028'],['src-10044'],notes='Tenant conflict cfl-1004 / cfl-6205.')
biz("L'Atelier Luxury Consignment",'biz-10012',['biz-10012','bld-0026','occ-10012'],'present',Y('Current, 2026'),'233 East Davis Boulevard (own contact page); 243 in listings','bld:bld-0026',
    "L'Atelier Luxury Consignment and Boutique gives its physical address as 233 East Davis Boulevard.",['clm-10029'],['src-10048'],notes='Address conflict cfl-1002.')
biz('FITmethod 413','biz-10013',['biz-10013','bld-0026','occ-10013'],'unknown',Y('Mapped in OSM'),'233 East Davis Boulevard','bld:bld-0026',
    'OpenStreetMap maps the fitness studio FITmethod 413 at 233 East Davis Boulevard.',['clm-10030'],['src-10003'])
biz('Florist Fire Design House','biz-10014',['biz-10014','bld-0026','occ-10014'],'unknown',Y('Mapped in OSM'),'231 East Davis Boulevard','bld:bld-0026',
    'OpenStreetMap maps Florist Fire Design House at 231 East Davis Boulevard; whether it is still there is unverified.',['clm-10031'],['src-10003'])
biz('Century 21 Fisher & Associates','biz-10015',['biz-10015','bld-0026','occ-10015'],'present',Y('Current, 2026'),'229 East Davis Boulevard','bld:bld-0026',
    'Century 21 Fisher & Associates is a real estate office at 229 East Davis Boulevard.',['clm-10032'],['src-10003','src-10026'])
biz('Frijouf, Rust & Pyle','biz-10016',['biz-10016','bld-0018','occ-10016'],'present',Y('Current, 2026'),'201 East Davis Boulevard','bld:bld-0018',
    'Frijouf, Rust & Pyle is a law office at 201 East Davis Boulevard.',['clm-10033'],['src-10003','src-10026','src-10001'])
biz('Davis Islands Beauty Salon & Spa & Barbershop','biz-10017',['biz-10017','bld-0024','occ-10017'],'unknown',Y('Mapped in OSM'),'215 East Davis Boulevard','bld:bld-0024',
    'OpenStreetMap maps Davis Islands Beauty Salon & Spa & Barbershop at 215 East Davis Boulevard.',['clm-10034'],['src-10003'])
biz('T & L Nails (nail salon at 304, biz-0068)','biz-0068',['biz-0068','bld-0031'],'present',Y('Observed 2024'),'304 East Davis Boulevard','bld:bld-0031',
    'OpenStreetMap names the nail salon at 304 East Davis Boulevard, recorded earlier without a full name, as T & L Nails.',['clm-10068'],['src-10003'],new=False)
biz('Davis Island Cleaners (Pioneer Cleaners on OSM)','biz-0020',['biz-0020','bld-0005'],'present',Y('Observed 1973-2026'),'238 East Davis Boulevard','hcpa:1961260000',
    'Davis Island Cleaners, listed in the City tax receipts at 238 E Davis Blvd, appears on OpenStreetMap as Pioneer Cleaners.',[],['src-10004','src-10003'],new=False)
biz('Island Auto','biz-10018',['biz-10018'],'unknown',Y('Mapped in OSM'),'Not given (south end of the Village)','osm:node1684050059',
    'OpenStreetMap maps a car repair shop named Island Auto near the south end of the Village, without a street address.',['clm-10064'],['src-10003'])
biz("Wright's Gourmet House",'biz-10024',['biz-10024'],'present',Y('Current City tax receipt, 2026'),'1 Tampa General Cir','hcpa:1962850050',
    "The City business tax receipt list shows Wright's Gourmet House at 1 Tampa General Cir on the hospital campus.",['clm-10062'],['src-10004'])
biz('Marks Crystal Polishing System','biz-10026',['biz-10026'],'present',Y('Current City tax receipt, 2026'),'130 E Davis Blvd',None,
    'The City business tax receipt list shows Marks Crystal Polishing System at 130 E Davis Blvd.',['clm-10063'],['src-10004'],notes='Coordinate not looked up.')
biz('Casablanca Cafe (former, in the Palmerin Hotel)','biz-10030',['biz-10030','bld-0015'],'lost',Y('Dates unknown'),'115 East Davis','lm:lm-9505',
    'A tour guide says the Palmerin Hotel was once home of the Casablanca Cafe.',['clm-10067'],['src-10027'])

# Existing catalogued businesses: one row each, status from occupancy observations.
EXIST = [
 ('Davis Islands Pharmacy','biz-0006','bld-0028','present','232 E Davis Blvd','Davis Islands Pharmacy at 232 E Davis Blvd is one of the longest-running businesses in the Village.'),
 ('Thai Island','biz-0035','bld-0021','present','210 E Davis Blvd','Thai Island is a restaurant at 210 E Davis Blvd.'),
 ('DI Coffee Bar','biz-0036','bld-0023','present','214 E Davis Blvd','DI Coffee Bar is a cafe at 214 E Davis Blvd.'),
 ('Plum Tree','biz-0037','bld-0024','present','215 E Davis Blvd','Plum Tree is a restaurant at 215 E Davis Blvd.'),
 ('220 East','biz-0044','bld-0025','present','218-220 E Davis Blvd','220 East is a restaurant and bar at 220 E Davis Blvd.'),
 ('Farrell\'s on the Island','biz-0045','bld-0026','present','219-221 E Davis Blvd','Farrell\'s on the Island is a restaurant in the Village Shops.'),
 ('Grecian Island Restaurant','biz-0047','bld-0026','present','223 E Davis Blvd','Grecian Island Restaurant is at 223 E Davis Blvd.'),
 ('Davis Island Animal Clinic','biz-0048','bld-0026','present','225 E Davis Blvd','Davis Island Animal Clinic is a veterinary clinic at 225 E Davis Blvd.'),
 ('Islands Pizza','biz-0049','bld-0026','present','235 E Davis Blvd','Islands Pizza is a pizza restaurant at 235 E Davis Blvd.'),
 ("Spartaco's Kitchen",'biz-0053','bld-0026','present','241 E Davis Blvd',"Spartaco's Kitchen is a restaurant at 241 E Davis Blvd."),
 ('Margaritas Mexican Restaurant','biz-0054','bld-0020','present','209 E Davis Blvd','Margaritas Mexican Restaurant is at 209 E Davis Blvd.'),
 ('Oggi Italian','biz-0057','bld-0029','present','234-236 E Davis Blvd','Oggi Italian is a restaurant at 234-236 E Davis Blvd.'),
 ('Buchette Spritz Bar','biz-0058','bld-0005','present','236-238 E Davis Blvd','Buchette Spritz Bar serves drinks from a window of the Bay Isle Building.'),
 ("Kiki's Treats",'biz-0060','bld-0034','present','340 E Davis Blvd',"Kiki's Treats is at 340 E Davis Blvd."),
 ('7-Eleven','biz-0061','bld-0032','present','311 E Davis Blvd','7-Eleven is a convenience store at 311 E Davis Blvd.'),
 ('Bank OZK','biz-0062','bld-0019','present','202 E Davis Blvd','Bank OZK occupies the bank building at 202 E Davis Blvd.'),
 ("Molly Malone's Irish Pub",'biz-0026','bld-0031','present','304 E Davis Blvd',"Molly Malone's Irish Pub is at 304 E Davis Blvd."),
 ('The Anchor Bar','biz-0027','bld-0031','present','304 E Davis Blvd','The Anchor Bar is at 304 E Davis Blvd.'),
 ('Wag','biz-0029','bld-0031','present','304 E Davis Blvd','Wag is a pet shop at 304 E Davis Blvd.'),
 ('Handy Neighborhood Store / Citgo','biz-0034','bld-0030','present','302 E Davis Blvd','The Handy Neighborhood Store and Citgo station is at 302 E Davis Blvd.'),
 ('Studio Cabello (hair salon)','biz-0079','bld-0026','unknown','245 E Davis Blvd','Studio Cabello is a hair salon recorded at 245 E Davis Blvd; the current tenant there is disputed.'),
 ('Island Bistro / NS Bistro (Bay Isle Building)','biz-0016','bld-0005','unknown','238 E Davis Blvd','The Bay Isle Building at 238 E Davis Blvd has held a succession of restaurants, including Island Bistro and NS Bistro.'),
 ('Davis Island Super Market (former)','biz-0001','bld-0005','lost','238 East Davis Boulevard','The Davis Island Super Market was recorded in the Bay Isle Building in 1952.'),
 ('Davis Island Supermarket (Pete\'s) (former)','biz-0022','bld-0031','lost','304 E Davis Blvd',"Pete's Davis Island Supermarket occupied 304 E Davis Blvd from about 1960."),
 ('Davis Islands Garage (former)','biz-0005','bld-0016','lost','6 Columbia Drive','The Davis Islands Garage at 6 Columbia Drive was recorded in 1927.'),
 ('Ellis National Bank of Davis Islands and successor banks (former)','biz-0069','bld-0033','lost','337 East Davis Boulevard','The bank building at 337 East Davis Boulevard housed the Ellis National Bank of Davis Islands and later NCNB, NationsBank and Bank of America branches.'),
 ('Davis Island Hardware (former)','biz-0077','bld-0026','lost','221 E Davis Blvd','Davis Island Hardware was recorded in the Village in the 1960s.'),
 ('The Clipper (barber shop, as recalled)','biz-0102',None,'lost','Davis Islands Village (address not established)','The Clipper was a barber shop in the Village, known from community recollection.'),
 ('The Ad Lib (shop, as recalled)','biz-0101',None,'lost','Davis Islands Village (address not established)','The Ad Lib was a Village shop selling posters, beads and lava lamps, known from community recollection.'),
 ('Davis Islands Wee-Wash-It Launderette and Dry Cleaning (former)','biz-0021',None,'lost','Davis Islands Village (address not established)','The Wee-Wash-It Launderette and Dry Cleaning was an earlier Village laundry.'),
]
for n,b,bl,st,ad,ds in EXIST:
    biz(n,b,[b]+([bl] if bl else []),st,Y('See occupancy records for '+b),ad,{'bld-0005':'hcpa:1961260000','bld-0016':'hcpa:1947280000'}.get(bl,'bld:'+bl) if bl else None,ds,[],[],new=False,lost_note=('Closed; see occupancy records' if st=='lost' else None))
