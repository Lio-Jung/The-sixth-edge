const size = 40;
const tilt = Math.sin((70 * Math.PI) / 180); // 70도 위에서 내려다본 각도
const lens = 0.25; // 볼록렌즈 왜곡 강도
const directions = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
const el = (id) => document.getElementById(id);
let state;
let drag = null;
let dragged = false;

const rand = (min, max) => min + Math.floor(Math.random() * (max - min + 1));
const key = (q, r) => q + ',' + r;
const neighbors = (tile) =>
  directions.map(([dq, dr]) => state.tiles.get(key(tile.q + dq, tile.r + dr))).filter(Boolean);

function monsterattack(q, r) {
  const distance = (Math.abs(q) + Math.abs(r) + Math.abs(q + r)) / 2;
  const base = 1 + Math.floor(Math.max(0, distance - 2) / 2.5);
  const roll = Math.random();
  const spread = roll < 0.65 ? 0 : roll < 0.9 ? 1 : -1;
  return Math.min(5, Math.max(1, base + spread));
}

function addtile(q, r, type) {
  if (state.tiles.has(key(q, r))) return;
  const tile = { q, r, type, open: false, attack: 0 };
  if (!type) {
    const roll = Math.random();
    const monster = 2 / 7;
    tile.type = roll < monster ? 'monster' : roll < monster + 0.08 ? 'chest' : roll < monster + 0.15 ? 'spring' : 'empty';
  }
  if (tile.type === 'monster') tile.attack = monsterattack(q, r);
  state.tiles.set(key(q, r), tile);
}

function opentile(tile) {
  tile.open = true;
  state.pos = tile;
  state.camera = center(tile);
  directions.forEach(([dq, dr]) => addtile(tile.q + dq, tile.r + dr));
}

function startgame() {
  state = { hp: 10, maxhp: 10, level: 1, exp: 0, turns: 10, moves: 0, str: 1, dex: 1, int: 1, potions: 1, tents: 1, rolling: false, over: false, tiles: new Map() };
  // 중앙과 주변 6칸은 적 없이 열린 상태로 시작
  addtile(0, 0, 'empty');
  directions.forEach(([q, r]) => addtile(q, r, 'empty'));
  directions.forEach(([q, r]) => opentile(state.tiles.get(key(q, r))));
  opentile(state.tiles.get(key(0, 0)));
  el('overlay').hidden = true;
  render();
}

const needexp = () => 5 + state.level * 5;

function gainexp(amount) {
  state.exp += amount;
  while (state.exp >= needexp()) {
    state.exp -= needexp();
    state.level++;
    state.maxhp += 3;
    state.hp = state.maxhp;
  }
}

function die(reason) {
  state.hp = 0;
  state.over = true;
  el('result').textContent = `${reason} (도달 레벨 ${state.level})`;
  el('overlay').hidden = false;
}

function clicktile(tile) {
  if (state.over || state.rolling) return;
  if (tile.open) {
    state.pos = tile;
    state.camera = center(tile);
    render();
    return;
  }
  if (!neighbors(tile).some((n) => n.open)) return;
  if (state.moves < 1) return;

  state.moves--;
  opentile(tile);

  if (tile.type === 'monster') {
    if (state.hp <= tile.attack) {
      die(`공격력 ${tile.attack} 몬스터에게 쓰러졌습니다.`);
      return render();
    }
    state.hp -= tile.attack;
    gainexp(tile.attack);
  } else if (tile.type === 'chest') {
    gainexp(rand(3, 6));
  } else if (tile.type === 'spring') {
    const heal = Math.min(5, state.maxhp - state.hp);
    state.hp += heal;
  }

  if (state.turns === 0) {
    state.hp--;
    if (state.hp <= 0) die('탈진해서 쓰러졌습니다.');
  }
  render();
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// 주사위 눈 위치 (3x3 격자 번호)
const pips = { 1: [5], 2: [3, 7], 3: [3, 5, 7], 4: [1, 3, 7, 9] };

function showface(value) {
  el('dice').innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9]
    .map((cell) => (pips[value].includes(cell) ? '<i></i>' : '<span></span>'))
    .join('');
}

async function endturn() {
  if (state.over || state.rolling || state.moves > 0) return;
  state.rolling = true;
  state.turns = Math.max(0, state.turns - 1);
  const result = rand(1, 4);
  render();

  const dice = el('dice');
  dice.hidden = false;
  const spin = dice.animate(
    [{ transform: 'rotate(0deg) scale(.7)' }, { transform: 'rotate(720deg) scale(1)' }],
    { duration: 900, easing: 'ease-out' }
  );
  for (let i = 0; i < 10; i++) {
    showface(rand(1, 4));
    await wait(90);
  }
  await spin.finished;
  showface(result);
  dice.classList.add('glow');
  await wait(600);

  // 빛나는 주사위가 이동력 숫자로 날아감
  const from = dice.getBoundingClientRect();
  const to = el('moves').getBoundingClientRect();
  const dx = to.left + to.width / 2 - (from.left + from.width / 2);
  const dy = to.top + to.height / 2 - (from.top + from.height / 2);
  const fly = dice.animate(
    [{ transform: 'none', opacity: 1 }, { transform: `translate(${dx}px, ${dy}px) scale(.15)`, opacity: 0.8 }],
    { duration: 600, easing: 'ease-in', fill: 'forwards' }
  );
  await fly.finished;
  dice.hidden = true;
  dice.classList.remove('glow');
  fly.cancel();

  state.moves += result;
  state.rolling = false;
  render();
  el('moves').animate([{ transform: 'scale(2)' }, { transform: 'scale(1)' }], { duration: 350 });
}

function usepotion() {
  if (state.over || state.rolling || state.potions < 1 || state.hp >= state.maxhp) return;
  state.potions--;
  state.hp = Math.min(state.maxhp, state.hp + 3);
  render();
}

function usetent() {
  if (state.over || state.rolling || state.tents < 1) return;
  state.tents--;
  state.hp = Math.min(state.maxhp, state.hp + Math.ceil(state.maxhp / 2));
  state.turns += 5;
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
  el('str').textContent = state.str;
  el('dex').textContent = state.dex;
  el('int').textContent = state.int;
  [['potion', state.potions], ['tent', state.tents]].forEach(([id, count]) => {
    el(id).querySelector('small').textContent = count;
    el(id).disabled = count === 0;
  });
  el('endturn').hidden = state.moves > 0 || state.rolling || state.over;

  const map = el('map');
  const width = map.clientWidth;
  const height = map.clientHeight;
  const radius = Math.hypot(width, height) / 2;
  map.textContent = '';
  const svg = svgnode('svg', { viewBox: `${-width / 2} ${-height / 2} ${width} ${height}` }, map);

  // 월드 좌표 -> 화면 좌표 (기울기 + 화면 중앙 기준 볼록렌즈)
  const project = (x, y) => {
    const dx = x - state.camera.x;
    const dy = (y - state.camera.y) * tilt;
    const scale = 1 / Math.sqrt(1 + lens * ((dx * dx + dy * dy) / (radius * radius)));
    return { x: dx * scale, y: dy * scale, scale };
  };

  // 플레이어 타일을 마지막에 그려 테두리가 가려지지 않게 함
  const tiles = [...state.tiles.values()].sort((a, b) => (a === state.pos) - (b === state.pos));

  tiles.forEach((tile) => {
    const { x, y } = center(tile);
    const reachable = !tile.open && neighbors(tile).some((n) => n.open);
    let style = tile.open ? `open ${tile.type}` : 'hidden';
    if (reachable) style += ' reachable';
    if (tile === state.pos) style += ' player';

    const group = svgnode('g', { class: 'tile ' + style }, svg);
    const corners = [0, 1, 2, 3, 4, 5].map((i) => {
      const angle = (Math.PI / 180) * (60 * i - 30);
      const point = project(x + size * Math.cos(angle), y + size * Math.sin(angle));
      return `${point.x},${point.y}`;
    });
    svgnode('polygon', { points: corners.join(' ') }, group);
    const write = (content, dy) => {
      const point = project(x, y + dy);
      svgnode('text', { x: point.x, y: point.y, style: `font-size:${20 * point.scale}px` }, group).textContent = content;
    };

    if (!tile.open) {
      write('?', 0);
    } else if (tile.q !== 0 || tile.r !== 0) {
      // 아직 열리지 않은 인접 몬스터의 공격력 합
      const danger = neighbors(tile)
        .filter((n) => !n.open && n.type === 'monster')
        .reduce((sum, n) => sum + n.attack, 0);
      const icon = { monster: '💀', chest: '📦', spring: '⛲' }[tile.type];
      if (icon) write(icon, -10);
      write(danger, icon ? 13 : 0);
    }
    group.addEventListener('click', () => {
      if (!dragged) clicktile(tile);
    });
  });
}

// 마우스 드래그로 지도 이동
el('map').addEventListener('pointerdown', (event) => {
  drag = { x: event.clientX, y: event.clientY, camera: { ...state.camera } };
  dragged = false;
});
window.addEventListener('pointermove', (event) => {
  if (!drag) return;
  const dx = event.clientX - drag.x;
  const dy = event.clientY - drag.y;
  if (!dragged && Math.hypot(dx, dy) < 6) return;
  dragged = true;
  state.camera = { x: drag.camera.x - dx, y: drag.camera.y - dy / tilt };
  render();
});
window.addEventListener('pointerup', () => (drag = null));
window.addEventListener('pointercancel', () => (drag = null));
window.addEventListener('resize', render);

el('endturn').addEventListener('click', endturn);
el('potion').addEventListener('click', usepotion);
el('tent').addEventListener('click', usetent);
el('restart').addEventListener('click', startgame);
startgame();
