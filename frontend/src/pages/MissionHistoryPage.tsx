import React, { useEffect, useState } from 'react';
import {
  Database,
  Filter,
  History,
  Sparkles,
  RefreshCw
} from 'lucide-react';

export const MissionHistoryPage: React.FC = () => {
  const [records, setRecords] = useState<any[]>([]);
  const [similarMatches, setSimilarMatches] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<string>('');

  // Search Filter State
  const [filters, setFilters] = useState({
    subsystem: '',
    component: '',
    fault: '',
    severity: '',
    outcome: '',
    event_type: '',
    query: '',
  });

  // Fetch Knowledge Base Records
  const fetchRecords = async () => {
    setLoading(true);
    try {
      const queryParams = new URLSearchParams();
      if (filters.subsystem) queryParams.append('subsystem', filters.subsystem);
      if (filters.component) queryParams.append('component', filters.component);
      if (filters.fault) queryParams.append('fault', filters.fault);
      if (filters.severity) queryParams.append('severity', filters.severity);
      if (filters.outcome) queryParams.append('outcome', filters.outcome);
      if (filters.event_type) queryParams.append('event_type', filters.event_type);
      if (filters.query) queryParams.append('query', filters.query);

      const res = await fetch(`/api/knowledge-base/search?${queryParams.toString()}`);
      const data = await res.json();
      setRecords(data.results || []);

      const statsRes = await fetch('/api/knowledge-base/stats');
      const statsData = await statsRes.json();
      setStats(statsData);
      setStatusMsg('');
    } catch (err: any) {
      setStatusMsg(`❌ Error searching Knowledge Base: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Find Similar Incidents
  const handleFindSimilar = async () => {
    setLoading(true);
    setStatusMsg('Computing telemetry vector similarity against historical simulation incidents...');
    try {
      const sub = filters.subsystem || 'AOCS';
      const res = await fetch(`/api/knowledge-base/similar-incidents?subsystem=${sub}&top_k=3`);
      const data = await res.json();
      setSimilarMatches(data.matches || []);
      setStatusMsg(`✓ Retrieved ${data.matches.length} historical simulated incidents with matching telemetry patterns.`);
    } catch (err: any) {
      setStatusMsg(`❌ Error matching similar incidents: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRecords();
  }, []);

  return (
    <div className="space-y-6 font-sans select-none pb-12">
      {/* Header Bar */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4 shadow-xl font-mono text-xs text-slate-100">
        <div>
          <div className="flex items-center gap-2">
            <Database className="w-5 h-5 text-cyan-400" />
            <h1 className="text-lg font-bold text-slate-100 tracking-wide">
              ASTRA MISSION KNOWLEDGE BASE & INCIDENT SEARCH
            </h1>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Historical simulation event storage • Multi-attribute query filtering • Telemetry pattern similarity matching engine
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={fetchRecords}
            className="flex items-center gap-1.5 bg-slate-850 hover:bg-slate-800 border border-slate-700 text-slate-200 px-3.5 py-1.5 rounded-lg font-bold transition shadow"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> REFRESH RECORDS
          </button>
          <button
            onClick={handleFindSimilar}
            className="flex items-center gap-1.5 bg-purple-950/90 hover:bg-purple-900 border border-purple-500/60 text-purple-300 px-3.5 py-1.5 rounded-lg font-bold transition shadow"
          >
            <Sparkles className="w-3.5 h-3.5 text-purple-400" /> FIND SIMILAR INCIDENTS
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="bg-slate-900 border border-cyan-500/40 p-3 rounded-xl font-mono text-xs text-cyan-300 font-semibold shadow">
          {statusMsg}
        </div>
      )}

      {/* Stats Cards */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 font-mono text-xs">
          <div className="bg-slate-900/90 border border-slate-800 p-3.5 rounded-xl shadow-xl">
            <span className="text-slate-500 text-[10px] block font-bold">TOTAL STORED RECORDS</span>
            <strong className="text-cyan-400 text-xl font-bold">{stats.total_records}</strong>
          </div>
          <div className="bg-slate-900/90 border border-slate-800 p-3.5 rounded-xl shadow-xl">
            <span className="text-slate-500 text-[10px] block font-bold">AUTONOMY & FDIR DECISIONS</span>
            <strong className="text-purple-400 text-xl font-bold">{stats.by_event_type?.AUTONOMY_DECISION || 0}</strong>
          </div>
          <div className="bg-slate-900/90 border border-slate-800 p-3.5 rounded-xl shadow-xl">
            <span className="text-slate-500 text-[10px] block font-bold">FAULTS & ANOMALIES</span>
            <strong className="text-amber-400 text-xl font-bold">
              {(stats.by_event_type?.FAULT || 0) + (stats.by_event_type?.ANOMALY || 0)}
            </strong>
          </div>
          <div className="bg-slate-900/90 border border-slate-800 p-3.5 rounded-xl shadow-xl">
            <span className="text-slate-500 text-[10px] block font-bold">COMMANDS DISPATCHED</span>
            <strong className="text-emerald-400 text-xl font-bold">{stats.by_event_type?.COMMAND_RESULT || 0}</strong>
          </div>
        </div>
      )}

      {/* Multi-Attribute Search Filter Panel */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 space-y-3 font-mono text-xs shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2">
          <span className="font-bold text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
            <Filter className="w-4 h-4 text-cyan-400" /> MULTI-ATTRIBUTE SEARCH FILTERS
          </span>
          <button
            onClick={fetchRecords}
            className="bg-cyan-600 hover:bg-cyan-500 text-white px-4 py-1 rounded font-bold transition shadow"
          >
            APPLY FILTERS
          </button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-2.5 text-[11px]">
          <div>
            <label className="text-slate-400 block mb-0.5">Subsystem:</label>
            <select
              value={filters.subsystem}
              onChange={(e) => setFilters({ ...filters, subsystem: e.target.value })}
              className="w-full bg-slate-950 border border-slate-800 rounded p-1.5 text-slate-200"
            >
              <option value="">ALL</option>
              <option value="AOCS">AOCS</option>
              <option value="EPS">EPS</option>
              <option value="TCS">TCS</option>
              <option value="PLD">Payload</option>
              <option value="PROP">Propulsion</option>
              <option value="TT&C">TT&C</option>
            </select>
          </div>

          <div>
            <label className="text-slate-400 block mb-0.5">Severity:</label>
            <select
              value={filters.severity}
              onChange={(e) => setFilters({ ...filters, severity: e.target.value })}
              className="w-full bg-slate-950 border border-slate-800 rounded p-1.5 text-slate-200"
            >
              <option value="">ALL</option>
              <option value="NOMINAL">NOMINAL</option>
              <option value="LOW">LOW</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="HIGH">HIGH</option>
              <option value="CRITICAL">CRITICAL</option>
            </select>
          </div>

          <div>
            <label className="text-slate-400 block mb-0.5">Outcome:</label>
            <select
              value={filters.outcome}
              onChange={(e) => setFilters({ ...filters, outcome: e.target.value })}
              className="w-full bg-slate-950 border border-slate-800 rounded p-1.5 text-slate-200"
            >
              <option value="">ALL</option>
              <option value="EXECUTED">EXECUTED</option>
              <option value="RECOVERY_SUCCESS">RECOVERY_SUCCESS</option>
              <option value="RECOVERY_FAILED">RECOVERY_FAILED</option>
              <option value="PENDING">PENDING</option>
            </select>
          </div>

          <div>
            <label className="text-slate-400 block mb-0.5">Event Type:</label>
            <select
              value={filters.event_type}
              onChange={(e) => setFilters({ ...filters, event_type: e.target.value })}
              className="w-full bg-slate-950 border border-slate-800 rounded p-1.5 text-slate-200"
            >
              <option value="">ALL</option>
              <option value="FAULT">FAULT</option>
              <option value="ANOMALY">ANOMALY</option>
              <option value="AUTONOMY_DECISION">AUTONOMY_DECISION</option>
              <option value="COMMAND_RESULT">COMMAND_RESULT</option>
              <option value="SIMULATION_RUN">SIMULATION_RUN</option>
            </select>
          </div>

          <div>
            <label className="text-slate-400 block mb-0.5">Component:</label>
            <input
              type="text"
              placeholder="e.g. RW_02"
              value={filters.component}
              onChange={(e) => setFilters({ ...filters, component: e.target.value })}
              className="w-full bg-slate-950 border border-slate-800 rounded p-1.5 text-slate-200"
            />
          </div>

          <div>
            <label className="text-slate-400 block mb-0.5">Fault Type:</label>
            <input
              type="text"
              placeholder="e.g. FRICTION"
              value={filters.fault}
              onChange={(e) => setFilters({ ...filters, fault: e.target.value })}
              className="w-full bg-slate-950 border border-slate-800 rounded p-1.5 text-slate-200"
            />
          </div>

          <div>
            <label className="text-slate-400 block mb-0.5">Text Query:</label>
            <input
              type="text"
              placeholder="Search..."
              value={filters.query}
              onChange={(e) => setFilters({ ...filters, query: e.target.value })}
              className="w-full bg-slate-950 border border-slate-800 rounded p-1.5 text-slate-200"
            />
          </div>
        </div>
      </div>

      {/* Main Grid: Similar Incidents Panel (Top) & Knowledge Records (Bottom) */}
      {similarMatches.length > 0 && (
        <div className="bg-purple-950/40 border border-purple-500/50 rounded-xl p-4 font-mono text-xs space-y-3 shadow-xl">
          <div className="flex items-center justify-between border-b border-purple-500/30 pb-2">
            <span className="font-bold text-purple-300 uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-purple-400" /> HISTORICAL SIMULATED INCIDENTS WITH SIMILAR TELEMETRY PATTERNS ({similarMatches.length})
            </span>
            <span className="text-[10px] text-purple-300 bg-purple-900/60 px-2 py-0.5 rounded border border-purple-500/30">
              PATTERN SIMILARITY ENGINE
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {similarMatches.map((match, idx) => (
              <div key={idx} className="bg-slate-950 p-4 rounded-xl border border-purple-500/40 space-y-2 relative">
                <div className="flex justify-between items-center font-bold text-purple-300">
                  <span>{match.previous_fault}</span>
                  <span className="bg-purple-900/80 px-2 py-0.5 rounded text-[10px] text-emerald-300 border border-purple-500/40">
                    {match.similarity_score_pct}% MATCH
                  </span>
                </div>

                <div className="space-y-1 text-[11px] text-slate-300 border-t border-slate-900 pt-2">
                  <div>
                    <span className="text-slate-500 block text-[10px]">PREVIOUS FAULT</span>
                    <strong>{match.previous_fault}</strong> ({match.subsystem}/{match.component})
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">PREVIOUS RESPONSE</span>
                    <strong className="text-cyan-300">{match.previous_response}</strong>
                  </div>
                  <div className="flex justify-between">
                    <div>
                      <span className="text-slate-500 block text-[10px]">RECOVERY RESULT</span>
                      <strong className="text-emerald-400">{match.recovery_result}</strong>
                    </div>
                    <div className="text-right">
                      <span className="text-slate-500 block text-[10px]">RECOVERY TIME</span>
                      <strong className="text-amber-400">{match.recovery_time_s}s</strong>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Knowledge Base Records List */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 font-mono text-xs space-y-3 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2">
          <span className="font-bold text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
            <History className="w-4 h-4 text-cyan-400" /> KNOWLEDGE BASE EVENT RECORDS ({records.length})
          </span>
        </div>

        {records.length === 0 ? (
          <div className="p-12 text-center text-slate-500 italic">
            No events found matching current search filters.
          </div>
        ) : (
          <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
            {records.map((rec) => (
              <div
                key={rec.record_id}
                className="bg-slate-950 p-3.5 rounded-xl border border-slate-800 text-[11px] space-y-2 hover:border-slate-700 transition"
              >
                <div className="flex flex-wrap justify-between items-center font-bold">
                  <div className="flex items-center gap-2">
                    <span className="text-cyan-400 bg-slate-900 px-2 py-0.5 rounded border border-slate-800 text-[10px]">
                      {rec.record_id}
                    </span>
                    <span className="text-slate-200">{rec.title}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[10px]">
                    <span className="text-slate-500">{rec.date_str}</span>
                    <span className={`px-2 py-0.5 rounded font-bold ${
                      rec.severity === 'CRITICAL' || rec.severity === 'HIGH'
                        ? 'bg-rose-950 text-rose-300 border border-rose-800'
                        : 'bg-slate-900 text-slate-300 border border-slate-800'
                    }`}>
                      {rec.severity}
                    </span>
                  </div>
                </div>

                <p className="text-slate-400 text-[11px]">{rec.description}</p>

                <div className="flex flex-wrap justify-between text-[10px] text-slate-500 border-t border-slate-900 pt-1.5">
                  <span>
                    Subsystem: <strong className="text-slate-300">{rec.subsystem}</strong> | Component: <strong className="text-slate-300">{rec.component}</strong>
                  </span>
                  <span>
                    Outcome: <strong className="text-emerald-400">{rec.outcome}</strong>
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
