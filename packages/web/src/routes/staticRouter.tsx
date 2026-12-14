import type {ReactElement} from 'react';
import {
  createStaticHandler,
  createStaticRouter,
  StaticRouterProvider,
  type StaticHandlerContext,
} from 'react-router-dom';

import {routes} from './router.js';

/**
 * The static (server) side of the route tree (#984 tranche T1): the
 * same `routes` the browser router renders, exposed through React
 * Router's static handler so a server entry can match a request,
 * render the matched route inside the shared provider stack
 * (components/AppProviders.tsx), and let the client hydrate it.
 * Nothing serves this yet — it is the foundation the later #984
 * tranches attach routes to.
 */
export const staticHandler = createStaticHandler(routes);

export const createAppStaticRouter = (
  context: StaticHandlerContext,
): ReturnType<typeof createStaticRouter> =>
  createStaticRouter(routes, context);

export const StaticAppRouter = ({
  context,
}: {
  context: StaticHandlerContext;
}): ReactElement => (
  <StaticRouterProvider
    router={createAppStaticRouter(context)}
    context={context}
  />
);
