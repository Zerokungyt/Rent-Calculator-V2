const base = document.currentScript.getAttribute("src").split("js/")[0];
const icons = {
  home: "M3 10 12 3l9 7v11h-7v-7h-4v7H3Z",
  folder: "M2 6q0-2 2-2h6l3 3h7q2 0 2 2v9q0 2-2 2H4q-2 0-2-2ZM3 10h18",
  calc: "M5 2h14v20H5ZM9 6h6M9 11h.5m5 0h.5M9 15h.5m5 0h.5M9 18h.5m5 0h.5",
  user: "M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21a8 7 0 0 1 16 0",
  info: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 11v6m0-10v.5",
  drop: "M12 2C8 8 5 10 5 14a7 7 0 1 0 14 0c0-4-3-6-7-12ZM9 14q0 3 3 3",
  drop: "M12 2Q5 11 5 15a7 7 0 1 0 14 0Q19 11 12 2Z",
  bolt: "M14 2 4 14h7l-1 8 10-12h-7Z"
};
function icon(name) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${icons[name]}"/></svg>`;
}
const protectedPage = !rentAuth.loginPage;
const pages = [
  ["dashboard.html","home","หน้าหลัก"],
  ["records/records.html","folder","รายเดือน"],
  ["calculator.html","calc","คำนวณ"],
  ["rates.html","bolt","อัตรา"],
  ["account.html","user","บัญชี"]
];
const navLinks = pages.map(([path, symbol, label]) => {
  const current = location.pathname.endsWith("/"+path) || (symbol==="folder" && base);
  return `<a href="${base}${path}?v=8.3" ${current ? 'aria-current="page"' : ''}>${icon(symbol)}${label}</a>`;
}).join("");
document.body.insertAdjacentHTML("afterbegin", `<div class="bar"><div>
  <a class="brand" href="${base}${protectedPage ? 'dashboard.html' : 'index.html'}?v=8.3"><i>${icon("home")}</i>Rent Calculator</a>
  ${protectedPage ? `<nav>${navLinks}</nav>` : ""}
  <div class="bar-tools"><button class="theme-switch" type="button" aria-label="Dark mode" aria-pressed="false"></button>
  ${protectedPage ? `<a class="avatar" href="${base}account.html" aria-label="บัญชีผู้ใช้">L</a>` : ""}
</div></div></div>`);
window.mountAppearance();
document.addEventListener("rent-ready", () => {
  document.querySelectorAll("[data-icon]").forEach(el => el.innerHTML = icon(el.dataset.icon));
});
const overrideKey = "rent:v2:appearance";
function googleProfile(){
  const user = rentAuth.user;
  const overrides = JSON.parse(rentStore.getItem(overrideKey)) || {};
  return {
    name: overrides.name || user.displayName || user.email || "Google",
    photo: Object.hasOwn(overrides,"photo") ? overrides.photo : user.photoURL
  };
}

function refreshIdentity() {
  const profile = rentAuth.user ? googleProfile() : JSON.parse(rentStore.getItem("rent:v2:profile")) || {};
  const name = profile.name || "Owner";
  document.querySelectorAll("[data-name]").forEach(el => el.textContent = name);
  document.querySelectorAll("[data-photo]").forEach(el => {
    el.textContent = Array.from(name)[0].toUpperCase();
    if ((rentAuth.user && profile.photo?.startsWith("https://")) || profile.photo?.startsWith("data:image/jpeg;base64,")) {
      const image = new Image();
      image.alt = "";
      image.referrerPolicy = "no-referrer";
      image.onerror = () => {
        if (image.parentNode === el) el.textContent = Array.from(name)[0].toUpperCase();
      };
      el.replaceChildren(image);
      image.src = profile.photo;
    }
  });
}

if (protectedPage) {
  document.querySelector(".avatar").outerHTML = `
    <div class="identity">
      <button class="avatar" data-photo aria-label="เมนูบัญชี" aria-expanded="false" aria-controls="profileLinks"></button>
      <div id="profileLinks" hidden>
        <strong data-name></strong>
        <a href="${base}account.html?v=8.3">ตั้งค่าบัญชี</a>
        <a href="${base}rates.html?v=8.3">ตั้งค่าอัตรา</a>
        <div data-theme-picker></div>
        <button data-logout>ออกจากระบบ</button>
      </div>
    </div>`;
  window.mountAppearance();
  const avatar = document.querySelector(".avatar");
  const links = document.getElementById("profileLinks");
  function toggleLinks(open) {
    links.hidden = !open;
    avatar.setAttribute("aria-expanded", String(open));
  }
  avatar.onclick = () => toggleLinks(links.hidden);
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && !links.hidden) {
      toggleLinks(false);
      avatar.focus();
    }
  });
  for (const type of ["pointerdown","focusin"]) {
    document.addEventListener(type, e => {
      if (!avatar.parentElement.contains(e.target)) toggleLinks(false);
    });
  }
  document.body.insertAdjacentHTML("beforeend", `
    <dialog id="signOut" aria-labelledby="signOutTitle">
      <form method="dialog">
        <h2 id="signOutTitle">ออกจากระบบหรือไม่?</h2>
        <p>ข้อมูลค่าเช่าและมิเตอร์จะยังอยู่ในเบราว์เซอร์นี้</p>
        <div class="row">
          <button class="secondary" autofocus value="cancel">ยกเลิก</button>
          <button class="logout" value="confirm">ออกจากระบบ</button>
        </div>
      </form>
    </dialog>`);
  const modal = document.getElementById("signOut");
  document.addEventListener("click", e => {
    if (!e.target.closest("[data-logout]")) return;
    if (!links.hidden) avatar.focus();
    toggleLinks(false);
    askAction("ออกจากระบบหรือไม่?", "ข้อมูลค่าเช่าและมิเตอร์จะยังอยู่ในเบราว์เซอร์นี้", "ออกจากระบบ", signOutUser);
  });
  function askAction(title, description, action, accept) {
    modal.querySelector("h2").textContent = title;
    modal.querySelector("p").textContent = description;
    modal.querySelector(".logout").textContent = action;
    modal.onclose = () => {
      if (modal.returnValue === "confirm") accept();
    };
    modal.returnValue = "";
    modal.showModal();
  }
  window.askAction = askAction;
  async function signOutUser() {
    if(rentAuth.user){
      try {
        await rentAuth.logout();
        sessionStorage.removeItem(googleMarker);
        location.replace(base+"index.html?v=8.3");
      } catch { notifySaved("ออกจากระบบไม่สำเร็จ กรุณาลองใหม่"); }
      return;
    }
    for (const key of ["loggedIn","year","quarter","month"]) {
      sessionStorage.removeItem("rent:v2:" + key);
    }
    sessionStorage.setItem("rent:v2:signedOut","true");
    location.replace(base+"index.html?v=8.3");
  };
  window.addEventListener("pageshow", refreshIdentity);
  window.addEventListener("storage", refreshIdentity);
  document.addEventListener("rent-ready", refreshIdentity);
}

const toast = document.createElement("div");
toast.className = "toast";
toast.setAttribute("role", "status");
document.body.append(toast);
let toastTimer;
function notifySaved(message) {
  clearTimeout(toastTimer);
  toast.textContent = "✓ " + message;
  toastTimer = setTimeout(() => toast.textContent = "", 4000);
}

function showError(control, message) {
  document.getElementById("inlineError")?.remove();
  const error = document.createElement("div");
  error.id = "inlineError";
  error.setAttribute("role", "alert");
  control.after(error);
  error.textContent = message;
  control.focus();
  control.addEventListener("change", () => error.remove(), {once:true});
  control.addEventListener("blur", () => error.remove(), {once:true});
}
