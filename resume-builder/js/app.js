/* ==========================================================================
   Resume Builder — client-side app (no build step, no backend).
   State lives in memory + localStorage. The right-hand pane re-renders
   from state on every change so the preview always matches the form.
   ========================================================================== */

const STORAGE_KEY = 'resumeBuilder.data.v1';

const STEPS = [
  'personal', 'summary', 'experience', 'education',
  'skills', 'projects', 'extras', 'design'
];

let uidCounter = 0;
function uid() { return 'id' + (++uidCounter) + '_' + Date.now().toString(36); }

function defaultState() {
  return {
    personal: {
      fullName: '', jobTitle: '', email: '', phone: '',
      location: '', website: '', linkedin: '', photoUrl: ''
    },
    summary: '',
    experience: [
      {
        id: uid(), jobTitle: 'Senior Product Designer', company: 'Acme Corp',
        location: 'Remote', startDate: '2022-01', endDate: '', current: true,
        bullets: [
          'Led redesign of the core onboarding flow, increasing activation by 18%.',
          'Partnered with engineering and PM to ship 12 features across 3 quarters.'
        ]
      }
    ],
    education: [
      {
        id: uid(), school: 'State University', degree: 'B.A.', field: 'Graphic Design',
        location: 'Austin, TX', startDate: '2016-08', endDate: '2020-05', gpa: ''
      }
    ],
    skills: ['Figma', 'Design Systems', 'User Research', 'Prototyping'],
    projects: [],
    certifications: [],
    languages: [],
    design: {
      template: 'modern',
      color: '#2563eb',
      font: "'Inter', 'Helvetica Neue', Arial, sans-serif"
    }
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    // shallow-merge with defaults so new fields introduced later don't break old saves
    const base = defaultState();
    return Object.assign({}, base, parsed, {
      personal: Object.assign({}, base.personal, parsed.personal),
      design: Object.assign({}, base.design, parsed.design)
    });
  } catch (e) {
    console.warn('Could not load saved resume, starting fresh.', e);
    return defaultState();
  }
}

let state = loadState();

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.warn('Could not save resume to localStorage.', e);
  }
}

/* ---------------------------- generic helpers ---------------------------- */

function el(tag, attrs, children) {
  const node = document.createElement(tag);
  if (attrs) {
    Object.keys(attrs).forEach((key) => {
      if (key === 'class') node.className = attrs[key];
      else if (key === 'html') node.innerHTML = attrs[key];
      else if (key.startsWith('on') && typeof attrs[key] === 'function') {
        node.addEventListener(key.slice(2), attrs[key]);
      } else {
        node.setAttribute(key, attrs[key]);
      }
    });
  }
  (children || []).forEach((c) => {
    if (c) node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
  });
  return node;
}

function monthLabel(value) {
  if (!value) return '';
  const [y, m] = value.split('-');
  if (!y || !m) return value;
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const idx = parseInt(m, 10) - 1;
  return (names[idx] || '') + ' ' + y;
}

function escapeHtml(str) {
  return (str || '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

/* ============================== STEP NAV ============================== */

let currentStepIndex = 0;

function showStep(stepId) {
  currentStepIndex = STEPS.indexOf(stepId);
  document.querySelectorAll('.step-section').forEach((s) => s.classList.remove('active'));
  document.getElementById('section-' + stepId).classList.add('active');
  document.querySelectorAll('.step-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.step === stepId);
  });
  document.getElementById('prev-step-btn').disabled = currentStepIndex === 0;
  document.getElementById('next-step-btn').textContent =
    currentStepIndex === STEPS.length - 1 ? 'Done ✓' : 'Next →';
  document.querySelector('.form-panel').scrollTo({ top: 0, behavior: 'smooth' });
}

function initStepNav() {
  document.querySelectorAll('.step-btn').forEach((btn) => {
    btn.addEventListener('click', () => showStep(btn.dataset.step));
  });
  document.getElementById('prev-step-btn').addEventListener('click', () => {
    if (currentStepIndex > 0) showStep(STEPS[currentStepIndex - 1]);
  });
  document.getElementById('next-step-btn').addEventListener('click', () => {
    if (currentStepIndex < STEPS.length - 1) showStep(STEPS[currentStepIndex + 1]);
  });
  showStep('personal');
}

/* ============================== PERSONAL / SUMMARY ============================== */

function initPersonalForm() {
  const fields = ['fullName', 'jobTitle', 'email', 'phone', 'location', 'website', 'linkedin', 'photoUrl'];
  fields.forEach((field) => {
    const input = document.getElementById(field);
    input.value = state.personal[field] || '';
    input.addEventListener('input', () => {
      state.personal[field] = input.value;
      renderPreview();
      saveState();
    });
  });

  const summaryEl = document.getElementById('summaryText');
  summaryEl.value = state.summary || '';
  summaryEl.addEventListener('input', () => {
    state.summary = summaryEl.value;
    renderPreview();
    saveState();
  });
}

/* ============================== EXPERIENCE ============================== */

function renderExperienceList() {
  const container = document.getElementById('experience-list');
  container.innerHTML = '';
  state.experience.forEach((item, idx) => {
    container.appendChild(buildExperienceCard(item, idx));
  });
}

function buildExperienceCard(item, idx) {
  const card = el('div', { class: 'entry-card' });
  card.appendChild(el('div', { class: 'entry-card-head' }, [
    el('span', { class: 'entry-card-title' }, [`Experience #${idx + 1}`]),
    el('div', { class: 'entry-card-actions' }, [
      moveButton(state.experience, idx, -1, renderAll),
      moveButton(state.experience, idx, 1, renderAll),
      removeButton(state.experience, idx, renderAll)
    ])
  ]));

  const grid = el('div', { class: 'field-grid' });
  grid.appendChild(textField('Job Title', item.jobTitle, (v) => { item.jobTitle = v; }));
  grid.appendChild(textField('Company', item.company, (v) => { item.company = v; }));
  grid.appendChild(textField('Location', item.location, (v) => { item.location = v; }));
  card.appendChild(grid);

  const dateRow = el('div', { class: 'field-row' });
  dateRow.appendChild(monthField('Start Date', item.startDate, (v) => { item.startDate = v; }));
  const endField = monthField('End Date', item.endDate, (v) => { item.endDate = v; }, item.current);
  dateRow.appendChild(endField);
  card.appendChild(dateRow);

  const checkWrap = el('label', { class: 'field-check' });
  const checkbox = el('input', { type: 'checkbox' });
  checkbox.checked = !!item.current;
  checkbox.addEventListener('change', () => {
    item.current = checkbox.checked;
    endField.querySelector('input').disabled = checkbox.checked;
    if (checkbox.checked) { item.endDate = ''; endField.querySelector('input').value = ''; }
    renderPreview();
    saveState();
  });
  checkWrap.appendChild(checkbox);
  checkWrap.appendChild(document.createTextNode('I currently work here'));
  card.appendChild(checkWrap);

  const bulletWrap = el('div', { class: 'bullet-list' });
  item.bullets.forEach((bullet, bIdx) => {
    bulletWrap.appendChild(buildBulletRow(item, bIdx));
  });
  card.appendChild(bulletWrap);

  const addBulletBtn = el('button', {
    class: 'btn btn-add',
    style: 'margin-top:8px;',
    onclick: () => { item.bullets.push(''); renderAll(); }
  }, ['+ Add bullet point']);
  card.appendChild(addBulletBtn);

  return card;
}

function buildBulletRow(item, bIdx) {
  const row = el('div', { class: 'bullet-row' });
  const input = el('input', { type: 'text', placeholder: 'Describe an achievement, using numbers where you can' });
  input.value = item.bullets[bIdx];
  input.addEventListener('input', () => {
    item.bullets[bIdx] = input.value;
    renderPreview();
    saveState();
  });
  const removeBtn = el('button', {
    class: 'btn-icon danger',
    title: 'Remove bullet',
    onclick: () => { item.bullets.splice(bIdx, 1); renderAll(); }
  }, ['✕']);
  row.appendChild(input);
  row.appendChild(removeBtn);
  return row;
}

/* ============================== EDUCATION ============================== */

function renderEducationList() {
  const container = document.getElementById('education-list');
  container.innerHTML = '';
  state.education.forEach((item, idx) => {
    const card = el('div', { class: 'entry-card' });
    card.appendChild(el('div', { class: 'entry-card-head' }, [
      el('span', { class: 'entry-card-title' }, [`Education #${idx + 1}`]),
      el('div', { class: 'entry-card-actions' }, [
        moveButton(state.education, idx, -1, renderAll),
        moveButton(state.education, idx, 1, renderAll),
        removeButton(state.education, idx, renderAll)
      ])
    ]));
    const grid = el('div', { class: 'field-grid' });
    grid.appendChild(textField('School', item.school, (v) => { item.school = v; }));
    grid.appendChild(textField('Degree', item.degree, (v) => { item.degree = v; }));
    grid.appendChild(textField('Field of Study', item.field, (v) => { item.field = v; }));
    grid.appendChild(textField('Location', item.location, (v) => { item.location = v; }));
    grid.appendChild(textField('GPA (optional)', item.gpa, (v) => { item.gpa = v; }));
    card.appendChild(grid);

    const dateRow = el('div', { class: 'field-row' });
    dateRow.appendChild(monthField('Start Date', item.startDate, (v) => { item.startDate = v; }));
    dateRow.appendChild(monthField('End Date', item.endDate, (v) => { item.endDate = v; }));
    card.appendChild(dateRow);

    container.appendChild(card);
  });
}

/* ============================== SKILLS ============================== */

function renderSkills() {
  const list = document.getElementById('skills-tag-list');
  list.innerHTML = '';
  state.skills.forEach((skill, idx) => {
    const chip = el('span', { class: 'tag-chip' }, [
      skill,
      el('button', {
        type: 'button',
        onclick: () => { state.skills.splice(idx, 1); renderAll(); }
      }, ['✕'])
    ]);
    list.appendChild(chip);
  });
}

function initSkillsInput() {
  const input = document.getElementById('skills-input');
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      const value = input.value.trim().replace(/,$/, '');
      if (value && !state.skills.includes(value)) {
        state.skills.push(value);
        input.value = '';
        renderAll();
      } else {
        input.value = '';
      }
    } else if (e.key === 'Backspace' && !input.value && state.skills.length) {
      state.skills.pop();
      renderAll();
    }
  });
}

/* ============================== PROJECTS ============================== */

function renderProjectsList() {
  const container = document.getElementById('projects-list');
  container.innerHTML = '';
  state.projects.forEach((item, idx) => {
    const card = el('div', { class: 'entry-card' });
    card.appendChild(el('div', { class: 'entry-card-head' }, [
      el('span', { class: 'entry-card-title' }, [`Project #${idx + 1}`]),
      el('div', { class: 'entry-card-actions' }, [removeButton(state.projects, idx, renderAll)])
    ]));
    const grid = el('div', { class: 'field-grid' });
    grid.appendChild(textField('Project Name', item.name, (v) => { item.name = v; }));
    grid.appendChild(textField('Link (optional)', item.link, (v) => { item.link = v; }));
    card.appendChild(grid);
    card.appendChild(textareaField('Description', item.description, (v) => { item.description = v; }));
    container.appendChild(card);
  });
}

/* ============================== CERTIFICATIONS ============================== */

function renderCertificationsList() {
  const container = document.getElementById('certifications-list');
  container.innerHTML = '';
  state.certifications.forEach((item, idx) => {
    const card = el('div', { class: 'entry-card' });
    card.appendChild(el('div', { class: 'entry-card-head' }, [
      el('span', { class: 'entry-card-title' }, [`Certification #${idx + 1}`]),
      el('div', { class: 'entry-card-actions' }, [removeButton(state.certifications, idx, renderAll)])
    ]));
    const grid = el('div', { class: 'field-grid' });
    grid.appendChild(textField('Name', item.name, (v) => { item.name = v; }));
    grid.appendChild(textField('Issuer', item.issuer, (v) => { item.issuer = v; }));
    grid.appendChild(monthField('Date', item.date, (v) => { item.date = v; }));
    card.appendChild(grid);
    container.appendChild(card);
  });
}

/* ============================== LANGUAGES ============================== */

function renderLanguagesList() {
  const container = document.getElementById('languages-list');
  container.innerHTML = '';
  state.languages.forEach((item, idx) => {
    const card = el('div', { class: 'entry-card' });
    card.appendChild(el('div', { class: 'entry-card-head' }, [
      el('span', { class: 'entry-card-title' }, [`Language #${idx + 1}`]),
      el('div', { class: 'entry-card-actions' }, [removeButton(state.languages, idx, renderAll)])
    ]));
    const grid = el('div', { class: 'field-grid' });
    grid.appendChild(textField('Language', item.name, (v) => { item.name = v; }));

    const levelField = el('div', { class: 'field' });
    levelField.appendChild(el('label', {}, ['Proficiency']));
    const select = el('select');
    ['Native', 'Fluent', 'Professional', 'Intermediate', 'Basic'].forEach((lvl) => {
      const opt = el('option', { value: lvl }, [lvl]);
      if (item.level === lvl) opt.setAttribute('selected', 'selected');
      select.appendChild(opt);
    });
    select.value = item.level || 'Professional';
    select.addEventListener('change', () => {
      item.level = select.value;
      renderPreview();
      saveState();
    });
    levelField.appendChild(select);
    grid.appendChild(levelField);

    card.appendChild(grid);
    container.appendChild(card);
  });
}

/* ============================== shared field builders ============================== */

function textField(label, value, onChange) {
  const wrap = el('div', { class: 'field' });
  wrap.appendChild(el('label', {}, [label]));
  const input = el('input', { type: 'text' });
  input.value = value || '';
  input.addEventListener('input', () => {
    onChange(input.value);
    renderPreview();
    saveState();
  });
  wrap.appendChild(input);
  return wrap;
}

function textareaField(label, value, onChange) {
  const wrap = el('div', { class: 'field' });
  wrap.appendChild(el('label', {}, [label]));
  const input = el('textarea', { rows: '3' });
  input.value = value || '';
  input.addEventListener('input', () => {
    onChange(input.value);
    renderPreview();
    saveState();
  });
  wrap.appendChild(input);
  return wrap;
}

function monthField(label, value, onChange, disabled) {
  const wrap = el('div', { class: 'field' });
  wrap.appendChild(el('label', {}, [label]));
  const input = el('input', { type: 'month' });
  input.value = value || '';
  if (disabled) input.disabled = true;
  input.addEventListener('input', () => {
    onChange(input.value);
    renderPreview();
    saveState();
  });
  wrap.appendChild(input);
  return wrap;
}

function moveButton(arr, idx, dir, after) {
  const disabled = (dir < 0 && idx === 0) || (dir > 0 && idx === arr.length - 1);
  const btn = el('button', {
    class: 'btn-icon',
    title: dir < 0 ? 'Move up' : 'Move down',
    onclick: () => {
      const target = idx + dir;
      if (target < 0 || target >= arr.length) return;
      const tmp = arr[idx];
      arr[idx] = arr[target];
      arr[target] = tmp;
      after();
    }
  }, [dir < 0 ? '↑' : '↓']);
  if (disabled) btn.disabled = true;
  return btn;
}

function removeButton(arr, idx, after) {
  return el('button', {
    class: 'btn-icon danger',
    title: 'Remove',
    onclick: () => { arr.splice(idx, 1); after(); }
  }, ['🗑']);
}

/* ============================== ADD BUTTONS ============================== */

function initAddButtons() {
  document.getElementById('add-experience-btn').addEventListener('click', () => {
    state.experience.push({
      id: uid(), jobTitle: '', company: '', location: '',
      startDate: '', endDate: '', current: false, bullets: ['']
    });
    renderAll();
  });
  document.getElementById('add-education-btn').addEventListener('click', () => {
    state.education.push({
      id: uid(), school: '', degree: '', field: '', location: '',
      startDate: '', endDate: '', gpa: ''
    });
    renderAll();
  });
  document.getElementById('add-project-btn').addEventListener('click', () => {
    state.projects.push({ id: uid(), name: '', link: '', description: '' });
    renderAll();
  });
  document.getElementById('add-certification-btn').addEventListener('click', () => {
    state.certifications.push({ id: uid(), name: '', issuer: '', date: '' });
    renderAll();
  });
  document.getElementById('add-language-btn').addEventListener('click', () => {
    state.languages.push({ id: uid(), name: '', level: 'Professional' });
    renderAll();
  });
}

/* ============================== DESIGN CONTROLS ============================== */

const TEMPLATE_DEFAULT_FONTS = {
  modern: "'Inter', 'Helvetica Neue', Arial, sans-serif",
  classic: "'Georgia', 'Times New Roman', serif",
  minimal: "'Inter', 'Helvetica Neue', Arial, sans-serif"
};

function initDesignControls() {
  document.querySelectorAll('.template-swatch').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.design.template = btn.dataset.template;
      // Switch to the template's recommended font so e.g. "Classic" reads as
      // serif out of the box; the font dropdown can still override it after.
      state.design.font = TEMPLATE_DEFAULT_FONTS[btn.dataset.template] || state.design.font;
      document.getElementById('font-select').value = state.design.font;
      document.querySelectorAll('.template-swatch').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      renderPreview();
      saveState();
    });
  });
  document.querySelectorAll('.color-swatch').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.design.color = btn.dataset.color;
      document.querySelectorAll('.color-swatch').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      renderPreview();
      saveState();
    });
  });
  const fontSelect = document.getElementById('font-select');
  fontSelect.value = state.design.font;
  fontSelect.addEventListener('change', () => {
    state.design.font = fontSelect.value;
    renderPreview();
    saveState();
  });

  // sync active swatches with loaded state
  document.querySelectorAll('.template-swatch').forEach((b) => {
    b.classList.toggle('active', b.dataset.template === state.design.template);
  });
  document.querySelectorAll('.color-swatch').forEach((b) => {
    b.classList.toggle('active', b.dataset.color === state.design.color);
  });
}

function hexToSoft(hex) {
  // produce a very light tint of the accent color for the "modern" header band
  const clean = (hex || '#2563eb').replace('#', '');
  const r = parseInt(clean.substring(0, 2), 16);
  const g = parseInt(clean.substring(2, 4), 16);
  const b = parseInt(clean.substring(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, 0.08)`;
}

/* ============================== PREVIEW RENDER ============================== */

function renderPreview() {
  const page = document.getElementById('resume-preview');
  page.className = 'resume-page template-' + state.design.template;
  page.style.setProperty('--accent-doc', state.design.color);
  page.style.setProperty('--accent-doc-soft', hexToSoft(state.design.color));
  page.style.fontFamily = state.design.font;

  const p = state.personal;
  const contactParts = [p.email, p.phone, p.location, p.website, p.linkedin].filter(Boolean);

  page.innerHTML = '';

  const headerInner = el('div', {}, [
    el('h1', { class: 'rp-name' }, [p.fullName || 'Your Name']),
    p.jobTitle ? el('div', { class: 'rp-title' }, [p.jobTitle]) : null,
    el('div', { class: 'rp-contact' }, contactParts.length
      ? contactParts.map((c) => el('span', {}, [c]))
      : [el('span', { class: 'rp-empty' }, ['Add your contact info'])])
  ]);

  if (state.design.template === 'modern') {
    page.appendChild(el('div', { class: 'rp-header-band' }, [headerInner]));
  } else {
    page.appendChild(headerInner);
  }

  if (state.summary && state.summary.trim()) {
    page.appendChild(section('Summary', [el('p', { class: 'rp-summary' }, [state.summary])]));
  }

  if (state.experience.length) {
    const items = state.experience
      .filter((x) => x.jobTitle || x.company)
      .map((x) => experienceItem(x));
    if (items.length) page.appendChild(section('Experience', items));
  }

  if (state.education.length) {
    const items = state.education
      .filter((x) => x.school || x.degree)
      .map((x) => educationItem(x));
    if (items.length) page.appendChild(section('Education', items));
  }

  if (state.skills.length) {
    const chips = el('div', { class: 'rp-skills' },
      state.skills.map((s) => el('span', { class: 'rp-skill-chip' }, [s])));
    page.appendChild(section('Skills', [chips]));
  }

  if (state.projects.length) {
    const items = state.projects.filter((x) => x.name).map((x) => projectItem(x));
    if (items.length) page.appendChild(section('Projects', items));
  }

  if (state.certifications.length) {
    const items = state.certifications.filter((x) => x.name).map((x) => certificationItem(x));
    if (items.length) page.appendChild(section('Certifications', items));
  }

  if (state.languages.length) {
    const items = state.languages.filter((x) => x.name);
    if (items.length) {
      const chips = el('div', { class: 'rp-skills' },
        items.map((l) => el('span', { class: 'rp-skill-chip' }, [`${l.name} — ${l.level}`])));
      page.appendChild(section('Languages', [chips]));
    }
  }
}

function section(title, children) {
  return el('div', { class: 'rp-section' }, [
    el('div', { class: 'rp-section-title' }, [title]),
    ...children
  ]);
}

function experienceItem(x) {
  const dateStr = [monthLabel(x.startDate), x.current ? 'Present' : monthLabel(x.endDate)]
    .filter(Boolean).join(' – ');
  const bullets = (x.bullets || []).filter((b) => b && b.trim());
  return el('div', { class: 'rp-item' }, [
    el('div', { class: 'rp-item-head' }, [
      el('span', { class: 'rp-item-title' }, [x.jobTitle || 'Job Title']),
      el('span', { class: 'rp-item-date' }, [dateStr])
    ]),
    el('div', { class: 'rp-item-sub' }, [[x.company, x.location].filter(Boolean).join(' · ')]),
    bullets.length ? el('ul', {}, bullets.map((b) => el('li', {}, [b]))) : null
  ]);
}

function educationItem(x) {
  const dateStr = [monthLabel(x.startDate), monthLabel(x.endDate)].filter(Boolean).join(' – ');
  const degreeLine = [x.degree, x.field].filter(Boolean).join(', ');
  return el('div', { class: 'rp-item' }, [
    el('div', { class: 'rp-item-head' }, [
      el('span', { class: 'rp-item-title' }, [x.school || 'School']),
      el('span', { class: 'rp-item-date' }, [dateStr])
    ]),
    el('div', { class: 'rp-item-sub' }, [
      [degreeLine, x.location].filter(Boolean).join(' · ') + (x.gpa ? ` · GPA ${x.gpa}` : '')
    ])
  ]);
}

function projectItem(x) {
  return el('div', { class: 'rp-item' }, [
    el('div', { class: 'rp-item-head' }, [
      el('span', { class: 'rp-item-title' }, [x.name]),
      x.link ? el('span', { class: 'rp-item-date' }, [x.link]) : null
    ]),
    x.description ? el('div', { class: 'rp-item-sub' }, [x.description]) : null
  ]);
}

function certificationItem(x) {
  return el('div', { class: 'rp-item' }, [
    el('div', { class: 'rp-item-head' }, [
      el('span', { class: 'rp-item-title' }, [x.name]),
      el('span', { class: 'rp-item-date' }, [monthLabel(x.date)])
    ]),
    x.issuer ? el('div', { class: 'rp-item-sub' }, [x.issuer]) : null
  ]);
}

/* ============================== TOP-LEVEL ACTIONS ============================== */

// When this page runs inside a claude.ai artifact frame, `window.claude`
// offers a `downloads` capability that routes a save through the viewer's
// own confirmation UI. A plain `<a download>` blob link is silently inert
// in that sandbox, so prefer the capability when it's there and fall back
// to the classic blob-link approach for a normal browser tab (e.g. this
// app opened directly, or served from GitHub Pages).
let downloadsCap = null;
if (window.claude && typeof window.claude.use === 'function') {
  window.claude.use('downloads').then((cap) => { downloadsCap = cap; }).catch(() => {});
}

async function exportResumeJSON() {
  const jsonStr = JSON.stringify(state, null, 2);
  const name = (state.personal.fullName || 'resume').trim().replace(/\s+/g, '-').toLowerCase();
  const filename = `${name || 'resume'}.json`;

  if (downloadsCap) {
    try {
      await downloadsCap.save({ filename, data: jsonStr });
      return;
    } catch (err) {
      if (err && err.code === 'declined') return; // viewer said no — don't fall back
      // any other error (e.g. capability unavailable): fall through below
    }
  }

  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function applyImportedJSON(text) {
  try {
    const parsed = JSON.parse(text);
    state = Object.assign(defaultState(), parsed, {
      personal: Object.assign(defaultState().personal, parsed.personal),
      design: Object.assign(defaultState().design, parsed.design)
    });
    saveState();
    bootstrapFormFromState();
    renderAll();
    closeImportPanel();
    alert('Resume imported successfully.');
  } catch (err) {
    alert('That does not look like a valid resume JSON export. Check the file or pasted text and try again.');
  }
}

function openImportPanel() {
  document.getElementById('import-panel').classList.add('open');
  document.getElementById('import-paste').focus();
}

function closeImportPanel() {
  document.getElementById('import-panel').classList.remove('open');
  document.getElementById('import-paste').value = '';
}

function initImportExport() {
  document.getElementById('export-json-btn').addEventListener('click', exportResumeJSON);

  const panel = document.getElementById('import-panel');
  document.getElementById('import-json-btn').addEventListener('click', () => {
    panel.classList.contains('open') ? closeImportPanel() : openImportPanel();
  });
  document.getElementById('import-panel-close').addEventListener('click', closeImportPanel);
  document.getElementById('import-panel-cancel').addEventListener('click', closeImportPanel);

  // Native file picker — works in a normal browser tab. Kept for anyone
  // running the app outside a sandboxed embed.
  document.getElementById('import-file').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => applyImportedJSON(reader.result);
    reader.readAsText(file);
    e.target.value = '';
  });

  // Paste fallback — has no dependency on a native file dialog, so it
  // works even where one is unavailable (e.g. a sandboxed embed).
  document.getElementById('import-paste-btn').addEventListener('click', () => {
    const text = document.getElementById('import-paste').value;
    if (!text.trim()) { alert('Paste your resume JSON first.'); return; }
    applyImportedJSON(text);
  });
}

function initTopActions() {
  const printFn = () => window.print();
  document.getElementById('download-pdf-btn').addEventListener('click', printFn);
  document.getElementById('download-pdf-btn-2').addEventListener('click', printFn);
  initImportExport();

  document.getElementById('reset-btn').addEventListener('click', () => {
    if (!confirm('This clears everything and starts a fresh resume. Continue?')) return;
    state = defaultState();
    state.experience = [];
    state.education = [];
    state.skills = [];
    saveState();
    bootstrapFormFromState();
    renderAll();
    showStep('personal');
  });
}

function bootstrapFormFromState() {
  const fields = ['fullName', 'jobTitle', 'email', 'phone', 'location', 'website', 'linkedin', 'photoUrl'];
  fields.forEach((field) => { document.getElementById(field).value = state.personal[field] || ''; });
  document.getElementById('summaryText').value = state.summary || '';
  document.getElementById('font-select').value = state.design.font;
  document.querySelectorAll('.template-swatch').forEach((b) => {
    b.classList.toggle('active', b.dataset.template === state.design.template);
  });
  document.querySelectorAll('.color-swatch').forEach((b) => {
    b.classList.toggle('active', b.dataset.color === state.design.color);
  });
}

/* ============================== BOOT ============================== */

function renderAll() {
  renderExperienceList();
  renderEducationList();
  renderSkills();
  renderProjectsList();
  renderCertificationsList();
  renderLanguagesList();
  renderPreview();
  saveState();
}

document.addEventListener('DOMContentLoaded', () => {
  initStepNav();
  initPersonalForm();
  initAddButtons();
  initSkillsInput();
  initDesignControls();
  initTopActions();
  renderAll();
});
