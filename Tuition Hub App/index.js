// The app's first file. The "anything new?" check must be registered here, before any screen loads:
// when Android wakes the app in the background no screen is ever drawn.
import { AppRegistry } from 'react-native';
import { checkUpdates } from './src/utils/push';
// Called by the hourly Android alarm (UpdateAlarm.kt); checkUpdates itself decides whether a check is due.
AppRegistry.registerHeadlessTask('TuitionHubCheck', () => async () => { await checkUpdates('background'); });
import 'expo-router/entry';
