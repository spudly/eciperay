// Stories-coverage ratchet (#1128): every React component module needs a
// colocated Storybook story; today's gaps are allowlisted and the list
// only shrinks.
const loadModule = () => import('./checkStoriesInventory.ts');

const COMPONENT =
  'export const Widget = () => <View><Text>Hi</Text></View>;\n';

describe('stories inventory (#1128)', () => {
  it('detects JSX while ignoring TypeScript generics', async () => {
    const mod = await loadModule();
    expect(mod.rendersJsx('<div>at the start</div>')).toBe(true);
    expect(mod.rendersJsx('return (<YStack />);')).toBe(true);
    expect(mod.rendersJsx('const f = <>fragment</>;')).toBe(true);
    expect(mod.rendersJsx('const f = x ? <></> : null;')).toBe(true);
    expect(
      mod.rendersJsx(
        'const s = new Set<string>();\ntype X = Array<Widget>;\nif (a < b) {}',
      ),
    ).toBe(false);
    expect(
      mod.rendersJsx('type X = Array<Widget>;\nexport const W = () => <Widget />;'),
    ).toBe(true);
    expect(mod.rendersJsx('no markup at all')).toBe(false);
  });

  it('detects local value exports, not re-exports or types', async () => {
    const mod = await loadModule();
    expect(mod.exportsValue('export const A = 1;')).toBe(true);
    expect(mod.exportsValue('export async function load() {}')).toBe(true);
    expect(mod.exportsValue('export default function Page() {}')).toBe(true);
    expect(mod.exportsValue('const A = 1;\nexport {A};')).toBe(true);
    expect(mod.exportsValue("export {A} from './a.js';")).toBe(false);
    expect(mod.exportsValue('export type A = {x: number};')).toBe(false);
  });

  it('scopes paths to the component roots and out of test/story dirs', async () => {
    const mod = await loadModule();
    expect(mod.isScopedPath('packages/client/src/Widget.tsx')).toBe(true);
    expect(mod.isScopedPath('packages/web/src/pages/Page.tsx')).toBe(true);
    expect(mod.isScopedPath('packages/app/src/screens/Home.tsx')).toBe(true);
    expect(mod.isScopedPath('packages/web/src/lib/util.tsx')).toBe(false);
    expect(mod.isScopedPath('packages/server/src/Widget.tsx')).toBe(false);
    expect(mod.isScopedPath('packages/client/src/test/utils.tsx')).toBe(false);
    expect(mod.isScopedPath('packages/app/src/__tests__/utils.tsx')).toBe(
      false,
    );
    expect(mod.isScopedPath('packages/app/src/stories/Widget.tsx')).toBe(false);
  });

  it('classifies component modules', async () => {
    const mod = await loadModule();
    const path = 'packages/client/src/Widget.tsx';
    expect(mod.isComponentModule(path, COMPONENT)).toBe(true);
    expect(mod.isComponentModule('packages/client/src/Widget.ts', COMPONENT)).toBe(
      false,
    );
    expect(
      mod.isComponentModule('packages/client/src/Widget.test.tsx', COMPONENT),
    ).toBe(false);
    expect(
      mod.isComponentModule('packages/client/src/Widget.stories.tsx', COMPONENT),
    ).toBe(false);
    expect(mod.isComponentModule(path, 'export type WidgetProps = {};')).toBe(
      false,
    );
    expect(mod.isComponentModule(path, "export {Widget} from './w.js';")).toBe(
      false,
    );
  });

  it('finds colocated stories, including named variants', async () => {
    const mod = await loadModule();
    const all = new Set([
      'packages/client/src/Widget.tsx',
      'packages/client/src/Widget.stories.tsx',
      'packages/client/src/Panel.tsx',
      'packages/client/src/Panel.banners.stories.tsx',
      'packages/client/src/Plain.tsx',
    ]);
    expect(mod.hasColocatedStory('packages/client/src/Widget.tsx', all)).toBe(
      true,
    );
    expect(mod.hasColocatedStory('packages/client/src/Panel.tsx', all)).toBe(
      true,
    );
    expect(mod.hasColocatedStory('packages/client/src/Plain.tsx', all)).toBe(
      false,
    );
  });

  it('builds the inventory and applies the ratchet', async () => {
    const mod = await loadModule();
    const files = new Map([
      ['packages/client/src/Widget.tsx', COMPONENT],
      ['packages/client/src/Widget.stories.tsx', COMPONENT],
      ['packages/client/src/Gap.tsx', COMPONENT],
      ['packages/client/src/types.ts', 'export type T = {};'],
      ['packages/client/src/logic.tsx', 'export const useThing = () => 1;'],
    ]);
    const modules = mod.buildInventory(files);
    expect(modules).toEqual([
      {path: 'packages/client/src/Gap.tsx', hasStory: false},
      {path: 'packages/client/src/Widget.tsx', hasStory: true},
    ]);
    expect(mod.checkInventory(modules, ['packages/client/src/Gap.tsx'])).toEqual(
      {missing: [], staleAllowlist: []},
    );
    expect(mod.checkInventory(modules, [])).toEqual({
      missing: ['packages/client/src/Gap.tsx'],
      staleAllowlist: [],
    });
    expect(
      mod.checkInventory(modules, [
        'packages/client/src/Gap.tsx',
        'packages/client/src/Widget.tsx',
        'packages/client/src/Gone.tsx',
      ]),
    ).toEqual({
      missing: [],
      staleAllowlist: [
        'packages/client/src/Gone.tsx',
        'packages/client/src/Widget.tsx',
      ],
    });
    expect(mod.buildInventory(new Map())).toEqual([]);
  });

  it('detects direct execution from argv', async () => {
    const mod = await loadModule();
    expect(
      mod.isDirectRun(
        ['node', '/repo/scripts/checkStoriesInventory.ts'],
        '/repo/scripts/checkStoriesInventory.ts',
      ),
    ).toBe(true);
    expect(
      mod.isDirectRun(
        ['node', '/repo/scripts/other.ts'],
        '/repo/scripts/checkStoriesInventory.ts',
      ),
    ).toBe(false);
    expect(mod.isDirectRun(['node'], '/repo/scripts/x.ts')).toBe(false);
    expect(mod.isDirectRun()).toBe(false);
  });

  it('runs the CLI only when asked', async () => {
    const mod = await loadModule();
    let calls = 0;
    mod.maybeRunCheckStoriesInventoryCli(true, () => {
      calls += 1;
    });
    mod.maybeRunCheckStoriesInventoryCli(false, () => {
      calls += 1;
    });
    expect(calls).toBe(1);
  });

  const modRoots = [
    'packages/client/src',
    'packages/web/src',
    'packages/app/src',
  ];
  let sourceTexts = {};
  const fakeFs = ({sources, allowlist}) => ({
    readdirSync: (dir) => {
      for (const root of modRoots) {
        if (dir.endsWith(root)) {
          return sources[root] ?? [];
        }
      }
      return [];
    },
    readFileSync: (path) => {
      if (path.endsWith('storiesInventoryAllowlist.json')) {
        return JSON.stringify(allowlist);
      }
      for (const [filePath, text] of Object.entries(sourceTexts)) {
        if (path.endsWith(filePath)) {
          return text;
        }
      }
      throw new Error(`unexpected read: ${path}`);
    },
  });

  it('runs the CLI over fake sources, passing when gaps are allowlisted', async () => {
    const mod = await loadModule();
    sourceTexts = {
      'packages/client/src/Widget.tsx': COMPONENT,
      'packages/client/src/Widget.stories.tsx': COMPONENT,
      'packages/client/src/Gap.tsx': COMPONENT,
      'packages/client/src/notes.md': '# not source',
    };
    const fs = fakeFs({
      sources: {
        'packages/client/src': [
          'Widget.tsx',
          'Widget.stories.tsx',
          'Gap.tsx',
          'notes.md',
        ],
      },
      allowlist: ['packages/client/src/Gap.tsx'],
    });
    expect(() => mod.runCheckStoriesInventoryCli('/repo', fs)).not.toThrow();
  });

  it('fails the CLI on an unallowlisted gap and on stale entries', async () => {
    const mod = await loadModule();
    sourceTexts = {
      'packages/client/src/Widget.tsx': COMPONENT,
      'packages/client/src/Widget.stories.tsx': COMPONENT,
      'packages/client/src/Gap.tsx': COMPONENT,
    };
    const names = ['Widget.tsx', 'Widget.stories.tsx', 'Gap.tsx'];
    expect(() =>
      mod.runCheckStoriesInventoryCli(
        '/repo',
        fakeFs({sources: {'packages/client/src': names}, allowlist: []}),
      ),
    ).toThrow('packages/client/src/Gap.tsx');
    expect(() =>
      mod.runCheckStoriesInventoryCli(
        '/repo',
        fakeFs({
          sources: {'packages/client/src': names},
          allowlist: [
            'packages/client/src/Gap.tsx',
            'packages/client/src/Widget.tsx',
          ],
        }),
      ),
    ).toThrow('Stale entries');
    expect(() =>
      mod.runCheckStoriesInventoryCli(
        '/repo',
        fakeFs({
          sources: {'packages/client/src': names},
          allowlist: ['packages/client/src/Widget.tsx'],
        }),
      ),
    ).toThrow('Stale entries');
  });
});
