(() => {
  const PALETTES = {
    'soft-eva':       { label: 'Soft Eva · 12px · Violet',      win: '#1b1c22', side: '#17181e', surf: '#262832', border: '#3c3f4e', acc: '#af5cf7', rad: '12px', cmd: 'eva-theme apply --preset soft-eva --accent violet --radius 12' },
    'crisp-graphite': { label: 'Crisp Graphite · 8px · Blue',   win: '#1c1c1f', side: '#18191c', surf: '#282a2d', border: '#3c4043', acc: '#4285f4', rad: '8px',  cmd: 'eva-theme apply --preset crisp-graphite --accent blue --radius 8' },
    'obsidian-sharp': { label: 'Obsidian Sharp · 5px · Cyan',   win: '#141414', side: '#111113', surf: '#1e2022', border: '#35383d', acc: '#24c1e0', rad: '5px',  cmd: 'eva-theme apply --preset obsidian-sharp --accent cyan --radius 5' },
    'macos-dark':     { label: 'macOS · 20px · Blue',           win: '#1e1e1e', side: '#252527', surf: '#2c2c2e', border: '#424246', acc: '#4285f4', rad: '20px', cmd: 'eva-theme apply --preset macos-dark --accent blue --radius 20' },
    'windows-11':     { label: 'Windows 11 · 8px · Blue',       win: '#202020', side: '#272727', surf: '#2c2c2c', border: '#444444', acc: '#4285f4', rad: '8px',  cmd: 'eva-theme apply --preset windows-11 --accent blue --radius 8' },
  };

  const miniCard = document.getElementById('miniPreview');
  const miniLabel = document.getElementById('miniLabel');
  const miniTerm = miniCard ? miniCard.querySelector('.mini-term') : null;

  document.querySelectorAll('.sw-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = PALETTES[btn.dataset.palette];
      if (!p || !miniCard) return;
      document.querySelectorAll('.sw-btn').forEach((b) => b.classList.toggle('active', b === btn));
      miniCard.style.setProperty('--p-win', p.win);
      miniCard.style.setProperty('--p-side', p.side);
      miniCard.style.setProperty('--p-surf', p.surf);
      miniCard.style.setProperty('--p-border', p.border);
      miniCard.style.setProperty('--p-acc', p.acc);
      miniCard.style.setProperty('--p-rad', p.rad);
      if (miniLabel) miniLabel.textContent = p.label;
      if (miniTerm) miniTerm.textContent = p.cmd;
    });
  });

  // Gallery image fallback & lightbox
  const lightbox = document.getElementById('lightbox');
  const lbImg = document.getElementById('lbImg');
  const lbCaption = document.getElementById('lbCaption');
  const lbClose = document.getElementById('lbClose');

  document.querySelectorAll('.gal-item').forEach((item) => {
    const img = item.querySelector('img');
    const cap = item.querySelector('figcaption');
    if (!img) return;
    img.addEventListener('error', () => item.classList.add('missing'));
    if (img.complete && img.naturalWidth === 0) {
      item.classList.add('missing');
    }
    img.addEventListener('click', () => {
      if (item.classList.contains('missing') || !lightbox || !lbImg) return;
      lbImg.src = img.src;
      lbImg.alt = img.alt;
      if (lbCaption) lbCaption.textContent = cap ? cap.textContent : '';
      lightbox.hidden = false;
    });
  });

  if (lbClose && lightbox) {
    lbClose.addEventListener('click', () => { lightbox.hidden = true; });
    lightbox.addEventListener('click', (e) => {
      if (e.target === lightbox) lightbox.hidden = true;
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') lightbox.hidden = true;
    });
  }

  // Gallery filter tabs
  document.querySelectorAll('.filter-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const filter = btn.dataset.filter;
      document.querySelectorAll('.filter-btn').forEach((b) => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.gal-item').forEach((item) => {
        const show = filter === 'all' || item.dataset.cat === filter;
        item.classList.toggle('is-hidden', !show);
      });
    });
  });

  // Install command switcher + copy
  const INSTALL_CMDS = {
    standard: 'curl -fsSL https://raw.githubusercontent.com/OleksiyM/EvaDesktop/main/install.sh | bash',
    strict: 'curl -fsSL https://raw.githubusercontent.com/OleksiyM/EvaDesktop/main/install.sh | bash -s -- --require-provenance',
  };
  const installCmdEl = document.getElementById('installCmd');
  const copyBtn = document.getElementById('copyInstallBtn');

  document.querySelectorAll('.itab').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cmd = INSTALL_CMDS[btn.dataset.cmd];
      if (!cmd || !installCmdEl) return;
      document.querySelectorAll('.itab').forEach((b) => b.classList.toggle('active', b === btn));
      installCmdEl.textContent = cmd;
    });
  });

  if (copyBtn && installCmdEl) {
    copyBtn.addEventListener('click', async () => {
      const text = installCmdEl.textContent || '';
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      copyBtn.textContent = 'Copied!';
      setTimeout(() => { copyBtn.textContent = 'Copy'; }, 1400);
    });
  }
})();
