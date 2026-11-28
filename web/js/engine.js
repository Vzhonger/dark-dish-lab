/* 黑暗食验室 · 规则引擎（网页版）
 * 与 darklab/engine.py 保持同一算法；事实分数全部在这里算，AI 只做表达。 */
(function () {
  'use strict';
  const DATA = window.DARKLAB_DATA || { ingredients: [], pools: [] };
  const BY_NAME = new Map(DATA.ingredients.map(i => [i.name, i]));
  const FLAVOR_KEYS = ['sweet', 'salty', 'sour', 'bitter', 'umami', 'spicy', 'fat', 'aroma'];

  function rng(seed) {
    let x = (Number(seed) || 1) >>> 0;
    return function () {
      x = (x * 1664525 + 1013904223) >>> 0;
      return x / 4294967296;
    };
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function hashString(s) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h;
  }
  function unique(arr) { return Array.from(new Set(arr)); }

  function calc(list, seed) {
    seed = Number(seed) || 1;
    if (!list.length) {
      return { score: 8, parts: [4, 4, 4, 4, 4], dims: [0, 0, 0, 0, 0, 0, 0, 0],
        regions: [], eras: [], flags: [], blocked: false, textures: 0, colors: 0 };
    }
    const r = rng(seed + list.length * 7);
    const dims = [0, 0, 0, 0, 0, 0, 0, 0];
    list.forEach(i => FLAVOR_KEYS.forEach((k, d) => { dims[d] += (i.flavor && i.flavor[k]) || 0; }));
    dims.forEach((v, d) => { dims[d] = v / list.length; });
    const spread = Math.max.apply(null, dims) - Math.min.apply(null, dims);
    const clash = clamp(spread * 2.2 +
      (dims[0] > 6 && dims[1] > 6 ? 8 : 0) +
      (dims[3] > 5 && dims[0] > 6 ? 6 : 0) +
      (dims[5] > 6 && dims[0] > 6 ? 5 : 0), 0, 32);
    const textures = unique(list.map(i => i.texture)).length;
    const texture = clamp(textures * 6.5, 0, 26);
    const colors = unique(list.map(i => i.color)).length;
    const has = c => list.some(i => i.color === c);
    const visual = clamp(colors * 4.5 + (has('红') && has('绿') ? 8 : 0) +
      (has('紫') && has('褐') ? 7 : 0) + (has('黑') && has('白') ? 5 : 0), 0, 26);
    const regions = unique([].concat.apply([], list.map(i => i.region || [])));
    const eras = unique(list.map(i => i.era));
    const oddAvg = list.reduce((s, i) => s + (i.odd || 0), 0) / list.length;
    const expect = clamp(8 + r() * 12 + regions.length * 2.4 + eras.length * 1.8 + oddAvg * 1.6, 0, 30);
    const tech = clamp(list.length > 8 ? 14 : list.length > 5 ? 10 : list.length > 3 ? 6 : 2, 0, 14);
    const raw = clash + texture + visual + expect + tech;
    const score = clamp(Math.round(raw * 0.72), 8, 96);
    const parts = [clash, texture, visual, expect, tech].map(v => clamp(Math.round(v / 32 * 100), 4, 100));
    const flags = unique([].concat.apply([], list.map(i => i.risk || [])));
    return { score, parts, dims, regions, eras, flags,
      blocked: flags.some(f => f.indexOf('不可食用') >= 0), textures, colors };
  }

  function tier(score) {
    if (score >= 85) return '传说';
    if (score >= 68) return '地狱';
    if (score >= 48) return '中暗';
    if (score >= 28) return '微暗';
    return '温和';
  }
  function colorFor(score) {
    return score > 75 ? '#ff6b73' : score > 50 ? '#ff9a52' : score > 25 ? '#ffd166' : '#6ef2c8';
  }
  function pick(r, arr) { return arr[Math.floor(r() * arr.length)] || ''; }

  const COLOR_TEXT = {
    红: '砖红', 橙: '橘橙', 黄: '姜黄', 绿: '苔绿', 白: '灰白', 紫: '暗紫',
    黑: '墨黑', 褐: '泥褐', 灰: '烟灰', 蓝: '冷蓝', 银: '冷银', 透明: '近乎透明'
  };
  const FLAVOR_WORDS = ['甜', '咸', '酸', '苦', '鲜', '辣', '脂香', '香气'];

  /* 感官档案：只由风味向量、质地、颜色、标签与固定种子决定，可复现。 */
  function sensory(list, seed, v) {
    v = v || calc(list, seed);
    const r = rng((Number(seed) || 1) + 9973);
    const colors = unique(list.map(i => i.color));
    const cText = colors.map(c => COLOR_TEXT[c] || c);
    const c1 = cText[0] || '灰白', c2 = cText[1] || '暗褐';
    const textures = unique(list.map(i => i.texture));
    const t1 = textures[0] || '软', t2 = textures[1] || t1;
    const odd = list.filter(i => (i.odd || 0) >= 3);
    const sight = pick(r, [
      '端上桌时，整盘是一种' + c1 + '的浑浊底色，' + c2 + '的碎块半沉半浮，像谁把两种不相认的菜系倒进了同一只碗。',
      '第一眼是' + c1 + '，再看才发现' + c2 + '藏在边缘；汤汁挂着一圈不肯散去的油光，光一晃，颜色就换了性情。',
      '它呈现出' + c1 + '里透出' + c2 + '的暧昧色调，' + t1 + '的部分压在底下，' + t2 + '的部分浮在面上，分工全凭运气。'
    ]) + (odd.length ? '最不讲道理的是' + odd[0].name + '，它在这盘东西里亮得像一个错误提示。' :
      pick(r, ['盘底还留着几道说不清来路的痕迹。', '热气一散，表面结出一层薄薄的膜。']));

    const order = v.dims.map((val, idx) => ({ idx, val })).sort((a, b) => b.val - a.val);
    const wa = FLAVOR_WORDS[order[0].idx], wb = FLAVOR_WORDS[order[1].idx];
    let clash;
    if (v.dims[0] > 5 && v.dims[1] > 5) clash = '甜和咸在舌头上正面相撞，谁也没让路，最后一起留了下来。';
    else if (v.dims[2] > 5 && v.dims[0] > 5) clash = '酸先把甜按住，甜过几秒又从后面翻上来。';
    else if (v.dims[3] > 4 && v.dims[0] > 5) clash = '苦味走在前面，回甘迟到了整整两口。';
    else if (v.dims[5] > 5 && v.dims[6] > 5) clash = '辣意刚冲上去，油脂又把它按回喉咙里。';
    else clash = wa + '先开口，' + wb + '紧跟着插话，整顿饭都没有主持人。';
    const mouth = textures.indexOf('胶') >= 0 || textures.indexOf('糯') >= 0 ?
      '咬下去有一种黏住上颚的执念。' :
      textures.indexOf('脆') >= 0 ? '偏偏还有不合时宜的脆响，像在给混乱打节拍。' :
        '咽下去以后，嘴里还留着一层说不清的余味。';
    const taste = '第一口是' + wa + '，紧接着' + wb + '从侧面包抄。' + clash + mouth;

    const hay = list.map(i => [i.name || '', i.category || '', i.form || '']
      .concat(i.tags || []).join(' ')).join(' ');
    const has = kw => hay.indexOf(kw) >= 0;
    let front;
    if (has('异星') || v.blocked) front = '开盖前先闻到一种不属于厨房的冷味，像仪器刚刚通电。';
    else if (has('发酵')) front = '盖子还没掀开，发酵的酸香已经先一步挤了出来。';
    else if (has('香料')) front = '最先到的是香料的挥发性气味，张扬得有点用力。';
    else if (has('酒')) front = '酒气先冲上来，把其它味道都赶到后排。';
    else if (has('蛋奶')) front = '奶香打头阵，听起来挺体面。';
    else front = '热气带着一股说不上来的熟香，先让人放下戒心。';
    let behind;
    if (has('海') || has('鱼')) behind = '凑近才认出底下压着海腥味，鲜和腥只隔一层。';
    else if (has('霉') || has('腐')) behind = '再闻下去，深处有一丝不太肯坦白的霉香。';
    else if (has('辣')) behind = '再往里吸一口，辣味像细小电流，顺着鼻腔往上爬。';
    else if (has('甜') || has('蜜')) behind = '甜香留在最后，像事情发生后才补上的解释。';
    else behind = '再闻下去才发现，底下还压着一层说不清的焦味。';
    const smell = front + behind + pick(r, ['离开两步，那股味道还跟着。', '桌上其他菜的气味已经自动退场。']);
    return { sight, taste, smell };
  }

  /* 菜谱步骤：按固定种子生成，同一分享码永远得到同一份做法。 */
  function recipeSteps(list, pool, seed) {
    const r = rng((Number(seed) || 1) + 31337);
    const names = list.map(i => i.name);
    const a = names[0] || '空气', b = names[1] || a, c = names[2] || b;
    const culprit = list.slice().sort((x, y) => {
      const w = i => (i.odd || 0) * 2 + Object.keys(i.flavor || {})
        .reduce((s, k) => s + Math.abs(i.flavor[k] - 3), 0) +
        ((i.risk || []).some(t => t.indexOf('不可食用') >= 0) ? 20 : 0);
      return w(y) - w(x);
    })[0];
    const bad = culprit ? culprit.name : a;
    const vessel = pick(r, ['厚底铁锅', '实验室烧杯', '搪瓷盆', '旧砂锅']);
    const method = pool && pool.mid && pool.mid.length ? pick(r, pool.mid) : '炖';
    return [
      '备料：把' + a + '、' + b + '处理成差不多大小，' + c + '单独放在一边——它待会儿负责改变整锅的走向。',
      '起锅：' + vessel + '烧热，先下' + a + '，' +
        pick(r, ['小火逼出水分', '用少量油煎到边缘发焦', '干焙三十秒直到香气变重']) + '。',
      '合流：加入' + b + '与' + c + '，' +
        pick(r, ['顺着一个方向搅到看不出原样', '盖上盖子，让它们先自己谈判', '边加边尝，尝到第三次就别再尝了']) +
        '，锅里开始出现一种说不清的色泽。',
      '关键一步：轮到' + bad + '。' +
        pick(r, ['不要犹豫，整份倒进去。', '离火三秒再下，让它在余温里慢慢散开。', '先闻一下，再决定要不要后退。']) +
        '——从这里开始，配方已经不属于任何菜系。',
      '收尾：以' + method + '的方式' +
        pick(r, ['加热两分钟', '煮到冒泡变慢', '等到锅底开始粘']) +
        '，装盘。' + pick(r, ['不要点缀，它自己就是重点。', '撒一点盐，假装这是一道正经菜。', '端上桌时请保持面无表情。'])
    ];
  }
  function radarSVG(vals) {
    const cx = 100, cy = 100, R = 72, n = 5;
    let out = '';
    for (let k = 1; k <= 4; k++) {
      const pts = [];
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + i * 2 * Math.PI / n, rr = R * k / 4;
        pts.push((cx + Math.cos(a) * rr).toFixed(1) + ',' + (cy + Math.sin(a) * rr).toFixed(1));
      }
      out += '<polygon points="' + pts.join(' ') + '" fill="none" stroke="#2c475c" stroke-width="1"/>';
    }
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + i * 2 * Math.PI / n, rr = R * (vals[i] || 0) / 100;
      pts.push((cx + Math.cos(a) * rr).toFixed(1) + ',' + (cy + Math.sin(a) * rr).toFixed(1));
    }
    out += '<polygon points="' + pts.join(' ') + '" fill="rgba(110,242,200,.20)" stroke="#6ef2c8" stroke-width="1.5"/>';
    ['冲突', '质地', '视觉', '认知', '工艺'].forEach((label, i) => {
      const a = -Math.PI / 2 + i * 2 * Math.PI / n;
      out += '<text x="' + (cx + Math.cos(a) * (R + 16)).toFixed(1) + '" y="' +
        (cy + Math.sin(a) * (R + 16) + 4).toFixed(1) +
        '" text-anchor="middle" font-size="11" fill="#93aabd">' + label + '</text>';
    });
    return out;
  }
  function nameDish(list, pool, seed) {
    const r = rng((Number(seed) || 1) + list.length * 13);
    const pick = a => a[Math.floor(r() * a.length)];
    const main = list.length ? list[0].name : '空气';
    const second = list.length > 1 ? list[1].name : '未知';
    return pick(pool.pre) + second + pick(pool.mid) + main + pick(pool.suf);
  }
  function shareCode(list, poolId, seed) {
    const key = poolId + '|' + seed + '|' + list.map(i => i.name).join('|');
    return 'DDL1-' + (poolId || 'lab').slice(0, 1).toUpperCase() + '-' + seed + '-' +
      hashString(key).toString(16).slice(0, 6).toUpperCase();
  }
  function reverse(text) {
    const t = (text || '').toLowerCase();
    if (!t.trim()) return [];
    const scored = DATA.ingredients.map(i => {
      let s = 0;
      if (t.indexOf(i.name.toLowerCase()) >= 0) s += 4;
      if (i.en && t.indexOf(i.en.toLowerCase()) >= 0) s += 3;
      (i.tags || []).forEach(tag => { if (tag.length > 1 && t.indexOf(tag.toLowerCase()) >= 0) s += 1; });
      (i.region || []).forEach(reg => { if (t.indexOf(reg.toLowerCase()) >= 0) s += 0.6; });
      if (i.era && t.indexOf(i.era.toLowerCase()) >= 0) s += 0.4;
      return { item: i, score: s };
    }).filter(x => x.score > 0).sort((a, b) => b.score - a.score);
    return scored.slice(0, 8).map(x => x.item);
  }
  function byName(name) { return BY_NAME.get(name); }

  window.DarkLabEngine = { rng, clamp, hashString, calc, tier, colorFor, radarSVG,
    sensory, recipeSteps, nameDish, shareCode, reverse, byName };
})();
