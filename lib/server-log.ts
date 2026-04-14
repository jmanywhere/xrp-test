type LogLevel = "INFO" | "WARN" | "ERROR";

function writeLog(level: LogLevel, message: string, meta?: Record<string, unknown>) {
  const timestamp = new Date().toISOString();
  const details = meta ? ` ${JSON.stringify(meta)}` : "";
  process.stdout.write(`[${timestamp}] [${level}] ${message}${details}\n`);
}

export function logInfo(message: string, meta?: Record<string, unknown>) {
  writeLog("INFO", message, meta);
}

export function logWarn(message: string, meta?: Record<string, unknown>) {
  writeLog("WARN", message, meta);
}

export function logError(message: string, meta?: Record<string, unknown>) {
  writeLog("ERROR", message, meta);
}
