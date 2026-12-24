"""Occasional manual map update only. Requires shapely 2 and openpyxl. See README."""
from shapely.geometry import shape
from shapely.ops import transform, polylabel
import json, math, openpyxl, hashlib, sys
from pathlib import Path
GEO='https://ckan0.cf.opendata.inter.prod-toronto.ca/dataset/5e7a8234-f805-43ac-820f-03d7c360b588/resource/737b29e0-8329-4260-b6af-21555ab24f28/download/city-wards-data-4326.geojson'
CENSUS='https://ckan0.cf.opendata.inter.prod-toronto.ca/dataset/6678e1a6-d25f-4dff-b2b7-aa8f042bc2eb/resource/16a31e1d-b4d9-4cf0-b5b3-2e3937cb4121/download/2023-wardprofiles-2011-2021-censusdata_rev0719.xlsx'
geo, census = map(Path,sys.argv[1:])
s=openpyxl.load_workbook(census,read_only=True,data_only=True)['2021 One Variable']
rows=list(s.iter_rows(max_row=44,values_only=True))
assert rows[17][2:27]==tuple('Ward '+str(i)for i in range(1,26))
assert rows[43][0]=='Total - Occupied private dwellings by structural type of dwelling - 25% sample data'
data={'sources':{url:hashlib.sha256(path.read_bytes()).hexdigest() for url,path in [(GEO,geo),(CENSUS,census)]},'toronto2021':rows[43][1],'areas':{}}
features=json.loads(geo.read_bytes())['features']
m={int(f['properties']['AREA_SHORT_CODE']):shape(f['geometry']) for f in features}
x0=min(p.bounds[0] for p in m.values())
y0=max(p.bounds[3] for p in m.values())
aspect=math.cos(math.radians(43.7))
scale=960/(max(p.bounds[2] for p in m.values())-x0)/aspect
def project(x,y,*_):return ((x-x0)*scale*aspect+10,(y0-y)*scale+10)
for f in features:
    w=int(f['properties']['AREA_SHORT_CODE'])
    geom=transform(project,m[w]).simplify(0.65)
    polygons=list(geom.geoms) if hasattr(geom,'geoms') else [geom]
    label=polylabel(max(polygons,key=lambda p:p.area),tolerance=1)
    d=''.join('M'+' '.join(f'{x:.1f},{y:.1f}' for x,y in ring.coords)+'Z' for p in polygons for ring in [p.exterior,*p.interiors])
    data['areas'][str(w)]={'name':f['properties']['AREA_NAME'],'dwellings':rows[43][w+1],'path':d,'label':[round(label.x),round(label.y)]}
data['height']=int(max(project(0,p.bounds[1])[1]for p in m.values()))+11
assert len(data['areas'])==25
Path('ward_reference.json').write_text(json.dumps(data,sort_keys=True,indent=2)+'\n')
