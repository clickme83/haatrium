# HaAtrium

Ein sich selbst pflegendes Dashboard im Homio-Stil für Home Assistant. HaAtrium baut sich aus den Areas, Floors und Devices deiner Home-Assistant-Installation selbst auf — du musst keine einzige Karte von Hand anlegen. Neue Geräte, Areas und Floors erscheinen von selbst.

**Phase 1 ist das Fundament.** Das aktuelle Release `v0.1.0-beta.1` ist ein Walking Skeleton, der den kompletten Mechanismus Ende-zu-Ende beweist: HaAtrium registriert sich unter „Community dashboards“, lädt in unter 5 Sekunden und begrüßt dich mit einer Willkommens-Karte, die ihre Version nennt. Die echten Dashboard-Inhalte — Räume, Etagen, Kacheln — folgen in den nächsten Phasen.

> 🇬🇧 English version: [README.md](README.md)

## Voraussetzungen

- [Home Assistant](https://www.home-assistant.io) ≥ 2026.5 (führt „Community dashboards“ ein)
- Home Assistant ≤ 2026.10 → Installation über **HACS**
- Home Assistant ≥ 2026.11 → Installation über den eingebauten **Marketplace**

## Installation

HaAtrium wird in zwei Schritten installiert: zuerst die Resource (über HACS oder den Marketplace), danach das Dashboard selbst (über „Community dashboards“). Wähle den Weg, der zu deiner Home-Assistant-Version passt:

### 1. HACS (Home Assistant ≤ 2026.10)

1. Öffne **HACS** in der Home-Assistant-Seitenleiste
2. Gehe zu **Settings → Custom repositories** und füge `github.com/clickme83/haatrium` hinzu (Kategorie: *Dashboard*)
3. Suche im HACS-Browser nach **„HaAtrium“**
4. Lade das Release **v0.1.0-beta.1** herunter

### 2. Marketplace (Home Assistant ≥ 2026.11)

1. Öffne **Settings → Marketplace** in Home Assistant
2. Suche nach **„HaAtrium“**
3. Lade es herunter

### 3. Community dashboards (nach beiden Installationswegen)

1. Öffne **Settings → Dashboards → Add Dashboard** (Dashboard hinzufügen)
2. Wähle **„Community dashboards“**
3. Wähle **„HaAtrium“** → **Create** (Erstellen)

## Welche Version ist installiert?

Die Willkommens-Karte zeigt die laufende Version, z. B. **„HaAtrium v0.1.0-beta.1“** — die Frage „Welche Version hängt am Wandtablet?“ ist damit ohne Entwicklertools beantwortbar. Zusätzlich meldet sich HaAtrium beim Laden mit einer Zeile wie `HaAtrium 0.1.0-beta.1 geladen` in der Browser-Konsole (`console.info`).

## Fehlerbehebung

**HaAtrium erscheint nicht im Dialog »Dashboard hinzufügen« → erst die Seite neu laden** (die Resource muss einmal geladen sein).

**Manuell verwaltete Lovelace-Resources (YAML):**
Wenn du deine Lovelace-Resources per YAML verwaltest, füge die Resource von Hand hinzu: `/hacsfiles/haatrium/haatrium.js` (type: `module`).

## Credits

- Homio-Design von [iamtherufus](https://github.com/iamtherufus/Homio)
- [hki-elements](https://github.com/jimz011/hki-elements) von jimz011
- [Lit](https://lit.dev) (BSD-3-Clause)
- Build-Skript adaptiert aus HaCasa von Damian Eickhoff

Die vollständigen Lizenzvermerke stehen in der [NOTICE.md](NOTICE.md).

## Lizenz

MIT — der vollständige Lizenztext steht in der Datei [LICENSE](LICENSE).
