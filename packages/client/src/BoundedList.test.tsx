import {FlatList, View} from 'react-native';

import {BoundedList} from './BoundedList.js';

/**
 * Contract tests for BoundedList (#1018, DS #1137 migration):
 * adapted from the DS contract test to host jest beside the
 * copied module, per the #1016 precedent. BoundedList is
 * called directly and the FlatList element it returns is
 * inspected — style, separator, and forwarded props. The
 * separator components are internal, so their rendered
 * heights are read by calling the separator the list carries.
 */
type ListElement = {
  type: unknown;
  props: {
    style?: unknown;
    data?: unknown;
    keyExtractor?: unknown;
    renderItem?: unknown;
    ItemSeparatorComponent?: ((props: Record<string, unknown>) => ListElement) | undefined;
    contentContainerStyle?: unknown;
  } & Record<string, unknown>;
};

const DATA = [{id: 'a'}, {id: 'b'}];
const keyExtractor = (item: {id: string}) => item.id;
const renderItem = () => null;
const header = () => null;
const noop = () => {
  /* noop */
};

// The contract is the element BoundedList returns, so the
// component is invoked as a plain function here (rendering
// would hand the element to react-native's FlatList, which
// never lays out in jsdom — the RecipesPageNative precedent).
const boundedListFn = BoundedList as unknown as (
  props: Record<string, unknown>,
) => ListElement;
const callList = (props: Record<string, unknown>): ListElement =>
  boundedListFn({data: DATA, keyExtractor, renderItem, ...props});

describe('BoundedList', () => {
  test('the FlatList is height-bounded with flex: 1, exactly (#188)', () => {
    const tree = callList({});
    expect(tree.type).toBe(FlatList);
    expect(tree.props.style).toEqual({flex: 1});
  });

  test("row separation is the spacing scale's step 2 by default, step 3 for md, none for none", () => {
    const tree = callList({});
    const Separator = tree.props.ItemSeparatorComponent;
    if (!Separator) throw new Error('the default separator must be a component');
    const separatorFn = Separator;
    const separatorEl = separatorFn({});
    expect(separatorEl.type).toBe(View);
    expect(separatorEl.props.style).toEqual({height: 8});
    const md = callList({separator: 'md'});
    const MdSeparator = md.props.ItemSeparatorComponent;
    if (!MdSeparator) throw new Error('the md separator must be a component');
    const mdSeparatorFn = MdSeparator;
    expect(mdSeparatorFn({}).props.style).toEqual({height: 12});
    const none = callList({separator: 'none'});
    expect(none.props.ItemSeparatorComponent).toBeUndefined();
  });

  test('the API mirrors the FlatList props the pages use — data, keyExtractor, renderItem', () => {
    const tree = callList({});
    expect(tree.props.data).toBe(DATA);
    expect(tree.props.keyExtractor).toBe(keyExtractor);
    expect(tree.props.renderItem).toBe(renderItem);
  });

  test('the catalog slots and handlers are passed through only when given', () => {
    const bare = callList({});
    for (const prop of [
      'ListHeaderComponent',
      'ListEmptyComponent',
      'ListFooterComponent',
      'onEndReached',
      'onEndReachedThreshold',
      'onScroll',
      'onLayout',
      'onContentSizeChange',
      'keyboardShouldPersistTaps',
      'contentContainerStyle',
    ]) {
      expect(prop in bare.props).toBe(false);
    }
    const full = callList({
      ListHeaderComponent: header,
      ListEmptyComponent: header,
      ListFooterComponent: header,
      onEndReached: noop,
      onEndReachedThreshold: 0.5,
      onScroll: noop,
      onLayout: noop,
      onContentSizeChange: noop,
      keyboardShouldPersistTaps: 'handled',
      contentInset: 'page',
    });
    expect(full.props['ListHeaderComponent']).toBe(header);
    expect(full.props['ListEmptyComponent']).toBe(header);
    expect(full.props['ListFooterComponent']).toBe(header);
    expect(full.props['onEndReached']).toBe(noop);
    expect(full.props['onEndReachedThreshold']).toBe(0.5);
    expect(full.props['onScroll']).toBe(noop);
    expect(full.props['onLayout']).toBe(noop);
    expect(full.props['onContentSizeChange']).toBe(noop);
    expect(full.props['keyboardShouldPersistTaps']).toBe('handled');
    expect(full.props.contentContainerStyle).toEqual({
      paddingHorizontal: 16,
      paddingBottom: 32,
    });
  });
});
