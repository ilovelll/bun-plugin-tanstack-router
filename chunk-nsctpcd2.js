import {
  __toESM,
  getRouteApi,
  Outlet,
  require_jsx_dev_runtime
} from "./chunk-fdw3wqjw.js";

// bun-tsr-split:bun-tsr-split:/home/hatch/workspace/goals/bun-plugin-tanstack-router/bun-plugin-tanstack-router/examples/full/src/routes/_app.tsx?group=component
var jsx_dev_runtime = __toESM(require_jsx_dev_runtime());
var Route = Object.assign(getRouteApi("/_app"), { fullPath: "/" });
var component = AppLayout;
function AppLayout() {
  const { session } = Route.useRouteContext();
  return /* @__PURE__ */ jsx_dev_runtime.jsxDEV("main", {
    children: [
      /* @__PURE__ */ jsx_dev_runtime.jsxDEV("p", {
        style: { color: "#666" },
        children: [
          "_app layout · signed in as ",
          session.user,
          " · permissions:",
          " ",
          session.permissions.join(", ")
        ]
      }, undefined, true, undefined, this),
      /* @__PURE__ */ jsx_dev_runtime.jsxDEV(Outlet, {}, undefined, false, undefined, this)
    ]
  }, undefined, true, undefined, this);
}
export {
  component
};
