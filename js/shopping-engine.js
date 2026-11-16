import { products } from "./products.js";

const categoryAliases = [
  { category: "Electronics", terms: ["tech", "electronics", "headphones", "watch", "speaker"] },
  { category: "Fashion", terms: ["fashion", "shoes", "shoe", "sneakers", "sneaker", "running", "clothes", "backpack"] },
  { category: "Home", terms: ["home", "living", "lamp", "blanket", "plant", "decor"] },
  { category: "Beauty", terms: ["beauty", "skincare", "skin", "makeup"] },
  { category: "Sports", terms: ["sports", "fitness", "bottle", "workout"] },
  { category: "Toys", terms: ["gaming", "games", "toys", "robot", "creative kit"] },
  { category: "Books", terms: ["books", "book", "reading"] }
];

const stopWords = new Set("a an the for me my i am im looking find show get some good great best please something under below less than up to max maximum budget dollars dollar with that has have is and or can you do any to".split(" "));
const normalize = value => String(value || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export function parseShoppingIntent(prompt) {
  const text = normalize(prompt);
  const budgetMatch = text.match(/\b(?:under|below|less than|up to|max(?:imum)?|budget(?: of)?|within)\s*\$?\s*([\d,]+(?:\.\d{1,2})?)/i) || text.match(/\$\s*([\d,]+(?:\.\d{1,2})?)/);
  const category = categoryAliases.find(group => group.terms.some(term => text.includes(term)))?.category || null;
  const sort = /(?:best|highest|most)\s+(?:rated|reviews|reviewed)/.test(text) ? "rating" : /(?:cheaper|less expensive|lower price|under that)/.test(text) ? "cheaper" : "relevance";
  const terms = text.replace(/\$?\s*[\d,]+(?:\.\d{1,2})?/g, " ").split(/[^a-z0-9]+/).filter(word => word.length > 2 && !stopWords.has(word));
  return { category, maxPrice: budgetMatch ? Number(budgetMatch[1].replaceAll(",", "")) : null, sort, terms };
}

function relevance(product, terms) {
  const searchable = normalize([product.name, product.category, product.features, product.tag].join(" "));
  return terms.reduce((score, term) => score + (searchable.includes(term) ? (normalize(product.name).includes(term) ? 8 : 4) : 0), 0);
}

export function rankCatalog(prompt, { catalog = products, previousProducts = [] } = {}) {
  const intent = parseShoppingIntent(prompt);
  const asksCheaper = intent.sort === "cheaper" && previousProducts.length > 0;
  const previousFloor = asksCheaper ? Math.min(...previousProducts.map(item => item.price)) : null;
  let candidates = catalog.filter(product => (!intent.category || product.category === intent.category) && (intent.maxPrice === null || product.price <= intent.maxPrice) && (!asksCheaper || product.price < previousFloor));
  let relaxedCategory = false;
  if (!candidates.length && intent.category) {
    candidates = catalog.filter(product => (intent.maxPrice === null || product.price <= intent.maxPrice) && (!asksCheaper || product.price < previousFloor));
    relaxedCategory = candidates.length > 0;
  }

  const discount = product => product.old ? Math.max(0, (product.old - product.price) / product.old) : 0;
  candidates.sort((a, b) => {
    if (intent.sort === "rating") return b.rating - a.rating || b.reviews - a.reviews;
    if (intent.sort === "cheaper") return a.price - b.price || b.rating - a.rating;
    const aScore = relevance(a, intent.terms) + a.rating * 1.25 + discount(a) * 2;
    const bScore = relevance(b, intent.terms) + b.rating * 1.25 + discount(b) * 2;
    return bScore - aScore || a.price - b.price;
  });

  const selected = candidates.slice(0, 5);
  const topRating = Math.max(0, ...selected.map(item => item.rating));
  const recommendations = selected.map(product => {
    const reasons = [];
    if (intent.maxPrice !== null && product.price <= intent.maxPrice) reasons.push("Within your budget");
    if (product.rating === topRating && selected.length > 1) reasons.push("Top rated in this sample");
    if (product.old && discount(product) > 0) reasons.push("Listed below previous sample price");
    if (intent.category && product.category === intent.category) reasons.push("Matches your category");
    if (!reasons.length) reasons.push("A relevant sample catalog match");
    return { product, reasons: reasons.slice(0, 3) };
  });

  let answer;
  if (!recommendations.length) answer = asksCheaper ? "I couldn’t find a lower-priced match in this sample catalog. I can show similar items or compare the current picks." : "I couldn’t find a close match in NOVA’s sample catalog. Try another category or a wider budget.";
  else if (relaxedCategory) answer = "The sample catalog has few exact category matches, so I included a few nearby options. These picks use only the catalog’s listed details.";
  else answer = "I found " + recommendations.length + " sample " + (recommendations.length === 1 ? "match" : "matches") + ". The order uses the details and sample ratings in NOVA’s local catalog.";

  return { intent, recommendations, answer, mode: "demo" };
}

export function searchCatalog({ query = "", category = "All", maxPrice = null, minRating = 0, filter = "All", savedIds = [], savedOnly = false, catalog = products } = {}) {
  const text = normalize(query).trim();
  return catalog.filter(product => {
    const fields = normalize([product.name, product.category, product.features, product.tag, product.kind].join(" "));
    const matchesText = !text || fields.includes(text) || text.split(/\s+/).every(term => fields.includes(term));
    const matchesCategory = category === "All" || product.category === category;
    const matchesPrice = maxPrice === null || maxPrice === "" || product.price <= Number(maxPrice);
    const matchesRating = product.rating >= Number(minRating || 0);
    const matchesKind = filter === "All" || filter === product.kind || (filter === "Deals" && Boolean(product.old));
    const matchesSaved = !savedOnly || savedIds.includes(product.id);
    return matchesText && matchesCategory && matchesPrice && matchesRating && matchesKind && matchesSaved;
  });
}

export function reasonForProduct(product, reasons = []) {
  if (reasons.length) return reasons;
  return [product.tag, product.features].filter(Boolean).slice(0, 2);
}

