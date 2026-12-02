(function () {
  "use strict";
  const $ = id => document.getElementById(id);
  let currentUser = null;
  let syncTimer = null;
  let syncing = false;
  let queuedSave = null;
  let saveDeleted = false;

  async function api(path, options = {}) {
    const response = await fetch(path, {
      method: options.method || "GET",
      credentials: "same-origin",
      headers: options.body ? { "Content-Type": "application/json" } : {},
      body: options.body ? JSON.stringify(options.body) : undefined
    });
    let data = {};
    try { data = await response.json(); } catch (_) {}
    if (!response.ok) {
      const error = new Error(data.error || "REQUEST_FAILED");
      error.status = response.status;
      error.diagnostic = data.diagnostic || "";
      throw error;
    }
    return data;
  }
  function message(text, isError) {
    const node = $("account-message");
    node.textContent = text;
    node.classList.toggle("error", !!isError);
  }
  function showAccountPanel(show) {
    $("account-panel").classList.toggle("hidden", !show);
  }
  function setSignedIn(user) {
    currentUser = user || null;
    $("account-status").textContent = user ? "Angemeldet als " + user.username : "Nicht angemeldet";
    $("account-open").textContent = user ? "KONTO" : "ANMELDEN";
    $("account-status-detail").textContent = user
      ? "Du bist als " + user.username + " angemeldet. Dein Spielstand wird online gespeichert."
      : "Konto erstellen oder anmelden, um deinen Spielstand online zu speichern.";
    if (user) $("cloud-save-status").textContent = "Angemeldet – Online-Spielstand wird geprüft …";
    else $("cloud-save-status").textContent = "Melde dich an, um online zu speichern";
    $("account-logout").classList.toggle("hidden", !user);
    $("account-delete-save").classList.toggle("hidden", !user);
    $("account-auth-form").classList.toggle("hidden", !!user);
    $("account-user-actions").classList.toggle("hidden", !user);
  }
  async function uploadSave(save) {
    if (!currentUser || !save) return;
    await api("/api/save", { method: "PUT", body: { save } });
    $("cloud-save-status").textContent = "Online-Spielstand synchronisiert";
  }
  function queueSave(save) {
    if (!currentUser) return;
    saveDeleted = false;
    queuedSave = JSON.parse(JSON.stringify(save));
    $("cloud-save-status").textContent = "Speichern …";
    clearTimeout(syncTimer);
    syncTimer = setTimeout(async () => {
      if (syncing || !queuedSave) return;
      syncing = true;
      const snapshot = queuedSave;
      queuedSave = null;
      try { await uploadSave(snapshot); }
      catch (_) { queuedSave = snapshot; $("cloud-save-status").textContent = "Synchronisierung fehlgeschlagen – wird erneut versucht"; }
      finally { syncing = false; }
    }, 900);
  }
  async function syncAfterLogin() {
    const result = await api("/api/save");
    if (result.save) {
      if (window.marktivoManagement) window.marktivoManagement.replaceState(result.save);
      $("cloud-save-status").textContent = "Online-Spielstand geladen";
    } else if (window.marktivoManagement) {
      await uploadSave(window.marktivoManagement.state());
      $("cloud-save-status").textContent = "Lokaler Spielstand erstmals online gespeichert";
    }
  }
  async function checkSession() {
    let result;
    try {
      result = await api("/api/auth/me");
    } catch (_) {
      setSignedIn(null);
      $("cloud-save-status").textContent = "Melde dich an, um online zu speichern";
      return;
    }
    if (!result.user) {
      setSignedIn(null);
      $("cloud-save-status").textContent = "Melde dich an, um online zu speichern";
      return;
    }
    setSignedIn(result.user);
    try {
      await syncAfterLogin();
    } catch (error) {
      $("cloud-save-status").textContent = "Angemeldet als " + result.user.username + " – Online-Spielstand konnte nicht geladen werden.";
      console.error("MARKTIVO cloud save sync failed:", error);
    }
  }

  $("account-open").addEventListener("click", () => showAccountPanel(true));
  $("account-close").addEventListener("click", () => showAccountPanel(false));
  $("account-auth-form").addEventListener("submit", async event => {
    event.preventDefault();
    const username = $("account-username").value.trim();
    const password = $("account-password").value;
    const mode = document.querySelector('input[name="account-mode"]:checked').value;
    const button = $("account-submit");
    button.disabled = true;
    try {
      const result = await api(mode === "register" ? "/api/auth/register" : "/api/auth/login", { method: "POST", body: { username, password } });
      setSignedIn(result.user);
      $("account-password").value = "";
      message(mode === "register" ? "Konto erstellt. Willkommen bei MARKTIVO!" : "Erfolgreich angemeldet.", false);
      try {
        await syncAfterLogin();
      } catch (_) {
        $("cloud-save-status").textContent = "Konto aktiv, aber Online-Spielstand konnte nicht synchronisiert werden.";
        message("Konto erfolgreich erstellt bzw. Anmeldung erfolgreich. Die Spielstand-Synchronisierung hat noch ein Problem.", true);
      }
    } catch (error) {
      const messages = {
        DATABASE_NOT_CONFIGURED: "Die Online-Datenbank ist noch nicht eingerichtet.",
        USERNAME_INVALID: "Benutzername: 3–20 Zeichen, nur Buchstaben, Zahlen und _.",
        PASSWORD_INVALID: "Das Passwort muss 10–128 Zeichen lang sein.",
        USERNAME_TAKEN: "Dieser Benutzername ist bereits vergeben.",
        DATABASE_NOT_CONFIGURED: "Die D1-Datenbankbindung DB fehlt im veröffentlichten Worker.",
        DATABASE_SETUP_INCOMPLETE: "Die D1-Tabellen fehlen. Bitte migrations/0001_accounts_and_saves.sql im SQL-Editor ausführen.",
        DATABASE_SCHEMA_MISMATCH: "Die D1-Tabellen haben nicht die erwartete Struktur. Bitte Migration prüfen.",
        SERVER_ERROR: "Der Server konnte die Anfrage nicht verarbeiten.",
        LOGIN_FAILED: "Benutzername oder Passwort ist falsch."
      };
      message((messages[error.message] || "Anmeldung fehlgeschlagen. Bitte versuche es erneut.") + (error.diagnostic ? " (" + error.diagnostic + ")" : ""), true);
    } finally { button.disabled = false; }
  });
  $("account-logout").addEventListener("click", async () => {
    try { await api("/api/auth/logout", { method: "POST" }); } catch (_) {}
    setSignedIn(null);
    message("Du wurdest abgemeldet.", false);
  });
  $("account-delete-save").addEventListener("click", async () => {
    if (!currentUser) return;
    if (!window.confirm("Möchtest du deinen ONLINE-Spielstand wirklich unwiderruflich löschen? Dein Konto bleibt bestehen und ein neuer Spielstand kann später angelegt werden.")) return;
    try {
      await api("/api/save", { method: "DELETE" });
      saveDeleted = true;
      queuedSave = null;
      clearTimeout(syncTimer);
      if (window.marktivoManagement) window.marktivoManagement.resetState();
      message("Dein Online-Spielstand wurde gelöscht.", false);
      $("cloud-save-status").textContent = "Noch kein Online-Spielstand vorhanden";
    } catch (_) { message("Der Spielstand konnte nicht gelöscht werden.", true); }
  });

  window.marktivoAccount = { queueSave, isSignedIn: () => !!currentUser };
  window.setInterval(() => { if (currentUser && !saveDeleted && window.marktivoManagement) queueSave(window.marktivoManagement.state()); }, 15000);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden" && currentUser && window.marktivoManagement) queueSave(window.marktivoManagement.state()); });
  window.addEventListener("load", checkSession);
})();