plugins {
    id("com.android.application")
}

android {
    namespace = "app.lighttuner"
    compileSdk = 37
    buildToolsVersion = "36.0.0"

    defaultConfig {
        applicationId = "app.lighttuner"
        minSdk = 26
        targetSdk = 36
        versionCode = 1
        versionName = "0.1.0"
    }
    // The upload key and its password come from tools/build-release.ps1, which reads them from the Windows Credential Manager.
    val uploadStore = System.getenv("LT_UPLOAD_STORE")
    signingConfigs {
        if (uploadStore != null) create("upload") {
            storeFile = file(uploadStore)
            storePassword = System.getenv("LT_UPLOAD_PASS")
            keyAlias = "upload"
            keyPassword = System.getenv("LT_UPLOAD_PASS")
        }
    }
    buildTypes {
        release {
            if (uploadStore != null) signingConfig = signingConfigs.getByName("upload")
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    testOptions {
        unitTests.isIncludeAndroidResources = true
        unitTests.all { it.systemProperty("shared.data", rootDir.resolve("../../packages/core/data").path) }
    }
    lint {
        warningsAsErrors = false
        abortOnError = true
    }
}

/** Copies the built phone screen and the shared data into the app, so there is one source for both phones. */
abstract class SharedAssets : DefaultTask() {
    @get:InputDirectory abstract val screen: DirectoryProperty
    @get:InputFiles abstract val data: ConfigurableFileCollection
    @get:OutputDirectory abstract val out: DirectoryProperty
    @get:javax.inject.Inject abstract val files: FileSystemOperations

    @TaskAction fun copy() {
        files.sync {
            into(out)
            from(screen) { into("www"); exclude("sw.js", "manifest.webmanifest", "icons/icon-512.png", "icons/maskable-512.png") }
            from(data) { into("data") }
        }
    }
}

val sharedAssets = tasks.register<SharedAssets>("sharedAssets") {
    val dist = rootDir.resolve("../phone/dist")
    if (!dist.exists()) throw GradleException("Build the phone screen first: run \"npm run build\" in the light-tuner folder.")
    screen = dist
    data.from(listOf("curve.json", "cities.json").map { rootDir.resolve("../../packages/core/data/$it") })
}
androidComponents {
    onVariants { it.sources.assets?.addGeneratedSourceDirectory(sharedAssets, SharedAssets::out) }
}

dependencies {
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.robolectric:robolectric:4.18.1")
}
