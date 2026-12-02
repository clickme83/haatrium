<!-- GSD:project-start source:PROJECT.md -->

## Project

**HaAtrium**
<!-- GSD:project-end -->

<!-- GSD:stack-start source:research/STACK.md -->

## Technology Stack

## Recommended Stack

### Core Technologies

| Technology | Version | Purpose | Why Recommended | Konfidenz |
|------------|---------|---------|-----------------|-----------|
| TypeScript | 7.0.2 (aktuelles `latest`) | Typsichere Sprache für Strategy-Configs, `hass`-Zugriffe und die Kachel-Engine | Dwains Dashboard Next (DD Next, 1.15.2) beweist die TS-Disziplin für exakt dieses Profil: `strict`, `noUnusedLocals`, `noUncheckedIndexedAccess`, `tsc --noEmit` als Type-Check-Gate. TS 7.0.2 ist der aktuelle native Go-Port; `home-assistant-js-websocket` 9.9.0 baut selbst schon mit `typescript ^7.0.0` — TS 7 ist im HA-Ökosystem produktionsreif. HaCasa Nova zeigt die Alternative (plain JS), aber HaAtrium hat mit `generate(config, hass)` → Areas → Views → Kacheln genau die Art Daten-Pipeline, die Typen früh brechen lassen soll. esbuild transpiliert TS ohnehin eigenständig — `tsc` ist nur für den Type-Check da (kein Loader-Plugin nötig). | MEDIUM (npm registry + DD Next tsconfig + haws-Dep verifiziert) |
| Lit | 3.3.3 | Komponenten-Basis: Kacheln, Popups, Now-Playing-Bar, Setup-Wizard, Edit-Modus | Beide Referenzprojekte bauen auf Lit (DD Next `lit ^3.2.0`, HaCasa `lit ^3.2.1` als einzige Runtime-Dep — gebundelt). Das HA-Frontend selbst ist Lit-basiert. Offizielle Marketplace-Doku: „Bundle your dependencies, like Lit, into it: the frontend does not share its own copy" — Lit wird also mitgebundelt und ist der unausweichliche Basis-Baustein. **Verifiziertes Pattern (DD Next `src/index.ts`):** Das Strategy-Element selbst ist ein **plain `HTMLElement`** mit statischem `async generate(config, hass)` — NICHT `LitElement`. Alle UI-Komponenten (Karten, Layout, Popups) sind `LitElement` mit `@property`/`@state`, `css`/`html`-Templates. HaAtrium übernimmt exakt diese Zweiteilung: `ll-strategy-dashboard-haatrium` (HTMLElement) + Kachel-Engine & `haatrium-card` (LitElement). | MEDIUM (npm registry 3.3.3 + beide Referenz-Repos) |
| esbuild | 0.28.2 (HaCasa nutzt `^0.28.1`) | Build → **ein** selbstständiges Bundle `dist/haatrium.js` via `build.mjs` | HaCasa Nova (3.1.0 / 3.2.0-beta.5) beweist das Muster: `build.mjs` (esbuild-Node-API, ~110 Zeilen), `bundle: true`, `format: "esm"`, `target: "es2020"`, `minify`, Sourcemaps inline nur im Watch-Mode, `legalComments: "eof"` für Attribution. Custom-Plugins inlinen: eigene SVG-Icons (`icons/` als data-URLs), alle Sprachdateien (`src/lang/`), MDI-Metadaten für den Icon-Picker (`@mdi/svg`) und die Variable-Font als base64-woff2. **Lokal verifiziert:** eine private lokale Referenz-Installation von HaCasa (privat, nicht öffentlich; öffentliches Upstream-Repo: github.com/damianeickhoff/HaCasa) nutzt exakt dieses `build.mjs` — Single-Bundle 1,27 MB, produktiv im Familienalltag. Offizielle Marketplace-Doku bestätigt die Zielsetzung: „A single bundled file is the easiest to install." Das deckt HaAtriums Anforderung „eine einzige JS-Ressource, keine externen Runtime-Deps" (PROJECT.md) 1:1 ab. | MEDIUM (HaCasa-Repos + lokale build.mjs + offizielle Doku) |
| Home Assistant (Runtime-Target) | min. 2026.5 (Community dashboards) | Zielplattform: Custom Dashboard Strategy `ll-strategy-dashboard-haatrium` | `window.customStrategies` + „Community dashboards" (Settings → Dashboards → Add Dashboard) existieren ab HA 2026.5 — offizielle HA-Doku und DD Next setzt in `hacs.json` exakt `"homeassistant": "2026.5.0"`. Ab HA 2026.11 ist der **Marketplace** eingebaut (Settings → Marketplace); die HACS-Custom-Integration wird ab 2026.11 von HA geblockt (HACS selbst verlangt ≥ 2026.10.2). Dasselbe Repo-Format (`hacs.json`, Typ Dashboard) bedient beide Wege — exakt der in PROJECT.md dokumentierte Plan. **Bonus für Auto-Generierung (offizielle Doku):** Strategien laufen standardmäßig neu, wenn sich Entity-/Device-/Area-/Floor-Registry ändert — neue Geräte erscheinen ohne Reload; `static registryDependencies` und `static shouldRegenerate` steuern das feingranular. | MEDIUM (offizielle contributors.home-assistant.io-Doku + DD Next hacs.json) |
| Node.js | 24 LTS | Toolchain-Runtime für Build & Tests | vitest 5.1.2 verlangt `node ^22.12.0 || ^24.0.0 || >=26.0.0` (npm `engines`-Feld), `@playwright/test` 1.65.1 `node >=20`, esbuild `>=18`. Node 24 LTS erfüllt alles explizit; Node 26 (LTS seit Okt 2026) geht ebenfalls. | MEDIUM (npm `engines`-Felder) |

### Supporting Libraries

| Library | Version | Purpose | When to Use | Konfidenz |
|---------|---------|---------|-------------|-----------|
| `@mdi/js` | 7.4.47 | Material Design Icons als tree-shakbare SVG-Pfade | Für Entity-Icons in Kacheln/Badges. 7.4.47 ist exakt die Version, die HA selbst ausliefert (HaCasa-`build.mjs`-Kommentar) und die DD Next als Dependency nutzt — keine Icon-Divergenz zur HA-UI. | MEDIUM (npm registry + beide Referenzen) |
| `@mdi/svg` | ^7.4.47 (devDependency) | Icon-Picker-Metadaten (`meta.json`: Namen, Aliase, Kategorien) | Für Setup-Wizard und Edit-Modus mit Karten-/Icon-Picker (HaAtrium-Features). HaCasa inlined die Metadaten via esbuild-Plugin (`hcn:mdi`), filtert deprecated-Icons und sortiert deterministisch. Nur benötigte Teile landen im Bundle. | MEDIUM (HaCasa build.mjs verifiziert) |
| `@fontsource-variable/hanken-grotesk` | ^5.3.0 | Homio-Design-Font (Hanken Grotesk, variable weight) | Wird via esbuild-Plugin als base64-woff2-`@font-face` direkt ins Bundle gebettet (HaCasa `hcn:font`-Muster) — offline-fähig, kein Google-Fonts-Request zur Laufzeit. HaCasa hat genau das in 3.2 nachgezogen (Issue #145: „nothing is loaded from Google any more and it works offline"). Lizenz: SIL OFL 1.1 → Attribution im Bundle-Banner (`legalComments`) und LICENSE/NOTICE. | MEDIUM (HaCasa build.mjs lokal + Release Notes 3.2) |
| `memoize-one` | ^6.0.0 | Memoization der letzten Argumentkombination | Für teure reine Berechnungen: Area→Device/Entity-Mapping in `generate()`, Kachel-Grid-Berechnungen. DD Next führt es als einzige Utility-Dep — bewährt im selben Lastprofil (Regenerierung bei jedem Registry-Change). | MEDIUM (DD Next package.json) |
| **Eigene `hass`-Typen** (`src/types/home-assistant.ts`) | — (kein npm-Paket) | Minimale `HomeAssistant`- / `HassEntity`-Interfaces + Typen für Areas/Floors/Devices | Immer. DD Next definiert eigene Minimal-Typen (`import type { HassEntity, HomeAssistant } from '../types/home-assistant'`) und mockt sie in `tests/helpers.ts` (`mockHass` mit `callWS: vi.fn()`). Das ist das verifizierte Muster; kein Paket dragged dafür eine Dependency ein. `home-assistant-js-websocket` (9.9.0, gepflegt) liefert nur WebSocket-Client-Typen, nicht das vollständige `hass`-Objekt der Strategy. | MEDIUM (DD Next src verifiziert; „eigene Typen" ist Konvention, nicht versionierbar) |

### Development Tools

| Tool | Purpose | Notes | Konfidenz |
|------|---------|-------|-----------|
| vitest 5.1.2 | Unit-Tests der Strategy-Logik und Kachel-Engine-Logik | **DD Next-Muster (verifiziert):** `vitest.config.ts` mit `environment: 'node'`, `include: tests/**/*.test.{ts,mjs}` — Strategien sind reine Funktionen von Daten auf Konfiguration und werden ohne DOM getestet. Die offizielle HA-Doku empfiehlt genau das: „Write tests for strategies. They are pure functions from data to configuration, which makes them easy to test." Fixture-Pattern aus DD Next `tests/helpers.ts`: `mockHass()` mit `callWS: vi.fn()` (beantwortet `config/area_registry/list`, `config/device_registry/list`, `config/entity_registry/list`, `config/floor_registry/list`, `energy/get_prefs`), `entityState()`- und `hassWithStates()`-Factories. DD Next: 42 Test-Dateien, eine pro Logik-Modul. Version 5.1.2 ist latest (npm registry); DD Next nutzt noch `^4.1.11` — für ein Neuprojekt: 5.x direkt. | MEDIUM (Version npm-verifiziert + Muster aus DD Next; die GSD-Seam stuft vitest generisch als SUS/LOW ein — Allowlist-Artefakt, durch npm-SLSA-Provenance und Referenznutzung widerlegt) |
| @playwright/test 1.65.1 | E2E, Screenshots, Video — gegen eine echte HA-Instanz | **DD Next-Muster (verifiziert):** `@playwright/test ^1.61.1`, chromium-only (`screenshots:install` → `playwright install chromium`). Skripte `screenshot-dashboard.mjs` / `record-dashboard-video.mjs` laufen gegen eine echte HA-Instanz (env-gesteuert: `BASE_URL`, `USERNAME`, `PASSWORD`, `DASHBOARD_PATH`, `AREA_ID`, `THEMES=light,dark`, `VIEWPORTS=mobile,desktop`); Kamera-Feeds werden in Artefakten durch Demo-Bilder ersetzt (Privacy). DD Next hat bewusst nur Screenshots/Video, keine assert-basierten E2E — HaAtrium ergänzt **echte E2E-Assertions** auf derselben Infrastruktur (Dashboard rendert, Kachel reagiert, Popup öffnet). Dieselbe Infrastruktur dient dem Beta-Smoke-Test nach jedem pre-release (PROJECT.md: Beta auf der Produktiv-Installation). | MEDIUM (Version npm-verifiziert + Skript-Muster aus DD Next; Seam-SUS analog vitest — heuristic artifact) |
| tsc (typescript 7.0.2) | Type-Check-Gate | `npm run type-check` → `tsc --noEmit` (DD Next: `tsc --noEmit && tsc --noEmit -p tests`) plus separater `tests/tsconfig.json`. Läuft in CI bei jedem Push/PR (DD Next-CI: type-check, i18n:check, test, build). | MEDIUM (DD Next scripts verifiziert) |
| hacs/action (GitHub Action) | Struktur-Validierung von Repo + `hacs.json` | Offizielle Marketplace-Doku: „Run the HACS action with `category: \"plugin\"` on every push and pull request." Verhindert kaputte Releases (falscher `filename`, fehlende Dateien) vor dem HACS-/Marketplace-Upload. | MEDIUM (offizielle Doku) |
| `i18n:check`-Skript (eigenes Node-Skript) | Fehlende Übersetzungs-Keys früh erkennen | Beide Referenzen betreiben eines (DD Next `scripts/check-translations.mjs`, HaCasa `dev/i18n-check.mjs`). DE + EN ab v1 (PROJECT.md) — jede fehlende Key-Übersetzung bricht sonst erst beim Nutzer. | MEDIUM (beide Referenz-Repos verifiziert) |
| Docker (Home Assistant Container) | E2E-/Screenshot-Ziel-Instanz | Reproduzierbare Test-HA-Instanz für Playwright (Login, Dashboard-Asserts, Themes light/dark, mobile/desktop). Kein npm-Paket — Teil der Dev-Infrastruktur; DD Next setzt dasselbe voraus („against a running Home Assistant instance"). | MEDIUM (DD Next-Doku verifiziert) |

## Installation

# Runtime — alles wird in EIN Bundle gebundelt; im Ergebnis keine externen Deps

# Dev-Dependencies (Build, Typen, Tests, Assets)

# Playwright-Browser (chromium genügt — HA-Frontend-relevanter Pfad)

## Alternatives Considered

| Recommended | Alternative | When to Use Alternative |
|-------------|-------------|-------------------------|
| esbuild-Single-Bundle (HaAtrium v1) | Rollup 4 + Chunks (DD Next-Pattern) | Wenn `dist/haatrium.js` nachweislich > ~1,5 MB wächst oder große Lazy-Bereiche dominieren (Editoren, Icon-Picker, Kamera-/Energie-Dialoge, viele Sprachen). Dann auf Rollup migrieren, exakt nach DD-Next-`rollup.config.js`: `input: 'src/index.ts'`, `output.dir: 'dist'`, **fester Entry-Name** `entryFileNames: 'haatrium.js'` (HACS-Stabilität), `chunkFileNames: 'chunks/[name]-[hash].js'`. DD Next-Kommentar (verifiziert): „The entry keeps its fixed name for HACS. Editors, dialogs and languages become separate chunks that are only loaded when needed." **Empirisch:** DD Next ist bei 41 Chunks + 5 KB Entry = 1,47 MB total — Editoren (210 KB) und je Sprache 47–78 KB laden lazy. **Release-Regel bei Chunks (DD Next RELEASE.md):** KEINE Release-Assets anhängen — HACS/Marketplace lädt sonst nur die Assets und die Chunks fehlen; stattdessen das ganze `dist/` committen. |
| esbuild-Single-Bundle | ZIP-Route (HA ≥ 2026.12) | Wenn Chunks nötig sind, aber Release-Assets gewünscht: offizielle ZIP-Unterstützung ab HA 2026.12 (ZIP heißt wie die JS-Datei; Layout `haatrium.js` + `chunks/` + `translations/` — offizielles Doku-Beispiel zeigt exakt diese Struktur). `"homeassistant": "2026.12.0"` setzen bei ZIP-only; eine Single-File-JS daneben für ältere HA-Versionen. |
| vitest (node environment) | @open-wc/testing / jsdom / happy-dom (DOM-Tests) | Nur für echte DOM-Tests einzelner Lit-Komponenten (z. B. Kachel-Rendering, Slider-Interaktion). Die Strategy-Logik (`generate()`, Area-Mapping, Konfigurations-Aufbau) bleibt im node-Environment — schneller, stabiler, und die offizielle HA-Doku sieht Strategien explizit als pure Funktionen testbar. |
| @playwright/test | Cypress / Puppeteer | In keiner Referenz des HA-Frontend-Ökosystems vertreten; Playwright chromium deckt den HA-Frontend-Pfad ab und ist über DD Next erprobt. Kein Grund zu wechseln. |
| TypeScript 7.0.2 | TypeScript 5.9.x (Legacy-Linie) | Falls ein Werkzeug der Kette TS 7 (native Go-Port) nicht verträgt — aktuell keines: esbuild transpiliert unabhängig, vitest ebenfalls. DD Next pinned `^5.3.3` aus Historie; Neuprojekte starten mit 7.x. |
| Eigene `hass`-Typen | `home-assistant-js-websocket` 9.9.0 (nur Typen) | Nur falls HaAtrium eine eigene WebSocket-Verbindung bräuchte (nicht der Fall: die Strategy bekommt `hass` vom HA-Frontend geliefert). Als reine Typ-Referenz für `HassEntity` brauchbar, aber die eigene Minimal-Definition (DD Next-Muster) vermeidet eine Dependency für wenige Interfaces. |

## What NOT to Use

| Avoid | Why | Use Instead |
|-------|-----|-------------|
| `custom-card-helpers` | **Seit 2022-01-10 nicht mehr gepflegt** (letzte Version 1.9.0, verifiziert über npms.io-Metadaten); hängt an `lit ^2.1.1` und `home-assistant-js-websocket ^6` — beschreibt HA 2022, nicht HA 2026 (areas/floors/labels fehlen in den Typen). 17 offene Issues, keine Commits. | Eigene Minimal-Typen `src/types/home-assistant.ts` (DD Next-Muster, verifiziert in `tests/helpers.ts`) |
| React / Preact / Vue / Svelte | Das HA-Frontend ist Lit-basiert; ein Fremdframework muss mitgebundelt werden (+40–150 KB), hat keinen direkten Zugang zu `ha-*`-Elementen und zum Strategy-Ökosystem. Keines der Referenzprojekte nutzt eines. | Lit 3.3.3 (mitgebundelt, wie die offizielle Doku für HACS-Bundles vorsieht) |
| `lit-element` / `lit-html` als Einzelpakete (Lit-2-Ära) | Seit Lit 3 ist alles unter `lit` vereinigt. `lit-element@2.x`-Imports sind das deprecated Pre-2021-Muster und ziehen inkompatible Versionen nach sich. | `import { LitElement, html, css } from 'lit'` |
| Polymer | Seit HA die Polymer-Ära verlassen hat tot; in keinem aktuellen Referenzprojekt. | Lit |
| Webpack | Im HA-Frontend-Ökosystem 2026 nicht mehr vertreten; deutlich langsamer, Konfigurations-Wartung ohne Nutzen für dieses Profil. | esbuild (`build.mjs`) bzw. Rollup falls Chunks |
| Vite (für **dieses** Projekt) | Vite ist ein App-/Dev-Server-Werkzeug: Library-Mode zielt auf HTML-/App-Builds, nicht auf ein selbstständiges Single-File-HACS-Bundle. Weder HaCasa noch DD Next nutzt Vite; das Ökosystem-Muster hier ist `build.mjs`/esbuild bzw. `rollup.config.js`. (Vite ist nicht „schlecht" — aber ohne Nutzen und ohne Referenz im Ziel-Ökosystem.) | esbuild via `build.mjs` |
| Jest / Karma / Mocha | Legacy-Runner ohne natives ESM- und Web-Component-Profil; Jest ist auf Node/CommonJS ausgelegt. DD Next nutzt vitest — der lebende Standard für Lit/HA-Frontend-Projekte. | vitest 5.1.2 |
| Google-Fonts-Request zur Laufzeit | Fällt offline/Airgap komplett aus und lädt beim First-Paint von Google (Privacy/DSGVO). HaCasa hat genau das in 3.2 korrigiert (Issue #145: eigene Font, offline-fähig). | `@fontsource-variable/hanken-grotesk` + Inline-Plugin (HaCasa `hcn:font`-Muster) |
| Direkte Entwicklung in Home Assistant / manuelle Lovelace-Ressource | Verstoß gegen die Repo-first-Entscheidung (PROJECT.md). HACS/Marketplace registrieren die Ressource automatisch (`/local/community/<repo>/<file>?v=<id>-<version>` mit Cache-Busting); nur YAML-verwaltete Resources brauchen den dokumentierten manuellen Fallback (DD Next README: `lovelace: resources:`-Eintrag). | entwickeln → pushen → Beta-Release → via HACS/Marketplace installieren |
| Code-Splitting / dynamische Imports in v1 | **Premature optimization:** Single-File ist offiziell „the easiest to install", läuft auf allen HA ≥ 2026.5 und braucht keine disziplinierten Release-Asset-Regeln (Chunks: keine Assets + ganz `dist/` committen; ZIP: erst HA ≥ 2026.12). Empirisch passt ein Single-Bundle bis ~1,3 MB problemlos (HaCasa Ultimate: 1,27 MB produktiv). | Ein esbuild-Bundle; Escape-Pads (Rollup-Migration, ZIP-Route) sind hier dokumentiert. Dynamische Import-Saumbereiche (Editoren, Icon-Picker, Kameraseiten) sauber setzen, damit eine spätere Aufteilung mechanisch ist. |
| `@material/mwc-*` (MWC v0.x) | Deprecated; HA hat eigene `ha-*`-Elemente, die nur zur Laufzeit im DOM existieren (global verfügbar, **nicht importierbar**). Man kann sie in Lit-Templates nutzen (z. B. `<ha-icon>`), aber ohne Stabilitätsgarantie über HA-Versionen. Beide Referenzen bauen eigene Komponenten. | Eigene Lit-Komponenten; `ha-*`-Elemente nur sparsam und bewusst in Templates |

## Stack Patterns by Variant

- Auf Rollup 4 + Chunks migrieren (DD Next `rollup.config.js` als Vorlage: fester Entry-Name für HACS, `chunks/[name]-[hash].js`, Rollup-Plugins `typescript`, `nodeResolve`, `commonjs`, `terser`) — oder die offizielle ZIP-Route ab HA 2026.12 nutzen.
- Weil: HACS/Marketplace müssen **alle** Chunk-Dateien ausliefern; nur Release-Assets ohne ZIP lassen Chunks fallen (DD Next RELEASE.md dokumentiert genau diesen Fehlermodus). Empirischer Anker: DD Nexts Entry ist nur 5 KB, die 41 Chunks machen 1,47 MB aus — Editoren und Sprachen laden erst bei Bedarf.
- HA in Docker, Playwright chromium, Login + Assertions über env-Variablen (DD Next-Skripte als Blaupause: `BASE_URL`, `USERNAME`, `PASSWORD`, `DASHBOARD_PATH`, `THEMES=light,dark`, `VIEWPORTS=mobile,desktop`).
- Weil: Das ist die einzige in der Referenz erprobte Infrastruktur für automatisierte Checks gegen echtes HA; die Privacy-Kamera-Ersetzung verhindert echte Kamerabilder in Artefakten (DD Next macht das per Default).
- `src/lang/<code>.ts` je Sprache + esbuild-Virtual-Module-Plugin (HaCasa `hcn:langs`-Muster: sortiertes, deterministisches Gathering aller Sprachdateien ins Bundle) + eigenes `i18n:check`-Skript (wie DD Next und HaCasa).
- Weil: Sprachdateien landen ohne manuelle Import-Liste im einen Bundle; `i18n:check` bricht die CI, wenn Keys fehlen — beide Referenzen zeigen exakt dieses Setup.
- `@mdi/svg`-`meta.json` via esbuild-Plugin inlinen (HaCasa `hcn:mdi`: deprecated-Icons filtern, Aliase + Kategorien als kompakte Zeilen, deterministische Sortierung).
- Weil: Picker-Metadaten sind groß, gehören aber als Datenstruktur ins Bundle, nicht als Laufzeit-Fetch; HaCasa betreibt das produktiv im selben Use Case (per-card settings mit Icon-Auswahl).
- Fotos **nicht** ins Bundle inlinen (nutzerspezifisch, potentiell MBs groß) — per `area.picture` bzw. `/config/www/images/rooms/<area>.jpg` laden (HaCasa-Muster: `Living room` → `living-room.jpg`, Fallback: Foto auf dem Area-Objekt oder pro Seite wählbar, Gradient als Lückenfüller). Milchglas als CSS `backdrop-filter`.
- Weil: Das Bundle gehört dem Code, die Fotos der Nutzerinstallation; HaCasa lädt sie aus den Area-Metadaten bzw. `/config/www` — genau das Gleiche wird HaAtriums Auto-Generierung aus Areas ohnehin liefern.
- `dev/index.html` + `dev/mock-hass.js` (HaCasa-Muster: Panel läuft außerhalb HA gegen einen gemockten Haushalt; `?lang=de` für Sprachtests) plus `deploy:dev` für ein Dev-Panel neben der HACS-Installation in der echten Instanz (eigenes Settings-Key + `-dev`-Suffix, wie HaCasas `--dev`-Build).
- Weil: Kachel-Engine-Entwicklung in Sekunden statt Release-Zyklen; das parallele Dev-Panel schützt die Produktiv-Dashboards (PROJECT.md-Randbedingung: „ein kaputtes Release darf die bestehenden Dashboards nie beeinträchtigen").

## Version Compatibility

| Package A | Compatible With | Notes |
|-----------|-----------------|-------|
| lit 3.3.3 | esbuild 0.28.2 | ✓ — esbuild transpiliert TS + Decorators selbstständig; kein Loader-Plugin nötig; `tsc --noEmit` macht nur den Type-Check. |
| TypeScript 7.0.2 (Standard-Decorators) | esbuild 0.28.2 | ✓ — esbuild ≥ 0.21 unterstützt Standard-Decorators. DD Next nutzt noch Legacy (`experimentalDecorators: true`, `useDefineForClassFields: false`, verifiziert in `tsconfig.json`); beides funktioniert. **Empfehlung Neuprojekt:** Standard-Decorators (`@property() accessor foo`) — Lit-3-Mainstream, kein Experimental-Flag. |
| vitest 5.1.2 | Node `^22.12.0 \|\| ^24.0.0 \|\| >=26.0.0` | npm `engines`-Feld; Node 24 LTS erfüllt alles. |
| @playwright/test 1.65.1 | Node `>=20` | chromium via `npx playwright install chromium`. |
| @mdi/js 7.4.47 | aktuelles Home Assistant | Exakt die MDI-Version, die HA selbst ausliefert (HaCasa-`build.mjs`-Kommentar) — keine Icon-Divergenz zur HA-UI. |
| HaAtrium (`hacs.json` `"homeassistant": "2026.5.0"`) | HA ≥ 2026.5 | `window.customStrategies` + Community dashboards; DD Next setzt exakt diesen Wert (verifiziert). |
| HaAtrium | HACS (HA ≤ 2026.10) **und** Marketplace (HA ≥ 2026.11) | Identisches Repo-Format (`hacs.json`, Typ Dashboard, `filename`, Release mit gebauter JS-Datei bzw. `dist/` im Repo). HACS als Custom-Integration verlangt selbst ≥ 2026.10.2 und wird ab 2026.11 von HA geblockt — der Marketplace (Settings → Marketplace) übernimmt nahtlos (offizielle Doku + hacs/documentation `marketplace.md`). |
| HaAtrium | HA ≥ 2026.12 | Neue offizielle ZIP-Route für Chunk-Builds verfügbar — relevant erst, falls später auf Chunks umgestellt wird. |

## Sources

- **npm registry (direkt abgefragt 2026-12-01):** `lit` 3.3.3, `vitest` 5.1.2, `@playwright/test` 1.65.1, `esbuild` 0.28.2, `typescript` 7.0.2, `@mdi/js` 7.4.47, `home-assistant-js-websocket` 9.9.0 — Konfidenz MEDIUM (primäre Registry-Daten mit SLSA-Provenance). *Anmerkung: Die GSD-classify-confidence-Seam stuft vitest/playwright generisch als SUS/LOW ein (Allowlist-Heuristik) — durch Provenance-Attestationen und produktive Nutzung in DD Next widerlegt; im Research-Store als LOW mit Widerlegungs-Notiz hinterlegt.*
- **Dwains Dashboard Next 1.15.2** (github.com/dwainscheeren/dwains-dashboard-next): `package.json`, `rollup.config.js`, `vitest.config.ts`, `tsconfig.json`, `hacs.json`, `RELEASE.md`, `src/index.ts`, `tests/helpers.ts`, `tests/`-Listing, `dist/chunks`-Größen (41 Chunks, 1,47 MB) — Konfidenz MEDIUM (Quellcode der Referenz-Implementierung direkt verifiziert).
- **HaCasa Nova** (github.com/damianeickhoff/HaCasa): `package.json`, `build.mjs`, `hacs.json`, Releases 3.1.0 (2026-10-29) und 3.2.0-beta.5 (2026-11-23) — Konfidenz MEDIUM.
- **HaCasa Ultimate, lokale Referenz-Installation** (privater Fork, nicht öffentlich; öffentliches Upstream-Repo: github.com/damianeickhoff/HaCasa): `package.json` + `build.mjs` + `dist/hacasa-ultimate.js` (1,27 MB) verifiziert — Konfidenz MEDIUM (lokale Primärquelle der Design-Linie).
- **Offizielle HA-Doku:** contributors.home-assistant.io/docs/frontend/custom-ui/custom-strategy (Strategy-Mechanismus, `registryDependencies`, `window.customStrategies`, Testing-Empfehlung) — Konfidenz MEDIUM (offizielle Doku).
- **Offizielle Marketplace-Doku:** contributors.home-assistant.io/marketplace/guides/dashboard („A single bundled file is the easiest to install", `filename`/`hacs.json`-Schema, ZIP-Route ab 2026.12), /marketplace/reference/hacs-json, /marketplace/reference/repository-structure (dist/-Layout, `www/community/<repo>/`) — Konfidenz MEDIUM (offizielle Doku).
- **hacs/documentation** (github.com/hacs/documentation, `marketplace.md`): „Starting with Home Assistant 2026.11, HACS ships with Home Assistant itself, as the Marketplace integration" — Konfidenz MEDIUM.
- **npms.io/custom-card-helpers:** letzter Publish 2022-01-10 (v1.9.0), Deps `lit ^2.1.1`, `home-assistant-js-websocket ^6` — Konfidenz für die Stale-Bewertung: MEDIUM (Metadaten konsistent und datiert; die Negativ-Behauptung ist durch das Publish-Datum belegt).
- **GSD research-store:** 8 Digests unter den research-plan-Keys abgelegt (Provider: webfetch; Tier-Metadaten im jeweiligen Eintrag).

<!-- GSD:stack-end -->

<!-- GSD:conventions-start source:CONVENTIONS.md -->

## Conventions

Conventions not yet established. Will populate as patterns emerge during development.
<!-- GSD:conventions-end -->

<!-- GSD:architecture-start source:ARCHITECTURE.md -->

## Architecture

Architecture not yet mapped. Follow existing patterns found in the codebase.
<!-- GSD:architecture-end -->

<!-- GSD:skills-start source:skills/ -->

## Project Skills

No project skills found. Add skills to any of: `.claude/skills/`, `.agents/skills/`, `.cursor/skills/`, `.github/skills/`, or `.codex/skills/` with a `SKILL.md` index file.
<!-- GSD:skills-end -->

<!-- GSD:workflow-start source:GSD defaults -->

## GSD Workflow Enforcement

Before using Edit, Write, or other file-changing tools, start work through a GSD command so planning artifacts and execution context stay in sync.

Use these entry points:
- `/gsd-fast` for a trivial task inline, with no subagents and no PLAN.md
- `/gsd-quick` for small fixes, doc updates, and ad-hoc tasks
- `/gsd-debug` for investigation and bug fixing
- `/gsd-execute-phase` for planned phase work

Do not make direct repo edits outside a GSD workflow unless the user explicitly asks to bypass it.
<!-- GSD:workflow-end -->

<!-- GSD:profile-start -->

## Developer Profile

> Profile not yet configured. Run `/gsd-profile-user` to generate your developer profile.
> This section is managed by `generate-claude-profile` -- do not edit manually.
<!-- GSD:profile-end -->
