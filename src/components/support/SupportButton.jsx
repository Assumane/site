import { useState } from "react";
import { Headset } from "lucide-react";
import TicketDialog from "./TicketDialog";
import TicketDetail from "./TicketDetail";

export default function SupportButton({ user, currentPageName }) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState(null);

  if (!user) return null;

  return (
    <>
      <button
        onClick={() => setDialogOpen(true)}
        title="Suporte Técnico"
        className="fixed bottom-24 right-6 z-50 w-12 h-12 rounded-full bg-blue-600 hover:bg-blue-700 shadow-lg flex items-center justify-center transition-transform hover:scale-110 ring-4 ring-blue-600/20"
      >
        <Headset className="w-5 h-5 text-white" />
      </button>

      <TicketDialog
        open={dialogOpen && !selectedTicket}
        onClose={() => setDialogOpen(false)}
        onSelectTicket={setSelectedTicket}
        user={user}
        currentPageName={currentPageName}
      />

      <TicketDetail
        ticket={selectedTicket}
        open={!!selectedTicket}
        onClose={() => setSelectedTicket(null)}
        user={user}
      />
    </>
  );
}