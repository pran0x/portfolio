/* pran0x.dev — interface behaviour */
(function () {
  'use strict';

  var doc = document.documentElement;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(pointer: fine)').matches;

  // Enables the JS-only entrance states (see .js rules in style.css).
  doc.classList.add('js');

  // The 3D arrival reveals the hero copy. If the scene never reports in —
  // WebGL off, CDN blocked, an old engine — show the copy anyway.
  window.setTimeout(function () {
    doc.classList.add('is-arrived');
  }, 3800);

  /* ---------------- loader ---------------- */
  var loader = document.getElementById('loader');
  var bar = document.getElementById('loaderBar');
  var counter = document.getElementById('loaderCount');
  var progress = 0;
  var finished = false;

  function paint(value) {
    if (bar) bar.style.width = value + '%';
    if (counter) counter.textContent = String(Math.round(value)).padStart(2, '0');
  }

  function finishLoader() {
    if (finished) return;
    finished = true;
    paint(100);
    window.setTimeout(function () {
      doc.classList.add('is-ready');
    }, 300);
    window.setTimeout(function () {
      if (loader && loader.parentNode) loader.parentNode.removeChild(loader);
    }, 1400);
  }

  if (loader) {
    paint(0);
    var loading = window.setInterval(function () {
      progress = Math.min(progress + 4 + Math.random() * 11, 94);
      paint(progress);
      if (finished) window.clearInterval(loading);
    }, 95);

    window.addEventListener('load', function () {
      window.setTimeout(finishLoader, 380);
    });
    // safety net: never trap the page behind the overlay
    window.setTimeout(finishLoader, 3200);
  }

  /* ---------------- split type ---------------- */
  document.querySelectorAll('[data-chars]').forEach(function (node) {
    var text = node.textContent.trim();
    node.textContent = '';
    Array.prototype.forEach.call(text, function (char, index) {
      var span = document.createElement('span');
      span.className = 'char';
      span.style.setProperty('--i', index);
      span.setAttribute('aria-hidden', 'true');
      span.textContent = char === ' ' ? '\u00A0' : char;
      node.appendChild(span);
    });
    node.setAttribute('aria-label', text);
  });

  document.querySelectorAll('[data-words]').forEach(function (node) {
    var words = node.textContent.trim().split(/\s+/);
    node.textContent = '';
    words.forEach(function (word, index) {
      var outer = document.createElement('span');
      var inner = document.createElement('span');
      outer.className = 'word';
      inner.textContent = word;
      inner.style.transitionDelay = Math.min(index * 26, 900) + 'ms';
      outer.appendChild(inner);
      node.appendChild(outer);
      node.appendChild(document.createTextNode(' '));
    });
  });

  /* ---------------- reveal on scroll ---------------- */
  var revealables = document.querySelectorAll('.reveal, [data-words]');

  if ('IntersectionObserver' in window && !reduceMotion) {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('in');
        observer.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.12 });

    revealables.forEach(function (node) {
      var delay = node.style.getPropertyValue('--d');
      if (delay) node.style.transitionDelay = (parseFloat(delay) * 90) + 'ms';
      observer.observe(node);
    });
  } else {
    revealables.forEach(function (node) { node.classList.add('in'); });
  }

  /* ---------------- card tilt ---------------- */
  if (finePointer && !reduceMotion) {
    document.querySelectorAll('[data-tilt]').forEach(function (card) {
      card.addEventListener('pointermove', function (event) {
        var rect = card.getBoundingClientRect();
        var x = (event.clientX - rect.left) / rect.width - 0.5;
        var y = (event.clientY - rect.top) / rect.height - 0.5;
        card.style.setProperty('--ry', (x * 9).toFixed(2) + 'deg');
        card.style.setProperty('--rx', (-y * 8).toFixed(2) + 'deg');
        card.style.setProperty('--gx', ((x + 0.5) * 100).toFixed(1) + '%');
        card.style.setProperty('--gy', ((y + 0.5) * 100).toFixed(1) + '%');
      });
      card.addEventListener('pointerleave', function () {
        card.style.setProperty('--ry', '0deg');
        card.style.setProperty('--rx', '0deg');
      });
    });
  }

  /* ---------------- magnetic buttons ---------------- */
  if (finePointer && !reduceMotion) {
    document.querySelectorAll('[data-magnetic]').forEach(function (el) {
      el.addEventListener('pointermove', function (event) {
        var rect = el.getBoundingClientRect();
        var x = event.clientX - rect.left - rect.width / 2;
        var y = event.clientY - rect.top - rect.height / 2;
        el.style.transform = 'translate(' + (x * 0.16).toFixed(2) + 'px,' + (y * 0.24).toFixed(2) + 'px)';
      });
      el.addEventListener('pointerleave', function () {
        el.style.transform = '';
      });
    });
  }

  /* ---------------- tool hover preview ---------------- */
  var preview = document.getElementById('toolPreview');
  var previewImg = preview ? preview.querySelector('img') : null;
  var pointer = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  var previewVisible = false;

  if (preview && previewImg && finePointer) {
    document.querySelectorAll('[data-tool]').forEach(function (row) {
      row.addEventListener('pointerenter', function () {
        previewImg.src = row.getAttribute('data-tool');
        previewVisible = true;
        preview.classList.add('is-on');
      });
      row.addEventListener('pointerleave', function () {
        previewVisible = false;
        preview.classList.remove('is-on');
      });
    });

    window.addEventListener('pointermove', function (event) {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      if (!previewVisible) return;
      preview.style.transform =
        'translate(' + pointer.x + 'px,' + pointer.y + 'px) translate(-50%, -50%) rotate(-4deg)';
    }, { passive: true });
  }

  /* ---------------- custom cursor ---------------- */
  if (finePointer && !reduceMotion) {
    var dot = document.querySelector('.cursor__dot');
    var ring = document.querySelector('.cursor__ring');
    var cursor = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    var ringPos = { x: cursor.x, y: cursor.y };

    if (dot && ring) {
      window.addEventListener('pointermove', function (event) {
        cursor.x = event.clientX;
        cursor.y = event.clientY;
        dot.style.transform = 'translate(' + cursor.x + 'px,' + cursor.y + 'px) translate(-50%, -50%)';
        doc.classList.add('has-cursor');
      }, { passive: true });

      (function track() {
        ringPos.x += (cursor.x - ringPos.x) * 0.16;
        ringPos.y += (cursor.y - ringPos.y) * 0.16;
        ring.style.transform = 'translate(' + ringPos.x + 'px,' + ringPos.y + 'px) translate(-50%, -50%)';
        requestAnimationFrame(track);
      })();

      document.querySelectorAll('a, button, [data-tilt]').forEach(function (el) {
        el.addEventListener('pointerenter', function () { doc.classList.add('cursor--grow'); });
        el.addEventListener('pointerleave', function () { doc.classList.remove('cursor--grow'); });
      });
    }
  }

  /* ---------------- nav state ---------------- */
  var nav = document.getElementById('nav');

  function onScroll() {
    if (!nav) return;
    nav.classList.toggle('is-scrolled', window.scrollY > 40);
  }
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ---------------- email ---------------- */
  // The address is never written into the markup: it is rebuilt from the
  // obfuscated display text only when a visitor actually clicks.
  var mailText = document.querySelector('.mail__text');
  var mailAddress = mailText
    ? mailText.textContent.replace('(attherate)', '@').replace(/\s+/g, '')
    : '';

  if (mailAddress) {
    document.querySelectorAll('[data-mail]').forEach(function (el) {
      el.addEventListener('click', function (event) {
        event.preventDefault();
        window.location.href = 'mailto:' + mailAddress;
      });
    });
  }

  /* ---------------- footer year ---------------- */
  var year = document.getElementById('year');
  if (year) year.textContent = String(new Date().getFullYear());
})();
