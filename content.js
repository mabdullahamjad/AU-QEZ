// Keep only progress in this tab across QEC postbacks. Never save form answers here.
const batchKey = "au-qez-progress";
const autoKey = "au-qez-filled:" + location.pathname + location.search;
const names = { course: "Course", teacher: "Teacher", online: "Online learning" };
let batch = readProgress();
let timer;
let dismiss;
let autoTimer;
let settings;

function readProgress() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(batchKey));
    if (saved && ["all", "current"].includes(saved.mode) && Array.isArray(saved.done)
        && Date.now() - saved.time < 120000) return saved;
  } catch {
    // A blocked or stale session must not start a batch.
  }
  return null;
}

function banner(text) {
  clearTimeout(dismiss);
  let box = document.getElementById("au-qez");
  if (!box) {
    box = document.createElement("aside");
    box.id = "au-qez";
    box.setAttribute("role", "status");
    box.style.cssText = `position:fixed;bottom:16px;right:16px;z-index:2147483647;
      background:#0b3b71;color:white;padding:12px;border-radius:9px;max-width:360px;
      font:14px/1.4 system-ui,sans-serif;box-shadow:0 4px 20px #0003`;
    document.body.append(box);
  }
  box.textContent = "AU Q-EZ · " + text;
  if (batch) {
    const stop = document.createElement("button");
    stop.type = "button";
    stop.textContent = "Stop";
    stop.style.cssText = "background:#b42332;color:white;border:0;border-radius:5px;padding:5px 9px;margin-left:9px;cursor:pointer";
    stop.onclick = () => finish("Stopped.");
    box.append(stop);
  } else {
    dismiss = setTimeout(() => box.remove(), 7000);
  }
}

function finish(message) {
  clearTimeout(timer);
  batch = null;
  sessionStorage.removeItem(batchKey);
  banner(message);
  return message;
}

function saveProgress() {
  batch.time = Date.now();
  sessionStorage.setItem(batchKey, JSON.stringify(batch));
}

function navigate(type) {
  const next = Object.keys(forms).find(key => !batch.done.includes(key));
  if (!next) {
    const missing = batch.skipped.length ? " Unavailable: " + batch.skipped.join(", ") + "." : "";
    return finish("Submit clicks: " + batch.count + "." + missing);
  }
  const link = findLink(next) || (type !== "home" && findLink("home"));
  if (!link) {
    batch.skipped.push(names[next]);
    batch.done.push(next);
    return navigate(type);
  }
  const route = type + ">" + next;
  if (batch.route === route) return finish("Navigation did not advance. Check the portal.");
  batch.route = route;
  batch.last = null;
  saveProgress();
  banner("Opening " + names[next] + "…");
  timer = setTimeout(() => {
    link.click();
    timer = setTimeout(step, 2500);
  }, 500);
}

function step(attempt = 0) {
  if (!batch) return;
  const type = pageType();
  if (!type && attempt < 4) {
    timer = setTimeout(() => step(attempt + 1), 700);
    return;
  }
  if (!type) return finish("Open a QEC evaluation first.");
  if (batch.mode === "current" && batch.type !== type) return finish("The evaluation changed. Batch stopped.");
  if (type === "home") return navigate(type);

  const { select, options, left } = subjectList();
  if (left === 0 || (select && !options.length && left === null)) {
    if (batch.mode === "current") return finish("No subjects left. Submit clicks: " + batch.count + ".");
    if (!batch.done.includes(type)) batch.done.push(type);
    return navigate(type);
  }
  batch.route = null;
  const current = select?.selectedOptions[0];
  if (select && !options.includes(current) && options.length) {
    const target = type + ":" + options[0].value;
    if (target === batch.selecting || target === batch.last) {
      return finish("The subject list did not advance. Check the form before retrying.");
    }
    batch.selecting = target;
    saveProgress();
    banner(names[type] + " · Selecting " + options[0].text.trim().slice(0, 36));
    select.value = options[0].value;
    select.dispatchEvent(new Event("change", { bubbles: true }));
    timer = setTimeout(step, 1400);
    return;
  }
  batch.selecting = null;

  const groups = questions();
  if (!groups.length || (select && !options.length)) {
    if (attempt >= 10) return finish("Questions did not load. Check the selected subject.");
    timer = setTimeout(() => step(attempt + 1), 900);
    return;
  }

  const subject = type + ":" + (current?.value || "single");
  if (batch.last === subject) return finish("Same subject after submission. Check the form before retrying.");
  const result = fillForm(groups, settings);
  if (result.error) return finish(result.error);
  if (!result.button) return finish("Filled. No submit button found. Review the form.");
  banner(names[type] + " · " + (left === null ? "" : left + " left · ") + "Submitting…");
  timer = setTimeout(() => {
    if (findSubmit(result.button.form || document) !== result.button) return finish("The form changed. Review it before submitting.");
    batch.last = subject;
    batch.count++;
    saveProgress();
    result.button.click();
    // Full page loads resume from storage. An in-place update resumes here.
    timer = setTimeout(step, 2200);
  }, 450);
}

function fillSingle(options) {
  if (!forms[pageType()]) return "Open a course, teacher or online learning evaluation first.";
  const result = fillForm(questions(), options);
  if (result.error) return result.error;
  const message = "Filled " + result.count + " questions. ";
  if (!options.autoSubmit) return message + "Review before submitting.";
  if (!result.button) return message + "No submit button found.";
  timer = setTimeout(() => {
    if (findSubmit(result.button.form || document) === result.button) result.button.click();
    else banner("The form changed. Review it before submitting.");
  }, 450);
  return message + "Submission scheduled.";
}

function command(action, options) {
  if (action === "status") return batch ? "Batch in progress." : "";
  clearTimeout(autoTimer);
  if (action === "stop") return finish("Stopped.");
  if (batch) return "A batch is already running.";
  clearTimeout(timer);
  if (action === "fill") return fillSingle(options);
  const type = pageType();
  if (!type || (action === "current" && type === "home")) return "Open a QEC evaluation first.";
  if (!["all", "current"].includes(action)) return "";
  settings = options;
  batch = { mode: action, type, done: [], skipped: [], count: 0 };
  saveProgress();
  timer = setTimeout(step, 150);
  return "Batch started. Watch the status on the page.";
}

chrome.runtime.onMessage.addListener(({ action, settings: options }, sender, respond) => {
  if (sender.id !== chrome.runtime.id) return;
  const message = command(action, options);
  respond({ running: Boolean(batch), message });
});

const defaults = { ratingMode: "1", commentText: "Good", autoRun: false, autoSubmit: true };
const previous = batch;
chrome.storage.sync.get(defaults).then(saved => {
  if (batch !== previous) return;
  if (batch) {
    settings = saved;
    timer = setTimeout(step, 650);
  } else if (saved.autoRun && !sessionStorage.getItem(autoKey)) {
    autoTimer = setTimeout(() => {
      if (!forms[pageType()] || !questions().some(group => !group.some(radio => radio.checked))) return;
      sessionStorage.setItem(autoKey, "1");
      banner(fillSingle(saved));
    }, 1200);
  }
});
