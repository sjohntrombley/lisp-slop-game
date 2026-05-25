import { capsule, mutation, query, string, table } from "lakebed/server";
import type { SubmissionResult } from "../shared/game";
import { buildGameState, judgePuzzleSolution, PUZZLES, ROUTE_STOPS } from "../shared/puzzles";

function getSolvedCount(ctx: {
  auth: { userId: string };
  db: {
    voyageProgress: {
      where: (field: "ownerId", value: string) => {
        orderBy: (field: "createdAt", direction: "asc" | "desc") => {
          all: () => Array<{ puzzleId: string }>;
        };
      };
    };
  };
}): number {
  const progress = ctx.db.voyageProgress.where("ownerId", ctx.auth.userId).orderBy("createdAt", "asc").all();
  const solved = new Set(progress.map((entry) => entry.puzzleId));

  let count = 0;
  while (count < PUZZLES.length && solved.has(PUZZLES[count].id)) {
    count += 1;
  }

  return count;
}

export default capsule({
  name: "Lost in a Sea of Parentheses",

  schema: {
    voyageProgress: table({
      puzzleId: string(),
      ownerId: string()
    })
  },

  queries: {
    gameState: query((ctx) => buildGameState(getSolvedCount(ctx)))
  },

  mutations: {
    submitSolution: mutation((ctx, source: string): SubmissionResult => {
      const solvedCount = getSolvedCount(ctx);
      if (solvedCount >= PUZZLES.length) {
        return {
          ok: true,
          advanced: false,
          reachedLand: true,
          message: "You are already ashore.",
          detail: "The lighthouse is steady and there are no more puzzles between you and the dunes."
        };
      }

      const puzzle = PUZZLES[solvedCount];
      const judged = judgePuzzleSolution(puzzle, source);
      if (!judged.ok) {
        return {
          ok: false,
          advanced: false,
          reachedLand: false,
          puzzleTitle: puzzle.title,
          message: judged.message,
          detail: "Adjust your Scheme and catch the next wave.",
          failedExpression: judged.failedExpression,
          expected: judged.expected,
          actual: judged.actual
        };
      }

      ctx.db.voyageProgress.insert({
        ownerId: ctx.auth.userId,
        puzzleId: puzzle.id
      });

      const nextSolvedCount = solvedCount + 1;
      const reachedLand = nextSolvedCount >= PUZZLES.length;

      return {
        ok: true,
        advanced: true,
        reachedLand,
        puzzleTitle: puzzle.title,
        message: reachedLand
          ? "Landfall. The last parentheses balanced and the harbor opened."
          : "Course held. " + ROUTE_STOPS[nextSolvedCount].name + " is now off the bow.",
        detail: reachedLand
          ? ROUTE_STOPS[ROUTE_STOPS.length - 1].description
          : ROUTE_STOPS[nextSolvedCount].description
      };
    })
  }
});
