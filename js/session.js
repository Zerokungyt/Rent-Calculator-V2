const firebaseConfig = window.rentFirebaseConfig;

function googleSpace(uid, store){
  const prefix = "rent:google:" + encodeURIComponent(uid) + ":";
  function key(name){
    if(!name.startsWith("rent:v2:")) throw new Error("Invalid key");
    return prefix + name.slice(8);
  }
  return {
    getItem:name=>store.getItem(key(name)),
    setItem:(name,value)=>store.setItem(key(name),value),
    removeItem:name=>store.removeItem(key(name)),
    keys(){
      return Object.keys(store).filter(k=>k.startsWith(prefix))
        .map(k=>"rent:v2:"+k.slice(prefix.length));
    }
  };
}

function googleError(code){
  switch(code){
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request": return "ยกเลิกการเข้าสู่ระบบแล้ว";
    case "auth/unauthorized-domain": return "โดเมนนี้ยังไม่ได้รับอนุญาตใน Firebase Authentication";
    case "auth/popup-blocked": return "กรุณาอนุญาตหน้าต่างป๊อปอัปแล้วลองใหม่";
    case "auth/operation-not-allowed": return "ยังไม่ได้เปิดใช้ Google ใน Firebase Authentication";
    default: return "เชื่อมต่อ Google ไม่สำเร็จ ตรวจสอบเครือข่ายแล้วลองใหม่";
  }
}

async function connectGoogle(){
  if (!firebaseConfig) throw new Error("Firebase unavailable");
  const [app, sdk] = await Promise.all([
    import("https://www.gstatic.com/firebasejs/12.7.0/firebase-app.js"),
    import("https://www.gstatic.com/firebasejs/12.7.0/firebase-auth.js")
  ]);
  const auth = sdk.getAuth(app.initializeApp(firebaseConfig));
  await sdk.setPersistence(auth,sdk.browserSessionPersistence);
  return {
    watch:(callback,fail)=>sdk.onAuthStateChanged(auth,callback,fail),
    login:()=>sdk.signInWithPopup(auth,new sdk.GoogleAuthProvider()),
    logout:()=>sdk.signOut(auth)
  };
}

const rentAuth = {
  loginPage: document.body.hasAttribute("data-login"),
  provider: null,
  user: null,
  logout: null,
  loading: true,
  get authenticated(){ return this.provider !== null; }
};
const googleMarker = "rent:google:active";

let rentStore, rentSession;

async function startRent(){
  const status = document.querySelector("#authStatus");
  const button = document.querySelector("#googleLogin");
  const root = location.pathname.includes("/records/") ? "../" : "";
  const expected = sessionStorage.getItem(googleMarker);
  const local = !expected && sessionStorage.getItem("rent:v2:loggedIn")==="true";
  function leave(){
    document.body.inert = true;
    sessionStorage.removeItem(googleMarker);
    location.replace(root+"index.html");
  }
  if(!button && !local && !expected) return leave();
  if(button && local) return location.replace("dashboard.html");

  if(!local){
    try {
      const google = await withTimeout(connectGoogle());
      rentAuth.logout = google.logout;
      const user = await withTimeout(new Promise((resolve,reject)=>{
        let initial = true;
        google.watch(next=>{
          if(initial){
            initial = false;
            resolve(next);
          } else if(!button && next?.uid!==expected) leave();
        },reject);
      }));
      if(button){
        if(user && expected && user.uid===expected) return location.replace("dashboard.html");
        sessionStorage.removeItem(googleMarker);
        if(user) await withTimeout(google.logout());
        status.textContent = "";
        button.disabled = false;
        button.onclick = async ()=>{
          button.disabled = true;

          status.textContent = "กำลังเข้าสู่ระบบด้วย Google…";
          try {
            const result = await google.login();
            sessionStorage.setItem(googleMarker,result.user.uid);
            location.replace("dashboard.html");
          } catch(error){
            status.textContent = googleError(error.code);
            button.disabled = false;

          }
        };
        return;
      }
      if(!user || user.uid!==expected || !expected) return leave();
      rentAuth.user = user;
    } catch(error){
      status.textContent = googleError(error.code);
      if(button){
        button.disabled = false;
        button.onclick = ()=>location.reload();
        button.textContent = "ลองเชื่อมต่อ Google อีกครั้ง";
      } else {
        document.body.inert = false;
        const back = document.createElement("a");
        back.href = root+"index.html";
        back.textContent = " กลับหน้าเข้าสู่ระบบ";
        status.append(back);
      }
      return;
    }
  }

  rentAuth.provider = local ? "owner" : "google";
  rentStore = local ? localStorage : googleSpace(rentAuth.user.uid,localStorage);
  rentSession = local ? sessionStorage : googleSpace(rentAuth.user.uid,sessionStorage);
  if(rentAuth.user && document.querySelector(".settings")){
    document.querySelector("main > .notice").textContent = "ชื่อและรูปที่แก้ไขใช้เฉพาะในแอปบนเบราว์เซอร์นี้ บัญชี Google ของคุณจะไม่เปลี่ยนแปลง";
    const usernameLabel = document.querySelector("#profile [name=username]").parentElement;
    usernameLabel.textContent = "อีเมล Google";
    const email = document.createElement("input");
    email.readOnly = true;
    email.value = rentAuth.user.email || "";
    usernameLabel.append(email);
    document.getElementById("security").remove();
    document.getElementById("verification").remove();
    document.getElementById("googleDetails").hidden = false;
  }
  for(const pending of document.querySelectorAll("script[data-page]")){
    if(rentAuth.user && pending.hasAttribute("data-owner")) continue;
    const script = document.createElement("script");
    if(pending.dataset.page){
      const loaded = new Promise((resolve,reject)=>{
        script.onload = resolve;
        script.onerror = reject;
      });
      script.src = pending.dataset.page;
      pending.replaceWith(script);
      await loaded;
    } else {
      script.textContent = pending.textContent;
      pending.replaceWith(script);
    }
  }
  document.dispatchEvent(new Event("rent-ready"));
  status.remove();
  document.body.inert = false;
  document.querySelector("main").hidden = false;
}
window.addEventListener("pageshow",event=>{
  if(event.persisted) location.reload();
});
async function withTimeout(task){
  let timer;
  try {
    return await Promise.race([task,new Promise((_,reject)=>{
      timer = setTimeout(()=>reject(new Error("Firebase initialization timed out")),10000);
    })]);
  } finally {
    clearTimeout(timer);
  }
}

document.addEventListener("DOMContentLoaded",async ()=>{
  const status = document.querySelector("#authStatus");
  try {
    await startRent();
  } catch(error){
    console.error("Rent initialization failed",error);
    document.body.inert = false;
    status.textContent = "โหลดหน้าไม่สำเร็จ กรุณาลองใหม่ ";
    const retry = document.createElement("a");
    retry.href = location.href;
    retry.textContent = "โหลดใหม่";
    status.append(retry);
  } finally {
    rentAuth.loading = false;
    status.setAttribute("aria-busy","false");
  }
});
