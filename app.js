let clients = [];
let photos = [];
let currentClientId = null;

const STORAGE_KEY = "clients_photos_app_data_v1";

function loadData() {
  const raw = localStorage.getItem(STORAGE_KEY);

  if (raw) {
    const data = JSON.parse(raw);
    clients = data.clients || [];
    photos = data.photos || [];
  }

  renderClients();
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({
    clients,
    photos
  }));
}

function showList() {
  document.getElementById("view-list").classList.remove("hidden");
  document.getElementById("view-form").classList.add("hidden");
  document.getElementById("view-detail").classList.add("hidden");
  renderClients();
}

function showForm() {
  document.getElementById("form-title").innerText = "Nouveau client";

  document.getElementById("clientId").value = "";
  document.getElementById("nom").value = "";
  document.getElementById("prenom").value = "";
  document.getElementById("email").value = "";
  document.getElementById("telephone").value = "";
  document.getElementById("notes").value = "";

  document.getElementById("view-list").classList.add("hidden");
  document.getElementById("view-form").classList.remove("hidden");
  document.getElementById("view-detail").classList.add("hidden");
}

function saveClient() {
  const id = document.getElementById("clientId").value;

  const client = {
    id: id || generateClientId(),
    nom: document.getElementById("nom").value.trim(),
    prenom: document.getElementById("prenom").value.trim(),
    email: document.getElementById("email").value.trim(),
    telephone: document.getElementById("telephone").value.trim(),
    notes: document.getElementById("notes").value.trim(),
    createdAt: new Date().toISOString()
  };

  if (!client.nom || !client.prenom) {
    alert("Nom et prénom sont obligatoires.");
    return;
  }

  if (id) {
    const index = clients.findIndex(c => c.id === id);
    clients[index] = client;
  } else {
    clients.push(client);
  }

  saveData();
  showList();
}

function generateClientId() {
  const number = clients.length + 1;
  return "C" + String(number).padStart(6, "0");
}

function renderClients() {
  const search = document.getElementById("search").value.toLowerCase();
  const container = document.getElementById("clients");

  const filtered = clients.filter(c => {
    return (
      c.nom.toLowerCase().includes(search) ||
      c.prenom.toLowerCase().includes(search) ||
      c.email.toLowerCase().includes(search) ||
      c.telephone.toLowerCase().includes(search)
    );
  });

  document.getElementById("count").innerText =
    filtered.length + " client(s)";

  container.innerHTML = "";

  filtered.forEach(client => {
    const div = document.createElement("div");
    div.className = "client";

    div.innerHTML = `
      <h3>${client.prenom} ${client.nom}</h3>
      <p>${client.telephone}</p>
      <p>${client.email}</p>
    `;

    div.onclick = () => showClientDetail(client.id);

    container.appendChild(div);
  });
}

function showClientDetail(id) {
  currentClientId = id;

  const client = clients.find(c => c.id === id);

  document.getElementById("detail-name").innerText =
    client.prenom + " " + client.nom;

  document.getElementById("detail-contact").innerHTML =
    `<strong>Téléphone :</strong> ${client.telephone}<br>
     <strong>Email :</strong> ${client.email}`;

  document.getElementById("detail-notes").innerText =
    client.notes || "";

  document.getElementById("view-list").classList.add("hidden");
  document.getElementById("view-form").classList.add("hidden");
  document.getElementById("view-detail").classList.remove("hidden");

  renderPhotos();
}

function editCurrentClient() {
  const client = clients.find(c => c.id === currentClientId);

  document.getElementById("form-title").innerText = "Modifier client";

  document.getElementById("clientId").value = client.id;
  document.getElementById("nom").value = client.nom;
  document.getElementById("prenom").value = client.prenom;
  document.getElementById("email").value = client.email;
  document.getElementById("telephone").value = client.telephone;
  document.getElementById("notes").value = client.notes;

  document.getElementById("view-list").classList.add("hidden");
  document.getElementById("view-form").classList.remove("hidden");
  document.getElementById("view-detail").classList.add("hidden");
}

function deleteCurrentClient() {
  if (!confirm("Supprimer ce client et ses photos ?")) return;

  clients = clients.filter(c => c.id !== currentClientId);
  photos = photos.filter(p => p.clientId !== currentClientId);

  saveData();
  currentClientId = null;
  showList();
}

function addPhoto(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();

  reader.onload = function(e) {
    const photo = {
      id: crypto.randomUUID(),
      clientId: currentClientId,
      dataUrl: e.target.result,
      createdAt: new Date().toISOString()
    };

    photos.push(photo);
    saveData();
    renderPhotos();
  };

  reader.readAsDataURL(file);

  event.target.value = "";
}

function renderPhotos() {
  const container = document.getElementById("photos");

  const clientPhotos = photos.filter(p => p.clientId === currentClientId);

  container.innerHTML = "";

  clientPhotos.forEach(photo => {
    const div = document.createElement("div");
    div.className = "photo";

    div.innerHTML = `
      <img src="${photo.dataUrl}">
      <button onclick="deletePhoto('${photo.id}')">X</button>
    `;

    container.appendChild(div);
  });
}

function deletePhoto(photoId) {
  if (!confirm("Supprimer cette photo ?")) return;

  photos = photos.filter(p => p.id !== photoId);
  saveData();
  renderPhotos();
}

function exportData() {
  const data = {
    exportedAt: new Date().toISOString(),
    clients,
    photos
  };

  const blob = new Blob(
    [JSON.stringify(data)],
    { type: "application/json" }
  );

  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = "sauvegarde_clients_photos.json";
  a.click();

  URL.revokeObjectURL(url);
}

function importData(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();

  reader.onload = function(e) {
    const data = JSON.parse(e.target.result);

    if (!confirm("Importer cette sauvegarde ? Les données actuelles seront remplacées.")) {
      return;
    }

    clients = data.clients || [];
    photos = data.photos || [];

    saveData();
    showList();
  };

  reader.readAsText(file);
}

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("service-worker.js");
}

loadData();

function importClientsCSV(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();

  reader.onload = function(e) {
    const text = e.target.result;

    const rows = parseCSV(text);

    if (rows.length < 2) {
      alert("Le fichier CSV semble vide ou incorrect.");
      return;
    }

    const headers = rows[0].map(h => normalizeHeader(h));

    const indexNom = findColumn(headers, ["nom", "name", "lastname"]);
    const indexPrenom = findColumn(headers, ["prenom", "prénom", "first name", "firstname"]);
    const indexEmail = findColumn(headers, ["email", "mail", "e-mail"]);
    const indexTelephone = findColumn(headers, ["telephone", "téléphone", "tel", "mobile", "portable", "phone"]);

    if (indexNom === -1 && indexPrenom === -1) {
      alert("Impossible de trouver les colonnes Nom / Prénom dans le fichier.");
      return;
    }

    let importedCount = 0;
    let skippedCount = 0;

    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];

      if (!row || row.length === 0) continue;

      const nom = getCSVValue(row, indexNom);
      const prenom = getCSVValue(row, indexPrenom);
      const email = getCSVValue(row, indexEmail);
      const telephone = getCSVValue(row, indexTelephone);

      if (!nom && !prenom && !email && !telephone) {
        skippedCount++;
        continue;
      }

      const alreadyExists = clients.some(c => {
        return (
          email &&
          c.email &&
          c.email.toLowerCase() === email.toLowerCase()
        ) || (
          telephone &&
          c.telephone &&
          cleanPhone(c.telephone) === cleanPhone(telephone)
        );
      });

      if (alreadyExists) {
        skippedCount++;
        continue;
      }

      const client = {
        id: generateClientIdSafe(),
        nom: nom || "",
        prenom: prenom || "",
        email: email || "",
        telephone: telephone || "",
        notes: "Import Overfull",
        createdAt: new Date().toISOString()
      };

      clients.push(client);
      importedCount++;
    }

    saveData();
    renderClients();

    alert(
      "Import terminé.\n\n" +
      "Clients importés : " + importedCount + "\n" +
      "Lignes ignorées / doublons : " + skippedCount
    );
  };

  reader.readAsText(file, "UTF-8");

  event.target.value = "";
}

function parseCSV(text) {
  const lines = text
    .replace(/\r/g, "")
    .split("\n")
    .filter(line => line.trim() !== "");

  if (lines.length === 0) return [];

  const delimiter = detectDelimiter(lines[0]);

  return lines.map(line => parseCSVLine(line, delimiter));
}

function detectDelimiter(headerLine) {
  const commaCount = (headerLine.match(/,/g) || []).length;
  const semicolonCount = (headerLine.match(/;/g) || []).length;

  return semicolonCount > commaCount ? ";" : ",";
}

function parseCSVLine(line, delimiter) {
  const result = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    const nextChar = line[i + 1];

    if (char === '"' && inQuotes && nextChar === '"') {
      current += '"';
      i++;
    } else if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === delimiter && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }

  result.push(current.trim());

  return result;
}

function normalizeHeader(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, "")
    .replace(/_/g, "")
    .replace(/-/g, "");
}

function findColumn(headers, possibleNames) {
  const normalizedNames = possibleNames.map(name => normalizeHeader(name));

  return headers.findIndex(header => normalizedNames.includes(header));
}

function getCSVValue(row, index) {
  if (index === -1) return "";
  return String(row[index] || "").trim();
}

function cleanPhone(phone) {
  return String(phone || "")
    .replace(/\s/g, "")
    .replace(/\./g, "")
    .replace(/-/g, "")
    .replace(/\//g, "");
}

function generateClientIdSafe() {
  let maxNumber = 0;

  clients.forEach(client => {
    const match = String(client.id || "").match(/\d+/);
    if (match) {
      const number = parseInt(match[0], 10);
      if (number > maxNumber) {
        maxNumber = number;
      }
    }
  });

  return "C" + String(maxNumber + 1).padStart(6, "0");
}