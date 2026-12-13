// Shared by the CheerLights pixel widgets (pixel-string.html, marquee.html): the live color, the recent colors, the
// CheerLights Pixel font, and drawing a panel of LED dots.
(function () {
  'use strict';

  // The eleven colors as LEDs look lit, not the feed's hex values, which go dark or muddy on a screen
  // (the bands of the CheerLights bulb, and lit values chosen the same way for the other four).
  const LIT = {
    red: '#FF3B30', orange: '#FFA51A', yellow: '#FFE03A', green: '#2ED15F', cyan: '#2EF2F2', blue: '#4C7DFF',
    purple: '#B04BFF', magenta: '#FF4FE0', pink: '#FF9EC4', white: '#F2F5FF', oldlace: '#FFE2B0',
  };
  const DISPLAY = { oldlace: 'OldLace' };
  const displayName = (name) => DISPLAY[name] || name.charAt(0).toUpperCase() + name.slice(1);

  const LIVE_URL = 'https://wss.cheerlights.com';
  const HISTORY_URL = 'https://api.thingspeak.com/channels/1417/feeds.json?results=';
  const FONT_URL = 'https://cdn.jsdelivr.net/gh/cheerlights/cheerlights-pixel-font@v1.2.0/dist/cheerlights-pixel.json';

  // A page can share one CheerLights Live connection with everything on it by setting window.CheerLightsShared to
  // { subscribe(onData) }, which returns a function that unsubscribes (assets/live-share.js). live() uses that from its
  // own window or from a parent page on the same site, such as the widgets gallery, so a page full of widgets holds
  // one connection. A widget embedded on another site cannot reach its parent and opens its own.
  function sharedFeed() {
    for (const w of [window, window.parent]) {
      try {
        if (w.CheerLightsShared) return w.CheerLightsShared;
      } catch (error) {
        // a parent on another site
      }
    }
    return null;
  }

  // The current color, pushed by CheerLights Live (Server-Sent Events, which reconnect by themselves). The first
  // message is the color now; each later one is a change. Calls onColor(name) with a palette name. Returns an object
  // with close().
  function live(onColor) {
    const handle = (data) => {
      try {
        const name = String(JSON.parse(data).color || '').toLowerCase();
        if (LIT[name]) onColor(name);
      } catch (error) {
        console.error('CheerLights Live sent something unexpected', error);
      }
    };
    const hub = sharedFeed();
    if (hub) {
      const stop = hub.subscribe(handle);
      window.addEventListener('pagehide', stop);   // a widget unloaded from the gallery stops listening
      return { close: stop };
    }
    const feed = new EventSource(LIVE_URL);
    feed.onmessage = (event) => handle(event.data);
    return feed;
  }

  // The last n colors from the CheerLights feed on ThingSpeak, newest first.
  async function recent(n) {
    const response = await fetch(HISTORY_URL + n);
    const data = await response.json();
    return data.feeds.map((f) => String(f.field1 || '').trim().toLowerCase()).filter((name) => LIT[name]).reverse();
  }

  // The font: glyphs by code point, aliases resolved. Each glyph is { columns, join }, one number per column, bit 0
  // the top of 8 rows; glyphs get one dark column between them unless both join.
  async function font() {
    const data = await (await fetch(FONT_URL)).json();
    const glyphs = new Map(data.glyphs.map((g) => [g.code, g]));
    for (const [from, to] of Object.entries(data.aliases || {})) if (glyphs.has(to)) glyphs.set(Number(from), glyphs.get(to));
    return { rows: data.rows, glyphs };
  }

  // A line of text as columns of pixels; characters the font lacks are left out.
  function columns(f, text) {
    const out = [];
    let last = null;
    for (const ch of text) {
      const g = f.glyphs.get(ch.codePointAt(0));
      if (!g) continue;
      if (last && !(last.join && g.join)) out.push(0);
      out.push(...g.columns);
      last = g;
    }
    return out;
  }

  // A canvas that fills its window at the screen's own resolution; draw(ctx, width, height) runs on every resize.
  function panel(canvas, draw) {
    const ctx = canvas.getContext('2d');
    const size = { w: 0, h: 0 };
    function fit() {
      const ratio = window.devicePixelRatio || 1;
      size.w = window.innerWidth; size.h = window.innerHeight;
      canvas.width = Math.round(size.w * ratio); canvas.height = Math.round(size.h * ratio);
      canvas.style.width = size.w + 'px'; canvas.style.height = size.h + 'px';
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      draw && draw(ctx, size.w, size.h);
    }
    window.addEventListener('resize', fit);
    fit();
    return { ctx, size };
  }

  // A soft glow for each lit color, drawn once and stamped behind lit dots.
  const glowCache = new Map();
  function glow(color) {
    if (glowCache.has(color)) return glowCache.get(color);
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, color + 'AA');
    grad.addColorStop(0.35, color + '44');
    grad.addColorStop(1, color + '00');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    glowCache.set(color, c);
    return c;
  }

  // One LED: a dot of radius r at (x, y). level 0 is an unlit LED; 1 is fully lit, with its glow.
  const UNLIT = '#1E2226';
  function led(ctx, x, y, r, color, level) {
    if (level > 0.02) {
      ctx.globalAlpha = Math.min(1, level) * 0.9;
      const s = r * 5.2;
      ctx.drawImage(glow(color), x - s / 2, y - s / 2, s, s);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = UNLIT;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    if (level > 0.02) {
      ctx.globalAlpha = Math.min(1, level);
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  // Mixes two #RRGGBB colors, k from 0 (a) to 1 (b).
  function mix(a, b, k) {
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    const ch = (s) => Math.round(((pa >> s) & 255) + ((((pb >> s) & 255) - ((pa >> s) & 255)) * k));
    return '#' + ((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1).toUpperCase();
  }

  const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Every widget opens the widgets page on a click, and names the color on hover.
  const CHEERLIGHTS_URL = 'https://cheerlights.com/cheerlights-javascript-widgets/';
  function clickable() {
    document.body.addEventListener('click', () => window.open(CHEERLIGHTS_URL, '_blank'));
    return (color) => { document.body.title = `Current CheerLights color: ${color}`; };
  }

  window.CheerLightsPixel = { LIT, displayName, live, recent, font, columns, panel, led, mix, reducedMotion, clickable };
})();
