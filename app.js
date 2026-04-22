/* ================================================================
   純喫茶ロク — app.js
   ================================================================ */

const STORAGE_KEY = "kissa-roku-v2";

const COVER_OPTIONS = ["classic", "cream-soda", "napolitan", "pudding", "morning"];

/* ------- Small inline SVG icons for UI (not stickers) ------- */
const UI_ICONS = {
  cup: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="none">
    <path d="M5 9 L6 17 Q6 19 8 19 L15 19 Q17 19 17 17 L18 9 Z" fill="#c43f2a" stroke="#1a1410" stroke-width="1.4"/>
    <path d="M17 11 Q20 11 20 14 Q20 17 17 17" fill="none" stroke="#1a1410" stroke-width="1.4"/>
    <path d="M8 5 Q9 7 8 9 M12 5 Q13 7 12 9" stroke="#8b5a2b" stroke-width="1" fill="none" stroke-linecap="round"/>
  </svg>`,
  google: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="none">
    <circle cx="12" cy="12" r="9" fill="#fff8e7" stroke="#1a1410" stroke-width="1.5"/>
    <path d="M12 7 Q17 7 17 12 Q17 17 12 17 Q7 17 7 12 Q7 7 12 7 Z M12 9.5 Q9.5 9.5 9.5 12 Q9.5 14.5 12 14.5 Q14.5 14.5 14.5 12 L12 12" fill="#c43f2a" stroke="#1a1410" stroke-width="1"/>
  </svg>`,
  map: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="none">
    <path d="M12 3 Q17 3 17 8 Q17 13 12 21 Q7 13 7 8 Q7 3 12 3 Z" fill="#c43f2a" stroke="#1a1410" stroke-width="1.5"/>
    <circle cx="12" cy="8" r="2.3" fill="#fff8e7" stroke="#1a1410" stroke-width="1.2"/>
  </svg>`,
  fork: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="none">
    <path d="M6 3 L6 10 Q6 11 7 11 L7 21" stroke="#1a1410" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    <path d="M4 3 L4 8 M8 3 L8 8" stroke="#1a1410" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M16 3 Q14 5 14 9 Q14 13 16 13 L16 21" stroke="#1a1410" stroke-width="1.6" fill="none" stroke-linecap="round"/>
  </svg>`,
  chat: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="none">
    <path d="M3 6 Q3 4 5 4 L19 4 Q21 4 21 6 L21 15 Q21 17 19 17 L10 17 L6 21 L6 17 L5 17 Q3 17 3 15 Z" fill="#fff8e7" stroke="#1a1410" stroke-width="1.5" stroke-linejoin="round"/>
    <circle cx="8" cy="10.5" r="1" fill="#1a1410"/>
    <circle cx="12" cy="10.5" r="1" fill="#1a1410"/>
    <circle cx="16" cy="10.5" r="1" fill="#1a1410"/>
  </svg>`,
  insta: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="none">
    <rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="#1a1410" stroke-width="1.6"/>
    <circle cx="12" cy="12" r="4.2" fill="none" stroke="#1a1410" stroke-width="1.6"/>
    <circle cx="17" cy="7" r="1" fill="#1a1410"/>
  </svg>`,
  x: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="none">
    <path d="M4 4 L20 20 M20 4 L4 20" stroke="#1a1410" stroke-width="2" stroke-linecap="round"/>
  </svg>`,
};

/* ---------------- State ---------------- */
let state = loadState();
let currentPage = 0;
let editingId = null;
let photoDataUrl = null;
let photoAspect = null;   // naturalWidth / naturalHeight of uploaded photo

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    return { ...defaultState(), ...parsed };
  } catch { return defaultState(); }
}
function defaultState() { return { cover: "classic", entries: [] }; }
function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    if (e.name === "QuotaExceededError" || e.code === 22) {
      showToast("写真が大きすぎて保存できませんでした。写真なしで保存します。");
      // Strip photos and retry
      const stripped = { ...state, entries: state.entries.map(en => ({ ...en, photo: null })) };
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(stripped)); } catch {}
    }
  }
}

/** 画像を最大幅 MAX_W にリサイズし JPEG 圧縮。{dataUrl, aspect} を返す */
async function compressPhoto(dataUrl, maxW = 900, quality = 0.78) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const aspect = img.naturalWidth / img.naturalHeight;
      const scale = Math.min(1, maxW / img.naturalWidth);
      const w = Math.round(img.naturalWidth * scale);
      const h = Math.round(img.naturalHeight * scale);
      const canvas = document.createElement("canvas");
      canvas.width = w; canvas.height = h;
      canvas.getContext("2d").drawImage(img, 0, 0, w, h);
      resolve({ dataUrl: canvas.toDataURL("image/jpeg", quality), aspect });
    };
    img.onerror = () => resolve({ dataUrl, aspect: 1 }); // fallback: square
    img.src = dataUrl;
  });
}

function showToast(msg) {
  let t = document.getElementById("app-toast");
  if (!t) {
    t = document.createElement("div");
    t.id = "app-toast";
    document.body.appendChild(t);
  }
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.remove("show"), 3500);
}

/* ---------------- Utilities ---------------- */
function escapeHtml(s) {
  if (s == null) return "";
  return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));
}
function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
function formatDateJP(iso) {
  if (!iso) return "";
  const d = new Date(iso + "T00:00");
  if (isNaN(d)) return iso;
  return `${d.getFullYear()}年 ${d.getMonth() + 1}月 ${d.getDate()}日`;
}
function romanize(s) {
  if (!s) return "— KISSATEN —";
  return "— " + s.replace(/\s+/g, " ").toUpperCase() + " —";
}

/**
 * 写真のアスペクト比（幅÷高さ）からフレームクラスを返す
 *  ≤0.85  → fr-portrait  （縦長：クラシック写真）
 *  ≤1.15  → fr-square    （正方形：ポラロイド）
 *  ≤1.7   → fr-landscape （横長：フィルム写真）
 *  >1.7   → fr-wide      （超横長：シネマスコープ）
 */
function getPhotoFrameClass(aspect) {
  if (!aspect || aspect <= 0) return "fr-portrait";
  if (aspect <= 0.85) return "fr-portrait";
  if (aspect <= 1.15) return "fr-square";
  if (aspect <= 1.70) return "fr-landscape";
  return "fr-wide";
}

/* ---------------- Intro screen ---------------- */
const introScreen = document.getElementById("intro-screen");
let introDone = false;
function endIntro() {
  if (introDone) return;
  introDone = true;
  introScreen.classList.add("fade-out");
  setTimeout(() => {
    introScreen.classList.remove("active");
    introScreen.hidden = true;
    document.getElementById("cover-screen").classList.add("active");
  }, 550);
}
const btnSkipIntro = document.getElementById("btn-skip-intro");
const btnOpenIntro = document.getElementById("btn-open-intro");
if (btnSkipIntro) btnSkipIntro.addEventListener("click", endIntro);
if (btnOpenIntro) btnOpenIntro.addEventListener("click", endIntro);
const introAutoTimer = setTimeout(endIntro, 7000);

/* ---------------- Cover screen ---------------- */
const body = document.body;
body.dataset.cover = state.cover;

function renderCoffeeMeter(animate = false) {
  const meter = document.getElementById('coffee-meter');
  if (!meter) return;
  const count = state.entries.length;
  const pips = meter.querySelectorAll('.coffee-meter-pip');
  pips.forEach((pip, i) => {
    const wasFilled = pip.classList.contains('filled');
    const willFill  = i < count;
    pip.classList.toggle('filled', willFill);
    // Animate newly filled pip
    if (animate && willFill && !wasFilled) {
      pip.classList.remove('pip-pop');
      void pip.offsetWidth;
      pip.classList.add('pip-pop');
      pip.addEventListener('animationend', () => pip.classList.remove('pip-pop'), { once: true });
    }
  });
  const label = meter.querySelector('.coffee-meter-label');
  if (label) label.textContent = `${count} 軒`;
}
renderCoffeeMeter();

// Populate cover illustrations (data-ill="name")
document.querySelectorAll("[data-ill]").forEach(el => {
  const name = el.dataset.ill;
  if (ILL[name]) el.innerHTML = ILL[name];
});

const coverPicker = document.getElementById("cover-picker");

function updatePickerActive() {
  document.querySelectorAll(".picker-item").forEach((btn, i) => {
    btn.style.setProperty("--pi", i);
    btn.dataset.active = btn.dataset.cover === state.cover ? "true" : "false";
  });
}

document.getElementById("btn-change-cover").addEventListener("click", () => {
  updatePickerActive();
  coverPicker.hidden = false;
});
document.getElementById("btn-close-picker").addEventListener("click", () => coverPicker.hidden = true);
coverPicker.addEventListener("click", (e) => { if (e.target === coverPicker) coverPicker.hidden = true; });

document.querySelectorAll(".picker-item").forEach(btn => {
  btn.addEventListener("click", () => {
    const c = btn.dataset.cover;
    if (!COVER_OPTIONS.includes(c)) return;
    state.cover = c;
    body.dataset.cover = c;
    saveState();
    updatePickerActive();
    coverPicker.hidden = true;
  });
});

document.getElementById("btn-open-book").addEventListener("click", () => {
  showScreen("zine-screen");
  renderZine();
  showPage(0);
});
document.getElementById("btn-back-cover").addEventListener("click", () => showScreen("cover-screen"));

function showScreen(id) {
  document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
  document.getElementById(id).classList.add("active");
}

/* ---------------- ZINE rendering ---------------- */
const zineBook = document.getElementById("zine-book");
const pageIndicator = document.getElementById("page-indicator");
const btnPrev = document.getElementById("btn-prev");
const btnNext = document.getElementById("btn-next");

function renderZine() {
  zineBook.innerHTML = "";

  // Title page
  const title = document.createElement("div");
  title.className = "zine-page title-page";
  title.innerHTML = `
    <div class="title-inner">
      <div class="title-kana">純喫茶めぐり手帖</div>
      <h2 class="title-main">ロク</h2>
      <div class="title-sub">— KISSATEN &nbsp; JOURNAL —</div>
      <div class="big-ill">${ILL.coffee}</div>
      <div class="tagline">いちど行ったら、忘れない</div>
      <div class="stats">これまで ${state.entries.length} 軒 記録</div>
    </div>
  `;
  zineBook.appendChild(title);

  state.entries.forEach((entry, idx) => {
    zineBook.appendChild(buildEntryPage(entry, idx));
  });

  if (state.entries.length === 0) {
    const empty = document.createElement("div");
    empty.className = "zine-page empty-page";
    empty.innerHTML = `
      <div class="empty-inner">
        <div class="ill-lg">${ILL.coffee}</div>
        <h3>まだ記録なし</h3>
        <p>右上の「＋」から<br/>最初の一軒を綴じよう</p>
      </div>
    `;
    zineBook.appendChild(empty);
  }

  updatePageIndicator();
}

function buildEntryPage(entry, idx) {
  const page = document.createElement("div");
  page.className = "zine-page";
  page.dataset.entryId = entry.id;

  const rating = entry.rating || 0;
  const cupsHtml = Array.from({ length: 5 }, (_, i) =>
    `<span class="cup ${i < rating ? "" : "off"}">${UI_ICONS.cup}</span>`
  ).join("");
  const dateStr = entry.date ? formatDateJP(entry.date) : "—";

  const left = document.createElement("div");
  left.className = "page-left";
  left.innerHTML = `
    <div class="menu-header">
      <div class="menu-no">No. ${String(idx + 1).padStart(3, "0")} — ENTRY</div>
      <div class="menu-date">${escapeHtml(dateStr)}</div>
      <div class="menu-store">${escapeHtml(entry.storeName || "無題の喫茶店")}</div>
      <div class="menu-store-en">${romanize(entry.storeName)}</div>
    </div>
    <div class="menu-body">
      <div class="section-head">注文 &nbsp; MENU</div>
      <div class="menu-list">${escapeHtml(entry.menu || "—")}</div>

      <div class="section-head">評価 &nbsp; RATING</div>
      <div class="menu-rating">${cupsHtml}</div>

      <div class="section-head">おぼえがき &nbsp; NOTES</div>
      <div class="menu-memo">${escapeHtml(entry.memo || "—")}</div>

      <div class="menu-actions">
        <button class="chip-btn" data-act="search">◆ 店を調べる</button>
        <button class="chip-btn" data-act="edit">◆ 編集</button>
        <button class="chip-btn" data-act="delete">◆ 削除</button>
      </div>
    </div>
  `;

  const frameClass = entry.photo ? getPhotoFrameClass(entry.photoAspect) : "";
  const polaroidCap = frameClass === "fr-square"
    ? `<div class="polaroid-cap">${escapeHtml((entry.storeName || "").slice(0, 14))}</div>` : "";

  const right = document.createElement("div");
  right.className = "page-right";
  right.innerHTML = `
    <div class="photo-frame ${frameClass} ${entry.photo ? "" : "empty"}">
      <div class="photo-tape"></div>
      ${entry.photo ? `<img src="${entry.photo}" alt="${escapeHtml(entry.storeName)}" />` : ""}
      ${polaroidCap}
    </div>
    <div class="page-stamp">
      <div class="stamp-top">VISITED</div>
      <div class="stamp-line"></div>
      <div class="stamp-main">ロク<br/>No.${String(idx + 1).padStart(3, "0")}</div>
      <div class="stamp-line"></div>
      <div class="stamp-bot">記録済</div>
    </div>
    <div class="sticker-layer" data-entry-id="${entry.id}"></div>
    <div class="page-tools">
      <button class="icon-btn small" data-act="add-sticker" title="ステッカーを貼る">◆</button>
      <button class="icon-btn small" data-act="clear-stickers" title="はがす">⌫</button>
    </div>
  `;

  page.appendChild(left);
  page.appendChild(right);

  const layer = right.querySelector(".sticker-layer");
  (entry.stickers || []).forEach(st => layer.appendChild(buildSticker(st, entry.id)));

  left.querySelectorAll(".chip-btn").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const act = btn.dataset.act;
      if (act === "search") openSearch(entry);
      if (act === "edit") openEditor(entry.id);
      if (act === "delete") deleteEntry(entry.id);
    });
  });
  right.querySelectorAll(".page-tools .icon-btn").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const act = btn.dataset.act;
      if (act === "add-sticker") togglePalette(entry.id);
      if (act === "clear-stickers") clearStickers(entry.id);
    });
  });

  return page;
}

function showPage(n) {
  const pages = zineBook.querySelectorAll(".zine-page");
  if (!pages.length) return;
  const prev = currentPage;
  currentPage = clamp(n, 0, pages.length - 1);
  if (prev === currentPage) return;
  // page flip animation
  const prevPage = pages[prev];
  const nextPage = pages[currentPage];
  if (prevPage) {
    prevPage.classList.add("flip-out");
    prevPage.addEventListener("animationend", () => {
      prevPage.classList.remove("active", "flip-out");
    }, { once: true });
  }
  if (nextPage) {
    nextPage.classList.add("flip-in");
    nextPage.addEventListener("animationend", () => {
      nextPage.classList.remove("flip-in");
    }, { once: true });
    nextPage.classList.add("active");
  }
  btnPrev.disabled = currentPage === 0;
  btnNext.disabled = currentPage === pages.length - 1;
  updatePageIndicator();
  hidePalette();
}
function updatePageIndicator() {
  const total = zineBook.querySelectorAll(".zine-page").length;
  pageIndicator.textContent = `${String(currentPage + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`;
}
btnPrev.addEventListener("click", () => showPage(currentPage - 1));
btnNext.addEventListener("click", () => showPage(currentPage + 1));
document.addEventListener("keydown", (e) => {
  if (!document.getElementById("zine-screen").classList.contains("active")) return;
  if (!document.getElementById("editor").hidden) return;
  if (e.key === "ArrowLeft") showPage(currentPage - 1);
  if (e.key === "ArrowRight") showPage(currentPage + 1);
});

/* ---------------- TOC ---------------- */
const tocDrawer = document.getElementById("toc-drawer");
const tocList = document.getElementById("toc-list");
document.getElementById("btn-index").addEventListener("click", () => {
  renderTOC();
  tocDrawer.hidden = false;
});
document.getElementById("btn-close-toc").addEventListener("click", () => tocDrawer.hidden = true);

function renderTOC() {
  tocList.innerHTML = "";
  if (state.entries.length === 0) {
    tocList.innerHTML = `<li style="grid-template-columns:1fr"><em style="font-family: var(--f-hand); color: var(--ink-soft);">まだ空っぽの目次</em></li>`;
    return;
  }
  state.entries.forEach((entry, i) => {
    const li = document.createElement("li");
    li.innerHTML = `
      <span class="toc-no">No.${String(i + 1).padStart(3, "0")}</span>
      <span class="toc-name">${escapeHtml(entry.storeName || "無題")}</span>
      <span class="toc-date">${entry.date ? formatDateJP(entry.date) : ""}</span>
    `;
    li.addEventListener("click", () => {
      tocDrawer.hidden = true;
      showPage(i + 1);
    });
    tocList.appendChild(li);
  });
}

/* ---------------- Editor ---------------- */
const editor = document.getElementById("editor");
const fStore = document.getElementById("f-store");
const fDate = document.getElementById("f-date");
const fMenu = document.getElementById("f-menu");
const fMemo = document.getElementById("f-memo");
const fPhoto = document.getElementById("f-photo");
const fRating = document.getElementById("f-rating");
const photoDrop = document.getElementById("photo-drop");
const photoPreview = document.getElementById("photo-preview");

// Build rating cups
fRating.innerHTML = "";
for (let i = 1; i <= 5; i++) {
  const span = document.createElement("span");
  span.className = "cup";
  span.dataset.v = i;
  span.innerHTML = UI_ICONS.cup;
  span.addEventListener("click", () => setRating(i));
  fRating.appendChild(span);
}
function setRating(v) {
  fRating.dataset.value = v;
  fRating.querySelectorAll(".cup").forEach(s => {
    const sv = parseInt(s.dataset.v, 10);
    const wasOn = s.classList.contains("on");
    const willBeOn = sv <= v;
    s.classList.toggle("on", willBeOn);
    // Cascade-pop each newly filled cup
    if (willBeOn && !wasOn) {
      s.classList.remove("cup-pop");
      void s.offsetWidth; // force reflow to restart animation
      s.classList.add("cup-pop");
      s.addEventListener("animationend", () => s.classList.remove("cup-pop"), { once: true });
    }
  });
}

document.getElementById("btn-add-entry").addEventListener("click", () => openEditor(null));
document.getElementById("btn-close-editor").addEventListener("click", closeEditor);
document.getElementById("btn-cancel-entry").addEventListener("click", closeEditor);
document.getElementById("btn-save-entry").addEventListener("click", saveEntry);
editor.addEventListener("click", (e) => { if (e.target === editor) closeEditor(); });

// Photo block click opens file dialog
photoDrop.addEventListener("click", () => fPhoto.click());
fPhoto.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;

  // Detect HEIC/HEIF by MIME type or extension (Chrome on Mac passes no MIME type for HEIC)
  const isHeic = /image\/hei[cf]/i.test(file.type) || /\.heic$/i.test(file.name) || /\.heif$/i.test(file.name);

  let blob = file;
  if (isHeic) {
    photoPreview.innerHTML = `<div class="photo-converting"><span>📷 変換中…</span></div>`;
    try {
      const result = await heic2any({ blob: file, toType: "image/jpeg", quality: 0.88 });
      blob = Array.isArray(result) ? result[0] : result;
    } catch (err) {
      photoPreview.innerHTML = `<div class="photo-converting error">HEICの変換に失敗しました。<br/>JPEGで試してください。</div>`;
      return;
    }
  }

  const reader = new FileReader();
  reader.onload = async (ev) => {
    const result = await compressPhoto(ev.target.result);
    photoDataUrl = result.dataUrl;
    photoAspect  = result.aspect;
    photoPreview.innerHTML = `<img src="${photoDataUrl}" alt="preview" />`;
    photoDrop.classList.add("has-photo");
  };
  reader.readAsDataURL(blob);
});

function resetPhotoPreview() {
  photoPreview.innerHTML = `
    <div class="drop-icon">${ILL.camera}</div>
    <div class="drop-text">タップして写真をえらぶ</div>
    <div class="drop-sub">— TAP TO ADD PHOTO —</div>
  `;
  photoDrop.classList.remove("has-photo");
}

function openEditor(id) {
  // Reset any stale close-animation state
  editor.style.opacity = "";
  editor.style.transition = "";
  editor.style.pointerEvents = "";
  editingId = id;
  photoDataUrl = null;
  photoAspect  = null;
  if (id) {
    const entry = state.entries.find(e => e.id === id);
    if (!entry) return;
    document.getElementById("editor-title").textContent = "記録を編集";
    fStore.value = entry.storeName || "";
    fDate.value = entry.date || "";
    fMenu.value = entry.menu || "";
    fMemo.value = entry.memo || "";
    setRating(entry.rating || 4);
    if (entry.photo) {
      photoDataUrl = entry.photo;
      photoAspect  = entry.photoAspect || null;
      photoPreview.innerHTML = `<img src="${photoDataUrl}" />`;
      photoDrop.classList.add("has-photo");
    } else resetPhotoPreview();
  } else {
    document.getElementById("editor-title").textContent = "新しい記録";
    fStore.value = "";
    fDate.value = new Date().toISOString().slice(0, 10);
    fMenu.value = "";
    fMemo.value = "";
    setRating(4);
    resetPhotoPreview();
  }
  fPhoto.value = "";
  editor.hidden = false;
}
function closeEditor() {
  // Fade out smoothly before hiding
  editor.style.pointerEvents = "none";
  editor.style.transition = "opacity 0.2s ease";
  editor.style.opacity = "0";
  setTimeout(() => {
    editor.hidden = true;
    editor.style.opacity = "";
    editor.style.transition = "";
    editor.style.pointerEvents = "";
    editingId = null;
  }, 220);
}
function saveEntry() {
  const storeName = fStore.value.trim();
  if (!storeName) { fStore.focus(); fStore.style.borderBottomColor = "var(--brick)"; return; }
  const isNew = !editingId;
  const payload = {
    storeName,
    date: fDate.value,
    menu: fMenu.value.trim(),
    memo: fMemo.value.trim(),
    rating: parseInt(fRating.dataset.value, 10) || 4,
    photo: photoDataUrl,
    photoAspect: photoAspect,
  };
  if (editingId) {
    const i = state.entries.findIndex(e => e.id === editingId);
    if (i >= 0) state.entries[i] = { ...state.entries[i], ...payload };
  } else {
    state.entries.push({
      id: `e_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      stickers: [], ...payload,
    });
  }
  saveState();
  renderCoffeeMeter(true); // animate newly filled pip
  renderZine();
  const targetIndex = editingId
    ? state.entries.findIndex(e => e.id === editingId) + 1
    : state.entries.length;
  // Reset currentPage so showPage() never short-circuits after a re-render
  currentPage = -1;
  showPage(targetIndex);
  closeEditor();
  // show stamp animation for new entries
  if (isNew) showSaveStamp();
}
function deleteEntry(id) {
  if (!confirm("この記録を削除しますか？")) return;
  state.entries = state.entries.filter(e => e.id !== id);
  saveState();
  renderZine();
  const targetIdx = Math.min(currentPage, state.entries.length);
  currentPage = -1;  // force showPage() to activate the page
  showPage(targetIdx);
}

/* ---------------- Stickers ---------------- */
const palette = document.getElementById("sticker-palette");
const paletteGrid = document.getElementById("palette-grid");
let paletteTargetId = null;

STICKER_NAMES.forEach((name, idx) => {
  const b = document.createElement("button");
  b.title = name;
  b.innerHTML = ILL[name];
  // Cascade stagger + random wobble for entrance animation
  b.style.setProperty("--delay", `${Math.min(idx * 22, 320)}ms`);
  b.style.setProperty("--rot", `${(Math.random() * 24 - 12).toFixed(1)}deg`);
  b.addEventListener("click", () => placeSticker(name));
  paletteGrid.appendChild(b);
});
document.getElementById("btn-close-palette").addEventListener("click", hidePalette);

function togglePalette(entryId) {
  if (!palette.hidden && paletteTargetId === entryId) { hidePalette(); return; }
  paletteTargetId = entryId;
  palette.hidden = false;
}
function hidePalette() { palette.hidden = true; paletteTargetId = null; }

function placeSticker(name) {
  if (!paletteTargetId) return;
  const entry = state.entries.find(e => e.id === paletteTargetId);
  if (!entry) return;
  entry.stickers = entry.stickers || [];
  const st = {
    id: `s_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name, x: 20 + Math.random() * 55, y: 20 + Math.random() * 55, rot: -15 + Math.random() * 30,
  };
  entry.stickers.push(st);
  saveState();
  const layer = document.querySelector(`.sticker-layer[data-entry-id="${entry.id}"]`);
  if (layer) {
    const el = buildSticker(st, entry.id);
    layer.appendChild(el);
    el.classList.add('new-drop');
    el.addEventListener('animationend', () => el.classList.remove('new-drop'), { once: true });
  }
}

function buildSticker(st, entryId) {
  const el = document.createElement("div");
  el.className = "sticker";
  el.innerHTML = ILL[st.name] || "";
  el.style.left = `${st.x}%`;
  el.style.top = `${st.y}%`;
  el.style.setProperty("--rot", `${st.rot}deg`);
  el.style.transform = `rotate(${st.rot}deg)`;
  el.dataset.stickerId = st.id;
  makeDraggable(el, st, entryId);
  return el;
}

function makeDraggable(el, st, entryId) {
  let startX, startY, origX, origY, layerRect;
  const onDown = (e) => {
    if (e.target.closest(".chip-btn") || e.target.closest(".icon-btn")) return;
    e.preventDefault();
    el.classList.add("dragging");
    const p = e.touches ? e.touches[0] : e;
    startX = p.clientX; startY = p.clientY;
    origX = st.x; origY = st.y;
    layerRect = el.parentElement.getBoundingClientRect();
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
    document.addEventListener("touchmove", onMove, { passive: false });
    document.addEventListener("touchend", onUp);
  };
  const onMove = (e) => {
    e.preventDefault();
    const p = e.touches ? e.touches[0] : e;
    const dx = ((p.clientX - startX) / layerRect.width) * 100;
    const dy = ((p.clientY - startY) / layerRect.height) * 100;
    st.x = clamp(origX + dx, 0, 92);
    st.y = clamp(origY + dy, 0, 92);
    el.style.left = `${st.x}%`;
    el.style.top = `${st.y}%`;
  };
  const onUp = () => {
    el.classList.remove("dragging");
    document.removeEventListener("mousemove", onMove);
    document.removeEventListener("mouseup", onUp);
    document.removeEventListener("touchmove", onMove);
    document.removeEventListener("touchend", onUp);
    saveState();
  };
  el.addEventListener("mousedown", onDown);
  el.addEventListener("touchstart", onDown, { passive: false });
  el.addEventListener("dblclick", () => {
    const entry = state.entries.find(e => e.id === entryId);
    if (!entry) return;
    entry.stickers = entry.stickers.filter(s => s.id !== st.id);
    saveState();
    el.remove();
  });
  el.addEventListener("wheel", (e) => {
    e.preventDefault();
    st.rot = (st.rot + (e.deltaY > 0 ? 10 : -10)) % 360;
    el.style.transform = `rotate(${st.rot}deg)`;
    el.style.setProperty("--rot", `${st.rot}deg`);
    saveState();
  }, { passive: false });
}

function clearStickers(entryId) {
  if (!confirm("このページのステッカーを全部はがしますか？")) return;
  const entry = state.entries.find(e => e.id === entryId);
  if (!entry) return;
  entry.stickers = [];
  saveState();
  const layer = document.querySelector(`.sticker-layer[data-entry-id="${entryId}"]`);
  if (layer) layer.innerHTML = "";
}

/* ---------------- Search integrations ---------------- */
const searchModal = document.getElementById("search-modal");
const searchStoreName = document.getElementById("search-store-name");
const searchLinks = document.getElementById("search-links");
document.getElementById("btn-close-search").addEventListener("click", () => searchModal.hidden = true);
searchModal.addEventListener("click", (e) => { if (e.target === searchModal) searchModal.hidden = true; });

function linkRow(icon, label, src, href) {
  return `<a href="${href}" target="_blank" rel="noopener">
    <span style="width:20px;height:20px;display:inline-flex;flex:0 0 auto;">${UI_ICONS[icon]}</span>
    ${label}
    <span class="src">${src}</span>
  </a>`;
}

function openSearch(entry) {
  const q = encodeURIComponent((entry.storeName || "") + " 喫茶店");
  const qtag = encodeURIComponent((entry.storeName || "").replace(/\s+/g, ""));
  searchStoreName.textContent = entry.storeName || "—";
  searchLinks.innerHTML = [
    linkRow("google", "Google で検索", "GOOGLE", `https://www.google.com/search?q=${q}`),
    linkRow("map", "Google マップで探す", "MAPS", `https://www.google.com/maps/search/${q}`),
    linkRow("fork", "食べログで検索", "TABELOG", `https://tabelog.com/rst/rstsearch/?sw=${q}`),
    linkRow("chat", "Retty で検索", "RETTY", `https://retty.me/search/?q=${q}`),
    linkRow("insta", "Instagram タグ検索", "INSTAGRAM", `https://www.instagram.com/explore/tags/${qtag}/`),
    linkRow("x", "X（旧Twitter）で見る", "X", `https://twitter.com/search?q=${q}`),
  ].join("");
  searchModal.hidden = false;
}

/* ================================================================
   FORTUNE — 珈琲おみくじ
   ================================================================ */
const FORTUNES = [
  { grade:"大吉", text:"珈琲三杯のご縁あり", sub:"一杯目はブラック。二杯目は砂糖少々。三杯目はミルク多めで。昭和の珈琲があなたに縁を運ぶ。" },
  { grade:"大吉", text:"クリームソーダ日和", sub:"緑の泡立ちと赤いチェリーが幸運の象徴。今日は甘いものに迷わず手を伸ばすべし。" },
  { grade:"中吉", text:"モーニングに運気上昇", sub:"早起きは三文の徳。トーストとゆで卵が今日の運勢を支える。珈琲のおかわりは遠慮せずに。" },
  { grade:"中吉", text:"固めのプリンに縁", sub:"昭和の味は心を落ち着かせる。カラメルの苦みは試練、その下の甘さが報われる証。" },
  { grade:"小吉", text:"ナポリタン縁結び", sub:"赤いソースは情熱の色。鉄板の上で焼かれた縁は強く、長く続く。" },
  { grade:"小吉", text:"マッチ箱に幸運潜む", sub:"小さな箱の中に、大きな火花が宿る。喫茶店の片隅で見つけたものを大切に。" },
  { grade:"吉", text:"レコードが縁を紡ぐ", sub:"古い盤を回せば昔の記憶が蘇る。懐かしい場所へ足を運ぶと良いことあり。" },
  { grade:"吉", text:"窓際の席があなたを待つ", sub:"光の差す席に座り、珈琲の香りに包まれれば、迷いが晴れる。" },
  { grade:"末吉", text:"砂糖入れすぎ注意", sub:"甘やかしすぎは禁物。ほどほどの苦みが本来の味を引き立てる。バランスを大切に。" },
  { grade:"末吉", text:"珈琲の渋みは知恵の証", sub:"苦いと感じることも、時を経れば滋味となる。今日は少し立ち止まる日。" },
  { grade:"凶", text:"今日の珈琲はやや苦い", sub:"塩を一つまみ入れるといい。苦難の中にも工夫あり。明日の大吉に備えよ。" },
  { grade:"大凶", text:"コップを洗い忘れた日", sub:"基本に立ち返れという天のお告げ。でも大丈夫。純喫茶のマスターはいつも迎えてくれる。" },
];

const fortuneModal = document.getElementById("fortune-modal");
const fortuneCoinStage = document.getElementById("fortune-coin-stage");
const fortuneResult = document.getElementById("fortune-result");
const fortuneCoin3d = document.getElementById("fortune-coin-3d");
const fortuneHint = document.getElementById("fortune-hint");
const btnFortune = document.getElementById("btn-fortune");
const btnCloseFortune = document.getElementById("btn-close-fortune");
const btnThrowCoin = document.getElementById("btn-throw-coin");
const btnFortuneRetry = document.getElementById("btn-fortune-retry");

if (btnFortune) {
  btnFortune.addEventListener("click", () => {
    fortuneModal.hidden = false;
    fortuneCoinStage.hidden = false;
    fortuneResult.hidden = true;
    fortuneCoin3d.classList.remove("spinning");
    fortuneHint.textContent = "コインを投げて運勢を占う";
    btnThrowCoin.disabled = false;
  });
}
if (btnCloseFortune) {
  btnCloseFortune.addEventListener("click", () => fortuneModal.hidden = true);
}
fortuneModal.addEventListener("click", (e) => {
  if (e.target === fortuneModal) fortuneModal.hidden = true;
});

if (btnThrowCoin) {
  btnThrowCoin.addEventListener("click", () => {
    btnThrowCoin.disabled = true;
    fortuneHint.textContent = "…";
    fortuneCoin3d.classList.add("spinning");
    setTimeout(() => {
      fortuneCoin3d.classList.remove("spinning");
      const f = FORTUNES[Math.floor(Math.random() * FORTUNES.length)];
      const gradeEl = document.getElementById("fortune-grade");
      gradeEl.textContent = f.grade;
      gradeEl.dataset.grade = f.grade;  // for CSS color targeting
      document.getElementById("fortune-text").textContent = f.text;
      document.getElementById("fortune-sub").textContent = f.sub;
      fortuneCoinStage.hidden = true;
      fortuneResult.hidden = false;
    }, 2000);
  });
}
if (btnFortuneRetry) {
  btnFortuneRetry.addEventListener("click", () => {
    fortuneCoinStage.hidden = false;
    fortuneResult.hidden = true;
    fortuneCoin3d.classList.remove("spinning");
    fortuneHint.textContent = "コインを投げて運勢を占う";
    btnThrowCoin.disabled = false;
  });
}

/* ================================================================
   SAVE STAMP
   ================================================================ */
const saveStampOverlay = document.getElementById("save-stamp-overlay");
function showSaveStamp() {
  if (!saveStampOverlay) return;
  saveStampOverlay.hidden = false;
  setTimeout(() => {
    saveStampOverlay.style.opacity = "0";
    saveStampOverlay.style.transition = "opacity 0.6s ease";
    setTimeout(() => {
      saveStampOverlay.hidden = true;
      saveStampOverlay.style.opacity = "";
      saveStampOverlay.style.transition = "";
    }, 650);
  }, 1200);
}

/* ================================================================
   ZINE: Collecting page — matchbox theme detection
   ================================================================ */

/** メニュー／メモのテキストからマッチ箱テーマを決定 */
function getMatchTheme(entry) {
  const text = ((entry.menu || '') + ' ' + (entry.memo || '')).toLowerCase();
  const rating = Math.max(1, Math.min(5, entry.rating || 3));

  // Cream soda
  if (/クリームソーダ|cream.?soda|ソーダ|メロン/.test(text))
    return { bg: '#3fa095', stripe: '#2e7c74', ill: 'cream-soda', label: 'ソーダ' };
  // Pudding / parfait
  if (/プリン|pudding|パフェ|parfait/.test(text))
    return { bg: '#c8a349', stripe: '#a87832', ill: 'pudding', label: 'プリン' };
  // Napolitan / pasta / food
  if (/ナポリタン|スパゲティ|パスタ|pasta|ピラフ|ドリア|洋食/.test(text))
    return { bg: '#c43f2a', stripe: '#8b2518', ill: 'napolitan', label: '洋食' };
  // Morning / toast
  if (/モーニング|トースト|morning|サンド|sandwich|パン/.test(text))
    return { bg: '#e6a02e', stripe: '#b87c10', ill: 'morning', label: '朝食' };
  // Strawberry / cake
  if (/いちご|苺|strawberry|ケーキ|cake|チーズ|タルト/.test(text))
    return { bg: '#c43f2a', stripe: '#8b2518', ill: 'strawberry', label: '苺' };
  // Flower / herbal
  if (/紅茶|tea|ハーブ|herbal|フルーツ/.test(text))
    return { bg: '#9bd4c0', stripe: '#6ab5a0', ill: 'flower', label: '紅茶' };

  // Coffee — darkness by rating (★1=light roast, ★5=dark roast)
  const coffeeBgs = ['#8b6040', '#6b4530', '#4a2818', '#2e1a0c', '#1a0d08'];
  const coffeeStripes = ['#6b4530', '#4a2818', '#2e1a0c', '#1a0d08', '#0d0604'];
  return {
    bg: coffeeBgs[rating - 1],
    stripe: coffeeStripes[rating - 1],
    ill: 'coffee',
    label: rating >= 4 ? '大吉珈琲' : rating <= 2 ? '淡珈琲' : '珈琲'
  };
}

/** コースターのカラーリングを rating + 訪問回数から決定 */
function getCoasterStyle(entry, idx) {
  const rating = entry.rating || 3;
  const palettes = [
    { bg: '#fff8e7', border: '#c43f2a', text: '#c43f2a' },   // brick
    { bg: '#e8f4f2', border: '#3fa095', text: '#2e7c74' },   // teal
    { bg: '#fdf3d0', border: '#c8a349', text: '#a87832' },   // gold
    { bg: '#f0e8e0', border: '#4a2818', text: '#4a2818' },   // coffee dark
    { bg: '#e8ecf8', border: '#18235a', text: '#18235a' },   // navy
  ];
  return palettes[idx % palettes.length];
}

function buildCollectingPage() {
  const page = document.createElement("div");
  page.className = "zine-page collect-page";

  const inner = document.createElement("div");
  inner.className = "collect-inner";

  const entries = state.entries.filter(e => e.storeName);

  // Build matchbox HTML for each entry with theme
  const matchHtml = entries.length === 0
    ? `<div class="collect-empty">まだ記録なし</div>`
    : entries.map((entry, i) => {
        const t = getMatchTheme(entry);
        const ratingDots = Array.from({ length: 5 }, (_, j) =>
          `<span class="mb-dot ${j < (entry.rating || 0) ? 'filled' : ''}"></span>`
        ).join('');
        return `
          <div class="match-item" style="animation-delay:${i * 65}ms" title="${escapeHtml(entry.storeName)}">
            <div class="match-item-box" style="background:${t.bg}; --stripe:${t.stripe}">
              <div class="mb-label">${escapeHtml(t.label)}</div>
              <div class="mb-ill">${ILL[t.ill] || ''}</div>
              <div class="mb-dots">${ratingDots}</div>
            </div>
            <div class="match-item-name">${escapeHtml((entry.storeName || '—').slice(0, 8))}</div>
          </div>`;
      }).join('');

  // Build coaster HTML
  const coasterHtml = entries.length === 0
    ? `<div class="collect-empty">記録を追加するとコースターが増えます</div>`
    : entries.map((entry, i) => {
        const s = getCoasterStyle(entry, i);
        const initial = (entry.storeName || '?').slice(0, 1);
        const rating = entry.rating || 0;
        const starDots = Array.from({ length: 5 }, (_, j) =>
          `<span class="cs-dot ${j < rating ? 'filled' : ''}"></span>`
        ).join('');
        return `
          <div class="coaster-item"
               style="background:${s.bg};border-color:${s.border};color:${s.text};animation-delay:${i * 65}ms"
               title="${escapeHtml(entry.storeName)}">
            <div class="cs-initial">${escapeHtml(initial)}</div>
            <div class="cs-name">${escapeHtml((entry.storeName || '').slice(0, 5))}</div>
            <div class="cs-stars">${starDots}</div>
          </div>`;
      }).join('');

  inner.innerHTML = `
    <div class="collect-head">
      <h3>コレクション</h3>
      <div class="collect-head-sub">— MATCHES &amp; COASTERS —</div>
    </div>
    <div class="collect-section-label">マッチ箱コレクション</div>
    <div class="match-grid">${matchHtml}</div>
    <div class="collect-section-label">コースターコレクション</div>
    <div class="coaster-grid">${coasterHtml}</div>
  `;

  page.appendChild(inner);
  return page;
}

/* patch renderZine to include collecting page */
const _origRenderZine = renderZine;
function renderZine() {
  _origRenderZine();
  const collectPage = buildCollectingPage();
  zineBook.appendChild(collectPage);
  updatePageIndicator();
}
renderZine; // trigger reload if called before patch (re-assign below)

/* ================================================================
   TITLE PAGE — steam is animated via CSS (.big-ill .coffee-steam)
   No JS injection needed — the path is already in ILL.coffee SVG
   ================================================================ */

/* ----------------------------------------------------------------
   Re-wire renderZine so collecting page is always included
   ---------------------------------------------------------------- */
(function() {
  function renderZineFull() {
    zineBook.innerHTML = "";
    // title page
    const title = document.createElement("div");
    title.className = "zine-page title-page";
    title.innerHTML = `
      <div class="title-inner">
        <div class="title-kana">純喫茶めぐり手帖</div>
        <h2 class="title-main">ロク</h2>
        <div class="title-sub">— KISSATEN &nbsp; JOURNAL —</div>
        <div class="big-ill">${ILL.coffee}</div>
        <div class="tagline">いちど行ったら、忘れない</div>
        <div class="stats">これまで ${state.entries.length} 軒 記録</div>
      </div>
    `;
    zineBook.appendChild(title);

    state.entries.forEach((entry, idx) => {
      zineBook.appendChild(buildEntryPage(entry, idx));
    });

    if (state.entries.length === 0) {
      const empty = document.createElement("div");
      empty.className = "zine-page empty-page";
      empty.innerHTML = `
        <div class="empty-inner">
          <div class="ill-lg">${ILL.coffee}</div>
          <h3>まだ記録なし</h3>
          <p>右上の「＋」から<br/>最初の一軒を綴じよう</p>
        </div>
      `;
      zineBook.appendChild(empty);
    }

    // collecting page at end
    zineBook.appendChild(buildCollectingPage());

    updatePageIndicator();
  }

  // replace global renderZine
  window.renderZine = renderZineFull;
  // bind button
  const btnOpen = document.getElementById("btn-open-book");
  if (btnOpen) {
    btnOpen.onclick = () => {
      showScreen("zine-screen");
      window.renderZine();
      currentPage = 0;
      const pages = zineBook.querySelectorAll(".zine-page");
      pages.forEach((p, i) => p.classList.toggle("active", i === 0));
      btnPrev.disabled = true;
      btnNext.disabled = pages.length <= 1;
      updatePageIndicator();
    };
  }
})();

/* ---------------- Seed sample ---------------- */
if (state.entries.length === 0) {
  state.entries.push({
    id: "sample",
    storeName: "純喫茶 ロク",
    date: new Date().toISOString().slice(0, 10),
    menu: "クリームソーダ、ナポリタン、プリン",
    memo: "タイル張りの床、赤いビロードの椅子、\nマスターの淹れるコーヒーの匂い。\n窓際の席、夕方の光。\nまた来たい。",
    rating: 5,
    photo: null,
    stickers: [
      { id: "s1", name: "coffee", x: 12, y: 20, rot: -8 },
      { id: "s2", name: "pudding", x: 70, y: 14, rot: 10 },
      { id: "s3", name: "sparkle", x: 78, y: 72, rot: 0 },
      { id: "s4", name: "note", x: 16, y: 74, rot: -12 },
    ],
  });
  saveState();
}
