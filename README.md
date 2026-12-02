# HaAtrium

A self-maintaining Homio-style dashboard for Home Assistant. HaAtrium builds itself from the areas, floors and devices of your Home Assistant installation — you never have to place a single card by hand. New devices, areas and floors appear on their own.

**Phase 1 is the foundation.** The current release `v0.1.0-beta.1` is a walking skeleton that proves the whole mechanism end to end: HaAtrium registers itself under "Community dashboards", loads in under 5 seconds and greets you with a welcome card stating its version. The real dashboard content — rooms, floors, tiles — follows in the coming phases.

> 🇩🇪 Deutsche Version: [README.de.md](README.de.md)

## Requirements

- [Home Assistant](https://www.home-assistant.io) ≥ 2026.5 (introduces "Community dashboards")
- Home Assistant ≤ 2026.10 → install via **HACS**
- Home Assistant ≥ 2026.11 → install via the built-in **Marketplace**

## Installation

HaAtrium is installed in two steps: first the resource (via HACS or the Marketplace), then the dashboard itself (via "Community dashboards"). Choose the way that matches your Home Assistant version:

### 1. HACS (Home Assistant ≤ 2026.10)

1. Open **HACS** in your Home Assistant sidebar
2. Go to **Settings → Custom repositories** and add `github.com/clickme83/haatrium` (category: *Dashboard*)
3. Back in the HACS browser, search for **"HaAtrium"**
4. Download the release **v0.1.0-beta.1**

### 2. Marketplace (Home Assistant ≥ 2026.11)

1. Open **Settings → Marketplace** in Home Assistant
2. Search for **"HaAtrium"**
3. Download it

### 3. Community dashboards (after either installation way)

1. Open **Settings → Dashboards → Add Dashboard**
2. Choose **"Community dashboards"**
3. Select **"HaAtrium"** → **Create**

## Which version is installed?

The welcome card shows the running version, e.g. **"HaAtrium v0.1.0-beta.1"** — no developer tools needed to answer "which version is on the wall tablet?". Additionally, HaAtrium logs a line like `HaAtrium 0.1.0-beta.1 geladen` to the browser console (`console.info`) on every load.

## Troubleshooting

**HaAtrium does not appear in the Add Dashboard dialog → reload the page first** (the resource has to be loaded once before the dialog sees it).

**Manually managed Lovelace resources (YAML):**
If you manage your Lovelace resources via YAML, add the resource by hand: `/hacsfiles/haatrium/haatrium.js` (type: `module`).

## Credits

- Homio design by [iamtherufus](https://github.com/iamtherufus/Homio)
- [hki-elements](https://github.com/jimz011/hki-elements) by jimz011
- [Lit](https://lit.dev) (BSD-3-Clause)
- Build script adapted from HaCasa by Damian Eickhoff

See [NOTICE.md](NOTICE.md) for the complete license notices.

## License

MIT — see the [LICENSE](LICENSE) file for the full license text.
