import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import {
  MessageSquare, Users, Hash, Phone, Video, Calendar, FolderOpen, Bell, Pin, Search,
  Loader2, Sparkles, ChevronRight
} from "lucide-react";
import { cn } from "@/lib/utils";
import ChatTab from "@/components/communication/ChatTab";
import TeamsTab from "@/components/communication/TeamsTab";
import ChannelsTab from "@/components/communication/ChannelsTab";
import CallsTab from "@/components/communication/CallsTab";
import MeetingsTab from "@/components/communication/MeetingsTab";
import CalendarTab from "@/components/communication/CalendarTab";
import FilesTab from "@/components/communication/FilesTab";
import NotificationsTab from "@/components/communication/NotificationsTab";
import PinnedMessagesTab from "@/components/communication/PinnedMessagesTab";
import SearchTab from "@/components/communication/SearchTab";

const NAV_GROUPS = [
  {
    label: "Comunicação",
    items: [
      { key: "chat", label: "Chat", icon: MessageSquare, color: "text-blue-500", bg: "bg-blue-500" },
      { key: "calls", label: "Chamadas", icon: Phone, color: "text-green-500", bg: "bg-green-500" },
      { key: "meetings", label: "Reuniões", icon: Video, color: "text-purple-500", bg: "bg-purple-500" },
    ],
  },
  {
    label: "Organização",
    items: [
      { key: "teams", label: "Equipas", icon: Users, color: "text-indigo-500", bg: "bg-indigo-500" },
      { key: "channels", label: "Canais", icon: Hash, color: "text-cyan-500", bg: "bg-cyan-500" },
      { key: "calendar", label: "Calendário", icon: Calendar, color: "text-amber-500", bg: "bg-amber-500" },
    ],
  },
  {
    label: "Conteúdo",
    items: [
      { key: "files", label: "Ficheiros", icon: FolderOpen, color: "text-orange-500", bg: "bg-orange-500" },
      { key: "pinned", label: "Fixadas", icon: Pin, color: "text-yellow-500", bg: "bg-yellow-500" },
      { key: "search", label: "Pesquisa", icon: Search, color: "text-slate-500", bg: "bg-slate-500" },
    ],
  },
  {
    label: "Sistema",
    items: [
      { key: "notifications", label: "Notificações", icon: Bell, color: "text-red-500", bg: "bg-red-500" },
    ],
  },
];

const ALL_ITEMS = NAV_GROUPS.flatMap(g => g.items);
const TAB_CONTENT = {
  chat: ChatTab, teams: TeamsTab, channels: ChannelsTab, calls: CallsTab,
  meetings: MeetingsTab, calendar: CalendarTab, files: FilesTab,
  notifications: NotificationsTab, pinned: PinnedMessagesTab, search: SearchTab,
};

export default function CommunicationCenter() {
  const [activeTab, setActiveTab] = useState("chat");
  const [user, setUser] = useState(null);

  useEffect(() => { base44.auth.me().then(setUser).catch(() => {}); }, []);

  if (!user) return <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-blue-400" /></div>;

  const ActiveComponent = TAB_CONTENT[activeTab];
  const activeItem = ALL_ITEMS.find(t => t.key === activeTab);

  return (
    <div className="min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Header */}
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white drop-shadow flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-lg">
                <Sparkles className="w-5 h-5 text-white" />
              </div>
              Comunicação e Colaboração
            </h1>
            <p className="text-slate-300 text-sm mt-1 ml-12">Plataforma unificada de comunicação da SIGMA-MECTS, SA</p>
          </div>
          <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400">
            <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
            Sistema online
          </div>
        </div>

        {/* Main layout: sidebar + content */}
        <div className="flex gap-4">
          {/* Sidebar */}
          <aside className="w-56 flex-shrink-0 hidden lg:block">
            <nav className="bg-white/95 backdrop-blur rounded-2xl shadow-lg border border-slate-100 p-2.5 sticky top-20">
              {NAV_GROUPS.map((group, gi) => (
                <div key={group.label} className={cn(gi > 0 && "mt-3 pt-3 border-t border-slate-100")}>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-3 mb-1.5">{group.label}</p>
                  {group.items.map(item => {
                    const isActive = activeTab === item.key;
                    return (
                      <button key={item.key} onClick={() => setActiveTab(item.key)}
                        className={cn(
                          "w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition-all duration-150 group",
                          isActive
                            ? "bg-slate-100 text-slate-900 shadow-sm"
                            : "text-slate-600 hover:bg-slate-50"
                        )}>
                        <div className={cn(
                          "w-7 h-7 rounded-lg flex items-center justify-center transition-all",
                          isActive ? `${item.bg} text-white shadow-sm` : "bg-slate-100 text-slate-500 group-hover:bg-slate-200"
                        )}>
                          <item.icon className="w-3.5 h-3.5" />
                        </div>
                        <span className="flex-1 text-left">{item.label}</span>
                        {isActive && <ChevronRight className="w-3.5 h-3.5 text-slate-400" />}
                      </button>
                    );
                  })}
                </div>
              ))}
            </nav>
          </aside>

          {/* Mobile horizontal tabs */}
          <div className="lg:hidden w-full">
            <div className="bg-white/95 rounded-2xl shadow-lg border border-slate-100 mb-4 overflow-x-auto">
              <div className="flex p-1.5 gap-1 min-w-max">
                {ALL_ITEMS.map(item => {
                  const isActive = activeTab === item.key;
                  return (
                    <button key={item.key} onClick={() => setActiveTab(item.key)}
                      className={cn(
                        "flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium transition-all whitespace-nowrap",
                        isActive ? "bg-slate-900 text-white shadow" : "text-slate-600 hover:bg-slate-100"
                      )}>
                      <item.icon className="w-3.5 h-3.5" />{item.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Content area */}
          <div className="flex-1 min-w-0">
            {/* Content header bar */}
            <div className="bg-white/95 backdrop-blur rounded-2xl shadow-lg border border-slate-100 mb-4 px-5 py-3 flex items-center gap-3">
              <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center", activeItem.bg, "text-white shadow-sm")}>
                <activeItem.icon className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-800">{activeItem.label}</h2>
                <p className="text-xs text-slate-400">{NAV_GROUPS.find(g => g.items.some(i => i.key === activeTab))?.label}</p>
              </div>
            </div>

            {/* Tab content */}
            <div className="bg-white/95 backdrop-blur rounded-2xl shadow-lg border border-slate-100 p-4">
              <ActiveComponent user={user} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}