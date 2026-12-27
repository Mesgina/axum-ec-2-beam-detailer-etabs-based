import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LogOut, Printer, RefreshCw, Shield } from 'lucide-react';
import { User, onAuthStateChanged, signOut } from 'firebase/auth';
import {
  DEFAULT_CSV_DATA,
  DEFAULT_DESIGN_PARAMS,
  DEFAULT_TITLE_BLOCK,
} from './data/defaultData';
import { parseDxfPlans } from './lib/dxfParser';
import { buildKeyPlanData, groupSimilarRuns } from './lib/beamGrouper';
import {
  BAR_DIAMETERS,
  buildAndDetailStory,
  exportSchedulesToCsv,
  getRunOverrideId,
  parseBeamTable,
  stationsToCsv,
} from './lib/ec2Engine';
import {
  BarDiaPreference,
  BeamStation,
  DesignParams,
  DxfParseReport,
  LayerAdjustMode,
  RunBarOverrides,
  SideBarMode,
  TitleBlockData,
} from './types/beam';
import { BeamGroup } from './lib/beamGrouper';
import { BeamInputsView } from './components/BeamInputsView';
import { DataImportView } from './components/DataImportView';
import { DrawingSheets } from './components/DrawingSheets';
import { AllDrawingsWindow } from './components/AllDrawingsWindow';
import { TitleBlockView } from './components/TitleBlockView';
import { UserManualView } from './components/UserManualView';
import { AuthGate } from './components/AuthGate';
import { AdminPanel } from './components/AdminPanel';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  AppConfig,
  DEFAULT_APP_CONFIG,
  UserProfile,
  auth,
  ensureUserProfile,
  fetchAppConfig,
} from './lib/firebase';

type AppTab = 'drawings' | 'all-window' | 'inputs' | 'import' | 'title' | 'manual' | 'admin';

export default function App() {
  const initialParsed = useMemo(() => parseBeamTable(DEFAULT_CSV_DATA), []);

  const [tab, setTab] = useState<AppTab>('drawings');
  const [rawCsv, setRawCsv] = useState<string>(DEFAULT_CSV_DATA);
  const [stations, setStations] = useState<BeamStation[]>(initialParsed.stations);
  const [stories, setStories] = useState<string[]>(initialParsed.stories);
  const [selectedStory, setSelectedStory] = useState<string>(initialParsed.stories[0] || 'DXF');
  const [hasPlanColWidths, setHasPlanColWidths] = useState<boolean>(initialParsed.hasColumnWidths);
  const [params, setParams] = useState<DesignParams>(DEFAULT_DESIGN_PARAMS);
  const [titleBlock, setTitleBlock] = useState<TitleBlockData>(DEFAULT_TITLE_BLOCK);
  const [selectedKey, setSelectedKey] = useState<string | 'all' | 'key-plan'>('all');
  const [groupSimilar, setGroupSimilar] = useState<boolean>(true);
  const [compactMode, setCompactMode] = useState<boolean>(true);
  const [dxfReport, setDxfReport] = useState<DxfParseReport | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState<number>(0);
  const [refreshState, setRefreshState] = useState<'idle' | 'spinning' | 'done'>('idle');
  const refreshTimerRef = useRef<number | null>(null);
  const [runOverrides, setRunOverrides] = useState<Record<string, RunBarOverrides>>({});

  // Auth & Admin Access State
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [appConfig, setAppConfig] = useState<AppConfig>(DEFAULT_APP_CONFIG);

  const syncUserProfile = useCallback(async (user: User | null) => {
    if (!user) {
      setUserProfile(null);
      setIsAdmin(false);
      return;
    }
    try {
      const { profile, isAdmin: adminFlag } = await ensureUserProfile(user);
      setUserProfile(profile);
      setIsAdmin(adminFlag);
      if (!adminFlag) {
        setTab((prev) => (prev === 'admin' ? 'drawings' : prev));
      }
    } catch (err) {
      console.error('Failed to synchronize user profile:', err);
      setUserProfile(null);
      setIsAdmin(false);
    }
  }, []);

  useEffect(() => {
    void fetchAppConfig().then(setAppConfig);
    const unsub = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      await syncUserProfile(user);
      setAuthReady(true);
    });
    return unsub;
  }, [syncUserProfile]);

  const { runs, failed } = useMemo(() => {
    void refreshTick;
    return buildAndDetailStory(stations, selectedStory, params, runOverrides);
  }, [stations, selectedStory, params, runOverrides, refreshTick]);

  const groups = useMemo(() => {
    void refreshTick;
    return groupSimilarRuns(runs, groupSimilar);
  }, [runs, groupSimilar, refreshTick]);

  const keyPlan = useMemo(() => {
    void refreshTick;
    return buildKeyPlanData(groups, failed, dxfReport?.preview);
  }, [groups, failed, dxfReport, refreshTick]);

  // Quick live check of selected key validity when story/data/grouping changes
  const effectiveSelectedKey = useMemo(() => {
    if (selectedKey === 'all' || selectedKey === 'key-plan') return selectedKey;
    const existsInGroups = groups.some((g) => g.key === selectedKey);
    const existsInFailed = failed.some((f) => `os-${f.axis}-${f.spanId}` === selectedKey);
    return existsInGroups || existsInFailed ? selectedKey : 'all';
  }, [selectedKey, groups, failed]);

  const updateParams = (patch: Partial<DesignParams>) => {
    setParams((prev) => ({ ...prev, ...patch }));
  };

  const applyCsvText = (text: string) => {
    const parsed = parseBeamTable(text);
    if (!parsed.stations.length) {
      setParseError(
        'No valid beam rows found. Make sure the header includes Label and Location columns along with As Top / As Bottom / VRebar.'
      );
      return;
    }
    setParseError(null);
    setStations(parsed.stations);
    setStories(parsed.stories);
    setHasPlanColWidths(parsed.hasColumnWidths);
    if (!parsed.stories.includes(selectedStory)) {
      setSelectedStory(parsed.stories[0]);
    }
    setSelectedKey('all');
  };

  const handleUploadDxfFiles = async (fileList: FileList) => {
    const files = await Promise.all(
      Array.from(fileList).map(async (f) => ({ name: f.name, text: await f.text() }))
    );
    const report = parseDxfPlans(files);
    setDxfReport(report);
    if (report.spansCount > 0 && report.csv) {
      setRawCsv(report.csv);
      applyCsvText(report.csv);
      if (report.columns.length > 0) {
        updateParams({ usePlanColumns: true });
      }
    }
  };

  const handleUploadTextFile = async (file: File) => {
    const text = await file.text();
    setRawCsv(text);
    applyCsvText(text);
  };

  const handleUpdateStation = (id: string, patch: Partial<BeamStation>) => {
    setStations((prev) => {
      const next = prev.map((s) => (s.id === id ? { ...s, ...patch } : s));
      setRawCsv(stationsToCsv(next));
      return next;
    });
  };

  const handleAddSpan = (
    axis: string,
    label: string,
    b: number,
    h: number,
    lengthCc: number,
    colI: number,
    colJ: number
  ) => {
    const ts = Date.now();
    const added: BeamStation[] = (['End-I', 'Middle', 'End-J'] as const).map((loc, i) => ({
      id: `st-${ts}-${i}`,
      story: selectedStory,
      axis,
      label,
      location: loc,
      asTop: i === 1 ? 500 : 900,
      asBot: i === 1 ? 850 : 450,
      vRebar: 300,
      atS: 0,
      al: 0,
      lengthCc,
      depth: h,
      width: b,
      isOS: false,
      hasV: true,
      colWidthI: colI,
      colWidthJ: colJ,
      colSizeI: `${colI}×${colI}`,
      colSizeJ: `${colJ}×${colJ}`,
      colSource: 'manual',
    }));
    setStations((prev) => {
      const next = [...prev, ...added];
      setRawCsv(stationsToCsv(next));
      return next;
    });
  };

  const handleDeleteSpan = (axis: string, label: string) => {
    setStations((prev) => {
      const next = prev.filter(
        (s) => !(s.story === selectedStory && s.axis === axis && s.label === label)
      );
      setRawCsv(stationsToCsv(next));
      return next;
    });
  };

  const handleResetDefault = () => {
    const parsed = parseBeamTable(DEFAULT_CSV_DATA);
    setRawCsv(DEFAULT_CSV_DATA);
    setStations(parsed.stations);
    setStories(parsed.stories);
    setSelectedStory(parsed.stories[0] || 'DXF');
    setHasPlanColWidths(parsed.hasColumnWidths);
    setDxfReport(null);
    setParseError(null);
    setRunOverrides({});
    setSelectedKey('all');
  };

  const handleUpdateGroupOverride = (
    group: BeamGroup,
    updater: (prev: RunBarOverrides | undefined) => RunBarOverrides | undefined
  ) => {
    setRunOverrides((prev) => {
      const next = { ...prev };
      for (const member of group.members) {
        const id = getRunOverrideId(member.story, member.axis, member.spans.map((s) => s.id));
        const updated = updater(next[id]);
        if (updated) next[id] = updated;
        else delete next[id];
      }
      return next;
    });
  };

  const handleResetGroupOverride = (group: BeamGroup) => {
    setRunOverrides((prev) => {
      const next = { ...prev };
      for (const member of group.members) {
        const id = getRunOverrideId(member.story, member.axis, member.spans.map((s) => s.id));
        delete next[id];
      }
      return next;
    });
  };

  const handleResetAllOverrides = () => setRunOverrides({});

  const handleRefresh = () => {
    if (refreshTimerRef.current) {
      window.clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = null;
    }
    setRefreshState('spinning');

    // Re-parse rawCsv if the user edited it in Data Import; otherwise recalculate in-memory work intact.
    if (tab === 'import' || rawCsv.trim() !== stationsToCsv(stations).trim()) {
      const parsed = parseBeamTable(rawCsv);
      if (parsed.stations.length > 0) {
        setParseError(null);
        setStations(parsed.stations);
        setStories(parsed.stories);
        setHasPlanColWidths(parsed.hasColumnWidths);
        if (!parsed.stories.includes(selectedStory)) {
          setSelectedStory(parsed.stories[0]);
        }
      } else {
        setParseError(
          'No valid beam rows found. Make sure the header includes Label and Location columns along with As Top / As Bottom / VRebar.'
        );
      }
    } else {
      setParseError(null);
      setStations((prev) => [...prev]);
    }

    setRefreshTick((t) => t + 1);
    refreshTimerRef.current = window.setTimeout(() => {
      setRefreshState('done');
      refreshTimerRef.current = window.setTimeout(() => {
        setRefreshState('idle');
        refreshTimerRef.current = null;
      }, 900);
    }, 350);
  };

  const handleExportCsv = () => {
    const csv = exportSchedulesToCsv(runs, failed, titleBlock);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${titleBlock.drawingNumber}-schedules.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const navItems: { id: AppTab; label: string }[] = [
    { id: 'drawings', label: 'Drawings' },
    { id: 'all-window', label: 'All Drawings' },
    { id: 'inputs', label: 'Beam Inputs' },
    { id: 'import', label: 'Data Import' },
    { id: 'title', label: 'Title Block' },
    { id: 'manual', label: 'Manual' },
    ...(isAdmin ? [{ id: 'admin' as AppTab, label: 'Admin' }] : []),
  ];

  const hasAccess = Boolean(
    currentUser && (isAdmin || userProfile?.status === 'approved')
  );

  if (!authReady || !hasAccess) {
    return (
      <ErrorBoundary>
        <AuthGate
          user={currentUser}
          profile={userProfile}
          appConfig={appConfig}
          loading={!authReady}
          onRefreshStatus={() => syncUserProfile(currentUser)}
        />
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
    <div className="min-h-screen flex flex-col bg-[#eaf0f6] text-[#0b192c]">
      {/* Top Bar — strictly 3 zones separated by gap-8 */}
      <header className="no-print bg-[#0a192f] border-b border-[#1c3557] px-4 lg:px-6 py-3 flex items-center justify-between gap-4 lg:gap-6 shadow-sm overflow-x-auto">
        <div className="flex flex-col leading-tight shrink-0">
          <span className="font-display text-sm lg:text-base font-bold tracking-tight text-white whitespace-nowrap">
            AXUM EC2 Beam Detailer(ETABS IMPORTED)
          </span>
          <span className="text-[10px] lg:text-[10.5px] font-medium text-[#93b4d8] whitespace-nowrap">
            Eng. Mesgina Gebreegziabiher Haftu · Lecturer, Mekelle University
          </span>
        </div>

        <nav className="flex items-center gap-3.5 lg:gap-5 text-xs lg:text-sm font-medium text-[#b4c8e0]">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`py-1 whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                tab === item.id
                  ? 'border-[#38bdf8] text-white'
                  : 'border-transparent hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleRefresh}
            title="Recalculate existing beams, drawings, key plan, and schedules without resetting your edits"
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
              refreshState === 'done'
                ? 'border-emerald-400 bg-emerald-950/60 text-emerald-200'
                : 'border-[#2c4a75] bg-[#0f2544] text-[#e2ebf5] hover:bg-[#16335c] hover:text-white'
            }`}
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${refreshState === 'spinning' ? 'animate-spin' : ''}`}
            />
            {refreshState === 'done' ? 'Refreshed' : 'Refresh'}
          </button>
          <button
            type="button"
            onClick={() => {
              if (tab === 'manual') {
                window.print();
              } else if (tab !== 'drawings') {
                setTab('drawings');
                setTimeout(() => window.print(), 150);
              } else {
                window.print();
              }
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1d4ed8] border border-[#3b82f6]/50 rounded-md hover:bg-[#2563eb] transition-colors whitespace-nowrap shrink-0 shadow-xs"
          >
            <Printer className="w-3.5 h-3.5" />
            {tab === 'manual' ? 'Print Manual' : 'Print A2 PDF'}
          </button>
          <button
            type="button"
            onClick={() => void signOut(auth)}
            title={`Signed in as ${currentUser?.email || ''}${isAdmin ? ' (Admin)' : ''} — Click to sign out`}
            className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-md border border-[#2c4a75] bg-[#0f2544] text-[#dce9f7] hover:bg-[#16335c] hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            {isAdmin && <Shield className="w-3.5 h-3.5 text-[#38bdf8]" />}
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden xl:inline max-w-[140px] truncate">
              {currentUser?.displayName || currentUser?.email?.split('@')[0] || 'Sign out'}
            </span>
          </button>
        </div>
      </header>

      {/* Design Parameters & Bar Diameter Preferences Bar — always accessible */}
      <div className="no-print bg-[#f4f7fb] border-b border-[#c6d4e5] px-6 py-2.5 space-y-2 text-xs">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <label className="inline-flex items-center gap-1.5 text-slate-600 whitespace-nowrap">
            <span>Story</span>
            <select
              value={selectedStory}
              onChange={(e) => {
                setSelectedStory(e.target.value);
                setSelectedKey('all');
              }}
              className="px-2 py-1 text-xs font-mono text-slate-900 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-blue-600"
            >
              {stories.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </label>

          <label className="inline-flex items-center gap-1.5 text-slate-600 whitespace-nowrap">
            <span>fck (MPa)</span>
            <input
              type="number"
              min={12}
              max={90}
              value={params.fck}
              onChange={(e) => updateParams({ fck: Math.max(12, Number(e.target.value) || 25) })}
              className="w-14 px-2 py-1 text-xs font-mono tabular-nums text-slate-900 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-blue-600"
            />
          </label>

          <label className="inline-flex items-center gap-1.5 text-slate-600 whitespace-nowrap">
            <span>fyk (MPa)</span>
            <input
              type="number"
              min={250}
              max={600}
              value={params.fyk}
              onChange={(e) => updateParams({ fyk: Math.max(250, Number(e.target.value) || 500) })}
              className="w-16 px-2 py-1 text-xs font-mono tabular-nums text-slate-900 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-blue-600"
            />
          </label>

          <label className="inline-flex items-center gap-1.5 text-slate-600 whitespace-nowrap">
            <span>Cover (mm)</span>
            <input
              type="number"
              min={15}
              max={75}
              value={params.cover}
              onChange={(e) => updateParams({ cover: Math.max(15, Number(e.target.value) || 30) })}
              className="w-14 px-2 py-1 text-xs font-mono tabular-nums text-slate-900 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-blue-600"
            />
          </label>

          <label className="inline-flex items-center gap-1.5 text-slate-600 whitespace-nowrap">
            <span>{hasPlanColWidths ? 'Fallback col (mm)' : 'Column width (mm)'}</span>
            <input
              type="number"
              min={150}
              max={2000}
              step={50}
              value={params.colWidth}
              onChange={(e) => updateParams({ colWidth: Math.max(150, Number(e.target.value) || 400) })}
              className="w-16 px-2 py-1 text-xs font-mono tabular-nums text-slate-900 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-blue-600"
            />
          </label>

          {hasPlanColWidths && (
            <label className="inline-flex items-center gap-1.5 text-slate-700 cursor-pointer whitespace-nowrap">
              <input
                type="checkbox"
                checked={params.usePlanColumns}
                onChange={(e) => updateParams({ usePlanColumns: e.target.checked })}
                className="rounded border-slate-300 text-blue-700"
              />
              <span>Use plan columns</span>
            </label>
          )}

          <label className="inline-flex items-center gap-1.5 text-slate-600 whitespace-nowrap">
            <span>Agg (mm)</span>
            <input
              type="number"
              min={10}
              max={40}
              value={params.aggregate}
              onChange={(e) => updateParams({ aggregate: Math.max(10, Number(e.target.value) || 20) })}
              className="w-12 px-2 py-1 text-xs font-mono tabular-nums text-slate-900 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-blue-600"
            />
          </label>

          <label className="inline-flex items-center gap-1.5 text-slate-600 whitespace-nowrap">
            <span>Side bars</span>
            <select
              value={params.sideBarMode}
              onChange={(e) => {
                const mode = e.target.value as SideBarMode;
                updateParams({ sideBarMode: mode, includeSideBars: mode === 'yes' });
              }}
              className="px-2 py-1 text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-blue-600"
            >
              <option value="auto-800">Auto (h ≥ 800 mm)</option>
              <option value="yes">Include (Al/3 each)</option>
              <option value="no">Omit (Al/2 top &amp; bot)</option>
            </select>
          </label>
        </div>

        {/* Row 2: Engineer preferred bar diameters */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 border-t border-slate-100">
          <span className="font-medium text-slate-500 whitespace-nowrap">Preferred bar φ:</span>

          <label
            className="inline-flex items-center gap-1.5 text-red-800 whitespace-nowrap"
            title="Sized from midspan top reinforcement area; mandatory minimum 2φ14 (308 mm²) provided when below 308 mm²"
          >
            <span>Top throughout</span>
            <select
              value={params.topContDia}
              onChange={(e) =>
                updateParams({
                  topContDia: e.target.value === 'auto' ? 'auto' : (Number(e.target.value) as BarDiaPreference),
                })
              }
              className="px-2 py-1 text-xs font-mono text-slate-900 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-blue-600"
            >
              <option value="auto">Auto (≥2φ14)</option>
              {BAR_DIAMETERS.map((d) => (
                <option key={d} value={d}>
                  φ{d}
                </option>
              ))}
            </select>
          </label>

          <label className="inline-flex items-center gap-1.5 text-red-800 whitespace-nowrap">
            <span>Top negative</span>
            <select
              value={params.topNegDia}
              onChange={(e) =>
                updateParams({
                  topNegDia: e.target.value === 'auto' ? 'auto' : (Number(e.target.value) as BarDiaPreference),
                })
              }
              className="px-2 py-1 text-xs font-mono text-slate-900 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-blue-600"
            >
              <option value="auto">Auto</option>
              {BAR_DIAMETERS.map((d) => (
                <option key={d} value={d}>
                  φ{d}
                </option>
              ))}
            </select>
          </label>

          <label className="inline-flex items-center gap-1.5 text-blue-800 whitespace-nowrap">
            <span>Bottom throughout</span>
            <select
              value={params.botContDia}
              onChange={(e) =>
                updateParams({
                  botContDia: e.target.value === 'auto' ? 'auto' : (Number(e.target.value) as BarDiaPreference),
                })
              }
              className="px-2 py-1 text-xs font-mono text-slate-900 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-blue-600"
            >
              <option value="auto">Auto</option>
              {BAR_DIAMETERS.map((d) => (
                <option key={d} value={d}>
                  φ{d}
                </option>
              ))}
            </select>
          </label>

          <label className="inline-flex items-center gap-1.5 text-blue-800 whitespace-nowrap">
            <span>Bottom extra</span>
            <select
              value={params.botExtraDia}
              onChange={(e) =>
                updateParams({
                  botExtraDia: e.target.value === 'auto' ? 'auto' : (Number(e.target.value) as BarDiaPreference),
                })
              }
              className="px-2 py-1 text-xs font-mono text-slate-900 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-blue-600"
            >
              <option value="auto">Auto</option>
              {BAR_DIAMETERS.map((d) => (
                <option key={d} value={d}>
                  φ{d}
                </option>
              ))}
            </select>
          </label>

          {params.sideBarMode !== 'no' && (
            <label className="inline-flex items-center gap-1.5 text-amber-800 whitespace-nowrap">
              <span>Side bar</span>
              <select
                value={params.sideBarDia}
                onChange={(e) =>
                  updateParams({
                    sideBarDia: e.target.value === 'auto' ? 'auto' : (Number(e.target.value) as BarDiaPreference),
                  })
                }
                className="px-2 py-1 text-xs font-mono text-slate-900 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-blue-600"
              >
                <option value="auto">Auto</option>
                {BAR_DIAMETERS.map((d) => (
                  <option key={d} value={d}>
                    φ{d}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="inline-flex items-center gap-1.5 text-green-800 whitespace-nowrap">
            <span>Stirrups</span>
            <select
              value={params.linkDia}
              onChange={(e) => updateParams({ linkDia: Number(e.target.value) || 10 })}
              className="px-2 py-1 text-xs font-mono text-slate-900 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-blue-600"
            >
              {[8, 10, 12, 14, 16].map((d) => (
                <option key={d} value={d}>
                  φ{d}
                </option>
              ))}
            </select>
          </label>

          <label
            className="inline-flex items-center gap-1.5 text-teal-800 whitespace-nowrap pl-2 border-l border-slate-200"
            title="Action when 2+ bar layers reduce effective depth d below capacity demand"
          >
            <span>2-layer fix</span>
            <select
              value={params.layerAdjustMode}
              onChange={(e) => updateParams({ layerAdjustMode: e.target.value as LayerAdjustMode })}
              className="px-2 py-1 text-xs font-medium text-slate-900 bg-teal-50/70 border border-teal-200 rounded focus:outline-none focus:border-teal-600"
            >
              <option value="upsize-dia">Higher φ (avoid +bars)</option>
              <option value="add-bars">Add extra bar(s)</option>
            </select>
          </label>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 px-6 py-5 max-w-[1600px] w-full mx-auto print:p-0 print:max-w-none">
        {tab === 'drawings' && (
          <div className="flex flex-col lg:flex-row gap-5 items-start print:block">
            {/* Left Beam Group & Key Plan Selector Rail */}
            <aside className="no-print w-full lg:w-64 shrink-0 bg-white border border-[#b7c7db] rounded-md overflow-hidden shadow-xs">
              <div className="px-3.5 py-2.5 border-b border-[#1c3557] bg-[#0f2544] flex items-baseline justify-between">
                <span className="text-xs font-semibold text-white">Sheets &amp; marks</span>
                <span className="text-[11px] font-mono tabular-nums text-[#93b4d8]">
                  {groups.length} marks · {failed.length} O/S
                </span>
              </div>
              <div className="divide-y divide-slate-100 max-h-[70vh] overflow-y-auto">
                <button
                  type="button"
                  onClick={() => setSelectedKey('all')}
                  className={`w-full text-left px-3.5 py-2.5 text-xs transition-colors flex items-center justify-between gap-2 ${
                    effectiveSelectedKey === 'all'
                      ? 'bg-[#e6eef8] text-[#0a192f] font-semibold border-l-2 border-[#0f2544]'
                      : 'text-slate-700 hover:bg-[#f2f6fb]'
                  }`}
                >
                  <span>
                    All sheets (
                    {1 +
                      groups.reduce(
                        (acc, g) => acc + (compactMode && g.representative.spans.length <= 4 ? 1 : 2),
                        0
                      ) +
                      (failed.length > 0 ? 1 : 0)}
                    )
                  </span>
                  <span className="font-mono text-[11px] text-slate-500">
                    {runs.length} runs
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedKey('key-plan')}
                  className={`w-full text-left px-3.5 py-2.5 text-xs transition-colors flex items-center justify-between gap-2 ${
                    effectiveSelectedKey === 'key-plan'
                      ? 'bg-[#e6eef8] text-[#0a192f] font-semibold border-l-2 border-[#0f2544]'
                      : 'text-slate-700 hover:bg-[#f2f6fb]'
                  }`}
                >
                  <span>Key plan &amp; beam index</span>
                  <span className="font-mono text-[10.5px] text-slate-500">Sheet 0</span>
                </button>
                {groups.map((g) => {
                  const hasWarn = g.representative.warnings.length > 0;
                  return (
                    <button
                      key={g.key}
                      type="button"
                      onClick={() => setSelectedKey(g.key)}
                      className={`w-full text-left px-3.5 py-2.5 text-xs transition-colors ${
                        effectiveSelectedKey === g.key
                          ? 'bg-[#e6eef8] text-[#0a192f] border-l-2 border-[#0f2544]'
                          : 'text-slate-700 hover:bg-[#f2f6fb]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium truncate">
                          <strong className="font-mono mr-1">{g.mark}</strong>
                          {g.qty > 1 && (
                            <span className="text-teal-800 font-mono text-[10.5px] mr-1">×{g.qty}</span>
                          )}
                          {g.axesLabel}
                        </span>
                        <span
                          className={`text-[10.5px] font-mono shrink-0 ${
                            hasWarn ? 'text-amber-700' : 'text-green-700'
                          }`}
                        >
                          {hasWarn ? 'Check' : 'OK'}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5 truncate">
                        {g.sectionLabel} · {g.spansLabel}
                      </div>
                    </button>
                  );
                })}
                {failed.map((f) => {
                  const osKey = `os-${f.axis}-${f.spanId}`;
                  return (
                    <button
                      key={osKey}
                      type="button"
                      onClick={() => setSelectedKey(osKey)}
                      className={`w-full text-left px-3.5 py-2.5 text-xs transition-colors ${
                        effectiveSelectedKey === osKey
                          ? 'bg-red-50 text-red-900'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium truncate">
                          {f.axis} · {f.spanId}
                        </span>
                        <span className="text-[10.5px] font-mono shrink-0 text-red-700 font-semibold">
                          O/S
                        </span>
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                        {f.b}×{f.h} · 1 span
                      </div>
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* Right Sheet Viewport */}
            <section className="flex-1 min-w-0 w-full">
              <DrawingSheets
                groups={groups}
                failed={failed}
                keyPlan={keyPlan}
                selectedKey={effectiveSelectedKey}
                titleBlock={titleBlock}
                groupSimilar={groupSimilar}
                onToggleGroupSimilar={setGroupSimilar}
                compactMode={compactMode}
                onToggleCompactMode={setCompactMode}
                totalRunsCount={runs.length}
                onExportCsv={handleExportCsv}
                overridesByRunId={runOverrides}
                onUpdateGroupOverride={handleUpdateGroupOverride}
                onResetGroupOverride={handleResetGroupOverride}
                onResetAllOverrides={handleResetAllOverrides}
              />
            </section>
          </div>
        )}

        {tab === 'inputs' && (
          <BeamInputsView
            stations={stations}
            selectedStory={selectedStory}
            params={params}
            onUpdateStation={handleUpdateStation}
            onAddSpan={handleAddSpan}
            onDeleteSpan={handleDeleteSpan}
            onResetDefault={handleResetDefault}
          />
        )}

        {tab === 'import' && (
          <DataImportView
            rawCsv={rawCsv}
            onRawCsvChange={setRawCsv}
            onApplyRawCsv={() => {
              applyCsvText(rawCsv);
              setTab('drawings');
            }}
            onUploadDxfFiles={handleUploadDxfFiles}
            onUploadTextFile={handleUploadTextFile}
            dxfReport={dxfReport}
            parseError={parseError}
          />
        )}

        {tab === 'title' && (
          <TitleBlockView
            titleBlock={titleBlock}
            onChange={(patch) => setTitleBlock((prev) => ({ ...prev, ...patch }))}
          />
        )}

        {tab === 'all-window' && (
          <AllDrawingsWindow
            groups={groups}
            failed={failed}
            keyPlan={keyPlan}
            titleBlock={titleBlock}
            totalRunsCount={runs.length}
            compactMode={compactMode}
            onOpenSheet={(key) => {
              setSelectedKey(key);
              setTab('drawings');
            }}
            onExportCsv={handleExportCsv}
          />
        )}

        {tab === 'manual' && <UserManualView />}

        {tab === 'admin' && isAdmin && currentUser && (
          <AdminPanel
            currentUserUid={currentUser.uid}
            appConfig={appConfig}
            onConfigSaved={setAppConfig}
          />
        )}
      </main>

      <footer className="no-print border-t border-[#1c3557] bg-[#0a192f] px-6 py-3 text-center text-[11px] text-[#b4c8e0]">
        <strong className="text-white">AXUM EC2 Beam Detailer(ETABS IMPORTED)</strong> — Developed by{' '}
        <strong className="text-[#dce9f7]">Engineer Mesgina Gebreegziabiher Haftu</strong>,
        Lecturer at Mekelle University &amp; Structural Engineer (MSc)
      </footer>
    </div>
    </ErrorBoundary>
  );
}
