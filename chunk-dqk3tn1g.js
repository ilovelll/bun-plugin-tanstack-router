import {
  __toESM,
  useNavigate,
  getRouteApi,
  require_jsx_dev_runtime,
  postsQuery,
  string,
  object,
  _enum
} from "./chunk-fdw3wqjw.js";
import {
  useSuspenseQuery
} from "./chunk-63655279.js";

// bun-tsr-split:bun-tsr-split:/home/hatch/workspace/goals/bun-plugin-tanstack-router/bun-plugin-tanstack-router/examples/full/src/routes/_app.posts.index.tsx?group=component
var jsx_dev_runtime = __toESM(require_jsx_dev_runtime());
var Route = Object.assign(getRouteApi("/_app/posts/"), { fullPath: "/posts" });
var postsSearchSchema = object({
  tab: _enum(["all", "news", "guide"]).default("all"),
  q: string().optional()
});
var component = PostsComponent;
function PostsComponent() {
  const { tab, q } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { data: posts } = useSuspenseQuery(postsQuery);
  const visible = posts.filter((p) => (tab === "all" || p.tag === tab) && (!q || p.title.toLowerCase().includes(q.toLowerCase())));
  return /* @__PURE__ */ jsx_dev_runtime.jsxDEV("div", {
    children: [
      /* @__PURE__ */ jsx_dev_runtime.jsxDEV("div", {
        style: { display: "flex", gap: 8 },
        children: [
          ["all", "news", "guide"].map((t) => /* @__PURE__ */ jsx_dev_runtime.jsxDEV("button", {
            disabled: tab === t,
            onClick: () => void navigate({ search: (prev) => ({ ...prev, tab: t }) }),
            children: t
          }, t, false, undefined, this)),
          /* @__PURE__ */ jsx_dev_runtime.jsxDEV("input", {
            placeholder: "Filter by title",
            value: q ?? "",
            onChange: (e) => void navigate({
              search: (prev) => ({ ...prev, q: e.target.value || undefined }),
              replace: true
            })
          }, undefined, false, undefined, this)
        ]
      }, undefined, true, undefined, this),
      /* @__PURE__ */ jsx_dev_runtime.jsxDEV("ul", {
        children: visible.map((post) => /* @__PURE__ */ jsx_dev_runtime.jsxDEV("li", {
          children: [
            /* @__PURE__ */ jsx_dev_runtime.jsxDEV("button", {
              onClick: () => void navigate({ to: "/posts/$id", params: { id: post.id } }),
              children: post.title
            }, undefined, false, undefined, this),
            " ",
            /* @__PURE__ */ jsx_dev_runtime.jsxDEV("span", {
              style: { color: "#666" },
              children: [
                "[",
                post.tag,
                "]"
              ]
            }, undefined, true, undefined, this)
          ]
        }, post.id, true, undefined, this))
      }, undefined, false, undefined, this),
      visible.length === 0 ? /* @__PURE__ */ jsx_dev_runtime.jsxDEV("p", {
        children: "No posts match."
      }, undefined, false, undefined, this) : null
    ]
  }, undefined, true, undefined, this);
}
export {
  component
};
