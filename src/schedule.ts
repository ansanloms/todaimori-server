import { Cron } from "croner";

// croner が解釈できる式かを見る。判定は croner に任せる。
// 次の発火が求まらない式も受け付ける。その式は発火しない。
export function isValidSchedule(pattern: string): boolean {
  try {
    new Cron(pattern, { paused: true, mode: "5-part" }).stop();
    return true;
  } catch {
    return false;
  }
}
