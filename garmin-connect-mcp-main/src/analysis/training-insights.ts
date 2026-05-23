export type RecommendationSport = 'general' | 'running' | 'cycling' | 'strength';
export type WorkoutLevel = 'rest' | 'recovery' | 'steady' | 'quality';
export type RecommendationConfidence = 'low' | 'medium' | 'high';

type TrainingRecommendationInput = {
  date: string;
  sport: RecommendationSport;
  availableTimeMinutes?: number;
  dailyHealthSnapshot: Record<string, unknown> | null;
  trainingReadiness: unknown;
  trainingStatus: unknown;
  vo2Max: unknown;
  recentActivities: unknown;
  recentActivityCount: number;
};

type MatchResult = {
  key: string;
  value: unknown;
};

type NumericMetric = {
  value: number | null;
  sourceKey: string | null;
};

type RecentActivitySummary = {
  activityId: number | null;
  name: string | null;
  sport: string | null;
  date: string | null;
  durationMinutes: number | null;
  distanceKm: number | null;
  averageHeartRate: number | null;
  aerobicTrainingEffect: number | null;
};

const MAX_SEARCH_DEPTH = 6;
const WORKOUT_LEVEL_ORDER: WorkoutLevel[] = ['rest', 'recovery', 'steady', 'quality'];

function normalizeKey(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

function asNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === 'string') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }

  return null;
}

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}

function round(value: number, decimals = 1): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function findMatchByKeys(input: unknown, keys: string[], depth = 0): MatchResult | null {
  if (depth > MAX_SEARCH_DEPTH || input == null) {
    return null;
  }

  if (Array.isArray(input)) {
    for (const item of input) {
      const nested = findMatchByKeys(item, keys, depth + 1);
      if (nested) {
        return nested;
      }
    }
    return null;
  }

  const record = asRecord(input);
  if (!record) {
    return null;
  }

  const wanted = new Set(keys.map(normalizeKey));
  for (const [key, value] of Object.entries(record)) {
    if (wanted.has(normalizeKey(key))) {
      return { key, value };
    }
  }

  for (const value of Object.values(record)) {
    const nested = findMatchByKeys(value, keys, depth + 1);
    if (nested) {
      return nested;
    }
  }

  return null;
}

function findNumber(input: unknown, keys: string[]): NumericMetric {
  const match = findMatchByKeys(input, keys);
  return {
    value: match ? asNumber(match.value) : null,
    sourceKey: match?.key ?? null,
  };
}

function findString(input: unknown, keys: string[]): string | null {
  const match = findMatchByKeys(input, keys);
  return match ? asString(match.value) : null;
}

function getNested(record: Record<string, unknown> | null, key: string): unknown {
  if (!record) {
    return null;
  }
  return record[key] ?? null;
}

function toHours(metric: NumericMetric): number | null {
  if (metric.value == null) {
    return null;
  }

  const sourceKey = normalizeKey(metric.sourceKey ?? '');
  if (sourceKey.includes('hour')) {
    return round(metric.value);
  }

  if (sourceKey.includes('minute')) {
    return round(metric.value / 60);
  }

  if (sourceKey.includes('second') || sourceKey.includes('millisecond') || metric.value > 1000) {
    return round(metric.value / 3600);
  }

  if (metric.value <= 24) {
    return round(metric.value);
  }

  return round(metric.value / 3600);
}

function toMinutes(metric: NumericMetric): number | null {
  if (metric.value == null) {
    return null;
  }

  const sourceKey = normalizeKey(metric.sourceKey ?? '');
  if (sourceKey.includes('minute')) {
    return round(metric.value);
  }

  if (sourceKey.includes('second') || sourceKey.includes('millisecond') || metric.value > 1000) {
    return round(metric.value / 60);
  }

  if (metric.value <= 300) {
    return round(metric.value);
  }

  return round(metric.value / 60);
}

function toKilometers(metric: NumericMetric): number | null {
  if (metric.value == null) {
    return null;
  }

  const sourceKey = normalizeKey(metric.sourceKey ?? '');
  if (sourceKey.includes('km')) {
    return round(metric.value, 2);
  }

  if (sourceKey.includes('meter') || metric.value > 1000) {
    return round(metric.value / 1000, 2);
  }

  return round(metric.value, 2);
}

function lower(value: string | null): string | null {
  return value ? value.toLowerCase() : null;
}

function containsAny(value: string | null, options: string[]): boolean {
  const lowered = lower(value);
  return lowered ? options.some((option) => lowered.includes(option)) : false;
}

function defaultDuration(level: WorkoutLevel): number {
  switch (level) {
    case 'rest':
      return 20;
    case 'recovery':
      return 35;
    case 'steady':
      return 50;
    case 'quality':
      return 60;
  }

  return 30;
}

function pickDuration(level: WorkoutLevel, availableTimeMinutes?: number): number {
  if (availableTimeMinutes == null) {
    return defaultDuration(level);
  }
  return clamp(Math.round(availableTimeMinutes), 15, 240);
}

function downgrade(level: WorkoutLevel): WorkoutLevel {
  const index = WORKOUT_LEVEL_ORDER.indexOf(level);
  return WORKOUT_LEVEL_ORDER[Math.max(index - 1, 0)] ?? 'rest';
}

function bandFromScore(score: number): string {
  if (score >= 80) return 'high';
  if (score >= 65) return 'good';
  if (score >= 50) return 'moderate';
  if (score >= 35) return 'low';
  return 'very low';
}

function sessionLevelFromScore(score: number): WorkoutLevel {
  if (score < 35) return 'rest';
  if (score < 55) return 'recovery';
  if (score < 75) return 'steady';
  return 'quality';
}

function confidenceFromSignalCount(signalCount: number): RecommendationConfidence {
  if (signalCount >= 6) return 'high';
  if (signalCount >= 3) return 'medium';
  return 'low';
}

function buildSessionSuggestion(level: WorkoutLevel, sport: RecommendationSport, durationMinutes: number): string {
  switch (sport) {
    case 'running':
      switch (level) {
        case 'rest':
          return `Skip the run. Use ${durationMinutes} minutes for walking, mobility, and light stretching.`;
        case 'recovery':
          return `${durationMinutes} minutes very easy in Zone 1-2, keeping the pace conversational the whole time.`;
        case 'steady':
          return `${durationMinutes} minutes easy-to-steady aerobic running with relaxed form and no hard surges.`;
        case 'quality':
          return `${durationMinutes} minutes with a focused quality set, such as threshold intervals or hill repeats, plus warmup and cooldown.`;
      }
    case 'cycling':
      switch (level) {
        case 'rest':
          return `Skip the hard ride. Use ${durationMinutes} minutes for an easy spin or mobility work only if the legs feel stiff.`;
        case 'recovery':
          return `${durationMinutes} minutes easy spin in low aerobic zones with high cadence and minimal muscular strain.`;
        case 'steady':
          return `${durationMinutes} minutes steady aerobic riding with smooth power and controlled breathing.`;
        case 'quality':
          return `${durationMinutes} minutes with a structured interval set, such as tempo, threshold, or VO2 work, after a full warmup.`;
      }
    case 'strength':
      switch (level) {
        case 'rest':
          return `Keep it restorative: ${durationMinutes} minutes of mobility, activation, and easy walking instead of a full lift.`;
        case 'recovery':
          return `${durationMinutes} minutes of light technique work, core, and accessory lifts with several reps left in reserve.`;
        case 'steady':
          return `${durationMinutes} minutes of controlled strength work with moderate loads and clean movement quality.`;
        case 'quality':
          return `${durationMinutes} minutes for your main lift session, with the heaviest work early while freshness is highest.`;
      }
    case 'general':
      switch (level) {
        case 'rest':
          return `Keep training very light today. A ${durationMinutes}-minute walk plus mobility is enough.`;
        case 'recovery':
          return `Choose ${durationMinutes} minutes of easy aerobic work, mobility, or technique practice.`;
        case 'steady':
          return `${durationMinutes} minutes of steady aerobic or moderate full-body work fits well today.`;
        case 'quality':
          return `${durationMinutes} minutes is enough for a key session today, provided the warmup still feels smooth.`;
      }
  }

  return `${durationMinutes} minutes of easy training fits today.`;
}

function buildHeadline(level: WorkoutLevel, sport: RecommendationSport): string {
  const sportLabel = sport === 'general' ? 'training' : sport;
  switch (level) {
    case 'rest':
      return `Recovery is the better call than pushing ${sportLabel} intensity today.`;
    case 'recovery':
      return `Keep ${sportLabel} light and restorative today.`;
    case 'steady':
      return `A controlled aerobic ${sportLabel} session fits today better than an all-out effort.`;
    case 'quality':
      return `Your signals support a stronger ${sportLabel} session today.`;
  }

  return `Use today's signals to keep ${sportLabel} appropriately scaled.`;
}

function summarizeRecentActivities(activities: unknown, limit: number): RecentActivitySummary[] {
  if (!Array.isArray(activities)) {
    return [];
  }

  return activities.slice(0, limit).map((activity) => {
    const activityRecord = asRecord(activity);
    const activityType = asRecord(activityRecord?.activityType ?? activityRecord?.activityTypeDTO ?? null);

    return {
      activityId: findNumber(activityRecord, ['activityId']).value,
      name: findString(activityRecord, ['activityName', 'activityTitle', 'activityDescription']),
      sport:
        findString(activityType, ['typeKey', 'activityTypeKey']) ??
        findString(activityRecord, ['activityType', 'activityTypeKey', 'typeKey']),
      date:
        findString(activityRecord, ['startTimeLocal', 'startTimeGMT', 'activityDate']) ??
        findString(activityRecord, ['beginTimestamp']),
      durationMinutes: toMinutes(
        findNumber(activityRecord, ['duration', 'durationInSeconds', 'movingDuration', 'elapsedDurationInSecs']),
      ),
      distanceKm: toKilometers(findNumber(activityRecord, ['distance', 'distanceInMeters', 'distanceKm'])),
      averageHeartRate: findNumber(activityRecord, ['averageHR', 'averageHeartRate']).value,
      aerobicTrainingEffect: findNumber(activityRecord, ['aerobicTrainingEffect', 'trainingEffect']).value,
    };
  });
}

export function buildDailyTrainingRecommendation(input: TrainingRecommendationInput): Record<string, unknown> {
  const snapshot = input.dailyHealthSnapshot;
  const summary = getNested(snapshot, 'summary');
  const heartRate = getNested(snapshot, 'heartRate');
  const stress = getNested(snapshot, 'stress');
  const bodyBattery = getNested(snapshot, 'bodyBattery');
  const sleep = getNested(snapshot, 'sleep');
  const hrv = getNested(snapshot, 'hrv');
  const intensityMinutes = getNested(snapshot, 'intensityMinutes');

  const readinessScoreMetric = findNumber(input.trainingReadiness, [
    'trainingReadinessScore',
    'readinessScore',
    'score',
  ]);
  const readinessLabel =
    findString(input.trainingReadiness, ['readinessLevel', 'trainingReadinessLevel', 'status']) ??
    bandFromScore(readinessScoreMetric.value ?? 50);

  const sleepScore = findNumber(sleep, ['sleepScore', 'overallSleepScore', 'score']).value;
  const sleepDurationHours = toHours(
    findNumber(sleep, ['sleepTimeSeconds', 'sleepDuration', 'sleepDurationSeconds', 'durationInSeconds']),
  );
  const bodyBatteryValue = findNumber(bodyBattery, [
    'endBodyBattery',
    'currentBodyBattery',
    'bodyBatteryChargedValue',
    'bodyBattery',
    'latestBodyBattery',
  ]).value;
  const hrvStatus =
    findString(hrv, ['status', 'hrvStatus', 'weeklyStatus']) ??
    findString(input.trainingReadiness, ['hrvStatus']);
  const stressAverage = findNumber(stress, [
    'averageStressLevel',
    'avgStressLevel',
    'stressScore',
    'overallStressLevel',
  ]).value;
  const restingHeartRate =
    findNumber(heartRate, ['restingHeartRate', 'allDayRestingHeartRate']).value ??
    findNumber(summary, ['restingHeartRate', 'allDayRestingHeartRate']).value;
  const stepCount =
    findNumber(summary, ['totalSteps', 'steps']).value ??
    findNumber(getNested(snapshot, 'steps'), ['totalSteps', 'steps']).value;
  const intensityMinutesTotal = findNumber(intensityMinutes, [
    'totalIntensityMinutes',
    'intensityMinutes',
    'weeklyTotal',
  ]).value;
  const trainingStatusLabel =
    findString(input.trainingStatus, ['trainingStatusFeedback', 'trainingStatus', 'overallTrainingStatus', 'status']) ??
    null;
  const currentTrainingLoad = findNumber(input.trainingStatus, [
    'currentTrainingLoad',
    'trainingLoad',
    'load',
  ]).value;
  const loadRatio = findNumber(input.trainingStatus, ['loadRatio', 'acuteChronicLoadRatio']).value;
  const vo2Max = findNumber(input.vo2Max, ['runningVO2Max', 'vo2Max', 'value']).value;

  const recentActivities = summarizeRecentActivities(input.recentActivities, input.recentActivityCount);
  const lastActivity = recentActivities[0] ?? null;

  let score = readinessScoreMetric.value ?? 50;
  const reasons: string[] = [];
  const cautionFlags: string[] = [];
  const missingSignals: string[] = [];
  let observedSignalCount = readinessScoreMetric.value != null ? 1 : 0;

  if (readinessScoreMetric.value != null) {
    reasons.push(`Garmin training readiness is ${Math.round(readinessScoreMetric.value)}/100.`);
  } else {
    missingSignals.push('training readiness');
  }

  if (sleepScore != null) {
    observedSignalCount += 1;
    if (sleepScore >= 85) {
      score += 10;
      reasons.push(`Sleep score is strong at ${Math.round(sleepScore)}.`);
    } else if (sleepScore >= 70) {
      score += 5;
      reasons.push(`Sleep score is solid at ${Math.round(sleepScore)}.`);
    } else if (sleepScore < 55) {
      score -= 10;
      cautionFlags.push(`Sleep score is low at ${Math.round(sleepScore)}.`);
    }
  } else {
    missingSignals.push('sleep score');
  }

  if (sleepDurationHours != null) {
    observedSignalCount += 1;
    if (sleepDurationHours >= 7) {
      score += 4;
      reasons.push(`Sleep duration is ${round(sleepDurationHours)} hours.`);
    } else if (sleepDurationHours < 6) {
      score -= 8;
      cautionFlags.push(`Sleep duration is short at ${round(sleepDurationHours)} hours.`);
    }
  } else {
    missingSignals.push('sleep duration');
  }

  if (bodyBatteryValue != null) {
    observedSignalCount += 1;
    if (bodyBatteryValue >= 75) {
      score += 6;
      reasons.push(`Body Battery looks high at ${Math.round(bodyBatteryValue)}.`);
    } else if (bodyBatteryValue < 40) {
      score -= 10;
      cautionFlags.push(`Body Battery is low at ${Math.round(bodyBatteryValue)}.`);
    }
  } else {
    missingSignals.push('body battery');
  }

  if (hrvStatus) {
    observedSignalCount += 1;
    if (containsAny(hrvStatus, ['balanced', 'normal'])) {
      score += 5;
      reasons.push(`HRV status is ${hrvStatus}.`);
    } else if (containsAny(hrvStatus, ['low', 'poor', 'unbalanced'])) {
      score -= 8;
      cautionFlags.push(`HRV status is ${hrvStatus}.`);
    }
  } else {
    missingSignals.push('HRV status');
  }

  if (stressAverage != null) {
    observedSignalCount += 1;
    if (stressAverage >= 60) {
      score -= 8;
      cautionFlags.push(`Average stress looks elevated at ${Math.round(stressAverage)}.`);
    } else if (stressAverage <= 25) {
      score += 2;
      reasons.push(`Stress is relatively low at ${Math.round(stressAverage)}.`);
    }
  } else {
    missingSignals.push('stress');
  }

  if (trainingStatusLabel) {
    observedSignalCount += 1;
    if (containsAny(trainingStatusLabel, ['productive', 'maintaining', 'peaking'])) {
      reasons.push(`Training status is ${trainingStatusLabel}.`);
    }
    if (containsAny(trainingStatusLabel, ['overreaching', 'recovery'])) {
      score -= 10;
      cautionFlags.push(`Training status suggests caution: ${trainingStatusLabel}.`);
    }
    if (containsAny(trainingStatusLabel, ['detraining', 'unproductive'])) {
      score -= 4;
      cautionFlags.push(`Training status is ${trainingStatusLabel}, so keep today purposeful but controlled.`);
    }
  } else {
    missingSignals.push('training status');
  }

  if (lastActivity?.aerobicTrainingEffect != null && lastActivity.aerobicTrainingEffect >= 3.5) {
    score -= 6;
    cautionFlags.push(
      `Your most recent activity carried a notable aerobic load (training effect ${round(lastActivity.aerobicTrainingEffect)}).`,
    );
  }

  if (lastActivity?.durationMinutes != null && lastActivity.durationMinutes >= 90) {
    score -= 4;
    cautionFlags.push(`Your last activity lasted ${Math.round(lastActivity.durationMinutes)} minutes.`);
  }

  score = clamp(Math.round(score), 0, 100);

  let workoutLevel = sessionLevelFromScore(score);
  if (containsAny(trainingStatusLabel, ['overreaching', 'recovery']) && workoutLevel !== 'rest') {
    workoutLevel = downgrade(workoutLevel);
  }
  if (containsAny(hrvStatus, ['low', 'poor', 'unbalanced']) && workoutLevel === 'quality') {
    workoutLevel = downgrade(workoutLevel);
  }
  if (cautionFlags.length >= 3 && workoutLevel !== 'rest') {
    workoutLevel = downgrade(workoutLevel);
  }

  const durationMinutes = pickDuration(workoutLevel, input.availableTimeMinutes);
  const confidence = confidenceFromSignalCount(observedSignalCount);
  const readinessBand = bandFromScore(score);

  const notes = [
    'Use this as training guidance, not medical advice.',
    'If today looks incomplete in Garmin, retry with yesterday to compare a full recovery day.',
  ];

  return {
    date: input.date,
    sport: input.sport,
    recommendation: {
      readinessScore: score,
      readinessBand,
      readinessLabel,
      workoutLevel,
      headline: buildHeadline(workoutLevel, input.sport),
      suggestedSession: buildSessionSuggestion(workoutLevel, input.sport, durationMinutes),
      confidence,
    },
    signals: {
      trainingReadiness: readinessScoreMetric.value,
      sleepScore,
      sleepDurationHours,
      bodyBattery: bodyBatteryValue,
      hrvStatus,
      stressAverage,
      restingHeartRate,
      steps: stepCount,
      intensityMinutes: intensityMinutesTotal,
      trainingStatus: trainingStatusLabel,
      currentTrainingLoad,
      loadRatio,
      vo2Max,
    },
    recentActivities,
    reasons,
    cautionFlags,
    missingSignals,
    notes,
  };
}
