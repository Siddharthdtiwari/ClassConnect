// Signs release builds with our own permanent key (kept outside the repository, in ClassConnect/_keys),
// so a new APK installs over the old one without uninstalling. With no key present it falls back to the debug key.
const { withAppBuildGradle } = require('@expo/config-plugins');

const BLOCK = `
def thKeyProps = new Properties()
def thKeyFile = file(System.getenv('TUITIONHUB_KEYSTORE_PROPS') ?: '../../../../_keys/keystore.properties')
if (thKeyFile.exists()) { thKeyFile.withInputStream { thKeyProps.load(it) } }
`;

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (c) => {
    let g = c.modResults.contents;
    if (g.includes('thKeyProps')) return c;
    g = g.replace(/\nandroid \{/, `${BLOCK}\nandroid {`);
    g = g.replace(/signingConfigs \{\s*debug \{/, `signingConfigs {\n        release {\n            if (thKeyFile.exists()) {\n                storeFile new File(thKeyFile.parentFile, thKeyProps['storeFile'])\n                storePassword thKeyProps['storePassword']\n                keyAlias thKeyProps['keyAlias']\n                keyPassword thKeyProps['keyPassword']\n            }\n        }\n        debug {`);
    g = g.replace(/(release \{\s*\/\/ Caution![^\n]*\n[^\n]*\n\s*)signingConfig signingConfigs\.debug/, `$1signingConfig thKeyFile.exists() ? signingConfigs.release : signingConfigs.debug`);
    c.modResults.contents = g;
    return c;
  });
};
