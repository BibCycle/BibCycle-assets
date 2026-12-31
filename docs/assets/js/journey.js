(function () {
  'use strict';

  var STEPS = [
    { id: 'journey', src: 'assets/journey/screenshots/journey.png', altKey: 'j-alt-1', tabKey: 'j-tab-1', tint: '#F6EBD9' },
    { id: 'find',    src: 'assets/journey/screenshots/find.png',    altKey: 'j-alt-2', tabKey: 'j-tab-2', tint: '#EEEAF6' },
    { id: 'heart',   src: 'assets/journey/screenshots/heart.png',   altKey: 'j-alt-3', tabKey: 'j-tab-3', tint: '#E7EFF5' },
    { id: 'share',   src: 'assets/journey/screenshots/share.png',   altKey: 'j-alt-4', tabKey: 'j-tab-4', tint: '#F8E9E6' }
  ];

  var HEART_CHIPS = [
    { id: 'peace',  'zh-TW': '想要平安',  'zh-CN': '想要平安',  'en': 'I need some peace' },
    { id: 'sleep',  'zh-TW': '瞓唔著',    'zh-CN': '睡不着',    'en': 'Can\'t sleep' },
    { id: 'work',   'zh-TW': '工作壓力大', 'zh-CN': '工作压力大', 'en': 'Stress at work' },
    { id: 'tired',  'zh-TW': '好攰',      'zh-CN': '好累',      'en': 'Exhausted' },
    { id: 'worry',  'zh-TW': '有啲擔心',  'zh-CN': '有点担心',  'en': 'A little worried' },
    { id: 'report', 'zh-TW': '等候報告',  'zh-CN': '等候报告',  'en': 'Waiting for results' },
    { id: 'rest',   'zh-TW': '想唞吓',    'zh-CN': '想歇一歇',  'en': 'Need a breather' },
    { id: 'family', 'zh-TW': '家人',      'zh-CN': '家人',      'en': 'Family' }
  ];

  var reduceQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  function isMotionDisabled() {
    return !!(reduceQuery.matches || document.documentElement.classList.contains('anim-off'));
  }

  function clamp(v, min, max) {
    return v < min ? min : (v > max ? max : v);
  }

  var activeStepId = 'journey';
  var selectedChips = [];
  var lastLightboxTrigger = null;
  var stepTransitionToken = 0;
  var ghostCleanupTimer = 0;
  var hasInitializedStep = false;

  function getLang() {
    var lang = window.activeLang || document.documentElement.lang || 'zh-TW';
    if (lang === 'zh-CN' || lang === 'en') return lang;
    return 'zh-TW';
  }

  function t(key) {
    var lang = getLang();
    var dict = (window.BibCyclePageDictionary && window.BibCyclePageDictionary[lang]) || {};
    return dict[key] || '';
  }

  function getStepIndex(stepId) {
    for (var i = 0; i < STEPS.length; i++) {
      if (STEPS[i].id === stepId) return i;
    }
    return 0;
  }

  function getStep(stepId) {
    return STEPS[getStepIndex(stepId)];
  }

  // ── 1. Interactive 4-Step Phone Showcase (Effect 2) ─────────────
  var stageEl = document.querySelector('.bc-j-stage');
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.bc-j-tab[data-step]'));
  var panels = Array.prototype.slice.call(document.querySelectorAll('.bc-j-panel[data-step-panel]'));
  var phoneImg = document.getElementById('bc-j-phone-img');
  var ghostImg = document.querySelector('.bc-j-phone__img--ghost');
  var fallbackEl = document.getElementById('bc-j-phone-fallback');
  var phoneBtn = document.getElementById('bc-j-phone-btn');
  var zoomBtn = document.getElementById('bc-j-zoom-btn');

  // Preload all 4 screenshots gently so step transitions feel instant
  STEPS.forEach(function (step) {
    var pre = new Image();
    pre.src = step.src;
  });

  function syncPhoneAccessibility() {
    var step = getStep(activeStepId);
    var altText = t(step.altKey);
    if (phoneImg && altText) {
      phoneImg.setAttribute('alt', altText);
    }
    if (fallbackEl && !fallbackEl.hasAttribute('hidden')) {
      fallbackEl.textContent = altText || t(step.tabKey);
    }
    if (phoneBtn) {
      var zoomHint = t('j-zoom-hint');
      var tabTitle = t(step.tabKey);
      if (zoomHint && tabTitle) {
        phoneBtn.setAttribute('aria-label', tabTitle + ' — ' + zoomHint);
      }
    }
  }

  function showPhoneFallback(step) {
    if (phoneImg) phoneImg.style.opacity = '0';
    if (ghostImg) {
      ghostImg.classList.remove('is-animating');
      ghostImg.style.opacity = '0';
    }
    if (fallbackEl) {
      fallbackEl.textContent = t(step.altKey) || t(step.tabKey);
      fallbackEl.removeAttribute('hidden');
    }
  }

  function hidePhoneFallback() {
    if (fallbackEl) fallbackEl.setAttribute('hidden', '');
    if (phoneImg) phoneImg.style.opacity = '';
  }

  function preloadStepImage(src, onReady, onError) {
    var loader = new Image();
    loader.onload = function () {
      if (typeof loader.decode === 'function') {
        loader.decode().then(onReady, onReady);
      } else {
        onReady();
      }
    };
    loader.onerror = onError;
    loader.src = src;
    if (loader.complete && loader.naturalWidth > 0) {
      loader.onload = null;
      loader.onerror = null;
      if (typeof loader.decode === 'function') {
        loader.decode().then(onReady, onReady);
      } else {
        onReady();
      }
    }
  }

  function commitPhoneVisual(step, prevSrc, dir, animate) {
    if (!phoneImg) return;
    hidePhoneFallback();

    if (ghostCleanupTimer) {
      window.clearTimeout(ghostCleanupTimer);
      ghostCleanupTimer = 0;
    }

    if (!animate || !ghostImg || !prevSrc || prevSrc === step.src || isMotionDisabled()) {
      if (ghostImg) {
        ghostImg.classList.remove('is-animating');
        ghostImg.style.opacity = '0';
        ghostImg.style.transform = 'translate3d(0, 0, 0)';
      }
      phoneImg.classList.remove('is-animating');
      phoneImg.setAttribute('src', step.src);
      phoneImg.style.opacity = '1';
      phoneImg.style.transform = 'translate3d(0, 0, 0)';
      syncPhoneAccessibility();
      return;
    }

    var token = stepTransitionToken;
    var shiftPx = dir >= 0 ? 8 : -8;

    // 1. Place outgoing image on non-interactive aria-hidden ghost layer
    ghostImg.classList.remove('is-animating');
    ghostImg.setAttribute('src', prevSrc);
    ghostImg.style.opacity = '1';
    ghostImg.style.transform = 'translate3d(0, 0, 0)';

    // 2. Stage incoming image on active layer with <= 8px directional offset
    phoneImg.classList.remove('is-animating');
    phoneImg.setAttribute('src', step.src);
    phoneImg.style.opacity = '0';
    phoneImg.style.transform = 'translate3d(' + shiftPx + 'px, 0, 0)';
    syncPhoneAccessibility();

    // Force style flush before starting 450ms crossfade
    void phoneImg.offsetWidth;

    window.requestAnimationFrame(function () {
      if (token !== stepTransitionToken) return;
      ghostImg.classList.add('is-animating');
      phoneImg.classList.add('is-animating');
      ghostImg.style.opacity = '0';
      ghostImg.style.transform = 'translate3d(' + (-shiftPx) + 'px, 0, 0)';
      phoneImg.style.opacity = '1';
      phoneImg.style.transform = 'translate3d(0, 0, 0)';

      ghostCleanupTimer = window.setTimeout(function () {
        if (token !== stepTransitionToken) return;
        ghostImg.classList.remove('is-animating');
        phoneImg.classList.remove('is-animating');
        ghostImg.style.opacity = '0';
        ghostImg.style.transform = 'translate3d(0, 0, 0)';
        ghostCleanupTimer = 0;
      }, 470);
    });
  }

  function selectStep(stepId, shouldFocusTab) {
    var prevIdx = getStepIndex(activeStepId);
    var nextIdx = getStepIndex(stepId);
    var step = STEPS[nextIdx];
    var isSameStep = hasInitializedStep && step.id === activeStepId;
    var prevSrc = phoneImg ? phoneImg.getAttribute('src') : '';
    var dir = nextIdx >= prevIdx ? 1 : -1;

    activeStepId = step.id;
    hasInitializedStep = true;

    if (stageEl) {
      stageEl.setAttribute('data-active-step', step.id);
    }

    tabs.forEach(function (tab) {
      var isSelected = tab.getAttribute('data-step') === step.id;
      tab.setAttribute('aria-selected', isSelected ? 'true' : 'false');
      tab.setAttribute('tabindex', isSelected ? '0' : '-1');
      if (isSelected && shouldFocusTab) tab.focus();
    });

    panels.forEach(function (panel) {
      var isMatch = panel.getAttribute('data-step-panel') === step.id;
      panel.classList.remove('is-panel-fade');
      if (isMatch) {
        panel.removeAttribute('hidden');
        if (!isSameStep && !isMotionDisabled()) {
          void panel.offsetWidth;
          panel.classList.add('is-panel-fade');
        }
      } else {
        panel.setAttribute('hidden', '');
      }
    });

    // Cancel any stale pending transition so rapid clicks always resolve to the latest step
    var myToken = ++stepTransitionToken;
    if (isSameStep) {
      syncPhoneAccessibility();
      return;
    }

    var shouldAnimate = !isMotionDisabled() && prevSrc && prevSrc !== step.src;
    if (!shouldAnimate) {
      commitPhoneVisual(step, prevSrc, dir, false);
    } else {
      preloadStepImage(
        step.src,
        function () {
          if (myToken !== stepTransitionToken) return;
          commitPhoneVisual(step, prevSrc, dir, true);
        },
        function () {
          if (myToken !== stepTransitionToken) return;
          showPhoneFallback(step);
        }
      );
    }

    if (window.BibCycleScroll && typeof window.BibCycleScroll.refreshMetrics === 'function') {
      window.BibCycleScroll.refreshMetrics();
    }
  }

  if (phoneImg) {
    phoneImg.addEventListener('error', function () {
      showPhoneFallback(getStep(activeStepId));
    });
  }

  tabs.forEach(function (tab, index) {
    tab.addEventListener('click', function () {
      selectStep(tab.getAttribute('data-step'), false);
    });
    tab.addEventListener('keydown', function (event) {
      var nextIndex = null;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
        nextIndex = (index + 1) % tabs.length;
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        nextIndex = (index - 1 + tabs.length) % tabs.length;
      } else if (event.key === 'Home') {
        nextIndex = 0;
      } else if (event.key === 'End') {
        nextIndex = tabs.length - 1;
      }
      if (nextIndex !== null) {
        event.preventDefault();
        selectStep(tabs[nextIndex].getAttribute('data-step'), true);
      }
    });
  });

  // ── 2. Heart Voice Website Interactive Demo ─────────────────────
  var chipPool = document.getElementById('bc-j-chip-pool');
  var heartTray = document.getElementById('bc-j-heart-tray');
  var heartStatus = document.getElementById('bc-j-heart-status');
  var resetBtn = document.getElementById('bc-j-heart-reset');

  function chipLabel(chip, lang) {
    return chip[lang] || chip['zh-TW'];
  }

  function renderHeartDemo() {
    if (!chipPool || !heartTray) return;
    var lang = getLang();

    chipPool.innerHTML = '';
    HEART_CHIPS.forEach(function (chip) {
      var isSelected = selectedChips.indexOf(chip.id) !== -1;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'bc-j-chip';
      btn.setAttribute('data-chip-id', chip.id);
      btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
      btn.textContent = chipLabel(chip, lang);
      btn.addEventListener('click', function () {
        toggleChip(chip.id);
      });
      chipPool.appendChild(btn);
    });

    heartTray.innerHTML = '';
    if (selectedChips.length === 0) {
      heartTray.classList.remove('bc-j-heart-tray--has-items');
      var empty = document.createElement('p');
      empty.className = 'bc-j-heart-tray__empty';
      empty.textContent = t('j-demo-empty') || '點選上方示例詞語，把此刻的心聲收進這裡';
      heartTray.appendChild(empty);
    } else {
      heartTray.classList.add('bc-j-heart-tray--has-items');
      selectedChips.forEach(function (chipId) {
        var chipObj = null;
        for (var i = 0; i < HEART_CHIPS.length; i++) {
          if (HEART_CHIPS[i].id === chipId) { chipObj = HEART_CHIPS[i]; break; }
        }
        if (!chipObj) return;
        var label = chipLabel(chipObj, lang);
        var pill = document.createElement('button');
        pill.type = 'button';
        pill.className = 'bc-j-picked';
        pill.setAttribute('data-picked-id', chipId);
        var removePrefix = lang === 'en' ? 'Remove ' : '移除 ';
        pill.setAttribute('aria-label', removePrefix + label);

        var textSpan = document.createElement('span');
        textSpan.textContent = label;
        var xSpan = document.createElement('span');
        xSpan.className = 'bc-j-picked__x';
        xSpan.setAttribute('aria-hidden', 'true');
        xSpan.textContent = '×';

        pill.appendChild(textSpan);
        pill.appendChild(xSpan);
        pill.addEventListener('click', function () {
          removeChip(chipId);
        });
        heartTray.appendChild(pill);
      });
    }

    if (heartStatus) {
      if (lang === 'en') {
        heartStatus.textContent = selectedChips.length === 0
          ? '0 phrases picked'
          : (selectedChips.length === 1 ? '1 phrase picked' : selectedChips.length + ' phrases picked');
      } else if (lang === 'zh-CN') {
        heartStatus.textContent = '已选 ' + selectedChips.length + ' 个词语';
      } else {
        heartStatus.textContent = '已選 ' + selectedChips.length + ' 個詞語';
      }
    }

    if (resetBtn) {
      resetBtn.disabled = selectedChips.length === 0;
    }
  }

  function toggleChip(chipId) {
    var idx = selectedChips.indexOf(chipId);
    if (idx === -1) selectedChips.push(chipId);
    else selectedChips.splice(idx, 1);
    renderHeartDemo();
  }

  function removeChip(chipId) {
    var idx = selectedChips.indexOf(chipId);
    if (idx !== -1) {
      selectedChips.splice(idx, 1);
      renderHeartDemo();
    }
  }

  if (resetBtn) {
    resetBtn.addEventListener('click', function () {
      selectedChips = [];
      renderHeartDemo();
    });
  }

  // ── 3. Accessible Screenshot Lightbox ───────────────────────────
  var lightbox = document.getElementById('bc-j-lightbox');
  var lightboxImg = document.getElementById('bc-j-lightbox-img');
  var lightboxCaption = document.getElementById('bc-j-lightbox-caption');
  var lightboxClose = document.getElementById('bc-j-lightbox-close');

  function openLightbox(triggerEl) {
    if (!lightbox || !lightboxImg) return;
    var step = getStep(activeStepId);
    lastLightboxTrigger = triggerEl || phoneBtn;
    lightboxImg.setAttribute('src', step.src);
    lightboxImg.setAttribute('alt', t(step.altKey));
    if (lightboxCaption) {
      lightboxCaption.textContent = t('j-dev-notice');
    }
    lightbox.removeAttribute('hidden');
    document.body.style.overflow = 'hidden';
    if (lightboxClose) lightboxClose.focus();
  }

  function closeLightbox() {
    if (!lightbox || lightbox.hasAttribute('hidden')) return;
    lightbox.setAttribute('hidden', '');
    document.body.style.overflow = '';
    if (lightboxImg) lightboxImg.removeAttribute('src');
    if (lastLightboxTrigger && typeof lastLightboxTrigger.focus === 'function') {
      lastLightboxTrigger.focus();
    }
  }

  if (phoneBtn) phoneBtn.addEventListener('click', function () { openLightbox(phoneBtn); });
  if (zoomBtn) zoomBtn.addEventListener('click', function () { openLightbox(zoomBtn); });
  if (lightboxClose) lightboxClose.addEventListener('click', closeLightbox);
  if (lightbox) {
    lightbox.addEventListener('click', function (event) {
      if (event.target === lightbox) closeLightbox();
    });
  }
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && lightbox && !lightbox.hasAttribute('hidden')) {
      event.preventDefault();
      closeLightbox();
    }
  });

  // ── 4. Effect 3: Cinematic Scroll Push on WEB-01 & WEB-02 ───────
  // Single shared passive-scroll + rAF scheduler; reads first, batches writes,
  // stops modifying offscreen images; max scale 1.05 desktop / 1.02 mobile.
  var cafeHero = document.querySelector('.bc-j-hero');
  var cafeImg = document.querySelector('.bc-j-scene__img');
  var blessingFigure = document.querySelector('.bc-j-blessing__figure');
  var blessingImg = document.querySelector('.bc-j-blessing__img');
  var scrollRafId = 0;

  function updateCinematicScroll() {
    scrollRafId = 0;

    if (isMotionDisabled()) {
      if (cafeImg) cafeImg.style.transform = 'none';
      if (blessingImg) blessingImg.style.transform = 'none';
      return;
    }

    // Batch DOM reads first
    var vw = window.innerWidth || 1024;
    var vh = window.innerHeight || 800;
    var scrollY = window.scrollY || window.pageYOffset || 0;
    var maxDelta = vw >= 960 ? 0.05 : 0.02;

    var heroRect = cafeHero ? cafeHero.getBoundingClientRect() : null;
    var blessingRect = blessingFigure ? blessingFigure.getBoundingClientRect() : null;

    var cafeScale = null;
    if (cafeImg && heroRect) {
      // Full scale(1) at top (scrollY = 0); gently pushes in as visitor scrolls down
      var cafeVisible = heroRect.bottom > -120 && heroRect.top < vh + 120;
      if (cafeVisible) {
        var cafeSpan = Math.max(260, Math.min(heroRect.height, vh * 0.85));
        var cafeProgress = clamp(scrollY / cafeSpan, 0, 1);
        cafeScale = 1 + cafeProgress * maxDelta;
      }
    }

    var blessingScale = null;
    if (blessingImg && blessingRect) {
      // Enters at full scale(1); gently pushes closer to hands, bird & card as it rises
      var blessingVisible = blessingRect.bottom > -120 && blessingRect.top < vh + 120;
      if (blessingVisible) {
        var startEdge = vh;
        var endEdge = vh * 0.18;
        var currentPoint = blessingRect.top + blessingRect.height * 0.35;
        var blessingProgress = clamp((startEdge - currentPoint) / Math.max(220, startEdge - endEdge), 0, 1);
        blessingScale = 1 + blessingProgress * maxDelta;
      }
    }

    // Batch DOM writes
    if (cafeImg && cafeScale !== null) {
      cafeImg.style.transform = 'scale(' + cafeScale.toFixed(4) + ')';
    }
    if (blessingImg && blessingScale !== null) {
      blessingImg.style.transform = 'scale(' + blessingScale.toFixed(4) + ')';
    }
  }

  function requestCinematicTick() {
    if (!scrollRafId) {
      scrollRafId = window.requestAnimationFrame(updateCinematicScroll);
    }
  }

  window.addEventListener('scroll', requestCinematicTick, { passive: true });
  window.addEventListener('resize', requestCinematicTick, { passive: true });
  if (reduceQuery.addEventListener) {
    reduceQuery.addEventListener('change', requestCinematicTick);
  } else if (reduceQuery.addListener) {
    reduceQuery.addListener(requestCinematicTick);
  }

  // ── 5. Gentle Scroll Reveal (respects prefers-reduced-motion) ───
  var revealEls = document.querySelectorAll('.bc-j-reveal');
  if (isMotionDisabled() || !('IntersectionObserver' in window)) {
    revealEls.forEach(function (el) { el.classList.add('is-visible'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.02, rootMargin: '0px' });
    revealEls.forEach(function (el) { io.observe(el); });
  }

  // ── 6. Sync dynamic labels on language/anim-off change without replaying/resetting ─
  function syncDynamicI18n() {
    syncPhoneAccessibility();
    renderHeartDemo();
    requestCinematicTick();
  }

  if (typeof MutationObserver !== 'undefined') {
    var langObserver = new MutationObserver(function () {
      syncDynamicI18n();
    });
    langObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['lang', 'class'] });
  }

  // Initial render (default: step 1 'journey')
  selectStep('journey', false);
  renderHeartDemo();
  requestCinematicTick();
}());
