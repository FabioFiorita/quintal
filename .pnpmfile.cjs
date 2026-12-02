const { checkInstall } = require("./tooling/checks/dependencies.ts");

module.exports = {
  hooks: {
    updateConfig(config) {
      checkInstall(config);
      return config;
    },
  },
};
