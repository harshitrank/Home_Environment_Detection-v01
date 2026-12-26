"use strict";

const habitatAppStateExcludedKeys = new Set([
  "habitatSession",
  "habitatAdmin",
]);
const originalHabitatSetItem = Storage.prototype.setItem;
Storage.prototype.setItem = function (key, value) {
  originalHabitatSetItem.call(this, key, value);
  if (!key.startsWith("habitat") || habitatAppStateExcludedKeys.has(key)) return;
  let parsedValue = value;
  try {
    parsedValue = JSON.parse(value);
  } catch (_) {
    parsedValue = value;
  }
  fetch("/api/app-state", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ key, value: parsedValue }),
  }).catch(() => {});
};

for (let index = 0; index < localStorage.length; index += 1) {
  const key = localStorage.key(index);
  if (!key || !key.startsWith("habitat") || habitatAppStateExcludedKeys.has(key)) continue;
  const value = localStorage.getItem(key);
  let parsedValue = value;
  try {
    parsedValue = JSON.parse(value);
  } catch (_) {
    parsedValue = value;
  }
  fetch("/api/app-state", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ key, value: parsedValue }),
  }).catch(() => {});
}

fetch("/api/app-state", { cache: "no-store" })
  .then((response) => response.ok ? response.json() : null)
  .then((payload) => {
    if (!payload?.state) return;
    for (const [key, value] of Object.entries(payload.state)) {
      if (!key.startsWith("habitat") || habitatAppStateExcludedKeys.has(key)) continue;
      const storedValue = typeof value === "string" ? value : JSON.stringify(value);
      originalHabitatSetItem.call(localStorage, key, storedValue);
    }
  })
  .catch(() => {});

const pageName = document.body.dataset.page;
if (document.querySelector(".app-shell")) {
  document.body.insertAdjacentHTML("beforeend", `
    <section class="panel wellness-chat" id="wellness-chat-panel" aria-labelledby="assistant-title" aria-modal="false" role="dialog" hidden>
      <div class="panel-heading">
        <div><p class="eyebrow">Habitat assistant</p><h2 id="assistant-title">A quiet conversation</h2></div>
        <div class="chat-panel-actions"><span class="status-pill good">Ready</span><button class="chat-close" type="button" data-chat-close aria-label="Close assistant chat">×</button></div>
      </div>
      <div class="chat-messages" data-chat-messages aria-live="polite">
        <div class="chat-message assistant"><strong>Habitat</strong><p>Hi. What would feel helpful right now?</p></div>
      </div>
      <div class="chat-prompts" aria-label="Suggested prompts">
        <button type="button" data-chat-prompt="I feel stressed">I feel stressed</button>
        <button type="button" data-chat-prompt="Help me relax">Help me relax</button>
        <button type="button" data-chat-prompt="I need a focus tip">I need a focus tip</button>
      </div>
      <form class="chat-form" data-chat-form>
        <label class="sr-only" for="wellness-message">Message the Habitat assistant</label>
        <input id="wellness-message" name="message" placeholder="Share what is on your mind..." autocomplete="off">
        <button class="button button-primary" type="submit" aria-label="Send message">→</button>
      </form>
      <p class="assistant-disclaimer">General wellness support only—not diagnosis or emergency care.</p>
    </section>
    <button class="wellness-chat-launcher" type="button" data-chat-launcher aria-controls="wellness-chat-panel" aria-expanded="false" aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight" aria-label="Open Habitat assistant chat. Drag to move; use arrow keys when focused." title="Habitat assistant · drag to move">
      <svg class="chat-bot-icon" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
        <path d="M16 3v4M13.5 3h5" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2"/>
        <rect x="5" y="8" width="22" height="19" rx="6" fill="none" stroke="currentColor" stroke-width="2"/>
        <path d="M2.5 15h2.5M27 15h2.5M11 16h.01M21 16h.01M12 21h8" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2.5"/>
      </svg>
      <span class="sr-only">Habitat assistant</span>
    </button>
  `);
}
document.querySelectorAll("[data-nav]").forEach((link) => {
  if (link.dataset.nav === pageName) {
    link.classList.add("active");
    link.setAttribute("aria-current", "page");
  }
});

const sidebarToggle = document.querySelector("[data-sidebar-toggle]");
const closeSidebar = () => document.body.classList.remove("sidebar-open");
sidebarToggle?.addEventListener("click", () => document.body.classList.toggle("sidebar-open"));
document.querySelector("[data-sidebar-close]")?.addEventListener("click", closeSidebar);
document.querySelectorAll(".sidebar .nav-link").forEach((link) => link.addEventListener("click", closeSidebar));

document.querySelectorAll("[data-refresh]").forEach((button) => {
  button.addEventListener("click", () => {
    const original = button.innerHTML;
    button.disabled = true;
    button.textContent = "Updated just now";
    window.setTimeout(() => {
      button.innerHTML = original;
      button.disabled = false;
    }, 1400);
  });
});

const scheduleGrid = document.querySelector(".schedule-grid");
const scheduleStorageKey = "habitatSchedules";
const scheduleModal = document.querySelector("#schedule-modal");
const scheduleForm = document.querySelector("[data-schedule-form]");
let editingScheduleCard = null;
const applySchedule = (card, schedule) => {
  card.dataset.scheduleId = schedule.id;
  const category = card.querySelector(":scope > .eyebrow");
  const title = card.querySelector(":scope > h3");
  const description = card.querySelector(":scope > .muted");
  const details = card.querySelectorAll(".schedule-meta span");
  const toggle = card.querySelector("[data-schedule-toggle]");
  const status = card.querySelector(".schedule-footer .status-pill");
  if (category) category.textContent = schedule.category;
  if (title) title.textContent = schedule.name;
  if (description) description.textContent = schedule.description;
  if (details[0]) details[0].textContent = `◷ ${schedule.recurrence}`;
  if (details[1]) details[1].textContent = schedule.time;
  if (toggle instanceof HTMLInputElement) {
    toggle.checked = schedule.enabled;
    toggle.setAttribute("aria-label", `Enable ${schedule.name} routine`);
  }
  card.dataset.state = schedule.enabled ? "active" : "paused";
  if (status) {
    status.textContent = schedule.enabled ? "Active" : "Paused";
    status.classList.toggle("good", schedule.enabled);
  }
};
const saveSchedules = () => {
  if (!scheduleGrid) return;
  const schedules = [...scheduleGrid.querySelectorAll("[data-schedule-card]")].map((card) => ({
    id: card.dataset.scheduleId,
    name: card.querySelector(":scope > h3")?.textContent || "",
    category: card.querySelector(":scope > .eyebrow")?.textContent || "",
    description: card.querySelector(":scope > .muted")?.textContent || "",
    recurrence: card.querySelector(".schedule-meta span:first-child")?.textContent.replace(/^◷\s*/, "") || "",
    time: card.querySelector(".schedule-meta span:last-child")?.textContent || "",
    enabled: card.querySelector("[data-schedule-toggle]")?.checked ?? false,
  }));
  localStorage.setItem(scheduleStorageKey, JSON.stringify(schedules));
  schedules.forEach((schedule) => {
    fetch("/api/schedules", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(schedule),
    }).catch(() => {});
  });
};
const updateActiveScheduleCount = () => {
  const count = document.querySelector("[data-active-count]");
  if (count) count.textContent = String(document.querySelectorAll('[data-schedule-card][data-state="active"]').length);
};
if (scheduleGrid) {
  const savedSchedules = JSON.parse(localStorage.getItem(scheduleStorageKey) || "[]");
  if (!Array.isArray(savedSchedules)) throw new TypeError("Saved schedules must be a list.");
  for (const schedule of savedSchedules) {
    let card = [...scheduleGrid.querySelectorAll("[data-schedule-card]")].find((item) => item.dataset.scheduleId === schedule.id);
    if (!card) {
      const template = scheduleGrid.querySelector("[data-schedule-card]");
      if (!template) break;
      card = template.cloneNode(true);
      scheduleGrid.append(card);
    }
    applySchedule(card, schedule);
  }
  updateActiveScheduleCount();
}

if (scheduleGrid) {
  fetch("/api/schedules", { cache: "no-store" })
    .then((response) => response.ok ? response.json() : Promise.reject(new Error("Could not load schedules")))
    .then((payload) => {
      if (!Array.isArray(payload.schedules) || payload.schedules.length === 0) {
        saveSchedules();
        return;
      }
      for (const schedule of payload.schedules) {
        let card = [...scheduleGrid.querySelectorAll("[data-schedule-card]")]
          .find((item) => item.dataset.scheduleId === schedule.id);
        if (!card) {
          const template = scheduleGrid.querySelector("[data-schedule-card]");
          if (!template) continue;
          card = template.cloneNode(true);
          scheduleGrid.append(card);
        }
        applySchedule(card, schedule);
      }
      updateActiveScheduleCount();
    })
    .catch(() => {});

  const refreshScheduleLiveStatus = async () => {
    try {
      const response = await fetch("/api/schedules/live", { cache: "no-store" });
      if (!response.ok) throw new Error(`Live schedule data returned HTTP ${response.status}`);
      const reading = await response.json();
      const summary = document.querySelector("[data-schedule-live-summary]");
      if (summary) {
        summary.textContent = `Live ESP32: ${Number(reading.temperature).toFixed(1)} °C · ${Number(reading.humidity).toFixed(1)}% RH · Gas ${reading.gas} ADC · Noise ${reading.noise}`;
      }
      const airCard = document.querySelector('[data-schedule-id="fresh-air-reset"]');
      if (airCard) {
        const status = airCard.querySelector(".schedule-footer .status-pill");
        if (status && airCard.dataset.state === "active") {
          status.textContent = reading.gas >= 1800 ? "Gas alert" : "Air normal";
          status.classList.toggle("good", reading.gas < 1800);
          status.classList.toggle("alert", reading.gas >= 1800);
        }
      }
      const comfortCard = document.querySelector('[data-schedule-id="sleep-comfort"]');
      if (comfortCard) {
        const status = comfortCard.querySelector(".schedule-footer .status-pill");
        if (status && comfortCard.dataset.state === "active") {
          const comfortable = reading.temperature >= 18 && reading.temperature <= 30 && reading.humidity >= 25 && reading.humidity <= 70;
          status.textContent = comfortable ? "Comfort normal" : "Comfort alert";
          status.classList.toggle("good", comfortable);
          status.classList.toggle("alert", !comfortable);
        }
      }
      const daylightCard = document.querySelector('[data-schedule-id="daylight-balance"]');
      if (daylightCard) {
        const status = daylightCard.querySelector(".schedule-footer .status-pill");
        if (status && daylightCard.dataset.state === "active") {
          status.textContent = "Reminder ready";
          status.classList.add("good");
        }
      }
    } catch (error) {
      const summary = document.querySelector("[data-schedule-live-summary]");
      if (summary) summary.textContent = "Live sensor data is temporarily unavailable.";
    }
  };
  refreshScheduleLiveStatus();
  window.setInterval(refreshScheduleLiveStatus, 5000);
}

const parseScheduleTime = (value) => {
  const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(value.trim());
  if (!match) return "20:00";
  let hour = Number(match[1]) % 12;
  if (match[3].toUpperCase() === "PM") hour += 12;
  return `${String(hour).padStart(2, "0")}:${match[2]}`;
};
const formatScheduleTime = (value) => {
  const [hourText, minute] = value.split(":");
  const hour = Number(hourText);
  return `${hour % 12 || 12}:${minute} ${hour >= 12 ? "PM" : "AM"}`;
};
const openScheduleEditor = (card = null) => {
  if (!(scheduleModal instanceof HTMLDialogElement) || !(scheduleForm instanceof HTMLFormElement)) return;
  editingScheduleCard = card;
  scheduleForm.reset();
  const nameInput = scheduleForm.elements.namedItem("name");
  const categoryInput = scheduleForm.elements.namedItem("category");
  const descriptionInput = scheduleForm.elements.namedItem("description");
  const recurrenceInput = scheduleForm.elements.namedItem("recurrence");
  const timeInput = scheduleForm.elements.namedItem("time");
  if (!(nameInput instanceof HTMLInputElement) || !(categoryInput instanceof HTMLSelectElement) ||
      !(descriptionInput instanceof HTMLInputElement) ||
      !(recurrenceInput instanceof HTMLInputElement) || !(timeInput instanceof HTMLInputElement)) return;
  nameInput.value = card?.querySelector(":scope > h3")?.textContent || "";
  categoryInput.value = card?.querySelector(":scope > .eyebrow")?.textContent || "Air quality";
  descriptionInput.value = card?.querySelector(":scope > .muted")?.textContent || "";
  recurrenceInput.value = card?.querySelector(".schedule-meta span:first-child")?.textContent.replace(/^◷\s*/, "") || "Every day";
  timeInput.value = parseScheduleTime(card?.querySelector(".schedule-meta span:last-child")?.textContent || "8:00 PM");
  scheduleForm.querySelector("[data-schedule-dialog-title]").textContent = card ? "Edit schedule" : "Create schedule";
  scheduleForm.querySelector("[data-schedule-submit]").textContent = card ? "Save changes" : "Create schedule";
  scheduleForm.querySelector("[data-schedule-message]").textContent = "";
  scheduleModal.showModal();
  nameInput.focus();
};
document.querySelector("[data-schedule-create]")?.addEventListener("click", () => openScheduleEditor());
scheduleGrid?.addEventListener("click", (event) => {
  if (!(event.target instanceof Element)) return;
  const button = event.target.closest("[data-schedule-edit]");
  const card = button?.closest("[data-schedule-card]");
  if (card) openScheduleEditor(card);
});
scheduleForm?.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!(scheduleForm instanceof HTMLFormElement) || !scheduleGrid) return;
  const formData = new FormData(scheduleForm);
  const name = String(formData.get("name") || "").trim();
  const category = String(formData.get("category") || "").trim();
  const recurrence = String(formData.get("recurrence") || "").trim();
  const time = String(formData.get("time") || "");
  const nameInput = scheduleForm.elements.namedItem("name");
  const recurrenceInput = scheduleForm.elements.namedItem("recurrence");
  if (!name) {
    if (nameInput instanceof HTMLInputElement) {
      nameInput.value = "";
      nameInput.setCustomValidity("Enter a routine name.");
      nameInput.reportValidity();
      nameInput.setCustomValidity("");
    }
    return;
  }
  if (!recurrence) {
    const message = scheduleForm.querySelector("[data-schedule-message]");
    if (message) message.textContent = "Enter when this routine should run.";
    if (recurrenceInput instanceof HTMLInputElement) recurrenceInput.focus();
    return;
  }
  const template = scheduleGrid.querySelector("[data-schedule-card]");
  if (!template || !time || !recurrence) return;
  const card = editingScheduleCard || template.cloneNode(true);
  applySchedule(card, {
    id: editingScheduleCard?.dataset.scheduleId || `custom-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name,
    category,
    description: String(formData.get("description") || "").trim() || "Custom home reminder",
    recurrence,
    time: formatScheduleTime(time),
    enabled: editingScheduleCard?.querySelector("[data-schedule-toggle]")?.checked ?? true,
  });
  if (!editingScheduleCard) {
    scheduleGrid.append(card);
    const filter = document.querySelector("[data-filter].selected")?.dataset.filter || "all";
    if (filter === "paused") document.querySelector("[data-filter='all']")?.click();
  }
  saveSchedules();
  updateActiveScheduleCount();
  editingScheduleCard = null;
  scheduleModal?.close();
});
scheduleForm?.querySelectorAll("[data-schedule-close]").forEach((button) => {
  button.addEventListener("click", () => scheduleModal?.close());
});
scheduleModal?.addEventListener("close", () => {
  editingScheduleCard = null;
});

document.querySelectorAll("[data-period]").forEach((select) => {
  select.addEventListener("change", () => {
    const chart = select.closest(".panel")?.querySelector(".chart-scale");
    if (chart) chart.textContent = `Showing ${select.value.toLowerCase()} · sample data`;
  });
});

document.querySelectorAll("[data-filter]").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll("[data-filter]").forEach((item) => item.classList.toggle("selected", item === button));
    document.querySelectorAll("[data-schedule-card]").forEach((card) => {
      card.hidden = button.dataset.filter !== "all" && card.dataset.state !== button.dataset.filter;
    });
  });
});

scheduleGrid?.addEventListener("change", (event) => {
  const toggle = event.target;
  if (!(toggle instanceof HTMLInputElement) || !toggle.matches("[data-schedule-toggle]")) return;
  const card = toggle.closest("[data-schedule-card]");
  if (!card) return;
  const enabled = toggle.checked;
  card.dataset.state = enabled ? "active" : "paused";
  const status = card.querySelector(".schedule-footer .status-pill");
  if (status) {
    status.textContent = enabled ? "Active" : "Paused";
    status.classList.toggle("good", enabled);
  }
  updateActiveScheduleCount();
  saveSchedules();
});

document.querySelectorAll("[data-modal-open]").forEach((button) => {
  button.addEventListener("click", () => {
    const modal = document.getElementById(button.dataset.modalOpen);
    if (modal instanceof HTMLDialogElement) modal.showModal();
  });
});

const authForm = document.querySelector("[data-auth-form]");
const authSwitch = document.querySelector("[data-auth-switch]");
const demoLoginButton = document.querySelector("[data-demo-login]");

authSwitch?.addEventListener("click", () => {
  if (!authForm) return;
  const isLogin = authForm.dataset.mode === "login";
  if (demoLoginButton) demoLoginButton.hidden = isLogin;
  authForm.dataset.mode = isLogin ? "register" : "login";
  authForm.querySelectorAll(".registration-fields").forEach((field) => {
    field.hidden = isLogin ? false : true;
  });
  const termsInput = authForm.querySelector("[name='terms']");
  if (termsInput instanceof HTMLInputElement) termsInput.required = isLogin;
  const title = document.querySelector("#signin-title");
  const eyebrow = document.querySelector(".auth-card > .eyebrow");
  const copy = document.querySelector(".auth-card > .muted");
  const submit = authForm.querySelector("button[type='submit']");
  if (title) title.textContent = isLogin ? "Create your account" : "Sign in to your space";
  if (eyebrow) eyebrow.textContent = isLogin ? "Join Habitat" : "Welcome home";
  if (copy) copy.textContent = isLogin ? "Set up a local preview account." : "Your environment dashboard is just a moment away.";
  if (submit) submit.innerHTML = isLogin ? 'Create account <span aria-hidden="true">→</span>' : 'Sign in <span aria-hidden="true">→</span>';
  const switchCopy = document.querySelector("[data-auth-switch-copy]");
  if (switchCopy) switchCopy.textContent = isLogin ? "Already have an account?" : "New to Habitat?";
  authSwitch.textContent = isLogin ? "Sign in" : "Create an account";
});

demoLoginButton?.addEventListener("click", () => {
  localStorage.setItem("habitatName", "Demo User");
  localStorage.setItem("habitatEmail", "demo@habitat.example");
  localStorage.setItem("habitatSession", "active");
  window.location.href = "dashboard.html";
});

authForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const message = authForm.querySelector(".form-message");
  if (authForm.dataset.mode === "register") {
    const name = authForm.querySelector("[name='name']");
    const terms = authForm.querySelector("[name='terms']");
    if (!terms?.checked) {
      if (message) message.textContent = "Please accept the Terms and Conditions.";
      return;
    }
    if (name?.value.trim()) localStorage.setItem("habitatName", name.value.trim());
  }
  const email = authForm.querySelector("[name='email']")?.value.trim();
  const password = authForm.querySelector("[name='password']")?.value;
  if (authForm.dataset.mode === "login" && email?.toLowerCase() === "admin@gmail.com") {
    if (message) message.textContent = "Signing in...";
    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Administrator login failed.");
      localStorage.setItem("habitatName", "Administrator");
      localStorage.setItem("habitatEmail", email);
      localStorage.setItem("habitatSession", "active");
      localStorage.setItem("habitatAdmin", "active");
      window.location.href = "admin/index.html";
      return;
    } catch (error) {
      if (message) message.textContent = error instanceof Error ? error.message : "Administrator login failed.";
      return;
    }
  }
  if (authForm.dataset.mode === "register") {
    const name = authForm.querySelector("[name='name']")?.value.trim();
    if (message) message.textContent = "Creating your account...";
    try {
      const response = await fetch("/api/users/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Account registration failed.");
      localStorage.setItem("habitatName", name || "Habitat User");
      localStorage.setItem("habitatEmail", email);
      localStorage.setItem("habitatSession", "active");
      localStorage.setItem("habitatUserId", result.userId);
      window.location.href = "dashboard.html";
      return;
    } catch (error) {
      if (message) message.textContent = error instanceof Error ? error.message : "Account registration failed.";
      return;
    }
  }
  if (authForm.dataset.mode === "login" && email) {
    if (message) message.textContent = "Signing in...";
    try {
      const response = await fetch("/api/users/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Sign-in failed.");
      localStorage.setItem("habitatName", result.name);
      localStorage.setItem("habitatEmail", email);
      localStorage.setItem("habitatSession", "active");
      localStorage.setItem("habitatUserId", result.userId);
      window.location.href = "dashboard.html";
      return;
    } catch (error) {
      if (message) message.textContent = error instanceof Error ? error.message : "Sign-in failed.";
      return;
    }
  }
  if (email) localStorage.setItem("habitatEmail", email);
  localStorage.setItem("habitatSession", "active");
  window.location.href = "dashboard.html";
});

document.querySelectorAll("[data-logout]").forEach((button) => {
  button.addEventListener("click", () => {
    localStorage.removeItem("habitatSession");
    window.location.href = "index.html";
  });
});

const closeProfileMenus = () => {
  document.querySelectorAll("[data-profile-menu]").forEach((menu) => {
    menu.hidden = true;
    menu.closest(".profile-actions")?.querySelector("[data-profile-menu-toggle]")?.setAttribute("aria-expanded", "false");
  });
};

document.querySelectorAll("[data-profile-menu-toggle]").forEach((toggle) => {
  const menu = toggle.parentElement?.querySelector("[data-profile-menu]");
  if (!menu) return;
  toggle.addEventListener("click", () => {
    const shouldOpen = menu.hidden;
    closeProfileMenus();
    menu.hidden = !shouldOpen;
    toggle.setAttribute("aria-expanded", String(shouldOpen));
  });
});

document.addEventListener("click", (event) => {
  if (event.target instanceof Element && !event.target.closest(".profile-actions")) closeProfileMenus();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeProfileMenus();
});

const profileModal = document.querySelector("#profile-modal");
const profileForm = document.querySelector("[data-profile-form]");
const updateProfileDisplay = () => {
  const savedName = localStorage.getItem("habitatName");
  if (savedName) {
    document.querySelectorAll(".profile-chip strong, .settings-profile h2").forEach((name) => {
      name.textContent = savedName;
    });
    document.querySelectorAll(".avatar, .profile-avatar-large").forEach((avatar) => {
      avatar.textContent = savedName.charAt(0).toUpperCase();
    });
    if (document.body.dataset.page === "dashboard") {
      const greeting = document.querySelector(".page-heading h1");
      if (greeting?.firstChild) greeting.firstChild.textContent = `Good morning, ${savedName} `;
    }
  }

  const savedEmail = localStorage.getItem("habitatEmail");
  if (savedEmail) {
    document.querySelectorAll(".settings-profile .muted").forEach((email) => {
      email.textContent = savedEmail;
    });
  }
};
updateProfileDisplay();

const openProfileEditor = () => {
  if (!(profileModal instanceof HTMLDialogElement) || !profileForm) return;
  const nameInput = profileForm.querySelector("[name='name']");
  const emailInput = profileForm.querySelector("[name='email']");
  const message = profileForm.querySelector("[data-profile-message]");
  if (!(nameInput instanceof HTMLInputElement) || !(emailInput instanceof HTMLInputElement)) return;
  nameInput.value = localStorage.getItem("habitatName") || document.querySelector(".settings-profile h2")?.textContent || "Homeowner";
  emailInput.value = localStorage.getItem("habitatEmail") || document.querySelector(".settings-profile .muted")?.textContent || "";
  if (message) message.textContent = "";
  profileModal.showModal();
};

document.querySelectorAll("[data-profile-edit]").forEach((button) => {
  button.addEventListener("click", () => {
    closeProfileMenus();
    if (profileModal instanceof HTMLDialogElement) openProfileEditor();
    else window.location.href = "settings.html#edit-profile";
  });
});

document.querySelectorAll("[data-profile-close]").forEach((button) => {
  button.addEventListener("click", () => {
    if (profileModal instanceof HTMLDialogElement) profileModal.close();
  });
});

profileForm?.addEventListener("submit", (event) => {
  event.preventDefault();
  const nameInput = profileForm.querySelector("[name='name']");
  const emailInput = profileForm.querySelector("[name='email']");
  const message = profileForm.querySelector("[data-profile-message]");
  if (!(nameInput instanceof HTMLInputElement) || !(emailInput instanceof HTMLInputElement)) return;
  const name = nameInput.value.trim();
  const email = emailInput.value.trim();
  if (!name || !email) {
    if (message) message.textContent = "Enter your name and email address.";
    return;
  }
  localStorage.setItem("habitatName", name);
  localStorage.setItem("habitatEmail", email);
  updateProfileDisplay();
  if (profileModal instanceof HTMLDialogElement) profileModal.close();
});

if (profileModal instanceof HTMLDialogElement && window.location.hash === "#edit-profile") {
  openProfileEditor();
  window.history.replaceState(null, "", window.location.pathname);
}

const esp32UrlKey = "habitatEsp32Url";
const esp32DisabledKey = "habitatEsp32Disabled";
const defaultEsp32Origin = "http://172.20.10.3";
const getEsp32Origin = () => localStorage.getItem(esp32DisabledKey) === "true"
  ? ""
  : localStorage.getItem(esp32UrlKey) || defaultEsp32Origin;
const historyServerOrigin = ["localhost", "127.0.0.1", "::1"].includes(window.location.hostname)
  ? "http://127.0.0.1:5500"
  : window.location.origin === "null" ? "http://127.0.0.1:5500" : window.location.origin;
const sensorHistoryEndpoint = new URL("/api/readings", historyServerOrigin).toString();
const sensorConfigEndpoint = new URL("/api/config", historyServerOrigin).toString();
const sensorStatusEndpoint = new URL("/api/status", historyServerOrigin).toString();
const sensorLatestEndpoint = new URL("/api/latest", historyServerOrigin).toString();
const deviceGrid = document.querySelector(".device-grid");
const deviceStorageKey = "habitatCustomDevices";
const deletedDeviceStorageKey = "habitatDeletedDevices";
const deletedDeviceSerials = JSON.parse(localStorage.getItem(deletedDeviceStorageKey) || "[]");
if (!Array.isArray(deletedDeviceSerials)) throw new TypeError("Deleted device records must be a list.");
const normalizeEsp32Reading = (data) => {
  if (data && typeof data === "object" && !Array.isArray(data)) {
    data = {
      ...data,
      dhtErr: typeof data.dhtErr === "boolean"
        ? data.dhtErr
        : data.temp === null || data.hum === null,
      anyAlert: typeof data.anyAlert === "boolean"
        ? data.anyAlert
        : Boolean(data.airAlert || data.gasAlert || data.noiseAlert ||
                    data.tempAlert || data.humAlert),
    };
  }
  const numericKeys = ["air", "gas", "noise"];
  const alertKeys = ["dhtErr", "flame", "airAlert", "gasAlert", "noiseAlert", "tempAlert", "anyAlert"];
  if (!data || typeof data !== "object" || Array.isArray(data) ||
      !numericKeys.every((key) => Number.isFinite(data[key])) ||
      !alertKeys.every((key) => typeof data[key] === "boolean") ||
      (data.humidityAlert !== undefined && typeof data.humidityAlert !== "boolean") ||
      (!data.dhtErr && (!Number.isFinite(data.temp) || !Number.isFinite(data.hum)))) {
    return null;
  }
  // Older ESP32 sketches omit humidityAlert; infer it using the prototype 25-70% RH range.
  return {
    ...data,
    humidityAlert: typeof data.humidityAlert === "boolean"
      ? data.humidityAlert
      : !data.dhtErr && (data.hum <= 25 || data.hum >= 70),
  };
};
const configureSensorSource = (origin) => fetch(sensorConfigEndpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ origin }),
  }).then(async (response) => {
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || `HTTP ${response.status}`);
    return result;
  }).catch((error) => {
    const status = document.querySelector("[data-history-storage-status]");
    if (status) status.textContent = `Could not configure SQLite polling: ${error.message}`;
    throw error;
  });
const sensorCustomizationKey = "habitatSensorCustomization";
const sensorCardKeys = ["air", "temp", "hum", "gas", "noise", "flame"];
const sensorCustomizationDefaults = {
  visible: { air: true, gas: true, temp: true, hum: true, noise: true, flame: true },
  thresholds: { air: 2000, gas: 1800, noise: 1000, temp: 35, humidityMin: 25, humidityMax: 70 },
  order: ["air", "temp", "hum", "gas", "noise", "flame"],
};
const savedSensorCustomization = localStorage.getItem(sensorCustomizationKey);
const parsedSensorCustomization = savedSensorCustomization
  ? JSON.parse(savedSensorCustomization)
  : sensorCustomizationDefaults;
if (!parsedSensorCustomization || typeof parsedSensorCustomization !== "object" ||
    !parsedSensorCustomization.visible || !parsedSensorCustomization.thresholds) {
  throw new TypeError("Saved sensor customization is invalid.");
}
for (const key of ["air", "gas", "temp", "hum", "noise", "flame"]) {
  if (typeof parsedSensorCustomization.visible[key] !== "boolean") {
    throw new TypeError(`Saved visibility for ${key} is invalid.`);
  }
}
const sensorThresholdRanges = {
  air: [0, 4095],
  gas: [0, 4095],
  noise: [0, 4095],
  temp: [0, 50],
  humidityMin: [0, 100],
  humidityMax: [0, 100],
};
for (const [key, [minimum, maximum]] of Object.entries(sensorThresholdRanges)) {
  const threshold = parsedSensorCustomization.thresholds[key];
  if (!Number.isFinite(threshold) || threshold < minimum || threshold > maximum) {
    throw new TypeError(`Saved threshold for ${key} is invalid.`);
  }
}
if (parsedSensorCustomization.thresholds.humidityMin >= parsedSensorCustomization.thresholds.humidityMax) {
  throw new TypeError("Saved humidity thresholds must have a lower minimum than maximum.");
}
const savedSensorCardOrder = parsedSensorCustomization.order ?? sensorCustomizationDefaults.order;
if (!Array.isArray(savedSensorCardOrder) || savedSensorCardOrder.length !== sensorCardKeys.length ||
    new Set(savedSensorCardOrder).size !== sensorCardKeys.length ||
    !savedSensorCardOrder.every((key) => sensorCardKeys.includes(key))) {
  throw new TypeError("Saved sensor card order is invalid.");
}
const sensorCustomization = { ...parsedSensorCustomization, order: [...savedSensorCardOrder] };
const getSensorAlertStates = (data) => ({
  air: data.air >= sensorCustomization.thresholds.air,
  gas: data.gas >= sensorCustomization.thresholds.gas,
  noise: data.noise >= sensorCustomization.thresholds.noise,
  temp: !data.dhtErr && data.temp >= sensorCustomization.thresholds.temp,
  hum: !data.dhtErr &&
    (data.hum <= sensorCustomization.thresholds.humidityMin ||
      data.hum >= sensorCustomization.thresholds.humidityMax),
  flame: data.flame,
});
const sensorCustomizationForm = document.querySelector("[data-sensor-customization-form]");
const sensorCustomizationModal = document.querySelector("#sensor-customization-modal");
const sensorCardGrid = document.querySelector('.metric-grid[aria-label="Current environment readings"]');
const sensorOrderMessage = document.querySelector("[data-sensor-order-message]");
const getSensorCardOrder = () => [...sensorCardGrid.querySelectorAll(":scope > [data-sensor-card]")]
  .map((card) => card.dataset.sensorCard);
const applySensorCardOrder = () => {
  if (!sensorCardGrid) return;
  const cardsByKey = new Map([...sensorCardGrid.querySelectorAll(":scope > [data-sensor-card]")]
    .map((card) => [card.dataset.sensorCard, card]));
  sensorCustomization.order.forEach((key) => {
    const card = cardsByKey.get(key);
    if (card) sensorCardGrid.append(card);
  });
};
const saveSensorCardOrder = () => {
  const order = getSensorCardOrder();
  try {
    localStorage.setItem(sensorCustomizationKey, JSON.stringify({ ...sensorCustomization, order }));
  } catch (error) {
    applySensorCardOrder();
    if (sensorOrderMessage) {
      sensorOrderMessage.textContent = `Could not save sensor card order: ${error instanceof Error ? error.message : "browser storage is unavailable."}`;
    }
    return false;
  }
  sensorCustomization.order = order;
  if (sensorOrderMessage) sensorOrderMessage.textContent = "Sensor card order saved.";
  return true;
};
applySensorCardOrder();
const applySensorCardVisibility = () => {
  document.querySelectorAll("[data-sensor-card]").forEach((card) => {
    const key = card.dataset.sensorCard;
    if (key && key in sensorCustomization.visible) card.hidden = !sensorCustomization.visible[key];
  });
};
const populateSensorCustomizationForm = () => {
  if (!(sensorCustomizationForm instanceof HTMLFormElement)) return;
  for (const key of ["air", "gas", "temp", "hum", "noise", "flame"]) {
    const field = sensorCustomizationForm.elements.namedItem(`visible_${key}`);
    if (field instanceof HTMLInputElement) field.checked = sensorCustomization.visible[key];
  }
  for (const key of ["air", "gas", "noise", "temp", "humidityMin", "humidityMax"]) {
    const field = sensorCustomizationForm.elements.namedItem(`threshold_${key}`);
    if (field instanceof HTMLInputElement) field.value = String(sensorCustomization.thresholds[key]);
  }
  const message = sensorCustomizationForm.querySelector("[data-sensor-customization-message]");
  if (message) message.textContent = "";
};
let sensorCardDrag = null;
applySensorCardVisibility();
populateSensorCustomizationForm();
sensorCardGrid?.addEventListener("pointerdown", (event) => {
  if (!(event.target instanceof Element) || event.button !== 0) return;
  const handle = event.target.closest("[data-sensor-drag-handle]");
  const card = handle?.closest("[data-sensor-card]");
  if (!(handle instanceof HTMLButtonElement) || !card) return;
  sensorCardDrag = {
    card,
    handle,
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    dragging: false,
  };
  handle.setPointerCapture(event.pointerId);
});
sensorCardGrid?.addEventListener("pointermove", (event) => {
  if (!sensorCardDrag || event.pointerId !== sensorCardDrag.pointerId) return;
  if (!sensorCardDrag.dragging &&
      Math.hypot(event.clientX - sensorCardDrag.startX, event.clientY - sensorCardDrag.startY) < 5) return;
  event.preventDefault();
  sensorCardDrag.dragging = true;
  sensorCardDrag.card.classList.add("sensor-card-dragging");
  const target = document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-sensor-card]");
  if (!target || target === sensorCardDrag.card || target.parentElement !== sensorCardGrid) return;
  const bounds = target.getBoundingClientRect();
  if (event.clientX < bounds.left + bounds.width / 2) {
    if (target.previousElementSibling !== sensorCardDrag.card) sensorCardGrid.insertBefore(sensorCardDrag.card, target);
  } else if (target.nextElementSibling !== sensorCardDrag.card) {
    sensorCardGrid.insertBefore(sensorCardDrag.card, target.nextElementSibling);
  }
});
const finishSensorCardDrag = (event, canceled = false) => {
  if (!sensorCardDrag || event.pointerId !== sensorCardDrag.pointerId) return;
  const { card, handle, dragging } = sensorCardDrag;
  card.classList.remove("sensor-card-dragging");
  sensorCardDrag = null;
  if (dragging) {
    if (canceled) applySensorCardOrder();
    else saveSensorCardOrder();
    handle.focus();
  }
};
sensorCardGrid?.addEventListener("pointerup", (event) => finishSensorCardDrag(event));
sensorCardGrid?.addEventListener("pointercancel", (event) => finishSensorCardDrag(event, true));
sensorCardGrid?.addEventListener("keydown", (event) => {
  if (!(event.target instanceof Element) || !event.altKey ||
      (event.key !== "ArrowUp" && event.key !== "ArrowDown")) return;
  const handle = event.target.closest("[data-sensor-drag-handle]");
  const card = handle?.closest("[data-sensor-card]");
  if (!(handle instanceof HTMLButtonElement) || !card) return;
  const cards = [...sensorCardGrid.querySelectorAll(":scope > [data-sensor-card]")];
  const index = cards.indexOf(card);
  const target = cards[index + (event.key === "ArrowUp" ? -1 : 1)];
  if (!target) return;
  event.preventDefault();
  if (event.key === "ArrowUp") sensorCardGrid.insertBefore(card, target);
  else sensorCardGrid.insertBefore(card, target.nextElementSibling);
  saveSensorCardOrder();
  handle.focus();
});
document.querySelectorAll('[data-modal-open="sensor-customization-modal"]').forEach((button) => {
  button.addEventListener("click", populateSensorCustomizationForm);
});
let refreshDashboardSensorReadings = null;
sensorCustomizationForm?.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!(sensorCustomizationForm instanceof HTMLFormElement)) return;
  const getVisible = (key) => {
    const field = sensorCustomizationForm.elements.namedItem(`visible_${key}`);
    return field instanceof HTMLInputElement && field.checked;
  };
  const getThreshold = (key) => {
    const field = sensorCustomizationForm.elements.namedItem(`threshold_${key}`);
    return field instanceof HTMLInputElement && field.value.trim() ? Number(field.value) : Number.NaN;
  };
  const nextCustomization = {
    visible: {
      air: getVisible("air"),
      gas: getVisible("gas"),
      temp: getVisible("temp"),
      hum: getVisible("hum"),
      noise: getVisible("noise"),
      flame: getVisible("flame"),
    },
    thresholds: {
      air: getThreshold("air"),
      gas: getThreshold("gas"),
      noise: getThreshold("noise"),
      temp: getThreshold("temp"),
      humidityMin: getThreshold("humidityMin"),
      humidityMax: getThreshold("humidityMax"),
    },
    order: [...sensorCustomization.order],
  };
  const message = sensorCustomizationForm.querySelector("[data-sensor-customization-message]");
  if (nextCustomization.thresholds.humidityMin >= nextCustomization.thresholds.humidityMax) {
    if (message) message.textContent = "Humidity minimum must be lower than its maximum.";
    sensorCustomizationForm.elements.namedItem("threshold_humidityMin")?.focus();
    return;
  }
  try {
    localStorage.setItem(sensorCustomizationKey, JSON.stringify(nextCustomization));
  } catch (error) {
    if (message) message.textContent = `Could not save your sensor customization: ${error instanceof Error ? error.message : "browser storage is unavailable."}`;
    return;
  }
  sensorCustomization.visible = nextCustomization.visible;
  sensorCustomization.thresholds = nextCustomization.thresholds;
  applySensorCardVisibility();
  populateSensorCustomizationForm();
  if (refreshDashboardSensorReadings && latestEsp32Reading) {
    refreshDashboardSensorReadings(latestEsp32Reading);
  }
  if (message) message.textContent = "Sensor cards and alert thresholds saved in this browser.";
  sensorCustomizationModal?.close();
});
sensorCustomizationForm?.querySelectorAll("[data-sensor-customization-close]").forEach((button) => {
  button.addEventListener("click", () => sensorCustomizationModal?.close());
});
const setEsp32DeviceCard = (card, data, error = null) => {
  const health = card.querySelector(".device-health");
  const readingRow = card.querySelector(".device-reading-row");
  if (!health || !readingRow) return;
  const online = Boolean(data);
  health.classList.toggle("offline-health", !online);
  health.textContent = online ? "Online · ESP32" : "Offline · ESP32";
  health.title = error instanceof Error ? error.message : "";
  const readings = [
    ["Air · raw ADC", online ? String(data.air) : "Unavailable"],
    ["Gas · raw ADC", online ? String(data.gas) : "Unavailable"],
    ["Temperature", online ? (data.dhtErr ? "DHT11 error" : `${data.temp.toFixed(1)} °C`) : "Unavailable"],
    ["Humidity", online ? (data.dhtErr ? "DHT11 error" : `${data.hum.toFixed(1)}%`) : "Unavailable"],
    ["Noise · peak-to-peak", online ? String(data.noise) : "Unavailable"],
    ["Flame", online ? (data.flame ? "Detected" : "Not detected") : "Unavailable"],
  ];
  readingRow.replaceChildren(...readings.map(([label, value]) => {
    const item = document.createElement("span");
    const strong = document.createElement("strong");
    item.append(document.createTextNode(label), strong);
    strong.textContent = value;
    return item;
  }));
};
const appendDeviceDeleteButton = (card) => {
  const actions = card.querySelector(".device-card-actions");
  if (!actions || actions.querySelector('[data-device-action="delete"]')) return;
  const deleteButton = document.createElement("button");
  deleteButton.className = "button button-quiet button-small";
  deleteButton.type = "button";
  deleteButton.dataset.deviceAction = "delete";
  deleteButton.textContent = "Delete";
  actions.append(deleteButton);
};
const appendDeviceEditButton = (card) => {
  const actions = card.querySelector(".device-card-actions");
  if (!actions || actions.querySelector('[data-device-action="edit"]')) return;
  const editButton = document.createElement("button");
  editButton.className = "button button-outline button-small";
  editButton.type = "button";
  editButton.dataset.deviceAction = "edit";
  editButton.textContent = "Edit";
  actions.prepend(editButton);
};
const createCustomDeviceCard = (device) => {
  const template = deviceGrid?.querySelector(".device-card");
  if (!template) return null;
  const card = template.cloneNode(true);
  card.dataset.customDevice = "true";
  card.dataset.deviceSerial = device.serial;
  card.dataset.deviceType = device.type || "demo";
  card.querySelector(".device-card-title .eyebrow").textContent = device.room;
  card.querySelector(".device-card-title h3").textContent = device.name;
  card.querySelector(".device-serial").textContent = device.type === "esp32"
    ? `${device.model || "ESP32 sensor"} · ${new URL(device.url).host}`
    : `${device.model || "Demo sensor"} · Serial ${device.serial}`;
  const photo = card.querySelector(".device-photo");
  photo.classList.remove("living-photo", "bedroom-photo");
  photo.classList.add(device.room === "Living room" ? "living-photo" : "bedroom-photo");
  if (device.type === "esp32") {
    card.dataset.esp32Address = device.url;
    setEsp32DeviceCard(card, null);
  } else {
    const health = card.querySelector(".device-health");
    health.classList.add("offline-health");
    health.replaceChildren(document.createTextNode("Offline · Demo"));
    card.querySelector(".device-reading-row span:first-child strong").textContent = "Waiting for readings";
    card.querySelector(".device-reading-row span:last-child strong").textContent = "—";
  }
  if (device.type === "esp32") appendDeviceEditButton(card);
  appendDeviceDeleteButton(card);
  return card;
};
const customDevices = JSON.parse(localStorage.getItem(deviceStorageKey) || "[]");
if (!Array.isArray(customDevices)) throw new TypeError("Saved devices must be a list.");
if (deviceGrid) {
  const savedEsp32 = customDevices.some((device) => device.type === "esp32");
  const esp32Origin = getEsp32Origin();
  if (!savedEsp32 && esp32Origin) {
    customDevices.push({
      type: "esp32",
      name: "ESP32 environment monitor",
      room: "Home",
      model: "ESP32",
      serial: "ESP32-172-20-10-3",
      url: esp32Origin,
    });
    localStorage.setItem(deviceStorageKey, JSON.stringify(customDevices));
  }
  const addCard = deviceGrid.querySelector(".add-device-card");
  for (const device of customDevices) {
    const liveCard = deviceGrid.querySelector("[data-live-esp32]");
    if (device.type === "esp32" && liveCard) {
      liveCard.dataset.customDevice = "true";
      liveCard.dataset.deviceType = "esp32";
      liveCard.dataset.deviceSerial = device.serial;
      liveCard.dataset.esp32Address = device.url;
      liveCard.querySelector(".device-card-title .eyebrow").textContent = device.room;
      liveCard.querySelector(".device-card-title h3").textContent = device.name;
      liveCard.querySelector(".device-serial").textContent = `${device.model || "ESP32 sensor"} · Serial ${device.serial}`;
      appendDeviceEditButton(liveCard);
      appendDeviceDeleteButton(liveCard);
      continue;
    }
    const card = createCustomDeviceCard(device);
    if (card) deviceGrid.insertBefore(card, addCard);
  }
  const savedDeviceNames = JSON.parse(localStorage.getItem("habitatDeviceNames") || "{}");
  deviceGrid.querySelectorAll(".device-card").forEach((card) => {
    const serial = card.dataset.deviceSerial || card.querySelector(".device-serial")?.textContent.match(/Serial\s+([A-Z0-9-]+)/)?.[1];
    if (!serial) return;
    card.dataset.deviceSerial = serial;
    if (!card.dataset.customDevice && deletedDeviceSerials.includes(serial)) {
      card.remove();
      return;
    }
    const savedName = savedDeviceNames[serial];
    const title = card.querySelector("h3");
    if (savedName && title) title.textContent = savedName;
    appendDeviceDeleteButton(card);
  });
}
const updateDeviceSummary = () => {
  const summary = document.querySelector(".device-summary");
  if (!deviceGrid || !summary) return;
  const cards = [...deviceGrid.querySelectorAll('.device-card[data-device-type="esp32"]')];
  const onlineCount = cards.filter((card) => !card.querySelector(".device-health")?.classList.contains("offline-health")).length;
  const offlineCount = cards.length - onlineCount;
  summary.querySelector("strong").textContent = cards.length
    ? `${onlineCount} of ${cards.length} ESP32 devices online`
    : "No ESP32 device connected";
  summary.querySelector("p").textContent = offlineCount
    ? `${offlineCount} ESP32 sensor${offlineCount === 1 ? "" : "s"} offline or blocked.`
    : cards.length ? "Live readings are coming from your ESP32." : "Use the default ESP32 address or add a device.";
  const status = summary.querySelector(".status-pill");
  status.textContent = `${offlineCount} offline`;
  status.classList.toggle("alert", offlineCount > 0);
  status.classList.toggle("good", offlineCount === 0);
};
updateDeviceSummary();
const parseEsp32BaseAddress = (value) => {
  const input = value.trim();
  const address = new URL(/^https?:\/\//i.test(input) ? input : `http://${input}`);
  if (address.protocol !== "http:" || address.username || address.password ||
      address.pathname !== "/" || address.search || address.hash) {
    throw new TypeError("Enter only the ESP32 IP address, for example 192.168.1.50.");
  }
  return address.origin;
};
const fetchEsp32Reading = async (origin) => {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 4000);
  try {
    const response = await fetch(new URL("/data", origin), { cache: "no-store", signal: controller.signal });
    if (!response.ok) throw new Error(`ESP32 returned HTTP ${response.status}.`);
    const data = normalizeEsp32Reading(await response.json());
    if (!data) throw new TypeError("ESP32 returned an invalid /data response.");
    return data;
  } finally {
    window.clearTimeout(timeout);
  }
};
const fetchLatestSensorReading = async (fallbackOrigin) => {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 1800);
  try {
    const response = await fetch(sensorLatestEndpoint, { cache: "no-store", signal: controller.signal });
    if (!response.ok) throw new Error(`SQLite sensor API returned HTTP ${response.status}.`);
    const payload = await response.json();
    const reading = normalizeEsp32Reading(payload);
    if (!reading) throw new TypeError("SQLite returned an invalid latest sensor reading.");
    reading.recordedAt = payload.recordedAt;
    return reading;
  } catch (error) {
    if (!fallbackOrigin || window.location.protocol === "https:") throw error;
    return fetchEsp32Reading(fallbackOrigin);
  } finally {
    window.clearTimeout(timeout);
  }
};
const refreshEsp32DeviceCard = async (device, card) => {
  if (card.dataset.requestPending === "true") return;
  card.dataset.requestPending = "true";
  try {
    const reading = await fetchLatestSensorReading(device.url);
    setEsp32DeviceCard(card, reading);
  } catch (error) {
    setEsp32DeviceCard(card, null, error);
  } finally {
    delete card.dataset.requestPending;
    updateDeviceSummary();
  }
};
const esp32DeviceForm = document.querySelector("[data-esp32-device-form]");
const esp32DeviceAddressInput = esp32DeviceForm?.querySelector("[name='address']");
const deviceRoomInput = esp32DeviceForm?.querySelector("[name='room']");
const customRoomInput = esp32DeviceForm?.querySelector("[name='custom_room']");
const customRoomLabel = esp32DeviceForm?.querySelector("[data-custom-room-label]");
const deviceModelInput = esp32DeviceForm?.querySelector("[name='model']");
const esp32PairMessage = esp32DeviceForm?.querySelector("[data-esp32-pair-message]");
const esp32PairButton = esp32DeviceForm?.querySelector("[data-esp32-pair-submit]");
const deviceModal = document.querySelector("#device-modal");
let editingEsp32Device = null;
const updateCustomRoomField = () => {
  const showCustomRoom = deviceRoomInput instanceof HTMLSelectElement && deviceRoomInput.value === "Other";
  if (customRoomInput instanceof HTMLInputElement) {
    customRoomInput.hidden = !showCustomRoom;
    customRoomInput.required = showCustomRoom;
    if (!showCustomRoom) customRoomInput.value = "";
  }
  if (customRoomLabel instanceof HTMLLabelElement) customRoomLabel.hidden = !showCustomRoom;
};
deviceRoomInput?.addEventListener("change", updateCustomRoomField);
updateCustomRoomField();
if (esp32DeviceAddressInput instanceof HTMLInputElement) {
  esp32DeviceAddressInput.value = getEsp32Origin();
}
const updateDeviceFormMode = (device = null) => {
  if (!(esp32DeviceForm instanceof HTMLFormElement) ||
      !(esp32DeviceAddressInput instanceof HTMLInputElement) ||
      !(deviceRoomInput instanceof HTMLSelectElement)) return;
  editingEsp32Device = device;
  esp32DeviceForm.reset();
  const nameInput = esp32DeviceForm.querySelector("[name='device_name']");
  if (nameInput instanceof HTMLInputElement) nameInput.value = device?.name || "";
  const rooms = [...deviceRoomInput.options].map((option) => option.value);
  const hasPresetRoom = Boolean(device && rooms.includes(device.room));
  deviceRoomInput.value = !device || hasPresetRoom ? device?.room || "Living room" : "Other";
  updateCustomRoomField();
  if (customRoomInput instanceof HTMLInputElement) {
    customRoomInput.value = device && !hasPresetRoom ? device.room : "";
  }
  if (deviceModelInput instanceof HTMLInputElement) deviceModelInput.value = device?.model || "";
  esp32DeviceAddressInput.value = device?.url || getEsp32Origin();
  if (esp32PairMessage) esp32PairMessage.textContent = "";
  const title = deviceModal?.querySelector("h2");
  if (title) title.textContent = device ? "Edit device" : "Add a device";
  if (esp32PairButton instanceof HTMLButtonElement) {
    esp32PairButton.textContent = device ? "Save changes" : "Connect & add device";
  }
};
document.querySelectorAll('[data-modal-open="device-modal"]').forEach((button) => {
  button.addEventListener("click", () => updateDeviceFormMode());
});
deviceModal?.addEventListener("close", () => {
  editingEsp32Device = null;
});
esp32DeviceForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const nameInput = esp32DeviceForm.querySelector("[name='device_name']");
  const roomInput = esp32DeviceForm.querySelector("[name='room']");
  if (!(nameInput instanceof HTMLInputElement) || !(roomInput instanceof HTMLSelectElement) ||
      !(esp32DeviceAddressInput instanceof HTMLInputElement)) return;
  const name = nameInput.value.trim();
  const customRoomName = customRoomInput instanceof HTMLInputElement ? customRoomInput.value.trim() : "";
  const room = roomInput.value === "Other" ? customRoomName : roomInput.value;
  if (!name) {
    if (esp32PairMessage) esp32PairMessage.textContent = "Enter a name for your sensor.";
    nameInput.focus();
    return;
  }
  if (!room) {
    if (esp32PairMessage) esp32PairMessage.textContent = "Enter a name for the custom room.";
    customRoomInput?.focus();
    return;
  }
  let origin;
  try {
    origin = parseEsp32BaseAddress(esp32DeviceAddressInput.value);
  } catch (error) {
    if (esp32PairMessage) esp32PairMessage.textContent = error instanceof Error ? error.message : "Enter a valid ESP32 IP address.";
    esp32DeviceAddressInput.focus();
    return;
  }
  if (esp32PairButton instanceof HTMLButtonElement) {
    esp32PairButton.disabled = true;
    esp32PairButton.textContent = "Connecting…";
  }
  if (esp32PairMessage) esp32PairMessage.textContent = "Checking the ESP32 connection…";
  let reading;
  try {
    await configureSensorSource(origin);
    let lastError = null;
    for (let attempt = 0; attempt < 4; attempt += 1) {
      try {
        reading = await fetchLatestSensorReading("");
        break;
      } catch (error) {
        lastError = error;
        await new Promise((resolve) => window.setTimeout(resolve, 750));
      }
    }
    if (!reading) throw lastError || new TypeError("Waiting for the ESP32's first live reading.");
  } catch (error) {
    if (esp32PairMessage) {
      const detail = error instanceof Error ? error.message : "Unknown connection error.";
      esp32PairMessage.textContent = `Could not connect through Habitat to ${origin}. Confirm the ESP32 is powered and reachable from this computer, and upload firmware/HabitatMonitor/HabitatMonitor.ino. ${detail}`;
    }
    if (esp32PairButton instanceof HTMLButtonElement) {
      esp32PairButton.disabled = false;
      esp32PairButton.textContent = editingEsp32Device ? "Save changes" : "Connect & add device";
    }
    return;
  }
  const existingIndex = editingEsp32Device
    ? customDevices.findIndex((device) => device.serial === editingEsp32Device.serial)
    : customDevices.findIndex((device) => device.type === "esp32");
  const previousDevice = existingIndex >= 0 ? customDevices[existingIndex] : null;
  const device = {
    type: "esp32",
    name,
    room,
    model: deviceModelInput instanceof HTMLInputElement ? deviceModelInput.value.trim() : "",
    serial: previousDevice?.serial || `ESP32-${Date.now()}`,
    url: origin,
  };
  const nextDevices = [...customDevices];
  if (existingIndex >= 0) nextDevices[existingIndex] = device;
  else nextDevices.push(device);
  try {
    localStorage.setItem(deviceStorageKey, JSON.stringify(nextDevices));
    localStorage.setItem(esp32UrlKey, origin);
    localStorage.removeItem(esp32DisabledKey);
  } catch (error) {
    if (esp32PairMessage) {
      esp32PairMessage.textContent = `Connected, but could not save this device in browser storage: ${error instanceof Error ? error.message : "storage is unavailable."}`;
    }
    if (esp32PairButton instanceof HTMLButtonElement) {
      esp32PairButton.disabled = false;
      esp32PairButton.textContent = editingEsp32Device ? "Save changes" : "Connect & add device";
    }
    return;
  }
  customDevices.splice(0, customDevices.length, ...nextDevices);
  editingEsp32Device = null;
  const card = createCustomDeviceCard(device);
  if (card) {
    setEsp32DeviceCard(card, reading);
    const previousCard = deviceGrid?.querySelector('[data-custom-device="true"][data-device-type="esp32"]');
    if (previousCard) previousCard.replaceWith(card);
    else if (deviceGrid) deviceGrid.insertBefore(card, deviceGrid.querySelector(".add-device-card"));
  }
  updateDeviceSummary();
  const deviceSummaryMessage = document.querySelector(".device-summary p");
  if (deviceSummaryMessage) deviceSummaryMessage.textContent = `${name} connected successfully. Live readings are updating.`;
  if (esp32PairMessage) esp32PairMessage.textContent = `${name} connected successfully.`;
  document.querySelector("#device-modal")?.close();
  if (esp32PairButton instanceof HTMLButtonElement) {
    esp32PairButton.disabled = false;
    esp32PairButton.textContent = "Connect & add device";
  }
});
document.querySelector("[data-device-modal-close]")?.addEventListener("click", () => {
  document.querySelector("#device-modal")?.close();
});
if (deviceGrid) {
  const refreshSavedEsp32Devices = () => {
    customDevices.filter((device) => device.type === "esp32").forEach((device) => {
      const card = [...deviceGrid.querySelectorAll("[data-device-serial]")]
        .find((item) => item.dataset.deviceSerial === device.serial);
      if (card) void refreshEsp32DeviceCard(device, card);
    });
  };
  refreshSavedEsp32Devices();
  window.setInterval(refreshSavedEsp32Devices, 10000);
}
const connectedHomeSummary = document.querySelector("[data-connected-home-summary]");
if (connectedHomeSummary) {
  const sampleSerials = ["HBT-2048", "HBT-3162", "HBT-3912"];
  const sampleOnlineSerials = ["HBT-2048", "HBT-3162"];
  const remainingSamples = sampleSerials.filter((serial) => !deletedDeviceSerials.includes(serial));
  const onlineCount = sampleOnlineSerials.filter((serial) => !deletedDeviceSerials.includes(serial)).length +
    customDevices.filter((device) => device.type === "esp32").length;
  const totalCount = remainingSamples.length + customDevices.length;
  connectedHomeSummary.textContent = `${totalCount} sensors registered · ${onlineCount} online · ${totalCount - onlineCount} offline.`;
}
const savedHomeLocation = localStorage.getItem("habitatHomeLocation");
const locationModal = document.querySelector("#location-modal");
const locationForm = document.querySelector("[data-location-form]");
const locationInput = locationForm?.querySelector("[name='location']");
const locationText = document.querySelector("[data-home-location-text]");
const locationButton = document.querySelector("[data-location-open]");
if (savedHomeLocation) {
  if (locationText) locationText.textContent = savedHomeLocation;
  if (locationButton) locationButton.textContent = "Change location";
}
locationButton?.addEventListener("click", () => {
  if (!(locationModal instanceof HTMLDialogElement) || !(locationInput instanceof HTMLInputElement)) return;
  locationInput.value = localStorage.getItem("habitatHomeLocation") || "";
  const message = locationForm?.querySelector("[data-location-message]");
  if (message) message.textContent = "";
  locationModal.showModal();
  locationInput.focus();
});
locationForm?.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!(locationInput instanceof HTMLInputElement)) return;
  const location = locationInput.value.trim();
  const message = locationForm.querySelector("[data-location-message]");
  if (!location) {
    if (message) message.textContent = "Enter a city or area before saving.";
    locationInput.focus();
    return;
  }
  localStorage.setItem("habitatHomeLocation", location);
  if (locationText) locationText.textContent = location;
  if (locationButton) locationButton.textContent = "Change location";
  locationModal?.close();
});
locationForm?.querySelectorAll("[data-location-close]").forEach((button) => {
  button.addEventListener("click", () => locationModal?.close());
});

document.addEventListener("click", (event) => {
  if (!(event.target instanceof Element)) return;
  const deviceButton = event.target.closest("[data-device-action]");
  if (deviceButton) {
    const card = deviceButton.closest(".device-card");
    if (!card) return;
    if (deviceButton.dataset.deviceAction === "edit") {
      const device = customDevices.find((item) => item.serial === card.dataset.deviceSerial);
      if (!device || device.type !== "esp32") {
        window.alert("This ESP32 device could not be found. Refresh the page and try again.");
        return;
      }
      updateDeviceFormMode(device);
      if (deviceModal instanceof HTMLDialogElement) deviceModal.showModal();
    } else if (deviceButton.dataset.deviceAction === "rename") {
      const heading = card.querySelector("h3");
      const currentName = heading?.textContent || "Sensor";
      const newName = window.prompt("Enter a new device name", currentName);
      if (newName?.trim() && heading) {
        heading.textContent = newName.trim();
        const serial = card.dataset.deviceSerial || card.querySelector(".device-serial")?.textContent.match(/Serial\s+([A-Z0-9-]+)/)?.[1];
        if (serial) {
          const names = JSON.parse(localStorage.getItem("habitatDeviceNames") || "{}");
          names[serial] = newName.trim();
          localStorage.setItem("habitatDeviceNames", JSON.stringify(names));
          const customDevice = customDevices.find((item) => item.serial === serial);
          if (customDevice) {
            customDevice.name = newName.trim();
            localStorage.setItem(deviceStorageKey, JSON.stringify(customDevices));
          }
        }
      }
    } else if (deviceButton.dataset.deviceAction === "details") {
      const details = [
        card.querySelector(".device-card-title .eyebrow")?.textContent,
        card.querySelector("h3")?.textContent,
        card.querySelector(".device-serial")?.textContent,
        card.querySelector(".device-health")?.textContent,
        ...[...card.querySelectorAll(".device-reading-row strong")].map((item) => item.textContent),
      ].filter(Boolean);
      window.alert(details.join("\n"));
    } else if (deviceButton.dataset.deviceAction === "delete") {
      const serial = card.dataset.deviceSerial;
      const device = customDevices.find((item) => item.serial === serial);
      const isCustomDevice = card.dataset.customDevice === "true";
      if (isCustomDevice && !device) {
        window.alert("This saved device could not be found. Refresh the page and try again.");
        return;
      }
      const name = card.querySelector("h3")?.textContent || device?.name || "this device";
      if (!window.confirm(`Delete "${name}" from this Habitat preview?`)) return;
      const nextDevices = customDevices.filter((item) => item.serial !== serial);
      const nextDeletedSerials = [...new Set([...deletedDeviceSerials, serial])];
      try {
        if (isCustomDevice) {
          localStorage.setItem(deviceStorageKey, JSON.stringify(nextDevices));
          if (device.type === "esp32" && getEsp32Origin() === device.url) {
            localStorage.removeItem(esp32UrlKey);
            localStorage.setItem(esp32DisabledKey, "true");
          }
        } else {
          localStorage.setItem(deletedDeviceStorageKey, JSON.stringify(nextDeletedSerials));
        }
      } catch (error) {
        window.alert(`Could not delete this device from browser storage: ${error instanceof Error ? error.message : "storage is unavailable."}`);
        return;
      }
      if (isCustomDevice) customDevices.splice(0, customDevices.length, ...nextDevices);
      else deletedDeviceSerials.splice(0, deletedDeviceSerials.length, ...nextDeletedSerials);
      card.remove();
      updateDeviceSummary();
    }
    return;
  }

  const actionButton = event.target.closest("[data-demo-action]");
  if (!actionButton) return;
  const action = actionButton.dataset.demoAction;
  if (action === "pair") {
    const nameInput = document.querySelector("#device-name");
    const roomInput = document.querySelector("#device-room");
    const customRoomNameInput = document.querySelector("#device-room-custom");
    const modelInput = document.querySelector("#device-model");
    const message = actionButton.closest("form")?.querySelector(".form-message");
    const name = nameInput instanceof HTMLInputElement ? nameInput.value.trim() : "";
    const selectedRoom = roomInput instanceof HTMLSelectElement ? roomInput.value : "Other";
    const customRoomName = customRoomNameInput instanceof HTMLInputElement ? customRoomNameInput.value.trim() : "";
    const room = selectedRoom === "Other" ? customRoomName : selectedRoom;
    if (!name) {
      if (message) message.textContent = "Enter a device name to continue.";
      nameInput?.focus();
      return;
    }
    if (!room) {
      if (message) message.textContent = "Enter a name for the custom room.";
      customRoomNameInput?.focus();
      return;
    }
    const device = {
      name,
      room,
      model: modelInput instanceof HTMLInputElement ? modelInput.value.trim() : "",
      serial: `HBT-${Date.now()}`,
    };
    customDevices.push(device);
    localStorage.setItem(deviceStorageKey, JSON.stringify(customDevices));
    const card = createCustomDeviceCard(device);
    if (card && deviceGrid) deviceGrid.insertBefore(card, deviceGrid.querySelector(".add-device-card"));
    updateDeviceSummary();
    actionButton.closest("dialog")?.close();
    if (nameInput instanceof HTMLInputElement) nameInput.value = "";
    return;
  }

});

const notificationButtons = [...document.querySelectorAll(".notification-button")];
if (notificationButtons.length) {
  const notificationDialog = document.createElement("dialog");
  notificationDialog.id = "notifications-modal";
  notificationDialog.className = "modal notification-modal";
  notificationDialog.innerHTML = `
    <section class="modal-card notification-card" aria-labelledby="notifications-title">
      <button class="modal-close icon-button" type="button" data-notifications-close aria-label="Close notifications">×</button>
      <p class="eyebrow">Home activity</p>
      <h2 id="notifications-title">Notifications</h2>
      <p class="muted">Recent updates from your home.</p>
      <div class="notification-list" data-notification-list></div>
      <div class="profile-form-actions">
        <button class="button button-outline" type="button" data-notifications-close>Close</button>
      </div>
    </section>`;
  document.body.append(notificationDialog);
  const notificationList = notificationDialog.querySelector("[data-notification-list]");
  const closeNotifications = () => notificationDialog.close();
  notificationButtons.forEach((button) => {
    button.setAttribute("aria-haspopup", "dialog");
    button.setAttribute("aria-controls", notificationDialog.id);
    button.setAttribute("aria-expanded", "false");
    button.addEventListener("click", () => {
      if (!(notificationList instanceof HTMLElement)) return;
      notificationList.replaceChildren();
      const activities = [...document.querySelectorAll(".activity-item")].map((item) => ({
        title: item.querySelector("strong")?.textContent?.trim(),
        description: item.querySelector("p")?.textContent?.trim(),
        time: item.querySelector("time")?.textContent?.trim(),
      })).filter((activity) => activity.title || activity.description || activity.time);
      if (!activities.length) {
        const emptyState = document.createElement("p");
        emptyState.className = "notification-empty muted";
        emptyState.textContent = "No new notifications. Recent home activity will appear here.";
        notificationList.append(emptyState);
      } else {
        activities.forEach((activity) => {
          const item = document.createElement("article");
          item.className = "notification-item";
          const title = document.createElement("strong");
          title.textContent = activity.title || "Home update";
          item.append(title);
          if (activity.description) {
            const description = document.createElement("p");
            description.textContent = activity.description;
            item.append(description);
          }
          if (activity.time) {
            const time = document.createElement("time");
            time.textContent = activity.time;
            item.append(time);
          }
          notificationList.append(item);
        });
      }
      notificationDialog.showModal();
      button.setAttribute("aria-expanded", "true");
    });
  });
  notificationDialog.querySelectorAll("[data-notifications-close]").forEach((button) => {
    button.addEventListener("click", closeNotifications);
  });
  notificationDialog.addEventListener("close", () => {
    notificationButtons.forEach((button) => button.setAttribute("aria-expanded", "false"));
  });
}

document.querySelectorAll("[data-save-suggestion]").forEach((button) => {
  button.addEventListener("click", async () => {
    const saved = button.dataset.saved === "true";
    const nextSaved = !saved;
    const card = button.closest("[data-suggestion-id]");
    const suggestionId = card?.dataset.suggestionId;
    if (!suggestionId) return;
    try {
      const response = await fetch("/api/suggestions/saved", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          suggestionId,
          saved: nextSaved,
          userId: localStorage.getItem("habitatUserId") || "local-owner",
          name: localStorage.getItem("habitatName") || "Habitat User",
          email: localStorage.getItem("habitatEmail") || "",
        }),
      });
      if (!response.ok) throw new Error(`Save failed with HTTP ${response.status}`);
      button.dataset.saved = String(nextSaved);
      button.innerHTML = nextSaved ? "Saved <span>✓</span>" : "Save idea <span>＋</span>";
      button.setAttribute("aria-pressed", String(nextSaved));
    } catch (error) {
      console.warn("Could not save suggestion:", error);
    }
  });
});

if (document.body.dataset.page === "suggestions") {
  const userId = localStorage.getItem("habitatUserId") || "local-owner";
  fetch("/api/suggestions/saved", {
    headers: { "X-Habitat-User-Id": userId },
  })
    .then((response) => response.ok ? response.json() : null)
    .then((payload) => {
      if (!payload?.suggestionIds) return;
      document.querySelectorAll("[data-suggestion-id]").forEach((card) => {
        const saved = payload.suggestionIds.includes(card.dataset.suggestionId);
        const button = card.querySelector("[data-save-suggestion]");
        if (!button) return;
        button.dataset.saved = String(saved);
        button.innerHTML = saved ? "Saved <span>✓</span>" : "Save idea <span>＋</span>";
        button.setAttribute("aria-pressed", String(saved));
      });
    })
    .catch(() => {});
}

const preferenceFields = {
  environmentalAlerts: document.querySelector('[aria-label="Environmental alerts"]'),
  dailySummary: document.querySelector('[aria-label="Daily home summary"]'),
  productTips: document.querySelector('[aria-label="Product tips and ideas"]'),
  temperatureUnit: document.querySelector('[aria-label="Temperature unit"]'),
  timeZone: document.querySelector('[aria-label="Time zone"]'),
};
const savedPreferences = localStorage.getItem("habitatPreferences");
if (savedPreferences) {
  const preferences = JSON.parse(savedPreferences);
  for (const key of ["environmentalAlerts", "dailySummary", "productTips"]) {
    const field = preferenceFields[key];
    if (field instanceof HTMLInputElement && typeof preferences[key] === "boolean") field.checked = preferences[key];
  }
  for (const key of ["temperatureUnit", "timeZone"]) {
    const field = preferenceFields[key];
    if (field instanceof HTMLSelectElement && [...field.options].some((option) => option.value === preferences[key])) {
      field.value = preferences[key];
    }
  }
}

const esp32ConnectionForm = document.querySelector("[data-esp32-connection-form]");
const esp32AddressInput = esp32ConnectionForm?.querySelector("[name='address']");
const esp32ConnectionMessage = esp32ConnectionForm?.querySelector("[data-esp32-connection-message]");
if (esp32AddressInput instanceof HTMLInputElement) {
  esp32AddressInput.value = getEsp32Origin();
}
esp32ConnectionForm?.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!(esp32AddressInput instanceof HTMLInputElement)) return;
  const setMessage = (text, state) => {
    if (!esp32ConnectionMessage) return;
    esp32ConnectionMessage.textContent = text;
    esp32ConnectionMessage.dataset.state = state;
  };
  let address;
  try {
    address = new URL(esp32AddressInput.value.trim());
  } catch {
    setMessage("Enter a valid ESP32 address using http:// and the device IP.", "error");
    esp32AddressInput.focus();
    return;
  }
  if (address.protocol !== "http:" || address.username || address.password ||
      address.pathname !== "/" || address.search || address.hash) {
    setMessage("Enter only the ESP32 base address, for example http://192.168.1.50.", "error");
    esp32AddressInput.focus();
    return;
  }
  try {
    localStorage.setItem(esp32UrlKey, address.origin);
    localStorage.removeItem(esp32DisabledKey);
    esp32AddressInput.value = address.origin;
    configureSensorSource(address.origin)
      .then(() => setMessage("ESP32 address saved. Background SQLite polling is configured.", "success"))
      .catch((error) => setMessage(`Address saved in this browser, but SQLite polling could not be configured: ${error.message}`, "error"));
  } catch (error) {
    setMessage(`Could not save the ESP32 address: ${error instanceof Error ? error.message : "browser storage is unavailable."}`, "error");
  }
});
document.querySelector("[data-esp32-disconnect]")?.addEventListener("click", () => {
  localStorage.removeItem(esp32UrlKey);
  localStorage.setItem(esp32DisabledKey, "true");
  if (esp32AddressInput instanceof HTMLInputElement) esp32AddressInput.value = "";
  if (esp32ConnectionMessage) {
    esp32ConnectionMessage.textContent = "ESP32 address cleared. Overview will use the sample preview.";
    esp32ConnectionMessage.dataset.state = "success";
  }
  configureSensorSource("").catch((error) => console.warn("Could not stop background ESP32 polling:", error));
});

let latestEsp32Reading = null;
let latestEsp32ReadAt = null;
if (document.body.dataset.page === "dashboard") {
  const sensorEndpoint = getEsp32Origin();
  configureSensorSource(sensorEndpoint).catch((error) => console.warn("Could not configure SQLite sensor polling:", error));
  const connection = document.querySelector("[data-sensor-connection]");
  const connectionText = document.querySelector("[data-sensor-connection-text]");
  const banner = document.querySelector("[data-sensor-banner]");
  const bannerLabel = document.querySelector("[data-sensor-label]");
  const summary = document.querySelector("[data-sensor-summary]");
  const message = document.querySelector("[data-sensor-message]");
  const guidance = document.querySelector("[data-sensor-guidance]");
  const bannerAction = document.querySelector("[data-sensor-action]");
  const symbol = document.querySelector("[data-sensor-symbol]");
  const updated = document.querySelector("[data-sensor-updated]");
  const footer = document.querySelector("[data-sensor-footer]");
  const reportButton = document.querySelector("[data-download-report]");
  const setSensorValue = (key, value) => {
    const target = document.querySelector(`[data-sensor-value="${key}"]`);
    if (target) target.textContent = value;
  };
  const setSensorStatus = (key, text, isAlert) => {
    const target = document.querySelector(`[data-sensor-status="${key}"]`);
    if (!target) return;
    target.textContent = text;
    target.classList.toggle("good", !isAlert);
    target.classList.toggle("alert", isAlert);
  };
  const setConnectionStatus = (text, isOffline) => {
    if (connectionText) connectionText.textContent = text;
    connection?.classList.toggle("offline", isOffline);
  };

  if (sensorEndpoint) {
    document.body.dataset.sensorMode = "live";
    try {
      const base = new URL(sensorEndpoint);
      if (base.protocol !== "http:" || base.pathname !== "/" || base.search || base.hash) {
        throw new TypeError("The saved ESP32 address must be an HTTP base address.");
      }
      const noReadingYet = !latestEsp32Reading;
      if (noReadingYet) {
        for (const key of ["air", "temp", "hum", "gas", "noise", "flame"]) setSensorValue(key, "—");
      }
      setConnectionStatus("Connecting to ESP32", false);
      if (reportButton instanceof HTMLButtonElement) reportButton.disabled = true;
      let requestPending = false;
      const updateFromSensor = (data) => {
        data = normalizeEsp32Reading(data);
        if (!data) {
          throw new TypeError("ESP32 returned an invalid /data response.");
        }
        const alerts = getSensorAlertStates(data);
        latestEsp32Reading = data;
        latestEsp32ReadAt = data.recordedAt ? new Date(data.recordedAt) : new Date();
        setSensorValue("air", String(data.air));
        setSensorValue("gas", String(data.gas));
        setSensorValue("noise", String(data.noise));
        setSensorValue("temp", data.dhtErr ? "Sensor error" : data.temp.toFixed(1));
        setSensorValue("hum", data.dhtErr ? "Sensor error" : data.hum.toFixed(1));
        document.querySelectorAll("[data-sensor-unit='temp'], [data-sensor-unit='hum']").forEach((unit) => {
          unit.hidden = data.dhtErr;
        });
        setSensorValue("flame", data.flame ? "DETECTED" : "Safe");
        const sensorNotes = {
          air: `Raw ADC · alert at ${sensorCustomization.thresholds.air}`,
          temp: data.dhtErr ? "DHT11 reading unavailable" : "Live DHT11 reading",
          hum: data.dhtErr ? "DHT11 reading unavailable" : `Alert at/below ${sensorCustomization.thresholds.humidityMin} or at/above ${sensorCustomization.thresholds.humidityMax}% RH`,
          gas: `Raw ADC · alert at ${sensorCustomization.thresholds.gas}`,
          noise: `Peak-to-peak ADC · alert at ${sensorCustomization.thresholds.noise}`,
          flame: "Prototype module · not a certified alarm",
          ...(data.dhtErr ? {} : { temp: `Live DHT11 · alert at ${sensorCustomization.thresholds.temp} °C` }),
        };
        Object.entries(sensorNotes).forEach(([key, text]) => {
          const note = document.querySelector(`[data-sensor-note="${key}"]`);
          if (note) note.textContent = text;
        });
        setSensorStatus("air", alerts.air ? "Alert" : "Normal", alerts.air);
        setSensorStatus("gas", alerts.gas ? "Alert" : "Normal", alerts.gas);
        setSensorStatus("noise", alerts.noise ? "Alert" : "Normal", alerts.noise);
        setSensorStatus("temp", data.dhtErr ? "DHT11 error" : alerts.temp ? "Alert" : "Normal", data.dhtErr || alerts.temp);
        setSensorStatus("hum", data.dhtErr ? "DHT11 error" : alerts.hum ? "Alert" : "Normal", data.dhtErr || alerts.hum);
        setSensorStatus("flame", alerts.flame ? "Flame detected" : "No flame", alerts.flame);
        const hasIssues = data.dhtErr || Object.values(alerts).some(Boolean);
        if (banner) banner.classList.toggle("alert", hasIssues);
        if (bannerLabel) bannerLabel.textContent = hasIssues ? "NEEDS ATTENTION" : "ALL CLEAR";
        if (symbol) symbol.textContent = hasIssues ? "!" : "✓";
        if (summary) summary.textContent = alerts.flame
          ? "Possible flame detected"
          : hasIssues ? "Please check your home" : "No warnings right now";
        if (message) message.textContent = hasIssues
          ? alerts.flame
            ? "If you see fire or smoke, leave the area and call local emergency services."
            : "One or more sensor readings need attention. See the readings below."
          : "Your sensor readings are within the limits you set.";
        if (guidance) {
          guidance.textContent = hasIssues && alerts.flame
            ? "This prototype is not a certified fire alarm."
            : "Review the readings below. These sensors are guides, not replacements for certified home safety alarms.";
          guidance.hidden = !hasIssues || !alerts.flame;
        }
        if (bannerAction) bannerAction.hidden = !hasIssues;
        setConnectionStatus("ESP32 connected", false);
        if (updated) updated.textContent = `Updated ${latestEsp32ReadAt.toLocaleTimeString()}`;
        if (footer) footer.textContent = "ESP32 current readings · history charts remain illustrative";
        if (reportButton instanceof HTMLButtonElement) reportButton.disabled = false;
      };
      refreshDashboardSensorReadings = updateFromSensor;
      const markSensorOffline = (error) => {
        setConnectionStatus("ESP32 offline", true);
        if (banner) banner.classList.add("alert");
        if (bannerLabel) bannerLabel.textContent = "CONNECTION ISSUE";
        if (symbol) symbol.textContent = "!";
        if (summary) summary.textContent = "We can't reach your home sensor";
        if (message) message.textContent = "Check that the sensor has power and is connected to your Wi-Fi.";
        if (guidance) {
          guidance.textContent = latestEsp32Reading
            ? "The readings below may be out of date."
            : "No live readings are available yet. Try again after checking the sensor.";
          guidance.hidden = false;
        }
        if (bannerAction) bannerAction.hidden = false;
        if (updated) updated.textContent = latestEsp32ReadAt
          ? `Last successful reading ${latestEsp32ReadAt.toLocaleTimeString()}`
          : "No live reading received";
        if (footer) footer.textContent = latestEsp32ReadAt
          ? "ESP32 offline · displayed sensor values may be stale"
          : "ESP32 offline · waiting for the first live reading";
        if (!latestEsp32Reading) {
          for (const key of ["air", "temp", "hum", "gas", "noise", "flame"]) setSensorValue(key, "—");
          for (const key of ["air", "temp", "hum", "gas", "noise", "flame"]) setSensorStatus(key, "Unavailable", true);
          document.querySelectorAll("[data-sensor-note]").forEach((note) => {
            note.textContent = "No live reading available";
          });
        } else {
          for (const key of ["air", "temp", "hum", "gas", "noise", "flame"]) setSensorStatus(key, "Stale", true);
          document.querySelectorAll("[data-sensor-note]").forEach((note) => {
            note.textContent = "Last reading may be stale";
          });
        }
        console.warn("ESP32 sensor request failed:", error);
      };
      const pollSensors = async () => {
        if (requestPending) return;
        requestPending = true;
        try {
          updateFromSensor(await fetchLatestSensorReading(sensorEndpoint));
        } catch (error) {
          markSensorOffline(error);
        } finally {
          requestPending = false;
        }
      };
      document.querySelector("[data-refresh]")?.addEventListener("click", pollSensors);
      pollSensors();
      window.setInterval(pollSensors, 2500);
    } catch (error) {
      setConnectionStatus("Invalid ESP32 address", true);
      if (summary) summary.textContent = "ESP32 address is invalid";
      if (message) message.textContent = error instanceof Error ? error.message : "Enter a valid ESP32 base address in Settings.";
      if (footer) footer.textContent = "ESP32 address invalid · check Settings";
      for (const key of ["air", "temp", "hum", "gas", "noise", "flame"]) {
        setSensorValue(key, "—");
        setSensorStatus(key, "Unavailable", true);
      }
      if (reportButton instanceof HTMLButtonElement) reportButton.disabled = true;
    }
  } else {
    document.body.dataset.sensorMode = "demo";
    if (reportButton instanceof HTMLButtonElement) reportButton.disabled = true;
  }
}

if (document.body.dataset.page === "analytics") {
  const origin = getEsp32Origin();
  configureSensorSource(origin).catch((error) => console.warn("Could not configure SQLite sensor polling:", error));
  const originLabel = document.querySelector("[data-analytics-origin]");
  const deviceLabel = document.querySelector("[data-analytics-device]");
  if (origin) {
    try {
      const host = new URL(origin).host;
      if (originLabel) originLabel.textContent = `Current values received from your ESP32 at ${host}.`;
      if (deviceLabel) deviceLabel.textContent = `ESP32 · ${host}`;
    } catch {
      if (originLabel) originLabel.textContent = "Current values received from your connected ESP32.";
    }
  }
  const connection = document.querySelector("[data-analytics-connection]");
  const connectionText = document.querySelector("[data-analytics-connection-text]");
  const footer = document.querySelector("[data-analytics-footer]");
  const reportButtons = document.querySelectorAll("[data-download-report]");
  const historyEmpty = document.querySelector("[data-history-empty]");
  const historyWrap = document.querySelector("[data-history-chart-wrap]");
  const historyRows = document.querySelector("[data-history-rows]");
  const historyCount = document.querySelector("[data-history-count]");
  const historyMetric = document.querySelector("[data-history-metric]");
  const historyReadings = [];
  const historyRecentReadings = [];
  let historyTotalCount = 0;
  let lastHistoryRefresh = 0;
  const historyFields = {
    air_adc: { label: "Air · raw ADC", unit: " ADC" },
    gas_adc: { label: "Gas · raw ADC", unit: " ADC" },
    temperature_c: { label: "Temperature", unit: " °C" },
    humidity_percent: { label: "Humidity", unit: " % RH" },
    noise_adc: { label: "Noise · raw ADC", unit: " ADC" },
  };
  const formatReadingTime = (value) => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  };
  const appendHistoryCell = (row, value) => {
    const cell = document.createElement("td");
    cell.textContent = value;
    row.append(cell);
  };
  const renderHistoryTable = () => {
    if (!historyRows) return;
    historyRows.replaceChildren();
    const records = historyRecentReadings;
    if (!records.length) {
      const row = document.createElement("tr");
      const cell = document.createElement("td");
      cell.colSpan = 8;
      cell.textContent = "No sensor readings have been stored yet.";
      row.append(cell);
      historyRows.append(row);
    } else {
      records.forEach((reading) => {
        const row = document.createElement("tr");
        appendHistoryCell(row, formatReadingTime(reading.recorded_at));
        appendHistoryCell(row, String(reading.air_adc));
        appendHistoryCell(row, String(reading.gas_adc));
        appendHistoryCell(row, reading.dht_error || reading.temperature_c == null ? "—" : Number(reading.temperature_c).toFixed(1));
        appendHistoryCell(row, reading.dht_error || reading.humidity_percent == null ? "—" : Number(reading.humidity_percent).toFixed(1));
        appendHistoryCell(row, String(reading.noise_adc));
        appendHistoryCell(row, reading.flame_detected ? "Detected" : "Not detected");
        appendHistoryCell(row, reading.dht_error ? "Error" : "OK");
        historyRows.append(row);
      });
    }
    if (historyCount) historyCount.textContent = `${historyTotalCount} ${historyTotalCount === 1 ? "sample" : "samples"} · 72-hour window`;
  };
  const renderHistoryChart = () => {
    if (!historyMetric || !historyWrap) return;
    const field = historyMetric.value;
    const meta = historyFields[field];
    const valid = historyReadings.filter((reading) => Number.isFinite(Number(reading[field])) && reading[field] !== null);
    const line = document.querySelector("[data-history-line]");
    const area = document.querySelector("[data-history-area]");
    const scale = document.querySelector("[data-history-scale]");
    const start = document.querySelector("[data-history-start]");
    const end = document.querySelector("[data-history-end]");
    if (!valid.length || !meta) {
      historyWrap.hidden = true;
      if (historyEmpty) {
        historyEmpty.hidden = false;
        historyEmpty.textContent = historyReadings.length ? `No ${meta?.label.toLowerCase() || "selected sensor"} values are available in this period.` : "No stored readings yet. Keep this page or Overview open while the ESP32 is connected.";
      }
      return;
    }
    if (historyEmpty) historyEmpty.hidden = true;
    historyWrap.hidden = false;
    const maxPoints = 360;
    const stride = Math.max(1, Math.ceil(valid.length / maxPoints));
    const points = valid.filter((_, index) => index % stride === 0);
    if (points[points.length - 1] !== valid[valid.length - 1]) points.push(valid[valid.length - 1]);
    const values = points.map((reading) => Number(reading[field]));
    let min = Math.min(...values);
    let max = Math.max(...values);
    if (min === max) { min -= 1; max += 1; }
    const coordinates = values.map((value, index) => {
      const x = points.length < 2 ? 360 : (index / (points.length - 1)) * 720;
      const y = 178 - ((value - min) / (max - min)) * 158;
      return [x, y];
    });
    const linePath = coordinates.map(([x, y], index) => `${index ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
    if (line) line.setAttribute("d", linePath);
    if (area) area.setAttribute("d", `${linePath} L 720 190 L 0 190 Z`);
    if (scale) {
      scale.replaceChildren();
      const precision = field.includes("temperature") || field.includes("humidity") ? 1 : 0;
      [max, (min + max) / 2, min].forEach((value) => {
        const label = document.createElement("span");
        label.textContent = `${value.toFixed(precision)}${meta.unit}`;
        scale.append(label);
      });
    }
    if (start) start.textContent = formatReadingTime(points[0].recorded_at);
    if (end) end.textContent = formatReadingTime(points[points.length - 1].recorded_at);
  };
  const refreshHistory = async (force = false) => {
    if (!force && Date.now() - lastHistoryRefresh < 30_000) return;
    lastHistoryRefresh = Date.now();
    try {
      const response = await fetch(sensorHistoryEndpoint, { cache: "no-store" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const payload = await response.json();
      if (!Array.isArray(payload.readings) || !Array.isArray(payload.recentReadings) || !Number.isInteger(payload.totalCount)) {
        throw new TypeError("Invalid sensor history response");
      }
      historyReadings.length = 0;
      payload.readings.forEach((reading) => historyReadings.push(reading));
      historyRecentReadings.length = 0;
      payload.recentReadings.forEach((reading) => historyRecentReadings.push(reading));
      historyTotalCount = payload.totalCount;
      const storageStatus = document.querySelector("[data-history-storage-status]");
      if (storageStatus) storageStatus.textContent = `SQLite connected · ${historyTotalCount} samples in the 72-hour window`;
      renderHistoryTable();
      renderHistoryChart();
    } catch (error) {
      lastHistoryRefresh = 0;
      if (historyEmpty) {
        historyEmpty.hidden = false;
        historyEmpty.textContent = "SQLite history is unavailable. Start the Habitat server with python3 sensor_store.py.";
      }
      const storageStatus = document.querySelector("[data-history-storage-status]");
      if (storageStatus) storageStatus.textContent = "SQLite is not connected.";
      console.warn("Could not load stored sensor history:", error);
    }
  };
  const refreshSensorStoreStatus = async () => {
    try {
      const response = await fetch(sensorStatusEndpoint, { cache: "no-store" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const state = await response.json();
      const storageStatus = document.querySelector("[data-history-storage-status]");
      if (!storageStatus) return;
      if (!state.enabled) {
        storageStatus.textContent = "SQLite connected · background ESP32 polling is disabled in Settings.";
      } else if (state.lastError) {
        storageStatus.textContent = `SQLite connected · ESP32 polling issue: ${state.lastError}`;
      } else if (state.lastPolledAt) {
        storageStatus.textContent = `Background polling active · last ESP32 reading ${formatReadingTime(state.lastPolledAt)} · ${state.sampleCount} samples stored`;
      } else {
        storageStatus.textContent = "SQLite connected · waiting for the first ESP32 reading.";
      }
    } catch (error) {
      const storageStatus = document.querySelector("[data-history-storage-status]");
      if (storageStatus) storageStatus.textContent = `SQLite polling status unavailable: ${error.message}`;
    }
  };
  historyMetric?.addEventListener("change", renderHistoryChart);
  void refreshHistory(true);
  void refreshSensorStoreStatus();
  window.setInterval(refreshSensorStoreStatus, 5000);
  const updateMetric = (key, value, status, alert = false) => {
    const valueElement = document.querySelector(`[data-live-value="${key}"]`);
    const tableElement = document.querySelector(`[data-live-table="${key}"]`);
    const statusElement = document.querySelector(`[data-live-status="${key}"]`);
    if (valueElement) valueElement.textContent = value;
    if (tableElement) tableElement.textContent = value;
    if (statusElement) {
      statusElement.textContent = status;
      statusElement.classList.toggle("good", !alert);
      statusElement.classList.toggle("alert", alert);
    }
  };
  const setConnection = (text, offline = false) => {
    if (connectionText) connectionText.textContent = text;
    connection?.classList.toggle("offline", offline);
  };

  if (!origin) {
    document.body.dataset.sensorMode = "demo";
    setConnection("Disconnected", true);
  } else {
    document.body.dataset.sensorMode = "live";
    setConnection("Connecting to ESP32");
    reportButtons.forEach((button) => { button.disabled = true; });
    let analyticsRequestPending = false;
    const pollAnalytics = async () => {
      if (analyticsRequestPending) return;
      analyticsRequestPending = true;
      try {
        const data = await fetchLatestSensorReading(origin);
        const alerts = getSensorAlertStates(data);
        latestEsp32Reading = data;
        latestEsp32ReadAt = data.recordedAt ? new Date(data.recordedAt) : new Date();
        updateMetric("air", String(data.air), alerts.air ? "Alert" : "Normal", alerts.air);
        updateMetric("gas", String(data.gas), alerts.gas ? "Alert" : "Normal", alerts.gas);
        updateMetric("temp", data.dhtErr ? "Sensor error" : data.temp.toFixed(1), data.dhtErr ? "DHT11 error" : alerts.temp ? "Alert" : "Normal", data.dhtErr || alerts.temp);
        updateMetric("hum", data.dhtErr ? "Sensor error" : data.hum.toFixed(1), data.dhtErr ? "DHT11 error" : alerts.hum ? "Alert" : "Normal", data.dhtErr || alerts.hum);
        updateMetric("noise", String(data.noise), alerts.noise ? "Alert" : "Normal", alerts.noise);
        updateMetric("flame", data.flame ? "Detected" : "Not detected", alerts.flame ? "Alert" : "Normal", alerts.flame);
        const updated = document.querySelector("[data-analytics-updated]");
        if (updated) updated.textContent = latestEsp32ReadAt.toLocaleTimeString();
        setConnection("ESP32 connected");
        if (footer) footer.textContent = "Live ESP32 snapshot · SQLite keeps the last 72 hours of stored readings";
        reportButtons.forEach((button) => { button.disabled = false; });
      } catch (error) {
        setConnection("ESP32 offline", true);
        if (footer) footer.textContent = latestEsp32ReadAt
          ? `ESP32 offline · last reading ${latestEsp32ReadAt.toLocaleTimeString()}`
          : `Could not read ${origin}/data. Check Wi-Fi and firmware CORS for ${window.location.origin}.`;
        console.warn("ESP32 analytics request failed:", error);
      } finally {
        analyticsRequestPending = false;
      }
    };
    void pollAnalytics();
    window.setInterval(pollAnalytics, 2500);
  }
}

document.querySelector("[data-save-settings]")?.addEventListener("click", (event) => {
  const preferences = {};
  for (const key of ["environmentalAlerts", "dailySummary", "productTips"]) {
    const field = preferenceFields[key];
    if (field instanceof HTMLInputElement) preferences[key] = field.checked;
  }
  for (const key of ["temperatureUnit", "timeZone"]) {
    const field = preferenceFields[key];
    if (field instanceof HTMLSelectElement) preferences[key] = field.value;
  }
  localStorage.setItem("habitatPreferences", JSON.stringify(preferences));
  const message = document.querySelector(".save-settings .form-message");
  if (message) message.textContent = "Preferences saved in this browser preview.";
  const button = event.currentTarget;
  const original = button.textContent;
  button.textContent = "Saved";
  window.setTimeout(() => {
    button.textContent = original;
  }, 1400);
});

document.querySelectorAll("[data-download-report]").forEach((button) => {
  button.addEventListener("click", () => {
    if (document.body.dataset.sensorMode === "live") {
      if (!latestEsp32Reading || !latestEsp32ReadAt) return;
      const data = latestEsp32Reading;
      const alerts = getSensorAlertStates(data);
      const rows = [
        ["Habitat ESP32 sensor snapshot"],
        ["Captured", latestEsp32ReadAt.toLocaleString()],
        [],
        ["Sensor", "Reading", "Units", "Status"],
        ["MQ-135 air sensor", data.air, "raw ADC (not AQI)", alerts.air ? "Alert" : "Normal"],
        ["DHT11 temperature", data.dhtErr ? "Sensor error" : data.temp, "°C", alerts.temp ? "Alert" : "Normal"],
        ["DHT11 humidity", data.dhtErr ? "Sensor error" : data.hum, "% RH", alerts.hum ? "Alert" : "Normal"],
        ["MQ-6 gas sensor", data.gas, "raw ADC (not ppm)", alerts.gas ? "Alert" : "Normal"],
        ["MAX4466 noise", data.noise, "peak-to-peak ADC", alerts.noise ? "Alert" : "Normal"],
        ["Flame sensor", data.flame ? "Detected" : "Not detected", "digital", alerts.flame ? "Alert" : "Normal"],
      ];
      const csv = rows.map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\n");
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "habitat-esp32-sensor-snapshot.csv";
      link.click();
      URL.revokeObjectURL(url);
      return;
    }
    const rows = [
      ["Habitat Environmental Report"],
      ["Generated", new Date().toLocaleString()],
      ["Period", document.querySelector("[data-period]")?.value || "Current snapshot"],
      [],
      ["Room", "Air quality (AQI)", "Temperature (C)", "Humidity (%)", "Carbon dioxide (ppm)"],
      ["Living room", "24", "22.4", "48", "612"],
      ["Bedroom", "31", "21.8", "45", ""],
      ["Kitchen", "58", "22.9", "47", ""],
    ];
    const csv = rows.map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "habitat-sample-readings.csv";
    link.click();
    URL.revokeObjectURL(url);
  });
});

document.querySelectorAll(".modal").forEach((modal) => {
  modal.addEventListener("click", (event) => {
    if (event.target === modal) modal.close();
  });
});

document.querySelectorAll("[data-mood]").forEach((button) => {
  button.addEventListener("click", async () => {
    document.querySelectorAll("[data-mood]").forEach((item) => item.setAttribute("aria-pressed", "false"));
    button.setAttribute("aria-pressed", "true");
    const response = document.querySelector("[data-mood-response]");
    const replies = {
      Low: "Thank you for checking in. A slow pace and one small kindness to yourself can be enough.",
      Tense: "It makes sense to feel tense. Try letting your shoulders drop and taking one steady breath.",
      Okay: "Thanks for noticing how you feel. A brief pause can help you carry that steadiness forward.",
      Good: "It is lovely to recognize a good moment. Stay with what is helping for a little longer.",
      Great: "Hold onto this feeling gently and notice what is supporting you today."
    };
    if (response) response.textContent = replies[button.dataset.mood];
    try {
      await fetch("/api/wellness/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mood: button.dataset.mood,
          userId: localStorage.getItem("habitatUserId") || "local-owner",
          name: localStorage.getItem("habitatName") || "Habitat User",
          email: localStorage.getItem("habitatEmail") || "",
        }),
      });
    } catch (_) {
      if (response) response.textContent = "Your check-in could not be saved. Please try again.";
    }
  });
});

if (document.body.dataset.page === "wellness") {
  const userId = localStorage.getItem("habitatUserId") || "local-owner";
  fetch("/api/wellness/checkin", {
    headers: { "X-Habitat-User-Id": userId },
  })
    .then((response) => response.ok ? response.json() : null)
    .then((payload) => {
      if (!payload?.mood) return;
      document.querySelectorAll("[data-mood]").forEach((button) => {
        button.setAttribute("aria-pressed", String(button.dataset.mood === payload.mood));
      });
      const response = document.querySelector("[data-mood-response]");
      if (response) response.textContent = `Saved check-in: ${payload.mood}.`;
    })
    .catch(() => {});
}

const chatPanel = document.querySelector("#wellness-chat-panel");
const chatLauncher = document.querySelector("[data-chat-launcher]");
const chatMessageInput = document.querySelector("#wellness-message");
const chatPositionStorageKey = "habitatWellnessChatPosition";
const chatLauncherEdgePadding = 12;
const clampChatPosition = (x, y) => ({
  x: Math.max(chatLauncherEdgePadding, Math.min(x, window.innerWidth - chatLauncher.offsetWidth - chatLauncherEdgePadding)),
  y: Math.max(chatLauncherEdgePadding, Math.min(y, window.innerHeight - chatLauncher.offsetHeight - chatLauncherEdgePadding)),
});
const setChatPosition = (x, y, persist = false) => {
  const position = clampChatPosition(x, y);
  chatLauncher.style.left = `${position.x}px`;
  chatLauncher.style.top = `${position.y}px`;
  chatLauncher.style.right = "auto";
  chatLauncher.style.bottom = "auto";
  if (persist) localStorage.setItem(chatPositionStorageKey, JSON.stringify(position));
  return position;
};
if (chatLauncher instanceof HTMLButtonElement && chatPanel instanceof HTMLElement) {
  const savedPosition = localStorage.getItem(chatPositionStorageKey);
  if (savedPosition) {
    const position = JSON.parse(savedPosition);
    if (!position || typeof position !== "object" || !Number.isFinite(position.x) || !Number.isFinite(position.y)) {
      throw new TypeError("Saved wellness chat position is invalid.");
    }
    setChatPosition(position.x, position.y);
  } else {
    setChatPosition(window.innerWidth - chatLauncher.offsetWidth - 24, window.innerHeight - chatLauncher.offsetHeight - 24);
  }

  let pointerStart = null;
  let dragOrigin = null;
  let activePointerId = null;
  let position = null;
  let dragged = false;
  let suppressClick = false;
  const toggleChat = (open) => {
    chatPanel.hidden = !open;
    chatLauncher.setAttribute("aria-expanded", String(open));
    if (open) chatMessageInput?.focus();
    else chatLauncher.focus();
  };
  chatLauncher.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    activePointerId = event.pointerId;
    pointerStart = { x: event.clientX, y: event.clientY };
    const bounds = chatLauncher.getBoundingClientRect();
    dragOrigin = { x: bounds.left, y: bounds.top };
    dragged = false;
    chatLauncher.setPointerCapture(event.pointerId);
  });
  chatLauncher.addEventListener("pointermove", (event) => {
    if (event.pointerId !== activePointerId || !pointerStart || !dragOrigin) return;
    if (!dragged && Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y) < 5) return;
    dragged = true;
    position = setChatPosition(
      dragOrigin.x + event.clientX - pointerStart.x,
      dragOrigin.y + event.clientY - pointerStart.y,
    );
  });
  const finishChatDrag = (event) => {
    if (event.pointerId !== activePointerId) return;
    if (dragged && position) {
      setChatPosition(position.x, position.y, true);
      suppressClick = true;
    }
    activePointerId = null;
    pointerStart = null;
    dragOrigin = null;
  };
  chatLauncher.addEventListener("pointerup", finishChatDrag);
  chatLauncher.addEventListener("pointercancel", finishChatDrag);
  chatLauncher.addEventListener("click", (event) => {
    if (suppressClick) {
      event.preventDefault();
      suppressClick = false;
      return;
    }
    toggleChat(chatPanel.hidden);
  });
  chatLauncher.addEventListener("keydown", (event) => {
    const offsets = { ArrowUp: [0, -12], ArrowDown: [0, 12], ArrowLeft: [-12, 0], ArrowRight: [12, 0] };
    const offset = offsets[event.key];
    if (!offset) return;
    event.preventDefault();
    const bounds = chatLauncher.getBoundingClientRect();
    position = setChatPosition(bounds.left + offset[0], bounds.top + offset[1], true);
  });
  document.querySelector("[data-chat-close]")?.addEventListener("click", () => toggleChat(false));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !chatPanel.hidden) toggleChat(false);
  });
  window.addEventListener("resize", () => {
    const bounds = chatLauncher.getBoundingClientRect();
    position = setChatPosition(bounds.left, bounds.top, true);
  });
}

const chatMessages = document.querySelector("[data-chat-messages]");
const addChatMessage = (text, type) => {
  if (!chatMessages) return;
  const message = document.createElement("div");
  message.className = `chat-message ${type}`;
  if (type === "assistant") {
    const name = document.createElement("strong");
    name.textContent = "Habitat";
    message.append(name);
  }
  const copy = document.createElement("p");
  copy.textContent = text;
  message.append(copy);
  chatMessages.append(message);
  chatMessages.scrollTop = chatMessages.scrollHeight;
};

const wellnessReply = (message) => {
  const text = message.toLowerCase();
  if (text.includes("stress") || text.includes("overwhel")) {
    return "That sounds demanding. Try placing both feet on the floor and naming five things you can see, four you can feel, and three you can hear.";
  }
  if (text.includes("relax") || text.includes("breath") || text.includes("calm")) {
    return "We can take it slowly. Let your next exhale be a little longer than your inhale, without forcing it.";
  }
  if (text.includes("focus") || text.includes("attention")) {
    return "Choose one clear next step that takes less than five minutes. Finish only that step, then decide what comes next.";
  }
  if (text.includes("sleep")) {
    return "A quieter wind-down can help: dim the lights, set the phone aside, and keep your next few minutes deliberately simple.";
  }
  return "Thank you for sharing that. Would you like to pause, breathe, or choose one small practical next step?";
};

document.querySelector("[data-chat-form]")?.addEventListener("submit", (event) => {
  event.preventDefault();
  const input = event.currentTarget.querySelector("input");
  const message = input?.value.trim();
  if (!message) return;
  addChatMessage(message, "user");
  input.value = "";
  window.setTimeout(() => addChatMessage(wellnessReply(message), "assistant"), 300);
});

document.querySelectorAll("[data-chat-prompt]").forEach((button) => {
  button.addEventListener("click", () => {
    const input = document.querySelector("#wellness-message");
    if (input) input.value = button.dataset.chatPrompt || "";
    document.querySelector("[data-chat-form]")?.requestSubmit();
  });
});

const breathingOrb = document.querySelector("[data-breathing-orb]");
const breathingLabel = document.querySelector("[data-breathing-label]");
const breathingCopy = document.querySelector("[data-breathing-copy]");
let breathingTimer;
document.querySelector("[data-breathing-start]")?.addEventListener("click", (event) => {
  window.clearInterval(breathingTimer);
  if (event.currentTarget.dataset.running === "true") {
    event.currentTarget.dataset.running = "false";
    event.currentTarget.textContent = "Start breathing";
    breathingOrb?.classList.remove("active");
    if (breathingLabel) breathingLabel.textContent = "Ready";
    if (breathingCopy) breathingCopy.textContent = "Follow a gentle 4-second inhale and exhale rhythm.";
    return;
  }
  event.currentTarget.dataset.running = "true";
  event.currentTarget.textContent = "Stop exercise";
  breathingOrb?.classList.add("active");
  let phase = 0;
  const phases = ["Inhale", "Hold", "Exhale", "Rest"];
  const update = () => {
    if (breathingLabel) breathingLabel.textContent = phases[phase];
    breathingOrb?.classList.toggle("exhale", phases[phase] === "Exhale");
    phase = (phase + 1) % phases.length;
  };
  update();
  breathingTimer = window.setInterval(update, 4000);
});

document.querySelector("[data-support-action]")?.addEventListener("click", () => {
  window.alert("For immediate danger, contact local emergency services. For ongoing support, consider a trusted person or a licensed mental health professional.");
});
