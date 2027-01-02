import json
import subprocess
import unittest
from pathlib import Path
from rescue import select,auth_subset,review_access

library=json.loads(subprocess.check_output(['node',str(Path(__file__).with_name('rescue-catalog.mjs'))]))
example={'profile':dict(name='Player',char='ruby',matches=3,wins=1,coins=100,tickets=12,chartVersion=5),'updatedAt':12345}

class Rescue(unittest.TestCase):
    def test_review_does_not_publish_pending_identities(self):
        edge=dict(status='accepted',createdAt=1)
        ids=['ready','guest','disabled','unverified','missing','linked','mfa']
        rows={k:example for k in ids}
        data=dict(users=rows,publicProfiles=rows,friendLinks={k:{'ready':edge,'guest':edge} for k in ids})
        result,review=select(data,library)
        base=dict(email='test@example.invalid',emailVerified=True,passwordHash='stub',salt='stub')
        accounts={'users':[dict(base,localId='ready',accessToken='never'),
            dict(localId='guest'),dict(base,localId='disabled',disabled=True),
            dict(base,localId='unverified',emailVerified=False),dict(base,localId='missing',salt=''),
            dict(base,localId='linked',providerUserInfo=[dict(providerId='google.com')]),
            dict(base,localId='mfa',mfaInfo=[{'mfaEnrollmentId':'test'}])]}
        review_access(result,accounts,review)
        self.assertEqual(set(review),set(ids[1:]))
        self.assertEqual(result['users'],{'ready':example})
        self.assertEqual(set(result['publicProfiles']),{'ready'})
        self.assertFalse(result['friendLinks'])
        self.assertEqual(auth_subset(result,accounts)['users'],[dict(base,localId='ready')])
        self.assertEqual(len(data['users']),len(ids))
    def test_malformed_social_links_and_lossy_overflow(self):
        data=dict(users={'a':example,'b':example},friendLinks={'a':{'b':None},'b':[]})
        for k,section in [('c',dict(best={str(i):10 for i in range(151)})),
                          ('d',dict(rpbProgress={'processed':{str(i):True for i in range(101)}}))]:
            data['users'][k]=dict(example,profile={**example['profile'],**section})
        result,review=select(data,library)
        self.assertFalse(result['friendLinks'])
        self.assertEqual(set(review),{'c','d'})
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
