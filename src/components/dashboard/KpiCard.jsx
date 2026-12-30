import { cn } from "@/lib/utils";

export default function KpiCard({ title, value, subtitle, icon: Icon, color = "blue", glitching }) {
  const colors = {
    blue: { bg: "bg-blue-500/20", text: "text-blue-300", val: "text-blue-100", border: "border-blue-500/20" },
    green: { bg: "bg-emerald-500/20", text: "text-emerald-300", val: "text-emerald-100", border: "border-emerald-500/20" },
    purple: { bg: "bg-purple-500/20", text: "text-purple-300", val: "text-purple-100", border: "border-purple-500/20" },
    orange: { bg: "bg-orange-500/20", text: "text-orange-300", val: "text-orange-100", border: "border-orange-500/20" },
    red: { bg: "bg-red-500/20", text: "text-red-300", val: "text-red-100", border: "border-red-500/20" }
  };
  const c = colors[color] || colors.blue;

  return (
    <div className={cn(
      "backdrop-blur-md border p-5 flex flex-col gap-3 shadow-lg rounded-[64px] opacity-90",
      c.border,
      glitching && "glitch-border"
    )}>
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-300 text-right">{title}</p>
        <div className={`p-2 rounded-xl ${c.bg}`}>
          <Icon className={`w-5 h-5 ${c.text}`} />
        </div>
      </div>
      <p className={cn("text-4xl font-bold text-[hsl(var(--sidebar-ring))]", c.val, glitching && "glitch-value")}>{value}</p>
      {subtitle && <p className="text-xs text-slate-400">{subtitle}</p>}
    </div>);

}