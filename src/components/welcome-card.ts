// src/components/welcome-card.ts — Willkommens-Karte (D-09/D-11): Titel, Version, Phase-2-Hinweis,
// Repo-Link. Lit 3: alles unter "lit" importieren (keine lit-element/lit-html-Einzelpakete).
// Kein innerHTML/unsafeHTML — nur Lit-Templates mit statischen Werten (auto-escaped, ASVS V5);
// <ha-card> ist ein HA-Laufzeit-Element (existiert nur im HA-Frontend, nicht importierbar).
import { LitElement, html, css } from "lit";
import { t, setLanguage } from "../lang";

export class HaAtriumWelcome extends LitElement {
  static properties = { version: { type: String } };
  declare version: string;

  static getCardSize() {
    return 3; // Masonry-Höhen-Hinweis (Card-API)
  }

  setConfig(config: { version?: string }) {
    this.version = config.version ?? "";
  }

  // hass wird von HA automatisch gesetzt — die Willkommens-Karte braucht nur die Sprache für t()
  set hass(_hass: { language?: string }) {
    setLanguage(_hass.language ?? "en");
  }

  static styles = css`
    :host {
      display: block;
      padding: 24px;
    }
    .version {
      font-weight: 600;
    }
    a {
      color: var(--primary-color);
    }
  `;

  protected render() {
    return html`
      <ha-card>
        <h1>${t("welcome.title")}</h1>
        <p class="version">HaAtrium v${this.version}</p>
        <p>${t("welcome.phase2")}</p>
        <p>
          <a href="https://github.com/clickme83/haatrium" target="_blank" rel="noreferrer">
            github.com/clickme83/haatrium
          </a>
        </p>
      </ha-card>
    `;
  }
}

customElements.define("haatrium-welcome", HaAtriumWelcome);
