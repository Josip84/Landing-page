const slides = document.getElementById("slides");
const slideSections = Array.from(document.querySelectorAll(".slide"));
const navLinks = Array.from(document.querySelectorAll("[data-slide]"));
const dotNav = document.getElementById("dotNav");
const prevBtn = document.getElementById("prevBtn");
const nextBtn = document.getElementById("nextBtn");
const slider = document.getElementById("slider");
const navCollapseElement = document.getElementById("mainNav");

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const total = slideSections.length;
const slideIds = slideSections.map((section) => section.id);
const dotButtons = [];

let currentIndex = 0;
let isTransitioning = false;
let queuedRequest = null;
let transitionFallback = null;

const navCollapse = window.bootstrap && navCollapseElement
  ? window.bootstrap.Collapse.getOrCreateInstance(navCollapseElement, { toggle: false })
  : null;

function clampIndex(i) {
  return Math.max(0, Math.min(i, total - 1));
}

function getIndexFromHash(hashValue) {
  const normalized = String(hashValue || "").replace(/^#/, "");
  const found = slideIds.indexOf(normalized);
  return found >= 0 ? found : 0;
}

function updateHash(index, replace = false) {
  const targetHash = `#${slideIds[index]}`;
  if (window.location.hash === targetHash) return;
  if (replace) {
    window.history.replaceState({ slide: slideIds[index] }, "", targetHash);
    return;
  }
  window.history.pushState({ slide: slideIds[index] }, "", targetHash);
}

function updateActiveUi(index) {
  navLinks.forEach((link, idx) => {
    const isActive = idx === index;
    link.classList.toggle("active", isActive);
    if (isActive) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });

  dotButtons.forEach((dot, idx) => {
    const isActive = idx === index;
    dot.classList.toggle("active", isActive);
    dot.setAttribute("aria-current", isActive ? "true" : "false");
  });

  slideSections.forEach((section, idx) => {
    section.setAttribute("aria-hidden", idx === index ? "false" : "true");
  });
}

function focusSlideTitle(index) {
  const title = slideSections[index]?.querySelector(".slide-title");
  if (!title) return;
  try {
    title.focus({ preventScroll: true });
  } catch (error) {
    title.focus();
  }
}

function setTransitioningState(locked) {
  isTransitioning = locked;
  document.body.classList.toggle("is-transitioning", locked);
  prevBtn.disabled = locked;
  nextBtn.disabled = locked;
}

function transitionDurationMs() {
  if (reducedMotion.matches) return 0;
  const durationText = window.getComputedStyle(slides).transitionDuration || "0s";
  const firstDuration = durationText.split(",")[0].trim();
  if (firstDuration.endsWith("ms")) return Number.parseFloat(firstDuration);
  if (firstDuration.endsWith("s")) return Number.parseFloat(firstDuration) * 1000;
  return 0;
}

function finalizeTransition() {
  if (!isTransitioning) return;
  clearTimeout(transitionFallback);
  transitionFallback = null;
  setTransitioningState(false);

  if (queuedRequest) {
    const nextRequest = queuedRequest;
    queuedRequest = null;
    goToSlide(nextRequest.index, nextRequest.options);
    return;
  }

  focusSlideTitle(currentIndex);
}

function goToSlide(targetIndex, options = {}) {
  const nextIndex = clampIndex(targetIndex);
  const previousIndex = currentIndex;
  const changed = nextIndex !== currentIndex;

  if (isTransitioning) {
    queuedRequest = { index: nextIndex, options };
    return;
  }

  currentIndex = nextIndex;
  slides.style.transform = `translateX(-${currentIndex * 100}vw)`;
  updateActiveUi(currentIndex);

  if (options.updateHash !== false) {
    updateHash(currentIndex, options.replaceHash === true);
  }

  if (!changed) {
    if (options.focus !== false) focusSlideTitle(currentIndex);
    return;
  }

  const shouldAnimate = !options.instant && transitionDurationMs() > 0;
  if (!shouldAnimate) {
    if (options.focus !== false) focusSlideTitle(currentIndex);
    return;
  }

  setTransitioningState(true);
  clearTimeout(transitionFallback);
  transitionFallback = window.setTimeout(finalizeTransition, transitionDurationMs() + 120);
}

function nextSlide() {
  goToSlide(currentIndex + 1);
}

function prevSlide() {
  goToSlide(currentIndex - 1);
}

slides.addEventListener("transitionend", (event) => {
  if (event.propertyName !== "transform") return;
  finalizeTransition();
});

navLinks.forEach((link) => {
  link.addEventListener("click", (event) => {
    event.preventDefault();
    if (isTransitioning) return;
    const target = Number(link.dataset.slide);
    goToSlide(target);
    if (navCollapse) navCollapse.hide();
  });
});

nextBtn.addEventListener("click", () => {
  if (isTransitioning) return;
  nextSlide();
});

prevBtn.addEventListener("click", () => {
  if (isTransitioning) return;
  prevSlide();
});

document.addEventListener("keydown", (event) => {
  const activeTag = document.activeElement?.tagName;
  if (activeTag === "INPUT" || activeTag === "TEXTAREA" || activeTag === "SELECT") return;
  if (isTransitioning) return;
  if (event.key === "ArrowRight") nextSlide();
  if (event.key === "ArrowLeft") prevSlide();
});

let startX = 0;
let endX = 0;

slider.addEventListener("touchstart", (event) => {
  startX = event.changedTouches[0].clientX;
}, { passive: true });

slider.addEventListener("touchend", (event) => {
  if (isTransitioning) return;
  endX = event.changedTouches[0].clientX;
  const distance = startX - endX;
  if (Math.abs(distance) < 50) return;
  if (distance > 0) nextSlide();
  else prevSlide();
}, { passive: true });

for (let i = 0; i < total; i++) {
  const dot = document.createElement("button");
  dot.className = "dot-btn";
  dot.type = "button";
  dot.setAttribute("aria-label", `Go to ${slideIds[i]} section`);
  dot.setAttribute("aria-current", "false");
  dot.addEventListener("click", () => {
    if (isTransitioning) return;
    goToSlide(i);
  });
  dotButtons.push(dot);
  dotNav.appendChild(dot);
}

window.addEventListener("popstate", () => {
  const indexFromUrl = getIndexFromHash(window.location.hash);
  goToSlide(indexFromUrl, { updateHash: false });
});

window.addEventListener("hashchange", () => {
  const indexFromUrl = getIndexFromHash(window.location.hash);
  goToSlide(indexFromUrl, { updateHash: false });
});

const initialIndex = getIndexFromHash(window.location.hash);
goToSlide(initialIndex, { replaceHash: true, instant: true, focus: false });
