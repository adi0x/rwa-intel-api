// src/index.js
// RWA Intelligence API — Free, open, built for AI agents
// by Adithi (@0x_adithi)

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const NodeCache = require('node-cache');

const app = express();
const PORT = process.env.PORT || 3000;
const CACHE_TTL = parseInt(process.env.CACHE_TTL) || 900; // 15 min default

// Cache: fetched data lives here so we don't hammer APIs
const cache = new NodeCache({ stdTTL: CACHE_TTL });

app.use(cors());
app.use(express.json());

// ============================================
// DATA FETCHERS
// ============================================

const DUNE_API_KEY = process.env.DUNE_API_KEY;
const DUNE_BASE = 'https://api.dune.com/api/v1/query';

// Dune query ID map (all 18 audited queries)
const QUERIES = {
  totalTvl:             6676203,
  protocolCount:        6676216,
  whaleVolume:          6690510,
  largestTransfer:      6690515,
  chainCount:           6691371,
  categoryBreakdown:    6676220,
  chainDistribution:    6676232,
  protocolLeaderboard:  6676500,
  fastestGrowing:       6676504,
  netFlow:              6676374,
  whaleTransfers:       6676344,
  yieldTokens:          6676507,
  govTokens:            6676516,
  tokenPrices:          6676430,
  categoryGrowth:       6691376,
  treasuryComparison:   6691539,
  concentrationRisk:    6691547,
  fastestDeclining:     6691552,
};

// Fetch from Dune API with caching
async function fetchDune(queryId, cacheKey) {
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  try {
    const res = await fetch(`${DUNE_BASE}/${queryId}/results`, {
      headers: { 'X-Dune-API-Key': DUNE_API_KEY }
    });
    
    if (!res.ok) {
      const err = await res.text();
      console.error(`Dune ${queryId} failed: ${res.status} — ${err}`);
      return null;
    }

    const data = await res.json();
    const rows = data?.result?.rows || [];
    cache.set(cacheKey, rows);
    return rows;
  } catch (err) {
    console.error(`Dune ${queryId} error:`, err.message);
    return null;
  }
}

// Fetch from DefiLlama (no key needed)
async function fetchDefiLlama(endpoint) {
  const cacheKey = `defillama_${endpoint}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  try {
    const res = await fetch(`https://api.llama.fi${endpoint}`);
    if (!res.ok) return null;
    const data = await res.json();
    cache.set(cacheKey, data);
    return data;
  } catch (err) {
    console.error(`DefiLlama ${endpoint} error:`, err.message);
    return null;
  }
}

// Fetch from CoinGecko (free tier, no key)
async function fetchCoinGecko(endpoint) {
  const cacheKey = `coingecko_${endpoint}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  try {
    const res = await fetch(`https://api.coingecko.com/api/v3${endpoint}`);
    if (!res.ok) return null;
    const data = await res.json();
    cache.set(cacheKey, data);
    return data;
  } catch (err) {
    console.error(`CoinGecko ${endpoint} error:`, err.message);
    return null;
  }
}

// ============================================
// INTELLIGENCE HELPERS
// ============================================

function getTrend(change7d) {
  if (change7d > 10) return 'surging';
  if (change7d > 2) return 'growing';
  if (change7d > -2) return 'stable';
  if (change7d > -10) return 'declining';
  return 'crashing';
}

function getSignal(change7d, tvl) {
  if (change7d > 5 && tvl > 100_000_000) return 'bullish';
  if (change7d > 5 && tvl < 100_000_000) return 'speculative_bullish';
  if (change7d < -5 && tvl > 100_000_000) return 'bearish';
  if (change7d < -5 && tvl < 100_000_000) return 'high_risk';
  return 'neutral';
}

function generateInsight(protocol) {
  const name = protocol.name || 'Unknown';
  const tvl = protocol.tvl || 0;
  const change = protocol.change_7d || 0;
  const trend = getTrend(change);
  const tvlStr = formatUSD(tvl);

  if (change > 20) return `${name} is surging with ${change.toFixed(1)}% growth in 7 days. TVL at ${tvlStr}. Significant capital inflow.`;
  if (change > 5) return `${name} showing steady growth at ${change.toFixed(1)}% over 7 days. TVL: ${tvlStr}.`;
  if (change > -5) return `${name} is stable at ${tvlStr}. Minimal movement in the last week.`;
  if (change > -20) return `${name} declining ${Math.abs(change).toFixed(1)}% in 7 days. TVL: ${tvlStr}. Monitor for further outflows.`;
  return `${name} down ${Math.abs(change).toFixed(1)}% in 7 days. TVL: ${tvlStr}. Significant capital outflow — exercise caution.`;
}

function formatUSD(val) {
  if (!val || val === 0) return '$0';
  if (val >= 1e9) return `$${(val / 1e9).toFixed(2)}B`;
  if (val >= 1e6) return `$${(val / 1e6).toFixed(1)}M`;
  if (val >= 1e3) return `$${(val / 1e3).toFixed(0)}K`;
  return `$${val.toFixed(2)}`;
}

// ============================================
// API ROUTES
// ============================================

// Health check
app.get('/', (req, res) => {
  res.json({
    name: 'RWA Intelligence API',
    version: '1.0.0',
    author: 'Adithi (@0x_adithi)',
    description: 'Free RWA data + context + signal for AI agents',
    endpoints: [
      'GET /v1/tvl',
      'GET /v1/protocols',
      'GET /v1/protocols/:name',
      'GET /v1/categories',
      'GET /v1/chains',
      'GET /v1/flows',
      'GET /v1/whales',
      'GET /v1/yields',
      'GET /v1/governance',
      'GET /v1/risk/:protocol',
      'GET /v1/compare?tokens=X,Y',
      'GET /v1/overview',
    ],
    data_sources: ['Dune Analytics', 'DefiLlama', 'CoinGecko'],
    cache_ttl: `${CACHE_TTL}s`,
    docs: 'https://github.com/adi0x/rwa-intel-api',
  });
});

// ──────────────────────────────────────
// GET /v1/overview — Full market snapshot
// ──────────────────────────────────────
app.get('/v1/overview', async (req, res) => {
  try {
    const [tvlRows, countRows, whaleRows, transferRows, chainCountRows, categories] = await Promise.all([
      fetchDune(QUERIES.totalTvl, 'totalTvl'),
      fetchDune(QUERIES.protocolCount, 'protocolCount'),
      fetchDune(QUERIES.whaleVolume, 'whaleVolume'),
      fetchDune(QUERIES.largestTransfer, 'largestTransfer'),
      fetchDune(QUERIES.chainCount, 'chainCount'),
      fetchDune(QUERIES.categoryBreakdown, 'categoryBreakdown'),
    ]);

    const totalTvl = tvlRows?.[0]?.total_rwa_tvl || 0;
    const protocolCount = countRows?.[0]?.total_protocols || 0;
    const whaleVolume = whaleRows?.[0]?.total_whale_volume || 0;
    const whaleTxns = whaleRows?.[0]?.whale_transfers || 0;
    const largestTxn = (transferRows?.[0]?.biggest_transfer_m || 0) * 1_000_000;
    const chainCount = chainCountRows?.[0]?.total_chains || 0;

    // Find dominant category
    const sortedCats = (categories || []).sort((a, b) => (b.total_tvl || 0) - (a.total_tvl || 0));
    const topCategory = sortedCats[0];

    res.json({
      total_tvl: totalTvl,
      total_tvl_formatted: formatUSD(totalTvl),
      total_protocols: protocolCount,
      total_chains: chainCount,
      whale_volume: whaleVolume,
      whale_volume_formatted: formatUSD(whaleVolume),
      whale_transactions: whaleTxns,
      largest_recent_transfer: largestTxn,
      largest_recent_transfer_formatted: formatUSD(largestTxn),
      dominant_category: topCategory ? {
        name: topCategory.category_type,
        tvl: topCategory.total_tvl,
        tvl_formatted: formatUSD(topCategory.total_tvl),
        protocols: topCategory.num_protocols,
      } : null,
      categories: (sortedCats || []).map(c => ({
        name: c.category_type,
        tvl: c.total_tvl,
        tvl_formatted: formatUSD(c.total_tvl),
        protocols: c.num_protocols,
        share_pct: totalTvl > 0 ? parseFloat(((c.total_tvl / totalTvl) * 100).toFixed(1)) : 0,
      })),
      insight: `RWA market at ${formatUSD(totalTvl)} across ${protocolCount} protocols on ${chainCount} chains. ${topCategory ? topCategory.category_type + ' dominates at ' + formatUSD(topCategory.total_tvl) + '.' : ''} ${whaleTxns} whale transfers (>$1M) totaling ${formatUSD(whaleVolume)}.`,
      data_source: 'DefiLlama via Dune Analytics',
      last_updated: new Date().toISOString(),
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch overview', details: err.message });
  }
});

// ──────────────────────────────────────
// GET /v1/tvl — Total RWA TVL
// ──────────────────────────────────────
app.get('/v1/tvl', async (req, res) => {
  try {
    const [tvlRows, categories] = await Promise.all([
      fetchDune(QUERIES.totalTvl, 'totalTvl'),
      fetchDune(QUERIES.categoryBreakdown, 'categoryBreakdown'),
    ]);

    const totalTvl = tvlRows?.[0]?.total_rwa_tvl || 0;
    const breakdown = (categories || []).map(c => ({
      category: c.category_type,
      tvl: c.total_tvl,
      tvl_formatted: formatUSD(c.total_tvl),
      protocols: c.num_protocols,
      share_pct: totalTvl > 0 ? parseFloat(((c.total_tvl / totalTvl) * 100).toFixed(1)) : 0,
    })).sort((a, b) => b.tvl - a.tvl);

    res.json({
      total_tvl: totalTvl,
      total_tvl_formatted: formatUSD(totalTvl),
      breakdown,
      insight: `Total RWA TVL is ${formatUSD(totalTvl)}. ${breakdown[0]?.category || 'Unknown'} leads at ${breakdown[0]?.tvl_formatted || '$0'} (${breakdown[0]?.share_pct || 0}% share).`,
      data_source: 'DefiLlama via Dune Analytics',
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch TVL', details: err.message });
  }
});

// ──────────────────────────────────────
// GET /v1/protocols — Top protocols
// ──────────────────────────────────────
app.get('/v1/protocols', async (req, res) => {
  try {
    const { category, limit = 25, sort = 'tvl' } = req.query;
    let rows = await fetchDune(QUERIES.protocolLeaderboard, 'protocolLeaderboard');
    if (!rows) return res.status(502).json({ error: 'Dune API unavailable' });

    // Filter by category if provided
    if (category) {
      rows = rows.filter(r => 
        (r.category_type || '').toLowerCase().includes(category.toLowerCase())
      );
    }

    // Sort
    if (sort === 'change_7d') {
      rows = rows.sort((a, b) => (b.change_7d || 0) - (a.change_7d || 0));
    } else {
      rows = rows.sort((a, b) => (b.tvl || 0) - (a.tvl || 0));
    }

    const protocols = rows.slice(0, parseInt(limit)).map((p, i) => ({
      rank: i + 1,
      name: p.name,
      tvl: p.tvl,
      tvl_formatted: formatUSD(p.tvl),
      category: p.category_type,
      change_7d: p.change_7d ? parseFloat(p.change_7d.toFixed(2)) : null,
      trend: getTrend(p.change_7d || 0),
      signal: getSignal(p.change_7d || 0, p.tvl || 0),
      insight: generateInsight(p),
    }));

    res.json({
      total: protocols.length,
      protocols,
      filters: { category: category || 'all', sort, limit: parseInt(limit) },
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch protocols', details: err.message });
  }
});

// ──────────────────────────────────────
// GET /v1/protocols/:name — Single protocol detail
// ──────────────────────────────────────
app.get('/v1/protocols/:name', async (req, res) => {
  try {
    const name = req.params.name.toLowerCase();
    const rows = await fetchDune(QUERIES.protocolLeaderboard, 'protocolLeaderboard');
    if (!rows) return res.status(502).json({ error: 'Dune API unavailable' });

    const match = rows.find(r => (r.name || '').toLowerCase().includes(name));
    if (!match) return res.status(404).json({ error: `Protocol "${req.params.name}" not found` });

    // Also check concentration risk data
    const riskRows = await fetchDune(QUERIES.concentrationRisk, 'concentrationRisk');
    const riskMatch = riskRows?.find(r => (r.token || '').toLowerCase().includes(name));

    res.json({
      name: match.name,
      tvl: match.tvl,
      tvl_formatted: formatUSD(match.tvl),
      category: match.category_type,
      change_7d: match.change_7d ? parseFloat(match.change_7d.toFixed(2)) : null,
      trend: getTrend(match.change_7d || 0),
      signal: getSignal(match.change_7d || 0, match.tvl || 0),
      concentration: riskMatch ? {
        unique_senders: riskMatch.unique_senders,
        unique_receivers: riskMatch.unique_receivers,
        total_volume: riskMatch.total_volume,
        largest_txn: riskMatch.largest_single_txn,
      } : null,
      insight: generateInsight(match),
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch protocol', details: err.message });
  }
});

// ──────────────────────────────────────
// GET /v1/categories — Category breakdown
// ──────────────────────────────────────
app.get('/v1/categories', async (req, res) => {
  try {
    const rows = await fetchDune(QUERIES.categoryBreakdown, 'categoryBreakdown');
    if (!rows) return res.status(502).json({ error: 'Dune API unavailable' });

    const totalTvl = rows.reduce((sum, r) => sum + (r.total_tvl || 0), 0);

    const categories = rows
      .sort((a, b) => (b.total_tvl || 0) - (a.total_tvl || 0))
      .map((c, i) => ({
        rank: i + 1,
        name: c.category_type,
        tvl: c.total_tvl,
        tvl_formatted: formatUSD(c.total_tvl),
        protocols: c.num_protocols,
        share_pct: totalTvl > 0 ? parseFloat(((c.total_tvl / totalTvl) * 100).toFixed(1)) : 0,
      }));

    res.json({ total_tvl: totalTvl, total_tvl_formatted: formatUSD(totalTvl), categories });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch categories', details: err.message });
  }
});

// ──────────────────────────────────────
// GET /v1/chains — Chain distribution
// ──────────────────────────────────────
app.get('/v1/chains', async (req, res) => {
  try {
    const rows = await fetchDune(QUERIES.chainDistribution, 'chainDistribution');
    if (!rows) return res.status(502).json({ error: 'Dune API unavailable' });

    const totalTvl = rows.reduce((sum, r) => sum + (r.estimated_tvl || 0), 0);

    const chains = rows
      .sort((a, b) => (b.estimated_tvl || 0) - (a.estimated_tvl || 0))
      .map((c, i) => ({
        rank: i + 1,
        chain: c.chain,
        estimated_tvl: c.estimated_tvl,
        tvl_formatted: formatUSD(c.estimated_tvl),
        share_pct: totalTvl > 0 ? parseFloat(((c.estimated_tvl / totalTvl) * 100).toFixed(1)) : 0,
      }));

    res.json({
      total_chains: chains.length,
      total_estimated_tvl: totalTvl,
      chains,
      note: 'TVL per chain is estimated. Multi-chain protocols are split across deployments.',
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch chains', details: err.message });
  }
});

// ──────────────────────────────────────
// GET /v1/flows — Mint/burn net flows
// ──────────────────────────────────────
app.get('/v1/flows', async (req, res) => {
  try {
    const rows = await fetchDune(QUERIES.treasuryComparison, 'treasuryComparison');
    if (!rows) return res.status(502).json({ error: 'Dune API unavailable' });

    const flows = rows.map(r => {
      const netFlow = r.net_flow || 0;
      const minted = r.total_minted || 0;
      const burned = r.total_burned || 0;

      let flowInsight = '';
      if (netFlow > 0 && burned === 0) flowInsight = `${r.token} absorbing capital with zero redemptions. Strong demand signal.`;
      else if (netFlow > 0) flowInsight = `${r.token} net positive — ${formatUSD(minted)} minted vs ${formatUSD(burned)} burned.`;
      else if (netFlow < 0 && minted === 0) flowInsight = `${r.token} seeing pure outflows — ${formatUSD(Math.abs(burned))} redeemed with no new minting. Capital leaving.`;
      else if (netFlow < 0) flowInsight = `${r.token} net negative — more capital leaving (${formatUSD(Math.abs(burned))}) than entering (${formatUSD(minted)}).`;
      else flowInsight = `${r.token} flat — balanced minting and burning.`;

      return {
        token: r.token,
        minted: minted,
        minted_formatted: formatUSD(minted),
        burned: burned,
        burned_formatted: formatUSD(burned),
        net_flow: netFlow,
        net_flow_formatted: formatUSD(Math.abs(netFlow)),
        direction: netFlow > 0 ? 'inflow' : netFlow < 0 ? 'outflow' : 'neutral',
        total_txns: r.total_txns,
        unique_senders: r.unique_senders,
        insight: flowInsight,
      };
    }).sort((a, b) => b.net_flow - a.net_flow);

    // Overall market flow summary
    const totalInflow = flows.filter(f => f.net_flow > 0).reduce((s, f) => s + f.net_flow, 0);
    const totalOutflow = flows.filter(f => f.net_flow < 0).reduce((s, f) => s + Math.abs(f.net_flow), 0);

    res.json({
      flows,
      summary: {
        total_inflow: totalInflow,
        total_inflow_formatted: formatUSD(totalInflow),
        total_outflow: totalOutflow,
        total_outflow_formatted: formatUSD(totalOutflow),
        net: totalInflow - totalOutflow,
        net_formatted: formatUSD(Math.abs(totalInflow - totalOutflow)),
        direction: totalInflow > totalOutflow ? 'net_inflow' : 'net_outflow',
      },
      note: 'Based on recent 100 transactions per token on Ethereum. Multi-chain flows not included.',
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch flows', details: err.message });
  }
});

// ──────────────────────────────────────
// GET /v1/whales — Recent whale transfers >$1M
// ──────────────────────────────────────
app.get('/v1/whales', async (req, res) => {
  try {
    const { token, limit = 20 } = req.query;
    let rows = await fetchDune(QUERIES.whaleTransfers, 'whaleTransfers');
    if (!rows) return res.status(502).json({ error: 'Dune API unavailable' });

    if (token) {
      rows = rows.filter(r => (r.token || '').toLowerCase() === token.toLowerCase());
    }

    const transfers = rows.slice(0, parseInt(limit)).map(r => ({
      token: r.token,
      type: r.type,
      value: r.value,
      value_formatted: formatUSD(r.value),
      from: r.from,
      to: r.to,
      date: r.date || r.block_time,
    }));

    // Summary stats
    const [volumeRows] = await Promise.all([
      fetchDune(QUERIES.whaleVolume, 'whaleVolume'),
    ]);

    res.json({
      transfers,
      summary: {
        total_whale_volume: volumeRows?.[0]?.total_whale_volume || 0,
        total_whale_volume_formatted: formatUSD(volumeRows?.[0]?.total_whale_volume || 0),
        total_transactions: volumeRows?.[0]?.whale_transfers || 0,
      },
      filters: { token: token || 'all', limit: parseInt(limit) },
      note: 'Whale transfers >$1M from tracked RWA tokens on Ethereum.',
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch whales', details: err.message });
  }
});

// ──────────────────────────────────────
// GET /v1/yields — Best RWA yields
// ──────────────────────────────────────
app.get('/v1/yields', async (req, res) => {
  try {
    const rows = await fetchDune(QUERIES.yieldTokens, 'yieldTokens');
    if (!rows) return res.status(502).json({ error: 'Dune API unavailable' });

    const tokens = rows.map(r => ({
      token: r.token || r.name || r.symbol,
      price: r.price || r.current_price,
      market_cap: r.market_cap,
      market_cap_formatted: formatUSD(r.market_cap),
      change_7d: r.change_7d,
    }));

    res.json({ tokens });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch yields', details: err.message });
  }
});

// ──────────────────────────────────────
// GET /v1/governance — Governance tokens
// ──────────────────────────────────────
app.get('/v1/governance', async (req, res) => {
  try {
    const rows = await fetchDune(QUERIES.govTokens, 'govTokens');
    if (!rows) return res.status(502).json({ error: 'Dune API unavailable' });

    const tokens = rows.map(r => ({
      token: r.token || r.name || r.symbol,
      price: r.price || r.current_price,
      market_cap: r.market_cap,
      market_cap_formatted: formatUSD(r.market_cap),
      change_24h: r.change_24h,
      change_7d: r.change_7d,
    }));

    res.json({ tokens });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch governance tokens', details: err.message });
  }
});

// ──────────────────────────────────────
// GET /v1/risk/:protocol — Concentration risk
// ──────────────────────────────────────
app.get('/v1/risk/:protocol', async (req, res) => {
  try {
    const name = req.params.protocol.toLowerCase();
    const rows = await fetchDune(QUERIES.concentrationRisk, 'concentrationRisk');
    if (!rows) return res.status(502).json({ error: 'Dune API unavailable' });

    const match = rows.find(r => (r.token || '').toLowerCase().includes(name));
    if (!match) return res.status(404).json({ error: `No risk data for "${req.params.protocol}"` });

    const wallets = (match.unique_senders || 0) + (match.unique_receivers || 0);
    let riskLevel = 'LOW';
    if (wallets < 30) riskLevel = 'HIGH';
    else if (wallets < 100) riskLevel = 'MEDIUM';

    const topTxnPct = match.total_volume > 0
      ? parseFloat(((match.largest_single_txn / match.total_volume) * 100).toFixed(1))
      : 0;

    res.json({
      token: match.token,
      risk_level: riskLevel,
      unique_senders: match.unique_senders,
      unique_receivers: match.unique_receivers,
      est_unique_wallets: wallets,
      total_volume: match.total_volume,
      total_volume_formatted: formatUSD(match.total_volume),
      largest_single_txn: match.largest_single_txn,
      largest_txn_formatted: formatUSD(match.largest_single_txn),
      top_txn_pct: topTxnPct,
      total_transfers: match.total_transfers,
      insight: riskLevel === 'HIGH'
        ? `${match.token} has only ${wallets} unique wallets — high concentration risk. A single whale exit could crash liquidity.`
        : riskLevel === 'MEDIUM'
          ? `${match.token} has ${wallets} unique wallets — moderate concentration. Growing but still dependent on key holders.`
          : `${match.token} has ${wallets} unique wallets — well distributed.`,
      note: 'Based on recent 100 transactions per token on Ethereum.',
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch risk data', details: err.message });
  }
});

// ──────────────────────────────────────
// GET /v1/compare?tokens=USDY,USYC,BUIDL
// ──────────────────────────────────────
app.get('/v1/compare', async (req, res) => {
  try {
    const { tokens } = req.query;
    if (!tokens) return res.status(400).json({ error: 'Provide ?tokens=USDY,USYC,BUIDL' });

    const tokenList = tokens.split(',').map(t => t.trim().toUpperCase());

    const [flowRows, riskRows] = await Promise.all([
      fetchDune(QUERIES.treasuryComparison, 'treasuryComparison'),
      fetchDune(QUERIES.concentrationRisk, 'concentrationRisk'),
    ]);

    const comparison = tokenList.map(token => {
      const flow = (flowRows || []).find(r => (r.token || '').toUpperCase() === token);
      const risk = (riskRows || []).find(r => (r.token || '').toUpperCase() === token);

      const wallets = risk ? (risk.unique_senders || 0) + (risk.unique_receivers || 0) : null;

      return {
        token,
        flow: flow ? {
          minted: flow.total_minted,
          minted_formatted: formatUSD(flow.total_minted),
          burned: flow.total_burned,
          burned_formatted: formatUSD(flow.total_burned),
          net_flow: flow.net_flow,
          net_flow_formatted: formatUSD(Math.abs(flow.net_flow)),
          direction: flow.net_flow > 0 ? 'inflow' : flow.net_flow < 0 ? 'outflow' : 'neutral',
        } : null,
        concentration: risk ? {
          unique_wallets: wallets,
          risk_level: wallets < 30 ? 'HIGH' : wallets < 100 ? 'MEDIUM' : 'LOW',
          total_volume_formatted: formatUSD(risk.total_volume),
        } : null,
      };
    });

    // Determine winner
    const withFlow = comparison.filter(c => c.flow);
    const bestInflow = withFlow.sort((a, b) => (b.flow?.net_flow || 0) - (a.flow?.net_flow || 0))[0];

    res.json({
      comparison,
      insight: bestInflow
        ? `${bestInflow.token} leads with ${bestInflow.flow.net_flow_formatted} net ${bestInflow.flow.direction}. ${comparison.length} tokens compared.`
        : `Comparison of ${tokenList.join(', ')}. No flow data available for these tokens.`,
      note: 'Based on recent 100 transactions per token on Ethereum.',
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to compare tokens', details: err.message });
  }
});

// ============================================
// START SERVER
// ============================================

app.listen(PORT, () => {
  console.log(`
  ╔═══════════════════════════════════════╗
  ║   RWA Intelligence API v1.0.0        ║
  ║   Running on port ${PORT}                ║
  ║   Cache TTL: ${CACHE_TTL}s                    ║
  ║   Endpoints: 12                      ║
  ║   Built by Adithi (@0x_adithi)       ║
  ╚═══════════════════════════════════════╝
  `);
});
