const state = {
  events: [],
  facets: { eras: [], types: [], regions: [] },
  activeEvent: null,
  user: null
};

const els = {
  search: document.querySelector("#searchInput"),
  era: document.querySelector("#eraFilter"),
  type: document.querySelector("#typeFilter"),
  region: document.querySelector("#regionFilter"),
  reset: document.querySelector("#resetBtn"),
  timeline: document.querySelector("#timelineList"),
  detail: document.querySelector("#detailPanel"),
  library: document.querySelector("#libraryGrid"),
  sources: document.querySelector("#sourcesGrid"),
  template: document.querySelector("#eventTemplate"),
  form: document.querySelector("#entryForm"),
  formStatus: document.querySelector("#formStatus"),
  spotlightBtn: document.querySelector("#spotlightBtn"),
  spotlightTitle: document.querySelector("#spotlightTitle"),
  spotlightText: document.querySelector("#spotlightText"),
  spotlightSource: document.querySelector("#spotlightSource"),
  totalCount: document.querySelector("#totalCount"),
  typeCount: document.querySelector("#typeCount"),
  regionCount: document.querySelector("#regionCount"),
  yearRange: document.querySelector("#yearRange"),
  authNav: document.querySelector("#authNav"),
  signinNotice: document.querySelector("#signinNotice")
};

const localImages = {
  manuscripts: "/assets/manuscripts.png",
  architecture: "/assets/architecture.png",
  routes: "/assets/routes.png",
  science: "/assets/science.png",
  library: "/assets/library.png",
  hero: "/assets/hero.png"
};

function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function imageForEvent(event) {
  const text = [
    event.title,
    event.type,
    event.place,
    ...(event.tags || [])
  ].join(" ").toLowerCase();

  if (/travel|route|map|ocean|trade|battuta|geography/.test(text)) return localImages.routes;
  if (/math|algebra|algorithm|science|medicine|astronomy|measurement|biruni|sina|khwarizmi/.test(text)) return localImages.science;
  if (/library|learning|education|manuscript|translation|scholar|qarawiyyin|timbuktu/.test(text)) return localImages.library;
  if (/architecture|mosque|dome|cairo|cordoba|istanbul|isfahan|taj|sinan|jerusalem|damascus|bursa/.test(text)) return localImages.architecture;
  if (/revelation|hijrah|abbasid|umayyad|fatimid|safavid|mughal|ottoman/.test(text)) return localImages.manuscripts;
  return localImages.hero;
}

function imageFallback(img) {
  img.addEventListener("error", () => {
    if (img.src.endsWith("/assets/hero.png")) return;
    img.src = localImages.hero;
    img.alt = "Local historical illustration";
  });
}

function option(label, value) {
  const item = document.createElement("option");
  item.value = value;
  item.textContent = label;
  return item;
}

function fillSelect(select, values, label) {
  select.innerHTML = "";
  select.append(option(`All ${label}`, "all"));
  values.forEach((value) => select.append(option(value, value)));
}

async function fetchJson(url, options) {
  const response = await fetch(url, options);
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || "Request failed.");
  }
  return data;
}

async function loadCurrentUser() {
  const data = await fetchJson("/api/auth/me");
  state.user = data.user;
  renderAuthState();
}

function renderAuthState() {
  if (state.user) {
    els.authNav.innerHTML = `
      <span class="nav-user">Hi, ${escapeHtml(state.user.name)}</span>
      <button class="nav-logout" id="signoutBtn" type="button">Sign Out</button>
    `;
    document.querySelector("#signoutBtn").addEventListener("click", signOut);
    els.form.removeAttribute("aria-disabled");
    els.form.querySelectorAll("input, textarea, button").forEach((field) => {
      field.disabled = false;
    });
    els.signinNotice.hidden = true;
    return;
  }

  els.authNav.innerHTML = `
    <a href="/signin.html">Sign In</a>
    <a class="nav-pill" href="/signup.html">Sign Up</a>
  `;
  els.form.setAttribute("aria-disabled", "true");
  els.form.querySelectorAll("input, textarea, button").forEach((field) => {
    field.disabled = true;
  });
  els.signinNotice.hidden = false;
}

async function signOut() {
  await fetchJson("/api/auth/signout", { method: "POST" });
  state.user = null;
  renderAuthState();
}

function queryString() {
  const params = new URLSearchParams({
    q: els.search.value,
    era: els.era.value || "all",
    type: els.type.value || "all",
    region: els.region.value || "all"
  });
  return params.toString();
}

async function loadEvents() {
  const data = await fetchJson(`/api/events?${queryString()}`);
  state.events = data.events;
  state.facets = data.facets;
  fillSelectIfEmpty();
  renderTimeline();
  renderLibrary();
}

function fillSelectIfEmpty() {
  if (!els.era.options.length) {
    fillSelect(els.era, state.facets.eras, "eras");
    fillSelect(els.type, state.facets.types, "types");
    fillSelect(els.region, state.facets.regions, "regions");
  }
}

function renderTimeline() {
  els.timeline.innerHTML = "";

  if (!state.events.length) {
    els.timeline.innerHTML = '<p class="summary">No entries match these filters.</p>';
    return;
  }

  state.events.forEach((event) => {
    const node = els.template.content.cloneNode(true);
    const button = node.querySelector(".card-button");
    const image = node.querySelector(".card-image");
    const date = node.querySelector(".date");
    const title = node.querySelector(".title");
    const summary = node.querySelector(".summary");
    const meta = node.querySelector(".meta");

    image.src = imageForEvent(event);
    image.alt = event.title;
    imageFallback(image);
    date.textContent = event.displayDate;
    title.textContent = event.title;
    summary.textContent = event.summary;
    meta.textContent = `${event.type} | ${event.region} | ${event.place}`;
    button.addEventListener("click", () => {
      window.location.href = `/topic.html?id=${encodeURIComponent(event.id)}`;
    });
    els.timeline.append(node);
  });
}

async function showDetail(id) {
  const event = await fetchJson(`/api/events/${encodeURIComponent(id)}`);
  state.activeEvent = event;
  const people = event.people || [];
  const tags = event.tags || [];
  els.detail.innerHTML = `
    <img class="detail-image" src="${imageForEvent(event)}" alt="${escapeHtml(event.title)}">
    <div class="detail-content">
      <p class="panel-label">${escapeHtml(event.displayDate)} | ${escapeHtml(event.type)}</p>
      <h3>${escapeHtml(event.title)}</h3>
      <p><strong>Place:</strong> ${escapeHtml(event.place)}</p>
      <p>${escapeHtml(event.details)}</p>
      <div class="chip-row">
        ${people.map((person) => `<span class="chip">${escapeHtml(person)}</span>`).join("")}
        ${tags.map((tag) => `<span class="chip">${escapeHtml(tag)}</span>`).join("")}
      </div>
      <p><strong>Display image:</strong> Local generated educational artwork.</p>
      <p><strong>Suggested public image/source credit:</strong> ${escapeHtml(event.imageCredit || "No image credit added yet.")}</p>
      <a class="detail-link" href="/topic.html?id=${encodeURIComponent(event.id)}">Read Full Page</a>
      ${event.image ? `<a class="detail-link" href="${escapeHtml(event.image)}" target="_blank" rel="noreferrer">Open Suggested Picture</a>` : ""}
      ${event.sourceUrl ? `<a class="detail-link" href="${escapeHtml(event.sourceUrl)}" target="_blank" rel="noreferrer">Open Information Source</a>` : ""}
    </div>
  `;
  imageFallback(els.detail.querySelector(".detail-image"));
}

function renderLibrary() {
  const chosen = state.events
    .slice(0, 9);

  els.library.innerHTML = chosen.map((event) => `
    <a class="library-card library-link-card" href="/topic.html?id=${encodeURIComponent(event.id)}">
      <img src="${imageForEvent(event)}" alt="${escapeHtml(event.title)}">
      <div>
        <p class="date">${escapeHtml(event.displayDate)}</p>
        <h3>${escapeHtml(event.title)}</h3>
        <p>${escapeHtml(event.summary)}</p>
        <span class="read-more-text">Read full page</span>
      </div>
    </a>
  `).join("");
  els.library.querySelectorAll("img").forEach(imageFallback);
}

async function loadStats() {
  const stats = await fetchJson("/api/stats");
  els.totalCount.textContent = stats.total;
  els.typeCount.textContent = Object.keys(stats.byType).length;
  els.regionCount.textContent = Object.keys(stats.byRegion).length;
  els.yearRange.textContent = `${stats.earliest.year}-${stats.latest.year}`;
}

async function loadSources() {
  const data = await fetchJson("/api/sources");
  els.sources.innerHTML = data.sources.map((source) => `
    <article class="source-card">
      <h3>${escapeHtml(source.name)}</h3>
      <p>${escapeHtml(source.bestFor)}</p>
      <p>${escapeHtml(source.useTip)}</p>
      <a href="${escapeHtml(source.url)}" target="_blank" rel="noreferrer">Open source</a>
    </article>
  `).join("");
}

async function loadSpotlight() {
  const event = await fetchJson("/api/spotlight");
  els.spotlightTitle.textContent = event.title;
  els.spotlightText.textContent = `${event.displayDate} | ${event.summary}`;
  els.spotlightSource.href = event.sourceUrl || "#timeline";
}

function debounce(callback, wait = 250) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => callback(...args), wait);
  };
}

async function saveEntry(formData) {
  const payload = Object.fromEntries(formData.entries());
  const entry = await fetchJson("/api/events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  els.form.reset();
  els.formStatus.textContent = `Saved: ${entry.title}`;
  fillSelect(els.era, [], "eras");
  fillSelect(els.type, [], "types");
  fillSelect(els.region, [], "regions");
  els.era.innerHTML = "";
  els.type.innerHTML = "";
  els.region.innerHTML = "";
  await loadEvents();
  await loadStats();
  showDetail(entry.id);
}

function bindEvents() {
  const refresh = debounce(loadEvents);
  els.search.addEventListener("input", refresh);
  [els.era, els.type, els.region].forEach((select) => {
    select.addEventListener("change", loadEvents);
  });
  els.reset.addEventListener("click", () => {
    els.search.value = "";
    els.era.value = "all";
    els.type.value = "all";
    els.region.value = "all";
    loadEvents();
  });
  els.spotlightBtn.addEventListener("click", loadSpotlight);
  els.form.addEventListener("submit", async (event) => {
    event.preventDefault();
    els.formStatus.textContent = "Saving...";
    try {
      await saveEntry(new FormData(els.form));
    } catch (error) {
      els.formStatus.textContent = error.message;
    }
  });
}

async function init() {
  bindEvents();
  await Promise.all([loadCurrentUser(), loadEvents(), loadStats(), loadSources(), loadSpotlight()]);
  if (state.events[0]) {
    showDetail(state.events[0].id);
  }
}

init().catch((error) => {
  els.timeline.innerHTML = `<p class="summary">${error.message}</p>`;
});
