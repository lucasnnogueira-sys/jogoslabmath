/* =====================================================================
   JOGOS MATEMÁTICOS — script.js
   ---------------------------------------------------------------------
   Portal com dois jogos educativos, feito só com HTML, CSS e JavaScript
   puro (sem bibliotecas e sem etapa de build). Funciona direto no
   GitHub Pages, inclusive em subpastas (usuario.github.io/repositorio),
   porque usa apenas caminhos relativos e rotas com "#".

   Sumário
     1. Utilitários
     2. Janelas (modais)
     3. Tela inicial: carrossel de jogos
     4. Jogo 1: Quadrado mágico
     5. Geometria e desenho do Quebra-cabeça triangular
     6. Jogo 2: Quebra-cabeça triangular
     7. Ilustrações (cartão da tela inicial e "Aprenda a jogar!")
     8. Navegação entre telas (rotas com #) e inicialização
   ===================================================================== */
(() => {
  'use strict';

  /* ===================================================================
     1. UTILITÁRIOS
     =================================================================== */
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  /** Inteiro aleatório entre min e max (inclusive). */
  const randInt = (min, max, rnd = Math.random) => Math.floor(rnd() * (max - min + 1)) + min;

  /** Um item aleatório da lista. */
  const pick = (list, rnd = Math.random) => list[Math.floor(rnd() * list.length)];

  /** [0, 1, ..., n - 1] */
  const range = (n) => Array.from({ length: n }, (_, i) => i);

  /** Embaralha a lista no próprio lugar (algoritmo de Fisher–Yates). */
  function shuffle(list, rnd = Math.random) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }

  /** Sorteio com semente (mulberry32): deixa as ilustrações sempre iguais. */
  function seededRandom(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** Cria um elemento SVG com atributos e, se informado, coloca dentro do pai. */
  function svgEl(tag, attrs = {}, parent = null) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [name, value] of Object.entries(attrs)) {
      if (value !== null && value !== undefined) el.setAttribute(name, value);
    }
    if (parent) parent.appendChild(el);
    return el;
  }

  /** [[x, y], ...] → "x,y x,y ..." (formato do atributo points). */
  const toPoints = (points) => points.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ');

  /* ---------- Aviso rápido no rodapé (toast) ---------- */
  let toastTimer = 0;
  function toast(message, ms = 3400) {
    const el = $('#aviso');
    el.textContent = message;
    el.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-visible'), ms);
  }

  /* ---------- Confete de comemoração ---------- */
  function confetti() {
    if (reducedMotion.matches) return;
    const layer = document.createElement('div');
    layer.className = 'confetti';
    layer.setAttribute('aria-hidden', 'true');
    const colors = ['#ff3a3a', '#f2b807', '#2f6fe4', '#8a4de0', '#f2782a', '#18a148'];
    for (let i = 0; i < 80; i++) {
      const bit = document.createElement('i');
      bit.style.left = `${Math.random() * 100}%`;
      bit.style.background = pick(colors);
      bit.style.setProperty('--dx', `${randInt(-140, 140)}px`);
      bit.style.setProperty('--spin', `${randInt(-900, 900)}deg`);
      bit.style.animationDelay = `${(Math.random() * 0.6).toFixed(2)}s`;
      bit.style.animationDuration = `${(2 + Math.random() * 1.6).toFixed(2)}s`;
      layer.appendChild(bit);
    }
    document.body.appendChild(layer);
    setTimeout(() => layer.remove(), 4800);
  }

  /* ===================================================================
     2. JANELAS (MODAIS)
     Usa o elemento <dialog>: Esc fecha, o foco fica preso dentro dela.
     =================================================================== */
  function openDialog(id) {
    const dialog = document.getElementById(id);
    if (dialog && !dialog.open) dialog.showModal();
  }

  function closeDialogs() {
    $$('dialog[open]').forEach((dialog) => dialog.close());
  }

  // Botões com data-dialog="id" abrem a janela; com data-close, fecham.
  document.addEventListener('click', (event) => {
    const opener = event.target.closest('[data-dialog]');
    if (opener) {
      openDialog(opener.dataset.dialog);
      return;
    }
    const closer = event.target.closest('[data-close]');
    if (closer) closer.closest('dialog')?.close();
  });

  // Clique no fundo escurecido (fora do conteúdo) também fecha.
  $$('dialog').forEach((dialog) => {
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) dialog.close();
    });
  });

  /* ===================================================================
     3. TELA INICIAL: CARROSSEL DE JOGOS
     Setas < >, bolinhas, teclado (← →) e deslizar o dedo.
     =================================================================== */
  const Carousel = (() => {
    const root = $('#carrossel');
    const viewport = $('.carousel-viewport', root);
    const track = $('.carousel-track', root);
    const slides = $$('.slide', root);
    const dots = $$('.carousel-dot');
    const playButton = $('#btn-jogar');
    let index = 0;

    function show(newIndex, animate = true) {
      index = (newIndex + slides.length) % slides.length;
      track.style.transition = animate && !reducedMotion.matches ? '' : 'none';
      track.style.transform = `translateX(${-100 * index}%)`;
      slides.forEach((slide, i) => {
        const active = i === index;
        slide.inert = !active;                       // a carta escondida não recebe foco
        slide.setAttribute('aria-hidden', String(!active));
      });
      dots.forEach((dot, i) => dot.setAttribute('aria-current', String(i === index)));
      playButton.href = slides[index].dataset.href;
      playButton.setAttribute('aria-label', `Jogar ${slides[index].dataset.name}`);
      if (!animate) {
        void track.offsetWidth;                      // aplica sem animação
        track.style.transition = '';
      }
    }

    $$('.carousel-arrow', root).forEach((button) => {
      button.addEventListener('click', () => show(index + Number(button.dataset.step)));
    });
    dots.forEach((dot) => dot.addEventListener('click', () => show(Number(dot.dataset.index))));

    // Setas do teclado na tela inicial
    document.addEventListener('keydown', (event) => {
      if (document.body.dataset.screen !== 'home' || $('dialog[open]')) return;
      if (event.key === 'ArrowLeft') show(index - 1);
      if (event.key === 'ArrowRight') show(index + 1);
    });

    // Deslizar com o dedo (ou arrastar com o mouse)
    let startX = null;
    let startY = 0;
    let deltaX = 0;
    let swiping = false;
    let swiped = false;

    viewport.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      startX = event.clientX;
      startY = event.clientY;
      deltaX = 0;
      swiping = false;
      swiped = false;
    });

    viewport.addEventListener('pointermove', (event) => {
      if (startX === null) return;
      const dx = event.clientX - startX;
      const dy = event.clientY - startY;
      if (!swiping && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
        swiping = true;
        viewport.setPointerCapture(event.pointerId);
        track.style.transition = 'none';
      }
      if (swiping) {
        deltaX = dx;
        swiped = true;
        track.style.transform = `translateX(calc(${-100 * index}% + ${dx}px))`;
      }
    });

    const endSwipe = () => {
      if (startX === null) return;
      if (swiping) {
        track.style.transition = '';
        show(Math.abs(deltaX) > 60 ? index + (deltaX < 0 ? 1 : -1) : index);
      }
      startX = null;
      swiping = false;
    };
    viewport.addEventListener('pointerup', endSwipe);
    viewport.addEventListener('pointercancel', endSwipe);

    // Depois de deslizar, o "clique" no cartão não deve abrir o jogo.
    viewport.addEventListener('click', (event) => {
      if (swiped) {
        event.preventDefault();
        event.stopPropagation();
        swiped = false;
      }
    }, true);

    show(0, false);
    return { show };
  })();

  /* ===================================================================
     4. JOGO 1: QUADRADO MÁGICO
     =================================================================== */
  const MagicSquare = (() => {
    /* ---------- 4.1 Construção de quadrados mágicos válidos ---------- */

    // Método siamês (De la Loubère), para n ímpar: o 1 vai no meio da primeira
    // linha; cada número seguinte vai uma casa acima e uma à direita (dando a
    // volta pelas bordas). Se essa casa já estiver ocupada, desce uma casa.
    function siamese(n) {
      const square = range(n).map(() => Array(n).fill(0));
      let r = 0;
      let c = (n - 1) / 2;
      for (let k = 1; k <= n * n; k++) {
        square[r][c] = k;
        const up = (r - 1 + n) % n;
        const right = (c + 1) % n;
        if (square[up][right]) {
          r = (r + 1) % n;
        } else {
          r = up;
          c = right;
        }
      }
      return square;
    }

    // Método para n duplamente par (múltiplo de 4): escreve 1..n² em ordem e
    // troca por (n² + 1 − x) as casas das diagonais de cada bloco 4x4.
    function doublyEven(n) {
      return range(n).map((r) => range(n).map((c) => {
        const value = r * n + c + 1;
        const a = r % 4;
        const b = c % 4;
        return a === b || a + b === 3 ? n * n + 1 - value : value;
      }));
    }

    // Quadrado 4x4 "pandiagonal": até as diagonais quebradas somam 34, então
    // deslocar linhas e colunas em ciclo continua gerando quadrados mágicos.
    const PANDIAGONAL_4 = [
      [1, 8, 13, 12],
      [14, 11, 2, 7],
      [4, 5, 16, 9],
      [15, 10, 3, 6],
    ];

    function cyclicShift(square, dr, dc) {
      const n = square.length;
      return range(n).map((r) => range(n).map((c) => square[(r + dr) % n][(c + dc) % n]));
    }

    // Método dos quadrados latinos (n ímpar primo, como 3 e 5): cada casa recebe
    // n·A + B + 1, com A e B em padrões diagonais sorteados. Só aceitamos o
    // resultado se ele for mesmo mágico (testado por isMagic).
    function latinOdd(n) {
      for (let attempt = 0; attempt < 400; attempt++) {
        const [a1, b1, c1, a2, b2, c2] = range(6).map(() => randInt(0, n - 1));
        const square = range(n).map((r) => range(n).map((c) =>
          n * ((a1 * r + b1 * c + c1) % n) + ((a2 * r + b2 * c + c2) % n) + 1));
        if (isMagic(square.flat(), n)) return square;
      }
      return siamese(n);
    }

    // Reorganiza o quadrado sem estragar a "mágica": a mesma troca simétrica
    // nas linhas e nas colunas (pares i ↔ n−1−i), às vezes espelhando as colunas
    // e às vezes trocando linhas por colunas. Inclui as 8 rotações e reflexões
    // e chega a 32 arranjos diferentes no 4x4 e no 5x5.
    function randomSymmetry(square) {
      const n = square.length;
      const half = Math.floor(n / 2);
      const order = shuffle(range(half));
      const p = Array(n);
      for (let k = 0; k < half; k++) {
        p[k] = Math.random() < 0.5 ? order[k] : n - 1 - order[k];
        p[n - 1 - k] = n - 1 - p[k];
      }
      if (n % 2 === 1) p[half] = half;
      const q = Math.random() < 0.5 ? p : p.map((x) => n - 1 - x);
      const out = range(n).map((r) => range(n).map((c) => square[p[r]][q[c]]));
      return Math.random() < 0.5 ? out : range(n).map((r) => range(n).map((c) => out[c][r]));
    }

    // Índices (0..n²−1) de cada "linha" que precisa somar o Número Mágico:
    // n linhas, n colunas, a diagonal principal e a diagonal secundária.
    const lineCache = {};
    function lines(n) {
      if (!lineCache[n]) {
        const rows = range(n).map((r) => range(n).map((c) => r * n + c));
        const cols = range(n).map((c) => range(n).map((r) => r * n + c));
        const diagonal = range(n).map((i) => i * n + i);
        const antiDiagonal = range(n).map((i) => i * n + (n - 1 - i));
        lineCache[n] = [...rows, ...cols, diagonal, antiDiagonal];
      }
      return lineCache[n];
    }

    const sumOf = (values, line) => line.reduce((total, i) => total + values[i], 0);

    /** Confere as regras: inteiros positivos, sem repetição e todas as somas iguais. */
    function isMagic(values, n) {
      if (values.some((v) => !Number.isInteger(v) || v <= 0)) return false;
      if (new Set(values).size !== values.length) return false;
      const target = sumOf(values, lines(n)[0]);
      return lines(n).every((line) => sumOf(values, line) === target);
    }

    // Variação final a·x + b (a e b inteiros positivos): o quadrado continua
    // mágico, mas todos os números e a Constante Mágica mudam.
    const LINEAR = {
      3: { a: [1, 2, 3], bMax: 15 },
      4: { a: [1, 2], bMax: 12 },
      5: { a: [1, 2], bMax: 10 },
    };

    function generateSquare(n) {
      let base;
      if (n === 4) {
        base = Math.random() < 0.5
          ? doublyEven(4)
          : cyclicShift(PANDIAGONAL_4, randInt(0, 3), randInt(0, 3));
      } else {
        base = Math.random() < 0.5 ? siamese(n) : latinOdd(n);
      }
      const a = pick(LINEAR[n].a);
      const b = randInt(0, LINEAR[n].bMax);
      const values = randomSymmetry(base).flat().map((v) => a * v + b);
      if (isMagic(values, n)) return values;
      return (n === 4 ? doublyEven(4) : siamese(n)).flat(); // rede de segurança
    }

    /* ---------- 4.2 Escolha das pistas (casas fixas) ---------- */

    // Simula um jogador que usa só esta regra: "se numa linha falta uma única
    // casa, ela vale Número Mágico − soma das outras". O Número Mágico é
    // descoberto somando uma linha que já vem completa. Se a simulação
    // preencher tudo, o desafio tem solução única e dá para resolver sem chutar.
    function solvableByLines(n, known) {
      const all = lines(n);
      if (!all.some((line) => line.every((i) => known[i]))) return false;
      const filled = known.slice();
      let progress = true;
      while (progress) {
        progress = false;
        for (const line of all) {
          const missing = line.filter((i) => !filled[i]);
          if (missing.length === 1) {
            filled[missing[0]] = true;
            progress = true;
          }
        }
      }
      return filled.every(Boolean);
    }

    // Começa com tudo preenchido e esvazia casas em ordem aleatória, desde que
    // o desafio continue resolvível. Faz várias tentativas e fica com a que
    // deixou mais casas vazias.
    function chooseClues(n) {
      let best = null;
      for (let attempt = 0; attempt < 24; attempt++) {
        const known = Array(n * n).fill(true);
        for (const i of shuffle(range(n * n))) {
          known[i] = false;
          if (!solvableByLines(n, known)) known[i] = true;
        }
        const blanks = known.filter((k) => !k).length;
        if (!best || blanks > best.blanks) best = { known, blanks };
      }
      return best.known; // true = casa fixa (pista)
    }

    /* ---------- 4.3 Estado da partida e interface ---------- */
    const ui = {
      board: $('#qm-tabuleiro'),
      size: $('#qm-tamanho'),
      magic: $('#qm-numero'),
      toggle: $('#qm-mostrar'),
      toggleText: $('#qm-mostrar-texto'),
      reveal: $('#qm-revelar'),
      hints: $('#qm-dicas'),
      restart: $('#qm-recomecar'),
      status: $('#qm-status'),
      done: $('#qm-concluido'),
      doneHints: $('#qm-concluido-dicas'),
      winSize: $('#vqm-tamanho'),
      winMagic: $('#vqm-numero'),
      winHints: $('#vqm-dicas'),
    };

    const state = {
      n: 3,
      solution: [],   // números da solução, em ordem (linha por linha)
      fixed: [],      // true = pista fixa
      values: [],     // o que está no tabuleiro agora (null = vazio)
      hinted: [],     // true = casa com silhueta de dica
      magic: 0,       // Número Mágico (soma alvo)
      hintsUsed: 0,
      showMagic: false,
      autoShown: false,
      solved: false,
      lastKey: '',
    };

    let cells = [];   // elementos .ms-cell, por índice
    let inputs = [];  // <input> das casas editáveis (vazio nas fixas)
    let sumEls = [];  // marcadores de soma, na mesma ordem de lines(n)

    function start(n) {
      state.n = n;
      let values;
      let tries = 0;
      do {
        values = generateSquare(n);
      } while (values.join() === state.lastKey && ++tries < 20); // nunca repete a partida anterior
      state.lastKey = values.join();
      state.solution = values;
      state.magic = sumOf(values, lines(n)[0]);
      state.fixed = chooseClues(n);
      state.showMagic = false;
      state.autoShown = false;
      ui.size.textContent = `${n}x${n}`;
      buildBoard();
      resetAttempt();
    }

    function buildBoard() {
      const { n } = state;
      ui.board.replaceChildren();
      ui.board.dataset.n = n;
      ui.board.style.setProperty('--n', n);
      cells = [];
      inputs = [];
      sumEls = [];

      const grid = document.createElement('div');
      grid.className = 'ms-grid';
      for (let i = 0; i < n * n; i++) {
        const row = Math.floor(i / n) + 1;
        const col = (i % n) + 1;
        const cell = document.createElement('div');
        cell.className = 'ms-cell';
        if (state.fixed[i]) {
          cell.classList.add('is-fixed');
          cell.textContent = state.solution[i];
          cell.setAttribute('role', 'img');
          cell.setAttribute('aria-label', `Linha ${row}, coluna ${col}: ${state.solution[i]}, número fixo`);
        } else {
          const input = document.createElement('input');
          input.type = 'text';
          input.inputMode = 'numeric';
          input.maxLength = 3;
          input.autocomplete = 'off';
          input.spellcheck = false;
          input.setAttribute('pattern', '[0-9]*');
          input.setAttribute('enterkeyhint', 'next');
          input.setAttribute('aria-label', `Linha ${row}, coluna ${col}`);
          input.dataset.index = i;
          const ghost = document.createElement('span');
          ghost.className = 'ms-ghost';
          ghost.setAttribute('aria-hidden', 'true');
          cell.append(input, ghost);
          inputs[i] = input;
        }
        cells[i] = cell;
        grid.appendChild(cell);
      }

      const makeSum = (label, extraClass = '') => {
        const el = document.createElement('span');
        el.className = `ms-sum ${extraClass}`.trim();
        el.setAttribute('aria-label', label);
        return el;
      };
      const rowSums = document.createElement('div');
      rowSums.className = 'ms-sums ms-sums--rows';
      const colSums = document.createElement('div');
      colSums.className = 'ms-sums ms-sums--cols';
      for (let r = 0; r < n; r++) rowSums.appendChild((sumEls[r] = makeSum(`Soma da linha ${r + 1}`)));
      for (let c = 0; c < n; c++) colSums.appendChild((sumEls[n + c] = makeSum(`Soma da coluna ${c + 1}`)));
      sumEls[2 * n] = makeSum('Soma da diagonal principal', 'ms-sum--diag');
      sumEls[2 * n + 1] = makeSum('Soma da diagonal secundária', 'ms-sum--anti');

      ui.board.append(grid, rowSums, colSums, sumEls[2 * n], sumEls[2 * n + 1]);
    }

    /** Começa a tentativa do zero (mesmo desafio): usada no início e em "Recomeçar". */
    function resetAttempt() {
      const total = state.n * state.n;
      state.values = state.solution.map((v, i) => (state.fixed[i] ? v : null));
      state.hinted = Array(total).fill(false);
      state.hintsUsed = 0;
      state.solved = false;
      if (state.autoShown) {
        state.showMagic = false;
        state.autoShown = false;
      }
      inputs.forEach((input) => {
        if (!input) return;
        input.value = '';
        input.readOnly = false;
      });
      ui.hints.textContent = '0';
      ui.reveal.disabled = false;
      ui.done.hidden = true;
      ui.board.classList.remove('is-solved', 'is-wrong');
      setStatus('');
      updateMagicDisplay();
      refresh();
    }

    function setStatus(message, tone = '') {
      ui.status.textContent = message;
      ui.status.dataset.tone = tone;
    }

    function updateMagicDisplay() {
      ui.magic.textContent = state.showMagic ? String(state.magic) : '???';
      ui.magic.classList.toggle('is-hidden', !state.showMagic);
      ui.toggle.setAttribute('aria-pressed', String(state.showMagic));
      ui.toggleText.textContent = state.showMagic ? 'Ocultar Número Mágico' : 'Mostrar Número Mágico';
      ui.board.classList.toggle('show-sums', state.showMagic);
    }

    /** Atualiza repetidos, silhuetas de dica e somas de cada linha. */
    function refresh() {
      const { n, values } = state;
      const count = new Map();
      values.forEach((v) => {
        if (v !== null) count.set(v, (count.get(v) || 0) + 1);
      });

      cells.forEach((cell, i) => {
        const v = values[i];
        cell.classList.toggle('is-dup', v !== null && count.get(v) > 1);
        if (!state.fixed[i]) {
          const showGhost = state.hinted[i] && v === null;
          cell.classList.toggle('is-hinted', showGhost);
          cell.querySelector('.ms-ghost').textContent = showGhost ? state.solution[i] : '';
        }
      });

      lines(n).forEach((line, k) => {
        const el = sumEls[k];
        const complete = line.every((i) => values[i] !== null);
        const total = complete ? sumOf(values, line) : null;
        el.textContent = complete ? String(total) : '…';
        el.classList.toggle('is-ok', complete && total === state.magic);
        el.classList.toggle('is-bad', complete && total !== state.magic);
      });
    }

    function checkCompletion() {
      if (state.solved) return;
      ui.board.classList.remove('is-wrong');
      const full = state.values.every((v) => v !== null);
      if (!full) {
        setStatus('');
        return;
      }
      if (isMagic(state.values, state.n)) {
        win();
      } else {
        void ui.board.offsetWidth; // reinicia a animação de "tremida"
        ui.board.classList.add('is-wrong');
        setStatus('O quadrado está completo, mas ainda não é mágico. Confira as somas e os números repetidos.', 'bad');
      }
    }

    function win() {
      state.solved = true;
      if (!state.showMagic) {
        state.showMagic = true;     // mostra todas as somas em verde
        state.autoShown = true;
      }
      inputs.forEach((input) => {
        if (input) input.readOnly = true;
      });
      if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur();
      ui.board.classList.add('is-solved');
      ui.reveal.disabled = true;
      ui.done.hidden = false;
      ui.doneHints.textContent = String(state.hintsUsed);
      updateMagicDisplay();
      refresh();
      setStatus('');
      ui.winSize.textContent = `${state.n}x${state.n}`;
      ui.winMagic.textContent = String(state.magic);
      ui.winHints.textContent = String(state.hintsUsed);
      confetti();
      setTimeout(() => {
        if (state.solved && document.body.dataset.screen === 'ms-game') openDialog('vitoria-qm');
      }, reducedMotion.matches ? 0 : 700);
    }

    /** Dica "Revele um número": silhueta piscando do número certo na casa certa. */
    function revealNumber() {
      if (state.solved) return;
      const wrong = [];
      const empty = [];
      state.values.forEach((v, i) => {
        if (state.fixed[i]) return;
        if (v === null) {
          if (!state.hinted[i]) empty.push(i);
        } else if (v !== state.solution[i]) {
          wrong.push(i);
        }
      });
      if (!wrong.length && !empty.length) {
        toast('Todas as casas vazias já mostram um número piscando. É só digitar!');
        return;
      }
      // Casas com número errado têm prioridade: são elas que travam o jogo.
      const fromWrong = wrong.length > 0;
      const i = pick(fromWrong ? wrong : empty);
      if (fromWrong) {
        state.values[i] = null;
        inputs[i].value = '';
      }
      state.hinted[i] = true;
      state.hintsUsed += 1;
      ui.hints.textContent = String(state.hintsUsed);
      refresh();
      checkCompletion();
      cells[i].scrollIntoView({ block: 'nearest', behavior: reducedMotion.matches ? 'auto' : 'smooth' });
      if (window.matchMedia('(pointer: fine)').matches) inputs[i].focus({ preventScroll: true });
      toast(fromWrong
        ? 'Essa casa estava com um número errado. O certo está piscando nela.'
        : 'O número certo está piscando na casa destacada.');
    }

    /* ---------- 4.4 Digitação e teclado ---------- */
    ui.board.addEventListener('input', (event) => {
      const input = event.target;
      if (!(input instanceof HTMLInputElement) || state.solved) return;
      const i = Number(input.dataset.index);
      const digits = input.value.replace(/\D+/g, '').replace(/^0+(?=\d)/, '').slice(0, 3);
      if (input.value !== digits) input.value = digits;
      state.values[i] = digits === '' ? null : Number(digits);
      if (state.hinted[i] && state.values[i] === state.solution[i]) state.hinted[i] = false;
      refresh();
      checkCompletion();
    });

    // Setas do teclado andam entre as casas; Enter vai para a próxima vazia.
    ui.board.addEventListener('keydown', (event) => {
      const input = event.target;
      if (!(input instanceof HTMLInputElement)) return;
      const moves = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
      const i = Number(input.dataset.index);
      if (moves[event.key]) {
        event.preventDefault();
        moveFocus(i, ...moves[event.key]);
      } else if (event.key === 'Enter') {
        event.preventDefault();
        focusNextEmpty(i);
      }
    });

    ui.board.addEventListener('focusin', (event) => {
      if (event.target instanceof HTMLInputElement) event.target.select();
    });

    function moveFocus(i, dr, dc) {
      const { n } = state;
      let r = Math.floor(i / n);
      let c = i % n;
      for (let step = 0; step < n; step++) {
        r += dr;
        c += dc;
        if (r < 0 || r >= n || c < 0 || c >= n) return;
        const j = r * n + c;
        if (!state.fixed[j]) {
          inputs[j].focus();
          return;
        }
      }
    }

    function focusNextEmpty(i) {
      const total = state.n * state.n;
      for (let k = 1; k <= total; k++) {
        const j = (i + k) % total;
        if (!state.fixed[j] && state.values[j] === null) {
          inputs[j].focus();
          return;
        }
      }
      inputs[i].blur();
    }

    /* ---------- 4.5 Botões ---------- */
    ui.toggle.addEventListener('click', () => {
      state.showMagic = !state.showMagic;
      state.autoShown = false;
      updateMagicDisplay();
    });

    ui.reveal.addEventListener('click', revealNumber);

    ui.restart.addEventListener('click', () => {
      resetAttempt();
      toast('Tudo limpo! Os números fixos continuam no lugar.');
    });

    document.addEventListener('click', (event) => {
      const action = event.target.closest('[data-action]')?.dataset.action;
      if (action === 'qm-novamente') {
        closeDialogs();
        start(state.n);
        window.scrollTo(0, 0);
      } else if (action === 'qm-novo-modo') {
        closeDialogs();
        location.hash = '#/quadrado-magico';
      }
    });

    return { start };
  })();

  /* ===================================================================
     5. GEOMETRIA E DESENHO DO QUEBRA-CABEÇA TRIANGULAR
     -------------------------------------------------------------------
     O triângulo grande tem N fileiras de triângulos pequenos (N = 4 no
     jogo: 1 + 3 + 5 + 7 = 16 encaixes, 10 para cima e 6 para baixo).
     Direções de cada lado, em graus no sentido horário a partir do eixo x
     da tela (0° = direita, 90° = para baixo), apontando para FORA do lado:
       triângulo para cima:  90 (base), 210 (lado esquerdo), 330 (lado direito)
       triângulo para baixo: 270 (topo), 150 (lado esquerdo), 30 (lado direito)
     Uma peça na rotação r (0..5) está girada r × 60° no sentido horário;
     rotação par = aponta para cima, ímpar = aponta para baixo.
     =================================================================== */
  const TRI = {
    S: 100,                          // lado de cada triângulo pequeno (unidades do SVG)
    H: (100 * Math.sqrt(3)) / 2,     // altura
    R_IN: 100 / (2 * Math.sqrt(3)),  // raio do círculo inscrito
    R_OUT: 100 / Math.sqrt(3),       // raio do círculo circunscrito
  };
  const UP_DIRS = [90, 210, 330];
  const DOWN_DIRS = [270, 150, 30];
  const BASE_DIRS = UP_DIRS;         // lados dos 3 textos de uma peça na rotação 0

  const polar = (radius, deg) => [
    radius * Math.cos((deg * Math.PI) / 180),
    radius * Math.sin((deg * Math.PI) / 180),
  ];

  /** Qual dos 3 textos da peça fica voltado para a direção "dir" na rotação "rot". */
  const labelIndex = (rot, dir) => BASE_DIRS.findIndex((d) => (d + 60 * rot) % 360 === dir);

  /** Ângulo para o texto ficar paralelo ao lado e sempre "de pé" (entre −90° e 90°). */
  function readableAngle(dir) {
    let angle = (((dir - 90) % 360) + 360) % 360;
    if (angle > 180) angle -= 360;
    if (angle > 90) angle -= 180;
    if (angle <= -90) angle += 180;
    return angle;
  }

  /** Monta os encaixes, vizinhos, arestas internas e arestas da borda. */
  function buildTriGeometry(N) {
    const { S, H } = TRI;
    const index = (r, c) => r * r + c;     // fileira r começa no índice r²
    const slots = [];
    for (let r = 0; r < N; r++) {
      for (let c = 0; c <= 2 * r; c++) {
        const up = c % 2 === 0;
        const k = Math.floor(c / 2);
        const x = (-r * S) / 2 + k * S;
        const y = r * H;
        const verts = up
          ? [[x, y], [x + S / 2, y + H], [x - S / 2, y + H]]
          : [[x, y], [x + S, y], [x + S / 2, y + H]];
        const cx = (verts[0][0] + verts[1][0] + verts[2][0]) / 3;
        const cy = (verts[0][1] + verts[1][1] + verts[2][1]) / 3;
        const neighbor = up
          ? { 90: r + 1 < N ? index(r + 1, c + 1) : null, 210: c > 0 ? index(r, c - 1) : null, 330: c < 2 * r ? index(r, c + 1) : null }
          : { 270: index(r - 1, c - 1), 150: index(r, c - 1), 30: index(r, c + 1) };
        slots.push({ id: slots.length, r, c, up, verts, cx, cy, dirs: up ? UP_DIRS : DOWN_DIRS, neighbor });
      }
    }
    const internal = [];   // cada lado compartilhado entre dois encaixes, uma vez só
    const border = [];     // lados encostados na moldura
    for (const slot of slots) {
      if (!slot.up) {
        for (const dir of DOWN_DIRS) {
          internal.push({ a: slot.id, da: dir, b: slot.neighbor[dir], db: (dir + 180) % 360 });
        }
      } else {
        for (const dir of UP_DIRS) {
          if (slot.neighbor[dir] === null) border.push({ slot: slot.id, dir });
        }
      }
    }
    return { N, slots, internal, border };
  }

  /* ---------- Operações e sorteio das contas ---------- */
  const TRI_OPS = {
    soma: { name: 'Soma', maxRepeat: 1 },
    subtracao: { name: 'Subtração', maxRepeat: 2 },
    multiplicacao: { name: 'Multiplicação', maxRepeat: 2 },
    divisao: { name: 'Divisão', maxRepeat: 4 },
  };

  /**
   * Sorteia um par (conta, resultado) da operação, sempre com inteiros
   * positivos: subtração nunca dá negativo e divisão é sempre exata.
   * Evita contas repetidas e limita quantas vezes um resultado aparece.
   */
  function makePair(op, rnd, used, valueCount) {
    const limit = TRI_OPS[op].maxRepeat;
    for (let attempt = 0; attempt < 500; attempt++) {
      let a;
      let b;
      let value;
      let expr;
      let key;
      if (op === 'soma') {
        a = randInt(1, 20, rnd);
        b = randInt(1, 20, rnd);
        value = a + b;
        expr = `${a}+${b}`;
        key = `+${Math.min(a, b)},${Math.max(a, b)}`;
      } else if (op === 'subtracao') {
        b = randInt(1, 20, rnd);
        value = randInt(1, 25, rnd);
        a = value + b;
        expr = `${a}−${b}`;
        key = expr;
      } else if (op === 'multiplicacao') {
        a = randInt(2, 10, rnd);
        b = randInt(2, 10, rnd);
        value = a * b;
        expr = `${a}×${b}`;
        key = `×${Math.min(a, b)},${Math.max(a, b)}`;
      } else {
        b = randInt(2, 10, rnd);      // divisor
        value = randInt(2, 10, rnd);  // quociente
        a = value * b;                // dividendo: divisão exata, resto zero
        expr = `${a}:${b}`;
        key = expr;
      }
      const allowed = attempt < 300 ? limit : limit + 2; // se apertar, relaxa um pouco
      if (expr.length > 5) continue;                     // contas curtas cabem bem na peça
      if (used.has(key) || (valueCount.get(value) || 0) >= allowed) continue;
      used.add(key);
      valueCount.set(value, (valueCount.get(value) || 0) + 1);
      return { expr, value };
    }
    throw new Error('Não foi possível sortear uma conta.');
  }

  /**
   * Cria um quebra-cabeça 100% solucionável: primeiro monta o triângulo
   * resolvido (um par conta/resultado em cada lado compartilhado e em cada
   * lado da borda) e depois recorta as peças.
   */
  function createTriPuzzle(geo, op, rnd = Math.random) {
    const used = new Set();
    const valueCount = new Map();
    const pair = () => makePair(op, rnd, used, valueCount);
    const asExpr = (p) => ({ text: p.expr, kind: 'expr', value: p.value });
    const asNum = (p) => ({ text: String(p.value), kind: 'num', value: p.value });

    const slotLabels = geo.slots.map(() => ({}));   // slotLabels[encaixe][direção] = texto certo
    for (const edge of geo.internal) {
      const p = pair();
      const exprOnA = rnd() < 0.5;                  // sorteia de que lado fica a conta
      slotLabels[edge.a][edge.da] = exprOnA ? asExpr(p) : asNum(p);
      slotLabels[edge.b][edge.db] = exprOnA ? asNum(p) : asExpr(p);
    }
    const borders = geo.border.map((edge) => {
      const p = pair();
      slotLabels[edge.slot][edge.dir] = asExpr(p);  // a peça tem a conta…
      return { ...edge, value: p.value, text: String(p.value) }; // …e a borda, o resultado
    });
    const pieces = geo.slots.map((slot) => {
      const solRot = pick(slot.up ? [0, 2, 4] : [1, 3, 5], rnd);
      return {
        labels: BASE_DIRS.map((d) => slotLabels[slot.id][(d + 60 * solRot) % 360]),
        solSlot: slot.id,
        solRot,
      };
    });
    return { slotLabels, borders, pieces };
  }

  /* ---------- Desenho ---------- */
  const LABEL_INSET = 10;   // distância do centro do texto até o lado da peça
  const labelSize = (text) => (text.length <= 2 ? 21 : text.length === 3 ? 19 : text.length === 4 ? 17 : 15.5);

  // Largura aproximada de cada caractere (em "em") para não deixar textos
  // vizinhos se encostarem nos cantos da peça.
  const charWidth = (ch) => (/\d/.test(ch) ? 0.66 : ch === ':' ? 0.34 : 0.62);
  function maxLabelLength(size) {
    const halfHeight = 0.36 * size;
    return 2 * (TRI.S / 2 - Math.sqrt(3) * (LABEL_INSET + halfHeight));
  }

  /** Desenha uma peça centrada em (0, 0), com os textos junto aos lados. */
  function drawPiece(parent, labels, rot) {
    const body = svgEl('g', { class: 'piece-body' }, parent);
    const radius = TRI.R_OUT - 3.2;   // pequena folga entre peças vizinhas
    const points = [0, 1, 2].map((i) => polar(radius, -90 + 120 * i + 60 * rot));
    svgEl('polygon', { class: 'piece-shape', points: toPoints(points) }, body);
    labels.forEach((label, i) => {
      const dir = (BASE_DIRS[i] + 60 * rot) % 360;
      const [x, y] = polar(TRI.R_IN - LABEL_INSET, dir);
      const size = labelSize(label.text);
      const estimated = [...label.text].reduce((w, ch) => w + charWidth(ch), 0) * size;
      const limit = maxLabelLength(size);
      const text = svgEl('text', {
        class: `piece-label ${label.kind === 'num' ? 'is-num' : 'is-expr'}`,
        'font-size': size,
        transform: `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${readableAngle(dir)})`,
        // contas compridas são levemente estreitadas para caber
        textLength: estimated > limit ? limit.toFixed(1) : null,
        lengthAdjust: estimated > limit ? 'spacingAndGlyphs' : null,
      }, body);
      text.textContent = label.text;
    });
    return body;
  }

  /** Extremidades do lado de um encaixe na direção "dir". */
  function edgeEnds(slot, dir) {
    const [mx, my] = polar(TRI.R_IN, dir);
    const [tx, ty] = polar(TRI.S / 2, dir + 90);
    return [[slot.cx + mx - tx, slot.cy + my - ty], [slot.cx + mx + tx, slot.cy + my + ty]];
  }

  /**
   * Desenha moldura, base, encaixes e números fixos da borda.
   * Devolve a caixa ocupada (para o viewBox) e os polígonos dos encaixes.
   */
  function drawBoardBase(svgRoot, geo, borders, idPrefix) {
    const { N, slots } = geo;
    const T = 24;       // distância da moldura até os encaixes
    const ROUND = 8;    // arredondamento dos cantos da moldura
    const halfW = (N * TRI.S) / 2;
    const h = N * TRI.H;
    const inner = [[0, 0], [halfW, h], [-halfW, h]];
    const outer = [[0, -2 * T], [halfW + Math.sqrt(3) * T, h + T], [-halfW - Math.sqrt(3) * T, h + T]];

    svgRoot.replaceChildren();
    const defs = svgEl('defs', {}, svgRoot);
    const blur = svgEl('filter', { id: `${idPrefix}-brilho`, x: '-30%', y: '-30%', width: '160%', height: '160%' }, defs);
    svgEl('feGaussianBlur', { stdDeviation: 10 }, blur);
    svgEl('polygon', { class: 'board-glow', points: toPoints(outer), filter: `url(#${idPrefix}-brilho)` }, svgRoot);
    svgEl('polygon', { class: 'board-frame', points: toPoints(outer), 'stroke-width': ROUND * 2 }, svgRoot);
    svgEl('polygon', { class: 'board-base', points: toPoints(inner) }, svgRoot);

    const slotLayer = svgEl('g', { class: 'slots' }, svgRoot);
    const slotEls = slots.map((slot) => svgEl('polygon', { class: 'slot', points: toPoints(slot.verts), 'data-slot': slot.id }, slotLayer));

    const numberLayer = svgEl('g', { class: 'border-numbers', 'aria-hidden': 'true' }, svgRoot);
    const offset = TRI.R_IN + (T + ROUND) / 2;
    for (const b of borders) {
      const slot = slots[b.slot];
      const [dx, dy] = polar(offset, b.dir);
      const text = svgEl('text', {
        class: 'border-number',
        transform: `translate(${(slot.cx + dx).toFixed(2)} ${(slot.cy + dy).toFixed(2)}) rotate(${readableAngle(b.dir)})`,
      }, numberLayer);
      text.textContent = b.text;
    }

    const box = {
      x: outer[2][0] - ROUND,
      y: outer[0][1] - ROUND,
      w: 2 * (halfW + Math.sqrt(3) * T + ROUND),
      h: h + 3 * T + 2 * ROUND,
    };
    return { box, slotEls };
  }

  const setViewBox = (svgRoot, box, pad) => svgRoot.setAttribute('viewBox',
    `${(box.x - pad).toFixed(1)} ${(box.y - pad).toFixed(1)} ${(box.w + 2 * pad).toFixed(1)} ${(box.h + 2 * pad).toFixed(1)}`);

  /** Animação curta de giro (o desenho já está na rotação final). */
  function tweenRotate(el, from, ms = 200) {
    if (reducedMotion.matches || !from) return;
    const t0 = performance.now();
    el.setAttribute('transform', `rotate(${from})`);
    const frame = (now) => {
      const k = Math.min(1, (now - t0) / ms);
      const eased = 1 - (1 - k) ** 3;
      if (k < 1) {
        el.setAttribute('transform', `rotate(${(from * (1 - eased)).toFixed(2)})`);
        requestAnimationFrame(frame);
      } else {
        el.removeAttribute('transform');
      }
    };
    requestAnimationFrame(frame);
  }

  /* ===================================================================
     6. JOGO 2: QUEBRA-CABEÇA TRIANGULAR
     =================================================================== */
  const TriPuzzle = (() => {
    const geo = buildTriGeometry(4);
    const COUNT = geo.slots.length; // 16 encaixes / 16 peças
    const screen = $('[data-screen="tri-game"]');
    const ui = {
      board: $('#qt-tabuleiro'),
      boardArea: $('#qt-area-tabuleiro'),
      tray: $('#qt-bandeja'),
      trayArea: $('#qt-bandeja-area'),
      mode: $('#qt-modo'),
      status: $('#qt-status'),
      hint: $('#qt-dica'),
      hints: $('#qt-dicas'),
      rotateLeft: $('#qt-girar-esq'),
      rotateRight: $('#qt-girar-dir'),
      giveBack: $('#qt-devolver'),
      restart: $('#qt-recomecar'),
      banner: $('#qt-banner'),
      win: $('#qt-vitoria'),
      winHints: $('#qt-vitoria-dicas'),
    };
    const TRAY_VIEWBOX = `${-TRI.S / 2 - 6} ${-TRI.H / 2 - 6} ${TRI.S + 12} ${TRI.H + 12}`;

    const state = {
      op: 'soma',
      puzzle: null,
      place: [],        // place[peça] = encaixe (ou null = na bandeja)
      slotOf: [],       // slotOf[encaixe] = peça (ou null)
      rot: [],          // rot[peça] = 0..5 (× 60°)
      initialRot: [],
      trayOrder: [],
      selected: null,
      hintPiece: null,
      hintSlot: null,
      hintsUsed: 0,
      solved: false,
    };

    let layers = null;          // { slotEls, pieces, hint, drop }
    let drag = null;            // arraste em andamento
    let lastTap = { piece: null, time: 0 };
    let suppressClick = false;
    let lastPointerType = 'mouse';
    let scrollFrame = 0;

    /* ---------- 6.1 Regras ---------- */
    const labelAt = (piece, rot, dir) => state.puzzle.pieces[piece].labels[labelIndex(rot, dir)];

    /** Uma conta encosta no seu resultado? */
    const connects = (x, y) =>
      (x.kind === 'expr' && y.kind === 'num' && x.value === y.value) ||
      (x.kind === 'num' && y.kind === 'expr' && x.value === y.value);

    /** null = ainda há encaixes vazios; 'ok' = tudo certo; 'bad' = há erros. */
    function evaluate() {
      if (state.slotOf.some((p) => p === null)) return null;
      const faceOf = (slot, dir) => labelAt(state.slotOf[slot], state.rot[state.slotOf[slot]], dir);
      for (const edge of geo.internal) {
        if (!connects(faceOf(edge.a, edge.da), faceOf(edge.b, edge.db))) return 'bad';
      }
      for (const b of state.puzzle.borders) {
        const face = faceOf(b.slot, b.dir);
        if (!(face.kind === 'expr' && face.value === b.value)) return 'bad';
      }
      return 'ok';
    }

    /** A peça está num encaixe mostrando exatamente os textos da solução? */
    function isPieceCorrect(piece) {
      const slot = state.place[piece];
      if (slot === null) return false;
      return geo.slots[slot].dirs.every((d) =>
        labelAt(piece, state.rot[piece], d).text === state.puzzle.slotLabels[slot][d].text);
    }

    /** Encaixe (e rotação) onde a peça deve ir: o da solução ou um equivalente livre. */
    function findTarget(piece) {
      const own = state.puzzle.pieces[piece].solSlot;
      const order = [own, ...geo.slots.map((s) => s.id).filter((id) => id !== own)];
      for (const slot of order) {
        const occupant = state.slotOf[slot];
        if (occupant !== null && occupant !== piece && isPieceCorrect(occupant)) continue;
        for (const rot of geo.slots[slot].up ? [0, 2, 4] : [1, 3, 5]) {
          const fits = geo.slots[slot].dirs.every((d) =>
            labelAt(piece, rot, d).text === state.puzzle.slotLabels[slot][d].text);
          if (fits) return { slot, rot };
        }
      }
      return null;
    }

    /* ---------- 6.2 Começar, recomeçar ---------- */
    function start(op) {
      cancelDrag();
      state.op = op;
      state.puzzle = createTriPuzzle(geo, op);
      state.trayOrder = shuffle(range(COUNT));                 // peças embaralhadas…
      state.initialRot = range(COUNT).map(() => randInt(0, 5)); // …e giradas ao acaso
      screen.dataset.op = op;
      ui.mode.textContent = TRI_OPS[op].name;
      buildBoard();
      restart();
    }

    function restart() {
      cancelDrag();
      state.place = Array(COUNT).fill(null);
      state.slotOf = Array(COUNT).fill(null);
      state.rot = state.initialRot.slice();
      state.selected = null;
      state.hintPiece = null;
      state.hintSlot = null;
      state.hintsUsed = 0;
      state.solved = false;
      ui.hints.textContent = '0';
      showBanner(false);
      ui.win.hidden = true;
      ui.trayArea.hidden = false;
      render();
    }

    function buildBoard() {
      const base = drawBoardBase(ui.board, geo, state.puzzle.borders, 'qt');
      setViewBox(ui.board, base.box, 22);
      base.slotEls.forEach((el, id) => {
        el.setAttribute('role', 'button');
        el.setAttribute('aria-label', `Encaixe ${id + 1}`);
      });
      layers = {
        slotEls: base.slotEls,
        pieces: svgEl('g', { class: 'pieces' }, ui.board),
        hint: svgEl('g', { class: 'hint-layer', 'aria-hidden': 'true' }, ui.board),
        drop: svgEl('g', { class: 'drop-layer', 'aria-hidden': 'true' }, ui.board),
      };
    }

    /* ---------- 6.3 Desenho do estado atual ---------- */
    const pieceName = (piece) => `Peça com ${state.puzzle.pieces[piece].labels.map((l) => l.text).join(', ')}`;

    function render() {
      const result = evaluate();
      const justSolved = result === 'ok' && !state.solved;
      if (justSolved) markSolved();
      renderPieces();
      renderTray();
      renderHint();
      renderStatus(result);
      updateControls();
      // Quem joga pelo teclado vai direto para "Jogar novamente".
      if (justSolved && (document.activeElement === document.body || ui.board.contains(document.activeElement))) {
        $('[data-action="qt-novamente"]', ui.win).focus({ preventScroll: true });
      }
    }

    function renderPieces() {
      const focused = document.activeElement?.closest?.('#qt-tabuleiro [data-piece]');
      const focusedPiece = focused ? Number(focused.dataset.piece) : null;
      layers.pieces.replaceChildren();
      geo.slots.forEach((slot) => {
        const piece = state.slotOf[slot.id];
        layers.slotEls[slot.id].setAttribute('tabindex', piece === null && !state.solved ? '0' : '-1');
        if (piece === null) return;
        const g = svgEl('g', {
          class: 'piece',
          'data-piece': piece,
          transform: `translate(${slot.cx.toFixed(2)} ${slot.cy.toFixed(2)})`,
          tabindex: state.solved ? '-1' : '0',
          role: 'button',
          'aria-label': pieceName(piece),
          'aria-pressed': String(state.selected === piece),
        }, layers.pieces);
        if (state.selected === piece) g.classList.add('is-selected');
        if (state.hintPiece === piece) g.classList.add('is-hint');
        drawPiece(g, state.puzzle.pieces[piece].labels, state.rot[piece]);
      });
      if (focusedPiece !== null && !state.solved) layers.pieces.querySelector(`[data-piece="${focusedPiece}"]`)?.focus();
    }

    function renderTray() {
      const focused = document.activeElement?.closest?.('.tray-piece');
      const focusedPiece = focused ? focused.dataset.piece : null;
      ui.tray.replaceChildren();
      const inTray = state.trayOrder.filter((piece) => state.place[piece] === null);
      for (const piece of inTray) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'tray-piece';
        button.dataset.piece = piece;
        button.setAttribute('aria-label', pieceName(piece));
        button.setAttribute('aria-pressed', String(state.selected === piece));
        if (state.selected === piece) button.classList.add('is-selected');
        if (state.hintPiece === piece) button.classList.add('is-hint');
        const svg = svgEl('svg', { viewBox: TRAY_VIEWBOX, class: 'tri-svg', 'aria-hidden': 'true', focusable: 'false' }, button);
        // centraliza a caixa do triângulo (para cima ou para baixo) na célula
        const shift = state.rot[piece] % 2 === 0 ? TRI.R_OUT / 4 : -TRI.R_OUT / 4;
        const holder = svgEl('g', { transform: `translate(0 ${shift.toFixed(2)})` }, svg);
        drawPiece(holder, state.puzzle.pieces[piece].labels, state.rot[piece]);
        ui.tray.appendChild(button);
      }
      ui.tray.classList.toggle('is-empty', inTray.length === 0);
      if (focusedPiece !== null) ui.tray.querySelector(`[data-piece="${focusedPiece}"]`)?.focus();
    }

    function renderHint() {
      layers.hint.replaceChildren();
      if (state.hintPiece === null || state.hintSlot === null) return;
      svgEl('polygon', { class: 'hint-slot', points: toPoints(geo.slots[state.hintSlot].verts) }, layers.hint);
    }

    function renderDrop(slot) {
      layers.drop.replaceChildren();
      if (slot === null) return;
      svgEl('polygon', { class: 'drop-target', points: toPoints(geo.slots[slot].verts) }, layers.drop);
    }

    let lastStatus = '';
    function renderStatus(result) {
      ui.board.classList.toggle('is-wrong', result === 'bad');
      ui.board.classList.toggle('is-solved', result === 'ok');
      let message;
      let tone = '';
      if (result === 'ok') {
        message = 'Todas as contas encontraram seus resultados!';
        tone = 'ok';
      } else if (result === 'bad') {
        message = 'Há encaixes incorretos. Mova, troque ou gire as peças para corrigir.';
        tone = 'bad';
      } else if (state.selected === null) {
        message = 'Arraste uma peça até o triângulo ou toque nela e depois num encaixe vazio.';
      } else if (state.place[state.selected] === null) {
        message = 'Toque num encaixe vazio para colocar a peça. Dois toques nela fazem girar.';
      } else {
        message = 'Toque num encaixe vazio para mover a peça, gire-a ou devolva-a à bandeja.';
      }
      if (message !== lastStatus) {
        ui.status.textContent = message;
        lastStatus = message;
      }
      ui.status.dataset.tone = tone;
    }

    function updateControls() {
      const active = state.selected !== null && !state.solved;
      ui.rotateLeft.disabled = !active;
      ui.rotateRight.disabled = !active;
      ui.giveBack.disabled = !(active && state.place[state.selected] !== null);
      ui.hint.disabled = state.solved;
    }

    let bannerTimer = 0;
    function showBanner(visible) {
      clearTimeout(bannerTimer);
      ui.banner.classList.remove('is-fading');
      ui.banner.hidden = !visible;
      if (visible) bannerTimer = setTimeout(() => ui.banner.classList.add('is-fading'), 2800);
    }

    function markSolved() {
      state.solved = true;
      state.selected = null;
      state.hintPiece = null;
      state.hintSlot = null;
      showBanner(true);
      ui.trayArea.hidden = true;
      ui.win.hidden = false;
      ui.winHints.textContent = String(state.hintsUsed);
      confetti();
      requestAnimationFrame(() => {
        const stacked = window.matchMedia('(max-width: 920px)').matches;
        ui.boardArea.scrollIntoView({ block: stacked ? 'start' : 'nearest', behavior: reducedMotion.matches ? 'auto' : 'smooth' });
      });
    }

    /* ---------- 6.4 Ações: selecionar, colocar, trocar, girar, devolver ---------- */
    function select(piece) {
      state.selected = piece;
      render();
    }

    /** Se a peça estiver virada para o lado errado do encaixe, gira 60°. */
    function fitRotation(piece, slot) {
      if ((state.rot[piece] % 2 === 0) === geo.slots[slot].up) return false;
      state.rot[piece] = (state.rot[piece] + 1) % 6;
      return true;
    }

    /** Coloca a peça no encaixe. Se já houver outra peça lá, as duas trocam de lugar. */
    function moveToSlot(piece, slot) {
      if (state.solved) return;
      const from = state.place[piece];
      if (from === slot) {
        render();
        return;
      }
      const occupant = state.slotOf[slot];
      if (from !== null) state.slotOf[from] = null;
      if (occupant !== null) {
        if (from !== null) {
          state.slotOf[from] = occupant;
          state.place[occupant] = from;
          fitRotation(occupant, from);
        } else {
          state.place[occupant] = null;   // a peça que estava lá volta para a bandeja
        }
      }
      state.slotOf[slot] = piece;
      state.place[piece] = slot;
      const turned = fitRotation(piece, slot);
      state.selected = piece;
      afterChange(turned ? { piece, from: -60 } : null);
    }

    function moveToTray(piece) {
      if (state.solved || piece === null || state.place[piece] === null) return;
      state.slotOf[state.place[piece]] = null;
      state.place[piece] = null;
      afterChange(null);
    }

    /** Gira 60° na bandeja; no tabuleiro gira 120° para continuar encaixada. */
    function rotate(piece, direction) {
      if (piece === null || state.solved) return;
      const step = state.place[piece] !== null ? 2 : 1;
      state.rot[piece] = (state.rot[piece] + direction * step + 6) % 6;
      state.selected = piece;
      afterChange({ piece, from: -direction * step * 60 });
    }

    function afterChange(animation) {
      if (state.hintPiece !== null) {
        if (isPieceCorrect(state.hintPiece)) {
          state.hintPiece = null;
          state.hintSlot = null;
          toast('Isso! A peça está no lugar certo.', 2200);
        } else {
          const target = findTarget(state.hintPiece);
          state.hintSlot = target ? target.slot : null;
        }
      }
      render();
      if (animation) {
        $$(`[data-piece="${animation.piece}"] .piece-body`, screen).forEach((body) => tweenRotate(body, animation.from));
      }
    }

    /** Dica "Onde vai a peça?": a peça e o encaixe dela piscam juntos. */
    function giveHint() {
      if (state.solved) return;
      const options = range(COUNT)
        .filter((piece) => !isPieceCorrect(piece))
        .map((piece) => ({ piece, target: findTarget(piece) }))
        .filter((option) => option.target);
      if (!options.length) return;
      // Prefere peças cujo encaixe está livre (ou que só precisam girar).
      const easy = options.filter((o) => state.slotOf[o.target.slot] === null || state.slotOf[o.target.slot] === o.piece);
      const choice = pick(easy.length ? easy : options);
      state.hintPiece = choice.piece;
      state.hintSlot = choice.target.slot;
      state.selected = choice.piece;
      state.hintsUsed += 1;
      ui.hints.textContent = String(state.hintsUsed);
      render();

      const occupant = state.slotOf[choice.target.slot];
      if (state.place[choice.piece] === choice.target.slot) {
        toast('Esta peça já está no encaixe certo. Gire-a até cada conta encostar no seu resultado.');
      } else if (occupant !== null) {
        toast('A peça que pisca vai no encaixe que pisca. Toque no encaixe (ou arraste a peça até lá) e as duas trocam de lugar.');
      } else {
        toast('A peça que pisca vai no encaixe que pisca.');
      }
      const trayButton = ui.tray.querySelector(`[data-piece="${choice.piece}"]`);
      if (trayButton) {
        trayButton.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: reducedMotion.matches ? 'auto' : 'smooth' });
      }
    }

    /* ---------- 6.5 Toque, clique e arraste (mouse e tela de toque) ---------- */
    function handleTap(piece) {
      // Com a peça da dica selecionada, tocar no encaixe que pisca (ocupado) faz a troca.
      if (state.hintPiece !== null && state.selected === state.hintPiece &&
          piece !== state.hintPiece && state.place[piece] === state.hintSlot) {
        moveToSlot(state.hintPiece, state.hintSlot);
        return;
      }
      const now = performance.now();
      if (lastTap.piece === piece && now - lastTap.time < 400) {
        lastTap = { piece: null, time: 0 };
        rotate(piece, 1);              // toque duplo / clique duplo: gira
        return;
      }
      lastTap = { piece, time: now };
      select(piece);
    }

    function onPointerDown(event) {
      lastPointerType = event.pointerType || 'mouse';
      if (state.solved || drag) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      const el = event.target.closest('[data-piece]');
      if (!el) return;
      if (event.pointerType === 'mouse') event.preventDefault(); // evita selecionar texto
      drag = {
        piece: Number(el.dataset.piece),
        el,
        id: event.pointerId,
        x0: event.clientX,
        y0: event.clientY,
        x: event.clientX,
        y: event.clientY,
        started: false,
        target: null,
        overTray: false,
      };
      window.addEventListener('pointermove', onPointerMove, { passive: false });
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerCancel);
    }

    function onPointerMove(event) {
      if (!drag || event.pointerId !== drag.id) return;
      drag.x = event.clientX;
      drag.y = event.clientY;
      if (!drag.started) {
        if (Math.hypot(drag.x - drag.x0, drag.y - drag.y0) < 6) return;
        beginDrag();
      }
      event.preventDefault();
      positionGhost();
      autoScroll();
    }

    function onPointerUp(event) {
      if (!drag || event.pointerId !== drag.id) return;
      const current = drag;
      stopListening();
      if (current.started) {
        finishDrag(current);
        suppressClick = true;              // o "click" que vem depois do arraste é ignorado
        setTimeout(() => { suppressClick = false; }, 0);
      } else {
        handleTap(current.piece);
      }
    }

    function onPointerCancel(event) {
      if (!drag || event.pointerId !== drag.id) return;
      const current = drag;
      stopListening();
      if (current.started) {
        cleanupGhost(current);
        render();
      }
    }

    function stopListening() {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      cancelAnimationFrame(scrollFrame);
      drag = null;
    }

    function boardScale() {
      const m = ui.board.getScreenCTM();
      return m ? Math.hypot(m.a, m.b) : 1;
    }

    function toBoard(x, y) {
      const m = ui.board.getScreenCTM();
      if (!m) return { x: Infinity, y: Infinity };
      const p = new DOMPoint(x, y).matrixTransform(m.inverse());
      return { x: p.x, y: p.y };
    }

    function beginDrag() {
      const d = drag;
      d.started = true;
      const body = d.el.querySelector('.piece-body');
      const m = body.getScreenCTM();                 // (0, 0) da peça = centro dela na tela
      const scale = boardScale();
      const ratio = scale / Math.hypot(m.a, m.b);
      d.dx = (d.x0 - m.e) * ratio;                  // onde o dedo "pegou" a peça
      d.dy = (d.y0 - m.f) * ratio;
      const half = TRI.R_OUT + 10;
      const size = 2 * half * scale;
      const ghost = document.createElement('div');
      ghost.className = 'drag-ghost';
      const svg = svgEl('svg', { viewBox: `${-half} ${-half} ${2 * half} ${2 * half}`, width: size, height: size, class: 'tri-svg' }, ghost);
      const g = svgEl('g', { class: 'piece is-selected' }, svg);
      drawPiece(g, state.puzzle.pieces[d.piece].labels, state.rot[d.piece]);
      screen.appendChild(ghost);                    // dentro da tela, herda as cores da operação
      d.ghost = ghost;
      d.half = size / 2;
      d.el.classList.add('is-lifted');
      document.body.classList.add('is-dragging');
      state.selected = d.piece;
      updateControls();
    }

    function positionGhost() {
      const d = drag;
      const cx = d.x - d.dx;
      const cy = d.y - d.dy;
      d.ghost.style.transform = `translate(${(cx - d.half).toFixed(1)}px, ${(cy - d.half).toFixed(1)}px)`;
      // Encaixe mais próximo do centro da peça
      const p = toBoard(cx, cy);
      let best = null;
      let bestDistance = Infinity;
      for (const slot of geo.slots) {
        const distance = Math.hypot(slot.cx - p.x, slot.cy - p.y);
        if (distance < bestDistance) {
          bestDistance = distance;
          best = slot;
        }
      }
      d.target = best && bestDistance < TRI.S * 0.42 ? best.id : null;
      const rect = ui.trayArea.getBoundingClientRect();
      d.overTray = d.target === null && d.x >= rect.left && d.x <= rect.right && d.y >= rect.top && d.y <= rect.bottom;
      renderDrop(d.target);
      ui.trayArea.classList.toggle('is-drop', d.overTray && state.place[d.piece] !== null);
    }

    /** Rola a página quando a peça chega perto da borda de cima ou de baixo. */
    function autoScroll() {
      cancelAnimationFrame(scrollFrame);
      if (!drag || !drag.started) return;
      const edge = 70;
      let speed = 0;
      if (drag.y < edge) speed = -Math.ceil((edge - drag.y) / 4);
      else if (drag.y > window.innerHeight - edge) speed = Math.ceil((drag.y - (window.innerHeight - edge)) / 4);
      if (!speed) return;
      const step = () => {
        if (!drag || !drag.started) return;
        window.scrollBy(0, speed);
        positionGhost();
        scrollFrame = requestAnimationFrame(step);
      };
      scrollFrame = requestAnimationFrame(step);
    }

    function cleanupGhost(d) {
      d.ghost?.remove();
      d.el?.classList.remove('is-lifted');
      document.body.classList.remove('is-dragging');
      ui.trayArea.classList.remove('is-drop');
      if (layers) renderDrop(null);
    }

    function finishDrag(d) {
      cleanupGhost(d);
      if (d.target !== null) moveToSlot(d.piece, d.target);
      else if (d.overTray) moveToTray(d.piece);
      else render();                                // solto fora: volta para onde estava
    }

    function cancelDrag() {
      if (!drag) return;
      const current = drag;
      stopListening();
      if (current.started) cleanupGhost(current);
    }

    ui.board.addEventListener('pointerdown', onPointerDown);
    ui.tray.addEventListener('pointerdown', onPointerDown);

    // No celular, encostar numa peça do tabuleiro não deve rolar a página.
    ui.board.addEventListener('touchstart', (event) => {
      if (event.target.closest('[data-piece]')) event.preventDefault();
    }, { passive: false });

    // Clique direito numa peça: gira (sem abrir o menu do navegador).
    function onContextMenu(event) {
      const el = event.target.closest('[data-piece]');
      if (!el) return;
      event.preventDefault();
      if (state.solved || lastPointerType !== 'mouse') return;
      rotate(Number(el.dataset.piece), 1);
    }
    ui.board.addEventListener('contextmenu', onContextMenu);
    ui.tray.addEventListener('contextmenu', onContextMenu);

    // Toque num encaixe vazio coloca a peça selecionada; fora dos encaixes, desmarca.
    ui.board.addEventListener('click', (event) => {
      if (suppressClick || state.solved) return;
      if (event.target.closest('[data-piece]')) return;
      const slotEl = event.target.closest('[data-slot]');
      if (slotEl) {
        const slot = Number(slotEl.dataset.slot);
        if (state.selected !== null && state.slotOf[slot] === null) moveToSlot(state.selected, slot);
        return;
      }
      if (state.selected !== null) select(null);
    });

    // Enter/Espaço numa peça da bandeja (teclado) seleciona.
    ui.tray.addEventListener('click', (event) => {
      const button = event.target.closest('.tray-piece');
      if (button && event.detail === 0) select(Number(button.dataset.piece));
    });

    // Toque na área vazia da bandeja devolve a peça selecionada do tabuleiro.
    ui.trayArea.addEventListener('click', (event) => {
      if (suppressClick || event.target.closest('.tray-piece')) return;
      if (state.selected !== null && state.place[state.selected] !== null) moveToTray(state.selected);
    });

    // Teclado no tabuleiro: Enter/Espaço seleciona a peça ou coloca no encaixe.
    ui.board.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const pieceEl = event.target.closest('[data-piece]');
      const slotEl = event.target.closest('[data-slot]');
      if (!pieceEl && !slotEl) return;
      event.preventDefault();
      if (pieceEl) select(Number(pieceEl.dataset.piece));
      else if (state.selected !== null) moveToSlot(state.selected, Number(slotEl.dataset.slot));
    });

    // Atalhos: R gira (Shift+R para o outro lado), Esc desmarca, Delete devolve.
    document.addEventListener('keydown', (event) => {
      if (document.body.dataset.screen !== 'tri-game' || state.solved || $('dialog[open]')) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.code === 'KeyR' && state.selected !== null) {
        event.preventDefault();
        rotate(state.selected, event.shiftKey ? -1 : 1);
      } else if (event.key === 'Escape' && state.selected !== null) {
        select(null);
      } else if ((event.key === 'Delete' || event.key === 'Backspace') && state.selected !== null && state.place[state.selected] !== null) {
        event.preventDefault();
        moveToTray(state.selected);
      }
    });

    ui.rotateLeft.addEventListener('click', () => rotate(state.selected, -1));
    ui.rotateRight.addEventListener('click', () => rotate(state.selected, 1));
    ui.giveBack.addEventListener('click', () => moveToTray(state.selected));
    ui.hint.addEventListener('click', giveHint);
    ui.restart.addEventListener('click', () => {
      restart();
      toast('Todas as peças voltaram para a bandeja.');
    });
    document.addEventListener('click', (event) => {
      if (event.target.closest('[data-action="qt-novamente"]')) {
        start(state.op);
        window.scrollTo(0, 0);
      }
    });

    return { start, cancelDrag };
  })();

  /* ===================================================================
     7. ILUSTRAÇÕES
     =================================================================== */

  /** Cartão da tela inicial: um tabuleiro pequeno montado e uma peça solta. */
  function drawTriCardArt() {
    const root = $('#arte-triangulo');
    if (!root) return;
    const geo = buildTriGeometry(3);
    const puzzle = createTriPuzzle(geo, 'multiplicacao', seededRandom(2026));
    const base = drawBoardBase(root, geo, puzzle.borders, 'cartao');
    const looseSlot = 8; // canto de baixo, à direita

    const shadow = svgEl('filter', { id: 'cartao-sombra', x: '-40%', y: '-40%', width: '180%', height: '180%' }, $('defs', root));
    svgEl('feDropShadow', { dx: 0, dy: 8, stdDeviation: 6, 'flood-color': '#000', 'flood-opacity': 0.3 }, shadow);

    const layer = svgEl('g', { class: 'pieces' }, root);
    geo.slots.forEach((slot) => {
      if (slot.id === looseSlot) return;
      const g = svgEl('g', { class: 'piece', transform: `translate(${slot.cx.toFixed(2)} ${slot.cy.toFixed(2)})` }, layer);
      drawPiece(g, puzzle.pieces[slot.id].labels, puzzle.pieces[slot.id].solRot);
    });
    const slot = geo.slots[looseSlot];
    const lx = slot.cx + 108;
    const ly = slot.cy + 30;
    const loose = svgEl('g', {
      class: 'piece',
      filter: 'url(#cartao-sombra)',
      transform: `translate(${lx.toFixed(2)} ${ly.toFixed(2)}) rotate(-14)`,
    }, root);
    drawPiece(loose, puzzle.pieces[looseSlot].labels, puzzle.pieces[looseSlot].solRot);

    // Enquadramento quadrado (o cartão é quadrado) que inclui a peça solta.
    const { box } = base;
    const minX = Math.min(box.x, lx - TRI.R_OUT);
    const maxX = Math.max(box.x + box.w, lx + TRI.R_OUT);
    const minY = Math.min(box.y, ly - TRI.R_OUT);
    const maxY = Math.max(box.y + box.h, ly + TRI.R_OUT);
    const size = Math.max(maxX - minX, maxY - minY) + 44;
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    root.setAttribute('viewBox', `${(cx - size / 2).toFixed(1)} ${(cy - size / 2).toFixed(1)} ${size.toFixed(1)} ${size.toFixed(1)}`);
  }

  /** "Aprenda a jogar!": exemplo pequeno (2 fileiras) com as ligações destacadas. */
  function drawTriHelp() {
    const root = $('#ajuda-qt-tabuleiro');
    if (!root) return;
    const geo = buildTriGeometry(2);
    const L = (text, kind, value) => ({ text, kind, value });
    const slotLabels = [
      { 90: L('3×7', 'expr', 21), 210: L('2×6', 'expr', 12), 330: L('3×5', 'expr', 15) },
      { 90: L('7×2', 'expr', 14), 210: L('2×9', 'expr', 18), 330: L('24', 'num', 24) },
      { 270: L('21', 'num', 21), 150: L('6×4', 'expr', 24), 30: L('4×5', 'expr', 20) },
      { 90: L('5×6', 'expr', 30), 210: L('20', 'num', 20), 330: L('4×4', 'expr', 16) },
    ];
    const borders = geo.border.map((edge) => {
      const value = slotLabels[edge.slot][edge.dir].value;
      return { ...edge, value, text: String(value) };
    });
    const base = drawBoardBase(root, geo, borders, 'ajuda');
    const layer = svgEl('g', { class: 'pieces' }, root);
    geo.slots.forEach((slot) => {
      const rot = slot.up ? 0 : 3;
      const labels = BASE_DIRS.map((d) => slotLabels[slot.id][(d + 60 * rot) % 360]);
      const g = svgEl('g', { class: 'piece', transform: `translate(${slot.cx.toFixed(2)} ${slot.cy.toFixed(2)})` }, layer);
      drawPiece(g, labels, rot);
    });
    // Destaques verdes: 3×7 ↔ 21 (entre peças) e 2×6 ↔ 12 (com a borda)
    for (const [slotId, dir] of [[0, 90], [0, 210]]) {
      const [[x1, y1], [x2, y2]] = edgeEnds(geo.slots[slotId], dir);
      const shrink = 0.18;
      svgEl('line', {
        class: 'help-edge',
        x1: (x1 + (x2 - x1) * shrink).toFixed(2),
        y1: (y1 + (y2 - y1) * shrink).toFixed(2),
        x2: (x2 - (x2 - x1) * shrink).toFixed(2),
        y2: (y2 - (y2 - y1) * shrink).toFixed(2),
      }, root);
    }
    setViewBox(root, base.box, 10);
  }

  /** "Aprenda a jogar!": a mesma peça antes e depois de girar 60°. */
  function drawRotateHelp() {
    const root = $('#ajuda-qt-giro');
    if (!root) return;
    const L = (text, kind, value) => ({ text, kind, value });
    const labels = [L('21', 'num', 21), L('6×4', 'expr', 24), L('15', 'num', 15)];
    const left = svgEl('g', { class: 'piece', transform: 'translate(-105 8)' }, root);
    drawPiece(left, labels, 0);
    const right = svgEl('g', { class: 'piece', transform: 'translate(105 -8)' }, root);
    drawPiece(right, labels, 1);
    svgEl('path', { class: 'help-arrow', d: 'M-34 -14 Q0 -50 30 -14' }, root);
    svgEl('path', { class: 'help-arrow-head', d: 'M40 -2 L22 -10 L36 -24 Z' }, root);
    const angle = svgEl('text', { class: 'help-angle', x: 0, y: 22 }, root);
    angle.textContent = '60°';
    root.setAttribute('viewBox', '-175 -78 350 156');
  }

  /* ===================================================================
     8. NAVEGAÇÃO ENTRE TELAS (rotas com #) E INICIALIZAÇÃO
     -------------------------------------------------------------------
     #/                                   → tela inicial
     #/quadrado-magico                    → modos 3x3, 4x4, 5x5
     #/quadrado-magico/4x4                → partida
     #/quebra-cabeca-triangular           → modos (operações)
     #/quebra-cabeca-triangular/divisao   → partida
     O "#" mantém tudo funcionando no GitHub Pages (sem servidor) e faz o
     botão "voltar" do navegador e do celular funcionar.
     =================================================================== */
  const ROUTE_MS = 'quadrado-magico';
  const ROUTE_TRI = 'quebra-cabeca-triangular';
  const MS_SIZES = { '3x3': 3, '4x4': 4, '5x5': 5 };

  function showScreen(name, moveFocus) {
    $$('.screen').forEach((screen) => {
      screen.hidden = screen.dataset.screen !== name;
    });
    document.body.dataset.screen = name;
    window.scrollTo(0, 0);
    if (moveFocus) $(`.screen[data-screen="${name}"] [data-autofocus]`)?.focus({ preventScroll: true });
  }

  let firstRoute = true;
  function router() {
    closeDialogs();
    TriPuzzle.cancelDrag();
    $('#aviso').classList.remove('is-visible');
    const [game, mode] = location.hash.replace(/^#\/?/, '').split('/');
    const has = (table, key) => Object.prototype.hasOwnProperty.call(table, key);
    const moveFocus = !firstRoute;
    firstRoute = false;

    if (game === ROUTE_MS) {
      Carousel.show(0, false);
      if (has(MS_SIZES, mode)) {
        showScreen('ms-game', moveFocus);
        MagicSquare.start(MS_SIZES[mode]);
      } else {
        showScreen('ms-menu', moveFocus);
      }
    } else if (game === ROUTE_TRI) {
      Carousel.show(1, false);
      if (has(TRI_OPS, mode)) {
        showScreen('tri-game', moveFocus);
        TriPuzzle.start(mode);
      } else {
        showScreen('tri-menu', moveFocus);
      }
    } else {
      showScreen('home', moveFocus);
    }
  }

  drawTriCardArt();
  drawTriHelp();
  drawRotateHelp();
  window.addEventListener('hashchange', router);
  router();
})();
