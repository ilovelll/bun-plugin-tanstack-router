import {
  __toESM,
  require_react,
  useRouter
} from "./chunk-fdw3wqjw.js";

// node_modules/@tanstack/react-router/dist/esm/useBlocker.js
var React = __toESM(require_react(), 1);
"use client";
function _resolveBlockerOpts(opts, condition) {
  if (opts === undefined)
    return {
      shouldBlockFn: () => true,
      withResolver: false
    };
  if ("shouldBlockFn" in opts)
    return opts;
  if (typeof opts === "function") {
    const shouldBlock = Boolean(condition ?? true);
    const _customBlockerFn = async () => {
      if (shouldBlock)
        return await opts();
      return false;
    };
    return {
      shouldBlockFn: _customBlockerFn,
      enableBeforeUnload: shouldBlock,
      withResolver: false
    };
  }
  const shouldBlock = Boolean(opts.condition ?? true);
  const fn = opts.blockerFn;
  const _customBlockerFn = async () => {
    if (shouldBlock && fn !== undefined)
      return await fn();
    return shouldBlock;
  };
  return {
    shouldBlockFn: _customBlockerFn,
    enableBeforeUnload: shouldBlock,
    withResolver: fn === undefined
  };
}
function useBlocker(opts, condition) {
  const { shouldBlockFn, enableBeforeUnload = true, disabled = false, withResolver = false } = _resolveBlockerOpts(opts, condition);
  const router = useRouter();
  const { history } = router;
  const [resolver, setResolver] = React.useState({
    status: "idle",
    current: undefined,
    next: undefined,
    action: undefined,
    proceed: undefined,
    reset: undefined
  });
  React.useEffect(() => {
    const blockerFnComposed = async (blockerFnArgs) => {
      function getLocation(location) {
        const parsedLocation = router.parseLocation(location);
        const [, rawParams, foundRoute] = router.getMatchedRoutes(parsedLocation.pathname);
        if (foundRoute === undefined)
          return {
            routeId: "__notFound__",
            fullPath: parsedLocation.pathname,
            pathname: parsedLocation.pathname,
            params: rawParams,
            search: router.options.parseSearch(location.search)
          };
        return {
          routeId: foundRoute.id,
          fullPath: foundRoute.fullPath,
          pathname: parsedLocation.pathname,
          params: rawParams,
          search: router.options.parseSearch(location.search)
        };
      }
      const current = getLocation(blockerFnArgs.currentLocation);
      const next = getLocation(blockerFnArgs.nextLocation);
      if (current.routeId === "__notFound__" && next.routeId !== "__notFound__")
        return false;
      const shouldBlock = await shouldBlockFn({
        action: blockerFnArgs.action,
        current,
        next
      });
      if (!withResolver)
        return shouldBlock;
      if (!shouldBlock)
        return false;
      const canNavigateAsync = await new Promise((resolve) => {
        setResolver({
          status: "blocked",
          current,
          next,
          action: blockerFnArgs.action,
          proceed: () => resolve(false),
          reset: () => resolve(true)
        });
      });
      setResolver({
        status: "idle",
        current: undefined,
        next: undefined,
        action: undefined,
        proceed: undefined,
        reset: undefined
      });
      return canNavigateAsync;
    };
    return disabled ? undefined : history.block({
      blockerFn: blockerFnComposed,
      enableBeforeUnload
    });
  }, [
    shouldBlockFn,
    enableBeforeUnload,
    disabled,
    withResolver,
    history,
    router
  ]);
  return resolver;
}

export { useBlocker };
