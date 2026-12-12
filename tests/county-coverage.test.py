"""Geodesic edge cases plus independent projected-distance check of all pairs."""
import argparse
import importlib.util
import hashlib
import json
import math
from pathlib import Path
from shapely.geometry import Point
from shapely.ops import transform

root = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('coverage', root/'scripts/build-county-coverage.py')
coverage = importlib.util.module_from_spec(spec)
spec.loader.exec_module(coverage)
geod = coverage.GEOD

for offset in [-.1, 0, .1]:
    lng, _, _ = geod.fwd(0, 0, 90, coverage.RADIUS+offset)
    polygon = {'type':'Polygon','coordinates':[[[lng,-.5],[lng+.1,-.5],[lng+.1,.5],[lng,.5],[lng,-.5]]]}
    prepared = coverage.prepare(polygon)
    distance = coverage.nearest((0,0), prepared)
    assert abs(distance-coverage.RADIUS-offset)<.001, distance
    assert (distance<=coverage.RADIUS+coverage.TOLERANCE)==(offset<=0)
    # All corners are outside: the segment interior alone makes contact.
    assert min(geod.inv(0,0,*q)[2] for q in polygon['coordinates'][0])>coverage.RADIUS

outer=[[-2,-2],[2,-2],[2,2],[-2,2],[-2,-2]]
hole=[[-.1,-.1],[-.1,.1],[.1,.1],[.1,-.1],[-.1,-.1]]
assert coverage.nearest((0,0),coverage.prepare({'type':'Polygon','coordinates':[outer]}))==0
assert coverage.nearest((0,0),coverage.prepare({'type':'Polygon','coordinates':[outer,hole]}))>10000
multi={'type':'MultiPolygon','coordinates':[[outer,hole],[[[3,3],[4,3],[4,4],[3,4],[3,3]]]]}
assert coverage.nearest((3.5,3.5),coverage.prepare(multi))==0

source=(root/'assets/gmr-map/map-only-data.js').read_text(encoding='utf-8')
data=json.loads(source.split('=',1)[1].strip().removesuffix(';'))
result=json.loads((root/'assets/gmr-map/county-coverage.js').read_text().split('=',1)[1].strip().removesuffix(';'))
assert hashlib.sha256(source.encode()).hexdigest()==result['sourceSha256'], 'Rebuild coverage after changing map data'
assert len(result['counties'])==2780
assert len({c['id'] for c in result['counties']})==2780
assert all(not c['name'].endswith((' County',' Parish')) for c in result['counties'])
lookup={c['id']:c for c in result['counties']}
polygons=[(f['properties'].get('GEOID',f['properties'].get('geoid')),coverage.prepare(f['geometry'])[1]) for f in data['counties']['features']]
# A state-only run is appropriate only when unchanged prior base/geometry and
# coverage records have been independently verified. Default remains all pairs.
parser=argparse.ArgumentParser()
parser.add_argument('--state')
parser.add_argument('--base-state', help='Only check bases located in this state against the selected counties.')
parser.add_argument('--base-shard', help='Optional zero-based shard i/n; union all n shards for a full comparison.')
args=parser.parse_args()
if args.state:
    fips=next(s['fips'] for s in data['reviewedStates'] if s['code']==args.state)
    polygons=[p for p in polygons if p[0].startswith(fips)]
    assert polygons
checked_bases=data['bases']
if args.base_state:
    checked_bases=[base for base in checked_bases if base['state']==args.base_state]
    assert checked_bases
if args.base_shard:
    try:
        shard, count = map(int,args.base_shard.split('/'))
        assert 0<=shard<count<=len(checked_bases)
    except (ValueError,AssertionError):
        parser.error('--base-shard must be i/n with 0 <= i < n <= number of bases')
    checked_bases=checked_bases[shard::count]
max_error=0
for base in checked_bases:
    # Independent nearest-point calculation in a base-centered azimuthal
    # equidistant plane. Dense boundary chords approximate the true edges.
    def project(lons,lats):
        az,_,dist=geod.inv([base['lng']]*len(lons),[base['lat']]*len(lats),lons,lats)
        return ([math.sin(math.radians(a))*d for a,d in zip(az,dist)],
                [math.cos(math.radians(a))*d for a,d in zip(az,dist)])
    for name,polygon in polygons:
        distance=transform(project,polygon).distance(Point(0,0))
        match=next((m for m in lookup[name]['matches'] if m['id']==base['id']),None)
        assert (match is not None)==(distance<=coverage.RADIUS+coverage.TOLERANCE),(name,base['name'],distance)
        if match:
            error=abs(distance-match['distanceMeters'])
            max_error=max(max_error,error)
            assert error<.1,(name,base['name'],error)
for county in result['counties']:
    distances=[m['distanceMeters'] for m in county['matches']]
    assert distances==sorted(distances)
print(json.dumps({'passed':True,'pairsChecked':len(polygons)*len(checked_bases),'countiesChecked':len(polygons),'state':args.state or 'all','baseShard':args.base_shard,'baseIdsChecked':[b['id'] for b in checked_bases],'sourceSha256':result['sourceSha256'],'independentDistanceMaxDifferenceMeters':max_error,'tangentAndGrazingEdges':True,'holesAndMultipolygons':True}))
