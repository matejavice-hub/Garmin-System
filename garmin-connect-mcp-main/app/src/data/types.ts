import type { RecommendationSport } from '../../../src/analysis/training-insights';

export type SourceMode = 'fixture' | 'electron';

export type DailyMetric = {
  date: string;
  readiness: number;
  readinessLevel: string;
  sleepScore: number;
  sleepHours: number;
  hrv: number;
  hrvStatus: string;
  stress: number;
  bodyBattery: number;
  restingHeartRate: number;
  steps: number;
  distanceKm: number;
  activities: number;
  endurance: number;
  raceFiveKMinutes: number;
};

export type ActivitySummary = {
  id: number;
  name: string;
  date: string;
  sport: string;
  distanceKm: number;
  durationMinutes: number;
  averageHeartRate: number;
  maxHeartRate: number;
  aerobicTrainingEffect: number;
  calories: number;
  elevationGainMeters: number;
};

export type AnalysisRequest = {
  date: string;
  sport: RecommendationSport;
  availableTimeMinutes: number;
  recentActivityCount: number;
};

export type AnalysisResult = Record<string, unknown>;

export type PromptRequest = {
  prompt: string;
  selectedDate: string;
};

export type PromptResponse = {
  answer: string;
  date: string;
  confidence: 'low' | 'medium' | 'high';
  sources: string[];
  followUps: string[];
};

export type TrendInsight = {
  label: string;
  value: string;
  tone: 'good' | 'watch' | 'neutral';
};

export type PrototypeDataset = {
  generatedAt: string;
  sourceMode: SourceMode;
  dateRange: {
    start: string;
    end: string;
  };
  daily: DailyMetric[];
  activities: ActivitySummary[];
  insights: TrendInsight[];
  rawSamples: Record<string, unknown>;
};

export type AppDataProvider = {
  mode: SourceMode;
  getDataset: () => Promise<PrototypeDataset>;
  runDailyTrainingRecommendation: (request: AnalysisRequest) => Promise<AnalysisResult>;
  askQuestion: (request: PromptRequest) => Promise<PromptResponse>;
};

export type GarminDesktopBridge = AppDataProvider;

declare global {
  interface Window {
    garminHealthApp?: GarminDesktopBridge;
  }
}
