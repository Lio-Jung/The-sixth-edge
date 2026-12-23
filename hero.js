// 캐릭터 시트: 32x32 × 13프레임 = 416x32 (우하단 기준, 왼쪽 방향은 좌우 반전)
// 0~1 대기 앞, 2~3 대기 뒤, 4~5 액션 앞, 6~7 액션 뒤, 8~9 레벨업, 10~12 사망
const herosize = 32;
const herocount = 13;

function makeherosheet() {
  const sheet = document.createElement('canvas');
  sheet.width = herosize * herocount;
  sheet.height = herosize;
  const ctx = sheet.getContext('2d');
  const ink = '#1b1a26';
  const skin = '#f4c49a';
  const hair = '#8a4b2a';
  const tunic = '#3f6fd1';
  const cape = '#c8434b';
  const boot = '#5a3a28';
  const steel = '#e8eef5';
  const gold = '#f2c14e';
  let left = 0;
  const dot = (x, y, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(left + x, y, w, h);
  };
  // 외곽선이 있는 사각형
  const box = (x, y, w, h, color) => {
    dot(x - 1, y, w + 2, h, ink);
    dot(x, y - 1, w, h + 2, ink);
    dot(x, y, w, h, color);
  };

  // bob: 상체 높이, pose: stand | windup | slash | cheer
  const body = (back, bob, pose) => {
    const stride = pose === 'slash' ? 2 : 0;
    box(11 - stride, 25, 3, 4, boot);
    box(18 + stride, 25, 3, 4, boot);
    box(11, 17 + bob, 10, 8 - bob, tunic);
    dot(11, 22, 10, 1, gold);
    box(10, 6 + bob, 12, 9, back ? hair : skin);
    dot(10, 6 + bob, 12, 3, hair);
    if (!back) {
      dot(10, 9 + bob, 2, 4, hair);
      dot(15, 11 + bob, 2, 2, ink);
      dot(19, 11 + bob, 2, 2, ink);
    } else {
      box(11, 17 + bob, 10, 7 - bob, cape);
    }
    if (pose === 'cheer') {
      box(7, 11 + bob, 2, 7, skin);
      box(24, 11 + bob, 2, 6, skin);
      box(24, 2 + bob, 2, 8, steel);
      dot(22, 10 + bob, 6, 1, gold);
    } else if (pose === 'windup') {
      box(8, 18, 2, 4, skin);
      box(23, 15, 2, 3, skin);
      box(25, 4, 2, 10, steel);
      dot(23, 14, 6, 1, gold);
    } else if (pose === 'slash') {
      box(8, 18, 2, 4, skin);
      box(22, 20, 3, 2, skin);
      box(26, 20, 5, 2, steel);
      dot(25, 18, 1, 6, gold);
    } else {
      box(8, 18 + bob, 2, 4, skin);
      box(23, 18 + bob, 2, 4, skin);
      box(25, 9 + bob, 2, 9, steel);
      dot(23, 18 + bob, 6, 1, gold);
    }
  };

  const frames = [
    () => body(false, 0, 'stand'),
    () => body(false, 1, 'stand'),
    () => body(true, 0, 'stand'),
    () => body(true, 1, 'stand'),
    () => body(false, 0, 'windup'),
    () => body(false, 1, 'slash'),
    () => body(true, 0, 'windup'),
    () => body(true, 1, 'slash'),
    () => body(false, 1, 'cheer'),
    () => {
      body(false, 0, 'cheer');
      [[4, 5], [28, 16], [5, 22]].forEach(([x, y]) => {
        dot(x, y - 2, 1, 5, gold);
        dot(x - 2, y, 5, 1, gold);
      });
    },
    // 사망: 휘청임 → 쓰러지는 중 → 누움
    () => {
      box(11, 26, 10, 3, boot);
      box(11, 21, 10, 5, tunic);
      box(10, 11, 12, 9, skin);
      dot(10, 11, 12, 3, hair);
      dot(14, 16, 3, 1, ink);
      dot(19, 16, 2, 1, ink);
    },
    () => {
      box(22, 25, 6, 3, boot);
      box(14, 21, 9, 6, tunic);
      box(5, 16, 9, 9, skin);
      dot(5, 16, 9, 3, hair);
      dot(8, 21, 3, 1, ink);
    },
    () => {
      box(23, 25, 6, 3, boot);
      box(13, 23, 10, 5, tunic);
      box(4, 21, 8, 8, skin);
      dot(4, 21, 3, 8, hair);
      dot(8, 23, 2, 1, ink);
      dot(8, 26, 2, 1, ink);
      box(15, 30, 10, 1, steel);
    },
  ];
  frames.forEach((draw, i) => {
    left = i * herosize;
    draw();
  });
  return sheet;
}

const herosheet = makeherosheet();
// warrior.png(416x32)에 그림을 그리면 그것을 사용
const heroimage = new Image();
let heroready = false;
heroimage.onload = () => {
  // 왼쪽 위에 분홍 안내선이 남아 있으면 아직 빈 칸 템플릿
  const test = document.createElement('canvas');
  const ctx = test.getContext('2d');
  ctx.drawImage(heroimage, 0, 0);
  try {
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    heroready = !(r === 255 && g === 0 && b === 255 && a === 255);
  } catch {
    heroready = true; // 파일로 직접 열면 픽셀을 읽을 수 없음
  }
};
heroimage.src = 'warrior.png';

const jumptime = 450;
const slashtime = 150;
const hero = { x: 0, y: 0, fromx: 0, fromy: 0, mode: 'idle', start: 0, back: false, flip: false };

function resethero(x, y) {
  Object.assign(hero, { x, y, fromx: x, fromy: y, mode: 'idle', back: false, flip: false });
}

function playhero(mode, ms) {
  hero.mode = mode;
  hero.start = performance.now();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// 목표 지점을 향해 방향을 정하고 점프
function jumphero(x, y) {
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
    slash = t > 0.6;
    frame = (hero.back ? 6 : 4) + (slash ? 1 : 0);
  } else if (hero.mode === 'levelup') {
    frame = 8 + (time < 400 ? 0 : 1);
    flip = false;
  } else if (hero.mode === 'death') {
    frame = 10 + Math.min(2, Math.floor(time / 250));
    flip = false;
  }

  const beside = hero.mode !== 'action' && state.pos.type in placeindex;
  const sx = Math.round(x + offsetx) + (beside ? 18 : 0);
  const sy = Math.round(y + offsety) + (beside ? 9 : 5); // 발 위치
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(sx, sy, 13 - lift / 8, 5 - lift / 16, 0, 0, Math.PI * 2);
  ctx.fill();

  const sheet = heroready ? heroimage : herosheet;
  ctx.save();
  ctx.translate(sx, sy - Math.round(lift));
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(sheet, frame * herosize, 0, herosize, herosize, -16, -29, herosize, herosize);
  if (slash) {
    const up = hero.back ? -1 : 1;
    ctx.lineCap = 'round';
    [['#ffe27a', 6], ['#ffffff', 2]].forEach(([color, width]) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.arc(8, -12 + up * 2, 18, up * -0.9, up * 1.3, up < 0);
      ctx.stroke();
    });
  }
  ctx.restore();
}
