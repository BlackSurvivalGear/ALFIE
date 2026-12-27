const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const code = fs.readFileSync(path.join(__dirname, '..', 'gate.js'), 'utf8');
function setup() {
  const ids = ['home', 'discover', 'open-gate', 'password-gate', 'world-password',
    'password-feedback', 'cancel-gate', 'discover-title', 'back-home', 'home-link'];
  let focused = null;
  const elements = Object.fromEntries(ids.map(id => {
    const attrs = new Map();
    const listeners = {};
    return [id, {
      hidden: ['discover', 'password-gate'].includes(id),
      value: '', textContent: '', selected: false,
      addEventListener(type, fn) { listeners[type] = fn; },
      setAttribute(name, value) { attrs.set(name, value); },
      removeAttribute(name) { attrs.delete(name); },
      getAttribute(name) { return attrs.get(name); },
      focus() { focused = id; },
      select() { this.selected = true; },
      fire(type) {
        let prevented = false;
        listeners[type]({ preventDefault() { prevented = true; } });
        return prevented;
      }
    }];
  }));
  vm.runInNewContext(code, {
    document: { getElementById: id => elements[id] },
    window: { scrollTo() {} }
  });
  return { e: elements, focused: () => focused };
}

test('opens the password gate, rejects a wrong answer, and accepts the correct password', () => {
  const { e, focused } = setup();
  assert.equal(e.discover.hidden, true);
  e['open-gate'].fire('click');
  assert.equal(e['password-gate'].hidden, false);
  assert.equal(focused(), 'world-password');

  for (const wrong of ['', '12345', '1234567', ' 123456']) {
    e['world-password'].value = wrong;
    assert.equal(e['password-gate'].fire('submit'), true);
    assert.equal(e.discover.hidden, true);
    assert.equal(e['world-password'].getAttribute('aria-invalid'), 'true');
    assert.match(e['password-feedback'].textContent, /try again|another try/i);
  }
  e['world-password'].value = '123456';
  e['world-password'].fire('input');
  assert.equal(e['password-feedback'].textContent, '');
  assert.equal(e['password-gate'].fire('submit'), true);
  assert.equal(e.discover.hidden, false);
  assert.equal(e.home.hidden, true);
  assert.equal(e['world-password'].value, '');
  assert.equal(focused(), 'discover-title');
});

test('cancel and return links clear the entry and relock the world', () => {
  const { e, focused } = setup();
  e['open-gate'].fire('click');
  e['world-password'].value = 'partial';
  e['cancel-gate'].fire('click');
  assert.equal(e['password-gate'].hidden, true);
  assert.equal(e['world-password'].value, '');
  assert.equal(focused(), 'open-gate');
  for (const link of ['back-home', 'home-link']) {
    e['open-gate'].fire('click');
    e['world-password'].value = '123456';
    e['password-gate'].fire('submit');
    assert.equal(e.discover.hidden, false);
    assert.equal(e[link].fire('click'), true);
    assert.equal(e.discover.hidden, true);
    assert.equal(e.home.hidden, false);
    assert.equal(e['open-gate'].hidden, false);
  }
});
