export const TRIGGER_ENTITIES = [
  { key: "Equipment", label: "Gestão de Activos" },
  { key: "Part", label: "Peças" },
  { key: "Technician", label: "Técnicos" },
  { key: "RFQ", label: "Solicitações de Cotação" },
  { key: "DailyReport", label: "Relatório Diário" },
  { key: "Logistics", label: "Logística" },
  { key: "PreventiveMaintenance", label: "Manutenção Preventiva" },
  { key: "Meeting", label: "Reuniões" },
];

export const TRIGGER_TYPES = [
  { key: "entity_created", label: "Registo criado" },
  { key: "entity_updated", label: "Registo actualizado" },
  { key: "entity_deleted", label: "Registo eliminado" },
  { key: "field_changed", label: "Campo alterado" },
  { key: "stock_low", label: "Stock baixo (≤ mínimo)" },
  { key: "scheduled", label: "Agendado (verificação periódica)" },
];

export const CONDITION_OPERATORS = [
  { key: "equals", label: "igual a" },
  { key: "not_equals", label: "diferente de" },
  { key: "greater_than", label: "maior que" },
  { key: "less_than", label: "menor que" },
  { key: "greater_or_equal", label: "maior ou igual a" },
  { key: "less_or_equal", label: "menor ou igual a" },
  { key: "contains", label: "contém" },
  { key: "is_empty", label: "está vazio" },
  { key: "is_not_empty", label: "não está vazio" },
  { key: "days_until", label: "expira em (dias)" },
  { key: "days_since", label: "decorrido há (dias)" },
];

export const ENTITY_FIELDS = {
  Equipment: [
    { key: "name", label: "Nome", type: "string" },
    { key: "equipment_number", label: "Nº Equipamento", type: "string" },
    { key: "corridor", label: "Corredor", type: "enum", options: ["Norte", "Centro", "Sul"] },
    { key: "seal_type", label: "Tipo de Selo", type: "enum", options: ["Granel", "Contentor", "Combustivel"] },
    { key: "supplier", label: "Fabricante", type: "enum", options: ["NUCTECH", "Jointech"] },
    { key: "damage_type", label: "Tipo de Avaria", type: "enum", options: ["cabo-rebentado", "falta-posicionamento-geografico", "problema-leds", "bateria-danificada", "ponta-fixa-movel-danificada", "placa-simcard-danificada", "selo-extraviado", "outro"] },
    { key: "entry_type", label: "Tipo de Entrada", type: "enum", options: ["danificacao-total", "backlog", "por-reparar"] },
    { key: "status", label: "Estado", type: "enum", options: ["normal", "entrada", "por-reparar", "sob-manutencao", "saida", "danificados-totalidade", "backlog", "reparado"] },
    { key: "secondary_status", label: "Estado Secundário", type: "enum", options: ["reparado", "em-teste", "aguarda-pecas", ""] },
    { key: "model", label: "Modelo", type: "string" },
    { key: "serial_number", label: "Nº Série", type: "string" },
    { key: "location", label: "Localização", type: "string" },
    { key: "warranty_expiry", label: "Fim de Garantia", type: "date" },
    { key: "next_maintenance", label: "Próx. Manutenção", type: "date" },
  ],
  Part: [
    { key: "name", label: "Nome", type: "string" },
    { key: "code", label: "Código", type: "string" },
    { key: "material_type", label: "Tipo", type: "enum", options: ["consumivel", "peca"] },
    { key: "current_stock", label: "Stock Actual", type: "number" },
    { key: "min_stock", label: "Stock Mínimo", type: "number" },
    { key: "corridor", label: "Corredor", type: "enum", options: ["Norte", "Centro", "Sul"] },
    { key: "supplier", label: "Fornecedor", type: "string" },
  ],
  Technician: [
    { key: "name", label: "Nome", type: "string" },
    { key: "training_area", label: "Área de Formação", type: "string" },
    { key: "corridor", label: "Corredor", type: "enum", options: ["Norte", "Centro", "Sul"] },
    { key: "status", label: "Estado", type: "enum", options: ["available", "busy", "off_duty"] },
  ],
  RFQ: [
    { key: "rfq_number", label: "Nº RFQ", type: "string" },
    { key: "part_name", label: "Nome da Peça", type: "string" },
    { key: "supplier", label: "Fornecedor", type: "string" },
    { key: "status", label: "Estado", type: "enum", options: ["rascunho", "enviada", "cotacao-recebida", "cancelada", "encerrada"] },
    { key: "type", label: "Tipo", type: "enum", options: ["automatic", "manual"] },
    { key: "corridor", label: "Corredor", type: "enum", options: ["Norte", "Centro", "Sul"] },
  ],
  DailyReport: [
    { key: "date", label: "Data", type: "date" },
    { key: "location", label: "Região", type: "enum", options: ["Norte", "Centro", "Sul"] },
  ],
  Logistics: [
    { key: "delivery_date", label: "Data de Entrega", type: "date" },
    { key: "corridor", label: "Corredor", type: "enum", options: ["Norte", "Centro", "Sul"] },
    { key: "equipment_count", label: "Qtd. Equipamentos", type: "number" },
    { key: "seal_type", label: "Tipo", type: "enum", options: ["Granel", "Contentor", "Combustivel", "Misto"] },
    { key: "status", label: "Estado", type: "enum", options: ["pendente", "em-transito", "aprovado", "entregue", "cancelado"] },
    { key: "approval_status", label: "Aprovação", type: "enum", options: ["pendente", "aprovado", "rejeitado"] },
    { key: "site", label: "Site", type: "string" },
  ],
  PreventiveMaintenance: [
    { key: "title", label: "Título", type: "string" },
    { key: "cycle_type", label: "Ciclo", type: "enum", options: ["daily", "weekly", "monthly", "quarterly", "semiannual", "annual", "custom"] },
    { key: "status", label: "Estado", type: "enum", options: ["active", "overdue", "completed", "paused"] },
    { key: "priority", label: "Prioridade", type: "enum", options: ["low", "medium", "high", "critical"] },
    { key: "next_due_date", label: "Próxima Data", type: "date" },
  ],
  Meeting: [
    { key: "title", label: "Título", type: "string" },
    { key: "type", label: "Tipo", type: "enum", options: ["audio", "video"] },
    { key: "status", label: "Estado", type: "enum", options: ["scheduled", "in_progress", "completed", "cancelled"] },
  ],
};

export const ACTION_TYPES = [
  { key: "send_notification", label: "Enviar Notificação no Chat", icon: "Bell", color: "bg-amber-600" },
  { key: "send_email", label: "Enviar Email", icon: "Mail", color: "bg-blue-600" },
  { key: "create_task", label: "Criar Tarefa de Manutenção", icon: "CheckSquare", color: "bg-purple-600" },
  { key: "create_meeting", label: "Criar Reunião", icon: "Video", color: "bg-indigo-600" },
  { key: "create_rfq", label: "Criar Solicitação de Cotação", icon: "FileText", color: "bg-cyan-600" },
  { key: "create_record", label: "Criar Registo Genérico", icon: "FilePlus", color: "bg-emerald-600" },
  { key: "log_message", label: "Registar Mensagem", icon: "Info", color: "bg-slate-600" },
];

export const ACTION_CONFIGS = {
  send_notification: [
    { key: "room", label: "Sala", type: "select", options: [{ value: "geral", label: "Geral" }, { value: "Norte", label: "Norte" }, { value: "Centro", label: "Centro" }, { value: "Sul", label: "Sul" }] },
    { key: "message", label: "Mensagem", type: "textarea" },
  ],
  send_email: [
    { key: "to_role", label: "Destinatário (Perfil)", type: "select", options: [{ value: "admin", label: "Administradores" }, { value: "gestor", label: "Gestores" }, { value: "tecnico", label: "Técnicos" }] },
    { key: "subject", label: "Assunto", type: "text" },
    { key: "body", label: "Corpo da Mensagem", type: "textarea" },
  ],
  create_task: [
    { key: "title", label: "Título da Tarefa", type: "text" },
    { key: "description", label: "Descrição", type: "textarea" },
    { key: "priority", label: "Prioridade", type: "select", options: [{ value: "low", label: "Baixa" }, { value: "medium", label: "Média" }, { value: "high", label: "Alta" }, { value: "critical", label: "Crítica" }] },
  ],
  create_meeting: [
    { key: "title", label: "Título da Reunião", type: "text" },
    { key: "type", label: "Tipo", type: "select", options: [{ value: "video", label: "Vídeo" }, { value: "audio", label: "Áudio" }] },
  ],
  create_rfq: [
    { key: "part_name", label: "Nome da Peça", type: "text" },
    { key: "supplier", label: "Fornecedor", type: "text" },
    { key: "quantity", label: "Quantidade", type: "number" },
  ],
  create_record: [
    { key: "entity", label: "Entidade", type: "select_entity" },
    { key: "fields_json", label: "Dados (JSON)", type: "textarea", placeholder: '{"title": "Novo registo"}' },
  ],
  log_message: [
    { key: "message", label: "Mensagem", type: "textarea" },
  ],
};