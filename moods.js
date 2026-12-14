'use strict';

// 每项的分值依次对应下列六种情绪。只用观察结果计分，照片不参与分析。
const moods = [
  {
    name: '放松满足', emoji: '😌', clue: '常见于放松时',
    reason: '这些表现常见于猫咪感到安全、愿意休息的时候。',
    advice: '让它按自己的节奏休息。可以轻轻慢眨眼回应，等它主动靠近再抚摸。露肚子也不一定是邀请你摸肚子哦。'
  },
  {
    name: '开心想玩', emoji: '😸', clue: '可能是在邀请你玩耍',
    reason: '它看起来精力充沛，可能在邀请你互动，或正准备追逐目标。',
    advice: '拿逗猫棒陪它玩一会儿，偶尔让它成功抓住玩具。用玩具代替手指，等它停下来就让它休息。'
  },
  {
    name: '好奇', emoji: '😺', clue: '可能是对周围的动静感到好奇',
    reason: '它可能听见了动静，正在集中注意力，想弄清周围发生了什么。',
    advice: '给它一点时间自己探索，留好可以退回去的安全空间。别突然抱起它或把它推向新事物。'
  },
  {
    name: '紧张害怕', emoji: '🙀', clue: '可能是紧张的信号',
    reason: '这些信号提示它可能感觉到了威胁，正在警惕周围或想躲起来。',
    advice: '减小声响，慢慢退开，给它留一条去安静角落的路。先别追、抱或强行安抚它。'
  },
  {
    name: '生气防御', emoji: '😾', clue: '可能是防御反应',
    reason: '它可能在警告对方保持距离，继续靠近可能让它更激动。',
    advice: '先停下互动，避免直视或伸手触碰。让人和其他宠物退开，给它时间自行平静下来。'
  },
  {
    name: '可能不舒服', emoji: '😿', clue: '有时也和身体不适有关',
    reason: '这些表现有时与不适有关，也可能只是在休息。关键是和平时相比有没有变化。',
    advice: '留意它的食欲、活动和如厕情况。如果和平时明显不同，或出现持续蜷缩、拒食等情况，请尽快联系兽医。'
  }
];

const questions = [
  {
    name: '耳朵', title: '猫咪的耳朵是什么状态？',
    options: [
      { label: '向前竖起', emoji: '😺', points: [1, 2, 3, 0, 0, 0] },
      { label: '侧向',     emoji: '😼', points: [0, 0, 0, 2, 1, 3] },
      { label: '向后压平', emoji: '😾', points: [0, 0, 0, 3, 5, 1] },
      { label: '转来转去', emoji: '🔄', points: [0, 1, 4, 1, 0, 0] }
    ]
  },
  {
    name: '眼睛', title: '猫咪的眼睛是什么样的？',
    options: [
      { label: '慢眨眼半闭', emoji: '😌', points: [5, 0, 0, 0, 0, 0] },
      { label: '正常',       emoji: '😺', points: [1, 1, 1, 0, 0, 0] },
      { label: '瞳孔放大',   emoji: '👀', points: [0, 2, 1, 3, 0, 1] },
      { label: '盯着不眨',   emoji: '👁️', points: [0, 1, 3, 1, 3, 0] }
    ]
  },
  {
    name: '尾巴', title: '猫咪的尾巴是什么状态？',
    options: [
      { label: '竖直向上', emoji: '⬆️', points: [2, 4, 2, 0, 0, 0] },
      { label: '放松下垂', emoji: '〰️', points: [3, 0, 1, 0, 0, 0] },
      { label: '快速甩动', emoji: '💨', points: [0, 1, 0, 1, 4, 0] },
      { label: '炸毛变粗', emoji: '💥', points: [0, 0, 0, 4, 3, 0] },
      { label: '夹在身下', emoji: '😨', points: [0, 0, 0, 5, 0, 2] }
    ]
  },
  {
    name: '身体', title: '猫咪现在是什么姿势？',
    options: [
      { label: '躺着露肚子', emoji: '😽', points: [5, 2, 0, 0, 0, 0] },
      { label: '放松坐卧',   emoji: '😌', points: [4, 0, 1, 0, 0, 0] },
      { label: '弓背',       emoji: '🙀', points: [0, 0, 0, 3, 4, 1] },
      { label: '缩成一团',   emoji: '😿', points: [1, 0, 0, 3, 0, 6] },
      { label: '压低准备扑', emoji: '🐅', points: [0, 6, 2, 0, 0, 0] }
    ]
  },
  {
    name: '声音', title: '猫咪发出了什么声音？',
    options: [
      { label: '呼噜',     emoji: '🎶', points: [4, 0, 0, 0, 0, 1] },
      { label: '喵喵叫',   emoji: '😸', points: [0, 3, 2, 0, 0, 1] },
      { label: '哈气低吼', emoji: '😾', points: [0, 0, 0, 2, 6, 0] },
      { label: '安静',     emoji: '🤫', points: [1, 0, 1, 1, 0, 1] }
    ]
  }
];

function analyze(answers) {
  const choices = questions.map((q, i) => q.options[answers[i]]);
  const ranked = moods.map((mood, index) => ({
    ...mood, index,
    score: choices.reduce((sum, choice) => sum + choice.points[index], 0)
  })).sort((a, b) => b.score - a.score);
  const top = ranked[0];
  const close = ranked.filter(item => top.score - item.score <= 1);

  // 只引用这次实际选中的信号，按贡献大小排列。
  function signals(mood, count) {
    return choices.map((choice, i) => ({
      weight: choice.points[mood.index],
      text: questions[i].name + '「' + choice.label + '」'
    })).filter(signal => signal.weight > 0)
      .sort((a, b) => b.weight - a.weight)
      .slice(0, count).map(signal => signal.text).join('、');
  }

  const mixed = close.length > 1;
  const cautious = close.find(item => item.index >= 3);
  let advice = top.advice;
  if (mixed) {
    advice = cautious ? cautious.advice : '先观察它接下来的动作，等它主动靠近，再尝试轻声回应或用玩具互动。过一会儿可以再测一次。';
  }
  // 即使其他信号得分更高，出现明显的防御动作时也先给猫咪空间。
  if (!cautious && choices.some(choice => choice.points[3] >= 4 || choice.points[4] >= 4)) {
    advice = '还有一些动作提示它可能正感到紧张。先别抚摸或逗它，给它留出退路，等它放松后再观察。';
  }
  if (!mixed) {
    return { name: top.name, emoji: top.emoji, advice,
      reason: signals(top, 3) + '。' + top.reason };
  }
  const clues = close.map(item => signals(item, 1) + item.clue);
  return {
    name: '混合情绪', emoji: '😽', details: close.map(item => item.name).join('、'),
    reason: clues.join('，') + '。这些情绪的得分接近，暂时难以区分。',
    advice
  };
}
