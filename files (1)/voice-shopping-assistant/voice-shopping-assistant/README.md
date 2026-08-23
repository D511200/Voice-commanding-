# Listy — Voice Command Shopping Assistant

A voice-first shopping list. Speak or type a command in plain language and Listy adds, removes, searches, and organizes your list — styled like a paper receipt.

**Live demo:** _add your hosted URL here after deploying_
**Repo:** _add your GitHub URL here_

## Features

- **Voice input** via the Web Speech API (Chrome/Edge/Safari), with a typed-command fallback for unsupported browsers.
- **Flexible phrasing** — "add milk", "I need milk", "I want to buy milk", and "get me some milk" all resolve to the same action, via a small set of regex intent patterns rather than one rigid template.
- **Multilingual voice recognition** — switch the recognizer's language (English, Spanish, French, German, Hindi, Punjabi) from the dropdown.
- **Quantities** — "add 2 bottles of water" and "buy five oranges" both parse the number and the item.
- **Auto-categorization** — items are sorted into produce, dairy, bakery, meat, snacks, beverages, and household using a lookup table, with a keyword-based fallback for anything not in the catalog.
- **Smart suggestions** — a "running low" nudge for items you've added repeatedly (tracked in `localStorage`), seasonal picks based on the current month, and substitute suggestions (e.g. almond milk when you add milk).
- **Voice-activated search** — "find me organic apples" or "find toothpaste under ₹100" queries a small mock product catalog and lets you add a result with one tap.
- **Browse the catalog** — a "Browse Catalog" panel lists every item by category (with photos-style cards, brand, and price) so you can look before you say or type a command; tapping Add works the same as a voice command.
- **Add/remove/check off** — tap an item to mark it picked up, or remove it outright; the running subtotal updates live.
- **Prices in Indian Rupees (₹)** throughout — catalog, search results, list, and subtotal.

## Approach (write-up, ~180 words)

Listy is a static, dependency-free app (HTML/CSS/JS) so it can be hosted anywhere without a build step — I used GitHub Pages for the demo. Voice input is handled by the browser's native `SpeechRecognition` API rather than a paid cloud service, keeping it fully free-tier; a typed-command input covers browsers without support and doubles as a fast way to test commands.

Command understanding is intent-based: each utterance is checked against a small ordered list of regex patterns per intent (add / remove / search), with an "add" fallback for bare item names, since that's the most common bare command in real voice shopping. A helper strips leading quantities (numeric or word numbers) before matching the remaining phrase against a mock product catalog, which also supplies category, price, and substitute data.

"Smart suggestions" simulate the personalization a real product would build on purchase history: a `localStorage`-backed count of how often each item has been added drives "running low" prompts, combined with a static seasonal table and a substitute map. The UI itself is deliberately unconventional — the list renders as a torn receipt to reinforce the shopping metaphor and keep the interface legible at a glance.

## Tech stack

- Vanilla HTML/CSS/JS — no framework, no build step, no dependencies
- Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) for voice input
- `localStorage` for lightweight purchase-history persistence
- Google Fonts (Space Mono + Inter) loaded via CDN link

## Running locally

No install needed — it's static files.

```bash
# from the project folder
python3 -m http.server 8000
# then open http://localhost:8000
```

Voice input requires a secure context (`https://` or `localhost`) and microphone permission; it works best in Chrome or Edge (Safari has partial support, Firefox does not currently support the Web Speech recognition API).

## Deploying (free tier)

**GitHub Pages**
1. Push this repo to GitHub.
2. Repo Settings → Pages → Deploy from branch → `main` / root.
3. Your app is live at `https://<username>.github.io/<repo>/`.

**Firebase Hosting** (alternative)
```bash
npm install -g firebase-tools
firebase login
firebase init hosting   # public directory: this folder
firebase deploy
```

## Project structure

```
voice-shopping-assistant/
├── index.html      # markup + receipt layout
├── style.css        # design system (receipt-paper theme)
├── app.js           # speech recognition, command parsing, list logic, catalog
└── README.md
```

## Known limitations / next steps

- The product catalog, prices, and substitute mappings are mocked in `app.js`; a production version would call a real product/pricing API.
- Suggestion logic is a simple frequency count over `localStorage`, not a real recommendation model.
- Multilingual support covers voice **recognition** language; command parsing patterns are currently English-only — the next step would be per-language intent patterns or an LLM-based parser for true multilingual NLP.
- No accounts/sync — the list and history are local to one browser.
