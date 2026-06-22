const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");
const crypto = require("node:crypto");
const { URL } = require("node:url");

const PORT = Number(process.env.PORT || 4173);
// Render must see the server on all interfaces. This also works locally at localhost.
const HOST = process.env.HOST || "0.0.0.0";
const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, "data");
const DATA_FILE = path.join(DATA_DIR, "hangouts.json");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

let mongoCollection = null;

async function initStore() {
  if (!process.env.MONGODB_URI) {
    await ensureLocalStore();
    return "local-json";
  }

  try {
    const { MongoClient } = require("mongodb");
    const client = new MongoClient(process.env.MONGODB_URI);
    await client.connect();
    const db = client.db(process.env.MONGODB_DB || "organizer_autopilot");
    mongoCollection = db.collection("hangouts");
    await mongoCollection.createIndex({ id: 1 }, { unique: true });
    return "mongodb";
  } catch (error) {
    console.warn(`MongoDB unavailable, using local JSON store: ${error.message}`);
    await ensureLocalStore();
    return "local-json";
  }
}

async function ensureLocalStore() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(DATA_FILE);
  } catch {
    await fs.writeFile(DATA_FILE, "{}");
  }
}

async function readLocalData() {
  await ensureLocalStore();
  const raw = await fs.readFile(DATA_FILE, "utf8");
  return raw.trim() ? JSON.parse(raw) : {};
}

async function writeLocalData(data) {
  await ensureLocalStore();
  await fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2));
}

async function getHangout(id) {
  let hangout = null;
  if (mongoCollection) {
    hangout = await mongoCollection.findOne({ id }, { projection: { _id: 0 } });
  } else {
    const data = await readLocalData();
    hangout = data[id] || null;
  }

  return hangout ? normalizeHangoutRecord(hangout) : null;
}

async function saveHangout(hangout) {
  hangout.updatedAt = new Date().toISOString();

  if (mongoCollection) {
    await mongoCollection.updateOne({ id: hangout.id }, { $set: hangout }, { upsert: true });
    return hangout;
  }

  const data = await readLocalData();
  data[hangout.id] = hangout;
  await writeLocalData(data);
  return hangout;
}

function createHangout(options = {}) {
  const now = new Date();
  const kind = options.kind === "outside" ? "outside" : "house";
  const firstPlace = String(options.firstPlace || "").trim().slice(0, 80);
  const hostParticipant = { id: crypto.randomBytes(6).toString("hex"), name: "Host", availability: {} };

  return {
    id: crypto.randomBytes(4).toString("hex"),
    hostToken: crypto.randomBytes(16).toString("hex"),
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    kind,
    title: kind === "outside" ? "Outside hangout" : "Movie night",
    host: kind === "outside" ? "Somewhere fun" : "My place",
    weekStart: normalizeWeekStart(toIsoDate(now)),
    earliest: 14,
    latest: 24,
    minHours: 2,
    participants: [hostParticipant],
    places: firstPlace
      ? [{ id: crypto.randomBytes(5).toString("hex"), name: firstPlace, createdBy: hostParticipant.id, votes: [hostParticipant.id] }]
      : [],
    selectedPlaceId: "",
    selectedOptionId: "",
    messageMode: "poll",
  };
}

function normalizeHangoutRecord(hangout) {
  hangout.kind = hangout.kind === "outside" ? "outside" : "house";
  hangout.participants = Array.isArray(hangout.participants) ? hangout.participants : [];
  hangout.places = Array.isArray(hangout.places) ? hangout.places : [];
  hangout.selectedPlaceId = hangout.selectedPlaceId || "";

  for (const place of hangout.places) {
    place.id = place.id || crypto.randomBytes(5).toString("hex");
    place.name = String(place.name || "Place idea").slice(0, 80);
    place.createdBy = place.createdBy || "";
    place.votes = Array.isArray(place.votes) ? place.votes : [];
  }

  return hangout;
}

function publicHangout(hangout, isHost) {
  const clone = JSON.parse(JSON.stringify(hangout));
  if (!isHost) delete clone.hostToken;
  return clone;
}

function buildLinks(req, hangout, isHost = false) {
  const origin = getOrigin(req);
  const links = { inviteUrl: `${origin}/?hangout=${hangout.id}` };
  if (isHost) links.hostUrl = `${origin}/?hangout=${hangout.id}&host=${hangout.hostToken}`;
  return links;
}

function getOrigin(req) {
  const proto = req.headers["x-forwarded-proto"] || "http";
  return `${proto}://${req.headers.host}`;
}

async function handleApi(req, res, url) {
  const parts = url.pathname.split("/").filter(Boolean);

  if (req.method === "POST" && url.pathname === "/api/hangouts") {
    const body = await readBody(req);
    const hangout = await saveHangout(createHangout(body));
    sendJson(res, { hangout: publicHangout(hangout, true), ...buildLinks(req, hangout, true) }, 201);
    return;
  }

  if (parts[0] !== "api" || parts[1] !== "hangouts" || !parts[2]) {
    sendJson(res, { error: "Not found" }, 404);
    return;
  }

  const id = parts[2];
  const hangout = await getHangout(id);
  if (!hangout) {
    sendJson(res, { error: "Hangout not found" }, 404);
    return;
  }

  const isHost = url.searchParams.get("hostToken") === hangout.hostToken;

  if (req.method === "GET" && parts.length === 3) {
    sendJson(res, { hangout: publicHangout(hangout, isHost), isHost, ...buildLinks(req, hangout, isHost) });
    return;
  }

  if (req.method === "PUT" && parts[3] === "settings") {
    if (!isHost) {
      sendJson(res, { error: "Host token required" }, 403);
      return;
    }

    const body = await readBody(req);
    Object.assign(hangout, pick(body, ["title", "host", "weekStart", "earliest", "latest", "minHours", "selectedOptionId", "selectedPlaceId", "messageMode"]));
    hangout.weekStart = normalizeWeekStart(hangout.weekStart);
    hangout.earliest = clamp(Number(hangout.earliest) || 14, 6, 23);
    hangout.latest = clamp(Number(hangout.latest) || 24, hangout.earliest + 1, 25);
    hangout.minHours = clamp(Number(hangout.minHours) || 2, 1, 6);
    await saveHangout(hangout);
    sendJson(res, { hangout: publicHangout(hangout, true), ...buildLinks(req, hangout, true) });
    return;
  }

  if (req.method === "POST" && parts[3] === "places") {
    const body = await readBody(req);
    const name = String(body.name || "").trim().slice(0, 80);
    const participantId = String(body.participantId || "");

    if (!name) {
      sendJson(res, { error: "Place name required" }, 400);
      return;
    }

    const participant = hangout.participants.find((person) => person.id === participantId);
    const existing = hangout.places.find((place) => place.name.toLowerCase() === name.toLowerCase());
    const place = existing || { id: crypto.randomBytes(5).toString("hex"), name, createdBy: participantId, votes: [] };

    if (!existing) hangout.places.push(place);
    if (participant) voteForPlace(hangout, place.id, participant.id);

    await saveHangout(hangout);
    sendJson(res, { place, hangout: publicHangout(hangout, isHost), ...buildLinks(req, hangout, isHost) }, existing ? 200 : 201);
    return;
  }

  if (req.method === "PUT" && parts[3] === "places" && parts[4] && parts[5] === "vote") {
    const body = await readBody(req);
    const participantId = String(body.participantId || "");
    const participant = hangout.participants.find((person) => person.id === participantId);
    const place = hangout.places.find((item) => item.id === parts[4]);

    if (!participant) {
      sendJson(res, { error: "Participant required" }, 400);
      return;
    }

    if (!place) {
      sendJson(res, { error: "Place not found" }, 404);
      return;
    }

    voteForPlace(hangout, place.id, participant.id);
    await saveHangout(hangout);
    sendJson(res, { place, hangout: publicHangout(hangout, isHost), ...buildLinks(req, hangout, isHost) });
    return;
  }

  if (req.method === "POST" && parts[3] === "participants") {
    const body = await readBody(req);
    const name = String(body.name || "").trim().slice(0, 40);
    if (!name) {
      sendJson(res, { error: "Name required" }, 400);
      return;
    }

    let participant = hangout.participants.find((person) => person.name.toLowerCase() === name.toLowerCase());
    if (!participant) {
      participant = { id: crypto.randomBytes(6).toString("hex"), name, availability: {} };
      hangout.participants.push(participant);
      await saveHangout(hangout);
    }

    sendJson(res, { participant, hangout: publicHangout(hangout, isHost), ...buildLinks(req, hangout, isHost) }, 201);
    return;
  }

  if (req.method === "PUT" && parts[3] === "participants" && parts[4]) {
    const participant = hangout.participants.find((person) => person.id === parts[4]);
    if (!participant) {
      sendJson(res, { error: "Participant not found" }, 404);
      return;
    }

    const body = await readBody(req);
    if (typeof body.name === "string") participant.name = body.name.trim().slice(0, 40) || participant.name;
    if (body.availability && typeof body.availability === "object") participant.availability = body.availability;
    await saveHangout(hangout);
    sendJson(res, { participant, hangout: publicHangout(hangout, isHost), ...buildLinks(req, hangout, isHost) });
    return;
  }

  if (req.method === "DELETE" && parts[3] === "participants" && parts[4]) {
    if (!isHost) {
      sendJson(res, { error: "Host token required" }, 403);
      return;
    }

    hangout.participants = hangout.participants.filter((person) => person.id !== parts[4]);
    await saveHangout(hangout);
    sendJson(res, { hangout: publicHangout(hangout, true), ...buildLinks(req, hangout, true) });
    return;
  }

  sendJson(res, { error: "Not found" }, 404);
}

function voteForPlace(hangout, placeId, participantId) {
  for (const place of hangout.places) {
    place.votes = (place.votes || []).filter((id) => id !== participantId);
    if (place.id === placeId) place.votes.push(participantId);
  }
  hangout.selectedPlaceId = placeId;
}

async function serveStatic(req, res, url) {
  const requestedPath = url.pathname === "/" ? "/index.html" : url.pathname;
  const filePath = path.normalize(path.join(ROOT, requestedPath));

  if (!filePath.startsWith(ROOT)) {
    sendText(res, "Forbidden", 403);
    return;
  }

  try {
    const buffer = await fs.readFile(filePath);
    const ext = path.extname(filePath);
    res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
    res.end(buffer);
  } catch {
    const index = await fs.readFile(path.join(ROOT, "index.html"));
    res.writeHead(200, { "Content-Type": MIME_TYPES[".html"] });
    res.end(index);
  }
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : {};
}

function sendJson(res, data, status = 200) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

function sendText(res, text, status = 200) {
  res.writeHead(status, { "Content-Type": "text/plain; charset=utf-8" });
  res.end(text);
}

function pick(source, keys) {
  const result = {};
  for (const key of keys) {
    if (Object.prototype.hasOwnProperty.call(source, key)) result[key] = source[key];
  }
  return result;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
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

initStore().then((storeName) => {
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, getOrigin(req));
      if (url.pathname.startsWith("/api/")) {
        await handleApi(req, res, url);
      } else {
        await serveStatic(req, res, url);
      }
    } catch (error) {
      console.error(error);
      sendJson(res, { error: "Server error" }, 500);
    }
  });

  server.listen(PORT, HOST, () => {
    console.log(`Organizer Autopilot running at http://${HOST === "0.0.0.0" ? "localhost" : HOST}:${PORT}`);
    console.log(`Storage: ${storeName}`);
  });
});
