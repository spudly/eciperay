// Barrel for the feedback-preference context modules: the context and
// hook live in feedbackPreferenceContext.ts, and each provider lives in
// its own module named after it (one-component-per-module, #858
// tranche 13). Existing imports from './FeedbackPreferenceContext.js'
// keep working through these re-exports.
export {
  FeedbackPreferenceContext,
  useFeedbackShortcutEnabled,
  type FeedbackPreferenceContextValue,
} from './feedbackPreferenceContext.js';
export {FeedbackPreferenceContextProvider} from './FeedbackPreferenceContextProvider.js';
export {FeedbackPreferenceProvider} from './FeedbackPreferenceProvider.js';
