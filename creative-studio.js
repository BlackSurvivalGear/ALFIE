'use strict';

const CreativeStudio = (() => {
  const WIDTH = 768, HEIGHT = 512, COLS = 24, ROWS = 16;
  const clamp = (n, max) => Math.max(0, Math.min(max - 1, n));
  function point(x, y, width = WIDTH, height = HEIGHT) {
    return { x: clamp(x, width), y: clamp(y, height) };
  }
  function transforms(symmetry) {
    const values = [[false, false]];
    if (symmetry === 'vertical' || symmetry === 'both') values.push([true, false]);
    if (symmetry === 'horizontal' || symmetry === 'both') values.push([false, true]);
    if (symmetry === 'both') values.push([true, true]);
    return values;
  }
  function reflect(p, flip, width, height) {
    return { x: flip[0] ? width - 1 - p.x : p.x, y: flip[1] ? height - 1 - p.y : p.y };
  }
  function cell(p) {
    return point(Math.floor(p.x / (WIDTH / COLS)), Math.floor(p.y / (HEIGHT / ROWS)), COLS, ROWS);
  }
  function pixelLine(a, b) {
    let x = a.x, y = a.y;
    const dx = Math.abs(b.x - x), sx = x < b.x ? 1 : -1;
    const dy = -Math.abs(b.y - y), sy = y < b.y ? 1 : -1;
    let error = dx + dy;
    const cells = [];
    while (true) {
      cells.push({ x, y });
      if (x === b.x && y === b.y) break;
      const twice = 2 * error;
      if (twice >= dy) { error += dy; x += sx; }
      if (twice <= dx) { error += dx; y += sy; }
    }
    return cells;
  }
  // A bounded snapshot history prevents unbounded canvas memory use.
  function history(initial, limit = 16) {
    let states = [initial], index = 0;
    return {
      current: () => states[index],
      canUndo: () => index > 0,
      canRedo: () => index < states.length - 1,
      commit(snapshot) {
        states = states.slice(0, index + 1);
        states.push(snapshot);
        if (states.length > limit) states.shift();
        index = states.length - 1;
      },
      undo() { if (index > 0) index--; return states[index]; },
      redo() { if (index < states.length - 1) index++; return states[index]; }
    };
  }
  function paint(ctx, a, b, settings) {
    const colour = settings.tool === 'eraser' ? '#ffffff' : settings.colour;
    ctx.strokeStyle = colour;
    ctx.fillStyle = colour;
    ctx.lineWidth = settings.size;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (settings.mode === 'pixels') {
      const w = WIDTH / COLS, h = HEIGHT / ROWS;
      const cells = pixelLine(cell(a), cell(b));
      for (const c of cells) for (const flip of transforms(settings.symmetry)) {
        const p = reflect(c, flip, COLS, ROWS);
        ctx.fillRect(p.x * w, p.y * h, w, h);
      }
      return;
    }
    for (const flip of transforms(settings.symmetry)) {
      const p = reflect(a, flip, WIDTH, HEIGHT), q = reflect(b, flip, WIDTH, HEIGHT);
      ctx.beginPath();
      if (settings.tool === 'rectangle') {
        ctx.rect(p.x, p.y, q.x - p.x, q.y - p.y);
        ctx.stroke();
      } else if (settings.tool === 'ellipse') {
        const rx = Math.abs(q.x - p.x) / 2, ry = Math.abs(q.y - p.y) / 2;
        if (rx > 0 && ry > 0) {
          ctx.ellipse((p.x + q.x) / 2, (p.y + q.y) / 2, rx, ry, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (p.x === q.x && p.y === q.y) {
        ctx.arc(p.x, p.y, settings.size / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(q.x, q.y);
        ctx.stroke();
      }
    }
  }
  return { WIDTH, HEIGHT, COLS, ROWS, point, transforms, reflect, cell, pixelLine, history, paint };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = CreativeStudio;

if (typeof document !== 'undefined') {
  const get = id => document.getElementById(id);
  const studio = get('creative-studio'), overview = get('activity-overview');
  const canvas = get('studio-canvas'), ctx = canvas.getContext('2d', { willReadFrequently: true });
  const mode = get('studio-mode'), tool = get('studio-tool'), colour = get('studio-colour');
  const size = get('studio-size'), symmetry = get('studio-symmetry');
  const undo = get('studio-undo'), redo = get('studio-redo'), status = get('studio-status');
  const cursor = get('studio-cursor');
  const swatches = [...document.querySelectorAll('.studio-swatch')];
  const ideas = [
    'Design a planet with a symmetrical pattern.',
    'Make a pixel-art robot using only four colours.',
    'Draw a city made entirely from rectangles and circles.',
    'Create a four-way symmetrical snowflake.',
    'Invent a flag for an imaginary country.',
    'Draw a repeating pattern using three colours.',
    'Build a colourful pixel number or letter.'
  ];
  let ideaIndex = 0, activeMode = 'drawing', drag = null, keyboardCell = { x: 0, y: 0 }, keyboardActive = false;
  let histories;
  const W = CreativeStudio.WIDTH, H = CreativeStudio.HEIGHT;
  function snapshot() { return ctx.getImageData(0, 0, W, H); }
  function blank() { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H); }
  function current() { return histories[activeMode]; }
  function ensureHistory() {
    if (histories) return;
    blank();
    const initial = snapshot();
    histories = { drawing: CreativeStudio.history(initial), pixels: CreativeStudio.history(initial) };
  }
  function updateHistory() {
    undo.disabled = !current().canUndo();
    redo.disabled = !current().canRedo();
  }
  function restore() { ctx.putImageData(current().current(), 0, 0); updateHistory(); }
  function commit() { current().commit(snapshot()); updateHistory(); }
  function cancelDrag() {
    if (!drag) return;
    const id = drag.id;
    drag = null;
    restore();
    if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
  }
  function settings() {
    return { mode: activeMode, tool: tool.value, colour: colour.value, size: Number(size.value), symmetry: symmetry.value };
  }
  function isShape(s) { return s.mode === 'drawing' && ['line', 'rectangle', 'ellipse'].includes(s.tool); }
  function eventPoint(event) {
    const r = canvas.getBoundingClientRect();
    return CreativeStudio.point((event.clientX - r.left) * W / r.width, (event.clientY - r.top) * H / r.height);
  }
  function showGuides() {
    get('studio-guide-v').hidden = !['vertical', 'both'].includes(symmetry.value);
    get('studio-guide-h').hidden = !['horizontal', 'both'].includes(symmetry.value);
  }
  function updateCursor() {
    cursor.hidden = activeMode !== 'pixels' || !keyboardActive;
    cursor.style.left = (keyboardCell.x * 100 / CreativeStudio.COLS) + '%';
    cursor.style.top = (keyboardCell.y * 100 / CreativeStudio.ROWS) + '%';
  }
  function modeControls() {
    const pixels = activeMode === 'pixels';
    for (const option of tool.options) {
      option.disabled = pixels && !['brush', 'eraser'].includes(option.value);
    }
    if (pixels && !['brush', 'eraser'].includes(tool.value)) tool.value = 'brush';
    get('studio-size-control').hidden = pixels;
    get('studio-grid').hidden = !pixels;
    get('studio-help').textContent = pixels
      ? 'Paint the grid with your mouse, finger or stylus. Keyboard: arrow keys move, Space paints.'
      : 'Draw with your mouse, finger or stylus. Choose a tool or turn on symmetry.';
    updateCursor();
    showGuides();
    updateHistory();
  }
  function updateSwatches() {
    swatches.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.colour === colour.value)));
  }
  function hideStudio() {
    if (histories) cancelDrag();
    studio.hidden = true;
    overview.hidden = false;
  }
  get('open-creative-studio').addEventListener('click', () => {
    if (!ctx) { status.textContent = 'Drawing is unavailable in this browser.'; }
    else { ensureHistory(); restore(); modeControls(); }
    overview.hidden = true;
    studio.hidden = false;
    get('studio-title').focus();
    window.scrollTo({ top: 0, behavior: 'instant' });
  });
  get('close-creative-studio').addEventListener('click', () => {
    hideStudio();
    get('open-creative-studio').focus();
    window.scrollTo({ top: 0, behavior: 'instant' });
  });
  get('back-home').addEventListener('click', hideStudio);
  get('home-link').addEventListener('click', hideStudio);
  get('studio-new-idea').addEventListener('click', () => {
    ideaIndex = (ideaIndex + 1) % ideas.length;
    get('studio-idea').textContent = ideas[ideaIndex];
  });
  if (ctx) {
    mode.addEventListener('change', () => {
      ensureHistory(); cancelDrag();
      activeMode = mode.value;
      keyboardActive = false;
      restore(); modeControls();
      status.textContent = activeMode === 'pixels' ? 'Pixel art canvas ready.' : 'Drawing canvas ready.';
    });
    swatches.forEach(button => button.addEventListener('click', () => {
      colour.value = button.dataset.colour;
      updateSwatches();
    }));
    colour.addEventListener('input', updateSwatches);
    size.addEventListener('input', () => { get('studio-size-value').textContent = size.value; });
    symmetry.addEventListener('change', showGuides);
    canvas.addEventListener('pointerdown', event => {
      if (drag || event.button !== 0 || !histories) return;
      event.preventDefault();
      canvas.focus();
      keyboardActive = false;
      updateCursor();
      const p = eventPoint(event), s = settings();
      drag = { id: event.pointerId, start: p, last: p, settings: s };
      canvas.setPointerCapture(event.pointerId);
      if (!isShape(s)) CreativeStudio.paint(ctx, p, p, s);
    });
    canvas.addEventListener('pointermove', event => {
      if (!drag || event.pointerId !== drag.id) return;
      const p = eventPoint(event);
      if (isShape(drag.settings)) {
        ctx.putImageData(current().current(), 0, 0);
        CreativeStudio.paint(ctx, drag.start, p, drag.settings);
      } else CreativeStudio.paint(ctx, drag.last, p, drag.settings);
      drag.last = p;
    });
    canvas.addEventListener('pointerup', event => {
      if (!drag || event.pointerId !== drag.id) return;
      const p = eventPoint(event);
      if (isShape(drag.settings)) {
        ctx.putImageData(current().current(), 0, 0);
        CreativeStudio.paint(ctx, drag.start, p, drag.settings);
      } else CreativeStudio.paint(ctx, drag.last, p, drag.settings);
      const id = drag.id;
      drag = null;
      commit();
      if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    });
    canvas.addEventListener('pointercancel', event => { if (drag && drag.id === event.pointerId) cancelDrag(); });
    canvas.addEventListener('lostpointercapture', event => { if (drag && drag.id === event.pointerId) cancelDrag(); });
    canvas.addEventListener('focus', () => { keyboardActive = true; updateCursor(); });
    canvas.addEventListener('blur', () => { keyboardActive = false; updateCursor(); });
    canvas.addEventListener('keydown', event => {
      if (!histories || activeMode !== 'pixels' || drag) return;
      const moves = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
      const move = moves[event.key];
      if (!move && event.key !== ' ') return;
      event.preventDefault();
      keyboardActive = true;
      if (move) {
        keyboardCell = CreativeStudio.point(keyboardCell.x + move[0], keyboardCell.y + move[1], CreativeStudio.COLS, CreativeStudio.ROWS);
        status.textContent = 'Row ' + (keyboardCell.y + 1) + ', column ' + (keyboardCell.x + 1) + '.';
      } else {
        if (event.repeat) return;
        const p = { x: (keyboardCell.x + .5) * W / CreativeStudio.COLS, y: (keyboardCell.y + .5) * H / CreativeStudio.ROWS };
        CreativeStudio.paint(ctx, p, p, settings());
        commit();
        status.textContent = 'Pixel updated.';
      }
      updateCursor();
    });
    undo.addEventListener('click', () => {
      cancelDrag();
      if (!histories || !current().canUndo()) return;
      current().undo(); restore(); status.textContent = 'Last change undone.';
    });
    redo.addEventListener('click', () => {
      cancelDrag();
      if (!histories || !current().canRedo()) return;
      current().redo(); restore(); status.textContent = 'Change restored.';
    });
    get('studio-clear').addEventListener('click', () => {
      ensureHistory(); cancelDrag(); blank(); commit();
      status.textContent = 'Canvas cleared. Undo to bring your picture back.';
    });
    get('studio-save').addEventListener('click', () => {
      ensureHistory(); cancelDrag();
      const link = document.createElement('a');
      link.download = activeMode === 'pixels' ? 'alfie-pixel-art.png' : 'alfie-drawing.png';
      link.href = canvas.toDataURL('image/png');
      link.click();
      status.textContent = 'Picture sent to your browser downloads.';
    });
  } else {
    for (const id of ['studio-mode', 'studio-tool', 'studio-colour', 'studio-size', 'studio-symmetry', 'studio-clear', 'studio-save']) get(id).disabled = true;
    swatches.forEach(button => { button.disabled = true; });
  }
}
