// Записывает темы игры в music/*.mp3 для телефонов (на компьютере музыка синтезируется вживую).
// Запускать после любых изменений в музыке: node tools/render-music.js [тема,тема]   Нужны playwright и ffmpeg.
// После перезаписи увеличьте номер ?v= у файлов в функции tape() в index.html.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process'), { chromium } = require('playwright');
const root = path.join(__dirname, '..'), s = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const code = s.slice(s.indexOf('var MOTIFS ='), s.indexOf("document.addEventListener('visibilitychange'"))
  .replace('  return {\n    gesture:', '  return {\n    length: function (n) { return THEMES[n].arr.reduce(function (a, _, i) { var q = compose(n, i); return a + q.beats * q.beat; }, 0); },\n    gesture:');
const all = 'varangian constantine ottomans mehmed festive march heroic peace liturgy morea siege drums'.split(' ');
const names = process.argv[2] ? process.argv[2].split(',') : all;
(async () => {
  const b = await chromium.launch();
  const one = async n => {
    const p = await b.newPage();
    const r = await p.evaluate(async ([code, n]) => {
      let fn = null, c = { createGain: null };
      const make = ctx => new Function('Sound', 'SETTINGS', 'S', 'view', 'G', 'PHONE', 'TRACKS', 'setInterval', 'setTimeout', 'clearInterval', code + ';return Music')(
        { context: () => ctx, bus: () => ctx.destination }, { volume: Math.pow(1 / 1.6, 1 / 1.7), music: true, track: n }, null, 'title', {}, false, {}, f => { fn = f; return 1; }, () => {}, () => {});
      const T = make(null).length(n) + 0.3, sr = 44100;
      c = new OfflineAudioContext(2, Math.ceil(sr * T), sr);
      const M = make(c); M.gesture(); M.sync();
      let err = null;
      for (let t = 0.1; t < T - 0.7; t += 0.2) c.suspend(t).then(() => { try { fn(); } catch (e) { err = err || e.stack; } c.resume(); });
      const B = await c.startRendering(), L = B.getChannelData(0), R = B.getChannelData(1), o = new Int16Array(B.length * 2); let pk = 0;
      for (let i = 0; i < B.length; i++) { const f = Math.min(1, (B.length - i) / (sr * 0.8)); pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i])); o[2 * i] = Math.max(-1, Math.min(1, L[i] * f)) * 32767; o[2 * i + 1] = Math.max(-1, Math.min(1, R[i] * f)) * 32767; }
      let bin = ''; const u = new Uint8Array(o.buffer); for (let i = 0; i < u.length; i += 32768) bin += String.fromCharCode.apply(null, u.subarray(i, i + 32768));
      return { T, pk, err, d: btoa(bin) };
    }, [code, n]);
    if (r.err) throw new Error(n + ': ' + r.err);
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 's16le', '-ar', '44100', '-ac', '2', '-i', '-', '-codec:a', 'libmp3lame', '-b:a', '96k', path.join(root, 'music', n + '.mp3')], { input: Buffer.from(r.d, 'base64') });
    console.log(n, r.T.toFixed(0) + ' c', 'пик ' + r.pk.toFixed(2)); await p.close();
  };
  const q = names.slice(); await Promise.all([1, 2, 3].map(async () => { while (q.length) await one(q.shift()); }));
  await b.close();
})();
