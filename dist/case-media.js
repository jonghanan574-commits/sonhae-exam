// Real, silent footage. A lesson owns one decoder. The narration clock owns
// seeking, speed, pausing and completion. A poster or the board works alone.
(function(){
  "use strict";
  const subjects=[
    [/스키|스노보드/,"ski ski"],
    [/유아교육|유치원|자녀와|어린이집/,"family consultation"],
    [/화물차|화물자동차/,"drive drive"],
    [/대중교통|노선버스/,"drive review"],
    [/카드로 (?:샀|납입|결제)|카드 결제/,"payment review"],
    [/가스 폭발|가스·재난|다중이용업소/,"building review"],
    [/암 진단|암보험|제자리암|진단비/,"medical hospital"],
    [/여행|항공기|비행기|휴대품/,"flight review"],
    [/적하|해상|선박|화물|운송|항구|공동해손|구간보험/,"cargo warehouse"],
    [/침수|풍수해|태풍|홍수|수재|수해|호우/,"flood building"],
    [/화재|불이 났|불이 나|불탄 건물|소방손해|진화 중|전소|소실되/,"fire building"],
    [/생산물|기계보험|기업휴지|공장/,"factory warehouse"],
    [/직업 변경|건설|작업장|작업 현장|현장직|공사장/,"construction report"],
    [/차량 수리비|자동차 수리비|정비소|자동차 정비|자기차량|파손된 차|범퍼/,"repair damage"],
    [/청구권대위|잔존물대위|보험자.?대위|과실상계|사고부담금|대물배상|차량 사고|추돌|충돌|물적사고/,"damage accident"],
    [/대인배상|중상해|구급|응급|교통상해/,"ambulance drive"],
    [/교통|운전|자동차|차량|면허|교차로|보호구역|벌점/,"drive accident"],
    [/치매|간병|요양|보행기/,"care retirement"],
    [/노후|은퇴|퇴직|연금/,"retirement calculator"],
    [/후유장해|재활|장해율/,"rehab hospital"],
    [/약국|조제|약제비/,"pharmacy medical"],
    [/입원|외출|병실|퇴원|수술/,"hospital medical"],
    [/뇌질환|뇌졸중|뇌출혈|뇌경색|뇌혈관/,"scan medical"],
    [/의료|진료|실손|실비|의사의 진단|의사에게|의사로부터|의사 면허|급여 항목|비급여|진단|질병|통원|유병|치료|제3보험|CI보험/,"medical hospital"],
    [/(?:^|[^보])상해(?!요|야|서|주|지)|부상|다쳤|다친|다치면/,"ambulance medical"],
    [/교육|연수|보수교육|등록 제한|등록교육|강의|설계사의 윤리/,"classroom review"],
    [/보증보험|감독|자본금|보험업 허가|투자|변액|은행|펀드/,"bank review"],
    [/가족|자녀|배우자|종신|자녀보험|생명보험의 급부/,"family consultation"],
    [/건물|주택|아파트|가재도구|보험가액|부동산|이웃집/,"building calculator"],
    [/신고|전화|스마트폰|통지|전산화|신용정보|개인정보|광고/,"report review"],
    [/수리비|정률 계산/,"calculator review"],
    [/서명|청약|계약 성립|계약의 성립|승낙|체결|동의서|의사표시/,"contract review"],
    [/보험료|납입|계산|산정|비례|한도|공제|환급|가치|사업비|수지상등|세액|분담|지급률|부담률|이율|원금|대수의 법칙/,"calculator review"],
    [/약관|서류|증권|무효|해지|소멸시효|갱신|가입 연령|보험나이|계약의 효력|계약 기간|기초서류|보험사기/,"review contract"],
    [/계약자|모집|고지|설계사|판매|중개|가입|수익자|적합성|소비자|상담/,"consultation contract"]
  ];
  const match=s=>subjects.find(([re])=>re.test(s))?.[1];
  function select(topic,question,text,step){
    const primary=match(topic)||match(question)||"review consultation";
    if(text && /수리비/.test(text) && /자동차|차량|정비|물적사고/.test(topic))return step%2?"damage":"repair";
    if(text && /불탄 차|자동차 화재|차에 불/.test(text))return "damage";
    const specific=text && match(text);
    const group=specific||primary;
    const options=group.split(" ");
    return options[specific && group!==primary ? 0 : step%options.length];
  }
  // Keep a small set of decoded opening photographs, shared by both players.
  // Never fetch a movie or any sound for a card that has not been opened.
  // A compact sheet of the actual first frames fills the same crop while
  // the full-size WebP and the MP4 decoder catch up.
  const sheet=new Image();
  if(!navigator.connection?.saveData){
    sheet.decoding='async';
    sheet.src='/vod-posters.webp?v=20261221e';
  }
  const covers=new Map();
  function cover(id){
    let image=covers.get(id);
    if(!image || (image.complete && !image.naturalWidth)){
      image=new Image();
      image.decoding="async";
      image.src="/cases/"+id+".webp";
      if(covers.size>=4)covers.delete(covers.keys().next().value);
      covers.set(id,image);
    }
    return image;
  }
  function warm(topic,question,text=""){
    if(!navigator.connection?.saveData)cover(select(topic,question,text,0));
  }
  function create(topic,question){
    const save=!!navigator.connection?.saveData;
    const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
    const video=document.createElement("video");
    video.playsInline=true;
    video.muted=true;
    video.defaultMuted=true;
    video.disablePictureInPicture=true;
    video.preload="auto";
    const stills=new Map();
    let request,objectURL;
    let source="", closed=false, failed=false, wantsPlay=false, previous=-1, previousStep=-1;
    function pause(){
      if(wantsPlay||!video.paused)video.pause();
      wantsPlay=false;
    }
    function release(){
      if(request)request.abort();
      if(objectURL)URL.revokeObjectURL(objectURL);
      request=objectURL=null;
    }
    async function fetchShot(id){
      const job=request=new AbortController();
      const timer=setTimeout(()=>job.abort(),10000);
      try{
        const res=await fetch("/cases/"+id+".mp4",{signal:job.signal,priority:"low"});
        if(!res.ok)throw Error("Clip unavailable");
        const data=await res.blob();
        if(closed || job!==request)return;
        objectURL=URL.createObjectURL(data);
        video.src=objectURL;
      }catch{if(job===request)failed=true;}
      finally{clearTimeout(timer);}
    }
    function destroy(){
      closed=true;
      pause();
      video.removeAttribute("src");video.load();
      release();stills.clear();
    }
    function draw(ctx,x,y,w,h,{time,playing,rate=1,text="",step=0}){
      if(closed || !w || !h)return false;
      const id=select(topic,question,text,step);
      if(id!==source){
        pause();release();
        if(video.hasAttribute("src")){video.removeAttribute("src");video.load();}
        source=id;failed=false;previous=-1;
        if(!stills.has(id))stills.set(id,cover(id));
        if(!save && !reduced){
          fetchShot(id);
        }
      }
      if(video.error)failed=true;
      // A six-second take holds on the last frame. It never rewinds during
      // a sentence or scrubs every frame while the decoder catches up.
      if(objectURL && !failed){
        const end=Number.isFinite(video.duration)?Math.max(0,video.duration-.09):6;
        const target=Math.max(0,Math.min(end,time));
        const jump=previous<0 || step!==previousStep || Math.abs(previous-time)>.32;
        if(video.readyState>=1 && !video.seeking && (jump || Math.abs(video.currentTime-target)>.36)){
          video.currentTime=target;
        }
        if(video.playbackRate!==rate)video.playbackRate=rate;
        if(playing && time<end){
          if(!wantsPlay){
            wantsPlay=true;
            const pending=video.play();
            if(pending)pending.catch(e=>{if(source===id && e.name!=="AbortError")failed=true;});
          }
        }else pause();
        previous=time;previousStep=step;
      }
      const frame=!failed && video.readyState>=2 && video.videoWidth?video:stills.get(id);
      const sw=frame.videoWidth||frame.naturalWidth, sh=frame.videoHeight||frame.naturalHeight;
      if(!sw || !sh){
        const n=window.vodPosterIds?.indexOf(id)??-1;
        if(n<0 || !sheet.naturalWidth)return false;
        const scale=Math.max(w/192,h/108);
        const cw=w/scale,ch=h/scale;
        ctx.drawImage(sheet,(n%5)*192+(192-cw)/2,Math.floor(n/5)*108+(108-ch)/2,cw,ch,x,y,w,h);
        return true;
      }
      const scale=Math.max(w/sw,h/sh);
      ctx.drawImage(frame,(sw-w/scale)/2,(sh-h/scale)/2,w/scale,h/scale,x,y,w,h);
      return true;
    }
    return {draw,pause,destroy};
  }
  window.CaseMedia={create,select,warm};
})();
