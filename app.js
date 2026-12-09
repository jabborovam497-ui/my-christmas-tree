const tg = window.Telegram?.WebApp;
tg?.ready();
tg?.expand();

const params = new URLSearchParams(location.search);
const sharedOwnerId = params.get("tree");
const initData = tg?.initData || "";
const decorationsEl = document.getElementById("decorations");
const treeEl = document.getElementById("tree");
const statusEl = document.getElementById("status");
let me = null, tree = null, selectedKind = null, isOwner = false;

const emoji = {
  "gold-ball":"🟡","red-ball":"🔴","silver-ball":"⚪",
  star:"⭐",snowflake:"❄️",bell:"🔔",bow:"🎀",light:"✨",
  crystal:"💎",pearl:"🤍","gold-star":"🌟",candy:"🍬"
};
const themes = {
  classic:"Classic Christmas", snow:"Snow Queen", gold:"Golden Luxury",
  burgundy:"Burgundy Christmas", frozen:"Frozen Winter", pink:"Pink Christmas"
};
let premiumPreview = false;
let audioContext = null, musicTimer = null, musicOn = false, noteIndex = 0;
const melody = [523.25,659.25,783.99,659.25,587.33,698.46,880,698.46,523.25,659.25,783.99,1046.5];

async function api(path, body) {
  const response = await fetch(path, {
    method: body ? "POST" : "GET",
    headers: body ? {"Content-Type":"application/json"} : {},
    body: body ? JSON.stringify({...body, initData}) : undefined
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Xatolik yuz berdi.");
  return data;
}

function renderTree(data) {
  tree = data;
  document.getElementById("owner").textContent = `${data.ownerName}ning archasi`;
  decorationsEl.innerHTML = "";
  for (const item of data.decorations) {
    const span = document.createElement("span");
    span.className = `ornament ornament-${item.kind}`;
    span.textContent = emoji[item.kind] || "✨";
    span.style.left = `${item.x}%`;
    span.style.top = `${item.y}%`;
    span.title = `Bezak qo‘shgan: ${item.by}`;
    decorationsEl.appendChild(span);
  }
  renderWishes(data.wishes);
}
function renderWishes(wishes) {
  const list = document.getElementById("wishList");
  list.innerHTML = "";
  if (!wishes.length) list.textContent = "Hali tilaklar yo‘q. Birinchi tilakni sen qoldir!";
  wishes.slice().reverse().forEach(w => {
    const div = document.createElement("div");
    div.className = "wish";
    const message = document.createElement("div");
    message.textContent = w.message;
    const author = document.createElement("small");
    author.textContent = `— ${w.by}`;
    div.append(message, author);
    list.appendChild(div);
  });
}

async function start() {
  if (!initData) {
    statusEl.textContent = "Botni Telegram ichidan oching. Brauzerda sinov rejimi ishlamaydi.";
    document.getElementById("subtitle").textContent = "Telegram Mini App";
    return;
  }
  try {
    me = await api("/api/me", {});
    isOwner = !sharedOwnerId || sharedOwnerId === String(me.ownerId);
    const data = sharedOwnerId && sharedOwnerId !== String(me.ownerId)
      ? await api(`/api/tree/${encodeURIComponent(sharedOwnerId)}`)
      : me;
    renderTree(data);
    document.getElementById("decoratePanel").classList.remove("hidden");
    document.getElementById("wishListPanel").classList.toggle("hidden", !isOwner);
    document.getElementById("subtitle").textContent = isOwner
      ? "Do‘stlaringni taklif qil va archangni bezat ✨"
      : "Bu archaga o‘zingdan bir bezak qo‘sh ✨";
  } catch (e) { statusEl.textContent = e.message; }
}


function applyTheme(theme) {
  if (!themes[theme]) return;
  treeEl.dataset.theme = theme;
  document.getElementById("themeLabel").textContent = themes[theme];
  document.querySelectorAll(".theme-choice").forEach(button => button.classList.toggle("active", button.dataset.theme === theme));
}

document.querySelectorAll(".theme-choice").forEach(button => {
  button.addEventListener("click", () => {
    const theme = button.dataset.theme;
    if (theme !== "classic" && !premiumPreview) {
      statusEl.textContent = "Bu dizayn Premium. Avval sinov rejimini yoqing.";
      return;
    }
    applyTheme(theme);
  });
});

document.getElementById("premiumBtn").addEventListener("click", () => {
  premiumPreview = !premiumPreview;
  document.body.classList.toggle("premium-active", premiumPreview);
  document.getElementById("premiumBtn").textContent = premiumPreview ? "✓ Premium sinov rejimi yoqildi" : "✦ Premium dizaynlarni sinab ko‘rish";
  statusEl.textContent = premiumPreview ? "Barcha maxsus dizayn va bezaklar ochildi! ✨" : "Premium sinov rejimi o‘chirildi.";
});

function playNote() {
  if (!audioContext || !musicOn) return;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = "sine";
  oscillator.frequency.value = melody[noteIndex % melody.length];
  gain.gain.setValueAtTime(0.0001, audioContext.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.045, audioContext.currentTime + 0.04);
  gain.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + 0.48);
  oscillator.connect(gain); gain.connect(audioContext.destination);
  oscillator.start(); oscillator.stop(audioContext.currentTime + 0.5);
  noteIndex++;
}

document.getElementById("musicBtn").addEventListener("click", async () => {
  const button = document.getElementById("musicBtn");
  if (!audioContext) audioContext = new (window.AudioContext || window.webkitAudioContext)();
  if (audioContext.state === "suspended") await audioContext.resume();
  musicOn = !musicOn;
  button.textContent = musicOn ? "Ⅱ Musiqani o‘chirish" : "▶ Musiqani yoqish";
  button.setAttribute("aria-pressed", String(musicOn));
  if (musicOn) { playNote(); musicTimer = setInterval(playNote, 520); }
  else { clearInterval(musicTimer); musicTimer = null; }
});

document.querySelectorAll("[data-kind]").forEach(button => {
  button.addEventListener("click", () => {
    selectedKind = button.dataset.kind;
    if (button.dataset.premium && !premiumPreview) {
      statusEl.textContent = "Bu bezak Premium. Sinov rejimini yoqing.";
      selectedKind = null;
      return;
    }
    statusEl.textContent = `${emoji[selectedKind]} tanlandi. Endi archadagi joyni bos.`;
  });
});

treeEl.addEventListener("click", async event => {
  if (!selectedKind || !initData) return;
  const rect = treeEl.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * 100;
  const y = ((event.clientY - rect.top) / rect.height) * 100;
  try {
    const ownerId = sharedOwnerId || me?.ownerId;
    await api("/api/decorate", {ownerId,kind:selectedKind,x,y});
    const updated = sharedOwnerId && sharedOwnerId !== String(me?.ownerId)
      ? await api(`/api/tree/${encodeURIComponent(sharedOwnerId)}`)
      : await api("/api/me", {});
    renderTree(updated);
    statusEl.textContent = "Bezak archaga qo‘shildi! ✨";
    selectedKind = null;
  } catch(e) { statusEl.textContent = e.message; }
});

document.getElementById("shareBtn").addEventListener("click", async () => {
  if (!me) return;
  const url = `${location.origin}/?tree=${tree?.ownerId || me.ownerId}`;
  const text = "Mening Yangi yil archamni bezat! 🎄";
  if (tg?.openTelegramLink) {
    tg.openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`);
  } else if (navigator.share) {
    await navigator.share({title:"My Christmas Tree",text,url});
  } else {
    await navigator.clipboard.writeText(url);
    statusEl.textContent = "Havola nusxalandi!";
  }
});

document.getElementById("sendWish").addEventListener("click", async () => {
  const message = document.getElementById("wishText").value.trim();
  const ownerId = sharedOwnerId || me?.ownerId;
  if (!ownerId || !message) return;
  try {
    await api("/api/wish", {ownerId,message,anonymous:document.getElementById("anonymous").checked});
    document.getElementById("wishText").value = "";
    statusEl.textContent = "Tilaging yuborildi 💌";
    if (isOwner) renderTree(await api("/api/me", {}));
  } catch(e) { statusEl.textContent = e.message; }
});

document.getElementById("wishesBtn").addEventListener("click", () => {
  document.getElementById("wishListPanel").classList.toggle("hidden");
});
start();
