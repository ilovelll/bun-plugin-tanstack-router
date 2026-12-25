import {
  __toESM,
  require_react,
  useNavigate,
  getRouteApi,
  require_jsx_dev_runtime,
  postQuery
} from "./chunk-fdw3wqjw.js";
import {
  useBlocker
} from "./chunk-wmrkbs93.js";
import {
  useSuspenseQuery
} from "./chunk-63655279.js";

// bun-tsr-split:bun-tsr-split:/home/hatch/workspace/goals/bun-plugin-tanstack-router/bun-plugin-tanstack-router/examples/full/src/routes/_app.posts.$id.tsx?group=component
var import_react = __toESM(require_react());
var jsx_dev_runtime = __toESM(require_jsx_dev_runtime());
var Route = Object.assign(getRouteApi("/_app/posts/$id"), { fullPath: "/posts/$id" });
var component = PostComponent;
function PostComponent() {
  const { id } = Route.useParams();
  const { data: post } = useSuspenseQuery(postQuery(id));
  const navigate = useNavigate();
  const [note, setNote] = import_react.useState("");
  const [mountedAt] = import_react.useState(() => new Date().toLocaleTimeString());
  useBlocker({
    shouldBlockFn: () => note.length > 0 && !window.confirm("Discard unsaved note?")
  });
  return /* @__PURE__ */ jsx_dev_runtime.jsxDEV("article", {
    children: [
      /* @__PURE__ */ jsx_dev_runtime.jsxDEV("h2", {
        children: post.title
      }, undefined, false, undefined, this),
      /* @__PURE__ */ jsx_dev_runtime.jsxDEV("p", {
        children: post.body
      }, undefined, false, undefined, this),
      /* @__PURE__ */ jsx_dev_runtime.jsxDEV("p", {
        style: { color: "#666" },
        children: [
          "useParams id=",
          id,
          " · mounted at ",
          mountedAt,
          " (remountDeps on id)"
        ]
      }, undefined, true, undefined, this),
      /* @__PURE__ */ jsx_dev_runtime.jsxDEV("div", {
        children: /* @__PURE__ */ jsx_dev_runtime.jsxDEV("input", {
          placeholder: "Type a note, then try to leave (useBlocker)",
          value: note,
          onChange: (e) => setNote(e.target.value),
          style: { width: "100%" }
        }, undefined, false, undefined, this)
      }, undefined, false, undefined, this),
      /* @__PURE__ */ jsx_dev_runtime.jsxDEV("p", {
        children: [
          /* @__PURE__ */ jsx_dev_runtime.jsxDEV("button", {
            onClick: () => void navigate({
              to: "/posts/$id",
              params: { id: String(Number(id) + 1) }
            }),
            children: "Next post"
          }, undefined, false, undefined, this),
          " ",
          /* @__PURE__ */ jsx_dev_runtime.jsxDEV("button", {
            onClick: () => void navigate({ to: "/posts" }),
            children: "Back to list"
          }, undefined, false, undefined, this)
        ]
      }, undefined, true, undefined, this)
    ]
  }, undefined, true, undefined, this);
}
export {
  component
};
