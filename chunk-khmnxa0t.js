import {
  __toESM,
  Outlet,
  require_jsx_dev_runtime
} from "./chunk-fdw3wqjw.js";

// bun-tsr-split:bun-tsr-split:/home/hatch/workspace/goals/bun-plugin-tanstack-router/bun-plugin-tanstack-router/examples/full/src/routes/_app.posts.tsx?group=component
var jsx_dev_runtime = __toESM(require_jsx_dev_runtime());
var component = PostsLayout;
function PostsLayout() {
  return /* @__PURE__ */ jsx_dev_runtime.jsxDEV("section", {
    children: [
      /* @__PURE__ */ jsx_dev_runtime.jsxDEV("h1", {
        children: "Posts"
      }, undefined, false, undefined, this),
      /* @__PURE__ */ jsx_dev_runtime.jsxDEV(Outlet, {}, undefined, false, undefined, this)
    ]
  }, undefined, true, undefined, this);
}
export {
  component
};
