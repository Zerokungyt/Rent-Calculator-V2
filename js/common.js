// common.js

function requireLogin() {
  if (!rentAuth.authenticated) {
    window.location.href = (location.pathname?.includes("/records/") ? "../index.html" : "index.html");
  }
}

function goDashboard() {
  window.location.href = "../dashboard.html";
}

function logout() {
  ["loggedIn","year","quarter","month"].forEach(key => sessionStorage.removeItem("rent:v2:" + key));
  window.location.href = (location.pathname?.includes("/records/") ? "../index.html" : "index.html");
}
