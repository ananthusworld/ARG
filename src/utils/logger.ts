export type LogLevel = "INFO" | "WARN" | "ERROR";

export class JsonLogger {
  info(event: string, payload: Record<string, unknown>): void {
    this.log("INFO", event, payload);
  }

  warn(event: string, payload: Record<string, unknown>): void {
    this.log("WARN", event, payload);
  }

  error(event: string, payload: Record<string, unknown>): void {
    this.log("ERROR", event, payload);
  }

  private log(level: LogLevel, event: string, payload: Record<string, unknown>): void {
    const entry = {
      timestamp: new Date().toISOString(),
      level,
      event,
      ...payload,
    };

    process.stdout.write(`${JSON.stringify(entry)}\n`);
  }
}
