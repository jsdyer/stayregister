"""Toronto Open Data. Keep only two marginal tables, never publish person or property keys."""
from archive_io import *
from collections import Counter
from urllib.parse import urlsplit
ROOT='https://ckan0.cf.opendata.inter.prod-toronto.ca/'
INDEX=ROOT+'api/3/action/package_show?id=short-term-rentals-registration'
def load():
    catalog=json.loads(fetch(INDEX))['result']
    resource,=[r for r in catalog['resources']if r['name'].endswith('.csv') and r['format']=='CSV']
    if not resource['url'].startswith(ROOT+'dataset/'):
        raise ValueError('Check publisher URL')
    src=fetch(resource['url'])
    wards=Counter()
    classes=Counter()
    ids=set()
    for r in csv.DictReader(io.StringIO(src.decode('utf-8-sig'))):
        key=r['operator_registration_number'].strip()
        if not key or key in ids:
            raise ValueError('Duplicate or empty registration, review counting unit')
        ids.add(key)
        wards[(int(r['ward_number']),r['ward_name'].strip())]+=1
        classes[r['property_type'].strip()]+=1
    if len(wards)!=25 or min(wards.values())<5 or sum(wards.values())!=len(ids) or len(ids)<4000:
        raise ValueError('Unexpected ward counts or partial data. Review boundary changes.')
    main={k:v for k,v in classes.items() if v>=10}
    others=sum(n for n in classes.values() if n<10)
    if others:
        small=min(main,key=main.get)
        main['Other property types']=main.pop(small)+others
    if sum(main.values())!=len(ids):
        raise ValueError('Property totals do not reconcile')
    date=resource['last_modified'][:10]
    return {'wards':[dict(source_updated=date,ward=i,name=name,registrations=v) for (i,name),v in sorted(wards.items())],
            'property_types':[dict(source_updated=date,property_type=k,registrations=v)for k,v in sorted(main.items())]}
if __name__=='__main__':save(load())
