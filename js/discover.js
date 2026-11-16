import { products, money } from "./products.js";
import { searchCatalog } from "./shopping-engine.js";
import { addItemToCart, toggleSavedItem, getSavedItems } from "./cart.js";

const publishers = ["NOVA Objects", "NOVA Everyday", "NOVA Edit"];
const params = new URLSearchParams(window.location.search);
const initialQuery = params.get("q") || "";
const requestedId = Number(params.get("product")) || null;
const grid = document.getElementById("discoverGrid");
let activeFeed = "for-you";

function readList(key) {
  try { const value = JSON.parse(localStorage.getItem(key) || "[]"); return Array.isArray(value) ? value : []; }
  catch (_) { return []; }
}
function writeList(key, value) { localStorage.setItem(key, JSON.stringify(value)); }
function readComments() {
  try { const value = JSON.parse(localStorage.getItem("nova-discover-comments") || "{}"); return value && typeof value === "object" && !Array.isArray(value) ? value : {}; }
  catch (_) { return {}; }
}
function notify(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(notify.timer);
  notify.timer = setTimeout(() => toast.classList.remove("show"), 2400);
}
function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
function actionButton(label, className, onClick, pressed) {
  const button = element("button", className, label);
  button.type = "button";
  if (pressed !== undefined) button.setAttribute("aria-pressed", String(pressed));
  button.addEventListener("click", onClick);
  return button;
}

function storyCard(product, index, following) {
  const publisher = publishers[index % publishers.length];
  const publisherKey = publisher.toLowerCase().replaceAll(" ", "-");
  const follows = readList("nova-following");
  const liked = readList("nova-discover-likes");
  const commentsByProduct = readComments();
  const article = element("article", "story-card");
  const art = document.createElement("a");
  art.className = "story-art";
  art.href = "./product.html?id=" + product.id;
  const image = document.createElement("img");
  image.src = "../" + product.image.replace(/^\.\//, "");
  image.alt = product.name + " sample catalog illustration";
  image.loading = "lazy";
  art.append(image, element("span", "story-badge", "NOVA EDIT · SAMPLE STORY"));
  const copy = element("div", "story-copy");
  const publisherRow = element("div", "story-publisher");
  const publisherMark = element("span", "publisher-mark", "N");
  const publisherInfo = element("span", "publisher-info");
  publisherInfo.append(element("b", "", publisher), element("small", "", "NOVA editorial sample · not a customer post"));
  const followButton = actionButton(follows.includes(publisherKey) ? "Following" : "Follow", "follow-button", () => {
    const next = readList("nova-following");
    const active = next.includes(publisherKey);
    writeList("nova-following", active ? next.filter(item => item !== publisherKey) : [...next,publisherKey]);
    render();
  }, follows.includes(publisherKey));
  publisherRow.append(publisherMark, publisherInfo, followButton);
  const title = element("h2", "", product.name);
  const text = element("p", "story-description", "A closer look at " + product.features.toLowerCase() + ". NOVA’s sample listing shows " + money(product.price) + " and a sample rating of " + product.rating.toFixed(1) + " out of 5. Confirm current details with the seller before buying.");
  const facts = element("div", "story-facts");
  facts.append(element("span", "", product.category), element("span", "", "Sample rating " + product.rating.toFixed(1)), element("span", "", "Sample catalog"));
  const actions = element("div", "story-actions");
  const likeButton = actionButton((liked.includes(product.id) ? "♥ Liked" : "♡ Like") + " · " + (liked.includes(product.id) ? "1" : "0"), "story-action", () => {
    const next = readList("nova-discover-likes");
    writeList("nova-discover-likes", next.includes(product.id) ? next.filter(id => id !== product.id) : [...next,product.id]);
    render();
  }, liked.includes(product.id));
  const saveButton = actionButton(getSavedItems().includes(product.id) ? "♥ Saved" : "♡ Save", "story-action", () => {
    toggleSavedItem(product.id);
    render();
    notify(getSavedItems().includes(product.id) ? "Saved for later" : "Removed from saved items");
  }, getSavedItems().includes(product.id));
  const shareButton = actionButton("↗ Share", "story-action", async () => {
    const url = new URL("./product.html?id=" + product.id, window.location.href).href;
    try {
      if (navigator.share) await navigator.share({title:product.name,text:"NOVA sample catalog story",url});
      else if (navigator.clipboard) { await navigator.clipboard.writeText(url); notify("Product link copied"); }
      else notify("Sharing is not available in this browser");
    } catch (error) { if (error.name !== "AbortError") notify("Could not share this product link"); }
  });
  actions.append(likeButton, saveButton, shareButton);
  const footer = element("div", "story-buy-row");
  footer.append(element("strong", "", money(product.price)));
  const add = actionButton("Add to cart", "story-add", () => { addItemToCart(product.id); notify("Added to your cart"); });
  const details = document.createElement("a");
  details.href = "./product.html?id=" + product.id;
  details.className = "story-details-link";
  details.textContent = "Product details →";
  footer.append(add, details);

  const comments = document.createElement("details");
  comments.className = "story-comments";
  const summary = element("summary", "", "Private notes on this find · " + (commentsByProduct[product.id]?.length || 0));
  const commentList = element("div", "comment-list");
  for (const entry of (commentsByProduct[product.id] || [])) commentList.append(element("p", "", entry));
  const commentForm = document.createElement("form");
  commentForm.className = "comment-form";
  const label = element("label", "", "Add a note (saved only in this browser)");
  const input = document.createElement("input");
  input.name = "comment";
  input.maxLength = 240;
  input.required = true;
  input.placeholder = "What would you like to remember?";
  const submit = document.createElement("button");
  submit.type = "submit";
  submit.textContent = "Save note";
  label.append(input);
  commentForm.append(label, submit);
  commentForm.addEventListener("submit", event => {
    event.preventDefault();
    const value = input.value.trim();
    if (!value) return;
    const latest = readComments();
    latest[product.id] = [...(latest[product.id] || []), value].slice(-20);
    localStorage.setItem("nova-discover-comments", JSON.stringify(latest));
    render();
    notify("Private note saved on this device");
  });
  comments.append(summary, commentList, commentForm);
  copy.append(publisherRow, title, text, facts, actions, footer, comments);
  article.append(art, copy);
  return article;
}

function render() {
  const category = document.getElementById("discoverCategory").value;
  let results = searchCatalog({catalog:products,query:initialQuery,category});
  if (requestedId) results = results.filter(product => product.id === requestedId);
  if (activeFeed === "following") {
    const followed = new Set(readList("nova-following"));
    results = results.filter(product => followed.has(publishers[products.indexOf(product) % publishers.length].toLowerCase().replaceAll(" ", "-")));
  }
  document.getElementById("followingCount").textContent = String(readList("nova-following").length);
  grid.replaceChildren();
  if (!results.length) {
    const empty = element("div", "discover-empty", activeFeed === "following" ? "Your Following feed is empty. Follow one of NOVA’s editorial sample collections to see its product stories here." : "No sample stories match this search. Try a broader phrase or category.");
    grid.append(empty);
    return;
  }
  results.forEach(product => grid.append(storyCard(product, products.indexOf(product), activeFeed === "following")));
}

document.getElementById("forYouTab").addEventListener("click", () => {
  activeFeed = "for-you";
  document.getElementById("forYouTab").setAttribute("aria-selected", "true");
  document.getElementById("followingTab").setAttribute("aria-selected", "false");
  render();
});
document.getElementById("followingTab").addEventListener("click", () => {
  activeFeed = "following";
  document.getElementById("forYouTab").setAttribute("aria-selected", "false");
  document.getElementById("followingTab").setAttribute("aria-selected", "true");
  render();
});
document.getElementById("discoverCategory").addEventListener("change", render);
render();

