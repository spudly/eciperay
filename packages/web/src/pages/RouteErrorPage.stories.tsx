import type {Meta, StoryObj} from '@storybook/react-vite';
import {createMemoryRouter, RouterProvider} from 'react-router-dom';

import {RouteErrorPage} from './RouteErrorPage.js';

/**
 * Stories for RouteErrorPage (#1128 tranche 8 backfill): the
 * root route's error element reads the route error and renders
 * the not-found treatment for a 404 response. The story mounts
 * it as a data router's error element over a loader that throws
 * a 404 response, so the settled story is the not-found view;
 * the generic error treatment stays covered by the page's
 * tests.
 */
const meta: Meta<typeof RouteErrorPage> = {
  title: 'Hosts/Web/Pages/RouteErrorPage',
  component: RouteErrorPage,
};

export default meta;
type Story = StoryObj<typeof RouteErrorPage>;

export const NotFound: Story = {
  render: () => {
    const router = createMemoryRouter(
      [
        {
          path: '/',
          element: <RouteErrorPage />,
          errorElement: <RouteErrorPage />,
          loader: () => {
            throw new Response('Not Found', {status: 404});
          },
        },
      ],
      {initialEntries: ['/']},
    );
    return <RouterProvider router={router} />;
  },
};
