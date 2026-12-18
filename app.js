// Blox Fruits 4v4 Trade Value, 40% Value-Diff & WFL Calculator (5 Languages)
(function () {
  const LANG = (document.documentElement.lang || 'en').toLowerCase();
  const LKEY = LANG.startsWith('zh') ? 'zh' : LANG.startsWith('ja') ? 'ja' : LANG.startsWith('es') ? 'es' : LANG.startsWith('pt') ? 'pt' : 'en';
  const ITEMS = [{"id": "dragon_west", "name": "Dragon (West)", "zh": "西方龙果实", "tier": "Mythical", "val": 850000000, "beli": 15000000, "demand": 10}, {"id": "dragon_east", "name": "Dragon (East)", "zh": "东方龙果实", "tier": "Mythical", "val": 780000000, "beli": 15000000, "demand": 10}, {"id": "kitsune", "name": "Kitsune", "zh": "九尾狐果实", "tier": "Mythical", "val": 215000000, "beli": 8000000, "demand": 10}, {"id": "yeti", "name": "Yeti", "zh": "雪人果实", "tier": "Mythical", "val": 140000000, "beli": 5000000, "demand": 10}, {"id": "gas", "name": "Gas", "zh": "瓦斯果实", "tier": "Mythical", "val": 75000000, "beli": 3200000, "demand": 9}, {"id": "leopard", "name": "Leopard", "zh": "猎豹果实", "tier": "Mythical", "val": 55000000, "beli": 5000000, "demand": 9}, {"id": "dough", "name": "Dough", "zh": "糯糯果实", "tier": "Mythical", "val": 30000000, "beli": 2800000, "demand": 10}, {"id": "trex", "name": "T-Rex", "zh": "霸王龙果实", "tier": "Mythical", "val": 20000000, "beli": 2700000, "demand": 8}, {"id": "mammoth", "name": "Mammoth", "zh": "猛犸象果实", "tier": "Mythical", "val": 10000000, "beli": 2700000, "demand": 6}, {"id": "spirit", "name": "Spirit", "zh": "魂魂果实", "tier": "Mythical", "val": 10000000, "beli": 3400000, "demand": 7}, {"id": "venom", "name": "Venom", "zh": "毒毒果实", "tier": "Mythical", "val": 9000000, "beli": 3000000, "demand": 6}, {"id": "control", "name": "Control", "zh": "手术果实", "tier": "Mythical", "val": 10000000, "beli": 3200000, "demand": 7}, {"id": "shadow", "name": "Shadow", "zh": "影影果实", "tier": "Mythical", "val": 6500000, "beli": 2900000, "demand": 5}, {"id": "gravity", "name": "Gravity", "zh": "重力果实", "tier": "Mythical", "val": 2500000, "beli": 2500000, "demand": 3}, {"id": "buddha", "name": "Buddha", "zh": "大佛果实", "tier": "Legendary", "val": 11000000, "beli": 1200000, "demand": 10}, {"id": "portal", "name": "Portal", "zh": "传送门果实", "tier": "Legendary", "val": 11000000, "beli": 1900000, "demand": 10}, {"id": "rumble", "name": "Rumble", "zh": "响雷果实", "tier": "Legendary", "val": 7000000, "beli": 2100000, "demand": 7}, {"id": "blizzard", "name": "Blizzard", "zh": "暴雪果实", "tier": "Legendary", "val": 5000000, "beli": 2400000, "demand": 6}, {"id": "sound", "name": "Sound", "zh": "声音果实", "tier": "Legendary", "val": 2500000, "beli": 1700000, "demand": 5}, {"id": "phoenix", "name": "Phoenix", "zh": "不死鸟果实", "tier": "Legendary", "val": 2250000, "beli": 1800000, "demand": 5}, {"id": "spider", "name": "Spider", "zh": "线线果实", "tier": "Legendary", "val": 1500000, "beli": 1500000, "demand": 3}, {"id": "love", "name": "Love", "zh": "甜甜果实", "tier": "Legendary", "val": 1500000, "beli": 1300000, "demand": 3}, {"id": "quake", "name": "Quake", "zh": "震震果实", "tier": "Legendary", "val": 1000000, "beli": 1000000, "demand": 3}, {"id": "magma", "name": "Magma", "zh": "岩浆果实", "tier": "Rare", "val": 1150000, "beli": 960000, "demand": 8}, {"id": "light", "name": "Light", "zh": "闪闪果实", "tier": "Rare", "val": 800000, "beli": 650000, "demand": 8}, {"id": "ice", "name": "Ice", "zh": "冰冻果实", "tier": "Uncommon", "val": 550000, "beli": 350000, "demand": 7}, {"id": "gp_storage", "name": "+1 Fruit Storage", "zh": "+1 果实仓库", "tier": "Gamepass", "val": 155000000, "beli": 0, "demand": 10}, {"id": "gp_2xmastery", "name": "2x Mastery", "zh": "双倍精通通行证", "tier": "Gamepass", "val": 155000000, "beli": 0, "demand": 10}, {"id": "gp_2xmoney", "name": "2x Money", "zh": "双倍贝里通行证", "tier": "Gamepass", "val": 150000000, "beli": 0, "demand": 9}, {"id": "gp_darkblade", "name": "Dark Blade", "zh": "黑刀夜通行证", "tier": "Gamepass", "val": 380000000, "beli": 0, "demand": 9}, {"id": "perm_buddha", "name": "Perm Buddha", "zh": "永久大佛果实", "tier": "Permanent", "val": 540000000, "beli": 0, "demand": 10}, {"id": "perm_portal", "name": "Perm Portal", "zh": "永久传送门果实", "tier": "Permanent", "val": 660000000, "beli": 0, "demand": 10}, {"id": "perm_dough", "name": "Perm Dough", "zh": "永久糯糯果实", "tier": "Permanent", "val": 810000000, "beli": 0, "demand": 10}, {"id": "perm_kitsune", "name": "Perm Kitsune", "zh": "永久九尾狐果实", "tier": "Permanent", "val": 1450000000, "beli": 0, "demand": 10}];

  const I18N = {
    en: {
      empty: 'Empty Slot', add: '+ Add', win: '🟢 WIN (+{pct}% Value)', fair: '🔵 FAIR TRADE ({pct}%)', lose: '🔴 LOSE ({pct}% Value)',
      even: 'Add fruits or gamepasses to compare trade value',
      capOk: '✅ Passes In-Game 40% Value Difference ({diff}%)',
      capGamepass: '✅ Gamepass / Perm bypasses 40% Beli cap!',
      capBad: '⛔ Blocked by 40% Beli Cap ({diff}%) — Add ≥ {need} Beli filler!',
      valLbl: 'Trade Value', beliLbl: 'In-Game Beli', demLbl: 'Avg Demand'
    },
    zh: {
      empty: '空交易槽位', add: '+ 添加', win: '🟢 血赚 WIN (+{pct}% 溢价)', fair: '🔵 公平交易 FAIR ({pct}%)', lose: '🔴 亏本 LOSE ({pct}% 差价)',
      even: '请在两侧选择果实或通行证对比交易盈亏',
      capOk: '✅ 符合游戏内 40% 贝里差价限制（当前 {diff}%）',
      capGamepass: '✅ 包含通行证/永久果实，自动无视 40% 贝里限制！',
      capBad: '⛔ 超出 40% 贝里差价上限（当前 {diff}%）— 需补至少 {need} 贝里凑数果实！',
      valLbl: '市场估值', beliLbl: '游戏内贝里价', demLbl: '平均需求度'
    },
    ja: {
      empty: '空きスロット', add: '+ 追加', win: '🟢 勝ちトレード WIN (+{pct}%)', fair: '🔵 適正トレード FAIR ({pct}%)', lose: '🔴 損トレード LOSE ({pct}%)',
      even: 'フルーツまたはゲームパスを選択して比較してください',
      capOk: '✅ ゲーム内40%価格差ルールOK（現在 {diff}%）',
      capGamepass: '✅ ゲームパス/永久フルーツ含有のため40%制限免除！',
      capBad: '⛔ 40%制限超過（現在 {diff}%）— あと {need} ベリー分追加が必要！',
      valLbl: '取引価値', beliLbl: 'ゲーム内価格', demLbl: '需要度'
    },
    es: {
      empty: 'Espacio Vacío', add: '+ Añadir', win: '🟢 GANAS / WIN (+{pct}%)', fair: '🔵 JUSTO / FAIR ({pct}%)', lose: '🔴 PIERDES / LOSE ({pct}%)',
      even: 'Añade frutas o gamepasses para evaluar el trade',
      capOk: '✅ Cumple el límite del 40% en Beli ({diff}%)',
      capGamepass: '✅ Gamepass / Perm ignora el límite del 40%!',
      capBad: '⛔ Bloqueado por límite 40% ({diff}%) — Añade ≥ {need} Beli!',
      valLbl: 'Valor Trade', beliLbl: 'Precio Beli', demLbl: 'Demanda'
    },
    pt: {
      empty: 'Slot Vazio', add: '+ Adicionar', win: '🟢 WIN / LUCRO (+{pct}%)', fair: '🔵 FAIR / JUSTO ({pct}%)', lose: '🔴 LOSE / PREJUÍZO ({pct}%)',
      even: 'Adicione frutas ou gamepasses para comparar a troca',
      capOk: '✅ Passa no limite de 40% em Beli ({diff}%)',
      capGamepass: '✅ Gamepass / Perm ignora o limite de 40%!',
      capBad: '⛔ Bloqueado pelo limite de 40% ({diff}%) — Adicione ≥ {need} Beli!',
      valLbl: 'Valor de Troca', beliLbl: 'Preço Beli', demLbl: 'Demanda'
    }
  };
  const T = I18N[LKEY] || I18N.en;

  function fmtNum(n) {
    if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B';
    if (n >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M';
    if (n >= 1e3) return Math.round(n / 1e3) + 'K';
    return String(n);
  }
  function itemLabel(it) {
    return LKEY === 'zh' ? `${it.zh} (${it.name})` : it.name;
  }

  let sideA = ['kitsune'];
  let sideB = ['leopard', 'leopard', 'dough', 'trex'];

  const selA = document.getElementById('selA');
  const selB = document.getElementById('selB');
  if (!selA || !selB) return;

  ITEMS.forEach(it => {
    const txt = `${itemLabel(it)} — ${fmtNum(it.val)}`;
    const o1 = document.createElement('option'); o1.value = it.id; o1.textContent = txt; selA.appendChild(o1);
    const o2 = document.createElement('option'); o2.value = it.id; o2.textContent = txt; selB.appendChild(o2);
  });
  selA.value = 'dough';
  selB.value = 'buddha';

  function getItem(id) { return ITEMS.find(x => x.id === id); }

  function renderSlots(containerId, list, sideKey) {
    const box = document.getElementById(containerId);
    box.innerHTML = '';
    for (let i = 0; i < 4; i++) {
      const id = list[i];
      const div = document.createElement('div');
      if (id) {
        const it = getItem(id);
        div.className = 'slot filled';
        div.innerHTML = `<div class="slot-top"><span class="slot-name">${itemLabel(it)}</span><button type="button" class="slot-rm" data-side="${sideKey}" data-idx="${i}">✕</button></div><div class="slot-meta">${fmtNum(it.val)} · ★${it.demand}/10</div>`;
      } else {
        div.className = 'slot';
        div.innerHTML = `<span style="color:var(--muted);font-size:0.82rem;">${T.empty} #${i+1}</span>`;
      }
      box.appendChild(div);
    }
    box.querySelectorAll('.slot-rm').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.idx, 10);
        if (btn.dataset.side === 'A') sideA.splice(idx, 1);
        else sideB.splice(idx, 1);
        render();
      });
    });
  }

  function calcSide(list) {
    let val = 0, beli = 0, dem = 0, hasGp = false;
    list.forEach(id => {
      const it = getItem(id);
      if (!it) return;
      val += it.val;
      beli += it.beli;
      dem += it.demand;
      if (it.tier === 'Gamepass' || it.tier === 'Permanent') hasGp = true;
    });
    return { val, beli, avgDem: list.length ? (dem / list.length).toFixed(1) : '0', hasGp };
  }

  function render() {
    renderSlots('slotsA', sideA, 'A');
    renderSlots('slotsB', sideB, 'B');
    const A = calcSide(sideA);
    const B = calcSide(sideB);

    document.getElementById('valA').textContent = fmtNum(A.val);
    document.getElementById('beliA').textContent = '$' + fmtNum(A.beli);
    document.getElementById('demA').textContent = A.avgDem + '/10';
    document.getElementById('valB').textContent = fmtNum(B.val);
    document.getElementById('beliB').textContent = '$' + fmtNum(B.beli);
    document.getElementById('demB').textContent = B.avgDem + '/10';

    const elVerdict = document.getElementById('verdictMain');
    const elSub = document.getElementById('verdictSub');
    const elCap = document.getElementById('capBadge');

    if (A.val === 0 && B.val === 0) {
      elVerdict.className = 'verdict-main';
      elVerdict.textContent = '—';
      elSub.textContent = T.even;
      elCap.textContent = '';
      elCap.className = 'diff-pill';
      return;
    }
    const diffVal = B.val - A.val;
    const base = Math.max(1, A.val);
    const pct = Math.round((diffVal / base) * 100);
    if (pct >= 8) {
      elVerdict.className = 'verdict-main v-win';
      elVerdict.textContent = T.win.replace('{pct}', pct);
    } else if (pct <= -8) {
      elVerdict.className = 'verdict-main v-lose';
      elVerdict.textContent = T.lose.replace('{pct}', pct);
    } else {
      elVerdict.className = 'verdict-main v-fair';
      elVerdict.textContent = T.fair.replace('{pct}', (pct >= 0 ? '+' : '') + pct);
    }
    elSub.textContent = `${fmtNum(A.val)} vs ${fmtNum(B.val)} (${diffVal >= 0 ? '+' : ''}${fmtNum(diffVal)})`;

    if (A.hasGp || B.hasGp) {
      elCap.className = 'diff-pill ok-cap';
      elCap.textContent = T.capGamepass;
    } else {
      const hi = Math.max(A.beli, B.beli);
      const lo = Math.min(A.beli, B.beli);
      const beliDiffPct = hi > 0 ? Math.round(((hi - lo) / hi) * 100) : 0;
      if (beliDiffPct <= 40) {
        elCap.className = 'diff-pill ok-cap';
        elCap.textContent = T.capOk.replace('{diff}', beliDiffPct);
      } else {
        const need = Math.ceil(hi * 0.6 - lo);
        elCap.className = 'diff-pill bad-cap';
        elCap.textContent = T.capBad.replace('{diff}', beliDiffPct).replace('{need}', '$' + fmtNum(need));
      }
    }
  }

  document.getElementById('btnAddA').addEventListener('click', () => {
    if (sideA.length < 4) { sideA.push(selA.value); render(); }
  });
  document.getElementById('btnAddB').addEventListener('click', () => {
    if (sideB.length < 4) { sideB.push(selB.value); render(); }
  });
  document.getElementById('btnClearA').addEventListener('click', () => { sideA = []; render(); });
  document.getElementById('btnClearB').addEventListener('click', () => { sideB = []; render(); });

  const PRESETS = {
    kit: [['kitsune'], ['leopard', 'leopard', 'dough', 'trex']],
    dragon: [['dragon_west'], ['kitsune', 'kitsune', 'yeti', 'gp_storage']],
    pbuddha: [['perm_buddha'], ['kitsune', 'kitsune', 'yeti']],
    dough: [['dough'], ['trex', 'buddha']]
  };
  document.querySelectorAll('[data-preset]').forEach(b => {
    b.addEventListener('click', () => {
      const p = PRESETS[b.dataset.preset];
      if (!p) return;
      sideA = p[0].slice(); sideB = p[1].slice();
      render();
    });
  });

  render();
})();
