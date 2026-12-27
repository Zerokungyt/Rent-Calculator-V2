const details = document.getElementById("profile");
const security = document.getElementById("security");
const verification = document.getElementById("verification");
const picker = document.getElementById("file");
const upload = document.getElementById("upload");
const removePhoto = document.getElementById("remove");

function passwordField(container, title, name, autocomplete) {
  const label = document.createElement("label");
  label.htmlFor = name;
  label.textContent = title;
  const row = document.createElement("div");
  row.className = "row";
  row.innerHTML = `<input required type="password" id="${name}" name="${name}" autocomplete="${autocomplete}">
    <button type="button" class="secondary" aria-controls="${name}">แสดง</button>`;
  const [input, toggle] = row.children;
  toggle.onclick = () => {
    input.type = input.type === "password" ? "text" : "password";
    toggle.textContent = input.type === "password" ? "แสดง" : "ซ่อน";
  };
  container.append(label, row);
  return input;
}

let verifyName;
const googleAccount = Boolean(rentAuth.user);
const accountKey = googleAccount ? overrideKey : profileKey;
function accountDetails(){
  return googleAccount ? googleProfile() : readProfile();
}

function syncPhoto() {
  const photo = accountDetails().photo;
  upload.textContent = photo ? "เปลี่ยนรูป" : "เพิ่มรูป";
  removePhoto.hidden = !photo;
  refreshIdentity();
}
function loadDetails() {
  const profile = accountDetails();
  details.elements.displayName.value = profile.name ?? "";
  if (googleAccount) return syncPhoto();
  details.elements.username.value = profile.username ?? "";
  verification.hidden = verifyName.disabled = true;
  syncPhoto();
}
window.addEventListener("storage", loadDetails);
window.addEventListener("pageshow", e => { if (e.persisted) loadDetails(); });
if (!googleAccount) details.elements.username.oninput = () => {
  verification.hidden = verifyName.disabled = details.elements.username.value.trim() === readProfile().username;
};

async function updateAccount(form, edit, success) {
  const status = form.querySelector("[role=status]");
  status.textContent = "";
  const fields = [...document.querySelectorAll(".settings button,.settings input")].filter(el => !el.disabled);
  fields.forEach(el => el.disabled = true);
  try {
    const before = rentStore.getItem(accountKey);
    const profile = googleAccount ? JSON.parse(before) || {} : readProfile();
    await edit(profile);
    if (googleAccount) {
      if (rentStore.getItem(accountKey) !== before || sessionStorage.getItem(googleMarker) !== rentAuth.user.uid)
        throw new Error("ข้อมูลเปลี่ยนแล้ว กรุณาโหลดใหม่");
      if (Object.keys(profile).length) rentStore.setItem(accountKey,JSON.stringify(profile));
      else rentStore.removeItem(accountKey);
    } else saveProfile(before, profile);
    syncPhoto();
    status.textContent = "";
    notifySaved(success);
  } catch (error) {
    status.textContent = error.name === "Error" ? error.message : "บันทึกไม่ได้ กรุณาตรวจสอบไฟล์และพื้นที่จัดเก็บ";
  } finally {
    fields.forEach(el => el.disabled = false);
    form.querySelectorAll(".row input").forEach(input => {
      input.value = "";
      input.type = "password";
      input.nextElementSibling.textContent = "แสดง";
    });
  }
}

if (googleAccount) {
  details.onsubmit = event => {
    event.preventDefault();
    return updateAccount(details, profile => {
      const name = details.elements.displayName.value.trim();
      if (!name || name.length > 50) throw new Error("กรุณากรอกชื่อไม่เกิน 50 ตัวอักษร");
      profile.name = name;
      details.elements.displayName.value = name;
    }, "บันทึกชื่อแล้ว");
  };
  document.getElementById("restoreGoogle").onclick = () => {
    askAction("คืนโปรไฟล์ Google?", "ล้างชื่อและรูปที่ตั้งไว้ในแอป", "คืนโปรไฟล์", async () => {
      await updateAccount(details, profile => {
        delete profile.name;
        delete profile.photo;
      }, "คืนโปรไฟล์แล้ว");
      loadDetails();
    });
  };
} else {
  security.hidden = false;
  verifyName = passwordField(verification, "รหัสผ่านปัจจุบันเพื่อเปลี่ยนชื่อผู้ใช้", "verifyName", "current-password");
  const submitPassword = security.querySelector("button");
  const current = passwordField(security, "รหัสผ่านปัจจุบัน", "current", "current-password");
  const nextPassword = passwordField(security, "รหัสผ่านใหม่", "nextPassword", "new-password");
  const repeat = passwordField(security, "ยืนยันรหัสผ่านใหม่", "repeat", "new-password");
  security.append(submitPassword);
  const passwordStatus = security.querySelector("[role=status]");
  if (passwordStatus) security.append(passwordStatus);

  async function verify(profile, password) {
    if (!await matchesPassword(profile, password)) throw new Error("รหัสผ่านปัจจุบันไม่ถูกต้อง");
  }

  details.onsubmit = async event => {
    event.preventDefault();
    await updateAccount(details, async profile => {
      profile.name = details.elements.displayName.value.trim();
      const username = details.elements.username.value.trim();
      if (!username || !profile.name) throw new Error("กรุณากรอกชื่อให้ครบ");
      if (username !== profile.username) {
        await verify(profile, verifyName.value);
        if (!profile.hash) await setPassword(profile, verifyName.value.trim());
        profile.username = username;
      }
    }, "บันทึกโปรไฟล์แล้ว");
    details.elements.username.oninput();
  };

  security.onsubmit = event => {
    event.preventDefault();
    updateAccount(security, async profile => {
      if (nextPassword.value !== repeat.value) throw new Error("รหัสผ่านใหม่ไม่ตรงกัน");
      if (!nextPassword.value.trim()) throw new Error("กรุณากรอกรหัสผ่านใหม่");
      await verify(profile, current.value);
      await setPassword(profile, nextPassword.value);
    }, "เปลี่ยนรหัสผ่านแล้ว");
  };

}

loadDetails();
upload.onclick = () => {
  const status = details.querySelector("[role=status]");
  status.textContent = "";
  try {
    if (picker.showPicker) picker.showPicker();
    else picker.click();
  } catch {
    status.textContent = "เปิดหน้าต่างเลือกรูปไม่ได้ กรุณาลองใหม่";
  }
};
removePhoto.onclick = () => {
  askAction("ลบรูปโปรไฟล์หรือไม่?", "ระบบจะแสดงอักษรย่อแทนรูปภาพ", "ลบรูป", async () => {
    await updateAccount(details, profile => {
      if (googleAccount) profile.photo = null;
      else delete profile.photo;
    }, "ลบรูปแล้ว");
    if (removePhoto.hidden) upload.focus();
  });
};
picker.onchange = () => {
  const file = picker.files[0];
  if (!file) return;
  picker.value = "";
  return updateAccount(details, async profile => {
    if (file.size > 8 * 1024 * 1024) throw new Error("เลือกรูปไม่เกิน 8 MB");
    if (!["image/jpeg","image/png","image/webp"].includes(file.type)) {
      throw new Error("เลือกรูป JPG, PNG หรือ WebP");
    }
    const image = await createImageBitmap(file);
    const size = Math.min(image.width, image.height);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    canvas.getContext("2d").drawImage(image, (image.width-size)/2, (image.height-size)/2,
      size,size,0,0,256,256);
    image.close();
    profile.photo = canvas.toDataURL("image/jpeg", 0.88);
  }, "บันทึกรูปแล้ว");
};
