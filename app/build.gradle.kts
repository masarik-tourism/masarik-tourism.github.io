import java.util.Base64

plugins {
    id("com.android.application")
}

android {
    namespace = "com.masarik.tourism"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.masarik.tourism"
        minSdk = 26
        targetSdk = 35
        versionCode = 2
        versionName = "1.0.1"
    }

    signingConfigs {
        create("release") {
            val keystoreFile = file("${rootDir}/release.keystore")
            val base64File = file("${rootDir}/release.keystore.base64")
            val fallbackDebugBase64 = file("${rootDir}/debug.keystore.base64")

            if (!keystoreFile.exists()) {
                val customB64 = System.getenv("RELEASE_KEYSTORE_BASE64")
                if (!customB64.isNullOrBlank()) {
                    keystoreFile.writeBytes(Base64.getDecoder().decode(customB64.trim()))
                } else if (base64File.exists()) {
                    keystoreFile.writeBytes(Base64.getDecoder().decode(base64File.readText().trim()))
                } else if (fallbackDebugBase64.exists()) {
                    keystoreFile.writeBytes(Base64.getDecoder().decode(fallbackDebugBase64.readText().trim()))
                }
            }

            storeFile = if (keystoreFile.exists()) keystoreFile else file("${rootDir}/debug.keystore")
            storePassword = System.getenv("KEYSTORE_PASSWORD")?.takeIf { it.isNotBlank() } ?: "android"
            keyAlias = System.getenv("KEY_ALIAS")?.takeIf { it.isNotBlank() } ?: "androiddebugkey"
            keyPassword = System.getenv("KEY_PASSWORD")?.takeIf { it.isNotBlank() } ?: "android"
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            isShrinkResources = false
            signingConfig = signingConfigs.getByName("release")
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    base {
        archivesName.set("Masarik-Tourism")
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    lint {
        checkReleaseBuilds = false
        abortOnError = false
    }
}

dependencies {
    // Zero external dependencies: pure Android SDK WebView wrapper (no AndroidX/Compose/Firebase startup providers)
}

androidComponents {
    beforeVariants { variantBuilder ->
        if (variantBuilder.buildType != "release") {
            variantBuilder.enable = false
        }
    }
}
