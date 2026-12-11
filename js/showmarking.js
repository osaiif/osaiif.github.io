const WATCHLIST_BTN_LABEL = 'Add to Watchlist';
const MARKAS_BTN_LABEL = 'Mark As';
const AUTH_PROMPT_MESSAGE = 'Sign in or Sign up to continue';
const MARKAS_OPTIONS = [
  { id: 'dnf', label: 'Did Not Finish' },
  { id: 'watched', label: 'Watched' },
];
const STAR_COUNT = 5;
const TOAST_VISIBLE_MS = 2200;
const WEEKDAY_LABELS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTH_LABELS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_LABELS_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
document.addEventListener('DOMContentLoaded', () => {
  const actionsBox = document.querySelector('.show-actions');
  if (!actionsBox) return;
  const watchlistBtn      = document.getElementById('watchlist-btn');
  const markasBtnLabel    = document.getElementById('markas-btn-label');
  const markasToggle      = document.getElementById('markas-toggle');
  const markasOptionsWrap = document.getElementById('markas-options');
  const starsTrack        = document.getElementById('markas-stars-track');
  const starsFg           = document.getElementById('markas-stars-fg');
  if (watchlistBtn)   watchlistBtn.textContent  = WATCHLIST_BTN_LABEL;
  if (markasBtnLabel) markasBtnLabel.textContent = MARKAS_BTN_LABEL;
  if (markasOptionsWrap) {
    markasOptionsWrap.innerHTML = MARKAS_OPTIONS.map((opt) =>
      `<button type="button" class="markas-option" data-action="${opt.id}">${opt.label}</button>`
    ).join('');
  }
  const watchedMarkasBtn = markasOptionsWrap
    ? markasOptionsWrap.querySelector('[data-action="watched"]')
    : null;
  const markasContextEl = document.getElementById('markas-context');
  const seasonSectionEl = document.getElementById('show-seasons');
  const seasonListEl    = document.getElementById('season-list');
  const SEASON_POSTER_BASE = 'https://image.tmdb.org/t/p/w185';
  let seasonsData  = [];
  const seasonLogs = {};
  const SEASON_STILL_BASE = 'https://image.tmdb.org/t/p/w300';
  const openSeasons   = {};
  const episodesCache = {};
  let activeSeason = null;
  let applyStarsRating = null;
  function findSeason(n) {
    for (let i = 0; i < seasonsData.length; i++) {
      if (seasonsData[i].number === n) return seasonsData[i];
    }
    return null;
  }
  function seasonDisplayName(season) {
    return season.name || ('Season ' + season.number);
  }
  function setMarkAsContext(seasonNumber) {
    activeSeason = seasonNumber;
    const season = seasonNumber == null ? null : findSeason(seasonNumber);
    if (markasContextEl) {
      markasContextEl.textContent = season ? seasonDisplayName(season) : '';
      markasContextEl.hidden = !season;
    }
    const log = season ? seasonLogs[season.number] : null;
    if (markasOptionsWrap) {
      markasOptionsWrap.querySelectorAll('.markas-option').forEach((b) => {
        b.classList.toggle('-selected', !!log && log.status === b.dataset.action);
      });
    }
  }
  let toastEl    = null;
  let toastTimer = null;
  function showAuthPrompt() {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'watchlist-toast';
      toastEl.textContent = AUTH_PROMPT_MESSAGE;
      document.body.appendChild(toastEl);
    }
    toastEl.classList.remove('-visible');
    void toastEl.offsetWidth;
    toastEl.classList.add('-visible');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('-visible');
    }, TOAST_VISIBLE_MS);
  }
  function closeMarkAs() {
    if (markasToggle) markasToggle.checked = false;
  }
  if (markasBtnLabel) {
    markasBtnLabel.addEventListener('click', () => {
      setMarkAsContext(null);
    });
  }
  if (markasToggle && starsFg) {
    markasToggle.addEventListener('change', () => {
      if (markasToggle.checked) {
        starsFg.style.width = '0%';
      }
    });
  }
  if (watchlistBtn) {
    watchlistBtn.addEventListener('click', () => {
      showAuthPrompt();
    });
  }
  if (markasOptionsWrap) {
    markasOptionsWrap.addEventListener('click', (e) => {
      const btn = e.target.closest('.markas-option');
      if (!btn) return;
      closeMarkAs();
      if (btn.dataset.action === 'watched') {
        openWatchedPopover(activeSeason);
      } else if (activeSeason != null) {
        commitSeasonLog(activeSeason, { status: btn.dataset.action });
      } else {
        showAuthPrompt();
      }
    });
  }
  if (starsTrack && starsFg) {
    let dragging = false;
    function percentFromEvent(e) {
      const rect = starsTrack.getBoundingClientRect();
      const x    = e.clientX - rect.left;
      const pct  = (x / rect.width) * 100;
      return Math.max(0, Math.min(100, pct));
    }
    function buildSnapPoints() {
      const rect         = starsTrack.getBoundingClientRect();
      const totalWidth   = rect.width;
      if (totalWidth === 0) return [];
      const computed      = window.getComputedStyle(starsTrack);
      const letterSpacing = parseFloat(computed.letterSpacing) || 0;
      const slotWidth     = totalWidth / STAR_COUNT;
      const glyphWidth    = slotWidth - letterSpacing;
      const pts = [];
      for (let i = 0; i < STAR_COUNT; i++) {
        const starStart = i * slotWidth;
        pts.push((starStart + glyphWidth * 0.5) / totalWidth * 100);
        pts.push((i + 1) * slotWidth / totalWidth * 100);
      }
      return pts;
    }
    function snapToHalfStar(pct) {
      const pts = buildSnapPoints();
      if (!pts.length) return Math.round(pct / 10) * 10;
      if (pct < pts[0] / 2) return 0;
      let nearest = pts[0];
      let minDist = Math.abs(pct - pts[0]);
      for (let i = 1; i < pts.length; i++) {
        const dist = Math.abs(pct - pts[i]);
        if (dist < minDist) { minDist = dist; nearest = pts[i]; }
      }
      return nearest;
    }
    function setFill(pct) {
      starsFg.style.width = snapToHalfStar(pct) + '%';
    }
    applyStarsRating = (rating) => {
      const pts = buildSnapPoints();
      const idx = Math.round(rating * 2) - 1;
      starsFg.style.width = (rating > 0 && pts[idx] !== undefined ? pts[idx] : 0) + '%';
    };
    function readStarsRating() {
      const pct = parseFloat(starsFg.style.width) || 0;
      if (pct <= 0) return 0;
      const pts = buildSnapPoints();
      if (!pts.length) return Math.round(pct / 10) / 2;
      let best = 0;
      let minDist = Infinity;
      for (let i = 0; i < pts.length; i++) {
        const dist = Math.abs(pct - pts[i]);
        if (dist < minDist) { minDist = dist; best = i; }
      }
      return (best + 1) / 2;
    }
    starsTrack.addEventListener('pointerdown', (e) => {
      dragging = true;
      starsTrack.setPointerCapture(e.pointerId);
      setFill(percentFromEvent(e));
    });
    starsTrack.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      setFill(percentFromEvent(e));
    });
    function finishDrag(e) {
      if (!dragging) return;
      dragging = false;
      const rating = readStarsRating();
      closeMarkAs();
      if (activeSeason != null) {
        commitSeasonLog(activeSeason, { rating: rating > 0 ? rating : null });
      } else {
        showAuthPrompt();
      }
    }
    starsTrack.addEventListener('pointerup',     finishDrag);
    starsTrack.addEventListener('pointercancel', finishDrag);
  }
  const watchdateToggle = document.getElementById('watchdate-toggle');
  const wdPopover       = document.getElementById('watchdate-popover');
  const wdShowNameEl    = document.getElementById('wd-show-name');
  const wdShowYearEl    = document.getElementById('wd-show-year');
  const wdCalendarEl    = document.getElementById('wd-calendar');
  const wdDurationEl    = document.getElementById('wd-duration');
  const wdFieldStart    = document.getElementById('wd-field-start');
  const wdFieldEnd      = document.getElementById('wd-field-end');
  const wdValues = {
    start: document.getElementById('wd-value-start'),
    end:   document.getElementById('wd-value-end'),
  };
  const wdQuickBtn  = document.getElementById('wd-quick-btn');
  const wdCancelBtn = document.getElementById('wd-cancel-btn');
  const wdSaveBtn   = document.getElementById('wd-save-btn');
  const wdJumpToggle   = document.getElementById('wd-jump-toggle');
  const wdJumpMonthsEl = document.getElementById('wd-jump-months');
  const wdJumpYearsEl  = document.getElementById('wd-jump-years');
  const wdSeasonsEl    = document.getElementById('wd-seasons');
  const wdReSeasonsEl  = document.getElementById('wd-reseasons');
  const wdRewatchBtn   = document.getElementById('wd-rewatch-btn');
  const wdSwitchEl     = document.getElementById('wd-switch');
  const wdSwitchBtn    = document.getElementById('wd-switch-btn');
  const wdSwitchLabel  = document.getElementById('wd-switch-label');
  const wdSwitchMenu   = document.getElementById('wd-switch-menu');
  if (!watchdateToggle || !wdPopover || !wdCalendarEl) {
    return;
  }
  function todayMidnight() {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }
  const WD_TODAY = todayMidnight();
  let wdView        = new Date(WD_TODAY);
  let wdActiveField = 'start';
  let wdJumpYear    = WD_TODAY.getFullYear();
  const wdRange = { start: null, end: null };
  let wdSeason        = null;
  let wdFloorOverride = null;
  let wdLastWasSeason = false;
  let wdStep = 'dates';
  let wdPicked = {};
  let wdTargets = [];
  let wdRewatchOn = false;
  let wdRePicked = {};
  let wdReTargets = [];
  let wdGroups = [];
  let wdGroup = 'first';
  let wdStore = {};
  let wdFloors = {};
  const WD_GROUP_LABELS = { first: 'First watch', re: 'Second watch' };
  function wdFloorDate() {
    if (wdFloorOverride) return wdFloorOverride;
    const meta = window.tvboxShowMeta;
    if (meta && meta.firstAirDate) {
      const parsed = new Date(meta.firstAirDate + 'T00:00:00');
      if (!isNaN(parsed.getTime())) return parsed;
    }
    return new Date(1900, 0, 1);
  }
  function wdMinDate() { return wdFloorDate(); }
  function wdMaxDate() { return WD_TODAY; }
  function sameDay(a, b) {
    return !!a && !!b &&
      a.getFullYear() === b.getFullYear() &&
      a.getMonth() === b.getMonth() &&
      a.getDate() === b.getDate();
  }
  function formatDate(d) {
    return MONTH_LABELS_SHORT[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear();
  }
  function wdNavIcon(dir) {
    const path = dir === 'prev' ? 'M15 6l-6 6 6 6' : 'M9 6l6 6-6 6';
    return '<svg viewBox="0 0 24 24"><path d="' + path +
      '" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }
  function wdNavBtn(dir, disabled) {
    return '<button type="button" class="wd-cal-nav" data-nav="' + dir + '"' +
      (disabled ? ' disabled' : '') + '>' + wdNavIcon(dir) + '</button>';
  }
  function renderWdCalendar() {
    const min = wdMinDate();
    const max = wdMaxDate();
    const viewYM = new Date(wdView.getFullYear(), wdView.getMonth(), 1);
    const prevMonthLastDay = new Date(viewYM.getFullYear(), viewYM.getMonth(), 0);
    const nextMonthFirstDay = new Date(viewYM.getFullYear(), viewYM.getMonth() + 1, 1);
    const prevDisabled = prevMonthLastDay < min;
    const nextDisabled = nextMonthFirstDay > max;
    let html = '<div class="wd-cal-head">';
    html += wdNavBtn('prev', prevDisabled);
    html += '<button type="button" class="wd-cal-label" data-jump>' +
      MONTH_LABELS_LONG[viewYM.getMonth()] + ' ' + viewYM.getFullYear() + '</button>';
    html += wdNavBtn('next', nextDisabled);
    html += '</div>';
    html += '<div class="wd-weekdays">' +
      WEEKDAY_LABELS.map((w) => '<span>' + w + '</span>').join('') + '</div>';
    html += '<div class="wd-days">';
    const firstWeekday = viewYM.getDay();
    for (let i = 0; i < firstWeekday; i++) {
      html += '<span class="wd-day -empty"></span>';
    }
    const daysInMonth = new Date(viewYM.getFullYear(), viewYM.getMonth() + 1, 0).getDate();
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(viewYM.getFullYear(), viewYM.getMonth(), day);
      const disabled = d < min || d > max;
      const isToday = sameDay(d, WD_TODAY);
      const isStart = sameDay(d, wdRange.start);
      const isEnd   = sameDay(d, wdRange.end);
      const sameStartEnd = wdRange.start && wdRange.end && sameDay(wdRange.start, wdRange.end);
      let inRange = false;
      if (wdRange.start && wdRange.end) {
        inRange = d > wdRange.start && d < wdRange.end;
      }
      const cls = ['wd-day'];
      if (disabled) cls.push('-disabled');
      if (isToday) cls.push('-today');
      if (isStart || isEnd) cls.push('-selected');
      if (isStart && wdRange.end && !sameStartEnd) cls.push('-range-start');
      if (isEnd && wdRange.start && !sameStartEnd) cls.push('-range-end');
      if (inRange) cls.push('-inrange');
      html += '<button type="button" class="' + cls.join(' ') + '"' +
        (disabled ? ' disabled' : '') + ' data-day="' + d.getTime() + '">' + day + '</button>';
    }
    html += '</div>';
    wdCalendarEl.innerHTML = html;
  }
  function wdCanNavigate(dir) {
    const min = wdMinDate();
    const max = wdMaxDate();
    const viewYM = new Date(wdView.getFullYear(), wdView.getMonth(), 1);
    if (dir < 0) {
      return new Date(viewYM.getFullYear(), viewYM.getMonth(), 0) >= min;
    }
    return new Date(viewYM.getFullYear(), viewYM.getMonth() + 1, 1) <= max;
  }
  function wdNavigate(dir, animate) {
    wdView = new Date(wdView.getFullYear(), wdView.getMonth() + dir, 1);
    renderWdCalendar();
    if (animate) {
      wdCalendarEl.classList.remove('-slide-next', '-slide-prev');
      void wdCalendarEl.offsetWidth;
      wdCalendarEl.classList.add(dir > 0 ? '-slide-next' : '-slide-prev');
    }
  }
  function updateWdStubs() {
    wdValues.start.textContent = wdRange.start ? formatDate(wdRange.start) : '—';
    wdValues.end.textContent   = wdRange.end   ? formatDate(wdRange.end)   : '—';
    if (wdFieldStart) wdFieldStart.classList.toggle('-active', wdActiveField === 'start');
    if (wdFieldEnd)   wdFieldEnd.classList.toggle('-active', wdActiveField === 'end');
    if (wdRange.start && wdRange.end) {
      const days = Math.round((wdRange.end - wdRange.start) / 86400000) + 1;
      wdDurationEl.textContent = days === 1 ? '1 day' : days + ' days';
      wdDurationEl.hidden = false;
    } else {
      wdDurationEl.hidden = true;
    }
  }
  function wdSelectDate(date) {
    if (wdActiveField === 'start') {
      wdRange.start = date;
      if (wdRange.end && date > wdRange.end) wdRange.end = null;
      if (!wdRange.end) wdActiveField = 'end';
    } else {
      if (wdRange.start && date < wdRange.start) {
        wdRange.start = date;
        wdRange.end = null;
      } else {
        wdRange.end = date;
      }
    }
    wdView = new Date(date.getFullYear(), date.getMonth(), 1);
    updateWdStubs();
    renderWdCalendar();
  }
  wdCalendarEl.addEventListener('click', (e) => {
    const dayBtn  = e.target.closest('[data-day]');
    const navBtn  = e.target.closest('[data-nav]');
    const jumpBtn = e.target.closest('[data-jump]');
    if (dayBtn) {
      wdSelectDate(new Date(parseInt(dayBtn.getAttribute('data-day'), 10)));
    } else if (navBtn && !navBtn.disabled) {
      wdNavigate(navBtn.getAttribute('data-nav') === 'next' ? 1 : -1);
    } else if (jumpBtn) {
      openWdJump();
    }
  });
  const WD_SWIPE_MIN_PX = 50;
  let wdSwipeX = null;
  let wdSwipeY = null;
  wdCalendarEl.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) {
      wdSwipeX = null;
      wdSwipeY = null;
      return;
    }
    wdSwipeX = e.touches[0].clientX;
    wdSwipeY = e.touches[0].clientY;
  }, { passive: true });
  wdCalendarEl.addEventListener('touchend', (e) => {
    if (wdSwipeX === null) return;
    const touch = e.changedTouches[0];
    const dx = touch.clientX - wdSwipeX;
    const dy = touch.clientY - wdSwipeY;
    wdSwipeX = null;
    wdSwipeY = null;
    if (Math.abs(dx) < WD_SWIPE_MIN_PX || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    const dir = dx > 0 ? -1 : 1;
    if (!wdCanNavigate(dir)) return;
    wdNavigate(dir, true);
  }, { passive: true });
  wdCalendarEl.addEventListener('touchcancel', () => {
    wdSwipeX = null;
    wdSwipeY = null;
  }, { passive: true });
  if (wdFieldStart) {
    wdFieldStart.addEventListener('click', () => {
      wdRange.start = null;
      wdActiveField = 'start';
      updateWdStubs();
      renderWdCalendar();
    });
  }
  if (wdFieldEnd) {
    wdFieldEnd.addEventListener('click', () => {
      wdRange.end = null;
      wdActiveField = 'end';
      updateWdStubs();
      renderWdCalendar();
    });
  }
  function renderWdJumpMonths() {
    const min = wdMinDate();
    const max = wdMaxDate();
    let html = '';
    for (let m = 0; m < 12; m++) {
      const monthStart = new Date(wdJumpYear, m, 1);
      const monthEnd   = new Date(wdJumpYear, m + 1, 0);
      const disabled   = monthEnd < min || monthStart > max;
      const active     = wdJumpYear === wdView.getFullYear() && m === wdView.getMonth();
      html += '<button type="button" class="wd-jump-row' +
        (disabled ? ' -disabled' : '') + (active ? ' -active' : '') + '"' +
        (disabled ? ' disabled' : '') + ' data-month="' + m + '">' + MONTH_LABELS_LONG[m] + '</button>';
    }
    wdJumpMonthsEl.innerHTML = html;
  }
  function renderWdJumpYears() {
    const min = wdMinDate().getFullYear();
    const max = wdMaxDate().getFullYear();
    let html = '';
    for (let y = max; y >= min; y--) {
      html += '<button type="button" class="wd-jump-row' +
        (y === wdJumpYear ? ' -active' : '') + '" data-year="' + y + '">' + y + '</button>';
    }
    wdJumpYearsEl.innerHTML = html;
  }
  function openWdJump() {
    wdJumpYear = wdView.getFullYear();
    renderWdJumpMonths();
    renderWdJumpYears();
    wdJumpToggle.checked = true;
    const activeMonthBtn = wdJumpMonthsEl.querySelector('.-active');
    if (activeMonthBtn) activeMonthBtn.scrollIntoView({ block: 'center' });
    const activeYearBtn = wdJumpYearsEl.querySelector('.-active');
    if (activeYearBtn) activeYearBtn.scrollIntoView({ block: 'center' });
  }
  function closeWdJump() {
    wdJumpToggle.checked = false;
  }
  if (wdJumpYearsEl) {
    wdJumpYearsEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-year]');
      if (!btn) return;
      wdJumpYear = parseInt(btn.getAttribute('data-year'), 10);
      renderWdJumpMonths();
      renderWdJumpYears();
    });
  }
  if (wdJumpMonthsEl) {
    wdJumpMonthsEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-month]');
      if (!btn || btn.disabled) return;
      const m = parseInt(btn.getAttribute('data-month'), 10);
      wdView = new Date(wdJumpYear, m, 1);
      closeWdJump();
      renderWdCalendar();
    });
  }
  function wdPickedNumbers() {
    return seasonsData.map((s) => s.number).filter((n) => wdPicked[n]);
  }
  function wdReNumbers() {
    return seasonsData.map((s) => s.number).filter((n) => wdRePicked[n]);
  }
  function renderWdSeasons() {
    wdSeasonsEl.innerHTML = seasonsData.map((s) =>
      '<button type="button" class="wd-season' + (wdPicked[s.number] ? ' -on' : '') +
      '" data-season-pick="' + s.number + '" title="' + escapeText(seasonDisplayName(s)) +
      '" aria-pressed="' + (wdPicked[s.number] ? 'true' : 'false') + '">Season ' + s.number + '</button>'
    ).join('');
  }
  function renderWdReSeasons() {
    if (!wdReSeasonsEl) return;
    wdReSeasonsEl.innerHTML = seasonsData.map((s) =>
      '<button type="button" class="wd-season -re' + (wdRePicked[s.number] ? ' -on' : '') +
      '" data-season-re="' + s.number + '" title="' + escapeText(seasonDisplayName(s)) +
      '" aria-pressed="' + (wdRePicked[s.number] ? 'true' : 'false') + '">Season ' + s.number + '</button>'
    ).join('');
  }
  function wdUpdateNext() {
    if (wdSaveBtn) {
      wdSaveBtn.disabled = wdStep === 'pick' && !(wdPickedNumbers().length || wdReNumbers().length);
    }
  }
  function setWdStep(step) {
    wdStep = step;
    wdPopover.classList.toggle('-pick', step === 'pick');
    if (wdSaveBtn) wdSaveBtn.textContent = step === 'pick' ? 'Next' : 'Save';
    if (wdSwitchEl) wdSwitchEl.hidden = !(step === 'dates' && wdGroups.length > 1);
    wdUpdateNext();
  }
  function wdCloseSwitchMenu() {
    if (wdSwitchMenu) wdSwitchMenu.hidden = true;
    if (wdSwitchBtn) wdSwitchBtn.setAttribute('aria-expanded', 'false');
  }
  function wdSyncSwitch() {
    if (wdSwitchLabel) wdSwitchLabel.textContent = WD_GROUP_LABELS[wdGroup];
    if (wdSwitchMenu) {
      wdSwitchMenu.querySelectorAll('[data-group]').forEach((b) => {
        b.classList.toggle('-on', b.getAttribute('data-group') === wdGroup);
      });
    }
    wdCloseSwitchMenu();
  }
  function wdSaveGroup() {
    const st = wdStore[wdGroup];
    if (!st) return;
    st.start = wdRange.start;
    st.end = wdRange.end;
    st.field = wdActiveField;
    st.view = new Date(wdView);
  }
  function wdLoadGroup(g) {
    const st = wdStore[g];
    wdGroup = g;
    wdRange.start = st.start;
    wdRange.end = st.end;
    wdActiveField = st.field;
    wdView = new Date(st.view.getFullYear(), st.view.getMonth(), 1);
    wdFloorOverride = wdFloors[g] || null;
    wdSyncSwitch();
  }
  function wdEarliestFloor(nums) {
    let floor = null;
    nums.forEach((n) => {
      const s = findSeason(n);
      const d = s && s.airDate ? fromISODate(String(s.airDate).slice(0, 10)) : null;
      if (d && (!floor || d < floor)) floor = d;
    });
    return floor && floor <= WD_TODAY ? floor : null;
  }
  function wdGoToDates() {
    const nums = wdPickedNumbers();
    const reNums = wdReNumbers();
    if (!nums.length && !reNums.length) return;
    wdTargets = nums;
    wdReTargets = reNums;
    wdGroups = [];
    if (nums.length) wdGroups.push('first');
    if (reNums.length) wdGroups.push('re');
    wdFloors = { first: wdEarliestFloor(nums), re: wdEarliestFloor(reNums) };
    wdStore = {};
    wdGroups.forEach((g) => {
      wdStore[g] = { start: null, end: null, field: 'start', view: new Date(WD_TODAY) };
    });
    wdLoadGroup(wdGroups[0]);
    setWdStep('dates');
    updateWdStubs();
    renderWdCalendar();
  }
  if (wdSeasonsEl) {
    wdSeasonsEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-season-pick]');
      if (!btn) return;
      const n = parseInt(btn.getAttribute('data-season-pick'), 10);
      if (wdPicked[n]) {
        delete wdPicked[n];
      } else {
        wdPicked[n] = true;
      }
      btn.classList.toggle('-on', !!wdPicked[n]);
      btn.setAttribute('aria-pressed', wdPicked[n] ? 'true' : 'false');
      wdUpdateNext();
    });
  }
  if (wdReSeasonsEl) {
    wdReSeasonsEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-season-re]');
      if (!btn) return;
      const n = parseInt(btn.getAttribute('data-season-re'), 10);
      if (wdRePicked[n]) {
        delete wdRePicked[n];
      } else {
        wdRePicked[n] = true;
      }
      btn.classList.toggle('-on', !!wdRePicked[n]);
      btn.setAttribute('aria-pressed', wdRePicked[n] ? 'true' : 'false');
      wdUpdateNext();
    });
  }
  if (wdRewatchBtn) {
    wdRewatchBtn.addEventListener('click', () => {
      wdRewatchOn = !wdRewatchOn;
      wdRePicked = {};
      renderWdReSeasons();
      wdPopover.classList.toggle('-rewatch', wdRewatchOn);
      wdRewatchBtn.classList.toggle('-on', wdRewatchOn);
      wdRewatchBtn.setAttribute('aria-pressed', wdRewatchOn ? 'true' : 'false');
      wdUpdateNext();
    });
  }
  if (wdSwitchBtn && wdSwitchMenu) {
    wdSwitchBtn.addEventListener('click', () => {
      const opening = wdSwitchMenu.hidden;
      wdSwitchMenu.hidden = !opening;
      wdSwitchBtn.setAttribute('aria-expanded', opening ? 'true' : 'false');
    });
    wdSwitchMenu.addEventListener('click', (e) => {
      const opt = e.target.closest('[data-group]');
      if (!opt) return;
      const g = opt.getAttribute('data-group');
      wdCloseSwitchMenu();
      if (g === wdGroup || !wdStore[g]) return;
      wdSaveGroup();
      wdLoadGroup(g);
      updateWdStubs();
      renderWdCalendar();
    });
    wdPopover.addEventListener('click', (e) => {
      if (!wdSwitchEl.contains(e.target)) wdCloseSwitchMenu();
    });
  }
  function openWatchedPopover(seasonNumber) {
    const season = seasonNumber == null ? null : findSeason(seasonNumber);
    const pick = !season && seasonsData.length > 0 && !!wdSeasonsEl;
    wdSeason = season ? season.number : null;
    wdTargets = season ? [season.number] : [];
    wdReTargets = [];
    wdGroups = [];
    wdGroup = 'first';
    wdStore = {};
    wdFloors = {};
    wdRewatchOn = false;
    wdRePicked = {};
    wdPopover.classList.remove('-rewatch');
    if (wdRewatchBtn) {
      wdRewatchBtn.classList.remove('-on');
      wdRewatchBtn.setAttribute('aria-pressed', 'false');
    }
    wdCloseSwitchMenu();
    const titleEl = document.getElementById('show-title');
    const showName =
      (titleEl && titleEl.textContent) ||
      (window.tvboxShowMeta && window.tvboxShowMeta.name) ||
      'this show';
    if (wdShowNameEl) {
      wdShowNameEl.textContent = season ? showName + ' \u00b7 ' + seasonDisplayName(season) : showName;
    }
    if (wdShowYearEl) {
      const meta = window.tvboxShowMeta;
      const dateStr = season ? season.airDate : (meta ? meta.firstAirDate : null);
      const yearMatch = dateStr ? /^\d{4}/.exec(dateStr) : null;
      wdShowYearEl.textContent = yearMatch ? ' - ' + yearMatch[0] : '';
    }
    if (season) {
      const log = seasonLogs[season.number];
      wdRange.start = log && log.start ? fromISODate(log.start) : null;
      wdRange.end   = log && log.end   ? fromISODate(log.end)   : null;
      wdActiveField = wdRange.start && !wdRange.end ? 'end' : 'start';
      wdFloorOverride = fromISODate(season.airDate ? String(season.airDate).slice(0, 10) : '');
      wdLastWasSeason = true;
    } else {
      wdFloorOverride = null;
      if (wdLastWasSeason || pick) {
        wdRange.start = null;
        wdRange.end = null;
        wdActiveField = 'start';
        wdLastWasSeason = false;
      }
    }
    wdView = wdRange.start
      ? new Date(wdRange.start.getFullYear(), wdRange.start.getMonth(), 1)
      : new Date(WD_TODAY);
    if (pick) {
      wdPicked = {};
      seasonsData.forEach((s) => { wdPicked[s.number] = true; });
      renderWdSeasons();
      renderWdReSeasons();
    }
    setWdStep(pick ? 'pick' : 'dates');
    updateWdStubs();
    renderWdCalendar();
    watchdateToggle.checked = true;
  }
  function closeWatchedPopover() {
    watchdateToggle.checked = false;
    wdCloseSwitchMenu();
  }
  if (wdCancelBtn) {
    wdCancelBtn.addEventListener('click', () => {
      closeWatchedPopover();
    });
  }
  if (wdQuickBtn) {
    wdQuickBtn.addEventListener('click', () => {
      const targets = wdTargets.slice();
      const reTargets = wdReTargets.slice();
      wdRange.start = null;
      wdRange.end = null;
      updateWdStubs();
      closeWatchedPopover();
      if (targets.length || reTargets.length) {
        targets.forEach((n) => commitSeasonLog(n, { status: 'watched', start: null, end: null }));
        reTargets.forEach((n) => commitRewatchLog(n, { status: 'watched', start: null, end: null }));
      } else {
        showAuthPrompt();
      }
    });
  }
  if (wdSaveBtn) {
    wdSaveBtn.addEventListener('click', () => {
      if (wdStep === 'pick') {
        wdGoToDates();
        return;
      }
      wdSaveGroup();
      const targets = wdTargets.slice();
      const reTargets = wdReTargets.slice();
      const firstRange = wdStore.first || wdRange;
      const reRange = wdStore.re || { start: null, end: null };
      const start = toISODate(firstRange.start);
      const end   = toISODate(firstRange.end);
      const reStart = toISODate(reRange.start);
      const reEnd   = toISODate(reRange.end);
      closeWatchedPopover();
      if (targets.length || reTargets.length) {
        targets.forEach((n) => commitSeasonLog(n, { status: 'watched', start: start, end: end }));
        reTargets.forEach((n) => commitRewatchLog(n, { status: 'watched', start: reStart, end: reEnd }));
      } else {
        showAuthPrompt();
      }
    });
  }
  renderWdCalendar();
  function pad2(n) {
    return (n < 10 ? '0' : '') + n;
  }
  function toISODate(d) {
    return d ? d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) : null;
  }
  function fromISODate(str) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str || '');
    if (!m) return null;
    const d = new Date(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10));
    return isNaN(d.getTime()) ? null : d;
  }
  function escapeText(str) {
    const div = document.createElement('div');
    div.textContent = str == null ? '' : String(str);
    return div.innerHTML.replace(/"/g, '&quot;');
  }
  function normalizeDateValue(v) {
    if (v instanceof Date) return isNaN(v.getTime()) ? null : toISODate(v);
    return fromISODate(v) ? v : null;
  }
  function normalizeSeasonEntry(entry) {
    if (!entry) return null;
    const out = { status: null, rating: null, start: null, end: null };
    if (entry.status === 'watched' || entry.status === 'dnf') out.status = entry.status;
    const r = Number(entry.rating);
    if (isFinite(r) && r > 0) {
      const rounded = Math.min(5, Math.round(r * 2) / 2);
      out.rating = rounded > 0 ? rounded : null;
    }
    out.start = normalizeDateValue(entry.start);
    out.end   = normalizeDateValue(entry.end);
    return (out.status || out.rating || out.start || out.end) ? out : null;
  }
  function starsHtml(rating) {
    const pct = Math.max(0, Math.min(100, rating * 20));
    return '<span class="season-stars" aria-hidden="true">' +
      '<span class="season-stars-bg">\u2605\u2605\u2605\u2605\u2605</span>' +
      '<span class="season-stars-fg" style="width:' + pct + '%">\u2605\u2605\u2605\u2605\u2605</span>' +
      '</span>';
  }
  function seasonDatesText(log) {
    const start = log.start ? fromISODate(log.start) : null;
    const end   = log.end   ? fromISODate(log.end)   : null;
    if (start && end) {
      return sameDay(start, end)
        ? formatDate(start)
        : formatDate(start) + ' \u2013 ' + formatDate(end);
    }
    if (start) return 'Started ' + formatDate(start);
    if (end)   return 'Finished ' + formatDate(end);
    return '';
  }
  function seasonRowHtml(season) {
    const log   = seasonLogs[season.number] || null;
    const name  = seasonDisplayName(season);
    const year  = season.airDate && /^\d{4}/.test(season.airDate) ? season.airDate.slice(0, 4) : null;
    const hasImg = !!season.poster;
    let html = '<article class="season-row' + (season.episodes > 0 ? ' -expandable' : '') +
      '" data-season-row="' + season.number + '">';
    html += '<div class="season-poster' + (hasImg ? ' -has-img' : '') + '">';
    html += '<span class="season-poster-num numbers">' + season.number + '</span>';
    if (hasImg) {
      html += '<img src="' + SEASON_POSTER_BASE + escapeText(season.poster) +
        '" alt="" loading="lazy" decoding="async">';
    }
    html += '</div>';
    html += '<div class="season-info">';
    html += '<div class="season-head"><h3 class="season-name">' + escapeText(name) + '</h3>';
    if (log && log.status === 'watched') {
      html += '<span class="season-status -watched">Watched</span>';
    } else if (log && log.status === 'dnf') {
      html += '<span class="season-status -dnf">Did Not Finish</span>';
    }
    html += '</div>';
    const metaParts = [];
    if (season.episodes > 0) {
      metaParts.push('<span>' + season.episodes + ' episode' + (season.episodes === 1 ? '' : 's') + '</span>');
    }
    if (metaParts.length) {
      html += '<div class="season-meta">' +
        metaParts.join('<span class="season-meta-dot">\u00b7</span>') + '</div>';
    }
    if (log) {
      const bits = [];
      if (log.rating) {
        bits.push(starsHtml(log.rating) + '<span class="numbers">' + log.rating + '</span>');
      }
      const dates = seasonDatesText(log);
      if (dates) bits.push('<span>' + dates + '</span>');
      if (bits.length) {
        html += '<div class="season-log">' +
          bits.map((b) => '<span class="season-log-item">' + b + '</span>').join('') + '</div>';
      }
    }
    html += '</div>';
    if (year) html += '<span class="ep-date numbers">' + year + '</span>';
    html += '</article>';
    return html;
  }
  function seasonItemHtml(season) {
    const isOpen = !!openSeasons[season.number];
    let html = '<div class="season-item' + (isOpen ? ' -open' : '') + '" data-season-item="' + season.number + '">';
    html += seasonRowHtml(season);
    if (season.episodes > 0) {
      html += '<div class="season-eps" id="season-eps-' + season.number + '"' + (isOpen ? '' : ' hidden') + '></div>';
    }
    html += '</div>';
    return html;
  }
  function formatRuntime(mins) {
    const m = Math.round(Number(mins));
    if (!isFinite(m) || m <= 0) return '';
    if (m < 60) return m + 'm';
    const r = m % 60;
    return Math.floor(m / 60) + 'h' + (r ? ' ' + r + 'm' : '');
  }
  function episodeItemHtml(ep, seasonNumber) {
    const num   = ep.episode_number != null ? ep.episode_number : '';
    const meta  = window.tvboxShowMeta;
    const href  = (num !== '' && meta && meta.id != null)
      ? '/ep/?tv=' + encodeURIComponent(meta.id) + '&season=' + encodeURIComponent(seasonNumber) +
        '&ep=' + encodeURIComponent(num)
      : '';
    const title = ep.name || (num !== '' ? 'Episode ' + num : 'Untitled');
    let html = href ? '<a class="ep-item" href="' + href + '">' : '<div class="ep-item">';
    html += '<div class="ep-thumb' + (ep.still_path ? ' -has-img' : '') + '">';
    if (ep.still_path) {
      html += '<img src="' + SEASON_STILL_BASE + escapeText(ep.still_path) +
        '" alt="" loading="lazy" decoding="async">';
    }
    html += '</div><div class="ep-body"><div class="ep-head">';
    if (num !== '') html += '<span class="ep-num numbers">' + escapeText(num) + '</span>';
    html += '<h4 class="ep-title">' + escapeText(title) + '</h4></div>';
    const bits = [];
    const d = ep.air_date ? fromISODate(String(ep.air_date).slice(0, 10)) : null;
    const rt = formatRuntime(ep.runtime);
    if (rt) bits.push('<span class="numbers">' + rt + '</span>');
    if (ep.vote_average > 0 && ep.vote_count > 0) {
      bits.push('<span class="ep-rating numbers">\u2605 ' + (Number(ep.vote_average) / 2).toFixed(1) + '</span>');
    }
    if (bits.length) {
      html += '<div class="ep-meta">' + bits.join('<span class="ep-meta-dot">\u00b7</span>') + '</div>';
    }
    html += '</div>';
    if (d) html += '<span class="ep-date numbers">' + formatDate(d) + '</span>';
    html += (href ? '</a>' : '</div>');
    return html;
  }
  function episodesHtml(list, seasonNumber) {
    if (!list.length) return '<div class="ep-status">No episode details available yet.</div>';
    return '<div class="ep-list">' + list.map((ep) => episodeItemHtml(ep, seasonNumber)).join('') + '</div>';
  }
  function loadEpisodes(n, panel) {
    if (!panel) return;
    if (episodesCache[n]) {
      panel.innerHTML = episodesHtml(episodesCache[n], n);
      return;
    }
    if (panel.getAttribute('data-loading') === '1') return;
    const meta = window.tvboxShowMeta;
    const get  = window.tvboxTmdbGet;
    const failHtml = '<div class="ep-status -error">Couldn\u2019t load episodes.' +
      '<button type="button" class="ep-retry" data-season-retry="' + n + '">Retry</button></div>';
    if (typeof get !== 'function' || !meta || meta.id == null) {
      panel.innerHTML = failHtml;
      return;
    }
    panel.setAttribute('data-loading', '1');
    panel.innerHTML = '<div class="ep-status">Loading episodes\u2026</div>';
    get('/tv/' + encodeURIComponent(meta.id) + '/season/' + encodeURIComponent(n))
      .then((data) => {
        episodesCache[n] = data && Array.isArray(data.episodes) ? data.episodes : [];
        panel.innerHTML = episodesHtml(episodesCache[n], n);
      })
      .catch(() => {
        panel.innerHTML = failHtml;
      })
      .then(() => {
        panel.removeAttribute('data-loading');
      });
  }
  function toggleSeasonEpisodes(n) {
    if (!seasonListEl) return;
    const item = seasonListEl.querySelector('[data-season-item="' + n + '"]');
    const panel = item ? item.querySelector('.season-eps') : null;
    if (!item || !panel) return;
    const open = !openSeasons[n];
    openSeasons[n] = open;
    item.classList.toggle('-open', open);
    if (open) loadEpisodes(n, panel);
    animatePanel(panel, open);
  }
  function animatePanel(panel, open) {
    clearTimeout(panel._animTimer);
    const transition = 'height 0.25s ease, margin-top 0.25s ease, border-width 0.25s ease';
    if (open) {
      const startHeight = panel.hidden ? 0 : panel.getBoundingClientRect().height;
      panel.hidden = false;
      panel.style.transition = 'none';
      panel.style.height = '';
      panel.style.marginTop = '';
      panel.style.borderWidth = '';
      const fullHeight = panel.getBoundingClientRect().height;
      panel.style.height = startHeight + 'px';
      if (startHeight === 0) {
        panel.style.marginTop = '0px';
        panel.style.borderWidth = '0px';
      }
      void panel.offsetHeight;
      panel.style.transition = transition;
      panel.style.height = fullHeight + 'px';
      panel.style.marginTop = '';
      panel.style.borderWidth = '';
      panel._animTimer = setTimeout(function () {
        panel.style.cssText = '';
      }, 300);
      return;
    }
    const startHeight = panel.getBoundingClientRect().height;
    panel.style.transition = 'none';
    panel.style.height = startHeight + 'px';
    void panel.offsetHeight;
    panel.style.transition = transition;
    panel.style.height = '0px';
    panel.style.marginTop = '0px';
    panel.style.borderWidth = '0px';
    panel._animTimer = setTimeout(function () {
      panel.hidden = true;
      panel.style.cssText = '';
    }, 300);
  }
  function renderSeasons() {
    if (!seasonSectionEl || !seasonListEl) return;
    const meta = window.tvboxShowMeta;
    const heroEl = document.getElementById('show-hero');
    const list = (meta && Array.isArray(meta.seasons) ? meta.seasons : [])
      .filter((s) => s && typeof s.number === 'number' && s.number > 0)
      .sort((a, b) => a.number - b.number);
    if (!list.length || (heroEl && heroEl.classList.contains('-no-actions'))) {
      seasonsData = [];
      seasonListEl.innerHTML = '';
      seasonSectionEl.hidden = true;
      return;
    }
    seasonsData = list;
    Object.keys(openSeasons).forEach((k) => { delete openSeasons[k]; });
    list.forEach((s) => {
      if (s.episodes > 0) openSeasons[s.number] = true;
    });
    seasonListEl.innerHTML = list.map(seasonItemHtml).join('');
    seasonSectionEl.hidden = false;
    list.forEach((s) => {
      if (s.episodes > 0) {
        loadEpisodes(s.number, seasonListEl.querySelector('#season-eps-' + s.number));
      }
    });
  }
  function setSeasonLog(n, entry) {
    const clean = normalizeSeasonEntry(entry);
    if (clean) {
      seasonLogs[n] = clean;
    } else {
      delete seasonLogs[n];
    }
    const season = findSeason(n);
    const row = seasonListEl
      ? seasonListEl.querySelector('[data-season-row="' + n + '"]')
      : null;
    if (season && row) {
      row.outerHTML = seasonRowHtml(season);
    }
  }
  function commitSeasonLog(n, patch) {
    const entry = Object.assign({}, seasonLogs[n] || {}, patch);
    const api = window.tvboxSeasons;
    if (api && typeof api.onSave === 'function') {
      let ok;
      try {
        ok = api.onSave(n, normalizeSeasonEntry(entry));
      } catch (err) {
        ok = false;
      }
      if (ok !== false) {
        setSeasonLog(n, entry);
        return;
      }
    }
    showAuthPrompt();
  }
  if (seasonListEl) {
    seasonListEl.addEventListener('click', (e) => {
      const retryBtn = e.target.closest('.ep-retry');
      if (retryBtn) {
        loadEpisodes(
          parseInt(retryBtn.getAttribute('data-season-retry'), 10),
          retryBtn.closest('.season-eps')
        );
        return;
      }
      const row = e.target.closest('.season-row.-expandable');
      if (row) {
        toggleSeasonEpisodes(parseInt(row.getAttribute('data-season-row'), 10));
      }
    });
    seasonListEl.addEventListener('error', (e) => {
      const img = e.target;
      if (!img || img.tagName !== 'IMG') return;
      img.style.display = 'none';
      const box = img.closest('.season-poster, .ep-thumb');
      if (box) box.classList.remove('-has-img');
    }, true);
  }
  const seasonRewatchLogs = {};
  function commitRewatchLog(n, patch) {
    const entry = normalizeSeasonEntry(Object.assign({}, seasonRewatchLogs[n] || {}, patch));
    const api = window.tvboxSeasons;
    if (api && typeof api.onSaveRewatch === 'function') {
      let ok;
      try {
        ok = api.onSaveRewatch(n, entry);
      } catch (err) {
        ok = false;
      }
      if (ok !== false) {
        if (entry) {
          seasonRewatchLogs[n] = entry;
        } else {
          delete seasonRewatchLogs[n];
        }
        return;
      }
    }
    showAuthPrompt();
  }
  const seasonsApi = window.tvboxSeasons = window.tvboxSeasons || {};
  seasonsApi.getRewatchLog = (n) => (seasonRewatchLogs[n] ? Object.assign({}, seasonRewatchLogs[n]) : null);
  seasonsApi.setLog  = (n, entry) => setSeasonLog(n, entry);
  seasonsApi.setLogs = (map) => {
    Object.keys(map || {}).forEach((k) => setSeasonLog(parseInt(k, 10), map[k]));
  };
  seasonsApi.getLog  = (n) => (seasonLogs[n] ? Object.assign({}, seasonLogs[n]) : null);
  document.addEventListener('tvbox:show-loaded', () => {
    try { sessionStorage.setItem('tvbox-show-path', '/show/'); } catch (e) {}
  });
  document.addEventListener('tvbox:show-loaded', renderSeasons);
  if (window.tvboxShowMeta) renderSeasons();
  window.addEventListener('scroll', () => {
    if (markasToggle && markasToggle.checked) markasToggle.checked = false;
    if (watchdateToggle && watchdateToggle.checked) watchdateToggle.checked = false;
    if (wdJumpToggle && wdJumpToggle.checked) wdJumpToggle.checked = false;
  }, { passive: true });
});
