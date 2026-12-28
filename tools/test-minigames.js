// Проверка правил мини-игр и дела Плифона: node tools/test-minigames.js
const fs = require('fs'), path = require('path'), assert = require('assert');
const h = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const root = {}; global.window = root; global.LANG = 'ru'; global.tx = a => a;
for (const id of ['mini-logic', 'game-logic']) (0, eval)(h.match(new RegExp('<script id="' + id + '">([\\s\\S]*?)</script>'))[1]);
const G = root.Game, M = root.MiniLogic, D = M.Dice, L = M.Leisure;
const near = (a, b, e, t) => assert(Math.abs(a - b) < e, `${t}: ${a.toFixed(4)} вместо ${b.toFixed(4)}`);
const ok = t => console.log('✓', t);

// Кости: шансы, сгорание, победа
[1, 2, 3].forEach(k => { const st = D.start(77 + k, 'merchant'); let b = 0; const N = 200000; for (let i = 0; i < N; i++) { st.over = null; st.me = st.foe = st.bank = 0; if (D.roll(st, k).burn) b++; } near(b / N, [1 / 6, 11 / 36, 91 / 216][k - 1], 0.005, 'сгорание на ' + k); near(D.burnChance(k), [1 / 6, 11 / 36, 91 / 216][k - 1], 1e-9, 'формула'); });
ok('шансы 1/6, 11/36, 91/216');
let burned = 0, exact = 0;
for (let i = 0; i < 20000; i++) {
  const st = D.start(i, 'monk'); st.turn = 'me'; st.me = 30; st.bank = 15; let r = D.roll(st, 3);
  if (r.burn) { burned++; assert(st.me === 30 && st.bank === 0 && st.turn === 'foe' && r.lost === 15); } else if (45 + r.sum >= 60) { assert.strictEqual(st.over, 'win'); if (45 + r.sum === 60) exact++; } else assert(!st.over && st.bank === 15 + r.sum && st.turn === 'me');
  const e = D.start(i, 'monk'); assert(!D.take(e), 'пустой банк забрать нельзя');
}
assert(burned && exact); ok('банк сгорает, счёт нет; победа ровно при 60; пустой банк не забрать');
for (const opp in M.CFG.dice.foes) {
  let w = 0, t = 0; const N = 20000;
  for (let i = 0; i < N; i++) { const st = D.start(i * 7919 + 1, opp); while (!st.over) { if (st.turn === 'me') { st.bank >= 20 || 60 - st.me <= 0 ? D.take(st) : D.roll(st, 3); } else { const k = D.foePlan(st); k ? D.roll(st, k) : D.take(st); } } if (st.over === 'win') w++; t += st.turns; }
  console.log('  ', opp, 'игрок побеждает', (w / N * 100).toFixed(1) + '%, ходов', (t / N).toFixed(1)); assert(w / N > 0.4 && w / N < 0.7);
}
// Партия после сохранения идёт так же
{ const a = D.start(5, 'noble'), b = JSON.parse(JSON.stringify(a)); for (let i = 0; i < 30 && !a.over; i++) { D.roll(a, 2); const c = JSON.parse(JSON.stringify(b)); D.roll(c, 2); Object.assign(b, c); assert.deepStrictEqual(a, b); } ok('перезагрузка не меняет броски'); }

// Морра
{
  const R = M.Morra, copy = x => JSON.parse(JSON.stringify(x)), seen = { me: 0, foe: 0, both: 0, none: 0 }, five = () => 1 + Math.floor(Math.random() * 5);
  for (const opp in M.CFG.morra.foes) for (let i = 0; i < 4000; i++) {
    const st = R.start(i * 31 + 7, opp); for (let k = 0; k < i % 9 && !st.over; k++) R.play(st, five(), 6); if (st.over) continue;
    const foe = R.foePick(copy(st)), a = five(), g = five(), n = copy(st), r = R.play(n, a, a + g), t = a + foe.fingers;
    assert(r.b === foe.fingers && r.sb === foe.sum, 'выбор соперника зависит от хода игрока'); assert(foe.sum > foe.fingers && foe.sum <= foe.fingers + 5);
    const me = a + g === t, he = foe.sum === t; assert.strictEqual(n.me - st.me, +(me && !he)); assert.strictEqual(n.foe - st.foe, +(he && !me)); seen[me ? he ? 'both' : 'me' : he ? 'foe' : 'none']++;
    const l = copy(st), x = R.play(l, null, null); assert(x.late && x.a >= 1 && x.a <= 5 && l.me === st.me); assert(R.play(copy(st), 4, null).a === 4); assert(n.log.length <= 6);
  }
  assert(Object.values(seen).every(Boolean)); ok('четыре исхода раунда, опоздание, соперник не видит выбор игрока');
  const guess = { soldier: l => l.w === 'me' ? 5 : five(), mercenary: l => { let g; do g = five(); while (g === l.b); return g; }, sailor: l => l.b % 5 + 1 };
  const rate = (opp, smart, fixed) => { let w = 0; const N = 12000; for (let i = 0; i < N; i++) { const st = R.start(i * 7919 + 1, opp); while (!st.over) { const l = st.log[st.log.length - 1], a = fixed || five(); R.play(st, a, a + (smart && l ? guess[opp](l) : five())); } if (st.over === 'win') w++; } return w / N; };
  for (const opp in guess) { const a = rate(opp), b = rate(opp, true), c = rate(opp, false, 3); console.log('  ', opp, 'наугад', (a * 100).toFixed(0) + '%, поняв привычку', (b * 100).toFixed(0) + '%, всегда показывая 3:', (c * 100).toFixed(0) + '%'); assert(a > 0.46 && a < 0.54 && b > 0.6 && b < 0.75 && c < 0.45); }
}

// Тавла
{
  const T = M.Tavli, set = (o) => Object.assign(T.start(1, 'captain'), { turn: 'me', roll: [1], left: [1] }, o), b = (o) => { const p = Array(25).fill(0); for (const k in o) p[k] = o[k]; return p; };
  const go = st => T.moves(st).map(m => m.from + '-' + m.to).sort().join(' ');
  let s = set({ left: [2, 5], pts: b({ 2: -2, 5: -1, 9: 1 }), hand: { me: 4, foe: 2 } }); assert.strictEqual(go(s), '0-5', 'вход: закрытый пункт и чужая одиночка');
  const m = T.move(s, 0, 5); assert(m.hit && s.hand.foe === 3 && s.pts[5] === 1); assert(T.back(s) && s.pts[5] === -1 && s.hand.foe === 2 && s.left.length === 2);
  s = set({ left: [3], pts: b({ 18: 1, 23: 4 }), hand: { me: 0, foe: 5 } }); assert.strictEqual(go(s), '18-21', 'снимать рано');
  s = set({ left: [2, 6], pts: b({ 19: 1, 23: 4 }), hand: { me: 0, foe: 5 } }); assert.strictEqual(go(s), '19-21 19-25 23-25'); T.move(s, 23, 25); assert.deepStrictEqual(s.left, [6], 'снимает меньшая кость'); assert(!T.done(s), 'кость нельзя пропустить');
  s = set({ left: [1], pts: b({ 24: 1 }), hand: { me: 0, foe: 5 }, off: { me: 4, foe: 0 } }); T.move(s, 24, 25); assert.strictEqual(s.over, 'win');
  s = set({ left: [1, 1], roll: [1, 1], pts: b({ 1: -2 }), hand: { me: 5, foe: 3 } }); assert(!T.moves(s).length && T.done(s) && s.turn === 'foe'); ok('тавла: вход, сбитие, закрытый пункт, снятие, обязательный ход, отмена');
  const men = (s, k) => s.hand[k] + s.off[k] + s.pts.reduce((a, x) => a + Math.max(0, x * T.sign(k)), 0);
  let turns = 0; const names = Object.keys(M.CFG.tavli.foes);
  const duel = (i, opp, noise, check) => { const st = T.start(i * 7919 + 1, opp); while (!st.over) { assert(st.turns < 500); T.roll(st); const plan = st.turn === 'me' ? T.plan(st, noise) : T.foePlan(st); for (const x of plan) { assert(T.move(st, x[0], x[1]), 'недопустимый ход'); if (check) assert(men(st, 'me') === 5 && men(st, 'foe') === 5); } if (!st.over) assert(T.done(st), 'остались ходы'); } turns += st.turns; return st.over === 'win'; };
  for (let i = 0; i < 1000; i++) duel(i, names[i % 3], 6, true); console.log('   1000 партий соперников, ходов в среднем', (turns / 1000).toFixed(0));
  const res = names.map(o => [0, 14].map(n => { let w = 0; for (let i = 0; i < 400; i++) w += duel(i + 5000, o, n); return w / 400; })); names.forEach((o, i) => console.log('  ', o, 'сильный игрок', (res[i][0] * 100).toFixed(0) + '%, новичок', (res[i][1] * 100).toFixed(0) + '%'));
  assert(res[0][0] > res[1][0] && res[1][0] > res[2][0]); ok('тавла: соперники разной силы ходят по правилам');
}

// Охота: погоня
{
  const H = M.Hunt, C = M.CFG.hunt, gaps = [];
  // Игрок, который нажимает за lead единиц пути до препятствия и промахивается с вероятностью miss
  const ride = (i, beast, miss, dist, sp) => { const st = H.start(i * 7919 + 1, beast); st.stage = 'chase'; st.dist = dist; const seen = new Set(); let n = 0; while (!st.end && n++ < 9000) { const o = st.obs.find(o => !o.done && !o.hit && o.x > st.x); if (o && !seen.has(o) && o.x - st.x < 62) { seen.add(o); if (Math.random() >= miss) H.press(st, o.k === 'branch' ? 'duck' : 'jump'); H.release(st); } H.step(st, (sp || 1) / 60); } assert(st.end); return st; };
  for (const b in C.beasts) for (let i = 0; i < 1000; i++) { const st = ride(i, b, 0, 100, i % 2 ? 1 : C.calm); assert(st.hits === 0 && st.end === 'near' && st.time > 34 && st.time < 45, 'погоня непроходима: ' + st.time); }
  for (let i = 0; i < 300; i++) { const st = H.start(i, 'deer'); st.x = 1e5; st.obs = []; st.next = st.x; H.grow(st); for (let k = 1; k < st.obs.length; k++) gaps.push((st.obs[k].x - st.obs[k - 1].x - st.obs[k - 1].w) / C.speed); }
  assert(Math.min(...gaps) >= C.gap[0] - 1e-9 && Math.max(...gaps) <= C.gap[1] + 1e-9); ok('погоня: 3000 забегов проходимы без ударов, 100 закрывается за 34–45 с');
  { const st = H.start(3, 'boar'); st.stage = 'chase'; let n = 0; while (!st.over && n++ < 9000) H.step(st, 1 / 60); assert(st.end === 'spent' && st.hits === 4 && st.over === 'lose'); }
  for (const b in C.beasts) console.log('  ', b, 'с 60 дошёл до выстрела, если промахов 0/10/20/30/40%:', [0, .1, .2, .3, .4].map(m => { let w = 0; for (let i = 0; i < 1500; i++) w += !!ride(i + 9000, b, m, 60).shot; return (w / 15).toFixed(0) + '%'; }).join(' '));
  // След: ровно одна верная тропа
  for (let i = 0; i < 1000; i++) { const st = H.start(i * 17 + 5, 'deer'); assert.strictEqual(st.forks.length, 3); st.forks.forEach(f => { const n = f.paths.map(p => { assert(p.length === 3 && new Set(p.map(x => x.s)).size === 3); return p.filter(x => x.fresh).length; }), top = Math.max(...n); assert(n[f.right] === top && n.filter(x => x === top).length === 1, 'верных троп не одна'); }); }
  for (let k = 0; k < 4; k++) { const st = H.start(k, 'hare'); assert(H.look(st) && !H.look(st)); for (let i = 0; i < 3; i++) { H.onward(st); assert.strictEqual(st.at, i); const r = st.forks[i].right; H.choose(st, i < k ? r : (r + 1) % 3); assert.strictEqual(H.choose(st, r), null); H.onward(st); } assert(st.stage === 'chase' && st.dist === [100, 80, 60, 40][k]); }
  ok('след: одна верная тропа на 3000 развилок, расстояние 100/80/60/40, присмотреться можно раз');
  // Выстрел: стрелок целится с упреждением и ошибается на err
  const shot = (i, b, far, lead, err) => { const st = H.start(i * 31 + 7, b); st.end = far ? 'far' : 'near'; H.beginShot(st); let n = 0, wait = 60; while (!st.over && n++ < 60 * 90) { const s = st.shot, t = H.target(st), T = far ? .8 : .4; H.point(st, t.x + (lead ? s.dir * s.v * C.beasts[b].run * (far ? C.shot.farRun : 1) * T : 0), t.y); if (!s.fly && --wait < 0) { H.point(st, s.ax + (Math.random() - .5) * 2 * err, s.ay + (Math.random() - .5) * err); H.shoot(st); wait = 50; } H.stepShot(st, 1 / 60); } assert(st.over && st.shot.arrows >= 0); return st.over === 'win'; };
  for (const b in C.beasts) console.log('  ', b, 'трофей: вблизи метко / средне / без упреждения; издалека так же:', [false, true].map(far => [[1, 12], [1, 30], [0, 12]].map(([l, e]) => { let w = 0; for (let i = 0; i < 600; i++) w += shot(i, b, far, l, e); return (w / 6).toFixed(0) + '%'; }).join(' ')).join(' | '));
}

// Лимиты и награды
const quiet = (sp, seed) => { const s = G.newGame(seed || 1, 'reality', false, sp || 'half'); s.queue = []; s.phase = 'actions'; return s; };
{
  const g2 = M.gameById('zatrikion'); g2.ready = true; M.ENGINES.zatrikion = D; 
  const s = quiet(), g0 = s.gold, u0 = s.unity; assert.strictEqual(L.why(s, 'dice', G), null); assert.strictEqual(L.why(s, 'morra', G), 'none', 'морра только для Константина');
  assert(L.start(s, 'dice', 'merchant', G)); assert.strictEqual(s.gold, g0 - 4); assert.strictEqual(L.why(s, 'zatrikion', G), 'busy');
  const t = s.t; G.endTurn(s); assert.strictEqual(s.t, t, 'ход нельзя закончить во время партии');
  assert.strictEqual(L.finish(s, 'gold', G), null); s.mini.state.over = 'win'; L.finish(s, 'gold', G); assert(s.gold === g0 + 4 && s.unity === u0 && s.mini === null);
  assert.strictEqual(L.why(s, 'dice', G), 'same'); assert(L.start(s, 'zatrikion', 'merchant', G)); s.mini.state.over = 'win'; L.finish(s, 'unity', G); assert(s.gold === g0 + 4 && s.unity === u0 + 2);
  assert.strictEqual(L.why(s, 'hunt', G), 'turn');
  s.t = 1; assert(L.start(s, 'dice', 'monk', G)); L.giveUp(s); L.finish(s, 'lost', G); assert.strictEqual(s.gold, g0); s.t = 2; assert.strictEqual(L.why(s, 'dice', G), 'spent');
  s.gold = 3; assert.strictEqual(L.why(s, 'zatrikion', G), 'gold'); assert(L.start(s, 'hunt', 'deer', G)); assert(s.gold === 3 && s.mini.stake === 0); s.mini.state.over = 'win'; const u1 = s.unity; L.finish(s, 'gold', G); assert(s.gold === 7 && s.unity === u1); s.t = 3; s.phase = 'events'; assert.strictEqual(L.why(s, 'hunt', G), 'event');
  g2.ready = false; delete M.ENGINES.zatrikion; ok('2 партии на игру, 2 за ход и в разные игры, ставка 4, награда +4 или +2');
}
{ const s = quiet(); s.t = 0; const h0 = s.history.length; L.start(s, 'dice', 'noble', G); s.mini.state.over = 'win'; L.finish(s, 'gold', G); G.endTurn(s); assert(s.history.length > h0); s.history.forEach(x => assert(!JSON.parse(x).mini)); const b = G.rewind(s, 0); assert(!b.leisure); ok('возврат в прошлое отменяет партию, незаконченная партия в снимок не попадает'); }

// Дело Плифона доступно всегда и на всех темпах
for (const sp of ['half', 'season', 'chronicle']) {
  let done = 0; const N = 150;
  for (let i = 0; i < N; i++) {
    const s = G.newGame(i * 7919 + 3, 'reality', false, sp); let g = 0;
    while (!/over|siege/.test(s.phase) && g++ < 900) {
      s.gold = Math.max(60, s.gold); s.threat = Math.min(60, s.threat); s.unity = Math.max(50, s.unity); s.lastResult = null;
      if (s.queue.length) { const id = s.queue[0]; assert(!G.eventById(id).quest || s.quest === id, 'Плифон пришёл случайно'); for (let k = 0; k < 4 && s.queue[0] === id; k++) G.resolveEvent(s, s.quest ? 0 : (i + k) % 3); continue; }
      const q = G.QUEST.find(q => G.questState(s, q.id) === 'open'); if (q) { assert(G.startQuest(s, q.id)); continue; }
      G.endTurn(s);
    }
    if (s.flags.pl1 && s.flags.pl2 && s.flags.pl3 && s.flags.argyro) done++;
  }
  assert.strictEqual(done, N); console.log('  ', sp, 'линия пройдена', done, 'из', N);
}
{ const s = quiet(); s.t = 2; const g = s.gold; G.startQuest(s, 'plethon'); G.leaveQuest(s); assert(s.phase === 'actions' && G.questState(s, 'plethon') === 'open'); G.startQuest(s, 'plethon'); G.resolveEvent(s, 2); assert.strictEqual(G.questState(s, 'plethon'), 'refused'); assert.strictEqual(G.questState(s, 'plethon2'), 'late');
  const z = quiet(); z.t = 10; z.used = { plethon: true, plethon2: true }; z.flags.pl1 = z.flags.pl2 = true; G.startQuest(z, 'plethon3'); G.resolveEvent(z, 1); assert.strictEqual(G.questState(z, 'plethon3'), 'wait'); z.t = 11; assert.strictEqual(G.questState(z, 'plethon3'), 'open'); z.t = 17; assert.strictEqual(G.questState(z, 'plethon3'), 'late'); ok('можно отложить, отказаться и опоздать'); }
{ const s = quiet(); s.flags.constantine = true; assert.strictEqual(L.why(s, 'dice', G), 'none'); assert(L.start(s, 'morra', 'sailor', G)); assert(s.mini.state.log); L.giveUp(s); L.finish(s, 'lost', G); assert.strictEqual(L.why(s, 'morra', G), 'same'); ok('Константину доступна морра, кости закрыты');
  const g0 = s.gold, u0 = s.unity; assert(L.start(s, 'tavli', 'captain', G)); assert(L.raise(s, G) && s.mini.stake === 8 && s.gold === g0 - 8); s.mini.state.over = 'win'; L.finish(s, 'unity', G); assert(s.gold === g0 && s.unity === u0 + 4);
  s.t++; s.gold = 6; L.start(s, 'tavli', 'captain', G); assert(!L.raise(s, G) && s.gold === 2 && s.mini.stake === 4); L.giveUp(s); L.finish(s, 'lost', G); assert.strictEqual(s.gold, 2); ok('удвоение: доплата сразу, награда вдвое больше, без золота недоступно'); }
console.log('Все проверки пройдены');
