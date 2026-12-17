"use strict";

const root = document.documentElement;
const masthead = document.querySelector("header");
const mastNav = masthead.querySelector("nav");
const mastTools = masthead.querySelector(".mast-tools");
const compactMast = matchMedia("(max-width: 740px)");
function orderMasthead() {
  const focused = document.activeElement;
  mastNav.parentElement.insertBefore(mastTools, compactMast.matches ? mastNav : null);
  if (mastTools.contains(focused)) focused.focus({preventScroll: true});
}
compactMast.addEventListener("change", orderMasthead);
orderMasthead();

const readingTools = document.querySelector(".reading-tools");
const readingPicker = readingTools.querySelector("details");
const readingLinks = [...readingPicker.querySelectorAll("a")];
const pageLanguageLinks = document.querySelectorAll(".page-languages a");
const sections = [...document.querySelectorAll("main > section[id]")];
const sectionIds = new Set(sections.map(section => section.id));
let intendedSection = null;
let settleTimer;
let readingFrame = 0;

function currentSection() {
  if (intendedSection !== null) return intendedSection;
  if (root.scrollHeight - scrollY - innerHeight <= 2) return sections.at(-1).id;
  return sections.filter(section => section.getBoundingClientRect().top < innerHeight * .4).at(-1)?.id || "";
}

function updateReadingLocation() {
  const section = currentSection();
  for (const link of pageLanguageLinks) {
    link.search = "?theme=" + root.dataset.preference + "&intro=skip";
    link.hash = section;
  }
  for (const link of readingLinks) {
    if (link.hash === "#" + section) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }
  readingTools.hidden = masthead.getBoundingClientRect().bottom > 0;
  if (readingTools.hidden) readingPicker.open = false;
}

function scheduleReadingLocation() {
  if (readingFrame) return;
  readingFrame = requestAnimationFrame(() => {
    readingFrame = 0;
    updateReadingLocation();
  });
}

function settleAfterScroll() {
  clearTimeout(settleTimer);
  settleTimer = setTimeout(() => {
    intendedSection = null;
    updateReadingLocation();
  }, 180);
}

function rememberDestination(hash) {
  const id = hash.slice(1);
  if (sectionIds.has(id)) intendedSection = id;
  else if (id === "top" || id === "main" || !id) intendedSection = "";
  else return;
  settleAfterScroll();
}

for (const link of pageLanguageLinks) {
  link.addEventListener("click", updateReadingLocation);
}
document.addEventListener("click", event => {
  if (!readingPicker.contains(event.target)) readingPicker.open = false;
  const link = event.target.closest('a[href^="#"]');
  if (!link || event.defaultPrevented || event.button !== 0 ||
      event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  // A language switch during smooth scrolling should follow the chosen link.
  rememberDestination(link.hash);
  if (readingPicker.contains(link)) {
    const heading = document.getElementById(link.hash.slice(1)).querySelector("h2");
    heading.tabIndex = -1;
    readingPicker.open = false;
    heading.focus({preventScroll: true});
  }
});
readingPicker.addEventListener("keydown", event => {
  if (event.key !== "Escape" || !readingPicker.open) return;
  event.preventDefault();
  readingPicker.open = false;
  readingPicker.querySelector("summary").focus();
});
window.addEventListener("hashchange", () => {
  rememberDestination(location.hash);
  scheduleReadingLocation();
});
window.addEventListener("scroll", () => {
  if (intendedSection !== null) settleAfterScroll();
  scheduleReadingLocation();
}, {passive: true});
window.addEventListener("resize", scheduleReadingLocation);
if (location.hash) rememberDestination(location.hash);
updateReadingLocation();

const workflow = document.querySelector("[data-forge-tabs]");
const tabs = [...workflow.querySelectorAll("button")];
const panels = tabs.map(tab => document.getElementById(tab.getAttribute("aria-controls")));
let activeStep = -1;

function selectStep(index) {
  if (activeStep === index) return;
  if (activeStep >= 0) workflow.dataset.interacted = "";
  activeStep = index;
  tabs.forEach((tab, i) => {
    const selected = i === index;
    tab.setAttribute("aria-selected", String(selected));
    tab.tabIndex = selected ? 0 : -1;
    panels[i].inert = !selected;
  });
}

workflow.setAttribute("role", "tablist");
tabs.forEach((tab, i) => {
  tab.setAttribute("role", "tab");
  const panel = panels[i];
  panel.setAttribute("role", "tabpanel");
  panel.setAttribute("aria-labelledby", tab.id);
  tab.addEventListener("click", () => selectStep(i));
  tab.addEventListener("keydown", event => {
    const next = {
      ArrowLeft: (i + tabs.length - 1) % tabs.length,
      ArrowRight: (i + 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    selectStep(next);
    tabs[next].focus();
  });
});
selectStep(0);
workflow.hidden = false;

const systemTheme = matchMedia("(prefers-color-scheme: dark)");
const picker = document.querySelector(".theme-picker");
const choices = [...picker.querySelectorAll("button")];

function applyTheme(preference) {
  root.dataset.preference = preference;
  root.dataset.theme = preference === "auto"
    ? (systemTheme.matches ? "dark" : "light")
    : preference;
  for (const choice of choices) {
    choice.setAttribute("aria-pressed", String(choice.dataset.themeChoice === preference));
  }
  syncPreviewTheme();
  updateReadingLocation();
  for (const link of document.querySelectorAll(".film-languages a")) {
    link.search = "?theme=" + preference;
  }
}

for (const choice of choices) {
  choice.addEventListener("click", () => {
    const preference = choice.dataset.themeChoice;
    try { localStorage.setItem("edhampy-theme", preference); } catch { /* Optional persistence. */ }
    const url = new URL(location.href);
    if (url.searchParams.has("theme")) {
      url.searchParams.set("theme", preference);
      try { history.replaceState(null, "", url); } catch { /* Offline preview. */ }
    }
    applyTheme(preference);
    picker.open = false;
    picker.querySelector("summary").focus();
  });
}
systemTheme.addEventListener("change", () => {
  if (root.dataset.preference === "auto") applyTheme("auto");
});
document.addEventListener("click", event => {
  if (!picker.contains(event.target)) picker.open = false;
});
picker.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    picker.open = false;
    picker.querySelector("summary").focus();
  }
});
picker.hidden = false;

const preview = document.querySelector(".film-preview");
const inlineMovie = preview.querySelector("video");
const openingAudio = preview.querySelector("audio");
const previewFrame = preview.querySelector(".preview-frame");
const inlinePlay = preview.querySelector(".preview-toggle");
const inlineSound = preview.querySelector(".preview-sound");
const inlineLink = preview.querySelector(".preview-link");
const gate = document.getElementById("film-gate");
const home = preview.parentElement;
const enter = preview.querySelector(".film-enter");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

let inlineAttempt = 0;
let closeTimer;
let entering = false;
let media = inlineMovie;
let openingScene;
let renderOpening;
let openingFrame;

function useMedia(player) {
  media = player;
  inlinePlay.setAttribute("aria-controls", player.id);
  inlineSound.setAttribute("aria-controls", player.id);
  updateInlineSound();
}

function startOpeningScene() {
  if (typeof createOpeningScene !== "function" || !openingAudio.canPlayType("audio/mp4")) return;
  const scene = preview.querySelector(".opening-scene").content.firstElementChild.cloneNode(true);
  scene.setAttribute("aria-label", inlineMovie.getAttribute("aria-label"));
  previewFrame.append(scene);
  try {
    const render = createOpeningScene(scene);
    render(0);
    openingScene = scene;
    renderOpening = render;
    scene.dataset.ready = "true";
    useMedia(openingAudio);
  } catch {
    scene.remove();
  }
}

function drawOpeningFrame() {
  if (!renderOpening) return;
  renderOpening(openingAudio.currentTime);
  if (!openingAudio.paused && !openingAudio.ended) {
    openingFrame = requestAnimationFrame(drawOpeningFrame);
  }
}

function restoreInlineMovie() {
  if (!openingScene) return;
  openingScene.remove();
  openingScene = null;
  renderOpening = null;
  useMedia(inlineMovie);
}

function previewState(state) {
  preview.dataset.state = state;
  const action = {idle: "play", loading: "cancelLoading", playing: "pause", paused: "resume", ended: "replay"}[state];
  const text = state === "idle" && gate.open ? inlinePlay.dataset.soundPlay : inlinePlay.dataset[action];
  inlinePlay.querySelector("span").textContent = text;
  const label = text + " · Eat Ham Pie";
  inlinePlay.title = label;
  inlinePlay.setAttribute("aria-label", label);
}

function resetMovie() {
  ++inlineAttempt;
  cancelAnimationFrame(openingFrame);
  media.pause();
  if (media.hasAttribute("src")) {
    media.removeAttribute("src");
    media.load();
  }
  if (renderOpening) renderOpening(0);
}

function syncPreviewTheme() {
  const theme = root.dataset.theme;
  if (preview.dataset.filmTheme === theme && preview.dataset.initialized) return;
  resetMovie();
  inlineMovie.poster = "assets/eat-ham-pie-" + theme + ".webp";
  preview.dataset.filmTheme = theme;
  preview.dataset.initialized = "true";
  inlineLink.href = "assets/eat-ham-pie-" + theme + ".mp4";
  inlineLink.hidden = true;
  inlinePlay.hidden = false;
  inlineSound.hidden = false;
  previewState("idle");
}

function inlineFallback() {
  resetMovie();
  previewState("idle");
  if (media === openingAudio) {
    restoreInlineMovie();
    return;
  }
  inlineLink.textContent = inlineLink.dataset.open;
  inlineLink.setAttribute("aria-label", inlineLink.dataset.open + " · Eat Ham Pie");
  inlineLink.hidden = false;
  if (document.activeElement === inlinePlay) inlineLink.focus({preventScroll:true});
  inlinePlay.hidden = true;
  inlineSound.hidden = true;
}

function toggleInline() {
  if (inlinePlay.hidden || entering) return;
  if (preview.dataset.state === "loading") {
    resetMovie();
    previewState("idle");
    return;
  }
  const attempt = ++inlineAttempt;
  if (!media.paused) {
    media.pause();
    previewState("paused");
    return;
  }
  if (!media.hasAttribute("src")) {
    const source = media === openingAudio ? openingAudio.dataset.src : inlineLink.href;
    if (gate.open) media.muted = false;
    media.src = source;
  }
  if (media.ended) media.currentTime = 0;
  previewState("loading");
  media.play().catch(() => {
    if (attempt === inlineAttempt) inlineFallback();
  });
}

function updateInlineSound() {
  const label = media.muted ? inlineSound.dataset.unmute : inlineSound.dataset.mute;
  inlineSound.title = label;
  inlineSound.setAttribute("aria-label", label);
  inlineSound.dataset.muted = String(media.muted);
}

inlinePlay.addEventListener("click", toggleInline);
previewFrame.addEventListener("click", toggleInline);
inlineSound.addEventListener("click", () => { media.muted = !media.muted; });
for (const player of [inlineMovie, openingAudio]) {
  player.addEventListener("volumechange", () => {
    if (player === media) updateInlineSound();
  });
  player.addEventListener("playing", () => {
    if (player !== media) return;
    if (document.hidden) media.pause();
    else if (!media.paused) {
      previewState("playing");
      cancelAnimationFrame(openingFrame);
      drawOpeningFrame();
    }
  });
  player.addEventListener("pause", () => {
    if (player !== media) return;
    cancelAnimationFrame(openingFrame);
    if (media.paused && !media.ended && media.hasAttribute("src") && !inlinePlay.hidden) {
      drawOpeningFrame();
      previewState("paused");
    }
  });
  player.addEventListener("ended", () => {
    if (player !== media) return;
    cancelAnimationFrame(openingFrame);
    drawOpeningFrame();
    previewState("ended");
    if (gate.open) enterSite();
  });
  player.addEventListener("error", () => {
    if (player === media && player.error && player.hasAttribute("src")) inlineFallback();
  });
}
updateInlineSound();
applyTheme(root.dataset.preference);

function finishEntry() {
  if (!gate.open) return;
  clearTimeout(closeTimer);
  gate.close();
  entering = false;
  gate.classList.remove("is-leaving");
  root.classList.remove("film-gate-open");
  home.append(preview);
  resetMovie();
  restoreInlineMovie();
  previewState("idle");
  const heading = document.getElementById("hero-title");
  heading.setAttribute("tabindex", "-1");
  heading.focus({preventScroll:true});
}

function enterSite() {
  if (!gate.open || entering) return;
  entering = true;
  ++inlineAttempt;
  media.pause();
  window.scrollTo({top:0, behavior:"instant"});
  if (reducedMotion.matches) {
    finishEntry();
    return;
  }
  if (document.startViewTransition) {
    document.startViewTransition(finishEntry);
    return;
  }
  gate.classList.add("is-leaving");
  closeTimer = setTimeout(finishEntry, 360);
}

enter.addEventListener("click", enterSite);
gate.addEventListener("cancel", event => {
  event.preventDefault();
  enterSite();
});
gate.addEventListener("transitionend", event => {
  if (event.target === gate && gate.classList.contains("is-leaving")) finishEntry();
});
reducedMotion.addEventListener("change", () => {
  if (reducedMotion.matches && gate.classList.contains("is-leaving")) finishEntry();
});

const incoming = new URL(location.href);
const skipEntry = incoming.searchParams.get("intro") === "skip";
if (skipEntry) {
  incoming.searchParams.delete("intro");
  try { history.replaceState(null, "", incoming); } catch { /* Local-file navigation. */ }
}
const historyReturn = performance.getEntriesByType("navigation")[0]?.type === "back_forward";
if (!skipEntry && !location.hash && !historyReturn && typeof gate.showModal === "function") {
  document.body.append(gate);
  gate.append(preview);
  gate.showModal();
  root.classList.add("film-gate-open");
  startOpeningScene();
  previewState("idle");
  enter.focus({preventScroll:true});
}

document.addEventListener("visibilitychange", () => {
  if (document.hidden) media.pause();
});
window.addEventListener("pagehide", () => media.pause());
