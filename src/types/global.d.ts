declare const process: {
  env: Record<string, string | undefined>;
  stdout: { write(chunk: string): void };
  stderr: { write(chunk: string): void };
  exitCode?: number;
  once(event: "SIGINT" | "SIGTERM", listener: () => void): void;
};
