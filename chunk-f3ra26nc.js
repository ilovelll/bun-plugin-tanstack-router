import {
  __toESM,
  require_react,
  getRouteApi,
  require_jsx_dev_runtime
} from "./chunk-fdw3wqjw.js";

// bun-tsr-split:bun-tsr-split:/home/hatch/workspace/goals/bun-plugin-tanstack-router/bun-plugin-tanstack-router/examples/full/src/routes/_app.posts.$id.tsx?group=errorComponent
var import_react = __toESM(require_react());
var jsx_dev_runtime = __toESM(require_jsx_dev_runtime());
var Route = Object.assign(getRouteApi("/_app/posts/$id"), { fullPath: "/posts/$id" });
var errorComponent = ({ error }) => /* @__PURE__ */ jsx_dev_runtime.jsxDEV("div", {
  children: [
    /* @__PURE__ */ jsx_dev_runtime.jsxDEV("h2", {
      children: "Could not load post"
    }, undefined, false, undefined, this),
    /* @__PURE__ */ jsx_dev_runtime.jsxDEV("p", {
      children: error.message
    }, undefined, false, undefined, this)
  ]
}, undefined, true, undefined, this);
export {
  errorComponent
};
