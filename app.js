// Blox Fruits 4v4 Trade Value, 40% Beli Cap & WFL Calculator Engine (Browser + Node)
(function (root) {
  'use strict';

  const MAX_SLOTS = 4;
  const WFL_THRESHOLD = 8;
  const TIER_MAP = { M: 'Mythical', L: 'Legendary', R: 'Rare', U: 'Uncommon', G: 'Gamepass', P: 'Permanent' };

  // [id, enName, zhName, tierCode, tradeValK, beliPriceK, demand]
  const CATALOG = [
    ['dragon_west', 'Dragon (West)', '西方龙果实', 'M', 850000, 15000, 10],
    ['dragon_east', 'Dragon (East)', '东方龙果实', 'M', 780000, 15000, 10],
    ['kitsune', 'Kitsune', '九尾狐果实', 'M', 215000, 8000, 10],
    ['yeti', 'Yeti', '雪人果实', 'M', 140000, 5000, 10],
    ['gas', 'Gas', '瓦斯果实', 'M', 75000, 3200, 9],
    ['leopard', 'Leopard', '猎豹果实', 'M', 55000, 5000, 9],
    ['dough', 'Dough', '糯糯果实', 'M', 30000, 2800, 10],
    ['trex', 'T-Rex', '霸王龙果实', 'M', 20000, 2700, 8],
    ['mammoth', 'Mammoth', '猛犸象果实', 'M', 10000, 2700, 6],
    ['spirit', 'Spirit', '魂魂果实', 'M', 10000, 3400, 7],
    ['venom', 'Venom', '毒毒果实', 'M', 9000, 3000, 6],
    ['control', 'Control', '手术果实', 'M', 10000, 3200, 7],
    ['shadow', 'Shadow', '影影果实', 'M', 6500, 2900, 5],
    ['gravity', 'Gravity', '重力果实', 'M', 2500, 2500, 3],
    ['buddha', 'Buddha', '大佛果实', 'L', 11000, 1200, 10],
    ['portal', 'Portal', '传送门果实', 'L', 11000, 1900, 10],
    ['rumble', 'Rumble', '响雷果实', 'L', 7000, 2100, 7],
    ['blizzard', 'Blizzard', '暴雪果实', 'L', 5000, 2400, 6],
    ['sound', 'Sound', '声音果实', 'L', 2500, 1700, 5],
    ['phoenix', 'Phoenix', '不死鸟果实', 'L', 2250, 1800, 5],
    ['spider', 'Spider', '线线果实', 'L', 1500, 1500, 3],
    ['love', 'Love', '甜甜果实', 'L', 1500, 1300, 3],
    ['quake', 'Quake', '震震果实', 'L', 1000, 1000, 3],
    ['magma', 'Magma', '岩浆果实', 'R', 1150, 960, 8],
    ['light', 'Light', '闪闪果实', 'R', 800, 650, 8],
    ['ice', 'Ice', '冰冻果实', 'U', 550, 350, 7],
    ['gp_storage', '+1 Fruit Storage', '+1 果实仓库', 'G', 155000, 0, 10],
    ['gp_2xmastery', '2x Mastery', '双倍精通通行证', 'G', 155000, 0, 10],
    ['gp_2xmoney', '2x Money', '双倍贝里通行证', 'G', 150000, 0, 9],
    ['gp_darkblade', 'Dark Blade', '黑刀夜通行证', 'G', 380000, 0, 9],
    ['perm_buddha', 'Perm Buddha', '永久大佛果实', 'P', 540000, 0, 10],
    ['perm_portal', 'Perm Portal', '永久传送门果实', 'P', 660000, 0, 10],
    ['perm_dough', 'Perm Dough', '永久糯糯果实', 'P', 810000, 0, 10],
    ['perm_kitsune', 'Perm Kitsune', '永久九尾狐果实', 'P', 1450000, 0, 10]
  ];

  // Structure-of-Arrays (SoA) TypedArrays + O(1) null-prototype lookup tables
  const N = CATALOG.length;
  const VALS = new Float64Array(N), BELIS = new Int32Array(N);
  const DEMANDS = new Uint8Array(N), IS_GP = new Uint8Array(N);
  const ITEM_BY_ID = Object.create(null), IDX_BY_ID = Object.create(null), ITEMS = new Array(N);
  const DEM_STR = new Array((MAX_SLOTS + 1) * 41);
  for (let c = 1; c <= MAX_SLOTS; c++) {
    for (let d = 0; d <= MAX_SLOTS * 10; d++) {
      const t = Math.round((d * 10) / c), q = (t / 10) | 0;
      DEM_STR[c * 41 + d] = q + '.' + (t - q * 10);
    }
  }
  for (let i = 0; i < N; i++) {
    const [id, name, zh, tc, valK, beliK, demand] = CATALOG[i];
    const isGp = tc === 'G' || tc === 'P' ? 1 : 0;
    const val = valK * 1000, beli = beliK * 1000;
    const item = Object.freeze({ id, name, zh, tier: TIER_MAP[tc], val, beli, demand, isGp: Boolean(isGp), idx: i, meta: `${fmtNum(val)} · ★${demand}/10` });
    ITEMS[i] = item; ITEM_BY_ID[id] = item; IDX_BY_ID[id] = i;
    VALS[i] = val; BELIS[i] = beli; DEMANDS[i] = demand; IS_GP[i] = isGp;
  }

  const I18N = {
    en: { empty: 'Empty Slot', win: '🟢 WIN (+{pct}% Value)', fair: '🔵 FAIR TRADE ({pct}%)', lose: '🔴 LOSE ({pct}% Value)', even: 'Add fruits or gamepasses to compare trade value', capOk: '✅ Passes In-Game 40% Value Difference ({diff}%)', capGamepass: '✅ Gamepass / Perm bypasses 40% Beli cap!', capBad: '⛔ Blocked by 40% Beli Cap ({diff}%) — Add ≥ {need} Beli filler!' },
    zh: { empty: '空交易槽位', win: '🟢 血赚 WIN (+{pct}% 溢价)', fair: '🔵 公平交易 FAIR ({pct}%)', lose: '🔴 亏本 LOSE ({pct}% 差价)', even: '请在两侧选择果实或通行证对比交易盈亏', capOk: '✅ 符合游戏内 40% 贝里差价限制（当前 {diff}%）', capGamepass: '✅ 包含通行证/永久果实，自动无视 40% 贝里限制！', capBad: '⛔ 超出 40% 贝里差价上限（当前 {diff}%）— 需补至少 {need} 贝里凑数果实！' },
    ja: { empty: '空きスロット', win: '🟢 勝ちトレード WIN (+{pct}%)', fair: '🔵 適正トレード FAIR ({pct}%)', lose: '🔴 損トレード LOSE ({pct}%)', even: 'フルーツまたはゲームパスを選択して比較してください', capOk: '✅ ゲーム内40%価格差ルールOK（現在 {diff}%）', capGamepass: '✅ ゲームパス/永久フルーツ含有のため40%制限免除！', capBad: '⛔ 40%制限超過（現在 {diff}%）— あと {need} ベリー分追加が必要！' },
    es: { empty: 'Espacio Vacío', win: '🟢 GANAS / WIN (+{pct}%)', fair: '🔵 JUSTO / FAIR ({pct}%)', lose: '🔴 PIERDES / LOSE ({pct}%)', even: 'Añade frutas o gamepasses para evaluar el trade', capOk: '✅ Cumple el límite del 40% en Beli ({diff}%)', capGamepass: '✅ Gamepass / Perm ignora el límite del 40%!', capBad: '⛔ Bloqueado por límite 40% ({diff}%) — Añade ≥ {need} Beli!' },
    pt: { empty: 'Slot Vazio', win: '🟢 WIN / LUCRO (+{pct}%)', fair: '🔵 FAIR / JUSTO ({pct}%)', lose: '🔴 LOSE / PREJUÍZO ({pct}%)', even: 'Adicione frutas ou gamepasses para comparar a troca', capOk: '✅ Passa no limite de 40% em Beli ({diff}%)', capGamepass: '✅ Gamepass / Perm ignora o limite de 40%!', capBad: '⛔ Bloqueado pelo limite de 40% ({diff}%) — Adicione ≥ {need} Beli!' }
  };

  const PRESETS = {
    kit: [['kitsune'], ['leopard', 'leopard', 'dough', 'trex']],
    dragon: [['dragon_west'], ['kitsune', 'kitsune', 'yeti', 'gp_storage']],
    pbuddha: [['perm_buddha'], ['kitsune', 'kitsune', 'yeti']],
    dough: [['dough'], ['trex', 'buddha']]
  };

  const getLangKey = (lang) => { const m = String(lang || 'en').toLowerCase().match(/^(zh|ja|es|pt)/); return m ? m[1] : 'en'; };
  const itemLabel = (it, lk) => (!it ? '' : lk === 'zh' ? `${it.zh} (${it.name})` : it.name);
  const getItem = (id) => (typeof id === 'string' ? ITEM_BY_ID[id] : undefined);

  // Zero-regex, sign-symmetric formatter (no -0, no 1000K/1000M overflow, safe on NaN/Infinity)
  function fmtNum(n) {
    if (!Number.isFinite(n)) return '0';
    const a = n < 0 ? -n : n;
    if (a < 0.5) return '0';
    const sign = n < 0 ? '-' : '';
    if (a >= 999950000) {
      if (a >= 1e15) return sign + (a / 1e9).toFixed(2) + 'B';
      const h = Math.round(a / 1e7), q = Math.floor(h / 100), r = h - q * 100;
      return sign + q + '.' + (r < 10 ? '0' : '') + r + 'B';
    }
    if (a >= 999500) {
      const t = Math.round(a / 1e5), q = (t / 10) | 0, r = t - q * 10;
      return sign + (r ? q + '.' + r : q) + 'M';
    }
    return a >= 999.5 ? sign + Math.round(a / 1e3) + 'K' : sign + Math.round(a);
  }

  // Exact-slot Pareto DP frontiers for optimal 40% Beli cap filler queries in O(log M)
  function pruneFrontier(list) {
    list.sort((a, b) => a.val - b.val || b.beli - a.beli || a.ids.length - b.ids.length);
    const out = [];
    for (let i = 0, maxB = -1; i < list.length; i++) {
      if (list[i].beli > maxB) { out.push(list[i]); maxB = list[i].beli; }
    }
    return out;
  }

  const FILLER_FRONTIERS = (function () {
    const p1 = pruneFrontier(ITEMS.filter((it) => it.beli > 0).map((it) => ({ val: it.val, beli: it.beli, ids: [it.id] })));
    const exact = [[{ val: 0, beli: 0, ids: [] }], p1];
    for (let s = 2; s <= MAX_SLOTS; s++) {
      const cand = [];
      for (const cur of exact[s - 1]) {
        const last = cur.ids[cur.ids.length - 1];
        for (const add of p1) {
          if (add.ids[0] >= last) cand.push({ val: cur.val + add.val, beli: cur.beli + add.beli, ids: cur.ids.concat(add.ids) });
        }
      }
      exact.push(pruneFrontier(cand));
    }
    const atMost = [];
    for (let k = 0, merged = []; k <= MAX_SLOTS; k++) { merged = pruneFrontier(merged.concat(exact[k])); atMost.push(merged); }
    return atMost;
  })();

  function findMinFiller(needBeli, maxSlots, maxAddBeli) {
    if (!Number.isFinite(needBeli) || needBeli <= 0) return { ids: [], val: 0, beli: 0 };
    const k = Math.min(MAX_SLOTS, Math.max(0, maxSlots === undefined ? MAX_SLOTS : maxSlots | 0));
    if (k === 0) return null;
    const fr = FILLER_FRONTIERS[k];
    let lo = 0, hi = fr.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (fr[mid].beli < needBeli) lo = mid + 1;
      else hi = mid;
    }
    if (lo >= fr.length) return null;
    const pick = fr[lo];
    return maxAddBeli !== undefined && pick.beli > maxAddBeli ? null : { ids: pick.ids.slice(), val: pick.val, beli: pick.beli };
  }

  function wflPct(valA, valB) {
    const diff = valB - valA, base = valA >= valB ? valA : valB;
    if (base <= 0 || diff === 0) return 0;
    const absPct = Math.round((Math.abs(diff) / base) * 100);
    return absPct === 0 ? 0 : diff > 0 ? absPct : -absPct;
  }

  function calcSide(list) {
    let val = 0, beli = 0, dem = 0, count = 0, hasGp = 0;
    if (Array.isArray(list)) {
      for (let i = 0, lim = list.length < MAX_SLOTS ? list.length : MAX_SLOTS; i < lim; i++) {
        const idx = IDX_BY_ID[list[i]];
        if (idx === undefined) continue;
        val += VALS[idx]; beli += BELIS[idx]; dem += DEMANDS[idx]; hasGp |= IS_GP[idx]; count++;
      }
    }
    return { val, beli, dem, count, avgDem: count ? DEM_STR[count * 41 + dem] : '0', avgDemNum: count ? dem / count : 0, hasGp: Boolean(hasGp) };
  }

  function evaluateCap(beliA, beliB, hasGp, freeSlotsA, freeSlotsB) {
    if (hasGp) return { status: 'gamepass', passes: true, diffPct: 0, needBeli: 0, fillerSide: null, filler: null };
    const a = Number.isFinite(beliA) && beliA > 0 ? beliA : 0;
    const b = Number.isFinite(beliB) && beliB > 0 ? beliB : 0;
    const hi = a >= b ? a : b, lo = a >= b ? b : a;
    if (hi === 0) return { status: 'ok', passes: true, diffPct: 0, needBeli: 0, fillerSide: null, filler: null };
    const passes = hi <= 1e15 ? 5 * lo >= 3 * hi : lo >= hi * 0.6;
    const rawPct = Math.round(((hi - lo) / hi) * 100);
    if (passes) return { status: 'ok', passes: true, diffPct: rawPct > 40 ? 40 : rawPct, needBeli: 0, fillerSide: null, filler: null };
    const needBeli = hi <= 1e15 ? Math.floor((3 * hi - 5 * lo + 4) / 5) : Math.ceil(hi * 0.6 - lo);
    const maxAddBeli = (hi <= 1e15 ? Math.floor((5 * hi) / 3) : Math.floor((hi / 3) * 5)) - lo;
    const diffPct = rawPct > 40 ? rawPct : Math.max(40.1, Math.ceil(((hi - lo) / hi) * 1000) / 10);
    const fillerSide = a < b ? 'A' : 'B';
    const free = fillerSide === 'A' ? (freeSlotsA === undefined ? MAX_SLOTS : freeSlotsA) : (freeSlotsB === undefined ? MAX_SLOTS : freeSlotsB);
    return { status: 'bad', passes: false, diffPct, needBeli, fillerSide, filler: findMinFiller(needBeli, free, maxAddBeli) };
  }

  function evaluateTrade(sideA, sideB) {
    const A = calcSide(sideA), B = calcSide(sideB);
    const cap = evaluateCap(A.beli, B.beli, A.hasGp || B.hasGp, MAX_SLOTS - A.count, MAX_SLOTS - B.count);
    if (A.val === 0 && B.val === 0) return { A, B, diffVal: 0, pct: 0, verdict: 'empty', cap };
    const diffVal = B.val - A.val, pct = wflPct(A.val, B.val);
    return { A, B, diffVal, pct, verdict: pct >= WFL_THRESHOLD ? 'win' : pct <= -WFL_THRESHOLD ? 'lose' : 'fair', cap };
  }

  // Zero-allocation SoA hot-path evaluator on integer item indices (0..33)
  function evaluateTradeIdx(idxA, lenA, idxB, lenB, out, offA, offB) {
    const oA = offA || 0, oB = offB || 0;
    let valA = 0, beliA = 0, demA = 0, cntA = 0, gp = 0;
    if (idxA && lenA > 0) {
      for (let i = 0, lim = lenA < MAX_SLOTS ? lenA : MAX_SLOTS; i < lim; i++) {
        const k = idxA[oA + i];
        if ((k | 0) === k && k >= 0 && k < N) { valA += VALS[k]; beliA += BELIS[k]; demA += DEMANDS[k]; gp |= IS_GP[k]; cntA++; }
      }
    }
    let valB = 0, beliB = 0, demB = 0, cntB = 0;
    if (idxB && lenB > 0) {
      for (let i = 0, lim = lenB < MAX_SLOTS ? lenB : MAX_SLOTS; i < lim; i++) {
        const k = idxB[oB + i];
        if ((k | 0) === k && k >= 0 && k < N) { valB += VALS[k]; beliB += BELIS[k]; demB += DEMANDS[k]; gp |= IS_GP[k]; cntB++; }
      }
    }
    const diffVal = valB - valA, pct = wflPct(valA, valB);
    const hi = beliA >= beliB ? beliA : beliB, lo = beliA >= beliB ? beliB : beliA;
    const capPass = gp || hi === 0 || 5 * lo >= 3 * hi ? 1 : 0;
    const r = out || {};
    r.valA = valA; r.beliA = beliA; r.cntA = cntA; r.demA = demA;
    r.valB = valB; r.beliB = beliB; r.cntB = cntB; r.demB = demB;
    r.diffVal = diffVal; r.pct = pct; r.hasGp = gp; r.capPass = capPass;
    r.needBeli = capPass ? 0 : (((3 * hi - 5 * lo + 4) / 5) | 0);
    r.verdictCode = valA === 0 && valB === 0 ? 0 : pct >= WFL_THRESHOLD ? 1 : pct <= -WFL_THRESHOLD ? -1 : 2;
    return r;
  }

  function sanitizeSide(list) {
    const next = [];
    if (Array.isArray(list)) {
      for (let i = 0; i < list.length && next.length < MAX_SLOTS; i++) {
        if (IDX_BY_ID[list[i]] !== undefined) next.push(list[i]);
      }
    }
    return next;
  }

  function addToSide(list, id) {
    const next = sanitizeSide(list);
    if (next.length < MAX_SLOTS && IDX_BY_ID[id] !== undefined) next.push(id);
    return next;
  }

  function removeFromSide(list, idx) {
    if (!Array.isArray(list)) return [];
    const next = list.slice(0, MAX_SLOTS);
    if (Number.isInteger(idx) && idx >= 0 && idx < next.length) next.splice(idx, 1);
    return next;
  }

  function formatVerdictText(res, langKey) {
    const T = I18N[langKey] || I18N.en;
    if (res.verdict === 'empty') return { verdictClass: 'verdict-main', verdictText: '—', subText: T.even, capClass: 'diff-pill', capText: '' };
    const vCls = { win: 'v-win', lose: 'v-lose', fair: 'v-fair' }[res.verdict];
    const pctStr = res.verdict === 'fair' ? (res.pct >= 0 ? '+' : '') + res.pct : String(res.pct);
    let capClass = 'diff-pill ok-cap', capText = T.capGamepass;
    if (res.cap.status === 'ok') capText = T.capOk.replace('{diff}', res.cap.diffPct);
    else if (res.cap.status === 'bad') {
      capClass = 'diff-pill bad-cap';
      capText = T.capBad.replace('{diff}', res.cap.diffPct).replace('{need}', '$' + fmtNum(res.cap.needBeli));
      if (res.cap.filler && res.cap.filler.ids.length) capText += ' (' + res.cap.filler.ids.map((id) => itemLabel(ITEM_BY_ID[id], langKey)).join(' + ') + ')';
    }
    return {
      verdictClass: 'verdict-main ' + vCls,
      verdictText: T[res.verdict].replace('{pct}', pctStr),
      subText: `${fmtNum(res.A.val)} vs ${fmtNum(res.B.val)} (${res.diffVal >= 0 ? '+' : ''}${fmtNum(res.diffVal)})`,
      capClass, capText
    };
  }

  function bindCalculator(doc) {
    const $ = (id) => doc.getElementById(id);
    const selA = $('selA'), selB = $('selB');
    if (!selA || !selB) return null;

    const langKey = getLangKey(doc.documentElement && doc.documentElement.lang);
    const T = I18N[langKey] || I18N.en;
    const mk = (tag, cls, txt) => { const n = doc.createElement(tag); if (cls) n.className = cls; if (txt !== undefined) n.textContent = txt; return n; };
    const state = { A: ['kitsune'], B: ['leopard', 'leopard', 'dough', 'trex'] };
    const sides = {};
    const vMain = $('verdictMain'), vSub = $('verdictSub'), capEl = $('capBadge');

    for (const key of ['A', 'B']) {
      const sel = key === 'A' ? selA : selB;
      const optFrag = doc.createDocumentFragment();
      for (let i = 0; i < N; i++) {
        const o = mk('option', '', `${itemLabel(ITEMS[i], langKey)} — ${fmtNum(ITEMS[i].val)}`);
        o.value = ITEMS[i].id; optFrag.appendChild(o);
      }
      sel.appendChild(optFrag);
      sel.value = key === 'A' ? 'dough' : 'buddha';

      const box = $('slots' + key), frag = doc.createDocumentFragment(), nodes = [];
      for (let i = 0; i < MAX_SLOTS; i++) {
        const div = mk('div', 'slot'), top = mk('div', 'slot-top'), nameEl = mk('span', 'slot-name');
        const rm = mk('button', 'slot-rm', '✕'); rm.type = 'button'; rm.dataset.side = key; rm.dataset.idx = String(i);
        top.appendChild(nameEl); top.appendChild(rm);
        const metaEl = mk('div', 'slot-meta'), emptyEl = mk('span', 'slot-empty', `${T.empty} #${i + 1}`);
        div.appendChild(top); div.appendChild(metaEl); div.appendChild(emptyEl);
        frag.appendChild(div);
        nodes.push({ div, top, nameEl, metaEl, emptyEl, prevId: undefined });
      }
      box.textContent = ''; box.appendChild(frag);
      box.addEventListener('click', (e) => {
        const btn = e.target && e.target.closest ? e.target.closest('.slot-rm') : null;
        if (!btn) return;
        state[key] = removeFromSide(state[key], parseInt(btn.dataset.idx, 10)); render();
      });
      const addBtn = $('btnAdd' + key), clrBtn = $('btnClear' + key);
      if (addBtn) addBtn.addEventListener('click', () => { state[key] = addToSide(state[key], sel.value); render(); });
      if (clrBtn) clrBtn.addEventListener('click', () => { state[key] = []; render(); });
      sides[key] = { nodes, val: $('val' + key), beli: $('beli' + key), dem: $('dem' + key), pV: -1, pB: -1, pD: '' };
    }
    let pVText = '', pVCls = '', pSub = '', pCText = '', pCCls = '';

    function render() {
      const res = evaluateTrade(state.A, state.B);
      for (const key of ['A', 'B']) {
        const list = state[key], s = sides[key], calc = res[key];
        for (let i = 0; i < MAX_SLOTS; i++) {
          const id = i < list.length ? list[i] : null, node = s.nodes[i];
          if (node.prevId === id) continue;
          node.prevId = id;
          const it = id ? ITEM_BY_ID[id] : undefined;
          node.div.className = it ? 'slot filled' : 'slot';
          node.top.style.display = node.metaEl.style.display = it ? '' : 'none';
          node.emptyEl.style.display = it ? 'none' : '';
          if (it) { node.nameEl.textContent = itemLabel(it, langKey); node.metaEl.textContent = it.meta; }
        }
        if (s.pV !== calc.val) { s.pV = calc.val; s.val.textContent = fmtNum(calc.val); }
        if (s.pB !== calc.beli) { s.pB = calc.beli; s.beli.textContent = '$' + fmtNum(calc.beli); }
        if (s.pD !== calc.avgDem) { s.pD = calc.avgDem; s.dem.textContent = calc.avgDem + '/10'; }
      }
      const ui = formatVerdictText(res, langKey);
      if (pVCls !== ui.verdictClass) { pVCls = ui.verdictClass; vMain.className = ui.verdictClass; }
      if (pVText !== ui.verdictText) { pVText = ui.verdictText; vMain.textContent = ui.verdictText; }
      if (pSub !== ui.subText) { pSub = ui.subText; vSub.textContent = ui.subText; }
      if (pCCls !== ui.capClass) { pCCls = ui.capClass; capEl.className = ui.capClass; }
      if (pCText !== ui.capText) { pCText = ui.capText; capEl.textContent = ui.capText; }
      return res;
    }

    doc.querySelectorAll('[data-preset]').forEach((b) => b.addEventListener('click', () => {
      const p = PRESETS[b.dataset.preset];
      if (!p) return;
      state.A = p[0].slice(); state.B = p[1].slice(); render();
    }));

    render();
    return {
      render,
      getState: () => ({ sideA: state.A.slice(), sideB: state.B.slice() }),
      setState: (a, b) => { state.A = sanitizeSide(a); state.B = sanitizeSide(b); return render(); }
    };
  }

  // Shared Matrix GA4 telemetry (deduplicated from all 11 HTML pages)
  function bindMatrixGa(win, doc) {
    if (!win || !doc || win.__matrixGaBound) return;
    win.__matrixGaBound = true;
    const siteSlug = ((win.location && win.location.pathname || '').split('/').filter(Boolean)[0]) || 'root';
    let lastToolTs = 0;
    const sendEvt = (name, params) => { try { if (typeof win.gtag === 'function') win.gtag('event', name, Object.assign({ site_slug: siteSlug }, params || {})); } catch (_) {} };
    const trackTool = (lbl) => { const now = Date.now(); if (now - lastToolTs > 4000) { lastToolTs = now; sendEvt('tool_use', { action_label: lbl.slice(0, 60) }); } };
    doc.addEventListener('click', (e) => {
      const a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
      if (a) {
        const href = a.getAttribute('href') || '';
        if (a.hasAttribute('data-matrix-link') || (href.indexOf('acfun233333-boop.github.io/') !== -1 && href.indexOf('/' + siteSlug + '/') === -1)) {
          const m = href.match(/github\.io\/([^\/?#]+)/);
          sendEvt('matrix_cross_click', { target_site: m ? m[1] : href, link_text: (a.textContent || '').trim().slice(0, 60) });
        }
        return;
      }
      const btn = e.target && e.target.closest ? e.target.closest('button, [role="button"]') : null;
      if (!btn) return;
      const raw = (btn.id || btn.textContent || '').trim();
      if (/download|share|copy|png|export|certificate|challenge|导出|下载|分享|复制|证书/.test(((btn.id || '') + ' ' + (btn.textContent || '')).toLowerCase())) {
        sendEvt('share_or_download', { action_label: raw.slice(0, 60) });
      } else trackTool(raw);
    }, { passive: true });
    doc.addEventListener('change', (e) => {
      const el = e.target;
      if (el && /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) trackTool(el.id || el.name || el.tagName);
    }, { passive: true });
    let errCount = 0;
    const reportClientError = (kind, msg) => {
      if (errCount >= 5) return;
      errCount++;
      sendEvt('client_error', { error_kind: kind, error_msg: String(msg || 'unknown').slice(0, 120) });
    };
    if (typeof win.addEventListener === 'function') {
      win.addEventListener('error', (ev) => {
        reportClientError('error', ev && (ev.message || (ev.error && ev.error.message)));
      });
      win.addEventListener('unhandledrejection', (ev) => {
        const r = ev && ev.reason;
        reportClientError('unhandledrejection', r && r.message ? r.message : r);
      });
    }
  }

  if (typeof document !== 'undefined') {
    bindCalculator(document);
    if (typeof window !== 'undefined') bindMatrixGa(window, document);
  }

  const api = {
    MAX_SLOTS, WFL_THRESHOLD, ITEMS, ITEM_BY_ID, IDX_BY_ID, VALS, BELIS, DEMANDS, IS_GP, I18N, PRESETS, FILLER_FRONTIERS,
    getLangKey, itemLabel, fmtNum, getItem, wflPct, calcSide, evaluateCap, evaluateTrade, evaluateTradeIdx,
    findMinFiller, sanitizeSide, addToSide, removeFromSide, formatVerdictText, bindCalculator, bindMatrixGa
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else if (root) root.BloxFruitsCalc = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
