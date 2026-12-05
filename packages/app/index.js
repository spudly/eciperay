/** @format */

// Hermes provides no web-streams globals, but @supabase/supabase-js
// references ReadableStream in its auth/fetch path — without this polyfill
// Android sign-in and session restore throw "Property 'ReadableStream'
// doesn't exist" (#822). It must load before anything that creates the
// Supabase client (App -> src/lib/supabase), ahead of the other polyfills.
import 'web-streams-polyfill/polyfill';
import 'react-native-gesture-handler';
import 'react-native-url-polyfill/auto';

import {AppRegistry} from 'react-native';

import App from './App';
import {name as appName} from './app.json';

AppRegistry.registerComponent(appName, () => App);
