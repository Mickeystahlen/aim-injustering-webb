// När tangentbordet är uppe på iPhone ligger det ovanpå sidan. Här krymps sidan till det som syns,
// så att fältet man skriver i och knapparna under det alltid går att nå.
const root = document.documentElement;
const editable = (el) => el && el.matches && el.matches('input:not([type=checkbox]):not([type=file]),textarea,select');

export function watchKeyboard() {
  const vv = window.visualViewport; if (!vv) return;
  let open = false;
  function update() {
    const hidden = window.innerHeight - vv.height;
    const kb = editable(document.activeElement) && hidden > 120 && vv.scale < 1.05 ? Math.round(hidden) : 0;
    root.style.setProperty('--kb', kb + 'px');
    root.classList.toggle('kb', kb > 0);
    if (kb) {
      if (window.scrollY) window.scrollTo(0, 0);
      if (!open) document.activeElement.scrollIntoView({ block: 'center' });
    }
    open = kb > 0;
  }
  vv.addEventListener('resize', update); vv.addEventListener('scroll', update);
  document.addEventListener('focusin', (e) => {
    update();
    if (open && editable(e.target)) requestAnimationFrame(() => e.target.scrollIntoView({ block: 'center' }));
  });
  document.addEventListener('focusout', () => setTimeout(update, 60));
}
