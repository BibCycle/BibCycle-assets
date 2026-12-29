(function () {
  'use strict';

  var reduceQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var finePointerQuery = window.matchMedia ? window.matchMedia('(hover: hover) and (pointer: fine)') : { matches: false };
  var mobileDeckQuery = window.matchMedia ? window.matchMedia('(max-width: 640px)') : { matches: false };

  function isMotionDisabled() {
    return !!(reduceQuery.matches || document.documentElement.classList.contains('anim-off'));
  }

  function getLang() {
    var lang = window.activeLang || document.documentElement.lang || 'zh-TW';
    if (lang === 'zh-CN' || lang === 'en') return lang;
    return 'zh-TW';
  }

  function t(key, fallback) {
    var lang = getLang();
    var dict = (window.BibCyclePageDictionary && window.BibCyclePageDictionary[lang]) || {};
    return dict[key] !== undefined ? dict[key] : (fallback || '');
  }

  function clamp(v, min, max) {
    return v < min ? min : (v > max ? max : v);
  }

  function smoothstep(x) {
    var c = clamp(x, 0, 1);
    return c * c * (3 - 2 * c);
  }

  // ── 1. SUBTLE PAPER / FILM GRAIN (from old motion-craft.js) ─────
  if (!document.querySelector('.bc-paper-grain')) {
    var grain = document.createElement('div');
    grain.className = 'bc-paper-grain';
    grain.setAttribute('aria-hidden', 'true');
    document.body.appendChild(grain);
  }

  // ── 2. FAIL-SAFE HERO ENTRANCE RELEASE (never replays on scroll/lang) ─
  (function releaseHeroAnimations() {
    var heroEls = document.querySelectorAll(
      '#hero .hero-eyebrow, #hero .hero-title, #hero .hero-subtitle, #hero .hero-anchor, #hero .btn-group, #hero .hero-received, #hero .hero-visual'
    );
    heroEls.forEach(function (el) {
      el.addEventListener('animationend', function (e) {
        if (e.target === el) el.classList.add('mc-in');
      }, { once: true });
    });
    window.setTimeout(function () {
      heroEls.forEach(function (el) { el.classList.add('mc-in'); });
    }, 1800);
  }());

  // ── 3. HERO LAYERED POINTER PARALLAX (Desktop fine pointer > 960px) ─
  (function initHeroParallax() {
    var hero = document.getElementById('hero');
    if (!hero) return;

    var tx = 0;
    var ty = 0;
    var x = 0;
    var y = 0;
    var raf = 0;

    function canParallax() {
      return !isMotionDisabled() && finePointerQuery.matches && window.innerWidth > 960;
    }

    function resetHeroParallax() {
      tx = 0;
      ty = 0;
      x = 0;
      y = 0;
      if (raf) {
        window.cancelAnimationFrame(raf);
        raf = 0;
      }
      hero.style.setProperty('--px-x', '0');
      hero.style.setProperty('--px-y', '0');
    }

    function step() {
      if (!canParallax()) {
        resetHeroParallax();
        return;
      }
      x += (tx - x) * 0.1;
      y += (ty - y) * 0.1;
      hero.style.setProperty('--px-x', x.toFixed(4));
      hero.style.setProperty('--px-y', y.toFixed(4));
      if (Math.abs(tx - x) > 0.0005 || Math.abs(ty - y) > 0.0005) {
        raf = window.requestAnimationFrame(step);
      } else {
        x = tx;
        y = ty;
        hero.style.setProperty('--px-x', x.toFixed(4));
        hero.style.setProperty('--px-y', y.toFixed(4));
        raf = 0;
      }
    }

    hero.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse' || !canParallax()) return;
      var rect = hero.getBoundingClientRect();
      tx = ((e.clientX - rect.left) / Math.max(1, rect.width)) - 0.5;
      ty = ((e.clientY - rect.top) / Math.max(1, rect.height)) - 0.5;
      if (!raf) raf = window.requestAnimationFrame(step);
    }, { passive: true });

    hero.addEventListener('pointerleave', function () {
      if (!canParallax()) {
        resetHeroParallax();
        return;
      }
      tx = 0;
      ty = 0;
      if (!raf) raf = window.requestAnimationFrame(step);
    }, { passive: true });

    window.addEventListener('resize', function () {
      if (!canParallax()) resetHeroParallax();
    }, { passive: true });

    if (reduceQuery.addEventListener) {
      reduceQuery.addEventListener('change', function () {
        if (!canParallax()) resetHeroParallax();
      });
    }
  }());

  // ── 4. SHARED PASSIVE SCROLL + rAF SCHEDULER (Mission Reveal) ───
  var scrollJobs = [];
  var scrollRafId = 0;

  function runScrollJobs() {
    scrollRafId = 0;
    for (var i = 0; i < scrollJobs.length; i++) {
      scrollJobs[i]();
    }
  }

  function requestScrollTick() {
    if (!scrollRafId) {
      scrollRafId = window.requestAnimationFrame(runScrollJobs);
    }
  }

  window.addEventListener('scroll', requestScrollTick, { passive: true });
  window.addEventListener('resize', requestScrollTick, { passive: true });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(requestScrollTick);
  }
  if (reduceQuery.addEventListener) {
    reduceQuery.addEventListener('change', requestScrollTick);
  } else if (reduceQuery.addListener) {
    reduceQuery.addListener(requestScrollTick);
  }

  // ── 5. MISSION SCROLL-LINKED SEMANTIC TEXT REVEAL (KEPT) ────────
  var START_RGB = [92, 109, 130]; // #5c6d82 — 4.96:1 contrast on #f8f6f1
  var END_RGB = [42, 63, 92];     // #2a3f5c — var(--navy), 9.76:1 contrast

  var missionSection = document.getElementById('mission');
  var missionText = missionSection ? missionSection.querySelector('.mission-text') : null;
  var missionSentences = [];
  var lastMissionWasActive = true;

  function collectMissionSentences() {
    if (!missionText) return;
    missionSentences = Array.prototype.slice.call(missionText.querySelectorAll('.bc-m-sent'));
    if (missionSentences.length) {
      missionText.classList.add('bc-m-ready');
    }
  }

  function updateMissionReveal() {
    if (!missionSection || !missionText) return;
    if (!missionSentences.length) collectMissionSentences();
    if (!missionSentences.length) return;

    if (isMotionDisabled()) {
      for (var k = 0; k < missionSentences.length; k++) {
        missionSentences[k].style.color = '';
      }
      return;
    }

    var vh = window.innerHeight || 800;
    var secRect = missionSection.getBoundingClientRect();
    var nearViewport = secRect.bottom > -vh * 0.5 && secRect.top < vh * 1.5;
    if (!nearViewport && !lastMissionWasActive) return;
    lastMissionWasActive = nearViewport;

    var startY = vh * 0.85;
    var endY = vh * 0.55;
    var spanRange = Math.max(1, startY - endY);
    var progresses = new Array(missionSentences.length);

    for (var i = 0; i < missionSentences.length; i++) {
      var r = missionSentences[i].getBoundingClientRect();
      var centerY = r.top + r.height * 0.5;
      progresses[i] = smoothstep((startY - centerY) / spanRange);
    }

    for (var j = 0; j < missionSentences.length; j++) {
      var p = progresses[j];
      var cr = Math.round(START_RGB[0] + (END_RGB[0] - START_RGB[0]) * p);
      var cg = Math.round(START_RGB[1] + (END_RGB[1] - START_RGB[1]) * p);
      var cb = Math.round(START_RGB[2] + (END_RGB[2] - START_RGB[2]) * p);
      missionSentences[j].style.color = 'rgb(' + cr + ',' + cg + ',' + cb + ')';
    }
  }

  scrollJobs.push(updateMissionReveal);

  // ── 6. 3-CARD PHYSICAL SHOWCASE (DESKTOP GRID + MOBILE SWITCHER) ─
  var CARDS = [
    {
      id: 'here_enough',
      orient: 'portrait',
      frontSrc: 'assets/card/here_enough/card-front.png',
      backSrc: 'assets/card/here_enough/card-back.png',
      nameKey: 'card-flip-name-1',
      frontAltKey: 'card-flip-alt-1-front',
      backAltKey: 'card-flip-alt-1-back'
    },
    {
      id: 'carried_card',
      orient: 'landscape',
      frontSrc: 'assets/card/carried_card/card-front.png',
      backSrc: 'assets/card/carried_card/card-back.png',
      nameKey: 'card-flip-name-2',
      frontAltKey: 'card-flip-alt-2-front',
      backAltKey: 'card-flip-alt-2-back'
    },
    {
      id: 'word_wind_Card',
      orient: 'landscape',
      frontSrc: 'assets/card/word_wind_Card/card-front.jpg',
      backSrc: 'assets/card/word_wind_Card/card-back.jpg',
      nameKey: 'card-flip-name-3',
      frontAltKey: 'card-flip-alt-3-front',
      backAltKey: 'card-flip-alt-3-back'
    }
  ];

  var cardSection = document.getElementById('card-showcase');
  var deckGrid = document.getElementById('bc-card-deck-grid');
  var cardItems = deckGrid ? Array.prototype.slice.call(deckGrid.querySelectorAll('.bc-card-item[data-card-index]')) : [];
  var mobileCounterEl = document.getElementById('bc-card-mobile-counter');
  var mobileNameEl = document.getElementById('bc-card-mobile-name');
  var mobilePrevBtn = document.getElementById('bc-card-mobile-prev');
  var mobileNextBtn = document.getElementById('bc-card-mobile-next');
  var deckLiveEl = document.getElementById('bc-card-live');

  // Independent flip state per card — preserved across Desktop <-> Mobile resizes & lang changes
  var flippedStates = [false, false, false];
  var mobileActiveIdx = 0;
  var suppressNextClick = false;
  var swipeStartX = null;
  var swipeStartY = null;
  var swipePointerId = null;

  function syncCardItem(idx, announce) {
    var item = cardItems[idx];
    var data = CARDS[idx];
    if (!item || !data) return;

    var flipped = !!flippedStates[idx];
    var cardName = t(data.nameKey, data.id);
    var sideLabel = flipped ? t('card-flip-back', '背面') : t('card-flip-front', '正面');
    var badgeLabel = flipped ? t('card-flip-to-front', '翻看正面') : t('card-flip-to-back', '翻看背面');
    var actionHint = t('card-flip-aria-action', '翻到另一面');
    var zoomLabel = t('card-zoom-aria', '放大檢視卡片');
    var frontAlt = t(data.frontAltKey, cardName);
    var backAlt = t(data.backAltKey, cardName);

    item.classList.toggle('is-flipped', flipped);
    item.classList.toggle('is-mobile-active', idx === mobileActiveIdx);

    var trigger = item.querySelector('.bc-card-trigger');
    if (trigger) {
      trigger.setAttribute('aria-pressed', flipped ? 'true' : 'false');
      trigger.setAttribute('aria-label', cardName + ' · ' + sideLabel + ' — ' + actionHint);
    }

    var frontFace = item.querySelector('.bc-card-face--front');
    var backFace = item.querySelector('.bc-card-face--back');
    if (frontFace) frontFace.setAttribute('aria-hidden', flipped ? 'true' : 'false');
    if (backFace) backFace.setAttribute('aria-hidden', flipped ? 'false' : 'true');

    var frontImg = frontFace ? frontFace.querySelector('img') : null;
    var backImg = backFace ? backFace.querySelector('img') : null;
    if (frontImg) frontImg.setAttribute('alt', frontAlt);
    if (backImg) backImg.setAttribute('alt', backAlt);

    var badgeText = item.querySelector('.bc-card-badge__text');
    if (badgeText) badgeText.textContent = badgeLabel;

    var zoomBtn = item.querySelector('.bc-card-zoom');
    if (zoomBtn) {
      zoomBtn.setAttribute('aria-label', zoomLabel + ' — ' + cardName + '（' + sideLabel + '）');
    }

    if (announce && deckLiveEl) {
      deckLiveEl.textContent = cardName + ' · ' + sideLabel;
    }
  }

  function syncMobileMeta(announce) {
    var data = CARDS[mobileActiveIdx];
    if (!data) return;
    var cardName = t(data.nameKey, data.id);
    var sideLabel = flippedStates[mobileActiveIdx] ? t('card-flip-back', '背面') : t('card-flip-front', '正面');

    cardItems.forEach(function (item, i) {
      item.classList.toggle('is-mobile-active', i === mobileActiveIdx);
    });

    if (mobileCounterEl) {
      mobileCounterEl.textContent = (mobileActiveIdx + 1) + ' / ' + CARDS.length;
    }
    if (mobileNameEl) {
      mobileNameEl.textContent = cardName;
    }
    if (announce && deckLiveEl) {
      deckLiveEl.textContent = cardName + ' · ' + sideLabel + ' (' + (mobileActiveIdx + 1) + ' / ' + CARDS.length + ')';
    }
  }

  function syncAllCards() {
    for (var i = 0; i < cardItems.length; i++) {
      syncCardItem(i, false);
    }
    syncMobileMeta(false);
  }

  function resetCardTilt(tiltEl) {
    if (!tiltEl) return;
    tiltEl.classList.remove('is-tilting');
    tiltEl.style.setProperty('--ct-rx', '0deg');
    tiltEl.style.setProperty('--ct-ry', '0deg');
    tiltEl.style.setProperty('--ct-ty', '0px');
  }

  function stepMobileCard(delta) {
    mobileActiveIdx = (mobileActiveIdx + delta + CARDS.length) % CARDS.length;
    syncMobileMeta(true);
  }

  function initCardDeck() {
    if (!cardSection || !deckGrid || !cardItems.length) return;

    // Preload front & back card images gently
    CARDS.forEach(function (c) {
      var pf = new Image(); pf.src = c.frontSrc;
      var pb = new Image(); pb.src = c.backSrc;
    });

    // Bind each card once (never re-bound on resize!)
    cardItems.forEach(function (item, idx) {
      var trigger = item.querySelector('.bc-card-trigger');
      var zoomBtn = item.querySelector('.bc-card-zoom');
      var tiltEl = item.querySelector('.bc-card-tilt');

      if (trigger) {
        trigger.addEventListener('click', function () {
          if (suppressNextClick) {
            suppressNextClick = false;
            return;
          }
          flippedStates[idx] = !flippedStates[idx];
          syncCardItem(idx, true);
        });
      }

      if (zoomBtn) {
        zoomBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          var data = CARDS[idx];
          var flipped = !!flippedStates[idx];
          var src = flipped ? data.backSrc : data.frontSrc;
          var alt = flipped ? t(data.backAltKey, '') : t(data.frontAltKey, '');
          if (typeof window.BibCycleOpenLightbox === 'function') {
            window.BibCycleOpenLightbox(src, alt, zoomBtn);
          }
        });
      }

      // Independent per-card subtle interactive tilt on desktop fine pointers only
      // Max ±3deg rotateX, ±4deg rotateY, -3px hover lift — separated on .bc-card-tilt so flip is never overwritten
      if (tiltEl) {
        var tiltRaf = 0;
        var lastMoveEvt = null;

        function applyTilt() {
          tiltRaf = 0;
          if (!lastMoveEvt || isMotionDisabled() || !finePointerQuery.matches || mobileDeckQuery.matches) {
            resetCardTilt(tiltEl);
            return;
          }
          var r = item.getBoundingClientRect();
          if (!r.width || !r.height) return;
          var nx = clamp(((lastMoveEvt.clientX - r.left) / r.width) * 2 - 1, -1, 1);
          var ny = clamp(((lastMoveEvt.clientY - r.top) / r.height) * 2 - 1, -1, 1);
          tiltEl.classList.add('is-tilting');
          tiltEl.style.setProperty('--ct-rx', (-ny * 3).toFixed(2) + 'deg');
          tiltEl.style.setProperty('--ct-ry', (nx * 4).toFixed(2) + 'deg');
          tiltEl.style.setProperty('--ct-ty', '-3px');
        }

        item.addEventListener('pointermove', function (e) {
          if (e.pointerType !== 'mouse' || isMotionDisabled() || !finePointerQuery.matches || mobileDeckQuery.matches) return;
          lastMoveEvt = e;
          if (!tiltRaf) tiltRaf = window.requestAnimationFrame(applyTilt);
        }, { passive: true });

        item.addEventListener('pointerleave', function () {
          lastMoveEvt = null;
          if (tiltRaf) {
            window.cancelAnimationFrame(tiltRaf);
            tiltRaf = 0;
          }
          resetCardTilt(tiltEl);
        }, { passive: true });
      }
    });

    // Mobile switcher buttons
    if (mobilePrevBtn) {
      mobilePrevBtn.addEventListener('click', function () { stepMobileCard(-1); });
    }
    if (mobileNextBtn) {
      mobileNextBtn.addEventListener('click', function () { stepMobileCard(1); });
    }

    // Mobile horizontal swipe & keyboard arrow support (preserves vertical scrolling)
    deckGrid.addEventListener('keydown', function (e) {
      if (!mobileDeckQuery.matches) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepMobileCard(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepMobileCard(1);
      }
    });

    deckGrid.addEventListener('pointerdown', function (e) {
      if (!mobileDeckQuery.matches) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      swipeStartX = e.clientX;
      swipeStartY = e.clientY;
      swipePointerId = e.pointerId;
    }, { passive: true });

    deckGrid.addEventListener('pointerup', function (e) {
      if (swipeStartX === null || e.pointerId !== swipePointerId) return;
      var dx = e.clientX - swipeStartX;
      var dy = e.clientY - swipeStartY;
      swipeStartX = null;
      swipeStartY = null;
      swipePointerId = null;

      if (!mobileDeckQuery.matches) return;
      if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        suppressNextClick = true;
        window.setTimeout(function () { suppressNextClick = false; }, 350);
        stepMobileCard(dx < 0 ? 1 : -1);
      }
    }, { passive: true });

    deckGrid.addEventListener('pointercancel', function () {
      swipeStartX = null;
      swipeStartY = null;
      swipePointerId = null;
    }, { passive: true });

    // Cleanly reset tilts when resizing across breakpoints without touching flippedStates
    function onBreakpointChange() {
      cardItems.forEach(function (item) {
        resetCardTilt(item.querySelector('.bc-card-tilt'));
      });
    }
    if (mobileDeckQuery.addEventListener) {
      mobileDeckQuery.addEventListener('change', onBreakpointChange);
    }

    cardSection.classList.add('bc-deck-ready');
    syncAllCards();
  }

  // ── 7. SYNC WITH i18n LANGUAGE & CLASS CHANGES (never resets flip/hero) ─
  function onLangOrDomSync() {
    collectMissionSentences();
    updateMissionReveal();
    syncAllCards();
  }

  if (typeof MutationObserver !== 'undefined') {
    var htmlObserver = new MutationObserver(function () {
      onLangOrDomSync();
    });
    htmlObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['lang', 'class']
    });
  }

  initCardDeck();
  onLangOrDomSync();
  window.requestAnimationFrame(updateMissionReveal);
}());
