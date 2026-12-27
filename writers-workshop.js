'use strict';

const WritersWorkshop = (() => {
  const MAX_PROJECTS = 30, MAX_TITLE = 100, MAX_BODY = 30000, MAX_NOTES = 5000;
  const activities = {
    story: {
      label: 'Story',
      guide: 'Who is your main character? Where does it happen? What problem will they solve? How will the story end?',
      prompts: [
        'A young explorer discovers a secret door in a library. Where does it lead?',
        'A robot finds a mysterious number sequence that changes its world.',
        'Design an imaginary city where every building has a special purpose. Tell the story of its first day.',
        'A railway journey takes an unexpected turn when the train reaches a station nobody has seen before.'
      ]
    },
    article: {
      label: 'Newspaper article',
      guide: 'Give your article a headline. Cover who, what, where, when and why. Finish with an interesting detail.',
      prompts: [
        'Write a front-page report about the opening of a new railway in an imaginary city.',
        'Report on a fictional maths competition and its unusual winning puzzle.',
        'Write a newspaper story about the discovery of a new planet.',
        'Imagine a city has built a giant public park. Write an article announcing its opening.'
      ]
    },
    report: {
      label: 'Fact file / report',
      guide: 'Use a title, clear sections and useful facts. Separate real facts you know from invented details.',
      prompts: [
        'Create a fact file about a planet, with headings for size, location and interesting features.',
        'Write a report comparing two invented transport systems. Include numbers and reasons for your choice.',
        'Design a fact file for an imaginary animal: its habitat, food and remarkable abilities.',
        'Explain how symmetry appears in nature, art and buildings.'
      ]
    },
    instructions: {
      label: 'Instructions',
      guide: 'List what is needed, write the steps in order, and explain how to check the result.',
      prompts: [
        'Write step-by-step instructions for making a symmetrical drawing.',
        'Explain how to solve a number pattern so somebody else could follow your method.',
        'Write a guide for organising a collection of books by category.',
        'Explain how to design a city with homes, schools, parks and transport.'
      ]
    },
    free: {
      label: 'Free writing',
      guide: 'Choose your own subject. Plan if it helps, and write in whatever order works for you.',
      prompts: [
        'Invent something that would make the world a more interesting place.',
        'Describe a place that exists only in your imagination.',
        'Create a list of ten amazing things and explain why each is special.',
        'Write anything you choose. There is no right or wrong subject.'
      ]
    }
  };
  const genres = Object.keys(activities);
  function create(id, genre = 'story') {
    if (!genres.includes(genre)) genre = 'story';
    return { id, title: '', body: '', notes: '', genre, prompt: 0 };
  }
  function fresh() { return { projects: [create(1)], active: 1, nextId: 2 }; }
  function validate(raw) {
    try {
      const data = JSON.parse(raw);
      if (!data || !Array.isArray(data.projects) || !data.projects.length || data.projects.length > MAX_PROJECTS) return null;
      const seen = new Set();
      for (const p of data.projects) {
        if (!p || !Number.isSafeInteger(p.id) || p.id <= 0 || seen.has(p.id) ||
            !genres.includes(p.genre) || !Number.isInteger(p.prompt) || p.prompt < 0 || p.prompt >= activities[p.genre].prompts.length ||
            typeof p.title !== 'string' || p.title.length > MAX_TITLE ||
            typeof p.body !== 'string' || p.body.length > MAX_BODY ||
            typeof p.notes !== 'string' || p.notes.length > MAX_NOTES) return null;
        seen.add(p.id);
      }
      if (!seen.has(data.active) || !Number.isSafeInteger(data.nextId) || data.nextId <= Math.max(...seen) || data.nextId >= Number.MAX_SAFE_INTEGER) return null;
      return { projects: data.projects.map(p => ({id:p.id, title:p.title, body:p.body, notes:p.notes, genre:p.genre, prompt:p.prompt})),
        active: data.active, nextId: data.nextId };
    } catch { return null; }
  }
  function counts(body) {
    const words = body.match(/[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu) || [];
    const paragraphs = body.trim() ? body.trim().split(/\r?\n\s*\r?\n/).filter(part => part.trim()).length : 0;
    return { words: words.length, paragraphs };
  }
  function label(p) { return p.title.trim() || 'Untitled ' + activities[p.genre].label.toLowerCase(); }
  function filename(p) {
    const base = label(p).replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 80) || 'Alfie-writing';
    return base + '.txt';
  }
  function exportText(p) { return (p.title.trim() ? p.title.trim() + '\n\n' : '') + p.body; }
  return { activities, genres, MAX_PROJECTS, MAX_TITLE, MAX_BODY, MAX_NOTES, create, fresh, validate, counts, label, filename, exportText };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = WritersWorkshop;

if (typeof document !== 'undefined') {
  const get = id => document.getElementById(id);
  const model = WritersWorkshop, key = 'alfie-writers-workshop-v1';
  const panel = get('writers-workshop'), overview = get('activity-overview');
  const select = get('writer-project'), genre = get('writer-genre'), title = get('writer-document-title');
  const body = get('writer-body'), notes = get('writer-notes'), status = get('writer-status');
  const confirmation = get('writer-delete-confirm'), newButton = get('writer-new');
  let state = model.fresh(), loaded = false;
  function active() { return state.projects.find(p => p.id === state.active); }
  function save(message = 'Saved on this browser.') {
    try {
      if (typeof localStorage === 'undefined') throw new Error('Storage unavailable');
      localStorage.setItem(key, JSON.stringify(state));
      status.textContent = message;
    } catch { status.textContent = 'Browser storage is unavailable. Download your writing before closing the page.'; }
  }
  function load() {
    if (loaded) return;
    loaded = true;
    try {
      if (typeof localStorage === 'undefined') throw new Error('Storage unavailable');
      const raw = localStorage.getItem(key);
      if (raw !== null) {
        const saved = model.validate(raw);
        if (saved) { state = saved; status.textContent = 'Your saved projects are ready.'; }
        else status.textContent = 'Saved projects could not be read. Starting a new workspace.';
      }
    } catch { status.textContent = 'Browser storage is unavailable. Download your writing before closing the page.'; }
  }
  function updateCounts() {
    const c = model.counts(active().body);
    get('writer-words').textContent = String(c.words);
    get('writer-paragraphs').textContent = String(c.paragraphs);
  }
  function updatePrompt() {
    const p = active(), activity = model.activities[p.genre];
    get('writer-prompt').textContent = activity.prompts[p.prompt];
    get('writer-plan-guide').textContent = activity.guide;
  }
  function updateProjects() {
    select.replaceChildren();
    for (const p of state.projects) {
      const option = document.createElement('option');
      option.value = String(p.id);
      option.textContent = model.label(p);
      select.appendChild(option);
    }
    select.value = String(state.active);
    newButton.disabled = state.projects.length >= model.MAX_PROJECTS;
  }
  function render() {
    const p = active();
    updateProjects(); genre.value = p.genre; title.value = p.title; body.value = p.body; notes.value = p.notes;
    confirmation.hidden = true;
    updatePrompt(); updateCounts();
  }
  function hideWorkshop() { panel.hidden = true; overview.hidden = false; confirmation.hidden = true; }
  get('open-writers-workshop').addEventListener('click', () => {
    load(); render(); overview.hidden = true; panel.hidden = false;
    get('writer-title').focus(); window.scrollTo({ top: 0, behavior: 'instant' });
  });
  get('close-writers-workshop').addEventListener('click', () => {
    hideWorkshop(); get('open-writers-workshop').focus(); window.scrollTo({ top: 0, behavior: 'instant' });
  });
  get('back-home').addEventListener('click', hideWorkshop);
  get('home-link').addEventListener('click', hideWorkshop);
  newButton.addEventListener('click', () => {
    if (state.projects.length >= model.MAX_PROJECTS) return;
    const p = model.create(state.nextId++, active().genre);
    state.projects.push(p); state.active = p.id; render(); save('New project created and saved.'); title.focus();
  });
  select.addEventListener('change', () => {
    const id = Number(select.value);
    if (!state.projects.some(p => p.id === id)) return;
    state.active = id; render(); save();
  });
  genre.addEventListener('change', () => {
    if (!model.genres.includes(genre.value)) return;
    const p = active(); p.genre = genre.value; p.prompt = 0;
    updatePrompt(); updateProjects(); confirmation.hidden = true; save();
  });
  get('writer-next-prompt').addEventListener('click', () => {
    const p = active(); p.prompt = (p.prompt + 1) % model.activities[p.genre].prompts.length;
    updatePrompt(); save();
  });
  title.addEventListener('input', () => {
    active().title = title.value.slice(0, model.MAX_TITLE); updateProjects(); save();
  });
  body.addEventListener('input', () => {
    active().body = body.value.slice(0, model.MAX_BODY); updateCounts(); save();
  });
  notes.addEventListener('input', () => {
    active().notes = notes.value.slice(0, model.MAX_NOTES); save();
  });
  get('writer-delete').addEventListener('click', () => { confirmation.hidden = false; get('writer-delete-no').focus(); });
  get('writer-delete-no').addEventListener('click', () => { confirmation.hidden = true; get('writer-delete').focus(); });
  get('writer-delete-yes').addEventListener('click', () => {
    const p = active();
    state.projects = state.projects.filter(item => item.id !== p.id);
    if (!state.projects.length) state.projects.push(model.create(state.nextId++));
    state.active = state.projects[0].id; render(); save('Project deleted.'); select.focus();
  });
  get('writer-export').addEventListener('click', () => {
    const p = active(), link = document.createElement('a');
    link.download = model.filename(p);
    // Blob URLs preserve Unicode and avoid lengthy data URLs for long documents.
    const url = URL.createObjectURL(new Blob([model.exportText(p)], { type: 'text/plain;charset=utf-8' }));
    link.href = url; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    status.textContent = 'Writing sent to your browser downloads. Planning notes are kept separate.';
  });
}
