# Proguard rules for Masarik Tourism Android App
-keepattributes *Annotation*,JavascriptInterface,Signature,InnerClasses,EnclosingMethod,Exceptions

# Keep all Masarik Tourism native entry points, models, bridge & FCM service
-keep class com.masarik.tourism.MainActivity { *; }
-keep class com.masarik.tourism.AndroidBridge { *; }
-keep class com.masarik.tourism.MasarikFirebaseMessagingService { *; }
-keep class com.masarik.tourism.MasarikNotificationHelper { *; }
-keep class com.masarik.tourism.PushNavigationPayload { *; }
-keep class com.masarik.tourism.AppReleaseUpdate { *; }
-keep class com.masarik.tourism.data.** { *; }
-keep class com.masarik.tourism.model.** { *; }

-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}

# Preserve Firebase & Play Services classes needed at startup for FCM
-keep class com.google.firebase.** { *; }
-keep class com.google.android.gms.** { *; }
-dontwarn com.google.firebase.**
-dontwarn com.google.android.gms.**
-dontwarn java.lang.invoke.**
-dontwarn javax.annotation.**
