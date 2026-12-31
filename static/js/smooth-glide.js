/* smooth-glide.js — lightweight Lenis-style inertia wheel scrolling.
 * Frame-rate independent, respects prefers-reduced-motion, yields to inner
 * scrollable containers, modals, and pinch/zoom shortcuts.
 */
(function () {
  'use strict';

  if (typeof window === 'undefined' || !window.matchMedia) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if ('ontouchstart' in window && navigator.maxTouchPoints > 0 && window.innerWidth < 1024) return;
  if (window.__smoothGlideActive) return;
  window.__smoothGlideActive = true;

  var LERP = 0.11;
  var EPSILON = 0.5;
  var targetY = window.scrollY || window.pageYOffset || 0;
  var currentY = targetY;
  var rafId = null;
  var lastTime = 0;

  function maxScroll() {
    var doc = document.documentElement;
    return Math.max(0, Math.max(doc.scrollHeight, document.body.scrollHeight) - window.innerHeight);
  }

  function isLocked() {
    var htmlStyle = getComputedStyle(document.documentElement);
    var bodyStyle = getComputedStyle(document.body);
    return htmlStyle.overflowY === 'hidden' || bodyStyle.overflowY === 'hidden';
  }

  function canScrollInside(el, deltaY) {
    while (el && el !== document.body && el !== document.documentElement) {
      if (el.nodeType === 1) {
        var style = getComputedStyle(el);
        var oy = style.overflowY;
        if ((oy === 'auto' || oy === 'scroll' || oy === 'overlay') && el.scrollHeight > el.clientHeight + 1) {
          if (deltaY < 0 && el.scrollTop > 0) return true;
          if (deltaY > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1) return true;
        }
      }
      el = el.parentNode;
    }
    return false;
  }

  function deltaToPixels(e) {
    var d = e.deltaY;
    if (e.deltaMode === 1) d *= 32;
    else if (e.deltaMode === 2) d *= window.innerHeight * 0.85;
    return d;
  }

  function cancel() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    lastTime = 0;
    currentY = window.scrollY || window.pageYOffset || 0;
    targetY = currentY;
  }

  function step(ts) {
    var dt = lastTime ? Math.min(ts - lastTime, 64) : 16.6667;
    lastTime = ts;
    var factor = 1 - Math.pow(1 - LERP, dt / 16.6667);
    var diff = targetY - currentY;

    if (Math.abs(diff) <= EPSILON) {
      currentY = targetY;
      window.scrollTo({ top: currentY, behavior: 'instant' });
      rafId = null;
      lastTime = 0;
      return;
    }

    currentY += diff * factor;
    window.scrollTo({ top: currentY, behavior: 'instant' });
    rafId = requestAnimationFrame(step);
  }

  window.addEventListener('wheel', function (e) {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    if (isLocked()) return;

    var dy = deltaToPixels(e);
    if (!dy) return;
    if (canScrollInside(e.target, dy)) return;

    e.preventDefault();

    var yNow = window.scrollY || window.pageYOffset || 0;
    if (rafId === null || Math.abs(yNow - currentY) > 4) {
      currentY = yNow;
      targetY = yNow;
    }

    targetY = Math.min(maxScroll(), Math.max(0, targetY + dy));

    if (rafId === null) {
      lastTime = 0;
      rafId = requestAnimationFrame(step);
    }
  }, { passive: false });

  window.addEventListener('keydown', function (e) {
    var k = e.key;
    if (k === 'ArrowUp' || k === 'ArrowDown' || k === 'PageUp' || k === 'PageDown' || k === 'Home' || k === 'End' || k === ' ') {
      cancel();
    }
  }, { passive: true });

  window.addEventListener('pointerdown', function () {
    if (rafId !== null) cancel();
  }, { passive: true });

  window.addEventListener('resize', function () {
    targetY = Math.min(maxScroll(), targetY);
  }, { passive: true });

  window.addEventListener('hashchange', cancel, { passive: true });
})();
