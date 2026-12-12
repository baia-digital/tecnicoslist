const STORAGE_KEYS = {
  favorites: "tecnicoslist:favorites",
  view: "tecnicoslist:view",
};

const SCHOOL_COLORS = {
  amarelo: "#a77a00",
  azul: "#32639b",
  branco: "#a5a49b",
  laranja: "#b65e28",
  preto: "#393a3a",
  rosa: "#b34e78",
  roxo: "#77548c",
  verde: "#527a50",
  vermelho: "#ba4434",
};

const elements = {
  list: document.querySelector("#agenda-list"),
  count: document.querySelector("#result-count"),
  search: document.querySelector("#search"),
  group: document.querySelector("#group-filter"),
  favorites: document.querySelector("#favorites-filter"),
  viewButtons: [...document.querySelectorAll("[data-view]")],
};

let events = [];
let favorites = readFavorites();
let activeView = readView();
const dayOpenStates = new Map();

function readFavorites() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEYS.favorites) || "[]");
    return new Set(Array.isArray(stored) ? stored.filter((name) => typeof name === "string") : []);
  } catch (error) {
    console.warn("Não foi possível carregar as escolas favoritas.", error);
    return new Set();
  }
}

function readView() {
  try {
    const stored = localStorage.getItem(STORAGE_KEYS.view);
    return stored === "schools" ? stored : "agenda";
  } catch (error) {
    console.warn("Não foi possível carregar a visualização salva.", error);
    return "agenda";
  }
}

function saveFavorites() {
  try {
    localStorage.setItem(STORAGE_KEYS.favorites, JSON.stringify([...favorites]));
  } catch (error) {
    console.warn("Não foi possível salvar as escolas favoritas.", error);
  }
}

function saveView() {
  try {
    localStorage.setItem(STORAGE_KEYS.view, activeView);
  } catch (error) {
    console.warn("Não foi possível salvar a visualização escolhida.", error);
  }
}

function compareEvents(a, b) {
  return a.data.localeCompare(b.data) || timeValue(a.hora) - timeValue(b.hora);
}

function timeValue(time) {
  if (time === "00:00") return 24 * 60;
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

function formatDate(dateString) {
  const [year, month, day] = dateString.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  const weekday = new Intl.DateTimeFormat("pt-BR", { weekday: "long" }).format(date);
  return {
    weekday: `${weekday.charAt(0).toLocaleUpperCase("pt-BR")}${weekday.slice(1)}`,
    full: new Intl.DateTimeFormat("pt-BR", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(date),
    short: new Intl.DateTimeFormat("pt-BR", {
      weekday: "short",
      day: "numeric",
      month: "short",
    }).format(date),
  };
}

function localDateKey() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function populateGroups() {
  const groups = [...new Set(events.map((event) => event.grupo).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, "pt-BR"),
  );
  for (const group of groups) {
    const option = document.createElement("option");
    option.value = group;
    option.textContent = group;
    elements.group.append(option);
  }
}

function filteredEvents() {
  const query = elements.search.value.trim().toLocaleLowerCase("pt-BR");
  return events.filter((event) => {
    const matchesSearch =
      !query ||
      `${event.agremiacao} ${event.apelido}`.toLocaleLowerCase("pt-BR").includes(query);
    const matchesGroup = !elements.group.value || event.grupo === elements.group.value;
    const matchesFavorites = !elements.favorites.matches('[aria-pressed="true"]') ||
      favorites.has(event.agremiacao);
    return matchesSearch && matchesGroup && matchesFavorites;
  }).sort(compareEvents);
}

function addFavoriteButton(event) {
  const isFavorite = favorites.has(event.agremiacao);
  const button = makeElement("button", `favorite-button${isFavorite ? " is-favorite" : ""}`, isFavorite ? "★" : "☆");
  button.type = "button";
  button.setAttribute("aria-label", `${isFavorite ? "Remover" : "Adicionar"} ${event.apelido} ${isFavorite ? "dos" : "aos"} favoritos`);
  button.setAttribute("aria-pressed", String(isFavorite));
  button.addEventListener("click", () => {
    if (favorites.has(event.agremiacao)) favorites.delete(event.agremiacao);
    else favorites.add(event.agremiacao);
    saveFavorites();
    render();
  });
  return button;
}

function addEventCard(event) {
  const card = makeElement("article", "event-card");
  const color = SCHOOL_COLORS[(event.cor_predominante || "").toLocaleLowerCase("pt-BR")];
  if (color) card.style.setProperty("--school-color", color);

  const time = makeElement("time", "event-time", event.hora);
  time.dateTime = `${event.data}T${event.hora}`;
  card.append(time);

  const details = makeElement("div", "event-details");
  const titleLine = makeElement("div", "event-title-line");
  titleLine.append(makeElement("h3", "event-name", event.apelido || event.agremiacao));
  const labels = makeElement("div", "event-labels");
  if (event.grupo) labels.append(makeElement("span", "tag", event.grupo));
  if (event.tipo) labels.append(makeElement("span", "tag", event.tipo));
  titleLine.append(labels);
  details.append(titleLine);
  if (event.apelido && event.apelido !== event.agremiacao) {
    details.append(makeElement("p", "event-full-name", event.agremiacao));
  }
  card.append(details, addFavoriteButton(event));
  return card;
}

function addSchoolEventCard(event) {
  const card = makeElement("article", "event-card event-card--school");
  const color = SCHOOL_COLORS[(event.cor_predominante || "").toLocaleLowerCase("pt-BR")];
  if (color) card.style.setProperty("--school-color", color);

  const details = makeElement("div", "event-details");
  const date = formatDate(event.data);
  details.append(makeElement("h3", "event-date-heading", `${date.weekday}, ${date.full}`));
  const labels = makeElement("div", "event-labels");
  if (event.grupo) labels.append(makeElement("span", "tag", event.grupo));
  if (event.tipo) labels.append(makeElement("span", "tag", event.tipo));
  details.append(labels);
  card.append(details, addFavoriteButton(event));
  return card;
}

function renderAgenda(filtered) {
  const byDate = new Map();
  for (const event of filtered) {
    if (!byDate.has(event.data)) byDate.set(event.data, []);
    byDate.get(event.data).push(event);
  }

  for (const [dateString, dayEvents] of byDate) {
    const section = makeElement("details", "day-group");
    const date = formatDate(dateString);
    section.open = dayOpenStates.has(dateString)
      ? dayOpenStates.get(dateString)
      : dateString >= localDateKey();
    const heading = makeElement("summary", "section-heading");
    const title = makeElement("h2", "", `${date.weekday}, ${date.full}`);
    heading.append(title, makeElement("p", "", `${dayEvents.length} ${dayEvents.length === 1 ? "ensaio" : "ensaios"}`));
    const list = makeElement("div", "event-list");
    dayEvents.forEach((event) => list.append(addEventCard(event)));
    section.append(heading, list);
    section.addEventListener("toggle", () => dayOpenStates.set(dateString, section.open));
    elements.list.append(section);
  }
}

function renderSchools(filtered) {
  const bySchool = new Map();
  for (const event of filtered) {
    if (!bySchool.has(event.agremiacao)) bySchool.set(event.agremiacao, []);
    bySchool.get(event.agremiacao).push(event);
  }

  const schools = [...bySchool.entries()].sort(([a], [b]) => a.localeCompare(b, "pt-BR"));
  for (const [schoolName, schoolEvents] of schools) {
    const section = makeElement("section", "school-group");
    const heading = makeElement("div", "section-heading");
    heading.append(
      makeElement("h2", "", schoolName),
      makeElement("p", "", `${schoolEvents.length} ${schoolEvents.length === 1 ? "ensaio" : "ensaios"}`),
    );
    const list = makeElement("div", "event-list");
    schoolEvents.forEach((event) => list.append(addSchoolEventCard(event)));
    section.append(heading, list);
    elements.list.append(section);
  }
}

function render() {
  elements.list.replaceChildren();
  const filtered = filteredEvents();
  const dateCount = new Set(filtered.map((event) => event.data)).size;
  elements.count.textContent = activeView === "agenda"
    ? `${filtered.length} ensaios · ${dateCount} ${dateCount === 1 ? "data" : "datas"}`
    : `${new Set(filtered.map((event) => event.agremiacao)).size} escolas · ${filtered.length} ensaios`;

  if (filtered.length === 0) {
    const message = favorites.size === 0 && elements.favorites.matches('[aria-pressed="true"]')
      ? "Você ainda não marcou nenhuma escola como favorita. Toque na estrela de uma escola para adicioná-la."
      : "Nenhum ensaio encontrado. Experimente ajustar a busca ou os filtros.";
    elements.list.append(makeElement("p", "message", message));
    return;
  }

  if (activeView === "agenda") renderAgenda(filtered);
  else renderSchools(filtered);
}

function setupVisitorCounter() {
  const script = document.querySelector("script[data-goatcounter]");
  const renderCounter = () => {
    if (!window.goatcounter || typeof window.goatcounter.visit_count !== "function") return;
    window.goatcounter.visit_count({
      append: ".page-views",
      type: "html",
      no_branding: true,
      attr: {
        width: "48",
        height: "16",
        title: "Visualizações da página",
      },
      style: `
        div { border: 0; background: transparent; color: #777a72; padding: 0; font: 500 9px system-ui; letter-spacing: .08em; }
        #gcvc-for, #gcvc-by { display: none; }
      `,
    });
  };

  if (window.goatcounter && typeof window.goatcounter.visit_count === "function") {
    renderCounter();
  } else {
    script?.addEventListener("load", renderCounter, { once: true });
  }
}

function setView(view) {
  activeView = view;
  elements.viewButtons.forEach((button) => {
    const isActive = button.dataset.view === activeView;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });
  saveView();
  render();
}

async function loadAgenda() {
  try {
    const response = await fetch("data/agenda.json");
    if (!response.ok) throw new Error(`Falha ao carregar agenda: HTTP ${response.status}`);
    const data = await response.json();
    if (!Array.isArray(data)) throw new Error("O arquivo de agenda deve conter uma lista de eventos.");
    events = data.filter((event) => event && event.data && event.hora && event.agremiacao);
    events.sort(compareEvents);
    populateGroups();
    elements.list.setAttribute("aria-busy", "false");
    render();
  } catch (error) {
    console.error("Não foi possível carregar a programação.", error);
    elements.list.setAttribute("aria-busy", "false");
    elements.list.replaceChildren(makeElement("p", "message message--error", "Não foi possível carregar a programação. Verifique sua conexão e tente atualizar a página."));
    elements.count.textContent = "";
  }
}

elements.search.addEventListener("input", render);
elements.group.addEventListener("change", render);
elements.favorites.addEventListener("click", () => {
  const next = elements.favorites.getAttribute("aria-pressed") !== "true";
  elements.favorites.setAttribute("aria-pressed", String(next));
  elements.favorites.querySelector("span").textContent = next ? "★" : "☆";
  render();
});
elements.viewButtons.forEach((button) => button.addEventListener("click", () => setView(button.dataset.view)));
setView(activeView);
setupVisitorCounter();
loadAgenda();