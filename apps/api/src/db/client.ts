import postgres from "postgres";

export function createDb(url: string) {
  return postgres(url, { connect_timeout: 5 });
}

export type Db = ReturnType<typeof createDb>;
