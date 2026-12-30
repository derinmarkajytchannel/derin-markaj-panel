'use strict';
// Sifreli tablo (icinde yalnizca karistirilmis metin var; sifre olmadan okunamaz)
const TABLO = '1Dm2lu1S27rNZ2Gg7zpwp8OgDcTYIUm6-309QWu9NSZw';
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const sakla = {al: (k) => { try { return JSON.parse(localStorage.getItem('dm.' + k)); } catch { return null; } }, koy: (k, v) => { try { localStorage.setItem('dm.' + k, JSON.stringify(v)); } catch {} }, sil: (k) => { try { localStorage.removeItem('dm.' + k); } catch {} }};
let ham = null, anahtar = sakla.al('anahtar'), tur = sakla.al('tur') || 'gun', secili = '', D = null, sonDeneme = 0;

// ---------- sifre ----------
const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)), metne = (u) => btoa(String.fromCharCode(...u));
const hmac = (k, use) => crypto.subtle.importKey('raw', k, {name: 'HMAC', hash: 'SHA-256'}, false, [use]);
async function turet(sifre, tuz, tekrar) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(sifre.replace(/[\s-]/g, '')), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({name: 'PBKDF2', hash: 'SHA-256', salt: tuz, iterations: tekrar}, k, 512));
}
async function ac(metin, key) {
  const p = metin.split('.'), nonce = b64(p[3]), c = b64(p[4]), hepsi = new Uint8Array(16 + c.length); hepsi.set(nonce); hepsi.set(c, 16);
  if (!await crypto.subtle.verify('HMAC', await hmac(key.slice(32), 'verify'), b64(p[5]), hepsi)) return null;
  const k = await hmac(key.slice(0, 32), 'sign'), n = Math.ceil(c.length / 32);
  const akis = await Promise.all(Array.from({length: n}, (_, i) => { const s = new Uint8Array(20); s.set(nonce); new DataView(s.buffer).setUint32(16, i); return crypto.subtle.sign('HMAC', k, s); }));
  akis.forEach((a, i) => { const u = new Uint8Array(a); for (let j = 0; j < 32 && i * 32 + j < c.length; j++) c[i * 32 + j] ^= u[j]; });
  return JSON.parse(new TextDecoder().decode(c));
}
async function getir() {
  const r = await fetch(`https://docs.google.com/spreadsheets/d/${TABLO}/gviz/tq?tqx=out:json&headers=0&range=A1:A20&_=${Date.now()}`, {cache: 'no-store', credentials: 'omit'});
  if (!r.ok) throw new Error('durum ' + r.status);
  const t = await r.text(), j = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1));
  const m = ((j.table && j.table.rows) || []).map((x) => (x.c[0] && x.c[0].v) || '').join('');
  if (!m.startsWith('dm1.')) throw new Error('veri yok');
  return m;
}

// ---------- hesap ----------
const AY = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'], AYU = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'], GUN = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const T = (d) => new Date(d + 'T00:00:00Z'), kisa = (d) => `${T(d).getUTCDate()} ${AY[T(d).getUTCMonth()]}`, uzun = (d) => `${T(d).getUTCDate()} ${AYU[T(d).getUTCMonth()]}`;
const ekle = (d, n) => { const t = T(d); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); }, pzt = (d) => ekle(d, -((T(d).getUTCDay() + 6) % 7));
const tam = (n) => Number(n).toLocaleString('tr-TR', {maximumFractionDigits: 1});
const oz = (n) => (n >= 1e6 ? `${tam(Math.round(n / 1e5) / 10)} Mn` : n >= 1e4 ? `${tam(Math.round(n / 1e3))} B` : n >= 1e3 ? `${tam(Math.round(n / 100) / 10)} B` : tam(n));
const yak = (r, n) => (r.canli ? '~' : '') + tam(n);
const ad = (r) => (r.tur === 'gun' ? `${uzun(r.bas)} ${GUN[T(r.bas).getUTCDay()]}` : r.tur === 'hafta' ? (r.bas.slice(0, 7) === r.bit.slice(0, 7) ? `${T(r.bas).getUTCDate()}–${uzun(r.bit)}` : `${kisa(r.bas)} – ${kisa(r.bit)}`) : `${uzun(r.bas)}'tan beri`);
function hazirla(v) {
  const gunler = Object.keys(v.gunluk).sort().map((g) => ({gun: g, izlenme: v.gunluk[g].izlenme || 0, abone: v.gunluk[g].abone ?? null, saat: v.gunluk[g].saat ?? null, canli: !v.gunluk[g].kesin}));
  const videolar = Object.keys(v.videolar).map((id) => ({id, ...v.videolar[id]})).sort((a, b) => b.izlenme - a.izlenme);
  const ilk = gunler[0].gun, son = gunler[gunler.length - 1].gun;
  const topla = (t, bas, bit) => {
    const g = gunler.filter((r) => r.gun >= bas && r.gun <= bit), s = (a) => g.reduce((x, r) => x + (r[a] || 0), 0);
    return {tur: t, anahtar: t + bas, bas, bit, izlenme: s('izlenme'), abone: s('abone'), saat: g.some((r) => r.saat != null) ? Math.round(s('saat') * 10) / 10 : null, video: videolar.filter((x) => x.tarih >= bas && x.tarih <= bit).length, canli: g.some((r) => r.canli), suruyor: bit > son || (bit === son && g.some((r) => r.canli && r.gun === son)), yarim: bas < ilk};
  };
  const hafta = []; for (let h = pzt(ilk); h <= son; h = ekle(h, 7)) hafta.push(topla('hafta', h, ekle(h, 6)));
  return {v, gunler, videolar, gun: gunler.map((r) => topla('gun', r.gun, r.gun)), hafta, tum: [{...topla('tum', ilk, son), abone: v.abone}]};
}

// ---------- cizim ----------
const el = (a, o = {}, ...c) => { const e = document.createElement(a); for (const k in o) k === 'class' ? e.className = o[k] : k in e ? e[k] = o[k] : e.setAttribute(k, o[k]); e.append(...c); return e; };
const sv = (a, o = {}, t) => { const e = document.createElementNS('http://www.w3.org/2000/svg', a); for (const k in o) e.setAttribute(k, o[k]); if (t != null) e.textContent = t; return e; };
function secim() { const L = D[tur]; let i = L.findIndex((r) => r.anahtar === secili); if (i < 0) i = L.length - 1; return {L, i, r: L[i], once: L[i - 1]}; }
function ciz() {
  if (!D) return;
  const {L, i, r, once} = secim(), v = D.v, tt = tur === 'tum';
  $('#guncel').textContent = 'Son güncelleme: ' + new Date(v.guncellendi).toLocaleString('tr-TR', {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'});
  $('#s48').textContent = v.son48 == null ? '—' : tam(v.son48); $('#abone').textContent = tam(v.abone);
  $('#donemAdi').replaceChildren(ad(r), ...(!tt && r.suruyor ? [el('small', {}, 'şu ana kadar')] : []));
  $('.gez').classList.toggle('tek', tt); $('#onceki').disabled = i === 0; $('#sonraki').disabled = i === L.length - 1;
  $$('.alt button').forEach((b) => b.setAttribute('aria-current', String(b.dataset.tur === tur)));
  const bir = tur === 'gun' ? 'önceki gün' : 'önceki hafta', onc = (a) => (!once ? `kanalın ilk ${tur === 'gun' ? 'günü' : 'haftası'}` : `${bir}: ${once[a] == null ? '—' : tam(once[a])}`);
  let iz = [onc('izlenme')];
  if (tt) iz = [`günde ortalama ${tam(Math.round(r.izlenme / ((T(r.bit) - T(r.bas)) / 864e5 + 1)))}`];
  else if (once && !r.suruyor && !once.yarim && once.izlenme) { const f = Math.round((r.izlenme - once.izlenme) / once.izlenme * 100); iz = [el('span', {class: f >= 0 ? 'iyi' : 'kotu'}, `${f >= 0 ? '▲' : '▼'} %${tam(Math.abs(f))}`), ` ${bir}: ${tam(once.izlenme)}`]; }
  const kart = (b, n, alt) => el('div', {class: 'kart'}, el('h3', {}, b), el('b', {}, n), el('p', {}, ...[].concat(alt)));
  $('#kartlar').replaceChildren(
    kart('İzlenme', yak(r, r.izlenme), iz),
    kart('Yeni abone', (r.abone > 0 ? '+' : '') + tam(r.abone), tt ? 'kanalın tüm aboneleri' : onc('abone')),
    kart('İzlenme süresi (saat)', r.saat == null ? '—' : tam(r.saat), tt ? 'kesinleşen günlerin toplamı' : r.saat == null ? 'kesinleşince belli olur' : onc('saat')),
    kart('Yayınlanan video', tam(r.video), tt ? `video başına ${tam(Math.round(r.izlenme / Math.max(1, r.video)))} izlenme` : onc('video')));
  $('#grafikBaslik').textContent = tt ? 'Toplam izlenme nasıl büyüdü?' : tur === 'gun' ? 'Gün gün izlenme' : 'Hafta hafta izlenme';
  $('#grafikNot').textContent = tt ? 'Çizgiye dokun, o günkü toplamı gör.' : tur === 'gun' ? 'Bir güne dokun, yukarıdaki sayılar o güne geçsin.' : 'Bir haftaya dokun. Haftalar pazartesi başlar.';
  $('#listeBaslik').textContent = tt ? 'En çok izlenen 5 video' : tur === 'gun' ? 'O gün yayınlanan videolar' : 'O hafta yayınlananların en iyileri';
  (tt ? alan : cubuk)(L, r, i); liste(r);
}
function cubuk(L, r, i) {
  const g = $('#grafik'), W = Math.max(260, g.clientWidth), H = 210, n = tur === 'gun' ? 14 : 8, son = Math.max(i + 1, L.length - Math.floor((L.length - 1 - i) / n) * n), S = L.slice(Math.max(0, son - n), son);
  const a = Math.min(76, W / S.length), x0 = (W - a * S.length) / 2, bw = Math.min(46, a * .72), ust = Math.max(1, ...S.map((q) => q.izlenme)), Y = (q) => H - 40 - (H - 64) * q / ust;
  const s = sv('svg', {viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': S.map((q) => `${kisa(q.bas)} ${tam(q.izlenme)}`).join(', ')});
  s.append(sv('line', {x1: 0, x2: W, y1: H - 40, y2: H - 40, stroke: 'var(--cizgi)'}));
  S.forEach((q, k) => {
    const x = x0 + a * (k + .5), on = q === r, y = Math.min(Y(q.izlenme), H - 43);
    s.append(sv('rect', {x: x - bw / 2, y, width: bw, height: H - 40 - y, rx: 4, fill: on ? 'var(--vurgu)' : 'var(--bar)'}));
    if (a >= 40 || on || q.izlenme === ust) { const yan = a < 40 ? S.slice(Math.max(0, k - 1), k + 2) : [q]; s.append(sv('text', {class: on ? 'on' : '', x: Math.max(20, Math.min(W - 20, x)), y: Math.min(H - 43, ...yan.map((z) => Y(z.izlenme))) - 7, 'text-anchor': 'middle'}, oz(q.izlenme))); }
    s.append(sv('text', {class: on ? 'on' : '', x, y: H - 22, 'text-anchor': 'middle'}, a >= 46 ? kisa(q.bas) : T(q.bas).getUTCDate()));
    if (a < 46 && (k === 0 || T(q.bas).getUTCDate() <= (tur === 'gun' ? 1 : 7))) s.append(sv('text', {x, y: H - 6, 'text-anchor': 'middle'}, AY[T(q.bas).getUTCMonth()]));
    const h = sv('rect', {x: x - a / 2, y: 0, width: a, height: H, fill: 'transparent'}); h.addEventListener('click', () => { secili = q === L[L.length - 1] ? '' : q.anahtar; ciz(); }); s.append(h);
  });
  g.replaceChildren(s);
}
function alan() {
  const g = $('#grafik'), W = Math.max(260, g.clientWidth), H = 210; let t = 0;
  const N = D.gunler.map((r) => ({gun: r.gun, t: (t += r.izlenme), canli: r.canli})), X = (k) => 4 + (W - 14) * k / Math.max(1, N.length - 1), Y = (q) => H - 28 - (H - 50) * q / t;
  const s = sv('svg', {viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `Toplam izlenme ${tam(t)} oldu`}), bas = 10 ** Math.floor(Math.log10(t)), adim = [1, 2, 5, 10].map((k) => k * bas / 2).find((k) => t / k <= 3.5) || bas * 5;
  for (let q = 0; q <= t; q += adim) { s.append(sv('line', {x1: 0, x2: W, y1: Y(q), y2: Y(q), stroke: 'var(--cizgi)'})); if (q) s.append(sv('text', {x: 0, y: Y(q) - 5}, oz(q))); }
  const yol = N.map((d, k) => `${k ? 'L' : 'M'}${X(k).toFixed(1)} ${Y(d.t).toFixed(1)}`).join('');
  s.append(sv('path', {d: `${yol}L${X(N.length - 1)} ${Y(0)}L${X(0)} ${Y(0)}Z`, fill: 'var(--bar)', opacity: .55}), sv('path', {d: yol, fill: 'none', stroke: 'var(--vurgu)', 'stroke-width': 3, 'stroke-linejoin': 'round', 'stroke-linecap': 'round'}));
  const atla = Math.max(1, Math.ceil(N.length / Math.max(2, Math.floor(W / 84))));
  for (let k = N.length - 1; k >= 0; k -= atla) s.append(sv('text', {x: X(k), y: H - 7, 'text-anchor': k === N.length - 1 ? 'end' : k === 0 ? 'start' : 'middle'}, kisa(N[k].gun)));
  const nk = sv('circle', {r: 6, fill: 'var(--vurgu)', cx: X(N.length - 1), cy: Y(t)}); s.append(nk);
  const b = el('div', {class: 'balon', hidden: true}); g.replaceChildren(s, b);
  const gel = (e) => {
    const o = s.getBoundingClientRect(), k = Math.max(0, Math.min(N.length - 1, Math.round(((e.clientX - o.left) / o.width * W - 4) / (W - 14) * (N.length - 1)))), d = N[k];
    nk.setAttribute('cx', X(k)); nk.setAttribute('cy', Y(d.t)); b.hidden = false; b.replaceChildren(uzun(d.gun) + ' sonunda', el('b', {}, `${d.canli ? '~' : ''}${tam(d.t)} izlenme`));
    const z = o.width / W; b.style.left = Math.max(0, Math.min(o.width - b.offsetWidth, X(k) * z - b.offsetWidth / 2)) + 'px'; b.style.top = Math.max(0, Y(d.t) * z - b.offsetHeight - 12) + 'px';
  };
  s.addEventListener('pointerdown', gel); s.addEventListener('pointermove', gel);
}
function liste(r) {
  const V = D.videolar.filter((v) => v.tarih >= r.bas && v.tarih <= r.bit).slice(0, 5), ust = V.length ? V[0].izlenme || 1 : 1;
  $('#liste').replaceChildren(...(V.length ? V.map((v) => {
    const d = el('span'); d.style.width = Math.max(1, v.izlenme / ust * 100) + '%';
    return el('li', {}, el('a', {href: 'https://www.youtube.com/shorts/' + encodeURIComponent(v.id), target: '_blank', rel: 'noopener'}, el('strong', {}, v.baslik), el('em', {}, tam(v.izlenme)), el('small', {}, kisa(v.tarih)), el('i', {}, d)));
  }) : [el('li', {class: 'soluk'}, 'Bu dönemde yayınlanan video yok.')]));
}

// ---------- akis ----------
const uyar = (m) => { $('#uyari').hidden = !m; $('#uyari').textContent = m || ''; };
function goster(v) { D = hazirla(v); $('#kilit').hidden = true; $('#uyg').hidden = false; ciz(); uyar(Date.now() - new Date(v.guncellendi) > 3 * 36e5 ? 'Bu veriler 3 saatten eski. Düzelmezse Google\'daki saatlik güncelleme durmuş olabilir.' : ''); }
function kilitle(not) { D = null; $('#uyg').hidden = true; $('#kilit').hidden = false; $('#kilitNot').textContent = not || ''; }
async function yenile() {
  if (!anahtar) return; sonDeneme = Date.now(); $('#yenile').classList.add('don');
  try {
    ham = await getir();
    const v = ham.split('.')[1] === anahtar.tuz ? await ac(ham, b64(anahtar.k)) : null;
    if (!v) { anahtar = null; sakla.sil('anahtar'); sakla.sil('veri'); kilitle('Şifre değişmiş. Yeni şifreyi gir.'); return; }
    sakla.koy('veri', v); goster(v);
  } catch (e) { uyar(navigator.onLine === false ? 'İnternet yok. En son kaydedilen sayıları görüyorsun.' : 'Veri şu an alınamadı. En son kaydedilen sayıları görüyorsun.'); if (!D) kilitle('Veri alınamadı. İnternetini kontrol edip tekrar dene.'); } finally { $('#yenile').classList.remove('don'); }
}
$('#kilitForm').addEventListener('submit', async (e) => {
  e.preventDefault(); const s = $('#sifre').value.trim(); if (!s) { $('#kilitNot').textContent = 'Şifreyi yaz.'; return; }
  $('#gir').disabled = true; $('#kilitNot').textContent = '';
  try {
    ham = await getir(); const p = ham.split('.'), k = await turet(s, b64(p[1]), Number(p[2])), v = await ac(ham, k);
    if (!v) { $('#kilitNot').textContent = 'Şifre yanlış. Kontrol edip tekrar dene.'; return; }
    anahtar = {tuz: p[1], k: metne(k)}; sakla.koy('anahtar', anahtar); sakla.koy('veri', v); $('#sifre').value = ''; goster(v);
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  } catch (x) { $('#kilitNot').textContent = 'Veri alınamadı. İnternetini kontrol edip tekrar dene.'; } finally { $('#gir').disabled = false; }
});
$('#goster').addEventListener('change', (e) => { $('#sifre').type = e.target.checked ? 'text' : 'password'; });
$('#yenile').addEventListener('click', yenile);
$('#onceki').addEventListener('click', () => { const s = secim(); if (s.L[s.i - 1]) { secili = s.L[s.i - 1].anahtar; ciz(); } });
$('#sonraki').addEventListener('click', () => { const s = secim(), n = s.L[s.i + 1]; if (n) { secili = s.i + 1 === s.L.length - 1 ? '' : n.anahtar; ciz(); } });
$$('.alt button').forEach((b) => b.addEventListener('click', () => { tur = b.dataset.tur; secili = ''; sakla.koy('tur', tur); ciz(); scrollTo(0, 0); }));
$('#cik').addEventListener('click', () => { anahtar = null; ['anahtar', 'veri'].forEach(sakla.sil); kilitle(''); });
let gen = innerWidth; addEventListener('resize', () => { if (innerWidth !== gen) { gen = innerWidth; ciz(); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - sonDeneme > 6e4) yenile(); });
setInterval(() => { if (!document.hidden) yenile(); }, 5 * 6e4);
{ const h = (z) => Number(new Intl.DateTimeFormat('en-GB', {timeZone: z, hour: '2-digit', hour12: false}).format(new Date())) % 24; $('#gunBasi').textContent = String((h('Europe/Istanbul') - h('America/Los_Angeles') + 24) % 24).padStart(2, '0') + '.00'; }
if (anahtar) { const v = sakla.al('veri'); if (v) goster(v); else $('#uyg').hidden = false; yenile(); } else kilitle('');
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
