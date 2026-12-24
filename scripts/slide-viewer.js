(() => {
  const viewer = document.querySelector('.slide-viewer');
  const stage = viewer.querySelector('.slide-stage');
  const image = viewer.querySelector('.slide-image');
  const status = viewer.querySelector('.slide-status');
  const previous = viewer.querySelector('.slide-prev');
  const next = viewer.querySelector('.slide-next');
  let deck, page = 1, total = 0, trigger, oldOverflow, pageOrder = [], sourceTotal = 0;
  document.querySelectorAll('.project[data-deck] a[data-slides]').forEach(link => {
    link.removeAttribute('target');
    link.setAttribute('aria-haspopup', 'dialog');
    if (link.classList.contains('cover-action')) link.textContent = 'Xem slide ⤢';
  });
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let renderId = 0, shownPage = 0, animations = [], ghost;
  const sideButtons = [-1, 1].map(direction => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `slide-side slide-side--${direction < 0 ? 'prev' : 'next'}`;
    button.textContent = direction < 0 ? '←' : '→';
    button.setAttribute('aria-label', direction < 0 ? 'Trang trước' : 'Trang tiếp theo');
    button.title = direction < 0 ? 'Slide trước (←)' : 'Slide tiếp theo (→)';
    button.addEventListener('click', () => step(direction));
    stage.append(button);
    return button;
  });
  function clearAnimation() {
    animations.forEach(animation => animation.cancel());
    animations = [];
    ghost?.remove(); ghost = null;
  }
  const source = n => `assets/slides/${deck}/page-${String(pageOrder[n - 1]).padStart(String(sourceTotal).length, '0')}.jpg`;
  async function render() {
    const id = ++renderId, requestedPage = page;
    clearAnimation();
    stage.setAttribute('aria-busy', 'true');
    status.textContent = 'Đang tải slide…';
    previous.disabled = sideButtons[0].disabled = page === 1;
    next.disabled = sideButtons[1].disabled = page === total;
    const pending = new Image();
    pending.src = source(page);
    try { await pending.decode(); } catch {
      if (id !== renderId || !viewer.open) return;
      stage.setAttribute('aria-busy', 'false');
      status.textContent = 'Chưa tải được slide này. Bạn thử chuyển sang slide khác rồi quay lại nhé.';
      return;
    }
    if (id !== renderId || !viewer.open) return;
    const direction = requestedPage >= shownPage ? 1 : -1;
    const animate = shownPage && !reduced.matches;
    if (animate) {
      ghost = image.cloneNode();
      ghost.removeAttribute('alt');
      ghost.setAttribute('aria-hidden', 'true');
      ghost.classList.add('slide-outgoing');
      stage.insertBefore(ghost, image);
    }
    image.src = pending.src;
    image.style.visibility = 'visible';
    image.alt = `${viewer.querySelector('h2').textContent} — slide ${requestedPage} / ${total}`;
    shownPage = requestedPage;
    viewer.querySelector('.slide-count').textContent = `${requestedPage} / ${total}`;
    stage.setAttribute('aria-busy', 'false');
    status.textContent = '';
    if (animate) {
      const options = { duration: 400, easing: 'cubic-bezier(.22,.61,.36,1)' };
      const outgoing = ghost;
      animations = [
        outgoing.animate([{ opacity: 1, transform: 'translateX(0)' }, { opacity: 0, transform: `translateX(${-direction * 48}px)` }], options),
        image.animate([{ opacity: 0, transform: `translateX(${direction * 48}px)` }, { opacity: 1, transform: 'translateX(0)' }], options)
      ];
      animations[0].onfinish = () => outgoing.remove();
    }
    // Decode adjacent slides ahead of the next navigation.
    [requestedPage - 1, requestedPage + 1].filter(n => n > 0 && n <= total).forEach(n => {
      const preload = new Image(); preload.src = source(n); preload.decode().catch(() => {});
    });
  }
  function step(delta) {
    const target = Math.max(1, Math.min(total, page + delta));
    if (target !== page) { page = target; render(); }
  }
  document.addEventListener('click', event => {
    const link = event.target.closest('.project[data-deck] a[data-slides]');
    if (!link) return;
    event.preventDefault();
    const card = link.closest('.project');
    trigger = link; deck = card.dataset.deck; sourceTotal = Number(card.dataset.pages); page = 1;
    const skipped = new Set((card.dataset.skipPages || '').split(',').map(Number));
    pageOrder = Array.from({ length: sourceTotal }, (_, i) => i + 1).filter(n => !skipped.has(n));
    total = pageOrder.length;
    viewer.querySelector('h2').textContent = card.querySelector('h3').innerText.replace(/\n/g, ' ');
    oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    shownPage = 0;
    image.style.visibility = 'hidden';
    viewer.showModal();
    render();
  });
  previous.addEventListener('click', () => step(-1));
  next.addEventListener('click', () => step(1));
  viewer.querySelector('.slide-close').addEventListener('click', () => viewer.close());
  viewer.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault(); step(event.key === 'ArrowLeft' ? -1 : 1);
    }
  });
  viewer.addEventListener('close', () => {
    ++renderId; clearAnimation(); shownPage = 0;
    document.body.style.overflow = oldOverflow;
    image.removeAttribute('src');
    trigger?.focus({ preventScroll: true });
  });
  let startX, suppressClickUntil = 0;
  stage.addEventListener('click', event => {
    if (event.target.closest('button') || Date.now() < suppressClickUntil) return;
    const rect = stage.getBoundingClientRect();
    step(event.clientX < rect.left + rect.width / 2 ? -1 : 1);
  });
  stage.addEventListener('touchstart', event => { startX = undefined; if (event.touches.length === 1) startX = event.touches[0].clientX; }, { passive: true });
  stage.addEventListener('touchend', event => {
    if (startX !== undefined && Math.abs(event.changedTouches[0].clientX - startX) > 65) {
      suppressClickUntil = Date.now() + 500;
      step(event.changedTouches[0].clientX < startX ? 1 : -1);
    }
    startX = undefined;
  }, { passive: true });
})();
