// Utilitários para menções (@) no chat — estilo WhatsApp

// Extrai todos os tokens @menção de um texto (token = palavra sem espaços após @)
export function extractMentions(content) {
  if (!content) return [];
  const regex = /@([^\s@]+)/g;
  const matches = [];
  let m;
  while ((m = regex.exec(content)) !== null) {
    matches.push(m[1]);
  }
  return matches;
}

// Primeiro nome (primeira palavra) de um nome completo
export function firstNameOf(name) {
  if (!name) return "";
  return name.trim().split(/\s+/)[0] || "";
}

// Verifica se o utilizador actual foi mencionado (compara primeiro nome e email local part)
export function isMentioned(content, user) {
  if (!content || !user) return false;
  const mentions = extractMentions(content).map(m => m.toLowerCase());
  const fn = firstNameOf(user.full_name).toLowerCase();
  const emailLocal = (user.email || "").split("@")[0].toLowerCase();
  return mentions.some(mn => (fn && mn === fn) || (emailLocal && mn === emailLocal));
}

// Divide o conteúdo em partes: texto normal, menção a outros, menção a mim
export function renderContentWithMentions(content, user) {
  if (!content) return [{ text: "", type: "text" }];
  const regex = /(@[^\s@]+)/g;
  const parts = [];
  let lastIndex = 0;
  let m;
  const fn = firstNameOf(user?.full_name).toLowerCase();
  const emailLocal = (user?.email || "").split("@")[0].toLowerCase();
  while ((m = regex.exec(content)) !== null) {
    if (m.index > lastIndex) {
      parts.push({ text: content.slice(lastIndex, m.index), type: "text" });
    }
    const token = m[1].slice(1).toLowerCase();
    const isMe = (fn && token === fn) || (emailLocal && token === emailLocal);
    parts.push({ text: m[1], type: isMe ? "me" : "mention" });
    lastIndex = m.index + m[1].length;
  }
  if (lastIndex < content.length) {
    parts.push({ text: content.slice(lastIndex), type: "text" });
  }
  return parts;
}

// Detecta contexto de menção enquanto o utilizador escreve (para autocomplete)
// Retorna { start, query } se o cursor estiver logo após @palavra, ou null
export function getMentionContext(text, cursor) {
  if (cursor == null) cursor = text.length;
  const before = text.slice(0, cursor);
  const match = before.match(/@([^\s@]*)$/);
  if (!match) return null;
  return { start: before.length - match[0].length, query: match[1] };
}