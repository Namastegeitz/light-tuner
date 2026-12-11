// Writes apps/ios/LightTuner.xcodeproj without a Mac. Xcode 16 and later read folders directly, so the project
// only lists the targets and their settings: new Swift files in a folder are picked up without editing this.
// Run: node tools/ios-project.mjs
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';

const DIR = new URL('../apps/ios/LightTuner.xcodeproj/', import.meta.url);
const id = (name) => createHash('sha1').update(`light-tuner:${name}`).digest('hex').slice(0, 24).toUpperCase();
const q = (v) => (/^[A-Za-z0-9_./]+$/.test(v) ? v : JSON.stringify(v));
const list = (items) => `(${items.map((i) => `\n\t\t\t\t${i},`).join('')}\n\t\t\t)`;
const dict = (o, depth = 3) => {
  const pad = '\t'.repeat(depth);
  return `{\n${Object.entries(o).map(([k, v]) => `${pad}\t${q(k)} = ${Array.isArray(v) ? `(${v.map((x) => q(x)).join(', ')}${v.length ? ', ' : ''})` : q(String(v))};`).join('\n')}\n${pad}}`;
};

const TEAM = ''; // Set your Apple team here, or in Xcode under Signing & Capabilities.
const IOS = '18.0';
const VERSION = '0.1.0';

const common = {
  ALWAYS_SEARCH_USER_PATHS: 'NO', CLANG_ENABLE_MODULES: 'YES', CLANG_ENABLE_OBJC_ARC: 'YES', COPY_PHASE_STRIP: 'NO',
  ENABLE_STRICT_OBJC_MSGSEND: 'YES', ENABLE_USER_SCRIPT_SANDBOXING: 'NO', GCC_C_LANGUAGE_STANDARD: 'gnu17',
  IPHONEOS_DEPLOYMENT_TARGET: IOS, LOCALIZATION_PREFERS_STRING_CATALOGS: 'YES', SDKROOT: 'iphoneos', SWIFT_VERSION: '5.0',
  DEVELOPMENT_TEAM: TEAM, CODE_SIGN_STYLE: 'Automatic', TARGETED_DEVICE_FAMILY: '1', MARKETING_VERSION: VERSION, CURRENT_PROJECT_VERSION: '1',
  SUPPORTED_PLATFORMS: 'iphoneos iphonesimulator', SUPPORTS_MACCATALYST: 'NO', SUPPORTS_MAC_DESIGNED_FOR_IPHONE_IPAD: 'NO',
};
const debug = { DEBUG_INFORMATION_FORMAT: 'dwarf', ENABLE_TESTABILITY: 'YES', GCC_OPTIMIZATION_LEVEL: '0', ONLY_ACTIVE_ARCH: 'YES', SWIFT_ACTIVE_COMPILATION_CONDITIONS: 'DEBUG $(inherited)', SWIFT_OPTIMIZATION_LEVEL: '-Onone' };
const release = { DEBUG_INFORMATION_FORMAT: 'dwarf-with-dsym', SWIFT_COMPILATION_MODE: 'wholemodule', VALIDATE_PRODUCT: 'YES' };

const targets = [
  {
    name: 'LightTuner', product: 'LightTuner.app', type: 'com.apple.product-type.application', fileType: 'wrapper.application',
    folders: ['LightTuner', 'Shared'], script: 'app', embeds: ['LightTunerWidgets'], plistIn: 'LightTuner',
    settings: {
      ASSETCATALOG_COMPILER_APPICON_NAME: 'AppIcon', ASSETCATALOG_COMPILER_GLOBAL_ACCENT_COLOR_NAME: 'AccentColor',
      CODE_SIGN_ENTITLEMENTS: 'LightTuner/LightTuner.entitlements', GENERATE_INFOPLIST_FILE: 'YES', INFOPLIST_FILE: 'LightTuner/Info.plist',
      INFOPLIST_KEY_CFBundleDisplayName: 'Light Tuner', INFOPLIST_KEY_LSApplicationCategoryType: 'public.app-category.lifestyle',
      INFOPLIST_KEY_ITSAppUsesNonExemptEncryption: 'NO', INFOPLIST_KEY_UIApplicationSceneManifest_Generation: 'YES',
      INFOPLIST_KEY_UIApplicationSupportsIndirectInputEvents: 'YES', INFOPLIST_KEY_UILaunchScreen_Generation: 'YES',
      INFOPLIST_KEY_UISupportedInterfaceOrientations: 'UIInterfaceOrientationPortrait', INFOPLIST_KEY_UIStatusBarStyle: 'UIStatusBarStyleDefault',
      LD_RUNPATH_SEARCH_PATHS: ['$(inherited)', '@executable_path/Frameworks'], PRODUCT_BUNDLE_IDENTIFIER: 'app.lighttuner', PRODUCT_NAME: '$(TARGET_NAME)',
      SWIFT_EMIT_LOC_STRINGS: 'YES', ENABLE_PREVIEWS: 'YES',
    },
  },
  {
    name: 'LightTunerWidgets', product: 'LightTunerWidgets.appex', type: 'com.apple.product-type.app-extension', fileType: '"wrapper.app-extension"',
    folders: ['Widgets', 'Shared'], script: 'widgets', plistIn: 'Widgets',
    settings: {
      CODE_SIGN_ENTITLEMENTS: 'Widgets/Widgets.entitlements', GENERATE_INFOPLIST_FILE: 'YES', INFOPLIST_FILE: 'Widgets/Info.plist',
      INFOPLIST_KEY_CFBundleDisplayName: 'Light Tuner', LD_RUNPATH_SEARCH_PATHS: ['$(inherited)', '@executable_path/Frameworks', '@executable_path/../../Frameworks'],
      PRODUCT_BUNDLE_IDENTIFIER: 'app.lighttuner.widgets', PRODUCT_NAME: '$(TARGET_NAME)', SKIP_INSTALL: 'YES', SWIFT_EMIT_LOC_STRINGS: 'YES',
    },
  },
  {
    name: 'LightTunerTests', product: 'LightTunerTests.xctest', type: 'com.apple.product-type.bundle.unit-test', fileType: 'wrapper.cfbundle',
    folders: ['Tests'], testHost: 'LightTuner',
    settings: {
      BUNDLE_LOADER: '$(TEST_HOST)', GENERATE_INFOPLIST_FILE: 'YES', PRODUCT_BUNDLE_IDENTIFIER: 'app.lighttuner.tests', PRODUCT_NAME: '$(TARGET_NAME)',
      TEST_HOST: '$(BUILT_PRODUCTS_DIR)/LightTuner.app/$(BUNDLE_EXECUTABLE_FOLDER_PATH)/LightTuner', SWIFT_EMIT_LOC_STRINGS: 'NO',
    },
  },
];

const o = [];
const add = (section, key, body) => o.push({ section, key, body });
const PROJECT = id('project');

for (const t of targets) {
  const T = id(`target:${t.name}`);
  add('PBXFileReference', id(`product:${t.name}`), `{isa = PBXFileReference; explicitFileType = ${t.fileType}; includeInIndex = 0; path = ${t.product}; sourceTree = BUILT_PRODUCTS_DIR; }`);
  for (const p of ['Sources', 'Frameworks', 'Resources']) add(`PBX${p}BuildPhase`, id(`${p}:${t.name}`), `{isa = PBX${p}BuildPhase; buildActionMask = 2147483647; files = (); runOnlyForDeploymentPostprocessing = 0; }`);
  const phases = [id(`Sources:${t.name}`), id(`Frameworks:${t.name}`), id(`Resources:${t.name}`)];
  if (t.script) {
    const S = id(`script:${t.name}`);
    add('PBXShellScriptBuildPhase', S, `{isa = PBXShellScriptBuildPhase; alwaysOutOfDate = 1; buildActionMask = 2147483647; files = (); inputFileListPaths = (); inputPaths = (); name = "Copy the screen and engine"; outputFileListPaths = (); outputPaths = (); runOnlyForDeploymentPostprocessing = 0; shellPath = /bin/sh; shellScript = ${JSON.stringify(`/bin/sh "$SRCROOT/copy-assets.sh" ${t.script}\n`)}; }`);
    phases.push(S);
  }
  const deps = [];
  for (const e of t.embeds ?? []) {
    const F = id(`embedfile:${e}`), C = id(`embed:${t.name}`);
    add('PBXBuildFile', F, `{isa = PBXBuildFile; fileRef = ${id(`product:${e}`)}; settings = {ATTRIBUTES = (RemoveHeadersOnCopy, ); }; }`);
    add('PBXCopyFilesBuildPhase', C, `{isa = PBXCopyFilesBuildPhase; buildActionMask = 2147483647; dstPath = ""; dstSubfolderSpec = 13; files = (${F}, ); name = "Embed Foundation Extensions"; runOnlyForDeploymentPostprocessing = 0; }`);
    phases.push(C);
  }
  for (const d of [...(t.embeds ?? []), ...(t.testHost ? [t.testHost] : [])]) {
    const P = id(`proxy:${t.name}:${d}`), D = id(`dep:${t.name}:${d}`);
    add('PBXContainerItemProxy', P, `{isa = PBXContainerItemProxy; containerPortal = ${PROJECT}; proxyType = 1; remoteGlobalIDString = ${id(`target:${d}`)}; remoteInfo = ${d}; }`);
    add('PBXTargetDependency', D, `{isa = PBXTargetDependency; target = ${id(`target:${d}`)}; targetProxy = ${P}; }`);
    deps.push(D);
  }
  const configs = [['Debug', debug], ['Release', release]].map(([n]) => {
    const C = id(`config:${t.name}:${n}`);
    add('XCBuildConfiguration', C, `{isa = XCBuildConfiguration; buildSettings = ${dict(t.settings)}; name = ${n}; }`);
    return C;
  });
  add('XCConfigurationList', id(`configs:${t.name}`), `{isa = XCConfigurationList; buildConfigurations = (${configs.join(', ')}, ); defaultConfigurationIsVisible = 0; defaultConfigurationName = Release; }`);
  add('PBXNativeTarget', T, `{isa = PBXNativeTarget; buildConfigurationList = ${id(`configs:${t.name}`)}; buildPhases = ${list(phases)}; buildRules = (); dependencies = (${deps.map((d) => `${d}, `).join('')}); fileSystemSynchronizedGroups = (${t.folders.map((f) => `${id(`folder:${f}`)}, `).join('')}); name = ${t.name}; productName = ${t.name}; productReference = ${id(`product:${t.name}`)}; productType = "${t.type}"; }`);
}

// Each Info.plist is read as a setting, not copied as a resource.
const exceptions = { LightTuner: 'LightTuner', Widgets: 'LightTunerWidgets' };
for (const [folder, target] of Object.entries(exceptions)) {
  add('PBXFileSystemSynchronizedBuildFileExceptionSet', id(`except:${folder}`), `{isa = PBXFileSystemSynchronizedBuildFileExceptionSet; membershipExceptions = (Info.plist, ); target = ${id(`target:${target}`)}; }`);
}
for (const f of ['LightTuner', 'Shared', 'Widgets', 'Tests']) {
  add('PBXFileSystemSynchronizedRootGroup', id(`folder:${f}`), `{isa = PBXFileSystemSynchronizedRootGroup; ${exceptions[f] ? `exceptions = (${id(`except:${f}`)}, ); ` : ''}path = ${f}; sourceTree = "<group>"; }`);
}
add('PBXGroup', id('group:main'), `{isa = PBXGroup; children = (${['LightTuner', 'Shared', 'Widgets', 'Tests'].map((f) => `${id(`folder:${f}`)}, `).join('')}${id('group:products')}, ); sourceTree = "<group>"; }`);
add('PBXGroup', id('group:products'), `{isa = PBXGroup; children = (${targets.map((t) => `${id(`product:${t.name}`)}, `).join('')}); name = Products; sourceTree = "<group>"; }`);

const pconfigs = [['Debug', debug], ['Release', release]].map(([n, extra]) => {
  const C = id(`config:project:${n}`);
  add('XCBuildConfiguration', C, `{isa = XCBuildConfiguration; buildSettings = ${dict({ ...common, ...extra })}; name = ${n}; }`);
  return C;
});
add('XCConfigurationList', id('configs:project'), `{isa = XCConfigurationList; buildConfigurations = (${pconfigs.join(', ')}, ); defaultConfigurationIsVisible = 0; defaultConfigurationName = Release; }`);
const attrs = targets.map((t) => `${id(`target:${t.name}`)} = {CreatedOnToolsVersion = 26.0; ${t.testHost ? `TestTargetID = ${id(`target:${t.testHost}`)}; ` : ''}}; `).join('');
add('PBXProject', PROJECT, `{isa = PBXProject; attributes = {BuildIndependentTargetsInParallel = 1; LastSwiftUpdateCheck = 2600; LastUpgradeCheck = 2600; TargetAttributes = {${attrs}}; }; buildConfigurationList = ${id('configs:project')}; developmentRegion = en; hasScannedForEncodings = 0; knownRegions = (en, Base, ); mainGroup = ${id('group:main')}; minimizedProjectReferenceProxies = 1; preferredProjectObjectVersion = 77; productRefGroup = ${id('group:products')}; projectDirPath = ""; projectRoot = ""; targets = (${targets.map((t) => `${id(`target:${t.name}`)}, `).join('')}); }`);

const sections = [...new Set(o.map((x) => x.section))].sort();
const body = sections.map((s) => `\n/* Begin ${s} section */\n${o.filter((x) => x.section === s).sort((a, b) => a.key.localeCompare(b.key)).map((x) => `\t\t${x.key} = ${x.body};`).join('\n')}\n/* End ${s} section */\n`).join('');
const keys = o.map((x) => x.key);
if (new Set(keys).size !== keys.length) throw new Error('Two objects share an id');

mkdirSync(new URL('xcshareddata/xcschemes/', DIR), { recursive: true });
writeFileSync(new URL('project.pbxproj', DIR), `// !$*UTF8*$!\n{\n\tarchiveVersion = 1;\n\tclasses = {\n\t};\n\tobjectVersion = 77;\n\tobjects = {\n${body}\t};\n\trootObject = ${PROJECT};\n}\n`);

const ref = (t) => `<BuildableReference BuildableIdentifier = "primary" BlueprintIdentifier = "${id(`target:${t.name}`)}" BuildableName = "${t.product}" BlueprintName = "${t.name}" ReferencedContainer = "container:LightTuner.xcodeproj"></BuildableReference>`;
const [app, , tests] = targets;
writeFileSync(new URL('xcshareddata/xcschemes/LightTuner.xcscheme', DIR), `<?xml version="1.0" encoding="UTF-8"?>
<Scheme LastUpgradeVersion = "2600" version = "1.7">
   <BuildAction parallelizeBuildables = "YES" buildImplicitDependencies = "YES">
      <BuildActionEntries>
         <BuildActionEntry buildForTesting = "YES" buildForRunning = "YES" buildForProfiling = "YES" buildForArchiving = "YES" buildForAnalyzing = "YES">
            ${ref(app)}
         </BuildActionEntry>
      </BuildActionEntries>
   </BuildAction>
   <TestAction buildConfiguration = "Debug" selectedDebuggerIdentifier = "Xcode.DebuggerFoundation.Debugger.LLDB" selectedLauncherIdentifier = "Xcode.DebuggerFoundation.Launcher.LLDB" shouldUseLaunchSchemeArgsEnv = "YES">
      <Testables>
         <TestableReference skipped = "NO">
            ${ref(tests)}
         </TestableReference>
      </Testables>
   </TestAction>
   <LaunchAction buildConfiguration = "Debug" selectedDebuggerIdentifier = "Xcode.DebuggerFoundation.Debugger.LLDB" selectedLauncherIdentifier = "Xcode.DebuggerFoundation.Launcher.LLDB" launchStyle = "0" useCustomWorkingDirectory = "NO" ignoresPersistentStateOnLaunch = "NO" debugDocumentVersioning = "YES" debugServiceExtension = "internal" allowLocationSimulation = "YES">
      <BuildableProductRunnable runnableDebuggingMode = "0">
         ${ref(app)}
      </BuildableProductRunnable>
   </LaunchAction>
   <ProfileAction buildConfiguration = "Release" shouldUseLaunchSchemeArgsEnv = "YES" savedToolIdentifier = "" useCustomWorkingDirectory = "NO" debugDocumentVersioning = "YES">
      <BuildableProductRunnable runnableDebuggingMode = "0">
         ${ref(app)}
      </BuildableProductRunnable>
   </ProfileAction>
   <AnalyzeAction buildConfiguration = "Debug"></AnalyzeAction>
   <ArchiveAction buildConfiguration = "Release" revealArchiveInOrganizer = "YES"></ArchiveAction>
</Scheme>
`);
console.log('Wrote apps/ios/LightTuner.xcodeproj');
