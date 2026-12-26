// The two content scripts share an isolated JavaScript context in the QEC tab.
const forms = {
  course: /(?:student\s+)?course evaluation/i,
  teacher: /teacher evaluation/i,
  online: /online learning/i
};
const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
const visible = el => el.getClientRects().length > 0 && getComputedStyle(el).visibility === "visible";
const label = el => (el.innerText || el.value || "").trim().replace(/\s+/g, " ");

function pageType() {
  const text = document.body.innerText;
  const types = Object.keys(forms);
  const hasFields = document.querySelector('select,input[type="radio"]');
  const welcome = /welcome to quality enhancement cell|must fill all proformas/i.test(text);
  if (!hasFields && welcome) return "home";
  for (const selector of ["h1,h2,h3,h4,.page-title,.panel-title,.card-title", "b,strong,font,span"]) {
    for (const el of all(selector)) {
      if (el.closest("a,nav,header,.navbar,.menu,#au-qez") || !visible(el)) continue;
      const title = label(el);
      const type = types.find(key => forms[key].test(title));
      if (type) return type;
    }
  }
  const url = location.pathname.toLowerCase();
  if (hasFields) {
    const type = types.find(key => url.includes(key));
    if (type) return type;
  }
  if (welcome || types.some(findLink)) return "home";
  return null;
}

function findLink(type) {
  const pattern = type === "home" ? /proformas/i : forms[type];
  return all("a[href]").find(link => {
    if (!pattern.test(label(link)) || !visible(link)) return false;
    // ASP.NET menus can use a postback rather than an ordinary link.
    return link.origin === location.origin || /^javascript:\s*__doPostBack\(/i.test(link.href);
  });
}

function subjectList() {
  const selects = all("select").filter(el => !el.disabled && visible(el));
  const select = selects.find(el =>
    /subject|course|teacher/i.test(el.name + " " + el.id) ||
    /select (subject|course|teacher)/i.test(el.closest("tr,.form-group,.row,div")?.innerText)
  ) || (selects.length === 1 && /select|choose/i.test(selects[0].options[0]?.text) ? selects[0] : null);

  const options = select ? Array.from(select.options).filter(opt =>
    !opt.disabled && !["", "0", "-1"].includes(opt.value.trim()) &&
    !/^[-\s]*(select|choose)\b/i.test(opt.text)
  ) : [];
  const count = document.body.innerText.match(/total\s+(?:courses?|teachers?|proformas?|forms?|subjects?)\s+left[\s:–=-]*(\d+)/i);
  return { select, options, left: count ? Number(count[1]) : null };
}

function questions() {
  const groups = new Map();
  for (const radio of all('input[type="radio"][name]')) {
    if (!radio.name || (!visible(radio) && !Array.from(radio.labels).some(visible))) continue;
    if (!groups.has(radio.name)) groups.set(radio.name, []);
    groups.get(radio.name).push(radio);
  }
  // Some QEC forms put an unanswered option before the four ratings.
  return Array.from(groups.values())
    .filter(group => group.length === 4 || group.length === 5)
    .map(group => group.slice(-4));
}

function pick(options, mode) {
  const enabled = option => option && !option.matches(":disabled");
  if (mode === "random-all") {
    const choices = options.filter(enabled);
    return choices[Math.floor(Math.random() * choices.length)];
  }
  if (mode === "random-ab") {
    const [a, b] = options;
    if (!enabled(a)) return enabled(b) ? b : null;
    return enabled(b) && Math.random() < 0.35 ? b : a;
  }
  const target = options[Number(mode) - 1];
  return enabled(target) ? target : null;
}

function findSubmit(root) {
  const buttons = all('button,input[type="submit"],input[type="button"]', root)
    .filter(btn => visible(btn) && !btn.matches(":disabled"));
  for (const pattern of [/^submit feedback$/i, /^submit\b/i, /^save\b/i]) {
    const match = buttons.find(btn => {
      const text = label(btn);
      return pattern.test(text) && !/draft|reset|cancel|save as|pdf|copy|preview|later/i.test(text);
    });
    if (match) return match;
  }
}

function fillForm(groups, settings) {
  if (!groups.length) return { error: "No A–D questions found. Select a subject first." };
  const root = groups[0][0].form || document;
  const targets = groups.map(group => pick(group, settings.ratingMode));
  if (targets.some(radio => !radio || !root.contains(radio))) {
    return { error: "A rating is unavailable. Check this form manually." };
  }
  for (const radio of targets) {
    if (!radio.checked) radio.click();
  }
  if (targets.some(radio => !radio.checked || !radio.isConnected)) {
    return { error: "Some answers did not stick. Check this form manually." };
  }
  for (const box of all('textarea,input[type="text"]', root)) {
    if (!visible(box) || box.matches(":disabled") || box.readOnly) continue;
    const hints = [box.name, box.id, box.placeholder, box.getAttribute("aria-label")].join(" ");
    if (box.tagName !== "TEXTAREA" && !/comment|feedback|remark/i.test(hints)) continue;
    box.value = settings.commentText.trim() || "Good";
    for (const type of ["input", "change", "blur"]) {
      box.dispatchEvent(new Event(type, { bubbles: true }));
    }
  }
  const button = findSubmit(root);
  button?.scrollIntoView({ block: "center", behavior: "smooth" });
  return { button, count: targets.length };
}
