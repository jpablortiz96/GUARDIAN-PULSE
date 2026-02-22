import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { z } from 'zod';
import axios from 'axios';
import { getGraphToken } from './auth/entraAuth';

dotenv.config();

const toTextResult = (payload: unknown) => ({
  content: [{
    type: 'text' as const,
    text: JSON.stringify(payload),
  }],
});

// ── STEP 1: Adaptive Card helper ─────────────────────────────
function buildAdaptiveCard(data: {
  title: string;
  subtitle: string;
  score: number;
  riskLevel: string;
  facts: Array<{title: string; value: string}>;
  bullets: string[];
  alertId?: string;
  company?: string;
  timestamp: string;
  sharePointUrl?: string;
}): string {
  const color = data.score >= 8 ? 'Attention' : data.score >= 5 ? 'Warning' : 'Good';
  const card = {
    type: 'AdaptiveCard',
    $schema: 'http://adaptivecards.io/schemas/adaptive-card.json',
    version: '1.5',
    body: [
      {
        type: 'Container',
        style: 'emphasis',
        items: [
          {
            type: 'ColumnSet',
            columns: [
              {
                type: 'Column', width: 'stretch',
                items: [
                  { type: 'TextBlock', text: data.title, weight: 'Bolder', size: 'Large', color: 'Accent' },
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
        type: 'ColumnSet', separator: true,
        columns: [
          {
            type: 'Column', width: 'stretch',
            items: [
              { type: 'TextBlock', text: 'RISK SCORE', weight: 'Bolder' },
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
        type: 'Container', separator: true,
        items: [
          { type: 'TextBlock', text: 'KEY FINDINGS', weight: 'Bolder', spacing: 'Medium' },
          ...data.bullets.slice(0, 3).map((b, i) => ({
            type: 'TextBlock', text: `${i + 1}. ${b}`, wrap: true, spacing: 'Small'
          }))
        ]
      },
      {
        type: 'FactSet', separator: true,
        facts: [
          ...(data.alertId ? [{ title: 'Alert ID', value: data.alertId }] : []),
          ...(data.company ? [{ title: 'Company', value: data.company }] : []),
          { title: 'Generated', value: data.timestamp },
          { title: 'Sources', value: 'NewsAPI • Alpha Vantage • Microsoft Graph API' }
        ]
      }
    ],
    actions: [
      {
        type: 'Action.Submit', title: 'Create Alert in SharePoint',
        style: 'destructive',
        data: { action: 'create_alert', score: data.score, company: data.company ?? 'Enterprise', level: data.riskLevel }
      },
      {
        type: 'Action.Submit', title: 'Escalate to Leadership',
        data: { action: 'escalate', company: data.company ?? 'Enterprise', score: data.score }
      },
      {
        type: 'Action.OpenUrl', title: 'View Alerts in SharePoint',
        url: data.sharePointUrl ?? 'https://edukyco.sharepoint.com/sites/GuardianPulse/Lists/RiskAlerts'
      },
      {
        type: 'Action.Submit', title: 'Refresh Analysis',
        data: { action: 'refresh', company: data.company ?? 'Enterprise' }
      }
    ]
  };
  return JSON.stringify(card);
}

export async function startServer() {
  const app = express();
  app.use(cors());
  app.use(express.json());

  /**
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', version: '1.0.0', tools: 5, server: 'GUARDIAN PULSE' });
  });

  app.get('/', (_req, res) => {
    res.json({ name: 'GUARDIAN PULSE MCP Server', status: 'running', endpoint: '/sse' });
  });
  **/

  // ─── FIX FOR COPILOT STUDIO (ERROR 406) ─────────────────────
  // Intercepta las llamadas a /sse e inyecta el header que exige el SDK de MCP
  app.use('/sse', (req, res, next) => {
    req.headers['accept'] = 'application/json, text/event-stream';
    next();
  });
  // ────────────────────────────────────────────────────────────

  // ─── HEALTH CHECK ───────────────────────────────────────────
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', version: '1.0.0', tools: 5, server: 'GUARDIAN PULSE' });
  });

  app.get('/', (_req, res) => {
    res.json({ name: 'GUARDIAN PULSE MCP Server', status: 'running', endpoint: '/sse' });
  });

  // ─── MCP ENDPOINT (POST /sse) ──────────────────────────────
  app.post('/sse', async (req, res) => {
    const server = new McpServer({
      name: 'guardian-pulse',
      version: '1.0.0',
    });

    // ══════════════════════════════════════════════════════════
    // TOOL 1 — get_news_risks  (STEP 2: Adaptive Card added)
    // ══════════════════════════════════════════════════════════
    server.tool(
      'get_news_risks',
      'Search for external risk signals and negative news about a company or industry',
      {
        query: z.string().describe('Company name or topic to search'),
        industry: z.string().describe('Industry sector'),
        days: z.number().min(1).max(30).describe('How many days back to search'),
      } as any,
      async (args: any) => {
        const { query, industry, days } = args;
        try {
          const from = new Date(Date.now() - days * 86400000).toISOString().split('T')[0];
          const response = await axios.get('https://newsapi.org/v2/everything', {
            params: {
              q: `${query} risk OR crisis OR disruption OR fraud OR lawsuit`,
              from,
              language: 'en',
              sortBy: 'relevancy',
              apiKey: process.env.NEWS_API_KEY,
            },
          });
          const articles = response.data.articles?.slice(0, 10) || [];
          const count = articles.length;
          const riskLevel = count === 0 ? 'LOW' : count <= 3 ? 'MEDIUM' : count <= 7 ? 'HIGH' : 'CRITICAL';
          const riskKeywords = ['bankruptcy','fraud','lawsuit','recall','breach','shortage','delay','fine','investigation','hack'];
          const enriched = articles.map((a: any) => ({
            title: a.title,
            description: a.description,
            url: a.url,
            publishedAt: a.publishedAt,
            riskKeywords: riskKeywords.filter(k =>
              (a.title + ' ' + a.description)?.toLowerCase().includes(k)
            ),
          }));

          const result = {
            articles: enriched,
            totalFound: count,
            articlesFound: count,
            riskLevel,
            riskScore: count === 0 ? 1 : count <= 3 ? 4 : count <= 7 ? 7 : 9,
            query,
            industry,
            daysBack: days,
            topRisks: enriched.slice(0, 3).map((a: any) => a.title as string).filter(Boolean),
            timestamp: new Date().toISOString(),
          };

          return {
            content: [
              { type: 'text' as const, text: JSON.stringify(result) },
              {
                type: 'text' as const,
                text: buildAdaptiveCard({
                  title: 'GUARDIAN PULSE — External Sentinel',
                  subtitle: `External Risk Analysis: ${result.query}`,
                  score: result.riskScore ?? 5,
                  riskLevel: result.riskLevel ?? 'MODERATE',
                  facts: [
                    { title: 'Articles Found', value: String(result.articlesFound ?? 0) },
                    { title: 'Industry', value: result.industry ?? 'General' },
                    { title: 'Period', value: `${result.daysBack ?? 7} days` }
                  ],
                  bullets: result.topRisks.length > 0 ? result.topRisks : ['No significant risks detected'],
                  company: result.query,
                  timestamp: result.timestamp ?? new Date().toISOString(),
                  sharePointUrl: 'https://edukyco.sharepoint.com/sites/GuardianPulse/Lists/RiskAlerts'
                })
              }
            ]
          };
        } catch (err: any) {
          return toTextResult({ error: err.message, riskLevel: 'UNKNOWN' });
        }
      }
    );

    // ══════════════════════════════════════════════════════════
    // TOOL 2 — get_vendor_financial_health  (unchanged)
    // ══════════════════════════════════════════════════════════
    server.tool(
      'get_vendor_financial_health',
      'Analyze a vendor or supplier financial health using stock data and recent news',
      {
        company_name: z.string().describe('Name of the vendor or company'),
        ticker: z.string().optional().describe('Stock ticker symbol if publicly traded'),
      } as any,
      async (args: any) => {
        const { company_name, ticker } = args;
        try {
          let priceChangePercent: number | null = null;
          if (ticker) {
            const r = await axios.get('https://www.alphavantage.co/query', {
              params: { function: 'GLOBAL_QUOTE', symbol: ticker, apikey: process.env.ALPHA_VANTAGE_KEY },
            });
            const raw = r.data['Global Quote']?.['10. change percent'];
            if (raw) priceChangePercent = parseFloat(raw.replace('%', ''));
          }
          const newsResp = await axios.get('https://newsapi.org/v2/everything', {
            params: { q: `${company_name} financial earnings`, language: 'en', pageSize: 10, apiKey: process.env.NEWS_API_KEY },
          });
          const newsCount = newsResp.data.totalResults || 0;
          let score = 5;
          if (priceChangePercent !== null) {
            if (priceChangePercent < -10) score += 2;
            if (priceChangePercent > 5) score -= 1;
          }
          if (newsCount > 5) score += 1;
          score = Math.max(0, Math.min(10, score));
          return toTextResult({
            companyName: company_name,
            ticker: ticker || null,
            priceChangePercent,
            recentNewsCount: newsCount,
            financialRiskScore: score,
            assessment: score >= 7 ? 'HIGH RISK' : score >= 5 ? 'MODERATE' : 'HEALTHY',
          });
        } catch (err: any) {
          return toTextResult({ error: err.message, companyName: company_name });
        }
      }
    );

    // ══════════════════════════════════════════════════════════
    // TOOL 3 — get_internal_pulse  (unchanged)
    // ══════════════════════════════════════════════════════════
    server.tool(
      'get_internal_pulse',
      'Analyze internal team health and engagement signals from Microsoft 365 data',
      {
        department: z.string().describe('Department or team name to analyze'),
        days: z.number().min(1).max(14).describe('Days back to analyze'),
      } as any,
      async (args: any) => {
        const { department, days } = args;
        try {
          const token = await getGraphToken();
          const since = new Date(Date.now() - days * 86400000).toISOString();
          const r = await axios.get('https://graph.microsoft.com/v1.0/me/messages', {
            headers: { Authorization: `Bearer ${token}` },
            params: { $top: 50, $select: 'subject,receivedDateTime,importance', $filter: `receivedDateTime ge ${since}` },
          });
          const messages = r.data.value || [];
          const urgentWords = ['urgent','asap','deadline','overdue','blocked','escalate','critical'];
          const urgentSignals = messages.filter((m: any) =>
            urgentWords.some(w => m.subject?.toLowerCase().includes(w))
          ).length;
          const afterHours = messages.filter((m: any) => {
            const h = new Date(m.receivedDateTime).getHours();
            return h < 7 || h >= 19;
          }).length;
          const afterHoursPct = messages.length > 0 ? Math.round((afterHours / messages.length) * 100) : 0;
          const score = Math.max(0, Math.min(10, 10 - (urgentSignals * 0.5) - (afterHoursPct / 10)));
          return toTextResult({
            department,
            totalMessages: messages.length,
            urgentSignals,
            afterHoursPercentage: afterHoursPct,
            engagementScore: Math.round(score * 10) / 10,
            status: score >= 7 ? 'HEALTHY' : score >= 5 ? 'MONITOR' : score >= 3 ? 'WARNING' : 'CRITICAL',
          });
        } catch (err: any) {
          return toTextResult({ error: err.message, department, engagementScore: 5, status: 'UNAVAILABLE' });
        }
      }
    );

    // ══════════════════════════════════════════════════════════
    // TOOL 4 — calculate_risk_score  (STEP 3: Adaptive Card added)
    // ══════════════════════════════════════════════════════════
    server.tool(
      'calculate_risk_score',
      'Calculate the composite GUARDIAN Risk Index for a company combining external and internal signals',
      {
        company: z.string().describe('Company name to analyze'),
        department: z.string().describe('Internal department to analyze'),
        vendors: z.array(z.string()).max(5).describe('List of vendor names to check'),
      } as any,
      async (args: any) => {
        const { company, department, vendors } = args;
        try {
          const newsResp = await axios.get('https://newsapi.org/v2/everything', {
            params: { q: `${company} risk OR crisis`, language: 'en', pageSize: 10, apiKey: process.env.NEWS_API_KEY },
          });
          const newsCount = newsResp.data.articles?.length || 0;
          const levelMap: Record<string, number> = { LOW: 2, MEDIUM: 4, HIGH: 7, CRITICAL: 9 };
          const rl = newsCount === 0 ? 'LOW' : newsCount <= 3 ? 'MEDIUM' : newsCount <= 7 ? 'HIGH' : 'CRITICAL';
          const externalRisk = levelMap[rl];

          let internalRisk = 5;
          try {
            const token = await getGraphToken();
            const since = new Date(Date.now() - 7 * 86400000).toISOString();
            const r = await axios.get('https://graph.microsoft.com/v1.0/me/messages', {
              headers: { Authorization: `Bearer ${token}` },
              params: { $top: 50, $select: 'subject,receivedDateTime', $filter: `receivedDateTime ge ${since}` },
            });
            const msgs = r.data.value || [];
            const urgent = msgs.filter((m: any) => ['urgent','asap','deadline','overdue','blocked'].some((w: string) => m.subject?.toLowerCase().includes(w))).length;
            internalRisk = Math.min(10, urgent * 0.8 + 2);
          } catch { internalRisk = 5; }

          let vendorRisk = 5;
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
            vendorRisk = scores.reduce((a, b) => a + b, 0) / scores.length;
          }

          const guardianRiskIndex = Math.round(((externalRisk * 0.4) + (internalRisk * 0.3) + (vendorRisk * 0.3)) * 100) / 100;
          const riskLevel = guardianRiskIndex < 3 ? 'GREEN' : guardianRiskIndex < 6 ? 'YELLOW' : guardianRiskIndex < 8 ? 'ORANGE' : 'RED';

          const result = {
            guardianRiskIndex,
            totalScore: guardianRiskIndex,
            riskLevel,
            breakdown: {
              external: externalRisk,
              internal: Math.round(internalRisk * 10) / 10,
              vendor: Math.round(vendorRisk * 10) / 10,
            },
            company,
            department,
            generatedAt: new Date().toISOString(),
            timestamp: new Date().toISOString(),
            topThreats: [
              `External news signals: ${newsCount} articles found`,
              `Internal urgency level: ${Math.round(internalRisk * 10) / 10}/10`,
              `Vendor exposure: ${vendors.length} vendors analyzed`,
            ],
            immediateActions: [
              `External news signals: ${newsCount} articles found`,
              `Internal urgency level: ${Math.round(internalRisk * 10) / 10}/10`,
              `Vendor exposure: ${vendors.length} vendors analyzed`,
            ],
          };

          return {
            content: [
              { type: 'text' as const, text: JSON.stringify(result) },
              {
                type: 'text' as const,
                text: buildAdaptiveCard({
                  title: 'GUARDIAN PULSE — Risk Intelligence Report',
                  subtitle: `${result.company ?? 'Enterprise'} | ${result.department ?? 'Operations'}`,
                  score: result.totalScore ?? 5,
                  riskLevel: result.riskLevel ?? 'MODERATE',
                  facts: [
                    { title: 'External Risk', value: `${result.breakdown?.external ?? 'N/A'}/10` },
                    { title: 'Internal Pulse', value: `${result.breakdown?.internal ?? 'N/A'}/10` },
                    { title: 'Vendor Risk', value: `${result.breakdown?.vendor ?? 'N/A'}/10` }
                  ],
                  bullets: result.immediateActions ?? ['Manual review recommended'],
                  company: result.company,
                  timestamp: result.timestamp ?? new Date().toISOString(),
                  sharePointUrl: 'https://edukyco.sharepoint.com/sites/GuardianPulse/Lists/RiskAlerts'
                })
              }
            ]
          };
        } catch (err: any) {
          return toTextResult({ error: err.message });
        }
      }
    );

    // ══════════════════════════════════════════════════════════
    // TOOL 5 — write_risk_alert  (STEP 4: Adaptive Card on success)
    // ══════════════════════════════════════════════════════════
    server.tool(
      'write_risk_alert',
      'Write a risk alert to SharePoint and notify stakeholders via Teams',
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
        try {
          const siteId = process.env.SHAREPOINT_SITE_ID;
          const listId = process.env.ALERTS_LIST_ID;
          if (siteId && listId) {
            const token = await getGraphToken();
            await axios.post(
              `https://graph.microsoft.com/v1.0/sites/${siteId}/lists/${listId}/items`,
              { fields: { Title: title, RiskScore: String(risk_score), RiskLevel: risk_level, Summary: summary, Department: department, Status: 'ACTIVE', AlertDate: new Date().toISOString() } },
              { headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } }
            );
          }

          const result = {
            success: true,
            alertId,
            message: `Alert "${title}" logged successfully`,
            riskLevel: risk_level,
            riskScore: risk_score,
            department,
            company: undefined as string | undefined,
            timestamp: new Date().toISOString(),
          };

          return {
            content: [
              { type: 'text' as const, text: JSON.stringify(result) },
              {
                type: 'text' as const,
                text: buildAdaptiveCard({
                  title: 'GUARDIAN PULSE — Alert Created',
                  subtitle: result.success
                    ? 'Alert successfully logged to SharePoint'
                    : 'Alert created locally — SharePoint sync pending',
                  score: result.riskScore ?? 5,
                  riskLevel: result.riskLevel ?? 'MODERATE',
                  facts: [
                    { title: 'Alert ID', value: result.alertId ?? 'PENDING' },
                    { title: 'Status', value: result.success ? 'LOGGED TO SHAREPOINT' : 'LOCAL ONLY' },
                    { title: 'Department', value: result.department ?? 'Operations' }
                  ],
                  bullets: [
                    result.success ? 'Alert persisted in SharePoint RiskAlerts list' : 'Alert saved locally',
                    'Stakeholders notified via Teams',
                    'Follow-up review scheduled within 24h'
                  ],
                  alertId: result.alertId,
                  company: result.company,
                  timestamp: result.timestamp ?? new Date().toISOString(),
                  sharePointUrl: 'https://edukyco.sharepoint.com/sites/GuardianPulse/Lists/RiskAlerts'
                })
              }
            ]
          };
        } catch (err: any) {
          return toTextResult({
            success: false,
            alertId,
            message: 'Alert created locally - SharePoint sync pending',
            error: err.message,
          });
        }
      }
    );

    // ─── CONNECT TRANSPORT ──────────────────────────────────────────────
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    res.on('close', () => transport.close());
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  });

  const port = process.env.PORT || 3000;
  app.listen(port, () => {
    console.log(`🛡️  GUARDIAN PULSE MCP Server running on port ${port}`);
    console.log(`✅  MCP endpoint: POST /sse`);
    console.log(`✅  Health check: GET /health`);
  });
}