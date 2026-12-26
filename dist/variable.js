/* 한국 변액보험 판매자격시험. 문항 ID와 세트 순서는 저장 데이터의 일부다. */
window.VariableExam = (() => {
  const byId = id => document.getElementById(id);
  const areas = ["구조·상품","투자·계산","판매·윤리"];
  // 1–56 are existing persisted slots. Append new exercises without renumbering exams.
  const seq=(start,n)=>Array.from({length:n},(_,i)=>start+i);
  const sections={1:[1,2,...seq(57,48)],3:[3,4,5,6,...seq(105,46)],7:seq(7,50)};
  const ordered=Object.values(sections).flat();
  const bands=[1,3,7], titles=["4지선다","핵심 OX","실전"];
  const isExam=r=>r>=7&&r<=56;
  const isOx=r=>(r>=3&&r<=6)||r>=105;
  const start=r=>isExam(r)?7:isOx(r)?3:1;
  const count=r=>isOx(r)?20:40;
  const number=r=>sections[start(r)].indexOf(+r)+1;
  const label=r=>(isExam(r)?"실전 ":isOx(r)?"OX ":"학습 ")+number(r)+"회";
  const roundsCount=ordered.length, examCount=sections[7].length;
  const questionCount=ordered.reduce((sum,r)=>sum+count(r),0);
  const rule = "40문항 × 2.5점 · 70점 이상 합격";
  const timeLabel = type => type==="PBT"?"PBT 70분(안내 포함)":"IBT 60분";
  const valid = rounds => {
    if(!Array.isArray(rounds)||rounds.length!==roundsCount||!rounds.every((d,i)=>
      d.round===i+1 && d.questions.length===count(d.round) && d.questions.every((q,j)=>
        q.id.startsWith("V") && Number.isInteger(q.film) && q.film>=0 && q.film<16 && (d.round<=10 || (Array.isArray(q.cues) && q.cues.length>0)) && q.n===j+1 && q.o[q.a]===q.key && q.e && areas[q.s] &&
        (isOx(d.round)?q.o.length===2:isExam(d.round)?[2,4].includes(q.o.length):q.o.length===4))))
      throw Error("변액보험 문제 파일을 확인하세요");
    return rounds;
  };
  function grid(band) {
    const exam=band===7;
    byId("variableType").hidden=!exam;
    byId("variableBar").querySelectorAll("[data-vband]").forEach(b=>b.setAttribute("aria-pressed",String(+b.dataset.vband===band)));
    byId("vNotice").textContent=exam?"OX 20 + 4지선다 20은 자체 연습 구성입니다. 시작한 회차의 제한 시간은 바뀌지 않아요.":"학습 · OX는 즉시 해설, 실전은 제출 후 채점해요.";
    byId("examCount").textContent=rule;
    byId("gridTitle").textContent=titles[bands.indexOf(band)]+" · "+sections[band].length+"회";
    byId("gridSub").textContent=exam?"28개부터 합격":"회당 "+count(band)+"문항";
  }
  function result(r,s,g,filter) {
    const exam=isExam(r), part=filter!=="all", score=exam?s.sPts:g.rate;
    byId("resTitle").textContent="변액보험 "+label(r)+" 결과";
    byId("resMode").textContent=exam?timeLabel(s.format):part?areas[filter]:"연습";
    let h='<div class="res-top"><div class="res-score">'+score+'<small>'+(exam?" / 100":"%")+'</small></div>'+
      '<div class="res-verdict '+(g.pass?'pass':'fail')+'">'+(exam?(g.pass?"합격":"불합격"):"연습 정답률")+'</div>'+
      '<div class="res-meta">정답 '+g.right+' / '+g.size+' · 미응답 '+(g.size-g.n)+(exam?'<br>'+rule+(s.timeout?' · 시간 종료':''):'')+'</div></div>';
    if(!part && s.subjCnt){
      h+='<div class="res-card">'+s.subjCnt.map(([right,n],i)=>
        '<div class="res-row"><span class="nm">'+areas[i]+'</span><span class="tr"><i style="width:'+(n?right*100/n:0)+'%"></i></span><span class="sc">'+right+' / '+n+'</span></div>').join("")+'</div>';
    }
    if(exam && score<70)h+='<div class="res-note">정답 '+(28-g.right)+'개를 더 맞히면 합격선에 도달해요.</div>';
    return h;
  }
  function stats(rounds,rs,t) {
    const tests=rounds.filter(isExam);
    const passed=tests.filter(r=>rs(r).sPts>=70);
    const avg=tests.length?+(tests.reduce((v,r)=>v+rs(r).sPts,0)/tests.length).toFixed(2):"–";
    return '<div class="bigcard"><div class="lb">변액보험 · 푼 문제 '+t.answered+' / '+questionCount.toLocaleString('ko-KR')+'</div><div class="row"><div class="big">'+passed.length+
      '<small>회</small></div><div class="cap">실전 합격 · 70점 이상</div></div><div class="bgrid">'+
      [['실전 응시',tests.length+'회'],['실전 평균',avg],['연습 완료',rounds.length-tests.length+'회']].map(x=>'<div class="b"><div class="v">'+x[1]+'</div><div class="k">'+x[0]+'</div></div>').join("")+
      '</div></div><div class="card"><div class="ch"><b>회차별 성적</b><span>실전 · 연습 구분</span></div>'+
      rounds.slice().reverse().map(r=>{const s=rs(r),n=isExam(r)?s.sPts:Math.round(s.correct*100/count(r));
        return '<div class="hrow" data-r="'+r+'"><span class="rn">'+label(r)+'</span><span class="bars"><span class="b1"><i style="width:'+n+'%"></i></span></span><span class="vv">'+n+(isExam(r)?'점':'%')+'</span><span class="badge '+(n>=70?'p':'')+'">'+(!isExam(r)?'연습':n>=70?'합격':'불합격')+'</span></div>';}).join("")+
      '</div><div class="tips">'+rule+' · 과목별 과락 없이 총점으로 채점해요.</div>';
  }
  let ctx;
  function audioContext(){
    // Android WebView may require the first resume() inside the original tap.
    try{
      const WebAudio=window.AudioContext||window.webkitAudioContext;
      if(!WebAudio)return null;
      if(!ctx || ctx.state==="closed")ctx=new WebAudio();
      if(ctx.state!=="running")ctx.resume().catch(()=>{});
      return ctx;
    }catch{return null;}
  }
  return {audioContext,isExam,sections,ordered,examCount,roundsCount,questionCount,areas,valid,start,number,count,isOx,label,grid,result,stats,timeLabel};
})();
