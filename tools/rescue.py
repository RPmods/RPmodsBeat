"""Offline only. Work on a private copy, never on a production database."""
import argparse
import subprocess
import json
import os
import re
from pathlib import Path

def require(ok, reason):
    if not ok:
        raise ValueError(reason)

def number(n, ceiling=1_000_000):
    return type(n) is int and 0 <= n <= ceiling

def mapping(m, limit=256):
    return type(m) is dict and len(m) <= limit and all(
        re.fullmatch(r'[a-zA-Z0-9_:-]{1,100}', k) and k not in ('__proto__','constructor','prototype') for k in m)

def audit(row, library):
    require(mapping(row) and row.keys() <= {'updatedAt','profile','redemptions'} and number(row.get('updatedAt'), 10**13), 'registro inesperado')
    a = row.get('profile')
    require(type(a) is dict, 'sin perfil')
    require(number(a.get('coins'),250000) and number(a.get('tickets'),2000)
            and number(a.get('matches')) and number(a.get('wins')) and a['wins'] <= a['matches'], 'saldo o victorias incoherentes')
    require(mapping(a) and a.keys() <= set('name char chartVersion coins tickets matches wins renameCount owned best history gachaHistory looks rpbGacha rpbProgress synthDuelReward'.split()), 'campos desconocidos')
    require(a.get('chartVersion') == 5, 'versión ausente o anterior, comprobar en Auth')
    require(isinstance(a.get('name'), str) and re.fullmatch(r'[\w .-]{1,24}',a['name']) and a['name'].strip() and a.get('char') in library['characters'], 'identidad')
    require(number(a.get('renameCount',0),1000) and number(a.get('synthDuelReward',0),100), 'contador')
    items = {i['id'] for i in library['catalog']}
    owned = a.get('owned',[])
    require(type(owned) is list and len(owned)==len(set(owned)) and set(owned)<=items, 'inventario')
    used = row.get('redemptions',{})
    require(mapping(used) and all(number(n,1) and n==1 for n in used.values()), 'canjes')
    best = a.get('best',{})
    require(mapping(best,150) and all(number(v,13000) for v in best.values()),'récord')
    looks = a.get('looks',{})
    require(mapping(looks) and looks.keys() <= set(library['characters']),'artistas')
    for look in looks.values():
        require(mapping(look) and look.keys() <= set('cosmeticVersion hair eyes cloth outfit accessory'.split()) and all(
          v==2 if k=='cosmeticVersion' else type(v) is str and re.fullmatch('[a-z0-9-]{1,40}',v) for k,v in look.items()), 'vestuario')
    g = a.get('rpbGacha',{})
    require(mapping(g) and g.keys() <= {'pity','shards'} and number(g.get('shards',0),50000) and mapping(g.get('pity',{}),12), 'gacha')
    for roll in g.get('pity',{}).values():
        require(mapping(roll) and roll.keys() <= {'exotic','epic','since','guaranteed'} and
                type(roll.get('guaranteed',False)) is bool and all(number(roll.get(k,0),n) for k,n in [('exotic',79),('epic',9),('since',119)]),'garantía')
    progress = a.get('rpbProgress',{})
    require(mapping(progress) and progress.keys() <= {'claimed','processed','progress','xp','seasonXP','shards'}, 'progreso')
    for k,v in progress.items():
        if k in ('claimed','processed','progress'):
            limit={'progress':200,'claimed':512,'processed':100}[k]
            require(mapping(v,limit) and all(number(x) if k=='progress' else x is True for x in v.values()), 'misiones')
        else:
            require(number(v,10000000),'experiencia')
    for section,limit,fields in [('history',30,'acc route bot result mode assisted diff reward score skillUses song'),('gachaHistory',20,'rarity time duplicate name shards id')]:
        entries = a.get(section,[])
        require(type(entries) is list and len(entries)<=limit,'historial')
        for h in entries:
            require(mapping(h) and h.keys() <= set(fields.split()) and all(
                (isinstance(x,str) and len(x)<=80 and not re.search(r'[<>\x00-\x1f]',x)) or number(x,13000) or type(x) is bool for x in h.values()), 'datos en historial')
            if section=='history':
                require(number(h.get('score'),13000) and number(h.get('acc'),100) and h.get('song') in library['duration'] and h.get('diff') in ['easy','normal','hard'],'partida')
            else:
                require(h.get('id') in items|{'bc-five','bc-ten','es-two','es-five','bcr-one'} and type(h.get('duplicate',False)) is bool,'premio')
    require(len(json.dumps(row)) <= 65536,'tamaño')

def select(data,library):
    users,public,review,links = {},{},{},{}
    for uid,row in data['users'].items():
        try:
            require(re.fullmatch('[a-zA-Z0-9_-]{1,128}',uid) and uid not in ['__proto__','constructor','prototype'],'uid')
            audit(row,library)
        except (KeyError,ValueError,TypeError) as e:
            review[uid]=str(e) if type(e) is ValueError else 'tipo inesperado'
            continue
        users[uid]=row
        if uid in data.get('publicProfiles',{}):
            public[uid]={k:row['profile'][k] for k in ('name','char')}
    friends=data.get('friendLinks',{})
    if not isinstance(friends,dict):
        friends={}
    def accepted(uid,other):
        edges=friends.get(uid)
        edge=edges.get(other) if isinstance(edges,dict) else None
        return isinstance(edge,dict) and edge.get('status')=='accepted' and number(edge.get('createdAt'),10**13)
    for uid in users:
        if not isinstance(friends.get(uid),dict):
            continue
        for other,edge in friends.get(uid,{}).items():
            if other in users and other!=uid and accepted(uid,other) and accepted(other,uid):
                links.setdefault(uid,{})[other]={'createdAt':edge['createdAt'],'status':'accepted'}
    return {'users':users,'publicProfiles':public,'friendLinks':links},review

def auth_subset(candidates,auth):
    keep=set(candidates['users'])
    rows=[a for a in auth['users'] if a.get('localId') in keep]
    require(keep and len(rows)==len(keep) and {a['localId'] for a in rows}==keep,'Faltan UID o hay duplicados en Auth. Conciliar antes de importar.')
    fields={'localId','email','emailVerified','passwordHash','salt','disabled','displayName',
            'photoUrl','createdAt','lastSignedInAt','providerUserInfo','phoneNumber'}
    return {'users':[{k:v for k,v in row.items() if k in fields} for row in rows]}

def review_access(candidates,auth,review):
    # A matching UID does not establish ownership or preserve anonymous sessions.
    matched=auth_subset(candidates,auth)
    originals={row['localId']:row for row in auth['users'] if row.get('localId') in candidates['users']}
    for account in matched['users']:
        uid=account['localId']
        if account.get('disabled'):
            review[uid]='cuenta deshabilitada'
        elif originals[uid].get('mfaInfo') or originals[uid].get('mfaEnrollment'):
            review[uid]='revisar segundo factor'
        elif not all(isinstance(account.get(k),str) and account[k].strip() for k in ('email','passwordHash','salt')):
            review[uid]='sin acceso por contraseña migrable'
        elif account.get('emailVerified') is not True:
            review[uid]='correo sin verificar'
        elif account.get('phoneNumber') or any(p.get('providerId')!='password' for p in account.get('providerUserInfo',[])):
            review[uid]='revisar proveedores adicionales'
    # Rebuild both directions of the social graph after applying the filter.
    keep=candidates['users'].keys()-review.keys()
    for section in ('users','publicProfiles','friendLinks'):
        candidates[section]={k:v for k,v in candidates[section].items() if k in keep}
    for uid,edges in list(candidates['friendLinks'].items()):
        edges={k:v for k,v in edges.items() if k in keep}
        if edges:
            candidates['friendLinks'][uid]=edges
        else:
            del candidates['friendLinks'][uid]

def main():
    cli=argparse.ArgumentParser()
    cli.add_argument('database',type=Path)
    cli.add_argument('output',type=Path)
    cli.add_argument('--auth',type=Path,help='Exportación JSON de Authentication, en equipo de confianza')
    args=cli.parse_args()
    load=lambda f:json.loads(f.read_text(encoding='utf8'))
    base=Path(__file__).resolve().parents[1]
    require(not args.output.resolve().is_relative_to(base),'La salida privada debe quedar fuera del repositorio')
    candidates,review=select(load(args.database),json.loads(subprocess.check_output(['node',str(base/'tools/rescue-catalog.mjs')])))
    outputs={'candidatos.json':candidates,'revision.json':review}
    if args.auth:
        auth=load(args.auth)
        if candidates['users']:
            review_access(candidates,auth,review)
        if candidates['users']:
            outputs['auth-filtrado.json']=auth_subset(candidates,auth)
    if not candidates['users']:
        del outputs['candidatos.json']
    os.umask(0o077)
    args.output.mkdir(mode=0o700)
    for f,data in outputs.items():
        with (args.output/f).open('x',encoding='utf8') as out:
            json.dump(data,out,ensure_ascii=False,indent=2)
    print(len(candidates['users']),'candidatos,',len(review),'en revisión')
if __name__=='__main__':
    main()
