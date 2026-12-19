package com.eciperay

import android.content.Intent
import android.os.Bundle
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate
import expo.modules.ReactActivityDelegateWrapper
import expo.modules.shareintent.ExpoShareIntentSingleton

class MainActivity : ReactActivity() {

  /**
   * react-native-screens requires that saved fragment state is never restored: its
   * ScreenStackFragment throws "Screen fragments should never be restored" when Android
   * recreates the activity with a saved state after process death, crashing startup
   * (see https://github.com/software-mansion/react-native-screens/issues/17#issuecomment-424704067).
   * Passing null discards the saved state so fragments are never restored.
   */
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(null)
  }

  /**
   * Warm-start shares (#1097): MainActivity is singleTask, so a share into
   * an already-running app arrives here instead of recreating the activity.
   * expo-share-intent's lifecycle listener stores the launch intent only in
   * onCreate, and its module reads that singleton in getShareIntent — the
   * call the JS hook makes when the app returns to the foreground. Without
   * this override a warm share is never stored, getShareIntent finds
   * nothing, and the app just resumes on whatever screen it was left on
   * (verified on v1.37.3: warm shares produced zero share_intent_* events
   * while a cold-start share on the same build was received + delivered).
   * Mirror the listener's onCreate store here so the warm path goes
   * through the same singleton the cold path uses.
   */
  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    if (intent.type != null) {
      ExpoShareIntentSingleton.intent = intent
      ExpoShareIntentSingleton.isPending = true
    }
  }

  /**
   * Returns the name of the main component registered from JavaScript. This is used to schedule
   * rendering of the component.
   */
  override fun getMainComponentName(): String = "Eciperay"

  /**
   * Returns the instance of the [ReactActivityDelegate], wrapped in Expo's
   * [ReactActivityDelegateWrapper] — the only dispatcher of Expo packages'
   * ReactActivityLifecycleListeners. expo-share-intent captures the launch
   * intent in its listener's onCreate, so without the wrapper a cold-start
   * share is never stored natively and the app opens on Home (#1097).
   */
  override fun createReactActivityDelegate(): ReactActivityDelegate =
      ReactActivityDelegateWrapper(
          this,
          BuildConfig.IS_NEW_ARCHITECTURE_ENABLED,
          DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled)
      )
}
