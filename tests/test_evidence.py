"""Independent checks on the scope and units of the published data."""
from pathlib import Path
import json,unittest
class Data(unittest.TestCase):
    def test_published_values(self):
        text=(Path(__file__).resolve().parents[1]/'web/data.js').read_text()
        data=json.loads(text.split('=',1)[1].strip().removesuffix(';'))
        self.assertTrue(data)
        for d in data['history']:
            assert sum(d['counts'].values())==sum(d['types'].values())
            assert set(d['counts'])<=set(data['areas'])
            assert all(data['areas'][k]['dwellings']>0 for k in d['counts'])
            assert all(isinstance(v,int) for v in d['counts'].values())
