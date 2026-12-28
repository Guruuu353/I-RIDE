const { withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

module.exports = function withWorkletsApiTarget(config) {
  return withDangerousMod(config, [
    'android',
    async (config) => {
      const cmakePath = path.join(
        config.modRequest.projectRoot,
        'node_modules/expo-modules-core/android/CMakeLists.txt'
      );

      if (fs.existsSync(cmakePath)) {
        let content = fs.readFileSync(cmakePath, 'utf8');
        if (!content.includes('WORKLETS_STABLE_API_TARGET')) {
          content = content.replace(
            'project(expo-modules-core)',
            'project(expo-modules-core)\nadd_compile_definitions(WORKLETS_STABLE_API_TARGET="0.15.0")'
          );
          fs.writeFileSync(cmakePath, content, 'utf8');
        }
      }
      return config;
    },
  ]);
};

