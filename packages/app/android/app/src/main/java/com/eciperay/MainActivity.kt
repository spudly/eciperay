package com.eciperay

import android.os.Bundle
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate
import expo.modules.ReactActivityDelegateWrapper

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
