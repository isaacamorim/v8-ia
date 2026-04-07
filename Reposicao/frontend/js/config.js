// js/config.js
// ─────────────────────────────────────────────────────────────
// API_URL inteligente:
//   • localhost / 127.0.0.1 → aponta pro IP interno da VPS
//   • qualquer outro host   → usa o mesmo domínio (relativo)
// ─────────────────────────────────────────────────────────────
const host = window.location.hostname;

const API_URL =
    host === "localhost" ||
        host === "127.0.0.1" ||
        host.startsWith("10.")   // 🔥 REDE INTERNA
        ? "http://10.42.92.77:5000"
        : "";

// Tempo de cache dos produtos em ms (5 min)
const CACHE_TTL = 5 * 60 * 1000;