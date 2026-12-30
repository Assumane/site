import { useReducedMotion } from "framer-motion";

/**
 * LoginTechOverlay — camada de animação tecnológica transparente, sobreposta
 * ao papel de fundo original do ecrã de login. NÃO toca no fundo, na lógica
 * nem nos elementos de autenticação (pointer-events-none, z abaixo do conteúdo).
 *
 * Contém: partículas digitais luminosas, linhas de conexão de rede inteligente,
 * circuitos electrónicos com fluxo de corrente azul subtil, pacotes de dados em
 * movimento, brilhos de profundidade azul/branco. Respeita prefers-reduced-motion.
 */

// Coordenadas no espaço viewBox 1440×900 (preserveAspectRatio slice).
// Nós enviesados para a esquerda/centro para manter a área do cartão limpa.
const NODES = [
  { x: 120, y: 140, dx: -16, dy: 12, d: 18, delay: 0 },
  { x: 260, y: 88, dx: 14, dy: -10, d: 22, delay: 1.5 },
  { x: 88, y: 300, dx: -12, dy: 14, d: 20, delay: 3 },
  { x: 212, y: 360, dx: 16, dy: -8, d: 24, delay: 0.8 },
  { x: 342, y: 220, dx: 10, dy: 12, d: 19, delay: 2.2 },
  { x: 430, y: 118, dx: -14, dy: 10, d: 23, delay: 4 },
  { x: 380, y: 420, dx: 12, dy: -12, d: 21, delay: 1.2 },
  { x: 520, y: 300, dx: 14, dy: 10, d: 25, delay: 2.8 },
  { x: 612, y: 180, dx: -10, dy: -12, d: 20, delay: 5 },
  { x: 700, y: 360, dx: 12, dy: 12, d: 22, delay: 3.5 },
  { x: 150, y: 560, dx: -14, dy: 10, d: 19, delay: 1 },
  { x: 300, y: 640, dx: 12, dy: -10, d: 24, delay: 4.5 },
  { x: 470, y: 560, dx: 14, dy: 12, d: 21, delay: 2 },
  { x: 620, y: 620, dx: -12, dy: -12, d: 23, delay: 3.2 },
  { x: 760, y: 520, dx: 12, dy: 10, d: 20, delay: 5.5 },
  { x: 880, y: 460, dx: -10, dy: 12, d: 22, delay: 1.8 },
  { x: 1020, y: 300, dx: 12, dy: -10, d: 24, delay: 4.2 },
  { x: 1150, y: 176, dx: -12, dy: 10, d: 20, delay: 2.5 },
];

// Ligações entre nós próximos (rede inteligente).
const LINKS = [
  [0, 1], [0, 2], [1, 4], [2, 3], [3, 4], [3, 6],
  [4, 5], [4, 7], [5, 8], [7, 8], [7, 9], [8, 9],
  [2, 10], [10, 11], [11, 12], [12, 13], [13, 14], [9, 14],
  [14, 15], [15, 16], [16, 17], [8, 16], [6, 12], [5, 1],
];

// Circuitos electrónicos (tracados em ângulo recto) com fluxo de corrente.
const CIRCUITS = [
  "M0,200 H140 V120 H260",
  "M0,700 H200 V600 H360 V520",
  "M140,0 V140 H220 V260",
  "M0,420 H120 V520 H300",
  "M520,0 V120 H640 V260 H760",
  "M0,820 H260 V740 H460",
];

const KEYFRAMES = `
@keyframes sigmaDrift {
  0%,100% { transform: translate(0,0); }
  50% { transform: translate(var(--dx,0), var(--dy,0)); }
}
@keyframes sigmaPulse {
  0%,100% { opacity: 0.22; }
  50% { opacity: 0.75; }
}
@keyframes sigmaFlow {
  to { stroke-dashoffset: -40; }
}
@keyframes sigmaCore {
  0%,100% { opacity: 0.70; }
  50% { opacity: 1; }
}
@keyframes sigmaBlob {
  0%,100% { opacity: 0.18; transform: scale(1); }
  50% { opacity: 0.32; transform: scale(1.15); }
}
@keyframes sigmaBtnGlow {
  0%,100% { box-shadow: 0 0 24px -8px rgba(56,189,248,0.45); }
  50% { box-shadow: 0 0 34px -6px rgba(56,189,248,0.70); }
}
@media (prefers-reduced-motion: reduce) {
  .sigma-anim, .sigma-btn-glow { animation: none !important; }
}
`;

export default function LoginTechOverlay() {
  const reduced = useReducedMotion();
  const drift = (dx, dy, d, delay) =>
    reduced ? undefined : `sigmaDrift ${d}s ease-in-out ${delay}s infinite`;
  const pulse = (delay, d = 5) =>
    reduced ? undefined : `sigmaPulse ${d}s ease-in-out ${delay}s infinite`;
  const core = (delay) =>
    reduced ? undefined : `sigmaCore ${3.2}s ease-in-out ${delay}s infinite`;
  const flow = (delay, d = 3.5) =>
    reduced ? undefined : `sigmaFlow ${d}s linear ${delay}s infinite`;

  return (
    <div className="pointer-events-none absolute inset-0 z-[2] overflow-hidden">
      <style>{KEYFRAMES}</style>

      {/* Brilhos de profundidade azul / branco */}
      <div
        className="sigma-anim absolute -left-24 -top-24 h-[420px] w-[420px] rounded-full blur-[90px]"
        style={{
          background:
            "radial-gradient(circle, rgba(56,189,248,0.42) 0%, rgba(56,189,248,0) 70%)",
          animation: reduced ? undefined : "sigmaBlob 14s ease-in-out infinite",
        }}
      />
      <div
        className="sigma-anim absolute left-1/3 bottom-0 h-[360px] w-[360px] rounded-full blur-[100px]"
        style={{
          background:
            "radial-gradient(circle, rgba(125,211,252,0.34) 0%, rgba(125,211,252,0) 70%)",
          animation: reduced
            ? undefined
            : "sigmaBlob 18s ease-in-out 4s infinite",
        }}
      />
      <div
        className="sigma-anim absolute left-10 top-1/3 h-[300px] w-[300px] rounded-full blur-[110px]"
        style={{
          background:
            "radial-gradient(circle, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0) 70%)",
          animation: reduced
            ? undefined
            : "sigmaBlob 22s ease-in-out 2s infinite",
        }}
      />

      <svg
        className="absolute inset-0 h-full w-full"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="sigmaNodeGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#7dd3fc" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#7dd3fc" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Circuitos electrónicos — fluxo de corrente azul subtil */}
        <g stroke="#3b82f6" strokeWidth="1.4" fill="none" opacity="0.50">
          {CIRCUITS.map((d, i) => (
            <path
              key={`circuit-${i}`}
              className="sigma-anim"
              d={d}
              strokeDasharray="5 9"
              style={{ animation: flow(i * 0.6, 3.5 + (i % 3) * 0.6) }}
            />
          ))}
        </g>

        {/* Ligações da rede inteligente — pulso de opacidade */}
        <g stroke="#67e8f9" strokeWidth="1.2" opacity="0.45">
          {LINKS.map(([a, b], i) => (
            <line
              key={`link-${i}`}
              className="sigma-anim"
              x1={NODES[a].x}
              y1={NODES[a].y}
              x2={NODES[b].x}
              y2={NODES[b].y}
              style={{ animation: pulse(i * 0.35, 4 + (i % 4)) }}
            />
          ))}
        </g>

        {/* Nós — partículas digitais luminosas com deriva suave.
            O <g> exterior fixa a posição; o <g> interior aplica apenas a
            deriva (o keyframe anima transform, pelo que tem de ser separado
            da posição base para não reposicionar o nó para 0,0). */}
        {NODES.map((n, i) => (
          <g key={`node-${i}`} transform={`translate(${n.x} ${n.y})`}>
            <g
              className="sigma-anim"
              style={{
                "--dx": `${n.dx}px`,
                "--dy": `${n.dy}px`,
                animation: drift(n.dx, n.dy, n.d, n.delay),
              }}
            >
              <circle r="9" fill="url(#sigmaNodeGlow)" opacity="0.95" />
              <circle
                r="2.2"
                fill="#e0f2fe"
                className="sigma-anim"
                style={{ animation: core(i * 0.3) }}
              />
            </g>
          </g>
        ))}

        {/* Pacotes de dados — pequenos elementos em movimento ao longo de circuitos */}
        {!reduced &&
          CIRCUITS.slice(0, 4).map((d, i) => (
            <circle key={`pkt-${i}`} r="2.1" fill="#a5f3fc" opacity="0.85">
              <animateMotion
                dur={`${6 + i * 1.4}s`}
                repeatCount="indefinite"
                path={d}
                begin={`${i * 1.2}s`}
              />
            </circle>
          ))}
      </svg>
    </div>
  );
}