# Proguard rules for Masarik Tourism Android App
# Keep all classes, methods, and fields untouched to prevent any release-build stripping crashes
-keep class * { *; }
-keepattributes *Annotation*,JavascriptInterface,Signature,InnerClasses,EnclosingMethod,Exceptions

-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}

-dontwarn **
