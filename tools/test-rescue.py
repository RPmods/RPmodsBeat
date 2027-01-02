import json
import subprocess
import unittest
from pathlib import Path
from rescue import select,auth_subset

library=json.loads(subprocess.check_output(['node',str(Path(__file__).with_name('rescue-catalog.mjs'))]))
example={'profile':dict(name='Player',char='ruby',matches=3,wins=1,coins=100,tickets=12,chartVersion=5),'updatedAt':12345}

class Rescue(unittest.TestCase):
    def test_preserve_only_consistent(self):
        updates=[dict(coins=100000000),dict(tickets=-1),dict(coins=True),dict(wins=9),
                 dict(extra='x'*50000),dict(best={'song':13001}),dict(chartVersion=None),
                 dict(owned=['unknown-item']),dict(looks={'unknown':{}})]
        rows={'ok':example,**{str(i):dict(example,profile={**example['profile'],**v}) for i,v in enumerate(updates)}}
        data={'users':rows,'publicProfiles':{'ok':{'name':'Wrong'},'1':{}},'leaderboards':{'example':1},'rooms':{},'codes':{}}
        result,review=select(data,library)
        self.assertEqual(result['users'],{'ok':example})
        self.assertEqual(result['publicProfiles'],{'ok':{'name':'Player','char':'ruby'}})
        self.assertEqual(set(result),{'users','publicProfiles','friendLinks'})
        self.assertEqual(len(review),len(updates))
    def test_auth_matching(self):
        keep={'users':{'ok':example}}
        users=[dict(localId='bad'),dict(localId='ok',customAttributes='{}',emailVerified=True)]
        self.assertEqual(auth_subset(keep,{'users':users}),{'users':[dict(localId='ok',emailVerified=True)]})
        for rows in ([],users[:1],users+users):
            with self.assertRaises(ValueError):
                auth_subset(keep,{'users':rows})
if __name__=='__main__':
    unittest.main()
