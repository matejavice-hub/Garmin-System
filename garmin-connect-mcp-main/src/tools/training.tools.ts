import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { GarminClient } from '../client';
import {
  getDailyTrainingRecommendationSchema,
  getTrainingPlanSchema,
  getScheduledWorkoutSchema,
} from '../dtos';
import { buildDailyTrainingRecommendation } from '../analysis/training-insights';

function todayString(): string {
  return new Date().toISOString().split('T')[0]!;
}

export function registerTrainingTools(server: McpServer, client: GarminClient): void {
  server.registerTool(
    'get_daily_training_recommendation',
    {
      description:
        'Coach-style daily workout recommendation based on training readiness, sleep, body battery, HRV, stress, training status, and recent activities. Returns a suggested session and the reasons behind it',
      inputSchema: getDailyTrainingRecommendationSchema.shape,
    },
    async ({ date, sport, availableTimeMinutes, recentActivityCount }) => {
      const resolvedDate = date ?? todayString();
      const resolvedRecentActivityCount = recentActivityCount ?? 3;

      const [dailyHealthSnapshot, trainingReadiness, trainingStatus, vo2Max, recentActivities] = await Promise.all([
        client.getDailyHealthSnapshot(resolvedDate).catch(() => null),
        client.getTrainingReadiness(resolvedDate).catch(() => null),
        client.getTrainingStatus(resolvedDate).catch(() => null),
        client.getVO2Max(resolvedDate).catch(() => null),
        client.getActivities(0, resolvedRecentActivityCount).catch(() => []),
      ]);

      const data = buildDailyTrainingRecommendation({
        date: resolvedDate,
        sport: sport ?? 'general',
        availableTimeMinutes,
        dailyHealthSnapshot,
        trainingReadiness,
        trainingStatus,
        vo2Max,
        recentActivities,
        recentActivityCount: resolvedRecentActivityCount,
      });

      return {
        content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }],
      };
    },
  );

  server.registerTool(
    'get_training_plans',
    {
      description: 'Get all training plans from Garmin Coach or custom plans',
    },
    async () => {
      const data = await client.getTrainingPlans();
      return {
        content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }],
      };
    },
  );

  server.registerTool(
    'get_training_plan_by_id',
    {
      description: 'Get a specific training plan by ID with full schedule and workout details',
      inputSchema: getTrainingPlanSchema.shape,
    },
    async ({ planId }) => {
      const data = await client.getTrainingPlan(planId);
      return {
        content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }],
      };
    },
  );

  server.registerTool(
    'get_adaptive_training_plan_by_id',
    {
      description: 'Get an adaptive (Garmin Coach) training plan by ID',
      inputSchema: getTrainingPlanSchema.shape,
    },
    async ({ planId }) => {
      const data = await client.getAdaptiveTrainingPlan(planId);
      return {
        content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }],
      };
    },
  );

  server.registerTool(
    'get_scheduled_workout_by_id',
    {
      description: 'Get a specific scheduled workout by ID from a training plan',
      inputSchema: getScheduledWorkoutSchema.shape,
    },
    async ({ workoutId }) => {
      const data = await client.getScheduledWorkout(workoutId);
      return {
        content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }],
      };
    },
  );
}
