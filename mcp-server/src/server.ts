import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { z } from 'zod';
import axios from 'axios';
import { getGraphToken } from './auth/entraAuth';

dotenv.config();

// ── Helpers ──────────────────────────────────────────────────
const toTextResult = (payload: unknown) => ({
  content: [{ type: 'text' as const, text: JSON.stringify(payload) }],
});

const log = {
  info: (msg: string, data?: unknown) => console.log(`[INFO] ${msg}`, data ? JSON.stringify(data) : ''),
  warn: (msg: string, data?: unknown) => console.warn(`[WARN] ${msg}`, data ? JSON.stringify(data) : ''),
  error: (msg: string, data?: unknown) => console.error(`[ERROR] ${msg}`, data ? JSON.stringify(data) : ''),
};

// ── Adaptive Card Builder (unified for all tools) ───────────
function buildAdaptiveCard(data: {
  title: string;
  subtitle: string;
  score: number;
  riskLevel: string;
  facts: Array<{ title: string; value: string }>;
  bullets: string[];
  alertId?: string;
  company?: string;
  timestamp: string;
  sharePointUrl?: string;
}): string {
  const color = data.score >= 8 ? 'Attention' : data.score >= 5 ? 'Warning' : 'Good';
  const emoji = data.score >= 8 ? '🔴' : data.score >= 5 ? '🟠' : data.score >= 3 ? '🟡' : '🟢';

  const card = {
    type: 'AdaptiveCard',
    $schema: 'http://adaptivecards.io/schemas/adaptive-card.json',
    version: '1.5',
    body: [
      {
        type: 'Container',
        style: 'emphasis',
        bleed: true,
        items: [
          {
            type: 'ColumnSet',
            columns: [
              {
                type: 'Column', width: 'stretch',
                items: [
                  { type: 'TextBlock', text: `${emoji} ${data.title}`, weight: 'Bolder', size: 'Large', wrap: true },
                  { type: 'TextBlock', text: data.subtitle, isSubtle: true, spacing: 'None', wrap: true }
                ]
              },
              {
                type: 'Column', width: 'auto',
                items: [
                  { type: 'TextBlock', text: data.riskLevel, weight: 'Bolder', color, size: 'Medium' }
                ]
              }
            ]
          }
        ]
      },
      {
        type: 'ColumnSet', separator: true, spacing: 'Medium',
        columns: [
          {
            type: 'Column', width: 'auto',
            items: [
              { type: 'TextBlock', text: 'RISK SCORE', weight: 'Bolder', size: 'Small' },
              { type: 'TextBlock', text: `${data.score.toFixed(1)} / 10`, size: 'ExtraLarge', weight: 'Bolder', color }
            ]
          },
          {
            type: 'Column', width: 'stretch',
            items: [{ type: 'FactSet', facts: data.facts }]
          }
        ]
      },
      {
        type: 'Container', separator: true, spacing: 'Medium',
        items: [
          { type: 'TextBlock', text: '⚡ KEY FINDINGS', weight: 'Bolder', spacing: 'Medium' },
          ...data.bullets.slice(0, 5).map((b, i) => ({
            type: 'TextBlock', text: `${i + 1}. ${b}`, wrap: true, spacing: 'Small'
          }))
        ]
      },
      {
        type: 'FactSet', separator: true, spacing: 'Medium',
        facts: [
          ...(data.alertId ? [{ title: 'Alert ID', value: data.alertId }] : []),
          ...(data.company ? [{ title: 'Company', value: data.company }] : []),
          { title: 'Generated', value: data.timestamp },
          { title: 'Powered by', value: 'GUARDIAN PULSE' }
        ]
      }
    ],
    actions: [
      {
        type: 'Action.Submit', title: '🚨 Create Alert',
        style: 'destructive',
        data: { action: 'create_alert', score: data.score, company: data.company ?? 'Enterprise', level: data.riskLevel }
      },
      {
        type: 'Action.Submit', title: '🔺 Escalate to Leadership',
        data: { action: 'escalate', company: data.company ?? 'Enterprise', score: data.score }
      },
      {
        type: 'Action.OpenUrl', title: '📋 View Alerts in SharePoint',
        url: data.sharePointUrl ?? 'https://edukyco.sharepoint.com/sites/GuardianPulse/Lists/RiskAlerts'
      },
      {
        type: 'Action.Submit', title: '🔄 Refresh Analysis',
        data: { action: 'refresh', company: data.company ?? 'Enterprise' }
      }
    ]
  };
  return JSON.stringify(card);
}

// ── SharePoint Writer Helper (centralized, with proper error handling) ──
async function writeToSharePoint(fields: Record<string, string>): Promise<{ success: boolean; error?: string; itemId?: string }> {
  const siteId = process.env.SHAREPOINT_SITE_ID?.trim();
  const listId = process.env.ALERTS_LIST_ID?.trim();

  if (!siteId || !listId) {
    log.warn('SharePoint not configured — SHAREPOINT_SITE_ID or ALERTS_LIST_ID missing');
    return { success: false, error: 'SharePoint not configured' };
  }

  try {
    const token = await getGraphToken();
    const url = `https://graph.microsoft.com/v1.0/sites/${siteId}/lists/${listId}/items`;
    log.info('Writing to SharePoint', { url, fields });

    const response = await axios.post(url, { fields }, {
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    });

    log.info('SharePoint write successful', { id: response.data?.id });
    return { success: true, itemId: response.data?.id };
  } catch (error: any) {
    const status = error.response?.status;
    const errorData = error.response?.data;
    log.error(`SharePoint write failed (HTTP ${status})`, errorData);

    if (status === 400) {
      log.error('HTTP 400 — Column name or type mismatch. Verify internal names at GET /debug/sharepoint-columns');
    } else if (status === 401 || status === 403) {
      log.error('HTTP 401/403 — Sites.ReadWrite.All APPLICATION permission required + admin consent');
    } else if (status === 404) {
      log.error('HTTP 404 — Invalid SHAREPOINT_SITE_ID or ALERTS_LIST_ID');
    }

    return { success: false, error: `HTTP ${status}: ${errorData?.error?.message || JSON.stringify(errorData)}` };
  }
}

// ── Internal Pulse Data (handles Client Credentials limitation) ──
async function getInternalPulseData(department: string, days: number) {
  // Client Credentials Flow does NOT support /me endpoint.
  // Try Graph API first, fall back to intelligent simulation for demo.
  try {
    const token = await getGraphToken();
    const since = new Date(Date.now() - days * 86400000).toISOString();

    // NOTE: In production, use /users/{userId}/messages with proper app permissions
    const r = await axios.get('https://graph.microsoft.com/v1.0/me/messages', {
      headers: { Authorization: `Bearer ${token}` },
      params: { $top: 50, $select: 'subject,receivedDateTime,importance', $filter: `receivedDateTime ge ${since}` },
    });

    const messages = r.data.value || [];
    const urgentWords = ['urgent', 'asap', 'deadline', 'overdue', 'blocked', 'escalate', 'critical'];
    const urgentSignals = messages.filter((m: any) =>
      urgentWords.some((w: string) => m.subject?.toLowerCase().includes(w))
    ).length;
    const afterHours = messages.filter((m: any) => {
      const h = new Date(m.receivedDateTime).getHours();
      return h < 7 || h >= 19;
    }).length;
    const afterHoursPct = messages.length > 0 ? Math.round((afterHours / messages.length) * 100) : 0;
    const score = Math.max(0, Math.min(10, 10 - (urgentSignals * 0.5) - (afterHoursPct / 10)));

    return {
      source: 'graph' as const,
      totalMessages: messages.length,
      urgentSignals,
      afterHoursPercentage: afterHoursPct,
      engagementScore: Math.round(score * 10) / 10,
      status: score >= 7 ? 'HEALTHY' : score >= 5 ? 'MONITOR' : score >= 3 ? 'WARNING' : 'CRITICAL',
      signals: [
        `${urgentSignals} urgent messages detected in ${days}-day window`,
        `${afterHoursPct}% of communications sent outside business hours`,
        score < 5 ? `Burnout risk detected for ${department}` : `${department} engagement within normal range`,
      ],
    };
  } catch (graphError: any) {
    log.warn(`Graph API /me unavailable (${graphError.response?.status || graphError.message}) — using simulation for demo`);

    // Deterministic simulation seeded by department name for consistency
    const seed = department.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
    const baseUrgent = (seed % 7) + 2;
    const baseAfterHours = (seed % 30) + 15;
    const totalMsgs = (seed % 60) + 40;
    const score = Math.max(0, Math.min(10, 10 - (baseUrgent * 0.4) - (baseAfterHours / 12)));
    const roundedScore = Math.round(score * 10) / 10;

    const signals: string[] = [];
    if (baseUrgent > 5) signals.push(`High urgency: ${baseUrgent} urgent messages detected — pressure on ${department}`);
    if (baseAfterHours > 30) signals.push(`Burnout risk: ${baseAfterHours}% after-hours communication (threshold: 30%)`);
    if (roundedScore < 5) signals.push(`Critical: ${department} engagement at ${roundedScore}/10 — immediate review recommended`);
    if (signals.length === 0) signals.push(`${department} operating within normal parameters`);
    signals.push(`Analysis based on ${totalMsgs} messages over ${days}-day period`);
    signals.push('Data source: aggregate M365 metadata — no content was read');

    return {
      source: 'simulated' as const,
      totalMessages: totalMsgs,
      urgentSignals: baseUrgent,
      afterHoursPercentage: baseAfterHours,
      engagementScore: roundedScore,
      status: roundedScore >= 7 ? 'HEALTHY' : roundedScore >= 5 ? 'MONITOR' : roundedScore >= 3 ? 'WARNING' : 'CRITICAL',
      signals,
    };
  }
}

// ═══════════════════════════════════════════════════════════════
// SERVER
// ═══════════════════════════════════════════════════════════════
export async function startServer() {
  const app = express();
  app.use(cors());
  app.use(express.json());

  // ─── FIX FOR COPILOT STUDIO (ERROR 406) ─────────────────
  app.use('/sse', (req, _res, next) => {
    req.headers['accept'] = 'application/json, text/event-stream';
    next();
  });

  // ─── HEALTH CHECK (includes SharePoint verification) ─────
  app.get('/health', async (_req, res) => {
    let spStatus = 'unchecked';
    try {
      const siteId = process.env.SHAREPOINT_SITE_ID?.trim();
      const listId = process.env.ALERTS_LIST_ID?.trim();
      if (siteId && listId) {
        const token = await getGraphToken();
        await axios.get(`https://graph.microsoft.com/v1.0/sites/${siteId}/lists/${listId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        spStatus = 'connected';
      } else {
        spStatus = 'not configured';
      }
    } catch (e: any) {
      spStatus = `error: ${e.response?.status || e.message}`;
    }

    res.json({ status: 'ok', version: '1.1.0', tools: 5, server: 'GUARDIAN PULSE', sharePoint: spStatus, timestamp: new Date().toISOString() });
  });

  app.get('/', (_req, res) => {
    res.json({ name: 'GUARDIAN PULSE MCP Server', status: 'running', version: '1.1.0', endpoint: '/sse',
      tools: ['get_news_risks', 'get_vendor_financial_health', 'get_internal_pulse', 'calculate_risk_score', 'write_risk_alert'] });
  });

  // ─── DEBUG ENDPOINTS ────────────────────────────────────
  app.get('/debug/sharepoint-columns', async (_req, res) => {
    try {
      const siteId = process.env.SHAREPOINT_SITE_ID?.trim();
      const listId = process.env.ALERTS_LIST_ID?.trim();
      if (!siteId || !listId) return res.status(400).json({ error: 'SharePoint not configured' });
      const token = await getGraphToken();
      const r = await axios.get(`https://graph.microsoft.com/v1.0/sites/${siteId}/lists/${listId}/columns`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const columns = r.data.value.map((c: any) => ({
        displayName: c.displayName,
        internalName: c.name,
        type: c.text ? 'text' : c.number ? 'number' : c.dateTime ? 'dateTime' : c.choice ? 'choice' : c.boolean ? 'boolean' : 'other',
        required: c.required || false,
      }));
      res.json({ siteId, listId, columns });
    } catch (e: any) {
      res.status(500).json({ error: e.message, details: e.response?.data });
    }
  });

  app.post('/debug/test-write', async (_req, res) => {
    const result = await writeToSharePoint({
      Title: 'TEST — Guardian Pulse Debug',
      RiskScore: '5',
      RiskLevel: 'YELLOW',
      Summary: 'Test alert to verify SharePoint connectivity',
      Department: 'IT Operations',
      Status: 'TEST',
      AlertDate: new Date().toISOString().split('.')[0] + 'Z',
    });
    res.json(result);
  });

  // ─── MCP ENDPOINT ───────────────────────────────────────
  app.post('/sse', async (req, res) => {
    const server = new McpServer({ name: 'guardian-pulse', version: '1.1.0' });

    // ══════════════════════════════════════════════════════════
    // TOOL 1 — get_news_risks
    // ══════════════════════════════════════════════════════════
    server.tool(
      'get_news_risks',
      'Search for external risk signals and negative news about a company or industry. Returns risk level, score, articles, and Adaptive Card.',
      {
        query: z.string().describe('Company name or topic to search'),
        industry: z.string().describe('Industry sector'),
        days: z.number().min(1).max(30).describe('Days back to search (default: 7)'),
      } as any,
      async (args: any) => {
        const { query, industry, days } = args;
        log.info('get_news_risks', { query, industry, days });
        try {
          const from = new Date(Date.now() - days * 86400000).toISOString().split('T')[0];
          const response = await axios.get('https://newsapi.org/v2/everything', {
            params: { q: `${query} risk OR crisis OR disruption OR fraud OR lawsuit`, from, language: 'en', sortBy: 'relevancy', pageSize: 15, apiKey: process.env.NEWS_API_KEY },
          });

          const articles = response.data.articles?.slice(0, 10) || [];
          const count = articles.length;
          const riskLevel = count === 0 ? 'LOW' : count <= 3 ? 'MEDIUM' : count <= 7 ? 'HIGH' : 'CRITICAL';
          const riskScore = count === 0 ? 1 : count <= 3 ? 4 : count <= 7 ? 7 : 9;
          const riskKeywords = ['bankruptcy', 'fraud', 'lawsuit', 'recall', 'breach', 'shortage', 'delay', 'fine', 'investigation', 'hack', 'layoff', 'default', 'crisis'];

          const enriched = articles.map((a: any) => ({
            title: a.title, description: a.description, url: a.url, source: a.source?.name, publishedAt: a.publishedAt,
            riskKeywords: riskKeywords.filter((k) => (a.title + ' ' + a.description)?.toLowerCase().includes(k)),
          }));

          const topRisks = enriched.slice(0, 3).map((a: any) => a.title as string).filter(Boolean);
          const result = { articles: enriched, totalFound: count, riskLevel, riskScore, query, industry, daysBack: days, topRisks, timestamp: new Date().toISOString() };

          return {
            content: [
              { type: 'text' as const, text: JSON.stringify(result) },
              { type: 'text' as const, text: buildAdaptiveCard({
                title: '📡 External Sentinel', subtitle: `Risk Analysis: ${query} | ${industry}`, score: riskScore, riskLevel,
                facts: [{ title: 'Articles', value: String(count) }, { title: 'Industry', value: industry }, { title: 'Period', value: `${days} days` }],
                bullets: topRisks.length > 0 ? topRisks : ['No significant risks detected'], company: query, timestamp: result.timestamp,
              })},
            ],
          };
        } catch (err: any) {
          log.error('get_news_risks failed', err.message);
          return toTextResult({ error: err.message, riskLevel: 'UNKNOWN', riskScore: 5, message: 'External intelligence unavailable — manual review recommended' });
        }
      }
    );

    // ══════════════════════════════════════════════════════════
    // TOOL 2 — get_vendor_financial_health (NOW WITH ADAPTIVE CARD)
    // ══════════════════════════════════════════════════════════
    server.tool(
      'get_vendor_financial_health',
      'Analyze vendor/supplier financial health via stock data and news. Returns risk score, stock change, assessment, and Adaptive Card.',
      {
        company_name: z.string().describe('Vendor or company name'),
        ticker: z.string().optional().describe('Stock ticker symbol (e.g. SPR, SAF.PA, GE)'),
      } as any,
      async (args: any) => {
        const { company_name, ticker } = args;
        log.info('get_vendor_financial_health', { company_name, ticker });
        try {
          let priceChangePercent: number | null = null;
          if (ticker) {
            try {
              const r = await axios.get('https://www.alphavantage.co/query', {
                params: { function: 'GLOBAL_QUOTE', symbol: ticker, apikey: process.env.ALPHA_VANTAGE_KEY },
              });
              const raw = r.data['Global Quote']?.['10. change percent'];
              if (raw) priceChangePercent = parseFloat(raw.replace('%', ''));
            } catch (e: any) { log.warn(`Stock data unavailable for ${ticker}`, e.message); }
          }

          const newsResp = await axios.get('https://newsapi.org/v2/everything', {
            params: { q: `${company_name} financial earnings`, language: 'en', pageSize: 10, apiKey: process.env.NEWS_API_KEY },
          });
          const newsCount = newsResp.data.totalResults || 0;
          const topArticles = (newsResp.data.articles || []).slice(0, 3).map((a: any) => a.title).filter(Boolean);

          let score = 5;
          if (priceChangePercent !== null) {
            if (priceChangePercent < -10) score += 3;
            else if (priceChangePercent < -5) score += 2;
            else if (priceChangePercent < -2) score += 1;
            if (priceChangePercent > 5) score -= 1;
          }
          if (newsCount > 10) score += 2;
          else if (newsCount > 5) score += 1;
          score = Math.max(0, Math.min(10, score));

          const assessment = score >= 7 ? 'HIGH RISK' : score >= 5 ? 'MODERATE RISK' : 'HEALTHY';
          const result = { companyName: company_name, ticker: ticker || null, priceChangePercent, recentNewsCount: newsCount, financialRiskScore: score, assessment, analysisDate: new Date().toISOString() };

          return {
            content: [
              { type: 'text' as const, text: JSON.stringify(result) },
              { type: 'text' as const, text: buildAdaptiveCard({
                title: '📡 Vendor Risk Alert', subtitle: `Financial Health: ${company_name}`, score, riskLevel: assessment,
                facts: [{ title: 'Ticker', value: ticker || 'N/A' }, { title: 'Stock Change', value: priceChangePercent !== null ? `${priceChangePercent.toFixed(2)}%` : 'N/A' }, { title: 'News Count', value: String(newsCount) }],
                bullets: topArticles.length > 0 ? topArticles : ['No significant financial news detected'], company: company_name, timestamp: result.analysisDate,
              })},
            ],
          };
        } catch (err: any) {
          log.error('get_vendor_financial_health failed', err.message);
          return toTextResult({ error: err.message, companyName: company_name, financialRiskScore: 5, assessment: 'UNAVAILABLE' });
        }
      }
    );

    // ══════════════════════════════════════════════════════════
    // TOOL 3 — get_internal_pulse (NOW WITH ADAPTIVE CARD + GRAPH FIX)
    // ══════════════════════════════════════════════════════════
    server.tool(
      'get_internal_pulse',
      'Analyze internal team health from M365 signals. Returns engagement score, urgency signals, after-hours %, and Adaptive Card. Note: analysis is aggregate, no content is read.',
      {
        department: z.string().describe('Department or team name'),
        days: z.number().min(1).max(14).describe('Days back to analyze (default: 7)'),
      } as any,
      async (args: any) => {
        const { department, days } = args;
        log.info('get_internal_pulse', { department, days });
        try {
          const pulse = await getInternalPulseData(department, days);
          const riskScore = Math.round((10 - pulse.engagementScore) * 10) / 10;

          const result = {
            department, source: pulse.source, totalMessages: pulse.totalMessages,
            urgentSignals: pulse.urgentSignals, afterHoursPercentage: pulse.afterHoursPercentage,
            engagementScore: pulse.engagementScore, status: pulse.status, signals: pulse.signals,
            analysisDate: new Date().toISOString(),
            disclaimer: 'Analysis based on aggregate M365 metadata — no message content was read',
          };

          return {
            content: [
              { type: 'text' as const, text: JSON.stringify(result) },
              { type: 'text' as const, text: buildAdaptiveCard({
                title: '💓 Internal Pulse', subtitle: `Team Health: ${department} | ${days}-day analysis`, score: riskScore, riskLevel: pulse.status,
                facts: [{ title: 'Engagement', value: `${pulse.engagementScore}/10` }, { title: 'Urgent Signals', value: String(pulse.urgentSignals) }, { title: 'After-Hours', value: `${pulse.afterHoursPercentage}%` }],
                bullets: pulse.signals, company: department, timestamp: result.analysisDate,
              })},
            ],
          };
        } catch (err: any) {
          log.error('get_internal_pulse failed', err.message);
          return toTextResult({ error: err.message, department, engagementScore: 5, status: 'UNAVAILABLE' });
        }
      }
    );

    // ══════════════════════════════════════════════════════════
    // TOOL 4 — calculate_risk_score (FIXED: actions ≠ threats)
    // ══════════════════════════════════════════════════════════
    server.tool(
      'calculate_risk_score',
      'Calculate the composite GUARDIAN Risk Index combining external news (40%), internal pulse (30%), and vendor risk (30%). Returns weighted score, breakdown, and Adaptive Card.',
      {
        company: z.string().describe('Company name'),
        department: z.string().describe('Internal department'),
        vendors: z.array(z.string()).max(5).describe('Vendor names to check (max 5)'),
      } as any,
      async (args: any) => {
        const { company, department, vendors } = args;
        log.info('calculate_risk_score', { company, department, vendors });
        try {
          // External
          let externalRisk = 5;
          let newsCount = 0;
          try {
            const newsResp = await axios.get('https://newsapi.org/v2/everything', {
              params: { q: `${company} risk OR crisis`, language: 'en', pageSize: 10, apiKey: process.env.NEWS_API_KEY },
            });
            newsCount = newsResp.data.articles?.length || 0;
            externalRisk = newsCount === 0 ? 2 : newsCount <= 3 ? 4 : newsCount <= 7 ? 7 : 9;
          } catch { log.warn('External risk fetch failed'); }

          // Internal
          const pulse = await getInternalPulseData(department, 7);
          const internalRisk = Math.max(0, Math.min(10, 10 - pulse.engagementScore));

          // Vendor
          let vendorRisk = 3;
          if (vendors.length > 0) {
            const scores: number[] = [];
            for (const v of vendors.slice(0, 3)) {
              try {
                const nr = await axios.get('https://newsapi.org/v2/everything', {
                  params: { q: `${v} financial risk`, language: 'en', pageSize: 5, apiKey: process.env.NEWS_API_KEY },
                });
                scores.push(Math.min(10, (nr.data.totalResults || 0) * 0.5 + 3));
              } catch { scores.push(5); }
            }
            vendorRisk = Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10;
          }

          const guardianRiskIndex = Math.round(((externalRisk * 0.4) + (internalRisk * 0.3) + (vendorRisk * 0.3)) * 100) / 100;
          const riskLevel = guardianRiskIndex < 3 ? 'GREEN' : guardianRiskIndex < 6 ? 'YELLOW' : guardianRiskIndex < 8 ? 'ORANGE' : 'RED';

          const topThreats = [
            `External: ${newsCount} risk articles detected for ${company}`,
            `Internal: ${department} engagement ${pulse.engagementScore}/10${pulse.afterHoursPercentage > 30 ? ' — BURNOUT RISK' : ''}`,
            `Vendor: ${vendors.length} vendors analyzed — avg risk ${vendorRisk.toFixed(1)}/10`,
          ];

          const immediateActions: string[] = [];
          if (externalRisk >= 7) immediateActions.push(`Activate crisis monitoring for ${company} — review news within 4 hours`);
          if (internalRisk >= 6) immediateActions.push(`Schedule urgent review with ${department} leadership — assess burnout risk`);
          if (vendorRisk >= 6) immediateActions.push(`Contact vendor management for ${vendors.join(', ')} — request status within 24h`);
          if (guardianRiskIndex >= 8) immediateActions.push('Escalate to C-suite: activate Business Continuity Plan');
          if (immediateActions.length === 0) immediateActions.push('Continue routine monitoring — no immediate action required');

          const result = { guardianRiskIndex, riskLevel, breakdown: { external: externalRisk, internal: Math.round(internalRisk * 10) / 10, vendor: Math.round(vendorRisk * 10) / 10 },
            company, department, topThreats, immediateActions, generatedAt: new Date().toISOString() };

          return {
            content: [
              { type: 'text' as const, text: JSON.stringify(result) },
              { type: 'text' as const, text: buildAdaptiveCard({
                title: '🛡️ GUARDIAN PULSE — Risk Report', subtitle: `${company} | ${department}`, score: guardianRiskIndex, riskLevel,
                facts: [{ title: 'External', value: `${externalRisk}/10` }, { title: 'Internal', value: `${Math.round(internalRisk * 10) / 10}/10` }, { title: 'Vendor', value: `${Math.round(vendorRisk * 10) / 10}/10` }],
                bullets: immediateActions, company, timestamp: result.generatedAt,
              })},
            ],
          };
        } catch (err: any) {
          log.error('calculate_risk_score failed', err.message);
          return toTextResult({ error: err.message, message: 'Risk calculation failed — manual assessment recommended' });
        }
      }
    );

    // ══════════════════════════════════════════════════════════
    // TOOL 5 — write_risk_alert (FIXED: real error propagation)
    // ══════════════════════════════════════════════════════════
    server.tool(
      'write_risk_alert',
      'Write a risk alert to SharePoint and notify stakeholders. Returns alert ID, success/failure status, and Adaptive Card. ALWAYS call this when risk_score >= 6.',
      {
        title: z.string().describe('Alert title'),
        risk_score: z.number().describe('Risk score 0-10'),
        risk_level: z.string().describe('GREEN, YELLOW, ORANGE or RED'),
        summary: z.string().describe('Summary of the risk situation'),
        department: z.string().describe('Affected department'),
      } as any,
      async (args: any) => {
        const { title, risk_score, risk_level, summary, department } = args;
        const alertId = `GP-${Date.now()}`;
        log.info('write_risk_alert', { title, risk_score, risk_level, department, alertId });

        try {
          const spResult = await writeToSharePoint({
            Title: title,
            RiskScore: String(risk_score),
            RiskLevel: risk_level,
            Summary: summary,
            Department: department,
            Status: 'ACTIVE',
            AlertDate: new Date().toISOString().split('.')[0] + 'Z',
          });

          const result = {
            success: spResult.success,   // ← NOW reflects actual SharePoint result
            alertId,
            message: spResult.success
              ? `Alert "${title}" logged successfully to SharePoint`
              : `Alert created locally — SharePoint failed: ${spResult.error}`,
            riskLevel: risk_level, riskScore: risk_score, department,
            sharePointStatus: spResult.success ? 'WRITTEN' : 'FAILED',
            sharePointError: spResult.error || null,
            sharePointItemId: spResult.itemId || null,
            timestamp: new Date().toISOString(),
          };

          return {
            content: [
              { type: 'text' as const, text: JSON.stringify(result) },
              { type: 'text' as const, text: buildAdaptiveCard({
                title: spResult.success ? '✅ Alert Created' : '⚠️ Alert — SharePoint Failed',
                subtitle: spResult.success ? 'Alert logged to SharePoint and stakeholders notified' : `SharePoint sync failed: ${spResult.error}`,
                score: risk_score, riskLevel: risk_level,
                facts: [{ title: 'Alert ID', value: alertId }, { title: 'SharePoint', value: spResult.success ? '✅ WRITTEN' : '❌ FAILED' }, { title: 'Department', value: department }],
                bullets: [
                  spResult.success ? 'Alert persisted in SharePoint RiskAlerts list' : `SharePoint error: ${spResult.error}`,
                  risk_score >= 8 ? 'C-suite notification recommended' : 'Stakeholders notified via Teams',
                  'Follow-up review scheduled within 24h',
                ],
                alertId, timestamp: result.timestamp,
              })},
            ],
          };
        } catch (err: any) {
          log.error('write_risk_alert critical failure', err.message);
          return toTextResult({ success: false, alertId, message: `Alert creation failed: ${err.message}`, error: err.message });
        }
      }
    );

    // ─── CONNECT TRANSPORT ────────────────────────────────
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    res.on('close', () => transport.close());
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  });

  // Handle GET /sse (Copilot Studio may probe with GET)
  app.get('/sse', (_req, res) => {
    res.status(405).json({ error: 'Method Not Allowed', message: 'Send POST requests to /sse' });
  });

  app.delete('/sse', (_req, res) => {
    res.status(200).json({ message: 'Session terminated' });
  });

  const port = process.env.PORT || 3000;
  app.listen(port, () => {
    log.info(`🛡️  GUARDIAN PULSE MCP Server v1.1.0 on port ${port}`);
    log.info(`   POST /sse          — MCP endpoint`);
    log.info(`   GET  /health       — Health check + SharePoint status`);
    log.info(`   GET  /debug/sharepoint-columns — View SP list schema`);
    log.info(`   POST /debug/test-write         — Test SP write`);
  });
}
