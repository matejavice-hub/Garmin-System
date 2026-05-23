import { describe, expect, it } from 'vitest';
import { buildDailyTrainingRecommendation } from './training-insights';

describe('buildDailyTrainingRecommendation', () => {
  it('recommends rest when recovery signals are poor', () => {
    const result = buildDailyTrainingRecommendation({
      date: '2026-04-05',
      sport: 'running',
      availableTimeMinutes: 45,
      recentActivityCount: 3,
      dailyHealthSnapshot: {
        sleep: {
          sleepScore: 41,
          sleepTimeSeconds: 18000,
        },
        bodyBattery: {
          currentBodyBattery: 28,
        },
        hrv: {
          status: 'Low',
        },
        stress: {
          averageStressLevel: 67,
        },
        summary: {
          totalSteps: 3200,
        },
      },
      trainingReadiness: {
        trainingReadinessScore: 24,
        readinessLevel: 'Low',
      },
      trainingStatus: {
        trainingStatusFeedback: 'Recovery',
      },
      vo2Max: {
        runningVO2Max: 49,
      },
      recentActivities: [
        {
          activityId: 1,
          activityName: 'Long Run',
          startTimeLocal: '2026-04-04 07:00:00',
          duration: 7200,
          aerobicTrainingEffect: 4.1,
          activityType: { typeKey: 'running' },
        },
      ],
    });

    expect(result.recommendation).toMatchObject({
      workoutLevel: 'rest',
      confidence: 'high',
    });
    expect(result.cautionFlags).toContain('Body Battery is low at 28.');
  });

  it('recommends quality work when recovery signals are strong', () => {
    const result = buildDailyTrainingRecommendation({
      date: '2026-04-05',
      sport: 'cycling',
      availableTimeMinutes: 75,
      recentActivityCount: 3,
      dailyHealthSnapshot: {
        sleep: {
          sleepScore: 89,
          sleepTimeSeconds: 28800,
        },
        bodyBattery: {
          currentBodyBattery: 86,
        },
        hrv: {
          status: 'Balanced',
        },
        stress: {
          averageStressLevel: 19,
        },
        summary: {
          totalSteps: 5400,
          restingHeartRate: 47,
        },
      },
      trainingReadiness: {
        trainingReadinessScore: 82,
        readinessLevel: 'High',
      },
      trainingStatus: {
        trainingStatusFeedback: 'Productive',
        currentTrainingLoad: 712,
      },
      vo2Max: {
        runningVO2Max: 58,
      },
      recentActivities: [
        {
          activityId: 2,
          activityName: 'Easy Ride',
          startTimeLocal: '2026-04-04 08:00:00',
          duration: 2700,
          aerobicTrainingEffect: 1.8,
          activityType: { typeKey: 'cycling' },
        },
      ],
    });

    expect(result.recommendation).toMatchObject({
      workoutLevel: 'quality',
      confidence: 'high',
    });
    expect(result.recommendation).toHaveProperty('suggestedSession');
  });
});
