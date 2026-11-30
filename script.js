/* =====================================================================
   THE LOST ARCHIVE / Recovery Room 404
   Vanilla JS, no dependencies. Sections:
     1. helpers
     2. map spotlight (both pages)
     3. window manager + desktop icons
     4. file explorer + LOCATION.MAP discovery
     5. SUBJECT_017.DAT recovery sequence (glitch, progress, particles, tunnel)
     6. recovered fragment + way home
     7. boot sequence
   ===================================================================== */
(() => {
  'use strict';

  /* ---------- 1. helpers ---------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const touchOnly = window.matchMedia('(hover: none)');
  const TAU = Math.PI * 2;

  const screen = $('#screen');
  if (!screen) return;

  /** A cancellable timer/animation token. skip() ends whatever is waiting. */
  const makeToken = () => ({ skip: false, wake: null });
  const endToken = (tok) => { tok.skip = true; if (tok.wake) tok.wake(); };
  const delay = (ms, tok) => new Promise((res) => {
    if (tok.skip) return res();
    const id = setTimeout(res, ms);
    tok.wake = () => { clearTimeout(id); res(); };
  });
  /** Calls tick(progress 0..1) every frame for ms, or until the token is skipped. */
  const run = (ms, tick, tok) => new Promise((res) => {
    const t0 = performance.now();
    const frame = (now) => {
      if (tok.skip) return res();
      const p = Math.min(1, (now - t0) / ms);
      tick(p);
      if (p < 1) requestAnimationFrame(frame); else res();
    };
    requestAnimationFrame(frame);
  });
  const lerp = (a, b, t) => a + (b - a) * t;
  const interp = (keys, p) => {
    for (let i = 1; i < keys.length; i++) {
      if (p <= keys[i][0]) {
        const [p0, v0] = keys[i - 1], [p1, v1] = keys[i];
        return lerp(v0, v1, (p - p0) / (p1 - p0 || 1));
      }
    }
    return keys[keys.length - 1][1];
  };

  /* ---------- 2. map spotlight: bright map detail around the cursor ---------- */
  (function spotlight() {
    let tapTimer;
    const set = (x, y) => {
      screen.style.setProperty('--mx', x + 'px');
      screen.style.setProperty('--my', y + 'px');
    };
    screen.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      const r = screen.getBoundingClientRect();
      set(e.clientX - r.left, e.clientY - r.top);
    });
    screen.addEventListener('pointerleave', (e) => {
      if (e.pointerType !== 'touch') set(-999, -999);
    });
    // touch: tap empty desktop to shine the light there for a few seconds
    screen.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch') return;
      if (e.target.closest('.win, .icon, a, button, .taskbar, .boot, .fx')) return;
      const r = screen.getBoundingClientRect();
      set(e.clientX - r.left, e.clientY - r.top);
      screen.classList.add('lit');
      clearTimeout(tapTimer);
      tapTimer = setTimeout(() => screen.classList.remove('lit'), 3500);
    });
  })();

  // everything below belongs to the 404 desktop only
  const explorer = $('#win-explorer');
  if (!explorer) return;

  const workspace = $('#workspace');
  const taskbar = $('.taskbar');
  const tasks = $('#tasks');
  const setInert = (on) => { workspace.inert = on; taskbar.inert = on; };

  /* what the visitor asked for, shown on screen as plain text */
  let reqPath = '/';
  try { reqPath = decodeURIComponent(location.pathname); } catch (_) { reqPath = location.pathname; }
  const shortPath = reqPath.length > 48 ? reqPath.slice(0, 47) + '...' : reqPath;
  $('#prompt-path').textContent = shortPath === '/' ? 'MISSING' : shortPath.replace(/\//g, '\\').replace(/^\\/, '');
  const readmePath = $('#readme-path');
  if (readmePath && reqPath !== '/') readmePath.textContent = shortPath;

  /* ---------- 3. window manager + desktop icons ---------- */
  let zTop = 40;
  const openers = new Map();

  const taskFor = (id) => $(`.task[data-win="${id}"]`, tasks);
  const markFront = (w) => {
    w.style.zIndex = String(++zTop);
    $$('.task', tasks).forEach((t) => t.setAttribute('aria-pressed', String(t.dataset.win === w.id && !w.classList.contains('is-min'))));
  };

  function ensureTask(w) {
    if (taskFor(w.id)) return;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'task';
    b.dataset.win = w.id;
    b.setAttribute('aria-pressed', 'true');
    b.textContent = $('.win__title', w).textContent;
    b.addEventListener('click', () => {
      if (w.classList.contains('is-min')) { w.classList.remove('is-min'); markFront(w); w.focus({ preventScroll: true }); }
      else if (b.getAttribute('aria-pressed') === 'true') minimizeWin(w);
      else { markFront(w); w.focus({ preventScroll: true }); }
    });
    tasks.appendChild(b);
  }

  function openWin(id, opener) {
    const w = document.getElementById(id);
    if (!w) return;
    if (opener) openers.set(id, opener);
    w.hidden = false;
    w.classList.remove('is-min');
    ensureTask(w);
    markFront(w);
    w.focus({ preventScroll: true });
  }
  function closeWin(w) {
    w.hidden = true;
    const t = taskFor(w.id);
    if (t) t.remove();
    const back = openers.get(w.id) || $('#icon-recovery');
    if (back && document.contains(back)) back.focus({ preventScroll: true });
  }
  function minimizeWin(w) {
    w.classList.add('is-min');
    const t = taskFor(w.id);
    if (t) { t.setAttribute('aria-pressed', 'false'); t.focus({ preventScroll: true }); }
  }

  $$('.win').forEach((w) => {
    w.addEventListener('pointerdown', () => markFront(w));
    $('[data-close]', w).addEventListener('click', () => closeWin(w));
    $('[data-min]', w).addEventListener('click', () => minimizeWin(w));
    w.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeWin(w); });
  });

  // icons: click selects, double-click / Enter / tap opens
  const hint = $('#hint');
  hint.textContent = touchOnly.matches ? 'Tap RECOVERY to open it.' : 'Double-click RECOVERY to open it.';
  const icons = $$('.icon[data-open]');
  icons.forEach((btn) => {
    let lastType = 'mouse';
    btn.addEventListener('pointerdown', (e) => { lastType = e.pointerType; });
    btn.addEventListener('click', (e) => {
      icons.forEach((i) => i.classList.toggle('is-selected', i === btn));
      const opens = e.detail === 0 || e.detail >= 2 || lastType === 'touch' || lastType === 'pen';
      if (!opens) return;
      openWin(btn.dataset.open, btn);
      if (btn.dataset.open === 'win-explorer') hint.hidden = true;
    });
  });
  document.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('.icon')) icons.forEach((i) => i.classList.remove('is-selected'));
  });

  /* ---------- 4. explorer + LOCATION.MAP ---------- */
  const readSet = new Set();
  let keyFound = false;
  const recoverBtn = $('#recover-btn');
  const recoverInfo = $('#recover-info');

  function refreshRecover() {
    const ready = readSet.size === 3;
    recoverBtn.setAttribute('aria-disabled', String(!ready));
    recoverBtn.classList.toggle('ready', ready);
    $('#key-state').textContent = keyFound ? 'RLY7-0317 LOADED' : 'NOT FOUND';
    recoverInfo.textContent = !ready
      ? `READ THE 3 READABLE FILES FIRST (${readSet.size}/3).`
      : keyFound
        ? 'READY. FULL RECOVERY POSSIBLE.'
        : 'READY. NO KEY, SO EXPECT GAPS. THE MAP MAY HOLD ONE.';
  }

  function showFile(name) {
    $$('.pane').forEach((p) => { p.hidden = p.id !== 'pane-' + name; });
    $$('.file').forEach((b) => {
      const on = b.dataset.file === name;
      if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
      if (on && name !== 'data') { b.classList.add('is-read'); readSet.add(name); }
    });
    $('#evidence-count').textContent = readSet.size + '/3';
    if (name === 'map') armMapHint();
    refreshRecover();
    $('#preview').scrollTop = 0;
  }
  $$('.file').forEach((b) => b.addEventListener('click', () => showFile(b.dataset.file)));
  $('#filelist').addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const files = $$('.file');
    const i = files.indexOf(document.activeElement);
    if (i < 0) return;
    e.preventDefault();
    files[(i + (e.key === 'ArrowDown' ? 1 : files.length - 1)) % files.length].focus();
  });

  // LOCATION.MAP: a small light reveals the hidden stake
  const mapbox = $('#mapbox');
  const stake = $('#stake');
  let hintTimer = 0;

  function armMapHint() {
    if (hintTimer || keyFound) return;
    hintTimer = setTimeout(() => {
      if (keyFound) return;
      $('#map-hint').hidden = false;
      stake.classList.add('hinted');
    }, 14000);
  }
  function lightMap(clientX, clientY) {
    const r = mapbox.getBoundingClientRect();
    const x = clientX - r.left, y = clientY - r.top;
    mapbox.style.setProperty('--px', x + 'px');
    mapbox.style.setProperty('--py', y + 'px');
    const dist = Math.hypot(x - r.width * 0.6, y - r.height * 0.24);
    stake.classList.toggle('near', dist < 70);
  }
  mapbox.addEventListener('pointermove', (e) => lightMap(e.clientX, e.clientY));
  mapbox.addEventListener('pointerdown', (e) => lightMap(e.clientX, e.clientY));
  mapbox.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'touch' || keyFound) return;
    mapbox.style.setProperty('--px', '-999px');
    mapbox.style.setProperty('--py', '-999px');
    stake.classList.remove('near');
  });
  stake.addEventListener('click', () => {
    keyFound = true;
    stake.classList.remove('hinted');
    stake.classList.add('found', 'near');
    stake.setAttribute('aria-label', 'Survey stake 17, already read.');
    $('#map-hint').hidden = true;
    const note = $('#stake-note');
    note.hidden = false;
    // the clue can sit below the fold on short screens: bring it into view
    note.scrollIntoView({ block: 'nearest', behavior: reduce.matches ? 'auto' : 'smooth' });
    refreshRecover();
  });

  /* ---------- 5. recovery sequence ---------- */
  const fx = $('#fx');
  const canvas = $('#fx-canvas');
  const ctx = canvas.getContext('2d');
  const fxBox = $('#fx-box');
  const fxSkip = $('#fx-skip');
  let active = null;

  function sizeCanvas() {
    const r = screen.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(r.width * dpr);
    canvas.height = Math.round(r.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w: r.width, h: r.height, rect: r };
  }

  async function progressPhase(tok) {
    const bar = $('#fx-bar'), pct = $('#fx-pct'), log = $('#fx-log');
    const keys = [[0, 0], [0.3, 0.34], [0.46, 0.34], [0.62, 0.71], [0.74, 0.71], [1, 1]];
    const msgs = [
      [0, 'locating sector 0x017'],
      [0.34, 'checksum fail. rebuilding from slack space'],
      [0.71, keyFound ? 'key RLY7-0317 accepted' : 'no key. 3 blocks skipped'],
      [0.99, 'recovered with errors'],
    ];
    await run(reduce.matches ? 1000 : 3000, (p) => {
      const v = interp(keys, p);
      bar.style.width = (v * 100).toFixed(1) + '%';
      pct.textContent = Math.round(v * 100) + '%';
      let m = msgs[0];
      for (const c of msgs) if (v >= c[0]) m = c;
      log.textContent = m[1];
    }, tok);
  }

  async function disintegratePhase(tok) {
    const { w, h, rect: sr } = sizeCanvas();
    const pane = $('#preview').getBoundingClientRect();
    const x0 = pane.left - sr.left, y0 = pane.top - sr.top;
    fxBox.hidden = true;
    fx.style.background = 'transparent';
    $('#pane-data').style.visibility = 'hidden';

    let c = 10;
    while ((pane.width / c) * (pane.height / c) > 2400) c += 2;
    const pick = () => {
      const r = Math.random();
      if (r < 0.62) return null;                 // matches the dark panel, not drawn
      if (r < 0.80) return '#E0A64B';
      if (r < 0.88) return '#E8DCC5';
      if (r < 0.94) return '#A64C45';
      if (r < 0.97) return '#55B9C5';
      return '#79A77A';
    };
    const cells = [];
    for (let yy = 0; yy < pane.height; yy += c) {
      for (let xx = 0; xx < pane.width; xx += c) {
        const col = pick();
        if (!col) continue;
        cells.push({
          x: x0 + xx, y: y0 + yy, col,
          d: (xx / pane.width) * 0.5 + Math.random() * 0.12,   // sweep left to right
          vx: 40 + Math.random() * 220, vy: -120 + Math.random() * 180,
        });
      }
    }
    await run(1700, (p) => {
      ctx.clearRect(0, 0, w, h);
      for (const q of cells) {
        const k = (p - q.d) / 0.45;
        if (k >= 1) continue;
        let x = q.x, y = q.y, s = c, a = 1;
        if (k > 0) {
          const e = k * k;
          x += q.vx * e * 1.2; y += q.vy * e + 160 * e * e;
          s = c * (1 - k * 0.6); a = 1 - k;
        }
        ctx.globalAlpha = a;
        ctx.fillStyle = q.col;
        ctx.fillRect(Math.round(x), Math.round(y), Math.ceil(s), Math.ceil(s));
      }
      ctx.globalAlpha = 1;
    }, tok);
    ctx.clearRect(0, 0, w, h);
  }

  async function tunnelPhase(tok) {
    const { w, h } = sizeCanvas();
    fx.style.background = '#0b0c0d';
    ctx.fillStyle = '#0b0c0d';
    ctx.fillRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2, R = Math.hypot(cx, cy);
    const colour = () => {
      const r = Math.random();
      return r < 0.7 ? '224,166,75' : r < 0.82 ? '232,220,197' : r < 0.92 ? '85,185,197' : '121,167,122';
    };
    const make = () => ({ a: Math.random() * TAU, r: Math.random() * 0.12 + 0.01, s: 0.004 + Math.random() * 0.01, c: colour() });
    const stars = Array.from({ length: 240 }, () => { const s = make(); s.r = Math.random(); return s; });
    ctx.lineCap = 'butt';
    await run(2200, (p) => {
      ctx.fillStyle = 'rgba(11,12,13,0.24)';
      ctx.fillRect(0, 0, w, h);
      const boost = 1 + 14 * p * p;
      for (const st of stars) {
        const r0 = st.r;
        st.r += st.s * boost;
        if (st.r > 1.05) { Object.assign(st, make()); continue; }
        const cos = Math.cos(st.a), sin = Math.sin(st.a);
        ctx.strokeStyle = `rgba(${st.c},${(0.3 + st.r * 0.7).toFixed(2)})`;
        ctx.lineWidth = 1 + st.r * 2.4;
        ctx.beginPath();
        ctx.moveTo(cx + cos * r0 * R, cy + sin * r0 * R);
        ctx.lineTo(cx + cos * st.r * R, cy + sin * st.r * R);
        ctx.stroke();
      }
      if (Math.random() < 0.45) {                      // scraps of corrupted data in the tunnel
        ctx.font = '20px VT323, monospace';
        ctx.fillStyle = 'rgba(224,166,75,0.55)';
        const hex = '0x' + Math.floor(Math.random() * 4095).toString(16).toUpperCase().padStart(3, '0');
        const a = Math.random() * TAU, rr = (0.2 + Math.random() * 0.6) * R;
        ctx.fillText(hex, cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      }
      if (p > 0.82) {                                  // settle into charcoal, no flash
        ctx.fillStyle = `rgba(23,25,27,${(((p - 0.82) / 0.18) * 0.5).toFixed(2)})`;
        ctx.fillRect(0, 0, w, h);
      }
    }, tok);
  }

  function endFx() {
    fx.hidden = true;
    fx.style.background = '';
    fxBox.hidden = false;
    screen.classList.remove('glitch');
    $('#pane-data').style.visibility = '';
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setInert(false);
    active = null;
  }

  async function startRecovery() {
    if (active) return;
    const tok = active = makeToken();
    setInert(true);
    $('#fx-bar').style.width = '0%';
    $('#fx-pct').textContent = '0%';
    $('#fx-log').textContent = '';

    if (!reduce.matches) {                             // 1. brief glitch of the whole desktop
      screen.classList.add('glitch');
      await run(650, () => {}, makeToken());
      screen.classList.remove('glitch');
    }
    fx.hidden = false;                                 // 2. progress window
    $('#fx-status').textContent = 'Recovering SUBJECT_017.DAT. You can skip the animation.';
    fxSkip.focus();
    fxSkip.onclick = () => endToken(tok);
    fx.onkeydown = (e) => { if (e.key === 'Escape') endToken(tok); };

    await progressPhase(tok);
    if (!tok.skip && !reduce.matches) {
      await disintegratePhase(tok);                    // 3. file falls apart
      if (!tok.skip) await tunnelPhase(tok);           // 4. data tunnel
    }
    $('#fx-status').textContent = 'Recovery finished.';
    endFx();
    showResult();                                      // 5. the fragment
  }
  recoverBtn.addEventListener('click', () => {
    if (recoverBtn.getAttribute('aria-disabled') === 'true') { refreshRecover(); return; }
    startRecovery();
  });

  /* ---------- 6. recovered fragment + way home ---------- */
  // [text, redacted text]: strings in an array are replaced when no key was found
  const FRAGMENT = [
    ['"Detective. You found the ', ['cold room', '████ ████'], '."'],
    ['"Don\'t open it."'],
    ['"I came to record the relay. It was already ', ['recording', '████████'], ' me."'],
    ['"', ['Seventeen', '█████████'], ' of us have answered it. I am the one still talking."'],
    ['"Wrong door. Go back."'],
  ];

  async function showResult() {
    const frag = $('#fragment');
    const ending = $('#ending');
    frag.textContent = '';
    ending.hidden = true;
    $('#redact-note').hidden = keyFound;
    openWin('win-result', recoverBtn);

    const tok = makeToken();
    for (const parts of FRAGMENT) {
      const p = document.createElement('p');
      for (const part of parts) {
        if (typeof part === 'string') { p.append(part); continue; }
        const span = document.createElement('span');
        span.textContent = keyFound ? part[0] : part[1];
        if (!keyFound) { span.className = 'gap'; span.setAttribute('aria-label', 'unrecoverable'); }
        p.append(span);
      }
      frag.append(p);
      if (!reduce.matches) await delay(750, tok);
    }
    if (!reduce.matches) await delay(450, tok);
    ending.hidden = false;
    ending.scrollIntoView({ block: 'nearest' });       // keep the way home on screen on small phones
    const win = $('#win-result');
    if (win.contains(document.activeElement) || document.activeElement === win) $('#return-home').focus({ preventScroll: true });
  }
  $('#back-files').addEventListener('click', () => {
    closeWin($('#win-result'));
    openWin('win-explorer', $('#icon-recovery'));
    recoverBtn.focus({ preventScroll: true });
  });

  /* ---------- 7. boot sequence ---------- */
  (async function boot() {
    const el = $('#boot');
    const pre = $('#boot-text');
    const skipBtn = $('#boot-skip');
    const tok = makeToken();
    setInert(true);

    const skip = () => endToken(tok);
    skipBtn.addEventListener('click', skip);
    el.addEventListener('pointerdown', (e) => { if (e.target !== skipBtn) skip(); });   // the button skips on click, so focus lands correctly
    const onKey = (e) => {
      if (['Tab', 'Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return;
      e.preventDefault();          // the key that skips the boot must not also press the button focus moves to
      skip();
    };
    document.addEventListener('keydown', onKey);
    skipBtn.focus({ preventScroll: true });

    const lines = [
      ['SYSTEM RECOVERY INITIALIZED'],
      ['USER: UNKNOWN'],
      ['LAST SESSION: 03:17 AM'],
      ['ARCHIVE STATUS: ', ['DAMAGED', 'err']],
      ['REQUESTED DIRECTORY: ', ['NOT FOUND', 'err']],
      ['  ' + shortPath],
    ];
    for (const parts of lines) {
      for (const part of parts) {
        if (typeof part === 'string') { pre.append(part); continue; }
        const span = document.createElement('span');
        span.className = part[1];
        span.textContent = part[0];
        pre.append(span);
      }
      pre.append('\n');
      if (!reduce.matches) await delay(380, tok);
      if (tok.skip) break;
    }
    if (!tok.skip) await delay(reduce.matches ? 1600 : 1000, tok);

    document.removeEventListener('keydown', onKey);
    el.hidden = true;
    setInert(false);
    $('#icon-recovery').focus({ preventScroll: true });
  })();
})();
