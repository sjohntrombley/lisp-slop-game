import type { GameState, PublicPuzzle } from "./game";
import { equalSchemeValues, evaluateSource, formatSchemeValue, getBinding, isCallable, loadProgram, runExpression } from "./scheme";

type HiddenTest = {
  label: string;
  expression: string;
  expected: string;
};

type PuzzleDefinition = PublicPuzzle & {
  tests: HiddenTest[];
};

export const ROUTE_STOPS = [
  {
    id: "open-water",
    name: "Open Water",
    description: "You wake in a skiff with no coast in sight, surrounded by swells and unmatched parentheses."
  },
  {
    id: "kelp-run",
    name: "Kelp Run",
    description: "The first Scheme proof trims your course and parts a lane through floating kelp."
  },
  {
    id: "lantern-reef",
    name: "Lantern Reef",
    description: "Bioluminescent reefs flicker below while the helm starts obeying your code."
  },
  {
    id: "gull-channel",
    name: "Gull Channel",
    description: "A flock of gulls marks a narrower channel where recursion beats the chop."
  },
  {
    id: "mist-wall",
    name: "Mist Wall",
    description: "Only a clean recursive pass through the fog keeps hidden rocks off the keel."
  },
  {
    id: "landfall",
    name: "Sandbar Harbor",
    description: "The lighthouse appears as the final parentheses close cleanly and the surf softens."
  }
] as const;

const INTERPRETER_NOTES = [
  "Shipboard Scheme speaks a focused R5RS core: define, lambda, if, cond, begin, let, quoted symbols, and recursion.",
  "Use #t and #f for booleans, and quote symbols like 'west or lists like '(open close).",
  "Each passing solution moves the skiff one stop closer to shore."
];

const SHIP_LOGS = [
  [
    "The sea is empty in every direction except the one you can reason your way through.",
    "A damp logbook explains the rules: answer each puzzle in Scheme and the current will carry you east."
  ],
  [
    "The bow finally points somewhere intentional.",
    "Kelp trails behind the stern, and the waves stop feeling quite so endless."
  ],
  [
    "Lantern fish pulse under the hull like a tiny REPL waiting for the next expression.",
    "The wind still shifts, but the helm now trusts your conditionals."
  ],
  [
    "Gulls wheel overhead and the water shallows just enough to smell land on the air.",
    "Recursive rhythms settle into the oars."
  ],
  [
    "Mist pushes low across the deck, hiding the harbor mouth behind one final puzzle.",
    "Every parenthesis matters now."
  ],
  [
    "Sand scrapes softly under the hull and the lighthouse steadies your last line of code.",
    "You are no longer lost in a sea of parentheses."
  ]
];

const USER_CODE_TIMEOUT_MS = 10000;

export const PUZZLES: PuzzleDefinition[] = [
  {
    id: "heading-delta",
    title: "Find the Current",
    chapter: "Wake 1",
    objective: "Write (heading-delta east west) so it returns the signed difference east - west.",
    narrative: "A compass shard says the current is really two currents arguing with each other. Measure which one wins.",
    functionName: "heading-delta",
    starterCode: "(define (heading-delta east west)\n  0)",
    examples: [
      {
        label: "east pulls harder",
        expression: "(heading-delta 7 3)",
        expected: "4"
      },
      {
        label: "west drift wins",
        expression: "(heading-delta 2 5)",
        expected: "-3"
      }
    ],
    tips: [
      "You only need define and arithmetic here.",
      "Scheme subtraction already does the exact difference you want."
    ],
    tests: [
      { label: "The bow still drifts west.", expression: "(heading-delta 9 4)", expected: "5" },
      { label: "Equal currents should cancel out.", expression: "(heading-delta 6 6)", expected: "0" },
      { label: "Negative drift still counts.", expression: "(heading-delta -2 3)", expected: "-5" }
    ]
  },
  {
    id: "helm-order",
    title: "Read the Wind",
    chapter: "Wake 2",
    objective: "Write (helm-order wind) so it returns 'port for 'west, 'starboard for 'east, and 'steady for anything else.",
    narrative: "The tiller only understands three orders. Give the skiff the right symbol for each wind.",
    functionName: "helm-order",
    starterCode: "(define (helm-order wind)\n  'steady)",
    examples: [
      {
        label: "west wind",
        expression: "(helm-order 'west)",
        expected: "port"
      },
      {
        label: "calm water",
        expression: "(helm-order 'calm)",
        expected: "steady"
      }
    ],
    tips: [
      "cond and eq? make a good compass pair.",
      "Quoted symbols like 'west are values, not strings."
    ],
    tests: [
      { label: "An east wind should swing the bow right.", expression: "(helm-order 'east)", expected: "'starboard" },
      { label: "West wind should still mean port.", expression: "(helm-order 'west)", expected: "'port" },
      { label: "Unknown wind should hold steady.", expression: "(helm-order 'squall)", expected: "'steady" }
    ]
  },
  {
    id: "buoy-count",
    title: "Count the Buoys",
    chapter: "Wake 3",
    objective: "Write (buoy-count markers) so it returns how many items are in the list.",
    narrative: "A safe channel is marked by buoys, but the chart is smudged. Recursively count every marker before you row on.",
    functionName: "buoy-count",
    starterCode: "(define (buoy-count markers)\n  (if (null? markers)\n      0\n      1))",
    examples: [
      {
        label: "three markers",
        expression: "(buoy-count '(red green blue))",
        expected: "3"
      },
      {
        label: "empty water",
        expression: "(buoy-count '())",
        expected: "0"
      }
    ],
    tips: [
      "Check the empty list first.",
      "For the recursive case, count one item and then continue with (cdr markers)."
    ],
    tests: [
      { label: "The reef channel needs every marker counted.", expression: "(buoy-count '(north south east west))", expected: "4" },
      { label: "A lone buoy still counts.", expression: "(buoy-count '(solo))", expected: "1" },
      { label: "The empty chart should stay empty.", expression: "(buoy-count '())", expected: "0" }
    ]
  },
  {
    id: "clear-fog",
    title: "Cut Through the Fog",
    chapter: "Wake 4",
    objective: "Write (clear-fog course) so it removes every 'fog symbol and keeps the remaining markers in order.",
    narrative: "Mist rolls low across the water. Strip the fog markers from the course list before the rocks do it for you.",
    functionName: "clear-fog",
    starterCode: "(define (clear-fog course)\n  (cond\n    ((null? course) '())\n    ((eq? (car course) 'fog) '())\n    (else course)))",
    examples: [
      {
        label: "fog on both sides",
        expression: "(clear-fog '(fog buoy fog harbor))",
        expected: "(buoy harbor)"
      },
      {
        label: "clear chart",
        expression: "(clear-fog '(reef lane star))",
        expected: "(reef lane star)"
      }
    ],
    tips: [
      "Use cons when you want to keep the current item.",
      "If the head is 'fog, recurse on the rest without consing it back."
    ],
    tests: [
      { label: "Fog should vanish from the middle of the list too.", expression: "(clear-fog '(harbor fog bell fog shore))", expected: "'(harbor bell shore)" },
      { label: "All fog means no visible markers remain.", expression: "(clear-fog '(fog fog fog))", expected: "'()" },
      { label: "Clear courses should stay untouched.", expression: "(clear-fog '(north east south))", expected: "'(north east south)" }
    ]
  },
  {
    id: "balanced-course",
    title: "Balance the Parentheses",
    chapter: "Wake 5",
    objective: "Write (balanced-course? course) so it returns #t only when a list of 'open and 'close markers never drops below zero depth and finishes at zero.",
    narrative: "The harbor gate is a lock that opens only for balanced waves of parentheses. One bad close and the sea claims the answer.",
    functionName: "balanced-course?",
    starterCode: "(define (balanced-course? course)\n  (define (loop remaining depth)\n    #f)\n  (loop course 0))",
    examples: [
      {
        label: "already balanced",
        expression: "(balanced-course? '(open close open close))",
        expected: "#t"
      },
      {
        label: "closing too early",
        expression: "(balanced-course? '(close open))",
        expected: "#f"
      }
    ],
    tips: [
      "A helper with both the remaining list and the current depth makes this easier.",
      "If depth goes negative at any point, the answer is immediately #f."
    ],
    tests: [
      { label: "The gate should open for properly nested water.", expression: "(balanced-course? '(open open close close))", expected: "#t" },
      { label: "An unfinished opening should stay unbalanced.", expression: "(balanced-course? '(open open close))", expected: "#f" },
      { label: "A leading close should fail instantly.", expression: "(balanced-course? '(close close open))", expected: "#f" }
    ]
  }
];

function toPublicPuzzle(puzzle: PuzzleDefinition): PublicPuzzle {
  return {
    id: puzzle.id,
    title: puzzle.title,
    chapter: puzzle.chapter,
    objective: puzzle.objective,
    narrative: puzzle.narrative,
    functionName: puzzle.functionName,
    starterCode: puzzle.starterCode,
    examples: puzzle.examples,
    tips: puzzle.tips
  };
}

export function buildGameState(solvedCount: number): GameState {
  const safeSolvedCount = Math.max(0, Math.min(solvedCount, PUZZLES.length));
  const reachedLand = safeSolvedCount >= PUZZLES.length;
  const currentStopIndex = reachedLand ? ROUTE_STOPS.length - 1 : safeSolvedCount;

  return {
    title: "Lost in a Sea of Parentheses",
    subtitle: "Sail east from the middle of open water by solving nautical R5RS Scheme puzzles.",
    solvedCount: safeSolvedCount,
    totalPuzzles: PUZZLES.length,
    reachedLand,
    currentStopName: ROUTE_STOPS[currentStopIndex].name,
    distanceToLand: reachedLand
      ? "Dry sand underfoot."
      : PUZZLES.length - safeSolvedCount === 1
        ? "1 puzzle wake from shore."
        : String(PUZZLES.length - safeSolvedCount) + " puzzle wakes from shore.",
    route: ROUTE_STOPS.map((stop, index) => ({
      id: stop.id,
      name: stop.name,
      description: stop.description,
      status: reachedLand && index === ROUTE_STOPS.length - 1
        ? "landfall"
        : index < safeSolvedCount
          ? "passed"
          : index === safeSolvedCount
            ? "current"
            : "ahead"
    })),
    completedTitles: PUZZLES.slice(0, safeSolvedCount).map((puzzle) => puzzle.title),
    shipLog: SHIP_LOGS[currentStopIndex],
    interpreterNotes: INTERPRETER_NOTES,
    currentPuzzle: reachedLand ? null : toPublicPuzzle(PUZZLES[safeSolvedCount])
  };
}

export function judgePuzzleSolution(puzzle: PuzzleDefinition, source: string):
  | { ok: true }
  | { ok: false; message: string; failedExpression?: string; expected?: string; actual?: string } {
  if (!source.trim()) {
    return {
      ok: false,
      message: "The logbook is blank. Write some Scheme before you catch the next wave."
    };
  }

  if (source.length > 5000) {
    return {
      ok: false,
      message: "That submission is larger than the shipboard interpreter can safely test."
    };
  }

  try {
    const deadlineAtMs = Date.now() + USER_CODE_TIMEOUT_MS;
    const { env } = loadProgram(source, { stepLimit: 24000, deadlineAtMs });
    const binding = getBinding(env, puzzle.functionName);

    if (!binding || !isCallable(binding)) {
      return {
        ok: false,
        message: "I could not find a procedure named " + puzzle.functionName + ". Define that function before submitting."
      };
    }

    for (const test of puzzle.tests) {
      const actual = runExpression(test.expression, env, { stepLimit: 14000, deadlineAtMs });
      const expected = evaluateSource(test.expected, { stepLimit: 2000 });

      if (!equalSchemeValues(actual, expected)) {
        return {
          ok: false,
          message: test.label,
          failedExpression: test.expression,
          expected: formatSchemeValue(expected),
          actual: formatSchemeValue(actual)
        };
      }
    }

    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "A rogue wave hit the interpreter."
    };
  }
}
