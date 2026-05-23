# Project Vision

## Ultimate Goal

Build a desktop health intelligence app that helps a Garmin watch user understand their health, recovery, training, sleep, activity, and device data in one place.

The app should collect the data already exposed through this Garmin MCP project, normalize it into useful health and training concepts, run detailed analysis, and provide clear feedback that helps the user make better daily and long-term decisions.

This is not meant to be only a raw Garmin data browser. The end product should feel like a personal health and training analyst that can explain what changed, why it matters, and what the user may want to do next.

## Current Foundation

This repository currently contains a TypeScript Garmin Connect MCP server. It exposes tools for Garmin data such as:

- Activities, activity details, splits, heart rate zones, weather, gear, and power zones
- Daily health summaries, steps, heart rate, stress, Body Battery, respiration, SpO2, floors, hydration, and wellness events
- Sleep data and raw sleep metrics
- Body composition, weight, weigh-ins, and blood pressure
- Performance and training data, including VO2 max, training readiness, training status, HRV, endurance score, hill score, race predictions, fitness age, personal records, lactate threshold, and cycling FTP
- Trends and range-based data for sleep, HRV, stress, SpO2, respiration, training readiness, VO2 max, steps, and intensity minutes
- Profile, devices, goals, badges, workouts, gear, training plans, wellness, challenges, and selected write operations

The existing MCP/data layer should remain valuable. The app should build on it rather than replacing it.

## Product Direction

The app should eventually become a desktop application with:

- A local-first UI for reviewing health and training data
- Secure Garmin authentication and token handling outside the renderer/UI
- Local caching so repeated analysis does not require refetching everything from Garmin
- Clear visual dashboards for daily state and long-term trends
- Analysis workflows that explain conclusions with supporting signals
- A data explorer for inspecting raw and normalized data during development

Electron is a natural fit because the project already uses Node.js and TypeScript, and MCP stdio/server workflows fit well in an Electron main process. A web prototype using React, Vite, and TypeScript is a good first step as long as the structure keeps the future desktop shell in mind.

## Near-Term Implementation Goal

The first major milestone is a prototype UI that can actually run analysis.

The prototype should include:

- A Today Dashboard with readiness, sleep, Body Battery, HRV, stress, resting heart rate, steps, and recent activities
- An Analysis Runner where the user can select a date or date range, choose an analysis type, and run the analysis
- Trend views for sleep, HRV, stress, training readiness, activity load, VO2 max, and endurance metrics
- Activity views for recent activities and detailed activity breakdowns
- Fixture mode using the existing JSON reports so the UI can be built and tested without live Garmin access
- A future live mode that calls the existing Garmin client or MCP tools

## Analysis Direction

Analysis should be evidence-based and explainable. Prefer deterministic, testable analysis modules first, then optionally add AI-generated summaries later.

Good analysis output should include:

- A headline recommendation or conclusion
- The confidence level
- The signals used
- Positive indicators
- Caution flags
- Missing or stale data
- Plain-English reasoning
- Suggested next action

The existing `buildDailyTrainingRecommendation` function is a useful starting point. Future analysis modules should follow the same spirit: structured input, structured output, clear reasoning, and tests.

## Target Architecture

The intended architecture is:

```text
Garmin Connect / MCP tools
        -> raw data fetch layer
        -> local raw result cache
        -> normalization layer
        -> derived metrics
        -> analysis modules
        -> desktop UI
```

Important boundaries:

- The UI should not know Garmin endpoint details.
- The renderer should not directly handle Garmin credentials or tokens.
- Analysis modules should avoid depending on UI code.
- Data normalization should be reusable across dashboard, trends, and analysis views.
- Write operations should be treated carefully and hidden from the prototype unless explicitly needed.

## Suggested Data Models

Useful normalized concepts include:

- `DailyHealthSnapshot`
- `SleepNight`
- `ActivitySummary`
- `ActivityDetail`
- `TrainingMetricSnapshot`
- `BodyMetric`
- `DeviceSummary`
- `GearSummary`
- `GoalSummary`
- `RawMcpResult`
- `AnalysisResult`

These models do not need to be perfect at first. Start with the fields required by the prototype, then expand as the UI and analysis grow.

## Roadmap

1. Inventory the current MCP tools and update docs if the tool count or categories drift.
2. Add a prototype React/Vite UI in fixture mode.
3. Build dashboard, analysis runner, trends, activities, and data explorer views.
4. Wire the existing daily training recommendation into the UI.
5. Add a local service layer that can fetch live Garmin data through the existing client/MCP layer.
6. Add local caching, likely SQLite for the desktop app.
7. Wrap the app in Electron and move auth-sensitive work into the main process.
8. Expand analysis modules for recovery, sleep quality, stress load, training load, endurance trends, activity review, and long-term health changes.
9. Add optional AI summarization after the deterministic analysis layer is trustworthy.

## Guidance For Future Agents

When working on this project, optimize for the long-term desktop health-analysis app, not just isolated MCP tool additions.

Before implementing a feature, consider:

- Does this help the user understand their health or training data?
- Does it preserve a clean boundary between data fetching, normalization, analysis, and UI?
- Can it work in fixture mode before requiring live Garmin credentials?
- Will it still make sense inside a desktop app?
- Is the analysis explainable and testable?

Keep the first prototype focused and useful. A polished dashboard that can run one or two meaningful analyses is more valuable than a broad UI that only displays raw JSON.
