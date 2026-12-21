import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const calc = require('../app.js');
const indexnow = require('../scripts/indexnow.js');

// Deterministic Mulberry32 PRNG + shrinking engine (zero external dependencies)
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shrinkInt(n) {
  const cands = [];
  if (n === 0) return cands;
  cands.push(0);
  if (n < 0) cands.push(-n);
  let step = Math.trunc(n / 2);
  while (step !== 0 && Math.abs(n - step) < Math.abs(n)) {
    cands.push(n - step);
    step = Math.trunc(step / 2);
  }
  return cands;
}

function shrinkArray(arr) {
  const cands = [];
  if (arr.length === 0) return cands;
  cands.push([]);
  if (arr.length > 1) {
    cands.push(arr.slice(0, Math.floor(arr.length / 2)));
    cands.push(arr.slice(Math.floor(arr.length / 2)));
  }
  for (let i = 0; i < arr.length; i++) {
    cands.push(arr.slice(0, i).concat(arr.slice(i + 1)));
  }
  return cands;
}

function forAll(name, seed, trials, gen, shrinkFn, prop) {
  const rng = mulberry32(seed);
  for (let i = 0; i < trials; i++) {
    const sample = gen(rng);
    let failed = null;
    try {
      prop(sample);
    } catch (err) {
      failed = err;
    }
    if (failed) {
      let best = sample;
      let bestErr = failed;
      let improved = true;
      let rounds = 0;
      while (improved && shrinkFn && rounds < 200) {
        improved = false;
        rounds++;
        for (const cand of shrinkFn(best)) {
          try {
            prop(cand);
          } catch (err2) {
            best = cand;
            bestErr = err2;
            improved = true;
            break;
          }
        }
      }
      assert.fail(`Property "${name}" failed on trial ${i} (shrunk counterexample: ${JSON.stringify(best)}): ${bestErr.message}`);
    }
  }
}

const ALL_IDS = calc.ITEMS.map((it) => it.id);
const PHYS_IDS = calc.ITEMS.filter((it) => it.beli > 0).map((it) => it.id);
const GP_IDS = calc.ITEMS.filter((it) => it.isGp).map((it) => it.id);
const MAX_ITEM_VAL = Math.max(...calc.ITEMS.map((it) => it.val));
const MAX_ITEM_BELI = Math.max(...calc.ITEMS.map((it) => it.beli));

function genSide(rng, pool = ALL_IDS, maxLen = 4) {
  const len = Math.floor(rng() * (maxLen + 1));
  const out = [];
  for (let i = 0; i < len; i++) out.push(pool[Math.floor(rng() * pool.length)]);
  return out;
}

function shrinkPair([a, b]) {
  const out = [];
  for (const sa of shrinkArray(a)) out.push([sa, b]);
  for (const sb of shrinkArray(b)) out.push([a, sb]);
  return out;
}

test('Shrinker finds minimal counterexample deterministically', () => {
  assert.throws(
    () =>
      forAll(
        'intentional-fail',
        42,
        100,
        (rng) => Math.floor(rng() * 1000) + 10,
        shrinkInt,
        (x) => assert.ok(x < 25)
      ),
    /shrunk counterexample: 25/
  );
});

test('Bug #1 Regression & Property: exact 40% Beli cap check (no false pass on 40.01%..40.49%)', () => {
  // Concrete real-item counterexample that failed in baseline app.js:
  // magma (960K) + light (650K) = 1,610,000 vs magma (960,000) -> 40.3727% > 40%
  const ce = calc.evaluateTrade(['magma', 'light'], ['magma']);
  assert.equal(ce.cap.passes, false);
  assert.equal(ce.cap.status, 'bad');
  assert.ok(ce.cap.diffPct > 40, `Expected diffPct > 40, got ${ce.cap.diffPct}`);
  assert.equal(ce.cap.needBeli, 6000);
  assert.equal(ce.cap.fillerSide, 'B');
  assert.ok(ce.cap.filler && ce.cap.filler.beli >= 6000);

  // Exact 40% boundary passes: 5 * 3,000,000 === 3 * 5,000,000
  const exact40 = calc.evaluateCap(5000000, 3000000, false, 3, 3);
  assert.equal(exact40.passes, true);
  assert.equal(exact40.status, 'ok');
  assert.equal(exact40.diffPct, 40);
  assert.equal(exact40.needBeli, 0);

  // 1 Beli below 60% boundary fails strictly
  const justOver = calc.evaluateCap(5000000, 2999999, false, 3, 3);
  assert.equal(justOver.passes, false);
  assert.equal(justOver.status, 'bad');
  assert.ok(justOver.diffPct > 40);
  assert.equal(justOver.needBeli, 1);

  // Property over 3,000 random + near-boundary (beliA, beliB) pairs
  forAll(
    'exact-40pct-cap-rule',
    1001,
    3000,
    (rng) => {
      const hi = Math.floor(rng() * 60000000) + 1;
      const nearBoundary = rng() < 0.5;
      const lo = nearBoundary
        ? Math.max(0, Math.floor(hi * 0.6) + Math.floor(rng() * 20001) - 10000)
        : Math.floor(rng() * (hi + 1));
      return rng() < 0.5 ? [hi, lo] : [lo, hi];
    },
    ([a, b]) => [...shrinkInt(a).map((x) => [x, b]), ...shrinkInt(b).map((y) => [a, y])],
    ([a, b]) => {
      const r1 = calc.evaluateCap(a, b, false, 4, 4);
      const r2 = calc.evaluateCap(b, a, false, 4, 4);
      const hi = Math.max(a, b);
      const lo = Math.min(a, b);
      const exactPass = hi === 0 || 5 * lo >= 3 * hi;

      assert.equal(r1.passes, exactPass);
      assert.equal(r1.passes, r2.passes);
      assert.equal(r1.status, r2.status);
      assert.equal(r1.diffPct, r2.diffPct);
      assert.equal(r1.needBeli, r2.needBeli);

      if (exactPass) {
        assert.equal(r1.status, 'ok');
        assert.ok(r1.diffPct >= 0 && r1.diffPct <= 40);
        assert.equal(r1.needBeli, 0);
      } else {
        assert.equal(r1.status, 'bad');
        assert.ok(r1.diffPct > 40 && r1.diffPct <= 100);
        assert.ok(r1.needBeli >= 1);
        // Tightness: lo + needBeli passes, lo + needBeli - 1 fails
        assert.ok(5 * (lo + r1.needBeli) >= 3 * hi);
        assert.ok(5 * (lo + r1.needBeli - 1) < 3 * hi);
      }
    }
  );
});

test('Bug #2 Regression & Property: WFL zero-sum anti-symmetry, boundedness, scale invariance & monotonicity', () => {
  // Concrete regression: empty Side A vs Kitsune (baseline gave +21500000000%)
  const emptyVsKit = calc.evaluateTrade([], ['kitsune']);
  assert.equal(emptyVsKit.pct, 100);
  assert.equal(emptyVsKit.verdict, 'win');
  const kitVsEmpty = calc.evaluateTrade(['kitsune'], []);
  assert.equal(kitVsEmpty.pct, -100);
  assert.equal(kitVsEmpty.verdict, 'lose');

  // Concrete regression: real-item asymmetry (baseline gave +8% WIN one way and -7% FAIR swapped)
  const asym1 = calc.evaluateTrade(['dough', 'mammoth', 'buddha'], ['leopard']);
  const asym2 = calc.evaluateTrade(['leopard'], ['dough', 'mammoth', 'buddha']);
  assert.equal(asym1.pct, -asym2.pct);
  assert.equal(asym1.verdict, 'fair');
  assert.equal(asym2.verdict, 'fair');

  // Exact half-integer rounding anti-symmetry (Math.round(-0.5) !== -Math.round(0.5) trap) & no -0 when rounding small negative diff to 0
  assert.equal(calc.wflPct(200, 199), -1);
  assert.equal(calc.wflPct(199, 200), 1);
  assert.equal(calc.wflPct(200, 201), 0);
  assert.equal(calc.wflPct(201, 200), 0);
  assert.ok(!Object.is(calc.wflPct(201, 200), -0));
  assert.ok(!Object.is(calc.wflPct(100, 100), -0));
  assert.ok(!Object.is(calc.evaluateTrade(['gravity', 'perm_kitsune', 'yeti'], ['yeti', 'perm_kitsune']).pct, -0));

  const VERDICT_RANK = { lose: -1, fair: 0, win: 1 };

  forAll(
    'wfl-antisymmetry-bounded-monotonic',
    2002,
    3000,
    (rng) => [genSide(rng), genSide(rng)],
    shrinkPair,
    ([sideA, sideB]) => {
      const ab = calc.evaluateTrade(sideA, sideB);
      const ba = calc.evaluateTrade(sideB, sideA);

      assert.ok(ab.pct >= -100 && ab.pct <= 100);
      assert.equal(ab.pct, ba.pct === 0 ? 0 : -ba.pct);
      assert.ok(!Object.is(ab.pct, -0) && !Object.is(ba.pct, -0));
      assert.equal(ab.diffVal, ba.diffVal === 0 ? 0 : -ba.diffVal);

      if (ab.verdict === 'empty') assert.equal(ba.verdict, 'empty');
      else if (ab.verdict === 'win') assert.equal(ba.verdict, 'lose');
      else if (ab.verdict === 'lose') assert.equal(ba.verdict, 'win');
      else assert.equal(ba.verdict, 'fair');

      // Scale invariance
      if (ab.A.val > 0 || ab.B.val > 0) {
        assert.equal(calc.wflPct(ab.A.val * 7, ab.B.val * 7), ab.pct);
      }

      // Monotonicity: adding a fruit to B when B has room never decreases pct or worsens verdict
      if (sideB.length < 4 && sideA.length > 0) {
        const added = calc.evaluateTrade(sideA, sideB.concat(['dough']));
        assert.ok(added.B.val > ab.B.val);
        assert.ok(added.pct >= ab.pct);
        if (ab.verdict !== 'empty') {
          assert.ok(VERDICT_RANK[added.verdict] >= VERDICT_RANK[ab.verdict]);
        }
      }
    }
  );
});

test('Bug #3 Regression & Property: fmtNum handles negative values, non-finite inputs & suffix boundaries', () => {
  // Concrete regressions
  assert.equal(calc.fmtNum(-55000000), '-55M');
  assert.equal(calc.fmtNum(-125000000), '-125M');
  assert.equal(calc.fmtNum(999500), '1M');
  assert.equal(calc.fmtNum(999499), '999K');
  assert.equal(calc.fmtNum(999950000), '1.00B');
  assert.equal(calc.fmtNum(999949999), '999.9M');
  assert.equal(calc.fmtNum(999.5), '1K');
  assert.equal(calc.fmtNum(999.4), '999');
  assert.equal(calc.fmtNum(0), '0');
  assert.equal(calc.fmtNum(-0), '0');
  assert.equal(calc.fmtNum(-0.4), '0');
  assert.equal(calc.fmtNum(NaN), '0');
  assert.equal(calc.fmtNum(Infinity), '0');
  assert.equal(calc.fmtNum(-Infinity), '0');
  assert.equal(calc.fmtNum(1450000000), '1.45B');
  assert.equal(calc.fmtNum(1e16), '10000000.00B');

  const VALID_FMT = /^-?(\d{1,3}|\d{1,3}K|\d{1,3}(\.\d)?M|\d+\.\d{2}B)$/;
  function parseFmt(s) {
    const neg = s.startsWith('-') ? -1 : 1;
    const body = neg < 0 ? s.slice(1) : s;
    if (body.endsWith('B')) return neg * parseFloat(body) * 1e9;
    if (body.endsWith('M')) return neg * parseFloat(body) * 1e6;
    if (body.endsWith('K')) return neg * parseFloat(body) * 1e3;
    return neg * parseFloat(body);
  }

  forAll(
    'fmtNum-symmetry-format-accuracy',
    3003,
    3000,
    (rng) => {
      const exp = rng() * 14;
      const v = Math.floor(Math.pow(10, exp));
      return v;
    },
    shrinkInt,
    (v) => {
      const pos = calc.fmtNum(v);
      const neg = calc.fmtNum(-v);
      assert.match(pos, VALID_FMT);
      assert.match(neg, VALID_FMT);
      assert.ok(!pos.includes('1000K') && !pos.includes('1000M'));
      assert.notEqual(neg, '-0');
      if (v >= 1) assert.equal(neg, '-' + pos);
      else assert.equal(neg, '0');
      const back = parseFmt(pos);
      const maxErr = v >= 999950000 ? 5e6 + 1 : v >= 999500 ? 5e4 + 1 : v >= 999.5 ? 500 : 0.5;
      assert.ok(Math.abs(back - v) <= maxErr, `Rounding error too large for ${v} -> ${pos} (back=${back}, maxErr=${maxErr})`);
    }
  );
});

test('Bug #4 & #5 Regression & Property: calcSide divisor, prototype safety, SoA equivalence & state transitions', () => {
  // Concrete regressions
  const badMix = calc.calcSide(['kitsune', 'unknown_id', '__proto__', 'constructor']);
  assert.equal(badMix.count, 1);
  assert.equal(badMix.avgDem, '10.0');
  assert.equal(calc.calcSide(['unknown_id']).avgDem, '0');
  assert.equal(calc.getItem('__proto__'), undefined);
  assert.equal(calc.getItem('constructor'), undefined);
  assert.equal(calc.getItem('toString'), undefined);

  // removeFromSide safety against NaN / negative / OOB
  assert.deepEqual(calc.removeFromSide(['kitsune', 'dough'], NaN), ['kitsune', 'dough']);
  assert.deepEqual(calc.removeFromSide(['kitsune', 'dough'], -1), ['kitsune', 'dough']);
  assert.deepEqual(calc.removeFromSide(['kitsune', 'dough'], 2), ['kitsune', 'dough']);
  assert.deepEqual(calc.removeFromSide(['kitsune', 'dough'], 0.5), ['kitsune', 'dough']);

  const GARBAGE = ['__proto__', 'constructor', 'toString', '<img src=x onerror=alert(1)>', '🐉', '', null, undefined, NaN, 123, {}];

  forAll(
    'calcSide-bounds-and-SoA-equivalence',
    4004,
    2000,
    (rng) => {
      const makeMix = () => {
        const len = Math.floor(rng() * 7); // intentionally up to 6 (> MAX_SLOTS)
        const arr = [];
        for (let i = 0; i < len; i++) {
          arr.push(rng() < 0.75 ? ALL_IDS[Math.floor(rng() * ALL_IDS.length)] : GARBAGE[Math.floor(rng() * GARBAGE.length)]);
        }
        return arr;
      };
      return [makeMix(), makeMix()];
    },
    shrinkPair,
    ([sideA, sideB]) => {
      const res = calc.evaluateTrade(sideA, sideB);
      for (const s of [res.A, res.B]) {
        assert.ok(s.count >= 0 && s.count <= 4);
        assert.ok(s.val >= 0 && s.val <= 4 * MAX_ITEM_VAL);
        assert.ok(s.beli >= 0 && s.beli <= 4 * MAX_ITEM_BELI);
        assert.ok(s.avgDemNum >= 0 && s.avgDemNum <= 10);
        if (s.count > 0) {
          assert.ok(s.avgDemNum >= 1);
          assert.equal(s.avgDem, (s.dem / s.count).toFixed(1));
        } else {
          assert.equal(s.avgDem, '0');
        }
      }

      // Cross-check zero-alloc SoA evaluateTradeIdx with invalid/float indices too
      const idxA = sideA.map((id) => (typeof id === 'string' && calc.IDX_BY_ID[id] !== undefined ? calc.IDX_BY_ID[id] : -1));
      const idxB = sideB.map((id) => (typeof id === 'string' && calc.IDX_BY_ID[id] !== undefined ? calc.IDX_BY_ID[id] : 1.5));
      const fast = calc.evaluateTradeIdx(idxA, idxA.length, idxB, idxB.length);
      assert.equal(fast.valA, res.A.val);
      assert.equal(fast.beliA, res.A.beli);
      assert.equal(fast.cntA, res.A.count);
      assert.equal(fast.valB, res.B.val);
      assert.equal(fast.beliB, res.B.beli);
      assert.equal(fast.cntB, res.B.count);
      assert.equal(fast.diffVal, res.diffVal);
      assert.equal(fast.pct, res.pct);
      assert.equal(fast.capPass, res.cap.passes ? 1 : 0);
      assert.equal(fast.needBeli, res.cap.needBeli);
    }
  );

  // State machine invariants over 1,000 random command sequences
  forAll(
    'state-machine-slot-invariants',
    5005,
    1000,
    (rng) => {
      const ops = [];
      const n = 1 + Math.floor(rng() * 15);
      for (let i = 0; i < n; i++) {
        const kind = Math.floor(rng() * 4);
        if (kind === 0) ops.push(['add', rng() < 0.8 ? ALL_IDS[Math.floor(rng() * ALL_IDS.length)] : GARBAGE[Math.floor(rng() * GARBAGE.length)]]);
        else if (kind === 1) ops.push(['rm', Math.floor(rng() * 8) - 2]);
        else if (kind === 2) ops.push(['rm', NaN]);
        else ops.push(['san']);
      }
      return ops;
    },
    shrinkArray,
    (ops) => {
      let side = [];
      for (const [op, arg] of ops) {
        const prev = side.slice();
        if (op === 'add') {
          side = calc.addToSide(side, arg);
          // Round-trip when valid & space existed
          if (prev.length < 4 && typeof arg === 'string' && calc.IDX_BY_ID[arg] !== undefined) {
            assert.deepEqual(calc.removeFromSide(side, side.length - 1), prev);
          }
        } else if (op === 'rm') {
          side = calc.removeFromSide(side, arg);
          if (!Number.isInteger(arg) || arg < 0 || arg >= prev.length) {
            assert.deepEqual(side, prev);
          }
        } else {
          const once = calc.sanitizeSide(side);
          const twice = calc.sanitizeSide(once);
          assert.deepEqual(once, twice);
          side = once;
        }
        assert.ok(side.length >= 0 && side.length <= 4);
        for (const id of side) assert.ok(calc.IDX_BY_ID[id] !== undefined);
      }
    }
  );
});

test('Bug #6 & Algorithmic Property: Gamepass bypass & Pareto DP filler always unlocks 40% cap cleanly', () => {
  // Gamepass bypass property
  forAll(
    'gamepass-always-bypasses-40pct-cap',
    6006,
    1000,
    (rng) => {
      const a = genSide(rng, ALL_IDS, 3);
      const b = genSide(rng, ALL_IDS, 4);
      const gp = GP_IDS[Math.floor(rng() * GP_IDS.length)];
      if (rng() < 0.5) a.push(gp);
      else if (b.length < 4) b.push(gp);
      else b[0] = gp;
      return [a, b];
    },
    shrinkPair,
    ([a, b]) => {
      const res = calc.evaluateTrade(a, b);
      assert.equal(res.cap.status, 'gamepass');
      assert.equal(res.cap.passes, true);
      assert.equal(res.cap.needBeli, 0);
    }
  );

  // Applying suggested Pareto filler ALWAYS yields a valid <=4-slot trade passing 40% cap (zero overshoot)
  forAll(
    'suggested-filler-unlocks-cap-with-zero-overshoot',
    7007,
    2500,
    (rng) => [genSide(rng, PHYS_IDS, 4), genSide(rng, PHYS_IDS, 4)],
    shrinkPair,
    ([a, b]) => {
      const res = calc.evaluateTrade(a, b);
      if (res.cap.status === 'bad' && res.cap.filler !== null) {
        const f = res.cap.filler;
        assert.ok(f.ids.length >= 1);
        assert.ok(f.beli >= res.cap.needBeli);
        const newA = res.cap.fillerSide === 'A' ? a.concat(f.ids) : a;
        const newB = res.cap.fillerSide === 'B' ? b.concat(f.ids) : b;
        assert.ok(newA.length <= 4 && newB.length <= 4);
        const after = calc.evaluateTrade(newA, newB);
        assert.equal(after.cap.passes, true, `Filler ${JSON.stringify(f)} failed to unlock cap for ${JSON.stringify([a, b])}`);
        assert.equal(after.cap.status, 'ok');
      }
    }
  );
});

test('UI Integration, XSS Safety (Zero innerHTML), 5-Language i18n & Matrix GA Telemetry', () => {
  // Test all 5 languages + unknown/Unicode lang fallback
  assert.equal(calc.getLangKey('en-US'), 'en');
  assert.equal(calc.getLangKey('zh-CN'), 'zh');
  assert.equal(calc.getLangKey('ja-JP'), 'ja');
  assert.equal(calc.getLangKey('es-MX'), 'es');
  assert.equal(calc.getLangKey('pt-BR'), 'pt');
  assert.equal(calc.getLangKey('fr-FR'), 'en');
  assert.equal(calc.getLangKey(null), 'en');

  for (const lang of ['en', 'zh', 'ja', 'es', 'pt']) {
    for (const [key, [a, b]] of Object.entries(calc.PRESETS)) {
      const res = calc.evaluateTrade(a, b);
      const ui = calc.formatVerdictText(res, lang);
      assert.ok(ui.verdictText.length > 0 && !ui.verdictText.includes('{pct}'), `Unreplaced placeholder in ${lang}/${key}`);
      assert.ok(!ui.capText.includes('{diff}') && !ui.capText.includes('{need}'), `Unreplaced cap placeholder in ${lang}/${key}`);
      assert.ok(!ui.subText.includes('000000'), `Unformatted raw millions in subText: ${ui.subText}`);
    }
  }

  // Mock DOM test verifying zero innerHTML usage (XSS safety), presets, add/remove/clear & GA4 events
  const byId = Object.create(null);
  let innerHtmlWrites = 0;
  function mkEl(tag) {
    return {
      tagName: tag.toUpperCase(), className: '', value: '', dataset: Object.create(null), style: Object.create(null),
      children: [], listeners: Object.create(null), _t: '',
      get textContent() { return this._t; },
      set textContent(v) { this._t = String(v); if (v === '') this.children = []; },
      set innerHTML(_) { innerHtmlWrites++; },
      appendChild(c) {
        if (c.tagName === '#FRAGMENT') { this.children.push(...c.children); c.children = []; }
        else this.children.push(c);
        return c;
      },
      addEventListener(ev, fn) { (this.listeners[ev] || (this.listeners[ev] = [])).push(fn); },
      closest(sel) { return sel === '.slot-rm' && this.className === 'slot-rm' ? this : sel === 'a[href]' && this.tagName === 'A' ? this : sel.includes('button') && this.tagName === 'BUTTON' ? this : null; },
      getAttribute(k) { return this[k] || ''; },
      hasAttribute(k) { return Boolean(this[k]); }
    };
  }
  for (const id of ['selA', 'selB', 'slotsA', 'slotsB', 'valA', 'beliA', 'demA', 'valB', 'beliB', 'demB', 'verdictMain', 'verdictSub', 'capBadge', 'btnAddA', 'btnAddB', 'btnClearA', 'btnClearB']) {
    byId[id] = mkEl(id.startsWith('btn') ? 'button' : 'div');
    byId[id].id = id;
  }
  const presetBtn = mkEl('button'); presetBtn.dataset.preset = 'dough';
  const docListeners = Object.create(null);
  const doc = {
    documentElement: { lang: 'zh-CN' },
    getElementById: (id) => byId[id] || null,
    createElement: (t) => mkEl(t),
    createDocumentFragment: () => mkEl('#fragment'),
    querySelectorAll: (sel) => (sel === '[data-preset]' ? [presetBtn] : []),
    addEventListener: (ev, fn) => (docListeners[ev] || (docListeners[ev] = [])).push(fn)
  };

  const ctrl = calc.bindCalculator(doc);
  assert.ok(ctrl !== null);
  assert.equal(innerHtmlWrites, 0, 'Renderer must never touch innerHTML (XSS-safe)');
  assert.equal(byId.verdictSub.textContent, '215M vs 160M (-55M)');
  assert.ok(byId.capBadge.textContent.includes('线线果实'));

  // Trigger preset click
  presetBtn.listeners.click[0]();
  assert.deepEqual(ctrl.getState(), { sideA: ['dough'], sideB: ['trex', 'buddha'] });

  // Trigger clear & add & remove
  byId.btnClearA.listeners.click[0]();
  assert.deepEqual(ctrl.getState().sideA, []);
  byId.selA.value = 'kitsune';
  byId.btnAddA.listeners.click[0]();
  assert.deepEqual(ctrl.getState().sideA, ['kitsune']);

  // Trigger GA4 matrix tracker + idempotency
  const events = [];
  const win = { location: { pathname: '/blox-fruits-trade-calculator/zh/' }, gtag: (cmd, name, params) => events.push({ cmd, name, params }) };
  calc.bindMatrixGa(win, doc);
  calc.bindMatrixGa(win, doc); // idempotent second call must not duplicate listeners
  assert.equal(docListeners.click.length, 1);

  const link = mkEl('a'); link.href = 'https://acfun233333-boop.github.io/robux-tax-calculator/zh/'; link['data-matrix-link'] = '1'; link.textContent = 'Robux Calc';
  docListeners.click[0]({ target: link });
  assert.equal(events.length, 1);
  assert.equal(events[0].name, 'matrix_cross_click');
  assert.equal(events[0].params.target_site, 'robux-tax-calculator');
  assert.equal(events[0].params.site_slug, 'blox-fruits-trade-calculator');
});

test('SEO, Multi-Language HTML, Relative Paths, Ads & IndexNow Integrity Across All 11 Pages', () => {
  const expectedPages = [
    'index.html',
    'zh/index.html',
    'ja/index.html',
    'es/index.html',
    'pt/index.html',
    'blox-fruits-value-list.html',
    'kitsune-fruit-value-trade.html',
    'dragon-fruit-value-trade.html',
    'dough-fruit-value-trade.html',
    'perm-buddha-trade-value.html',
    'blox-fruits-40-percent-value-difference.html'
  ];

  for (const rel of expectedPages) {
    const full = path.join(ROOT, rel);
    assert.ok(fs.existsSync(full), `Missing preserved SEO page: ${rel}`);
    const html = fs.readFileSync(full, 'utf8');
    const isSubdir = rel.includes('/');

    // Strictly preserved SEO & monetization invariants
    assert.match(html, /<h1>[^<]+<\/h1>/, `Static H1 missing in ${rel}`);
    assert.ok(!html.includes('<h1>Loading'), `H1 must never be Loading... in ${rel}`);
    assert.ok(html.includes('bauval.org/22/58e7ec0127e7b1b1457c7a83a70e2176'), `Top ad missing in ${rel}`);
    assert.ok(html.includes('bauval.org/21/1bdbbdad6a2acc6546c24332c0c0223d'), `Mid ad missing in ${rel}`);
    assert.ok(html.includes('G-F8TZXJ3XPX'), `GA4 tag missing in ${rel}`);
    assert.ok(html.includes('data-matrix-family="1"'), `Cross-site links missing in ${rel}`);
    assert.ok(html.includes('<table>'), `Pre-rendered table missing in ${rel}`);

    // Deduplication verified: zero inline duplicated matrix blocks remain
    assert.ok(!html.includes('data-matrix-css="1"'), `Duplicated inline matrix CSS still in ${rel}`);
    assert.ok(!html.includes('data-matrix-ga="1"'), `Duplicated inline matrix GA still in ${rel}`);

    // Exact relative asset paths verified
    if (isSubdir) {
      assert.ok(html.includes('href="../style.css"'), `Missing ../style.css in ${rel}`);
      assert.ok(html.includes('src="../app.js"'), `Missing ../app.js in ${rel}`);
    } else {
      assert.ok(html.includes('href="style.css"'), `Missing style.css in ${rel}`);
      assert.ok(html.includes('src="app.js"'), `Missing app.js in ${rel}`);
    }
  }

  // IndexNow payload stays synced with sitemap.xml
  const payload = indexnow.buildPayload();
  assert.equal(payload.host, 'acfun233333-boop.github.io');
  assert.equal(payload.urlList.length, 11);
  assert.equal(new Set(payload.urlList).size, 11);
  assert.ok(fs.existsSync(path.join(ROOT, `${payload.key}.txt`)));
});
