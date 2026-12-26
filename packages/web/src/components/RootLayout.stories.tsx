import type {Meta, StoryObj} from '@storybook/react-vite';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {Text} from '@spudly/ui/widgets/data/Text';

import {RootLayout} from './RootLayout.js';

/**
 * Stories for RootLayout (#1128 tranche 3 backfill): the root
 * layout above every route renders only the router Outlet — the
 * banners and feedback bubble moved into the DS shell (#665,
 * #891) — so the story shows the matched route's content passing
 * through unchanged.
 */
const meta: Meta<typeof RootLayout> = {
  title: 'Hosts/Web/RootLayout',
  component: RootLayout,
};

export default meta;
type Story = StoryObj<typeof RootLayout>;

export const RouteContent: Story = {
  render: () => (
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route element={<RootLayout />}>
          <Route
            index
            element={<Text>Route content inside the root layout</Text>}
          />
        </Route>
      </Routes>
    </MemoryRouter>
  ),
};
