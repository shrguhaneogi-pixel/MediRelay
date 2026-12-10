export type LogLevel = 'info' | 'warn' | 'error';

export interface LogPayload {
  route: string;
  requestId?: string;
  durationMs?: number;
  status?: number;
  meta?: Record<string, unknown>;
}

export interface StructuredLogEntry {
  timestamp: string;
  level: LogLevel;
  route: string;
  requestId: string;
  durationMs: number;
  status: number;
  meta: Record<string, unknown>;
}

function emit(level: LogLevel, message: string, payload: LogPayload): void {
  const entry: StructuredLogEntry & { message: string } = {
    timestamp: new Date().toISOString(),
    level,
    route: payload.route,
    requestId: payload.requestId ?? 'system',
    durationMs: payload.durationMs ?? 0,
    status: payload.status ?? 200,
    meta: payload.meta ?? {},
    message,
  };

  const serialized = JSON.stringify(entry);
  if (level === 'error') {
    console.error(serialized);
  } else if (level === 'warn') {
    console.warn(serialized);
  } else {
    console.info(serialized);
  }
}

export const logger = {
  info(message: string, payload: LogPayload): void {
    emit('info', message, payload);
  },
  warn(message: string, payload: LogPayload): void {
    emit('warn', message, payload);
  },
  error(message: string, payload: LogPayload): void {
    emit('error', message, payload);
  },
};
