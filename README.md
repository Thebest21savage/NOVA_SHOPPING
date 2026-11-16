# NOVA Shopping

NOVA is a responsive sample storefront with product search and filtering, product details, local cart and saved items, comparison, Supabase customer accounts, and Stripe Checkout integration points. The visual system is black and white with soft, rounded surfaces.

The 12 products and their illustrations live in the frontend sample catalog. Prices, previous prices, ratings, review counts, availability, delivery, offers, and story content are examples; they are not live marketplace data. Supabase and Stripe only work when their services are configured.

## Project structure

```text
NOVA_SHOPPING/
├── index.html
├── pages/
│   ├── ai.html                 # Catalog discovery and optional provider-backed shopping assistant
│   ├── discover.html           # NOVA editorial sample feed
│   └── product.html            # Product decision and detail page
├── css/
│   ├── main.css                # Design tokens, global layout, homepage and header
│   ├── components.css          # Storefront cards, dialogs, tools and responsive rules
│   ├── animations.css          # Motion and reduced-motion support
│   ├── rounded.css             # Shared corner and soft-shape system
│   ├── product-detail.css      # Product detail layout
│   ├── ai.css                  # NOVA AI page
│   └── discover.css            # Discover feed
├── js/
│   ├── products.js             # Sample catalog, cards, categories and comparison
│   ├── shopping-engine.js      # Local intent parsing, catalog ranking and search
│   ├── cart.js                 # Cart and saved items in local storage
│   ├── search.js               # Search, categories, filters and sort
│   ├── auth.js                 # Supabase sign-in, sign-up and order history
│   ├── checkout.js             # Stripe Checkout handoff
│   ├── ai-shopping.js          # NOVA AI page and local/provider mode selection
│   ├── discover.js             # Browser-local sample-feed interactions
│   ├── product-detail-data.js  # Product notes for sample catalog items
│   ├── product-page.js         # Product detail rendering and interactions
│   └── app.js                  # Homepage wiring and modal/tool actions
├── assets/images/              # Original local SVG illustrations
├── supabase/
│   ├── config.toml
│   ├── schema.sql
│   └── functions/
│       ├── create-checkout/index.ts
│       ├── stripe-webhook/index.ts
│       └── nova-shopping-assistant/index.ts
├── config.example.js           # Public Supabase URL/key placeholders only
└── README.md
```

## Run locally

Serve the project over HTTP so browser JavaScript modules work. Opening `index.html` via `file://` is not supported.

```powershell
py -m http.server 8000
```

Then open `http://localhost:8000`. Python on macOS/Linux can use `python3 -m http.server 8000`.

The storefront, local search, catalog demo, cart, saved items, comparison, and Discover sample interactions can be explored without a backend. Copy `config.example.js` to the ignored `config.js` and set the project URL and public anon key to enable Supabase account features. Never put a Supabase service-role key, Stripe secret, or model provider key in browser files.

## NOVA AI

NOVA AI works in **catalog demo mode** by default. It parses category and budget language, ranks the local sample catalog, and handles follow-up requests such as “something cheaper” using the prior shortlist. It is a transparent catalog algorithm, not a generative AI model.

An optional OpenAI-compatible provider can interpret shopping requests through the authenticated `nova-shopping-assistant` Supabase Edge Function:

1. Configure Supabase in your private `config.js` and sign in to a NOVA account.
2. Link the Supabase CLI to the project and deploy the function:

   ```sh
   supabase login
   supabase link --project-ref YOUR_PROJECT_REF
   supabase functions deploy nova-shopping-assistant
   ```

3. Set the provider API key and an exact comma-separated list of allowed website origins as Supabase Edge Function secrets. For local development, include `http://localhost:8000`; for production, include your site origin.

   ```sh
   supabase secrets set NOVA_AI_API_KEY=YOUR_PROVIDER_KEY NOVA_AI_ALLOWED_ORIGINS="http://localhost:8000,https://your-domain.example" NOVA_AI_MODEL=gpt-4o-mini
   ```

   `NOVA_AI_BASE_URL` is optional and defaults to the OpenAI chat completions endpoint. Keep the provider key in Supabase secrets. A provider account may incur usage charges according to its own plan.

4. In your private `config.js`, set `enableAiProvider: true`. The page calls the function only for a signed-in user. If it is not configured, unavailable, or rejects a request, NOVA clearly returns to local catalog demo mode.

The function verifies the signed-in user, checks the configured origin, bounds the request and catalog payload, limits requests per user on a best-effort in-memory basis, filters requested and returned IDs against a server-side copy of NOVA’s sample catalog, and never sends the provider key to the browser. Keep that server catalog aligned when the frontend sample products change. Product prices, reviews, fulfillment, and inventory remain sample data in either mode. A separate deployment rate limiter is recommended before a public launch.

## Supabase and Stripe

Run `supabase/schema.sql` in the Supabase SQL editor to install the existing account, order, seller, rewards, price alert, list, and catalog tables. The project’s existing `create-checkout` and `stripe-webhook` functions remain in place. Their Stripe secret and webhook settings must stay in server-side Supabase secrets. Seller applications require the schema and a signed-in account; seller storefronts and payouts are not implemented. Price targets can be saved locally or to an account; no automatic price monitor or alert sender exists.

## Search, shopping and Discover

- Homepage search, category selection, new arrivals, price/rating filters, sorting, saved items, deals, and comparison use the same local sample catalog.
- Product details retain the gallery, comparison, sample reviews, specifications, price examples, and related items. Review, video, seller offer, and price history content is clearly presented as illustrative.
- Discover stories are editorial sample cards, not user or creator submissions. Followed collections, likes, private notes/comments, saved products, and sharing shortcuts are device-local. They are not published to a shared social feed.
- Cart and saved items continue to use browser local storage. Checkout uses the existing Supabase Edge Function when configured.
- NOVA Tools replaces text prompts with forms. Rewards show only data already in the connected ledger.

## Accessibility and responsive behavior

The interface uses semantic headings, labeled controls, keyboard-accessible actions, visible focus states, reduced-motion support, and narrow-screen layouts. Product illustrations are original SVG assets so their appearance remains crisp at different sizes.

