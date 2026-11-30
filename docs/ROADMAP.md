# GLL Open World — Development Roadmap

**Prepared:** 30 November 2026  
**Target:** Build an original 3D economy simulator with the broad gameplay pillars of Capital Rift, while keeping Open World's own code, art direction, systems, names, and interface.

This roadmap is based on the public-facing Capital Rift feature outline and an inspection of the current `main` branch. The public feature outline confirms the broad loop: a real-map world, starter businesses, shops and restaurants, land and buildings, surveys and mining, factories and ports, a global exchange, and business income that can continue while the player is away. It is not a complete specification of every in-game rule. Reference: https://capitalrift.com/

## 1. Product direction

The intended experience is a persistent-feeling 3D world where a player can start with a small operation and build a connected business empire.

The game should be built around six pillars:

1. **A world worth exploring:** real-world geography, recognizable cities, roads, property, and buildable land.
2. **Businesses that serve a purpose:** carts, shops, restaurants, farms, and industrial operations all participate in the same economy.
3. **Ownership and building:** players can buy land or buildings, own or rent individual spaces, customize interiors, and construct their own properties.
4. **Connected production:** raw resources become materials, materials become products, and products move through storage, transport, businesses, and markets.
5. **A coherent economy:** prices, inventory, wages, rent, power, loans, company finances, and trade must affect one another.
6. **Long-term progression:** players can grow from a small business to a large property, production, and company portfolio.

The goal is to recreate the *type of gameplay loop*, not to copy Capital Rift's source code, artwork, written content, branding, or exact interface. Open World should retain its own visual identity and improve the systems where it makes sense.

## 2. What already exists on Open World's main branch

Do not rebuild these systems from scratch. Extend them and connect them.

| Area | Existing foundation | Main work still needed |
|---|---|---|
| World | Three.js world, true-scale Earth coordinates, OpenStreetMap city data, city streaming, roads, actors, landmarks, traffic, and a fallback city generator | Improve reliability, performance, world navigation, and the future shared-world data model |
| Starter economy | Buyable street plots, food carts, customer queues, manual serving, vendors, crews, offices, and an Empire view in `js/systems/eco.js` | General-purpose shops and restaurants, full inventory, restocking, and more consistent business operations |
| Property | Room/floor title deeds, buy/rent flows, landlord listings, interior/dollhouse views, furniture, and custom building design | Broader land and whole-building ownership, stronger property management, and better integration with business types |
| Extraction | Mining claims, surveys/deposits, mining crews and machines, farm parcels, and offshore oil rigs | A consistent resource inventory and stronger connections to production, storage, and trade |
| Industry and power | Machines, factory-floor placement, refining/Works, the Grid, generators, and construction materials | Recipe-driven production chains, maintenance, warehouses, transport, and ports |
| Markets and finance | Open Exchange order book, separate Ore Exchange, banks, cards, loans, rivals, and company/company-stock client modules | One coherent commodity economy and the missing company server implementation |
| Persistence | Shared `STATE`, local save packs and migrations, save export/import, plus hosted-site save syncing | Server-authoritative shared ownership, trades, inventory, companies, and world activity |
| Learning and help | Starter tutorial, Business Academy chapter engine, searchable Help book, and graphics settings | Add chapters as features ship and improve first-session guidance |

### Important gaps and technical realities

- **A real-map world is not yet a shared live world.** The Earth and city data are available to each client, but the core game economy is still mostly local player state. Server-backed save syncing is not the same as multiple players seeing and affecting the same businesses and market in real time.
- **The company features are not complete online features yet.** `js/systems/companies.js` and `companystocks.js` are client-side integrations. `docs/companies-api.md` explicitly says the production server half does not exist; the mock server and tests are for development only.
- **The two market systems have different jobs today.** `market.js` has a synthetic order-book market, while `exchange.js` tracks mining resources and daily-moving prices. They need a shared transaction and item model before they can represent one connected global economy.
- **There is no dedicated ports/logistics system in the current `js/systems/` list.** Shipping, warehouses, freight capacity, and transport costs are major new work.
- **The current cart loop is not the same thing as a full shop/restaurant management system.** Build on the cart and property systems, but add the inventory, products, staff, operating costs, and sales rules needed by other business types.
- **Repository documentation is behind the code.** The current code/version files show v2.102, while `README.md` still says v2.60 and the project header in `AGENTS.md` references v2.99. Bring the docs back into agreement before the next release.
- **The main and development branches have diverged.** Reconcile them deliberately before starting a large feature; do not assume the development branch contains every change from main.

## 3. Development phases

### Phase 0 — Stabilize the baseline

**Purpose:** Make sure the game that already exists is understood, testable, and safe to extend.

Work:
- Treat `main` as the release baseline. The repository guidance says GitHub Pages deploys from main and the hosted game may pull from main.
- Reconcile `TopTierDevelopment-Thiessen` with the current main history before using it for new feature work.
- Update stale version references in `README.md` and `AGENTS.md`.
- Complete release bookkeeping for the latest main-branch atmosphere addition: add the appropriate `CHANGES.md` entry and follow the repo's version-bump rules before calling it a formal release.
- Run the existing CI and regression scripts, including save/sync, banks, loans, companies, guide, Help book, and save import/export checks.
- Add regression coverage for the main systems that currently lack comparable tests: world loading, property, mining, factory placement, production, and markets.
- Keep `game.html` as the frozen pre-module baseline. New gameplay work belongs in the modular files, especially `js/systems/`.

**Exit check:** The current game boots without console errors, existing saves still load, the existing tests pass, and the release/development branch workflow is clear.

### Phase 1 — Build the shared economy foundation

**Purpose:** Prevent every new system from inventing its own incompatible inventory, price, and accounting rules.

Work:
- Define a single item/product catalog with stable IDs, names, categories, units, storage rules, and whether an item is raw, intermediate, or finished.
- Define recipes with explicit inputs, outputs, production time, machine requirements, and power requirements.
- Standardize inventory operations: add, remove, reserve, transfer, consume, sell, and discard.
- Standardize economic transactions: purchase, sale, wages, rent, power bills, maintenance, loan payments, and fees.
- Give every business a common operating model: location, owner, status, inventory, staff, costs, revenue, and upgrade state.
- Make offline settlement use the same rules as normal gameplay. It must account for inventory, wages, power, rent, and production limits rather than simply granting unbounded income.
- Preserve the current save format through explicit migrations in `js/save.js`. Keep the export/import validation working.
- Design service boundaries so local play can keep working while shared operations can later be validated by a server.

**Exit check:** A test can run a business day, reconcile its starting cash and inventory with all transactions, and produce the same result after save/reload and offline settlement.

### Phase 2 — Complete the business progression

**Purpose:** Turn the existing food-cart start into a full business ladder.

Work:
- Keep the existing cart, plot, customer, serving, and vendor systems.
- Add configurable retail shops and restaurants that can operate in rented or owned rooms.
- Add product selection, menus, prices, stock levels, supplier/restock orders, opening hours, and business upgrades.
- Add a consistent employee model for hiring, roles, wages, capacity, and performance. Reuse the existing vendor and crew concepts where possible.
- Make demand depend on location, foot traffic, nearby population, product fit, price, stock, and competition.
- Provide a clear daily report showing sales, costs, wages, inventory changes, and profit.
- Make unattended businesses continue under the same bounded offline rules.

**Exit check:** A new player can start with a cart, build enough capital to open a shop or restaurant, stock it, hire staff, and see understandable sales and profit reports.

### Phase 3 — Expand land, buildings, and property management

**Purpose:** Make property a meaningful business system rather than only a place to put objects.

Work:
- Extend current plot and room/floor title deeds toward whole-building and larger land ownership.
- Support buying, renting, listing, renewing, ending, and transferring property agreements.
- Add property upgrades, upkeep, valuation, and clear ownership history.
- Connect the existing building designer to land rules, construction materials, and permitted building footprints.
- Improve interior management so furniture, equipment, rooms, and tenants work together.
- Allow an owner to divide suitable buildings into rentable units and manage tenants from one property view.
- Keep placement checks consistent with roads, buildings, water, and plot boundaries.

**Exit check:** A player can acquire land, construct and customize a building, divide it into usable spaces, and rent or operate those spaces without losing the property state after reload.

### Phase 4 — Connect farming, mining, and raw resources

**Purpose:** Make the world produce the inputs that businesses and factories need.

Work:
- Expand the existing mining survey and claim systems with clear deposit quality, quantity, extraction rates, equipment limits, crew costs, and depletion.
- Expand farm parcels into crop cycles, yields, seeds, storage, and seasonal or regional differences.
- Connect offshore oil rigs to crude oil, fuel, and other downstream products.
- Give all extracted and harvested goods stable item IDs and consistent units.
- Add shared storage rules and ownership-aware stockpiles.
- Make resource location and availability matter, while keeping the rules understandable to players.

**Exit check:** Mining, farming, and oil production all create inventory that can be stored, transported, processed, or sold using the same item and transaction systems.

### Phase 5 — Build manufacturing, energy, and logistics

**Purpose:** Create the connected industrial loop.

Work:
- Extend the existing Machines, Factory Floor, and Works systems into recipe-driven production chains.
- Support production queues, machine capacity, input shortages, output storage, downtime, maintenance, and operating costs.
- Connect the Grid and player generators to actual production consumption.
- Add warehouses and storage facilities with capacity limits and inventory views.
- Add freight and transport: vehicles or carriers, routes, capacity, travel time, fees, and delivery status.
- Add ports and shipping as a new system, allowing goods to move between distant regions and markets.
- Make transport costs and delivery time affect business profitability.

**Exit check:** A complete chain works end to end: extract or grow raw inputs, store them, transport them, process them in a powered factory, and deliver finished products to a business or the exchange.

### Phase 6 — Connect markets, companies, and finance

**Purpose:** Make economic activity from every system affect the same economy.

Work:
- Create one commodity transaction model shared by resource sales, business purchasing, factory inputs, and market orders.
- Make prices respond to supply, demand, available stock, and trade volume rather than unrelated per-system price changes.
- Support buy/sell orders, matching, fees, trade history, and clear inventory settlement.
- Keep commodity trading distinct from company-share ownership; they are related systems, but not the same asset.
- Finish the company server API described in `docs/companies-api.md`: membership, roles, company wallets, business assignments, stock listings, share ownership, orders, and ledger history.
- Extend the existing banks and loans where useful, but ensure every balance and transaction is game-only.
- Add business and company reports that explain revenue, expenses, assets, debt, and net worth.

**Exit check:** A resource produced by one player or business can be bought by another business, consumed by a factory, and sold onward, with the money and inventory recorded exactly once.

### Phase 7 — Deliver the persistent shared world

**Purpose:** Move from a mostly local simulation to the shared-world experience that is central to the target direction.

This phase requires server work; it cannot be completed by front-end JavaScript or GitHub Pages alone.

Work:
- Define server-owned records for player identity, cash, inventory, properties, businesses, companies, orders, and transactions.
- Validate purchases, sales, production, property transfers, and company actions on the server. Never trust the browser to decide another player's balance or ownership.
- Extend the hosted API beyond save syncing to support shared world state and real player-to-player transactions.
- Make company and company-stock features visible only when their real server endpoints are available; keep the mock server test-only.
- Add online presence and safe synchronization of nearby players and shared objects.
- Start with a small private test world and a small number of accounts before wider rollout.
- Keep single-player/local development usable when the hosted API is unavailable.

**Exit check:** Two separate test accounts can see the same shared ownership and trade results, and cannot duplicate money, inventory, or property by replaying requests or changing browser state.

### Phase 8 — Polish, progression, and release quality

**Purpose:** Make the large simulation understandable and dependable.

Work:
- Expand the existing Business Academy and Help book as each feature ships.
- Add clear dashboards for business performance, inventory, production, shipping, property, companies, and personal net worth.
- Add a world activity feed, useful rankings, and market summaries without overwhelming the player.
- Improve phone/tablet layouts, input controls, accessibility, and loading states.
- Profile large cities, object counts, production updates, and network traffic; add quality settings where needed.
- Add backups, save recovery, error reporting, server monitoring, and rollback procedures.
- Run a full release checklist before promoting changes to main.

**Exit check:** A new player can understand the first steps, an experienced player can manage a large operation, and the game remains stable on both desktop and mobile.

## 4. Recommended implementation order

The phases above are the overall destination. The practical order for coding is:

1. **Baseline audit and test pass** — confirm which branch is authoritative, fix documentation drift, and record the current behavior.
2. **Shared item, inventory, transaction, and offline-settlement rules** — do this before adding many more products or recipes.
3. **Shop/restaurant vertical slice** — connect a rented room, furniture/equipment, staff, inventory, customer demand, and daily reporting.
4. **Resource-to-factory vertical slice** — connect one mined resource through storage, processing, power, transport, and a sale.
5. **Commodity exchange integration** — use the same items and transactions as businesses and factories.
6. **Company server work and shared-world foundation** — build and test the server contract before turning on real multiplayer features.
7. **Broaden the catalogs and content** — add more buildings, products, recipes, machines, regions, and business types after the first complete loops work.
8. **Balance and polish** — tune prices, costs, progression, visuals, controls, and performance.

## 5. Rules for every feature

- Add features in the existing modular architecture; avoid replacing the large game shell or rewriting working systems without a specific reason.
- Keep new gameplay systems in `js/systems/` and follow the additive integration patterns already used in the codebase.
- Store durable gameplay data in `STATE`, and add safe save migrations whenever the data shape changes.
- Keep game currency and financial systems entirely simulated. No real-money trading, cash-outs, or real-world financial services.
- Use original code, names, interface design, and art. Keep required OpenStreetMap attribution and comply with the data license.
- Add automated tests for rules and state changes, plus browser tests for UI and 3D interactions.
- Check desktop and phone layouts, browser console errors, save/reload, older saves, and offline settlement.
- Follow `AGENTS.md`: main is the release branch, so do not promote untested gameplay code to it. Keep `game.html` as the historical baseline.

## 6. First milestone to start with

**Milestone 1: Economy foundation audit and specification.**

Before adding another large feature, map the current item/resource lists, prices, stockpiles, recipes, business income, wages, rent, power costs, and offline settlement into one design document. Identify which existing functions can be reused and which rules conflict. Then define the shared item and transaction contracts and write tests for them.

This is the safest starting point because it connects systems that already exist and prevents every later feature from creating a separate, incompatible economy.
