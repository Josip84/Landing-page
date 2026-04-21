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
    const isActive = idx === index;
    section.setAttribute("aria-hidden", isActive ? "false" : "true");
    section.classList.toggle("active-slide", isActive);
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
  window.scrollTo(0, 0);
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

// --- Gallery Slideshow Logic ---
const galleryImages = [
  "images/liedanzeiger/Ansicht-2.jpeg",
  "images/liedanzeiger/Kirchenraum_AnzeigeStart.jpg",
  "images/liedanzeiger/Bedienung-1.jpeg",
  "images/liedanzeiger/Bildschirmfoto-2024-04-01-um-19.54.34.png",
  "images/liedanzeiger/D75_9059-scaled.jpg",
  "images/liedanzeiger/DarstellunMitStrophen.jpeg",
  "images/liedanzeiger/Einfach_Text.png",
  "images/liedanzeiger/LAV4-3.png",
  "images/liedanzeiger/MehrBild2.jpg",
  "images/liedanzeiger/MehrBild3-1.jpg",
  "images/liedanzeiger/MehrBild3.jpg",
  "images/liedanzeiger/Text.png"
];

const homeGalleryMainImage = document.getElementById("homeGalleryMainImage");
const homeGalleryThumbs = document.getElementById("homeGalleryThumbs");
const homeGalleryPrev = document.getElementById("homeGalleryPrev");
const homeGalleryNext = document.getElementById("homeGalleryNext");

let currentGalleryIndex = 0;
let galleryInterval;

function updateGallery(index) {
  currentGalleryIndex = index;
  // Fade effect
  homeGalleryMainImage.style.opacity = 0.5;
  setTimeout(() => {
    homeGalleryMainImage.src = galleryImages[currentGalleryIndex];
    homeGalleryMainImage.style.opacity = 1;
  }, 150);

  // Update thumbs
  if (homeGalleryThumbs) {
    Array.from(homeGalleryThumbs.children).forEach((thumb, idx) => {
      if (idx === currentGalleryIndex) {
        thumb.classList.add("active");
        
        // Prevent layout shift: manually scroll container instead of native scrollIntoView
        const containerCenter = homeGalleryThumbs.offsetWidth / 2;
        const thumbCenter = thumb.offsetLeft + (thumb.offsetWidth / 2);
        homeGalleryThumbs.scrollTo({
          left: thumbCenter - containerCenter,
          behavior: 'smooth'
        });
      } else {
        thumb.classList.remove("active");
      }
    });
  }
}

function nextGalleryImage() {
  let nextIndex = (currentGalleryIndex + 1) % galleryImages.length;
  updateGallery(nextIndex);
}

function prevGalleryImage() {
  let prevIndex = (currentGalleryIndex - 1 + galleryImages.length) % galleryImages.length;
  updateGallery(prevIndex);
}

function startGallerySlideshow() {
  stopGallerySlideshow();
  galleryInterval = setInterval(nextGalleryImage, 3500);
}

function stopGallerySlideshow() {
  clearInterval(galleryInterval);
}

if (homeGalleryMainImage && homeGalleryThumbs) {
  // Add class for scoping CSS
  homeGalleryMainImage.classList.add("gallery-main");

  // Create thumbnails
  galleryImages.forEach((src, index) => {
    const img = document.createElement("img");
    img.src = src;
    img.className = "gallery-thumb";
    if (index === 0) img.classList.add("active");
    img.loading = "lazy";
    img.addEventListener("click", () => {
      stopGallerySlideshow();
      updateGallery(index);
      startGallerySlideshow(); // Restart timer after click
    });
    homeGalleryThumbs.appendChild(img);
  });

  if (homeGalleryPrev) {
    homeGalleryPrev.addEventListener("click", () => {
      stopGallerySlideshow();
      prevGalleryImage();
      startGallerySlideshow();
    });
  }

  if (homeGalleryNext) {
    homeGalleryNext.addEventListener("click", () => {
      stopGallerySlideshow();
      nextGalleryImage();
      startGallerySlideshow();
    });
  }

  // Pause on hover
  const homeGallery = document.getElementById("homeGallery");
  if (homeGallery) {
    homeGallery.addEventListener("mouseenter", stopGallerySlideshow);
    homeGallery.addEventListener("mouseleave", startGallerySlideshow);
    
    // For touch devices
    homeGallery.addEventListener("touchstart", stopGallerySlideshow, { passive: true });
    homeGallery.addEventListener("touchend", startGallerySlideshow, { passive: true });
  }

  // Set initial image
  homeGalleryMainImage.src = galleryImages[0];
  
  // Start slideshow
  startGallerySlideshow();
}

// --- Home Detailed Toggle logic ---
const toggleHomeDetails = document.getElementById("toggleHomeDetails");
const homeDetailsContent = document.getElementById("homeDetailsContent");

if (toggleHomeDetails && homeDetailsContent) {
  toggleHomeDetails.addEventListener("click", () => {
    const isCollapsed = homeDetailsContent.classList.contains("collapsed");
    if (isCollapsed) {
      homeDetailsContent.classList.remove("collapsed");
      toggleHomeDetails.textContent = "Weniger lesen...";
    } else {
      homeDetailsContent.classList.add("collapsed");
      toggleHomeDetails.textContent = "Mehr lesen...";
      // Optional: scroll back to the toggle section when collapsing
      toggleHomeDetails.closest('.home-details-toggle').scrollIntoView({ 
        behavior: 'smooth', 
        block: 'start' 
      });
    }
  });
}
