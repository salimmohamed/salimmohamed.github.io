// Interactions shared by the sandboxed portfolio snapshots.
function frameCode() {
  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-view],[data-theme],[data-expand],a");
    if (!t) return;
    if (t.hasAttribute("data-view")) {
      e.preventDefault();
      location.href = t.dataset.view + ".html";
      return;
    }
    if (t.hasAttribute("data-theme")) {
      document.documentElement.classList.toggle("dark");
      return;
    }
    if (t.hasAttribute("data-expand")) {
      t.setAttribute(
        "aria-expanded",
        t.nextElementSibling.hidden ? "true" : "false",
      );
      t.dataset.state = t.nextElementSibling.hidden ? "open" : "closed";
      t.nextElementSibling.hidden = !t.nextElementSibling.hidden;
      return;
    }
    const el = t.querySelector("[data-more]");
    if (el) {
      e.preventDefault();
      el.hidden = !el.hidden;
    }
    const path = t.getAttribute("href");
    if (path && path.startsWith("#")) {
      e.preventDefault();
      if (path === "#hero") window.scrollTo({ top: 0, behavior: "instant" });
      else
        document
          .getElementById(path.slice(1))
          ?.scrollIntoView({ block: "start" });
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") parent.postMessage({ view: "exit" }, "*");
    if (e.key === "ArrowLeft" || e.key === "ArrowRight")
      parent.postMessage(
        { view: e.key === "ArrowLeft" ? "previous" : "next" },
        "*",
      );
  });
}

function magic() {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const dock = document.querySelector("[data-dock]");
  const grids = [...document.querySelectorAll(".dots")].map((el) => {
    const c = document.createElement("canvas"),
      ctx = c.getContext("2d"),
      state = { c, el, ctx, visible: false, x: -400, y: -400, rad: 0 };
    el.replaceChildren(c);
    el.setAttribute("aria-hidden", "true");
    if (el.parentElement === document.body)
      el.nextElementSibling.style.background = "transparent";
    function resize() {
      const w = el.clientWidth,
        h = el.clientHeight,
        dpr = Math.min(2, devicePixelRatio);
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      state.cols = Math.ceil(w / 4);
      state.rows = Math.ceil(h / 4);
      state.opacity = Float32Array.from(
        { length: state.cols * state.rows },
        () => Math.random() * 0.3,
      );
      paint(state, 0);
    }
    new ResizeObserver(resize).observe(el);
    new IntersectionObserver(([o]) => {
      state.visible = o.isIntersecting;
      if (o.isIntersecting) paint(state, 0);
    }).observe(el);
    return state;
  });
  function paint(g, delta) {
    if (!g.opacity) return;
    const { c, ctx, opacity, cols, rows } = g;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = document.documentElement.classList.contains("dark")
      ? "#ffffff"
      : "#09090b";
    for (let i = 0; i < opacity.length; i++) {
      if (delta && Math.random() < delta * 0.0003)
        opacity[i] = Math.random() * 0.3;
      const a = (i % cols) * 4,
        b = Math.floor(i / cols) * 4;
      const d = (a - g.x) ** 2 + (b - g.y) ** 2;
      ctx.globalAlpha = Math.min(
        0.76,
        opacity[i] + (d < 8500 ? 0.38 * (1 - d / 8500) ** 2 : 0),
      );
      ctx.fillRect(a, b, 2, 2);
    }
  }
  let pending = false,
    last = 0;
  function animate(now) {
    if (!reduce && now - last >= 55 && !document.hidden) {
      for (const g of grids) if (g.visible) paint(g, Math.min(120, now - last));
      last = now;
    }
    if (!reduce) requestAnimationFrame(animate);
  }
  if (grids.length) {
    requestAnimationFrame(animate);
    new MutationObserver(() => grids.forEach((g) => paint(g, 0))).observe(
      document.documentElement,
      { attributes: true, attributeFilter: ["class"] },
    );
    function hover(x, y) {
      for (const g of grids)
        if (g.visible) {
          const b = g.el.getBoundingClientRect();
          g.x = x - b.left;
          g.y = y - b.top;
        }
      if (!pending) {
        pending = true;
        requestAnimationFrame(() => {
          grids.forEach((g) => {
            if (g.visible) paint(g, 0);
          });
          pending = false;
        });
      }
    }
    if (!reduce) {
      document.addEventListener("pointermove", (e) =>
        hover(e.clientX, e.clientY),
      );
      document.documentElement.addEventListener("pointerleave", () =>
        hover(-500, -500),
      );
      document.addEventListener("scroll", () => hover(-500, -500));
    }
  }
  if (!dock) return;
  const units = [...dock.querySelectorAll("[data-item]")];
  for (const slot of units) {
    const link = slot.closest("a") || slot.querySelector("a,button");
    if (!link) continue;
    const url = link.getAttribute("href") || "";
    slot.dataset.tip =
      url === "#hero"
        ? "home"
        : url.includes(".pdf")
          ? "resume"
          : url.includes("/blog")
            ? "blog"
            : url.includes("github")
              ? "github"
              : url.includes("linkedin")
                ? "linkedin"
                : url.includes("x.com")
                  ? "x"
                  : "theme";
    link.setAttribute("aria-label", slot.dataset.tip);
  }
  if (!reduce) {
    let reset = () =>
      units.forEach((u) => u.style.removeProperty("--diameter"));
    function grow(x) {
      const centers = units.map((u) => {
        let b = u.getBoundingClientRect();
        return b.x + b.width * 0.5;
      });
      units.forEach((u, i) => {
        u.style.setProperty(
          "--diameter",
          40 + 20 * Math.max(0, 1 - Math.abs(centers[i] - x) / 100) + "px",
        );
      });
    }
    dock.addEventListener("pointermove", (e) => grow(e.clientX));
    dock.addEventListener("pointerleave", reset);
    dock.addEventListener("focusin", (e) => {
      if (e.target.matches(":focus-visible")) {
        let a = e.target.getBoundingClientRect();
        grow(a.x + a.width / 2);
      }
    });
    dock.addEventListener("focusout", reset);
  }
}

frameCode();
magic();
document.querySelectorAll("video[data-video]").forEach((video) => {
  video.controls = true;
  video.src = "/" + video.dataset.video;
  video.playsInline = true;
  video.preload = "none";
});
