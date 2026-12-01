(function () {
  "use strict";

  const EXPECTED_HASH = "5cae49b1fea5b5b969cdc931b8338968940c92309aa2339360cdd5c77be4a4ff";
  const AUTH_KEY = "nantou_ai_1151117_auth";
  const THEME_KEY = "nantou_ai_1151117_theme";
  const FONT_KEY = "nantou_ai_1151117_font";

  // Pure-JS SHA-256 so verification works identically on https:// and file://
  function sha256(str) {
    const bytes = new TextEncoder().encode(str);
    const K = [
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
    ];
    let H = [
      0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
      0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
    ];
    const bitLen = bytes.length * 8;
    const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
    const padded = new Uint8Array(paddedLen);
    padded.set(bytes);
    padded[bytes.length] = 0x80;
    const view = new DataView(padded.buffer);
    view.setUint32(paddedLen - 4, bitLen >>> 0, false);
    view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);

    const w = new Uint32Array(64);
    for (let i = 0; i < paddedLen; i += 64) {
      for (let t = 0; t < 16; t++) w[t] = view.getUint32(i + t * 4, false);
      for (let t = 16; t < 64; t++) {
        const s0 = ((w[t - 15] >>> 7) | (w[t - 15] << 25)) ^ ((w[t - 15] >>> 18) | (w[t - 15] << 14)) ^ (w[t - 15] >>> 3);
        const s1 = ((w[t - 2] >>> 17) | (w[t - 2] << 15)) ^ ((w[t - 2] >>> 19) | (w[t - 2] << 13)) ^ (w[t - 2] >>> 10);
        w[t] = (w[t - 16] + s0 + w[t - 7] + s1) >>> 0;
      }
      let [a, b, c, d, e, f, g, h] = H;
      for (let t = 0; t < 64; t++) {
        const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        const ch = (e & f) ^ (~e & g);
        const temp1 = (h + S1 + ch + K[t] + w[t]) >>> 0;
        const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + temp1) >>> 0;
        d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
      }
      H = [
        (H[0] + a) >>> 0, (H[1] + b) >>> 0, (H[2] + c) >>> 0, (H[3] + d) >>> 0,
        (H[4] + e) >>> 0, (H[5] + f) >>> 0, (H[6] + g) >>> 0, (H[7] + h) >>> 0
      ];
    }
    return H.map(x => x.toString(16).padStart(8, "0")).join("");
  }

  // State
  const state = {
    primary: "全部",
    secondary: "全部標籤",
    search: "",
    page: 1,
    pageSize: 12,
    filtered: [],
    modalList: [],
    modalIndex: -1
  };

  // Elements
  const htmlEl = document.documentElement;
  const lockScreen = document.getElementById("lock-screen");
  const mainContent = document.getElementById("main-content");
  const authStatusBar = document.getElementById("auth-status-bar");
  const unlockForm = document.getElementById("unlock-form");
  const passwordInput = document.getElementById("password-input");
  const lockError = document.getElementById("lock-error");
  const lockBtn = document.getElementById("lock-btn");

  const searchInput = document.getElementById("search-input");
  const clearSearchBtn = document.getElementById("clear-search-btn");
  const pageSizeSelect = document.getElementById("page-size-select");
  const primaryTabsEl = document.getElementById("primary-tabs");
  const secondaryTagsEl = document.getElementById("secondary-tags");
  const resultsCountEl = document.getElementById("results-count");
  const resetFiltersBtn = document.getElementById("reset-filters-btn");
  const cardsGridEl = document.getElementById("cards-grid");
  const emptyStateEl = document.getElementById("empty-state");
  const paginationBarEl = document.getElementById("pagination-bar");
  const summaryStatsEl = document.getElementById("summary-stats");

  const modalEl = document.getElementById("preview-modal");
  const modalBadge = document.getElementById("modal-badge");
  const modalTitle = document.getElementById("modal-title");
  const modalBody = document.getElementById("modal-body");
  const modalCaption = document.getElementById("modal-caption");
  const modalDownload = document.getElementById("modal-download");
  const modalOpenNew = document.getElementById("modal-open-new");
  const modalClose = document.getElementById("modal-close");
  const modalNav = document.getElementById("modal-nav");
  const modalPrev = document.getElementById("modal-prev");
  const modalNext = document.getElementById("modal-next");

  // Theme & Font Preferences
  function applyFont(font) {
    const valid = ["md", "lg", "xl"].includes(font) ? font : "md";
    htmlEl.setAttribute("data-font", valid);
    localStorage.setItem(FONT_KEY, valid);
    document.querySelectorAll(".font-btn").forEach(btn => {
      const isActive = btn.dataset.font === valid;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-pressed", String(isActive));
    });
  }

  function applyTheme(theme) {
    const valid = ["light", "dark", "green", "blue"].includes(theme) ? theme : "light";
    htmlEl.setAttribute("data-theme", valid);
    localStorage.setItem(THEME_KEY, valid);
    document.querySelectorAll(".theme-btn").forEach(btn => {
      const isActive = btn.dataset.theme === valid;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-pressed", String(isActive));
    });
  }

  document.querySelectorAll(".font-btn").forEach(btn => {
    btn.addEventListener("click", () => applyFont(btn.dataset.font));
  });
  document.querySelectorAll(".theme-btn").forEach(btn => {
    btn.addEventListener("click", () => applyTheme(btn.dataset.theme));
  });

  applyFont(localStorage.getItem(FONT_KEY) || "md");
  applyTheme(localStorage.getItem(THEME_KEY) || "light");

  // Auth Gate
  function setUnlocked(unlocked) {
    if (unlocked) {
      sessionStorage.setItem(AUTH_KEY, "1");
      lockScreen.classList.add("hidden");
      mainContent.classList.remove("hidden");
      authStatusBar.classList.remove("hidden");
      lockError.textContent = "";
      initApp();
    } else {
      sessionStorage.removeItem(AUTH_KEY);
      mainContent.classList.add("hidden");
      authStatusBar.classList.add("hidden");
      lockScreen.classList.remove("hidden");
      passwordInput.value = "";
      passwordInput.focus();
    }
  }

  unlockForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const val = passwordInput.value.trim();
    if (!val) {
      lockError.textContent = "請輸入存取密碼";
      return;
    }
    if (sha256(val) === EXPECTED_HASH) {
      setUnlocked(true);
    } else {
      lockError.textContent = "密碼錯誤，請重新確認後再試。";
      passwordInput.select();
    }
  });

  lockBtn.addEventListener("click", () => setUnlocked(false));

  if (sessionStorage.getItem(AUTH_KEY) === "1") {
    setUnlocked(true);
  }

  // Data & Filtering
  let initialized = false;
  function initApp() {
    if (initialized) return;
    initialized = true;

    const items = window.WORKSHOP_DATA || [];
    const counts = {
      slide: items.filter(x => x.primary === "研習簡報").length,
      doc: items.filter(x => x.primary === "教學文件").length,
      photo: items.filter(x => x.primary === "活動照片").length,
      video: items.filter(x => x.primary === "活動影片").length
    };
    summaryStatsEl.textContent =
      `簡報 ${counts.slide} 份・文件 ${counts.doc} 份・照片 ${counts.photo} 張・影片 ${counts.video} 部`;

    renderPrimaryTabs();
    renderSecondaryTags();
    applyFilters();
  }

  function getPrimaryCategories() {
    return ["全部", "研習簡報", "教學文件", "活動照片", "活動影片"];
  }

  function renderPrimaryTabs() {
    const items = window.WORKSHOP_DATA || [];
    const cats = getPrimaryCategories();
    primaryTabsEl.innerHTML = "";
    cats.forEach(cat => {
      const cnt = cat === "全部" ? items.length : items.filter(x => x.primary === cat).length;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tag-btn" + (state.primary === cat ? " active" : "");
      btn.textContent = `${cat} (${cnt})`;
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", String(state.primary === cat));
      btn.addEventListener("click", () => {
        state.primary = cat;
        state.secondary = "全部標籤";
        state.page = 1;
        renderPrimaryTabs();
        renderSecondaryTags();
        applyFilters();
      });
      primaryTabsEl.appendChild(btn);
    });
  }

  function renderSecondaryTags() {
    const items = window.WORKSHOP_DATA || [];
    const scoped = state.primary === "全部"
      ? items
      : items.filter(x => x.primary === state.primary);
    const tagCounts = new Map();
    scoped.forEach(item => {
      (item.tags || []).forEach(t => {
        tagCounts.set(t, (tagCounts.get(t) || 0) + 1);
      });
    });

    secondaryTagsEl.innerHTML = "";
    const allBtn = document.createElement("button");
    allBtn.type = "button";
    allBtn.className = "tag-btn" + (state.secondary === "全部標籤" ? " active" : "");
    allBtn.textContent = `全部標籤 (${scoped.length})`;
    allBtn.addEventListener("click", () => {
      state.secondary = "全部標籤";
      state.page = 1;
      renderSecondaryTags();
      applyFilters();
    });
    secondaryTagsEl.appendChild(allBtn);

    Array.from(tagCounts.entries()).forEach(([tag, cnt]) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tag-btn" + (state.secondary === tag ? " active" : "");
      btn.textContent = `${tag} (${cnt})`;
      btn.addEventListener("click", () => {
        state.secondary = tag;
        state.page = 1;
        renderSecondaryTags();
        applyFilters();
      });
      secondaryTagsEl.appendChild(btn);
    });
  }

  function applyFilters() {
    const items = window.WORKSHOP_DATA || [];
    const q = state.search.trim().toLowerCase();

    state.filtered = items.filter(item => {
      if (state.primary !== "全部" && item.primary !== state.primary) return false;
      if (state.secondary !== "全部標籤" && !(item.tags || []).includes(state.secondary)) return false;
      if (q) {
        const hay = [
          item.title,
          item.desc,
          item.primary,
          item.formatLabel,
          ...(item.tags || [])
        ].join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const hasFilter = state.primary !== "全部" || state.secondary !== "全部標籤" || q !== "";
    resetFiltersBtn.classList.toggle("hidden", !hasFilter);
    clearSearchBtn.classList.toggle("hidden", q === "");

    const totalPages = Math.max(1, Math.ceil(state.filtered.length / state.pageSize));
    if (state.page > totalPages) state.page = totalPages;

    resultsCountEl.textContent = `共找到 ${state.filtered.length} 筆資料（第 ${state.page} / ${totalPages} 頁）`;
    renderCards();
    renderPagination(totalPages);
  }

  function renderCards() {
    cardsGridEl.innerHTML = "";
    if (state.filtered.length === 0) {
      emptyStateEl.classList.remove("hidden");
      return;
    }
    emptyStateEl.classList.add("hidden");

    const start = (state.page - 1) * state.pageSize;
    const pageItems = state.filtered.slice(start, start + state.pageSize);

    pageItems.forEach(item => {
      const card = document.createElement("article");
      card.className = "item-card";

      // Media / Cover
      const media = document.createElement("div");
      media.className = "card-media";
      media.addEventListener("click", () => openModal(item));

      if (item.type === "photo") {
        const img = document.createElement("img");
        img.src = item.path;
        img.alt = item.title;
        img.loading = "lazy";
        media.appendChild(img);
      } else if (item.type === "video") {
        const vid = document.createElement("video");
        vid.src = item.path + "#t=0.5";
        vid.preload = "metadata";
        vid.muted = true;
        vid.playsInline = true;
        const overlay = document.createElement("div");
        overlay.className = "video-play-overlay";
        overlay.textContent = "▶";
        media.appendChild(vid);
        media.appendChild(overlay);
      } else {
        const cover = document.createElement("div");
        cover.className = "doc-cover";
        const icon = document.createElement("div");
        icon.className = "doc-cover-icon";
        icon.textContent = item.primary === "研習簡報" ? "📊" : "📄";
        const typeBadge = document.createElement("span");
        typeBadge.className = "doc-cover-type";
        typeBadge.textContent = `${item.formatLabel}・${item.sizeLabel}`;
        cover.appendChild(icon);
        cover.appendChild(typeBadge);
        media.appendChild(cover);
      }

      // Body
      const body = document.createElement("div");
      body.className = "card-body";

      const tagsRow = document.createElement("div");
      tagsRow.className = "card-tags";
      const pTag = document.createElement("span");
      pTag.className = "card-tag accent";
      pTag.textContent = item.primary;
      tagsRow.appendChild(pTag);
      (item.tags || []).slice(0, 2).forEach(t => {
        const sTag = document.createElement("span");
        sTag.className = "card-tag";
        sTag.textContent = t;
        tagsRow.appendChild(sTag);
      });

      const title = document.createElement("h3");
      title.className = "card-title";
      title.textContent = item.title;

      const desc = document.createElement("p");
      desc.className = "card-desc";
      desc.textContent = item.desc;

      const actions = document.createElement("div");
      actions.className = "card-actions";

      const viewBtn = document.createElement("button");
      viewBtn.type = "button";
      viewBtn.className = "card-btn primary";
      viewBtn.textContent = item.type === "video" ? "線上播放" : "線上觀看";
      viewBtn.addEventListener("click", () => openModal(item));
      actions.appendChild(viewBtn);

      const dlBtn = document.createElement("a");
      dlBtn.className = "card-btn";
      dlBtn.href = item.path;
      dlBtn.setAttribute("download", item.downloadName || "");
      dlBtn.textContent = item.type === "pdf" ? `下載 PDF (${item.sizeLabel})` : `下載 (${item.sizeLabel})`;
      actions.appendChild(dlBtn);

      body.appendChild(tagsRow);
      body.appendChild(title);
      body.appendChild(desc);
      body.appendChild(actions);

      card.appendChild(media);
      card.appendChild(body);
      cardsGridEl.appendChild(card);
    });
  }

  function renderPagination(totalPages) {
    paginationBarEl.innerHTML = "";
    if (state.filtered.length === 0 || totalPages <= 1) return;

    const addBtn = (label, page, disabled, active) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "page-btn" + (active ? " active" : "");
      btn.textContent = label;
      btn.disabled = disabled;
      if (!disabled && !active) {
        btn.addEventListener("click", () => {
          state.page = page;
          applyFilters();
          window.scrollTo({ top: 0, behavior: "smooth" });
        });
      }
      paginationBarEl.appendChild(btn);
    };

    addBtn("← 上一頁", state.page - 1, state.page <= 1, false);

    const pages = [];
    for (let p = 1; p <= totalPages; p++) {
      if (p === 1 || p === totalPages || Math.abs(p - state.page) <= 1) {
        pages.push(p);
      } else if (pages[pages.length - 1] !== "...") {
        pages.push("...");
      }
    }
    pages.forEach(p => {
      if (p === "...") {
        const span = document.createElement("span");
        span.className = "page-info";
        span.textContent = "…";
        paginationBarEl.appendChild(span);
      } else {
        addBtn(String(p), p, false, p === state.page);
      }
    });

    addBtn("下一頁 →", state.page + 1, state.page >= totalPages, false);
  }

  // Search & Controls
  searchInput.addEventListener("input", () => {
    state.search = searchInput.value;
    state.page = 1;
    applyFilters();
  });

  clearSearchBtn.addEventListener("click", () => {
    searchInput.value = "";
    state.search = "";
    state.page = 1;
    applyFilters();
  });

  pageSizeSelect.addEventListener("change", () => {
    state.pageSize = Number(pageSizeSelect.value) || 12;
    state.page = 1;
    applyFilters();
  });

  resetFiltersBtn.addEventListener("click", () => {
    state.primary = "全部";
    state.secondary = "全部標籤";
    state.search = "";
    searchInput.value = "";
    state.page = 1;
    renderPrimaryTabs();
    renderSecondaryTags();
    applyFilters();
  });

  // Modal Viewer
  function openModal(item) {
    state.modalList = state.filtered;
    state.modalIndex = state.modalList.indexOf(item);
    renderModalItem(item);
    modalEl.classList.remove("hidden");
    document.body.style.overflow = "hidden";
  }

  function renderModalItem(item) {
    modalBadge.textContent = item.primary;
    modalTitle.textContent = item.title;
    modalCaption.textContent = item.desc;
    modalDownload.href = item.path;
    modalDownload.setAttribute("download", item.downloadName || "");
    modalBody.innerHTML = "";

    if (item.type === "photo") {
      modalOpenNew.classList.add("hidden");
      const img = document.createElement("img");
      img.src = item.path;
      img.alt = item.title;
      modalBody.appendChild(img);
    } else if (item.type === "video") {
      modalOpenNew.classList.add("hidden");
      const vid = document.createElement("video");
      vid.src = item.path;
      vid.controls = true;
      vid.autoplay = true;
      vid.playsInline = true;
      modalBody.appendChild(vid);
    } else {
      modalOpenNew.classList.remove("hidden");
      modalOpenNew.href = item.path;
      const iframe = document.createElement("iframe");
      iframe.src = item.path;
      iframe.title = item.title;
      modalBody.appendChild(iframe);
    }

    const showNav = state.modalList.length > 1;
    modalNav.classList.toggle("hidden", !showNav);
    modalPrev.disabled = state.modalIndex <= 0;
    modalNext.disabled = state.modalIndex >= state.modalList.length - 1;
  }

  function closeModal() {
    modalEl.classList.add("hidden");
    modalBody.innerHTML = "";
    document.body.style.overflow = "";
  }

  modalClose.addEventListener("click", closeModal);
  modalEl.addEventListener("click", (e) => {
    if (e.target === modalEl) closeModal();
  });
  modalPrev.addEventListener("click", () => {
    if (state.modalIndex > 0) {
      state.modalIndex--;
      renderModalItem(state.modalList[state.modalIndex]);
    }
  });
  modalNext.addEventListener("click", () => {
    if (state.modalIndex < state.modalList.length - 1) {
      state.modalIndex++;
      renderModalItem(state.modalList[state.modalIndex]);
    }
  });
  document.addEventListener("keydown", (e) => {
    if (modalEl.classList.contains("hidden")) return;
    if (e.key === "Escape") closeModal();
    if (e.key === "ArrowLeft" && state.modalIndex > 0) {
      state.modalIndex--;
      renderModalItem(state.modalList[state.modalIndex]);
    }
    if (e.key === "ArrowRight" && state.modalIndex < state.modalList.length - 1) {
      state.modalIndex++;
      renderModalItem(state.modalList[state.modalIndex]);
    }
  });
})();
