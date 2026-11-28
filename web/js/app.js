/* 黑暗食验室 · 交互层 */
(function () {
  'use strict';
  const D = window.DARKLAB_DATA, E = window.DarkLabEngine,
    P = window.DarkLabPersonas, AI = window.DarkLabAI;
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
  const state = {
    pool: 'qing', seed: Math.floor(Math.random() * 9000) + 1000,
    picked: [], filter: '全部', region: '全部', era: '全部', search: '',
    voiceOffset: 0, sealSeq: 0, lastLines: []
  };

  function renderBadge() {
    $('dataBadge').textContent = '食材库 ' + D.meta.count + ' 条 · ' + D.pools.length + ' 个卡池';
  }
  function renderPools() {
    $('pools').innerHTML = D.pools.map(p =>
      '<div class="pool' + (p.id === state.pool ? ' on' : '') + '" data-pool="' + esc(p.id) + '">' +
      '<div class="era">' + esc(p.era) + '</div><h3>' + esc(p.name) + '</h3>' +
      '<p>' + esc(p.desc) + '</p><div class="src">来源：' + esc(p.source) + '</div></div>').join('');
    document.querySelectorAll('.pool').forEach(el => el.onclick = () => {
      state.pool = el.dataset.pool; state.voiceOffset = 0;
      renderPools(); renderBlind();
    });
    $('seedLabel').textContent = state.seed;
  }

  function chipLine(items) {
    return '<div class="ingline">' + items.map(i =>
      '<span class="chip">' + esc(i.name) + '</span>').join('') + '</div>';
  }
  function stepsBlock(steps) {
    return '<ol class="steps">' + steps.map(s => '<li>' + esc(s) + '</li>').join('') + '</ol>';
  }
  function sensesBlock(s) {
    return '<div class="senses">' +
      [['视觉', s.sight], ['味觉', s.taste], ['嗅觉', s.smell]].map(([label, text]) =>
        '<div class="sense"><div class="sense-k">' + label + '</div><p>' + esc(text) + '</p></div>').join('') +
      '</div>';
  }
  function scoreBlock(v) {
    return '<div class="scorebox"><div class="score">' + v.score + '</div>' +
      '<div class="legend">黑暗度 / 100 · ' + esc(E.tier(v.score)) + '级</div>' +
      '<div class="meter"><i style="width:' + v.score + '%"></i></div>' +
      '<svg class="radar" viewBox="0 0 200 200">' + E.radarSVG(v.parts) + '</svg></div>';
  }
  function flagBlock(v) {
    return v.flags.length ? '<div class="note warn"><b>安全提示：</b>' + esc(v.flags.join(' / ')) + '</div>' : '';
  }
  function voicesBlock(list) {
    const focus = list[0] ? list[0].name : '空气';
    const cards = Object.keys(P.PERSONAS).map((k, idx) => {
      const p = P.PERSONAS[k];
      const line = P.comment(focus, list[0], k, state.seed + state.voiceOffset * 97 + idx);
      return '<div class="voice" style="--who:' + p.color + '"><div class="voice-k">' +
        esc(p.name) + '</div><div>' + esc(line) + '</div></div>';
    }).join('');
    return '<div class="voices"><div class="voices-head"><h3>开封旁白 · 五位评审</h3>' +
      '<button class="ghost" id="revoice">换一组旁白</button></div>' +
      '<div class="voicegrid">' + cards + '</div></div>';
  }

  function renderBlind() {
    const pool = D.pools.find(p => p.id === state.pool) || D.pools[0];
    const r = E.rng(state.seed);
    const picked = [];
    const n = 3 + Math.floor(r() * 4);
    for (let i = 0; i < n; i++) {
      const item = E.byName(pool.pool[Math.floor(r() * pool.pool.length)]);
      if (item) picked.push(item);
    }
    const v = E.calc(picked, state.seed);
    const name = E.nameDish(picked, pool, state.seed);
    const s = E.sensory(picked, state.seed, v);
    const steps = E.recipeSteps(picked, pool, state.seed);
    const control = picked.length > 4 ?
      '第 4 步，你同时加入了 ' + picked[3].name + ' 和 ' + picked[4].name + '。' :
      '第 2 步，' + (picked[1] ? picked[1].name : '空气') + ' 与 ' + picked[0].name + ' 的世界观发生了碰撞。';
    $('blindResult').style.display = 'block';
    $('blindResult').innerHTML = '<div class="report">' +
      '<div class="report-top"><div><h2>' + esc(name) + '</h2>' +
      '<div class="tagline">' + esc(pool.era) + ' · ' + esc(E.tier(v.score)) + '级档案 · ' +
      picked.length + ' 种材料 · 来自 ' + v.regions.length + ' 个地域 / ' + v.eras.length + ' 个时代</div></div>' +
      '<span class="code">' + esc(E.shareCode(picked, pool.id, state.seed)) + '</span></div>' +
      '<div class="report-body"><div class="report-main">' +
      '<section class="sec"><h3><em>01</em> 食材清单</h3>' + chipLine(picked) + '</section>' +
      '<section class="sec"><h3><em>02</em> 做法</h3>' + stepsBlock(steps) + '</section>' +
      '<section class="sec"><h3><em>03</em> 感官档案</h3>' + sensesBlock(s) + '</section>' +
      '<section class="sec"><h3><em>04</em> 失控点与安全提示</h3>' +
      '<div class="note"><b>失控点：</b>' + esc(control) + '</div>' + flagBlock(v) + '</section>' +
      '</div><aside class="report-side">' + scoreBlock(v) + '</aside></div>' +
      voicesBlock(picked) + '</div>';
    $('revoice').onclick = () => { state.voiceOffset++; renderBlind(); };
  }

  function chipRow(items, key, current) {
    return items.map(x => '<button class="f' + (current === x ? ' on' : '') +
      '" data-kind="' + key + '" data-value="' + esc(x) + '">' + esc(x) + '</button>').join('');
  }
  function renderFilters() {
    const cats = ['全部'].concat(Array.from(new Set(D.ingredients.map(i => i.category))));
    const regs = ['全部'].concat(Array.from(new Set([].concat.apply([], D.ingredients.map(i => i.region)))).sort());
    const eras = ['全部'].concat(Array.from(new Set(D.ingredients.map(i => i.era))));
    $('filters').innerHTML = chipRow(cats, 'filter', state.filter);
    $('regions').innerHTML = chipRow(regs, 'region', state.region);
    $('eras').innerHTML = chipRow(eras, 'era', state.era);
    document.querySelectorAll('.f').forEach(b => b.onclick = () => {
      state[b.dataset.kind] = b.dataset.value; renderFilters(); renderLib();
    });
  }
  function visible() {
    const q = state.search.trim().toLowerCase();
    return D.ingredients.filter(i => {
      if (state.filter !== '全部' && i.category !== state.filter) return false;
      if (state.region !== '全部' && i.region.indexOf(state.region) < 0) return false;
      if (state.era !== '全部' && i.era !== state.era) return false;
      if (!q) return true;
      const hay = [i.name, i.en, i.note, i.brief || '', i.era, i.category].concat(i.tags, i.region).join(' ').toLowerCase();
      return hay.indexOf(q) >= 0;
    });
  }
  function renderLib() {
    const arr = visible();
    $('ingCount').textContent = '显示 ' + arr.length + ' / ' + D.meta.count + ' 条';
    $('inglist').innerHTML = arr.map(i =>
      '<div class="ingitem" data-n="' + esc(i.name) + '"><div class="iname">' + esc(i.name) +
      (i.brief ? '<span class="ibrief">' + esc(i.brief) + '</span>' : '') + '</div>' +
      '<small>' + esc(i.category) + ' · ' + esc(i.region.slice(0, 2).join('/')) + '</small></div>').join('') ||
      '<div class="legend">没有匹配的食材，换个关键词或筛选条件。</div>';
    document.querySelectorAll('.ingitem').forEach(el => el.onclick = () => addIng(el.dataset.n));
  }
  function addIng(name) {
    const item = E.byName(name);
    if (!item) return;
    state.picked.push(item);
    renderBench();
  }
  function renderBench() {
    $('picked').innerHTML = state.picked.length ? state.picked.map((i, k) =>
      '<span class="pick" data-k="' + k + '">' + esc(i.name) + ' ×</span>').join('') :
      '<span class="legend">锅是空的，先加点东西</span>';
    document.querySelectorAll('.pick').forEach(el => el.onclick = () => {
      state.picked.splice(+el.dataset.k, 1); renderBench();
    });
    const v = E.calc(state.picked, state.seed);
    $('radar').innerHTML = E.radarSVG(v.parts);
    $('swatch').style.background = E.colorFor(v.score);
    $('benchStats').innerHTML = '<div>黑暗度 <b>' + v.score + '</b> / 100</div>' +
      '<div>材料 <b>' + state.picked.length + '</b> 种</div>' +
      '<div>地域 <b>' + v.regions.length + '</b> 个 · 时代 <b>' + v.eras.length + '</b> 个</div>' +
      '<div>质地 <b>' + v.textures + '</b> 类</div>' +
      (v.flags.length ? '<div class="warn">' + esc(v.flags.join(' / ')) + '</div>' : '');
    const box = $('benchSenses');
    if (!state.picked.length) {
      box.className = 'bench-senses is-empty';
      box.innerHTML = '<div class="bs-head">实时感官 <span>加料后立刻写出</span></div>' +
        sensesBlock({ sight: '锅还空着，看不见颜色，也闻不到气味。',
          taste: '先往锅里加点东西，这里会告诉你它尝起来大概是什么样。',
          smell: '没有气味——至少现在还没有。' });
    } else {
      const s = E.sensory(state.picked, state.seed, v);
      box.className = 'bench-senses';
      box.innerHTML = '<div class="bs-head">实时感官 <span>随加料即时变化 · 封盒后有完整报告</span></div>' +
        sensesBlock(s);
    }
  }
  function culpritOf(list) {
    if (!list.length) return null;
    return list.slice().sort((a, b) => {
      const w = i => (i.odd || 0) * 2 + Object.keys(i.flavor || {}).reduce((s, k) =>
        s + Math.abs(i.flavor[k] - 3), 0) + ((i.risk || []).some(r => r.indexOf('不可食用') >= 0) ? 20 : 0);
      return w(b) - w(a);
    })[0];
  }
  function verdict() {
    if (!state.picked.length) {
      $('verdict').innerHTML = '<div class="note">锅还是空的，先加点东西。</div>';
      return null;
    }
    const v = E.calc(state.picked, state.seed);
    const bad = culpritOf(state.picked);
    const filler = bad.category === '主食' ? '鸡蛋' : '米饭';
    const s = E.sensory(state.picked, state.seed, v);
    const steps = E.recipeSteps(state.picked, null, state.seed);
    $('verdict').innerHTML = '<div class="report">' +
      '<div class="report-top"><div><h3>封盒鉴定 · ' + esc(E.tier(v.score)) + '级</h3>' +
      '<div class="tagline">实验编号 ' + esc(E.shareCode(state.picked, 'lab', state.seed)) +
      ' · 本报告为娱乐模拟，请勿真的食用未知组合。</div></div>' +
      '<span class="code">' + esc(E.shareCode(state.picked, 'lab', state.seed)) + '</span></div>' +
      '<div class="report-body"><div class="report-main">' +
      '<section class="sec"><h3><em>01</em> 食材清单</h3>' + chipLine(state.picked) + '</section>' +
      '<section class="sec"><h3><em>02</em> 做法</h3>' + stepsBlock(steps) + '</section>' +
      '<section class="sec"><h3><em>03</em> 感官档案</h3>' + sensesBlock(s) + '</section>' +
      '<section class="sec"><h3><em>04</em> 鉴定结论</h3><ul>' +
      '<li>风味冲突 ' + v.parts[0] + ' / 100，质地违和 ' + v.parts[1] +
      ' / 100，认知落差 ' + v.parts[3] + ' / 100</li>' +
      '<li>跨越 ' + v.regions.length + ' 个地域、' + v.eras.length + ' 个时代：' +
      esc(v.regions.join('、') || '未知') + '</li>' +
      '<li>罪魁祸首：<b>' + esc(bad.name) + '</b>——' + esc(bad.note) + '</li>' +
      '<li>洗白方案：去掉 ' + esc(bad.name) + '，补一份' + esc(filler) + '与少量盐，可回归正常晚餐。</li>' +
      (v.flags.length ? '<li class="warn">安全提示：' + esc(v.flags.join(' / ')) + '</li>' : '') +
      '</ul></section></div><aside class="report-side">' + scoreBlock(v) + '</aside></div></div>';
    return bad;
  }

  function appendVoice(key, text) {
    const p = P.PERSONAS[key];
    const d = document.createElement('div');
    d.className = 'dm';
    d.style.setProperty('--who', p.color);
    const who = document.createElement('div');
    who.className = 'dm-who'; who.textContent = p.name;
    const body = document.createElement('div');
    body.className = 'dm-text'; body.textContent = text;
    d.appendChild(who); d.appendChild(body);
    $('danmaku').appendChild(d);
    $('danmaku').scrollTop = $('danmaku').scrollHeight;
  }
  async function runReview(bad) {
    const token = ++state.sealSeq;
    const keys = Object.keys(P.PERSONAS);
    state.lastLines = [];
    $('danmaku').innerHTML = '<div class="dm-idle" id="danmakuIdle">评审正在落座…</div>';
    const texts = await Promise.all(keys.map((k, i) =>
      AI.comment(k, bad.name, bad, state.seed + i * 13)));
    if (token !== state.sealSeq) return;
    $('danmaku').innerHTML = '';
    for (let i = 0; i < keys.length; i++) {
      state.lastLines.push({ key: keys[i], text: texts[i] });
      appendVoice(keys[i], texts[i]);
      await delay(230);
    }
  }
  function replayReview() {
    if (!state.lastLines.length) {
      $('danmaku').innerHTML = '<div class="dm-idle">先封盒，评审才有话说。</div>';
      return;
    }
    ++state.sealSeq;
    $('danmaku').innerHTML = '';
    state.lastLines.forEach((line, i) => setTimeout(() => {
      if (i === 0) $('danmaku').innerHTML = '';
      appendVoice(line.key, line.text);
    }, i * 230));
  }
  function clearPot() {
    state.picked = [];
    ++state.sealSeq;
    state.lastLines = [];
    $('verdict').innerHTML = '';
    $('danmaku').innerHTML = '<div class="dm-idle">五位评审正在待命。<br>封盒后自动开麦。</div>';
    renderBench();
  }

  function solve() {
    let list = E.reverse($('caseText').value);
    if (!list.length) list = ['番茄', '纳豆', '辣椒'].map(E.byName).filter(Boolean);
    const v = E.calc(list, state.seed + 9);
    const bad = culpritOf(list) || list[list.length - 1];
    const s = E.sensory(list, state.seed + 9, v);
    $('caseResult').innerHTML = '<h3>案件报告 · 黑暗度 ' + v.score + ' / 100 · ' + E.tier(v.score) + '级</h3>' +
      '<div class="tagline">从描述中匹配到 ' + list.length + ' 种候选材料，覆盖 ' + v.regions.length + ' 个地域。</div>' +
      '<ul><li><b>最可能的原始配方：</b>' + esc(list[0].name) + '打底，加入 ' +
      esc(list.slice(1).map(i => i.name).join('、')) + '，以非常规顺序混合。</li>' +
      '<li><b>罪魁祸首：</b>' + esc(bad.name) + '——' + esc(bad.note) + '</li>' +
      '<li><b>失控点：</b>第 2 步。在加入 ' + esc(bad.name) + ' 之前，这道菜还有救。</li>' +
      '<li><b>洗白方案：</b>去掉 ' + esc(bad.name) + '，改为清炒或炖汤，可恢复为一道正常菜。</li></ul>' +
      '<div class="senses">' + [['视觉', s.sight], ['味觉', s.taste], ['嗅觉', s.smell]].map(([k, t]) =>
        '<div class="sense"><div class="sense-k">' + k + '</div><p>' + esc(t) + '</p></div>').join('') + '</div>' +
      '<svg class="radar" viewBox="0 0 200 200">' + E.radarSVG(v.parts) + '</svg>';
  }

  document.querySelectorAll('.tab').forEach(b => b.onclick = () => {
    document.querySelectorAll('.tab').forEach(x => x.classList.remove('on'));
    document.querySelectorAll('.panel').forEach(x => x.classList.remove('on'));
    b.classList.add('on'); $('p-' + b.dataset.tab).classList.add('on');
  });
  $('shake').onclick = () => {
    $('blindResult').classList.remove('shake'); void $('blindResult').offsetWidth;
    renderBlind(); $('blindResult').classList.add('shake');
  };
  $('reseed').onclick = () => {
    state.seed = Math.floor(Math.random() * 9000) + 1000;
    state.voiceOffset = 0; renderPools(); renderBlind();
  };
  $('search').oninput = e => { state.search = e.target.value; renderLib(); };
  $('randomIng').onclick = () => {
    const arr = visible(); if (!arr.length) return;
    addIng(arr[Math.floor(Math.random() * arr.length)].name);
  };
  $('seal').onclick = () => { const bad = verdict(); if (bad) runReview(bad); };
  $('clear').onclick = clearPot;
  $('replay').onclick = replayReview;
  $('solve').onclick = solve;
  $('ailocal').onclick = () => {
    if (!AI.available()) {
      $('danmaku').innerHTML = '<div class="dm-idle">当前页面是 HTTPS，浏览器不允许请求本机 Ollama。<br>请用本地文件或 localhost 打开网页版。</div>';
      return;
    }
    const next = !AI.isEnabled(); AI.setEnabled(next);
    $('ailocal').textContent = next ? '本地 AI：开启（Ollama qwen3:8b）' : '本地 AI：关闭（离线文案）';
    $('ailocal').classList.toggle('on', next);
    $('danmaku').innerHTML = '<div class="dm-idle">' +
      (next ? '本地 AI 已开启。未运行 Ollama 时会自动回退到离线文案。' : '已切回离线文案。') + '</div>';
  };

  renderBadge(); renderPools(); renderFilters(); renderLib(); renderBench();
})();
