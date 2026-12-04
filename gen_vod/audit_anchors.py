#!/usr/bin/env python3
"""장면에 쓴 앵커 구절이 대본 문장 안에 실제로 있는지 AST로 검사."""
import json, re, esprima
from esprima import nodes as N

SRC = open('vod_scenes.js', encoding='utf-8').read()
AST = esprima.parseScript(SRC, {'loc': True})
S = json.load(open('scripts.json', encoding='utf-8'))
norm = lambda s: re.sub(r'[^0-9A-Za-z가-힣]', '', s)
problems, checked = [], [0]

def lit(n):
    return n.value if isinstance(n, N.Literal) and isinstance(n.value, str) else None

def cname(c):
    if isinstance(c, N.Identifier): return c.name
    if isinstance(c, (N.StaticMemberExpression, N.ComputedMemberExpression)) and isinstance(getattr(c,'property',None), N.Identifier): return c.property.name
    return None

def kids(n):
    for k, v in n.__dict__.items():
        if k in ('loc', 'range', 'type'): continue
        if isinstance(v, N.Node): yield v
        elif isinstance(v, list):
            for x in v:
                if isinstance(x, N.Node): yield x

def walk(n, cur_s=None, fn=None):
    if isinstance(n, N.FunctionDeclaration) and isinstance(n.id, N.Identifier) and n.id.name in ('scene1','scene2','scene3'):
        fn = n.id.name
    if isinstance(n, N.ObjectExpression):
        props = {}
        for p in n.properties:
            key = p.key.name if isinstance(p.key, N.Identifier) else getattr(p.key, 'value', None)
            props[key] = p.value
        if 'segs' in props and isinstance(props['segs'], N.ArrayExpression):
            for el in props['segs'].elements:
                if not isinstance(el, N.ObjectExpression): continue
                sp = {}
                for p in el.properties:
                    key = p.key.name if isinstance(p.key, N.Identifier) else getattr(p.key, 'value', None)
                    sp[key] = p.value
                sv = sp['s'].value if isinstance(sp.get('s'), N.Literal) else None
                if 'd' in sp: walk(sp['d'], sv, fn)
            for k, v in props.items():
                if k != 'segs': walk(v, cur_s, fn)
            return
    if isinstance(n, N.CallExpression):
        nm = cname(n.callee)
        args = n.arguments
        idx = {'k':1, 'h1':6, 'note':6, 'optCard':7}.get(nm)
        if idx is not None and idx < len(args):
            ph = lit(args[idx])
            if ph and cur_s is not None and fn:
                checked[0] += 1
                key = {'scene1':'q1','scene2':'q2','scene3':'q3'}[fn]
                if 0 <= cur_s < len(S[key]) and norm(ph) not in norm(S[key][cur_s]):
                    problems.append((fn, cur_s, ph, n.loc.start.line))
    for c in kids(n): walk(c, cur_s, fn)

for n in AST.body: walk(n)

print('checked phrases:', checked[0], '| problems:', len(problems))
for p in problems[:60]: print(p)
