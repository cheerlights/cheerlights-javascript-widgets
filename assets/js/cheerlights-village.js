// The CheerLights holiday village: a snowy town at night, drawn in flat shapes. Every string of lights in town shows
// the current CheerLights color. A new color arrives at the radio tower on the hill, then starts at the star on the
// tree and runs outward, house by house. With history, the tree holds the current color and each house farther out
// holds the color before it. The town is a CheerLights town: the Radio Hut, a radio store with a wall of televisions, a cinema
// whose sign names the color, a building whose windows are a pixel display, a lo-fi cafe, a bookshop, a makerspace,
// and the CheerLights bulb as the monument on the square. Its signs are set in the CheerLights Pixel font.
// Every home puts up its own display, as CheerLights builders do: bulbs on the roof, icicle lights, a candle in each
// window, a symbol in LEDs on the gable, lights in the bushes, colored light washing up the wall. Each display runs
// one of the effects the CheerLights firmware has: steady, breathe, sparkle, or a ripple along the string.
//
// With season: 'winter' it is the same town after the holidays: the tree and the gifts are gone and the square is a
// skating rink, with strings of lights fanning down from a pole in the middle to posts around the ice, the color
// shining on the ice, skaters in scarves of the color, and now and then a sled down the hill. The homes' LED symbols
// are snowflakes, stars and hearts.
//
// Used by village.html, and by any page that wants the town behind a header:
//   <div id="town" style="height: 220px"></div>
//   <script src="https://widgets.cheerlights.com/assets/js/cheerlights-pixel.js"></script>
//   <script src="https://widgets.cheerlights.com/assets/js/cheerlights-village.js"></script>
//   <script>CheerLightsVillage.mount(document.getElementById('town'));</script>
(function () {
  'use strict';

  const CL = window.CheerLightsPixel;

  // Night blues from the CheerLights blue, snow in moonlight, warm windows. The only strong color is the lights.
  const P = {
    sky: '#0E1634', star: '#DCE6FF', hillFar: '#18275A', hillMid: '#24367A', distant: '#172252',
    snow: '#DCE6FA', snowShade: '#B4C4E8', snowFront: '#EEF3FF',
    walls: ['#1B2444', '#252D57', '#2B2749', '#1C3050', '#322B52', '#19294B'],
    eave: '#0D1330', trim: '#0C1128', brick: '#2C3560', pane: '#0A0F24', lit: ['#FFD98A', '#FFE6AE', '#FFCB6B'],
    pine: '#12383F', pineShade: '#0D2B33', wreath: '#2A6B55', trunk: '#1A1626',
    wire: '#4E5984', socket: '#161B30', smoke: '#A9B8DE', steel: '#3A4A80', ink: '#16181B', spark: '#E8F1FF',
    spines: ['#6C7FB8', '#B4C4E8', '#8B79B8', '#4E5984', '#DCE6FA', '#5F6FA6'],
  };
  const WAITING = 'oldlace';        // the lights are warm white until the first color arrives
  const TAU = Math.PI * 2;
  const LEAD = 0.5;                 // the radio tower has a new color this long before the tree does

  // The CheerLights Pixel font, for the signs. The town is drawn without them until it arrives.
  let FONT = null;
  const fontReady = CL.font().then((font) => { FONT = font; }).catch(() => {});
  const columnCache = new Map();
  function columnsOf(text) {
    if (!FONT) return [];
    if (!columnCache.has(text)) columnCache.set(text, CL.columns(FONT, text));
    return columnCache.get(text);
  }
  const glyph = (code) => (FONT && FONT.glyphs.get(code) ? FONT.glyphs.get(code).columns : []);

  // Columns of font pixels as squares of side p, from (x, y) down.
  function pixels(g, columns, x, y, p, color) {
    g.fillStyle = color;
    columns.forEach((bits, i) => {
      for (let row = 0; row < 8; row++) if ((bits >> row) & 1) g.fillRect(x + i * p, y + row * p, p * 1.05, p * 1.05);
    });
  }

  // Words centered on cx with their top at y, no wider than `room`. Returns the pixel size used.
  function words(g, text, cx, y, p, room, color) {
    const columns = columnsOf(text);
    if (!columns.length) return p;
    const size = Math.min(p, room / columns.length);
    pixels(g, columns, cx - (columns.length * size) / 2, y, size, color);
    return size;
  }

  // A small repeatable random number source (xorshift), so the town is the same town on every visit and at every size.
  function rng(seed) {
    let s = (Math.imul(seed + 1, 2654435761) >>> 0) || 1;
    const next = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
    next(); next(); next();
    return next;
  }

  // Everything below is drawn in town units: 1 is about one house wide, x runs right from the tree, y runs down from
  // the ground the houses stand on (so roofs are at negative y).

  const farHill = (x) => -(1.72 + 0.3 * Math.sin(x * 0.31 + 0.5) + 0.1 * Math.sin(x * 0.9 + 2));
  const midHill = (x) => -(1.0 + 0.2 * Math.sin(x * 0.55 + 1) + 0.08 * Math.sin(x * 1.3 + 2.4));
  const drift = (x) => 0.035 * Math.sin(x * 1.7) + 0.02 * Math.sin(x * 4.1 + 1);
  const frontDrift = (x) => 0.2 + 0.03 * Math.sin(x * 1.1 + 2) + 0.015 * Math.sin(x * 3.3);

  function ridge(g, half, edge, color) {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(-half, 2);
    for (let x = -half; x <= half + 0.06; x += 0.06) g.lineTo(x, edge(x));
    g.lineTo(half, 2);
    g.closePath();
    g.fill();
  }

  function tri(g, ax, ay, bx, by, cx, cy) {
    g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.lineTo(cx, cy); g.closePath(); g.fill();
  }

  function quad(g, ax, ay, bx, by, cx, cy, dx, dy) {
    g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.lineTo(cx, cy); g.lineTo(dx, dy); g.closePath(); g.fill();
  }

  function line(g, points, color, width) {
    g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath();
    points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
  }

  // A pine of stacked boughs, lit side left, snow on the tip of each bough. Returns the boughs for hanging lights on.
  function pine(g, x, ground, height, boughs) {
    const out = [];
    g.fillStyle = P.trunk;
    g.fillRect(x - height * 0.03, ground - height * 0.12, height * 0.06, height * 0.16);
    const step = 0.9 / (boughs + 0.6);
    for (let i = 0; i < boughs; i++) {
      const bottom = ground - height * (0.08 + i * step);
      const top = i === boughs - 1 ? ground - height : bottom - height * step * 1.7;
      const reach = height * 0.31 * (1 - i * (0.72 / boughs));
      g.fillStyle = P.pine; tri(g, x - reach, bottom, x, top, x + reach, bottom);
      g.fillStyle = P.pineShade; tri(g, x, bottom, x, top, x + reach, bottom);
      g.fillStyle = P.snow;                              // snow on the tip of the bough
      tri(g, x - reach, bottom, x - reach * 0.7, bottom + (top - bottom) * 0.3, x - reach * 0.56, bottom);
      g.fillStyle = P.snowShade;
      tri(g, x + reach, bottom, x + reach * 0.78, bottom + (top - bottom) * 0.22, x + reach * 0.68, bottom);
      out.push({ bottom, top, reach });
    }
    return out;
  }

  // Bulbs every `spacing` along a line of points.
  function hang(S, points, spacing, rank, size, fx) {
    let next = spacing / 2, n = 0;                 // n counts the bulbs along the string, for the ripple effect
    for (let i = 1; i < points.length; i++) {
      const [ax, ay] = points[i - 1], [bx, by] = points[i];
      const length = Math.hypot(bx - ax, by - ay);
      while (next <= length) {
        const k = next / length;
        S.lights.push({ x: ax + (bx - ax) * k, y: ay + (by - ay) * k, rank, size: size || 1, fx: fx || S.fx, i: n++, hp: S.hp });
        next += spacing;
      }
      next -= length;
    }
  }

  // Icicle lights: short runs of small lights hanging from an eave, each a different length.
  function icicles(S, r, x0, x1, y, rank) {
    for (let x = x0 + 0.03; x <= x1 - 0.02; x += 0.075) {
      for (let k = 0, n = 2 + Math.floor(r() * 4); k < n; k++) {
        S.lights.push({ x, y: y + k * 0.052, rank, size: 0.55, dot: true, fx: 'sparkle', i: k, hp: S.hp });
      }
    }
  }

  // A wire sagging between two points.
  function swag(a, b, drop) {
    const points = [];
    for (let i = 0; i <= 24; i++) {
      const k = i / 24;
      points.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k + drop * 4 * k * (1 - k)]);
    }
    return points;
  }

  function panes(g, x, y, w, h, across) {
    const gap = 0.016, pw = (w - gap * (across - 1)) / across, ph = (h - gap) / 2;
    for (let i = 0; i < across; i++) {
      g.fillRect(x + i * (pw + gap), y, pw, ph);
      g.fillRect(x + i * (pw + gap), y + ph + gap, pw, ph);
    }
  }

  // A window: its frame and dark panes go on the still picture; if someone is home it joins the lit windows.
  function windowAt(g, S, r, x, y, w, h, always) {
    const across = w > 0.3 ? 3 : 2;
    g.fillStyle = P.trim; g.fillRect(x - 0.018, y - 0.018, w + 0.036, h + 0.036);
    g.fillStyle = P.pane; panes(g, x, y, w, h, across);
    g.fillStyle = P.snow; g.fillRect(x - 0.035, y + h + 0.016, w + 0.07, 0.028);
    const home = r() < 0.8, steady = r() < 0.5, tone = P.lit[Math.floor(r() * 3)], period = 26 + r() * 50, phase = r() * 90;
    const fire = r() < 0.22;                          // a fireplace in this room: its light wavers
    if (always || home) S.windows.push({ x, y, w, h, across, color: tone, period: always || steady ? 0 : period, phase, fire });
    if (S.show.candles) S.lights.push({ kind: 'candle', x: x + w / 2, y: y + h - 0.012, rank: S.rank });
  }

  function door(g, r, x, w, h) {
    g.fillStyle = P.trim;
    g.beginPath();
    g.moveTo(x, 0.2); g.lineTo(x, -h + w / 2); g.arc(x + w / 2, -h + w / 2, w / 2, Math.PI, 0); g.lineTo(x + w, 0.2);
    g.closePath(); g.fill();
    if (r() < 0.65) {
      g.strokeStyle = P.wreath; g.lineWidth = 0.026;
      g.beginPath(); g.arc(x + w / 2, -h + w / 2 + 0.03, 0.04, 0, TAU); g.stroke();
    }
  }

  function chimney(g, S, x, roofY) {
    g.fillStyle = P.brick; g.fillRect(x, roofY - 0.2, 0.12, 0.3);
    g.fillStyle = P.snow; g.fillRect(x - 0.02, roofY - 0.235, 0.16, 0.045);
    S.chimneys.push({ x: x + 0.06, y: roofY - 0.25 });
  }

  // A house with its gable to the street: snow lies along both slopes, and the lights follow them.
  function gable(g, S, b, front) {
    const r = b.r, o = 0.07, x0 = b.x, x1 = b.x + b.w, eave = -b.h, mid = b.x + b.w / 2, top = eave - b.rh;
    const slope = b.rh / (b.w / 2);
    if (r() < 0.75) chimney(g, S, x0 + b.w * (r() < 0.5 ? 0.68 : 0.2), eave - b.rh * 0.42);
    g.fillStyle = b.wall;
    g.beginPath(); g.moveTo(x0, 0.5); g.lineTo(x0, eave); g.lineTo(mid, top); g.lineTo(x1, eave); g.lineTo(x1, 0.5); g.closePath(); g.fill();
    const left = [x0 - o, eave + o * slope], right = [x1 + o, eave + o * slope], apex = [mid, top];
    const lower = (p, by) => [p[0], p[1] + by];
    line(g, [lower(left, 0.03), lower(apex, 0.03), lower(right, 0.03)], P.eave, 0.11);
    line(g, [lower(apex, -0.035), lower(right, -0.035)], P.snowShade, 0.1);
    line(g, [lower(left, -0.035), lower(apex, -0.035)], P.snow, 0.1);
    hang(S, [lower(left, 0.12), lower(apex, 0.13), lower(right, 0.12)], 0.13, b.rank);

    const anchors = { left: lower(left, 0.06), right: lower(right, 0.06) };
    if (front) { front(x0, x1, eave); return anchors; }
    const floors = b.h > 0.84 ? 2 : 1, floor = b.h / floors;
    if (S.show.ornament && FONT && b.rh > 0.4) {
      S.lights.push({ kind: 'glyph', x: mid, y: eave - b.rh * 0.3 - 0.115, code: S.show.ornament, p: 0.026, rank: b.rank, fx: 'twinkle' });
    } else if (b.rh > 0.36) {
      g.fillStyle = P.trim; g.beginPath(); g.arc(mid, eave - b.rh * 0.3, 0.075, 0, TAU); g.fill();
      g.fillStyle = P.pane; g.beginPath(); g.arc(mid, eave - b.rh * 0.3, 0.055, 0, TAU); g.fill();
      if (r() < 0.6) S.windows.push({ x: mid, y: eave - b.rh * 0.3, round: 0.055, color: P.lit[0], period: 0, phase: 0 });
    }
    const doorLeft = r() < 0.5, dw = 0.16, ww = 0.15, wh = 0.2;
    const dx = x0 + b.w * (doorLeft ? 0.28 : 0.72) - dw / 2;
    door(g, r, dx, dw, 0.3);
    if (b.number) words(g, b.number, dx + dw / 2, -0.4, 0.009, 0.3, P.lit[1]);      // ThingSpeak channel 1417
    windowAt(g, S, r, x0 + b.w * (doorLeft ? 0.72 : 0.28) - ww / 2, -0.12 - wh, ww, wh);
    for (let f = 1; f < floors; f++) {
      windowAt(g, S, r, x0 + b.w * 0.28 - ww / 2, -floor * f - 0.1 - wh, ww, wh);
      windowAt(g, S, r, x0 + b.w * 0.72 - ww / 2, -floor * f - 0.1 - wh, ww, wh);
    }
    return anchors;
  }

  // A house with its roof facing the street: one long field of snow, lights along the eave.
  function sideRoof(g, S, b, x0, w, h, rh, rank, front) {
    const r = b.r, o = 0.06, x1 = x0 + w, eave = -h;
    if (r() < 0.7) chimney(g, S, x0 + w * (r() < 0.5 ? 0.2 : 0.7), eave - rh + 0.02);
    g.fillStyle = b.wall; g.fillRect(x0, eave, w, h + 0.5);
    g.fillStyle = P.snow;
    quad(g, x0 - o, eave, x1 + o, eave, x1 - 0.1, eave - rh, x0 + 0.1, eave - rh);
    g.fillStyle = P.snowShade;
    quad(g, x0 - o, eave, x1 + o, eave, x1 + o - 0.012, eave - 0.05, x0 - o + 0.012, eave - 0.05);
    g.fillStyle = P.eave; g.fillRect(x0 - o, eave, w + 2 * o, 0.045);
    if (S.show.icicles) icicles(S, r, x0 - o, x1 + o, eave + 0.075, rank);
    else hang(S, [[x0 - o, eave + 0.085], [x1 + o, eave + 0.085]], 0.13, rank);
    const anchors = { left: [x0 - o, eave + 0.04], right: [x1 + o, eave + 0.04] };
    if (front) { front(x0, x1, eave); return anchors; }

    const floors = h > 0.7 ? 2 : 1, floor = h / floors, slots = Math.max(2, Math.floor(w / 0.3)), pitch = w / slots;
    const doorSlot = Math.floor(r() * slots), ww = 0.15, wh = 0.19;
    for (let f = 0; f < floors; f++) {
      for (let i = 0; i < slots; i++) {
        const center = x0 + pitch * (i + 0.5);
        if (f === 0 && i === doorSlot) door(g, r, center - 0.08, 0.16, 0.29);
        else windowAt(g, S, r, center - ww / 2, -floor * f - 0.11 - wh, ww, wh);
      }
    }
    return anchors;
  }

  // A flat-roofed block: wall, a ledge with snow on it, and lights under the ledge.
  function block(g, S, b) {
    const x0 = b.x, x1 = b.x + b.w, top = -b.h;
    g.fillStyle = b.wall; g.fillRect(x0, top, b.w, b.h + 0.5);
    g.fillStyle = P.eave; g.fillRect(x0 - 0.035, top - 0.05, b.w + 0.07, 0.07);
    g.fillStyle = P.snow; g.fillRect(x0 - 0.05, top - 0.105, b.w + 0.1, 0.06);
    g.fillStyle = P.snowShade; g.fillRect(x0 - 0.05, top - 0.06, b.w + 0.1, 0.015);
    hang(S, [[x0 - 0.03, top + 0.06], [x1 + 0.03, top + 0.06]], 0.13, b.rank);
    return { left: [x0 - 0.03, top + 0.02], right: [x1 + 0.03, top + 0.02] };
  }

  // A pane with the lights on behind it: a glass door, a shop window.
  function glass(g, x, y, w, h, tone) {
    g.fillStyle = P.trim; g.fillRect(x - 0.018, y - 0.018, w + 0.036, h + 0.036);
    g.fillStyle = tone || P.lit[0]; g.fillRect(x, y, w, h);
  }

  // A sign board with words on it: a dark board with warm letters, or a lit box with dark letters.
  function board(g, text, cx, y, w, h, p, lit) {
    g.fillStyle = P.trim; g.fillRect(cx - w / 2 - 0.016, y - 0.016, w + 0.032, h + 0.032);
    if (lit) { g.fillStyle = P.lit[1]; g.fillRect(cx - w / 2, y, w, h); }
    const size = Math.min(p, (w - 0.06) / Math.max(1, columnsOf(text).length));
    words(g, text, cx, y + (h - 7 * size) / 2, size, w - 0.06, lit ? P.trim : P.lit[1]);
  }

  // A shop: flat roof, an awning, and a bright front window.
  function shop(g, S, b) {
    const r = b.r, x0 = b.x, x1 = b.x + b.w, top = -b.h;
    const anchors = block(g, S, b);
    const doorRight = r() < 0.5, dw = 0.17, front = b.w - dw - 0.28;
    const fx = doorRight ? x0 + 0.09 : x0 + dw + 0.19, dx = doorRight ? x1 - dw - 0.09 : x0 + 0.09;
    door(g, () => 1, dx, dw, 0.3);
    windowAt(g, S, r, fx, -0.1 - 0.2, front, 0.2, true);
    g.fillStyle = P.eave; quad(g, x0 + 0.02, -0.46, x1 - 0.02, -0.46, x1 + 0.05, -0.37, x0 - 0.05, -0.37);
    line(g, [[x0 + 0.02, -0.47], [x1 - 0.02, -0.47]], P.snow, 0.03);
    if (b.h > 0.72) {
      windowAt(g, S, r, x0 + b.w * 0.28 - 0.07, top + 0.12, 0.14, 0.17);
      windowAt(g, S, r, x0 + b.w * 0.72 - 0.07, top + 0.12, 0.14, 0.17);
    }
    return anchors;
  }

  // The Radio Hut, a radio store: a lit sign, a wall of televisions tuned to the color, and an aerial on the roof.
  function radio(g, S, b) {
    const x0 = b.x, x1 = b.x + b.w, top = -b.h, mast = x0 + 0.3;
    line(g, [[mast, top], [mast, top - 0.85]], P.steel, 0.018);
    [[0.3, 0.16], [0.47, 0.12], [0.64, 0.08]].forEach(([up, reach]) => line(g, [[mast - reach, top - up], [mast + reach, top - up]], P.steel, 0.014));
    const anchors = block(g, S, b);
    S.lights.push({ kind: 'beacon', x: mast, y: top - 0.87, rank: b.rank });
    board(g, 'RADIO HUT', x0 + b.w / 2, top + 0.2, b.w - 0.24, 0.2, 0.021, true);
    S.buzz = { x: x0 + 0.12, y: top + 0.2, w: b.w - 0.24, h: 0.2 };
    const wx = x0 + 0.12, ww = 1.0, wy = -0.39, wh = 0.29;
    g.fillStyle = P.trim; g.fillRect(wx - 0.018, wy - 0.018, ww + 0.036, wh + 0.036);
    g.fillStyle = P.pane; g.fillRect(wx, wy, ww, wh);
    for (let i = 0; i < 3; i++) {
      const tx = wx + 0.06 + i * 0.31, ty = wy + 0.05;
      g.fillStyle = P.brick; g.fillRect(tx, ty, 0.26, 0.2);
      g.fillStyle = P.trim; g.fillRect(tx + 0.2, ty + 0.03, 0.04, 0.14);
      S.lights.push({ kind: 'screen', x: tx + 0.025, y: ty + 0.03, w: 0.16, h: 0.14, rank: b.rank });
    }
    g.fillStyle = P.snow; g.fillRect(wx - 0.035, wy + wh + 0.016, ww + 0.07, 0.028);
    glass(g, x1 - 0.36, -0.36, 0.2, 0.5);
    g.fillStyle = P.trim; g.fillRect(x1 - 0.36, -0.2, 0.2, 0.016);
    return anchors;
  }

  // The cinema: a stepped front and a sign that says what is showing, which is always the color.
  function cinema(g, S, b) {
    const x0 = b.x, x1 = b.x + b.w, top = -b.h, mid = b.x + b.w / 2;
    g.fillStyle = b.wall; g.fillRect(mid - 0.38, top - 0.24, 0.76, 0.3);
    g.fillStyle = P.eave; g.fillRect(mid - 0.41, top - 0.29, 0.82, 0.06);
    g.fillStyle = P.snow; g.fillRect(mid - 0.43, top - 0.34, 0.86, 0.055);
    const anchors = block(g, S, b);
    for (let i = 0; i < 5; i++) { g.fillStyle = P.brick; g.fillRect(x0 + b.w * (0.14 + i * 0.18) - 0.02, top + 0.2, 0.04, 0.2); }
    const bw = b.w - 0.16, by = -0.74, bh = 0.36;
    g.fillStyle = P.trim; g.fillRect(mid - bw / 2, by, bw, bh);
    g.strokeStyle = P.wire; g.lineWidth = 0.014; g.strokeRect(mid - bw / 2, by, bw, bh);
    const p = words(g, 'NOW SHOWING', mid, by + 0.04, 0.0165, bw - 0.12, P.lit[1]);
    S.lights.push({ kind: 'sign', x: mid, y: by + 0.2, p, room: bw - 0.12, rank: b.rank });
    hang(S, [[mid - bw / 2, by + bh + 0.012], [mid + bw / 2, by + bh + 0.012]], 0.09, b.rank, 0.75, 'chase');
    glass(g, mid - 0.2, -0.26, 0.17, 0.4); glass(g, mid + 0.03, -0.26, 0.17, 0.4);
    [x0 + 0.1, x1 - 0.31].forEach((px) => {
      g.fillStyle = P.eave; g.fillRect(px, -0.3, 0.21, 0.25);
      g.fillStyle = P.steel; g.fillRect(px + 0.025, -0.275, 0.16, 0.2);
      g.fillStyle = P.snowShade; g.fillRect(px + 0.05, -0.25, 0.11, 0.07);
    });
    return anchors;
  }

  // The pixel building: its upper windows are an 8 by 8 display, like the LED matrix a CheerLights maker builds.
  function pixelBuilding(g, S, b) {
    const x0 = b.x, top = -b.h, mid = b.x + b.w / 2;
    g.fillStyle = P.brick; g.fillRect(x0 + 0.14, top - 0.21, 0.26, 0.16);
    g.fillStyle = P.snow; g.fillRect(x0 + 0.12, top - 0.25, 0.3, 0.045);
    const anchors = block(g, S, b);
    const pitch = 0.105, cell = 0.078, gx = mid - (7 * pitch + cell) / 2, gy = top + 0.2;
    g.fillStyle = P.pane;
    for (let row = 0; row < 8; row++) for (let col = 0; col < 8; col++) g.fillRect(gx + col * pitch, gy + row * pitch, cell, cell);
    S.lights.push({ kind: 'matrix', x: gx, y: gy, pitch, cell, rank: b.rank });
    g.fillStyle = P.eave; g.fillRect(x0 + 0.08, -0.5, b.w - 0.16, 0.045);
    line(g, [[x0 + 0.09, -0.51], [x0 + b.w - 0.09, -0.51]], P.snow, 0.026);
    glass(g, mid - 0.09, -0.3, 0.18, 0.44);
    windowAt(g, S, b.r, x0 + 0.1, -0.33, 0.15, 0.2, true);
    windowAt(g, S, b.r, x0 + b.w - 0.25, -0.33, 0.15, 0.2, true);
    return anchors;
  }

  // The lo-fi cafe: a striped awning, a warm window, and music drifting out of the door.
  function cafe(g, S, b) {
    return gable(g, S, b, (x0, x1, eave) => {
      const mid = (x0 + x1) / 2;
      board(g, 'LOFI CAFE', mid, eave + 0.13, b.w - 0.34, 0.15, 0.0165, false);
      const ay = eave + 0.33, stripes = 9, aw = b.w + 0.08;
      for (let i = 0; i < stripes; i++) {
        g.fillStyle = i % 2 ? P.brick : P.snowShade;
        g.fillRect(x0 - 0.04 + (aw * i) / stripes, ay, aw / stripes + 0.002, 0.085);
      }
      line(g, [[x0 - 0.04, ay - 0.01], [x1 + 0.04, ay - 0.01]], P.snow, 0.028);
      windowAt(g, S, b.r, x0 + 0.1, -0.31, 0.5, 0.21, true);
      glass(g, x1 - 0.3, -0.3, 0.18, 0.44);
      S.notes = { x: x1 - 0.06, y: -0.5 };
    });
  }

  // The bookshop: a window full of spines.
  function books(g, S, b) {
    return gable(g, S, b, (x0, x1, eave) => {
      board(g, 'BOOKS', (x0 + x1) / 2, eave + 0.12, 0.46, 0.15, 0.018, false);
      const wx = x0 + 0.09, ww = 0.46, wy = -0.36, wh = 0.27, r = b.r;
      glass(g, wx, wy, ww, wh, P.lit[1]);
      for (let x = wx + 0.02; x < wx + ww - 0.04; ) {
        const w = 0.022 + r() * 0.02, h = 0.1 + r() * 0.08;
        g.fillStyle = P.spines[Math.floor(r() * P.spines.length)];
        g.fillRect(x, wy + wh - h, w, h);
        x += w + 0.006;
      }
      g.fillStyle = P.snow; g.fillRect(wx - 0.035, wy + wh + 0.016, ww + 0.07, 0.028);
      door(g, r, x1 - 0.27, 0.16, 0.3);
    });
  }

  // The makerspace: a roll-up door left open a hand, a dish on the roof, and someone welding at the window.
  function maker(g, S, b) {
    const dish = b.x + b.w * 0.78, roof = -b.h - b.rh;
    line(g, [[dish, roof + 0.05], [dish, roof - 0.12]], P.steel, 0.018);
    g.fillStyle = P.steel; g.beginPath(); g.arc(dish + 0.02, roof - 0.16, 0.1, Math.PI * 0.15, Math.PI * 1.15); g.fill();
    return sideRoof(g, S, b, b.x, b.w, b.h, b.rh, b.rank, (x0, x1, eave) => {
      board(g, 'MAKERSPACE', (x0 + x1) / 2, eave + 0.22, 0.98, 0.15, 0.0165, false);
      const gx = x0 + 0.14, gw = 0.58, gh = 0.34;
      g.fillStyle = P.trim; g.fillRect(gx - 0.02, -gh - 0.02, gw + 0.04, gh + 0.3);
      g.fillStyle = P.lit[0]; g.fillRect(gx, -gh, gw, gh + 0.2);
      g.fillStyle = P.brick; g.fillRect(gx, -gh, gw, gh - 0.07);
      for (let i = 1; i < 5; i++) { g.fillStyle = P.eave; g.fillRect(gx, -gh + i * 0.054, gw, 0.012); }
      const wx = x1 - 0.52, wy = -0.34;
      glass(g, wx, wy, 0.34, 0.2, P.pane);
      g.fillStyle = P.snow; g.fillRect(wx - 0.035, wy + 0.216, 0.41, 0.028);
      S.sparks = { x: wx, y: wy, w: 0.34, h: 0.2 };
    });
  }

  // The town hall: a long roof and a clock tower. The clock keeps the visitor's own time.
  function hall(g, S, b) {
    const tw = 0.4, th = 1.28, tx = b.x, mid = tx + tw / 2;
    const anchors = sideRoof(g, S, b, b.x + tw - 0.02, b.w - tw + 0.02, b.h, b.rh, b.rank);
    g.fillStyle = P.walls[4]; g.fillRect(tx, -th, tw, th + 0.5);
    g.fillStyle = P.snow; tri(g, tx - 0.05, -th, mid, -th - 0.62, tx + tw + 0.05, -th);
    g.fillStyle = P.snowShade; tri(g, mid, -th, mid, -th - 0.62, tx + tw + 0.05, -th);
    g.fillStyle = P.eave; g.fillRect(tx - 0.05, -th, tw + 0.1, 0.045);
    g.fillStyle = P.trim; g.beginPath(); g.arc(mid, -th + 0.24, 0.125, 0, TAU); g.fill();
    S.clock = { x: mid, y: -th + 0.24, r: 0.1 };
    words(g, '2011', mid, -th + 0.42, 0.014, tw - 0.06, P.lit[1]);          // the year CheerLights began
    windowAt(g, S, b.r, mid - 0.06, -0.62, 0.12, 0.2);
    hang(S, [[tx - 0.05, -th + 0.085], [tx + tw + 0.05, -th + 0.085]], 0.13, b.rank);
    return { left: [tx - 0.05, -th + 0.5], right: anchors.right };
  }

  // One side of the street, outward from the square, as far as the picture is wide. The town's own buildings stand
  // at fixed places with homes between them, so a narrow picture shows the nearest and a wide one shows them all.
  const PLACES = {
    left: { 1: 'hall', 3: 'cinema', 5: 'pixel', 7: 'books' },
    right: { 1: 'radio', 3: 'cafe', 5: 'maker' },
  };
  const SIZES = {
    hall: { w: 1.42, h: 0.62, rh: 0.36, fx: 'breathe', show: { uplight: true } },
    radio: { w: 1.62, h: 0.9, rh: 0, wall: '#1C3050', fx: 'steady', show: {} },
    cinema: { w: 1.5, h: 1.14, rh: 0, wall: '#2B2749', fx: 'chase', show: { uplight: true } },
    pixel: { w: 1.08, h: 1.7, rh: 0, wall: '#19294B', fx: 'breathe', show: {} },
    cafe: { w: 1.06, h: 0.78, rh: 0.5, wall: '#322B52', fx: 'twinkle', show: { candles: true } },
    books: { w: 0.94, h: 0.74, rh: 0.5, wall: '#252D57', fx: 'steady', show: { bushes: true } },
    maker: { w: 1.5, h: 0.8, rh: 0.3, wall: '#1B2444', fx: 'sparkle', show: {} },
  };
  // The effects a display can run, after the CheerLights firmware's own, and the symbols a home can hang in LEDs:
  // snowflake, star, tree, bell, gift, heart, ornament, Christmas light.
  const EFFECTS = ['twinkle', 'steady', 'breathe', 'sparkle', 'chase'];
  const ORNAMENTS = [0x2744, 0x2605, 0x1F384, 0x1F514, 0x1F381, 0x2665, 0xE003, 0xE000];
  // In winter the tree, the bell and the gift become a snowflake, a star and a heart (the same draws, other symbols).
  const WINTER_ORNAMENT = { 0x1F384: 0x2744, 0x1F514: 0x2605, 0x1F381: 0x2665 };
  function street(dir, half, season) {
    const out = [], places = dir > 0 ? PLACES.right : PLACES.left;
    let cursor = 1.0;
    for (let i = 0; cursor < half; i++) {
      const r = rng((dir > 0 ? 100 : 500) + i * 3);
      const pick = r();
      let kind = pick < 0.5 ? 'gable' : pick < 0.8 ? 'side' : 'shop';
      if (i === 0) kind = 'gable';                    // a home on each side of the square
      if (places[i]) kind = places[i];
      const b = { kind, r, rank: i + 1, wall: P.walls[Math.floor(r() * P.walls.length)] };
      if (kind === 'gable') { b.w = 0.7 + r() * 0.3; b.h = 0.5 + r() * 0.62; b.rh = b.w * (0.45 + r() * 0.2); }
      else if (kind === 'side') { b.w = 0.95 + r() * 0.4; b.h = 0.5 + r() * 0.36; b.rh = 0.3 + r() * 0.12; }
      else if (kind === 'shop') { b.w = 0.9 + r() * 0.3; b.h = 0.74 + r() * 0.24; b.rh = 0; }
      else Object.assign(b, SIZES[kind]);
      b.hp = r() * TAU;
      if (!b.show) {
        // A home's own display. Each draw is taken whether it is used or not, so one home's choice never moves another's.
        const draws = [r(), r(), r(), r(), r(), r()], home = kind !== 'shop';
        b.fx = EFFECTS[Math.floor(draws[0] * EFFECTS.length)];
        b.show = {
          icicles: kind === 'side' && draws[1] < 0.5,
          ornament: kind === 'gable' && draws[1] < 0.5 ? ORNAMENTS[Math.floor(draws[2] * ORNAMENTS.length)] : 0,
          candles: home && draws[3] < 0.35,
          uplight: draws[4] < 0.3,
          bushes: home && draws[5] < 0.45,
        };
      }
      if (i === 0) {                                  // the two homes on the square
        b.show = dir > 0 ? { ornament: 0x2744, bushes: true } : { ornament: 0x2605, candles: true };
        b.rh = Math.max(b.rh, 0.5);
      }
      if (season === 'winter' && WINTER_ORNAMENT[b.show.ornament]) b.show.ornament = WINTER_ORNAMENT[b.show.ornament];
      if (dir > 0 && i === 0) b.number = '1417';
      const gap = 0.12 + r() * 0.26;
      b.gap = gap;
      b.x = dir > 0 ? cursor : -(cursor + b.w);
      b.gapTree = r() < 0.6 ? 0.55 + r() * 0.5 : 0;        // a pine behind the gap on the far side of this house
      out.push(b);
      cursor += b.w + gap;
    }
    return out;
  }
  const BUILD = { gable, shop, hall, radio, cinema, pixel: pixelBuilding, cafe, books, maker,
    side: (g, S, b) => sideRoof(g, S, b, b.x, b.w, b.h, b.rh, b.rank) };

  const TOWER = -1.5;                // where the radio tower stands on the far hills
  const railY = (x) => farHill(x) - 0.012;

  // The whole still picture, in two layers (far snow falls between them), and everything that moves or lights up.
  function compose(width, height, ratio, zoom, season) {
    const winter = season === 'winter';
    // The town takes the lower half of a tall picture and leaves the sky calm; a short banner has no sky to spare,
    // so there the town grows to fill it.
    const u = Math.min(Math.max(height * 0.24, Math.min(34, height * 0.4)), width / 6) * zoom;
    const cx = width / 2, ground = height - 0.34 * u, half = cx / u + 0.5;
    const S = { u, cx, ground, width, height, half, lights: [], windows: [], chimneys: [], clock: null, notes: null, sparks: null,
      buzz: null, fx: 'twinkle', hp: 0, rank: 0, show: {} };       // fx, hp, rank, show: the building being drawn
    const layer = () => {
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(width * ratio)); c.height = Math.max(1, Math.round(height * ratio));
      const g = c.getContext('2d');
      g.setTransform(ratio * u, 0, 0, ratio * u, ratio * cx, ratio * ground);
      return { c, g };
    };

    // Far layer: sky, two ranges of hills, the radio tower on the far range, and a few farms on the near one.
    const far = layer();
    far.g.fillStyle = P.sky; far.g.fillRect(-half - 1, -ground / u - 1, 2 * half + 2, height / u + 2);
    ridge(far.g, half + 1, farHill, P.hillFar);
    const foot = farHill(TOWER) + 0.04, tip = foot - 0.56;
    [-1, 1].forEach((side) => line(far.g, [[TOWER + side * 0.09, foot], [TOWER, tip + 0.1]], P.steel, 0.016));
    [0.14, 0.27, 0.38].forEach((up) => {
      const reach = 0.09 * (1 - up / 0.46);
      line(far.g, [[TOWER - reach, foot - up], [TOWER + reach, foot - up]], P.steel, 0.012);
    });
    line(far.g, [[TOWER, tip + 0.1], [TOWER, tip]], P.steel, 0.014);
    S.tower = { x: TOWER, y: tip - 0.02 };
    S.lights.push({ kind: 'beacon', far: true, x: TOWER, y: tip - 0.02, rank: 0 });
    ridge(far.g, half + 1, midHill, P.hillMid);
    for (let k = -Math.ceil(half / 1.7); k <= Math.ceil(half / 1.7); k++) {
      const r = rng(900 + k * 5), x = k * 1.7 + (r() - 0.5) * 0.9, y = midHill(x) + 0.03, g = far.g;
      if (r() < 0.55) {
        g.fillStyle = P.distant; g.fillRect(x, y - 0.1, 0.18, 0.12);
        line(g, [[x - 0.02, y - 0.1], [x + 0.09, y - 0.18], [x + 0.2, y - 0.1]], P.snowShade, 0.028);
        g.fillStyle = P.lit[0]; g.fillRect(x + 0.06, y - 0.07, 0.05, 0.045);
      }
      for (let n = 0, count = 1 + Math.floor(r() * 3); n < count; n++) {
        const px = x + 0.35 + n * 0.13 + r() * 0.05, ph = 0.16 + r() * 0.12, py = midHill(px) + 0.03;
        g.fillStyle = P.distant; tri(g, px - ph * 0.3, py, px, py - ph, px + ph * 0.3, py);
      }
    }
    S.skyline = ground + (farHill(0) - 0.3) * u;         // stars stay above this

    // Near layer: pines between the houses, the wires, the houses, the tree, and the snow in front. The houses are
    // drawn on a sheet of their own first, because the wires need to know where each roof ends and run behind it.
    const near = layer(), g = near.g, town = layer();
    const rows = [street(-1, half, season), street(1, half, season)];
    rows.forEach((row, side) => row.forEach((b) => {
      S.fx = b.fx; S.hp = b.hp; S.rank = b.rank; S.show = b.show;
      b.anchors = BUILD[b.kind](town.g, S, b);
      if (b.show.uplight) {
        // Colored light washing up the wall from the ground, one lamp every half unit or so.
        const walls = b.kind === 'hall' ? [[b.x, -1.28, 0.4, 1.28], [b.x + 0.4, -b.h, b.w - 0.4, b.h]] : [[b.x, -b.h, b.w, b.h]];
        walls.forEach(([wx, wy, ww, wh]) => {
          for (let k = 0, n = Math.max(1, Math.round(ww / 0.5)); k < n; k++) {
            const x = wx + (ww * (k + 0.5)) / n;
            S.lights.push({ kind: 'uplight', x, y: 0, w: (ww / n) * 1.3, h: wh * 0.95, wall: [wx, wy, ww], rank: b.rank, fx: 'breathe', hp: b.hp });
          }
        });
      }
      if (b.gapTree) pine(g, side ? b.x + b.w + 0.2 : b.x - 0.2, 0.1, b.gapTree, 3);
    }));
    // The wires: house to house along each side, and from the two houses on the square up to the tree.
    S.fx = 'twinkle'; S.hp = 0; S.show = {};
    rows.forEach((row, side) => {
      const dir = side ? 1 : -1;
      row.forEach((b, i) => {
        const inner = dir > 0 ? b.anchors.left : b.anchors.right;
        const from = i === 0 ? (winter ? [dir * 0.03, -1.62] : [dir * 0.2, -1.38]) : (dir > 0 ? row[i - 1].anchors.right : row[i - 1].anchors.left);
        const wire = swag(from, inner, i === 0 ? 0.16 : 0.05 + Math.abs(inner[0] - from[0]) * 0.28);
        line(g, wire, P.wire, 0.014);
        hang(S, wire.map(([x, y]) => [x, y + 0.035]), 0.13, i === 0 ? 0 : b.rank - 1);
      });
    });
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(town.c, 0, 0); g.restore();

    // Street lamps in every other gap between the houses. In this town the lamps follow the color too.
    rows.forEach((row, side) => row.forEach((b, i) => {
      if (i % 2 === 0 || b.gap < 0.16) return;
      const x = side ? b.x + b.w + b.gap / 2 : b.x - b.gap / 2;
      line(g, [[x, 0.2], [x, -0.6]], P.steel, 0.024);
      g.fillStyle = P.trim; quad(g, x - 0.05, -0.6, x + 0.05, -0.6, x + 0.035, -0.74, x - 0.035, -0.74);
      g.fillStyle = P.snow; g.fillRect(x - 0.055, -0.775, 0.11, 0.04);
      S.lights.push({ kind: 'lamp', x, y: -0.67, rank: b.rank, fx: 'steady' });
    }));

    // The rink in the square: ice inside a rim of snow, a pole in the middle, and strings of lights fanning down
    // from its top to posts around the ice. The lights twinkle. A new color starts at the top of the pole. It is
    // drawn over the snow the town stands in, so the whole of the ice shows and the skaters stay on it.
    function rink() {
      S.fx = 'twinkle';
      const RX = 0.6, RY = 0.13, RYC = -0.02;
      g.fillStyle = P.snowShade; g.beginPath(); g.ellipse(0, RYC + 0.01, RX + 0.06, RY + 0.035, 0, 0, TAU); g.fill();
      g.fillStyle = '#5F78B8'; g.beginPath(); g.ellipse(0, RYC, RX, RY, 0, 0, TAU); g.fill();
      g.fillStyle = '#7D96D2'; g.beginPath(); g.ellipse(-0.1, RYC - 0.03, RX * 0.8, RY * 0.55, 0, 0, TAU); g.fill();
      [[-0.5, -0.05, 0.26], [0.18, -0.01, 0.34], [0.55, -0.06, 0.18]].forEach(([x, y, w]) => line(g, [[x, y], [x + w, y - 0.012]], '#A9BCE8', 0.008));
      // The pole, the posts, their caps and the strings are kept as well as drawn: each frame draws them again over
      // the skaters on the far side of the ice, who pass behind them.
      const top = [0, -1.62], over = [[[[0, RYC], top], P.steel, 0.03]], caps = [];
      const posts = [-0.6, -0.4, -0.2, 0.2, 0.4, 0.6];
      posts.forEach((x) => {
        const y = RYC + Math.sqrt(Math.max(0, 1 - (x / RX) ** 2)) * RY * (x === 0 ? 1 : 0.2) - 0.02;
        const string = swag(top, [x, y - 0.33], 0.1 + Math.abs(x) * 0.05);
        over.push([[[x, y + 0.03], [x, y - 0.34]], P.steel, 0.02], [string, P.wire, 0.01]);
        caps.push([x - 0.025, y - 0.36, 0.05, 0.02]);
        hang(S, string.map(([sx, sy]) => [sx, sy + 0.03]), 0.12, 0);
      });
      over.forEach(([points, color, width]) => line(g, points, color, width));
      g.fillStyle = P.snow; caps.forEach(([x, y, w, h]) => g.fillRect(x, y, w, h));
      g.beginPath(); g.arc(0, -1.64, 0.04, 0, TAU); g.fill();
      S.star = { x: 0, y: -1.64, r: 0 };
      S.rink = { rx: RX * 0.82, ry: RY * 0.62, y: RYC - 0.01, over, caps };
      // the skaters: where each is on its lap of the rink, how fast, and its own size
      S.skaters = [{ at: 0, speed: 0.11, size: 1.25 }, { at: 0.37, speed: 0.09, size: 1.05 }, { at: 0.66, speed: 0.13, size: 1.15 }];
      // a sled down the near hill now and then
      S.sled = { x0: 2.4, x1: 3.5 };
    }
    if (!winter) {
      // The tree's lights sparkle.
      S.fx = 'sparkle';

      // The tree in the square, its garlands, and its star.
      const boughs = pine(g, 0, 0.12, 2.1, 4);
      boughs.forEach((bough, i) => {
        const y = bough.bottom - 0.1 - i * 0.02, reach = bough.reach * 0.74;
        const garland = swag([-reach, y - 0.14], [reach * 0.94, y - 0.05], 0.07);
        line(g, garland, P.pineShade, 0.012);
        hang(S, garland, 0.115, 0);
      });
      S.star = { x: 0, y: 0.12 - 2.1 - 0.06, r: 0.13 };
    }

    // The monument on the square: the CheerLights bulb on a block of stone.
    const mx = winter ? -0.82 : -0.74;
    g.fillStyle = P.brick; g.fillRect(mx - 0.15, -0.16, 0.3, 0.4);
    g.fillStyle = P.eave; g.fillRect(mx - 0.15, -0.05, 0.3, 0.02);
    g.fillStyle = P.snow; g.fillRect(mx - 0.17, -0.19, 0.34, 0.045);
    S.lights.push({ kind: 'giant', x: mx, y: -0.19, rank: 0 });

    // The snow the town stands in, a snowman on the square, and a nearer drift along the bottom edge.
    ridge(g, half + 1, (x) => drift(x) - 0.03, P.snow);
    if (winter) rink();
    const sx = winter ? 0.84 : 0.72, sy = drift(sx);
    g.fillStyle = P.snowShade; g.beginPath(); g.ellipse(sx + 0.03, sy + 0.01, 0.13, 0.03, 0, 0, TAU); g.fill();
    g.fillStyle = P.snowFront;
    [[0, -0.07, 0.095], [0, -0.2, 0.07], [0, -0.3, 0.05]].forEach(([dx, dy, r]) => { g.beginPath(); g.arc(sx + dx, sy + dy, r, 0, TAU); g.fill(); });
    g.fillStyle = P.trim; g.fillRect(sx - 0.05, sy - 0.355, 0.1, 0.018); g.fillRect(sx - 0.032, sy - 0.42, 0.064, 0.07);
    [[-0.018, -0.31], [0.018, -0.31], [0, -0.21], [0, -0.17]].forEach(([dx, dy]) => {
      g.beginPath(); g.arc(sx + dx, sy + dy, 0.008, 0, TAU); g.fill();
    });
    // Bushes with lights in them in front of some homes, and gifts under the tree that glow in the color.
    rows.forEach((row) => row.forEach((b) => {
      if (!b.show.bushes) return;
      [b.x + 0.1, b.x + b.w - 0.1].forEach((x, n) => {
        const y = drift(x) - 0.01, r = rng(Math.round(x * 311) + n);
        g.fillStyle = P.pine; g.beginPath(); g.ellipse(x, y, 0.13, 0.115, 0, Math.PI, TAU); g.fill();
        g.fillStyle = P.snow; g.beginPath(); g.ellipse(x - 0.02, y - 0.095, 0.075, 0.028, 0, 0, TAU); g.fill();
        for (let k = 0; k < 8; k++) {
          const turn = Math.PI * (1.1 + 0.8 * r()), reach = 0.3 + 0.55 * r();
          const lx = x + Math.cos(turn) * 0.13 * reach, ly = y + Math.sin(turn) * 0.105 * reach - 0.01;
          S.lights.push({ x: lx, y: ly, rank: b.rank, size: 0.5, dot: true, fx: 'sparkle', hp: b.hp });
        }
      });
    }));
    if (!winter) [[-0.36, 0.13, 0.12], [0.26, 0.15, 0.13], [0.45, 0.11, 0.1]].forEach(([x, w, h], n) => {
      S.lights.push({ kind: 'gift', x, y: drift(x + w / 2) + 0.03 - h, w, h, rank: 0, fx: 'breathe', hp: n * 2.1 });
    });
    ridge(g, half + 1, frontDrift, P.snowFront);

    // Each light knows how long a new color takes to reach it: the radio tower has it first, then it runs down the
    // tree and out along the street.
    for (const b of S.lights) {
      const r = rng(Math.round(b.x * 977 + b.y * 3331));
      b.delay = b.far ? 0 : LEAD + (b.rank === 0 && Math.abs(b.x) < (winter ? 0.95 : 0.75) ? (b.y - S.star.y) * 0.16 : 0.34 + Math.abs(b.x) * 0.16);
      b.phase = r() * TAU; b.speed = 0.7 + r() * 1.3;
      b.color = null; b.next = null; b.at = 0; b.pop = -10;
    }
    S.lights.forEach((b, id) => { b.id = id; });
    S.far = far.c; S.near = near.c;
    return S;
  }

  // How bright a light is at time t, by the effect its display runs.
  function levelOf(b, t) {
    if (b.fx === 'steady') return 0.95;
    if (b.fx === 'breathe') return 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 1.2 + b.hp));
    if (b.fx === 'chase') return 0.3 + 0.7 * Math.max(0, Math.sin(t * 3.2 - b.i * 0.75 + b.hp)) ** 2;
    if (b.fx === 'sparkle') return 0.72;
    return 0.8 + 0.2 * Math.sin(t * b.speed + b.phase);
  }
  // A repeatable coin toss for light `id` in time slot `slot`: the sparkle effect lights a few bulbs white each slot.
  const toss = (slot, id) => ((Math.imul(slot, 73856093) ^ Math.imul(id + 7, 19349663)) >>> 0) % 1009 / 1009;

  // What the pixel building shows at time t: the CheerLights bulb, words running through, a tree, more words.
  function matrixFrame(t, name, plain) {
    const centered = (code) => {
      const columns = glyph(code), pad = Math.floor((8 - columns.length) / 2), out = new Array(8).fill(0);
      columns.forEach((bits, i) => { if (i + pad < 8) out[i + pad] = bits; });
      return out;
    };
    if (plain || !FONT) return centered(0xE005);
    const slide = (columns, offset) => Array.from({ length: 8 }, (_, i) => columns[Math.floor(offset) - 8 + i] || 0);
    const lines = ['CHEERLIGHTS IS ' + name.toUpperCase(), 'WE ARE ALL CONNECTED'].map(columnsOf);
    const hold = 5, speed = 10, first = (lines[0].length + 8) / speed, second = (lines[1].length + 8) / speed;
    let at = t % (2 * hold + first + second);
    if (at < hold) return centered(0xE005);
    at -= hold;
    if (at < first) return slide(lines[0], at * speed);
    at -= first;
    if (at < hold) return centered(0x1F384);
    return slide(lines[1], (at - hold) * speed);
  }

  // Soft glows, drawn once per color and stamped behind each bulb.
  const glows = new Map();
  function glow(color) {
    if (!glows.has(color)) {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const g = c.getContext('2d'), fade = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      fade.addColorStop(0, color + 'B0'); fade.addColorStop(0.3, color + '48'); fade.addColorStop(1, color + '00');
      g.fillStyle = fade; g.fillRect(0, 0, 64, 64);
      glows.set(color, c);
    }
    return glows.get(color);
  }

  // Puts the village in an element, which needs a height of its own. Options: history (each house holds an earlier
  // color), color (hold one color and do not follow the live one), zoom (1 fits the town to the element's height).
  function mount(target, options) {
    const opt = Object.assign({ history: false, color: null, zoom: 1, onColor: null, season: 'holiday' }, options);
    const winter = opt.season === 'winter';
    const canvas = document.createElement('canvas');
    canvas.style.cssText = 'display:block;width:100%;height:100%';
    canvas.setAttribute('role', 'img');
    target.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');

    let S = null, ratio = 1, flakes = [], stars = [];
    let colors = [opt.color && CL.LIT[opt.color] ? opt.color : WAITING];    // newest first; without history only [0] is used
    let waiting = !(opt.color && CL.LIT[opt.color]);
    let visible = true, queued = 0, gone = false, pulse = null;

    const want = (rank) => (opt.history ? colors[Math.min(rank, colors.length - 1)] : colors[0]);
    const label = () => {
      const name = CL.displayName(colors[0]);
      const center = winter ? 'over the skating rink in the square' : 'on the tree in the square';
      canvas.setAttribute('aria-label', 'A snowy village at night. ' + (waiting
        ? `Strings of lights hang on every house and ${center}.`
        : opt.history
          ? `The lights ${center} are ${name}, the CheerLights color right now, and each house farther out shows the color before it.`
          : `The lights on every house and ${center} are ${name}, the CheerLights color right now.`));
    };

    function fit() {
      const width = target.clientWidth, height = target.clientHeight;
      if (!width || !height) { S = null; return; }
      ratio = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
      S = compose(width, height, ratio, opt.zoom, opt.season);
      for (const b of S.lights) b.color = want(b.rank);
      const r = rng(4242), u = S.u;
      stars = [];
      for (let i = 0, n = Math.min(160, Math.round((width * Math.max(0, S.skyline)) / 5200)); i < n; i++) {
        stars.push({ x: r() * width, y: r() * S.skyline, r: 0.5 + r() * 0.9, phase: r() * TAU, speed: 0.4 + r() * 1.2 });
      }
      flakes = [];
      for (let i = 0, n = Math.min(320, Math.round((width * height) / (u * u) * 2.6)); i < n; i++) {
        const close = r() < 0.4;
        flakes.push({ close, x: r(), y: r(), r: Math.max(0.8, u * (close ? 0.02 + r() * 0.014 : 0.01 + r() * 0.01)),
          fall: u * (close ? 0.5 + r() * 0.25 : 0.24 + r() * 0.16), sway: u * (0.08 + r() * 0.14), phase: r() * TAU, speed: 0.3 + r() * 0.5 });
      }
    }

    function snow(t, close) {
      const { width, height } = S;
      ctx.fillStyle = P.snowFront;
      for (const f of flakes) {
        if (f.close !== close) continue;
        const y = ((f.y * height + t * f.fall) % (height + 8)) - 4;
        const x = (((f.x * width + Math.sin(t * f.speed + f.phase) * f.sway + t * f.fall * 0.18) % width) + width) % width;
        ctx.globalAlpha = close ? 0.92 : 0.5;
        ctx.beginPath(); ctx.arc(x, y, f.r, 0, TAU); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // The glow behind a light.
    function halo(b, t, still, base) {
      const stamp = glow(CL.LIT[b.color]);
      if (b.kind === 'beacon') {
        b.on = still || ((t * 0.7 + b.phase) % 1) < 0.5;
        ctx.globalAlpha = Math.min(1, (b.on ? 0.85 : 0.2) + b.flash * 0.5);
        ctx.drawImage(stamp, b.x - 0.24, b.y - 0.24, 0.48, 0.48);
      } else if (b.kind === 'screen') {
        ctx.globalAlpha = 0.4;
        ctx.drawImage(stamp, b.x + b.w / 2 - b.w * 1.3, b.y + b.h / 2 - b.w * 1.3, b.w * 2.6, b.w * 2.6);
      } else if (b.kind === 'giant') {
        ctx.globalAlpha = Math.min(1, 0.6 * b.level + 0.4 * b.flash);
        ctx.drawImage(stamp, b.x - 0.65, b.y - 0.95, 1.3, 1.3);
      } else if (b.kind === 'lamp') {
        ctx.globalAlpha = 0.16; ctx.drawImage(stamp, b.x - 0.55, -0.06, 1.1, 0.3);          // its pool on the snow
        ctx.globalAlpha = Math.min(1, 0.8 + b.flash * 0.2); ctx.drawImage(stamp, b.x - 0.3, b.y - 0.3, 0.6, 0.6);
      } else if (b.kind === 'candle') {
        b.flick = still ? 1 : 0.72 + 0.28 * Math.sin(t * 11 + b.phase) * Math.sin(t * 7.3 + b.phase * 2);
        ctx.globalAlpha = 0.5 * b.flick; ctx.drawImage(stamp, b.x - 0.11, b.y - 0.13, 0.22, 0.22);
      } else if (b.kind === 'glyph') {
        ctx.globalAlpha = 0.4 * b.level; ctx.drawImage(stamp, b.x - 0.28, b.y - 0.19, 0.56, 0.56);
      } else if (b.kind === 'gift') {
        ctx.globalAlpha = 0.5 * b.level; ctx.drawImage(stamp, b.x + b.w / 2 - b.w * 1.6, b.y + b.h / 2 - b.w * 1.6, b.w * 3.2, b.w * 3.2);
      } else if (!b.kind) {
        const size = base * b.size * 8.5;
        ctx.globalAlpha = Math.min(1, 0.55 * b.level + 0.4 * b.flash);
        ctx.drawImage(stamp, b.x - size / 2, b.y + base * b.size - size / 2, size, size);
      }
    }

    // The light itself: a bulb on a string, a beacon, a television, the monument, the cinema's sign, the pixel display.
    function body(b, t, still, base) {
      const color = CL.LIT[b.color], u = S.u;
      const white = () => { if (b.flash > 0) { ctx.globalAlpha = b.flash * 0.75; ctx.fillStyle = '#FFFFFF'; ctx.fill(); } };
      ctx.globalAlpha = 1;
      if (b.kind === 'beacon') {
        ctx.globalAlpha = b.on ? 1 : 0.35; ctx.fillStyle = color;
        ctx.beginPath(); ctx.arc(b.x, b.y, Math.max(base * 1.15, 0.032), 0, TAU); ctx.fill(); white();
      } else if (b.kind === 'screen') {
        ctx.globalAlpha = still ? 1 : 0.84 + 0.16 * Math.sin(t * 9 + b.phase); ctx.fillStyle = color;
        ctx.beginPath(); ctx.rect(b.x, b.y, b.w, b.h); ctx.fill(); white();
      } else if (b.kind === 'giant') {
        const y0 = b.y - 0.07;
        ctx.fillStyle = P.ink; ctx.fillRect(b.x - 0.065, y0 - 0.01, 0.13, 0.08);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(b.x - 0.055, y0);
        ctx.bezierCurveTo(b.x - 0.19, y0 - 0.1, b.x - 0.13, y0 - 0.37, b.x, y0 - 0.48);
        ctx.bezierCurveTo(b.x + 0.13, y0 - 0.37, b.x + 0.19, y0 - 0.1, b.x + 0.055, y0);
        ctx.closePath(); ctx.fill(); white();
        ctx.globalAlpha = 1; ctx.strokeStyle = P.ink; ctx.lineWidth = 0.022; ctx.lineJoin = 'round'; ctx.stroke();
        ctx.globalAlpha = 0.6; ctx.fillStyle = '#FFFFFF';
        ctx.beginPath(); ctx.ellipse(b.x - 0.06, y0 - 0.2, 0.018, 0.065, 0.2, 0, TAU); ctx.fill();
      } else if (b.kind === 'lamp') {
        ctx.fillStyle = color; ctx.beginPath(); ctx.arc(b.x, b.y, 0.042, 0, TAU); ctx.fill(); white();
      } else if (b.kind === 'candle') {
        ctx.globalAlpha = 0.6 + 0.4 * b.flick; ctx.fillStyle = color;
        ctx.beginPath(); ctx.ellipse(b.x, b.y - 0.02, 0.014, 0.026, 0, 0, TAU); ctx.fill(); white();
      } else if (b.kind === 'glyph') {
        const columns = glyph(b.code), x0 = b.x - (columns.length * b.p) / 2;
        ctx.globalAlpha = 0.5 + 0.5 * b.level; ctx.fillStyle = color;
        ctx.beginPath();
        columns.forEach((bits, col) => {
          for (let row = 0; row < 8; row++) {
            if (!((bits >> row) & 1)) continue;
            const px = x0 + (col + 0.5) * b.p, py = b.y + (row + 0.5) * b.p;
            ctx.moveTo(px + b.p * 0.42, py); ctx.arc(px, py, b.p * 0.42, 0, TAU);
          }
        });
        ctx.fill(); white();
      } else if (b.kind === 'gift') {
        ctx.globalAlpha = 0.55 + 0.45 * b.level; ctx.fillStyle = color;
        ctx.beginPath(); ctx.rect(b.x, b.y, b.w, b.h); ctx.fill(); white();
        ctx.globalAlpha = 0.9; ctx.fillStyle = P.snowFront;
        ctx.fillRect(b.x + b.w * 0.42, b.y, b.w * 0.16, b.h); ctx.fillRect(b.x, b.y + b.h * 0.4, b.w, b.h * 0.16);
        ctx.beginPath(); ctx.arc(b.x + b.w * 0.4, b.y - 0.012, 0.022, 0, TAU); ctx.arc(b.x + b.w * 0.6, b.y - 0.012, 0.022, 0, TAU); ctx.fill();
      } else if (b.kind === 'sign') {
        if (!waiting) words(ctx, CL.displayName(b.color).toUpperCase(), b.x, b.y, b.p, b.room, color);
      } else if (b.kind === 'matrix') {
        const frame = matrixFrame(t, CL.displayName(b.color), still || waiting);
        ctx.fillStyle = color;
        frame.forEach((bits, col) => {
          for (let row = 0; row < 8; row++) if ((bits >> row) & 1) ctx.fillRect(b.x + col * b.pitch, b.y + row * b.pitch, b.cell, b.cell);
        });
      } else {
        const r = base * b.size, lit = Math.min(1, 0.45 + 0.6 * b.level);
        if (!b.dot && base * u >= 2.4) {                 // big enough to show the bulb's shape, not just a point of light
          ctx.fillStyle = P.socket; ctx.fillRect(b.x - r * 0.5, b.y - r * 0.5, r, r * 0.9);
          ctx.globalAlpha = lit; ctx.fillStyle = color;
          ctx.beginPath();
          ctx.moveTo(b.x - r * 0.55, b.y + r * 0.3);
          ctx.bezierCurveTo(b.x - r * 1.3, b.y + r * 1.2, b.x - r * 0.75, b.y + r * 2.5, b.x, b.y + r * 3.1);
          ctx.bezierCurveTo(b.x + r * 0.75, b.y + r * 2.5, b.x + r * 1.3, b.y + r * 1.2, b.x + r * 0.55, b.y + r * 0.3);
          ctx.closePath(); ctx.fill(); white();
          if (r * u >= 3.2) {                            // the glint on the glass, as on the CheerLights bulb
            ctx.globalAlpha = 0.55; ctx.fillStyle = '#FFFFFF';
            ctx.beginPath(); ctx.ellipse(b.x - r * 0.36, b.y + r * 1.25, r * 0.16, r * 0.42, 0.25, 0, TAU); ctx.fill();
          }
        } else {
          ctx.globalAlpha = lit; ctx.fillStyle = color;
          ctx.beginPath(); ctx.arc(b.x, b.y + r, r, 0, TAU); ctx.fill(); white();
        }
      }
      ctx.globalAlpha = 1;
    }

    // The train on the far hills: it crosses the picture, is gone a while, and comes round again.
    function train(t, still) {
      const span = 2 * S.half + 4, lap = span + 14;
      const head = still ? 1.6 : ((t * 0.3) % lap) - span / 2;
      if (head - 1.5 > S.half) return;
      for (let car = 0; car < 6; car++) {
        const x = head - 0.1 - car * 0.23, y = railY(x), slope = (railY(x + 0.05) - railY(x - 0.05)) / 0.1;
        ctx.save();
        ctx.translate(x, y); ctx.rotate(Math.atan(slope));
        ctx.fillStyle = P.steel; ctx.fillRect(-0.1, -0.075, 0.2, 0.075);
        if (car === 0) {
          ctx.fillRect(-0.1, -0.115, 0.085, 0.05); ctx.fillRect(0.045, -0.105, 0.03, 0.04);
          ctx.globalAlpha = 0.8; ctx.drawImage(glow(P.lit[1]), 0.0, -0.14, 0.26, 0.2); ctx.globalAlpha = 1;
          ctx.fillStyle = P.lit[1]; ctx.fillRect(-0.085, -0.1, 0.05, 0.03); ctx.fillRect(0.085, -0.05, 0.02, 0.022);
        } else {
          ctx.fillStyle = P.lit[0];
          for (let k = 0; k < 3; k++) ctx.fillRect(-0.078 + k * 0.058, -0.058, 0.036, 0.028);
        }
        ctx.restore();
      }
    }

    // The skaters: each glides round its lap of the rink, leaning into the turn, a scarf of the color flying behind.
    // Those on the far side are drawn smaller. One call draws the far half of the laps, another the near half.
    function skaters(t, still, scarf, near) {
      const R = S.rink;
      ctx.globalAlpha = 1;
      for (const k of S.skaters) {
        const a = (k.at + (still ? 0 : t * k.speed)) * TAU;
        if ((Math.sin(a) >= 0) !== near) continue;
        const x = Math.cos(a) * R.rx, y = R.y + Math.sin(a) * R.ry, dir = -Math.sin(a) >= 0 ? 1 : -1;
        const z = k.size * (0.82 + 0.18 * (Math.sin(a) + 1) / 2), h = 0.3 * z, stride = still ? 0 : Math.sin(t * 5 + k.at * 9) * 0.04 * z;
        ctx.fillStyle = 'rgba(14,22,52,0.35)'; ctx.beginPath(); ctx.ellipse(x, y + 0.005, 0.07 * z, 0.012, 0, 0, TAU); ctx.fill();
        line(ctx, [[x, y - h * 0.4], [x - stride - 0.025 * z, y]], P.ink, 0.024 * z);          // legs
        line(ctx, [[x, y - h * 0.4], [x + stride + 0.025 * z, y]], P.ink, 0.024 * z);
        ctx.fillStyle = '#2B3A6E'; ctx.fillRect(x - 0.035 * z, y - h * 0.82, 0.07 * z, h * 0.44);   // coat
        line(ctx, [[x - 0.03 * z, y - h * 0.7], [x - 0.09 * z * dir, y - h * 0.5]], '#2B3A6E', 0.02 * z);   // an arm out for balance
        ctx.fillStyle = '#F0C6A0'; ctx.beginPath(); ctx.arc(x, y - h * 0.93, 0.03 * z, 0, TAU); ctx.fill();
        ctx.fillStyle = '#C8302E'; ctx.fillRect(x - 0.03 * z, y - h * 1.04, 0.06 * z, 0.022 * z);   // a hat
        const flap = still ? 0 : Math.sin(t * 8 + k.at * 5) * 0.012;
        line(ctx, [[x - 0.03 * z * dir, y - h * 0.82], [x - 0.11 * z * dir, y - h * 0.8 + flap], [x - 0.15 * z * dir, y - h * 0.86 - flap]], scarf, 0.022 * z);
      }
    }

    // A sled down the near hill every 14 seconds: a child on a red sled, picking up speed.
    function sled(t) {
      const k = (t % 14) / 3.2;
      if (k >= 1) return;
      const x = S.sled.x0 + (S.sled.x1 - S.sled.x0) * k * k, y = midHill(x) + 0.02;
      ctx.fillStyle = '#C8302E'; ctx.fillRect(x - 0.06, y - 0.02, 0.12, 0.02);
      ctx.fillStyle = P.ink; ctx.fillRect(x - 0.02, y - 0.07, 0.04, 0.05);
      ctx.fillStyle = '#F0C6A0'; ctx.beginPath(); ctx.arc(x, y - 0.085, 0.018, 0, TAU); ctx.fill();
      ctx.fillStyle = P.snowFront;
      for (let n = 1; n <= 3; n++) { ctx.globalAlpha = 0.5 / n; ctx.beginPath(); ctx.arc(x - n * 0.05, y - 0.005, 0.012, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = 1;
    }

    function draw(now) {
      if (!S) return;
      const still = motion.matches, t = still ? 0 : now / 1000, clock = now / 1000;
      const { u, cx, ground, width, height } = S;
      const page = () => ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const town = () => ctx.setTransform(ratio * u, 0, 0, ratio * u, ratio * cx, ratio * ground);
      const base = Math.max(0.03, 1.3 / u);

      // Each light takes its new color when the color reaches it, with a short bright pop.
      let busy = false;
      for (const b of S.lights) {
        if (b.next && clock >= b.at) { b.color = b.next; b.next = null; b.pop = still || !b.at ? -10 : clock; }
        b.level = still ? 1 : levelOf(b, t);
        b.flash = still ? 0 : Math.max(0, 1 - (clock - b.pop) / 0.45);
        if (b.next || b.flash > 0) busy = true;
        if (!still && b.fx === 'sparkle' && toss(Math.floor(t * 6 + b.phase), b.id) < 0.04) b.flash = Math.max(b.flash, 0.9);
      }

      // The far layer, and what moves on it: stars, the radio tower's beacon and its rings, the train, far snow.
      page();
      ctx.drawImage(S.far, 0, 0, width, height);
      ctx.fillStyle = P.star;
      for (const s of stars) {
        ctx.globalAlpha = still ? 0.7 : 0.45 + 0.4 * Math.sin(t * s.speed + s.phase);
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, TAU); ctx.fill();
      }
      ctx.globalAlpha = 1;
      town();
      if (pulse) {
        for (let k = 0; k < 3; k++) {
          const age = clock - pulse.at - k * 0.22;
          if (age <= 0 || age >= 1.3) continue;
          ctx.globalAlpha = (1 - age / 1.3) * 0.8; ctx.strokeStyle = CL.LIT[pulse.color]; ctx.lineWidth = 0.02;
          ctx.beginPath(); ctx.arc(S.tower.x, S.tower.y, 0.05 + age * 0.8, 0, TAU); ctx.stroke();
        }
        if (clock - pulse.at < 2) busy = true; else pulse = null;
      }
      for (const b of S.lights) if (b.far) { halo(b, t, still, base); body(b, t, still, base); }
      train(t, still);
      if (S.sled && !still) sled(t);
      page();
      snow(t, false);
      ctx.drawImage(S.near, 0, 0, width, height);

      // The near layer, in town units: light washing up the walls, windows, the clock, smoke, music, welding.
      town();
      for (const b of S.lights) {
        if (b.kind !== 'uplight') continue;
        ctx.save();
        const [wx, wy, ww] = b.wall;                 // the wall, down to where the snow lies against it
        ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + ww, wy);
        for (let k = 0; k <= 8; k++) { const x = wx + ww * (1 - k / 8); ctx.lineTo(x, drift(x) - 0.035); }
        ctx.closePath(); ctx.clip();
        ctx.globalAlpha = Math.min(1, 0.4 + 0.35 * b.level + 0.25 * b.flash);
        ctx.drawImage(glow(CL.LIT[b.color]), b.x - b.w / 2, -b.h, b.w, b.h * 2);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      for (const w of S.windows) {
        let level = 1;
        if (w.period && !still) {
          const p = (t + w.phase) % w.period, on = w.period * 0.82;
          level = Math.max(0, Math.min(1, Math.min(p, on - p) / 1.2));
        }
        if (level <= 0) continue;
        if (w.fire && !still) level *= 0.82 + 0.18 * Math.sin(t * 9 + w.phase) * Math.sin(t * 5.3 + w.phase * 1.7);
        ctx.globalAlpha = level; ctx.fillStyle = w.color;
        if (w.round) { ctx.beginPath(); ctx.arc(w.x, w.y, w.round, 0, TAU); ctx.fill(); }
        else panes(ctx, w.x, w.y, w.w, w.h, w.across);
      }
      ctx.globalAlpha = 1;
      if (S.clock) {
        const c = S.clock, date = new Date(), minutes = date.getMinutes() + date.getSeconds() / 60, hours = (date.getHours() % 12) + minutes / 60;
        ctx.fillStyle = P.lit[1]; ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, TAU); ctx.fill();
        const hand = (turn, length, width) => {
          line(ctx, [[c.x, c.y], [c.x + Math.sin(turn * TAU) * length, c.y - Math.cos(turn * TAU) * length]], P.trim, width);
        };
        hand(hours / 12, c.r * 0.5, 0.022); hand(minutes / 60, c.r * 0.78, 0.016);
      }
      ctx.fillStyle = P.smoke;
      for (const c of S.chimneys) {
        for (let k = 0; k < 5; k++) {
          const life = (((t / 7 + k / 5 + c.x * 0.37) % 1) + 1) % 1;
          ctx.globalAlpha = 0.26 * (1 - life) * Math.min(1, life * 7);
          ctx.beginPath();
          ctx.arc(c.x + life * 0.26 + Math.sin(life * 5 + c.x) * 0.025, c.y - life * 0.7, 0.03 + life * 0.06, 0, TAU);
          ctx.fill();
        }
      }
      if (S.notes && FONT) {
        const note = glyph(0x266A);
        for (let k = 0; k < 3; k++) {
          const life = (((t / 6 + k / 3) % 1) + 1) % 1;
          ctx.globalAlpha = Math.sin(Math.PI * life) * 0.9;
          pixels(ctx, note, S.notes.x + life * 0.32 + Math.sin(life * 7 + k * 2) * 0.04, S.notes.y - life * 0.62, 0.02, P.lit[1]);
        }
      }
      if (S.buzz && !still && (t % 17) > 15.6 && Math.sin(t * 15) > 0.15) {         // the old lit sign buzzes now and then
        ctx.globalAlpha = 0.4; ctx.fillStyle = P.trim; ctx.fillRect(S.buzz.x, S.buzz.y, S.buzz.w, S.buzz.h);
      }
      if (S.sparks) {
        const k = S.sparks, burst = !still && (t % 6.5) < 1.7, bright = burst && Math.sin(t * 13) > 0.1;
        ctx.globalAlpha = 0.22; ctx.fillStyle = P.lit[2]; ctx.fillRect(k.x, k.y, k.w, k.h);
        if (burst) {
          ctx.globalAlpha = bright ? 0.9 : 0.25;
          ctx.drawImage(glow(P.spark), k.x + k.w * 0.62 - 0.22, k.y + k.h * 0.62 - 0.22, 0.44, 0.44);
          ctx.fillStyle = P.spark; ctx.fillRect(k.x + k.w * 0.56, k.y + k.h * 0.5, k.w * 0.12, k.h * 0.24);
        }
      }
      ctx.globalAlpha = 1;

      // In winter, the color shining on the ice, then the skaters on the far side, behind the pole, posts and strings.
      const s = S.star, treeColor = CL.LIT[want(0)], shine = still ? 1 : 0.85 + 0.15 * Math.sin(t * 1.3);
      if (S.rink) {
        const R = S.rink;
        ctx.save(); ctx.beginPath(); ctx.ellipse(0, R.y, R.rx / 0.82, R.ry / 0.62, 0, 0, TAU); ctx.clip();
        ctx.globalAlpha = 0.42 * shine; ctx.drawImage(glow(treeColor), -0.9, R.y - 0.18, 1.8, 0.36);
        ctx.restore();
        skaters(t, still, treeColor, false);
        R.over.forEach(([points, color, width]) => line(ctx, points, color, width));
        ctx.fillStyle = P.snow; R.caps.forEach(([x, y, w, h]) => ctx.fillRect(x, y, w, h));
      }

      // The lights: every glow first, then every light, so no glow covers its neighbour.
      for (const b of S.lights) if (!b.far && b.kind !== 'uplight') halo(b, t, still, base);
      for (const b of S.lights) if (!b.far && b.kind !== 'uplight') body(b, t, still, base);

      // The skaters on the near side of the ice; otherwise the star, and the tree's light lying on the snow.
      if (S.rink) {
        skaters(t, still, treeColor, true);
        page(); snow(t, true); return busy;
      }
      ctx.globalAlpha = 0.16;
      ctx.drawImage(glow(treeColor), -1.5, -0.12, 3, 0.5);
      ctx.globalAlpha = 0.8 * shine;
      ctx.drawImage(glow(P.lit[1]), s.x - 0.42, s.y - 0.42, 0.84, 0.84);
      ctx.globalAlpha = 1; ctx.fillStyle = P.lit[1];
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const turn = (i / 10) * TAU - Math.PI / 2, reach = i % 2 ? s.r * 0.45 : s.r;
        ctx.lineTo(s.x + Math.cos(turn) * reach, s.y + Math.sin(turn) * reach);
      }
      ctx.closePath(); ctx.fill();

      page();
      snow(t, true);
      return busy;
    }

    // With motion on, the picture redraws every frame while it is on screen. With reduced motion it redraws only
    // when something changes: a new color, a new size, or the clock's minute.
    function frame(now) {
      queued = 0;
      if (gone) return;
      const busy = draw(now);
      if (visible && (!motion.matches || busy)) queued = requestAnimationFrame(frame);
    }
    const redraw = () => { if (!queued && !gone) queued = requestAnimationFrame(frame); };

    function setColor(name) {
      if (!CL.LIT[name]) return;
      const first = waiting;
      if (!first && colors[0] === name) return;
      if (first) colors = colors.slice(1);           // the warm white the town waited in is not a color in its history
      waiting = false;
      colors.unshift(name);
      colors.length = Math.min(colors.length, 60);
      label();
      if (opt.onColor) opt.onColor(name);
      if (S) {
        const clock = performance.now() / 1000, sweep = !first && !motion.matches;
        if (sweep) pulse = { at: clock, color: name };       // the radio tower rings out the new color
        for (const b of S.lights) {
          const next = want(b.rank);
          if (b.color === next && !b.next) continue;
          b.next = next; b.at = sweep ? clock + b.delay : 0;
        }
      }
      redraw();
    }

    const resize = new ResizeObserver(() => { fit(); redraw(); });
    resize.observe(target);
    const seen = new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; if (visible) redraw(); });
    seen.observe(canvas);
    const onMotion = () => redraw();
    motion.addEventListener('change', onMotion);
    const minute = setInterval(() => { if (motion.matches && visible) redraw(); }, 30000);

    label();
    fit();
    redraw();
    fontReady.then(() => { if (!gone) { fit(); redraw(); } });     // the signs, once the font is here

    let feed = null;
    if (waiting) {
      const follow = () => { if (!gone) feed = CL.live(setColor); };
      if (opt.history) {
        // The recent colors, with repeats in a row folded into one, so every house out from the tree is a change.
        CL.recent(100).then((names) => {
          const changes = names.filter((name, i) => i === 0 || name !== names[i - 1]);
          if (changes.length && waiting) {
            colors = [WAITING].concat(changes.slice(1));
            setColor(changes[0]);
          }
        }).catch(() => {}).then(follow);
      } else follow();
    }

    return {
      setColor,
      destroy() {
        gone = true;
        if (feed) feed.close();
        if (queued) cancelAnimationFrame(queued);
        clearInterval(minute);
        resize.disconnect(); seen.disconnect();
        motion.removeEventListener('change', onMotion);
        canvas.remove();
      },
    };
  }

  window.CheerLightsVillage = { mount };
})();
