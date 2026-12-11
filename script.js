(() => {
  const VW = 1501, VH = 1440;            // 포스터 상단(실루엣 격자) 영역의 좌표계
  const ROUND_MS = 90 * 1000;            // 한 회차의 길이
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const POSES = window.POSES || {};

  // 포스터 배치 그대로: [포즈 번호, x, y, w, h] (영역 대비 비율)
  const FIGS = [[1,0.058,0.0319,0.0999,0.1431],[3,0.3624,0.0375,0.1179,0.1333],[4,0.5203,0.0312,0.1159,0.1458],[5,0.6889,0.0319,0.0926,0.1437],[6,0.8314,0.0375,0.1219,0.1326],[7,0.0426,0.2118,0.1299,0.1111],[8,0.2125,0.1951,0.1046,0.1451],[9,0.3871,0.1951,0.068,0.1451],[10,0.5043,0.2208,0.1479,0.0931],[12,0.8394,0.216,0.1053,0.1021],[13,0.0466,0.3597,0.1213,0.1424],[14,0.2019,0.3569,0.1252,0.1486],[15,0.3877,0.3549,0.068,0.1514],[16,0.537,0.3556,0.0833,0.1514],[17,0.6969,0.3556,0.0773,0.1507],[18,0.8628,0.366,0.0586,0.1306],[19,0.0353,0.559,0.1446,0.0722],[20,0.2105,0.5292,0.1079,0.1306],[22,0.5123,0.5437,0.1332,0.1021],[23,0.6822,0.5181,0.1066,0.1528],[24,0.8381,0.5201,0.1093,0.1486],[25,0.0433,0.6882,0.1292,0.1396],[26,0.2232,0.6847,0.0826,0.1465],[27,0.3817,0.684,0.0793,0.1486],[28,0.5137,0.7014,0.1292,0.1132],[30,0.8354,0.6951,0.1139,0.1264],[31,0.05,0.8479,0.1159,0.1472],[32,0.1972,0.8514,0.1346,0.1396],[33,0.3618,0.8618,0.1193,0.1201],[35,0.6629,0.8528,0.1446,0.1382],[36,0.8254,0.8729,0.1339,0.0979]];

  // 제목 글자 중심 (포스터 픽셀)
  const LETTERS = [[365,140],[1120,378],[625,850],[1107,1090],[867,1330]];
  const LETTER_GAP = 52;

  const $ = id => document.getElementById(id);
  const stage = $('stage'), svg = $('lines');
  const NS = 'http://www.w3.org/2000/svg';
  const pad2 = n => String(n).padStart(2, '0');
  const poseName = p => (POSES[p] || [])[0] || `자세 ${pad2(p)}`;
  const poseDesc = p => (POSES[p] || [])[1] || '';

  // 글자 배치
  stage.querySelectorAll('.stage__title span[data-k]').forEach((el, i) => {
    const [x, y] = LETTERS[i];
    el.style.left = (x / VW * 100) + '%';
    el.style.top = (y / VH * 100) + '%';
    el.style.animationDelay = reduce ? '0s' : (0.25 + i * 0.32) + 's';
  });

  function segment(a, b, ga, gb, animate, delay) {
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
    const ux = dx / d, uy = dy / d;
    const l = document.createElementNS(NS, 'line');
    l.setAttribute('x1', a[0] + ux * ga); l.setAttribute('y1', a[1] + uy * ga);
    l.setAttribute('x2', b[0] - ux * gb); l.setAttribute('y2', b[1] - uy * gb);
    const len = Math.max(1, d - ga - gb);
    l.style.setProperty('--len', Math.ceil(len / VW * stage.clientWidth * 1.5) + 'px');
    if (animate && !reduce) l.setAttribute('class', 'is-new');
    if (delay) l.style.animationDelay = delay + 's';
    svg.appendChild(l);
    return l;
  }

  // 제목을 잇는 지그재그 선
  for (let i = 0; i < LETTERS.length - 1; i++) {
    segment(LETTERS[i], LETTERS[i + 1], LETTER_GAP, LETTER_GAP, true, 0.4 + i * 0.32);
  }

  // 실루엣 배치
  const figs = FIGS.map(([p, x, y, w, h]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'fig';
    b.style.left = x * 100 + '%'; b.style.top = y * 100 + '%';
    b.style.width = w * 100 + '%'; b.style.height = h * 100 + '%';
    b.setAttribute('aria-label', `${pad2(p)} ${poseName(p)}`);
    const n = pad2(p);
    b.innerHTML = `<span class="fig__body"><img class="fig__ink" src="assets/fig/ink/p${n}.png" alt=""><img class="fig__green" src="assets/fig/green/p${n}.png" alt=""></span>`;
    stage.appendChild(b);
    const f = {
      p, el: b, on: false, line: null, tag: null,
      c: [(x + w / 2) * VW, (y + h / 2) * VH],
      r: Math.min(w * VW, h * VH) * 0.42,
      top: [(x + w / 2) * VW, y * VH],
    };
    b.addEventListener('click', () => grow(f));
    b.addEventListener('mouseenter', () => preview(f));
    b.addEventListener('focus', () => preview(f));
    b.addEventListener('mouseleave', restore);
    b.addEventListener('blur', restore);
    return f;
  });

  // ---------- 자세 설명 캡션 ----------
  const cap = { no: $('cap-no'), title: $('cap-title'), desc: $('cap-desc') };
  const capIdle = { no: '', title: cap.title.textContent, desc: cap.desc.textContent };
  let pinned = null;   // 마지막으로 무대에 선 몸

  function showCaption(no, title, desc, lit) {
    cap.no.textContent = no; cap.title.textContent = title; cap.desc.textContent = desc;
    $('caption').classList.toggle('is-lit', !!lit);
  }
  function preview(f) {
    if (busy) return;
    showCaption(pad2(f.p), poseName(f.p), poseDesc(f.p), f.on);
  }
  function restore() {
    if (pinned) showCaption(pad2(pinned.p), poseName(pinned.p), poseDesc(pinned.p), true);
    else showCaption(capIdle.no, capIdle.title, capIdle.desc, false);
  }

  // ---------- 회차 ----------
  const round = { state: $('round-state'), bar: $('round-bar'), meta: $('round-meta'), count: $('round-count'), time: $('round-time') };
  let busy = false, started = 0, raf = 0, lit = 0;

  const fmt = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${pad2(s % 60)}`; };

  function tick() {
    const left = ROUND_MS - (performance.now() - started);
    round.bar.style.transform = `scaleX(${Math.max(0, left / ROUND_MS)})`;
    round.time.textContent = fmt(left);
    if (left <= 0) { bow(); return; }
    raf = requestAnimationFrame(tick);
  }

  function startRound() {
    started = performance.now();
    $('round').classList.add('is-running');
    round.state.textContent = '공연 중';
    round.meta.hidden = false;
    raf = requestAnimationFrame(tick);
  }

  // 갈래는 마지막으로 무대에 선 몸에서 이어진다 (처음에는 제목의 마지막 글자 '는')
  const START = { pt: LETTERS[LETTERS.length - 1], gap: LETTER_GAP };
  let tip = START;

  function grow(f) {
    if (f.on || busy) return;
    if (!lit) startRound();
    f.on = true; lit++;
    f.line = segment(tip.pt, f.c, tip.gap, f.r, true);
    tip = { pt: f.c, gap: f.r };
    f.el.classList.add('is-on');
    f.el.setAttribute('aria-pressed', 'true');
    f.el.style.setProperty('--dur', (1.1 + Math.random() * 0.8).toFixed(2) + 's');
    f.el.style.setProperty('--delay', (-Math.random()).toFixed(2) + 's');

    const tag = document.createElement('span');
    tag.className = 'tag'; tag.textContent = poseName(f.p);
    tag.style.left = (f.top[0] / VW * 100) + '%';
    tag.style.top = (f.top[1] / VH * 100 - 0.8) + '%';
    stage.appendChild(tag); f.tag = tag;

    pinned = f;
    restore();
    round.count.textContent = lit;
    $('live').textContent = `${poseName(f.p)}, 무대에 섰습니다.`;
  }

  function bow() {
    if (busy || !lit) return;
    busy = true;
    cancelAnimationFrame(raf);
    round.bar.style.transform = 'scaleX(0)';
    round.state.textContent = '공연자들이 함께 인사합니다.';
    round.meta.hidden = true;
    $('live').textContent = '회차가 끝나 공연자들이 함께 인사합니다.';
    stage.classList.add('is-bow');
    setTimeout(clear, reduce ? 1200 : 3400);
  }

  function clear() {
    cancelAnimationFrame(raf);
    figs.forEach(f => {
      if (!f.on) return;
      f.on = false; f.el.classList.remove('is-on'); f.el.removeAttribute('aria-pressed');
      f.line && f.line.remove(); f.tag && f.tag.remove();
      f.line = f.tag = null;
    });
    stage.classList.remove('is-bow');
    $('round').classList.remove('is-running');
    round.bar.style.transform = '';
    round.state.textContent = '무대를 정리했습니다. 다음 몸이 서면 새 회차가 시작됩니다.';
    round.meta.hidden = true;
    lit = 0; busy = false; pinned = null; tip = START;
    restore();
  }

  $('reset').addEventListener('click', bow);

  // 글의 마지막 문장: 손을 들어 올리면 무대에 몸 하나가 더해진다
  $('coda').addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    setTimeout(() => {
      const free = figs.filter(f => !f.on);
      if (free.length && !busy) grow(free[Math.floor(Math.random() * free.length)]);
    }, reduce ? 50 : 700);
  });

  // 인쇄물 크게 보기
  const viewer = $('viewer'), vimg = $('viewer-img');
  document.querySelectorAll('.prints button').forEach(btn => {
    btn.addEventListener('click', () => {
      const img = btn.querySelector('img');
      vimg.src = btn.dataset.full; vimg.alt = img.alt;
      viewer.showModal();
    });
  });
  viewer.addEventListener('click', e => { if (e.target === viewer) viewer.close(); });
})();
