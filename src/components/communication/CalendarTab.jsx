import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Badge } from "@/components/ui/badge";
import { ChevronLeft, ChevronRight, Calendar, Video, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

const MONTHS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const DAYS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

export default function CalendarTab({ user }) {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(null);

  const { data: meetings = [], isLoading } = useQuery({
    queryKey: ["calendarMeetings"],
    queryFn: () => base44.entities.Meeting.list("-start_time"),
  });

  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();
  const firstDay = new Date(year, month, 1);
  const startDayIndex = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const meetingsByDate = {};
  meetings.forEach(m => {
    if (!m.start_time) return;
    const d = new Date(m.start_time);
    if (d.getFullYear() === year && d.getMonth() === month) {
      const day = d.getDate();
      if (!meetingsByDate[day]) meetingsByDate[day] = [];
      meetingsByDate[day].push(m);
    }
  });

  const cells = [];
  for (let i = 0; i < startDayIndex; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const prevMonth = () => setCurrentMonth(new Date(year, month - 1, 1));
  const nextMonth = () => setCurrentMonth(new Date(year, month + 1, 1));
  const selectedMeetings = selectedDate ? (meetingsByDate[selectedDate] || []) : [];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-slate-800 flex items-center gap-2"><Calendar className="w-5 h-5 text-blue-600" />{MONTHS[month]} {year}</h3>
        <div className="flex gap-1">
          <button onClick={prevMonth} className="p-2 rounded-lg hover:bg-slate-100"><ChevronLeft className="w-4 h-4" /></button>
          <button onClick={nextMonth} className="p-2 rounded-lg hover:bg-slate-100"><ChevronRight className="w-4 h-4" /></button>
        </div>
      </div>
      {isLoading ? (
        <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 animate-spin text-blue-400" /></div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2">
            <div className="grid grid-cols-7 gap-1 mb-1">
              {DAYS.map(d => <div key={d} className="text-xs font-semibold text-slate-500 text-center py-1">{d}</div>)}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {cells.map((day, i) => (
                <button key={i} onClick={() => day && setSelectedDate(day)} disabled={!day}
                  className={cn("aspect-square rounded-lg text-sm border transition-colors",
                    !day && "border-transparent cursor-default",
                    day && selectedDate === day && "bg-blue-600 text-white border-blue-600",
                    day && selectedDate !== day && "border-slate-200 hover:bg-slate-50 text-slate-700",
                    day && meetingsByDate[day] && selectedDate !== day && "bg-blue-50 border-blue-200")}>
                  {day && <span className="flex flex-col items-center">
                    {day}
                    {meetingsByDate[day] && <span className="w-1 h-1 rounded-full bg-blue-500 mt-0.5" />}
                  </span>}
                </button>
              ))}
            </div>
          </div>
          <div className="bg-slate-50 rounded-xl border border-slate-200 p-3">
            <p className="text-sm font-semibold text-slate-700 mb-2">{selectedDate ? `${selectedDate} de ${MONTHS[month]}` : "Seleccione um dia"}</p>
            {selectedMeetings.length === 0 ? <p className="text-xs text-slate-400">Sem reuniões neste dia.</p> : (
              <div className="space-y-2">
                {selectedMeetings.map(m => (
                  <div key={m.id} className="bg-white rounded-lg border border-slate-200 p-2">
                    <div className="flex items-center gap-1.5">
                      <Video className="w-3.5 h-3.5 text-purple-600" />
                      <span className="text-sm font-medium text-slate-800">{m.title}</span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">{m.start_time ? new Date(m.start_time).toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" }) : "—"} · {m.host_name}</p>
                    {m.objective && <p className="text-xs text-slate-400 mt-0.5">{m.objective}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}