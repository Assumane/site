import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { globalSearch, getSuggestions, ENTITY_CONFIG } from "@/lib/searchEngine";
import {
  Search, X, Clock, Star, Filter, ArrowRight, Wrench, Package, Users, Truck,
  UserCheck, LifeBuoy, Mail, FileText, CalendarClock, Video, Loader2,
  History, Trash2, ChevronRight, CornerDownLeft
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n";

const ICON_MAP = { Wrench, Package, Users, Truck, UserCheck, LifeBuoy, Mail, FileText, CalendarClock, Video };
const RECENT_KEY = "sgm_recent_searches";
const FAVORITE_KEY = "sgm_favorite_searches";

const STATUS_OPTIONS = ["normal", "entrada", "por-reparar", "sob-manutencao", "saida", "danificados-totalidade", "backlog", "reparado", "pendente", "enviada", "aberto", "resolvido"];
const LOCATION_OPTIONS = ["Norte", "Centro", "Sul"];

export default function GlobalSearch({ onClose }) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState({ modules: [], location: "", status: "", technician: "", dateFrom: "", dateTo: "" });
  const [recent, setRecent] = useState(() => { try { return JSON.parse(localStorage.getItem(RECENT_KEY) || "[]"); } catch { return []; } });
  const [favorites, setFavorites] = useState(() => { try { return JSON.parse(localStorage.getItem(FAVORITE_KEY) || "[]"); } catch { return []; } });
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef(null);
  const debounceRef = useRef(null);
  const flatResults = useRef([]);

  useEffect(() => { inputRef.current?.focus(); }, []);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (query.trim().length < 2) { setResults([]); setLoading(false); return; }
    setLoading(true);
    debounceRef.current = setTimeout(async () => {
      const data = await globalSearch(query, filters);
      setResults(data);
      setLoading(false);
      setSelectedIndex(0);
    }, 300);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [query, filters]);

  useEffect(() => {
    flatResults.current = results.map(r => ({ record: r.record, config: r.config, score: r.score }));
  }, [results]);

  const saveRecent = useCallback((q) => {
    if (!q.trim() || q.trim().length < 2) return;
    setRecent(prev => {
      const updated = [q, ...prev.filter(s => s !== q)].slice(0, 8);
      localStorage.setItem(RECENT_KEY, JSON.stringify(updated));
      return updated;
    });
  }, []);

  const toggleFavorite = useCallback((q) => {
    if (!q.trim()) return;
    setFavorites(prev => {
      const exists = prev.includes(q);
      const updated = exists ? prev.filter(s => s !== q) : [...prev, q];
      localStorage.setItem(FAVORITE_KEY, JSON.stringify(updated));
      return updated;
    });
  }, []);

  const clearRecent = useCallback(() => {
    setRecent([]);
    localStorage.removeItem(RECENT_KEY);
  }, []);

  const handleSelect = useCallback((item) => {
    saveRecent(query);
    navigate(item.config.path);
    onClose();
  }, [query, navigate, onClose, saveRecent]);

  const handleSearch = useCallback((q) => {
    setQuery(q);
    saveRecent(q);
  }, [saveRecent]);

  useEffect(() => {
    const handler = (e) => {
      if (e.key === "Escape") { onClose(); return; }
      if (flatResults.current.length === 0) return;
      if (e.key === "ArrowDown") { e.preventDefault(); setSelectedIndex(i => Math.min(i + 1, flatResults.current.length - 1)); }
      else if (e.key === "ArrowUp") { e.preventDefault(); setSelectedIndex(i => Math.max(i - 1, 0)); }
      else if (e.key === "Enter") { e.preventDefault(); const item = flatResults.current[selectedIndex]; if (item) handleSelect(item); }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [selectedIndex, onClose, handleSelect]);

  const toggleModuleFilter = (key) => {
    setFilters(f => ({ ...f, modules: f.modules.includes(key) ? f.modules.filter(m => m !== key) : [...f.modules, key] }));
  };

  const grouped = results.reduce((acc, r) => {
    if (!acc[r.config.key]) acc[r.config.key] = { config: r.config, items: [] };
    acc[r.config.key].items.push(r);
    return acc;
  }, {});

  const suggestions = getSuggestions(query);
  let flatIndex = -1;

  return (
    <div className="fixed inset-0 z-[200] flex items-start justify-center pt-[10vh] px-4" onClick={onClose}>
      <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" />
      <div className="relative w-full max-w-2xl bg-slate-900 rounded-2xl border border-slate-700 shadow-2xl overflow-hidden" onClick={e => e.stopPropagation()}>
        {/* Search input */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-700">
          <Search className="w-5 h-5 text-slate-400 flex-shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder={t("search.placeholder")}
            className="flex-1 bg-transparent text-white placeholder-slate-500 text-sm focus:outline-none"
          />
          {loading && <Loader2 className="w-4 h-4 text-blue-400 animate-spin flex-shrink-0" />}
          {query && (
            <button onClick={() => setQuery("")} className="text-slate-500 hover:text-white"><X className="w-4 h-4" /></button>
          )}
          <button onClick={() => setShowFilters(f => !f)} className={cn("p-1.5 rounded-lg flex-shrink-0", showFilters ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white")}><Filter className="w-4 h-4" /></button>
          <kbd className="text-xs text-slate-500 border border-slate-700 rounded px-1.5 py-0.5 flex-shrink-0">ESC</kbd>
        </div>

        {/* Filters */}
        {showFilters && (
          <div className="px-4 py-3 border-b border-slate-700 bg-slate-800/50 space-y-3">
            <div>
              <p className="text-xs text-slate-400 mb-1.5">{t("search.filters.modules")}</p>
              <div className="flex flex-wrap gap-1.5">
                {ENTITY_CONFIG.map(e => {
                  const Icon = ICON_MAP[e.icon] || Search;
                  const active = filters.modules.includes(e.key);
                  return (
                    <button key={e.key} onClick={() => toggleModuleFilter(e.key)} className={cn("flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium border transition-colors", active ? "bg-blue-600 text-white border-blue-500" : "bg-slate-700/50 text-slate-400 border-slate-600 hover:text-white")}>
                      <Icon className="w-3 h-3" />{e.label}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <p className="text-xs text-slate-400 mb-1">{t("search.filters.location")}</p>
                <select value={filters.location} onChange={e => setFilters(f => ({ ...f, location: e.target.value }))} className="w-full bg-slate-800 border border-slate-600 rounded-lg px-2 py-1.5 text-sm text-white">
                  <option value="">{t("search.filters.all_locations")}</option>
                  {LOCATION_OPTIONS.map(l => <option key={l} value={l}>{l}</option>)}
                </select>
              </div>
              <div>
                <p className="text-xs text-slate-400 mb-1">{t("search.filters.status")}</p>
                <select value={filters.status} onChange={e => setFilters(f => ({ ...f, status: e.target.value }))} className="w-full bg-slate-800 border border-slate-600 rounded-lg px-2 py-1.5 text-sm text-white">
                  <option value="">{t("search.filters.all_status")}</option>
                  {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <p className="text-xs text-slate-400 mb-1">{t("search.filters.date_from")}</p>
                <input type="date" value={filters.dateFrom} onChange={e => setFilters(f => ({ ...f, dateFrom: e.target.value }))} className="w-full bg-slate-800 border border-slate-600 rounded-lg px-2 py-1.5 text-sm text-white" />
              </div>
              <div>
                <p className="text-xs text-slate-400 mb-1">{t("search.filters.date_to")}</p>
                <input type="date" value={filters.dateTo} onChange={e => setFilters(f => ({ ...f, dateTo: e.target.value }))} className="w-full bg-slate-800 border border-slate-600 rounded-lg px-2 py-1.5 text-sm text-white" />
              </div>
            </div>
            {(filters.modules.length > 0 || filters.location || filters.status || filters.dateFrom || filters.dateTo) && (
              <button onClick={() => setFilters({ modules: [], location: "", status: "", technician: "", dateFrom: "", dateTo: "" })} className="text-xs text-blue-400 hover:text-blue-300">{t("search.filters.clear")}</button>
            )}
          </div>
        )}

        {/* Content */}
        <div className="max-h-[55vh] overflow-y-auto">
          {/* Suggestions */}
          {suggestions.length > 0 && query.length >= 2 && (
            <div className="px-4 py-2 border-b border-slate-800">
              <p className="text-xs text-slate-500 mb-1">{t("search.suggestions")}</p>
              <div className="flex flex-wrap gap-1.5">
                {suggestions.map(s => (
                  <button key={s} onClick={() => setQuery(s)} className="px-2 py-0.5 rounded-lg bg-slate-800 text-blue-300 text-xs hover:bg-slate-700">{s}</button>
                ))}
              </div>
            </div>
          )}

          {/* Empty state: recent + favorites */}
          {query.trim().length < 2 && (
            <div className="p-4 space-y-4">
              {favorites.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 mb-2"><Star className="w-4 h-4 text-amber-400" /><p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">{t("search.favorites")}</p></div>
                  <div className="space-y-1">
                    {favorites.map(f => (
                      <button key={f} onClick={() => handleSearch(f)} className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-slate-800 text-left group">
                        <Star className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />
                        <span className="text-sm text-slate-300 flex-1 truncate">{f}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-600 group-hover:text-slate-400" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {recent.length > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2"><Clock className="w-4 h-4 text-slate-400" /><p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">{t("search.recent")}</p></div>
                    <button onClick={clearRecent} className="text-xs text-slate-500 hover:text-red-400 flex items-center gap-1"><Trash2 className="w-3 h-3" /> {t("search.clear")}</button>
                  </div>
                  <div className="space-y-1">
                    {recent.map(r => (
                      <div key={r} className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-slate-800 group">
                        <Clock className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
                        <button onClick={() => handleSearch(r)} className="text-sm text-slate-300 flex-1 text-left truncate">{r}</button>
                        <button onClick={() => toggleFavorite(r)} className="text-slate-500 hover:text-amber-400 opacity-0 group-hover:opacity-100"><Star className="w-3.5 h-3.5" /></button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {recent.length === 0 && favorites.length === 0 && (
                <div className="text-center py-8">
                  <Search className="w-10 h-10 text-slate-700 mx-auto mb-2" />
                  <p className="text-sm text-slate-500">{t("search.empty.title")}</p>
                  <p className="text-xs text-slate-600 mt-1">{t("search.empty.hint")}</p>
                </div>
              )}
            </div>
          )}

          {/* Loading */}
          {loading && query.trim().length >= 2 && (
            <div className="flex items-center justify-center py-12"><Loader2 className="w-6 h-6 text-blue-400 animate-spin" /></div>
          )}

          {/* Results */}
          {!loading && query.trim().length >= 2 && results.length === 0 && (
            <div className="text-center py-12">
              <Search className="w-10 h-10 text-slate-700 mx-auto mb-2" />
              <p className="text-sm text-slate-500">{t("search.no_results", { query })}</p>
            </div>
          )}

          {!loading && results.length > 0 && (
            <div className="p-2">
              {Object.entries(grouped).map(([key, group]) => {
                const Icon = ICON_MAP[group.config.icon] || Search;
                return (
                  <div key={key} className="mb-2">
                    <div className="flex items-center gap-2 px-2 py-1.5">
                      <Icon className="w-3.5 h-3.5 text-blue-400" />
                      <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">{group.config.label}</p>
                      <span className="text-xs text-slate-600">{group.items.length}</span>
                    </div>
                    {group.items.map((r) => {
                      flatIndex++;
                      const idx = flatIndex;
                      const rec = r.record;
                      const title = rec[group.config.title] || "—";
                      const subtitle = rec[group.config.subtitle] || "";
                      const badge = rec[group.config.badge] || "";
                      const isSelected = idx === selectedIndex;
                      return (
                        <button
                          key={rec.id || idx}
                          onClick={() => handleSelect({ record: rec, config: group.config })}
                          onMouseEnter={() => setSelectedIndex(idx)}
                          className={cn(
                            "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors group",
                            isSelected ? "bg-blue-600/20 border border-blue-500/40" : "hover:bg-slate-800 border border-transparent"
                          )}
                        >
                          <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0", isSelected ? "bg-blue-600" : "bg-slate-700/50")}>
                            <Icon className="w-4 h-4 text-white" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-white truncate">{title}</p>
                            {subtitle && <p className="text-xs text-slate-400 truncate">{subtitle}</p>}
                          </div>
                          {badge && (
                            <span className="text-xs px-2 py-0.5 rounded-full bg-slate-700/50 text-slate-300 border border-slate-600/50 flex-shrink-0">{badge}</span>
                          )}
                          <ChevronRight className={cn("w-4 h-4 flex-shrink-0 transition-opacity", isSelected ? "text-blue-400 opacity-100" : "text-slate-600 opacity-0 group-hover:opacity-50")} />
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-2 border-t border-slate-700 bg-slate-800/50 flex items-center justify-between text-xs text-slate-500">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1"><kbd className="border border-slate-600 rounded px-1">↑↓</kbd> {t("search.footer.navigate")}</span>
            <span className="flex items-center gap-1"><kbd className="border border-slate-600 rounded px-1">↵</kbd> {t("search.footer.open")}</span>
            <span className="flex items-center gap-1"><kbd className="border border-slate-600 rounded px-1">ESC</kbd> {t("search.footer.close")}</span>
          </div>
          {query.trim().length >= 2 && (
            <button onClick={() => toggleFavorite(query)} className="flex items-center gap-1 hover:text-amber-400">
              <Star className={cn("w-3 h-3", favorites.includes(query) && "text-amber-400 fill-amber-400")} />
              {favorites.includes(query) ? t("search.footer.fav_remove") : t("search.footer.fav_add")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}