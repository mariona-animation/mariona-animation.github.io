// Visors interactius de la fitxa d'animació: comparador d'imatges i visor de correccions.
import { h } from "./components.js";

const chip = (label, onclick, attrs = {}) => h("button", { type: "button", class: "chip", onclick, ...attrs }, label);
const press = (buttons, on) => buttons.forEach((b) => b.setAttribute("aria-pressed", String(b === on)));

/* ---------- Abans / després ---------- */
export function compare([before, after], zoom) {
  const img = (src, alt) => h("img", { src, alt, draggable: "false" });
  const stage = h("div", { class: "cmp-stage" },
    h("div", { class: "cmp-layer" }, img(before, "Before skinning")),
    h("div", { class: "cmp-layer cmp-after" }, img(after, "After skinning")),
    h("span", { class: "cmp-tag left", "aria-hidden": "true" }, "Before"),
    h("span", { class: "cmp-tag right", "aria-hidden": "true" }, "After"),
    h("i", { class: "cmp-line", "aria-hidden": "true" }));
  const slider = h("input", { type: "range", min: "0", max: "100", value: "50", class: "cmp-range" });
  const box = h("figure", { class: "compare" });

  const apply = () => box.style.setProperty("--p", slider.value);
  slider.addEventListener("input", apply);

  const hints = {
    wipe: "Drag across the image to compare.",
    fade: "Slide to fade from before to after.",
  };
  const hint = h("figcaption", { class: "hint" });
  const setMode = (mode, btn) => {
    box.dataset.mode = mode;
    slider.setAttribute("aria-label", mode === "fade" ? "Fade between before and after" : "Wipe between before and after");
    // al mode «wipe» el control va a sobre de la imatge; al «fade», a sota
    mode === "wipe" ? stage.append(slider) : box.insertBefore(slider, hint);
    slider.value = "50"; apply();
    hint.textContent = hints[mode];
    press(modes, btn);
  };
  const modes = [["wipe", "Wipe"], ["fade", "Opacity"]]
    .map(([id, label]) => chip(label, (e) => setMode(id, e.currentTarget), { "data-mode": id }));

  const bar = h("div", { class: "toolbar" }, ...modes);
  if (zoom) {
    stage.style.setProperty("--zx", `${zoom[0]}%`);
    stage.style.setProperty("--zy", `${zoom[1]}%`);
    bar.append(chip("Zoom in", (e) => {
      const on = box.classList.toggle("zoomed");
      e.currentTarget.setAttribute("aria-pressed", String(on));
      e.currentTarget.textContent = on ? "Zoom out" : "Zoom in";
    }, { class: "chip right", "aria-pressed": "false" }));
  }
  box.append(bar, stage, hint);
  setMode("wipe", modes[0]);
  stage.querySelectorAll("img").forEach((i) => i.addEventListener("error", () => box.remove(), { once: true }));
  return box;
}

/* ---------- Correccions per sobre de l'animació ----------
   base  = el vídeo principal de l'animació (també és l'última pestanya, «Final version»)
   notes = els vídeos amb els dibuixos del mentor (un per pestanya): "fitxer.mp4" o ["fitxer.mp4", "Nom"]
   grid  = opcional, un sol vídeo amb totes les versions en play alhora (pestanya «All at once») */
export function reviewBoard(base, notes, grid) {
  const video = (cls, attrs = {}) => { const v = h("video", { class: cls, playsInline: true, loop: true, preload: "auto", ...attrs }); v.muted = true; return v; };
  const under = video("rv-base", { "aria-label": "Current version of the shot" });
  const over = video("rv-over", { "aria-label": "Notes drawn over the shot" });
  const screen = h("div", { class: "rv-screen" }, under, over);

  let rate = 1, wantPlay = true, visible = false, keepTime = 0, current = 0, baseRatio = 0;

  const play = () => { over.playbackRate = under.playbackRate = rate; over.play().catch(() => {}); under.play().catch(() => {}); };
  const pause = () => { over.pause(); under.pause(); };
  const refresh = () => (wantPlay && visible ? play() : pause());
  const follow = () => {
    if (under.readyState && Math.abs(under.currentTime - over.currentTime) > 0.06)
      under.currentTime = Math.min(over.currentTime, (under.duration || 1) - 0.01);
  };

  // pestanyes
  const list = [...notes.map((n, i) => (Array.isArray(n) ? n : [n, `Notes ${i + 1}`])), [base, "Final version"], ...(grid ? [[grid, "All at once"]] : [])];
  const sources = list.map(([src]) => src), last = notes.length;
  const tabs = list.map(([, label], i) => chip(label, () => select(i), { role: "tab" }));
  const tabBar = h("div", { class: "rv-tabs", role: "tablist" }, ...tabs);
  function select(i) {
    current = i;
    keepTime = over.currentTime || 0;
    tabs.forEach((t, n) => t.setAttribute("aria-selected", String(n === i)));
    box.classList.toggle("final", i >= last); // aquí no hi ha res a barrejar
    over.style.opacity = i >= last ? 1 : mix.value / 100;
    over.src = sources[i];
  }

  // transport
  const playBtn = chip("Pause", () => { wantPlay = !wantPlay; playBtn.textContent = wantPlay ? "Pause" : "Play"; refresh(); });
  const stop = () => { wantPlay = false; playBtn.textContent = "Play"; pause(); };
  const step = (dir) => {
    stop();
    const d = over.duration || 1;
    over.currentTime = (over.currentTime + dir / 24 + d) % d;
  };
  const scrub = h("input", { type: "range", min: "0", max: "1000", value: "0", class: "rv-scrub", "aria-label": "Scrub through the shot" });
  scrub.addEventListener("input", () => { stop(); over.currentTime = (scrub.value / 1000) * (over.duration || 0); });
  const speeds = [[1, "1×"], [0.5, "½×"], [0.25, "¼×"]].map(([r, label]) => chip(label, (e) => {
    rate = r; over.playbackRate = under.playbackRate = r; press(speeds, e.currentTarget);
  }, { "aria-pressed": String(r === rate) }));

  // barreja
  const mix = h("input", { type: "range", min: "0", max: "100", value: "100", "aria-label": "Opacity of the drawn notes" });
  const mixRow = h("label", { class: "rv-mix" }, h("span", {}, "Final version"), mix, h("span", {}, "With notes"));
  mix.addEventListener("input", () => { over.style.opacity = mix.value / 100; });

  const box = h("div", { class: "review" }, tabBar, screen,
    h("div", { class: "toolbar" }, playBtn, chip("‹ Frame", () => step(-1)), chip("Frame ›", () => step(1)), scrub,
      h("span", { class: "rv-speed" }, h("span", { class: "rv-label" }, "Speed"), ...speeds)),
    mixRow,
    h("p", { class: "hint" }, "Slide to fade between this version and the final one, or go frame by frame."));

  over.addEventListener("loadedmetadata", () => {
    // la graella pot tenir una altra proporció; si només canvien les franges negres, es retallen
    const own = over.videoWidth / over.videoHeight;
    if (current > last && own > baseRatio * 1.2) screen.style.setProperty("--ar", own);
    else if (baseRatio) screen.style.setProperty("--ar", baseRatio);
    // el vídeo principal només es carrega quan segur que hi ha correccions
    if (!under.src) under.src = base;
    over.currentTime = Math.min(keepTime, over.duration - 0.01);
    refresh();
  });
  under.addEventListener("loadedmetadata", () => { baseRatio = under.videoWidth / under.videoHeight; if (current <= last) screen.style.setProperty("--ar", baseRatio); follow(); refresh(); });
  over.addEventListener("timeupdate", () => { follow(); if (over.duration) scrub.value = String((over.currentTime / over.duration) * 1000); });
  over.addEventListener("seeked", follow);

  // si un vídeo de correccions no hi és, se'n treu la pestanya
  over.addEventListener("error", () => {
    tabs[current].remove(); tabs[current] = null;
    const next = tabs.findIndex((t, n) => t && n < last);
    if (next < 0) return box.remove(); // sense cap correcció el visor no té sentit
    tabs.forEach((t, n) => t?.setAttribute("aria-selected", String(n === next)));
    current = next; over.src = sources[next];
  });

  // només es reprodueix quan es veu a la pantalla
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; refresh(); }, { threshold: 0.25 }).observe(screen);

  select(0);
  return box;
}

/* ---------- Vídeo amb marc de pel·lícula, en bucle ---------- */
export function filmClip(src) {
  const v = h("video", { src, controls: true, loop: true, playsInline: true, preload: "metadata" });
  v.muted = true;
  // només es reprodueix quan es veu
  new IntersectionObserver(([e]) => (e.isIntersecting ? v.play().catch(() => {}) : v.pause()), { threshold: 0.25 }).observe(v);
  const box = h("div", { class: "film" }, v);
  v.addEventListener("error", () => box.remove(), { once: true });
  return box;
}
