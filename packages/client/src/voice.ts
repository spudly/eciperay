import type {Voice} from '@spudly/ui';

import {voiceForms} from './voiceForms.js';
import {voicePages} from './voicePages.js';
import {voiceWidgets} from './voiceWidgets.js';


/**
 * The Eciperay voice object (#465) — this app's complete instance of the design
 * system's typed Voice slot system (design-system #539). The DS ships no
 * strings; this object is supplied once at the app root via <VoiceProvider
 * voice={eciperayVoice}>.
 *
 * Voice chart: the capable kitchen companion — warm and welcoming, capable and
 * unflappable, with dry wit and a hint of sarcasm aimed at situations (never at
 * the cook), encouraging and never guilt-y. Plain labels stay plain, and error
 * and safety copy stays plain too: when something goes wrong, clarity beats
 * personality.
 *
 * Single implementation in @eciperay/client (#673): web, app, and server
 * (whose copy feeds the SSR renderer for the public recipe page) all import
 * this one object.
 */
export const eciperayVoice: Voice = {
  ...voiceWidgets,
  ...voiceForms,
  ...voicePages,
};
