'use strict';

const NumberLab = (() => {
  const levels = ['starter', 'challenge', 'advanced'];
  const modes = ['patterns', 'arithmetic', 'logic', 'magic'];
  const question = (prompt, expression, answer, hint, explanation) =>
    ({ prompt, expression, answer, hint, explanation });
  const seq = (expression, answer, hint, explanation) =>
    question('What number comes next?', expression, answer, hint, explanation);
  const calc = (expression, answer, hint, explanation) =>
    question('Work out the answer.', expression, answer, hint, explanation);
  const logic = (prompt, answer, hint, explanation) =>
    question(prompt, '', answer, hint, explanation);
  const bank = {
    patterns: {
      starter: [
        seq('2, 4, 6, 8, ?', 10, 'Look at the difference between neighbours.', 'Each number increases by 2. 8 + 2 = 10.'),
        seq('5, 10, 15, 20, ?', 25, 'Count in fives.', 'Add 5 each time. 20 + 5 = 25.'),
        seq('30, 27, 24, 21, ?', 18, 'The numbers are getting smaller.', 'Subtract 3 each time. 21 − 3 = 18.')
      ],
      challenge: [
        seq('3, 6, 12, 24, ?', 48, 'What happens if you multiply by 2?', 'Each number doubles. 24 × 2 = 48.'),
        seq('1, 4, 9, 16, ?', 25, 'Try multiplying a number by itself.', 'These are square numbers: 1², 2², 3², 4² and 5² = 25.'),
        seq('2, 5, 10, 17, ?', 26, 'The differences are 3, 5 and 7.', 'The next difference is 9. 17 + 9 = 26.')
      ],
      advanced: [
        seq('1, 1, 2, 3, 5, 8, ?', 13, 'Add the previous two numbers.', 'In this Fibonacci pattern, 5 + 8 = 13.'),
        seq('1, 8, 27, 64, ?', 125, 'Try cubing the whole numbers: 1 × 1 × 1, 2 × 2 × 2…', 'The terms are 1³, 2³, 3³, 4³ and 5³ = 125.'),
        seq('2, 6, 12, 20, 30, ?', 42, 'Multiply consecutive whole numbers: 1 × 2, 2 × 3…', 'The next product is 6 × 7 = 42.')
      ]
    },
    arithmetic: {
      starter: [
        calc('37 + 25', 62, 'Add 20, then 5.', '37 + 20 = 57; 57 + 5 = 62.'),
        calc('72 − 38', 34, 'Subtract 40, then add 2.', '72 − 40 + 2 = 34.'),
        calc('8 × 7', 56, 'Think of seven lots of eight.', '8 multiplied by 7 is 56.')
      ],
      challenge: [
        calc('144 ÷ 12', 12, 'Which number multiplied by 12 makes 144?', '12 × 12 = 144, so 144 ÷ 12 = 12.'),
        calc('6 × (9 + 4)', 78, 'Work out the brackets first.', '9 + 4 = 13, then 6 × 13 = 78.'),
        calc('25% of 360', 90, '25% means one quarter.', '360 ÷ 4 = 90.')
      ],
      advanced: [
        calc('18² − 12²', 180, 'Square each number, then subtract.', '324 − 144 = 180.'),
        calc('3/8 of 240 + 15% of 200', 120, 'Work out each part separately.', '90 + 30 = 120.'),
        calc('7 × (48 − 13) + 36 ÷ 4', 254, 'Brackets first, then multiplication and division.', '7 × 35 + 9 = 245 + 9 = 254.')
      ]
    },
    logic: {
      starter: [
        logic('You have 4 boxes. Each box contains 6 pencils. How many pencils altogether?', 24, 'Add 6 four times.', '4 × 6 = 24 pencils.'),
        logic('A bus leaves at 10:00 and arrives at 10:35. How many minutes did the journey take?', 35, 'Both times are within the same hour.', 'From 10:00 to 10:35 is 35 minutes.'),
        logic('Four children share 28 stickers equally. How many does each child receive?', 7, 'Divide 28 into four equal groups.', '28 ÷ 4 = 7 stickers each.')
      ],
      challenge: [
        logic('I am a two-digit number. My tens digit is 3 and my digits add up to 10. What number am I?', 37, 'What must you add to 3 to make 10?', 'The units digit is 7, so the number is 37.'),
        logic('There are chickens and rabbits in a pen: 5 animals and 14 legs altogether. How many rabbits are there?', 2, 'Five chickens would have ten legs. Each rabbit adds two more.', 'Four extra legs mean two rabbits and three chickens.'),
        logic('A train has 8 carriages. Each holds 45 passengers. There are 275 passengers on board. How many seats are empty?', 85, 'Find the total capacity, then subtract 275.', '8 × 45 − 275 = 360 − 275 = 85.')
      ],
      advanced: [
        logic('I am the smallest positive whole number divisible by both 12 and 18. What number am I?', 36, 'List the multiples of 12 and 18 until one matches.', '36 = 12 × 3 = 18 × 2. It is their lowest common multiple.'),
        logic('Three consecutive whole numbers add up to 93. What is the largest?', 32, 'The middle number is their average.', '93 ÷ 3 = 31. The numbers are 30, 31 and 32.'),
        logic('A number doubles, then increases by 17, giving 93. What was the original number?', 38, 'Reverse the steps: subtract, then divide.', '(93 − 17) ÷ 2 = 38.')
      ]
    }
  };

  function magic(level, index) {
    const advanced = level === 'advanced';
    const base = advanced
      ? [[16, 2, 3, 13], [5, 11, 10, 8], [9, 7, 6, 12], [4, 14, 15, 1]]
      : [[8, 1, 6], [3, 5, 7], [4, 9, 2]];
    const n = base.length;
    const offset = level === 'starter' ? index : level === 'challenge' ? 10 + index * 3 : index * 4;
    const grid = base.map(row => row.map(value => value + offset));
    const row = index % n;
    const col = (index + 1) % n;
    const answer = grid[row][col];
    const total = (advanced ? 34 : 15) + n * offset;
    const known = grid[row].reduce((sum, value, c) => sum + (c === col ? 0 : value), 0);
    grid[row][col] = null;
    return {
      prompt: 'Find the missing number. Every row, column and diagonal adds up to ' + total + '.',
      expression: '', grid, answer, total,
      hint: 'Add the other numbers in the row with the question mark, then subtract that sum from ' + total + '.',
      explanation: total + ' − ' + known + ' = ' + answer + '. The completed row adds up to ' + total + '.'
    };
  }

  const count = 3;
  function getQuestion(mode, level, index) {
    if (!modes.includes(mode) || !levels.includes(level) || !Number.isInteger(index) || index < 0) {
      throw new RangeError('Unknown activity, difficulty or puzzle index');
    }
    const offset = index % count;
    return { ...(mode === 'magic' ? magic(level, offset) : bank[mode][level][offset]),
      id: mode + ':' + level + ':' + offset };
  }
  function checkAnswer(value, expected) {
    const trimmed = String(value).trim();
    if (!/^\d+$/.test(trimmed) || !Number.isSafeInteger(Number(trimmed))) return 'invalid';
    return Number(trimmed) === expected ? 'correct' : 'retry';
  }
  return { modes, levels, count, getQuestion, checkAnswer };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = NumberLab;

if (typeof document !== 'undefined') {
  const get = id => document.getElementById(id);
  const overview = get('activity-overview');
  const panel = get('number-lab');
  const mode = get('lab-mode');
  const level = get('lab-level');
  const answer = get('lab-answer');
  const feedback = get('lab-feedback');
  const check = get('lab-check');
  const hint = get('lab-hint');
  const hintText = get('lab-hint-text');
  const next = get('lab-next');
  const solved = new Set();
  const positions = new Map();
  let current;

  function key() { return mode.value + ':' + level.value; }
  function setHint(visible) {
    hintText.hidden = !visible;
    hint.setAttribute('aria-expanded', String(visible));
    hint.textContent = visible ? 'Hide hint' : 'Show hint';
  }
  function render() {
    const index = positions.get(key()) || 0;
    current = NumberLab.getQuestion(mode.value, level.value, index);
    get('lab-position').textContent = 'Puzzle ' + (index % NumberLab.count + 1) + ' of ' + NumberLab.count;
    get('lab-prompt').textContent = current.prompt;
    const expression = get('lab-expression');
    expression.textContent = current.expression;
    expression.hidden = !current.expression;
    const grid = get('lab-grid');
    const gridBody = get('lab-grid-body');
    gridBody.replaceChildren();
    grid.hidden = !current.grid;
    if (current.grid) {
      current.grid.forEach(row => {
        const tr = document.createElement('tr');
        row.forEach(value => {
          const td = document.createElement('td');
          td.textContent = value === null ? '?' : String(value);
          if (value === null) {
            td.className = 'lab-missing';
            td.setAttribute('aria-label', 'Missing number');
          }
          tr.appendChild(td);
        });
        gridBody.appendChild(tr);
      });
    }
    answer.value = '';
    answer.readOnly = false;
    answer.removeAttribute('aria-invalid');
    check.disabled = false;
    feedback.textContent = '';
    feedback.removeAttribute('data-result');
    hintText.textContent = current.hint;
    setHint(false);
    get('lab-solved').textContent = String(solved.size);
  }
  function showOverview() {
    panel.hidden = true;
    overview.hidden = false;
  }
  get('open-number-lab').addEventListener('click', () => {
    overview.hidden = true;
    panel.hidden = false;
    render();
    get('lab-title').focus();
    window.scrollTo({ top: 0, behavior: 'instant' });
  });
  get('close-number-lab').addEventListener('click', () => {
    showOverview();
    get('open-number-lab').focus();
    window.scrollTo({ top: 0, behavior: 'instant' });
  });
  get('back-home').addEventListener('click', showOverview);
  get('home-link').addEventListener('click', showOverview);
  mode.addEventListener('change', render);
  level.addEventListener('change', render);
  hint.addEventListener('click', () => setHint(hintText.hidden));
  next.addEventListener('click', () => {
    positions.set(key(), ((positions.get(key()) || 0) + 1) % NumberLab.count);
    render();
    answer.focus();
  });
  answer.addEventListener('input', () => {
    answer.removeAttribute('aria-invalid');
    feedback.textContent = '';
    feedback.removeAttribute('data-result');
  });
  get('lab-form').addEventListener('submit', event => {
    event.preventDefault();
    if (check.disabled || !current) return;
    const result = NumberLab.checkAnswer(answer.value, current.answer);
    if (result === 'correct') {
      solved.add(current.id);
      get('lab-solved').textContent = String(solved.size);
      feedback.textContent = 'Well done, Alfie! ' + current.explanation;
      feedback.setAttribute('data-result', 'correct');
      answer.removeAttribute('aria-invalid');
      answer.readOnly = true;
      check.disabled = true;
      next.focus();
    } else {
      feedback.textContent = result === 'invalid' ? 'Enter a whole number to check your answer.' : 'Not quite. Try again, or use a hint.';
      feedback.setAttribute('data-result', 'retry');
      answer.setAttribute('aria-invalid', 'true');
      answer.focus();
      answer.select();
    }
  });
}
