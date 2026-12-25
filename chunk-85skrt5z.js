import {
  __toESM,
  useNavigate,
  getRouteApi,
  loginAs,
  require_jsx_dev_runtime,
  sessionQuery,
  string,
  object
} from "./chunk-fdw3wqjw.js";

// bun-tsr-split:bun-tsr-split:/home/hatch/workspace/goals/bun-plugin-tanstack-router/bun-plugin-tanstack-router/examples/full/src/routes/login.tsx?group=component
var jsx_dev_runtime = __toESM(require_jsx_dev_runtime());
var Route = Object.assign(getRouteApi("/login"), { fullPath: "/login" });
var loginSearchSchema = object({
  redirect: string().optional()
});
var component = LoginComponent;
function LoginComponent() {
  const { redirect: redirectTo } = Route.useSearch();
  const navigate = useNavigate();
  const { queryClient } = Route.useRouteContext();
  async function signIn(role) {
    loginAs(role);
    await queryClient.invalidateQueries({ queryKey: sessionQuery.queryKey });
    await navigate({ href: redirectTo ?? "/" });
  }
  return /* @__PURE__ */ jsx_dev_runtime.jsxDEV("div", {
    children: [
      /* @__PURE__ */ jsx_dev_runtime.jsxDEV("h1", {
        children: "Login"
      }, undefined, false, undefined, this),
      /* @__PURE__ */ jsx_dev_runtime.jsxDEV("p", {
        children: "You were redirected here by the _app beforeLoad guard."
      }, undefined, false, undefined, this),
      redirectTo ? /* @__PURE__ */ jsx_dev_runtime.jsxDEV("p", {
        children: [
          "After login you will be sent to ",
          /* @__PURE__ */ jsx_dev_runtime.jsxDEV("code", {
            children: redirectTo
          }, undefined, false, undefined, this)
        ]
      }, undefined, true, undefined, this) : null,
      /* @__PURE__ */ jsx_dev_runtime.jsxDEV("button", {
        onClick: () => void signIn("user"),
        children: "Sign in as demo user"
      }, undefined, false, undefined, this),
      " ",
      /* @__PURE__ */ jsx_dev_runtime.jsxDEV("button", {
        onClick: () => void signIn("admin"),
        children: "Sign in as admin"
      }, undefined, false, undefined, this)
    ]
  }, undefined, true, undefined, this);
}
export {
  component
};
