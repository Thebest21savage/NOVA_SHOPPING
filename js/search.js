import { categories } from "./products.js";

export const viewState = {
  category: "All",
  filter: "All",
  query: "",
  maxPrice: "",
  minRating: 0,
  dealsOnly: false,
  savedOnly: false,
  discoveryIds: null
};

function resetDiscovery() {
  viewState.discoveryIds = null;
  viewState.savedOnly = false;
}

function renderWithTransition(render) {
  if (document.startViewTransition && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    document.startViewTransition(() => render());
  } else {
    render();
  }
}

function scrollToProducts() {
  document.getElementById("productsSection").scrollIntoView({behavior:"smooth"});
}

function scrollToCategories() {
  document.getElementById("categoriesSection").scrollIntoView({behavior:"smooth"});
}

function showDeals(render) {
  viewState.category = "All";
  viewState.dealsOnly = true;
  viewState.filter = "Deals";
  viewState.query = "";
  resetDiscovery();
  document.getElementById("searchInput").value = "";
  document.querySelectorAll("[data-filter]").forEach(button => button.classList.toggle("active", button.dataset.filter === "Deals"));
  render();
  scrollToProducts();
}

export function showDiscoveryResults(ids, render) {
  viewState.category = "All";
  viewState.filter = "All";
  viewState.dealsOnly = false;
  viewState.savedOnly = false;
  viewState.query = "";
  viewState.maxPrice = "";
  viewState.minRating = 0;
  viewState.discoveryIds = ids;
  document.getElementById("searchInput").value = "";
  document.getElementById("priceMax").value = "";
  document.getElementById("ratingFilter").value = "0";
  document.querySelectorAll("[data-filter]").forEach(button => button.classList.toggle("active", button.dataset.filter === "All"));
  render();
  scrollToProducts();
}

export function initSearch(render) {
  const params = new URLSearchParams(window.location.search);
  const incomingQuery = (params.get("q") || "").trim();
  const incomingCategory = params.get("category");
  const incomingMaxPrice = params.get("max");
  const incomingRating = params.get("rating");
  if (incomingMaxPrice && Number.isFinite(Number(incomingMaxPrice))) viewState.maxPrice = incomingMaxPrice;
  if (incomingRating && Number.isFinite(Number(incomingRating))) viewState.minRating = Number(incomingRating);
  const validCategories = new Set(categories.map(([name]) => name));
  if (incomingQuery) {
    viewState.query = incomingQuery;
    document.getElementById("searchInput").value = incomingQuery;
  } else if (incomingCategory && validCategories.has(incomingCategory)) {
    viewState.category = incomingCategory;
  } else if (params.get("view") === "deals") {
    viewState.dealsOnly = true;
    viewState.filter = "Deals";
  } else if (params.get("view") === "saved") {
    viewState.savedOnly = true;
  }
  document.getElementById("priceMax").value = viewState.maxPrice;
  document.getElementById("ratingFilter").value = String(viewState.minRating);
  document.querySelectorAll("[data-filter]").forEach(button => button.classList.toggle("active", button.dataset.filter === viewState.filter));

  document.getElementById("categoriesBtn").addEventListener("click", scrollToCategories);

  document.addEventListener("click", event => {
    const categoryButton = event.target.closest("[data-category]");
    if (!categoryButton) return;
    viewState.category = categoryButton.dataset.category;
    viewState.dealsOnly = false;
    viewState.filter = "All";
    viewState.query = "";
    resetDiscovery();
    document.getElementById("searchInput").value = "";
    document.querySelectorAll("[data-filter]").forEach(button => button.classList.toggle("active", button.dataset.filter === "All"));
    renderWithTransition(render);
    scrollToProducts();
  });

  document.querySelectorAll("[data-filter]").forEach(button => button.addEventListener("click", () => {
    resetDiscovery();
    viewState.filter = button.dataset.filter;
    viewState.dealsOnly = false;
    document.querySelectorAll("[data-filter]").forEach(item => item.classList.toggle("active", item === button));
    renderWithTransition(render);
  }));

  document.querySelectorAll("[data-filter-link]").forEach(link => link.addEventListener("click", event => {
    event.preventDefault();
    resetDiscovery();
    viewState.category = "All";
    viewState.dealsOnly = false;
    viewState.query = "";
    viewState.filter = link.dataset.filterLink;
    document.getElementById("searchInput").value = "";
    document.querySelectorAll("[data-filter]").forEach(button => button.classList.toggle("active", button.dataset.filter === viewState.filter));
    renderWithTransition(render);
    scrollToProducts();
  }));

  document.getElementById("searchForm").addEventListener("submit", event => {
    event.preventDefault();
    viewState.query = document.getElementById("searchInput").value.trim();
    viewState.category = "All";
    viewState.dealsOnly = false;
    resetDiscovery();
    renderWithTransition(render);
    scrollToProducts();
  });
  document.getElementById("sortSelect").addEventListener("change", render);
  document.getElementById("priceMax").addEventListener("change", event => {
    viewState.maxPrice = event.target.value;
    render();
  });
  document.getElementById("ratingFilter").addEventListener("change", event => {
    viewState.minRating = Number(event.target.value);
    render();
  });
  document.getElementById("clearFiltersBtn").addEventListener("click", () => {
    viewState.maxPrice = "";
    viewState.minRating = 0;
    viewState.category = "All";
    viewState.filter = "All";
    viewState.dealsOnly = false;
    viewState.query = "";
    resetDiscovery();
    document.getElementById("searchInput").value = "";
    document.getElementById("priceMax").value = "";
    document.getElementById("ratingFilter").value = "0";
    document.querySelectorAll("[data-filter]").forEach(button => button.classList.toggle("active", button.dataset.filter === "All"));
    render();
  });

  document.getElementById("dealsBtn").addEventListener("click", () => showDeals(render));
  document.getElementById("showDealsBtn").addEventListener("click", () => showDeals(render));

  document.getElementById("exploreBtn").addEventListener("click", scrollToProducts);
  document.getElementById("savedBtn").addEventListener("click", () => {
    if (viewState.savedOnly) {
      viewState.savedOnly = false;
      viewState.category = "All";
      viewState.query = "";
      viewState.maxPrice = "";
      viewState.minRating = 0;
      document.getElementById("searchInput").value = "";
      document.getElementById("priceMax").value = "";
      document.getElementById("ratingFilter").value = "0";
    } else {
      viewState.category = "All";
      viewState.filter = "All";
      viewState.dealsOnly = false;
      viewState.discoveryIds = null;
      viewState.savedOnly = true;
      viewState.query = "";
      document.getElementById("searchInput").value = "";
      document.querySelectorAll("[data-filter]").forEach(button => button.classList.toggle("active", button.dataset.filter === "All"));
    }
    render();
    scrollToProducts();
  });
}
  document.querySelectorAll("[data-filter]").forEach(button => button.addEventListener("click", () => {
    resetDiscovery();
    viewState.filter = button.dataset.filter;
    viewState.dealsOnly = false;
    document.querySelectorAll("[data-filter]").forEach(item => item.classList.toggle("active", item === button));
    render();
  }));

  document.querySelectorAll("[data-filter-link]").forEach(link => link.addEventListener("click", event => {
    event.preventDefault();
    resetDiscovery();
    viewState.category = "All";
    viewState.dealsOnly = false;
    viewState.query = "";
    viewState.filter = link.dataset.filterLink;
    document.getElementById("searchInput").value = "";
    document.querySelectorAll("[data-filter]").forEach(button => button.classList.toggle("active", button.dataset.filter === viewState.filter));
    render();
    scrollToProducts();
  }));

  document.getElementById("searchForm").addEventListener("submit", event => {
    event.preventDefault();
    viewState.query = document.getElementById("searchInput").value.trim();
    viewState.category = "All";
    viewState.dealsOnly = false;
    resetDiscovery();
    render();
    scrollToProducts();
  });
  document.getElementById("sortSelect").addEventListener("change", render);
  document.getElementById("priceMax").addEventListener("change", event => {
    viewState.maxPrice = event.target.value;
    render();
  });
  document.getElementById("ratingFilter").addEventListener("change", event => {
    viewState.minRating = Number(event.target.value);
    render();
  });
  document.getElementById("clearFiltersBtn").addEventListener("click", () => {
    viewState.maxPrice = "";
    viewState.minRating = 0;
    viewState.category = "All";
    viewState.filter = "All";
    viewState.dealsOnly = false;
    viewState.query = "";
    resetDiscovery();
    document.getElementById("searchInput").value = "";
    document.getElementById("priceMax").value = "";
    document.getElementById("ratingFilter").value = "0";
    document.querySelectorAll("[data-filter]").forEach(button => button.classList.toggle("active", button.dataset.filter === "All"));
    render();
  });

  document.getElementById("dealsBtn").addEventListener("click", () => showDeals(render));
  document.getElementById("showDealsBtn").addEventListener("click", () => showDeals(render));

  document.getElementById("exploreBtn").addEventListener("click", scrollToProducts);
  document.getElementById("savedBtn").addEventListener("click", () => {
    if (viewState.savedOnly) {
      viewState.savedOnly = false;
      viewState.category = "All";
      viewState.query = "";
      viewState.maxPrice = "";
      viewState.minRating = 0;
      document.getElementById("searchInput").value = "";
      document.getElementById("priceMax").value = "";
      document.getElementById("ratingFilter").value = "0";
    } else {
      viewState.category = "All";
      viewState.filter = "All";
      viewState.dealsOnly = false;
      viewState.discoveryIds = null;
      viewState.savedOnly = true;
      viewState.query = "";
      document.getElementById("searchInput").value = "";
      document.querySelectorAll("[data-filter]").forEach(button => button.classList.toggle("active", button.dataset.filter === "All"));
    }
    render();
    scrollToProducts();
  });
}

