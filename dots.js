"use strict";

// The moving pictures out of dots, as in the app and on the sister pages. Every movement follows from the time in seconds.

const [INK, MAIN, LIGHT, SUN, PALE] = [1, 2, 3, 4, 5];
const TURN = 2 * Math.PI;
const { sin, cos, abs, max, min, floor, trunc, round, hypot, ceil } = Math;

const mod = (value, by) => ((value % by) + by) % by;
const loop = (time, period, shift = 0) => mod((time + shift) / period, 1);
const part = (value, from, to) => min(1, max(0, (value - from) / (to - from)));
const soft = (value) => value * value * (3 - 2 * value);
const thrown = (value) => 4 * value * (1 - value);
const bounce = (time) => abs(sin(time));
const each = (count, draw) => { for (let i = 0; i < count; i++) draw(i); };

/** A sheet of dots that a scene is drawn on. Whatever falls beside it is left out. */
class DotGrid {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.dots = new Uint8Array(width * height);
    this.ground = height - 4;
    this.middle = width / 2;
    this.sky = 0;
  }

  dot(x, y, color) {
    const column = round(x);
    const row = round(y);
    if (column >= 0 && column < this.width && row >= 0 && row < this.height) this.dots[row * this.width + column] = color;
  }

  line(x0, y0, x1, y1, color, thick = 1) {
    const steps = max(1, ceil(hypot(x1 - x0, y1 - y0) * 1.5));
    for (let step = 0; step <= steps; step++) {
      const x = x0 + (x1 - x0) * step / steps;
      const y = y0 + (y1 - y0) * step / steps;
      this.dot(x, y, color);
      if (thick > 1) { this.dot(x + 1, y, color); this.dot(x, y + 1, color); }
      if (thick > 2) { this.dot(x - 1, y, color); this.dot(x, y - 1, color); }
    }
  }

  disc(x, y, radius, color) {
    for (let j = -radius; j <= radius; j++) for (let i = -radius; i <= radius; i++) {
      if (i * i + j * j <= radius * (radius + 0.4)) this.dot(x + i, y + j, color);
    }
  }

  rect(x, y, width, height, color) {
    for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) this.dot(x + i, y + j, color);
  }

  box(x, y, width, height, color) {
    this.line(x, y, x + width, y, color);
    this.line(x, y + height, x + width, y + height, color);
    this.line(x, y, x, y + height, color);
    this.line(x + width, y, x + width, y + height, color);
  }

  /** The ground, which slips away under somebody who is on the move. */
  floor(moved = 0) {
    each(this.width, (x) => {
      this.dot(x, this.ground + 1, LIGHT);
      if ((x + trunc(moved)) % 9 === 0) this.dot(x, this.ground + 3, PALE);
    });
  }

  stars(time) {
    each(trunc(this.width / 4), (i) => {
      if (sin(time * 1.4 + i * 1.7) <= -0.35) return;
      this.dot((i * 37 + 11) % this.width, (i * i * 7 + i * 5 + 3) % max(8, this.height - 24), i % 5 === 0 ? SUN : LIGHT);
    });
  }

  cloud(x, y) {
    this.disc(x, y, 3, PALE);
    this.disc(x + 5, y - 1, 4, PALE);
    this.disc(x + 10, y, 3, PALE);
  }

  /** The sky and what is far behind: sunny, night or rain. */
  day(time) {
    if (this.sky === 1) {
      this.stars(time);
      const [x, y] = [this.width - 16, 9];
      for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) {
        if (i * i + j * j <= 27 && (i - 3) ** 2 + (j + 2) ** 2 > 20) this.dot(x + i, y + j, SUN);
      }
      return;
    }
    each(3, (i) => this.cloud(mod(i * (this.width + 30) / 3 - time * (2 + i * 0.6), this.width + 30) - 15, 7 + i * 5));
    if (this.sky === 2) {
      each(trunc(this.width / 3), (i) => {
        const x = (i * 13 + 5) % this.width;
        const y = mod(i * 29 + time * 34, this.ground);
        this.line(x, y, x - 1, y + 2, LIGHT);
      });
      return;
    }
    const [x, y] = [this.width - 18, 10];
    this.disc(x, y, 4, SUN);
    each(8, (ray) => {
      const angle = ray * TURN / 8 + time * 0.25;
      const far = 7 + sin(time * 2 + ray) * 0.8;
      this.dot(x + cos(angle) * far, y + sin(angle) * far, SUN);
      this.dot(x + cos(angle) * (far + 1.4), y + sin(angle) * (far + 1.4), SUN);
    });
  }

  tree(x, time) {
    this.line(x, this.ground, x, this.ground - 8, INK, 2);
    const sway = sin(time * 1.3 + x) * 0.8;
    this.disc(x + sway, this.ground - 12, 5, LIGHT);
    this.disc(x + sway - 3, this.ground - 9, 3, LIGHT);
  }

  passingTrees(moved, time, apart = 40) {
    const count = trunc(this.width / apart) + 2;
    each(count, (i) => this.tree(mod(i * apart - moved, count * apart) - 14, time));
  }

  grass(time) {
    for (let x = 3; x < this.width; x += 11) {
      this.dot(x, this.ground, LIGHT);
      this.dot(x + 1 + sin(time * 2 + x) * 0.6, this.ground - 1, LIGHT);
    }
  }

  /** Somebody with their feet at x, y. A limb is [angle at the top, bend in the middle]. Returns the front hand. */
  person(x, y, size, { frontLeg = [0.08, 0], backLeg = [-0.08, 0], frontArm = [0.2, 0.3], backArm = [-0.2, 0.2], lean = 0, facing = 1, shirt = MAIN }, hip = size * 0.48) {
    const limb = (x0, y0, [angle, bend], length, color, thick) => {
      const x1 = x0 + facing * sin(angle) * length;
      const y1 = y0 + cos(angle) * length;
      const x2 = x1 + facing * sin(angle + bend) * length;
      const y2 = y1 + cos(angle + bend) * length;
      this.line(x0, y0, x1, y1, color, thick);
      this.line(x1, y1, x2, y2, color, thick);
      return [x2, y2];
    };
    const hipY = y - hip;
    limb(x, hipY, backLeg, size * 0.24, INK, 2);
    limb(x, hipY, frontLeg, size * 0.24, INK, 2);
    const body = size * 0.31;
    const neckX = x + facing * sin(lean) * body;
    const neckY = hipY - cos(lean) * body;
    limb(neckX, neckY + 1, backArm, size * 0.19, shirt, 1);
    this.line(x, hipY, neckX, neckY, shirt, 3);
    const hand = limb(neckX, neckY + 1, frontArm, size * 0.19, INK, 2);
    const head = max(2, round(size * 0.12));
    this.disc(neckX + facing * (sin(lean) * head + 0.4), neckY - head - 1, head, INK);
    return hand;
  }

  /** Somebody on a chair. */
  sitting(x, size, frontArm, backArm, lean) {
    const seat = this.ground - size * 0.28;
    this.rect(x - 5, seat, 9, 1, LIGHT);
    this.line(x - 5, this.ground, x - 5, this.ground - size * 0.7, LIGHT);
    this.line(x + 3, this.ground, x + 3, seat, LIGHT);
    this.person(x, this.ground, size, { frontLeg: [1.45, -1.4], backLeg: [1.3, -1.3], frontArm, backArm, lean }, size * 0.32);
  }

  ring(x, y, radius, color) {
    const count = max(8, round(radius * 7));
    each(count, (i) => this.dot(x + radius * cos(i * TURN / count), y + radius * sin(i * TURN / count), color));
  }
}

const scenes = [
  function photosToPage(g, time) {
    const { middle, ground } = g;
    g.stars(time);
    g.floor();
    const at = loop(time, 5);
    const landed = floor(part(at, 0.2, 0.86) * 4);
    const photo = (x, y) => {
      g.rect(x, y, 14, 11, 0);
      g.box(x, y, 14, 11, INK);
      g.disc(x + 10, y + 3, 1, SUN);
      each(11, (i) => g.line(x + 2 + i, y + 9, x + 2 + i, y + 9 - [1, 2, 3, 4, 3, 2, 2, 3, 2, 1, 1][i], LIGHT));
    };
    const page = middle + 12;
    const top = ground - 36 - thrown(part(at, 0.88, 1)) * 3;
    g.box(page, top, 27, 35, INK);
    g.line(page + 21, top, page + 27, top + 6, SUN);
    each(landed + 1, (i) => g.line(page + 4, top + 9 + i * 6, page + (i % 2 ? 17 : 23), top + 9 + i * 6, i ? MAIN : SUN, 2));
    each(4, (i) => {
      const fly = soft(part(at, 0.12 + i * 0.165, 0.36 + i * 0.165));
      if (fly >= 1) return;
      const x = middle - 44 + (i % 2) * 17;
      const y = ground - 37 + trunc(i / 2) * 18 + sin(time * 2 + i) * 0.8;
      photo(round(x + (page + 6 - x) * fly), round(y + (top + 12 - y) * fly - thrown(fly) * 9));
      if (fly > 0) each(4, (j) => g.dot(x + 7 + (page - x) * fly - 6 - j * 4, y + 6 - thrown(fly) * 8 + sin(j + time * 6), SUN));
    });
  },

  function penAndMarker(g, time) {
    const { middle, ground } = g;
    g.stars(time);
    g.floor();
    const at = loop(time, 7);
    const x = middle - 27;
    const y = ground - 38;
    g.box(x, y, 54, 37, INK);
    each(5, (i) => each(42 - (i % 3) * 7, (j) => { if ((j + i * 3) % 8 !== 7) g.dot(x + 6 + j, y + 6 + i * 6, LIGHT); }));
    const marked = part(at, 0.08, 0.4);
    if (marked > 0) for (const row of [-1, 0, 1]) g.line(x + 5, y + 12 + row, x + 5 + marked * 38, y + 12 + row, SUN);
    const drawn = part(at, 0.48, 0.8);
    const wave = (i) => [x + 5 + i, y + 26 + sin(i * 0.8) * 1.6];
    each(trunc(drawn * 36), (i) => { const [a, b] = wave(i); const [c, d] = wave(i + 1); g.line(a, b, c, d, MAIN); });
    const [penX, penY] = at < 0.44 ? [x + 5 + marked * 38, y + 12] : wave(drawn * 36);
    g.line(penX + 1, penY - 1, penX + 4, penY - 5, SUN);
    g.line(penX + 4, penY - 5, penX + 13, penY - 17, INK, 3);
  },

  function linkToPhone(g, time) {
    const { middle, ground } = g;
    g.sky = 0;
    g.day(time);
    g.floor();
    const phone = middle + 16;
    g.box(phone, ground - 37, 20, 36, INK);
    g.line(phone + 7, ground - 34, phone + 13, ground - 34, INK);
    const at = loop(time, 3.6);
    each(3, (i) => {
      const x = middle - 40 + i * 9;
      const high = ground - 20 + sin(time * 2) * 1.5;
      g.box(x, high, 11, 6, i === 1 ? SUN : MAIN);
    });
    each(6, (i) => {
      const run = loop(time, 1.8, i * 0.3);
      g.dot(middle - 9 + run * 24, ground - 17 - thrown(run) * 5, SUN);
    });
    each(3, (i) => {
      const filled = part(at, 0.15 + i * 0.2, 0.35 + i * 0.2);
      if (filled <= 0) return;
      g.rect(phone + 4, ground - 29 + i * 8, 4, 5, i === 1 ? SUN : MAIN);
      g.line(phone + 10, ground - 28 + i * 8, phone + 10 + filled * 6, ground - 28 + i * 8, INK);
      g.line(phone + 10, ground - 26 + i * 8, phone + 10 + filled * 4, ground - 26 + i * 8, LIGHT);
    });
  },

  function openBook(g, time) {
    const { middle, ground } = g;
    g.floor();
    const y = ground - 6;
    const arch = (i) => sin(i / 26 * Math.PI) * 4;
    for (const side of [-1, 1]) each(8, (row) => {
      for (let i = 0; i <= 26; i++) g.dot(middle + side * i, y - 3 + row - arch(i), row === 7 ? INK : PALE);
      if (row <= 5 && row % 2 === 1) for (let i = 5; i <= 21; i++) g.dot(middle + side * i, y - 3 + row - arch(i), LIGHT);
    });
    g.line(middle, y - 3, middle, y + 4, INK);
    const turned = part(loop(time, 4), 0.5, 0.8) * Math.PI;
    if (turned > 0 && turned < Math.PI) g.line(middle, y - 3, middle + cos(turned) * 24, y - 5 - sin(turned) * 18, MAIN, 2);
    const signs = [
      ["####", "  # ", " ## ", "# # ", "  # "],
      [" ## ", "#  #", "####", "#  #", "#  #"],
      ["### ", "#  #", "### ", "#  #", "### "],
      [" ###", "#   ", "#   ", "#   ", " ###"],
    ];
    each(7, (i) => {
      const risen = loop(time, 5, i * 0.72);
      const color = risen > 0.8 ? PALE : i % 2 === 0 ? MAIN : SUN;
      signs[i % 4].forEach((row, j) => [...row].forEach((sign, k) => {
        if (sign === "#") g.dot(middle - 28 + i * 8 + sin(risen * 6 + i) * 3 + k, y - 12 - risen * 26 + j, color);
      }));
    });
  },

  function treeReader(g, time) {
    const { middle, ground } = g;
    g.sky = 0;
    g.day(time);
    g.grass(time);
    g.floor();
    const x = middle + 12;
    g.line(x, ground, x, ground - 22, INK, 3);
    g.line(x, ground - 16, x + 8, ground - 24, INK, 2);
    const sway = sin(time * 1.1);
    for (const [dx, dy, size] of [[-10, -26, 7], [2, -32, 9], [14, -26, 7], [3, -23, 7]]) g.disc(x + dx + sway, ground + dy, size, LIGHT);
    each(5, (i) => {
      const fallen = loop(time, 6, i * 1.3);
      g.dot(x - 14 + i * 8 + sin(fallen * 9 + i) * 3, ground - 22 + fallen * 22, SUN);
    });
    g.person(x - 7, ground, 25, { frontLeg: [2.3, -2], backLeg: [1.6, -0.2], frontArm: [0.9, 1], backArm: [0.8, 1], lean: -0.12, facing: -1 }, 3);
    g.line(x - 15, ground - 10, x - 20, ground - 14, SUN, 2);
    g.line(x - 15, ground - 10, x - 13, ground - 15, SUN, 2);
  },
];

// Everything that moves goes by one clock, about 30 times a second, and only while the page is seen.

const isStill = matchMedia("(prefers-reduced-motion: reduce)").matches;
const moving = new Set();
let lastMoment = 0;

function tick(now) {
  if (now - lastMoment >= 32) {
    lastMoment = now;
    for (const draw of moving) draw(now / 1000);
  }
  requestAnimationFrame(tick);
}
if (!isStill) requestAnimationFrame(tick);

/** Makes the canvas as sharp as the screen. Returns its size in CSS pixels, or null while it is not shown. */
function fit(canvas) {
  const { clientWidth: width, clientHeight: height } = canvas;
  if (!width || !height) return null;
  const sharp = min(2, devicePixelRatio || 1);
  if (canvas.width !== round(width * sharp) || canvas.height !== round(height * sharp)) {
    canvas.width = round(width * sharp);
    canvas.height = round(height * sharp);
  }
  canvas.getContext("2d").setTransform(sharp, 0, 0, sharp, 0, 0);
  return { width, height };
}

const styleOf = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const mix = (a, b, share) => `color-mix(in srgb, ${b} ${share * 100}%, ${a})`;
let colorsChanged = 0; // Goes up with every new colour of the page.

function dotColors(isLamp) {
  if (isLamp) return [0.09, 1, 0.7, 0.42, null, 0.24].map((alpha) => (alpha === null ? "#ffc94d" : `rgb(255 255 255 / ${alpha})`));
  const [main, soft, deep, back] = ["--main", "--soft", "--deep", "--page"].map(styleOf);
  return [mix(soft, main, 0.07), deep, main, mix(main, back, 0.5), "#f2a93b", mix(soft, main, 0.13)];
}

/**
 * Shows the scenes on a canvas. A click sends a ripple through the dots and brings the next one; after a
 * while it comes by itself. A lamp scene lies on the colour of the page.
 */
function dotScenes(canvas, { isLamp = false, first = 0 } = {}) {
  const NEXT_SECONDS = 14;
  let shown = first;
  let grid = null;
  let size = null;
  let pitch = 0;
  let colors = null;
  let seen = -1;
  let touch = null;
  let since = null;
  const off = document.createElement("canvas");

  function points(context, spots, color, thickness) {
    context.strokeStyle = color;
    context.lineWidth = pitch * thickness;
    context.lineCap = "round";
    context.beginPath();
    for (const index of spots) {
      const x = (index % grid.width + 0.5) * pitch;
      const y = (trunc(index / grid.width) + 0.5) * pitch;
      context.moveTo(x, y);
      context.lineTo(x + 0.01, y);
    }
    context.stroke();
  }

  function draw(now) {
    const next = fit(canvas);
    if (!next) return;
    if (!size || next.width !== size.width || next.height !== size.height || seen !== colorsChanged) {
      size = next;
      seen = colorsChanged;
      colors = dotColors(isLamp);
      pitch = min(max(size.width / 112, size.height / 58), size.width / 88, size.height / 42, 8);
      grid = new DotGrid(ceil(size.width / pitch), trunc(size.height / pitch));
      off.width = canvas.width;
      off.height = canvas.height;
      const context = off.getContext("2d");
      context.scale(canvas.width / size.width, canvas.height / size.height);
      points(context, grid.dots.keys(), colors[0], 0.4);
    }
    since ??= now;
    if (now - since > NEXT_SECONDS) turn(null, now);
    grid.dots.fill(0);
    grid.sky = shown % 3;
    scenes[shown % scenes.length](grid, now + 0.6);
    const context = canvas.getContext("2d");
    context.clearRect(0, 0, size.width, size.height);
    context.drawImage(off, 0, 0, size.width, size.height);
    const spots = colors.map(() => []);
    const age = touch ? now - touch.time : Infinity;
    grid.dots.forEach((dot, index) => {
      const x = index % grid.width;
      const y = trunc(index / grid.width);
      let color = dot;
      // The new scene fills in dot by dot, while a ring runs away from the pointer.
      if (color && (x * 7 + y * 13) % 23 / 23 > 0.15 + age / 0.6) color = 0;
      if (!color && touch?.x !== undefined && age < 1.3 && abs(hypot(x - touch.x, y - touch.y) - age * 60) < 1.6) color = LIGHT;
      if (color) spots[color].push(index);
    });
    for (let color = 1; color < spots.length; color++) points(context, spots[color], colors[color], 0.86);
  }

  function turn(place, now) {
    shown++;
    since = now;
    touch = { time: now, ...place };
  }

  canvas.addEventListener("click", (event) => {
    if (!pitch) return;
    if (isStill) {
      shown++;
      draw(0);
      return;
    }
    turn({ x: event.offsetX / pitch, y: event.offsetY / pitch }, performance.now() / 1000);
  });
  moving.add(draw);
  if (isStill) new ResizeObserver(() => draw(0)).observe(canvas);
  return { redraw: () => { if (isStill) draw(0); } };
}
