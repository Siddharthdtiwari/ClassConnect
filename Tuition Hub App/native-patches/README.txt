The android/ folder is generated and not committed. These files add the hourly wake-up that lets the app check
for notifications while closed. If android/ is ever regenerated, copy the two .kt files into
android/app/src/main/java/com/tuitionhub/app/, then:
 - AndroidManifest.xml: add permissions RECEIVE_BOOT_COMPLETED and WAKE_LOCK, and inside <application>:
     <service android:name=".UpdateHeadlessService" android:exported="false"/>
     <receiver android:name=".UpdateAlarmReceiver" android:exported="false">
       <intent-filter><action android:name="android.intent.action.BOOT_COMPLETED"/><action android:name="android.intent.action.MY_PACKAGE_REPLACED"/></intent-filter>
     </receiver>
 - MainApplication.kt: call UpdateAlarm.scheduleNext(this) at the end of onCreate().
