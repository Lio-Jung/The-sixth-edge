const size = 34;
const directions = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
const el = (id) => document.getElementById(id);
let state;

const rand = (min, max) => min + Math.floor(Math.random() * (max - min + 1));
const key = (q, r) => q + ',' + r;
const neighbors = (tile) =>
  directions.map(([dq, dr]) => state.tiles.get(key(tile.q + dq, tile.r + dr))).filter(Boolean);

function addtile(q, r, type) {
  if (state.tiles.has(key(q, r))) return;
  const tile = { q, r, type, open: false, attack: 0 };
  if (!type) {
    const roll = Math.random();
    tile.type = roll < 0.35 ? 'monster' : roll < 0.43 ? 'chest' : roll < 0.50 ? 'spring' : 'empty';
  }
  // 약한 몬스터가 더 자주 나오도록 가중치
  if (tile.type === 'monster') tile.attack = 1 + Math.floor(Math.pow(Math.random(), 1.5) * 5);
  state.tiles.set(key(q, r), tile);
}

function opentile(tile) {
  tile.open = true;
  state.pos = tile;
  directions.forEach(([dq, dr]) => addtile(tile.q + dq, tile.r + dr));
}

function startgame() {
  state = { hp: 10, maxhp: 10, level: 1, exp: 0, turns: 10, moves: 0, tents: 2, over: false, tiles: new Map() };
  addtile(0, 0, 'empty');
  opentile(state.tiles.get(key(0, 0)));
  el('log').textContent = '';
  el('overlay').hidden = true;
  log('탐험 시작! 주사위를 굴려 이동력을 얻으세요.');
  render();
}

function log(message) {
  const line = document.createElement('div');
  line.textContent = message;
  el('log').prepend(line);
}

const needexp = () => 5 + state.level * 5;

function gainexp(amount) {
  state.exp += amount;
  log(`✨ 경험치 +${amount}`);
  while (state.exp >= needexp()) {
    state.exp -= needexp();
    state.level++;
    state.maxhp += 3;
    state.hp = state.maxhp;
    log(`⬆️ 레벨 ${state.level}! 최대 HP +3, HP 완전 회복`);
  }
}

function die(reason) {
  state.hp = 0;
  state.over = true;
  log('💀 ' + reason);
  el('result').textContent = `${reason} (도달 레벨 ${state.level})`;
  el('overlay').hidden = false;
}

function clicktile(tile) {
  if (state.over) return;
  if (tile.open) {
    state.pos = tile;
    render();
    return;
  }
  if (!neighbors(tile).some((n) => n.open)) return log('열린 타일과 인접한 칸만 열 수 있습니다.');
  if (state.moves < 1) return log('이동력이 없습니다. 주사위를 굴리세요.');

  state.moves--;
  opentile(tile);

  if (tile.type === 'monster') {
    if (state.hp <= tile.attack) {
      die(`공격력 ${tile.attack} 몬스터에게 쓰러졌습니다.`);
      return render();
    }
    state.hp -= tile.attack;
    log(`⚔️ 공격력 ${tile.attack} 몬스터 처치! HP -${tile.attack}`);
    gainexp(tile.attack);
  } else if (tile.type === 'chest') {
    log('📦 보물상자 발견!');
    gainexp(rand(3, 6));
  } else if (tile.type === 'spring') {
    const heal = Math.min(5, state.maxhp - state.hp);
    state.hp += heal;
    log(`⛲ 회복 샘물! HP +${heal}`);
  } else {
    log('빈 땅을 탐험했습니다.');
  }

  if (state.turns === 0) {
    state.hp--;
    log('🥵 탈진 상태: HP -1');
    if (state.hp <= 0) die('탈진해서 쓰러졌습니다.');
  }
  render();
}

function rolldice() {
  if (state.over) return;
  state.turns = Math.max(0, state.turns - 1);
  state.moves = rand(1, 4);
  log(`🎲 이동력 ${state.moves} 획득 (남은 턴 ${state.turns})`);
  if (state.turns === 0) log('⚠️ 탈진 상태! 타일을 열 때마다 HP가 1 깎입니다.');
  render();
}

function usetent() {
  if (state.over || state.tents < 1) return;
  state.tents--;
  state.hp = Math.min(state.maxhp, state.hp + Math.ceil(state.maxhp / 2));
  state.turns += 5;
  log('⛺ 휴식: HP 50% 회복, 남은 턴 +5');
  render();
}

function svgnode(tag, attributes, parent) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const name in attributes) node.setAttribute(name, attributes[name]);
  parent.appendChild(node);
  return node;
}

const center = (tile) => ({
  x: size * Math.sqrt(3) * (tile.q + tile.r / 2),
  y: size * 1.5 * tile.r,
});

function render() {
  el('hp').textContent = `${state.hp} / ${state.maxhp}`;
  el('level').textContent = state.level;
  el('exp').textContent = `${state.exp} / ${needexp()}`;
  el('turns').textContent = state.turns === 0 ? '0 (탈진)' : state.turns;
  el('moves').textContent = state.moves;
  el('tent').textContent = `⛺ 텐트 치기 (${state.tents}/2)`;
  el('tent').disabled = state.tents === 0;

  const tiles = [...state.tiles.values()];
  const points = tiles.map(center);
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const left = Math.min(...xs) - size;
  const top = Math.min(...ys) - size;
  const width = Math.max(...xs) + size - left;
  const height = Math.max(...ys) + size - top;

  const map = el('map');
  map.textContent = '';
  const svg = svgnode('svg', { width, height, viewBox: `${left} ${top} ${width} ${height}` }, map);

  tiles.forEach((tile) => {
    const { x, y } = center(tile);
    const reachable = !tile.open && neighbors(tile).some((n) => n.open);
    let style = tile.open ? `open ${tile.type}` : 'hidden';
    if (reachable) style += ' reachable';
    if (tile === state.pos) style += ' player';

    const group = svgnode('g', { class: 'tile ' + style }, svg);
    const corners = [0, 1, 2, 3, 4, 5].map((i) => {
      const angle = (Math.PI / 180) * (60 * i - 30);
      return `${x + size * Math.cos(angle)},${y + size * Math.sin(angle)}`;
    });
    svgnode('polygon', { points: corners.join(' ') }, group);
    const write = (content, dy) => {
      svgnode('text', { x, y: y + dy }, group).textContent = content;
    };

    if (!tile.open) {
      write('?', 0);
    } else {
      // 아직 열리지 않은 인접 몬스터의 공격력 합
      const danger = neighbors(tile)
        .filter((n) => !n.open && n.type === 'monster')
        .reduce((sum, n) => sum + n.attack, 0);
      const icon = { monster: '💀', chest: '📦', spring: '⛲' }[tile.type];
      if (icon) write(icon, -10);
      write(danger, icon ? 13 : 0);
    }
    group.addEventListener('click', () => clicktile(tile));
  });

  // 플레이어가 화면 중앙에 오도록 스크롤
  const player = center(state.pos);
  map.scrollLeft = player.x - left - map.clientWidth / 2;
  map.scrollTop = player.y - top - map.clientHeight / 2;
}

el('roll').addEventListener('click', rolldice);
el('tent').addEventListener('click', usetent);
el('restart').addEventListener('click', startgame);
startgame();
