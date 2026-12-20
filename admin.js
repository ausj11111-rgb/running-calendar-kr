/* ==========================================================================
   러닝 캘린더 — 운영자 페이지 스크립트 (admin.html)
   - 대회 추가·수정·삭제 → 목록 관리 (브라우저 localStorage 임시 저장)
   - data/races.js · data/races.json 텍스트 생성 → 복사 / 다운로드
   ========================================================================== */
(function () {
  "use strict";

  var LS_KEY = "running-races-admin-draft-v1";
  var REGIONS = ["서울", "경기", "강원", "충청", "전라", "경상", "제주"];
  var STATUS_OPTIONS = [
    { value: "open", label: "접수중" },
    { value: "upcoming", label: "접수예정" },
    { value: "closed", label: "마감" },
    { value: "tbd", label: "접수 미정" }
  ];
  var EVENT_TYPE_VALUES = ["full", "half", "10k", "5k", "trail", "ultra", "other"];
  var DEFAULT_NOTE =
    "각 대회 공식 홈페이지·공식 접수처와 대조해 확인한 정보입니다. 대회 일정과 참가비, 접수 상태는 주최 측 사정으로 바뀔 수 있으니 신청 전 공식 링크에서 꼭 다시 확인하세요.";

  var initial = window.RACES_DATA && typeof window.RACES_DATA === "object" ? window.RACES_DATA : null;
  var initialRaces = initial && Array.isArray(initial.races) ? initial.races : [];

  var races = clone(initialRaces);
  var editingId = null;
  var exportFormat = "js";
  var draftSavedAt = null;

  /* ------------------------------ 유틸 ------------------------------ */
  function $(id) {
    return document.getElementById(id);
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function todayYMD() {
    var d = new Date();
    return (
      d.getFullYear() +
      "-" +
      String(d.getMonth() + 1).padStart(2, "0") +
      "-" +
      String(d.getDate()).padStart(2, "0")
    );
  }

  function formatYMD(str) {
    if (!str) return "";
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(str);
    return m ? m[1] + "." + m[2] + "." + m[3] : str;
  }

  function formatDateTime(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    return (
      d.getFullYear() +
      "." +
      String(d.getMonth() + 1).padStart(2, "0") +
      "." +
      String(d.getDate()).padStart(2, "0") +
      " " +
      String(d.getHours()).padStart(2, "0") +
      ":" +
      String(d.getMinutes()).padStart(2, "0")
    );
  }

  function solidUrl(url) {
    if (typeof url !== "string") return "";
    return url.trim();
  }

  function splitList(str) {
    return String(str || "")
      .split(/[,\n]/)
      .map(function (s) {
        return s.trim();
      })
      .filter(function (s) {
        return s.length > 0;
      });
  }

  function statusLabel(status) {
    for (var i = 0; i < STATUS_OPTIONS.length; i++) {
      if (STATUS_OPTIONS[i].value === status) return STATUS_OPTIONS[i].label;
    }
    return status;
  }

  function sortRaces() {
    races.sort(function (a, b) {
      return String(a.date || "").localeCompare(String(b.date || "")) || String(a.name || "").localeCompare(String(b.name || ""), "ko");
    });
  }

  /* ------------------------------ 임시 저장 ------------------------------ */
  function readDraft() {
    try {
      var raw = window.localStorage.getItem(LS_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.races)) return parsed;
    } catch (e) {
      /* localStorage를 쓸 수 없는 환경(일부 file:// 브라우저 등)은 조용히 무시 */
    }
    return null;
  }

  function writeDraft() {
    draftSavedAt = new Date().toISOString();
    try {
      window.localStorage.setItem(LS_KEY, JSON.stringify({ savedAt: draftSavedAt, races: races }));
    } catch (e) {
      /* 저장 실패해도 화면 동작은 계속 */
    }
    renderBanner();
  }

  function clearDraft() {
    draftSavedAt = null;
    try {
      window.localStorage.removeItem(LS_KEY);
    } catch (e) {
      /* ignore */
    }
  }

  function renderBanner() {
    var text = $("draftBannerText");
    if (!text) return;
    if (draftSavedAt) {
      text.innerHTML =
        "<strong>브라우저 임시 저장본을 불러왔습니다</strong> · " +
        races.length +
        "개 대회 · 저장 " +
        esc(formatDateTime(draftSavedAt)) +
        " — 오른쪽에서 내보내 <code>data/races.js</code>를 교체하기 전까지는 실제 사이트에 반영되지 않습니다.";
    } else {
      text.innerHTML =
        "<strong>초기 data/races.js 데이터를 사용 중입니다</strong> · " +
        races.length +
        "개 대회 · 기준일 " +
        esc(formatYMD(initial && initial.updatedAt)) +
        (initial ? " — 대회를 추가·수정한 뒤 오른쪽에서 내보내세요." : " — data/races.js 파일을 확인하세요.");
    }
  }

  /* ------------------------------ 폼 ------------------------------ */
  function setVal(id, value) {
    var el = $(id);
    if (el) el.value = value == null ? "" : value;
  }

  function getVal(id) {
    var el = $(id);
    return el ? String(el.value || "").trim() : "";
  }

  function setEventTypes(types) {
    var list = Array.isArray(types) ? types : [];
    var boxes = document.querySelectorAll('input[name="eventType"]');
    for (var i = 0; i < boxes.length; i++) {
      boxes[i].checked = list.indexOf(boxes[i].value) !== -1;
    }
  }

  function getEventTypes() {
    var boxes = document.querySelectorAll('input[name="eventType"]');
    var checked = [];
    for (var i = 0; i < boxes.length; i++) {
      if (boxes[i].checked) checked.push(boxes[i].value);
    }
    return EVENT_TYPE_VALUES.filter(function (v) {
      return checked.indexOf(v) !== -1;
    });
  }

  function resetForm() {
    editingId = null;
    var form = $("raceForm");
    if (form) form.reset();
    setVal("f-region", "서울");
    setVal("f-status", "open");
    setVal("f-verifiedAt", todayYMD());
    setVal("f-highlight", false);
    var hl = $("f-highlight");
    if (hl) hl.checked = false;
    setEventTypes([]);
    hideError();
    setStatus("");
    var badge = $("editingBadge");
    if (badge) badge.hidden = true;
    var saveBtn = $("saveBtn");
    if (saveBtn) saveBtn.textContent = "목록에 저장";
    highlightEditingRow();
  }

  function fillForm(race) {
    editingId = race.id;
    setVal("f-name", race.name);
    setVal("f-date", race.date);
    setVal("f-endDate", race.endDate);
    setVal("f-region", race.region);
    setVal("f-city", race.city);
    setVal("f-venue", race.venue);
    setVal("f-status", race.status);
    setVal("f-verifiedAt", race.verifiedAt || todayYMD());
    setVal("f-regOpen", race.regOpen);
    setVal("f-regClose", race.regClose);
    setVal("f-regText", race.regText);
    setVal("f-statusNote", race.statusNote);
    setVal("f-feeSummary", race.feeSummary);
    setVal("f-feeDetail", race.feeDetail);
    setVal("f-officialUrl", race.officialUrl);
    setVal("f-applyUrl", race.applyUrl);
    setVal("f-sourceUrl", race.sourceUrl);
    setVal("f-tags", (race.tags || []).join(", "));
    setVal("f-events", (race.events || []).join(", "));
    setVal("f-description", race.description);
    var hl = $("f-highlight");
    if (hl) hl.checked = !!race.highlight;
    setEventTypes(race.eventTypes || []);

    var badge = $("editingBadge");
    if (badge) badge.hidden = false;
    var saveBtn = $("saveBtn");
    if (saveBtn) saveBtn.textContent = "수정 내용 저장";
    hideError();
    setStatus("");
    highlightEditingRow();
  }

  function highlightEditingRow() {
    var rows = document.querySelectorAll(".admin-race-row");
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      row.classList.toggle("is-editing", !!editingId && row.getAttribute("data-id") === editingId);
    }
  }

  function showError(msg) {
    var box = $("formError");
    if (!box) return;
    box.textContent = msg;
    box.hidden = false;
  }

  function hideError() {
    var box = $("formError");
    if (box) box.hidden = true;
  }

  var statusTimer = null;
  function setStatus(msg) {
    var el = $("formStatus");
    if (!el) return;
    el.textContent = msg || "";
    if (statusTimer) clearTimeout(statusTimer);
    if (msg) {
      statusTimer = setTimeout(function () {
        el.textContent = "";
      }, 4500);
    }
  }

  function normalizeUrl(value, label) {
    var v = String(value || "").trim();
    if (!v) return null;
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(v)) {
      v = "https://" + v;
    }
    if (!/^https?:\/\//i.test(v)) {
      throw new Error(label + "은(는) http:// 또는 https:// 로 시작하는 주소여야 합니다.");
    }
    try {
      new URL(v);
    } catch (e) {
      throw new Error(label + " 주소 형식이 올바르지 않습니다: " + value);
    }
    return v;
  }

  function isDateStr(v) {
    return /^\d{4}-\d{2}-\d{2}$/.test(v);
  }

  function readForm() {
    var name = getVal("f-name");
    if (!name) throw new Error("대회명을 입력하세요.");

    var date = getVal("f-date");
    if (!isDateStr(date)) throw new Error("대회일(시작일)을 YYYY-MM-DD 형식으로 입력하세요.");

    var endDate = getVal("f-endDate") || null;
    if (endDate && !isDateStr(endDate)) throw new Error("대회 종료일을 YYYY-MM-DD 형식으로 입력하세요.");
    if (endDate && endDate < date) throw new Error("대회 종료일은 시작일과 같거나 이후여야 합니다.");

    var region = getVal("f-region");
    if (REGIONS.indexOf(region) === -1) throw new Error("지역을 선택하세요.");

    var venue = getVal("f-venue");
    if (!venue) throw new Error("장소(출발지)를 입력하세요.");

    var status = getVal("f-status");
    var statusOk = STATUS_OPTIONS.some(function (s) {
      return s.value === status;
    });
    if (!statusOk) throw new Error("접수 상태를 선택하세요.");

    var verifiedAt = getVal("f-verifiedAt") || todayYMD();
    if (!isDateStr(verifiedAt)) throw new Error("정보 확인일을 YYYY-MM-DD 형식으로 입력하세요.");

    var regOpen = getVal("f-regOpen") || null;
    var regClose = getVal("f-regClose") || null;
    if (regOpen && !isDateStr(regOpen)) throw new Error("접수 시작일을 YYYY-MM-DD 형식으로 입력하세요.");
    if (regClose && !isDateStr(regClose)) throw new Error("접수 마감일을 YYYY-MM-DD 형식으로 입력하세요.");
    if (regOpen && regClose && regClose < regOpen) throw new Error("접수 마감일은 접수 시작일과 같거나 이후여야 합니다.");

    return {
      name: name,
      date: date,
      endDate: endDate,
      region: region,
      city: getVal("f-city") || (region === "서울" ? "서울" : region),
      venue: venue,
      events: splitList(getVal("f-events")),
      eventTypes: getEventTypes(),
      feeSummary: getVal("f-feeSummary") || "추후 공지",
      feeDetail: getVal("f-feeDetail") || "추후 공지",
      status: status,
      statusNote: getVal("f-statusNote") || "",
      regOpen: regOpen,
      regClose: regClose,
      regText: getVal("f-regText") || "추후 공지",
      officialUrl: normalizeUrl(getVal("f-officialUrl"), "공식 홈페이지 URL"),
      applyUrl: normalizeUrl(getVal("f-applyUrl"), "접수·신청 페이지 URL"),
      sourceUrl: normalizeUrl(getVal("f-sourceUrl"), "출처 URL"),
      verifiedAt: verifiedAt,
      description: getVal("f-description") || "",
      tags: splitList(getVal("f-tags")),
      highlight: !!($("f-highlight") && $("f-highlight").checked)
    };
  }

  function makeId(date) {
    var base = "race-" + String(date || todayYMD()).replace(/-/g, "") + "-";
    var id = base + Math.random().toString(36).slice(2, 6);
    while (
      races.some(function (r) {
        return r.id === id;
      })
    ) {
      id = base + Math.random().toString(36).slice(2, 6);
    }
    return id;
  }

  function handleSubmit(ev) {
    ev.preventDefault();
    hideError();
    var data;
    try {
      data = readForm();
    } catch (err) {
      showError(err.message);
      return;
    }

    if (editingId) {
      var idx = -1;
      for (var i = 0; i < races.length; i++) {
        if (races[i].id === editingId) {
          idx = i;
          break;
        }
      }
      if (idx !== -1) {
        data.id = editingId;
        races[idx] = data;
        setStatus("수정 저장됨 — 오른쪽에서 내보내세요 ✓");
      } else {
        data.id = makeId(data.date);
        editingId = data.id;
        races.push(data);
        setStatus("저장됨 — 오른쪽에서 내보내세요 ✓");
      }
    } else {
      data.id = makeId(data.date);
      editingId = data.id;
      races.push(data);
      var badge = $("editingBadge");
      if (badge) badge.hidden = false;
      var saveBtn = $("saveBtn");
      if (saveBtn) saveBtn.textContent = "수정 내용 저장";
      setStatus("저장됨 — 오른쪽에서 내보내세요 ✓");
    }

    sortRaces();
    writeDraft();
    renderAll();
  }

  /* ------------------------------ 목록 렌더링 ------------------------------ */
  function renderList() {
    var box = $("adminRaceList");
    var countEl = $("adminCount");
    if (!box) return;

    var q = ($("adminSearch") ? $("adminSearch").value : "").trim().toLowerCase();
    var list = races.filter(function (r) {
      if (!q) return true;
      return [r.name, r.region, r.city, r.venue, r.date].join(" ").toLowerCase().indexOf(q) !== -1;
    });

    if (countEl) countEl.textContent = "표시 " + list.length + "개 / 전체 " + races.length + "개";

    if (!list.length) {
      box.innerHTML = '<div class="admin-empty">' + (races.length ? "검색 결과가 없습니다." : "등록된 대회가 없습니다. 위 폼에서 첫 대회를 추가해 보세요.") + "</div>";
      return;
    }

    box.innerHTML = list
      .map(function (r) {
        var regionText = r.city ? r.region + " · " + r.city : r.region;
        return (
          '<div class="admin-race-row' +
          (editingId === r.id ? " is-editing" : "") +
          '" data-id="' +
          esc(r.id) +
          '">' +
          '<span class="admin-race-row__date">' +
          esc(formatYMD(r.date)) +
          (r.endDate ? "<br />~" + esc(formatYMD(r.endDate)) : "") +
          "</span>" +
          '<span class="admin-race-row__name">' +
          esc(r.name) +
          '<span class="admin-race-row__meta">' +
          esc(regionText) +
          " · " +
          esc(statusLabel(r.status)) +
          " · " +
          esc(r.feeSummary || "참가비 미기재") +
          "</span></span>" +
          '<span class="admin-race-row__btns">' +
          '<button type="button" class="icon-btn" data-action="edit" data-id="' +
          esc(r.id) +
          '">편집</button>' +
          '<button type="button" class="icon-btn icon-btn--danger" data-action="delete" data-id="' +
          esc(r.id) +
          '">삭제</button>' +
          "</span>" +
          "</div>"
        );
      })
      .join("");
  }

  /* ------------------------------ 내보내기 ------------------------------ */
  function orderedRace(r) {
    return {
      id: r.id,
      name: r.name,
      date: r.date,
      endDate: r.endDate || null,
      region: r.region,
      city: r.city || "",
      venue: r.venue || "",
      events: Array.isArray(r.events) ? r.events : [],
      eventTypes: EVENT_TYPE_VALUES.filter(function (v) {
        return Array.isArray(r.eventTypes) && r.eventTypes.indexOf(v) !== -1;
      }),
      feeSummary: r.feeSummary || "추후 공지",
      feeDetail: r.feeDetail || "추후 공지",
      status: r.status,
      statusNote: r.statusNote || "",
      regOpen: r.regOpen || null,
      regClose: r.regClose || null,
      regText: r.regText || "추후 공지",
      officialUrl: r.officialUrl || null,
      applyUrl: r.applyUrl || null,
      sourceUrl: r.sourceUrl || null,
      verifiedAt: r.verifiedAt || "",
      description: r.description || "",
      tags: Array.isArray(r.tags) ? r.tags : [],
      highlight: !!r.highlight
    };
  }

  function buildData() {
    return {
      updatedAt: todayYMD(),
      title: (initial && initial.title) || "전국 러닝 대회 캘린더",
      note: (initial && initial.note) || DEFAULT_NOTE,
      races: races.map(orderedRace)
    };
  }

  function jsFileText(data) {
    return (
      "/*\n" +
      " * 국내 러닝 대회 일정 데이터 (" +
      (data.title || "러닝 캘린더") +
      ")\n" +
      " * 기준일(updatedAt): " +
      data.updatedAt +
      "\n" +
      " * 수록 대회: " +
      data.races.length +
      "개\n" +
      " * 이 파일은 index.html / admin.html 에서 <script src=\"data/races.js\"> 로 바로 불러옵니다.\n" +
      " * (file:// 로 열어도, 정적 호스팅에서도 동작하도록 fetch 대신 전역 변수를 사용)\n" +
      " * admin.html 에서 내보낸 내용입니다. 이 파일을 통째로 교체하면 사이트에 반영됩니다.\n" +
      " */\n" +
      "window.RACES_DATA = " +
      JSON.stringify(data, null, 2) +
      ";\n"
    );
  }

  function currentExportText() {
    var data = buildData();
    return exportFormat === "js" ? jsFileText(data) : JSON.stringify(data, null, 2) + "\n";
  }

  function renderExport() {
    var area = $("exportArea");
    if (!area) return;
    var text = currentExportText();
    area.value = text;

    var tabJs = $("tabJs");
    var tabJson = $("tabJson");
    if (tabJs) tabJs.setAttribute("aria-selected", exportFormat === "js" ? "true" : "false");
    if (tabJson) tabJson.setAttribute("aria-selected", exportFormat === "json" ? "true" : "false");

    var info = $("exportInfo");
    if (info) {
      info.textContent =
        "현재 " +
        races.length +
        "개 대회 · 기준일 " +
        todayYMD() +
        " · " +
        text.length.toLocaleString("ko-KR") +
        "자 · " +
        (exportFormat === "js" ? "파일명 data/races.js" : "파일명 data/races.json");
    }
  }

  function renderAll() {
    renderBanner();
    renderList();
    renderExport();
    highlightEditingRow();
  }

  function copyText(text, btn) {
    var done = function () {
      if (!btn) return;
      var original = btn.getAttribute("data-label") || btn.textContent;
      btn.setAttribute("data-label", original);
      btn.textContent = "복사됨 ✓";
      setTimeout(function () {
        btn.textContent = original;
      }, 1800);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () {
        fallbackCopy(text, done);
      });
    } else {
      fallbackCopy(text, done);
    }
  }

  function fallbackCopy(text, done) {
    var area = $("exportArea");
    if (!area) return;
    area.focus();
    area.select();
    try {
      document.execCommand("copy");
      done();
    } catch (e) {
      window.prompt("아래 코드를 복사해 주세요 (Ctrl+C / ⌘+C):", text.slice(0, 2000));
    }
  }

  function download(filename, text, mime) {
    var blob = new Blob([text], { type: mime });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 200);
  }

  /* ------------------------------ 이벤트 ------------------------------ */
  function bindEvents() {
    var form = $("raceForm");
    if (form) form.addEventListener("submit", handleSubmit);

    var newBtn = $("newBtn");
    if (newBtn) {
      newBtn.addEventListener("click", function () {
        resetForm();
        var nameEl = $("f-name");
        if (nameEl) nameEl.focus();
        setStatus("새 대회 입력 모드");
      });
    }

    var clearBtn = $("clearFormBtn");
    if (clearBtn) {
      clearBtn.addEventListener("click", function () {
        resetForm();
        setStatus("입력 비움");
      });
    }

    var search = $("adminSearch");
    if (search) {
      search.addEventListener("input", renderList);
    }

    var listBox = $("adminRaceList");
    if (listBox) {
      listBox.addEventListener("click", function (ev) {
        var btn = ev.target.closest ? ev.target.closest("button[data-action]") : null;
        if (!btn) return;
        var action = btn.getAttribute("data-action");
        var id = btn.getAttribute("data-id");
        var race = null;
        for (var i = 0; i < races.length; i++) {
          if (races[i].id === id) {
            race = races[i];
            break;
          }
        }
        if (!race) return;

        if (action === "edit") {
          fillForm(race);
          var formEl = $("adminForm");
          if (formEl && formEl.scrollIntoView) {
            formEl.scrollIntoView({ behavior: "smooth", block: "start" });
          }
          var nameEl = $("f-name");
          if (nameEl) nameEl.focus({ preventScroll: true });
          setStatus("편집 중 — 수정 후 ‘수정 내용 저장’을 누르세요");
        } else if (action === "delete") {
          if (!window.confirm('"' + race.name + '" 대회를 목록에서 삭제할까요?\n(내보내기 전까지는 실제 사이트에는 반영되지 않습니다.)')) {
            return;
          }
          races = races.filter(function (r) {
            return r.id !== id;
          });
          if (editingId === id) resetForm();
          writeDraft();
          renderAll();
          setStatus("삭제됨 — 오른쪽에서 다시 내보내세요");
        }
      });
    }

    var tabJs = $("tabJs");
    var tabJson = $("tabJson");
    if (tabJs) {
      tabJs.addEventListener("click", function () {
        exportFormat = "js";
        renderExport();
      });
    }
    if (tabJson) {
      tabJson.addEventListener("click", function () {
        exportFormat = "json";
        renderExport();
      });
    }

    var copyBtn = $("copyBtn");
    if (copyBtn) {
      copyBtn.addEventListener("click", function () {
        copyText(currentExportText(), copyBtn);
      });
    }

    var dlJs = $("downloadJsBtn");
    if (dlJs) {
      dlJs.addEventListener("click", function () {
        download("races.js", jsFileText(buildData()), "text/javascript;charset=utf-8");
      });
    }

    var dlJson = $("downloadJsonBtn");
    if (dlJson) {
      dlJson.addEventListener("click", function () {
        download("races.json", JSON.stringify(buildData(), null, 2) + "\n", "application/json;charset=utf-8");
      });
    }

    var resetBtn = $("resetToInitial");
    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        if (!window.confirm("브라우저 임시 저장본을 지우고 data/races.js의 초기 데이터로 되돌릴까요?\n저장하지 않고 내보내지 않은 변경 내용은 사라집니다.")) {
          return;
        }
        races = clone(initialRaces);
        clearDraft();
        resetForm();
        renderAll();
        setStatus("초기 데이터로 되돌림");
      });
    }
  }

  /* ------------------------------ 시작 ------------------------------ */
  function init() {
    if (!initial) {
      var text = $("draftBannerText");
      if (text) {
        text.innerHTML =
          "<strong>data/races.js를 불러오지 못했습니다.</strong> admin.html과 같은 위치에 data/races.js 파일이 있는지 확인하세요.";
      }
    }

    var draft = readDraft();
    if (draft) {
      races = clone(draft.races);
      draftSavedAt = draft.savedAt || new Date().toISOString();
    }

    sortRaces();
    bindEvents();
    resetForm();
    renderAll();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
