/* Mini games: Flappy Owl + Catch My Hearts. Pasang setelah script.js */
(() => {
  // Pesan di Catch My Hearts, muncul tiap 20 poin lalu berulang. Silakan diganti.
  const NOTES = ['Nice catch ♡','Kamu keren, seriously','Jago juga kamu','Okay, you got all my hearts'];
  const W = 360, H = 480;

  document.head.insertAdjacentHTML('beforeend', `<style>
  #gmBtn{display:block;margin:18px auto;border:2px solid #fff1dc;border-radius:30px;padding:10px 18px;background:#7e1021;color:#fff1dc;font:700 14px Nunito,sans-serif;cursor:pointer;box-shadow:0 4px 12px #0004}
  #gm{position:fixed;inset:0;z-index:99990;display:none;align-items:center;justify-content:center;background:#2a0507b3}
  #gm.open{display:flex}
  #gm div{background:#ffedd6;border-radius:18px;padding:12px;text-align:center;width:min(94vw,390px,calc((100vh - 130px)*.75 + 24px))}
  #gm button{border:2px solid #7e1021;border-radius:20px;padding:6px 12px;margin:0 3px 8px;background:none;color:#7e1021;font:700 13px Nunito,sans-serif;cursor:pointer}
  #gm button.on{background:#7e1021;color:#fff1dc}
  #gm canvas{width:100%;display:block;border-radius:12px;touch-action:none;user-select:none}
  </style>`);
  document.body.insertAdjacentHTML('beforeend', `<div id="gm" role="dialog" aria-modal="true" aria-label="Mini games"><div>
    <button type="button" data-g="owl">Flappy Owl</button><button type="button" data-g="heart">Catch My Hearts</button><button type="button" data-g="x" aria-label="Close">×</button>
    <canvas width="${W}" height="${H}"></canvas>
  </div></div>`);

  // Tombol ada di halaman "Where It Started", tepat sebelum "One More Thing"
  const btn = document.createElement('button');
  btn.id = 'gmBtn'; btn.type = 'button'; btn.textContent = 'Bored? ♡';
  const next = document.querySelector('#p-started .nxt');
  if (next) next.before(btn); else (document.getElementById('p-started') || document.body).append(btn);

  const box = document.getElementById('gm'), cv = box.querySelector('canvas'), c = cv.getContext('2d');
  let game = 'owl', state = 'ready', score, lives, y, vy, items, basket = W/2, timer, note, noteT, sparks = [], raf, last = 0, overAt = 0;

  const best = v => {
    try {
      const k = 'best-' + game, b = Math.max(+localStorage.getItem(k) || 0, v);
      localStorage.setItem(k, b); return b;
    } catch { return v; }
  };
  function reset() { sparks=[]; state='ready'; score=0; lives=3; y=H/2; vy=0; items=[]; basket=W/2; timer=0; note=''; noteT=0; }
  function over() { state='over'; overAt=performance.now(); best(score); }
  function tap() {
    if (state === 'over') { if (performance.now() - overAt > 600) reset(); return; }
    state = 'play';
    if (game === 'owl') vy = -5.6;
  }

  function step(f) {
    timer -= f; noteT -= f;
    if (game === 'owl') {
      vy += .3*f; y += vy*f;
      if (timer <= 0) { items.push({x:W+30, gap:100 + Math.random()*(H-200)}); timer = 100; }
      for (const p of items) {
        p.x -= 2.3*f;
        if (Math.abs(p.x-90) < 42 && Math.abs(y-p.gap) > 62) over();
        if (!p.done && p.x < 60) { p.done = true; score++; }
      }
      if (y > H-14 || y < 0) over();
    } else {
      if (timer <= 0) { items.push({x:25 + Math.random()*(W-50), y:-20, bad:Math.random() < .25}); timer = Math.max(24, 52 - score); }
      for (const p of sparks) { p.x += p.vx*f; p.y += p.vy*f; p.a -= .035*f; }
      sparks = sparks.filter(p => p.a > 0);
      for (const p of items) {
        if (state !== 'play') break;
        p.y += (2.4 + Math.min(score,40)*.07)*f;
        if (!p.done && !p.bad && p.y > H-22) { p.done = true; if (--lives <= 0) over(); }
        if (!p.done && p.y > H-62 && p.y < H-30 && Math.abs(p.x-basket) < 44) {
          p.done = true;
          for (let i=0;i<8;i++) sparks.push({x:p.x, y:H-50, vx:Math.cos(i*.785)*2.2, vy:Math.sin(i*.785)*2.2-1, a:1, bad:p.bad});
          if (p.bad) lives--;
          else { score++; if (score % 20 === 0) { note = NOTES[(score/20 - 1) % NOTES.length]; noteT = 120; } }
          if (lives <= 0) over();
        }
      }
    }
    items = items.filter(p => !(game === 'heart' && p.done) && p.x > -40 && !(p.y > H+20));
  }

  const circle = (x,yy,r,col) => { c.fillStyle=col; c.beginPath(); c.arc(x,yy,r,0,7); c.fill(); };
  const text = (t,yy,s=18,col='#2a0507') => { c.fillStyle=col; c.font=`800 ${s}px Nunito,sans-serif`; c.textAlign='center'; c.fillText(t,W/2,yy,W-24); };
  function heart(x,yy,s,bad) {
    c.save(); c.translate(x,yy); c.scale(s,s); c.fillStyle = bad ? '#6f6668' : '#b01e35'; c.beginPath();
    c.moveTo(0,8); c.bezierCurveTo(-16,-2,-9,-15,0,-6); c.bezierCurveTo(9,-15,16,-2,0,8); c.fill();
    if (bad) { c.strokeStyle='#fff'; c.lineWidth=1.5; c.beginPath(); c.moveTo(0,-7); c.lineTo(-3,-1); c.lineTo(2,2); c.lineTo(0,8); c.stroke(); }
    c.restore();
  }
  const pill = (x,yy,w,h,r,col) => { c.fillStyle=col; c.beginPath(); c.roundRect(x,yy,w,h,r); c.fill(); };
  function drawHearts() {
    const now = performance.now()/1000;
    const sky = c.createLinearGradient(0,0,0,H);
    sky.addColorStop(0,'#f9d5d3'); sky.addColorStop(.55,'#fdeee0'); sky.addColorStop(1,'#fff8e9');
    c.fillStyle = sky; c.fillRect(0,0,W,H);
    // kerlip dan hati kecil di latar
    for (let i=0;i<22;i++) { c.globalAlpha = .35 + .35*Math.sin(now*2+i); circle((i*83)%W, (i*137)%(H-90), 1.5+i%3*.6, '#fff'); }
    c.globalAlpha = .18;
    for (let i=0;i<7;i++) heart((i*101+40)%W, H - ((now*14+i*90)%(H+30)), .8+i%3*.3);
    c.globalAlpha = 1;
    // renda di bagian bawah
    for (let x=0;x<=W;x+=24) circle(x,H,15,'#efb9b6');
    for (let x=12;x<=W;x+=24) circle(x,H+3,12,'#fff8e9');
    for (const p of items) {
      c.save(); c.translate(p.x,p.y); c.rotate(Math.sin(p.y/28)*.22);
      c.shadowColor='#7e102155'; c.shadowBlur=10; heart(0,0,1.55,p.bad); c.shadowBlur=0;
      if (!p.bad) circle(-6,-7,2.4,'#ffffffaa');
      c.restore();
    }
    // keranjang anyaman dengan pita
    c.strokeStyle='#8a5a3b'; c.lineWidth=5; c.beginPath(); c.arc(basket,H-48,30,Math.PI,0); c.stroke();
    c.fillStyle='#c08a5c'; c.beginPath(); c.moveTo(basket-40,H-48); c.lineTo(basket+40,H-48); c.lineTo(basket+29,H-16); c.quadraticCurveTo(basket,H-10,basket-29,H-16); c.fill();
    c.strokeStyle='#9a6840'; c.lineWidth=2; c.beginPath();
    for (let i=-24;i<=24;i+=12) { c.moveTo(basket+i*1.3,H-46); c.lineTo(basket+i,H-16); }
    c.moveTo(basket-35,H-33); c.lineTo(basket+35,H-33); c.stroke();
    pill(basket-43,H-53,86,9,5,'#e0b486');
    c.fillStyle='#9d2333'; c.beginPath();
    c.moveTo(basket,H-40); c.lineTo(basket-15,H-48); c.lineTo(basket-15,H-32); c.lineTo(basket,H-40); c.lineTo(basket+15,H-48); c.lineTo(basket+15,H-32); c.fill();
    circle(basket,H-40,4.5,'#7e1021');
    for (const p of sparks) { c.globalAlpha = Math.max(0,p.a); circle(p.x,p.y,3.5,p.bad ? '#6f6668' : '#d9536a'); }
    c.globalAlpha = 1;
    pill(10,10,92,32,16,'#ffffffcc');
    for (let i=0;i<3;i++) { c.globalAlpha = i < lives ? 1 : .2; heart(31+i*25,27,.95); }
    c.globalAlpha = 1;
    pill(W-84,10,74,32,16,'#7e1021');
    c.fillStyle='#fff1dc'; c.font='800 18px Nunito,sans-serif'; c.textAlign='center'; c.fillText('♥ '+score,W-47,32);
    if (noteT > 0 && state === 'play') { pill(30,64,W-60,38,19,'#ffffffe6'); text(note,89,16,'#7e1021'); }
    if (state !== 'play') {
      pill(34,H/2-92,W-68,156,22,'#fffaf2ee');
      c.strokeStyle='#d9808c'; c.lineWidth=2; c.setLineDash([6,5]); c.beginPath(); c.roundRect(42,H/2-84,W-84,140,17); c.stroke(); c.setLineDash([]);
    }
    if (state === 'ready') { text('Catch My Hearts',H/2-44,24,'#7e1021'); text('Geser keranjang, jangan ada yang lolos',H/2-10,14); text('Hindari hati yang retak ♡',H/2+18,14); }
    if (state === 'over') { text('Yah, hatinya habis',H/2-44,23,'#7e1021'); text(`Skor ${score} · Terbaik ${best(score)}`,H/2-6); text('Tap untuk main lagi',H/2+26,14); }
  }
  function draw() {
    c.fillStyle = '#fff8e9'; c.fillRect(0,0,W,H);
    if (game === 'heart') return drawHearts();
    if (game === 'owl') {
      c.fillStyle = '#84202f';
      for (const p of items) { c.fillRect(p.x-25,0,50,p.gap-76); c.fillRect(p.x-25,p.gap+76,50,H); }
      circle(90,y,17,'#8a5a3b'); circle(90,y+6,10,'#e8c9a0');
      for (const x of [83,97]) { circle(x,y-5,7,'#fff'); circle(x+1,y-5,3,'#2a0507'); }
      c.fillStyle='#e39b2d'; c.beginPath(); c.moveTo(86,y); c.lineTo(94,y); c.lineTo(90,y+7); c.fill();
    }
    text(score,48,34,'#7e1021');
    if (state === 'ready') { text(game === 'owl' ? 'Tap untuk terbang' : 'Geser keranjangnya', H/2-60); text(game === 'owl' ? 'Lewati celahnya' : 'Hindari hati yang retak', H/2-34,15); }
    if (state === 'over') { text('Yah, game over',H/2-30,28); text(`Skor ${score} · Terbaik ${best(score)}`,H/2+4); text('Tap untuk main lagi',H/2+34,15); }
  }
  function loop(t) {
    const f = Math.min((t - last)/16.7 || 1, 3); last = t;
    if (state === 'play') step(f);
    draw(); raf = requestAnimationFrame(loop);
  }

  function select(g) {
    game = g; reset();
    box.querySelectorAll('[data-g]').forEach(b => b.classList.toggle('on', b.dataset.g === g));
  }
  function close() { box.classList.remove('open'); cancelAnimationFrame(raf); }
  document.getElementById('gmBtn').onclick = () => { box.classList.add('open'); select(game); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); };
  box.querySelectorAll('[data-g]').forEach(b => b.onclick = () => b.dataset.g === 'x' ? close() : select(b.dataset.g));
  const move = e => { const r = cv.getBoundingClientRect(); basket = Math.max(38, Math.min(W-38, (e.clientX-r.left)*W/r.width)); };
  cv.addEventListener('pointerdown', e => { e.preventDefault(); cv.setPointerCapture(e.pointerId); move(e); tap(); });
  cv.addEventListener('pointermove', move);
  // supaya gerakan di game tidak ikut menggeser halaman web
  for (const ev of ['pointerdown','touchstart','touchmove','touchend','click']) box.addEventListener(ev, e => e.stopPropagation());
  addEventListener('keydown', e => {
    if (!box.classList.contains('open')) return;
    e.stopPropagation();
    if (e.key === 'Escape') return close();
    if (e.key === ' ') { e.preventDefault(); tap(); }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); if (state !== 'over') state='play'; basket = Math.max(38, Math.min(W-38, basket + (e.key === 'ArrowLeft' ? -28 : 28))); }
  }, true);
})();