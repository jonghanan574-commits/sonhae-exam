"""Deterministic, append-only learning and OX rounds for the Korean app."""
from collections import Counter,defaultdict
import json,random
from pathlib import Path
from practice_math import fmt,generate,F

root=Path(__file__).resolve().parents[1]
dist=root/'dist'
source=root/'scripts'/'variable-practice.txt'
rng=random.Random(271902)
facts={}
areas=defaultdict(list)
groups=defaultdict(list)
for line in source.read_text().splitlines():
    if line.startswith('@'):
        film=int(line[1:])-1
        continue
    title,prompt,good,bad,explain=line.split('|')
    s=0 if film<7 else 1 if film<12 else 2
    code=f'{film+1:02}{len(groups[film])+1:02}'
    facts[code]={'title':title,'prompt':prompt,'good':good,'bad':bad,'why':explain}
    groups[film].append(code)
    areas[s].append(code)
assert [len(areas[i]) for i in range(3)]==[70,50,64]

alternatives={}
for line in (root/'scripts'/'practice-options.txt').read_text().splitlines():
    if line.startswith('@'):
        group=int(line[1:]);index=0;continue
    index+=1
    code=f'{group:02}{index:02}'
    alternatives[code]=line.split('|')
    assert len({*alternatives[code],facts[code]['good'],facts[code]['bad']})==4,code
assert alternatives.keys()==facts.keys()

sets=[]
used=set()
hist=Counter()
recent=set()
single=set()
pools,voice=generate()
sign=lambda b:'○' if b else '×'
marks='가나다'
def matrix(a,b):
    return '가 '+sign(a)+' · 나 '+sign(b)
def calc(s,ox,truth):
    card=pools[s].pop(0)
    label=card['label']
    amount=card.pop('amount')
    unit=card.pop('unit')
    key=card['solution']
    denom=10**len(fmt(amount).partition('.')[2])
    delta=F(max(1,int(amount*denom)//rng.choice([4,5,7,10])),denom)
    alts=[fmt(amount+i*delta)+unit for i in [-3,-2,-1,1,2,3,4] if amount+i*delta>0
          and (not unit.startswith('%') or amount+i*delta<=100) and
          (not unit=='좌' or (amount+i*delta)%100==0)]
    if len(alts)<3:alts=[fmt(amount+i*(100 if unit=='좌' else 1))+unit for i in range(1,5)]
    if ox:
        claim=key if truth else rng.choice(alts)
        q=card['prompt']+'\n'+label+('은 ' if (ord(label[-1])-44032)%28 else '는 ')+claim+('다.' if unit in ('%','%포인트','좌') else '이다.')
        options=['O','X'];answer='O' if truth else 'X'
    else:
        q=card['prompt']+' '+label+('은?' if (ord(label[-1])-44032)%28 else '는?')
        options=[key]+rng.sample(alts,3)
        answer=key
    return dict(**card,q=q,o=options,key=answer,e=card['hint']+'\n'+card['formula']+' = '+key+'.')

def build(s,kind,truth=None):
    size=1 if kind in ('solo','judge') else 3 if kind in ('which','count') else 2
    available=[k for k in areas[s] if k not in blocked and (size>1 or (kind,k) not in single)]
    if not available and size==1:
        return build(s,'cross' if truth is not None else 'book',truth)
    for attempt in range(300):
        seq=[]
        for pos in range(size):
            def rank(k):
                return (0 if (pos or any(int(t[:2])==int(k[:2]) for t in missing)) else 1,
                        (0 if k[:2]==seq[0][:2] else 1) if pos and attempt<24 else 0,
                        (k in recent)+hist[k]*.25+rng.random()*(1+attempt*.5))
            options=[k for k in available if k not in seq and all(facts[z]['title']!=facts[k]['title'] for z in seq)]
            seq.append(min(options,key=rank))
        if tuple(sorted(seq)) in used and size>1:continue
        if size==2 and facts[seq[0]]['good']==facts[seq[1]]['good']:continue
        break
    else:raise AssertionError((s,kind,seq))
    if size==1:single.add((kind,seq[0]))
    else:used.add(tuple(sorted(seq)))
    blocked.update(seq)
    hist.update(seq)
    missing.difference_update(k for k in list(missing) if k[:2]==seq[0][:2])
    cs=[facts[k] for k in seq]
    a=cs[0]
    film=int(seq[0][:2])-1
    flags=[]
    if kind=='solo':
        q=a['prompt']
        answer=a['good']
        choices=[answer,a['bad'],*alternatives[seq[0]]]
    elif kind=='book':
        b=cs[1]
        q='가와 나에 대한 바른 답을 순서대로 고르세요.\n가. '+a['prompt']+'\n나. '+b['prompt']
        choices=[x+' / '+y for x in (a['good'],a['bad']) for y in (b['good'],b['bad'])]
        answer=choices[0]
    elif kind=='judge':
        flags=[truth]
        q='다음 답변이 적절하면 O, 부적절하면 X를 고르세요.\n'+a['prompt']+'\n답변  〈'+a['good' if truth else 'bad']+'〉'
        answer='O' if truth else 'X';choices=['O','X']
    else:
        def rows(values):
            return '\n'.join(marks[i]+'. '+v['prompt']+' 〈'+v['good' if values[i] else 'bad']+'〉' for i,v in enumerate(cs))
        flags=rng.choices([True,False],k=size)
        if kind=='check':
            choices=[matrix(x,y) for x in (True,False) for y in (True,False)]
            q='각 괄호 안의 답변이 적절한지 판단하세요.\n'+rows(flags)
            answer=matrix(*flags)
        elif kind=='cross':
            tests=[('적절한 답변은 하나뿐이다.',lambda x,y:x!=y),
                   ('두 답변 모두 적절하다.',lambda x,y:x and y),
                   ('가의 답변만 고쳐야 한다.',lambda x,y:not x and y),
                   ('나의 답변만 고쳐야 한다.',lambda x,y:x and not y),
                   ('두 답변 모두 수정해야 한다.',lambda x,y:not x and not y)]
            claim,test=rng.choice(tests)
            flags=rng.choice([[x,y] for x in (True,False) for y in (True,False) if test(x,y)==truth])
            q='마지막 판단이 맞으면 O, 틀리면 X를 고르세요.\n'+rows(flags)+'\n판단  〉 '+claim
            answer='O' if truth else 'X';choices=['O','X']
        elif kind=='which':
            make=lambda bits:' · '.join(marks[i] for i in range(3) if bits & 1<<i)
            right=rng.randint(1,7)
            flags=[bool(right & 1<<i) for i in range(3)]
            q='괄호 안의 답변이 적절한 사례를 모두 고른 것은?\n'+rows(flags)
            answer=make(right)
            choices=[answer]+rng.sample([make(x) for x in range(1,8) if x!=right],3)
        elif kind=='count':
            number=rng.randrange(4)
            flags=[i<number for i in range(3)];rng.shuffle(flags)
            q='괄호 안의 답변 중 적절한 것은 모두 몇 개인가?\n'+rows(flags)
            choices=['0개','1개','2개','3개'];answer=choices[number]
        else:raise ValueError(kind)
    def explain(i,f):
        tag=marks[i]+'. ' if size>1 else ''
        if flags:tag+=sign(flags[i])+' '
        return tag+f['good']+'\n'+f['why']
    return dict(film=film,s=s,kind=kind,q=q,o=choices,key=answer,
        e='\n'.join(explain(i,f) for i,f in enumerate(cs)),story=seq,marks=flags,cues=['w'+k for k in seq])

base=[*json.loads((dist/'variable-v1.json').read_text()),*json.loads((dist/'variable-v2.json').read_text())]
seen={q['q'] for r in base for q in r['questions']}
# Keep the original 56 storage slots, including the first 50 timed mocks.
for ox in [False,True]:
    totals=[6,5,6] if ox else [12,9,13]
    for r in range(46 if ox else 48):
        blocked=set()
        items=[]
        truths=[True,False]*10
        rng.shuffle(truths)
        for s,n in enumerate(totals):
            if s<2:
                for j in range((s+1)*(1 if ox else 2)):
                    items.append(calc(s,ox,truths.pop() if ox else None))
            # All three domains stay separate, even in comparison problems.
            solo=2 if (s==2 or s==0) and r<18 else 1
            if ox:solo=2 if r<6 else 1
            kinds=['judge' if ox else 'solo']*solo
            kinds+=['cross' if ox else ['book','check','book','which','check','count'][(r+j)%6] for j in range(n-solo)]
            missing=set(areas[s])
            for kind in kinds:items.append(build(s,kind,truths.pop() if ox else None))
        assert len(items)==(20 if ox else 40)
        recent=blocked
        positions=list(range(4))*10
        rng.shuffle(positions)
        rng.shuffle(items)
        idx=len(sets)+57
        for n,q in enumerate(items,1):
            if not ox:
                q['o'].remove(q['key'])
                rng.shuffle(q['o'])
                q['o'].insert(positions.pop(),q['key'])
            q.update(id=('VX' if ox else 'VM')+f'{r+(5 if ox else 3):02}-{n:02}',n=n,a=q['o'].index(q['key']))
            assert len(set(q['o']))==len(q['o']) and q['q'] not in seen,q
            seen.add(q['q'])
        sets.append(dict(round=idx,questions=items))
assert len(sets)==94 and len(seen)==5000 and not any(pools)
def compact(o):
    return json.dumps(o,ensure_ascii=False,separators=(',',':'))
(dist/'variable-v3.json').write_text('[\n'+',\n'.join('{"round":%d,"questions":[\n'%row['round']+',\n'.join(compact(q) for q in row['questions'])+'\n]}' for row in sets)+'\n]\n')
(dist/'variable-stories-v3.js').write_text('export const stories={\n'+',\n'.join(compact(k)+':'+compact(v) for k,v in facts.items())+'\n};\n')
print('added',Counter(q['kind'] for row in sets for q in row['questions']),len(seen),'total')
