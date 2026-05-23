import { useEffect, useMemo, useState, type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Brain,
  CalendarDays,
  CheckCircle2,
  Clock,
  Database,
  Dumbbell,
  Flame,
  Footprints,
  Gauge,
  HeartPulse,
  Moon,
  Play,
  RefreshCcw,
  TrendingUp,
  Watch,
  Zap,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { RecommendationSport } from '../../src/analysis/training-insights';
import { appDataProvider } from './data/provider';
import type { ActivitySummary, AnalysisResult, DailyMetric, PromptResponse, PrototypeDataset } from './data/types';

type ViewKey = 'dashboard' | 'analysis' | 'trends' | 'activities' | 'explorer';
type Tone = 'good' | 'watch' | 'neutral';

const views: { key: ViewKey; label: string; icon: LucideIcon }[] = [
  { key: 'dashboard', label: 'Today', icon: Gauge },
  { key: 'analysis', label: 'Analysis', icon: Brain },
  { key: 'trends', label: 'Trends', icon: TrendingUp },
  { key: 'activities', label: 'Activities', icon: Activity },
  { key: 'explorer', label: 'Data', icon: Database },
];

const chartColors = {
  readiness: '#0f9f8f',
  sleep: '#5b68d8',
  stress: '#c85b36',
  bodyBattery: '#7a9939',
  activity: '#2f6f8f',
  endurance: '#8b6f2f',
};

function formatDate(value: string): string {
  return new Date(`${value}T00:00:00`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

function todayIso(): string {
  return new Date().toISOString().split('T')[0]!;
}

function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);

  if (hours === 0) return `${mins}m`;
  return `${hours}h ${mins}m`;
}

function toNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function toStringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

function getRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function MetricTile({
  icon: Icon,
  label,
  value,
  detail,
  tone = 'neutral',
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  detail: string;
  tone?: Tone;
}) {
  return (
    <article className={`metric-tile tone-${tone}`}>
      <div className="metric-icon">
        <Icon size={18} />
      </div>
      <div>
        <p>{label}</p>
        <strong>{value}</strong>
        <span>{detail}</span>
      </div>
    </article>
  );
}

function SectionHeader({ eyebrow, title, action }: { eyebrow: string; title: string; action?: ReactNode }) {
  return (
    <div className="section-header">
      <div>
        <span>{eyebrow}</span>
        <h2>{title}</h2>
      </div>
      {action}
    </div>
  );
}

function AnalysisControls({
  dataset,
  selectedDate,
  sport,
  availableTime,
  recentActivityCount,
  isRunning,
  onDateChange,
  onSportChange,
  onAvailableTimeChange,
  onRecentActivityCountChange,
  onRun,
}: {
  dataset: PrototypeDataset;
  selectedDate: string;
  sport: RecommendationSport;
  availableTime: number;
  recentActivityCount: number;
  isRunning: boolean;
  onDateChange: (value: string) => void;
  onSportChange: (value: RecommendationSport) => void;
  onAvailableTimeChange: (value: number) => void;
  onRecentActivityCountChange: (value: number) => void;
  onRun: () => void;
}) {
  return (
    <div className="control-strip">
      <label>
        <CalendarDays size={16} />
        <input
          type="date"
          min="2020-01-01"
          max={todayIso()}
          value={selectedDate}
          onChange={(event) => onDateChange(event.target.value)}
        />
      </label>
      <label>
        <Dumbbell size={16} />
        <select value={sport} onChange={(event) => onSportChange(event.target.value as RecommendationSport)}>
          <option value="running">Running</option>
          <option value="cycling">Cycling</option>
          <option value="strength">Strength</option>
          <option value="general">General</option>
        </select>
      </label>
      <label>
        <Clock size={16} />
        <input
          type="number"
          min={15}
          max={240}
          step={5}
          value={availableTime}
          onChange={(event) => onAvailableTimeChange(Number(event.target.value))}
        />
      </label>
      <label>
        <Activity size={16} />
        <input
          type="number"
          min={1}
          max={5}
          value={recentActivityCount}
          onChange={(event) => onRecentActivityCountChange(Number(event.target.value))}
        />
      </label>
      <button className="primary-action" type="button" onClick={onRun} disabled={isRunning}>
        {isRunning ? <RefreshCcw size={17} /> : <Play size={17} />}
        {isRunning ? 'Running' : 'Run'}
      </button>
    </div>
  );
}

function DateAvailabilityNotice({ dataset, selectedDate }: { dataset: PrototypeDataset; selectedDate: string }) {
  const hasData = dataset.daily.some((day) => day.date === selectedDate);

  if (hasData) {
    return (
      <div className="availability-bar available">
        <CheckCircle2 size={16} />
        Loaded fixture data is available for {selectedDate}.
      </div>
    );
  }

  return (
    <div className="availability-bar missing">
      <AlertTriangle size={16} />
      Fixture mode only has data from {dataset.dateRange.start} through {dataset.dateRange.end}. {selectedDate} needs
      the live Electron/MCP data bridge.
    </div>
  );
}

function RecommendationPanel({ result }: { result: AnalysisResult | null }) {
  if (!result) {
    return (
      <div className="empty-analysis">
        <Brain size={30} />
        <h3>Analysis ready</h3>
        <p>Select inputs and run the recommendation.</p>
      </div>
    );
  }

  const recommendation = getRecord(result.recommendation);
  const signals = getRecord(result.signals);
  const reasons = toStringList(result.reasons);
  const cautionFlags = toStringList(result.cautionFlags);
  const missingSignals = toStringList(result.missingSignals);
  const readinessScore = toNumber(recommendation.readinessScore);

  return (
    <div className="analysis-result">
      <div className="recommendation-band">
        <div className="score-ring">
          <strong>{readinessScore ?? '--'}</strong>
          <span>score</span>
        </div>
        <div>
          <span className="tag">{String(recommendation.confidence ?? 'medium')} confidence</span>
          <h3>{String(recommendation.headline ?? 'Training recommendation')}</h3>
          <p>{String(recommendation.suggestedSession ?? '')}</p>
        </div>
      </div>

      <div className="analysis-grid">
        <div>
          <h4>Signals</h4>
          <div className="signal-grid">
            {Object.entries(signals).map(([key, value]) => (
              <span key={key}>
                <small>{key.replace(/([A-Z])/g, ' $1')}</small>
                <strong>{String(value ?? 'missing')}</strong>
              </span>
            ))}
          </div>
        </div>
        <div>
          <h4>Reasons</h4>
          <ul className="evidence-list">
            {reasons.map((reason) => (
              <li key={reason}>
                <CheckCircle2 size={16} />
                {reason}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h4>Cautions</h4>
          <ul className="evidence-list">
            {[...cautionFlags, ...missingSignals.map((signal) => `Missing ${signal}.`)].map((flag) => (
              <li key={flag}>
                <AlertTriangle size={16} />
                {flag}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function PromptPanel({
  prompt,
  response,
  isAsking,
  onPromptChange,
  onAsk,
}: {
  prompt: string;
  response: PromptResponse | null;
  isAsking: boolean;
  onPromptChange: (value: string) => void;
  onAsk: () => void;
}) {
  return (
    <section className="tool-panel prompt-panel">
      <SectionHeader eyebrow="Prompt" title="Ask Your Garmin Data" />
      <div className="prompt-box">
        <textarea
          value={prompt}
          rows={4}
          onChange={(event) => onPromptChange(event.target.value)}
          placeholder="Ask about readiness, sleep, stress, activities, or a date like May 22."
        />
        <button className="primary-action" type="button" onClick={onAsk} disabled={isAsking || prompt.trim() === ''}>
          {isAsking ? <RefreshCcw size={17} /> : <Brain size={17} />}
          {isAsking ? 'Thinking' : 'Ask'}
        </button>
      </div>

      {response && (
        <div className="prompt-response">
          <div>
            <span className="tag">{response.confidence} confidence</span>
            <strong>{response.date}</strong>
          </div>
          <p>{response.answer}</p>
          <div className="response-meta">
            <span>Sources: {response.sources.join(', ')}</span>
            <span>Try: {response.followUps[0]}</span>
          </div>
        </div>
      )}
    </section>
  );
}

function DashboardView({
  dataset,
  selectedDay,
  analysisResult,
  selectedDate,
  onRunAnalysis,
  isRunning,
}: {
  dataset: PrototypeDataset;
  selectedDay: DailyMetric | null;
  analysisResult: AnalysisResult | null;
  selectedDate: string;
  onRunAnalysis: () => void;
  isRunning: boolean;
}) {
  const weekDistance = dataset.daily.reduce((sum, day) => sum + day.distanceKm, 0);
  const weekActivities = dataset.daily.reduce((sum, day) => sum + day.activities, 0);
  const displayDay = selectedDay ?? dataset.daily.at(-1)!;

  return (
    <div className="view-stack">
      <SectionHeader
        eyebrow={`${formatDate(dataset.dateRange.start)} - ${formatDate(dataset.dateRange.end)}`}
        title="Today Dashboard"
        action={
          <button className="secondary-action" type="button" onClick={onRunAnalysis} disabled={isRunning}>
            {isRunning ? <RefreshCcw size={17} /> : <Brain size={17} />}
            Analyze
          </button>
        }
      />
      <DateAvailabilityNotice dataset={dataset} selectedDate={selectedDate} />

      <div className="metric-grid">
        <MetricTile
          icon={Gauge}
          label="Readiness"
          value={selectedDay ? `${selectedDay.readiness}` : '--'}
          detail={selectedDay ? selectedDay.readinessLevel : 'no loaded data'}
          tone={selectedDay && selectedDay.readiness >= 75 ? 'good' : selectedDay && selectedDay.readiness < 55 ? 'watch' : 'neutral'}
        />
        <MetricTile
          icon={Moon}
          label="Sleep"
          value={selectedDay ? `${selectedDay.sleepScore}` : '--'}
          detail={selectedDay ? `${selectedDay.sleepHours}h` : 'no loaded data'}
          tone={selectedDay && selectedDay.sleepScore >= 85 ? 'good' : 'neutral'}
        />
        <MetricTile
          icon={Zap}
          label="Body Battery"
          value={selectedDay ? `${selectedDay.bodyBattery}` : '--'}
          detail="latest"
          tone={selectedDay && selectedDay.bodyBattery < 40 ? 'watch' : 'neutral'}
        />
        <MetricTile
          icon={HeartPulse}
          label="HRV"
          value={selectedDay ? `${selectedDay.hrv} ms` : '--'}
          detail={selectedDay ? selectedDay.hrvStatus : 'no loaded data'}
          tone="good"
        />
        <MetricTile
          icon={Flame}
          label="Stress"
          value={selectedDay ? `${selectedDay.stress}` : '--'}
          detail="daily average"
          tone={selectedDay && selectedDay.stress <= 25 ? 'good' : 'neutral'}
        />
        <MetricTile
          icon={Footprints}
          label="Steps"
          value={selectedDay ? selectedDay.steps.toLocaleString() : '--'}
          detail={selectedDay ? `${selectedDay.restingHeartRate} bpm RHR` : 'no loaded data'}
          tone="neutral"
        />
      </div>

      <div className="dashboard-layout">
        <section className="tool-panel">
          <SectionHeader eyebrow="Analysis" title="Daily Recommendation" />
          <RecommendationPanel result={analysisResult} />
        </section>

        <section className="tool-panel">
          <SectionHeader eyebrow="Load" title="Week Profile" />
          <div className="week-summary">
            <div>
              <strong>{weekDistance.toFixed(1)} km</strong>
              <span>distance</span>
            </div>
            <div>
              <strong>{weekActivities}</strong>
              <span>sessions</span>
            </div>
            <div>
              <strong>{displayDay.endurance}</strong>
              <span>endurance</span>
            </div>
          </div>
          <div className="chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dataset.daily}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" tickFormatter={formatDate} tickLine={false} axisLine={false} />
                <YAxis tickLine={false} axisLine={false} width={34} />
                <ChartTooltip labelFormatter={(label) => formatDate(String(label))} />
                <Area
                  type="monotone"
                  dataKey="readiness"
                  stroke={chartColors.readiness}
                  fill={chartColors.readiness}
                  fillOpacity={0.16}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      <div className="insight-row">
        {dataset.insights.map((insight) => (
          <article key={insight.label} className={`insight-card tone-${insight.tone}`}>
            <span>{insight.label}</span>
            <strong>{insight.value}</strong>
          </article>
        ))}
      </div>
    </div>
  );
}

function AnalysisView({
  dataset,
  selectedDate,
  sport,
  availableTime,
  recentActivityCount,
  analysisResult,
  prompt,
  promptResponse,
  isRunning,
  isAsking,
  onDateChange,
  onSportChange,
  onAvailableTimeChange,
  onRecentActivityCountChange,
  onPromptChange,
  onAskPrompt,
  onRunAnalysis,
}: {
  dataset: PrototypeDataset;
  selectedDate: string;
  sport: RecommendationSport;
  availableTime: number;
  recentActivityCount: number;
  analysisResult: AnalysisResult | null;
  prompt: string;
  promptResponse: PromptResponse | null;
  isRunning: boolean;
  isAsking: boolean;
  onDateChange: (value: string) => void;
  onSportChange: (value: RecommendationSport) => void;
  onAvailableTimeChange: (value: number) => void;
  onRecentActivityCountChange: (value: number) => void;
  onPromptChange: (value: string) => void;
  onAskPrompt: () => void;
  onRunAnalysis: () => void;
}) {
  return (
    <div className="view-stack">
      <SectionHeader eyebrow="Runner" title="Training Analysis" />
      <AnalysisControls
        dataset={dataset}
        selectedDate={selectedDate}
        sport={sport}
        availableTime={availableTime}
        recentActivityCount={recentActivityCount}
        isRunning={isRunning}
        onDateChange={onDateChange}
        onSportChange={onSportChange}
        onAvailableTimeChange={onAvailableTimeChange}
        onRecentActivityCountChange={onRecentActivityCountChange}
        onRun={onRunAnalysis}
      />
      <DateAvailabilityNotice dataset={dataset} selectedDate={selectedDate} />
      <PromptPanel
        prompt={prompt}
        response={promptResponse}
        isAsking={isAsking}
        onPromptChange={onPromptChange}
        onAsk={onAskPrompt}
      />
      <section className="tool-panel">
        <RecommendationPanel result={analysisResult} />
      </section>
    </div>
  );
}

function TrendsView({ dataset }: { dataset: PrototypeDataset }) {
  return (
    <div className="view-stack">
      <SectionHeader eyebrow="Signals" title="Trends" />

      <div className="two-column">
        <section className="tool-panel">
          <SectionHeader eyebrow="Recovery" title="Readiness, Sleep, HRV" />
          <div className="chart-box tall">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={dataset.daily}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" tickFormatter={formatDate} tickLine={false} axisLine={false} />
                <YAxis tickLine={false} axisLine={false} width={34} />
                <ChartTooltip labelFormatter={(label) => formatDate(String(label))} />
                <Line type="monotone" dataKey="readiness" stroke={chartColors.readiness} strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="sleepScore" stroke={chartColors.sleep} strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="hrv" stroke={chartColors.bodyBattery} strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="tool-panel">
          <SectionHeader eyebrow="Strain" title="Stress and Body Battery" />
          <div className="chart-box tall">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={dataset.daily}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" tickFormatter={formatDate} tickLine={false} axisLine={false} />
                <YAxis tickLine={false} axisLine={false} width={34} />
                <ChartTooltip labelFormatter={(label) => formatDate(String(label))} />
                <Line type="monotone" dataKey="bodyBattery" stroke={chartColors.bodyBattery} strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="stress" stroke={chartColors.stress} strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      <section className="tool-panel">
        <SectionHeader eyebrow="Training" title="Activity Load and Endurance" />
        <div className="chart-box tall">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={dataset.daily}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="date" tickFormatter={formatDate} tickLine={false} axisLine={false} />
              <YAxis yAxisId="left" tickLine={false} axisLine={false} width={34} />
              <YAxis yAxisId="right" orientation="right" tickLine={false} axisLine={false} width={44} />
              <ChartTooltip labelFormatter={(label) => formatDate(String(label))} />
              <Bar yAxisId="left" dataKey="distanceKm" fill={chartColors.activity} radius={[4, 4, 0, 0]} />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="endurance"
                stroke={chartColors.endurance}
                strokeWidth={2}
                dot={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}

function ActivitiesView({ activities }: { activities: ActivitySummary[] }) {
  const [selectedId, setSelectedId] = useState(activities[0]?.id ?? 0);
  const selectedActivity = activities.find((activity) => activity.id === selectedId) ?? activities[0];

  return (
    <div className="view-stack">
      <SectionHeader eyebrow="Log" title="Activities" />
      <div className="activity-layout">
        <section className="activity-list" aria-label="Activities">
          {activities.map((activity) => (
            <button
              className={activity.id === selectedActivity?.id ? 'activity-row active' : 'activity-row'}
              key={activity.id}
              type="button"
              onClick={() => setSelectedId(activity.id)}
            >
              <span>
                <strong>{activity.name}</strong>
                <small>
                  {formatDate(activity.date)} / {activity.sport}
                </small>
              </span>
              <span>{activity.distanceKm.toFixed(1)} km</span>
            </button>
          ))}
        </section>

        {selectedActivity && (
          <section className="tool-panel activity-detail">
            <SectionHeader eyebrow={selectedActivity.sport} title={selectedActivity.name} />
            <div className="detail-grid">
              <MetricTile
                icon={Activity}
                label="Distance"
                value={`${selectedActivity.distanceKm.toFixed(2)} km`}
                detail={formatMinutes(selectedActivity.durationMinutes)}
              />
              <MetricTile
                icon={HeartPulse}
                label="Heart Rate"
                value={`${selectedActivity.averageHeartRate} bpm`}
                detail={`${selectedActivity.maxHeartRate} max`}
              />
              <MetricTile
                icon={Gauge}
                label="Training Effect"
                value={selectedActivity.aerobicTrainingEffect.toFixed(1)}
                detail={`${selectedActivity.calories} kcal`}
              />
              <MetricTile
                icon={TrendingUp}
                label="Elevation"
                value={`${selectedActivity.elevationGainMeters} m`}
                detail={formatDate(selectedActivity.date)}
              />
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

function ExplorerView({ dataset }: { dataset: PrototypeDataset }) {
  const sampleNames = Object.keys(dataset.rawSamples);
  const [sampleName, setSampleName] = useState(sampleNames[0] ?? '');
  const selectedSample = sampleName ? dataset.rawSamples[sampleName] : dataset;

  return (
    <div className="view-stack">
      <SectionHeader eyebrow="Fixture" title="Data Explorer" />
      <div className="control-strip compact">
        <label>
          <Database size={16} />
          <select value={sampleName} onChange={(event) => setSampleName(event.target.value)}>
            {sampleNames.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <pre className="json-view">{JSON.stringify(selectedSample, null, 2)}</pre>
    </div>
  );
}

export default function App() {
  const [dataset, setDataset] = useState<PrototypeDataset | null>(null);
  const [activeView, setActiveView] = useState<ViewKey>('dashboard');
  const [selectedDate, setSelectedDate] = useState('');
  const [sport, setSport] = useState<RecommendationSport>('running');
  const [availableTime, setAvailableTime] = useState(60);
  const [recentActivityCount, setRecentActivityCount] = useState(3);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [prompt, setPrompt] = useState('Should I run on this date?');
  const [promptResponse, setPromptResponse] = useState<PromptResponse | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [isAsking, setIsAsking] = useState(false);

  useEffect(() => {
    let isMounted = true;

    appDataProvider.getDataset().then((nextDataset) => {
      if (!isMounted) return;
      setDataset(nextDataset);
      setSelectedDate(nextDataset.dateRange.end);
    });

    return () => {
      isMounted = false;
    };
  }, []);

  const selectedDay = useMemo(() => {
    if (!dataset) return null;
    return dataset.daily.find((day) => day.date === selectedDate) ?? null;
  }, [dataset, selectedDate]);

  async function runAnalysis(nextView?: ViewKey) {
    if (!dataset || !selectedDate) return;

    setIsRunning(true);
    if (nextView) setActiveView(nextView);

    try {
      const result = await appDataProvider.runDailyTrainingRecommendation({
        date: selectedDate,
        sport,
        availableTimeMinutes: availableTime,
        recentActivityCount,
      });
      setAnalysisResult(result);
    } finally {
      setIsRunning(false);
    }
  }

  async function askPrompt() {
    if (!selectedDate || prompt.trim() === '') return;

    setIsAsking(true);
    setActiveView('analysis');

    try {
      const response = await appDataProvider.askQuestion({
        prompt,
        selectedDate,
      });
      setPromptResponse(response);
    } finally {
      setIsAsking(false);
    }
  }

  if (!dataset) {
    return (
      <main className="loading-screen">
        <Watch size={34} />
        <p>Loading health data</p>
      </main>
    );
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <Watch size={28} />
          <div>
            <strong>Garmin Health</strong>
            <span>{appDataProvider.mode === 'fixture' ? 'Fixture mode' : 'Desktop mode'}</span>
          </div>
        </div>

        <nav>
          {views.map(({ key, label, icon: Icon }) => (
            <button
              className={activeView === key ? 'nav-button active' : 'nav-button'}
              key={key}
              type="button"
              onClick={() => setActiveView(key)}
            >
              <Icon size={18} />
              {label}
            </button>
          ))}
        </nav>
      </aside>

      <main className="workspace">
        <header className="topbar">
          <div>
            <span>Desktop Prototype</span>
            <h1>Health Intelligence</h1>
          </div>
          <AnalysisControls
            dataset={dataset}
            selectedDate={selectedDate}
            sport={sport}
            availableTime={availableTime}
            recentActivityCount={recentActivityCount}
            isRunning={isRunning}
            onDateChange={setSelectedDate}
            onSportChange={setSport}
            onAvailableTimeChange={setAvailableTime}
            onRecentActivityCountChange={setRecentActivityCount}
            onRun={() => runAnalysis('analysis')}
          />
        </header>

        {activeView === 'dashboard' && (
          <DashboardView
            dataset={dataset}
            selectedDay={selectedDay}
            selectedDate={selectedDate}
            analysisResult={analysisResult}
            isRunning={isRunning}
            onRunAnalysis={() => runAnalysis('analysis')}
          />
        )}
        {activeView === 'analysis' && (
          <AnalysisView
            dataset={dataset}
            selectedDate={selectedDate}
            sport={sport}
            availableTime={availableTime}
            recentActivityCount={recentActivityCount}
            analysisResult={analysisResult}
            prompt={prompt}
            promptResponse={promptResponse}
            isRunning={isRunning}
            isAsking={isAsking}
            onDateChange={setSelectedDate}
            onSportChange={setSport}
            onAvailableTimeChange={setAvailableTime}
            onRecentActivityCountChange={setRecentActivityCount}
            onPromptChange={setPrompt}
            onAskPrompt={askPrompt}
            onRunAnalysis={() => runAnalysis()}
          />
        )}
        {activeView === 'trends' && <TrendsView dataset={dataset} />}
        {activeView === 'activities' && <ActivitiesView activities={dataset.activities} />}
        {activeView === 'explorer' && <ExplorerView dataset={dataset} />}
      </main>
    </div>
  );
}
