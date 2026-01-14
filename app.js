const endpoints = {
  summary: "https://status.haldor.se/summary.json",
  components: "https://status.haldor.se/v2/components.json",
};

const elements = {
  pageStatus: document.getElementById("page-status"),
  pageName: document.getElementById("page-name"),
  pageUrl: document.getElementById("page-url"),
  lastUpdated: document.getElementById("last-updated"),
  incidents: document.getElementById("incidents"),
  maintenance: document.getElementById("maintenance"),
  components: document.getElementById("components"),
  incidentCount: document.getElementById("incident-count"),
  maintenanceCount: document.getElementById("maintenance-count"),
  componentCount: document.getElementById("component-count"),
  errorBanner: document.getElementById("error-banner"),
  statusLink: document.getElementById("status-link"),
};

const STATUS_LABELS = {
  UP: "All systems operational",
  OPERATIONAL: "Operational",
  DEGRADED: "Degraded",
  PARTIALOUTAGE: "Partial outage",
  MAJOROUTAGE: "Major outage",
  DOWN: "Down",
  INVESTIGATING: "Investigating",
  IDENTIFIED: "Identified",
  MONITORING: "Monitoring",
  RESOLVED: "Resolved",
  NOTSTARTEDYET: "Scheduled",
  INPROGRESS: "In progress",
  COMPLETED: "Completed",
};

function statusTone(status) {
  const key = String(status || "").toUpperCase();
  if (["UP", "OPERATIONAL", "RESOLVED", "COMPLETED"].includes(key)) {
    return "ok";
  }
  if (["DEGRADED", "PARTIALOUTAGE", "MONITORING", "IDENTIFIED"].includes(key)) {
    return "warn";
  }
  if (["DOWN", "MAJOROUTAGE", "INVESTIGATING"].includes(key)) {
    return "bad";
  }
  return "info";
}

function formatDate(isoString) {
  if (!isoString) {
    return "-";
  }
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return "-";
  }
  return date.toLocaleString("sv-SE", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDuration(minutes) {
  const value = Number(minutes);
  if (!Number.isFinite(value) || value <= 0) {
    return "-";
  }
  if (value < 60) {
    return `${value} min`;
  }
  const hours = Math.floor(value / 60);
  const remainder = value % 60;
  return remainder ? `${hours}h ${remainder}m` : `${hours}h`;
}

function setPill(element, status) {
  const tone = statusTone(status);
  element.classList.remove("ok", "warn", "bad", "info");
  element.classList.add(tone);
  const label = STATUS_LABELS[status] || status || "Unknown";
  element.textContent = label;
}

function clearContainer(container) {
  while (container.firstChild) {
    container.removeChild(container.firstChild);
  }
}

function buildEmptyCard(message) {
  const card = document.createElement("article");
  card.className = "card";
  const text = document.createElement("p");
  text.className = "value";
  text.textContent = message;
  card.appendChild(text);
  return card;
}

function buildIncidentCard(incident) {
  const card = document.createElement("article");
  card.className = "card incident";

  const header = document.createElement("div");
  header.className = "row";

  const title = document.createElement("h3");
  title.textContent = incident.name || "Untitled incident";
  title.style.margin = "0";

  const badge = document.createElement("span");
  badge.className = `badge ${statusTone(incident.status)}`;
  badge.textContent = STATUS_LABELS[incident.status] || incident.status || "Unknown";

  header.appendChild(title);
  header.appendChild(badge);

  const meta = document.createElement("div");
  meta.className = "row";

  const started = document.createElement("p");
  started.className = "label";
  started.textContent = `Started ${formatDate(incident.started)}`;

  const impact = document.createElement("span");
  impact.className = `badge ${statusTone(incident.impact)}`;
  impact.textContent = STATUS_LABELS[incident.impact] || incident.impact || "Impact";

  meta.appendChild(started);
  meta.appendChild(impact);

  const link = document.createElement("a");
  link.className = "link";
  link.href = incident.url || "#";
  link.target = "_blank";
  link.rel = "noreferrer";
  link.textContent = "View incident";

  card.appendChild(header);
  card.appendChild(meta);
  card.appendChild(link);

  return card;
}

function buildMaintenanceCard(maintenance) {
  const card = document.createElement("article");
  card.className = "card maintenance";

  const header = document.createElement("div");
  header.className = "row";

  const title = document.createElement("h3");
  title.textContent = maintenance.name || "Planned maintenance";
  title.style.margin = "0";

  const badge = document.createElement("span");
  badge.className = `badge ${statusTone(maintenance.status)}`;
  badge.textContent = STATUS_LABELS[maintenance.status] || maintenance.status || "Unknown";

  header.appendChild(title);
  header.appendChild(badge);

  const meta = document.createElement("div");
  meta.className = "row";

  const schedule = document.createElement("p");
  schedule.className = "label";
  schedule.textContent = `Start ${formatDate(maintenance.start)}`;

  const duration = document.createElement("span");
  duration.className = "badge info";
  duration.textContent = `Duration ${formatDuration(maintenance.duration)}`;

  meta.appendChild(schedule);
  meta.appendChild(duration);

  const link = document.createElement("a");
  link.className = "link";
  link.href = maintenance.url || "#";
  link.target = "_blank";
  link.rel = "noreferrer";
  link.textContent = "View maintenance";

  card.appendChild(header);
  card.appendChild(meta);
  card.appendChild(link);

  return card;
}

function buildComponentCard(component) {
  const card = document.createElement("article");
  card.className = "card component-card";

  const row = document.createElement("div");
  row.className = "row";

  const name = document.createElement("h3");
  name.textContent = component.name || "Component";
  name.style.margin = "0";

  const badge = document.createElement("span");
  badge.className = `badge ${statusTone(component.status)}`;
  badge.textContent = STATUS_LABELS[component.status] || component.status || "Unknown";

  row.appendChild(name);
  row.appendChild(badge);

  const description = document.createElement("p");
  description.className = "label";
  description.textContent = component.description || "No description";

  card.appendChild(row);
  card.appendChild(description);

  if (Array.isArray(component.children) && component.children.length) {
    const children = document.createElement("p");
    children.className = "label";
    children.textContent = `Children ${component.children.length}`;
    card.appendChild(children);
  }

  return card;
}

function updateCounts(incidents, maintenance, components) {
  elements.incidentCount.textContent = incidents.length;
  elements.maintenanceCount.textContent = maintenance.length;
  elements.componentCount.textContent = components.length;
}

function updateError(message) {
  if (!message) {
    elements.errorBanner.hidden = true;
    elements.errorBanner.textContent = "";
    return;
  }
  elements.errorBanner.hidden = false;
  elements.errorBanner.textContent = message;
}

async function fetchJson(url) {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }
  return response.json();
}

async function loadStatus() {
  try {
    updateError("");
    const [summary, components] = await Promise.all([
      fetchJson(endpoints.summary),
      fetchJson(endpoints.components),
    ]);

    const page = summary.page || {};
    elements.pageName.textContent = page.name || "Haldor";
    elements.pageUrl.textContent = page.url || "https://status.haldor.se";
    elements.pageUrl.href = page.url || "https://status.haldor.se";
    elements.statusLink.href = page.url || "https://status.haldor.se";

    setPill(elements.pageStatus, page.status || "UP");

    const incidents = Array.isArray(summary.activeIncidents)
      ? summary.activeIncidents
      : [];
    const maintenance = Array.isArray(summary.activeMaintenances)
      ? summary.activeMaintenances
      : [];
    const componentList = Array.isArray(components) ? components : [];

    updateCounts(incidents, maintenance, componentList);

    clearContainer(elements.incidents);
    if (!incidents.length) {
      elements.incidents.appendChild(buildEmptyCard("No active incidents"));
    } else {
      incidents.forEach((incident) => {
        elements.incidents.appendChild(buildIncidentCard(incident));
      });
    }

    clearContainer(elements.maintenance);
    if (!maintenance.length) {
      elements.maintenance.appendChild(buildEmptyCard("No active maintenance"));
    } else {
      maintenance.forEach((item) => {
        elements.maintenance.appendChild(buildMaintenanceCard(item));
      });
    }

    clearContainer(elements.components);
    if (!componentList.length) {
      elements.components.appendChild(buildEmptyCard("No components reported"));
    } else {
      componentList.forEach((component) => {
        elements.components.appendChild(buildComponentCard(component));
      });
    }

    elements.lastUpdated.textContent = `Updated ${formatDate(new Date().toISOString())}`;
  } catch (error) {
    updateError("Unable to load status data. Please try again later.");
    elements.lastUpdated.textContent = "Waiting for data...";
  }
}

function reveal() {
  const revealEls = Array.from(document.querySelectorAll("[data-reveal]"));
  revealEls.forEach((el, index) => {
    el.style.setProperty("--delay", `${index * 90}ms`);
  });
  document.body.classList.add("is-loaded");
}

loadStatus();
reveal();
setInterval(loadStatus, 60000);
