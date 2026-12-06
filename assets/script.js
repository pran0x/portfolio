  document.addEventListener('DOMContentLoaded', function () {

    const nav = document.querySelector('nav');
    const navMenuToggle = document.querySelector('.nav-menu-toggle');
    const navLinks = document.getElementById('primary-navigation');

    function setNavMenuOpen(isOpen) {
      nav.classList.toggle('menu-open', isOpen);
      navMenuToggle.setAttribute('aria-expanded', String(isOpen));
      navMenuToggle.setAttribute('aria-label', isOpen ? 'Close navigation menu' : 'Open navigation menu');
    }

    navMenuToggle.addEventListener('click', () => {
      setNavMenuOpen(navMenuToggle.getAttribute('aria-expanded') !== 'true');
    });

    navLinks.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => setNavMenuOpen(false));
    });

    document.addEventListener('click', event => {
      if (!nav.contains(event.target)) setNavMenuOpen(false);
    });

    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') setNavMenuOpen(false);
    });

    // ─── Typewriter ───
    const phrases = [
      'Penetration Tester',
      'Web Security Researcher',
      'Bug Bounty Hunter',
      'Vulnerability Hunter',
      'Red Team Operator'
    ];
    let pIdx = 0, cIdx = 0, deleting = false;
    const twEl = document.getElementById('typewriter');

    function type() {
      const cur = phrases[pIdx];
      if (!deleting) {
        twEl.innerHTML = cur.slice(0, cIdx + 1) + '<span class="cursor"></span>';
        cIdx++;
        if (cIdx === cur.length) { deleting = true; setTimeout(type, 1800); return; }
      } else {
        twEl.innerHTML = cur.slice(0, cIdx - 1) + '<span class="cursor"></span>';
        cIdx--;
        if (cIdx === 0) { deleting = false; pIdx = (pIdx + 1) % phrases.length; }
      }
      setTimeout(type, deleting ? 45 : 85);
    }
    type();

    // ─── Fade-in on scroll ───
    const fadeObserver = new IntersectionObserver(entries => {
      entries.forEach(e => { if (e.isIntersecting) e.target.classList.add('visible'); });
    }, { threshold: 0.1 });
    document.querySelectorAll('.fade-in').forEach(el => fadeObserver.observe(el));

    // ─── Counter animation ───
    function animateCounter(el, target, suffix, duration) {
      const start = performance.now();
      function update(now) {
        const progress = Math.min((now - start) / duration, 1);
        const ease = 1 - Math.pow(1 - progress, 3);
        el.textContent = Math.round(ease * target) + suffix;
        if (progress < 1) requestAnimationFrame(update);
      }
      requestAnimationFrame(update);
    }

    const stats = [
      { id: 'c1', target: 12, suffix: '+', duration: 1600 },
      { id: 'c2', target: 3,  suffix: '',  duration: 1200 },
      { id: 'c3', target: 100, suffix: '%', duration: 1800 },
    ];

    const container = document.querySelector('.hof-stats');
    if (container) {
      const counterObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            stats.forEach(s => animateCounter(document.getElementById(s.id), s.target, s.suffix, s.duration));
            counterObserver.disconnect();
          }
        });
      }, { threshold: 0.3 });
      counterObserver.observe(container);
    }

    const externalLinkDialog = document.getElementById('external-link-dialog');
    const externalLinkCompany = document.getElementById('external-link-company');
    const externalLinkContinue = document.getElementById('external-link-continue');
    const externalLinkCancel = document.getElementById('external-link-cancel');

    externalLinkCancel.addEventListener('click', () => externalLinkDialog.close());

    document.querySelectorAll('.company-link').forEach(link => {
      link.addEventListener('click', event => {
        event.preventDefault();
        externalLinkCompany.textContent = link.dataset.company;
        externalLinkContinue.href = link.href;
        externalLinkDialog.showModal();
      });
    });

    // ─── Tool Image Tooltip (2s delay on hover) ───
    const toolCards = document.querySelectorAll('.tool-card.img-only');
    const tooltipTimers = new Map();

    toolCards.forEach(card => {
      card.addEventListener('mouseenter', () => {
        const timer = setTimeout(() => {
          card.classList.add('show-tooltip');
        }, 2000);
        tooltipTimers.set(card, timer);
      });

      card.addEventListener('mouseleave', () => {
        const timer = tooltipTimers.get(card);
        if (timer) clearTimeout(timer);
        card.classList.remove('show-tooltip');
        tooltipTimers.delete(card);
      });
    });

  });