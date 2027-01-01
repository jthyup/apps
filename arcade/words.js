'use strict';
// Curated answers double as clues for the initials game. Keep the order stable for shared links.
const StarWords=(()=>{
const groups={
  동물:'토끼 강아지 고양이 사자 호랑이 코끼리 고래 다람쥐 참새 비둘기 펭귄 여우 기린 판다 나비 거북이 병아리 앵무새 잠자리 물고기 돌고래 개구리 얼룩말 무당벌레 반딧불이 북극곰 하마 악어 고슴도치 부엉이 독수리 수달 타조 상어 해파리 사슴 백조 까치 도마뱀 청설모 오리 멧돼지 송아지 양 비버 코알라 갈매기 홍학 개미 말 문어 낙타 황소 얼룩소 다슬기 두더지 오징어 사마귀 참치 장어 고등어 달팽이 가오리 소라 소라게 가재 도토리벌레',
  자연:'별빛 달빛 햇빛 햇살 노을 하늘 바다 모래 바람 구름 비 눈 안개 무지개 숲 산 강 호수 물결 물방울 풀잎 나무 들판 꽃잎 태양 달 별 강물 별똥별 은하수 우주 지구 행성 바위 계곡 폭포 빗물 단풍 새싹 솔잎 이슬 안개꽃 해변 바닷가 그늘 햇볕 눈꽃 바닷물 정원 보름달 초승달 지평선 산책길 바닷속 폭풍 돌멩이 얼음 봄비 샘물 우레 파도 번개 천둥 햇무리 석양 초원 숲속 빙산 산길 수풀 바람결 설산 겨울바람 지진 화산 사막 가을비 빗방울 장마 해돋이 햇살 눈사람 동굴 남극 산호 수평선 구름다리 일몰 우박 달무리 빙하 대지 별자리 북두칠성 백두산 목성 화성 금성 수성 토성',
  음식:'사과 수박 포도 딸기 참외 바나나 복숭아 오렌지 자두 체리 감귤 오이 당근 감자 양파 고구마 파인애플 옥수수 토마토 버섯 김밥 김치 비빔밥 밥 국수 라면 우동 자장면 빵 우유 물 과자 주스 소금 설탕 달걀 꿀 치즈 초콜릿 아이스크림 찐빵 만두 떡볶이 떡국 냉면 콩나물 미역국 된장 간장 고추장 호떡 팥빙수 피자 햄버거 샌드위치 요구르트 수프 식빵 케이크 호박 식혜 팝콘 사탕 레몬 멜론 키위 두부 송편 볶음밥 꿀떡 배추 샐러드 간식 반찬 국물 홍차 버터 고기 대추 도시락 찹쌀 통닭 닭고기 떡갈비 고추 마늘 배 단감 국밥 순대 소시지 튀김 매실 보리 아침밥 점심 저녁 야식 된장국 탄산수 커피 호두 생선 과일 요리 음식 식당',
  물건:'모자 우산 시계 가방 안경 의자 책상 연필 지우개 공책 자전거 자동차 버스 기차 비행기 로켓 신발 양말 장갑 목도리 옷장 침대 이불 베개 거울 휴지 수건 비누 칫솔 치약 바구니 상자 열쇠 편지 종이 달력 선물 풍선 인형 장난감 사진 카메라 전화기 컴퓨터 키보드 마우스 리본 병 물병 컵 그릇 숟가락 젓가락 냄비 접시 빗자루 빗 자동차 가위 책 문 가로등 전구 창문 교과서 책장 보석 다이아몬드 나침반 지도 배낭 모래시계 손전등 단추 물감 색연필 크레파스 그림 종이컵 세탁기 냉장고 선풍기 텔레비전 종 탁자 주전자 소파 신호등 지갑 동전 카드 신문 도장 양산 풍차 종이배 장화 운동화 치마 바지 가구 볼펜 풀 달력 필통 사진기 고무줄 금반지 화분 돋보기 담요 손수건 망원경 우주선 다리미 바람개비 우체통 비눗방울 가면 나팔 전등 전철 지하철 여객선 자물쇠 안대 종이학 유리창 꽃병 문고리',
  생활:'학교 친구 가족 엄마 아빠 동생 언니 누나 오빠 형제 자매 아기 선생님 의사 경찰 소방관 요리사 화가 가수 배우 학생 도서관 공원 놀이터 교실 운동장 병원 시장 마을 소풍 여행 방학 숙제 공부 시험 입학 졸업 운동 산책 생일 사랑 마음 행복 기쁨 미소 웃음 음악 노래 영화 동화 이야기 독서 만화 일기 피아노 기타 바이올린 악기 연주 공연 그림자 꿈 희망 평화 용기 미래 약속 이름 한글 낱말 단어 문장 문제 정답 숫자 단서 시간 오늘 내일 어제 아침 오후 새벽 밤낮 하루 가을 겨울 여름 봄날 세상 나라 도시 거리 골목 건물 아파트 계단 다리 터널 신호 마법 마법사 요정 보물 왕자 공주 모험 탐험 우정 인사 생각 건강 안전 추억 비밀 자유 노력 성공 실패 도전 시작 마지막 반짝 축제 모임 박물관 은행 우체국 영화관 한국 서울 제주도 고향 공항 소리 세수 청소 목욕 수영 축구 야구 농구 배구 탁구 달리기 줄넘기 운동회 경기장 퍼즐 바둑 승리 응원 등산 숨바꼭질 모래성 낚시 수업 정거장 운동복 자랑 교실 경주 교통 색깔 노랑 분홍 초록 파랑 빨강 하양 검정 노란색 보라색 무늬 무게 길이 별명 달력 거짓말 날짜 주말 오후 날씨 계절 비행 도착 출발 소원 동물 자연 밤하늘 무대 나이 생명 태극기 태권도 한복 믿음 기차역 도움 질문 대답 친구들 준비 학교생활 옛날 옛이야기 도서 상품 선수 속도 그림책 소설 계획 악보 박수 출석',
};
const initials='ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ',vowels='ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ',ends=' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ';
const split={'ㄲ':'ㄱㄱ','ㄸ':'ㄷㄷ','ㅃ':'ㅂㅂ','ㅆ':'ㅅㅅ','ㅉ':'ㅈㅈ','ㅘ':'ㅗㅏ','ㅙ':'ㅗㅐ','ㅚ':'ㅗㅣ','ㅝ':'ㅜㅓ','ㅞ':'ㅜㅔ','ㅟ':'ㅜㅣ','ㅢ':'ㅡㅣ','ㄳ':'ㄱㅅ','ㄵ':'ㄴㅈ','ㄶ':'ㄴㅎ','ㄺ':'ㄹㄱ','ㄻ':'ㄹㅁ','ㄼ':'ㄹㅂ','ㄽ':'ㄹㅅ','ㄾ':'ㄹㅌ','ㄿ':'ㄹㅍ','ㅀ':'ㄹㅎ','ㅄ':'ㅂㅅ'};
const expand=t=>Array.from(t,c=>split[c]||c).join('');
function letters(text){
  let chars='';
  for(const c of text.normalize('NFC')){
    const n=c.charCodeAt(0)-44032;
    if(n>=0&&n<11172)chars+=initials[Math.floor(n/588)]+vowels[Math.floor(n/28)%21]+ends[n%28].trim();
    else if(/[ㄱ-ㅎㅏ-ㅣ]/.test(c))chars+=c;
  }
  return expand(chars);
}
const initial=word=>Array.from(word,c=>initials[Math.floor((c.charCodeAt(0)-44032)/588)]).join('');
function grade(guess,answer){
  const left=answer.split(''),marks=Array(guess.length).fill('miss');
  for(let i=0;i<guess.length;i++)if(answer[i]===guess[i]){marks[i]='hit';left[i]=null}
  for(let i=0;i<guess.length;i++)if(marks[i]==='miss'){
    const k=left.indexOf(guess[i]);
    if(k>=0){marks[i]='near';left[k]=null}
  }
  return marks;
}
const entries=[],seen=new Set();
for(const [category,items] of Object.entries(groups))for(const word of items.split(' ')){
  if(seen.has(word)||word.length<2)continue;
  entries.push({word,category,initial:initial(word),letters:letters(word)});seen.add(word);
}
const pool=len=>entries.filter(x=>x.letters.length===len);
return {entries,pool,initial,letters,grade};
})();
if(typeof module!=='undefined')module.exports=StarWords;
