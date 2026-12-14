export const exercises = {
  squat: { name: '深蹲', joint: '膝', indices: [23, 25, 27], rest: 32, peak: 65, range: 40,
    lift: '起身', lower: '下蹲', view: '从侧面拍摄，髋、膝和脚踝都要入镜。' },
  bench: { name: '卧推', joint: '肘', indices: [11, 13, 15], rest: 40, peak: 65, range: 36,
    lift: '上推', lower: '下放', view: '从斜侧方拍摄，避免杠铃片挡住肩、肘或手腕。' },
  raise: { name: '侧平举', joint: '肩', indices: [23, 11, 13], rest: 35, peak: 54, range: 32,
    lift: '上举', lower: '下放', liftFirst: true, view: '从正面拍摄，髋部和两侧手肘都要入镜。' },
  row: { name: '坐姿划船', joint: '肘', indices: [11, 13, 15], rest: 48, peak: 60, range: 35,
    lift: '回拉', lower: '还原', liftFirst: true, view: '从侧面拍摄，让肩、肘和手腕在拉回时保持可见。' },
};

export function angle(a, b, c) {
  const x = a.x - b.x, y = a.y - b.y;
  const u = c.x - b.x, v = c.y - b.y;
  if (Math.hypot(x, y) < 1 || Math.hypot(u, v) < 1) return null;
  return Math.atan2(Math.abs(x * v - y * u), x * u + y * v) * 180 / Math.PI;
}

export function measure(points, type, side) {
  if (!points) return null;
  const joints = exercises[type].indices.map(index => points[index + side]);
  if (joints.some(p => !p || p.visibility < 0.45 || p.inFrame === false)) return null;
  const value = angle(...joints);
  return value == null ? null : { value, joints, confidence: Math.min(...joints.map(p => p.visibility)) };
}

function smooth(samples) {
  // Time-based median filter keeps the same noise tolerance at 24, 30 and 60 fps.
  let left = 0, right = 0;
  return samples.map(({ time }) => {
    while (samples[left].time < time - 0.075) left++;
    while (right < samples.length && samples[right].time <= time + 0.075) right++;
    const window = samples.slice(left, right).map(s => s.value).sort((a, b) => a - b);
    const mid = Math.floor(window.length / 2);
    return { time, value: (window[mid] + window[window.length - 1 - mid]) / 2 };
  });
}

function cycles(samples, type) {
  const config = exercises[type];
  const reps = [];
  // The excursion grows as the knee/elbow bends or the arm rises.
  const path = smooth(samples).map(s => ({ ...s, depth: type === 'raise' ? s.value : 180 - s.value }));
  let start = -1, peak = -1;
  for (let i = 0; i < path.length; i++) {
    const p = path[i];
    if (start < 0) {
      if (p.depth <= config.rest) start = peak = i;
      continue;
    }
    if (p.depth >= path[peak].depth) peak = i;
    const high = path[peak].depth;
    if (high < config.peak || high - path[start].depth < config.range) {
      if (p.depth <= config.rest && (p.depth <= path[start].depth || high - p.depth > 12)) {
        start = peak = i;
      }
      continue;
    }
    if (p.depth > config.rest || high - p.depth < config.range * 0.8) continue;

    // Follow the return to its local minimum, stopping before the next repetition.
    let end = i;
    while (i + 1 < path.length && path[i + 1].depth <= path[end].depth + 9 &&
           path[i + 1].time - path[end].time <= 0.35) {
      i++;
      if (path[i].depth < path[end].depth) end = i;
    }
    // Exclude waiting at rest. A hold at the turning point is split between phases.
    const baseline = path[start].depth;
    for (let j = start + 1; j < peak; j++) {
      if (path[j].depth <= baseline + 2) start = j;
    }
    let firstPeak = peak;
    while (firstPeak > start && path[firstPeak - 1].depth >= high - 2) firstPeak--;
    let lastPeak = peak;
    while (lastPeak < end && path[lastPeak + 1].depth >= high - 2) lastPeak++;
    const turn = (path[firstPeak].time + path[lastPeak].time) / 2;
    const first = turn - path[start].time;
    const second = path[end].time - turn;
    if (first >= 0.18 && second >= 0.18) {
      const rest = Math.min(path[start].depth, path[end].depth);
      reps.push({
        start: path[start].time, end: path[end].time,
        min: type === 'raise' ? rest : 180 - high,
        max: type === 'raise' ? high : 180 - rest,
        down: config.liftFirst ? second : first,
        up: config.liftFirst ? first : second,
      });
    }
    start = peak = end;
  }
  return reps;
}

export function countReps(samples, type) {
  const reps = [];
  let segment = [];
  for (const sample of samples) {
    if (!Number.isFinite(sample.value)) continue;
    if (segment.length && sample.time - segment[segment.length - 1].time > 0.35) {
      reps.push(...cycles(segment, type));
      segment = [];
    }
    segment.push(sample);
  }
  return reps.concat(cycles(segment, type));
}

function deviation(rep, base) {
  const angleCost = key => Math.min(30, Math.abs(rep[key] - base[key]));
  const timeCost = key => Math.min(20, 20 * Math.abs(rep[key] / base[key] - 1));
  return { min: angleCost('min'), max: angleCost('max'), down: timeCost('down'), up: timeCost('up') };
}

function feedback(index, reps, type) {
  const rep = reps[index], base = reps[0];
  const costs = deviation(rep, base);
  const config = exercises[type];
  const label = index === reps.length - 1 ? '最后一下' : '第 ' + (index + 1) + ' 下';
  const delta = (rep.max - rep.min) - (base.max - base.min);
  if (Math.max(...Object.values(costs)) < 3) return '各次动作的幅度和节奏都接近第 1 下，继续保持。';
  if (Math.abs(delta) >= 5 && costs.min + costs.max >= Math.max(costs.down, costs.up)) {
    return label + '的幅度比第 1 下' + (delta < 0 ? '小了 ' : '大了 ') + Math.round(Math.abs(delta)) + '°，注意保持动作幅度一致。';
  }
  const key = Object.keys(costs).sort((a, b) => costs[b] - costs[a])[0];
  if (key === 'min' || key === 'max') {
    const diff = Math.round(Math.abs(rep[key] - base[key]));
    if (type === 'raise' && key === 'max') {
      return label + '手臂比第 1 下' + (rep.max > base.max ? '多抬了 ' : '少抬了 ') + diff + '°，注意保持上举高度。';
    }
    return label + '的' + config.joint + '关节' + (key === 'min' ? '最小' : '最大') + '角度比第 1 下' +
      (rep[key] > base[key] ? '大了 ' : '小了 ') + diff + '°，请回看对比。';
  }
  const phase = key === 'down' ? config.lower : config.lift;
  return label + '的' + phase + '比第 1 下' + (rep[key] > base[key] ? '慢了 ' : '快了 ') +
    Math.abs(rep[key] - base[key]).toFixed(2) + ' 秒，注意保持节奏。';
}

export function scoreReps(reps, type) {
  let worst = -1, greatest = -1;
  const scored = reps.map((rep, index) => {
    const cost = Object.values(deviation(rep, reps[0])).reduce((a, b) => a + b, 0);
    if (index && cost > greatest) { worst = index; greatest = cost; }
    return { ...rep, score: Math.round(100 - cost) };
  });
  const tip = worst >= 1 ? feedback(worst, scored, type) :
    reps.length ? '已将第 1 下设为基准，再完成一下就能比较幅度和节奏。' :
      '没有识别到完整动作。' + exercises[type].view;
  return { reps: scored, worst, tip };
}

export function unpack(data, width, height) {
  if (!data) return null;
  return Array.from({ length: 33 }, (_, i) => ({
    x: data[i * 3] * width / 10000,
    y: data[i * 3 + 1] * height / 10000,
    visibility: data[i * 3 + 2] / 100,
    inFrame: data[i * 3] >= 0 && data[i * 3] <= 10000 && data[i * 3 + 1] >= 0 && data[i * 3 + 1] <= 10000,
  }));
}

// Use one side for the entire clip so a change in visibility cannot mimic a reversal.
export function analyzeFrames(frames, type, width, height) {
  const quality = [0, 0];
  const samples = [[], []];
  for (const { time, data } of frames) {
    const points = unpack(data, width, height);
    for (const side of [0, 1]) {
      const reading = measure(points, type, side);
      if (!reading) continue;
      quality[side] += reading.confidence;
      samples[side].push({ time, value: reading.value });
    }
  }
  const side = quality[1] > quality[0] ? 1 : 0;
  const report = scoreReps(countReps(samples[side], type), type);
  return { ...report, side };
}
