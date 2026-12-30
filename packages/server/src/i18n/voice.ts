import type {Voice} from '@spudly/ui/voice/Voice';

import {eciperayVoice as sharedVoice} from '@eciperay/client/voice';

/**
 * The Eciperay voice object (#465) — this app's complete instance of the
 * design system's typed Voice slot system (design-system #539), supplied
 * once at the app root via <VoiceProvider voice={eciperayVoice}>.
 *
 * The single implementation lives in @eciperay/client (#673): web, app,
 * and the server's SSR renderer all render through that shared module.
 * This package used to keep its OWN copy of the object because it pinned
 * @spudly/ui v11, whose Voice type differs from v14+'s (v11 required
 * nutritionGoalsForm.carbsLabel and had no show/hide-password labels or
 * nutritionFacts slot, where v14+ requires netCarbsLabel and carries
 * both). The server adopted @spudly/ui v23 in #1450, so the copy is
 * folded into the shared module here: this module re-exports the
 * shared object, annotated with this package's own Voice type so the
 * server's pin and the shared object are checked against the one
 * current Voice shape.
 */
export const eciperayVoice: Voice = sharedVoice;
