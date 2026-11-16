import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const jsonHeaders = {"content-type":"application/json; charset=utf-8", "cache-control":"no-store"};
const recentRequests = new Map<string, number[]>();
const sampleCatalog = [
  {id:"1",name:"Wireless Noise-Canceling Headphones",category:"Electronics",price:89.99,rating:4.8,features:"Wireless audio · noise cancellation"},
  {id:"2",name:"Minimal Ceramic Table Lamp",category:"Home",price:42.50,rating:4.7,features:"Ceramic build · table lamp"},
  {id:"3",name:"Everyday Canvas Sneakers",category:"Fashion",price:54,rating:4.6,features:"Canvas upper · everyday sneakers"},
  {id:"4",name:"Hydrating Daily Skin Set",category:"Beauty",price:32,rating:4.9,features:"Hydrating skincare · daily set"},
  {id:"5",name:"Smart Fitness Watch",category:"Electronics",price:119,rating:4.5,features:"Smart watch · fitness focus"},
  {id:"6",name:"Insulated Travel Bottle",category:"Sports",price:24.99,rating:4.8,features:"Insulated build · travel bottle"},
  {id:"7",name:"The Art of Small Habits",category:"Books",price:16.5,rating:4.7,features:"Reading · everyday habits"},
  {id:"8",name:"Soft Knit Throw Blanket",category:"Home",price:38,rating:4.6,features:"Soft knit · throw blanket"},
  {id:"9",name:"Build-It Creative Robot Kit",category:"Toys",price:39.99,rating:4.8,features:"Build-it kit · creative robot"},
  {id:"10",name:"Classic Everyday Backpack",category:"Fashion",price:46,rating:4.5,features:"Everyday carry · backpack"},
  {id:"11",name:"Portable Bluetooth Speaker",category:"Electronics",price:34.99,rating:4.6,features:"Portable audio · Bluetooth speaker"},
  {id:"12",name:"Indoor Plant Starter Set",category:"Home",price:27.5,rating:4.7,features:"Indoor gardening · starter set"}
];

function allowedOrigin(origin: string | null) {
  if (!origin) return false;
  const configured = (Deno.env.get("NOVA_AI_ALLOWED_ORIGINS") || Deno.env.get("SITE_URL") || "")
    .split(",").map(value => value.trim()).filter(Boolean);
  return configured.includes(origin);
}

function response(body: Record<string, unknown>, status = 200, origin = "") {
  return new Response(JSON.stringify(body), {status, headers:{...jsonHeaders,"access-control-allow-origin":origin,"vary":"Origin","access-control-allow-headers":"authorization, x-client-info, apikey, content-type","access-control-allow-methods":"POST, OPTIONS"}});
}

function safeMessages(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.slice(-8).flatMap(item => {
    if (!item || typeof item !== "object") return [];
    const role = item.role === "assistant" ? "assistant" : item.role === "user" ? "user" : "";
    const content = typeof item.content === "string" ? item.content.trim().slice(0,500) : "";
    return role && content ? [{role,content}] : [];
  });
}

function safeProducts(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.slice(0,30).flatMap(item => {
    if (!item || typeof item !== "object") return [];
    const product = item as Record<string, unknown>;
    const id = String(product.id || "").slice(0,32);
    const name = String(product.name || "").trim().slice(0,120);
    const category = String(product.category || "").trim().slice(0,60);
    const features = String(product.features || "").trim().slice(0,240);
    const price = Number(product.price);
    const rating = Number(product.rating);
    if (!/^\d{1,8}$/.test(id) || !name || !category || !Number.isFinite(price) || price < 0 || !Number.isFinite(rating)) return [];
    return [{id}];
  });
}

function enforceUserLimit(userId: string) {
  const now = Date.now();
  const fresh = (recentRequests.get(userId) || []).filter(time => now - time < 60_000);
  if (fresh.length >= 20) return false;
  fresh.push(now);
  recentRequests.set(userId, fresh);
  return true;
}

Deno.serve(async request => {
  const origin = request.headers.get("origin");
  const corsOrigin = allowedOrigin(origin) ? origin! : "";
  if (!corsOrigin) return response({error:"origin_not_allowed"}, 403);
  if (request.method === "OPTIONS") return new Response("ok", {headers:{"access-control-allow-origin":corsOrigin,"vary":"Origin","access-control-allow-headers":"authorization, x-client-info, apikey, content-type","access-control-allow-methods":"POST, OPTIONS"}});
  if (request.method !== "POST") return response({error:"method_not_allowed"}, 405, corsOrigin);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const apiKey = Deno.env.get("NOVA_AI_API_KEY");
  if (!supabaseUrl || !anonKey) return response({error:"supabase_not_configured"}, 503, corsOrigin);
  if (!apiKey) return response({error:"provider_not_configured"}, 503, corsOrigin);

  const authorization = request.headers.get("authorization") || "";
  if (!authorization.startsWith("Bearer ")) return response({error:"authentication_required"}, 401, corsOrigin);
  const supabase = createClient(supabaseUrl, anonKey, {global:{headers:{authorization}}});
  const {data:{user},error:authError} = await supabase.auth.getUser();
  if (authError || !user) return response({error:"authentication_required"}, 401, corsOrigin);
  if (!enforceUserLimit(user.id)) return response({error:"rate_limited"}, 429, corsOrigin);

  if (Number(request.headers.get("content-length") || 0) > 24_000) return response({error:"request_too_large"}, 413, corsOrigin);
  const rawBody = await request.text();
  if (rawBody.length > 24_000) return response({error:"request_too_large"}, 413, corsOrigin);
  let body: Record<string, unknown>;
  try { body = JSON.parse(rawBody); } catch { return response({error:"invalid_json"}, 400, corsOrigin); }
  const messages = safeMessages(body.messages);
  const requestedIds = new Set(safeProducts(body.products).map(product => product.id));
  const products = sampleCatalog.filter(product => requestedIds.has(product.id));
  if (!messages.length || !products.length) return response({error:"message_and_catalog_required"}, 400, corsOrigin);

  const system = [
    "You are NOVA, a careful shopping discovery assistant.",
    "Use only the supplied local sample catalog and conversation. The catalog is sample data.",
    "Never claim current stock, live prices, shipping times, seller verification, product safety certification, or verified customer reviews.",
    "Never invent product details. If the catalog cannot answer, say what is unknown and ask one useful follow-up.",
    "Recommend only exact product IDs from the supplied catalog. Keep the answer concise, clear, and non-pressuring.",
    "Return only valid JSON in this shape: {\"answer\":\"plain text\",\"productIds\":[\"id\"]}. Include at most five IDs and no markdown."
  ].join(" ");
  const providerMessages = [
    {role:"system",content:system},
    {role:"user",content:"Available NOVA sample products (JSON): " + JSON.stringify(products)},
    ...messages
  ];
  const endpoint = (Deno.env.get("NOVA_AI_BASE_URL") || "https://api.openai.com/v1/chat/completions").replace(/\/+$/, "");
  const model = Deno.env.get("NOVA_AI_MODEL") || "gpt-4o-mini";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25_000);
  try {
    const upstream = await fetch(endpoint, {
      method:"POST",
      signal:controller.signal,
      headers:{"authorization":"Bearer " + apiKey,"content-type":"application/json"},
      body:JSON.stringify({model,messages:providerMessages,temperature:0.2,max_tokens:350})
    });
    if (!upstream.ok) return response({error:"provider_request_failed"}, 502, corsOrigin);
    const payload = await upstream.json();
    const content = payload?.choices?.[0]?.message?.content;
    if (typeof content !== "string") return response({error:"provider_response_invalid"}, 502, corsOrigin);
    const cleaned = content.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    let result: {answer?:unknown,productIds?:unknown};
    try { result = JSON.parse(cleaned); } catch { return response({error:"provider_response_invalid"}, 502, corsOrigin); }
    const allowedIds = new Set(products.map(product => product.id));
    const productIds = Array.isArray(result.productIds)
      ? [...new Set(result.productIds.map(String).filter(id => allowedIds.has(id)))].slice(0,5)
      : [];
    const answer = typeof result.answer === "string" ? result.answer.trim().slice(0,700) : "Here are a few sample catalog matches.";
    return response({answer,productIds,mode:"provider"}, 200, corsOrigin);
  } catch {
    return response({error:"provider_unavailable"}, 502, corsOrigin);
  } finally {
    clearTimeout(timeout);
  }
});

