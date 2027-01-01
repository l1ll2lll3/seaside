// 준비해 둔 도구: 도화지(ctx), 도장(stamp), 누르기(onClick)
(function () {
  const W = 360, H = 240, SHARP = 2;      // 도화지는 360×240, 또렷하게 보이도록 두 배로 그려요
  const canvas = document.getElementById('c'), ctx = canvas.getContext('2d');
  canvas.width = W * SHARP;
  canvas.height = H * SHARP;
  ctx.scale(SHARP, SHARP);
  ctx.imageSmoothingEnabled = false;       // 도트 그림이 흐려지지 않게

  for (const k in ART) {
    ART[k].img = new Image();
    ART[k].img.src = 'data:image/png;base64,' + ART[k].src;
  }

  // 그림을 도장처럼 찍어요. x와 y는 발이 닿는 자리, frame은 몇 번째 그림, size는 크기
  function stamp(name, x, y, frame = 0, size = 1) {
    const a = ART[name];
    if (!a) throw new Error(`'${name}'이라는 그림은 없어요`);
    if (!a.img.complete) return;
    ctx.drawImage(a.img, frame * a.w, 0, a.w, a.h, Math.round(x) - a.ax * size, Math.round(y) - a.ay * size, a.w * size, a.h * size);
  }

  // 누르면 도화지 안의 자리를 알려 줘요
  function onClick(fn) {
    onClick.list.push(fn);
    canvas.addEventListener('pointerdown', e => {
      const box = canvas.getBoundingClientRect();
      fn((e.clientX - box.left) / box.width * W, (e.clientY - box.top) / box.height * H);
    });
  }
  onClick.list = [];

  Object.assign(window, { canvas, ctx, stamp, onClick });
})();
