import {
  __toESM,
  require_jsx_dev_runtime
} from "./chunk-fdw3wqjw.js";

// bun-tsr-split:bun-tsr-split:/home/hatch/workspace/goals/bun-plugin-tanstack-router/bun-plugin-tanstack-router/examples/full/src/routes/_app.admin.tsx?group=component
var jsx_dev_runtime = __toESM(require_jsx_dev_runtime());
var component = AdminComponent;
function AdminComponent() {
  return /* @__PURE__ */ jsx_dev_runtime.jsxDEV("div", {
    children: [
      /* @__PURE__ */ jsx_dev_runtime.jsxDEV("h1", {
        children: "Admin"
      }, undefined, false, undefined, this),
      /* @__PURE__ */ jsx_dev_runtime.jsxDEV("p", {
        children: "You have the admin permission, so requirePermission let you through."
      }, undefined, false, undefined, this)
    ]
  }, undefined, true, undefined, this);
}
export {
  component
};
