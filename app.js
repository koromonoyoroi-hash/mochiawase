"use strict";
const byId = id => document.getElementById(id);
// Fallback for older saved results without image paths.
const IMAGE_BY_NAME = {};
const PUBLIC_APP_URL = "https://koromonoyoroi-hash.github.io/mochiawase/";
let count = 5;
let characters = [];
let shareText = "";
let shareIntentUrl = "";
let duplicatesEnabled = false;
const duplicateToggle = byId("duplicates-toggle");
duplicateToggle.checked = duplicatesEnabled;
duplicateToggle.addEventListener("change", () => {
  duplicatesEnabled = duplicateToggle.checked;
});
const countButtons = [];
for (let n = 1; n <= 9; n++) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = n;
  button.setAttribute("aria-label", n + "人");
  button.addEventListener("click", () => selectCount(n));
  byId("counts").append(button);
  countButtons.push(button);
}
function selectCount(n) {
  count = n;
  countButtons.forEach((button, i) => {
    button.classList.toggle("selected", i + 1 === n);
    button.setAttribute("aria-pressed", String(i + 1 === n));
    button.disabled = characters.length > 0 && i + 1 > characters.length;
  });
}
function threshold(n) {
  if (n <= 2) return Infinity;
  if (n === 3) return 3;
  return Math.floor(n / 2) + 1;
}
function draw(pool, n, allowDuplicates = false) {
  if (allowDuplicates) {
    return Array.from({length: n}, () => pool[Math.floor(Math.random() * pool.length)]);
  }
  const copy = [...pool];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, n);
}
function findMatches(party) {
  const personalities = new Map(), races = new Map(), names = new Map();
  for (const character of party) {
    names.set(character.name, (names.get(character.name) || 0) + 1);
    for (const p of new Set(character.personalities)) {
      personalities.set(p, (personalities.get(p) || 0) + 1);
    }
    races.set(character.race, (races.get(character.race) || 0) + 1);
  }
  const limit = threshold(party.length);
  return {
    personalities: new Map([...personalities].filter(([, n]) => n >= limit)),
    races: new Map([...races].filter(([, n]) => n >= limit)),
    names: new Map([...names].filter(([, n]) => party.length >= 3 && n === party.length))
  };
}
function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
function isAllElderine(party) {
  return party.length > 0 && party.every(character => {
    const current = characters.find(c => c.name === character.name);
    return (character.elderine ?? current?.elderine) === true;
  });
}
function isElderineParty(party) {
  return party.length >= 5 && isAllElderine(party);
}
function render(party) {
  const matched = findMatches(party);
  byId("result-count").textContent = party.length + "人";
  const summary = byId("matches");
  summary.replaceChildren();
  for (const [label, values, kind] of [
    ["性格", matched.personalities, "personality"],
    ["種族", matched.races, "race"],
    ["使徒名", matched.names, "apostle-name"]
  ]) {
    for (const [name, n] of values) {
      const full = n === party.length;
      summary.append(element("span", "match-pill " + kind + (full ? " full" : ""),
        (full ? "✦ 全員一致 · " : "✦ ") + label + " " + name + " × " + n));
    }
  }
  if (!summary.childElementCount) summary.append(element("span", "no-match", "強調対象の一致はありません"));
  const cards = byId("cards");
  cards.replaceChildren();
  cards.style.setProperty("--party-size", party.length);
  const allElderine = isElderineParty(party);
  cards.classList.toggle("elderine-party", allElderine);
  party.forEach((character, index) => {
    const card = element("article", "card");
    card.style.setProperty("--i", index);
    const art = element("div", "card-art");
    const fallback = () => {
      art.replaceChildren(element("span", "art-placeholder", "✦"));
      art.setAttribute("aria-label", "画像なし");
    };
    const mappedImage = IMAGE_BY_NAME[character.name];
    const imagePath = mappedImage || character.image;
    if (imagePath) {
      const image = element("img", "");
      image.alt = "";
      image.addEventListener("error", fallback, {once: true});
      image.src = /^https?:\/\//i.test(imagePath) ? imagePath : "/" + imagePath.replace(/^\/+/, "");
      art.append(image);
    } else {
      fallback();
    }
    card.append(art, element("h3", matched.names.has(character.name) ? "matched-name" : "", character.name));
    const attributes = element("div", "attributes");
    const personality = element("div", "attribute-box personality");
    for (const p of character.personalities) {
      personality.append(element("span", "attribute-value" + (matched.personalities.has(p) ? " active" : ""), p));
    }
    const race = element("div", "attribute-box race" + (matched.races.has(character.race) ? " active" : ""), character.race);
    attributes.append(personality, race);
    card.append(attributes);
    cards.append(card);
  });
  if (allElderine) summary.append(element("span", "match-pill elderine-label", "🌈 全員エルダイン"));
  const names = party.map(character => character.name).join("  ");
  const highlights = [];
  for (const [label, values] of [["性格", matched.personalities], ["種族", matched.races]]) {
    for (const [name, n] of values) highlights.push(label + " " + name + " × " + n);
  }
  for (const [name, n] of matched.names) highlights.push("使徒名 " + name + " × " + n);
  if (allElderine) highlights.push("全員エルダイン × " + party.length);
  const shareLines = ["もち合わせで " + party.length + "人を召喚！  【被り：" + (duplicatesEnabled ? "あり" : "なし") + "】"];
  if (highlights.length) shareLines.push(highlights.join("、"));
  shareLines.push(names, PUBLIC_APP_URL, "#もち合わせ");
  shareText = shareLines.join("\n");
  const intent = new URL("https://twitter.com/intent/tweet");
  intent.searchParams.set("text", shareText);
  shareIntentUrl = intent.toString();
  byId("share-twitter").href = shareIntentUrl;
  byId("share-twitter").removeAttribute("aria-disabled");
  byId("share-twitter").tabIndex = 0;
  byId("results").hidden = false;
}
let displayedParty = null;
byId("share-twitter").addEventListener("click", event => {
  if (!displayedParty || byId("share-twitter").getAttribute("aria-disabled") === "true") {
    event.preventDefault();
    return;
  }
});
const previousParties = [];
function copyParty(party) {
  return party.map(c => ({...c, personalities: [...c.personalities]}));
}
function showResult(party) {
  if (displayedParty) previousParties.push(copyParty(displayedParty));
  displayedParty = copyParty(party);
  render(displayedParty);
  byId("result-back").disabled = previousParties.length === 0;
}
byId("result-back").addEventListener("click", () => {
  if (!previousParties.length) return;
  displayedParty = previousParties.pop();

  render(displayedParty);
  byId("result-back").disabled = previousParties.length === 0;
});
const HISTORY_KEY = "shito-gacha-history-v1";
const HISTORY_LIMIT = 100;
let summonHistory = readHistory();
function readHistory() {
  try {
    const stored = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
    if (!Array.isArray(stored)) return [];
    return stored.filter(entry =>
      entry && Number.isFinite(entry.time) && Array.isArray(entry.party) &&
      entry.party.length >= 1 && entry.party.length <= 9 &&
      entry.party.every(c => c && typeof c.name === "string" &&
        Array.isArray(c.personalities) && c.personalities.every(p => typeof p === "string") &&
        typeof c.race === "string")
    ).slice(0, HISTORY_LIMIT);
  } catch {
    return [];
  }
}
function recordSummon(party) {
  const snapshot = party.map(c => ({
    name: c.name, personalities: [...c.personalities], race: c.race, image: c.image || null, elderine: c.elderine
  }));
  summonHistory.unshift({time: Date.now(), party: snapshot});
  summonHistory = summonHistory.slice(0, HISTORY_LIMIT);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(summonHistory));
    return true;
  } catch {
    return false;
  }
}
const historyDate = new Intl.DateTimeFormat("ja-JP", {
  year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", second: "2-digit"
});
function historyMatchLabels(party) {
  const matched = findMatches(party);
  const labels = [];
  for (const [label, values] of [["性格", matched.personalities], ["種族", matched.races]]) {
    for (const [name, n] of values) {
      labels.push({text: (n === party.length ? "全員一致 · " : "") + label + " " + name + " × " + n, highlighted: true});
    }
  }
  if (!labels.length) labels.push({text: "強調対象の一致なし", highlighted: false});
  const elderineCount = party.filter(c =>
    (c.elderine ?? characters.find(current => current.name === c.name)?.elderine) === true
  ).length;
  if (elderineCount > 0) {
    labels.push({text: "エルダイン " + elderineCount + "人", highlighted: isElderineParty(party)});
  }
  return labels;
}
function openHistory() {
  const list = byId("history-list");
  list.replaceChildren();
  byId("history-empty").hidden = summonHistory.length > 0;
  summonHistory.forEach(entry => {
    const item = element("li", "history-item");
    const button = element("button", "history-entry" + (isElderineParty(entry.party) ? " history-rainbow" : ""));
    button.type = "button";
    const date = element("span", "history-date", historyDate.format(entry.time) + " · " + entry.party.length + "人");
    const names = element("span", "history-names", entry.party.map(c => c.name).join("・"));
    const matches = element("span", "history-matches");
    for (const label of historyMatchLabels(entry.party)) {
      matches.append(element("span", "history-match" + (label.highlighted ? " highlighted" : ""), label.text));
    }
    button.append(date, names, matches);
    button.addEventListener("click", () => {
      showResult(entry.party);
      byId("history-dialog").close();
      byId("results").scrollIntoView({behavior: "smooth", block: "start"});
    });
    item.append(button);
    list.append(item);
  });
  byId("history-dialog").showModal();
}
byId("history-open").addEventListener("click", openHistory);
byId("history-close").addEventListener("click", () => byId("history-dialog").close());
byId("summon").addEventListener("click", () => {
  if (characters.length < count) return;
  const party = draw(characters, count, duplicatesEnabled);
  showResult(party);
  const saved = recordSummon(party);
  if (!saved) {
    byId("status-message").textContent = "履歴を保存できませんでした。";
    byId("status").hidden = false;
  }
});
selectCount(count);
async function load() {
  try {
    const response = await fetch("./characters.json", {cache: "no-store"});
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "読み込みに失敗しました。");
    characters = data.characters;
    for (const character of characters) {
      if (character.image) IMAGE_BY_NAME[character.name] = character.image;
    }
    if (!characters.length) throw new Error("使徒一覧が空です。");
    count = Math.min(count, characters.length);
    selectCount(count);
    byId("summon").disabled = false;
    byId("status").hidden = true;
  } catch (error) {
    byId("status-message").textContent = "読み込みエラー · " + error.message + " ページを再読み込みしてください。";
    byId("status").hidden = false;
  }
}
load();




















