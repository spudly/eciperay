import {Col} from '@spudly/ui/widgets/layout/Col';
import {Text} from '@spudly/ui/widgets/data/Text';
import type {Meta, StoryObj} from '@storybook/react-vite';

import {BoundedList} from './BoundedList.js';

/**
 * Stories for BoundedList (#1018): copied with the module from
 * the design-system page source (src/pages/shared) and adapted
 * to host conventions - the DS StoryFrame phone wrapper becomes
 * a fixed-size Col, the frame that supplies the fixed height
 * the list bounds to, exactly as the fixed page shells bound
 * it in the app.
 */
const meta: Meta<typeof BoundedList> = {
  title: 'Pages/BoundedList',
  component: BoundedList,
};

export default meta;
type Story = StoryObj<typeof BoundedList>;

const ROWS = ['Tuscan Chicken', 'Fudgy Brownies', 'Wood-Fired Pizza', 'Garden Salad'] as const;

export const Default: Story = {
  render: () => (
    <Col width={430} height={844}>
      <BoundedList data={ROWS} keyExtractor={(item) => item} renderItem={({item}) => <Text>{item}</Text>} />
    </Col>
  ),
};

export const PageInsetMediumSeparator: Story = {
  render: () => (
    <Col width={430} height={844}>
      <BoundedList
        data={ROWS}
        keyExtractor={(item) => item}
        renderItem={({item}) => <Text>{item}</Text>}
        separator="md"
        contentInset="page"
      />
    </Col>
  ),
};

export const Empty: Story = {
  render: () => (
    <Col width={430} height={844}>
      <BoundedList
        data={[] as readonly string[]}
        keyExtractor={(item) => item}
        renderItem={({item}) => <Text>{item}</Text>}
        ListEmptyComponent={<Text>No rows yet</Text>}
      />
    </Col>
  ),
};
