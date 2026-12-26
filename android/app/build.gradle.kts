import groovy.json.JsonSlurper

plugins {
    id("com.android.application")
}

// one version for everything: the package.json of the repo
val gameVersion = (JsonSlurper().parse(file("../../package.json")) as Map<*, *>)["version"] as String
val (major, minor, patch) = gameVersion.split(".").map { it.toInt() }
/** the game built by Vite (npm run build -w client) */
val game = file("../../client/dist")
/** key for releases (scripts/android-key.sh); without it only the debug version can be installed */
val keyFile: String? = System.getenv("SPIDI_KEYSTORE")

android {
    namespace = "io.github.defendeggu.spidirace"
    compileSdk = 36

    defaultConfig {
        applicationId = "io.github.defendeggu.spidirace"
        minSdk = 26
        targetSdk = 36
        versionCode = major * 10000 + minor * 100 + patch
        versionName = gameVersion
    }

    sourceSets["main"].assets.srcDir(game)

    signingConfigs {
        if (keyFile != null) create("release") {
            storeFile = file(keyFile)
            storePassword = System.getenv("SPIDI_KEYSTORE_PASSWORD")
            keyAlias = "spidi-race"
            keyPassword = System.getenv("SPIDI_KEYSTORE_PASSWORD")
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.findByName("release")
        }
        debug {
            // can be installed next to the released app
            applicationIdSuffix = ".debug"
        }
    }

    buildFeatures.buildConfig = true
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    lint.warningsAsErrors = false
}

tasks.named("preBuild") {
    doFirst {
        check(game.resolve("index.html").exists()) { "Zuerst das Spiel bauen: npm run build -w client" }
    }
}
