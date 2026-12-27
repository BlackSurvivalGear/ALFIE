'use strict';

const WorldBuilder = (() => {
  const WIDTH = 12, HEIGHT = 8, BUDGET = 3000;
  const tiles = {
    empty: { label: 'Remove', icon: '✕', cost: 0 },
    road: { label: 'Road', icon: '╋', cost: 15 },
    rail: { label: 'Railway', icon: '═', cost: 25 },
    house: { label: 'Home', icon: '🏠', cost: 80 },
    park: { label: 'Park', icon: '🌳', cost: 40 },
    school: { label: 'School', icon: '🏫', cost: 200 },
    hospital: { label: 'Hospital', icon: '🏥', cost: 300 },
    station: { label: 'Rail station', icon: '🚉', cost: 150 }
  };
  const names = Object.keys(tiles);
  function blank() { return Array(WIDTH * HEIGHT).fill('empty'); }
  function stats(map) {
    const count = Object.fromEntries(names.map(name => [name, 0]));
    let spent = 0;
    for (const tile of map) { count[tile]++; spent += tiles[tile].cost; }
    return { budget: BUDGET - spent, residents: count.house * 4, roads: count.road,
      rails: count.rail, services: count.park + count.school + count.hospital + count.station };
  }
  function validMap(map) {
    return Array.isArray(map) && map.length === WIDTH * HEIGHT &&
      map.every(tile => typeof tile === 'string' && names.includes(tile)) && stats(map).budget >= 0;
  }
  function place(map, index, tile) {
    if (!Number.isInteger(index) || index < 0 || index >= map.length || !names.includes(tile))
      return { ok: false, reason: 'invalid' };
    if (map[index] === tile) return { ok: false, reason: 'same' };
    if (stats(map).budget + tiles[map[index]].cost < tiles[tile].cost)
      return { ok: false, reason: 'budget' };
    const next = map.slice();
    next[index] = tile;
    return { ok: true, map: next };
  }
  function neighbours(index) {
    const x = index % WIDTH, y = Math.floor(index / WIDTH);
    return [y > 0 ? index - WIDTH : -1, x < WIDTH - 1 ? index + 1 : -1,
      y < HEIGHT - 1 ? index + WIDTH : -1, x > 0 ? index - 1 : -1];
  }
  const roadGlyphs = ['╋','╵','╶','└','╷','│','┌','├','╴','┘','─','┴','┐','┤','┬','┼'];
  const railGlyphs = ['═','║','═','╚','║','║','╔','╠','═','╝','═','╩','╗','╣','╦','╬'];
  function glyph(map, index) {
    const type = map[index];
    if (type === 'empty') return '';
    if (type !== 'road' && type !== 'rail') return tiles[type].icon;
    const mask = neighbours(index).reduce((bits, neighbour, direction) =>
      bits | (neighbour >= 0 && (map[neighbour] === type || (type === 'rail' && map[neighbour] === 'station')) ? 1 << direction : 0), 0);
    return (type === 'road' ? roadGlyphs : railGlyphs)[mask];
  }
  function load(raw) {
    try {
      const data = JSON.parse(raw);
      if (!data || !validMap(data.map) || typeof data.name !== 'string') return null;
      return { map: data.map, name: data.name.slice(0, 40).trim() || 'Alfie City' };
    } catch { return null; }
  }
  function csv(map) {
    const rows = ['Row,' + Array.from({ length: WIDTH }, (_, i) => i + 1).join(',')];
    for (let r = 0; r < HEIGHT; r++) {
      rows.push((r + 1) + ',' + map.slice(r * WIDTH, (r + 1) * WIDTH).map(t => t === 'empty' ? '' : tiles[t].label).join(','));
    }
    return rows.join('\r\n') + '\r\n';
  }
  return { WIDTH, HEIGHT, BUDGET, tiles, blank, stats, validMap, place, neighbours, glyph, load, csv };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = WorldBuilder;

if (typeof document !== 'undefined') {
  const get = id => document.getElementById(id);
  const panel = get('world-builder'), overview = get('activity-overview');
  const nameInput = get('world-name'), status = get('world-status'), undo = get('world-undo');
  const mapNode = get('world-map'), toolsNode = get('world-tools');
  const model = WorldBuilder, storageKey = 'alfie-world-builder-v1';
  let map = model.blank(), selected = 'road', name = 'Alfie City', history = [], focusIndex = 0;
  let storageAvailable = false, built = false;
  const cells = [], buttons = [];
  function save() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(storageKey, JSON.stringify({ map, name }));
        storageAvailable = true;
      }
    } catch { storageAvailable = false; }
  }
  function loadSaved() {
    try {
      if (typeof localStorage === 'undefined') return;
      const data = model.load(localStorage.getItem(storageKey));
      if (data) { map = data.map; name = data.name; }
    } catch { /* The planner still works without browser storage. */ }
  }
  function remember() {
    history.push(map.slice());
    if (history.length > 40) history.shift();
  }
  function displayName() {
    get('world-map-name').textContent = name;
  }
  function render() {
    const values = model.stats(map);
    for (const [key, value] of Object.entries(values)) get('world-' + key).textContent = String(value);
    cells.forEach((cell, i) => {
      cell.textContent = model.glyph(map, i);
      cell.setAttribute('data-tile', map[i]);
      cell.setAttribute('aria-label', 'Row ' + (Math.floor(i / model.WIDTH) + 1) + ', column ' + (i % model.WIDTH + 1) + ': ' + (map[i] === 'empty' ? 'Empty land' : model.tiles[map[i]].label));
    });
    for (const [tile, button] of buttons) button.setAttribute('aria-pressed', String(tile === selected));
    undo.disabled = history.length === 0;
    displayName();
  }
  function selectCell(index) {
    cells[focusIndex].tabIndex = -1;
    focusIndex = index;
    cells[focusIndex].tabIndex = 0;
  }
  function buildAt(index) {
    const result = model.place(map, index, selected);
    if (!result.ok) {
      status.textContent = result.reason === 'budget' ? 'Not enough credits for this tile. Remove something or choose a smaller building.' : 'This square already has that tile.';
      return;
    }
    remember();
    map = result.map;
    save();
    render();
    status.textContent = (selected === 'empty' ? 'Tile removed; credits returned.' : model.tiles[selected].label + ' placed.') +
      (storageAvailable ? ' City saved on this browser.' : ' City is kept until this page closes.');
  }
  function initialise() {
    if (built) return;
    built = true;
    loadSaved();
    nameInput.value = name;
    for (const tile of ['road', 'rail', 'house', 'park', 'school', 'hospital', 'station', 'empty']) {
      const info = model.tiles[tile], button = document.createElement('button');
      button.type = 'button'; button.className = 'world-tool';
      const icon = document.createElement('span'); icon.textContent = info.icon; icon.setAttribute('aria-hidden', 'true');
      const title = document.createElement('span'); title.textContent = info.label;
      const cost = document.createElement('span'); cost.className = 'world-tool-cost'; cost.textContent = tile === 'empty' ? 'Refund' : String(info.cost);
      button.appendChild(icon); button.appendChild(title); button.appendChild(cost);
      button.addEventListener('click', () => {
        selected = tile; render();
        status.textContent = info.label + ' selected. Choose a square.';
      });
      toolsNode.appendChild(button); buttons.push([tile, button]);
    }
    map.forEach((_, index) => {
      const cell = document.createElement('button'); cell.type = 'button'; cell.className = 'world-cell'; cell.tabIndex = index === 0 ? 0 : -1;
      cell.addEventListener('click', () => { selectCell(index); buildAt(index); });
      cell.addEventListener('focus', () => selectCell(index));
      cell.addEventListener('keydown', event => {
        const direction = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'].indexOf(event.key);
        if (direction < 0) return;
        event.preventDefault();
        const next = model.neighbours(index)[direction];
        if (next >= 0) { selectCell(next); cells[next].focus(); }
      });
      mapNode.appendChild(cell); cells.push(cell);
    });
    render();
  }
  function hideWorld() { panel.hidden = true; overview.hidden = false; }
  get('open-world-builder').addEventListener('click', () => {
    initialise(); overview.hidden = true; panel.hidden = false;
    get('world-title').focus(); window.scrollTo({ top: 0, behavior: 'instant' });
  });
  get('close-world-builder').addEventListener('click', () => {
    hideWorld(); get('open-world-builder').focus(); window.scrollTo({ top: 0, behavior: 'instant' });
  });
  get('back-home').addEventListener('click', hideWorld);
  get('home-link').addEventListener('click', hideWorld);
  nameInput.addEventListener('input', () => {
    name = nameInput.value.slice(0, 40).trim() || 'Alfie City';
    displayName(); save();
  });
  undo.addEventListener('click', () => {
    if (!history.length) return;
    map = history.pop(); save(); render(); status.textContent = 'Last change undone.';
  });
  get('world-reset').addEventListener('click', () => {
    if (map.every(tile => tile === 'empty')) return;
    remember(); map = model.blank(); save(); render(); status.textContent = 'City cleared. Undo to restore it.';
  });
  get('world-export').addEventListener('click', () => {
    const link = document.createElement('a');
    link.download = (name.replace(/[^a-zA-Z0-9 _-]/g, '').trim() || 'Alfie City') + '-plan.csv';
    link.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(model.csv(map));
    link.click(); status.textContent = 'City plan sent to your browser downloads.';
  });
}
