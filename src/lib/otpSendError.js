export default function otpSendError(data = {}, status) {
  if (data.error === "unauthorized" || status === 401) {
    return "A sessão expirou. Saia e inicie sessão novamente para solicitar o código.";
  }
  if (data.error === "rate_limited" || status === 429) {
    const seconds = Math.max(1, Math.ceil(Number(data.retry_after) || 60));
    return `Aguarde ${seconds} segundos antes de solicitar outro código.`;
  }
  if (["bounced", "spam"].includes(data.reason)) {
    return "O envio para este e-mail está bloqueado. Contacte o administrador para verificar o endereço.";
  }
  if (data.reason === "unsubscribed") {
    return "O serviço de e-mail recusou o envio. Contacte o administrador para verificar a receção de mensagens da conta.";
  }
  if (data.error === "email_failed") {
    return "Não foi possível enviar o e-mail com o código. Aguarde e tente reenviar.";
  }
  return "Não foi possível solicitar o código. Verifique a ligação e tente reenviar.";
}