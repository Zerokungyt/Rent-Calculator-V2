(() => {
  const key = "rent:v2:ui:appearance";
  const system = matchMedia("(prefers-color-scheme: dark)");
  const modes = ["light", "system", "dark"];
  let mode = "system";
  function readMode() {
    try {
      const saved = localStorage.getItem(key);
      return modes.includes(saved) ? saved : "system";
    } catch {
      return mode;
    }
  }

  function apply() {
    document.documentElement.dataset.theme = mode === "system"
      ? (system.matches ? "dark" : "light") : mode;
    document.querySelector(".theme-switch")?.setAttribute("aria-pressed", String(document.documentElement.dataset.theme === "dark"));
    document.querySelectorAll("[data-theme-picker] input").forEach(input => {
      input.checked = input.value === mode;
    });
  }
  function sync() {
    mode = readMode();
    apply();
  }

  sync();
  window.addEventListener("pageshow", sync);
  document.addEventListener("prerenderingchange", sync);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) sync();
  });
  window.addEventListener("storage", event => {
    if (event.key === key || event.key === null) sync();
  });
  system.addEventListener("change", () => {
    if (mode === "system") apply();
  });


  function choose(value) {
    mode = value;
    apply();
    try { localStorage.setItem(key,mode); } catch {}
  }

  window.mountAppearance = () => {
    const icons = [
      '<circle cx="12" cy="12" r="4"/><path d="M12 1v4m0 14v4M1 12h4m14 0h4M4 4l3 3m10 10 3 3M4 20l3-3M17 7l3-3"/>',
      '<rect x="2" y="4" width="20" height="14" rx="2"/><path d="M12 18v3m-5 0h10"/>',
      '<path d="M21 14A9.5 9.5 0 0 1 10 3a9.5 9.5 0 1 0 11 11Z"/>'
    ];
    const toggle = document.querySelector(".theme-switch");
    toggle.innerHTML = [icons[0],icons[2]].map(icon =>
      `<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" fill="none">${icon}</svg>`
    ).join("");
    toggle.onclick = () => choose(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
    document.querySelectorAll("[data-theme-picker]").forEach((picker,index) => {
      picker.innerHTML = '<fieldset><legend>รูปลักษณ์</legend>' + modes.map((value,i) =>
        `<label><input type="radio" name="appearance-${index}" value="${value}" aria-label="${value}">
         <svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" fill="none">${icons[i]}</svg>
         ${["Light","System","Dark"][i]}</label>`
      ).join("") + "</fieldset>";
      picker.onchange = event => choose(event.target.value);
    });
    apply();
  };
})();
