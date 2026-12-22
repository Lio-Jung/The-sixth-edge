const screenwidth = 1280;
const screenheight = 720;
const directions = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
const el = (id) => document.getElementById(id);
let state;
let drag = null;
let dragged = false;
let hits = []; // 클릭 판정용 화면상 타일 모양
let hover = null;
let scale = 1;

const rand = (min, max) => min + Math.floor(Math.random() * (max - min + 1));
const key = (q, r) => q + ',' + r;
const distanceof = (q, r) => (Math.abs(q) + Math.abs(r) + Math.abs(q + r)) / 2;
const neighbors = (tile) =>
  directions.map(([dq, dr]) => state.tiles.get(key(tile.q + dq, tile.r + dr))).filter(Boolean);

function monsterattack(q, r) {
  const distance = distanceof(q, r);
  const base = 1 + Math.floor(Math.max(0, distance - 2) / 2.5);
  const roll = Math.random();
  const spread = roll < 0.65 ? 0 : roll < 0.9 ? 1 : -1;
  return Math.min(5, Math.max(1, base + spread));
}

// 바이옴: 0 초원, 1 물, 2 도시. 대부분 주변 타일을 따라가 덩어리를 이룸
function pickbiome(q, r) {
  const near = neighbors({ q, r });
  let biome;
  if (near.length && Math.random() < 0.88) {
    biome = near[rand(0, near.length - 1)].biome;
  } else {
    const roll = Math.random();
    biome = roll < 0.45 ? 0 : roll < 0.75 ? 1 : 2;
  }
  return biome === 1 && distanceof(q, r) <= 2 ? 0 : biome;
}

function addtile(q, r, type) {
  if (state.tiles.has(key(q, r))) return;
  const tile = { q, r, type, open: false, attack: 0 };
  tile.biome = pickbiome(q, r);
  tile.sprite = tile.biome * 3 + rand(0, 2);
  if (!type) {
    const roll = Math.random();
    const monster = 2 / 7;
    tile.type = roll < monster ? 'monster' : roll < monster + 0.08 ? 'chest' : roll < monster + 0.15 ? 'spring' : 'empty';
  }
  if (tile.type === 'monster') tile.attack = monsterattack(q, r);
  state.tiles.set(key(q, r), tile);
}

// 아직 열지 않은 이웃 몬스터의 공격력 합
const dangerof = (tile) =>
  neighbors(tile)
    .filter((n) => !n.open && n.type === 'monster')
    .reduce((sum, n) => sum + n.attack, 0);

function opentile(tile) {
  tile.open = true;
  directions.forEach(([dq, dr]) => addtile(tile.q + dq, tile.r + dr));
}

function reward(tile) {
  if (tile.type === 'chest') {
    gainexp(rand(3, 6));
  } else if (tile.type === 'spring') {
    state.hp = Math.min(state.maxhp, state.hp + 5);
  }
}

// 지뢰찾기식 연쇄 열기: 주변에 몬스터가 없는 타일은 이웃까지 엶
function spread(start) {
  const queue = [start];
  while (queue.length) {
    const tile = queue.shift();
    if (tile.type === 'monster' || dangerof(tile) > 0) continue;
    neighbors(tile)
      .filter((n) => !n.open)
      .forEach((n) => {
        opentile(n);
        reward(n);
        queue.push(n);
      });
  }
}

function startgame() {
  state = { hp: 10, maxhp: 10, level: 1, exp: 0, turns: 10, moves: 0, str: 1, dex: 1, int: 1, potions: 1, tents: 1, rolling: false, over: false, tiles: new Map() };
  // 중앙과 주변 6칸은 적 없이 열린 상태로 시작
  addtile(0, 0, 'empty');
  directions.forEach(([q, r]) => addtile(q, r, 'empty'));
  directions.forEach(([q, r]) => opentile(state.tiles.get(key(q, r))));
  opentile(state.tiles.get(key(0, 0)));
  state.pos = state.tiles.get(key(0, 0));
  state.camera = center(state.pos);
  [...state.tiles.values()].filter((t) => t.open).forEach(spread);
  resethero(state.camera.x, state.camera.y);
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
}

async function clicktile(tile) {
  if (state.over || state.rolling || state.busy) return;
  const level = state.level;
  let reason = '';

  if (tile.open) {
    // 처치한 몬스터(노란 타일)를 다시 누르면 경험치를 얻고 빈 타일이 됨
    if (tile.type === 'monster') {
      gainexp(tile.attack);
      tile.type = 'empty';
      tile.attack = 0;
      spread(tile);
    } else if (tile === state.pos) {
      return;
    }
  } else {
    if (!neighbors(tile).some((n) => n.open) || state.moves < 1) return;
    state.moves--;
    opentile(tile);

    if (tile.type === 'monster') {
      if (state.hp <= tile.attack) reason = `공격력 ${tile.attack} 몬스터에게 쓰러졌습니다.`;
      else state.hp -= tile.attack;
    } else {
      reward(tile);
      spread(tile);
    }
    if (!reason && state.turns === 0) {
      state.hp--;
      if (state.hp <= 0) reason = '탈진해서 쓰러졌습니다.';
    }
  }

  // 타일을 먼저 보여준 뒤 점프 (화면은 움직이지 않음)
  state.busy = true;
  state.pos = tile;
  drawmap();
  await wait(120);
  const { x, y } = center(tile);
  await jumphero(x, y);

  if (reason) {
    die(reason);
    render();
    await playhero('death', 1100);
    el('overlay').hidden = false;
  } else {
    render();
    if (state.level > level) {
      await playhero('levelup', 800);
      hero.back = false;
      hero.flip = false;
    }
    hero.mode = 'idle';
  }
  state.busy = false;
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
  if (state.over || state.rolling || state.busy || state.moves > 0) return;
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
  const dx = (to.left + to.width / 2 - (from.left + from.width / 2)) / scale;
  const dy = (to.top + to.height / 2 - (from.top + from.height / 2)) / scale;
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
  if (state.over || state.rolling || state.busy || state.potions < 1 || state.hp >= state.maxhp) return;
  state.potions--;
  state.hp = Math.min(state.maxhp, state.hp + 3);
  render();
}

function usetent() {
  if (state.over || state.rolling || state.busy || state.tents < 1) return;
  state.tents--;
  state.hp = Math.min(state.maxhp, state.hp + Math.ceil(state.maxhp / 2));
  state.turns += 5;
  render();
}

// 가로 64px, 세로 33px 간격
const center = (tile) => ({
  x: tilew * (tile.q + tile.r / 2),
  y: 33 * tile.r,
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

  drawmap();
}

// 육각형 윗면 꼭짓점 (중심 기준)
const corners = [[0, -22], [32, -11], [32, 11], [0, 22], [-32, 11], [-32, -11]];

function hexpath(ctx, x, y, shrink) {
  ctx.beginPath();
  corners.forEach(([cx, cy]) => ctx.lineTo(x + cx * shrink, y + cy * shrink));
  ctx.closePath();
}

// 짙은 외곽선을 두른 글자
function write(ctx, content, x, y) {
  ctx.shadowColor = '#111820';
  ctx.shadowBlur = 4;
  ctx.strokeText(content, x, y);
  ctx.fillText(content, x, y);
  ctx.shadowBlur = 0;
}

function drawmap() {
  const ctx = el('map').getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, screenwidth, screenheight);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  hits = [];
  let currentlabel = null;

  const offsetx = Math.round(screenwidth / 2 - state.camera.x);
  const offsety = Math.round(screenheight / 2 - state.camera.y);

  // 위쪽 줄부터 아래쪽 줄 순서로 그림
  const tiles = [...state.tiles.values()].sort((a, b) => a.r - b.r || a.q - b.q);
  tiles.forEach((tile) => {
    const x = center(tile).x + offsetx;
    const y = center(tile).y + offsety;
    if (x < -tilew || x > screenwidth + tilew || y < -tileh || y > screenheight + tileh) return;

    if (tilesheet.naturalWidth) ctx.drawImage(tilesheet, tile.sprite * tilew, 0, tilew, tileh, x - 32, y - 22, tilew, tileh);

    if (!tile.open) {
      const reachable = neighbors(tile).some((n) => n.open);
      const alpha = !reachable ? 0.75 : tile === hover ? 0.25 : 0.55;
      hexpath(ctx, x, y, 0.92);
      ctx.fillStyle = `rgba(245, 248, 252, ${alpha})`;
      ctx.fill();
    } else if (tile.type === 'monster') {
      hexpath(ctx, x, y, 0.92);
      ctx.fillStyle = 'rgba(255, 210, 30, .88)';
      ctx.fill();
    }

    if (tile === state.pos) {
      hexpath(ctx, x, y, 0.88);
      ctx.strokeStyle = '#e8336d';
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    const label = () => {
      const danger = dangerof(tile);
      const icon = { monster: '💀', chest: '📦', spring: '⛲' }[tile.type];
      ctx.font = '700 19px system-ui, sans-serif';
      ctx.strokeStyle = '#111820';
      ctx.fillStyle = '#fff';
      ctx.lineWidth = 4;
      if (tile === state.pos) {
        const text = [icon, danger || ''].join(' ').trim();
        if (text) write(ctx, text, x, y + 15);
        return;
      }
      if (icon) write(ctx, icon, x, danger ? y - 8 : y);
      if (danger) write(ctx, danger, x, icon ? y + 11 : y);
    };
    if (tile === state.pos) currentlabel = label;
    else if (tile.open) label();
    hits.push({ tile, points: corners.map(([cx, cy]) => ({ x: x + cx, y: y + cy })) });
  });

  drawhero(ctx, offsetx, offsety);
  if (currentlabel) currentlabel();
}

// 화면 좌표에 있는 타일 찾기
function tileat(event) {
  const rect = el('map').getBoundingClientRect();
  const x = (event.clientX - rect.left) / scale;
  const y = (event.clientY - rect.top) / scale;
  const hit = hits.find(({ points }) =>
    points.reduce((inside, a, i) => {
      const b = points[(i + 5) % 6];
      const crosses = a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x;
      return crosses ? !inside : inside;
    }, false)
  );
  return hit ? hit.tile : null;
}

// 16:9 비율을 유지하며 브라우저 화면에 맞춤
function fit() {
  const width = document.documentElement.clientWidth;
  const height = document.documentElement.clientHeight;
  scale = Math.min(width / screenwidth, height / screenheight);
  el('game').style.transform = `translate(-50%, -50%) scale(${scale})`;
  const canvas = el('map');
  const ratio = scale * window.devicePixelRatio;
  canvas.width = Math.round(screenwidth * ratio);
  canvas.height = Math.round(screenheight * ratio);
  canvas.getContext('2d').setTransform(ratio, 0, 0, ratio, 0, 0);
  render();
}

// 마우스/터치: 드래그는 시점 이동, 짧게 누르면 타일 선택
const canvas = el('map');
canvas.addEventListener('pointerdown', (event) => {
  if (!event.isPrimary || event.button !== 0) return;
  canvas.setPointerCapture(event.pointerId);
  drag = { x: event.clientX, y: event.clientY, camera: { ...state.camera } };
  dragged = false;
});
canvas.addEventListener('pointermove', (event) => {
  if (!event.isPrimary) return;
  if (!drag) {
    const tile = tileat(event);
    if (tile !== hover) {
      hover = tile;
      drawmap();
    }
    return;
  }
  const dx = event.clientX - drag.x;
  const dy = event.clientY - drag.y;
  if (!dragged && Math.hypot(dx, dy) < 10) return;
  dragged = true;
  state.camera = { x: drag.camera.x - dx / scale, y: drag.camera.y - dy / scale };
  drawmap();
});
canvas.addEventListener('pointerup', (event) => {
  if (!event.isPrimary || !drag) return;
  drag = null;
  const tile = tileat(event);
  if (!dragged && tile) clicktile(tile);
});
canvas.addEventListener('pointercancel', () => (drag = null));
window.addEventListener('resize', fit);
tilesheet.addEventListener('load', drawmap);

el('endturn').addEventListener('click', endturn);
el('potion').addEventListener('click', usepotion);
el('tent').addEventListener('click', usetent);
el('restart').addEventListener('click', startgame);
startgame();
fit();

// 캐릭터 애니메이션
(function animate() {
  drawmap();
  requestAnimationFrame(animate);
})();
