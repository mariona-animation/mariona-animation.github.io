import { setArt, getArt, place, art, h, openModal, setTitle } from "./components.js";

const load = (p) => fetch(p).then((r) => { if (!r.ok) throw new Error(`${p}: ${r.status}`); return r.json(); });
const ROT = [-1.4, 0.9, -0.7, 1.2, -0.4]; // rotació lleugera dels fitxers antics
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
    welcome, reel, lever);

  const onKey = (e) => e.key === "Escape" && set(false);
  window.addEventListener("keydown", onKey);
  return {
    el: h("main", {}, h("h1", { class: "sr" }, "Mariona Molera — Animation and rigging"), root),
    destroy: () => window.removeEventListener("keydown", onKey),
  };
}

// La showreel és el fitxer videos/showreel.mp4. Si no hi és, es fa servir el vídeo de YouTube.
function reelPlayer() {
  const v = h("video", { src: C.CONFIG.showreelVideo, controls: true, autoplay: true, loop: true, playsInline: true });
  v.addEventListener("error", () => v.replaceWith(youtube()), { once: true });
  return soft(v);
}

const VOLUME = 0.7; // volum per defecte de tots els vídeos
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
    send({ event: "command", func: "setVolume", args: [VOLUME * 100] });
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

function Projects() {
  setTitle("Projects");
  const scene = h("div", { class: "scene" }, art("projectsBg"),
    ...C.PROJECTS.map((p) => h("button", { class: "slot", style: place(p.id), onclick: () => openModal({ title: p.title, body: h("p", {}, p.text) }) },
      art(p.id, { fill: true }), h("span", { class: "plate" }, p.title))));
  return { el: h("main", { class: "fit" }, h("h1", { class: "sr" }, "Projects"), scene) };
}

// Perspectiva 3D real: tots els fitxers són plans iguals; els de darrere (k gran) es fan enrere.
function FileSheet(f, i, open) {
  const anim = getArt(f.anim);
  let v;
  const play = () => v?.play().catch(() => {});
  const stop = () => { if (v) { v.pause(); v.currentTime = 0; } };
  const kids = [];
  if (anim.video) {
    v = h("video", { src: anim.video, loop: true, playsInline: true, preload: "metadata" }); v.muted = true;
    kids.push(h("span", { class: "win" }, v));
  }
  kids.push(art(f.id, { fill: true }), h("span", { class: "tab-text" }, f.title));
  return h("button", { class: "file", "aria-label": f.title,
    style: { ...place(f.id), "--k": C.PAPERS.length - 1 - i, "--rz": `${ROT[i % ROT.length]}deg` },
    onmouseenter: play, onmouseleave: stop, onfocus: play, onblur: stop, onclick: () => open(f) }, ...kids);
}

function Animation() {
  setTitle("Animation");
  const open = (f) => {
    const a = getArt(f.anim);
    openModal({ title: f.title, wide: true, body: h("div", {},
      a.video && soft(h("video", { src: a.video, autoplay: true, loop: true, controls: true, playsInline: true })),
      // sota el vídeo: explicació i més vídeos (s'editen a content.json)
      h("div", { class: "more" }, f.text && h("p", {}, f.text),
        ...(f.extra || []).map((x) => h("section", {},
          x.title && h("h2", {}, x.title),
          x.video && soft(h("video", { src: x.video, controls: true, playsInline: true, preload: "metadata" })),
          x.text && h("p", {}, x.text))))) });
  };
  const files = h("div", { class: "files3d" }, ...C.PAPERS.map((f, i) => FileSheet(f, i, open)));
  return { el: h("main", { class: "fit" }, h("h1", { class: "sr" }, "Animation"),
    h("div", { class: "scene" }, art("drawerBg"), files, art("drawerFront"))) };
}

function RigTools() {
  setTitle("Rig & Tools");
  const board = (key, boardId, label) => h("button", { class: "board", style: place(boardId),
    onclick: () => openModal({ title: C.BOARDS[key].title, body: h("p", {}, C.BOARDS[key].text) }) },
    art(boardId, { fill: true }), h("span", { class: "sr" }, label));
  return { el: h("main", { class: "fit" }, h("h1", { class: "sr" }, "Rig & Tools"),
    h("div", { class: "scene" }, art("workshopBg"), board("rigs", "boardRigs", "Open Rigs"), board("tools", "boardTools", "Open Anim Tools"))) };
}

function About() {
  setTitle("About");
  const n = (cls, id, title, text) => h("section", { class: `notice ${cls}` }, art(id), h("h2", {}, title), text && h("p", {}, text));
  return { el: h("main", { class: "wrap about" }, h("h1", { class: "sr" }, "About"), art("aboutPuppeteer", { className: "puppeteer" }),
    h("div", { class: "notices" },
      n("n1", "aboutPhoto", "Mariona"),
      n("n2", "aboutBio", "Who I am", "Placeholder: a short presentation goes here."),
      n("n3", "aboutExp", "Experience", "Placeholder: studios, projects, years."),
      n("n4", "aboutSkills", "Skills", "Placeholder: software and tools.")),
    h("p", { class: "credit" }, C.CONFIG.credit)) };
}

function Contact() {
  setTitle("Contact");
  const { email, linkedin, cv } = C.CONFIG;
  const ext = { target: "_blank", rel: "noopener noreferrer" };
  return { el: h("main", { class: "wrap contact" }, h("h1", { class: "sr" }, "Contact"),
    h("div", { class: "door" }, art("door", { fill: true })),
    h("div", { class: "plaque" }, h("h2", {}, "Knock knock"), h("ul", {},
      h("li", {}, h("a", { href: mailLink(), ...ext }, email)),
      h("li", {}, h("a", { href: linkedin, ...ext }, "LinkedIn")),
      h("li", {}, h("a", { href: cv, ...ext }, "Download my CV"))))) };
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
