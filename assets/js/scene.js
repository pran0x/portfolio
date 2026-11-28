import * as THREE from 'three';

/*
  pran0x / home — a hacker's room, in WebGL.

  Everything here is procedural: geometry, canvas textures, and the screen
  feeds. No image or model downloads, so the page still runs straight from
  GitHub Pages with nothing but three.js.
*/

const canvas = document.getElementById('scene');
const root = document.documentElement;

// The hero copy waits for the drone to be inside the room, then comes up.
let arrived = false;
function announceArrival() {
  if (arrived) return;
  arrived = true;
  root.classList.add('is-arrived');
}

if (canvas) {
  try {
    boot();
  } catch (error) {
    // Never let a missing GPU take the page down with it.
    console.warn('[scene] disabled:', error);
    canvas.style.display = 'none';
    announceArrival();
  }
} else {
  announceArrival();
}

function boot() {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const narrow = window.matchMedia('(max-width: 860px)').matches;

  const maxDpr = narrow ? 1.5 : 2;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !narrow,
    alpha: true,
    powerPreference: 'high-performance'
  });
  renderer.setClearAlpha(0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.32;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x04070a, 0.052);

  const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 60);

  const room = new THREE.Group();
  scene.add(room);

  const MINT = 0x5cffb1;
  const AMBER = 0xffb257;
  const CYAN = 0x5ce1ff;

  const mat = {
    floor: new THREE.MeshStandardMaterial({ color: 0x0a0f14, roughness: 0.68, metalness: 0.3 }),
    wall: new THREE.MeshStandardMaterial({ color: 0x0b1117, roughness: 0.96, metalness: 0.04 }),
    metal: new THREE.MeshStandardMaterial({ color: 0x171e26, roughness: 0.36, metalness: 0.82 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x070a0d, roughness: 0.58, metalness: 0.4 }),
    plastic: new THREE.MeshStandardMaterial({ color: 0x0d1319, roughness: 0.76, metalness: 0.18 }),
    desk: new THREE.MeshStandardMaterial({ color: 0x18120f, roughness: 0.54, metalness: 0.2 }),
    soft: new THREE.MeshStandardMaterial({ color: 0x101820, roughness: 0.9, metalness: 0.05 })
  };

  const mesh = (geometry, material, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    return m;
  };
  const box = (w, h, d, material, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), material, x, y, z);
  const flat = (w, h, material, x, y, z) => mesh(new THREE.PlaneGeometry(w, h), material, x, y, z);

  /* ============================================================
     Canvas textures
     ============================================================ */

  function makeCanvas(width, height) {
    const cv = document.createElement('canvas');
    cv.width = width;
    cv.height = height;
    const ctx = cv.getContext('2d');
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    return { cv, ctx, tex };
  }

  function glowTexture(inner, mid) {
    const size = 256;
    const { cv, ctx } = makeCanvas(size, size);
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, inner);
    g.addColorStop(0.42, mid);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const mintGlow = glowTexture('rgba(150,255,214,0.75)', 'rgba(92,255,177,0.22)');
  const violetGlow = glowTexture('rgba(180,165,255,0.7)', 'rgba(143,123,255,0.18)');
  const amberGlow = glowTexture('rgba(255,214,160,0.75)', 'rgba(255,160,70,0.2)');

  const sprite = (map, scale, x, y, z, opacity = 1) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity
    }));
    s.scale.setScalar(scale);
    s.position.set(x, y, z);
    return s;
  };

  /* ============================================================
     Live screen feeds
     ============================================================ */

  const feeds = [];

  // Every display shares the same chrome; only the body differs.
  const screenScale = narrow ? 0.6 : 1;

  function surface(opts) {
    const size = makeCanvas(Math.round(opts.width * screenScale), Math.round(opts.height * screenScale));
    return { ...size, fontSize: Math.max(10, Math.round(opts.fontSize * screenScale)) };
  }

  function paintChrome(ctx, cv, fontSize, label) {
    ctx.fillStyle = '#04090b';
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = 'rgba(92,255,177,0.07)';
    ctx.fillRect(0, 0, cv.width, Math.round(fontSize * 2.2));

    ctx.fillStyle = 'rgba(92,255,177,0.6)';
    ctx.font = `${Math.round(fontSize * 0.8)}px "Share Tech Mono", ui-monospace, monospace`;
    ctx.textBaseline = 'middle';
    ctx.fillText(label, Math.round(fontSize * 0.9), Math.round(fontSize * 1.15));

    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = ['#ff5f6d', '#ffb257', '#5cffb1'][i];
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      ctx.arc(cv.width - fontSize * (1.6 + i * 0.9), fontSize * 1.15, fontSize * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function paintFooter(ctx, cv, fontSize, text) {
    const bar = Math.round(fontSize * 1.9);
    ctx.fillStyle = 'rgba(92,255,177,0.06)';
    ctx.fillRect(0, cv.height - bar, cv.width, bar);
    ctx.fillStyle = 'rgba(92,255,177,0.6)';
    ctx.font = `${Math.round(fontSize * 0.75)}px "Share Tech Mono", ui-monospace, monospace`;
    ctx.textBaseline = 'middle';
    ctx.fillText(text, Math.round(fontSize * 0.9), cv.height - bar / 2);
  }

  // A terminal that actually types: commands land character by character,
  // output follows.
  function terminalFeed(opts) {
    const { cv, ctx, tex, fontSize } = surface(opts);
    const fs = fontSize;
    const lh = Math.round(fs * 1.45);
    const lines = [];
    const queue = opts.script.slice();
    const maxLines = opts.maxLines;
    let typed = '';
    let typing = null;
    let wait = 0.4;
    let dirty = true;

    const font = (size, weight) => `${weight || ''} ${size}px "Share Tech Mono", ui-monospace, monospace`;

    function push(text, color) {
      lines.push({ text, color });
      while (lines.length > maxLines) lines.shift();
      dirty = true;
    }

    function paint() {
      paintChrome(ctx, cv, fs, opts.title);

      ctx.textBaseline = 'top';
      ctx.font = font(fs);
      let y = Math.round(fs * 3);
      const rows = lines.concat(typed ? [{ text: typed, color: opts.cmdColor }] : []);
      rows.forEach((line) => {
        ctx.fillStyle = line.color;
        ctx.fillText(line.text, Math.round(fs * 0.9), y, cv.width - fs * 1.6);
        y += lh;
      });
      if (!typing) {
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = opts.cmdColor;
        ctx.fillText('_', Math.round(fs * 0.9), y);
        ctx.globalAlpha = 1;
      }

      paintFooter(ctx, cv, fs, opts.footer);

      tex.needsUpdate = true;
      dirty = false;
    }

    function step(dt) {
      if (typing) {
        typing.chars += dt * opts.cps;
        if (typing.chars >= typing.text.length) {
          push(typing.text, opts.cmdColor);
          typing = null;
          typed = '';
          wait = 0.35;
        } else {
          typed = typing.text.slice(0, Math.floor(typing.chars));
        }
        dirty = true;
      } else if (wait > 0) {
        wait -= dt;
      } else {
        const next = queue.shift();
        if (!next) {
          queue.push(...opts.script);
          wait = 1.4;
        } else if (next.cmd) {
          typing = { text: next.cmd, chars: 0 };
        } else {
          push(next.out, next.color || 'rgba(180,214,204,0.72)');
          wait = next.wait === undefined ? 0.16 : next.wait;
        }
      }
      if (dirty) paint();
    }

    paint();
    feeds.push({ step });
    return { tex, step };
  }

  // A second display: link health + traffic.
  function networkFeed(opts) {
    const { cv, ctx, tex, fontSize } = surface(opts);
    const fs = fontSize;
    const hostList = [
      ['10.10.14.7', 'edge-gw', 12],
      ['10.10.14.23', 'db-replica', 24],
      ['10.10.14.51', 'build-01', 31],
      ['10.10.14.88', 'vpn-node', 47],
      ['10.10.20.4', 'dc-core', 8],
      ['172.16.4.19', 'jump-02', 63]
    ];
    const events = [];
    const chatter = [
      'tcp 445 syn -> db-replica',
      'jwt alg:none accepted /api/v3',
      'recon: 312 hosts / 891 svc',
      'auth: svc_backup from 10.0.0.5',
      'kerberoast: 4 spn tickets',
      'exfil 240MB -> tunnel-2',
      'privesc: sudo find SUID ok'
    ];
    let tick = 0;
    let acc = 0;

    function paint() {
      paintChrome(ctx, cv, fs, 'internal mesh — live');
      ctx.textBaseline = 'top';
      ctx.font = `${fs}px "Share Tech Mono", ui-monospace, monospace`;
      let y = Math.round(fs * 3.1);

      hostList.forEach((host, i) => {
        const jitter = Math.sin((tick + i * 2.7) * 0.9) * 3;
        const rtt = Math.max(1, Math.round(host[2] + jitter));
        ctx.fillStyle = i === 1 ? 'rgba(92,255,177,0.9)' : 'rgba(150,180,175,0.7)';
        ctx.fillText(host[0], Math.round(fs * 0.9), y);
        ctx.fillStyle = 'rgba(120,150,150,0.6)';
        ctx.fillText(host[1], Math.round(fs * 8.2), y);
        ctx.fillStyle = 'rgba(92,255,177,0.85)';
        ctx.fillText(String(rtt).padStart(3, ' ') + 'ms', Math.round(fs * 14.6), y);
        ctx.fillStyle = i === 2 && (tick % 7 === 0) ? '#ffb257' : '#5cffb1';
        ctx.beginPath();
        ctx.arc(cv.width - fs * 1.4, y + fs * 0.45, fs * 0.24, 0, Math.PI * 2);
        ctx.fill();
        y += Math.round(fs * 1.55);
      });

      // traffic bars
      const bars = 22;
      const baseY = cv.height - Math.round(fs * 3.4);
      const bw = (cv.width - fs * 2) / bars;
      for (let i = 0; i < bars; i += 1) {
        const h = (0.25 + 0.75 * Math.abs(Math.sin((tick * 0.35) + i * 0.7))) * fs * 2.6;
        ctx.fillStyle = i % 5 === 0 ? 'rgba(143,123,255,0.65)' : 'rgba(92,255,177,0.42)';
        ctx.fillRect(fs + i * bw, baseY - h, bw * 0.62, h);
      }

      paintFooter(ctx, cv, fs, events[events.length - 1] || 'listening…');
      tex.needsUpdate = true;
    }

    function step(dt) {
      acc += dt;
      if (acc < 0.55) return;
      acc = 0;
      tick += 1;
      if (tick % 3 === 0) {
        events.push(chatter[Math.floor(Math.random() * chatter.length)]);
        while (events.length > 3) events.shift();
      }
      paint();
    }

    paint();
    feeds.push({ step });
    return { tex, step };
  }

  // The laptop: a hex dump scrolling past.
  function hexFeed(opts) {
    const { cv, ctx, tex, fontSize } = surface(opts);
    const fs = fontSize;
    const rows = [];
    let offset = 0x41a0;
    let acc = 0;

    const hex = () => Math.floor(Math.random() * 256).toString(16).toUpperCase().padStart(2, '0');

    function makeRow() {
      const bytes = Array.from({ length: 12 }, hex);
      const ascii = bytes
        .map((b) => {
          const code = parseInt(b, 16);
          return code >= 32 && code < 127 ? String.fromCharCode(code) : '.';
        })
        .join('');
      const row = `${offset.toString(16).toUpperCase().padStart(6, '0')}  ${bytes.slice(0, 6).join(' ')}  ${bytes.slice(6).join(' ')}  |${ascii}|`;
      offset += 12;
      return row;
    }

    function paint() {
      ctx.fillStyle = '#050a0c';
      ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.font = `${fs}px "Share Tech Mono", ui-monospace, monospace`;
      ctx.textBaseline = 'top';
      rows.forEach((row, i) => {
        const y = Math.round(fs * (0.8 + i * 1.32));
        if (!row) return;
        ctx.fillStyle = i === rows.length - 1 ? 'rgba(200,255,230,0.95)' : 'rgba(120,210,180,0.62)';
        ctx.fillText(row, Math.round(fs * 0.8), y);
      });
      tex.needsUpdate = true;
    }

    for (let i = 0; i < 18; i += 1) rows.push(makeRow());
    paint();

    function step(dt) {
      acc += dt;
      if (acc < 0.22) return;
      acc = 0;
      rows.push(makeRow());
      while (rows.length > 18) rows.shift();
      paint();
    }

    feeds.push({ step });
    return { tex, step };
  }

  /* ============================================================
     Screen content
     ============================================================ */

  const ok = 'rgba(120,255,190,0.95)';
  const dim = 'rgba(150,180,175,0.6)';
  const warn = 'rgba(255,178,87,0.95)';

  const intrusion = [
    { cmd: 'nmap -sS -Pn -p- 10.10.14.7 --min-rate 4000' },
    { out: 'Starting Nmap 7.95 ( https://nmap.org )', color: dim, wait: 0.5 },
    { out: 'Nmap scan report for 10.10.14.7', color: dim },
    { out: '22/tcp   open  ssh        OpenSSH 8.2p1' },
    { out: '80/tcp   open  http       nginx 1.24.0' },
    { out: '445/tcp  open  netbios-ssn Samba 4.15.13' },
    { out: '3306/tcp open  mysql      MySQL 8.0.36' },
    { out: 'Nmap done: 65535 ports in 41.8s', color: dim, wait: 0.7 },
    { cmd: 'hydra -L users.txt -P rockyou.txt ssh://10.10.14.7' },
    { out: '[22][ssh] login: svc_backup  pass: Summer2024!', color: ok, wait: 0.6 },
    { out: '1 of 1 target completed, 1 valid password', color: ok, wait: 0.7 },
    { cmd: 'ssh svc_backup@10.10.14.7' },
    { out: 'password accepted — shell obtained', color: ok, wait: 0.6 },
    { cmd: 'sudo -l' },
    { out: '(ALL : ALL) NOPASSWD: /usr/bin/find', color: warn, wait: 0.6 },
    { cmd: 'find / -exec /bin/sh -p \\; -quit' },
    { cmd: 'id' },
    { out: 'uid=0(root) gid=0(root) groups=0(root)', color: ok, wait: 0.8 },
    { out: '[!] escalation confirmed — writing report', color: warn, wait: 1.2 }
  ];

  const mainScreen = terminalFeed({
    width: 768,
    height: 432,
    fontSize: 21,
    maxLines: 13,
    cps: 26,
    title: 'pran0x@core — engagement/10.10.14.7',
    footer: 'session 0x2f1 · proxy chain up · logs encrypted',
    cmdColor: 'rgba(225,255,240,0.95)',
    script: intrusion
  });

  const netScreen = networkFeed({ width: 640, height: 384, fontSize: 19 });
  const lapScreen = hexFeed({ width: 640, height: 400, fontSize: 15 });

  /* ============================================================
     Room shell
     ============================================================ */

  const floor = flat(18, 18, mat.floor, 0, 0, -1.4);
  floor.rotation.x = -Math.PI / 2;
  room.add(floor);

  const rug = flat(3.1, 2.4, new THREE.MeshStandardMaterial({ color: 0x0d1419, roughness: 0.95 }), 1.15, 0.006, -1.15);
  rug.rotation.x = -Math.PI / 2;
  room.add(rug);

  room.add(flat(18, 4.2, mat.wall, 0, 2.0, -3.02));

  const leftWall = flat(12, 4.2, mat.wall, -4.2, 2.0, -1.0);
  leftWall.rotation.y = Math.PI / 2;
  room.add(leftWall);

  const rightWall = flat(12, 4.2, mat.wall, 4.2, 2.0, -1.0);
  rightWall.rotation.y = -Math.PI / 2;
  room.add(rightWall);

  const ceiling = flat(18, 12, new THREE.MeshStandardMaterial({ color: 0x05080b, roughness: 1 }), 0, 3.0, -1.0);
  ceiling.rotation.x = Math.PI / 2;
  room.add(ceiling);

  room.add(box(18, 0.09, 0.06, mat.dark, 0, 0.045, -2.98));

  // light spill on the floor + wall behind the desk
  const floorGlow = sprite(mintGlow, 5.2, 1.5, 0.05, -1.9, 0.4);
  floorGlow.material.rotation = Math.PI / 2;
  room.add(floorGlow);
  room.add(sprite(violetGlow, 3.0, -0.7, 1.4, -2.72, 0.55));
  room.add(sprite(mintGlow, 3.4, 1.4, 1.25, -2.6, 0.3));

  /* ============================================================
     LEDs (instanced, so a whole rack costs one draw call)
     ============================================================ */

  const ledSpecs = [];
  const addLED = (x, y, z, color, mode, speed, phase, duty) => {
    ledSpecs.push({ x, y, z, color, mode, speed, phase, duty });
  };

  /* ============================================================
     Server rack
     ============================================================ */

  const rack = new THREE.Group();
  rack.position.set(-0.72, 0, -2.58);
  room.add(rack);

  function rackPanelTexture(label) {
    const { cv, ctx } = makeCanvas(512, 200);
    ctx.fillStyle = '#0b1015';
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    for (let i = 0; i < 5; i += 1) {
      ctx.fillRect(18, 30 + i * 30, cv.width - 36, 6);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 3;
    ctx.strokeRect(8, 8, cv.width - 16, cv.height - 16);
    ctx.fillStyle = 'rgba(92,255,177,0.45)';
    ctx.font = '17px "Share Tech Mono", ui-monospace, monospace';
    ctx.fillText(label, 26, 176);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(cv.width - 92, 22, 44, 14);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const rackLabels = ['dl380 · hypervisor', 'r630 · build node', 'nvr · 18TB raid', 'pdu · 2.4kW', 'sw-core · 48p', 'kvm · console'];
  const rackPanelMats = rackLabels.map((label) => new THREE.MeshStandardMaterial({
    map: rackPanelTexture(label),
    roughness: 0.62,
    metalness: 0.45
  }));

  // frame
  rack.add(box(0.62, 0.05, 0.56, mat.metal, 0, 0.025, 0));
  rack.add(box(0.62, 0.05, 0.56, mat.metal, 0, 1.9, 0));
  [[-0.29, 0.26], [0.29, 0.26], [-0.29, -0.26], [0.29, -0.26]].forEach(([x, z]) => {
    rack.add(box(0.035, 1.9, 0.035, mat.metal, x, 0.95, z));
  });
  rack.add(box(0.03, 1.9, 0.56, mat.plastic, -0.3, 0.95, 0));
  rack.add(box(0.03, 1.9, 0.56, mat.plastic, 0.3, 0.95, 0));
  rack.add(box(0.62, 1.9, 0.03, mat.plastic, 0, 0.95, -0.27));
  rack.add(box(0.56, 0.5, 0.03, mat.dark, 0, 0.34, -0.29));

  for (let i = 0; i < 6; i += 1) {
    const y = 0.2 + i * 0.28;
    const panel = box(0.54, 0.24, 0.035, rackPanelMats[i], 0, y, 0.245);
    rack.add(panel);
    rack.add(box(0.05, 0.018, 0.02, mat.metal, -0.21, y, 0.268));
    addLED(-0.72 + 0.18, y + 0.075, -2.58 + 0.268, MINT, i % 2 ? 'blink' : 'steady', 1.4 + i * 0.3, i * 0.7, 0.5);
    addLED(-0.72 + 0.13, y + 0.075, -2.58 + 0.268, i === 2 ? AMBER : CYAN, 'blink', 2.2 + i * 0.4, i * 1.3, 0.35);
    addLED(-0.72 + 0.08, y + 0.075, -2.58 + 0.268, MINT, 'flicker', 5 + i, i * 0.9, 0.6);
  }

  // rack label plate on top
  rack.add(box(0.3, 0.012, 0.16, mat.dark, 0.1, 1.93, 0.1));

  /* ============================================================
     Switch + router on top of the rack
     ============================================================ */

  rack.add(box(0.54, 0.05, 0.26, mat.metal, 0, 1.955, 0));
  rack.add(box(0.5, 0.012, 0.02, mat.dark, 0, 1.955, 0.13));

  for (let i = 0; i < 8; i += 1) {
    const x = -0.21 + i * 0.06;
    addLED(-0.72 + x, 1.955, -2.58 + 0.138, i % 3 === 2 ? AMBER : MINT, 'flicker', 6 + i * 1.7, i * 0.8, 0.7);
  }
  addLED(-0.72 + 0.24, 1.955, -2.58 + 0.138, CYAN, 'blink', 0.7, 0.2, 0.6);

  const router = new THREE.Group();
  router.position.set(0.28, 1.985, -0.02);
  rack.add(router);
  router.add(box(0.26, 0.055, 0.18, mat.dark, 0, 0, 0));
  router.add(box(0.22, 0.008, 0.14, mat.metal, 0, 0.03, 0));
  for (let i = 0; i < 4; i += 1) {
    addLED(-0.72 + 0.28 - 0.09 + i * 0.05, 1.99, -2.58 + 0.075, [MINT, MINT, AMBER, CYAN][i], 'blink', 1.1 + i * 0.4, i * 0.6, 0.55);
  }
  [-0.1, 0.1].forEach((x, i) => {
    const antenna = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.2, 6), mat.dark, x, 0.11, -0.05);
    antenna.rotation.z = i ? -0.22 : 0.22;
    router.add(antenna);
  });

  /* ============================================================
     Desk
     ============================================================ */

  const desk = new THREE.Group();
  desk.position.set(1.32, 0, -2.16);
  room.add(desk);

  desk.add(box(2.72, 0.06, 0.86, mat.desk, 0, 0.75, 0));
  desk.add(box(2.72, 0.014, 0.02, mat.dark, 0, 0.716, 0.43));
  [[-1.27, 0.36], [1.27, 0.36], [-1.27, -0.36], [1.27, -0.36]].forEach(([x, z]) => {
    desk.add(box(0.05, 0.75, 0.05, mat.metal, x, 0.375, z));
  });
  desk.add(box(2.5, 0.03, 0.03, mat.metal, 0, 0.14, 0.33));

  const deskPad = flat(1.5, 0.56, new THREE.MeshStandardMaterial({ color: 0x080c10, roughness: 0.96 }), 0.02, 0.782, 0.04);
  deskPad.rotation.x = -Math.PI / 2;
  desk.add(deskPad);

  /* ---------- monitors ---------- */

  function monitor(width, height, texture, x, y, z, rotY) {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.rotation.y = rotY || 0;

    group.add(box(width + 0.03, height + 0.03, 0.022, mat.dark, 0, 0, 0));
    const screenMat = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false });
    group.add(flat(width, height, screenMat, 0, 0, 0.0125));

    group.add(flat(width, height * 0.45, new THREE.MeshBasicMaterial({
      color: 0x7fffd0,
      transparent: true,
      opacity: 0.035,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    }), 0, height * 0.2, 0.014));

    group.add(box(0.05, 0.19, 0.05, mat.metal, 0, -height / 2 - 0.105, -0.02));
    group.add(box(0.3, 0.016, 0.17, mat.metal, 0, -height / 2 - 0.205, 0.03));
    return group;
  }

  desk.add(monitor(0.66, 0.372, mainScreen.tex, 0.06, 1.145, -0.16, 0));
  desk.add(monitor(0.5, 0.282, netScreen.tex, -0.83, 1.09, -0.13, 0.44));

  // webcam perched on the main monitor
  desk.add(box(0.08, 0.03, 0.03, mat.dark, 0.06, 1.35, -0.12));
  addLED(1.32 + 0.06 + 0.032, 1.352, -2.16 - 0.1, 0x5cffb1, 'steady', 1, 0, 1);

  /* ---------- laptop ---------- */

  const laptop = new THREE.Group();
  laptop.position.set(1.06, 0.78, -0.02);
  laptop.rotation.y = -0.28;
  desk.add(laptop);

  laptop.add(box(0.36, 0.014, 0.25, mat.metal, 0, 0.007, 0));
  const lid = new THREE.Group();
  lid.position.set(0, 0.012, -0.125);
  lid.rotation.x = -0.28;
  laptop.add(lid);
  lid.add(box(0.36, 0.24, 0.012, mat.dark, 0, 0.12, 0));
  lid.add(flat(0.33, 0.208, new THREE.MeshBasicMaterial({ map: lapScreen.tex, toneMapped: false }), 0, 0.12, 0.0075));

  /* ---------- keyboard, mouse, mug, notes ---------- */

  function keyboardTexture() {
    const { cv, ctx } = makeCanvas(512, 192);
    ctx.fillStyle = '#0a0f14';
    ctx.fillRect(0, 0, cv.width, cv.height);
    const cols = 15;
    const rows = 5;
    const pad = 8;
    const cw = (cv.width - pad * (cols + 1)) / cols;
    const ch = (cv.height - pad * (rows + 1)) / rows;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        ctx.fillStyle = r === 0 ? 'rgba(60,92,84,0.55)' : 'rgba(38,52,58,0.75)';
        ctx.fillRect(pad + c * (cw + pad), pad + r * (ch + pad), cw, ch);
        ctx.fillStyle = 'rgba(120,255,200,0.16)';
        ctx.fillRect(pad + c * (cw + pad), pad + r * (ch + pad), cw, 2);
      }
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const keys = flat(0.44, 0.155, new THREE.MeshStandardMaterial({
    map: keyboardTexture(),
    roughness: 0.78,
    metalness: 0.15,
    emissive: 0x0b1a16,
    emissiveIntensity: 0.6
  }), 0.02, 0.785, 0.16);
  keys.rotation.x = -Math.PI / 2;
  desk.add(keys);
  desk.add(box(0.46, 0.012, 0.17, mat.dark, 0.02, 0.78, 0.16));

  const mouse = mesh(new THREE.SphereGeometry(0.035, 14, 10), mat.dark, 0.34, 0.8, 0.18);
  mouse.scale.set(1, 0.62, 1.4);
  desk.add(mouse);

  const mug = new THREE.Group();
  mug.position.set(-0.5, 0.79, 0.18);
  desk.add(mug);
  mug.add(mesh(new THREE.CylinderGeometry(0.045, 0.038, 0.1, 16), mat.soft, 0, 0.05, 0));
  const handle = mesh(new THREE.TorusGeometry(0.03, 0.009, 8, 14), mat.soft, 0.048, 0.055, 0);
  handle.rotation.y = Math.PI / 2;
  mug.add(handle);
  mug.add(mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.005, 16), new THREE.MeshStandardMaterial({
    color: 0x2a1a10,
    roughness: 0.5,
    emissive: 0x120700,
    emissiveIntensity: 0.6
  }), 0, 0.098, 0));

  // paper scraps
  [[-0.2, 0.24, 0.12], [0.62, 0.2, -0.12]].forEach(([x, y, rot]) => {
    const paper = flat(0.16, 0.11, new THREE.MeshStandardMaterial({ color: 0x1b2229, roughness: 0.95 }), x, 0.784, 0.26);
    paper.rotation.x = -Math.PI / 2;
    paper.rotation.z = rot;
    desk.add(paper);
  });

  /* ---------- desk lamp ---------- */

  const lamp = new THREE.Group();
  lamp.position.set(-1.15, 0.78, -0.2);
  desk.add(lamp);
  lamp.add(mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.02, 18), mat.metal, 0, 0.01, 0));
  lamp.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 8), mat.metal, 0, 0.22, 0));
  const arm = mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.34, 8), mat.metal, 0.12, 0.44, 0.05);
  arm.rotation.z = -0.95;
  lamp.add(arm);
  const shade = mesh(new THREE.ConeGeometry(0.09, 0.13, 18, 1, true), mat.dark, 0.26, 0.5, 0.11);
  shade.rotation.x = Math.PI;
  lamp.add(shade);
  lamp.add(mesh(new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd8a0, toneMapped: false }), 0.26, 0.44, 0.11));
  lamp.add(sprite(amberGlow, 0.85, 0.26, 0.44, 0.11, 0.55));

  /* ---------- tower under the desk ---------- */

  const tower = new THREE.Group();
  tower.position.set(1.02, 0, -0.46);
  desk.add(tower);
  tower.add(box(0.2, 0.44, 0.44, mat.dark, 0, 0.22, 0));
  tower.add(box(0.01, 0.3, 0.3, new THREE.MeshStandardMaterial({
    color: 0x0c2621,
    roughness: 0.24,
    metalness: 0.1,
    emissive: 0x0a2b22,
    emissiveIntensity: 0.35
  }), -0.105, 0.24, 0));
  tower.add(box(0.16, 0.02, 0.28, mat.metal, 0, 0.45, 0));
  addLED(1.32 + 1.02 - 0.05, 0.4, -2.16 - 0.46 + 0.225, MINT, 'blink', 0.9, 0.2, 0.5);
  addLED(1.32 + 1.02, 0.4, -2.16 - 0.46 + 0.225, AMBER, 'flicker', 8, 0.6, 0.7);
  tower.add(sprite(mintGlow, 0.55, -0.12, 0.26, 0.05, 0.22));

  /* ---------- router on the desk (the one feeding the room) ---------- */

  const deskRouter = new THREE.Group();
  deskRouter.position.set(1.16, 0.79, -0.34);
  desk.add(deskRouter);
  deskRouter.add(box(0.24, 0.05, 0.16, mat.dark, 0, 0.025, 0));
  for (let i = 0; i < 3; i += 1) {
    addLED(1.32 + 1.16 - 0.06 + i * 0.06, 0.795, -2.16 - 0.34 + 0.082, [MINT, AMBER, CYAN][i], 'blink', 1.6 + i, i * 0.7, 0.5);
  }
  desk.add(sprite(mintGlow, 0.5, 1.32 + 1.16, 0.86, -2.16 - 0.34, 0.22));

  /* ============================================================
     Chair
     ============================================================ */

  const chair = new THREE.Group();
  chair.position.set(0.98, 0, -0.78);
  chair.rotation.y = -1.15;
  room.add(chair);

  chair.add(box(0.5, 0.07, 0.48, mat.soft, 0, 0.45, 0));
  chair.add(box(0.48, 0.05, 0.46, mat.dark, 0, 0.415, 0));
  const backRest = box(0.44, 0.5, 0.07, mat.soft, 0, 0.71, 0.22);
  backRest.rotation.x = -0.12;
  chair.add(backRest);
  chair.add(box(0.09, 0.2, 0.06, mat.metal, 0, 0.55, 0.24));
  chair.add(mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.36, 12), mat.metal, 0, 0.26, 0));
  for (let i = 0; i < 5; i += 1) {
    const leg = box(0.34, 0.03, 0.05, mat.dark, 0.16, 0.055, 0);
    leg.rotation.y = (i / 5) * Math.PI * 2;
    leg.position.set(Math.cos(leg.rotation.y) * 0.16, 0.055, Math.sin(leg.rotation.y) * 0.16);
    chair.add(leg);
    const caster = mesh(new THREE.SphereGeometry(0.032, 8, 6), mat.dark, Math.cos(leg.rotation.y) * 0.32, 0.032, Math.sin(leg.rotation.y) * 0.32);
    chair.add(caster);
  }

  /* ============================================================
     Wall props
     ============================================================ */

  function posterTexture() {
    const { cv, ctx } = makeCanvas(512, 720);
    ctx.fillStyle = '#080d11';
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.strokeStyle = 'rgba(92,255,177,0.55)';
    ctx.lineWidth = 3;
    ctx.strokeRect(26, 26, cv.width - 52, cv.height - 52);

    ctx.strokeStyle = 'rgba(92,255,177,0.35)';
    ctx.lineWidth = 2;
    const nodes = [[140, 220], [300, 160], [380, 320], [220, 430], [110, 380], [330, 520]];
    nodes.forEach((a, i) => {
      nodes.slice(i + 1).forEach((b) => {
        if ((i + b[0]) % 3 === 0) return;
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
        ctx.stroke();
      });
    });
    nodes.forEach(([x, y]) => {
      ctx.beginPath();
      ctx.arc(x, y, 9, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(92,255,177,0.8)';
      ctx.fill();
    });

    ctx.fillStyle = 'rgba(220,255,240,0.9)';
    ctx.font = '700 52px "Exo 2", system-ui, sans-serif';
    ctx.fillText('TRUST', 60, 96);
    ctx.fillText('NOTHING', 60, 152);
    ctx.fillStyle = 'rgba(92,255,177,0.65)';
    ctx.font = '20px "Share Tech Mono", ui-monospace, monospace';
    ctx.fillText('verify\\  then\\  believe', 62, 620);
    ctx.fillText('pran0x.dev', 62, 654);

    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  room.add(flat(0.62, 0.87, new THREE.MeshStandardMaterial({ map: posterTexture(), roughness: 0.92 }), -1.92, 1.72, -2.985));

  function skylineTexture() {
    const { cv, ctx } = makeCanvas(512, 320);
    const sky = ctx.createLinearGradient(0, 0, 0, cv.height);
    sky.addColorStop(0, '#050d18');
    sky.addColorStop(0.45, '#0b1c2c');
    sky.addColorStop(1, '#123043');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, cv.width, cv.height);

    for (let i = 0; i < 26; i += 1) {
      const w = 18 + Math.random() * 34;
      const h = 60 + Math.random() * 170;
      const x = Math.random() * (cv.width - w);
      ctx.fillStyle = 'rgba(6,14,22,0.95)';
      ctx.fillRect(x, cv.height - h, w, h);
      for (let wy = cv.height - h + 8; wy < cv.height - 8; wy += 12) {
        for (let wx = x + 5; wx < x + w - 5; wx += 9) {
          if (Math.random() > 0.62) {
            ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,205,130,0.5)' : 'rgba(140,220,255,0.4)';
            ctx.fillRect(wx, wy, 3, 4);
          }
        }
      }
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const windowFrame = new THREE.Group();
  windowFrame.position.set(2.28, 1.98, -2.99);
  room.add(windowFrame);
  windowFrame.add(box(1.06, 0.76, 0.05, mat.dark, 0, 0, 0.02));
  windowFrame.add(flat(0.98, 0.68, new THREE.MeshBasicMaterial({ map: skylineTexture(), color: 0x71879b, toneMapped: false }), 0, 0, 0.046));
  for (let i = 0; i < 6; i += 1) {
    windowFrame.add(box(1.0, 0.028, 0.012, mat.dark, 0, 0.29 - i * 0.1, 0.055));
  }
  windowFrame.add(box(1.04, 0.03, 0.03, mat.metal, 0, 0.4, 0.03));
  windowFrame.add(sprite(mintGlow, 1.8, 0, 0, 0.2, 0.18));

  // shelf with books and a stubborn little plant
  const shelf = new THREE.Group();
  shelf.position.set(-0.72, 2.06, -2.82);
  room.add(shelf);
  shelf.add(box(1.0, 0.03, 0.2, mat.desk, 0, 0, 0));
  const bookColors = [0x1a2b2a, 0x241d1a, 0x1b2432, 0x2a1d24];
  bookColors.forEach((color, i) => {
    shelf.add(box(0.05, 0.17 + i * 0.012, 0.14, new THREE.MeshStandardMaterial({ color, roughness: 0.9 }), -0.32 + i * 0.065, 0.09, 0));
  });
  // a couple of drives and a label maker instead of a plant — this is a workbench
  shelf.add(box(0.16, 0.05, 0.11, mat.metal, 0.26, 0.03, 0.01));
  shelf.add(box(0.16, 0.05, 0.11, mat.metal, 0.26, 0.09, 0.01));
  addLED(-0.72 + 0.31, 2.11, -2.82 + 0.06, CYAN, 'flicker', 5, 0.4, 0.6);

  // LED strips: one along the desk wall, one behind the rack
  const stripMat = new THREE.MeshBasicMaterial({ color: 0x5cffb1, toneMapped: false });
  room.add(box(2.4, 0.016, 0.016, stripMat, 1.3, 2.28, -2.97));
  room.add(box(2.4, 0.05, 0.02, new THREE.MeshBasicMaterial({ color: 0x0d2b22, toneMapped: false }), 1.3, 2.3, -2.985));
  room.add(box(0.9, 0.014, 0.014, new THREE.MeshBasicMaterial({ color: 0x8f7bff, toneMapped: false }), -1.7, 2.3, -2.97));

  // patch panel / wall keystone box behind the rack
  room.add(box(0.3, 0.2, 0.06, mat.metal, -1.55, 1.5, -2.95));
  addLED(-1.55 - 0.08, 1.55, -2.92, MINT, 'blink', 0.8, 0.3, 0.5);
  addLED(-1.55 - 0.02, 1.55, -2.92, AMBER, 'flicker', 4, 0.9, 0.6);

  /* ============================================================
     Left wall: appreciation tokens and the Hall of Fame bookcase

     Both are built in wall space (local +x runs along the wall,
     local +z points into the room) so the scroll tour can frame them.
     ============================================================ */

  function smooth01(value) {
    const t = THREE.MathUtils.clamp(value, 0, 1);
    return t * t * (3 - 2 * t);
  }

  const logoLoader = new THREE.TextureLoader();
  const logoMap = (file) => {
    const texture = logoLoader.load(`./assets/img/hof/${file}`);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  };

  function labelTexture(text, color) {
    const { cv, ctx } = makeCanvas(1024, 128);
    ctx.fillStyle = '#070d10';
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.strokeStyle = 'rgba(92,255,177,0.3)';
    ctx.lineWidth = 3;
    ctx.strokeRect(5, 5, cv.width - 10, cv.height - 10);
    ctx.fillStyle = color;
    ctx.font = '42px "Share Tech Mono", ui-monospace, monospace';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 34, cv.height / 2 + 2);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  /* ---------- tokens: coins on cords + two framed marks ---------- */

  const tokenWall = new THREE.Group();
  tokenWall.position.set(-4.16, -0.2, -1.35);
  tokenWall.rotation.y = Math.PI / 2;
  room.add(tokenWall);

  tokenWall.add(box(2.0, 1.2, 0.035, new THREE.MeshStandardMaterial({ color: 0x090f12, roughness: 0.88, metalness: 0.1 }), 0, 1.75, 0.02));
  tokenWall.add(box(2.04, 0.025, 0.055, mat.metal, 0, 2.35, 0.03));
  tokenWall.add(box(2.04, 0.025, 0.055, mat.metal, 0, 1.15, 0.03));

  // There is no environment map in the room, so a fully metallic coin reads as
  // black. Keep enough roughness and self-light for it to look like brass.
  const coinGold = new THREE.MeshStandardMaterial({ color: 0xe8c88f, roughness: 0.44, metalness: 0.7, emissive: 0x8a6524, emissiveIntensity: 1.1 });
  const coinFace = new THREE.MeshStandardMaterial({ color: 0x0c1614, roughness: 0.45, metalness: 0.55, emissive: 0x1a6a52, emissiveIntensity: 1.1 });
  const cordMat = new THREE.MeshStandardMaterial({ color: 0x11191d, roughness: 0.92 });

  [[-0.78, 1.99, 0.072], [-0.44, 2.05, 0.066], [-0.1, 1.97, 0.074], [0.24, 2.06, 0.068], [0.56, 1.98, 0.07]].forEach(([x, y, r]) => {
    const coin = mesh(new THREE.CylinderGeometry(r, r, 0.016, 22), coinGold, x, y, 0.07);
    coin.rotation.x = Math.PI / 2;
    tokenWall.add(coin);

    const face = mesh(new THREE.CylinderGeometry(r * 0.45, r * 0.45, 0.02, 18), coinFace, x, y, 0.074);
    face.rotation.x = Math.PI / 2;
    tokenWall.add(face);

    const cordLength = 2.33 - (y + r);
    tokenWall.add(mesh(new THREE.CylinderGeometry(0.0032, 0.0032, cordLength, 5), cordMat, x, y + r + cordLength / 2, 0.065));
  });

  [['etoro.jpg', -0.5], ['settleco.jpg', 0.5]].forEach(([file, x]) => {
    tokenWall.add(box(0.36, 0.36, 0.03, mat.metal, x, 1.67, 0.035));
    tokenWall.add(flat(0.3, 0.3, new THREE.MeshBasicMaterial({ map: logoMap(file), toneMapped: false }), x, 1.67, 0.052));
  });

  tokenWall.add(flat(1.5, 0.19, new THREE.MeshBasicMaterial({
    map: labelTexture('APPROVED // COORDINATED DISCLOSURE', 'rgba(150,255,205,0.85)'),
    toneMapped: false
  }), 0, 1.27, 0.042));

  tokenWall.add(sprite(amberGlow, 1.5, 0, 1.8, 0.14, 0.24));

  /* ---------- Hall of Fame bookcase ---------- */

  const hofShelf = new THREE.Group();
  hofShelf.position.set(-4.02, 0, 1.3);
  hofShelf.rotation.y = Math.PI / 2;
  room.add(hofShelf);

  const wood = new THREE.MeshStandardMaterial({ color: 0x17100c, roughness: 0.58, metalness: 0.14 });
  const shelfW = 1.34;
  const shelfD = 0.34;
  const shelfH = 2.0;

  hofShelf.add(box(shelfW, shelfH, 0.03, wood, 0, shelfH / 2, -shelfD / 2));
  hofShelf.add(box(0.045, shelfH, shelfD, wood, -shelfW / 2, shelfH / 2, 0));
  hofShelf.add(box(0.045, shelfH, shelfD, wood, shelfW / 2, shelfH / 2, 0));
  hofShelf.add(box(shelfW, 0.045, shelfD, wood, 0, shelfH, 0));
  hofShelf.add(box(shelfW, 0.06, shelfD, wood, 0, 0.03, 0));
  [0.64, 1.18, 1.7].forEach((y) => hofShelf.add(box(shelfW - 0.09, 0.035, shelfD - 0.02, wood, 0, y, 0.01)));

  const spineColors = [0x1b2a27, 0x261e19, 0x1a2431, 0x2b1d25, 0x14262b, 0x22201b, 0x1d2b22];
  let bookSeed = 7;
  const bookRand = () => {
    bookSeed = (bookSeed * 9301 + 49297) % 233280;
    return bookSeed / 233280;
  };

  function bookRow(baseY, startX, endX, maxH) {
    let x = startX;
    let i = 0;
    while (x < endX) {
      const w = 0.028 + bookRand() * 0.042;
      const h = maxH * (0.7 + bookRand() * 0.3);
      if (x + w > endX) break;
      hofShelf.add(box(w, h, 0.2 + bookRand() * 0.05, new THREE.MeshStandardMaterial({
        color: spineColors[i % spineColors.length],
        roughness: 0.86,
        metalness: 0.06
      }), x + w / 2, baseY + h / 2, 0.02));
      x += w + 0.004;
      i += 1;
    }
  }

  bookRow(0.06, -0.6, 0.6, 0.32);
  bookRow(0.6575, -0.6, 0.62, 0.4);
  bookRow(1.1975, -0.6, 0.6, 0.38);

  // The two disclosures get the top shelf, covers facing the room.
  [['etoro.jpg', -0.32, 'ETORO'], ['settleco.jpg', 0.32, 'SETTLECO']].forEach(([file, x, name]) => {
    hofShelf.add(box(0.25, 0.27, 0.025, mat.metal, x, 1.87, 0.02));
    hofShelf.add(flat(0.2, 0.2, new THREE.MeshBasicMaterial({ map: logoMap(file), toneMapped: false }), x, 1.9, 0.037));
    hofShelf.add(flat(0.2, 0.032, new THREE.MeshBasicMaterial({
      map: labelTexture(name, 'rgba(150,255,205,0.9)'),
      toneMapped: false
    }), x, 1.775, 0.037));
  });

  hofShelf.add(box(shelfW - 0.22, 0.008, 0.008, new THREE.MeshBasicMaterial({ color: 0x5cffb1, toneMapped: false }), 0, 1.7, shelfD / 2 - 0.05));

  if (!narrow) {
    const tokenLight = new THREE.PointLight(0xa8ffd8, 11, 3.6, 2);
    tokenLight.position.set(-3.5, 2.05, -1.35);
    scene.add(tokenLight);

    const shelfLight = new THREE.PointLight(0xffc98a, 13, 3.8, 2);
    shelfLight.position.set(-3.5, 1.85, 1.3);
    scene.add(shelfLight);
  }

  /* ============================================================
     Drone: arrives through the window, then hovers by the desk
     ============================================================ */

  const drone = new THREE.Group();
  room.add(drone);

  const droneRest = new THREE.Vector3(0.3, 1.58, -1.28);
  const droneStart = new THREE.Vector3(2.28, 2.0, -3.34);
  const droneWindow = new THREE.Vector3(2.28, 1.96, -2.8);
  drone.position.copy(droneStart);

  const droneShell = new THREE.MeshStandardMaterial({ color: 0x12191d, roughness: 0.42, metalness: 0.55 });
  drone.add(box(0.15, 0.045, 0.11, droneShell, 0, 0, 0));
  drone.add(box(0.1, 0.022, 0.075, mat.metal, 0, 0.032, 0));
  drone.add(mesh(new THREE.SphereGeometry(0.048, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x16232a, roughness: 0.24, metalness: 0.4 }), 0, 0.03, -0.005));
  drone.add(mesh(new THREE.SphereGeometry(0.024, 10, 8), mat.metal, 0, -0.036, 0.058));
  drone.add(mesh(new THREE.SphereGeometry(0.01, 8, 6), new THREE.MeshBasicMaterial({ color: 0x9effd2, toneMapped: false }), 0, -0.036, 0.08));
  drone.add(sprite(mintGlow, 0.58, 0, -0.04, 0.1, 0.7));

  if (!narrow) {
    const droneLight = new THREE.PointLight(0x8effd0, 3.2, 2.4, 2);
    droneLight.position.set(0, -0.05, 0.04);
    drone.add(droneLight);
  }

  const rotors = [];
  [[0.135, 0.135], [0.135, -0.135], [-0.135, 0.135], [-0.135, -0.135]].forEach(([x, z], index) => {
    const arm = box(0.17, 0.014, 0.02, mat.dark, x * 0.5, 0, z * 0.5);
    arm.rotation.y = Math.atan2(-z, x);
    drone.add(arm);

    drone.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.03, 8), mat.metal, x, 0.012, z));

    const rotor = new THREE.Group();
    rotor.position.set(x, 0.03, z);
    rotor.add(mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.003, 16), new THREE.MeshStandardMaterial({
      color: 0x0c1418,
      roughness: 0.6,
      metalness: 0.3,
      transparent: true,
      opacity: 0.26
    }), 0, 0, 0));
    rotor.add(box(0.115, 0.003, 0.014, mat.dark, 0, 0.004, 0));
    drone.add(rotor);
    rotors.push(rotor);

    drone.add(mesh(new THREE.SphereGeometry(0.008, 6, 5), new THREE.MeshBasicMaterial({
      color: index % 2 ? 0xff5f6d : 0x5cffb1,
      toneMapped: false
    }), x, 0.02, z));
  });

  /* ============================================================
     Cables
     ============================================================ */

  function cable(points, radius, color) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    const geometry = new THREE.TubeGeometry(curve, 26, radius, 4, false);
    const tube = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.1 }));
    room.add(tube);
    return tube;
  }

  cable([[-0.72, 1.92, -2.7], [-0.72, 1.6, -2.92], [0.2, 1.2, -2.93], [1.2, 1.15, -2.9], [1.34, 1.2, -2.62]], 0.011, 0x0a1014);
  cable([[-1.55, 1.5, -2.9], [-1.4, 1.0, -2.86], [-1.05, 0.5, -2.8], [-0.72, 0.15, -2.62]], 0.01, 0x0c1216);
  cable([[-0.72, 0.04, -2.32], [-0.2, 0.025, -2.05], [0.9, 0.025, -1.95], [1.9, 0.03, -1.86], [2.3, 0.06, -2.0]], 0.012, 0x080d11);
  cable([[1.32, 1.16, -2.0], [1.5, 0.95, -2.25], [1.7, 0.6, -2.4], [2.2, 0.35, -2.25]], 0.009, 0x0a1014);
  cable([[1.32, 1.05, -2.02], [1.0, 0.85, -2.3], [0.6, 0.75, -2.45], [0.2, 0.72, -2.5]], 0.008, 0x0a1014);

  /* ============================================================
     LEDs: one instanced mesh for the whole room
     ============================================================ */

  const ledGeometry = new THREE.BoxGeometry(0.015, 0.015, 0.009);
  const ledMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const ledMesh = new THREE.InstancedMesh(ledGeometry, ledMaterial, ledSpecs.length);
  ledMesh.frustumCulled = false;
  const ledDummy = new THREE.Object3D();
  const ledColor = new THREE.Color();

  ledSpecs.forEach((spec, i) => {
    ledDummy.position.set(spec.x, spec.y, spec.z);
    ledDummy.updateMatrix();
    ledMesh.setMatrixAt(i, ledDummy.matrix);
    ledColor.setHex(spec.color);
    ledMesh.setColorAt(i, ledColor);
  });
  ledMesh.instanceMatrix.needsUpdate = true;
  room.add(ledMesh);

  function updateLEDs(t) {
    for (let i = 0; i < ledSpecs.length; i += 1) {
      const led = ledSpecs[i];
      let level;
      if (led.mode === 'steady') {
        level = 1;
      } else if (led.mode === 'blink') {
        const phase = (t * led.speed + led.phase) % 1;
        level = phase < (led.duty || 0.5) ? 1 : 0.08;
      } else {
        const noise = Math.sin(t * led.speed + led.phase) * Math.sin(t * led.speed * 0.37 + led.phase * 2.1);
        level = 0.25 + 0.75 * Math.abs(noise);
      }
      ledColor.setHex(led.color).multiplyScalar(level);
      ledMesh.setColorAt(i, ledColor);
    }
    if (ledMesh.instanceColor) ledMesh.instanceColor.needsUpdate = true;
  }
  updateLEDs(0);

  /* ============================================================
     Lighting
     ============================================================ */

  scene.add(new THREE.HemisphereLight(0x1a2b38, 0x04070a, 1.1));
  scene.add(new THREE.AmbientLight(0x0c1620, 1.2));

  const screenLight = new THREE.PointLight(0x66ffc0, 11, 3.25, 2);
  screenLight.position.set(1.42, 1.2, -1.62);
  scene.add(screenLight);

  const lampLight = new THREE.PointLight(0xffb15c, 9, 3.4, 2);
  lampLight.position.set(0.24, 1.26, -2.38);
  scene.add(lampLight);

  const rackLight = new THREE.PointLight(0x8f7bff, 3.4, 3.0, 2);
  rackLight.position.set(-0.72, 1.4, -2.2);
  scene.add(rackLight);

  // Two extra lights sell the room on desktop; on phones they cost fragments
  // for very little gained, so the phone path runs on three.
  if (!narrow) {
    const windowLight = new THREE.PointLight(0x59a8ff, 3.4, 3.6, 2);
    windowLight.position.set(2.3, 1.95, -2.5);
    scene.add(windowLight);

    const stripLight = new THREE.PointLight(0x5cffb1, 3, 5.0, 2);
    stripLight.position.set(1.2, 2.2, -2.6);
    scene.add(stripLight);
  }

  /* ============================================================
     Camera framing
     ============================================================ */

  const SUBJECT = new THREE.Vector3(1.05, 1.02, -2.2);
  const heroPos = new THREE.Vector3();
  const heroLook = new THREE.Vector3();
  const targetPos = new THREE.Vector3();
  const targetLook = new THREE.Vector3();
  const camLook = new THREE.Vector3();

  // Stops two and three sit still in room space, framed right of the copy.
  const tokensSubject = new THREE.Vector3(-4.16, 1.56, -1.35);
  const shelfSubject = new THREE.Vector3(-4.02, 1.04, 1.3);
  const tokensCam = new THREE.Vector3(-1.55, 1.76, 0.55);
  const shelfCam = new THREE.Vector3(-0.9, 1.54, 2.75);
  const tokensPos = new THREE.Vector3();
  const tokensLook = new THREE.Vector3();
  const shelfPos = new THREE.Vector3();
  const shelfLook = new THREE.Vector3();

  // Aim so the subject lands at `screenX` of the frame instead of dead centre:
  // the copy owns the left half, the room keeps the right.
  function framedLook(cam, subject, screenX) {
    const direction = subject.clone().sub(cam).normalize();
    const right = new THREE.Vector3().crossVectors(direction, new THREE.Vector3(0, 1, 0)).normalize();
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect;
    const distance = subject.distanceTo(cam);
    const offset = (screenX - 0.5) * 2 * tanHalf * distance;
    return subject.clone().addScaledVector(right, -offset);
  }

  // Arrival: hold on the window while the drone comes through it.
  const introPos = new THREE.Vector3(1.62, 1.99, 0.95);
  const introLook = new THREE.Vector3(2.3, 1.95, -2.99);

  const pointer = { x: 0, y: 0 };
  const smoothPointer = { x: 0, y: 0 };
  let scrollValue = 0;
  let lastOpacity = -1;
  let baseOpacity = 1;
  let heroSpan = window.innerHeight;
  let running = false;
  let armed = false;

  const anchor = { profile: 2400, hof: 3200, cap: 4000 };
  let tour = false;
  let p1 = 0;
  let p2 = 0;
  let fade = 1;
  let scrim = 0;
  let intro = reduceMotion ? 1 : 0;
  let introStart = 0;
  let introFrozen = false;
  const INTRO_TIME = 3.4;

  function measureLayout() {
    const vh = window.innerHeight;
    const hero = document.querySelector('.hero');
    heroSpan = hero ? hero.offsetHeight : vh;

    const top = (selector) => {
      const el = document.querySelector(selector);
      return el ? el.getBoundingClientRect().top + window.scrollY : 0;
    };

    anchor.profile = Math.max(top('#profile') - vh * 0.45, heroSpan * 0.6);
    anchor.hof = Math.max(top('#hof') - vh * 0.45, anchor.profile + vh * 0.5);
    anchor.cap = Math.max(top('#capabilities') - vh * 0.4, anchor.hof + vh * 0.5);
  }

  function frameCamera() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const aspect = width / height;

    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.setSize(width, height, false);
    measureLayout();

    // On a phone the room sits directly under the copy, so it becomes
    // atmosphere rather than the subject; the tour needs room beside the text.
    baseOpacity = width <= 700 ? 0.62 : 1;
    tour = width > 1024 && !reduceMotion;

    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const distance = aspect >= 1.15
      ? 2.62 / (tanV * aspect)
      : 1.72 / tanV;
    const dist = Math.max(distance, 2.9);

    // Aim left of the desk so the working corner sits right of the headline.
    const bias = width > 1180 ? 1.05 : width > 860 ? 0.42 : width > 640 ? 0.28 : 0.12;

    heroPos.set(SUBJECT.x - 0.75, 1.38, SUBJECT.z + dist);
    heroLook.set(SUBJECT.x - bias, aspect < 1.0 ? 1.16 : 0.97, SUBJECT.z + 0.25);

    tokensPos.copy(tokensCam);
    tokensLook.copy(framedLook(tokensCam, tokensSubject, 0.74));
    shelfPos.copy(shelfCam);
    shelfLook.copy(framedLook(shelfCam, shelfSubject, 0.72));

    targetPos.copy(heroPos);
    targetLook.copy(heroLook);
    camLook.copy(heroLook);
    camera.position.copy(heroPos);
    camera.lookAt(heroLook);

    readScroll();
  }

  frameCamera();
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      frameCamera();
      feeds.forEach((feed) => feed.step(0.016));
    }).catch(() => {});
  }

  if (!reduceMotion && window.matchMedia('(pointer: fine)').matches) {
    window.addEventListener('pointermove', (event) => {
      pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
      pointer.y = (event.clientY / window.innerHeight) * 2 - 1;
    }, { passive: true });
  }

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(frameCamera, 120);
  });

  // Opacity is applied here as well as in the frame, because once the room is
  // off-screen the loop stops: without this the canvas would freeze at full
  // strength over the sections below.
  function applyOpacity() {
    const opacity = baseOpacity * fade;
    if (Math.abs(opacity - lastOpacity) > 0.01) {
      canvas.style.opacity = String(opacity);
      lastOpacity = opacity;
    }
  }

  // Scroll position → where the camera should be and how far the room should
  // read through the page. Three stops: desk, token wall, bookcase.
  function updateTargets() {
    const y = window.scrollY;

    if (!tour) {
      targetPos.copy(heroPos);
      targetLook.copy(heroLook);
      p1 = 0;
      p2 = 0;
      return;
    }

    const start = heroSpan * 0.4;
    p1 = smooth01((y - start) / Math.max(1, anchor.profile - start));
    p2 = smooth01((y - anchor.profile) / Math.max(1, anchor.hof - anchor.profile));

    targetPos.copy(heroPos).lerp(tokensPos, p1).lerp(shelfPos, p2);
    targetLook.copy(heroLook).lerp(tokensLook, p1).lerp(shelfLook, p2);
  }

  function readScroll() {
    const y = window.scrollY;
    updateTargets();

    if (tour) {
      // the room stays behind the tour, then leaves before the next section
      const fadeFrom = anchor.hof + window.innerHeight * 0.2;
      const fadeTo = Math.max(anchor.cap, fadeFrom + 200);
      fade = 1 - smooth01((y - fadeFrom) / (fadeTo - fadeFrom));
      scrim = Math.min(1, p1 * 1.25) * fade;
    } else {
      const span = Math.max(heroSpan, 1);
      scrollValue = THREE.MathUtils.clamp(y / span, 0, 1);
      fade = THREE.MathUtils.clamp(1 - scrollValue * 1.1, 0, 1);
      scrim = 0;
    }

    applyOpacity();
    document.documentElement.style.setProperty('--scrim', scrim.toFixed(3));
    document.documentElement.classList.toggle('touring', tour && scrim > 0.3);

    if (!armed) return;
    const done = tour ? y > anchor.cap + 8 : scrollValue >= 1;
    if (done) stopLoop();
    else startLoop();
  }
  readScroll();
  window.addEventListener('scroll', readScroll, { passive: true });

  /* ============================================================
     Loop
     ============================================================ */

  const clock = new THREE.Clock();
  let frame = 0;
  let time = 0;
  let ledAccum = 0;
  let feedAccum = 0;

  function updateDrone(dt) {
    const spin = intro < 1 ? 52 : 30;
    rotors.forEach((rotor, i) => { rotor.rotation.y += dt * spin * (i % 2 ? 1 : -1); });

    if (intro < 1) {
      if (intro < 0.26) {
        const u = smooth01(intro / 0.26);
        drone.position.lerpVectors(droneStart, droneWindow, u);
        drone.rotation.z = 0.14 * (1 - u);
      } else {
        const u = smooth01((intro - 0.26) / 0.5);
        drone.position.lerpVectors(droneWindow, droneRest, u);
        drone.rotation.z = -Math.sin(u * Math.PI) * 0.16;
        drone.rotation.y = -0.55 * u;
      }
      drone.position.y += Math.sin(time * 9) * 0.003;
      return;
    }

    drone.position.set(
      droneRest.x + Math.sin(time * 0.5) * 0.035,
      droneRest.y + Math.sin(time * 1.2) * 0.022,
      droneRest.z + Math.cos(time * 0.45) * 0.03
    );
    drone.rotation.y = Math.sin(time * 0.35) * 0.24;
    drone.rotation.z = Math.sin(time * 0.7) * 0.02;
  }

  function step(dt) {
    time += dt;

    // Repainting three canvases every frame is wasted work; on phones it is
    // also expensive, so the feeds tick at roughly 12 fps there.
    feedAccum += dt;
    if (!narrow || feedAccum >= 0.08) {
      feeds.forEach((feed) => feed.step(feedAccum));
      feedAccum = 0;
    }

    ledAccum += dt;
    if (ledAccum > 0.05) {
      ledAccum = 0;
      updateLEDs(time);
    }

    if (reduceMotion) {
      announceArrival();
      applyOpacity();
      renderer.render(scene, camera);
      return;
    }

    // keep the pointer drift light — the room should feel occupied, not shaky
    smoothPointer.x += (pointer.x - smoothPointer.x) * 0.05;
    smoothPointer.y += (pointer.y - smoothPointer.y) * 0.05;

    // The arrival plays once. It runs on wall-clock time so a slow device
    // still finishes it in the same few seconds; scrolling ends it early.
    if (intro < 1 && !introFrozen) {
      // Hold the flight until the loader has cleared (or long enough that it
      // clearly never will), so the arrival is never played behind the overlay.
      if (!introStart) {
        if (root.classList.contains('is-ready')) introStart = performance.now() + 700;
        else if (performance.now() > 6500) introStart = performance.now();
      } else if (window.scrollY > 12) {
        intro = 1;
      } else {
        intro = Math.min(1, Math.max(0, (performance.now() - introStart) / 1000 / INTRO_TIME));
      }
    }
    if (intro >= 0.55) announceArrival();

    updateDrone(dt);

    if (intro < 1) {
      // hold on the window while the drone crosses, then follow it to the desk
      const k = smooth01((intro - 0.22) / 0.78);
      camera.position.lerpVectors(introPos, targetPos, k);
      camLook.lerpVectors(introLook, targetLook, k);
    } else {
      const drift = 1 - Math.max(p1, p2) * 0.85;
      camera.position.set(
        targetPos.x + (Math.sin(time * 0.19) * 0.03 + smoothPointer.x * 0.09) * drift,
        targetPos.y + (Math.sin(time * 0.14 + 1.2) * 0.015 - smoothPointer.y * 0.05) * drift,
        targetPos.z
      );
      camLook.copy(targetLook);
    }
    camera.lookAt(camLook);

    applyOpacity();
    renderer.render(scene, camera);
  }

  function startLoop() {
    if (!armed || running || reduceMotion) return;
    running = true;
    clock.getDelta();
    frame = requestAnimationFrame(loop);
  }

  function stopLoop() {
    if (!armed) return;
    running = false;
    if (frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  }

  function loop() {
    if (!running) return;
    frame = requestAnimationFrame(loop);
    if (document.hidden) return;
    step(Math.min(clock.getDelta(), 0.1));
    // with the room faded out there is nothing left to draw: stop drawing
    const done = tour ? window.scrollY > anchor.cap + 8 : scrollValue >= 1;
    if (done) stopLoop();
  }

  // ?debug exposes the scene so it can be inspected or force-rendered
  // in a background tab (where rAF is paused).
  if (new URLSearchParams(window.location.search).has('debug')) {
    window.__pnx = {
      renderer,
      scene,
      camera,
      room,
      feeds,
      step,
      render: () => renderer.render(scene, camera),
      skipIntro: () => { intro = 1; announceArrival(); },
      setIntro: (value) => { intro = value; introFrozen = true; if (value >= 0.55) announceArrival(); },
      state: () => ({
        running,
        armed,
        frame,
        scrollY: window.scrollY,
        frames: renderer.info.render.frame,
        intro,
        tour,
        p1,
        p2,
        fade,
        scrim,
        anchor: { ...anchor },
        camera: camera.position.toArray().map((v) => Math.round(v * 100) / 100),
        drone: drone.position.toArray().map((v) => Math.round(v * 100) / 100)
      })
    };
  }

  if (reduceMotion) {
    step(0);
  } else {
    armed = true;
    startLoop();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopLoop();
    else startLoop();
  });
}
