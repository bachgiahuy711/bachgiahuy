(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const opening = document.querySelector('.opening');
  const stage = document.querySelector('.opening__stage');
  const photo = document.querySelector('.opening__photo');
  const copy = document.querySelector('.opening__copy');
  const next = document.querySelector('.opening__next');
  const foot = document.querySelector('.opening__foot');
  const clamp = n => Math.max(0, Math.min(1, n));
  let scheduled = false;
  let start = [0, 0, 0, 0];
  function measure() {
    const style = getComputedStyle(opening);
    start = ['top', 'right', 'bottom', 'left'].map(side => parseFloat(style.getPropertyValue(`--photo-${side}`)) || 0);
    update();
  }
  function render() {
    scheduled = false;
    if (reduced.matches) return;
    const p = clamp(-opening.getBoundingClientRect().top / (opening.offsetHeight - innerHeight));
    const ease = p * p * (3 - 2 * p);
    // Từ khung ảnh ban đầu (đặt trong CSS) thu về khung nhỏ bên phải.
    const end = innerWidth < 768 ? [20, 5, 40, 60] : [16, 5, 15, 60];
    photo.style.inset = end.map((to, i) => `${start[i] + ease * (to - start[i])}%`).join(' ');
    photo.style.borderRadius = `${ease * 55}px`;
    photo.style.transform = `scale(${1 + .08 * Math.sin(p * Math.PI)})`;
    copy.style.opacity = 1 - clamp(p * 2.8);
    copy.style.transform = `translateY(${-p * 110}px)`;
    stage.style.setProperty('--dusk', 1 - clamp(p / .5));
    photo.style.setProperty('--veil', 1 - ease);
    next.style.opacity = clamp((p - .36) / .42);
    next.style.transform = `translateY(${(1 - ease) * 50}px)`;
    foot.style.opacity = 1 - clamp(p * 3);
    // Không để liên kết đã ẩn nhận focus.
    foot.inert = p > .34;
  }
  function update() { if (!scheduled) { scheduled = true; requestAnimationFrame(render); } }
  function configure() {
    document.documentElement.classList.toggle('motion', !reduced.matches);
    if (reduced.matches) {
      [stage, photo, copy, next, foot].forEach(el => el.removeAttribute('style'));
      foot.inert = false;
      document.querySelectorAll('.waiting').forEach(el => el.classList.remove('waiting'));
    } else measure();
  }
  configure();
  addEventListener('scroll', update, { passive: true });
  addEventListener('resize', measure, { passive: true });
  reduced.addEventListener('change', configure);
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => { if (entry.isIntersecting) { entry.target.classList.remove('waiting'); observer.unobserve(entry.target); } });
  }, { threshold: .06 });
  if (!reduced.matches) document.querySelectorAll('[data-reveal]').forEach(el => { el.classList.add('waiting'); observer.observe(el); });
  const track = document.getElementById('project-track');
  const controls = document.querySelector('.gallery-controls');
  const previous = document.querySelector('[data-gallery-prev]');
  const forward = document.querySelector('[data-gallery-next]');
  const count = document.querySelector('.gallery-count');
  const cards = Array.from(track.children);
  controls.hidden = false;
  const positions = () => cards.map(card => card.getBoundingClientRect().left - track.getBoundingClientRect().left + track.scrollLeft - (track.clientWidth - card.offsetWidth) / 2);
  cards.forEach((card, i) => {
    const cover = card.querySelector('.project-cover');
    const backdrop = document.createElement('div');
    backdrop.className = 'cover-backdrop';
    backdrop.setAttribute('aria-hidden', 'true');
    cover.prepend(backdrop);
    const caption = card.querySelector('.project-caption');
    const existingLink = caption.querySelector('a');
    const action = document.createElement(existingLink ? 'a' : 'button');
    action.className = 'cover-action';
    if (existingLink) {
      action.href = existingLink.href; if ('slides' in existingLink.dataset) action.dataset.slides = '';
      action.target = '_blank';action.rel = 'noopener';
      action.textContent = 'Khám phá dự án ↗';
    } else {
      action.type = 'button';action.textContent = 'Xem vai trò ↓';
      action.addEventListener('click', () => {
        const details = caption.querySelector('details');
        if (details) details.open = true;
        caption.tabIndex = -1;
        caption.focus({ preventScroll: true });
        caption.scrollIntoView({ block: 'center', behavior: reduced.matches ? 'instant' : 'smooth' });
      });
    }
    action.setAttribute('aria-label', `${action.textContent} — ${card.querySelector('h3').textContent}`);
    cover.append(action);
  });
  const nearest = () => positions().reduce((best, pos, i, all) => Math.abs(pos - track.scrollLeft) < Math.abs(all[best] - track.scrollLeft) ? i : best, 0);
  function reflect() {
    const atEnd = track.scrollLeft >= track.scrollWidth - track.clientWidth - 3;
    const index = atEnd ? cards.length - 1 : nearest();
    count.textContent = `${String(index + 1).padStart(2, '0')} / ${String(cards.length).padStart(2, '0')}`;
    previous.disabled = track.scrollLeft < 3;
    forward.disabled = atEnd;
    const viewport = track.getBoundingClientRect();
    cards.forEach((card, i) => {
      const rect = card.getBoundingClientRect();
      const delta = (rect.left + rect.width / 2 - viewport.left - viewport.width / 2) / viewport.width;
      const depth = Math.min(1, Math.abs(delta) * 1.7);
      card.style.setProperty('--frame-scale', reduced.matches ? '1' : String(1 - depth * .09));
      card.style.setProperty('--frame-light', String(1 - depth * .28));
      card.style.setProperty('--image-offset', `${reduced.matches ? 0 : Math.max(-1, Math.min(1, delta)) * -45}px`);
      card.classList.toggle('is-current', i === index);
    });
  }
  function move(direction) {
    const atEnd = track.scrollLeft >= track.scrollWidth - track.clientWidth - 3;
    const index = atEnd ? cards.length - 1 : nearest();
    track.scrollTo({ left: positions()[Math.max(0, Math.min(cards.length - 1, index + direction))], behavior: reduced.matches ? 'instant' : 'smooth' });
  }
  previous.addEventListener('click', () => move(-1));
  forward.addEventListener('click', () => move(1));
  let galleryFrame = false;
  track.addEventListener('scroll', () => {
    if (galleryFrame) return;
    galleryFrame = true;
    requestAnimationFrame(() => { galleryFrame = false; reflect(); });
  }, { passive: true });
  reduced.addEventListener('change', reflect);
  new ResizeObserver(reflect).observe(track);
  let drag = null;
  track.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'mouse' || event.button !== 0 || event.target.closest('a,summary,button')) return;
    drag = { x: event.clientX, left: track.scrollLeft, id: event.pointerId, moved: false };
  });
  track.addEventListener('pointermove', event => {
    if (!drag) return;
    const distance = event.clientX - drag.x;
    if (Math.abs(distance) > 6) {
      if (!drag.moved) track.setPointerCapture(drag.id);
      drag.moved = true;track.classList.add('dragging');
      track.scrollLeft = drag.left - distance;
    }
  });
  function endDrag() {
    if (!drag) return;
    if (track.hasPointerCapture(drag.id)) track.releasePointerCapture(drag.id);
    drag = null;track.classList.remove('dragging');reflect();
  }
  track.addEventListener('pointerup', endDrag);
  track.addEventListener('pointercancel', endDrag);
  track.addEventListener('lostpointercapture', endDrag);
  track.addEventListener('pointerleave', () => { if (drag && !drag.moved) endDrag(); });
  reflect();
})();
