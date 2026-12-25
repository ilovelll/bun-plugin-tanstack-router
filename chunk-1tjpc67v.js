import {
  __toESM,
  require_react,
  require_jsx_dev_runtime
} from "./chunk-fdw3wqjw.js";
import {
  useBlocker
} from "./chunk-wmrkbs93.js";

// bun-tsr-split:bun-tsr-split:/home/hatch/workspace/goals/bun-plugin-tanstack-router/bun-plugin-tanstack-router/examples/full/src/routes/_app.settings.tsx?group=component
var import_react = __toESM(require_react());
var jsx_dev_runtime = __toESM(require_jsx_dev_runtime());
var component = SettingsComponent;
function SettingsComponent() {
  const [name, setName] = import_react.useState("");
  const [dirty, setDirty] = import_react.useState(false);
  useBlocker({
    shouldBlockFn: () => dirty && !window.confirm("You have unsaved changes. Leave anyway?")
  });
  return /* @__PURE__ */ jsx_dev_runtime.jsxDEV("div", {
    children: [
      /* @__PURE__ */ jsx_dev_runtime.jsxDEV("h1", {
        children: "Settings"
      }, undefined, false, undefined, this),
      /* @__PURE__ */ jsx_dev_runtime.jsxDEV("p", {
        children: "Edit the field, then click another nav button: useBlocker asks first."
      }, undefined, false, undefined, this),
      /* @__PURE__ */ jsx_dev_runtime.jsxDEV("input", {
        placeholder: "Display name",
        value: name,
        onChange: (e) => {
          setName(e.target.value);
          setDirty(true);
        }
      }, undefined, false, undefined, this),
      " ",
      /* @__PURE__ */ jsx_dev_runtime.jsxDEV("button", {
        disabled: !dirty,
        onClick: () => setDirty(false),
        children: "Save"
      }, undefined, false, undefined, this)
    ]
  }, undefined, true, undefined, this);
}
export {
  component
};
