import ref from "../../data/aspen_reference.json";
export default { readFileSync: () => JSON.stringify(ref), join: (...a: string[]) => a.join("/") };
