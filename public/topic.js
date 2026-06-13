const topicImages = {
  manuscripts: "/assets/manuscripts.png",
  architecture: "/assets/architecture.png",
  routes: "/assets/routes.png",
  science: "/assets/science.png",
  library: "/assets/library.png",
  hero: "/assets/hero.png"
};

function escapeTopicHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function imageForTopic(event) {
  const text = [event.title, event.type, event.place, ...(event.tags || [])].join(" ").toLowerCase();
  if (/travel|route|map|ocean|trade|battuta|geography/.test(text)) return topicImages.routes;
  if (/math|algebra|algorithm|science|medicine|astronomy|measurement|biruni|sina|khwarizmi/.test(text)) return topicImages.science;
  if (/library|learning|education|manuscript|translation|scholar|qarawiyyin|timbuktu/.test(text)) return topicImages.library;
  if (/architecture|mosque|dome|cairo|cordoba|istanbul|isfahan|taj|sinan|jerusalem|damascus|bursa/.test(text)) return topicImages.architecture;
  if (/revelation|hijrah|abbasid|umayyad|fatimid|safavid|mughal|ottoman/.test(text)) return topicImages.manuscripts;
  return topicImages.hero;
}

async function fetchTopicJson(url) {
  const response = await fetch(url);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Topic not found.");
  return data;
}

function renderList(items = []) {
  return items.map((item) => `<li>${escapeTopicHtml(item)}</li>`).join("");
}

function renderParagraphs(items = []) {
  return items.map((item) => `<p>${escapeTopicHtml(item)}</p>`).join("");
}

async function loadTopic() {
  const id = new URLSearchParams(window.location.search).get("id");
  const hero = document.querySelector("#topicHero");
  const article = document.querySelector("#topicArticle");
  const sidebar = document.querySelector("#topicSidebar");

  if (!id) throw new Error("Missing topic id.");

  const event = await fetchTopicJson(`/api/events/${encodeURIComponent(id)}`);
  const content = window.topicContent?.[event.id] || {};
  const image = imageForTopic(event);

  document.title = `${event.title} | Islamic History Timeline`;
  hero.innerHTML = `
    <div>
      <p class="eyebrow">${escapeTopicHtml(event.era)} | ${escapeTopicHtml(event.type)}</p>
      <h1>${escapeTopicHtml(event.title)}</h1>
      <p class="hero-text">${escapeTopicHtml(event.summary)}</p>
      <div class="hero-actions">
        <a class="button primary" href="/#timeline">Back to Timeline</a>
        ${event.sourceUrl ? `<a class="button ghost" href="${escapeTopicHtml(event.sourceUrl)}" target="_blank" rel="noreferrer">Open Source</a>` : ""}
      </div>
    </div>
    <img class="topic-hero-image" src="${image}" alt="${escapeTopicHtml(event.title)}">
  `;

  article.innerHTML = `
    <section>
      <p class="eyebrow">Complete Story</p>
      <h2>The Story</h2>
      <p>${escapeTopicHtml(event.details)}</p>
      ${renderParagraphs(content.background)}
    </section>
    <section>
      <p class="eyebrow">Key Notes</p>
      <h2>Important Points</h2>
      <ul class="topic-list">${renderList(content.keyPoints)}</ul>
    </section>
    <section>
      <p class="eyebrow">Meaning</p>
      <h2>Why It Matters</h2>
      <p>${escapeTopicHtml(content.whyItMatters || "This topic is important because it connects people, places, institutions, and ideas across Islamic history.")}</p>
    </section>
    <section>
      <p class="eyebrow">Study Guide</p>
      <h2>Questions to Think About</h2>
      <ul class="topic-list">${renderList(content.studyQuestions)}</ul>
    </section>
  `;

  sidebar.innerHTML = `
    <div class="topic-fact-box">
      <p class="eyebrow">Quick Facts</p>
      <dl>
        <dt>Date</dt>
        <dd>${escapeTopicHtml(event.displayDate)}</dd>
        <dt>Place</dt>
        <dd>${escapeTopicHtml(event.place)}</dd>
        <dt>Region</dt>
        <dd>${escapeTopicHtml(event.region)}</dd>
        <dt>Type</dt>
        <dd>${escapeTopicHtml(event.type)}</dd>
      </dl>
    </div>
    <div class="topic-fact-box">
      <p class="eyebrow">People</p>
      <div class="topic-chip-row">
        ${(event.people || []).map((person) => `<span class="topic-chip">${escapeTopicHtml(person)}</span>`).join("")}
      </div>
    </div>
    <div class="topic-fact-box">
      <p class="eyebrow">Tags</p>
      <div class="topic-chip-row">
        ${(event.tags || []).map((tag) => `<span class="topic-chip">${escapeTopicHtml(tag)}</span>`).join("")}
      </div>
    </div>
    <div class="topic-fact-box">
      <p class="eyebrow">Image and Source</p>
      <p>${escapeTopicHtml(event.imageCredit || "Local generated educational image.")}</p>
      ${event.image ? `<a href="${escapeTopicHtml(event.image)}" target="_blank" rel="noreferrer">Suggested picture</a>` : ""}
      ${event.sourceUrl ? `<a href="${escapeTopicHtml(event.sourceUrl)}" target="_blank" rel="noreferrer">Information source</a>` : ""}
    </div>
  `;
}

loadTopic().catch((error) => {
  document.querySelector("#topicArticle").innerHTML = `
    <section>
      <p class="eyebrow">Error</p>
      <h2>Topic Could Not Load</h2>
      <p>${escapeTopicHtml(error.message)}</p>
      <a class="button primary" href="/">Back Home</a>
    </section>
  `;
});
