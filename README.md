# RWA Intelligence API

Free RWA data + context + signal for AI agents.

**$23B+ tracked · 136 protocols · 64 chains · No API key · No paywall**

Built by [Adithi](https://twitter.com/0x_adithi)

## What This Is

An API that returns RWA (Real World Asset) data with intelligence — not just numbers, but what they mean.

Regular API: `{ "token": "BUIDL", "tvl": 2400000000 }`

This API: `{ "token": "BUIDL", "tvl": 2400000000, "trend": "growing", "signal": "bullish", "insight": "BUIDL absorbing capital with zero redemptions..." }`

Every response tells you **what happened** and **what it means**.

## Endpoints

| Endpoint | Description |
|---|---|
| `GET /v1/overview` | Full market snapshot — TVL, protocols, chains, whales, categories |
| `GET /v1/tvl` | Total RWA TVL with category breakdown |
| `GET /v1/protocols` | Top protocols ranked by TVL |
| `GET /v1/protocols/:name` | Single protocol detail + concentration risk |
| `GET /v1/categories` | TVL by asset category (treasuries, gold, credit...) |
| `GET /v1/chains` | Chain distribution (estimated TVL per chain) |
| `GET /v1/flows` | Mint/burn net flows (BUIDL, USDY, USYC, STBT...) |
| `GET /v1/whales` | Recent whale transfers >$1M |
| `GET /v1/yields` | Yield-bearing RWA tokens |
| `GET /v1/governance` | RWA governance tokens (ONDO, CFG, MPL...) |
| `GET /v1/risk/:protocol` | Concentration risk analysis |
| `GET /v1/compare?tokens=X,Y` | Side-by-side token comparison |

## Query Parameters

```
GET /v1/protocols?category=treasuries&limit=10&sort=change_7d
GET /v1/whales?token=USDY&limit=5
GET /v1/compare?tokens=USDY,USYC,BUIDL
```

## Quick Start

```bash
git clone https://github.com/adi0x/rwa-intel-api.git
cd rwa-intel-api
npm install
cp .env.example .env  # add your Dune API key
npm start
```

Server runs at `http://localhost:3000`

## Data Sources

- **Dune Analytics** — On-chain data (whale transfers, mint/burn flows, wallet concentration)
- **DefiLlama** — TVL, protocol rankings, chain breakdowns
- **CoinGecko** — Token prices, market caps

Data is cached for 15 minutes to avoid rate limits.

## For AI Agents

This API is built for agents. Every response includes:

- `insight` — plain English explanation of the data
- `trend` — growing / stable / declining / surging / crashing
- `signal` — bullish / bearish / neutral / speculative_bullish / high_risk
- Formatted values alongside raw numbers

An agent can call `/v1/overview` and immediately understand the RWA market state without parsing complex data.

## Deploy

Works on Railway, Render, or any Node.js host:

```bash
# Railway
railway login
railway init
railway up

# Render
# Connect GitHub repo, set start command to `npm start`
```

## Related

- [RWA Analytics Dashboard](https://adi0x.github.io/rwa-analytics) — Live dashboard with 18 widgets + research articles
- [Dune Dashboard](https://dune.com/adu0x/rwa-analytics-real-world-assets-tracker) — Raw Dune queries

## License

MIT
