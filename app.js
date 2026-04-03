(function () {
  'use strict';

  const STORAGE_KEY = 'mindgrowth_attempts_v1';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const views = $$('.view');
  function showView(viewId) {
    views.forEach(v => v.classList.remove('active'));
    const el = document.getElementById(viewId);
    if (el) el.classList.add('active');
    window.scrollTo(0, 0);
  }

  function randInt(min, maxInclusive) {
    return Math.floor(Math.random() * (maxInclusive - min + 1)) + min;
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function pick(arr, count) {
    return shuffle(arr).slice(0, count);
  }

  function normalizeTextForIncludes(s) {
    return (s || '')
      .toLowerCase()
      .replace(/[\u2019']/g, '') // apostroflarni bir xil qilamiz
      .replace(/[^\p{L}\p{N}\s]/gu, ' ') // tinish belgilarini ajratamiz
      .replace(/\s+/g, ' ')
      .trim();
  }

  function motivatorByScore(score, maxScore) {
    const ratio = maxScore > 0 ? score / maxScore : 0;
    if (ratio >= 0.9) return 'Ajoyib!';
    if (ratio >= 0.7) return 'Zo‘r!';
    if (ratio >= 0.4) return 'Yaxshi urinib ko‘rdingiz.';
    return 'Yana urinib ko‘ring!';
  }

  function loadAttempts() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(parsed)) return [];
      return parsed;
    } catch {
      return [];
    }
  }

  function saveAttempts(attempts) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(attempts));
  }

  function formatDateUz(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleString('uz-UZ', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  let activeGameKey = null;
  let pendingResult = null; // { gameKey, title, score, maxScore, details }

  function updateResultsUI() {
    const attempts = loadAttempts();
    const overallTotal = attempts.reduce((sum, a) => sum + (a.score || 0), 0);

    // Eng yuqori sessiya (to‘liq sessiya deganda bitta o‘yin urinishini olamiz)
    const sorted = attempts.slice().sort((a, b) => (b.score || 0) - (a.score || 0));
    const best = sorted[0];

    $('#overallTotal').textContent = String(overallTotal);
    $('#overallCount').textContent = `${attempts.length} ta sessiya`;

    $('#bestTotal').textContent = best ? String(best.score || 0) : '0';
    $('#bestDate').textContent = best ? formatDateUz(best.date) : '—';

    const bestList = $('#bestList');
    if (bestList) {
      bestList.innerHTML = '';
      const top = sorted.slice(0, 8);
      if (top.length === 0) {
        const li = document.createElement('li');
        li.textContent = 'Hali natijalar yo‘q.';
        bestList.appendChild(li);
      } else {
        top.forEach((a, idx) => {
          const li = document.createElement('li');
          li.className = 'best-item';
          li.textContent = `${idx + 1}) ${a.title}: ${a.score}/${a.maxScore} ( ${formatDateUz(a.date)} )`;
          bestList.appendChild(li);
        });
      }
    }

    const lastSummary = $('#lastSummary');
    if (lastSummary) {
      const last = attempts.length ? attempts[attempts.length - 1] : null;
      if (!last) {
        lastSummary.textContent = 'Natijalar hali yo‘q.';
      } else {
        lastSummary.innerHTML =
          `<div style="font-weight:1000;color:rgba(15,23,42,.9);margin-bottom:6px;">Oxirgi o‘yin: ${last.title}</div>` +
          `<div><b>Ball:</b> ${last.score}/${last.maxScore}</div>` +
          `<div style="margin-top:6px;color:rgba(15,23,42,.72);"><b>Sanasi:</b> ${formatDateUz(last.date)}</div>` +
          (last.details ? `<div style="margin-top:8px;">${last.details}</div>` : '');
      }
    }
  }

  function setScoreInView(viewEl, score) {
    const chip = $('.score-value', viewEl);
    if (chip) chip.textContent = String(score);
  }

  function setGameState(viewEl, { startVisible, roundVisible, resultVisible }) {
    const startEl = $('.game-start', viewEl);
    const roundEl = $('.game-round', viewEl);
    const resultEl = $('.game-result', viewEl);
    if (startEl) startEl.hidden = !startVisible;
    if (roundEl) roundEl.hidden = !roundVisible;
    if (resultEl) resultEl.hidden = !resultVisible;
  }

  function finishGameAndShowResult(viewEl, gameKey, title, score, maxScore, details) {
    const resultBig = $('.result-big', viewEl);
    if (resultBig) resultBig.textContent = `${motivatorByScore(score, maxScore)} Sizning ballingiz: ${score}/${maxScore}`;
    const resultSub = $('.result-sub', viewEl);
    if (resultSub && typeof details === 'string') resultSub.textContent = details;
    setGameState(viewEl, { startVisible: false, roundVisible: false, resultVisible: true });

    pendingResult = { gameKey, title, score, maxScore, details, date: new Date().toISOString() };
  }

  function attachSaveHandler(viewEl, title, gameKey, scoreElAccessor, maxScore) {
    // Save handler event delegation bilan ishlaydi, shuning uchun bu funksiya faqat UX uchun.
    // (Ichkarida data-action="save" bor; umumiy click handler pendingResult bo‘yicha ishlaydi.)
    void viewEl;
    void title;
    void gameKey;
    void scoreElAccessor;
    void maxScore;
  }

  function savePendingResultAndGoResults() {
    if (!pendingResult) return;
    const attempts = loadAttempts();
    attempts.push({
      ...pendingResult,
      id: `${Date.now()}_${Math.random().toString(16).slice(2)}`
    });
    // xotirani tejaymiz
    saveAttempts(attempts.slice(-60));
    pendingResult = null;
    updateResultsUI();
    showView('view-results');
  }

  document.addEventListener('click', (e) => {
    const navBtn = e.target.closest('[data-nav]');
    if (navBtn) {
      const nav = navBtn.getAttribute('data-nav');
      activeGameKey = null;
      pendingResult = null;
      showView(`view-${nav}`);
      return;
    }

    const startBtn = e.target.closest('[data-action="start"]');
    if (startBtn && activeGameKey) {
      const game = games[activeGameKey];
      if (game && typeof game.start === 'function') game.start();
      return;
    }

    const saveBtn = e.target.closest('[data-action="save"]');
    if (saveBtn) {
      savePendingResultAndGoResults();
      return;
    }

    const gameBtn = e.target.closest('[data-game]');
    if (gameBtn) {
      activeGameKey = gameBtn.getAttribute('data-game');
      pendingResult = null;
      showView(`view-game-${activeGameKey}`);
      // o‘yin start buttonini bosgunga qadar hech narsa qilmaymiz.
    }
  });

  // Natijani tozalash
  $('#btnResetNatijalar')?.addEventListener('click', () => {
    const ok = window.confirm('Natijalarni tozalamoqchimisiz? (Mahalliy brauzerda saqlangan ma’lumotlar yo‘qoladi)');
    if (!ok) return;
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch { /* ignore */ }
    pendingResult = null;
    updateResultsUI();
    showView('view-home');
  });

  const games = {
    mood: {
      start: function () {
        const viewEl = $('#view-game-mood');
        if (!viewEl) return;

        const scoreMax = 50;
        let score = 0;
        let round = 0;
        let correctCount = 0;

        const faceData = [
          { label: 'Quvonch', face: '😄' },
          { label: 'Xafagarchilik', face: '😢' },
          { label: 'G‘azab', face: '😡' },
          { label: 'Xavotir', face: '😰' },
          { label: 'Ishonch', face: '😎' },
          { label: 'Charchoq', face: '😴' },
          { label: 'Bezovtalik', face: '😟' }
        ];

        const startBtn = $('[data-action="start"]', viewEl);
        if (startBtn) startBtn.blur();

        const optionsEl = $('#moodOptions', viewEl);
        const faceEl = $('#moodFace', viewEl);
        const feedbackEl = $('#moodFeedback', viewEl);
        const nextBtn = $('#moodNext', viewEl);
        const counterEl = $('#moodCounter', viewEl);

        setGameState(viewEl, { startVisible: false, roundVisible: true, resultVisible: false });
        setScoreInView(viewEl, 0);
        feedbackEl.textContent = '';
        nextBtn.hidden = true;
        optionsEl.innerHTML = '';

        let locked = false;
        function renderRound() {
          locked = false;
          nextBtn.hidden = true;
          feedbackEl.textContent = '';
          optionsEl.innerHTML = '';

          round += 1;
          counterEl.textContent = `Savol ${round} / 5`;

          const correct = faceData[randInt(0, faceData.length - 1)];
          const others = pick(
            faceData.filter(x => x.label !== correct.label),
            3
          );
          const options = shuffle([{ label: correct.label }, ...others.map(o => ({ label: o.label }))]);

          faceEl.textContent = correct.face;

          // handlerlar
          options.forEach((opt) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'opt-btn';
            btn.textContent = opt.label;
            btn.addEventListener('click', () => {
              if (locked) return;
              locked = true;

              const isCorrect = opt.label === correct.label;
              btn.classList.add(isCorrect ? 'correct' : 'wrong');

              // qolganlarini belgilaymiz
              $$('.opt-btn', optionsEl).forEach(b => {
                const text = b.textContent;
                if (text === correct.label) b.classList.add('correct');
                else if (b !== btn) b.classList.add('wrong');
              });

              if (isCorrect) {
                score += 10;
                correctCount += 1;
                feedbackEl.textContent = 'To‘g‘ri! Ajoyib emotsiyani topdingiz.';
              } else {
                feedbackEl.textContent = 'Hozircha bunday emas. Yana harakat qiling!';
              }
              setScoreInView(viewEl, score);

              const isLast = round >= 5;
              nextBtn.hidden = false;
              nextBtn.textContent = isLast ? 'Natijani ko‘rish' : 'Keyingi';
              nextBtn.onclick = () => {
                if (!isLast) {
                  renderRound();
                  return;
                }

                const details = `To‘g‘ri javoblar: ${correctCount} / 5. Motivatsiya: ${motivatorByScore(score, scoreMax)}`;
                finishGameAndShowResult(
                  viewEl,
                  'mood',
                  'Kayfiyatni top',
                  score,
                  scoreMax,
                  details
                );
              };
            }, { once: true });
            optionsEl.appendChild(btn);
          });
        }

        renderRound();
      }
    },

    reframe: {
      start: function () {
        const viewEl = $('#view-game-reframe');
        if (!viewEl) return;

        const scoreMax = 60;
        let score = 0;
        let round = 0;
        let correctCount = 0;

        const items = [
          {
            neg: 'Men baribir hammasini buzaman.',
            correct: 'Men xatoni tuzataman va asta-sekin yaxshilayman.',
            distractors: [
              'Men hech narsa qila olmayman.',
              'Men doim yutqazaman.',
              'Men hech qachon o‘rganmayman.'
            ]
          },
          {
            neg: 'Men bu mavzuni tushunolmayman.',
            correct: 'Men tushunish uchun yana qayta ko‘rib, savol beraman.',
            distractors: [
              'Men juda kech o‘rganyapman.',
              'Men baribir uddalay olmayman.',
              'Men qanchalik harakat qilsam ham bo‘lmaydi.'
            ]
          },
          {
            neg: 'Men noto‘g‘ri javob berib qo‘yaman.',
            correct: 'Men sinab ko‘raman: xato ham o‘qitadi.',
            distractors: [
              'Men umuman urinmayman.',
              'Men faqat omadsizman.',
              'Men hech qachon to‘g‘ri topolmayman.'
            ]
          },
          {
            neg: 'Do‘stlar mendan kulishadi.',
            correct: 'Men o‘zimga ishonaman va hurmatli muloqotni tanlayman.',
            distractors: [
              'Menga hech kim yaxshi munosabat bildirmaydi.',
              'Men yolg‘iz qolaman.',
              'Men uyalmayman? (noto‘g‘ri) kabi o‘ylayman.'
            ]
          },
          {
            neg: 'Menda kuch yo‘q.',
            correct: 'Men kichik qadam bilan davom etaman va natija yig‘aman.',
            distractors: [
              'Men bugun umuman ishlamayman.',
              'Men boshqalardan pastman.',
              'Menda hech narsa qolmadi.'
            ]
          }
        ];

        const optionsEl = $('#reframeOptions', viewEl);
        const promptEl = $('#reframePrompt', viewEl);
        const feedbackEl = $('#reframeFeedback', viewEl);
        const nextBtn = $('#reframeNext', viewEl);
        const counterEl = $('#reframeCounter', viewEl);

        setGameState(viewEl, { startVisible: false, roundVisible: true, resultVisible: false });
        setScoreInView(viewEl, 0);
        feedbackEl.textContent = '';
        nextBtn.hidden = true;
        optionsEl.innerHTML = '';

        const order = shuffle(items);
        let locked = false;

        function renderRound() {
          locked = false;
          nextBtn.hidden = true;
          feedbackEl.textContent = '';
          optionsEl.innerHTML = '';

          round += 1;
          const cur = order[round - 1];
          counterEl.textContent = `Misol ${round} / 5`;
          promptEl.textContent = `Salbiy fikr: ${cur.neg}`;

          const opts = shuffle([cur.correct, ...cur.distractors]).slice(0, 4);
          opts.forEach((opt) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'opt-btn';
            btn.textContent = opt;
            btn.addEventListener('click', () => {
              if (locked) return;
              locked = true;

              const isCorrect = opt === cur.correct;
              btn.classList.add(isCorrect ? 'correct' : 'wrong');

              $$('.opt-btn', optionsEl).forEach(b => {
                if (b.textContent === cur.correct) b.classList.add('correct');
                else if (b !== btn) b.classList.add('wrong');
              });

              if (isCorrect) {
                score += 12;
                correctCount += 1;
                feedbackEl.textContent = 'Zo‘r! Fikrni ijobiyga aylantirdingiz.';
              } else {
                feedbackEl.textContent = 'Baribir urinib ko‘ring. Ijobiy variantni topishga harakat qiling.';
              }
              setScoreInView(viewEl, score);

              const isLast = round >= 5;
              nextBtn.hidden = false;
              nextBtn.textContent = isLast ? 'Natijani ko‘rish' : 'Keyingi';
              nextBtn.onclick = () => {
                if (!isLast) {
                  renderRound();
                  return;
                }

                const details = `To‘g‘ri tanlovlar: ${correctCount} / 5. Rag‘bat: ${motivatorByScore(score, scoreMax)}`;
                finishGameAndShowResult(viewEl, 'reframe', 'Salbiy fikrni ijobiyga aylantir', score, scoreMax, details);
              };
            }, { once: true });
            optionsEl.appendChild(btn);
          });
        }

        renderRound();
      }
    },

    attention: {
      start: function () {
        const viewEl = $('#view-game-attention');
        if (!viewEl) return;

        const scoreMax = 60;
        let score = 0;
        let round = 0;
        let correctRounds = 0;
        const shapes = [
          { key: 'doira', glyph: '●', label: 'Doira' },
          { key: 'uchburchak', glyph: '▲', label: 'Uchburchak' },
          { key: 'kvadrat', glyph: '■', label: 'Kvadrat' },
          { key: 'yulduz', glyph: '★', label: 'Yulduz' }
        ];

        const counterEl = $('#attCounter', viewEl);
        const targetEl = $('#attTarget', viewEl);
        const timerEl = $('#attTimer', viewEl);
        const gridEl = $('#attGrid', viewEl);
        const feedbackEl = $('#attFeedback', viewEl);
        const nextBtn = $('#attNext', viewEl);

        setGameState(viewEl, { startVisible: false, roundVisible: true, resultVisible: false });
        setScoreInView(viewEl, 0);
        feedbackEl.textContent = '';
        nextBtn.hidden = true;
        gridEl.innerHTML = '';

        const ROUND_COUNT = 6;
        const ROUND_MS = 4000;
        const CELL_COUNT = 16;

        let locked = false;
        let timerRaf = 0;
        let endTime = 0;
        let target = null;
        let foundThisRound = false;

        function renderGrid() {
          gridEl.innerHTML = '';
          const options = Array.from({ length: CELL_COUNT }, () => shapes[randInt(0, shapes.length - 1)]);

          options.forEach((s) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'shape-btn';
            btn.textContent = s.glyph;
            btn.dataset.shape = s.key;
            btn.addEventListener('click', () => {
              if (locked || foundThisRound) return;

              const isCorrect = s.key === target.key;
              if (isCorrect) {
                foundThisRound = true;
                locked = true;
                score += 10;
                correctRounds += 1;
                feedbackEl.textContent = 'To‘g‘ri! Kerakli shaklni topdingiz.';
                setScoreInView(viewEl, score);
                stopTimer();
                nextBtn.hidden = false;
                nextBtn.textContent = round >= ROUND_COUNT ? 'Natijani ko‘rish' : 'Keyingi';
              } else {
                score = Math.max(0, score - 2);
                feedbackEl.textContent = 'Bu emas. Kerakli shaklni topishga qayting.';
                setScoreInView(viewEl, score);
              }
            });
            gridEl.appendChild(btn);
          });
        }

        function stopTimer() {
          if (timerRaf) cancelAnimationFrame(timerRaf);
          timerRaf = 0;
          endTime = 0;
        }

        function renderRound() {
          locked = false;
          foundThisRound = false;
          nextBtn.hidden = true;
          feedbackEl.textContent = '';
          gridEl.innerHTML = '';

          round += 1;
          counterEl.textContent = `Tur ${round} / ${ROUND_COUNT}`;

          target = shapes[randInt(0, shapes.length - 1)];
          targetEl.textContent = target.glyph;

          renderGrid();

          endTime = Date.now() + ROUND_MS;
          const tick = () => {
            const now = Date.now();
            const rem = Math.max(0, (endTime - now) / 1000);
            timerEl.textContent = rem.toFixed(1);

            if (!foundThisRound && rem <= 0) {
              locked = true;
              feedbackEl.textContent = 'Vaqt tugadi. Keyingi turga o‘tamiz.';
              nextBtn.hidden = false;
              nextBtn.textContent = round >= ROUND_COUNT ? 'Natijani ko‘rish' : 'Keyingi';
              stopTimer();
              return;
            }

            timerRaf = requestAnimationFrame(tick);
          };
          timerEl.textContent = '4.0';
          tick();

          nextBtn.onclick = () => {
            if (round >= ROUND_COUNT) {
              const details = `Kerakli shaklni to‘g‘ri bosgan turlar: ${correctRounds} / ${ROUND_COUNT}. Rag‘bat: ${motivatorByScore(score, scoreMax)}`;
              finishGameAndShowResult(viewEl, 'attention', 'Diqqatni top', score, scoreMax, details);
              return;
            }
            renderRound();
          };
        }

        renderRound();
      }
    },

    memory: {
      start: function () {
        const viewEl = $('#view-game-memory');
        if (!viewEl) return;

        const icons = ['🍎', '🚀', '🐼', '🌙', '🎧', '🦋'];
        const PAIRS = 6;
        const scoreMax = PAIRS * 15;
        let score = 0;
        let moves = 0;
        let matched = 0;

        const counterEl = $('#memCounter', viewEl);
        const foundEl = $('#memFound', viewEl);
        const gridEl = $('#memGrid', viewEl);
        const feedbackEl = $('#memFeedback', viewEl);
        const pairsTotal = $('#memPairsTotal', viewEl);
        if (pairsTotal) pairsTotal.textContent = String(PAIRS);

        setGameState(viewEl, { startVisible: false, roundVisible: true, resultVisible: false });
        setScoreInView(viewEl, 0);
        feedbackEl.textContent = '';
        gridEl.innerHTML = '';
        if (counterEl) counterEl.textContent = 'O‘yin boshlandi';
        if (foundEl) foundEl.textContent = '0';

        const cardFaces = shuffle(Array.from({ length: PAIRS }, (_, i) => icons[i]).flatMap(ico => [ico, ico]));
        const cards = cardFaces.map((face, idx) => ({
          id: idx,
          face,
          state: 'hidden', // hidden | visible | matched
          element: null
        }));

        let first = null;
        let second = null;
        let lock = false;

        function updateCounter() {
          if (foundEl) foundEl.textContent = String(matched);
          if (counterEl) counterEl.textContent = `Harakatlar: ${moves}`;
        }

        function checkEnd() {
          if (matched >= PAIRS) {
            const details = `Juftliklar topildi: ${matched}/${PAIRS}. Harakatlar: ${moves}. Rag‘bat: ${motivatorByScore(score, scoreMax)}`;
            finishGameAndShowResult(viewEl, 'memory', 'Xotira kartalari', score, scoreMax, details);
          }
        }

        function flip(card) {
          card.element.classList.remove('hidden');
          card.element.classList.add('disabled');
        }

        function unflip(card) {
          card.element.classList.add('hidden');
          card.element.classList.remove('disabled');
        }

        function createCard(card, index) {
          const btn = document.createElement('div');
          btn.className = 'card hidden';
          btn.dataset.index = String(index);
          btn.setAttribute('role', 'button');
          btn.setAttribute('aria-label', 'Kartani aylantirish');

          const front = document.createElement('div');
          front.className = 'front';
          front.textContent = '?';

          const back = document.createElement('div');
          back.className = 'back';
          back.textContent = card.face;

          btn.appendChild(front);
          btn.appendChild(back);

          btn.addEventListener('click', () => {
            if (lock) return;
            if (card.state === 'matched' || card.state === 'visible') return;

            card.state = 'visible';
            btn.classList.remove('hidden');

            if (!first) {
              first = card;
              return;
            }
            if (!second) {
              second = card;
              lock = true;
              moves += 1;
              updateCounter();

              const isMatch = first.face === second.face;
              if (isMatch) {
                score += 15;
                matched += 1;
                first.state = 'matched';
                second.state = 'matched';
                first.element.classList.add('disabled');
                second.element.classList.add('disabled');
                feedbackEl.textContent = 'Mos tushdi! Juftlik topildi.';

                setTimeout(() => {
                  first = null;
                  second = null;
                  lock = false;
                  updateCounter();
                  checkEnd();
                }, 450);
              } else {
                score = Math.max(0, score - 5);
                feedbackEl.textContent = 'Mos emas. Yana urinib ko‘ring.';
                setTimeout(() => {
                  first.state = 'hidden';
                  second.state = 'hidden';
                  first.element.classList.add('hidden');
                  second.element.classList.add('hidden');
                  first.element.classList.remove('disabled');
                  second.element.classList.remove('disabled');
                  first = null;
                  second = null;
                  lock = false;
                  setScoreInView(viewEl, score);
                  updateCounter();
                }, 650);
              }
              setScoreInView(viewEl, score);
            }
          });

          card.element = btn;
          return btn;
        }

        cards.forEach((c, i) => gridEl.appendChild(createCard(c, i)));
        updateCounter();
      }
    },

    fastthink: {
      start: function () {
        const viewEl = $('#view-game-fastthink');
        if (!viewEl) return;

        const scoreMaxPerQ = 10;
        const maxQuestions = 7;
        const pool = [
          { q: '2 + 3 = ? (tez javob bering)', opts: ['4', '5', '6', '7'], a: 1 },
          { q: '7 - 4 = ?', opts: ['2', '3', '4', '5'], a: 1 },
          { q: 'Agar 3 ta kit 3 kunda yesa, 1 ta kit necha kunda yedi? (mantiqan)', opts: ['3', '1', '2', '6'], a: 1 },
          { q: 'Qaysi raqam katta: 12 yoki 21?', opts: ['12', '21', 'Teng', 'Bilmayman'], a: 1 },
          { q: 'Bugun dushanba. 2 kundan keyin qaysi kun bo‘ladi?', opts: ['Chorshanba', 'Seshanba', 'Payshanba', 'Juma'], a: 1 }, // dushanba+2=chorshanba, but options mismatch
          { q: '3 x 3 = ?', opts: ['6', '8', '9', '12'], a: 2 },
          { q: 'Agar A > B bo‘lsa, A nimani anglatadi?', opts: ['Katta', 'Kichik', 'Bir xil', 'Noma’lum'], a: 0 },
          { q: 'Qaysi biri aylana? ', opts: ['Kvadrat', 'Doira', 'Uchburchak', 'To‘rtburchak'], a: 1 },
          { q: '1, 2, 4, 8, ... keyingi raqamni toping.', opts: ['10', '12', '16', '18'], a: 2 }
        ];

        // xatolikni to‘g‘rilaymiz: 5-savol variantlari
        pool[4] = { q: 'Bugun dushanba. 2 kundan keyin qaysi kun bo‘ladi?', opts: ['Seshanba', 'Chorshanba', 'Payshanba', 'Juma'], a: 1 };

        const timerMs = 10000;
        let score = 0;
        let answered = 0;
        let correct = 0;
        let ended = false;

        const timerEl = $('#ftTimer', viewEl);
        const counterEl = $('#ftCounter', viewEl);
        const qEl = $('#ftQuestion', viewEl);
        const optionsEl = $('#ftOptions', viewEl);
        const feedbackEl = $('#ftFeedback', viewEl);

        setGameState(viewEl, { startVisible: false, roundVisible: true, resultVisible: false });
        setScoreInView(viewEl, 0);
        feedbackEl.textContent = '';
        optionsEl.innerHTML = '';

        const questions = shuffle(pool).slice(0, maxQuestions);
        let index = 0;
        const startAt = Date.now();
        const endAt = startAt + timerMs;

        function renderQuestion() {
          if (ended) return;
          if (index >= questions.length) return endGame();
          const cur = questions[index];
          index += 1;
          answered += 1;

          counterEl.textContent = `Savol: ${answered} / ${maxQuestions}`;
          qEl.textContent = cur.q;
          optionsEl.innerHTML = '';
          feedbackEl.textContent = '';

          cur.opts.forEach((opt, optIdx) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'opt-btn';
            btn.textContent = opt;
            btn.addEventListener('click', () => {
              if (ended) return;

              const isCorrect = optIdx === cur.a;
              if (isCorrect) score += scoreMaxPerQ;

              // Vizual belgilash
              $$('.opt-btn', optionsEl).forEach(b => {
                const same = b.textContent === opt;
                if (same && isCorrect) b.classList.add('correct');
                else if (same && !isCorrect) b.classList.add('wrong');
                else if (b.textContent === cur.opts[cur.a]) b.classList.add('correct');
                else b.classList.add('wrong');
              });

              if (isCorrect) {
                correct += 1;
                feedbackEl.textContent = 'To‘g‘ri! Tez fikrladingiz.';
              } else {
                feedbackEl.textContent = 'Noto‘g‘ri. Keyingisini to‘g‘ri qilamiz!';
              }
              setScoreInView(viewEl, score);

              setTimeout(() => {
                // vaqt yetarlimi?
                if (Date.now() >= endAt) {
                  endGame();
                } else {
                  renderQuestion();
                }
              }, 450);
            }, { once: true });
            optionsEl.appendChild(btn);
          });
        }

        function endGame() {
          if (ended) return;
          ended = true;
          const maxScore = maxQuestions * scoreMaxPerQ;
          const details = `To‘g‘ri javoblar: ${correct}/${maxQuestions}. Rag‘bat: ${motivatorByScore(score, maxScore)}`;
          finishGameAndShowResult(viewEl, 'fastthink', 'Tez fikrla', score, maxScore, details);
        }

        function tick() {
          if (ended) return;
          const rem = Math.max(0, (endAt - Date.now()) / 1000);
          timerEl.textContent = rem.toFixed(1);
          if (rem <= 0) {
            endGame();
            return;
          }
          requestAnimationFrame(tick);
        }
        timerEl.textContent = '10.0';
        counterEl.textContent = `Savol: 0 / ${maxQuestions}`;
        renderQuestion();
        requestAnimationFrame(tick);
      }
    },

    color: {
      start: function () {
        const viewEl = $('#view-game-color');
        if (!viewEl) return;

        const scoreMax = 40;
        let score = 0;
        setGameState(viewEl, { startVisible: false, roundVisible: true, resultVisible: false });
        setScoreInView(viewEl, 0);

        const optionsEl = $('#colorOptions', viewEl);
        const resultBig = $('#colorResult', viewEl);
        const detailsEl = $('#colorDetails', viewEl);

        optionsEl.innerHTML = '';
        const colors = [
          { key: 'ko‘k', name: 'Ko‘k', bg: '#2563eb', points: 30, desc: 'Siz sokinlik va tartibni qadrlaysiz. Ko‘pincha vaziyatni chuqur o‘ylab hal qilasiz.' },
          { key: 'yashil', name: 'Yashil', bg: '#16a34a', points: 35, desc: 'Sizda mehr va o‘sish ruhi kuchli. Yangilik sizga energiya beradi.' },
          { key: 'qizil', name: 'Qizil', bg: '#ef4444', points: 25, desc: 'Sizda harakat va tezkorlik bor. Ba’zan tez hayajonlanishingiz mumkin, lekin maqsadga intilasiz.' },
          { key: 'sariq', name: 'Sariq', bg: '#f59e0b', points: 30, desc: 'Siz optimizmga moyilsiz. Siz atrofdagilarga ijobiy kayfiyat ulashasiz.' },
          { key: 'binafsha', name: 'Binafsha', bg: '#7c3aed', points: 40, desc: 'Siz ijodkor fikrlaysiz va tasavvuringiz boy. O‘zingiz uchun ma’no topishga harakat qilasiz.' }
        ];

        // bir marta tanlash
        const chosen = { done: false };

        colors.forEach((c) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'color-btn';
          btn.style.background = c.bg;
          btn.textContent = c.name;
          btn.addEventListener('click', () => {
            if (chosen.done) return;
            chosen.done = true;
            score = c.points;
            setScoreInView(viewEl, score);

            const msg = motivatorByScore(score, scoreMax);
            resultBig.textContent = `${msg} Tanlovingiz: ${c.name}. Ball: ${score}/${scoreMax}`;
            detailsEl.textContent = c.desc;

            // tugatamiz
            setGameState(viewEl, { startVisible: false, roundVisible: false, resultVisible: true });
            pendingResult = {
              gameKey: 'color',
              title: 'Rang tanlash testi',
              score,
              maxScore: scoreMax,
              details: `Tavsif: ${c.desc}`,
              date: new Date().toISOString()
            };

            // barcha rang tugmalarini o‘chirib qo‘yamiz
            $$('.color-btn', optionsEl).forEach(b => (b.disabled = true));
          });
          optionsEl.appendChild(btn);
        });
      }
    },

    stress: {
      start: function () {
        const viewEl = $('#view-game-stress');
        if (!viewEl) return;

        const scoreMax = 75;
        let score = 0;
        let round = 0;
        let correctCount = 0;

        const data = [
          {
            scenario: 'Imtihon oldidan qo‘rquv kuchaydi. Siz nima qilasiz?',
            options: [
              'Telefonni olib, chalg‘ib qolaman.',
              'Chuqur nafas olib, keyingi savolga bo‘laklab yondashaman.',
              'Hech narsa qilmayman, tashvishlanaman.',
              'Hammani ayblayman.'
            ],
            correctIndex: 1
          },
          {
            scenario: 'Sinfdoshlaringiz sizni tanbeh qildi. Sizning to‘g‘ri yo‘lingiz qaysi?',
            options: [
              'Darhol jahlim chiqadi.',
              'Tinchlanib, xatoni tushunishga harakat qilaman.',
              'O‘qituvchiga yomonlab gapiraman.',
              'Hech narsani eshitmayman.'
            ],
            correctIndex: 1
          },
          {
            scenario: 'Vaqtingiz tugayapti, shoshilyapsiz. Qanday yechim?',
            options: [
              'Hammasini tez yozib, o‘qimasdan topshiraman.',
              '1 daqiqa tekshirib, eng osonidan boshlayman.',
              'Taslim bo‘laman.',
              'Hayqirib atrofdagilarni bezovta qilaman.'
            ],
            correctIndex: 1
          },
          {
            scenario: 'Matnni o‘qiyotganda diqqat tarqaldi. Siz nima qilasiz?',
            options: [
              'Chalg‘ituvchi narsalarga qarayman.',
              'Qisqa pauza qilib, diqqatimni mavzuga qaytaraman.',
              'Hech tushunmasdan davom etaman.',
              'Uxlashga ketaman.'
            ],
            correctIndex: 1
          },
          {
            scenario: 'Jamoada gapirishdan oldin yuragingiz tez uryapti. Nima yordam beradi?',
            options: [
              'Oldindan mashq qilib, ijobiy reja tuzaman.',
              'Shoshilib, nima bo‘lsa bo‘ldi deyman.',
              'Hamma narsani yodlab, vahimaga tushaman.',
              'Jim qolaman va qochaman.'
            ],
            correctIndex: 0
          }
        ];

        const optionsEl = $('#stOptions', viewEl);
        const scenarioEl = $('#stScenario', viewEl);
        const feedbackEl = $('#stFeedback', viewEl);
        const nextBtn = $('#stNext', viewEl);
        const counterEl = $('#stCounter', viewEl);

        setGameState(viewEl, { startVisible: false, roundVisible: true, resultVisible: false });
        setScoreInView(viewEl, 0);
        feedbackEl.textContent = '';
        nextBtn.hidden = true;

        const order = shuffle(data);
        let locked = false;

        function renderRound() {
          locked = false;
          nextBtn.hidden = true;
          feedbackEl.textContent = '';
          optionsEl.innerHTML = '';

          round += 1;
          const cur = order[round - 1];
          counterEl.textContent = `Vaziyat ${round} / 5`;
          scenarioEl.textContent = cur.scenario;

          const opts = shuffle(cur.options.map((t, idx) => ({ t, idx }))).slice(0, 4);
          // To‘g‘ri variant topiladi
          const correctText = cur.options[cur.correctIndex];

          opts.forEach((o) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'opt-btn';
            btn.textContent = o.t;
            btn.addEventListener('click', () => {
              if (locked) return;
              locked = true;

              const isCorrect = o.t === correctText;
              btn.classList.add(isCorrect ? 'correct' : 'wrong');

              $$('.opt-btn', optionsEl).forEach(b => {
                if (b.textContent === correctText) b.classList.add('correct');
                else b.classList.add('wrong');
              });

              if (isCorrect) {
                score += 15;
                correctCount += 1;
                feedbackEl.textContent = 'To‘g‘ri! Siz stressni kamaytiradigan yo‘lni tanladingiz.';
              } else {
                feedbackEl.textContent = 'Noto‘g‘ri. Tinchlanib, to‘g‘ri yechimni o‘ylab ko‘ring.';
              }
              setScoreInView(viewEl, score);

              const isLast = round >= 5;
              nextBtn.hidden = false;
              nextBtn.textContent = isLast ? 'Natijani ko‘rish' : 'Keyingi';
              nextBtn.onclick = () => {
                if (!isLast) {
                  renderRound();
                  return;
                }

                const details = `To‘g‘ri tanlovlar: ${correctCount}/5. Rag‘bat: ${motivatorByScore(score, scoreMax)}`;
                finishGameAndShowResult(viewEl, 'stress', 'Stressni yeng', score, scoreMax, details);
              };
            }, { once: true });
            optionsEl.appendChild(btn);
          });
        }

        renderRound();
      }
    },

    story: {
      start: function () {
        const viewEl = $('#view-game-story');
        if (!viewEl) return;

        const scoreMax = 60;
        setGameState(viewEl, { startVisible: false, roundVisible: true, resultVisible: false });

        const wordsEl = $('#storyWords', viewEl);
        const textEl = $('#storyText', viewEl);
        const checkBtn = $('#storyCheck', viewEl);
        const hintEl = $('#storyHint', viewEl);

        const pool = [
          'quyosh',
          'do‘st',
          'kitob',
          'musiqa',
          'qalb',
          'umid',
          'orzu',
          'sayohat',
          'mehr',
          'g‘oya',
          'kulgi',
          'jasorat',
          'suv',
          'yulduz',
          'maktab'
        ];

        const chosenWords = pick(pool, 5);
        const normalizedWords = chosenWords.map(w => normalizeTextForIncludes(w));

        wordsEl.innerHTML = '';
        chosenWords.forEach(w => {
          const chip = document.createElement('div');
          chip.className = 'chip';
          chip.textContent = w;
          wordsEl.appendChild(chip);
        });

        textEl.value = '';
        hintEl.textContent = 'Maslahat: so‘zlarni matnda ishlating va fikrni ravon yozing.';

        setScoreInView(viewEl, 0);

        checkBtn.onclick = () => {
          const story = textEl.value || '';
          const storyNorm = normalizeTextForIncludes(story);

          if (storyNorm.length < 30) {
            hintEl.textContent = 'Hikoya juda qisqa. Kamida 2-3 gap yozib ko‘ring.';
            return;
          }

          // So‘zlar bor-yo‘qligini substring orqali tekshiramiz
          let wordScore = 0;
          let foundWords = [];
          normalizedWords.forEach((wn, idx) => {
            if (wn && storyNorm.includes(wn)) {
              wordScore += 10;
              foundWords.push(chosenWords[idx]);
            }
          });

          const lenBonus = storyNorm.length >= 120 ? 10 : storyNorm.length >= 70 ? 7 : 0;

          // ijobiy so‘zlar bonus
          const positives = ['yaxshi', 'ishonaman', 'o‘rganaman', 'umid', 'mehr', 'tinch', 'harakat', 'g‘alaba'];
          let posBonus = 0;
          positives.forEach(p => {
            if (storyNorm.includes(normalizeTextForIncludes(p))) posBonus += 2;
          });
          posBonus = Math.min(6, posBonus);

          const total = Math.min(scoreMax, wordScore + lenBonus + posBonus);
          setScoreInView(viewEl, total);

          const msg = motivatorByScore(total, scoreMax);
          const details = `Topilgan so‘zlar: ${foundWords.length}/5. Bonus: uzunlik ${lenBonus} + ijobiy fikr ${posBonus}. ${msg}`;

          const resultBig = $('#storyResult', viewEl);
          const resultSub = $('#storyDetails', viewEl);
          if (resultBig) resultBig.textContent = `${msg} Ball: ${total}/${scoreMax}`;
          if (resultSub) resultSub.textContent = details;

          setGameState(viewEl, { startVisible: false, roundVisible: false, resultVisible: true });
          pendingResult = {
            gameKey: 'story',
            title: 'So‘zlardan hikoya tuz',
            score: total,
            maxScore: scoreMax,
            details,
            date: new Date().toISOString()
          };
        };
      }
    },

    decision: {
      start: function () {
        const viewEl = $('#view-game-decision');
        if (!viewEl) return;

        const scoreMax = 100;
        let score = 0;
        let round = 0;
        let bestCount = 0;
        let midCount = 0;

        const data = [
          {
            scenario: 'Guruh ishi bo‘ldi. Sizga vazifa berishdi, lekin tayyor emasligingiz bor.',
            options: [
              { t: 'Topa olmayman deb voz kechaman.', pts: 0 },
              { t: 'Tinch o‘ylab, bo‘laklarga bo‘lib, yordam so‘rayman.', pts: 20 },
              { t: 'Shunchaki ko‘chirib topshiraman.', pts: 0 },
              { t: 'Eng ozini qilib qo‘yaman, keyin ko‘raman.', pts: 10 }
            ]
          },
          {
            scenario: 'Dars payti tushunmadiz. Hozir nima qilasiz?',
            options: [
              { t: 'Hech narsa demay, davom etaman.', pts: 0 },
              { t: 'Savol beraman va bosqichma-bosqich tushunaman.', pts: 20 },
              { t: 'O‘qituvchini bezovta qilmaslik uchun qochaman.', pts: 5 },
              { t: 'Do‘stimdan so‘rab olaman, keyin qaytadan o‘qiyman.', pts: 10 }
            ]
          },
          {
            scenario: 'Sinfdoshlaringiz bilan kelishmovchilik chiqdi. Sizning eng to‘g‘ri yo‘lingiz?',
            options: [
              { t: 'Jahl bilan javob beraman.', pts: 0 },
              { t: 'Tinch gaplashib, yechim topishga harakat qilaman.', pts: 20 },
              { t: 'Gaplashmasdan, jim bo‘lib turaman.', pts: 5 },
              { t: 'Hamma narsani kulgi bilan yashiraman, lekin ichimda qoladi.', pts: 10 }
            ]
          },
          {
            scenario: 'Testda xato qilindi. Siz bunga qanday munosabat bildirasiz?',
            options: [
              { t: 'Butunlay taslim bo‘laman.', pts: 0 },
              { t: 'Xatoni tahlil qilib, keyingi safar yaxshiroq qilaman.', pts: 20 },
              { t: 'Boshqalarni ayblayman.', pts: 5 },
              { t: 'Faqat bahoga qarayman, sababini o‘rganmayman.', pts: 10 }
            ]
          },
          {
            scenario: 'Sizda motivatsiya yo‘q. Qanday harakat qilasiz?',
            options: [
              { t: 'Bugun hech narsa qilmayman.', pts: 0 },
              { t: 'Kichik qadam: 5-10 daqiqa bo‘lsa ham boshlayman.', pts: 20 },
              { t: 'Faqat keyinroq, hech narsa reja qilmayman.', pts: 5 },
              { t: 'Boshqalardan hammasini tayyorlab berishini so‘rayman.', pts: 10 }
            ]
          }
        ];

        const optionsEl = $('#decOptions', viewEl);
        const scenarioEl = $('#decScenario', viewEl);
        const feedbackEl = $('#decFeedback', viewEl);
        const nextBtn = $('#decNext', viewEl);
        const counterEl = $('#decCounter', viewEl);

        setGameState(viewEl, { startVisible: false, roundVisible: true, resultVisible: false });
        setScoreInView(viewEl, 0);
        feedbackEl.textContent = '';
        nextBtn.hidden = true;

        const order = shuffle(data);
        let locked = false;

        function renderRound() {
          locked = false;
          nextBtn.hidden = true;
          feedbackEl.textContent = '';
          optionsEl.innerHTML = '';

          round += 1;
          const cur = order[round - 1];
          counterEl.textContent = `Vaziyat ${round} / 5`;
          scenarioEl.textContent = cur.scenario;

          const opts = shuffle(cur.options).slice(0, 4);
          opts.forEach((o) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'opt-btn';
            btn.textContent = o.t;
            btn.addEventListener('click', () => {
              if (locked) return;
              locked = true;

              const pts = o.pts;
              score += pts;
              if (pts >= 20) bestCount += 1;
              else if (pts >= 10) midCount += 1;

              // Vizual: eng yuqori variantni yashil, boshqasini kulrang/qizil
              const maxPts = Math.max(...cur.options.map(x => x.pts));
              $$('.opt-btn', optionsEl).forEach(b => {
                const text = b.textContent;
                const optObj = cur.options.find(x => x.t === text);
                const optPts = optObj ? optObj.pts : 0;
                if (optPts === maxPts) b.classList.add('correct');
                else b.classList.add('wrong');
              });

              btn.classList.add(pts === maxPts ? 'correct' : 'wrong');

              let msg = '';
              if (pts >= 20) msg = 'Zo‘r qaror! Siz maqsadga to‘g‘ri yo‘nalish tanladingiz.';
              else if (pts >= 10) msg = 'Yaxshi! Bu ham foydali tanlov bo‘ldi.';
              else msg = 'Keyingi safar yaxshiroq yo‘lni sinab ko‘ring.';

              if (pts === 0) score = Math.max(0, score);

              feedbackEl.textContent = msg;
              setScoreInView(viewEl, score);

              const isLast = round >= 5;
              nextBtn.hidden = false;
              nextBtn.textContent = isLast ? 'Natijani ko‘rish' : 'Keyingi';
              nextBtn.onclick = () => {
                if (!isLast) {
                  renderRound();
                  return;
                }

                const summary = bestCount >= 3
                  ? 'Siz mas’uliyatli va tahlil qiladigan qarorlarni tanlayapsiz.'
                  : midCount >= 2
                    ? 'Siz to‘g‘ri yo‘lga yaqinlashyapsiz. Faqat tinchlikni saqlang.'
                    : 'Sizga tajriba kerak. Har tanlovdan xulosa chiqarish foydali.';

                const details = `Eng yaxshi tanlovlar: ${bestCount}/5. O‘rtacha foydali: ${midCount}/5. ${summary} Rag‘bat: ${motivatorByScore(score, scoreMax)}`;
                finishGameAndShowResult(viewEl, 'decision', 'Qaror qabul qilish', score, scoreMax, details);
              };
            }, { once: true });
            optionsEl.appendChild(btn);
          });
        }

        renderRound();
      }
    },

    wheel: {
      start: function () {
        const viewEl = $('#view-game-wheel');
        if (!viewEl) return;

        setGameState(viewEl, { startVisible: false, roundVisible: true, resultVisible: false });

        const canvas = $('#wheelCanvas', viewEl);
        const spinBtn = $('#wheelSpin', viewEl);
        const statusEl = $('#wheelStatus', viewEl);
        const resultBig = $('#wheelResult', viewEl);
        const detailsEl = $('#wheelDetails', viewEl);
        const scoreChip = $('.score-value', viewEl);

        const tasks = [
          { label: '3 marta chuqur nafas oling', pts: 25, color: '#2563eb' },
          { label: 'Bugun 1 ta kichik maqsad yozing', pts: 20, color: '#7c3aed' },
          { label: '5 daqiqa “fokus rejimi”', pts: 30, color: '#16a34a' },
          { label: 'Do‘stingizga “rahmat” ayting', pts: 15, color: '#f59e0b' },
          { label: 'Suv ichib, tanaffus qiling', pts: 10, color: '#0ea5e9' },
          { label: '1 ta ijobiy gap ayting', pts: 20, color: '#ef4444' }
        ];

        const n = tasks.length;
        const ctx = canvas.getContext('2d');
        const w = canvas.width;
        const h = canvas.height;
        const cx = w / 2;
        const cy = h / 2;
        const r = Math.min(cx, cy) - 18;
        const anglePer = (Math.PI * 2) / n;
        const pointerAngle = -Math.PI / 2; // yuqoriga ko‘rsatkich

        let rotation = 0; // joriy aylanish (radian)
        let spinning = false;
        const spinTurnsExtra = 5; // aylantirish sonini kuchaytiradi

        function drawWheel() {
          ctx.clearRect(0, 0, w, h);

          // tashqi doira
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(rotation);

          for (let i = 0; i < n; i++) {
            const start = i * anglePer;
            const end = start + anglePer;
            const t = tasks[i];

            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.arc(0, 0, r, start, end);
            ctx.closePath();
            ctx.fillStyle = t.color;
            ctx.fill();

            ctx.strokeStyle = 'rgba(255,255,255,.7)';
            ctx.lineWidth = 2;
            ctx.stroke();

            // matn (segment markazi)
            const mid = start + anglePer / 2;
            ctx.save();
            ctx.rotate(mid);
            ctx.textAlign = 'center';
            ctx.fillStyle = 'white';
            ctx.font = '700 12px ui-sans-serif, system-ui';
            const text = t.label.length > 18 ? t.label.slice(0, 18) + '...' : t.label;
            ctx.fillText(text, r * 0.6, 0);
            ctx.restore();
          }

          ctx.restore();

          // markaz
          ctx.beginPath();
          ctx.arc(cx, cy, 44, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255,255,255,.95)';
          ctx.fill();

          ctx.strokeStyle = 'rgba(15,23,42,.15)';
          ctx.lineWidth = 2;
          ctx.stroke();

          ctx.fillStyle = 'rgba(15,23,42,.8)';
          ctx.font = '900 14px ui-sans-serif, system-ui';
          ctx.textAlign = 'center';
          ctx.fillText('MindGrowth', cx, cy + 5);
        }

        function stopWheel(targetIndex) {
          spinning = false;
          spinBtn.disabled = false;
          statusEl.textContent = 'Topsiriq tanlandi!';

          const task = tasks[targetIndex];
          const score = task.pts;
          if (scoreChip) scoreChip.textContent = String(score);

          const msg = motivatorByScore(score, 30); // g‘ildirak balli odatda 10-30 diapazon
          resultBig.textContent = `${msg} Motivatsiya: ${task.label}`;
          detailsEl.textContent = `Sizga berilgan topshiriq: ${task.label}. Ball: ${score}/${30}`;

          setGameState(viewEl, { startVisible: false, roundVisible: false, resultVisible: true });
          pendingResult = {
            gameKey: 'wheel',
            title: 'Motivatsiya g‘ildiragi',
            score,
            maxScore: 30,
            details: `Topsiriq: ${task.label}. ${msg}`,
            date: new Date().toISOString()
          };
        }

        function spin() {
          if (spinning) return;
          spinning = true;
          spinBtn.disabled = true;
          statusEl.textContent = 'Aylanyapti...';

          const targetIndex = randInt(0, n - 1);

          const centerAngle = targetIndex * anglePer + anglePer / 2;
          // wheel segment center pointerAngle ga tushsin
          let desiredRotation = pointerAngle - centerAngle;

          // joriy rotation dan katta qilib “oldinga” aylantiramiz
          while (desiredRotation <= rotation) desiredRotation += Math.PI * 2;
          desiredRotation += spinTurnsExtra * Math.PI * 2;

          const startRotation = rotation;
          const delta = desiredRotation - startRotation;
          const durationMs = 3200 + randInt(0, 700);

          const startAt = performance.now();
          function easeOutCubic(t) {
            return 1 - Math.pow(1 - t, 3);
          }

          function frame(now) {
            const t = Math.min(1, (now - startAt) / durationMs);
            const eased = easeOutCubic(t);
            rotation = startRotation + delta * eased;
            drawWheel();
            if (t < 1) requestAnimationFrame(frame);
            else {
              rotation = desiredRotation;
              drawWheel();
              stopWheel(targetIndex);
            }
          }

          requestAnimationFrame(frame);
        }

        drawWheel();
        spinBtn.onclick = spin;

        statusEl.textContent = 'G‘ildirakni aylantirish uchun tugmani bosing.';
      }
    }
  };

  // DOM tayyor bo‘lgach natijalarni o‘qib qo‘yamiz.
  updateResultsUI();
})();

