/* 모든 회차가 공유하는 칠판 소품과 모션. 영상 버튼에서만 로드한다. */
(function(art){
  "use strict";
  const {P, cardBox, badge, car, road, building, fire, smoke, sparks, answerBar} = art;
  const clamp = p => Math.min(1, Math.max(0, p));
  const ease = p => 1 - Math.pow(1 - clamp(p), 3);
  const colors = [P.blue, P.purple, P.greenD];
  const white = "#FFFFFF";
  const paper = ["#EFF6FF", "#F4F1FF", "#E8FAF3"];
  function text(g, str, x, y, fs, col, k, width, align="center", weight=800) {
    g.text(str, x, y, fs, col, k, {align, maxW:width, w:weight});
  }
  // x, y는 카드(또는 아이콘을 뺀 본문 영역)의 정중앙이다.
  function cell(g,str,x,y,fs,col,k,width,height,align="center",weight=800){
    g.text(str,x,y,fs,col,k,{align,middle:true,maxW:width,maxH:height,w:weight});
  }
  // 금액과 '원'을 한 단위로 묶고, 긴 문장은 전체 문단이 상자 안에 들어갈 때까지 줄 폭을 조절한다.
  function wrap(s,limit,max=Infinity){
    const words=s.trim().replace(/\s+/g," ").replace(/(\d[조억천백만]*) 원/g,"$1\u00a0원").split(" ");
    let rows;
    do{
      rows=[];
      let line="";
      for(let word of words){
        if(line && line.length+1+word.length>limit){rows.push(line);line="";}
        while(word.length>limit){rows.push(word.slice(0,limit));word=word.slice(limit);}
        line+=(line?" ":"")+word;
      }
      if(line)rows.push(line);
      limit++;
    }while(rows.length>max);
    return rows.map(v=>v.replace(/\u00a0/g," "));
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
    if (id!=="car" && id!=="wreck" && id!=="taxi") dot(50,96,38,"rgba(20,47,99,.10)",4);
    switch(id) {
      case "calculator":
        rect(12,3,76,94,13,"#699DFF","#3341B1",ink);
        rect(20,12,60,24,5,"#8FF5DB","#EDFFFA");
        line(45,23,70,23,"#1A7D75",3);line(58,29,70,29,"#1A7D75",3);
        for(let j=0;j<9;j++)rect(21+j%3*21,43+Math.floor(j/3)*16,16,12,3,j%3===2?"#FFBB43":white,j%3===2?"#FF7C3D":"#C2DEFF");
        break;
      case "license":
        rect(4,15,92,69,10,"#F6FDFF","#C5E4FF","#7CA6E9");
        rect(4,15,92,14,6,"#26BCF5","#475AE2");
        rect(12,37,32,38,6,white);dot(28,49,9,skin);rect(17,60,22,12,6,tint);
        line(53,43,84,43,ink,4);line(53,53,72,53,"#7489BD",4);check(80,70,14);break;
      case "rain":
        for(const j of [19,45,71])line(j+9,5,j,20,"#3BBEFA",5);
        line(50,20,50,85,ink,5);line(50,85,56,93,ink,6);line(56,93,65,87,ink,6);
        dot(50,54,46,"#6974FF",31);dot(50,54,23,"#51D5FC",31);
        for(const j of [4,35,66])rect(j,52,31,11,5,"#2442AA");
        break;
      case "notice":
        rect(6,23,88,60,9,"#FCFCFF","#ACCDFE","#5083DD");
        poly([[8,26],[92,26],[50,62]],"#617DC7");poly([[8,23],[92,23],[50,55]],"#E6F5FF");
        dot(50,53,11,P.red);line(50,48,50,53,white,3);dot(50,58,1.8,white);break;
      case "factory":
        rect(66,8,15,52,3,"#AFC1EE","#5F79B0");rect(66,9,15,7,1,"#FF6D64");
        poly([[5,49],[32,27],[32,49],[60,27],[60,49],[87,27],[95,48],[95,91],[5,91]],"#4786E3");
        for(const j of [13,41,69])rect(j,57,18,15,2,white,"#85D8FF");
        rect(4,83,92,9,3,ink);break;
      case "gem":
        poly([[5,37],[24,14],[76,14],[95,37],[50,90]],"#2393F2");
        poly([[5,37],[95,37],[76,14],[24,14]],"#85DDFF");
        poly([[27,37],[73,37],[50,90]],"#58C7FF");
        poly([[26,37],[50,14],[74,37]],white);
        line(12,37,88,37,white,2);break;
      case "fridge":
        rect(20,4,60,90,8,ink);rect(24,7,52,29,4,white,P.skyL);rect(24,39,52,51,4,white,"#8BB7DC");
        line(32,22,32,30,ink,4);line(32,44,32,56,ink,4);
        poly([[77,12],[57,49],[70,47],[62,78],[92,34],[79,36],[90,12]],P.amber);break;
      case "closet":
        rect(13,8,74,84,6,"#FFCD8C","#AB6034");rect(18,13,30,74,3,"#FFDC9E","#EDA054");rect(52,13,30,74,3,"#FFDC9E","#EDA054");
        dot(41,52,3,ink);dot(59,52,3,ink);break;
      case "painting":
        rect(3,12,94,77,6,P.yellow,"#BE6129");rect(10,19,80,63,3,white);
        rect(15,24,70,53,2,"#6EBEFF","#E8F6FF");dot(64,37,9,P.yellow);
        poly([[15,70],[37,40],[66,77],[15,77]],P.greenD);poly([[31,77],[66,49],[85,65],[85,77]],P.green);break;
      case "flame":
        fire(g,{cx:x,baseY:py(91),w:size*.91,h:size*.84,t,amt:.85,alpha:a});break;
      case "water":
        for(const [u,v,r] of [[26,68,16],[65,52,25],[78,81,9]]){
          const b=v+4*Math.sin(4*t+u);
          poly([[u-r,b],[u,b-1.8*r],[u+r,b]],"#389BFF");dot(u,b,r,"#389BFF");dot(u+r*.43,b-r*.12,r*.22,white);
        }break;
      case "broken":
        rect(35,10,11,20,4,ink);line(54,9,75,5,ink,6);
        rect(13,25,74,65,10,P.yellow,P.orange);rect(21,34,58,47,6,"#FFE09B");
        poly([[50,24],[37,56],[53,54],[45,90],[70,44],[51,46],[60,24]],ink);
        dot(27,92,5,ink);dot(74,92,5,ink);break;
      case "parcel":
        poly([[6,25],[46,6],[94,24],[52,44]],"#FFD387");poly([[6,25],[52,44],[52,96],[6,75]],"#F4A94B");
        poly([[52,44],[94,24],[94,74],[52,96]],"#B86028");poly([[22,17],[34,12],[78,32],[78,56],[67,62],[67,37]],"#FFF1BD");
        rect(14,51,20,15,2,white);line(18,56,30,56,ink,2);break;
      case "ship":
        rect(58,13,7,22,2,ink);rect(48,29,38,28,4,white,"#BCCFE7");
        rect(54,36,26,9,3,P.blue);rect(13,39,29,21,3,P.amber,P.orange);
        poly([[2,53],[98,53],[81,83],[21,83]],tint);line(22,72,79,72,white,4);
        for(let j=0;j<6;j++)dot(11+j*15,85+3*Math.sin(j+t*3),11,"#64B8FB",6);break;
      case "gear":
        for(let j=0;j<8;j++){const a=j*.7854+t*.38;line(50,50,50+38*Math.cos(a),50+38*Math.sin(a),ink,15);}
        dot(50,50,35,"#647899");dot(50,50,22,"#C3D6EA");dot(50,50,13,ink);break;
      case "phone":
        rect(21,3,58,94,11,ink);rect(26,10,48,75,6,P.sky,"#D6F1FF");
        rect(32,20,58,29,9,P.greenD,P.green);line(42,30,77,30,white,3);line(42,39,60,39,white,3);
        dot(50,91,3,white);break;
      case "mail":
        rect(4,18,92,66,10,P.sky,tint);poly([[6,24],[50,60],[94,24]],white);
        poly([[5,77],[35,49],[50,61],[65,49],[95,77]],P.skyL);dot(79,23,16,P.red);line(79,16,79,23,white,4);dot(79,30,2,white);break;
      case "shop":
        rect(10,29,80,62,5,white,"#C8DCFF");rect(16,47,37,32,4,P.sky);rect(60,45,23,46,4,ink);
        for(let j=0;j<5;j++){let col=j%2?"#FFF4CC":"#FF6053";rect(5+18*j,12,18,22,1,col);dot(14+18*j,34,9,col);}
        break;
      case "leaf":
        rect(42,42,18,51,5,"#B47041");dot(33,49,23,P.greenD);dot(64,44,27,P.green);dot(44,25,22,"#80D981");line(20,92,80,92,P.greenD,5);break;
      case "truck":case "bus":
        rect(4,23,92,55,9,P.sky,tint);rect(68,30,22,23,3,white);
        if(id==="truck")rect(3,14,60,54,6,P.yellow,P.orange);
        else for(let j=0;j<3;j++)rect(10+j*19,30,15,23,2,white);
        for(let j of [23,78]){dot(j,77,12,ink);dot(j,77,6,white);}break;
      case "desk":
        rect(17,8,66,49,6,ink);rect(22,13,56,38,2,P.skyL,tint);rect(40,57,20,10,2,ink);
        line(16,70,16,91,ink,6);line(84,70,84,91,ink,6);rect(3,65,94,12,3,"#FFB44B","#DA743E");break;
      case "helmet":
        portrait(50,false,P.amber);dot(50,26,27,P.yellow,22);line(50,8,50,26,P.orange,6);rect(17,26,66,8,4,P.orange);break;
      case "pill":
        rect(9,27,52,64,9,white,"#B8D9FD");rect(14,14,42,15,4,tint);plus(35,58,12,P.red);
        line(81,44,66,80,ink,24);line(81,44,66,80,white,20);line(81,44,75,58,P.red,20);break;
      case "bed":
        rect(8,46,84,25,6,white,P.skyL);dot(28,43,12,"#F6B47F");rect(40,37,51,28,9,P.sky,tint);
        line(8,26,8,84,ink,7);line(91,41,91,84,ink,7);line(9,71,91,71,ink,6);plus(72,17,10,P.red);break;
      case "route":
        poly([[7,25],[32,16],[69,28],[94,20],[94,80],[69,89],[32,78],[7,88]],"#9DE0BE");
        line(19,41,39,62,white,7);line(39,62,77,40,white,7);dot(19,41,7,tint);
        poly([[59,31],[91,31],[75,55]],P.red);dot(75,29,16,P.red);dot(75,29,7,white);break;
      case "ski":
        for(let j of [0,1]){let dx=27*j;line(47+dx,11,21+dx,86,j?P.purple:tint,13);line(36+dx,44,33+dx,56,white,8);line(70+dx*.67,27,63+dx*.65,88,ink,3);}break;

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
      case "wreck": case "car": case "taxi":
        car(g,{cx:x,gy:py(70),L:size,alpha:a,damage:id==="wreck"?1:0,top:id==="taxi"?P.yellow:P.sky,mid:id==="taxi"?P.amber:P.blue,dark:id==="taxi"?P.orange:P.blueD});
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
        dot(50,61,34,gold);dot(50,61,29,P.yellow);g.check(x,py(61),unit*13,white,k); break;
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
        plus(78,20,10,P.sky); break;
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

  // 충돌점을 양쪽 범퍼가 만나는 위치로 고정한다. 충돌 후 앞부분은 접힌 채로 반동만 감쇠한다.
  function impact(g,t,hit,y,size,kind) {
    const W=g.W, L=Math.min(W*.339,g.H*.4), contact=.5*W;
    const bike=kind==="moto"||kind==="bike", elapsed=t-hit;
    const p=clamp(1+elapsed/1.32), moving=p*p;
    const fold=ease(elapsed/.135), kick=ease(elapsed/.46);
    const pulse=elapsed>0?Math.sin(elapsed*39)*Math.exp(-elapsed*8):0;
    const left=contact-L*.5-W*.245*(1-moving)+L*(.123*fold-.058*kick);
    car(g,{cx:left,gy:y+L*.028*pulse,L,top:P.sky,mid:P.blue,dark:P.blueD,spin:8*moving,
      damage:fold*(bike ? .49 : 1),lights:elapsed<0});
    if(bike){
      const side=Math.min(size*.89,L*.86);
      const x=contact+side*(.47+.45*kick), pivot=y-side*.075;
      g.push(); g.move(x,pivot); g.rot(.57*kick); g.move(-x,-pivot);
      icon(g,kind,x,y-side*(.46+.13*Math.sin(Math.PI*kick)),side,{a:1,p:1,t0:hit-2},t,P.purple);
      g.pop();
    } else {
      car(g,{cx:contact+L*(.50-.113*fold+.162*kick),gy:y-L*.023*pulse,L,dir:-1,damage:.92*fold,lights:elapsed<0});
    }
    g.cue(t,hit-.32,"brake");
    g.cue(t,hit,"crash");
    if(elapsed<0||elapsed>1)return;
    const fade=clamp(1-elapsed*1.45);
    sparks(g,{cx:contact,cy:y-L*.14,r:L*.46,t,amt:fade});
    for(let j=0;j<8;j++){
      const f=clamp(elapsed/(.32+.032*j)),sign=j%2?1:-1;
      const x=contact+L*sign*(.16+.045*j)*f, h=y-L*(.11*(1-f)+(.2+j*.021)*4*f*(1-f));
      const r=L*(.008+.003*(j%3));
      g.poly([[x-r,h],[x+r,h+r],[x+r*.28,h-r]],{fill:[P.blueD,P.red,P.orange][j%3],alpha:1-f});
    }
    g.text("쾅!",.50,(y-L*.418)/g.H-.012*elapsed,.073,P.redD,{p:1,a:fade},{align:"center",w:900,sh:white});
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
        g.cue(t,hit,"slam");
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
        road(g,y);
        if (kind==="crash"||kind==="ride") {
          const hit=second.impact ?? (second.s+.25);
          impact(g,t,hit,y+.011*H,size,kind==="ride"?rows[1][0]:"car");
        } else {
          const length=Math.min(W*.32,H*.39), leave=kind==="theft"?u:0;
          car(g,{cx:W*(.32-.44*(1-v)+.95*leave),gy:y+H*.011,L:length,spin:6*v+12*leave,
            top:P.sky,mid:P.blue,dark:P.blueD,alpha:key(0).a});
          g.cue(t,first.t0+.02,"drive");
          if(kind==="race")prop(1,.76,.348,.96);
          else if(kind==="theft"){ prop(1,.32,.358,.82); g.cue(t,second.t0,"alert"); }
          else prop(1,.75,.363,.80);
          link(.51,.61,1);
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
          g.cue(t,second.t0+.1,"fire");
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
        cell(g,label,x+.2125,.504,.030,P.sub,start(j),.383,.053);
        cell(g,value,x+.2125,.57,.043,col,at(j),.38,.062);
        if(kind==="select") (j?g.check:g.cross)(W*(x+.35),H*.271,short*.034,col,at(j));
      }
      const z=at(2);
      g.arrow(W*.5,H*.655,W*.5,H*.712,{col:P.blue,k:start(2),lw:3});
      cardBox(g,start(2),.06,.732,.88,.2,{stroke:"#BCDAFF",grad:gradient(g,.73,.93,white,"#EDF6FF")});
      icon(g,rows[2][0],W*.197,H*.831,short*.167,z,t,P.greenD);
      cell(g,rows[2][1],.599,.795,.030,P.sub,start(2),.55,.057);
      cell(g,rows[2][2],.599,.865,.044,P.blueD,z,.58,.062);
    } else if (["line","steps","bars","stack","math","split"].includes(kind)) {
      const timeline=kind==="line"||kind==="steps", bars=kind==="bars"||kind==="math"||kind==="split";
      for(let j=0;j<3;j++) {
        const [id,label,value,,ratio]=rows[j], y=.224+j*.247, k=at(j), ka=start(j), col=colors[j];
        const x=timeline ? .19:.065;
        if (timeline){
          const r=short*.048;
          if(j)g.line(W*.115,H*(y-.145)+r,W*.115,H*(y+.102)-r,{k:ka,col,lw:3});
          g.disc(j+1,W*.115,H*(y+.102),r,col,white,ka);
        }
        cardBox(g,ka,x,y,.935-x,.204,{grad:gradient(g,y,y+.204,white,paper[j]),stroke:"#D5E5FF"});
        icon(g,id,W*(x+.127),H*(y+.1),short*.185,ka,t,col);
        cell(g,label,x+.253,y+(bars ? .045:.067),.03,P.sub,ka,.64-x,.052,"left");
        cell(g,value,x+.253,y+(bars ? .11:.133),.043,col,k,.654-x,.059,"left");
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
        cell(g,rows[j][1],.154,y+.057,.03,P.sub,start(j),.31,.086,"left");
        cell(g,rows[j][2],.884,y+.057,.038,colors[j],at(j),.414,.086,"right");
      }
    }
    const id=rows[i][0], eventful=["door","burn","crash","ride"].includes(kind);
    const fx=/^(money|coin|bill)$/.test(id)?"coin":/^(book|list|file|sign)$/.test(id)?"paper":
      /^(date|age|clock)$/.test(id)?"clock":id==="ban"?"alert":"pop";
    if(!eventful||i===2)g.cue(t,beats[i].t0+.08,i===2?"chime":fx);
    if(t>=beats[i].t0 && t<beats[i].t0+.10)g.mark();
  }

  function review(g,t,i,choices,answer,wrong) {
    const k=g.kAt(t,g._t0), y=.215+i*.182, hit=i===answer;
    if(!i) heading(g,t,"보기 풀이",wrong?"틀린 설명을 골라요":"정답의 근거를 찾아요",3,k);
    const [label,reason]=choices[i];
    const color=hit?P.greenD:P.sub;
    cardBox(g,k,.057,y,.886,.155,{fill:hit?"#E9FAF4":white,stroke:hit?"#6CD3AC":P.line,sw:hit?2:1});
    g.disc(i+1,g.W*.123,g.H*(y+.0775),Math.min(.036*g.W,.044*g.H),hit?P.greenD:"#E8EEF9",hit?white:P.ink2,k);
    cell(g,label,.197,y+.049,.032,P.ink,k,.688,.05,"left");
    cell(g,reason,.197,y+.106,.027,color,k,.692,.05,"left",700);
    if(hit){
      g.cue(t,k.t0+.14,"chime");
      window.VOD_STUDY?.pen(g,t,k.t0+.22,"oval",.123,y+.0775,.053,.047);

    }
  }


  Object.assign(art,{text,cell,wrap,icon,impact,heading,renderPage,review,gradient});
})(window.VOD_ART);
