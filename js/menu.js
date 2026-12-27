if (sessionStorage.getItem("rent:v2:loggedIn") !== "true") {
  location.href = "index.html";
}

function logout() {
  ["loggedIn","year","quarter","month"].forEach(key => sessionStorage.removeItem("rent:v2:" + key));
  location.href = "index.html";
}
