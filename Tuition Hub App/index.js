// The app's first file. On Android the "anything new?" check must be registered here, before any screen loads:
// when Android wakes the app in the background (UpdateAlarm.kt, hourly) no screen is ever drawn.
// checkUpdates itself decides whether a check is actually due. Web and iOS skip this.
const { Platform, AppRegistry } = require('react-native');
if (Platform.OS === 'android') {
  const { checkUpdates } = require('./src/utils/push');
  AppRegistry.registerHeadlessTask('TuitionHubCheck', () => async () => { await checkUpdates('background'); });
}
require('expo-router/entry');
