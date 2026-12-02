(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var panels = ["main-menu", "settings-panel", "about-panel", "pause-panel"];
  var language = "de";

  var text = {
    de: {
      eyebrow: "DEINE SUPERMARKT-SIMULATION", tagline: "Dein Markt. Deine Geschichte.",
      play: "NEUES SPIEL", settings: "EINSTELLUNGEN", about: "ÜBER MARKTIVO",
      language: "Sprache", difficulty: "Schwierigkeit", relaxed: "Entspannt",
      normal: "Normal", hard: "Anspruchsvoll", back: "ZURÜCK",
      aboutText: "Baue deinen eigenen Supermarkt auf, richte ihn ein und führe ihn Schritt für Schritt zum Erfolg.",
      prototypeNote: "Dies ist der erste spielbare Technik-Prototyp. Viele Spielsysteme kommen später hinzu.",
      paused: "PAUSE", resume: "WEITERSPIELEN", mainMenu: "HAUPTMENÜ",
      cash: "KONTO", day: "TAG", time: "UHRZEIT",
      controls: "WASD: Bewegen · Mausrad: Zoom · ESC: Menü"
    },
    en: {
      eyebrow: "YOUR SUPERMARKET SIMULATION", tagline: "Your store. Your story.",
      play: "NEW GAME", settings: "SETTINGS", about: "ABOUT MARKTIVO",
      language: "Language", difficulty: "Difficulty", relaxed: "Relaxed",
      normal: "Normal", hard: "Challenging", back: "BACK",
      aboutText: "Build your own supermarket, design it and grow your business step by step.",
      prototypeNote: "This is the first playable technology prototype. More game systems will follow.",
      paused: "PAUSED", resume: "RESUME GAME", mainMenu: "MAIN MENU",
      cash: "BALANCE", day: "DAY", time: "TIME",
      controls: "WASD: Move · Mouse wheel: Zoom · ESC: Menu"
    }
  };

  function showPanel(id) {
    panels.forEach(function (panelId) { $(panelId).classList.toggle("hidden", panelId !== id); });
  }
  function setGameVisible(visible) {
    $("game-hud").classList.toggle("hidden", !visible);
  }
  function translate() {
    var dictionary = text[language];
    document.documentElement.lang = language;
    document.querySelectorAll("[data-i18n]").forEach(function (element) {
      var key = element.getAttribute("data-i18n");
      if (dictionary[key]) element.textContent = dictionary[key];
    });
  }
  function toast(message) {
    var element = $("toast");
    element.textContent = message;
    element.classList.remove("hidden");
    window.setTimeout(function () { element.classList.add("hidden"); }, 2400);
  }

  $("play-button").addEventListener("click", function () {
    window.marktivoGameStarted = true;
    window.marktivoPaused = false;
    var managementBar = document.getElementById("mv-management-ui");
    if (managementBar) { managementBar.classList.add("playing"); managementBar.style.display = "block"; managementBar.style.visibility = "visible"; managementBar.style.opacity = "1"; var topBar = managementBar.querySelector(".mv-bar"); if (topBar) { topBar.style.display = "flex"; topBar.style.visibility = "visible"; } }
    panels.forEach(function (id) { $(id).classList.add("hidden"); });
    setGameVisible(true);
    toast(language === "de" ? "Willkommen bei MARKTIVO!" : "Welcome to MARKTIVO!");
  });
  $("settings-button").addEventListener("click", function () { showPanel("settings-panel"); });
  $("about-button").addEventListener("click", function () { showPanel("about-panel"); });
  $("settings-back").addEventListener("click", function () {
    showPanel(window.marktivoGameStarted ? "pause-panel" : "main-menu");
  });
  $("about-back").addEventListener("click", function () { showPanel("main-menu"); });
  $("pause-button").addEventListener("click", function () {
    window.marktivoPaused = true;
    showPanel("pause-panel");
  });
  $("resume-button").addEventListener("click", function () {
    window.marktivoPaused = false;
    panels.forEach(function (id) { $(id).classList.add("hidden"); });
  });
  $("pause-settings-button").addEventListener("click", function () { showPanel("settings-panel"); });
  $("main-menu-button").addEventListener("click", function () {
    window.marktivoPaused = true;
    window.marktivoGameStarted = false;
    setGameVisible(false);
    showPanel("main-menu");
  });
  $("language-select").addEventListener("change", function (event) {
    language = event.target.value;
    translate();
  });
  $("difficulty-select").addEventListener("change", function (event) {
    var names = { relaxed: "Entspannt", normal: "Normal", hard: "Anspruchsvoll" };
    toast(language === "de" ? "Schwierigkeit: " + names[event.target.value] : "Difficulty: " + event.target.options[event.target.selectedIndex].text);
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && window.marktivoGameStarted) {
      var target = event.target;
      if (target && (/INPUT|TEXTAREA|SELECT/.test(target.tagName) || target.isContentEditable)) return;
      event.preventDefault();
      event.stopPropagation();
      var pauseOpen = !$("pause-panel").classList.contains("hidden");
      if (pauseOpen) {
        window.marktivoPaused = false;
        panels.forEach(function (id) { $(id).classList.add("hidden"); });
      } else {
        window.marktivoPaused = true;
        showPanel("pause-panel");
      }
    }
  }, true);

  translate();
}());