import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { ChevronLeft, ChevronRight, Video, Plus, Loader2 } from "lucide-react";
import { startOfMonth, endOfMonth, startOfWeek, endOfWeek, eachDayOfInterval, format, isSameDay, isSameMonth, addMonths, subMonths, isToday } from "date-fns";
import { pt } from "date-fns/locale";
import { cn } from "@/lib/utils";
import DayActivitiesDialog from "./DayActivitiesDialog";
import MeetingScheduler from "@/components/meetings/MeetingScheduler";

const INDICATOR_COLORS = { red: "bg-red-500", orange: "bg-orange-500", blue: "bg-blue-500", green: "bg-emerald-500" };
const WEEKDAYS = ["S", "T", "Q", "Q", "S", "S", "D"];

export default function MiniCalendar({ user }) {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [tasks, setTasks] = useState([]);
  const [meetings, setMeetings] = useState([]);
  const [selectedDay, setSelectedDay] = useState(null);
  const [schedulerOpen, setSchedulerOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [t, m] = await Promise.all([
          base44.entities.WorkOrder.list("-created_date", 200),
          base44.entities.Meeting.list("-created_date", 200),
        ]);
        setTasks(t); setMeetings(m);
      } catch {}
      setLoading(false);
    };
    load();
    const u1 = base44.entities.WorkOrder.subscribe(e => { if (e.type === "create") setTasks(p => [e.data, ...p]); if (e.type === "update") setTasks(p => p.map(x => x.id === e.data.id ? e.data : x)); if (e.type === "delete") setTasks(p => p.filter(x => x.id !== e.data.id)); });
    const u2 = base44.entities.Meeting.subscribe(e => { if (e.type === "create") setMeetings(p => [e.data, ...p]); if (e.type === "update") setMeetings(p => p.map(x => x.id === e.data.id ? e.data : x)); if (e.type === "delete") setMeetings(p => p.filter(x => x.id !== e.data.id)); });
    return () => { u1(); u2(); };
  }, []);

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const calStart = startOfWeek(monthStart, { weekStartsOn: 1 });
  const calEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
  const days = eachDayOfInterval({ start: calStart, end: calEnd });

  const getIndicators = (day) => {
    const inds = new Set();
    const dayTasks = tasks.filter(t => t.due_date && isSameDay(new Date(t.due_date), day));
    const dayMeetings = meetings.filter(m => m.start_time && isSameDay(new Date(m.start_time), day));
    for (const t of dayTasks) {
      if (t.status !== "concluida" && t.status !== "cancelada" && new Date(t.due_date) < new Date()) inds.add("red");
      if (t.status === "pendente" || t.status === "em_execucao") inds.add("orange");
      if (t.status === "concluida") inds.add("green");
    }
    if (dayMeetings.length > 0) inds.add("blue");
    return Array.from(inds);
  };

  return (
    <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <button onClick={() => setCurrentMonth(subMonths(currentMonth, 1))} className="p-1 rounded-lg hover:bg-slate-700 text-slate-400"><ChevronLeft className="w-4 h-4" /></button>
          <span className="text-sm font-semibold text-white capitalize">{format(currentMonth, "MMMM yyyy", { locale: pt })}</span>
          <button onClick={() => setCurrentMonth(addMonths(currentMonth, 1))} className="p-1 rounded-lg hover:bg-slate-700 text-slate-400"><ChevronRight className="w-4 h-4" /></button>
        </div>
        <button onClick={() => setSchedulerOpen(true)} className="flex items-center gap-1 text-xs px-2 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-medium"><Plus className="w-3 h-3" /> Reunião</button>
      </div>

      {loading ? <div className="flex justify-center py-8"><Loader2 className="w-5 h-5 animate-spin text-blue-400" /></div> : (
        <>
          <div className="grid grid-cols-7 gap-1 mb-1">
            {WEEKDAYS.map((d, i) => <div key={i} className="text-xs text-center text-slate-500 font-medium">{d}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {days.map(day => {
              const inds = getIndicators(day);
              const inMonth = isSameMonth(day, currentMonth);
              const today = isToday(day);
              return (
                <button key={day.toISOString()} onClick={() => setSelectedDay(day)} className={cn("aspect-square rounded-lg flex flex-col items-center justify-center text-xs relative transition-colors", inMonth ? "text-slate-200 hover:bg-slate-700/50" : "text-slate-600", today && "bg-blue-600 text-white font-bold hover:bg-blue-500")}>
                  {format(day, "d")}
                  {inds.length > 0 && <div className="flex gap-0.5 mt-0.5">{inds.map(c => <div key={c} className={cn("w-1 h-1 rounded-full", INDICATOR_COLORS[c])} />)}</div>}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-3 mt-3 flex-wrap text-xs text-slate-400">
            <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-red-500" /> Atrasada</span>
            <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-orange-500" /> Pendente</span>
            <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-blue-500" /> Reunião</span>
            <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-emerald-500" /> Concluída</span>
          </div>
        </>
      )}

      {selectedDay && <DayActivitiesDialog day={selectedDay} tasks={tasks} meetings={meetings} onClose={() => setSelectedDay(null)} />}
      <MeetingScheduler open={schedulerOpen} onClose={() => setSchedulerOpen(false)} user={user} />
    </div>
  );
}