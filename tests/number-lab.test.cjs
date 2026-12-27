const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const lab = require('../number-lab.js');
const ROOT = path.join(__dirname, '..');

test('all 36 puzzles have unique IDs, clear content and expected answers', () => {
  const expected = {
    patterns: [[10, 25, 18], [48, 25, 26], [13, 125, 42]],
    arithmetic: [[62, 34, 56], [12, 78, 90], [180, 120, 254]],
    logic: [[24, 35, 7], [37, 2, 85], [36, 32, 38]],
    magic: [[1, 8, 6], [11, 20, 20], [2, 14, 20]]
  };
  const ids = new Set();
  for (const mode of lab.modes) {
    lab.levels.forEach((level, l) => {
      for (let i = 0; i < lab.count; i++) {
        const q = lab.getQuestion(mode, level, i);
        assert.ok(q.prompt && q.hint && q.explanation);
        assert.equal(q.answer, expected[mode][l][i], q.id);
        assert.equal(lab.checkAnswer(String(q.answer), q.answer), 'correct');
        assert.equal(lab.checkAnswer(String(q.answer + 1), q.answer), 'retry');
        assert.equal(lab.getQuestion(mode, level, i + lab.count).id, q.id);
        ids.add(q.id);
      }
    });
  }
  assert.equal(ids.size, 36);
});

test('every magic square has one blank and correct row, column and diagonal sums', () => {
  const sum = row => row.reduce((a,b) => a+b, 0);
  for (const level of lab.levels) {
    for (let i = 0; i < lab.count; i++) {
      const q = lab.getQuestion('magic', level, i);
      assert.equal(q.grid.flat().filter(v => v === null).length, 1);
      const completed = q.grid.map(row => row.map(v => v === null ? q.answer : v));
      const n = completed.length;
      for (let r = 0; r < n; r++) {
        assert.equal(sum(completed[r]), q.total);
        assert.equal(sum(completed.map(row => row[r])), q.total);
      }
      assert.equal(sum(completed.map((row, i) => row[i])), q.total);
      assert.equal(sum(completed.map((row, i) => row[n - i - 1])), q.total);
      assert.equal(new Set(completed.flat()).size, n * n);
    }
  }
});

test('answer checking handles spaces and leading zeros but rejects non-integers or empty input', () => {
  assert.equal(lab.checkAnswer(' 0010 ', 10), 'correct');
  for (const value of ['', ' ', '10.0', '1e1', '0xA', '10abc', '999999999999999999999']) {
    assert.equal(lab.checkAnswer(value, 10), 'invalid');
  }
  assert.throws(() => lab.getQuestion('fake', 'starter', 0), RangeError);
  assert.throws(() => lab.getQuestion('patterns', 'fake', 0), RangeError);
  assert.throws(() => lab.getQuestion('patterns', 'starter', -1), RangeError);
});

function setup() {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  let focused = null;
  function element(id, hidden = false) {
    const listeners = new Map();
    const attrs = new Map();
    return {
      hidden, value: '', textContent: '', children: [], disabled: false,
      readOnly: false, selected: false,
      addEventListener(type, fn) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(fn);
      },
      setAttribute(name, value) { attrs.set(name, value); },
      removeAttribute(name) { attrs.delete(name); },
      getAttribute(name) { return attrs.get(name); },
      focus() { focused = id; },
      select() { this.selected = true; },
      replaceChildren() { this.children = []; },
      appendChild(child) { this.children.push(child); },
      fire(type) {
        let prevented = false;
        for (const callback of listeners.get(type) || []) callback({ preventDefault() { prevented = true; } });
        return prevented;
      }
    };
  }
  const elements = Object.fromEntries([...html.matchAll(/<[^>]*\bid="([^"]+)"[^>]*>/g)].map(m =>
    [m[1], element(m[1], /\bhidden(?:\s|>)/.test(m[0]))]));
  elements['lab-mode'].value = 'patterns';
  elements['lab-level'].value = 'starter';
  const context = vm.createContext({
    document: {
      getElementById: id => elements[id],
      createElement: tag => element(tag)
    },
    window: { scrollTo() {} }
  });
  for (const file of ['gate.js', 'number-lab.js']) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, file), 'utf8'), context);
  }
  return { e: elements, focused: () => focused };
}

test('integrated entrance, activity navigation, retry, hints, scoring, and relock', () => {
  const { e, focused } = setup();
  assert.equal(e.discover.hidden, true);
  assert.equal(e['number-lab'].hidden, true);
  e['open-gate'].fire('click');
  e['world-password'].value = '123456';
  e['password-gate'].fire('submit');
  assert.equal(e.discover.hidden, false);
  e['open-number-lab'].fire('click');
  assert.equal(e['number-lab'].hidden, false);
  assert.equal(e['activity-overview'].hidden, true);
  assert.equal(focused(), 'lab-title');
  assert.match(e['lab-expression'].textContent, /2, 4, 6/);
  e['lab-hint'].fire('click');
  assert.equal(e['lab-hint-text'].hidden, false);
  assert.equal(e['lab-hint'].getAttribute('aria-expanded'), 'true');
  e['lab-hint'].fire('click');
  assert.equal(e['lab-hint-text'].hidden, true);
  e['lab-answer'].value = '9';
  assert.equal(e['lab-form'].fire('submit'), true);
  assert.match(e['lab-feedback'].textContent, /Try again/);
  assert.equal(e['lab-solved'].textContent, '0');
  e['lab-answer'].value = '10';
  e['lab-answer'].fire('input');
  e['lab-form'].fire('submit');
  assert.match(e['lab-feedback'].textContent, /Well done/);
  assert.equal(e['lab-solved'].textContent, '1');
  assert.equal(e['lab-check'].disabled, true);
  assert.equal(focused(), 'lab-next');
  e['lab-form'].fire('submit');
  assert.equal(e['lab-solved'].textContent, '1');
  e['lab-next'].fire('click');
  assert.match(e['lab-position'].textContent, /Puzzle 2 of 3/);
  assert.equal(e['lab-answer'].readOnly, false);
  e['lab-mode'].value = 'magic';
  e['lab-mode'].fire('change');
  assert.equal(e['lab-grid'].hidden, false);
  assert.equal(e['lab-grid-body'].children.length, 3);
  e['lab-level'].value = 'advanced';
  e['lab-level'].fire('change');
  assert.equal(e['lab-grid-body'].children.length, 4);
  e['close-number-lab'].fire('click');
  assert.equal(e['activity-overview'].hidden, false);
  assert.equal(e['number-lab'].hidden, true);
  e['open-number-lab'].fire('click');
  e['back-home'].fire('click');
  assert.equal(e.discover.hidden, true);
  assert.equal(e.home.hidden, false);
  assert.equal(e['number-lab'].hidden, true);
  assert.equal(e['activity-overview'].hidden, false);
  e['open-gate'].fire('click');
  e['world-password'].value = '123456';
  e['password-gate'].fire('submit');
  assert.equal(e.discover.hidden, false);
  assert.equal(e['activity-overview'].hidden, false);
});

test('revisiting and solving the same puzzle does not inflate the solved count', () => {
  const { e } = setup();
  e['open-gate'].fire('click');
  e['world-password'].value = '123456';
  e['password-gate'].fire('submit');
  e['open-number-lab'].fire('click');
  for (let round = 0; round < 2; round++) {
    for (const correct of ['10', '25', '18']) {
      e['lab-answer'].value = correct;
      e['lab-form'].fire('submit');
      e['lab-next'].fire('click');
    }
    assert.equal(e['lab-solved'].textContent, '3');
  }
});
