// 모든 그래픽은 assets/ 의 가로형 스프라이트 시트에서 불러옴 (프레임 표는 README.md)
const tilew = 64;
const tileh = 56;
const spritesize = 32;
const objectindex = { monster: 0, chest: 1, spring: 2, village: 3, city: 4, castle: 5, cave: 6 };
const placetypes = ['village', 'city', 'castle', 'cave'];
const overlayindex = { fog: 0, hover: 1, far: 2, defeated: 3, current: 4 };
const effectindex = { shadow: 0, slashfront: 1, slashback: 2 };

const sheets = {};
['tiles', 'overlays', 'objects', 'warrior', 'effects'].forEach((name) => {
  sheets[name] = new Image();
  sheets[name].src = `assets/${name}.png`;
});

// 시트의 index번 칸을 (x, y)에 w x h 크기로 그림
function drawframe(ctx, name, index, x, y, w = spritesize, h = spritesize) {
  const image = sheets[name];
  if (!image.naturalWidth) return;
  const framew = name === 'tiles' || name === 'overlays' ? tilew : spritesize;
  const frameh = framew === tilew ? tileh : spritesize;
  ctx.drawImage(image, index * framew, 0, framew, frameh, x, y, w, h);
}
