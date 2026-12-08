const API_BASE = "https://mental-health-predictor-l1ux.onrender.com/";

const KNOWN_COUNTRIES = [
  "India",
  "USA",
  "Canada",
  "Australia",
  "UK",
  "Germany",
  "Mexico",
  "Turkey",
  "France",
  "Other",
];

const STEP_TITLES = {
  1: "About you",
  2: "Screen habits",
  3: "Routine and stress",
};

const SLIDER_CONFIG = [
  {
    id: "Age",
    format: (val) => `${Math.round(val)} years`,
  },
  {
    id: "Avg_Daily_Usage_Hours",
    format: (val) => `${val.toFixed(1)} hrs / day`,
  },
  {
    id: "Daily_Unlocks",
    format: (val) => `${Math.round(val)} unlocks / day`,
  },
  {
    id: "Study_Hours",
    format: (val) => `${val.toFixed(1)} hrs / day`,
  },
  {
    id: "Physical_Activity_Hours",
    format: (val) => `${val.toFixed(1)} ${Math.abs(val - 1) < 0.05 ? "hr" : "hrs"} / day`,
  },
  {
    id: "Sleep_Hours_Per_Night",
    format: (val) => `${val.toFixed(1)} hrs / night`,
  },
];

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

let currentStep = 1;
const totalSteps = 3;

const form = document.getElementById("predictor-form");
const stepFieldsets = Array.from(document.querySelectorAll(".form-step"));
const stepPills = Array.from(document.querySelectorAll(".step-pill"));
const stepCounterEl = document.getElementById("step-counter");
const stepTitleInlineEl = document.getElementById("step-title-inline");
const progressBarEl = document.getElementById("progress-bar");
const progressFillEl = document.getElementById("progress-fill");
const backBtn = document.getElementById("back-btn");
const nextBtn = document.getElementById("next-btn");
const predictBtn = document.getElementById("predict-btn");
const errorBoxEl = document.getElementById("error-box");
const errorMessageEl = document.getElementById("error-message");

const resultSectionEl = document.getElementById("result-section");
const gaugeArcEl = document.getElementById("gauge-arc");
const scoreValueEl = document.getElementById("score-value");
const bandPillEl = document.getElementById("band-pill");
const resultHeadingEl = document.getElementById("result-heading");
const bandExplanationEl = document.getElementById("band-explanation");
const habitTipsListEl = document.getElementById("habit-tips-list");
const editAnswersBtn = document.getElementById("edit-answers-btn");

const navToggleBtn = document.getElementById("nav-toggle");
const navMenuEl = document.getElementById("nav-menu");
const fxLayer = document.getElementById("fx-layer");

/* Mobile Navigation */
if (navToggleBtn && navMenuEl) {
  navToggleBtn.addEventListener("click", () => {
    const open = navMenuEl.classList.toggle("is-open");
    navToggleBtn.setAttribute("aria-expanded", String(open));
  });

  navMenuEl.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      navMenuEl.classList.remove("is-open");
      navToggleBtn.setAttribute("aria-expanded", "false");
    });
  });
}

/* Range Sliders with Live Friendly Units & Track Fill */
function updateSliderVisual(slider, formatFn) {
  const min = Number(slider.min);
  const max = Number(slider.max);
  const val = Number(slider.value);
  const pct = max > min ? ((val - min) / (max - min)) * 100 : 0;
  slider.style.setProperty("--fill-pct", `${pct}%`);

  const output = document.getElementById(`${slider.id}-output`);
  if (output) {
    output.textContent = formatFn(val);
  }
}

function initSliders() {
  for (const cfg of SLIDER_CONFIG) {
    const slider = document.getElementById(cfg.id);
    if (!slider) continue;
    updateSliderVisual(slider, cfg.format);
    slider.addEventListener("input", () => updateSliderVisual(slider, cfg.format));
  }
}

/* Searchable Country Combobox */
function initCountryCombobox() {
  const combobox = document.getElementById("country-combobox");
  const searchInput = document.getElementById("country-search");
  const hiddenInput = document.getElementById("Country");
  const listbox = document.getElementById("country-listbox");
  const toggleBtn = document.getElementById("country-toggle");

  if (!combobox || !searchInput || !hiddenInput || !listbox) return;

  let isOpen = false;
  let highlightedIndex = -1;
  let filteredOptions = [...KNOWN_COUNTRIES];

  function renderList(query = "") {
    const q = query.trim().toLowerCase();
    filteredOptions = KNOWN_COUNTRIES.filter((country) =>
      country.toLowerCase().includes(q)
    );

    if (filteredOptions.length === 0) {
      filteredOptions = ["Other"];
    }

    listbox.innerHTML = "";
    if (q && !KNOWN_COUNTRIES.some((c) => c.toLowerCase().includes(q))) {
      const note = document.createElement("li");
      note.className = "combobox-note";
      note.textContent = `Not in top 9 countries — select "Other"`;
      listbox.appendChild(note);
    }

    filteredOptions.forEach((country, idx) => {
      const li = document.createElement("li");
      li.className = "combobox-option";
      li.id = `country-opt-${idx}`;
      li.setAttribute("role", "option");
      const selected = hiddenInput.value === country;
      li.setAttribute("aria-selected", String(selected));
      if (selected) li.classList.add("is-selected");
      if (idx === highlightedIndex) li.classList.add("is-highlighted");
      li.textContent = country;

      li.addEventListener("mousedown", (e) => {
        e.preventDefault();
        selectCountry(country);
      });

      listbox.appendChild(li);
    });
  }

  function openList(showAll = false) {
    isOpen = true;
    highlightedIndex = -1;
    renderList(showAll ? "" : searchInput.value);
    listbox.classList.remove("hidden");
    searchInput.setAttribute("aria-expanded", "true");
  }

  function closeList() {
    isOpen = false;
    highlightedIndex = -1;
    listbox.classList.add("hidden");
    searchInput.setAttribute("aria-expanded", "false");
    searchInput.setAttribute("aria-activedescendant", "");
  }

  function selectCountry(country) {
    hiddenInput.value = country;
    searchInput.value = country;
    closeList();
  }

  function commitTypedCountry() {
    const typed = searchInput.value.trim();
    const match = KNOWN_COUNTRIES.find(
      (c) => c.toLowerCase() === typed.toLowerCase()
    );
    const resolved = match || (typed ? "Other" : hiddenInput.value || "India");
    hiddenInput.value = resolved;
    searchInput.value = resolved;
  }

  searchInput.addEventListener("focus", () => {
    openList(true);
  });

  searchInput.addEventListener("input", () => {
    highlightedIndex = 0;
    if (!isOpen) isOpen = true;
    renderList(searchInput.value);
    listbox.classList.remove("hidden");
    searchInput.setAttribute("aria-expanded", "true");
  });

  searchInput.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!isOpen) openList(true);
      highlightedIndex = Math.min(highlightedIndex + 1, filteredOptions.length - 1);
      renderList(searchInput.value);
      const active = document.getElementById(`country-opt-${highlightedIndex}`);
      if (active) {
        searchInput.setAttribute("aria-activedescendant", active.id);
        active.scrollIntoView({ block: "nearest" });
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      highlightedIndex = Math.max(highlightedIndex - 1, 0);
      renderList(searchInput.value);
      const active = document.getElementById(`country-opt-${highlightedIndex}`);
      if (active) {
        searchInput.setAttribute("aria-activedescendant", active.id);
        active.scrollIntoView({ block: "nearest" });
      }
    } else if (e.key === "Enter") {
      if (isOpen) {
        e.preventDefault();
        const chosen =
          filteredOptions[highlightedIndex >= 0 ? highlightedIndex : 0] || "Other";
        selectCountry(chosen);
      }
    } else if (e.key === "Escape") {
      closeList();
      searchInput.value = hiddenInput.value;
    }
  });

  searchInput.addEventListener("blur", () => {
    setTimeout(() => {
      commitTypedCountry();
      closeList();
    }, 120);
  });

  if (toggleBtn) {
    toggleBtn.addEventListener("mousedown", (e) => {
      e.preventDefault();
      if (isOpen) {
        closeList();
      } else {
        searchInput.focus();
        openList(true);
      }
    });
  }
}

/* 3-Step Wizard Navigation */
function showError(msg) {
  errorMessageEl.textContent = msg;
  errorBoxEl.classList.remove("hidden");
}

function clearError() {
  errorMessageEl.textContent = "";
  errorBoxEl.classList.add("hidden");
}

function goToStep(step) {
  currentStep = Math.min(Math.max(step, 1), totalSteps);
  clearError();

  stepFieldsets.forEach((fs) => {
    const fsStep = Number(fs.dataset.step);
    const active = fsStep === currentStep;
    fs.hidden = !active;
    fs.classList.toggle("is-active", active);
  });

  stepPills.forEach((pill) => {
    const pillStep = Number(pill.dataset.stepIndicator);
    pill.classList.toggle("is-active", pillStep === currentStep);
    pill.classList.toggle("is-done", pillStep < currentStep);
  });

  stepCounterEl.textContent = `Step ${currentStep} of ${totalSteps}`;
  stepTitleInlineEl.textContent = STEP_TITLES[currentStep];
  progressBarEl.setAttribute("aria-valuenow", String(currentStep));
  progressFillEl.style.width = `${(currentStep / totalSteps) * 100}%`;

  backBtn.classList.toggle("hidden", currentStep === 1);
  nextBtn.classList.toggle("hidden", currentStep === totalSteps);
  predictBtn.classList.toggle("hidden", currentStep !== totalSteps);
}

backBtn.addEventListener("click", () => {
  goToStep(currentStep - 1);
});

nextBtn.addEventListener("click", () => {
  goToStep(currentStep + 1);
});

/* Loading State */
function setLoading(isLoading) {
  predictBtn.disabled = isLoading;
  backBtn.disabled = isLoading;
  predictBtn.classList.toggle("loading", isLoading);
  const label = predictBtn.querySelector(".btn-label");
  if (label) {
    label.textContent = isLoading ? "Calculating..." : "See my wellness score";
  }
}

/* Score Bands & Habit-Based General Tips */
function getBandDetails(score) {
  if (score < 5.0) {
    return {
      label: "Low",
      pillClass: "band-low",
      arcColor: "#B18CF0",
      heading: "Your routine may be feeling heavy right now",
      explanation:
        "This estimate lands in the Low band (below 5.0). Elevated stress, heavy screen exposure, or short sleep can make each day feel harder to recover from.",
    };
  }
  if (score < 7.0) {
    return {
      label: "Moderate",
      pillClass: "band-moderate",
      arcColor: "#1A5CD0",
      heading: "A steady middle ground with room to breathe",
      explanation:
        "This estimate lands in the Moderate band (5.0 to 6.99). Some parts of your daily routine are supporting you, while a few small tweaks could free up more calm.",
    };
  }
  return {
    label: "Strong",
    pillClass: "band-strong",
    arcColor: "#1A5CD0",
    heading: "Your daily habits are giving you solid support",
    explanation:
      "This estimate lands in the Strong band (7.0 and above). Your balance across rest, movement, screen time, and stress looks supportive right now.",
  };
}

function buildGeneralHabitTips(payload) {
  const tips = [];

  if (payload.Sleep_Hours_Per_Night < 7) {
    tips.push({
      title: "Protect your sleep window",
      body: `You logged ${payload.Sleep_Hours_Per_Night.toFixed(1)} hrs of sleep. Even adding 30–45 minutes of consistent wind-down time before bed can help restore focus.`,
    });
  } else if (payload.Sleep_Hours_Per_Night > 9.5) {
    tips.push({
      title: "Keep a steady wake-up anchor",
      body: `You logged ${payload.Sleep_Hours_Per_Night.toFixed(1)} hrs of sleep. A consistent morning wake time and early daylight can help keep daytime energy steady.`,
    });
  }

  if (payload.Avg_Daily_Usage_Hours >= 5 || payload.Daily_Unlocks >= 80) {
    tips.push({
      title: "Soften the scroll cycle",
      body: `With ${payload.Avg_Daily_Usage_Hours.toFixed(1)} hrs and ${payload.Daily_Unlocks} daily unlocks on ${payload.Most_Used_Platform}, try batching notifications or setting a 20-minute screen-free buffer before sleep.`,
    });
  }

  if (payload.Physical_Activity_Hours < 0.75) {
    tips.push({
      title: "Add a gentle movement break",
      body: `A short 15-minute walk outdoors or light stretching between study blocks is an easy way to build on your current ${payload.Physical_Activity_Hours.toFixed(1)} hr activity time.`,
    });
  }

  if (payload.Stress_Level === "High" || payload.Stress_Level === "Very High") {
    tips.push({
      title: "Break pressure into smaller pieces",
      body: `When stress feels ${payload.Stress_Level.toLowerCase()}, try working in calm 25-minute blocks with brief pauses, and consider checking in with a friend or campus counselor.`,
    });
  }

  if (payload.Study_Hours >= 8) {
    tips.push({
      title: "Schedule real rest between study blocks",
      body: `${payload.Study_Hours.toFixed(1)} hrs of daily study is a big load—stepping away from your desk for meals and short breaks protects retention and mood.`,
    });
  }

  const fallbackPool = [
    {
      title: "Keep your anchors steady",
      body: "Protecting your sleep schedule and short offline breaks helps preserve your current rhythm during busy exam weeks.",
    },
    {
      title: "Stay connected offline",
      body: "Spending a few minutes in person with classmates, friends, or family adds grounding that passive scrolling cannot replace.",
    },
    {
      title: "Check in with yourself weekly",
      body: "Noticing shifts in sleep, stress, or phone pickups early makes it easier to adjust gently before burnout builds.",
    },
  ];

  for (const fallback of fallbackPool) {
    if (tips.length >= 3) break;
    tips.push(fallback);
  }

  return tips.slice(0, 3);
}

/* Circular Gauge Animation */
function animateGauge(targetScore, arcColor) {
  const circumference = 2 * Math.PI * 74; // r = 74 -> ~464.96
  const clamped = Math.min(Math.max(targetScore, 0), 10);
  const targetOffset = circumference * (1 - clamped / 10);

  gaugeArcEl.style.stroke = arcColor;
  gaugeArcEl.style.strokeDasharray = String(circumference);

  if (prefersReducedMotion.matches) {
    gaugeArcEl.style.strokeDashoffset = String(targetOffset);
    scoreValueEl.textContent = targetScore.toFixed(2);
    return;
  }

  gaugeArcEl.style.strokeDashoffset = String(circumference);
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      gaugeArcEl.style.strokeDashoffset = String(targetOffset);
    });
  });

  const duration = 850;
  const start = performance.now();
  function tick(now) {
    const elapsed = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - elapsed, 3);
    scoreValueEl.textContent = (targetScore * eased).toFixed(2);
    if (elapsed < 1) {
      requestAnimationFrame(tick);
    } else {
      scoreValueEl.textContent = targetScore.toFixed(2);
    }
  }
  requestAnimationFrame(tick);
}

function renderResult(score, payload) {
  const band = getBandDetails(score);

  bandPillEl.textContent = `${band.label} band`;
  bandPillEl.className = `band-pill ${band.pillClass}`;
  resultHeadingEl.textContent = band.heading;
  bandExplanationEl.textContent = band.explanation;

  const tips = buildGeneralHabitTips(payload);
  habitTipsListEl.innerHTML = "";
  tips.forEach((tip) => {
    const li = document.createElement("li");
    li.className = "habit-tip-item";
    const strong = document.createElement("strong");
    strong.textContent = tip.title;
    const p = document.createElement("p");
    p.textContent = tip.body;
    li.append(strong, p);
    habitTipsListEl.appendChild(li);
  });

  resultSectionEl.classList.remove("hidden");
  animateGauge(score, band.arcColor);

  if (window.ScrollTrigger && typeof window.ScrollTrigger.refresh === "function") {
    window.ScrollTrigger.refresh();
  }

  resultSectionEl.scrollIntoView({
    behavior: prefersReducedMotion.matches ? "auto" : "smooth",
    block: "start",
  });
}

/* Payload Builder & API Error Formatter */
function collectPayload() {
  const fd = new FormData(form);
  const countryRaw = String(fd.get("Country") || "India").trim();
  const countryMatch = KNOWN_COUNTRIES.find(
    (c) => c.toLowerCase() === countryRaw.toLowerCase()
  );

  return {
    Age: parseInt(String(fd.get("Age")), 10),
    Gender: String(fd.get("Gender")),
    Country: countryMatch || "Other",
    Academic_Level: String(fd.get("Academic_Level")),
    Most_Used_Platform: String(fd.get("Most_Used_Platform")),
    Purpose_of_Use: String(fd.get("Purpose_of_Use")),
    Avg_Daily_Usage_Hours: parseFloat(String(fd.get("Avg_Daily_Usage_Hours"))),
    Daily_Unlocks: parseInt(String(fd.get("Daily_Unlocks")), 10),
    Study_Hours: parseFloat(String(fd.get("Study_Hours"))),
    Physical_Activity_Hours: parseFloat(String(fd.get("Physical_Activity_Hours"))),
    Sleep_Hours_Per_Night: parseFloat(String(fd.get("Sleep_Hours_Per_Night"))),
    Stress_Level: String(fd.get("Stress_Level")),
  };
}

function formatApiError(data, statusCode) {
  if (data && Array.isArray(data.detail)) {
    return data.detail
      .map((err) => {
        const field = Array.isArray(err.loc) ? err.loc[err.loc.length - 1] : "input";
        return `${field}: ${err.msg}`;
      })
      .join(" | ");
  }
  if (data && typeof data.detail === "string") {
    return data.detail;
  }
  return `Request failed with status ${statusCode}.`;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearError();

  const payload = collectPayload();
  setLoading(true);

  try {
    const response = await fetch(`${API_BASE}/predict`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(formatApiError(data, response.status));
    }

    if (typeof data?.predicted_mental_health_score !== "number") {
      throw new Error("Unexpected response format from the prediction API.");
    }

    renderResult(data.predicted_mental_health_score, payload);
  } catch (err) {
    if (err instanceof TypeError) {
      showError(
        `Could not connect to the backend at ${API_BASE}. Make sure the FastAPI server is running.`
      );
    } else {
      showError(err.message || "Could not complete your prediction request.");
    }
  } finally {
    setLoading(false);
  }
});

if (editAnswersBtn) {
  editAnswersBtn.addEventListener("click", () => {
    goToStep(1);
    document.getElementById("check-in")?.scrollIntoView({
      behavior: prefersReducedMotion.matches ? "auto" : "smooth",
    });
  });
}

/* Scroll Reveals */
function initScrollReveals() {
  const items = document.querySelectorAll(".reveal");
  if (prefersReducedMotion.matches || !("IntersectionObserver" in window)) {
    items.forEach((el) => el.classList.add("is-visible"));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12 }
  );

  items.forEach((el) => observer.observe(el));
}

/* Non-blocking Sequential Click / Tap Ripple (max 1 active sequence) */
let isRippleActive = false;

function createRippleRing(x, y, onDone) {
  const ring = document.createElement("span");
  ring.className = "ripple-ring";
  ring.style.left = `${x}px`;
  ring.style.top = `${y}px`;
  ring.addEventListener(
    "animationend",
    () => {
      ring.remove();
      onDone();
    },
    { once: true }
  );
  fxLayer.appendChild(ring);
}

function startRippleSequence(x, y) {
  if (!fxLayer || prefersReducedMotion.matches || isRippleActive) return;

  isRippleActive = true;

  createRippleRing(x, y, () => {
    if (!fxLayer || prefersReducedMotion.matches) {
      isRippleActive = false;
      return;
    }
    createRippleRing(x, y, () => {
      isRippleActive = false;
    });
  });
}

prefersReducedMotion.addEventListener("change", () => {
  if (prefersReducedMotion.matches && fxLayer) {
    fxLayer.replaceChildren();
    isRippleActive = false;
  }
});

document.addEventListener("pointerdown", (e) => {
  if (e.pointerType === "mouse" && e.button !== 0) return;
  startRippleSequence(e.clientX, e.clientY);
});

/* 5-Card GSAP ScrollTrigger Playing-Card Carousel */
function initSelfCareCarousel() {
  const sectionEl = document.getElementById("self-care");
  const deckEl = document.getElementById("care-deck");
  if (!sectionEl || !deckEl) return;

  const cards = Array.from(deckEl.querySelectorAll(".care-card"));
  if (cards.length === 0) return;

  if (
    prefersReducedMotion.matches ||
    typeof window.gsap === "undefined" ||
    typeof window.ScrollTrigger === "undefined"
  ) {
    sectionEl.classList.remove("care-is-animated");
    return;
  }

  const gsap = window.gsap;
  const ScrollTrigger = window.ScrollTrigger;
  gsap.registerPlugin(ScrollTrigger);

  const TOTAL_CARDS = cards.length;
  const TOTAL_LOOPS = 1;
  const TOTAL_STEPS = TOTAL_CARDS * TOTAL_LOOPS; // 1 full loop across all 5 cards

  let cardSpacing = 240;

  function updateMetrics() {
    const w = window.innerWidth;
    if (w <= 720) {
      cardSpacing = Math.max(106, Math.round(w * 0.29));
    } else {
      cardSpacing = Math.min(245, Math.round(w * 0.2));
    }
  }

  function interpolateCard(absDist) {
    if (absDist <= 1) {
      return {
        scale: 1.1 - 0.35 * absDist,
        opacity: 1 - 0.3 * absDist,
      };
    }
    if (absDist <= 2) {
      const t = absDist - 1;
      return {
        scale: 0.75 - 0.25 * t,
        opacity: 0.7 - 0.3 * t,
      };
    }
    const t = Math.min((absDist - 2) / 0.5, 1);
    return {
      scale: 0.5 - 0.1 * t,
      opacity: 0.4 * (1 - t),
    };
  }

  const state = { virtualIndex: 0 };

  function renderDeck() {
    cards.forEach((card, i) => {
      const raw = i - state.virtualIndex + TOTAL_CARDS * 100 + TOTAL_CARDS / 2;
      const rel = (raw % TOTAL_CARDS) - TOTAL_CARDS / 2;
      const absDist = Math.abs(rel);
      const { scale, opacity } = interpolateCard(absDist);
      const x = rel * cardSpacing;
      const zIndex = Math.round(100 - absDist * 20);

      gsap.set(card, {
        xPercent: -50,
        yPercent: -50,
        x,
        scale,
        opacity,
        zIndex,
      });
    });
  }

  sectionEl.classList.add("care-is-animated");
  updateMetrics();
  renderDeck();

  ScrollTrigger.addEventListener("refreshInit", updateMetrics);

  const scrollTween = gsap.to(state, {
    virtualIndex: TOTAL_STEPS,
    ease: "none",
    onUpdate: renderDeck,
    scrollTrigger: {
      trigger: sectionEl,
      start: "top top",
      end: "+=100%",
      pin: true,
      pinSpacing: true,
      scrub: 0.3,
      anticipatePin: 1,
      invalidateOnRefresh: true,
      onRefresh: () => {
        updateMetrics();
        renderDeck();
      },
    },
  });

  window.addEventListener("load", () => ScrollTrigger.refresh());
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => ScrollTrigger.refresh());
  }

  const resultEl = document.getElementById("result-section");
  if (resultEl && "ResizeObserver" in window) {
    const ro = new ResizeObserver(() => ScrollTrigger.refresh());
    ro.observe(resultEl);
  }

  prefersReducedMotion.addEventListener("change", () => {
    if (prefersReducedMotion.matches) {
      scrollTween.scrollTrigger?.kill();
      scrollTween.kill();
      sectionEl.classList.remove("care-is-animated");
      cards.forEach((card) => gsap.set(card, { clearProps: "all" }));
      ScrollTrigger.refresh();
    }
  });
}

/* Initialize */
if (window.lucide && typeof window.lucide.createIcons === "function") {
  window.lucide.createIcons();
}
initSliders();
initCountryCombobox();
initScrollReveals();
initSelfCareCarousel();
goToStep(1);
