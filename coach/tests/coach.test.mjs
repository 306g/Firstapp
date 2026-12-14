import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { angle, measure, unpack, analyzeFrames, countReps, scoreReps, exercises } from '../analysis.mjs';
import { atTime } from '../overlay.mjs';

function close(actual, expected, epsilon = .001) {
  assert.ok(Math.abs(actual - expected) <= epsilon, actual + ' ≉ ' + expected);
}

function trace(keys, fps = 30) {
  const samples = [];
  for (let i = 1; i < keys.length; i++) {
    const [start, a] = keys[i - 1], [end, b] = keys[i];
    const n = Math.round((end - start) * fps);
    for (let j = 0; j < n; j++) {
      samples.push({ time: start + j / fps, value: a + (b - a) * j / n });
    }
  }
  samples.push({ time: keys.at(-1)[0], value: keys.at(-1)[1] });
  return samples;
}

test('使用像素坐标计算角度，排除重叠、低可信度和画面外的点', () => {
  const data = new Int16Array(99);
  data.set([2500, 5000, 99], 23 * 3);
  data.set([5000, 5000, 99], 25 * 3);
  data.set([7500, 10000, 99], 27 * 3);
  const points = unpack(data, 800, 400);
  assert.equal(points.length, 33);
  close(measure(points, 'squat', 0).value, 135);
  assert.equal(angle(points[23], points[23], points[27]), null);
  points[27].visibility = .2;
  assert.equal(measure(points, 'squat', 0), null);
  data[27 * 3] = 11000;
  assert.equal(measure(unpack(data, 800, 400), 'squat', 0), null);
});

for (const [type, expected, worst] of [
  ['squat', 5, 2], ['bench', 6, 3], ['raise', 7, 6], ['row', 6, 5],
]) {
  test(exercises[type].name + '在不同帧率下识别完整周期，区分发力和回程', () => {
    const [rest, peak] = type === 'raise' ? [10, 90] : [170, 75];
    for (const fps of [15, 24, 30, 60]) {
      const values = trace([[0, rest], [1, rest], [3, peak], [4, rest], [7, rest], [9, peak], [10, rest]], fps);
      const reps = countReps(values, type);
      assert.equal(reps.length, 2);
      close(reps[0].start, 1, .1);
      close(reps[1].start, 7, .1);
      for (const r of reps) {
        close(r.min, Math.min(rest, peak), 6);
        close(r.max, Math.max(rest, peak), 6);
        close(r.down, type === 'row' || type === 'raise' ? 1 : 2, .13);
        close(r.up, type === 'row' || type === 'raise' ? 2 : 1, .13);
        close(r.up + r.down, r.end - r.start);
      }
    }
  });

  test(exercises[type].name + '示例的逐帧 MediaPipe 数据', () => {
    const json = readFileSync(new URL('../assets/' + type + '.json', import.meta.url));
    const frames = JSON.parse(json).map(([ms, data]) => ({ time: ms / 1000, data }));
    assert.ok(frames.every(({ data }) => data === null || data.length === 99));
    const report = analyzeFrames(frames, type, 864, 486);
    assert.equal(report.reps.length, expected);
    assert.equal(report.worst, worst);
    assert.equal(report.reps[0].score, 100);
    assert.equal(report.reps[worst].score, Math.min(...report.reps.map(r => r.score)));
    assert.ok(report.reps.every(rep => rep.min < rep.max && rep.up > 0 && rep.down > 0));
  });
}

test('跳过半次、零星跳点和长时间遮挡，恢复后继续计次', () => {
  const partial = trace([[0, 80], [1, 170], [2, 160], [3, 170], [4, 85]]);
  partial[52].value = 30;
  assert.equal(countReps(partial, 'squat').length, 0);
  const two = trace([[0, 170], [1, 85], [2, 170], [3, 85], [4, 170]]);
  const result = countReps(two.filter(s => s.time < .95 || s.time > 1.5), 'squat');
  assert.equal(result.length, 1);
  close(result[0].start, 2, .1);
});

test('低速动作不因逐帧角度变化太小而漏计', () => {
  const slow = trace([[0, 175], [5, 75], [9, 175]], 60);
  const reps = countReps(slow, 'squat');
  assert.equal(reps.length, 1);
  close(reps[0].down, 5, .2);
  close(reps[0].up, 4, .2);
});

test('首下为基准，得分有上下限，偏差最大值包含所有后续次数', () => {
  const base = { min: 60, max: 170, up: 1, down: 2 };
  const small = { ...base, min: 88 };
  const extreme = { min: 100, max: 130, up: 4, down: 6 };
  const result = scoreReps([base, small, extreme, base], 'squat');
  assert.deepEqual(result.reps.map(r => r.score), [100, 72, 0, 100]);
  assert.equal(result.worst, 2);
  assert.match(result.tip, /第 3 下.*小了/);
  assert.equal(scoreReps([base], 'bench').worst, -1);
  assert.equal(scoreReps([], 'bench').worst, -1);
  assert.match(scoreReps([base, { ...base, up: .5 }], 'bench').tip, /最后一下.*上推.*快/);
});

test('回放根据实际时间定位，缺少骨架时清空画面', () => {
  const frames = [{ time: .1, data: 'a' }, { time: .15, data: null }, { time: .22, data: 'b' }];
  assert.equal(atTime(frames, 0), undefined);
  assert.equal(atTime(frames, .13), 'a');
  assert.equal(atTime(frames, .2), null);
  assert.equal(atTime(frames, .22), 'b');
});
