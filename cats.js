'use strict';

// 让同一只橘猫演示不同姿态。每个表情都可独立缩放。
const catEmoji = (() => {
  const ink = '#60351f';
  const fur = '#ffb558';
  const stripe = '#ef8135';
  const white = '#fffdf3';
  const pink = '#ff9c8a';

  function path(d, fill = 'none', width = 3.3, color = ink) {
    return `<path d="${d}" fill="${fill}" stroke="${color}" stroke-width="${width}"/>`;
  }

  function oval(x, y, rx, ry, color) {
    return `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${color}"/>`;
  }

  function mirror(shape) {
    return shape + `<g transform="translate(120 0) scale(-1 1)">${shape}</g>`;
  }

  function ears(type) {
    const shapes = {
      up: ['M17 51Q15 30 20 14Q21 9 27 11Q38 15 48 27', 'M24 39Q23 27 26 20Q33 23 39 30Z'],
      side: ['M16 53Q6 42 4 30Q3 25 9 25Q28 22 44 30', 'M18 45L11 31Q23 29 33 33Z'],
      back: ['M18 53Q10 49 4 42Q0 38 6 35Q17 29 36 32', 'M17 46L10 39Q19 35 28 36Z'],
      turn: ['M17 52Q6 37 9 22Q10 17 15 19Q32 21 45 28', 'M19 43Q15 36 15 26Q26 27 33 32Z']
    };
    function ear(style) {
      const [outside, inside] = shapes[style];
      return path(outside, fur) + path(inside, pink, 1.7, '#c96434');
    }
    if (type === 'turn') {
      return ear('turn') + '<g transform="translate(120 0) scale(-1 1)">' + ear('up') + '</g>';
    }
    return mirror(ear(type));
  }

  function eyes(type) {
    switch (type) {
      case 'closed': return mirror(path('M30 55Q39 64 48 55', 'none', 3.8));
      case 'happy': return mirror(path('M30 58Q39 46 48 58', 'none', 4));
      case 'angry': return mirror(path('M30 49L48 56Q34 69 30 49Z', ink, 2.6));
      case 'side': return mirror(path('M30 54L47 53Q40 64 32 57', ink, 2));
      case 'round': return mirror(oval(39, 55, 11.8, 12.5, '#48261d') +
        oval(43, 50, 3.8, 3.8, white) + oval(34, 59, 1.9, 1.9, '#ffdcab'));
      case 'stare': return mirror(path('M26 54Q39 38 51 55Q39 71 26 54Z', '#c5d77d', 2.6) +
        oval(39, 54, 3.3, 8, ink) + oval(41, 51, 2, 2, white));
      default: return mirror(oval(39, 55, 5.4, 6.6, '#48261d') + oval(41, 52, 1.9, 1.9, white));
    }
  }

  function face(ear = 'up', eye = 'normal', mouth = 'smile') {
    const cheeks = 'M19 44C2 72 24 89 60 89S118 72 101 44';
    const brow = 'M24 39C40 21 80 21 96 39';
    let expression = path('M49 64Q52 71 60 63Q68 71 71 64', 'none', 2.6);
    if (mouth === 'open') expression = path('M52 65Q60 86 68 65', pink, 2.5) + expression;
    if (mouth === 'frown') expression = path('M53 69Q60 63 67 69', 'none', 2.8);
    if (mouth === 'small') expression = oval(60, 69, 3.3, 3.4, ink);
    if (mouth === 'hiss') expression = path('M48 74L50 65Q60 60 70 65L72 74Z', pink, 2.6) +
      path('M50 65L53 71L56 64M64 64L67 71L70 65', white, 1.4);

    return ears(ear) + path(cheeks + 'L96 38Q60 14 24 38Z', fur, 0) +
      path(brow, fur) + path(cheeks, fur) +
      path('M15 63Q25 57 40 59C51 60 51 45 60 45S69 60 80 59Q95 57 105 63Q102 87 60 87Q18 87 15 63Z', white, 0) +
      path('M43 30Q50 47 51 28M56 27Q60 52 64 27M69 28Q70 47 77 30', stripe, 0) +
      mirror(path('M17 52Q33 55 16 58Z', stripe, 0) + oval(29, 66, 7.4, 4.1, '#ffb29d') +
        path('M21 62L7 60M21 69L9 73', 'none', 2.5)) +
      path(cheeks) + eyes(eye) +
      path('M56 59Q60 57 64 59Q64 61 60 63Q56 61 56 59', ink, 1.6) + expression;
  }

  const motion = (d) => path(d, 'none', 3.3, '#ed8136');
  function earEmoji(i) {
    return [
      face(),
      face('side', 'side'),
      face('back', 'angry', 'frown') + motion('M12 27L7 21M22 25L20 17M108 27L113 21M98 25L100 17'),
      '<g transform="rotate(-7 60 50)">' + face('turn', 'normal', 'small') + '</g>' +
        motion('M6 18Q14 9 30 11L25 5M30 11L23 15M112 30Q115 15 104 8L104 15M104 8L111 8')
    ][i];
  }

  function voiceEmoji(i) {
    const extra = [
      motion('M6 38Q0 46 5 54M114 38Q120 46 115 54'),
      path('M91 30V14L106 9V24M91 30Q91 36 83 36Q77 33 84 29ZM106 24Q105 31 98 30Q93 26 99 24Z', '#ff9750', 3, '#cc6734'),
      motion('M11 18L19 18L17 11M26 12L26 18L33 17M108 29L115 24M103 22L107 14'),
      [50, 60, 70].map(x => oval(x, 12, 2.8, 2.8, ink)).join('')
    ];
    const heads = [face('up', 'happy'), face('up', 'normal', 'open'),
      face('back', 'angry', 'hiss'), face('up', 'closed')];
    return '<g transform="translate(4 9) scale(.9)">' + heads[i] + '</g>' + extra[i];
  }

  // 侧面姿势中的头和尾巴。
  function head(x, y, eye, angle = 0) {
    return `<g transform="translate(${x} ${y}) rotate(${angle}) scale(.48) translate(-60 -50)">` +
      face(eye === 'angry' ? 'back' : 'up', eye) + '</g>';
  }

  function tail(d, stripes) {
    return path(d, 'none', 19) + path(d, 'none', 13, fur) + path(stripes, 'none', 4.8, stripe);
  }

  function tailEmoji(i) {
    const tails = [
      tail('M68 64Q98 66 93 35Q91 10 103 12', 'M89 23L98 24M90 36L97 35M88 49L96 51'),
      tail('M68 60C95 54 80 87 108 82', 'M87 65L81 70M89 74L85 80M100 78L98 85'),
      tail('M68 60C105 61 81 25 110 29', 'M91 33L98 38M86 44L94 46M82 54L88 60') +
        motion('M82 33Q86 20 98 17M102 49Q100 41 111 39M100 63L109 56'),
      path('M64 66L68 48L78 50L74 37L81 38L73 24L83 26L82 9L94 17L98 4L107 18L115 13L111 29L118 26L110 45L116 44Q101 76 77 72Z', fur) +
        path('M82 27L102 33L86 37M84 45L102 50L85 55', stripe, 0),
      ''
    ];
    const body = path('M23 47Q46 33 69 47Q82 55 78 82Q78 91 66 87L62 74L41 73L39 86Q25 94 25 83Z', fur) +
      path('M46 43Q52 64 54 44M57 45Q63 64 66 48', stripe, 0) +
      path('M24 81L39 81M65 82L78 82', 'none', 2.5);
    return tails[i] + body + head(30, i === 4 ? 53 : 40, i === 3 ? 'round' : 'normal') +
      (i === 4 ? tail('M74 59Q82 87 50 83', 'M71 69L78 71M65 78L69 85M55 80L56 87') : '');
  }

  function bodyEmoji(i) {
    switch (i) {
      case 0:
        return tail('M83 69Q106 77 109 60', 'M99 67L100 75') +
          path('M32 60Q20 28 37 32L50 47L74 50Q88 17 95 40Q100 83 64 85Q33 86 32 60Z', fur) +
          oval(62, 65, 23, 16, white) + head(31, 62, 'happy', -40) +
          path('M53 60Q56 34 67 45L67 57M74 61Q80 37 90 51L87 65', white);
      case 1:
        return tail('M83 75Q112 86 107 64', 'M97 74L97 81') +
          path('M20 76Q21 38 62 42Q95 40 97 74Q96 90 72 86L26 86Q17 86 20 76Z', fur) +
          path('M61 44Q67 65 70 44M74 46Q81 66 83 50', stripe, 0) +
          path('M25 71Q6 86 25 88H40Q56 88 47 74M51 74Q65 72 62 86L46 86', white) +
          head(35, 53, 'closed');
      case 2:
        return tail('M84 48Q104 51 103 19', 'M97 31L105 33M91 42L96 47') +
          path('M20 52Q26 31 46 26L44 19L55 22L60 15L65 21L77 18L76 24Q93 32 92 82Q92 92 77 87L66 60Q45 48 38 85Q30 92 24 86Z', fur) +
          path('M49 26Q56 47 58 25M63 25Q72 47 73 26', stripe, 0) + head(29, 49, 'angry', -12);
      case 3:
        return path('M19 60C16 12 99 5 101 59Q100 91 56 86Q16 86 19 60Z', fur) +
          path('M49 24Q55 55 59 23M65 23Q75 54 77 26M81 30Q83 51 94 42', stripe, 0) +
          head(37, 55, 'closed', -14) + tail('M93 53Q103 90 42 80', 'M87 68L94 72M74 75L77 83M60 77L60 85');
      case 4:
        return tail('M80 45Q101 42 102 14', 'M94 24L101 28M87 35L92 41') +
          path('M21 82C33 69 47 39 76 38Q97 40 92 85Q81 94 68 84L77 77L49 83Z', fur) +
          path('M62 43Q70 63 70 41M74 40Q79 64 83 42', stripe, 0) +
          path('M51 74Q24 71 11 80Q5 90 29 89H54Q65 89 60 78', white) + head(35, 61, 'round');
    }
  }

  return (step, choice, emoji) => {
    const render = [earEmoji, i => face('up', ['closed', 'normal', 'round', 'stare'][i]),
      tailEmoji, bodyEmoji, voiceEmoji][step];
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 100" class="cat-emoji" role="img" aria-label="${emoji}" stroke-linecap="round" stroke-linejoin="round">${render(choice)}</svg>`;
  };
})();
