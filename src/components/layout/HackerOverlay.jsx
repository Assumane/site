import { useEffect, useRef } from "react";

/**
 * HackerOverlay — renders a subtle Matrix-style rain + scan line on top of everything.
 * Pointer-events: none so it never blocks interaction.
 */
export default function HackerOverlay() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    const chars = "MECTS01アイウエオカキクケコ▓▒░█▄▀◄►▲▼◆◇①②③④⑤ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    const fontSize = 11;
    let cols = Math.floor(canvas.width / fontSize);
    let drops = Array(cols).fill(1);

    let frame = 0;
    const draw = () => {
      frame++;
      // Very faint clear
      ctx.fillStyle = "rgba(3,10,6,0.06)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.font = `${fontSize}px 'Share Tech Mono', monospace`;

      drops.forEach((y, i) => {
        const char = chars[Math.floor(Math.random() * chars.length)];
        const brightness = Math.random();

        if (brightness > 0.97) {
          // bright head
          ctx.fillStyle = "rgba(200,255,220,0.9)";
        } else if (brightness > 0.8) {
          ctx.fillStyle = "rgba(0,255,136,0.35)";
        } else {
          ctx.fillStyle = "rgba(0,255,136,0.1)";
        }

        ctx.fillText(char, i * fontSize, y * fontSize);

        if (y * fontSize > canvas.height && Math.random() > 0.975) {
          drops[i] = 0;
        }
        drops[i]++;
      });

      // Horizontal scan line
      const scanY = ((frame * 1.2) % (canvas.height + 60)) - 30;
      const grad = ctx.createLinearGradient(0, scanY - 20, 0, scanY + 20);
      grad.addColorStop(0, "rgba(0,255,136,0)");
      grad.addColorStop(0.5, "rgba(0,255,136,0.04)");
      grad.addColorStop(1, "rgba(0,255,136,0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, scanY - 20, canvas.width, 40);
    };

    const interval = setInterval(draw, 55);
    return () => {
      clearInterval(interval);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 z-0 pointer-events-none opacity-60"
      aria-hidden="true"
    />
  );
}