import { z } from 'zod';
import { dateString } from '../constants';

export const recommendationSportSchema = z.enum(['general', 'running', 'cycling', 'strength']);

export type GetDailyTrainingRecommendationDto = {
  date?: string;
  sport?: 'general' | 'running' | 'cycling' | 'strength';
  availableTimeMinutes?: number;
  recentActivityCount?: number;
};

export const getDailyTrainingRecommendationSchema = z.object({
  date: dateString
    .optional()
    .describe('Date in YYYY-MM-DD format. Defaults to today. If today is incomplete, try yesterday'),
  sport: recommendationSportSchema
    .default('general')
    .optional()
    .describe('Primary sport to tailor the session suggestion: general, running, cycling, or strength'),
  availableTimeMinutes: z
    .number()
    .int()
    .min(15)
    .max(240)
    .optional()
    .describe('Optional time available for today. Used to size the suggested session'),
  recentActivityCount: z
    .number()
    .int()
    .min(1)
    .max(5)
    .default(3)
    .optional()
    .describe('How many recent activities to summarize for context. Defaults to 3'),
});
