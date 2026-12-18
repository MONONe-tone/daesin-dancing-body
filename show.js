// 슬라이드쇼: 타이틀부터 한 장씩 천천히 넘긴다
(() => {
  const $ = id => document.getElementById(id);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const show = $('show'), box = $('show-stage');
  const txt = el => el.textContent.replace(/\s+/g, ' ').trim();
  const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // 읽는 데 걸리는 시간: 천천히 읽히도록 넉넉하게 (글이 많은 장은 길게)
  const readMs = n => Math.min(75000, 6000 + n * 70);
  const BUDGET = 1000;   // 한 장에 담을 본문 글자 수

  function build() {
    const S = [];
    const add = (section, chars, html) => S.push({ section, ms: readMs(chars), html });

    // 1. 타이틀: 지금 무대의 모습을 그대로 가져온다
    const st = $('stage').cloneNode(true);
    st.removeAttribute('id');
    st.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'));
    st.querySelectorAll('button').forEach(b => { b.tabIndex = -1; b.setAttribute('aria-hidden', 'true'); });
    st.querySelectorAll('.is-new').forEach(l => l.style.animationDelay = (0.3 + Math.random() * .8) + 's');
    const work = [...document.querySelectorAll('#work .block__body p')].map(txt);
    S.push({ section: '대신 춤추는 몸', ms: 12000, node: (() => {
      const d = document.createElement('div'); d.className = 'sl sl--title';
      const left = document.createElement('div'); left.className = 'sl__poster';
      left.appendChild(st);
      left.insertAdjacentHTML('beforeend', '<div class="sl__foot"><span>2026.12.11</span><span>Demo &gt;</span></div>');
      d.appendChild(left);
      d.insertAdjacentHTML('beforeend', `<div class="sl__aside"><p class="sl__kicker">참여형 미디어 설치, 벽면 투사</p><p class="sl__big">${esc(work[0])}</p><figure class="sl__qr"><img src="assets/qr.svg" alt="이 아카이브 사이트로 가는 QR 코드"><figcaption>휴대폰으로 아카이브 보기</figcaption></figure></div>`);
      return d; })() });

    // 모든 본문 장은 같은 격자: 왼쪽 칸 위에 제목, 오른쪽 칸에 내용.
    // 왼쪽 칸 아래의 섹션 목차는 장마다 다시 그리지 않고 슬라이드쇼에 고정해 둔다 (#show-rail)
    const doc = (title, body, cls = '') =>
      `<div class="sl sl--doc ${cls}"><div class="sl__head"><h3>${title}</h3></div><div class="sl__body">${body}</div></div>`;

    // 2. 작품: 설명을 한 덩어리로
    add('작품', work.slice(1).join('').length,
      doc('작품', `<div class="sl__lump">${work.slice(1).map(t => `<p>${esc(t)}</p>`).join('')}</div>`, 'sl--lump'));

    // 3. 관람 흐름: 일곱 단계를 한 장에
    const steps = [...document.querySelectorAll('#flow .flow li')].map(li => [txt(li.querySelector('b')), txt(li.querySelector('span'))]);
    add('관람 흐름', steps.flat().join('').length,
      doc('관람 흐름', `<ol class="sl__steps">${steps.map(([t, d], i) =>
        `<li><span>${i + 1}</span><b>${esc(t)}</b><p>${esc(d)}</p></li>`).join('')}</ol>`));

    // 4. 역할: 다섯 역할과 무용수의 안무 생성을 한 장에
    const roles = [...document.querySelectorAll('#roles .roles li')].map(li => [li.querySelector('img').getAttribute('src').replace('/ink/', '/green/'), txt(li.querySelector('b')), txt(li.querySelector('span'))]);
    const note = txt(document.querySelector('#roles .note'));
    add('역할', note.length + 80,
      doc('다섯 가지 역할', `<ul class="sl__roles">${roles.map(([src, n, d]) =>
        `<li><img src="${src}" alt=""><b>${esc(n)}</b><span>${esc(d)}</span></li>`).join('')}</ul><p class="sl__note">${esc(note)}</p>`, 'sl--roles'));

    // 5. 컨셉 텍스트: 실제로 배치해 보며 두 단을 채운다.
    //    초록 문장이 장의 첫머리에 오면 그 장의 제목이 되고, 장 중간에 오면 본문 안의 소제목으로 남는다.
    const OPEN = '나는 몇 개의 몸을 가지고 있을까.';
    const items = [...document.querySelectorAll('#text .essay__body p')].map(p =>
      p.classList.contains('pull') ? { pull: txt(p), h: `<p class="sl__pull">${esc(txt(p))}</p>` } : { h: `<p>${esc(txt(p))}</p>` });
    items.push({ h: '<p class="sl__coda">내 안에 잠재된,<br>아직 해 보지 않은 몸을 깨워 보자.</p>' });
    const pages = [];
    const probe = document.createElement('div');
    probe.innerHTML = doc(OPEN, '<div class="sl__cols"></div>', 'sl--essay');
    const pel = probe.firstElementChild; pel.style.visibility = 'hidden';
    box.appendChild(pel);
    const cols = pel.querySelector('.sl__cols');
    const over = () => cols.scrollWidth > cols.clientWidth + 2 || cols.scrollHeight > cols.clientHeight + 2;

    const paginate = ratio => {
      cols.style.flex = 'none'; cols.style.height = (ratio * 100) + '%';
      pages.length = 0; cols.innerHTML = '';
      let chapter = OPEN;
      let page = { title: OPEN, own: true, items: [], last: null };
      const flush = () => {
        // 장 끝에 초록 문장만 남으면 다음 장의 제목으로 넘긴다
        let carry = null;
        if (page.last && page.last.pull) { page.items.pop(); carry = page.last.pull; }
        pages.push(page);
        page = { title: carry || chapter, own: !!carry, items: [], last: null };
        if (carry) chapter = carry;
        cols.innerHTML = '';
        page.items.forEach(h => cols.insertAdjacentHTML('beforeend', h));
      };
      const put = (it, h) => { cols.insertAdjacentHTML('beforeend', h); page.items.push(h); page.last = it; };
      const place = it => {
        if (it.pull) {
          chapter = it.pull;
          // 장마다 그 장에 처음 나오는 초록 문장을 제목으로 삼는다 (본문에서는 빠진다)
          if (!page.own) { page.title = it.pull; page.own = true; return; }
        }
        put(it, it.h);
        if (!over()) return;
        cols.lastElementChild.remove(); page.items.pop(); page.last = null;
        if (it.pull) { flush(); page.title = it.pull; page.own = true; return; }
        const m = it.h.match(/^<p([^>]*)>([\s\S]*)<\/p>$/);
        const sentences = m && !/sl__coda/.test(m[1]) ? m[2].split(/(?<=[.?!])\s+/) : null;
        if (sentences && sentences.length > 1) {
          let k = 0;
          const el = document.createElement('p'); cols.appendChild(el);
          while (k < sentences.length) {
            el.innerHTML = sentences.slice(0, k + 1).join(' ');
            if (over()) break;
            k++;
          }
          el.remove();
          if (k > 0) {
            put({}, `<p class="is-cut">${sentences.slice(0, k).join(' ')}</p>`);
            flush();
            place({ h: `<p>${sentences.slice(k).join(' ')}</p>` });
            return;
          }
        }
        if (!page.items.length) { put(it, it.h); flush(); return; }   // 한 장에도 안 들어가면 그대로 둔다
        flush(); place(it);
      };
      items.forEach(place);
      if (page.items.length) pages.push(page);
      return pages.length;
    };
    const full = paginate(1);
    // 장 수가 늘지 않는 한 글자를 조금씩 키워 빈 곳을 줄인다
    let scale = 1;
    for (let sc = 1.04; sc <= 1.3; sc += 0.04) {
      cols.style.fontSize = `calc(var(--body) * ${sc})`;
      if (paginate(1) > full) break;
      scale = sc;
    }
    cols.style.fontSize = `calc(var(--body) * ${scale})`;
    let ratio = 1;
    for (let r = 0.98; r >= 0.55; r -= 0.02) { if (paginate(r) > full) break; ratio = r; }
    paginate(ratio);
    const colsStyle = `flex:none;height:${(ratio * 100).toFixed(1)}%;font-size:calc(var(--body) * ${scale.toFixed(2)})`;
    pel.remove();
    pages.forEach(pg => add('컨셉 텍스트', pg.items.join('').replace(/<[^>]+>/g, '').length,
      doc(esc(pg.title), `<div class="sl__cols" style="${colsStyle}">${pg.items.join('')}</div>`, 'sl--essay')));

    // 6. 인쇄물: 한 장에. 포스터를 가장 크게, 컨셉 텍스트는 중간, 캡션과 참고 이미지는 작게
    const prints = [...document.querySelectorAll('#prints .prints li')].map(li => ({
      src: li.querySelector('button').dataset.full, alt: li.querySelector('img').alt, cap: txt(li.querySelector('p')) }));
    const fig = (i, cls) => `<figure class="${cls}"><div class="sl__ph"><img src="${prints[i].src}" alt="${esc(prints[i].alt)}"></div><figcaption>${esc(prints[i].cap)}</figcaption></figure>`;
    add('인쇄물', 1200, doc('인쇄물', `<div class="sl__prints">${fig(0, 'is-poster')}${fig(1, 'is-poster')}` +
      `<div class="sl__stack">${fig(3, '')}${fig(4, '')}${fig(5, '')}</div>${fig(2, 'is-small')}${fig(6, 'is-small')}</div>`, 'sl--prints'));

    // 7. 끝: 전시장 캡션 요약과 함께
    const caption = '카메라 앞에 한 명씩 서면 벽면 무대 속 캐릭터가 당신의 몸짓을 따라 하며 음악에 맞춰 호흡을 나눕니다. 마지막 자세를 바탕으로 무용수·트럼펫·피아노·드럼·콘트라베이스 중 하나의 역할이 정해지며, 무용수의 춤은 당신의 자세와 팔 움직임의 결을 이어받은 AI 안무 생성 모델(Bailando++)을 통해 실시간으로 펼쳐집니다. 자리를 떠난 뒤에도 캐릭터는 무대에 남아, 차례로 참여한 다른 공연자들과 함께 재즈 앙상블을 이어갑니다. 캐릭터 위의 닉네임을 따라 무대 위에서 당신에게서 시작된 또 하나의 몸을 찾아보세요.';
    add('대신 춤추는 몸', caption.length,
      `<div class="sl sl--end"><p class="sl__name"><span>대신 춤추는</span><span>-</span><span>몸</span></p><p class="sl__caption">${esc(caption)}</p><p class="sl__date">2026.12.11 Demo</p><figure class="sl__qr"><img src="assets/qr.svg" alt="이 아카이브 사이트로 가는 QR 코드"><figcaption>이 아카이브를 휴대폰으로 이어 보기</figcaption></figure></div>`);
    return S;
  }

  let current = null, slides = [], i = 0, playing = true, timer = 0, t0 = 0, left = 0, raf = 0, lastFocus = null;
  const bar = $('show-bar'), playBtn = $('show-play');

  function render() {
    const s = slides[i];
    const old = current;
    let el;
    if (s.node) el = s.node; else { const t = document.createElement('div'); t.innerHTML = s.html; el = t.firstElementChild; }
    el.classList.remove('is-out');
    box.appendChild(el);
    void el.offsetWidth;            // 시작 상태를 확정한 뒤 나타나게 한다
    el.classList.add('is-in');
    current = el;
    if (old && old !== el) { old.classList.remove('is-in'); old.classList.add('is-out'); setTimeout(() => old.remove(), reduce ? 0 : 900); }
    $('show-section').textContent = s.section;
    const rail = $('show-rail');
    let onRail = false;
    rail.querySelectorAll('li').forEach(li => { const here = li.textContent === s.section; li.classList.toggle('is-here', here); onRail = onRail || here; });
    rail.classList.toggle('is-on', onRail);
    $('show-count').textContent = `${i + 1} / ${slides.length}`;
    left = s.ms; schedule();
  }

  function schedule() {
    clearTimeout(timer); cancelAnimationFrame(raf);
    if (!playing) { paintBar(); return; }
    t0 = performance.now();
    timer = setTimeout(() => go(1, true), left);
    const loop = () => { paintBar(left - (performance.now() - t0)); raf = requestAnimationFrame(loop); };
    loop();
  }
  function paintBar(remain = left) {
    const s = slides[i]; if (!s) return;
    const done = (i + 1 - Math.max(0, remain) / s.ms) / slides.length;
    bar.style.transform = `scaleX(${done})`;
  }

  function go(d, auto) {
    const n = i + d;
    if (n >= slides.length) { if (auto) { i = -1; go(1); } return; }   // 끝나면 처음으로 돌아가 반복
    if (n < 0) return;
    i = n; render();
  }
  function setPlaying(p) {
    if (!p && playing) left -= performance.now() - t0;
    playing = p;
    playBtn.textContent = p ? '일시정지' : '재생';
    show.classList.toggle('is-paused', !p);
    schedule();
  }

  function open() {
    lastFocus = document.activeElement;
    box.innerHTML = ''; current = null;
    show.hidden = false;
    slides = build(); i = 0; playing = true; playBtn.textContent = '일시정지';
    document.documentElement.classList.add('is-showing');
    if (show.requestFullscreen && !document.fullscreenElement) show.requestFullscreen().catch(() => {});
    render();
    playBtn.focus();
  }
  function close() {
    clearTimeout(timer); cancelAnimationFrame(raf);
    show.hidden = true; box.innerHTML = ''; current = null;
    document.documentElement.classList.remove('is-showing');
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    lastFocus && lastFocus.focus();
  }

  // 화면 크기가 바뀌면 쪽 나눔을 다시 한다
  let rz = 0;
  addEventListener('resize', () => {
    if (show.hidden) return;
    clearTimeout(rz);
    rz = setTimeout(() => {
      const sec = slides[i] && slides[i].section;
      box.innerHTML = ''; current = null;
      slides = build();
      i = Math.max(0, slides.findIndex(x => x.section === sec));
      render();
    }, 300);
  });

  $('show-open').addEventListener('click', open);
  $('show-close').addEventListener('click', close);
  $('show-next').addEventListener('click', () => go(1));
  $('show-prev').addEventListener('click', () => go(-1));
  playBtn.addEventListener('click', () => setPlaying(!playing));
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && !show.hidden) close(); });
  document.addEventListener('keydown', e => {
    if (show.hidden) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowRight' || e.key === 'PageDown') go(1);
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') go(-1);
    else if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); setPlaying(!playing); }
  });
})();
