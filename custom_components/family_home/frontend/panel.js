const DEFAULT_APPEARANCE = {
  mode: "auto", palette: "indigo", lightAccent: "#4441A8", darkAccent: "#B9B9FF",
};
const PALETTES = {
  indigo: {
    light: ["#F3F5FA", "#FFFFFF", "#14182A", "#485166", "#DCE1EC", "#4441A8"],
    dark: ["#151827", "#23283C", "#F4F5FC", "#BEC5DA", "#424963", "#B9B9FF"],
  },
  ocean: {
    light: ["#F1F6FA", "#FFFFFF", "#132334", "#465A6C", "#D6E3EE", "#205D98"],
    dark: ["#121D29", "#203247", "#EFF6FF", "#BBCDE1", "#3F5871", "#9ACBFF"],
  },
  plum: {
    light: ["#F7F3FA", "#FFFFFF", "#251933", "#5C4D69", "#E4D9ED", "#734498"],
    dark: ["#21182B", "#362943", "#FBF2FF", "#DBCAE6", "#594867", "#D8B5F5"],
  },
};
const APPEARANCE_API = "family_home/appearance";
const styles = new URL("./panel.css", import.meta.url);
styles.search = new URL(import.meta.url).search;
const DAY_MS = 86400000;

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);
}

function luminance(rgb) {
  const linear = rgb.map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
}

function rgb(hex) {
  return hex.slice(1).match(/.{2}/g).map((channel) => parseInt(channel, 16));
}

function readableAccent(hex, backgrounds, dark) {
  const channels = rgb(hex);
  const target = dark ? 255 : 0;
  const surfaces = backgrounds.map((background) => luminance(rgb(background)));
  for (let step = 0; step <= 20; step++) {
    const color = channels.map((channel) => Math.round(channel + (target - channel) * step / 20));
    const light = luminance(color);
    if (surfaces.every((surface) => (Math.max(light, surface) + 0.05) / (Math.min(light, surface) + 0.05) >= 4.5)) {
      return `rgb(${color.join(", ")})`;
    }
  }
  return dark ? "#FFFFFF" : "#000000";
}

function eventDate(value) {
  return new Date(value.dateTime || `${value.date}T00:00:00`);
}

function eventMarkup(event, now) {
  const start = eventDate(event.start);
  const end = eventDate(event.end);
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const day = start <= now && end > now ? "Happening now"
    : start.toDateString() === now.toDateString() ? "Today"
    : start.toDateString() === tomorrow.toDateString() ? "Tomorrow"
    : new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" }).format(start);
  const time = event.start.date ? "All day"
    : new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(start);
  return `<strong>${escapeHtml(event.summary || "Untitled event")}</strong>
    <span class="muted">${escapeHtml(day)}${day === "Happening now" && !event.start.date ? "" : ` · ${escapeHtml(time)}`}</span>`;
}

class FamilyHomePanel extends HTMLElement {
  constructor() {
    super();
    this.root = this.attachShadow({ mode: "open" });
    this.root.innerHTML = `
      <link rel="stylesheet" href="${styles.href}">
      <div class="shell">
        <header>
          <button class="icon-button" data-action="menu" aria-label="Open Home Assistant menu">☰</button>
          <span class="brand">Family Home</span>
          <span id="account" class="account"></span>
        </header>
        <nav aria-label="Family Home">
          <button data-page="today">Today</button>
          <button data-page="agenda">Agenda</button>
          <button data-page="appearance">Appearance</button>
        </nav>
        <main>
          <section id="today" aria-labelledby="today-title">
            <h1 id="today-title" tabindex="-1">Today</h1>
            <div class="cards">
              <article id="next-card" class="card">
                <h2>Up next</h2>
                <div id="next" class="event"></div>
                <button class="link-button" data-page="agenda">Open family agenda</button>
              </article>
              <article id="chores-card" class="card">
                <h2>Chores</h2>
                <div id="chores"></div>
              </article>
              <article id="dinner-card" class="card">
                <h2>Dinner tonight</h2>
                <p id="dinner"></p>
              </article>
              <article id="quick-card" class="card">
                <h2>Quick actions</h2>
                <div id="shortcuts" class="shortcuts"></div>
                <p id="action-status" class="status" role="status"></p>
              </article>
            </div>
            <p id="empty" class="muted" hidden>Choose your sources in the Family Home integration settings.</p>
          </section>
          <section id="agenda" aria-labelledby="agenda-title" hidden>
            <h1 id="agenda-title" tabindex="-1">Family agenda</h1>
            <article class="card">
              <h2>Next seven days</h2>
              <div id="events"></div>
              <button class="link-button" data-action="refresh">Refresh agenda</button>
            </article>
          </section>
          <section id="appearance" aria-labelledby="appearance-title" hidden>
            <h1 id="appearance-title" tabindex="-1">Appearance</h1>
            <form class="card" id="theme-form">
              <fieldset>
                <legend>Mode</legend>
                <div class="choices">
                  <label><input type="radio" name="mode" value="auto"> Auto</label>
                  <label><input type="radio" name="mode" value="light"> Light</label>
                  <label><input type="radio" name="mode" value="dark"> Dark</label>
                </div>
                <p class="muted">Auto follows this device’s setting.</p>
              </fieldset>
              <fieldset>
                <legend>Color palette</legend>
                <div class="choices">
                  <label><input type="radio" name="palette" value="indigo"> Indigo</label>
                  <label><input type="radio" name="palette" value="ocean"> Ocean</label>
                  <label><input type="radio" name="palette" value="plum"> Plum</label>
                  <label><input type="radio" name="palette" value="custom"> Custom</label>
                </div>
                <div id="custom-colors" class="choices" hidden>
                  <label>Light accent <input type="color" name="lightAccent"></label>
                  <label>Dark accent <input type="color" name="darkAccent"></label>
                </div>
              </fieldset>
              <div class="choices">
                <button type="submit" id="save">Save appearance</button>
                <button type="button" data-action="reset">Reset preview</button>
              </div>
              <p class="status" id="appearance-status" role="status"></p>
            </form>
          </section>
        </main>
      </div>`;

    this.systemMode = window.matchMedia("(prefers-color-scheme: dark)");
    this.saved = { ...DEFAULT_APPEARANCE };
    this.theme = { ...DEFAULT_APPEARANCE };
    this.config = {};
    this.page = "today";
    this.events = [];
    this.calendarStatus = "missing";
    this.calendarRequest = 0;
    this.preferenceRequest = 0;
    this.refreshMode = () => this.applyTheme();
    this.root.addEventListener("click", (event) => this.handleClick(event));
    this.root.addEventListener("input", (event) => {
      if (event.target.form?.id === "theme-form") this.preview();
    });
    this.node("theme-form").addEventListener("submit", (event) => {
      event.preventDefault();
      this.saveAppearance();
    });
    this.switchPage("today");
  }

  connectedCallback() {
    this.fillAppearance();
    this.systemMode.addEventListener("change", this.refreshMode);
    this.timer = window.setInterval(() => {
      this.updateCalendar();
      if (Date.now() - (this.lastCalendarFetch || 0) >= 5 * 60000) this.loadCalendar();
    }, 30000);
    this.loadCalendar();
    this.loadAppearance();
  }

  disconnectedCallback() {
    this.systemMode.removeEventListener("change", this.refreshMode);
    window.clearInterval(this.timer);
    this.calendarRequest++;
    this.preferenceRequest++;
  }

  set hass(value) {
    const previous = this._hass;
    this._hass = value;
    if (!value) return;
    this.node("account").textContent = value.user?.name || "";
    if (value.user?.id !== previous?.user?.id) {
      this.saved = { ...DEFAULT_APPEARANCE };
      this.fillAppearance();
      this.loadAppearance();
      this.loadCalendar();
    } else if (this.config.calendar &&
      value.states[this.config.calendar]?.last_updated !== previous?.states[this.config.calendar]?.last_updated) {
      this.loadCalendar();
    }
    this.updateToday();
  }

  set panel(value) {
    const previous = this.config.calendar;
    this.config = value?.config || {};
    this.updateToday();
    if (previous !== this.config.calendar) this.loadCalendar();
  }

  node(id) {
    return this.root.getElementById(id);
  }

  markup(id, html) {
    const node = this.node(id);
    if (node.renderedHtml === html) return;
    node.renderedHtml = html;
    node.innerHTML = html;
  }

  handleClick(event) {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.dataset.page) this.switchPage(button.dataset.page, true);
    switch (button.dataset.action) {
      case "menu":
        this.dispatchEvent(new CustomEvent("hass-toggle-menu", { bubbles: true, composed: true }));
        break;
      case "light":
        this.toggleLight();
        break;
      case "refresh":
        this.loadCalendar();
        break;
      case "reset":
        this.fillAppearance();
        break;
    }
  }

  switchPage(page, focus = false) {
    if (this.page === "appearance" && page !== "appearance" && !this.saving) this.fillAppearance();
    for (const name of ["today", "agenda", "appearance"]) this.node(name).hidden = name !== page;
    for (const button of this.root.querySelectorAll("nav [data-page]")) {
      if (button.dataset.page === page) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    }
    this.page = page;
    if (page === "appearance" && !this.appearanceLoaded && !this.saving) this.loadAppearance();
    if (focus) this.node(`${page}-title`).focus();
  }

  updateToday() {
    const states = this._hass?.states || {};
    const { calendar, dinner, grocery, costco, light, skips } = this.config;
    const members = [...new Set((this.config.chore_members || "").split(",").map((name) => name.trim()).filter(Boolean))];

    this.node("next-card").hidden = !calendar;
    this.node("dinner-card").hidden = !dinner;
    this.node("chores-card").hidden = !members.length;
    this.node("quick-card").hidden = !(grocery || costco || light);
    this.node("empty").hidden = Boolean(calendar || dinner || members.length || grocery || costco || light);

    const dinnerState = states[dinner]?.state?.trim();
    this.node("dinner").textContent = !dinnerState || ["unavailable", "unknown"].includes(dinnerState)
      ? "Dinner plan unavailable."
      : ["none", "no dinner planned"].includes(dinnerState.toLowerCase()) ? "No dinner planned." : dinnerState;

    const excluded = states[skips]?.attributes?.excluded_chores;
    const skipped = new Set(Array.isArray(excluded) ? excluded : []);
    const chores = Object.values(states).filter((state) => state.entity_id.includes("_choreops_chore_status_"));
    this.markup("chores", members.map((member) => {
      const slug = member.toLowerCase().replace(/[^a-z0-9_]+/g, "_");
      const active = chores.filter((state) => state.entity_id.startsWith(`sensor.${slug}_choreops_chore_status_`) &&
        !["unavailable", "unknown"].includes(state.state));
      const count = active.filter((state) => ["pending", "due", "overdue"].includes(state.state) &&
        !skipped.has(state.entity_id)).length;
      return `<p class="chore"><strong>${escapeHtml(member)}</strong>
        <span class="badge">${active.length ? `${count} left` : "Unavailable"}</span></p>`;
    }).join(""));

    const lightState = states[light]?.state;
    const hasLight = ["on", "off"].includes(lightState);
    const todoLink = (id, label) => id && states[id] && !["unknown", "unavailable"].includes(states[id].state)
      ? `<a class="shortcut" href="/todo?entity_id=${encodeURIComponent(id)}">${label}</a>`
      : id ? `<span class="shortcut muted">${label} · Unavailable</span>` : "";
    this.markup("shortcuts", [
      todoLink(grocery, "Grocery list"),
      todoLink(costco, "Costco list"),
      light ? `<button type="button" data-action="light" class="shortcut"${hasLight && !this.toggling ? "" : " disabled"}>Living room light
        <span>${this.toggling ? "Updating…" : hasLight ? lightState === "on" ? "On" : "Off" : "Unavailable"}</span></button>` : "",
    ].join(""));
  }

  async toggleLight() {
    const { light } = this.config;
    if (!light || this.toggling) return;
    this.toggling = true;
    this.node("action-status").textContent = "";
    this.updateToday();
    try {
      await this._hass.callService("light", "toggle", {}, { entity_id: light });
    } catch {
      this.node("action-status").textContent = "Couldn’t toggle the light.";
    } finally {
      this.toggling = false;
      this.updateToday();
    }
  }

  async loadCalendar() {
    if (!this.isConnected || !this._hass?.user) return;
    const calendar = this.config.calendar;
    const request = ++this.calendarRequest;
    if (calendar !== this.calendarSource) this.events = [];
    this.calendarSource = calendar;
    this.lastCalendarFetch = Date.now();
    this.calendarStatus = calendar ? "loading" : "missing";
    this.updateCalendar();
    if (!calendar) return;
    const now = new Date();
    const range = new URLSearchParams({
      start: now.toISOString(), end: new Date(now.getTime() + 7 * DAY_MS).toISOString(),
    });
    try {
      const events = await this._hass.callApi("GET", `calendars/${encodeURIComponent(calendar)}?${range}`);
      if (request !== this.calendarRequest) return;
      this.events = events.filter((event) => event.start && event.end &&
        Number.isFinite(+eventDate(event.start)) && Number.isFinite(+eventDate(event.end)));
      this.calendarStatus = "ready";
    } catch {
      if (request !== this.calendarRequest) return;
      this.events = [];
      this.calendarStatus = "error";
    }
    this.updateCalendar();
  }

  updateCalendar() {
    const now = new Date();
    const upcoming = this.events.filter((event) => eventDate(event.end) > now)
      .sort((first, second) => eventDate(first.start) - eventDate(second.start));
    const fallback = {
      missing: "Choose a family calendar in the integration settings.",
      loading: "Loading family events…",
      ready: "No family events in the next seven days.",
      error: "Family calendar unavailable.",
    }[this.calendarStatus];
    this.markup("next", upcoming.length ? eventMarkup(upcoming[0], now) : `<span class="muted">${fallback}</span>`);
    this.markup("events", upcoming.length
      ? `<ul class="events">${upcoming.map((event) => `<li class="event">${eventMarkup(event, now)}</li>`).join("")}</ul>`
      : `<p class="muted">${fallback}</p>`);
  }

  async loadAppearance() {
    if (!this.isConnected || !this._hass?.user || this.saving) return;
    const request = ++this.preferenceRequest;
    this.appearanceLoaded = false;
    this.node("save").disabled = true;
    try {
      const result = await this._hass.callApi("GET", APPEARANCE_API);
      if (request !== this.preferenceRequest) return;
      this.saved = { ...DEFAULT_APPEARANCE, ...result };
      this.appearanceLoaded = true;
      this.fillAppearance();
    } catch {
      if (request !== this.preferenceRequest) return;
      this.node("appearance-status").textContent = "Couldn’t load your appearance. Reopen Appearance to retry.";
    } finally {
      if (request === this.preferenceRequest) this.node("save").disabled = !this.appearanceLoaded;
    }
  }

  fillAppearance() {
    const form = this.node("theme-form");
    for (const input of form.querySelectorAll("input")) {
      const value = this.saved[input.name];
      if (input.type === "radio") input.checked = input.value === value;
      else input.value = value;
    }
    this.node("appearance-status").textContent = "";
    this.preview();
  }

  preview() {
    this.theme = Object.fromEntries(new FormData(this.node("theme-form")));
    this.node("custom-colors").hidden = this.theme.palette !== "custom";
    this.applyTheme();
  }

  applyTheme() {
    const dark = this.theme.mode === "dark" || (this.theme.mode === "auto" && this.systemMode.matches);
    const mode = dark ? "dark" : "light";
    const palette = Object.hasOwn(PALETTES, this.theme.palette) ? this.theme.palette : "indigo";
    const [background, surface, text, muted, line, accent] = PALETTES[palette][mode];
    const customAccent = this.theme.palette === "custom" && this.theme[`${mode}Accent`];
    const colors = {
      background, surface, text, muted, line,
      accent: readableAccent(customAccent || accent, [background, surface], dark),
    };
    this.style.colorScheme = mode;
    for (const [name, value] of Object.entries(colors)) this.style.setProperty(`--family-home-${name}`, value);
  }

  async saveAppearance() {
    if (!this.appearanceLoaded || this.saving) return;
    const appearance = { ...this.theme };
    this.saving = true;
    const elements = [...this.node("theme-form").elements];
    for (const control of elements) control.disabled = true;
    this.node("appearance-status").textContent = "Saving…";
    try {
      this.saved = await this._hass.callApi("POST", APPEARANCE_API, appearance);
      this.node("appearance-status").textContent = "Saved for your account.";
    } catch {
      this.node("appearance-status").textContent = "Couldn’t save your appearance. Try again.";
    } finally {
      for (const control of elements) control.disabled = false;
      this.saving = false;
    }
  }
}

if (!customElements.get("family-home-panel")) {
  customElements.define("family-home-panel", FamilyHomePanel);
}
