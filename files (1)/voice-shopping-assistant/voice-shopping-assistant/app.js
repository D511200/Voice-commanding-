/* ============================================================
   LISTY — Voice Command Shopping Assistant
   Vanilla JS, no build step. Uses the Web Speech API for voice
   input and a small in-memory + localStorage "backend" to
   simulate history-driven suggestions.
   ============================================================ */

/* ---------- Currency ---------- */
// All prices below are in Indian Rupees (₹).
function formatPrice(n) {
  return "₹" + Math.round(n).toLocaleString("en-IN");
}

/* ---------- Mock product catalog (stand-in for a real product API) ---------- */
const CATALOG = [
  { name: "milk", brand: "Meadow Farms", category: "dairy", price: 58, season: null, substitutes: ["almond milk", "oat milk", "soy milk"] },
  { name: "almond milk", brand: "PureNut", category: "dairy", price: 249, season: null },
  { name: "oat milk", brand: "Oatly", category: "dairy", price: 299, season: null },
  { name: "eggs", brand: "Farmhouse", category: "dairy", price: 90, season: null, substitutes: ["egg substitute", "tofu"] },
  { name: "butter", brand: "Meadow Farms", category: "dairy", price: 250, season: null },
  { name: "cheese", brand: "Alpine", category: "dairy", price: 120, season: null },
  { name: "yogurt", brand: "Green Valley", category: "dairy", price: 40, season: null },
  { name: "bread", brand: "Daily Loaf", category: "bakery", price: 45, season: null, substitutes: ["gluten-free bread", "tortillas"] },
  { name: "bagels", brand: "Daily Loaf", category: "bakery", price: 150, season: null },
  { name: "bananas", brand: "produce", category: "produce", price: 50, season: null },
  { name: "apples", brand: "produce", category: "produce", price: 180, season: "fall" },
  { name: "organic apples", brand: "produce", category: "produce", price: 250, season: "fall" },
  { name: "oranges", brand: "produce", category: "produce", price: 80, season: "winter" },
  { name: "strawberries", brand: "produce", category: "produce", price: 300, season: "spring" },
  { name: "pumpkin", brand: "produce", category: "produce", price: 40, season: "fall" },
  { name: "watermelon", brand: "produce", category: "produce", price: 40, season: "summer" },
  { name: "tomatoes", brand: "produce", category: "produce", price: 40, season: "summer" },
  { name: "spinach", brand: "produce", category: "produce", price: 30, season: null },
  { name: "avocado", brand: "produce", category: "produce", price: 80, season: null },
  { name: "chicken breast", brand: "Butcher's Choice", category: "meat", price: 280, season: null, substitutes: ["tofu", "tempeh"] },
  { name: "ground beef", brand: "Butcher's Choice", category: "meat", price: 350, season: null },
  { name: "salmon", brand: "Ocean Catch", category: "meat", price: 800, season: null },
  { name: "chips", brand: "Crunch Co", category: "snacks", price: 20, season: null },
  { name: "cookies", brand: "Sweet Batch", category: "snacks", price: 40, season: null },
  { name: "granola bars", brand: "Trailmix Co", category: "snacks", price: 60, season: null },
  { name: "coffee", brand: "Roast House", category: "beverages", price: 300, season: null },
  { name: "orange juice", brand: "Sunny Grove", category: "beverages", price: 120, season: null },
  { name: "water", brand: "Crystal Springs", category: "beverages", price: 20, season: null },
  { name: "soda", brand: "Fizzy Co", category: "beverages", price: 40, season: null },
  { name: "toothpaste", brand: "BrightSmile", category: "household", price: 85, season: null },
  { name: "paper towels", brand: "SoftHome", category: "household", price: 150, season: null },
  { name: "dish soap", brand: "SoftHome", category: "household", price: 99, season: null },
  { name: "laundry detergent", brand: "SoftHome", category: "household", price: 250, season: null },
];

const SEASON_BY_MONTH = ["winter","winter","spring","spring","spring","summer","summer","summer","fall","fall","fall","winter"];

const CATEGORY_ORDER = ["produce","dairy","bakery","meat","snacks","beverages","household","other"];
const CATEGORY_LABEL = {
  produce: "Produce", dairy: "Dairy & Eggs", bakery: "Bakery", meat: "Meat & Seafood",
  snacks: "Snacks", beverages: "Beverages", household: "Household", other: "Other"
};

const NUM_WORDS = { one:1, two:2, three:3, four:4, five:5, six:6, seven:7, eight:8, nine:9, ten:10, a:1, an:1, couple:2 };

/* ---------- State ---------- */
let list = [];           // {id, name, qty, category, price, done}
let history = loadHistory(); // {name, addedCount, lastAddedAt, lastRemovedAt}
let idCounter = 1;

/* ---------- DOM refs ---------- */
const micBtn = document.getElementById("micBtn");
const statusLine = document.getElementById("statusLine");
const typeForm = document.getElementById("typeForm");
const typeInput = document.getElementById("typeInput");
const transcriptBox = document.getElementById("transcriptBox");
const transcriptText = document.getElementById("transcriptText");
const listBody = document.getElementById("listBody");
const emptyState = document.getElementById("emptyState");
const itemCountEl = document.getElementById("itemCount");
const subtotalEl = document.getElementById("subtotal");
const dateStampEl = document.getElementById("dateStamp");
const toastEl = document.getElementById("toast");
const suggestionsSection = document.getElementById("suggestions");
const suggestionChips = document.getElementById("suggestionChips");
const searchResultsSection = document.getElementById("searchResults");
const searchResultsList = document.getElementById("searchResultsList");
const langSelect = document.getElementById("langSelect");
const catalogToggle = document.getElementById("catalogToggle");
const catalogBrowser = document.getElementById("catalogBrowser");
const catalogTabs = document.getElementById("catalogTabs");
const catalogList = document.getElementById("catalogList");

dateStampEl.textContent = new Date().toLocaleDateString(undefined, { month: "short", day: "2-digit", year: "numeric" }).toUpperCase();

/* ============================================================
   SPEECH RECOGNITION
   ============================================================ */
const SpeechRecognitionAPI = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;
let listening = false;

if (SpeechRecognitionAPI) {
  recognition = new SpeechRecognitionAPI();
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;
  recognition.lang = langSelect.value;

  recognition.onstart = () => {
    listening = true;
    micBtn.classList.add("listening");
    setStatus("Listening…");
  };

  recognition.onresult = (event) => {
    let text = "";
    for (let i = 0; i < event.results.length; i++) {
      text += event.results[i][0].transcript;
    }
    showTranscript(text);
    if (event.results[event.results.length - 1].isFinal) {
      handleCommand(text);
    }
  };

  recognition.onerror = (event) => {
    setStatus(`Mic error: ${event.error}. Try typing instead.`);
    stopListeningUI();
  };

  recognition.onend = () => stopListeningUI();
} else {
  setStatus("Voice recognition isn't supported in this browser — please type your command below.");
  micBtn.disabled = true;
  micBtn.style.opacity = 0.4;
}

langSelect.addEventListener("change", () => {
  if (recognition) recognition.lang = langSelect.value;
});

micBtn.addEventListener("click", () => {
  if (!recognition) return;
  if (listening) {
    recognition.stop();
  } else {
    try {
      recognition.start();
    } catch (e) {
      // already started; ignore
    }
  }
});

function stopListeningUI() {
  listening = false;
  micBtn.classList.remove("listening");
  setStatus("Tap the scanner to speak, or type below.");
}

function showTranscript(text) {
  transcriptBox.hidden = false;
  transcriptText.textContent = text;
}

function setStatus(msg) {
  statusLine.textContent = msg;
}

/* ---------- Typed input fallback ---------- */
typeForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const val = typeInput.value.trim();
  if (!val) return;
  showTranscript(val);
  handleCommand(val);
  typeInput.value = "";
});

/* ============================================================
   NLP-ish COMMAND PARSING
   Handles varied phrasing via pattern + keyword matching rather
   than a single rigid template, so "add milk", "I need milk",
   "I want to buy milk", and "get me some milk" all resolve the
   same way.
   ============================================================ */
function handleCommand(raw) {
  const text = raw.trim().toLowerCase().replace(/[.?!]+$/, "");
  if (!text) return;

  // --- Search intent: "find X", "search for X", "find me organic apples under $5"
  let m = text.match(/^(?:find|search for|search|look for|show me)\s+(?:me\s+)?(.+)$/i);
  if (m) return doSearch(m[1]);

  // --- Remove intent
  m = text.match(/^(?:remove|delete|take off|take)\s+(.+?)(?:\s+(?:from|off)\s+(?:my|the)\s+list)?$/i);
  if (m) return doRemove(m[1]);

  // --- Add intent (many phrasings)
  const addPatterns = [
    /^add\s+(.+)$/i,
    /^i\s+need\s+(.+)$/i,
    /^i\s+want\s+(?:to\s+buy\s+)?(.+)$/i,
    /^i\s+want\s+(.+)$/i,
    /^buy\s+(.+)$/i,
    /^get\s+(?:me\s+)?(.+)$/i,
    /^put\s+(.+?)\s+(?:on|in)\s+(?:my|the)\s+list$/i,
    /^we('re| are)?\s+out\s+of\s+(.+)$/i,
  ];
  for (const pattern of addPatterns) {
    m = text.match(pattern);
    if (m) {
      const phrase = m[m.length - 1];
      return doAdd(phrase);
    }
  }

  // Fallback: treat the whole utterance as an add, since most voice
  // shopping commands are additive ("milk", "bananas", etc.)
  doAdd(text);
}

function doAdd(phrase) {
  const { qty, name } = extractQuantity(phrase.trim());
  if (!name) return;

  const product = matchProduct(name);
  const category = product ? product.category : guessCategory(name);
  const price = product ? product.price : null;
  const displayName = product ? product.name : name;

  const existing = list.find((i) => i.name === displayName && !i.done);
  if (existing) {
    existing.qty += qty;
  } else {
    list.push({ id: idCounter++, name: displayName, qty, category, price, done: false });
  }

  recordHistory(displayName, "add");
  render();
  toast(`Added ${qty > 1 ? qty + " × " : ""}${displayName}`);
  setStatus(`Added "${displayName}" to your list.`);

  maybeSuggestSubstitute(product);
}

function doRemove(phrase) {
  const { name } = extractQuantity(phrase.trim());
  const product = matchProduct(name);
  const displayName = product ? product.name : name;

  const idx = list.findIndex((i) => i.name === displayName || i.name.includes(displayName));
  if (idx === -1) {
    toast(`"${displayName}" isn't on your list.`);
    setStatus(`Couldn't find "${displayName}" on your list.`);
    return;
  }
  list.splice(idx, 1);
  recordHistory(displayName, "remove");
  render();
  toast(`Removed ${displayName}`);
  setStatus(`Removed "${displayName}" from your list.`);
}

function doSearch(phrase) {
  let priceLimit = null;
  let text = phrase;

  const under = text.match(/under\s*(?:₹|rs\.?|rupees|\$)?\s*(\d+(\.\d+)?)/i);
  if (under) {
    priceLimit = parseFloat(under[1]);
    text = text.replace(under[0], "").trim();
  }
  text = text.replace(/\b(me|for|the)\b/gi, "").trim();

  const results = CATALOG.filter((p) => {
    const matchesText = p.name.includes(text) || text.includes(p.name) || p.brand.toLowerCase().includes(text);
    const matchesPrice = priceLimit === null || p.price <= priceLimit;
    return matchesText && matchesPrice;
  }).slice(0, 6);

  renderSearchResults(results, phrase);
  setStatus(results.length ? `Found ${results.length} result(s) for "${phrase}".` : `No results for "${phrase}".`);
}

/* ---------- Quantity + name extraction ---------- */
function extractQuantity(phrase) {
  let text = phrase.replace(/^(?:some|a few|the|to my list|to the list)\b/gi, "").trim();
  text = text.replace(/\bto my list\b|\bto the list\b/gi, "").trim();

  let qty = 1;

  // digit quantity: "2 bottles of water", "5 oranges"
  let m = text.match(/^(\d+)\s*(?:bottles?|cans?|bags?|boxes?|packs?|units?|of)?\s*(?:of\s+)?(.+)$/i);
  if (m) {
    qty = parseInt(m[1], 10);
    text = m[2];
  } else {
    // word quantity: "two apples", "a couple of oranges"
    m = text.match(/^(one|two|three|four|five|six|seven|eight|nine|ten|a|an|couple)\s+(?:of\s+)?(.+)$/i);
    if (m && NUM_WORDS[m[1].toLowerCase()]) {
      qty = NUM_WORDS[m[1].toLowerCase()];
      text = m[2];
    }
  }

  text = text.replace(/\s+/g, " ").trim();
  // strip trailing "to my list" type phrases again just in case
  text = text.replace(/\b(to (my|the) list)$/i, "").trim();

  return { qty, name: text };
}

function matchProduct(name) {
  const n = name.toLowerCase().trim();
  return CATALOG.find((p) => p.name === n) ||
         CATALOG.find((p) => p.name.includes(n) || n.includes(p.name));
}

function guessCategory(name) {
  const n = name.toLowerCase();
  const map = {
    produce: ["apple","banana","orange","fruit","vegetable","tomato","lettuce","onion","potato","berry","grape","carrot"],
    dairy: ["milk","cheese","yogurt","egg","butter","cream"],
    bakery: ["bread","bagel","muffin","croissant","cake"],
    meat: ["chicken","beef","pork","fish","salmon","turkey","bacon"],
    snacks: ["chip","cookie","cracker","candy","chocolate","bar"],
    beverages: ["juice","soda","water","coffee","tea","drink"],
    household: ["soap","paper","detergent","towel","toothpaste","cleaner"],
  };
  for (const [cat, keys] of Object.entries(map)) {
    if (keys.some((k) => n.includes(k))) return cat;
  }
  return "other";
}

function maybeSuggestSubstitute(product) {
  if (!product || !product.substitutes || !product.substitutes.length) return;
  const alt = product.substitutes[0];
  setTimeout(() => {
    toast(`Prefer ${alt} instead of ${product.name}? Tap suggestions below.`);
  }, 1400);
  addSuggestionChip(`Try ${alt} instead of ${product.name}`, alt, "SWAP");
}

/* ============================================================
   RENDERING
   ============================================================ */
function render() {
  listBody.innerHTML = "";
  emptyState.style.display = list.length ? "none" : "block";

  const groups = {};
  list.forEach((item) => {
    groups[item.category] = groups[item.category] || [];
    groups[item.category].push(item);
  });

  CATEGORY_ORDER.forEach((cat) => {
    if (!groups[cat]) return;
    const group = document.createElement("div");
    group.className = "category-group";
    group.innerHTML = `<div class="category-title">${CATEGORY_LABEL[cat]}</div>`;
    groups[cat].forEach((item) => group.appendChild(renderItemRow(item)));
    listBody.appendChild(group);
  });

  const total = list.reduce((sum, i) => sum + (i.price || 0) * i.qty, 0);
  subtotalEl.textContent = formatPrice(total);
  itemCountEl.textContent = `${list.length} ITEM${list.length === 1 ? "" : "S"}`;
}

function renderItemRow(item) {
  const row = document.createElement("div");
  row.className = "item-row" + (item.done ? " done" : "");
  row.innerHTML = `
    <button class="item-check" aria-label="Mark ${item.name} as picked up">${item.done ? "✓" : ""}</button>
    <span class="item-qty">${item.qty}×</span>
    <span class="item-name">${escapeHtml(item.name)}</span>
    <span class="item-leader"></span>
    <span class="item-price">${item.price ? formatPrice(item.price * item.qty) : "—"}</span>
    <button class="item-remove" aria-label="Remove ${item.name}">✕</button>
  `;
  row.querySelector(".item-check").addEventListener("click", () => {
    item.done = !item.done;
    render();
  });
  row.querySelector(".item-remove").addEventListener("click", () => {
    list = list.filter((i) => i.id !== item.id);
    recordHistory(item.name, "remove");
    render();
    toast(`Removed ${item.name}`);
  });
  return row;
}

function renderSearchResults(results, query) {
  if (!results.length) {
    searchResultsSection.hidden = true;
    return;
  }
  searchResultsSection.hidden = false;
  searchResultsList.innerHTML = "";
  results.forEach((p) => {
    const row = document.createElement("div");
    row.className = "result-row";
    row.innerHTML = `<span>${p.name} — ${p.brand} — ${formatPrice(p.price)}</span>`;
    const btn = document.createElement("button");
    btn.textContent = "ADD";
    btn.addEventListener("click", () => {
      doAdd(p.name);
      searchResultsSection.hidden = true;
    });
    row.appendChild(btn);
    searchResultsList.appendChild(row);
  });
}

function addSuggestionChip(label, addName, tag) {
  suggestionsSection.hidden = false;
  const chip = document.createElement("button");
  chip.className = "chip";
  chip.innerHTML = `${escapeHtml(label)} <span class="chip-tag">${tag}</span>`;
  chip.addEventListener("click", () => {
    doAdd(addName);
    chip.remove();
    if (!suggestionChips.children.length) suggestionsSection.hidden = true;
  });
  suggestionChips.appendChild(chip);
}

function toast(msg) {
  toastEl.textContent = msg;
  toastEl.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => (toastEl.hidden = true), 2600);
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/* ============================================================
   SMART SUGGESTIONS (history + seasonal)
   ============================================================ */
function loadHistory() {
  try {
    return JSON.parse(localStorage.getItem("listy_history") || "{}");
  } catch {
    return {};
  }
}
function saveHistory() {
  localStorage.setItem("listy_history", JSON.stringify(history));
}
function recordHistory(name, action) {
  const h = history[name] || { addedCount: 0, removedCount: 0 };
  if (action === "add") h.addedCount += 1;
  if (action === "remove") h.removedCount += 1;
  h.lastAt = Date.now();
  history[name] = h;
  saveHistory();
}

function buildInitialSuggestions() {
  const chips = [];

  // History-based "running low" suggestion: items added 2+ times before,
  // not currently on the list, simulating repurchase cadence.
  Object.entries(history)
    .filter(([name, h]) => h.addedCount >= 2 && !list.some((i) => i.name === name))
    .sort((a, b) => b[1].addedCount - a[1].addedCount)
    .slice(0, 2)
    .forEach(([name]) => chips.push({ label: `Running low on ${name}?`, addName: name, tag: "HISTORY" }));

  // Seasonal suggestion based on current month
  const season = SEASON_BY_MONTH[new Date().getMonth()];
  CATALOG.filter((p) => p.season === season && !list.some((i) => i.name === p.name))
    .slice(0, 2)
    .forEach((p) => chips.push({ label: `${p.name} are in season`, addName: p.name, tag: "SEASONAL" }));

  if (!chips.length) {
    // Cold start: nudge with a couple of popular staples
    ["milk", "bananas"].forEach((n) => chips.push({ label: `Popular pick: ${n}`, addName: n, tag: "TRY IT" }));
  }

  chips.forEach((c) => addSuggestionChip(c.label, c.addName, c.tag));
}

/* ============================================================
   CATALOG BROWSER
   Lets you look through every item in the mock catalog without
   speaking a word, grouped by category with an Add button — then
   switch back to voice for the rest of your list.
   ============================================================ */
let activeCatalogTab = "all";

catalogToggle.addEventListener("click", () => {
  const isOpen = !catalogBrowser.hidden;
  catalogBrowser.hidden = isOpen;
  catalogToggle.classList.toggle("open", !isOpen);
  catalogToggle.textContent = isOpen ? "BROWSE CATALOG ▾" : "HIDE CATALOG ▴";
  if (!isOpen) renderCatalogBrowser();
});

function renderCatalogBrowser() {
  // Tabs: All + each category present in the catalog
  const cats = ["all", ...CATEGORY_ORDER.filter((c) => CATALOG.some((p) => p.category === c))];
  catalogTabs.innerHTML = "";
  cats.forEach((cat) => {
    const tab = document.createElement("button");
    tab.className = "catalog-tab" + (cat === activeCatalogTab ? " active" : "");
    tab.textContent = cat === "all" ? "All" : CATEGORY_LABEL[cat];
    tab.addEventListener("click", () => {
      activeCatalogTab = cat;
      renderCatalogBrowser();
    });
    catalogTabs.appendChild(tab);
  });

  const items = activeCatalogTab === "all" ? CATALOG : CATALOG.filter((p) => p.category === activeCatalogTab);

  const grid = document.createElement("div");
  grid.className = "catalog-grid";
  items.forEach((p) => {
    const card = document.createElement("div");
    card.className = "catalog-card";
    const onList = list.some((i) => i.name === p.name);
    card.innerHTML = `
      <span class="catalog-card-name">${escapeHtml(p.name)}</span>
      <span class="catalog-card-brand">${escapeHtml(p.brand)} · ${CATEGORY_LABEL[p.category]}</span>
      <div class="catalog-card-bottom">
        <span class="catalog-card-price">${formatPrice(p.price)}</span>
        <button class="catalog-card-add${onList ? " added" : ""}">${onList ? "ADDED ✓" : "ADD"}</button>
      </div>
    `;
    card.querySelector(".catalog-card-add").addEventListener("click", (e) => {
      doAdd(p.name);
      e.target.textContent = "ADDED ✓";
      e.target.classList.add("added");
    });
    grid.appendChild(card);
  });

  catalogList.innerHTML = "";
  catalogList.appendChild(grid);
}

/* ============================================================
   INIT
   ============================================================ */
render();
buildInitialSuggestions();
