// 캐릭터: assets/warrior.png (32x32 x 13칸, 우하단 기준, 왼쪽은 좌우 반전)
const jumptime = 450;
const slashtime = 150;
const hero = { x: 0, y: 0, fromx: 0, fromy: 0, mode: 'idle', start: 0, back: false, flip: false, slash: true };

function resethero(x, y) {
  Object.assign(hero, { x, y, fromx: x, fromy: y, mode: 'idle', back: false, flip: false });
}

function playhero(mode, ms) {
  hero.mode = mode;
  hero.start = performance.now();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// 목표 지점을 향해 방향을 정하고 점프
function jumphero(x, y, slash = true) {
  hero.slash = slash;
  const dx = x - hero.x;
  const dy = y - hero.y;
  if (dx || dy) {
    hero.back = dy < 0;
    hero.flip = dx < 0;
  }
  Object.assign(hero, { fromx: hero.x, fromy: hero.y, x, y });
  return playhero('action', jumptime + slashtime);
}

function drawhero(ctx, offsetx, offsety) {
  const time = performance.now() - hero.start;
  const beat = (ms) => Math.floor(performance.now() / ms) % 2;
  let { x, y } = hero;
  let lift = 0;
  let slash = false;
  let flip = hero.flip;
  let frame = (hero.back ? 2 : 0) + beat(500);

  if (hero.mode === 'action') {
    const t = Math.min(1, time / jumptime);
    x = hero.fromx + (hero.x - hero.fromx) * t;
    y = hero.fromy + (hero.y - hero.fromy) * t;
    lift = 4 * 34 * t * (1 - t);
    slash = hero.slash && t > 0.6;
    frame = (hero.back ? 6 : 4) + (slash ? 1 : 0);
  } else if (hero.mode === 'levelup') {
    frame = 8 + (time < 400 ? 0 : 1);
    flip = false;
  } else if (hero.mode === 'death') {
    frame = 10 + Math.min(2, Math.floor(time / 250));
    flip = false;
  }

  const beside = hero.mode !== 'action' && placetypes.includes(state.pos.type);
  const sx = Math.round(x + offsetx) + (beside ? 18 : 0);
  const sy = Math.round(y + offsety) + (beside ? 9 : 5); // 발 위치
  const shadow = 1 - lift / 100;
  drawframe(ctx, 'effects', effectindex.shadow, sx - 16 * shadow, sy - 16 * shadow, 32 * shadow, 32 * shadow);

  ctx.save();
  ctx.translate(sx, sy - Math.round(lift));
  if (flip) ctx.scale(-1, 1);
  drawframe(ctx, 'warrior', frame, -16, -29);
  if (slash) drawframe(ctx, 'effects', hero.back ? effectindex.slashback : effectindex.slashfront, 0, -30);
  ctx.restore();
}
