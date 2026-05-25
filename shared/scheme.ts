type SchemeSymbol = {
  kind: "symbol";
  name: string;
};

type SchemeBuiltin = {
  kind: "builtin";
  name: string;
  fn: (args: SchemeValue[], ctx: EvalContext) => SchemeValue;
};

type SchemeClosure = {
  kind: "closure";
  name?: string;
  params: string[];
  body: SchemeExpression[];
  env: Environment;
};

export type SchemeValue = number | boolean | SchemeSymbol | SchemeValue[] | SchemeBuiltin | SchemeClosure;
type SchemeExpression = number | boolean | SchemeSymbol | SchemeExpression[];

type EvalContext = {
  steps: number;
  limit: number;
  deadlineAtMs?: number;
};

type EvaluationOptions = {
  stepLimit?: number;
  timeoutMs?: number;
  deadlineAtMs?: number;
};

const TIMEOUT_MESSAGE = "The shipboard interpreter exceeded the 10 second safety limit. Try a smaller or terminating solution.";

export class Environment {
  private bindings = new Map<string, SchemeValue>();

  constructor(private readonly parent?: Environment) {}

  define(name: string, value: SchemeValue): SchemeValue {
    this.bindings.set(name, value);
    return value;
  }

  lookup(name: string): SchemeValue {
    if (this.bindings.has(name)) {
      return this.bindings.get(name) as SchemeValue;
    }

    if (this.parent) {
      return this.parent.lookup(name);
    }

    throw new Error("Unknown identifier: " + name);
  }

  has(name: string): boolean {
    if (this.bindings.has(name)) {
      return true;
    }

    return this.parent ? this.parent.has(name) : false;
  }
}

function symbol(name: string): SchemeSymbol {
  return { kind: "symbol", name };
}

function isSymbol(value: SchemeExpression | SchemeValue, name?: string): value is SchemeSymbol {
  return typeof value === "object" && value !== null && !Array.isArray(value) && "kind" in value && value.kind === "symbol" && (name ? value.name === name : true);
}

function isBuiltin(value: SchemeValue): value is SchemeBuiltin {
  return typeof value === "object" && value !== null && !Array.isArray(value) && "kind" in value && value.kind === "builtin";
}

function isClosure(value: SchemeValue): value is SchemeClosure {
  return typeof value === "object" && value !== null && !Array.isArray(value) && "kind" in value && value.kind === "closure";
}

export function isCallable(value: SchemeValue | undefined): value is SchemeBuiltin | SchemeClosure {
  return Boolean(value && (isBuiltin(value) || isClosure(value)));
}

function isTruthy(value: SchemeValue): boolean {
  return value !== false;
}

function tick(ctx: EvalContext, amount = 1) {
  ctx.steps += amount;
  if (ctx.steps > ctx.limit) {
    throw new Error("The shipboard interpreter ran out of wind. Try a smaller or terminating solution.");
  }

  ensureWithinDeadline(ctx);
}

function ensureWithinDeadline(ctx: EvalContext) {
  if (ctx.deadlineAtMs !== undefined && Date.now() > ctx.deadlineAtMs) {
    throw new Error(TIMEOUT_MESSAGE);
  }
}

function checkLinearDeadline(ctx: EvalContext, index: number) {
  if ((index & 255) === 0) {
    ensureWithinDeadline(ctx);
  }
}

function createEvalContext(defaultStepLimit: number, options?: EvaluationOptions): EvalContext {
  return {
    steps: 0,
    limit: options?.stepLimit ?? defaultStepLimit,
    deadlineAtMs: options?.deadlineAtMs ?? (options?.timeoutMs !== undefined ? Date.now() + options.timeoutMs : undefined)
  };
}

function parseProgram(source: string): SchemeExpression[] {
  const tokens = tokenize(source);
  const expressions: SchemeExpression[] = [];

  while (tokens.length > 0) {
    expressions.push(readExpression(tokens));
  }

  return expressions;
}

function tokenize(source: string): string[] {
  const tokens: string[] = [];
  let index = 0;

  while (index < source.length) {
    const char = source[index];

    if (char === ";") {
      while (index < source.length && source[index] !== "\n") {
        index += 1;
      }
      continue;
    }

    if (/\s/.test(char)) {
      index += 1;
      continue;
    }

    if (char === "(" || char === ")" || char === "'") {
      tokens.push(char);
      index += 1;
      continue;
    }

    let end = index;
    while (end < source.length) {
      const current = source[end];
      if (/\s/.test(current) || current === "(" || current === ")" || current === "'" || current === ";") {
        break;
      }
      end += 1;
    }

    tokens.push(source.slice(index, end));
    index = end;
  }

  return tokens;
}

function readExpression(tokens: string[]): SchemeExpression {
  const token = tokens.shift();
  if (!token) {
    throw new Error("Unexpected end of input.");
  }

  if (token === "(") {
    const list: SchemeExpression[] = [];
    while (tokens[0] !== ")") {
      if (tokens.length === 0) {
        throw new Error("Missing closing parenthesis.");
      }
      list.push(readExpression(tokens));
    }
    tokens.shift();
    return list;
  }

  if (token === ")") {
    throw new Error("Unexpected closing parenthesis.");
  }

  if (token === "'") {
    return [symbol("quote"), readExpression(tokens)];
  }

  return atomFromToken(token);
}

function atomFromToken(token: string): SchemeExpression {
  if (token === "#t") {
    return true;
  }

  if (token === "#f") {
    return false;
  }

  if (/^-?\d+(\.\d+)?$/.test(token)) {
    return Number(token);
  }

  return symbol(token);
}

function expectList(value: SchemeValue, name: string): SchemeValue[] {
  if (!Array.isArray(value)) {
    throw new Error(name + " expects a list.");
  }

  return value;
}

function expectNumber(value: SchemeValue, name: string): number {
  if (typeof value !== "number") {
    throw new Error(name + " expects numbers.");
  }

  return value;
}

function expectSymbol(value: SchemeValue, name: string): SchemeSymbol {
  if (!isSymbol(value)) {
    throw new Error(name + " expects a symbol.");
  }

  return value;
}

function expectArity(name: string, args: SchemeValue[], minimum: number, maximum = minimum) {
  if (args.length < minimum || args.length > maximum) {
    if (minimum === maximum) {
      throw new Error(name + " expects " + minimum + " argument" + (minimum === 1 ? "" : "s") + ".");
    }
    throw new Error(name + " expects between " + minimum + " and " + maximum + " arguments.");
  }
}

function makeBuiltin(name: string, fn: (args: SchemeValue[], ctx: EvalContext) => SchemeValue): SchemeBuiltin {
  return { kind: "builtin", name, fn };
}

export function createGlobalEnvironment(): Environment {
  const env = new Environment();

  env.define("+", makeBuiltin("+", (args) => args.reduce((total, value) => total + expectNumber(value, "+"), 0)));
  env.define("*", makeBuiltin("*", (args) => args.reduce((total, value) => total * expectNumber(value, "*"), 1)));
  env.define("-", makeBuiltin("-", (args) => {
    expectArity("-", args, 1, Number.POSITIVE_INFINITY);
    const [first, ...rest] = args.map((value) => expectNumber(value, "-"));
    return rest.length === 0 ? -first : rest.reduce((total, value) => total - value, first);
  }));
  env.define("/", makeBuiltin("/", (args) => {
    expectArity("/", args, 1, Number.POSITIVE_INFINITY);
    const [first, ...rest] = args.map((value) => expectNumber(value, "/"));
    if (rest.length === 0) {
      return 1 / first;
    }
    return rest.reduce((total, value) => total / value, first);
  }));
  env.define("=", makeBuiltin("=", compareNumbers("=", (left, right) => left === right)));
  env.define("<", makeBuiltin("<", compareNumbers("<", (left, right) => left < right)));
  env.define(">", makeBuiltin(">", compareNumbers(">", (left, right) => left > right)));
  env.define("<=", makeBuiltin("<=", compareNumbers("<=", (left, right) => left <= right)));
  env.define(">=", makeBuiltin(">=", compareNumbers(">=", (left, right) => left >= right)));
  env.define("not", makeBuiltin("not", (args) => {
    expectArity("not", args, 1);
    return !isTruthy(args[0]);
  }));
  env.define("zero?", makeBuiltin("zero?", (args) => {
    expectArity("zero?", args, 1);
    return expectNumber(args[0], "zero?") === 0;
  }));
  env.define("positive?", makeBuiltin("positive?", (args) => {
    expectArity("positive?", args, 1);
    return expectNumber(args[0], "positive?") > 0;
  }));
  env.define("negative?", makeBuiltin("negative?", (args) => {
    expectArity("negative?", args, 1);
    return expectNumber(args[0], "negative?") < 0;
  }));
  env.define("number?", makeBuiltin("number?", (args) => {
    expectArity("number?", args, 1);
    return typeof args[0] === "number";
  }));
  env.define("boolean?", makeBuiltin("boolean?", (args) => {
    expectArity("boolean?", args, 1);
    return typeof args[0] === "boolean";
  }));
  env.define("symbol?", makeBuiltin("symbol?", (args) => {
    expectArity("symbol?", args, 1);
    return isSymbol(args[0]);
  }));
  env.define("list?", makeBuiltin("list?", (args) => {
    expectArity("list?", args, 1);
    return Array.isArray(args[0]);
  }));
  env.define("null?", makeBuiltin("null?", (args) => {
    expectArity("null?", args, 1);
    return Array.isArray(args[0]) && args[0].length === 0;
  }));
  env.define("pair?", makeBuiltin("pair?", (args) => {
    expectArity("pair?", args, 1);
    return Array.isArray(args[0]) && args[0].length > 0;
  }));
  env.define("list", makeBuiltin("list", (args) => args.slice()));
  env.define("cons", makeBuiltin("cons", (args) => {
    expectArity("cons", args, 2);
    return [args[0], ...expectList(args[1], "cons")];
  }));
  env.define("car", makeBuiltin("car", (args) => {
    expectArity("car", args, 1);
    const list = expectList(args[0], "car");
    if (list.length === 0) {
      throw new Error("car cannot take the first item from an empty list.");
    }
    return list[0];
  }));
  env.define("cdr", makeBuiltin("cdr", (args) => {
    expectArity("cdr", args, 1);
    const list = expectList(args[0], "cdr");
    if (list.length === 0) {
      throw new Error("cdr cannot take the rest of an empty list.");
    }
    return list.slice(1);
  }));
  env.define("append", makeBuiltin("append", (args, ctx) => {
    const result: SchemeValue[] = [];
    args.forEach((value, listIndex) => {
      checkLinearDeadline(ctx, listIndex);
      const list = expectList(value, "append");
      list.forEach((item, itemIndex) => {
        checkLinearDeadline(ctx, itemIndex);
        result.push(item);
      });
    });
    return result;
  }));
  env.define("length", makeBuiltin("length", (args) => {
    expectArity("length", args, 1);
    return expectList(args[0], "length").length;
  }));
  env.define("reverse", makeBuiltin("reverse", (args, ctx) => {
    expectArity("reverse", args, 1);
    const list = expectList(args[0], "reverse");
    const result: SchemeValue[] = [];
    for (let index = list.length - 1; index >= 0; index -= 1) {
      checkLinearDeadline(ctx, list.length - 1 - index);
      result.push(list[index]);
    }
    return result;
  }));
  env.define("eq?", makeBuiltin("eq?", (args) => {
    expectArity("eq?", args, 2);
    return shallowEqual(args[0], args[1]);
  }));
  env.define("equal?", makeBuiltin("equal?", (args, ctx) => {
    expectArity("equal?", args, 2);
    return equalSchemeValues(args[0], args[1], ctx);
  }));

  return env;
}

function compareNumbers(name: string, comparator: (left: number, right: number) => boolean) {
  return (args: SchemeValue[]): SchemeValue => {
    expectArity(name, args, 2, Number.POSITIVE_INFINITY);
    const numbers = args.map((value) => expectNumber(value, name));
    for (let index = 0; index < numbers.length - 1; index += 1) {
      if (!comparator(numbers[index], numbers[index + 1])) {
        return false;
      }
    }
    return true;
  };
}

function shallowEqual(left: SchemeValue, right: SchemeValue): boolean {
  if (typeof left === "number" || typeof left === "boolean") {
    return left === right;
  }

  if (isSymbol(left) && isSymbol(right)) {
    return left.name === right.name;
  }

  return left === right;
}

function evaluate(expression: SchemeExpression, env: Environment, ctx: EvalContext): SchemeValue {
  tick(ctx);

  if (typeof expression === "number" || typeof expression === "boolean") {
    return expression;
  }

  if (isSymbol(expression)) {
    return env.lookup(expression.name);
  }

  if (!Array.isArray(expression) || expression.length === 0) {
    throw new Error("Cannot evaluate an empty list.");
  }

  const [head, ...rest] = expression;

  if (isSymbol(head, "quote")) {
    expectExpressionCount("quote", rest, 1);
    return rest[0] as SchemeValue;
  }

  if (isSymbol(head, "if")) {
    expectExpressionCount("if", rest, 2, 3);
    const test = evaluate(rest[0], env, ctx);
    return evaluate(isTruthy(test) ? rest[1] : (rest[2] ?? false), env, ctx);
  }

  if (isSymbol(head, "cond")) {
    for (const clause of rest) {
      if (!Array.isArray(clause) || clause.length === 0) {
        throw new Error("cond expects non-empty clauses.");
      }

      const [testExpression, ...body] = clause;
      if (isSymbol(testExpression, "else")) {
        if (body.length === 0) {
          throw new Error("cond else clauses need a result expression.");
        }
        return evaluateSequence(body, env, ctx);
      }

      const testResult = evaluate(testExpression, env, ctx);
      if (isTruthy(testResult)) {
        return body.length === 0 ? testResult : evaluateSequence(body, env, ctx);
      }
    }

    return false;
  }

  if (isSymbol(head, "define")) {
    if (rest.length < 2) {
      throw new Error("define expects a name and a value.");
    }

    const target = rest[0];
    if (isSymbol(target)) {
      return env.define(target.name, evaluate(rest[1], env, ctx));
    }

    if (Array.isArray(target) && target.length > 0 && isSymbol(target[0])) {
      const params = target.slice(1).map((parameter) => {
        if (!isSymbol(parameter)) {
          throw new Error("Function parameters must be symbols.");
        }
        return parameter.name;
      });

      const closure: SchemeClosure = {
        kind: "closure",
        name: target[0].name,
        params,
        body: rest.slice(1),
        env
      };

      return env.define(target[0].name, closure);
    }

    throw new Error("define needs either a symbol or a function signature.");
  }

  if (isSymbol(head, "lambda")) {
    if (rest.length < 2) {
      throw new Error("lambda expects parameters and a body.");
    }

    const parameters = rest[0];
    if (!Array.isArray(parameters)) {
      throw new Error("lambda parameters must be listed inside parentheses.");
    }

    return {
      kind: "closure",
      params: parameters.map((parameter) => {
        if (!isSymbol(parameter)) {
          throw new Error("lambda parameters must be symbols.");
        }
        return parameter.name;
      }),
      body: rest.slice(1),
      env
    };
  }

  if (isSymbol(head, "begin")) {
    return evaluateSequence(rest, env, ctx);
  }

  if (isSymbol(head, "and")) {
    let result: SchemeValue = true;
    for (const item of rest) {
      result = evaluate(item, env, ctx);
      if (!isTruthy(result)) {
        return false;
      }
    }
    return result;
  }

  if (isSymbol(head, "or")) {
    for (const item of rest) {
      const result = evaluate(item, env, ctx);
      if (isTruthy(result)) {
        return result;
      }
    }
    return false;
  }

  if (isSymbol(head, "let")) {
    if (rest.length < 2) {
      throw new Error("let expects bindings and a body.");
    }

    const bindings = rest[0];
    if (!Array.isArray(bindings)) {
      throw new Error("let bindings must be a list.");
    }

    const local = new Environment(env);
    for (const binding of bindings) {
      if (!Array.isArray(binding) || binding.length !== 2 || !isSymbol(binding[0])) {
        throw new Error("let bindings must look like (name value).");
      }
      local.define(binding[0].name, evaluate(binding[1], env, ctx));
    }

    return evaluateSequence(rest.slice(1), local, ctx);
  }

  const procedure = evaluate(head, env, ctx);
  const args = rest.map((item) => evaluate(item, env, ctx));
  return applyProcedure(procedure, args, ctx);
}

function evaluateSequence(expressions: SchemeExpression[], env: Environment, ctx: EvalContext): SchemeValue {
  if (expressions.length === 0) {
    return false;
  }

  let result: SchemeValue = false;
  for (const expression of expressions) {
    result = evaluate(expression, env, ctx);
  }
  return result;
}

function applyProcedure(procedure: SchemeValue, args: SchemeValue[], ctx: EvalContext): SchemeValue {
  tick(ctx);

  if (isBuiltin(procedure)) {
    return procedure.fn(args, ctx);
  }

  if (isClosure(procedure)) {
    if (args.length !== procedure.params.length) {
      throw new Error((procedure.name ?? "lambda") + " expects " + procedure.params.length + " argument" + (procedure.params.length === 1 ? "" : "s") + ".");
    }

    const local = new Environment(procedure.env);
    procedure.params.forEach((parameter, index) => {
      local.define(parameter, args[index]);
    });
    if (procedure.name) {
      local.define(procedure.name, procedure);
    }
    return evaluateSequence(procedure.body, local, ctx);
  }

  throw new Error("Tried to call something that is not a procedure.");
}

function expectExpressionCount(name: string, expressions: SchemeExpression[], minimum: number, maximum = minimum) {
  if (expressions.length < minimum || expressions.length > maximum) {
    if (minimum === maximum) {
      throw new Error(name + " expects " + minimum + " expression" + (minimum === 1 ? "" : "s") + ".");
    }
    throw new Error(name + " expects between " + minimum + " and " + maximum + " expressions.");
  }
}

export function loadProgram(source: string, options?: EvaluationOptions): { env: Environment; result: SchemeValue } {
  const expressions = parseProgram(source);
  if (expressions.length === 0) {
    throw new Error("The deck log is blank. Write some Scheme before you cast off.");
  }

  const env = createGlobalEnvironment();
  const ctx = createEvalContext(20000, options);
  const result = evaluateSequence(expressions, env, ctx);
  return { env, result };
}

export function evaluateSource(source: string, options?: EvaluationOptions): SchemeValue {
  return loadProgram(source, options).result;
}

export function runExpression(source: string, env: Environment, options?: EvaluationOptions): SchemeValue {
  const expressions = parseProgram(source);
  if (expressions.length !== 1) {
    throw new Error("Expected exactly one test expression.");
  }

  const ctx = createEvalContext(12000, options);
  return evaluate(expressions[0], env, ctx);
}

export function getBinding(env: Environment, name: string): SchemeValue | undefined {
  return env.has(name) ? env.lookup(name) : undefined;
}

export function equalSchemeValues(left: SchemeValue, right: SchemeValue, ctx?: EvalContext): boolean {
  if (typeof left === "number" || typeof left === "boolean") {
    return left === right;
  }

  if (isSymbol(left) && isSymbol(right)) {
    return left.name === right.name;
  }

  if (Array.isArray(left) && Array.isArray(right)) {
    if (left.length !== right.length) {
      return false;
    }

    for (let index = 0; index < left.length; index += 1) {
      if (ctx) {
        checkLinearDeadline(ctx, index);
      }
      if (!equalSchemeValues(left[index], right[index], ctx)) {
        return false;
      }
    }

    return true;
  }

  return false;
}

export function formatSchemeValue(value: SchemeValue): string {
  if (typeof value === "number") {
    return String(value);
  }

  if (typeof value === "boolean") {
    return value ? "#t" : "#f";
  }

  if (isSymbol(value)) {
    return value.name;
  }

  if (Array.isArray(value)) {
    return "(" + value.map((item) => formatSchemeValue(item)).join(" ") + ")";
  }

  return "<procedure>";
}

export function readSymbol(name: string): SchemeValue {
  return symbol(name);
}
