import { exercises, measure, unpack, analyzeFrames } from './analysis.mjs';
import { analyze } from './video.mjs';
import { draw, atTime } from './overlay.mjs';

const $ = id => document.getElementById(id);
const video = $('video');
const player = $('player');
const choices = [...document.querySelectorAll('[data-type]')];
let type = 'raise';
let side = 0;
let frames = [];
let reps = [];
let selectedFile;
let objectURL;
let job;
let stopAt;
let previewData;

const clock = (seconds, precise = false) => {
  const cs = Math.round(100 * (seconds || 0));
  const pair = n => String(Math.floor(n)).padStart(2, '0');
  return pair(cs / 6000) + ':' + pair(cs / 100 % 60) + (precise ? '.' + pair(cs % 100) : '');
};

function refresh(time = video.currentTime) {
  const duration = video.duration || 0;
  $('elapsed').textContent = clock(time);
  $('duration').textContent = clock(duration);
  $('seek').value = duration ? time / duration : 0;
  $('seek').style.setProperty('--position', Number($('seek').value) * 100 + '%');
  $('seek').setAttribute('aria-valuetext', clock(time));
  const data = job ? previewData : atTime(frames, time);
  if (!$('overlay').hidden) draw($('overlay'), video, data, type, side);
}

function setExercise(next) {
  type = next;
  for (const button of choices) button.setAttribute('aria-pressed', button.dataset.type === type);
  const config = exercises[type];
  $('view').textContent = config.view;
  $('down').textContent = config.lower;
  $('up').textContent = config.lift;
  $('badge').textContent = (selectedFile ? '' : '示例 · ') + config.joint + '关节';
}

function renderReport(report) {
  reps = report?.reps ?? [];
  $('tip').textContent = report?.tip ?? '正在准备影片…';
  $('count').textContent = report ? reps.length : '—';
  const average = key => reps.reduce((sum, r) => sum + key(r), 0) / reps.length;
  $('average').textContent = reps.length ? Math.round(average(r => r.score)) : '—';
  $('time').textContent = reps.length ? average(r => r.down + r.up).toFixed(2) : '—';
  $('save').disabled = !reps.length;
  $('rows').replaceChildren();
  reps.forEach((rep, i) => {
    const row = $('rows').insertRow();
    if (i === report.worst) row.classList.add('worst');
    const tag = i === report.worst ? '偏差最大' : i === 0 ? '基准' : '';
    row.insertCell().innerHTML =
      '<button aria-label="回放第 ' + (i + 1) + ' 下"><svg><use href="#i-play"/></svg>' + (i + 1) + '</button>' +
      (tag ? '<span class="tag">' + tag + '</span>' : '');
    const values = [clock(rep.start, true), Math.round(rep.min) + '°', Math.round(rep.max) + '°',
      rep.down.toFixed(2) + ' s', rep.up.toFixed(2) + ' s'];
    for (const value of values) row.insertCell().textContent = value;
    row.insertCell().innerHTML = '<div class="score"><span>' + rep.score +
      '</span><i style="--score:' + rep.score + '%"></i></div>';
    row.onclick = () => {
      video.currentTime = rep.start;
      stopAt = rep.end;
      player.scrollIntoView({ block: 'nearest' });
      play();
    };
  });
}

function summarize() {
  const report = analyzeFrames(frames, type, video.videoWidth, video.videoHeight);
  side = report.side;
  renderReport(report);
  refresh();
}

function notice(message, retry = false) {
  $('notice').hidden = !message;
  $('notice').querySelector('span').textContent = message;
  $('retry').hidden = !retry;
}

function busy(active) {
  $('processing').hidden = !active;
  $('controls').hidden = active;
  $('preview').hidden = !active;
  if (active) $('progress').removeAttribute('value');
  if (active) $('progressText').textContent = '正在加载姿态模型…';
  $('pick').disabled = active;
  for (const button of choices) button.disabled = active;
}

function setVideo(src) {
  return new Promise((resolve, reject) => {
    video.onloadedmetadata = () => {
      if (Number.isFinite(video.duration) && video.duration > 0 && video.videoWidth) resolve();
      else reject(new Error('影片没有有效的画面或时长。'));
    };
    video.onerror = () => reject(new Error('无法播放此影片，请改用 Safari 支持的 MP4 或 MOV。'));
    video.src = src;
    video.load();
  });
}

async function openClip(file) {
  job?.abort();
  const controller = new AbortController();
  job = controller;
  const { signal } = controller;
  selectedFile = file;
  video.pause();
  stopAt = null;
  frames = [];
  previewData = null;
  notice('');
  if (objectURL) URL.revokeObjectURL(objectURL);
  objectURL = file && URL.createObjectURL(file);
  player.classList.toggle('demo', !file);
  $('source').textContent = file ? '本机影片' : '示例影片';
  $('pick').querySelector('span').textContent = file ? '更换训练影片' : '从相册选择影片';
  $('formats').textContent = file ? file.name : '支持 MP4、MOV 格式';
  $('demo').hidden = !file;
  setExercise(type);
  renderReport(null);
  busy(!!file);
  $('play').disabled = $('seek').disabled = true;
  refresh();

  try {
    let results;
    if (file) {
      await setVideo(objectURL);
      signal.throwIfAborted();
      $('tip').textContent = '正在本机逐帧分析，请保持页面打开。';
      results = await analyze(file, video, $('preview'), signal, (time, data, number) => {
        previewData = data;
        const points = unpack(data, video.videoWidth, video.videoHeight);
        side = (measure(points, type, 0)?.confidence ?? 0) >= (measure(points, type, 1)?.confidence ?? 0) ? 0 : 1;
        $('progress').value = time / video.duration;
        $('progressText').textContent = '正在分析 ' + Math.floor(time / video.duration * 100) + '% · ' + number + ' 帧';
        refresh(time);
      });
    } else {
      const path = './assets/' + type;
      // Blob playback also permits precise seeking on static hosts without HTTP Range support.
      const [data, blob] = await Promise.all([
        fetch(path + '.json', { signal }).then(res => res.json()),
        fetch(path + '.mp4', { signal }).then(res => res.blob()),
      ]);
      signal.throwIfAborted();
      objectURL = URL.createObjectURL(blob);
      await setVideo(objectURL);
      results = data.map(([ms, data]) => ({ time: ms / 1000, data }));
    }
    signal.throwIfAborted();
    frames = results;
    video.currentTime = file ? 0 : { raise: 3, squat: 3.1, bench: 2, row: 2.2 }[type];
    $('play').disabled = $('seek').disabled = false;
    job = null;
    busy(false);
    summarize();
  } catch (error) {
    if (signal.aborted) return;
    console.error(error);
    job = null;
    busy(false);
    $('tip').textContent = '请重试或选择另一段影片。';
    notice(error.message.includes('影片') || error.message.includes('模型') ? error.message :
      '无法完成分析，请确认影片可以正常播放并检查网络。', true);
    refresh();
  }
}

for (const button of choices) {
  button.insertAdjacentHTML('beforeend', '<svg class="check"><use href="#i-check"/></svg>');
  button.onclick = () => {
    if (type === button.dataset.type) return;
    setExercise(button.dataset.type);
    stopAt = null;
    if (!selectedFile) openClip();
    else if (frames.length) summarize();
  };
}
$('pick').onclick = () => $('file').click();
$('file').onchange = event => {
  const file = event.target.files[0];
  if (!file) return;
  event.target.value = '';
  if (!/\.(mp4|mov)$/i.test(file.name) && !['video/mp4', 'video/quicktime'].includes(file.type)) {
    notice('请选择 MP4 或 MOV 格式的影片。');
    return;
  }
  openClip(file);
};
$('retry').onclick = () => openClip(selectedFile);
$('demo').onclick = () => openClip();
$('cancel').onclick = () => {
  job?.abort();
  job = null;
  previewData = null;
  busy(false);
  $('tip').textContent = '已取消分析。可以重新开始或更换影片。';
  notice('本次分析已取消。', true);
  refresh();
};

function play() {
  video.play().catch(error => {
    if (error.name !== 'AbortError') notice('无法播放影片，请检查影片编码后重试。');
  });
}
function togglePlay() {
  if ($('play').disabled) return;
  if (video.paused) play();
  else video.pause();
}
function playbackIcon() {
  $('play').querySelector('use').setAttribute('href', video.paused ? '#i-play' : '#i-pause');
  $('play').setAttribute('aria-label', video.paused ? '播放' : '暂停');
}
function tick(time) {
  if (stopAt != null && time >= stopAt) {
    video.pause();
    video.currentTime = stopAt;
    stopAt = null;
  }
  refresh(time);
}
function nextFrame() {
  if (video.requestVideoFrameCallback) {
    video.requestVideoFrameCallback((_, frame) => {
      if (!job) tick(frame.mediaTime);
      nextFrame();
    });
  } else {
    requestAnimationFrame(() => {
      if (!video.paused && !job) tick(video.currentTime);
      nextFrame();
    });
  }
}
video.onplay = playbackIcon;
video.onpause = playbackIcon;
video.onseeked = () => { if (!job) refresh(); };
video.onended = () => { stopAt = null; refresh(); };
video.onclick = $('play').onclick = togglePlay;
$('seek').oninput = () => {
  stopAt = null;
  video.currentTime = $('seek').value * video.duration;
  refresh();
};
$('speed').onclick = () => {
  const speeds = [1, .75, .5, .25, 1.5, 2];
  video.defaultPlaybackRate = video.playbackRate = speeds[(speeds.indexOf(video.playbackRate) + 1) % speeds.length];
  $('speed').textContent = video.playbackRate + '×';
};
$('skeleton').onclick = () => {
  $('overlay').hidden = !$('overlay').hidden;
  $('skeleton').setAttribute('aria-checked', !$('overlay').hidden);
  refresh();
};
$('expand').onclick = () => {
  const large = player.classList.toggle('large');
  document.body.classList.toggle('expanded', large);
  $('expand').querySelector('use').setAttribute('href', large ? '#i-collapse' : '#i-expand');
  $('expand').setAttribute('aria-label', large ? '缩小画面' : '放大画面');
  refresh();
};
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && player.classList.contains('large')) $('expand').click();
});
new ResizeObserver(() => refresh()).observe(player);
$('help').onclick = () => { video.pause(); $('guide').showModal(); };
$('close').onclick = () => $('guide').close();

$('save').onclick = () => {
  const config = exercises[type];
  const lines = [['动作', '次数', '开始时间(秒)', '最小角度(度)', '最大角度(度)', config.lower + '(秒)', config.lift + '(秒)', '得分', '标记']];
  reps.forEach((r, i) => lines.push([config.name, i + 1, r.start.toFixed(2), r.min.toFixed(1),
    r.max.toFixed(1), r.down.toFixed(2), r.up.toFixed(2), r.score, $('rows').rows[i].querySelector('.tag')?.textContent ?? '']));
  const csv = '\uFEFF' + lines.map(row => row.join(',')).join('\r\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  link.download = (selectedFile ? '' : '示例-') + config.name + '-逐次数据.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
};
openClip();
nextFrame();
