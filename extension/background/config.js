/**
 * Constantes de configuração da Extensão Chrome Gemini Bridge.
 */
import { BACKEND_PORT } from "./ports.js";
export const API_BASE_URL = `http://127.0.0.1:${BACKEND_PORT}`;
export const ALARM_NAME = "poll_gemini_queue";
export const POLL_INTERVAL_MINUTES = 0.5; // 30 segundos
export const HTTP_TIMEOUT_MS = 5000;
export const GEMINI_URL = "https://gemini.google.com/app";

// Configurações de Resiliência & Watchdog (REL-01, REL-02)
export const MAX_TASK_DURATION_MS = 35 * 60 * 1000; // 35 minutos de tempo global máximo
export const HEARTBEAT_TIMEOUT_MS = 3 * 60 * 1000; // 3 minutos sem heartbeats em pesquisa ativa
export const API_MAX_RETRIES = 3;
export const API_RETRY_DELAY_MS = (typeof process !== "undefined" && (process?.env?.NODE_TEST || process?.argv?.includes("--test"))) ? 10 : 1000;
