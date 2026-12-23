# Proguard rules for Masarik Tourism Android App
-keepattributes *Annotation*,JavascriptInterface,Signature,InnerClasses,EnclosingMethod,Exceptions

# Keep all Masarik Tourism native entry points, models & JS bridge
-keep class com.masarik.tourism.MainActivity { *; }
-keep class com.masarik.tourism.AndroidBridge { *; }
-keep class com.masarik.tourism.MasarikNotificationHelper { *; }
-keep class com.masarik.tourism.PushNavigationPayload { *; }
-keep class com.masarik.tourism.AppReleaseUpdate { *; }
-keep class com.masarik.tourism.data.** { *; }
-keep class com.masarik.tourism.model.** { *; }

-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}

# Preserve AppCompat & WebView essentials
-keep class androidx.appcompat.** { *; }
-dontwarn androidx.appcompat.**
-dontwarn java.lang.invoke.**
-dontwarn javax.annotation.**
