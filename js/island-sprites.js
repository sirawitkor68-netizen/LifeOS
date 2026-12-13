/* LifeOS island-sprites.js: island pixel art (16x16 tiles) and drawing the island on a canvas.
   Letters: g G h greens, t T e E browns, s S sand, w cream, k K grey, b B blue, n orange,
   R roof red, r red, c = flower petal colour (changes per flower), . = empty. */
window.IslandArt = (() => {
  'use strict';

  const T = 16;       // tile size
  const M = 4;        // water margin around the island
  const COLS = 6;
  const WATER = '#3FA9F5', WAVE = '#8AD0FF', SAND = '#F2D98A';
  const GRASS = '#5CCB6E', GRASS_D = '#46B35B', GRASS_L = '#86E394';
  const PAL = {
    o: '#2A1B3D', g: '#4BD27A', G: '#2A9D58', h: '#B6F5CC',
    t: '#A8703F', T: '#6B4423', e: '#D9A066', E: '#8F5E3A',
    s: '#F2D98A', S: '#D4B462', w: '#FFF4E6', k: '#B9B2C9', K: '#6E6785',
    b: '#5BB8FF', B: '#2F82C9', n: '#FF9A3D', R: '#E0405F', r: '#FF5C7A'
  };

  const E16 = '................';
  const rep = (n) => Array(n).fill(E16);

  const SPRITES = {
    sprout: [...rep(8),
      '....gg....gg....',
      '....hgg..ggh....',
      '.....ggGGgg.....',
      '......gGGg......',
      '.......GG.......',
      '.......tt.......',
      '.....TTTTTT.....', E16],
    plant: [...rep(4),
      '.......gg.......',
      '.....gghhgg.....',
      '....ggghhggg....',
      '...gggggggggg...',
      '...ggGgggGggg...',
      '....gggggggg....',
      '.....GgggGg.....',
      '.......tt.......',
      '.......tt.......',
      '.......tt.......',
      '.....TTTTTT.....', E16],
    tree: [E16,
      '......GGGG......',
      '....GGggggGG....',
      '...GgghhhgggG...',
      '..GggghhgggggG..',
      '..GggrgggggrgG..',
      '..GgggggggggGG..',
      '...GggggggggG...',
      '....GGggggGG....',
      '.....GGGGGG.....',
      '.......tt.......',
      '.......tt.......',
      '.......tt.......',
      '......tttt......',
      '.....TTTTTT.....', E16],
    flower: [...rep(6),
      '.......cc.......',
      '......cnnc......',
      '......cnnc......',
      '.......cc.......',
      '.......GG.......',
      '....g..GG..g....',
      '.....gg.GG.gg...',
      '.......GG.......',
      '.......GG.......', E16],
    path: [E16,
      '..ssssssssssss..',
      '.ssssssssssssss.',
      '.ssSsssssssSsss.',
      '.ssssssssssssss.',
      '.sssssSsssssssS.',
      '.ssssssssssssss.',
      '.sSsssssssSssss.',
      '.ssssssssssssss.',
      '.ssssSssssssSss.',
      '.ssssssssssssss.',
      '.sSsssssSsssssS.',
      '.ssssssssssssss.',
      '.ssssssssssssss.',
      '..ssssssssssss..', E16],
    fence: [...rep(5),
      '.ee..ee..ee..ee.',
      '.ee..ee..ee..ee.',
      'eeeeeeeeeeeeeeee',
      '.ee..ee..ee..ee.',
      '.ee..ee..ee..ee.',
      'EEEEEEEEEEEEEEEE',
      '.ee..ee..ee..ee.',
      '.ee..ee..ee..ee.',
      '.EE..EE..EE..EE.', ...rep(2)],
    weed: [...rep(9),
      '..G.....G....G..',
      '..G..G..G..G.G..',
      '.GG.GG..GG.GG...',
      '.GgGgG.GgGgG....',
      '..GgGG.GGgG.....',
      '...TT...TT......', E16],
    house: [E16,
      '.......RR.......',
      '.....RRRRRR.....',
      '...RRRRRRRRRR...',
      '..RRRRRRRRRRRR..',
      '.RRRRRRRRRRRRRR.',
      '..wwwwwwwwwwww..',
      '..wwbbwwwwbbww..',
      '..wwbbwwwwbbww..',
      '..wwwwwEEwwwww..',
      '..wwwwwEEwwwww..',
      '..wwwwwEEwwwww..',
      '..wwwwwEEwwwww..',
      '..kkkkkkkkkkkk..', ...rep(2)],
    library: [E16,
      '.......kk.......',
      '.....kkrrkk.....',
      '...kkkkkkkkkk...',
      '..KKKKKKKKKKKK..',
      '..kwkwkwkwkwkw..',
      '..kwkwkwkwkwkw..',
      '..kwkwkwkwkwkw..',
      '..kwkwkwkwkwkw..',
      '..kwkBBBBBBkwk..',
      '..kwkBBBBBBkwk..',
      '..kwkBBBBBBkwk..',
      '..kwkBBBBBBkwk..',
      '.KKKKKKKKKKKKKK.', ...rep(2)],
    gym: [...rep(2),
      '..nnnnnnnnnnnn..',
      '.nnnnnnnnnnnnnn.',
      '.KKKKKKKKKKKKKK.',
      '.kkkkkkkkkkkkkk.',
      '.kkwwkwwwwkwwkk.',
      '.kkwwkwwwwkwwkk.',
      '.kkkkkkkkkkkkkk.',
      '.kkbbkkkkkkbbkk.',
      '.kkbbkEEEEkbbkk.',
      '.kkbbkEEEEkbbkk.',
      '.kkkkkEEEEkkkkk.',
      '.KKKKKKKKKKKKKK.', ...rep(2)],
    sign: [...rep(11),
      '............eeee',
      '............eEEe',
      '..............E.',
      '..............E.', E16]
  };
  const KIND_SPRITE = { path: 'path', fence: 'fence', weed: 'weed' };

  // Warn (in the browser console only) if a sprite is not 16 rows of 16 characters.
  Object.entries(SPRITES).forEach(([name, rows]) => {
    if (rows.length !== T || rows.some((r) => r.length !== T)) console.warn('[IslandArt] sprite "' + name + '" is not 16x16');
  });

  /* ---------- drawing ---------- */
  const rect = (ctx, x, y, w, h, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); };

  function sprite(ctx, rows, pal, ox, oy) {
    for (let y = 0; y < T; y++) {
      const row = (rows[y] || '').padEnd(T, '.');
      for (let x = 0; x < T; x++) {
        const ch = row[x];
        if (ch !== '.' && pal[ch]) rect(ctx, ox + x, oy + y, 1, 1, pal[ch]);
      }
    }
  }

  function grass(ctx, ox, oy, c, r) {
    rect(ctx, ox, oy, T, T, GRASS);
    for (let k = 0; k < 5; k++) {
      const x = (k * 5 + c * 3 + r * 7) % 15;
      const y = (k * 7 + c * 5 + r * 3 + 2) % 15;
      rect(ctx, ox + x, oy + y, 1, 1, k % 2 ? GRASS_L : GRASS_D);
      if (k === 0) rect(ctx, ox + x + 1, oy + y, 1, 1, GRASS_D);
    }
  }

  function water(ctx, W, H) {
    rect(ctx, 0, 0, W, H, WATER);
    for (let y = 1; y < H; y += 5) for (let x = (y * 3) % 7; x < W; x += 9) rect(ctx, x, y, 2, 1, WAVE);
  }

  function drawTile(ctx, t, ox, oy) {
    if (t.kind === 'building') {
      sprite(ctx, SPRITES[t.art], PAL, ox, oy);
      sprite(ctx, SPRITES.sign, PAL, ox, oy);
    } else if (t.kind === 'plant') {
      sprite(ctx, SPRITES[t.stage >= 3 ? 'tree' : t.stage === 2 ? 'plant' : 'sprout'], PAL, ox, oy);
    } else if (t.kind === 'flower') {
      sprite(ctx, SPRITES.flower, { ...PAL, c: t.color }, ox, oy);
    } else if (KIND_SPRITE[t.kind]) {
      sprite(ctx, SPRITES[KIND_SPRITE[t.kind]], PAL, ox, oy);
    }
  }

  // o: { fromRow, toRow } draws only some rows (used for the small island on Today).
  function drawIsland(canvas, layout, o) {
    const from = (o && o.fromRow) || 0;
    const to = o && o.toRow != null ? o.toRow : layout.rows;
    const rows = to - from;
    const W = COLS * T + 2 * M;
    const H = rows * T + 2 * M;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    water(ctx, W, H);
    rect(ctx, M - 2, M - 2, COLS * T + 4, rows * T + 4, SAND);
    [[M - 2, M - 2], [M + COLS * T + 1, M - 2], [M - 2, M + rows * T + 1], [M + COLS * T + 1, M + rows * T + 1]]
      .forEach((p) => rect(ctx, p[0], p[1], 1, 1, WATER));
    for (let r = from; r < to; r++) for (let c = 0; c < COLS; c++) grass(ctx, M + c * T, M + (r - from) * T, c, r);
    layout.tiles.forEach((t) => { if (t.r >= from && t.r < to) drawTile(ctx, t, M + t.c * T, M + (t.r - from) * T); });
    return { W, H, from, rows };
  }

  return { T, M, COLS, SPRITES, drawIsland };
})();