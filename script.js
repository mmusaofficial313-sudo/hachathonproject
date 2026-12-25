/* Mehfooz Safety App - JavaScript */
"use strict";

const $ = id => document.getElementById(id);

const DEFAULT_CENTER = [24.8607, 67.0011];

let currentLocation = null;
let currentMarker = null;
let pendingHazard = false;
let pendingHazardType = "";

let helpMarkers = L.layerGroup();
let hazardMarkers = L.layerGroup();
let helpPlaces = [];
let toastTimer;

// ================= MAP =================

const map = L.map("map", {
  scrollWheelZoom: true
}).setView(DEFAULT_CENTER, 11);

L.tileLayer(
  "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
  {
    maxZoom: 19,
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }
).addTo(map);

helpMarkers.addTo(map);
hazardMarkers.addTo(map);

// ================= NOTIFICATION =================

function showToast(message) {
  const node = $("toast");
  node.textContent = message;
  node.classList.add("show");

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    node.classList.remove("show");
  }, 3200);
}

// ================= LIVE CLOCK =================

function updateClock() {
  const now = new Date();

  const time = new Intl.DateTimeFormat("en-PK", {
    timeZone: "Asia/Karachi",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true
  }).format(now);

  const shortTime = new Intl.DateTimeFormat("en-PK", {
    timeZone: "Asia/Karachi",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true
  }).format(now);

  $("clock").textContent = time;
  $("miniClock").textContent = shortTime;

  $("date").textContent =
    new Intl.DateTimeFormat("en-PK", {
      timeZone: "Asia/Karachi",
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric"
    }).format(now);
}

updateClock();
setInterval(updateClock, 1000);

// ================= GPS LOCATION =================

function getPosition() {
  return new Promise((resolve, reject) => {

    if (!navigator.geolocation) {
      return reject(
        new Error("GPS is not supported by your browser.")
      );
    }

    navigator.geolocation.getCurrentPosition(
      pos => resolve({
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracy: pos.coords.accuracy
      }),

      err => reject(
        new Error(
          err.code === 1
            ? "Location permission denied."
            : "Unable to get GPS location."
        )
      ),

      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 10000
      }
    );
  });
}

async function locateMe() {

  $("gpsStatusText").textContent = "Locating...";

  try {

    const pos = await getPosition();

    currentLocation = [pos.lat, pos.lng];

    if (currentMarker) {
      map.removeLayer(currentMarker);
    }

    currentMarker = L.circleMarker(
      currentLocation,
      {
        radius: 9,
        color: "#fff",
        weight: 3,
        fillColor: "#4169f5",
        fillOpacity: 1
      }
    ).addTo(map);

    currentMarker.bindPopup(
      "<b>Your current location</b><br>GPS location detected."
    );

    map.setView(currentLocation, 16);

    $("gpsStatusText").textContent = "Location ready";

    $("locationSummary").textContent =
      pos.lat.toFixed(4) + ", " + pos.lng.toFixed(4);

    $("mapMessage").textContent =
      "Your current location is shown on the map.";

    $("gpsRefreshBtn").classList.add("gps-ready");

    showToast("Location updated successfully.");

    return currentLocation;

  } catch (error) {

    $("gpsStatusText").textContent = "Get location";

    showToast(
      error.message +
      " GPS works best on HTTPS or localhost."
    );

    throw error;
  }
}

// ================= LOCAL STORAGE =================

function safeRead(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value ?? fallback;
  } catch {
    return fallback;
  }
}

let contacts = safeRead("mehfooz_contacts_v2", []);
let hazards = safeRead("mehfooz_hazards_v2", []);

function saveData() {

  try {

    localStorage.setItem(
      "mehfooz_contacts_v2",
      JSON.stringify(contacts)
    );

    localStorage.setItem(
      "mehfooz_hazards_v2",
      JSON.stringify(hazards)
    );

  } catch {

    showToast("Unable to save data.");

  }
}

function cleanPhone(phone) {
  return phone.replace(/[^\d+]/g, "");
}

// ================= TRUSTED CONTACTS =================

function renderContacts() {

  const list = $("contactsList");

  $("contactCount").textContent = contacts.length;

  if (!contacts.length) {

    list.innerHTML =
      '<div class="empty-state">No trusted contacts added yet.</div>';

    return;
  }

  list.innerHTML = "";

  contacts.forEach((contact, index) => {

    const row = document.createElement("div");
    row.className = "contact-row";

    const info = document.createElement("div");

    const name = document.createElement("b");
    const phone = document.createElement("small");

    name.textContent = contact.name;
    phone.textContent = contact.phone;

    info.append(name, phone);

    const remove = document.createElement("button");

    remove.className = "delete-contact";
    remove.type = "button";
    remove.textContent = "Remove";

    remove.addEventListener("click", () => {

      contacts.splice(index, 1);

      saveData();
      renderContacts();

      showToast("Contact removed.");

    });

    row.append(info, remove);
    list.append(row);

  });
}

renderContacts();

$("contactForm").addEventListener("submit", event => {

  event.preventDefault();

  const name = $("contactName").value.trim();

  const phone = cleanPhone(
    $("contactPhone").value.trim()
  );

  if (
    !name ||
    phone.replace(/\D/g, "").length < 7
  ) {
    return showToast("Enter a valid name and phone number.");
  }

  if (
    contacts.some(c => cleanPhone(c.phone) === phone)
  ) {
    return showToast("Contact already exists.");
  }

  contacts.push({
    name,
    phone
  });

  saveData();
  renderContacts();

  event.target.reset();

  showToast("Trusted contact saved.");
});

// ================= MODALS =================

function openModal(id) {

  $(id).classList.add("open");

  $(id).setAttribute("aria-hidden", "false");

}

function closeModal(id) {

  $(id).classList.remove("open");

  $(id).setAttribute("aria-hidden", "true");

}

document.querySelectorAll("[data-close]").forEach(btn => {

  btn.addEventListener("click", () => {
    closeModal(btn.dataset.close);
  });

});

document.querySelectorAll(".modal-backdrop").forEach(backdrop => {

  backdrop.addEventListener("click", event => {

    if (event.target === backdrop) {
      closeModal(backdrop.id);
    }

  });

});

// ================= SOS SYSTEM =================

function makeSosMessage() {

  const coords = currentLocation
    ? `https://www.google.com/maps?q=${currentLocation[0]},${currentLocation[1]}`
    : "GPS location unavailable. Please call me.";

  return `EMERGENCY: I need help.

My location:
${coords}

Sent using Mehfooz Safety App.`;
}

async function prepareSos() {

  if (!currentLocation) {

    try {
      await locateMe();
    } catch {
      // Continue without GPS if permission is unavailable.
    }

  }

  $("sosMessage").value = makeSosMessage();

  const links = $("sosShareLinks");

  links.innerHTML = "";

  const sms = document.createElement("a");

  sms.className = "share-link sms";

  sms.href =
    "sms:?&body=" +
    encodeURIComponent($("sosMessage").value);

  sms.textContent = "Share by SMS";

  links.append(sms);

  if (contacts.length) {

    contacts.forEach(contact => {

      const wa = document.createElement("a");

      wa.className = "share-link";

      wa.target = "_blank";
      wa.rel = "noopener noreferrer";

      wa.href =
        "https://wa.me/" +
        cleanPhone(contact.phone).replace(/\D/g, "") +
        "?text=" +
        encodeURIComponent($("sosMessage").value);

      wa.textContent = "WhatsApp to " + contact.name;

      links.append(wa);

    });

  } else {

    const note = document.createElement("p");

    note.textContent =
      "Add a trusted contact for WhatsApp sharing.";

    links.append(note);

  }

  openModal("sosModal");
}

["heroSosBtn", "quickSos"].forEach(id => {

  $(id).addEventListener("click", prepareSos);

});

$("copySosBtn").addEventListener("click", async () => {

  try {

    await navigator.clipboard.writeText(
      $("sosMessage").value
    );

    showToast("SOS message copied.");

  } catch {

    $("sosMessage").select();

    document.execCommand("copy");

    showToast("SOS message copied.");

  }

});

// ================= NEARBY HOSPITALS & POLICE =================

async function findNearby(kind) {

  let centre = currentLocation;

  if (!centre) {

    try {
      centre = await locateMe();
    } catch {
      showToast("Allow location access first.");
      return;
    }

  }

  showToast("Searching nearby " + kind + "...");

  const around = kind === "hospitals"

    ? 'node["amenity"="hospital"](around:7000,LAT,LON);way["amenity"="hospital"](around:7000,LAT,LON);node["amenity"="clinic"](around:7000,LAT,LON);'

    : 'node["amenity"="police"](around:7000,LAT,LON);way["amenity"="police"](around:7000,LAT,LON);node["amenity"="fire_station"](around:7000,LAT,LON);';

  const query =
    `[out:json][timeout:20];(${around
      .replaceAll("LAT", centre[0])
      .replaceAll("LON", centre[1])});out center tags;`;

  try {

    const response = await fetch(
      "https://overpass-api.de/api/interpreter",
      {
        method: "POST",
        headers: {
          "Content-Type":
            "application/x-www-form-urlencoded;charset=UTF-8"
        },
        body: "data=" + encodeURIComponent(query)
      }
    );

    if (!response.ok) {
      throw new Error("Map service is busy.");
    }

    const data = await response.json();

    helpMarkers.clearLayers();

    helpPlaces = [];

    data.elements.forEach(el => {

      const lat = el.lat ?? el.center?.lat;
      const lon = el.lon ?? el.center?.lon;

      if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lon)
      ) return;

      const tags = el.tags || {};

      const name =
        tags.name ||
        (kind === "hospitals"
          ? "Hospital / Clinic"
          : "Police / Rescue Service");

      const place = {
        name,
        lat,
        lon,
        type: tags.amenity || kind
      };

      helpPlaces.push(place);

      L.marker([lat, lon])
        .addTo(helpMarkers)
        .bindPopup(
          `<b>${escapeHtml(name)}</b>`
        );

    });

    if (helpPlaces.length) {

      map.fitBounds(
        helpMarkers.getBounds().pad(.15)
      );

      showToast(
        `Found ${helpPlaces.length} nearby places.`
      );

    } else {

      showToast("No nearby places found.");

    }

    $("mapMessage").textContent =
      helpPlaces.length +
      " nearby " + kind +
      " results shown on map.";

  } catch (error) {

    showToast(error.message);

  }

}

$("quickHospitals").addEventListener("click", () => {
  findNearby("hospitals");
});

$("quickPolice").addEventListener("click", () => {
  findNearby("police");
});

// ================= HTML SECURITY HELPER =================

function escapeHtml(value) {

  return String(value).replace(/[&<>"']/g, ch => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[ch]));

}

// ================= HAZARD REPORTING =================

const hazardColor = type =>
  type.includes("manhole")
    ? "#ef4444"
    : type.includes("streetlight")
      ? "#f59e0b"
      : "#38bdf8";

function renderHazards() {

  hazardMarkers.clearLayers();

  const list = $("hazardsList");

  $("hazardCountBadge").textContent =
    hazards.length + " Spots";

  if (!hazards.length) {

    list.innerHTML =
      '<div class="empty-state">No reports yet.</div>';

    return;
  }

  list.innerHTML = "";

  hazards.slice().reverse().forEach(hazard => {

    const marker = L.circleMarker(
      [hazard.lat, hazard.lng],
      {
        radius: 8,
        color: "#fff",
        weight: 2,
        fillColor: hazardColor(hazard.type),
        fillOpacity: .95
      }
    ).addTo(hazardMarkers);

    marker.bindPopup(
      `<b>${escapeHtml(hazard.type)}</b><br>` +
      escapeHtml(hazard.note || "Community report")
    );

    const item = document.createElement("div");

    item.className = "hazard-item";

    const info = document.createElement("div");

    const title = document.createElement("b");
    const detail = document.createElement("small");

    title.textContent = hazard.type;

    detail.textContent =
      `${hazard.lat.toFixed(4)}, ${hazard.lng.toFixed(4)} · ${hazard.note || "No details"}`;

    info.append(title, detail);

    const tag = document.createElement("span");

    tag.className = "hazard-tag";
    tag.textContent = "Reported";

    item.append(info, tag);

    item.addEventListener("click", () => {

      map.setView(
        [hazard.lat, hazard.lng],
        16
      );

      marker.openPopup();

      $("map").scrollIntoView({
        behavior: "smooth",
        block: "center"
      });

    });

    list.append(item);

  });

}

renderHazards();

function startHazardReport() {

  closeModal("hazardModal");

  pendingHazardType = $("hazardType").value;

  pendingHazard = true;

  $("mapMessage").textContent =
    "Reporting mode: Tap the map to place your hazard pin.";

  $("map").scrollIntoView({
    behavior: "smooth",
    block: "center"
  });

  showToast("Tap the map to report the unsafe spot.");

}

$("reportHazardBtn").addEventListener("click", () => {
  openModal("hazardModal");
});

$("quickHazard").addEventListener("click", () => {
  openModal("hazardModal");
});

$("chooseHazardLocation").addEventListener(
  "click",
  startHazardReport
);

map.on("click", event => {

  if (!pendingHazard) return;

  const note = $("hazardNote").value.trim();

  hazards.push({

    type: pendingHazardType,

    note,

    lat: event.latlng.lat,

    lng: event.latlng.lng,

    createdAt: new Date().toISOString()

  });

  saveData();

  renderHazards();

  pendingHazard = false;

  $("hazardNote").value = "";

  $("mapMessage").textContent =
    "Hazard pin added successfully.";

  showToast("Unsafe spot reported.");

});

// ================= GPS BUTTONS =================

$("gpsRefreshBtn").addEventListener(
  "click",
  () => locateMe().catch(() => {})
);

$("heroLocateBtn").addEventListener(
  "click",
  () => locateMe().catch(() => {})
);

$("mapLocateBtn").addEventListener(
  "click",
  () => locateMe().catch(() => {})
);

// ================= VOICE INPUT =================

let recognition = null;
let listening = false;

const SpeechRecognition =
  window.SpeechRecognition ||
  window.webkitSpeechRecognition;

if (SpeechRecognition) {

  recognition = new SpeechRecognition();

  recognition.lang = "ur-PK";

  recognition.interimResults = false;

  recognition.maxAlternatives = 1;

  recognition.onresult = event => {

    $("voiceInput").value =
      event.results[0][0].transcript;

    showToast("Voice converted to text.");

  };

  recognition.onerror = () => {

    showToast("Voice input stopped. Type your message instead.");

  };

  recognition.onend = () => {

    listening = false;

    $("recordBtn").textContent = "Start voice input";

  };

}

$("recordBtn").addEventListener("click", () => {

  if (!recognition) {

    return showToast(
      "Voice recognition is not supported. Please type instead."
    );

  }

  if (listening) {

    recognition.stop();

    listening = false;

    return;

  }

  try {

    recognition.start();

    listening = true;

    $("recordBtn").textContent = "Stop listening";

  } catch {

    showToast("Please wait before starting voice input again.");

  }

});

// ================= FORMAT EMERGENCY MESSAGE =================

$("formatVoiceBtn").addEventListener("click", () => {

  const raw = $("voiceInput").value.trim();

  if (!raw) {

    return showToast(
      "Speak or type an emergency note first."
    );

  }

  const message =
    `HELP MESSAGE

Situation: ${raw}

Please contact me for more details.

My location can be shared using the Mehfooz SOS button.`;

  $("voiceOutput").hidden = false;

  $("voiceOutput").textContent = message;

});