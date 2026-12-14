'use strict';

const byId = id => document.getElementById(id);
const storageKey = 'firstapp.catMoods.v1';
const answers = Array(questions.length).fill(null);
let step = 0;
let showingResult = false;
let lastSaved = '';
let thumbnail = '';
let photoVersion = 0;
let loadingPhoto = false;
let deletingId;

const steps = questions.map((question, index) => {
  const button = document.createElement('button');
  button.innerHTML = `<span><svg class="icon" aria-hidden="true"><use href="#step${index}"/></svg></span>${question.name}`;
  button.addEventListener('click', () => showQuestion(index));
  byId('steps').append(button);
  return button;
});

function updateSteps() {
  steps.forEach((button, i) => {
    const done = answers[i] !== null;
    button.classList.toggle('done', done);
    button.setAttribute('aria-label', `第${i + 1}项，${questions[i].name}，${done ? '已选择' : '未选择'}`);
    if (step === i) button.setAttribute('aria-current', 'step');
    else button.removeAttribute('aria-current');
  });
}

function setChoice(selected) {
  answers[step] = selected;
  for (const [i, button] of [...byId('options').children].entries()) {
    button.setAttribute('aria-pressed', String(i === selected));
  }
  byId('hint').textContent = '';
  updateSteps();
}

function showQuestion(index, focus = true) {
  step = index;
  const question = questions[index];
  byId('prompt').textContent = question.title;
  const options = byId('options');
  options.classList.toggle('five', question.options.length === 5);
  options.replaceChildren();
  question.options.forEach(({ label, emoji }, i) => {
    const button = document.createElement('button');
    button.className = 'choice';
    button.innerHTML = `${catEmoji(index, i, emoji)}<span>${label}</span>
      <svg class="icon tick" aria-hidden="true"><use href="#check"/></svg>`;
    button.addEventListener('click', () => setChoice(i));
    options.append(button);
  });
  setChoice(answers[index]);
  byId('prev').hidden = index === 0;
  const last = index === questions.length - 1;
  byId('next').querySelector('span').textContent = last ? '分析' : '下一步';
  byId('next').querySelector('use').setAttribute('href', last ? '#paw' : '#arrow');
  if (focus) byId('prompt').focus({ preventScroll: true });
}

byId('prev').addEventListener('click', () => showQuestion(step - 1));
byId('next').addEventListener('click', () => {
  if (answers[step] === null) {
    byId('hint').textContent = '请先选择最符合猫咪状态的一项';
  } else if (step < questions.length - 1) {
    showQuestion(step + 1);
  } else if (answers.includes(null)) {
    showQuestion(answers.indexOf(null));
    byId('hint').textContent = '还有未完成的观察，请补选这一项';
  } else if (loadingPhoto) {
    byId('hint').textContent = '照片处理中，请稍候再点分析';
  } else {
    showResult();
  }
});

function showResult() {
  const result = analyze(answers);
  byId('result-emoji').textContent = result.emoji;
  byId('mood').textContent = result.name;
  byId('details').textContent = result.details || '';
  byId('reason').textContent = result.reason;
  byId('advice').textContent = result.advice;
  const signature = answers.join(',') + ':' + photoVersion;
  if (signature !== lastSaved) {
    const record = {
      id: Date.now(), thumbnail, name: result.name,
      details: result.details || '', emoji: result.emoji
    };
    try {
      const history = readHistory();
      try {
        writeHistory([record, ...history]);
        byId('save-info').textContent = '';
      } catch (error) {
        if (error.name !== 'QuotaExceededError' || !thumbnail) throw error;
        writeHistory([{ ...record, thumbnail: '' }, ...history]);
        byId('save-info').textContent = '存储空间不足，本次只保存了文字结果。';
      }
      lastSaved = signature;
    } catch {
      byId('save-info').textContent = '本次记录未保存，请检查浏览器存储权限或清理历史记录。';
    }
  }
  showingResult = true;
  renderPage();
}

byId('revise').addEventListener('click', () => {
  showingResult = false;
  renderPage();
  showQuestion(0);
});
byId('restart').addEventListener('click', () => {
  answers.fill(null);
  lastSaved = '';
  clearPhoto();
  showingResult = false;
  renderPage();
  showQuestion(0);
});

// 只在本机解码图片。预览用等比缩小的副本，历史记录只写入方形缩略图。
function resize(image, size, square) {
  const w = image.naturalWidth;
  const h = image.naturalHeight;
  const width = square ? Math.min(w, h) : w;
  const height = square ? width : h;
  const scale = Math.min(1, size / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff9f1';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, (w - width) / 2, (h - height) / 2, width, height,
    0, 0, canvas.width, canvas.height);
  const url = canvas.toDataURL('image/jpeg', square ? 0.72 : 0.88);
  if (!url.startsWith('data:image/jpeg;base64,')) throw new Error('图片缩放失败');
  return url;
}

function clearPhoto() {
  photoVersion++;
  loadingPhoto = false;
  thumbnail = '';
  byId('snapshot').removeAttribute('src');
  byId('preview').hidden = true;
  byId('photo').classList.remove('has-photo');
  byId('photo-info').textContent = '';
}

async function loadPhoto(input) {
  const file = input.files[0];
  if (!file) return;
  input.value = '';
  const version = ++photoVersion;
  const url = URL.createObjectURL(file);
  loadingPhoto = true;
  byId('photo-info').textContent = '正在处理照片…';
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (version !== photoVersion) return;
    const preview = resize(image, 1024, false);
    thumbnail = resize(image, 160, true);
    byId('snapshot').src = preview;
    byId('preview').hidden = false;
    byId('photo').classList.add('has-photo');
    byId('photo-info').textContent = '';
  } catch {
    if (version === photoVersion) {
      byId('photo-info').textContent = '无法读取这张照片，请换一张，或直接继续检测。';
    }
  } finally {
    URL.revokeObjectURL(url);
    if (version === photoVersion) {
      loadingPhoto = false;
      if (step === questions.length - 1 && answers[step] !== null) byId('hint').textContent = '';
    }
  }
}

byId('take').addEventListener('click', () => byId('camera-input').click());
byId('choose').addEventListener('click', () => byId('album-input').click());
byId('camera-input').addEventListener('change', e => loadPhoto(e.target));
byId('album-input').addEventListener('change', e => loadPhoto(e.target));
byId('remove-photo').addEventListener('click', clearPhoto);

function readHistory() {
  const records = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
  if (!Array.isArray(records)) throw new Error('记录格式错误');
  return records;
}

function writeHistory(records) {
  localStorage.setItem(storageKey, JSON.stringify(records));
}

const dateFormat = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric', month: 'long', day: 'numeric',
  hour: '2-digit', minute: '2-digit', hour12: false
});

function historyEntry(record) {
  const li = document.createElement('li');
  const date = dateFormat.format(new Date(record.id));
  const image = document.createElement('img');
  image.className = 'thumb';
  image.alt = '';
  if (record.thumbnail?.startsWith('data:image/jpeg;base64,')) {
    image.src = record.thumbnail;
  } else {
    image.src = 'assets/mark.svg';
    image.classList.add('placeholder');
  }
  const info = document.createElement('div');
  const name = document.createElement('h3');
  name.textContent = record.emoji + ' ' + record.name;
  info.append(name);
  if (record.details) {
    const details = document.createElement('p');
    details.textContent = record.details;
    info.append(details);
  }
  const time = document.createElement('time');
  time.dateTime = new Date(record.id).toISOString();
  time.textContent = date;
  info.append(time);
  const remove = document.createElement('button');
  remove.className = 'round';
  remove.setAttribute('aria-label', '删除' + date + '的记录');
  remove.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#trash"/></svg>';
  remove.addEventListener('click', () => {
    deletingId = record.id;
    const dialog = byId('confirm');
    dialog.returnValue = '';
    dialog.showModal();
  });
  li.append(image, info, remove);
  return li;
}

function renderHistory() {
  byId('storage-info').textContent = '';
  byId('empty').hidden = true;
  byId('entries').replaceChildren();
  try {
    const records = readHistory();
    byId('empty').hidden = records.length !== 0;
    byId('entries').replaceChildren(...records.map(historyEntry));
  } catch {
    byId('storage-info').textContent = '无法读取本机记录，请检查浏览器存储权限。';
  }
}

byId('confirm').addEventListener('close', e => {
  if (e.target.returnValue !== 'delete') return;
  try {
    writeHistory(readHistory().filter(record => record.id !== deletingId));
    renderHistory();
  } catch {
    byId('storage-info').textContent = '删除失败，请检查浏览器存储权限。';
  }
});

function renderPage(focus = true) {
  const historyOpen = location.hash === '#history';
  byId('history').hidden = !historyOpen;
  byId('quiz').hidden = historyOpen || showingResult;
  byId('result').hidden = historyOpen || !showingResult;
  byId('photo').hidden = historyOpen || (showingResult && !thumbnail);
  byId('photo').classList.toggle('finished', showingResult);
  byId('photo-info').hidden = historyOpen || showingResult;
  const toggle = byId('history-toggle');
  toggle.querySelector('span').textContent = historyOpen ? (showingResult ? '返回结果' : '返回检测') : '历史记录';
  toggle.querySelector('use').setAttribute('href', historyOpen ? '#arrow' : '#clock');
  toggle.querySelector('svg').classList.toggle('back', historyOpen);
  if (historyOpen) renderHistory();
  if (focus) {
    window.scrollTo(0, 0);
    byId(historyOpen ? 'history-title' : showingResult ? 'mood' : 'prompt').focus({ preventScroll: true });
  }
}

function toggleHistory() {
  if (location.hash === '#history') {
    if (history.state?.fromQuiz) history.back();
    else {
      history.replaceState(null, '', location.pathname + location.search);
      renderPage();
    }
  } else {
    history.pushState({ fromQuiz: true }, '', '#history');
    renderPage();
  }
}

byId('history-toggle').addEventListener('click', toggleHistory);
byId('resume').addEventListener('click', toggleHistory);
window.addEventListener('popstate', () => renderPage());
window.addEventListener('storage', () => {
  if (!byId('history').hidden) renderHistory();
});
showQuestion(0, false);
renderPage(false);
