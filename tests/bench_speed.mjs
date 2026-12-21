import { performance } from 'node:perf_hooks';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const calc = require('../app.js');

// Deterministic PRNG (Mulberry32)
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Exact baseline logic from git commit d45d030 (app.js before optimization)
const BASE_ITEMS = calc.ITEMS.map(({ id, name, zh, tier, val, beli, demand }) => ({ id, name, zh, tier, val, beli, demand }));
const PHYS_ITEMS = BASE_ITEMS.filter((it) => it.beli > 0);

function baseGetItem(id) {
  return BASE_ITEMS.find((x) => x.id === id);
}

function baseFmtNum(n) {
  if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M';
  if (n >= 1e3) return Math.round(n / 1e3) + 'K';
  return String(n);
}

function baseCalcSide(list) {
  let val = 0, beli = 0, dem = 0, hasGp = false;
  list.forEach((id) => {
    const it = baseGetItem(id);
    if (!it) return;
    val += it.val;
    beli += it.beli;
    dem += it.demand;
    if (it.tier === 'Gamepass' || it.tier === 'Permanent') hasGp = true;
  });
  return { val, beli, avgDem: list.length ? (dem / list.length).toFixed(1) : '0', hasGp };
}

function baseEvaluateTrade(sideA, sideB) {
  const A = baseCalcSide(sideA);
  const B = baseCalcSide(sideB);
  if (A.val === 0 && B.val === 0) return { valA: 0, valB: 0, pct: 0, capPass: 1, need: 0 };
  const diffVal = B.val - A.val;
  const base = Math.max(1, A.val);
  const pct = Math.round((diffVal / base) * 100);
  let capPass = 1, need = 0;
  if (!(A.hasGp || B.hasGp)) {
    const hi = Math.max(A.beli, B.beli);
    const lo = Math.min(A.beli, B.beli);
    const beliDiffPct = hi > 0 ? Math.round(((hi - lo) / hi) * 100) : 0;
    if (beliDiffPct > 40) { capPass = 0; need = Math.ceil(hi * 0.6 - lo); }
  }
  return { valA: A.val, valB: B.val, beliA: A.beli, beliB: B.beli, pct, capPass, need };
}

// Brute-force 4-slot physical fruit filler search (naive baseline for 40% cap solver)
function bruteForceMinFiller(needBeli, maxSlots) {
  if (needBeli <= 0) return { ids: [], val: 0, beli: 0 };
  if (maxSlots <= 0) return null;
  const n = PHYS_ITEMS.length;
  let bestVal = Infinity, bestBeli = 0, bestIds = null;
  function dfs(start, depth, curVal, curBeli, picked) {
    if (curBeli >= needBeli) {
      if (curVal < bestVal || (curVal === bestVal && curBeli > bestBeli)) {
        bestVal = curVal; bestBeli = curBeli; bestIds = picked.slice();
      }
      return;
    }
    if (depth === maxSlots) return;
    for (let i = start; i < n; i++) {
      const it = PHYS_ITEMS[i];
      picked.push(it.id);
      dfs(i, depth + 1, curVal + it.val, curBeli + it.beli, picked);
      picked.pop();
    }
  }
  dfs(0, 0, 0, 0, []);
  return bestIds ? { ids: bestIds, val: bestVal, beli: bestBeli } : null;
}

// Minimal realistic DOM harness for measuring render overhead & mutation counts
function createMockDocument() {
  const stats = { getById: 0, createEl: 0, innerHtmlWrites: 0, textWrites: 0, queryAll: 0, listenersAdded: 0 };
  const byId = Object.create(null);

  function makeNode(tag) {
    const node = {
      tagName: tag.toUpperCase(),
      className: '',
      dataset: Object.create(null),
      style: Object.create(null),
      children: [],
      listeners: Object.create(null),
      _text: '',
      _html: '',
      value: '',
      get textContent() { return this._text; },
      set textContent(v) { stats.textWrites++; this._text = String(v); if (v === '') this.children = []; },
      get innerHTML() { return this._html; },
      set innerHTML(v) {
        stats.innerHtmlWrites++;
        this._html = String(v);
        if (v === '') { this.children = []; return; }
        // Simulate parsing button elements present in baseline slot HTML
        if (this._html.includes('slot-rm')) {
          const btn = makeNode('button');
          btn.className = 'slot-rm';
          const sm = this._html.match(/data-side="([AB])"/);
          const im = this._html.match(/data-idx="(\d+)"/);
          if (sm) btn.dataset.side = sm[1];
          if (im) btn.dataset.idx = im[1];
          this.children = [btn];
        }
      },
      appendChild(child) {
        if (child.tagName === '#FRAGMENT') {
          for (let i = 0; i < child.children.length; i++) this.children.push(child.children[i]);
          child.children = [];
        } else {
          this.children.push(child);
        }
        return child;
      },
      addEventListener(ev, fn) {
        stats.listenersAdded++;
        (this.listeners[ev] || (this.listeners[ev] = [])).push(fn);
      },
      querySelectorAll(sel) {
        stats.queryAll++;
        const out = [];
        const walk = (n) => {
          for (let i = 0; i < n.children.length; i++) {
            const c = n.children[i];
            if (sel === '.slot-rm' && c.className === 'slot-rm') out.push(c);
            walk(c);
          }
        };
        walk(this);
        return out;
      }
    };
    return node;
  }

  for (const id of ['selA', 'selB', 'slotsA', 'slotsB', 'valA', 'beliA', 'demA', 'valB', 'beliB', 'demB', 'verdictMain', 'verdictSub', 'capBadge', 'btnAddA', 'btnAddB', 'btnClearA', 'btnClearB']) {
    byId[id] = makeNode('div');
  }

  const doc = {
    documentElement: { lang: 'en' },
    stats,
    getElementById(id) { stats.getById++; return byId[id] || null; },
    createElement(tag) { stats.createEl++; return makeNode(tag); },
    createDocumentFragment() { return makeNode('#fragment'); },
    querySelectorAll() { stats.queryAll++; return []; }
  };
  return doc;
}

// Baseline DOM renderer (exact render logic from git commit d45d030)
function makeBaselineRenderer(doc) {
  const T = calc.I18N.en;
  let sideA = ['kitsune'];
  let sideB = ['leopard', 'leopard', 'dough', 'trex'];

  function renderSlots(containerId, list, sideKey) {
    const box = doc.getElementById(containerId);
    box.innerHTML = '';
    for (let i = 0; i < 4; i++) {
      const id = list[i];
      const div = doc.createElement('div');
      if (id) {
        const it = baseGetItem(id);
        div.className = 'slot filled';
        div.innerHTML = `<div class="slot-top"><span class="slot-name">${it.name}</span><button type="button" class="slot-rm" data-side="${sideKey}" data-idx="${i}">✕</button></div><div class="slot-meta">${baseFmtNum(it.val)} · ★${it.demand}/10</div>`;
      } else {
        div.className = 'slot';
        div.innerHTML = `<span style="color:var(--muted);font-size:0.82rem;">${T.empty} #${i + 1}</span>`;
      }
      box.appendChild(div);
    }
    box.querySelectorAll('.slot-rm').forEach((btn) => {
      btn.addEventListener('click', () => {});
    });
  }

  function render() {
    renderSlots('slotsA', sideA, 'A');
    renderSlots('slotsB', sideB, 'B');
    const A = baseCalcSide(sideA);
    const B = baseCalcSide(sideB);
    doc.getElementById('valA').textContent = baseFmtNum(A.val);
    doc.getElementById('beliA').textContent = '$' + baseFmtNum(A.beli);
    doc.getElementById('demA').textContent = A.avgDem + '/10';
    doc.getElementById('valB').textContent = baseFmtNum(B.val);
    doc.getElementById('beliB').textContent = '$' + baseFmtNum(B.beli);
    doc.getElementById('demB').textContent = B.avgDem + '/10';
    const elVerdict = doc.getElementById('verdictMain');
    const elSub = doc.getElementById('verdictSub');
    const elCap = doc.getElementById('capBadge');
    const diffVal = B.val - A.val;
    const pct = Math.round((diffVal / Math.max(1, A.val)) * 100);
    elVerdict.textContent = pct >= 8 ? T.win.replace('{pct}', pct) : pct <= -8 ? T.lose.replace('{pct}', pct) : T.fair.replace('{pct}', pct);
    elSub.textContent = `${baseFmtNum(A.val)} vs ${baseFmtNum(B.val)}`;
    elCap.textContent = A.hasGp || B.hasGp ? T.capGamepass : T.capOk.replace('{diff}', 0);
  }

  return {
    setState(a, b) { sideA = a; sideB = b; render(); }
  };
}

function runBench() {
  const rng = mulberry32(20260401);
  const N = calc.ITEMS.length;
  const ids = calc.ITEMS.map((it) => it.id);

  // Build deterministic workload: 200,000 random 4v4 trades
  const TRADE_N = 200000;
  const tradesIdA = new Array(TRADE_N);
  const tradesIdB = new Array(TRADE_N);
  const tradesIdxA = new Int32Array(TRADE_N * 4);
  const tradesIdxB = new Int32Array(TRADE_N * 4);
  const lensA = new Uint8Array(TRADE_N);
  const lensB = new Uint8Array(TRADE_N);

  for (let i = 0; i < TRADE_N; i++) {
    const la = 1 + ((rng() * 4) | 0);
    const lb = 1 + ((rng() * 4) | 0);
    lensA[i] = la;
    lensB[i] = lb;
    const a = new Array(la), b = new Array(lb);
    for (let j = 0; j < la; j++) { const k = (rng() * N) | 0; a[j] = ids[k]; tradesIdxA[i * 4 + j] = k; }
    for (let j = 0; j < lb; j++) { const k = (rng() * N) | 0; b[j] = ids[k]; tradesIdxB[i * 4 + j] = k; }
    tradesIdA[i] = a;
    tradesIdB[i] = b;
  }

  // Warmup
  const scratch = { valA: 0.5, beliA: 0, cntA: 0, demA: 0, valB: 0.5, beliB: 0, cntB: 0, demB: 0, diffVal: 0.5, pct: 0, hasGp: 0, capPass: 0, needBeli: 0, verdictCode: 0 };
  for (let i = 0; i < 2000; i++) {
    baseEvaluateTrade(tradesIdA[i], tradesIdB[i]);
    calc.evaluateTrade(tradesIdA[i], tradesIdB[i]);
    const off = i * 4;
    calc.evaluateTradeIdx(tradesIdxA, lensA[i], tradesIdxB, lensB[i], scratch, off, off);
  }

  // Bench 1: Trade Evaluation
  let sinkBase = 0;
  let t0 = performance.now();
  for (let i = 0; i < TRADE_N; i++) {
    const r = baseEvaluateTrade(tradesIdA[i], tradesIdB[i]);
    sinkBase += r.valA + r.valB + r.capPass;
  }
  const baseTradeMs = performance.now() - t0;

  let sinkOptId = 0;
  t0 = performance.now();
  for (let i = 0; i < TRADE_N; i++) {
    const r = calc.evaluateTrade(tradesIdA[i], tradesIdB[i]);
    sinkOptId += r.A.val + r.B.val + (r.cap.passes ? 1 : 0);
  }
  const optIdTradeMs = performance.now() - t0;

  let sinkOptIdx = 0;
  t0 = performance.now();
  for (let i = 0; i < TRADE_N; i++) {
    const off = i * 4;
    const r = calc.evaluateTradeIdx(tradesIdxA, lensA[i], tradesIdxB, lensB[i], scratch, off, off);
    sinkOptIdx += r.valA + r.valB + r.capPass;
  }
  const optIdxTradeMs = performance.now() - t0;
  assert.equal(sinkOptId, sinkOptIdx, 'evaluateTrade and evaluateTradeIdx must match identically');

  // Bench 2: fmtNum (500,000 positive numbers across catalog range)
  const FMT_N = 500000;
  const nums = new Float64Array(FMT_N);
  for (let i = 0; i < FMT_N; i++) {
    const p = rng();
    nums[i] = p < 0.15 ? ((rng() * 999) | 0) : p < 0.35 ? ((rng() * 999000) | 0) + 1000 : p < 0.85 ? (((rng() * 900) | 0) + 1) * 1e6 + (((rng() * 10) | 0) * 1e5) : (((rng() * 500) | 0) + 100) * 1e7;
  }
  for (let i = 0; i < 5000; i++) { baseFmtNum(nums[i]); calc.fmtNum(nums[i]); }

  let fmtLenBase = 0;
  t0 = performance.now();
  for (let i = 0; i < FMT_N; i++) fmtLenBase += baseFmtNum(nums[i]).length;
  const baseFmtMs = performance.now() - t0;

  let fmtLenOpt = 0;
  t0 = performance.now();
  for (let i = 0; i < FMT_N; i++) fmtLenOpt += calc.fmtNum(nums[i]).length;
  const optFmtMs = performance.now() - t0;

  // Bench 3: Optimal 40% Beli Cap Filler Solver (200 queries across 1..4 slots)
  const FILL_N = 200;
  const fillNeeds = new Int32Array(FILL_N);
  const fillSlots = new Uint8Array(FILL_N);
  for (let i = 0; i < FILL_N; i++) {
    fillSlots[i] = 1 + (i % 4);
    fillNeeds[i] = 350000 + (((rng() * 120) | 0) * 250000);
  }
  // Exact equivalence check first
  for (let i = 0; i < 30; i++) {
    const bf = bruteForceMinFiller(fillNeeds[i], fillSlots[i]);
    const dp = calc.findMinFiller(fillNeeds[i], fillSlots[i]);
    if (bf === null) assert.equal(dp, null);
    else {
      assert.ok(dp !== null);
      assert.equal(dp.val, bf.val, `Optimal val mismatch at need=${fillNeeds[i]}, slots=${fillSlots[i]}`);
      assert.ok(dp.beli >= fillNeeds[i]);
    }
  }

  let fillSumBase = 0;
  t0 = performance.now();
  for (let i = 0; i < FILL_N; i++) {
    const r = bruteForceMinFiller(fillNeeds[i], fillSlots[i]);
    fillSumBase += r ? r.val : 0;
  }
  const baseFillMs = performance.now() - t0;

  // Run optimized 1000x more iterations to measure sub-microsecond latency cleanly
  const FILL_MULT = 1000;
  let fillSumOpt = 0;
  t0 = performance.now();
  for (let rep = 0; rep < FILL_MULT; rep++) {
    for (let i = 0; i < FILL_N; i++) {
      const r = calc.findMinFiller(fillNeeds[i], fillSlots[i]);
      fillSumOpt += r ? r.val : 0;
    }
  }
  const optFillMs = (performance.now() - t0) / FILL_MULT;
  assert.equal(fillSumBase * FILL_MULT, fillSumOpt, 'Pareto DP filler total must equal brute-force optimal total');

  // Bench 4: DOM Render Loop (10,000 interactive UI updates)
  const UI_N = 10000;
  const seqA = new Array(UI_N), seqB = new Array(UI_N);
  let curA = ['kitsune'], curB = ['leopard', 'leopard', 'dough', 'trex'];
  for (let i = 0; i < UI_N; i++) {
    if (i % 5 === 0) curA = calc.addToSide(curA.length >= 4 ? [] : curA, ids[(rng() * N) | 0]);
    else curB = calc.addToSide(curB.length >= 4 ? [] : curB, ids[(rng() * N) | 0]);
    seqA[i] = curA.slice();
    seqB[i] = curB.slice();
  }

  const baseDoc = createMockDocument();
  const baseUi = makeBaselineRenderer(baseDoc);
  t0 = performance.now();
  for (let i = 0; i < UI_N; i++) baseUi.setState(seqA[i], seqB[i]);
  const baseUiMs = performance.now() - t0;

  const optDoc = createMockDocument();
  const optUi = calc.bindCalculator(optDoc);
  // Reset post-init counters to measure steady-state render loop
  const postInitCreate = optDoc.stats.createEl;
  const postInitListeners = optDoc.stats.listenersAdded;
  t0 = performance.now();
  for (let i = 0; i < UI_N; i++) optUi.setState(seqA[i], seqB[i]);
  const optUiMs = performance.now() - t0;

  const results = {
    tradeEval_IdLookup: { n: TRADE_N, baseMs: +baseTradeMs.toFixed(2), optMs: +optIdTradeMs.toFixed(2), speedup: +(baseTradeMs / optIdTradeMs).toFixed(2) },
    tradeEval_SoAIdx: { n: TRADE_N, baseMs: +baseTradeMs.toFixed(2), optMs: +optIdxTradeMs.toFixed(2), speedup: +(baseTradeMs / optIdxTradeMs).toFixed(2) },
    fmtNum_ZeroRegex: { n: FMT_N, baseMs: +baseFmtMs.toFixed(2), optMs: +optFmtMs.toFixed(2), speedup: +(baseFmtMs / optFmtMs).toFixed(2), checkBaseLen: fmtLenBase, checkOptLen: fmtLenOpt },
    fillerSolver_ParetoDP: { n: FILL_N, baseMs: +baseFillMs.toFixed(2), optMs: +optFillMs.toFixed(4), speedup: +(baseFillMs / optFillMs).toFixed(1) },
    domRenderLoop: {
      n: UI_N, baseMs: +baseUiMs.toFixed(2), optMs: +optUiMs.toFixed(2), speedup: +(baseUiMs / optUiMs).toFixed(2),
      baseCreateEl: baseDoc.stats.createEl, optCreateElDuringLoop: optDoc.stats.createEl - postInitCreate,
      baseInnerHtmlWrites: baseDoc.stats.innerHtmlWrites, optInnerHtmlWrites: optDoc.stats.innerHtmlWrites,
      baseListenersAdded: baseDoc.stats.listenersAdded, optListenersDuringLoop: optDoc.stats.listenersAdded - postInitListeners
    },
    sinks: { sinkBase, sinkOptId, sinkOptIdx }
  };

  console.log('=== Blox Fruits Trade Calculator Performance Benchmark ===');
  console.log(`1. 4v4 Trade Eval (200k, String IDs + O(1) SoA):  ${results.tradeEval_IdLookup.baseMs} ms -> ${results.tradeEval_IdLookup.optMs} ms  (${results.tradeEval_IdLookup.speedup}x)`);
  console.log(`2. 4v4 Trade Eval (200k, Zero-Alloc SoA Index):   ${results.tradeEval_SoAIdx.baseMs} ms -> ${results.tradeEval_SoAIdx.optMs} ms  (${results.tradeEval_SoAIdx.speedup}x)`);
  console.log(`3. fmtNum Formatter (500k, Zero-Regex Int Math):  ${results.fmtNum_ZeroRegex.baseMs} ms -> ${results.fmtNum_ZeroRegex.optMs} ms  (${results.fmtNum_ZeroRegex.speedup}x)`);
  console.log(`4. 40% Cap Filler Solver (200 queries, ParetoDP): ${results.fillerSolver_ParetoDP.baseMs} ms -> ${results.fillerSolver_ParetoDP.optMs} ms  (${results.fillerSolver_ParetoDP.speedup}x)`);
  console.log(`5. DOM Render Loop (10k renders, Dirty Patching): ${results.domRenderLoop.baseMs} ms -> ${results.domRenderLoop.optMs} ms  (${results.domRenderLoop.speedup}x)`);
  console.log(`   DOM churn eliminated: createElement ${results.domRenderLoop.baseCreateEl} -> ${results.domRenderLoop.optCreateElDuringLoop}, innerHTML ${results.domRenderLoop.baseInnerHtmlWrites} -> ${results.domRenderLoop.optInnerHtmlWrites}, listeners ${results.domRenderLoop.baseListenersAdded} -> ${results.domRenderLoop.optListenersDuringLoop}`);
}

runBench();
