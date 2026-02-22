import type { AxiosInstance } from 'axios';

export type LoggerLike = {
  info: (message: string, meta?: unknown) => void;
  warn: (message: string, meta?: unknown) => void;
  error: (message: string, meta?: unknown) => void;
};

export type ExternalRiskLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface NewsRiskArticle {
  title: string;
  description: string | null;
  source: string;
  publishedAt: string;
  url: string;
  riskKeywords: string[];
}

export interface NewsRiskResponse {
  articles: NewsRiskArticle[];
  totalRisks: number;
  riskLevel: ExternalRiskLevel;
}

export interface VendorFinancialHealthResponse {
  companyName: string;
  ticker: string;
  stockChange: number | null;
  peRatio: number | null;
  revenueGrowth: string | null;
  newsCount: number;
  financialRiskScore: number;
  riskFactors: string[];
}

export interface InternalPulseResponse {
  department: string;
  messagesAnalyzed: number;
  avgResponseTimeHours: number;
  afterHoursPercentage: number;
  meetingLoadHours: number;
  engagementScore: number;
  signals: string[];
}

export type GuardianRiskLevel = 'GREEN' | 'YELLOW' | 'ORANGE' | 'RED';

export interface RiskBreakdown {
  external: number;
  internal: number;
  operational: number;
}

export interface TopThreat {
  category: 'external' | 'internal' | 'operational';
  description: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  recommendation: string;
}

export interface RiskScoreResponse {
  guardianRiskIndex: number;
  riskLevel: GuardianRiskLevel;
  breakdown: RiskBreakdown;
  topThreats: TopThreat[];
  trend: 'IMPROVING' | 'STABLE' | 'DETERIORATING';
  generatedAt: string;
}

export interface WriteRiskAlertResponse {
  success: boolean;
  alertId: string;
  sharePointUrl: string;
  notifiedCount: number;
}

export interface ToolDependencies {
  httpClient: AxiosInstance;
  logger: LoggerLike;
}
