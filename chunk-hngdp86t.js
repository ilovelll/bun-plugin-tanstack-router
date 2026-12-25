// node_modules/@tanstack/router-core/dist/esm/root.js
var rootRouteId = "__root__";

// node_modules/@tanstack/router-core/dist/esm/utils.js
function last(arr) {
  return arr[arr.length - 1];
}
function functionalUpdate(updater, previous) {
  if (typeof updater === "function")
    return updater(previous);
  return updater;
}
var hasOwn = Object.prototype.hasOwnProperty;
function hasKeys(obj) {
  for (const key in obj)
    if (hasOwn.call(obj, key))
      return true;
  return false;
}
var createNull = () => Object.create(null);
var nullReplaceEqualDeep = (prev, next) => replaceEqualDeep(prev, next, true);
function replaceEqualDeep(prev, next, _nullProto, _depth = 0) {
  if (isServer)
    return next;
  if (prev === next)
    return prev;
  if (_depth++ > 500)
    return next;
  const array = Array.isArray(prev) && Array.isArray(next);
  if (!array && !(isPlainObject(prev) && isPlainObject(next)))
    return next;
  const prevKeys = Object.keys(prev);
  const previousCount = prevKeys.length;
  const nextKeys = Object.keys(next);
  const length = nextKeys.length;
  if (array ? previousCount !== prev.length || length !== next.length || previousCount && last(prevKeys) !== `${previousCount - 1}` || length && last(nextKeys) !== `${length - 1}` : previousCount !== Object.getOwnPropertyNames(prev).length || length !== Object.getOwnPropertyNames(next).length || Object.getOwnPropertySymbols(next).length)
    return next;
  let i = 0;
  let child;
  let previous;
  let key;
  if (array) {
    for (;i < length; i++) {
      key = i;
      previous = prev[key];
      child = next[key];
      child = previous === child ? previous : typeof previous === "object" ? replaceEqualDeep(previous, child, _nullProto, _depth) : child;
      if (child !== previous)
        break;
    }
    if (i === length && previousCount === length)
      return prev;
  } else {
    let equal = previousCount === length;
    let unchanged = true;
    for (;i < length; i++) {
      key = nextKeys[i];
      previous = prev[key];
      const incoming = next[key];
      child = previous === incoming ? previous : typeof previous === "object" ? replaceEqualDeep(previous, incoming, _nullProto, _depth) : incoming;
      equal &&= child === previous && (prevKeys[i] === key || hasOwn.call(prev, key));
      unchanged &&= Object.is(child, incoming);
      prevKeys[i] = child;
    }
    if (equal)
      return Object.getOwnPropertySymbols(prev).length ? next : prev;
    if (unchanged)
      return next;
  }
  const copy = array ? nextKeys.fill(0) : _nullProto ? createNull() : {};
  for (let j = 0;j < length; j++) {
    key = array ? j : nextKeys[j];
    if (array) {
      previous = prev[key];
      if (j > i) {
        child = next[key];
        child = previous === child ? previous : typeof previous === "object" ? replaceEqualDeep(previous, child, _nullProto, _depth) : child;
      }
      copy[key] = j < i ? previous : child;
    } else
      copy[key] = prevKeys[j];
  }
  return copy;
}
function isPlainObject(o) {
  if (!o || typeof o !== "object")
    return false;
  return (Object.getPrototypeOf(o)?.constructor ?? Object) === Object;
}
function deepEqual(a, b, partial, explicitUndefined) {
  if (a === b)
    return true;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length)
      return false;
    for (let i = 0, l = a.length;i < l; i++) {
      const av = a[i];
      const bv = b[i];
      if (av !== bv && !deepEqual(av, bv, partial, explicitUndefined))
        return false;
    }
    return true;
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    if (partial) {
      for (const k in b)
        if (explicitUndefined || b[k] !== undefined) {
          if (!deepEqual(a[k], b[k], partial, explicitUndefined))
            return false;
        }
      return true;
    }
    let aCount = 0;
    if (explicitUndefined)
      aCount = Object.keys(a).length;
    else
      for (const k in a)
        if (a[k] !== undefined)
          aCount++;
    for (const k in b)
      if (explicitUndefined || b[k] !== undefined) {
        if (aCount-- === 0)
          return false;
        const av = a[k];
        if (!deepEqual(av, b[k], partial, explicitUndefined) || av === undefined && explicitUndefined && !(k in a))
          return false;
      }
    return aCount === 0;
  }
  return false;
}
function isModuleNotFoundError(error) {
  return typeof error?.message === "string" && /^(?:(?:Failed to fetch|error loading) dynamically imported module|Importing a module script failed)/.test(error.message);
}
function isPromise(value) {
  return Boolean(value && typeof value === "object" && typeof value.then === "function");
}
function findLast(array, predicate) {
  for (let i = array.length - 1;i >= 0; i--) {
    const item = array[i];
    if (predicate(item))
      return item;
  }
}
var PATH_UNSAFE_RE = /[\x00-\x1f\x7f"<>`{}]/g;
function sanitizePathSegment(segment) {
  return segment.replace(PATH_UNSAFE_RE, (ch) => "%" + ch.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0"));
}
function decodeSegment(segment) {
  let decoded;
  try {
    decoded = decodeURI(segment);
  } catch {
    decoded = segment.replaceAll(/%[0-9A-F]{2}/gi, (match) => {
      try {
        return decodeURI(match);
      } catch {
        return match;
      }
    });
  }
  return sanitizePathSegment(decoded);
}
var DEFAULT_PROTOCOL_ALLOWLIST = [
  "http:",
  "https:",
  "mailto:",
  "tel:"
];
function getUrlScheme(url) {
  if (url[0] === "/")
    return;
  if (!url.includes(":"))
    return;
  return /^[\x00-\x20]*([a-z][a-z\d+.\t\n\r-]*:)/i.exec(url)?.[1]?.replace(/[\t\n\r]/g, "").toLowerCase();
}
var protocolRelativePrefixRegex = /^[\x00-\x20]*[\\/][\t\n\r]*[\\/]/;
function isDangerousProtocol(url, allowlist) {
  if (!url)
    return false;
  if (protocolRelativePrefixRegex.test(url))
    return true;
  const scheme = getUrlScheme(url);
  return scheme ? !allowlist.has(scheme) : false;
}
function decodePath(path) {
  if (!path)
    return path;
  let result = path;
  if (/[%\\\x00-\x1f\x7f]/.test(path)) {
    const re = /%25|%5C/gi;
    let cursor = 0;
    let match;
    result = "";
    while ((match = re.exec(path)) !== null) {
      result += decodeSegment(path.slice(cursor, match.index)) + match[0];
      cursor = re.lastIndex;
    }
    result += decodeSegment(cursor ? path.slice(cursor) : path);
  }
  return result;
}
function encodePathLikeUrl(path) {
  if (!/[\s\u0080-\uFFFF]/.test(path))
    return path;
  return path.replace(/[\s\u0080-\uFFFF]+/g, encodeURIComponent);
}

// node_modules/@tanstack/router-core/dist/esm/path.js
function cleanPath(path) {
  return path.replace(/\/{2,}/g, "/");
}
function trimPathLeft(path) {
  return path === "/" ? path : path.replace(/^\/+/, "");
}
function trimPathRight(path) {
  const len = path.length;
  return len > 1 && path[len - 1] === "/" ? path.replace(/\/+$/, "") : path;
}
function trimPath(path) {
  return trimPathRight(trimPathLeft(path));
}
function removeTrailingSlash(value, basepath) {
  if (value?.endsWith("/") && value !== "/" && value !== `${basepath}/`)
    return value.slice(0, -1);
  return value;
}
function resolvePath(base, to, trailingSlash = "never", cache) {
  if (to.includes("//"))
    to = cleanPath(to);
  if (to.startsWith("/")) {
    if (to.length === 1 || trailingSlash === "preserve")
      return to;
    if (trailingSlash === "always")
      return to.endsWith("/") ? to : `${to}/`;
    return to.endsWith("/") ? to.slice(0, -1) : to;
  }
  const isBase = to === ".";
  let key;
  if (cache) {
    key = isBase ? base : base + "\x00" + to;
    const cached = cache.get(key);
    if (cached)
      return cached;
  }
  let baseSegments;
  if (isBase)
    baseSegments = base.split("/");
  else {
    if (base.includes("//"))
      base = cleanPath(base);
    baseSegments = base.split("/");
    while (baseSegments.length > 1 && last(baseSegments) === "")
      baseSegments.pop();
    const toSegments = to.split("/");
    for (let index = 0, length = toSegments.length;index < length; index++) {
      const value = toSegments[index];
      if (value === "") {
        if (!index)
          baseSegments = [value];
        else if (index === length - 1)
          baseSegments.push(value);
      } else if (value === "..") {
        if (baseSegments.length > 1)
          baseSegments.pop();
        else
          baseSegments = [""];
      } else if (value === ".") {} else
        baseSegments.push(value);
    }
  }
  if (baseSegments.length > 1) {
    if (last(baseSegments) === "") {
      if (trailingSlash === "never")
        baseSegments.pop();
    } else if (trailingSlash === "always")
      baseSegments.push("");
  }
  const joined = baseSegments.join("/");
  const result = (isBase ? cleanPath(joined) : joined) || "/";
  if (key && cache)
    cache.set(key, result);
  return result;
}
function compileDecodeCharMap(pathParamsAllowedCharacters) {
  const charMap = new Map(pathParamsAllowedCharacters.map((char) => [encodeURIComponent(char), char]));
  const regex = new RegExp([...charMap.keys()].join("|").replace(/[.*()]/g, "\\$&"), "g");
  return (encoded) => encoded.replace(regex, (match) => charMap.get(match) ?? match);
}
function getRouteSegments(route) {
  return route._interpolation;
}
function isMissingSplat(value) {
  return value == null || value === "";
}
function hasMissingPathParams(segments, params) {
  return segments.some((part) => {
    if (typeof part === "string")
      return false;
    const [kind, key] = part;
    return kind === 2 ? isMissingSplat(params[key]) : kind === 1 && !(key in params);
  });
}
function encodeParam(key, value, decoder) {
  if (typeof value !== "string")
    return "" + (value ?? undefined);
  const splat = key === "_splat";
  if (splat && (!value || /^[a-zA-Z0-9\-._~!/]*$/.test(value)))
    return value;
  let encoded = encodeURIComponent(value);
  if (splat)
    encoded = encoded.replaceAll("%2F", "/");
  return decoder ? decoder(encoded) : encoded;
}
function interpolatePath(path, segments, params, decoder, usedParams) {
  const trailingSlash = path.endsWith("/") ? "/" : "";
  let joined = "";
  for (const part of segments) {
    if (typeof part === "string") {
      joined += part;
      continue;
    }
    const [kind, key, prefix, rawSuffix] = part;
    const splat = kind === 2;
    const suffix = splat && rawSuffix !== undefined ? rawSuffix + trailingSlash : rawSuffix;
    let paramValue = params[key];
    if (kind === 3 && paramValue == null)
      continue;
    if (usedParams) {
      usedParams[key] = paramValue;
      if (splat)
        usedParams["*"] = paramValue;
    }
    if (splat && isMissingSplat(paramValue)) {
      if (prefix === "/" && !suffix)
        continue;
      paramValue = "";
    }
    joined += prefix + encodeParam(key, paramValue, decoder) + (suffix || "");
  }
  return joined + trailingSlash || "/";
}

// node_modules/@tanstack/router-core/dist/esm/isServer/development.js
var isServer = undefined;
// node_modules/@tanstack/router-devtools-core/dist/esm/context-d2e735e9.js
var NotReadyError = class extends Error {
  constructor(r) {
    const o = Error;
    const t = o.stackTraceLimit;
    if (t)
      o.stackTraceLimit = 0;
    super();
    if (t)
      o.stackTraceLimit = t;
    this.source = r;
  }
};
var StatusError = class extends Error {
  constructor(r, o) {
    try {
      var t = String(o instanceof Error ? o.message : o);
    } catch {}
    super(t, { cause: o });
    this.source = r;
  }
};
function unwrapStatusError(r) {
  return r instanceof StatusError ? r.cause : r;
}
var NoOwnerError = class extends Error {
  constructor() {
    super("");
  }
};
var ContextNotFoundError = class extends Error {
  constructor() {
    super("");
  }
};
var REACTIVE_MANUAL_WRITE = 1024;
var REACTIVE_FRAME_READ = 2048;
var REACTIVE_MISSED_WAKE = 4096;
var REACTIVE_STAGED_READ = 16384;
var REACTIVE_LANE_READ = 1 << 17;
var REACTIVE_RELEASE_AFTER = 1 << 22;
var REACTIVE_OWNER_READS = 1 << 23;
var CONFIG_HELD_FRAME = 1 << 20;
var CONFIG_INPUTS_PUBLISHED = 1024;
var CONFIG_STAGED_ERROR = 1 << 21;
var CONFIG_REDERIVE = 16384;
var CONFIG_PROMOTED = 1 << 22;
var CONFIG_FRAME = 1 << 23;
var NOT_PENDING = {};
var SUPPORTS_PROXY = typeof Proxy === "function";
var defaultContext = {};
var $REFRESH = Symbol("refresh");
var NewSet = Set;
function markDisposal(e) {
  let n = e.pe;
  while (n) {
    n.R |= 32;
    markDisposal(n);
    n = n.Ge;
  }
}
function dispose(e) {
  e.l &= -33;
  unobserved(e);
}
var cleanupError;
function runCleanup(e) {
  try {
    e();
  } catch (e) {
    cleanupError ||= [e];
    schedule();
  }
}
function rethrowCleanupError(e) {
  const n = cleanupError;
  cleanupError = undefined;
  if (n && !e)
    throw n[0];
}
function disposeChildren(e, n = false, r) {
  const t = e.R;
  if (t & 64)
    return;
  if (n) {
    if (!r && e.T !== null && (e.T.me !== null || e.T.Le !== null))
      disposeChildren(e, false, true);
    e.R = t | 64;
    if (e.X) {
      clearInFlight(e);
      if (e.m & 1 && e.T?.Re != null || t & 2048 || pendingNodes.length)
        schedule();
    }
  }
  let l = r ? e.T.me : e.pe;
  if (r)
    e.T.me = null;
  else
    e.pe = null;
  while (l) {
    l.l &= -33;
    deleteFromHeap(l, dirtyQueue);
    clearDeps(l);
    l.Me = l;
    disposeChildren(l, true);
    l = l.Ge;
  }
  if (!r)
    e.be = 0;
  if (n && !r && !(t & 32) && e._parent !== null && !(e._parent.R & 64)) {
    const n = e.Me;
    const r = e.Ge;
    if (n !== null)
      n.Ge = r;
    else
      e._parent.pe = r;
    if (r !== null)
      r.Me = n;
    e.Me = null;
  }
  runDisposal(e, r);
  if (n && e.ze) {
    const n = e.ze;
    e.ze = undefined;
    runCleanup(n);
  }
}
function linkChild(e, n) {
  const r = e.pe;
  n.Me = null;
  n.Ge = r;
  if (r !== null)
    r.Me = n;
  e.pe = n;
}
function runDisposal(e, n) {
  const r = n ? e.T.Le : e.ke;
  if (!r)
    return;
  if (n)
    e.T.Le = null;
  else
    e.ke = null;
  if (Array.isArray(r))
    for (let e = r.length - 1;e >= 0; e--)
      runCleanup(r[e]);
  else
    runCleanup(r);
}
function childId(e, n) {
  while (e.l & 4 && e._parent)
    e = e._parent;
  if (e.id != null)
    return formatId(e.id, n ? e.be++ : e.be);
  throw new Error;
}
function getNextChildId(e) {
  return childId(e, true);
}
function inheritId(e, n, r) {
  return e?.id ?? (n ? r?.id : r?.id != null ? getNextChildId(r) : undefined);
}
function formatId(e, n) {
  const r = n.toString(36), t = r.length - 1;
  return e + (t ? String.fromCharCode(64 + t) : "") + r;
}
function getOwner() {
  return context;
}
function cleanup(e, n = context) {
  if (!n)
    return e;
  if (!n.ke)
    n.ke = e;
  else if (Array.isArray(n.ke))
    n.ke.push(e);
  else
    n.ke = [n.ke, e];
  return e;
}
function disposeRootSelf(e = true) {
  disposeChildren(this, e);
  if (cleanupError && !globalQueue.Y)
    rethrowCleanupError();
}
function createOwner(e) {
  const n = context;
  const r = e?.transparent ?? false;
  const t = {
    id: inheritId(e, r, n),
    l: r ? 4 : 0,
    R: 0,
    Qe: true,
    Ke: n?.Qe ? n.Ke : n,
    pe: null,
    Ge: null,
    Me: null,
    ke: null,
    A: n?.A || defaultContext,
    be: 0,
    T: null,
    _parent: n,
    dispose: disposeRootSelf
  };
  if (n)
    linkChild(n, t);
  return t;
}
function createRoot$1(e, n) {
  const r = createOwner(n);
  return runWithOwner(r, () => e(disposeRootSelf.bind(r, true)));
}
var laneStageHook = null;
var guessing = false;
var catchHook = null;
var freshHook = null;
var hiddenHook = null;
var boundarySeamHook = null;
var heldRunHook = null;
function installBoundaryHooks(e, o, n, t, l) {
  catchHook = e;
  freshHook = o;
  hiddenHook = n;
  boundarySeamHook = t;
  heldRunHook = l;
}
var observeFlightHook = null;
var transactions = [];
function newTransaction(e, o = null) {
  const n = {
    ln: [],
    rn: [[], []],
    fn: [],
    eo: null,
    _parent: o,
    P: e,
    Pe: null,
    tt: 0,
    nt: false,
    nn: null,
    Ue: false,
    un: false,
    I: null
  };
  if (!e)
    transactions.push(n);
  return n;
}
var passLane = null;
function setPassLane(e) {
  passLane = e;
}
var flushTransaction = null;
var passTx = null;
function joinPassTx(e, o) {
  if (globalQueue.Y && !o || flushTransaction !== null)
    return joinFuture(e);
  if (passTx === null)
    passTx = resolveTx(e);
  else
    merge$1(resolveTx(e), passTx);
  schedule();
}
function txOf(e) {
  return e.T.Re = resolveTx(e.T.Re);
}
function liveTx(e) {
  e = resolveTx(e);
  return transactions.indexOf(e) !== -1 ? e : null;
}
function resolveTx(e) {
  while (e.eo !== null)
    e = e.eo;
  return e;
}
function joinFuture(e) {
  const o = flushTransaction;
  if (o === null)
    flushTransaction = e === null ? newTransaction(false) : resolveTx(e);
  else if (e !== null)
    merge$1(resolveTx(e), o);
  if (!globalQueue.Y)
    schedule();
}
function merge$1(e, o) {
  e = resolveTx(e);
  o = resolveTx(o);
  if (e === o || e.P || o.P)
    return;
  e.eo = o;
  o.tt += e.tt;
  o.nt ||= e.nt;
  append(o.ln, e.ln);
  append(o.rn[0], e.rn[0]);
  append(o.rn[1], e.rn[1]);
  append(o.fn, e.fn);
  if (e.I !== null)
    append(o.I ??= [], e.I);
  transactions.splice(transactions.indexOf(e), 1);
}
function blocked(e) {
  const o = judge;
  judge ??= e;
  const n = e.tt !== 0 || blockedBy(e.ln, e) || false;
  judge = o;
  return n;
}
var judge = null;
function ownSource(e, o) {
  const n = e.T?.se;
  if (n === undefined)
    return true;
  for (const e of n) {
    const n = e.T?.Re;
    if (n == null || resolveTx(n) === o)
      return true;
  }
  return false;
}
function blockedBy(e, o, n = false) {
  for (let t = 0;t < e.length; t++) {
    const l = e[t];
    if (!(l.m & 1) || l.R & 64 || l.l & 8192 || l.T.Re !== null && txOf(l) !== o || n && !ownSource(l, o) || guessing)
      continue;
    if (l.i === 1) {
      if (onScreen(l, judge ?? o))
        return true;
      continue;
    }
    for (let e = l.o;e !== null; e = e.t) {
      const n = e.u;
      if ((n.i === 1 && n.m & 1 && true || n.R & 2048 || n.l & 16384 && n.m === 1) && (e.Ne === n.de || n.T?.U != null) && !(n.R & 64) && onScreen(n, judge ?? o))
        return true;
    }
  }
  return false;
}
function onScreen(e, o) {
  return !hiddenHook?.(e) && !(e.R & 32 && removalStagedBy(e, o));
}
function removalStagedBy(e, o) {
  while (e?.R & 32)
    e = e._parent;
  return e?.l & 256 && e.T?.Re != null && txOf(e) === resolveTx(o);
}
var heldTrims = [];
function heldTrim(e) {
  heldTrims.push(e);
}
var deferredZombies = [];
function deferZombie(e) {
  deleteFromHeap(e, dirtyQueue);
  e.R &= -4;
  deferredZombies.push(e);
}
function holdNode(e, o) {
  e.l |= 256;
  list(e, o);
}
function list(e, o) {
  const n = ext(e);
  if (n.Re === o)
    return;
  n.Re = o;
  o.ln.push(e);
}
function holdFrame(e, o) {
  for (let n = e.pe;n !== null; n = n.Ge) {
    if (n.T?.Re?.P)
      continue;
    if (n.X !== undefined) {
      if (!(n.l & 256))
        holdNode(n, o);
      n.l |= CONFIG_HELD_FRAME;
    }
    holdFrame(n, o);
  }
}
function heldUnder(e, o, n) {
  for (let t = e.pe;t !== null; t = t.Ge) {
    if ((t.l & 2304) === 256 && txOf(t) !== o)
      n(t);
    heldUnder(t, o, n);
  }
}
function unhold(e) {
  e.T.Re = null;
  e.l &= -257;
}
var dirtyQueue = {
  et: new Array(2000).fill(undefined),
  p: false,
  Fe: 0,
  Et: 0
};
var clock = 0;
var scheduled = false;
var halted = false;
var haltNotified = false;
var syncDepth = 0;
function schedule() {
  if (halted) {
    notifyHalted();
    return;
  }
  if (scheduled)
    return;
  scheduled = true;
  if (!syncDepth && !globalQueue.Y)
    queueMicrotask(flush);
}
var ROOT_ERROR_HOOK = Symbol.for("solid-js/root-error-hook");
var HALTED = "[REACTIVITY_HALTED]";
function haltReactivity(e) {
  if (halted)
    return;
  halted = true;
  rethrowCleanupError(true);
  let o = HALTED;
  const n = e !== undefined && globalThis.reportError;
  n || e === undefined ? console.error(o) : console.error(o, e);
  n && n(e);
}
function notifyHalted() {
  if (haltNotified)
    return;
  haltNotified = true;
  console.error(HALTED);
}
var GlobalQueue = class GlobalQueue {
  rn = [[], []];
  Y = false;
  flush() {
    if (this.Y)
      return;
    this.Y = true;
    resyncUnflushedCompanions();
    passLane = null;
    passTx = null;
    try {
      sweepDormant();
      runHeap(dirtyQueue, GlobalQueue._e);
      this.settle();
      clock++;
      scheduled = dirtyQueue.Et >= dirtyQueue.Fe || pendingNodes.length !== 0;
      this.run(1);
      this.run(2);
    } finally {
      this.Y = false;
      passTx = null;
    }
  }
  settle() {
    const e = flushTransaction;
    flushTransaction = null;
    const o = e !== null && !e.P ? resolveTx(e) : null;
    if (o !== null) {
      const e = pendingNodes.length;
      for (let n = 0;n < e; n++) {
        const e = pendingNodes[n];
        if (!(e.l & 2304) && (e.T === null || e.T.Re === null || !e.T.Re.P)) {
          if (e.ue === NOT_PENDING && e.m & 4 && e.i !== 1)
            continue;
          if (e.ue !== NOT_PENDING && !(e.m & 5) && e.T?.me == null && e.T?.Le == null && !e.T?.Te && isSame(e, e.le, e.ue)) {
            e.ue = NOT_PENDING;
            e.l &= -129;
            continue;
          }
          holdNode(e, o);
        }
        if (e.l & 128)
          holdFrame(e, o);
      }
      pendingNodes.length = 0;
      deferredZombies.splice(0);
    } else {
      commitPendingNodes();
      for (let e = 0;e < heldTrims.length; e++) {
        const o = heldTrims[e];
        if (o.T?.U == null && !o.Ae)
          trimStaleDeps(o);
      }
    }
    if (heldTrims.length)
      heldTrims.length = 0;
    const n = this.rn;
    this.rn = [[], []];
    for (let e = transactions.length - 1;e >= 0; e--) {
      const o = transactions[e];
      if (blocked(o))
        continue;
      transactions.splice(e, 1);
      land(o);
      e = transactions.length;
    }
    const l = o && liveTx(o);
    const s = l !== null;
    for (let e = 0;e < 2; e++) {
      if (s)
        append(l.rn[e], n[e]);
      this.rn[e] = s || this.rn[e].length ? [].concat(s ? [] : n[e], this.rn[e]) : n[e];
    }
    if (deferredZombies.length !== 0) {
      const e = deferredZombies.splice(0).sort((e, o) => e.he - o.he);
      for (let o = 0;o < e.length; o++)
        if (!(e[o].R & 64))
          recompute(e[o]);
    }
    boundarySeamHook?.();
  }
  run(e) {
    const o = this.rn[e - 1];
    if (o.length) {
      this.rn[e - 1] = [];
      runQueue(o, e);
    }
  }
  enqueue(e, o, n = passLane) {
    if (e)
      ((n?.P) ? n : this).rn[e - 1].push(o);
    schedule();
  }
  notify(e, o, n, t) {
    if (catchHook?.(e, n & o, t))
      return true;
    if (o & 1) {
      if (n & 1) {
        if (passLane === null)
          joinFuture(null);
      }
      return true;
    }
    return false;
  }
};
function reruns(e) {
  let o;
  for (let n = 0;n < e.fn.length; n++) {
    const t = e.fn[n];
    const l = t.T?.U?.source;
    if (t.R & 64 || t.m & 2 && (t.i || !(t.l & 8388608)) && l !== t && (l?.m ?? 2) & 2)
      continue;
    if (t.R & 2048 || observeFlightHook) {
      o = 1;
      if (!e.P)
        t.R &= -2049;
      t.Ae = false;
      for (let e = t.pe;e !== null; e = e.Ge)
        if (e.i)
          e.Ae = false;
      enqueueSub(t);
    }
  }
  e.fn.length = 0;
  return o;
}
function land(e) {
  const o = reruns(e);
  for (let o = 0;o < e.ln.length; o++) {
    const n = e.ln[o];
    if (n.T.Re === null || txOf(n) !== e)
      continue;
    n.T.Re = null;
    commitPendingNode(n);
  }
  if (flushTransaction === e)
    flushTransaction = null;
  if (o)
    globalQueue.rn[1].push(() => releaseQueues(e));
  else
    releaseQueues(e);
}
function releaseQueues(e) {
  for (let o = 0;o < 2; o++) {
    append(globalQueue.rn[o], e.rn[o]);
    e.rn[o] = [];
  }
}
function append(e, o) {
  for (let n = 0;n < o.length; n++)
    e.push(o[n]);
}
var pendingNodes = [];
function staleReader(e, o) {
  o.fn.push(e);
  e.R |= REACTIVE_FRAME_READ;
}
function queuePendingNode(e) {
  pendingNodes.push(e);
  if (!globalQueue.Y)
    markUnflushedStaged();
}
var notifyEpoch = 0;
function bumpNotifyEpoch() {
  notifyEpoch++;
}
function insertSubs(e) {
  e.we = notifyEpoch;
  const n = (e.l & 512) !== 0 && e.T?.De !== undefined;
  for (let o = e.o;o !== null; o = o.t) {
    const t = o.u;
    if (t.R & 4 && o.Ne === t.de && (o !== t._ || !e.X))
      t.R |= REACTIVE_MISSED_WAKE;
    if (n && t.l & 8) {
      t.R |= 256;
      continue;
    }
    enqueueSub(t);
    if (t.R & 8388608)
      markNode(t._parent, 1);
  }
}
function queueEffectRun(e) {
  e.Ae = true;
  globalQueue.enqueue(e.i, e.W ??= GlobalQueue.q.bind(null, e));
}
function applyStaged(e) {
  return e.ue !== NOT_PENDING && (e.le = e.ue, e.ue = NOT_PENDING);
}
function superseded(e) {
  return !(e.m & 4) && !!e.T?.Ee && !e.T.Ve && (e.ue = NOT_PENDING, true);
}
function commitPendingNode(e) {
  if (!e.X) {
    e.l &= -385;
    applyStaged(e);
    return;
  }
  const o = (e.m & 1) !== 0 && (e.ue === NOT_PENDING || superseded(e));
  const n = e.l & CONFIG_STAGED_ERROR;
  if (!o && e.T)
    e.T.Te = null;
  e.l = o ? e.l & -1048833 | CONFIG_INPUTS_PUBLISHED : e.l & -3147137;
  if (n) {
    const o = e.ue;
    e.ue = NOT_PENDING;
    e.ie = clock + 1;
    notifyStatus(e, 2, o);
  } else if (applyStaged(e)) {
    e.m &= -5;
    if (e.T != null)
      e.T.Ve = false, e.T.je = NOT_PENDING;
    if (e.i && e.i !== 3)
      queueEffectRun(e);
  }
  e.Ie = false;
  e.R &= -1025;
  if (e.T?.U == null)
    trimStaleDeps(e);
  if (!(e.m & 1))
    e.m &= -5;
  if (!o && e.T != null && (e.T.me !== null || e.T.Le !== null))
    GlobalQueue.Ce(e, false, true);
}
function commitPendingNodes() {
  for (let e = 0;e < pendingNodes.length; e++) {
    const o = pendingNodes[e];
    if (!(o.l & 2304))
      commitPendingNode(o);
  }
  pendingNodes.length = 0;
}
var globalQueue = new GlobalQueue;
function flush(e) {
  if (e) {
    syncDepth++;
    try {
      return e();
    } finally {
      try {
        flush();
      } finally {
        syncDepth--;
      }
    }
  }
  if (globalQueue.Y)
    return;
  if (halted)
    return;
  while (scheduled)
    globalQueue.flush();
  rethrowCleanupError();
}
function runQueue(e, o) {
  for (let n = 0;n < e.length; n++)
    e[n](o);
}
function enqueueSub(e) {
  if (dirtyQueue.Fe > e.he)
    dirtyQueue.Fe = e.he;
  insertIntoHeap(e, dirtyQueue);
}
function actualInsertIntoHeap(e, t) {
  const E = (e._parent?.Qe ? e._parent.Ke?.he : e._parent?.he) ?? -1;
  if (E >= e.he)
    e.he = E + 1;
  const n = e.he;
  const I = t.et[n];
  if (I === undefined)
    t.et[n] = e;
  else {
    const t = I.We;
    t.ve = e;
    e.We = t;
    I.We = e;
  }
  if (n > t.Et)
    t.Et = n;
}
function insertIntoHeap(e, t) {
  let E = e.R;
  if (E & 12)
    return;
  if (E & 1)
    e.R = E & -4 | 10;
  else {
    e.R = E | 8;
    if (t.p)
      markNode(e);
  }
  if (!(E & 16))
    actualInsertIntoHeap(e, t);
}
function insertIntoHeapHeight(e, t) {
  let E = e.R;
  if (E & 28)
    return;
  e.R = E | 16;
  actualInsertIntoHeap(e, t);
}
function deleteFromHeap(e, t) {
  const E = e.R;
  if (!(E & 24))
    return;
  e.R = E & -25;
  const n = e.he;
  if (e.We === e)
    t.et[n] = undefined;
  else {
    const E = e.ve;
    const I = t.et[n];
    const i = E ?? I;
    if (e === I)
      t.et[n] = E;
    else
      e.We.ve = E;
    i.We = e.We;
  }
  e.We = e;
  e.ve = undefined;
}
function markHeap(e) {
  if (e.p)
    return;
  e.p = true;
  for (let t = 0;t <= e.Et; t++)
    for (let E = e.et[t];E !== undefined; E = E.ve)
      if (E.R & 8)
        markNode(E);
}
function markNode(e, t = 2) {
  const E = e.R;
  if ((E & 3) >= t)
    return;
  e.R = E & -4 | t;
  for (let t = e.o;t !== null; t = t.t)
    markNode(t.u, 1);
}
function runHeap(e, t) {
  e.p = false;
  for (e.Fe = 0;e.Fe <= e.Et; e.Fe++) {
    let E = e.et[e.Fe];
    while (E !== undefined) {
      if (E.R & 8)
        t(E);
      else
        adjustHeight(E, e);
      E = e.et[e.Fe];
    }
  }
  e.Et = 0;
}
function adjustHeight(e, t) {
  deleteFromHeap(e, t);
  let E = e.he;
  for (let t = e.C;t; t = t.G) {
    const e = t.S;
    if (e.X && e.he >= E)
      E = e.he + 1;
  }
  if (e.he !== E) {
    e.he = E;
    liftOwned(e, E);
    for (let E = e.o;E !== null; E = E.t)
      if (E.u !== e._parent)
        insertIntoHeapHeight(E.u, t);
  }
}
function liftOwned(e, t) {
  for (let E = e.pe;E; E = E.Ge)
    if (E.Qe)
      liftOwned(E, t);
    else if (E.he <= t) {
      const e = E.R & 24;
      deleteFromHeap(E, dirtyQueue);
      E.he = t + 1;
      if (e)
        (e & 8 ? insertIntoHeap : insertIntoHeapHeight)(E, dirtyQueue);
      liftOwned(E, t + 1);
    }
}
var slotUnobservedHook;
function unlinkSubs(e) {
  const n = e.S;
  const l = e.G;
  const o = e.t;
  const s = e.en;
  if (o !== null)
    o.en = s;
  else
    n.Ze = s;
  if (s !== null)
    s.t = o;
  else {
    n.o = o;
    if (o === null) {
      if (n.l & 4096)
        slotUnobservedHook(n);
      else if (n.T?.Ye)
        runCleanup(n.T.Ye);
      n.X && n.l & 32 && !(n.R & 32) && !(n.m & 1) && (deferredReleases ? deferredReleases.push(n) : unobserved(n));
    }
  }
  return l;
}
function trimStaleDeps(e) {
  const n = e._;
  let l = n !== null ? n.G : e.C;
  if (l !== null) {
    do
      l = unlinkSubs(l);
    while (l !== null);
    if (n !== null)
      n.G = null;
    else
      e.C = null;
  }
}
function clearDeps(e) {
  if (e.C) {
    e._ = null;
    trimStaleDeps(e);
  }
}
var deferredReleases = null;
var deferReleases = (e) => deferredReleases = e;
function unobserved(e) {
  deleteFromHeap(e, dirtyQueue);
  clearDeps(e);
  disposeChildren(e, true);
}
var dormantNodes = new NewSet;
function sweepDormant() {
  if (dormantNodes.size === 0)
    return;
  for (const e of dormantNodes)
    if (!e.o && e.l & 32 && !(e.m & 1) && !(e.R & 96))
      unobserved(e);
  dormantNodes.clear();
}
function link(e, n) {
  const l = n._;
  if (l !== null && l.S === e)
    return;
  let o = null;
  const s = n.R & 4;
  if (s) {
    o = l !== null ? l.G : n.C;
    if (o !== null && o.S === e) {
      o.Ne = n.de;
      n._ = o;
      return;
    }
  }
  const r = e.Ze;
  if (r !== null && r.u === n && (!s || r.Ne === n.de))
    return;
  const t = n._ = e.Ze = {
    S: e,
    u: n,
    G: o,
    en: r,
    t: null,
    Ne: n.de
  };
  if (l !== null)
    l.G = t;
  else
    n.C = t;
  if (r !== null)
    r.t = t;
  else
    e.o = t;
  bumpNotifyEpoch();
}
function addPendingSource(e, n) {
  if (e.T?.se?.has(n))
    return false;
  (ext(e).se ??= new NewSet).add(n);
  return true;
}
function removePendingSource(e, n) {
  const t = e.T?.se;
  if (!t?.delete(n))
    return false;
  if (!t.size)
    e.T.se = undefined;
  return true;
}
function clearInFlight(e) {
  if (e.T !== null)
    e.T.Ee = null;
}
function clearPendingSources(e) {
  if (e.T !== null)
    e.T.se = undefined;
}
function retryReaches(e, n) {
  for (let t = e.C;t; t = t.G) {
    const e = t.S;
    if (e === n || e.T?.se?.has(n))
      return true;
  }
  return false;
}
function parkLoadingWindow(e, n) {
  ext(e).fe = true;
  if (n.source)
    addPendingSource(e, n.source);
  if (!(e.m & 2))
    setPendingError(e, n.source, n);
}
function setPendingError(e, n, t) {
  if (!n) {
    if (e.T !== null)
      e.T.U = null;
    return;
  }
  const r = t instanceof NotReadyError && t.source === n ? t : e.T?.U;
  ext(e).U = r instanceof NotReadyError && r.source === n ? r : new NotReadyError(n);
}
function forEachDependent(e, n) {
  for (let t = e.o;t !== null; t = t.t)
    n(t.u, t);
}
function walkDependents(e, n) {
  const t = new NewSet;
  const visit = (e) => {
    const r = t.has(e);
    if (n(e, r) !== false && !r) {
      t.add(e);
      forEachDependent(e, visit);
    }
  };
  forEachDependent(e, visit);
}
function releaseIfSettledUnobserved(e) {
  if (e.X && e.l & 32 && !e.o && !(e.R & 32) && !(e.m & 1))
    e.R & 8 ? e.R |= REACTIVE_RELEASE_AFTER : unobserved(e);
}
function releaseSettledDependents(e) {
  let n;
  walkDependents(e, (e, t) => {
    if (!t && !e.o && e.l & 32)
      (n ??= []).push(e);
  });
  if (n)
    for (const e of n)
      releaseIfSettledUnobserved(e);
}
function stageError(e, n, t) {
  if (!(e.l & 256 || t && e.R & 16384 && globalQueue.Y && !e.rr) || passLane)
    return false;
  clearPendingSources(e);
  if (e.T)
    e.T.fe = false;
  if (!((e.m &= 6) & 2))
    setPendingError(e);
  e.ue = n instanceof StatusError ? n : new StatusError(e, n);
  e.l |= 2097280;
  settlePendingSource(e);
  schedule();
  return true;
}
function settleErroredDependents(e, n) {
  let t = false;
  walkDependents(e, (e, r) => {
    if (!r && e.T?.U === n) {
      enqueueSub(e);
      t = true;
    }
  });
  if (t)
    schedule();
}
function settlePendingSource(e, n = e) {
  removePendingSource(e, n);
  let t = false;
  let r;
  walkDependents(e, (o, s) => {
    if (s || n !== e && retryReaches(o, n) || !removePendingSource(o, n))
      return false;
    o.ie = clock;
    const i = o.T?.se?.values().next().value;
    const f = o.m & 2;
    if (i) {
      if (!f)
        setPendingError(o, i);
    } else {
      o.m &= -2;
      if (!f)
        setPendingError(o);
      if (o.l & 256)
        joinFuture(txOf(o));
      if (o.T?.fe) {
        enqueueSub(o);
        t = true;
      }
      if (o.T !== null)
        o.T.fe = false;
      if (!o.o && o.l & 32)
        (r ??= []).push(o);
    }
  });
  if (r)
    for (const e of r)
      releaseIfSettledUnobserved(e);
  if (t)
    schedule();
}
function isThenable(e) {
  return e != null && typeof e === "object" && typeof e.then === "function";
}
function releaseFlightTeardown(e) {
  const n = e.T?.Se;
  if (n != null) {
    e.T.Se = null;
    n();
  }
}
function handleAsync(e, n, t, r) {
  let o = false;
  let s = false;
  if (typeof n === "object" && n !== null)
    untrack(() => {
      o = n[Symbol.asyncIterator];
      s = !o && isThenable(n);
    });
  if (!s && !o) {
    if (e.T !== null)
      e.T.Ee = null;
    e.Ie = false;
    return n;
  }
  ext(e).Ee = n;
  e.T.ce = 2147483647;
  e.T.se = undefined;
  let i;
  const handleError = (t) => {
    if (e.T?.Ee !== n)
      return;
    let o = t instanceof NotReadyError;
    if (o && e.Ie) {
      clearInFlight(e);
      parkLoadingWindow(e, t);
      e.ie = clock;
      return;
    }
    if (o || !stageError(e, t)) {
      notifyStatus(e, o ? 1 : 2, t);
      if (!o)
        disposeChildren(e, false, true);
    }
    if (o)
      settlePendingSource(e);
    e.ie = clock;
    if (!o)
      releaseSettledDependents(e);
    r?.(t, o);
  };
  const asyncWrite = (r, o) => {
    if (e.T?.Ee !== n)
      return;
    if (e.R & 2 && true)
      return;
    const i = e.m & 4;
    landStatus(e);
    if (t) {
      try {
        t(r);
      } catch (e) {
        handleError(e);
        return;
      }
      if (!(e.l & 256)) {
        e.T.Te = null;
        e.l &= -1025;
      }
      if (i)
        landStatus(e, true);
    } else
      setSignal(e, () => r);
    if (e.ue === NOT_PENDING) {
      e.Ie = false;
      trimStaleDeps(e);
    }
    settlePendingSource(e);
    schedule();
    flush();
    o?.();
  };
  const settleAutodispose = () => {
    if (e.l & 32 && !e.o && !(e.m & 1)) {
      unobserved(e);
      return true;
    }
    return false;
  };
  const consumeIterator = (t, r) => {
    const o = t[Symbol.asyncIterator]();
    let s = false;
    let f = false;
    let u = !r;
    const close = () => {
      if (f)
        return;
      f = true;
      try {
        const e = o.return?.();
        if (isThenable(e))
          e.then(undefined, () => {});
      } catch {}
    };
    cleanup(close, r);
    ext(e).Se = close;
    const iterateOrRelease = () => {
      try {
        if (!settleAutodispose())
          iterate();
      } catch (e) {
        handleError(e);
      }
    };
    const iterate = () => {
      let t, r, l = false, a = false, S = true;
      const E = o.next();
      (isThenable(E) ? E : { then: (e) => void e(E) }).then((r) => {
        if (S && u) {
          t = r;
          l = true;
          if (r.done)
            f = true;
        } else if (e.T?.Ee !== n)
          return;
        else if (!r.done) {
          s = true;
          asyncWrite(r.value, iterateOrRelease);
        } else {
          f = true;
          if (s) {
            schedule();
            flush();
          } else
            asyncWrite(undefined);
          settleAutodispose();
        }
      }, (t) => {
        if (S && u) {
          r = t;
          a = true;
        } else if (e.T?.Ee === n) {
          f = true;
          handleError(t);
          settleAutodispose();
        }
      });
      S = false;
      if (a) {
        f = true;
        handleError(r);
        if (u)
          throw r;
        return true;
      }
      if (l && !t.done) {
        i = t.value;
        s = true;
        return iterate();
      }
      return l && t.done;
    };
    const l = iterate();
    u = false;
    return s || l;
  };
  let f = null;
  const flattenIfIterable = (e, n) => {
    let t = false;
    if (typeof e === "object" && e !== null)
      untrack(() => {
        t = e[Symbol.asyncIterator];
      });
    if (!t)
      return false;
    i = undefined;
    const r = consumeIterator(e, n);
    if (!n)
      f = r;
    return true;
  };
  if (s) {
    let t = false, r = false, o, s = true;
    n.then((r) => {
      if (s) {
        i = r;
        t = true;
      } else {
        try {
          if (e.T?.Ee === n && !(e.R & 64) && flattenIfIterable(r, e))
            return;
          asyncWrite(r);
        } catch (e) {
          handleError(e);
        }
        settleAutodispose();
      }
    }, (e) => {
      if (s) {
        o = e;
        r = true;
      } else {
        handleError(e);
        settleAutodispose();
      }
    });
    s = false;
    if (r) {
      handleError(o);
      throw o;
    } else if (!t)
      f = false;
    else if (!flattenIfIterable(i))
      e.Ie = false;
  }
  if (o)
    flattenIfIterable(n);
  if (f !== null) {
    if (!f) {
      if (e.Ie)
        return e.le;
      throw new NotReadyError(context);
    }
    e.Ie = false;
  }
  return i;
}
function clearStatus(e, n = false) {
  if (e.T?.se)
    clearPendingSources(e);
  if (e.T?.fe)
    e.T.fe = false;
  e.m = n ? 0 : e.m & 4;
  if (e.T?.U)
    setPendingError(e);
  const t = statusNotifierOf(e);
  if (t)
    t.call(e);
}
function landStatus(e, n = false) {
  const t = e.T?.se;
  if (t && (t.delete(e), t.size)) {
    e.T.fe = false;
    if (n)
      e.m = 1;
    setPendingError(e, t.values().next().value);
  } else
    clearStatus(e, n);
}
function notifyStatus(e, n, t) {
  if (n === 2 && !(t instanceof StatusError) && !(t instanceof NotReadyError))
    t = new StatusError(e, t);
  const r = n === 1 && t instanceof NotReadyError && t.source;
  if (r) {
    if (e.m & 2)
      e.T.Te = e.T.U;
    addPendingSource(e, r);
  } else
    clearPendingSources(e);
  e.m = n | (n === 2 ? e.m & 12 ? 8 : 0 : n === 1 && e.m & 8 ? 4 : e.m & 4);
  if (r)
    setPendingError(e, r, t);
  else
    ext(e).U = t;
  const o = statusNotifierOf(e);
  if (o) {
    o.call(e);
    return;
  }
  propagateStatus(e, n, t);
}
function propagateStatus(e, n, t) {
  const r = n === 1 && t instanceof NotReadyError && t.source;
  forEachDependent(e, (o, s) => {
    o.ie = clock;
    if (o.l & 16384 || n === 1 && s.Ne !== o.de) {
      if (n !== 1 && removePendingSource(o, e))
        settlePendingSource(o, e);
      enqueueSub(o);
      schedule();
      return;
    }
    if (r && o.T?.se?.has(r)) {
      if (passLane === null && (o.l & 2304) === 256 && globalQueue.Y && !freshHook?.(o, r.ie === clock))
        joinFuture(txOf(o));
      return;
    }
    if (r || n !== 1 && (o.T?.U !== t || o.T?.se)) {
      queuePendingNode(o);
      if (n === 1 && (o.l & 2304) === 256 && !o.i)
        joinFuture(txOf(o));
      notifyStatus(o, n, t);
      o.rr?.st(n, t);
    }
  });
}
GlobalQueue._e = (e) => {
  if (e.i === 3) {
    deleteFromHeap(e, dirtyQueue);
    e.Ae = true;
    globalQueue.enqueue(2, e.Z);
  } else if (e.R & 32 && !(e.R & 65536))
    deferZombie(e);
  else
    recompute(e);
};
GlobalQueue.Ce = disposeChildren;
var tracking = false;
var context = null;
function recompute(e, t = false) {
  bumpNotifyEpoch();
  const n = e.i;
  let o;
  const a = e.l & CONFIG_STAGED_ERROR;
  if (!t) {
    deleteFromHeap(e, dirtyQueue);
    if (e.T !== null) {
      e.T.Ee = null;
      releaseFlightTeardown(e);
    }
    if (e.l & 256) {
      const t = txOf(e);
      if (t.P || e.l & 524288)
        ;
      else if (!(e.l & 8421376) || observeFlightHook)
        joinPassTx(t, freshHook?.(e, e.m & 4));
      else if (t !== flushTransaction && !(e.m & 4 || e.l & 1048576)) {
        if (e.ue !== NOT_PENDING)
          insertSubs(e);
        e.ue = NOT_PENDING;
        e.l &= -257;
      }
    }
    if (n === 3 || e.l & 128) {
      const t = deferredReleases;
      deferReleases(o = []);
      disposeChildren(e);
      deferReleases(t);
    } else if (e.pe !== null || e.ke !== null)
      parkChildren(e);
    if (e.l & 2097152) {
      e.ue = NOT_PENDING;
      e.l ^= CONFIG_STAGED_ERROR;
    }
  }
  const _ = e.m & 4;
  const I = e.m & 2 && e.T?.U;
  const u = (e.m & 1) !== 0 && e.T?.se;
  const f = e.T?.se?.has(e);
  let T = false;
  let S = (e.R & 8192) !== 0 && !((e.m & 1 || e.ue !== NOT_PENDING && !(e.R & 1024)) && e.T !== null && !e.T.Ve);
  const A = context;
  context = e;
  e._ = null;
  e.de++;
  const c = e.R & REACTIVE_RELEASE_AFTER;
  e.R = 4 | e.R & 8224;
  e.ie = clock;
  let R = e.ue !== NOT_PENDING ? e.ue : e.le;
  let C = e.he;
  let O = false;
  let d = false;
  let D = tracking;
  tracking = true;
  try {
    if (e.l & 64) {
      R = e.X(R);
      if (e.T !== null)
        e.T.Ee = null;
      e.Ie = false;
    } else {
      const t = e.T?.Ee;
      const n = e.X(R);
      const o = typeof n === "object" && n !== null;
      const E = e.T?.Ee !== t;
      R = E || !o ? n : handleAsync(e, n);
      if (!E && !o) {
        if (e.T !== null)
          e.T.Ee = null;
        e.Ie = false;
      }
    }
    if ((e.m !== 0 || e.T !== null) && true)
      clearStatus(e, t);
  } catch (t) {
    const n = t instanceof NotReadyError;
    if (n && e.Ie)
      parkLoadingWindow(e, t);
    else {
      if (n || !(T = stageError(e, t, true))) {
        if (n)
          ext(e).fe = true;
        notifyStatus(e, n ? 1 : 2, t);
        if (n && f && !e.T?.Ee)
          settlePendingSource(e);
      }
      if ((n || T) && u) {
        for (const t of u)
          if (t !== e && !(e.T?.se?.has(t) && (t.m & 1 || retryReaches(e, t))))
            settlePendingSource(e, t);
      }
    }
  } finally {
    tracking = D;
    O = (e.R & REACTIVE_MISSED_WAKE) !== 0;
    d = !!(e.R & 128);
    e.R = e.R & 936032 | (t ? e.R & 256 : 0);
    context = A;
    if (o)
      for (const e of o)
        releaseIfSettledUnobserved(e);
    if (e.T !== null)
      e.T.Ve = S && (e.m & 1) !== 0;
  }
  if (e.R & 64) {
    clearDeps(e);
    clearInFlight(e);
    return;
  }
  let p = null;
  const G = !!e.T?.U || T;
  if (!G) {
    const o = e.ue === NOT_PENDING;
    const E = !o ? e.ue : e.le;
    const s = flushTransaction ?? passTx;
    const l = o && _ && !n || !!e.T?.Te || !!(I && s) || !!a || !isSame(e, E, R);
    if (n && l && !(e.R & 262144 && !e.Ae && Object.is(e.ge, R)) && o) {
      e.Ae = !e.T?.U;
      if (!t)
        globalQueue.enqueue(n, e.W ??= GlobalQueue.q.bind(null, e), p);
    }
    if (G)
      ;
    else if (l) {
      if (t ? !(s !== null && (d || creatorPass(A)?.R & 128)) : n && e.ue === NOT_PENDING)
        e.le = R;
      else {
        e.ue = R;
        if (I)
          e.T.Te = I;
        if (t) {
          holdNode(e, s);
          e.m |= 4;
          freshHook?.(e, flushTransaction);
        }
      }
      if (e.o !== null)
        insertSubs(e);
    } else if (e.he != C)
      for (let t = e.o;t !== null; t = t.t)
        insertIntoHeapHeight(t.u, dirtyQueue);
    if (!l && !e.T?.U) {
      if (I)
        settleErroredDependents(e, I);
      if (u) {
        for (const t of u)
          if (t !== e)
            settlePendingSource(e, t);
      }
    }
    if (f && !(e.m & 5))
      settlePendingSource(e);
  }
  if (t && d && e.m & 1) {
    const t = flushTransaction ?? passTx;
    t && !t.P && (n && freshHook?.(e) === 2 || holdNode(e, t));
  }
  if (!e.T?.U && e.ue === NOT_PENDING && !(n && e.Ae)) {
    if (t || n === 3)
      trimStaleDeps(e);
    else
      heldTrim(e);
  }
  if (e.ue !== NOT_PENDING || e.T !== null && (e.T.me !== null || e.T.Le !== null) || (e.m & 5) !== 0 && (!t || (e.m & 1) !== 0)) {
    e.l |= 128;
    queuePendingNode(e);
  }
  if (O) {
    enqueueSub(e);
    schedule();
  }
  if (c)
    releaseIfSettledUnobserved(e);
}
function updateIfNecessary(e) {
  if (e.R & 68)
    return;
  if (e.R & 1)
    for (let t = e.C;t; t = t.G) {
      const n = t.S;
      if (n.X)
        updateIfNecessary(n);
      if (e.R & 2)
        break;
    }
  if (e.R & 2 || e.T?.U && e.ie < clock && !e.T?.Ee)
    recompute(e);
  e.R = e.R & 937336;
}
function computed(e, t) {
  const n = t?.transparent ?? false;
  const o = t !== null && typeof t === "object" && "loadingValue" in t;
  const E = {
    id: inheritId(t, n, context),
    l: (n ? 4 : 0) | (t?.ownedWrite ? 1 : 0) | (!context || t?.lazy ? 32 : 0) | (t?.sync ? 64 : 0) | (t?.ae ? 2 : 0) | (t?.xe ?? 0) | 0,
    ye: t?.equals ?? isEqual,
    ke: null,
    A: context?.A ?? defaultContext,
    be: 0,
    X: e,
    le: o ? t.loadingValue : undefined,
    he: 0,
    ve: undefined,
    We: null,
    C: null,
    _: null,
    de: 0,
    o: null,
    Ze: null,
    _parent: context,
    Ge: null,
    Me: null,
    pe: null,
    R: t?.lazy ? 512 : 0,
    m: o ? 0 : 4,
    ie: clock,
    ue: NOT_PENDING,
    we: -1,
    Ie: o,
    T: null
  };
  if (t?.unobserved)
    ext(E).Ye = t.unobserved;
  setupComputedNode(E, t);
  return E;
}
function ext(e) {
  return e.T ??= {
    Ee: null,
    Se: null,
    U: undefined,
    fe: undefined,
    se: undefined,
    Ye: undefined,
    De: undefined,
    me: null,
    Le: null,
    Re: null,
    Ve: false,
    je: NOT_PENDING,
    Be: -1,
    ce: 0,
    Ue: false,
    I: 0,
    Te: null
  };
}
function joinPass(e, t) {
  e.R |= 128;
  if (t.m & 4 || e.i !== 1)
    joinPassTx(txOf(t), !e.i && e.m & 4 || freshHook?.(e));
}
function frameRead(e, t) {
  if (!(!(e.l & 1 << 23) || t.l & 1024)) {
    const E = txOf(t);
    if (!(E === flushTransaction && true || bornInto(e, E))) {
      staleReader(e, E);
      return true;
    }
  }
  joinPass(e, t);
  return false;
}
function bornInto(e, t) {
  return (e.m & 4 || e.l & 1048576) && e.l & 256 && txOf(e) === t;
}
function creatorPass(e) {
  return e !== null && e.Qe ? e.Ke : e;
}
function parkChildren(e) {
  markDisposal(e);
  const t = ext(e);
  t.Le = e.ke;
  t.me = e.pe;
  e.ke = null;
  e.pe = null;
  e.be = 0;
}
function createEffectNode(e, t, n, o, E) {
  const s = E?.transparent ?? false;
  const l = {
    id: inheritId(E, s, context),
    l: o << 23 | (s ? 4 : 0) | (E?.ownedWrite ? 1 : 0) | (E?.sync ? 64 : 0) | (E?.xe ?? 0) | 0,
    ye: false,
    ke: null,
    A: context?.A ?? defaultContext,
    be: 0,
    X: e,
    le: undefined,
    he: 0,
    ve: undefined,
    We: null,
    C: null,
    _: null,
    de: 0,
    o: null,
    Ze: null,
    _parent: context,
    Ge: null,
    Me: null,
    pe: null,
    R: 512,
    m: 4,
    ie: clock,
    ue: NOT_PENDING,
    we: -1,
    Ie: false,
    Ae: false,
    ge: undefined,
    qe: t,
    Je: n,
    ze: undefined,
    i: o,
    T: null
  };
  if (E?.unobserved)
    ext(l).Ye = E.unobserved;
  setupComputedNode(l, lazyOptions);
  return l;
}
var effectStatusNotify = null;
function setEffectStatusNotify(e) {
  effectStatusNotify = e;
}
function statusNotifierOf(e) {
  return e.i ? effectStatusNotify : null;
}
var lazyOptions = { lazy: true };
function setupComputedNode(e, t) {
  e.We = e;
  const n = context?.Qe ? context.Ke : context;
  if (context)
    linkChild(context, e);
  if (n)
    e.he = n.he + 1;
  !t?.lazy && recompute(e, true);
}
function signal(e, t) {
  const n = {
    ye: t?.equals ?? isEqual,
    l: (t?.ownedWrite ? 1 : 0) | (t?.ae ? 2 : 0),
    le: e,
    o: null,
    Ze: null,
    ie: clock,
    ue: NOT_PENDING,
    we: -1,
    T: null
  };
  if (t?.unobserved)
    ext(n).Ye = t.unobserved;
  return n;
}
function isEqual(e, t) {
  return e === t;
}
function untrack(e, t) {
  const n = tracking;
  tracking = false;
  try {
    return e();
  } finally {
    tracking = n;
  }
}
var refCallbackDepth = 0;
function runRefCallback(e) {
  refCallbackDepth++;
  try {
    untrack(e);
  } finally {
    refCallbackDepth--;
  }
}
function prepareComputed(e, t) {
  if (e.R & 512) {
    e.R &= -513;
    recompute(e, true);
  } else if (e.R & 64) {
    if (e.l & 32) {
      const t = e._parent;
      if (t !== null) {
        if (t.R & 64) {
          e.l &= -33;
          return;
        }
        if (!(e.R & 32))
          linkChild(t, e);
      }
      recompute(e, true);
    }
  }
}
function readerSeesCommitted(e, t) {
  return !t || e.ue === NOT_PENDING || t.l & 16;
}
var unflushedStaged = false;
function markUnflushedStaged() {
  unflushedStaged = true;
}
function unflushedValue(e) {
  if (globalQueue.Y || e.ue === NOT_PENDING || e.l & 4194304)
    return NOT_PENDING;
  if (e.l & 256)
    return e.T.Be === clock ? e.T.je : NOT_PENDING;
  return e.le;
}
function stashFlushed(e) {
  const t = e.T;
  if (t.Be !== clock) {
    t.je = e.ue;
    t.Be = clock;
    unflushedStaged = true;
  }
}
var promotedWrites = [];
function markLateLinker(e) {
  e.R |= REACTIVE_MISSED_WAKE;
  return true;
}
function resyncUnflushedCompanions() {
  unflushedStaged = false;
  if (promotedWrites.length !== 0) {
    for (const e of promotedWrites)
      e.l &= -4194305;
    promotedWrites.length = 0;
  }
}
function pullComputed(e, t) {
  if (e.he >= dirtyQueue.Fe || e.R & 1) {
    markNode(t);
    markHeap(dirtyQueue);
    updateIfNecessary(e);
  } else if (t.l & 65536)
    updateIfNecessary(e);
  const n = e.he;
  if (e._parent === t)
    e.R |= REACTIVE_OWNER_READS;
  else if (n >= t.he)
    liftOwned(t, t.he = n + 1);
}
function heldRead$1() {
  return context.R & REACTIVE_FRAME_READ;
}
function read(e) {
  let t = context;
  if (t?.Qe)
    t = t.Ke;
  if (typeof e.X === "function")
    prepareComputed(e);
  if (!e.X && e.T?.De === undefined && (!unflushedStaged || e.ue === NOT_PENDING) && !(e.l & 2048) && true) {
    if (t) {
      if (tracking)
        link(e, t);
      if (e.l & 256 && !(t.l & 16)) {
        if (frameRead(t, e))
          return e.le;
      }
    }
    if (!t || e.ue === NOT_PENDING || t.l & 16)
      return e.le;
    if (e.ue === e.le && Object.is(e.ue, e.le) || laneStageHook)
      return e.le;
    stagedRead(t);
    return e.ue;
  }
  let n = false;
  if (t) {
    if (tracking) {
      link(e, t);
      if (e.X)
        pullComputed(e, t);
    }
    if (e.l & 256 && !(e.l & 2048) && !(t.l & 16)) {
      if (e.m & 4)
        joinPass(t, e);
      else
        n = frameRead(t, e);
    }
  }
  if (e.m & 1 && !n) {
    if (t) {
      if (!(t.l & 16) || e.m & 4) {
        if (!tracking && e !== t)
          link(e, t);
        throw e.T?.U;
      }
    } else if (e.m & 4)
      throw e.T?.U;
  }
  if (e.X && e.m & 2) {
    if (tracking && e.ie < clock && !(e.R & 32)) {
      recompute(e);
      return read(e);
    }
    if (!n && e.l & 2097152)
      serve(e, t);
    throw e.T?.U;
  }
  if (n || !t)
    throwShown(e);
  const o = serve(e, n ? null : t);
  if (!t && typeof e.X === "function" && e.l & 32 && !(e.m & 1) && !e.o) {
    dormantNodes.add(e);
    schedule();
  }
  return o;
}
function throwShown(e) {
  if (e.T?.Te)
    throw e.T.Te;
}
function serve(e, t) {
  if (e.ue !== NOT_PENDING && e.m & 4 && (!t || t.l & 16)) {
    if (refCallbackDepth > 0) {
      const t = creatorPass(context);
      if (t && e.l & 256 && bornInto(t, txOf(e)))
        return e.ue;
    }
    throw new NotReadyError(null);
  }
  const n = t && unflushedStaged ? unflushedValue(e) : NOT_PENDING;
  if (n !== NOT_PENDING) {
    markLateLinker(t);
    return n;
  }
  if (readerSeesCommitted(e, t) || observeFlightHook)
    return e.le;
  stagedRead(t, e);
  if (e.l & 2097152)
    throw e.ue;
  return e.ue;
}
function stagedRead(e, t) {
  if (!(t?.m & 4))
    e.R |= REACTIVE_STAGED_READ;
}
function notePromotedWrite(e) {
  if (globalQueue.Y || e.l & 4194304)
    return;
  e.l |= CONFIG_PROMOTED;
  promotedWrites.push(e);
}
function isSame(e, t, n) {
  if (e.ye === isEqual)
    return t === n;
  try {
    return e.ye && e.ye(t, n);
  } catch (t) {
    if (!(t instanceof NotReadyError))
      return notifyStatus(e, 2, t), true;
  }
}
function setSignal(e, t) {
  const n = e.ue === NOT_PENDING ? e.le : e.ue;
  if (typeof t === "function")
    t = t(n);
  if (e.l & 256)
    joinFuture(txOf(e));
  if (!(!!(e.m & 4) || !!e.T?.Te || !isSame(e, n, t)))
    return t;
  const s = e.ue !== NOT_PENDING;
  if (!s)
    queuePendingNode(e);
  else if (e.l & 256 && !globalQueue.Y)
    stashFlushed(e);
  e.ue = t;
  if (context !== null)
    notePromotedWrite(e);
  if (e.X !== undefined)
    e.ie = clock;
  if (s && e.we === notifyEpoch)
    return t;
  insertSubs(e);
  schedule();
  return t;
}
function setMemo(e, t) {
  const n = e.l & 256 && !(e.R & 1024) && txOf(e) !== flushTransaction;
  if (n && typeof t === "function") {
    const n = t(e.le);
    t = () => n;
  }
  if (e.m & 2) {
    e.T.Te = e.T.U;
    notifyStatus(e, 0);
  }
  t = setSignal(e, t);
  e.l &= -2097153;
  if (n) {
    e.R = e.R & -2 | 2;
    insertIntoHeap(e, dirtyQueue);
    schedule();
  } else if (e.ue !== NOT_PENDING)
    e.R |= REACTIVE_MANUAL_WRITE;
  return t;
}
function runWithOwner(e, t) {
  const n = context;
  const o = tracking;
  context = e;
  tracking = false;
  try {
    return t();
  } finally {
    context = n;
    tracking = o;
  }
}
function staleValues(e, t = true) {
  try {
    return e();
  } finally {}
}
function getContext(e, t = getOwner()) {
  let r;
  if (t)
    r = t.A[e.id];
  if (r === undefined)
    r = e.defaultValue;
  if (r === undefined)
    throw new ContextNotFoundError;
  return r;
}
function setContext(e, t, r = getOwner()) {
  if (!r)
    throw new NoOwnerError;
  r.A = {
    ...r.A,
    [e.id]: t === undefined ? e.defaultValue : t
  };
}
function effect$1(e, t, E, f) {
  const o = createEffectNode(e, t, E, f?.user ? 2 : 1, f);
  recompute(o, true);
  f?.defer ? applyStaged(o) : o.ue === NOT_PENDING && (o.T?.Re?.P || o.i === 2 || f?.schedule ? globalQueue.enqueue(o.i, runEffect.bind(null, o), o.T?.Re) : runEffect(o, 0));
}
function notifyEffectStatus() {
  const e = this.m;
  const t = this.T?.U;
  if (e & 2) {
    globalQueue.notify(this, 1, 0);
    if (this.i === 2) {
      if (this.m & 2)
        queueEffectRun(this);
      return;
    }
    escalate(this, unwrapStatusError(t));
  } else if (this.i === 2) {
    if (e & 1 && this.Ae && !t?.source?.T?.Ve)
      ext(this).fe = !(this.Ae = false);
  } else if (this.i === 1)
    globalQueue.notify(this, 3, e, t);
}
function escalate(e, t, E) {
  if (!globalQueue.notify(e, 2, 2)) {
    haltReactivity(t);
    throw t;
  }
}
function runEffect(e, t) {
  if (!e.Ae || e.R & 64)
    return;
  if (t && heldRunHook?.(e))
    return;
  if (e.m & 2 && e.i === 2) {
    const t = unwrapStatusError(e.T?.U);
    e.ge = e.le;
    e.Ae = false;
    try {
      e.Je ? e.Je(t, () => {
        const t = e.ze;
        e.ze = undefined;
        t?.();
      }) : console.error(t);
    } catch (t) {
      escalate(e, t);
    }
    return;
  }
  const E = e.T?.U == null;
  const f = e.ze;
  e.ze = undefined;
  try {
    f?.();
    e.ze = e.qe(e.le, e.ge);
  } catch (t) {
    ext(e).U = new StatusError(e, t);
    e.m |= 2;
    escalate(e, t);
  } finally {
    e.ge = e.le;
    e.Ae = false;
    if (E)
      trimStaleDeps(e);
  }
}
GlobalQueue.q = runEffect;
function trackedEffect(e, t) {
  let E = false, f;
  const run = () => {
    if (!u.Ae || u.R & 64)
      return;
    if (heldRunHook?.(u))
      return;
    const e = notifyEpoch;
    E = false;
    try {
      u.Ae = false;
      recompute(u);
    } finally {}
    for (let t = u.C;t !== null; t = t.G) {
      const o = t.S;
      if (o.ue !== NOT_PENDING && !(o.l & 2048) && (o.ue !== o.le || !Object.is(o.ue, o.le))) {
        if (o.l & 256) {
          if (!E) {
            E = true;
            txOf(o).rn[1].push(f ||= () => {
              if (E) {
                u.Ae = true;
                run();
              }
            });
          }
        } else if (o.we <= e || o.X) {
          enqueueSub(u);
          schedule();
          break;
        }
      }
    }
  };
  const u = computed(() => {
    const t = u.ze;
    u.ze = undefined;
    t?.();
    const E = staleValues(e);
    u.ze = E;
  }, {
    ...t,
    lazy: true
  });
  u.ze = undefined;
  u.l = u.l & -33 | 16;
  u.Ae = true;
  u.i = 3;
  u.Z = run;
  enqueueSub(u);
  schedule();
}
setEffectStatusNotify(notifyEffectStatus);
var reported = /* @__PURE__ */ new WeakSet;
function hookFor(e) {
  for (let n = e;n; n = n._parent) {
    const e = n[ROOT_ERROR_HOOK];
    if (e !== undefined)
      return e;
  }
}
function labels(e) {
  const n = [];
  for (let o = e;o; o = o._parent) {
    const e = o._name;
    if (typeof e === "string" && e.length)
      n.push(e);
  }
  return n.length ? n.reverse() : undefined;
}
function reportClientError(e, n, o) {
  if (e !== null && (typeof e === "object" || typeof e === "function")) {
    if (reported.has(e))
      return;
    reported.add(e);
  }
  const t = hookFor(n);
  if (t === undefined)
    return;
  const i = {};
  const f = labels(n);
  const c = labels(o) ?? f;
  if (c !== undefined)
    i.ownerPath = c;
  if (f !== undefined)
    i.boundaryPath = f;
  try {
    t(e, i);
  } catch (e) {
    console.error(e);
  }
}
var $TRACK = Symbol(0);
var $TARGET = Symbol(0);
var $PROXY = Symbol(0);
var $RECORD = Symbol(0);
function ownEnumerableKeys(e) {
  return Reflect.ownKeys(e).filter((r) => Object.prototype.propertyIsEnumerable.call(e, r));
}
function onCleanup(e) {
  return cleanup(e);
}
function accessor(e) {
  const t = read.bind(null, e);
  t[$REFRESH] = e;
  return t;
}
function createSignal$1(e, t) {
  if (typeof e === "function") {
    const r = computed(e, t);
    r.l &= -33;
    return [accessor(r), setMemo.bind(null, r)];
  }
  const r = signal(e, t);
  return [accessor(r), setSignal.bind(null, r)];
}
function createMemo$1(e, t) {
  return accessor(computed(e, t));
}
function createEffect$1(e, t, r) {
  effect$1(e, t.effect || t, t.error, {
    user: true,
    ...r
  });
}
function createRenderEffect$1(e, t, r) {
  effect$1(e, t, undefined, r);
}
function onSettled(e) {
  const t = getOwner();
  t && !(t.l & 16) ? trackedEffect(() => untrack(e), undefined) : globalQueue.enqueue(2, function fire() {
    if (dirtyQueue.Et >= dirtyQueue.Fe)
      return globalQueue.enqueue(2, fire);
    e();
  });
}
function mapArray(t, e, i) {
  const s = typeof i?.keyed === "function" ? i.keyed : undefined;
  const n = e.length > 1;
  const r = e;
  const o = {
    H: createOwner(),
    it: 0,
    st: t,
    ot: [],
    ft: r,
    ht: [],
    ln: [],
    Xe: s,
    ct: s || i?.keyed === false ? [] : undefined,
    lt: n && i?.keyed !== false ? [] : undefined,
    ut: i?.keyed === false,
    L: i?.fallback
  };
  const h = computed(updateKeyedMap.bind(o), undefined);
  h.l &= -33;
  return accessor(h);
}
var pureOptions = { ownedWrite: true };
function trySmallMove(t, e, i, s) {
  const n = t.ot;
  const r = t.it - 1;
  const o = [];
  const h = [];
  const f = [];
  let c = 256;
  let a = s;
  let l = s;
  while (a <= r && l <= i - 1) {
    const t = n[a];
    const s = e[l];
    if (t === s) {
      const t = a;
      do
        l++;
      while (++a <= r && l < i && n[a] === e[l]);
      f.push(t, l - a + t, a - t);
      continue;
    }
    let u = -1;
    let w = Math.min(32 - o.length, r - a, c);
    for (let t = 1;t <= w; t++)
      if (n[a + t] === s) {
        u = t;
        break;
      }
    c -= u === -1 ? w : u;
    let d = -1;
    w = Math.min(32 - h.length, i - 1 - l, c);
    for (let i = 1;i <= w; i++)
      if (e[l + i] === t) {
        d = i;
        break;
      }
    c -= d === -1 ? w : d;
    if (u !== -1 && (d === -1 || u <= d)) {
      while (u-- > 0)
        o.push(a++);
      continue;
    }
    if (d !== -1) {
      while (d-- > 0)
        h.push(l++);
      continue;
    }
    if (c <= 0 || o.length === 32 || h.length === 32)
      return false;
    o.push(a++);
    h.push(l++);
  }
  for (;a <= r; a++) {
    if (o.length === 32)
      return false;
    o.push(a);
  }
  for (;l <= i - 1; l++) {
    if (h.length === 32)
      return false;
    h.push(l);
  }
  return commitSmallMove(t, e, i, s, o, h, f);
}
function commitSmallMove(t, e, i, s, n, r, o) {
  const h = t.ot;
  let f;
  let c;
  let a;
  if (r.length !== 0) {
    a = new Array(n.length);
    for (c = 0;c < r.length; c++) {
      let t = -1;
      for (f = 0;f < n.length; f++)
        if (!a[f] && h[n[f]] === e[r[c]]) {
          t = f;
          break;
        }
      if (t === -1)
        return false;
      a[t] = true;
      r[c] = r[c] << 6 | t;
    }
  }
  for (f = 0;f < n.length; f++) {
    const t = h[n[f]];
    if (t === undefined)
      return false;
    for (c = s - 1;(c = h.indexOf(t, c + 1)) !== -1; )
      if (!n.includes(c))
        return false;
  }
  const l = t.ht;
  const u = t.ln;
  const w = l.slice(0, i);
  const d = u.slice(0, i);
  for (let t = 0;t < o.length; t += 3) {
    const e = o[t];
    const i = o[t + 1];
    if (e !== i)
      for (let s = 0;s < o[t + 2]; s++) {
        w[i + s] = l[e + s];
        d[i + s] = u[e + s];
      }
  }
  for (c = 0;c < r.length; c++) {
    const t = r[c] >> 6;
    const e = n[r[c] & 63];
    w[t] = l[e];
    d[t] = u[e];
  }
  t.ht = w;
  t.ln = d;
  t.it = i;
  t.ot = e;
  for (f = 0;f < n.length; f++)
    if (a === undefined || !a[f])
      u[n[f]].dispose();
  return true;
}
function stageRemoval(t, e, i, s, n, r, o, h, f) {
  const c = t.Xe;
  const a = t.ot;
  const l = t.ln;
  const u = [];
  let w = i;
  for (let d = i;d <= n; w++, d++) {
    const n = c ? c(e[d]) : e[d];
    while (w <= s && (c ? c(a[w]) : a[w]) !== n)
      u.push(l[w++]);
    if (w > s) {
      o.fill(undefined);
      return null;
    }
    r[d] = t.ht[w];
    o[d - i] = l[w];
    if (h)
      h[d - i] = t.ct[w];
    if (f)
      f[d - i] = t.lt[w];
  }
  for (;w <= s; w++)
    u.push(l[w]);
  return u;
}
function commitWindow(t, e, i, s, n, r, o, h, f) {
  const c = t.ln;
  const a = t.ct;
  const l = t.lt;
  const u = t.it;
  const w = i - u;
  let d, p;
  if (w > 0) {
    c.length = i;
    if (a)
      a.length = i;
    if (l)
      l.length = i;
    for (d = u - 1, p = i - 1;d > n; d--, p--) {
      c[p] = c[d];
      if (a)
        a[p] = a[d];
      if (l)
        l[p] = l[d];
    }
  } else if (w < 0) {
    for (d = n + 1, p = r + 1;d < u; d++, p++) {
      c[p] = c[d];
      if (a)
        a[p] = a[d];
      if (l)
        l[p] = l[d];
    }
    c.length = i;
    if (a)
      a.length = i;
    if (l)
      l.length = i;
  }
  for (p = s;p <= r; p++) {
    c[p] = o[p - s];
    if (a)
      writeRow(a[p] = h[p - s], e[p]);
    if (l)
      setSignal(l[p] = f[p - s], p);
  }
  for (p = r + 1;p < i; p++) {
    if (a)
      writeRow(a[p], e[p]);
    if (l && w !== 0)
      setSignal(l[p], p);
  }
}
var writeRow = (t, e) => t.le === e && t.ue === NOT_PENDING || setSignal(t, e);
function updateKeyedMap() {
  this.H.Ke = getOwner();
  let t = this.st() || [];
  t[$TRACK];
  t = t;
  const e = t.length;
  runWithOwner(this.H, updateKeyedRows.bind(this, t, e));
  return this.ht;
}
function updateKeyedRows(t, e) {
  const i = t.slice(0);
  let s, n, r, o, h, f = this.ct ? this.ut ? () => {
    o[r] = signal(i[n], pureOptions);
    return this.ft(accessor(o[r]), n);
  } : () => {
    o[r] = signal(i[n], pureOptions);
    h && (h[r] = signal(n, pureOptions));
    return this.ft(accessor(o[r]), h ? accessor(h[r]) : undefined);
  } : this.lt ? () => {
    const t = i[n];
    h[r] = signal(n, pureOptions);
    return this.ft(t, accessor(h[r]));
  } : () => {
    const t = i[n];
    return this.ft(t);
  };
  if (e === 0) {
    if (this.it !== 0) {
      this.H.dispose(false);
      this.ln = [];
      this.ot = [];
      this.ht = [];
      this.it = 0;
      this.ct && (this.ct = []);
      this.lt && (this.lt = []);
    }
    if (this.L && !this.ht.length) {
      this.ln[0]?.dispose();
      this.ht[0] = runWithOwner(this.ln[0] = createOwner(), this.L);
    }
  } else if (this.it === 0) {
    const t = new Array(e);
    const c = new Array(e);
    o = this.ct && new Array(e);
    h = this.lt && new Array(e);
    try {
      for (n = 0;n < e; n++) {
        r = n;
        t[n] = runWithOwner(c[n] = createOwner(), f);
      }
    } catch (t) {
      for (s = 0;s <= n; s++)
        c[s]?.dispose();
      throw t;
    }
    if (this.ln[0])
      this.ln[0].dispose();
    this.ht = t;
    this.ln = c;
    o && (this.ct = o);
    h && (this.lt = h);
    this.ot = i;
    this.it = e;
  } else {
    let t, c, a, l, u, w, d, p, m;
    for (t = 0, c = Math.min(this.it, e);t < c && (this.ot[t] === i[t] || this.ct && compare(this.Xe, this.ot[t], i[t])); t++)
      if (this.ct)
        writeRow(this.ct[t], i[t]);
    for (c = this.it - 1, a = e - 1;c >= t && a >= t && (this.ot[c] === i[a] || this.ct && compare(this.Xe, this.ot[c], i[a])); c--, a--)
      ;
    if (t === e && this.it === e) {
      this.ot = i;
      return;
    }
    if (e <= this.it && c - t > 64 && this.ct === undefined && this.lt === undefined) {
      const s = t + (a - t >> 1);
      const n = i[s];
      const r = Math.min(c, s + 32);
      let o = Math.max(t, s - 32);
      while (o <= r && this.ot[o] !== n)
        o++;
      if (o <= r && trySmallMove(this, i, e, t))
        return;
    }
    const _ = e - this.it;
    const y = a - t + 1;
    const A = new Array(e);
    const R = new Array(y);
    o = this.ct ? new Array(y) : undefined;
    h = this.lt ? new Array(y) : undefined;
    const g = _ < 0 ? stageRemoval(this, i, t, c, a, A, R, o, h) : null;
    if (g !== null) {
      if (g.length !== 0)
        p = g;
    } else {
      w = /* @__PURE__ */ new Map;
      d = new Array(y);
      for (n = a;n >= t; n--) {
        l = i[n];
        u = this.Xe ? this.Xe(l) : l;
        s = w.get(u);
        d[n - t] = s === undefined ? -1 : s;
        w.set(u, n);
      }
      for (s = t;s <= c; s++) {
        l = this.ot[s];
        u = this.Xe ? this.Xe(l) : l;
        n = w.get(u);
        if (n !== undefined && n !== -1) {
          A[n] = this.ht[s];
          R[n - t] = this.ln[s];
          o && (o[n - t] = this.ct[s]);
          h && (h[n - t] = this.lt[s]);
          n = d[n - t];
          w.set(u, n);
        } else
          (p ??= []).push(this.ln[s]);
      }
      try {
        for (n = t;n <= a; n++) {
          if (R[n - t] !== undefined)
            continue;
          (m ??= []).push(R[n - t] = createOwner());
          r = n - t;
          A[n] = runWithOwner(R[n - t], f);
        }
      } catch (t) {
        if (m)
          for (s = 0;s < m.length; s++)
            m[s].dispose();
        throw t;
      }
    }
    for (s = 0;s < t; s++)
      A[s] = this.ht[s];
    for (n = a + 1;n < e; n++)
      A[n] = this.ht[n - _];
    commitWindow(this, i, e, t, c, a, R, o, h);
    this.ht = A;
    this.it = e;
    this.ot = i;
    if (p)
      for (s = 0;s < p.length; s++)
        p[s].dispose();
  }
}
function compare(t, e, i) {
  return t ? t(e) === t(i) : true;
}
function flatten(r, t) {
  if (typeof r === "function" && !r.length) {
    if (t?.doNotUnwrap)
      return r;
    do
      r = r();
    while (typeof r === "function" && !r.length);
  }
  if (t?.skipNonRendered && (r == null || r === true || r === false || r === ""))
    return;
  if (Array.isArray(r)) {
    let e = [];
    if (flattenArray(r, e, t))
      return () => {
        let r = [];
        flattenArray(e, r, {
          ...t,
          doNotUnwrap: false
        });
        return r;
      };
    return e;
  }
  return r;
}
function flattenArray(r, t = [], e) {
  let o = null;
  let f = false;
  for (let n = 0;n < r.length; n++)
    try {
      let o = r[n];
      if (typeof o === "function" && !o.length) {
        if (e?.doNotUnwrap) {
          t.push(o);
          f = true;
          continue;
        }
        do
          o = o();
        while (typeof o === "function" && !o.length);
      }
      if (Array.isArray(o))
        f = flattenArray(o, t, e) || f;
      else if (e?.skipNonRendered && (o == null || o === true || o === false || o === "")) {} else
        t.push(o);
    } catch (r) {
      if (!(r instanceof NotReadyError))
        throw r;
      o = r;
    }
  if (o)
    throw o;
  return f;
}
var BOUNDARY = Symbol("");
var REVEAL = Symbol("");
var collecting = /* @__PURE__ */ new Set;
var boundaryOf = (e) => e.A[BOUNDARY];
var behindError = (e) => !!e && (e.i === 2 && e.L || behindError(e._parent));
var isCollecting = (e) => e.i === 2 || !e.D || e.h || behindError(e._parent);
var freshAbove = (e) => !!e && (e.i & 1 ? isCollecting(e) : freshAbove(e._parent));
var keeps = (e, n) => e.i | 1 | (behindError(e._parent) && n.A?.[BOUNDARY] === e ? 2 : 0);
function record(e, n, r = n) {
  e.F.set(n, r);
  collecting.add(e);
}
function caught(e, n, r, o = n) {
  if (e.i === 2) {
    r ??= n.T?.U;
    o = r?.source ?? n;
    if (o.R & 64)
      o = n;
    const l = unwrapStatusError(r);
    setSignal(e.U, l);
    reportClientError(l, e.H, o);
  } else
    e.D = false;
  record(e, n, o);
  if (e.h)
    flip(e);
  if (!e.L)
    redraw(e);
}
function flip(e) {
  e.D = false;
  e.P = e.B;
  const n = e.j;
  if (!e.P && n.l & 256 && txOf(n) !== flushTransaction)
    unhold(n);
}
function redraw(e) {
  if (e.j !== null && !(e.j.R & 96)) {
    enqueueSub(e.j);
    schedule();
  }
}
function catchStatus(e, n, r) {
  if (n === 0) {
    if (collecting.size) {
      for (let n = boundaryOf(e);n; n = n._parent)
        if (!(n.F.get(e)?.m & keeps(n, e)) && n.F.delete(e) && !prune(n, 0)) {
          if (n.L)
            redraw(n);
        }
    }
    return false;
  }
  for (let o = boundaryOf(e);o; o = o._parent) {
    if (!(o.i & n)) {
      if (o.L && o.i > n)
        record(o, e);
      continue;
    }
    if (isCollecting(o)) {
      caught(o, e, r);
      return o.h ? 2 : true;
    }
    record(o, e);
  }
  return false;
}
function armedOver(e) {
  for (let n = boundaryOf(e);n; n = n._parent)
    if (n.i & 1 && isCollecting(n))
      return n.h;
}
function hiddenBy(e, n) {
  for (let n = boundaryOf(e);n; n = n._parent)
    if (n.L)
      return n;
  let r, o = e.o;
  if (n || e.l & 16384)
    for (n ||= /* @__PURE__ */ new Set, r = e.i != 1;o && (r = n.size == n.add(o.u).size || hiddenBy(o.u, n)); )
      o = o.t;
  return r;
}
function heldRun(e) {
  const n = hiddenBy(e);
  if (n === undefined)
    return false;
  (n.M ??= /* @__PURE__ */ new Set).add(e);
  return true;
}
function release(e) {
  if (e.M === null)
    return;
  for (const n of e.M) {
    const e = n.i;
    globalQueue.enqueue(e === 3 ? 2 : e, e === 3 ? n.Z : n.W ??= GlobalQueue.q.bind(null, n));
  }
  e.M = null;
}
function caughtBelow(e, n, r) {
  if (!(r.m & 3 || n.m & 2)) {
    for (let r = boundaryOf(n);r && r !== e; r = r._parent)
      if (r.i & 1 && isCollecting(r))
        return !(r.j.l & 256);
  }
  return false;
}
function reads(e, n, r) {
  for (let o = e.C, t;o; o = o.G)
    if ((t = o.S) === n || (r ||= /* @__PURE__ */ new Set).size < r.add(t).size && reads(t, n, r))
      return 1;
}
function prune(e, n) {
  const r = e.i | 1;
  for (const [o, t] of e.F) {
    if (!((o.R | t.R) & 64)) {
      const l = keeps(e, o);
      if ((o.m & l || t.m & l && reads(o, t)) && !(r & 2 && caughtBelow(e, o, t)) || r & 2 && t.l & 2097152 || o.l & 32768 && o.R & 8) {
        if (n === 0)
          break;
        continue;
      }
      if ((t !== e.K || e.h) && (t.l & 2304) === 256) {
        if (!n || !e.D)
          continue;
        joinFuture(txOf(t));
      }
    }
    e.F.delete(o);
  }
  return e.F.size;
}
function boundarySeam() {
  for (const e of collecting) {
    const n = e.j.R;
    if (n & 64) {
      collecting.delete(e);
      continue;
    }
    if (n & 32)
      continue;
    if (!e.D) {
      for (const [n] of e.F)
        for (const r of n.m & 1 ? n.T?.se || [] : [n])
          if (!(r.l & 256))
            for (let o = r.C;o; o = o.G) {
              const t = o.S;
              if (t.l & 256 && (r === n || !txOf(t).tt))
                record(e, t);
            }
    }
    prune(e);
    const r = e.j;
    if (e.i & 1 && !e.D && r.l & 256 && [...e.F].every(([, e]) => !(e.m & 1) && e.l & 256 && txOf(e) === txOf(r))) {
      e.F.clear();
      e.D = true;
    }
    e.h = false;
    if (e.F.size === 0) {
      collecting.delete(e);
      if (e.L)
        redraw(e);
    }
  }
}
function arm(e) {
  if (!e.D) {
    if (e.L && e.P === null && e.B === null && passLane !== null) {
      e.B = passLane;
      flip(e);
      redraw(e);
    }
    return;
  }
  e.h = true;
  e.j.l &= -8388609;
  let n = passLane;
  if (n === null && globalQueue.Y && getOwner().l & 32768) {
    joinFuture(null);
    n = GlobalQueue.J(flushTransaction);
  }
  e.B = n;
  collecting.add(e);
  const r = e.F.size;
  heldUnder(e.H, flushTransaction, (n) => record(e, n));
  for (const [n] of e.F)
    if (e.F.size !== r || n.m & 1 && !(n.R & 64)) {
      for (let n = e._parent;n !== null; n = n._parent)
        if (n.i & 1)
          for (const [r] of e.F)
            n.F.delete(r);
      flip(e);
      redraw(e);
      return;
    }
}
function createBoundary(e, n, r, o) {
  const t = createOwner();
  const l = {
    i: e,
    _parent: boundaryOf(t) ?? null,
    H: t,
    K: null,
    j: null,
    F: /* @__PURE__ */ new Map,
    D: e === 2,
    h: false,
    B: null,
    P: null,
    L: false,
    M: null,
    v: null,
    $: false,
    ee: false,
    U: e === 2 ? signal(undefined, ERROR_SIGNAL) : null,
    ne: r,
    re: null
  };
  e === 1 && t.A[REVEAL];
  if (getOwner())
    cleanup(() => {
      collecting.delete(l);
    });
  if (o) {
    let e = false;
    runWithOwner(t, () => computed(() => {
      try {
        o();
      } catch (e) {
        if (!(e instanceof NotReadyError)) {
          if (!globalQueue.notify(getOwner(), 2, 2, e)) {
            haltReactivity(e);
            throw e;
          }
          return;
        }
      }
      if (e)
        arm(l);
      else
        e = true;
    })).l |= CONFIG_REDERIVE;
  }
  t.A = {
    ...t.A,
    [BOUNDARY]: l
  };
  const s = runWithOwner(t, () => {
    const e = computed(n);
    return computed(() => flatten(read(e)));
  });
  l.K = s;
  const u = computed(() => {
    const n = getOwner();
    if (!l.h && !(n.l & 256))
      n.l |= CONFIG_FRAME;
    if (l.$) {
      link(s, n);
      if (l.$) {
        if (l.ee) {
          l.L = true;
          return;
        }
        return fallback(l);
      }
    }
    const r = s.m & 3;
    if (r !== 0) {
      link(s, n);
      if (r & e) {
        if (isCollecting(l)) {
          caught(l, s, undefined);
          return fallback(l);
        }
        record(l, s);
      }
      if (e === 2 && l.L && !freshAbove(l))
        return fallback(l);
      throw s.T.U;
    }
    if (isCollecting(l)) {
      if (l.F.size !== 0 && n.m & 4 && !(n.l & 256))
        return fallback(l);
      if (prune(l, true) !== 0)
        return fallback(l);
    }
    let o;
    try {
      o = read(s);
    } catch (n) {
      if (n instanceof NotReadyError ? e === 1 : e === 2) {
        if (isCollecting(l)) {
          caught(l, s, n);
          return fallback(l);
        }
        record(l, s);
      }
      throw n;
    }
    if (isCollecting(l)) {
      if (s.m & e & 1)
        caught(l, s);
      if (l.F.size !== 0)
        return fallback(l);
    }
    l.D = true;
    l.L;
    l.L = false;
    const t = l.re;
    const drop = () => {
      if (!l.L && l.re === t) {
        if (t.m & 2)
          schedule();
        dispose(t);
        l.re = null;
      }
    };
    if (t !== null)
      l.j.le !== t.le ? drop() : globalQueue.enqueue(1, drop);
    release(l);
    return o;
  }, { ae: true });
  u.l |= CONFIG_REDERIVE;
  s.l |= CONFIG_FRAME;
  l.j = u;
  return accessor(u);
}
function fallback(e) {
  const n = getOwner();
  if (e.P !== null) {
    setPassLane(e.P);
    n.R |= REACTIVE_LANE_READ;
    e.P = null;
  }
  e.L;
  e.L = true;
  if (e.re === null)
    e.re = runWithOwner(n._parent, () => computed(() => e.ne(e), {
      id: n.id,
      lazy: 1
    }));
  const r = passLane;
  const o = n.R;
  const t = read(e.re);
  setPassLane(r);
  n.R ^= (n.R ^ o) & 163840;
  return t;
}
var ERROR_SIGNAL = {
  ownedWrite: true,
  ae: true
};
function createLoadingBoundary$1(e, n, r) {
  return createBoundary(1, e, () => n(), r?.on);
}
installBoundaryHooks(catchStatus, (e, n) => !n && (e.m & 4 ? catchStatus(e, 1) : armedOver(e)), hiddenBy, boundarySeam, heldRun);
function trueFn() {
  return true;
}
var EMPTY = Object.freeze({});
function leafOf(e, n) {
  return n === 3 ? (e = e()) || EMPTY : e;
}
var OmitView = class {
  source;
  kind;
  hidden;
  table = 0;
  keys = undefined;
  descs = undefined;
  constructor(e, n, t) {
    this.source = e;
    this.kind = n;
    this.hidden = t;
  }
};
function isHidden(e, n) {
  const t = e.hidden;
  return typeof t === "function" ? t(n) : t.includes(n);
}
function viewSource(e) {
  return leafOf(e.source, e.kind);
}
function recordOf(e) {
  return e[$RECORD];
}
function leafKeys(e, n) {
  if (n === 0)
    return Object.keys(e);
  if (n === 2 || e[$PROXY] === e) {
    const n = e[$TARGET];
    return (n?.px === e ? n : Reflect).ownKeys(e);
  }
  return Object.keys(e);
}
function sourceKeys(e, n) {
  if (n === 1) {
    if (e.kind === 4)
      return mergeKeysOf(e.source, false, e);
    const n = leafKeys(viewSource(e), e.kind);
    const t = [];
    for (let r = 0;r < n.length; r++)
      if (!isHidden(e, n[r]))
        t.push(n[r]);
    return t;
  }
  return leafKeys(leafOf(e, n), n);
}
function sourceHas(e, n, t) {
  if (n === 1) {
    if (isHidden(e, t))
      return false;
    return e.kind === 4 ? mergeHas(e.source, t) : (t in viewSource(e));
  }
  return t in leafOf(e, n);
}
function sourceGet(e, n, t) {
  if (n === 1) {
    if (isHidden(e, t))
      return;
    return e.kind === 4 ? mergeGet(e.source, t) : viewSource(e)[t];
  }
  return leafOf(e, n)[t];
}
function entryHasStaticKeys(e, n) {
  if (n === 0)
    return true;
  if (n !== 1)
    return false;
  if (e.kind === 0)
    return true;
  return e.kind === 4 && mergeHasStaticKeys(e.source);
}
function mergeHasStaticKeys(e) {
  const { sources: n, kinds: t } = e;
  for (let e = 0;e < n.length; e++)
    if (!entryHasStaticKeys(n[e], t[e]))
      return false;
  return true;
}
function hasStaticKeys(e) {
  if (!($PROXY in e))
    return true;
  const n = recordOf(e);
  if (n instanceof MergeView)
    return mergeHasStaticKeys(n);
  return n !== undefined && entryHasStaticKeys(n, 1);
}
function accessorDescriptor(e, n = true) {
  return {
    configurable: true,
    enumerable: n,
    get: e,
    set: trueFn
  };
}
function sourceDescriptor(e, n, t, r = false) {
  if (n === 1) {
    if (isHidden(e, t))
      return;
    return sourceDescriptor(e.source, e.kind, t, r);
  }
  if (n === 4)
    return mergeDescriptor(e, t);
  if (n === 3)
    return r || t in leafOf(e, n) ? accessorDescriptor(() => leafOf(e, n)[t]) : undefined;
  if (n === 2) {
    if (recordOf(e) !== undefined)
      return Reflect.getOwnPropertyDescriptor(e, t);
    return r || t in e ? accessorDescriptor(() => e[t]) : undefined;
  }
  const i = Reflect.getOwnPropertyDescriptor(e, t);
  if (i === undefined)
    return;
  if (i.get !== undefined || i.set !== undefined)
    return accessorDescriptor(() => e[t], i.enumerable);
  if (i.configurable)
    return i;
  return {
    configurable: true,
    enumerable: i.enumerable,
    writable: true,
    value: i.value
  };
}
var MergeView = class {
  sources;
  kinds;
  table = 0;
  keys = undefined;
  descs = undefined;
  constructor(e, n) {
    this.sources = e;
    this.kinds = n;
  }
};
function viewOf(e) {
  return e && $PROXY in e ? e[$RECORD] : undefined;
}
function resolvedTable(e) {
  if (!e || !($PROXY in e))
    return;
  const n = recordOf(e);
  if (n instanceof OmitView)
    return omitTable(n);
  return n === undefined ? undefined : mergeTable(n);
}
function mergeTable(e) {
  let n = e.table;
  if (typeof n !== "object") {
    const { sources: t, kinds: r } = e;
    for (let n = 0;n < t.length; n++)
      if (!entryHasStaticKeys(t[n], r[n])) {
        e.table = null;
        return;
      }
    n = /* @__PURE__ */ new Map;
    collectTable$1(n, e, undefined);
    e.table = n;
  }
  return n === null ? undefined : n;
}
function collectTable$1(e, n, t) {
  const { sources: r, kinds: i } = n;
  for (let n = 0;n < r.length; n++) {
    const f = r[n];
    if (i[n] === 1) {
      if (f.kind === 4) {
        if (t === undefined)
          t = [f];
        else
          t.push(f);
        collectTable$1(e, f.source, t);
        t.pop();
        continue;
      }
      const n = f.source;
      const r = Reflect.ownKeys(n);
      for (let i = 0;i < r.length; i++) {
        const u = r[i];
        if (!isHidden(f, u) && !hiddenByAny(t, u))
          tableSet(e, u, n);
      }
    } else {
      const n = Reflect.ownKeys(f);
      for (let r = 0;r < n.length; r++) {
        const i = n[r];
        if (!hiddenByAny(t, i))
          tableSet(e, i, f);
      }
    }
  }
}
function hiddenByAny(e, n) {
  if (e !== undefined) {
    for (let t = e.length - 1;t >= 0; t--)
      if (isHidden(e[t], n))
        return true;
  }
  return false;
}
function tableSet(e, n, t) {
  if (e.has(n))
    e.delete(n);
  e.set(n, t);
}
function omitTable(e) {
  let n = e.table;
  if (typeof n !== "object") {
    const t = e.source;
    if (e.kind === 4) {
      if (!mergeHasStaticKeys(t)) {
        e.table = null;
        return;
      }
      n = /* @__PURE__ */ new Map;
      collectTable$1(n, t, [e]);
    } else if (e.kind === 0) {
      n = /* @__PURE__ */ new Map;
      const r = Reflect.ownKeys(t);
      for (let i = 0;i < r.length; i++) {
        const f = r[i];
        if (!isHidden(e, f))
          n.set(f, t);
      }
    } else {
      e.table = null;
      return;
    }
    e.table = n;
  }
  return n === null ? undefined : n;
}
var propertyIsEnumerable = Object.prototype.propertyIsEnumerable;
function tableOwnKeys(e, n) {
  let t = e.keys;
  if (t === undefined) {
    t = e.keys = [];
    for (const [e, r] of n)
      if (propertyIsEnumerable.call(r, e))
        t.push(e);
  }
  return t;
}
function tableDescriptor(e, n, t) {
  const r = n.get(t);
  if (r === undefined)
    return;
  let i = e.descs;
  if (i === undefined)
    i = e.descs = /* @__PURE__ */ new Map;
  let f = i.get(t);
  if (f === undefined) {
    f = sourceDescriptor(r, 0, t);
    if (f === undefined)
      return;
    i.set(t, f);
    return f;
  }
  if (f.get !== undefined)
    return f;
  return {
    configurable: true,
    enumerable: f.enumerable,
    writable: f.writable,
    value: r[t]
  };
}
var READS_FOR_TABLE = 16;
function mergeReadTable(e) {
  const n = e.table;
  if (typeof n === "object")
    return n === null ? undefined : n;
  if (n + 1 < READS_FOR_TABLE) {
    e.table = n + 1;
    return;
  }
  return mergeTable(e);
}
function tableOf(e) {
  const n = e.table;
  return typeof n === "object" && n !== null ? n : undefined;
}
var MISSING = Symbol();
function mergeLookup(e, n) {
  const t = tableOf(e);
  if (t !== undefined) {
    const e = t.get(n);
    return e === undefined ? MISSING : e[n];
  }
  const { sources: r, kinds: i } = e;
  for (let e = r.length - 1;e >= 0; e--) {
    const t = i[e];
    if (t === 0) {
      const t = r[e];
      if (n in t)
        return t[n];
      continue;
    }
    if (t === 1) {
      const t = r[e];
      if (isHidden(t, n))
        continue;
      if (t.kind === 4) {
        const e = mergeLookup(t.source, n);
        if (e !== MISSING)
          return e;
        continue;
      }
      const i = viewSource(t);
      if (n in i)
        return i[n];
    } else {
      const i = leafOf(r[e], t);
      if (n in i)
        return i[n];
    }
  }
  return MISSING;
}
function mergeGet(e, n) {
  const t = mergeLookup(e, n);
  return t === MISSING ? undefined : t;
}
function mergeHas(e, n) {
  const t = tableOf(e);
  if (t !== undefined)
    return t.has(n);
  const { sources: r, kinds: i } = e;
  for (let e = r.length - 1;e >= 0; e--)
    if (sourceHas(r[e], i[e], n))
      return true;
  return false;
}
function mergeDescriptor(e, n) {
  const t = tableOf(e);
  if (t !== undefined)
    return tableDescriptor(e, t, n);
  const { sources: r, kinds: i } = e;
  for (let t = r.length - 1;t >= 0; t--) {
    if (!sourceHas(r[t], i[t], n))
      continue;
    return sourceDescriptor(r[t], i[t], n, true) ?? accessorDescriptor(() => mergeGet(e, n));
  }
}
function mergeKeysOf(e, n, t) {
  const r = [];
  collectKeys(e, t === undefined ? undefined : [t], n, r, null);
  return r;
}
function collectKeys(e, n, t, r, i) {
  const { sources: f, kinds: u } = e;
  for (let e = 0;e < f.length; e++) {
    let o = f[e], c = u[e];
    let s;
    if (c === 1) {
      if (o.kind === 4) {
        if (n === undefined)
          n = [o];
        else
          n.push(o);
        collectKeys(o.source, n, t, r, i);
        n.pop();
        continue;
      }
      s = o;
      c = o.kind;
      o = o.source;
    }
    o = leafOf(o, c);
    const d = t ? ownEnumerableKeys(o) : leafKeys(o, c);
    for (let e = 0;e < d.length; e++) {
      const t = d[e];
      if (s !== undefined && isHidden(s, t))
        continue;
      if (hiddenByAny(n, t))
        continue;
      addKey(r, i, t, o);
    }
  }
}
function addKey(e, n, t, r) {
  const i = e.indexOf(t);
  if (i !== -1) {
    e.splice(i, 1);
    if (n !== null)
      n.splice(i, 1);
  }
  e.push(t);
  if (n !== null)
    n.push(r);
}
function mergeEnumerableKeys(e, n) {
  const t = mergeTable(e);
  if (t === undefined)
    return mergeKeysOf(e, true, n);
  const r = tableOwnKeys(e, t);
  if (n === undefined)
    return r;
  const i = [];
  for (let e = 0;e < r.length; e++)
    if (!isHidden(n, r[e]))
      i.push(r[e]);
  return i;
}
var mergeTraps = {
  get(e, n, t) {
    if (typeof n === "symbol") {
      if (n === $PROXY)
        return t;
      if (n === $RECORD)
        return e;
      if (n === $TARGET)
        return;
    }
    const r = e.table;
    let i;
    if (typeof r !== "object") {
      if (r + 1 < READS_FOR_TABLE) {
        e.table = r + 1;
        const { sources: t, kinds: i } = e;
        for (let r = t.length - 1;r >= 0; r--) {
          if (i[r] !== 0)
            return mergeGet(e, n);
          const f = t[r][n];
          if (f !== undefined || n in t[r])
            return f;
        }
        return;
      }
      i = mergeTable(e);
      if (i === undefined)
        return mergeGet(e, n);
    } else if (r === null)
      return mergeGet(e, n);
    else
      i = r;
    const f = i.get(n);
    return f === undefined ? undefined : f[n];
  },
  has(e, n) {
    if (n === $PROXY)
      return true;
    if (n === $TARGET || n === $RECORD)
      return false;
    const t = mergeReadTable(e);
    if (t !== undefined)
      return t.has(n);
    return mergeHas(e, n);
  },
  set: trueFn,
  deleteProperty: trueFn,
  getOwnPropertyDescriptor(e, n) {
    if (n === $PROXY || n === $TARGET || n === $RECORD)
      return;
    const t = mergeReadTable(e);
    if (t !== undefined)
      return tableDescriptor(e, t, n);
    return mergeDescriptor(e, n);
  },
  ownKeys(e) {
    return mergeEnumerableKeys(e);
  }
};
function merge(...e) {
  if (e.length === 1 && typeof e[0] !== "function")
    return e[0];
  const n = new Array(e.length);
  const t = new Array(e.length);
  let r = 0;
  let i = undefined;
  let f = 0;
  for (let u = 0;u < e.length; u++) {
    const o = e[u];
    if (!o)
      continue;
    f++;
    i = o;
    if (typeof o === "function") {
      n[r] = createMemo$1(o);
      t[r++] = 3;
      continue;
    }
    if ($PROXY in o) {
      const e = recordOf(o);
      if (e instanceof MergeView)
        for (let i = 0;i < e.sources.length; i++) {
          n[r] = e.sources[i];
          t[r++] = e.kinds[i];
        }
      else if (e !== undefined) {
        n[r] = e;
        t[r++] = 1;
      } else {
        n[r] = o;
        t[r++] = 2;
      }
      continue;
    }
    n[r] = o;
    t[r++] = 0;
  }
  if (r !== n.length) {
    n.length = r;
    t.length = r;
  }
  if (SUPPORTS_PROXY) {
    if (f === 1 && typeof i !== "function")
      return i;
    return new Proxy(new MergeView(n, t), mergeTraps);
  }
  const u = Object.create(null);
  let o = false;
  let c = n.length - 1;
  for (let e = c;e >= 0; e--) {
    const t = n[e];
    if (!t) {
      e === c && c--;
      continue;
    }
    const r = Object.getOwnPropertyNames(t);
    for (let n = r.length - 1;n >= 0; n--) {
      const i = r[n];
      if (i === "__proto__" || i === "constructor")
        continue;
      if (!u[i]) {
        o = o || e !== c;
        const n = Object.getOwnPropertyDescriptor(t, i);
        u[i] = n.get ? {
          enumerable: true,
          configurable: true,
          get: n.get.bind(t)
        } : n;
      }
    }
  }
  if (!o)
    return n[c];
  const s = {};
  const d = Object.keys(u);
  for (let e = d.length - 1;e >= 0; e--) {
    const n = d[e], t = u[n];
    if (t.get)
      Object.defineProperty(s, n, t);
    else
      s[n] = t.value;
  }
  return s;
}
var IS_DEV = false;
function createContext(defaultValue, options) {
  function provider(props) {
    const value = props.value;
    const c = createMemo$1((p) => (p || setContext(provider, value), props.children), { lazy: true });
    return createMemo$1((p) => (p || setContext(provider, value), flatten(c())), {
      lazy: true,
      sync: true
    });
  }
  provider.id = Symbol(options && options.name || "");
  provider.defaultValue = defaultValue;
  return provider;
}
function useContext(context) {
  return getContext(context);
}
function children(fn) {
  const c = createMemo$1(fn, { lazy: true });
  const memo = createMemo$1(() => flatten(c()), {
    lazy: true,
    sync: true
  });
  memo.toArray = () => {
    const v = memo();
    return Array.isArray(v) ? v : v != null ? [v] : [];
  };
  return memo;
}
var sharedConfig$1 = {
  hydrating: false,
  registry: undefined,
  done: false
};
var _lazyHydrationLookup;
var createMemo = (...args) => {
  return createMemo$1(...args);
};
var createSignal = createSignal$1;
var createRoot = createRoot$1;
var createRenderEffect = createRenderEffect$1;
var createEffect = (...args) => createEffect$1(...args);
var createLoadingBoundary = (fn, fallback, options) => createLoadingBoundary$1(fn, fallback, options);
function createComponent(Comp, props, name, loc) {
  return untrack(() => Comp(props || {}));
}
function lazy(fn, options, moduleUrl) {
  const exportName = options?.export;
  let comp;
  let p;
  const load = () => {
    if (p)
      return p;
    const cur = p = fn();
    cur.then((mod) => {
      comp = () => exportName ? mod[exportName] : mod.default;
    }, () => {
      if (p === cur)
        p = undefined;
    });
    return cur;
  };
  const wrap = (props) => {
    if (sharedConfig$1.hydrating)
      comp = _lazyHydrationLookup(comp, moduleUrl, exportName);
    let local = comp;
    if (!local) {
      load();
      local = createMemo$1(() => {
        return load().then((mod) => exportName ? mod[exportName] : mod.default);
      });
    }
    let Comp;
    return createMemo$1(() => (Comp = (comp || local)()) ? createComponent(Comp, props) : "", { sync: true });
  };
  wrap.preload = load;
  wrap.moduleUrl = moduleUrl;
  return wrap;
}
var counter = 0;
function createUniqueId() {
  return sharedConfig$1.hydrating ? sharedConfig$1.getNextContextId() : `cl-${counter++}`;
}
var COMPONENT_BINDING = /* @__PURE__ */ Symbol.for("solid.component-binding");
var FLIGHT = /* @__PURE__ */ Symbol("solid.dynamic-flight");
function bindingOf(value) {
  return value?.[COMPONENT_BINDING] || undefined;
}
function dynamicCore$1(source, options, tagArm) {
  if (options?.static)
    return staticDynamic(untrack(source), tagArm);
  const sites = /* @__PURE__ */ new Set;
  let deliveredAddress;
  let kept;
  const resolveBinding = (next, prev) => {
    const binding = bindingOf(next);
    if (!binding)
      return next;
    deliveredAddress = binding.address;
    const prevBinding = bindingOf(prev);
    if (prevBinding && prevBinding.component === binding.component) {
      for (const deliver of sites)
        deliver(binding.address);
      kept = prev;
      return prev;
    }
    return next;
  };
  const sameInstance = (prev, next) => {
    if (next === kept) {
      kept = undefined;
      if (prev === next)
        return true;
    }
    const held = bindingOf(prev);
    const incoming = bindingOf(next);
    if (!held || !incoming || held.component !== incoming.component)
      return prev === next;
    if (deliveredAddress === undefined)
      return held.address === incoming.address;
    if (incoming.address !== deliveredAddress) {
      deliveredAddress = incoming.address;
      for (const deliver of sites)
        deliver(incoming.address);
    }
    return true;
  };
  const cached = createMemo((prev) => {
    const next = source();
    if (!next || typeof next.then !== "function")
      return resolveBinding(next, prev);
    return { [FLIGHT]: next };
  }, {
    lazy: true,
    equals: sameInstance
  });
  return (props) => {
    if (sharedConfig$1.hydrating)
      try {
        untrack(cached);
      } catch {}
    let latest = 0;
    const value = createMemo((prev) => {
      const c = cached();
      if (!c || !c[FLIGHT])
        return resolveBinding(c, prev);
      const next = c[FLIGHT];
      const token = ++latest;
      return { then: (onFulfilled, onRejected) => next.then((resolved) => {
        const landed = token === latest ? resolveBinding(resolved, prev) : resolved;
        return onFulfilled ? onFulfilled(landed) : landed;
      }, onRejected) };
    }, { equals: sameInstance });
    return createMemo(() => {
      const component = value();
      switch (typeof component) {
        case "function": {
          const binding = bindingOf(component);
          if (binding) {
            const [address, setAddress] = createSignal(deliveredAddress ??= binding.address, { ownedWrite: true });
            sites.add(setAddress);
            onCleanup(() => sites.delete(setAddress));
            return untrack(() => binding.component(props, address));
          }
          return untrack(() => component(props));
        }
        case "string":
          return tagArm ? tagArm(component, props) : undefined;
      }
    });
  };
}
function staticDynamic(component, tagArm) {
  if (typeof component === "function") {
    const binding = bindingOf(component);
    if (binding) {
      const address = () => binding.address;
      return (props) => untrack(() => binding.component(props, address));
    }
    return (props) => untrack(() => component(props));
  }
  if (typeof component === "string" && tagArm)
    return (props) => tagArm(component, props);
  return () => {
    return;
  };
}
var narrowedError = (name) => {
  throw `Stale read from <${name}>.`;
};
function For(props) {
  const options = "fallback" in props ? {
    keyed: props.keyed,
    fallback: () => props.fallback
  } : { keyed: props.keyed };
  const owner = getOwner();
  let mapped;
  const create = () => runWithOwner(owner, () => mapArray(() => props.each, props.children, options));
  if (sharedConfig$1.hydrating)
    mapped = create();
  const list = () => (mapped ?? (mapped = create()))();
  return list;
}
function Show(props) {
  const keyed = props.keyed;
  const conditionValue = createMemo$1(() => props.when, undefined);
  const condition = keyed ? conditionValue : createMemo$1(conditionValue, {
    equals: (a, b) => !a === !b,
    sync: true
  });
  return createMemo$1(() => {
    const c = condition();
    if (c) {
      const child = props.children;
      return typeof child === "function" && child.length > 0 ? keyed ? untrack(() => child(c), IS_DEV) : untrack(() => child(() => {
        condition() || narrowedError("Show");
        return conditionValue();
      }), IS_DEV) : child;
    }
    return props.fallback;
  }, { sync: true });
}
function Switch(props) {
  const chs = children(() => props.children);
  const switchFunc = createMemo$1(() => {
    const mps = chs.toArray();
    let func = () => {
      return;
    };
    for (let i = 0;i < mps.length; i++) {
      const index = i;
      const mp = mps[i];
      if (mp == null)
        continue;
      const prevFunc = func;
      const conditionValue = createMemo$1(() => prevFunc() ? undefined : mp.when, undefined);
      const condition = mp.keyed ? conditionValue : createMemo$1(conditionValue, {
        equals: (a, b) => !a === !b,
        sync: true
      });
      func = () => {
        const prev = prevFunc();
        if (prev)
          return prev;
        const c = condition();
        return c ? [
          index,
          c,
          conditionValue,
          mp
        ] : undefined;
      };
    }
    return func;
  }, { sync: true });
  return createMemo$1(() => {
    const sel = switchFunc()();
    if (!sel)
      return props.fallback;
    const [index, value, conditionValue, mp] = sel;
    const child = mp.children;
    return typeof child === "function" && child.length > 0 ? mp.keyed ? untrack(() => child(value), IS_DEV) : untrack(() => child(() => {
      untrack(switchFunc)()?.[0] === index || narrowedError("Match");
      return conditionValue();
    }), IS_DEV) : child;
  }, { sync: true });
}
function Match(props) {
  return props;
}
function Loading(props) {
  const onOpt = "on" in props ? { on: () => props.on } : undefined;
  return createLoadingBoundary(() => props.children, () => props.fallback, onOpt);
}
var heldRead = heldRead$1;
var dynamicCore = dynamicCore$1;
var sharedConfig = sharedConfig$1;
var DOMWithState = {
  INPUT: {
    value: 1,
    defaultValue: 2,
    checked: 1,
    defaultChecked: 2
  },
  SELECT: { value: 1 },
  OPTION: {
    value: 1,
    selected: 1,
    defaultSelected: 2
  },
  TEXTAREA: {
    value: 1,
    defaultValue: 2
  },
  VIDEO: {
    muted: 1,
    defaultMuted: 2
  },
  AUDIO: {
    muted: 1,
    defaultMuted: 2
  }
};
var ChildProperties = /* @__PURE__ */ new Set([
  "innerHTML",
  "textContent",
  "innerText",
  "children"
]);
var $$SLOT = /* @__PURE__ */ Symbol("slot");
var $$INDEX = /* @__PURE__ */ Symbol("index");
var DelegatedEvents = /* @__PURE__ */ new Set([
  "beforeinput",
  "click",
  "dblclick",
  "contextmenu",
  "focusin",
  "focusout",
  "input",
  "keydown",
  "keyup",
  "mousedown",
  "mousemove",
  "mouseout",
  "mouseover",
  "mouseup",
  "pointerdown",
  "pointermove",
  "pointerout",
  "pointerover",
  "pointerup",
  "touchend",
  "touchmove",
  "touchstart"
]);
var SVGElements = /* @__PURE__ */ new Set([
  "altGlyph",
  "altGlyphDef",
  "altGlyphItem",
  "animate",
  "animateColor",
  "animateMotion",
  "animateTransform",
  "circle",
  "clipPath",
  "color-profile",
  "cursor",
  "defs",
  "desc",
  "ellipse",
  "feBlend",
  "feColorMatrix",
  "feComponentTransfer",
  "feComposite",
  "feConvolveMatrix",
  "feDiffuseLighting",
  "feDisplacementMap",
  "feDistantLight",
  "feDropShadow",
  "feFlood",
  "feFuncA",
  "feFuncB",
  "feFuncG",
  "feFuncR",
  "feGaussianBlur",
  "feImage",
  "feMerge",
  "feMergeNode",
  "feMorphology",
  "feOffset",
  "fePointLight",
  "feSpecularLighting",
  "feSpotLight",
  "feTile",
  "feTurbulence",
  "filter",
  "font",
  "font-face",
  "font-face-format",
  "font-face-name",
  "font-face-src",
  "font-face-uri",
  "foreignObject",
  "g",
  "glyph",
  "glyphRef",
  "hkern",
  "image",
  "line",
  "linearGradient",
  "marker",
  "mask",
  "metadata",
  "missing-glyph",
  "mpath",
  "path",
  "pattern",
  "polygon",
  "polyline",
  "radialGradient",
  "rect",
  "set",
  "stop",
  "svg",
  "switch",
  "symbol",
  "text",
  "textPath",
  "tref",
  "tspan",
  "use",
  "view",
  "vkern"
]);
var MathMLElements = /* @__PURE__ */ new Set([
  "annotation",
  "annotation-xml",
  "maction",
  "math",
  "menclose",
  "merror",
  "mfenced",
  "mfrac",
  "mi",
  "mmultiscripts",
  "mn",
  "mo",
  "mover",
  "mpadded",
  "mphantom",
  "mprescripts",
  "mroot",
  "mrow",
  "ms",
  "mspace",
  "msqrt",
  "mstyle",
  "msub",
  "msubsup",
  "msup",
  "mtable",
  "mtd",
  "mtext",
  "mtr",
  "munder",
  "munderover",
  "semantics"
]);
var Namespaces = {
  svg: "http://www.w3.org/2000/svg",
  mathml: "http://www.w3.org/1998/Math/MathML",
  xlink: "http://www.w3.org/1999/xlink",
  xml: "http://www.w3.org/XML/1998/namespace"
};
var transparentOptions = {
  transparent: true,
  sync: true
};
var syncOptions = { sync: true };
function effect(fn, effectFn, options) {
  const nodeOptions = options ? {
    sync: true,
    ...options,
    transparent: !options.scope
  } : transparentOptions;
  createRenderEffect(fn, effectFn, nodeOptions);
}
function memo(fn) {
  return createMemo(() => fn(), syncOptions);
}
function reconcileArrays(parentNode, a, b, marker) {
  let bLength = b.length, aEnd = a.length, bEnd = bLength, aStart = 0, bStart = 0, stamped, after, index, anchor;
  while (aStart < aEnd && a[aStart] === b[bStart]) {
    aStart++;
    bStart++;
  }
  if (aStart === aEnd && bStart === bEnd)
    return;
  const mv = parentNode.moveBefore && parentNode.isConnected;
  const slot = marker || parentNode;
  const insert = (n, ref) => {
    mv && n.isConnected ? parentNode.moveBefore(n, ref) : parentNode.insertBefore(n, ref);
    if (marker || n[$$SLOT])
      n[$$SLOT] = slot;
  };
  if (!aEnd) {
    for (const n of b)
      insert(n, marker);
    return;
  }
  const isLive = (n) => n && n.parentNode === parentNode && (!(n = n[$$SLOT]) || n === slot);
  const ref = (k) => {
    while (k < bLength && !isLive(b[k]))
      k++;
    return b[k] || (after && after.parentNode !== parentNode ? marker || null : after);
  };
  after = isLive(anchor = a[aEnd - 1]) ? anchor.nextSibling : marker || null;
  while (aStart < aEnd || bStart < bEnd) {
    if (a[aStart] === b[bStart]) {
      aStart++;
      bStart++;
      continue;
    }
    while (aEnd > aStart && bEnd > bStart && a[aEnd - 1] === b[bEnd - 1]) {
      aEnd--;
      bEnd--;
    }
    if (aEnd === aStart) {
      anchor = ref(bEnd);
      while (bStart < bEnd)
        insert(b[bStart++], anchor);
    } else if (!isLive(anchor = a[aStart]))
      aStart++;
    else if (b[bStart] === a[aEnd - 1] && (anchor === b[bEnd - 1] || !stamped && anchor === b[bStart + 1] && a[aStart + 1] === b[bStart + 2]))
      do {
        insert(a[--aEnd], anchor);
        bStart++;
      } while (aStart < aEnd - 1 && bStart < bEnd && anchor === b[bEnd - 1] && b[bStart] === a[aEnd - 1]);
    else if (bStart < bEnd && anchor === b[bEnd - 1] && a[aStart + 1] !== b[bEnd - 2] && isLive(b[bStart]) && isLive(a[aEnd - 1])) {
      insert(anchor, ref(bEnd));
      aStart++;
      bEnd--;
    } else {
      if (!stamped) {
        stamped = 1;
        for (index = bStart;index < bEnd; )
          b[index][$$INDEX] = index++;
      }
      if ((index = anchor[$$INDEX]) >= 0 && b[index] === anchor) {
        if (bStart < index && index < bEnd) {
          let i = aStart, sequence = 1;
          while (++i < aEnd && i < bEnd && a[i] === b[index + sequence])
            sequence++;
          if (sequence > index - bStart)
            while (bStart < index)
              insert(b[bStart++], anchor);
          else {
            const newNode = b[bStart++];
            aStart++;
            mv ? insert(newNode, anchor) : parentNode.replaceChild(newNode, anchor);
            if (marker || newNode[$$SLOT])
              newNode[$$SLOT] = slot;
          }
        } else
          aStart++;
      } else {
        anchor.remove();
        aStart++;
      }
    }
  }
}
var EVENT_KEY = "_$$";
var $$EVENT_OWNER = "_$SOLID_EVENT_OWNER";
var $$EVENT_TUPLE = Symbol();
var hasOwn2 = Object.prototype.hasOwnProperty;
var INNER_OWNED = {};
var delegatedEvents = /* @__PURE__ */ new Set;
var delegatedContainers = /* @__PURE__ */ new Map;
function render(code, element, init, options = {}) {
  let disposer;
  registerDelegatedRoot(element);
  try {
    createRoot((dispose) => {
      disposer = dispose;
      if (options.onError)
        getOwner()[ROOT_ERROR_HOOK] = options.onError;
      const tree = code();
      if (element === document)
        effect(() => flatten(tree), () => {});
      else
        insert(element, () => tree, element.firstChild ? null : undefined, init, {
          ...options.insertOptions,
          schedule: true
        });
    }, { id: options.renderId });
    flush();
  } catch (err) {
    if (disposer)
      disposer();
    unregisterDelegatedRoot(element);
    throw err;
  }
  return () => {
    disposer();
    unregisterDelegatedRoot(element);
    element.textContent = "";
  };
}
var policy;
function setTrustedTypesPolicy(value) {
  policy = value;
}
function create(html, bypassGuard, flag) {
  const t = document.createElement("template");
  t.innerHTML = policy ? policy.createHTML(html) : html;
  const node = t.content.firstChild;
  return flag === 2 ? node.firstChild : node;
}
function template(html, flag) {
  let node;
  const fn = (bypassGuard) => (node || (node = create(html, bypassGuard, flag)), flag === 1 ? document.importNode(node, true) : node.cloneNode(true));
  return fn;
}
function delegateEvents(eventNames) {
  for (const name of eventNames)
    if (!delegatedEvents.has(name)) {
      delegatedEvents.add(name);
      delegatedContainers.forEach((state, container) => attachDelegatedEvent(name, container, state));
    }
}
function registerDelegatedRoot(root) {
  const state = registerDelegatedContainer(root, root);
  if (state)
    state.roots = (state.roots || 0) + 1;
}
function unregisterDelegatedRoot(root) {
  const state = delegatedContainers.get(root);
  if (state)
    state.roots > 1 ? state.roots-- : delete state.roots;
  unregisterDelegatedContainer(root, root);
}
function registerDelegatedContainer(container, owner = container) {
  if (!container || !owner)
    return;
  let state = delegatedContainers.get(container);
  if (!state)
    delegatedContainers.set(container, state = {
      owners: /* @__PURE__ */ new Map,
      handlers: /* @__PURE__ */ new Map
    });
  state.owners.set(owner, (state.owners.get(owner) || 0) + 1);
  delegatedEvents.forEach((name) => attachDelegatedEvent(name, container, state));
  return state;
}
function unregisterDelegatedContainer(container, owner = container) {
  const state = delegatedContainers.get(container);
  if (!state)
    return;
  const count = state.owners.get(owner);
  if (count > 1)
    state.owners.set(owner, count - 1);
  else
    state.owners.delete(owner);
  if (state.owners.size)
    return;
  state.handlers.forEach((handler, name) => container.removeEventListener(name, handler));
  delegatedContainers.delete(container);
}
function attachDelegatedEvent(name, container, state) {
  if (state.handlers.has(name))
    return;
  const handler = (e) => eventHandler(e, container, state);
  state.handlers.set(name, handler);
  container.addEventListener(name, handler);
}
var parentOf = (node) => node._$host || node.parentNode || node.host;
function findOwner(node, state) {
  let distance = 0;
  while (node) {
    if (state.owners.has(node))
      return {
        owner: node,
        distance
      };
    distance++;
    node = parentOf(node);
  }
}
function setAttribute(node, name, value) {
  if (isHydrating(node))
    return;
  const selectMultiple = name === "multiple" && node.localName === "select";
  if (value == null || value === false)
    node.removeAttribute(name);
  else {
    node.setAttribute(name, value === true ? "" : value);
    if (selectMultiple && !node._$multiple) {
      const options = node.options;
      for (let i = 0;i < options.length; i++)
        if (options[i].defaultSelected)
          options[i].selected = true;
    }
  }
  if (selectMultiple)
    node._$multiple = true;
}
function setAttributeNS(node, namespace, name, value) {
  if (isHydrating(node))
    return;
  if (value == null || value === false)
    node.removeAttributeNS(namespace, name.indexOf(":") > -1 ? name.split(":").pop() : name);
  else
    node.setAttributeNS(namespace, name, value === true ? "" : value);
}
function className(node, value, prev) {
  if (typeof value === "number")
    value = "" + value;
  if (typeof prev === "number")
    prev = "" + prev;
  if (isHydrating(node)) {
    node._$classes = value && typeof value === "object" ? classListToObject(value) : undefined;
    return;
  }
  if (value == null || value === false) {
    if (prev || node._$classes) {
      node.removeAttribute("class");
      node._$classes = undefined;
    }
    return;
  }
  if (typeof value === "string") {
    if (node._$classes)
      node._$classes = undefined;
    value !== prev && node.setAttribute("class", value);
    return;
  }
  let applied;
  if (typeof prev === "string") {
    applied = {};
    node.removeAttribute("class");
  } else
    applied = node._$classes || classListToObject(prev || {});
  value = classListToObject(value);
  const classKeys = Object.keys(value);
  const prevKeys = Object.keys(applied);
  let i, len;
  for (i = 0, len = prevKeys.length;i < len; i++) {
    const key = prevKeys[i];
    if (!key || key === "undefined" || value[key])
      continue;
    node.classList.remove(key);
  }
  for (i = 0, len = classKeys.length;i < len; i++) {
    const key = classKeys[i], classValue = !!value[key];
    if (!key || key === "undefined" || applied[key] === classValue || !classValue)
      continue;
    node.classList.add(key);
  }
  node._$classes = value;
}
function addEvent(node, name, handler, delegate) {
  if (delegate) {
    const key = EVENT_KEY + name;
    let data;
    if (Array.isArray(handler)) {
      data = handler[1];
      node[key] = handler[0];
    } else
      node[key] = handler;
    node[`${key}Data`] = data;
    return;
  }
  if (Array.isArray(handler)) {
    const handlerFn = handler[0];
    const listener = (e) => handlerFn.call(node, handler[1], e);
    listener[$$EVENT_TUPLE] = handler;
    node.addEventListener(name, listener);
    return listener;
  }
  node.addEventListener(name, handler, typeof handler !== "function" && handler);
  return handler;
}
function style(node, value, prev) {
  if (isHydrating(node))
    return;
  if (!value) {
    if (prev || node._$styles) {
      setAttribute(node, "style");
      node._$styles = undefined;
    }
    return;
  }
  const nodeStyle = node.style;
  if (typeof value === "string") {
    node._$styles = undefined;
    return nodeStyle.cssText = value;
  }
  if (typeof prev === "string") {
    nodeStyle.cssText = "";
    prev = undefined;
  }
  let applied = node._$styles;
  if (!applied)
    applied = node._$styles = prev ? { ...prev } : {};
  let v, s;
  for (s in applied)
    if (!hasOwn2.call(value, s) || value[s] == null) {
      nodeStyle.removeProperty(s);
      delete applied[s];
    }
  for (s in value) {
    if (!hasOwn2.call(value, s))
      continue;
    v = value[s];
    if (v != null && v !== applied[s]) {
      nodeStyle.setProperty(s, v);
      applied[s] = v;
    }
  }
}
function readShallow(value) {
  if (value === null || typeof value !== "object")
    return value;
  if (Array.isArray(value))
    return value.map(readShallow);
  if (value[$PROXY] !== value)
    return value;
  const keys = Reflect.ownKeys(value);
  const out = {};
  for (let i = 0;i < keys.length; i++) {
    const k = keys[i];
    if (typeof k === "string")
      out[k] = value[k];
  }
  return out;
}
function spread(node, props, skipChildren, skip, name, loc) {
  const prevProps = {};
  let held = 0;
  const apply = (newProps) => {
    const r = newProps.ref;
    if (r !== prevProps.ref && (typeof r === "function" || Array.isArray(r)))
      ref(() => r, node);
    spreadHeld = held;
    assign(node, newProps, true, prevProps, true);
    spreadHeld = 0;
  };
  const read = (fn) => () => {
    const p = fn();
    held = heldRead();
    return p;
  };
  if (Array.isArray(props)) {
    effect(read(() => collectSources({}, props, undefined, skip)), apply);
    if (!skipChildren && !(skip !== undefined && skip("children")))
      insert(node, () => {
        for (let i = props.length - 1;i >= 0; i--) {
          const s = resolveSource(props[i]);
          if (s && entryHas(s, "children"))
            return entryGet(s, "children");
        }
      });
    return prevProps;
  }
  const collect = () => {
    const source = resolveSource(props);
    const newProps = {};
    const table = resolvedTable(source);
    if (table !== undefined)
      return collectTable(newProps, table, skip);
    if (source) {
      const view = viewOf(source);
      if (view instanceof OmitView)
        collectProps(newProps, view, 1, skip);
      else if (view !== undefined)
        collectSources(newProps, view.sources, view.kinds, skip);
      else
        collectProps(newProps, source, $PROXY in source ? 2 : 0, skip);
    }
    return newProps;
  };
  effect(read(collect), apply);
  if (!skipChildren && !(skip !== undefined && skip("children"))) {
    if (typeof props !== "function" && props != null && hasStaticKeys(props)) {
      const desc = Object.getOwnPropertyDescriptor(props, "children");
      if (desc !== undefined) {
        if (desc.get === undefined)
          insert(node, desc.value);
        else
          insert(node, () => props.children);
      }
    } else
      insert(node, () => {
        const source = resolveSource(props);
        return source && entryHas(source, "children") ? entryGet(source, "children") : undefined;
      });
  }
  return prevProps;
}
function collectTable(out, table, skip) {
  for (const [prop, leaf] of table) {
    if (typeof prop !== "string" || prop === "children")
      continue;
    if (skip !== undefined && skip(prop))
      continue;
    const v = leaf[prop];
    out[prop] = prop === "style" || prop === "class" ? readShallow(v) : v;
  }
  return out;
}
function resolveSource(s) {
  return typeof s === "function" ? s() : s;
}
function entryHas(s, key) {
  const view = viewOf(s);
  return view instanceof OmitView ? sourceHas(view, 1, key) : (key in s);
}
function entryGet(s, key) {
  const view = viewOf(s);
  return view instanceof OmitView ? sourceGet(view, 1, key) : s[key];
}
function collectSources(out, sources, kinds, skip) {
  const resolved = [];
  const resolvedKinds = [];
  for (let i = 0;i < sources.length; i++)
    pushEntry(resolved, resolvedKinds, sources[i], kinds !== undefined ? kinds[i] : 3);
  for (let i = 0;i < resolved.length; i++)
    collectProps(out, resolved[i], resolvedKinds[i], skip, resolved, resolvedKinds, i + 1);
  return out;
}
function pushEntry(resolved, kinds, s, kind) {
  if (kind !== 3) {
    resolved.push(s);
    kinds.push(kind);
    return;
  }
  s = resolveSource(s);
  if (!s)
    return;
  const view = viewOf(s);
  if (view instanceof OmitView) {
    resolved.push(view);
    kinds.push(1);
  } else if (view !== undefined) {
    const { sources: f, kinds: k } = view;
    for (let j = 0;j < f.length; j++)
      pushEntry(resolved, kinds, f[j], k[j]);
  } else {
    resolved.push(s);
    kinds.push($PROXY in s ? 2 : 0);
  }
}
function collectProps(out, s, kind, skip, later, laterKinds, from) {
  const keys = sourceKeys(s, kind);
  outer:
    for (let i = 0;i < keys.length; i++) {
      const prop = keys[i];
      if (typeof prop !== "string" || prop === "children")
        continue;
      if (skip !== undefined && skip(prop))
        continue;
      if (later !== undefined) {
        for (let j = from;j < later.length; j++)
          if (sourceHas(later[j], laterKinds[j], prop))
            continue outer;
      }
      const v = sourceGet(s, kind, prop);
      out[prop] = prop === "style" || prop === "class" ? readShallow(v) : v;
    }
}
function applyRef(r, element) {
  Array.isArray(r) ? r.flat(Infinity).forEach((f) => f && f(element)) : r(element);
}
function ref(fn, element) {
  const resolved = untrack(fn);
  runRefCallback(() => applyRef(resolved, element));
}
var SCOPE_OPTIONS = { scope: true };
var selectInsert = null;
function insert(parent, accessor, marker, current, options) {
  const multi = marker !== undefined;
  if (multi && !current)
    current = [];
  if (typeof accessor !== "function") {
    accessor = normalize(accessor, current, multi, true);
    if (typeof accessor !== "function") {
      insertExpression(parent, accessor, current, marker);
      return;
    }
  }
  if (multi && current.length === 0) {
    const placeholder = document.createTextNode("");
    parent.insertBefore(placeholder, marker);
    current = [placeholder];
  }
  let ran = false;
  effect(() => {
    const value = normalize(accessor(), current, multi, true);
    const again = ran;
    ran = true;
    if (typeof value !== "function")
      return value;
    effect(() => normalize(value, current, multi), (inner) => {
      current = insertExpression(parent, inner, current, marker);
    }, again && !(options && options.schedule) ? {
      ...options,
      schedule: true
    } : options);
    return INNER_OWNED;
  }, (value) => {
    if (value === INNER_OWNED)
      return;
    current = insertExpression(parent, value, current, marker);
  }, accessor.$s ? options ? {
    ...options,
    scope: true
  } : SCOPE_OPTIONS : options);
}
function assign(node, props, skipChildren, prevProps = {}, skipRef = false) {
  const nodeName = node.nodeName;
  props || (props = {});
  for (const prop in prevProps)
    if (!(prop in props)) {
      if (prop === "children")
        continue;
      prevProps[prop] = assignProp(node, prop, null, prevProps[prop], skipRef, nodeName);
    }
  for (const prop in props) {
    if (prop === "children") {
      if (!skipChildren)
        insertExpression(node, normalize(props.children, undefined, false));
      continue;
    }
    prevProps[prop] = assignProp(node, prop, props[prop], prevProps[prop], skipRef, nodeName);
  }
}
function getNextElement(template) {
  let key = sharedConfig.hydrating && getHydrationKey(), node = isHydrating() && sharedConfig.registry.get(key);
  if (!node) {
    if (!template)
      throw new Error(`Hydration Mismatch. Unable to find DOM nodes for hydration key: ${key}`);
    return template(true);
  }
  if (sharedConfig.completed)
    sharedConfig.completed.add(node);
  sharedConfig.registry.delete(key);
  return node;
}
function runHydrationEvents() {
  if (sharedConfig.events && !sharedConfig.events.queued) {
    queueMicrotask(() => {
      const { completed, events } = sharedConfig;
      if (!events)
        return;
      events.queued = false;
      while (events.length) {
        const [el, e] = events[0];
        if (!completed.has(el))
          return;
        events.shift();
        let matchContainer, matchState, matchDistance, matches;
        for (const [container, state] of delegatedContainers) {
          if (!state.handlers.has(e.type))
            continue;
          const entry = findOwner(e.target, state);
          if (!entry)
            continue;
          if (matchContainer) {
            if (!matches)
              matches = [{
                container: matchContainer,
                state: matchState,
                distance: matchDistance
              }];
            matches.push({
              container,
              state,
              distance: entry.distance
            });
          } else {
            matchContainer = container;
            matchState = state;
            matchDistance = entry.distance;
          }
        }
        if (matches) {
          matches.sort((a, b) => a.distance - b.distance);
          for (let i = 0;i < matches.length; i++)
            eventHandler(e, matches[i].container, matches[i].state);
        } else if (matchContainer)
          eventHandler(e, matchContainer, matchState);
        flush();
      }
      if (sharedConfig.done) {
        sharedConfig.events = _$HY.events = null;
        sharedConfig.completed = _$HY.completed = null;
      }
    });
    sharedConfig.events.queued = true;
  }
}
function isHydrating(node) {
  if (!sharedConfig.hydrating)
    return false;
  if (sharedConfig.isClaiming && !sharedConfig.isClaiming())
    return false;
  if (!node || node.isConnected)
    return true;
  return serverComponentClaims !== null && serverComponentClaims.claimed(node);
}
var serverComponentClaims = null;
function classListToObject(classList) {
  if (Array.isArray(classList)) {
    const result = {};
    flattenClassList(classList, result);
    classList = result;
  }
  if (classList && typeof classList === "object") {
    const result = {}, keys = Object.keys(classList);
    for (let i = 0, len = keys.length;i < len; i++) {
      const key = keys[i];
      if (!classList[key])
        continue;
      const classNames = key.trim().split(/\s+/);
      for (let j = 0, nameLen = classNames.length;j < nameLen; j++)
        classNames[j] && (result[classNames[j]] = true);
    }
    return result;
  }
  return classList;
}
function flattenClassList(list, result) {
  for (let i = 0, len = list.length;i < len; i++) {
    const item = list[i];
    if (Array.isArray(item))
      flattenClassList(item, result);
    else if (typeof item === "object" && item != null)
      Object.assign(result, item);
    else if (typeof item !== "boolean" && (item || item === 0))
      result[item] = true;
  }
}
var spreadHeld = 0;
function assignProp(node, prop, value, prev, skipRef, nodeName) {
  if (prop === "style")
    return style(node, value, prev), value;
  if (prop === "class")
    return className(node, value, prev), value;
  if (value === prev && (spreadHeld || DOMWithState[nodeName]?.[prop] !== 1))
    return prev;
  if (prop === "ref") {
    if (!skipRef && value)
      ref(() => value, node);
    return value;
  }
  let c;
  const hasNamespace = prop.indexOf(":") > -1;
  if (!hasNamespace && prop.startsWith("on") && (c = prop.charCodeAt(2)) > 64 && c < 91) {
    const name = prop.slice(2).toLowerCase();
    const delegate = DelegatedEvents.has(name);
    if (!delegate && prev) {
      if (Array.isArray(value) && typeof prev === "function" && prev[$$EVENT_TUPLE] === value)
        return prev;
      node.removeEventListener(name, prev, typeof prev !== "function" && prev);
    }
    if (delegate || value) {
      const attached = addEvent(node, name, value, delegate);
      delegate && delegateEvents([name]);
      if (!delegate)
        return attached;
    }
  } else if (hasNamespace && prop.slice(0, 5) === "prop:" || ChildProperties.has(prop) || DOMWithState[nodeName]?.[prop]) {
    if (hasNamespace)
      prop = prop.slice(5);
    else if (isHydrating(node))
      return value;
    if (prop === "value" && nodeName === "SELECT")
      writeSelectValue(node, value);
    else if ((prop === "value" || prop === "defaultValue") && (nodeName === "INPUT" || nodeName === "TEXTAREA")) {
      if (value == null && /^(checkbox|radio)$/.test(node.type))
        node.removeAttribute("value");
      else
        node[prop] = value ?? "";
    } else
      node[prop] = value;
  } else {
    const ns = hasNamespace && Namespaces[prop.split(":")[0]];
    if (ns)
      setAttributeNS(node, ns, prop, value);
    else
      setAttribute(node, prop, value);
  }
  return value;
}
function eventHandler(e, container, state) {
  const prev = e[$$EVENT_OWNER];
  let resumeNode;
  if (prev) {
    if (prev === true || prev === container || !container.contains(prev))
      return;
    resumeNode = prev;
  }
  const owner = state.owners.size === 1 && state.owners.has(container) ? container : findOwner(e.target, state)?.owner;
  if (!owner)
    return;
  if (owner === resumeNode)
    return;
  e[$$EVENT_OWNER] = owner;
  let node = resumeNode || e.target;
  const key = EVENT_KEY + e.type;
  const define = (name, value) => Object.defineProperty(e, name, {
    configurable: true,
    value
  });
  const handleNode = () => {
    const handler = node[key];
    if (handler && !node.disabled) {
      define("currentTarget", node);
      const data = node[`${key}Data`];
      data !== undefined ? handler.call(node, data, e) : typeof handler === "function" ? handler.call(node, e) : handler.handleEvent(e);
      if (e.cancelBubble)
        return;
    }
    node.host && typeof node.host !== "string" && !node.host._$host && node.contains(e.target) && define("target", node.host);
    return true;
  };
  const atOwner = () => node === owner || node.parentNode === owner;
  const walkUpTree = () => {
    while (node && handleNode() && !atOwner())
      node = parentOf(node);
  };
  if (resumeNode) {
    if (resumeNode === e.target)
      node = parentOf(resumeNode);
    if (node && node !== owner)
      walkUpTree();
  } else if (e.composedPath) {
    const path = e.composedPath();
    if (path.length) {
      define("target", path[0]);
      for (let i = 0;i < path.length; i++) {
        node = path[i];
        if (!handleNode())
          break;
        if (node._$host) {
          node = node._$host;
          walkUpTree();
          break;
        }
        if (atOwner())
          break;
      }
    } else
      walkUpTree();
  } else
    walkUpTree();
  delete e.target;
  delete e.currentTarget;
}
function insertExpression(parent, value, current, marker) {
  if (value === current)
    return value;
  const t = typeof value;
  if (t === "string" || t === "number") {
    const tc = typeof current;
    if (tc === "string" || tc === "number")
      parent.firstChild.data = value;
    else if (ownsAllChildren(parent, current))
      parent.textContent = value;
    else {
      removeOwnedChildren(parent, current);
      parent.insertBefore(document.createTextNode(value), parent.firstChild);
    }
  } else if (value === undefined)
    cleanChildren(parent, current, marker);
  else if (value.nodeType) {
    if (Array.isArray(current))
      cleanChildren(parent, current, marker ?? null, value);
    else if (current != null && current.nodeType)
      current.parentNode === parent ? parent.replaceChild(value, current) : parent.appendChild(value);
    else if (current != null && parent.firstChild)
      parent.replaceChild(value, parent.firstChild);
    else
      parent.appendChild(value);
    if (marker || value[$$SLOT])
      value[$$SLOT] = marker || parent;
  } else if (Array.isArray(value)) {
    const currentArray = Array.isArray(current);
    for (let i = 0, len = value.length;i < len; i++) {
      const item = value[i], t = typeof item;
      if (t === "string" || t === "number") {
        const prev = currentArray ? current[i] : undefined;
        if (prev && prev.nodeType === 3) {
          const last = prev._$d;
          if (last !== item && (last !== undefined || prev.data !== "" + item))
            prev.data = prev._$d = item;
          value[i] = prev;
        } else
          value[i] = document.createTextNode(item);
      }
    }
    if (value.length === 0)
      cleanChildren(parent, current, marker);
    else if (currentArray)
      reconcileArrays(parent, current, value, marker);
    else {
      if (current != null)
        cleanChildren(parent, current);
      reconcileArrays(parent, [], value);
    }
  }
  selectInsert && selectInsert(parent);
  return value;
}
function selectChange(e) {
  (e = e.currentTarget || e)._$v = null;
  e.removeEventListener("change", selectChange, true);
}
function writeSelectValue(node, value) {
  const had = node._$v && node._$v.map;
  if (value != null && value.map)
    had || node.addEventListener("change", selectChange, true);
  else
    had && node.removeEventListener("change", selectChange, true);
  if (value == null) {
    node._$v = null;
    return queueMicrotask(() => node.value = value) || (node.value = value);
  }
  node._$v = value;
  (selectInsert ||= applySelectValue)(node);
  queueMicrotask(() => selectInsert(node));
}
function applySelectValue(p) {
  p && p._$v == null && (p = p.parentNode);
  const v = p && p._$v;
  if (v == null)
    return;
  if (v.map) {
    const o = [...p.options];
    for (let i = 0;i < o.length; i++)
      o[i].selected = v.some((x) => x == o[i].value);
    v.every((x) => o.some((el) => el.value == x)) && selectChange(p);
  } else
    p.value = v, p.selectedIndex > -1 && p.value == v && (p._$v = null);
}
function normalize(value, current, multi, doNotUnwrap) {
  value = flatten(value, {
    skipNonRendered: true,
    doNotUnwrap
  });
  if (doNotUnwrap && typeof value === "function")
    return value;
  if (multi && !Array.isArray(value))
    value = [value != null ? value : ""];
  return value;
}
function ownsAllChildren(parent, current) {
  if (current == null)
    return true;
  if (Array.isArray(current))
    return current.length ? parent.firstChild === current[0] && parent.lastChild === current[current.length - 1] : parent.firstChild === null;
  if (current === "")
    return parent.firstChild === null;
  if (current.nodeType)
    return parent.firstChild === current && parent.lastChild === current;
  const first = parent.firstChild;
  return first !== null && first.nodeType === 3 && parent.lastChild === first;
}
function removeOwnedChildren(parent, current) {
  if (Array.isArray(current))
    for (let i = 0;i < current.length; i++) {
      const el = current[i];
      if (el.parentNode === parent)
        el.remove();
    }
  else if (current.nodeType) {
    if (current.parentNode === parent)
      current.remove();
  } else {
    const first = parent.firstChild;
    if (first && first.nodeType === 3)
      first.remove();
  }
}
function cleanChildren(parent, current, marker, replacement) {
  if (marker === undefined) {
    if (ownsAllChildren(parent, current))
      return parent.textContent = "";
    return removeOwnedChildren(parent, current);
  }
  if (current.length) {
    let inserted = false;
    for (let i = current.length - 1;i >= 0; i--) {
      const el = current[i];
      if (replacement !== el) {
        const tag = el[$$SLOT];
        const owns = el.parentNode === parent && (!tag || tag === (marker || parent));
        if (replacement && !inserted && !i)
          owns ? parent.replaceChild(replacement, el) : parent.insertBefore(replacement, marker);
        else if (owns)
          el.remove();
      } else
        inserted = true;
    }
  } else if (replacement)
    parent.insertBefore(replacement, marker);
  if (replacement && (marker || replacement[$$SLOT]))
    replacement[$$SLOT] = marker || parent;
}
function getHydrationKey() {
  return sharedConfig.getNextContextId();
}
function dynamic(source, options) {
  return dynamicCore(source, options, staticElement);
}
function staticElement(tag, props) {
  const hydrating = sharedConfig.hydrating;
  const create = () => createElement(tag, untrack(() => props.is), untrack(() => props.xmlns));
  const el = hydrating ? getNextElement(create) : create();
  spread(el, props);
  if (hydrating)
    runHydrationEvents();
  return el;
}
function createElement(tagName, is = undefined, xmlns = undefined) {
  return xmlns ? document.createElementNS(xmlns, tagName, { is }) : SVGElements.has(tagName) ? document.createElementNS(Namespaces.svg, tagName) : MathMLElements.has(tagName) ? document.createElementNS(Namespaces.mathml, tagName) : document.createElement(tagName, { is });
}
var DevtoolsOnCloseContext = createContext(undefined);
var useDevtoolsOnClose = () => {
  const context = useContext(DevtoolsOnCloseContext);
  if (!context)
    throw new Error("useDevtoolsOnClose must be used within a TanStackRouterDevtools component");
  return context;
};

export { rootRouteId, last, functionalUpdate, hasOwn, hasKeys, createNull, nullReplaceEqualDeep, replaceEqualDeep, deepEqual, isModuleNotFoundError, isPromise, findLast, DEFAULT_PROTOCOL_ALLOWLIST, getUrlScheme, protocolRelativePrefixRegex, isDangerousProtocol, decodePath, encodePathLikeUrl, cleanPath, trimPathLeft, trimPathRight, trimPath, removeTrailingSlash, resolvePath, compileDecodeCharMap, getRouteSegments, hasMissingPathParams, interpolatePath, isServer, untrack, onCleanup, onSettled, merge, createMemo, createSignal, createEffect, createComponent, lazy, createUniqueId, For, Show, Switch, Match, Loading, effect, memo, render, setTrustedTypesPolicy, template, delegateEvents, setAttribute, className, addEvent, readShallow, spread, applyRef, insert, dynamic, DevtoolsOnCloseContext, useDevtoolsOnClose };
