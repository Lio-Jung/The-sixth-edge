# 육각 드래곤스위퍼

HTML5, CSS3, Vanilla JavaScript(라이브러리 없음). GitHub Pages 배포, PC와 폰 지원.
**새 작업을 시작하기 전에 이 문서를 먼저 읽고 지킬 것.**

## 절대 규칙

1. 모든 게임 내 오브젝트, 캐릭터, UI 아이콘, 재화는 반드시 assets/ 폴더 내의 스프라이트 시트 PNG 파일(32x32 또는 64x56 격자)로 표현되어야 하며, JS 코드로 임의의 도형이나 이모지를 그려 대체하지 않는다.
2. 새로운 오브젝트나 애니메이션이 필요해지면, 개발자가 덧그릴 수 있도록 격자 칸 안에 라벨 텍스트가 적힌 규격화된 임시 PNG를 먼저 생성해 제공한다.
3. 새 프레임은 시트 오른쪽 끝에 추가한다(기존 번호 유지). 아래 표도 함께 갱신한다.
4. 개발자가 그린 PNG는 덮어쓰지 않는다. 시트를 늘릴 때는 최신 PNG를 받아 기존 칸을 보존한다.

예외: 화면 전체 동적 효과(탈진 붉은 비네팅 등)는 CSS/Canvas 오버레이 가능. 숫자와 글자는 코드로 표시.

## 핵심 원칙: 데이터와 로직 분리

- **데이터 분리**: 모든 스탯 계수, 주사위 개수/면수 테이블, 확률 가중치, 이벤트 난이도 및 보상 수치는 절대 game.js 등에 하드코딩하지 않고 balance.js에만 정의한다.
- **공통 함수 사용**: 새로운 스탯 판정이나 랜덤 이벤트를 추가할 때는 반드시 balance.js에 설정을 추가하고, 기존 공통 판정 함수(getDiceConfig, rollMultiDice, pickWeighted)를 재사용한다.
- **문서 동기화**: balance.js의 구조나 주요 규칙이 변경될 때마다 README.md의 설명도 함께 최신화한다.

## balance.js 구조 (const BALANCE)

| 키 | 내용 |
|---|---|
| start, levelup | 초기 수치, 레벨업 상승치 |
| exhaustion, death | 탈진 스탯 감소, 부활 페널티 |
| move, potion, inn, chest, spring | 행동·아이템·시설 수치 |
| monster, map | 몬스터 공격력/보상, 시작 빈 구역, 지형 |
| dice, scores | 구간별 주사위 `{ min, count, sides }`, 스탯 합산 계수 |
| tiles, randomevents | 가중치 `{ id, weight }` (합 100 불필요) |
| checks | 판정 이벤트 `{ id, stat, dc, dice, reward, penalty }` |

## 체력·에너지 규칙

- 상단 게이지: 하트(체력) 뒤에 번개(에너지), 5칸마다 간격. 최대치는 체력 10, 에너지 15(주사위 5~15).
- 1칸 이동에 에너지 1, 전투는 몬스터 공격력만큼 소모. 모자란 피해는 체력에서 깎인다.
- 에너지 0 = 탈진: 힘/민첩/지능 절반, 이동은 무료, 붉은 비네팅.
- 마을 타일에 들어서면 체력 완전 회복 + 에너지 재굴림. 여관(유료)은 다시 굴릴 때 사용.
- 체력이 0 미만이면 사망(0은 생존). 최근 마을에서 체력 절반으로 부활하고 골드 절반을 잃은 뒤 에너지를 굴린다.
- 경로는 열린 타일 BFS. 미처치 몬스터(tile.alive)와 map.blockedtypes는 우회한다.
balance.js의 `[미적용]` 항목은 값만 있고 게임에 아직 연결되지 않았다. 연결하면 표시를 지운다.

상자와 샘은 비활성화 상태(balance.js tiles의 weight 0).

## 공통 판정 함수 (game.js)

- `getDiceConfig(table, statvalue)` → `{ count, sides }`
- `rollMultiDice(count, sides)` → `{ rolls, sides, total }` (rolls는 주사위별 눈, 굴림 연출용)
- `pickWeighted(items)` → 뽑힌 항목 (뽑을 것이 없으면 null)

주사위 연출은 여러 개를 지원하며 dice.png는 4면까지다. 면수를 늘리면 그림을 먼저 확장한다.

## 작업 방식

- 대화는 한국어. 코드의 영어 이름은 전부 소문자 (예외: BALANCE, getDiceConfig, rollMultiDice, pickWeighted).
- 최소한의 수정만 하고, 기존 기능과 파일 연결을 깨지 않는다.
- 설명 없이, 수정한 파일만 폴더 구조 그대로 ZIP으로 제공한다.

## 파일 구조

```
index.html      화면, HUD, 팝업
balance.js      모든 수치 (가장 먼저 로드)
style.css       스타일, UI 아이콘 표시
sprites.js      시트 로딩, 프레임 번호, drawframe()
hero.js         캐릭터 애니메이션
game.js         맵, 규칙, 입력, 줌, 마을
README.md       이 문서
assets/
  tiles.png     64x56 x 9   (576x56)
  overlays.png  64x56 x 5   (320x56)
  warrior.png   32x32 x 13  (416x32)
  objects.png   32x32 x 7   (224x32)
  ui_icons.png  32x32 x 11  (352x32)
  effects.png   32x32 x 3   (96x32)
  dice.png      32x32 x 8   (256x32)
  vignette.png  640x360 한 장 (탈진 화면 효과, 투명 배경)
```

## 프레임 매핑 (번호는 0부터)

| 파일 | 번호: 내용 |
|---|---|
| tiles.png | 0~2: 초원, 3~5: 물, 6~8: 도시 바닥 |
| overlays.png | 0: 안 연 타일, 1: 마우스 올림, 2: 갈 수 없는 타일, 3: 처치한 몬스터(노랑), 4: 현재 위치 |
| warrior.png | 0: 대기1, 1: 대기2, 2: 뒤 대기1, 3: 뒤 대기2, 4: 공격 준비, 5: 공격, 6: 뒤 공격 준비, 7: 뒤 공격, 8: 레벨업1, 9: 레벨업2, 10: 사망1, 11: 사망2, 12: 사망3 |
| objects.png | 0: 몬스터, 1: 상자, 2: 샘, 3: 마을, 4: 도시, 5: 성, 6: 동굴 |
| ui_icons.png | 0: 체력, 1: 에너지, 2: 골드, 3: 포션, 4: 텐트, 5: 상점, 6: 퀘스트, 7: 여관, 8: 닫기, 9: 사망, 10: 유료재화(보석, 미사용) |
| effects.png | 0: 그림자, 1: 앞 검격, 2: 뒤 검격 |
| dice.png | 0~3: 눈 1~4, 4~7: 빛나는 눈 1~4 |

warrior.png는 오른쪽 방향 기준이며 왼쪽은 코드에서 좌우 반전한다.
