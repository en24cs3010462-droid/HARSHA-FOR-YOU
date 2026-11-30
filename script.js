// script.js
// ------------------------------------------------------------
//  Living ASCII Portrait
//  Made by hand, just for you. (golden edition)
//
//  How it works (in plain words):
//   1. take her photo and shrink it so 1 pixel = 1 character
//   2. the brighter the pixel, the "heavier" the character
//      (a dot for dark areas, @ for the brightest)
//   3. redraw every frame so the letters shimmer, and ripple
//      when you move the mouse / finger over her
// ------------------------------------------------------------


// ===================== CHANGE THESE ==========================

// The text that types itself under the portrait.
// Use "\n" for a new line.
const MESSAGE = "I made this for you.\nEvery single letter is you.";

const SETTINGS = {
  cellWidth: 4,        // size of one letter. smaller = sharper (try 4 to 8)
  shimmer: 0.22,       // how much the letters twinkle by themselves
  mouseRadius: 90,     // size of the ripple around the cursor
  introSeconds: 3.2,   // how long the reveal takes
  sparkles: 70,        // number of floating golden sparkles (0 = none)
};

// the gold colours: dark areas are deep gold, bright areas are pale champagne
const GOLD_DARK  = [176, 120, 36];    // deep gold
const GOLD_LIGHT = [255, 240, 200];   // champagne / light gold

// =============================================================


// characters ordered from lightest to heaviest
const RAMP = " .'`,:;-~+i!lI?1tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$";
const LEVELS = RAMP.length;

const canvas = document.getElementById("portrait");
const ctx = canvas.getContext("2d");
const messageEl = document.getElementById("message");

let cols, rows;              // how many letters across / down
let cellW, cellH;            // size of one letter in pixels
let width, height;           // size of the whole drawing
let brightness;              // one number (0 to 1) per letter
let glyphs = [];             // pre-drawn letters (makes it fast)
let startTime = 0;
let typedYet = false;

const mouse = { x: -9999, y: -9999, active: false };


// ---------- load the photo, then start everything ----------
const photo = new Image();
photo.onload = setup;
photo.src = PHOTO;

window.addEventListener("resize", setup);


function setup() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  // fit the portrait inside the window, keeping her proportions
  const ratio = photo.width / photo.height;
  const maxW = window.innerWidth;
  const maxH = window.innerHeight - 90;     // leave room for the message
  const drawW = Math.min(maxW, maxH * ratio);
  const drawH = drawW / ratio;

  cellW = window.innerWidth < 600 ? Math.max(SETTINGS.cellWidth, 4) : Math.min(SETTINGS.cellWidth, 3.5);
  cellH = cellW * 1.8;                      // letters are taller than wide

  cols = Math.floor(drawW / cellW);
  rows = Math.floor(drawH / cellH);
  width = cols * cellW;
  height = rows * cellH;

  canvas.width = width * dpr;
  canvas.height = height * dpr;
  canvas.style.width = width + "px";
  canvas.style.height = height + "px";
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  readBrightness();
  buildGlyphs(dpr);
  startTime = performance.now();
}


// ---------- step 1 + 2: photo -> one brightness number per letter ----------
function readBrightness() {
  // draw the photo tiny: exactly cols x rows pixels
  const small = document.createElement("canvas");
  small.width = cols;
  small.height = rows;
  const sctx = small.getContext("2d", { willReadFrequently: true });
  sctx.drawImage(photo, 0, 0, cols, rows);
  const px = sctx.getImageData(0, 0, cols, rows).data;

  // grey value of every pixel
  const grey = new Float32Array(cols * rows);
  for (let i = 0; i < grey.length; i++) {
    const r = px[i * 4], g = px[i * 4 + 1], b = px[i * 4 + 2];
    grey[i] = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  }

  // sharpen: make each pixel stand out from its neighbours
  // (this is what brings out her eyes, smile and hair)
  const blurred = blur(grey, 2);
  const sharp = new Float32Array(grey.length);
  for (let i = 0; i < grey.length; i++) {
    sharp[i] = grey[i] + 1.6 * (grey[i] - blurred[i]);
  }

  // stretch the values so the darkest = 0 and the lightest = 1
  // (only looking at her, not the black background)
  const subject = [];
  for (let i = 0; i < sharp.length; i++) {
    if (grey[i] > 0.04) subject.push(sharp[i]);
  }
  subject.sort((a, b) => a - b);
  const low  = subject[Math.floor(subject.length * 0.04)];
  const high = subject[Math.floor(subject.length * 0.985)];

  brightness = new Float32Array(grey.length);
  for (let i = 0; i < grey.length; i++) {
    if (grey[i] <= 0.04) { brightness[i] = 0; continue; }   // background
    let v = (sharp[i] - low) / (high - low);
    v = Math.min(1, Math.max(0, v));
    brightness[i] = Math.pow(v, 0.6);       // lifts the skin tones
  }
}


// simple box blur, used by the sharpen step above
function blur(data, radius) {
  const out = new Float32Array(data.length);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      let sum = 0, count = 0;
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx >= 0 && xx < cols && yy >= 0 && yy < rows) {
            sum += data[yy * cols + xx];
            count++;
          }
        }
      }
      out[y * cols + x] = sum / count;
    }
  }
  return out;
}


// ---------- draw every character once, so we can stamp them quickly ----------
function buildGlyphs(dpr) {
  glyphs = [];
  for (let k = 0; k < LEVELS; k++) {
    const g = document.createElement("canvas");
    g.width = Math.ceil(cellW * dpr) + 2;
    g.height = Math.ceil(cellH * dpr) + 2;
    const gctx = g.getContext("2d");
    gctx.scale(dpr, dpr);
    // pick the gold shade for this brightness level
    const m = Math.pow(k / (LEVELS - 1), 0.8);
    const r = Math.round(GOLD_DARK[0] + (GOLD_LIGHT[0] - GOLD_DARK[0]) * m);
    const g2 = Math.round(GOLD_DARK[1] + (GOLD_LIGHT[1] - GOLD_DARK[1]) * m);
    const b = Math.round(GOLD_DARK[2] + (GOLD_LIGHT[2] - GOLD_DARK[2]) * m);
    gctx.fillStyle = "rgb(" + r + "," + g2 + "," + b + ")";
    gctx.font = "bold " + cellH * 0.95 + "px ui-monospace, Menlo, Consolas, monospace";
    gctx.textAlign = "center";
    gctx.textBaseline = "top";
    gctx.fillText(RAMP[k], cellW / 2, 0);
    glyphs.push(g);
  }
}


// ---------- step 3: draw a frame (runs ~60 times a second) ----------
function draw(now) {
  requestAnimationFrame(draw);
  if (!brightness) return;

  const t = (now - startTime) / 1000;

  ctx.clearRect(0, 0, width, height);

  // the reveal sweeps from the top to the bottom
  const progress = Math.min(1, t / SETTINGS.introSeconds);
  const sweepRow = progress * (rows + 20) - 10;

  const radiusSq = SETTINGS.mouseRadius * SETTINGS.mouseRadius;
  const scaleX = canvas.width / width;
  const scaleY = canvas.height / height;

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      let b = brightness[y * cols + x];
      if (b === 0) continue;

      // --- intro: random letters slowly turn into her ---
      const settle = (sweepRow - y) / 14;
      if (settle <= 0) continue;
      const luck = pseudoRandom(x, y);
      if (settle < 1) {
        if (luck > settle + 0.2) continue;
        b *= settle;
      }

      // --- twinkle ---
      const wave = Math.sin(t * 2 + x * 0.35 + y * 0.27 + luck * 6.28);
      let v = b + wave * SETTINGS.shimmer * 0.12 * (0.3 + b);

      // --- ripple near the mouse / finger ---
      const px = x * cellW + cellW / 2;
      const py = y * cellH + cellH / 2;
      const dx = px - mouse.x;
      const dy = py - mouse.y;
      const distSq = dx * dx + dy * dy;
      let shiftX = 0, shiftY = 0;

      if (mouse.active && distSq < radiusSq) {
        const dist = Math.sqrt(distSq);
        const s = Math.max(0, 1 - dist / SETTINGS.mouseRadius);
        v += s * 0.35 * Math.sin(t * 14 - dist * 0.18);
        shiftX = dx * s * 0.06;
        shiftY = dy * s * 0.06;
      }

      v = Math.min(1, Math.max(0, v));
      const level = Math.floor(v * (LEVELS - 1));
      if (level <= 0) continue;

      const glyph = glyphs[level];
      ctx.drawImage(
        glyph, 0, 0, glyph.width, glyph.height,
        x * cellW + shiftX, y * cellH + shiftY,
        glyph.width / scaleX, glyph.height / scaleY
      );
    }
  }

  drawSparkles(t, progress);

  // once she has fully appeared, type the message
  if (progress >= 1 && !typedYet) {
    typedYet = true;
    typeMessage(MESSAGE);
  }
}


// ---------- tiny golden sparkles floating upwards ----------
const dust = [];
function makeDust() {
  dust.length = 0;
  for (let i = 0; i < SETTINGS.sparkles; i++) {
    dust.push({
      x: Math.random(),            // position as a fraction of the width
      y: Math.random(),
      size: 0.6 + Math.random() * 1.8,
      speed: 0.01 + Math.random() * 0.03,
      phase: Math.random() * 6.28,
    });
  }
}

function drawSparkles(t, progress) {
  if (dust.length === 0) makeDust();
  for (const d of dust) {
    d.y -= d.speed * 0.016;                    // drift up
    if (d.y < -0.02) { d.y = 1.02; d.x = Math.random(); }
    const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.6 + d.phase));
    ctx.globalAlpha = twinkle * 0.8 * progress;
    ctx.fillStyle = "rgb(255, 226, 150)";
    ctx.beginPath();
    ctx.arc(d.x * width + Math.sin(t + d.phase) * 6, d.y * height, d.size, 0, 6.2832);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}


// the same "random" number for the same letter every time
function pseudoRandom(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}


// types the message one character at a time
function typeMessage(text) {
  let i = 0;
  messageEl.textContent = "";
  const timer = setInterval(() => {
    messageEl.textContent = text.slice(0, i + 1);
    i++;
    if (i >= text.length) clearInterval(timer);
  }, 70);
}


// ---------- mouse + touch ----------
function updatePointer(e) {
  const box = canvas.getBoundingClientRect();
  const p = e.touches ? e.touches[0] : e;
  mouse.x = p.clientX - box.left;
  mouse.y = p.clientY - box.top;
  mouse.active = true;
}

window.addEventListener("mousemove", updatePointer);
window.addEventListener("touchstart", updatePointer, { passive: true });
window.addEventListener("touchmove", updatePointer, { passive: true });
window.addEventListener("touchend", () => (mouse.active = false));

// click anywhere to watch the reveal again
window.addEventListener("click", () => {
  startTime = performance.now();
  typedYet = false;
  messageEl.textContent = "";
});

requestAnimationFrame(draw);
