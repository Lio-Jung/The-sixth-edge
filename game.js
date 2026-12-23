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
const basezoom = 2;
const minzoom = 1;
const maxzoom = 4;
let zoom = basezoom;
let zoomtimer = null;
let returning = null; // 원래 화면으로 돌아가는 중
let pinch = null;
const pointers = new Map();

const rand = (min, max) => min + Math.floor(Math.random() * (max - min + 1));
const key = (q, r) => q + ',' + r;
const distanceof = (q, r) => (Math.abs(q) + Math.abs(r) + Math.abs(q + r)) / 2;
// 공통 판정 함수 (수치는 balance.js)
function getDiceConfig(table, statvalue) {
  const row = [...table].reverse().find((r) => statvalue >= r.min) || table[0];
  return { count: row.count, sides: row.sides };
}

function rollMultiDice(count, sides) {
  const rolls = Array.from({ length: count }, () => rand(1, sides));
  return { rolls, sides, total: rolls.reduce((sum, value) => sum + value, 0) };
}

function pickWeighted(items) {
  const list = items.filter((item) => item.weight > 0);
  let roll = Math.random() * list.reduce((sum, item) => sum + item.weight, 0);
  return list.find((item) => (roll -= item.weight) < 0) || list[list.length - 1] || null;
}

const neighbors = (tile) =>
  directions.map(([dq, dr]) => state.tiles.get(key(tile.q + dq, tile.r + dr))).filter(Boolean);

function monsterattack(q, r) {
  const distance = distanceof(q, r);
  const rule = BALANCE.monster;
  const base = rule.baseattack + Math.floor(Math.max(0, distance - rule.safedistance) / rule.distancestep);
  const { add } = pickWeighted(rule.variation);
  return Math.min(rule.maxattack, Math.max(rule.minattack, base + add));
}

// 바이옴: 0 초원, 1 물, 2 도시. 대부분 주변 타일을 따라가 덩어리를 이룸
function pickbiome(q, r) {
  const near = neighbors({ q, r });
  let biome;
  if (near.length && Math.random() < BALANCE.map.biomefollow) {
    biome = near[rand(0, near.length - 1)].biome;
  } else {
    biome = pickWeighted(BALANCE.map.biomes).index;
  }
  return biome === 1 && distanceof(q, r) <= BALANCE.map.saferadius ? 0 : biome;
}

function addtile(q, r, type) {
  if (state.tiles.has(key(q, r))) return;
  const tile = { q, r, type, open: false, attack: 0, alive: false };
  tile.biome = pickbiome(q, r);
  tile.sprite = tile.biome * 3 + rand(0, 2);
  if (!type) tile.type = pickWeighted(BALANCE.tiles).id;
  if (tile.type === 'monster') tile.attack = monsterattack(q, r);
  state.tiles.set(key(q, r), tile);
}

// 아직 열지 않은 이웃 몬스터의 공격력 합
const dangerof = (tile) =>
  neighbors(tile)
    .filter((n) => (!n.open || n.alive) && n.type === 'monster')
    .reduce((sum, n) => sum + n.attack, 0);

function opentile(tile) {
  tile.open = true;
  directions.forEach(([dq, dr]) => addtile(tile.q + dq, tile.r + dr));
}

function reward(tile) {
  if (tile.type === 'chest') {
    gainexp(rand(BALANCE.chest.expmin, BALANCE.chest.expmax));
  } else if (tile.type === 'spring') {
    state.hp = Math.min(state.maxhp, state.hp + BALANCE.spring.heal);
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
  const { hp, maxenergy, str, dex, int, gold, potions, tents } = BALANCE.start;
  state = { hp, maxhp: hp, level: 1, exp: 0, energy: 0, maxenergy, unrolled: true, gold, str, dex, int, potions, tents, rolling: false, over: false, tiles: new Map() };
  // 중앙 마을과 주변 두 겹은 비어 있고 열린 상태로 시작
  const safe = [];
  const radius = BALANCE.map.saferadius;
  for (let q = -radius; q <= radius; q++) {
    for (let r = -radius; r <= radius; r++) {
      if (distanceof(q, r) > radius) continue;
      addtile(q, r, q || r ? 'empty' : 'village');
      safe.push(state.tiles.get(key(q, r)));
    }
  }
  safe.forEach(opentile);
  state.pos = state.tiles.get(key(0, 0));
  state.lastvillage = state.pos;
  hover = null;
  state.camera = center(state.pos);
  [...state.tiles.values()].filter((t) => t.open).forEach(spread);
  resethero(state.camera.x, state.camera.y);
  el('overlay').hidden = true;
  closetown();
  clearTimeout(zoomtimer);
  zoom = basezoom;
  returning = null;
  render();
  rollstart();
}

async function rollstart() {
  await rollenergy(BALANCE.dice.startenergy);
  state.unrolled = false;
  render();
}

const needexp = () => BALANCE.levelup.expbase + state.level * BALANCE.levelup.expperlevel;

function gainexp(amount) {
  state.exp += amount;
  while (state.exp >= needexp()) {
    state.exp -= needexp();
    state.level++;
    state.maxhp += BALANCE.levelup.maxhp;
    state.maxenergy += BALANCE.levelup.maxenergy;
    ['str', 'dex', 'int'].forEach((stat) => (state[stat] += BALANCE.levelup[stat]));
    state.hp = state.maxhp;
  }
}

const exhausted = () => state.energy === 0 && !state.unrolled;
// 탈진 중에는 힘/민첩/지능 감소
const statof = (name) => (exhausted() ? Math.floor(state[name] * BALANCE.exhaustion.statratio) : state[name]);

// 에너지를 먼저 깎고 넘치는 피해는 체력에서 깎음
function damage(amount) {
  const spent = Math.min(state.energy, amount);
  state.energy -= spent;
  state.hp -= amount - spent;
}

const passable = (tile) => !BALANCE.map.blockedtypes.includes(tile.type);

// BFS 최단 경로 (출발 타일 제외). 열린 타일만 거치며 미처치 몬스터는 우회, 닫힌 타일은 목적지만 가능
function findpath(goal) {
  if (!goal || goal === state.pos || !passable(goal)) return null;
  const from = new Map([[state.pos, null]]);
  const queue = [state.pos];
  while (queue.length) {
    const tile = queue.shift();
    for (const next of neighbors(tile)) {
      if (from.has(next) || !passable(next)) continue;
      from.set(next, tile);
      if (next === goal) {
        const path = [];
        for (let t = goal; t !== state.pos; t = from.get(t)) path.unshift(t);
        return path;
      }
      if (next.open && !next.alive) queue.push(next);
    }
  }
  return null;
}

// 처치한 몬스터(노란 타일)를 다시 누르면 경험치를 얻고 빈 타일이 됨
function loot(tile) {
  gainexp(tile.attack);
  tile.type = 'empty';
  tile.attack = 0;
  spread(tile);
}

async function clicktile(tile) {
  if (state.over || state.rolling || state.busy) return;
  hover = null;
  const lootable = tile.open && tile.type === 'monster' && !tile.alive;
  const here = tile === state.pos;
  const path = here ? [] : findpath(tile);
  if (!path) return;
  if (here && !lootable) {
    if (tile.type === 'village') opentown();
    return;
  }

  state.busy = true;
  const level = state.level;
  for (const next of path) {
    if (state.energy > 0) state.energy = Math.max(0, state.energy - BALANCE.move.energycost);
    const closed = !next.open;
    const fight = next.type === 'monster' && (closed || next.alive);
    if (closed) opentile(next); // 사망하더라도 타일은 먼저 공개
    if (fight) {
      damage(next.attack);
      next.alive = state.hp < 0;
      if (!next.alive) state.gold += BALANCE.monster.goldreward;
    } else if (closed) {
      reward(next);
      spread(next);
    }
    state.pos = next;
    render();
    await wait(closed ? 120 : 30);
    const { x, y } = center(next);
    await jumphero(x, y, closed || fight);

    if (state.hp < 0) {
      await die();
      state.busy = false;
      return;
    }
    if (next.type === 'village') {
      state.lastvillage = next;
      hero.mode = 'idle';
      await rest();
    }
  }

  if (lootable) loot(tile);
  render();
  if (state.level > level) {
    await playhero('levelup', 800);
    hero.back = false;
    hero.flip = false;
  }
  hero.mode = 'idle';
  if (tile.type === 'village') opentown();
  state.busy = false;
}

// 사망 연출 뒤 최근 마을에서 부활
async function die() {
  state.over = true;
  await playhero('death', 1100);
  const lost = Math.floor(state.gold * BALANCE.death.goldlossratio);
  state.gold -= lost;
  state.hp = Math.floor(state.maxhp * BALANCE.death.revivehpratio);
  state.pos = state.lastvillage;
  state.camera = center(state.pos);
  clearTimeout(zoomtimer);
  zoom = basezoom;
  returning = null;
  resethero(state.camera.x, state.camera.y);
  el('result').textContent = `최근 마을에서 부활했습니다. 체력 ${state.hp} / ${state.maxhp}, 잃은 골드 ${lost}`;
  el('overlay').hidden = false;
  render();
}

async function revive() {
  el('overlay').hidden = true;
  await rollenergy(BALANCE.dice.innenergy);
  state.over = false;
  render();
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// assets/dice.png: 0~3 눈 1~4, 4~7 빛나는 눈 1~4
function showface(die, value, glow = false) {
  die.style.backgroundPosition = `${((value - 1 + (glow ? 4 : 0)) * 100) / 7}% 0`;
}

// 주사위를 개수만큼 굴리고, 게이지로 날려 보낸 뒤 합계를 돌려줌
async function rolldice(table, statvalue = 0) {
  const { count, sides } = getDiceConfig(table, statvalue);
  const { rolls, total } = rollMultiDice(count, sides);
  const dice = el('dice');
  const faces = rolls.map(() => document.createElement('i'));
  dice.replaceChildren(...faces);
  dice.hidden = false;
  faces.forEach((die) => die.animate(
    [{ transform: 'rotate(0deg) scale(.7)' }, { transform: 'rotate(720deg) scale(1)' }],
    { duration: 900, easing: 'ease-out' }
  ));
  for (let i = 0; i < 10; i++) {
    faces.forEach((die) => showface(die, rand(1, sides)));
    await wait(90);
  }
  faces.forEach((die, i) => showface(die, rolls[i], true));
  await wait(600);

  const from = dice.getBoundingClientRect();
  const to = el('gauge').getBoundingClientRect();
  const dx = (to.left + to.width / 2 - (from.left + from.width / 2)) / scale;
  const dy = (to.top + to.height / 2 - (from.top + from.height / 2)) / scale;
  const fly = dice.animate(
    [{ transform: 'none', opacity: 1 }, { transform: `translate(${dx}px, ${dy}px) scale(.15)`, opacity: 0.8 }],
    { duration: 600, easing: 'ease-in', fill: 'forwards' }
  );
  await fly.finished;
  dice.hidden = true;
  fly.cancel();
  return total;
}

// 에너지를 주사위 결과로 새로 채움
async function rollenergy(table) {
  state.rolling = true;
  render();
  state.energy = Math.min(state.maxenergy, await rolldice(table));
  state.rolling = false;
  render();
}

// 여관/마을 휴식
async function rest() {
  state.hp = state.maxhp;
  await rollenergy(BALANCE.dice.innenergy);
}

function usepotion() {
  if (state.over || state.rolling || state.busy || state.potions < 1 || state.hp >= state.maxhp) return;
  state.potions--;
  state.hp = Math.min(state.maxhp, state.hp + BALANCE.potion.heal);
  render();
}

async function usetent() {
  if (state.over || state.rolling || state.busy || state.tents < 1) return;
  state.tents--;
  state.rolling = true;
  const str = statof('str');
  const weight = BALANCE.scores.tentenergy;
  const score = str * weight.str + statof('dex') * weight.dex;
  render();
  state.hp = Math.min(state.maxhp, state.hp + (await rolldice(BALANCE.dice.tenthp, str)));
  render();
  state.energy = Math.min(state.maxenergy, state.energy + (await rolldice(BALANCE.dice.tentenergy, score)));
  state.rolling = false;
  render();
}

// 가로 64px, 세로 33px 간격
const center = (tile) => ({
  x: tilew * (tile.q + tile.r / 2),
  y: 33 * tile.r,
});

function render() {
  // 하트 뒤에 번개, 5칸마다 간격
  const icons = [...Array(Math.max(0, state.hp)).fill(0), ...Array(state.energy).fill(1)];
  el('gauge').innerHTML = icons.map((icon, i) => `<i class="icon${i && i % 5 === 0 ? ' gap' : ''}" style="--i:${icon}"></i>`).join('');
  el('gauge').setAttribute('aria-label', `체력 ${state.hp}, 에너지 ${state.energy}`);
  el('vignette').hidden = !exhausted();
  el('level').textContent = state.level;
  el('exp').textContent = `${state.exp} / ${needexp()}`;
  el('gold').textContent = state.gold;
  ['str', 'dex', 'int'].forEach((name) => (el(name).textContent = statof(name)));
  [['potion', state.potions], ['tent', state.tents]].forEach(([id, count]) => {
    el(id).querySelector('small').textContent = count;
    el(id).disabled = count === 0;
  });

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
  ctx.save();
  ctx.translate(screenwidth / 2, screenheight / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-screenwidth / 2, -screenheight / 2);
  let currentlabel = null;

  const offsetx = Math.round(screenwidth / 2 - state.camera.x);
  const offsety = Math.round(screenheight / 2 - state.camera.y);

  // 위쪽 줄부터 아래쪽 줄 순서로 그림
  const tiles = [...state.tiles.values()].sort((a, b) => a.r - b.r || a.q - b.q);
  tiles.forEach((tile) => {
    const x = center(tile).x + offsetx;
    const y = center(tile).y + offsety;
    if (Math.abs(x - screenwidth / 2) > screenwidth / 2 / zoom + tilew || Math.abs(y - screenheight / 2) > screenheight / 2 / zoom + tileh) return;

    drawframe(ctx, 'tiles', tile.sprite, x - 32, y - 22, tilew, tileh);
    const overlay = (name) => drawframe(ctx, 'overlays', overlayindex[name], x - 32, y - 22, tilew, tileh);

    if (!tile.open) {
      const reachable = passable(tile) && neighbors(tile).some((n) => n.open && !n.alive);
      overlay(!reachable ? 'far' : tile === hover ? 'hover' : 'fog');
    } else if (tile.type === 'monster' && !tile.alive) {
      overlay('defeated');
    }
    if (placetypes.includes(tile.type)) drawframe(ctx, 'objects', objectindex[tile.type], x - 16, y - 21);
    if (tile === state.pos) overlay('current');

    const label = () => {
      const danger = dangerof(tile);
      const icon = ['monster', 'chest', 'spring'].includes(tile.type) ? objectindex[tile.type] : null;
      ctx.font = '700 19px system-ui, sans-serif';
      ctx.strokeStyle = '#111820';
      ctx.fillStyle = '#fff';
      ctx.lineWidth = 4;
      if (tile === state.pos) {
        if (icon !== null) drawframe(ctx, 'objects', icon, x - 34, y - 8, 24, 24);
        if (danger) write(ctx, danger, x, y + 15);
        return;
      }
      if (icon !== null) drawframe(ctx, 'objects', icon, x - 16, danger ? y - 23 : y - 16);
      if (danger) write(ctx, danger, x, icon !== null ? y + 13 : y);
    };
    if (tile === state.pos) currentlabel = label;
    else if (tile.open) label();
    hits.push({ tile, points: corners.map(([cx, cy]) => ({ x: x + cx, y: y + cy })) });
  });

  drawhero(ctx, offsetx, offsety);
  if (currentlabel) currentlabel();
  // 이동 경로의 누적 에너지 소모 미리보기
  const path = !state.busy && !state.rolling && !state.over && findpath(hover);
  if (path) {
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.strokeStyle = '#111820';
    ctx.fillStyle = '#ffe27a';
    ctx.lineWidth = 4;
    path.forEach((tile, i) => {
      const cost = Math.min((i + 1) * BALANCE.move.energycost, state.energy) + (tile.alive ? tile.attack : 0);
      write(ctx, cost, center(tile).x + offsetx + 18, center(tile).y + offsety - 9);
    });
  }
  ctx.restore();
}

// 화면 좌표에 있는 타일 찾기
function tileat(event) {
  const rect = el('map').getBoundingClientRect();
  const x = ((event.clientX - rect.left) / scale - screenwidth / 2) / zoom + screenwidth / 2;
  const y = ((event.clientY - rect.top) / scale - screenheight / 2) / zoom + screenheight / 2;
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

// 줌: 마지막 조작 5초 뒤 내 캐릭터와 기본 배율로 복귀
function setzoom(value) {
  zoom = Math.min(maxzoom, Math.max(minzoom, value));
  returning = null;
  clearTimeout(zoomtimer);
  zoomtimer = setTimeout(returnview, 5000);
  drawmap();
}

function returnview() {
  if (pointers.size) {
    zoomtimer = setTimeout(returnview, 500);
    return;
  }
  returning = { start: performance.now(), zoom, camera: { ...state.camera } };
}

function stepview() {
  if (!returning) return;
  const t = Math.min(1, (performance.now() - returning.start) / 600);
  const ease = t * t * (3 - 2 * t);
  const goal = center(state.pos);
  zoom = returning.zoom + (basezoom - returning.zoom) * ease;
  state.camera = {
    x: returning.camera.x + (goal.x - returning.camera.x) * ease,
    y: returning.camera.y + (goal.y - returning.camera.y) * ease,
  };
  if (t === 1) returning = null;
}

const spreadof = () => {
  const [a, b] = [...pointers.values()];
  return Math.hypot(a.x - b.x, a.y - b.y) || 1;
};

// 마우스/터치: 드래그는 시점 이동, 두 손가락/휠은 줌, 짧게 누르면 타일 선택
const canvas = el('map');
let presstimer = null;
let longpressed = false;
canvas.addEventListener('contextmenu', (event) => event.preventDefault());
canvas.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return;
  if (event.isPrimary) {
    pointers.clear();
    pinch = null;
  }
  canvas.setPointerCapture(event.pointerId);
  pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  returning = null;
  clearTimeout(presstimer);
  longpressed = false;
  if (event.pointerType !== 'mouse') {
    hover = null;
    const pressed = pointers.size === 1 && tileat(event);
    if (pressed) presstimer = setTimeout(() => { longpressed = true; hover = pressed; }, 450);
  }
  if (pointers.size === 1) {
    drag = { x: event.clientX, y: event.clientY, camera: { ...state.camera } };
    dragged = false;
  } else if (pointers.size === 2) {
    drag = null;
    pinch = { distance: spreadof(), zoom };
  }
});
canvas.addEventListener('pointermove', (event) => {
  if (pointers.has(event.pointerId)) pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  if (pinch) {
    if (pointers.size >= 2) setzoom((pinch.zoom * spreadof()) / pinch.distance);
    return;
  }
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
  clearTimeout(presstimer);
  hover = null;
  state.camera = { x: drag.camera.x - dx / scale / zoom, y: drag.camera.y - dy / scale / zoom };
  drawmap();
});
canvas.addEventListener('pointerup', (event) => {
  clearTimeout(presstimer);
  pointers.delete(event.pointerId);
  if (pinch) {
    if (!pointers.size) pinch = null;
    return;
  }
  if (!drag) return;
  drag = null;
  const tile = tileat(event);
  if (!dragged && !longpressed && tile) clicktile(tile);
});
canvas.addEventListener('pointercancel', (event) => {
  clearTimeout(presstimer);
  pointers.delete(event.pointerId);
  drag = null;
  if (!pointers.size) pinch = null;
});
canvas.addEventListener('wheel', (event) => {
  event.preventDefault();
  setzoom(zoom * Math.exp(-event.deltaY * 0.0015));
}, { passive: false });

// 마을 팝업
function opentown() {
  el('town').hidden = false;
  el('townlist').hidden = false;
  el('innask').hidden = true;
  el('townmsg').textContent = '';
}

function closetown() {
  el('town').hidden = true;
  el('tip').hidden = true;
}

function askinn() {
  el('townlist').hidden = true;
  el('innask').hidden = false;
  el('townmsg').textContent = state.gold < BALANCE.inn.cost ? `골드가 부족합니다. (보유 ${state.gold})` : '';
  el('innyes').disabled = state.gold < BALANCE.inn.cost;
}

async function useinn() {
  if (state.rolling || state.busy || state.gold < BALANCE.inn.cost) return;
  state.gold -= BALANCE.inn.cost;
  state.busy = true;
  closetown();
  await rest();
  state.busy = false;
  opentown();
  el('townmsg').textContent = `체력이 가득 차고 에너지 ${state.energy}을 얻었습니다.`;
}

// 설명: 마우스를 올리거나 꾹 누르면 표시 (꾹 누른 뒤에는 실행하지 않음)
function addtip(button, action) {
  let timer = null;
  let held = false;
  const show = () => {
    el('tip').textContent = button.dataset.tip;
    el('tip').hidden = false;
  };
  const hide = () => {
    clearTimeout(timer);
    el('tip').hidden = true;
  };
  button.addEventListener('pointerenter', (event) => event.pointerType === 'mouse' && show());
  button.addEventListener('pointerdown', (event) => {
    held = false;
    if (event.pointerType !== 'mouse') timer = setTimeout(() => { held = true; show(); }, 450);
  });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((name) => button.addEventListener(name, hide));
  button.addEventListener('contextmenu', (event) => event.preventDefault());
  button.addEventListener('click', () => {
    if (!held) action();
    held = false;
  });
}

addtip(el('shop'), () => (el('townmsg').textContent = '상점은 준비 중입니다.'));
addtip(el('quest'), () => (el('townmsg').textContent = '퀘스트는 준비 중입니다.'));
addtip(el('inn'), askinn);
el('townclose').addEventListener('click', closetown);
el('innyes').addEventListener('click', useinn);
el('innno').addEventListener('click', opentown);

window.addEventListener('resize', fit);
Object.values(sheets).forEach((image) => image.addEventListener('load', drawmap));

el('potion').title = `포션: 체력 ${BALANCE.potion.heal} 회복`;
el('tent').title = '텐트: 주사위를 굴려 체력과 에너지 회복';
el('inncost').textContent = BALANCE.inn.cost;
el('potion').addEventListener('click', usepotion);
el('tent').addEventListener('click', usetent);
el('restart').addEventListener('click', revive);
startgame();
fit();

// 캐릭터 애니메이션
(function animate() {
  stepview();
  drawmap();
  requestAnimationFrame(animate);
})();
