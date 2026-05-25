export type PuzzleExample = {
  label: string;
  expression: string;
  expected: string;
};

export type PublicPuzzle = {
  id: string;
  title: string;
  chapter: string;
  objective: string;
  narrative: string;
  functionName: string;
  starterCode: string;
  examples: PuzzleExample[];
  tips: string[];
};

export type RouteStopState = {
  id: string;
  name: string;
  description: string;
  status: "passed" | "current" | "ahead" | "landfall";
};

export type GameState = {
  title: string;
  subtitle: string;
  solvedCount: number;
  totalPuzzles: number;
  reachedLand: boolean;
  currentStopName: string;
  distanceToLand: string;
  route: RouteStopState[];
  completedTitles: string[];
  shipLog: string[];
  interpreterNotes: string[];
  currentPuzzle: PublicPuzzle | null;
};

export type SubmissionResult = {
  ok: boolean;
  advanced: boolean;
  reachedLand: boolean;
  puzzleTitle?: string;
  message: string;
  detail?: string;
  failedExpression?: string;
  expected?: string;
  actual?: string;
};
