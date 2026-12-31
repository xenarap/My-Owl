const $ = id => document.getElementById(id);
document.querySelectorAll('.modal').forEach(m => document.body.appendChild(m)); // supaya backdrop menutup seluruh layar
const pages = [...document.querySelectorAll('.page')];
let cur = 0, busy = false;
let openFirstJournal = () => {};
const done = new Set();

/* ---------- REVISI 16: lyric-style scroll reveal for long-form prose ---------- */
function prepareLongProse(page){
  page._proseObserver?.disconnect();
  // Select every actual paragraph in the letter text blocks, including
  // user-added plain paragraphs. Avoid interfering with the printed
  // receipt, journal page turns, song cards, and short UI instructions.
  page._scrollProse=[...page.querySelectorAll('p,blockquote')].filter(el=>{
    if(el.closest('.modal,.receipt,.song,.journal-wrap,.signoff'))return false;
    return !!el.closest('[data-text]') || (el.textContent.trim().length>=85 && !el.matches('.sub,.pz-msg,.maze-ok'));
  });
  page._scrollProse.forEach(el=>{
    el.classList.add('r15-prose');
    el.classList.remove('r15-revealed');
    el.style.removeProperty('--r16-prose-delay');
    el.style.transitionDelay='';
  });
}
function revealLongProse(page){
  page._proseObserver?.disconnect();
  const items=page._scrollProse||[];
  if(!items.length)return;
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){
    items.forEach(el=>el.classList.add('r15-revealed'));return;
  }
  // Pixel-based margin, not a minimum fraction of a long paragraph:
  // even a paragraph taller than a phone viewport reveals immediately.
  const io=new IntersectionObserver(entries=>{
    let k=0;
    entries.forEach(entry=>{
      if(!entry.isIntersecting)return;
      // Like the receipt lyrics: a soft fade and a short, rolling delay
      // for paragraphs entering together. Cap the stagger so fast scrolling
      // never needs to wait for a long animation queue.
      entry.target.style.setProperty('--r16-prose-delay', `${Math.min(k++,4)*135}ms`);
      entry.target.classList.add('r15-revealed');
      io.unobserve(entry.target);
    });
  },{threshold:0,rootMargin:'0px 0px -24px 0px'});
  page._proseObserver=io;
  // Let the hidden state paint before revealing the first visible paragraphs.
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    if(page._proseObserver!==io || !page.classList.contains('on') || page.classList.contains('leave'))return;
    items.forEach(el=>{if(!el.classList.contains('r15-revealed'))io.observe(el)});
  }));
}

/* ---------- scroll reveal ---------- */
function reveal(page) {
  const nxt = page.querySelector('.nxt');
  const lyrics=page.id==='p-lyrics';
  const letters=page.id==='p-letters';
  if(!page._scrollProse)prepareLongProse(page);
  const longForm=!!page._scrollProse.length;
  const initialLyricsRevealAt=lyrics?performance.now()+260:0;
  page._revealObserver?.disconnect();
  const io = new IntersectionObserver(entries => {
    let k = 0;
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      const el = e.target;
      const receiptText=lyrics&&!!el.closest('.receipt');
      const step=receiptText?135:el.classList.contains('slip')?55:75;
      // A stationery sheet enters immediately. Its prose is observed
      // separately, with a short lyric-style stagger.
      const letterSheet=letters&&el.matches('.stack>.v14-frame');
      const delay=letterSheet?0:(receiptText?Math.max(0,initialLyricsRevealAt-performance.now()):0)+Math.min(k++,receiptText?6:5)*step;
      el.style.transitionDelay = `${delay}ms`;
      el.classList.add('on');
      io.unobserve(el);
      // hapus delay setelah selesai supaya hover/transisi lain di elemen ini tidak ikut telat
      setTimeout(() => { el.style.transitionDelay = ''; }, delay + 1300);
    });
  }, (letters||longForm)?{threshold:0,rootMargin:'0px 0px -24px 0px'}:{threshold:0.12});
  page._revealObserver=io;
  page.querySelectorAll('.rv:not(.on),.slip:not(.on)').forEach(el => {
    if(el.classList.contains('r15-prose'))return;
    if(letters&&el.closest('.v14-frame')&&!el.matches('.stack>.v14-frame'))return;
    io.observe(el);
  });
  revealLongProse(page);
  page.querySelectorAll('.receipt').forEach(r => setTimeout(() => { if(page.classList.contains('on')) r.classList.add('on'); }, 100));
  const locked = page.hasAttribute('data-lock') && !done.has(pages.indexOf(page));
  if (nxt && !locked) nxt.classList.add('on');
}

/* Responsive, deterministic scrapbook collage.  Card sizes are measured
   after the chosen width is applied, so font loading and wrapping cannot
   cause one note to cover the text of another. */
function layoutSlips() {
  const stack = document.querySelector('#p-things.on .slips');
  if (!stack) return;
  const w = stack.clientWidth;
  if (!w) return;
  const cols = w >= 720 ? 3 : w >= 450 ? 2 : 1;
  const cards = [...stack.querySelectorAll('.slip')];
  const edge = cols === 1 ? 5 : 8;
  const colWidth = (w - edge * 2) / cols;
  const offsets = cols === 3 ? [0,12,5] : cols === 2 ? [0,10] : [0];
  const y = offsets.map(v=>v+5);
  stack.classList.add('is-masonry');
  const main = cards.slice(0,-2), tail=cards.slice(-2);
  const placed=[];
  main.forEach((card,i)=>{
    const col = i % cols;
    const stagger = cols === 1 ? (i%3-1)*1.25 : [0,-3,2,3,-2][i%5];
    const width = Math.min(colWidth-(cols===1?6:5) + (i%4-1)*1.2, w-edge*2);
    const x = edge + col*colWidth + stagger + (colWidth-width)/2;
    card.style.setProperty('--mw',width.toFixed(2)+'px');
    card.style.setProperty('--mx',x.toFixed(2)+'px');
    card.style.setProperty('--my',y[col].toFixed(2)+'px');
    const height = card.offsetHeight;
    placed.push({x,width,bottom:y[col]+height});
    y[col] += height + (cols===1 ? 5 : [0,3,-2,4,1][i%5]);
  });
  const tailWidth = Math.min(colWidth-5, w-edge*2);
  const tailGap = cols===1 ? 3 : 8;
  const paired = cols>1;
  const firstX=(w-(paired?2*tailWidth+tailGap:tailWidth))/2;
  let endBottom=0;
  tail.forEach((card,i)=>{
    // Keep positions 1–48 byte-for-byte equivalent; only relocate the last two.
    // Desktop: 49 under the right column, 50 centered under column 2.
    // Two-column and phone layouts follow the available width.
    const x=cols===3 ? (i===0 ? edge+2*colWidth+(colWidth-tailWidth)/2 : (w-tailWidth)/2)
      : cols===2 ? (i===0 ? edge+colWidth+(colWidth-tailWidth)/2 : (w-tailWidth)/2)
      : (w-tailWidth)/2;
    // Each centered tail card nestles against only the preceding cards that
    // actually cross its horizontal footprint. No full-width empty row.
    const overlaps=placed.filter(r=>r.x+r.width>x+1 && r.x<x+tailWidth-1);
    const top=Math.max(5,...overlaps.map(r=>r.bottom),...(i===1&&cols===1?[endBottom]:[]))+5;
    card.style.setProperty('--mw',tailWidth.toFixed(2)+'px');
    card.style.setProperty('--mx',x.toFixed(2)+'px');
    card.style.setProperty('--my',top.toFixed(2)+'px');
    const bottom=top+card.offsetHeight;
    placed.push({x,width:tailWidth,bottom});
    endBottom=Math.max(endBottom,bottom);
  });
  stack.style.height=(Math.ceil(Math.max(endBottom,...placed.map(r=>r.bottom)))+10)+'px';
}
let slipFrame=0;
function scheduleSlips(){
  if(slipFrame)cancelAnimationFrame(slipFrame);
  slipFrame=requestAnimationFrame(()=>{slipFrame=0;layoutSlips()});
}
window.addEventListener('resize',scheduleSlips,{passive:true});
if(document.fonts)document.fonts.ready.then(scheduleSlips);

/* ---------- navigation ---------- */
const isGate = p => !!p.querySelector('.gate');
function go(i) {
  if (i < 0 || i >= pages.length || busy) return;
  if (isGate(pages[i]) && done.has(i)) i += i > cur ? 1 : -1;
  const need = pages.findIndex((p, k) => p.hasAttribute('data-lock') && !done.has(k));
  if (need !== -1 && i > need) return;
  busy = true;
  const old = pages[cur];
  const opening = cur===0 && i===1;
  const direct=old.id==='p-newyear'&&pages[i].id==='p-birthday-message';
  if(opening)old.classList.add('opening-overlay');
  else{
    if(direct)old.classList.add('direct-leave');
    old.classList.add('leave');
  }
  setTimeout(() => {
    if(!opening){old._revealObserver?.disconnect();old._proseObserver?.disconnect();old.classList.remove('on','leave','opening-arrival','direct-leave','direct-arrival');if(old.id==='p-lyrics')old.querySelector('.receipt')?.classList.remove('on');}
    cur = i;
    const p = pages[i];
    // Persist this class for the entire visit. Removing the opening overlay
    // must NOT re-enable a second page entrance animation.
    p.classList.toggle('opening-arrival',opening);
    p.classList.toggle('direct-arrival',direct);
    if(p.id==='p-letters'){
      p._revealObserver?.disconnect();
      p.querySelectorAll('.stack>.v14-frame.rv').forEach(el=>{
        el.classList.remove('on');el.style.transitionDelay='';
      });
    }
    if(p.id==='p-lyrics'){
      p._revealObserver?.disconnect();
      p.querySelectorAll('.receipt .rv.on').forEach(el=>{
        el.classList.remove('on');el.style.transitionDelay='';
      });
    }
    if(direct)p.querySelector('.v14-frame-02')?.classList.add('on');
    if(opening){
      p._revealObserver?.disconnect();
      p.querySelectorAll('.rv.on').forEach(el=>{
        el.classList.remove('on');el.style.transitionDelay='';
      });
    }
    prepareLongProse(p);
    p.classList.add('on');
    document.body.classList.toggle('night', p.hasAttribute('data-night'));
    document.body.classList.toggle('intro-page',i===0);
    if(i===0) resetOpening();
    document.body.classList.remove('has-scrolled');
    window.scrollTo(0, 0);
    if(p.id==='p-things') layoutSlips();
    if(p.id==='p-thanks')openFirstJournal();
    if(opening){
      // First fade to the cream background, then let the paper rise once.
      requestAnimationFrame(()=>requestAnimationFrame(()=>{
        old.classList.add('overlay-fade');
        setTimeout(()=>{
          if(!p.classList.contains('on'))return;
          p.querySelector('.v14-frame-01')?.classList.add('on');
          reveal(p);
        },390);
        setTimeout(()=>{
          old.classList.remove('on','opening-overlay','overlay-fade');
          busy=false;
        },820);
      }));
    }else{reveal(p);busy=false;}
  }, opening?0:direct?180:380);
}
pages.forEach((page, i) => {
  if (i === 0 || page.hasAttribute('data-custom')) return;
  const nav = document.createElement('div');
  nav.className = 'nav';
  const back = document.createElement('button');
  back.className = 'btn ghost'; back.type = 'button'; back.textContent = 'Back';
  back.addEventListener('click', () => go(i - 1));
  nav.appendChild(back);
  const next = page.querySelector('.nxt');
  if (next) nav.appendChild(next);
  page.appendChild(nav);
});
document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => go(cur + 1)));

const updateAwning=()=>document.body.classList.toggle('has-scrolled',window.scrollY>18);
window.addEventListener('scroll',updateAwning,{passive:true});
updateAwning();

/* ---------- ambient: kelopak biru + hati maroon + bintang ---------- */
const stars = $('stars');
for (let i = 0; i < 46; i++) {
  const s = document.createElement('i');
  s.style.cssText = `left:${Math.random() * 100}%;top:${Math.random() * 100}%;animation-delay:${Math.random() * 3}s;transform:scale(${0.6 + Math.random()})`;
  stars.appendChild(s);
}
function petal() {
  if (document.hidden || cur === 0 || document.body.classList.contains('closing') || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const p=document.createElement('span');
  const pick=Math.random(), heart=pick<.38, rose=pick>=.38&&pick<.85;
  p.className='petal'+(heart?' h':rose?' rose':'');
  if(heart){p.textContent='♥';p.style.fontSize=(13+Math.random()*11)+'px';}
  else {const size=12+Math.random()*9;p.style.width=size+'px';p.style.height=(size*(rose?1.16:1.32))+'px';}
  const duration=9+Math.random()*5;
  p.style.left=(3+Math.random()*94)+'%';
  p.style.animationDuration=duration+'s';
  p.style.setProperty('--drift',(28+Math.random()*80)*(Math.random()<.5?-1:1)+'px');
  p.style.setProperty('--spin',(Math.random()-.5)*270+'deg');
  document.body.appendChild(p);
  setTimeout(()=>p.remove(),(duration+.2)*1000);
}
setInterval(petal,1250);

/* Local photos are decoded before the loop moves. A failed image cannot
   freeze a whole strip; the original frames retain their dimensions. */
document.querySelectorAll('.marq,.hang-row').forEach(row=>{
  const images=[...row.querySelectorAll('img')];
  const wait=images.map(img=>{
    if(typeof img.decode==='function')return img.decode().catch(()=>{});
    if(img.complete)return Promise.resolve();
    return new Promise(resolve=>{img.addEventListener('load',resolve,{once:true});img.addEventListener('error',resolve,{once:true});});
  });
  Promise.all(wait).then(()=>row.classList.add('photos-ready'));
});
document.addEventListener('pointerdown', e => {
  const s = e.target.closest && e.target.closest('.shine');
  if (!s) return;
  s.classList.remove('tap'); s.getBoundingClientRect(); s.classList.add('tap');
  setTimeout(() => s.classList.remove('tap'), 1000);
});

/* ---------- music player (5 lagu) ---------- */
const audio = $('bgMusic'), player = $('musicPlayer'), toggle = $('musicToggle'), seek = $('seek'), trackName = $('trackName');
const tracks = [
  { name: 'Dewi — Alexa', src: 'audio/dewi.mp3' },
  { name: 'Still — KAROL G & Bruno Mars', src: 'audio/still.mp3' },
  { name: 'About You — The 1975', src: 'audio/about-you.mp3' },
  { name: 'Never Change — Nathaniel Rivan', src: 'audio/never-change.mp3' },
  { name: 'Love — wave to earth', src: 'audio/love.mp3' }
];
let ti = 0, started = false, seeking = false;
const fmt = s => isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00';
function setPlaying(on) { toggle.textContent = on ? '❚❚' : '▶'; player.classList.toggle('playing', on); }
function load(i, play = true) {
  ti = (i + tracks.length) % tracks.length;
  audio.src = tracks[ti].src;
  trackName.textContent = tracks[ti].name;
  try { audio.currentTime = 0; } catch (_) {}
  seek.value = 0; seek.style.setProperty('--p', '0%'); $('tCur').textContent = '0:00'; $('tDur').textContent = '0:00';
  audio.load();
  if (play) audio.play().then(() => { started = true; setPlaying(true); }).catch(() => setPlaying(false));
}
audio.volume = 0.6;
audio.addEventListener('error', () => setPlaying(false));
audio.addEventListener('playing',()=>{started=true;setPlaying(true);});
audio.addEventListener('pause',()=>setPlaying(false));
audio.addEventListener('loadedmetadata', () => { $('tDur').textContent = fmt(audio.duration); });
audio.addEventListener('timeupdate', () => {
  if (!audio.duration || seeking) return;
  const p = audio.currentTime / audio.duration * 100;
  seek.value = p; seek.style.setProperty('--p', p + '%');
  $('tCur').textContent = fmt(audio.currentTime);
});
seek.addEventListener('input', () => {
  seeking = true;
  seek.style.setProperty('--p', seek.value + '%');
  if (audio.duration) { audio.currentTime = seek.value / 100 * audio.duration; $('tCur').textContent = fmt(audio.currentTime); }
  clearTimeout(seek._t); seek._t = setTimeout(() => seeking = false, 150);
});
audio.addEventListener('ended', () => {
  if (ti < tracks.length - 1) load(ti + 1, true);
  else { load(0, false); setPlaying(false); }
});
toggle.addEventListener('click', () => {
  if (!started) return load(ti, true);
  if (audio.paused) audio.play().then(() => setPlaying(true)).catch(() => setPlaying(false)); else { audio.pause(); setPlaying(false); }
});
$('nextTrack').addEventListener('click', () => load(ti + 1, true));
$('prevTrack').addEventListener('click', () => { if (audio.currentTime > 3) audio.currentTime = 0; else load(ti - 1, true); });
document.querySelectorAll('.song').forEach(l => l.addEventListener('click', () => { audio.pause(); setPlaying(false); }));

/* ---------- opening: video + amplop ---------- */
const env = $('envelope');
const bgv = $('bgVideo');
if (bgv) {
  bgv.muted = true;
  bgv.addEventListener('playing', () => bgv.classList.add('ok'));
  const src = bgv.querySelector('source'); if (src) src.addEventListener('error', () => bgv.remove());
  bgv.play().catch(() => {});
}
$('readLetter').addEventListener('click', () => {
  if ($('readLetter').disabled) return;
  $('readLetter').disabled = true;
  $('moreTime').disabled = true;
  $('openContent').classList.add('opening');
  const wrap=$('envWrap');
  const live=window.getComputedStyle(wrap).transform;
  wrap.style.setProperty('--env-start',live==='none'?'translateY(0)':live);
  wrap.classList.add('opening');
  load(0, true);
  player.classList.add('visible');
  env.classList.add('crack');
  setTimeout(() => env.classList.add('open'), 430);
  setTimeout(() => {env.classList.add('fly');wrap.classList.add('out');$('openContent').classList.add('out');}, 2800);
  setTimeout(() => go(1), 4650);
});
$('moreTime').addEventListener('click', () => {
  if ($('moreTime').disabled) return;
  $('timeModal').classList.add('open');
  $('timeModal').setAttribute('aria-hidden','false');
});
function resetOpening() {
  env.classList.remove('crack', 'open', 'fly', 'shy');
  $('envWrap').classList.remove('out','opening'); $('openContent').classList.remove('out','opening');
  $('readLetter').disabled = false;
  $('moreTime').disabled = false;
}

/* modals */
function modal(id, openers) {
  const m = $(id); if (!m) return;
  const open = () => { m.classList.add('open'); m.setAttribute('aria-hidden','false'); };
  const close = () => { m.classList.remove('open'); m.setAttribute('aria-hidden','true'); };
  openers.forEach(o => $(o) && $(o).addEventListener('click', open));
  m.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', close));
  m.addEventListener('click', e => { if (e.target === m) close(); });
  document.addEventListener('keydown', e => { if (e.key==='Escape' && m.classList.contains('open')) close(); });
}
modal('timeModal', []); modal('driveModal', ['seeAll']);
// Drive links can be filled in directly in index.html before publishing.
document.querySelectorAll('#driveModal .modal-btns a').forEach(link=>{
  link.addEventListener('click',e=>{
    if(!/\/(PHOTO|VIDEO)_FOLDER_ID$/.test(link.getAttribute('href')||'')) return;
    e.preventDefault();
    const status=document.querySelector('#driveModal .drive-status');
    if(status){status.hidden=false;status.textContent='This folder link will be added soon.'}
  });
});


/* ---------- gift + cake ---------- */
const cakeStage = $('cakeStage');
$('openCake').addEventListener('click', () => {
  if (cakeStage.classList.contains('opened')) return;
  // Pick up the box exactly where its subtle idle motion left it.
  const artwork=cakeStage.querySelector('.gift');
  if(artwork&&window.getComputedStyle) {
    const transform=window.getComputedStyle(artwork).transform;
    artwork.style.setProperty('--gift-click-transform',transform==='none'?'translateY(0)':transform);
  }
  cakeStage.classList.add('opened');
  $('openCake').disabled = true;
  $('openCake').setAttribute('aria-expanded','true');
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c=$('confetti'), cols=['#9f2634','#d8b77b','#9ebec8','#fff1d9','#c56d73'];
  setTimeout(()=>{
    const span=Math.min(cakeStage.getBoundingClientRect().width*.44,180);
    for(let i=0;i<30;i++){
      const d=document.createElement('i'), angle=(i/29)*Math.PI + .1;
      const side=Math.cos(angle), spread=.45+Math.random()*.5;
      d.className=i%5===0?'gift-spark':i%3===0?'gift-dot':'gift-paper';
      d.style.cssText=`--c:${cols[i%cols.length]};--x:${side*span*spread}px;--y:${65+Math.random()*100}px;--rise:${-Math.sin(angle)*(span*.75+25)-14}px;--r:${side*(170+Math.random()*130)}deg;animation-delay:${Math.random()*.25}s`;
      c.appendChild(d);
    }
    setTimeout(()=>c.replaceChildren(),2900);
  },5700);
});

/* ---------- bottle notes ---------- */
const notes = [...$('littleNotesData').content.querySelectorAll('p')].map(p=>p.textContent.trim()).filter(Boolean);
const diePalette = [
  [
    "#F5A0C4",
    "#AC557C",
    "#FFCBE1"
  ],
  [
    "#CFF295",
    "#648B38",
    "#DBF0BA"
  ],
  [
    "#A4D1F2",
    "#426F96",
    "#D0E6F7"
  ],
  [
    "#D3B6F0",
    "#79539F",
    "#E5D8F2"
  ],
  [
    "#FFEB7A",
    "#8D6B26",
    "#FAF2A8"
  ],
  [
    "#FFC58A",
    "#A66332",
    "#FFDAB5"
  ]
];
let ni = 0;
$('noteCount').textContent = `0 / ${notes.length} opened`;
const shakeBtn = $('shakeBtn'), bwrap = $('bwrap'), die = $('dieOut'), noteModal = $('noteModal'), dieShadow=$('dieShadow');
const restart = el => { el.getBoundingClientRect(); };
const noteCard = noteModal.querySelector('.note-pop');
function closeNote() {
  if (!noteModal.classList.contains('open')) return;
  noteModal.classList.remove('open');
  die.classList.remove('pop'); dieShadow.classList.remove('land');
  if (ni < notes.length) shakeBtn.disabled = false;
  else { shakeBtn.textContent = 'All notes opened ♡'; shakeBtn.disabled = true; }
}
$('noteOk').addEventListener('click', closeNote);
$('noteX').addEventListener('click', closeNote);
noteModal.addEventListener('click', e => { if (e.target === noteModal) closeNote(); });
shakeBtn.addEventListener('click', () => {
  if (ni >= notes.length || shakeBtn.disabled) return;
  const [light,dark,paper] = diePalette[ni % diePalette.length];
  die.style.setProperty('--die-light',light); die.style.setProperty('--die-dark',dark);
  noteCard.style.setProperty('--note-color',dark); noteCard.style.setProperty('--note-paper',paper);
  die.dataset.face = String(1 + (ni % 6));
  const orientation=[[0,0],[0,-90],[-90,0],[90,0],[0,90],[0,180]][ni%6];
  die.style.setProperty('--end-x',orientation[0]+'deg'); die.style.setProperty('--end-y',orientation[1]+'deg');
  shakeBtn.disabled = true;
  die.classList.remove('pop');dieShadow.classList.remove('land');
  bwrap.classList.remove('shake'); restart(bwrap); bwrap.classList.add('shake');
  if (ni === 0) setTimeout(() => bwrap.classList.add('uncork'), 350);
  setTimeout(() => {
    bwrap.classList.remove('shake');
    restart(die); die.classList.add('pop');dieShadow.classList.add('land');
  }, 760);
  setTimeout(() => {
    $('noteNo').textContent = `note ${ni + 1} of ${notes.length}`;
    $('noteText').textContent = notes[ni];
    ni++;
    $('noteCount').textContent = `${ni} / ${notes.length} opened`;
    noteModal.classList.add('open');
    if (ni === notes.length) shakeBtn.textContent = 'All notes opened ♡';
  }, 2240);
});

/* ---------- gerbang kode (dua gerbang) ---------- */
document.querySelectorAll('.gate').forEach(g => {
  const page = g.closest('.page'), inp = g.querySelector('.codeinp'), err = g.querySelector('.code-error');
  const tryUnlock = () => {
    if (inp.value.trim() === g.dataset.code) {
      done.add(pages.indexOf(page));
      g.classList.add('ok'); err.textContent = '';
      setTimeout(() => go(pages.indexOf(page) + 1), 1300);
    } else {
      g.classList.remove('bad'); restart(g); g.classList.add('bad');
      err.textContent = 'Oops, try again!';
      inp.value = ''; inp.focus();
    }
  };
  g.querySelector('.unlock').addEventListener('click', tryUnlock);
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') tryUnlock(); });
});

/* ---------- hati & hujan cinta ---------- */
function burst(n = 26, src) {
  const r = (src || document.body).getBoundingClientRect();
  for (let i = 0; i < n; i++) {
    const h = document.createElement('span');
    h.className = 'fh'; h.textContent = Math.random() > .3 ? '♥' : '♡';
    h.style.cssText = `left:${r.left + r.width * (.2 + Math.random() * .6)}px;top:${Math.min(r.top + r.height * .5, innerHeight * .8)}px;font-size:${14 + Math.random() * 26}px;--x:${(Math.random() - .5) * 220}px;--r:${(Math.random() - .5) * 90}deg;animation-delay:${Math.random() * .6}s`;
    document.body.appendChild(h); setTimeout(() => h.remove(), 3600);
  }
}
function loveRain(box, ms) {
  const t0 = Date.now();
  const iv = setInterval(() => {
    if (Date.now() - t0 > ms) return clearInterval(iv);
    const h = document.createElement('span');
    h.className = 'rain'; h.textContent = Math.random() > .25 ? '♥' : '♡';
    h.style.cssText = `left:${Math.random() * 100}%;top:0;font-size:${14 + Math.random() * 22}px;--h:${box.clientHeight}px;--r:${(Math.random() - .5) * 120}deg;animation-duration:${3 + Math.random() * 2.5}s`;
    box.appendChild(h); setTimeout(() => h.remove(), 6000);
  }, 86);
}

/* ---------- Just In Case: seven interactive journal spreads ---------- */
const journalCover=$('journalCover');
if(journalCover){
  const spreads=[...journalCover.querySelectorAll('[data-spread]')];
  const prev=$('journalPrev'),next=$('journalNext'),count=$('journalCount'),turn=$('journalTurn'),stationary=$('journalStatic');
  const front=turn.querySelector('.turn-front'),back=turn.querySelector('.turn-back');
  const endBase=$('journalEndBase'),endInside=$('journalEndInside');
  const startBase=$('journalStartBase'),startInside=$('journalStartInside');
  let active=0,turning=false,swipe=null,closed=false,firstOpened=false,firstQueued=false;
  const prepareStart=()=>{
    const first=spreads[0],mobileCopy=first.cloneNode(true);
    mobileCopy.hidden=false;mobileCopy.classList.add('journal-start-mobile-spread');
    const right=first.querySelector('.journal-right').cloneNode(true);
    right.classList.add('journal-start-desktop-leaf');
    startBase.replaceChildren(right,mobileCopy);
    startInside.replaceChildren(first.querySelector('.journal-left').cloneNode(true));
    journalCover.classList.add('book-starting','book-start-closed');
    turning=true;
  };
  prepareStart();
  openFirstJournal=()=>{
    if(firstOpened||firstQueued)return;
    firstQueued=true;
    const reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setTimeout(()=>{
      firstOpened=true;
      journalCover.classList.remove('book-start-closed');
      const finish=()=>{
        journalCover.classList.remove('book-starting');
        startBase.replaceChildren();startInside.replaceChildren();
        turning=false;renderJournal();
      };
      if(reduce)finish();else setTimeout(finish,1400);
    },reduce?0:650);
  };
  function renderJournal(){
    spreads.forEach((s,i)=>{s.hidden=(i!==active);s.setAttribute('aria-hidden',String(i!==active||closed));});
    count.textContent=closed||journalCover.classList.contains('book-start-closed')?'Closed':`${active+1} / ${spreads.length}`;
    prev.disabled=(!closed&&active===0)||turning;
    next.disabled=closed||turning;
    prev.setAttribute('aria-label',closed?'Open the book to its last page':'Previous book page');
    next.setAttribute('aria-label',active===spreads.length-1?'Close the book':'Next book page');
    journalCover.setAttribute('aria-label',closed?'Just In Case, closed. Click or press Enter to reopen.':'Gratitude journal');
    journalCover.setAttribute('aria-busy',String(turning));
  }
  function finishTurn(){
    turn.classList.remove('forward','backward','single');stationary.classList.remove('hold-left','hold-right');
    front.replaceChildren();back.replaceChildren();stationary.replaceChildren();
    turning=false;renderJournal();
  }
  // Keep the book's full layout footprint. Only the physical cover assembly
  // folds about its spine, then centers itself in the same reserved space.
  function populateEnd(){
    const last=spreads[spreads.length-1];
    const both=last.cloneNode(true);both.hidden=false;
    both.classList.add('journal-end-mobile-spread');
    const left=last.querySelector('.journal-left').cloneNode(true);
    left.classList.add('journal-end-desktop-leaf');
    endBase.replaceChildren(left,both);
    endInside.replaceChildren(last.querySelector('.journal-right').cloneNode(true));
  }
  function finishBook(){
    if(turning||closed)return;
    populateEnd();
    turning=true;closed=true;
    journalCover.classList.add('book-ending');
    journalCover.getBoundingClientRect();
    journalCover.classList.add('book-closed');
    renderJournal();
    const done=()=>{turning=false;renderJournal();};
    if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)done();
    else setTimeout(done,1340);
  }
  function reopenBook(){
    if(turning||!closed)return;
    turning=true;
    journalCover.classList.remove('book-closed');
    renderJournal();
    const done=()=>{
      closed=false;turning=false;
      journalCover.classList.remove('book-ending');
      endBase.replaceChildren();endInside.replaceChildren();
      renderJournal();
    };
    if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)done();
    else setTimeout(done,1340);
  }
  function turnJournal(dir){
    if(turning)return;
    if(closed){if(dir<0)reopenBook();return;}
    const target=active+dir;
    if(target===spreads.length&&dir>0){finishBook();return;}
    if(target<0||target>=spreads.length)return;
    if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){active=target;renderJournal();return;}
    const old=spreads[active],incoming=spreads[target],small=window.matchMedia('(max-width: 600px)').matches;
    if(small){
      const oldCopy=old.cloneNode(true),newCopy=incoming.cloneNode(true);
      oldCopy.hidden=false;newCopy.hidden=false;
      front.replaceChildren(oldCopy);back.replaceChildren(newCopy);
      turn.classList.add('single');
    }else{
      const oldLeft=old.querySelector('.journal-left'),oldRight=old.querySelector('.journal-right');
      const newLeft=incoming.querySelector('.journal-left'),newRight=incoming.querySelector('.journal-right');
      front.replaceChildren((dir>0?oldRight:oldLeft).cloneNode(true));
      back.replaceChildren((dir>0?newLeft:newRight).cloneNode(true));
      stationary.replaceChildren((dir>0?oldLeft:oldRight).cloneNode(true));
      stationary.classList.add(dir>0?'hold-left':'hold-right');
    }
    turning=true;active=target;renderJournal();
    turn.getBoundingClientRect();turn.classList.add(dir>0?'forward':'backward');
    setTimeout(finishTurn,1120);
  }
  prev.addEventListener('click',()=>turnJournal(-1));next.addEventListener('click',()=>turnJournal(1));
  journalCover.addEventListener('click',()=>{if(closed)reopenBook();});
  journalCover.addEventListener('keydown',e=>{
    if(closed&&(e.key==='Enter'||e.key===' ')){e.preventDefault();reopenBook();return;}
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();turnJournal(e.key==='ArrowRight'?1:-1);}
  });
  journalCover.addEventListener('pointerdown',e=>{if(e.pointerType==='touch')swipe={x:e.clientX,y:e.clientY,id:e.pointerId};});
  journalCover.addEventListener('pointerup',e=>{
    if(!swipe||e.pointerId!==swipe.id)return;
    const dx=e.clientX-swipe.x,dy=e.clientY-swipe.y;swipe=null;
    if(Math.abs(dx)>48&&Math.abs(dx)>Math.abs(dy)*1.35)turnJournal(dx<0?1:-1);
  });
  journalCover.addEventListener('pointercancel',()=>{swipe=null;});
  renderJournal();
}

/* ---------- Puzzle heart: responsive layout, detached envelope + movable piece ---------- */
const pz = $('pz');
if (pz) {
  const piece = $('lastPiece'), penv = $('pzEnv');
  const cx = +piece.dataset.cx, cy = +piece.dataset.cy;
  let slot=[334,148], envC=[328,244], opened=false, pieceReady=false, solved=false, dragging=false, mobile=null;
  const translate = (x,y,scale=1) => `translate(${x}px,${y}px) scale(${scale})`;
  piece.style.opacity=0; piece.style.pointerEvents='none'; piece.style.transformBox='fill-box';piece.style.transformOrigin='center';
  piece._t=[0,0];
  function positionPiece(where,scale=1) {
    piece._t=[where[0]-cx,where[1]-cy];
    piece.style.transform=translate(piece._t[0],piece._t[1],scale);
  }
  function layoutPuzzle(force=false) {
    const small=window.matchMedia('(max-width: 600px)').matches;
    if(!force&&small===mobile)return;
    if(dragging)return;
    mobile=small;
    if(small){
      pz.setAttribute('viewBox',solved?'0 0 300 282':'0 0 300 400');
      // The heart stays centered; the small envelope is tucked beside its tapered tip.
      penv.setAttribute('transform','translate(196 314)');
      slot=[248,257];envC=[244,350];
    } else {
      // Both horizontal margins are equal around the heart's center (x=150).
      pz.setAttribute('viewBox',solved?'-105 0 510 282':'-105 0 510 295');
      penv.setAttribute('transform','translate(280 208)');
      slot=[334,148];envC=[328,244];
    }
    if(!solved)positionPiece(pieceReady?slot:envC,pieceReady?1:.2);
  }
  layoutPuzzle(true);
  window.addEventListener('resize',()=>layoutPuzzle());
  const complete=()=>{
    if(solved)return;solved=true;
    piece._t=[0,0];piece.style.transform=translate(0,0);piece.style.pointerEvents='none';
    piece.setAttribute('tabindex','-1');piece.classList.remove('loose');
    setTimeout(()=>{
      pz.classList.add('done');penv.classList.add('spent');layoutPuzzle(true);$('pzMsg').textContent='YOU COMPLETE ME';$('pzHint').textContent='Every little piece found its place.';
      loveRain($('pzwrap'),8000);burst(45,pz);
    },600);
  };
  // One unbroken satin ribbon is gently pulled loose. The original
  // photographed bow eases into a flexible strip rather than splitting.
  function releaseRibbon(){
    const photo=penv.querySelector('.mini-photo-ribbon');
    const loose=penv.querySelector('.r14-loose-ribbon');
    const strip=loose.querySelector('.r14-ribbon-strip');
    const shine=loose.querySelector('.r14-ribbon-shine');
    const tail=loose.querySelector('.r14-ribbon-tail');
    const poses=[
      [-2,39, 14,39,24,39,38,39, 25,37,27,24,37,29, 45,33,45,39,48,39, 52,39,54,28,62,28, 77,29,74,40,60,39, 73,39,87,39,98,39],
      [-5,39, 10,39,20,41,35,40, 28,36,33,27,40,32, 45,35,45,40,49,40, 54,40,58,32,65,33, 74,34,76,40,66,41, 79,43,90,40,105,38],
      [5,40, 20,42,30,46,42,43, 48,41,50,36,57,38, 64,39,64,45,70,45, 77,45,80,39,87,42, 92,45,94,50,101,50, 108,50,115,44,121,47],
      [38,64, 49,57,56,67,64,66, 73,65,77,55,84,61, 91,67,90,75,97,76, 104,77,109,67,116,73, 121,77,122,84,129,85, 136,87,143,80,150,91]
    ];
    const times=[0,.29,.64,1],duration=1050;
    const lerp=(a,b,t)=>a+(b-a)*t;
    const smooth=t=>t*t*(3-2*t);
    const makeD=a=>'M'+a.slice(0,2).join(' ')+' C'+Array.from({length:6},(_,i)=>a.slice(2+i*6,8+i*6).join(' ')).join(' C');
    const start=performance.now();
    return new Promise(resolve=>{
      function tick(now){
        const t=Math.min(1,(now-start)/duration);
        let i=times.findIndex(v=>v>=t)-1;if(i<0)i=0;
        const q=smooth((t-times[i])/(times[i+1]-times[i]));
        const a=poses[i].map((v,k)=>lerp(v,poses[i+1][k],q));
        const photoAlpha=1-smooth(Math.max(0,Math.min(1,(t-.07)/.27)));
        const ribbonAlpha=(1-photoAlpha)*(1-smooth(Math.max(0,Math.min(1,(t-.78)/.22))));
        photo.style.opacity=photoAlpha;
        photo.style.transform='translate('+ (t*6).toFixed(2)+'px,'+(t*t*2).toFixed(2)+'px) scale('+(1+.04*Math.min(1,t/.3)).toFixed(3)+')';
        loose.setAttribute('opacity',ribbonAlpha);
        const d=makeD(a);strip.setAttribute('d',d);shine.setAttribute('d',d);
        const k=Math.min(1,t/.55);
        tail.setAttribute('d','M48 39 Q'+(42+7*k)+' '+(45-4*k)+' '+(35+28*k)+' '+(59-17*k)+' M48 39 Q'+(54+8*k)+' '+(45-3*k)+' '+(61+17*k)+' '+(59-14*k));
        tail.setAttribute('opacity',1-smooth(k));
        if(t<1)requestAnimationFrame(tick);else{photo.style.opacity=0;loose.setAttribute('opacity','0');resolve();}
      }
      requestAnimationFrame(tick);
    });
  }
  const openEnv=async()=>{
    if(opened)return;opened=true;penv.classList.add('opened');penv.setAttribute('tabindex','-1');
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(!reduced)await releaseRibbon();
    else penv.querySelector('.mini-photo-ribbon').style.opacity=0;
    penv.classList.add('r14-flap-opening');
    setTimeout(()=>{
      piece.style.opacity=1;positionPiece(slot);
      setTimeout(()=>{pieceReady=true;piece.style.pointerEvents='auto';piece.setAttribute('tabindex','0');$('pzHint').textContent='Drag the piece into the heart.';},reduced?0:620);
    },reduced?20:820);
  };
  penv.addEventListener('click',openEnv);
  penv.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openEnv();}});
  piece.addEventListener('keydown',e=>{if(pieceReady&&!solved&&(e.key==='Enter'||e.key===' ')){e.preventDefault();complete();}});
  const svgPt=e=>{const pt=pz.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;return pt.matrixTransform(pz.getScreenCTM().inverse());};
  piece.addEventListener('pointerdown',e=>{
    if(!pieceReady||solved||dragging)return;
    e.preventDefault();dragging=true;piece.setPointerCapture(e.pointerId);piece.classList.add('drag');
    const st=svgPt(e),base=[...piece._t];
    const move=ev=>{const a=svgPt(ev);piece._t=[base[0]+a.x-st.x,base[1]+a.y-st.y];piece.style.transform=translate(...piece._t);};
    const up=ev=>{
      piece.removeEventListener('pointermove',move);piece.removeEventListener('pointerup',up);piece.removeEventListener('pointercancel',up);
      dragging=false;piece.classList.remove('drag');
      if(ev.type!=='pointercancel'&&Math.hypot(...piece._t)<28)complete();
      else {layoutPuzzle();positionPiece(slot);}
    };
    piece.addEventListener('pointermove',move);piece.addEventListener('pointerup',up);piece.addEventListener('pointercancel',up);
  });
}

/* ---------- Word search: actual cell hit-testing, drag or tap ---------- */
// Use native mouse/touch input as well as Pointer Events. Never capture the
// pointer on the grid: hit-testing must follow the real finger or cursor.
// All releases are handled on window so a drag can leave the board safely.
function bindBoardDrag(board, handlers) {
  let active=null;
  const opts={capture:true,passive:false};
  const point=(e,id,kind)=>({clientX:e.clientX,clientY:e.clientY,pointerId:id,pointerType:kind,
    preventDefault:()=>e.preventDefault(), getCoalescedEvents:()=>[]});
  function start(e,p,id,kind){
    if(active)return;
    const normalized=point(p,id,kind);
    // Start handlers return false when not starting on a valid target.
    if(handlers.start(normalized)===false)return;
    active={id,kind};e.preventDefault();
  }
  function move(e,p,id,kind){
    if(!active||active.kind!==kind)return;
    // A native mouse/touch event may be paired with its Pointer Event.
    // Coordinates are identical; keep the active gesture's original ID.
    e.preventDefault();handlers.move(point(p,active.id,kind));
  }
  function end(e,p,kind,cancel=false){
    if(!active||active.kind!==kind)return;
    const a=active;active=null;
    if(cancel)handlers.cancel();else handlers.end(point(p,a.id,kind));
  }
  // Stop the browser (Edge/Chrome) from hijacking the drag as a text/image
  // selection or native drag, which cancels the gesture mid-way.
  const noNative=e=>{if(e.cancelable)e.preventDefault();};
  board.addEventListener('dragstart',noNative,opts);
  board.addEventListener('selectstart',noNative,opts);
  board.addEventListener('contextmenu',e=>{if(active)noNative(e);},opts);
  board.addEventListener('mousedown',e=>{if(e.button===0){noNative(e);window.getSelection&&window.getSelection().removeAllRanges();}},opts);
  board.addEventListener('pointerdown',e=>{
    if(e.isPrimary===false||(e.pointerType==='mouse'&&e.button!==0))return;
    start(e,e,e.pointerId,e.pointerType||'mouse');
    if(active&&active.id===e.pointerId){try{board.setPointerCapture(e.pointerId);}catch(_){}}
  },opts);
  window.addEventListener('pointermove',e=>{
    if(!active||active.kind!==e.pointerType||String(active.id).startsWith('native:')===false&&active.id!==e.pointerId)return;
    move(e,e,e.pointerId,e.pointerType||'mouse');
  },opts);
  window.addEventListener('pointerup',e=>{
    if(active&&(active.id===e.pointerId||String(active.id).startsWith('native:')))end(e,e,e.pointerType||'mouse');
  },opts);
  window.addEventListener('pointercancel',e=>{
    if(active&&(active.id===e.pointerId||String(active.id).startsWith('native:')))end(e,e,e.pointerType||'mouse',true);
  },opts);
  board.addEventListener('mousedown',e=>{if(e.button===0)start(e,e,'native:mouse','mouse');},opts);
  window.addEventListener('mousemove',e=>move(e,e,'native:mouse','mouse'),opts);
  window.addEventListener('mouseup',e=>{if(e.button===0)end(e,e,'mouse');},opts);
  board.addEventListener('touchstart',e=>{
    if(e.touches.length!==1||active)return;
    const t=e.changedTouches[0];if(t)start(e,t,'native:'+t.identifier,'touch');
  },opts);
  window.addEventListener('touchmove',e=>{
    if(active?.kind!=='touch')return;
    const list=Array.from(e.changedTouches);
    const t=list.find(t=>'native:'+t.identifier===active.id)||list[0];
    if(t)move(e,t,active.id,'touch');
  },opts);
  window.addEventListener('touchend',e=>{
    if(active?.kind!=='touch')return;
    const list=Array.from(e.changedTouches);
    const t=list.find(t=>'native:'+t.identifier===active.id)||list[0];
    if(t)end(e,t,'touch');
  },opts);
  window.addEventListener('touchcancel',e=>{if(active?.kind==='touch')end(e,e,'touch',true);},opts);
  window.addEventListener('blur',()=>{active=null;handlers.cancel();});
  return ()=>{active=null;handlers.cancel();};
}
const ws = $('ws');
if (ws) {
  const words=JSON.parse(ws.dataset.words), cells=[...ws.querySelectorAll('[data-r][data-c]')];
  const grid=new Map(cells.map(el=>[el.dataset.r+','+el.dataset.c,el]));
  const page=ws.closest('.page');
  const at=(r,c)=>grid.get(r+','+c);
  const same=(a,b)=>a&&b&&a.r===b.r&&a.c===b.c;
  const rc=el=>({r:Number(el.dataset.r),c:Number(el.dataset.c)});
  let anchor=null, gesture=null, selected=new Set(), found=0;
  function point(e, outside=false){
    const el=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-r][data-c]');
    if(el&&ws.contains(el))return rc(el);
    const rect=ws.getBoundingClientRect();
    if(!outside&&(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom))return null;
    let nearest=null,best=Infinity;
    for(const cell of cells){
      const r=cell.getBoundingClientRect();
      if(!r.width||!r.height)continue;
      const d=(r.left+r.width/2-e.clientX)**2+(r.top+r.height/2-e.clientY)**2;
      if(d<best){nearest=cell;best=d;}
    }
    return nearest?rc(nearest):null;
  }
  // The selection follows every endpoint, even if the chosen letters do
  // not form a valid straight word. Only release performs validation.
  function line(a,b){
    const n=Math.max(Math.abs(b.r-a.r),Math.abs(b.c-a.c));
    if(!n)return [a];
    return Array.from({length:n+1},(_,i)=>({r:Math.round(a.r+(b.r-a.r)*i/n),c:Math.round(a.c+(b.c-a.c)*i/n)}));
  }
  // Snap the dragged end to the nearest of the 8 straight directions, so a
  // slightly crooked drag still selects a clean horizontal/vertical/diagonal line.
  function snap(a,b){
    const dr=b.r-a.r,dc=b.c-a.c;
    if(!dr&&!dc)return b;
    const k=Math.round(Math.atan2(dr,dc)/(Math.PI/4));
    const sr=Math.round(Math.sin(k*Math.PI/4)),sc=Math.round(Math.cos(k*Math.PI/4));
    const diag=sr!==0&&sc!==0;
    let n=Math.round((dr*sr+dc*sc)/(diag?2:1));
    while(n>0&&!at(a.r+sr*n,a.c+sc*n))n--;
    return n>0?{r:a.r+sr*n,c:a.c+sc*n}:a;
  }
  function mark(list){
    const next=new Set(list.map(p=>at(p.r,p.c)).filter(Boolean));
    for(const el of selected)if(!next.has(el))el.classList.remove('sel');
    for(const el of next)el.classList.add('sel');
    selected=next;
  }
  function check(a,b){
    const list=line(a,b);mark([]);
    const dr=b.r-a.r,dc=b.c-a.c;
    if(dr!==0&&dc!==0&&Math.abs(dr)!==Math.abs(dc))return false;
    const letters=list.map(p=>at(p.r,p.c)?.textContent.trim()||'').join('');
    const reversed=[...letters].reverse().join('');
    const word=words.find(w=>!w.done&&(w.w===letters||w.w===reversed));
    if(!word)return false;
    word.done=true;found++;
    for(const p of list)at(p.r,p.c)?.classList.add('fd','g-'+word.g);
    // Preserve the intended hidden message even if an accidental duplicate is found.
    for(let i=0;i<word.w.length;i++)at(word.r+word.dr*i,word.c+word.dc*i)?.classList.add('fd','g-'+word.g);
    document.querySelector('#wlist [data-w="'+word.w+'"]')?.classList.add('got');
    if(found===words.length){
      done.add(pages.indexOf(page));$('wsMsg').textContent='I love you';
      page.querySelector('.nxt')?.classList.add('on');burst(30,ws);
    }
    return true;
  }
  function cancel(){gesture=null;anchor=null;mark([]);}
  bindBoardDrag(ws,{
    start(e){
      if(found===words.length||gesture)return false;
      const p=point(e);if(!p)return false;
      gesture={id:e.pointerId,start:p,last:p,previous:anchor,moved:false};mark([p]);return true;
    },
    move(e){
      if(!gesture)return;
      const p=point(e,true);if(!p)return;
      if(!same(p,gesture.start))gesture.moved=true;
      const q=snap(gesture.start,p);gesture.last=q;mark(line(gesture.start,q));
    },
    end(e){
      if(!gesture)return;
      const g=gesture,raw=point(e,true)||g.last;gesture=null;anchor=null;
      const p=snap(g.start,raw);
      if(g.moved||!same(g.start,p))check(g.start,p);
      else if(g.previous&&!same(g.previous,raw))check(g.previous,snap(g.previous,raw));
      else{anchor=p;mark([p]);}
    },cancel
  });
}

/* ---------- penutup: surat tersimpan, segel turun, kilau kecil ---------- */
$('goBackFinal').addEventListener('click', () => go(cur - 1));
$('closeFinal').addEventListener('click', () => {
  const c=$('closer');
  if(c.classList.contains('show')) return;
  audio.pause();setPlaying(false);player.classList.remove('visible');
  c.className='closer show';c.setAttribute('aria-hidden','false');document.body.classList.add('closing');
  const particles=$('endingParticles');particles.replaceChildren();
  const reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const timings=reduce?[120,250,380,1200,1500,1850]:[400,1580,2800,4850,5100,5940];
  setTimeout(()=>c.classList.add('in'),timings[0]);
  setTimeout(()=>c.classList.add('shut'),timings[1]);
  setTimeout(()=>{
    c.classList.add('settled');
    if(reduce)return;
    // Curated arc: five little hearts, four tiny gold glints. Never cover the wax seal.
    const points=[[-43,-19,-18,12,0],[-28,-40,-12,10,.22],[19,-42,11,13,.12],[45,-18,18,10,.34],[35,13,20,8,.44],[-48,7,-9,5,.52],[0,-48,1,6,.3],[48,-34,14,5,.62],[-32,18,-10,4,.4]];
    points.forEach(([x,y,r,size,delay],i)=>{
      const el=document.createElement('i');
      el.className=i<5?'closing-heart':'closing-glint';
      el.style.cssText=`--px:${x}%;--py:${y}%;--tilt:${r}deg;--size:${size}px;--drift:${x<0?-10:10}px;--delay:${delay}s`;
      particles.appendChild(el);
    });
  },timings[2]);
  setTimeout(()=>{resetOpening();go(0);},timings[3]);
  setTimeout(()=>c.classList.add('finishing'),timings[4]);
  setTimeout(()=>{c.className='closer';c.setAttribute('aria-hidden','true');document.body.classList.remove('closing');particles.replaceChildren();},timings[5]);
});

/* ---------- Labirin klasik: START atas, FINISH bawah; alternatif word search ---------- */
const mcv = $('mazeCv');
if (mcv) {
  // Labirin bentuk hati: tiap dinding adalah deretan titik [x,y] pada kanvas 1010x804.
  const WALLS = [[[258,341],[341,341],[341,292],[469,292],[469,231]],[[527,292],[527,344]],[[401,398],[401,344],[604,344],[604,451]],[[604,393],[716,393],[716,336]],[[244,390],[343,390],[343,448],[460,448],[460,398],[549,398],[549,500],[666,500],[666,448],[820,448],[820,501],[932,501],[932,344],[824,344]],[[932,448],[1026,448]],[[866,231],[866,292],[771,292],[771,393],[877,393],[877,450]],[[923,292],[1018,292]],[[991,292],[991,395],[1072,395]],[[290,449],[290,501],[445,501],[445,604]],[[263,554],[390,554]],[[500,450],[500,552],[668,552]],[[590,552],[590,653],[775,653],[775,556],[770,501],[722,501],[722,601],[638,601]],[[775,556],[932,556],[932,628],[1002,628]],[[985,576],[985,501],[1070,501]],[[348,674],[348,604],[536,604],[536,701],[611,701],[611,776],[669,776],[669,702],[827,702],[827,657]],[[827,608],[878,608],[878,676],[961,676]],[[402,657],[487,657],[487,750],[555,750],[555,825],[668,825],[668,872]],[[437,709],[437,759]],[[726,826],[726,753],[884,753]],[[780,797],[780,837]],[[258,341],[262,333],[267,325],[272,317],[278,310],[284,303],[290,296],[297,289],[304,283],[312,277],[320,271],[328,265],[336,260],[345,255],[353,251],[363,247],[372,243],[381,240],[391,237],[400,235],[410,233],[420,231],[430,230],[440,229],[450,229],[450,229],[461,229],[471,230],[481,231],[492,233],[502,235],[512,237],[521,240],[531,243],[540,247],[550,251],[559,255],[568,260],[576,265],[585,271],[593,276],[601,282],[609,289],[617,295],[624,302],[631,309],[638,317],[645,324],[651,332],[657,340],[657,340],[663,332],[670,324],[676,317],[683,309],[690,302],[698,295],[705,289],[713,282],[722,276],[730,271],[738,265],[747,260],[756,255],[765,251],[775,247],[784,243],[794,240],[804,237],[814,235],[824,233],[834,231],[845,230],[855,229],[866,229],[866,229],[881,230],[896,231],[911,234],[925,237],[938,241],[951,247],[964,253],[976,259],[987,267],[998,275],[1008,284],[1018,294],[1027,304],[1035,315],[1043,326],[1050,338],[1056,350],[1061,363],[1066,376],[1070,389],[1073,403],[1075,417],[1077,431],[1077,445],[1077,445],[1076,464],[1074,483],[1071,501],[1066,519],[1060,537],[1053,555],[1044,573],[1034,590],[1023,608],[1010,625],[996,643],[980,661],[963,680],[945,698],[925,717],[904,736],[881,756],[857,777],[831,798],[804,820],[776,842],[746,866],[715,890],[682,915]],[[244,378],[243,381],[242,383],[242,386],[241,389],[240,392],[239,394],[239,397],[238,400],[238,402],[237,405],[237,408],[236,410],[236,413],[236,416],[235,419],[235,421],[235,424],[235,427],[234,430],[234,433],[234,436],[234,439],[234,442],[234,445],[234,445],[235,464],[237,483],[241,502],[247,521],[254,539],[262,558],[272,576],[284,595],[296,613],[310,632],[326,650],[343,669],[361,688],[380,707],[400,727],[422,747],[445,767],[469,787],[494,808],[520,829],[547,851],[576,873],[605,896],[635,919]]];
  mcv.width=1010;mcv.height=804;
  mcv.style.setProperty('aspect-ratio','1010/804','important');
  const ctx = mcv.getContext('2d');
  const OX=152, OY=189, START=[270,364], R=8;
  const SEGS=[];
  WALLS.forEach(l=>{for(let i=1;i<l.length;i++)SEGS.push([l[i-1],l[i]]);});
  SEGS.push([[244,378],[258,341]]); // pintu START, supaya tidak bisa keluar hati
  let path=[START], hasTraced=false, drawing=false, solved=false, frame=0, closeTimer=0;
  const mazeOk = $('mazeOk'), mazeModal = $('mazeModal'), mazeReset = $('mazeReset');
  const onPath = () => path[path.length-1];
  const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  const blockedAt=p=>SEGS.some(([a,b])=>{
    const dx=b[0]-a[0],dy=b[1]-a[1];
    const t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1)));
    return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy)<R;
  });
  function heart(x,y,s,col){
    ctx.save();ctx.translate(x,y);ctx.scale(s,s);ctx.fillStyle=col;ctx.beginPath();
    ctx.moveTo(0,6);ctx.bezierCurveTo(-12,-2,-8,-12,0,-6);ctx.bezierCurveTo(8,-12,12,-2,0,6);ctx.fill();ctx.restore();
  }
  function line(pts,color,width){
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round';ctx.lineJoin='round';
    ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.stroke();
  }
  // Rapikan jejak jari menjadi garis lurus di tengah jalur (hanya tampilan).
  const G=7, COLS=Math.ceil(1010/G), ROWS=Math.ceil(804/G);
  const CLEAR=new Float32Array(COLS*ROWS);
  for(let j=0;j<ROWS;j++)for(let i=0;i<COLS;i++){
    const x=OX+i*G, y=OY+j*G; let m=27;
    for(const [a,b] of SEGS){
      const dx=b[0]-a[0],dy=b[1]-a[1];
      const t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1)));
      m=Math.min(m,Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy));
    }
    CLEAR[j*COLS+i]=m;
  }
  function straight(){
    const near=new Uint8Array(COLS*ROWS);
    path.forEach(([x,y])=>{
      const ci=Math.round((x-OX)/G), cj=Math.round((y-OY)/G);
      for(let j=cj-5;j<=cj+5;j++)for(let i=ci-5;i<=ci+5;i++)
        if(i>=0&&j>=0&&i<COLS&&j<ROWS&&CLEAR[j*COLS+i]>=7)near[j*COLS+i]=1;
    });
    const nearest=p=>{
      let best=-1,d=1e9;
      for(let k=0;k<near.length;k++)if(near[k]){
        const e=gap(p,[OX+(k%COLS)*G,OY+Math.floor(k/COLS)*G]);
        if(e<d){d=e;best=k;}
      }
      return best;
    };
    const from=nearest(START), to=nearest(onPath());
    const cost=new Float64Array(near.length*4).fill(Infinity), prev=new Int32Array(near.length*4).fill(-1);
    const heap=[];
    const push=(c,v)=>{
      let i=heap.push([c,v])-1;
      while(i){const q=(i-1)>>1;if(heap[q][0]<=c)break;heap[i]=heap[q];i=q;}
      heap[i]=[c,v];
    };
    const pop=()=>{
      const top=heap[0], last=heap.pop();
      if(heap.length){
        let i=0;
        for(;;){
          let k=2*i+1;if(k>=heap.length)break;
          if(k+1<heap.length&&heap[k+1][0]<heap[k][0])k++;
          if(heap[k][0]>=last[0])break;
          heap[i]=heap[k];i=k;
        }
        heap[i]=last;
      }
      return top;
    };
    for(let d=0;d<4;d++){cost[from*4+d]=0;push(0,from*4+d);}
    let end=-1;
    while(heap.length){
      const [c,v]=pop(), k=v>>2, d=v&3;
      if(c>cost[v])continue;
      if(k===to){end=v;break;}
      [1,COLS,-1,-COLS].forEach((step,nd)=>{
        const n=k+step;if(!near[n])return;
        const nc=c+1+(27-CLEAR[n])*.5+(nd===d?0:8), u=n*4+nd;
        if(nc<cost[u]){cost[u]=nc;prev[u]=v;push(nc,u);}
      });
    }
    if(end<0)return path;
    const pts=[];
    for(let v=end;v>=0;v=prev[v]){
      const k=v>>2, q=[OX+(k%COLS)*G,OY+Math.floor(k/COLS)*G], n=pts.length;
      // titik yang sejajar digabung jadi satu garis lurus
      if(n>1&&((pts[n-2][0]===q[0]&&pts[n-1][0]===q[0])||(pts[n-2][1]===q[1]&&pts[n-1][1]===q[1])))pts[n-1]=q;
      else pts.push(q);
    }
    return pts.reverse();
  }
  function render(){
    ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#fff8e9';ctx.fillRect(0,0,mcv.width,mcv.height);
    ctx.translate(-OX,-OY);
    if(hasTraced){
      const clean=straight();
      line(clean,'#d9808c',12);
      ctx.fillStyle='#7e1021';ctx.beginPath();ctx.arc(...clean[clean.length-1],10,0,Math.PI*2);ctx.fill();
    }
    WALLS.forEach(l=>line(l,'#84202f',7));
    ctx.fillStyle='#84202f';ctx.font='bold 26px Nunito, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText('START',204,317);ctx.fillText('FINISH',640,956);
    line([[215,338],[244,355],[230,356]],'#84202f',5);line([[244,355],[238,342]],'#84202f',5);
    heart(708,956,1.3,'#9d2333');
    [[260,245],[1088,263],[242,759],[1078,828]].forEach(([x,y])=>heart(x,y,2.4,'#ecb3a8'));
  }
  const local=e=>{
    const r=mcv.getBoundingClientRect();
    return [OX+(e.clientX-r.left)*mcv.width/r.width, OY+(e.clientY-r.top)*mcv.height/r.height];
  };
  function drawSoon(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;render();});}
  function stop(){drawing=false;}
  function check(){
    const [x,y]=onPath();
    if(solved||y<900||Math.abs(x-658)>30)return;
    solved=true;stop();render();
    mazeOk.textContent='You made it ♡';
    const mp=ws.closest('.page');done.add(pages.indexOf(mp));mp.querySelector('.nxt')?.classList.add('on');
    $('mazeCelebrate').classList.add('show');burst(24,mazeModal.querySelector('.modal-card'));
    clearTimeout(closeTimer);
    closeTimer=setTimeout(()=>{mazeModal.classList.remove('open');$('mazeCelebrate').classList.remove('show');},2000);
  }
  // Ikuti gerakan sedikit demi sedikit, berhenti tepat sebelum dinding.
  function trace(to){
    if(!to.every(Number.isFinite))return;
    const n=Math.ceil(gap(onPath(),to)/4)*2;
    for(let k=0;k<n&&!solved;k++){
      const h=onPath(), dx=to[0]-h[0], dy=to[1]-h[1], d=Math.hypot(dx,dy);
      if(d<1)break;
      const m=Math.min(4,d), q=[h[0]+dx/d*m, h[1]+dy/d*m];
      // kalau menyenggol dinding, geser menyusuri dinding itu
      const slide=[q,[q[0],h[1]],[h[0],q[1]]].find(c=>gap(c,h)>.8&&!blockedAt(c));
      if(!slide)break;
      const p=slide;
      const back=path.findIndex((q,i)=>i<path.length-4&&gap(q,p)<6);
      if(back>=0)path.length=back+1;
      path.push(p);hasTraced=true;check();
    }
  }
  const cancelMazeDrag=bindBoardDrag(mcv,{
    start(e){
      if(solved||drawing||!mazeModal.classList.contains('open'))return false;
      const p=local(e);
      let i=path.length-1;
      while(i>=0&&gap(path[i],p)>28)i--;
      if(i<0)return false;
      path.length=i+1;drawing=true;trace(p);drawSoon();return true;
    },
    move(e){
      if(!drawing||solved)return;
      if(!mazeModal.classList.contains('open')){stop();return;}
      trace(local(e));drawSoon();
    },
    end(){stop();drawSoon();},
    cancel(){stop();drawSoon();}
  });
  mcv.addEventListener('keydown',e=>{
    const moves={ArrowUp:[0,-1],ArrowRight:[1,0],ArrowDown:[0,1],ArrowLeft:[-1,0]};
    const d=moves[e.key];if(!d||solved||!mazeModal.classList.contains('open'))return;
    e.preventDefault();stop();const [x,y]=onPath();trace([x+d[0]*12,y+d[1]*12]);render();
  });
  mazeReset.addEventListener('click',()=>{
    clearTimeout(closeTimer);cancelMazeDrag();path=[START];hasTraced=false;solved=false;
    $('mazeCelebrate').classList.remove('show');mazeOk.textContent='';render();mcv.focus({preventScroll:true});
  });
  $('mazeBtn').addEventListener('click',()=>{
    clearTimeout(closeTimer);cancelMazeDrag();$('mazeCelebrate').classList.remove('show');mazeModal.classList.add('open');render();
  });
  modal('mazeModal',[]);
  // Closing the modal cancels a gesture or pending celebration, never the unlocked page.
  new MutationObserver(()=>{
    if(!mazeModal.classList.contains('open')){
      cancelMazeDrag();clearTimeout(closeTimer);$('mazeCelebrate').classList.remove('show');
    }
  }).observe(mazeModal,{attributes:true,attributeFilter:['class']});
  render();
}

/* Semua teks, caption, kode gerbang, dan URL Drive diedit langsung di index.html. */
pages[0].classList.add('on');

/* Accessible pop-up state and keyboard dismissal */
let lastPopupFocus = null;
const popupObserver = new MutationObserver(records => {
  records.forEach(({target:m}) => {
    if(!m.classList.contains('modal')) return;
    const open=m.classList.contains('open');
    m.setAttribute('aria-hidden',String(!open));
    if(open){
      lastPopupFocus=document.activeElement;
      if(m.id==='mazeModal') $('mazeCv').focus({preventScroll:true});
      else (m.querySelector('.modal-close')||m.querySelector('button'))?.focus({preventScroll:true});
    } else if(lastPopupFocus&&document.contains(lastPopupFocus)){
      lastPopupFocus.focus({preventScroll:true}); lastPopupFocus=null;
    }
  });
});
document.querySelectorAll('.modal').forEach(m=>popupObserver.observe(m,{attributes:true,attributeFilter:['class']}));
document.addEventListener('keydown',e=>{
  const m=document.querySelector('.modal.open');if(!m)return;
  if(e.key==='Escape'){e.preventDefault();if(m.id==='noteModal')closeNote();else m.classList.remove('open');}
  if(e.key==='Tab'){
    const focusable=[...m.querySelectorAll('button:not([disabled]),a[href],input,[tabindex="0"]')];
    if(!focusable.length)return;const a=focusable[0],b=focusable[focusable.length-1];
    if(e.shiftKey&&document.activeElement===a){e.preventDefault();b.focus();}
    else if(!e.shiftKey&&document.activeElement===b){e.preventDefault();a.focus();}
  }
});
// Optional artwork fallback. Actual project assets, if present, always win.
// This keeps live text legible if the update ZIP is opened before merging.
document.querySelectorAll('.v14-frame-art').forEach(art=>{
  const frame=art.closest('.v14-frame');
  if(!frame)return;
  const value=getComputedStyle(frame).getPropertyValue('--frame-art').trim();
  const match=value.match(/url\(["']?([^"')]+)["']?\)/);
  if(!match)return;
  const image=new Image();
  image.addEventListener('error',()=>frame.classList.add('r20-art-missing'),{once:true});
  image.addEventListener('load',()=>frame.classList.remove('r20-art-missing'),{once:true});
  image.src=new URL(match[1],document.baseURI).href;
});