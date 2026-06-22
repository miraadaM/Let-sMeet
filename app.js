const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const paintValues = new Set(["free", "busy", "clear"]);

const q = (selector) => document.querySelector(selector);
const qa = (selector) => [...document.querySelectorAll(selector)];

const els = {
  appTitle: q("#appTitle"),
  landingView: q("#landingView"),
  hostView: q("#hostView"),
  guestView: q("#guestView"),
  stepper: q("#stepper"),
  topActions: q("#topActions"),
  createHouseBtn: q("#createHouseBtn"),
  createOutsideBtn: q("#createOutsideBtn"),
  homeBtn: q("#homeBtn"),
  hostSetupSubtitle: q("#hostSetupSubtitle"),
  titleInput: q("#titleInput"),
  hostInput: q("#hostInput"),
  weekStartInput: q("#weekStartInput"),
  availabilityWeekInput: q("#availabilityWeekInput"),
  previousWeekBtn: q("#previousWeekBtn"),
  nextWeekBtn: q("#nextWeekBtn"),
  earliestSelect: q("#earliestSelect"),
  latestSelect: q("#latestSelect"),
  minHoursSelect: q("#minHoursSelect"),
  inviteLinkInput: q("#inviteLinkInput"),
  copyInviteBtn: q("#copyInviteBtn"),
  quickInviteLinkInput: q("#quickInviteLinkInput"),
  quickCopyInviteBtn: q("#quickCopyInviteBtn"),
  friendCount: q("#friendCount"),
  newFriendInput: q("#newFriendInput"),
  addFriendBtn: q("#addFriendBtn"),
  friendList: q("#friendList"),
  friendTabs: q("#friendTabs"),
  hostSetupPlacePanel: q("#hostSetupPlacePanel"),
  hostSetupPlaceInput: q("#hostSetupPlaceInput"),
  hostSetupAddPlaceBtn: q("#hostSetupAddPlaceBtn"),
  activeFriendLabel: q("#activeFriendLabel"),
  paintModeGroup: q("#paintModeGroup"),
  makeFreeBtn: q("#makeFreeBtn"),
  clearWeekBtn: q("#clearWeekBtn"),
  availabilityGrid: q("#availabilityGrid"),
  hostPlacePanel: q("#hostPlacePanel"),
  hostPlaceCount: q("#hostPlaceCount"),
  hostPlaceInput: q("#hostPlaceInput"),
  hostAddPlaceBtn: q("#hostAddPlaceBtn"),
  hostPlacesList: q("#hostPlacesList"),
  resultSummary: q("#resultSummary"),
  planCombo: q("#planCombo"),
  optionsList: q("#optionsList"),
  pollModeBtn: q("#pollModeBtn"),
  finalModeBtn: q("#finalModeBtn"),
  messageOutput: q("#messageOutput"),
  copyMessageBtn: q("#copyMessageBtn"),
  copyTopBtn: q("#copyTopBtn"),
  copyBottomBtn: q("#copyBottomBtn"),
  stepViews: qa("#hostView [data-step]"),
  stepDots: qa("[data-step-jump]"),
  guestTitle: q("#guestTitle"),
  guestSubtitle: q("#guestSubtitle"),
  joinCard: q("#joinCard"),
  guestNameInput: q("#guestNameInput"),
  joinHangoutBtn: q("#joinHangoutBtn"),
  guestPlanner: q("#guestPlanner"),
  guestPaintModeGroup: q("#guestPaintModeGroup"),
  guestMakeFreeBtn: q("#guestMakeFreeBtn"),
  guestClearWeekBtn: q("#guestClearWeekBtn"),
  guestAvailabilityGrid: q("#guestAvailabilityGrid"),
  guestPlacePanel: q("#guestPlacePanel"),
  guestPlaceCount: q("#guestPlaceCount"),
  guestPlaceInput: q("#guestPlaceInput"),
  guestAddPlaceBtn: q("#guestAddPlaceBtn"),
  guestPlacesList: q("#guestPlacesList"),
  guestResultCount: q("#guestResultCount"),
  guestOptionsList: q("#guestOptionsList"),
  toast: q("#toast"),
};

const app = {
  mode: "landing",
  hangout: null,
  isHost: false,
  hostToken: "",
  hostUrl: "",
  inviteUrl: "",
  activeStep: 0,
  activeParticipantId: "",
  guestParticipantId: "",
  hostPaintMode: "free",
  guestPaintMode: "free",
  dragging: false,
  lastPaintedKey: "",
  saveSettingsTimer: null,
  saveAvailabilityTimers: new Map(),
};

init();

function init() {
  fillTimeSelects();
  bindEvents();
  bootFromUrl();
}

function bindEvents() {
  els.createHouseBtn.addEventListener("click", () => createHangout("house"));
  els.createOutsideBtn.addEventListener("click", () => createHangout("outside"));
  els.homeBtn.addEventListener("click", goHome);

  els.titleInput.addEventListener("input", () => updateHostSetting("title", els.titleInput.value));
  els.hostInput.addEventListener("input", () => updateHostSetting("host", els.hostInput.value));
  els.weekStartInput.addEventListener("change", () => updateHostSetting("weekStart", normalizeWeekStart(els.weekStartInput.value)));
  els.availabilityWeekInput.addEventListener("change", () => setHangoutWeek(els.availabilityWeekInput.value));
  els.previousWeekBtn.addEventListener("click", () => shiftHangoutWeek(-7));
  els.nextWeekBtn.addEventListener("click", () => shiftHangoutWeek(7));
  els.earliestSelect.addEventListener("change", () => {
    updateHostSetting("earliest", Number(els.earliestSelect.value));
    if (app.hangout.earliest >= app.hangout.latest) updateHostSetting("latest", app.hangout.earliest + 1, false);
    pruneAvailability();
    scheduleHostSave();
    render();
  });
  els.latestSelect.addEventListener("change", () => {
    updateHostSetting("latest", Number(els.latestSelect.value));
    if (app.hangout.latest <= app.hangout.earliest) updateHostSetting("earliest", app.hangout.latest - 1, false);
    pruneAvailability();
    scheduleHostSave();
    render();
  });
  els.minHoursSelect.addEventListener("change", () => updateHostSetting("minHours", Number(els.minHoursSelect.value)));

  els.copyInviteBtn.addEventListener("click", () => copyText(app.inviteUrl, "Invite link copied"));
  els.quickCopyInviteBtn.addEventListener("click", () => copyText(app.inviteUrl, "Invite link copied"));
  els.copyMessageBtn.addEventListener("click", copyMessage);
  els.copyTopBtn.addEventListener("click", copyMessage);
  els.copyBottomBtn.addEventListener("click", copyMessage);

  els.addFriendBtn.addEventListener("click", addFriend);
  els.newFriendInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      addFriend();
    }
  });

  qa("[data-next-step]").forEach((button) => {
    button.addEventListener("click", () => setStep(app.activeStep + 1));
  });

  qa("[data-prev-step]").forEach((button) => {
    button.addEventListener("click", () => setStep(app.activeStep - 1));
  });

  els.stepDots.forEach((button) => {
    button.addEventListener("click", () => setStep(Number(button.dataset.stepJump)));
  });

  qa("[data-message-mode]").forEach((button) => {
    button.addEventListener("click", () => {
      app.hangout.messageMode = button.dataset.messageMode;
      scheduleHostSave();
      render();
    });
  });

  bindPaintMode(els.paintModeGroup, "hostPaintMode");
  bindPaintMode(els.guestPaintModeGroup, "guestPaintMode");
  bindGrid(els.availabilityGrid, () => getActiveParticipant(), () => app.hostPaintMode);
  bindGrid(els.guestAvailabilityGrid, () => getGuestParticipant(), () => app.guestPaintMode);

  els.makeFreeBtn.addEventListener("click", () => fillParticipantAvailability(getActiveParticipant(), "free"));
  els.clearWeekBtn.addEventListener("click", () => fillParticipantAvailability(getActiveParticipant(), "clear"));
  els.guestMakeFreeBtn.addEventListener("click", () => fillParticipantAvailability(getGuestParticipant(), "free"));
  els.guestClearWeekBtn.addEventListener("click", () => fillParticipantAvailability(getGuestParticipant(), "clear"));
  els.hostSetupAddPlaceBtn.addEventListener("click", () => addPlace(els.hostSetupPlaceInput, getActiveParticipant()));
  els.hostAddPlaceBtn.addEventListener("click", () => addPlace(els.hostPlaceInput, getActiveParticipant()));
  els.guestAddPlaceBtn.addEventListener("click", () => addPlace(els.guestPlaceInput, getGuestParticipant()));

  [els.hostSetupPlaceInput, els.hostPlaceInput, els.guestPlaceInput].forEach((input) => {
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        const participant = input === els.guestPlaceInput ? getGuestParticipant() : getActiveParticipant();
        addPlace(input, participant);
      }
    });
  });

  document.addEventListener("pointerup", () => {
    app.dragging = false;
    app.lastPaintedKey = "";
  });

  els.joinHangoutBtn.addEventListener("click", joinAsGuest);
  els.guestNameInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      joinAsGuest();
    }
  });

  window.addEventListener("popstate", bootFromUrl);
}

async function bootFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const hangoutId = params.get("hangout");
  const hostToken = params.get("host") || "";

  if (!hangoutId) {
    app.mode = "landing";
    app.hangout = null;
    app.hostToken = "";
    app.guestParticipantId = "";
    app.activeStep = 0;
    render();
    return;
  }

  try {
    const data = await api(`/api/hangouts/${hangoutId}${hostToken ? `?hostToken=${encodeURIComponent(hostToken)}` : ""}`);
    app.hangout = normalizeClientHangout(data.hangout);
    app.isHost = Boolean(data.isHost);
    app.hostToken = app.isHost ? hostToken : "";
    app.hostUrl = data.hostUrl || "";
    app.inviteUrl = data.inviteUrl || "";
    app.mode = app.isHost ? "host" : "guest";
    app.activeParticipantId = app.hangout.participants[0]?.id || "";
    app.guestParticipantId = localStorage.getItem(guestStorageKey()) || "";
    if (app.isHost && app.hangout.kind === "outside") app.activeStep = 1;

    if (hostToken && !app.isHost) showToast("Host link is invalid, opening as guest");
    render();
  } catch (error) {
    showToast(error.message);
    app.mode = "landing";
    render();
  }
}

async function createHangout(kind) {
  const button = kind === "outside" ? els.createOutsideBtn : els.createHouseBtn;
  try {
    button.disabled = true;
    const data = await api("/api/hangouts", { method: "POST", body: { kind } });
    app.hangout = normalizeClientHangout(data.hangout);
    app.isHost = true;
    app.hostToken = data.hangout.hostToken;
    app.hostUrl = data.hostUrl;
    app.inviteUrl = data.inviteUrl;
    app.mode = "host";
    app.activeStep = kind === "outside" ? 1 : 0;
    app.activeParticipantId = app.hangout.participants[0]?.id || "";
    updateUrl(data.hostUrl);
    render();
    showToast("Link created");
  } catch (error) {
    showToast(error.message);
  } finally {
    button.disabled = false;
  }
}

function goHome() {
  history.pushState({}, "", "/");
  bootFromUrl();
}

function render() {
  renderRoute();
  if (!app.hangout) return;
  if (app.mode === "host") renderHost();
  if (app.mode === "guest") renderGuest();
}

function renderRoute() {
  const routes = [
    [els.landingView, app.mode === "landing"],
    [els.hostView, app.mode === "host"],
    [els.guestView, app.mode === "guest"],
  ];

  routes.forEach(([view, active]) => {
    view.hidden = !active;
    view.classList.toggle("active", active);
  });

  const showHostChrome = app.mode === "host";
  els.appTitle.textContent = app.hangout
    ? `${isOutside() ? "Outside" : "House"} Hangout Planner`
    : "Meet Planner";
  els.stepper.hidden = !showHostChrome;
  els.topActions.hidden = !showHostChrome;
  els.copyTopBtn.hidden = !showHostChrome || app.activeStep !== 2;
}

function renderHost() {
  renderKindSurfaces();
  syncHostForm();
  renderStep();
  renderFriends();
  renderPaintMode(els.paintModeGroup, app.hostPaintMode);
  renderGrid(els.availabilityGrid, getActiveParticipant());
  renderPlaces(els.hostPlacesList, getActiveParticipant(), els.hostPlaceCount);
  renderResults(els.optionsList, { selectable: true });
  renderPlanCombo();
  renderMessageMode();
}

function renderGuest() {
  const participant = getGuestParticipant();
  els.guestTitle.textContent = app.hangout.title || "You're invited";
  els.guestSubtitle.textContent = isOutside()
    ? "Add your availability, suggest places, and vote for the best one."
    : app.hangout.host
    ? `House hangout at ${app.hangout.host}. Add your availability.`
    : "Add your availability. That's it.";
  els.joinCard.hidden = Boolean(participant);
  els.guestPlanner.hidden = !participant;
  renderKindSurfaces();

  if (participant) {
    renderPaintMode(els.guestPaintModeGroup, app.guestPaintMode);
    renderGrid(els.guestAvailabilityGrid, participant);
    renderPlaces(els.guestPlacesList, participant, els.guestPlaceCount);
    const options = renderResults(els.guestOptionsList, { selectable: false, compact: true });
    els.guestResultCount.textContent = String(options.length);
  }
}

function syncHostForm() {
  els.titleInput.value = app.hangout.title || "";
  els.hostInput.value = app.hangout.host || "";
  els.weekStartInput.value = app.hangout.weekStart || normalizeWeekStart(toIsoDate(new Date()));
  els.availabilityWeekInput.value = app.hangout.weekStart || normalizeWeekStart(toIsoDate(new Date()));
  els.earliestSelect.value = String(app.hangout.earliest);
  els.latestSelect.value = String(app.hangout.latest);
  els.minHoursSelect.value = String(app.hangout.minHours);
  els.inviteLinkInput.value = app.inviteUrl || "";
  els.quickInviteLinkInput.value = app.inviteUrl || "";
}

function setHangoutWeek(value) {
  if (!app.hangout) return;
  app.hangout.weekStart = normalizeWeekStart(value);
  pruneAvailability();
  scheduleHostSave();
  render();
  showToast(`Week set to ${formatWeekStart(app.hangout.weekStart)}`);
}

function shiftHangoutWeek(days) {
  const date = dateFromIso(app.hangout?.weekStart || normalizeWeekStart(toIsoDate(new Date())));
  date.setDate(date.getDate() + days);
  setHangoutWeek(toIsoDate(date));
}

function renderKindSurfaces() {
  const outside = isOutside();
  qa(".outside-only").forEach((node) => {
    node.hidden = !outside;
  });

  els.hostSetupSubtitle.textContent = outside
    ? "Outside mode starts with the shared link. Friends can add time and vote for places."
    : "Set the vibe, create the invite, then let friends add their time.";
}

function renderStep() {
  app.activeStep = Math.max(0, Math.min(2, Number(app.activeStep) || 0));

  els.stepViews.forEach((view) => {
    const isActive = Number(view.dataset.step) === app.activeStep;
    view.hidden = !isActive;
    view.classList.toggle("active", isActive);
  });

  els.stepDots.forEach((button) => {
    const step = Number(button.dataset.stepJump);
    button.classList.toggle("active", step === app.activeStep);
    button.classList.toggle("done", step < app.activeStep);
  });

  els.copyTopBtn.hidden = app.activeStep !== 2;
}

function setStep(nextStep) {
  app.activeStep = Math.max(0, Math.min(2, Number(nextStep) || 0));
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderFriends() {
  els.friendCount.textContent = String(app.hangout.participants.length);
  const active = getActiveParticipant();
  els.activeFriendLabel.textContent = active ? `Editing ${active.name}` : "Add a friend or share the invite link";

  els.friendList.innerHTML = "";
  els.friendTabs.innerHTML = "";

  if (!app.hangout.participants.length) {
    els.friendList.innerHTML = `<div class="empty-state">No friends yet. Add yourself or copy the invite link.</div>`;
    return;
  }

  for (const participant of app.hangout.participants) {
    const row = document.createElement("div");
    row.className = `friend-row${participant.id === app.activeParticipantId ? " active" : ""}`;

    const name = document.createElement("button");
    name.className = "friend-name ghostless";
    name.type = "button";
    name.textContent = participant.name;
    name.addEventListener("click", () => {
      app.activeParticipantId = participant.id;
      render();
    });

    const meta = document.createElement("span");
    meta.className = "friend-meta";
    meta.textContent = `${availabilityPercent(participant)}%`;

    const remove = document.createElement("button");
    remove.className = "icon-button";
    remove.type = "button";
    remove.title = `Remove ${participant.name}`;
    remove.setAttribute("aria-label", `Remove ${participant.name}`);
    remove.textContent = "×";
    remove.disabled = app.hangout.participants.length === 1;
    remove.addEventListener("click", () => removeFriend(participant.id));

    row.append(name, meta, remove);
    els.friendList.appendChild(row);

    const tab = document.createElement("button");
    tab.className = `tab-button${participant.id === app.activeParticipantId ? " active" : ""}`;
    tab.type = "button";
    tab.textContent = participant.name;
    tab.addEventListener("click", () => {
      app.activeParticipantId = participant.id;
      render();
    });
    els.friendTabs.appendChild(tab);
  }
}

function renderPaintMode(group, mode) {
  group.querySelectorAll("[data-mode]").forEach((button) => {
    button.classList.toggle("active", button.dataset.mode === mode);
  });
}

function renderGrid(container, participant) {
  const hours = getHours();
  const weekDates = getWeekDates();
  container.innerHTML = "";

  if (!participant) {
    container.innerHTML = `<div class="empty-state grid-empty">Add or join as a friend to fill availability.</div>`;
    return;
  }

  const corner = document.createElement("div");
  corner.className = "grid-corner";
  container.appendChild(corner);

  weekDates.forEach((date, index) => {
    const head = document.createElement("div");
    head.className = "day-head";
    head.innerHTML = `<span class="day-name">${DAY_NAMES[index]}</span><span class="day-date">${formatShortDate(date)}</span>`;
    container.appendChild(head);
  });

  for (const hour of hours) {
    const label = document.createElement("div");
    label.className = "hour-label";
    label.textContent = formatHour(hour);
    container.appendChild(label);

    for (const day of range(0, 7)) {
      const key = slotKey(day, hour);
      const value = participant.availability[key] || "unknown";
      const slot = document.createElement("button");
      slot.type = "button";
      slot.className = `slot ${value}`;
      slot.dataset.day = String(day);
      slot.dataset.hour = String(hour);
      slot.setAttribute("aria-label", `${participant.name}, ${DAY_NAMES[day]} ${formatHour(hour)}, ${value}`);
      container.appendChild(slot);
    }
  }
}

function renderResults(container, options = {}) {
  const ranked = computeOptions();
  const completeCount = ranked.filter((option) => option.kind === "complete").length;

  if (container === els.optionsList) {
    els.resultSummary.textContent = completeCount
      ? `${completeCount} all-free ${completeCount === 1 ? "slot" : "slots"}`
      : "Best near-matches";
  }

  if (!app.hangout.selectedOptionId || !ranked.some((option) => option.id === app.hangout.selectedOptionId)) {
    app.hangout.selectedOptionId = ranked[0]?.id || "";
  }

  container.innerHTML = "";
  if (!ranked.length) {
    container.innerHTML = `<div class="empty-state">Once friends add availability, best times show up here.</div>`;
    return ranked;
  }

  for (const [index, option] of ranked.entries()) {
    const card = document.createElement("article");
    card.className = `option-card${option.id === app.hangout.selectedOptionId ? " selected" : ""}`;

    const badgeClass = option.kind === "complete" ? "status-badge" : "status-badge near";
    const badgeLabel = option.kind === "complete" ? "Everyone" : `${option.freePeople.length}/${app.hangout.participants.length}`;
    const meta = option.kind === "complete"
      ? `${option.duration} ${option.duration === 1 ? "hour" : "hours"}`
      : `Missing ${option.unavailablePeople.map(escapeHtml).join(", ")}`;

    const coverage = app.hangout.participants
      .map((person) => `<span class="${option.freePeople.includes(person.name) ? "on" : ""}" title="${escapeHtml(person.name)}"></span>`)
      .join("");

    card.innerHTML = `
      <div class="option-top">
        <div>
          <p class="option-title">${index + 1}. ${escapeHtml(formatSlot(option))}</p>
          <p class="option-meta">${meta}</p>
        </div>
        <span class="${badgeClass}">${escapeHtml(badgeLabel)}</span>
      </div>
      <div class="coverage" style="--people-count: ${app.hangout.participants.length}">${coverage}</div>
      <div class="option-actions">
        <span class="option-meta">${option.reason}</span>
        ${options.selectable ? `<button class="ghost-button" data-option-id="${option.id}" type="button">${option.id === app.hangout.selectedOptionId ? "Selected" : "Choose"}</button>` : ""}
      </div>
    `;

    if (options.compact) card.classList.add("compact-card");

    const chooseButton = card.querySelector("[data-option-id]");
    if (chooseButton) {
      chooseButton.addEventListener("click", () => {
        app.hangout.selectedOptionId = option.id;
        scheduleHostSave();
        render();
        showToast("Option selected");
      });
    }

    container.appendChild(card);
  }

  return ranked;
}

function renderPlaces(container, participant, countEl) {
  const places = getRankedPlaces();
  countEl.textContent = String(places.length);
  container.innerHTML = "";

  if (!isOutside()) return;

  if (!places.length) {
    container.innerHTML = `<div class="empty-state">No place ideas yet. Add one like "sushi", "park", or "cafe near campus".</div>`;
    return;
  }

  for (const [index, place] of places.entries()) {
    const voted = Boolean(participant && place.votes.includes(participant.id));
    const card = document.createElement("article");
    card.className = `place-card${index === 0 ? " selected" : ""}${voted ? " voted" : ""}`;
    card.innerHTML = `
      <div>
        <p class="place-title">${escapeHtml(place.name)}</p>
        <p class="option-meta">${place.votes.length} ${place.votes.length === 1 ? "vote" : "votes"}</p>
      </div>
      <button class="ghost-button" type="button">${voted ? "Voted" : "Vote"}</button>
    `;

    const button = card.querySelector("button");
    button.disabled = !participant;
    button.addEventListener("click", () => votePlace(place.id, participant));
    container.appendChild(card);
  }
}

async function addPlace(input, participant) {
  const name = input.value.trim();
  if (!name || !participant || !app.hangout) return;

  try {
    const hostQuery = app.isHost ? `?hostToken=${encodeURIComponent(app.hostToken)}` : "";
    const data = await api(`/api/hangouts/${app.hangout.id}/places${hostQuery}`, {
      method: "POST",
      body: { name, participantId: participant.id },
    });
    app.hangout = normalizeClientHangout(data.hangout);
    input.value = "";
    render();
    showToast("Place added");
  } catch (error) {
    showToast(error.message);
  }
}

async function votePlace(placeId, participant) {
  if (!participant || !app.hangout) return;

  try {
    const hostQuery = app.isHost ? `?hostToken=${encodeURIComponent(app.hostToken)}` : "";
    const data = await api(`/api/hangouts/${app.hangout.id}/places/${placeId}/vote${hostQuery}`, {
      method: "PUT",
      body: { participantId: participant.id },
    });
    app.hangout = normalizeClientHangout(data.hangout);
    render();
    showToast("Vote saved");
  } catch (error) {
    showToast(error.message);
  }
}

function renderPlanCombo() {
  if (!isOutside()) {
    els.planCombo.innerHTML = "";
    return;
  }

  const bestTime = computeOptions()[0];
  const bestPlace = getTopPlace();
  const timeText = bestTime ? formatSlot(bestTime) : "Waiting for availability";
  const placeText = bestPlace ? bestPlace.name : "Waiting for place votes";
  const voteText = bestPlace ? `${bestPlace.votes.length} ${bestPlace.votes.length === 1 ? "vote" : "votes"}` : "No votes yet";

  els.planCombo.innerHTML = `
    <div>
      <span class="preview-number">Best time</span>
      <strong>${escapeHtml(timeText)}</strong>
    </div>
    <div>
      <span class="preview-number">Winning place</span>
      <strong>${escapeHtml(placeText)}</strong>
      <p>${escapeHtml(voteText)}</p>
    </div>
  `;
}

function renderMessageMode() {
  els.pollModeBtn.classList.toggle("active", app.hangout.messageMode === "poll");
  els.finalModeBtn.classList.toggle("active", app.hangout.messageMode === "final");
  els.messageOutput.value = buildMessage();
}

function bindPaintMode(group, key) {
  group.addEventListener("click", (event) => {
    const button = event.target.closest("[data-mode]");
    if (!button || !paintValues.has(button.dataset.mode)) return;
    app[key] = button.dataset.mode;
    render();
  });
}

function bindGrid(container, getParticipant, getPaintMode) {
  container.addEventListener("pointerdown", (event) => {
    const slot = event.target.closest(".slot");
    if (!slot) return;
    app.dragging = true;
    paintSlot(slot, getParticipant(), getPaintMode());
  });

  container.addEventListener("pointermove", (event) => {
    if (!app.dragging) return;
    const slot = event.target.closest(".slot");
    if (!slot) return;
    paintSlot(slot, getParticipant(), getPaintMode());
  });
}

function paintSlot(slot, participant, paintMode) {
  if (!participant) return;
  const key = `${slot.dataset.day}-${slot.dataset.hour}`;
  if (key === app.lastPaintedKey) return;
  app.lastPaintedKey = key;

  if (paintMode === "clear") {
    delete participant.availability[key];
  } else {
    participant.availability[key] = paintMode;
  }

  scheduleAvailabilitySave(participant);
  render();
}

function fillParticipantAvailability(participant, value) {
  if (!participant) return;

  if (value === "clear") {
    participant.availability = {};
  } else {
    for (const day of range(0, 7)) {
      for (const hour of getHours()) {
        participant.availability[slotKey(day, hour)] = value;
      }
    }
  }

  scheduleAvailabilitySave(participant);
  render();
  showToast(value === "clear" ? "Week cleared" : "Week marked free");
}

async function addFriend() {
  const name = els.newFriendInput.value.trim();
  if (!name || !app.hangout) return;

  try {
    const data = await api(`/api/hangouts/${app.hangout.id}/participants?hostToken=${encodeURIComponent(app.hostToken)}`, {
      method: "POST",
      body: { name },
    });
    app.hangout = normalizeClientHangout(data.hangout);
    app.activeParticipantId = data.participant.id;
    els.newFriendInput.value = "";
    render();
    showToast(`${data.participant.name} added`);
  } catch (error) {
    showToast(error.message);
  }
}

async function removeFriend(id) {
  if (!app.hangout || app.hangout.participants.length === 1) return;

  try {
    const data = await api(`/api/hangouts/${app.hangout.id}/participants/${id}?hostToken=${encodeURIComponent(app.hostToken)}`, {
      method: "DELETE",
    });
    app.hangout = normalizeClientHangout(data.hangout);
    app.activeParticipantId = app.hangout.participants[0]?.id || "";
    render();
    showToast("Friend removed");
  } catch (error) {
    showToast(error.message);
  }
}

async function joinAsGuest() {
  const name = els.guestNameInput.value.trim();
  if (!name) {
    showToast("Type your name first");
    return;
  }

  try {
    const data = await api(`/api/hangouts/${app.hangout.id}/participants`, {
      method: "POST",
      body: { name },
    });
    app.hangout = normalizeClientHangout(data.hangout);
    app.inviteUrl = data.inviteUrl;
    app.guestParticipantId = data.participant.id;
    localStorage.setItem(guestStorageKey(), app.guestParticipantId);
    render();
    showToast("You're in");
  } catch (error) {
    showToast(error.message);
  }
}

function updateHostSetting(key, value, shouldRender = true) {
  if (!app.hangout) return;
  app.hangout[key] = value;
  scheduleHostSave();
  if (shouldRender) render();
}

function scheduleHostSave() {
  if (!app.isHost || !app.hangout) return;
  clearTimeout(app.saveSettingsTimer);
  app.saveSettingsTimer = setTimeout(saveHostSettings, 320);
}

async function saveHostSettings() {
  try {
    const body = pick(app.hangout, ["title", "host", "weekStart", "earliest", "latest", "minHours", "selectedOptionId", "selectedPlaceId", "messageMode"]);
    const data = await api(`/api/hangouts/${app.hangout.id}/settings?hostToken=${encodeURIComponent(app.hostToken)}`, {
      method: "PUT",
      body,
    });
    app.hangout = normalizeClientHangout(data.hangout);
    app.hostUrl = data.hostUrl;
    app.inviteUrl = data.inviteUrl;
    render();
  } catch (error) {
    showToast(error.message);
  }
}

function scheduleAvailabilitySave(participant) {
  clearTimeout(app.saveAvailabilityTimers.get(participant.id));
  app.saveAvailabilityTimers.set(participant.id, setTimeout(() => saveParticipant(participant), 260));
}

async function saveParticipant(participant) {
  try {
    const hostQuery = app.isHost ? `?hostToken=${encodeURIComponent(app.hostToken)}` : "";
    const data = await api(`/api/hangouts/${app.hangout.id}/participants/${participant.id}${hostQuery}`, {
      method: "PUT",
      body: { availability: participant.availability, name: participant.name },
    });
    app.hangout = normalizeClientHangout(data.hangout);
    if (app.isHost) app.hostUrl = data.hostUrl;
    app.inviteUrl = data.inviteUrl;
    render();
  } catch (error) {
    showToast(error.message);
  }
}

function computeOptions() {
  if (!app.hangout?.participants?.length) return [];
  const complete = computeCompleteOptions();
  const near = computeNearMatches(complete);
  return [...complete, ...near].sort((a, b) => b.score - a.score).slice(0, 3);
}

function computeCompleteOptions() {
  const options = [];
  const hours = getHours();

  for (const day of range(0, 7)) {
    let runStart = null;

    for (let index = 0; index <= hours.length; index += 1) {
      const hour = hours[index];
      const allFree = hour !== undefined && app.hangout.participants.every((person) => person.availability[slotKey(day, hour)] === "free");

      if (allFree && runStart === null) runStart = hour;

      if ((!allFree || hour === undefined) && runStart !== null) {
        const previousHour = hours[index - 1];
        const end = previousHour + 1;
        const duration = end - runStart;

        if (duration >= app.hangout.minHours) {
          options.push(makeOption({
            day,
            start: runStart,
            end,
            kind: "complete",
            freePeople: app.hangout.participants.map((person) => person.name),
            unavailablePeople: [],
            duration,
          }));
        }

        runStart = null;
      }
    }
  }

  return options;
}

function computeNearMatches(completeOptions) {
  const options = [];
  const hours = getHours();
  const minHours = Math.min(app.hangout.minHours, hours.length);
  const completeKeys = new Set(completeOptions.map((option) => `${option.day}-${option.start}-${option.end}`));

  for (const day of range(0, 7)) {
    for (let index = 0; index <= hours.length - minHours; index += 1) {
      const start = hours[index];
      const end = start + minHours;
      if (completeKeys.has(`${day}-${start}-${end}`)) continue;

      const freePeople = app.hangout.participants
        .filter((person) => range(start, end).every((hour) => person.availability[slotKey(day, hour)] === "free"))
        .map((person) => person.name);

      if (!freePeople.length || freePeople.length === app.hangout.participants.length) continue;

      const unavailablePeople = app.hangout.participants
        .map((person) => person.name)
        .filter((name) => !freePeople.includes(name));

      options.push(makeOption({
        day,
        start,
        end,
        kind: "near",
        freePeople,
        unavailablePeople,
        duration: minHours,
      }));
    }
  }

  return options;
}

function makeOption(option) {
  const weekendBonus = option.day >= 5 ? 22 : 0;
  const eveningBonus = option.start >= 18 ? 28 : option.start >= 15 ? 14 : 0;
  const attendanceScore = option.freePeople.length * 90;
  const durationScore = option.duration * 35;
  const completeBonus = option.kind === "complete" ? 120 : 0;
  const score = attendanceScore + durationScore + completeBonus + weekendBonus + eveningBonus;

  return {
    ...option,
    id: `${option.kind}-${option.day}-${option.start}-${option.end}`,
    score,
    reason: option.kind === "complete" ? "Cleanest plan" : "Best fallback",
  };
}

function buildMessage() {
  const options = computeOptions();
  const selected = options.find((option) => option.id === app.hangout.selectedOptionId) || options[0];
  const title = app.hangout.title.trim() || (isOutside() ? "Outside hangout" : "House hangout");
  const host = app.hangout.host.trim();
  const topPlace = getTopPlace();
  const placeLine = isOutside()
    ? `place: ${topPlace ? topPlace.name : "TBD"}`
    : host
    ? `at ${host}`
    : "";

  if (!options.length) {
    return `${title}\n${placeLine}\n\nSend this after friends add availability.`;
  }

  if (app.hangout.messageMode === "final") {
    return [
      "Plan locked:",
      `${title} ${placeLine}`.trim(),
      formatSlot(selected),
      selected.kind === "complete" ? "Everyone is free." : `Works for ${selected.freePeople.join(", ")}.`,
      "See you there.",
    ].filter(Boolean).join("\n");
  }

  return [
    `${title} ${placeLine}`.trim(),
    isOutside() ? "Vote for the best outside plan:" : "Vote for the best house hangout time:",
    ...options.map((option, index) => `${index + 1}. ${formatSlot(option)} ${option.kind === "complete" ? "(everyone free)" : `(${option.freePeople.length}/${app.hangout.participants.length} free)`}`),
  ].filter(Boolean).join("\n");
}

function getRankedPlaces() {
  return [...(app.hangout?.places || [])].sort((a, b) => {
    const voteDiff = (b.votes?.length || 0) - (a.votes?.length || 0);
    if (voteDiff) return voteDiff;
    return a.name.localeCompare(b.name);
  });
}

function getTopPlace() {
  const ranked = getRankedPlaces();
  return ranked[0] || null;
}

function isOutside() {
  return app.hangout?.kind === "outside";
}

function normalizeClientHangout(hangout) {
  const normalized = hangout || {};
  normalized.kind = normalized.kind === "outside" ? "outside" : "house";
  normalized.participants = Array.isArray(normalized.participants) ? normalized.participants : [];
  normalized.places = Array.isArray(normalized.places) ? normalized.places : [];
  normalized.selectedPlaceId = normalized.selectedPlaceId || "";

  for (const place of normalized.places) {
    place.votes = Array.isArray(place.votes) ? place.votes : [];
  }

  return normalized;
}

function getActiveParticipant() {
  const participant = app.hangout?.participants.find((person) => person.id === app.activeParticipantId);
  return participant || app.hangout?.participants[0] || null;
}

function getGuestParticipant() {
  return app.hangout?.participants.find((person) => person.id === app.guestParticipantId) || null;
}

function getHours() {
  return range(Number(app.hangout?.earliest || 14), Number(app.hangout?.latest || 24));
}

function getWeekDates() {
  const start = dateFromIso(app.hangout?.weekStart || normalizeWeekStart(toIsoDate(new Date())));
  return range(0, 7).map((offset) => {
    const date = new Date(start);
    date.setDate(start.getDate() + offset);
    return date;
  });
}

function pruneAvailability() {
  for (const person of app.hangout.participants) {
    for (const key of Object.keys(person.availability)) {
      if (!isVisibleSlotKey(key)) delete person.availability[key];
    }
  }
}

function isVisibleSlotKey(key) {
  const [day, hour] = key.split("-").map(Number);
  return day >= 0 && day < 7 && getHours().includes(hour);
}

function availabilityPercent(participant) {
  const slots = getHours().length * 7;
  if (!slots) return 0;
  const free = Object.entries(participant.availability)
    .filter(([key, value]) => isVisibleSlotKey(key) && value === "free")
    .length;
  return Math.round((free / slots) * 100);
}

function fillTimeSelects() {
  for (const hour of range(6, 25)) {
    const earliestOption = document.createElement("option");
    earliestOption.value = hour;
    earliestOption.textContent = formatHour(hour);
    els.earliestSelect.appendChild(earliestOption);

    if (hour > 6) {
      const latestOption = document.createElement("option");
      latestOption.value = hour;
      latestOption.textContent = formatHour(hour);
      els.latestSelect.appendChild(latestOption);
    }
  }

  for (const hours of range(1, 7)) {
    const option = document.createElement("option");
    option.value = hours;
    option.textContent = `${hours} ${hours === 1 ? "hour" : "hours"}`;
    els.minHoursSelect.appendChild(option);
  }
}

async function api(path, options = {}) {
  if (window.location.protocol === "file:") {
    throw new Error("Run the app through the local server to create share links");
  }

  const response = await fetch(path, {
    method: options.method || "GET",
    headers: { "Content-Type": "application/json" },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Something went wrong");
  return data;
}

function copyMessage() {
  copyText(els.messageOutput.value, "Message copied");
}

async function copyText(text, message) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const temp = document.createElement("textarea");
    temp.value = text;
    document.body.appendChild(temp);
    temp.select();
    document.execCommand("copy");
    temp.remove();
  }
  showToast(message);
}

function updateUrl(url) {
  const next = new URL(url);
  history.pushState({}, "", `${next.pathname}${next.search}`);
}

function guestStorageKey() {
  return `organizer-autopilot-guest-${app.hangout?.id || "none"}`;
}

function formatSlot(option) {
  const date = getWeekDates()[option.day];
  const day = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" }).format(date);
  return `${day}, ${formatHour(option.start)}-${formatHour(option.end)}`;
}

function formatWeekStart(value) {
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(dateFromIso(value));
}

function formatShortDate(date) {
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(date);
}

function formatHour(hour) {
  const normalized = ((hour % 24) + 24) % 24;
  const suffix = normalized >= 12 ? "PM" : "AM";
  const twelve = normalized % 12 || 12;
  return `${twelve}:00 ${suffix}`;
}

function normalizeWeekStart(value) {
  const date = value ? dateFromIso(value) : new Date();
  const day = date.getDay();
  const offset = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + offset);
  return toIsoDate(date);
}

function dateFromIso(value) {
  const [year, month, day] = String(value).split("-").map(Number);
  return new Date(year || 2026, (month || 1) - 1, day || 1, 12, 0, 0);
}

function toIsoDate(date) {
  const safe = new Date(date);
  safe.setHours(12, 0, 0, 0);
  return `${safe.getFullYear()}-${String(safe.getMonth() + 1).padStart(2, "0")}-${String(safe.getDate()).padStart(2, "0")}`;
}

function slotKey(day, hour) {
  return `${day}-${hour}`;
}

function range(start, end) {
  return Array.from({ length: Math.max(0, end - start) }, (_, index) => start + index);
}

function pick(source, keys) {
  const result = {};
  for (const key of keys) result[key] = source[key];
  return result;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add("show");
  clearTimeout(showToast.timeout);
  showToast.timeout = setTimeout(() => els.toast.classList.remove("show"), 2000);
}
