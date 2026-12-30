/**
 * Modelo institucional centralizado de PowerPoint — SIGMA-MECTS, SA.
 * Reproduz a identidade visual de referência (cabeçalho com logo, rodapé com
 * numeração e tagline, capa e slide de encerramento) e é reutilizado por todos
 * os módulos que exportam relatórios .pptx. Não altera dados nem lógica de
 * negócio: apenas padroniza a apresentação visual.
 */
import pptxgen from "pptxgenjs";

export const SIGMA_PPT_THEME = {
  PRIMARY: "213773",       // azul institucional (capa, títulos, linhas)
  BRAND: "51689A",         // faixa de cabeçalho
  WHITE: "FFFFFF",
  LIGHT_BG: "F5F7FA",
  DARK: "0F172A",
  TEXT: "2B395A",
  SLATE: "64748B",
  BORDER: "E2E8F0",
  MUTED_LIGHT: "CBD5E1",
  FONT: "Inter",
  LOGO: "https://media.base44.com/images/public/6996fba6fde677717ea5bea4/611ef03f8_MECTS1.jpg",
  CHART_COLORS: ["213773", "3B82F6", "F59E0B", "EF4444", "22C55E", "A855F7", "EC4899", "14B8A6"],
  TAGLINE: "Inovação digital, Impacto real",
};

const W = 13.33;
const H = 7.5;

// Pré-carregamento resiliente do logo como data URL (base64). Evita que o
// addImage com path remoto rebente o writeFile no browser por CORS/network.
// Se o fetch falhar, o logo é simplesmente omitido — o .pptx é sempre gerado.
let _logoDataPromise = null;
function ensureLogoData() {
  if (_logoDataPromise) return _logoDataPromise;
  _logoDataPromise = (async () => {
    try {
      const res = await fetch(SIGMA_PPT_THEME.LOGO, { mode: "cors" });
      if (!res.ok) return null;
      const blob = await res.blob();
      return await new Promise((resolve) => {
        const fr = new FileReader();
        fr.onload = () => resolve(fr.result);
        fr.onerror = () => resolve(null);
        fr.readAsDataURL(blob);
      });
    } catch {
      return null;
    }
  })();
  return _logoDataPromise;
}

/**
 * Cria o estado do gerador (pptx + meta + registo de slides para numeração).
 * meta: { reportTitle, reportType, periodLabel, periodRange, generatedAt,
 *         generatedBy, siteLabel, filters:{corridor}, contextLabel, coverTotals }
 */
export function createSigmaPptState(meta = {}) {
  const pptx = new pptxgen();
  pptx.defineLayout({ name: "sigma-wide", width: W, height: H });
  pptx.layout = "sigma-wide";
  pptx.author = "SIGMA-MECTS, SA";
  pptx.company = "SIGMA-MECTS, SA";
  pptx.subject = meta.reportTitle || "Relatório SIGMA";
  return { pptx, meta, slides: [] };
}

function siteLabelFromMeta(meta) {
  if (meta.contextLabel) return meta.contextLabel;
  if (meta.siteLabel) return meta.siteLabel;
  const c = meta.filters?.corridor;
  return c && c !== "all" ? `Corredor ${c}` : "Todos os Corredores / Geral";
}

/** Slide de capa institucional. */
export function addSigmaCover(state, meta) {
  const { pptx } = state;
  const t = SIGMA_PPT_THEME;
  const m = meta || state.meta;
  const slide = pptx.addSlide();
  slide.background = { color: t.PRIMARY };

  slide.addText("SIGMA-MECTS, SA", { x: 0.5, y: 1.7, w: 12.33, h: 0.9, fontSize: 40, bold: true, color: t.WHITE, align: "center", fontFace: t.FONT });
  slide.addText("Sistema Integrado de Gestão e Manutenção", { x: 0.5, y: 2.55, w: 12.33, h: 0.4, fontSize: 16, color: t.MUTED_LIGHT, align: "center", fontFace: t.FONT });
  slide.addText(m.reportTitle || "Relatório", { x: 0.5, y: 3.2, w: 12.33, h: 0.6, fontSize: 28, color: t.WHITE, align: "center", fontFace: t.FONT });
  if (m.periodLabel) slide.addText(m.periodLabel, { x: 0.5, y: 3.85, w: 12.33, h: 0.4, fontSize: 18, color: t.MUTED_LIGHT, align: "center", fontFace: t.FONT });
  if (m.periodRange) slide.addText(m.periodRange, { x: 0.5, y: 4.25, w: 12.33, h: 0.4, fontSize: 15, color: "94A3B8", align: "center", fontFace: t.FONT });
  slide.addText(`Site / Região: ${siteLabelFromMeta(m)}`, { x: 0.5, y: 4.65, w: 12.33, h: 0.3, fontSize: 13, color: "94A3B8", align: "center", fontFace: t.FONT });

  if (m.coverTotals && m.coverTotals.length) {
    slide.addText(m.coverTotals.join("   |   "), { x: 0.5, y: 5.2, w: 12.33, h: 0.4, fontSize: 13, color: t.MUTED_LIGHT, align: "center", fontFace: t.FONT });
  }
  slide.addText(`Gerado em: ${m.generatedAt || ""}  |  Por: ${m.generatedBy || ""}`, { x: 0.5, y: 6.4, w: 12.33, h: 0.4, fontSize: 12, color: "64748B", align: "center", fontFace: t.FONT });

  state.slides.push({ slide, type: "cover", logoPos: { x: 5.92, y: 0.7, w: 1.5, h: 0.9 } });
  return slide;
}

/**
 * Slide de conteúdo com cabeçalho institucional (logo + marca + contexto),
 * título e linha de acento. Devolve o slide para o módulo adicionar o seu
 * conteúdo (KPIs, gráficos, tabelas, texto). O rodapé e o logo são aplicados
 * no final por saveSigmaPpt.
 */
export function addSigmaContentSlide(state, title, opts = {}) {
  const { pptx, meta } = state;
  const t = SIGMA_PPT_THEME;
  const slide = pptx.addSlide();
  slide.background = { color: t.WHITE };

  // Cabeçalho
  slide.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: W, h: 0.5, fill: { color: t.BRAND } });
  slide.addText("SIGMA-MECTS, SA", { x: 0.78, y: 0.07, w: 5, h: 0.36, fontSize: 12, bold: true, color: t.WHITE, fontFace: t.FONT, valign: "middle" });
  slide.addText(siteLabelFromMeta(meta), { x: 6.5, y: 0.07, w: 6.63, h: 0.36, fontSize: 10, color: t.MUTED_LIGHT, align: "right", fontFace: t.FONT, valign: "middle" });

  // Título + linha de acento
  slide.addText(title, { x: 0.5, y: 0.62, w: 12.33, h: 0.5, fontSize: 24, bold: true, color: t.PRIMARY, fontFace: t.FONT });
  slide.addShape(pptx.ShapeType.rect, { x: 0.5, y: 1.15, w: 12.33, h: 0.03, fill: { color: t.BRAND } });

  if (opts.subtitle) {
    slide.addText(opts.subtitle, { x: 0.5, y: 1.22, w: 12.33, h: 0.3, fontSize: 12, italics: true, color: t.SLATE, fontFace: t.FONT });
  }

  state.slides.push({ slide, type: "content", logoPos: { x: 0.2, y: 0.08, w: 0.5, h: 0.34 } });
  return slide;
}

/** Slide de encerramento institucional. */
export function addSigmaClosing(state) {
  const { pptx } = state;
  const t = SIGMA_PPT_THEME;
  const slide = pptx.addSlide();
  slide.background = { color: t.PRIMARY };
  slide.addText("OBRIGADO!", { x: 0.5, y: 2.4, w: 12.33, h: 1, fontSize: 44, bold: true, color: t.WHITE, align: "center", fontFace: t.FONT });
  slide.addText("Inovação Digital, Impacto Real", { x: 0.5, y: 3.5, w: 12.33, h: 0.6, fontSize: 20, color: t.MUTED_LIGHT, align: "center", fontFace: t.FONT });
  slide.addText("SIGMA-MECTS, SA", { x: 0.5, y: 4.3, w: 12.33, h: 0.5, fontSize: 18, bold: true, color: t.WHITE, align: "center", fontFace: t.FONT });
  state.slides.push({ slide, type: "closing" });
  return slide;
}

/**
 * Aplica o logo (data URL), o rodapé (tagline + numeração) a todos os slides e
 * grava o ficheiro .pptx. Devolve a promise de writeFile.
 */
export async function saveSigmaPpt(state, fileName) {
  const { pptx, slides } = state;
  const t = SIGMA_PPT_THEME;
  const total = slides.length;

  // Garante o logo como data URL antes de gravar (robusto contra CORS/network).
  const logoData = await ensureLogoData();

  slides.forEach((entry, idx) => {
    const pageNum = idx + 1;
    const isDark = entry.type === "cover" || entry.type === "closing";
    const footerColor = isDark ? t.MUTED_LIGHT : t.SLATE;

    if (entry.logoPos && logoData) {
      entry.slide.addImage({
        data: logoData,
        x: entry.logoPos.x, y: entry.logoPos.y, w: entry.logoPos.w, h: entry.logoPos.h,
        sizing: { type: "contain", w: entry.logoPos.w, h: entry.logoPos.h },
      });
    }

    entry.slide.addText(`${t.TAGLINE}  ·  SIGMA-MECTS, SA`, { x: 0.5, y: 7.12, w: 9.5, h: 0.3, fontSize: 9, color: footerColor, fontFace: t.FONT, valign: "middle" });
    entry.slide.addText(`${pageNum} / ${total}`, { x: 11.5, y: 7.12, w: 1.33, h: 0.3, fontSize: 9, color: footerColor, align: "right", fontFace: t.FONT, valign: "middle" });
  });

  return pptx.writeFile({ fileName });
}