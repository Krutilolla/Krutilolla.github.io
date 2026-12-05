(() => {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Scroll-reveal animations
  const revealEls = document.querySelectorAll('[data-reveal]');
  if (reduceMotion || !('IntersectionObserver' in window)) {
    revealEls.forEach((el) => el.classList.add('is-revealed'));
  } else {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -30px 0px' }
    );

    revealEls.forEach((el, idx) => {
      el.style.transitionDelay = `${Math.min((idx % 4) * 70, 210)}ms`;
      observer.observe(el);
    });
  }

  // Hero stat count-up animation
  if (!reduceMotion) {
    document.querySelectorAll('.stat-num[data-count]').forEach((el) => {
      const target = parseFloat(el.dataset.count);
      const suffix = el.dataset.suffix || '';
      const decimals = parseInt(el.dataset.decimals || '0', 10);
      const duration = 850;
      const start = performance.now();

      const tick = (now) => {
        const progress = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        el.textContent = `${(target * eased).toFixed(decimals)}${suffix}`;
        if (progress < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }

  // Playground tabs
  const pgTabs = document.querySelectorAll('.pg-tab');
  const pgPanels = {
    shrink: document.getElementById('pg-shrink'),
    vqa: document.getElementById('pg-vqa'),
    api: document.getElementById('pg-api')
  };

  pgTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const target = tab.dataset.pg;
      pgTabs.forEach((t) => {
        const active = t === tab;
        t.classList.toggle('is-active', active);
        t.setAttribute('aria-selected', String(active));
      });
      Object.entries(pgPanels).forEach(([key, panel]) => {
        const isTarget = key === target;
        panel.classList.toggle('is-hidden', !isTarget);
      });
    });
  });

  // 01. Model Shrink interactive modes
  const MODES = {
    fp32: {
      size: '255.45 MB',
      sizePct: 100,
      lat: '1.1493 s',
      latPct: 100,
      acc: 'Baseline',
      note: 'Uncompressed FP32 TinyBERT / DistilBERT'
    },
    int8: {
      size: '132.28 MB',
      sizePct: 51.8,
      lat: '0.6812 s',
      latPct: 59.3,
      acc: '83.0%',
      note: '48.2% smaller · 40.7% faster on CPU'
    },
    distill: {
      size: 'Compact',
      sizePct: 62,
      lat: '1.0863 s',
      latPct: 94.5,
      acc: 'Up to 84.0%',
      note: 'Structured pruning + knowledge distillation'
    }
  };

  const modeBtns = document.querySelectorAll('.mode-btn');
  const vSize = document.getElementById('v-size');
  const vSizeBar = document.getElementById('v-size-bar');
  const vLat = document.getElementById('v-lat');
  const vLatBar = document.getElementById('v-lat-bar');
  const vAcc = document.getElementById('v-acc');
  const vNote = document.getElementById('v-note');

  modeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = MODES[btn.dataset.mode];
      if (!m) return;
      modeBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
      vSize.textContent = m.size;
      vSizeBar.style.width = `${m.sizePct}%`;
      vLat.textContent = m.lat;
      vLatBar.style.width = `${m.latPct}%`;
      vAcc.textContent = m.acc;
      vNote.textContent = m.note;
    });
  });

  // 02. Orbit VQA interactive SVG selection
  const obbBoxes = document.querySelectorAll('.obb-box');
  const vqaBox = document.getElementById('vqa-qa-box');

  const OBB_DATA = {
    aircraft: {
      q: 'Count visible aircraft near the taxiway.',
      a: 'Dual OBB recall <code>0.6068</code> · Counting VQA <code>0.4734 → 0.6184</code>.'
    },
    tanks: {
      q: 'Caption the storage cluster and ground masks.',
      a: 'GroundingDINO + SAM fused with YOLOv8-M-OBB · VRS captioning <code>0.6313 → 0.7375</code>.'
    }
  };

  obbBoxes.forEach((box) => {
    const activate = () => {
      obbBoxes.forEach((b) => b.classList.toggle('is-selected', b === box));
      const d = OBB_DATA[box.dataset.obj];
      if (!d) return;
      vqaBox.innerHTML = `<div class="qa-q"><strong>Query:</strong> ${d.q}</div><div class="qa-a">${d.a}</div>`;
    };
    box.addEventListener('click', activate);
    box.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        activate();
      }
    });
  });

  // 03. Short-link mini API simulator
  const links = new Map();
  const aliasInput = document.getElementById('mini-alias-input');
  const tzSelect = document.getElementById('mini-tz-select');
  const miniStatus = document.getElementById('mini-status');

  document.getElementById('mini-post').addEventListener('click', () => {
    const alias = aliasInput.value.trim() || Math.random().toString(36).slice(2, 7);
    if (links.has(alias)) {
      miniStatus.innerHTML = `<strong>409 Conflict:</strong> <code>/${alias}</code> already exists (duplicate guard).`;
      return;
    }
    const offset = tzSelect.value === 'expired' ? -3600000 : 7 * 86400000;
    links.set(alias, {
      clicks: 0,
      expiresAt: Date.now() + offset
    });
    aliasInput.value = alias;
    miniStatus.innerHTML = `<strong>201 Created:</strong> Saved <code>/${alias}</code> in SQLite via SQLAlchemy.`;
  });

  document.getElementById('mini-get').addEventListener('click', () => {
    const alias = aliasInput.value.trim();
    const rec = links.get(alias);
    if (!rec) {
      miniStatus.innerHTML = `<strong>404 Not Found:</strong> Create <code>/${alias || 'alias'}</code> first.`;
      return;
    }
    if (rec.expiresAt <= Date.now()) {
      miniStatus.innerHTML = `<strong>410 Gone:</strong> UTC timezone check blocked expired link <code>/${alias}</code>.`;
      return;
    }
    rec.clicks += 1;
    miniStatus.innerHTML = `<strong>307 Redirect:</strong> <code>/${alias}</code> → <code>https://github.com/Krutilolla</code> · Clicks: <strong>${rec.clicks}</strong>.`;
  });
})();
