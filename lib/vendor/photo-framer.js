// Vendored from dalew75/packages/photo-framer v0.2.0. Update by copying src/photo-framer.js again; do not edit here.
// photo-framer: pick, drop or paste a photo, then frame it under a circle (drag to move; slider, wheel or pinch to
// zoom) and get back a square image. Framework free, no dependencies, one file: copy it into a static site or import
// it from a bundler. The web twin of chat's PhotoFramer.kt (same model: zoom 1 = the photo just covers the circle).
//
//   import { openPhotoFramer } from './photo-framer.js';
//   const blob = await openPhotoFramer({ title: 'Profile photo', size: 512 });   // null when cancelled
//
// Nothing leaves the browser: the photo is decoded and cropped locally; the caller decides what to do with the blob.

export const VERSION = '0.2.0';

// ---------- Framing math (pure; tested in test/math.test.js) ----------
// View coordinates: the circle (diameter d) sits in the middle of the view. `o` is the image centre relative to the
// view centre, in view pixels. scale = base * zoom, where base makes the image's short side equal d.

/** The scale at zoom 1: the image's short side just covers the circle. */
export const baseScale = (w, h, d) => d / Math.min(w, h);

/** Keeps the circle fully covered by the image: limits how far the image can move at this zoom. */
export function clampOffset(o, zoom, w, h, d) {
  const s = baseScale(w, h, d) * zoom;
  const mx = Math.max(0, (w * s - d) / 2);
  const my = Math.max(0, (h * s - d) / 2);
  return { x: Math.min(mx, Math.max(-mx, o.x)), y: Math.min(my, Math.max(-my, o.y)) };
}

/** New offset after zooming from z to nz around point p (relative to the view centre), so p stays put. */
export function zoomAround(o, z, nz, p) {
  const k = nz / z;
  return { x: (o.x - p.x) * k + p.x, y: (o.y - p.y) * k + p.y };
}

/** The square of the source image under the circle: {sx, sy, side} in image pixels. */
export function cropRect(o, zoom, w, h, d) {
  const s = baseScale(w, h, d) * zoom;
  return { sx: w / 2 - (o.x + d / 2) / s, sy: h / 2 - (o.y + d / 2) / s, side: d / s };
}

export const clampZoom = (z, max) => Math.min(max, Math.max(1, z));

// ---------- The dialog ----------

const STYLE = `
:host { all: initial; }
.back { position: fixed; inset: 0; z-index: 2147483000; background: rgba(10,8,20,.72); display: grid; place-items: center; padding: 12px; font: 15px/1.4 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: var(--pf-text, #f4f1fa); }
.box { width: min(440px, 100%); max-height: 100%; overflow: auto; background: var(--pf-bg, #1c1530); border-radius: 18px; box-shadow: 0 20px 60px rgba(0,0,0,.5); padding: 16px; box-sizing: border-box; display: flex; flex-direction: column; gap: 12px; }
h2 { margin: 0; font-size: 1.1rem; font-weight: 700; }
.hint { margin: 0; font-size: .85rem; opacity: .75; }
.drop { border: 2px dashed rgba(255,255,255,.35); border-radius: 14px; padding: 28px 12px; text-align: center; display: flex; flex-direction: column; gap: 10px; align-items: center; }
.drop.over { border-color: var(--pf-accent, #f2b632); background: rgba(255,255,255,.05); }
.stage { position: relative; width: 100%; aspect-ratio: 1; border-radius: 12px; overflow: hidden; background: #000; touch-action: none; cursor: grab; outline: none; }
.stage:focus-visible { box-shadow: 0 0 0 3px var(--pf-accent, #f2b632); }
.stage.dragging { cursor: grabbing; }
canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.zoom { display: flex; align-items: center; gap: 8px; }
.zoom input { flex: 1; accent-color: var(--pf-accent, #f2b632); min-width: 0; }
.row { display: flex; gap: 8px; flex-wrap: wrap; justify-content: space-between; align-items: center; }
.row .grow { flex: 1; }
button { font: inherit; border: 0; border-radius: 999px; padding: 9px 16px; cursor: pointer; background: rgba(255,255,255,.12); color: inherit; min-height: 40px; }
button:hover { background: rgba(255,255,255,.2); }
button:focus-visible { outline: 3px solid var(--pf-accent, #f2b632); outline-offset: 2px; }
button.primary { background: var(--pf-accent, #f2b632); color: var(--pf-accent-text, #1c1530); font-weight: 700; }
button.icon { width: 40px; padding: 0; font-size: 1.2rem; }
button:disabled { opacity: .5; cursor: default; }
.msg { margin: 0; font-size: .85rem; color: var(--pf-error, #ffb4a8); min-height: 1em; }
[hidden] { display: none !important; }
`;

/**
 * Opens the framer. Resolves with a square Blob (or { blob, source, crop } with withSource), or null when the user cancels.
 * @param {object} [opts]
 * @param {string} [opts.title='Choose a photo']
 * @param {number} [opts.size=512]          output width and height in pixels
 * @param {string} [opts.type='image/jpeg'] output type: image/jpeg, image/webp or image/png
 * @param {number} [opts.quality=0.9]
 * @param {number} [opts.maxZoom=5]
 * @param {Blob}   [opts.file]              start framing this image straight away
 * @param {string} [opts.saveLabel='Save']
 * @param {boolean} [opts.withSource=false] resolve { blob, source, crop } instead of the bare Blob: `source` is the
 *   picked/dropped/pasted file as-is, `crop` = { sx, sy, side } of the framed square in its (EXIF-rotated) pixels
 */
export function openPhotoFramer(opts = {}) {
  const o = { title: 'Choose a photo', size: 512, type: 'image/jpeg', quality: 0.9, maxZoom: 5, saveLabel: 'Save', ...opts };
  return new Promise((resolve) => {
    const host = document.createElement('div');
    host.className = 'photo-framer-host';
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>${STYLE}</style>
<div class="back" part="backdrop">
  <div class="box" role="dialog" aria-modal="true" aria-labelledby="pf-t">
    <h2 id="pf-t"></h2>
    <div class="pick">
      <div class="drop">
        <p class="hint">Drop a photo here, paste one (Ctrl+V / ⌘V), or choose one.</p>
        <div class="row"><button type="button" class="primary choose">Choose photo</button><button type="button" class="paste">Paste</button></div>
      </div>
    </div>
    <div class="frame" hidden>
      <p class="hint">Drag to move. Slider, scroll wheel or pinch to zoom.</p>
      <div class="stage" tabindex="0" aria-label="Photo framing area. Arrow keys move, plus and minus zoom."><canvas></canvas></div>
      <div class="zoom"><button type="button" class="icon out" aria-label="Zoom out">−</button><input type="range" min="1" step="0.01" aria-label="Zoom"><button type="button" class="icon in" aria-label="Zoom in">+</button></div>
      <div class="row"><button type="button" class="other">Other photo</button><button type="button" class="reset">Reset</button></div>
    </div>
    <p class="msg" role="status"></p>
    <div class="row"><span class="grow"></span><button type="button" class="cancel">Cancel</button><button type="button" class="primary save" disabled></button></div>
  </div>
</div>`;
    const $ = (s) => root.querySelector(s);
    $('h2').textContent = o.title;
    $('.save').textContent = o.saveLabel;
    const stage = $('.stage'), canvas = $('canvas'), slider = $('input'), msg = $('.msg');
    slider.max = String(o.maxZoom);
    const file = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*', hidden: true });
    root.append(file);

    let img = null, src = null, zoom = 1, off = { x: 0, y: 0 }, view = 0, d = 0, raf = 0, done = false;
    const pointers = new Map();
    const say = (t) => { msg.textContent = t || ''; };

    const geometry = () => {
      const r = stage.getBoundingClientRect();
      view = r.width; d = view * 0.86;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(view * dpr); canvas.height = Math.round(view * dpr);
    };
    const draw = () => {
      raf = 0;
      if (!img || !view) return;
      const ctx = canvas.getContext('2d'), k = canvas.width / view, c = view / 2;
      const s = baseScale(img.width, img.height, d) * zoom;
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.clearRect(0, 0, view, view);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, c + off.x - (img.width * s) / 2, c + off.y - (img.height * s) / 2, img.width * s, img.height * s);
      ctx.fillStyle = 'rgba(0,0,0,.6)';
      ctx.beginPath(); ctx.rect(0, 0, view, view); ctx.arc(c, c, d / 2, 0, Math.PI * 2, true); ctx.fill('evenodd');
      ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(c, c, d / 2, 0, Math.PI * 2); ctx.stroke();
    };
    const redraw = () => { if (!raf) raf = requestAnimationFrame(draw); };
    const setZoom = (nz, p = { x: 0, y: 0 }) => {
      if (!img) return;
      nz = clampZoom(nz, o.maxZoom);
      off = clampOffset(zoomAround(off, zoom, nz, p), nz, img.width, img.height, d);
      zoom = nz; slider.value = String(nz); redraw();
    };
    const pan = (dx, dy) => { if (!img) return; off = clampOffset({ x: off.x + dx, y: off.y + dy }, zoom, img.width, img.height, d); redraw(); };
    const rel = (e) => { const r = stage.getBoundingClientRect(); return { x: e.clientX - r.left - view / 2, y: e.clientY - r.top - view / 2 }; };

    const load = async (blob) => {
      if (!blob || !/^image\//.test(blob.type || '')) { say('That is not an image. Try a JPEG, PNG or WebP photo.'); return; }
      say('');
      try {
        const bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' });
        if (done) return bmp.close?.();
        img?.close?.(); img = bmp; src = blob;
      } catch { say("Couldn't read that image. Try another one."); return; }
      $('.pick').hidden = true; $('.frame').hidden = false; $('.save').disabled = false;
      geometry(); zoom = 1; off = { x: 0, y: 0 }; slider.value = '1'; redraw();
      stage.focus({ preventScroll: true });
    };
    const fromClipboardItems = async () => {
      if (!navigator.clipboard?.read) { say('Press Ctrl+V (⌘V on a Mac) to paste.'); return; }
      try {
        for (const item of await navigator.clipboard.read()) {
          const t = item.types.find((x) => x.startsWith('image/'));
          if (t) return load(await item.getType(t));
        }
        say('No image on the clipboard. Copy a photo first.');
      } catch { say('The browser blocked reading the clipboard. Press Ctrl+V (⌘V) instead.'); }
    };
    const onPaste = (e) => {
      const f = [...(e.clipboardData?.items || [])].find((i) => i.kind === 'file' && i.type.startsWith('image/'));
      if (f) { e.preventDefault(); load(f.getAsFile()); }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); finish(null); return; }
      if (!img || root.activeElement !== stage) return;
      const step = e.shiftKey ? 30 : 8;
      const map = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
      if (map[e.key]) { e.preventDefault(); pan(...map[e.key]); }
      else if (e.key === '+' || e.key === '=') { e.preventDefault(); setZoom(zoom * 1.1); }
      else if (e.key === '-') { e.preventDefault(); setZoom(zoom / 1.1); }
    };

    const finish = (result) => {
      if (done) return;
      done = true;
      document.removeEventListener('paste', onPaste, true);
      document.removeEventListener('keydown', onKey, true);
      ro.disconnect(); cancelAnimationFrame(raf); img?.close?.();
      host.remove(); resolve(result);
    };
    const save = () => {
      if (!img) return;
      const { sx, sy, side } = cropRect(off, zoom, img.width, img.height, d);
      const out = document.createElement('canvas');
      out.width = out.height = o.size;
      const ctx = out.getContext('2d');
      if (o.type === 'image/jpeg') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, o.size, o.size); }
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, sx, sy, side, side, 0, 0, o.size, o.size);
      $('.save').disabled = true;
      const crop = { sx: Math.round(sx), sy: Math.round(sy), side: Math.round(side) };
      out.toBlob((b) => (b ? finish(o.withSource ? { blob: b, source: src, crop } : b) : (say("Couldn't make the image."), ($('.save').disabled = false))), o.type, o.quality);
    };

    // Picking
    $('.choose').onclick = () => file.click();
    $('.other').onclick = () => file.click();
    $('.paste').onclick = fromClipboardItems;
    file.onchange = () => { if (file.files[0]) load(file.files[0]); file.value = ''; };
    const box = $('.box'), drop = $('.drop');
    box.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
    box.addEventListener('dragleave', () => drop.classList.remove('over'));
    box.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); load(e.dataTransfer?.files?.[0]); });
    document.addEventListener('paste', onPaste, true);
    document.addEventListener('keydown', onKey, true);

    // Framing: one pointer pans, two pinch-zoom around their midpoint; the wheel zooms around the cursor.
    let pinch = null;
    stage.addEventListener('pointerdown', (e) => {
      stage.setPointerCapture(e.pointerId); pointers.set(e.pointerId, rel(e)); stage.classList.add('dragging');
      if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = { dist: Math.hypot(a.x - b.x, a.y - b.y), zoom }; }
    });
    stage.addEventListener('pointermove', (e) => {
      if (!pointers.has(e.pointerId)) return;
      const prev = pointers.get(e.pointerId), now = rel(e);
      pointers.set(e.pointerId, now);
      if (pointers.size === 1) pan(now.x - prev.x, now.y - prev.y);
      else if (pointers.size === 2 && pinch) {
        const [a, b] = [...pointers.values()];
        const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        setZoom(pinch.zoom * (Math.hypot(a.x - b.x, a.y - b.y) / (pinch.dist || 1)), mid);
      }
    });
    const up = (e) => { pointers.delete(e.pointerId); if (pointers.size < 2) pinch = null; if (!pointers.size) stage.classList.remove('dragging'); };
    stage.addEventListener('pointerup', up);
    stage.addEventListener('pointercancel', up);
    stage.addEventListener('wheel', (e) => { e.preventDefault(); setZoom(zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1), rel(e)); }, { passive: false });
    slider.addEventListener('input', () => setZoom(Number(slider.value)));
    $('.in').onclick = () => setZoom(zoom * 1.2);
    $('.out').onclick = () => setZoom(zoom / 1.2);
    $('.reset').onclick = () => { zoom = 1; off = { x: 0, y: 0 }; slider.value = '1'; redraw(); };

    $('.cancel').onclick = () => finish(null);
    $('.back').addEventListener('click', (e) => { if (e.target === e.currentTarget) finish(null); });
    $('.save').onclick = save;

    // Keep the circle the same fraction of the view when the dialog resizes (rotate a phone, resize a window).
    const ro = new ResizeObserver(() => {
      if (!img) return;
      const oldD = d; geometry();
      if (oldD) { off = clampOffset({ x: off.x * (d / oldD), y: off.y * (d / oldD) }, zoom, img.width, img.height, d); }
      redraw();
    });
    ro.observe(stage);

    document.body.append(host);
    $('.choose').focus();
    if (o.file) load(o.file);
  });
}
