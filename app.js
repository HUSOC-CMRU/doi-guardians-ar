// The Doi Guardians AR — ลำดับใน CARDS ต้องตรงกับลำดับภาพใน targets.mind
const CARDS = [
  ['น้ำใส', 'พลังงานสะอาด'], ['ภูผา', 'ปลูกป่า'], ['เฟิร์น', 'ทำความสะอาดอากาศ'],
  ['แชมป์', 'ดับไฟป่า'], ['ใบบัว', 'เกษตรยั่งยืน'],
  ['Atom', 'ฟื้นฟูธรรมชาติ'], ['Circle man', 'ดับไฟป่า'], ['Clean Girl', 'ปลูกต้นไม้และจัดการขยะ'],
  ['Cyber Sphere', 'ดับเพลิงจุดลาม'], ['Eco man', 'สร้างแนวป้องกันไฟ'], ['Forest Hero', 'ปกป้องป่าและผู้คน'],
  ['Power Jungle', 'ปลูกป่าในวงกว้าง'], ['Power Protect Girl', 'ปลูกต้นไม้และฟื้นฟูอากาศ'],
  ['Power Water Girl', 'สร้างพลังน้ำ'], ['Rose', 'ปลูกต้นไม้'], ['ต้นหอม', 'ใส่แมสก์กันควัน'],
  ['น้องตานี', 'สร้างแนวกันไฟ'], ['น้องตาหวาน', 'ปลูกต้นไม้และทำเขื่อนกันไฟ'], ['มีนา', 'ปลูกต้นไม้'],
  ['ฮาบิ', 'ฟื้นฟูป่า'], ['แฟรงค์', 'ดับเพลิง'], ['แรงโก้', 'ปล่อยพลังน้ำ'],
];
const MAIN = 5, CLIP_W = 270, CLIP_H = 480;
const $ = id => document.getElementById(id);
const body = document.body, camera = $('camera'), clip = $('clip');
const view = $('view'), viewCtx = view.getContext('2d'), overlay = $('overlay'), overlayCtx = overlay.getContext('2d');
// ภาพย่อที่ใช้จดจำการ์ด เล็กกว่าภาพกล้องเพื่อให้มือถือทำงานทัน
const proc = document.createElement('canvas'), procCtx = proc.getContext('2d'), PROC_LONG = 800;
const file = i => `media/${String(i + 1).padStart(2, '0')}`;

let controller = null, shown = -1, playing = -1, returnTo = 'home', session = 0, wake = null;

const screen = name => { body.dataset.screen = name; };

/* ---------- คลิป ---------- */
function setSound(on) {
  clip.muted = !on;
  $('sound').textContent = on ? 'เสียง: เปิด' : 'เสียง: ปิด';
  $('sound').setAttribute('aria-pressed', on);
}
async function play(i) {
  if (playing !== i) { playing = i; overlayCtx.clearRect(0, 0, overlay.width, overlay.height); clip.src = file(i) + '.mp4'; }
  $('name').textContent = CARDS[i][0];
  $('role').textContent = CARDS[i][1];
  try { await clip.play(); }
  catch (e) {
    // เบราว์เซอร์ไม่ให้เล่นพร้อมเสียง จึงเล่นแบบปิดเสียงแทน
    if (e.name === 'NotAllowedError') { setSound(false); clip.play().catch(() => {}); }
  }
}

/* ---------- วางคลิปทับการ์ด ---------- */
// แปลงสี่เหลี่ยม w×h ให้ลงบนจุดมุมทั้งสี่ (บนซ้าย บนขวา ล่างขวา ล่างซ้าย)
function quadTransform(w, h, [a, b, c, d]) {
  const dx1 = b[0] - c[0], dx2 = d[0] - c[0], dx3 = a[0] - b[0] + c[0] - d[0];
  const dy1 = b[1] - c[1], dy2 = d[1] - c[1], dy3 = a[1] - b[1] + c[1] - d[1];
  const k = dx1 * dy2 - dx2 * dy1;
  const g = (dx3 * dy2 - dx2 * dy3) / k, i = (dx1 * dy3 - dx3 * dy1) / k;
  const m = [
    (b[0] - a[0] + g * b[0]) / w, (b[1] - a[1] + g * b[1]) / w, 0, g / w,
    (d[0] - a[0] + i * d[0]) / h, (d[1] - a[1] + i * d[1]) / h, 0, i / h,
    0, 0, 1, 0, a[0], a[1], 0, 1];
  return `matrix3d(${m.map(n => n.toFixed(8)).join()})`;
}
function place(world, [mw, mh]) {
  const P = controller.getProjectionMatrix(), vw = proc.width, vh = proc.height;
  const W = innerWidth, H = innerHeight, s = Math.max(W / vw, H / vh);
  // เผื่อคลิปกว้างกว่าการ์ดเล็กน้อย ให้คลุมขอบการ์ดพอดี
  const x0 = -mw * .025, x1 = mw * 1.025, ch = (x1 - x0) * CLIP_H / CLIP_W, y0 = (mh - ch) / 2;
  const point = (x, y) => {
    const v = [0, 1, 2, 3].map(r => world[r] * x + world[r + 4] * y + world[r + 12]);
    const q = [0, 1, 3].map(r => P[r] * v[0] + P[r + 4] * v[1] + P[r + 8] * v[2] + P[r + 12] * v[3]);
    return [W / 2 + q[0] / q[2] * vw / 2 * s, H / 2 - q[1] / q[2] * vh / 2 * s];
  };
  overlay.style.transform = quadTransform(CLIP_W, CLIP_H,
    [point(x0, y0 + ch), point(x1, y0 + ch), point(x1, y0), point(x0, y0)]);
}
function lost() {
  shown = -1;
  body.classList.remove('found');
  if (body.dataset.screen === 'scan') clip.pause();
}

/* ---------- วาดภาพกล้องและคลิปลง canvas ---------- */
// ไม่แสดง <video> โดยตรง เพราะ Safari บน iPhone วางภาพผิดตำแหน่งขณะเครื่องประมวลผลหนัก
let drawing = 0;
const cameraAspect = () => camera.videoWidth / camera.videoHeight;
function sizeProc() {
  const k = PROC_LONG / Math.max(camera.videoWidth, camera.videoHeight);
  proc.width = Math.round(camera.videoWidth * k);
  proc.height = Math.round(camera.videoHeight * k);
  procCtx.drawImage(camera, 0, 0, proc.width, proc.height);
}
function draw() {
  if (body.dataset.screen !== 'scan') { drawing = 0; return; }
  drawing = requestAnimationFrame(draw);
  if (camera.readyState < 2 || !camera.videoWidth) return;
  const d = Math.min(devicePixelRatio || 1, 2), W = Math.round(innerWidth * d), H = Math.round(innerHeight * d);
  if (view.width !== W || view.height !== H) { view.width = W; view.height = H; }
  const vw = camera.videoWidth, vh = camera.videoHeight, s = Math.max(W / vw, H / vh);
  viewCtx.drawImage(camera, (W - vw * s) / 2, (H - vh * s) / 2, vw * s, vh * s);
  if (tracking) {
    // หมุนจอ หรือ iPhone เปลี่ยนแนวภาพหลังเปิดกล้อง ต้องเริ่มระบบจดจำใหม่
    if (Math.abs(cameraAspect() - proc.width / proc.height) > .02) { restart(); return; }
    procCtx.drawImage(camera, 0, 0, proc.width, proc.height);
  }
  if (shown >= 0 && clip.readyState >= 2) overlayCtx.drawImage(clip, 0, 0, overlay.width, overlay.height);
}
const startDrawing = () => { if (!drawing) drawing = requestAnimationFrame(draw); };

/* ---------- กล้องและการจดจำการ์ด ---------- */
const libReady = () => import('./lib/mindar-image.prod.js');
let targets = null, tracking = false;
const loadTargets = () => targets ||= fetch('targets.mind').then(r => {
  if (!r.ok) throw new Error('targets ' + r.status);
  return r.arrayBuffer();
}).catch(e => { targets = null; throw e; });
const nextPaint = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));

async function track(id) {
  $('hint').textContent = 'กำลังโหลดข้อมูลการ์ด…';
  body.classList.add('loading');
  const [{ Controller }, data] = await Promise.all([libReady(), loadTargets()]);
  if (id !== session) return;
  $('hint').textContent = 'เกือบพร้อมแล้ว ภาพอาจหยุดนิ่งสักครู่';
  await nextPaint();
  if (id !== session) return;
  sizeProc();
  tracking = true;
  let sizes = [];
  const c = new Controller({
    inputWidth: proc.width, inputHeight: proc.height,
    maxTrack: 1, warmupTolerance: 2, missTolerance: 8,
    onUpdate(e) {
      if (e.type !== 'updateMatrix' || c !== controller || body.dataset.screen !== 'scan') return;
      if (!e.worldMatrix) { if (e.targetIndex === shown) lost(); return; }
      place(e.worldMatrix, sizes[e.targetIndex]);
      if (shown !== e.targetIndex) {
        shown = e.targetIndex;
        body.classList.add('found');
        play(shown);
      }
    },
  });
  sizes = c.addImageTargetsFromBuffer(data.slice(0)).dimensions;
  controller = c;
  await nextPaint();
  if (id !== session) return;
  c.dummyRun(proc);
  c.processVideo(proc);
  body.classList.remove('loading');
  $('hint').textContent = 'วางการ์ดให้อยู่ในกรอบ';
}
function stopTracking() {
  tracking = false;
  body.classList.remove('loading');
  if (controller) { controller.dispose(); controller = null; }
  lost();
}
function restart() {
  const id = ++session;
  stopTracking();
  startDrawing();
  track(id).catch(e => { if (id !== session) return; console.error(e); stopCamera(); problem(); });
}
function stopCamera() {
  session++;
  stopTracking();
  camera.srcObject?.getTracks().forEach(t => t.stop());
  camera.srcObject = null;
  wake?.release?.().catch(() => {}); wake = null;
}
async function startCamera() {
  stopCamera();
  const id = session;
  $('hint').textContent = 'กำลังเปิดกล้อง…';
  viewCtx.clearRect(0, 0, view.width, view.height);
  screen('scan');
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('', 'NoCameraAPI');
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
    });
    if (id !== session) { stream.getTracks().forEach(t => t.stop()); return; }
    camera.srcObject = stream;
    await new Promise(r => camera.readyState >= 2 ? r() : camera.addEventListener('loadeddata', r, { once: true }));
    await camera.play();
    if (id !== session) return;
    startDrawing();
    await track(id);
    if (id !== session) return;
    wake = await navigator.wakeLock?.request('screen').catch(() => null);
  } catch (e) {
    if (id !== session) return;
    console.error(e);
    stopCamera();
    problem(e.name);
  }
}
function problem(kind) {
  const [title, text] = {
    NotAllowedError: ['ยังไม่ได้อนุญาตให้ใช้กล้อง', 'กดอนุญาตกล้องให้เว็บนี้ในการตั้งค่าของเบราว์เซอร์ แล้วลองอีกครั้ง'],
    NotFoundError: ['ไม่พบกล้อง', 'เปิดหน้านี้ด้วยมือถือหรืออุปกรณ์ที่มีกล้อง'],
    NotReadableError: ['กล้องกำลังถูกใช้งาน', 'ปิดแอปอื่นที่ใช้กล้องอยู่ แล้วลองอีกครั้ง'],
    NoCameraAPI: ['หน้านี้เปิดกล้องไม่ได้', 'เปิดลิงก์ด้วย Chrome หรือ Safari และตรวจว่าลิงก์ขึ้นต้นด้วย https://\nถ้าเปิดจาก Facebook หรือ LINE ให้กดเมนูแล้วเลือกเปิดในเบราว์เซอร์'],
  }[kind] || ['เปิดระบบส่องการ์ดไม่สำเร็จ', 'ตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง'];
  $('pTitle').textContent = title; $('pText').textContent = text;
  screen('problem');
}

/* ---------- ปุ่ม ---------- */
$('start').onclick = $('retry').onclick = () => {
  // ปลดล็อกการเล่นเสียงบนมือถือ ต้องทำขณะผู้ใช้แตะปุ่ม
  clip.src = file(0) + '.mp4'; playing = 0;
  clip.play().catch(() => {}); clip.pause();
  startCamera();
};
$('openList').onclick = $('pList').onclick = () => { screen('list'); scrollTo(0, 0); };
$('openManual').onclick = () => { screen('manual'); scrollTo(0, 0); };
$('openAbout').onclick = () => { screen('about'); scrollTo(0, 0); };
$('openVideos').onclick = () => { screen('videos'); scrollTo(0, 0); };
const films = [...document.querySelectorAll('#videos video')];
const pauseFilms = except => films.forEach(v => { if (v !== except) v.pause(); });
films.forEach(v => v.addEventListener('play', () => pauseFilms(v)));
document.querySelectorAll('.film button').forEach(b => b.onclick = () => {
  const v = b.previousElementSibling;
  b.parentElement.classList.add('on');
  v.controls = true;
  v.play().catch(() => {});
});
$('sound').onclick = () => setSound(clip.muted);
function openPlayer(i, from) {
  returnTo = from;
  screen('play');
  play(i);
}
$('full').onclick = () => { if (shown >= 0) openPlayer(shown, 'scan'); };
$('back').onclick = () => {
  const now = body.dataset.screen;
  if (now === 'play') {
    clip.pause();
    lost();
    screen(returnTo);
    if (returnTo === 'scan') startDrawing();
  } else { stopCamera(); clip.pause(); pauseFilms(); screen('home'); scrollTo(0, 0); }
};

CARDS.forEach(([name], i) => {
  const b = document.createElement('button'), img = new Image(), t = document.createElement('span');
  b.type = 'button'; img.loading = 'lazy'; img.alt = ''; img.src = file(i) + 's.jpg'; t.textContent = name;
  b.append(img, t);
  b.onclick = () => openPlayer(i, 'list');
  $(i < MAIN ? 'gridMain' : 'gridHelp').append(b);
});

// พักแอปแล้วกลับมา กล้องบนมือถือมักหยุด จึงเปิดใหม่
document.addEventListener('visibilitychange', () => {
  if (document.hidden) clip.pause();
  else if (body.dataset.screen === 'scan') startCamera();
  else if (body.dataset.screen === 'play') clip.play().catch(() => {});
});

// เบราว์เซอร์ใน LINE เปิดกล้องไม่ได้ทุกเครื่อง ให้เปิดเบราว์เซอร์หลักแทน
if (/\bLine\//i.test(navigator.userAgent) && !/openExternalBrowser/.test(location.search))
  location.replace(location.pathname + '?openExternalBrowser=1');
// โหลดระบบจดจำล่วงหน้า กดปุ่มแล้วจะเริ่มได้เร็ว
addEventListener('load', () => setTimeout(() => { libReady().catch(() => {}); loadTargets().catch(() => {}); }, 400));
