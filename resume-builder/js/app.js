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

/* ==========================================================================
   RESUME FILE IMPORT — text extraction (PDF/DOCX) + a heuristic parser.
   This is best-effort: real-world resumes vary too much to parse perfectly,
   so the goal is a solid head start the user reviews and corrects, not a
   guaranteed-exact result. Verified against generated PDF/DOCX fixtures
   using the same pdf.js/mammoth versions loaded in index.html.
   ========================================================================== */

const SECTION_PATTERNS = [
  { key: 'summary', re: /^(summary|profile|objective|professional summary)\s*:?$/i },
  { key: 'experience', re: /^(experience|work experience|employment|professional experience|work history)\s*:?$/i },
  { key: 'education', re: /^(education|academic background)\s*:?$/i },
  { key: 'skills', re: /^(skills|technical skills|core competencies)\s*:?$/i },
  { key: 'projects', re: /^(projects|personal projects)\s*:?$/i },
  { key: 'certifications', re: /^(certifications?|licenses?( ?& ?certifications)?)\s*:?$/i },
  { key: 'languages', re: /^(languages)\s*:?$/i }
];
const EMAIL_RE = /[\w.+-]+@[\w-]+\.[a-zA-Z]{2,}/;
const PHONE_RE = /(\+?\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/;
const LINKEDIN_RE = /linkedin\.com\/[^\s,;|]+/i;
const URL_RE = /https?:\/\/[^\s,;|]+|(?:^|\s)(www\.[^\s,;|]+)/i;
const LOCATION_RE = /\b([A-Z][A-Za-z.'-]+(?:\s[A-Z][A-Za-z.'-]+)*),\s*([A-Z]{2})\b/;
const BULLET_RE = /^[•*\-‣◦]\s*/;
const MONTH_PART = "(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?\\s*";
const DATE_RANGE_RE = new RegExp(
  `(${MONTH_PART}\\d{4}|\\d{1,2}\\/\\d{4}|\\d{4})\\s*(?:-|–|—|to)\\s*(${MONTH_PART}\\d{4}|\\d{1,2}\\/\\d{4}|\\d{4}|present|current)`,
  'i'
);
const DEGREE_RE = /\b(b\.?a\.?|b\.?s\.?|b\.?eng\.?|bachelor'?s?|m\.?a\.?|m\.?s\.?|mba|m\.?eng\.?|master'?s?|ph\.?d\.?|associate'?s?|diploma)\b/i;

function splitResumeSections(text) {
  const lines = text.split(/\r?\n/).map((l) => l.trim());
  const sections = { header: [] };
  let current = 'header';
  lines.forEach((line) => {
    if (!line) { sections[current].push(''); return; }
    const hit = SECTION_PATTERNS.find((p) => p.re.test(line));
    if (hit) { current = hit.key; sections[current] = sections[current] || []; return; }
    sections[current] = sections[current] || [];
    sections[current].push(line);
  });
  return sections;
}

function extractPersonalFromResumeText(headerLines) {
  const nonEmpty = headerLines.filter(Boolean);
  const personal = { fullName: '', jobTitle: '', email: '', phone: '', location: '', website: '', linkedin: '' };
  const rest = [];
  nonEmpty.forEach((line) => {
    const email = line.match(EMAIL_RE);
    const linkedin = line.match(LINKEDIN_RE);
    const phone = line.match(PHONE_RE);
    const url = line.match(URL_RE);
    let matched = false;
    if (email && !personal.email) { personal.email = email[0]; matched = true; }
    if (linkedin && !personal.linkedin) { personal.linkedin = linkedin[0]; matched = true; }
    if (phone && !personal.phone) { personal.phone = phone[0]; matched = true; }
    if (url && !linkedin && !personal.website) { personal.website = (url[1] || url[0]).trim(); matched = true; }
    if (!matched) rest.push(line);
  });
  if (rest[0]) personal.fullName = rest[0].replace(/[|,]+$/, '').trim();
  if (rest[1] && rest[1].length < 70) personal.jobTitle = rest[1];
  const locLine = nonEmpty.find((l) => LOCATION_RE.test(l));
  if (locLine) { const m = locLine.match(LOCATION_RE); if (m) personal.location = m[0]; }
  return personal;
}

function extractSummaryFromLines(lines) {
  return lines.filter(Boolean).join(' ').slice(0, 800);
}

function extractSkillsFromLines(lines) {
  const joined = lines.filter(Boolean).join(', ');
  const out = [];
  joined.split(/[,•·|;]+/).forEach((s) => {
    const t = s.trim();
    if (t && t.length < 40 && !out.includes(t)) out.push(t);
  });
  return out.slice(0, 40);
}

function splitByDateHeaders(lines) {
  const entries = [];
  let current = null;
  lines.forEach((line) => {
    if (!line) return;
    const isBullet = BULLET_RE.test(line);
    const hasDate = DATE_RANGE_RE.test(line);
    if (!isBullet && (hasDate || !current)) {
      current = { headerLines: [line], bullets: [] };
      entries.push(current);
    } else if (current) {
      if (isBullet) current.bullets.push(line.replace(BULLET_RE, '').trim());
      else current.headerLines.push(line);
    }
  });
  return entries;
}

function buildExperienceEntryFromBlock(entry) {
  const headerText = entry.headerLines.join(' ');
  const dateMatch = headerText.match(DATE_RANGE_RE);
  const dateStr = dateMatch ? dateMatch[0] : '';
  const withoutDate = headerText.replace(DATE_RANGE_RE, '').replace(/[-–—|,]+\s*$/, '').trim();
  let jobTitle = withoutDate;
  let company = '';
  const sepMatch = withoutDate.match(/^(.*?)\s*(?:,|\bat\b|\b@\b|\||—|–|-)\s*(.*)$/i);
  if (sepMatch && sepMatch[1] && sepMatch[2]) { jobTitle = sepMatch[1].trim(); company = sepMatch[2].trim(); }
  return {
    id: uid(),
    jobTitle,
    company: dateStr ? `${company}${company ? ' ' : ''}(${dateStr})`.trim() : company,
    location: '',
    startDate: '',
    endDate: '',
    current: /present|current/i.test(dateStr),
    bullets: entry.bullets.length ? entry.bullets : ['']
  };
}

function buildEducationEntryFromBlock(entry) {
  const headerText = entry.headerLines.join(' ');
  const dateMatch = headerText.match(DATE_RANGE_RE);
  const dateStr = dateMatch ? dateMatch[0] : '';
  const withoutDate = headerText.replace(DATE_RANGE_RE, '').replace(/[-–—|,]+\s*$/, '').trim();
  let school = withoutDate;
  let degreeField = '';
  const sepMatch = withoutDate.match(/^(.*?)\s*[,|]\s*(.*)$/);
  if (sepMatch && DEGREE_RE.test(sepMatch[2] || '')) {
    school = sepMatch[1].trim(); degreeField = sepMatch[2].trim();
  } else if (DEGREE_RE.test(withoutDate)) {
    const m = withoutDate.match(DEGREE_RE);
    degreeField = withoutDate.slice(m.index).trim();
    school = withoutDate.slice(0, m.index).trim();
  }
  return {
    id: uid(),
    school: dateStr ? `${school}${school ? ' ' : ''}(${dateStr})`.trim() : school,
    degree: degreeField,
    field: '',
    location: '',
    startDate: '',
    endDate: '',
    gpa: ''
  };
}

/** Best-effort parse of freeform resume text into a state-shaped object. */
function parseResumeText(text) {
  const sections = splitResumeSections(text);
  const personal = extractPersonalFromResumeText(sections.header || []);
  const summary = sections.summary ? extractSummaryFromLines(sections.summary) : '';
  const skills = sections.skills ? extractSkillsFromLines(sections.skills) : [];
  const experience = sections.experience ? splitByDateHeaders(sections.experience).map(buildExperienceEntryFromBlock) : [];
  const education = sections.education ? splitByDateHeaders(sections.education).map(buildEducationEntryFromBlock) : [];
  return { personal, summary, skills, experience, education };
}

/* ---- File text extraction (PDF via pdf.js, DOCX via mammoth) ---- */

function waitForGlobal(getter, timeoutMs) {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    (function check() {
      const value = getter();
      if (value) return resolve(value);
      if (Date.now() - start > timeoutMs) return reject(new Error('library failed to load'));
      setTimeout(check, 100);
    })();
  });
}

async function extractPdfText(arrayBuffer) {
  const pdfjsLib = await waitForGlobal(() => window.pdfjsLib, 8000);
  pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/pdf.worker.min.js';
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  let fullText = '';
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    let lastY = null;
    let line = '';
    const lines = [];
    content.items.forEach((item) => {
      const y = item.transform[5];
      if (lastY !== null && Math.abs(y - lastY) > 2) { lines.push(line); line = item.str; }
      else { line += (line ? ' ' : '') + item.str; }
      lastY = y;
    });
    if (line) lines.push(line);
    fullText += lines.join('\n') + '\n\n';
  }
  return fullText;
}

async function extractDocxText(arrayBuffer) {
  const mammoth = await waitForGlobal(() => window.mammoth, 8000);
  const result = await mammoth.extractRawText({ arrayBuffer });
  return result.value;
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

function applyParsedResume(parsed) {
  const base = defaultState();
  state = {
    personal: Object.assign({}, base.personal, parsed.personal),
    summary: parsed.summary || '',
    experience: parsed.experience && parsed.experience.length ? parsed.experience : [],
    education: parsed.education && parsed.education.length ? parsed.education : [],
    skills: parsed.skills && parsed.skills.length ? parsed.skills : [],
    projects: [],
    certifications: [],
    languages: [],
    design: base.design
  };
  saveState();
  bootstrapFormFromState();
  renderAll();
  closeImportPanel();
  showStep('personal');
  alert("We did our best to read your resume — please review each section (especially dates, which don't always parse cleanly) and adjust anything that looks off.");
}

async function handleResumeFileUpload(file) {
  const name = file.name.toLowerCase();
  try {
    let text;
    if (name.endsWith('.pdf')) {
      text = await extractPdfText(await file.arrayBuffer());
    } else if (name.endsWith('.docx')) {
      text = await extractDocxText(await file.arrayBuffer());
    } else if (name.endsWith('.doc')) {
      alert("Legacy .doc files can't be read in the browser. Please re-save it as .docx or PDF, or open it, copy the text, and paste it below.");
      openImportPanel();
      return;
    } else if (name.endsWith('.txt')) {
      text = await file.text();
    } else {
      alert('Please upload a .pdf, .docx, or .txt file.');
      return;
    }
    if (!text || !text.trim()) throw new Error('empty extraction');
    applyParsedResume(parseResumeText(text));
  } catch (err) {
    alert("Couldn't read that file automatically. Please open it, copy the text, and paste it below instead.");
    openImportPanel();
    document.getElementById('import-paste').focus();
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

  // Resume file upload (PDF/DOCX) — extracts text, then runs the
  // heuristic parser to fill in the form. Native file picker, so it works
  // in a normal browser tab; see the paste fallback below for embeds
  // where a native file dialog can't be triggered.
  document.getElementById('import-resume-file').addEventListener('change', (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (file) handleResumeFileUpload(file);
  });

  // JSON backup restore — native file picker.
  document.getElementById('import-file').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => applyImportedJSON(reader.result);
    reader.readAsText(file);
    e.target.value = '';
  });

  // Paste fallback — has no dependency on a native file dialog, so it
  // works even where one is unavailable (e.g. a sandboxed embed). Accepts
  // either a JSON backup or plain resume text (auto-detected).
  document.getElementById('import-paste-btn').addEventListener('click', () => {
    const text = document.getElementById('import-paste').value;
    if (!text.trim()) { alert('Paste your resume text (or a JSON backup) first.'); return; }
    if (text.trim().startsWith('{')) applyImportedJSON(text);
    else applyParsedResume(parseResumeText(text));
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
