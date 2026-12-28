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

// Лимиты и награды
const quiet = (sp, seed) => { const s = G.newGame(seed || 1, 'reality', false, sp || 'half'); s.queue = []; s.phase = 'actions'; return s; };
{
  const g2 = M.gameById('zatrikion'); g2.ready = true; M.ENGINES.zatrikion = D; const g3 = M.gameById('hunt'); g3.ready = true; M.ENGINES.hunt = D;
  const s = quiet(), g0 = s.gold, u0 = s.unity; assert.strictEqual(L.why(s, 'dice', G), null); assert.strictEqual(L.why(s, 'morra', G), 'none');
  assert(L.start(s, 'dice', 'merchant', G)); assert.strictEqual(s.gold, g0 - 4); assert.strictEqual(L.why(s, 'zatrikion', G), 'busy');
  const t = s.t; G.endTurn(s); assert.strictEqual(s.t, t, 'ход нельзя закончить во время партии');
  assert.strictEqual(L.finish(s, 'gold', G), null); s.mini.state.over = 'win'; L.finish(s, 'gold', G); assert(s.gold === g0 + 4 && s.unity === u0 && s.mini === null);
  assert.strictEqual(L.why(s, 'dice', G), 'same'); assert(L.start(s, 'zatrikion', 'merchant', G)); s.mini.state.over = 'win'; L.finish(s, 'unity', G); assert(s.gold === g0 + 4 && s.unity === u0 + 2);
  assert.strictEqual(L.why(s, 'hunt', G), 'turn');
  s.t = 1; assert(L.start(s, 'dice', 'monk', G)); L.giveUp(s); L.finish(s, 'lost', G); assert.strictEqual(s.gold, g0); s.t = 2; assert.strictEqual(L.why(s, 'dice', G), 'spent');
  s.gold = 3; assert.strictEqual(L.why(s, 'hunt', G), 'gold'); s.phase = 'events'; assert.strictEqual(L.why(s, 'hunt', G), 'event');
  g2.ready = g3.ready = false; delete M.ENGINES.zatrikion; delete M.ENGINES.hunt; ok('2 партии на игру, 2 за ход и в разные игры, ставка 4, награда +4 или +2');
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
console.log('Все проверки пройдены');
