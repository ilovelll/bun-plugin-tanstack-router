import {
  __toESM,
  useNavigate,
  require_jsx_dev_runtime
} from "./chunk-fdw3wqjw.js";

// bun-tsr-split:bun-tsr-split:/home/hatch/workspace/goals/bun-plugin-tanstack-router/bun-plugin-tanstack-router/examples/full/src/routes/forbidden.tsx?group=component
var jsx_dev_runtime = __toESM(require_jsx_dev_runtime());
var component = ForbiddenComponent;
function ForbiddenComponent() {
  const navigate = useNavigate();
  return /* @__PURE__ */ jsx_dev_runtime.jsxDEV("div", {
    children: [
      /* @__PURE__ */ jsx_dev_runtime.jsxDEV("h1", {
        children: "403 Forbidden"
      }, undefined, false, undefined, this),
      /* @__PURE__ */ jsx_dev_runtime.jsxDEV("p", {
        children: "requirePermission redirected you here. Sign in as admin to open /admin."
      }, undefined, false, undefined, this),
      /* @__PURE__ */ jsx_dev_runtime.jsxDEV("button", {
        onClick: () => void navigate({ to: "/" }),
        children: "Back home"
      }, undefined, false, undefined, this)
    ]
  }, undefined, true, undefined, this);
}
export {
  component
};
