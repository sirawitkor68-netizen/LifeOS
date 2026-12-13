/* LifeOS sprites.js: pixel-art sprites (16x16) drawn on a canvas.
   Letters: o outline, b body, l light, d dark, a accent, w white, . empty.
   The face (eyes, mouth) is drawn on top, so one body works for every mood.
   The island sprites are added in the next step. */
window.Sprites = (() => {
  'use strict';

  const SIZE = 16;
  const INK = '#2A1B3D';
  const GOLD = '#FFD23F';
  const PINK = '#FF8FB5';

  const EGG = [
    '................', '................', '................', '................',
    '.....oooooo.....',
    '....obbbbbbo....',
    '...obllbbbbbbo...',
    '..obllbbbbbbbbo..',
    '..obbbbbbbbbbo..',
    '..obbddbbbbbbo..',
    '..obbddbbbddbo..',
    '..obbbbbbbddbo..',
    '..obbbbbbbbbbo..',
    '...obbbbbbbbo...',
    '....oooooooo....',
    '................'
  ];

  const SPECIES = {
    cat: {
      label: 'Cat', emoji: '🐱', b: '#FF9A3D', l: '#FFD2A0', d: '#D96A12', a: '#FF8FB5', crown: 2,
      rows: [
        '................', '................',
        '..oo........oo..',
        '..oao......oao..',
        '..obboooooobbo..',
        '..obbbbbbbbbbo..', '..obbbbbbbbbbo..', '..obbbbbbbbbbo..',
        '..obbbbbbbbbbo..', '..obbbbbbbbbbo..', '..obbbbbbbbbbo..',
        '..obbllllllbbo..', '..obbllllllbbo..',
        '...obbbbbbbbo...',
        '....oooooooo....',
        '................'
      ]
    },
    dog: {
      label: 'Dog', emoji: '🐶', b: '#C8956A', l: '#F0D9BC', d: '#8F5E3A', a: '#8F5E3A', crown: 1,
      rows: [
        '................', '................', '................',
        '....oooooooo....',
        '...obbbbbbbbo...',
        '..obbbbbbbbbbo..',
        '.odbbbbbbbbbbdo.',
        '.odbbbbbbbbbbdo.',
        '.odbbbboobbbbdo.',
        '..odbbbbbbbbdo..',
        '..obbbbbbbbbbo..',
        '..obbllllllbbo..', '..obbllllllbbo..',
        '...obbbbbbbbo...',
        '....oooooooo....',
        '................'
      ]
    },
    dragon: {
      label: 'Mini dragon', emoji: '🐲', b: '#4BD27A', l: '#B6F5CC', d: '#2A9D58', a: '#FFD23F', crown: 0,
      rows: [
        '................',
        '...aa......aa...',
        '...aaooooooaa...',
        '...obbbbbbbbo...',
        '..obbbbbbbbbbo..', '..obbbbbbbbbbo..', '..obbbbbbbbbbo..',
        '..obbbbbbbbbbo..', '..obbbbbbbbbbo..',
        '.aobbbbbbbbbboa.', '.aobbbbbbbbbboa.',
        '..obbllllllbbo..', '..obbllllllbbo..',
        '...obbbbbbbbo...',
        '....oooooooo....',
        '................'
      ]
    },
    blob: {
      label: 'Blob', emoji: '💧', b: '#5BB8FF', l: '#BEE3FF', d: '#2F82C9', a: '#FF8FB5', crown: null,
      rows: [
        '................',
        '.......aa.......',
        '.......oo.......',
        '....oooooooo....',
        '...obbbbbbbbo...',
        '..obbbbbbbbbbo..', '..obbbbbbbbbbo..', '..obbbbbbbbbbo..',
        '..obbbbbbbbbbo..', '..obbbbbbbbbbo..', '..obbbbbbbbbbo..',
        '..obbllllllbbo..',
        '.obbbllllllbbbo.',
        '.obbbbbbbbbbbbo.',
        '..oooooooooooo..',
        '................'
      ]
    }
  };

  /* ---------- drawing ---------- */
  function px(ctx, x, y, color) { ctx.fillStyle = color; ctx.fillRect(x, y, 1, 1); }
  const pts = (ctx, list, color) => list.forEach((p) => px(ctx, p[0], p[1], color));

  function body(ctx, rows, pal) {
    rows.forEach((row, y) => {
      for (let x = 0; x < SIZE; x++) {
        const ch = row[x];
        if (ch && ch !== '.' && pal[ch]) px(ctx, x, y, pal[ch]);
      }
    });
  }

  // Eyes are mirrored: left eye column EYE, right eye column 15 - EYE.
  function face(ctx, mood) {
    const EYE = 5, Y = 7, L = EYE, R = 15 - EYE;
    if (mood === 'sleepy') {
      pts(ctx, [[L - 1, Y + 1], [L, Y + 1], [R, Y + 1], [R + 1, Y + 1]], INK);   // closed eyes
      pts(ctx, [[7, 9], [8, 9], [7, 10], [8, 10]], INK);                          // small yawn
      pts(ctx, [[14, 0], [15, 0], [15, 1], [14, 2], [15, 2]], '#CFE8FF');         // z
    } else if (mood === 'excited') {
      pts(ctx, [[L, Y], [L, Y + 1], [R, Y], [R, Y + 1]], INK);                    // tall eyes
      pts(ctx, [[6, 9], [7, 9], [8, 9], [9, 9]], INK);                            // open mouth
      pts(ctx, [[7, 10], [8, 10]], '#FF6F91');                                    // tongue
      pts(ctx, [[L - 1, 9], [R + 1, 9]], PINK);                                   // cheeks
      pts(ctx, [[1, 4], [14, 4], [0, 9]], GOLD);                                  // sparkles
    } else {
      pts(ctx, [[L, Y], [R, Y]], INK);
      if (mood === 'happy') {
        pts(ctx, [[6, 9], [7, 10], [8, 10], [9, 9]], INK);                        // smile
        pts(ctx, [[L - 1, 9], [R + 1, 9]], PINK);
      } else {
        pts(ctx, [[7, 10], [8, 10]], INK);                                        // calm mouth
      }
    }
  }

  function crown(ctx, sp) {
    if (sp.crown == null) { pts(ctx, [[3, 2], [12, 2], [1, 6]], GOLD); return; }   // blob: sparkles
    const y = sp.crown;
    pts(ctx, [[5, y], [7, y], [8, y], [10, y]], GOLD);
    pts(ctx, [[5, y + 1], [6, y + 1], [7, y + 1], [8, y + 1], [9, y + 1], [10, y + 1]], GOLD);
  }

  // o: { species, stage: egg | baby | teen | adult, mood: excited | happy | okay | sleepy }
  function draw(canvas, o) {
    const sp = SPECIES[o.species] || SPECIES.blob;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, SIZE, SIZE);
    const pal = { o: INK, w: '#FFFFFF', b: sp.b, l: sp.l, d: sp.d, a: sp.a };
    if (o.stage === 'egg') { body(ctx, EGG, pal); return; }
    body(ctx, sp.rows, pal);
    face(ctx, o.mood || 'okay');
    if (o.stage === 'adult') crown(ctx, sp);
  }

  // Makes a canvas. size = CSS pixels (a multiple of 16 keeps the pixels sharp).
  function make(o, size) {
    const sp = SPECIES[o.species] || SPECIES.blob;
    const c = document.createElement('canvas');
    c.width = SIZE;
    c.height = SIZE;
    c.className = 'pixel';
    c.style.width = size + 'px';
    c.style.height = size + 'px';
    c.setAttribute('role', 'img');
    c.setAttribute('aria-label', o.stage === 'egg' ? sp.label + ' egg' : sp.label + ', ' + (o.mood || 'okay'));
    draw(c, o);
    return c;
  }

  return { SIZE, SPECIES, draw, make };
})();