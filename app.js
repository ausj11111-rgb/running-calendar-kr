/* ==========================================================================
   러닝 캘린더 — 메인 스크립트 (index.html)
   - 데이터: data/races.js 의 window.RACES_DATA (fetch 미사용 → file:// OK)
   - 기능: 요약 통계, 다음 대회 스포트라이트, 지역·월·종목·상태·키워드 필터,
           정렬, 월별 그룹 카드 렌더링, D-day 실시간 계산
   ========================================================================== */
(function () {
  "use strict";

  var REGION_ORDER = ["서울", "경기", "강원", "충청", "전라", "경상", "제주"];

  var EVENT_TYPES = [
    { key: "full", label: "풀코스" },
    { key: "half", label: "하프" },
    { key: "10k", label: "10km" },
    { key: "5k", label: "5km" },
    { key: "trail", label: "트레일" },
    { key: "ultra", label: "울트라" },
    { key: "other", label: "기타" }
  ];

  var STATUS_META = {
    open: { label: "접수중", order: 0 },
    upcoming: { label: "접수예정", order: 1 },
    tbd: { label: "접수 미정", order: 2 },
    closed: { label: "마감", order: 3 }
  };

  var STATUS_FILTER_ORDER = ["open", "upcoming", "closed", "tbd"];
  var DOW = ["일", "월", "화", "수", "목", "금", "토"];
  var MS_DAY = 86400000;

  var data = window.RACES_DATA;
  var races = [];

  var state = {
    q: "",
    region: "전체",
    month: "전체",
    event: "전체",
    status: "전체",
    sort: "date"
  };

  /* ------------------------------ 유틸 ------------------------------ */
  function $(id) {
    return document.getElementById(id);
  }

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function toDate(str) {
    if (!str) return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(str));
    if (!m) return null;
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }

  function startOfToday() {
    var now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }

  function addDays(date, n) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + n);
  }

  function diffDays(from, to) {
    return Math.round((to.getTime() - from.getTime()) / MS_DAY);
  }

  function ymd(date) {
    return (
      date.getFullYear() +
      "-" +
      String(date.getMonth() + 1).padStart(2, "0") +
      "-" +
      String(date.getDate()).padStart(2, "0")
    );
  }

  function formatDateKR(date) {
    if (!date) return "";
    return (
      date.getFullYear() +
      "." +
      String(date.getMonth() + 1).padStart(2, "0") +
      "." +
      String(date.getDate()).padStart(2, "0")
    );
  }

  function formatDateLong(date) {
    if (!date) return "";
    return formatDateKR(date) + " (" + DOW[date.getDay()] + ")";
  }

  function monthKeyOf(date) {
    return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0");
  }

  function monthLabel(key) {
    var parts = key.split("-");
    return parts[0] + "년 " + Number(parts[1]) + "월";
  }

  function shortMD(date) {
    return Number(date.getMonth() + 1) + "." + date.getDate();
  }

  function safeUrl(url) {
    if (typeof url !== "string") return "";
    var trimmed = url.trim();
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    return "";
  }

  function regionLabel(race) {
    var city = race.city || "";
    if (city.indexOf(race.region) === 0) {
      city = city.slice(race.region.length).trim();
    }
    return city ? race.region + " · " + city : race.region;
  }

  function ddayInfo(race) {
    var today = startOfToday();
    if (today < race._start) {
      var n = diffDays(today, race._start);
      return { type: "future", n: n, text: "D-" + n };
    }
    if (today <= race._end) {
      return { type: "today", n: 0, text: race._start.getTime() === race._end.getTime() ? "D-DAY" : "진행 중" };
    }
    return { type: "past", n: diffDays(race._end, today), text: "종료" };
  }

  function tagClass(label) {
    if (/트레일|JTR|DAY|200km|마스터|챌린지|힐링|키즈/.test(label)) return "tag tag--trail";
    if (/^풀/.test(label)) return "tag tag--full";
    if (/울트라|100km|50km/.test(label)) return "tag tag--ultra";
    return "tag";
  }

  function haystack(race) {
    return [
      race.name,
      race.region,
      race.city,
      race.venue,
      race.description,
      (race.tags || []).join(" "),
      (race.events || []).join(" "),
      race.feeSummary,
      race.feeDetail,
      race.statusNote,
      race.regText,
      STATUS_META[race.status] ? STATUS_META[race.status].label : "",
      monthLabel(race._monthKey),
      formatDateLong(race._start)
    ]
      .join(" ")
      .toLowerCase();
  }

  /* ------------------------------ 초기화 ------------------------------ */
  function prepareRaces(rawList) {
    return rawList
      .map(function (r) {
        var start = toDate(r.date) || new Date(2099, 0, 1);
        var end = toDate(r.endDate) || start;
        if (end < start) end = start;
        var copy = Object.assign({}, r);
        copy._start = start;
        copy._end = end;
        copy._monthKey = monthKeyOf(start);
        copy._hay = haystack(copy);
        return copy;
      })
      .sort(function (a, b) {
        return a._start - b._start || String(a.name).localeCompare(String(b.name), "ko");
      });
  }

  function showFatal(message) {
    var list = $("raceList");
    if (list) {
      list.innerHTML =
        '<div class="empty-state" style="margin-top:14px"><div class="empty-state__icon" aria-hidden="true">⚠️</div><h3>대회 데이터를 불러오지 못했습니다</h3><p>' +
        esc(message) +
        "</p></div>";
    }
    var rc = $("resultsCount");
    if (rc) rc.textContent = "데이터 오류";
  }

  /* ------------------------------ 상단 요약 ------------------------------ */
  function renderHero() {
    var total = races.length;
    var counts = { open: 0, upcoming: 0, closed: 0, tbd: 0 };
    races.forEach(function (r) {
      if (counts[r.status] != null) counts[r.status]++;
    });

    var set = function (id, text) {
      var el = $(id);
      if (el) el.textContent = text;
    };

    set("statTotal", total);
    set("statOpen", counts.open);
    set("statUpcoming", counts.upcoming);
    set("statClosed", counts.closed + counts.tbd);
    set("heroCount", total);

    if (data.updatedAt) {
      var up = toDate(data.updatedAt);
      if (up) {
        set("updatedBadge", formatDateKR(up));
        set("footerUpdated", data.updatedAt);
      }
    }
    var fy = $("footerYear");
    if (fy) fy.textContent = String(new Date().getFullYear());

    renderDataNotice();
    renderSpotlight();
    renderNextOpen();
  }

  function renderDataNotice() {
    var box = $("dataNotice");
    if (!box) return;
    var updated = toDate(data.updatedAt);
    if (!updated) {
      box.hidden = true;
      return;
    }
    var age = diffDays(updated, startOfToday());
    if (age > 7) {
      box.hidden = false;
      box.innerHTML =
        "⚠️ <span>이 데이터는 <strong>" +
        esc(age + "일 전(" + formatDateKR(updated) + ")") +
        "</strong> 기준입니다. 그사이 접수 상태·마감일이 바뀌었을 수 있으니 카드의 공식 링크에서 꼭 확인하세요. 운영자는 <a href=\"admin.html\">admin.html</a>에서 최신 정보로 업데이트할 수 있습니다.</span>";
    } else {
      box.hidden = true;
    }
  }

  function findNextRace() {
    var today = startOfToday();
    var upcoming = races.filter(function (r) {
      return r._end >= today;
    });
    if (!upcoming.length) return null;
    // 같은 날 시작하는 대회가 여러 개면 접수중 → 접수예정 → 마감 순
    upcoming.sort(function (a, b) {
      var d = a._start - b._start;
      if (d !== 0) return d;
      var oa = STATUS_META[a.status] ? STATUS_META[a.status].order : 9;
      var ob = STATUS_META[b.status] ? STATUS_META[b.status].order : 9;
      return oa - ob;
    });
    return upcoming[0];
  }

  function renderSpotlight() {
    var card = $("nextRaceSpotlight");
    if (!card) return;
    var race = findNextRace();
    if (!race) {
      $("nextRaceDday").textContent = "–";
      $("nextRaceTitle").textContent = "예정된 대회가 없습니다";
      $("nextRaceMeta").textContent = "admin.html에서 새 대회를 추가해 보세요.";
      $("nextRaceFee").textContent = "";
      card.removeAttribute("data-race-id");
      return;
    }
    var info = ddayInfo(race);
    $("nextRaceDday").textContent = info.text;
    $("nextRaceTitle").textContent = race.name;
    var meta = [formatDateLong(race._start)];
    if (race._end.getTime() !== race._start.getTime()) {
      meta.push("~ " + formatDateLong(race._end));
    }
    meta.push(regionLabel(race));
    meta.push(race.venue);
    $("nextRaceMeta").textContent = meta.join(" · ");

    var fee = race.feeSummary && race.feeSummary !== "추후 공지" ? "참가비 " + race.feeSummary : "참가비 추후 공지";
    var statusLabel = STATUS_META[race.status] ? STATUS_META[race.status].label : "";
    $("nextRaceFee").textContent = fee + " · " + statusLabel;

    card.setAttribute("data-race-id", race.id);
    card.setAttribute("href", "#race-" + race.id);

    if (!card._bound) {
      card._bound = true;
      card.addEventListener("click", function (ev) {
        var id = card.getAttribute("data-race-id");
        if (!id) return;
        ev.preventDefault();
        resetAllFilters(false);
        var target = document.getElementById("race-" + id);
        if (target) {
          target.scrollIntoView({ behavior: "smooth", block: "center" });
          target.classList.add("is-highlight");
        }
        if (history.replaceState) history.replaceState(null, "", "#race-" + id);
      });
    }
  }

  function renderNextOpen() {
    var box = $("nextOpenMini");
    if (!box) return;
    var today = startOfToday();
    var candidates = races
      .filter(function (r) {
        var open = toDate(r.regOpen);
        return r.status === "upcoming" && open && open >= today;
      })
      .sort(function (a, b) {
        return toDate(a.regOpen) - toDate(b.regOpen) || a._start - b._start;
      });

    if (!candidates.length) {
      // 기준일이 지나 '접수예정'이 모두 과거가 된 경우를 위한 안내
      var pending = races.filter(function (r) {
        return r.status === "upcoming" && toDate(r.regOpen);
      });
      if (pending.length) {
        pending.sort(function (a, b) {
          return toDate(a.regOpen) - toDate(b.regOpen);
        });
        var p = pending[0];
        box.innerHTML =
          '<span class="open-date">' +
          esc(shortMD(toDate(p.regOpen))) +
          "</span> <strong>" +
          esc(p.name) +
          "</strong> 접수 시작 예정 — 날짜가 지났다면 공식 링크를 확인하세요.";
      } else {
        box.textContent = "접수 시작이 예정된 대회가 없습니다. 접수 중인 대회를 확인해 보세요.";
      }
      return;
    }

    var firstDate = toDate(candidates[0].regOpen);
    var sameDay = candidates.filter(function (r) {
      return toDate(r.regOpen).getTime() === firstDate.getTime();
    });
    var names = sameDay
      .slice(0, 2)
      .map(function (r) {
        return r.name;
      })
      .join(", ");
    var extra = sameDay.length > 2 ? " 외 " + (sameDay.length - 2) + "개" : "";
    var dday = diffDays(today, firstDate);
    var when = dday === 0 ? "오늘" : dday === 1 ? "내일" : "D-" + dday;
    box.innerHTML =
      "다음 접수 오픈 <span class=\"open-date\">" +
      esc(formatDateLong(firstDate)) +
      " (" +
      esc(when) +
      ")</span> <strong>" +
      esc(names + extra) +
      "</strong>";
  }

  /* ------------------------------ 필터 칩 ------------------------------ */
  function buildChipGroup(container, items, current, className, onPick) {
    if (!container) return;
    container.innerHTML = items
      .map(function (it) {
        var pressed = it.value === current ? "true" : "false";
        var countHtml = it.count != null ? '<span class="chip__count">' + it.count + "</span>" : "";
        return (
          '<button type="button" class="chip ' +
          className +
          '" data-value="' +
          esc(it.value) +
          '" aria-pressed="' +
          pressed +
          '">' +
          esc(it.label) +
          countHtml +
          "</button>"
        );
      })
      .join("");

    if (!container._bound) {
      container._bound = true;
      container.addEventListener("click", function (ev) {
        var btn = ev.target.closest ? ev.target.closest("button.chip") : null;
        if (!btn) return;
        onPick(btn.getAttribute("data-value"));
      });
    }
  }

  function countBy(list, predicate) {
    return list.reduce(function (acc, item) {
      return acc + (predicate(item) ? 1 : 0);
    }, 0);
  }

  function renderChips() {
    // 지역
    var regionItems = [{ value: "전체", label: "전체", count: races.length }];
    REGION_ORDER.forEach(function (region) {
      var c = countBy(races, function (r) {
        return r.region === region;
      });
      if (c > 0) regionItems.push({ value: region, label: region, count: c });
    });
    buildChipGroup($("regionChips"), regionItems, state.region, "chip--region", function (value) {
      state.region = value || "전체";
      renderChips();
      renderResults();
    });

    // 월별
    var monthMap = {};
    races.forEach(function (r) {
      monthMap[r._monthKey] = (monthMap[r._monthKey] || 0) + 1;
    });
    var monthKeys = Object.keys(monthMap).sort();
    var monthItems = [{ value: "전체", label: "전체", count: races.length }];
    monthKeys.forEach(function (key) {
      var parts = key.split("-");
      monthItems.push({
        value: key,
        label: parts[0].slice(2) + "." + parts[1], // 예: 27.02
        count: monthMap[key]
      });
    });
    buildChipGroup($("monthChips"), monthItems, state.month, "chip--month", function (value) {
      state.month = value || "전체";
      renderChips();
      renderResults();
    });

    // 종목
    var eventItems = [{ value: "전체", label: "전체", count: races.length }];
    EVENT_TYPES.forEach(function (et) {
      var c = countBy(races, function (r) {
        return (r.eventTypes || []).indexOf(et.key) !== -1;
      });
      if (c > 0) eventItems.push({ value: et.key, label: et.label, count: c });
    });
    buildChipGroup($("eventChips"), eventItems, state.event, "chip--event", function (value) {
      state.event = value || "전체";
      renderChips();
      renderResults();
    });

    // 접수 상태
    var statusItems = [{ value: "전체", label: "전체", count: races.length }];
    STATUS_FILTER_ORDER.forEach(function (key) {
      var c = countBy(races, function (r) {
        return r.status === key;
      });
      if (c > 0) statusItems.push({ value: key, label: STATUS_META[key].label, count: c });
    });
    buildChipGroup($("statusChips"), statusItems, state.status, "chip--status", function (value) {
      state.status = value || "전체";
      renderChips();
      renderResults();
    });
  }

  /* ------------------------------ 필터링 / 정렬 ------------------------------ */
  function getFiltered() {
    var tokens = state.q
      .toLowerCase()
      .split(/\s+/)
      .filter(function (t) {
        return t.length > 0;
      });

    var list = races.filter(function (r) {
      if (state.region !== "전체" && r.region !== state.region) return false;
      if (state.month !== "전체" && r._monthKey !== state.month) return false;
      if (state.event !== "전체" && (r.eventTypes || []).indexOf(state.event) === -1) return false;
      if (state.status !== "전체" && r.status !== state.status) return false;
      for (var i = 0; i < tokens.length; i++) {
        if (r._hay.indexOf(tokens[i]) === -1) return false;
      }
      return true;
    });

    if (state.sort === "name") {
      list.sort(function (a, b) {
        return String(a.name).localeCompare(String(b.name), "ko");
      });
    } else if (state.sort === "deadline") {
      list.sort(function (a, b) {
        var oa = STATUS_META[a.status] ? STATUS_META[a.status].order : 9;
        var ob = STATUS_META[b.status] ? STATUS_META[b.status].order : 9;
        if (oa !== ob) return oa - ob;
        if (a.status === "open") {
          var ca = toDate(a.regClose);
          var cb = toDate(b.regClose);
          if (ca && cb) return ca - cb || a._start - b._start;
          if (ca) return -1;
          if (cb) return 1;
        }
        if (a.status === "upcoming") {
          var oa2 = toDate(a.regOpen);
          var ob2 = toDate(b.regOpen);
          if (oa2 && ob2) return oa2 - ob2 || a._start - b._start;
          if (oa2) return -1;
          if (ob2) return 1;
        }
        return a._start - b._start || String(a.name).localeCompare(String(b.name), "ko");
      });
    } else {
      list.sort(function (a, b) {
        return a._start - b._start || String(a.name).localeCompare(String(b.name), "ko");
      });
    }

    return list;
  }

  function activeFilterCount() {
    var n = 0;
    if (state.q.trim()) n++;
    if (state.region !== "전체") n++;
    if (state.month !== "전체") n++;
    if (state.event !== "전체") n++;
    if (state.status !== "전체") n++;
    return n;
  }

  function renderActiveFilters() {
    var box = $("activeFilters");
    if (!box) return;
    var items = [];
    if (state.q.trim()) items.push({ key: "q", text: '검색 "' + state.q.trim() + '"' });
    if (state.region !== "전체") items.push({ key: "region", text: "지역: " + state.region });
    if (state.month !== "전체") items.push({ key: "month", text: "월: " + monthLabel(state.month) });
    if (state.event !== "전체") {
      var et = EVENT_TYPES.filter(function (e) {
        return e.key === state.event;
      })[0];
      items.push({ key: "event", text: "종목: " + (et ? et.label : state.event) });
    }
    if (state.status !== "전체") {
      items.push({ key: "status", text: "상태: " + (STATUS_META[state.status] ? STATUS_META[state.status].label : state.status) });
    }

    box.innerHTML = items
      .map(function (it) {
        return (
          '<span class="active-tag">' +
          esc(it.text) +
          '<button type="button" data-remove="' +
          it.key +
          '" aria-label="' +
          esc(it.text) +
          ' 필터 해제">×</button></span>'
        );
      })
      .join("");
  }

  /* ------------------------------ 카드 렌더링 ------------------------------ */
  function cardHtml(race) {
    var info = ddayInfo(race);
    var official = safeUrl(race.officialUrl);
    var apply = safeUrl(race.applyUrl);
    var source = safeUrl(race.sourceUrl);

    // 날짜 타일
    var dayText = String(race._start.getDate());
    var multi = race._end.getTime() !== race._start.getTime();
    var ddaysClass = "date-tile__ddays" + (info.type === "today" ? " is-dday" : "");
    var ddaysText = info.type === "past" ? "종료" : info.text;

    // 배지
    var statusLabel = STATUS_META[race.status] ? STATUS_META[race.status].label : race.status;
    var ddayBadgeClass =
      "badge badge--dday" +
      (info.type === "past" ? " is-past" : "") +
      (info.type === "today" ? " is-today" : "");
    var ddayBadgeText = info.type === "future" ? "대회까지 " + info.text : info.text;

    // 종목 태그
    var events = Array.isArray(race.events) ? race.events : [];
    var eventTags;
    if (events.length) {
      eventTags = events
        .map(function (label) {
          return '<span class="' + tagClass(label) + '">' + esc(label) + "</span>";
        })
        .join("");
    } else {
      eventTags = '<span class="tag tag--muted">종목 추후 공지</span>';
    }

    // 설명 + 더보기 토글
    var desc = race.description || "";
    var descId = "desc-" + race.id;
    var descHtml = desc ? '<p class="race-card__desc" id="' + esc(descId) + '">' + esc(desc) + "</p>" : "";
    var toggleHtml =
      desc && desc.length > 68
        ? '<button type="button" class="desc-toggle" data-desc-toggle="' + esc(descId) + '" aria-expanded="false">더 보기 ▾</button>'
        : "";

    // 링크 버튼
    var actions = [];
    if (official) {
      actions.push(
        '<a class="btn btn--ghost btn--sm" href="' +
          esc(official) +
          '" target="_blank" rel="noopener noreferrer">공식 홈페이지 ↗</a>'
      );
    }
    if (apply && race.status !== "closed") {
      actions.push(
        '<a class="btn btn--primary btn--sm" href="' +
          esc(apply) +
          '" target="_blank" rel="noopener noreferrer">' +
          (race.status === "upcoming" ? "접수 페이지 ↗" : "접수 · 신청 ↗") +
          "</a>"
      );
    } else if (!apply && official && race.status === "upcoming") {
      actions.push(
        '<a class="btn btn--primary btn--sm" href="' +
          esc(official) +
          '" target="_blank" rel="noopener noreferrer">접수 정보 보기 ↗</a>'
      );
    }

    var verified = race.verifiedAt ? formatDateKR(toDate(race.verifiedAt)) : "";
    var sourceLine =
      (verified ? verified + " 확인" : "확인일 미기재") +
      (source
        ? ' · <a href="' +
          esc(source) +
          '" target="_blank" rel="noopener noreferrer" title="확인한 출처 페이지 열기">출처</a>'
        : "");

    var feeDetail = race.feeDetail && race.feeDetail !== race.feeSummary ? race.feeDetail : "";
    var noteHtml = race.statusNote ? '<span class="status-note">' + esc(race.statusNote) + "</span>" : "";

    var titleHtml = official
      ? '<a href="' +
        esc(official) +
        '" target="_blank" rel="noopener noreferrer">' +
        esc(race.name) +
        "</a>"
      : esc(race.name);

    var dateRangeHtml = multi ? '<span class="date-tile__ddays">~ ' + esc(shortMD(race._end)) + "</span>" : "";

    return (
      '<article class="race-card' +
      (race.highlight ? " is-highlight" : "") +
      '" id="race-' +
      esc(race.id) +
      '" data-status="' +
      esc(race.status) +
      '">' +
      '<div class="date-tile" aria-label="' +
      esc(formatDateLong(race._start)) +
      '">' +
      '<span class="date-tile__year">' +
      race._start.getFullYear() +
      "</span>" +
      '<span class="date-tile__month">' +
      (race._start.getMonth() + 1) +
      "월</span>" +
      '<span class="date-tile__day">' +
      esc(dayText) +
      "</span>" +
      '<span class="date-tile__dow">' +
      DOW[race._start.getDay()] +
      "요일</span>" +
      dateRangeHtml +
      '<span class="' +
      ddaysClass +
      '">' +
      esc(ddaysText) +
      "</span>" +
      "</div>" +
      '<div class="race-card__body">' +
      '<div class="race-card__badges">' +
      '<span class="badge badge--region">' +
      esc(regionLabel(race)) +
      "</span>" +
      '<span class="badge badge--status ' +
      esc(race.status) +
      '">' +
      esc(statusLabel) +
      "</span>" +
      '<span class="' +
      ddayBadgeClass +
      '">' +
      esc(ddayBadgeText) +
      "</span>" +
      "</div>" +
      '<h3 class="race-card__title">' +
      titleHtml +
      "</h3>" +
      '<p class="race-card__venue">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11z"></path><circle cx="12" cy="10" r="2.6"></circle></svg>' +
      "<span>" +
      esc(race.venue) +
      "</span></p>" +
      '<div class="tag-row">' +
      eventTags +
      "</div>" +
      '<dl class="info-rows">' +
      '<div class="info-row info-row--fee"><dt>참가비</dt><dd>' +
      esc(race.feeSummary || "추후 공지") +
      (feeDetail ? '<span class="fee-detail">' + esc(feeDetail) + "</span>" : "") +
      "</dd></div>" +
      '<div class="info-row info-row--note"><dt>접수</dt><dd>' +
      esc(race.regText || "추후 공지") +
      noteHtml +
      "</dd></div>" +
      "</dl>" +
      descHtml +
      toggleHtml +
      '<div class="race-card__foot">' +
      '<span class="race-card__verified">' +
      sourceLine +
      "</span>" +
      '<div class="race-card__actions">' +
      actions.join("") +
      "</div>" +
      "</div>" +
      "</div>" +
      "</article>"
    );
  }

  function renderResults() {
    var list = getFiltered();
    var total = races.length;
    var countEl = $("resultsCount");
    var listEl = $("raceList");
    var emptyEl = $("emptyState");
    if (!countEl || !listEl || !emptyEl) return;

    var active = activeFilterCount();
    countEl.innerHTML =
      active > 0
        ? "조건에 맞는 대회 <b>" + list.length + "</b>개 <span style=\"font-weight:600;color:var(--muted)\">/ 전체 " + total + "개</span>"
        : "전체 대회 <b>" + list.length + "</b>개";

    renderActiveFilters();

    if (!list.length) {
      listEl.innerHTML = "";
      emptyEl.hidden = false;
      return;
    }
    emptyEl.hidden = true;

    if (state.sort === "date") {
      // 월별 그룹
      var groups = [];
      var lastKey = null;
      list.forEach(function (r) {
        if (r._monthKey !== lastKey) {
          groups.push({ key: r._monthKey, items: [] });
          lastKey = r._monthKey;
        }
        groups[groups.length - 1].items.push(r);
      });
      listEl.innerHTML = groups
        .map(function (g) {
          return (
            '<section class="month-group" aria-label="' +
            esc(monthLabel(g.key)) +
            '">' +
            '<h2 class="month-head">' +
            esc(monthLabel(g.key)) +
            '<span class="month-count">' +
            g.items.length +
            "개</span>" +
            '<span class="month-line" aria-hidden="true"></span>' +
            "</h2>" +
            '<div class="card-grid">' +
            g.items.map(cardHtml).join("") +
            "</div>" +
            "</section>"
          );
        })
        .join("");
    } else {
      listEl.innerHTML = '<div class="card-grid" style="margin-top:18px">' + list.map(cardHtml).join("") + "</div>";
    }
  }

  /* ------------------------------ 필터 초기화 / 이벤트 ------------------------------ */
  function resetAllFilters(skipRender) {
    state.q = "";
    state.region = "전체";
    state.month = "전체";
    state.event = "전체";
    state.status = "전체";
    state.sort = "date";
    var input = $("searchInput");
    if (input) input.value = "";
    var clear = $("searchClear");
    if (clear) clear.classList.remove("is-visible");
    var sort = $("sortSelect");
    if (sort) sort.value = "date";
    if (!skipRender) {
      renderChips();
      renderResults();
    }
  }

  function bindEvents() {
    var input = $("searchInput");
    var clear = $("searchClear");
    if (input) {
      input.addEventListener("input", function () {
        state.q = input.value || "";
        if (clear) clear.classList.toggle("is-visible", state.q.length > 0);
        renderResults();
      });
    }
    if (clear) {
      clear.addEventListener("click", function () {
        state.q = "";
        if (input) {
          input.value = "";
          input.focus();
        }
        clear.classList.remove("is-visible");
        renderResults();
      });
    }

    var reset = $("resetFilters");
    if (reset) reset.addEventListener("click", function () { resetAllFilters(false); });
    var emptyReset = $("emptyReset");
    if (emptyReset) emptyReset.addEventListener("click", function () { resetAllFilters(false); });

    var sort = $("sortSelect");
    if (sort) {
      sort.addEventListener("change", function () {
        state.sort = sort.value || "date";
        renderResults();
      });
    }

    var activeBox = $("activeFilters");
    if (activeBox) {
      activeBox.addEventListener("click", function (ev) {
        var btn = ev.target.closest ? ev.target.closest("button[data-remove]") : null;
        if (!btn) return;
        var key = btn.getAttribute("data-remove");
        if (key === "q") {
          state.q = "";
          if (input) input.value = "";
          if (clear) clear.classList.remove("is-visible");
        } else if (key === "region") state.region = "전체";
        else if (key === "month") state.month = "전체";
        else if (key === "event") state.event = "전체";
        else if (key === "status") state.status = "전체";
        renderChips();
        renderResults();
      });
    }

    var listEl = $("raceList");
    if (listEl) {
      listEl.addEventListener("click", function (ev) {
        var btn = ev.target.closest ? ev.target.closest("button[data-desc-toggle]") : null;
        if (!btn) return;
        var p = document.getElementById(btn.getAttribute("data-desc-toggle"));
        if (!p) return;
        var open = p.classList.toggle("is-open");
        btn.setAttribute("aria-expanded", open ? "true" : "false");
        btn.textContent = open ? "접기 ▴" : "더 보기 ▾";
      });
    }

    var toTop = $("toTop");
    if (toTop) {
      window.addEventListener(
        "scroll",
        function () {
          toTop.classList.toggle("is-visible", window.scrollY > 480);
        },
        { passive: true }
      );
      toTop.addEventListener("click", function () {
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    }
  }

  /* ------------------------------ 시작 ------------------------------ */
  function init() {
    bindEvents();

    if (!data || !Array.isArray(data.races)) {
      showFatal("data/races.js 파일이 없거나 형식이 올바르지 않습니다. 파일이 index.html과 같은 폴더 구조에 있는지 확인하세요.");
      return;
    }
    if (!data.races.length) {
      showFatal("등록된 대회가 없습니다. admin.html에서 대회를 추가하고 data/races.js를 교체하세요.");
      return;
    }

    races = prepareRaces(data.races);
    renderHero();
    renderChips();
    renderResults();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
