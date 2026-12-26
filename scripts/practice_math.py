"""Worked examples in display units, using integral inputs and exact arithmetic."""
from random import Random
from fractions import Fraction as F
import json

def tasks(seed):
    g=Random(seed)
    a,b,c,d,e=g.sample(range(2,18),5)
    u=g.randint(23,87)
    p=g.randint(104,173)
    k=g.randint(2,9)
    t=g.randint(2,5)
    x,y=100*u,10*a
    # topic, target, unit, data, equation, hint
    return [
      (1,'합산 평가액','만 원',f'두 펀드에서 각각 {u}만 원과 {p}만 원을 보유하다가 첫 펀드에서 {a}만 원을 인출했다.',f'{u} + {p} - {a}','두 잔액을 더한 뒤 인출액을 한 번 빼세요.'),
      (1,'순자산 증가액','억 원',f'펀드 보유 자산이 {u}억 원 늘고 부채가 {c}억 원 줄었다.',f'{u} + {c}','자산 증가와 부채 감소는 모두 순자산을 늘립니다.'),
      (3,'인출 후 보증액','만 원',f'보증액 {x}만 원에서 인출한 금액만큼 보증액을 줄인다. 두 차례에 걸쳐 {y}만 원과 {p}만 원을 인출했다.',f'{x} - {y} - {p}','처음 보증액에서 두 번의 인출액을 각각 빼세요.'),
      (3,'추가 보증액','만 원',f'기본 보증액 외에 추가납입액의 {a*5}%를 보증 기준에 더한다. 추가납입액은 {x}만 원이다.',f'{x} * {a*5} / 100','추가로 낸 돈 중 약정 비율에 해당하는 금액만 구하세요.'),
      (4,'남은 보증 인출액','만 원',f'이번 해의 연간 보증 인출 한도는 {p}만 원이다. 지금까지 매달 {a}만 원씩 {t}회 인출했다.',f'{p} - {a} * {t}','연간 한도에서 이미 받은 금액의 합계를 빼세요.'),
      (4,'비용 증가액','만 원',f'보증 비용률이 기준액 {x}만 원의 연 {k/10:.1f}%에서 연 {(k+t)/10:.1f}%로 올랐다. 기준액은 일 년 내내 일정하다.',f'{x} * ({k+t} - {k}) / 1000','비용률의 차이를 기준액에 곱하세요.'),
      (5,'누적 투입액','만 원',f'매월 {u}만 원을 내고 매번 보장 비용 {a}만 원과 사업비 {b}만 원을 뺀다. 같은 조건으로 {k}회 납입했다.',f'({u} - {a} - {b}) * {k}','한 번에 투입되는 금액을 구한 뒤 납입 횟수를 곱하세요.'),
      (5,'공제 후 잔액','만 원',f'투입 전 {u+t}만 원 중 고정 비용 {t}만 원을 공제하고 나머지에서 {a}%를 추가로 뺀다.',f'{u} * (100 - {a}) / 100','먼저 정해진 금액을 빼고 남은 돈에 비율을 적용하세요.'),
      (6,'실제 회수 총액','만 원',f'과거에 {a}만 원과 {b}만 원을 인출했다. 이번에 대출 정산 후 해지환급금 {p}만 원을 받았다.',f'{a} + {b} + {p}','이미 인출한 돈과 최종 실수령액을 합하세요.'),
      (6,'추가 인출 여력','만 원',f'현재 적립액이 {p}만 원이고 인출 뒤 최소 {u}만 원을 남겨야 한다. 한 번 인출할 때 적립금에서 비용 {t}만 원도 빠진다. 다른 제한은 없다.',f'{p} - {u} - {t}','적립금에서 남겨야 하는 돈과 한 번의 비용을 먼저 떼어 놓으세요.'),
      (7,'연간 수령 합계','만 원',f'정액연금을 분기마다 {u}만 원씩 받고 연말에 별도 약정금 {a}만 원을 한 번 받는다.',f'{u} * 4 + {a}','한 해의 네 분기 수령액과 추가 급부를 합산하세요.'),
      (7,'월별 지급액','만 원',f'연금 재원 {u*k*12+a}만 원에서 준비 비용 {a}만 원을 뺀 뒤 {k}년 동안 매달 균등하게 지급한다. 이자는 없다.',f'({u*k*12+a} - {a}) / ({k} * 12)','준비 비용을 먼저 뺀 다음 전체 지급 개월 수로 나누세요.'),
      (8,'채권형 투입액','만 원',f'신규 투자금 {x}만 원 중 국내 주식형에 {a}%와 해외 주식형에 {b}%를 넣고 나머지는 채권형에 넣었다.',f'{x} * (100 - {a} - {b}) / 100','두 주식형 펀드의 비중을 뺀 나머지를 채권형에 배정하세요.'),
      (8,'목표 주식형 매수액','만 원',f'총액 {x}만 원의 주식형 비중을 {a}%에서 {a+b}%로 올린다. 총액과 가격은 변하지 않는다.',f'{x} * ({a+b} - {a}) / 100','목표 비중과 현재 비중의 차이에 전체 금액을 곱합니다.'),
      (8,'이전 후 평가액','만 원',f'주식형에서 {x}만 원의 {a}%를 채권형으로 옮겼다. 원래 채권형 잔액은 {u}만 원이다. 수수료는 없다.',f'{u} + {x} * {a} / 100','이전받는 펀드의 원래 금액에 이동액을 더합니다.'),
      (8,'변경 비용 합계','천 원',f'같은 해에 펀드 변경을 {a+t}회 했다. 첫 {t}회는 무료이고 이후 한 번당 {k}천 원을 낸다.',f'({a+t} - {t}) * {k}','무료 횟수를 제외한 변경에만 비용을 적용합니다.'),
      (8,'합산 보유 좌수','좌',f'첫 매입으로 {u*100}좌를 보유한다. 두 번째 매입에서 {k*p}원을 넣었다. 두 번째 가격은 천 좌당 {p}원이다.',f'{u*100} + {k*p} / {p} * 1000','새로 매입한 좌수를 기존 보유 좌수에 더하세요.'),
      (9,'비용 반영 수익률','%',f'시작 금액은 {x}만 원이다. 수익금 {u*(a+b)}만 원 중 비용 {u*b}만 원이 빠졌다. 다른 변동은 없다.',f'({u*(a+b)} - {u*b}) / {x} * 100','수익에서 비용을 뺀 금액을 처음 금액과 비교합니다.'),
      (9,'최종 회수액','만 원',f'{x}만 원이 {a}% 올랐다. 그 뒤 전부 해지하면서 {c}만 원을 공제했다.',f'{x} * (100 + {a}) / 100 - {c}','오른 가격을 먼저 계산하고 마지막 공제액을 빼세요.'),
      (9,'분배금 포함 이익','만 원',f'처음 평가액은 {p}만 원이었다. 현금 분배금 {a+b}만 원을 받고 평가액은 {p-b}만 원이 됐다.',f'{p-b} + {a+b} - {p}','분배금을 포함한 최종 가치에서 처음 금액을 빼세요.'),
      (9,'입출금 차감 손익','만 원',f'기초 잔액 {u}만 원에 {a}만 원을 추가하고 {b}만 원을 인출했다. 기말 잔액은 {p}만 원이다.',f'{p} - {u} - {a} + {b}','기말 잔액에서 원금과 추가납입은 빼고 인출은 되돌려 더합니다.'),
      (9,'재투자 후 잔액','만 원',f'{x}만 원을 넣어 첫해 {a}%와 이듬해 {b}%의 이익을 봤다. 중간 인출은 없다.',f'{x} * (100 + {a}) * (100 + {b}) / 10000','첫해의 원리금 전체에 두 번째 해의 수익률을 적용합니다.'),
      (10,'회당 이자','만 원',f'액면 {x*2}만 원, 연 표면금리 {k}%인 채권이 이자를 반년마다 균등하게 준다.',f'{x*2} * {k} / 100 / 2','일 년 이자 총액을 두 번에 똑같이 나눠 지급합니다.'),
      (10,'보유 기간 이익','만 원',f'채권을 {p}만 원에 사서 {p+a}만 원에 팔았다. 이자를 {k}만 원씩 {t}번 받았다. 비용은 없다.',f'{p+a} - {p} + {k} * {t}','채권을 판 차익에 보유 중 받은 이자를 더하세요.'),
      (10,'발행가 대비 차익','만 원',f'액면 {x}만 원인 채권을 액면의 {100-a}%에 사서 액면 전액을 받는다. 이자는 제외한다.',f'{x} * (100 - {100-a}) / 100','액면에서 매입에 사용한 비율을 제외한 부분이 차익입니다.'),
      (10,'예상 평가손실','만 원',f'수정 듀레이션 {t}년, 채권 평가액 {x}만 원이다. 금리가 {k/10:.1f}%포인트 올랐다. 일차 근사를 사용한다.',f'{x} * {t} * {k} / 1000','평가액에 수정 듀레이션과 소수로 바꾼 금리 상승 폭을 곱하세요.'),
      (10,'연간 이자 차이','만 원',f'액면이 각각 {x}만 원인 두 채권의 연 표면금리는 {a+k}%와 {k}%다.',f'{x} * ({a+k} - {k}) / 100','같은 액면금액에 두 표면금리의 차이를 적용합니다.'),
      (11,'환전 후 실수령액','원',f'{u}달러를 달러당 {p*10}원에 환전한다. 수수료 {a*100}원을 한 번 뺀다.',f'{u} * {p*10} - {a*100}','보유 달러를 원화로 환산하고 원화 수수료를 차감합니다.'),
      (11,'환율 하락 손실','원',f'{u}달러를 그대로 보유한 동안 환율이 달러당 {p*10}원에서 {p*10-a*10}원으로 하락했다. 헤지는 없다.',f'{u} * ({p*10} - {p*10-a*10})','달러당 하락한 원화 금액에 보유 달러 수를 곱하세요.'),
      (11,'인상 뒤 생활비','만 원',f'현재 연간 생활비 {x}만 원과 같은 구매력이 필요하다. 물가가 {k}% 올랐다.',f'{x} * (100 + {k}) / 100','이전 지출액을 물가가 오른 비율만큼 늘리세요.'),
      (11,'헤지 후 순이익','만 원',f'원화 환산 기준 주식 이익은 {u}만 원이고 헤지 거래 이익은 {a}만 원이다. 헤지 비용은 {t}만 원이다.',f'{u} + {a} - {t}','따로 계산한 투자 이익과 헤지 이익을 합한 뒤 비용을 뺍니다.'),
      (12,'가중 수익률','%',f'처음 자산의 {k*10}%는 수익률 {a}%인 펀드에, 나머지는 수익률 {b}%인 펀드에 있었다.',f'({k} * {a} + {10-k} * {b}) / 10','각 수익률에 해당 투자 비중을 곱해서 더합니다.'),
      (12,'지수 대비 초과폭','%포인트',f'비교지수는 {a+b}% 하락했고 펀드는 {b}% 하락했다.',f'{a+b} - {b}','두 수익률이 모두 음수인 경우에는 덜 하락한 쪽이 앞섭니다.'),
      (12,'현금 배정액','만 원',f'총자산 {x}만 원 중 두 펀드에 각각 {a}%와 {b}%를 넣었다. 남은 자산은 모두 현금이다.',f'{x} * (100 - {a} - {b}) / 100','전체 비중에서 펀드 두 개의 합산 비중을 빼면 현금 비중이 나옵니다.'),
      (12,'고점 대비 낙폭','%',f'평가액이 고점 {x}만 원에서 {u*(100-a)}만 원으로 떨어진 뒤 일부 회복했다. 가장 낮은 평가액은 {u*(100-a)}만 원이었다.',f'({x} - {u*(100-a)}) / {x} * 100','가장 많이 하락한 시점의 손실을 고점 평가액으로 나눕니다.'),
      (12,'분산 투자 손익','만 원',f'한 자산에서 {u}만 원 이익, 다른 자산에서 {a}만 원 손실이 났다. 공통 비용은 {k}만 원이다.',f'{u} - {a} - {k}','두 자산의 이익과 손실을 상계하고 공통 비용을 뺍니다.'),
    ]
import ast
import re

def evaluate(expr):
    def visit(n):
        if isinstance(n,ast.Constant) and type(n.value) is int:return F(n.value)
        if isinstance(n,ast.BinOp):
            a,b=visit(n.left),visit(n.right)
            if isinstance(n.op,ast.Add):return a+b
            if isinstance(n.op,ast.Sub):return a-b
            if isinstance(n.op,ast.Mult):return a*b
            if isinstance(n.op,ast.Div):return a/b
        raise ValueError(expr)
    return visit(ast.parse(expr,mode='eval').body)

def fmt(n):
    s=f"{float(n):,.3f}".rstrip('0').rstrip('.')
    assert F(s.replace(',',''))==n
    return s

def reading(x):
    whole,_,rest=fmt(x).replace(',','').partition('.')
    digit='영일이삼사오육칠팔구'
    def read(n):
        if n==0:return '영'
        if n>=10000:return (read(n//10000) if n>=20000 else '')+'만'+(read(n%10000) if n%10000 else '')
        return ''.join(('' if e==1 and i else digit[e])+' 십백천'[i].strip() for i,e in reversed(list(enumerate(map(int,str(n)[::-1])))) if e)
    return read(int(whole))+(' 점 '+ ' '.join(digit[int(i)] for i in rest) if rest else '')

def generate():
    voice={}
    pools=[[],[]]
    answers=set()
    seen=set()
    g=Random(18820)
    for s in [0,1]:
        for j in range(142*(s+1)):
            i=12*s+j%(12*(s+1))
            for trial in range(3000):
                topic,label,unit,prompt,form,hint=tasks(g.getrandbits(32))[i]
                amount=evaluate(form)
                if amount<=0 or prompt in seen or (i,amount) in answers:continue
                if i==6 and evaluate(form.split(' * ')[0])<5:continue
                answers.add((i,amount))
                seen.add(prompt)
                break
            else:raise AssertionError(i)
            qid='f'+str(i)
            voice[qid]=hint
            idx='z'+str(len(pools[s])+1+s*142)
            readunit=unit.replace('%','퍼센트').replace('만 원','만원').replace('천 원','천원')
            speech='계산 결과는 '+reading(amount)+(' ' if unit.startswith('%') else '')+readunit+('입니다.')
            # Reuse only individual spoken numbers. A complete lesson has a unique ordered cue list.
            if speech in voice.values():idx=next(k for k,v in voice.items() if v==speech)
            else:voice[idx]=speech
            key=fmt(amount)+unit
            text=re.sub(r'\d+',lambda m:fmt(int(m[0])),form).replace('*','×').replace('/','÷').replace('-','−')
            pools[s].append(dict(film=topic-1,s=s,label=label,prompt=prompt,amount=amount,unit=unit,
                formula=text,hint=hint,solution=key,cues=[qid,idx],kind='worked',model=i))
    return pools,voice

if __name__=='__main__':
    from pathlib import Path
    pools,voice=generate()
    print([len(p) for p in pools],len(voice))
    Path('work/v3/math.json').write_text(json.dumps(voice,ensure_ascii=False,indent=1))
