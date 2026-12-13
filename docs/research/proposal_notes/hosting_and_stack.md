# Hosting and realtime stack for Frontier Outpost (as of 7 December 2026)

Workload assumed throughout (from the brief): 4-player matches, 20 simultaneous-move rounds of about 15-20 s, so about 5-7 min per match. Chat. An authoritative server holds state, resolves rounds and enforces deadlines. It pushes to browsers and long-polls or streams to agents (HTTP/MCP). It writes an append-only log of about 25 records per match. v0 is zero-dependency Node.js (node:http + SSE, in-memory state). Targets: tens of concurrent matches in pilots, up to thousands of agent-only headless matches.

Dating note: most pages were fetched on 6 December 2026 (stored copies), with these exceptions. The Fly.io pricing page copy dates from 23 September 2026. The boardgame.io GitHub copy dates from 29 October 2026. The PartyServer README copy (v0.5.6) dates from 1 December 2026. Where a page shows a "last_updated" date it is given inline.

---

## 1. Vercel: can it host this?

### Takeaway
Vercel can host the static client, simple API routes and an MCP endpoint. It is a poor fit for the authoritative match server. WebSockets have been in public beta since June 2026, but every connection or long-poll is still capped by function max duration (300 s on Hobby). That is shorter than one match. Instances share no memory, so match state and round timers have to live in an external store such as Redis. Hobby is also restricted to non-commercial use.

### Cited Findings
- Vercel Functions (Fluid compute) max duration: "Hobby: 300s default and maximum. Pro and Enterprise: 300s default, 800s maximum, and 1800s extended maximum Beta." A function that runs past it returns 504 `FUNCTION_INVOCATION_TIMEOUT`. Max duration "includes time spent processing the request and sending the response, including streamed responses" (so SSE and long-polls count too). Source: [Vercel Functions Limits, last_updated 2026-08-24](https://vercel.com/docs/functions/limitations)
- Edge runtime: must "begin sending a response within 25 seconds" and can stream "for up to 300 seconds" — [Vercel Functions Limits](https://vercel.com/docs/functions/limitations)
- Memory: Hobby 2 GB / 1 vCPU max. Pro/Ent up to 4 GB / 2 vCPU. Functions run in a single region by default (`iad1`), and only Pro/Enterprise can set multiple regions. Limit of 1,024 file descriptors shared across concurrent executions — [Vercel Functions Limits](https://vercel.com/docs/functions/limitations)
- Vercel suggests [Vercel Workflows](https://vercel.com/docs/functions/limitations) "for workloads that require unlimited execution time" (pause/resume for minutes to months) — [Vercel Functions Limits](https://vercel.com/docs/functions/limitations)
- WebSockets: Vercel Functions now "serve WebSocket connections natively". Support "is in public beta on all plans" and runs on Fluid Compute. Public beta began June 22, 2026 (Python followed on July 23, 2026). The guide was last updated October 1, 2026 — [Vercel KB: Do Vercel Functions support WebSocket connections?](https://vercel.com/guides/do-vercel-serverless-functions-support-websocket-connections)
- On WebSocket duration, the same guide says a connection "closes when the function reaches its maximum duration," so max duration "sets how long a single connection can stay open." That is 300 s on Hobby, 800 s on Pro and 1,800 s in the Pro/Ent beta — [Vercel KB WebSockets](https://vercel.com/guides/do-vercel-serverless-functions-support-websocket-connections)
- WebSocket billing: Active CPU "applies only while your code processes messages, so an idle connection doesn't accrue CPU time". Provisioned Memory "bills for the lifetime of the instance" — [Vercel KB WebSockets](https://vercel.com/guides/do-vercel-serverless-functions-support-websocket-connections)
- Fan-out: "New WebSocket connections aren't guaranteed to reach the same function instance", and in-memory variables reach only connections on their own instance. Vercel recommends Redis from the Vercel Marketplace for pub/sub across instances. The guide recommends SSE for server-to-client only and WebSockets for "multiplayer state". It gives reconnect guidance (exponential backoff from 1 s to 30 s with jitter, and reload state after reconnecting). No numeric connection limit is given — [Vercel KB WebSockets](https://vercel.com/guides/do-vercel-serverless-functions-support-websocket-connections)
- Hobby included usage per month: Fast Data Transfer 100 GB, Fast Origin Transfer 10 GB, CDN Requests 1,000,000, Active CPU 4 CPU-hrs, Provisioned Memory 360 GB-hrs, Function Invocations 1,000,000, Workflow Events 50,000. Runtime logs are kept for 1 hour. WAF allows up to 3 custom rules and up to 10 IP blocks. Over the limit, "you will have to wait until 30 days have passed before you can use the feature again" — [Vercel Hobby Plan, last_updated 2026-11-12](https://vercel.com/docs/plans/hobby)
- "Vercel can pause a Hobby team that exceeds its included usage limits … a paused Hobby team doesn't resume on its own when that period ends." Pro overage rates: Function Invocations $0.60 per 1M, Active CPU from $0.128/hr, Provisioned Memory from $0.0106/GB-hr — [Vercel Fair Use Guidelines, last_updated 2026-11-12](https://vercel.com/docs/limits/fair-use-guidelines)
- Pro developer seats cost $20 per user per month — [Vercel Hobby Plan](https://vercel.com/docs/plans/hobby)

### Inferences
- **Fit:** Static client (CDN), a REST "create match / join / submit move" API and an MCP endpoint all fit Vercel. A persistent authoritative game loop does not. Three reasons:
  1. A match (about 5-7 min) is longer than the 300 s Hobby connection cap, so every browser and agent connection would be forcibly cycled at least once per match.
  2. State would sit in Redis with round deadlines resolved lazily ("resolve if deadline passed" on each request) or by Workflows/cron. That is a major rewrite of the in-memory v0.
  3. Instances share no memory, so each push needs Redis pub/sub.
- **Hobby budget:** 360 GB-hrs of provisioned memory equals about 180 instance-hours at 2 GB. That is a quarter of a month for one always-warm instance, so long-polling agents for thousands of matches could exhaust Hobby. Exceeding the limit pauses the team for 30 days, which is a serious risk mid-pilot.
- **Commercial use:** An independent research project is arguably non-commercial, but if the project later has funders or a company, Hobby would no longer qualify.

### Gaps
- I could not retrieve the exact Hobby "personal, non-commercial use only" wording or Vercel's definition of commercial use. The fetched Hobby and Fair Use pages did not include it, and the "Never fair use" list rendered empty. The restriction itself is long-standing in Vercel's Terms (vercel.com/legal/terms), but verify the current text there.
- Vercel's companion guide "Publish and subscribe to realtime data on Vercel", which compares realtime providers, was not fetched. The WebSocket guide names only Redis.

---

## 2. Cloudflare Workers + Durable Objects, PartyKit/PartyServer, Pages

### Takeaway
One Durable Object (DO) per match is the most natural fit for this workload. It is a single-threaded, strongly consistent actor with its own SQLite, and it can hold WebSockets with hibernation and serve HTTP long-polls. Free-plan SQLite DOs plus the $5/month Workers Paid plan cover the pilot and 10k agent-only matches per month for single-digit dollars. The cost is a rewrite from node:http to the Workers/DO runtime.

### Cited Findings
- **DO compute pricing (Free / Paid):**
  - Requests: 100,000/day free. Paid includes 1M/month, then $0.15 per million. Requests "include HTTP requests, RPC sessions, WebSocket messages, and alarm invocations".
  - Duration: 13,000 GB-s/day free. Paid includes 400,000 GB-s/month, then $12.50 per million GB-s.
  - Incoming WebSocket messages bill at a 20:1 ratio (100 messages = 5 requests). Each connection request counts as one request. "Outgoing messages and incoming protocol pings are not charged."
  - Source: [Cloudflare DO Pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)
- **DO SQLite storage (Free / Paid):**
  - Rows read: 5M/day free. Paid includes 25B/month, then $0.001 per million.
  - Rows written: 100,000/day free. Paid includes 50M/month, then $1.00 per million.
  - Stored data: 5 GB total free. Paid includes 5 GB-month, then $0.20/GB-month.
  - SQLite storage billing was enabled with a target of 7 January 2026.
  - On Free, "exceeding any limit makes further operations of that type fail". Daily limits reset at 00:00 UTC.
  - Source: [Cloudflare DO Pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)
- **Idle billing:** Calling `accept()` on a WebSocket "incurs duration charges for the whole connection unless the Hibernation API is used". Pending I/O can keep an object in memory for up to 15 minutes — [Cloudflare DO Pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)
- **DO limits (Free vs Paid):**
  - Objects: unlimited.
  - Classes: 100 on Free, 500 on Paid.
  - Storage per account: 5 GB on Free, unlimited on Paid.
  - Storage per object: 10 GB per the limits table. The FAQ says "10 GB on Workers Paid, or 1 GB on the Free plan", which conflicts with the table.
  - CPU per request: "30 seconds (default) / configurable to 5 minutes".
  - Received WebSocket messages: up to 32 MiB.
  - Soft limit of 1,000 requests per second per object.
  - Free plan: "Only Durable Objects with SQLite storage backend are available."
  - No stated limit on concurrent WebSockets per object.
  - Source: [Cloudflare DO Limits](https://developers.cloudflare.com/durable-objects/platform/limits/)
- **Hibernation API:**
  - "Billable Duration (GB-s) charges do not accrue during hibernation."
  - An evicted object loses its in-memory state, and the constructor re-runs on wake.
  - Per-connection state persists through `serializeAttachment` (max 16,384 bytes) "as long as the WebSocket remains healthy".
  - The runtime answers pings automatically, and "Ping/pong handling does not interrupt hibernation".
  - `setTimeout`/`setInterval` and alarms prevent hibernation while they are pending or running.
  - Outbound WebSockets never hibernate.
  - Source: [Cloudflare DO WebSocket best practices](https://developers.cloudflare.com/durable-objects/best-practices/websockets/)
- **Workers:**
  - Free: "100,000 per day" requests and "10 milliseconds of CPU time per invocation".
  - Paid: "minimum charge of $5 USD per month". Includes 10M requests/month (then $0.30 per million) and 30M CPU-ms/month (then $0.02 per million CPU-ms).
  - Source: [Cloudflare Workers Pricing](https://developers.cloudflare.com/workers/platform/pricing/)
- **Workers Free behaviour:** Past the limit, Workers Free returns Error 1027 until midnight UTC. Static asset requests are free and unlimited. Pages Functions share the Workers request quota. Source: secondary aggregator, checked 2 December 2026 — [flaviocopes free tiers](https://flaviocopes.com/hosting-free-tiers/)
- **PartyServer:**
  - A library "inspired by PartyKit" for real-time apps on DOs. `Server` extends `DurableObject`.
  - Adds room routing (`/parties/:server/:name`), lifecycle hooks and broadcast. Hibernation turns on with `static options = { hibernate: true }`.
  - Unlike PartyKit it has no bundled bindings for AI or static assets. DO bindings and migrations go in `wrangler.jsonc`.
  - Source: [PartyServer README (npm v0.5.6)](https://cdn.jsdelivr.net/npm/partyserver@0.5.6/README.md); repo at [github.com/threepointone/partyserver](https://github.com/threepointone/partyserver)
- **PartyKit:** Cloudflare acquired PartyKit — [Cloudflare blog: Cloudflare acquires PartyKit](https://blog.cloudflare.com/cloudflare-acquires-partykit); [PartyKit blog: partykit is joining cloudflare](https://blog.partykit.io/posts/partykit-is-joining-cloudflare/)

### Inferences
- **Mapping to the game:**
  - One DO per match (`idFromName(matchId)`), holding authoritative state in memory and SQLite.
  - Round deadlines run on DO alarms rather than `setTimeout`, because alarms survive eviction and `setTimeout` blocks hibernation.
  - Browsers connect with Hibernatable WebSockets.
  - Agents use HTTP long-poll (`GET /match/:id/wait?round=n`) held open by the DO until round resolution or about 20 s. An open long-poll keeps the DO active, so duration accrues while agents wait. That is acceptable at these sizes (see section 7).
  - The DO's single-threaded actor model removes race conditions in simultaneous-move resolution.
- **SSE vs WebSocket:** SSE streams from a DO would keep it in memory for the whole match with no hibernation. WebSockets with hibernation are cheaper for browsers. For a 6-minute match with round events every 15-20 s, though, the difference is small in absolute dollars.
- **PartyServer vs raw DO:** PartyServer is a thin convenience layer (rooms, broadcast, hibernation flag) and reasonable to use. A raw DO is about as easy for one room type.
- **Static client:** Serve it as Workers static assets (free, unlimited requests) or on Vercel/Pages. Keeping everything on one Worker avoids CORS and cross-provider auth.

### Gaps
- I did not confirm PartyKit's managed platform status (partykit.dev hosted deploys) in December 2026, so treat it as uncertain. PartyServer/DOs is the safe path.
- I did not fetch the exact memory figure used for DO duration billing. My understanding is that duration is billed at 128 MB per active object, and the cost estimates in section 7 assume this. Verify on the pricing page.
- I found no 2025-2026 engineering blog post on multiplayer games on DOs within the tool-call budget.

---

## 3. Alternatives with free tiers or low cost (and recent changes)

### Takeaway
For running the existing Node server nearly unchanged, the best low-cost options are Fly.io's new Free plan ($5/month of usage, launched 23 November 2026) and Railway (Free/Hobby $5). Render Free is unsuitable because it spins down after 15 minutes idle, takes about a minute to wake and can restart at any time. Supabase, Ably and Pusher free tiers cap concurrent connections at 100-500, which fits pilots but not thousands of matches. Colyseus Cloud has no free tier.

### Cited Findings
- **Fly.io:**
  - New Free plan: "$5 of usage every month" covering Machines, Postgres, Sprites, volumes, bandwidth and networking. Enough for "a hobby app on a shared-cpu-1x Machine, running all month … with no sleeping!" "At $5, you move to Pay As You Go and keep running. Nothing gets shut off." Dated 2026-11-23 — [Fly.io changelog: Introducing the Free plan](https://fly.io/changelog/introducing-the-free-plan.md)
  - Plan limits: personal orgs only. Without a card, $1 of credit that expires after 7 days. With a card, $5/month. Limits are 3 shared-CPU Machines, 3 Sprites and 5 GB of volumes. Crossing $5 "bills the whole month from $0", with no hard cap. Source: secondary aggregator, checked December 2026 — [flaviocopes](https://flaviocopes.com/hosting-free-tiers/). The primary changelog gives no numeric caps, so treat the aggregator detail as unverified.
  - Machine prices: shared-cpu-1x is $1.94/mo (256 MB), $3.19/mo (512 MB) and $5.70/mo (1 GB). Egress is $0.02/GB in North America and Europe, $0.04/GB in APAC and South America, and $0.12/GB in Africa and India. Volumes cost $0.15/GB-month. Source: [Fly.io pricing](https://fly.io/docs/about/pricing/) (fetched copy dated 23 September 2026)
  - History: Fly's free allowance was previously discontinued. See [Fly.io discontinued plans](https://fly.io/docs/about/discontinued-plans/) and [community thread "Free tier is dead?"](https://community.fly.io/t/free-tier-is-dead/20651). The Free plan reverses that as of November 2026.
- **Render Free:**
  - Spin-down: "Render spins down a Free web service that goes 15 minutes without receiving any inbound traffic". Waking "takes about one minute".
  - 750 free instance hours per workspace per month. WebSockets are supported, and a new WS connection wakes the service.
  - "Render might restart a Free web service at any time". No persistent disks and no scaling beyond one instance.
  - Free Postgres expires 30 days after creation, with 14 days' grace, then is deleted. It is limited to 1 GB with no backups. Free Key Value is in-memory only.
  - Source: [Render Free docs](https://render.com/docs/free)
- **Railway:**
  - Free: $0, with a trial of "$5 in credits for your first 30 days". Afterwards, monthly usage credits are given and "services waking on request". Up to 1 vCPU / 0.5 GB RAM per service and 0.5 GB volume.
  - Hobby: $5 minimum including $5 of usage. Pro: $20 minimum.
  - Rates: $0.00000386 per GB-s memory, $0.00000772 per vCPU-s and $0.05/GB egress.
  - Source: [Railway pricing](https://railway.com/pricing)
  - **Conflict:** the fetched railway.com page says $5 of monthly credits on Free after the trial, while the [flaviocopes aggregator (Dec 2026)](https://flaviocopes.com/hosting-free-tiers/) says "$1 credit/month". Verify on railway.com before relying on it.
- **Koyeb:** The pricing page now lists no free compute instance. The only free item is Postgres "Free 5h" (0.25 vCPU, 1 GB RAM, 1 GB storage). Banner: "Koyeb is joining Mistral AI" — [Koyeb pricing](https://www.koyeb.com/pricing). Koyeb has written about the cost of abuse on free compute: [Koyeb blog: Sustaining free compute in a hostile environment](https://www.koyeb.com/blog/sustaining-free-compute-in-a-hostile-environment). This suggests its free instance has been removed or reduced; the date of the change is unverified.
- **Deno Deploy Free:** 1M requests, 20 GiB egress, 10 CPU hours, 150 GiB-hours memory and 1 GiB Deno KV per month. Idle apps shut down after 20-30 s. Source: aggregator, checked 2 December 2026 — [flaviocopes](https://flaviocopes.com/hosting-free-tiers/)
- **Google Cloud Run:** Always-free tier of 2M requests, 180,000 vCPU-s and 360,000 GB-s per month, plus $300 of credit for 90 days. A card is required, and an alerts-only budget doesn't stop spending. Source: aggregator — [flaviocopes](https://flaviocopes.com/hosting-free-tiers/)
- **Heroku:** Free dynos and free Postgres were removed from 28 November 2022. Eco dynos cost $5/month and sleep after 30 min — [flaviocopes](https://flaviocopes.com/hosting-free-tiers/)
- **Netlify Free:** 300 credits/month with a hard cap. Going over on one project pauses all projects — [flaviocopes](https://flaviocopes.com/hosting-free-tiers/)
- **Supabase Free:**
  - Database: 500 MB per project. Egress: 5 GB. MAUs: 50,000.
  - Realtime: "200 included" concurrent peak connections, "2 Million included" messages per month and a 256 KB max message.
  - "Limit of 2 active projects." "Free projects are paused after 1 week of inactivity."
  - Pro from $25/month includes 500 Realtime connections (then $10 per 1,000) and 5M messages (then $2.50 per million).
  - Source: [Supabase pricing](https://supabase.com/pricing)
- **Ably Free:** 6,000,000 messages/month. Beyond that, "Limited to 1,600 messages per hour until the start of the following month". 500 concurrent connections, 500 concurrent channels and 500 MAUs — [Ably Free package docs](https://ably.com/docs/platform/pricing/free)
- **Pusher Channels:** Sandbox (free) gives "200k" messages/day and "100" concurrent connections. The cheapest paid plan, Startup, is "$49/month" for 1M messages/day and 500 connections — [Pusher Channels pricing](https://pusher.com/channels/pricing)
- **Colyseus Cloud:** "Starting at $15/month" per location. Cluster (beta) is +$100/mo. "No imposed CCU/DAU/MAU limits". 32 locations. Free tier: "Not at the moment". Auto-scaling is only "planned" — [Colyseus Cloud](https://colyseus.io/cloud-managed-hosting/)

### Inferences
- **Fly.io Free** is now the cheapest way to run the v0 Node server unchanged as one always-on process (in-memory state, SSE, timers via `setTimeout`). A $3-6/mo machine within the $5 credit is ample for a pilot of tens of matches.
- **Scaling beyond one process** needs routing by match ID so that all players of a match reach the same machine. Fly offers request-replay routing for this (see Gaps).
- **Render Free** would drop matches on random restarts and cold-start for about a minute. Avoid it for live pilots. It is fine only for demos.
- **Hosted realtime (Supabase Realtime, Ably, Pusher)** solves only fan-out. An authoritative process is still needed for deadlines and resolution, so it adds a second vendor without removing the server. Free-tier connection caps (100-500) also cap concurrent human matches at roughly 25-125 (4 connections per match). Probably not worth it given that DOs or a single Node process can push directly.
- **Supabase pausing** after 7 days of inactivity is a risk between pilot waves.

### Gaps
- I did not verify Firebase (Spark plan: Realtime Database simultaneous connections, Firestore quotas) in this session.
- I did not verify Fly.io request routing for sticky sessions (the `fly-replay` header).
- I did not verify Koyeb's exact free-instance removal date.

---

## 4. Data storage for research logs

### Takeaway
The log volume is tiny: about 25 records per match, so 10k matches is around 250k records, probably under 200 MB of JSONL. Any free tier holds it. The cleanest pattern is to append to the match DO's SQLite (or a local file) during the match, then write one immutable JSONL object per match to Cloudflare R2 at match end. R2 has free egress, and 10k objects per month is well within free Class A operations. Batch-convert to Parquet for DuckDB analysis. Postgres (Neon free) is optional for cross-match queries.

### Cited Findings
- **Cloudflare R2 free:** "10 GB-month / month" storage, 1M Class A (writes) and 10M Class B (reads) per month. Paid rates: $0.015/GB-month, $4.50 per million Class A and $0.36 per million Class B. Egress: "Free" — [Cloudflare Workers/R2 pricing](https://developers.cloudflare.com/workers/platform/pricing/)
- **DO SQLite free:** 100,000 rows written/day and 5 GB in total. Paid includes 50M rows written/month — [Cloudflare DO Pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)
- **Neon Free:**
  - 100 projects, 1 GB storage per project (20 GB in total), 100 CU-hours per project and 5 GB egress per project.
  - Scale-to-zero after 5 minutes of inactivity, "always on and cannot be turned off". 10 branches per project.
  - Launch plan: $0.106 per CU-hour and $0.35 per GB-month, with "no monthly minimum".
  - Page "Last updated: 2026-12-01".
  - Source: [Neon pricing](https://neon.com/pricing)
- **Supabase Free:** 500 MB database, and paused after 1 week of inactivity — [Supabase pricing](https://supabase.com/pricing)
- **Render Free Postgres:** deleted 30 + 14 days after creation — [Render Free docs](https://render.com/docs/free)
- **Vercel Hobby storage:** Blob only. Workflow Data Written is 1 GB — [Vercel Hobby Plan](https://vercel.com/docs/plans/hobby)

### Inferences
- **Recommended log pipeline:**
  - (a) Each event is appended to a DO SQLite table with a monotonic `seq`, giving durable, ordered, append-only storage at no extra service cost.
  - (b) At match end, the full log is serialized as `matches/YYYY/MM/DD/<matchId>.jsonl` to R2 (1 Class A op per match).
  - (c) A nightly or offline job (local DuckDB) reads the JSONL and writes partitioned Parquet for analysis.
  - Keep JSONL as the canonical raw record and treat Parquet as derived.
- **Size check:** 10k matches/month × about 25 records × about 0.5-1 KB is roughly 125-250 MB/month. That is within R2's 10 GB free for years at this rate.
- **Neon vs Supabase:** Neon's free tier (no 7-day pausing, scale-to-zero instead, 100 projects) suits occasional analytics queries better than Supabase's.
- **Analysis tooling:** DuckDB can query JSONL/Parquet directly from S3-compatible storage. This is a standard capability, but I did not verify it this session; see Gaps.

### Gaps
- I did not fetch DuckDB documentation (httpfs/S3 reading of R2 and JSON/Parquet readers) in this session.
- I did not check R2 Data Catalog (Iceberg) or other managed analytics options.

---

## 5. Game frameworks and servers for authoritative simultaneous-move play

### Takeaway
None of the frameworks is needed. A simultaneous-move, 20-round, timer-driven game with HTTP agents is simple enough that a plain authoritative state machine (the existing v0 logic) inside a DO or Node process is the best fit. Colyseus is the strongest framework option if richer browser sync is wanted later, but agents would still need a custom HTTP/MCP bridge. boardgame.io is centred on turns and moves and its maintenance is uncertain. Nakama is heavyweight for this use.

### Cited Findings
- Colyseus Cloud (managed Colyseus) starts at $15/month, with no free tier and auto-scaling only planned — [Colyseus Cloud](https://colyseus.io/cloud-managed-hosting/)
- boardgame.io describes itself as "View-layer Agnostic: Use the vanilla JS client or the bindings for React / React Native". The fetched repo page did not show a recent release or commit date, so maintenance status could not be confirmed — [boardgame.io GitHub](https://github.com/boardgameio/boardgame.io) (fetched copy dated 29 October 2026)
- PartyServer provides rooms, broadcast and hibernation on Durable Objects — [PartyServer README](https://cdn.jsdelivr.net/npm/partyserver@0.5.6/README.md)

### Inferences (based on prior knowledge, not re-verified this session; treat as provisional)
- **Colyseus:** MIT-licensed Node framework with authoritative "rooms", schema-based state diff sync and a room clock with timers. Clients exist for JS (usable from Node), Unity and others. Simultaneous moves are easy to build as "collect moves until deadline, then resolve". Agents speaking plain HTTP or MCP would need an HTTP adapter that calls into the room. Self-hostable on Fly or Railway.
- **boardgame.io:** Its model is moves, turns and phases, with built-in simultaneous `activePlayers` stages. Its Socket.IO server and lobby fit browser turn games. Wall-clock deadlines are not first-class and need custom work. My understanding is that releases have been infrequent since about 2023, which is a risk.
- **Nakama (Heroic Labs):** Go server with authoritative match handlers (tick-based, Lua/TS/Go), plus accounts, leaderboards and chat. It is powerful but brings a database (CockroachDB/Postgres) and operations burden that is overkill here. Heroic Cloud is paid.
- **Plain WebSockets/SSE + HTTP:** The simultaneous-move round (collect, deadline, resolve, broadcast) is about 100-200 lines. A transport-agnostic core function such as `resolveRound(state, moves) -> {state, events}` can be shared by the browser WS path, the agent long-poll path, the MCP tools and offline headless simulation. That shared core also helps research reproducibility.

### Gaps
- I did not fetch Colyseus, boardgame.io or Nakama docs, so the framework-capability claims above are unverified.
- I did not confirm boardgame.io's latest release date.

---

## 6. MCP remote server hosting (so external agents can join via MCP tools)

### Takeaway
Both Vercel (`mcp-handler` v2) and Cloudflare (Agents SDK `createMcpHandler`) now provide stateless Streamable-HTTP MCP endpoints. On Cloudflare the MCP Worker can call the match DO directly. On Vercel it would call the game server over HTTP. Legacy HTTP+SSE MCP transport has been dropped by Vercel's v2 handler. Each MCP tool call is a normal function request, so a "wait for next round" tool must return within the platform's duration limit. That is easy, since rounds are about 20 s.

### Cited Findings
- **Vercel:**
  - Install `mcp-handler@2` with `@modelcontextprotocol/server@2` and zod@4 (Node 22+). "Clients connect to `/api/mcp` using Streamable HTTP."
  - v2 "removes legacy HTTP+SSE transport and Redis configuration".
  - Auth: `withMcpAuth` with `verifyToken` returns 401/403 (bearer tokens), and `protectedResourceHandler` serves `/.well-known/oauth-protected-resource`. The package "does not issue tokens or run an authorization server."
  - The MCP spec recommends Client ID Metadata Documents with Dynamic Client Registration as fallback.
  - Tool-call duration follows function max duration (Hobby 300 s).
  - `createMcpHandler` is Web-standard (Request→Response), so it also works in Hono, SvelteKit and Nitro.
  - Protection: WAF rate-limiting rules or `checkRateLimit` from `@vercel/firewall`.
  - Source: [Vercel: Deploy MCP servers to Vercel, last_updated 2026-09-18](https://vercel.com/docs/mcp/deploy-mcp-servers-to-vercel)
- **Cloudflare:**
  - Remote MCP templates use `createMcpHandler` from the Agents SDK. "The handler is stateless … the server needs no Durable Object or session". The `McpAgent` API is now marked deprecated.
  - Persistent data goes in KV, D1 or a Durable Object binding. Transport documented: Streamable HTTP.
  - Auth: OAuth through `OAuthAuthorizationServer` and `OAuthResourceServer` (GitHub, Google, Cloudflare Access and others).
  - Source: [Cloudflare: Build a remote MCP server](https://developers.cloudflare.com/agents/guides/remote-mcp-server/)

### Inferences
- **Tool surface:** Expose MCP tools that mirror the HTTP agent API: `join_match`, `get_state`, `wait_for_round(round, timeout≤25s)`, `submit_move`, `send_chat`. Each tool forwards to the match DO (on Cloudflare) or to the game server (elsewhere).
- **Long waits:** Have `wait_for_round` return `{status:"pending"}` after about 25 s so that clients loop. That respects Workers and Vercel request limits and the MCP clients' own timeouts.
- **One code path:** Keep the plain HTTP/JSON agent API as the primary research interface, with MCP as a thin wrapper. HTTP agents and MCP agents then hit the same authoritative code and logs, which avoids a confound between interfaces.
- **Auth for research agents:** OAuth is heavy. A static per-agent bearer token (issued per participant or team and verified in `verifyToken`) is simpler and is supported by the Vercel handler pattern. OAuth matters only if third-party hosts such as Claude.ai custom connectors or ChatGPT need it.

### Gaps
- I did not verify whether Cloudflare remote MCP has any free-plan restriction. It should run within the Workers Free quotas, but this is unconfirmed.
- I did not check specific MCP client timeouts (Claude Desktop/Code, ChatGPT) for long-blocking tool calls.

---

## 7. Scaling characteristics and cost estimates (100 concurrent matches; 10,000 agent-only matches/month)

### Takeaway
Hosting is cheap at both scales:

| Option | 10k agent-only matches/month | 100 concurrent human matches |
|---|---|---|
| Cloudflare DOs | about $5-7/month (Workers Paid minimum plus small overage). Free plan supports roughly 290 agent matches/day. | Trivial in requests. Duration is small with hibernation. |
| Single Node process on Fly/Railway | Fits in a $3-6/month machine | Fits in a $3-6/month machine |

LLM token spend for agent-only matches will dwarf hosting by two or more orders of magnitude.

### Cited Findings (unit prices used)
- **Cloudflare:**
  - DO requests: 100k/day free, then $0.15 per M on Paid (1M/month included).
  - DO duration: 13,000 GB-s/day free, then $12.50 per M GB-s on Paid (400k GB-s/month included).
  - Incoming WebSocket messages bill 20:1, and outgoing messages are free.
  - Source: [Cloudflare DO Pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)
  - Workers: 100k requests/day free. Paid is $5/month minimum with 10M requests and 30M CPU-ms included — [Cloudflare Workers Pricing](https://developers.cloudflare.com/workers/platform/pricing/)
- **Fly.io:** shared-cpu-1x costs $3.19/mo (512 MB) or $5.70/mo (1 GB) — [Fly.io pricing](https://fly.io/docs/about/pricing/). The $5/month Free plan covers one such machine all month — [Fly.io changelog](https://fly.io/changelog/introducing-the-free-plan.md)
- **Vercel Hobby:** 1M invocations, 4 CPU-hrs Active CPU and 360 GB-hrs Provisioned Memory per month — [Vercel Hobby Plan](https://vercel.com/docs/plans/hobby)

### Inferences (my arithmetic; assumptions stated)
**Assumptions per match:**
- 20 rounds × about 18 s, so about 6 min (360 s) including lobby.
- Agents: per agent per round, 1 long-poll + 1 move POST + about 1 chat POST, so about 3 requests. That is 4 × 20 × 3 = 240, plus join and setup, giving about 300 HTTP requests per match.
- Humans: 4 WS connects plus about 12 incoming messages per player per round (move + chat + acks). That is about 1,000 incoming messages, which bill as 50 DO requests.
- DO duration billed at 128 MB (assumption, see section 2 Gaps), so 0.125 GB × 360 s = 45 GB-s per match if the DO is awake the whole match.

**A. 10,000 agent-only matches/month on Cloudflare DOs:**
- Requests: 300 × 10k = 3M Worker requests (within the 10M Paid allowance) plus about 3M DO requests. The overage is 2M × $0.15/M = $0.30.
- Duration (long-polls keep the DO awake): 45 GB-s × 10k = 450k GB-s. The overage is 50k GB-s, costing about $0.63.
- SQLite: about 25-100 rows written per match gives at most 1M rows/month, well within the 50M included.
- R2: 10k Class A writes, within the free 1M.
- **Total: about $6/month** ($5 minimum plus about $1).
- **On the Free plan:** the daily caps (100k DO requests/day is about 333 matches/day; 13,000 GB-s/day is about 288 matches/day) allow **about 290 matches/day, or about 8,700/month**. Bursting thousands in one day would hit the cap, and on Free over-limit operations fail outright. Use Paid for headless batch runs.

**B. 100 concurrent human/mixed matches on DOs:**
- That is 400 WebSocket connections across 100 DOs. Per hour of sustained load, about 1,000 matches complete.
- Requests: about 54 per match × 1,000 = 54k/hour.
- Duration: at most 45k GB-s/hour if no DO ever hibernates. That exceeds the free 13,000 GB-s/day after about 17 min of peak, so a sustained 100-match session needs Paid. Within the Paid allowance, 400k GB-s/month is about 9 hours at 100 concurrent with no hibernation. Beyond that the cost is about $0.56 per hour of 100-concurrent load.
- Hibernation between messages (with round deadlines on alarms) would cut duration substantially. With moves and chat arriving every few seconds, assume a realistic 2-5× saving.
- **Total for pilots:** low single-digit dollars per month.

**C. Same loads on one Node process (v0 as-is) on Fly or Railway:**
- 400 SSE connections and 100 in-memory state machines with timers is a light load for one Node process. CPU use is dominated by JSON serialization of about 4 broadcasts per round per match.
- A 512 MB-1 GB shared-cpu-1x ($3.19-$5.70/mo, inside Fly's $5 Free plan) should handle it, with log writes to a volume ($0.15/GB-mo) and periodic upload to R2.
- For 10k agent-only matches/month: average concurrency is 10k × 6 min / 43,200 min, about 1.4 matches. Even batched bursts of 100-500 concurrent headless matches fit one machine.
- The limits are one region (latency for distant players) and a single point of failure. A deploy or restart kills in-flight matches unless state is checkpointed.
- Horizontal scaling needs consistent routing by match ID.

**D. Vercel-only (Hobby):**
- About 300 invocations per match × 10k = 3M/month, which exceeds the 1M Hobby invocations.
- Provisioned memory for long-polls (360 GB-hrs) would also be at risk. Exceeding either pauses the team for 30 days. Pro ($20/seat plus usage) would be needed, plus Redis.
- **Not cost-competitive or simple for this workload.**

**E. Dominant cost is LLM tokens, not hosting:**
- For example, 80 agent decisions per match × about 3k tokens is about 240k tokens per match, so 10k matches is about 2.4B tokens/month.
- Even at very low per-token rates this is hundreds to thousands of dollars, versus about $6 of hosting.
- Budget and rate-limit the LLM side. Run headless matches with simulated time (no real 15-20 s waits) to cut wall-clock and DO duration.

### Gaps
- No load test was performed. The Node single-process capacity figures are engineering judgement, not measured.
- I did not confirm the DO 128 MB billing granularity (see section 2 Gaps).
- I did not fetch LLM token prices. The token estimate is illustrative only.

---

## 8. Security and abuse (rate limiting, agent API keys, bot protection on free tiers)

### Takeaway
On Cloudflare, use per-agent bearer tokens checked in the Worker. Add the Workers Rate Limiting binding for coarse per-key throttles, and use the match DO itself as the strict per-match and per-player limiter (it already serializes all moves). On Vercel Hobby, protection is limited to 3 WAF custom rules and 10 IP blocks plus the rate-limit SDK. Free-tier hard caps (Cloudflare daily limits, Vercel 30-day pause) mean abuse can take the service down, so authenticate everything that costs money.

### Cited Findings
- **Cloudflare Workers Rate Limiting binding:**
  - Configured in `ratelimits` with `simple.limit` and `simple.period`, which "Must be either `10` or `60`". Requires Wrangler 4.36.0+.
  - Keys can be any string. Cloudflare recommends user IDs, API keys or routes rather than IPs.
  - "Rate limits are approximate and apply separately in each Cloudflare location" and are eventually consistent. For strict global limits Cloudflare recommends Durable Objects.
  - Source: [Cloudflare Rate Limiting binding](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/)
- **Cloudflare Free plan behaviour:** Exceeding any DO limit makes further operations of that type fail until 00:00 UTC — [Cloudflare DO Pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)
- **Vercel Hobby protection:** WAF custom rules up to 3, IP blocking up to 10, and DDoS mitigation on by default with optional Attack Mode — [Vercel Hobby Plan](https://vercel.com/docs/plans/hobby)
- **Vercel MCP protection:** `withMcpAuth` with `required: true` returns 401 without a token and 403 without the required scope. Add a WAF rate-limiting rule or call `checkRateLimit` from `@vercel/firewall`. Keep Deployment Protection on previews — [Vercel MCP docs](https://vercel.com/docs/mcp/deploy-mcp-servers-to-vercel)
- **Abuse pressure on free tiers:** Koyeb has described abuse of free compute as a major cost — [Koyeb blog](https://www.koyeb.com/blog/sustaining-free-compute-in-a-hostile-environment)

### Inferences
- **Agent auth:**
  - Issue a random 32-byte token per registered agent and participant, store only its SHA-256 (in DO/D1 or Postgres), and send it as `Authorization: Bearer`.
  - Bind each token to an agent ID and model label for research attribution, and log the agent ID (never the token) in the event log.
  - Use short-lived per-match join tokens (an HMAC of matchId + seat + expiry) so that a seat cannot be hijacked.
- **Humans:** use anonymous session tokens plus a human-verification step at signup or join (for example Cloudflare Turnstile, unverified this session). This separates human seats from bots, which is a research-validity issue as well as an abuse one.
- **Game-level limits enforced in the DO:**
  - 1 move per player per round.
  - A cap on chat messages per round and on message length (for example 500 chars).
  - Reject moves after the deadline.
  - These rules double as data-quality guarantees.
- **Cost guardrails:** use Cloudflare Paid rather than Free for anything public, because on Free an attacker can exhaust daily quotas and take down the whole service until midnight UTC. Set Vercel or Fly spend alerts. Fly's Free plan rolls into pay-as-you-go with no hard cap.

### Gaps
- I did not verify Cloudflare Turnstile free-tier terms or Cloudflare WAF rate-limiting rules on the free zone plan this session.
- I did not verify whether the Workers Rate Limiting binding is available on Workers Free or what it costs.

---

## 9. Recommended architecture (synthesis)

### Takeaway
**Primary recommendation:** Cloudflare Workers + one SQLite-backed Durable Object per match (Hibernatable WebSockets for browsers, HTTP long-poll and an MCP Worker for agents, alarms for round deadlines), with event logs in DO SQLite flushed to R2 as JSONL. Serve the static client from Workers static assets, or from Vercel if preferred. Cost is $0 for development and small pilots and about $5-7/month for 10k agent-only matches. It scales horizontally by construction (one actor per match).

**Fastest path / fallback:** deploy the existing zero-dependency Node server on Fly.io's new Free plan ($5/month credit), static client on Vercel Hobby, logs to a volume and then R2.

**Avoid:** Vercel as the authoritative server, and Render Free.

### Cited Findings
- DO per-object model with SQLite, hibernation and alarms; free-plan SQLite DOs available — [Cloudflare DO Limits](https://developers.cloudflare.com/durable-objects/platform/limits/), [DO Pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/), [DO WebSockets](https://developers.cloudflare.com/durable-objects/best-practices/websockets/)
- Stateless MCP on Workers via `createMcpHandler`, with persistent data in DO bindings — [Cloudflare remote MCP](https://developers.cloudflare.com/agents/guides/remote-mcp-server/)
- R2 free 10 GB with free egress — [Cloudflare pricing](https://developers.cloudflare.com/workers/platform/pricing/)
- Fly Free plan $5/month — [Fly.io changelog](https://fly.io/changelog/introducing-the-free-plan.md)
- Vercel 300 s connection cap on Hobby and no shared memory across instances — [Vercel KB WebSockets](https://vercel.com/guides/do-vercel-serverless-functions-support-websocket-connections)

### Inferences
**Phased plan:**
1. **Phase 0 (now, pilots of tens of matches):** run the v0 Node server on Fly Free or Railway with a single machine and one region near participants. Static client on the same server or on Vercel. Logs are JSONL per match on a volume, uploaded to R2 at match end. No rewrite is needed.
2. **Phase 1 (before large headless runs):** refactor the game core into a pure `resolveRound`/reducer module with no I/O. Port the transport to a Worker + `MatchDO` and keep the HTTP agent API identical. Add the MCP Worker as a wrapper and per-agent bearer tokens.
3. **Phase 2 (thousands of agent-only matches):** run them on Workers Paid ($5/mo) with a "fast clock" mode for headless matches (deadline = all agents submitted, or a short timeout). Batch-convert R2 JSONL to Parquet for DuckDB.

**Why DOs over a single Node box at scale:**
- Isolation per match (one crashing match does not kill the others).
- No sticky-routing problem.
- Global placement near the first player.
- Pay-per-use with hibernation.
- Built-in durable per-match storage, so a match survives deploys and evictions.

**Trade-offs:**
- Workers runtime constraints: no node:http, Web APIs only, 30 s default CPU per request.
- Vendor lock-in.
- Free-plan daily caps fail hard.

### Gaps
- No end-to-end prototype or benchmark of the DO design was run.
- Costs are estimates from list prices and the assumptions in section 7.
