import type {Voice} from '@spudly/ui/voice/Voice';

import {voiceForms} from './voiceForms.js';
import {voicePages} from './voicePages.js';
import {voiceWidgets} from './voiceWidgets.js';


/**
 * The Eciperay voice object (#465): this app's instance of the DS typed
 * Voice slot system (DS #539), supplied once at the app root via
 * <VoiceProvider voice={eciperayVoice}>. Voice: the capable kitchen
 * companion - warm, capable, unflappable, dry wit aimed at situations
 * (never the cook), never guilt-y. Labels, errors, and safety copy stay
 * plain. Single implementation in @eciperay/client (#673).
 */
export const eciperayVoice: Voice = {
  ...voiceWidgets,
  ...voiceForms,
  ...voicePages,
};
