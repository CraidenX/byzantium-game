// Проверка подсказок в мини-играх: node tools/test-hints.js
const fs = require('fs'), path = require('path'), assert = require('assert');
const h = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const root = {}; global.window = root; global.LANG = 'ru'; global.tx = a => a;
(0, eval)(h.match(/<script id="mini-logic">([\s\S]*?)<\/script>/)[1]);
const M = root.MiniLogic, D = M.Dice, H = M.Hunt, ok = t => console.log('✓', t);

// Подсказки: лимит по сопернику, повтор бесплатен, партия от них не меняется
{ const X = M.Hints, ids = { dice: ['merchant', 'noble', 'monk'], morra: ['soldier', 'mercenary', 'sailor'], tavli: ['innkeeper', 'courtier', 'captain'], hunt: ['hare', 'deer', 'boar'], zatrikion: ['page', 'envoy', 'astrologer'], polo: ['youths', 'guards', 'stratioti'] };
  for (const id in ids) ids[id].forEach((o, i) => { assert.strictEqual(X.max(id, o), [-1, 3, 0][i], id + o); const m = { id, opp: o }; let n = 0; for (let k = 0; k < 9; k++) if (X.use(m, 'k' + k)) { n++; assert(X.use(m, 'k' + k)); } assert.strictEqual(n, [9, 3, 0][i]); });
  const same = (st, f) => { const a = JSON.stringify(st), v = f(); assert.strictEqual(JSON.stringify(st), a, 'подсказка изменила партию'); return v; };
  const rate = (id, opp, N, me) => { let w = 0; for (let i = 0; i < N; i++) { const st = M.ENGINES[id].start(i * 7919 + 5, opp), m = { id, opp }; let g = 0; while (!st.over && g++ < 3000) me(st, m); if (st.over === 'win') w++; } return Math.round(w / N * 100); };
  const dice = hint => (st, m) => { if (st.turn === 'foe') { const k = D.foePlan(st); k ? D.roll(st, k) : D.take(st); return; } const k = hint && X.use(m, 'q' + st.turns + ':' + st.bank) ? same(st, () => X.dice(st)) : st.bank >= 12 ? 0 : 2; k ? D.roll(st, k) : D.take(st); };
  const mor = hint => (st, m) => { const a = 1 + Math.floor(Math.random() * 5); let c = [1, 2, 3, 4, 5]; if (hint && X.use(m, 'r' + st.rounds)) { c = same(st, () => X.morra(st)); assert.strictEqual(c.length, 3); assert(c.includes(M.Morra.foePick(X.copy(st)).fingers)); } M.Morra.play(st, a, a + c[Math.floor(Math.random() * c.length)]); };
  const T = M.Tavli, tav = hint => (st, m) => { if (!st.roll) { T.roll(st); return; } const mv = T.moves(st); if (!mv.length) { T.done(st); return; } if (st.turn === 'foe') { for (const s of T.foePlan(st)) T.move(st, s[0], s[1]); return; } if (hint && X.use(m, 't' + st.turns)) { const s = same(st, () => X.tavli(st)); assert(T.move(st, s[0], s[1])); } else { const r = mv[Math.floor(Math.random() * mv.length)]; T.move(st, r.from, r.to); } };
  for (const o of ids.dice) console.log('   кости', o, 'осторожный новичок', rate('dice', o, 3000, dice(0)), '% → с подсказками', rate('dice', o, 3000, dice(1)), '%');
  for (const o of ids.morra) console.log('   морра', o, 'наугад', rate('morra', o, 3000, mor(0)), '% →', rate('morra', o, 3000, mor(1)), '%');
  for (const o of ids.tavli) console.log('   тавла', o, 'случайные ходы', rate('tavli', o, 60, tav(0)), '% →', rate('tavli', o, 60, tav(1)), '%');
  { const Z = M.Zat, st = Z.start(5, 'page'); let n = 0, t0 = Date.now(), worst = 0; while (!st.over) { if (st.turn === 'me') { const a = Date.now(), s = same(st, () => X.zatrikion(st)); worst = Math.max(worst, Date.now() - a); assert(Z.move(st, s[0], s[1])); n++; } else { const s = Z.foePlan(st); Z.move(st, s[0], s[1]); } } console.log('   затрикион по подсказкам против пажа:', st.over, '; ходов', n, '; самая долгая подсказка', worst, 'мс'); }
  { const st = H.start(3, 'hare'); st.end = 'far'; H.beginShot(st); for (let i = 0; i < 200; i++) { const p = same(st, () => X.shot(st)); assert(p.x >= 34 && p.x <= 336); H.stepShot(st, 1 / 60); } }
  { const P = M.Polo; let w = 0; for (let i = 0; i < 40; i++) { const st = P.start(i * 31 + 1, 'youths'); let g = 0; while (!st.over && g++ < 20000) { const p = same(st, () => X.polo(st)), r = st.r[0]; P.steer(st, Math.atan2(p.y - r.y, p.x - r.x), 1); if (g % 20 === 0 && p.act) p.act === 'shoot' ? P.shoot(st) : p.act === 'dash' ? P.dash(st) : st.ball.own === 0 ? P.pass(st) : P.ask(st); P.step(st, 1 / 60); } if (st.over === 'win') w++; } console.log('   цыканион по подсказкам против юношей: побед', w, 'из 40'); assert(w > 15); }
  ok('подсказки: без ограничений, 3 или 0; ходы законные, партия не меняется'); }
