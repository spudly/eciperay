import {readFileSync} from 'node:fs';
import {join} from 'node:path';

/**
 * Regression guard for #1152 (and the post-import crash in #1098):
 * the Android app died fatally with
 * `IllegalViewOperationException: Can't find ViewManager
 * 'RNCAndroidDropdownPicker'` the moment a screen rendering a
 * design-system SelectField (the ImportReview provenance picker)
 * mounted — the screen every import and AI generation lands on.
 *
 * `@spudly/ui` depends on `@react-native-picker/picker` and renders
 * its native Picker, but React Native autolinking only registers
 * native modules for the host app's DIRECT dependencies
 * (`react-native config` in this package listed no picker while it
 * was only a transitive dependency of `@spudly/ui`), so the
 * ViewManager was never linked into the Android/iOS builds and
 * Fabric's view preallocation threw an uncaught native exception.
 *
 * The picker must therefore stay a direct dependency of this
 * package. Removing it reintroduces the crash on every SelectField
 * screen, and no JS test of those screens can see it (jest renders
 * no native ViewManagers) — this manifest assertion is the guard.
 */
describe('native autolinking direct dependencies (#1152)', () => {
  const appPackage = JSON.parse(
    readFileSync(join(__dirname, '..', '..', 'package.json'), 'utf8'),
  ) as {dependencies: Record<string, string>};

  test('declares @react-native-picker/picker as a direct dependency', () => {
    expect(appPackage.dependencies['@react-native-picker/picker']).toBe(
      '^2.13.4',
    );
  });

  test('declares the other native modules @spudly/ui renders directly', () => {
    expect(appPackage.dependencies['react-native-svg']).toBeDefined();
    expect(appPackage.dependencies['tamagui']).toBeDefined();
  });
});
