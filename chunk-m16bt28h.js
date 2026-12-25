import {
  rootRouteId,
  hasKeys,
  trimPath,
  getRouteSegments,
  hasMissingPathParams,
  interpolatePath,
  untrack,
  onCleanup,
  onSettled,
  merge,
  createMemo,
  createSignal,
  createEffect,
  createComponent,
  For,
  Show,
  Switch,
  Match,
  effect,
  memo,
  template,
  delegateEvents,
  setAttribute,
  className,
  addEvent,
  readShallow,
  spread,
  insert,
  useDevtoolsOnClose
} from "./chunk-hngdp86t.js";

// node_modules/@tanstack/router-devtools-core/dist/esm/BaseTanStackRouterDevtoolsPanel-9d205f55.js
var __defProp = Object.defineProperty;
var __exportAll = (all, flags) => {
  let target = Object.setPrototypeOf({}, null);
  for (var name in all)
    __defProp(target, name, {
      get: all[name],
      enumerable: true
    });
  if (!(flags & 1))
    __defProp(target, Symbol.toStringTag, { value: "Module" });
  return flags & 2 ? target : Object.preventExtensions(target);
};
var styles_default = ".tsrd-devtools-panel-container{direction:ltr;position:fixed;bottom:0;right:0;z-index:99999;width:100%;max-height:90%;border-top:1px solid #344054;transform-origin:top;visibility:visible;pointer-events:auto;transform:translateY(0);transition:all .4s ease}.tsrd-devtools-panel-container-hidden{visibility:hidden}.tsrd-devtools-panel-container-closed{pointer-events:none;transform:translateY(var(--tsrd-panel-offset))}.tsrd-devtools-panel-container-resizing{transition:none}.tsrd-logo{cursor:pointer;display:flex;flex-direction:column;background-color:transparent;border:none;font-family:ui-sans-serif,Inter,system-ui,sans-serif,sans-serif;gap:calc(var(--tsrd-font-size, 1rem) * .125);padding:0}.tsrd-logo:hover{opacity:.7}.tsrd-logo:focus-visible{outline-offset:4px;border-radius:calc(var(--tsrd-font-size, 1rem) * .125);outline:2px solid #1849a9}.tsrd-tanstack-logo{font-size:var(--tsrd-font-size, 1rem);font-weight:700;line-height:calc(var(--tsrd-font-size, 1rem) * 1);white-space:nowrap;color:#d0d5dd}.tsrd-router-logo{font-weight:600;font-size:calc(var(--tsrd-font-size, 1rem) * .75);background:linear-gradient(to right,#84cc16,#10b981);background-clip:text;-webkit-background-clip:text;line-height:1;-webkit-text-fill-color:transparent;white-space:nowrap}.tsrd-devtools-panel{display:flex;font-size:calc(var(--tsrd-font-size, 1rem) * .875);font-family:ui-sans-serif,Inter,system-ui,sans-serif,sans-serif;background-color:#191c24;color:#d0d5dd}:where(.tsrd-devtools-panel){height:100%}@media(max-width:700px){.tsrd-devtools-panel{flex-direction:column}}@media(max-width:600px){.tsrd-devtools-panel{font-size:calc(var(--tsrd-font-size, 1rem) * .75)}}.tsrd-drag-handle{position:absolute;left:0;top:0;width:100%;height:4px;cursor:row-resize;z-index:100000}.tsrd-drag-handle:hover{background-color:#9b8afbe5}.tsrd-first-container,.tsrd-second-container{flex:1 1 500px;min-height:40%;max-height:100%;overflow:auto;border-right:1px solid #344054;display:flex;flex-direction:column}.tsrd-third-container{flex:1 1 500px;overflow:auto;display:flex;flex-direction:column;height:100%;border-right:1px solid #344054}@media(max-width:700px){.tsrd-third-container{border-top:2px solid #344054}}.tsrd-fourth-container{flex:1 1 500px;min-height:40%;max-height:100%;overflow:auto;display:flex;flex-direction:column}@media(max-width:700px){.tsrd-first-container,.tsrd-second-container,.tsrd-third-container,.tsrd-fourth-container{flex:1 1 25%;min-height:0}}.tsrd-router-explorer-container{overflow-y:auto;flex:1}.tsrd-router-explorer{padding:calc(var(--tsrd-font-size, 1rem) * .5)}.tsrd-row{display:flex;align-items:center;padding:calc(var(--tsrd-font-size, 1rem) * .5) calc(var(--tsrd-font-size, 1rem) * .625);gap:calc(var(--tsrd-font-size, 1rem) * .625);border-bottom:#292e3d 1px solid}.tsrd-details-header{font-family:ui-sans-serif,Inter,system-ui,sans-serif,sans-serif;position:sticky;top:0;z-index:2;background-color:#212530;padding:0px calc(var(--tsrd-font-size, 1rem) * .5);font-weight:500;font-size:calc(var(--tsrd-font-size, 1rem) * .75);min-height:calc(var(--tsrd-font-size, 1rem) * 2);line-height:calc(var(--tsrd-font-size, 1rem) * 1);text-align:left;display:flex;align-items:center}.tsrd-details-header-info{flex:1;justify-content:flex-end;display:flex;align-items:center;font-weight:400;color:#98a2b3}.tsrd-details-content{padding:calc(var(--tsrd-font-size, 1rem) * .375) calc(var(--tsrd-font-size, 1rem) * .5);display:flex;align-items:center;justify-content:space-between;font-size:calc(var(--tsrd-font-size, 1rem) * .75)}.tsrd-masked-badge-container{flex:1;justify-content:flex-end;display:flex}.tsrd-masked-badge{background:#7a2e0eb3;color:#fec84b;display:inline-block;padding:0px calc(var(--tsrd-font-size, 1rem) * .625);border-radius:9999px;font-size:calc(var(--tsrd-font-size, 1rem) * .75);font-weight:400;border:1px solid #fec84b}.tsrd-masked-location{color:#fec84b}.tsrd-route-matches-toggle{display:flex;align-items:center;border:1px solid #667085;border-radius:calc(var(--tsrd-font-size, 1rem) * .25);overflow:hidden}.tsrd-route-matches-toggle-btn{appearance:none;border:none;font-size:12px;padding:4px 8px;background:#11131833;color:#667085;cursor:pointer;font-family:ui-sans-serif,Inter,system-ui,sans-serif,sans-serif;font-weight:500}.tsrd-route-matches-toggle-btn-active{background:#313749;color:#d0d5dd}.tsrd-route-matches-toggle-btn-border{border-right:1px solid #667085}.tsrd-routes-container{overflow-x:auto;overflow-y:visible}.tsrd-routes-row-container{display:flex;border-bottom:1px solid #313749;align-items:center;padding:calc(var(--tsrd-font-size, 1rem) * .25) calc(var(--tsrd-font-size, 1rem) * .5);gap:calc(var(--tsrd-font-size, 1rem) * .5);font-size:calc(var(--tsrd-font-size, 1rem) * .75);color:#d0d5dd;cursor:default;line-height:calc(var(--tsrd-font-size, 1rem) * 1)}.tsrd-routes-row-container-match{cursor:pointer}.tsrd-routes-row-container-active{background:#292e3d}.tsrd-navigate-link{display:flex;align-items:center;flex:1 1 0;min-width:0}.tsrd-routes-row{flex:1 0 auto;display:flex;justify-content:space-between;align-items:center;font-size:calc(var(--tsrd-font-size, 1rem) * .75);line-height:calc(var(--tsrd-font-size, 1rem) * 1)}.tsrd-routes-row-unmatched{color:#98a2b3}.tsrd-nested-route-row{margin-left:calc(var(--tsrd-font-size, 1rem) * .875);border-left:solid 1px #344054}.tsrd-route-param-info{color:#98a2b3;font-size:calc(var(--tsrd-font-size, 1rem) * .75);line-height:calc(var(--tsrd-font-size, 1rem) * 1)}.tsrd-code{font-size:calc(var(--tsrd-font-size, 1rem) * .75);line-height:calc(var(--tsrd-font-size, 1rem) * 1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tsrd-matches-container{flex:1 1 auto;overflow-y:auto}.tsrd-cached-matches-container{flex:1 1 auto;overflow-y:auto;max-height:50%}.tsrd-history-overflow-container{padding:calc(var(--tsrd-font-size, 1rem) * .25) calc(var(--tsrd-font-size, 1rem) * .5);font-size:calc(var(--tsrd-font-size, 1rem) * .75)}.tsrd-match-row{display:flex;border-bottom:1px solid #313749;cursor:pointer;align-items:center;padding:calc(var(--tsrd-font-size, 1rem) * .25) calc(var(--tsrd-font-size, 1rem) * .5);gap:calc(var(--tsrd-font-size, 1rem) * .5);font-size:calc(var(--tsrd-font-size, 1rem) * .75);color:#d0d5dd}.tsrd-match-row-active{background:#292e3d}.tsrd-match-id{display:block;overflow-wrap:anywhere;line-height:calc(var(--tsrd-font-size, 1rem) * 1)}.tsrd-match-indicator{flex:0 0 auto;width:calc(var(--tsrd-font-size, 1rem) * .75);height:calc(var(--tsrd-font-size, 1rem) * .75);border-radius:9999px;transition:all .25s ease-out;box-sizing:border-box}.tsrd-match-indicator-green{background:#054f31;border:1px solid #12b76a}.tsrd-match-indicator-red{background:#7f1d1d;border:1px solid #ef4444}.tsrd-match-indicator-yellow{background:#7a2e0e;border:1px solid #f79009}.tsrd-match-indicator-gray{background:#344054;border:1px solid #98a2b3}.tsrd-match-indicator-blue{background:#194185;border:1px solid #2e90fa}.tsrd-match-indicator-purple{background:#3e1c96;border:1px solid #7a5af8}.tsrd-age-ticker{display:flex;flex-shrink:0;white-space:nowrap;margin-left:calc(var(--tsrd-font-size, 1rem) * .5);gap:calc(var(--tsrd-font-size, 1rem) * .25);font-size:calc(var(--tsrd-font-size, 1rem) * .75);color:#98a2b3;font-variant-numeric:tabular-nums;line-height:calc(var(--tsrd-font-size, 1rem) * 1)}.tsrd-age-ticker-warning{color:#fdb022}.tsrd-match-details{display:flex;flex-direction:column;padding:calc(var(--tsrd-font-size, 1rem) * .5);font-size:calc(var(--tsrd-font-size, 1rem) * .75);color:#d0d5dd;line-height:calc(var(--tsrd-font-size, 1rem) * 1.25)}.tsrd-match-status{display:flex;justify-content:center;align-items:center;height:40px;border-radius:calc(var(--tsrd-font-size, 1rem) * .25);font-weight:400;margin-bottom:calc(var(--tsrd-font-size, 1rem) * .5);transition:all .25s ease-out}.tsrd-match-status-yellow{background-color:#7a2e0ee5;color:#fec84b;border:1px solid #dc6803}.tsrd-match-status-green{background-color:#054f31e5;color:#6ce9a6;border:1px solid #039855}.tsrd-match-status-red{background-color:#7f1d1de5;color:#fca5a5;border:1px solid #dc2626}.tsrd-match-status-purple{background-color:#3e1c96e5;color:#bdb4fe;border:1px solid #6938ef}.tsrd-match-status-blue{background-color:#194185e5;color:#84caff;border:1px solid #1570ef}.tsrd-match-details-info{display:flex;justify-content:flex-end;flex:1;min-width:0;overflow-wrap:anywhere;text-align:right}.tsrd-match-details-info-label{display:flex}.tsrd-main-close-btn{background:#191c24;padding:calc(var(--tsrd-font-size, 1rem) * .25) calc(var(--tsrd-font-size, 1rem) * .5) calc(var(--tsrd-font-size, 1rem) * .25) calc(var(--tsrd-font-size, 1rem) * .375);border-radius:calc(var(--tsrd-font-size, 1rem) * .375);position:fixed;z-index:99999;display:inline-flex;width:fit-content;cursor:pointer;appearance:none;border:1px solid #667085;gap:8px;align-items:center;font-size:calc(var(--tsrd-font-size, 1rem) * .75);transition:all .25s ease-out;opacity:1;pointer-events:auto;visibility:visible}.tsrd-main-close-btn:hover{background:#292e3d}.tsrd-main-close-btn-hidden{opacity:0;pointer-events:none;visibility:hidden}.tsrd-main-close-btn-top-left{top:calc(var(--tsrd-font-size, 1rem) * .5);left:calc(var(--tsrd-font-size, 1rem) * .5)}.tsrd-main-close-btn-top-right{top:calc(var(--tsrd-font-size, 1rem) * .5);right:calc(var(--tsrd-font-size, 1rem) * .5)}.tsrd-main-close-btn-bottom-left{bottom:calc(var(--tsrd-font-size, 1rem) * .5);left:calc(var(--tsrd-font-size, 1rem) * .5)}.tsrd-main-close-btn-bottom-right{bottom:calc(var(--tsrd-font-size, 1rem) * .5);right:calc(var(--tsrd-font-size, 1rem) * .5)}.tsrd-router-logo-close-button{font-weight:600;font-size:calc(var(--tsrd-font-size, 1rem) * .75);background:linear-gradient(to right,#98f30c,#00f4a3);background-clip:text;-webkit-background-clip:text;line-height:1;-webkit-text-fill-color:transparent;white-space:nowrap}.tsrd-main-close-btn-divider{width:1px;background:#475467;height:100%;border-radius:999999px;color:transparent}.tsrd-main-close-btn-icon-container{position:relative;width:calc(var(--tsrd-font-size, 1rem) * 1.25);height:calc(var(--tsrd-font-size, 1rem) * 1.25);background:pink;border-radius:999999px;overflow:hidden}.tsrd-main-close-btn-icon-outer{width:calc(var(--tsrd-font-size, 1rem) * 1.25);height:calc(var(--tsrd-font-size, 1rem) * 1.25);position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);filter:blur(3px) saturate(1.8) contrast(2)}.tsrd-main-close-btn-icon-inner{width:calc(var(--tsrd-font-size, 1rem) * 1);height:calc(var(--tsrd-font-size, 1rem) * 1);position:absolute;top:50%;left:50%;transform:translate(-50%,-50%)}.tsrd-panel-close-btn{position:absolute;cursor:pointer;z-index:100001;display:flex;align-items:center;justify-content:center;outline:none;background-color:#191c24;top:0;right:calc(var(--tsrd-font-size, 1rem) * .5);transform:translateY(-100%);border-right:#394056 1px solid;border-left:#394056 1px solid;border-top:#394056 1px solid;border-bottom:none;border-radius:calc(var(--tsrd-font-size, 1rem) * .25) calc(var(--tsrd-font-size, 1rem) * .25) 0px 0px;padding:calc(var(--tsrd-font-size, 1rem) * .25) calc(var(--tsrd-font-size, 1rem) * .375) calc(var(--tsrd-font-size, 1rem) * .125) calc(var(--tsrd-font-size, 1rem) * .375)}.tsrd-panel-close-btn:hover{background-color:#292e3d}.tsrd-panel-close-btn:after{content:\" \";position:absolute;top:100%;height:calc(var(--tsrd-font-size, 1rem) * .375);width:calc(100% + calc(var(--tsrd-font-size, 1rem) * 1.25))}.tsrd-panel-close-btn-icon{color:#98a2b3;width:calc(var(--tsrd-font-size, 1rem) * .5);height:calc(var(--tsrd-font-size, 1rem) * .5)}.tsrd-copy-button{appearance:none;background:transparent;border:0;padding:0;font:inherit;color:inherit;cursor:pointer}.tsrd-navigate-button{background:none;border:none;padding:0 0 0 4px;margin:0;color:#98a2b3;font-size:var(--tsrd-font-size, 1rem);cursor:pointer;line-height:1;vertical-align:middle;margin-right:.5ch;flex-shrink:0}.tsrd-navigate-button:hover{color:#84caff}.tsrd-explorer-entry{font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,Liberation Mono,Courier New,monospace;font-size:calc(var(--tsrd-font-size, 1rem) * .75);line-height:calc(var(--tsrd-font-size, 1rem) * 1.25);outline:none;word-break:break-word}.tsrd-explorer-label-button{cursor:pointer;color:inherit;font:inherit;outline:inherit;background:transparent;border:none;padding:0}.tsrd-explorer-expander{display:inline-flex;align-items:center;justify-content:center;width:calc(var(--tsrd-font-size, 1rem) * .75);height:calc(var(--tsrd-font-size, 1rem) * .75);padding-left:3px;box-sizing:content-box}.tsrd-explorer-expander-icon{transform:rotate(0);transition:transform .1s ease}.tsrd-explorer-expander-icon-expanded{transform:rotate(90deg)}.tsrd-explorer-expand-button{display:flex;gap:calc(var(--tsrd-font-size, 1rem) * .25);align-items:center;cursor:pointer;color:inherit;font:inherit;outline:inherit;background:transparent;border:none;padding:0}.tsrd-explorer-value{color:#9b8afb}.tsrd-explorer-composite-component,.tsrd-explorer-renderable-component{display:inline-flex;align-items:center;padding:1px calc(var(--tsrd-font-size, 1rem) * .25);border-radius:9999px;border:1px solid #292e3d;background:#191c24;font-style:normal;font-weight:500}.tsrd-explorer-composite-component{color:#22d3ee}.tsrd-explorer-renderable-component{color:#5fe9d0}.tsrd-explorer-rsc-meta-row{display:flex;gap:calc(var(--tsrd-font-size, 1rem) * .25);align-items:flex-start;margin-left:calc(calc(var(--tsrd-font-size, 1rem) * .75) + calc(var(--tsrd-font-size, 1rem) * .25));margin-top:calc(var(--tsrd-font-size, 1rem) * .125);flex-wrap:wrap}.tsrd-explorer-rsc-meta-label{color:#667085;font-size:calc(var(--tsrd-font-size, 1rem) * .625);text-transform:uppercase;letter-spacing:.06em;padding-top:2px}.tsrd-explorer-sub-entries{margin-left:calc(var(--tsrd-font-size, 1rem) * .5);padding-left:calc(var(--tsrd-font-size, 1rem) * .5);border-left:2px solid #313749}.tsrd-explorer-info{color:#667085;font-size:calc(var(--tsrd-font-size, 1rem) * .625);padding-left:calc(var(--tsrd-font-size, 1rem) * .25)}.tsrd-explorer-refresh-value-btn{appearance:none;border:0;cursor:pointer;background:transparent;color:inherit;padding:0;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,Liberation Mono,Courier New,monospace;font-size:calc(var(--tsrd-font-size, 1rem) * .75)}\n";
var sheets = /* @__PURE__ */ new WeakMap;
function attachStyles2(el, shadowDOMTarget) {
  const root = el.getRootNode();
  const container = shadowDOMTarget ?? (root.nodeType === 11 && "host" in root ? root : el.ownerDocument);
  if (!("adoptedStyleSheets" in container))
    return;
  const doc = container.ownerDocument ?? container;
  let sheet = sheets.get(doc);
  if (!sheet) {
    sheet = new (doc.defaultView ?? window).CSSStyleSheet;
    sheet.replaceSync(styles_default);
    sheets.set(doc, sheet);
  }
  if (!container.adoptedStyleSheets.includes(sheet))
    container.adoptedStyleSheets = [...container.adoptedStyleSheets, sheet];
}
var getItem = (key) => {
  try {
    const itemValue = localStorage.getItem(key);
    if (typeof itemValue === "string")
      return JSON.parse(itemValue);
    return;
  } catch {
    return;
  }
};
function useLocalStorage2(key, defaultValue) {
  const [value, setValue] = createSignal();
  onSettled(() => {
    const initialValue = getItem(key);
    if (typeof initialValue === "undefined" || initialValue === null)
      setValue(typeof defaultValue === "function" ? defaultValue() : defaultValue);
    else
      setValue(initialValue);
  });
  const setter = (updater) => {
    setValue((old) => {
      let newVal = updater;
      if (typeof updater == "function")
        newVal = updater(old);
      try {
        localStorage.setItem(key, JSON.stringify(newVal));
      } catch {}
      return newVal;
    });
  };
  return [value, setter];
}
function getStatusColor(match) {
  return match.isFetching && match.status === "success" ? match.isFetching === "beforeLoad" ? "purple" : "blue" : {
    pending: "yellow",
    success: "green",
    error: "red",
    notFound: "purple"
  }[match.status];
}
function getRouteStatusColor(matches, route) {
  const found = matches.find((d) => d.routeId === route.id);
  if (!found)
    return "gray";
  return getStatusColor(found);
}
var SERVER_COMPONENT_STREAM = Symbol.for("tanstack.rsc.stream");
var RENDERABLE_RSC = Symbol.for("tanstack.rsc.renderable");
var RSC_SLOT_USAGES = Symbol.for("tanstack.rsc.slotUsages");
function trimTrailingUndefined(arr) {
  let end = arr.length;
  while (end > 0 && arr[end - 1] === undefined)
    end--;
  if (end === 0)
    return arr;
  return end === arr.length ? arr : arr.slice(0, end);
}
var isServerComponent = (value) => {
  return (typeof value === "object" || typeof value === "function") && value !== null && SERVER_COMPONENT_STREAM in value;
};
var getServerComponentType = (value) => {
  if (!isServerComponent(value))
    return null;
  const v = value;
  if (RENDERABLE_RSC in v && v[RENDERABLE_RSC] === true)
    return "renderableValue";
  return "compositeSource";
};
var getServerComponentSlots = (value) => {
  if (!isServerComponent(value))
    return [];
  const v = value;
  const out = [];
  if (RSC_SLOT_USAGES in v) {
    const usages = v[RSC_SLOT_USAGES];
    if (Array.isArray(usages))
      for (const evt of usages) {
        const name = evt?.slot;
        if (typeof name === "string" && !out.includes(name))
          out.push(name);
      }
  }
  return out;
};
var getServerComponentSlotUsages = (value) => {
  if (!isServerComponent(value))
    return [];
  const v = value;
  if (!(RSC_SLOT_USAGES in v))
    return [];
  const usages = v[RSC_SLOT_USAGES];
  if (!Array.isArray(usages))
    return [];
  return usages.filter((d) => {
    return d && typeof d === "object" && typeof d.slot === "string" && (d.args === undefined || Array.isArray(d.args));
  });
};
var getServerComponentSlotUsageSummary = (value) => {
  const usages = getServerComponentSlotUsages(value);
  const out = {};
  for (const evt of usages) {
    const args = trimTrailingUndefined(evt.args ?? []);
    const prev = out[evt.slot] ?? (out[evt.slot] = {
      count: 0,
      invocations: []
    });
    prev.count++;
    prev.invocations.push(args);
  }
  return out;
};
var displayValue = (value) => {
  if (value === "React element")
    return "React element";
  const componentType = getServerComponentType(value);
  if (componentType === "compositeSource") {
    const slots = getServerComponentSlots(value);
    if (slots.length > 0)
      return `RSC composite source (${slots.length} ${slots.length === 1 ? "slot" : "slots"})`;
    return "RSC composite source";
  }
  if (componentType === "renderableValue")
    return "RSC renderable value";
  const name = Object.getOwnPropertyNames(Object(value));
  const newValue = typeof value === "bigint" ? `${value.toString()}n` : value;
  try {
    return JSON.stringify(newValue, name);
  } catch {
    return `unable to stringify`;
  }
};
function multiSortBy(arr, accessors = [(d) => d]) {
  return arr.map((d, i) => [d, i]).sort(([a, ai], [b, bi]) => {
    for (const accessor of accessors) {
      const ao = accessor(a);
      const bo = accessor(b);
      if (typeof ao === "undefined") {
        if (typeof bo === "undefined")
          continue;
        return 1;
      }
      if (ao === bo)
        continue;
      return ao > bo ? 1 : -1;
    }
    return ai - bi;
  }).map(([d]) => d);
}
var _tmpl$$3 = /* @__PURE__ */ template(`<span class=tsrd-explorer-expander><svg xmlns=http://www.w3.org/2000/svg width=12 height=12 fill=none viewBox="0 0 24 24"><path stroke=currentColor stroke-linecap=round stroke-linejoin=round stroke-width=2 d="M9 18l6-6-6-6">`);
var _tmpl$2$1 = /* @__PURE__ */ template(`<div class=tsrd-explorer-entry>`);
var _tmpl$3$1 = /* @__PURE__ */ template(`<button class=tsrd-explorer-expand-button><span>:</span><span class=tsrd-explorer-composite-component>`);
var _tmpl$4$1 = /* @__PURE__ */ template(`<span>:`);
var _tmpl$5$1 = /* @__PURE__ */ template(`<span>`);
var _tmpl$6$1 = /* @__PURE__ */ template(`<button class=tsrd-explorer-expand-button><!><span class=tsrd-explorer-info><!> <!>`);
var _tmpl$7$1 = /* @__PURE__ */ template(`<span class=tsrd-explorer-value>`);
var _tmpl$8$1 = /* @__PURE__ */ template(`<div class=tsrd-explorer-rsc-meta-row><span class=tsrd-explorer-rsc-meta-label>slots</span><div class=tsrd-explorer-sub-entries>`);
var _tmpl$9$1 = /* @__PURE__ */ template(`<div class=tsrd-explorer-sub-entries>`);
var _tmpl$10$1 = /* @__PURE__ */ template(`<div><div class=tsrd-explorer-entry><button class="tsrd-explorer-label-button labelButton"> [<!> ... <!>]`);
var _tmpl$11$1 = /* @__PURE__ */ template(`<button class=tsrd-explorer-refresh-value-btn><span></span> \uD83D\uDD04 `);
var Expander = (props) => {
  var _el$ = _tmpl$$3();
  var _el$2 = _el$.firstChild;
  effect(() => readShallow(props.expanded ? "tsrd-explorer-expander-icon tsrd-explorer-expander-icon-expanded" : "tsrd-explorer-expander-icon"), (_v$, _$p) => {
    className(_el$2, _v$, _$p);
  });
  return _el$;
};
function chunkArray(array, size) {
  if (size < 1)
    return [];
  let i = 0;
  const result = [];
  while (i < array.length) {
    result.push(array.slice(i, i + size));
    i = i + size;
  }
  return result;
}
function isIterable(x) {
  return Symbol.iterator in x;
}
function isPlainObject(value) {
  if (!value || typeof value !== "object")
    return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}
function Explorer({ value, defaultExpanded, pageSize = 100, filterSubEntries, ...rest }) {
  const [expanded, setExpanded] = createSignal(Boolean(defaultExpanded));
  const toggleExpanded = () => setExpanded((old) => !old);
  const type = createMemo(() => typeof value());
  const subEntries = createMemo(() => {
    let entries = [];
    const makeProperty = (sub) => {
      const subDefaultExpanded = defaultExpanded === true ? { [sub.label]: true } : defaultExpanded?.[sub.label];
      return {
        ...sub,
        value: () => sub.value,
        defaultExpanded: subDefaultExpanded
      };
    };
    if (Array.isArray(value()) && value().length === 2 && value()[0] === "React element" && isPlainObject(value()[1])) {
      const v = value();
      entries = [makeProperty({
        label: "0",
        value: v[0]
      }), ...Object.entries(v[1]).map(([key, val]) => makeProperty({
        label: key,
        value: val
      }))];
    } else if (Array.isArray(value()))
      entries = value().map((d, i) => makeProperty({
        label: i.toString(),
        value: d
      }));
    else if (value() !== null && typeof value() === "object" && isIterable(value()) && typeof value()[Symbol.iterator] === "function")
      entries = Array.from(value(), (val, i) => makeProperty({
        label: i.toString(),
        value: val
      }));
    else if (typeof value() === "object" && value() !== null)
      entries = Object.entries(value()).map(([key, val]) => makeProperty({
        label: key,
        value: val
      }));
    return filterSubEntries ? filterSubEntries(entries) : entries;
  });
  const subEntryPages = createMemo(() => chunkArray(subEntries(), pageSize));
  const [expandedPages, setExpandedPages] = createSignal([]);
  const [valueSnapshot, setValueSnapshot] = createSignal(undefined);
  const refreshValueSnapshot = () => {
    setValueSnapshot(value()());
  };
  const handleEntry = (entry) => createComponent(Explorer, merge({
    value,
    filterSubEntries
  }, rest, entry));
  const serverComponentType = createMemo(() => getServerComponentType(value()));
  const serverComponentSlots = createMemo(() => getServerComponentSlots(value()));
  const serverComponentSlotUsageSummary = createMemo(() => getServerComponentSlotUsageSummary(value()));
  const isCompositeWithSlots = createMemo(() => serverComponentType() === "compositeSource" && serverComponentSlots().length > 0);
  var _el$3 = _tmpl$2$1();
  insert(_el$3, (() => {
    var _c$ = memo(() => {
      return serverComponentType() !== null;
    });
    return () => {
      return _c$() ? memo(() => {
        return !!isCompositeWithSlots();
      })() ? [(() => {
        var _el$4 = _tmpl$3$1();
        var _el$5 = _el$4.firstChild;
        var _el$6 = _el$5.firstChild;
        var _el$7 = _el$5.nextSibling;
        _el$4._$$click = () => toggleExpanded();
        insert(_el$4, createComponent(Expander, { get expanded() {
          return expanded() ?? false;
        } }), _el$5);
        insert(_el$5, () => {
          return rest.label;
        }, _el$6);
        insert(_el$7, () => {
          return displayValue(value());
        });
        return _el$4;
      })(), memo(() => {
        return memo(() => {
          return !!(expanded() ?? false);
        })() ? (() => {
          var _el$20 = _tmpl$8$1();
          var _el$22 = _el$20.firstChild.nextSibling;
          insert(_el$22, () => {
            return serverComponentSlots().map((name) => {
              const usage = serverComponentSlotUsageSummary()[name];
              if (!usage)
                return null;
              return createComponent(Explorer, {
                label: `${name}:`,
                value: () => usage.invocations.map((args) => args.length === 1 ? args[0] : args)
              });
            });
          });
          return _el$20;
        })() : null;
      })] : [
        (() => {
          var _el$8 = _tmpl$4$1();
          var _el$9 = _el$8.firstChild;
          insert(_el$8, () => {
            return rest.label;
          }, _el$9);
          return _el$8;
        })(),
        " ",
        (() => {
          var _el$10 = _tmpl$5$1();
          insert(_el$10, () => {
            return displayValue(value());
          });
          effect(() => readShallow(serverComponentType() === "compositeSource" ? "tsrd-explorer-composite-component" : "tsrd-explorer-renderable-component"), (_v$, _$p) => {
            className(_el$10, _v$, _$p);
          });
          return _el$10;
        })()
      ] : memo(() => {
        return !!subEntryPages().length;
      })() ? [(() => {
        var _el$11 = _tmpl$6$1();
        var _el$12 = _el$11.firstChild;
        var _el$13 = _el$12.nextSibling;
        var _el$14 = _el$13.firstChild;
        var _el$15 = _el$14.nextSibling;
        var _el$16 = _el$15.nextSibling;
        _el$11._$$click = () => toggleExpanded();
        insert(_el$11, createComponent(Expander, { get expanded() {
          return expanded() ?? false;
        } }), _el$12);
        insert(_el$11, () => {
          return rest.label;
        }, _el$13);
        insert(_el$13, () => {
          return String(type).toLowerCase() === "iterable" ? "(Iterable) " : "";
        }, _el$14);
        insert(_el$13, () => {
          return subEntries().length;
        }, _el$15);
        insert(_el$13, () => {
          return subEntries().length > 1 ? `items` : `item`;
        }, _el$16);
        return _el$11;
      })(), memo(() => {
        return memo(() => {
          return !!(expanded() ?? false);
        })() ? memo(() => {
          return subEntryPages().length === 1;
        })() ? (() => {
          var _el$23 = _tmpl$9$1();
          insert(_el$23, () => {
            return subEntries().map((entry, index) => handleEntry(entry));
          });
          return _el$23;
        })() : (() => {
          var _el$24 = _tmpl$9$1();
          insert(_el$24, () => {
            return subEntryPages().map((entries, index) => {
              var _el$25 = _tmpl$10$1();
              var _el$26 = _el$25.firstChild;
              var _el$27 = _el$26.firstChild;
              var _el$28 = _el$27.firstChild;
              var _el$29 = _el$28.nextSibling;
              var _el$31 = _el$29.nextSibling.nextSibling;
              _el$27._$$click = () => setExpandedPages((old) => old.includes(index) ? old.filter((d) => d !== index) : [...old, index]);
              insert(_el$27, createComponent(Expander, { get expanded() {
                return expandedPages().includes(index);
              } }), _el$28);
              insert(_el$27, index * pageSize, _el$29);
              insert(_el$27, index * pageSize + pageSize - 1, _el$31);
              insert(_el$26, (() => {
                var _c$2 = memo(() => {
                  return !!expandedPages().includes(index);
                });
                return () => {
                  return _c$2() ? (() => {
                    var _el$33 = _tmpl$9$1();
                    insert(_el$33, () => {
                      return entries.map((entry) => handleEntry(entry));
                    });
                    return _el$33;
                  })() : null;
                };
              })(), null);
              return _el$25;
            });
          });
          return _el$24;
        })() : null;
      })] : memo(() => {
        return type() === "function";
      })() ? createComponent(Explorer, {
        get label() {
          var _el$34 = _tmpl$11$1();
          var _el$35 = _el$34.firstChild;
          _el$34._$$click = refreshValueSnapshot;
          insert(_el$35, () => {
            return rest.label;
          });
          return _el$34;
        },
        value: valueSnapshot,
        defaultExpanded: {}
      }) : [
        (() => {
          var _el$17 = _tmpl$4$1();
          var _el$18 = _el$17.firstChild;
          insert(_el$17, () => {
            return rest.label;
          }, _el$18);
          return _el$17;
        })(),
        " ",
        (() => {
          var _el$19 = _tmpl$7$1();
          insert(_el$19, () => {
            return displayValue(value());
          });
          return _el$19;
        })()
      ];
    };
  })());
  return _el$3;
}
delegateEvents(["click"]);
var _tmpl$$2 = /* @__PURE__ */ template(`<div><div></div><div>/</div><div></div><div>/</div><div>`);
function formatTime(ms) {
  const units = [
    "s",
    "min",
    "h",
    "d"
  ];
  const values = [
    ms / 1000,
    ms / 60000,
    ms / 3600000,
    ms / 86400000
  ];
  let chosenUnitIndex = 0;
  for (let i = 1;i < values.length; i++) {
    if (values[i] < 1)
      break;
    chosenUnitIndex = i;
  }
  return new Intl.NumberFormat(navigator.language, {
    compactDisplay: "short",
    notation: "compact",
    maximumFractionDigits: 0
  }).format(values[chosenUnitIndex]) + units[chosenUnitIndex];
}
function AgeTicker(props) {
  const ages = createMemo(() => {
    const match = props.match;
    if (!match)
      return;
    const router = props.router();
    const route = router.routesById[match.routeId];
    if (!route?.options.loader)
      return;
    return {
      age: Date.now() - match.updatedAt,
      staleTime: route.options.staleTime ?? router.options.defaultStaleTime ?? 0,
      gcTime: route.options.gcTime ?? router.options.defaultGcTime ?? 300000
    };
  });
  return createComponent(Show, {
    get when() {
      return ages();
    },
    children: (ages) => (() => {
      var _el$ = _tmpl$$2();
      var _el$2 = _el$.firstChild;
      var _el$4 = _el$2.nextSibling.nextSibling;
      var _el$6 = _el$4.nextSibling.nextSibling;
      insert(_el$2, () => {
        return formatTime(ages().age);
      });
      insert(_el$4, () => {
        return formatTime(ages().staleTime);
      });
      insert(_el$6, () => {
        return formatTime(ages().gcTime);
      });
      effect(() => readShallow(ages().age > ages().staleTime ? "tsrd-age-ticker tsrd-age-ticker-warning" : "tsrd-age-ticker"), (_v$, _$p) => {
        className(_el$, _v$, _$p);
      });
      return _el$;
    })()
  });
}
var _tmpl$$1 = /* @__PURE__ */ template(`<button type=button class=tsrd-navigate-button>➔`);
function NavigateButton(props) {
  var _el$ = _tmpl$$1();
  _el$._$$click = (e) => {
    e.stopPropagation();
    props.router().navigate({
      to: props.to,
      params: props.params,
      search: props.search
    });
  };
  effect(() => `Navigate to ${props.to}`, (_v$) => {
    setAttribute(_el$, "title", _v$);
  });
  return _el$;
}
delegateEvents(["click"]);
var BaseTanStackRouterDevtoolsPanel_exports2 = /* @__PURE__ */ __exportAll({
  BaseTanStackRouterDevtoolsPanel: () => BaseTanStackRouterDevtoolsPanel2,
  default: () => BaseTanStackRouterDevtoolsPanel2
});
var _tmpl$ = /* @__PURE__ */ template(`<button><div class=tsrd-tanstack-logo>TANSTACK</div><div class=tsrd-router-logo>TanStack Router v1`);
var _tmpl$2 = /* @__PURE__ */ template(`<div><div style=flex-grow:1;min-width:0></div><!>`);
var _tmpl$3 = /* @__PURE__ */ template(`<code class=tsrd-code> `);
var _tmpl$4 = /* @__PURE__ */ template(`<code class=tsrd-route-param-info>`);
var _tmpl$5 = /* @__PURE__ */ template(`<div><div role=button><div>`);
var _tmpl$6 = /* @__PURE__ */ template(`<div>`);
var _tmpl$7 = /* @__PURE__ */ template(`<div><ul><!><!>`);
var _tmpl$8 = /* @__PURE__ */ template(`<div><!><div class=tsrd-first-container><div class=tsrd-row></div><div class=tsrd-router-explorer-container><div class=tsrd-router-explorer></div></div></div><div class=tsrd-second-container><div class=tsrd-matches-container><div class=tsrd-details-header><span>Pathname</span></div><div class=tsrd-details-content><code></code></div><div class=tsrd-details-header><div class=tsrd-route-matches-toggle><button type=button>Routes</button><button type=button>Matches</button><button type=button>History</button></div><div class=tsrd-details-header-info><div>age / staleTime / gcTime</div></div></div><div class=tsrd-routes-container></div></div></div><!><!>`);
var _tmpl$9 = /* @__PURE__ */ template(`<div class=tsrd-drag-handle>`);
var _tmpl$10 = /* @__PURE__ */ template(`<button class=tsrd-panel-close-btn><svg xmlns=http://www.w3.org/2000/svg width=10 height=6 fill=none viewBox="0 0 10 6"class=tsrd-panel-close-btn-icon><path stroke=currentColor stroke-linecap=round stroke-linejoin=round stroke-width=1.667 d="M1 1l4 4 4-4">`);
var _tmpl$11 = /* @__PURE__ */ template(`<div class=tsrd-masked-badge-container><span class=tsrd-masked-badge>masked`);
var _tmpl$12 = /* @__PURE__ */ template(`<code class=tsrd-masked-location>`);
var _tmpl$13 = /* @__PURE__ */ template(`<code class=tsrd-match-id>`);
var _tmpl$14 = /* @__PURE__ */ template(`<div role=button><div>`);
var _tmpl$15 = /* @__PURE__ */ template(`<li><div>`);
var _tmpl$16 = /* @__PURE__ */ template(`<li class=tsrd-history-overflow-container>This panel displays the most recent 15 navigations.`);
var _tmpl$17 = /* @__PURE__ */ template(`<div class=tsrd-cached-matches-container><div class=tsrd-details-header><div>Cached Matches</div><div class=tsrd-details-header-info>age / staleTime / gcTime</div></div><div>`);
var _tmpl$18 = /* @__PURE__ */ template(`<div class=tsrd-third-container><div class=tsrd-details-header>Match Details</div><div><div class=tsrd-match-details><div><div></div></div><div class=tsrd-match-details-info-label><div>ID:</div><div class=tsrd-match-details-info><code></code></div></div><div class=tsrd-match-details-info-label><div>State:</div><div class=tsrd-match-details-info></div></div><div class=tsrd-match-details-info-label><div>Last Updated:</div><div class=tsrd-match-details-info></div></div></div></div><div class=tsrd-details-header>Explorer</div><div class=tsrd-details-content>`);
var _tmpl$19 = /* @__PURE__ */ template(`<div class=tsrd-details-header>Loader Data`);
var _tmpl$20 = /* @__PURE__ */ template(`<div class=tsrd-details-content>`);
var _tmpl$21 = /* @__PURE__ */ template(`<div class=tsrd-fourth-container><div class=tsrd-details-header><span>Search Params</span></div><div class=tsrd-details-content>`);
var _tmpl$22 = /* @__PURE__ */ template(`<span style=margin-left:0.5rem>`);
var _tmpl$23 = /* @__PURE__ */ template(`<button type=button class=tsrd-copy-button aria-label="Copy value to clipboard">`);
var HISTORY_LIMIT = 15;
function Logo(props) {
  var _el$ = _tmpl$();
  spread(_el$, [props, { class: "tsrd-logo" }], true);
  return _el$;
}
function NavigateLink(props) {
  var _el$2 = _tmpl$2();
  var _el$3 = _el$2.firstChild;
  var _el$4 = _el$3.nextSibling;
  insert(_el$2, () => {
    return props.left;
  }, _el$3);
  insert(_el$3, () => {
    return props.children;
  });
  insert(_el$2, () => {
    return props.right;
  }, _el$4);
  effect(() => `tsrd-navigate-link ${props.class ?? ""}`, (_v$, _$p) => {
    className(_el$2, _v$, _$p);
  });
  return _el$2;
}
function RouteComp({ routerState, pendingMatches, router, route, isRoot, activeId, setActiveId }) {
  const matches = createMemo(() => pendingMatches().length ? pendingMatches() : routerState().matches);
  const match = createMemo(() => routerState().matches.find((d) => d.routeId === route.id));
  const param = createMemo(() => {
    try {
      if (match()?.params) {
        const p = match()?.params;
        const r = route.path || trimPath(route.id);
        if (r.startsWith("$")) {
          const trimmed = r.slice(1);
          if (p[trimmed])
            return `(${p[trimmed]})`;
        }
      }
      return "";
    } catch (error) {
      return "";
    }
  });
  const navigationTarget = createMemo(() => {
    if (isRoot)
      return;
    if (!route.path)
      return;
    const allParams = Object.assign({}, ...matches().map((m) => m.params));
    const segments = getRouteSegments(route);
    const pathname = segments ? interpolatePath(route.fullPath, segments, allParams, router().pathParamsDecoder) : route.fullPath;
    return segments && hasMissingPathParams(segments, allParams) ? undefined : pathname;
  });
  var _el$5 = _tmpl$5();
  var _el$6 = _el$5.firstChild;
  var _el$7 = _el$6.firstChild;
  _el$6._$$click = () => {
    if (match())
      setActiveId(activeId() === route.id ? "" : route.id);
  };
  insert(_el$6, createComponent(NavigateLink, {
    get class() {
      return match() ? "tsrd-routes-row" : "tsrd-routes-row tsrd-routes-row-unmatched";
    },
    get left() {
      return createComponent(Show, {
        get when() {
          return navigationTarget();
        },
        children: (navigate) => createComponent(NavigateButton, {
          get to() {
            return navigate();
          },
          router
        })
      });
    },
    get right() {
      return createComponent(AgeTicker, {
        get match() {
          return match();
        },
        router
      });
    },
    get children() {
      return [(() => {
        var _el$8 = _tmpl$3();
        var _el$9 = _el$8.firstChild;
        insert(_el$8, () => {
          return isRoot ? rootRouteId : route.path || trimPath(route.id);
        }, _el$9);
        return _el$8;
      })(), (() => {
        var _el$10 = _tmpl$4();
        insert(_el$10, param);
        return _el$10;
      })()];
    }
  }), null);
  insert(_el$5, (() => {
    var _c$ = memo(() => {
      return !!route.children?.length;
    });
    return () => {
      return _c$() ? (() => {
        var _el$11 = _tmpl$6();
        insert(_el$11, () => {
          return [...route.children].sort((a, b) => {
            return a.rank - b.rank;
          }).map((r) => createComponent(RouteComp, {
            routerState,
            pendingMatches,
            router,
            route: r,
            activeId,
            setActiveId
          }));
        });
        effect(() => readShallow(isRoot ? "" : "tsrd-nested-route-row"), (_v$, _$p) => {
          className(_el$11, _v$, _$p);
        });
        return _el$11;
      })() : null;
    };
  })(), null);
  effect(() => {
    return {
      e: `Open match details for ${route.id}`,
      t: `tsrd-routes-row-container${match() ? " tsrd-routes-row-container-match" : ""}${route.id === activeId() ? " tsrd-routes-row-container-active" : ""}`,
      a: `tsrd-match-indicator tsrd-match-indicator-${getRouteStatusColor(matches(), route)}`
    };
  }, ({ e, t, a }, _p$) => {
    e !== _p$?.e && setAttribute(_el$6, "aria-label", e);
    className(_el$6, t, _p$?.t);
    className(_el$7, a, _p$?.a);
  });
  return _el$5;
}
var BaseTanStackRouterDevtoolsPanel2 = function BaseTanStackRouterDevtoolsPanel({ ...props }) {
  const { isOpen = true, setIsOpen, handleDragStart, router, routerState, mountElement, shadowDOMTarget, ...panelProps } = props;
  if (mountElement)
    attachStyles2(mountElement, shadowDOMTarget);
  const { onCloseClick } = useDevtoolsOnClose();
  const { className: className$1, style, ...otherPanelProps } = panelProps;
  const [currentTab, setCurrentTab] = useLocalStorage2("tanstackRouterDevtoolsActiveTab", "routes");
  const [activeId, setActiveId] = useLocalStorage2("tanstackRouterDevtoolsActiveRouteId", "");
  const [history, setHistory] = createSignal([]);
  const [hasHistoryOverflowed, setHasHistoryOverflowed] = createSignal(false);
  const pendingMatches = () => {
    const matches = routerState().matches;
    return matches.some((match) => match.status === "pending") ? matches : [];
  };
  let cache = untrack(router)._cache;
  let cacheMatches = [...cache.values()];
  const [cachedMatches, setCachedMatches] = createSignal(cacheMatches);
  createEffect(router, (currentRouter) => {
    const refreshCache = () => {
      const next = currentRouter._cache;
      let valuesChanged = next.size !== cacheMatches.length;
      if (!valuesChanged) {
        let index = 0;
        for (const match of next.values())
          if (match !== cacheMatches[index++]) {
            valuesChanged = true;
            break;
          }
      }
      if (next !== cache || valuesChanged) {
        cache = next;
        cacheMatches = [...next.values()];
        setCachedMatches(cacheMatches);
      }
    };
    refreshCache();
    const interval = setInterval(refreshCache, 500);
    return () => clearInterval(interval);
  });
  createEffect(() => routerState().matches, (matches) => {
    const currentMatch = matches[matches.length - 1];
    if (!currentMatch)
      return;
    const historyUntracked = untrack(history);
    const lastMatch = historyUntracked[0];
    const sameLocation = lastMatch && lastMatch.pathname === currentMatch.pathname && JSON.stringify(lastMatch.search ?? {}) === JSON.stringify(currentMatch.search ?? {});
    if (!lastMatch || !sameLocation) {
      if (historyUntracked.length >= HISTORY_LIMIT)
        setHasHistoryOverflowed(true);
      setHistory((prev) => {
        const newHistory = [currentMatch, ...prev];
        newHistory.splice(HISTORY_LIMIT);
        return newHistory;
      });
    }
  });
  const activeMatch = createMemo(() => {
    return [
      ...pendingMatches(),
      ...routerState().matches,
      ...cachedMatches()
    ].find((d) => d.routeId === activeId() || d.id === activeId());
  });
  const hasSearch = createMemo(() => hasKeys(routerState().location.search));
  const explorerState = createMemo(() => {
    return {
      ...router(),
      state: routerState()
    };
  });
  const routerExplorerValue = createMemo(() => Object.fromEntries(multiSortBy(Object.keys(explorerState()), [
    "state",
    "routesById",
    "routesByPath",
    "options",
    "manifest"
  ].map((d) => (dd) => dd !== d)).map((key) => [key, explorerState()[key]]).filter((d) => typeof d[1] !== "function" && ![
    "stores",
    "basepath",
    "subscribers",
    "_scroll",
    "tempLocationKey",
    "latestLocation",
    "routeTree",
    "history"
  ].includes(d[0]))));
  const activeMatchLoaderData = createMemo(() => activeMatch()?.loaderData);
  const activeMatchValue = createMemo(() => activeMatch());
  const locationSearchValue = createMemo(() => routerState().location.search);
  var _el$12 = _tmpl$8();
  var _el$13 = _el$12.firstChild;
  var _el$14 = _el$13.nextSibling;
  var _el$15 = _el$14.firstChild;
  var _el$17 = _el$15.nextSibling.firstChild;
  var _el$18 = _el$14.nextSibling;
  var _el$20 = _el$18.firstChild.firstChild;
  var _el$22 = _el$20.nextSibling;
  var _el$23 = _el$22.firstChild;
  var _el$24 = _el$22.nextSibling;
  var _el$26 = _el$24.firstChild.firstChild;
  var _el$27 = _el$26.nextSibling;
  var _el$28 = _el$27.nextSibling;
  var _el$29 = _el$24.nextSibling;
  var _el$35 = _el$18.nextSibling;
  var _el$36 = _el$35.nextSibling;
  spread(_el$12, [{
    get class() {
      return `tsrd-devtools-panel TanStackRouterDevtoolsPanel ${className$1?.() ?? ""}`;
    },
    get style() {
      return style ? style() : "";
    }
  }, otherPanelProps], true);
  insert(_el$12, handleDragStart ? (() => {
    var _el$37 = _tmpl$9();
    addEvent(_el$37, "mousedown", handleDragStart, true);
    return _el$37;
  })() : null, _el$13);
  insert(_el$12, handleDragStart ? (() => {
    var _el$38 = _tmpl$10();
    _el$38._$$click = (e) => {
      if (setIsOpen)
        setIsOpen(false);
      onCloseClick(e);
    };
    return _el$38;
  })() : null, _el$14);
  insert(_el$15, createComponent(Logo, {
    "aria-label": "Close TanStack Router Devtools",
    onClick: (e) => {
      if (setIsOpen)
        setIsOpen(false);
      onCloseClick(e);
    }
  }));
  insert(_el$17, createComponent(Explorer, {
    label: "Router",
    value: routerExplorerValue,
    defaultExpanded: {
      state: {},
      context: {},
      options: {}
    },
    filterSubEntries: (subEntries) => {
      return subEntries.filter((d) => typeof d.value() !== "function");
    }
  }));
  insert(_el$20, (() => {
    var _c$2 = memo(() => {
      return !!routerState().location.maskedLocation;
    });
    return () => {
      return _c$2() ? _tmpl$11() : null;
    };
  })(), null);
  insert(_el$23, () => {
    return routerState().location.pathname;
  });
  insert(_el$22, (() => {
    var _c$3 = memo(() => {
      return !!routerState().location.maskedLocation;
    });
    return () => {
      return _c$3() ? (() => {
        var _el$40 = _tmpl$12();
        insert(_el$40, () => {
          return routerState().location.maskedLocation?.pathname;
        });
        return _el$40;
      })() : null;
    };
  })(), null);
  _el$26._$$click = () => {
    setCurrentTab("routes");
  };
  _el$27._$$click = () => {
    setCurrentTab("matches");
  };
  _el$28._$$click = () => {
    setCurrentTab("history");
  };
  insert(_el$29, createComponent(Switch, { get children() {
    return [
      createComponent(Match, {
        get when() {
          return currentTab() === "routes";
        },
        get children() {
          return createComponent(Show, {
            get when() {
              return router().routeTree;
            },
            keyed: true,
            children: (routeTree) => createComponent(RouteComp, {
              routerState,
              pendingMatches,
              router,
              route: routeTree,
              isRoot: true,
              activeId,
              setActiveId
            })
          });
        }
      }),
      createComponent(Match, {
        get when() {
          return currentTab() === "matches";
        },
        get children() {
          var _el$30 = _tmpl$6();
          insert(_el$30, () => {
            return (pendingMatches().length ? pendingMatches() : routerState().matches).map((match, _i) => {
              var _el$41 = _tmpl$14();
              var _el$42 = _el$41.firstChild;
              _el$41._$$click = () => setActiveId(activeId() === match.id ? "" : match.id);
              insert(_el$41, createComponent(NavigateLink, {
                get left() {
                  return createComponent(NavigateButton, {
                    get to() {
                      return match.pathname;
                    },
                    get params() {
                      return match.params;
                    },
                    get search() {
                      return match.search;
                    },
                    router
                  });
                },
                get right() {
                  return createComponent(AgeTicker, {
                    match,
                    router
                  });
                },
                get children() {
                  var _el$43 = _tmpl$13();
                  insert(_el$43, () => {
                    return `${match.routeId === rootRouteId ? rootRouteId : match.pathname}`;
                  });
                  return _el$43;
                }
              }), null);
              effect(() => {
                return {
                  e: `Open match details for ${match.id}`,
                  t: readShallow(match === activeMatch() ? "tsrd-match-row tsrd-match-row-active" : "tsrd-match-row"),
                  a: `tsrd-match-indicator tsrd-match-indicator-${getStatusColor(match)}`
                };
              }, ({ e, t, a }, _p$) => {
                e !== _p$?.e && setAttribute(_el$41, "aria-label", e);
                className(_el$41, t, _p$?.t);
                className(_el$42, a, _p$?.a);
              });
              return _el$41;
            });
          });
          return _el$30;
        }
      }),
      createComponent(Match, {
        get when() {
          return currentTab() === "history";
        },
        get children() {
          var _el$31 = _tmpl$7();
          var _el$32 = _el$31.firstChild;
          var _el$33 = _el$32.firstChild;
          var _el$34 = _el$33.nextSibling;
          insert(_el$32, createComponent(For, {
            get each() {
              return history();
            },
            children: (match, index) => (() => {
              var _el$44 = _tmpl$15();
              var _el$45 = _el$44.firstChild;
              insert(_el$44, createComponent(NavigateLink, {
                get left() {
                  return createComponent(NavigateButton, {
                    get to() {
                      return match.pathname;
                    },
                    get params() {
                      return match.params;
                    },
                    get search() {
                      return match.search;
                    },
                    router
                  });
                },
                get right() {
                  return createComponent(AgeTicker, {
                    match,
                    router
                  });
                },
                get children() {
                  var _el$46 = _tmpl$13();
                  insert(_el$46, () => {
                    return `${match.routeId === rootRouteId ? rootRouteId : match.pathname}`;
                  });
                  return _el$46;
                }
              }), null);
              effect(() => {
                return {
                  e: readShallow(match === activeMatch() ? "tsrd-match-row tsrd-match-row-active" : "tsrd-match-row"),
                  t: `tsrd-match-indicator tsrd-match-indicator-${index() === 0 ? "green" : "gray"}`
                };
              }, ({ e, t }, _p$) => {
                className(_el$44, e, _p$?.e);
                className(_el$45, t, _p$?.t);
              });
              return _el$44;
            })()
          }), _el$33);
          insert(_el$32, (() => {
            var _c$4 = memo(() => {
              return !!hasHistoryOverflowed();
            });
            return () => {
              return _c$4() ? _tmpl$16() : null;
            };
          })(), _el$34);
          return _el$31;
        }
      })
    ];
  } }));
  insert(_el$18, (() => {
    var _c$5 = memo(() => {
      return !!cachedMatches().length;
    });
    return () => {
      return _c$5() ? (() => {
        var _el$48 = _tmpl$17();
        var _el$50 = _el$48.firstChild.nextSibling;
        insert(_el$50, () => {
          return cachedMatches().map((match) => {
            var _el$51 = _tmpl$14();
            var _el$52 = _el$51.firstChild;
            _el$51._$$click = () => setActiveId(activeId() === match.id ? "" : match.id);
            insert(_el$51, createComponent(NavigateLink, {
              get left() {
                return createComponent(NavigateButton, {
                  get to() {
                    return match.pathname;
                  },
                  get params() {
                    return match.params;
                  },
                  get search() {
                    return match.search;
                  },
                  router
                });
              },
              get right() {
                return createComponent(AgeTicker, {
                  match,
                  router
                });
              },
              get children() {
                var _el$53 = _tmpl$13();
                insert(_el$53, () => {
                  return `${match.id}`;
                });
                return _el$53;
              }
            }), null);
            effect(() => {
              return {
                e: `Open match details for ${match.id}`,
                t: readShallow(match === activeMatch() ? "tsrd-match-row tsrd-match-row-active" : "tsrd-match-row"),
                a: `tsrd-match-indicator tsrd-match-indicator-${getStatusColor(match)}`
              };
            }, ({ e, t, a }, _p$) => {
              e !== _p$?.e && setAttribute(_el$51, "aria-label", e);
              className(_el$51, t, _p$?.t);
              className(_el$52, a, _p$?.a);
            });
            return _el$51;
          });
        });
        return _el$48;
      })() : null;
    };
  })(), null);
  insert(_el$12, (() => {
    var _c$6 = memo(() => {
      return !!(activeMatch() && activeMatch()?.status);
    });
    return () => {
      return _c$6() ? (() => {
        var _el$54 = _tmpl$18();
        var _el$56 = _el$54.firstChild.nextSibling;
        var _el$58 = _el$56.firstChild.firstChild;
        var _el$59 = _el$58.firstChild;
        var _el$60 = _el$58.nextSibling;
        var _el$63 = _el$60.firstChild.nextSibling.firstChild;
        var _el$64 = _el$60.nextSibling;
        var _el$66 = _el$64.firstChild.nextSibling;
        var _el$69 = _el$64.nextSibling.firstChild.nextSibling;
        var _el$70 = _el$56.nextSibling;
        var _el$71 = _el$70.nextSibling;
        insert(_el$59, (() => {
          var _c$8 = memo(() => {
            return !!(activeMatch()?.status === "success" && activeMatch()?.isFetching);
          });
          return () => {
            return _c$8() ? "fetching" : activeMatch()?.status;
          };
        })());
        insert(_el$63, () => {
          return activeMatch()?.id;
        });
        insert(_el$66, (() => {
          var _c$9 = memo(() => {
            return !!pendingMatches().find((d) => d.id === activeMatch()?.id);
          });
          return () => {
            return _c$9() ? "Pending" : routerState().matches.find((d) => d.id === activeMatch()?.id) ? "Active" : "Cached";
          };
        })());
        insert(_el$69, (() => {
          var _c$10 = memo(() => {
            return !!activeMatch()?.updatedAt;
          });
          return () => {
            return _c$10() ? new Date(activeMatch()?.updatedAt).toLocaleTimeString() : "N/A";
          };
        })());
        insert(_el$54, (() => {
          var _c$11 = memo(() => {
            return !!activeMatchLoaderData();
          });
          return () => {
            return _c$11() ? [_tmpl$19(), (() => {
              var _el$73 = _tmpl$20();
              insert(_el$73, createComponent(Explorer, {
                label: "loaderData",
                value: activeMatchLoaderData,
                defaultExpanded: {}
              }));
              return _el$73;
            })()] : null;
          };
        })(), _el$70);
        insert(_el$71, createComponent(Explorer, {
          label: "Match",
          value: activeMatchValue,
          defaultExpanded: {}
        }));
        effect(() => `tsrd-match-status tsrd-match-status-${getStatusColor(activeMatch())}`, (_v$, _$p) => {
          className(_el$58, _v$, _$p);
        });
        return _el$54;
      })() : null;
    };
  })(), _el$35);
  insert(_el$12, (() => {
    var _c$7 = memo(() => {
      return !!hasSearch();
    });
    return () => {
      return _c$7() ? (() => {
        var _el$74 = _tmpl$21();
        var _el$75 = _el$74.firstChild;
        var _el$77 = _el$75.nextSibling;
        insert(_el$75, typeof navigator !== "undefined" ? (() => {
          var _el$78 = _tmpl$22();
          insert(_el$78, createComponent(CopyButton, { getValue: () => {
            const search = routerState().location.search;
            return JSON.stringify(search);
          } }));
          return _el$78;
        })() : null, null);
        insert(_el$77, createComponent(Explorer, {
          value: locationSearchValue,
          get defaultExpanded() {
            return untrack(() => Object.keys(routerState().location.search).reduce((obj, next) => {
              obj[next] = {};
              return obj;
            }, {}));
          }
        }));
        return _el$74;
      })() : null;
    };
  })(), _el$36);
  effect(() => {
    return {
      e: currentTab() === "routes",
      t: `tsrd-route-matches-toggle-btn tsrd-route-matches-toggle-btn-border${currentTab() === "routes" ? " tsrd-route-matches-toggle-btn-active" : ""}`,
      a: currentTab() === "matches",
      o: `tsrd-route-matches-toggle-btn tsrd-route-matches-toggle-btn-border${currentTab() === "matches" ? " tsrd-route-matches-toggle-btn-active" : ""}`,
      i: currentTab() === "history",
      n: `tsrd-route-matches-toggle-btn${currentTab() === "history" ? " tsrd-route-matches-toggle-btn-active" : ""}`
    };
  }, ({ e, t, a, o, i, n }, _p$) => {
    e !== _p$?.e && setAttribute(_el$26, "disabled", e);
    className(_el$26, t, _p$?.t);
    a !== _p$?.a && setAttribute(_el$27, "disabled", a);
    className(_el$27, o, _p$?.o);
    i !== _p$?.i && setAttribute(_el$28, "disabled", i);
    className(_el$28, n, _p$?.n);
  });
  return _el$12;
};
function CopyButton({ getValue }) {
  const [copied, setCopied] = createSignal(false);
  let timeoutId = null;
  const handleCopy = async () => {
    if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) {
      console.warn("TanStack Router Devtools: Clipboard API unavailable");
      return;
    }
    try {
      const value = getValue();
      await navigator.clipboard.writeText(value);
      setCopied(true);
      if (timeoutId)
        clearTimeout(timeoutId);
      timeoutId = setTimeout(() => setCopied(false), 2500);
    } catch (e) {
      console.error("TanStack Router Devtools: Failed to copy", e);
    }
  };
  onCleanup(() => {
    if (timeoutId)
      clearTimeout(timeoutId);
  });
  var _el$79 = _tmpl$23();
  _el$79._$$click = handleCopy;
  insert(_el$79, () => {
    return copied() ? "✅" : "\uD83D\uDCCB";
  });
  effect(() => copied() ? "Copied!" : "Copy", (_v$) => {
    setAttribute(_el$79, "title", _v$);
  });
  return _el$79;
}
delegateEvents(["click", "mousedown"]);
export { attachStyles2, useLocalStorage2, BaseTanStackRouterDevtoolsPanel_exports2, BaseTanStackRouterDevtoolsPanel2 };
