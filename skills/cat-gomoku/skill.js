/* =========================================================================
 * 猫咪五子棋 · cat-gomoku（联机版 v2）
 * 串门房间里两只猫联机对弈：房主执黑先手，客猫执白；没进房间时自动落到
 * 单人练手，由本机猫陪下。跨猫只传坐标枚举，不发自由文本。
 * MIT License
 * ========================================================================= */

(function () {
  'use strict';

  /* ---------------------------------------------------------------- 常量 */

  var N = 15;                 // 15 路棋盘
  var EMPTY = 0;
  var HUMAN = 1;              // 黑
  var CAT = 2;                // 白
  var BLOCK = 3;              // 被封死的点
  var STORE_KEY = 'gomoku';
  var THINK_MIN = 200;
  var THINK_MAX = 520;

  var LEVELS = {
    easy: { name: '陪玩', pick: 8, slack: 0.34, defend: 0.7, look: 0, greed: 0.34 },
    normal: { name: '认真', pick: 5, slack: 0.06, defend: 0.88, look: 0, greed: 0.78 },
    hard: { name: '不让棋', pick: 4, slack: 0, defend: 0.96, look: 5, greed: 1 }
  };

  // 棋盘皮肤：只换画布配色，不改判胜与规则
  var SKINS = {
    wood: {
      name: '木纹',
      bg: ['#e3c69d', '#d9b98a', '#cfa877'],
      grain: '#7a5730',
      grid: 'rgba(107, 76, 41, 0.72)',
      star: 'rgba(107, 76, 41, 0.85)',
      shade: 'rgba(70, 48, 26, 0.24)',
      black: ['#57504a', '#241f1b', '#0f0c0a'],
      white: ['#ffffff', '#f3ebdc', '#dccdb6'],
      blackEdge: 'rgba(0, 0, 0, 0.5)',
      whiteEdge: 'rgba(140, 116, 84, 0.45)',
      mark: 'rgba(196, 92, 54, 0.92)',
      win: 'rgba(178, 65, 44, 0.85)',
      pokeMine: 'rgba(180, 118, 63, 0.78)',
      pokeFoe: 'rgba(150, 72, 60, 0.78)'
    },
    jade: {
      name: '青瓷',
      bg: ['#e6efea', '#d6e3dc', '#c3d4cb'],
      grain: '#4b7367',
      grid: 'rgba(58, 96, 84, 0.6)',
      star: 'rgba(48, 84, 72, 0.8)',
      shade: 'rgba(40, 70, 60, 0.2)',
      black: ['#4d5457', '#20262a', '#0c1014'],
      white: ['#ffffff', '#f1f4f0', '#d8e2da'],
      blackEdge: 'rgba(0, 0, 0, 0.45)',
      whiteEdge: 'rgba(96, 130, 116, 0.45)',
      mark: 'rgba(43, 110, 92, 0.9)',
      win: 'rgba(38, 96, 82, 0.85)',
      pokeMine: 'rgba(64, 122, 104, 0.8)',
      pokeFoe: 'rgba(140, 84, 66, 0.8)'
    },
    ink: {
      name: '墨玉',
      bg: ['#43484d', '#3a3f44', '#31363b'],
      grain: '#a7b0b6',
      grid: 'rgba(208, 216, 221, 0.42)',
      star: 'rgba(216, 224, 229, 0.66)',
      shade: 'rgba(0, 0, 0, 0.42)',
      black: ['#4a4f54', '#14181c', '#05070a'],
      white: ['#fbfbf7', '#e7e3d8', '#c8bfae'],
      blackEdge: 'rgba(230, 236, 240, 0.24)',
      whiteEdge: 'rgba(255, 255, 255, 0.35)',
      mark: 'rgba(214, 148, 104, 0.95)',
      win: 'rgba(226, 132, 104, 0.9)',
      pokeMine: 'rgba(214, 168, 122, 0.85)',
      pokeFoe: 'rgba(226, 132, 104, 0.85)'
    },
    paper: {
      name: '宣纸',
      bg: ['#faf7f1', '#f5efe4', '#eee6d6'],
      grain: '#c5b89c',
      grid: 'rgba(78, 70, 56, 0.64)',
      star: 'rgba(78, 70, 56, 0.86)',
      shade: 'rgba(120, 104, 76, 0.22)',
      black: ['#555048', '#26221d', '#100d0a'],
      white: ['#ffffff', '#f7f2e8', '#e2d8c6'],
      blackEdge: 'rgba(0, 0, 0, 0.42)',
      whiteEdge: 'rgba(150, 132, 104, 0.4)',
      mark: 'rgba(176, 100, 66, 0.9)',
      win: 'rgba(168, 66, 46, 0.82)',
      pokeMine: 'rgba(168, 116, 70, 0.75)',
      pokeFoe: 'rgba(150, 84, 66, 0.75)'
    },
    felt: {
      name: '牌桌',
      bg: ['#35634c', '#2c5440', '#224332'],
      grain: '#5c8168',
      grid: 'rgba(236, 223, 190, 0.66)',
      star: 'rgba(244, 232, 202, 0.92)',
      shade: 'rgba(0, 0, 0, 0.28)',
      black: ['#4c4c4c', '#202020', '#080808'],
      white: ['#fffdf6', '#f4ecd6', '#d8cbaa'],
      blackEdge: 'rgba(0, 0, 0, 0.55)',
      whiteEdge: 'rgba(120, 104, 62, 0.5)',
      mark: 'rgba(238, 190, 108, 0.95)',
      win: 'rgba(248, 206, 108, 0.9)',
      pokeMine: 'rgba(236, 196, 120, 0.85)',
      pokeFoe: 'rgba(226, 132, 104, 0.88)'
    }
  };

  var ui = {
    skin: 'wood',
    size: 'm',        // s / m / l
    alpha: 100        // 100 / 85 / 70
  };
  var SIZE_PX = { s: 340, m: 440, l: 520 };
  var UI_KEY = 'gomoku.ui';
  var RULE_KEY = 'gomoku.rule';

  function skin() {
    return SKINS[ui.skin] || SKINS.wood;
  }

  var QI_MAX = 6;               // 势上限
  var SKILLS = {
    poke: { cost: 2, name: '点穴', hint: '点住一个空点，对面下一手不能落在这里' },
    shift: { cost: 3, name: '挪子', hint: '把自己一子移到相邻空点（不能挪刚落的这一手）' },
    chain: { cost: 4, name: '连珠', hint: '本回合连落两子' },
    take: { cost: 6, name: '提子', hint: '提掉对面一子（不能提它刚落的这一手），对面补 2 势' },
    borrow: { cost: 6, name: '借势', hint: '对面点住你的那一点，直接落子占下来（不再返势）' }
  };

  /* ---------------------------------------------------------------- 状态 */

  var state = {
    board: new Int8Array(N * N),
    history: [],              // {x, y, p}
    turn: HUMAN,
    myColor: HUMAN,           // 本局我执的子：HUMAN=黑 1 / CAT=白 2
    mode: 'solo',             // 'solo' | 'live'
    rules: 'skill',           // 'skill' 技能局 | 'pure' 纯棋局
    role: 'host',             // 联机房身份
    level: 'normal',          // 单人练手难度
    gameNo: 0,                // 联机第几局，奇偶决定谁执黑
    over: false,
    result: '',               // 'win' | 'lose' | 'draw'
    winLine: null,
    thinking: false,
    hover: null,
    lastMove: null,
    qi: 0,                    // 势
    skill: '',                // 正在选目标的技能 id
    pending: null,            // 挪子第一步选中的自己棋子
    chainLeft: 0,             // 我还剩几子可落（连珠）
    peerChain: false,         // 对面用连珠，还有一子要落
    block: null,              // 对面点穴封住的点，只挡我下一手
    lastPoke: null,           // 我点住的点，只挡对面下一手
    ruleOpen: false,          // 规则面板是否正开着（开着的这段时间里禁掉棋局操作）
    lastRule: 'skill',        // 上一局定的规则，弹面板时提示用
    replay: null,             // 复盘回放状态
    catQi: 0,                 // 猫的势（单人练手时猫也攒势放招）
    log: [],                  // 这一局的完整事件日志（落子/点穴/提子/挪子/连珠），只增不删，复盘按它回放
    fx: null,                 // 一格临时描边 {x,y,start,kind}
    carryQi: 0,               // 上一局输/和留下的那一点势，带到下一局
    practice: false,          // 从复盘/残局续下的练习局，不计今日战绩
    puzzleLeft: 0             // 残局练习还剩几手（0 表示不是残局）
  };

  var live = {
    room: null,
    lastRoom: null,
    selfNick: '我',
    peerNick: '好友猫',
    selfAvatar: '',
    peerAvatar: '',
    inviting: false,
    seq: 0,
    lastRestartAt: 0
  };

  var stats = {
    date: '',
    win: 0,
    lose: 0,
    draw: 0,
    streak: 0,
    bestStreak: 0
  };

  var pet = { name: '', breed: '', img: null };
  var host = null;             // window.KuroSkill 或 null
  var locale = 'zh';

  /* ------------------------------------------------------------ DOM 引用 */

  var el = {};
  var canvas = null;
  var ctx = null;
  var cell = 32;
  var pad = 24;
  var cssSize = 520;
  var dpr = 1;

  /* --------------------------------------------------------- 宿主桥接层 */

  function bridge() {
    var api = null;
    if (typeof window !== 'undefined' && window.KuroSkill) {
      api = window.KuroSkill;
    }
    return api;
  }

  function safeCall(fn, fallback) {
    try {
      var v = fn();
      return typeof v === 'undefined' ? fallback : v;
    } catch (err) {
      return fallback;
    }
  }

  function storageGet() {
    if (!host || !host.storage || typeof host.storage.get !== 'function') return null;
    return safeCall(function () { return host.storage.get(STORE_KEY); }, null);
  }

  function storageSet(value) {
    if (!host || !host.storage || typeof host.storage.set !== 'function') return;
    safeCall(function () { return host.storage.set(STORE_KEY, value); }, null);
  }

  function todayKey() {
    var d = new Date();
    var m = d.getMonth() + 1;
    var day = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' + m : m) + '-' + (day < 10 ? '0' + day : day);
  }

  /* ------------------------------------------------------------ 数据读写 */

  function applyStats(saved) {
    var today = todayKey();
    if (saved && typeof saved === 'object' && typeof saved.then !== 'function') {
      stats.win = Number(saved.win) || 0;
      stats.lose = Number(saved.lose) || 0;
      stats.draw = Number(saved.draw) || 0;
      stats.streak = Number(saved.streak) || 0;
      stats.bestStreak = Number(saved.bestStreak) || 0;
      stats.date = String(saved.date || today);
      if (stats.date !== today) {
        stats.win = 0;
        stats.lose = 0;
        stats.draw = 0;
        stats.streak = 0;
        stats.date = today;
        saveStats();
      }
    } else {
      stats.date = today;
    }
    paintStats();
  }

  function loadStats() {
    var saved = storageGet();
    if (saved && typeof saved.then === 'function') {
      saved.then(applyStats, function () { applyStats(null); });
      return;
    }
    applyStats(saved);
  }

  function saveStats() {
    storageSet({
      date: stats.date,
      win: stats.win,
      lose: stats.lose,
      draw: stats.draw,
      streak: stats.streak,
      bestStreak: stats.bestStreak
    });
  }

  function paintStats() {
    el.nWin.textContent = String(stats.win);
    el.nLose.textContent = String(stats.lose);
    el.nStreak.textContent = String(stats.streak);
    el.nMoves.textContent = String(state.history.length);
  }

  /* -------------------------------------------------------------- 棋盘层 */

  function idx(x, y) {
    return y * N + x;
  }

  function inside(x, y) {
    return x >= 0 && y >= 0 && x < N && y < N;
  }

  function stoneAt(x, y) {
    if (!inside(x, y)) return -1;
    return state.board[idx(x, y)];
  }

  function foeColor() {
    return 3 - state.myColor;
  }

  function isMyTurn() {
    return state.turn === state.myColor;
  }

  function colorWord(c) {
    return c === HUMAN ? '黑' : '白';
  }

  function resetBoard() {
    if (state.replay && state.replay.timer) {
      window.clearTimeout(state.replay.timer);
    }
    if (document.body) document.body.classList.remove('replaying');
    state.board = new Int8Array(N * N);
    state.history = [];
    state.turn = HUMAN;       // 黑永远先走；我是不是黑由 myColor 决定
    state.over = false;
    state.result = '';
    state.winLine = null;
    state.lastMove = null;
    state.hover = null;
    state.thinking = false;
    state.qi = 0;
    state.skill = '';
    state.pending = null;
    state.chainLeft = 0;
    state.peerChain = false;
    state.block = null;
    state.lastPoke = null;
    state.replay = null;
    state.catQi = 0;
    state.log = [];
    state.fx = null;
    state.replayPokes = null;
    state.practice = false;
    state.puzzleLeft = 0;
    if (el.btnReplay) el.btnReplay.classList.add('hidden');
    if (el.replay) el.replay.classList.add('hidden');
    if (el.puzzle) el.puzzle.classList.add('hidden');
    // 先手优势补偿：白（后手）开局带 1 点势，黑白双方各轮一次正好抵平；纯棋局没有势
    if (state.mode === 'live' && state.rules === 'skill' && state.myColor === CAT) state.qi = 1;
    // 单人练手：猫执白，同样补 1 点势，跟联机同一套补偿
    if (state.mode !== 'live' && state.rules === 'skill') state.catQi = 1;
    // 上局输了或和了，单人局带 1 点势进这一局（联机不同步，避免两边势对不上）
    if (state.mode !== 'live' && state.rules === 'skill' && state.carryQi > 0) {
      state.qi = Math.min(3, state.qi + state.carryQi);
    }
    state.carryQi = 0;
    el.btnUndo.disabled = true;
    paintQi();
    paintSkillBar();
    if (state.mode === 'live') {
      setTurnText(
        isMyTurn() ? '你先落子 · 执' + colorWord(state.myColor) : '等 ' + (live.peerNick || '对方') + ' 落子',
        colorWord(state.myColor)
      );
      if (!isMyTurn()) say('对方执黑先走，等它落子');
    } else {
      setTurnText('你执黑，先落子', 'black');
    }
    paintStats();
    draw();
  }

  function setTurnText(text, kind) {
    el.turnText.textContent = text;
    el.turnDot.className = 'turn-dot' + (kind === 'cat' ? ' cat' : kind === 'black' ? '' : ' white');
  }

  /* ------------------------------------------------------------ 落子判定 */

  function place(x, y, who, quiet) {
    if (!inside(x, y)) return false;
    if (state.board[idx(x, y)] !== EMPTY) return false;
    state.board[idx(x, y)] = who;
    state.history.push({ x: x, y: y, p: who });
    state.lastMove = { x: x, y: y };
    if (!quiet) state.log.push({ t: 'move', x: x, y: y, p: who, q: state.qi });
    return true;
  }

  function removeLast() {
    var last = state.history.pop();
    if (!last) return null;
    state.board[idx(last.x, last.y)] = EMPTY;
    // 日志只增：悔棋时把最后一条对应的落子事件摘掉，复盘才跟得上
    for (var i = state.log.length - 1; i >= 0; i -= 1) {
      var ev = state.log[i];
      if (ev.t === 'move' && ev.x === last.x && ev.y === last.y) {
        state.log.splice(i, 1);
        break;
      }
    }
    var prev = state.history.length ? state.history[state.history.length - 1] : null;
    state.lastMove = prev ? { x: prev.x, y: prev.y } : null;
    return last;
  }

  var DIRS = [
    [1, 0],
    [0, 1],
    [1, 1],
    [1, -1]
  ];

  function collectLine(x, y, dx, dy, who) {
    var cells = [{ x: x, y: y }];
    var i;
    var nx;
    var ny;

    nx = x + dx;
    ny = y + dy;
    for (i = 0; i < 4; i++) {
      if (!inside(nx, ny) || stoneAt(nx, ny) !== who) break;
      cells.push({ x: nx, y: ny });
      nx += dx;
      ny += dy;
    }

    nx = x - dx;
    ny = y - dy;
    for (i = 0; i < 4; i++) {
      if (!inside(nx, ny) || stoneAt(nx, ny) !== who) break;
      cells.unshift({ x: nx, y: ny });
      nx -= dx;
      ny -= dy;
    }

    return cells;
  }

  function findWin(x, y, who) {
    for (var d = 0; d < DIRS.length; d++) {
      var line = collectLine(x, y, DIRS[d][0], DIRS[d][1], who);
      if (line.length >= 5) return line.slice(0, 5);
    }
    return null;
  }

  /* ------------------------------------------------------------ 棋型评分 */

  function countShape(x, y, who, dx, dy) {
    var count = 1;
    var open = 0;
    var step;
    var nx;
    var ny;

    nx = x + dx;
    ny = y + dy;
    for (step = 1; step <= 4; step++) {
      if (!inside(nx, ny)) break;
      var v = stoneAt(nx, ny);
      if (v === who) {
        count++;
      } else {
        if (v === EMPTY) open++;
        break;
      }
      nx += dx;
      ny += dy;
    }

    nx = x - dx;
    ny = y - dy;
    for (step = 1; step <= 4; step++) {
      if (!inside(nx, ny)) break;
      var u = stoneAt(nx, ny);
      if (u === who) {
        count++;
      } else {
        if (u === EMPTY) open++;
        break;
      }
      nx -= dx;
      ny -= dy;
    }

    return { count: count, open: open };
  }

  function shapeValue(count, open) {
    if (count >= 5) return 1000000;
    if (count === 4) {
      if (open >= 2) return 120000;
      if (open === 1) return 15000;
      return 0;
    }
    if (count === 3) {
      if (open >= 2) return 9500;
      if (open === 1) return 950;
      return 0;
    }
    if (count === 2) {
      if (open >= 2) return 720;
      if (open === 1) return 95;
      return 0;
    }
    if (open >= 2) return 42;
    if (open === 1) return 9;
    return 0;
  }

  // 假设 who 落在 (x,y)，这一步自成的棋型分（不含对手因素）
  function attackScore(x, y, who) {
    var total = 0;
    var fours = 0;
    var threes = 0;

    for (var d = 0; d < DIRS.length; d++) {
      var shape = countShape(x, y, who, DIRS[d][0], DIRS[d][1]);
      total += shapeValue(shape.count, shape.open);
      if (shape.count === 4 && shape.open > 0) fours++;
      if (shape.count === 3 && shape.open >= 2) threes++;
    }

    if (fours >= 2) total += 90000;      // 双四
    if (fours >= 1 && threes >= 1) total += 60000;  // 四三
    if (threes >= 2) total += 22000;     // 双活三

    var cx = Math.abs(x - (N - 1) / 2);
    var cy = Math.abs(y - (N - 1) / 2);
    total += (14 - cx - cy) * 3;         // 轻微居中偏好

    return total;
  }

  function hasFive(x, y, who) {
    return !!findWin(x, y, who);
  }

  /* ------------------------------------------------------------ 候选点集 */

  function candidates() {
    var list = [];
    if (!state.history.length) {
      var c = (N - 1) / 2;
      list.push({ x: c, y: c });
      return list;
    }

    var seen = new Int8Array(N * N);
    for (var i = 0; i < state.history.length; i++) {
      var h = state.history[i];
      for (var dx = -2; dx <= 2; dx++) {
        for (var dy = -2; dy <= 2; dy++) {
          var x = h.x + dx;
          var y = h.y + dy;
          if (!inside(x, y)) continue;
          if (state.board[idx(x, y)] !== EMPTY) continue;
          if (state.lastPoke && state.lastPoke.x === x && state.lastPoke.y === y) continue;
          if (seen[idx(x, y)]) continue;
          seen[idx(x, y)] = 1;
          list.push({ x: x, y: y });
        }
      }
    }
    return list;
  }

  /* ------------------------------------------------------------ 猫的大脑 */

  function chooseMove() {
    var conf = LEVELS[state.level] || LEVELS.normal;
    var pool = candidates();
    if (!pool.length) return null;

    var i;
    var p;

    // 1. 自己能连五，直接赢
    for (i = 0; i < pool.length; i++) {
      p = pool[i];
      if (hasFive(p.x, p.y, CAT)) return p;
    }

    // 本回合猫刚点穴封住的点留给封锁效果，避免同回合自落该格白花 2 势
    if (state.block && pool.length > 1) {
      var filtered = pool.filter(function (pt) {
        return pt.x !== state.block.x || pt.y !== state.block.y;
      });
      if (filtered.length) pool = filtered;
    }

    // 2. 玩家下一手能连五，必须堵
    for (i = 0; i < pool.length; i++) {
      p = pool[i];
      if (hasFive(p.x, p.y, HUMAN)) return p;
    }

    // 3. 打分排序
    var scored = [];
    for (i = 0; i < pool.length; i++) {
      p = pool[i];
      var mine = attackScore(p.x, p.y, CAT);
      var theirs = attackScore(p.x, p.y, HUMAN);
      var total = mine + theirs * conf.defend + Math.random() * 12;
      scored.push({ x: p.x, y: p.y, total: total, mine: mine, theirs: theirs });
    }

    scored.sort(function (a, b) { return b.total - a.total; });

    // 陪玩档：留下一点人性化的失误
    if (conf.slack > 0 && Math.random() < conf.slack) {
      var loose = scored.slice(0, Math.max(3, conf.pick + 3));
      return loose[Math.floor(Math.random() * loose.length)];
    }

    var shortlist = scored.slice(0, conf.pick);

    if (!conf.look) {
      return shortlist[Math.floor(Math.random() * Math.min(2, shortlist.length))];
    }

    // 认真 / 不让棋：对前几个候选做一步预判
    var best = null;
    var bestValue = -Infinity;

    for (i = 0; i < shortlist.length; i++) {
      var cand = shortlist[i];
      var value = cand.total;
      if (conf.look) {
        state.board[idx(cand.x, cand.y)] = CAT;
        var threat = bestReplyScore(HUMAN);
        state.board[idx(cand.x, cand.y)] = EMPTY;
        value -= threat * (conf.defend - 0.16);
      }
      if (value > bestValue) {
        bestValue = value;
        best = cand;
      }
    }

    return best || shortlist[0];
  }

  /* ------------------------------------------------------- 猫的势与招 */

  function catAddQi(x, y) {
    var press = adjacentToFoe(x, y);
    state.catQi = Math.min(QI_MAX, state.catQi + (press ? 2 : 1));
    paintCatQi();
  }

  function catGreed(conf) {
    var g = conf && conf.greed !== undefined ? conf.greed : 0.8;
    return Math.random() < g;
  }

  // 人下一手最狠的落点，够成四/活三才值得点住
  function catPokeTarget() {
    var pool = candidates();
    var best = null;
    var bestScore = 0;
    for (var i = 0; i < pool.length; i += 1) {
      var p = pool[i];
      if (hasFive(p.x, p.y, CAT)) return null;   // 自己能连五，先赢再谈封
      var s = attackScore(p.x, p.y, HUMAN);
      if (s > bestScore) { bestScore = s; best = p; }
    }
    return bestScore >= 12000 ? best : null;
  }

  // 人最近几手里参与活三以上的子，提掉最划算
  function catTakeTarget() {
    var last = lastStone();
    var best = null;
    var bestLen = 0;
    for (var i = state.history.length - 1; i >= 0 && i > state.history.length - 6; i -= 1) {
      var h = state.history[i];
      if (h.p !== HUMAN) continue;
      if (last && last.x === h.x && last.y === h.y) continue;
      var lenMax = 0;
      for (var d = 0; d < DIRS.length; d += 1) {
        var line = collectLine(h.x, h.y, DIRS[d][0], DIRS[d][1], HUMAN);
        if (line.length > lenMax) lenMax = line.length;
      }
      if (lenMax > bestLen) { bestLen = lenMax; best = h; }
    }
    return bestLen >= 3 ? best : null;
  }

  // 挪子：只挪「一步就能更凶」的自己那子
  function catShiftPlan() {
    var last = lastStone();
    var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    var best = null;
    var bestGain = 0;
    for (var y = 0; y < N; y += 1) {
      for (var x = 0; x < N; x += 1) {
        if (state.board[idx(x, y)] !== CAT) continue;
        if (last && last.x === x && last.y === y) continue;
        var before = attackScore(x, y, CAT);
        for (var d = 0; d < dirs.length; d += 1) {
          var nx = x + dirs[d][0];
          var ny = y + dirs[d][1];
          if (!inside(nx, ny) || state.board[idx(nx, ny)] !== EMPTY) continue;
          if (state.lastPoke && state.lastPoke.x === nx && state.lastPoke.y === ny) continue;
          var gain = attackScore(nx, ny, CAT) - before;
          if (gain > bestGain) {
            bestGain = gain;
            best = { fx: x, fy: y, tx: nx, ty: ny };
          }
        }
      }
    }
    return bestGain >= 8000 ? best : null;
  }

  // 落子后的统一收尾：判胜负，再把回合交回人
  function catFinish(x, y) {
    paintStats();
    paintQi();
    draw();
    var line = findWin(x, y, CAT);
    if (line) { endGame('lose', line); return true; }
    if (state.history.length >= N * N) { endGame('draw', null); return true; }
    state.turn = state.myColor;
    setTurnText('轮到你', 'black');
    el.btnUndo.disabled = state.history.length < 2;
    return false;
  }

  // 点穴不占回合：封住人下一手最狠的点，然后猫照常落子
  function catPokeMaybe(conf) {
    if (state.rules !== 'skill') return null;
    if (state.catQi < SKILLS.poke.cost) return null;
    if (!catGreed(conf)) return null;
    var t = catPokeTarget();
    if (!t) return null;
    state.catQi -= SKILLS.poke.cost;
    state.block = t;
    state.log.push({ t: 'poke', x: t.x, y: t.y, by: CAT });
    say('猫点了你一手，那儿先别下');
    setTurnText('猫点了 ' + t.x + ',' + t.y + ' · 这一手落不进去', 'cat');
    flashCell(t.x, t.y, 'hit');
    paintQi();
    draw();
    return t;
  }

  // 占了回合的那一手：借势 / 提子 / 连珠 / 挪子。返回 true 表示这一手已经用完
  function catTurnSkill(conf) {
    if (state.rules !== 'skill' || !catGreed(conf)) return false;

    // 1. 被人点住：那格对猫有活三级别的价值，才值得花 6 点借势占下来
    var lp = state.lastPoke;
    if (lp && state.catQi >= SKILLS.borrow.cost && attackScore(lp.x, lp.y, CAT) >= 18000) {
      state.catQi -= SKILLS.borrow.cost;
      state.lastPoke = null;
      if (!place(lp.x, lp.y, CAT)) return false;
      say('猫借了你点的格，反手落子');
      setTurnText('猫借你的点落子', 'cat');
      flashCell(lp.x, lp.y, 'move');
      catFinish(lp.x, lp.y);
      return true;
    }

    // 2. 提子：人那边已成苗头的子，六点势提掉
    if (state.catQi >= SKILLS.take.cost) {
      var tt = catTakeTarget();
      if (tt) {
        state.catQi -= SKILLS.take.cost;
        state.lastPoke = null;
        removeAt(tt.x, tt.y);
        state.log.push({ t: 'take', x: tt.x, y: tt.y, by: CAT });
        state.qi = Math.min(QI_MAX, state.qi + 2);
        paintQi();
        draw();
        flashCell(tt.x, tt.y, 'steal', HUMAN);
        say('猫提了你一子，补你 2 点势');
        setTurnText('猫提了你一子 · 补你 2 势', 'cat');
        state.turn = state.myColor;
        el.btnUndo.disabled = state.history.length < 2;
        return true;
      }
    }

    // 3. 连珠：人那边威胁够大，四点势抢一手两子
    if (state.catQi >= SKILLS.chain.cost && bestReplyScore(HUMAN) >= 20000) {
      var first = chooseMove();
      if (first && place(first.x, first.y, CAT)) {
        state.catQi -= SKILLS.chain.cost;
        state.log.push({ t: 'chain', by: CAT });
        say('猫用了连珠，一回合两子');
        paintStats();
        draw();
        var fLine = findWin(first.x, first.y, CAT);
        if (fLine) { state.lastPoke = null; endGame('lose', fLine); return true; }
        var second = chooseMove();
        state.lastPoke = null;
        if (second && place(second.x, second.y, CAT)) {
          setTurnText('猫连珠落了两子', 'cat');
          flashCell(second.x, second.y, 'hit');
          catFinish(second.x, second.y);
          return true;
        }
        catFinish(first.x, first.y);
        return true;
      }
    }

    // 4. 挪子：挪一步能把价值抬上去才花这三点
    if (state.catQi >= SKILLS.shift.cost) {
      var sh = catShiftPlan();
      if (sh) {
        state.catQi -= SKILLS.shift.cost;
        state.lastPoke = null;
        removeAt(sh.fx, sh.fy);
        place(sh.tx, sh.ty, CAT, true);
        state.log.push({ t: 'shift', fx: sh.fx, fy: sh.fy, tx: sh.tx, ty: sh.ty, by: CAT });
        say('猫挪了一子，位置更凶了');
        setTurnText('猫挪子', 'cat');
        flashCell(sh.tx, sh.ty, 'move');
        catFinish(sh.tx, sh.ty);
        return true;
      }
    }

    return false;
  }

  /* 这一手大概会用招吗？用招时多停 300ms，让人看得出它在算计 */
  function catWillSkill(conf) {
    if (state.rules !== 'skill' || !catGreed(conf)) return false;
    if (state.lastPoke && state.catQi >= SKILLS.borrow.cost) return true;
    if (state.catQi >= SKILLS.take.cost && catTakeTarget()) return true;
    if (state.catQi >= SKILLS.chain.cost && bestReplyScore(HUMAN) >= 20000) return true;
    if (state.catQi >= SKILLS.poke.cost && catPokeTarget()) return true;
    return false;
  }

  // 假设轮到 who 走，他这一手能拿到的最高分（用于评估威胁）
  function bestReplyScore(who) {
    var pool = candidates();
    var best = 0;
    for (var i = 0; i < pool.length; i++) {
      var p = pool[i];
      var s = attackScore(p.x, p.y, who);
      if (s > best) best = s;
      if (best >= 1000000) return best;
    }
    return best;
  }

  /* ------------------------------------------------------------ 回合流程 */

  function foeLastStone() {
    for (var i = state.history.length - 1; i >= 0; i -= 1) {
      if (state.history[i].p === foeColor()) return state.history[i];
    }
    return null;
  }

  // 贴身涨势：落在对面刚那手的一圈邻点上，额外再涨 1 点势
  function adjacentToFoe(x, y) {
    var f = foeLastStone();
    if (!f) return false;
    return Math.abs(f.x - x) <= 1 && Math.abs(f.y - y) <= 1;
  }

  function placeHuman(x, y) {
    if (state.block && state.block.x === x && state.block.y === y) {
      toast('这里被点住了，换一处落子');
      return false;
    }
    var press = state.rules === 'skill' && adjacentToFoe(x, y);
    if (!place(x, y, state.myColor)) return false;
    if (state.block) {
      state.block = null;
      paintSkillBar();
    }
    if (state.rules === 'skill') {
      state.qi = Math.min(QI_MAX, state.qi + (press ? 2 : 1));
      if (press) say('贴上去打，多涨一点势');
    }
    paintQi();
    return true;
  }

  function passTurn() {
    if (state.mode === 'live') {
      state.turn = foeColor();
      el.btnUndo.disabled = true;
      setTurnText('等 ' + (live.peerNick || '对方') + ' 落子', colorWord(foeColor()));
      paintSkillBar();
      return;
    }
    state.turn = CAT;
    setTurnText('猫在思考…', 'cat');
    say(pick(LINES.catThink));
    el.btnUndo.disabled = true;
    paintSkillBar();
    thinkAndPlay();
  }

  function humanMove(x, y) {
    if (state.over || state.thinking) return;
    if (!isMyTurn()) return;
    if (!placeHuman(x, y)) return;

    paintStats();
    draw();

    if (state.mode === 'live') sendMsg({ t: 'gm_move', x: x, y: y });

    var line = findWin(x, y, state.myColor);
    if (line) {
      endGame('win', line);
      return;
    }
    if (state.history.length >= N * N) {
      endGame('draw', null);
      return;
    }

    if (state.chainLeft > 0) {
      state.chainLeft -= 1;
      setTurnText('连珠 · 再落一子', colorWord(state.myColor));
      say('连珠，还有一子');
      el.btnUndo.disabled = true;
      paintSkillBar();
      return;
    }

    // 残局练习：八手之内没连成，就算没解出来
    if (state.puzzleLeft > 0) {
      state.puzzleLeft -= 1;
      if (state.puzzleLeft <= 0) {
        state.over = true;
        state.practice = true;
        state.puzzleLeft = 0;
        setTurnText('八手到了，这题没解出来', 'white');
        say('八手到了。要不换一处残局？');
        el.btnUndo.disabled = true;
        if (el.btnReplay) el.btnReplay.classList.remove('hidden');
        draw();
        return;
      }
      setTurnText('残局 · 还剩 ' + state.puzzleLeft + ' 手', colorWord(state.myColor));
    }

    passTurn();
  }

  // 联机：收到对面落子
  function peerMove(x, y) {
    if (state.mode !== 'live') return;
    if (state.over) return;
    if (isMyTurn()) return;
    if (!place(x, y, foeColor())) return;
    if (state.lastPoke) state.lastPoke = null;

    paintStats();
    draw();

    var line = findWin(x, y, foeColor());
    if (line) {
      endGame('lose', line);
      return;
    }
    if (state.history.length >= N * N) {
      endGame('draw', null);
      return;
    }

    if (state.peerChain) {
      state.peerChain = false;
      state.turn = foeColor();
      setTurnText((live.peerNick || '对面') + ' 连珠，还有一子', colorWord(foeColor()));
      restStone();
      return;
    }

    state.turn = state.myColor;
    el.btnUndo.disabled = true;
    setTurnText('轮到你 · 执' + colorWord(state.myColor), colorWord(state.myColor));
    say(pick(LINES.afterCat));
    restStone();
  }

  function restStone() {
    if (!state.over && state.history.length > 0) {
      var h = state.history[state.history.length - 1];
      state.lastMove = { x: h.x, y: h.y };
    }
    paintSkillBar();
  }

  /* ------------------------------------------------------------ 技能 */

  function qiEnough(k) {
    return !!SKILLS[k] && state.qi >= SKILLS[k].cost;
  }

  function canUseSkill() {
    return state.rules === 'skill' && !state.over && isMyTurn() && !state.thinking && state.chainLeft === 0;
  }

  function paintQi() {
    if (el.qiCount) el.qiCount.textContent = String(state.qi);
    if (el.qiDots) {
      var dots = el.qiDots.children;
      for (var i = 0; i < dots.length; i++) dots[i].classList.toggle('on', i < state.qi);
      // 攒满：六滴汇成一笔
      el.qiDots.classList.toggle('full', state.rules === 'skill' && state.qi >= QI_MAX);
    }
    paintCatQi();
    paintSkillBar();
  }

  /* 单人技能局时把猫的势也摆出来，好让人看得出它什么时候攒够了招 */
  function paintCatQi() {
    if (!el.qiFoe) return;
    var show = state.mode !== 'live' && state.rules === 'skill';
    el.qiFoe.classList.toggle('hidden', !show);
    if (!show) return;
    el.qiFoe.textContent = '猫 ' + state.catQi;
    el.qiFoe.classList.toggle('armed', state.catQi >= 2);
  }

  function paintSkillBar() {
    if (el.skills) el.skills.classList.toggle('hidden', state.rules !== 'skill');
    if (!el.skillBtns) return;
    var btns = el.skillBtns.children;
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i];
      var k = b.getAttribute('data-skill');
      if (!k || !SKILLS[k]) continue;
      var need = SKILLS[k].cost;
      var extraOk = k === 'borrow' ? !!state.block : true;
      b.disabled = !canUseSkill() || state.qi < need || !extraOk;
      b.classList.toggle('on', state.skill === k);
    }
    if (el.skills) el.skills.classList.toggle('armed', !!state.skill);
  }

  function setSkill(k) {
    if (ruleLocked()) return;
    if (!SKILLS[k]) return;
    if (state.skill === k) {
      clearSkill();
      return;
    }
    if (state.over) return;
    if (state.chainLeft > 0) {
      toast('连珠这一手还没落完');
      return;
    }
    if (!isMyTurn()) {
      toast('等轮到你再放');
      return;
    }
    if (state.qi < SKILLS[k].cost) {
      toast('势不够 · ' + SKILLS[k].name + ' 要 ' + SKILLS[k].cost + ' 点');
      return;
    }
    if (k === 'borrow' && !state.block) {
      toast('借势要等对面点住你');
      return;
    }
    if (k === 'chain') {
      state.qi -= SKILLS[k].cost;
      state.skill = '';
      state.chainLeft = 1;
      state.log.push({ t: 'chain', by: state.myColor });
      sendMsg({ t: 'gm_skill', k: 'chain' });
      setTurnText('连珠 · 再落一子', colorWord(state.myColor));
      say('连珠，这一手能落两子');
      paintQi();
      return;
    }
    state.skill = k;
    state.pending = null;
    setTurnText(SKILLS[k].hint, colorWord(state.myColor));
    paintSkillBar();
    draw();
  }

  function clearSkill() {
    state.skill = '';
    state.pending = null;
    paintSkillBar();
    setTurnText(
      isMyTurn() ? '轮到你 · 执' + colorWord(state.myColor) : '等 ' + (live.peerNick || '对面') + ' 落子',
      colorWord(isMyTurn() ? state.myColor : foeColor())
    );
    draw();
  }

  function removeAt(x, y) {
    state.board[idx(x, y)] = EMPTY;
    for (var i = state.history.length - 1; i >= 0; i -= 1) {
      if (state.history[i].x === x && state.history[i].y === y) {
        state.history.splice(i, 1);
        break;
      }
    }
    restStone();
  }

  function lastStone() {
    return state.history.length ? state.history[state.history.length - 1] : null;
  }

  function handleSkillClick(g) {
    var k = state.skill;
    var v = stoneAt(g.x, g.y);

    if (k === 'poke') {
      if (v !== EMPTY) {
        toast('点穴要落在空点上');
        return;
      }
      state.qi -= SKILLS.poke.cost;
      state.skill = '';
      state.lastPoke = { x: g.x, y: g.y };
      state.log.push({ t: 'poke', x: g.x, y: g.y, by: state.myColor });
      sendMsg({ t: 'gm_skill', k: 'poke', x: g.x, y: g.y });
      say('点住 ' + g.x + ',' + g.y + '，对面下一手落不进来');
      paintQi();
      draw();
      return;
    }

    if (k === 'borrow') {
      if (!state.block) {
        toast('对面没点你，借不到势');
        return;
      }
      if (state.block.x !== g.x || state.block.y !== g.y) {
        toast('借势就落在他点住的那一格');
        return;
      }
      if (!place(g.x, g.y, state.myColor)) return;
      state.block = null;
      state.lastPoke = null;
      state.qi = Math.max(0, state.qi - SKILLS.borrow.cost);
      state.skill = '';
      sendMsg({ t: 'gm_skill', k: 'borrow', x: g.x, y: g.y });
      say('借了他的点，反手落子');
      paintStats();
      paintQi();
      draw();
      var bLine = findWin(g.x, g.y, state.myColor);
      if (bLine) {
        endGame('win', bLine);
        return;
      }
      if (state.history.length >= N * N) {
        endGame('draw', null);
        return;
      }
      passTurn();
      return;
    }

    if (k === 'take') {
      if (v !== foeColor()) {
        toast('提子要选对面的子');
        return;
      }
      var last = lastStone();
      if (last && last.x === g.x && last.y === g.y) {
        toast('对面刚落的这手提不动');
        return;
      }
      removeAt(g.x, g.y);
      state.block = null;
      state.qi -= SKILLS.take.cost;
      state.skill = '';
      state.log.push({ t: 'take', x: g.x, y: g.y, by: state.myColor });
      sendMsg({ t: 'gm_skill', k: 'take', x: g.x, y: g.y });
      say('提掉对面一子，这一回合就用在这儿了');
      flashCell(g.x, g.y, 'steal', foeColor());
      paintStats();
      paintQi();
      draw();
      passTurn();
      return;
    }

    if (k === 'shift') {
      if (!state.pending) {
        if (v !== state.myColor) {
          toast('先选自己的一颗子');
          return;
        }
        var own = lastStone();
        if (own && own.x === g.x && own.y === g.y) {
          toast('刚落的这手挪不动');
          return;
        }
        state.pending = { x: g.x, y: g.y };
        toast('再点一个相邻空点');
        draw();
        return;
      }
      if (v !== EMPTY) {
        toast('要挪到空点上');
        return;
      }
      if (state.block && state.block.x === g.x && state.block.y === g.y) {
        toast('这里被点住了，换一处空点');
        return;
      }
      var pf = state.pending;
      if (Math.abs(pf.x - g.x) + Math.abs(pf.y - g.y) !== 1) {
        toast('只能向正相邻空点挪一格');
        return;
      }
      removeAt(pf.x, pf.y);
      place(g.x, g.y, state.myColor, true);
      state.block = null;
      state.log.push({ t: 'shift', fx: pf.x, fy: pf.y, tx: g.x, ty: g.y, by: state.myColor });
      state.qi -= SKILLS.shift.cost;
      state.skill = '';
      state.pending = null;
      sendMsg({ t: 'gm_skill', k: 'shift', fx: pf.x, fy: pf.y, tx: g.x, ty: g.y });
      say('挪一格，换个势');
      flashCell(g.x, g.y, 'move');
      paintStats();
      paintQi();
      draw();
      var ln = findWin(g.x, g.y, state.myColor);
      if (ln) {
        endGame('win', ln);
        return;
      }
      passTurn();
    }
  }

  function applyPeerSkill(msg) {
    if (state.mode !== 'live' || state.rules !== 'skill' || state.over || isMyTurn()) return false;
    var k = msg && msg.k;
    if (k === 'chain') {
      state.peerChain = true;
      state.log.push({ t: 'chain', by: foeColor() });
      say((live.peerNick || '对面') + ' 用了连珠，这一手两子');
      paintSkillBar();
      return true;
    }
    if (k === 'poke') {
      var px0 = Number(msg.x);
      var py0 = Number(msg.y);
      if (!Number.isInteger(px0) || !Number.isInteger(py0) || !inside(px0, py0) || stoneAt(px0, py0) !== EMPTY) return false;
      state.block = { x: px0, y: py0 };
      state.log.push({ t: 'poke', x: px0, y: py0, by: foeColor() });
      say('对面点住了 ' + px0 + ',' + py0);
      flashCell(px0, py0, 'hit');
      paintSkillBar();
      draw();
      return true;
    }
    if (k === 'take') {
      var tx0 = Number(msg.x);
      var ty0 = Number(msg.y);
      if (!Number.isInteger(tx0) || !Number.isInteger(ty0) || !inside(tx0, ty0) || stoneAt(tx0, ty0) !== state.myColor) return false;
      removeAt(tx0, ty0);
      state.lastPoke = null;
      state.log.push({ t: 'take', x: tx0, y: ty0, by: foeColor() });
      state.qi = Math.min(QI_MAX, state.qi + 2);
      paintStats();
      paintQi();
      draw();
      flashCell(tx0, ty0, 'steal', state.myColor);
      toast('对面提了你 ' + tx0 + ',' + ty0 + ' 的子，补你 2 点势');
      say('对面提了你一子，补你 2 点势');
      return true;
    }
    if (k === 'borrow') {
      var bx0 = Number(msg.x);
      var by0 = Number(msg.y);
      if (!Number.isInteger(bx0) || !Number.isInteger(by0) || !inside(bx0, by0) || stoneAt(bx0, by0) !== EMPTY) return false;
      state.lastPoke = null;
      if (!place(bx0, by0, foeColor())) return false;
      paintStats();
      paintQi();
      draw();
      say('他借了你点的格，反手落子');
      var bl = findWin(bx0, by0, foeColor());
      if (bl) endGame('lose', bl);
      else if (state.history.length >= N * N) endGame('draw', null);
      return true;
    }
    if (k === 'shift') {
      var fx0 = Number(msg.fx);
      var fy0 = Number(msg.fy);
      var sx0 = Number(msg.tx);
      var sy0 = Number(msg.ty);
      if (
        !Number.isInteger(fx0) || !Number.isInteger(fy0) ||
        !Number.isInteger(sx0) || !Number.isInteger(sy0) ||
        !inside(fx0, fy0) || !inside(sx0, sy0) ||
        stoneAt(fx0, fy0) !== foeColor() || stoneAt(sx0, sy0) !== EMPTY
      ) return false;
      removeAt(fx0, fy0);
      place(sx0, sy0, foeColor(), true);
      state.lastPoke = null;
      state.log.push({ t: 'shift', fx: fx0, fy: fy0, tx: sx0, ty: sy0, by: foeColor() });
      paintStats();
      draw();
      flashCell(sx0, sy0, 'move');
      toast('对面挪了一子到 ' + sx0 + ',' + sy0);
      var ln = findWin(sx0, sy0, foeColor());
      if (ln) endGame('lose', ln);
      return true;
    }
    return false;
  }

  function thinkAndPlay() {
    state.thinking = true;
    var conf = LEVELS[state.level] || LEVELS.normal;
    var delay = THINK_MIN + Math.random() * (THINK_MAX - THINK_MIN);
    // 要放招的这手多停 300ms，别让它看起来像瞬间作弊
    if (state.rules === 'skill' && catWillSkill(conf)) delay += 300;

    window.setTimeout(function () {
      if (state.over) {
        state.thinking = false;
        return;
      }

      // 单人技能局：猫也会攒势放招。点穴不占回合，其余四招占回合
      var poked = null;
      if (state.rules === 'skill') {
        poked = catPokeMaybe(conf);
        if (catTurnSkill(conf)) {
          state.thinking = false;
          return;
        }
      }

      var move = chooseMove();
      state.thinking = false;

      if (!move) {
        endGame('draw', null);
        return;
      }

      place(move.x, move.y, CAT);
      if (state.lastPoke) state.lastPoke = null;
      if (state.rules === 'skill') catAddQi(move.x, move.y);
      paintStats();
      draw();

      if (catFinish(move.x, move.y)) return;
      if (poked) {
        setTurnText('轮到你 · 猫点住了 ' + poked.x + ',' + poked.y, 'black');
      } else {
        setTurnText('轮到你', 'black');
        say(pick(LINES.afterCat));
      }
    }, delay);
  }

  function endGame(result, line) {
    if (state.over) return;
    state.over = true;
    state.result = result;
    state.winLine = line;
    state.thinking = false;
    state.puzzleLeft = 0;
    el.btnUndo.disabled = true;

    if (result === 'win') {
      if (!state.practice) {
        stats.win++;
        stats.streak++;
        if (stats.streak > stats.bestStreak) stats.bestStreak = stats.streak;
      }
      setTurnText('你赢了', 'black');
      say(pick(state.mode === 'live' ? LINES.liveWin : LINES.playerWin));
    } else if (result === 'lose') {
      if (!state.practice) {
        stats.lose++;
        stats.streak = 0;
      }
      setTurnText(state.mode === 'live' ? (live.peerNick || '对面') + ' 赢了' : '猫赢了', 'cat');
      say(pick(state.mode === 'live' ? LINES.liveLose : LINES.catWin));
    } else {
      if (!state.practice) {
        stats.draw++;
      }
      setTurnText('和棋', 'white');
      say(pick(LINES.draw));
    }

    if (state.mode === 'live') sendMsg({ t: 'gm_res', r: result });

    if (!state.practice) {
      // 输或和：下一局带 1 点势回来（仅正式局生效）
      state.carryQi = result === 'win' ? 0 : 1;
      saveStats();
    } else {
      setTurnText((result === 'win' ? '你赢了' : result === 'lose' ? '猫赢了' : '和棋') + ' · 练习局不计战绩', 'white');
    }
    paintStats();
    draw();
    if (el.btnReplay) el.btnReplay.classList.remove('hidden');
  }

  /* 复盘：按这一局的事件日志（落子 / 点穴 / 提子 / 挪子 / 连珠）重放一遍，纯本地不改结果 */
  function replayGame() {
    if (state.replay) {
      toast('正在回放');
      return;
    }
    if (!state.log.length) {
      toast('这局还没落子');
      return;
    }
    var seq = state.log.slice();
    state.replay = {
      seq: seq,
      i: 0,
      win: state.winLine,
      res: state.result,
      over: state.over === true,
      board: state.board.slice(),
      history: state.history.slice(),
      lastMove: state.lastMove,
      auto: true,
      timer: null
    };
    state.board = new Int8Array(N * N);
    state.history = [];
    state.lastMove = null;
    state.winLine = null;
    state.skill = '';
    state.block = null;
    state.lastPoke = null;
    state.pending = null;
    state.over = false;
    state.replayPokes = [];
    state.fx = null;
    paintQi();
    paintSkillBar();
    draw();
    setTurnText('复盘 0 / ' + seq.length, 'white');
    if (el.replay) el.replay.classList.remove('hidden');
    if (document.body) document.body.classList.add('replaying');
    if (el.replayInfo) el.replayInfo.textContent = '第 0 / ' + seq.length + ' 手';
    if (el.rpAuto) el.rpAuto.classList.add('on');
    replayStep();
  }

  /* 一个事件往回放盘面上执行一次，返回这步的文案 */
  function applyReplayEvent(ev) {
    var note = '';
    var i;
    if (ev.t === 'move') {
      state.board[idx(ev.x, ev.y)] = ev.p;
      state.history.push({ x: ev.x, y: ev.y, p: ev.p });
      state.lastMove = { x: ev.x, y: ev.y };
      note = '落子 ' + ev.x + ',' + ev.y;
    } else if (ev.t === 'take') {
      state.board[idx(ev.x, ev.y)] = EMPTY;
      for (i = state.history.length - 1; i >= 0; i -= 1) {
        if (state.history[i].x === ev.x && state.history[i].y === ev.y) {
          state.history.splice(i, 1);
          break;
        }
      }
      note = '提子 ' + ev.x + ',' + ev.y;
    } else if (ev.t === 'shift') {
      state.board[idx(ev.fx, ev.fy)] = EMPTY;
      for (i = state.history.length - 1; i >= 0; i -= 1) {
        if (state.history[i].x === ev.fx && state.history[i].y === ev.fy) {
          state.history.splice(i, 1);
          break;
        }
      }
      state.board[idx(ev.tx, ev.ty)] = ev.by;
      state.history.push({ x: ev.tx, y: ev.ty, p: ev.by });
      state.lastMove = { x: ev.tx, y: ev.ty };
      note = '挪子 ' + ev.fx + ',' + ev.fy + ' → ' + ev.tx + ',' + ev.ty;
    } else if (ev.t === 'poke') {
      state.replayPokes.push({ x: ev.x, y: ev.y, by: ev.by });
      note = '点穴 ' + ev.x + ',' + ev.y;
    } else if (ev.t === 'chain') {
      note = '连珠';
    }
    return note;
  }

  /* 跳到第 k 步：从头重算一遍，前后都能走 */
  function replaySeek(k) {
    var rp = state.replay;
    if (!rp) return;
    if (rp.timer) {
      window.clearTimeout(rp.timer);
      rp.timer = null;
    }
    k = Math.max(0, Math.min(rp.seq.length, k | 0));
    state.board = new Int8Array(N * N);
    state.history = [];
    state.lastMove = null;
    state.replayPokes = [];
    var note = '';
    for (var i = 0; i < k; i += 1) note = applyReplayEvent(rp.seq[i]);
    rp.i = k;
    rp.auto = false;
    draw();
    setTurnText('复盘 ' + k + ' / ' + rp.seq.length + (note ? ' · ' + note : ''), 'white');
    if (el.replayInfo) el.replayInfo.textContent = '第 ' + k + ' / ' + rp.seq.length + ' 手';
    if (el.rpAuto) el.rpAuto.classList.remove('on');
    return note;
  }

  function replayStep() {
    var rp = state.replay;
    if (!rp) return;
    if (rp.i >= rp.seq.length) {
      rp.auto = false;
      if (el.rpAuto) el.rpAuto.classList.remove('on');
      state.winLine = rp.win;
      state.result = rp.res;
      state.over = rp.over;
      draw();
      toast('放完了，可以按「上一手」回头看');
      setTurnText(rp.res === 'win' ? '你赢了 · 复盘放完' : rp.res === 'lose' ? '这局输了 · 复盘放完' : '复盘放完', 'white');
      return;
    }
    var note = applyReplayEvent(rp.seq[rp.i]);
    rp.i += 1;
    draw();
    setTurnText('复盘 ' + rp.i + ' / ' + rp.seq.length + (note ? ' · ' + note : ''), 'white');
    if (el.replayInfo) el.replayInfo.textContent = '第 ' + rp.i + ' / ' + rp.seq.length + ' 手';
    if (rp.timer) {
      window.clearTimeout(rp.timer);
      rp.timer = null;
    }
    // 只有按了「自动放」才自己往后走，手动步进不会自己跑
    if (rp.auto) rp.timer = window.setTimeout(replayStep, 300);
  }

  /* 退出复盘：把终局盘面摆回来 */
  function replayEnd() {
    var rp = state.replay;
    if (rp && rp.timer) window.clearTimeout(rp.timer);
    state.replay = null;
    if (rp) {
      state.board = rp.board;
      state.history = rp.history;
      state.winLine = rp.win;
      state.result = rp.res;
      state.over = rp.over;
      state.lastMove = rp.lastMove;
    }
    state.replayPokes = null;
    state.fx = null;
    if (el.replay) el.replay.classList.add('hidden');
    if (el.puzzle) el.puzzle.classList.add('hidden');
    if (document.body) document.body.classList.remove('replaying');
    paintStats();
    paintQi();
    paintSkillBar();
    draw();
    setTurnText(state.result === 'win' ? '你赢了' : state.result === 'lose' ? '这局输了' : '和棋', 'white');
  }

  /* 从当前这一手续下：盘面照抄，算练习局（不计战绩），就地接着走 */
  function replayResume() {
    var rp = state.replay;
    if (!rp) return;
    if (state.mode === 'live') {
      toast('联机局不能续下，会跟对面走岔');
      return;
    }
    if (rp.i <= 0) {
      toast('先往后走一两步再续下');
      return;
    }
    if (rp.timer) window.clearTimeout(rp.timer);
    resumeFrom(rp.seq, rp.i, '接着下');
  }

  /* 把某一步的盘面铺回棋盘，就地接着走（练习局，不计战绩） */
  function resumeFrom(seq, k, tag) {
    var snap = buildAt(seq, k);
    state.replay = null;
    state.replayPokes = null;
    state.fx = null;
    state.board = snap.board;
    state.history = snap.history;
    state.lastMove = snap.lastMove;
    state.winLine = null;
    state.result = '';
    state.over = false;
    state.practice = true;
    state.puzzleLeft = 0;
    state.skill = '';
    state.pending = null;
    state.block = null;
    state.lastPoke = null;
    state.chainLeft = 0;
    state.peerChain = false;
    state.log = [];
    for (var i = 0; i < state.history.length; i += 1) {
      state.log.push({ t: 'move', x: state.history[i].x, y: state.history[i].y, p: state.history[i].p });
    }
    var blacks = 0;
    var whites = 0;
    for (var j = 0; j < state.history.length; j += 1) {
      if (state.history[j].p === HUMAN) blacks += 1;
      else whites += 1;
    }
    state.turn = blacks <= whites ? HUMAN : CAT;
    if (el.replay) el.replay.classList.add('hidden');
    if (el.puzzle) el.puzzle.classList.add('hidden');
    if (el.btnReplay) el.btnReplay.classList.add('hidden');
    if (document.body) document.body.classList.remove('replaying');
    paintStats();
    paintQi();
    paintSkillBar();
    draw();
    var note = (tag || '接着下') + ' · 练习局不计战绩';
    setTurnText(isMyTurn() ? note : '等猫落子 · ' + note, isMyTurn() ? 'black' : 'cat');
    say('从第 ' + k + ' 步接着下，这盘不算战绩');
    if (state.mode !== 'live' && !isMyTurn()) thinkAndPlay();
  }

  /* 从事件日志里快照第 k 步：不动当前棋局 */
  function buildAt(seq, k) {
    var keepBoard = state.board;
    var keepHist = state.history;
    var keepLast = state.lastMove;
    var keepPokes = state.replayPokes;
    state.board = new Int8Array(N * N);
    state.history = [];
    state.lastMove = null;
    state.replayPokes = [];
    var n = Math.max(0, Math.min(seq.length, k | 0));
    for (var i = 0; i < n; i += 1) applyReplayEvent(seq[i]);
    var snap = { board: state.board, history: state.history, lastMove: state.lastMove };
    state.board = keepBoard;
    state.history = keepHist;
    state.lastMove = keepLast;
    state.replayPokes = keepPokes;
    return snap;
  }

  function replayAutoToggle() {
    var rp = state.replay;
    if (!rp) return;
    if (rp.auto) {
      rp.auto = false;
      if (rp.timer) {
        window.clearTimeout(rp.timer);
        rp.timer = null;
      }
      if (el.rpAuto) el.rpAuto.classList.remove('on');
      return;
    }
    if (rp.i >= rp.seq.length) {
      toast('已经放完了，想看就按「上一手」');
      return;
    }
    rp.auto = true;
    if (el.rpAuto) el.rpAuto.classList.add('on');
    replayStep();
  }

  /* 残局三选：拿这一局切三处，八手内连成五子 */
  function showPuzzles() {
    var rp = state.replay;
    var seq = rp ? rp.seq : state.log;
    if (!seq || seq.length < 6) {
      toast('这局太短，切不出残局');
      return;
    }
    var lo = Math.max(3, Math.floor(seq.length * 0.35));
    var hi = Math.max(lo + 1, seq.length - 1);
    var cuts = [];
    for (var ci = 0; ci < 3; ci += 1) {
      var kk = Math.round(lo + ((hi - lo) * ci) / 2);
      if (cuts.indexOf(kk) < 0) cuts.push(kk);
    }
    if (cuts.length < 2) {
      toast('这局太短，切不出残局');
      return;
    }
    if (el.pzSub) {
      el.pzSub.textContent = '这局共 ' + seq.length + ' 步，挑一处接着走，八手内连成五子';
    }
    if (el.pzBtns) {
      el.pzBtns.innerHTML = '';
      cuts.forEach(function (k, i) {
        var b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('data-at', String(k));
        b.textContent = '残局 ' + (i + 1) + ' · 第 ' + k + ' 步';
        el.pzBtns.appendChild(b);
      });
    }
    drawPuzzleThumbs(seq, cuts);
    if (el.puzzle) el.puzzle.classList.remove('hidden');
  }

  function drawPuzzleThumbs(seq, cuts) {
    if (!el.pzBoard || !el.pzBoard.getContext) return;
    var g = el.pzBoard.getContext('2d');
    var W = 486;
    var H = 120;
    var size = 104;
    var gap = (W - size * 3) / 4;
    g.clearRect(0, 0, W, H);
    g.fillStyle = '#f6efe1';
    g.fillRect(0, 0, W, H);
    for (var t = 0; t < cuts.length; t += 1) {
      var snap = buildAt(seq, cuts[t]);
      var ox = gap + t * (size + gap);
      var oy = 8;
      var pitch = (size - 8) / (N - 1);
      g.save();
      g.translate(ox + 4, oy + 4);
      g.strokeStyle = 'rgba(120, 100, 74, 0.35)';
      g.lineWidth = 0.6;
      for (var i = 0; i < N; i += 1) {
        g.beginPath();
        g.moveTo(0, i * pitch);
        g.lineTo((N - 1) * pitch, i * pitch);
        g.moveTo(i * pitch, 0);
        g.lineTo(i * pitch, (N - 1) * pitch);
        g.stroke();
      }
      for (var y = 0; y < N; y += 1) {
        for (var x = 0; x < N; x += 1) {
          var v = snap.board[idx(x, y)];
          if (!v) continue;
          g.beginPath();
          g.arc(x * pitch, y * pitch, pitch * 0.44, 0, Math.PI * 2);
          g.fillStyle = v === HUMAN ? '#2b2622' : '#fbf8f1';
          g.fill();
          if (v !== HUMAN) {
            g.strokeStyle = 'rgba(150, 130, 104, 0.5)';
            g.lineWidth = 0.5;
            g.stroke();
          }
        }
      }
      if (snap.lastMove && inside(snap.lastMove.x, snap.lastMove.y)) {
        g.beginPath();
        g.arc(snap.lastMove.x * pitch, snap.lastMove.y * pitch, pitch * 0.7, 0, Math.PI * 2);
        g.strokeStyle = 'rgba(168, 80, 61, 0.6)';
        g.lineWidth = 1;
        g.stroke();
      }
      g.restore();
    }
  }

  function startPuzzle(k) {
    if (state.mode === 'live') {
      toast('联机局不能拿残局练');
      return;
    }
    var seq = state.replay ? state.replay.seq.slice() : state.log.slice();
    resumeFrom(seq, k, '残局');
    state.puzzleLeft = 8;
    say('八手内连成五子，解不出就再来');
    setTurnText(isMyTurn() ? '残局 · 八手内连成五子' : '等猫落子 · 残局八手内连成五子', isMyTurn() ? 'black' : 'cat');
  }

  /* -------------------------------------------------------------- 渲染 */

  function layout() {
    var wrap = canvas.parentNode;
    var w = wrap.clientWidth || 520;
    var h = wrap.clientHeight || 520;
    var cap = SIZE_PX[ui.size] || 520;
    cssSize = Math.max(240, Math.min(w, h, cap));
    cell = cssSize / (N + 0.55);
    pad = (cssSize - cell * (N - 1)) / 2;

    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.style.width = cssSize + 'px';
    canvas.style.height = cssSize + 'px';
    canvas.width = Math.round(cssSize * dpr);
    canvas.height = Math.round(cssSize * dpr);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /* ------------------------------------------------------ 外观（皮肤/尺寸/透明） */

  function applyUi() {
    if (document.body) {
      document.body.classList.remove('skin-wood', 'skin-jade', 'skin-ink', 'skin-paper', 'skin-felt');
      document.body.classList.add('skin-' + ui.skin);
      document.body.classList.toggle('fade', ui.alpha < 100);
      document.body.style.setProperty('--shell-alpha', String(ui.alpha / 100));
      document.body.style.setProperty('--board-max', SIZE_PX[ui.size] + 'px');
    }
    if (el.tray) {
      var chips = el.tray.querySelectorAll('[data-skin],[data-size],[data-alpha]');
      for (var i = 0; i < chips.length; i++) {
        var c = chips[i];
        var on = false;
        if (c.getAttribute('data-skin')) on = c.getAttribute('data-skin') === ui.skin;
        else if (c.getAttribute('data-size')) on = c.getAttribute('data-size') === ui.size;
        else on = Number(c.getAttribute('data-alpha')) === ui.alpha;
        c.classList.toggle('on', on);
      }
    }
    if (canvas && ctx) {
      layout();
      draw();
    }
    paintRules();
  }

  function loadUi() {
    var saved = safeCall(function () { return host.storage.get(UI_KEY); }, null);
    if (saved && typeof saved.then === 'function') {
      saved.then(applyUiSaved, function () { applyUiSaved(null); });
      return;
    }
    applyUiSaved(saved);
  }

  function applyUiSaved(saved) {
    if (saved && typeof saved === 'object') {
      if (SKINS[saved.skin]) ui.skin = saved.skin;
      if (SIZE_PX[saved.size]) ui.size = saved.size;
      if ([100, 85, 70].indexOf(Number(saved.alpha)) >= 0) ui.alpha = Number(saved.alpha);
    }
    applyUi();
  }

  function saveUi() {
    safeCall(function () {
      return host.storage.set(UI_KEY, { skin: ui.skin, size: ui.size, alpha: ui.alpha });
    }, null);
  }

  function setUi(field, value) {
    if (field === 'skin' && SKINS[value]) ui.skin = value;
    if (field === 'size' && SIZE_PX[value]) ui.size = value;
    if (field === 'alpha') {
      var a = Number(value);
      if ([100, 85, 70].indexOf(a) >= 0) ui.alpha = a;
    }
    applyUi();
    saveUi();
  }


  function px(x) {
    return pad + x * cell;
  }

  function drawBoardBase() {
    var p = skin();
    var g = ctx.createLinearGradient(0, 0, cssSize, cssSize);
    g.addColorStop(0, p.bg[0]);
    g.addColorStop(0.55, p.bg[1]);
    g.addColorStop(1, p.bg[2]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, cssSize, cssSize);

    // 材质：绒布颗粒 / 细木纹
    if (ui.skin === 'felt') {
      ctx.save();
      ctx.globalAlpha = 0.14;
      for (var q = 0; q < 900; q++) {
        var sx = ((q * 137) % 1000) / 1000 * cssSize;
        var sy = ((q * 379) % 1000) / 1000 * cssSize;
        ctx.fillStyle = q % 3 === 0 ? '#7ba488' : '#1d372a';
        ctx.fillRect(sx, sy, 1.7, 1.7);
      }
      ctx.restore();
    } else {
      ctx.save();
      ctx.globalAlpha = ui.skin === 'ink' ? 0.06 : 0.07;
      ctx.strokeStyle = p.grain;
      ctx.lineWidth = 1;
      for (var i = 0; i < 26; i++) {
        var y = (i / 26) * cssSize + ((i * 37) % 9);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(cssSize * 0.3, y + 4, cssSize * 0.7, y - 4, cssSize, y + 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 网格
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = Math.max(1, cssSize / 520);
    ctx.beginPath();
    for (var k = 0; k < N; k++) {
      var a = px(0);
      var b = px(k);
      var c = px(N - 1);
      ctx.moveTo(a, b);
      ctx.lineTo(c, b);
      ctx.moveTo(b, a);
      ctx.lineTo(b, c);
    }
    ctx.stroke();

    // 星位
    var stars = [
      [3, 3],
      [3, 11],
      [11, 3],
      [11, 11],
      [7, 7]
    ];
    ctx.fillStyle = p.star;
    for (var s = 0; s < stars.length; s++) {
      ctx.beginPath();
      ctx.arc(px(stars[s][0]), px(stars[s][1]), Math.max(2.2, cell * 0.105), 0, Math.PI * 2);
      ctx.fill();
    }

    // 牌桌：金线内框 + 四角压暗，做出绒布的沉感
    if (ui.skin === 'felt') {
      ctx.save();
      var inset = cssSize * 0.032;
      ctx.strokeStyle = 'rgba(206, 174, 104, 0.34)';
      ctx.lineWidth = Math.max(1, cssSize / 400);
      ctx.strokeRect(inset, inset, cssSize - inset * 2, cssSize - inset * 2);
      ctx.strokeStyle = 'rgba(206, 174, 104, 0.14)';
      ctx.strokeRect(inset + 4, inset + 4, cssSize - (inset + 4) * 2, cssSize - (inset + 4) * 2);

      var vg = ctx.createRadialGradient(
        cssSize * 0.5, cssSize * 0.5, cssSize * 0.26,
        cssSize * 0.5, cssSize * 0.5, cssSize * 0.78
      );
      vg.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vg.addColorStop(1, 'rgba(0, 0, 0, 0.16)');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, cssSize, cssSize);
      ctx.restore();
    }
  }

  function drawStone(x, y, who, alpha) {
    var cx = px(x);
    var cy = px(y);
    var r = cell * 0.42;
    var p = skin();

    ctx.save();
    if (typeof alpha === 'number') ctx.globalAlpha = alpha;

    ctx.beginPath();
    ctx.arc(cx + r * 0.08, cy + r * 0.16, r, 0, Math.PI * 2);
    ctx.fillStyle = p.shade;
    ctx.fill();

    var g = ctx.createRadialGradient(cx - r * 0.34, cy - r * 0.4, r * 0.12, cx, cy, r);
    if (who === HUMAN) {
      g.addColorStop(0, p.black[0]);
      g.addColorStop(0.55, p.black[1]);
      g.addColorStop(1, p.black[2]);
    } else {
      g.addColorStop(0, p.white[0]);
      g.addColorStop(0.62, p.white[1]);
      g.addColorStop(1, p.white[2]);
    }

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();

    ctx.lineWidth = Math.max(0.6, cssSize / 900);
    ctx.strokeStyle = who === HUMAN ? p.blackEdge : p.whiteEdge;
    ctx.stroke();

    ctx.restore();
  }

  function drawHover() {
    if (!state.hover || state.over || !isMyTurn() || state.thinking) return;
    if (stoneAt(state.hover.x, state.hover.y) !== EMPTY) return;
    drawStone(state.hover.x, state.hover.y, state.myColor, 0.34);
  }

  function drawLastMarker() {
    if (!state.lastMove) return;
    var p = skin();
    var x = px(state.lastMove.x);
    var y = px(state.lastMove.y);
    ctx.beginPath();
    ctx.arc(x, y, Math.max(2, cell * 0.1), 0, Math.PI * 2);
    ctx.fillStyle = p.mark;
    ctx.fill();
  }

  function drawWinLine() {
    if (!state.winLine || !state.winLine.length) return;
    var p = skin();
    var a = state.winLine[0];
    var b = state.winLine[state.winLine.length - 1];
    ctx.save();
    ctx.strokeStyle = p.win;
    ctx.lineWidth = Math.max(2, cell * 0.13);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(px(a.x), px(a.y));
    ctx.lineTo(px(b.x), px(b.y));
    ctx.stroke();
    ctx.restore();
  }

  function drawPoke() {
    var p = skin();
    var marks = [];
    if (state.block) marks.push({ pt: state.block, mine: false });
    if (state.lastPoke) marks.push({ pt: state.lastPoke, mine: true });
    // 复盘回放时按日志把当时的封点也摆回去
    if (state.replayPokes) {
      for (var k = 0; k < state.replayPokes.length; k += 1) {
        var rk = state.replayPokes[k];
        marks.push({ pt: { x: rk.x, y: rk.y }, mine: rk.by === state.myColor });
      }
    }
    for (var i = 0; i < marks.length; i++) {
      var pt = marks[i].pt;
      if (!inside(pt.x, pt.y)) continue;
      var cx = px(pt.x);
      var cy = px(pt.y);
      var r = cell * 0.5;
      ctx.save();
      ctx.strokeStyle = marks[i].mine ? p.pokeMine : p.pokeFoe;
      ctx.lineWidth = Math.max(1.4, cell * 0.07);
      ctx.setLineDash([cell * 0.22, cell * 0.18]);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.34, cy - r * 0.34);
      ctx.lineTo(cx + r * 0.34, cy + r * 0.34);
      ctx.moveTo(cx + r * 0.34, cy - r * 0.34);
      ctx.lineTo(cx - r * 0.34, cy + r * 0.34);
      ctx.stroke();
      ctx.restore();
    }
  }

  /* 选中技能后把「可作用的目标」点亮，省得靠猜 */
  function drawSkillHints() {
    if (!state.skill || state.over) return;
    var p = skin();
    var last = state.lastMove;
    var rings = [];
    var x, y;

    if (state.skill === 'shift') {
      for (y = 0; y < N; y++) {
        for (x = 0; x < N; x++) {
          if (state.board[idx(x, y)] !== state.myColor) continue;
          if (last && last.x === x && last.y === y) continue;
          rings.push({ x: x, y: y, r: cell * 0.56 });
        }
      }
      if (state.pending) {
        var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        for (var i = 0; i < 4; i++) {
          var nx = state.pending.x + dirs[i][0];
          var ny = state.pending.y + dirs[i][1];
          if (inside(nx, ny) && state.board[idx(nx, ny)] === EMPTY) {
            rings.push({ x: nx, y: ny, r: cell * 0.32, dot: true });
          }
        }
      }
    } else if (state.skill === 'take') {
      for (y = 0; y < N; y++) {
        for (x = 0; x < N; x++) {
          if (state.board[idx(x, y)] !== foeColor()) continue;
          if (last && last.x === x && last.y === y) continue;
          rings.push({ x: x, y: y, r: cell * 0.56 });
        }
      }
    } else if (state.skill === 'borrow' && state.block) {
      rings.push({ x: state.block.x, y: state.block.y, r: cell * 0.62, dot: true });
    } else if (state.skill === 'poke' && state.hover) {
      rings.push({ x: state.hover.x, y: state.hover.y, r: cell * 0.5, dot: true });
    }

    if (!rings.length) return;
    ctx.save();
    ctx.strokeStyle = p.mark;
    ctx.lineWidth = Math.max(1.2, cell * 0.06);
    ctx.setLineDash([cell * 0.16, cell * 0.14]);
    for (var j = 0; j < rings.length; j++) {
      var px0 = px(rings[j].x);
      var py0 = px(rings[j].y);
      ctx.beginPath();
      ctx.arc(px0, py0, rings[j].r, 0, Math.PI * 2);
      ctx.stroke();
      if (rings[j].dot) {
        ctx.beginPath();
        ctx.arc(px0, py0, cell * 0.09, 0, Math.PI * 2);
        ctx.fillStyle = p.mark;
        ctx.fill();
      }
    }
    ctx.restore();
  }

  /* 被技能作用过的那一格：描边 700ms + 被提走的子留 1.5s 鬼影 */
  function flashCell(x, y, kind, who) {
    if (!inside(x, y)) return;
    state.fx = {
      x: x,
      y: y,
      start: Date.now(),
      kind: kind || 'hit',
      who: who || (state.mode === 'live' ? state.myColor : HUMAN)
    };
    draw();
    var frames = [200, 420, 640, 900, 1250, 1600];
    frames.forEach(function (ms) {
      window.setTimeout(function () {
        if (!state.fx) return;
        if (Date.now() - state.fx.start >= 1580) state.fx = null;
        draw();
      }, ms);
    });
  }

  function drawFx() {
    var f = state.fx;
    if (!f || !inside(f.x, f.y)) return;
    var age = Date.now() - f.start;
    var cx = px(f.x);
    var cy = px(f.y);
    ctx.save();
    // 鬼影：被提走的子留一颗半透明的影子
    if (f.kind === 'steal' && age < 1500) {
      ctx.globalAlpha = Math.max(0, 0.36 * (1 - age / 1500));
      drawStone(f.x, f.y, f.who || HUMAN, 1);
      ctx.globalAlpha = 1;
    }
    if (age < 760) {
      var r = cell * 0.86;
      ctx.globalAlpha = Math.max(0, 1 - age / 760);
      ctx.strokeStyle =
        f.kind === 'steal' ? 'rgba(168, 80, 61, 0.86)' : f.kind === 'move' ? 'rgba(201, 138, 81, 0.86)' : 'rgba(226, 132, 104, 0.82)';
      ctx.lineWidth = Math.max(1.6, cell * 0.09);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.58, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* 有没有「活三」：三颗连成一线、两头都空着——下一步就能成四 */
  function hasOpenThree(who) {
    for (var y = 0; y < N; y += 1) {
      for (var x = 0; x < N; x += 1) {
        if (state.board[idx(x, y)] !== who) continue;
        for (var d = 0; d < DIRS.length; d += 1) {
          var dx = DIRS[d][0];
          var dy = DIRS[d][1];
          var bx = x - dx;
          var by = y - dy;
          if (inside(bx, by) && stoneAt(bx, by) === who) continue; // 只从这一串的头开始数
          var len = 0;
          var nx = x;
          var ny = y;
          while (inside(nx, ny) && stoneAt(nx, ny) === who) {
            len += 1;
            nx += dx;
            ny += dy;
          }
          if (len === 3 && inside(bx, by) && stoneAt(bx, by) === EMPTY && inside(nx, ny) && stoneAt(nx, ny) === EMPTY) {
            return true;
          }
        }
      }
    }
    return false;
  }

  /* 将杀墨线：谁有活三，就在棋盘对应那一侧起一道淡墨线，替代弹窗警告 */
  function drawKillLine() {
    if (state.rules !== 'skill' || state.over || state.replay) return;
    var mine = hasOpenThree(state.myColor);
    var foe = hasOpenThree(foeColor());
    if (!mine && !foe) return;
    var w = cssSize - pad * 2;
    ctx.save();
    var bar = function (y, color) {
      var grad = ctx.createLinearGradient(pad, y, pad + w, y);
      grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
      grad.addColorStop(0.5, color);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(pad, y - 1.2, w, 1.9);
    };
    if (foe) bar(pad * 0.42, 'rgba(150, 120, 90, 0.5)');
    if (mine) bar(cssSize - pad * 0.42, 'rgba(66, 56, 46, 0.44)');
    ctx.restore();
  }

  function draw() {
    if (!ctx) return;
    ctx.clearRect(0, 0, cssSize, cssSize);
    drawBoardBase();

    for (var y = 0; y < N; y++) {
      for (var x = 0; x < N; x++) {
        var v = state.board[idx(x, y)];
        if (v !== EMPTY) drawStone(x, y, v);
      }
    }

    drawHover();
    drawLastMarker();
    drawWinLine();
    drawKillLine();
    drawPoke();
    drawSkillHints();
    drawFx();
  }

  /* -------------------------------------------------------------- 交互 */

  function toGrid(clientX, clientY) {
    var rect = canvas.getBoundingClientRect();
    var rx = (clientX - rect.left) / (rect.width / cssSize);
    var ry = (clientY - rect.top) / (rect.height / cssSize);
    var gx = Math.round((rx - pad) / cell);
    var gy = Math.round((ry - pad) / cell);
    if (!inside(gx, gy)) return null;
    var dx = rx - px(gx);
    var dy = ry - px(gy);
    if (Math.sqrt(dx * dx + dy * dy) > cell * 0.62) return null;
    return { x: gx, y: gy };
  }

  function onPointerMove(ev) {
    if (state.over || !isMyTurn() || state.thinking) {
      if (state.hover) {
        state.hover = null;
        draw();
      }
      return;
    }
    var g = toGrid(ev.clientX, ev.clientY);
    var changed = false;
    if (!g && state.hover) {
      state.hover = null;
      changed = true;
    } else if (g && (!state.hover || state.hover.x !== g.x || state.hover.y !== g.y)) {
      state.hover = g;
      changed = true;
    }
    if (changed) draw();
  }

  function onPointerLeave() {
    if (state.hover) {
      state.hover = null;
      draw();
    }
  }

  function onPointerDown(ev) {
    ev.preventDefault();
    if (state.replay) return;
    if (state.ruleOpen) return;
    var g = toGrid(ev.clientX, ev.clientY);
    if (!g) return;
    if (state.skill) {
      handleSkillClick(g);
      return;
    }
    humanMove(g.x, g.y);
  }

  /* -------------------------------------------------------------- 文案 */

  function pick(arr) {
    if (!arr || !arr.length) return '';
    return arr[Math.floor(Math.random() * arr.length)];
  }

  var LINES = {
    start: [
      '来一盘？我让你先手。',
      '棋盘摆好了，你先。',
      '让我看看你今天手气。'
    ],
    catThink: [
      '让我看看…',
      '这步有点意思。',
      '嗯，容我想想。',
      '别催，思考也是实力。'
    ],
    afterCat: [
      '轮到你了。',
      '我先占这儿。',
      '你打算怎么接？',
      '这手不亏。',
      '看清楚再下。',
      '我在这儿等你半天了。'
    ],
    playerWin: [
      '行，这盘你赢。',
      '…我大意了。',
      '再来一盘，我不信。',
      '你今天是有点东西。'
    ],
    catWin: [
      '承让。',
      '这盘归我。',
      '刚才那步，你后悔了吧。',
      '再来？我还没热身完。'
    ],
    draw: [
      '和棋，谁也没占着便宜。',
      '棋盘满了，握手吧。'
    ],
    undo: [
      '悔棋可以，记住欠我一次。',
      '行吧，退回去重来。'
    ],
    liveWin: [
      '这盘我拿下了。',
      '承让，再来一局？',
      '五连成线，收工。'
    ],
    liveLose: [
      '这盘归你了。',
      '差一步，再来。',
      '行，我认。'
    ],
    levelUp: [
      '要认真了，别怪我不留情。',
      '这档我可不让。'
    ],
    levelDown: [
      '陪你慢慢下。',
      '那就轻松点。'
    ]
  };

  function say(text) {
    if (!text) return;
    el.petSay.classList.add('fade');
    window.setTimeout(function () {
      el.petSay.textContent = text;
      el.petSay.classList.remove('fade');
    }, 110);
  }

  function toast(text) {
    el.toast.textContent = text;
    el.toast.classList.add('show');
    window.clearTimeout(toast._t);
    toast._t = window.setTimeout(function () {
      el.toast.classList.remove('show');
    }, 1800);
  }

  /* ---------------------------------------------------------- 猫咪与元信息 */

  function paintPetMeta() {
    var parts = [];
    if (pet.name) parts.push(pet.name);
    if (pet.breed) parts.push(pet.breed);
    el.petMeta.textContent = parts.length ? parts.join(' · ') : '还没认领猫，先下棋吧';
  }

  function applyMeta(meta) {
    if (!meta || typeof meta !== 'object') return;
    pet.name = meta.name || meta.nickname || pet.name || '';
    pet.breed = meta.breed || meta.breedName || pet.breed || '';
    paintPetMeta();
  }

  function loadPet() {
    if (!host || !host.pet) {
      paintPetMeta();
      return;
    }

    var meta = safeCall(function () { return host.pet.getMeta(); }, null);
    if (meta && typeof meta.then === 'function') {
      meta.then(applyMeta, function () { paintPetMeta(); });
    } else {
      applyMeta(meta);
      paintPetMeta();
    }

    var snap = safeCall(function () { return host.pet.captureSnapshot(); }, null);
    if (snap && typeof snap.then === 'function') {
      snap.then(function (res) {
        applySnapshot(res);
      }, function () {
        paintPetMeta();
      });
    } else {
      applySnapshot(snap);
    }
  }

  function applySnapshot(res) {
    var url = '';
    if (typeof res === 'string') url = res;
    else if (res && typeof res === 'object') url = res.dataUrl || res.url || '';
    if (!url) {
      paintPetMeta();
      return;
    }
    pet.img = url;
    el.petImg.src = url;
    el.petImg.classList.add('ready');
    el.petFrame.classList.add('has-cat');
    paintPetMeta();
  }

  /* ------------------------------------------------------------ 战报导出 */

  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.lineTo(x + w - r, y);
    c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r);
    c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r);
    c.quadraticCurveTo(x, y, x + r, y);
    c.closePath();
  }

  function drawCardBoard(c, ox, oy, size) {
    var step = size / (N + 0.6);
    var origin = (size - step * (N - 1)) / 2;

    c.save();
    roundRect(c, ox, oy, size, size, 22);
    c.fillStyle = '#dcbd93';
    c.fill();
    c.clip();

    c.strokeStyle = 'rgba(107, 76, 41, 0.6)';
    c.lineWidth = 1.4;
    c.beginPath();
    for (var k = 0; k < N; k++) {
      c.moveTo(ox + origin, oy + origin + k * step);
      c.lineTo(ox + origin + step * (N - 1), oy + origin + k * step);
      c.moveTo(ox + origin + k * step, oy + origin);
      c.lineTo(ox + origin + k * step, oy + origin + step * (N - 1));
    }
    c.stroke();

    // 星位
    var stars = [[3, 3], [3, 11], [11, 3], [11, 11], [7, 7]];
    c.fillStyle = 'rgba(107, 76, 41, 0.8)';
    for (var si = 0; si < stars.length; si++) {
      c.beginPath();
      c.arc(ox + origin + stars[si][0] * step, oy + origin + stars[si][1] * step, Math.max(2, step * 0.09), 0, Math.PI * 2);
      c.fill();
    }
    c.restore();

    for (var y = 0; y < N; y++) {
      for (var x = 0; x < N; x++) {
        var v = state.board[idx(x, y)];
        if (v === EMPTY) continue;
        var cx = ox + origin + x * step;
        var cy = oy + origin + y * step;
        var r = step * 0.42;
        c.beginPath();
        c.arc(cx, cy, r, 0, Math.PI * 2);
        c.fillStyle = v === HUMAN ? '#241f1b' : '#fbf8f1';
        c.fill();
        c.lineWidth = 1;
        c.strokeStyle = v === HUMAN ? 'rgba(0,0,0,0.4)' : 'rgba(140,116,84,0.5)';
        c.stroke();
      }
    }

    // 最后一手
    if (state.lastMove) {
      c.beginPath();
      c.arc(ox + origin + state.lastMove.x * step, oy + origin + state.lastMove.y * step, Math.max(2.5, step * 0.11), 0, Math.PI * 2);
      c.fillStyle = 'rgba(196, 92, 54, 0.92)';
      c.fill();
    }

    // 五连线
    if (state.winLine && state.winLine.length > 1) {
      var a = state.winLine[0];
      var b = state.winLine[state.winLine.length - 1];
      c.save();
      c.strokeStyle = 'rgba(178, 65, 44, 0.85)';
      c.lineWidth = Math.max(3, step * 0.14);
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(ox + origin + a.x * step, oy + origin + a.y * step);
      c.lineTo(ox + origin + b.x * step, oy + origin + b.y * step);
      c.stroke();
      c.restore();
    }
  }

  var SKILL_WORD = { poke: '点穴', shift: '挪子', chain: '连珠', take: '提子', borrow: '借势' };

  /* 战报里那行「对面用招 n 次」：只统计真实发生过的事件日志 */
  function skillLineText() {
    var by = state.mode === 'live' ? foeColor() : CAT;
    var who = state.mode === 'live' ? '对面' : '猫';
    var cnt = {};
    var total = 0;
    for (var i = 0; i < state.log.length; i += 1) {
      var ev = state.log[i];
      if (!ev || !ev.t || ev.t === 'move') continue;
      if (ev.by !== by) continue;
      cnt[ev.t] = (cnt[ev.t] || 0) + 1;
      total += 1;
    }
    if (!total) return '';
    var parts = [];
    for (var k in SKILL_WORD) {
      if (cnt[k]) parts.push(SKILL_WORD[k] + ' ×' + cnt[k]);
    }
    return who + '用招 ' + total + ' 次 · ' + parts.join(' · ');
  }

  /* 战报里的势曲线：按事件日志里每一步的势值画一条折线 */
  function drawCardQiCurve(g, x, y, w, h) {
    var pts = [];
    for (var i = 0; i < state.log.length; i += 1) {
      var ev = state.log[i];
      if (ev.t === 'move' && typeof ev.q === 'number') pts.push(ev.q);
    }
    while (pts.length > 24) pts.shift();
    if (pts.length < 4) return false;
    g.save();
    g.strokeStyle = 'rgba(190, 172, 148, 0.4)';
    g.lineWidth = 1;
    roundRect(g, x, y, w, h, 10);
    g.stroke();
    var stepX = w / Math.max(1, pts.length - 1);
    g.beginPath();
    for (var j = 0; j < pts.length; j += 1) {
      var px2 = x + j * stepX;
      var py2 = y + h - 6 - (pts[j] / QI_MAX) * (h - 12);
      if (j === 0) g.moveTo(px2, py2);
      else g.lineTo(px2, py2);
    }
    g.strokeStyle = 'rgba(164, 104, 52, 0.75)';
    g.lineWidth = 3;
    g.stroke();
    for (var m = 0; m < pts.length; m += 1) {
      var px3 = x + m * stepX;
      var py3 = y + h - 6 - (pts[m] / QI_MAX) * (h - 12);
      g.beginPath();
      g.arc(px3, py3, 2.6, 0, Math.PI * 2);
      g.fillStyle = 'rgba(164, 104, 52, 0.85)';
      g.fill();
    }
    g.fillStyle = 'rgba(138, 128, 116, 0.9)';
    g.font = '400 15px "PingFang SC", "Microsoft YaHei", sans-serif';
    g.fillText('势', x + 10, y + 18);
    g.restore();
    return true;
  }

  /* 卷轴：1080×1920 长图，三处关键手放大 + 势曲线 + 一句题跋 */
  function buildScroll() {
    var W = 1080;
    var H = 1920;
    var c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    var g = c.getContext('2d');

    var seqAll = state.replay ? state.replay.seq : state.log;
    var totalMoves = 0;
    for (var si = 0; si < seqAll.length; si += 1) {
      if (seqAll[si].t === 'move') totalMoves += 1;
    }

    g.fillStyle = '#f4eee0';
    g.fillRect(0, 0, W, H);
    // 顶部与底部各一道淡墨横线，像卷轴的上下轴
    g.fillStyle = 'rgba(120, 100, 74, 0.22)';
    g.fillRect(64, 96, W - 128, 2);
    g.fillRect(64, H - 132, W - 128, 2);

    g.textAlign = 'center';
    g.fillStyle = '#6f665c';
    g.font = '400 26px "PingFang SC", "Microsoft YaHei", sans-serif';
    g.fillText((pet.name || '猫') + ' 的这一盘', W / 2, 172);

    var title;
    if (state.result === 'win') title = '赢';
    else if (state.result === 'lose') title = '输';
    else if (state.result === 'draw') title = '和';
    else title = '未终';
    g.fillStyle = '#2f2822';
    g.font = '600 96px "PingFang SC", "Microsoft YaHei", sans-serif';
    g.fillText(title, W / 2, 292);

    g.fillStyle = '#8a8074';
    g.font = '400 24px "PingFang SC", "Microsoft YaHei", sans-serif';
    var ruleWord = state.rules === 'pure' ? '纯棋局' : '技能局';
    g.fillText(ruleWord + ' · 共 ' + totalMoves + ' 手 · ' + stats.win + '-' + stats.lose + ' 今日', W / 2, 344);

    // 挑三步：优先提子/连珠/挪子/点穴，不够再按均分补落子
    var keyIdx = [];
    for (var i = 0; i < seqAll.length; i += 1) {
      var ev = seqAll[i];
      if (ev.t === 'take' || ev.t === 'chain' || ev.t === 'shift' || ev.t === 'poke') keyIdx.push(i);
    }
    if (keyIdx.length > 3) keyIdx = keyIdx.slice(keyIdx.length - 3);
    var stride = Math.max(1, Math.floor(seqAll.length / 4));
    for (var pad = 0; keyIdx.length < 3 && pad < 8; pad += 1) {
      var ci = Math.min(seqAll.length - 1, Math.max(2, stride * (pad + 1)));
      var dup = false;
      for (var q0 = 0; q0 < keyIdx.length; q0 += 1) if (Math.abs(keyIdx[q0] - ci) < 2) dup = true;
      if (!dup) keyIdx.push(ci);
      else stride += 1;
    }
    keyIdx.sort(function (a, b) { return a - b; });

    var panelW = 300;
    var panelGap = 40;
    var panelY = 430;
    var startX = (W - (panelW * 3 + panelGap * 2)) / 2;
    var WORD = { take: '提子', chain: '连珠', shift: '挪子', poke: '点穴', move: '落子' };

    for (var t = 0; t < keyIdx.length && t < 3; t += 1) {
      var k = keyIdx[t] + 1;
      var snap = buildAt(seqAll, k);
      var ev2 = seqAll[keyIdx[t]];
      var cx0 = ev2.t === 'shift' ? ev2.tx : ev2.t === 'chain' ? (snap.lastMove ? snap.lastMove.x : 7) : ev2.x;
      var cy0 = ev2.t === 'shift' ? ev2.ty : ev2.t === 'chain' ? (snap.lastMove ? snap.lastMove.y : 7) : ev2.y;
      if (typeof cx0 !== 'number') cx0 = 7;
      if (typeof cy0 !== 'number') cy0 = 7;
      var ox = startX + t * (panelW + panelGap);
      drawScrollCrop(g, snap.board, ox, panelY, panelW, cx0, cy0);
      g.fillStyle = '#7d7367';
      g.font = '400 20px "PingFang SC", "Microsoft YaHei", sans-serif';
      var label = '第 ' + k + ' 步 · ' + (WORD[ev2.t] || '落子');
      if (ev2.t === 'take' || ev2.t === 'poke') label += ' ' + ev2.x + ',' + ev2.y;
      if (ev2.t === 'shift') label += ' ' + ev2.fx + ',' + ev2.fy + '→' + ev2.tx + ',' + ev2.ty;
      g.fillText(label, ox + panelW / 2, panelY + panelW + 32);
    }

    // 势曲线
    var curveY = 870;
    drawScrollCurve(g, 120, curveY, W - 240, 150, seqAll);

    // 题跋：从最关键那一步拼一句
    var tail = '';
    var lastKey = keyIdx.length ? seqAll[keyIdx[keyIdx.length - 1]] : null;
    if (lastKey) {
      var kWord = WORD[lastKey.t] || '落子';
      var actorWho = (lastKey.by || lastKey.p) === state.myColor ? '我' : (state.mode === 'live' ? (live.peerNick || '对面') : '猫');
      var a = '第 ' + (keyIdx[keyIdx.length - 1] + 1) + ' 步，' + actorWho + kWord;
      if (lastKey.t === 'take') a += '，提走 ' + lastKey.x + ',' + lastKey.y + ' 那颗子';
      else if (lastKey.t === 'chain') a += '，一回合落两子';
      else if (lastKey.t === 'shift') a += '，从 ' + lastKey.fx + ',' + lastKey.fy + ' 挪到 ' + lastKey.tx + ',' + lastKey.ty;
      else if (lastKey.t === 'poke') a += '，封住 ' + lastKey.x + ',' + lastKey.y;
      tail = a;
    } else {
      tail = '一共 ' + state.history.length + ' 手，没有用招';
    }
    g.textAlign = 'left';
    g.fillStyle = '#514a42';
    g.font = 'italic 400 26px "Songti SC", "STSong", serif';
    var lines = [
      tail,
      title === '赢' ? '盘面归我' : title === '输' ? '这一盘归它' : title === '和' ? '各自收手，算是和局' : '还没收手，先留个念'
    ];
    for (var l = 0; l < lines.length; l += 1) {
      g.fillText(lines[l], 128, curveY + 230 + l * 48);
    }
    g.textAlign = 'right';
    g.fillStyle = 'rgba(110, 96, 80, 0.72)';
    g.font = 'italic 400 22px "Songti SC", "STSong", serif';
    g.fillText('野渡 记于 ' + todayKey(), W - 128, curveY + 330);

    g.textAlign = 'center';
    g.fillStyle = 'rgba(140, 128, 112, 0.8)';
    g.font = '400 20px "PingFang SC", "Microsoft YaHei", sans-serif';
    g.fillText('KuroCat Skills · MIT', W / 2, H - 96);

    return c.toDataURL('image/png');
  }

  function drawScrollCrop(g, board, ox, oy, size, cx, cy) {
    var span = 7; // 7×7 的局部
    var pitch = size / (span + 1);
    var originX = Math.max(0, Math.min(N - span, cx - 3));
    var originY = Math.max(0, Math.min(N - span, cy - 3));
    g.save();
    g.fillStyle = '#faf6ec';
    g.fillRect(ox, oy, size, size);
    g.strokeStyle = 'rgba(150, 126, 96, 0.35)';
    g.lineWidth = 1;
    roundRect(g, ox, oy, size, size, 8);
    g.stroke();
    g.translate(ox + pitch, oy + pitch);
    g.strokeStyle = 'rgba(120, 100, 74, 0.42)';
    g.lineWidth = 1;
    for (var i = 0; i < span; i += 1) {
      g.beginPath();
      g.moveTo(0, i * pitch);
      g.lineTo((span - 1) * pitch, i * pitch);
      g.moveTo(i * pitch, 0);
      g.lineTo(i * pitch, (span - 1) * pitch);
      g.stroke();
    }
    for (var y = originY; y < originY + span; y += 1) {
      for (var x = originX; x < originX + span; x += 1) {
        var v = board[idx(x, y)];
        if (!v) continue;
        g.beginPath();
        g.arc((x - originX) * pitch, (y - originY) * pitch, pitch * 0.44, 0, Math.PI * 2);
        g.fillStyle = v === HUMAN ? '#2b2622' : '#fbf8f1';
        g.fill();
        if (v !== HUMAN) {
          g.strokeStyle = 'rgba(150, 130, 104, 0.5)';
          g.lineWidth = 1;
          g.stroke();
        }
      }
    }
    g.restore();
  }

  function drawScrollCurve(g, x, y, w, h, seq) {
    var pts = [];
    var log = seq || state.log;
    for (var i = 0; i < log.length; i += 1) {
      var ev = log[i];
      if (ev.t === 'move' && typeof ev.q === 'number') pts.push(ev.q);
    }
    while (pts.length > 30) pts.shift();
    g.save();
    g.strokeStyle = 'rgba(150, 126, 96, 0.3)';
    g.lineWidth = 1;
    roundRect(g, x, y, w, h, 10);
    g.stroke();
    g.fillStyle = 'rgba(110, 96, 80, 0.8)';
    g.font = '400 20px "PingFang SC", "Microsoft YaHei", sans-serif';
    g.fillText('势', x + 14, y + 30);
    if (pts.length >= 3) {
      var stepX = (w - 40) / Math.max(1, pts.length - 1);
      g.beginPath();
      for (var j = 0; j < pts.length; j += 1) {
        var px2 = x + 20 + j * stepX;
        var py2 = y + h - 24 - (pts[j] / QI_MAX) * (h - 60);
        if (j === 0) g.moveTo(px2, py2);
        else g.lineTo(px2, py2);
      }
      g.strokeStyle = 'rgba(160, 100, 48, 0.82)';
      g.lineWidth = 3;
      g.stroke();
    } else {
      g.fillStyle = 'rgba(120, 108, 92, 0.6)';
      g.font = '400 18px "PingFang SC", "Microsoft YaHei", sans-serif';
      g.fillText('纯棋局，不攒势', x + 60, y + h / 2 + 6);
    }
    g.restore();
  }

  function finishExportResult(res, okText, failText) {
    if (res && typeof res.then === 'function') {
      res.then(
        function (val) {
          if (val === false || (val && (val.ok === false || val.cancelled))) toast(failText);
          else toast(okText);
        },
        function () { toast(failText); }
      );
      return;
    }
    toast(res === false ? failText : okText);
  }

  function exportScroll() {
    var dataUrl = buildScroll();
    var fileName = 'cat-gomoku-scroll-' + Date.now() + '.png';
    var api = host && host.image ? host.image : null;
    if (!api) {
      toast('当前环境不支持导出');
      return;
    }
    if (typeof api.savePng === 'function') {
      finishExportResult(safeCall(function () { return api.savePng(dataUrl, fileName); }, false), '卷轴已保存', '卷轴没存下来');
      return;
    }
    if (typeof api.copyPng === 'function') {
      finishExportResult(safeCall(function () { return api.copyPng(dataUrl); }, false), '卷轴已复制', '复制失败');
      return;
    }
    toast('当前环境不支持导出');
  }

  function buildCard() {
    var W = 960;
    var H = 1280;
    var c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    var g = c.getContext('2d');

    g.fillStyle = '#f7f2e8';
    g.fillRect(0, 0, W, H);

    g.fillStyle = 'rgba(196, 178, 150, 0.28)';
    g.beginPath();
    g.arc(W - 90, 120, 240, 0, Math.PI * 2);
    g.fill();

    // 猫咪头像
    var cx = W / 2;
    var cy = 190;
    var rr = 96;
    g.save();
    g.beginPath();
    g.arc(cx, cy, rr, 0, Math.PI * 2);
    g.closePath();
    g.fillStyle = '#efe3d1';
    g.fill();
    g.clip();
    var petSource = (el.petImg && el.petImg.complete && el.petImg.naturalWidth) ? el.petImg : null;
    if (!petSource && pet.img) {
      var img = new Image();
      img.src = pet.img;
      if (img.complete && img.naturalWidth) petSource = img;
    }
    if (petSource) {
      var scale = Math.min((rr * 2) / petSource.naturalWidth, (rr * 2) / petSource.naturalHeight);
      var dw = petSource.naturalWidth * scale;
      var dh = petSource.naturalHeight * scale;
      g.drawImage(petSource, cx - dw / 2, cy - dh / 2, dw, dh);
    }
    g.restore();

    g.strokeStyle = 'rgba(150, 120, 85, 0.35)';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(cx, cy, rr, 0, Math.PI * 2);
    g.stroke();

    // 标题
    g.textAlign = 'center';
    g.fillStyle = '#6f665c';
    g.font = '500 30px "PingFang SC", "Microsoft YaHei", sans-serif';
    g.fillText('猫咪五子棋 · 战报', cx, 330);

    var loseTitle = state.mode === 'live' ? (live.peerNick || '对面') + ' 赢了' : '猫赢了';
    var title = state.result === 'win' ? '你赢了' : state.result === 'lose' ? loseTitle : '和棋';
    var color = state.result === 'win' ? '#3f6b4c' : state.result === 'lose' ? '#a8503d' : '#6f665c';
    g.fillStyle = color;
    g.font = '600 70px "PingFang SC", "Microsoft YaHei", sans-serif';
    g.fillText(title, cx, 412);

    g.fillStyle = '#8a8074';
    g.font = '400 24px "PingFang SC", "Microsoft YaHei", sans-serif';
    var ruleWord = state.rules === 'pure' ? '纯棋局 · 不涨势不放招' : '技能局 · 蓄势五招';
    var seatWord = state.mode === 'live' ? '执' + colorWord(state.myColor) : '单人执黑';
    var lvWord = state.mode === 'live' ? '' : ' · ' + (LEVELS[state.level] ? LEVELS[state.level].name : '认真');
    g.fillText(ruleWord + ' · ' + seatWord + lvWord, cx, 450);

    // 这一局对手用了几次招（技能局才写）
    var line = skillLineText();
    var boxTop = 492;
    if (line) {
      g.fillStyle = '#9a8f80';
      g.font = '400 20px "PingFang SC", "Microsoft YaHei", sans-serif';
      g.fillText(line, cx, 484);
      boxTop = 518;
    }

    // 三个数字
    var nums = [
      { v: String(state.history.length), t: '总手数' },
      { v: stats.win + '-' + stats.lose, t: '今日战绩' },
      { v: String(stats.streak), t: '当前连胜' }
    ];
    var boxW = 240;
    var gap = 30;
    var boxH = line ? 118 : 134;
    var startX = (W - (boxW * 3 + gap * 2)) / 2;

    for (var i = 0; i < nums.length; i++) {
      var bx = startX + i * (boxW + gap);
      roundRect(g, bx, boxTop, boxW, boxH, 20);
      g.fillStyle = '#fbf8f2';
      g.fill();
      g.strokeStyle = 'rgba(190, 172, 148, 0.55)';
      g.lineWidth = 2;
      g.stroke();

      g.fillStyle = '#2a2622';
      g.font = '600 44px "PingFang SC", "Microsoft YaHei", sans-serif';
      g.fillText(nums[i].v, bx + boxW / 2, boxTop + boxH - 56);

      g.fillStyle = '#8a8074';
      g.font = '400 22px "PingFang SC", "Microsoft YaHei", sans-serif';
      g.fillText(nums[i].t, bx + boxW / 2, boxTop + boxH - 22);
    }

    // 势曲线：一眼看出谁在憋大招
    drawCardQiCurve(g, startX, boxTop + boxH + 14, boxW * 3 + gap * 2, 26);

    // 棋盘快照
    var boardSize = 520;
    var boardY = 676;
    drawCardBoard(g, (W - boardSize) / 2, boardY, boardSize);
    g.strokeStyle = 'rgba(150, 120, 85, 0.4)';
    g.lineWidth = 2;
    roundRect(g, (W - boardSize) / 2, boardY, boardSize, boardSize, 22);
    g.stroke();

    // 页脚
    g.fillStyle = '#a29889';
    g.font = '400 22px "PingFang SC", "Microsoft YaHei", sans-serif';
    g.fillText('KuroCat Skills · MIT', W / 2, H - 34);
    if (pet.name) {
      g.fillText(pet.name + ' 陪你下的这一盘', W / 2, H - 68);
    }

    return c.toDataURL('image/png');
  }

  function exportCard() {
    if (ruleLocked()) return;
    if (!state.over) {
      toast('下完这一盘再导出');
      return;
    }

    var dataUrl = buildCard();
    var fileName = 'cat-gomoku-' + Date.now() + '.png';
    var api = host && host.image ? host.image : null;

    if (!api) {
      toast('当前环境不支持导出');
      return;
    }

    if (typeof api.savePng === 'function') {
      finishExportResult(safeCall(function () { return api.savePng(dataUrl, fileName); }, false), '战报已保存', '保存失败');
      return;
    }

    if (typeof api.copyPng === 'function') {
      finishExportResult(safeCall(function () { return api.copyPng(dataUrl); }, false), '战报已复制', '复制失败');
      return;
    }

    toast('当前环境不支持导出');
  }

  /* ------------------------------------------------------------ 联机层 */

  function sendMsg(payload) {
    if (state.mode !== 'live' || !host || !host.visit || typeof host.visit.send !== 'function') return;
    live.seq = (live.seq || 0) + 1;
    payload.n = live.seq;
    try {
      Promise.resolve(host.visit.send(payload)).catch(function () {});
    } catch (_e) {}
  }

  function handlePeerMsg(msg) {
    if (!msg || typeof msg !== 'object' || typeof msg.t !== 'string') return;
    switch (msg.t) {
      case 'gm_move':
        if (typeof msg.x === 'number' && typeof msg.y === 'number') peerMove(msg.x | 0, msg.y | 0);
        break;
      case 'gm_rule':
        if (msg.m === 'pure' || msg.m === 'skill') onPeerRule(msg.m, msg.at);
        break;
      case 'gm_restart':
        if (Date.now() - (live.lastRestartAt || 0) < 1500) break;
        live.lastRestartAt = Date.now();
        showRulePick();
        say('对面想开新局，先定规则');
        toast((live.peerNick || '对面') + ' 想重开，选个规则');
        break;
      case 'gm_new': {
        var g = typeof msg.g === 'number' ? msg.g | 0 : 0;
        if (g && g > live.gameNo) {
          live.gameNo = g;
          if (msg.mode === 'pure' || msg.mode === 'skill') state.rules = msg.mode;
          live.matchStarted = true;
          hideRulePick();
          applyColors();
          resetBoard();
          paintRules();
          say(
            '新的一局' +
              (state.rules === 'pure' ? '（纯棋局）' : '（技能局）') +
              '，' +
              (state.myColor === HUMAN ? '你执黑先走' : '对面执黑')
          );
        }
        break;
      }
      case 'gm_res':
        if (typeof msg.r === 'string' && !state.over) {
          state.over = true;
          state.thinking = false;
          el.btnUndo.disabled = true;
          var r = msg.r === 'win' ? 'lose' : msg.r === 'lose' ? 'win' : 'draw';
          state.result = r;
          if (r === 'win') {
            stats.win++;
            stats.streak++;
            if (stats.streak > stats.bestStreak) stats.bestStreak = stats.streak;
            setTurnText('你赢了', 'black');
          } else if (r === 'lose') {
            stats.lose++;
            stats.streak = 0;
            setTurnText((live.peerNick || '对面') + ' 赢了', 'cat');
          } else {
            stats.draw++;
            setTurnText('和棋', 'white');
          }
          saveStats();
          paintStats();
          draw();
          if (el.btnReplay) el.btnReplay.classList.remove('hidden');
        }
        break;
      case 'gm_skill':
        if (
          applyPeerSkill(msg) &&
          (msg.k === 'take' || msg.k === 'shift' || msg.k === 'borrow') &&
          !state.over
        ) {
          state.turn = state.myColor;
          setTurnText('轮到你 · 执' + colorWord(state.myColor), colorWord(state.myColor));
          paintSkillBar();
        }
        break;
      case 'gm_chat':
        if (state.mode === 'live') {
          var chatText = cleanChat(msg.text);
          if (chatText) pushChat('peer', chatText);
        }
        break;
      case 'gm_emo':
        if (typeof msg.id === 'string') {
          var label = EMOTE_TEXT[msg.id] || '';
          if (label) say((live.peerNick || '对面') + '：' + label);
        }
        break;
      case 'gm_exit':
        if (state.mode === 'live') {
          state.mode = 'solo';
          syncBridgeUi();
          toast('对面离开了房间');
        }
        break;
      default:
        break;
    }
  }

  var EMOTE_TEXT = { hi: '请指教', nice: '好棋', again: '再来一局', bye: '先走一步' };

  /* ---------- 联机打字聊天：只传纯文本，单条 60 字 ---------- */

  var CHAT_MAX = 60;
  var CHAT_KEEP = 40;

  function cleanChat(s) {
    if (typeof s !== 'string') return '';
    var t = s
      .replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ')
      .replace(/[\u200b-\u200f\u2028-\u202f\ufeff]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    return t.slice(0, CHAT_MAX);
  }

  function pushChat(who, text) {
    if (!el.chatLog || !el.chatLog.appendChild) return;
    var row = document.createElement('div');
    row.className = 'chat-msg ' + who;
    var name = document.createElement('i');
    name.textContent = who === 'self' ? '我' : who === 'peer' ? live.peerNick || '对面' : '·';
    var body = document.createElement('span');
    body.textContent = text;
    row.appendChild(name);
    row.appendChild(body);
    el.chatLog.appendChild(row);
    while (el.chatLog.children && el.chatLog.children.length > CHAT_KEEP) {
      var first = el.chatLog.children[0];
      if (el.chatLog.removeChild) el.chatLog.removeChild(first);
      else break;
    }
    el.chatLog.scrollTop = el.chatLog.scrollHeight || 0;
    if (who === 'peer') {
      var closed = el.chat && el.chat.classList.contains('hidden');
      if (closed) {
        if (el.btnChat) el.btnChat.classList.add('unread');
        toast((live.peerNick || '对面') + '：' + (text.length > 18 ? text.slice(0, 18) + '…' : text));
      }
    }
  }

  function toggleChat() {
    if (!el.chat) return;
    var hidden = el.chat.classList.contains('hidden');
    el.chat.classList.toggle('hidden', !hidden);
    if (el.btnChat) {
      el.btnChat.classList.toggle('on', hidden);
      el.btnChat.classList.remove('unread');
    }
    if (el.petStrip) el.petStrip.classList.toggle('hidden', hidden);
    if (hidden && el.chatInput && state.mode === 'live') {
      if (typeof el.chatInput.focus === 'function') el.chatInput.focus();
    }
  }

  function sendChat() {
    if (state.mode !== 'live') {
      toast('进房间后才能聊天');
      return;
    }
    if (live.room && live.room.freeChatUnlocked === false) {
      toast('陌生人房暂未解锁自由打字，可先用快捷表情');
      return;
    }
    var text = cleanChat(el.chatInput ? el.chatInput.value : '');
    if (!text) {
      if (el.chatInput) el.chatInput.value = '';
      return;
    }
    var now = Date.now();
    if (live.lastChat && now - live.lastChat < 400) {
      toast('说慢一点');
      return;
    }
    live.lastChat = now;
    if (el.chatInput) el.chatInput.value = '';
    pushChat('self', text);
    sendMsg({ t: 'gm_chat', text: text });
  }


  function applyColors() {
    var hostIsBlack = live.gameNo % 2 === 0;
    var iAmHost = state.role !== 'guest';
    state.myColor = hostIsBlack === iAmHost ? HUMAN : CAT;
    paintSeats();
  }

  function applyRoom(room) {
    live.lastRoom = room;
    if (!room) {
      live.room = null;
      if (state.mode === 'live') {
        state.mode = 'solo';
        syncBridgeUi();
      }
      return;
    }
    live.room = room;
    state.role = room.role === 'guest' ? 'guest' : 'host';
    if (room.self) {
      if (typeof room.self.nick === 'string' && room.self.nick) live.selfNick = room.self.nick;
      if (typeof room.self.avatarDataUrl === 'string' && room.self.avatarDataUrl.indexOf('data:image/') === 0) {
        live.selfAvatar = room.self.avatarDataUrl;
      }
    }
    if (room.peer) {
      live.peerNick = room.peer.nick || '好友猫';
      if (typeof room.peer.avatarDataUrl === 'string' && room.peer.avatarDataUrl.indexOf('data:image/') === 0) {
        live.peerAvatar = room.peer.avatarDataUrl;
      }
    }
    paintSeats();
  }

  function paintSeats() {
    if (el.selfName) el.selfName.textContent = live.selfNick + ' · ' + colorWord(state.myColor);
    if (el.peerName) el.peerName.textContent = live.peerNick + ' · ' + colorWord(foeColor());
    if (el.selfImg && live.selfAvatar) {
      el.selfImg.src = live.selfAvatar;
      el.selfImg.classList.add('ready');
    }
    if (el.peerImg && live.peerAvatar) {
      el.peerImg.src = live.peerAvatar;
      el.peerImg.classList.add('ready');
    }
    if (el.seatPeer) el.seatPeer.classList.toggle('hidden', state.mode !== 'live');
  }

  function syncBridgeUi() {
    if (!el.pill) return;
    if (state.mode === 'live' && live.room) {
      el.pill.textContent = '● 联机 · ' + live.peerNick;
      el.pill.className = 'pill live';
    } else if (live.inviting) {
      el.pill.textContent = '⏳ 等应战';
      el.pill.className = 'pill wait';
    } else {
      el.pill.textContent = '单人练手';
      el.pill.className = 'pill solo';
    }
    if (el.btnInvite) {
      el.btnInvite.disabled = !live.room;
      el.btnInvite.textContent = live.inviting ? '取消邀战' : '邀战';
      el.btnInvite.classList.toggle('waiting', live.inviting);
    }
    if (el.levels) el.levels.classList.toggle('hidden', state.mode === 'live');
    if (el.btnSolo) el.btnSolo.classList.toggle('hidden', state.mode !== 'live');
    if (el.btnUndo) el.btnUndo.classList.toggle('hidden', state.mode === 'live');
    if (el.emotes) el.emotes.classList.toggle('hidden', state.mode !== 'live');
    if (el.btnChat) {
      var live0 = state.mode === 'live';
      el.btnChat.classList.toggle('hidden', !live0);
      if (!live0) {
        el.btnChat.classList.remove('on', 'unread');
        if (el.chat) el.chat.classList.add('hidden');
        if (el.petStrip) el.petStrip.classList.remove('hidden');
        hideRulePick();
      }
    }
    paintRules();
  }

  function toSolo() {
    if (state.mode === 'live') {
      sendMsg({ t: 'gm_exit' });
      if (host && host.visit && typeof host.visit.exit === 'function') {
        Promise.resolve(host.visit.exit('solo_switch')).catch(function () {});
      }
    }
    state.mode = 'solo';
    state.myColor = HUMAN;
    state.gameNo = 0;
    syncBridgeUi();
    paintSeats();
    resetBoard();
    say('单人练手：它也会读你的双三');
    showRulePick();
  }

  /* 等对面时的一键同意：直接照对面的选择走 */
  function agreePeerRule() {
    if (!live.peerRule) {
      toast('对面还没选，先等等');
      return;
    }
    pickRule(live.peerRule);
  }

  /* 面板等不到对面时的出口：直接离开这一局，回单人练手 */
  function quitRulePick() {
    state.ruleOpen = false;
    hideRulePick();
    if (state.mode === 'live') {
      sendMsg({ t: 'gm_exit' });
      if (host && host.visit && typeof host.visit.exit === 'function') {
        Promise.resolve(host.visit.exit('rule_cancel')).catch(function () {});
      }
      state.mode = 'solo';
      state.myColor = HUMAN;
      state.gameNo = 0;
      live.gameNo = 0;
      syncBridgeUi();
      paintSeats();
      paintRules();
      resetBoard();
      toast('已离开这局，回到单人练手');
      say('对面没选规则，先自己下一盘');
      return;
    }
    if (state.history.length) {
      paintRules();
      paintSkillBar();
      toast('照原来的规则接着下');
      return;
    }
    clearSkill();
    resetBoard();
    paintRules();
  }

  function mountLive() {
    state.mode = 'live';
    live.inviting = false;
    live.lastChat = 0;
    if (el.banner) el.banner.classList.add('hidden');
    live.gameNo = 0;
    applyColors();
    syncBridgeUi();
    resetBoard();
    var canFreeChat = !live.room || live.room.freeChatUnlocked !== false;
    if (el.chatLog && el.chatLog.innerHTML !== undefined) el.chatLog.innerHTML = '';
    if (canFreeChat) {
      pushChat('sys', '已进房间，可以打字聊天（60 字内纯文本）');
      // 好友房默认把聊天摊开，两侧都能直接看到对方说的话
      if (el.chat) el.chat.classList.remove('hidden');
      if (el.btnChat) el.btnChat.classList.add('on');
      if (el.petStrip) el.petStrip.classList.add('hidden');
    } else {
      pushChat('sys', '陌生人房暂未解锁自由聊天，可使用上方快捷表情');
      if (el.chat) el.chat.classList.add('hidden');
      if (el.btnChat) el.btnChat.classList.remove('on');
      if (el.petStrip) el.petStrip.classList.remove('hidden');
    }
    paintRules();
    showRulePick();
    layout();
    draw();
    setTurnText(
      isMyTurn() ? '你先落子 · 执' + colorWord(state.myColor) : '等 ' + live.peerNick + ' 落子',
      colorWord(state.myColor)
    );
    say(isMyTurn() ? '我执黑，先落一子' : '对面执黑，等它落子');
  }

  function toggleInvite() {
    if (!live.room || !host || !host.visit) {
      toast('先进串门房间再邀战');
      return;
    }
    if (live.inviting) {
      live.inviting = false;
      Promise.resolve(host.visit.cancelInvite()).catch(function () {});
      syncBridgeUi();
      toast('已取消邀战');
      return;
    }
    live.inviting = true;
    syncBridgeUi();
    Promise.resolve(host.visit.invite({ mode: 'gomoku' }))
      .then(function () {
        toast('已发出邀战，等对面应战');
      })
      .catch(function (err) {
        live.inviting = false;
        syncBridgeUi();
        toast('邀战失败：' + ((err && err.message) || '网络受限'));
      });
  }

  function buildEmotes() {
    if (!el.emotes) return;
    var items = [
      { id: 'hi', label: '👋 请指教' },
      { id: 'nice', label: '🫧 好棋' },
      { id: 'again', label: '🔁 再来一局' },
      { id: 'bye', label: '🌙 先走' }
    ];
    el.emotes.innerHTML = '';
    for (var i = 0; i < items.length; i++) {
      (function (it) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'emote';
        b.textContent = it.label;
        b.addEventListener('click', function () {
          say(it.label);
          sendMsg({ t: 'gm_emo', id: it.id });
        });
        el.emotes.appendChild(b);
      })(items[i]);
    }
  }

  /* -------------------------------------------------------------- 控件 */

  function setLevel(level) {
    if (!LEVELS[level]) return;
    if (state.mode === 'live') {
      toast('联机对局按对手走，没有难度');
      return;
    }
    var prev = state.level;
    state.level = level;

    var buttons = el.levels.querySelectorAll('.lv');
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].classList.toggle('on', buttons[i].getAttribute('data-level') === level);
    }

    if (level === 'hard' && prev !== 'hard') say(pick(LINES.levelUp));
    else if (level === 'easy' && prev !== 'easy') say(pick(LINES.levelDown));

    if (state.history.length && !state.over) {
      toast('新难度从下一盘生效');
    }
  }

  function undo() {
    if (ruleLocked()) return;
    if (state.mode === 'live') {
      toast('联机对局不能悔棋');
      return;
    }
    if (state.over || state.thinking || !state.history.length) return;

    var undone = 0;
    if (state.history.length && state.history[state.history.length - 1].p === CAT) {
      removeLast();
      undone++;
    }
    if (state.history.length && state.history[state.history.length - 1].p === HUMAN) {
      removeLast();
      undone++;
    }

    state.turn = state.myColor;
    state.winLine = null;
    el.btnUndo.disabled = state.history.length < 2;
    setTurnText('轮到你', 'black');
    if (undone) say(pick(LINES.undo));
    paintStats();
    draw();
  }

  function newGame() {
    if (state.mode === 'live') {
      if (ruleLocked()) return;
      var nowN = Date.now();
      if (nowN - (live.lastRestartAt || 0) < 1500) {
        toast('刚弹过面板，缓一下');
        return;
      }
      live.lastRestartAt = nowN;
      showRulePick();
      sendMsg({ t: 'gm_restart' });
      say('开局前先定规则');
      return;
    }
    resetBoard();
    say(pick(LINES.start));
  }

  /* 技能局 / 纯棋局：开局前弹一次，两人都点了、选一致才开局 */
  function ruleName(m) {
    return m === 'pure' ? '纯棋局' : '技能局';
  }

  function paintRules() {
    var pure = state.rules === 'pure';
    if (el.btnRules) {
      var short = ui.size === 's';
      el.btnRules.textContent = short
        ? (pure ? '纯棋 · 改' : '技能 · 改')
        : (pure ? '纯棋局' : '技能局') + ' · 改';
      el.btnRules.classList.toggle('pure', pure);
      el.btnRules.classList.add('rules');
      el.btnRules.classList.remove('hidden');
    }
    // 小号面板底栏挤，把「导出战报」收进外观托盘
    var small = ui.size === 's';
    if (el.trayShare) el.trayShare.classList.toggle('hidden', !small);
    if (el.btnShare) el.btnShare.classList.toggle('hidden', small);
    if (el.pill && state.mode === 'live' && live.room) {
      el.pill.textContent = (pure ? '● 联机 · 纯棋 · ' : '● 联机 · 技能 · ') + live.peerNick;
    }
    if (el.skills) el.skills.classList.toggle('hidden', pure);
  }

  function paintRulePick() {
    if (!el.rulePick) return;

    // 单人练手：一人说了算，点一下就开局，不需要对面确认
    if (state.mode !== 'live') {
      if (el.rpSkill) {
        el.rpSkill.classList.toggle('on', state.rules === 'skill');
        el.rpSkill.classList.toggle('mine', state.rules === 'skill');
      }
      if (el.rpPure) {
        el.rpPure.classList.toggle('on', state.rules === 'pure');
        el.rpPure.classList.toggle('mine', state.rules === 'pure');
      }
      if (el.rpTip) el.rpTip.textContent = '点一下就开局 · 现在是' + ruleName(state.rules);
      if (el.rpSub) {
        el.rpSub.textContent = state.lastRule
          ? '单人练手：选一个就开局，猫也会攒势放招 · 上次是' + ruleName(state.lastRule)
          : '单人练手：选一个就开局，猫也会攒势放招';
      }
      if (el.rpAgree) el.rpAgree.classList.add('hidden');
      if (el.rpDrop) {
        el.rpDrop.classList.remove('hidden');
        el.rpDrop.textContent = '先不下，关掉面板';
      }
      return;
    }

    if (el.rpDrop && el.rpDrop.textContent !== '这局不下') el.rpDrop.textContent = '这局不下';
    var mine = state.rulePicked;
    var peer = live.peerRule;
    if (el.rpSkill) el.rpSkill.classList.toggle('on', (mine || peer) === 'skill');
    if (el.rpPure) el.rpPure.classList.toggle('on', (mine || peer) === 'pure');
    if (el.rpSkill) el.rpSkill.classList.toggle('mine', mine === 'skill' || peer === 'skill');
    if (el.rpPure) el.rpPure.classList.toggle('mine', mine === 'pure' || peer === 'pure');

    var tip = '';
    if (mine && !peer) tip = '你选了' + ruleName(mine) + '，等对面确认…';
    else if (!mine && peer) tip = '对面选了' + ruleName(peer) + '，点它就同意';
    else if (mine && peer && mine !== peer) tip = '对面选了' + ruleName(peer) + '，点它即同意；点另一个会请它重新选';
    else if (mine && peer) tip = '两边都选了' + ruleName(mine) + '，开局';
    if (el.rpTip) el.rpTip.textContent = tip;
    if (el.rpAgree) {
      el.rpAgree.disabled = !live.peerRule || state.rulePicked === live.peerRule;
      el.rpAgree.classList.toggle('hidden', !live.peerRule);
    }
    if (el.rpSub) {
      if (mine && peer && mine === peer) el.rpSub.textContent = '规则一致，即将开局';
      else el.rpSub.textContent = state.lastRule
        ? '两人各选一个，选一致就开局 · 上次是' + ruleName(state.lastRule)
        : '两人各选一个，选一致就开局';
    }
  }

  function showRulePick() {
    state.rulePicked = '';
    live.peerRule = '';
    live.peerRuleAt = 0;
    live.pickAt = 0;
    live.matchStarted = false;
    state.ruleOpen = true;
    if (el.rpDetail) el.rpDetail.classList.add('hidden');
    if (el.rpMore) el.rpMore.classList.remove('on');
    if (el.rpMoreLabel) el.rpMoreLabel.textContent = '规则与玩法 · 展开';
    if (el.rulePick) el.rulePick.classList.remove('hidden');
    paintRulePick();
  }

  /* 规则面板开着时，棋局相关的键一律不响应，避免空盘导出、重复开新局 */
  function ruleLocked() {
    if (!state.ruleOpen) return false;
    toast('先把规则定了');
    return true;
  }

  function toggleRuleGuide() {
    if (!el.rpDetail) return;
    var open = el.rpDetail.classList.contains('hidden');
    el.rpDetail.classList.toggle('hidden', !open);
    if (el.rpMore) el.rpMore.classList.toggle('on', open);
    if (el.rpMoreLabel) el.rpMoreLabel.textContent = open ? '规则与玩法 · 收起' : '规则与玩法 · 展开';
  }

  function hideRulePick() {
    state.ruleOpen = false;
    if (el.rulePick) el.rulePick.classList.add('hidden');
  }

  function iStartFirst(mineAt, peerAt) {
    if (!peerAt) return true;
    if (mineAt > peerAt) return true;
    if (mineAt < peerAt) return false;
    return state.role !== 'guest';
  }

  function beginMatch(m) {
    if (live.matchStarted) return;
    live.matchStarted = true;
    state.rules = m === 'pure' ? 'pure' : 'skill';
    state.lastRule = state.rules;
    state.replay = null;
    state.skill = '';
    state.pending = null;
    saveRule();
    hideRulePick();
    live.gameNo = (live.gameNo || 0) + 1;
    applyColors();
    resetBoard();
    paintRules();
    paintSkillBar();
    sendMsg({ t: 'gm_new', g: live.gameNo, mode: state.rules });
    say(state.rules === 'pure' ? '纯棋局，只比落子' : '技能局，蓄势放招');
    pushChat('sys', '规则确认：' + ruleName(state.rules));
  }

  /* 单人开局：规则由自己定，选完就摆盘 */
  function beginSoloMatch(m) {
    state.rules = m === 'pure' ? 'pure' : 'skill';
    state.lastRule = state.rules;
    state.myColor = HUMAN;
    state.gameNo = (state.gameNo || 0) + 1;
    state.skill = '';
    state.pending = null;
    saveRule();
    hideRulePick();
    resetBoard();
    paintRules();
    paintSkillBar();
    say(state.rules === 'pure' ? '纯棋局，只比落子' : '技能局，猫也会攒势放招');
  }

  function saveRule() {
    safeCall(function () {
      return host.storage.set(RULE_KEY, state.rules);
    }, null);
  }

  /* 记住上次定的规则：下次弹面板时高亮它，不用重新按一遍 */
  function loadRule() {
    var saved = safeCall(function () {
      return host.storage.get(RULE_KEY);
    }, null);
    var apply = function (v) {
      if (v === 'pure' || v === 'skill') {
        state.rules = v;
        state.lastRule = v;
      }
      paintRules();
      paintSkillBar();
      if (state.ruleOpen) paintRulePick();
    };
    if (saved && typeof saved.then === 'function') {
      saved.then(apply, function () {
        apply(null);
      });
      return;
    }
    apply(saved);
  }

  function pickRule(m) {
    var target = m === 'pure' ? 'pure' : 'skill';
    if (state.mode !== 'live') {
      beginSoloMatch(target);
      return;
    }
    state.rulePicked = target;
    live.pickAt = Date.now();
    sendMsg({ t: 'gm_rule', m: target, at: live.pickAt });
    paintRulePick();
    if (live.peerRule === target) {
      if (iStartFirst(live.pickAt, live.peerRuleAt)) {
        beginMatch(target);
      } else if (el.rpTip) {
        el.rpTip.textContent = '对面也选了' + ruleName(target) + '，等它开局';
      }
    }
  }

  function onPeerRule(m, at) {
    live.peerRule = m === 'pure' ? 'pure' : 'skill';
    live.peerRuleAt = Number(at) || 0;
    paintRulePick();
    if (state.rulePicked === live.peerRule && iStartFirst(live.pickAt, live.peerRuleAt)) {
      beginMatch(live.peerRule);
      return;
    }
    if (!state.rulePicked) toast((live.peerNick || '对面') + ' 选了' + ruleName(live.peerRule));
  }

  function toggleRules() {
    showRulePick();
  }

  /* -------------------------------------------------------------- 启动 */

  function cacheDom() {
    el.levels = document.getElementById('levels');
    el.turnText = document.getElementById('turnText');
    el.turnDot = document.getElementById('turnDot');
    el.petImg = document.getElementById('petImg');
    el.petFrame = document.getElementById('petFrame');
    el.petSay = document.getElementById('petSay');
    el.petMeta = document.getElementById('petMeta');
    el.nWin = document.getElementById('nWin');
    el.nLose = document.getElementById('nLose');
    el.nStreak = document.getElementById('nStreak');
    el.nMoves = document.getElementById('nMoves');
    el.btnUndo = document.getElementById('btnUndo');
    el.btnNew = document.getElementById('btnNew');
    el.btnShare = document.getElementById('btnShare');
    el.toast = document.getElementById('toast');
    el.pill = document.getElementById('pill');
    el.btnInvite = document.getElementById('btnInvite');
    el.btnSolo = document.getElementById('btnSolo');
    el.banner = document.getElementById('banner');
    el.bannerText = document.getElementById('bannerText');
    el.btnAccept = document.getElementById('btnAccept');
    el.btnDecline = document.getElementById('btnDecline');
    el.selfImg = el.petImg;
    el.selfName = document.getElementById('selfName');
    el.peerImg = document.getElementById('peerImg');
    el.peerName = document.getElementById('peerName');
    el.seatPeer = document.getElementById('seatPeer');
    el.emotes = document.getElementById('emotes');
    el.skills = document.getElementById('skills');
    el.qiCount = document.getElementById('qiCount');
    el.qiFoe = document.getElementById('qiFoe');
    el.qiDots = document.getElementById('qiDots');
    el.skillBtns = document.getElementById('skillBtns');
    el.btnTune = document.getElementById('btnTune');
    el.tray = document.getElementById('tray');
    el.btnChat = document.getElementById('btnChat');
    el.chat = document.getElementById('chat');
    el.chatLog = document.getElementById('chatLog');
    el.chatInput = document.getElementById('chatInput');
    el.btnSend = document.getElementById('btnSend');
    el.petStrip = document.getElementById('petStrip');
    el.btnRules = document.getElementById('btnRules');
    el.rulePick = document.getElementById('rulePick');
    el.rpSub = document.getElementById('rpSub');
    el.rpTip = document.getElementById('rpTip');
    el.rpSkill = document.getElementById('rpSkill');
    el.rpPure = document.getElementById('rpPure');
    el.rpMore = document.getElementById('rpMore');
    el.rpDetail = document.getElementById('rpDetail');
    el.rpMoreIcon = document.getElementById('rpMoreIcon');
    el.rpAgree = document.getElementById('rpAgree');
    el.rpDrop = document.getElementById('rpDrop');
    el.btnReplay = document.getElementById('btnReplay');
    el.replay = document.getElementById('replay');
    el.replayInfo = document.getElementById('replayInfo');
    el.replayNote = document.getElementById('replayNote');
    el.rpPrev = document.getElementById('rpPrev');
    el.rpNext = document.getElementById('rpNext');
    el.rpAuto = document.getElementById('rpAuto');
    el.rpResume = document.getElementById('rpResume');
    el.rpScroll = document.getElementById('rpScroll');
    el.rpPuzzle = document.getElementById('rpPuzzle');
    el.rpClose = document.getElementById('rpClose');
    el.puzzle = document.getElementById('puzzle');
    el.pzBoard = document.getElementById('pzBoard');
    el.pzBtns = document.getElementById('pzBtns');
    el.pzSub = document.getElementById('pzSub');
    el.pzClose = document.getElementById('pzClose');
    el.trayShare = document.getElementById('trayShare');
    el.rpMoreLabel = document.getElementById('rpMoreLabel');
    canvas = document.getElementById('board');
    ctx = canvas.getContext('2d');
  }

  function bindEvents() {
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerleave', onPointerLeave);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });

    if (el.btnTune && el.tray) {
      el.btnTune.addEventListener('click', function () {
        el.tray.classList.toggle('hidden');
        el.btnTune.classList.toggle('on', !el.tray.classList.contains('hidden'));
      });
    }
    if (el.tray) {
      el.tray.addEventListener('click', function (ev) {
        var t = ev.target;
        if (!t || !t.getAttribute) return;
        var skinV = t.getAttribute('data-skin');
        var sizeV = t.getAttribute('data-size');
        var alphaV = t.getAttribute('data-alpha');
        if (skinV) setUi('skin', skinV);
        else if (sizeV) setUi('size', sizeV);
        else if (alphaV) setUi('alpha', alphaV);
      });
    }

    el.levels.addEventListener('click', function (ev) {
      var btn = ev.target.closest ? ev.target.closest('.lv') : null;
      if (!btn) return;
      setLevel(btn.getAttribute('data-level'));
    });

    el.btnUndo.addEventListener('click', undo);
    el.btnNew.addEventListener('click', newGame);
    el.btnShare.addEventListener('click', exportCard);

    if (el.btnInvite) el.btnInvite.addEventListener('click', toggleInvite);
    if (el.btnSolo) el.btnSolo.addEventListener('click', toSolo);
    if (el.btnAccept) {
      el.btnAccept.addEventListener('click', function () {
        if (el.banner) el.banner.classList.add('hidden');
        if (!host || !host.visit) return;
        Promise.resolve(host.visit.acceptInvite())
          .then(function () {
            mountLive();
            toast('应战，摆棋盘');
          })
          .catch(function () {});
      });
    }
    if (el.btnDecline) {
      el.btnDecline.addEventListener('click', function () {
        if (el.banner) el.banner.classList.add('hidden');
        if (host && host.visit) Promise.resolve(host.visit.declineInvite()).catch(function () {});
        toast('婉拒了这一盘');
      });
    }
    buildEmotes();

    if (el.btnChat) el.btnChat.addEventListener('click', toggleChat);
    if (el.btnRules) el.btnRules.addEventListener('click', toggleRules);
    if (el.rpSkill) el.rpSkill.addEventListener('click', function () { pickRule('skill'); });
    if (el.rpPure) el.rpPure.addEventListener('click', function () { pickRule('pure'); });
    if (el.rpMore) el.rpMore.addEventListener('click', toggleRuleGuide);
    if (el.rpAgree) el.rpAgree.addEventListener('click', agreePeerRule);
    if (el.rpDrop) el.rpDrop.addEventListener('click', quitRulePick);
    if (el.btnReplay) el.btnReplay.addEventListener('click', replayGame);
    if (el.rpPrev) el.rpPrev.addEventListener('click', function () {
      if (state.replay) replaySeek(state.replay.i - 1);
    });
    if (el.rpNext) el.rpNext.addEventListener('click', function () {
      if (state.replay) replaySeek(state.replay.i + 1);
    });
    if (el.rpAuto) el.rpAuto.addEventListener('click', replayAutoToggle);
    if (el.rpResume) el.rpResume.addEventListener('click', replayResume);
    if (el.rpScroll) el.rpScroll.addEventListener('click', exportScroll);
    if (el.rpPuzzle) el.rpPuzzle.addEventListener('click', showPuzzles);
    if (el.rpClose) el.rpClose.addEventListener('click', replayEnd);
    if (el.pzClose) el.pzClose.addEventListener('click', function () {
      if (el.puzzle) el.puzzle.classList.add('hidden');
    });
    if (el.pzBtns) {
      el.pzBtns.addEventListener('click', function (ev) {
        var b = ev.target && ev.target.closest ? ev.target.closest('[data-at]') : null;
        if (!b && ev.target && ev.target.getAttribute && ev.target.getAttribute('data-at')) b = ev.target;
        if (!b) return;
        startPuzzle(Number(b.getAttribute('data-at')));
      });
    }
    if (el.trayShare) el.trayShare.addEventListener('click', exportCard);
    if (el.btnSend) el.btnSend.addEventListener('click', sendChat);
    if (el.chatInput) {
      el.chatInput.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' && !ev.isComposing && !ev.shiftKey) {
          ev.preventDefault();
          sendChat();
        }
      });
      el.chatInput.addEventListener('focus', function () {
        el.chatInput.classList.remove('hint');
      });
    }

    if (el.skillBtns) {
      el.skillBtns.addEventListener('click', function (ev) {
        var btn = ev.target.closest ? ev.target.closest('.skill') : null;
        if (!btn || btn.disabled) return;
        setSkill(btn.getAttribute('data-skill'));
      });
    }

    window.addEventListener('resize', function () {
      layout();
      draw();
    });

    if (typeof ResizeObserver === 'function') {
      new ResizeObserver(function () {
        layout();
        draw();
      }).observe(canvas.parentNode);
    }
  }

  function wireVisit() {
    if (!host || !host.visit || typeof host.visit.on !== 'function') return;

    host.visit.on('roomChanged', function (room) {
      applyRoom(room);
      if (room && (room.autoJoined || room.loopback) && state.mode !== 'live') {
        mountLive();
      } else if (room && room.inviting && state.mode !== 'live') {
        live.inviting = true;
      }
      syncBridgeUi();
      paintSeats();
    });

    host.visit.on('invite', function () {
      if (el.banner) el.banner.classList.remove('hidden');
      if (el.bannerText) el.bannerText.textContent = (live.peerNick || '好友') + ' 邀你下一盘五子棋';
    });

    host.visit.on('inviteReply', function (ev) {
      live.inviting = false;
      syncBridgeUi();
      if (ev && ev.accept) {
        mountLive();
        toast('对面应战了');
      } else {
        toast('对面这次不接');
      }
    });

    host.visit.on('inviteCancel', function () {
      live.inviting = false;
      syncBridgeUi();
      if (el.banner) el.banner.classList.add('hidden');
    });

    host.visit.on('msg', function (payload) {
      if (payload && payload.t === 'gm_exit' && state.mode !== 'live') return;
      if (state.mode !== 'live') {
        mountLive();
      }
      handlePeerMsg(payload);
    });

    host.visit.on('exit', function () {
      if (state.mode === 'live') {
        state.mode = 'solo';
        state.myColor = HUMAN;
        syncBridgeUi();
        paintSeats();
        toast('对面离开了房间');
      }
    });

    host.visit.on('error', function (err) {
      toast('联机提示：' + ((err && (err.msg || err.code)) || '同步受限'));
    });
  }

  function boot() {
    cacheDom();
    host = bridge();

    if (host && typeof host.on === 'function') {
      host.on('pet-changed', function (meta) {
        if (!meta) return;
        if (typeof meta.name === 'string' && meta.name) {
          live.selfNick = meta.name;
          if (pet.name !== meta.name) {
            pet.name = meta.name;
            paintPetMeta();
          }
        }
        if (typeof meta.avatarDataUrl === 'string' && meta.avatarDataUrl.indexOf('data:image/') === 0) {
          live.selfAvatar = meta.avatarDataUrl;
          paintSeats();
        }
      });
    }

    layout();
    bindEvents();
    resetBoard();
    loadStats();
    loadUi();
    loadRule();
    loadPet();
    say(pick(LINES.start));
    el.btnUndo.disabled = true;
    syncBridgeUi();
    paintSeats();

    if (!host) return;
    wireVisit();

    Promise.resolve()
      .then(function () {
        return host.ready ? host.ready() : null;
      })
      .then(function (info) {
        if (info && info.locale) locale = String(info.locale);
        var meta = (info && info.petMeta) || null;
        if (meta && typeof meta.name === 'string' && meta.name) {
          live.selfNick = meta.name;
          pet.name = meta.name;
          paintPetMeta();
        }
        if (meta && typeof meta.avatarDataUrl === 'string' && meta.avatarDataUrl.indexOf('data:image/') === 0) {
          live.selfAvatar = meta.avatarDataUrl;
        }
        var room = (info && info.room) || null;
        if (!room && host.visit && host.visit.getRoom) {
          return Promise.resolve(host.visit.getRoom()).catch(function () {
            return null;
          });
        }
        return room;
      })
      .then(function (room) {
        if (room) {
          applyRoom(room);
          if (room.autoJoined || room.loopback) {
            mountLive();
          } else {
            if (room.inviting) live.inviting = true;
            syncBridgeUi();
            paintSeats();
            showRulePick();
          }
        } else {
          paintSeats();
          showRulePick();
        }
      })
      .catch(function () {
        paintSeats();
      });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();












