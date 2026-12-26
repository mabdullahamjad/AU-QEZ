const byId = id => document.getElementById(id);
const statusBox = byId("status");
const controls = document.querySelectorAll("main input, main select");
const storage = chrome.storage.sync;
let tabId;

function settings() {
  return {
    ratingMode: byId("ratingMode").value,
    commentText: byId("commentText").value.trim() || "Good",
    autoSubmit: byId("autoSubmit").checked,
    autoRun: byId("autoRun").checked
  };
}

function showBatch(running) {
  byId("stop").hidden = !running;
  byId("fill").hidden = running;
  document.querySelector("section").hidden = running;
  for (const control of controls) control.disabled = running;
}

async function send(action) {
  const message = { action, settings: settings() };
  try {
    const response = await chrome.tabs.sendMessage(tabId, message, { frameId: 0 });
    showBatch(response.running);
    statusBox.textContent = response.message;
  } catch {
    statusBox.textContent = "Open or refresh an AU QEC form, then reopen the extension.";
  }
}

async function init() {
  const buttons = document.querySelectorAll("button");
  for (const button of buttons) button.disabled = true;
  try {
    const saved = await storage.get(["ratingMode", "commentText", "autoSubmit", "autoRun"]);
    for (const control of controls) {
      if (control.id in saved) {
        const prop = control.type === "checkbox" ? "checked" : "value";
        control[prop] = saved[control.id];
      }
      control.addEventListener("change", () => storage.set(settings()));
    }
    if (!byId("ratingMode").value) byId("ratingMode").value = "1";
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    tabId = tab.id;
    await send("status");
    for (const button of buttons) {
      button.onclick = () => send(button.id);
      button.disabled = false;
    }
  } catch {
    statusBox.textContent = "Could not load AU Q-EZ. Reload the extension and try again.";
  }
}

init();
