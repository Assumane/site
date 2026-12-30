import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Phone, Video, Users, Square } from "lucide-react";
import { formatDuration } from "@/lib/fileUtils";

export default function MeetingRoom({ meeting, userName, onEnd }) {
  const [elapsed, setElapsed] = useState(0);
  const startTime = meeting.start_time ? new Date(meeting.start_time).getTime() : Date.now();
  const isAudio = meeting.type === "audio";

  useEffect(() => {
    const timer = setInterval(() => {
      setElapsed(Math.floor((Date.now() - startTime) / 1000));
    }, 1000);
    return () => clearInterval(timer);
  }, [startTime]);

  const jitsiUrl = `https://meet.jit.si/${meeting.jitsi_room}` +
    `#config.prejoinPageEnabled=false` +
    `&config.startWithAudioMuted=false` +
    `&config.startWithVideoMuted=${isAudio}` +
    `&config.disableDeepLinking=true` +
    `&userInfo.displayName=${encodeURIComponent(userName || "Utilizador MECTS")}`;

  return (
    <div className="fixed inset-0 z-[100] bg-black flex flex-col">
      {/* Top bar */}
      <div className="flex items-center justify-between px-4 py-2.5 bg-slate-900 border-b border-slate-700 flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${isAudio ? "bg-amber-500" : "bg-blue-500"}`}>
            {isAudio ? <Phone className="w-4 h-4 text-white" /> : <Video className="w-4 h-4 text-white" />}
          </div>
          <div>
            <p className="text-white font-medium text-sm leading-tight">{meeting.title}</p>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span className="flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                {formatDuration(elapsed)}
              </span>
              <span>·</span>
              <span className="flex items-center gap-1">
                <Users className="w-3 h-3" />
                Reunião de {isAudio ? "áudio" : "vídeo"}
              </span>
            </div>
          </div>
        </div>
        <Button variant="destructive" size="sm" onClick={onEnd} className="flex items-center gap-1.5">
          <Square className="w-3.5 h-3.5 fill-current" />
          Terminar
        </Button>
      </div>

      {/* Jitsi iframe */}
      <iframe
        src={jitsiUrl}
        className="flex-1 w-full border-0"
        allow="camera; microphone; display-capture; fullscreen; clipboard-read; clipboard-write"
        title="Reunião MECTS"
      />
    </div>
  );
}