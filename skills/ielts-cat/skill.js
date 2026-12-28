/* 烤鸭猫 · 雅思贴猫词屋 (KCS-IELTS-CAT) · MIT · 100% 纯本地离线 */
(function () {
  'use strict';

  var FULL_W = 440, FULL_H = 570;
  var TICKER_W = 428, TICKER_H = 140;

  var app = document.getElementById('app');
  var FSRS = window.IELTS_FSRS;
  var TOPICS = window.IELTS_TOPICS || [];
  var CEFR = window.IELTS_CEFR || ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
  var RAW_WORDS = window.IELTS_WORDS || [];
  var PARA_DRILLS = window.IELTS_PARAPHRASE_DRILLS || [];
  var host = window.KuroSkill || null;

  function $(id) { return document.getElementById(id); }

  function ask(fn) {
    if (!host) return Promise.resolve(null);
    try { return Promise.resolve(fn(host)).catch(function () { return null; }); }
    catch (_) { return Promise.resolve(null); }
  }

  /* ---------- 词库索引 ---------- */
  var WORD_BY_KEY = Object.create(null);
  var WORDS_BY_TOPIC = [];
  function rebuildWordIndex() {
    RAW_WORDS = window.IELTS_WORDS || [];
    WORD_BY_KEY = Object.create(null);
    WORDS_BY_TOPIC = [];
    for (var ti = 0; ti < TOPICS.length; ti++) WORDS_BY_TOPIC.push([]);
    for (var wi = 0; wi < RAW_WORDS.length; wi++) {
      var rec = RAW_WORDS[wi];
      var key = String(rec[0]).toLowerCase();
      WORD_BY_KEY[key] = rec;
      var tIdx = rec[10] | 0;
      if (WORDS_BY_TOPIC[tIdx]) WORDS_BY_TOPIC[tIdx].push(rec);
    }
  }
  rebuildWordIndex();

  var DECK_META = [
    { id: 'band6', name: 'Band 6.0 夯实', desc: 'A2–B1 基础高频' },
    { id: 'band7', name: 'Band 7.0 核心', desc: 'B2 提分主力词' },
    { id: 'band8', name: 'Band 8.0+ 冲刺', desc: 'C1–C2 学术高阶' },
    { id: 'paraphrase', name: '同义替换专项', desc: '阅读/写作 Paraphrase' },
    { id: 'all', name: '全量 7,298 词', desc: 'A1–C2 完整图鉴' },
    { id: 'custom', name: '我的生词本', desc: '本地导入自定义词' }
  ];

  /* ---------- 运行态 ---------- */
  var state = FSRS.defaultState();
  var petMeta = { breed: 'black', name: '小黑猫', renderMode: '3d', locale: 'zh-CN' };
  var activeView = 'study';     // study | atlas | setup | report
  var isTicker = false;
  var suspended = false;
  var busy = false;
  var privacy = false;
  var resuming = false;

  // 当前题目状态
  var currentWord = null;       // [w, uk, us, posZh, exEn, exZh, col, syn, tip, cefrIdx, topicIdx]
  var currentMode = 'type';     // type | dictate | paraphrase | cloze
  var typedChars = '';
  var hintLevel = 0;
  var hadErrorOnWord = false;
  var revealed = false;         // 是否已答完/揭晓进入 FSRS 评分阶段
  var paraQuiz = null;          // { source, zh, answer, options: [{w, zh, ok}], pickedIdx }
  var sessionStreak = 0;
  var recentWords = [];         // 近期出现过的词（防连抽）
  var sessionBestWord = null;   // 今日金词，用于海报

  // 摸鱼词条轮播状态
  var tickerWord = null;
  var tickerTimer = 0;
  var tickerElapsed = 0;
  var tickerPaused = false;
  var tickerLastTs = 0;

  // 舞台定位与桌宠姿态
  var stageRect = null;
  var side = 1;
  var lastWin = null;
  var busyHoverStart = 0;
  var pollTimer = 0;
  var poseTimer = 0;
  var mood = null;
  var paw = null;
  var sulkSign = 1;

  // 星图动画状态
  var atlasRaf = 0;
  var atlasPhase = 0;
  var atlasLastTs = 0;
  var atlasNodes = [];
  var atlasHoverIdx = -1;

  // 海报猫咪图缓存
  var cachedCatSnapUrl = '';

  /* ---------- 自适应缩放 ---------- */
  function fit() {
    var w = isTicker ? TICKER_W : FULL_W;
    var h = isTicker ? TICKER_H : FULL_H;
    var s = Math.min(1, window.innerWidth / w, window.innerHeight / h);
    app.style.transform = s < 1 ? 'scale(' + s + ')' : '';
  }
  window.addEventListener('resize', fit);
  fit();

  /* ---------- Toast ---------- */
  var toastTimer = 0;
  function toast(msg) {
    var el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.hidden = true;
    }, 2200);
  }

  /* ---------- 存储读写 ---------- */
  var saveTimer = 0;
  function saveNow() {
    clearTimeout(saveTimer);
    saveTimer = 0;
    FSRS.pruneStateForQuota(state);
    return ask(function (k) { return k.storage.set(FSRS.STORAGE_KEY, state); });
  }
  function saveSoon() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 450);
  }
  function loadState() {
    return ask(function (k) { return k.storage.get(FSRS.STORAGE_KEY); }).then(function (saved) {
      if (saved && typeof saved === 'object') {
        var def = FSRS.defaultState();
        state = Object.assign(def, saved);
        if (state.order !== 'alpha' && state.order !== 'random') state.order = 'random';
        if (!state.cards || typeof state.cards !== 'object') state.cards = {};
        if (!state.days || typeof state.days !== 'object') state.days = {};
        if (!Array.isArray(state.customWords)) state.customWords = [];
      }
      applyTheme();
      syncAmbientAudio();
      syncCursorProp();
      syncReminder();
    });
  }

  /* ---------- 词书过滤 & 队列抽词 ---------- */
  function getCustomRecords() {
    var out = [];
    for (var i = 0; i < state.customWords.length; i++) {
      var cw = state.customWords[i];
      var w = String(cw[0] || '').trim();
      if (!w) continue;
      var matched = WORD_BY_KEY[w.toLowerCase()];
      if (matched) {
        out.push(matched);
      } else {
        out.push([w, '', '', cw[1] || '自定义生词', cw[2] || '', '', '', cw[3] || '', '来自你的自定义生词本', 3, 18]);
      }
    }
    return out;
  }

  function getDeckPool(deckId, topicIdx) {
    var base;
    if (deckId === 'custom') {
      base = getCustomRecords();
      if (base.length === 0) base = RAW_WORDS.filter(function (r) { return r[9] === 3; });
    } else if (deckId === 'band6') {
      base = RAW_WORDS.filter(function (r) { return r[9] === 1 || r[9] === 2; });
    } else if (deckId === 'band7') {
      base = RAW_WORDS.filter(function (r) { return r[9] === 3; });
    } else if (deckId === 'band8') {
      base = RAW_WORDS.filter(function (r) { return r[9] === 4 || r[9] === 5; });
    } else if (deckId === 'paraphrase') {
      base = RAW_WORDS.filter(function (r) { return Boolean(r[7]) && r[9] >= 2; });
    } else {
      base = RAW_WORDS;
    }
    if (typeof topicIdx === 'number' && topicIdx >= 0 && deckId !== 'custom') {
      var filtered = base.filter(function (r) { return r[10] === topicIdx; });
      if (filtered.length > 0) return filtered;
      return WORDS_BY_TOPIC[topicIdx] || base;
    }
    return base;
  }

  function countDeckSize(deckId) {
    if (deckId === 'custom') return state.customWords.length;
    return getDeckPool(deckId, -1).length;
  }

  function countStats() {
    var now = FSRS.nowMin();
    var cards = state.cards || {};
    var keys = Object.keys(cards);
    var learned = 0, mastered = 0, due = 0;
    for (var i = 0; i < keys.length; i++) {
      var c = cards[keys[i]];
      if (!c) continue;
      learned++;
      if (FSRS.isMastered(c)) mastered++;
      if (FSRS.isDue(c, now)) due++;
    }
    var todayKey = FSRS.todayStr();
    var td = state.days[todayKey] || [0, 0, 0];
    return {
      learned: learned,
      mastered: mastered,
      due: due,
      todayDone: td[0] || 0,
      todayRight: td[1] || 0,
      todayWrong: td[2] || 0,
      streakDays: FSRS.calcStreakDays(state.days || {})
    };
  }

  function pickNextWord(preferParaphrase) {
    var pool = getDeckPool(state.deck, state.topic);
    if (!pool.length) pool = RAW_WORDS;
    var now = FSRS.nowMin();
    var recentSet = Object.create(null);
    for (var r = 0; r < recentWords.length; r++) recentSet[recentWords[r]] = true;

    // 1. 优先抽 FSRS 已到期的复习词（按最早到期排序）
    var dueList = [];
    for (var i = 0; i < pool.length; i++) {
      var item = pool[i];
      var k = item[0].toLowerCase();
      if (recentSet[k]) continue;
      var card = state.cards[k];
      if (card && FSRS.isDue(card, now)) {
        if (preferParaphrase && !item[7]) continue;
        dueList.push({ item: item, due: card[3] });
      }
    }
    if (dueList.length > 0) {
      dueList.sort(function (a, b) { return a.due - b.due; });
      return dueList[0].item;
    }

    // 2. 抽新词（优先未学过且带例句/搭配的词）
    var unseen = [];
    for (var j = 0; j < pool.length; j++) {
      var w = pool[j];
      var wk = w[0].toLowerCase();
      if (state.cards[wk] || recentSet[wk]) continue;
      if (preferParaphrase && !w[7]) continue;
      if (state.mode === 'cloze' && (!w[4] || w[4].toLowerCase().indexOf(wk) < 0)) continue;
      unseen.push(w);
    }
    if (unseen.length > 0) {
      if (state.order === 'alpha') {
        // 严格按词库 A→Z 顺序依次出新词
        return unseen[0];
      }
      // 全词库真随机（跨全部 A–Z 字母均匀抽词，不再局限前 60 个 A 开头词）
      return unseen[Math.floor(Math.random() * unseen.length)];
    }

    // 3. 兜底从当前池随机挑一个未刚出现的词
    for (var t = 0; t < 20; t++) {
      var cand = pool[Math.floor(Math.random() * pool.length)];
      if (!recentSet[cand[0].toLowerCase()]) return cand;
    }
    return pool[Math.floor(Math.random() * pool.length)];
  }

  /* ---------- 同义替换题生成器 ---------- */
  function buildParaphraseQuiz(wordRec) {
    // 45% 概率优先从 40 组雅思高频升级替换矩阵出题（直击考鸭痛点）
    var useMatrix = state.deck === 'paraphrase' || Math.random() < 0.45;
    var source = '', zh = '', targetWord = '', targetRec = wordRec;

    if (useMatrix && PARA_DRILLS.length > 0) {
      var drill = PARA_DRILLS[Math.floor(Math.random() * PARA_DRILLS.length)];
      var upgrades = drill[1];
      var chosen = upgrades[Math.floor(Math.random() * upgrades.length)];
      if (WORD_BY_KEY[chosen.toLowerCase()]) {
        source = drill[0];
        zh = drill[2];
        targetWord = chosen;
        targetRec = WORD_BY_KEY[chosen.toLowerCase()];
        currentWord = targetRec;
      }
    }

    if (!targetWord) {
      var syns = String(wordRec[7] || '').split('|').filter(Boolean);
      if (syns.length > 0) {
        source = syns[0];
        targetWord = wordRec[0];
        zh = wordRec[3];
      } else {
        source = wordRec[0];
        targetWord = wordRec[0];
        zh = wordRec[3];
      }
    }

    // 选 3 个不同义的雅思高分干扰词
    var forbid = Object.create(null);
    forbid[targetWord.toLowerCase()] = true;
    forbid[source.toLowerCase()] = true;
    String(targetRec[7] || '').split('|').forEach(function (s) {
      if (s) forbid[s.toLowerCase()] = true;
    });

    var distractors = [];
    var guard = 0;
    while (distractors.length < 3 && guard < 200) {
      guard++;
      var r = RAW_WORDS[Math.floor(Math.random() * RAW_WORDS.length)];
      if (!r || r[9] < 2) continue;
      var rl = r[0].toLowerCase();
      if (forbid[rl]) continue;
      forbid[rl] = true;
      distractors.push({ w: r[0], zh: shortZh(r[3]), ok: false });
    }

    var options = [{ w: targetRec[0], zh: shortZh(targetRec[3]), ok: true }].concat(distractors);
    for (var i = options.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = options[i]; options[i] = options[j]; options[j] = tmp;
    }

    return {
      source: source,
      zh: zh,
      answer: targetRec[0],
      options: options,
      pickedIdx: -1
    };
  }

  function shortZh(posZh) {
    var s = String(posZh || '').replace(/^[a-z./]+\s+/i, '');
    var parts = s.split(/[；;，,]/);
    return (parts[0] || s).slice(0, 14);
  }

  /* ---------- WebAudio：机械轴音效 + 离线雨声/咖啡馆白噪音 ---------- */
  var audioCtx = null;
  var ambNode = null;
  var ambGain = null;
  var ambKind = 'off';
  var PENTA = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.5];

  function ensureAudio() {
    if (audioCtx) {
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(function () {});
      return audioCtx;
    }
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    try { audioCtx = new Ctx(); } catch (_) { audioCtx = null; }
    return audioCtx;
  }

  function playTone(freq, delay, dur, vol, wave) {
    if (!state.sfx) return;
    var ctx = ensureAudio();
    if (!ctx) return;
    var t = ctx.currentTime + (delay || 0);
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    osc.type = wave || 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0008, t);
    g.gain.linearRampToValueAtTime(vol || 0.12, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0006, t + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function playKeyClick(pos) {
    if (!state.sfx) return;
    var note = PENTA[pos % PENTA.length];
    playTone(note, 0, 0.065, 0.065, 'triangle');
  }

  function playErrorSfx() {
    playTone(174.6, 0, 0.14, 0.11, 'sine');
    playTone(146.8, 0.05, 0.16, 0.09, 'sine');
  }

  function playSuccessSfx(isStreakMilestone) {
    if (isStreakMilestone) {
      playTone(523.25, 0, 0.12, 0.13, 'triangle');
      playTone(659.25, 0.07, 0.12, 0.13, 'triangle');
      playTone(783.99, 0.14, 0.14, 0.14, 'triangle');
      playTone(1046.5, 0.21, 0.26, 0.15, 'triangle');
    } else {
      playTone(659.25, 0, 0.12, 0.12, 'triangle');
      playTone(880.0, 0.08, 0.2, 0.13, 'triangle');
    }
  }

  function stopAmbient() {
    if (ambNode) {
      try { ambNode.stop(); } catch (_) {}
      try { ambNode.disconnect(); } catch (_) {}
      ambNode = null;
    }
    if (ambGain) {
      try { ambGain.disconnect(); } catch (_) {}
      ambGain = null;
    }
    ambKind = 'off';
  }

  function syncAmbientAudio() {
    var want = state.ambient || 'off';
    var quickBtn = $('btn-ambient-quick');
    if (quickBtn) {
      quickBtn.classList.toggle('on', want !== 'off');
      quickBtn.textContent = want === 'cafe' ? '☕' : '🌧️';
    }
    if (want === ambKind) return;
    stopAmbient();
    if (want === 'off' || suspended) return;

    var ctx = ensureAudio();
    if (!ctx) return;
    var sr = ctx.sampleRate || 44100;
    var len = sr * 4;
    var buf = ctx.createBuffer(1, len, sr);
    var ch = buf.getChannelData(0);
    // 生成柔和粉红/褐噪离线循环纹理
    var b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, last = 0;
    for (var i = 0; i < len; i++) {
      var white = Math.random() * 2 - 1;
      if (want === 'rain') {
        b0 = 0.99765 * b0 + white * 0.0990460;
        b1 = 0.96300 * b1 + white * 0.2965164;
        b2 = 0.57000 * b2 + white * 1.0526913;
        ch[i] = (b0 + b1 + b2 + white * 0.1848) * 0.08;
      } else {
        last = (last + 0.02 * white) / 1.02;
        b3 = 0.99 * b3 + white * 0.04;
        ch[i] = (last * 1.8 + b3 * 0.45) * 0.14;
      }
    }
    var src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    var filter = ctx.createBiquadFilter();
    filter.type = want === 'rain' ? 'bandpass' : 'lowpass';
    filter.frequency.value = want === 'rain' ? 1150 : 420;
    filter.Q.value = want === 'rain' ? 0.55 : 0.7;

    var g = ctx.createGain();
    g.gain.value = want === 'rain' ? 0.22 : 0.30;

    src.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    src.start();
    ambNode = src;
    ambGain = g;
    ambKind = want;
  }

  function duckAmbient(down) {
    if (!ambGain || !audioCtx) return;
    var target = down ? 0.06 : (ambKind === 'rain' ? 0.22 : 0.30);
    try {
      ambGain.gain.setTargetAtTime(target, audioCtx.currentTime, 0.08);
    } catch (_) {}
  }

  /* ---------- 系统本地英美双口音语音朗读 ---------- */
  var voiceCache = { uk: null, us: null, any: null };

  function refreshVoices() {
    if (!window.speechSynthesis || !window.speechSynthesis.getVoices) return;
    var list = window.speechSynthesis.getVoices() || [];
    var uk = null, us = null, anyEn = null;
    for (var i = 0; i < list.length; i++) {
      var v = list[i];
      if (!v || !v.lang) continue;
      var lang = v.lang.toLowerCase();
      if (lang.indexOf('en') !== 0) continue;
      var isLocal = v.localService === true;
      if (/^en[-_]gb/.test(lang) && (!uk || (isLocal && !uk.localService))) uk = v;
      if (/^en[-_]us/.test(lang) && (!us || (isLocal && !us.localService))) us = v;
      if (!anyEn || (isLocal && !anyEn.localService)) anyEn = v;
    }
    voiceCache.uk = uk || anyEn;
    voiceCache.us = us || anyEn;
    voiceCache.any = anyEn;
  }

  function speakWord(text, manual) {
    if (!text) return;
    if (!manual && !state.voice) return;
    if (!window.speechSynthesis) {
      if (manual) toast('当前环境未检测到语音引擎，可对照 IPA 音标拼写');
      return;
    }
    try {
      refreshVoices();
      var chosen = state.accent === 'us' ? (voiceCache.us || voiceCache.any) : (voiceCache.uk || voiceCache.any);
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      if (chosen) u.voice = chosen;
      u.lang = state.accent === 'us' ? 'en-US' : 'en-GB';
      u.rate = 0.92;
      u.onstart = function () { duckAmbient(true); };
      u.onend = function () { duckAmbient(false); };
      u.onerror = function () { duckAmbient(false); };
      window.speechSynthesis.speak(u);
    } catch (_) {
      duckAmbient(false);
      if (manual) toast('语音朗读暂不可用，请对照音标');
    }
  }

  /* ---------- 桌宠联动（姿态、特效、光标羽毛笔、Dock、定时抽考） ---------- */
  var DUCK_QUILL_SVG =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
    '<path d="M52 10C37 12 24 22 18 38l-6 14 14-6c16-6 26-19 26-36z" fill="#fde68a" stroke="#b45309" stroke-width="3" stroke-linejoin="round"/>' +
    '<path d="M12 52L42 22" stroke="#b45309" stroke-width="2.5" stroke-linecap="round"/>' +
    '<circle cx="44" cy="18" r="4" fill="#a3e635"/></svg>';

  function syncCursorProp() {
    if (!state.cursorProp || suspended || busy) {
      return ask(function (k) { return k.overlay.clearCursorProp(); });
    }
    return ask(function (k) {
      return k.overlay.setCursorProp({
        style: 'custom',
        imageDataUrl: 'data:image/svg+xml;utf8,' + encodeURIComponent(DUCK_QUILL_SVG),
        size: 0.95,
        physics: 'fixed',
        color: '#f5c451'
      });
    });
  }

  function setMood(kind, ms, extraRoll) {
    mood = { kind: kind, until: performance.now() + ms, roll: extraRoll || 0 };
  }

  function reactCorrect(streak) {
    var big = streak > 0 && (streak === 3 || streak === 5 || streak % 10 === 0);
    setMood(big ? 'celebrate' : 'happy', big ? 1350 : 950);
    if (big) {
      ask(function (k) { return k.pet.playMotion('celebrate'); });
      ask(function (k) { return k.overlay.spawnVfx({ kind: 'star', x: 0.5, y: 0.24, color: '#f5c451' }); });
    } else {
      ask(function (k) { return k.overlay.spawnVfx({ kind: 'heart', x: 0.5, y: 0.28, color: '#fb7185' }); });
    }
  }

  function reactWrong() {
    sulkSign = -sulkSign;
    setMood('sulk', 620, 0.22 * sulkSign);
    ask(function (k) { return k.pet.playMotion('skid'); });
    ask(function (k) { return k.overlay.spawnVfx({ kind: 'question', x: 0.5, y: 0.28, color: '#f5c451' }); });
  }

  function reactPurr() {
    setMood('purr', 720);
    ask(function (k) { return k.overlay.spawnVfx({ kind: 'heart', x: 0.5, y: 0.30, color: '#a3e635' }); });
  }

  function pawTap(hand) {
    paw = { left: hand === 'L', until: performance.now() + 170 };
  }

  function tickPose() {
    if (suspended || busy) return;
    var now = performance.now();
    if (mood && now > mood.until) mood = null;
    if (paw && now > paw.until) paw = null;

    var pose = { weight: 1 };
    if (mood && (mood.kind === 'happy' || mood.kind === 'celebrate')) {
      pose.catchHappy = 1;
      pose.torsoStretchY = mood.kind === 'celebrate' ? 0.3 : 0.18;
      pose.pawActive = true;
      pose.pawLX = -0.15; pose.pawLY = 0.6;
      pose.pawRX = 0.15; pose.pawRY = 0.6;
    } else if (mood && mood.kind === 'sulk') {
      pose.rootRoll = mood.roll || 0.2;
      pose.headPitch = -0.25;
      pose.airplaneEars = 0.55;
    } else if (mood && mood.kind === 'purr') {
      pose.catchHappy = 0.9;
      pose.squash = 0.12;
    } else if (paw) {
      pose.pawActive = true;
      pose.pawLX = paw.left ? -0.22 : 0.05; pose.pawLY = paw.left ? 0.54 : 0.16;
      pose.pawRX = paw.left ? 0.05 : 0.22; pose.pawRY = paw.left ? 0.16 : 0.54;
    } else {
      pose.earPerk = 0.2;
    }
    ask(function (k) { return k.pet.setPose(pose); });
  }

  function syncDock() {
    var st = countStats();
    var tierInfo = FSRS.getBandTier(st.learned);
    var ratio = Math.min(1, st.todayDone / Math.max(1, state.goal));
    ask(function (k) {
      return k.dock.set({
        value: st.todayDone + '/' + state.goal,
        unit: '词',
        badge: tierInfo.tier.band,
        tooltip: '烤鸭猫 · 已掌握 ' + st.mastered + ' 词 · 待复习 ' + st.due,
        accent: ratio >= 1 ? '#a3e635' : '#f5c451',
        progress: ratio
      });
    });
  }

  function syncReminder() {
    ask(function (k) { return k.reminder.clear(); }).then(function () {
      if (!state.reminderMins || state.reminderMins <= 0) return;
      var sample = pickNextWord(false);
      var sub = sample ? (sample[0] + ' ' + sample[1] + ' · ' + shortZh(sample[3])) : '摸摸猫背 5 个雅思词吧';
      ask(function (k) {
        return k.reminder.set({
          id: 'ielts-cat-quiz',
          kind: 'interval',
          intervalMinutes: state.reminderMins,
          title: '🦆 烤鸭猫抽考时间！',
          sub: sub,
          icon: '🦆',
          accent: '#f5c451',
          actionLabel: '开背'
        });
      });
    });
  }

  /* ---------- 舞台贴猫定位、DPI 归一与自由拖拽 ---------- */
  var lastArea = null;
  var boundsQueue = Promise.resolve();
  var pendingBounds = null;
  var dragState = null;
  var dragSuppressClickUntil = 0;
  var dragGuardTimer = 0;

  function normalizeStageScreen(st) {
    if (!st) return null;
    // 5.2.7+ 返回显示器和宠物的物理像素，setOverlayBounds 接受逻辑像素；兼容已返回逻辑坐标的宿主/模拟器
    var sf = (Number.isFinite(st.scaleFactor) && st.scaleFactor > 0 &&
      Math.abs((window.screen && window.screen.availWidth || 0) - (st.monitorRight - st.monitorLeft)) > 1)
      ? st.scaleFactor : 1;
    var left = Math.round(st.monitorLeft / sf);
    var top = Math.round(st.monitorTop / sf);
    var right = Math.round(st.monitorRight / sf);
    var bottom = Math.round(st.monitorBottom / sf);
    var winX = Math.round(st.winX / sf);
    var winY = Math.round(st.winY / sf);
    var winW = Math.round(st.winW / sf);
    var winH = Math.round(st.winH / sf);
    if (![left, top, right, bottom, winX, winY, winW, winH].every(Number.isFinite)) return null;
    if (right - left < 220 || bottom - top < 140) return null;
    return {
      sf: sf,
      left: left, top: top, right: right, bottom: bottom,
      winX: winX, winY: winY, winW: winW, winH: winH,
      cursorX: Number.isFinite(st.cursorX) ? Math.round(st.cursorX / sf) : 0,
      cursorY: Number.isFinite(st.cursorY) ? Math.round(st.cursorY / sf) : 0
    };
  }

  function clampOverlayPos(x, y, w, h, area) {
    if (!area) return { x: Math.round(x), y: Math.round(y) };
    var minX = area.left + 6;
    var maxX = Math.max(minX, area.right - w - 6);
    var minY = area.top + 6;
    var maxY = Math.max(minY, area.bottom - h - 6);
    return {
      x: Math.max(minX, Math.min(maxX, Math.round(x))),
      y: Math.max(minY, Math.min(maxY, Math.round(y)))
    };
  }

  function pushOverlayBounds(x, y, w, h) {
    stageRect = { x: Math.round(x), y: Math.round(y), w: w, h: h };
    pendingBounds = { x: stageRect.x, y: stageRect.y, width: w, height: h };
    boundsQueue = boundsQueue.then(function () {
      if (!pendingBounds || suspended) return;
      var target = pendingBounds;
      pendingBounds = null;
      return ask(function (k) {
        return k.stage.setOverlayBounds(target);
      });
    });
    return boundsQueue;
  }

  function placeBesideCat(st, forceSnap) {
    var area = normalizeStageScreen(st);
    if (!area) return Promise.resolve();
    lastArea = area;
    var w = isTicker ? TICKER_W : FULL_W;
    var h = isTicker ? TICKER_H : FULL_H;

    if (!forceSnap && state.manualPos && Number.isFinite(state.manualPos.x) && Number.isFinite(state.manualPos.y)) {
      var kept = clampOverlayPos(state.manualPos.x, state.manualPos.y, w, h, area);
      state.manualPos = { x: kept.x, y: kept.y };
      return pushOverlayBounds(kept.x, kept.y, w, h);
    }

    var leftBound = area.left + 10;
    var rightBound = Math.max(leftBound, area.right - w - 10);
    var topBound = area.top + 10;
    var bottomBound = Math.max(topBound, area.bottom - h - 10);

    var x, y;
    if (isTicker) {
      x = Math.max(leftBound, Math.min(rightBound, Math.round(area.winX + (area.winW - w) * 0.5)));
      var above = area.winY - h - 8;
      y = above >= topBound ? above : Math.min(bottomBound, area.winY + area.winH + 8);
    } else {
      var rightX = area.winX + area.winW + 12;
      var leftX = area.winX - w - 12;
      if (rightX <= rightBound) { side = 1; x = rightX; }
      else if (leftX >= leftBound) { side = -1; x = leftX; }
      else { side = 1; x = Math.max(leftBound, Math.min(rightBound, rightX)); }
      y = Math.max(topBound, Math.min(bottomBound, Math.round(area.winY + area.winH * 0.5 - h * 0.5)));
    }

    return pushOverlayBounds(x, y, w, h);
  }

  function snapBackToCat() {
    state.manualPos = null;
    saveSoon();
    ask(function (k) { return k.stage.getScreenState(); }).then(function (st) {
      if (st) {
        var area = normalizeStageScreen(st);
        if (area) lastWin = { x: area.winX, y: area.winY };
        placeBesideCat(st, true);
      }
    });
    toast('🧲 已重新贴靠在猫猫身旁');
  }

  function bindWindowDrag() {
    function isBorderless() {
      return Boolean(lastArea) && Math.abs(window.outerWidth - window.innerWidth) < 4 && Math.abs(window.outerHeight - window.innerHeight) < 4;
    }
    function readPt(e) {
      if (isBorderless()) return { x: e.screenX, y: e.screenY };
      return { x: e.clientX, y: e.clientY };
    }
    function endDrag(ev) {
      clearTimeout(dragGuardTimer);
      if (!dragState) return;
      var g = dragState;
      dragState = null;
      app.classList.remove('is-dragging');
      try {
        if (g.node && g.node.hasPointerCapture && g.node.hasPointerCapture(g.id)) {
          g.node.releasePointerCapture(g.id);
        }
      } catch (_) {}
      if (g.moved) {
        dragSuppressClickUntil = performance.now() + 260;
        if (stageRect) {
          state.manualPos = { x: stageRect.x, y: stageRect.y };
          saveSoon();
        }
      }
      void ev;
    }
    function armGuard() {
      clearTimeout(dragGuardTimer);
      dragGuardTimer = setTimeout(function () { endDrag(); }, 3500);
    }

    function attachHandle(node, ignoreSelector) {
      if (!node) return;
      node.addEventListener('pointerdown', function (e) {
        if (e.button !== 0 || suspended || busy) return;
        if (ignoreSelector && e.target && e.target.closest(ignoreSelector)) return;
        var origin = stageRect || (state.manualPos ? { x: state.manualPos.x, y: state.manualPos.y, w: isTicker ? TICKER_W : FULL_W, h: isTicker ? TICKER_H : FULL_H } : null);
        if (!origin) {
          ask(function (k) { return k.stage.getScreenState(); }).then(function (st) {
            if (st) placeBesideCat(st, false);
          });
          return;
        }
        dragState = {
          node: node,
          id: e.pointerId,
          start: readPt(e),
          fromX: origin.x,
          fromY: origin.y,
          w: isTicker ? TICKER_W : FULL_W,
          h: isTicker ? TICKER_H : FULL_H,
          moved: false
        };
        armGuard();
        try { node.setPointerCapture(e.pointerId); } catch (_) {}
      });

      node.addEventListener('pointermove', function (e) {
        if (!dragState || e.pointerId !== dragState.id) return;
        if (!e.buttons) { endDrag(e); return; }
        armGuard();
        var pt = readPt(e);
        var dx = pt.x - dragState.start.x;
        var dy = pt.y - dragState.start.y;
        if (!dragState.moved && Math.hypot(dx, dy) < 5) return;
        if (!dragState.moved) {
          dragState.moved = true;
          app.classList.add('is-dragging');
        }
        var clamped = clampOverlayPos(dragState.fromX + dx, dragState.fromY + dy, dragState.w, dragState.h, lastArea);
        pushOverlayBounds(clamped.x, clamped.y, dragState.w, dragState.h);
      });

      node.addEventListener('pointerup', endDrag);
      node.addEventListener('pointercancel', endDrag);
      node.addEventListener('lostpointercapture', endDrag);
    }

    // 主卡片整个顶部栏空白区 + 品牌胶囊（拖 >5px 移窗，轻点仍切换词书）均可拖动；双击顶部栏贴回猫旁
    var topbar = document.querySelector('#shell-main .topbar');
    attachHandle(topbar, '.tool-btn');
    if (topbar) {
      topbar.addEventListener('dblclick', function (e) {
        if (e.target && e.target.closest('button')) return;
        snapBackToCat();
      });
    }

    // 摸鱼词条主区域可自由拖动；双击词条贴回猫旁
    var tickerMain = document.querySelector('#shell-ticker .ticker-main');
    attachHandle(tickerMain, 'button');
    if (tickerMain) {
      tickerMain.addEventListener('dblclick', function () {
        snapBackToCat();
      });
    }

    window.addEventListener('blur', function () { endDrag(); });
  }

  function pollStage() {
    if (suspended || dragState) return;
    ask(function (k) { return k.stage.getScreenState(); }).then(function (st) {
      if (!st || suspended || dragState) return;
      var area = normalizeStageScreen(st);
      if (!area) return;
      lastArea = area;
      if (busy && stageRect) {
        // 检查鼠标是否停在唤醒胶囊区域 (顶部 42px)
        var inHot = area.cursorX >= stageRect.x && area.cursorX <= stageRect.x + 270 &&
                    area.cursorY >= stageRect.y && area.cursorY <= stageRect.y + 42;
        if (inHot) {
          if (!busyHoverStart) busyHoverStart = performance.now();
          else if (performance.now() - busyHoverStart >= 750) {
            busyHoverStart = 0;
            setBusy(false);
          }
        } else {
          busyHoverStart = 0;
        }
        return;
      }
      if (!state.manualPos && (!lastWin || Math.abs(area.winX - lastWin.x) > 10 || Math.abs(area.winY - lastWin.y) > 10)) {
        lastWin = { x: area.winX, y: area.winY };
        placeBesideCat(st, false);
      }
      if (!mood && stageRect) {
        var cx = stageRect.x + stageRect.w * 0.5;
        var cy = stageRect.y + stageRect.h * 0.4;
        var nx = Math.max(-1, Math.min(1, (area.cursorX - cx) / 340));
        var ny = Math.max(-1, Math.min(1, -(area.cursorY - cy) / 280));
        ask(function (k) { return k.pet.setLookAt(nx, ny); });
      }
    });
  }

  function setBusy(on) {
    busy = Boolean(on);
    busyHoverStart = 0;
    app.setAttribute('data-busy', busy ? '1' : '0');
    $('busy-pill').hidden = !busy;
    ask(function (k) { return k.stage.setClickThrough(busy); });
    syncCursorProp();
    if (!busy && activeView === 'study' && !isTicker) focusTypingInput();
  }

  function setTickerMode(on) {
    isTicker = Boolean(on);
    app.classList.toggle('is-ticker', isTicker);
    $('shell-main').hidden = isTicker;
    $('shell-ticker').hidden = !isTicker;
    fit();
    ask(function (k) { return k.stage.getScreenState(); }).then(function (st) {
      if (st) placeBesideCat(st);
    });
    if (isTicker) {
      tickerWord = currentWord || pickNextWord(false);
      renderTicker();
      startTickerLoop();
    } else {
      stopTickerLoop();
      if (tickerWord) {
        loadWord(tickerWord, false);
      }
      focusTypingInput();
    }
  }

  /* ---------- 摸鱼词条自动轮播 ---------- */
  function renderTicker() {
    if (!tickerWord) tickerWord = pickNextWord(false);
    var w = tickerWord;
    $('tk-word').textContent = w[0];
    $('tk-ipa').textContent = getIpa(w);
    $('tk-cefr').textContent = CEFR[w[9]] || 'B2';
    $('tk-zh').textContent = w[3];
    var syns = String(w[7] || '').split('|').filter(Boolean);
    var synEl = $('tk-syn');
    if (syns.length > 0) {
      synEl.textContent = '≈ ' + syns.slice(0, 2).join(' · ');
      synEl.hidden = false;
    } else {
      synEl.hidden = true;
    }
  }

  function startTickerLoop() {
    stopTickerLoop();
    tickerElapsed = 0;
    tickerLastTs = performance.now();
    function step(ts) {
      if (!isTicker || suspended) return;
      var dt = Math.min(100, ts - tickerLastTs);
      tickerLastTs = ts;
      if (!tickerPaused && !busy) {
        tickerElapsed += dt;
        var total = (state.tickerSec || 8) * 1000;
        var ratio = Math.max(0, 1 - tickerElapsed / total);
        $('tk-bar-fill').style.transform = 'scaleX(' + ratio.toFixed(3) + ')';
        if (tickerElapsed >= total) {
          tickerElapsed = 0;
          pushRecent(tickerWord[0]);
          tickerWord = pickNextWord(false);
          renderTicker();
        }
      }
      tickerTimer = requestAnimationFrame(step);
    }
    tickerTimer = requestAnimationFrame(step);
  }

  function stopTickerLoop() {
    if (tickerTimer) {
      cancelAnimationFrame(tickerTimer);
      tickerTimer = 0;
    }
  }

  /* ---------- 视图与主题切换 ---------- */
  function applyTheme() {
    var isPaper = state.theme === 'paper';
    app.classList.toggle('theme-dark', !isPaper);
    app.classList.toggle('theme-paper', isPaper);
    $('btn-theme').textContent = isPaper ? '🌙 暗夜' : '☀️ 纸卡';
  }

  function switchView(name) {
    activeView = name;
    ['study', 'atlas', 'setup', 'report'].forEach(function (v) {
      $('view-' + v).hidden = v !== name;
    });
    $('btn-to-atlas').classList.toggle('active', name === 'atlas');
    $('btn-to-setup').classList.toggle('active', name === 'setup');
    $('btn-to-report').classList.toggle('active', name === 'report');

    if (name === 'atlas') {
      renderAtlasView();
      startAtlasAnim();
    } else {
      stopAtlasAnim();
    }
    if (name === 'setup') renderSetupView();
    if (name === 'report') renderReportView();
    if (name === 'study') focusTypingInput();
  }

  /* ---------- 词卡渲染与交互 ---------- */
  function getIpa(rec) {
    if (!rec) return '';
    if (state.accent === 'us' && rec[2]) return rec[2];
    return rec[1] || rec[2] || '';
  }

  function pushRecent(word) {
    var k = String(word || '').toLowerCase();
    recentWords.push(k);
    if (recentWords.length > 16) recentWords.shift();
  }

  function renderTopDeckLabel() {
    var meta = DECK_META.find(function (d) { return d.id === state.deck; }) || DECK_META[1];
    var pool = getDeckPool(state.deck, state.topic);
    var topicLabel = state.topic >= 0 && TOPICS[state.topic] ? (' · ' + TOPICS[state.topic][1]) : '';
    $('top-deck-sub').textContent = meta.name + topicLabel + ' · ' + pool.length + '词';
  }

  function syncOrderQuickBtn() {
    var btn = $('btn-order-quick');
    if (!btn) return;
    var isRand = state.order !== 'alpha';
    btn.textContent = isRand ? '🎲 随机' : '🔤 顺序';
    btn.classList.toggle('is-random', isRand);
    btn.title = isRand
      ? '当前：全库随机出词（点击切换为 A→Z 顺序）'
      : '当前：按 A→Z 顺序出词（点击切换为全库随机）';
  }

  function renderFooter() {
    var st = countStats();
    var pct = Math.min(100, Math.round((st.todayDone / Math.max(1, state.goal)) * 100));
    $('foot-prog-fill').style.width = pct + '%';
    $('foot-prog-txt').textContent = st.todayDone + ' / ' + state.goal;
    $('foot-due').textContent = '待复习 ' + st.due;
    syncOrderQuickBtn();
    var streakEl = $('foot-streak');
    if (sessionStreak >= 2) {
      streakEl.textContent = '🔥 ' + sessionStreak;
      streakEl.hidden = false;
    } else {
      streakEl.hidden = true;
    }
    var tier = FSRS.getBandTier(st.learned).tier;
    var bandEl = $('foot-band');
    bandEl.textContent = tier.band;
    bandEl.style.color = tier.color;
    syncDock();
  }

  function focusTypingInput() {
    if (activeView !== 'study' || isTicker || busy || suspended) return;
    if (currentMode === 'paraphrase') return;
    var el = $('hidden-input');
    if (el) {
      try { el.focus({ preventScroll: true }); } catch (_) {}
    }
  }

  function loadWord(forcedWord, autoSpeak) {
    var wantPara = state.mode === 'paraphrase';
    currentWord = forcedWord || pickNextWord(wantPara);
    if (!currentWord) return;
    pushRecent(currentWord[0]);

    var card = state.cards[currentWord[0].toLowerCase()] || null;
    currentMode = FSRS.pickExerciseMode(state.mode, currentWord, card);
    typedChars = '';
    hintLevel = 0;
    hadErrorOnWord = false;
    revealed = false;
    paraQuiz = null;

    if (currentMode === 'paraphrase') {
      paraQuiz = buildParaphraseQuiz(currentWord);
    }

    renderCurrentCard();
    if (autoSpeak !== false && currentMode !== 'paraphrase') {
      speakWord(currentWord[0], false);
    }
    if (currentMode !== 'paraphrase') focusTypingInput();
  }

  function renderCurrentCard() {
    var w = currentWord;
    if (!w) return;
    var key = w[0].toLowerCase();
    var card = state.cards[key] || null;
    var topic = TOPICS[w[10]] || TOPICS[TOPICS.length - 1];

    // 顶部元信息
    $('badge-cefr').textContent = CEFR[w[9]] || 'B2';
    $('topic-dot').style.background = topic[3];
    $('topic-name').textContent = topic[1];

    var fsrsEl = $('badge-fsrs');
    fsrsEl.className = 'tag-pill tag-fsrs';
    if (!card) {
      fsrsEl.textContent = '新词';
    } else if (FSRS.isMastered(card)) {
      fsrsEl.textContent = '已点亮 ⭐';
      fsrsEl.classList.add('is-lit');
    } else if (FSRS.isDue(card)) {
      fsrsEl.textContent = '复习到期';
      fsrsEl.classList.add('is-due');
    } else {
      fsrsEl.textContent = '巩固 ' + card[4] + '次';
    }

    $('btn-accent').textContent = state.accent === 'us' ? '🇺🇸' : '🇬🇧';
    var hideIpa = currentMode === 'dictate' && !revealed && hintLevel < 2;
    $('word-ipa').textContent = hideIpa ? '/ ··· /' : (getIpa(w) || '朗读');

    // 模式胶囊高亮
    var tabs = $('mode-strip').querySelectorAll('.mode-tab');
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].classList.toggle('on', tabs[i].getAttribute('data-mode') === state.mode);
    }

    // 切换题型面板
    var isPara = currentMode === 'paraphrase';
    $('panel-typing').hidden = isPara;
    $('panel-para').hidden = !isPara;

    if (isPara) {
      renderParaphraseArea();
    } else {
      renderTypingArea();
    }

    renderDetailArea();
    renderActionArea();
    renderFooter();
  }

  function renderTypingArea() {
    var w = currentWord;
    var target = w[0];
    var wrap = $('word-slots-wrap');
    var slotsEl = $('word-slots');
    var clozeEl = $('cloze-prompt');
    var hintEl = $('hint-banner');

    wrap.classList.toggle('is-correct', revealed && !hadErrorOnWord);
    slotsEl.classList.toggle('compact', target.length >= 13);

    // 语境完形句提示
    if (currentMode === 'cloze' && w[4]) {
      var re = new RegExp(escapeRegExp(target), 'ig');
      var blankHtml = revealed
        ? '<span class="cloze-blank">' + escapeHtml(target) + '</span>'
        : '<span class="cloze-blank">' + escapeHtml(typedChars || '____') + '</span>';
      clozeEl.innerHTML = escapeHtml(w[4]).replace(re, blankHtml);
      clozeEl.hidden = false;
    } else {
      clozeEl.hidden = true;
    }

    // 生成逐字母槽位
    var html = '';
    for (var i = 0; i < target.length; i++) {
      var ch = target[i];
      if (ch === ' ') {
        html += '<span class="ch space">&nbsp;</span>';
        continue;
      }
      if (revealed) {
        html += '<span class="ch done">' + escapeHtml(ch) + '</span>';
        continue;
      }
      if (i < typedChars.length) {
        html += '<span class="ch done">' + escapeHtml(ch) + '</span>';
      } else {
        var isCur = i === typedChars.length;
        var showGhost = currentMode === 'type';
        var showHint = false;
        if (!showGhost) {
          if (hintLevel >= 1 && (i === 0 || i === target.length - 1)) showHint = true;
          if (hintLevel >= 2 && i % 2 === 0) showHint = true;
        }
        if (showGhost) {
          html += '<span class="ch ghost' + (isCur ? ' cur' : '') + '">' + escapeHtml(ch) + '</span>';
        } else if (showHint) {
          html += '<span class="ch hinted' + (isCur ? ' cur' : '') + '">' + escapeHtml(ch) + '</span>';
        } else {
          html += '<span class="ch mask' + (isCur ? ' cur' : '') + '">•</span>';
        }
      }
    }
    slotsEl.innerHTML = html;

    // 提示横幅
    if (currentMode === 'dictate' && !revealed) {
      hintEl.hidden = false;
      hintEl.textContent = hintLevel === 0
        ? '🎧 听音盲拼（摸猫猫或按 Tab 重播 · 按 ? 渐进提示）'
        : (hintLevel === 1 ? '💡 已提示首尾字母 · 再按 ? 显音标与骨架' : '💡 音标 ' + getIpa(w) + ' · 拼出完整单词');
    } else if (currentMode === 'cloze' && !revealed) {
      hintEl.hidden = false;
      hintEl.textContent = '📖 结合上方雅思真题语境，补全挖空词';
    } else {
      hintEl.hidden = true;
    }

    $('word-meaning').textContent = w[3] || '';
  }

  function renderParaphraseArea() {
    if (!paraQuiz) return;
    $('para-source').textContent = paraQuiz.source;
    $('para-zh').textContent = paraQuiz.zh;
    $('para-clue').textContent = revealed
      ? ('✓ 高分替换：' + paraQuiz.source + ' → ' + paraQuiz.answer)
      : '选出雅思 7+ 高分同义替换（按 1–4 键秒选）';

    var box = $('para-options');
    box.innerHTML = '';
    for (var i = 0; i < paraQuiz.options.length; i++) {
      var opt = paraQuiz.options[i];
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'para-opt';
      if (revealed) {
        if (opt.ok) btn.classList.add('is-right');
        else if (i === paraQuiz.pickedIdx) btn.classList.add('is-wrong');
        btn.disabled = true;
      }
      btn.innerHTML =
        '<span class="opt-num">' + (i + 1) + '</span>' +
        '<strong>' + escapeHtml(opt.w) + '</strong>' +
        '<small>' + escapeHtml(revealed ? opt.zh : (WORD_BY_KEY[opt.w.toLowerCase()] ? WORD_BY_KEY[opt.w.toLowerCase()][1] : '')) + '</small>';
      (function (idx) {
        btn.addEventListener('click', function () { pickParaOption(idx); });
      })(i);
      box.appendChild(btn);
    }
  }

  function renderDetailArea() {
    var w = currentWord;
    var hideAnswer = !revealed && (currentMode === 'dictate' || currentMode === 'cloze' || currentMode === 'paraphrase');

    // 同义替换链
    var synRow = $('detail-syn-row');
    var syns = String(w[7] || '').split('|').filter(Boolean);
    if (!hideAnswer && syns.length > 0) {
      var synBox = $('detail-syns');
      synBox.innerHTML = '';
      for (var i = 0; i < syns.length; i++) {
        var chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'syn-chip';
        chip.textContent = syns[i];
        chip.title = '点击朗读该同义词';
        (function (sw) {
          chip.addEventListener('click', function () { speakWord(sw, true); });
        })(syns[i]);
        synBox.appendChild(chip);
      }
      synRow.hidden = false;
    } else {
      synRow.hidden = true;
    }

    // 高频搭配
    var colRow = $('detail-col-row');
    if (!hideAnswer && w[6]) {
      $('detail-cols').textContent = w[6];
      colRow.hidden = false;
    } else {
      colRow.hidden = true;
    }

    // 雅思语境例句
    var exRow = $('detail-ex-row');
    if (w[4] && (currentMode === 'type' || revealed)) {
      var re = new RegExp('(' + escapeRegExp(w[0]) + '[a-z]*)', 'ig');
      $('detail-ex-en').innerHTML = escapeHtml(w[4]).replace(re, '<mark>$1</mark>');
      $('detail-ex-zh').textContent = w[5] || '';
      exRow.hidden = false;
    } else {
      exRow.hidden = true;
    }

    // 易混词 / 用法提示
    var tipRow = $('detail-tip-row');
    if (!hideAnswer && w[8]) {
      $('detail-tip').textContent = w[8];
      tipRow.hidden = false;
    } else {
      tipRow.hidden = true;
    }

    var detailEmpty = synRow.hidden && colRow.hidden && exRow.hidden && tipRow.hidden;
    $('detail-box').hidden = detailEmpty;
  }

  function renderActionArea() {
    $('action-bar-play').hidden = revealed;
    $('action-bar-rate').hidden = !revealed;
    if (revealed && currentWord) {
      var prev = state.cards[currentWord[0].toLowerCase()] || null;
      var previews = FSRS.previewAll(prev);
      $('ivl-1').textContent = previews[1];
      $('ivl-2').textContent = previews[2];
      $('ivl-3').textContent = previews[3];
      $('ivl-4').textContent = previews[4];
      $('rate-status-text').textContent = hadErrorOnWord
        ? '📌 已揭晓原词，按 FSRS 标记印象：'
        : '✨ 掌握不错！按 FSRS 安排下次复习：';
    }
  }

  /* ---------- 答题判定 ---------- */
  function completeWord(isRight) {
    revealed = true;
    hadErrorOnWord = hadErrorOnWord || !isRight;
    if (isRight && !hadErrorOnWord) {
      sessionStreak += 1;
      if (sessionStreak > (state.bestStreak || 0)) state.bestStreak = sessionStreak;
      sessionBestWord = currentWord;
      playSuccessSfx(sessionStreak === 3 || sessionStreak === 5 || sessionStreak % 10 === 0);
      reactCorrect(sessionStreak);
      if (sessionStreak === 3 || sessionStreak === 5 || sessionStreak % 10 === 0) {
        toast('🔥 烤鸭连击 ×' + sessionStreak + '！猫猫为你撒星星');
      }
    } else {
      sessionStreak = 0;
      playErrorSfx();
      reactWrong();
    }
    speakWord(currentWord[0], false);
    renderCurrentCard();
  }

  function handleTypingChar(ch) {
    if (!currentWord || revealed || currentMode === 'paraphrase') return;
    var target = currentWord[0];
    // 自动跳过空格（如短语中的空格按字母可直接连打或按空格）
    while (typedChars.length < target.length && target[typedChars.length] === ' ' && ch !== ' ') {
      typedChars += ' ';
    }
    if (typedChars.length >= target.length) return;
    var expected = target[typedChars.length];
    if (ch.toLowerCase() === expected.toLowerCase()) {
      typedChars += expected;
      playKeyClick(typedChars.length - 1);
      pawTap(typedChars.length % 2 === 1 ? 'L' : 'R');
      if (typedChars.length >= target.length) {
        completeWord(!hadErrorOnWord);
      } else {
        renderTypingArea();
      }
    } else {
      hadErrorOnWord = true;
      sessionStreak = 0;
      playErrorSfx();
      reactWrong();
      var wrap = $('word-slots-wrap');
      wrap.classList.remove('shake');
      void wrap.offsetWidth;
      wrap.classList.add('shake');
    }
  }

  function pickParaOption(idx) {
    if (!paraQuiz || revealed) return;
    paraQuiz.pickedIdx = idx;
    var ok = Boolean(paraQuiz.options[idx] && paraQuiz.options[idx].ok);
    completeWord(ok);
  }

  function submitRating(rating) {
    if (!currentWord) return;
    var key = currentWord[0].toLowerCase();
    var prev = state.cards[key] || null;
    var res = FSRS.schedule(prev, rating);
    state.cards[key] = res.card;

    var todayKey = FSRS.todayStr();
    if (!state.days[todayKey]) state.days[todayKey] = [0, 0, 0];
    state.days[todayKey][0] += 1;
    if (rating >= 3) state.days[todayKey][1] += 1;
    else state.days[todayKey][2] += 1;

    saveSoon();
    var todayDone = state.days[todayKey][0];
    if (todayDone === state.goal) {
      toast('🎉 今日 ' + state.goal + ' 词目标达成！点右上角 🏆 生成猫咪打卡海报');
      ask(function (k) {
        return k.bubble.show({
          title: '🎉 今日雅思目标达成！',
          sub: '已完成 ' + state.goal + ' 词，点 🏆 晒烤鸭海报',
          icon: '🦆',
          accent: '#a3e635',
          ttlMs: 5000
        });
      });
    }
    loadWord(null, true);
  }

  function applyHint() {
    if (!currentWord || revealed) return;
    if (currentMode === 'paraphrase') {
      toast('💡 提示：该词词义与「' + paraQuiz.zh + '」高度一致');
      return;
    }
    hintLevel += 1;
    if (hintLevel >= 3) {
      hadErrorOnWord = true;
      completeWord(false);
    } else {
      speakWord(currentWord[0], true);
      renderCurrentCard();
    }
  }

  /* ---------- 19 话题星图 Canvas 2D ---------- */
  function computeAtlasNodes() {
    var w = 408, h = 252;
    var cx = w * 0.5, cy = h * 0.5;
    atlasNodes = [];
    var totalLit = 0;
    for (var i = 0; i < TOPICS.length; i++) {
      var list = WORDS_BY_TOPIC[i] || [];
      var lit = 0;
      for (var j = 0; j < list.length; j++) {
        var c = state.cards[list[j][0].toLowerCase()];
        if (c && c[4] >= 1) lit++;
      }
      totalLit += lit;
      // 黄金角星系排布，零重叠
      var angle = i * 2.39996 + 0.35;
      var rad = i === 0 ? 18 : 26 + Math.sqrt(i / TOPICS.length) * 102;
      var nx = cx + Math.cos(angle) * rad * 1.48;
      var ny = cy + Math.sin(angle) * rad * 0.86;
      nx = Math.max(32, Math.min(w - 32, nx));
      ny = Math.max(26, Math.min(h - 24, ny));
      atlasNodes.push({
        idx: i,
        x: nx,
        y: ny,
        name: TOPICS[i][1],
        color: TOPICS[i][3],
        total: list.length,
        lit: lit,
        ratio: list.length ? lit / list.length : 0,
        r: 7 + Math.min(9, Math.sqrt(list.length) * 0.32)
      });
    }
    $('atlas-lit-count').textContent = String(totalLit);
    $('atlas-total-count').textContent = RAW_WORDS.length.toLocaleString();
  }

  function drawAtlasFrame(ts) {
    if (activeView !== 'atlas') return;
    var dt = atlasLastTs ? Math.min(0.05, (ts - atlasLastTs) / 1000) : 0.016;
    atlasLastTs = ts;
    // 相位逐帧增量累加，绝不用 elapsed * dynamicFreq
    atlasPhase = (atlasPhase + dt * 1.4) % (Math.PI * 2);

    var canvas = $('atlas-canvas');
    var ctx = canvas.getContext('2d');
    var w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // 深空径向星云底
    var bg = ctx.createRadialGradient(w * 0.5, h * 0.48, 12, w * 0.5, h * 0.5, w * 0.65);
    bg.addColorStop(0, '#16203a');
    bg.addColorStop(0.55, '#0d1324');
    bg.addColorStop(1, '#070a14');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // 细密背景微星
    for (var s = 0; s < 55; s++) {
      var sx = ((s * 97 + 19) % w);
      var sy = ((s * 53 + 31) % h);
      var tw = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(atlasPhase + s * 1.1));
      ctx.fillStyle = 'rgba(226, 232, 240,' + tw.toFixed(2) + ')';
      ctx.fillRect(sx, sy, 1.4, 1.4);
    }

    // 星座连线
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (var i = 1; i < atlasNodes.length; i++) {
      var a = atlasNodes[i - 1], b = atlasNodes[i];
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();

    // 绘制 19 个话题星座节点
    for (var k = 0; k < atlasNodes.length; k++) {
      var n = atlasNodes[k];
      var active = state.topic === n.idx;
      var hovered = atlasHoverIdx === k;
      var pulse = 1 + 0.08 * Math.sin(atlasPhase + k * 0.7);
      var glowR = (n.r + (n.lit > 0 ? 10 : 4) + (hovered || active ? 6 : 0)) * pulse;

      var grad = ctx.createRadialGradient(n.x, n.y, 1, n.x, n.y, glowR);
      grad.addColorStop(0, n.lit > 0 || active ? n.color : 'rgba(148,163,184,0.45)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(n.x, n.y, glowR, 0, Math.PI * 2);
      ctx.fill();

      // 核心星体
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r * 0.56, 0, Math.PI * 2);
      ctx.fillStyle = n.lit > 0 || active ? '#fff8dc' : '#475569';
      ctx.fill();

      // 已掌握进度弧环
      if (n.ratio > 0 || active) {
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r * 0.92, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.12, n.ratio));
        ctx.strokeStyle = active ? '#a3e635' : n.color;
        ctx.lineWidth = active ? 2.2 : 1.6;
        ctx.stroke();
      }

      // 话题标签
      ctx.font = (hovered || active ? '700 10.5px ' : '600 9.5px ') + '"PingFang SC","Microsoft YaHei",sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = hovered || active ? '#fde68a' : 'rgba(226, 232, 240, 0.78)';
      ctx.fillText(n.name.slice(0, 4), n.x, n.y + n.r + 10);
    }

    atlasRaf = requestAnimationFrame(drawAtlasFrame);
  }

  function startAtlasAnim() {
    stopAtlasAnim();
    atlasLastTs = 0;
    atlasRaf = requestAnimationFrame(drawAtlasFrame);
  }

  function stopAtlasAnim() {
    if (atlasRaf) { cancelAnimationFrame(atlasRaf); atlasRaf = 0; }
  }

  function renderAtlasView() {
    computeAtlasNodes();
    var grid = $('atlas-topic-grid');
    grid.innerHTML = '';
    for (var i = 0; i < atlasNodes.length; i++) {
      var n = atlasNodes[i];
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'topic-chip' + (state.topic === n.idx ? ' on' : '');
      btn.innerHTML = '<span>' + escapeHtml(n.name) + '</span><small>' + n.lit + '/' + n.total + '</small>';
      (function (idx, name) {
        btn.addEventListener('click', function () {
          state.topic = idx;
          if (state.deck === 'custom') state.deck = 'all';
          saveSoon();
          renderTopDeckLabel();
          switchView('study');
          loadWord(null, true);
          toast('🌌 已切入「' + name + '」星域特训');
        });
      })(n.idx, n.name);
      grid.appendChild(btn);
    }
  }

  /* ---------- 设置视图 ---------- */
  function renderSetupView() {
    var decksBox = $('cfg-decks');
    decksBox.innerHTML = '';
    for (var i = 0; i < DECK_META.length; i++) {
      var d = DECK_META[i];
      var cnt = countDeckSize(d.id);
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'opt-chip' + (state.deck === d.id ? ' on' : '');
      btn.innerHTML = escapeHtml(d.name) + '<small>' + escapeHtml(d.desc) + ' · ' + cnt + '词</small>';
      (function (id) {
        btn.addEventListener('click', function () {
          if (id === 'custom' && state.customWords.length === 0) {
            toast('请先点击下方「导入生词本」添加自定义词汇');
            return;
          }
          state.deck = id;
          state.topic = -1;
          saveSoon();
          renderTopDeckLabel();
          renderSetupView();
          loadWord(null, false);
        });
      })(d.id);
      decksBox.appendChild(btn);
    }

    markActiveChips('#cfg-order .opt-chip', 'data-order', state.order === 'alpha' ? 'alpha' : 'random');
    markActiveChips('#cfg-goals .opt-chip', 'data-goal', String(state.goal));
    markActiveChips('#cfg-ambient .opt-chip', 'data-amb', String(state.ambient || 'off'));
    markActiveChips('#cfg-reminder .opt-chip', 'data-rem', String(state.reminderMins || 0));

    $('opt-voice').checked = Boolean(state.voice);
    $('opt-sfx').checked = Boolean(state.sfx);
    $('opt-cursor-prop').checked = Boolean(state.cursorProp);
    $('custom-deck-hint').textContent = state.customWords.length > 0
      ? ('已导入 ' + state.customWords.length + ' 条自定义词汇，可在上方选择「我的生词本」开背。')
      : '支持每行一个英文单词或 word[Tab]释义，自动匹配内置 7,298 词音标例句。';
  }

  function markActiveChips(sel, attr, val) {
    var nodes = document.querySelectorAll(sel);
    for (var i = 0; i < nodes.length; i++) {
      nodes[i].classList.toggle('on', nodes[i].getAttribute(attr) === val);
    }
  }

  /* ---------- 战绩 & 实拍猫咪上岸海报 ---------- */
  function renderReportView() {
    var st = countStats();
    var totalAns = st.todayRight + st.todayWrong;
    var acc = totalAns > 0 ? Math.round((st.todayRight / totalAns) * 100) : 100;
    var tier = FSRS.getBandTier(st.learned).tier;

    $('rep-today').textContent = st.todayDone + ' / ' + state.goal;
    $('rep-acc').textContent = acc + '%';
    $('rep-streak').textContent = Math.max(1, st.streakDays) + ' 天';
    $('rep-band').textContent = tier.band;
    $('rep-mastered').textContent = '已学 ' + st.learned + ' · 已掌握 ' + st.mastered + ' · 待复习 ' + st.due;

    // 28 天热力格
    var grid = $('heat-grid');
    grid.innerHTML = '';
    var now = new Date();
    for (var d = 27; d >= 0; d--) {
      var dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - d);
      var key = FSRS.todayStr(dt.getTime());
      var cnt = (state.days[key] && state.days[key][0]) || 0;
      var cell = document.createElement('div');
      cell.className = 'hcell' + (cnt >= state.goal ? ' l3' : (cnt >= Math.ceil(state.goal * 0.5) ? ' l2' : (cnt > 0 ? ' l1' : '')));
      cell.title = key + '：' + cnt + ' 词';
      grid.appendChild(cell);
    }

    drawPoster(false);
  }

  function drawPoster(forceFreshSnap) {
    var fetchSnap = (forceFreshSnap || !cachedCatSnapUrl)
      ? ask(function (k) { return k.pet.captureSnapshot({ pose: 'happy', width: 520, height: 520 }); })
          .then(function (r) {
            if (r && r.dataUrl) cachedCatSnapUrl = r.dataUrl;
            else if (petMeta && petMeta.avatarDataUrl) cachedCatSnapUrl = petMeta.avatarDataUrl;
          })
      : Promise.resolve();

    fetchSnap.then(function () {
      var canvas = $('poster-canvas');
      var ctx = canvas.getContext('2d');
      var W = canvas.width, H = canvas.height;
      var st = countStats();
      var tierInfo = FSRS.getBandTier(st.learned);
      var totalAns = st.todayRight + st.todayWrong;
      var acc = totalAns > 0 ? Math.round((st.todayRight / totalAns) * 100) : 100;
      var goldWord = sessionBestWord || currentWord || RAW_WORDS[0];

      // 背景渐变
      var bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, '#0d1220');
      bg.addColorStop(0.55, '#151e34');
      bg.addColorStop(1, '#0b101c');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // 星光点缀
      for (var i = 0; i < 60; i++) {
        ctx.fillStyle = i % 5 === 0 ? 'rgba(245,196,81,0.55)' : 'rgba(226,232,240,0.28)';
        ctx.beginPath();
        ctx.arc((i * 157 + 41) % W, (i * 211 + 29) % 520, (i % 3) + 1, 0, Math.PI * 2);
        ctx.fill();
      }

      // 外描边金框
      roundRect(ctx, 32, 32, W - 64, H - 64, 34);
      ctx.strokeStyle = 'rgba(245,196,81,0.34)';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // 顶栏标题与日期
      ctx.fillStyle = '#f5c451';
      ctx.font = '800 30px "PingFang SC","Microsoft YaHei",sans-serif';
      ctx.fillText('🦆 烤鸭猫 · IELTS 屠鸭日签', 68, 102);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 22px system-ui,sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(FSRS.todayStr(), W - 68, 100);
      ctx.textAlign = 'left';

      // 段位徽章
      roundRect(ctx, 68, 128, 286, 46, 23);
      ctx.fillStyle = 'rgba(245,196,81,0.16)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(245,196,81,0.45)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#fde68a';
      ctx.font = '800 22px "PingFang SC","Microsoft YaHei",sans-serif';
      ctx.fillText(tierInfo.tier.band + ' · ' + tierInfo.tier.zh, 90, 159);

      // 猫咪星光光环底盘
      var catCx = W * 0.5, catCy = 395;
      var halo = ctx.createRadialGradient(catCx, catCy, 30, catCx, catCy, 215);
      halo.addColorStop(0, 'rgba(245,196,81,0.28)');
      halo.addColorStop(0.6, 'rgba(163,230,53,0.10)');
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(catCx, catCy, 215, 0, Math.PI * 2);
      ctx.fill();

      function drawRestOfPoster() {
        // 猫咪昵称铭牌
        ctx.textAlign = 'center';
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 24px "PingFang SC","Microsoft YaHei",sans-serif';
        ctx.fillText('陪学搭子：' + (petMeta.name || '小黑猫'), W * 0.5, 608);

        // 4 宫格战绩卡
        var kpis = [
          ['今日背词', st.todayDone + ' / ' + state.goal, '#a3e635'],
          ['正确率', acc + '%', '#f5c451'],
          ['连续打卡', Math.max(1, st.streakDays) + ' 天', '#fb923c'],
          ['星图点亮', st.learned + ' 词', '#60a5fa']
        ];
        var boxW = 180, gap = 16, startX = (W - (boxW * 4 + gap * 3)) / 2;
        for (var k = 0; k < 4; k++) {
          var bx = startX + k * (boxW + gap);
          roundRect(ctx, bx, 646, boxW, 118, 20);
          ctx.fillStyle = 'rgba(255,255,255,0.06)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.12)';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.fillStyle = '#94a3b8';
          ctx.font = '600 20px "PingFang SC","Microsoft YaHei",sans-serif';
          ctx.fillText(kpis[k][0], bx + boxW / 2, 686);
          ctx.fillStyle = kpis[k][2];
          ctx.font = '800 32px system-ui,sans-serif';
          ctx.fillText(kpis[k][1], bx + boxW / 2, 738);
        }

        // 今日金词卡
        roundRect(ctx, 66, 798, W - 132, 246, 24);
        ctx.fillStyle = 'rgba(255,255,255,0.05)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(245,196,81,0.32)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 18px system-ui,sans-serif';
        ctx.fillText('TODAY\'S IELTS WORD', 98, 840);

        ctx.fillStyle = '#fde68a';
        ctx.font = '800 44px system-ui,sans-serif';
        ctx.fillText(goldWord[0], 98, 898);

        ctx.fillStyle = '#94a3b8';
        ctx.font = '500 22px system-ui,sans-serif';
        ctx.fillText((getIpa(goldWord) || '') + '   ' + shortZh(goldWord[3]), 98, 938);

        var syns = String(goldWord[7] || '').split('|').filter(Boolean);
        if (syns.length > 0) {
          ctx.fillStyle = '#a3e635';
          ctx.font = '700 21px system-ui,sans-serif';
          ctx.fillText('Paraphrase: ' + syns.slice(0, 3).join(' · '), 98, 976);
        }
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '500 20px system-ui,sans-serif';
        ctx.fillText((goldWord[4] || '').slice(0, 62) + ((goldWord[4] || '').length > 62 ? '…' : ''), 98, 1018);

        // 底部落款
        ctx.textAlign = 'center';
        ctx.fillStyle = '#64748b';
        ctx.font = '600 19px "PingFang SC","Microsoft YaHei",sans-serif';
        ctx.fillText('KuroCat 桌面小黑猫 · 烤鸭猫离线雅思词屋 (KCS-IELTS-CAT)', W * 0.5, 1110);
      }

      if (cachedCatSnapUrl) {
        var img = new Image();
        img.onload = function () {
          var scale = Math.min(340 / img.width, 340 / img.height);
          var dw = img.width * scale, dh = img.height * scale;
          ctx.drawImage(img, catCx - dw / 2, catCy - dh / 2, dw, dh);
          drawRestOfPoster();
        };
        img.onerror = function () {
          drawFallbackCat(ctx, catCx, catCy);
          drawRestOfPoster();
        };
        img.src = cachedCatSnapUrl;
      } else {
        drawFallbackCat(ctx, catCx, catCy);
        drawRestOfPoster();
      }
    });
  }

  function drawFallbackCat(ctx, cx, cy) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = '#1e2538';
    ctx.strokeStyle = '#f5c451';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 12, 92, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // 猫耳
    ctx.beginPath();
    ctx.moveTo(-70, -45); ctx.lineTo(-82, -112); ctx.lineTo(-22, -72);
    ctx.moveTo(70, -45); ctx.lineTo(82, -112); ctx.lineTo(22, -72);
    ctx.fill(); ctx.stroke();
    // 发光眼睛
    ctx.fillStyle = '#fde68a';
    ctx.beginPath(); ctx.arc(-34, 4, 14, 0, Math.PI * 2); ctx.arc(34, 4, 14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0f131e';
    ctx.beginPath(); ctx.arc(-31, 2, 6, 0, Math.PI * 2); ctx.arc(37, 2, 6, 0, Math.PI * 2); ctx.fill();
    // 小鸭嘴笑脸
    ctx.fillStyle = '#f5c451';
    ctx.beginPath(); ctx.ellipse(0, 34, 24, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  /* ---------- 导入生词本 & 导出错词本 (file.local) ---------- */
  function importWordList() {
    ask(function (k) {
      return k.file.pickText({ extensions: ['txt', 'csv', 'tsv'], title: '选择自定义雅思生词本' });
    }).then(function (res) {
      if (!res || !res.content) return;
      var lines = String(res.content).split(/\r?\n/);
      var added = 0;
      var exist = Object.create(null);
      state.customWords.forEach(function (c) { exist[String(c[0]).toLowerCase()] = true; });
      for (var i = 0; i < lines.length; i++) {
        var line = lines[i].trim();
        if (!line || line.charAt(0) === '#') continue;
        var parts = line.split(/[\t,]/);
        var word = (parts[0] || '').trim().replace(/^["']|["']$/g, '');
        if (!/^[a-zA-Z][a-zA-Z\s'-]{0,36}$/.test(word)) continue;
        var wl = word.toLowerCase();
        if (exist[wl]) continue;
        exist[wl] = true;
        var meaning = (parts[1] || '').trim().replace(/^["']|["']$/g, '');
        state.customWords.push([word, meaning, '', '']);
        added++;
        if (state.customWords.length >= 500) break;
      }
      if (added > 0) {
        state.deck = 'custom';
        state.topic = -1;
        saveNow();
        renderTopDeckLabel();
        renderSetupView();
        toast('📥 成功导入 ' + added + ' 词并自动匹配音标例句！');
      } else {
        toast('未识别到新的英文词条（支持每行一词或 Tab/逗号分隔）');
      }
    });
  }

  function exportWrongWords() {
    var rows = ['word\tipa\tmeaning\tsynonyms\texample\tlapses'];
    var keys = Object.keys(state.cards || {});
    for (var i = 0; i < keys.length; i++) {
      var c = state.cards[keys[i]];
      if (!c || (c[5] || 0) <= 0) continue;
      var rec = WORD_BY_KEY[keys[i]];
      if (!rec) continue;
      rows.push([rec[0], getIpa(rec), rec[3], rec[7], rec[4], c[5]].join('\t'));
    }
    if (rows.length <= 1) {
      toast('太强了！目前还没有错词记录');
      return;
    }
    ask(function (k) {
      return k.file.saveText({
        filename: 'ielts-cat-mistakes-' + FSRS.todayStr() + '.tsv',
        content: rows.join('\n')
      });
    }).then(function (ok) {
      if (ok) toast('📤 已导出 ' + (rows.length - 1) + ' 条错词（可直接导入 Anki）');
    });
  }

  /* ---------- 舞台挂起与恢复 ---------- */
  function suspend() {
    if (suspended) return;
    suspended = true;
    clearInterval(pollTimer); pollTimer = 0;
    clearInterval(poseTimer); poseTimer = 0;
    stopTickerLoop();
    stopAtlasAnim();
    stopAmbient();
    if (busy) setBusy(false);
    saveNow();
    ask(function (k) { return k.pet.clearPose(); });
    ask(function (k) { return k.overlay.clearCursorProp(); });
    ask(function (k) { return k.stage.release(); });

    $('shell-main').hidden = true;
    $('shell-ticker').hidden = true;
    $('shell-paused').hidden = false;
    $('paused-title').textContent = privacy ? '隐私保护中' : '烤鸭猫已收起';
    $('paused-desc').textContent = privacy ? '检测到密码输入，已自动暂停学习卡。' : '猫猫回到原位休息，进度已离线保存。';
  }

  function resume() {
    if (privacy || resuming) return;
    resuming = true;
    ask(function (k) { return k.stage.acquire({ restoreOnRelease: true }); }).then(function () {
      return ask(function (k) { return k.stage.getScreenState(); });
    }).then(function (st) {
      resuming = false;
      if (privacy) { ask(function (k) { return k.stage.release(); }); return; }
      suspended = false;
      $('shell-paused').hidden = true;
      $('shell-main').hidden = isTicker;
      $('shell-ticker').hidden = !isTicker;
      if (st) {
        var normArea = normalizeStageScreen(st);
        if (normArea) lastWin = { x: normArea.winX, y: normArea.winY };
        placeBesideCat(st, false);
      }
      clearInterval(pollTimer);
      pollTimer = setInterval(pollStage, 260);
      clearInterval(poseTimer);
      poseTimer = setInterval(tickPose, 210);
      syncCursorProp();
      syncAmbientAudio();
      if (isTicker) startTickerLoop();
      else focusTypingInput();
    });
  }

  /* ---------- 宿主事件绑定 ---------- */
  function subscribeHost() {
    ask(function (k) { return k.on('stageReleased', suspend); });
    ask(function (k) {
      return k.pet.on('privacyChanged', function (e) {
        privacy = Boolean(e && e.active);
        if (privacy) suspend();
      });
    });
    ask(function (k) {
      return k.pet.on('interact', function () {
        if (busy) { setBusy(false); return; }
        if (!suspended && !privacy) {
          var w = isTicker ? tickerWord : currentWord;
          if (w) speakWord(w[0], true);
          reactPurr();
        }
      });
    });
    ask(function (k) {
      return k.pet.on('keyPulse', function (e) {
        if (!suspended && !busy) pawTap(e && e.hand);
      });
    });
    ask(function (k) {
      return k.pet.on('pet-changed', function (m) {
        if (m) { petMeta = m; cachedCatSnapUrl = ''; }
      });
    });
  }

  /* ---------- DOM & 键盘事件 ---------- */
  function bindUI() {
    // 顶栏按钮
    bindWindowDrag();
    $('btn-deck-pill').addEventListener('click', function () {
      if (performance.now() < dragSuppressClickUntil) return;
      switchView(activeView === 'setup' ? 'study' : 'setup');
    });
    $('btn-to-ticker').addEventListener('click', function () { setTickerMode(true); });
    $('btn-to-atlas').addEventListener('click', function () { switchView(activeView === 'atlas' ? 'study' : 'atlas'); });
    $('btn-to-report').addEventListener('click', function () { switchView(activeView === 'report' ? 'study' : 'report'); });
    $('btn-to-setup').addEventListener('click', function () { switchView(activeView === 'setup' ? 'study' : 'setup'); });
    $('btn-busy').addEventListener('click', function () { setBusy(true); });
    $('btn-theme').addEventListener('click', function () {
      state.theme = state.theme === 'dark' ? 'paper' : 'dark';
      applyTheme();
      saveSoon();
    });

    // 返回按钮
    document.querySelectorAll('[data-back]').forEach(function (b) {
      b.addEventListener('click', function () { switchView('study'); });
    });

    // 题型速切
    $('mode-strip').addEventListener('click', function (e) {
      var btn = e.target.closest('.mode-tab');
      if (!btn) return;
      state.mode = btn.getAttribute('data-mode');
      saveSoon();
      loadWord(null, true);
    });

    // 朗读与英美音切换
    $('btn-accent').addEventListener('click', function () {
      state.accent = state.accent === 'uk' ? 'us' : 'uk';
      saveSoon();
      renderCurrentCard();
      if (currentWord) speakWord(currentWord[0], true);
      toast(state.accent === 'uk' ? '🇬🇧 已切换为雅思英音' : '🇺🇸 已切换为美音');
    });
    $('btn-speak').addEventListener('click', function () {
      if (currentWord) speakWord(currentWord[0], true);
      focusTypingInput();
    });
    $('btn-replay').addEventListener('click', function () {
      if (currentWord) speakWord(currentWord[0], true);
      focusTypingInput();
    });
    $('btn-hint').addEventListener('click', function () { applyHint(); focusTypingInput(); });
    $('btn-reveal').addEventListener('click', function () {
      if (!revealed) { hadErrorOnWord = true; completeWord(false); }
    });
    $('btn-skip').addEventListener('click', function () {
      sessionStreak = 0;
      loadWord(null, true);
    });

    // FSRS 4 档评分按钮
    document.querySelectorAll('.rate-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        submitRating(Number(b.getAttribute('data-rate')) || 3);
      });
    });

    // 底部快捷出词顺序切换（全库随机 / A→Z 顺序）
    $('btn-order-quick').addEventListener('click', function () {
      state.order = state.order === 'alpha' ? 'random' : 'alpha';
      saveSoon();
      syncOrderQuickBtn();
      if (activeView === 'setup') renderSetupView();
      loadWord(null, true);
      toast(state.order === 'alpha' ? '🔤 已切为 A→Z 顺序出词' : '🎲 已切为全词库随机出词');
    });

    // 底部快捷雨声
    $('btn-ambient-quick').addEventListener('click', function () {
      state.ambient = state.ambient === 'off' ? 'rain' : (state.ambient === 'rain' ? 'cafe' : 'off');
      syncAmbientAudio();
      saveSoon();
      toast(state.ambient === 'rain' ? '🌧️ 图书馆雨声已开启' : (state.ambient === 'cafe' ? '☕ 深夜咖啡馆已开启' : '🔇 环境白噪音已关闭'));
    });

    // 摸鱼词条按钮
    $('shell-ticker').addEventListener('mouseenter', function () { tickerPaused = true; });
    $('shell-ticker').addEventListener('mouseleave', function () { tickerPaused = false; });
    $('tk-speak').addEventListener('click', function () { if (tickerWord) speakWord(tickerWord[0], true); });
    $('tk-ok').addEventListener('click', function () {
      if (!tickerWord) return;
      currentWord = tickerWord;
      submitRating(3);
      tickerWord = pickNextWord(false);
      tickerElapsed = 0;
      renderTicker();
      reactCorrect(1);
    });
    $('tk-no').addEventListener('click', function () {
      if (!tickerWord) return;
      currentWord = tickerWord;
      submitRating(1);
      tickerWord = pickNextWord(false);
      tickerElapsed = 0;
      renderTicker();
      reactWrong();
    });
    $('tk-expand').addEventListener('click', function () { setTickerMode(false); });

    // 星图画布交互
    var atlasCanvas = $('atlas-canvas');
    var tipEl = $('atlas-tooltip');
    atlasCanvas.addEventListener('mousemove', function (e) {
      var rect = atlasCanvas.getBoundingClientRect();
      var mx = (e.clientX - rect.left) * (atlasCanvas.width / rect.width);
      var my = (e.clientY - rect.top) * (atlasCanvas.height / rect.height);
      var found = -1;
      for (var i = 0; i < atlasNodes.length; i++) {
        var dx = mx - atlasNodes[i].x, dy = my - atlasNodes[i].y;
        if (dx * dx + dy * dy <= (atlasNodes[i].r + 9) * (atlasNodes[i].r + 9)) {
          found = i; break;
        }
      }
      atlasHoverIdx = found;
      if (found >= 0) {
        var n = atlasNodes[found];
        tipEl.textContent = n.name + ' · 已点亮 ' + n.lit + '/' + n.total + ' 词（点击特训）';
        tipEl.style.left = Math.min(230, Math.max(8, (e.clientX - rect.left) + 10)) + 'px';
        tipEl.style.top = Math.max(8, (e.clientY - rect.top) - 28) + 'px';
        tipEl.hidden = false;
      } else {
        tipEl.hidden = true;
      }
    });
    atlasCanvas.addEventListener('mouseleave', function () {
      atlasHoverIdx = -1;
      tipEl.hidden = true;
    });
    atlasCanvas.addEventListener('click', function () {
      if (atlasHoverIdx < 0) return;
      var n = atlasNodes[atlasHoverIdx];
      state.topic = n.idx;
      if (state.deck === 'custom') state.deck = 'all';
      saveSoon();
      renderTopDeckLabel();
      switchView('study');
      loadWord(null, true);
      toast('🌌 已切入「' + n.name + '」星域特训');
    });
    $('btn-atlas-all').addEventListener('click', function () {
      state.topic = -1;
      saveSoon();
      renderTopDeckLabel();
      switchView('study');
      loadWord(null, true);
      toast('✨ 已恢复全话题出词');
    });

    // 设置面板事件
    $('cfg-order').addEventListener('click', function (e) {
      var b = e.target.closest('.opt-chip');
      if (!b) return;
      state.order = b.getAttribute('data-order') === 'alpha' ? 'alpha' : 'random';
      saveSoon();
      renderSetupView();
      syncOrderQuickBtn();
      loadWord(null, false);
      toast(state.order === 'alpha' ? '🔤 已切为 A→Z 顺序出词' : '🎲 已切为全词库随机出词');
    });
    $('cfg-goals').addEventListener('click', function (e) {
      var b = e.target.closest('.opt-chip');
      if (!b) return;
      state.goal = Number(b.getAttribute('data-goal')) || 20;
      saveSoon();
      renderSetupView();
      renderFooter();
    });
    $('cfg-ambient').addEventListener('click', function (e) {
      var b = e.target.closest('.opt-chip');
      if (!b) return;
      state.ambient = b.getAttribute('data-amb') || 'off';
      syncAmbientAudio();
      saveSoon();
      renderSetupView();
    });
    $('cfg-reminder').addEventListener('click', function (e) {
      var b = e.target.closest('.opt-chip');
      if (!b) return;
      state.reminderMins = Number(b.getAttribute('data-rem')) || 0;
      syncReminder();
      saveSoon();
      renderSetupView();
      toast(state.reminderMins > 0 ? ('🔔 已开启每 ' + state.reminderMins + ' 分钟猫头顶冒泡抽考') : '🔕 已关闭后台抽考提醒');
    });
    $('opt-voice').addEventListener('change', function (e) { state.voice = e.target.checked; saveSoon(); });
    $('opt-sfx').addEventListener('change', function (e) { state.sfx = e.target.checked; saveSoon(); });
    $('opt-cursor-prop').addEventListener('change', function (e) { state.cursorProp = e.target.checked; syncCursorProp(); saveSoon(); });
    $('btn-import-words').addEventListener('click', importWordList);
    $('btn-export-wrong').addEventListener('click', exportWrongWords);

    // 战绩海报操作
    $('btn-refresh-poster').addEventListener('click', function () {
      drawPoster(true);
      toast('📸 已重新抓拍你家猫猫');
    });
    $('btn-copy-poster').addEventListener('click', function () {
      var url = $('poster-canvas').toDataURL('image/png');
      ask(function (k) { return k.image.copyPng(url); }).then(function (ok) {
        toast(ok ? '📋 海报已复制到剪贴板，去发小红书晒打卡吧！' : '当前预览环境请在桌面客户端中复制 PNG');
      });
    });
    $('btn-save-poster').addEventListener('click', function () {
      var url = $('poster-canvas').toDataURL('image/png');
      ask(function (k) { return k.image.savePng(url, 'ielts-cat-' + FSRS.todayStr() + '.png'); }).then(function (ok) {
        if (ok) toast('💾 烤鸭日签海报已保存');
        else toast('预览模式请右键画布另存，或在桌面端一键保存');
      });
    });

    // 暂停恢复
    $('btn-resume').addEventListener('click', resume);
    $('word-slots-wrap').addEventListener('click', focusTypingInput);

    // 捕获隐形输入框事件（兼容中文 IME 检测 + 非 keydown 输入通路）
    var hiddenInput = $('hidden-input');
    hiddenInput.addEventListener('compositionstart', function () {
      toast('⌨️ 建议切换到英文输入法，敲字更丝滑');
    });
    hiddenInput.addEventListener('input', function () {
      var val = hiddenInput.value;
      hiddenInput.value = '';
      if (!val || suspended || busy || isTicker || activeView !== 'study' || revealed || currentMode === 'paraphrase') {
        return;
      }
      for (var i = 0; i < val.length; i++) {
        var ch = val[i];
        if (/^[a-zA-Z'\- ]$/.test(ch)) handleTypingChar(ch);
      }
    });

    // 全局键盘驱动
    window.addEventListener('keydown', function (e) {
      if (suspended || busy) return;
      if (e.ctrlKey && (e.key === 'm' || e.key === 'M')) {
        e.preventDefault();
        setTickerMode(!isTicker);
        return;
      }
      if (e.ctrlKey && (e.key === 'b' || e.key === 'B')) {
        e.preventDefault();
        setBusy(true);
        return;
      }
      if (isTicker || activeView !== 'study') return;
      if (e.isComposing || e.metaKey || e.altKey || e.ctrlKey) return;

      if (e.key === 'Tab') {
        e.preventDefault();
        if (currentWord) speakWord(currentWord[0], true);
        return;
      }

      if (revealed) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          submitRating(hadErrorOnWord ? 2 : 3);
        } else if (e.key >= '1' && e.key <= '4') {
          e.preventDefault();
          submitRating(Number(e.key));
        }
        return;
      }

      if (currentMode === 'paraphrase') {
        if (e.key >= '1' && e.key <= '4') {
          e.preventDefault();
          pickParaOption(Number(e.key) - 1);
        }
        return;
      }

      if (e.key === '?' || e.key === '/') {
        e.preventDefault();
        applyHint();
        return;
      }
      if (e.key === 'Backspace') {
        e.preventDefault();
        if (typedChars.length > 0) {
          typedChars = typedChars.slice(0, -1);
          renderTypingArea();
        }
        return;
      }
      if (e.key.length === 1 && /^[a-zA-Z'\- ]$/.test(e.key)) {
        e.preventDefault();
        handleTypingChar(e.key);
      }
    });
  }

  function escapeHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function escapeRegExp(s) {
    return String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  /* ---------- 启动 ---------- */
  refreshVoices();
  if (window.speechSynthesis && 'onvoiceschanged' in window.speechSynthesis) {
    window.speechSynthesis.onvoiceschanged = refreshVoices;
  }
  bindUI();
  window.addEventListener('pagehide', function () { if (!suspended) saveNow(); });

  Promise.all([
    Promise.resolve(window.IELTS_WORDS_READY).then(function () { rebuildWordIndex(); }),
    ask(function (k) { return k.ready(); })
  ]).then(function (pair) {
    var init = pair[1];
    if (init && init.petMeta) petMeta = init.petMeta;
    subscribeHost();
    return loadState();
  }).then(function () {
    renderTopDeckLabel();
    loadWord(null, false);
    resume();
  });
})();
