"""Generate local, aggregate-only series from verified captures."""
from pathlib import Path
import hashlib,json,csv,datetime
root=Path(__file__).resolve().parent
web=root/'web' if (root/'web').is_dir() else root
reference=json.loads((root/'ward_reference.json').read_bytes())
series={}
for check in sorted((root/'captures').glob('check-*.json')):
    metadata=json.loads(check.read_bytes())
    updated=metadata['sources'][-1]['retrieved_utc']
    tables={}
    dates=set()
    for info in metadata['outputs']:
        path=check.parent/info['file']
        assert hashlib.sha256(path.read_bytes()).hexdigest()==info['sha256']
        rows=list(csv.DictReader(path.open()))
        assert len(rows)==info['rows']
        dates.update(r['source_updated']for r in rows)
        if path.name.startswith('wards-'):
            assert len(rows)==25 and {r['ward']:r['name']for r in rows}=={k:v['name']for k,v in reference['areas'].items()}
            values={r['ward']:int(r['registrations']) for r in rows}
            assert min(values.values())>=5
            tables['counts']=values
        elif path.name.startswith('property_types-'):
            values={r['property_type']:int(r['registrations']) for r in rows}
            assert min(values.values())>=10 and len(values)==len(rows)
            tables['types']=values
    assert len(dates)==1 and sum(tables['counts'].values())==sum(tables['types'].values())
    day=datetime.date.fromisoformat(dates.pop()).isoformat()
    assert not series or day>=max(series), 'Source date rolled backwards'
    series[day]=dict(date=day,**tables)
assert series
(web/'data.js').write_text('const STAYS='+json.dumps(dict(**reference,checked=updated,history=list(series.values())),separators=(',',':'))+';\n')
with (web/'registrations.csv').open('w',newline='')as f:
    w=csv.writer(f,lineterminator='\n')
    w.writerow(['resource_date','ward','name','registrations','occupied_private_dwellings_2021'])
    for day,obs in series.items():
        for k,n in sorted(obs['counts'].items(),key=lambda t:int(t[0])):
            area=reference['areas'][k]
            w.writerow([day,k,area['name'],n,area['dwellings']])
with (web/'property-types.csv').open('w',newline='')as f:
    w=csv.writer(f,lineterminator='\n')
    w.writerow(['resource_date','citywide_type','registrations'])
    for day,obs in series.items():
        for k,n in obs['types'].items():
            assert k and k[0].isalpha()
            w.writerow([day,k,n])
print(len(series),'dates, latest',day)
