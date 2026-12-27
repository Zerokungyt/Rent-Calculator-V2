const profileKey = "rent:v2:profile";
function readProfile() {
  const raw = localStorage.getItem(profileKey);
  if (raw !== null) return JSON.parse(raw);
  const username = window.legacyOwner?.username;
  return username ? {username, name:username} : {};
}

function canCreateOwner() {
  return !window.legacyOwner && localStorage.getItem(profileKey) === null &&
    !Object.keys(localStorage).some(key => /^rent:v2:(rates$|\d{4}-Q|beforeRestore$|backup)/.test(key));
}

async function derivePassword(password, salt) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password),
    "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({
    name:"PBKDF2", hash:"SHA-256", iterations:600000, salt
  }, key, 256);
  return btoa(String.fromCharCode(...new Uint8Array(bits)));
}

async function setPassword(profile, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  profile.hash = await derivePassword(password, salt);
  profile.salt = Array.from(salt);
}

async function matchesPassword(profile, password) {
  if (profile.hash && profile.salt) {
    return await derivePassword(password, new Uint8Array(profile.salt)) === profile.hash;
  }
  return !("hash" in profile || "salt" in profile) && !!window.legacyOwner &&
    profile.username === window.legacyOwner.username && window.legacyOwner.verify(password);
}

function saveProfile(before, updated) {
  if (before !== localStorage.getItem(profileKey)) {
    throw new Error("บัญชีมีการเปลี่ยนแปลง กรุณาโหลดหน้าใหม่");
  }
  localStorage.setItem(profileKey, JSON.stringify(updated));
}
