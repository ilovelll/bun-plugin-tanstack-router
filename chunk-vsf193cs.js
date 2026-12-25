import {
  __toESM,
  useNavigate,
  require_jsx_dev_runtime
} from "./chunk-fdw3wqjw.js";

// bun-tsr-split:bun-tsr-split:/home/hatch/workspace/goals/bun-plugin-tanstack-router/bun-plugin-tanstack-router/examples/full/src/routes/_app.index.tsx?group=component
var jsx_dev_runtime = __toESM(require_jsx_dev_runtime());
var component = IndexComponent;
function IndexComponent() {
  const navigate = useNavigate();
  return /* @__PURE__ */ jsx_dev_runtime.jsxDEV("div", {
    children: [
      /* @__PURE__ */ jsx_dev_runtime.jsxDEV("h1", {
        children: "Home (index route)"
      }, undefined, false, undefined, this),
      /* @__PURE__ */ jsx_dev_runtime.jsxDEV("p", {
        children: "This demo covers the full usage surface, built by Bun + this plugin:"
      }, undefined, false, undefined, this),
      /* @__PURE__ */ jsx_dev_runtime.jsxDEV("ul", {
        children: [
          /* @__PURE__ */ jsx_dev_runtime.jsxDEV("li", {
            children: "File routes → generated routeTree.gen.ts, autoCodeSplitting chunks"
          }, undefined, false, undefined, this),
          /* @__PURE__ */ jsx_dev_runtime.jsxDEV("li", {
            children: "_app pathless layout with beforeLoad login guard → /login?redirect=…"
          }, undefined, false, undefined, this),
          /* @__PURE__ */ jsx_dev_runtime.jsxDEV("li", {
            children: "Nested _app.posts layout, $id dynamic segment, index routes"
          }, undefined, false, undefined, this),
          /* @__PURE__ */ jsx_dev_runtime.jsxDEV("li", {
            children: "validateSearch + Zod, typed useSearch, navigate-driven tabs/filter"
          }, undefined, false, undefined, this),
          /* @__PURE__ */ jsx_dev_runtime.jsxDEV("li", {
            children: "loader preloading via queryClient context, pendingComponent"
          }, undefined, false, undefined, this),
          /* @__PURE__ */ jsx_dev_runtime.jsxDEV("li", {
            children: "requirePermission guard → /forbidden (try Admin as demo user)"
          }, undefined, false, undefined, this),
          /* @__PURE__ */ jsx_dev_runtime.jsxDEV("li", {
            children: "useNavigate / useParams / useLocation / useBlocker, remountDeps"
          }, undefined, false, undefined, this),
          /* @__PURE__ */ jsx_dev_runtime.jsxDEV("li", {
            children: "basepath, defaultPreload: 'intent', scrollRestoration, devtools"
          }, undefined, false, undefined, this)
        ]
      }, undefined, true, undefined, this),
      /* @__PURE__ */ jsx_dev_runtime.jsxDEV("button", {
        onClick: () => void navigate({ to: "/posts" }),
        children: "Open posts"
      }, undefined, false, undefined, this)
    ]
  }, undefined, true, undefined, this);
}
export {
  component
};
