const creatingOwner = canCreateOwner();
if (creatingOwner) {
  document.querySelector("#ownerLogin").textContent = "Create local owner account";
  document.querySelector("#password").autocomplete = "new-password";
}

if (sessionStorage.getItem("rent:v2:signedOut")) {
  document.getElementById("feedback").textContent = "ออกจากระบบสำเร็จ";
  sessionStorage.removeItem("rent:v2:signedOut");
}

async function login() {
  const form = document.querySelector("form");
  const error = document.getElementById("error");
  error.style.display = "none";
  form.querySelector("#ownerLogin").disabled = true;
  try {
    const before = localStorage.getItem(profileKey);
    const profile = readProfile();
    const password = form.elements.password.value;
    if (creatingOwner) {
      if (!canCreateOwner() || !navigator.locks) throw new Error();
      profile.name = profile.username = form.elements.username.value.trim();
      if (!profile.username || !password.trim()) {
        error.textContent = "Enter a username and password";
        error.style.display = "block";
        return;
      }
      await setPassword(profile, password);
      await navigator.locks.request(profileKey, () => {
        if (!canCreateOwner()) throw new Error();
        saveProfile(null, profile);
      });
    } else if (form.elements.username.value.trim() !== profile.username ||
        !await matchesPassword(profile, password)) {
      error.textContent = "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง";
      error.style.display = "block";
      return;
    }
    if (!creatingOwner && !profile.hash) {
      await setPassword(profile, password.trim());
      saveProfile(before, profile);
    }
    if (readProfile().hash !== profile.hash) throw new Error();
    sessionStorage.removeItem("rent:google:active");
    sessionStorage.setItem("rent:v2:loggedIn", "true");
    location.replace("dashboard.html");
  } catch {
    error.textContent = "ตรวจสอบพื้นที่จัดเก็บและใช้ HTTPS หรือ localhost";
    error.style.display = "block";
  } finally {
    form.querySelector("#ownerLogin").disabled = false;
  }
}
