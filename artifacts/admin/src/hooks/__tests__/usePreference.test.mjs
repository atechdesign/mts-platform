import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import ts from "typescript";

const __dirname = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);

function installBrowserGlobals() {
  const listeners = new Map();
  const store = new Map();

  class TestCustomEvent {
    constructor(type, init = {}) {
      this.type = type;
      this.detail = init.detail;
    }
  }

  const localStorage = {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
  };

  const window = {
    localStorage,
    addEventListener(type, handler) {
      const current = listeners.get(type) || new Set();
      current.add(handler);
      listeners.set(type, current);
    },
    removeEventListener(type, handler) {
      listeners.get(type)?.delete(handler);
    },
    dispatchEvent(event) {
      const current = listeners.get(event.type) || new Set();
      current.forEach((handler) => handler(event));
      return true;
    },
  };

  globalThis.CustomEvent = TestCustomEvent;
  globalThis.localStorage = localStorage;
  globalThis.window = window;

  return {
    cleanup() {
      delete globalThis.CustomEvent;
      delete globalThis.localStorage;
      delete globalThis.window;
      delete globalThis.fetch;
    },
  };
}

function createHookRuntime({ queryData, queryClient } = {}) {
  const componentState = new Map();
  let activeState = null;
  let hookIndex = 0;

  const runtime = {
    render(id, fn) {
      if (!componentState.has(id)) componentState.set(id, []);
      activeState = componentState.get(id);
      hookIndex = 0;
      try {
        return fn();
      } finally {
        activeState = null;
      }
    },
    react: {
      useState(initialValue) {
        const state = activeState;
        const index = hookIndex;
        hookIndex += 1;
        if (!(index in state)) {
          state[index] =
            typeof initialValue === "function" ? initialValue() : initialValue;
        }
        const setState = (nextValue) => {
          state[index] =
            typeof nextValue === "function" ? nextValue(state[index]) : nextValue;
        };
        return [state[index], setState];
      },
      useEffect(effect) {
        effect();
      },
      useCallback(callback) {
        return callback;
      },
    },
    reactQuery: {
      useQuery() {
        return { data: queryData, isLoading: false };
      },
      useQueryClient() {
        return queryClient || { invalidateQueries() {} };
      },
    },
  };

  return runtime;
}

function loadUsePreference(runtime) {
  const sourcePath = join(__dirname, "../usePreference.ts");
  const source = readFileSync(sourcePath, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      esModuleInterop: true,
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  });

  const module = { exports: {} };
  const requireStub = (specifier) => {
    if (specifier === "react") return runtime.react;
    if (specifier === "@tanstack/react-query") return runtime.reactQuery;
    return require(specifier);
  };

  const run = new Function("module", "exports", "require", outputText);
  run(module, module.exports, requireStub);
  return module.exports.usePreference;
}

test("usePreference updates other hook instances in the same tab", () => {
  const browser = installBrowserGlobals();
  try {
    const runtime = createHookRuntime();
    const usePreference = loadUsePreference(runtime);

    const first = runtime.render("first", () =>
      usePreference("lang", "lo", { localOnly: true }),
    );
    const second = runtime.render("second", () =>
      usePreference("lang", "lo", { localOnly: true }),
    );

    assert.equal(first[0], "lo");
    assert.equal(second[0], "lo");

    first[1]("en");

    assert.equal(
      runtime.render("first", () =>
        usePreference("lang", "lo", { localOnly: true }),
      )[0],
      "en",
    );
    assert.equal(
      runtime.render("second", () =>
        usePreference("lang", "lo", { localOnly: true }),
      )[0],
      "en",
    );
  } finally {
    browser.cleanup();
  }
});

test("usePreference invalidates server preference query only after PUT settles", async () => {
  const browser = installBrowserGlobals();
  try {
    const invalidations = [];
    let resolveFetch;
    const putPromise = new Promise((resolve) => {
      resolveFetch = () => resolve({ ok: true });
    });
    globalThis.fetch = () => putPromise;

    const runtime = createHookRuntime({
      queryClient: {
        invalidateQueries(args) {
          invalidations.push(args);
        },
      },
    });
    const usePreference = loadUsePreference(runtime);

    const [, setPreference] = runtime.render("component", () =>
      usePreference("lang", "lo"),
    );

    setPreference("en");
    assert.equal(invalidations.length, 0);

    resolveFetch();
    await putPromise;
    await Promise.resolve();

    assert.equal(invalidations.length, 1);
    assert.deepEqual(invalidations[0], {
      queryKey: ["/api/user-preferences", "lang"],
    });
  } finally {
    browser.cleanup();
  }
});
