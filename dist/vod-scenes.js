/* 응용 질문과 풀이용 그림. 녹음 단원 순서대로 [그림, 상황, 판단 근거]. */
(function(art){
  "use strict";
  const cases=[
    [["closet","장롱","가재도구"],["painting","고가의 그림","가격·명기 확인"]], // 주택화재보험
    [["bag","두고 옴","분실"],["lock","남이 훔침","도난"],["broken","손잡이 파손","파손"]], // 여행보험
    [["flame","옷이 탐","직접손해"],["water","진화 중 젖음","소방손해"]], // 화재보험
    [["house","한 계약","가액 초과"],["file","여러 계약","분담 비율"]], // 초과보험과 중복보험
    [["wreck","가해 차량","수리가 목적일까?"],["hurt","보상 공백","피해자 보호"]], // 자동차손해배상 보장사업
    [["child","아이가 다침","원생 상해"],["school","시설 관리 과실","배상책임"]], // 유아교육기관종합보험
    [["wreck","수리비 120만","20%는 24만"],["bill","최소 공제","30만 원"],["money","받는 돈","90만 원"]], // 자기차량손해
    [["gear","설비 노후","기계 마모"],["flame","가스 폭발","이웃 피해"]], // 가스·재난 배상책임
    [["bank","통장에 넣는 돈","납입한도"],["bill","공제 대상 금액","공제한도"],["chart","공제 계산","세율"]], // 연금저축
    [["parcel","실린 화물","이동 구간"],["ship","배 자체","계약 기간"]], // 해상·적하·운송보험
    [["house","살고 있는 집","주택"],["leaf","작물 재배","온실"],["shop","빵집","소상공인 확인"]], // 풍수해·지진재해보험
    [["age","65세 미만","65세 제외"],["senior","65세 이상","65세 포함"]], // 자동차보험 기준
    [["sign","자동복원","가입금액"],["house","비례보상","보험가액"]], // 자동복원
    [["agent","거래 연결","중개"],["sign","회사를 대신","대리권 확인"]], // 모집종사자의 권한
    [["search","회사가 안 날","한 달"],["sign","계약 성립일","3년"]], // 고지의무
    [["bank","보험업 시작","허가"],["file","상품 서류","신고"]], // 기초서류와 감독
    [["book","처음 일하기 전","등록교육"],["date","일하는 동안","보수교육"]], // 등록교육
    [["parcel","배송 신청","배송 목적"],["phone","광고 발송","동의 확인"]], // 광고와 개인정보
    [["water","젖은 바닥","위태"],["person","넘어질 가능성","위험"],["hurt","실제 부상","손해"]], // 위태와 위험
    [["agent","설계사가 추천","적합성"],["person","고객이 요청","적정성"]], // 금융소비자 보호
    [["shop","처음부터 식당","계약 전 고지"],["house","계약 후 용도 변경","계약 후 통지"]], // 계약 후 통지의무
    [["date","달력에 표시","지급기일"],["money","먼저받는 돈","가지급"],["bank","나중에 정산","최종 보험금"]], // 보험금 지급 절차
    [["person","직접 신고","본인"],["agent","위임받아 신고","대리인"]], // 보험가입 차별금지
    [["file","사실을 알림","진실성"],["justice","차별 없이","공정성"],["shield","끝까지 관리","책임성"]], // 보험설계사의 윤리
    [["list","등록 취소","몇 번째인가?"],["date","다시 등록","얼마나 지났나?"]], // 설계사 등록 제한
    [["bank","국내 회사","자본금"],["shop","외국회사 국내 지점","영업기금"]], // 보험업 허가
    [["car","친구와 내 차","자가용"],["bus","노선 버스","대중교통"]], // 대중교통 상해
    [["chart","65점과 80점","높은 점수"],["care","도움이 더 필요","1등급에 가까움"]], // 장기요양등급
    [["doctor","진단 확정","약속한 정액"],["bill","병원 영수증","실제 부담액"]], // 정액과 실손
    [["desk","사무직","업무 변경 전"],["helmet","현장직","위험 변경 통지"],["hurt","같은 부위","지급률 확인"]], // 직업 변경과 장해
    [["date","대기 중 진단","해당 특약 무효"],["money","돌려받는 돈","납입 특약보험료"]], // 암보험 대기기간
    [["hospital","첫 입원","원인 확인"],["hospital","재입원","같은 상해인가?"],["date","합산 일수","한도 확인"]], // 입원일당과 후유장해
    [["date","수요일에 연차","개인 휴가"],["book","약관의 휴일","해당 여부 확인"],["car","교통사고","사고 유형"]], // 휴일 교통상해
    [["bill","급여 항목","본인 부담액"],["bed","병원에 입원","입원"],["doctor","진료 후 귀가","통원"]], // 5세대 실손 기본형
    [["hospital","큰 병원","먼저 시작"],["pill","의원·약국","확대"],["phone","자료 전송","지급과 구별"]], // 실손 청구 전산화
    [["sign","어디에 붙이나","특약"],["age","몇 살까지","만기"],["money","한 사람당","한도"]], // 질병사망 보장
    [["book","동호회 회칙","규약"],["list","회원 목록","명부"],["group","몇 명인가","인원"]], // 단체상해보험
    [["hurt","큰 실수","중과실"],["ban","일부러","고의"],["person","보험금 받을 사람","수익자"]], // 상해보험 보상
    [["child","사망을 조건","가입 제한 확인"],["hospital","아파서 진료","질병 보장"]], // 가입 제한
    [["heart","약관상 중대한 상태","지급 조건"],["money","사망보험금 일부","앞당겨 지급"]], // CI보험
    [["hurt","앞차 운전자","대인"],["wreck","앞차 범퍼","대물"],["taxi","사업용","대인Ⅱ 확인"]], // 자동차 의무보험
    [["house","집값 10칸","보험가액"],["chart","8칸 가입","80%"],["shield","기준과 같음","이상에 포함"]], // 비례보상 기준
    [["bank","보험회사","보험금 지급"],["hurt","피해자","피해 보상"],["car","음주운전자","사고부담금"]], // 음주운전 사고부담금
    [["wreck","정비소 견적","수리비"],["bill","기준까지","50만 원부족"],["list","사고 기록","건수 별도"]], // 물적사고 점수
    [["hurt","사람의 피해","사망·부상"],["shop","옆 가게 피해","재산 손해"]], // 다중이용업소
    [["money","DB형","받을 급여 확정"],["bank","DC형","낼 부담금 확정"]], // 퇴직연금
    [["age","언제 받나","나이"],["date","얼마나 넣었나","납입 기간"],["money","어떻게 받나","수령 방식"]], // 연금수령과 과세
    [["house","집값 1억","보험가액"],["sign","계약 8천만","가입금액"],["broken","손상된 부분","손해액"]], // 보험가액과 손해액
    [["hurt","다친 팔","상해"],["ski","내 스키 파손","용품손해"],["justice","남의 스키 파손","배상책임"]], // 레저종합보험
    [["flame","건물에 불","재산 손해"],["money","보험금","수리 재원"],["shop","영업 재개","경제 안정"]], // 보험의 기능과 분류
    [["sign","대신 서명","자필서명 위반"],["gift","과도한 혜택","특별이익"]], // 모집 금지행위
    [["car","운전하지 않음","개인 사정"],["lock","차량 도난","신고·증빙 확인"]], // 자동차 의무보험 가입
    [["bank","같은 회사","근속 기간"],["list","위반 이력","확인"],["medal","두 조건 함께","인증 심사"]], // 우수인증설계사
    [["date","얼마나 보장하나","계약 기간"],["safe","쌓이는 돈","저축성 요소"]], // 장기손해보험
    [["ban","처음부터","무효"],["sign","취소권 행사","취소"],["door","장래를 향해","해지"]], // 보험계약의 효력
    [["agent","누가 모집했나","적용 대상"],["chart","자기계약 얼마나","비중"]], // 자기계약 금지
    [["bill","실제 의료비","300만 원"],["bank","A사 절반","150만 원"],["bank","B사 절반","150만 원"]], // 실손 비례보상
    [["doctor","의사 판단","입원 필요성"],["bed","실제로 입원","치료 기록"]], // 실손 입원과 통원
    [["clock","갑자기","급격성"],["search","뜻밖에","우연성"],["hurt","외부 충격","외래성"]], // 상해의 세 요건
    [["chart","비율로 계산","정률 공제"],["bill","통원 최소액","3만 원"],["justice","둘을 비교","큰 금액"]], // 중증 비급여
    [["chart","보험료를 다시","갱신"],["sign","보장 내용 확인","재가입"]], // 갱신과 재가입
    [["coin","첫 보험료","납입일"],["shield","보장은 언제","개시일"],["doctor","진단은 언제","확정일"]], // 질병보험 보장 개시
    [["heart","일반암","암 종류"],["file","제자리암","따로 확인"],["chart","언제·얼마","대기·지급률"]], // 소액암과 대기기간
    [["group","표본을 늘리면","대수의법칙"],["justice","수입과 지출","수지상등"]], // 대수의 법칙과 수지상등
    [["water","번지기 전 진화","손해방지"],["truck","잔해를 운반","잔존물 제거"]], // 손해방지와 잔존물
    [["date","토요일 낮","24시간"],["date","일요일 낮","48시간"],["clock","월요일 낮","72시간"]], // 도난과 동산종합보험
    [["file","가해자에게 청구","지급한 때"],["wreck","남은 차량","전부 지급한 때"]], // 보험자대위
    [["person","보험금 달라는 쪽","3년"],["bank","보험료 걷는 쪽","2년"]], // 소멸시효
    [["sign","본인이 직접","자필서명"],["file","사본 건네기","부본 전달"],["book","내용 안내","약관 설명"]], // 완전판매
    [["house","건물은 그대로","보험목적"],["key","새 소유자","누구의 손해?"]], // 피보험이익
    [["person","가입 신청","청약"],["bank","회사가 수락","승낙"],["sign","의사 일치","계약 성립"]], // 보험계약의 성립
    [["chart","예정이율","상승"],["coin","지금 걷을 돈","감소"]], // 보험료 산정 요소
    [["sign","청약일","기한 계산"],["file","증권 수령일","기한 계산"],["clock","먼저 오는 날","철회 기한"]], // 청약철회와 취소
    [["wreck","실제 수리비","손해 규모"],["money","속여 얻은 돈","이득액 기준"]], // 보험사기
    [["bill","통원비 8만 원","절반 4만 원"],["coin","최소 5만 원","5만 원공제"],["money","남은 돈","3만 원"]], // 비중증 비급여
    [["hurt","사고로 다침","상해"],["hospital","아파서 치료","질병"],["care","돌봄 필요","간병"]], // 제3보험
    [["money","기준 4천만","40% 반영"],["chart","계산값","1,600만 원"],["shield","최저액 적용","2,000만 원"]], // 과실상계
    [["hospital","내가 다쳐서","치료비"],["wreck","내 차가 망가져","수리비"]], // 자동차보험 특약
    [["flag","경기장 안","장소 기준"],["route","출발부터 귀가","구간 기준"]], // 레저활동의 보장 범위
    [["car","운전 상태","정상 운전 곤란"],["hurt","피해자의 결과","상해·사망"]], // 음주운전
    [["money","보험금 마련","순보험료"],["desk","운영 비용","부가보험료"]], // 보험료 구성
    [["shop","문 닫은 가게","휴업손해"],["hurt","다친 손님","신체 배상"]], // 기업휴지손해
    [["sign","등록일","출발"],["date","2년 경과","교육 시작점"],["clock","이후 6개월","교육기간"]], // 등록과 보수교육
    [["coin","20만 원의10%","2만 원"],["gift","비교 기준","3만 원"],["justice","작은 쪽","2만 원"]], // 특별이익
    [["pill","약물치료","처방 기록"],["hospital","수술치료","수술 분류표"]], // 질병보험과 수술
    [["wreck","사고가 난 날","발생일"],["file","보험금 요청","청구일"]], // 배상책임의 기준
    [["bill","기한을 놓침","미납"],["mail","납부 안내","납입최고"],["door","기간 경과","해지 여부"]], // 보험료 미납
    [["sign","서명·설명 누락","절차 확인"],["phone","고객 불만 제기","민원 확인"]], // 불완전판매
    [["money","총 보험금","1억5천만 원"],["group","가입 인원","5,000명"],["coin","한 사람 몫","3만 원"]], // 순보험료의 계산
    [["desk","사무실 근무","사무직"],["truck","도로 운행","운전직"]], // 상해보험료
    [["person","스스로 결정","판단 능력"],["book","예외가 있는지","약관 확인"]], // 상해보험의 면책
    [["house","건물의 용도","종류"],["bank","얼마나 높나","층수"],["school","얼마나 넓나","면적"]], // 특수건물
    [["flag","골프·수렵","장소"],["ski","낚시·스키","이동 구간"]], // 레저종합보험
    [["person","먼저 요청","고객"],["agent","부적절함 안내","적정성"]], // 적합성과 적정성
    [["bill","실제 부담액","제외 항목 빼기"],["chart","보장대상의료비","공제 계산"],["money","지급액","한도 확인"]], // 보장대상의료비
    [["care","장기요양등급","1등급방향"],["doctor","치매 평가","점수별 확인"]], // 간병보험과 치매
    [["sign","가입 신청","청약"],["mail","거절 통지","기한 내인가?"],["shield","계약 성립","승낙 판단"]], // 청약과 승낙
    [["bill","급여","기본형"],["list","비급여","해당 특약"]], // 급여와 비급여
    [["family","자녀의 배우자","포함"],["group","형제자매","제외"]], // 가족운전자 한정특약
    [["leaf","동네 등산로","산책"],["peaks","전문 장비 사용","암벽등반"]], // 활동 중 면책
    [["bank","사회","국민연금"],["desk","직장","퇴직연금"],["person","개인","연금저축"]], // 노후보장 체계
    [["flag","골프·수렵","정해진 장소"],["ski","스키·낚시","왕복 구간"]], // 스키보험
    [["date","자동차 1년","기간보험"],["route","낚시왕복","구간보험"]], // 기간보험과 구간보험
    [["house","건물 수리","재산 손해"],["hurt","손님 부상","배상책임"]], // 특약부 화재보험
    [["house","집을 나섬","출발"],["ski","스키장","활동"],["house","집에 도착","귀가"]], // 스키보험의 시작과 끝
    [["sign","공사 계약","약속"],["helmet","공사 중단","불이행"],["shield","손해 발생","보증"]], // 보증보험
    [["hurt","몸이 다침","상해"],["broken","장비 파손","용품"],["justice","남에게 손해","배상"]], // 레저종합보험
    [["search","만날 사람","발굴"],["phone","약속 잡기","접근"],["agent","면담","상담·제안"]], // 가망고객 발굴
    [["date","얼마 동안","기간"],["route","어디서 어디까지","구간"]], // 보험기간의 구분
    [["file","청구할 권리","지급 범위"],["wreck","남은 물건","전부 지급"]], // 보험자의 대위
    [["house","집에서 청소","일상생활"],["ski","스키를 타는 중","레저 활동"]], // 레저활동 중 손해
    [["broken","부러짐","훼손"],["bag","두고 옴","분실"],["lock","남이 훔침","도난"]], // 레저용품의 손해
    [["car","운전 당시","운전 상태"],["hurt","사고 이후","피해 결과"]], // 위험운전치사상
    [["money","피해를 갚음","민사 합의"],["justice","법 위반 책임","형사 처벌"]], // 음주운전과 합의
    [["chart","기준 미만","경계 제외"],["flag","기준 이상","경계 포함"]], // 음주운전 벌칙
    [["clock","잠시 운전 금지","정지"],["ban","면허 상실","취소"],["date","다시 따기 전","결격기간"]], // 면허취소와 결격기간
    [["file","필수 가입","의무 담보"],["shield","추가 가입","임의 담보"],["car","사람·물건","대인·대물"]], // 사고부담금
    [["bed","외출 전","허락"],["file","외출 내용","기록"],["safe","병원의 의무","보관"]], // 입원환자의 외출
    [["file","수리 전","견적서"],["gear","작업 중","정비"],["bill","수리 후","명세서"]], // 자동차 정비
    [["school","사고 장소","보호 구역"],["child","피해자","나이"],["hurt","사고결과","피해"]], // 어린이보호구역
    [["car","출퇴근용","자가용"],["taxi","영업용","사업용"]], // 자동차 의무보험
    [["hurt","피해자 한 사람","사망 한도"],["car","운전자의 몫","사고부담금"]], // 대인배상Ⅰ
    [["key","차량 인도","양도"],["shield","의무보험","기간 확인"],["file","계약 승계","조건 확인"]], // 자동차 양도
    [["wreck","수리비 500만","20% 계산"],["bill","계산액","100만 원"],["money","최대액 적용","50만 원공제"]], // 자기차량손해 계산
    [["flame","타 버림","직접손해"],["water","진화 중 침수","소방손해"],["truck","대피 중 손상","피난손해"]], // 화재와 소방손해
    [["house","집값 1억 원","80%는8천만"],["sign","가입 6천만","6천÷8천"],["chart","손해액에 곱할 값","75%"]], // 비례보상
    [["water","소화 중 젖음","침수"],["lock","물건을 훔침","도난"]], // 화재 시 도난·분실
    [["shop","가게 바닥에서 넘어짐","시설 관리"],["parcel","사 간 음식의 결함","생산물"]], // 생산물배상책임
    [["car","단순 접촉","가입 여부 확인"],["ban","음주·무면허","예외 확인"]], // 교통사고처리 특례
    [["sign","계약 전에 안 사실","고지"],["mail","계약 후 위험 변경","통지"]], // 위험 변경 통지
    [["bank","보험료를 걷음","납입 청구"],["person","낸 돈 돌려받기","반환 청구"]], // 청구권의 소멸시효
    [["date","해지할 수 있나","기간 계산"],["search","이번 사고 지급","원인 연결"]], // 고지의무 위반
    [["ban","사고를 꾸밈","경성"],["chart","손해를 부풀림","연성"]], // 보험사기행위
    [["gift","혜택을 약속","한도 확인"],["money","실제로 제공","한도 확인"]], // 특별이익 제공
    [["sign","청약서","자필서명"],["file","청약서 사본","부본 전달"],["book","중요 내용","약관 설명"]], // 3대 기본지키기
    [["file","예전 계약","기존 보장"],["search","비슷한가","보장 비교"],["sign","새 계약","설명 확인"]], // 부당한 승환계약
    [["list","중복가입 확인","조회 목적"],["phone","광고 발송","별도 목적"]], // 개인신용정보
    [["chart","쌓인 점수","벌점"],["clock","일시 제한","정지"],["ban","면허 상실","취소"]], // 벌점과 면허처분
    [["car","이미 회전 중","우선"],["taxi","지금 진입","양보"]], // 회전교차로
    [["agent","모집자","등록 자격"],["sign","맡긴 사람","위탁 책임"]], // 무자격자 모집 위탁
    [["justice","적합·적정","설명의무"],["ban","불공정·부당권유","금지"],["phone","광고","규제"]], // 6대 판매원칙
    [["sign","청약한 날","바깥 기한"],["mail","증권 받은 날","수령 기한"],["clock","더 빠른 날","철회 마감"]], // 청약철회
    [["person","마음이 바뀜","청약철회"],["sign","서명·설명 누락","계약 취소"]], // 보험계약 취소
    [["agent","어디에 쓸지","설명"],["person","자기 이름은","본인 서명"]], // 자필서명 대행
    [["child","사망 조건","연령 제한"],["hurt","상해 치료","별도 판단"]], // 사망보험 가입 제한
    [["doctor","도수·증식","근골격계"],["hospital","체외충격파","같은 분류"],["list","묶어서 계산","금액·횟수"]], // 근골격계 치료
    [["doctor","증식치료","근골격계"],["bill","별도 주사료","다른 한도"]], // 증식치료
    [["bed","급여 입원","합산 대상"],["bill","비급여 특약","따로 계산"]], // 자기부담금 한도
    [["hospital","중증·특약1","5천만 원"],["file","비중증·특약2","1천만 원"]], // 특약별 가입 한도
    [["bill","통원 60만 원","공제 30%"],["coin","공제액","18만 원"],["money","차액","42만 원"]], // 중증 비급여 공제
    [["bill","비중증 30만","절반계산"],["coin","공제액","15만 원"],["money","남는 돈","15만 원"]], // 비중증 비급여 공제
    [["hospital","의원 3만 원","20%는6천원"],["coin","최소 공제","1만 원"],["money","남는 돈","2만 원"]], // 급여 통원 공제
    [["chart","보험료 갱신","1년"],["sign","재가입","5년"]], // 실손 재가입
    [["bill","건강보험과 나눔","일부 부담"],["coin","내가 모두 지불","전액 부담"]], // 급여 본인부담률
    [["hospital","의원 진료","진료비"],["pill","약국 조제","처방조제비"]], // 유병력자 실손
    [["phone","새 요금제","새 상품"],["sign","내가 가입한 상품","계약 세대 확인"]], // 세대별 실손보험
    [["person","가입자","전송 요청"],["hospital","의료기관","자료 전송"],["bank","보험회사","서류 접수"]], // 실손 청구 전산화
    [["bill","실손 두 건","비례보상"],["file","정액 진단비","약정액 기준"]], // 중복가입과 비례보상
    [["hurt","후유장해","약정액·지급률"],["bill","치료비","실제 부담액"]], // 제3보험의 구분
    [["hurt","바닥에 걸림","외부 원인"],["heart","질병으로 쓰러짐","내부 원인"]], // 상해의 요건
    [["file","함께 가입","기본 원칙"],["book","예외 조건","별도 확인"]], // 기본형과 특약
    [["bed","입원 100만","30% 공제"],["money","입원 보험금","70만 원"],["doctor","통원이라면","최소액 비교"]], // 실손보험금 계산
    [["age","만35세","생일 기준"],["date","6개월 경과","올림"],["person","보험나이","36세"]], // 보험나이
    [["clock","두 달 선납","한 달 부족"],["date","석 달 이상","기준 충족"],["chart","적용 이율","예정이율"]], // 보험료 선납
    [["clock","보장 시작 전","대기"],["money","일부만 지급","감액"]], // 감액기간과 대기기간
    [["shield","무엇을 보장","보장내용"],["money","중도 해지","환급금"],["phone","문제 발생","상담 창구"]], // 보험안내자료
    [["key","차 열쇠 인도","차량 양도"],["bank","보험회사","동의 여부"],["sign","보험 계약","승계 확인"]], // 보험목적의 양도
    [["mail","발표한 날","고시"],["date","적용 시작일","시행"]], // 한국표준질병·사인분류
    [["senior","노후 실손","높은 자기부담"],["bill","병원비","본인 몫 확인"]], // 노후 실손
    [["child","아래 경계","최저 연령"],["senior","위 경계","최고 연령"]], // 계약과 가입 연령
  ];
  const {P,cardBox,badge,icon,text,gradient,cell}=art;
  const blue=P.blueD, green=P.greenD, red=P.redD, indigo="#6442B9", amber="#A34813";
  const tones=[blue,indigo,green], tints=["#E7F1FF","#F1EDFF","#DEF8EE"];
  const clamp=x=>Math.min(1,Math.max(0,x));
  const ease=x=>1-(1-clamp(x))**3;
  const cues=[
    [/미만|이상|이하|초과/,"경계값 포함 여부","chart"],[/무조건|모든|반드시|전액|전부|항상|오직|관계없이|일체/,"예외가 있는지 확인","search"],
    [/이내|이전|이후|다음 날|부터|시점/,"언제부터 셀까요?","date"],[/공제|한도|지급액|비율/,"계산 기준 확인","bill"],
    [/피보험자|보험자|보험회사|수익자|계약자/,"누구의 역할일까요?","group"],[/아니|않|없다|못한다/,"부정하는 말 확인","ban"]
  ];
  // A doctor's diagnosis and a declaration of intent both contain 의사.
  // Match whole concepts before nouns and avoid suffixes in unrelated verbs.
  const heat=/화재|불길|불이(?!익|행)|불을|연소손해|소실되|방화|화상사고/;
  const matchers=[
    [/개인정보|신용정보|비밀번호|유출/,"lock"],[/면허|운전경력/,"license"],[/풍수해|홍수|태풍|폭우/,"rain"],
    [/휴업|공장|조업|기업휴지/,"factory"],[/고지의무|통지|청약철회서|등기우편/,"notice"],
    [/계약상 의무|채무불이행|계약불이행|의사표시|의사결정|약관상 불이익/,"sign"],
    [/진단서|영수증|청구서|청약서/,"file"],[/정비소|차량 수리|자기차량손해|자동차 수리|차량 파손/,"wreck"],
    [/보험료를 계산|보험금 계산|산출방법|계산식|곱하면|나누면|계산해/,"calculator"],
    [/간판|네온사인/,"shop"],[/귀금속|보석/,"gem"],[/냉장고/,"fridge"],[/장롱|가재도구/,"closet"],[/그림|골동품/,"painting"],[/침수|소방|소화기|젖|물에 빠|물에 잠/,"water"],[/도난|훔|절도/,"lock"],
    [heat,"flame"],[/항공|비행/,"plane"],[/기간보험|구간보험|기간과 구간/,"route"],[/상해와 질병|상해·질병/,"hurt"],[/여행|휴대품|가방/,"bag"],[/스키/,"ski"],[/운송|화물/,"parcel"],
    [/선박|해상보험|해상운송|해상·/,"ship"],[/어린이|미성년|아동|유치원생|유아/,"child"],[/고령|노인|치매|간병|요양/,"care"],
    [/실손|자기부담|공제액|의료비/,"bill"],[/입원/,"bed"],[/진단|(?:^|\s)의사(?:가|의 진|에게|의 처방)|수술/,"doctor"],[/약국|조제/,"pill"],
    [/병원|질병|비급여|통원|의원|급여 의료/,"hospital"],[/부상|(?:^|[^보])상해(?!요|야|주|지|도|서)|장해|다친|다쳤|대인배상|피해자/,"hurt"],
    [/이륜차|오토바이/,"moto"],[/자전거/,"bike"],[/버스|대중교통/,"bus"],[/대물배상|차량손해|차 수리/,"wreck"],[/파손|훼손|깨뜨/,"broken"],
    [/자동차|운전|차량|면허|교통/,"car"],[/건물|주택|아파트/,"house"],[/선물|사은품|특별이익/,"gift"],[/벌금|처벌|배상|과실/,"justice"],
    [/교육|약관|설명서/,"book"],[/설계사|모집|대리점|중개사/,"agent"],[/기간|일 이내|시효|개월|생일|나이|\d+년|매년|만기/,"date"],
    [/통지|고지|알린/,"mail"],[/개인정보|동의|증권|서류|서명|청약|계약/,"sign"],[/보장|담보/,"shield"],[/비율|%|점수/,"chart"],
    [/[천만억0-9]\s*원|금액|보험금|보험료|지급/,"money"],[/소비자|고객|본인/,"person"]
  ];
  const prop=(s,fallback,exclude)=>matchers.find(([re,id])=>id!==exclude&&re.test(s))?.[1]||fallback;
  const motifs={3:"house",9:"ship",10:"rain",20:"notice",26:"bus",41:"calculator",56:"calculator",58:"hurt",66:"justice",81:"factory",88:"calculator",89:"bill",101:"ski",102:"route",104:"ski",123:"calculator",125:"calculator",127:"parcel",129:"notice",137:"license",159:"hurt",161:"calculator",167:"book"};
  const approach={
    right:["조건","결론","둘 다 일치"],wrong:["조건","어긋난 부분","고쳐 읽기"],except:["공통점","해당 항목","예외 찾기"],
    who:["하는 일","권한","담당자"],time:["기준일","경과 기간","마지막 날"],math:["기준 금액","계산 조건","구하는 값"],
    number:["항목","숫자","단위"],what:["질문의 대상","조건","맞는 보기"]
  };
  // 숫자는 단위를 맞춘 뒤에만 막대 길이로 비교한다. 단순 예시에서 공제와 지급을 나눠 그린다.
  // [첫째 몫, 둘째 몫, 왼쪽, 오른쪽, 계산식]
  const examples={
    "3:4":[9,6,"A사 9천만","B사 6천만","1억 5천만 ÷ 5 = 한 몫 3천만 원"],
    "6:0":[70,280,"공제 70만","지급 280만","350만 × 20% = 70만 원"],
    "6:1":[30,90,"공제 30만","지급 90만","24만 < 최소 30만 → 30만 원 공제"],
    "33:0":[20,80,"공제 20만","보상 80만","100만 × 20% = 20만 원"],
    "56:0":[150,150,"A사 150만","B사 150만","300만 원 ÷ 2 = 150만 원"],
    "56:1":[100,200,"A사 100만","B사 200만","100만 + 200만 = 300만 원"],
    "59:0":[30,70,"공제 30만","차액 70만","100만 × 30% = 30만 원"],
    "74:0":[50,50,"공제 50만","차액 50만","100만 × 50% = 50만 원"],
    "123:0":[50,450,"공제 50만","차액 450만","100만 > 최대 50만 → 50만 원 공제"],
    "149:0":[18,42,"공제 18만","차액 42만","60만 × 30% = 18만 원"],
    "150:0":[15,15,"공제 15만","차액 15만","30만 × 50% = 15만 원"],
    "151:0":[1,2,"공제 1만","차액 2만","6천 원 < 최소 1만 원"],
    "161:0":[50,50,"공제 50만","차액 50만","100만 원에서 절반을 공제"]
  };
  // 단원과 녹음 순번에 해당하는 실제 예시. 두 조건을 대조하거나 세 가지 원인을 병렬로 배치한다.
  const illustrations={
    "0:0":[["house","피아노 교습 겸용","주택"],["desk","오피스텔","일반물건"],["gear","공장 내 기숙사","공장물건"]],
    "2:0":[["fridge","벼락 · 냉장고","보상"],["water","동파 · 침수","보상 제외"]],
    "8:0":[["bank","총급여 5천만","납입 5백만"],["chart","공제율","16.5%"]],
    "8:1":[["money","5백만 × 16.5%","82만 5천"],["bill","원 단위로","825,000원"]],
    "8:2":[["bank","납입액 동일","5백만 원"],["chart","달라진 급여","6천만 원"]],
    "8:3":[["money","5백만 × 13.2%","66만 원"],["bill","이전과 차이","16만 5천"]],
    "13:0":[["sign","보험대리점","체결 대리"],["agent","설계사","연결 · 중개"]],
    "18:0":[["flame","고의 방화","도덕적"],["car","졸음운전","정신적"],["house","휘발유 보관","물리적"]],
    "20:0":[["file","가입","화재보험"],["door","30일 이상 부재","또는 용도 변경"],["mail","변경 사실","회사 통지"]],
    "27:0":[["care","인정점수 80점","2등급"],["doctor","인정점수 65점","3등급"]],
    "28:0":[["doctor","암 진단비","정액 3천만"],["bill","통원의료비","실제 지출"]],
    "30:0":[["date","가입 후 70일","대기 중"],["doctor","폐암 진단","특약 무효"],["money","돌려받는 돈","특약보험료"]],
    "33:1":[["hospital","병원 · 의원","최소 1만"],["doctor","종합병원 등","최소 2만"]],
    "35:0":[["file","질병사망","특약"],["date","만기 연령","80세 이하"],["group","합산 한도","2억 원"]],
    "40:0":[["hurt","대인Ⅰ","의무"],["wreck","대물 2천만","의무"],["file","대인Ⅱ","임의"]],
    "40:1":[["bus","사업용 자동차","의무 확대"],["hurt","대인Ⅱ","1억 이상"]],
    "43:0":[["wreck","사고 150만","기준 미만"],["chart","할증 기준","200만 원"]],
    "47:0":[["flame","전부 소실","1억 원"],["gear","일부 소실","실제 손해"]],
    "53:0":[["date","장기 계약","3년 이상"],["money","만기에 받는 돈","환급금"]],
    "54:1":[["sign","서명 누락","취소 사유"],["money","연체로 해지","부활 검토"]],
    "68:0":[["sign","대신 서명","절차 누락"],["book","약관 미설명","취소 사유"],["date","계약 성립 후","3개월 안"]],
    "75:0":[["hurt","다쳤을 때","상해"],["pill","아플 때","질병"],["care","돌봄 필요","간병"]],
    "75:1":[["doctor","암 진단비","약정 금액"],["bill","실손의료비","실제 부담"]],
    "95:0":[["care","CDR 4점","중증"],["money","판정 후","보험금"]],
    "99:0":[["peaks","전문등반","면책"],["person","일반 등산","보상"]],
    "99:1":[["car","공용도로 시운전","보상"],["flag","경기 중 사고","면책"]]
  };
  function teach(g,t,start,dur,item,topic,q,tools){
    const {kind,body=item.caption,name=topic,mode,words,u,caption,step=0}=item;
    const {pen,para,keys,modes}=tools;
    const {W,H}=g,U=Math.min(W,H*.72), elapsed=t-start;
    const at=(f=0)=>g.kAt(t,start+dur*f), k=item.continued?g.kAt(t,start-.4):at(), z=at(.08);
    const pic=motifs[u]||({crash:"wreck",drive:"car",burn:"flame",alert:"ban"}[item.pic]||item.pic);
    const pairs=cases[u],col=kind==="trap"?amber:kind==="example"?indigo:blue;
    const lbl=(s,x,y,w,a=k,c=P.ink,fs=.034)=>text(g,s,x,y,fs,c,a,w);
    const box=(x,y,w,h,a,fill="#fff",stroke=P.line)=>cardBox(g,a,x,y,w,h,{fill,stroke,r:15});
    const tile=(id,x,y,s,a,c=blue)=>icon(g,id,x*W,y*H,s*U,a,t,c);
    const line=(x,y,w,h,c,a)=>g.card(x*W,y*H,w*W,h*H,{fill:c,r:7,shadow:false,alpha:a.a});
    const cue=(f,fx)=>g.cue(t,start+f*dur,fx);
    function header(tag,title,c){
      badge(g,t,.292,.034,.416,.058,tag,c,k,.028);
      lbl(title,.5,.165,.875,k,P.ink,.044);
    }
    function note(s,y=.598,h=.326,c=blue,a=z){
      box(.061,y,.878,h,a);
      line(.086,y+.043,.011,h-.086,c,a);
      para(g,a,s,y+h/2,Math.max(3,Math.floor((h-.031)/.038)),s.length>100?.028:s.length>70?.031:s.length>40?.034:.038,P.ink,.744,.5,h-.065);
    }
    function strip(left,right){
      const f=.35;
      const end=at(f);
      tile(left,.272,.371,.205,k,blue);
      g.arrow(W*.418,H*.365,W*.57,H*.365,{k:at(f*.6),col:blue,lw:3,head:9});
      tile(right,.73,.371,.212,end,green);
    }
    function compareMoney([first,last,a,b,formula]){
      box(.061,.209,.878,.342,k,"#F7FBFF","#C1D8F4");
      tile(pic,.181,.298,.145,k);lbl(formula,.592,.309,.61,z,blue,.037);
      const w=.752, part=w*first/(first+last),bar=.378;
      line(.124,bar,w,.047,"#DAE3F4",k);
      line(.124,bar,part*ease((elapsed/dur-.15)*4),.047,P.purple,k);
      line(.124+part,bar,(w-part)*ease((elapsed/dur-.44)*3),.047,P.green,k);
      lbl(a,.309,.493,.36,at(.18),indigo,.036);lbl(b,.698,.493,.36,at(.48),green,.036);
      cue(.48,"coin");
    }
    function numbers(list,y=.802){
      const d=.828/list.length, h=.104, visible=at(.13);
      // 상자는 한 줄로 함께 나타나고, 발화 순서에 따라 테두리만 강조한다.
      list.forEach((v,j)=>{
        const x=.5+d*(j-(list.length-1)/2), f=.13+.48*j/list.length;
        const active=elapsed/dur>=f && elapsed/dur<f+.48/list.length;
        box(x-d*.473,y,d*.946,h,visible,tints[j],active?tones[j]:"#D7E2F9");
        cell(g,v,x,y+h/2,.037,tones[j],visible,d*.85,h*.74);
        cue(f,"pop");
      });
    }
    // 같은 사례라도 계약 수, 비율, 지급액을 서로 다른 각도에서 보여 준다.
    function chapters(){
      const time=elapsed/dur;
      function sequence(rows,linked=false){
        const width=.843/rows.length;
        rows.forEach(([id,title,answer],j)=>{
          const x=.5+width*(j-(rows.length-1)*.5),f=.59*j/rows.length;
          const a=at(f);
          line(x-width*.477,.229,width*.954,.305,tints[j],a);
          tile(id,x,.323,.153,a,tones[j]);
          lbl(title,x,.438,width*.87,a,P.ink,.032);
          lbl(answer,x,.502,width*.881,at(f+.15),tones[j],.035);
          if(linked&&j)connector(x-width*.5,.34,a);
          cue(f+.15,"pop");
        });
      }
      function compare(rows){
        rows.forEach(([id,input,output],j)=>{
          const y=.302+j*.155, f=j*.4, a=at(f);
          line(.092,y-.066,.816,.137,tints[j],a);
          tile(id,.182,y,.122,a,tones[j]);
          cell(g,input,.413,y+.0025,.032,P.ink,a,.291,.099);
          g.arrow(W*.58,H*y,W*.644,H*y,{k:at(f+.08),col:tones[j],lw:2.5,head:6});
          cell(g,output,.77,y+.0025,.034,tones[j],at(f+.16),.218,.099);
          cue(f+.16,"pop");
        });
      }
      function blocks(title,n,m,sub,delay=.38){
        lbl(title,.5,.283,.756,k,P.ink,.036);
        for(let j=0;j<n;j++){
          const x=.112+j*.776/n, a=at(.08+j*.32/n);
          const show=j<m?blue:indigo;
          line(x,.327,.74/n,.092,j<m?"#DCEBFF":"#E8DEFF",a);
          line(x,.327,.74/n,.092*ease((time-delay-j*.18/n)*5),show,a);
        }
        lbl(sub,.5,.502,.753,at(delay+.1),blue,.039);
        cue(delay+.1,"coin");
      }
      // 지출과 권리 행사는 방향이 다르다. 영상 가운데의 보험회사에서 화살표를 두 번 출발시킨다.
      if(u===66||u===109){
        if(step===0){
          const heat=ease(time*6)*(1-ease((time-.34)*4));
          tile("person",.209,.337,.163,k);
          tile("bank",.5,.337,.168,at(.19),indigo);
          if(u===66)art.car(g,{cx:W*.793,gy:H*.36,L:U*.211,damage:ease(time*6),alpha:k.a});
          else tile("person",.792,.337,.163,k,red);
          if(heat>0){
            art.smoke(g,{cx:.832*W,baseY:.327*H,w:U*.127,h:U*.136,t,amt:heat});
            art.fire(g,{cx:.831*W,baseY:.36*H,w:.154*U,h:.165*U,t,amt:heat});
          }
          ["피보험자","보험회사","가해자"].forEach((v,j)=>lbl(v,.208+.292*j,.455,.234,j===1?at(.19):k,P.ink,.03));
          g.arrow(W*.417,H*.33,W*.289,H*.33,{k:at(.24),col:blue,lw:2,head:7});
          g.arrow(W*.594,H*.33,W*.686,H*.33,{k:at(.53),col:red,lw:2,head:7});
          tile("coin",.453-.207*ease((time-.22)*4),.269,.089,at(.22),blue);
          tile("file",.547+.19*ease((time-.52)*4),.269,.084,at(.52),red);
          lbl("① 보험금 지급",.301,.515,.39,at(.23),blue,.031);
          lbl("② 한도 내 청구",.696,.515,.39,at(.56),red,.031);
          cue(.08,"fire");cue(.25,"coin");cue(.56,"paper");
        }else{
          tile("heart",.251,.371,.197,z,red);tile("hurt",.736,.371,.216,at(.14),blue);
          line(.414,.36,.168,.008,"#A6B5D2",z);
          tile("ban",.5,.363,.133,at(.39),red);
          lbl("원칙적으로 대위 불가",.5,.509,.7,at(.39),red,.035);cue(.39,"alert");
        }
        return true;
      }
      if(u===3){
        if(step===0){
          tile("house",.235,.346,.216,k);
          lbl("건물 2억",.235,.494,.26,k,blue);
          lbl("가입 3억",.647,.294,.43,z,P.ink);
          line(.415,.344,.435,.054,"#F9C5C9",z);
          line(.415,.344,.29*ease((time-.29)*3),.054,P.green,at(.29));
          lbl("지급 한도 2억",.645,.494,.431,at(.54),green,.036);cue(.54,"coin");
        }else if(step===1){
          tile("house",.5,.337,.222,k);
          for(let j=0;j<2;j++){
            const x=.217+j*.566,a=at(.28+.22*j);
            tile("file",x,.343,.147,a,tones[j]);lbl(j?"B사":"A사",x,.494,.183,a,tones[j]);
          }
          lbl("가액 2억 5천만",.5,.494,.369,k,P.ink,.031);cue(.28,"paper");cue(.5,"paper");
        }else if(step===2)blocks("A사 1억 8천만  /  B사 1억 2천만",5,3,"가입금액 비율   3 : 2");
        else blocks("손해액 1억 5천만 원 ÷ 5",5,3,"한 칸에 3천만 원");
        return true;
      }
      if(u===41){
        const units=step?6:8.5;
        lbl("보험가액 1억 · 기준 8천만 원",.5,.29,.769,k,P.ink,.034);
        for(let j=0;j<10;j++){
          line(.13+j*.075,.345,.065,.072,"#D5E2F4",z);
          const w=clamp(units-j)*ease((time-.1-j*.033)*6);
          if(w>0)line(.13+j*.075,.345,.065*w,.072,step?P.orange:P.green,z);
        }
        line(.721,.325,.008,.113,P.red,k);
        lbl(step?"6천만 < 기준  →  3,750만 원":"8,500만 ≥ 기준  →  5천만 원",.5,.509,.765,at(.46),step?amber:green,.036);
        cue(.46,"coin");return true;
      }
      if(u===31&&!step){
        sequence([["bed","첫 입원","120일"],["door","퇴원 기간","30일 제외"],["hospital","재입원","90일"]],true);
        if(time>.64){
          const a=at(.64);
          line(.097,.353,.804,.183,"#F3FAFF",a);
          lbl("120일 + 90일 = 210일",.5,.421,.756,a,blue,.034);
          lbl("입원일당은 180일까지",.5,.497,.756,at(.75),green,.036);
        }
        return true;
      }
      if(u===1){
        if(step===0){
          const progress=clamp(time*2.2), fly={...k,a:k.a*(1-ease((time-.22)*4))};
          for(let j=0;j<6;j++)line(.13+j*.042,.389,.023,.006,"#6698DF",z);
          tile("plane",.17+.237*progress,.373-.06*progress,.174,fly);
          g.disc("?",W*.343,H*.335,.055*U,indigo,"#fff",at(.4));
          tile("file",.545,.355,.169,at(.35),blue);
          g.arrow(.634*W,H*.36,.712*W,H*.36,{k:at(.55),col:blue,lw:2,head:6});
          tile("money",.805,.359,.142,at(.65),green);
          ["행방불명","인정사망","보험금"].forEach((s,j)=>lbl(s,.232+j*.285,.497,.239,at(.19+j*.238),tones[j],.033));
          cue(.33,"paper");cue(.65,"coin");
        }else{
          tile("plane",.234,.342,.18,k);tile("date",.76,.342,.18,at(.29),indigo);
          g.arrow(W*.35,H*.353,W*.64,H*.353,{k:at(.18),col:blue,lw:3,head:9});
          lbl("여행 종료",.233,.491,.284,k,P.ink);lbl("30일 이내",.76,.491,.29,at(.4),indigo,.037);cue(.35,"clock");
        }
        return true;
      }
      const scene=illustrations[u+":"+step];
      if(scene){
        if(scene.length===2)compare(scene);
        else sequence(scene,[20,35,68].includes(u));
        return true;
      }
      return false;
    }
    function connector(x,y,a){
      const half=.039*U;
      g.arrow(x*W-half,y*H,x*W+half,y*H,{k:a,col:blue,sfx:false});
    }
    function film(){
      const cash=kind==="example"&&examples[u+":"+step];
      if(cash){compareMoney(cash);return;}
      const clues=keys(body), lead=prop(body,pic), tail=prop(body,lead===pic?"search":pic,lead);
      const fire=lead==="flame"&&heat.test(body)&&/주택|공장|건물|가게|창고|아파트|주거|집에|집이|집을/.test(body);
      const accident=/충돌|접촉사고|교통사고|추돌|자동차사고|차량 사고/.test(body);
      cardBox(g,k,.06,.207,.88,.351,{grad:gradient(g,.21,.56,"#DBEDFF","#F9FDFF"),stroke:"#CDDEF6"});
      g.clipCard(.06*W,.207*H,.88*W,.351*H,14,()=>{
        if(kind==="example"&&chapters())return;
        if(accident && !step){
          art.road(g,.48*H);art.impact(g,t,start+Math.min(dur*.34,1.6),.481*H,.22*U,"crash");return;
        }
        if(fire&&!step){
          const heat=ease((elapsed/dur-.1)*4);
          line(.06,.487,.88,.087,"#BDD1E9",k);
          art.building(g,{x:.166*W,gy:.49*H,w:.29*U,h:.248*U,t,burn:.62*heat,crack:heat,alpha:k.a});
          art.smoke(g,{cx:.303*W,baseY:.408*H,w:U*.19,h:U*.19,t,amt:heat});
          art.fire(g,{cx:.30*W,baseY:.49*H,w:.245*U,h:.23*U,t,amt:heat});
          tile(lead==="flame"?"shield":lead,.713,.38,.21,at(.37),green);cue(.17,"fire");return;
        }
        if(lead==="plane"||lead==="ship"||/출발지|도착지|귀가 중|운송 중|항해/.test(body)){
          const travel=ease(elapsed/dur);
          const marine=lead==="ship"||/선박|항해/.test(body);
          for(let i=0;i<16;i++)line(.15+i*.044,.417,.021,.006,"#7AA1DD",k);
          tile(marine?"ship":lead==="plane"?"plane":/운송|화물/.test(body)?"truck":lead==="route"?"person":"car",.183+.49*travel,.356-.052*Math.sin(Math.PI*travel),.187,k);
          tile("flag",.852,.381,.108,z,green);
          lbl("출발",.174,.492,.21,k,blue);lbl("도착",.822,.492,.21,at(.6),green);return;
        }
        if(clues.length&&clues.every(s=>/일|개월|시간|주|세|년/.test(s))){
          const labels=clues.length===1?["기준 확인",clues[0]]:clues;
          line(.19,.392,.62*ease(elapsed/dur*1.6),.012,P.sky,k);
          labels.forEach((s,j)=>{
            const x=.19+.62*j/(labels.length-1), f=.54*j/labels.length,b=at(f);
            tile(j===0?"date":j===labels.length-1?"flag":"clock",x,.306,.131,b,tones[j]);
            g.ellipse(x*W,.398*H,U*.017,U*.017,{fill:tones[j],alpha:b.a});
            lbl(s,x,.486,.282,b,tones[j]);cue(f,"clock");
          });return;
        }
        if(lead==="bill"||lead==="money"||lead==="calculator"||clues.length>1){
          tile(lead,.247,.375,.224,z,blue);
          if(clues.length){
            const count=clues.length;
            clues.forEach((s,j)=>{
              const y=.375+(j-(count-1)/2)*.095, a=at(.1+j*.18);
              line(.424,y-.037,.438,.079,tints[j],a);cell(g,s,.643,y+.0025,.038,tones[j],a,.395,.065);
            });cue(.24,/원|금액/.test(body)?"coin":"pop");return;
          }
          tile(tail===lead?"bank":tail,.737,.38,.212,at(.32),green);
          tile("coin",.36+.262*ease(elapsed/dur*1.28),.38-.07*Math.sin(Math.PI*clamp(elapsed/dur*1.28)),.091,z,amber);
          cue(.48,"coin");return;
        }
        const next=tail===lead?(lead==="shield"?"file":"shield"):tail;
        if(/고객|설계사|모집|고지|허락|동의|권유|서명/.test(body)){
          tile("agent",.22,.421,.188,k);tile("person",.779,.421,.19,at(.24),green);
          tile(lead==="agent"?"sign":lead,.5,.306,.161,z,indigo);
          g.arrow(.342*W,.439*H,.65*W,.439*H,{k:at(.39),col:indigo,lw:3,head:9});cue(.43,"paper");return;
        }
        strip(lead,next);
      });
    }
    // 응용 질문에서는 답을 가린다. 다음 녹음에서 조건별 결과가 하나씩 나타난다.
    if(kind==="challenge"||kind==="explain"){
      const reveal=kind==="explain";
      const n=pairs.length;
      if(!reveal&&item.body){
        header("사례 바꾸기",name,indigo);
        cardBox(g,k,.07,.225,.86,.45,{grad:gradient(g,.22,.675,"#E5E7FF","#FFF")});
        const x=.5-(n-1)*.132;
        pairs.forEach(([id],j)=>tile(id,x+j*.264,.43,.199,at(.08+j*.14),tones[j]));
        lbl("같은 주제, 다른 상황",.5,.606,.7,z,indigo,.038);
        para(g,z,body,.8,3,.036);return;
      }
      if(!reveal && g.caseFrame && g.caseFrame(g,t,start,caption,3,"직접 생각해 보기",caption)){
        cue(.22,"pop");return;
      }
      header(reveal?"사례 풀이":"직접 생각해 보기",name,reveal?green:indigo);
      if(!reveal){
        box(.061,.213,.878,.353,k,"#F0F5FF","#C2D8FB");
        const id=prop(caption,pairs[0][0]);
        tile(id,.398,.39,.277,k,blue);
        g.disc("?",.682*W,.337*H,.076*U,indigo,"#fff",at(.22));
        note(caption,.603,.311,indigo);cue(.22,"pop");return;
      }
      const link=[6,14,18,24,31,34,47,61,65,70,76,82,86,88,104,105,107,118,123,125,129,141,149,150,151,156,162,166,167].includes(u);
      if(link || n===3){
        const dx=.864/n;
        pairs.forEach(([id,what,result],j)=>{
          const x=.068+dx*(j+.5), f=.04+.53*j/n, a=at(f);
          box(x-dx*.48,.215,dx*.96,.351,a,tints[j],"#DAE3F9");
          tile(id,x,.326,.167,a,tones[j]);lbl(what,x,.458,dx*.885,a,P.ink2,.029);
          lbl(result,x,.524,dx*.91,at(f+.107),tones[j],.035);
          if(link&&j)connector(x-dx*.5,.349,a);
          cue(f,"pop");
        });
      }else{
        pairs.forEach(([id,what,result],j)=>{
          const y=.207+j*.188,f=j*.38,a=at(f);
          box(.062,y,.876,.169,a,tints[j],"#D0DDF2");
          tile(id,.18,y+.082,.154,a,tones[j]);
          cell(g,what,.412,y+.0845,.031,P.ink2,a,.305,.117);
          g.arrow(W*.581,H*(y+.086),W*.651,H*(y+.086),{k:at(f+.06),col:tones[j],lw:2.3,head:7});
          cell(g,result,.791,y+.0845,.035,tones[j],at(f+.14),.236,.117);cue(f+.14,"pop");
        });
      }
      note(caption,.603,.333,green);return;
    }
    if(kind==="choice"){
      const {no,hit,positive,truth,why,type,continued,delta}=item;
      const opt=q.o[no], answer=q.o[q.a], c=positive?green:red;
      const label=truth?(positive?"맞는 설명":"틀린 설명"):mode==="except"?(hit?"예외에 해당":"공통점에 해당"):(hit?"조건에 맞아요":"조건과 달라요");
      header("보기 "+(no+1)+"번",continued?(truth&&!positive?"어떻게 고칠까요?":"근거와 대조하기"):modes[mode],continued?indigo:blue);
      box(.06,.211,.88,.245,k,positive?"#E7FAF2":"#FFF0EF",positive?"#B3E8CC":"#FFCECB");
      g.disc(no+1,W*.161,H*.292,U*.046,c,"#fff",k);
      cell(g,label,.5,.292,.035,c,k,.48,.071);
      const symbol=prop(opt,prop(why,pic));
      tile(symbol,.825,.287,.109,k,c);
      /* 2026-12-24: 번호 배지 옆 보기 텍스트를 같은 왼쪽 시작선(.232W)에서 좌측 정렬한다. */
      para(g,k,opt,.387,4,.03,P.ink,.656,.232,.108,"left");
      if(hit)pen(g,t,start+.25,"oval",.161,.292,.063*U/W,.063*U/H);
      cue(.08,continued?"paper":hit?"chime":"pop");
      if(delta){
        const value=s=>Number(s.replace(/,/g,"").match(/[0-9.]+/)?.[0]);
        const va=value(opt),vb=value(answer),max=Math.max(va,vb);
        box(.06,.489,.88,.429,z);
        [opt,answer].forEach((s,j)=>{
          const y=.581+j*.091,a=at(.1+j*.17);
          lbl(j?"기준":"보기",.167,y,.13,a,P.sub,.027);
          line(.249,y-.023,.369,.024,"#E3EAF5",a);
          line(.249,y-.023,.369*value(s)/max*ease((t-a.t0)/.56),.024,j?P.green:P.red,a);
          lbl(s,.767,y,.253,a,j?green:red,.033);
        });
        lbl(delta,.5,.754,.7,at(.35),indigo,.041);
        para(g,at(.4),why,.838,4,.026,P.ink,.765,.5,.123);return;
      }
      const clue=cues.find(([re])=>re.test(opt));
      const different=continued&&caption!==why&&caption.length>16;
      const reason=different?caption:why;
      const tag=!truth?"정답과 비교":type==="diff"?"바르게 고치면":positive?"맞는 이유":"확인할 조건";
      box(.06,.492,.88,.429,z);
      const id=prop(reason,clue?.[2]||"book",symbol);
      // 보기를 그대로 한번 더 읽는 대신 교정할 단어와 조건을 시각적으로 짝짓는다.
      const focus=continued && truth && opt.match(/무조건|전액|항상|모두|모든|반드시|관계없이|보상하지 않|아니다|할 수 없다|예외 없이|전부|만으로|일체|오직|않는다|아니한다/);
      if(focus){
        line(.104,.538,.332,.094,positive?"#DBF9EA":"#FFE5E3",z);
        cell(g,focus[0],.27,.585,.036,c,z,.302,.074);
        if(!positive)pen(g,t,start+dur*.21,"oval",.27,.585,.155,.044);
        tile(id,.551,.585,.12,at(.19),green);
        lbl(positive?"적용 범위":"예외 확인",.752,.599,.235,at(.24),indigo,.032);
      }else if(continued && keys(reason).length && truth){
        const figs=keys(reason),w=.778/figs.length;
        figs.forEach((s,j)=>{
          const x=.111+w*(j+.5),a=at(.055+.1*j);
          line(x-w*.472,.538,w*.944,.094,tints[j],a);
          cell(g,s,x,.585,.036,tones[j],a,w*.85,.074);
        });
      }else if(continued && mode==="who"){
        tile("person",.201,.59,.147,z);
        tile(id,.794,.59,.145,at(.22),green);
        lbl("누구의 권한?",.5,.602,.39,z,indigo,.034);
      }else if(continued){
        tile(symbol,.19,.594,.134,z,indigo);
        g.arrow(W*.281,H*.594,W*.373,H*.594,{k:at(.13),col:indigo,lw:2.5,head:7});
        tile(id,.47,.594,.127,at(.19),green);
        lbl(tag,.733,.611,.31,z,green,.032);
      }else{
        tile(id,.211,.59,.138,z,indigo);
        lbl(clue?.[1]||tag,.591,.601,.54,z,indigo,.036);
      }
      if(!truth&&!continued&&answer!==opt){
        para(g,z,answer,.702,3,.03,green,.773,.5,.091);
        para(g,at(.2),reason,.824,5,.026,P.ink,.773,.5,.134);
      }else para(g,at(.15),reason,.779,6,.032,P.ink,.77,.5,.22);
      return;
    }
    if(kind==="summary"){
      header("판단 근거 복습",name,indigo);
      const n=pairs.length, y=.346;
      box(.063,.213,.874,.296,k,"#F2F5FF","#D5DBF8");
      pairs.forEach(([id,label],j)=>{
        const x=.5+.829/n*(j-(n-1)/2),a=at(.064+j*.096);
        tile(id,x,y-.027,.148,a,tones[j]);
        lbl(label,x,y+.099,.763/n,a,tones[j],.03);
      });
      note(item.why,.557,.36,indigo,at(.17));
      return;
    }
    if(kind==="stem"){
      header("문제 읽는 순서",modes[mode],blue);
      note(body,.214,.347,blue,k);
      const ids=mode==="time"?["date","clock","flag"]:mode==="who"?["person","sign","agent"]:mode==="math"?["money","bill","chart"]:[pic,"search","list"];
      approach[mode].forEach((s,j)=>{
        const a=at(.09+j*.22),x=.219+j*.28;
        tile(ids[j],x,.714,.165,a,tones[j]);lbl(s,x,.859,.257,a,tones[j],.031);
        if(j)g.arrow((x-.183)*W,H*.713,(x-.097)*W,H*.713,{k:a,col:P.sky,lw:2,head:6});
      });return;
    }
    if(kind==="example"){
      // Keep calculations, comparisons and multi-stage diagrams intact.
      if(g.caseFrame && !illustrations[u+":"+step] && !examples[u+":"+step] && step===0 && !keys(body).length &&
          g.caseFrame(g,t,start,body,2,"사례 "+(step+1),body))return;
      header("사례 "+(step+1),name,col);film();note(body,.596,.333,col);return;
    }
    if(kind==="rule"&&item.body){
      header("가장 중요한 근거",name,blue);
      box(.064,.222,.872,.663,k,"#FFF9E9","#F2D299");
      tile(prop(body,pic),.38,.395,.234,k,blue);
      pen(g,t,start+dur*.5,"star",.707,.38,.067*U/W,.067*U/H);
      para(g,z,body,.688,7,.036,P.ink,.752);return;
    }
    if(kind==="rule"||kind==="trap"){
      const trap=kind==="trap", values=keys(body);
      header(trap?"헷갈리는 조건":"왜 그럴까요?",name,col);
      if(!trap&&values.length){
        note(body,.214,.393,blue,k);
        tile(prop(body,pic),.5,.701,.161,z,blue);numbers(values);return;
      }
      if(trap&&step%2===0){
        const a=prop(body,pic), b=prop(body,a==="search"?"book":"search",a);
        box(.062,.205,.876,.319,k,"#FFF6E7","#F5DBB3");
        tile(a,.265,.36,.216,k,amber);
        tile(b,.737,.36,.21,at(.26),indigo);
        g.disc("?",W*.5,H*.36,.043*U,amber,"#fff",z);
        note(body,.561,.357,col);cue(.14,"alert");return;
      }
      if(!trap){film();note(body,.593,.341,col);return;}
      note(body,.21,.397,amber,k);
      if(values.length){lbl("비교할 숫자",.5,.725,.56,z,amber,.036);numbers(values);}
      else{
        const a=prop(body,pic), b=prop(body,"search",a);
        tile(a,.258,.768,.211,z,amber);tile(b,.747,.768,.204,at(.42),blue);
        g.arrow(W*.415,H*.77,W*.574,H*.77,{k:at(.31),col:amber,lw:3,head:8});
      }
      return;
    }
    if(kind==="recall"){
      header("그림만 보고 복습",name,indigo);
      const letters=words.map(w=>w[0]).join(" · ");
      lbl(letters,.5,.24,.81,z,indigo,.039);
      pairs.forEach(([id,what,result],j)=>{
        const y=.282+.65/pairs.length*j,h=.589/pairs.length;
        box(.067,y,.865,h,k,tints[j]);
        tile(id,.218,y+h/2,.187,z,tones[j]);
        lbl(what,.608,y+h*.413,.53,k,P.ink2,.033);
        const f=.46+.33*j/pairs.length;
        if(elapsed/dur<f)lbl("?",.606,y+h*.793,.4,z,indigo,.05);
        else {lbl(result,.606,y+h*.771,.506,at(f),tones[j],.041);cue(f,"pop");}
      });return;
    }
  }
  window.VOD_CASES={teach,prop,motifs};
})(window.VOD_ART);
