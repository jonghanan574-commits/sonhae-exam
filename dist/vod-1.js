/* 1회 4~50번. 원본 1~3번의 Board, 색상, 효과음과 타임라인을 공유한다. */
(function (art, scenes, scripts, align, anchor) {
  "use strict";
  const {P, cardBox, badge, star, car, road, building, fire, smoke, sparks, answerBar} = art;
  const clamp = p => Math.min(1, Math.max(0, p));
  const ease = p => 1 - Math.pow(1 - clamp(p), 3);
  const colors = [P.blue, P.purple, P.greenD];
  const white = "#FFFFFF";
  const paper = ["#EFF6FF", "#F4F1FF", "#E8FAF3"];
  const number = "①②③④";
  function korean(n) {
    if (!n) return "영";
    if (n>=10000) return korean(Math.floor(n/10000))+"만"+(n%10000?korean(n%10000):"");
    let out = "";
    for (let i=0; n; n=Math.floor(n/10), i++) {
      const digit = n%10;
      if (digit) out = (digit===1 && i ? "" : "영일이삼사오육칠팔구"[digit]) + ["","십","백","천"][i] + out;
    }
    return out;
  }
  function spoken(text) {
    return anchor.pron(text).replace(/대인(배상)?Ⅱ/g, "대인$1 투").replace(/대인(배상)?Ⅰ/g, "대인$1 원")
      .replace(/CDR/g, "씨디알").replace(/CIC/g, "씨아이씨").replace(/(\d),(?=\d{3})/g,"$1")
      .replace(/0\.5/g, "영 점 오").replace(/\d+/g, n => korean(+n)).replace(/%/g," 퍼센트")
      .replace(/(특약)(일|이)/g,"$1 $2").replace(/(십|백|천|만)원/g,"$1 원");
  }

  // 대본의 | 뒤가 강조 구절. 무음 재생에는 글자 수와 쉼표를 이용한 시간표를 쓴다.
  function timing(text, start) {
    const w = [];
    let now = start, count = 0;
    for (const word of text.split(/\s+/)) {
      count += anchor.norm(word).length;
      const duration = Math.max(1, anchor.norm(spoken(word)).length) * .181;
      w.push([now, now+duration, count]);
      now += duration + (/[,?.!]$/.test(word) ? .19 : .045);
    }
    return {s:start, e:Math.max(start+2.65, now+.38), w};
  }

  // 기기마다 발화 속도가 다르다. 각 문장의 시작·단어 경계·끝에서 판서 시간을 맞춘다.
  // 한국어 음성이 없거나 응답이 끊겨도 자막과 애니메이션은 끝까지 진행한다.
  function lessonClock(chunks, texts) {
    let synth;
    try { synth = window.speechSynthesis; } catch (_) {}
    const now = () => performance.now()/1000;
    let pos=0, rate=1, enabled=false, active=false, line=-1, base=0, since=0;
    let utterance=null, deadline=0, waiting=false, silent=false;
    function showVoiceStatus(unavailable) {
      const button=document.getElementById("vodVoice");
      const message=unavailable ? "한국어 음성을 사용할 수 없어 자막으로 재생합니다" : "음성";
      button.title=message;
      button.setAttribute("aria-label",message);
      button.textContent=unavailable ? "자막" : (enabled ? "🔊" : "🔇");
      document.getElementById("vodTalk").classList.toggle("on",!!enabled && !unavailable);
    }
    function useCaptions() {
      cancel();
      silent=true;
      reset(pos);
      showVoiceStatus(true);
    }
    function cancel() {
      if (!utterance) return;
      utterance = null;
      try { synth.cancel(); } catch (_) {}
    }
    function stop() { active=false; cancel(); }
    function seek(t) { stop(); pos=t; }
    function reset(t) { base=t; since=now(); }
    function begin(i) {
      line=i;
      const chunk = chunks[i];
      reset(pos);
      if (!chunk || !enabled || silent) return;
      const words = texts[i].split(/\s+/);
      let first = chunk.w.findIndex(m=>m[1] > pos);
      if (first < 0 || chunk.e-pos < .48) return;
      const parts = words.slice(first).map(spoken);
      const phrase = parts.join(" ");
      let offset = 0;
      const ends = parts.map(part => (offset += part.length + 1) - 1);
      try {
        const voices = synth.getVoices();
        const ko = voices.filter(v=>/^ko\b|^ko_/i.test(v.lang));
        if (voices.length && !ko.length) { useCaptions(); return; }
        const voice = ko.find(v=>/현수|hyunsu/i.test(v.name)) || ko.find(v=>v.localService) || ko[0];
        const u = new SpeechSynthesisUtterance(phrase);
        if (voice) u.voice=voice;
        u.lang="ko-KR"; u.rate=rate;
        utterance=u; waiting=true; deadline=now()+2.5;
        function started(){
          if (utterance !== u || !waiting) return;
          waiting=false; reset(pos);
          deadline=now()+2.2*(chunk.e-pos)/rate+2;
        }
        u.onstart=started;
        u.onboundary = event => {
          if (utterance !== u || event.name==="sentence") return;
          started();
          let idx = first;
          while (idx+1 < words.length && ends[idx-first] < event.charIndex) idx++;
          reset(Math.max(pos,chunk.w[idx][0]));
        };
        u.onend=()=>{
          if (utterance !== u) return;
          utterance=null;
          reset(Math.max(pos,chunk.e-.40));
        };
        u.onerror=()=>{
          if (utterance !== u) return;
          utterance=null; useCaptions();
        };
        if (synth.paused) synth.resume();
        synth.speak(u);
      } catch (_) { useCaptions(); }
    }
    function start(t, speed, voice) {
      seek(t);
      active=true; rate=speed; silent=false;
      enabled=voice && synth && window.SpeechSynthesisUtterance;
      showVoiceStatus(voice && !enabled);
      begin(chunks.findIndex(c=>c.e>t));
    }
    function time() {
      if (!active || line<0 || line>=chunks.length) return pos;
      if (utterance && now()>deadline) useCaptions();
      if (utterance && waiting) return pos;
      const end=chunks[line].e;
      // 끝 이벤트가 오기 전에는 다음 자막으로 넘어가지 않는다.
      pos=Math.max(pos, Math.min(end-(utterance ? .18 : 0), base+(now()-since)*rate));
      if (pos>=end && line+1<chunks.length) begin(line+1);
      return pos;
    }
    return {start, stop, seek, time};
  }

  function text(g, str, x, y, fs, col, k, width, align="center", weight=800) {
    g.text(str, x, y, fs, col, k, {align, maxW:width, w:weight});
  }
  function gradient(g, top, bottom, c1, c2) {
    return g.grad(g.W*.15,g.H*top,g.W*.85,g.H*bottom,[[0,c1],[1,c2]]);
  }

  // 벡터 소품은 중심과 한 변의 길이로 배치한다. 움직이는 소품과 글자는 따로 그린다.
  function icon(g,id,x,y,size,k,t,tint=P.blue) {
    if (k.a<=0 || size<=0) return;
    const unit=size/100, a=k.a, p=ease(k.p), ink=P.ink2, gold="#F6A517", skin="#FFCC9C";
    const px = v => x+(v-50)*unit, py = v => y+(v-50)*unit;
    const rect=(l,b,w,h,r,c,c2,stroke)=>g.card(px(l),py(b),w*unit,h*unit,{
      r:r*unit, fill:c, grad:c2 && g.grad(px(l),py(b),px(l+w),py(b+h),[[0,c],[1,c2]]),
      stroke, sw:1.6*unit, shadow:false,alpha:a
    });
    const dot=(l,b,r,c,ry=r)=>g.ellipse(px(l),py(b),r*unit,ry*unit,{fill:c,alpha:a});
    const line=(l,b,u,v,col,sw=4)=>g.line(px(l),py(b),px(u),py(v),{col,lw:unit*sw,alpha:a,sfx:false});
    const poly=(pts,c)=>g.poly(pts.map(([u,v])=>[px(u),py(v)]),{fill:c,alpha:a});
    const check=(u,v,r)=>{dot(u,v,r,P.green);g.check(px(u),py(v),r*.55*unit,white,k);};
    const plus=(u,v,s,col)=>{line(u-s,v,u+s,v,col,s*.62);line(u,v-s,u,v+s,col,s*.62);};
    function portrait(m,child,coat,gray) {
      const hair=gray?"#ABB9D4":"#293A60";
      rect(m-32,55,64,39,18,coat,tint);
      rect(m-8,46,16,17,6,skin);
      dot(m,32,24,hair,25); dot(m,36,20,skin,21);
      dot(m-7,21,17,hair,7);dot(m+12,23,10,hair,7);
      dot(m-8,36,2,ink);dot(m+8,36,2,ink);
      line(m-3,45,m+3,45,"#D57960",2);
      if (child) { dot(m-21,24,8,hair); dot(m+21,24,8,hair); rect(m-18,67,36,25,6,P.amber,P.orange); }
      else { poly([[m-11,59],[m,78],[m+11,59]],white);poly([[m,63],[m-4,70],[m,84],[m+4,70]],P.red); }
    }
    function coin(u,v,r){
      dot(u,v+3,r,"#DA7B19");dot(u,v,r,"#FFE38C");dot(u,v,r*.79,gold);
      for(const j of [-1,1]) {line(u+j*r*.55,v-r*.35,u+j*r*.27,v+r*.37,white,r*.12);line(u+j*r*.27,v+r*.37,u,v-r*.25,white,r*.12);}
      line(u-r*.61,v,u+r*.61,v,white,r*.11);
    }
    function doc(){
      rect(17,6,67,88,9,white,"#E0EDFF","#B5C9F1");
      rect(26,17,30,8,3,tint);
      for(let j=0;j<4;j++)rect(26,35+j*12,(j===3?25:46)*ease(k.p*2-j*.18),4,2,"#ACBFDF");
    }
    g.push();
    g.move(0,(1-p)*size*.09);
    if (id!=="car" && id!=="taxi") dot(50,96,38,"rgba(20,47,99,.10)",4);
    switch(id) {
      case "person": case "child": case "senior": case "agent":
        portrait(50,id==="child",id==="agent"?"#556D9D":"#7DBDFF",id==="senior"); break;
      case "family": case "group":
        for (let j=0;j<(id==="group"?5:3);j++) {
          const back=id==="group" && j<2, m=back?32+36*j:18+32*(id==="group"?j-2:j);
          const yy=back?14:50;
          dot(m,yy+8,11,ink);dot(m,yy+11,10,skin);
          rect(m-14,yy+21,28,22,9,[P.blue,P.green,P.purple,P.orange,P.blue][j]);
        } break;
      case "hurt": case "care": case "doctor":
        portrait(46,false,id==="doctor"?white:"#8EDBDA",id==="care");
        if (id==="hurt") {line(34,63,63,83,white,12);line(32,84,62,84,"#EBF5FF",10);}
        dot(79,64,17,P.red);plus(79,64,9,white);break;
      case "car": case "taxi":
        car(g,{cx:x,gy:py(70),L:size,alpha:a,top:id==="taxi"?P.yellow:P.sky,mid:id==="taxi"?P.amber:P.blue,dark:id==="taxi"?P.orange:P.blueD});
        if(id==="taxi")rect(41,33,17,8,3,ink);break;
      case "bike": case "moto":
        for(const m of [22,78]){ dot(m,72,18,ink);dot(m,72,13,white);dot(m,72,4,tint); }
        line(22,72,45,70,tint);line(45,70,64,43,tint);line(22,72,35,45,tint);
        line(34,45,64,43,tint);line(35,45,45,70,tint);line(78,72,62,30,ink);line(62,30,54,29,ink);
        line(27,40,41,40,ink,6);
        if(id==="moto"){rect(12,42,46,22,11,P.orange,P.red);dot(71,37,6,P.yellow);}
        break;
      case "plane":
        poly([[4,45],[35,42],[25,8],[37,8],[59,41],[86,41],[98,49],[86,56],[59,56],[34,92],[23,92],[35,56],[4,53]],tint);
        poly([[14,49],[3,29],[14,29],[28,48],[14,67],[3,67]],P.red);
        for(let i=0;i<5;i++) dot(43+i*9,48,2.4,white); break;
      case "bag":
        rect(36,6,28,22,5,ink);rect(41,11,18,17,2,white);dot(29,91,6,ink);dot(72,91,6,ink);
        rect(14,22,72,67,12,P.yellow,P.orange);rect(25,22,7,67,3,"#C16B23");rect(66,22,7,67,3,"#C16B23");
        rect(44,38,17,23,3,white);dot(52,45,3,tint);break;
      case "house": case "school": case "hospital": case "bank":
        rect(12,36,76,56,4,white,"#D5E7FF","#B3CDF4");
        poly([[3,38],[50,5],[97,38]],id==="school"?P.orange:tint);
        rect(40,63,20,29,2,"#6291DC",P.blueD);
        for(const j of [20,66]) {rect(j,49,14,25,2,P.skyL,P.sky);line(j,60,j+14,60,white,2);}
        if(id==="hospital")plus(50,25,8,white);
        else dot(50,25,7,P.yellow);
        rect(5,90,90,6,3,tint);break;
      case "lock": case "safe":
        if (id==="lock"){rect(25,5,50,57,22,ink);rect(34,14,32,47,15,white);}
        rect(10,id==="lock"?39:12,80,id==="lock"?54:80,11,P.sky,tint);
        if (id==="safe"){
          rect(17,19,66,65,9,ink,"#456198");
          dot(45,51,22,P.skyL);dot(45,51,16,ink);dot(45,51,5,white);
          for(let i=0;i<3;i++){const r=i*2.094+p;line(45,51,45+13*Math.cos(r),51+13*Math.sin(r),white);}
          rect(70,36,6,29,2,P.amber);
        } else {dot(50,60,9,white);rect(46,60,8,19,3,white);}
        break;
      case "money": case "coin": case "bill":
        if (id==="bill") {doc();coin(71,70,24);}
        else if (id==="coin") coin(50,49,39);
        else {
          for(let i=0;i<5;i++) rect(7,78-i*11*p,54,13,6,"#FFE681",gold,"#E79922");
          coin(66,60,31);
        } break;
      case "clock": case "age":
        dot(50,50,44,tint);dot(50,50,38,white);
        for(let i=0;i<12;i++)dot(50+32*Math.sin(i*Math.PI/6),50-32*Math.cos(i*Math.PI/6),1.9,"#93AACE");
        line(50,50,34,37,ink,5);line(50,50,50+28*Math.sin(p*4.1),50-28*Math.cos(p*4.1),P.red,4);dot(50,50,4,tint);break;
      case "date":
        rect(8,14,84,79,12,white,"#E3EEFF","#B5CCF6");rect(8,14,84,24,7,P.pink,P.red);
        for(const j of [27,73]) rect(j-3,6,6,18,3,ink);
        for(let j=0;j<6;j++)rect(22+(j%3)*22,46+Math.floor(j/3)*20,12,12,3,j===4?tint:"#C1D3EF");break;
      case "gift":
        for(const j of [-1,1]) { dot(50+14*j,26,19,P.red,15);dot(50+14*j,26,11,"#FFE1D3",7); }
        rect(13,40,74,52,6,P.yellow,P.orange);rect(7,33,86,17,4,"#FFDC65",P.amber);rect(43,33,14,59,2,P.red);break;
      case "medal":
        poly([[19,7],[41,7],[58,45],[37,49]],P.red);poly([[59,7],[81,7],[61,49],[39,45]],tint);
        dot(50,61,34,gold);dot(50,61,29,P.yellow);star(g,x,py(61),unit*20,k,white); break;
      case "shield": case "ban":
        if (id==="ban") { dot(50,50,44,P.red);dot(50,50,35,white);line(23,23,77,77,P.red,9); }
        else {
          poly([[50,4],[89,18],[84,63],[72,80],[50,96],[28,80],[16,63],[11,18]],tint);
          poly([[50,4],[50,96],[28,80],[16,63],[11,18]],"rgba(255,255,255,.19)");
          g.check(x,py(47),size*.23,white,k);
        } break;
      case "justice":
        line(50,17,50,88,ink,6);line(25,90,75,90,ink,7);line(14,28,86,28,tint,6);
        for(const m of [20,80]) {line(m,28,m-16,61,ink,2);line(m,28,m+16,61,ink,2);rect(m-18,60,36,13,7,P.amber,P.orange);}
        dot(50,20,9,P.amber);break;
      case "heart":
        dot(33,37,26,P.red);dot(67,37,26,P.red);poly([[10,49],[90,49],[50,91]],P.red);
        line(20,45,38,45,white);line(38,45,46,30,white);line(46,30,55,60,white);line(55,60,63,45,white);line(63,45,80,45,white);break;
      case "tooth":
        g.smooth([[px(7),py(10)],[px(50),py(20)],[px(95),py(6)],[px(77),py(98)],[px(60),py(94)],[px(50),py(47)],[px(35),py(95)],[px(23),py(95)]],{fill:white,stroke:tint,sw:unit*4,alpha:a});
        star(g,px(78),py(20),size*.12,k); break;
      case "chart":
        [35,62,82].forEach((v,j)=>rect(10+j*28,90-v*p,21,v*p,4,P.sky,[P.blue,P.purple,P.greenD][j]));
        line(5,92,95,92,ink);break;
      case "peaks":
        dot(69,22,14,P.amber);
        poly([[2,87],[38,16],[78,87]],"#5A81BB");
        poly([[24,44],[38,16],[54,44],[41,38],[35,43]],white);
        poly([[34,87],[68,32],[98,87]],"#23A99B");
        poly([[54,55],[68,32],[81,56],[71,51],[64,57]],white);
        line(5,88,96,88,P.greenD);break;
      case "dive":
        dot(50,52,42,"#80D4FF");
        rect(11,32,78,34,13,ink);rect(17,38,29,22,8,white,P.sky);rect(54,38,29,22,8,white,P.sky);
        line(88,18,88,70,ink,6);line(88,70,72,80,ink,6);line(72,80,52,80,ink,6);
        rect(83,12,10,16,3,P.orange);rect(42,75,22,9,4,P.yellow);
        for(let j=0;j<3;j++)dot(14+j*10,25-((t*11+j*7)%20),4-j,white);
        break;
      case "door":
        rect(14,3,72,94,6,ink);rect(19,8,62,89,2,"#C1E9FF");
        rect(19,8,60*ease((t-k.t0)/.58),89,2,"#BC743F","#FFBE67");
        dot(12+60*ease((t-k.t0)/.58),57,4,white);
        break;
      case "flag":
        line(18,8,18,95,ink,6);
        for(let i=0;i<12;i++)rect(20+(i%4)*17,10+Math.floor(i/4)*17,17,17,0,(i+Math.floor(i/4))%2?white:ink);break;
      case "key":dot(32,35,25,gold);dot(32,35,13,white);line(49,52,85,88,gold,13);line(73,76,83,66,gold,10);break;
      case "book":
        rect(13,7,74,86,8,tint,P.ink2);rect(20,79,66,10,4,white);rect(24,9,4,67,2,"#B2D6FF");rect(37,23,40,21,3,P.yellow);line(45,34,68,34,ink);break;
      case "sign": case "file": case "search": case "list":
        doc();
        if(id==="sign"){
          const m=48+26*p;
          line(37,81,m,81,tint,3);line(m,78,m+17,39,P.orange,9);line(m+17,39,m+21,31,ink,9);
        } else if(id==="search"){
          const m=48+13*p; dot(m,54,23,ink);dot(m,54,18,"#BAE3FF");line(m+16,71,m+31,88,ink,8);line(m-8,48,m,44,white,4);
        } else if(id==="list") check(71,72,19);
        break;
      default: throw Error("Unknown illustration "+id);
    }
    g.pop();
  }

  function heading(g,t,chapter,title,index,k) {
    badge(g,t,.31,.033,.38,.052,chapter,colors[index%3],k,.028);
    text(g,title,.5,.146,.049,P.ink,k,.88);
    for(let j=0;j<5;j++)g.card(g.W*(.325+j*.072),g.H*.175,g.W*.06,3,
      {r:2,fill:j<=index?colors[index%3]:"#D8E1F2",shadow:false,alpha:k.a});
  }

  // 도로, 가게, 여행 경로, 상담 장면. 두 번째 설명에서 사건이 일어난다.
  function story(g,t,kind,rows,beats) {
    const W=g.W, H=g.H, y=H*.443, size=Math.min(.29*W,.195*H);
    const [first,second,third]=beats, v=ease((t-first.t0)/1.4), u=ease((t-second.t0)/1.15);
    const key=j=>g.kAt(t,beats[j].t0);
    const prop=(j,x,yy,s=1)=>icon(g,rows[j][0],W*x,H*yy,size*s,key(j),t,colors[j]);
    const link=(x1,x2,j)=>g.arrow(W*x1,H*.349,W*x2,H*.349,{k:key(j),col:colors[j],lw:2.5,head:6});
    cardBox(g,g.kAt(t,first.s),.06,.211,.88,.29,{r:21,grad:gradient(g,.21,.5,"#DBEBFF","#FEFEFF"),stroke:"#CEE0FB"});
    g.clipCard(.06*W,.211*H,.88*W,.29*H,21,()=>{
      if (kind==="door") {
        prop(0,.25,.37,.96);
        prop(1,.5,.356,1.25);
        const hit=second.t0+.45;
        sparks(g,{cx:W*.58,cy:H*.365,r:.41*size,t,amt:clamp((t-hit)*12)*clamp(1-(t-hit)*1.5)});
        g.cue(t,hit,"hit");
        prop(2,.764,.37,.96);
      } else if (kind==="roll") {
        // 규약단체의 회원을 실제로 한 명씩 명부에 올린다.
        for(let j=0;j<5;j++) {
          const joined=g.kAt(t,first.t0+j*.3);
          icon(g,"person",W*(.195+j*.152),H*.332,Math.min(W,H*.76)*.14,joined,t,[P.blue,P.purple,P.greenD,P.red,P.orange][j]);
          g.check(W*(.195+j*.152),H*.43,Math.min(W,H*.76)*.022,P.greenD,g.kAt(t,third.t0+j*.13));
        }
        if(t>second.t0)g.line(W*.16,H*.402,W*.84,H*.402,{k:key(1),col:P.sky,lw:2});
      } else if (["drive","crash","ride","race","handover","theft"].includes(kind)) {
        const collision=kind==="crash"||kind==="ride";
        road(g,y);
        const len=Math.min(W*.32,H*.39);
        const left=collision ? .46*W-len*.5 : .32*W;
        const contact=collision ? u : v;
        car(g,{cx:left-W*.44*(1-contact)+(kind==="theft"?W*.95*u:0),gy:y+H*.011,L:len,top:P.sky,mid:P.blue,dark:P.blueD,alpha:first.a});
        if(kind==="crash") car(g,{cx:.46*W+len*.5+(1-v)*W*.17,gy:y+H*.011,L:len,dir:-1,alpha:first.a});
        else if(kind==="ride") icon(g,rows[1][0],.46*W+size*.39,y-size*.32,size*.79,key(1),t);
        else {
          if(kind==="race")prop(1,.76,.348,.96);
          else if(kind==="theft")prop(1,.32,.358,.82);
          else prop(1,.75,.363,.80);
          link(.51,.61,1);
        }
        if(collision) {
          const hit=second.t0+.87;
          sparks(g,{cx:W*.46,cy:y-.035*H,r:size*.5,t,amt:clamp((t-hit)*12)*clamp(1-(t-hit)*1.45)});
          g.cue(t,hit,"hit");
        }
        if(kind==="theft")prop(2,.747,.35,.91);
        else prop(2,.51,.278,.56);
      } else if(kind==="burn"||kind==="store"){
        g.rectPx(W*.06,y,W*.88,H*.064,{fill:"#CCE0F2"});
        const w=Math.min(.31*W,.226*H), x=.325*W-w*.55;
        building(g,{x,gy:y,w,h:H*.183,burn:kind==="burn"?u*.56:0,crack:kind==="burn"?u:0,t,alpha:first.a});
        if(kind==="burn") {
          smoke(g,{cx:W*.32,baseY:y,w,h:.065*H,t,amt:u});
          fire(g,{cx:W*.32,baseY:y,w:w*.93,h:H*.19,t,amt:u});
          g.cue(t,second.t0+.1,"hit");
        } else prop(1,.56,.339,.61);
        prop(2,.765,.366,.89);
      } else if(kind==="trip"){
        for(let j=0;j<13;j++) {
          const f=j/12;
          g.ellipse(W*(.18+.64*f),H*(.391-.117*Math.sin(Math.PI*f)),3,3,{fill:P.sky,alpha:v>f?1:.18});
        }
        prop(0,.19+.62*v,.391-.117*Math.sin(Math.PI*v),.77);
        prop(1,.27,.39,.84);prop(2,.54,.373,.82);
      } else {
        const dir=kind==="back"?-1:1;
        const left=.5-.276*dir, right=.5+.276*dir;
        prop(0,left,.352,.92);
        if(kind==="pair") {
          link(.365,.42,1);prop(1,.5,.352,.67);link(.584,.646,2);prop(2,right,.352,.90);
        } else {
          prop(1,right,.352,.92);
          const progress=ease((t-third.t0)/1.05);
          if(kind==="block") {
            link(.358,.46,1);
            prop(2,.5,.35,.66);
          } else {
            link(.5-dir*.14,.5+dir*.14,1);
            prop(2,.5+dir*(progress-.5)*.32,.306-.039*Math.sin(progress*Math.PI),.51);
          }
        }
      }
    });
  }

  function renderPage(g,t,page,idx,i,beats) {
    const [kind,title,...rows]=page, W=g.W,H=g.H, short=Math.min(W,H*.70);
    const at=j=>g.kAt(t,beats[j].t0), start=j=>g.kAt(t,beats[j].s);
    heading(g,t,["상황 이해","핵심 원리","함정 확인"][idx],title,idx,start(0));
    if(kind==="vs" || kind==="select") {
      for(let j=0;j<2;j++){
        const x=.062+j*.45, col=kind==="select" ? [P.redD,P.greenD][j] : colors[j];
        const [id,label,value]=rows[j];
        cardBox(g,start(j),x,.223,.425,.416,{grad:gradient(g,.22,.64,white,kind==="select"?(j?paper[2]:"#FFF1F3"):paper[j])});
        icon(g,id,W*(x+.2125),H*.354,short*.235,start(j),t,col);
        text(g,label,x+.2125,.516,.030,P.sub,start(j),.383);
        text(g,value,x+.2125,.586,.043,col,at(j),.38);
        if(kind==="select") (j?g.check:g.cross)(W*(x+.35),H*.271,short*.034,col,at(j));
      }
      const z=at(2);
      g.arrow(W*.5,H*.655,W*.5,H*.712,{col:P.blue,k:start(2),lw:3});
      cardBox(g,start(2),.06,.732,.88,.2,{stroke:"#BCDAFF",grad:gradient(g,.73,.93,white,"#EDF6FF")});
      icon(g,rows[2][0],W*.197,H*.831,short*.167,z,t,P.greenD);
      text(g,rows[2][1],.599,.808,.030,P.sub,start(2),.55);
      text(g,rows[2][2],.599,.882,.044,P.blueD,z,.58);
    } else if (["line","steps","bars","stack","math","split"].includes(kind)) {
      const timeline=kind==="line"||kind==="steps", bars=kind==="bars"||kind==="math"||kind==="split";
      for(let j=0;j<3;j++) {
        const [id,label,value,,ratio]=rows[j], y=.224+j*.247, k=at(j), ka=start(j), col=colors[j];
        const x=timeline ? .19:.065;
        if (timeline){
          const r=short*.048;
          if(j)g.line(W*.115,H*(y-.145)+r,W*.115,H*(y+.102)-r,{k:ka,col,lw:3});
          g.ellipse(W*.115,H*(y+.102),r,r,{fill:col,alpha:ka.a});
          text(g,String(j+1),.115,y+.114,.03,white,ka,.06);
        }
        cardBox(g,ka,x,y,.935-x,.204,{grad:gradient(g,y,y+.204,white,paper[j]),stroke:"#D5E5FF"});
        icon(g,id,W*(x+.127),H*(y+.1),short*.185,ka,t,col);
        text(g,label,x+.253,y+(bars ? .057:.079),.03,P.sub,ka,.64-x,"left");
        text(g,value,x+.253,y+(bars ? .126:.151),.043,col,k,.654-x,"left");
        if(bars) {
          const bar=(v,c)=>g.card(W*.318,H*(y+.155),W*.55*v,H*.018,{fill:c,shadow:false,r:8});
          bar(1,"#DFE8F8");
          if(k.a>0) bar(ratio*ease((t-k.t0)/.66),col);
          // 한도에서 덜어 낸 금액 또는 두 회사의 몫을 첫 막대에도 표시한다.
          if (!j && (kind==="math" || kind==="split")) {
            const frac=rows[1][4], split=kind==="split", yy=H*(y+.155), bw=W*.55;
            const progress=ease((t-beats[1].t0)/.66);
            const amount=bw*frac*progress;
            const l=W*.318+(split?0:bw-amount);
            if(amount>0)g.card(l,yy,amount,H*.018,{r:7,fill:P.purple,shadow:false});
            const remaining=bw*rows[2][4]*ease((t-beats[2].t0)/.66);
            if (remaining>0)g.card(W*.318+(split?bw*frac:0),yy,remaining,H*.018,{r:7,fill:P.greenD,shadow:false});
          }
        }
        if(kind==="math" && j<2) text(g,j===1?"=":"↓",.5,y+.24,.027,P.sub,start(j+1),.1);
      }
    } else {
      story(g,t,kind,rows,beats);
      for(let j=0;j<3;j++) {
        const y=.537+.14*j;
        cardBox(g,start(j),.06,y,.88,.114,{fill:j===2?"#EDFCF7":white,stroke:j===2?"#A4E7CF":P.line});
        const x=.113;
        g.ellipse(W*x,H*(y+.058),short*.016,short*.016,{fill:colors[j],alpha:start(j).a});
        text(g,rows[j][1],.154,y+.069,.03,P.sub,start(j),.31,"left");
        text(g,rows[j][2],.884,y+.071,.038,colors[j],at(j),.414,"right");
      }
    }
    g.cue(t,beats[i].t0+.08,i===2?"chime":"pop");
    if(t>=beats[i].t0 && t<beats[i].t0+.10)g.mark();
  }

  function review(g,t,i,choices,answer,wrong) {
    const k=g.kAt(t,g._t0), y=.215+i*.182, hit=i===answer;
    if(!i) heading(g,t,"보기 풀이",wrong?"틀린 설명을 골라요":"정답의 근거를 찾아요",3,k);
    const [label,reason]=choices[i];
    const color=hit?P.greenD:P.sub;
    cardBox(g,k,.057,y,.886,.155,{fill:hit?"#E9FAF4":white,stroke:hit?"#6CD3AC":P.line,sw:hit?2:1});
    text(g,number[i],.123,y+.093,.04,color,k,.085);
    text(g,label,.197,y+.065,.032,P.ink,k,.688,"left");
    text(g,reason,.197,y+.12,.027,color,k,.692,"left",700);
    if(hit)g.cue(t,k.t0+.14,"chime");
  }

  // 문제마다 상황 · 원리 · 함정 세 장, 네 개의 보기 풀이와 정답 요약을 순서대로 조립한다.
  // answer는 b1.json의 0부터 세는 선택지 번호, wrong은 틀린 보기를 고르는 문항이다.
  // 장면은 [유형, 제목, ...[소품, 라벨, 강조할 값, 내레이션, 막대 비율]] 형식이다.
  function lesson(n,answer,wrong,topic,summary,pages,choices) {
    const key="q"+n;
    scenes["1-"+n]=function() {
      const texts=[], chunks=[], segs=[];
      let elapsed=0;
      function add(script,np,draw) {
        const [prefix,focus]=script.split("|");
        const cap=prefix+(focus||""), chunk=timing(cap,elapsed);
        const hit=focus && anchor.make(cap,chunk)(focus);
        const beat={s:elapsed,t0:hit==null?elapsed:Math.max(elapsed,hit-.22)};
        segs.push({s:segs.length,np,cap,d:[draw]});
        texts.push(cap); chunks.push(chunk);
        elapsed=chunk.e;
        return beat;
      }
      pages.forEach((page,idx)=>{
        const beats=[];
        page.slice(2).forEach((row,i)=>{
          const beat=add(row[3],i===0,(g,t)=>{
            if (i<2 && t>=beats[i+1].s) return;
            renderPage(g,t,page,idx,i,beats);
          });
          beats.push(beat);
        });
      });
      choices.forEach((row,i)=>{
        add((i+1)+"번, "+row[1],!i,(g,t)=>review(g,t,i,choices,answer,wrong));
      });
      const verdict=(n===21||n===22?"문제은행의 정답은 ":"정답은 ")+(answer+1)+"번입니다. ";
      add(verdict+"|"+summary,true,(g,t)=>{
        const k=g.kAt(t,g._t0), z=g.k(t,summary,.33);
        heading(g,t,"한 줄 정리",topic,4,k);
        cardBox(g,k,.07,.22,.86,.486,{grad:gradient(g,.22,.7,white,"#E6F2FF"),stroke:"#C2D7FF"});
        icon(g,pages[0][2][0],g.W*.5,g.H*.369,Math.min(g.W*.31,g.H*.216),k,t,P.blue);
        for(const x of [.224,.776])star(g,g.W*x,g.H*.367,Math.min(g.W,g.H)*.033,k,P.amber);
        text(g,(wrong?"정답 · 틀린 보기 ":"정답 ")+number[answer],.5,.568,wrong ? .049:.062,P.blueD,k,.77);
        text(g,choices[answer][0],.5,.651,.032,P.ink,k,.78);
        answerBar(g,t,.768,summary,z,"chime");
        text(g,wrong?"이 보기가 틀린 이유를 기억하세요":"핵심을 떠올리고 다시 풀어 보세요",.5,.925,.027,P.sub,z,.84);
      });
      scripts[key]=texts;
      align[key]={dur:elapsed,chunks};
      return {key,sub:topic,segs,clock:lessonClock(chunks,texts)};
    };
  }

  // 4. 다음 중 자동차 의무보험에 대한 설명으로 옳은 것은?
  lesson(4, 2, false, "자동차 의무보험", "비사업용은 대인Ⅰ과 대물 2천만 원 이상", [
    ["drive", "출근길 내 차, 꼭 들 담보는?",
      ["car", "자가용", "비사업용", "출근에 쓰는 내 승용차, |비사업용부터 볼게요."],
      ["person", "다친 상대방", "대인배상Ⅰ", "상대가 다쳤을 때를 대비해 |대인배상Ⅰ에 가입해요."],
      ["shield", "상대 차 수리비", "대물배상", "상대 차가 망가진 경우에 대비하는 건 |대물배상이에요."],
    ],
    ["bars", "헷갈리는 세 금액",
      ["car", "대물 · 사고 한 건", "2,000만 원 이상", "대물 의무가입 금액은 사고 한 건에 |2천만 원 이상입니다.", 0.133],
      ["hurt", "대인Ⅰ · 부상", "최고 3,000만 원", "사람이 다쳤을 때 대인Ⅰ의 부상 한도는 |최고 3천만 원이에요.", 0.2],
      ["person", "대인Ⅰ · 사망 및 후유장해", "최고 1억 5,000만 원", "사망과 후유장해 쪽의 최고 한도는 |1억 5천만 원입니다.", 1.0],
    ],
    ["vs", "대인Ⅱ도 의무일까요?",
      ["car", "비사업용", "임의 가입", "같은 대인배상Ⅱ라도 자가용은 |선택할 수 있어요."],
      ["taxi", "영업용 택시", "1억 원 이상", "영업용 택시라면 대인배상Ⅱ도 |1억 원 이상 들어야 하죠."],
      ["search", "첫 번째 보기의 함정", "‘모든 자동차’", "그래서 |모든 자동차라고 범위를 넓히면 틀립니다."],
    ],
  ], [
    ["모든 차에 대인Ⅱ 의무", "비사업용의 대인Ⅱ는 선택이에요."],
    ["대물 의무 1억 원", "대물 기준은 2천만 원이에요."],
    ["비사업용 대인Ⅰ과 대물", "두 의무 담보를 정확히 골랐어요."],
    ["자기신체사고도 의무", "내 몸을 위한 이 담보는 임의예요."],
  ]);

  // 5. 여행보험에 대해 바르게 설명한 것은?
  lesson(5, 1, false, "여행보험의 보장 기간", "여행 중 생긴 질병, 여행 종료 후 30일 이내 사망", [
    ["trip", "귀국한 뒤에도 보장될까요?",
      ["plane", "출국", "여행 시작", "여행보험은 날짜와 |여행 구간을 함께 봅니다."],
      ["bag", "여행 도중", "질병 발생", "여행지에서 |병이 생겼는데 일단 귀국했다고 해 볼게요."],
      ["date", "여행 종료", "기준일", "질병사망 담보에서 날짜를 세는 기준은 |여행 종료일이에요."],
    ],
    ["line", "어느 날부터 셀까요?",
      ["doctor", "원인", "여행 중 생긴 질병", "먼저 사망의 원인이 |여행 중 생긴 질병인지 확인해요."],
      ["date", "귀국 후 20일째 사망", "30일 이내", "여행이 끝나고 20일째 사망했다면 |30일 안에 들어오죠."],
      ["clock", "귀국 후 40일째 사망", "기간 초과", "40일째라면 |기간을 넘겨요. 60일로 외우면 안 됩니다."],
    ],
    ["select", "가방이 사라진 이유",
      ["bag", "두고 내린 가방", "단순 분실", "기차에 두고 내린 가방은 |단순 분실이라 제외돼요."],
      ["lock", "누가 훔친 가방", "도난", "누군가 가져갔다면 |도난으로 구분합니다."],
      ["file", "휴대품손해", "도난과 파손", "문제의 휴대품 담보는 |도난과 파손을 보상해요."],
    ],
  ], [
    ["항공기 실종은 무조건 제외", "인정사망이면 지급할 수 있어요."],
    ["질병사망은 여행 종료 후 30일", "여행 중 생긴 질병이 원인이에요."],
    ["휴대품 분실도 보상", "단순 분실은 빠집니다."],
    ["기간보험 성격만 있다", "기간과 구간을 함께 봐요."],
  ]);

  // 6. 초과보험·중복보험에 관한 설명으로 옳지 않은 것은?
  lesson(6, 1, true, "초과보험과 중복보험", "초과는 가액 한도, 중복은 가입금액 비율", [
    ["burn", "2억 건물에 3억을 가입하면?",
      ["house", "건물 시가", "2억 원", "여기 |2억 원짜리 가게가 한 채 있습니다."],
      ["file", "가입금액", "3억 원", "보험은 |3억 원에 들었는데 불이 나 전부 탔어요."],
      ["money", "전부 소실", "최대 2억 원", "사고로 이익을 얻을 수 없으니 |2억 원이 한도예요."],
    ],
    ["split", "중복보험은 어떻게 나눌까요?",
      ["bank", "가액 2억 5천 · 두 계약", "합계 3억 원", "이번에는 한 건물에 두 회사가 |합계 3억 원을 맡았어요.", 1.0],
      ["file", "가 회사 · 1억 8천", "60%", "가 회사 가입금액은 1억 8천만 원, |전체의 60%예요.", 0.6],
      ["file", "나 회사 · 1억 2천", "40%", "나 회사는 1억 2천만 원, |40%를 맡았죠.", 0.4],
    ],
    ["split", "손해 1억 5천만 원 분담",
      ["bill", "실제 손해", "1억 5,000만 원", "실제 손해가 |1억 5천만 원이면 이 금액을 나눠요.", 1.0],
      ["coin", "가 회사 · 60%", "9,000만 원", "가 회사가 60%를 맡으니 |9천만 원입니다.", 0.6],
      ["money", "나 회사 · 40%", "6,000만 원", "나 회사가 |6천만 원을 내면 손해액과 딱 맞아요.", 0.4],
    ],
  ], [
    ["가입금액 비율로 분담", "중복보험의 분담 기준이 맞아요."],
    ["초과보험 한도는 가입금액", "보험가액을 넘어선 부분이 함정이에요."],
    ["지급 합계는 손해액 이내", "두 회사 금액을 더해 보세요."],
    ["초과보험에 이득금지 적용", "실제 가치보다 더 받지 못해요."],
  ]);

  // 7. 가족운전자·연령 한정특약에 대한 설명으로 가장 알맞은 것은?
  lesson(7, 3, false, "가족·연령 한정특약", "가족 범위와 사고 당시 만 나이를 따로 확인", [
    ["drive", "사위가 내 차를 빌렸다면?",
      ["car", "가입 조건", "가족 한정", "내 차에 |가족운전자 한정특약을 넣었습니다."],
      ["person", "운전한 사람", "사위", "오늘 차를 빌려 간 사람은 |사위예요."],
      ["age", "연령 조건", "만 26세 이상", "여기에 |만 26세 이상이라는 조건도 걸려 있어요."],
    ],
    ["vs", "일상 속 가족과 다릅니다",
      ["family", "사위와 며느리", "포함", "가족 한정의 범위에는 |사위와 며느리가 들어갑니다."],
      ["group", "형제와 자매", "제외", "가까운 가족이라도 |형제와 자매는 여기서 빠져요."],
      ["book", "조부모와 손자녀", "역시 제외", "조부모와 손자녀도 |이 특약의 범위 밖입니다."],
    ],
    ["line", "생일이 지나면 어떻게 될까요?",
      ["sign", "계약 당시", "만 25세", "가입할 때 사위가 |만 25세였다고 해 볼게요."],
      ["date", "사고 당일 생일", "만 26세 도달", "사고 당일에 생일을 맞아 |만 26세가 됐어요."],
      ["shield", "특약의 판단 시점", "사고 당시", "사고 당시 나이로 보니 |연령 조건도 충족합니다."],
    ],
  ], [
    ["가입 시 나이로 고정", "사고가 난 날을 봅니다."],
    ["운전자 누구나 보상", "가족의 범위를 정한 특약이에요."],
    ["사위는 가족에서 제외", "사위는 포함됩니다."],
    ["연령 위반 시 보상 제한", "한정특약이 적용되는 담보가 제한돼요."],
  ]);

  // 8. 무보험차량에 의해 상해를 입은 경우 보상받는 담보는?
  lesson(8, 0, false, "무보험차상해", "무보험차에 다친 내 몸은 무보험차상해", [
    ["crash", "차도 망가지고 나도 다쳤어요",
      ["car", "상대 차량", "무보험", "정차해 있는데 |무보험 차량이 다가옵니다."],
      ["hurt", "충돌 후", "내 몸에 상해", "쿵, 차가 찌그러지고 |팔도 다쳤어요."],
      ["shield", "질문 속 피해", "사람의 상해", "문제에서 묻는 건 수리비일까요? |다친 사람 쪽입니다."],
    ],
    ["vs", "손해가 생긴 곳을 보세요",
      ["hurt", "무보험차로 입은 상해", "무보험차상해", "상대가 무보험이고 내가 다쳤다면 |무보험차상해를 찾아요."],
      ["car", "내 차의 파손", "자기차량손해", "찌그러진 내 차의 수리비는 |자기차량손해 쪽이죠."],
      ["search", "구분하는 단서", "내 몸과 내 차", "같은 사고에서도 |피해 대상에 따라 담보가 갈려요."],
    ],
    ["steps", "다른 보기는 언제 쓸까요?",
      ["key", "배터리 방전", "긴급출동", "시동이 안 걸릴 때 도움을 받는 건 |긴급출동서비스예요."],
      ["house", "내가 부순 남의 담장", "대물배상", "내가 남의 담장을 부쉈다면 |대물배상입니다."],
      ["person", "뺑소니 차량에 다친 경우", "무보험차상해", "가해 차를 모르는 뺑소니도 |무보험차상해를 떠올리세요."],
    ],
  ], [
    ["무보험차상해", "상대 무보험과 내 상해가 단서예요."],
    ["자기차량손해", "내 차의 파손을 다룹니다."],
    ["긴급출동서비스", "응급조치를 제공하는 서비스예요."],
    ["대물배상", "남의 물건을 망가뜨린 경우죠."],
  ]);

  // 9. 기업휴지·신체손해배상책임 특약의 내용으로 옳은 것은?
  lesson(9, 0, false, "기업휴지와 신체손해배상", "휴업 손실은 기업휴지, 손님 피해는 배상책임", [
    ["burn", "불을 끈 뒤에도 손실은 계속돼요",
      ["house", "화재 전", "가게 영업", "매일 문을 열던 |가게를 하나 떠올려 보세요."],
      ["clock", "화재 발생", "3개월 휴업", "불이 나서 수리하는 동안 |세 달이나 쉬게 됐습니다."],
      ["bill", "휴업 중 손실", "이익 감소", "수리비 외에도 장사를 못 해서 |벌지 못한 이익이 있죠."],
    ],
    ["vs", "한 번의 화재, 두 종류의 손실",
      ["house", "불에 탄 집기", "재산손해", "불에 탄 진열대와 집기는 |직접적인 재산손해예요."],
      ["chart", "영업 중단 손실", "기업휴지손해", "영업을 멈춰서 생긴 손실은 |기업휴지손해예요."],
      ["file", "화재보험에 추가", "기업휴지 특약", "이 손실에 대비해 화재보험에 |특약을 붙일 수 있습니다."],
    ],
    ["transfer", "그날 가게에 손님도 있었다면?",
      ["agent", "건물주", "배상할 책임", "이번에는 |건물주에게 법률상 배상책임이 생겼습니다."],
      ["hurt", "피해자", "다친 손님", "화재로 |손님이 다쳤기 때문이에요."],
      ["money", "타인의 신체 피해", "배상책임 담보", "이건 영업 손실과 구별해서 |신체손해배상책임으로 봅니다."],
    ],
  ], [
    ["휴업 손실을 별도로 보상", "기업휴지손해의 역할입니다."],
    ["화재보험에 추가 불가", "특약으로 추가할 수 있어요."],
    ["건물주 본인의 상해", "타인에게 진 배상책임이에요."],
    ["기업휴지로 타인 상해 보상", "휴업으로 인한 손실을 다뤄요."],
  ]);

  // 10. 과실상계와 경상사고에 관한 설명으로 옳지 않은 것은?
  lesson(10, 2, true, "경상사고 과실상계", "12급부터 14급, 이륜차 운전자는 제외", [
    ["ride", "두 바퀴도 차량운전자일까요?",
      ["car", "사고 유형", "경상사고", "이번 문제는 |경상사고의 과실상계 대상을 묻습니다."],
      ["moto", "상대 운전자", "이륜차 운전자", "승용차와 |이륜차가 부딪혔어요."],
      ["search", "확인할 조건", "등급과 운전자", "다친 정도뿐 아니라 |누가 운전했는지도 확인해요."],
    ],
    ["select", "경상사고 특례의 적용 범위",
      ["moto", "이륜차 운전자", "대상 제외", "이 기준에서 |이륜차 운전자는 빠집니다."],
      ["car", "해당 차량운전자", "12~14급", "대상은 |12급부터 14급까지의 차량운전자예요."],
      ["bike", "자전거 운전자", "역시 제외", "자전거를 탄 사람도 |이 범위에 넣지 않아요."],
    ],
    ["math", "별도 예시 · 대인Ⅰ 사망보험금",
      ["money", "상계 전 보험금", "4,000만 원", "과실상계 계산도 볼게요. 사망보험금이 |4천만 원입니다.", 1.0],
      ["bill", "피해자 과실 60% 차감", "1,600만 원", "과실 60%를 빼면 |1,600만 원이 남아요.", 0.4],
      ["shield", "대인Ⅰ 최저액 적용", "2,000만 원", "여기서는 최저액을 적용해 |2천만 원을 지급합니다.", 0.5],
    ],
  ], [
    ["12~14급 차량운전자", "제시된 상해 등급이 맞아요."],
    ["이륜차 운전자 제외", "이 기준의 대상에서 빠집니다."],
    ["이륜차 사고에도 적용", "이륜차까지 포함한 게 오류예요."],
    ["피해자 과실만큼 감액", "과실상계의 기본 뜻입니다."],
  ]);

  // 11. 다음 중 도난보험·동산종합보험에 대한 설명으로 옳은 것은?
  lesson(11, 1, false, "도난보험과 동산종합보험", "도난은 강도나 절도로 생긴 직접손해", [
    ["pair", "금고가 사라졌다면?",
      ["safe", "보관 중", "금고", "어제까지 가게에 있던 |금고가 사라졌습니다."],
      ["search", "원인 확인", "강도 또는 절도", "누군가 훔쳐 갔다면 |절도로 인한 피해죠."],
      ["shield", "도난보험", "직접손해", "도난보험은 강도나 절도로 입은 |직접손해를 보상합니다."],
    ],
    ["line", "시간 함정은 두 개예요",
      ["date", "장소를 비운 시간", "72시간 이상", "문제의 면책 기준은 |72시간 이상 자리를 비운 경우입니다."],
      ["clock", "일수로 바꾸면", "꼬박 3일", "하루가 24시간이니까 |꼬박 사흘이죠. 48시간과 구별해요."],
      ["search", "뒤늦게 발견한 손해", "사고 후 30일 경과", "사고가 난 뒤 |30일을 넘겨서 발견한 손해도 빠져요."],
    ],
    ["vs", "다른 사고와 섞지 마세요",
      ["house", "화재 중 분실", "도난보험 제외", "불을 피해 나오다 잃어버린 물건은 |화재 중 분실이에요."],
      ["car", "동산의 차량 충돌", "잡위험 제외", "동산종합보험에서도 |차량 충돌은 잡위험에서 빠져요."],
      ["file", "충돌 손해를 넣으려면", "별도 특약", "이 충돌 위험을 담보하려면 |특약을 따로 확인합니다."],
    ],
  ], [
    ["48시간 이상 비워도 보상", "72시간 이상이면 제외돼요."],
    ["강도와 절도의 직접손해", "도난보험의 핵심입니다."],
    ["화재 시 분실도 보상", "불이 났을 때의 분실은 제외해요."],
    ["차량 충돌도 잡위험", "별도 특약을 확인해야 해요."],
  ]);

  // 12. 수지상등과 대수의 법칙에 대한 다음 설명 중 옳지 않은 것은?
  lesson(12, 3, true, "수지상등과 대수의 법칙", "대수는 위험 예측, 수지상등은 수입과 지출의 균형", [
    ["pair", "관찰하는 사람이 늘어나면?",
      ["person", "한 사람", "사고 예측이 어려움", "내일 나 한 사람에게 |사고가 날지 맞히기는 어렵죠."],
      ["group", "많은 사람", "관찰 횟수 증가", "비슷한 조건의 사람을 |아주 많이 모아 보면 어떨까요?"],
      ["chart", "대수의 법칙", "위험률 예측", "사고 비율이 점점 안정돼서 |위험률을 예측할 수 있어요."],
    ],
    ["steps", "1인당 순보험료를 구해 봐요",
      ["money", "1년간 지급보험금", "1억 5,000만 원", "한 해 동안 지급한 보험금은 |1억 5천만 원입니다."],
      ["group", "나눌 인원", "5,000명", "이 돈을 |5천 명이 똑같이 부담한다고 해 볼게요."],
      ["coin", "총액을 인원수로 나누면", "한 사람당 3만 원", "1억 5천만 원을 5천으로 나누면 |한 사람당 3만 원이에요."],
    ],
    ["vs", "어느 원칙을 쓴 걸까요?",
      ["justice", "순보험료 총액과 보험금", "수지상등", "걷는 돈과 지급할 돈을 장기적으로 맞추는 게 |수지상등입니다."],
      ["chart", "관찰 횟수와 위험률", "대수의 법칙", "관찰이 많을수록 위험률 예측이 안정되는 건 |대수의 법칙이에요."],
      ["bill", "보험료를 올리는 제도?", "인상과 무관", "예측이 정확해진다고 |보험료가 꼭 오르지는 않아요."],
    ],
  ], [
    ["총 지급액을 인원으로 나누기", "예시의 순보험료 계산이 맞아요."],
    ["대수로 위험률 예측", "관찰 횟수가 많아지는 원리죠."],
    ["수지상등으로 보험료 산정", "수입과 지출의 균형을 맞춰요."],
    ["대수는 보험료 인상 제도", "예측 원리를 인상 제도로 바꿨어요."],
  ]);

  // 13. 2022년 7월 28일 이후 음주운전 사고의 사고부담금으로 맞는 것은?
  lesson(13, 3, false, "음주운전 사고부담금", "대인Ⅱ는 1억 원, 임의 대물은 5천만 원 한도", [
    ["crash", "음주운전 사고, 누가 부담할까요?",
      ["car", "시행 기준", "2022년 7월 28일", "문제에 나온 |2022년 7월 28일 이후 기준을 봅니다."],
      ["bill", "음주운전 사고", "사고부담금", "음주운전으로 피해가 생기면 |사고부담금이 문제 돼요."],
      ["person", "확인 순서", "의무와 임의", "금액부터 외우지 말고 |의무와 임의 부분을 나눠 보세요."],
    ],
    ["stack", "의무보험에서 지급한 돈",
      ["person", "대인배상Ⅰ", "지급보험금 전액", "대인배상Ⅰ에서 지급한 보험금은 |전액이 부담 대상이에요."],
      ["car", "대물배상 의무 부분", "지급보험금 전액", "대물의 의무 부분도 |지급한 보험금 전액입니다."],
      ["money", "대인Ⅰ에서 1억 원 지급", "부담금 1억 원", "가령 대인Ⅰ에서 1억 원을 지급했다면 |1억 원을 부담하죠."],
    ],
    ["bars", "임의 부분의 한도 비교",
      ["person", "대인배상Ⅱ", "1억 원", "대인배상Ⅱ의 사고부담금 한도는 |1억 원입니다.", 1.0],
      ["car", "대물배상 임의 부분", "5,000만 원", "대물의 임의 부분은 그 절반인 |5천만 원이에요.", 0.5],
      ["search", "5,000만 원의 자리", "대물 임의", "보기에서 5천만 원 옆에 |대물 임의라고 적힌 곳을 찾으세요.", 0.5],
    ],
  ], [
    ["대인Ⅱ 5천만 원", "대인Ⅱ의 한도는 1억 원이에요."],
    ["의무 대물 1억 원", "의무 부분은 지급액 전액이에요."],
    ["대인Ⅰ 부담금 없음", "대인Ⅰ에도 부담금이 있습니다."],
    ["임의 대물 5천만 원", "임의 부분의 한도가 맞아요."],
  ]);

  // 14. 자기부담금이 정률 20%, 최소 30만 원·최대 100만 원일 때 수리비 120만 원의 지급보험금은?
  lesson(14, 1, false, "자기부담금 계산", "최소 30만 원을 빼면 지급액은 90만 원", [
    ["drive", "수리비 120만 원, 얼마 받을까요?",
      ["car", "정비소 견적", "120만 원", "차를 수리했더니 |120만 원이 나왔습니다."],
      ["bill", "자기부담 비율", "20%", "내가 부담할 비율은 |20%예요."],
      ["money", "공제 범위", "30만~100만 원", "그런데 최소 |30만 원, 최대 100만 원이라는 조건이 더 있어요."],
    ],
    ["bars", "24만 원에서 멈추지 마세요",
      ["bill", "120만 원 × 20%", "24만 원", "120만 원의 20%는 |24만 원입니다.", 0.24],
      ["coin", "최소 자기부담금", "30만 원", "계산한 금액이 |최소 30만 원에 못 미쳐요.", 0.3],
      ["money", "최대 자기부담금", "100만 원", "100만 원은 상한이고 이번에 뺄 돈은 |하한인 30만 원이죠.", 1.0],
    ],
    ["math", "실제로 받는 금액",
      ["bill", "수리비", "120만 원", "처음 견적서의 |120만 원에서 시작합니다.", 1.0],
      ["coin", "최소액 적용", "− 30만 원", "계산한 24만 원 대신 |30만 원을 빼 주세요.", 0.25],
      ["money", "보험금", "90만 원", "남는 금액은 |90만 원이에요. 96만 원을 골랐다면 최소액을 놓친 거죠.", 0.75],
    ],
  ], [
    ["84만 원", "36만 원을 공제할 근거가 없어요."],
    ["90만 원", "최소액 30만 원을 뺀 값이에요."],
    ["96만 원", "정률만 적용한 계산이에요."],
    ["120만 원", "자기부담금을 빠뜨렸어요."],
  ]);

  // 15. 다음 중 유아교육기관종합보험에 대해 잘못 설명한 것은?
  lesson(15, 2, true, "유아교육기관종합보험", "상해는 원생, 배상책임은 시설 관리자의 책임", [
    ["pair", "유아원에서 넘어졌어요",
      ["school", "장소", "유아원", "유아원에서 |교육 활동을 하던 중입니다."],
      ["child", "보호 대상", "원생", "한 |원생이 넘어져 무릎을 다쳤어요."],
      ["hurt", "사고의 결과", "상해손해", "이 아이가 입은 상처는 |상해손해로 살펴봅니다."],
    ],
    ["vs", "다친 사람이 달라지면?",
      ["child", "원생 본인", "상해 담보 대상", "이 상해 담보의 피보험자는 |원생 본인이에요."],
      ["family", "학부모와 교사", "대상 밖", "옆에 있던 |학부모와 보육교사는 이 담보의 대상에서 빠져요."],
      ["search", "보호자까지 자동 포함?", "원생만 해당", "보호자까지 묶는 보기는 |범위를 넓힌 게 함정이죠."],
    ],
    ["steps", "관리 소홀로 다쳤다면?",
      ["school", "시설의 관리 상태", "관리 소홀", "이번에는 |시설을 제대로 관리하지 않아 사고가 났어요."],
      ["justice", "시설 관리자", "법률상 배상책임", "관리자에게 |법적으로 손해를 배상할 책임이 생겼습니다."],
      ["shield", "별도로 보장하는 항목", "배상책임 담보", "이 책임도 |배상책임 담보로 보장할 수 있어요."],
    ],
  ], [
    ["교육 중 원생 상해 보상", "원생이 다친 사례가 맞아요."],
    ["상해 피보험자는 원생", "보호받는 아이가 대상입니다."],
    ["배상책임을 담보하지 않음", "시설의 배상책임도 담보해요."],
    ["학부모는 상해 담보 제외", "원생의 부모는 포함되지 않아요."],
  ]);

  // 16. 자동차사고로 사망한 피해자가 만 70세일 때 대인배상Ⅱ의 사망 위자료는?
  lesson(16, 1, false, "대인Ⅱ 사망 위자료", "만 70세는 65세 이상, 위자료 5천만 원", [
    ["drive", "사망 위자료의 기준은 누구일까요?",
      ["car", "해당 담보", "대인배상Ⅱ", "자동차 사고로 인한 |대인배상Ⅱ 사망 위자료 문제입니다."],
      ["senior", "피해자 나이", "만 70세", "운전자 대신 |피해자의 나이를 보세요. 만 70세입니다."],
      ["age", "금액이 바뀌는 나이", "만 65세", "금액이 갈리는 경계는 |만 65세예요."],
    ],
    ["bars", "두 구간의 금액을 비교해요",
      ["person", "만 65세 미만", "8,000만 원", "피해자가 60세라면 65세 미만이니 |8천만 원이에요.", 1.0],
      ["senior", "만 65세 이상", "5,000만 원", "65세 이상부터는 |5천만 원으로 바뀌어요.", 0.625],
      ["money", "문제의 피해자 · 만 70세", "5,000만 원", "70세는 아래 구간과 같으니 |5천만 원입니다.", 0.625],
    ],
    ["vs", "딱 65세라면?",
      ["date", "만 64세 마지막 날", "65세 미만", "생일 전날까지는 |65세 미만입니다."],
      ["date", "만 65세 생일", "65세 이상", "생일 당일부터는 |65세 이상에 들어가요."],
      ["search", "‘이상’은 경곗값을 포함", "65세도 5천만 원", "그래서 딱 |65세도 5천만 원 쪽이에요."],
    ],
  ], [
    ["8천만 원", "65세 미만일 때의 금액이에요."],
    ["5천만 원", "70세는 이 구간에 속합니다."],
    ["1억 원", "두 위자료 구간에 없는 금액이죠."],
    ["3천만 원", "문제의 사망 위자료 기준과 달라요."],
  ]);

  // 17. 자동차손해배상보장사업의 내용으로 옳은 것은?
  lesson(17, 0, false, "자동차 양도와 보장사업", "차를 넘길 때 보험계약의 승계 여부도 확인", [
    ["handover", "차 열쇠만 건네면 끝일까요?",
      ["car", "중고차 매매", "자동차 양도", "타던 차를 |다른 사람에게 팔았습니다."],
      ["person", "차를 산 사람", "양수인", "이제 차를 |새 주인이 운전하겠죠."],
      ["key", "남은 절차", "보험계약 확인", "열쇠를 넘긴 뒤에도 |보험계약을 어떻게 할지 확인해야 해요."],
    ],
    ["steps", "보장사업은 언제 필요할까요?",
      ["hurt", "사고 피해자", "뺑소니 피해", "길을 가다 |뺑소니 차량에 다친 사람을 생각해 보세요."],
      ["search", "가해 차량을 모를 때", "보험 확인 곤란", "가해 차량을 모르니 |상대방 보험으로 처리하기 어렵죠."],
      ["shield", "무보험차 피해 등", "자동차손해배상 보장사업", "이런 피해자를 지원하는 것이 |자동차손해배상 보장사업입니다."],
    ],
    ["vs", "다른 보기는 무엇을 바꿨을까요?",
      ["person", "자동차상해", "나의 상해", "자동차상해는 |피보험자 쪽의 상해를 다룹니다."],
      ["book", "과실비율 인정기준", "판단 참고 자료", "과실비율 인정기준은 |사고 판단에 참고하는 자료예요."],
      ["justice", "법원의 확정판결과 비교", "서로 다름", "기준표가 그대로 |법원의 확정판결이 되는 건 아닙니다."],
    ],
  ], [
    ["양도 시 승계 여부 처리", "차를 넘길 때 확인할 내용입니다."],
    ["자동차상해로 상대방 보상", "피보험자 쪽의 상해를 다뤄요."],
    ["과실 기준이 확정판결", "기준표와 판결을 혼동했어요."],
    ["가해자 보험으로만 보상", "무보험 사고 피해도 지원해요."],
  ]);

  // 18. 기초서류와 감독과 관련하여 틀린 설명은?
  lesson(18, 3, true, "보험업 허가와 기초서류", "보험업은 허가, 기초서류는 신고나 보고", [
    ["pair", "무엇을 허가받는 걸까요?",
      ["bank", "회사를 세운 뒤", "보험업 시작", "새 회사가 |보험업을 시작하려고 합니다."],
      ["justice", "영업의 전제", "허가", "보험업을 하려면 |허가가 필요해요."],
      ["file", "상품을 만들 때", "기초서류", "그 회사가 상품을 만들며 작성하는 |기초서류도 똑같을까요?"],
    ],
    ["stack", "기초서류를 펼쳐 볼게요",
      ["book", "무엇을 보장할까?", "보험약관", "어떤 위험을 보장할지 고객과 약속한 문서가 |보험약관입니다."],
      ["bill", "돈을 어떻게 계산할까?", "보험료 등 산출방법서", "보험료와 책임준비금을 어떻게 계산하는지는 |산출방법서에 담아요."],
      ["sign", "내용을 바꿀 때", "변경 절차 준수", "이 문서들을 바꿀 때도 |정해진 절차를 따라야 해요."],
    ],
    ["select", "‘허가’의 자리를 찾으세요",
      ["file", "기초서류마다", "허가 필요?", "기초서류마다 |영업 허가를 받는다고 하면 틀려요."],
      ["list", "기초서류 절차", "신고 또는 보고", "기초서류에는 해당하는 |신고나 보고 절차를 적용해요."],
      ["bank", "허가를 받는 대상", "보험업 영위", "허가라는 단어는 |보험업을 하는 쪽에 붙여 기억하세요."],
    ],
  ], [
    ["보험업 영위에 허가 필요", "영업을 시작하는 절차예요."],
    ["약관과 산출방법서 포함", "둘 다 기초서류입니다."],
    ["변경할 때도 절차 준수", "수정할 때도 절차가 있어요."],
    ["기초서류에 금융위원회 허가", "금융위원회의 영업 허가와 섞었어요."],
  ]);

  // 19. 등록교육과 자격시험에 대한 다음 설명 중 옳지 않은 것은?
  lesson(19, 0, true, "등록교육과 자격시험", "등록교육에는 유효기간이 있어요", [
    ["pair", "교육을 받고 등록을 미룬다면?",
      ["book", "등록교육", "이수", "등록교육을 |끝까지 다 들었습니다."],
      ["date", "시간 경과", "등록 미신청", "그런데 등록을 신청하지 않고 |오래 기다렸어요."],
      ["clock", "확인할 것", "교육 유효기간", "나중에 등록하려면 |교육의 효력이 남았는지 봐야 해요."],
    ],
    ["line", "경력자 요건은 따로 봐요",
      ["date", "기준이 되는 날", "등록신청일", "경력을 따질 때는 |등록을 신청하는 날에 표시하세요."],
      ["search", "신청일에서 거꾸로", "최근 3년 이내", "그날부터 거꾸로 |최근 3년 안의 경력을 봐요."],
      ["agent", "손해보험 관계업무", "1년 이상", "이 기간에 손해보험 관계업무 경력이 |1년 이상인지 확인해요."],
    ],
    ["vs", "교육 이름에 따라 달라요",
      ["sign", "등록 전 교육", "유효기간 있음", "등록할 때 쓸 교육 실적에는 |유효기간이 있습니다."],
      ["book", "등록 후 보수교육", "2년마다", "등록한 뒤 보수교육은 |2년이 지날 때마다 받는 거죠."],
      ["search", "‘한번 들으면 평생’", "무기한은 틀림", "두 기간을 섞어서 |평생 유효하다고 고르면 안 돼요."],
    ],
  ], [
    ["등록교육은 무기한", "유효기간이 있다는 점을 놓쳤어요."],
    ["경력 요건 충족 시 시험 면제", "요건을 갖추면 교육으로 등록해요."],
    ["신청일 전 3년 이내 경력", "경력을 살피는 범위예요."],
    ["보수교육은 2년 주기", "등록한 뒤의 교육입니다."],
  ]);

  // 20. 다음 중 적합성·적정성 원칙에 대해 잘못 설명한 것은?
  lesson(20, 2, true, "적합성과 적정성", "권유할 때는 적합성, 직접 고르면 적정성", [
    ["transfer", "누가 먼저 상품을 골랐을까요?",
      ["agent", "상담사", "상품 권유", "상담사가 먼저 |이 상품을 추천했다고 해 볼게요."],
      ["senior", "고객", "은퇴 예정", "고객은 |은퇴를 앞두고 있어서 소득이 줄 수 있어요."],
      ["file", "권유에 앞서", "재무상황 파악", "먼저 고객의 |재무상황과 가입 목적부터 확인해야겠죠."],
    ],
    ["vs", "출발점이 다른 두 원칙",
      ["agent", "판매자가 먼저 권유", "적합성", "고객에게 맞는 상품을 권유하는 건 |적합성 원칙입니다."],
      ["person", "고객이 스스로 선택", "적정성", "권유 없이 고객이 직접 고른 경우에는 |적정성을 살펴요."],
      ["list", "적정성 판단 결과 부적정", "알리고 확인받기", "적정하지 않다면 그 사실을 |알리고 확인을 받아요."],
    ],
    ["select", "두 원칙이 담긴 법은?",
      ["book", "보기 속 법률", "상법", "세 번째 보기는 두 원칙을 |상법에 넣어 뒀어요."],
      ["justice", "판매 규제의 근거", "금융소비자보호법", "두 원칙은 |금융소비자보호법의 판매 규제입니다."],
      ["search", "문제의 줄임말", "금소법", "보기에서는 이 법을 줄여 |금소법이라고 부르죠."],
    ],
  ], [
    ["권유 전 재무상황 파악", "적합한 권유에 필요한 정보예요."],
    ["고객 요청과 적정성", "고객이 직접 선택한 경우예요."],
    ["두 원칙의 근거는 상법", "금소법을 상법으로 바꿨어요."],
    ["고객에게 맞는 상품 권유", "적합성의 설명이 맞아요."],
  ]);

  // 21. 다음 중 보험금 지급 절차의 설명으로 알맞은 것은?
  lesson(21, 3, false, "가지급보험금", "문제의 핵심은 지급 지연 예상과 가지급 50%", [
    ["back", "보험금 심사가 길어진다면?",
      ["person", "청구인", "서류 접수", "치료를 마치고 |청구서류를 냈습니다."],
      ["bank", "보험회사", "추가 조사", "보험회사에서 |추가 조사가 필요하다고 하네요."],
      ["clock", "지급기일 초과", "지연 예상", "지급기일을 넘길 게 분명하다면 |일부를 먼저 청구할 수 있어요."],
    ],
    ["bars", "지급할 금액이 100만 원이라면?",
      ["bill", "약관상 지급할 금액 예시", "100만 원", "예를 들어 약관상 지급할 금액을 |100만 원으로 잡아 볼게요.", 1.0],
      ["coin", "먼저 지급하는 비율", "50%", "청구인이 요청하면 이 금액의 |50%를 먼저 지급하는 예시예요.", 0.5],
      ["money", "가지급 후 정산", "먼저 50만 원", "먼저 받은 |50만 원은 나중에 최종 보험금에서 빼요.", 0.5],
    ],
    ["vs", "무엇의 절반인지도 중요해요",
      ["file", "문제은행의 표현", "청구금액", "보기에는 기준이 |청구금액이라고 적혀 있어요."],
      ["book", "손해보험협회 안내", "약관상 지급할 금액", "실제 기준은 약관을 보세요. 협회는 |지급할 금액으로 설명합니다."],
      ["search", "보기의 30%와 비교", "출제 의도는 50%", "보기 중에서는 |50%를 제시한 답을 고르는 문제예요."],
    ],
  ], [
    ["대리청구인 지정은 무제한", "지정 요건을 확인해야 해요."],
    ["항상 30일 이내 지급", "지급기일은 담보에 따라 달라요."],
    ["가지급 비율은 30%", "문제가 묻는 비율은 절반이에요."],
    ["지연이 예상되면 50% 가지급", "문제은행에서 절반을 제시한 보기예요."],
  ]);

  // 22. 다음 중 자기계약 금지와 모집의 범위에 대한 설명으로 옳은 것은?
  lesson(22, 1, false, "자기계약 금지와 보험모집", "자기계약 비중은 보험료 누계액의 50% 초과", [
    ["pair", "자신을 위한 계약만 모집한다면?",
      ["agent", "모집하는 쪽", "자기계약", "자기 자신을 위한 계약을 모으는 |자기계약을 볼게요."],
      ["file", "판단할 내용", "주된 목적인가?", "한 건이 있느냐보다 |모집의 주된 목적인지가 중요해요."],
      ["chart", "비중을 따지는 기준", "보험료 누계액", "계약 건수를 세지 않고 |보험료를 누적해 비교합니다."],
    ],
    ["bars", "전체 보험료가 100만 원이라면?",
      ["money", "보험료 누계액", "100만 원", "모집한 계약의 보험료를 합쳐 |100만 원이라고 할게요.", 1.0],
      ["coin", "자기계약 50만 원", "정확히 50%", "자기계약이 50만 원이라면 |딱 절반이니 초과는 아니죠.", 0.5],
      ["bill", "자기계약 60만 원", "50% 초과", "60만 원이면 |절반을 넘겨 주된 목적으로 봅니다.", 0.6],
    ],
    ["vs", "보기와 법 조문의 주체를 구분해요",
      ["person", "문제은행 ②의 표현", "보험회사 임직원", "문제은행은 |보험회사 임직원이라고 쓴 두 번째 보기를 답으로 둡니다."],
      ["book", "보험업법 제101조", "대리점과 중개사", "실제 보험업법 제101조의 주체는 |보험대리점과 보험중개사예요."],
      ["search", "출제 의도", "자기계약 위주 모집 금지", "핵심은 |자기계약을 주목적으로 삼지 못한다는 점이에요."],
    ],
  ], [
    ["보험료의 30%가 기준", "절반을 넘는지가 기준이에요."],
    ["자기계약 위주 모집 금지", "출제 의도상 답이지만 주체에 주의해요."],
    ["보험금 지급 심사도 모집", "지급 심사는 계약 모집과 달라요."],
    ["계약 중개는 모집에서 제외", "계약 체결을 중개하는 것도 모집이에요."],
  ]);

  // 23. 다음 중 특별이익 제공 금지의 설명으로 알맞은 것은?
  lesson(23, 3, false, "특별이익 제공 한도", "첫해 보험료의 10%와 3만 원 중 작은 금액", [
    ["transfer", "4만 원짜리 선물, 가능할까요?",
      ["agent", "모집인", "계약을 권유", "모집인이 보험계약을 권하면서 |선물을 약속했어요."],
      ["person", "고객의 첫해 보험료", "100만 원", "이 고객이 첫해에 낼 보험료는 |100만 원입니다."],
      ["gift", "제안한 사은품", "4만 원", "선물 가격은 |4만 원이에요. 한도를 계산해 볼까요?"],
    ],
    ["bars", "두 기준을 나란히 놓으세요",
      ["bill", "첫해 보험료의 10%", "10만 원", "100만 원에서 10%를 계산하면 |10만 원입니다.", 1.0],
      ["coin", "일반 금품 기준", "3만 원", "이제 문제에 나온 다른 기준인 |3만 원과 비교해요.", 0.3],
      ["gift", "둘 중 작은 금액", "3만 원", "두 막대 중 |짧은 쪽이 한도예요. 4만 원은 넘치죠.", 0.3],
    ],
    ["bars", "첫해 보험료가 20만 원이라면?",
      ["money", "비교할 고정 기준", "3만 원", "이번에도 먼저 |3만 원이라는 기준을 놓아요.", 1.0],
      ["bill", "20만 원의 10%", "2만 원", "첫해 보험료가 20만 원이면 10%는 |2만 원이죠.", 0.667],
      ["gift", "작은 금액을 선택", "2만 원", "이번에는 한도가 |2만 원입니다. 늘 3만 원은 아니에요.", 0.667],
    ],
  ], [
    ["약관 설명도 특별이익", "약관 설명은 지켜야 할 의무죠."],
    ["제공한 사람만 처벌", "요구해 받은 사람도 처벌될 수 있어요."],
    ["형사처벌은 없다", "형사처벌 규정도 있습니다."],
    ["10%와 3만 원 중 적은 쪽", "두 기준 중 작은 금액을 골라요."],
  ]);

  // 24. 광고 규제와 개인정보 보호에 관해 옳게 서술한 것은?
  lesson(24, 0, false, "광고와 개인정보", "동의받은 수집 목적 안에서 이용", [
    ["block", "가입 상담을 위해 남긴 번호",
      ["person", "고객", "상담 요청", "고객이 |가입 상담을 받으려고 전화번호를 남겼어요."],
      ["agent", "다른 회사", "마케팅 희망", "다른 회사도 이 번호로 |상품을 소개하고 싶어 합니다."],
      ["lock", "최초 동의", "목적 범위 확인", "처음 받은 동의가 |어디까지인지 확인해야겠죠."],
    ],
    ["steps", "동의를 받은 범위를 따라가요",
      ["file", "수집할 때", "목적을 알리기", "먼저 어떤 목적으로 정보를 쓸지 |고객에게 알립니다."],
      ["list", "동의한 상담에 이용", "목적 안에서 사용", "고객이 동의한 |상담 목적으로 사용해요."],
      ["sign", "다른 회사에 마케팅용 제공", "별도 동의 확인", "다른 회사에 마케팅용으로 넘기려면 |별도 동의를 확인해야 합니다."],
    ],
    ["select", "광고 문구도 살펴보세요",
      ["ban", "보장 조건을 숨기고", "무조건 100%?", "보장 조건이 있는데 |무조건 백 퍼센트라고 하면 오해를 낳아요."],
      ["book", "사실에 맞게", "조건을 명확히", "광고에서도 |보장 조건을 정확히 알려야 합니다."],
      ["justice", "금소법의 판매 규제", "광고 규제 포함", "광고 규제도 |금소법의 여섯 가지 판매 규제에 들어갑니다."],
    ],
  ], [
    ["수집한 목적 안에서 이용", "이용 범위를 지킨 설명이에요."],
    ["과장 광고 허용", "소비자를 오인시킬 수 없어요."],
    ["제3자 제공에 동의 불필요", "처음 동의로 전부 허용되지 않아요."],
    ["판매 규제에서 광고 제외", "광고도 규제 대상이에요."],
  ]);

  // 25. 자동차 의무보험의 가입의무가 면제되는 경우는?
  lesson(25, 0, false, "자동차 의무보험 면제", "도난 신고 사실을 처분청에 서류로 입증", [
    ["theft", "주차한 차가 사라졌어요",
      ["car", "자동차 보유", "의무보험 가입", "차를 보유하고 있다면 |의무보험에 가입해야 하죠."],
      ["search", "차가 사라진 이유", "도난", "그런데 주차해 둔 차를 |도난당했습니다."],
      ["file", "면제를 받으려면?", "입증 서류", "이때 면제 여부를 가르는 건 |입증할 서류예요."],
    ],
    ["line", "신고에서 입증까지",
      ["person", "자동차 보유자", "도난 신고", "차가 없다는 말만 하지 말고 먼저 |도난 신고를 합니다."],
      ["list", "신고한 사실", "증빙서류 확보", "신고한 사실을 확인할 수 있는 |서류를 준비해요."],
      ["bank", "서류를 제시할 곳", "처분청", "그 서류로 |처분청에 입증한 경우를 고르세요."],
    ],
    ["vs", "운전하지 않으면 자동 면제일까요?",
      ["plane", "해외 장기 체류", "그 자체로는 부족", "오랫동안 해외에 나갔다고 |자동으로 면제되지는 않아요."],
      ["ban", "면허 정지", "보유는 계속", "면허가 정지돼도 |차를 보유한 사실은 그대로죠."],
      ["date", "공휴일에 만료 예정", "미리 갱신", "만료일이 휴일이라면 |그 전에 갱신해야 공백을 피할 수 있어요."],
    ],
  ], [
    ["도난 신고를 서류로 입증", "신고와 입증이 모두 들어 있어요."],
    ["장기 해외 체류", "체류 사실만으로 부족해요."],
    ["면허 정지 기간", "정지 자체가 면제 사유는 아니에요."],
    ["공휴일에 만료", "휴일이 자동으로 기간을 늘리지 않아요."],
  ]);

  // 26. 다음 중 특별이익 제공 금지에 대해 잘못 설명한 것은?
  lesson(26, 3, true, "특별이익과 설명의무", "약관을 건네고 설명하는 일은 법상 의무", [
    ["transfer", "계약할 때 건넨 두 가지",
      ["agent", "모집인", "청약 상담", "청약 상담을 마친 모집인이 |고객에게 뭔가를 건넵니다."],
      ["person", "계약자", "중요 내용 확인", "계약자가 |보장 내용을 이해할 수 있게 설명하면서요."],
      ["book", "건넨 것", "보험약관", "건넨 물건은 |보험약관입니다. 이게 특별한 혜택일까요?"],
    ],
    ["vs", "의무와 유인책의 차이",
      ["file", "약관 교부와 설명", "지켜야 할 의무", "약관을 건네고 중요한 내용을 설명하는 건 |법상 의무예요."],
      ["gift", "계약 조건으로 금품 약속", "특별이익 주의", "반면 계약하는 대가로 |한도 밖의 선물을 약속하면 문제가 됩니다."],
      ["bill", "기초서류에 정해진 할인", "허용되는 할인", "기초서류에 명시된 할인은 |임의로 주는 특별이익과 구별해요."],
    ],
    ["stack", "위반하면 어떤 처벌이 있을까요?",
      ["justice", "금지 규정", "보험업법", "특별이익 제공을 금지하는 법은 |보험업법이에요."],
      ["clock", "징역형 상한", "3년 이하", "위반 시 |3년 이하의 징역에 처할 수 있어요."],
      ["money", "또는 벌금형 상한", "3천만 원 이하", "또는 |3천만 원 이하의 벌금입니다. 두 숫자를 짝지어 보세요."],
    ],
  ], [
    ["3년 이하 징역 또는 3천만 원 이하 벌금", "형사처벌 기준을 맞게 제시했어요."],
    ["기초서류상 할인은 제외", "정해진 할인이라는 조건이 있어요."],
    ["보험업법에서 금지", "금지 규정의 근거가 맞아요."],
    ["약관 교부와 설명이 특별이익", "의무를 혜택으로 바꾼 게 오류예요."],
  ]);

  // 27. 보험약관의 인쇄 조항과 수기 조항이 모순될 때 우선하는 것은?
  lesson(27, 0, false, "약관과 특별약정", "인쇄 조항과 다른 개별 합의는 수기 조항 우선", [
    ["pair", "같은 계약서에 조건이 두 개예요",
      ["book", "기본 조건", "인쇄된 약관", "보험회사가 미리 만든 |인쇄 약관을 펼쳐 볼게요."],
      ["sign", "따로 합의한 내용", "수기 특별약정", "당사자끼리 다른 조건에 합의하고 |손으로 써 넣었어요."],
      ["search", "두 내용이 모순", "무엇이 우선?", "두 내용이 서로 맞지 않으면 |어느 쪽을 따를까요?"],
    ],
    ["select", "펜으로 쓴 사실보다 중요한 것",
      ["file", "모두에게 적용할 문구", "인쇄 조항", "인쇄 조항은 |여러 계약에 공통으로 쓰려고 만든 문구예요."],
      ["sign", "당사자 사이의 합의", "수기 조항 우선", "이 계약에 맞춰 |별도로 합의한 조항이 우선합니다."],
      ["list", "우선하는 이유", "개별 합의", "글씨체 때문이 아니라 |당사자가 따로 합의했기 때문이죠."],
    ],
    ["vs", "문장이 애매하다면 다른 원칙",
      ["sign", "두 조항이 서로 모순", "개별 약정 우선", "서로 모순된 두 조항 중에서는 |개별 약정을 먼저 봐요."],
      ["search", "문구 자체가 불명확", "작성자 불이익", "문구의 뜻이 분명하지 않을 때는 |작성자 불이익 원칙입니다."],
      ["person", "보험회사가 작성했다면", "고객에게 유리하게", "약관을 회사가 썼다면 |고객에게 유리한 쪽으로 해석해요."],
    ],
  ], [
    ["수기 조항", "따로 합의한 특별약정이 우선해요."],
    ["인쇄 조항", "공통 약관보다 개별 합의가 앞서요."],
    ["보험회사 해석", "회사 혼자 결정하지 않아요."],
    ["판결 전에는 인쇄 조항", "판결을 기다린다는 조건은 없어요."],
  ]);

  // 28. 다음 중 고지의무에 대해 잘못 설명한 것은?
  lesson(28, 1, true, "고지의무 위반과 해지권", "위반을 안 날부터 1개월, 계약 성립부터 3년", [
    ["pair", "두 개의 시계를 켜세요",
      ["sign", "청약서 작성", "질문에 답변", "가입하면서 청약서에 있는 |건강 질문에 답하고 있습니다."],
      ["heart", "질문받은 병력", "고혈압 누락", "알고 있던 |고혈압 병력을 일부러 숨겼다고 해 볼게요."],
      ["search", "보험회사", "뒤늦게 발견", "나중에 회사가 |위반 사실을 알았어요. 언제까지 해지할 수 있을까요?"],
    ],
    ["vs", "출발점에 따라 달라지는 기간",
      ["clock", "위반을 안 날부터", "1개월 이내", "보험회사가 위반을 알게 된 날부터 |한 달 안입니다."],
      ["date", "계약 성립일부터", "3년 이내", "계약을 맺은 날부터는 |3년 안이어야 합니다."],
      ["list", "해지권 행사", "두 기한 모두 충족", "두 기간 중 하나만 넉넉하면 될까요? |둘 다 지나지 않아야 해요."],
    ],
    ["steps", "해지와 보험금 지급을 구별해요",
      ["ban", "보기의 해지 기한", "안 날부터 3개월?", "보기에는 안 날부터 |세 달이라고 적혀 있어요."],
      ["clock", "바르게 고치면", "안 날부터 1개월", "이걸 |한 달로 바로잡으면 됩니다."],
      ["shield", "사고에 영향이 없음이 증명됨", "보험금 지급", "위반이 사고에 영향을 주지 않았음이 증명되면 |보험금은 지급해요."],
    ],
  ], [
    ["사고에 영향 없음이 증명되면 지급", "해지와 지급을 구분한 보기예요."],
    ["안 날부터 3개월", "한 달을 세 달로 바꿨어요."],
    ["청약서의 질문사항", "문제는 서면 질문을 다룹니다."],
    ["사실대로 답변", "고지의무의 기본입니다."],
  ]);

  // 29. 다음 중 보험계약의 법적 성질의 설명으로 알맞은 것은?
  lesson(29, 1, false, "보험계약의 법적 성질", "대가가 있으면 유상, 합의로 성립하면 낙성", [
    ["transfer", "보험료를 낸 대가로 뭘 받을까요?",
      ["person", "계약자", "보험료 납입", "계약자는 약속한 대로 |보험료를 냅니다."],
      ["bank", "보험회사", "위험 인수", "보험회사는 그 대가로 |계약에서 정한 위험을 맡아요."],
      ["money", "보험사고 발생", "보험금 지급", "보험사고가 생기면 약속한 |보험금을 지급하죠."],
    ],
    ["vs", "질문이 ‘대가’인지 ‘성립’인지",
      ["coin", "서로 대가를 주고받음", "유상계약", "보험료와 보험금이 대가관계에 있으니 |유상계약입니다."],
      ["sign", "청약과 승낙으로 성립", "낙성계약", "청약과 승낙이 맞으면 성립하니 |낙성계약이기도 해요."],
      ["list", "한 계약의 두 성질", "유상과 낙성", "묻는 기준이 달라서 |두 성질을 동시에 가집니다."],
    ],
    ["line", "첫 보험료를 아직 안 냈다면?",
      ["file", "가입 의사 표시", "청약", "가입하고 싶다는 뜻을 밝히는 게 |청약입니다."],
      ["list", "회사가 받아들임", "승낙으로 성립", "회사가 이를 |승낙하면 계약이 성립해요."],
      ["clock", "실제로 보장이 시작되는 때", "책임 개시와 구별", "첫 보험료와 관련된 |보장 개시 시점은 별개로 따져요."],
    ],
  ], [
    ["무상계약", "보험료라는 대가가 있어요."],
    ["보험료와 보험금은 대가관계", "그래서 유상계약입니다."],
    ["돈을 내야 성립하는 요물계약", "청약과 승낙으로 성립해요."],
    ["모호하면 보험회사에 유리", "약관 작성자에게 불리하게 해석해요."],
  ]);

  // 30. 우수인증설계사(CIC)와 판매 프로세스와 관련하여 틀린 설명은?
  lesson(30, 2, true, "우수인증설계사 선발", "같은 회사 근속 3년 이상, 인증 기간은 1년", [
    ["pair", "실적은 좋은데 근속이 2년이라면?",
      ["agent", "설계사", "같은 회사 근무", "한 설계사가 |같은 회사에서 꾸준히 일해 왔어요."],
      ["date", "현재 근속", "2년", "실적은 훌륭하지만 근속 기간이 |2년입니다."],
      ["medal", "우수인증설계사", "근속 요건 미달", "지금은 |근속 요건에 못 미쳐 인증받기 어려워요."],
    ],
    ["stack", "선발 조건을 하나씩 확인해요",
      ["bank", "동일 회사 근속", "3년 이상", "우선 같은 회사에서 |3년 이상 근무해야 합니다."],
      ["justice", "최근 3년간", "법령 위반 없음", "최근 3년 동안 |법령 위반도 없어야 해요."],
      ["list", "품질보증해지와 민원해지", "각각 0건", "품질보증해지와 민원해지도 |각각 영 건인지 확인합니다."],
    ],
    ["vs", "1년은 어디서 나온 숫자일까요?",
      ["agent", "선발 전 근속 요건", "3년 이상", "선발되기 전 같은 회사에서 일하는 기간은 |3년 이상입니다."],
      ["medal", "6월부터 이듬해 5월", "인증 기간 1년", "6월부터 이듬해 5월까지 |1년은 인증 기간이에요."],
      ["group", "모집 절차의 첫 단계", "가망고객 발굴", "함께 나온 판매 절차의 출발점은 |가망고객 발굴입니다."],
    ],
  ], [
    ["가망고객 발굴부터 시작", "모집 절차의 첫 단계가 맞아요."],
    ["두 보험협회 공동 운영", "생명보험협회와 손해보험협회예요."],
    ["같은 회사에서 1년이면 충분", "인증 기간과 근속 기간을 섞었어요."],
    ["동일 회사 3년 이상", "근속에 필요한 기간입니다."],
  ]);

  // 31. 장애인 및 장기기증자 보험가입 차별금지센터에 신고할 수 없는 자는?
  lesson(31, 0, true, "가입 차별 신고 주체", "차별을 당한 당사자와 그 대리인이 신고", [
    ["pair", "차별을 당했을 때 누가 신고할까요?",
      ["person", "신청인", "가입 거절", "장애만을 이유로 |가입을 거절당한 상황을 생각해 보세요."],
      ["file", "구제 절차", "차별 신고", "이때 부당한 차별에 대해 |신고할 수 있습니다."],
      ["bank", "신고를 받는 곳", "차별금지센터", "신고를 받는 곳은 |보험가입 차별금지센터입니다."],
    ],
    ["stack", "신고할 수 있는 세 보기를 지워요",
      ["person", "차별을 당한 당사자", "장애인 본인", "차별을 직접 겪은 |장애인 본인이 신고할 수 있어요."],
      ["heart", "장기기증을 이유로 차별", "장기기증자", "장기기증을 이유로 차별받은 |장기기증자도 해당해요."],
      ["sign", "당사자가 위임한 사람", "대리인", "당사자가 직접 하기 어렵다면 |대리인도 신고할 수 있죠."],
    ],
    ["select", "직함만 보고 고르면 헷갈려요",
      ["agent", "회사에 근무한다는 이유만으로", "보험회사 직원", "단순히 |보험회사 직원이라는 자격으로는 신고 주체가 되지 않아요."],
      ["file", "당사자를 대신할 권한", "대리인", "대리인은 당사자를 |대신할 권한을 받은 경우입니다."],
      ["search", "‘신고할 수 없는 자’", "직원 자격만 제시", "문제는 신고할 수 없는 사람을 묻습니다. |직원만 남네요."],
    ],
  ], [
    ["보험회사 직원", "직원 자격 자체는 신고 근거가 없어요."],
    ["장애인 본인", "직접 신고할 수 있습니다."],
    ["장기기증자", "차별금지 대상에 포함돼요."],
    ["장애인의 대리인", "위임받아 신고할 수 있어요."],
  ]);

  // 32. 보험회사가 장애를 이유로 가입을 거절하는 것은?
  lesson(32, 1, false, "보험가입 차별금지", "장애만을 이유로 가입을 거절하면 차별", [
    ["block", "가입 거절의 이유를 보세요",
      ["person", "고객", "보험 가입 신청", "한 고객이 |보험 가입을 신청했습니다."],
      ["bank", "보험회사의 대답", "가입 거절", "보험회사가 신청을 |거절했어요. 이유를 들어 볼까요?"],
      ["ban", "거절 사유", "장애가 있다는 이유", "다른 근거 없이 |장애가 있다는 이유 하나만 들었어요."],
    ],
    ["select", "거절의 근거가 핵심이에요",
      ["ban", "장애만 보고 일괄 거절", "부당한 차별", "개별 사정도 살피지 않은 채 장애만 보고 거절하면 |부당한 차별이에요."],
      ["search", "심사에서 살필 것", "객관적 근거", "가입 심사에는 |객관적으로 설명할 수 있는 근거가 필요합니다."],
      ["justice", "계약 자유를 내세워도", "부당한 차별 금지", "계약의 자유가 있어도 |부당한 차별까지 허용되진 않아요."],
    ],
    ["steps", "같은 원칙을 적용해 볼게요",
      ["heart", "다른 사례", "장기기증자", "이번에는 신청인이 |장기기증자라고 해 볼게요."],
      ["file", "기증 사실만으로 거절", "부당한 차별", "기증했다는 사실만으로 부당하게 거절하는 것도 |차별에 해당해요."],
      ["bank", "당사자와 대리인", "센터에 신고 가능", "당사자나 대리인은 |차별금지센터에 신고할 수 있어요."],
    ],
  ], [
    ["정당한 인수거절", "장애만으로 정당화할 수 없어요."],
    ["금지되는 차별행위", "거절한 이유가 문제입니다."],
    ["계약 자유의 범위", "차별 금지 원칙을 지켜야 해요."],
    ["아무 문제 없음", "부당한 가입 거절에 해당해요."],
  ]);

  // 33. 피보험이익과 보험가액에 대해 옳지 않게 설명한 것은?
  lesson(33, 1, true, "피보험이익과 보험가액", "피보험이익은 경제적 이해관계, 보험가액은 가치", [
    ["store", "내 가게를 팔고 나면?",
      ["house", "보험의 목적", "내 건물", "내가 소유한 |가게 건물이 한 채 있어요."],
      ["key", "소유권 이전", "건물 매도", "이 건물을 팔고 |소유권도 완전히 넘겼습니다."],
      ["person", "이전 소유자", "손해를 볼까?", "이후 불이 났을 때 |건물값만큼 손해 보는 사람은 누구일까요?"],
    ],
    ["vs", "같은 건물, 소유자만 바뀌었어요",
      ["person", "팔기 전 소유자", "경제적 이해관계", "팔기 전에는 건물이 타면 내가 손해를 봐요. 이게 |피보험이익이에요."],
      ["key", "매도 후 다른 권리도 없음", "소유 이익 소멸", "다 넘기고 다른 권리가 남지 않았다면 |소유자로서의 이익은 사라져요."],
      ["money", "사고 당시의 교환가치", "보험가액", "건물 자체가 사고 당시 얼마였느냐는 |보험가액입니다."],
    ],
    ["steps", "두 질문으로 나눠 보세요",
      ["search", "누가 손해를 보나?", "피보험이익", "누가 경제적 손해를 입는가? |피보험이익을 묻고 있어요."],
      ["bill", "재산의 가치는 얼마인가?", "보험가액", "얼마짜리 재산인가? |보험가액을 묻고 있죠."],
      ["house", "건물 화재 사례의 분야", "손해보험", "방금 본 건물 화재는 |손해보험이에요. 생명보험에만 적용될 리 없죠."],
    ],
  ], [
    ["경제적 이해관계", "피보험이익의 뜻이 맞아요."],
    ["생명보험에만 적용", "손해보험의 핵심 개념이에요."],
    ["이익이 없으면 보험금 제한", "손해 볼 이해관계가 필요해요."],
    ["사고 당시의 교환가치", "보험가액에 관한 설명입니다."],
  ]);

  // 34. 간병보험과 치매 기준의 내용으로 옳은 것은?
  lesson(34, 3, false, "간병보험과 치매 기준", "치매나 중풍 등으로 간병이 필요한 상태를 보장", [
    ["transfer", "언제 다른 사람의 도움이 필요할까요?",
      ["senior", "어르신", "치매 또는 중풍", "어르신이 |치매나 중풍으로 일상생활에 어려움을 겪고 계세요."],
      ["care", "생활 속 도움", "간병 필요", "식사나 이동을 도와줄 |간병이 필요한 상태입니다."],
      ["shield", "간병보험", "질병도 대상", "간병보험은 사고로 다친 경우 외에 |질병으로 간병이 필요할 때도 살펴요."],
    ],
    ["bars", "문제에서 제시한 치매 척도",
      ["file", "CDR 0.5점", "중증 아님", "문제의 점수표에서 |영 점 오 점은 중증에 들어가지 않아요.", 0.1],
      ["list", "CDR 1~2점", "경증 구간", "이 문제는 |1점부터 2점을 경증으로 분류해요.", 0.4],
      ["chart", "CDR 4점 예시", "중증 구간", "4점은 문제에서 제시한 |3점부터 5점의 중증 구간에 들어갑니다.", 0.8],
    ],
    ["vs", "등급과 점수의 방향을 보세요",
      ["file", "장기요양등급 예시", "1~2등급", "문제 해설에서 중증에 연결한 장기요양등급은 |1등급과 2등급이에요."],
      ["chart", "CDR 점수 예시", "3~5점", "반면 중증에 연결한 |점수는 3점에서 5점입니다."],
      ["book", "실제 간병 보장 기준", "가입 약관 확인", "등급과 점수는 다른 척도예요. 실제 보장은 |가입 약관을 확인하세요."],
    ],
  ], [
    ["0.5점이 중증", "제시한 중증 구간에 못 미쳐요."],
    ["상해만 보장", "질병으로 인한 간병도 다뤄요."],
    ["중증은 1~2점", "문제에서 경증으로 분류한 점수예요."],
    ["치매나 중풍 등 간병 상태", "간병보험의 목적과 맞아요."],
  ]);

  // 35. 실손의 독립책임액 비례보상에 관해 옳게 서술한 것은?
  lesson(35, 0, false, "실손보험 비례보상", "실손 지급액의 합계는 실제 부담 의료비 이내", [
    ["pair", "실손 두 개면 두 배를 받을까요?",
      ["hospital", "병원에 낸 돈", "300만 원", "치료비로 |300만 원을 냈습니다. 전부 보장 대상이라고 할게요."],
      ["file", "가입 계약", "실손보험 2개", "실손보험을 |두 회사에 하나씩 가입했어요."],
      ["bill", "영수증", "한 장", "계약은 둘이어도 |병원에 낸 돈은 그대로죠."],
    ],
    ["vs", "독립책임액부터 구해요",
      ["bank", "가 회사만 있다면", "300만 원", "가 회사 계약만 있을 때 받을 돈은 |300만 원입니다."],
      ["bank", "나 회사만 있다면", "300만 원", "나 회사도 단독으로 |300만 원을 지급할 조건이에요."],
      ["justice", "각각 단독으로 책임질 금액", "같은 비율로 분담", "이렇게 단독으로 책임질 금액이 같으니 |반씩 분담해요."],
    ],
    ["split", "영수증 한 장을 반으로 나누면",
      ["bill", "실제 의료비 한도", "300만 원", "합계가 넘을 수 없는 선은 |300만 원입니다.", 1.0],
      ["coin", "가 회사 부담분", "150만 원", "가 회사가 절반인 |150만 원을 냅니다.", 0.5],
      ["money", "나 회사 부담분", "150만 원", "나 회사도 |150만 원이에요. 합하면 원래 의료비와 같죠.", 0.5],
    ],
  ], [
    ["실제 부담 의료비 한도", "두 회사 합계가 의료비 안에 있어요."],
    ["합계가 의료비 초과 가능", "두 배로 보상하지 않습니다."],
    ["독립책임액은 가입금액", "계약 하나만 있을 때의 지급액이에요."],
    ["실손보험은 정액 지급", "실제 손해를 기준으로 해요."],
  ]);

  // 36. 질병보험 상품에 관해 옳게 서술한 것은?
  lesson(36, 3, false, "질병보험 상품", "문제의 비교 조건에서 어린이보험료가 상대적으로 낮아요", [
    ["pair", "같은 보장이라면 보험료는?",
      ["child", "비교 대상", "어린이", "문제에 나온 |어린이보험을 성인 상품과 비교해 볼게요."],
      ["person", "비교 대상", "성인", "비슷한 보장을 받는 |성인을 옆에 놓아 봅니다."],
      ["chart", "문제에서 비교하는 것", "질병 발생률", "보기의 근거는 나이 자체보다 |질병 발생률의 차이예요."],
    ],
    ["steps", "발생률이 낮다는 조건을 따라가요",
      ["child", "이 문항의 가정", "상대적으로 낮은 발생률", "보기에서는 어린이의 질병 발생률이 |더 낮다고 가정합니다."],
      ["bill", "비슷한 보장 조건", "예상 지급액 감소", "같은 금액을 보장한다면 |예상되는 지급액도 줄 수 있겠죠."],
      ["money", "보기의 결론", "보험료가 상대적으로 낮음", "그래서 이 비교에서는 |보험료가 상대적으로 낮다고 설명해요."],
    ],
    ["stack", "나머지 상품의 함정",
      ["heart", "태아보험", "출생 전 가입 가능", "태아보험은 |출생 전에 가입할 수 있습니다."],
      ["tooth", "치아보험", "치료별 한도 확인", "치아보험은 |치료 항목과 한도가 정해져 있어요."],
      ["file", "10대 질병 진단비", "정해진 질병 진단", "진단비는 약관에서 정한 |질병의 진단이 기준입니다."],
    ],
  ], [
    ["태아보험은 출생 후에만", "출생 전에도 가입할 수 있어요."],
    ["치과 치료 모두 전액 보상", "보장 항목과 한도가 있어요."],
    ["질병 진단비를 상해에만 지급", "약관이 정한 질병을 봅니다."],
    ["어린이보험료가 상대적으로 낮음", "문제의 발생률 비교에 맞는 답이에요."],
  ]);

  // 37. 제3보험의 가입제한의 내용으로 옳은 것은?
  lesson(37, 1, false, "15세 미만자의 의료비 보장", "15세 미만이라도 상해와 질병 의료비는 가입 가능", [
    ["pair", "초등학생의 병원비도 가입할 수 있나요?",
      ["child", "피보험자", "만 10세", "열 살 아이가 |병원비를 보장받을 수 있는지 묻고 있어요."],
      ["hospital", "질병으로 입원", "치료비 발생", "아이가 병으로 입원하면 |치료비가 들겠죠."],
      ["bill", "가입하려는 담보", "질병 의료비", "지금 가입하려는 건 바로 |이 의료비를 보장하는 계약입니다."],
    ],
    ["vs", "같은 아이, 다른 보험사고",
      ["hospital", "다치거나 아파서 치료", "보장 가능", "다치거나 아파서 치료받은 |의료비는 보장할 수 있어요."],
      ["ban", "15세 미만자의 사망", "사망 담보 무효", "제한되는 건 15세 미만자의 |사망을 보험사고로 한 계약입니다."],
      ["search", "먼저 찾을 단어", "무엇을 보장하나?", "연령을 확인한 뒤에는 꼭 |무엇을 보장하는지 보세요."],
    ],
    ["stack", "‘모든 계약’이라는 표현에 주의",
      ["hurt", "사고 후 남은 장해", "후유장해 보장 가능", "치료 뒤 후유장해가 남은 경우도 |보장할 수 있어요."],
      ["heart", "성인의 질병 입원", "가입 가능", "성인의 |질병 입원 담보도 가입이 가능합니다."],
      ["book", "특정 사망 담보의 제한", "전부 무효는 아님", "사망 담보의 제한을 |모든 계약으로 넓히면 틀립니다."],
    ],
  ], [
    ["모든 계약이 무효", "담보를 구별해야 해요."],
    ["15세 미만의 상해·질병 의료비", "의료비 보장은 가입할 수 있어요."],
    ["성인의 질병 입원도 무효", "입원 보장은 가능합니다."],
    ["아동 후유장해 계약도 무효", "후유장해와 사망은 달라요."],
  ]);

  // 38. 암보험의 대기기간에 대한 다음 설명 중 옳지 않은 것은?
  lesson(38, 1, true, "암보험의 대기기간", "문제의 제자리암 담보에는 90일 대기기간이 없어요", [
    ["line", "일반암 진단일을 표시해 봐요",
      ["sign", "성인 가입", "대기 시작", "문제의 성인 일반암 특약은 |가입 후 대기기간이 있어요."],
      ["date", "일반암 대기기간", "90일", "달력에서 처음 |90일을 표시해 보세요."],
      ["shield", "대기기간을 지난 날", "91일째", "문제의 예시에서 |91일째부터 일반암 보장이 시작됩니다."],
    ],
    ["steps", "70일째 일반암으로 확진됐다면?",
      ["search", "폐암 진단 확정", "대기기간 안", "70일째 폐암 진단을 받았다면 |대기기간 안에 들어가죠."],
      ["file", "문제에서 정한 처리", "해당 특약 무효", "나중에 보험금을 주는 게 아니라 |해당 특약을 무효로 해요."],
      ["money", "돌려받는 금액", "낸 특약보험료", "이때 돌려받는 돈은 |납입한 특약보험료입니다."],
    ],
    ["vs", "90일을 붙이면 안 되는 경우",
      ["file", "문제 속 제자리암", "대기기간 없음", "보기에서 제자리암에 |90일을 붙인 게 함정입니다."],
      ["heart", "문제 속 갑상선암", "대기기간 없음", "여기서는 갑상선암에도 |대기기간을 두지 않아요."],
      ["child", "만 15세 미만의 일반암", "대기기간 미적용", "또 |만 15세 미만 가입자의 일반암도 예외입니다."],
    ],
  ], [
    ["대기 중 확진 시 특약 무효와 환급", "문제의 일반암 특약 처리예요."],
    ["제자리암에도 90일 적용", "이 문제에서는 대기 없이 보장해요."],
    ["갑상선암은 대기 없음", "제시된 예외와 맞아요."],
    ["만 15세 미만 일반암은 예외", "이 특약의 연령 예외입니다."],
  ]);

  // 39. 제3보험의 가입제한에 관한 설명으로 옳지 않은 것은?
  lesson(39, 0, true, "후유장해와 사망 담보", "15세 미만자의 후유장해 보장도 가능해요", [
    ["pair", "치료가 끝난 뒤 장해가 남았어요",
      ["child", "피보험자", "만 13세", "|만 13세인 학생이 운동을 하다 다쳤어요."],
      ["hurt", "치료 후에도", "장해가 남음", "치료를 마쳤지만 팔에 |장해가 남았습니다."],
      ["file", "약속한 보험사고", "후유장해", "이때 보장받으려는 것은 |후유장해예요. 사망 담보와 다르죠."],
    ],
    ["select", "첫 번째 보기를 고쳐 보세요",
      ["ban", "아동의 후유장해 계약", "무효라고 단정", "보기는 15세 미만자의 후유장해 계약을 |무효라고 했어요."],
      ["shield", "후유장해 보장", "가입 가능", "하지만 사망 담보 제한과 달리 |후유장해 보장은 가능합니다."],
      ["book", "보기에 넣을 말", "무효를 유효로", "그러니 첫 번째 보기의 |무효라는 말이 잘못됐죠."],
    ],
    ["stack", "다른 보기의 조건을 확인해요",
      ["ban", "심신상실자의 사망 담보", "무효", "심신상실자의 |사망을 보장하는 계약은 무효입니다."],
      ["hospital", "아동의 질병과 상해", "의료비 가능", "15세 미만이라도 |질병과 상해 의료비는 보장할 수 있어요."],
      ["group", "의사능력 있는 심신박약자", "단체보험 예외", "의사능력이 있는 경우 |단체보험의 피보험자가 되는 예외도 있어요."],
    ],
  ], [
    ["아동의 후유장해 보장은 무효", "사망 담보의 제한을 잘못 옮겼어요."],
    ["심신상실자 사망 담보 무효", "사망을 보험사고로 한 경우예요."],
    ["아동의 의료비 보장 가능", "입원과 치료는 보장할 수 있어요."],
    ["의사능력이 있는 경우의 단체보험", "예외 요건을 갖춘 보기예요."],
  ]);

  // 40. 질병 수술비의 보상 여부를 판단하는 기준은?
  lesson(40, 3, false, "질병 수술비의 판단 기준", "받은 수술을 약관의 수술분류표에서 확인", [
    ["pair", "맹장 수술을 받았다면?",
      ["hospital", "병원", "충수염 진단", "흔히 맹장염이라고 부르는 |충수염 진단을 받았어요."],
      ["doctor", "환자가 받은 치료", "수술 시행", "의사가 실제로 |어떤 수술을 했는지 기록합니다."],
      ["file", "수술비 청구", "확인할 자료는?", "이제 수술비 지급 여부를 |어디에서 찾아야 할까요?"],
    ],
    ["steps", "기록과 약관을 맞춰 봐요",
      ["list", "수술확인서", "받은 수술 확인", "먼저 확인서에서 |실제로 받은 수술을 찾으세요."],
      ["book", "보험약관", "수술분류표 대조", "그 수술을 약관 속 |수술분류표와 대조합니다."],
      ["money", "해당 분류와 지급 조건", "지급 여부 판단", "표에 있는 |분류와 지급 조건을 보고 판단해요."],
    ],
    ["vs", "숫자가 있어도 정답은 아닙니다",
      ["date", "병원에 머문 날짜", "입원일수", "입원한 날짜를 센다고 |수술의 종류가 정해지진 않아요."],
      ["clock", "수술실에서 보낸 시간", "수술 시간", "수술 시간이 길어도 |분류표 확인을 대신할 수 없죠."],
      ["search", "질병명이 같더라도", "실제 수술 대조", "병명이 같아도 수술 방법이 다를 수 있으니 |수술을 대조합니다."],
    ],
  ], [
    ["질병의 이름", "진단명만으로 결정할 수 없어요."],
    ["입원일수", "입원한 기간을 세는 기준이죠."],
    ["수술 시간", "걸린 시간으로 고르지 않아요."],
    ["약관의 수술분류표", "받은 수술의 분류를 확인해요."],
  ]);

  // 41. 상해의 3요건의 내용으로 옳은 것은?
  lesson(41, 2, false, "상해의 세 가지 요건", "외래성은 상해의 원인이 몸 밖에 있다는 뜻", [
    ["ride", "자전거를 타다 추돌당했어요",
      ["car", "사고 직전", "예상 못 한 접근", "뒤에서 차가 올 줄은 |전혀 예상하지 못했습니다."],
      ["bike", "자전거를 타던 중", "갑작스러운 추돌", "차가 자전거를 |갑자기 들이받았어요."],
      ["hurt", "충격으로 골절", "몸 밖의 원인", "팔이 부러진 원인은 |외부에서 가해진 충격입니다."],
    ],
    ["steps", "한 장면에서 세 요건 찾기",
      ["search", "예상하지 못한 사고", "우연성", "예상하지 못한 사고라는 점은 |우연성이에요."],
      ["car", "몸 밖에서 가해진 힘", "외래성", "자동차가 몸 밖에서 충격을 줬다는 점이 |외래성입니다."],
      ["clock", "갑자기 닥친 사고", "급격성", "추돌이 갑작스럽게 일어난 점은 |급격성에 해당해요."],
    ],
    ["vs", "원인이 어디에서 시작됐나요?",
      ["heart", "몸 안의 질환", "내부 원인", "질환 자체로 생긴 가슴 통증은 원인이 |몸 안에 있죠."],
      ["bike", "뒤에서 받은 충격", "외부 원인", "추돌로 입은 골절은 원인이 |몸 밖에 있어요."],
      ["list", "상해로 보려면", "세 요건 모두 필요", "외래성에 우연성과 급격성까지 |세 가지가 다 필요합니다."],
    ],
  ], [
    ["몸 안의 원인도 상해", "외래성이 빠졌어요."],
    ["상습적인 흡입도 상해", "반복 노출은 급격성이 문제 돼요."],
    ["외래성은 신체 외부의 원인", "충격의 출발점을 보면 됩니다."],
    ["질병 원인도 모두 상해", "질병 자체는 상해와 구별해요."],
  ]);

  // 42. 제3보험의 보상방식과 관련하여 틀린 설명은?
  lesson(42, 0, true, "정액보상과 실손보상", "질병 통원의료비는 실제 비용을 기준으로 보상", [
    ["pair", "같은 날 두 종류의 돈을 받는다면?",
      ["hospital", "외래 진료", "병원 방문", "병원에 입원하지 않고 |외래 진료를 받았습니다."],
      ["bill", "본인이 낸 돈", "통원 영수증", "진료비를 낸 뒤 |영수증 한 장을 받았어요."],
      ["search", "청구하는 항목", "질병통원의료비", "지금 묻는 항목은 |질병통원의료비입니다. 어떤 방식일까요?"],
    ],
    ["vs", "금액을 정하는 기준이 달라요",
      ["file", "암 진단비 3천만 원", "약정한 금액", "약속한 진단비가 3천만 원이면 조건 충족 시 |그 약정액을 지급해요."],
      ["bill", "질병 통원의료비", "실제 부담액 기준", "통원의료비는 내가 |실제로 부담한 금액에서 출발해요."],
      ["justice", "진단비와 통원의료비", "정액과 실손", "앞쪽이 |정액이고 뒤쪽이 실손입니다."],
    ],
    ["stack", "정액보상끼리 모아 보세요",
      ["date", "약정한 하루 금액", "입원일당", "입원한 날마다 정해진 금액을 주는 |입원일당은 정액이에요."],
      ["file", "계약에서 약정한 금액", "사망보험금", "약속한 금액을 지급하는 |사망보험금도 정액입니다."],
      ["bill", "영수증을 따라가는 항목", "통원의료비는 실손", "여기에 |통원의료비까지 정액으로 묶은 게 함정입니다."],
    ],
  ], [
    ["질병 통원의료비는 정액", "실손으로 고쳐야 합니다."],
    ["실손은 실제 부담액 기준", "본인이 부담한 돈을 봐요."],
    ["입원일당은 정액", "하루 지급액을 약정합니다."],
    ["사망보험금은 정액", "약정한 보험금을 지급해요."],
  ]);

  // 43. 다음 중 질병보험의 보장 개시에 해당하는 설명은?
  lesson(43, 2, false, "질병보험의 보장 개시", "보장개시일 이후에 질병 진단이 확정됐는지 확인", [
    ["line", "날짜 두 개를 찾아보세요",
      ["sign", "가입 절차", "청약", "보험에 가입하려고 |청약서를 작성합니다."],
      ["shield", "기준이 되는 날", "보장개시일", "달력에서 계약상 |보장이 시작되는 날에 표시하세요."],
      ["doctor", "질병 확인", "진단확정일", "그다음 의사가 |진단을 확정한 날을 표시합니다."],
    ],
    ["vs", "건강검진을 받은 날이 곧 확진일?",
      ["search", "단순 건강검진", "검사만 실시", "건강검진을 받았다는 사실만으로 |진단이 확정된 건 아니에요."],
      ["list", "추가 검사 후 진단", "질병 확정", "추가 검사로 의사가 질병을 확인했다면 |진단확정일을 봅니다."],
      ["date", "두 날짜의 순서", "보장 개시 후 확진", "문제가 찾는 순서는 |보장이 시작된 뒤에 확진된 경우예요."],
    ],
    ["steps", "‘영원히’와 ‘항상’에 주의해요",
      ["file", "청약 전에 진단받은 질병", "약관 조건 확인", "청약 전에 진단된 질병이라면 |보장 제한 조건을 확인합니다."],
      ["clock", "일정 기간과 요건 충족", "보장 가능성", "약관이 정한 기간과 요건을 채우면 |보장될 수도 있어요."],
      ["age", "보험나이와 실제 나이", "항상 같지는 않음", "보험나이도 실제 나이와 |항상 같다고 단정할 수 없죠."],
    ],
  ], [
    ["검진 자체가 곧 확진", "검사와 확진은 구분합니다."],
    ["가입 전 질병은 영원히 제외", "약관상 예외 요건을 놓쳤어요."],
    ["보장개시일 이후 진단 확정", "두 날짜의 순서를 맞췄어요."],
    ["보험나이는 항상 실제 나이", "항상 같다는 말이 틀려요."],
  ]);

  // 44. 다음 설명 중 질병보험 상품에 부합하지 않는 것은?
  lesson(44, 2, true, "질병 진단비와 수술비", "질병명만으로 수술비 지급 여부를 정할 수 없어요", [
    ["transfer", "같은 병명인데 치료가 달라요",
      ["doctor", "의사의 진단", "같은 질병", "두 사람이 병원에서 |똑같은 병명을 들었어요."],
      ["person", "첫 번째 환자", "약물치료", "한 사람은 |약을 처방받아 치료했습니다."],
      ["file", "두 번째 환자", "수술 시행", "다른 한 사람은 |수술을 받았어요. 둘 다 수술비를 받을까요?"],
    ],
    ["vs", "청구한 항목부터 구분하세요",
      ["heart", "10대 질병 진단비", "대상 질병 확진", "진단비를 청구하려면 |정해진 질병으로 확진됐는지 봅니다."],
      ["book", "질병 수술비", "수술분류표", "수술비라면 실제로 받은 수술을 |수술분류표에서 찾아요."],
      ["search", "이름이 같은 질병", "수술 여부는 다름", "병명이 같아도 |수술을 받았는지가 다르죠."],
    ],
    ["select", "서로 반대로 쓴 보기를 찾아요",
      ["file", "세 번째 보기", "질병명만으로 결정", "세 번째 보기에는 |질병명만 본다고 적혀 있습니다."],
      ["list", "네 번째 보기", "약관 분류표 확인", "네 번째 보기는 |수술분류표를 확인한다고 했어요."],
      ["ban", "잘못된 표현", "‘질병명만으로’", "틀린 설명을 찾으니 |질병명만으로 결정한다는 쪽을 고릅니다."],
    ],
  ], [
    ["정해진 질병의 진단비", "대상 질병의 확진이 중요해요."],
    ["어린이보험의 보험료 비교", "이 문제에서 제시한 비교와 맞아요."],
    ["질병명만으로 수술비 결정", "실제 수술과 분류를 빠뜨렸어요."],
    ["수술분류표에 따라 판단", "수술비 판단 기준이 맞습니다."],
  ]);

  // 45. 단체상해보험의 내용으로 옳은 것은?
  lesson(45, 1, false, "단체상해보험의 규약단체", "회칙으로 구성원을 정하고 5명 이상을 일괄 관리", [
    ["roll", "동호회에서 단체로 가입하려면?",
      ["group", "가입을 원하는 모임", "동호회", "동호회 회원들이 |단체상해보험에 가입하려고 합니다."],
      ["book", "동호회 회칙", "회원 자격 규정", "누가 회원인지 |회칙으로 정해 놓았어요."],
      ["list", "관리 방식", "회원 명부", "한 명부에서 회원을 |일괄 관리하고 있습니다."],
    ],
    ["steps", "규약단체의 세 조건",
      ["sign", "규약으로 정하는 것", "구성원 특정", "첫째, |규약에 따라 구성원이 누구인지 정할 수 있어야 해요."],
      ["list", "명부를 한곳에서 관리", "일괄 관리 가능", "둘째, 회원들을 |한꺼번에 관리할 수 있어야 합니다."],
      ["group", "문제의 인원 기준", "5인 이상", "셋째, 여기서 요구하는 인원은 |다섯 명 이상이에요."],
    ],
    ["select", "세 명만 모이면 될까요?",
      ["family", "동호회원 3명", "인원 부족", "회칙이 있어도 |세 명뿐이면 인원이 부족합니다."],
      ["group", "회원 2명 추가", "5명 충족", "두 명이 더 들어와 |다섯 명이 되면 인원 요건을 갖춰요."],
      ["bank", "급여단체의 분류", "법정단체", "다른 보기의 급여단체는 이 문제에서 |법정단체로 구분해요."],
    ],
  ], [
    ["개별 심사가 원칙", "단체로 인수하는 특징을 놓쳤어요."],
    ["규약으로 구성원을 특정", "회칙과 명부를 떠올리세요."],
    ["급여단체는 특별단체", "문제에서는 법정단체로 분류해요."],
    ["규약단체는 3명 이상", "다섯 명 이상이 기준입니다."],
  ]);

  // 46. 상해의 3요건에 대해 바르게 설명한 것은?
  lesson(46, 3, false, "상해의 외래성", "외래성은 원인의 위치, 급격성은 발생 과정", [
    ["door", "문이 갑자기 닫혀 손을 다쳤어요",
      ["person", "사고 직전", "평소처럼 통과", "평소처럼 문을 지나가는데 |예상치 못한 일이 일어났어요."],
      ["door", "사고 순간", "문이 갑자기 닫힘", "문이 |갑자기 닫히면서 손을 다쳤습니다."],
      ["hurt", "상해의 원인", "문에 의한 충격", "손을 다치게 한 원인은 |몸 밖에 있던 문이죠."],
    ],
    ["vs", "질문을 바꿔 가며 구분해요",
      ["search", "원인이 어디에 있나?", "외래성", "원인이 어디 있느냐를 묻는다면 |외래성입니다."],
      ["clock", "사고가 얼마나 급작스러웠나?", "급격성", "얼마나 갑작스럽게 일어났느냐는 |급격성입니다."],
      ["person", "미리 예상했나?", "우연성", "예상하지 못한 사고였는지를 보는 건 |우연성이죠."],
    ],
    ["stack", "오답에 빠진 요건을 찾아요",
      ["date", "오랫동안 반복된 노출", "급격성 부족", "오랫동안 반복된 노출은 |급격성이 부족해요."],
      ["heart", "신체 내부의 질병 자체", "외래성 부족", "몸 안의 질병 자체가 원인이라면 |외래성이 빠집니다."],
      ["ban", "일부러 일으킨 결과", "우연성 부족", "일부러 결과를 일으켰다면 |우연성이 없겠죠."],
    ],
  ], [
    ["상습적 노출도 상해", "반복과 급격성을 구별해요."],
    ["질병 자체로 인한 사고", "외부 원인인지 확인해야 해요."],
    ["예견할 수 있어도 무조건 상해", "우연성을 놓쳤어요."],
    ["원인이 신체 외부에 있음", "외래성의 정확한 뜻입니다."],
  ]);

  // 47. 다음 중 제3보험의 가입제한에 해당하는 설명은?
  lesson(47, 0, false, "제3보험의 사망 담보 제한", "심신상실자의 사망을 보험사고로 한 계약은 무효", [
    ["pair", "계약서에서 두 칸을 확인해요",
      ["file", "첫 번째 칸", "피보험자", "계약서를 펼쳐서 먼저 |피보험자가 누구인지 살펴봅니다."],
      ["person", "대상자", "심신상실자", "여기에는 |심신상실자라고 적혀 있다고 해 볼게요."],
      ["search", "두 번째 칸", "보험사고", "다음으로 보장하려는 |보험사고가 무엇인지 확인해요."],
    ],
    ["steps", "두 칸을 연결하면 답이 보여요",
      ["person", "누구의?", "심신상실자의", "첫 번째 조건은 |심신상실자입니다."],
      ["file", "어떤 사고를?", "사망을 보장", "두 번째 조건은 |사망을 보험사고로 삼은 경우예요."],
      ["ban", "두 조건을 모두 충족", "해당 계약 무효", "두 조건을 연결한 사망보험계약은 |무효입니다."],
    ],
    ["vs", "‘모든 보험’으로 넓히지 마세요",
      ["hurt", "15세 미만자의 후유장해", "보장 가능", "15세 미만자도 |후유장해를 보장받을 수 있어요."],
      ["hospital", "성인의 질병 입원", "보장 가능", "성인의 질병 입원도 |보장할 수 있는 사고입니다."],
      ["book", "심신박약자에 관한 보기", "모두 무효는 틀림", "심신박약자의 경우에도 |모든 계약이 무효라는 단정은 틀려요."],
    ],
  ], [
    ["심신상실자의 사망 계약 무효", "대상과 보험사고가 모두 맞습니다."],
    ["아동의 후유장해도 무효", "후유장해는 보장할 수 있어요."],
    ["심신박약자의 모든 계약 무효", "모든 보험으로 범위를 넓혔어요."],
    ["성인의 질병 입원은 무효", "질병 입원도 보장 가능합니다."],
  ]);

  // 48. 다음 중 5세대 실손의료보험의 구조에 해당하는 설명은?
  lesson(48, 1, false, "5세대 실손의료보험", "기본형은 급여, 특약 1은 중증, 특약 2는 비중증", [
    ["pair", "영수증을 세 칸으로 나눠 봐요",
      ["bill", "진료비 영수증", "급여와 비급여", "병원 영수증에서 먼저 |급여와 비급여를 구분합니다."],
      ["search", "비급여 항목", "중증 여부 확인", "비급여라면 다시 |중증과 비중증을 나눠요."],
      ["list", "구조", "기본형과 특약 2개", "그래서 |기본형 하나에 특약 두 개로 나뉩니다."],
    ],
    ["stack", "세 칸에 각각 이름을 붙여요",
      ["hospital", "급여 의료비", "기본형", "급여 의료비를 맡는 첫 칸은 |기본형이에요."],
      ["shield", "중증 비급여", "특약 1", "산정특례 대상 등 중증 비급여는 |특약 1로 살펴요."],
      ["file", "비중증 비급여", "특약 2", "비중증 비급여 쪽은 |특약 2입니다."],
    ],
    ["vs", "특약 번호를 뒤집지 마세요",
      ["heart", "산정특례 대상 중증", "비급여 특약 1", "예를 들어 산정특례 대상 암의 중증 비급여는 |특약 1 쪽이에요."],
      ["bill", "그 밖의 비중증", "비급여 특약 2", "비중증 비급여는 |두 번째 특약에서 보장 조건을 확인해요."],
      ["search", "보기의 바꿔치기", "1은 중증, 2는 비중증", "특약 번호를 바꿔 놓았는지 보세요. |1은 중증, 2는 비중증입니다."],
    ],
  ], [
    ["기본형이 비급여 보장", "기본형은 급여를 맡습니다."],
    ["기본형과 특약 1, 특약 2", "세 부분을 정확히 나눴어요."],
    ["특약 2가 산정특례 중증", "문제에서는 특약 1로 봐요."],
    ["특약 1이 비중증", "비중증은 특약 2입니다."],
  ]);

  // 49. 상해보험의 직업·직무·동호회 활동 목적 손해에서 보상하는 것은?
  lesson(49, 0, false, "상해보험의 활동 중 면책", "공용도로의 자동차 시운전은 보상 예외", [
    ["race", "같은 자동차, 달리는 목적은?",
      ["car", "정비를 마친 자동차", "성능 확인", "정비가 끝난 차를 |시험 삼아 운전해 봅니다."],
      ["flag", "다른 상황", "순위를 겨루는 경기", "이번에는 깃발이 내려가면 |순위를 겨루는 자동차 경기예요."],
      ["search", "판단할 단서", "목적과 장소", "둘 다 운전이지만 |무슨 목적으로 어디서 달렸는지가 달라요."],
    ],
    ["select", "문제의 활동 중 보상되는 경우",
      ["flag", "자동차 경기 도중", "면책", "직업이나 동호회 활동으로 |자동차 경기에 참가하다 다친 경우는 면책이에요."],
      ["car", "공용도로에서 시운전", "보상 대상", "하지만 |공용도로에서 자동차를 시운전한 경우는 예외예요."],
      ["list", "보기에서 함께 찾을 단어", "공용도로와 시운전", "장소는 |공용도로, 목적은 시운전입니다. 둘을 같이 확인하세요."],
    ],
    ["stack", "남은 두 활동도 구별하세요",
      ["peaks", "직업 또는 동호회 활동", "전문등반", "일반적인 산책과 구별해서 |전문등반이라는 표현을 보세요."],
      ["dive", "문제에서 제시한 활동", "스쿠버다이빙", "같은 조건에서 |스쿠버다이빙 중 상해도 면책으로 제시돼요."],
      ["shield", "면책에서 빠지는 사례", "공용도로 시운전", "따라서 보기에서 보상받는 경우는 |공용도로 시운전입니다."],
    ],
  ], [
    ["공용도로의 자동차 시운전", "면책에서 제외되는 사례예요."],
    ["전문등반", "제시된 전문 활동에 해당해요."],
    ["스쿠버다이빙", "문제의 활동 조건에서 면책이에요."],
    ["자동차 경기", "기록을 겨루는 경기와 시운전은 달라요."],
  ]);

  // 50. 실손의 보장대상의료비·보장책임액에 관해 옳게 서술한 것은?
  lesson(50, 1, false, "실손의료비와 자기부담금", "피보험자부담 공제금액은 자기부담금", [
    ["pair", "병원에 낸 200만 원을 따라가요",
      ["hospital", "출발점", "병원비 결제", "병원에서 치료를 받고 |진료비를 결제했습니다."],
      ["bill", "실제로 낸 돈", "200만 원", "영수증을 보니 직접 낸 돈은 |200만 원이에요."],
      ["search", "성격이 다른 두 금액", "보장 제외와 공제", "여기서 빼는 두 돈은 |보장제외금액과 자기부담금이에요."],
    ],
    ["math", "먼저 보장대상의료비를 구해요",
      ["bill", "실제 부담액", "200만 원", "내가 낸 돈 |200만 원을 전부 표시할게요.", 1.0],
      ["ban", "애초에 보장하지 않는 비용", "− 50만 원", "보장하지 않는 항목 |50만 원을 먼저 덜어 냅니다.", 0.25],
      ["file", "보장대상의료비", "150만 원", "남은 |150만 원이 보장대상의료비예요. 아직 끝이 아닙니다.", 0.75],
    ],
    ["bars", "그다음 자기부담금을 빼요",
      ["coin", "피보험자부담 공제금액", "자기부담금 30만 원", "피보험자부담 공제금액이 바로 |자기부담금입니다. 여기서는 30만 원이에요.", 0.2],
      ["bill", "150만 원에서 30만 원 공제", "120만 원", "150만 원에서 30만 원을 빼면 |120만 원이 남습니다.", 0.8],
      ["money", "가입금액이 100만 원이라면", "작은 쪽인 100만 원", "가입금액이 100만 원이라면 더 작은 |100만 원이 보장책임액이죠.", 0.667],
    ],
  ], [
    ["큰 금액을 보장책임액으로", "공제 후 금액과 가입금액 중 작은 쪽이에요."],
    ["피보험자부담 공제금액은 자기부담금", "보장 대상 안에서 내가 부담할 몫이에요."],
    ["실손을 정액으로 지급", "실제로 낸 금액부터 따집니다."],
    ["보장제외금액과 자기부담금은 같다", "빼는 단계와 성격이 서로 달라요."],
  ]);

})(window.VOD_ART, window.VOD_SCENES, window.VOD_TEXT, window.VOD_ALIGN, window.VOD_ANCHOR);
