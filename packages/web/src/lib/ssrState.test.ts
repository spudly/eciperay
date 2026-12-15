import {dehydrate, QueryClient} from '@tanstack/react-query';

import {parseSsrState, serializeSsrState, type SsrState} from './ssrState.js';

describe('SSR state serialization', () => {
  test('round-trips the session and the dehydrated cache', () => {
    const state: SsrState = {
      assets: {scripts: [], styles: []},
      session: null,
      dehydratedState: {mutations: [], queries: []},
    };

    expect(parseSsrState(serializeSsrState(state))).toEqual(state);
  });

  test('escapes `<` so recipe content cannot break out of the state script', () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(['recipe'], {title: 'Evil </script> soup'});
    const state: SsrState = {
      assets: {scripts: [], styles: []},
      session: null,
      dehydratedState: dehydrate(queryClient),
    };

    const serialized = serializeSsrState(state);

    expect(serialized).not.toContain('</script>');
    expect(parseSsrState(serialized)).toEqual(state);
  });
});
