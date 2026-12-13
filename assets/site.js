// widgets.cheerlights.com: the page follows the live CheerLights color, runs the village, and turns each widget's
// options into its embed code. All of it is an addition: without it the page still shows every widget live.
"use strict";

const HOME = "https://widgets.cheerlights.com/";
const DARK_INK = "#16181d", LIGHT_INK = "#f3f1e8";
const $ = (id) => document.getElementById(id);

// WCAG relative luminance and contrast, to pick the ink that reads best on the live color.
function luminance(hex) {
  const c = hex.slice(1).match(/../g).map((h) => parseInt(h, 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

function show({ color, hex }) {
  if (!/^#[0-9a-f]{6}$/i.test(hex || "")) return;
  const root = document.documentElement.style;
  root.setProperty("--live", hex);
  root.setProperty("--live-ink", contrast(hex, DARK_INK) >= contrast(hex, LIGHT_INK) ? DARK_INK : LIGHT_INK);
  $("now").innerHTML = 'Right now, the CheerLights color is <strong></strong> <span class="hex"></span>.';
  $("now").querySelector("strong").textContent = color || hex;
  $("now").querySelector(".hex").textContent = hex;
}

// The page's one CheerLights Live connection is in live-share.js; the field listens to it like every widget does.
window.CheerLightsShared.subscribe((data) => { try { show(JSON.parse(data)); } catch { /* not JSON: ignore */ } });

// A widget's address with its options: the base flag (the matrix's ?board), pressed toggles, a picked value, and text.
function query(widget, { plain = false } = {}) {
  const parts = [];
  if (widget.dataset.base && !plain) parts.push(widget.dataset.base);
  widget.querySelectorAll('[data-flag][aria-pressed="true"]').forEach((b) => parts.push(b.dataset.flag));
  widget.querySelectorAll(".options[data-param]").forEach((group) => {
    const picked = group.querySelector('[aria-pressed="true"]');
    if (picked && picked.dataset.value) parts.push(`${group.dataset.param}=${encodeURIComponent(picked.dataset.value)}`);
  });
  widget.querySelectorAll("input[data-param]").forEach((input) => {
    const text = input.value.trim();
    if (text) parts.push(`${input.dataset.param}=${encodeURIComponent(text)}`);
  });
  return parts.length ? `?${parts.join("&")}` : "";
}

// Only quotes and angle brackets need escaping here: the options are URL-encoded, and a plain & in a src stays valid
// HTML and copies out as a working address.
const attr = (s) => s.replace(/"/g, "&quot;").replace(/</g, "&lt;");
function embedCode(widget) {
  const w = widget.dataset.w || 600, h = widget.dataset.h || 375;
  return `<iframe src="${attr(HOME + widget.dataset.path + query(widget))}" width="${w}" height="${h}"\n`
    + `  style="border:0" title="${attr(widget.dataset.title)}"></iframe>`;
}

// Copies text, or selects it for a manual copy where the clipboard is not allowed (an old browser, a file:// page).
async function copy(button, text, select, label) {
  try {
    await navigator.clipboard.writeText(text);
    button.textContent = "Copied";
  } catch {
    if (select) {
      const range = document.createRange();
      range.selectNodeContents(select);
      const sel = getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      button.textContent = "Selected";
    } else {
      window.prompt("Copy the embed code:", text);
    }
  }
  clearTimeout(button.reset);
  button.reset = setTimeout(() => { button.textContent = label; }, 2000);
}

// The village runs right in the page, the same way the mount snippet puts it in yours.
let town = null;
function mountTown() {
  if (!window.CheerLightsVillage) return;
  if (town) town.destroy();
  const history = $("village").querySelector('[data-flag="history"]').getAttribute("aria-pressed") === "true";
  town = window.CheerLightsVillage.mount($("town"), { history });
}

// Gallery previews are live widgets. Once one has been well off screen for a few seconds it is unloaded, so a long
// page does not run sixteen animations; a quick scroll past keeps it.
const frames = new Map();   // iframe -> the address it should show
const UNLOAD_AFTER_MS = 5000;
function want(iframe, src) {
  frames.set(iframe, src);
  if (iframe.dataset.shown === "1" && iframe.getAttribute("src") !== src) iframe.src = src;
}
const nearby = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    clearTimeout(target.unload);
    if (isIntersecting) {
      target.dataset.shown = "1";
      target.style.visibility = "";
      if (target.getAttribute("src") !== frames.get(target)) target.src = frames.get(target);
    } else if (target.dataset.shown === "1") {
      target.unload = setTimeout(() => {
        target.dataset.shown = "0";
        target.style.visibility = "hidden";   // a blank frame paints white; the empty preview shows its own ground
        target.src = "about:blank";
      }, UNLOAD_AFTER_MS);
    }
  }
}, { rootMargin: "600px 0px" });

// In a preview a click stays on this page: the widgets open cheerlights.com on a click when they are embedded.
function keepClicks(iframe) {
  const hold = () => { try { iframe.contentWindow.open = () => null; } catch { /* another origin: leave it */ } };
  iframe.addEventListener("load", hold);
  hold();   // a preview that loaded before this script ran
}

// Each preview runs its widget at the embed code's size, scaled down to the frame.
const fitPreview = new ResizeObserver((entries) => {
  for (const { target } of entries) target.style.setProperty("--k", target.clientWidth / parseFloat(target.style.getPropertyValue("--w")));
});

function refresh(widget) {
  const iframe = widget.querySelector(".preview iframe");
  if (iframe) want(iframe, `/${widget.dataset.path}${query(widget)}`);
  widget.querySelectorAll(".actions a").forEach((a) => {
    a.href = `/${widget.dataset.path}${query(widget, { plain: a.hasAttribute("data-plain") })}`;
  });
  if (widget.id === "village") mountTown();
}

document.querySelectorAll(".widget").forEach((widget) => {
  const iframe = widget.querySelector(".preview iframe");
  if (iframe) {
    const preview = iframe.parentElement;
    preview.style.setProperty("--w", `${widget.dataset.w || 600}px`);
    preview.style.setProperty("--h", `${widget.dataset.h || 375}px`);
    preview.classList.add("scaled");
    fitPreview.observe(preview);
    frames.set(iframe, iframe.getAttribute("src"));
    keepClicks(iframe);
    nearby.observe(iframe);
  }

  widget.querySelectorAll("[data-flag]").forEach((button) => {
    button.addEventListener("click", () => {
      button.setAttribute("aria-pressed", button.getAttribute("aria-pressed") === "true" ? "false" : "true");
      refresh(widget);
    });
  });
  widget.querySelectorAll(".options[data-param]").forEach((group) => {
    const buttons = group.querySelectorAll("button");
    buttons.forEach((button) => button.addEventListener("click", () => {
      buttons.forEach((b) => b.setAttribute("aria-pressed", b === button ? "true" : "false"));
      refresh(widget);
    }));
  });
  widget.querySelectorAll("input[data-param]").forEach((input) => {
    let wait = 0;
    input.addEventListener("input", () => { clearTimeout(wait); wait = setTimeout(() => refresh(widget), 600); });
  });

  const button = widget.querySelector(".copy");
  if (button) button.addEventListener("click", () => copy(button, embedCode(widget), null, "Copy embed code"));

  // Shown only with this script: without it they would do nothing.
  widget.querySelectorAll(".copy, .options, .options button, .note").forEach((el) => { el.hidden = false; });
});

document.querySelectorAll("[data-copy]").forEach((button) => {
  button.addEventListener("click", () => copy(button, $(button.dataset.copy).textContent, $(button.dataset.copy), "Copy"));
  button.hidden = false;
});

mountTown();
