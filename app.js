(function () {
  "use strict";

  const DATA = window.MEDSTAT_DATA;
  const STORAGE = {
    customTopics: "medstat-atlas.custom-topics",
    favorites: "medstat-atlas.favorites",
    notes: "medstat-atlas.notes",
    checklist: "medstat-atlas.checklist",
    theme: "medstat-atlas.theme"
  };

  const categoryOrder = ["全部", "存活分析", "預測模型", "機器學習", "統合分析", "縱向資料", "資料處理", "其他"];
  const state = {
    search: "",
    category: "全部",
    sort: "featured",
    favoritesOnly: false,
    customTopics: loadJSON(STORAGE.customTopics, []),
    favorites: new Set(loadJSON(STORAGE.favorites, [])),
    notes: loadJSON(STORAGE.notes, {}),
    checklist: loadJSON(STORAGE.checklist, {}),
    workflow: DATA.workflows[0].id
  };

  const el = {
    topicGrid: document.getElementById("topicGrid"),
    filterRow: document.getElementById("filterRow"),
    searchInput: document.getElementById("searchInput"),
    sortSelect: document.getElementById("sortSelect"),
    favoritesOnly: document.getElementById("favoritesOnly"),
    resultCount: document.getElementById("resultCount"),
    emptyState: document.getElementById("emptyState"),
    topicCount: document.getElementById("topicCount"),
    codeCount: document.getElementById("codeCount"),
    favoriteCount: document.getElementById("favoriteCount"),
    topicDialog: document.getElementById("topicDialog"),
    topicDialogContent: document.getElementById("topicDialogContent"),
    addTopicDialog: document.getElementById("addTopicDialog"),
    addTopicForm: document.getElementById("addTopicForm"),
    workflowButtons: document.getElementById("workflowButtons"),
    workflowCanvas: document.getElementById("workflowCanvas"),
    modelTableBody: document.getElementById("modelTableBody"),
    reportChecklist: document.getElementById("reportChecklist"),
    toast: document.getElementById("toast")
  };

  function loadJSON(key, fallback) {
    try {
      const value = localStorage.getItem(key);
      return value ? JSON.parse(value) : fallback;
    } catch (error) {
      return fallback;
    }
  }

  function saveJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      showToast("瀏覽器未允許儲存；內容只會保留到關閉頁面。", true);
    }
  }

  function allTopics() {
    return [...DATA.topics, ...state.customTopics];
  }

  function escapeHTML(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function normalize(value) {
    return String(value ?? "").toLowerCase().replace(/[–—]/g, "-").trim();
  }

  function showToast(message, isWarning) {
    el.toast.textContent = message;
    el.toast.style.background = isWarning ? "#8b4337" : "";
    el.toast.classList.add("show");
    window.clearTimeout(showToast.timer);
    showToast.timer = window.setTimeout(() => el.toast.classList.remove("show"), 2300);
  }

  function renderFilters() {
    const available = new Set(allTopics().map(topic => topic.category));
    const categories = categoryOrder.filter(item => item === "全部" || available.has(item));
    el.filterRow.innerHTML = categories.map(category => `
      <button class="filter-chip ${state.category === category ? "active" : ""}"
              type="button" data-category="${escapeHTML(category)}">${escapeHTML(category)}</button>
    `).join("");
  }

  function filteredTopics() {
    const query = normalize(state.search);
    const result = allTopics().filter(topic => {
      const searchable = normalize([
        topic.title,
        topic.category,
        topic.summary,
        ...(topic.tags || []),
        ...(topic.checks || []),
        topic.pitfall,
        topic.code
      ].join(" "));
      return (!query || searchable.includes(query)) &&
        (state.category === "全部" || topic.category === state.category) &&
        (!state.favoritesOnly || state.favorites.has(topic.id));
    });

    if (state.sort === "title") result.sort((a, b) => a.title.localeCompare(b.title, "zh-Hant"));
    if (state.sort === "category") result.sort((a, b) => a.category.localeCompare(b.category, "zh-Hant"));
    return result;
  }

  function topicCard(topic) {
    const tags = (topic.tags || []).slice(0, 4).map(tag => `<span>${escapeHTML(tag)}</span>`).join("");
    const favorite = state.favorites.has(topic.id);
    return `
      <article class="topic-card" style="--card-accent:${escapeHTML(topic.accent || "#1d6258")}">
        <div class="topic-card-top">
          <span class="topic-category">${escapeHTML(topic.category)} · ${escapeHTML(topic.level || "自訂")}</span>
          <button class="favorite-button ${favorite ? "active" : ""}" type="button"
                  data-favorite="${escapeHTML(topic.id)}" aria-label="${favorite ? "取消收藏" : "加入收藏"}"
                  title="${favorite ? "取消收藏" : "加入收藏"}">♥</button>
        </div>
        <h3>${escapeHTML(topic.title)}</h3>
        <p>${escapeHTML(topic.summary)}</p>
        <div class="topic-tags">${tags}</div>
        <button class="open-topic" type="button" data-open-topic="${escapeHTML(topic.id)}">打開速查 →</button>
      </article>
    `;
  }

  function renderTopics() {
    const topics = filteredTopics();
    el.topicGrid.innerHTML = topics.map(topicCard).join("");
    el.resultCount.textContent = `顯示 ${topics.length}／${allTopics().length} 個主題`;
    el.emptyState.hidden = topics.length > 0;
    el.topicGrid.hidden = topics.length === 0;
    updateStats();
  }

  function updateStats() {
    const topics = allTopics();
    el.topicCount.textContent = topics.length;
    el.codeCount.textContent = topics.filter(topic => topic.code && topic.code.trim()).length;
    el.favoriteCount.textContent = state.favorites.size;
  }

  function toggleFavorite(id) {
    if (state.favorites.has(id)) {
      state.favorites.delete(id);
      showToast("已取消收藏");
    } else {
      state.favorites.add(id);
      showToast("已加入收藏");
    }
    saveJSON(STORAGE.favorites, [...state.favorites]);
    renderTopics();
  }

  function openTopic(id) {
    const topic = allTopics().find(item => item.id === id);
    if (!topic) return;

    const useWhen = (topic.useWhen || [topic.summary]).map(item => `<li>${escapeHTML(item)}</li>`).join("");
    const checks = (topic.checks || ["依研究設計與資料結構確認模型假設。"])
      .map(item => `<li>${escapeHTML(item)}</li>`).join("");
    const codeSection = topic.code ? `
      <section class="detail-section">
        <h3>R 範例</h3>
        <div class="code-wrap">
          <div class="code-toolbar"><span>R · 可直接複製</span><button class="copy-button" type="button" data-copy-code>複製程式碼</button></div>
          <pre><code>${escapeHTML(topic.code)}</code></pre>
        </div>
      </section>` : "";

    el.topicDialogContent.innerHTML = `
      <article class="topic-detail" data-topic-id="${escapeHTML(topic.id)}">
        <p class="eyebrow">${escapeHTML(topic.category)} · ${escapeHTML(topic.level || "自訂主題")}</p>
        <h2>${escapeHTML(topic.title)}</h2>
        <p class="lead">${escapeHTML(topic.summary)}</p>
        <section class="detail-section"><h3>何時使用</h3><ul>${useWhen}</ul></section>
        <section class="detail-section"><h3>分析前檢查</h3><ul>${checks}</ul></section>
        ${codeSection}
        ${topic.pitfall ? `<section class="detail-section"><h3>常見陷阱</h3><div class="note-box"><p>${escapeHTML(topic.pitfall)}</p></div></section>` : ""}
        <section class="detail-section">
          <h3>我的筆記</h3>
          <textarea class="topic-note" data-topic-note="${escapeHTML(topic.id)}" placeholder="把自己的資料欄位、套件版本或分析決策記在這裡…">${escapeHTML(state.notes[topic.id] || "")}</textarea>
          <div class="note-status">輸入後會自動儲存在此瀏覽器。</div>
        </section>
      </article>
    `;
    el.topicDialog.showModal();
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    const temp = document.createElement("textarea");
    temp.value = text;
    temp.style.position = "fixed";
    temp.style.opacity = "0";
    document.body.appendChild(temp);
    temp.select();
    document.execCommand("copy");
    temp.remove();
    return Promise.resolve();
  }

  function renderWorkflows() {
    el.workflowButtons.innerHTML = DATA.workflows.map(flow => `
      <button type="button" class="${flow.id === state.workflow ? "active" : ""}" data-workflow="${flow.id}">${escapeHTML(flow.label)}</button>
    `).join("");
    renderWorkflowCanvas();
  }

  function renderWorkflowCanvas() {
    const flow = DATA.workflows.find(item => item.id === state.workflow) || DATA.workflows[0];
    const steps = flow.steps.map((step, index) => `
      <div class="flow-step">
        <span class="flow-number">0${index + 1}</span>
        <h4>${escapeHTML(step[0])}</h4>
        <p>${escapeHTML(step[1])}</p>
      </div>
    `).join("");

    el.workflowCanvas.innerHTML = `
      <div class="workflow-title">
        <div><h3>${escapeHTML(flow.title)}</h3><p>${escapeHTML(flow.subtitle)}</p></div>
        <span class="outcome-badge">${escapeHTML(flow.badge)}</span>
      </div>
      <div class="flowchart">${steps}</div>
      <div class="workflow-notes">
        <div class="note-box"><strong>建議做法</strong><p>${escapeHTML(flow.do)}</p></div>
        <div class="note-box"><strong>常見誤區</strong><p>${escapeHTML(flow.avoid)}</p></div>
      </div>
    `;
  }

  function renderModelTable() {
    el.modelTableBody.innerHTML = DATA.modelMap.map(row => `
      <tr>${row.map(cell => `<td>${escapeHTML(cell)}</td>`).join("")}</tr>
    `).join("");
  }

  function renderChecklist() {
    el.reportChecklist.innerHTML = DATA.checklist.map((item, index) => `
      <label class="check-item">
        <input type="checkbox" data-check-index="${index}" ${state.checklist[index] ? "checked" : ""}>
        <span>${escapeHTML(item)}</span>
      </label>
    `).join("");
  }

  function calculateRatio() {
    const beta = Number(document.getElementById("betaInput").value);
    const se = Number(document.getElementById("seInput").value);
    const output = document.getElementById("calculatorResult");
    if (!Number.isFinite(beta) || !Number.isFinite(se) || se < 0) {
      output.textContent = "請輸入有效的 β 與非負 SE。";
      return;
    }
    const estimate = Math.exp(beta);
    const lower = Math.exp(beta - 1.96 * se);
    const upper = Math.exp(beta + 1.96 * se);
    output.innerHTML = `<span>exp(β) 與 Wald 95% CI</span><br><strong>${estimate.toFixed(3)}</strong>（${lower.toFixed(3)}–${upper.toFixed(3)}）`;
  }

  function switchTab(tabName) {
    document.querySelectorAll("[role='tab']").forEach(tab => {
      const active = tab.dataset.tab === tabName;
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-selected", String(active));
    });
    document.querySelectorAll(".tab-panel").forEach(panel => {
      const active = panel.id === `panel-${tabName}`;
      panel.classList.toggle("active", active);
      panel.hidden = !active;
    });
  }

  function addCustomTopic(form) {
    const formData = new FormData(form);
    const title = formData.get("title").trim();
    const category = formData.get("category").trim();
    const summary = formData.get("summary").trim();
    const code = formData.get("code").trim();
    const id = `custom-${Date.now()}`;
    state.customTopics.unshift({
      id,
      title,
      category,
      summary,
      code,
      tags: ["自訂"],
      level: "自訂",
      accent: "#1d6258",
      useWhen: [summary],
      checks: ["請依你的研究設計補充適用條件與模型假設。"],
      pitfall: "這是自訂內容；正式分析前請再次確認程式與方法適用性。"
    });
    saveJSON(STORAGE.customTopics, state.customTopics);
    form.reset();
    el.addTopicDialog.close();
    state.category = "全部";
    renderFilters();
    renderTopics();
    showToast("自訂主題已儲存");
  }

  function exportData() {
    const payload = {
      app: "MedStat Atlas",
      version: 1,
      exportedAt: new Date().toISOString(),
      customTopics: state.customTopics,
      favorites: [...state.favorites],
      notes: state.notes,
      checklist: state.checklist
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `medstat-atlas-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
    showToast("備份檔已匯出");
  }

  function importData(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = event => {
      try {
        const payload = JSON.parse(event.target.result);
        if (payload.app !== "MedStat Atlas") throw new Error("invalid file");
        state.customTopics = Array.isArray(payload.customTopics) ? payload.customTopics : [];
        state.favorites = new Set(Array.isArray(payload.favorites) ? payload.favorites : []);
        state.notes = payload.notes && typeof payload.notes === "object" ? payload.notes : {};
        state.checklist = payload.checklist && typeof payload.checklist === "object" ? payload.checklist : {};
        saveJSON(STORAGE.customTopics, state.customTopics);
        saveJSON(STORAGE.favorites, [...state.favorites]);
        saveJSON(STORAGE.notes, state.notes);
        saveJSON(STORAGE.checklist, state.checklist);
        renderFilters();
        renderTopics();
        renderChecklist();
        showToast("備份內容已匯入");
      } catch (error) {
        showToast("無法讀取這個備份檔。", true);
      }
    };
    reader.readAsText(file);
  }

  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem(STORAGE.theme, theme); } catch (error) {}
  }

  function setupEvents() {
    el.searchInput.addEventListener("input", event => {
      state.search = event.target.value;
      renderTopics();
    });
    el.sortSelect.addEventListener("change", event => {
      state.sort = event.target.value;
      renderTopics();
    });
    el.favoritesOnly.addEventListener("change", event => {
      state.favoritesOnly = event.target.checked;
      renderTopics();
    });
    el.filterRow.addEventListener("click", event => {
      const button = event.target.closest("[data-category]");
      if (!button) return;
      state.category = button.dataset.category;
      renderFilters();
      renderTopics();
    });
    el.topicGrid.addEventListener("click", event => {
      const favoriteButton = event.target.closest("[data-favorite]");
      const openButton = event.target.closest("[data-open-topic]");
      if (favoriteButton) toggleFavorite(favoriteButton.dataset.favorite);
      if (openButton) openTopic(openButton.dataset.openTopic);
    });
    el.topicDialog.addEventListener("click", event => {
      const copyButton = event.target.closest("[data-copy-code]");
      if (copyButton) {
        const code = el.topicDialog.querySelector("pre code")?.textContent || "";
        copyText(code).then(() => showToast("R 程式碼已複製"));
      }
    });
    el.topicDialog.addEventListener("input", event => {
      if (!event.target.matches("[data-topic-note]")) return;
      const id = event.target.dataset.topicNote;
      state.notes[id] = event.target.value;
      saveJSON(STORAGE.notes, state.notes);
    });
    document.querySelector(".tab-list").addEventListener("click", event => {
      const tab = event.target.closest("[data-tab]");
      if (tab) switchTab(tab.dataset.tab);
    });
    el.workflowButtons.addEventListener("click", event => {
      const button = event.target.closest("[data-workflow]");
      if (!button) return;
      state.workflow = button.dataset.workflow;
      renderWorkflows();
    });
    el.reportChecklist.addEventListener("change", event => {
      const checkbox = event.target.closest("[data-check-index]");
      if (!checkbox) return;
      state.checklist[checkbox.dataset.checkIndex] = checkbox.checked;
      saveJSON(STORAGE.checklist, state.checklist);
    });
    document.getElementById("resetChecklist").addEventListener("click", () => {
      state.checklist = {};
      saveJSON(STORAGE.checklist, state.checklist);
      renderChecklist();
    });
    document.getElementById("calculateButton").addEventListener("click", calculateRatio);
    document.getElementById("addTopicButton").addEventListener("click", () => el.addTopicDialog.showModal());
    document.querySelectorAll("[data-close-dialog]").forEach(button => {
      button.addEventListener("click", () => el.addTopicDialog.close());
    });
    el.addTopicForm.addEventListener("submit", event => {
      event.preventDefault();
      if (el.addTopicForm.reportValidity()) addCustomTopic(el.addTopicForm);
    });
    document.getElementById("exportButton").addEventListener("click", exportData);
    document.getElementById("importInput").addEventListener("change", event => importData(event.target.files[0]));
    document.getElementById("randomTopicButton").addEventListener("click", () => {
      const topics = allTopics();
      openTopic(topics[Math.floor(Math.random() * topics.length)].id);
    });
    document.getElementById("themeToggle").addEventListener("click", () => {
      applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
    });
    document.addEventListener("keydown", event => {
      const isTyping = /input|textarea|select/i.test(document.activeElement.tagName);
      if (event.key === "/" && !isTyping) {
        event.preventDefault();
        switchTab("library");
        el.searchInput.focus();
      }
      if (event.key === "Escape" && el.topicDialog.open) el.topicDialog.close();
    });
  }

  function initialize() {
    const savedTheme = (() => {
      try { return localStorage.getItem(STORAGE.theme); } catch (error) { return null; }
    })();
    const preferredTheme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    applyTheme(savedTheme || preferredTheme);
    renderFilters();
    renderTopics();
    renderWorkflows();
    renderModelTable();
    renderChecklist();
    calculateRatio();
    setupEvents();
  }

  initialize();
})();
