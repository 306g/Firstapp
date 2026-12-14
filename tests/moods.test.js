'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const source = readFileSync(require.resolve('../moods.js'), 'utf8');
const { questions, moods, analyze } = runInNewContext(source + '\n({ questions, moods, analyze })');

test('典型姿态分别对应六种情绪和混合情绪', () => {
  const examples = [
    [[0, 0, 1, 1, 0], '放松满足'],
    [[0, 1, 0, 4, 1], '开心想玩'],
    [[3, 3, 0, 1, 3], '好奇'],
    [[2, 2, 4, 3, 3], '紧张害怕'],
    [[2, 3, 2, 2, 2], '生气防御'],
    [[1, 1, 1, 3, 3], '可能不舒服'],
    [[1, 0, 1, 3, 3], '混合情绪']
  ];
  for (const [choices, name] of examples) assert.equal(analyze(choices).name, name);
});

test('所有 1600 种组合都按总分判断，平分或只差 1 分时列出混合情绪', () => {
  const combinations = questions.reduce((previous, q) =>
    previous.flatMap(row => q.options.map((_, i) => [...row, i])), [[]]);
  assert.equal(combinations.length, 1600);

  for (const answers of combinations) {
    const scores = Array(moods.length).fill(0);
    const selected = answers.map((i, step) => questions[step].options[i]);
    for (const option of selected) {
      assert.equal(option.points.length, moods.length);
      option.points.forEach((score, i) => { scores[i] += score; });
    }
    const best = Math.max(...scores);
    const leaders = moods.filter((_, i) => scores[i] >= best - 1);
    const result = analyze(answers);
    assert.ok(result.emoji && result.reason && result.advice);
    assert.ok(selected.some(option => result.reason.includes(option.label)));
    if (leaders.length > 1) {
      assert.equal(result.name, '混合情绪');
      assert.deepEqual(new Set(result.details.split('、')), new Set(leaders.map(mood => mood.name)));
    } else {
      assert.equal(result.name, leaders[0].name);
    }
  }
});

test('有哈气信号时，即使玩耍分数最高，也建议暂时停止接触', () => {
  const result = analyze([0, 1, 0, 4, 2]);
  assert.equal(result.name, '开心想玩');
  assert.match(result.advice, /先别抚摸/);
});
