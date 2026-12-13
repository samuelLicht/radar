// Animaciones: aparición al hacer scroll, contadores, parallax suave y cabecera que se compacta.
const reduce = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let observer;
export function reveal(root = document) {
  const items = root.querySelectorAll("[data-reveal]:not(.in)");
  if (reduce() || !("IntersectionObserver" in window)) {
    items.forEach((el) => el.classList.add("in"));
    return;
  }
  observer ??= new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add("in");
        observer.unobserve(e.target);
        if (e.target.dataset.count !== undefined) countUp(e.target);
        e.target.querySelectorAll("[data-count]").forEach(countUp);
      }
    },
    { rootMargin: "0px 0px 12% 0px", threshold: 0 },
  );
  let i = 0;
  items.forEach((el) => {
    if (!el.style.getPropertyValue("--d")) el.style.setProperty("--d", `${Math.min(i++, 5) * 40}ms`);
    observer.observe(el);
  });
}

// Muestra todo de una vez, sin animar (para cuando solo se actualizan los datos).
export function revealNow(root = document) {
  root.querySelectorAll("[data-reveal]").forEach((el) => el.classList.add("in"));
  root.querySelectorAll("[data-count]").forEach((el) => {
    el.dataset.done = "1";
    el.textContent = String(Number(el.dataset.count) || 0);
  });
}

export function countUp(el) {
  const target = Number(el.dataset.count) || 0;
  if (el.dataset.done) return;
  el.dataset.done = "1";
  if (reduce() || target === 0) {
    el.textContent = String(target);
    return;
  }
  const start = performance.now();
  const dur = Math.min(900, 400 + target * 6);
  const tick = (now) => {
    const t = Math.min(1, (now - start) / dur);
    el.textContent = String(Math.round(target * (1 - Math.pow(1 - t, 3))));
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

// Solo toca la barra de progreso: cambiar variables en toda la página en cada
// cuadro obliga al navegador a recalcular todo y se nota como retraso.
let ticking = false;
let scrolled = null;
function onScroll() {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => {
    const y = window.scrollY;
    const now = y > 24;
    if (now !== scrolled) document.documentElement.classList.toggle("scrolled", (scrolled = now));
    const bar = document.querySelector(".progress");
    if (bar) {
      const max = document.documentElement.scrollHeight - innerHeight;
      bar.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
    }
    ticking = false;
  });
}

export function startMotion() {
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();
}

// Efecto de inclinación muy leve en tarjetas destacadas (solo con puntero fino).
export function tilt(el) {
  if (reduce() || !matchMedia("(pointer: fine)").matches) return el;
  el.addEventListener("pointermove", (e) => {
    const r = el.getBoundingClientRect();
    el.style.setProperty("--rx", `${((e.clientY - r.top) / r.height - 0.5) * -4}deg`);
    el.style.setProperty("--ry", `${((e.clientX - r.left) / r.width - 0.5) * 6}deg`);
    el.style.setProperty("--mx", `${((e.clientX - r.left) / r.width) * 100}%`);
    el.style.setProperty("--my", `${((e.clientY - r.top) / r.height) * 100}%`);
  });
  el.addEventListener("pointerleave", () => {
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
  });
  return el;
}
