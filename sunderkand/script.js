(function () {
  "use strict";

  const STORAGE_KEYS = {
    fontSize: "sunderkand_font_size",
    fontFamily: "sunderkand_font_family",
    theme: "sunderkand_theme",
    lastDoha: "sunderkand_last_doha"
  };

  const DEV_DIGITS = ["०", "१", "२", "३", "४", "५", "६", "७", "८", "९"];

  function toDevanagariDigits(value) {
    return String(value).replace(/\d/g, function (d) {
      return DEV_DIGITS[Number(d)];
    });
  }

  function fromDevanagariDigits(value) {
    return String(value).replace(/[०-९]/g, function (d) {
      return String(DEV_DIGITS.indexOf(d));
    });
  }

  const data = window.SUNDERKAND_DATA;
  if (!data) return;

  // DOM Elements
  const body = document.body;
  const decreaseFontBtn = document.getElementById("decreaseFontBtn");
  const increaseFontBtn = document.getElementById("increaseFontBtn");
  const fontSizeSlider = document.getElementById("fontSizeSlider");
  const fontSizeBadge = document.getElementById("fontSizeBadge");
  const presetButtons = Array.from(document.querySelectorAll(".preset-chips .chip-btn"));
  const fontFamilySelect = document.getElementById("fontFamilySelect");
  const themeButtons = Array.from(document.querySelectorAll("[data-theme-val]"));

  const shlokasContainer = document.getElementById("shlokasContainer");
  const sundarkandContainer = document.getElementById("sundarkandContainer");
  const aartiContainer = document.getElementById("aartiContainer");
  const chalisaContainer = document.getElementById("chalisaContainer");

  const toggleIndexBtn = document.getElementById("toggleIndexBtn");
  const closeIndexBtn = document.getElementById("closeIndexBtn");
  const drawerBackdrop = document.getElementById("drawerBackdrop");
  const indexDrawer = document.getElementById("indexDrawer");
  const dohaJumpGrid = document.getElementById("dohaJumpGrid");
  const episodeList = document.getElementById("episodeList");
  const searchInput = document.getElementById("searchInput");
  const clearSearchBtn = document.getElementById("clearSearchBtn");
  const searchStatus = document.getElementById("searchStatus");

  const readingProgressBar = document.getElementById("readingProgressBar");
  const scrollTopBtn = document.getElementById("scrollTopBtn");
  const resumeBanner = document.getElementById("resumeBanner");
  const resumeText = document.getElementById("resumeText");
  const resumeJumpBtn = document.getElementById("resumeJumpBtn");
  const dismissResumeBtn = document.getElementById("dismissResumeBtn");

  function safeGetStorage(key) {
    try {
      return localStorage.getItem(key);
    } catch (_) {
      return null;
    }
  }

  // State
  let currentFontSize = Number(safeGetStorage(STORAGE_KEYS.fontSize)) || 22;
  currentFontSize = Math.min(44, Math.max(15, currentFontSize));
  let currentFont = safeGetStorage(STORAGE_KEYS.fontFamily) || "serif";
  let currentTheme = safeGetStorage(STORAGE_KEYS.theme) || "gitapress";
  let activeSearchTerm = "";

  function applyFontSize(size) {
    currentFontSize = Math.min(44, Math.max(15, Math.round(size)));
    document.documentElement.style.setProperty("--reader-font-size", currentFontSize + "px");
    fontSizeSlider.value = String(currentFontSize);
    fontSizeBadge.textContent = toDevanagariDigits(currentFontSize) + " px";

    presetButtons.forEach(function (btn) {
      btn.classList.toggle("active", Number(btn.dataset.size) === currentFontSize);
    });

    try {
      localStorage.setItem(STORAGE_KEYS.fontSize, String(currentFontSize));
    } catch (_) {}
  }

  function applyFontFamily(fontKey) {
    if (!["serif", "sans", "tiro"].includes(fontKey)) fontKey = "serif";
    currentFont = fontKey;
    body.setAttribute("data-font", fontKey);
    fontFamilySelect.value = fontKey;
    try {
      localStorage.setItem(STORAGE_KEYS.fontFamily, fontKey);
    } catch (_) {}
  }

  function applyTheme(themeKey) {
    if (!["gitapress", "light", "dark"].includes(themeKey)) themeKey = "gitapress";
    currentTheme = themeKey;
    body.setAttribute("data-theme", themeKey);
    themeButtons.forEach(function (btn) {
      btn.classList.toggle("active", btn.dataset.themeVal === themeKey);
    });
    try {
      localStorage.setItem(STORAGE_KEYS.theme, themeKey);
    } catch (_) {}
  }

  function escapeHtml(text) {
    return text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function highlightText(line, query) {
    const safe = escapeHtml(line);
    if (!query) return safe;
    const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp("(" + escapedQuery + ")", "gi");
    return safe.replace(regex, "<mark class=\"search-hit\">$1</mark>");
  }

  function renderShlokas() {
    shlokasContainer.innerHTML = "";
    data.shlokas.forEach(function (lines) {
      const div = document.createElement("div");
      div.className = "shloka-item";
      lines.forEach(function (line) {
        const p = document.createElement("p");
        p.className = "verse-line";
        p.textContent = line;
        div.appendChild(p);
      });
      shlokasContainer.appendChild(div);
    });
  }

  function renderSundarkand(filterQuery) {
    const query = (filterQuery || "").trim();
    const numericTarget = /^\d+$/.test(fromDevanagariDigits(query))
      ? Number(fromDevanagariDigits(query))
      : null;

    sundarkandContainer.innerHTML = "";
    let matchCount = 0;

    data.sections.forEach(function (section) {
      let matches = true;
      if (query) {
        if (numericTarget !== null) {
          matches = section.id === numericTarget;
        } else {
          const allText =
            section.episode +
            " " +
            section.blocks
              .map(function (b) { return b.lines.join(" "); })
              .join(" ");
          matches = allText.toLowerCase().includes(query.toLowerCase());
        }
      }

      if (!matches) return;
      matchCount += 1;

      const secEl = document.createElement("section");
      secEl.className = "doha-section";
      secEl.id = "doha-" + section.id;
      secEl.dataset.dohaId = String(section.id);

      if (section.episode) {
        const epWrap = document.createElement("div");
        epWrap.className = "episode-wrap";
        const epBadge = document.createElement("div");
        epBadge.className = "episode-heading";
        epBadge.textContent = "प्रसंग : " + section.episode;
        epWrap.appendChild(epBadge);
        secEl.appendChild(epWrap);
      }

      section.blocks.forEach(function (block) {
        const blockEl = document.createElement("div");
        let typeClass = "chaupai-block";
        if (block.type === "दोहा") typeClass = "doha-block";
        else if (block.type === "सोरठा") typeClass = "sortha-block";
        else if (block.type === "छन्द") typeClass = "chhand-block";

        blockEl.className = "verse-group " + typeClass;

        const label = document.createElement("span");
        label.className = "verse-type-label";
        if (block.type === "दोहा" || block.type === "सोरठा") {
          label.textContent = "॥ " + block.type + " (" + section.devNum + ") ॥";
        } else {
          label.textContent = "॥ " + block.type + " ॥";
        }
        blockEl.appendChild(label);

        block.lines.forEach(function (line) {
          const p = document.createElement("p");
          p.className = "verse-line";
          if (query && numericTarget === null) {
            p.innerHTML = highlightText(line, query);
          } else {
            p.textContent = line;
          }
          blockEl.appendChild(p);
        });

        secEl.appendChild(blockEl);
      });

      sundarkandContainer.appendChild(secEl);
    });

    if (query && matchCount === 0) {
      const empty = document.createElement("p");
      empty.className = "verse-line";
      empty.style.textAlign = "center";
      empty.textContent = "“" + query + "” के लिए कोई दोहा या चौपाई नहीं मिली।";
      sundarkandContainer.appendChild(empty);
    }

    if (query) {
      searchStatus.textContent = toDevanagariDigits(matchCount) + " प्रसंग/दोहे मिले";
    } else {
      searchStatus.textContent = "";
    }
  }

  function renderAarti() {
    aartiContainer.innerHTML = "";
    data.aarti.forEach(function (line) {
      const p = document.createElement("p");
      p.className = "verse-line";
      p.textContent = line;
      aartiContainer.appendChild(p);
    });
  }

  function renderChalisa() {
    chalisaContainer.innerHTML = "";
    const hc = data.hanumanChalisa;

    function makeBlock(labelText, lines, extraClass) {
      const wrap = document.createElement("div");
      wrap.className = "verse-group " + extraClass;
      const lbl = document.createElement("span");
      lbl.className = "verse-type-label";
      lbl.textContent = labelText;
      wrap.appendChild(lbl);
      lines.forEach(function (line) {
        const p = document.createElement("p");
        p.className = "verse-line";
        p.textContent = line;
        wrap.appendChild(p);
      });
      return wrap;
    }

    chalisaContainer.appendChild(makeBlock("॥ दोहा ॥", hc.openingDoha, "doha-block"));
    chalisaContainer.appendChild(makeBlock("॥ चौपाई ॥", hc.chaupai, "chaupai-block"));
    chalisaContainer.appendChild(makeBlock("॥ दोहा ॥", hc.closingDoha, "doha-block"));
  }

  function buildIndexDrawer() {
    dohaJumpGrid.innerHTML = "";
    episodeList.innerHTML = "";

    data.sections.forEach(function (section) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "doha-num-btn";
      btn.textContent = section.devNum;
      btn.title = "दोहा " + section.devNum + " पर जाएँ";
      btn.addEventListener("click", function () {
        jumpToDoha(section.id);
      });
      dohaJumpGrid.appendChild(btn);

      if (section.episode) {
        const li = document.createElement("li");
        const epBtn = document.createElement("button");
        epBtn.type = "button";
        epBtn.className = "episode-item-btn";
        epBtn.innerHTML =
          "<span>" + escapeHtml(section.episode) + "</span>" +
          "<span class=\"episode-doha-tag\">दोहा " + section.devNum + "</span>";
        epBtn.addEventListener("click", function () {
          jumpToDoha(section.id);
        });
        li.appendChild(epBtn);
        episodeList.appendChild(li);
      }
    });
  }

  function openDrawer() {
    indexDrawer.hidden = false;
    toggleIndexBtn.setAttribute("aria-expanded", "true");
    searchInput.focus();
  }

  function closeDrawer() {
    indexDrawer.hidden = true;
    toggleIndexBtn.setAttribute("aria-expanded", "false");
  }

  function jumpToDoha(dohaId) {
    if (activeSearchTerm) {
      activeSearchTerm = "";
      searchInput.value = "";
      clearSearchBtn.hidden = true;
      renderSundarkand("");
    }
    closeDrawer();
    const target = document.getElementById("doha-" + dohaId);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function updateScrollState() {
    const docEl = document.documentElement;
    const scrollTop = window.scrollY || docEl.scrollTop;
    const maxScroll = docEl.scrollHeight - window.innerHeight;
    const pct = maxScroll > 0 ? Math.min(100, Math.max(0, (scrollTop / maxScroll) * 100)) : 0;
    readingProgressBar.style.width = pct.toFixed(1) + "%";

    scrollTopBtn.hidden = scrollTop < 500;

    if (!activeSearchTerm) {
      const sections = Array.from(sundarkandContainer.querySelectorAll(".doha-section"));
      let visibleDoha = null;
      for (let i = 0; i < sections.length; i++) {
        const rect = sections[i].getBoundingClientRect();
        if (rect.top <= 160) {
          visibleDoha = sections[i].dataset.dohaId;
        } else {
          break;
        }
      }
      if (visibleDoha) {
        try {
          localStorage.setItem(STORAGE_KEYS.lastDoha, visibleDoha);
        } catch (_) {}
      }
    }
  }

  function initResumeBanner() {
    let saved = null;
    try {
      saved = Number(localStorage.getItem(STORAGE_KEYS.lastDoha));
    } catch (_) {}

    if (saved && saved > 1 && saved <= 60) {
      resumeText.textContent = "आप पिछली बार दोहा " + toDevanagariDigits(saved) + " तक पढ़ चुके हैं।";
      resumeBanner.hidden = false;
      resumeJumpBtn.addEventListener("click", function () {
        resumeBanner.hidden = true;
        jumpToDoha(saved);
      });
      dismissResumeBtn.addEventListener("click", function () {
        resumeBanner.hidden = true;
      });
    }
  }

  // Event Listeners
  decreaseFontBtn.addEventListener("click", function () {
    applyFontSize(currentFontSize - 2);
  });

  increaseFontBtn.addEventListener("click", function () {
    applyFontSize(currentFontSize + 2);
  });

  fontSizeSlider.addEventListener("input", function () {
    applyFontSize(Number(fontSizeSlider.value));
  });

  presetButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      applyFontSize(Number(btn.dataset.size));
    });
  });

  fontFamilySelect.addEventListener("change", function () {
    applyFontFamily(fontFamilySelect.value);
  });

  themeButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      applyTheme(btn.dataset.themeVal);
    });
  });

  toggleIndexBtn.addEventListener("click", openDrawer);
  closeIndexBtn.addEventListener("click", closeDrawer);
  drawerBackdrop.addEventListener("click", closeDrawer);

  document.querySelectorAll(".quick-link").forEach(function (link) {
    link.addEventListener("click", function () {
      if (activeSearchTerm) {
        activeSearchTerm = "";
        searchInput.value = "";
        clearSearchBtn.hidden = true;
        renderSundarkand("");
      }
      closeDrawer();
    });
  });

  searchInput.addEventListener("input", function () {
    activeSearchTerm = searchInput.value.trim();
    clearSearchBtn.hidden = !activeSearchTerm;
    renderSundarkand(activeSearchTerm);
  });

  clearSearchBtn.addEventListener("click", function () {
    activeSearchTerm = "";
    searchInput.value = "";
    clearSearchBtn.hidden = true;
    renderSundarkand("");
    searchInput.focus();
  });

  scrollTopBtn.addEventListener("click", function () {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !indexDrawer.hidden) {
      closeDrawer();
    }
  });

  let scrollRaf = null;
  window.addEventListener("scroll", function () {
    if (scrollRaf) return;
    scrollRaf = requestAnimationFrame(function () {
      scrollRaf = null;
      updateScrollState();
    });
  }, { passive: true });

  // Initialize
  applyFontSize(currentFontSize);
  applyFontFamily(currentFont);
  applyTheme(currentTheme);
  renderShlokas();
  renderSundarkand("");
  renderAarti();
  renderChalisa();
  buildIndexDrawer();
  initResumeBanner();
  updateScrollState();
})();
