import { buildDailyTrainingRecommendation } from '../../../src/analysis/training-insights';
import { activities, prototypeDataset } from './fixture';
import type {
  ActivitySummary,
  AnalysisRequest,
  AnalysisResult,
  AppDataProvider,
  DailyMetric,
  PromptRequest,
  PromptResponse,
  PrototypeDataset,
} from './types';

function cloneDataset(): PrototypeDataset {
  return JSON.parse(JSON.stringify(prototypeDataset)) as PrototypeDataset;
}

function findDailyMetric(date: string): DailyMetric | undefined {
  return prototypeDataset.daily.find((day) => day.date === date);
}

function getRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function toGarminActivity(activity: ActivitySummary): Record<string, unknown> {
  return {
    activityId: activity.id,
    activityName: activity.name,
    startTimeLocal: `${activity.date} 08:00:00`,
    activityType: {
      typeKey: activity.sport,
    },
    distance: activity.distanceKm * 1000,
    duration: activity.durationMinutes * 60,
    averageHR: activity.averageHeartRate,
    maxHR: activity.maxHeartRate,
    aerobicTrainingEffect: activity.aerobicTrainingEffect,
    calories: activity.calories,
    elevationGain: activity.elevationGainMeters,
  };
}

function buildDailySnapshot(day: DailyMetric): Record<string, unknown> {
  const activityMinutes = activities
    .filter((activity) => activity.date === day.date)
    .reduce((total, activity) => total + activity.durationMinutes, 0);

  return {
    date: day.date,
    summary: {
      totalSteps: day.steps,
      restingHeartRate: day.restingHeartRate,
      activeKilocalories: Math.round(day.distanceKm * 62),
      averageStressLevel: day.stress,
      bodyBatteryMostRecentValue: day.bodyBattery,
    },
    heartRate: {
      restingHeartRate: day.restingHeartRate,
    },
    stress: {
      averageStressLevel: day.stress,
    },
    bodyBattery: {
      currentBodyBattery: day.bodyBattery,
      bodyBattery: day.bodyBattery,
    },
    sleep: {
      sleepScore: day.sleepScore,
      sleepTimeSeconds: Math.round(day.sleepHours * 3600),
    },
    hrv: {
      hrvSummary: {
        lastNightAvg: day.hrv,
        status: day.hrvStatus,
      },
    },
    intensityMinutes: {
      totalIntensityMinutes: Math.round(activityMinutes),
    },
  };
}

function buildTrainingReadiness(day: DailyMetric): Record<string, unknown> {
  return {
    calendarDate: day.date,
    level: day.readinessLevel,
    score: day.readiness,
    sleepScore: day.sleepScore,
    hrvWeeklyAverage: day.hrv,
  };
}

function buildTrainingStatus(day: DailyMetric): Record<string, unknown> {
  const status = day.readiness >= 75 ? 'PRODUCTIVE' : day.readiness >= 55 ? 'MAINTAINING' : 'RECOVERY';

  return {
    status,
    currentTrainingLoad: Math.round(300 + day.distanceKm * 18),
    loadRatio: day.activities >= 3 ? 1.18 : 0.94,
  };
}

function parsePromptDate(prompt: string): string | null {
  const isoMatch = prompt.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (isoMatch) return isoMatch[1]!;

  const monthMatch = prompt.match(
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:,\s*(20\d{2}))?\b/i,
  );

  if (!monthMatch) return null;

  const monthNames = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const monthIndex = monthNames.findIndex((month) => monthMatch[1]!.toLowerCase().startsWith(month));
  const day = Number(monthMatch[2]);
  const year = Number(monthMatch[3] ?? new Date().getFullYear());

  if (monthIndex < 0 || day < 1 || day > 31) return null;

  const date = new Date(Date.UTC(year, monthIndex, day));
  return date.toISOString().split('T')[0]!;
}

function createFixtureRecommendation(request: AnalysisRequest): AnalysisResult {
  const day = findDailyMetric(request.date);

  if (!day) {
    return {
      date: request.date,
      sport: request.sport,
      recommendation: {
        readinessScore: null,
        readinessBand: 'unknown',
        readinessLabel: 'fixture data unavailable',
        workoutLevel: 'rest',
        headline: `No fixture data is available for ${request.date}.`,
        suggestedSession:
          `The prototype currently has fixture data from ${prototypeDataset.dateRange.start} through ${prototypeDataset.dateRange.end}. Live Garmin lookup needs the Electron/MCP provider.`,
        confidence: 'low',
      },
      signals: {},
      recentActivities: [],
      reasons: [],
      cautionFlags: [`No loaded Garmin fixture data for ${request.date}.`],
      missingSignals: ['live Garmin data'],
      notes: ['Use the prompt box to see which MCP tools the live bridge should call for this date.'],
    };
  }

  const recentActivities = activities.slice(0, request.recentActivityCount).map(toGarminActivity);

  return buildDailyTrainingRecommendation({
    date: day.date,
    sport: request.sport,
    availableTimeMinutes: request.availableTimeMinutes,
    dailyHealthSnapshot: buildDailySnapshot(day),
    trainingReadiness: buildTrainingReadiness(day),
    trainingStatus: buildTrainingStatus(day),
    vo2Max: {
      runningVO2Max: 47,
    },
    recentActivities,
    recentActivityCount: request.recentActivityCount,
  });
}

function answerFixtureQuestion(request: PromptRequest): PromptResponse {
  const requestedDate = parsePromptDate(request.prompt) ?? request.selectedDate;
  const day = prototypeDataset.daily.find((metric) => metric.date === requestedDate);

  if (!day) {
    return {
      date: requestedDate,
      confidence: 'low',
      sources: ['fixture date range', 'planned MCP live bridge'],
      followUps: [
        'Connect the Electron main-process provider to GarminClient.getDailyHealthSnapshot(date).',
        'Run the same prompt again after live mode is available.',
      ],
      answer:
        `I do not have Garmin data for ${requestedDate} in the current fixture dataset. ` +
        `This prototype only includes fixture data from ${prototypeDataset.dateRange.start} through ${prototypeDataset.dateRange.end}. ` +
        'For live data, the desktop bridge should call the MCP/Garmin tools for that date, especially get_daily_health_snapshot, get_training_readiness, get_hrv, get_sleep_data, get_stress, get_body_battery, and recent activities.',
    };
  }

  const lowerPrompt = request.prompt.toLowerCase();
  const activitiesForDate = activities.filter((activity) => activity.date === day.date);
  const recommendation = getRecord(
    createFixtureRecommendation({
      date: day.date,
      sport: lowerPrompt.includes('strength') ? 'strength' : lowerPrompt.includes('cycling') ? 'cycling' : 'running',
      availableTimeMinutes: 60,
      recentActivityCount: 3,
    }).recommendation,
  );

  const summaryParts = [
    `${day.date}: readiness ${day.readiness} (${day.readinessLevel.toLowerCase()}), sleep score ${day.sleepScore} over ${day.sleepHours}h, HRV ${day.hrv} ms (${day.hrvStatus.toLowerCase()}), stress ${day.stress}, Body Battery ${day.bodyBattery}, resting HR ${day.restingHeartRate} bpm, and ${day.steps.toLocaleString()} steps.`,
  ];

  if (activitiesForDate.length > 0) {
    const distance = activitiesForDate.reduce((total, activity) => total + activity.distanceKm, 0);
    summaryParts.push(
      `Activity load: ${activitiesForDate.length} session${activitiesForDate.length === 1 ? '' : 's'} totaling ${distance.toFixed(1)} km.`,
    );
  } else {
    summaryParts.push('Activity load: no recorded sessions in the fixture data for that date.');
  }

  if (
    lowerPrompt.includes('run') ||
    lowerPrompt.includes('train') ||
    lowerPrompt.includes('workout') ||
    lowerPrompt.includes('recommend')
  ) {
    summaryParts.push(String(recommendation.suggestedSession ?? recommendation.headline ?? 'Use the recovery signals to scale the session.'));
  }

  if (lowerPrompt.includes('sleep')) {
    summaryParts.push(`Sleep was the strongest signal: ${day.sleepScore}/100 with ${day.sleepHours} hours recorded.`);
  }

  if (lowerPrompt.includes('stress')) {
    summaryParts.push(`Stress averaged ${day.stress}; lower is generally better for recovery context.`);
  }

  return {
    date: day.date,
    confidence: 'medium',
    sources: ['fixture.dailyMetrics', 'fixture.activities', 'buildDailyTrainingRecommendation'],
    followUps: [
      'Ask for a trend across the fixture week.',
      'Ask whether a run, ride, or lift fits that date.',
    ],
    answer: summaryParts.join(' '),
  };
}

const fixtureProvider: AppDataProvider = {
  mode: 'fixture',
  async getDataset() {
    return cloneDataset();
  },
  async runDailyTrainingRecommendation(request: AnalysisRequest): Promise<AnalysisResult> {
    return createFixtureRecommendation(request);
  },
  async askQuestion(request: PromptRequest): Promise<PromptResponse> {
    return answerFixtureQuestion(request);
  },
};

function getProvider(): AppDataProvider {
  if (typeof window !== 'undefined' && window.garminHealthApp) {
    return window.garminHealthApp;
  }

  return fixtureProvider;
}

export const appDataProvider = getProvider();
