const call = (t: string, v?: unknown) =>
  (window as any).realFetch(`/api/_db/${t}`, v ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(v) } : undefined)
    .then((r: Response) => r.json());
export const db = {
  insert: (t: string) => ({ values: (v: unknown) => {
    const run = () => call(t, v).then((row: unknown) => [row]);
    return { returning: run, then: (a: any, b: any) => run().then(a, b) };
  } }),
  select: () => ({ from: (t: string) => ({ where: async (c: [string, unknown]) =>
    (await call(t)).filter((r: any) => r[c[0]] === c[1]) }) }),
};
export const eq = (k: string, v: unknown) => [k, v];
export const desc = (k: unknown) => k;
export const scenarios = "scenarios";
export const simulationLogs = "simulation_logs";
export const aspenReferences: any = Object.assign(new String("aspen_references"), { id: "id", isActive: "isActive" });
export const quizAttempts = "quiz_attempts";
