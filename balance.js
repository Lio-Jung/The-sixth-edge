// 게임의 모든 수치는 여기에서만 조절한다.
// [미적용] 표시는 값만 정의되어 있고 아직 게임에 연결되지 않은 항목.
// weight는 합이 100일 필요 없음. 서로의 비율만 의미가 있고 0이면 안 나옴.
const BALANCE = {
  // 1. 기본 수치
  start: { hp: 10, maxenergy: 15, str: 1, dex: 1, int: 1, gold: 0, potions: 1, tents: 1 },
  levelup: { expbase: 5, expperlevel: 5, maxhp: 3, maxenergy: 0, str: 0, dex: 0, int: 0 }, // 필요 경험치 = expbase + 레벨 x expperlevel
  exhaustion: { statratio: 0.5 }, // 탈진 중 힘/민첩/지능 비율(소수점 내림)
  death: { revivehpratio: 0.5, goldlossratio: 0.5 }, // 부활 체력 = 최대 체력 비율, 잃는 골드 비율
  move: { energycost: 1 }, // 1칸 이동 비용
  potion: { heal: 3 },
  inn: { cost: 5 },
  chest: { expmin: 3, expmax: 6 },
  spring: { heal: 5 },

  monster: {
    goldreward: 1,
    baseattack: 1,
    safedistance: 2, // 이 거리까지는 기본 공격력
    distancestep: 2.5, // 이 거리마다 공격력 +1
    minattack: 1,
    maxattack: 5,
    variation: [
      { id: 'same', add: 0, weight: 65 },
      { id: 'strong', add: 1, weight: 25 },
      { id: 'weak', add: -1, weight: 10 },
    ],
  },

  map: {
    saferadius: 2, // 시작 마을 주변 빈 겹 수
    blockedtypes: ['mountain', 'deepwater'], // 지나갈 수 없는 타일 종류
    biomefollow: 0.88, // 이웃 지형을 따라갈 확률 (0~1)
    biomes: [
      { id: 'grass', index: 0, weight: 45 },
      { id: 'water', index: 1, weight: 30 },
      { id: 'city', index: 2, weight: 25 },
    ],
  },

  // 2. 주사위. min = 이 점수 이상이면 적용 (작은 값부터 적는다)
  dice: {
    startenergy: [{ min: 0, count: 5, sides: 3 }], // 5~15
    innenergy: [{ min: 0, count: 5, sides: 3 }], // 5~15
    tenthp: [ // 점수: str
      { min: 1, count: 3, sides: 4 },
      { min: 5, count: 4, sides: 4 },
      { min: 10, count: 5, sides: 4 },
    ],
    tentenergy: [ // 점수: scores.tentenergy
      { min: 0, count: 2, sides: 4 },
      { min: 50, count: 3, sides: 4 },
      { min: 100, count: 4, sides: 4 },
    ],
  },
  scores: { tentenergy: { str: 3, dex: 7 } }, // 점수 = str x 3 + dex x 7

  // 3. 확률 가중치
  tiles: [
    { id: 'monster', weight: 200 },
    { id: 'chest', weight: 0 }, // 비활성화
    { id: 'spring', weight: 0 }, // 비활성화
    { id: 'empty', weight: 500 },
    { id: 'village', weight: 10 },
  ],
  randomevents: [ // [미적용] 랜덤 이벤트 등장 빈도
    { id: 'none', weight: 100 },
    { id: 'oldgate', weight: 0 },
  ],

  // 4. 판정 이벤트 [미적용]. 한 줄 추가하면 이벤트 하나
  checks: [
    { id: 'oldgate', stat: 'str', dc: 10, dice: { count: 3, sides: 4 }, reward: { gold: 3 }, penalty: { hp: 2 } },
  ],
};
