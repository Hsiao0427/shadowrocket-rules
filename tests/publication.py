from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from publish import LIVE, ROOT, build, guard, normalize, personal, verify

class Publication(unittest.TestCase):
    def test_shape(self):
        for raw in ['','<html>','+.test.com,DIRECT','1.2.3.4','*.foo.org','https://foo.org','+.bad..host']:
            with self.assertRaises(ValueError):
                normalize('apple',raw)
        for raw in ['payload: []',"payload:\n  - 'example.org'\na: 2",'payload:\n  - +.com']:
            with self.assertRaises(ValueError):
                normalize('ads',raw)
        self.assertEqual(normalize('gfw',"payload:\n  - '+.one.test'\n  - 'two.test'"),
                         ['DOMAIN-SUFFIX,one.test','DOMAIN,two.test'])

    def test_churn_and_critical_rules(self):
        for key, old, new in [
            ('public/ads',['DOMAIN,ads.test'],['DOMAIN-SUFFIX,apple.com']),
            ('public/github',['DOMAIN,a.example'],['DOMAIN,b.example']),
            ('public/xai',['DOMAIN,x.ai'],[]),
            ('personal/Proxy',[],['DOMAIN-SUFFIX,com.cn']),
            ('personal/Direct',[],['DOMAIN-SUFFIX,com']),
            ('public/meta',['DOMAIN,old'+str(i)+'.test' for i in range(30)],
                           ['DOMAIN,new'+str(i)+'.test' for i in range(30)])]:
            with self.assertRaises(ValueError):
                guard(key,old,new)

    def test_release(self):
        manifest = verify(LIVE)
        self.assertEqual(set(personal(ROOT)), {k for k in manifest['files'] if not k.startswith('public/')})
        rows = {k:(LIVE/(k+'.list')).read_text().splitlines() for k in manifest['files']}
        with TemporaryDirectory() as tmp:
            dest=Path(tmp)/'next'
            build(rows,manifest['sources'],LIVE,dest)
            self.assertFalse(dest.exists())
            key='personal/Proxy'
            rows[key].append('DOMAIN,routing-fixture.invalid')
            build(rows,manifest['sources'],LIVE,dest)
            self.assertEqual(verify(dest)['files'][key]['count'],len(rows[key]))
            rows[key].pop()
            restored=Path(tmp)/'restored'
            build(rows,manifest['sources'],dest,restored)
            self.assertEqual(verify(restored),manifest)
            (dest/'personal/Proxy.list').write_text('corrupt')
            with self.assertRaises(ValueError):
                verify(dest)
            self.assertEqual(verify(LIVE),manifest)

if __name__=='__main__':
    unittest.main()
