const form = document.getElementById("location-form");
const widgets = document.getElementById("widgets");
const template = document.getElementById("weather-card-template");
const errorBox = document.getElementById("form-error");
const refreshBtn = document.getElementById("refresh-all");

const codeMap = {
  0: ["Ясно", "☀️"],
  1: ["Преимущественно ясно", "🌤️"],
  2: ["Переменная облачность", "⛅"],
  3: ["Пасмурно", "☁️"],
  45: ["Туман", "🌫️"],
  48: ["Изморозь", "🌫️"],
  51: ["Мелкая морось", "🌦️"],
  53: ["Морось", "🌦️"],
  55: ["Сильная морось", "🌧️"],
  61: ["Небольшой дождь", "🌦️"],
  63: ["Дождь", "🌧️"],
  65: ["Ливень", "🌧️"],
  66: ["Холодный дождь", "🌧️"],
  67: ["Сильный холодный дождь", "🌧️"],
  71: ["Небольшой снег", "🌨️"],
  73: ["Снег", "❄️"],
  75: ["Сильный снег", "❄️"],
  77: ["Снежная крупа", "🌨️"],
  80: ["Ливни", "🌧️"],
  81: ["Сильные ливни", "🌧️"],
  82: ["Очень сильные ливни", "🌧️"],
  85: ["Снежные заряды", "❄️"],
  86: ["Сильные снежные заряды", "❄️"],
  95: ["Гроза", "⛈️"],
  96: ["Гроза с градом", "⛈️"],
  99: ["Сильная гроза", "⛈️"]
};

function validateCoords(latStr, lonStr) {
  const lat = Number(latStr);
  const lon = Number(lonStr);
  if (Number.isNaN(lat) || Number.isNaN(lon)) return "Введите числа";
  if (lat < -90 || lat > 90) return "Широта должна быть в диапазоне -90..90";
  if (lon < -180 || lon > 180) return "Долгота должна быть в диапазоне -180..180";
  return { lat, lon };
}

function setFormError(message) {
  errorBox.textContent = typeof message === "string" ? message : "";
}

function describeWeather(code) {
  const fallback = ["Погодный код " + code, "❔"];
  return codeMap[code] || fallback;
}

function buildMapUrl(lat, lon) {
  const delta = 0.35;
  const left = lon - delta;
  const right = lon + delta;
  const top = lat + delta;
  const bottom = lat - delta;
  const params = new URLSearchParams({
    bbox: `${left},${bottom},${right},${top}`,
    layer: "mapnik",
    marker: `${lat},${lon}`
  });
  return `https://www.openstreetmap.org/export/embed.html?${params.toString()}`;
}

async function fetchWeather(lat, lon) {
  const query = `latitude=${lat}&longitude=${lon}&current=temperature_2m,wind_speed_10m,weather_code&timezone=auto`;
  const url = `https://api.open-meteo.com/v1/forecast?${query}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error("Не удалось получить данные");
  const data = await response.json();
  const current = data.current;
  const [condition, icon] = describeWeather(current.weather_code);
  return {
    lat,
    lon,
    temperature: current.temperature_2m,
    wind: current.wind_speed_10m,
    time: current.time,
    timezone: data.timezone_abbreviation,
    condition,
    icon
  };
}

function renderCard(info) {
  const clone = template.content.firstElementChild.cloneNode(true);
  clone.querySelector("[data-icon]").textContent = info.icon;
  clone.querySelector("[data-temp]").textContent = `${Math.round(info.temperature)}°C`;
  clone.querySelector("[data-condition]").textContent = info.condition;
  clone.querySelector("[data-extra]").textContent = `Ветер: ${info.wind} м/с`;
  clone.querySelector("[data-coords]").textContent = `Координаты: ${info.lat}, ${info.lon}`;
  clone.querySelector("[data-time]").textContent = `Местное время: ${info.time} (${info.timezone})`;
  clone.querySelector("[data-wind]").textContent = `Данные: Open-Meteo`;
  const map = clone.querySelector("[data-map]");
  map.src = buildMapUrl(info.lat, info.lon);
  clone.dataset.lat = info.lat;
  clone.dataset.lon = info.lon;
  clone.querySelector("[data-remove]").addEventListener("click", () => removeCard(clone));
  widgets.appendChild(clone);
}

function updateEmptyState() {
  const empty = widgets.querySelector(".empty");
  if (!widgets.children.length) {
    widgets.innerHTML = '<p class="empty">Пока нет виджетов. Добавьте первый!</p>';
    return;
  }
  if (empty) empty.remove();
}

async function handleSubmit(event) {
  event.preventDefault();
  setFormError("");
  const formData = new FormData(form);
  const result = validateCoords(formData.get("lat"), formData.get("lon"));
  if (typeof result === "string") return setFormError(result);
  try {
    const info = await fetchWeather(result.lat, result.lon);
    renderCard(info);
    form.reset();
  } catch (error) {
    setFormError(error.message);
  } finally {
    updateEmptyState();
  }
}

async function refreshAll() {
  const cards = Array.from(widgets.querySelectorAll(".weather-card"));
  if (!cards.length) return;
  refreshBtn.disabled = true;
  refreshBtn.textContent = "Обновление...";
  for (const card of cards) {
    try {
      const lat = Number(card.dataset.lat);
      const lon = Number(card.dataset.lon);
      const info = await fetchWeather(lat, lon);
      card.querySelector("[data-icon]").textContent = info.icon;
      card.querySelector("[data-temp]").textContent = `${Math.round(info.temperature)}°C`;
      card.querySelector("[data-condition]").textContent = info.condition;
      card.querySelector("[data-extra]").textContent = `Ветер: ${info.wind} м/с`;
      card.querySelector("[data-time]").textContent = `Местное время: ${info.time} (${info.timezone})`;
      const map = card.querySelector("[data-map]");
      map.style.display = "block";
      map.src = buildMapUrl(info.lat, info.lon);
    } catch (error) {
      card.querySelector("[data-extra]").textContent = error.message;
    }
  }
  refreshBtn.disabled = false;
  refreshBtn.textContent = "Обновить все";
}

function removeCard(card) {
  card.remove();
  updateEmptyState();
}

form.addEventListener("submit", handleSubmit);
refreshBtn.addEventListener("click", refreshAll);
updateEmptyState();

