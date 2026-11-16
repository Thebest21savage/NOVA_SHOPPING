import { money, products } from "./products.js";
import { rankCatalog } from "./shopping-engine.js";
import { addItemToCart, getSavedItems, toggleSavedItem } from "./cart.js";

const form = document.getElementById("aiPromptForm");
const promptInput = document.getElementById("aiPrompt");
let featureCard = document.getElementById("aiFeatureCard");
const modeBadge = document.getElementById("aiMode");
let recommendations = [];
let currentIndex = 0;
let previousProducts = [];
let messages = [];

function notify(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(notify.timer);
  notify.timer = setTimeout(() => toast.classList.remove("show"), 2500);
}

function appendMessage(role, text, pending = false) {
  const list = document.getElementById("aiConversation");
  list.querySelector(".ai-conversation-empty")?.remove();
  list.querySelector(".ai-message.pending")?.remove();
  const bubble = document.createElement("p");
  bubble.className = "ai-message " + role + (pending ? " pending" : "");
  bubble.textContent = text;
  list.append(bubble);
  bubble.scrollIntoView({block:"nearest",behavior:"smooth"});
  return bubble;
}

function setMode(mode, detail = "") {
  const provider = mode === "provider";
  modeBadge.textContent = provider ? "AI PROVIDER" : "CATALOG DEMO";
  modeBadge.classList.toggle("provider", provider);
  document.getElementById("modeDisclosure").textContent = provider
    ? "A configured provider helped interpret your request. Product cards are resolved only against NOVA’s local sample catalog. Prices, ratings, availability, shipping, and reviews remain sample data."
    : "Catalog demo mode ranks local sample products by their category, price, product details, and sample ratings. " + (detail || "It does not use a generative AI provider until one is securely configured.");
}

function renderEmpty(message) {
  featureCard.replaceChildren();
  featureCard.className = "ai-feature-card";
  const box = document.createElement("div");
  box.className = "ai-empty-state";
  box.style.gridColumn = "1 / -1";
  box.textContent = message;
  featureCard.append(box);
}

function makeProductCard(entry) {
  const product = entry.product;
  const card = document.createElement("article");
  card.className = "ai-feature-card";
  const art = document.createElement("div");
  art.className = "ai-product-art";
  const img = document.createElement("img");
  img.src = "../" + product.image.replace(/^\.\//, "");
  img.alt = product.name + " sample catalog illustration";
  img.loading = "lazy";
  art.append(img);
  const stamp = document.createElement("span");
  stamp.textContent = "SAMPLE CATALOG MATCH";
  art.append(stamp);

  const copy = document.createElement("div");
  copy.className = "ai-product-copy";
  const category = document.createElement("small");
  category.textContent = product.category.toUpperCase() + " · SAMPLE LISTING";
  const title = document.createElement("h3");
  title.textContent = product.name;
  const price = document.createElement("div");
  price.className = "ai-product-price";
  price.append(document.createTextNode(money(product.price)));
  if (product.old) {
    const old = document.createElement("del");
    old.textContent = money(product.old);
    price.append(old);
  }
  const description = document.createElement("p");
  description.textContent = product.features + ". Sample catalog rating: " + product.rating.toFixed(1) + " out of 5 across " + product.reviews.toLocaleString() + " sample review records.";
  const reasons = document.createElement("div");
  reasons.className = "ai-reasons";
  for (const reason of entry.reasons || []) {
    const chip = document.createElement("span");
    chip.textContent = reason;
    reasons.append(chip);
  }
  const actions = document.createElement("div");
  actions.className = "ai-product-actions";
  const add = document.createElement("button");
  add.type = "button";
  add.textContent = "Add to cart";
  add.addEventListener("click", () => {
    addItemToCart(product.id);
    notify("Added to your cart");
  });
  const save = document.createElement("button");
  save.type = "button";
  save.className = "ai-secondary";
  save.textContent = getSavedItems().includes(product.id) ? "Saved" : "Save";
  save.setAttribute("aria-pressed", String(getSavedItems().includes(product.id)));
  save.addEventListener("click", () => {
    const saved = toggleSavedItem(product.id);
    save.textContent = saved ? "Saved" : "Save";
    save.setAttribute("aria-pressed", String(saved));
  });
  const compare = document.createElement("button");
  compare.type = "button";
  compare.className = "ai-secondary";
  const readCompareIds = () => {
    try { return JSON.parse(localStorage.getItem("nova-compare") || "[]").map(Number).filter(id => products.some(item => item.id === id)).slice(0,3); }
    catch (_) { return []; }
  };
  compare.textContent = readCompareIds().includes(product.id) ? "In compare" : "Compare";
  compare.setAttribute("aria-pressed", String(readCompareIds().includes(product.id)));
  compare.addEventListener("click", () => {
    const ids = readCompareIds();
    if (ids.includes(product.id)) {
      localStorage.setItem("nova-compare", JSON.stringify(ids.filter(id => id !== product.id)));
      compare.textContent = "Compare";
      compare.setAttribute("aria-pressed", "false");
      notify("Removed from comparison");
    } else if (ids.length < 3) {
      localStorage.setItem("nova-compare", JSON.stringify([...ids,product.id]));
      compare.textContent = "In compare";
      compare.setAttribute("aria-pressed", "true");
      notify(ids.length ? "Added to comparison. Open NOVA Tools to compare." : "Added to comparison. Choose one more to compare.");
    } else notify("Compare up to three products at a time.");
  });
  const details = document.createElement("a");
  details.className = "ai-secondary";
  details.href = "./product.html?id=" + encodeURIComponent(product.id);
  details.textContent = "Product details";
  actions.append(add, save, compare, details);
  copy.append(category, title, price, description, reasons, actions);
  card.append(art, copy);
  return card;
}

function renderRecommendation() {
  if (!recommendations.length) {
    document.getElementById("carouselDots").replaceChildren();
    document.getElementById("carouselCount").textContent = "No recommendations yet";
    document.getElementById("previousPick").disabled = true;
    document.getElementById("nextPick").disabled = true;
    return;
  }
  currentIndex = (currentIndex + recommendations.length) % recommendations.length;
  const entry = recommendations[currentIndex];
  const nextCard = makeProductCard(entry);
  featureCard.replaceWith(nextCard);
  featureCard = nextCard;
  nextCard.id = "aiFeatureCard";
  document.getElementById("carouselCount").textContent = (currentIndex + 1) + " of " + recommendations.length + " sample matches";
  document.getElementById("previousPick").disabled = recommendations.length < 2;
  document.getElementById("nextPick").disabled = recommendations.length < 2;
  const dots = document.getElementById("carouselDots");
  dots.replaceChildren();
  recommendations.forEach((item,index) => {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.setAttribute("aria-label", "Show recommendation " + (index + 1) + ": " + item.product.name);
    dot.setAttribute("aria-current", String(index === currentIndex));
    dot.addEventListener("click", () => { currentIndex = index; renderRecommendation(); });
    dots.append(dot);
  });
}

function setResults(entries, answer, mode, disclosure) {
  recommendations = entries.slice(0, 5);
  previousProducts = recommendations.map(entry => entry.product);
  currentIndex = 0;
  document.getElementById("resultTitle").textContent = recommendations.length ? "A few considered matches." : "Let’s try another angle.";
  document.getElementById("aiAnswer").textContent = answer;
  appendMessage("assistant", answer);
  messages.push({role:"assistant",content:answer});
  setMode(mode, disclosure);
  if (!recommendations.length) renderEmpty("No sample catalog matches this request yet. Try a broader category or a higher budget.");
  renderRecommendation();
}

function getProviderClient() {
  const settings = window.NOVA_CONFIG;
  if (!settings?.supabaseUrl || !settings?.supabaseAnonKey || !window.supabase?.createClient) return null;
  return window.supabase.createClient(settings.supabaseUrl, settings.supabaseAnonKey);
}

async function getProviderSuggestion(prompt) {
  const client = getProviderClient();
  if (!client) return {error:"Add the public Supabase URL and anon key to config.js, then sign in to use the optional provider."};
  const {data:{session}} = await client.auth.getSession();
  if (!session) return {error:"Sign in with a configured NOVA account to use the optional AI provider."};
  const catalog = products.map(({id,name,category,price,rating,features,kind}) => ({id,name,category,price,rating,features,kind}));
  const providerMessages = [...messages,{role:"user",content:prompt}].slice(-8);
  const {data,error} = await client.functions.invoke("nova-shopping-assistant", {body:{messages:providerMessages,products:catalog}});
  if (error) return {error:"The AI provider is not ready. Showing catalog demo suggestions instead."};
  const ids = Array.isArray(data?.productIds) ? data.productIds.map(Number) : [];
  const selectedCategory = document.getElementById("aiCategory").value;
  const selectedMax = Number(document.getElementById("aiMaxPrice").value) || Infinity;
  const entries = ids.map(id => products.find(product => product.id === id)).filter(product => product && (!selectedCategory || product.category === selectedCategory) && product.price <= selectedMax).map(product => ({product,reasons:["Matched to your request"]}));
  if (!entries.length) return {error:"The provider returned no valid NOVA sample products. Showing catalog demo suggestions instead."};
  return {entries,answer:typeof data.answer === "string" ? data.answer : "Here are sample catalog items related to your request.",mode:"provider"};
}

async function submitPrompt(prompt) {
  const category = document.getElementById("aiCategory").value;
  const maxPrice = document.getElementById("aiMaxPrice").value;
  const additions = [category, maxPrice ? "under $" + maxPrice : ""].filter(Boolean).join(" ");
  const text = [prompt.trim(),additions].filter(Boolean).join(" ");
  if (!text) return;
  appendMessage("user", text);
  appendMessage("assistant", "NOVA is checking the sample catalog…", true);
  document.getElementById("aiAnswer").textContent = "Looking through the sample catalog…";
  document.getElementById("resultTitle").textContent = "Putting together a shortlist.";
  if (window.NOVA_CONFIG?.enableAiProvider === true) {
    try {
      const provider = await getProviderSuggestion(text);
      if (provider.entries) {
        messages.push({role:"user",content:text});
        setResults(provider.entries, provider.answer, "provider");
        return;
      }
      const demo = makeDemoResult(text);
      messages.push({role:"user",content:text});
      setResults(demo.recommendations, demo.answer, "demo", provider.error);
      return;
    } catch (_) {
      const demo = makeDemoResult(text);
      messages.push({role:"user",content:text});
      setResults(demo.recommendations, demo.answer, "demo", "The provider could not be reached. Showing local catalog suggestions instead.");
      return;
    }
  }
  const result = makeDemoResult(text);
  messages.push({role:"user",content:text});
  setResults(result.recommendations, result.answer, "demo");
}

function makeDemoResult(prompt) {
  if (/\b(compare|comparison|compare these)\b/i.test(prompt) && previousProducts.length > 1) {
    const compared = previousProducts.slice(0,3);
    const details = compared.map(product => product.name + " — " + money(product.price) + ", sample rating " + product.rating.toFixed(1) + "/5").join("; ");
    return {recommendations:compared.map(product => ({product,reasons:["From your current shortlist","Sample price and rating"]})),answer:"A quick comparison from your current shortlist: " + details + ". The catalog does not contain verified reviews or full specifications."};
  }
  const category = document.getElementById("aiCategory").value;
  const maxPrice = Number(document.getElementById("aiMaxPrice").value) || Infinity;
  const catalog = products.filter(product => (!category || product.category === category) && product.price <= maxPrice);
  const result = rankCatalog(prompt, {previousProducts,catalog});
  if (/comfort|comfortable|durable|waterproof|battery life|fit/i.test(prompt)) result.answer += " NOVA’s sample catalog does not provide verified fit, durability, weather, or battery testing, so confirm those details with the seller.";
  return result;
}

form.addEventListener("submit", event => {
  event.preventDefault();
  submitPrompt(promptInput.value);
});
document.querySelectorAll("[data-prompt]").forEach(button => button.addEventListener("click", () => {
  promptInput.value = button.dataset.prompt;
  submitPrompt(promptInput.value);
}));
document.getElementById("previousPick").addEventListener("click", () => { currentIndex -= 1; renderRecommendation(); });
document.getElementById("nextPick").addEventListener("click", () => { currentIndex += 1; renderRecommendation(); });
document.getElementById("clearAiFilters").addEventListener("click", () => {
  document.getElementById("aiCategory").value = "";
  document.getElementById("aiMaxPrice").value = "";
});
let touchX = null;
document.querySelector(".ai-carousel").addEventListener("touchstart", event => { touchX = event.changedTouches[0].clientX; }, {passive:true});
document.querySelector(".ai-carousel").addEventListener("touchend", event => {
  if (touchX === null) return;
  const delta = event.changedTouches[0].clientX - touchX;
  if (Math.abs(delta) > 45 && recommendations.length > 1) { currentIndex += delta < 0 ? 1 : -1; renderRecommendation(); }
  touchX = null;
}, {passive:true});

setMode("demo");
const incomingPrompt = new URLSearchParams(window.location.search).get("q");
if (incomingPrompt) {
  promptInput.value = incomingPrompt;
  submitPrompt(incomingPrompt);
}

