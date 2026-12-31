import { setArt, getArt, art, h, openModal, setTitle, place } from "./components.js";

const load = (p) => fetch(p).then((r) => { if (!r.ok) throw new Error(`${p}: ${r.status}`); return r.json(); });
let C; // content.json
let opened = false; // les cortines només s'obren la primera vegada que es carrega la web

/* ================= PÀGINES =================
   Cada pàgina retorna { el, destroy? } */

function Home() {
  setTitle("Home");
  const T = C.HOME;
  const opening = !opened; opened = true;
  const root = h("div", { class: "home" + (opening ? " opening" : "") });
  const layer = (id, cls) => art(id, { fill: true, className: cls });

  const video = h("div", { class: "screen-video" });
  const reel = h("section", { class: "showreel", "aria-label": "Showreel", inert: true },
    h("div", { class: "screen" }, video), layer("showreelFrame", "wood"),
    art("ninaReel", { className: "hanger" }));
  const welcome = h("button", { class: "welcome", "aria-label": T.sign }, layer("welcome"), layer("welcomeDark", "dark"));
  const lever = h("button", { class: "lever", "aria-label": T.lever, "aria-pressed": "false" },
    layer("leverHandle", "handle"), layer("leverHandleDark", "handle dark"),
    layer("leverBase"), layer("leverBaseDark", "dark"));

  const set = (lit) => {
    if (lit === root.classList.contains("lit")) return;
    root.classList.toggle("lit", lit);
    clunk(lit);
    lever.setAttribute("aria-pressed", String(lit));
    reel.inert = !lit; welcome.inert = lit;
    video.replaceChildren(...(lit ? [reelPlayer()] : []));
  };
  lever.addEventListener("click", () => set(!root.classList.contains("lit")));
  welcome.addEventListener("click", () => { set(true); lever.focus({ preventScroll: true }); });

  root.append(
    layer("stageOff", "bg"), layer("stageOn", "bg on"), layer("stageBeams", "bg beams"),
    // bambolina de dalt: mateix dibuix retallat i enganxat al sostre
    art("stageOff", { className: "top" }), art("stageOn", { className: "top on" }),
    h("div", { class: "dust", "aria-hidden": "true" }, ...Array.from({ length: 24 }, (_, i) =>
      h("i", { style: { "--x": `${(i * 37) % 100}%`, "--y": `${(i * 53) % 90}%`, "--d": `${6 + (i % 7)}s`, "--w": `${-(i % 9)}s` } }))),
    ...["L", "R"].map((s) => h("div", { class: `curtain ${s === "L" ? "l" : "r"}` },
      layer(`curtain${s}Off`), layer(`curtain${s}On`, "on"))),
    welcome, reel, lever, h("p", { class: "nameplate" }, T.name));

  const onKey = (e) => e.key === "Escape" && set(false);
  window.addEventListener("keydown", onKey);
  return {
    el: h("main", {}, h("h1", { class: "sr" }, T.name), root),
    destroy: () => window.removeEventListener("keydown", onKey),
  };
}

// La showreel és el fitxer videos/showreel.mp4. Si no hi és, es fa servir el vídeo de YouTube.
function reelPlayer() {
  const v = h("video", { src: C.CONFIG.showreelVideo, controls: true, autoplay: true, loop: true, playsInline: true });
  v.addEventListener("error", () => v.replaceWith(youtube()), { once: true });
  v.volume = REEL_VOLUME;
  return v;
}

const REEL_VOLUME = 0.5;
const VOLUME = 0.7; // volum dels vídeos de Projects
const muted = (v) => { v.muted = true; return v; }; // els d'Animation surten sense so
const soft = (v) => { v.volume = VOLUME; return v; };

function youtube() {
  const id = C.CONFIG.showreelId;
  const f = h("iframe", { title: "Mariona Molera showreel", allowFullscreen: true,
    src: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1&loop=1&playlist=${id}&enablejsapi=1`,
    allow: "autoplay; encrypted-media; picture-in-picture; fullscreen" });
  // YouTube només accepta el volum per missatge, quan el reproductor ja està a punt
  const send = (msg) => f.contentWindow?.postMessage(JSON.stringify(msg), "*");
  f.addEventListener("load", () => [200, 700, 1500].forEach((ms) => setTimeout(() => {
    send({ event: "listening" });
    send({ event: "command", func: "setVolume", args: [REEL_VOLUME * 100] });
  }, ms)));
  return f;
}

// Soroll d'engranatges «cruc cruc cruc», generat pel navegador (no cal cap fitxer d'àudio)
let audio;
function clunk(on) {
  try {
    audio ||= new AudioContext();
    audio.resume();
    const t0 = audio.currentTime;
    // una dent: fregada metàl·lica (soroll filtrat) + cop greu
    const tooth = (t, pitch, vol) => {
      const n = Math.floor(audio.sampleRate * .05);
      const buf = audio.createBuffer(1, n, audio.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 4;
      const src = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain();
      src.buffer = buf; f.type = "bandpass"; f.frequency.value = pitch; f.Q.value = 2.5; g.gain.value = vol;
      src.connect(f).connect(g).connect(audio.destination); src.start(t);
      const o = audio.createOscillator(), og = audio.createGain();
      o.type = "triangle";
      o.frequency.setValueAtTime(pitch / 9, t); o.frequency.exponentialRampToValueAtTime(50, t + .06);
      og.gain.setValueAtTime(vol * .3, t); og.gain.exponentialRampToValueAtTime(.001, t + .07);
      o.connect(og).connect(audio.destination); o.start(t); o.stop(t + .08);
    };
    for (let i = 0; i < 6; i++) tooth(t0 + i * .085, 1100 + (on ? i : 5 - i) * 110, .7);
    tooth(t0 + .55, 600, 1.1); // encaix final
  } catch { /* sense so */ }
}

// Estructura comuna: cartell de teatre amb el títol i el contingut a sota
function page(title, subtitle, ...body) {
  return { el: h("main", { class: "stage" },
    h("header", { class: "marquee" }, h("h1", {}, title), h("p", {}, subtitle)), ...body) };
}
const tags = (list) => list?.length ? h("ul", { class: "tags" }, ...list.map((t) => h("li", {}, t))) : null;
const card = (c, cls = "") => h("article", { class: `card ${cls}` },
  h("h3", { class: "board-title" }, c.title), c.sub && h("p", { class: "sub" }, c.sub), c.text && h("p", {}, c.text), c.soon && h("p", { class: "soon" }, c.soon), tags(c.tags));
const block = (title, ...kids) => h("section", {}, h("h2", {}, title), ...kids);
const ext = { target: "_blank", rel: "noopener noreferrer" };

// Armari: a cada compartiment, el vídeo del projecte amb la marioneta per davant
function Projects() {
  setTitle("Projects");
  const clip = (src, attrs) => {
    const v = h("video", { src, loop: true, playsInline: true, ...attrs });
    v.addEventListener("error", () => v.remove(), { once: true }); // si el fitxer encara no hi és
    return v;
  };
  const scene = h("div", { class: "scene" }, art("projectsBg"),
    ...C.PROJECTS.map((p, i) => { const id = `puppet${i + 1}`;
      const preview = clip(p.video, { autoplay: true, preload: "metadata" }); preview.muted = true;
      return h("button", { class: "slot", style: place(id), onclick: () => openModal({ title: p.title, wide: true,
        body: h("div", {}, soft(clip(p.video, { class: "main-clip", autoplay: true, controls: true })),
          h("p", { class: "sub" }, p.sub), h("p", {}, p.text), tags(p.tags)) }) },
        h("span", { class: "peek-clip" }, preview), art(id, { fill: true }), h("span", { class: "plate" }, p.title)); }),
    h("p", { class: "caption" }, "Short films I’ve been part of. Pick one."));
  return { el: h("main", { class: "fit" }, h("h1", { class: "sr" }, "Projects"), scene) };
}

// Vídeo o imatge que desapareix si el fitxer no existeix
const optional = (el) => { el.addEventListener("error", () => el.remove(), { once: true }); return el; };

function compare([before, after]) {
  const top = h("img", { src: after, alt: "After skinning", class: "after" });
  const box = h("figure", { class: "compare" },
    h("div", {}, h("img", { src: before, alt: "Before skinning" }), top),
    h("input", { type: "range", min: 0, max: 100, value: "50", "aria-label": "Blend before and after skinning",
      oninput: (e) => { top.style.opacity = e.target.value / 100; } }),
    h("figcaption", {}, h("span", {}, "Before skinning"), h("span", {}, "After skinning")));
  box.querySelectorAll("img").forEach((i) => i.addEventListener("error", () => box.remove(), { once: true }));
  return box;
}

const block3 = (b) => {
  const media = [b.compare && compare(b.compare), b.videos && h("div", { class: b.videos.length > 1 ? "clips" : "" },
    ...b.videos.map((src) => optional(muted(h("video", { src, controls: true, playsInline: true, preload: "metadata" })))))];
  const el = h("section", { class: "part" + (b.onlyWithMedia ? " needs-media" : "") },
    h("div", { class: "words" }, b.title && h("h2", {}, b.title), b.text && h("p", {}, b.text)),
    (b.compare || b.videos) && h("div", { class: "media" }, ...media));
  // blocs que només tenen sentit amb el vídeo: amagats fins que carrega
  if (b.onlyWithMedia) el.addEventListener("loadedmetadata", () => el.classList.add("ready"), true);
  return el;
};

// Perspectiva 3D: els fitxers de darrere (k gran) es fan enrere
const ROT3 = [-1.4, 0.9, -0.7, 1.2, -0.4];
function fileSheet(f, i, open) {
  const src = getArt(f.anim).video;
  const v = h("video", { src, loop: true, playsInline: true, preload: "metadata" }); v.muted = true;
  const play = () => v.play().catch(() => {}), stop = () => { v.pause(); v.currentTime = 0; };
  return h("button", { class: "file", "aria-label": f.title,
    style: { zIndex: getArt(f.id).pos.z, "--k": C.PAPERS.length - 1 - i, "--rz": `${ROT3[i % ROT3.length]}deg` },
    onmouseenter: play, onmouseleave: stop, onfocus: play, onblur: stop, onclick: () => open(f) },
    h("span", { class: "win" }, v), art(f.id, { fill: true }), h("span", { class: "tab-text" }, f.title));
}

function Animation() {
  setTitle("Animation");
  const open = (f) => {
    const a = getArt(f.anim);
    openModal({ title: f.title, wide: true, body: h("div", {},
      f.sub && h("p", { class: "sub" }, f.sub),
      a.video && soft(h("video", { class: "main-clip", src: a.video, autoplay: true, loop: true, controls: true, playsInline: true })),
      // sota el vídeo: blocs definits a content.json. Els fitxers que encara no hi són no es mostren.
      h("div", { class: "more" }, ...(f.blocks || []).map(block3))) });
  };
  const files = h("div", { class: "files3d" }, ...C.PAPERS.map((f, i) => fileSheet(f, i, open)));
  return { el: h("main", { class: "fit" }, h("h1", { class: "sr" }, "Animation"),
    h("div", { class: "scene drawer" }, art("drawerBg"), files, art("drawerFront"),
      h("p", { class: "caption" }, "Rummage through the drawer: hover to peek, click to watch."))) };
}

function RigTools() {
  setTitle("Rig & Tools");
  return page("Rig & Tools", "What happens inside the puppet", h("div", { class: "grid two" }, ...C.RIG.map((c) => card(c))));
}

function About() {
  setTitle("About");
  const A = C.ABOUT;
  const el = page("About me", A.role,
    h("div", { class: "about-layout" },
      h("aside", {},
        h("img", { class: "photo", src: "src/img/about/mariona.webp", alt: "Mariona holding a clapperboard on set" }),
        h("p", { class: "place" }, A.place),
        h("p", { class: "actions" }, h("a", { class: "sign-btn", href: C.CONFIG.cv, ...ext }, "View my CV"), h("a", { class: "sign-btn", href: "#/contact" }, "Say hi"))),
      h("div", { class: "story" },
        h("div", { class: "card hello" }, h("h2", {}, A.headline), ...A.profile.map((t) => h("p", {}, t))),
        h("div", { class: "duo" }, ...A.craft.map((c) => card(c))),
        block("Where I’ve been", h("div", { class: "duo" }, ...A.experience.map((c) => card(c)))),
        h("div", { class: "duo" }, block("Education", ...A.education.map((c) => card(c))), block("Awards at La Salle", tags(A.awards))))));
  el.el.classList.add("broad");
  return el;
}

function Contact() {
  setTitle("Contact");
  const { email, linkedin, cv } = C.CONFIG, T = C.CONTACT;
  const copy = h("button", { class: "sign-btn", onclick: async () => {
    try { await navigator.clipboard.writeText(email); copy.textContent = "Email copied"; }
    catch { copy.textContent = email; }
  } }, "Copy email");
  const ticket = (title, text, ...kids) => h("article", { class: "card ticket" },
    h("h3", { class: "board-title" }, title), h("p", {}, text), ...kids);
  const el = page("Contact", T.subtitle,
    h("div", { class: "contact-layout" },
      h("div", { class: "pitch" }, h("h2", {}, T.headline), h("p", {}, T.text)),
      h("div", { class: "tickets" },
        ticket("Email", T.email, h("p", { class: "mail" }, email), h("p", { class: "actions" }, h("a", { class: "sign-btn", href: mailLink(), ...ext }, "Write me"), copy)),
        ticket("LinkedIn", T.linkedin, h("p", { class: "actions" }, h("a", { class: "sign-btn", href: linkedin, ...ext }, "Connect"))),
        ticket("CV", T.cv, h("p", { class: "actions" }, h("a", { class: "sign-btn", href: cv, ...ext }, "Read it"))))));
  el.el.classList.add("broad");
  return el;
}

function NotFound() {
  setTitle("Page not found");
  return { el: h("main", { class: "plain" }, h("h1", {}, "Page not found"), h("a", { href: "#/" }, "Back to the stage")) };
}

// A l'ordinador obre un correu nou a Gmail (mailto no fa res si no hi ha programa de correu); al mòbil, l'app de correu
const mailLink = () => matchMedia("(pointer: coarse)").matches ? `mailto:${C.CONFIG.email}`
  : `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(C.CONFIG.email)}`;

const ROUTES = { "/": Home, "/projects": Projects, "/animation": Animation, "/rig-tools": RigTools, "/about": About, "/contact": Contact };

/* ================= ESTRUCTURA GLOBAL ================= */
const path = () => (location.hash.replace(/^#/, "") || "/").replace(/\/+$/, "") || "/";

function shell() {
  const view = h("div", { class: "view", id: "view" }, h("div", { id: "main", tabindex: "-1" }));
  const links = C.NAV.map((n) => h("a", { href: `#${n.to}`, class: "sign", "data-to": n.to }, art(n.art, { fill: true }), art(`${n.art}Dark`, { fill: true, className: "dark" }), h("span", { class: "sr" }, n.label)));
  const nina = h("button", { class: "nina", "aria-label": C.HOME.hello,
    onclick: () => { nina.classList.remove("jump"); void nina.offsetWidth; nina.classList.add("jump"); } },
    art("nina", { fill: true }), h("span", { class: "bubble", "aria-hidden": "true" }, C.HOME.hello));
  const poster = (href, label, id, external, extra) => h("div", { class: "item" },
    h("a", { href, "aria-label": label, ...(external && { target: "_blank", rel: "noopener noreferrer" }) }, art(id, { fill: true }), art(`${id}Dark`, { fill: true, className: "dark" })), extra);
  const posters = h("nav", { class: "posters", "aria-label": "Contact links" },
    poster(C.CONFIG.cv, "CV", "posterCv", true),
    poster(mailLink(), "Email", "posterMail", mailLink().startsWith("https")),
    poster(C.CONFIG.linkedin, "LinkedIn", "posterLinkedin", true, nina));
  const skip = h("a", { class: "skip", href: "#main", onclick: (e) => { e.preventDefault(); document.getElementById("main").focus(); } }, "Skip to content");
  const frame = h("div", { class: "frame" + (getArt("frame").src ? "" : " ph"), "aria-hidden": "true" }, art("frame", { fill: true }));
  const fx = h("div", { class: "fx", "aria-hidden": "true" }, art("fxParticles", { fill: true }), art("fxVignette", { fill: true }));
  document.getElementById("app").replaceChildren(skip,
    h("div", { class: "inner" }, view,
      h("header", { class: "bar" }, h("a", { href: "#/", class: "brand" }, "Mariona Molera"), h("nav", { "aria-label": "Main" }, ...links)), posters),
    frame, fx);
  return { view, main: view.querySelector("#main"), links, posters };
}

function posterBehaviour(posters) {
  let peek = false, t;
  const sync = () => posters.classList.toggle("peek", peek && !posters.classList.contains("full"));
  window.addEventListener("wheel", (e) => {
    if (e.deltaY > 0) { peek = true; clearTimeout(t); t = setTimeout(() => { peek = false; sync(); }, 3500); }
    else if (e.deltaY < 0) peek = false;
    sync();
  }, { passive: true });
  return { reset: () => { peek = false; clearTimeout(t); sync(); } };
}

async function start() {
  try { [C, ] = [await load("src/data/content.json")]; setArt(await load("src/data/art.json")); }
  catch (e) { document.getElementById("app").textContent = "Could not load site data. Serve the folder over HTTP (e.g. GitHub Pages)."; console.error(e); return; }
  const ui = shell(); const pb = posterBehaviour(ui.posters); let current;
  const render = () => {
    const p = path(); current?.destroy?.();
    current = (ROUTES[p] || NotFound)();
    ui.main.replaceChildren(current.el);
    ui.view.scrollTo(0, 0);
    ui.links.forEach((a) => { const on = a.dataset.to === p; a.classList.toggle("active", on); on ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"); });
    ui.posters.classList.toggle("full", p === "/"); pb.reset();
  };
  window.addEventListener("hashchange", render);
  render();
}
start();
