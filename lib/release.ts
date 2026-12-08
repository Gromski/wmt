// release.ts — pure release logic (rounds, positions, prompts, arm angle,
// listen links, liner lines). RED stub: signatures only, wrong on purpose.

export type RoundGroup<T> = {
  key: string;
  label: string;
  round: number | null;
  tracks: T[];
};

export function groupRounds<T extends { position: number }>(
  _tracks: T[],
  _roundSize: number,
): RoundGroup<T>[] {
  return [];
}

export function roundPrompts(_theme: string, _rounds: number): string[] | null {
  return [];
}

export function armDegrees(_i: number, _n: number): number {
  return Number.NaN;
}

export function positionLine(
  _i: number,
  _n: number,
  _position: number,
  _roundSize: number,
): string {
  return "";
}

export type ListenLink = {
  kind: "apple" | "youtube";
  label: "Listen on Apple Music" | "Listen on YouTube";
  href: string;
};

export function listenLink(_t: {
  appleId: string | null;
  youtubeUrl: string | null;
}): ListenLink | null {
  return { kind: "apple", label: "Listen on Apple Music", href: "" };
}

export type LinerLine = {
  initials: string;
  name: string;
  picks: number;
  minutes: number;
  artists: string[];
};

export function linerNoteLines(
  _tracks: {
    initials: string | null;
    pickerName: string | null;
    artistName: string;
    durationMs: number | null;
  }[],
  _pickOrder: string[],
): LinerLine[] {
  return [];
}
