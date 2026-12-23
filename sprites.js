// 타일 스프라이트 시트 (tiles.png): 64x56 × 9칸 = 576x56
// 0~2 초원, 3~5 물, 6~8 도시. 같은 규격의 이미지로 덮어쓰면 바로 적용됨
const tilew = 64;
const tileh = 56;
const tilesheet = new Image();
tilesheet.src = 'tiles.png';

// 장소 시트 (places.png): 32x32 × 4칸 = 128x32
// 0 마을, 1 도시, 2 성, 3 동굴
const placesize = 32;
const placeindex = { village: 0, city: 1, castle: 2, cave: 3 };
const placesheet = new Image();
placesheet.src = 'places.png';
