/** @format */

// Storybook entry for the host's on-device Storybook (#991). It
// mirrors index.js's polyfills (Hermes has no web-streams globals and
// @supabase/supabase-js — pulled in transitively by story fixtures —
// references ReadableStream; see index.js / #822) but registers the
// Storybook root instead of the app. Run it by pointing the bundler
// at this entry (see docs/storybook.md); the production entry
// (index.js) is untouched.

import 'web-streams-polyfill/polyfill';
import 'react-native-gesture-handler';
import 'react-native-url-polyfill/auto';

import {AppRegistry} from 'react-native';

import {name as appName} from './app.json';
import StorybookUIRoot from './Storybook';

AppRegistry.registerComponent(appName, () => StorybookUIRoot);
