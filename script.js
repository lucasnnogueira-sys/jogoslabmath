/* =====================================================================
   JOGOS MATEMÁTICOS — script.js
   ---------------------------------------------------------------------
   Portal com quatro jogos educativos, feito só com HTML, CSS e JavaScript
   puro (sem bibliotecas e sem etapa de build). Funciona no GitHub Pages,
   inclusive em subpastas, porque usa apenas caminhos relativos e rotas
   com "#". Também funciona sem internet depois da primeira visita
   (service worker em sw.js) e pode ser instalado como aplicativo.

   Sumário
     1. Utilitários (sorteio, SVG, tempo, avisos, confete)
     2. Armazenamento no navegador: recordes, partidas salvas, desafios
     3. Tema claro/escuro e instalação do aplicativo
     4. Janelas (modais)
     5. Tela inicial: carrossel e desafio do dia
     6. Cronômetro e comemoração (comuns a todos os jogos)
     7. Jogo 1: Quadrado mágico
     8. Geometria e desenho do Quebra-cabeça triangular
     9. Jogo 2: Quebra-cabeça triangular
    10. Jogo 3: Pirâmide de números
    11. Jogo 4: Dominó de frações
    12. Ilustrações
    13. Menus, navegação (rotas com #) e inicialização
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
  const range = (n) => Array.from({ length: n }, (_, i) => i);
  const has = (table, key) => Object.prototype.hasOwnProperty.call(table, key);

  /**
   * Sorteio com semente (mulberry32): a mesma semente gera sempre a mesma
   * sequência de números, em qualquer aparelho. É isso que faz o desafio
   * do dia ser igual para todo mundo.
   */
  function seededRandom(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** Ferramentas de sorteio a partir de uma fonte de números (com ou sem semente). */
  function makeRng(rnd = Math.random) {
    return {
      rnd,
      int: (min, max) => Math.floor(rnd() * (max - min + 1)) + min,
      pick: (list) => list[Math.floor(rnd() * list.length)],
      chance: (p = 0.5) => rnd() < p,
      shuffle(list) {                       // Fisher–Yates
        for (let i = list.length - 1; i > 0; i--) {
          const j = Math.floor(rnd() * (i + 1));
          [list[i], list[j]] = [list[j], list[i]];
        }
        return list;
      },
    };
  }
  const R = makeRng();                      // sorteio comum (Math.random)

  /** Cria um elemento SVG com atributos e, se informado, coloca dentro do pai. */
  function svgEl(tag, attrs = {}, parent = null) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [name, value] of Object.entries(attrs)) {
      if (value !== null && value !== undefined) el.setAttribute(name, value);
    }
    if (parent) parent.appendChild(el);
    return el;
  }

  /** Cria um elemento HTML com classe e texto opcionais. */
  function htmlEl(tag, className = '', text = '') {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== '') el.textContent = text;
    return el;
  }

  /** [[x, y], ...] → "x,y x,y ..." (formato do atributo points). */
  const toPoints = (points) => points.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ');

  /** 83 456 ms → "01:23" (ou "1:02:03" acima de uma hora). */
  function formatTime(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const two = (v) => String(v).padStart(2, '0');
    return h ? `${h}:${two(m)}:${two(s)}` : `${two(m)}:${two(s)}`;
  }

  /** Data local no formato AAAA-MM-DD. */
  function dateKey(date = new Date()) {
    const two = (v) => String(v).padStart(2, '0');
    return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
  }

  /** Mantém só dígitos (até 3) e tira zeros à esquerda. */
  const onlyDigits = (text) => text.replace(/\D+/g, '').replace(/^0+(?=\d)/, '').slice(0, 3);

  /* ---------- Aviso rápido no rodapé (toast) ---------- */
  let toastTimer = 0;
  function toast(message, ms = 3200) {
    const el = $('#aviso');
    el.textContent = message;
    el.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-visible'), ms);
  }
  const hideToast = () => $('#aviso').classList.remove('is-visible');

  /* ---------- Confete de comemoração ---------- */
  function confetti() {
    if (reducedMotion.matches) return;
    const layer = htmlEl('div', 'confetti');
    layer.setAttribute('aria-hidden', 'true');
    const colors = ['#ff3a3a', '#f2b807', '#2f6fe4', '#8a4de0', '#f2782a', '#18a148', '#0f9f8f'];
    for (let i = 0; i < 80; i++) {
      const bit = htmlEl('i');
      bit.style.left = `${Math.random() * 100}%`;
      bit.style.background = R.pick(colors);
      bit.style.setProperty('--dx', `${R.int(-140, 140)}px`);
      bit.style.setProperty('--spin', `${R.int(-900, 900)}deg`);
      bit.style.animationDelay = `${(Math.random() * 0.6).toFixed(2)}s`;
      bit.style.animationDuration = `${(2 + Math.random() * 1.6).toFixed(2)}s`;
      layer.appendChild(bit);
    }
    document.body.appendChild(layer);
    setTimeout(() => layer.remove(), 4800);
  }

  /* ===================================================================
     2. ARMAZENAMENTO NO NAVEGADOR (localStorage)
     Tudo fica só neste aparelho. Se o navegador bloquear o armazenamento
     (modo anônimo, por exemplo), os jogos funcionam do mesmo jeito.
     =================================================================== */
  const Store = {
    get(key, fallback = null) {
      try {
        const raw = localStorage.getItem(`jm:${key}`);
        return raw === null ? fallback : JSON.parse(raw);
      } catch (e) {
        return fallback;
      }
    },
    set(key, value) {
      try { localStorage.setItem(`jm:${key}`, JSON.stringify(value)); } catch (e) { /* sem espaço ou bloqueado */ }
    },
    remove(key) {
      try { localStorage.removeItem(`jm:${key}`); } catch (e) { /* ignorado */ }
    },
  };

  /** Recordes: menor tempo de cada modo. */
  const Records = {
    all: () => Store.get('recordes', {}),
    best(key) {
      return this.all()[key] || null;
    },
    /** Registra uma vitória; devolve se foi recorde e qual era o anterior. */
    submit(key, ms, hints) {
      const all = this.all();
      const previous = all[key] || null;
      const isNew = !previous || ms < previous.ms;
      if (isNew) {
        all[key] = { ms: Math.round(ms), hints, date: dateKey() };
        Store.set('recordes', all);
      }
      return { isNew, previous };
    },
  };

  /** Partidas em andamento (uma por modo), para continuar depois. */
  const Saves = {
    get: (key) => Store.get(`partida:${key}`),
    set: (key, data) => Store.set(`partida:${key}`, data),
    remove: (key) => Store.remove(`partida:${key}`),
  };

  /* ===================================================================
     3. TEMA CLARO/ESCURO E INSTALAÇÃO DO APLICATIVO
     =================================================================== */
  const Theme = (() => {
    const root = document.documentElement;
    const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
    const stored = () => {
      try { return localStorage.getItem('jm:tema'); } catch (e) { return null; }
    };

    function apply(dark) {
      root.dataset.theme = dark ? 'dark' : 'light';
      $('#cor-tema')?.setAttribute('content', dark ? '#11151d' : '#ffffff');
      $$('.theme-toggle').forEach((button) => {
        button.setAttribute('aria-label', dark ? 'Ativar modo claro' : 'Ativar modo escuro');
        button.title = dark ? 'Modo claro' : 'Modo escuro';
      });
    }

    document.addEventListener('click', (event) => {
      if (!event.target.closest('.theme-toggle')) return;
      const dark = root.dataset.theme !== 'dark';
      try { localStorage.setItem('jm:tema', dark ? 'escuro' : 'claro'); } catch (e) { /* ignorado */ }
      apply(dark);
    });

    // Sem escolha guardada, acompanha o tema do aparelho.
    systemDark.addEventListener?.('change', (event) => {
      if (!stored()) apply(event.matches);
    });

    apply(root.dataset.theme === 'dark');
    return { apply };
  })();

  const Install = (() => {
    const button = $('#btn-instalar');
    let deferredPrompt = null;
    const standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    const iOS = /iphone|ipad|ipod/i.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

    // Android/Chrome/Edge: o navegador avisa que o site pode ser instalado.
    window.addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      deferredPrompt = event;
      button.hidden = false;
    });

    window.addEventListener('appinstalled', () => {
      button.hidden = true;
      toast('Pronto! Os jogos estão instalados no aparelho.');
    });

    // iPhone/iPad: não existe o aviso automático; mostramos como fazer.
    if (iOS && !standalone) button.hidden = false;

    button.addEventListener('click', async () => {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        await deferredPrompt.userChoice.catch(() => null);
        deferredPrompt = null;
        button.hidden = true;
      } else {
        toast('No iPhone ou iPad: toque em Compartilhar e depois em "Adicionar à Tela de Início".', 6000);
      }
    });

    // Service worker: guarda os arquivos para abrir sem internet.
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(() => { /* sem modo offline */ });
      });
    }
    return {};
  })();

  /* ===================================================================
     4. JANELAS (MODAIS)
     Usa o elemento <dialog>: Esc fecha e o foco fica preso dentro dela.
     =================================================================== */
  function openDialog(id) {
    const dialog = document.getElementById(id);
    if (dialog && !dialog.open) dialog.showModal();
  }

  function closeDialogs() {
    $$('dialog[open]').forEach((dialog) => dialog.close());
  }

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
     5. TELA INICIAL: CARROSSEL E DESAFIO DO DIA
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
        slide.inert = !active;                       // o cartão escondido não recebe foco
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

    document.addEventListener('keydown', (event) => {
      if (document.body.dataset.screen !== 'home' || $('dialog[open]')) return;
      if (event.target.closest?.('input')) return;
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

  /* ---------- Desafio do dia ----------
     A data vira uma semente. A partir dela, escolhemos o jogo (um por dia,
     em rodízio), o modo e a própria partida. Como o sorteio com semente é
     igual em qualquer aparelho, todo mundo recebe o mesmo desafio no dia. */
  const LEVELS = { facil: 'Fácil', medio: 'Médio', dificil: 'Difícil' };
  const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

  const Daily = {
    info(date = new Date()) {
      const key = dateKey(date);
      const [y, m, d] = key.split('-').map(Number);
      const seed = y * 10000 + m * 100 + d;
      const r = makeRng(seededRandom(seed * 7919 + 17));
      const dayNumber = Math.floor(Date.UTC(y, m - 1, d) / 86400000);
      const game = ['ms', 'tri', 'pyr', 'dom'][dayNumber % 4];
      let mode;
      let label;
      if (game === 'ms') {
        mode = { size: r.pick([3, 4, 5]), level: r.pick(['facil', 'medio', 'dificil']) };
        label = `Quadrado mágico ${mode.size}x${mode.size}, ${LEVELS[mode.level].toLowerCase()}`;
      } else if (game === 'tri') {
        mode = { op: r.pick(Object.keys(TRI_OPS)) };
        label = `Quebra-cabeça triangular: ${TRI_OPS[mode.op].name.toLowerCase()}`;
      } else if (game === 'pyr') {
        mode = { rows: r.pick([4, 5, 6]) };
        label = `Pirâmide de números com ${mode.rows} andares`;
      } else {
        mode = { mode: r.pick(Object.keys(DOM_MODES)) };
        label = `Dominó de frações: ${DOM_MODES[mode.mode].name.toLowerCase()}`;
      }
      return { key, seed: seed * 104729 + 7, game, mode, label, day: d, month: MONTHS[m - 1] };
    },
    results: () => Store.get('desafios', {}),
    result(key) {
      return this.results()[key] || null;
    },
    complete(key, ms, hints) {
      const all = this.results();
      if (!all[key] || ms < all[key].ms) all[key] = { ms: Math.round(ms), hints };
      Store.set('desafios', all);
    },
    /** Dias seguidos com desafio concluído (contando até hoje ou ontem). */
    streak() {
      const all = this.results();
      const day = new Date();
      if (!all[dateKey(day)]) day.setDate(day.getDate() - 1);
      let count = 0;
      while (all[dateKey(day)]) {
        count += 1;
        day.setDate(day.getDate() - 1);
      }
      return count;
    },
  };

  const Home = {
    refresh() {
      const info = Daily.info();
      const result = Daily.result(info.key);
      const saved = Saves.get(`daily:${info.key}`);
      $('#desafio-dia').textContent = info.day;
      $('#desafio-mes').textContent = info.month;
      $('#desafio-descricao').textContent = info.label;
      const streak = Daily.streak();
      let status = '';
      if (result) status = `Concluído em ${formatTime(result.ms)}.`;
      if (streak >= 2) status += `${status ? ' ' : ''}Sequência: ${streak} dias seguidos.`;
      $('#desafio-status').textContent = status;
      $('#desafio-botao').textContent = result ? 'Jogar de novo' : saved ? 'Continuar o desafio' : 'Jogar o desafio';
      $('.daily').classList.toggle('is-done', !!result);
    },
  };

  /* ===================================================================
     6. CRONÔMETRO E COMEMORAÇÃO (comuns a todos os jogos)
     =================================================================== */
  function createClock(display) {
    let base = 0;          // tempo acumulado (ms)
    let since = null;      // quando começou a contar de novo
    let timer = 0;
    const value = () => base + (since === null ? 0 : performance.now() - since);
    const paint = () => { display.textContent = formatTime(value()); };
    return {
      reset(ms = 0) {
        base = ms;
        since = null;
        clearInterval(timer);
        paint();
      },
      run() {
        if (since !== null) return;
        since = performance.now();
        clearInterval(timer);
        timer = setInterval(paint, 500);
        paint();
      },
      stop() {
        if (since !== null) {
          base += performance.now() - since;
          since = null;
        }
        clearInterval(timer);
        paint();
      },
      get ms() {
        return value();
      },
    };
  }

  /** Prepara a barra do jogo: etiqueta do desafio, botão voltar e recorde. */
  function setupGameScreen(screen, { daily, menuHash, recordKey }) {
    $$('[data-daily-tag]', screen).forEach((tag) => { tag.hidden = !daily; });
    const back = $('[data-back]', screen);
    back.href = daily ? '#/' : menuHash;
    back.lastChild.textContent = daily ? ' Início' : ' Modos';
    showBest(screen, recordKey, daily);
  }

  function showBest(screen, recordKey, daily) {
    const best = daily ? Daily.result(daily.key) : Records.best(recordKey);
    $('[data-best]', screen).textContent = best ? formatTime(best.ms) : 'ainda não tem';
  }

  /**
   * Registra a vitória (recorde e desafio do dia), escreve o resumo e,
   * se pedido, abre a janela de vitória.
   */
  function celebrate({ screen, recordKey, daily, ms, hints, summary, dialog }) {
    const { isNew, previous } = daily
      ? (() => {
        const before = Daily.result(daily.key);
        Daily.complete(daily.key, ms, hints);
        return { isNew: !before || ms < before.ms, previous: before };
      })()
      : Records.submit(recordKey, ms, hints);
    const recordText = isNew ? (previous ? 'Novo recorde!' : 'Primeiro recorde registrado!') : '';

    summary.replaceChildren(`Tempo: ${formatTime(ms)}. Dicas usadas: ${hints}.`);
    if (recordText) summary.appendChild(htmlEl('span', 'is-record', recordText));
    if (daily) summary.appendChild(htmlEl('span', '', ' Desafio do dia concluído!'));
    showBest(screen, recordKey, daily);
    confetti();

    if (dialog) {
      $('#vitoria-texto').textContent = dialog.text;
      $('#vitoria-tempo').textContent = formatTime(ms);
      $('#vitoria-dicas').textContent = String(hints);
      $('#vitoria-recorde').hidden = !isNew;
      $('#vitoria-recorde').lastChild.textContent = ` ${recordText}`;
      $('#vitoria-extra-caixa').hidden = !dialog.extraLabel;
      $('#vitoria-extra-rotulo').textContent = dialog.extraLabel || '';
      $('#vitoria-extra').textContent = dialog.extraValue ?? '';
      setTimeout(() => {
        if (document.body.dataset.screen === screen.dataset.screen) openDialog('vitoria');
      }, reducedMotion.matches ? 0 : 700);
    }
  }

  /* ===================================================================
     7. JOGO 1: QUADRADO MÁGICO
     =================================================================== */
  const MagicSquare = (() => {
    /* ---------- 7.1 Construção de quadrados mágicos válidos ---------- */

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
    // resultado se ele for mesmo mágico.
    function latinOdd(n, r) {
      for (let attempt = 0; attempt < 400; attempt++) {
        const [a1, b1, c1, a2, b2, c2] = range(6).map(() => r.int(0, n - 1));
        const square = range(n).map((i) => range(n).map((j) =>
          n * ((a1 * i + b1 * j + c1) % n) + ((a2 * i + b2 * j + c2) % n) + 1));
        if (isMagic(square.flat(), n)) return square;
      }
      return siamese(n);
    }

    // Reorganiza o quadrado sem estragar a "mágica": a mesma troca simétrica
    // nas linhas e nas colunas (pares i ↔ n−1−i), às vezes espelhando as colunas
    // e às vezes trocando linhas por colunas. Inclui as 8 rotações e reflexões.
    function randomSymmetry(square, r) {
      const n = square.length;
      const half = Math.floor(n / 2);
      const order = r.shuffle(range(half));
      const p = Array(n);
      for (let k = 0; k < half; k++) {
        p[k] = r.chance() ? order[k] : n - 1 - order[k];
        p[n - 1 - k] = n - 1 - p[k];
      }
      if (n % 2 === 1) p[half] = half;
      const q = r.chance() ? p : p.map((x) => n - 1 - x);
      const out = range(n).map((i) => range(n).map((j) => square[p[i]][q[j]]));
      return r.chance() ? out : range(n).map((i) => range(n).map((j) => out[j][i]));
    }

    // Índices de cada "linha" que precisa somar o Número Mágico:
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

    function generateSquare(n, r) {
      let base;
      if (n === 4) {
        base = r.chance() ? doublyEven(4) : cyclicShift(PANDIAGONAL_4, r.int(0, 3), r.int(0, 3));
      } else {
        base = r.chance() ? siamese(n) : latinOdd(n, r);
      }
      const a = r.pick(LINEAR[n].a);
      const b = r.int(0, LINEAR[n].bMax);
      const values = randomSymmetry(base, r).flat().map((v) => a * v + b);
      if (isMagic(values, n)) return values;
      return (n === 4 ? doublyEven(4) : siamese(n)).flat(); // rede de segurança
    }

    /* ---------- 7.2 Escolha das pistas (casas fixas) e dificuldade ---------- */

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

    // Quantas casas ficam vazias em cada dificuldade. O "Difícil" é o máximo
    // que ainda garante uma única resposta (5, 7 e 10 casas).
    const BLANKS = {
      3: { facil: 3, medio: 4, dificil: 5 },
      4: { facil: 4, medio: 6, dificil: 7 },
      5: { facil: 6, medio: 8, dificil: 10 },
    };

    // Primeiro esvazia o máximo possível (desafio difícil); depois devolve
    // algumas pistas ao acaso até chegar na quantidade da dificuldade.
    // Pistas a mais nunca atrapalham: o desafio continua com resposta única.
    function chooseClues(n, level, r) {
      let best = null;
      for (let attempt = 0; attempt < 24; attempt++) {
        const known = Array(n * n).fill(true);
        for (const i of r.shuffle(range(n * n))) {
          known[i] = false;
          if (!solvableByLines(n, known)) known[i] = true;
        }
        const blanks = known.filter((k) => !k).length;
        if (!best || blanks > best.blanks) best = { known, blanks };
      }
      const known = best.known.slice();
      const empty = r.shuffle(range(n * n).filter((i) => !known[i]));
      const target = Math.min(BLANKS[n][level], empty.length);
      while (empty.length > target) known[empty.pop()] = true;
      return known; // true = casa fixa (pista)
    }

    /* ---------- 7.3 Estado da partida e interface ---------- */
    const screen = $('[data-screen="ms-game"]');
    const ui = {
      board: $('#qm-tabuleiro'),
      size: $('#qm-tamanho'),
      level: $('#qm-nivel'),
      magic: $('#qm-numero'),
      toggle: $('#qm-mostrar'),
      toggleText: $('#qm-mostrar-texto'),
      reveal: $('#qm-revelar'),
      hints: $('#qm-dicas'),
      restart: $('#qm-recomecar'),
      status: $('#qm-status'),
      done: $('#qm-concluido'),
    };
    const clock = createClock($('[data-clock]', screen));

    const state = {
      n: 3,
      level: 'medio',
      daily: null,       // informações do desafio do dia (ou null)
      key: '',           // chave do recorde e da partida salva
      solution: [],
      fixed: [],
      values: [],
      hinted: [],
      magic: 0,
      hintsUsed: 0,
      showMagic: false,
      autoShown: false,
      solved: false,
      lastKey: '',
    };

    let cells = [];
    let inputs = [];
    let sumEls = [];

    /** Entra no jogo: continua a partida salva ou começa uma nova. */
    function enter({ size, level, daily = null, forceNew = false }) {
      state.n = size;
      state.level = level;
      state.daily = daily;
      state.key = daily ? `daily:${daily.key}` : `ms:${size}x${size}:${level}`;
      ui.size.textContent = `${size}x${size}`;
      ui.level.textContent = LEVELS[level];
      setupGameScreen(screen, { daily, menuHash: '#/quadrado-magico', recordKey: state.key });
      if (forceNew) Saves.remove(state.key);
      const saved = Saves.get(state.key);
      if (saved && saved.v === 1 && saved.n === size) {
        restore(saved);
      } else {
        newPuzzle(daily ? seededRandom(daily.seed) : Math.random);
      }
    }

    function newPuzzle(rnd) {
      const r = makeRng(rnd);
      let values;
      let tries = 0;
      do {
        values = generateSquare(state.n, r);
      } while (!state.daily && values.join() === state.lastKey && ++tries < 20);
      state.lastKey = values.join();
      state.solution = values;
      state.magic = sumOf(values, lines(state.n)[0]);
      state.fixed = chooseClues(state.n, state.level, r);
      state.showMagic = false;
      state.autoShown = false;
      buildBoard();
      resetAttempt();
    }

    function restore(saved) {
      Object.assign(state, {
        solution: saved.solution,
        fixed: saved.fixed,
        values: saved.values,
        hinted: saved.hinted,
        magic: saved.magic,
        hintsUsed: saved.hintsUsed,
        showMagic: saved.showMagic,
        autoShown: false,
        solved: false,
        lastKey: saved.solution.join(),
      });
      buildBoard();
      inputs.forEach((input, i) => {
        if (input) input.value = state.values[i] === null ? '' : String(state.values[i]);
      });
      ui.hints.textContent = String(state.hintsUsed);
      ui.reveal.disabled = false;
      ui.done.hidden = true;
      setStatus('');
      updateMagicDisplay();
      refresh();
      clock.reset(saved.ms || 0);
      clock.run();
      if (saved.values.some((v, i) => v !== null && !saved.fixed[i])) toast('Partida retomada de onde você parou.', 2400);
    }

    function save() {
      if (state.solved || !state.solution.length) return;
      Saves.set(state.key, {
        v: 1,
        n: state.n,
        level: state.level,
        solution: state.solution,
        fixed: state.fixed,
        values: state.values,
        hinted: state.hinted,
        magic: state.magic,
        hintsUsed: state.hintsUsed,
        showMagic: state.showMagic,
        ms: Math.round(clock.ms),
      });
    }

    function buildBoard() {
      const { n } = state;
      ui.board.replaceChildren();
      ui.board.dataset.n = n;
      ui.board.style.setProperty('--n', n);
      cells = [];
      inputs = [];
      sumEls = [];

      const grid = htmlEl('div', 'ms-grid');
      for (let i = 0; i < n * n; i++) {
        const row = Math.floor(i / n) + 1;
        const col = (i % n) + 1;
        const cell = htmlEl('div', 'ms-cell');
        if (state.fixed[i]) {
          cell.classList.add('is-fixed');
          cell.textContent = state.solution[i];
          cell.setAttribute('role', 'img');
          cell.setAttribute('aria-label', `Linha ${row}, coluna ${col}: ${state.solution[i]}, número fixo`);
        } else {
          const input = numberInput(`Linha ${row}, coluna ${col}`, i);
          const ghost = htmlEl('span', 'ms-ghost');
          ghost.setAttribute('aria-hidden', 'true');
          cell.append(input, ghost);
          inputs[i] = input;
        }
        cells[i] = cell;
        grid.appendChild(cell);
      }

      const makeSum = (label, extraClass = '') => {
        const el = htmlEl('span', `ms-sum ${extraClass}`.trim());
        el.setAttribute('aria-label', label);
        return el;
      };
      const rowSums = htmlEl('div', 'ms-sums ms-sums--rows');
      const colSums = htmlEl('div', 'ms-sums ms-sums--cols');
      for (let r = 0; r < n; r++) rowSums.appendChild((sumEls[r] = makeSum(`Soma da linha ${r + 1}`)));
      for (let c = 0; c < n; c++) colSums.appendChild((sumEls[n + c] = makeSum(`Soma da coluna ${c + 1}`)));
      sumEls[2 * n] = makeSum('Soma da diagonal principal', 'ms-sum--diag');
      sumEls[2 * n + 1] = makeSum('Soma da diagonal secundária', 'ms-sum--anti');
      ui.board.append(grid, rowSums, colSums, sumEls[2 * n], sumEls[2 * n + 1]);
    }

    /** Recomeça o mesmo desafio: limpa o que foi digitado, as dicas e o tempo. */
    function resetAttempt() {
      state.values = state.solution.map((v, i) => (state.fixed[i] ? v : null));
      state.hinted = state.solution.map(() => false);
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
      clock.reset(0);
      clock.run();
      save();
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
      if (state.values.some((v) => v === null)) {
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
      clock.stop();
      Saves.remove(state.key);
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
      updateMagicDisplay();
      refresh();
      setStatus('');
      celebrate({
        screen,
        recordKey: state.key,
        daily: state.daily,
        ms: clock.ms,
        hints: state.hintsUsed,
        summary: $('[data-summary]', ui.done),
        dialog: {
          text: `Você completou o quadrado mágico ${state.n}x${state.n} (${LEVELS[state.level].toLowerCase()}).`,
          extraLabel: 'Número Mágico',
          extraValue: state.magic,
        },
      });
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
      const fromWrong = wrong.length > 0;   // casas erradas primeiro: são elas que travam
      const i = R.pick(fromWrong ? wrong : empty);
      if (fromWrong) {
        state.values[i] = null;
        inputs[i].value = '';
      }
      state.hinted[i] = true;
      state.hintsUsed += 1;
      ui.hints.textContent = String(state.hintsUsed);
      refresh();
      checkCompletion();
      save();
      cells[i].scrollIntoView({ block: 'nearest', behavior: reducedMotion.matches ? 'auto' : 'smooth' });
      if (window.matchMedia('(pointer: fine)').matches) inputs[i].focus({ preventScroll: true });
      toast(fromWrong
        ? 'Essa casa estava com um número errado. O certo está piscando nela.'
        : 'O número certo está piscando na casa destacada.');
    }

    /* ---------- 7.4 Digitação e teclado ---------- */
    ui.board.addEventListener('input', (event) => {
      const input = event.target;
      if (!(input instanceof HTMLInputElement) || state.solved) return;
      const i = Number(input.dataset.index);
      const digits = onlyDigits(input.value);
      if (input.value !== digits) input.value = digits;
      state.values[i] = digits === '' ? null : Number(digits);
      if (state.hinted[i] && state.values[i] === state.solution[i]) state.hinted[i] = false;
      refresh();
      checkCompletion();
      save();
    });

    gridKeyboard(ui.board, () => state.n, (i) => state.fixed[i], (i) => inputs[i], (i) => state.values[i] === null);

    /* ---------- 7.5 Botões ---------- */
    ui.toggle.addEventListener('click', () => {
      state.showMagic = !state.showMagic;
      state.autoShown = false;
      updateMagicDisplay();
      save();
    });
    ui.reveal.addEventListener('click', revealNumber);
    ui.restart.addEventListener('click', () => {
      resetAttempt();
      toast('Tudo limpo! Os números fixos continuam no lugar.');
    });

    return {
      screenName: 'ms-game',
      menuHash: '#/quadrado-magico',
      enter,
      save,
      pause() { if (!state.solved) { clock.stop(); save(); } },
      resume() { if (!state.solved) clock.run(); },
      leave() { if (!state.solved) { clock.stop(); save(); } },
      again() {
        if (state.daily) return goRegular(`#/quadrado-magico/${state.n}x${state.n}/${state.level}`);
        Saves.remove(state.key);
        newPuzzle(Math.random);
        window.scrollTo(0, 0);
      },
      routeFor: (mode) => `#/quadrado-magico/${mode.size}x${mode.size}/${mode.level}`,
    };
  })();

  /* ---------- Caixas de número (Quadrado mágico e Pirâmide) ---------- */
  function numberInput(label, index) {
    const input = document.createElement('input');
    input.type = 'text';
    input.inputMode = 'numeric';
    input.maxLength = 3;
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.setAttribute('pattern', '[0-9]*');
    input.setAttribute('enterkeyhint', 'next');
    input.setAttribute('aria-label', label);
    input.dataset.index = index;
    return input;
  }

  /** Setas andam entre as casas de uma grade n×n; Enter vai para a próxima vazia. */
  function gridKeyboard(board, getN, isFixed, getInput, isEmpty) {
    board.addEventListener('keydown', (event) => {
      const input = event.target;
      if (!(input instanceof HTMLInputElement)) return;
      const n = getN();
      const i = Number(input.dataset.index);
      const moves = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
      if (moves[event.key]) {
        event.preventDefault();
        let r = Math.floor(i / n);
        let c = i % n;
        const [dr, dc] = moves[event.key];
        for (let step = 0; step < n; step++) {
          r += dr;
          c += dc;
          if (r < 0 || r >= n || c < 0 || c >= n) return;
          if (!isFixed(r * n + c)) {
            getInput(r * n + c).focus();
            return;
          }
        }
      } else if (event.key === 'Enter') {
        event.preventDefault();
        const total = n * n;
        for (let k = 1; k <= total; k++) {
          const j = (i + k) % total;
          if (!isFixed(j) && isEmpty(j)) {
            getInput(j).focus();
            return;
          }
        }
        input.blur();
      }
    });
    board.addEventListener('focusin', (event) => {
      if (event.target instanceof HTMLInputElement) event.target.select();
    });
  }

  /* ===================================================================
     8. GEOMETRIA E DESENHO DO QUEBRA-CABEÇA TRIANGULAR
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
    misto: { name: 'Misto', maxRepeat: 2 },      // as quatro operações juntas
  };
  const BASIC_OPS = ['soma', 'subtracao', 'multiplicacao', 'divisao'];

  /**
   * Sorteia um par (conta, resultado) da operação, sempre com inteiros
   * positivos: subtração nunca dá negativo e divisão é sempre exata.
   * Evita contas repetidas e limita quantas vezes um resultado aparece.
   */
  function makePair(op, r, used, valueCount) {
    const limit = TRI_OPS[op].maxRepeat;
    for (let attempt = 0; attempt < 600; attempt++) {
      const kind = op === 'misto' ? r.pick(BASIC_OPS) : op;
      let a;
      let b;
      let value;
      let expr;
      let key;
      if (kind === 'soma') {
        a = r.int(1, 20);
        b = r.int(1, 20);
        value = a + b;
        expr = `${a}+${b}`;
        key = `+${Math.min(a, b)},${Math.max(a, b)}`;
      } else if (kind === 'subtracao') {
        b = r.int(1, 20);
        value = r.int(1, 25);
        a = value + b;
        expr = `${a}−${b}`;
        key = expr;
      } else if (kind === 'multiplicacao') {
        a = r.int(2, 10);
        b = r.int(2, 10);
        value = a * b;
        expr = `${a}×${b}`;
        key = `×${Math.min(a, b)},${Math.max(a, b)}`;
      } else {
        b = r.int(2, 10);      // divisor
        value = r.int(2, 10);  // quociente
        a = value * b;         // dividendo: divisão exata, resto zero
        expr = `${a}:${b}`;
        key = expr;
      }
      const allowed = attempt < 400 ? limit : limit + 2; // se apertar, relaxa um pouco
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
    const r = makeRng(rnd);
    const used = new Set();
    const valueCount = new Map();
    const pair = () => makePair(op, r, used, valueCount);
    const asExpr = (p) => ({ text: p.expr, kind: 'expr', value: p.value });
    const asNum = (p) => ({ text: String(p.value), kind: 'num', value: p.value });

    const slotLabels = geo.slots.map(() => ({}));   // slotLabels[encaixe][direção] = texto certo
    for (const edge of geo.internal) {
      const p = pair();
      const exprOnA = r.chance();                   // sorteia de que lado fica a conta
      slotLabels[edge.a][edge.da] = exprOnA ? asExpr(p) : asNum(p);
      slotLabels[edge.b][edge.db] = exprOnA ? asNum(p) : asExpr(p);
    }
    const borders = geo.border.map((edge) => {
      const p = pair();
      slotLabels[edge.slot][edge.dir] = asExpr(p);  // a peça tem a conta…
      return { ...edge, value: p.value, text: String(p.value) }; // …e a borda, o resultado
    });
    const pieces = geo.slots.map((slot) => {
      const solRot = r.pick(slot.up ? [0, 2, 4] : [1, 3, 5]);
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

  /** Rola a página quando o que está sendo arrastado chega perto da borda. */
  function createAutoScroll(onStep) {
    let frame = 0;
    return {
      update(y, active) {
        cancelAnimationFrame(frame);
        if (!active) return;
        const edge = 70;
        let speed = 0;
        if (y < edge) speed = -Math.ceil((edge - y) / 4);
        else if (y > window.innerHeight - edge) speed = Math.ceil((y - (window.innerHeight - edge)) / 4);
        if (!speed) return;
        const step = () => {
          window.scrollBy(0, speed);
          onStep();
          frame = requestAnimationFrame(step);
        };
        frame = requestAnimationFrame(step);
      },
      stop() {
        cancelAnimationFrame(frame);
      },
    };
  }

  /* ===================================================================
     9. JOGO 2: QUEBRA-CABEÇA TRIANGULAR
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
    };
    const clock = createClock($('[data-clock]', screen));
    const TRAY_VIEWBOX = `${-TRI.S / 2 - 6} ${-TRI.H / 2 - 6} ${TRI.S + 12} ${TRI.H + 12}`;

    const state = {
      op: 'soma',
      daily: null,
      key: '',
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
    const scroller = createAutoScroll(() => { if (drag && drag.started) positionGhost(); });

    /* ---------- 9.1 Regras ---------- */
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

    /* ---------- 9.2 Entrar, começar, recomeçar, salvar ---------- */
    function enter({ op, daily = null, forceNew = false }) {
      cancelDrag();
      state.op = op;
      state.daily = daily;
      state.key = daily ? `daily:${daily.key}` : `tri:${op}`;
      screen.dataset.op = op;
      ui.mode.textContent = TRI_OPS[op].name;
      setupGameScreen(screen, { daily, menuHash: '#/quebra-cabeca-triangular', recordKey: state.key });
      if (forceNew) Saves.remove(state.key);
      const saved = Saves.get(state.key);
      if (saved && saved.v === 1 && saved.op === op) restore(saved);
      else newPuzzle(daily ? seededRandom(daily.seed) : Math.random);
    }

    function newPuzzle(rnd) {
      const r = makeRng(rnd);
      state.puzzle = createTriPuzzle(geo, state.op, rnd);
      state.trayOrder = r.shuffle(range(COUNT));                // peças embaralhadas…
      state.initialRot = range(COUNT).map(() => r.int(0, 5));   // …e giradas ao acaso
      buildBoard();
      restart();
    }

    function restore(saved) {
      state.puzzle = saved.puzzle;
      state.trayOrder = saved.trayOrder;
      state.initialRot = saved.initialRot;
      state.place = saved.place;
      state.rot = saved.rot;
      state.slotOf = Array(COUNT).fill(null);
      state.place.forEach((slot, piece) => { if (slot !== null) state.slotOf[slot] = piece; });
      state.selected = null;
      state.hintPiece = null;
      state.hintSlot = null;
      state.hintsUsed = saved.hintsUsed;
      state.solved = false;
      ui.hints.textContent = String(state.hintsUsed);
      showBanner(false);
      ui.win.hidden = true;
      ui.trayArea.hidden = false;
      buildBoard();
      clock.reset(saved.ms || 0);
      clock.run();
      render();
      if (state.place.some((slot) => slot !== null)) toast('Partida retomada de onde você parou.', 2400);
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
      clock.reset(0);
      clock.run();
      render();
      save();
    }

    function save() {
      if (state.solved || !state.puzzle) return;
      Saves.set(state.key, {
        v: 1,
        op: state.op,
        puzzle: state.puzzle,
        trayOrder: state.trayOrder,
        initialRot: state.initialRot,
        place: state.place,
        rot: state.rot,
        hintsUsed: state.hintsUsed,
        ms: Math.round(clock.ms),
      });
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

    /* ---------- 9.3 Desenho do estado atual ---------- */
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
        $('[data-action="novamente"]', ui.win).focus({ preventScroll: true });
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
        const button = htmlEl('button', 'tray-piece');
        button.type = 'button';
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
      clock.stop();
      Saves.remove(state.key);
      showBanner(true);
      ui.trayArea.hidden = true;
      ui.win.hidden = false;
      celebrate({
        screen,
        recordKey: state.key,
        daily: state.daily,
        ms: clock.ms,
        hints: state.hintsUsed,
        summary: $('[data-summary]', ui.win),
      });
      requestAnimationFrame(() => {
        const stacked = window.matchMedia('(max-width: 920px)').matches;
        ui.boardArea.scrollIntoView({ block: stacked ? 'start' : 'nearest', behavior: reducedMotion.matches ? 'auto' : 'smooth' });
      });
    }

    /* ---------- 9.4 Ações: selecionar, colocar, trocar, girar, devolver ---------- */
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
      save();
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
      const choice = R.pick(easy.length ? easy : options);
      state.hintPiece = choice.piece;
      state.hintSlot = choice.target.slot;
      state.selected = choice.piece;
      state.hintsUsed += 1;
      ui.hints.textContent = String(state.hintsUsed);
      render();
      save();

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

    /* ---------- 9.5 Toque, clique e arraste (mouse e tela de toque) ---------- */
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
      scroller.update(drag.y, true);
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
      scroller.stop();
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
      const ghost = htmlEl('div', 'drag-ghost');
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

    return {
      screenName: 'tri-game',
      menuHash: '#/quebra-cabeca-triangular',
      enter,
      save,
      cancelDrag,
      pause() { if (!state.solved) { clock.stop(); save(); } },
      resume() { if (!state.solved) clock.run(); },
      leave() { cancelDrag(); if (!state.solved) { clock.stop(); save(); } },
      again() {
        if (state.daily) return goRegular(`#/quebra-cabeca-triangular/${state.op}`);
        Saves.remove(state.key);
        newPuzzle(Math.random);
        window.scrollTo(0, 0);
      },
      routeFor: (mode) => `#/quebra-cabeca-triangular/${mode.op}`,
    };
  })();

  /* ===================================================================
     10. JOGO 3: PIRÂMIDE DE NÚMEROS
     -------------------------------------------------------------------
     Os tijolos ficam em fileiras: a fileira r (de cima para baixo) tem
     r + 1 tijolos. Regra: tijolo(r, c) = tijolo(r+1, c) + tijolo(r+1, c+1).
     =================================================================== */
  const Pyramid = (() => {
    const id = (r, c) => (r * (r + 1)) / 2 + c;

    /** Trios [de cima, de baixo à esquerda, de baixo à direita]. */
    function relations(rows) {
      const list = [];
      for (let r = 0; r < rows - 1; r++) {
        for (let c = 0; c <= r; c++) list.push([id(r, c), id(r + 1, c), id(r + 1, c + 1)]);
      }
      return list;
    }

    // A base é sorteada e o resto sai das somas. Bases menores nas pirâmides
    // altas para o topo não passar de 3 algarismos.
    const BASE_MAX = { 4: 12, 5: 9, 6: 6 };

    function generate(rows, r) {
      const values = Array(id(rows - 1, rows - 1) + 1).fill(0);
      for (let c = 0; c < rows; c++) values[id(rows - 1, c)] = r.int(1, BASE_MAX[rows]);
      for (let row = rows - 2; row >= 0; row--) {
        for (let c = 0; c <= row; c++) values[id(row, c)] = values[id(row + 1, c)] + values[id(row + 1, c + 1)];
      }
      return values;
    }

    // Simula um jogador: num trio, conhecendo dois números, descobre o terceiro
    // (somando para subir, subtraindo para descer). Se completar tudo, a
    // pirâmide tem uma única resposta e dá para resolver sem chutar.
    function solvable(rows, known) {
      const filled = known.slice();
      const rels = relations(rows);
      let progress = true;
      while (progress) {
        progress = false;
        for (const trio of rels) {
          const missing = trio.filter((i) => !filled[i]);
          if (missing.length === 1) {
            filled[missing[0]] = true;
            progress = true;
          }
        }
      }
      return filled.every(Boolean);
    }

    function chooseClues(rows, r) {
      const total = id(rows - 1, rows - 1) + 1;
      let best = null;
      for (let attempt = 0; attempt < 24; attempt++) {
        const known = Array(total).fill(true);
        for (const i of r.shuffle(range(total))) {
          known[i] = false;
          if (!solvable(rows, known)) known[i] = true;
        }
        const blanks = known.filter((k) => !k).length;
        if (!best || blanks > best.blanks) best = { known, blanks };
      }
      return best.known;
    }

    /* ---------- Interface ---------- */
    const screen = $('[data-screen="pyr-game"]');
    const ui = {
      board: $('#pn-tabuleiro'),
      size: $('#pn-tamanho'),
      status: $('#pn-status'),
      done: $('#pn-concluido'),
      restart: $('#pn-recomecar'),
      reveal: $('#pn-revelar'),
      hints: $('#pn-dicas'),
    };
    const clock = createClock($('[data-clock]', screen));
    const state = { rows: 4, daily: null, key: '', solution: [], fixed: [], values: [], hinted: [], hintsUsed: 0, solved: false, lastKey: '' };
    let bricks = [];
    let inputs = [];

    function enter({ rows, daily = null, forceNew = false }) {
      state.rows = rows;
      state.daily = daily;
      state.key = daily ? `daily:${daily.key}` : `pyr:${rows}`;
      ui.size.textContent = `${rows} andares`;
      setupGameScreen(screen, { daily, menuHash: '#/piramide', recordKey: state.key });
      if (forceNew) Saves.remove(state.key);
      const saved = Saves.get(state.key);
      if (saved && saved.v === 1 && saved.rows === rows) restore(saved);
      else newPuzzle(daily ? seededRandom(daily.seed) : Math.random);
    }

    function newPuzzle(rnd) {
      const r = makeRng(rnd);
      let values;
      let tries = 0;
      do {
        values = generate(state.rows, r);
      } while (!state.daily && values.join() === state.lastKey && ++tries < 20);
      state.lastKey = values.join();
      state.solution = values;
      state.fixed = chooseClues(state.rows, r);
      buildBoard();
      resetAttempt();
    }

    function restore(saved) {
      Object.assign(state, {
        solution: saved.solution,
        fixed: saved.fixed,
        values: saved.values,
        hinted: saved.hinted,
        hintsUsed: saved.hintsUsed,
        solved: false,
        lastKey: saved.solution.join(),
      });
      buildBoard();
      inputs.forEach((input, i) => {
        if (input) input.value = state.values[i] === null ? '' : String(state.values[i]);
      });
      ui.hints.textContent = String(state.hintsUsed);
      ui.reveal.disabled = false;
      ui.done.hidden = true;
      setStatus('');
      refresh();
      clock.reset(saved.ms || 0);
      clock.run();
      if (saved.values.some((v, i) => v !== null && !saved.fixed[i])) toast('Partida retomada de onde você parou.', 2400);
    }

    function save() {
      if (state.solved || !state.solution.length) return;
      Saves.set(state.key, {
        v: 1,
        rows: state.rows,
        solution: state.solution,
        fixed: state.fixed,
        values: state.values,
        hinted: state.hinted,
        hintsUsed: state.hintsUsed,
        ms: Math.round(clock.ms),
      });
    }

    function buildBoard() {
      const { rows } = state;
      ui.board.replaceChildren();
      ui.board.dataset.rows = rows;
      ui.board.style.setProperty('--rows', rows);
      ui.board.classList.remove('is-solved', 'is-wrong');
      bricks = [];
      inputs = [];
      for (let r = 0; r < rows; r++) {
        const row = htmlEl('div', 'pyr-row');
        for (let c = 0; c <= r; c++) {
          const i = id(r, c);
          const brick = htmlEl('div', 'pyr-brick');
          const where = `Andar ${r + 1} de cima para baixo, tijolo ${c + 1}`;
          if (state.fixed[i]) {
            brick.classList.add('is-fixed');
            brick.textContent = state.solution[i];
            brick.setAttribute('role', 'img');
            brick.setAttribute('aria-label', `${where}: ${state.solution[i]}, número fixo`);
          } else {
            const input = numberInput(where, i);
            const ghost = htmlEl('span', 'ms-ghost');
            ghost.setAttribute('aria-hidden', 'true');
            brick.append(input, ghost);
            inputs[i] = input;
          }
          bricks[i] = brick;
          row.appendChild(brick);
        }
        ui.board.appendChild(row);
      }
    }

    function resetAttempt() {
      state.values = state.solution.map((v, i) => (state.fixed[i] ? v : null));
      state.hinted = state.solution.map(() => false);
      state.hintsUsed = 0;
      state.solved = false;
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
      refresh();
      clock.reset(0);
      clock.run();
      save();
    }

    function setStatus(message, tone = '') {
      ui.status.textContent = message;
      ui.status.dataset.tone = tone;
    }

    /** Trios completos que não batem marcam o tijolo de cima em vermelho. */
    function badBricks() {
      const bad = new Set();
      const v = state.values;
      for (const [top, left, right] of relations(state.rows)) {
        if (v[top] !== null && v[left] !== null && v[right] !== null && v[top] !== v[left] + v[right]) bad.add(top);
      }
      return bad;
    }

    function refresh() {
      const bad = badBricks();
      bricks.forEach((brick, i) => {
        brick.classList.toggle('is-bad', bad.has(i) && !state.fixed[i]);
        if (!state.fixed[i]) {
          const showGhost = state.hinted[i] && state.values[i] === null;
          brick.classList.toggle('is-hinted', showGhost);
          brick.querySelector('.ms-ghost').textContent = showGhost ? state.solution[i] : '';
        }
      });
      return bad;
    }

    function checkCompletion() {
      if (state.solved) return;
      const bad = refresh();
      ui.board.classList.remove('is-wrong');
      if (state.values.some((v) => v === null)) {
        setStatus(bad.size ? 'O tijolo marcado não é a soma dos dois de baixo.' : '', bad.size ? 'bad' : '');
        return;
      }
      if (bad.size === 0) {
        win();
      } else {
        void ui.board.offsetWidth;
        ui.board.classList.add('is-wrong');
        setStatus('A pirâmide está completa, mas algum tijolo não é a soma dos dois de baixo.', 'bad');
      }
    }

    function win() {
      state.solved = true;
      clock.stop();
      Saves.remove(state.key);
      inputs.forEach((input) => {
        if (input) input.readOnly = true;
      });
      if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur();
      ui.board.classList.add('is-solved');
      ui.reveal.disabled = true;
      ui.done.hidden = false;
      setStatus('');
      celebrate({
        screen,
        recordKey: state.key,
        daily: state.daily,
        ms: clock.ms,
        hints: state.hintsUsed,
        summary: $('[data-summary]', ui.done),
        dialog: {
          text: `Você completou a pirâmide de ${state.rows} andares.`,
          extraLabel: 'Topo',
          extraValue: state.solution[0],
        },
      });
    }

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
        toast('Todos os tijolos vazios já mostram um número piscando. É só digitar!');
        return;
      }
      const fromWrong = wrong.length > 0;
      const i = R.pick(fromWrong ? wrong : empty);
      if (fromWrong) {
        state.values[i] = null;
        inputs[i].value = '';
      }
      state.hinted[i] = true;
      state.hintsUsed += 1;
      ui.hints.textContent = String(state.hintsUsed);
      checkCompletion();
      save();
      bricks[i].scrollIntoView({ block: 'nearest', behavior: reducedMotion.matches ? 'auto' : 'smooth' });
      if (window.matchMedia('(pointer: fine)').matches) inputs[i].focus({ preventScroll: true });
      toast(fromWrong
        ? 'Esse tijolo estava com um número errado. O certo está piscando nele.'
        : 'O número certo está piscando no tijolo destacado.');
    }

    ui.board.addEventListener('input', (event) => {
      const input = event.target;
      if (!(input instanceof HTMLInputElement) || state.solved) return;
      const i = Number(input.dataset.index);
      const digits = onlyDigits(input.value);
      if (input.value !== digits) input.value = digits;
      state.values[i] = digits === '' ? null : Number(digits);
      if (state.hinted[i] && state.values[i] === state.solution[i]) state.hinted[i] = false;
      checkCompletion();
      save();
    });

    // Teclado: ← → andam na fileira, ↑ ↓ trocam de andar, Enter vai para o próximo vazio.
    ui.board.addEventListener('keydown', (event) => {
      const input = event.target;
      if (!(input instanceof HTMLInputElement)) return;
      const i = Number(input.dataset.index);
      let r = 0;
      while (id(r + 1, 0) <= i) r += 1;
      const c = i - id(r, 0);
      const go = (rr, cc) => {
        if (rr < 0 || rr >= state.rows || cc < 0 || cc > rr) return false;
        const j = id(rr, cc);
        if (inputs[j]) {
          inputs[j].focus();
          return true;
        }
        return false;
      };
      const step = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[event.key];
      if (step) {
        event.preventDefault();
        let [rr, cc] = [r, c];
        for (let k = 0; k < state.rows; k++) {
          rr += step[0];
          cc = step[1] ? cc + step[1] : Math.min(cc, rr);
          if (rr < 0 || rr >= state.rows || cc < 0 || cc > rr) return;
          if (go(rr, cc)) return;
        }
      } else if (event.key === 'Enter') {
        event.preventDefault();
        const total = state.values.length;
        for (let k = 1; k <= total; k++) {
          const j = (i + k) % total;
          if (inputs[j] && state.values[j] === null) {
            inputs[j].focus();
            return;
          }
        }
        input.blur();
      }
    });
    ui.board.addEventListener('focusin', (event) => {
      if (event.target instanceof HTMLInputElement) event.target.select();
    });

    ui.reveal.addEventListener('click', revealNumber);
    ui.restart.addEventListener('click', () => {
      resetAttempt();
      toast('Tudo limpo! Os números fixos continuam no lugar.');
    });

    return {
      screenName: 'pyr-game',
      menuHash: '#/piramide',
      enter,
      save,
      pause() { if (!state.solved) { clock.stop(); save(); } },
      resume() { if (!state.solved) clock.run(); },
      leave() { if (!state.solved) { clock.stop(); save(); } },
      again() {
        if (state.daily) return goRegular(`#/piramide/${state.rows}`);
        Saves.remove(state.key);
        newPuzzle(Math.random);
        window.scrollTo(0, 0);
      },
      routeFor: (mode) => `#/piramide/${mode.rows}`,
      generate,
      solvable,
      chooseClues,
      relations,
      state,
    };
  })();

  /* ===================================================================
     11. JOGO 4: DOMINÓ DE FRAÇÕES
     -------------------------------------------------------------------
     Uma fila vai do "Início" ao "Fim". Cada dominó tem dois lados; o lado
     direito de um dominó encosta no lado esquerdo do próximo, e os dois
     precisam ter o MESMO valor escrito de formas diferentes (fração,
     fração equivalente, decimal, porcentagem ou figura).
     Montagem (com valores v0..v8, todos diferentes):
       Início = v0 (forma A) | dominó i = [v_i (forma B) | v_i+1 (forma A)] | Fim = v8 (forma B)
     =================================================================== */
  const DOM_MODES = {
    equivalentes: { name: 'Equivalentes' },
    decimais: { name: 'Decimais' },
    porcentagens: { name: 'Porcentagens' },
    figuras: { name: 'Figuras' },
  };

  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const sameValue = (x, y) => x.n * y.d === y.n * x.d;

  /** Frações (já simplificadas) usadas em cada modo. */
  const DOM_POOLS = (() => {
    const proper = (maxDen) => {
      const list = [];
      for (let d = 2; d <= maxDen; d++) {
        for (let n = 1; n < d; n++) if (gcd(n, d) === 1) list.push({ n, d });
      }
      return list;
    };
    const parse = (text) => text.split(' ').map((f) => {
      const [n, d] = f.split('/').map(Number);
      return { n, d };
    });
    return {
      equivalentes: proper(9),
      decimais: parse('1/2 1/4 3/4 1/5 2/5 3/5 4/5 1/10 3/10 7/10 9/10 1/8 3/8 5/8 7/8 3/2 5/4 1/20 3/20 7/20'),
      porcentagens: parse('1/2 1/4 3/4 1/5 2/5 3/5 4/5 1/10 3/10 7/10 9/10 1/20 3/20 7/20 1/25 3/2'),
      figuras: parse('1/2 1/3 2/3 1/4 3/4 1/5 2/5 3/5 4/5 1/6 5/6 1/8 3/8 5/8 7/8'),
    };
  })();

  /** Uma fração escrita com outro numerador/denominador (multiplicada por k). */
  const scaled = (v, k) => ({ kind: 'frac', n: v.n * k, d: v.d * k });

  /** As duas formas diferentes de escrever o valor v em cada modo. */
  function twoForms(mode, v, r) {
    if (mode === 'equivalentes') {
      const ks = r.shuffle([1, 2, 3, 4].filter((k) => v.d * k <= 30)).slice(0, 2);
      return [scaled(v, ks[0]), scaled(v, ks[1])];
    }
    const k = r.chance(0.35) && v.d * 2 <= 20 ? 2 : 1;   // às vezes a fração vem "disfarçada"
    const fraction = scaled(v, k);
    if (mode === 'decimais') return [fraction, { kind: 'dec', n: v.n, d: v.d }];
    if (mode === 'porcentagens') return [fraction, { kind: 'pct', n: v.n, d: v.d }];
    return [scaled(v, 1), { kind: 'fig', n: v.n, d: v.d }];
  }

  function createDominoPuzzle(mode, rnd = Math.random, count = 8) {
    const r = makeRng(rnd);
    const values = r.shuffle(DOM_POOLS[mode].slice()).slice(0, count + 1);
    const forms = values.map((v) => {
      const pair = twoForms(mode, v, r);
      return r.chance() ? pair : [pair[1], pair[0]];
    });
    return {
      start: forms[0][0],
      end: forms[count][1],
      pieces: range(count).map((i) => ({ halves: [forms[i][1], forms[i + 1][0]] })),
    };
  }

  /** Texto falado/lido de uma metade (para leitores de tela). */
  function repText(rep) {
    if (rep.kind === 'frac') return `${rep.n}/${rep.d}`;
    if (rep.kind === 'dec') return decimalText(rep);
    if (rep.kind === 'pct') return `${(rep.n * 100) / rep.d}%`;
    return `figura com ${rep.n} de ${rep.d} partes pintadas`;
  }

  const decimalText = (rep) => String(Number((rep.n / rep.d).toFixed(4))).replace('.', ',');

  /** Desenha uma metade: fração em pé, decimal, porcentagem ou pizza. */
  function repEl(rep) {
    if (rep.kind === 'frac') {
      const frac = htmlEl('span', 'frac');
      frac.append(htmlEl('span', '', String(rep.n)), htmlEl('span', 'frac-line'), htmlEl('span', '', String(rep.d)));
      return frac;
    }
    if (rep.kind === 'dec') return htmlEl('span', 'dec', decimalText(rep));
    if (rep.kind === 'pct') return htmlEl('span', 'pct', `${(rep.n * 100) / rep.d}%`);
    // Figura: círculo dividido em d partes iguais, com n partes pintadas
    const radius = 24;
    const svg = svgEl('svg', { class: 'pie', viewBox: '-27 -27 54 54', 'aria-hidden': 'true' });
    svgEl('circle', { r: radius }, svg);
    const angle = (k) => -Math.PI / 2 + (2 * Math.PI * k) / rep.d;
    const point = (k) => [radius * Math.cos(angle(k)), radius * Math.sin(angle(k))];
    if (rep.n >= rep.d) {
      svgEl('circle', { class: 'pie-fill', r: radius }, svg);
    } else {
      const [x1, y1] = point(rep.n);
      const large = rep.n / rep.d > 0.5 ? 1 : 0;
      svgEl('path', { class: 'pie-fill', d: `M0 0V${-radius}A${radius} ${radius} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}Z` }, svg);
    }
    for (let k = 0; k < rep.d; k++) {
      const [x, y] = point(k);
      svgEl('path', { class: 'pie-line', d: `M0 0L${x.toFixed(2)} ${y.toFixed(2)}` }, svg);
    }
    svgEl('circle', { r: radius, fill: 'none', stroke: '#111', 'stroke-width': 2.5 }, svg);
    return svg;
  }

  const Dominoes = (() => {
    const COUNT = 8;
    const screen = $('[data-screen="dom-game"]');
    const ui = {
      track: $('#dm-trilha'),
      tray: $('#dm-bandeja'),
      trayArea: $('#dm-bandeja-area'),
      mode: $('#dm-modo'),
      status: $('#dm-status'),
      hint: $('#dm-dica'),
      hints: $('#dm-dicas'),
      flip: $('#dm-virar'),
      giveBack: $('#dm-devolver'),
      restart: $('#dm-recomecar'),
      banner: $('#dm-banner'),
      win: $('#dm-vitoria'),
    };
    const clock = createClock($('[data-clock]', screen));
    const state = {
      mode: 'equivalentes', daily: null, key: '', puzzle: null,
      place: [], slotOf: [], flip: [], initialFlip: [], trayOrder: [],
      selected: null, hintPiece: null, hintsUsed: 0, solved: false,
    };
    let drag = null;
    let lastTap = { piece: null, time: 0 };
    let suppressClick = false;
    let lastPointerType = 'mouse';
    let slotEls = [];
    const scroller = createAutoScroll(() => { if (drag && drag.started) positionGhost(); });

    /* ---------- Regras ---------- */
    const shown = (piece) => {
      const [a, b] = state.puzzle.pieces[piece].halves;
      return state.flip[piece] ? [b, a] : [a, b];
    };
    const isPieceCorrect = (piece) => state.place[piece] === piece && !state.flip[piece];

    /** null = há espaços vazios; 'ok' = tudo certo; 'bad' = algum encontro errado. */
    function evaluate() {
      if (state.slotOf.some((p) => p === null)) return null;
      let left = state.puzzle.start;
      for (let slot = 0; slot < COUNT; slot++) {
        const [a, b] = shown(state.slotOf[slot]);
        if (!sameValue(left, a)) return 'bad';
        left = b;
      }
      return sameValue(left, state.puzzle.end) ? 'ok' : 'bad';
    }

    /* ---------- Entrar, começar, salvar ---------- */
    function enter({ mode, daily = null, forceNew = false }) {
      cancelDrag();
      state.mode = mode;
      state.daily = daily;
      state.key = daily ? `daily:${daily.key}` : `dom:${mode}`;
      ui.mode.textContent = DOM_MODES[mode].name;
      setupGameScreen(screen, { daily, menuHash: '#/domino-de-fracoes', recordKey: state.key });
      if (forceNew) Saves.remove(state.key);
      const saved = Saves.get(state.key);
      if (saved && saved.v === 1 && saved.mode === mode) restore(saved);
      else newPuzzle(daily ? seededRandom(daily.seed) : Math.random);
    }

    function newPuzzle(rnd) {
      const r = makeRng(rnd);
      state.puzzle = createDominoPuzzle(state.mode, rnd, COUNT);
      state.trayOrder = r.shuffle(range(COUNT));
      state.initialFlip = range(COUNT).map(() => r.chance());
      restart();
    }

    function restore(saved) {
      state.puzzle = saved.puzzle;
      state.trayOrder = saved.trayOrder;
      state.initialFlip = saved.initialFlip;
      state.place = saved.place;
      state.flip = saved.flip;
      state.slotOf = Array(COUNT).fill(null);
      state.place.forEach((slot, piece) => { if (slot !== null) state.slotOf[slot] = piece; });
      state.selected = null;
      state.hintPiece = null;
      state.hintsUsed = saved.hintsUsed;
      state.solved = false;
      ui.hints.textContent = String(state.hintsUsed);
      showBanner(false);
      ui.win.hidden = true;
      ui.trayArea.hidden = false;
      clock.reset(saved.ms || 0);
      clock.run();
      render();
      if (state.place.some((slot) => slot !== null)) toast('Partida retomada de onde você parou.', 2400);
    }

    function restart() {
      cancelDrag();
      state.place = Array(COUNT).fill(null);
      state.slotOf = Array(COUNT).fill(null);
      state.flip = state.initialFlip.slice();
      state.selected = null;
      state.hintPiece = null;
      state.hintsUsed = 0;
      state.solved = false;
      ui.hints.textContent = '0';
      showBanner(false);
      ui.win.hidden = true;
      ui.trayArea.hidden = false;
      clock.reset(0);
      clock.run();
      render();
      save();
    }

    function save() {
      if (state.solved || !state.puzzle) return;
      Saves.set(state.key, {
        v: 1,
        mode: state.mode,
        puzzle: state.puzzle,
        trayOrder: state.trayOrder,
        initialFlip: state.initialFlip,
        place: state.place,
        flip: state.flip,
        hintsUsed: state.hintsUsed,
        ms: Math.round(clock.ms),
      });
    }

    /* ---------- Desenho ---------- */
    function dominoEl(piece) {
      const button = htmlEl('button', 'domino');
      button.type = 'button';
      button.dataset.piece = piece;
      const halves = shown(piece);
      halves.forEach((rep) => {
        const half = htmlEl('span', 'dom-half');
        half.appendChild(repEl(rep));
        button.appendChild(half);
      });
      button.setAttribute('aria-label', `Dominó: ${repText(halves[0])} e ${repText(halves[1])}`);
      button.setAttribute('aria-pressed', String(state.selected === piece));
      if (state.selected === piece) button.classList.add('is-selected');
      if (state.hintPiece === piece) button.classList.add('is-hint');
      return button;
    }

    function endEl(caption, rep, label) {
      const item = htmlEl('li', 'dom-item');
      item.appendChild(htmlEl('span', 'dom-caption', caption));
      const tile = htmlEl('div', 'dom-end');
      tile.setAttribute('role', 'img');
      tile.setAttribute('aria-label', `${label}: ${repText(rep)}`);
      tile.appendChild(repEl(rep));
      item.appendChild(tile);
      return item;
    }

    function render() {
      const result = evaluate();
      const justSolved = result === 'ok' && !state.solved;
      if (justSolved) markSolved();
      const focused = document.activeElement?.closest?.('#dm-trilha [data-piece], #dm-bandeja [data-piece], #dm-trilha [data-slot]');
      const focusKey = focused ? (focused.dataset.piece !== undefined ? `p${focused.dataset.piece}` : `s${focused.dataset.slot}`) : null;

      // Fila: Início, espaços 1..8, Fim
      ui.track.replaceChildren(endEl('Início', state.puzzle.start, 'Início da fila'));
      slotEls = [];
      for (let slot = 0; slot < COUNT; slot++) {
        const item = htmlEl('li', 'dom-item');
        item.appendChild(htmlEl('span', 'dom-caption', String(slot + 1)));
        const box = htmlEl('div', 'dom-slot');
        box.dataset.slot = slot;
        const piece = state.slotOf[slot];
        box.setAttribute('role', 'button');
        box.setAttribute('aria-label', `Espaço ${slot + 1}${piece === null ? ', vazio' : ''}`);
        box.tabIndex = piece === null && !state.solved ? 0 : -1;
        if (state.hintPiece !== null && state.hintPiece === slot) box.classList.add('is-hint');
        if (piece !== null) {
          const el = dominoEl(piece);
          if (state.solved) el.tabIndex = -1;
          box.appendChild(el);
        }
        slotEls[slot] = box;
        item.appendChild(box);
        ui.track.appendChild(item);
      }
      ui.track.appendChild(endEl('Fim', state.puzzle.end, 'Fim da fila'));

      // Bandeja
      ui.tray.replaceChildren();
      const inTray = state.trayOrder.filter((piece) => state.place[piece] === null);
      inTray.forEach((piece) => ui.tray.appendChild(dominoEl(piece)));
      ui.tray.classList.toggle('is-empty', inTray.length === 0);

      // Estado
      ui.track.classList.toggle('is-wrong', result === 'bad');
      ui.track.classList.toggle('is-solved', result === 'ok');
      let message;
      let tone = '';
      if (result === 'ok') {
        message = 'Todos os encontros têm o mesmo valor!';
        tone = 'ok';
      } else if (result === 'bad') {
        message = 'Algum encontro está errado. Troque ou vire os dominós para corrigir.';
        tone = 'bad';
      } else if (state.selected === null) {
        message = 'Arraste um dominó até um espaço ou toque nele e depois no espaço.';
      } else {
        message = 'Toque num espaço vazio para colocar o dominó. Dois toques nele fazem virar.';
      }
      ui.status.textContent = message;
      ui.status.dataset.tone = tone;
      const active = state.selected !== null && !state.solved;
      ui.flip.disabled = !active;
      ui.giveBack.disabled = !(active && state.place[state.selected] !== null);
      ui.hint.disabled = state.solved;

      if (focusKey && !state.solved) {
        const sel = focusKey[0] === 'p' ? `[data-piece="${focusKey.slice(1)}"]` : `[data-slot="${focusKey.slice(1)}"]`;
        screen.querySelector(sel)?.focus({ preventScroll: true });
      }
      if (justSolved && (document.activeElement === document.body || ui.track.contains(document.activeElement))) {
        $('[data-action="novamente"]', ui.win).focus({ preventScroll: true });
      }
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
      clock.stop();
      Saves.remove(state.key);
      showBanner(true);
      ui.trayArea.hidden = true;
      ui.win.hidden = false;
      celebrate({
        screen,
        recordKey: state.key,
        daily: state.daily,
        ms: clock.ms,
        hints: state.hintsUsed,
        summary: $('[data-summary]', ui.win),
      });
    }

    /* ---------- Ações ---------- */
    function select(piece) {
      state.selected = piece;
      render();
    }

    function afterChange(flipped) {
      if (state.hintPiece !== null && isPieceCorrect(state.hintPiece)) {
        state.hintPiece = null;
        toast('Isso! O dominó está no lugar certo.', 2200);
      }
      render();
      save();
      if (flipped !== null && !reducedMotion.matches) {
        $$(`[data-piece="${flipped}"]`, screen).forEach((el) => el.animate(
          [{ transform: 'rotate(180deg) scale(.9)' }, { transform: 'none' }],
          { duration: 220, easing: 'ease-out' },
        ));
      }
    }

    /** Coloca o dominó no espaço; se houver outro lá, os dois trocam de lugar. */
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
        } else {
          state.place[occupant] = null;
        }
      }
      state.slotOf[slot] = piece;
      state.place[piece] = slot;
      state.selected = piece;
      afterChange(null);
    }

    function moveToTray(piece) {
      if (state.solved || piece === null || state.place[piece] === null) return;
      state.slotOf[state.place[piece]] = null;
      state.place[piece] = null;
      afterChange(null);
    }

    /** Vira o dominó: os dois lados trocam de posição. */
    function flip(piece) {
      if (piece === null || state.solved) return;
      state.flip[piece] = !state.flip[piece];
      state.selected = piece;
      afterChange(piece);
    }

    function giveHint() {
      if (state.solved) return;
      const wrong = range(COUNT).filter((p) => !isPieceCorrect(p));
      if (!wrong.length) return;
      const easy = wrong.filter((p) => state.slotOf[p] === null || state.slotOf[p] === p);
      const piece = R.pick(easy.length ? easy : wrong);
      state.hintPiece = piece;
      state.selected = piece;
      state.hintsUsed += 1;
      ui.hints.textContent = String(state.hintsUsed);
      render();
      save();
      if (state.place[piece] === piece) toast('Este dominó já está no espaço certo: é só virar.');
      else if (state.slotOf[piece] !== null) toast('O dominó que pisca vai no espaço que pisca. Toque no espaço (ou arraste até lá) e eles trocam de lugar.');
      else toast('O dominó que pisca vai no espaço que pisca.');
      screen.querySelector(`#dm-bandeja [data-piece="${piece}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: reducedMotion.matches ? 'auto' : 'smooth' });
    }

    /* ---------- Toque, clique e arraste ---------- */
    function handleTap(piece) {
      // Peça da dica selecionada + toque no espaço que pisca (ocupado): troca.
      if (state.hintPiece !== null && state.selected === state.hintPiece && piece !== state.hintPiece && state.place[piece] === state.hintPiece) {
        moveToSlot(state.hintPiece, state.hintPiece);
        return;
      }
      const now = performance.now();
      if (lastTap.piece === piece && now - lastTap.time < 400) {
        lastTap = { piece: null, time: 0 };
        flip(piece);
        return;
      }
      lastTap = { piece, time: now };
      select(piece);
    }

    function onPointerDown(event) {
      lastPointerType = event.pointerType || 'mouse';
      if (state.solved || drag) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      const el = event.target.closest('.domino[data-piece]');
      if (!el) return;
      if (event.pointerType === 'mouse') event.preventDefault();
      drag = { piece: Number(el.dataset.piece), el, id: event.pointerId, x0: event.clientX, y0: event.clientY, x: event.clientX, y: event.clientY, started: false, target: null, overTray: false };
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
      scroller.update(drag.y, true);
    }

    function onPointerUp(event) {
      if (!drag || event.pointerId !== drag.id) return;
      const current = drag;
      stopListening();
      if (current.started) {
        finishDrag(current);
        suppressClick = true;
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
      scroller.stop();
      drag = null;
    }

    function beginDrag() {
      const d = drag;
      d.started = true;
      const rect = d.el.getBoundingClientRect();
      d.dx = d.x0 - rect.left;
      d.dy = d.y0 - rect.top;
      const ghost = d.el.cloneNode(true);
      ghost.classList.add('domino-ghost', 'is-selected');
      ghost.classList.remove('is-lifted', 'is-hint');
      ghost.removeAttribute('data-piece');
      ghost.style.width = `${rect.width}px`;
      ghost.style.height = `${rect.height}px`;
      screen.appendChild(ghost);
      d.ghost = ghost;
      d.el.classList.add('is-lifted');
      document.body.classList.add('is-dragging');
      state.selected = d.piece;
    }

    function positionGhost() {
      const d = drag;
      d.ghost.style.transform = `translate(${(d.x - d.dx).toFixed(1)}px, ${(d.y - d.dy).toFixed(1)}px)`;
      const under = document.elementFromPoint(d.x, d.y);
      const slotEl = under?.closest?.('#dm-trilha [data-slot]');
      d.target = slotEl ? Number(slotEl.dataset.slot) : null;
      const rect = ui.trayArea.getBoundingClientRect();
      d.overTray = d.target === null && d.x >= rect.left && d.x <= rect.right && d.y >= rect.top && d.y <= rect.bottom;
      slotEls.forEach((el, i) => el.classList.toggle('is-drop', i === d.target));
      ui.trayArea.classList.toggle('is-drop', d.overTray && state.place[d.piece] !== null);
    }

    function cleanupGhost(d) {
      d.ghost?.remove();
      d.el?.classList.remove('is-lifted');
      document.body.classList.remove('is-dragging');
      ui.trayArea.classList.remove('is-drop');
      slotEls.forEach((el) => el.classList.remove('is-drop'));
    }

    function finishDrag(d) {
      cleanupGhost(d);
      if (d.target !== null) moveToSlot(d.piece, d.target);
      else if (d.overTray) moveToTray(d.piece);
      else render();
    }

    function cancelDrag() {
      if (!drag) return;
      const current = drag;
      stopListening();
      if (current.started) cleanupGhost(current);
    }

    screen.addEventListener('pointerdown', onPointerDown);

    screen.addEventListener('contextmenu', (event) => {
      const el = event.target.closest('.domino[data-piece]');
      if (!el) return;
      event.preventDefault();
      if (state.solved || lastPointerType !== 'mouse') return;
      flip(Number(el.dataset.piece));
    });

    // Toque num espaço vazio coloca o dominó selecionado.
    ui.track.addEventListener('click', (event) => {
      if (suppressClick || state.solved) return;
      const pieceEl = event.target.closest('.domino[data-piece]');
      if (pieceEl) {
        if (event.detail === 0) select(Number(pieceEl.dataset.piece));   // teclado
        return;
      }
      const slotEl = event.target.closest('[data-slot]');
      if (slotEl && state.selected !== null && state.slotOf[Number(slotEl.dataset.slot)] === null) {
        moveToSlot(state.selected, Number(slotEl.dataset.slot));
      }
    });

    ui.tray.addEventListener('click', (event) => {
      const pieceEl = event.target.closest('.domino[data-piece]');
      if (pieceEl && event.detail === 0) select(Number(pieceEl.dataset.piece));
    });

    // Toque na área vazia da bandeja devolve o dominó selecionado da fila.
    ui.trayArea.addEventListener('click', (event) => {
      if (suppressClick || event.target.closest('.domino')) return;
      if (state.selected !== null && state.place[state.selected] !== null) moveToTray(state.selected);
    });

    ui.track.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const slotEl = event.target.closest('[data-slot]');
      if (!slotEl || event.target.closest('.domino')) return;
      event.preventDefault();
      if (state.selected !== null) moveToSlot(state.selected, Number(slotEl.dataset.slot));
    });

    document.addEventListener('keydown', (event) => {
      if (document.body.dataset.screen !== 'dom-game' || state.solved || $('dialog[open]')) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.code === 'KeyR' && state.selected !== null) {
        event.preventDefault();
        flip(state.selected);
      } else if (event.key === 'Escape' && state.selected !== null) {
        select(null);
      } else if ((event.key === 'Delete' || event.key === 'Backspace') && state.selected !== null && state.place[state.selected] !== null) {
        event.preventDefault();
        moveToTray(state.selected);
      }
    });

    ui.flip.addEventListener('click', () => flip(state.selected));
    ui.giveBack.addEventListener('click', () => moveToTray(state.selected));
    ui.hint.addEventListener('click', giveHint);
    ui.restart.addEventListener('click', () => {
      restart();
      toast('Todos os dominós voltaram para a bandeja.');
    });

    return {
      screenName: 'dom-game',
      menuHash: '#/domino-de-fracoes',
      enter,
      save,
      cancelDrag,
      pause() { if (!state.solved) { clock.stop(); save(); } },
      resume() { if (!state.solved) clock.run(); },
      leave() { cancelDrag(); if (!state.solved) { clock.stop(); save(); } },
      again() {
        if (state.daily) return goRegular(`#/domino-de-fracoes/${state.mode}`);
        Saves.remove(state.key);
        newPuzzle(Math.random);
        window.scrollTo(0, 0);
      },
      routeFor: (mode) => `#/domino-de-fracoes/${mode.mode}`,
      state,
      evaluate,
    };
  })();

  /* ===================================================================
     12. ILUSTRAÇÕES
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

  /** "Aprenda a jogar!" do triângulo: exemplo pequeno com as ligações destacadas. */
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

  /** "Aprenda a jogar!" do triângulo: a mesma peça antes e depois de girar 60°. */
  function drawRotateHelp() {
    const root = $('#ajuda-qt-giro');
    if (!root) return;
    const L = (text, kind, value) => ({ text, kind, value });
    const labels = [L('21', 'num', 21), L('6×4', 'expr', 24), L('15', 'num', 15)];
    drawPiece(svgEl('g', { class: 'piece', transform: 'translate(-105 8)' }, root), labels, 0);
    drawPiece(svgEl('g', { class: 'piece', transform: 'translate(105 -8)' }, root), labels, 1);
    svgEl('path', { class: 'help-arrow', d: 'M-34 -14 Q0 -50 30 -14' }, root);
    svgEl('path', { class: 'help-arrow-head', d: 'M40 -2 L22 -10 L36 -24 Z' }, root);
    svgEl('text', { class: 'help-angle', x: 0, y: 22 }, root).textContent = '60°';
    root.setAttribute('viewBox', '-175 -78 350 156');
  }

  /** "Aprenda a jogar!" do dominó: Início ½ → [0,5 | ¾] → [75% | figura]. */
  function drawDominoHelp() {
    const root = $('#ajuda-dm-exemplo');
    if (!root) return;
    const half = { n: 1, d: 2 };
    const threeQuarters = { n: 3, d: 4 };
    const start = htmlEl('div', 'dom-end');
    start.appendChild(repEl({ kind: 'frac', ...half }));
    const domino = (a, b) => {
      const el = htmlEl('div', 'domino');
      [a, b].forEach((rep) => {
        const part = htmlEl('span', 'dom-half');
        part.appendChild(repEl(rep));
        el.appendChild(part);
      });
      return el;
    };
    root.append(
      start,
      domino({ kind: 'dec', ...half }, { kind: 'frac', ...threeQuarters }),
      domino({ kind: 'pct', ...threeQuarters }, { kind: 'fig', n: 1, d: 3 }),
    );
  }

  /* ===================================================================
     13. MENUS, NAVEGAÇÃO (rotas com #) E INICIALIZAÇÃO
     -------------------------------------------------------------------
     #/                                      → tela inicial
     #/desafio-do-dia                        → partida do dia
     #/quadrado-magico[/4x4[/facil|medio|dificil]]
     #/quebra-cabeca-triangular[/soma|subtracao|multiplicacao|divisao|misto]
     #/piramide[/4|5|6]
     #/domino-de-fracoes[/equivalentes|decimais|porcentagens|figuras]
     O "#" mantém tudo funcionando no GitHub Pages (sem servidor) e faz o
     botão "voltar" do navegador e do celular funcionar.
     =================================================================== */
  const GAMES = { ms: MagicSquare, tri: TriPuzzle, pyr: Pyramid, dom: Dominoes };
  const MS_SIZES = { '3x3': 3, '4x4': 4, '5x5': 5 };
  const LEVEL_HINTS = {
    facil: 'Mais casas já vêm preenchidas.',
    medio: 'Um meio-termo: algumas casas a mais vêm preenchidas.',
    dificil: 'Só o mínimo de casas preenchidas para ter uma única resposta.',
  };

  const Menus = {
    /** Mostra o recorde (ou "Continuar partida") em cada modo. */
    paintTile(tile, key) {
      const el = $('[data-record]', tile);
      const saved = Saves.get(key);
      const best = Records.best(key);
      el.classList.toggle('is-saved', !!saved);
      el.textContent = saved ? 'Continuar partida' : best ? `Recorde ${formatTime(best.ms)}` : '';
    },
    refresh(name) {
      const section = $(`section[data-screen="${name}"]`);
      $$('[data-record-key]', section).forEach((tile) => this.paintTile(tile, tile.dataset.recordKey));
      if (name === 'ms-menu') this.refreshMagic();
    },
    level() {
      const level = Store.get('qm-nivel', 'medio');
      return has(LEVELS, level) ? level : 'medio';
    },
    refreshMagic() {
      const level = this.level();
      $$('input[name="qm-dificuldade"]').forEach((radio) => { radio.checked = radio.value === level; });
      $('#qm-dificuldade-dica').textContent = LEVEL_HINTS[level];
      $$('#qm-modos .mode-tile').forEach((tile) => {
        const n = tile.dataset.size;
        tile.href = `#/quadrado-magico/${n}x${n}/${level}`;
        tile.setAttribute('aria-label', `Modo ${n}x${n}, ${LEVELS[level].toLowerCase()}`);
        this.paintTile(tile, `ms:${n}x${n}:${level}`);
      });
    },
  };

  $$('input[name="qm-dificuldade"]').forEach((radio) => {
    radio.addEventListener('change', () => {
      Store.set('qm-nivel', radio.value);
      Menus.refreshMagic();
    });
  });

  function showScreen(name, moveFocus) {
    $$('.screen').forEach((screen) => {
      screen.hidden = screen.dataset.screen !== name;
    });
    document.body.dataset.screen = name;
    window.scrollTo(0, 0);
    if (moveFocus) $(`.screen[data-screen="${name}"] [data-autofocus]`)?.focus({ preventScroll: true });
  }

  let current = null;       // jogo aberto agora
  let pendingNew = false;   // "Jogar novamente" depois do desafio do dia
  let firstRoute = true;

  /** Do desafio do dia para uma partida comum do mesmo modo. */
  function goRegular(hash) {
    pendingNew = true;
    if (location.hash === hash) router();
    else location.hash = hash;
  }

  function startGame(code, mode, options, moveFocus) {
    const game = GAMES[code];
    showScreen(game.screenName, moveFocus);
    game.enter({ ...mode, ...options });
    current = game;
  }

  function router() {
    closeDialogs();
    hideToast();
    if (current) {
      current.leave();
      current = null;
    }
    const [route, a, b] = location.hash.replace(/^#\/?/, '').split('/');
    const forceNew = pendingNew;
    pendingNew = false;
    const moveFocus = !firstRoute;
    firstRoute = false;

    if (route === 'desafio-do-dia') {
      const info = Daily.info();
      Carousel.show(['ms', 'tri', 'pyr', 'dom'].indexOf(info.game), false);
      startGame(info.game, info.mode, { daily: info }, moveFocus);
    } else if (route === 'quadrado-magico') {
      Carousel.show(0, false);
      if (has(MS_SIZES, a)) startGame('ms', { size: MS_SIZES[a], level: has(LEVELS, b) ? b : Menus.level() }, { forceNew }, moveFocus);
      else menu('ms-menu', moveFocus);
    } else if (route === 'quebra-cabeca-triangular') {
      Carousel.show(1, false);
      if (has(TRI_OPS, a)) startGame('tri', { op: a }, { forceNew }, moveFocus);
      else menu('tri-menu', moveFocus);
    } else if (route === 'piramide') {
      Carousel.show(2, false);
      if (['4', '5', '6'].includes(a)) startGame('pyr', { rows: Number(a) }, { forceNew }, moveFocus);
      else menu('pyr-menu', moveFocus);
    } else if (route === 'domino-de-fracoes') {
      Carousel.show(3, false);
      if (has(DOM_MODES, a)) startGame('dom', { mode: a }, { forceNew }, moveFocus);
      else menu('dom-menu', moveFocus);
    } else {
      showScreen('home', moveFocus);
      Home.refresh();
    }
  }

  function menu(name, moveFocus) {
    showScreen(name, moveFocus);
    Menus.refresh(name);
  }

  // Botões "Jogar novamente" e "Novo modo" (janela de vitória e painéis)
  document.addEventListener('click', (event) => {
    const action = event.target.closest('[data-action]')?.dataset.action;
    if (!action || !current) return;
    closeDialogs();
    if (action === 'novamente') current.again();
    else if (action === 'novo-modo') location.hash = current.menuHash;
  });

  // Pausa o cronômetro e salva quando a aba some; retoma quando volta.
  document.addEventListener('visibilitychange', () => {
    if (!current) return;
    if (document.hidden) current.pause();
    else current.resume();
  });
  window.addEventListener('pagehide', () => current?.save());
  setInterval(() => current?.save(), 5000);   // salva o tempo de tempos em tempos

  drawTriCardArt();
  drawTriHelp();
  drawRotateHelp();
  drawDominoHelp();
  window.addEventListener('hashchange', router);
  router();
})();
