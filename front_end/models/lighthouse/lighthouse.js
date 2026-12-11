var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// ../../front_end/models/lighthouse/LighthouseReporterTypes.ts
var LighthouseReporterTypes_exports = {};
__export(LighthouseReporterTypes_exports, {
  ActiveLighthouseReport: () => ActiveLighthouseReport,
  LighthouseReportGenerator: () => LighthouseReportGenerator
});
var LighthouseReportGenerator = class {
  generateReportHtml(_lhr) {
    return "";
  }
};
var ActiveLighthouseReport = class {
  constructor(report) {
    this.report = report;
  }
  report;
};

// ../../front_end/models/lighthouse/ReportOriginTracker.ts
var ReportOriginTracker_exports = {};
__export(ReportOriginTracker_exports, {
  ReportOriginTracker: () => ReportOriginTracker
});
var instance = null;
var ReportOriginTracker = class _ReportOriginTracker {
  #verifiedOrigins = /* @__PURE__ */ new WeakMap();
  static instance(opts = { forceNew: false }) {
    if (!instance || opts.forceNew) {
      instance = new _ReportOriginTracker();
    }
    return instance;
  }
  static removeInstance() {
    instance = null;
  }
  registerReportOrigin(report, origin) {
    this.#verifiedOrigins.set(report, origin);
  }
  getVerifiedOrigin(report) {
    return this.#verifiedOrigins.get(report);
  }
};

// ../../front_end/models/lighthouse/RunTypes.ts
var RunTypes_exports = {};
__export(RunTypes_exports, {
  CATEGORY_SUPPORTED_MODES: () => CATEGORY_SUPPORTED_MODES
});
var CATEGORY_SUPPORTED_MODES = {
  performance: ["navigation", "timespan", "snapshot"],
  accessibility: ["navigation", "snapshot"],
  "best-practices": ["navigation", "timespan", "snapshot"],
  seo: ["navigation", "snapshot"],
  "agentic-browsing": ["navigation", "snapshot"]
};
export {
  ReportOriginTracker_exports as ReportOriginTracker,
  LighthouseReporterTypes_exports as ReporterTypes,
  RunTypes_exports as RunTypes
};
//# sourceMappingURL=lighthouse.js.map
