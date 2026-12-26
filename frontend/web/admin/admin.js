"use strict";

document.querySelectorAll(".admin-link").forEach((link) => {
  if (link.dataset.page === document.body.dataset.page) {
    link.classList.add("active");
  }
});

document.querySelector("[data-admin-menu]")?.addEventListener("click", () => {
  document.querySelector(".admin-sidebar")?.classList.toggle("open");
});

document.querySelectorAll("[data-admin-logout]").forEach((button) => {
  button.addEventListener("click", () => {
    localStorage.removeItem("habitatSession");
    localStorage.removeItem("habitatAdmin");
    fetch("/api/admin/logout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    }).finally(() => {
      window.location.href = "../index.html";
    });
  });
});

document.querySelectorAll("[data-admin-search]").forEach((input) => {
  input.addEventListener("input", () => {
    const query = input.value.toLowerCase();
    document.querySelectorAll("[data-search-row]").forEach((row) => {
      row.hidden = !row.textContent.toLowerCase().includes(query);
    });
  });
});

const userStatusKey = "habitatAdminUserStatuses";
const savedUserStatuses = JSON.parse(localStorage.getItem(userStatusKey) || "{}");
document.querySelectorAll("tr[data-search-row]").forEach((row) => {
  const email = row.querySelector(".user-cell small")?.textContent.trim().toLowerCase();
  const status = row.querySelector(".status-pill");
  if (!email || !status || !savedUserStatuses[email]) return;
  status.textContent = savedUserStatuses[email];
  status.classList.toggle("offline", savedUserStatuses[email] === "Paused");
  status.classList.toggle("pending", savedUserStatuses[email] === "Pending");
});

document.querySelectorAll("[data-admin-user-action='toggle-status']").forEach((button) => {
  button.addEventListener("click", () => {
    const row = button.closest("tr");
    const email = row?.querySelector(".user-cell small")?.textContent.trim().toLowerCase();
    const name = row?.querySelector(".user-cell strong")?.textContent.trim() || "This user";
    const status = row?.querySelector(".status-pill");
    if (!row || !email || !status) return;
    const currentStatus = status.textContent.trim();
    const nextStatus = currentStatus === "Active" ? "Paused" : "Active";
    if (!window.confirm(`${name} is currently ${currentStatus}. Change status to ${nextStatus}?`)) return;
    status.textContent = nextStatus;
    status.classList.remove("pending");
    status.classList.toggle("offline", nextStatus === "Paused");
    savedUserStatuses[email] = nextStatus;
    localStorage.setItem(userStatusKey, JSON.stringify(savedUserStatuses));
  });
});

const reviewedDeviceKey = "habitatAdminReviewedDevices";
const reviewedDevices = JSON.parse(localStorage.getItem(reviewedDeviceKey) || "[]");
document.querySelectorAll("[data-admin-device-action='review']").forEach((button) => {
  const serial = button.closest(".device-card")?.querySelector("h3")?.textContent.trim();
  if (serial && reviewedDevices.includes(serial)) {
    button.textContent = "Reviewed";
    button.disabled = true;
    button.classList.remove("button-danger");
    button.classList.add("button-outline");
  }
});

document.querySelectorAll("[data-admin-device-action]").forEach((button) => {
  button.addEventListener("click", () => {
    const card = button.closest(".device-card");
    if (!card) return;
    if (button.dataset.adminDeviceAction === "details") {
      const details = [
        card.querySelector("h3")?.textContent,
        card.querySelector(".muted")?.textContent,
        card.querySelector(".status-pill")?.textContent,
        ...[...card.querySelectorAll(".device-meta span")].map((item) => item.textContent),
      ].filter(Boolean);
      window.alert(details.join("\n"));
      return;
    }
    if (button.dataset.adminDeviceAction === "review") {
      button.textContent = "Reviewed";
      button.disabled = true;
      button.classList.remove("button-danger");
      button.classList.add("button-outline");
      const serial = card.querySelector("h3")?.textContent.trim();
      if (serial && !reviewedDevices.includes(serial)) {
        reviewedDevices.push(serial);
        localStorage.setItem(reviewedDeviceKey, JSON.stringify(reviewedDevices));
      }
    }
  });
});

document.querySelector("[data-admin-notifications]")?.addEventListener("click", () => {
  window.alert("Recent activity:\nDevice fleet synchronized · 8 min\nKitchen sensor HBT-3912 offline · 24 min\nNew account created · 1 hr");
});

const adminSettingsFields = {
  organizationName: document.querySelector('[aria-label="Organization name"]'),
  supportEmail: document.querySelector('[aria-label="Support email"]'),
  deviceAlertThreshold: document.querySelector('[aria-label="Device alert threshold"]'),
};
const savedAdminSettings = localStorage.getItem("habitatAdminSettings");
if (savedAdminSettings) {
  const settings = JSON.parse(savedAdminSettings);
  for (const [key, field] of Object.entries(adminSettingsFields)) {
    if (field instanceof HTMLInputElement && typeof settings[key] === "string") field.value = settings[key];
    if (field instanceof HTMLSelectElement && [...field.options].some((option) => option.value === settings[key])) {
      field.value = settings[key];
    }
  }
}

document.querySelector("[data-admin-save-settings]")?.addEventListener("click", (event) => {
  const settings = {};
  for (const [key, field] of Object.entries(adminSettingsFields)) {
    if (field instanceof HTMLInputElement) {
      if (!field.reportValidity()) return;
      settings[key] = field.value.trim();
    }
    if (field instanceof HTMLSelectElement) settings[key] = field.value;
  }
  localStorage.setItem("habitatAdminSettings", JSON.stringify(settings));
  const message = document.querySelector("[data-admin-settings-status]");
  if (message) message.textContent = "Settings saved in this browser preview.";
});

document.querySelectorAll("[data-admin-report]").forEach((button) => {
  button.addEventListener("click", () => {
    const reportName = button.dataset.adminReport;
    const rows = [
      ["Habitat Admin Report"],
      ["Report", reportName],
      ["Generated", new Date().toLocaleString()],
      [],
      ["Metric", "Value"],
      ["Registered users", liveAdminData?.registeredUsers ?? "Loading"],
      ["Connected devices", liveAdminData?.connectedDevices ?? "Loading"],
      ["Registered homes", liveAdminData?.homes ?? "Loading"],
      ["Stored readings", liveAdminData?.readingCount ?? "Loading"],
    ];
    const csv = rows.map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `habitat-${reportName.toLowerCase().replaceAll(" ", "-")}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  });
});

let liveAdminData = null;

const escapeHtml = (value) => String(value ?? "")
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;");

const initials = (name) => String(name || "User")
  .split(/\s+/)
  .filter(Boolean)
  .slice(0, 2)
  .map((part) => part[0].toUpperCase())
  .join("");

const refreshAdminLiveData = async () => {
  try {
    const response = await fetch("/api/admin/live", { cache: "no-store" });
    if (!response.ok) throw new Error(`Live data request failed with HTTP ${response.status}`);
    liveAdminData = await response.json();

    const statValues = {
      users: liveAdminData.registeredUsers,
      devices: liveAdminData.connectedDevices,
      homes: liveAdminData.homes,
      readings: liveAdminData.readingCount,
    };
    document.querySelectorAll("[data-live-stat]").forEach((card) => {
      const value = statValues[card.dataset.liveStat];
      card.querySelector("strong").textContent = value?.toLocaleString() ?? "—";
    });

    document.querySelectorAll("[data-live-users]").forEach((tbody) => {
      tbody.innerHTML = liveAdminData.users.map((user) => `
        <tr data-search-row>
          <td><span class="user-cell"><i class="mini-avatar">${escapeHtml(initials(user.name))}</i><span><strong>${escapeHtml(user.name)}</strong><small>${escapeHtml(user.email)}</small></span></span></td>
          ${document.body.dataset.page === "overview"
            ? "<td>Home</td><td><span class=\"status-pill\">Active</span></td><td>Database</td>"
            : "<td>Home</td><td>0</td><td><span class=\"status-pill\">Active</span></td><td>Database</td><td><button class=\"button button-outline\" type=\"button\">View</button></td>"}
        </tr>
      `).join("");
    });

    const devicesGrid = document.querySelector("[data-live-devices]");
    if (devicesGrid) {
      devicesGrid.innerHTML = liveAdminData.devices.map((device) => `
        <article class="panel device-card" data-search-row>
          <span class="status-pill ${device.status === "offline" ? "alert" : ""}">${escapeHtml(device.status || "unknown")}</span>
          <h3>${escapeHtml(device.serialNumber)}</h3>
          <p class="muted">${escapeHtml(device.room || "Unassigned")} · ${escapeHtml(device.name)}</p>
          <div class="device-meta"><span>Model ${escapeHtml(device.model || "Unknown")}</span><span>Live device</span></div>
          <button class="button button-outline" type="button" data-admin-device-action="details">View details</button>
        </article>
      `).join("");
    }

    const recentUsers = document.querySelector("[data-live-users]");
    if (recentUsers && document.body.dataset.page === "overview") {
      recentUsers.innerHTML = liveAdminData.users.slice(0, 5).map((user) => `
        <tr data-search-row>
          <td><span class="user-cell"><i class="mini-avatar">${escapeHtml(initials(user.name))}</i><span><strong>${escapeHtml(user.name)}</strong><small>${escapeHtml(user.email)}</small></span></span></td>
          <td>Home</td><td><span class="status-pill">Active</span></td><td>Database</td>
        </tr>
      `).join("");
    }

    const activityPanel = document.querySelector(".content-grid .panel:nth-child(2)");
    if (activityPanel && liveAdminData.latest) {
      const latest = liveAdminData.latest;
      activityPanel.innerHTML = `
        <div class="panel-heading"><div><h2>Live sensor activity</h2><p class="muted">Latest ESP32 reading from ${escapeHtml(liveAdminData.source)}</p></div></div>
        <div class="activity-item"><span class="activity-dot">✓</span><div><strong>Latest sensor reading</strong><p>${escapeHtml(latest.temperature ?? "—")} °C · ${escapeHtml(latest.humidity ?? "—")} % RH</p></div><time>${escapeHtml(latest.recordedAt || "—")}</time></div>
        <div class="activity-item"><span class="activity-dot">!</span><div><strong>Raw sensor values</strong><p>Air ${escapeHtml(latest.air ?? "—")} · Gas ${escapeHtml(latest.gas ?? "—")} · Noise ${escapeHtml(latest.noise ?? "—")}</p></div><time>Live</time></div>
      `;
    }

    const footer = document.querySelector(".admin-footer span:last-child");
    if (footer && liveAdminData.connectedDevices !== undefined) {
      footer.textContent = `${liveAdminData.connectedDevices} live devices · ${liveAdminData.readingCount} readings`;
    }
  } catch (error) {
    console.warn("Could not load live admin data:", error);
  }
};

refreshAdminLiveData();
window.setInterval(refreshAdminLiveData, 10000);
