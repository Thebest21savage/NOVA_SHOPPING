import { byId, comparisonTable, products, renderCategories, renderProductCollection, renderProducts } from "./products.js";
import { getSavedItems, initCart } from "./cart.js";
import { initSearch, viewState } from "./search.js";
import { getCurrentUser, getSupabase, initAuth } from "./auth.js";
import { startCheckout } from "./checkout.js";

function readCompareIds() {
  try {
    const ids = JSON.parse(localStorage.getItem("nova-compare") || "[]");
    return Array.isArray(ids) ? ids.map(Number).filter(id => products.some(product => product.id === id)).slice(0,3) : [];
  } catch (_) { return []; }
}

let compareIds = readCompareIds();

function notify(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  window.clearTimeout(notify.timer);
  notify.timer = window.setTimeout(() => toast.classList.remove("show"), 2800);
}

function updateCompareStatus() {
  document.getElementById("compareStatus").textContent = compareIds.length + " of 3 selected";
  document.getElementById("compareSelectionBtn").disabled = compareIds.length < 2;
}

function renderPage() {
  renderCategories(viewState.category);
  renderProducts(viewState, getSavedItems(), compareIds);
  renderProductCollection("newArrivalGrid", products.filter(product => product.kind === "New"), getSavedItems(), compareIds);
  updateCompareStatus();
  const suggestions = document.getElementById("searchSuggestions");
  if (suggestions) suggestions.innerHTML = products.map(product => '<option value="' + product.name.replace(/&/g, "&amp;").replace(/"/g, "&quot;") + '"></option>').join("");
}

function setModal(id, open) {
  const modal = document.getElementById(id);
  modal.classList.toggle("open", open);
  modal.setAttribute("aria-hidden", String(!open));
}

function showComparison() {
  if (compareIds.length < 2) { notify("Choose at least two products with the balance icon first."); return; }
  document.getElementById("compareBody").innerHTML = comparisonTable(compareIds.map(byId).filter(Boolean));
  setModal("compareModal", true);
}

function closeComparison() { setModal("compareModal", false); }

function openTools(feature) {
  document.getElementById("toolsOverlay").classList.add("open");
  document.getElementById("toolsOverlay").setAttribute("aria-hidden","false");
  document.getElementById("toolsTab").setAttribute("aria-expanded","true");
  document.getElementById("mobileTools").setAttribute("aria-expanded","true");
  if (feature) setToolOpen(feature);
}

function closeTools() {
  document.getElementById("toolsOverlay").classList.remove("open");
  document.getElementById("toolsOverlay").setAttribute("aria-hidden","true");
  document.getElementById("toolsTab").setAttribute("aria-expanded","false");
  document.getElementById("mobileTools").setAttribute("aria-expanded","false");
}

function setToolOpen(feature) {
  document.querySelectorAll(".tool-item").forEach(item => {
    const trigger = item.querySelector("[data-tool-toggle]");
    const isOpen = trigger.dataset.toolToggle === feature;
    item.classList.toggle("open", isOpen);
    trigger.setAttribute("aria-expanded", String(isOpen));
    item.querySelector(".tool-panel").setAttribute("aria-hidden", String(!isOpen));
  });
}

function setupTools() {
  document.getElementById("toolsTab").addEventListener("click", () => openTools());
  document.getElementById("mobileTools").addEventListener("click", () => openTools());
  document.getElementById("closeTools").addEventListener("click", closeTools);
  document.getElementById("toolsOverlay").addEventListener("click", event => {
    if (event.target === document.getElementById("toolsOverlay") || event.target.closest(".tool-cta")) closeTools();
  });
  document.querySelectorAll("[data-tool-toggle]").forEach(button => button.addEventListener("click", () => {
    const wasOpen = button.getAttribute("aria-expanded") === "true";
    if (wasOpen) {
      button.closest(".tool-item").classList.remove("open");
      button.setAttribute("aria-expanded","false");
      document.getElementById(button.getAttribute("aria-controls")).setAttribute("aria-hidden","true");
    } else setToolOpen(button.dataset.toolToggle);
  }));
  document.querySelectorAll("[data-open-tools]").forEach(button => button.addEventListener("click", () => openTools(button.dataset.openTools)));
}

function setupComparison() {
  document.addEventListener("click", event => {
    const compareButton = event.target.closest("[data-compare]");
    if (!compareButton) return;
    const id = Number(compareButton.dataset.compare);
    if (compareIds.includes(id)) compareIds = compareIds.filter(item => item !== id);
    else if (compareIds.length < 3) compareIds = [...compareIds,id];
    else { notify("Compare up to three products at a time."); return; }
    localStorage.setItem("nova-compare", JSON.stringify(compareIds));
    renderPage();
    notify(compareIds.includes(id) ? "Added to your comparison" : "Removed from comparison");
  });
  document.getElementById("compareSelectionBtn").addEventListener("click", showComparison);
  document.getElementById("compareBtn").addEventListener("click", showComparison);
  document.getElementById("closeCompare").addEventListener("click", closeComparison);
  document.getElementById("compareModal").addEventListener("click", event => { if (event.target === event.currentTarget) closeComparison(); });
}

function populatePriceWatch() {
  const select = document.getElementById("priceWatchProduct");
  const saved = products.filter(product => getSavedItems().includes(product.id));
  select.innerHTML = saved.map(product => '<option value="' + product.id + '">' + product.name + ' · $' + product.price.toFixed(2) + '</option>').join("");
  select.disabled = !saved.length;
  document.getElementById("priceWatchAmount").disabled = !saved.length;
  if (saved.length) document.getElementById("priceWatchAmount").value = (saved[0].price * .8).toFixed(2);
  return saved;
}

function setupShoppingTools() {
  document.getElementById("rewardsBtn").addEventListener("click", async () => {
    const supabase = getSupabase(), user = getCurrentUser();
    if (!supabase || !user) { notify("Sign in with a connected Supabase account to view rewards already on your account."); return; }
    const {data,error} = await supabase.from("reward_ledger").select("points").eq("user_id",user.id);
    if (error) { notify("Rewards ledger is not available yet."); return; }
    const points = (data || []).reduce((sum,entry) => sum + Number(entry.points || 0), 0);
    notify("Your current NOVA Rewards balance is " + points + " points.");
  });

  document.getElementById("priceWatchBtn").addEventListener("click", () => {
    const saved = populatePriceWatch();
    if (!saved.length) { notify("Save a sample product first, then set a target."); return; }
    setModal("priceWatchModal", true);
  });
  document.getElementById("closePriceWatch").addEventListener("click", () => setModal("priceWatchModal", false));
  document.getElementById("priceWatchModal").addEventListener("click", event => { if (event.target === event.currentTarget) setModal("priceWatchModal", false); });
  document.getElementById("priceWatchProduct").addEventListener("change", event => {
    const product = byId(event.target.value);
    if (product) document.getElementById("priceWatchAmount").value = (product.price * .8).toFixed(2);
  });
  document.getElementById("priceWatchForm").addEventListener("submit", async event => {
    event.preventDefault();
    const product = byId(document.getElementById("priceWatchProduct").value);
    const amount = Number(document.getElementById("priceWatchAmount").value);
    if (!product || !Number.isFinite(amount) || amount <= 0) { notify("Enter a valid target price."); return; }
    const target = {product_id:String(product.id),target_price_cents:Math.round(amount * 100),saved_at:new Date().toISOString()};
    const user = getCurrentUser(), supabase = getSupabase();
    if (user && supabase) {
      const {error} = await supabase.from("price_alerts").insert({user_id:user.id,product_id:target.product_id,target_price_cents:target.target_price_cents});
      if (error) { notify("Could not save the target to your account."); return; }
    } else {
      let targets = [];
      try { targets = JSON.parse(localStorage.getItem("nova-price-alerts") || "[]"); } catch (_) {}
      localStorage.setItem("nova-price-alerts", JSON.stringify([...targets.filter(item => Number(item.product_id) !== product.id),target]));
    }
    setModal("priceWatchModal", false);
    notify("Price target saved. Automatic monitoring and notifications are not active.");
  });

  document.getElementById("sellerBtn").addEventListener("click", async () => {
    const supabase = getSupabase(), user = getCurrentUser();
    if (!supabase || !user) { document.getElementById("accountBtn").click(); notify("Connect Supabase and sign in before sending a seller application."); return; }
    const {data,error} = await supabase.from("sellers").select("store_name,status").eq("user_id",user.id).maybeSingle();
    if (error) { notify("Seller applications are not available yet."); return; }
    if (data) { notify(data.store_name + " application: " + data.status + "."); return; }
    setModal("sellerModal", true);
  });
  document.getElementById("closeSeller").addEventListener("click", () => setModal("sellerModal", false));
  document.getElementById("sellerModal").addEventListener("click", event => { if (event.target === event.currentTarget) setModal("sellerModal", false); });
  document.getElementById("sellerApplicationForm").addEventListener("submit", async event => {
    event.preventDefault();
    const supabase = getSupabase(), user = getCurrentUser();
    if (!supabase || !user) { notify("Sign in with your connected NOVA account first."); return; }
    const storeName = document.getElementById("sellerStoreName").value.trim();
    const description = document.getElementById("sellerDescription").value.trim();
    if (!storeName) { notify("Enter a shop name to continue."); return; }
    const {error} = await supabase.from("sellers").insert({user_id:user.id,store_name:storeName,description});
    if (error) { notify("Could not submit the seller application. Check the Supabase schema and try again."); return; }
    setModal("sellerModal", false);
    notify("Seller application submitted for review.");
  });
}

document.getElementById("aiHomePromptForm").addEventListener("submit", event => {
  event.preventDefault();
  const prompt = document.getElementById("aiHomePrompt").value.trim();
  if (!prompt) return;
  window.location.href = "./pages/ai.html?q=" + encodeURIComponent(prompt);
});

function setupKeyboardAndMotion() {
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    closeTools();
    ["cartOverlay","accountModal","compareModal","priceWatchModal","sellerModal"].forEach(id => setModal(id, false));
  });
  const params = new URLSearchParams(window.location.search);
  if (params.get("cart") === "1") document.getElementById("cartBtn").click();
  if (params.get("account") === "1") document.getElementById("accountBtn").click();
  if ("IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    document.body.classList.add("motion-ready");
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) { entry.target.classList.add("revealed"); observer.unobserve(entry.target); }
    }), {threshold:.12});
    document.querySelectorAll(".js-reveal").forEach(element => observer.observe(element));
  } else document.querySelectorAll(".js-reveal").forEach(element => element.classList.add("revealed"));
}

initCart({onSavedChange:renderPage,notify});
initSearch(renderPage);
initAuth(notify);
setupTools();
setupComparison();
setupShoppingTools();
document.getElementById("checkoutBtn").addEventListener("click",() => startCheckout(notify));
renderPage();
setupKeyboardAndMotion();

