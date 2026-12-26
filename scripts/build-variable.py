"""Append Korean practice exams 5–50. Keep every v1 slot and saved key intact.
Run with Python 3.11 from the repository. Inputs are the authored case table
and arithmetic exercises, never another course's bank or learner records.
"""
import ast
import collections
import json
import random
import re
from fractions import Fraction
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / 'dist'
CASES = ROOT / 'scripts' / 'variable-cases.txt'
MATH = ROOT / 'scripts' / 'variable-math.txt'
rng = random.Random(26261206)
old = json.loads((DIST / 'variable-v1.json').read_text())
assert len(old) == 10
seen = {item['q'] for row in old for item in row['questions']}
facts, rules = [], []
pool = collections.defaultdict(list)

def grammar(word, suffix):
    """Attach the right Korean particle to either alternative."""
    final = (ord(word[-1])-0xac00) % 28 if '가' <= word[-1] <= '힣' else None
    if final is not None:
        for a,b in [('으로','로'),('을','를'),('이','가'),('과','와'),('은','는')]:
            if suffix.startswith((a,b)) and (suffix.startswith((a+' ',b+' ',a+'.',b+'.')) or suffix in ('으로만','로만')):
                return (a if final and (a!='으로' or final!=8) else b)+suffix[len(a if suffix.startswith(a) else b):]
        if suffix in ('다.','이다.'):
            return '이다.' if final else '다.'
    return suffix

for row in CASES.read_text().splitlines():
    if row.startswith('@'):
        film=int(row[1:])-1
        continue
    prompt, expression, reason = row.split('|')
    left, choices, right = re.fullmatch(r'(.*?)\[(.*)\](.*)',expression).groups()
    yes, no=choices.split('/')
    good, bad = [left+x+grammar(x,right) for x in (yes,no)]
    blank = left+'(　)'+right
    # Avoid exposing the answer via a postposition that only fits one choice.
    for a,b in [('으로','로'),('을','를'),('이','가'),('은','는'),('와','과')]:
        if right.startswith((a+' ',b+' ')):
            blank=left+'(　)'+a+'('+b+')'+right[len(a if right.startswith(a) else b):]
            break
    if right in ('다.','이다.'): blank=left+'(　)이다.'
    ident=f'c{film+1:02}{len(pool[film])+1:02}'
    record=dict(film=film,id=ident,question=prompt,statements=[bad,good],
                e=reason,choices=[yes,no],blank=blank)
    pool[film].append(record)
    facts.append(record)

for row in MATH.read_text().splitlines():
    code,context,target,unit,formula,why=row.split('|')
    rules.append((int(code)-1,context,target,unit,formula.strip(),why))
assert (len(facts),len(rules))==(230,46)

def fmt(v):
    return f'{float(v):,.4f}'.rstrip('0').rstrip('.')

def calc(expr,d):
    """Small exact arithmetic grammar for the authored formula table."""
    def val(node):
        if isinstance(node,ast.Name):return Fraction(d[node.id])
        if isinstance(node,ast.Constant):return Fraction(node.value)
        if isinstance(node,ast.Call) and node.func.id=='max':return max(val(i) for i in node.args)
        if isinstance(node,ast.BinOp):
            x,y=val(node.left),val(node.right)
            if isinstance(node.op,ast.Add):return x+y
            if isinstance(node.op,ast.Sub):return x-y
            if isinstance(node.op,ast.Mult):return x*y
            if isinstance(node.op,ast.Div):return x/y
        raise ValueError(expr)
    return val(ast.parse(expr,mode='eval').body)

def make(film, q, options, key, explanation, cues, kind):
    assert q not in seen and key in options and len(set(options))==len(options),q
    seen.add(q)
    return dict(film=film,s=0 if film<7 else 1 if film<12 else 2,q=q,
                o=options,key=key,e=explanation,cues=cues,kind=kind)

def ox(film,q,truth,reason,cues,kind):
    return make(film,q,['O','X'],'O' if truth else 'X',reason,cues,kind)

math_seen=set()
def quantitative(m, tf, truth):
    film,context,target,unit,expr,why=rules[m]
    for _ in range(2000):
        n=rng.randint(4,94)
        a=rng.randint(22,98)*10
        b=rng.randint(1,18)*10
        c=rng.randint(18,103)*10
        u=rng.randint(2,65)*100
        p=rng.randint(95,154)*10
        if m==30:p=rng.randint(2,22)*100
        r=rng.randint(2,14)
        h=rng.randint(15,94)
        y=rng.randint(1,8)
        f=Fraction(rng.randint(1,9),10)
        rate=y+rng.randint(1,12)
        if 'rate-y)/r' in expr:
            rate=y+r
            r=rng.choice([2,4,5,8,10])
        d=dict(a=a,b=b,c=c,n=n,p=p,r=r,h=h,y=y,f=f,u=u,d=a-b,np=n*p,
               pp=p+b,ap=a+b,over=u*h//100+r,rate=rate,nr=n*r,
               uh=u*h//100,up=u*(100+r)//100)
        given=context.format(**{k:fmt(v) for k,v in d.items()})
        value=calc(expr,d)
        if given in math_seen or value<=0 or Fraction(fmt(value).replace(',',''))!=value:continue
        if 'over' in expr and d['over']>=u:continue
        if 'max' in expr and a==c:continue
        math_seen.add(given)
        break
    else: raise AssertionError(m)
    # Make wrong choices in the same units, with both under- and over-estimates.
    mult=10**max(0,len(fmt(value).replace(',','').partition('.')[2]))
    gap=max(1,int(value*mult*rng.choice([.05,.10,.15,.2])))
    step=Fraction(gap,mult)
    choices=[value+i*step for i in (-3,-2,-1,1,2,3) if value+i*step>0 and
             (unit!='%' or value+i*step<=100)]
    if len(choices)<3:choices.extend([value-Fraction(i,mult) for i in range(1,9) if value>Fraction(i,mult) and value-Fraction(i,mult) not in choices])
    key=fmt(value)+unit
    formula=re.sub('[a-z]+',lambda m:fmt(d[m[0]]) if m[0] in d else '큰 값',expr)
    formula=formula.replace('*',' × ').replace('/',' ÷ ').replace('+',' + ').replace('-',' − ')
    if m==2:formula=f"{n},000 ÷ 1,000 × {fmt(p)}"
    if m==4:formula=f"{fmt(n*p)} ÷ {n},000 × 1,000"
    if expr=='max(a,c)':formula=f'{fmt(a)}만 원과 {fmt(c)}만 원 중 큰 금액'

    reason=why+' '+formula+' = '+key+'.'
    marker=target+('은' if (ord(target[-1])-0xac00)%28 else '는')
    if tf:
        amount=key if truth else fmt(rng.choice(choices))+unit
        return ox(film,given+' '+marker+' '+amount+('다.' if unit in ('좌','%','%포인트') else '이다.'),truth,reason,['m'+str(m)],'calc-ox')
    alts=[fmt(i)+unit for i in rng.sample(choices,3)]
    return make(film,given+' '+marker+'?',[key]+alts,key,reason,['m'+str(m)],'calc')


# Interleave cases, then revisit each as a new exercise after 7–8 more exams.
offsets=[0,7,15,23,31,38]
def plan(items):
    return [[items[5*((r+step)%46)+j] for step in offsets for j in range(5)] for r in range(46)]
def cost(row):
    c=collections.Counter(t['film'] for t in row)
    return 12*(16-len(c))+sum(max(0,n-3)**2 for n in c.values())
rng.shuffle(facts)
# Deterministic swaps keep all topics represented and limit clustering.
scheduled=plan(facts)
affects=[[(i//5-d)%46 for d in offsets] for i in range(230)]
def row(r):
    return [facts[5*((r+step)%46)+j] for step in offsets for j in range(5)]
score=list(map(cost,scheduled))
for _ in range(7500):
    a,b=rng.sample(range(230),2)
    if facts[a]['film']==facts[b]['film']:continue
    changed=set(affects[a]+affects[b])
    facts[a],facts[b]=facts[b],facts[a]
    proposal={r:cost(row(r)) for r in changed}
    if sum(proposal.values())<=sum(score[r] for r in changed):
        for r,penalty in proposal.items(): score[r]=penalty
    else:facts[a],facts[b]=facts[b],facts[a]
    if not sum(score):break
scheduled=plan(facts)
pair_history=set()
def variant(v, case, peer, distractors, truth):
    def sentence(t,valid):return t['statements'][int(valid)]
    film=case['film']
    cues=[case['id']]
    if v in (0,3):
        return ox(film,sentence(case,v==0),v==0,case['e'],cues,'claim')
    if v==2:
        options=[sentence(case,True)]+[sentence(d,False) for d in distractors]
        return make(film,case['question'],options,options[0],case['e'],cues,'case')
    cues.append(peer['id'])
    expl='가. '+case['e']+'\n나. '+peer['e']
    if v==4:
        q='두 빈칸에 들어갈 말을 순서대로 고르세요.\n가. '+case['blank']+'\n나. '+peer['blank']
        options=[a+' / '+b for a in case['choices'] for b in peer['choices']]
        return make(film,q,options,options[0],expl,cues,'cloze')
    if v==1:
        tests=[('두 설명이 모두 맞다.',lambda a,b:a and b),
               ('두 설명 중 하나만 옳다.',lambda a,b:a!=b),
               ('(가)는 맞고 (나)는 틀리다.',lambda a,b:a and not b),
               ('두 설명이 모두 틀리다.',lambda a,b:not (a or b))]
        statement,test=rng.choice(tests)
        a,b=rng.choice([(x,y) for x in (0,1) for y in (0,1) if bool(test(x,y))==truth])
    else:
        a,b=rng.randrange(2),rng.randrange(2)
    both='가. '+sentence(case,a)+'\n나. '+sentence(peer,b)
    rationale='가 '+('○' if a else '×')+' · 나 '+('○' if b else '×')+'\n'+expl
    if v==1:
        return ox(film,'두 설명을 읽고 아래 판단이 옳으면 O, 틀리면 X를 고르세요.\n'+both+'\n판단 〉 '+statement,truth,rationale,cues,'pair-ox')
    variants=['가 ○ · 나 ○','가 ○ · 나 ×','가 × · 나 ○','가 × · 나 ×']
    return make(film,'두 설명의 옳고 그름을 바르게 표시한 것은?\n'+both,
                variants,variants[(1-a)*2+1-b],rationale,cues,'pair')

rounds=[]
last_extra=set()
for ri,anchors in enumerate(scheduled):
    selected={a['id'] for a in anchors}
    excluded={a['id'] for rr in [(ri+1)%46, (ri-1)%46] for a in scheduled[rr]} | last_extra
    used=set(selected)
    available=set(range(16))-{a['film'] for a in anchors}
    items=[]
    balance=[bool(i%2) for i in range(10)]
    rng.shuffle(balance)
    for pos,c in enumerate(anchors):
        v=pos//5
        ds=[];p=None
        if v in (1,4,5):
            def rank(other):
                return ((other['film'] not in available) if available else 0,
                        other['id'] in excluded,other['film']!=c['film'],rng.random())
            pair=lambda x:tuple(sorted((x['id'],c['id'])))
            p=min((x for x in facts if x['id'] not in used and pair(x) not in pair_history
                  and not (v==4 and x['choices']==c['choices'])),key=rank)
            pair_history.add(pair(p));used.add(p['id'])
            if p['film'] in available:
                c,p=p,c
                available.discard(c['film'])
        if v==2:
            local=[x for x in pool[c['film']] if x['id'] not in used]
            ds=rng.sample(local,3)
            used.update(x['id'] for x in ds)
        items.append(variant(v,c,p,ds,balance[pos-5] if v==1 else None))
    last_extra=used-selected
    for j in range(10):
        items.append(quantitative((ri+5*j)%46,j>=5,balance[j] if j>=5 else None))
    assert not available
    order=list(range(4))*5
    for item in items:
        if item['kind']=='pair' and item['o'].index(item['key']) in order:
            order.remove(item['o'].index(item['key']))
    rng.shuffle(order)
    for item in items:
        if len(item['o'])==4 and item['kind']!='pair':
            item['o'].remove(item['key'])
            rng.shuffle(item['o'])
            item['o'].insert(order.pop(),item['key'])
        item['a']=item['o'].index(item['key'])
    rng.shuffle(items)
    for n,item in enumerate(items,1):
        item['id']=f'VE{ri+5:02}-{n:02}'
        item['n']=n
    rounds.append(dict(round=ri+11,questions=items))
assert len(seen)==2160
dest=DIST/'variable-v2.json'
dest.write_text('[\n'+',\n'.join('{"round":%s,"questions":[\n'%d['round']+',\n'.join(json.dumps(q,ensure_ascii=False,separators=(',',':')) for q in d['questions'])+'\n]}' for d in rounds)+'\n]\n')
print('Added',len(rounds),'exams,',len(seen)-320,'questions',dest.stat().st_size,'bytes')
