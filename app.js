/* 세일모아 app.js — data/sales.json 을 읽어 유통사·형태·지점·분류·특별 필터로 그린다. */
(function () {
  "use strict";

  var FAV_KEY = "saleMoa.favorites.v1";
  var VIEW_KEY = "salemoa.view";
  var DATA_URL = "data/sales.json";
  var ALL_BRANCH = "전체 지점";

  var state = {
    items: [],
    baseDate: null,
    retailer: "전체",
    type: "전체",
    branch: ALL_BRANCH,
    cat: "전체",
    q: "",
    sort: "deadline",
    favOnly: false,
    allBranchOnly: false,
    view: loadView(),
    openId: null,
    favorites: loadFavorites()
  };

  var els = {
    grid: document.getElementById("grid"),
    q: document.getElementById("q"),
    sort: document.getElementById("sort"),
    shown: document.getElementById("shownCount"),
    total: document.getElementById("totalCount"),
    base: document.getElementById("baseDate"),
    generated: document.getElementById("generatedAt"),
    hint: document.getElementById("filterHint"),
    favFilter: document.getElementById("favFilter"),
    favCount: document.getElementById("favCount"),
    branchRow: document.getElementById("branchRow"),
    branchChips: document.getElementById("branchChips"),
    branchHint: document.getElementById("branchHint"),
    allBranchFilter: document.getElementById("allBranchFilter"),
    allBranchCount: document.getElementById("allBranchCount"),
    viewCard: document.getElementById("viewCard"),
    viewList: document.getElementById("viewList")
  };

  var ACCENT = {
    "롯데": "var(--lot)",
    "신세계": "var(--ssg)",
    "현대": "var(--hyu)",
    "갤러리아": "var(--gal)",
    "AK플라자": "var(--akp)",
    "스타필드": "var(--sfd)"
  };

  function loadFavorites() {
    try {
      var raw = localStorage.getItem(FAV_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }

  function saveFavorites() {
    try { localStorage.setItem(FAV_KEY, JSON.stringify(state.favorites)); } catch (e) {}
  }

  /* 보기 모드 — 카드("card") 또는 한 줄("list"), localStorage(salemoa.view)에 유지 */
  function loadView() {
    try {
      var v = localStorage.getItem(VIEW_KEY);
      return (v === "list" || v === "card") ? v : "card";
    } catch (e) { return "card"; }
  }

  function saveView(v) {
    try { localStorage.setItem(VIEW_KEY, v); } catch (e) {}
  }

  function syncViewButtons() {
    if (els.viewCard) els.viewCard.setAttribute("aria-pressed", String(state.view === "card"));
    if (els.viewList) els.viewList.setAttribute("aria-pressed", String(state.view === "list"));
  }

  function setView(v) {
    if (state.view === v) return;
    state.view = v;
    state.openId = null;
    saveView(v);
    syncViewButtons();
    render();
  }

  function branchKey(it) { return it.retailer + "|" + it.branch; }

  function isFav(it) { return state.favorites.indexOf(branchKey(it)) !== -1; }

  function toggleFav(it) {
    var k = branchKey(it);
    var i = state.favorites.indexOf(k);
    if (i === -1) state.favorites.push(k); else state.favorites.splice(i, 1);
    saveFavorites();
    renderCounts();
    render();
  }

  function fmtDate(s) {
    if (!s) return "";
    var p = s.split("-");
    return p[1].replace(/^0/, "") + "." + p[2];
  }

  function todayInSeoul() {
    var now = new Date();
    var utc = now.getTime() + now.getTimezoneOffset() * 60000;
    var seoul = new Date(utc + 9 * 3600000);
    return seoul.toISOString().slice(0, 10);
  }

  function daysLeft(end) {
    var t = todayInSeoul();
    var a = Date.parse(end + "T00:00:00+09:00");
    var b = Date.parse(t + "T00:00:00+09:00");
    return Math.round((a - b) / 86400000);
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* 전 지점 공통 여부 — branch 표기가 ‘전 지점 공통’이면 그 유통사의 전 지점 행사다. */
  function isAllBranches(it) { return it.branch === "전 지점 공통" || it.is_all_branches === true; }

  /* 유통사·형태만 적용한 목록 — 지점 목록과 특별 필터 건수의 기준 */
  function baseList() {
    return state.items.filter(function (it) {
      if (state.retailer !== "전체" && it.retailer !== state.retailer) return false;
      if (state.type !== "전체" && it.store_type !== state.type) return false;
      return true;
    });
  }

  function matches(it) {
    if (state.retailer !== "전체" && it.retailer !== state.retailer) return false;
    if (state.type !== "전체" && it.store_type !== state.type) return false;
    if (state.branch !== ALL_BRANCH && it.branch !== state.branch) return false;
    if (state.cat !== "전체" && it.category !== state.cat) return false;
    if (state.allBranchOnly && !isAllBranches(it)) return false;
    if (state.favOnly && !isFav(it)) return false;
    if (state.q) {
      var hay = [it.title, it.branch, it.retailer, it.category, it.summary, it.store_type].join(" ").toLowerCase();
      var words = state.q.toLowerCase().split(/\s+/).filter(Boolean);
      for (var i = 0; i < words.length; i++) if (hay.indexOf(words[i]) === -1) return false;
    }
    return true;
  }

  function sorted(list) {
    var arr = list.slice();
    if (state.sort === "latest") {
      arr.sort(function (a, b) {
        if (a.start_date === b.start_date) return a.end_date < b.end_date ? -1 : 1;
        return a.start_date < b.start_date ? 1 : -1;
      });
    } else {
      arr.sort(function (a, b) {
        if (a.end_date === b.end_date) return a.start_date < b.start_date ? -1 : 1;
        return a.end_date < b.end_date ? -1 : 1;
      });
    }
    return arr;
  }

  function cleanSummary(it) {
    var s = it.summary || "";
    return s.replace(/^\s*\d{1,4}\.\d{1,2}(\.\d{1,2})?\s*~\s*\d{1,4}\.\d{1,2}(\.\d{1,2})?\s*·\s*/, "");
  }

  function cardHTML(it) {
    var acc = ACCENT[it.retailer] || "var(--ink)";
    var d = daysLeft(it.end_date);
    var ended = d < 0;
    var dlabel = ended ? "종료" : (d === 0 ? "D-DAY" : "D-" + d);
    var soon = (!ended && d <= 3) ? " soon" : "";
    var fav = isFav(it);
    var cls = "card" + soon + (ended ? " ended" : "") + (isAllBranches(it) ? " grand" : "");
    var flags = "";
    if (isAllBranches(it)) flags += '<span class="badge flag allb">🏢 전 지점 공통</span>';
    var branch = isAllBranches(it) ? "" : '<span class="branch">' + esc(it.branch) + '</span>';
    return '' +
      '<article class="' + cls + '" style="--accent:' + acc + '" data-id="' + esc(it.id) +
        '" data-start="' + esc(it.start_date) + '" data-end="' + esc(it.end_date) + '">' +
        '<div class="card-top">' +
          '<span class="badge">' + esc(it.retailer) + '</span>' +
          '<span class="badge ghost">' + esc(it.store_type) + '</span>' +
          flags + branch +
          '<span class="dday' + (d > 7 ? ' calm' : '') + '">' + dlabel + '</span>' +
        '</div>' +
        '<h3>' + esc(it.title) + '</h3>' +
        '<div class="meta">' +
          '<span class="period">' + fmtDate(it.start_date) + ' ~ ' + fmtDate(it.end_date) + '</span>' +
          '<span class="cat">' + esc(it.category) + '</span>' +
        '</div>' +
        '<p class="summary">' + esc(cleanSummary(it)) + '</p>' +
        '<div class="card-foot">' +
          '<a class="golink" href="' + esc(it.official_url) + '" target="_blank" rel="noopener nofollow">공식 페이지 →</a>' +
          '<button class="favbtn" type="button" data-fav="' + esc(it.id) + '" aria-pressed="' + fav + '"' +
            ' title="' + esc(it.branch) + ' 즐겨찾기">' + (fav ? "★" : "☆") + ' 지점</button>' +
        '</div>' +
      '</article>';
  }

  function rowHTML(it) {
    var acc = ACCENT[it.retailer] || "var(--ink)";
    var d = daysLeft(it.end_date);
    var ended = d < 0;
    var dlabel = ended ? "종료" : (d === 0 ? "D-DAY" : "D-" + d);
    var fav = isFav(it);
    var isOpen = state.openId === it.id;
    var detId = "det-" + it.id;
    var flag = isAllBranches(it) ? '<span class="badge flag allb">🏢 전 지점 공통</span>' : '';
    var sum = cleanSummary(it);
    return '' +
      '<article class="row' + (ended ? ' ended' : '') + (isAllBranches(it) ? ' grand' : '') +
        '" style="--accent:' + acc + '" data-id="' + esc(it.id) +
        '" data-start="' + esc(it.start_date) + '" data-end="' + esc(it.end_date) + '">' +
        '<div class="row-head">' +
          '<button type="button" class="row-main" data-row="' + esc(it.id) + '" aria-expanded="' + isOpen +
            '" aria-controls="' + esc(detId) + '">' +
            '<span class="row-title">' + esc(it.title) + '</span>' +
            '<span class="row-sub">' +
              '<span class="row-period">' + fmtDate(it.start_date) + ' ~ ' + fmtDate(it.end_date) + '</span>' +
              '<span class="row-dday' + (d > 7 || ended ? ' calm' : '') + '">' + dlabel + '</span>' +
              '<span class="row-caret" aria-hidden="true">▾</span>' +
            '</span>' +
          '</button>' +
        '</div>' +
        '<div class="row-detail" id="' + esc(detId) + '"' + (isOpen ? '' : ' hidden') + '>' +
          '<div class="d-tags">' + esc(it.retailer) + ' · ' + esc(it.store_type) + ' · ' + esc(it.category) + ' ' + flag + '</div>' +
          '<div class="d-line"><span class="d-k">지점</span>' + esc(it.branch) + '</div>' +
          (sum ? '<div class="d-line"><span class="d-k">요약</span>' + esc(sum) + '</div>' : '') +
          '<div class="row-acts">' +
            '<a class="golink" href="' + esc(it.official_url) + '" target="_blank" rel="noopener nofollow">공식 페이지 →</a>' +
            '<button class="favbtn" type="button" data-fav="' + esc(it.id) + '" aria-pressed="' + fav + '"' +
              ' title="' + esc(it.branch) + ' 즐겨찾기">' + (fav ? "★" : "☆") + ' 지점</button>' +
          '</div>' +
        '</div>' +
      '</article>';
  }

  function render() {
    var list = sorted(state.items.filter(matches));
    if (state.openId && !list.some(function (x) { return x.id === state.openId; })) {
      state.openId = null;
    }
    var isList = state.view === "list";
    els.grid.className = "grid" + (isList ? " listview" : "");
    els.grid.innerHTML = list.length
      ? (isList ? list.map(rowHTML).join("") : list.map(cardHTML).join(""))
      : '<div class="empty"><strong>조건에 맞는 행사가 없습니다</strong>필터를 풀거나 다른 검색어로 찾아보세요.</div>';
    els.shown.textContent = list.length;
    var parts = [];
    if (state.retailer !== "전체") parts.push(state.retailer);
    if (state.type !== "전체") parts.push(state.type);
    if (state.branch !== ALL_BRANCH) parts.push(state.branch);
    if (state.cat !== "전체") parts.push(state.cat);
    if (state.allBranchOnly) parts.push("전 지점 공통");
    if (state.favOnly) parts.push("관심 지점");
    if (state.q) parts.push('"' + state.q + '"');
    els.hint.textContent = parts.length ? parts.join(" · ") : "전체 유통사 · 전체 형태 · 전체 분류";
    syncViewButtons();
  }

  function branchChip(name, count) {
    return '<button class="chip branchchip" type="button" data-branch="' + esc(name) + '" aria-pressed="' +
      String(state.branch === name) + '">' + esc(name) + ' <b>' + count + '</b></button>';
  }

  /* 유통사·형태가 바뀌면 지점 목록을 다시 만들고, 없어진 지점 선택은 전체로 되돌린다. */
  function renderBranches() {
    if (state.retailer === "전체") {
      state.branch = ALL_BRANCH;
      els.branchRow.hidden = true;
      els.branchHint.hidden = false;
      els.branchChips.innerHTML = "";
      return;
    }
    els.branchHint.hidden = true;
    els.branchRow.hidden = false;

    var list = baseList();
    var counts = {};
    list.forEach(function (it) { counts[it.branch] = (counts[it.branch] || 0) + 1; });
    var names = Object.keys(counts).sort(function (a, b) {
      if (counts[b] !== counts[a]) return counts[b] - counts[a];
      return a.localeCompare(b, "ko");
    });
    if (state.branch !== ALL_BRANCH && names.indexOf(state.branch) === -1) {
      state.branch = ALL_BRANCH;
    }
    var html = branchChip(ALL_BRANCH, list.length);
    html += names.map(function (n) { return branchChip(n, counts[n]); }).join("");
    els.branchChips.innerHTML = html;

    Array.prototype.forEach.call(els.branchChips.querySelectorAll("[data-branch]"), function (b) {
      b.addEventListener("click", function () {
        state.branch = b.getAttribute("data-branch");
        /* 특정 지점을 고르면 전 지점 공통 필터는 풀린다(둘을 같이 켜면 결과가 비므로). */
        if (state.branch !== ALL_BRANCH && state.allBranchOnly) {
          state.allBranchOnly = false;
          renderCounts();
        }
        Array.prototype.forEach.call(els.branchChips.querySelectorAll("[data-branch]"), function (x) {
          x.setAttribute("aria-pressed", String(x === b));
        });
        render();
      });
    });
  }

  function renderCounts() {
    var counts = { "전체": state.items.length };
    state.items.forEach(function (it) { counts[it.retailer] = (counts[it.retailer] || 0) + 1; });
    document.querySelectorAll("[data-count]").forEach(function (b) {
      b.textContent = counts[b.getAttribute("data-count")] || 0;
    });

    /* 전 지점 공통 건수는 지금 고른 유통사·형태 안에서 센다 — 유통사를 바꾸면 그 유통사의 건수로 바뀐다. */
    var base = baseList();
    if (els.allBranchCount) els.allBranchCount.textContent = base.filter(isAllBranches).length;
    if (els.allBranchFilter) els.allBranchFilter.setAttribute("aria-pressed", String(state.allBranchOnly));

    var favBranches = {};
    state.items.forEach(function (it) { if (isFav(it)) favBranches[branchKey(it)] = 1; });
    if (els.favCount) els.favCount.textContent = Object.keys(favBranches).length;
    if (els.favFilter) els.favFilter.setAttribute("aria-pressed", String(state.favOnly));
  }

  function setPressed(selector, attr, value) {
    document.querySelectorAll(selector).forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.getAttribute(attr) === value));
    });
  }

  function bind() {
    document.querySelectorAll("[data-retailer]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.retailer = b.getAttribute("data-retailer");
        setPressed("[data-retailer]", "data-retailer", state.retailer);
        renderBranches();
        renderCounts();
        render();
      });
    });
    document.querySelectorAll("[data-type]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.type = b.getAttribute("data-type");
        setPressed("[data-type]", "data-type", state.type);
        renderBranches();
        renderCounts();
        render();
      });
    });
    document.querySelectorAll("[data-cat]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.cat = b.getAttribute("data-cat");
        setPressed("[data-cat]", "data-cat", state.cat);
        render();
      });
    });

    if (els.allBranchFilter) {
      els.allBranchFilter.addEventListener("click", function () {
        state.allBranchOnly = !state.allBranchOnly;
        /* 전 지점 공통을 켜면 지점 선택은 ‘전체 지점’으로 돌려, 고른 유통사의 전 지점 행사가 모두 보이게 한다. */
        if (state.allBranchOnly) {
          state.branch = ALL_BRANCH;
          renderBranches();
        }
        renderCounts();
        render();
      });
    }

    if (els.favFilter) {
      els.favFilter.addEventListener("click", function () {
        state.favOnly = !state.favOnly;
        renderCounts();
        render();
      });
    }

    var t = null;
    els.q.addEventListener("input", function () {
      clearTimeout(t);
      t = setTimeout(function () { state.q = els.q.value.trim(); render(); }, 120);
    });

    els.sort.addEventListener("change", function () {
      state.sort = els.sort.value;
      render();
    });

    els.grid.addEventListener("click", function (e) {
      var b = e.target.closest("[data-fav]");
      if (b) {
        var id = b.getAttribute("data-fav");
        var it = state.items.filter(function (x) { return x.id === id; })[0];
        if (it) toggleFav(it);
        return;
      }
      var rowBtn = e.target.closest("[data-row]");
      if (rowBtn) {
        var rid = rowBtn.getAttribute("data-row");
        state.openId = (state.openId === rid) ? null : rid;
        render();
      }
    });

    if (els.viewCard) els.viewCard.addEventListener("click", function () { setView("card"); });
    if (els.viewList) els.viewList.addEventListener("click", function () { setView("list"); });
  }

  function init() {
    fetch(DATA_URL, { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (data) {
        state.items = (data.sales || []).filter(function (it) { return it.end_date; });
        state.baseDate = data.base_date;
        if (els.total) els.total.textContent = state.items.length;
        if (els.base && data.base_date) els.base.textContent = data.base_date.replace(/-/g, ".");
        if (els.generated && data.generated_at) {
          var d = new Date(data.generated_at);
          els.generated.textContent = isNaN(d) ? "—" :
            (d.getMonth() + 1) + "." + d.getDate() + " " +
            String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
        }
        renderBranches();
        renderCounts();
        syncViewButtons();
        render();
        bind();
      })
      .catch(function (err) {
        els.grid.innerHTML = '<div class="empty"><strong>세일 목록을 불러오지 못했습니다</strong>' +
          'data/sales.json 파일을 확인하세요. (' + esc(err.message) + ')</div>';
      });
  }

  init();
})();
