var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// ../../front_end/core/protocol_client/CDPConnection.ts
var CDPConnection_exports = {};
__export(CDPConnection_exports, {
  CDPErrorStatus: () => CDPErrorStatus
});
var CDPErrorStatus = /* @__PURE__ */ ((CDPErrorStatus2) => {
  CDPErrorStatus2[CDPErrorStatus2["PARSE_ERROR"] = -32700] = "PARSE_ERROR";
  CDPErrorStatus2[CDPErrorStatus2["INVALID_REQUEST"] = -32600] = "INVALID_REQUEST";
  CDPErrorStatus2[CDPErrorStatus2["METHOD_NOT_FOUND"] = -32601] = "METHOD_NOT_FOUND";
  CDPErrorStatus2[CDPErrorStatus2["INVALID_PARAMS"] = -32602] = "INVALID_PARAMS";
  CDPErrorStatus2[CDPErrorStatus2["INTERNAL_ERROR"] = -32603] = "INTERNAL_ERROR";
  CDPErrorStatus2[CDPErrorStatus2["SERVER_ERROR"] = -32e3] = "SERVER_ERROR";
  CDPErrorStatus2[CDPErrorStatus2["SESSION_NOT_FOUND"] = -32001] = "SESSION_NOT_FOUND";
  CDPErrorStatus2[CDPErrorStatus2["DEVTOOLS_STUB_ERROR"] = -32015] = "DEVTOOLS_STUB_ERROR";
  CDPErrorStatus2[CDPErrorStatus2["DEVTOOLS_REHYDRATION_ERROR"] = -32016] = "DEVTOOLS_REHYDRATION_ERROR";
  return CDPErrorStatus2;
})(CDPErrorStatus || {});

// ../../front_end/core/protocol_client/ConnectionTransport.ts
var ConnectionTransport_exports = {};
__export(ConnectionTransport_exports, {
  ConnectionTransport: () => ConnectionTransport
});
var connectionFactory;
var ConnectionTransport = class {
  static setFactory(factory) {
    connectionFactory = factory;
  }
  static getFactory() {
    return connectionFactory;
  }
};

// ../../front_end/core/protocol_client/DevToolsCDPConnection.ts
var DevToolsCDPConnection_exports = {};
__export(DevToolsCDPConnection_exports, {
  DevToolsCDPConnection: () => DevToolsCDPConnection
});

// ../../front_end/core/protocol_client/InspectorBackend.ts
var InspectorBackend_exports = {};
__export(InspectorBackend_exports, {
  AgentPrototype: () => AgentPrototype,
  InspectorBackend: () => InspectorBackend,
  SessionRouter: () => SessionRouter,
  TargetBase: () => TargetBase,
  inspectorBackend: () => inspectorBackend,
  qualifyName: () => qualifyName,
  splitQualifiedName: () => splitQualifiedName,
  test: () => test
});

// gen/front_end/generated/InspectorBackendCommands.ts
function registerCommands(inspectorBackend2) {
  inspectorBackend2.registerEnum("Accessibility.AXValueType", { Boolean: "boolean", Tristate: "tristate", BooleanOrUndefined: "booleanOrUndefined", Idref: "idref", IdrefList: "idrefList", Integer: "integer", Node: "node", NodeList: "nodeList", Number: "number", String: "string", ComputedString: "computedString", Token: "token", TokenList: "tokenList", DomRelation: "domRelation", Role: "role", InternalRole: "internalRole", ValueUndefined: "valueUndefined" });
  inspectorBackend2.registerEnum("Accessibility.AXValueSourceType", { Attribute: "attribute", Implicit: "implicit", Style: "style", Contents: "contents", Placeholder: "placeholder", RelatedElement: "relatedElement" });
  inspectorBackend2.registerEnum("Accessibility.AXValueNativeSourceType", { Description: "description", Figcaption: "figcaption", Label: "label", Labelfor: "labelfor", Labelwrapped: "labelwrapped", Legend: "legend", Rubyannotation: "rubyannotation", Tablecaption: "tablecaption", Title: "title", Other: "other" });
  inspectorBackend2.registerEnum("Accessibility.AXPropertyName", { Actions: "actions", Busy: "busy", Disabled: "disabled", Editable: "editable", Focusable: "focusable", Focused: "focused", Hidden: "hidden", HiddenRoot: "hiddenRoot", Invalid: "invalid", Keyshortcuts: "keyshortcuts", Settable: "settable", Roledescription: "roledescription", Live: "live", Atomic: "atomic", Relevant: "relevant", Root: "root", Autocomplete: "autocomplete", HasPopup: "hasPopup", Level: "level", Multiselectable: "multiselectable", Orientation: "orientation", Multiline: "multiline", Readonly: "readonly", Required: "required", Valuemin: "valuemin", Valuemax: "valuemax", Valuetext: "valuetext", Checked: "checked", Expanded: "expanded", Modal: "modal", Pressed: "pressed", Selected: "selected", Activedescendant: "activedescendant", Controls: "controls", Describedby: "describedby", Details: "details", Errormessage: "errormessage", Flowto: "flowto", Labelledby: "labelledby", Owns: "owns", Url: "url", ActiveFullscreenElement: "activeFullscreenElement", ActiveModalDialog: "activeModalDialog", ActiveAriaModalDialog: "activeAriaModalDialog", AriaHiddenElement: "ariaHiddenElement", AriaHiddenSubtree: "ariaHiddenSubtree", EmptyAlt: "emptyAlt", EmptyText: "emptyText", InertElement: "inertElement", InertSubtree: "inertSubtree", LabelContainer: "labelContainer", LabelFor: "labelFor", NotRendered: "notRendered", NotVisible: "notVisible", PresentationalRole: "presentationalRole", ProbablyPresentational: "probablyPresentational", InactiveCarouselTabContent: "inactiveCarouselTabContent", Uninteresting: "uninteresting" });
  inspectorBackend2.registerEvent("Accessibility.loadComplete", ["root"]);
  inspectorBackend2.registerEvent("Accessibility.nodesUpdated", ["nodes"]);
  inspectorBackend2.registerCommand("Accessibility.disable");
  inspectorBackend2.registerCommand("Accessibility.enable");
  inspectorBackend2.registerCommand("Accessibility.getPartialAXTree");
  inspectorBackend2.registerCommand("Accessibility.getFullAXTree");
  inspectorBackend2.registerCommand("Accessibility.getRootAXNode");
  inspectorBackend2.registerCommand("Accessibility.getAXNodeAndAncestors");
  inspectorBackend2.registerCommand("Accessibility.getChildAXNodes");
  inspectorBackend2.registerCommand("Accessibility.queryAXTree");
  inspectorBackend2.registerCommand("Ads.getAdMetrics");
  inspectorBackend2.registerCommand("Ads.getAdScripts");
  inspectorBackend2.registerEnum("Animation.AnimationType", { CSSTransition: "CSSTransition", CSSAnimation: "CSSAnimation", WebAnimation: "WebAnimation" });
  inspectorBackend2.registerEvent("Animation.animationCanceled", ["id"]);
  inspectorBackend2.registerEvent("Animation.animationCreated", ["id"]);
  inspectorBackend2.registerEvent("Animation.animationStarted", ["animation"]);
  inspectorBackend2.registerEvent("Animation.animationUpdated", ["animation"]);
  inspectorBackend2.registerCommand("Animation.disable");
  inspectorBackend2.registerCommand("Animation.enable");
  inspectorBackend2.registerCommand("Animation.getCurrentTime");
  inspectorBackend2.registerCommand("Animation.getPlaybackRate");
  inspectorBackend2.registerCommand("Animation.releaseAnimations");
  inspectorBackend2.registerCommand("Animation.resolveAnimation");
  inspectorBackend2.registerCommand("Animation.seekAnimations");
  inspectorBackend2.registerCommand("Animation.setPaused");
  inspectorBackend2.registerCommand("Animation.setPlaybackRate");
  inspectorBackend2.registerCommand("Animation.setTiming");
  inspectorBackend2.registerEnum("Audits.CookieExclusionReason", { ExcludeSameSiteUnspecifiedTreatedAsLax: "ExcludeSameSiteUnspecifiedTreatedAsLax", ExcludeSameSiteNoneInsecure: "ExcludeSameSiteNoneInsecure", ExcludeSameSiteLax: "ExcludeSameSiteLax", ExcludeSameSiteStrict: "ExcludeSameSiteStrict", ExcludeDomainNonASCII: "ExcludeDomainNonASCII", ExcludeThirdPartyPhaseout: "ExcludeThirdPartyPhaseout", ExcludePortMismatch: "ExcludePortMismatch", ExcludeSchemeMismatch: "ExcludeSchemeMismatch" });
  inspectorBackend2.registerEnum("Audits.CookieWarningReason", { WarnSameSiteUnspecifiedCrossSiteContext: "WarnSameSiteUnspecifiedCrossSiteContext", WarnSameSiteNoneInsecure: "WarnSameSiteNoneInsecure", WarnSameSiteUnspecifiedLaxAllowUnsafe: "WarnSameSiteUnspecifiedLaxAllowUnsafe", WarnSameSiteStrictLaxDowngradeStrict: "WarnSameSiteStrictLaxDowngradeStrict", WarnSameSiteStrictCrossDowngradeStrict: "WarnSameSiteStrictCrossDowngradeStrict", WarnSameSiteStrictCrossDowngradeLax: "WarnSameSiteStrictCrossDowngradeLax", WarnSameSiteLaxCrossDowngradeStrict: "WarnSameSiteLaxCrossDowngradeStrict", WarnSameSiteLaxCrossDowngradeLax: "WarnSameSiteLaxCrossDowngradeLax", WarnAttributeValueExceedsMaxSize: "WarnAttributeValueExceedsMaxSize", WarnDomainNonASCII: "WarnDomainNonASCII", WarnThirdPartyPhaseout: "WarnThirdPartyPhaseout", WarnCrossSiteRedirectDowngradeChangesInclusion: "WarnCrossSiteRedirectDowngradeChangesInclusion", WarnDeprecationTrialMetadata: "WarnDeprecationTrialMetadata", WarnThirdPartyCookieHeuristic: "WarnThirdPartyCookieHeuristic" });
  inspectorBackend2.registerEnum("Audits.CookieOperation", { SetCookie: "SetCookie", ReadCookie: "ReadCookie" });
  inspectorBackend2.registerEnum("Audits.InsightType", { GitHubResource: "GitHubResource", GracePeriod: "GracePeriod", Heuristics: "Heuristics" });
  inspectorBackend2.registerEnum("Audits.PerformanceIssueType", { DocumentCookie: "DocumentCookie" });
  inspectorBackend2.registerEnum("Audits.MixedContentResolutionStatus", { MixedContentBlocked: "MixedContentBlocked", MixedContentAutomaticallyUpgraded: "MixedContentAutomaticallyUpgraded", MixedContentWarning: "MixedContentWarning" });
  inspectorBackend2.registerEnum("Audits.MixedContentResourceType", { Audio: "Audio", Beacon: "Beacon", CSPReport: "CSPReport", Download: "Download", EventSource: "EventSource", Favicon: "Favicon", Font: "Font", Form: "Form", Frame: "Frame", Image: "Image", Import: "Import", JSON: "JSON", Manifest: "Manifest", Ping: "Ping", PluginData: "PluginData", PluginResource: "PluginResource", Prefetch: "Prefetch", Resource: "Resource", Script: "Script", ServiceWorker: "ServiceWorker", SharedWorker: "SharedWorker", SpeculationRules: "SpeculationRules", Stylesheet: "Stylesheet", Track: "Track", Video: "Video", Worker: "Worker", XMLHttpRequest: "XMLHttpRequest", XSLT: "XSLT" });
  inspectorBackend2.registerEnum("Audits.BlockedByResponseReason", { CoepFrameResourceNeedsCoepHeader: "CoepFrameResourceNeedsCoepHeader", CoopSandboxedIFrameCannotNavigateToCoopPage: "CoopSandboxedIFrameCannotNavigateToCoopPage", CorpNotSameOrigin: "CorpNotSameOrigin", CorpNotSameOriginAfterDefaultedToSameOriginByCoep: "CorpNotSameOriginAfterDefaultedToSameOriginByCoep", CorpNotSameOriginAfterDefaultedToSameOriginByDip: "CorpNotSameOriginAfterDefaultedToSameOriginByDip", CorpNotSameOriginAfterDefaultedToSameOriginByCoepAndDip: "CorpNotSameOriginAfterDefaultedToSameOriginByCoepAndDip", CorpNotSameSite: "CorpNotSameSite", SRIMessageSignatureMismatch: "SRIMessageSignatureMismatch" });
  inspectorBackend2.registerEnum("Audits.HeavyAdResolutionStatus", { HeavyAdBlocked: "HeavyAdBlocked", HeavyAdWarning: "HeavyAdWarning" });
  inspectorBackend2.registerEnum("Audits.HeavyAdReason", { NetworkTotalLimit: "NetworkTotalLimit", CpuTotalLimit: "CpuTotalLimit", CpuPeakLimit: "CpuPeakLimit" });
  inspectorBackend2.registerEnum("Audits.ContentSecurityPolicyViolationType", { KInlineViolation: "kInlineViolation", KEvalViolation: "kEvalViolation", KURLViolation: "kURLViolation", KSRIViolation: "kSRIViolation", KTrustedTypesSinkViolation: "kTrustedTypesSinkViolation", KTrustedTypesPolicyViolation: "kTrustedTypesPolicyViolation", KWasmEvalViolation: "kWasmEvalViolation" });
  inspectorBackend2.registerEnum("Audits.SharedArrayBufferIssueType", { TransferIssue: "TransferIssue", CreationIssue: "CreationIssue" });
  inspectorBackend2.registerEnum("Audits.SharedDictionaryError", { UseErrorCrossOriginNoCorsRequest: "UseErrorCrossOriginNoCorsRequest", UseErrorDictionaryLoadFailure: "UseErrorDictionaryLoadFailure", UseErrorMatchingDictionaryNotUsed: "UseErrorMatchingDictionaryNotUsed", UseErrorUnexpectedContentDictionaryHeader: "UseErrorUnexpectedContentDictionaryHeader", WriteErrorCossOriginNoCorsRequest: "WriteErrorCossOriginNoCorsRequest", WriteErrorDisallowedBySettings: "WriteErrorDisallowedBySettings", WriteErrorExpiredResponse: "WriteErrorExpiredResponse", WriteErrorFeatureDisabled: "WriteErrorFeatureDisabled", WriteErrorInsufficientResources: "WriteErrorInsufficientResources", WriteErrorInvalidMatchField: "WriteErrorInvalidMatchField", WriteErrorInvalidStructuredHeader: "WriteErrorInvalidStructuredHeader", WriteErrorInvalidTTLField: "WriteErrorInvalidTTLField", WriteErrorNavigationRequest: "WriteErrorNavigationRequest", WriteErrorNoMatchField: "WriteErrorNoMatchField", WriteErrorNonIntegerTTLField: "WriteErrorNonIntegerTTLField", WriteErrorNonListMatchDestField: "WriteErrorNonListMatchDestField", WriteErrorNonSecureContext: "WriteErrorNonSecureContext", WriteErrorNonStringIdField: "WriteErrorNonStringIdField", WriteErrorNonStringInMatchDestList: "WriteErrorNonStringInMatchDestList", WriteErrorInvalidMatchDestList: "WriteErrorInvalidMatchDestList", WriteErrorNonStringMatchField: "WriteErrorNonStringMatchField", WriteErrorNonTokenTypeField: "WriteErrorNonTokenTypeField", WriteErrorRequestAborted: "WriteErrorRequestAborted", WriteErrorShuttingDown: "WriteErrorShuttingDown", WriteErrorTooLongIdField: "WriteErrorTooLongIdField", WriteErrorUnsupportedType: "WriteErrorUnsupportedType" });
  inspectorBackend2.registerEnum("Audits.SRIMessageSignatureError", { MissingSignatureHeader: "MissingSignatureHeader", MissingSignatureInputHeader: "MissingSignatureInputHeader", InvalidSignatureHeader: "InvalidSignatureHeader", InvalidSignatureInputHeader: "InvalidSignatureInputHeader", SignatureHeaderValueIsNotByteSequence: "SignatureHeaderValueIsNotByteSequence", SignatureHeaderValueIsParameterized: "SignatureHeaderValueIsParameterized", SignatureHeaderValueIsIncorrectLength: "SignatureHeaderValueIsIncorrectLength", SignatureInputHeaderMissingLabel: "SignatureInputHeaderMissingLabel", SignatureInputHeaderValueNotInnerList: "SignatureInputHeaderValueNotInnerList", SignatureInputHeaderValueMissingComponents: "SignatureInputHeaderValueMissingComponents", SignatureInputHeaderInvalidComponentType: "SignatureInputHeaderInvalidComponentType", SignatureInputHeaderInvalidComponentName: "SignatureInputHeaderInvalidComponentName", SignatureInputHeaderInvalidHeaderComponentParameter: "SignatureInputHeaderInvalidHeaderComponentParameter", SignatureInputHeaderInvalidDerivedComponentParameter: "SignatureInputHeaderInvalidDerivedComponentParameter", SignatureInputHeaderKeyIdLength: "SignatureInputHeaderKeyIdLength", SignatureInputHeaderInvalidParameter: "SignatureInputHeaderInvalidParameter", SignatureInputHeaderMissingRequiredParameters: "SignatureInputHeaderMissingRequiredParameters", ValidationFailedSignatureExpired: "ValidationFailedSignatureExpired", ValidationFailedInvalidLength: "ValidationFailedInvalidLength", ValidationFailedSignatureMismatch: "ValidationFailedSignatureMismatch", ValidationFailedIntegrityMismatch: "ValidationFailedIntegrityMismatch", SignatureBaseUnknownDerivedComponent: "SignatureBaseUnknownDerivedComponent", SignatureBaseMissingHeader: "SignatureBaseMissingHeader", SignatureBaseInvalidUnencodedDigest: "SignatureBaseInvalidUnencodedDigest", SignatureBaseUnsupportedComponent: "SignatureBaseUnsupportedComponent" });
  inspectorBackend2.registerEnum("Audits.UnencodedDigestError", { MalformedDictionary: "MalformedDictionary", UnknownAlgorithm: "UnknownAlgorithm", IncorrectDigestType: "IncorrectDigestType", IncorrectDigestLength: "IncorrectDigestLength" });
  inspectorBackend2.registerEnum("Audits.ConnectionAllowlistError", { InvalidHeader: "InvalidHeader", MoreThanOneList: "MoreThanOneList", ItemNotInnerList: "ItemNotInnerList", InvalidAllowlistItemType: "InvalidAllowlistItemType", ReportingEndpointNotToken: "ReportingEndpointNotToken", InvalidUrlPattern: "InvalidUrlPattern", IFrameAttributeLoosensEmbeddingRequirement: "IFrameAttributeLoosensEmbeddingRequirement", InvalidAllowConnectionAllowlistFrom: "InvalidAllowConnectionAllowlistFrom", EmbeddingRequirementNotSatisfied: "EmbeddingRequirementNotSatisfied" });
  inspectorBackend2.registerEnum("Audits.GenericIssueErrorType", { FormLabelForNameError: "FormLabelForNameError", FormDuplicateIdForInputError: "FormDuplicateIdForInputError", FormInputWithNoLabelError: "FormInputWithNoLabelError", FormAutocompleteAttributeEmptyError: "FormAutocompleteAttributeEmptyError", FormEmptyIdAndNameAttributesForInputError: "FormEmptyIdAndNameAttributesForInputError", FormAriaLabelledByToNonExistingIdError: "FormAriaLabelledByToNonExistingIdError", FormInputAssignedAutocompleteValueToIdOrNameAttributeError: "FormInputAssignedAutocompleteValueToIdOrNameAttributeError", FormLabelHasNeitherForNorNestedInputError: "FormLabelHasNeitherForNorNestedInputError", FormLabelForMatchesNonExistingIdError: "FormLabelForMatchesNonExistingIdError", FormInputHasWrongButWellIntendedAutocompleteValueError: "FormInputHasWrongButWellIntendedAutocompleteValueError", ResponseWasBlockedByORB: "ResponseWasBlockedByORB", NavigationEntryMarkedSkippable: "NavigationEntryMarkedSkippable", BackUINavigationWouldSkipAd: "BackUINavigationWouldSkipAd", AdScriptMainFrameNavigationWithoutUserGesture: "AdScriptMainFrameNavigationWithoutUserGesture", AutofillAndManualTextPolicyControlledFeaturesInfo: "AutofillAndManualTextPolicyControlledFeaturesInfo", AutofillPolicyControlledFeatureInfo: "AutofillPolicyControlledFeatureInfo", ManualTextPolicyControlledFeatureInfo: "ManualTextPolicyControlledFeatureInfo", FormModelContextParameterMissingTitleAndDescription: "FormModelContextParameterMissingTitleAndDescription", FormModelContextMissingToolName: "FormModelContextMissingToolName", FormModelContextMissingToolDescription: "FormModelContextMissingToolDescription", FormModelContextRequiredParameterMissingName: "FormModelContextRequiredParameterMissingName", FormModelContextParameterMissingName: "FormModelContextParameterMissingName", GeolocationPromptWithoutUserGesture: "GeolocationPromptWithoutUserGesture", InterestForOnPopoverInvoker: "InterestForOnPopoverInvoker" });
  inspectorBackend2.registerEnum("Audits.ClientHintIssueReason", { MetaTagAllowListInvalidOrigin: "MetaTagAllowListInvalidOrigin", MetaTagModifiedHTML: "MetaTagModifiedHTML" });
  inspectorBackend2.registerEnum("Audits.FederatedAuthRequestIssueReason", { ShouldEmbargo: "ShouldEmbargo", TooManyRequests: "TooManyRequests", WellKnownHttpNotFound: "WellKnownHttpNotFound", WellKnownNoResponse: "WellKnownNoResponse", WellKnownBlockedByConnectionAllowlist: "WellKnownBlockedByConnectionAllowlist", WellKnownInvalidResponse: "WellKnownInvalidResponse", WellKnownListEmpty: "WellKnownListEmpty", WellKnownInvalidContentType: "WellKnownInvalidContentType", ConfigNotInWellKnown: "ConfigNotInWellKnown", WellKnownTooBig: "WellKnownTooBig", ConfigHttpNotFound: "ConfigHttpNotFound", ConfigNoResponse: "ConfigNoResponse", ConfigBlockedByConnectionAllowlist: "ConfigBlockedByConnectionAllowlist", ConfigInvalidResponse: "ConfigInvalidResponse", ConfigInvalidContentType: "ConfigInvalidContentType", IdpNotPotentiallyTrustworthy: "IdpNotPotentiallyTrustworthy", DisabledInSettings: "DisabledInSettings", DisabledInFlags: "DisabledInFlags", ErrorFetchingSignin: "ErrorFetchingSignin", InvalidSigninResponse: "InvalidSigninResponse", AccountsHttpNotFound: "AccountsHttpNotFound", AccountsNoResponse: "AccountsNoResponse", AccountsBlockedByConnectionAllowlist: "AccountsBlockedByConnectionAllowlist", AccountsInvalidResponse: "AccountsInvalidResponse", AccountsListEmpty: "AccountsListEmpty", AccountsInvalidContentType: "AccountsInvalidContentType", IdTokenHttpNotFound: "IdTokenHttpNotFound", IdTokenNoResponse: "IdTokenNoResponse", IdTokenBlockedByConnectionAllowlist: "IdTokenBlockedByConnectionAllowlist", IdTokenInvalidResponse: "IdTokenInvalidResponse", IdTokenIdpErrorResponse: "IdTokenIdpErrorResponse", IdTokenCrossSiteIdpErrorResponse: "IdTokenCrossSiteIdpErrorResponse", IdTokenInvalidRequest: "IdTokenInvalidRequest", IdTokenInvalidContentType: "IdTokenInvalidContentType", ErrorIdToken: "ErrorIdToken", Canceled: "Canceled", RpPageNotVisible: "RpPageNotVisible", SilentMediationFailure: "SilentMediationFailure", NotSignedInWithIdp: "NotSignedInWithIdp", MissingTransientUserActivation: "MissingTransientUserActivation", ReplacedByActiveMode: "ReplacedByActiveMode", RelyingPartyOriginIsOpaque: "RelyingPartyOriginIsOpaque", TypeNotMatching: "TypeNotMatching", UiDismissedNoEmbargo: "UiDismissedNoEmbargo", CorsError: "CorsError", SuppressedBySegmentationPlatform: "SuppressedBySegmentationPlatform", PopupBlockedByConnectionAllowlist: "PopupBlockedByConnectionAllowlist" });
  inspectorBackend2.registerEnum("Audits.FederatedAuthUserInfoRequestIssueReason", { NotSameOrigin: "NotSameOrigin", NotIframe: "NotIframe", NotPotentiallyTrustworthy: "NotPotentiallyTrustworthy", NoAPIPermission: "NoApiPermission", NotSignedInWithIdp: "NotSignedInWithIdp", NoAccountSharingPermission: "NoAccountSharingPermission", InvalidConfigOrWellKnown: "InvalidConfigOrWellKnown", InvalidAccountsResponse: "InvalidAccountsResponse", NoReturningUserFromFetchedAccounts: "NoReturningUserFromFetchedAccounts" });
  inspectorBackend2.registerEnum("Audits.EmailVerificationRequestIssueReason", { InvalidEmail: "InvalidEmail", DnsFetchFailed: "DnsFetchFailed", DnsInvalidRecord: "DnsInvalidRecord", WellKnownHttpNotFound: "WellKnownHttpNotFound", WellKnownNoResponse: "WellKnownNoResponse", WellKnownInvalidResponse: "WellKnownInvalidResponse", WellKnownListEmpty: "WellKnownListEmpty", WellKnownInvalidContentType: "WellKnownInvalidContentType", WellKnownMissingIssuanceEndpoint: "WellKnownMissingIssuanceEndpoint", WellKnownIssuanceEndpointCrossOrigin: "WellKnownIssuanceEndpointCrossOrigin", WellKnownUnsupportedSigningAlgorithm: "WellKnownUnsupportedSigningAlgorithm", TokenHttpNotFound: "TokenHttpNotFound", TokenNoResponse: "TokenNoResponse", TokenInvalidResponse: "TokenInvalidResponse", TokenInvalidContentType: "TokenInvalidContentType", TokenMalformedSdJwt: "TokenMalformedSdJwt", TokenInvalidSdJwt: "TokenInvalidSdJwt", KeyBindingSigningFailed: "KeyBindingSigningFailed", RpOriginIsOpaque: "RpOriginIsOpaque", WellKnownMissingAccountsEndpoint: "WellKnownMissingAccountsEndpoint", UserLoggedOut: "UserLoggedOut", WellKnownAccountsEndpointCrossOrigin: "WellKnownAccountsEndpointCrossOrigin", AccountsHttpNotFound: "AccountsHttpNotFound", AccountsNoResponse: "AccountsNoResponse", AccountsInvalidResponse: "AccountsInvalidResponse", AccountsInvalidContentType: "AccountsInvalidContentType", AccountsEmptyList: "AccountsEmptyList", EmailVerificationWellKnownHttpNotFound: "EmailVerificationWellKnownHttpNotFound", EmailVerificationWellKnownNoResponse: "EmailVerificationWellKnownNoResponse", EmailVerificationWellKnownInvalidResponse: "EmailVerificationWellKnownInvalidResponse", EmailVerificationWellKnownInvalidContentType: "EmailVerificationWellKnownInvalidContentType", JwksHttpNotFound: "JwksHttpNotFound", JwksInvalidResponse: "JwksInvalidResponse", TokenVerificationSdJwtUnsupportedHeaderAlg: "TokenVerificationSdJwtUnsupportedHeaderAlg", TokenVerificationSdJwtInvalidTyp: "TokenVerificationSdJwtInvalidTyp", TokenVerificationSdJwtMissingIss: "TokenVerificationSdJwtMissingIss", TokenVerificationSdJwtMissingIat: "TokenVerificationSdJwtMissingIat", TokenVerificationSdJwtMissingCnf: "TokenVerificationSdJwtMissingCnf", TokenVerificationSdJwtMissingEmail: "TokenVerificationSdJwtMissingEmail", TokenVerificationSdJwtInvalidIssuedAt: "TokenVerificationSdJwtInvalidIssuedAt", TokenVerificationSdJwtInvalidIssuer: "TokenVerificationSdJwtInvalidIssuer", TokenVerificationSdJwtJwksMissingKeys: "TokenVerificationSdJwtJwksMissingKeys", TokenVerificationSdJwtSignatureFailed: "TokenVerificationSdJwtSignatureFailed", TokenVerificationSdJwtInvalidEmailVerified: "TokenVerificationSdJwtInvalidEmailVerified", TokenVerificationSdJwtInvalidEmail: "TokenVerificationSdJwtInvalidEmail", TokenVerificationSdJwtInvalidHolderKey: "TokenVerificationSdJwtInvalidHolderKey", TokenVerificationKbInvalidTyp: "TokenVerificationKbInvalidTyp", TokenVerificationKbMissingAud: "TokenVerificationKbMissingAud", TokenVerificationKbMissingNonce: "TokenVerificationKbMissingNonce", TokenVerificationKbMissingIat: "TokenVerificationKbMissingIat", TokenVerificationKbMissingSdHash: "TokenVerificationKbMissingSdHash", TokenVerificationKbInvalidIssuedAt: "TokenVerificationKbInvalidIssuedAt", TokenVerificationKbInvalidAudience: "TokenVerificationKbInvalidAudience", TokenVerificationKbInvalidNonce: "TokenVerificationKbInvalidNonce", TokenVerificationKbInvalidSdHash: "TokenVerificationKbInvalidSdHash", TokenVerificationKbMissingCnf: "TokenVerificationKbMissingCnf", TokenVerificationKbSignatureFailed: "TokenVerificationKbSignatureFailed", CrossOriginIframeNotSupported: "CrossOriginIframeNotSupported" });
  inspectorBackend2.registerEnum("Audits.PartitioningBlobURLInfo", { BlockedCrossPartitionFetching: "BlockedCrossPartitionFetching", EnforceNoopenerForNavigation: "EnforceNoopenerForNavigation" });
  inspectorBackend2.registerEnum("Audits.ElementAccessibilityIssueReason", { DisallowedSelectChild: "DisallowedSelectChild", DisallowedOptGroupChild: "DisallowedOptGroupChild", NonPhrasingContentOptionChild: "NonPhrasingContentOptionChild", InteractiveContentOptionChild: "InteractiveContentOptionChild", InteractiveContentLegendChild: "InteractiveContentLegendChild", InteractiveContentSummaryDescendant: "InteractiveContentSummaryDescendant", AnchorMenuDescendant: "AnchorMenuDescendant", InteractiveContentMenuDescendant: "InteractiveContentMenuDescendant", TextMenuDescendant: "TextMenuDescendant" });
  inspectorBackend2.registerEnum("Audits.StyleSheetLoadingIssueReason", { LateImportRule: "LateImportRule", RequestFailed: "RequestFailed" });
  inspectorBackend2.registerEnum("Audits.PropertyRuleIssueReason", { InvalidSyntax: "InvalidSyntax", InvalidInitialValue: "InvalidInitialValue", InvalidInherits: "InvalidInherits", InvalidName: "InvalidName" });
  inspectorBackend2.registerEnum("Audits.PermissionElementIssueType", { InvalidType: "InvalidType", FencedFrameDisallowed: "FencedFrameDisallowed", CspFrameAncestorsMissing: "CspFrameAncestorsMissing", PermissionsPolicyBlocked: "PermissionsPolicyBlocked", PaddingRightUnsupported: "PaddingRightUnsupported", PaddingBottomUnsupported: "PaddingBottomUnsupported", InsetBoxShadowUnsupported: "InsetBoxShadowUnsupported", RequestInProgress: "RequestInProgress", UntrustedEvent: "UntrustedEvent", RegistrationFailed: "RegistrationFailed", TypeNotSupported: "TypeNotSupported", InvalidTypeActivation: "InvalidTypeActivation", SecurityChecksFailed: "SecurityChecksFailed", ActivationDisabled: "ActivationDisabled", GeolocationDeprecated: "GeolocationDeprecated", InvalidDisplayStyle: "InvalidDisplayStyle", NonOpaqueColor: "NonOpaqueColor", LowContrast: "LowContrast", FontSizeTooSmall: "FontSizeTooSmall", FontSizeTooLarge: "FontSizeTooLarge", InvalidSizeValue: "InvalidSizeValue", NonSecureContext: "NonSecureContext", MissingTransientUserActivation: "MissingTransientUserActivation" });
  inspectorBackend2.registerEnum("Audits.WebInstallIssueReason", { ManifestParsingOrNetworkError: "ManifestParsingOrNetworkError", StartUrlInvalid: "StartUrlInvalid", ManifestMissingNameOrShortName: "ManifestMissingNameOrShortName", ManifestMissingId: "ManifestMissingId", NoManifest: "NoManifest", ManifestNetworkError: "ManifestNetworkError", ManifestParsingError: "ManifestParsingError", ManifestInvalidContentType: "ManifestInvalidContentType", ManifestRedirectNotAllowed: "ManifestRedirectNotAllowed" });
  inspectorBackend2.registerEnum("Audits.HapticsIssueReason", { PermissionsPolicyBlocked: "PermissionsPolicyBlocked", UserActivationRequired: "UserActivationRequired" });
  inspectorBackend2.registerEnum("Audits.WebMCPToolRejectionReason", { Unspecified: "Unspecified", Security: "Security", Throttling: "Throttling", Quality: "Quality", ScanPending: "ScanPending" });
  inspectorBackend2.registerEnum("Audits.BuiltInAIApi", { Translator: "Translator", LanguageDetector: "LanguageDetector", LanguageModel: "LanguageModel", Summarizer: "Summarizer", Writer: "Writer", Rewriter: "Rewriter", Proofreader: "Proofreader" });
  inspectorBackend2.registerEnum("Audits.BuiltInAIIssueReason", { UnsupportedLanguage: "UnsupportedLanguage", UnsupportedDevice: "UnsupportedDevice", DisallowedByPolicy: "DisallowedByPolicy", InvalidStoragePartition: "InvalidStoragePartition", Offline: "Offline", DataSaverEnabled: "DataSaverEnabled", MeteredConnectionBlocked: "MeteredConnectionBlocked", DownloadFailed: "DownloadFailed", InsufficientDiskSpace: "InsufficientDiskSpace", LanguagePackLimitExceeded: "LanguagePackLimitExceeded", ServiceLimitExceeded: "ServiceLimitExceeded", InitializationFailed: "InitializationFailed", DisabledByUserSetting: "DisabledByUserSetting", ModelNotAvailable: "ModelNotAvailable" });
  inspectorBackend2.registerEnum("Audits.InspectorIssueCode", { CookieIssue: "CookieIssue", MixedContentIssue: "MixedContentIssue", BlockedByResponseIssue: "BlockedByResponseIssue", HeavyAdIssue: "HeavyAdIssue", ContentSecurityPolicyIssue: "ContentSecurityPolicyIssue", SharedArrayBufferIssue: "SharedArrayBufferIssue", CorsIssue: "CorsIssue", QuirksModeIssue: "QuirksModeIssue", PartitioningBlobURLIssue: "PartitioningBlobURLIssue", NavigatorUserAgentIssue: "NavigatorUserAgentIssue", GenericIssue: "GenericIssue", DeprecationIssue: "DeprecationIssue", ClientHintIssue: "ClientHintIssue", FederatedAuthRequestIssue: "FederatedAuthRequestIssue", BounceTrackingIssue: "BounceTrackingIssue", CookieDeprecationMetadataIssue: "CookieDeprecationMetadataIssue", StylesheetLoadingIssue: "StylesheetLoadingIssue", FederatedAuthUserInfoRequestIssue: "FederatedAuthUserInfoRequestIssue", PropertyRuleIssue: "PropertyRuleIssue", SharedDictionaryIssue: "SharedDictionaryIssue", ElementAccessibilityIssue: "ElementAccessibilityIssue", SRIMessageSignatureIssue: "SRIMessageSignatureIssue", UnencodedDigestIssue: "UnencodedDigestIssue", ConnectionAllowlistIssue: "ConnectionAllowlistIssue", PermissionElementIssue: "PermissionElementIssue", PerformanceIssue: "PerformanceIssue", SelectivePermissionsInterventionIssue: "SelectivePermissionsInterventionIssue", EmailVerificationRequestIssue: "EmailVerificationRequestIssue", LazyLoadImageIssue: "LazyLoadImageIssue", WebInstallIssue: "WebInstallIssue", ViewportFitCoverMissingSafeAreaInsetTopIssue: "ViewportFitCoverMissingSafeAreaInsetTopIssue", WebMCPToolRejectionIssue: "WebMCPToolRejectionIssue", BuiltInAIIssue: "BuiltInAIIssue", HapticsIssue: "HapticsIssue" });
  inspectorBackend2.registerEvent("Audits.issueAdded", ["issue"]);
  inspectorBackend2.registerEnum("Audits.GetEncodedResponseRequestEncoding", { Webp: "webp", Jpeg: "jpeg", Png: "png" });
  inspectorBackend2.registerCommand("Audits.getEncodedResponse");
  inspectorBackend2.registerCommand("Audits.disable");
  inspectorBackend2.registerCommand("Audits.enable");
  inspectorBackend2.registerCommand("Audits.checkFormsIssues");
  inspectorBackend2.registerEnum("Autofill.FillingStrategy", { AutocompleteAttribute: "autocompleteAttribute", AutofillInferred: "autofillInferred" });
  inspectorBackend2.registerEvent("Autofill.addressFormFilled", ["filledFields", "addressUi"]);
  inspectorBackend2.registerCommand("Autofill.trigger");
  inspectorBackend2.registerCommand("Autofill.setAddresses");
  inspectorBackend2.registerCommand("Autofill.disable");
  inspectorBackend2.registerCommand("Autofill.enable");
  inspectorBackend2.registerEnum("BackgroundService.ServiceName", { BackgroundFetch: "backgroundFetch", BackgroundSync: "backgroundSync", PushMessaging: "pushMessaging", Notifications: "notifications", PaymentHandler: "paymentHandler", PeriodicBackgroundSync: "periodicBackgroundSync" });
  inspectorBackend2.registerEvent("BackgroundService.recordingStateChanged", ["isRecording", "service"]);
  inspectorBackend2.registerEvent("BackgroundService.backgroundServiceEventReceived", ["backgroundServiceEvent"]);
  inspectorBackend2.registerCommand("BackgroundService.startObserving");
  inspectorBackend2.registerCommand("BackgroundService.stopObserving");
  inspectorBackend2.registerCommand("BackgroundService.setRecording");
  inspectorBackend2.registerCommand("BackgroundService.clearEvents");
  inspectorBackend2.registerEnum("Browser.WindowState", { Normal: "normal", Minimized: "minimized", Maximized: "maximized", Fullscreen: "fullscreen" });
  inspectorBackend2.registerEnum("Browser.PermissionType", { Ar: "ar", AudioCapture: "audioCapture", AutomaticFullscreen: "automaticFullscreen", BackgroundFetch: "backgroundFetch", BackgroundSync: "backgroundSync", CameraPanTiltZoom: "cameraPanTiltZoom", CapturedSurfaceControl: "capturedSurfaceControl", ClipboardReadWrite: "clipboardReadWrite", ClipboardSanitizedWrite: "clipboardSanitizedWrite", DisplayCapture: "displayCapture", DurableStorage: "durableStorage", Geolocation: "geolocation", HandTracking: "handTracking", IdleDetection: "idleDetection", KeyboardLock: "keyboardLock", LocalFonts: "localFonts", LocalNetwork: "localNetwork", LocalNetworkAccess: "localNetworkAccess", LoopbackNetwork: "loopbackNetwork", Midi: "midi", MidiSysex: "midiSysex", Nfc: "nfc", Notifications: "notifications", PaymentHandler: "paymentHandler", PeriodicBackgroundSync: "periodicBackgroundSync", PointerLock: "pointerLock", ProtectedMediaIdentifier: "protectedMediaIdentifier", Sensors: "sensors", SmartCard: "smartCard", SpeakerSelection: "speakerSelection", StorageAccess: "storageAccess", VideoCapture: "videoCapture", Vr: "vr", WakeLockScreen: "wakeLockScreen", WakeLockSystem: "wakeLockSystem", WebAppInstallation: "webAppInstallation", WebPrinting: "webPrinting", WindowManagement: "windowManagement" });
  inspectorBackend2.registerEnum("Browser.PermissionSetting", { Granted: "granted", Denied: "denied", Prompt: "prompt" });
  inspectorBackend2.registerEnum("Browser.BrowserCommandId", { OpenTabSearch: "openTabSearch", CloseTabSearch: "closeTabSearch", OpenGlic: "openGlic" });
  inspectorBackend2.registerEvent("Browser.downloadWillBegin", ["frameId", "guid", "url", "suggestedFilename"]);
  inspectorBackend2.registerEnum("Browser.DownloadProgressEventState", { InProgress: "inProgress", Completed: "completed", Canceled: "canceled" });
  inspectorBackend2.registerEvent("Browser.downloadProgress", ["guid", "totalBytes", "receivedBytes", "state", "filePath"]);
  inspectorBackend2.registerCommand("Browser.setPermission");
  inspectorBackend2.registerCommand("Browser.grantPermissions");
  inspectorBackend2.registerCommand("Browser.resetPermissions");
  inspectorBackend2.registerEnum("Browser.SetDownloadBehaviorRequestBehavior", { Deny: "deny", Allow: "allow", AllowAndName: "allowAndName", Default: "default" });
  inspectorBackend2.registerCommand("Browser.setDownloadBehavior");
  inspectorBackend2.registerCommand("Browser.cancelDownload");
  inspectorBackend2.registerCommand("Browser.close");
  inspectorBackend2.registerCommand("Browser.crash");
  inspectorBackend2.registerCommand("Browser.crashGpuProcess");
  inspectorBackend2.registerCommand("Browser.getVersion");
  inspectorBackend2.registerCommand("Browser.getBrowserCommandLine");
  inspectorBackend2.registerCommand("Browser.addMockCamera");
  inspectorBackend2.registerCommand("Browser.getHistograms");
  inspectorBackend2.registerCommand("Browser.getHistogram");
  inspectorBackend2.registerCommand("Browser.getWindowBounds");
  inspectorBackend2.registerCommand("Browser.getWindowForTarget");
  inspectorBackend2.registerCommand("Browser.setWindowBounds");
  inspectorBackend2.registerCommand("Browser.setContentsSize");
  inspectorBackend2.registerCommand("Browser.setDockTile");
  inspectorBackend2.registerCommand("Browser.executeBrowserCommand");
  inspectorBackend2.registerCommand("Browser.getGlobalPrivacyControl");
  inspectorBackend2.registerCommand("Browser.setGlobalPrivacyControl");
  inspectorBackend2.registerEnum("CSS.StyleSheetOrigin", { Injected: "injected", UserAgent: "user-agent", Inspector: "inspector", Regular: "regular" });
  inspectorBackend2.registerEnum("CSS.CSSRuleType", { MediaRule: "MediaRule", SupportsRule: "SupportsRule", ContainerRule: "ContainerRule", LayerRule: "LayerRule", ScopeRule: "ScopeRule", StyleRule: "StyleRule", StartingStyleRule: "StartingStyleRule", NavigationRule: "NavigationRule" });
  inspectorBackend2.registerEnum("CSS.CSSMediaSource", { MediaRule: "mediaRule", ImportRule: "importRule", LinkedSheet: "linkedSheet", InlineSheet: "inlineSheet" });
  inspectorBackend2.registerEnum("CSS.CSSAtRuleType", { FontFace: "font-face", FontFeatureValues: "font-feature-values", FontPaletteValues: "font-palette-values", CounterStyle: "counter-style" });
  inspectorBackend2.registerEnum("CSS.CSSAtRuleSubsection", { Swash: "swash", Annotation: "annotation", Ornaments: "ornaments", Stylistic: "stylistic", Styleset: "styleset", CharacterVariant: "character-variant" });
  inspectorBackend2.registerEvent("CSS.fontsUpdated", ["font"]);
  inspectorBackend2.registerEvent("CSS.mediaQueryResultChanged", []);
  inspectorBackend2.registerEvent("CSS.styleSheetAdded", ["header"]);
  inspectorBackend2.registerEvent("CSS.styleSheetChanged", ["styleSheetId"]);
  inspectorBackend2.registerEvent("CSS.styleSheetRemoved", ["styleSheetId"]);
  inspectorBackend2.registerEvent("CSS.computedStyleUpdated", ["nodeId"]);
  inspectorBackend2.registerCommand("CSS.addRule");
  inspectorBackend2.registerCommand("CSS.collectClassNames");
  inspectorBackend2.registerCommand("CSS.createStyleSheet");
  inspectorBackend2.registerCommand("CSS.disable");
  inspectorBackend2.registerCommand("CSS.enable");
  inspectorBackend2.registerCommand("CSS.forcePseudoState");
  inspectorBackend2.registerCommand("CSS.forceStartingStyle");
  inspectorBackend2.registerCommand("CSS.forcePositionTryOption");
  inspectorBackend2.registerCommand("CSS.getBackgroundColors");
  inspectorBackend2.registerCommand("CSS.getComputedStyleForNode");
  inspectorBackend2.registerCommand("CSS.resolveValues");
  inspectorBackend2.registerCommand("CSS.getLonghandProperties");
  inspectorBackend2.registerCommand("CSS.getInlineStylesForNode");
  inspectorBackend2.registerCommand("CSS.getAnimatedStylesForNode");
  inspectorBackend2.registerCommand("CSS.getMatchedStylesForNode");
  inspectorBackend2.registerCommand("CSS.getEnvironmentVariables");
  inspectorBackend2.registerCommand("CSS.getMediaQueries");
  inspectorBackend2.registerCommand("CSS.getPlatformFontsForNode");
  inspectorBackend2.registerCommand("CSS.getStyleSheetText");
  inspectorBackend2.registerCommand("CSS.getLayersForNode");
  inspectorBackend2.registerCommand("CSS.getLocationForSelector");
  inspectorBackend2.registerCommand("CSS.trackComputedStyleUpdatesForNode");
  inspectorBackend2.registerCommand("CSS.trackComputedStyleUpdates");
  inspectorBackend2.registerCommand("CSS.takeComputedStyleUpdates");
  inspectorBackend2.registerCommand("CSS.setEffectivePropertyValueForNode");
  inspectorBackend2.registerCommand("CSS.setPropertyRulePropertyName");
  inspectorBackend2.registerCommand("CSS.setKeyframeKey");
  inspectorBackend2.registerCommand("CSS.setMediaText");
  inspectorBackend2.registerCommand("CSS.setContainerQueryText");
  inspectorBackend2.registerCommand("CSS.setContainerQueryConditionText");
  inspectorBackend2.registerCommand("CSS.setSupportsText");
  inspectorBackend2.registerCommand("CSS.setNavigationText");
  inspectorBackend2.registerCommand("CSS.setScopeText");
  inspectorBackend2.registerCommand("CSS.setRuleSelector");
  inspectorBackend2.registerCommand("CSS.setStyleSheetText");
  inspectorBackend2.registerCommand("CSS.setStyleTexts");
  inspectorBackend2.registerCommand("CSS.startRuleUsageTracking");
  inspectorBackend2.registerCommand("CSS.stopRuleUsageTracking");
  inspectorBackend2.registerCommand("CSS.takeCoverageDelta");
  inspectorBackend2.registerCommand("CSS.setLocalFontsEnabled");
  inspectorBackend2.registerEnum("CacheStorage.CachedResponseType", { Basic: "basic", Cors: "cors", Default: "default", Error: "error", OpaqueResponse: "opaqueResponse", OpaqueRedirect: "opaqueRedirect" });
  inspectorBackend2.registerCommand("CacheStorage.deleteCache");
  inspectorBackend2.registerCommand("CacheStorage.deleteEntry");
  inspectorBackend2.registerCommand("CacheStorage.requestCacheNames");
  inspectorBackend2.registerCommand("CacheStorage.requestCachedResponse");
  inspectorBackend2.registerCommand("CacheStorage.requestEntries");
  inspectorBackend2.registerCommand("CrashReportContext.getEntries");
  inspectorBackend2.registerEnum("DOM.PseudoType", { FirstLine: "first-line", FirstLetter: "first-letter", Checkmark: "checkmark", Before: "before", After: "after", ExpandIcon: "expand-icon", PickerIcon: "picker-icon", InterestButton: "interest-button", Marker: "marker", Backdrop: "backdrop", Column: "column", Selection: "selection", SearchText: "search-text", TargetText: "target-text", SpellingError: "spelling-error", GrammarError: "grammar-error", Highlight: "highlight", FirstLineInherited: "first-line-inherited", ScrollMarker: "scroll-marker", ScrollMarkerGroup: "scroll-marker-group", ScrollButton: "scroll-button", Scrollbar: "scrollbar", ScrollbarThumb: "scrollbar-thumb", ScrollbarButton: "scrollbar-button", ScrollbarTrack: "scrollbar-track", ScrollbarTrackPiece: "scrollbar-track-piece", ScrollbarCorner: "scrollbar-corner", Resizer: "resizer", InputListButton: "input-list-button", ViewTransition: "view-transition", ViewTransitionGroup: "view-transition-group", ViewTransitionImagePair: "view-transition-image-pair", ViewTransitionGroupChildren: "view-transition-group-children", ViewTransitionOld: "view-transition-old", ViewTransitionNew: "view-transition-new", Placeholder: "placeholder", FileSelectorButton: "file-selector-button", DetailsContent: "details-content", Picker: "picker", SelectListbox: "select-listbox", PermissionIcon: "permission-icon", OverscrollAreaParent: "overscroll-area-parent", Skeleton: "skeleton" });
  inspectorBackend2.registerEnum("DOM.ShadowRootType", { UserAgent: "user-agent", Open: "open", Closed: "closed" });
  inspectorBackend2.registerEnum("DOM.CompatibilityMode", { QuirksMode: "QuirksMode", LimitedQuirksMode: "LimitedQuirksMode", NoQuirksMode: "NoQuirksMode" });
  inspectorBackend2.registerEnum("DOM.PhysicalAxes", { Horizontal: "Horizontal", Vertical: "Vertical", Both: "Both" });
  inspectorBackend2.registerEnum("DOM.LogicalAxes", { Inline: "Inline", Block: "Block", Both: "Both" });
  inspectorBackend2.registerEnum("DOM.ScrollOrientation", { Horizontal: "horizontal", Vertical: "vertical" });
  inspectorBackend2.registerEvent("DOM.attributeModified", ["nodeId", "name", "value"]);
  inspectorBackend2.registerEvent("DOM.adoptedStyleSheetsModified", ["nodeId", "adoptedStyleSheets"]);
  inspectorBackend2.registerEvent("DOM.attributeRemoved", ["nodeId", "name"]);
  inspectorBackend2.registerEvent("DOM.characterDataModified", ["nodeId", "characterData"]);
  inspectorBackend2.registerEvent("DOM.childNodeCountUpdated", ["nodeId", "childNodeCount"]);
  inspectorBackend2.registerEvent("DOM.childNodeInserted", ["parentNodeId", "previousNodeId", "node"]);
  inspectorBackend2.registerEvent("DOM.childNodeRemoved", ["parentNodeId", "nodeId"]);
  inspectorBackend2.registerEvent("DOM.distributedNodesUpdated", ["insertionPointId", "distributedNodes"]);
  inspectorBackend2.registerEvent("DOM.documentUpdated", []);
  inspectorBackend2.registerEvent("DOM.inlineStyleInvalidated", ["nodeIds"]);
  inspectorBackend2.registerEvent("DOM.pseudoElementAdded", ["parentId", "pseudoElement"]);
  inspectorBackend2.registerEvent("DOM.topLayerElementsUpdated", []);
  inspectorBackend2.registerEvent("DOM.scrollableFlagUpdated", ["nodeId", "isScrollable"]);
  inspectorBackend2.registerEvent("DOM.adRelatedStateUpdated", ["nodeId", "adProvenance"]);
  inspectorBackend2.registerEvent("DOM.affectedByStartingStylesFlagUpdated", ["nodeId", "affectedByStartingStyles"]);
  inspectorBackend2.registerEvent("DOM.pseudoElementRemoved", ["parentId", "pseudoElementId"]);
  inspectorBackend2.registerEvent("DOM.setChildNodes", ["parentId", "nodes"]);
  inspectorBackend2.registerEvent("DOM.shadowRootPopped", ["hostId", "rootId"]);
  inspectorBackend2.registerEvent("DOM.shadowRootPushed", ["hostId", "root"]);
  inspectorBackend2.registerCommand("DOM.collectClassNamesFromSubtree");
  inspectorBackend2.registerCommand("DOM.copyTo");
  inspectorBackend2.registerCommand("DOM.describeNode");
  inspectorBackend2.registerCommand("DOM.scrollIntoViewIfNeeded");
  inspectorBackend2.registerCommand("DOM.disable");
  inspectorBackend2.registerCommand("DOM.discardSearchResults");
  inspectorBackend2.registerEnum("DOM.EnableRequestIncludeWhitespace", { None: "none", All: "all" });
  inspectorBackend2.registerCommand("DOM.enable");
  inspectorBackend2.registerCommand("DOM.focus");
  inspectorBackend2.registerCommand("DOM.getAttributes");
  inspectorBackend2.registerCommand("DOM.getBoxModel");
  inspectorBackend2.registerCommand("DOM.getContentQuads");
  inspectorBackend2.registerCommand("DOM.getVisibleContentQuads");
  inspectorBackend2.registerCommand("DOM.getDocument");
  inspectorBackend2.registerCommand("DOM.getFlattenedDocument");
  inspectorBackend2.registerCommand("DOM.getNodesForSubtreeByStyle");
  inspectorBackend2.registerCommand("DOM.getNodeForLocation");
  inspectorBackend2.registerCommand("DOM.getOuterHTML");
  inspectorBackend2.registerCommand("DOM.getRelayoutBoundary");
  inspectorBackend2.registerCommand("DOM.getSearchResults");
  inspectorBackend2.registerCommand("DOM.hideHighlight");
  inspectorBackend2.registerCommand("DOM.highlightNode");
  inspectorBackend2.registerCommand("DOM.highlightRect");
  inspectorBackend2.registerCommand("DOM.markUndoableState");
  inspectorBackend2.registerCommand("DOM.moveTo");
  inspectorBackend2.registerCommand("DOM.performSearch");
  inspectorBackend2.registerCommand("DOM.pushNodeByPathToFrontend");
  inspectorBackend2.registerCommand("DOM.pushNodesByBackendIdsToFrontend");
  inspectorBackend2.registerCommand("DOM.querySelector");
  inspectorBackend2.registerCommand("DOM.querySelectorAll");
  inspectorBackend2.registerCommand("DOM.getTopLayerElements");
  inspectorBackend2.registerEnum("DOM.GetElementByRelationRequestRelation", { PopoverTarget: "PopoverTarget", InterestTarget: "InterestTarget", CommandFor: "CommandFor" });
  inspectorBackend2.registerCommand("DOM.getElementByRelation");
  inspectorBackend2.registerCommand("DOM.redo");
  inspectorBackend2.registerCommand("DOM.removeAttribute");
  inspectorBackend2.registerCommand("DOM.removeNode");
  inspectorBackend2.registerCommand("DOM.requestChildNodes");
  inspectorBackend2.registerCommand("DOM.requestNode");
  inspectorBackend2.registerCommand("DOM.resolveNode");
  inspectorBackend2.registerCommand("DOM.setAttributeValue");
  inspectorBackend2.registerCommand("DOM.setAttributesAsText");
  inspectorBackend2.registerCommand("DOM.setFileInputFiles");
  inspectorBackend2.registerCommand("DOM.setNodeStackTracesEnabled");
  inspectorBackend2.registerCommand("DOM.getNodeStackTraces");
  inspectorBackend2.registerCommand("DOM.getFileInfo");
  inspectorBackend2.registerCommand("DOM.getDetachedDomNodes");
  inspectorBackend2.registerCommand("DOM.setInspectedNode");
  inspectorBackend2.registerCommand("DOM.setNodeName");
  inspectorBackend2.registerCommand("DOM.setNodeValue");
  inspectorBackend2.registerCommand("DOM.setOuterHTML");
  inspectorBackend2.registerCommand("DOM.undo");
  inspectorBackend2.registerCommand("DOM.getFrameOwner");
  inspectorBackend2.registerCommand("DOM.getContainerForNode");
  inspectorBackend2.registerCommand("DOM.getQueryingDescendantsForContainer");
  inspectorBackend2.registerCommand("DOM.getAnchorElement");
  inspectorBackend2.registerCommand("DOM.forceShowPopover");
  inspectorBackend2.registerCommand("DOM.getImplicitAnchorCandidates");
  inspectorBackend2.registerCommand("DOM.forceShowInterest");
  inspectorBackend2.registerEnum("DOM.SetTextMarkerRequestType", { Spelling: "spelling", Grammar: "grammar" });
  inspectorBackend2.registerCommand("DOM.setTextMarker");
  inspectorBackend2.registerCommand("DOM.clearTextMarkers");
  inspectorBackend2.registerEnum("DOMDebugger.DOMBreakpointType", { SubtreeModified: "subtree-modified", AttributeModified: "attribute-modified", NodeRemoved: "node-removed" });
  inspectorBackend2.registerEnum("DOMDebugger.CSPViolationType", { TrustedtypeSinkViolation: "trustedtype-sink-violation", TrustedtypePolicyViolation: "trustedtype-policy-violation" });
  inspectorBackend2.registerCommand("DOMDebugger.getEventListeners");
  inspectorBackend2.registerCommand("DOMDebugger.removeDOMBreakpoint");
  inspectorBackend2.registerCommand("DOMDebugger.removeEventListenerBreakpoint");
  inspectorBackend2.registerCommand("DOMDebugger.removeInstrumentationBreakpoint");
  inspectorBackend2.registerCommand("DOMDebugger.removeXHRBreakpoint");
  inspectorBackend2.registerCommand("DOMDebugger.setBreakOnCSPViolation");
  inspectorBackend2.registerCommand("DOMDebugger.setDOMBreakpoint");
  inspectorBackend2.registerCommand("DOMDebugger.setEventListenerBreakpoint");
  inspectorBackend2.registerCommand("DOMDebugger.setInstrumentationBreakpoint");
  inspectorBackend2.registerCommand("DOMDebugger.setXHRBreakpoint");
  inspectorBackend2.registerCommand("DOMSnapshot.disable");
  inspectorBackend2.registerCommand("DOMSnapshot.enable");
  inspectorBackend2.registerCommand("DOMSnapshot.getSnapshot");
  inspectorBackend2.registerCommand("DOMSnapshot.captureSnapshot");
  inspectorBackend2.registerEvent("DOMStorage.domStorageItemAdded", ["storageId", "key", "newValue"]);
  inspectorBackend2.registerEvent("DOMStorage.domStorageItemRemoved", ["storageId", "key"]);
  inspectorBackend2.registerEvent("DOMStorage.domStorageItemUpdated", ["storageId", "key", "oldValue", "newValue"]);
  inspectorBackend2.registerEvent("DOMStorage.domStorageItemsCleared", ["storageId"]);
  inspectorBackend2.registerCommand("DOMStorage.clear");
  inspectorBackend2.registerCommand("DOMStorage.disable");
  inspectorBackend2.registerCommand("DOMStorage.enable");
  inspectorBackend2.registerCommand("DOMStorage.getDOMStorageItems");
  inspectorBackend2.registerCommand("DOMStorage.removeDOMStorageItem");
  inspectorBackend2.registerCommand("DOMStorage.setDOMStorageItem");
  inspectorBackend2.registerCommand("DeviceOrientation.clearDeviceOrientationOverride");
  inspectorBackend2.registerCommand("DeviceOrientation.setDeviceOrientationOverride");
  inspectorBackend2.registerEnum("Emulation.ScreenOrientationType", { PortraitPrimary: "portraitPrimary", PortraitSecondary: "portraitSecondary", LandscapePrimary: "landscapePrimary", LandscapeSecondary: "landscapeSecondary" });
  inspectorBackend2.registerEnum("Emulation.DisplayFeatureOrientation", { Vertical: "vertical", Horizontal: "horizontal" });
  inspectorBackend2.registerEnum("Emulation.DevicePostureType", { Continuous: "continuous", Folded: "folded" });
  inspectorBackend2.registerEnum("Emulation.VirtualTimePolicy", { Advance: "advance", Pause: "pause", PauseIfNetworkFetchesPending: "pauseIfNetworkFetchesPending" });
  inspectorBackend2.registerEnum("Emulation.SensorType", { AbsoluteOrientation: "absolute-orientation", Accelerometer: "accelerometer", AmbientLight: "ambient-light", Gravity: "gravity", Gyroscope: "gyroscope", LinearAcceleration: "linear-acceleration", Magnetometer: "magnetometer", RelativeOrientation: "relative-orientation" });
  inspectorBackend2.registerEnum("Emulation.PressureSource", { Cpu: "cpu" });
  inspectorBackend2.registerEnum("Emulation.PressureState", { Nominal: "nominal", Fair: "fair", Serious: "serious", Critical: "critical" });
  inspectorBackend2.registerEnum("Emulation.DisabledImageType", { Avif: "avif", Jxl: "jxl", Webp: "webp" });
  inspectorBackend2.registerEvent("Emulation.virtualTimeBudgetExpired", []);
  inspectorBackend2.registerEvent("Emulation.screenOrientationLockChanged", ["locked", "orientation"]);
  inspectorBackend2.registerCommand("Emulation.canEmulate");
  inspectorBackend2.registerCommand("Emulation.clearDeviceMetricsOverride");
  inspectorBackend2.registerCommand("Emulation.clearGeolocationOverride");
  inspectorBackend2.registerCommand("Emulation.resetPageScaleFactor");
  inspectorBackend2.registerCommand("Emulation.setFocusEmulationEnabled");
  inspectorBackend2.registerCommand("Emulation.setAutoDarkModeOverride");
  inspectorBackend2.registerCommand("Emulation.setCPUThrottlingRate");
  inspectorBackend2.registerCommand("Emulation.setDefaultBackgroundColorOverride");
  inspectorBackend2.registerCommand("Emulation.setSafeAreaInsetsOverride");
  inspectorBackend2.registerEnum("Emulation.SetDeviceMetricsOverrideRequestScrollbarType", { Overlay: "overlay", Classic: "classic", Default: "default" });
  inspectorBackend2.registerEnum("Emulation.SetDeviceMetricsOverrideRequestViewportMeta", { Enable: "enable", Default: "default" });
  inspectorBackend2.registerEnum("Emulation.SetDeviceMetricsOverrideRequestTextLayoutMode", { Mobile: "mobile", Default: "default" });
  inspectorBackend2.registerCommand("Emulation.setDeviceMetricsOverride");
  inspectorBackend2.registerCommand("Emulation.setDevicePostureOverride");
  inspectorBackend2.registerCommand("Emulation.clearDevicePostureOverride");
  inspectorBackend2.registerCommand("Emulation.setDisplayFeaturesOverride");
  inspectorBackend2.registerCommand("Emulation.clearDisplayFeaturesOverride");
  inspectorBackend2.registerCommand("Emulation.setScrollbarsHidden");
  inspectorBackend2.registerCommand("Emulation.setDocumentCookieDisabled");
  inspectorBackend2.registerEnum("Emulation.SetEmitTouchEventsForMouseRequestConfiguration", { Mobile: "mobile", Desktop: "desktop" });
  inspectorBackend2.registerCommand("Emulation.setEmitTouchEventsForMouse");
  inspectorBackend2.registerCommand("Emulation.setEmulatedMedia");
  inspectorBackend2.registerEnum("Emulation.SetEmulatedVisionDeficiencyRequestType", { None: "none", BlurredVision: "blurredVision", ReducedContrast: "reducedContrast", Achromatopsia: "achromatopsia", Deuteranopia: "deuteranopia", Protanopia: "protanopia", Tritanopia: "tritanopia" });
  inspectorBackend2.registerCommand("Emulation.setEmulatedVisionDeficiency");
  inspectorBackend2.registerCommand("Emulation.setEmulatedOSTextScale");
  inspectorBackend2.registerCommand("Emulation.setGeolocationOverride");
  inspectorBackend2.registerCommand("Emulation.getOverriddenSensorInformation");
  inspectorBackend2.registerCommand("Emulation.setSensorOverrideEnabled");
  inspectorBackend2.registerCommand("Emulation.setSensorOverrideReadings");
  inspectorBackend2.registerCommand("Emulation.setPressureSourceOverrideEnabled");
  inspectorBackend2.registerCommand("Emulation.setPressureStateOverride");
  inspectorBackend2.registerCommand("Emulation.setIdleOverride");
  inspectorBackend2.registerCommand("Emulation.clearIdleOverride");
  inspectorBackend2.registerCommand("Emulation.setNavigatorOverrides");
  inspectorBackend2.registerCommand("Emulation.setPageScaleFactor");
  inspectorBackend2.registerCommand("Emulation.setScriptExecutionDisabled");
  inspectorBackend2.registerCommand("Emulation.setTouchEmulationEnabled");
  inspectorBackend2.registerCommand("Emulation.setVirtualTimePolicy");
  inspectorBackend2.registerCommand("Emulation.setLocaleOverride");
  inspectorBackend2.registerCommand("Emulation.setTimezoneOverride");
  inspectorBackend2.registerCommand("Emulation.setVisibleSize");
  inspectorBackend2.registerCommand("Emulation.setDisabledImageTypes");
  inspectorBackend2.registerCommand("Emulation.setDataSaverOverride");
  inspectorBackend2.registerCommand("Emulation.setHardwareConcurrencyOverride");
  inspectorBackend2.registerEnum("Emulation.SetCPUPerformanceOverrideRequestPerformanceTier", { Unknown: "unknown", Low: "low", Mid: "mid", High: "high", Ultra: "ultra" });
  inspectorBackend2.registerCommand("Emulation.setCPUPerformanceOverride");
  inspectorBackend2.registerCommand("Emulation.setUserAgentOverride");
  inspectorBackend2.registerCommand("Emulation.setAutomationOverride");
  inspectorBackend2.registerCommand("Emulation.setSmallViewportHeightDifferenceOverride");
  inspectorBackend2.registerCommand("Emulation.getScreenInfos");
  inspectorBackend2.registerCommand("Emulation.addScreen");
  inspectorBackend2.registerCommand("Emulation.updateScreen");
  inspectorBackend2.registerCommand("Emulation.removeScreen");
  inspectorBackend2.registerCommand("Emulation.setPrimaryScreen");
  inspectorBackend2.registerCommand("EventBreakpoints.setInstrumentationBreakpoint");
  inspectorBackend2.registerCommand("EventBreakpoints.removeInstrumentationBreakpoint");
  inspectorBackend2.registerCommand("EventBreakpoints.disable");
  inspectorBackend2.registerEnum("Extensions.StorageArea", { Session: "session", Local: "local", Sync: "sync", Managed: "managed" });
  inspectorBackend2.registerCommand("Extensions.triggerAction");
  inspectorBackend2.registerCommand("Extensions.loadUnpacked");
  inspectorBackend2.registerCommand("Extensions.getExtensions");
  inspectorBackend2.registerCommand("Extensions.uninstall");
  inspectorBackend2.registerCommand("Extensions.getStorageItems");
  inspectorBackend2.registerCommand("Extensions.removeStorageItems");
  inspectorBackend2.registerCommand("Extensions.clearStorageItems");
  inspectorBackend2.registerCommand("Extensions.setStorageItems");
  inspectorBackend2.registerEnum("Fetch.RequestStage", { Request: "Request", Response: "Response" });
  inspectorBackend2.registerEnum("Fetch.AuthChallengeSource", { Server: "Server", Proxy: "Proxy" });
  inspectorBackend2.registerEnum("Fetch.AuthChallengeResponseResponse", { Default: "Default", CancelAuth: "CancelAuth", ProvideCredentials: "ProvideCredentials" });
  inspectorBackend2.registerEvent("Fetch.requestPaused", ["requestId", "request", "frameId", "resourceType", "responseErrorReason", "responseStatusCode", "responseStatusText", "responseHeaders", "networkId", "redirectedRequestId"]);
  inspectorBackend2.registerEvent("Fetch.authRequired", ["requestId", "request", "frameId", "resourceType", "authChallenge"]);
  inspectorBackend2.registerCommand("Fetch.disable");
  inspectorBackend2.registerCommand("Fetch.enable");
  inspectorBackend2.registerCommand("Fetch.failRequest");
  inspectorBackend2.registerCommand("Fetch.fulfillRequest");
  inspectorBackend2.registerCommand("Fetch.continueRequest");
  inspectorBackend2.registerCommand("Fetch.continueWithAuth");
  inspectorBackend2.registerCommand("Fetch.continueResponse");
  inspectorBackend2.registerCommand("Fetch.getResponseBody");
  inspectorBackend2.registerCommand("Fetch.takeResponseBodyAsStream");
  inspectorBackend2.registerCommand("IO.close");
  inspectorBackend2.registerCommand("IO.read");
  inspectorBackend2.registerCommand("IO.resolveBlob");
  inspectorBackend2.registerEnum("IndexedDB.KeyType", { Number: "number", String: "string", Date: "date", Array: "array" });
  inspectorBackend2.registerEnum("IndexedDB.KeyPathType", { Null: "null", String: "string", Array: "array" });
  inspectorBackend2.registerCommand("IndexedDB.clearObjectStore");
  inspectorBackend2.registerCommand("IndexedDB.deleteDatabase");
  inspectorBackend2.registerCommand("IndexedDB.deleteObjectStoreEntries");
  inspectorBackend2.registerCommand("IndexedDB.disable");
  inspectorBackend2.registerCommand("IndexedDB.enable");
  inspectorBackend2.registerCommand("IndexedDB.requestData");
  inspectorBackend2.registerCommand("IndexedDB.getMetadata");
  inspectorBackend2.registerCommand("IndexedDB.requestDatabase");
  inspectorBackend2.registerCommand("IndexedDB.requestDatabaseNames");
  inspectorBackend2.registerEnum("Input.GestureSourceType", { Default: "default", Touch: "touch", Mouse: "mouse" });
  inspectorBackend2.registerEnum("Input.MouseButton", { None: "none", Left: "left", Middle: "middle", Right: "right", Back: "back", Forward: "forward" });
  inspectorBackend2.registerEvent("Input.dragIntercepted", ["data"]);
  inspectorBackend2.registerEnum("Input.DispatchDragEventRequestType", { DragEnter: "dragEnter", DragOver: "dragOver", Drop: "drop", DragCancel: "dragCancel" });
  inspectorBackend2.registerCommand("Input.dispatchDragEvent");
  inspectorBackend2.registerEnum("Input.DispatchKeyEventRequestType", { KeyDown: "keyDown", KeyUp: "keyUp", RawKeyDown: "rawKeyDown", Char: "char" });
  inspectorBackend2.registerCommand("Input.dispatchKeyEvent");
  inspectorBackend2.registerCommand("Input.insertText");
  inspectorBackend2.registerCommand("Input.imeSetComposition");
  inspectorBackend2.registerEnum("Input.DispatchMouseEventRequestType", { MousePressed: "mousePressed", MouseReleased: "mouseReleased", MouseMoved: "mouseMoved", MouseWheel: "mouseWheel" });
  inspectorBackend2.registerEnum("Input.DispatchMouseEventRequestPointerType", { Mouse: "mouse", Pen: "pen" });
  inspectorBackend2.registerCommand("Input.dispatchMouseEvent");
  inspectorBackend2.registerEnum("Input.DispatchTouchEventRequestType", { TouchStart: "touchStart", TouchEnd: "touchEnd", TouchMove: "touchMove", TouchCancel: "touchCancel" });
  inspectorBackend2.registerCommand("Input.dispatchTouchEvent");
  inspectorBackend2.registerCommand("Input.cancelDragging");
  inspectorBackend2.registerEnum("Input.EmulateTouchFromMouseEventRequestType", { MousePressed: "mousePressed", MouseReleased: "mouseReleased", MouseMoved: "mouseMoved", MouseWheel: "mouseWheel" });
  inspectorBackend2.registerCommand("Input.emulateTouchFromMouseEvent");
  inspectorBackend2.registerCommand("Input.setIgnoreInputEvents");
  inspectorBackend2.registerCommand("Input.setInterceptDrags");
  inspectorBackend2.registerCommand("Input.synthesizePinchGesture");
  inspectorBackend2.registerCommand("Input.synthesizeScrollGesture");
  inspectorBackend2.registerCommand("Input.synthesizeTapGesture");
  inspectorBackend2.registerEvent("Inspector.detached", ["reason"]);
  inspectorBackend2.registerEvent("Inspector.targetCrashed", []);
  inspectorBackend2.registerEvent("Inspector.targetReloadedAfterCrash", []);
  inspectorBackend2.registerEvent("Inspector.workerScriptLoaded", []);
  inspectorBackend2.registerCommand("Inspector.disable");
  inspectorBackend2.registerCommand("Inspector.enable");
  inspectorBackend2.registerEnum("LayerTree.ScrollRectType", { RepaintsOnScroll: "RepaintsOnScroll", TouchEventHandler: "TouchEventHandler", WheelEventHandler: "WheelEventHandler" });
  inspectorBackend2.registerEvent("LayerTree.layerPainted", ["layerId", "clip"]);
  inspectorBackend2.registerEvent("LayerTree.layerTreeDidChange", ["layers"]);
  inspectorBackend2.registerCommand("LayerTree.compositingReasons");
  inspectorBackend2.registerCommand("LayerTree.disable");
  inspectorBackend2.registerCommand("LayerTree.enable");
  inspectorBackend2.registerCommand("LayerTree.loadSnapshot");
  inspectorBackend2.registerCommand("LayerTree.makeSnapshot");
  inspectorBackend2.registerCommand("LayerTree.profileSnapshot");
  inspectorBackend2.registerCommand("LayerTree.releaseSnapshot");
  inspectorBackend2.registerCommand("LayerTree.replaySnapshot");
  inspectorBackend2.registerCommand("LayerTree.snapshotCommandLog");
  inspectorBackend2.registerEnum("Log.LogEntrySource", { XML: "xml", Javascript: "javascript", Network: "network", Storage: "storage", Appcache: "appcache", Rendering: "rendering", Security: "security", Deprecation: "deprecation", Worker: "worker", Violation: "violation", Intervention: "intervention", Recommendation: "recommendation", Other: "other" });
  inspectorBackend2.registerEnum("Log.LogEntryLevel", { Verbose: "verbose", Info: "info", Warning: "warning", Error: "error" });
  inspectorBackend2.registerEnum("Log.LogEntryCategory", { Cors: "cors", Fetch4xx: "fetch-4xx", Xhr4xx: "xhr-4xx" });
  inspectorBackend2.registerEnum("Log.ViolationSettingName", { LongTask: "longTask", LongLayout: "longLayout", BlockedEvent: "blockedEvent", BlockedParser: "blockedParser", DiscouragedAPIUse: "discouragedAPIUse", Handler: "handler", RecurringHandler: "recurringHandler" });
  inspectorBackend2.registerEvent("Log.entryAdded", ["entry"]);
  inspectorBackend2.registerCommand("Log.clear");
  inspectorBackend2.registerCommand("Log.disable");
  inspectorBackend2.registerCommand("Log.enable");
  inspectorBackend2.registerCommand("Log.startViolationsReport");
  inspectorBackend2.registerCommand("Log.stopViolationsReport");
  inspectorBackend2.registerEnum("Media.PlayerMessageLevel", { Error: "error", Warning: "warning", Info: "info", Debug: "debug" });
  inspectorBackend2.registerEvent("Media.playerPropertiesChanged", ["playerId", "properties"]);
  inspectorBackend2.registerEvent("Media.playerEventsAdded", ["playerId", "events"]);
  inspectorBackend2.registerEvent("Media.playerMessagesLogged", ["playerId", "messages"]);
  inspectorBackend2.registerEvent("Media.playerErrorsRaised", ["playerId", "errors"]);
  inspectorBackend2.registerEvent("Media.playerCreated", ["player"]);
  inspectorBackend2.registerCommand("Media.enable");
  inspectorBackend2.registerCommand("Media.disable");
  inspectorBackend2.registerEnum("Memory.PressureLevel", { Moderate: "moderate", Critical: "critical" });
  inspectorBackend2.registerCommand("Memory.getDOMCounters");
  inspectorBackend2.registerCommand("Memory.getDOMCountersForLeakDetection");
  inspectorBackend2.registerCommand("Memory.prepareForLeakDetection");
  inspectorBackend2.registerCommand("Memory.forciblyPurgeJavaScriptMemory");
  inspectorBackend2.registerCommand("Memory.setPressureNotificationsSuppressed");
  inspectorBackend2.registerCommand("Memory.simulatePressureNotification");
  inspectorBackend2.registerCommand("Memory.startSampling");
  inspectorBackend2.registerCommand("Memory.stopSampling");
  inspectorBackend2.registerCommand("Memory.getAllTimeSamplingProfile");
  inspectorBackend2.registerCommand("Memory.getBrowserSamplingProfile");
  inspectorBackend2.registerCommand("Memory.getSamplingProfile");
  inspectorBackend2.registerEnum("Network.ResourceType", { Document: "Document", Stylesheet: "Stylesheet", Image: "Image", Media: "Media", Font: "Font", Script: "Script", TextTrack: "TextTrack", XHR: "XHR", Fetch: "Fetch", Prefetch: "Prefetch", EventSource: "EventSource", WebSocket: "WebSocket", Manifest: "Manifest", SignedExchange: "SignedExchange", Ping: "Ping", CSPViolationReport: "CSPViolationReport", Preflight: "Preflight", FedCM: "FedCM", EmailVerification: "EmailVerification", Other: "Other" });
  inspectorBackend2.registerEnum("Network.ErrorReason", { Failed: "Failed", Aborted: "Aborted", TimedOut: "TimedOut", AccessDenied: "AccessDenied", ConnectionClosed: "ConnectionClosed", ConnectionReset: "ConnectionReset", ConnectionRefused: "ConnectionRefused", ConnectionAborted: "ConnectionAborted", ConnectionFailed: "ConnectionFailed", NameNotResolved: "NameNotResolved", InternetDisconnected: "InternetDisconnected", AddressUnreachable: "AddressUnreachable", BlockedByClient: "BlockedByClient", BlockedByResponse: "BlockedByResponse" });
  inspectorBackend2.registerEnum("Network.ConnectionType", { None: "none", Cellular2g: "cellular2g", Cellular3g: "cellular3g", Cellular4g: "cellular4g", Bluetooth: "bluetooth", Ethernet: "ethernet", Wifi: "wifi", Wimax: "wimax", Other: "other" });
  inspectorBackend2.registerEnum("Network.CookieSameSite", { Strict: "Strict", Lax: "Lax", None: "None" });
  inspectorBackend2.registerEnum("Network.CookiePriority", { Low: "Low", Medium: "Medium", High: "High" });
  inspectorBackend2.registerEnum("Network.CookieSourceScheme", { Unset: "Unset", NonSecure: "NonSecure", Secure: "Secure" });
  inspectorBackend2.registerEnum("Network.ResourcePriority", { VeryLow: "VeryLow", Low: "Low", Medium: "Medium", High: "High", VeryHigh: "VeryHigh" });
  inspectorBackend2.registerEnum("Network.RenderBlockingBehavior", { Blocking: "Blocking", InBodyParserBlocking: "InBodyParserBlocking", NonBlocking: "NonBlocking", NonBlockingDynamic: "NonBlockingDynamic", PotentiallyBlocking: "PotentiallyBlocking" });
  inspectorBackend2.registerEnum("Network.RequestReferrerPolicy", { UnsafeUrl: "unsafe-url", NoReferrerWhenDowngrade: "no-referrer-when-downgrade", NoReferrer: "no-referrer", Origin: "origin", OriginWhenCrossOrigin: "origin-when-cross-origin", SameOrigin: "same-origin", StrictOrigin: "strict-origin", StrictOriginWhenCrossOrigin: "strict-origin-when-cross-origin" });
  inspectorBackend2.registerEnum("Network.CertificateTransparencyCompliance", { Unknown: "unknown", NotCompliant: "not-compliant", Compliant: "compliant" });
  inspectorBackend2.registerEnum("Network.BlockedReason", { Other: "other", Csp: "csp", MixedContent: "mixed-content", Origin: "origin", Inspector: "inspector", Integrity: "integrity", SubresourceFilter: "subresource-filter", ContentType: "content-type", CoepFrameResourceNeedsCoepHeader: "coep-frame-resource-needs-coep-header", CoopSandboxedIframeCannotNavigateToCoopPage: "coop-sandboxed-iframe-cannot-navigate-to-coop-page", CorpNotSameOrigin: "corp-not-same-origin", CorpNotSameOriginAfterDefaultedToSameOriginByCoep: "corp-not-same-origin-after-defaulted-to-same-origin-by-coep", CorpNotSameOriginAfterDefaultedToSameOriginByDip: "corp-not-same-origin-after-defaulted-to-same-origin-by-dip", CorpNotSameOriginAfterDefaultedToSameOriginByCoepAndDip: "corp-not-same-origin-after-defaulted-to-same-origin-by-coep-and-dip", CorpNotSameSite: "corp-not-same-site", SriMessageSignatureMismatch: "sri-message-signature-mismatch" });
  inspectorBackend2.registerEnum("Network.CorsError", { DisallowedByMode: "DisallowedByMode", InvalidResponse: "InvalidResponse", WildcardOriginNotAllowed: "WildcardOriginNotAllowed", MissingAllowOriginHeader: "MissingAllowOriginHeader", MultipleAllowOriginValues: "MultipleAllowOriginValues", InvalidAllowOriginValue: "InvalidAllowOriginValue", AllowOriginMismatch: "AllowOriginMismatch", InvalidAllowCredentials: "InvalidAllowCredentials", CorsDisabledScheme: "CorsDisabledScheme", PreflightInvalidStatus: "PreflightInvalidStatus", PreflightDisallowedRedirect: "PreflightDisallowedRedirect", PreflightWildcardOriginNotAllowed: "PreflightWildcardOriginNotAllowed", PreflightMissingAllowOriginHeader: "PreflightMissingAllowOriginHeader", PreflightMultipleAllowOriginValues: "PreflightMultipleAllowOriginValues", PreflightInvalidAllowOriginValue: "PreflightInvalidAllowOriginValue", PreflightAllowOriginMismatch: "PreflightAllowOriginMismatch", PreflightInvalidAllowCredentials: "PreflightInvalidAllowCredentials", PreflightMissingAllowExternal: "PreflightMissingAllowExternal", PreflightInvalidAllowExternal: "PreflightInvalidAllowExternal", InvalidAllowMethodsPreflightResponse: "InvalidAllowMethodsPreflightResponse", InvalidAllowHeadersPreflightResponse: "InvalidAllowHeadersPreflightResponse", MethodDisallowedByPreflightResponse: "MethodDisallowedByPreflightResponse", HeaderDisallowedByPreflightResponse: "HeaderDisallowedByPreflightResponse", RedirectContainsCredentials: "RedirectContainsCredentials", InsecureLocalNetwork: "InsecureLocalNetwork", InvalidLocalNetworkAccess: "InvalidLocalNetworkAccess", NoCorsRedirectModeNotFollow: "NoCorsRedirectModeNotFollow", LocalNetworkAccessPermissionDenied: "LocalNetworkAccessPermissionDenied" });
  inspectorBackend2.registerEnum("Network.ServiceWorkerResponseSource", { CacheStorage: "cache-storage", HttpCache: "http-cache", FallbackCode: "fallback-code", Network: "network" });
  inspectorBackend2.registerEnum("Network.TrustTokenParamsRefreshPolicy", { UseCached: "UseCached", Refresh: "Refresh" });
  inspectorBackend2.registerEnum("Network.TrustTokenOperationType", { Issuance: "Issuance", Redemption: "Redemption", Signing: "Signing" });
  inspectorBackend2.registerEnum("Network.AlternateProtocolUsage", { AlternativeJobWonWithoutRace: "alternativeJobWonWithoutRace", AlternativeJobWonRace: "alternativeJobWonRace", MainJobWonRace: "mainJobWonRace", MappingMissing: "mappingMissing", Broken: "broken", DnsAlpnH3JobWonWithoutRace: "dnsAlpnH3JobWonWithoutRace", DnsAlpnH3JobWonRace: "dnsAlpnH3JobWonRace", UnspecifiedReason: "unspecifiedReason" });
  inspectorBackend2.registerEnum("Network.ServiceWorkerRouterSource", { Network: "network", Cache: "cache", FetchEvent: "fetch-event", RaceNetworkAndFetchHandler: "race-network-and-fetch-handler", RaceNetworkAndCache: "race-network-and-cache" });
  inspectorBackend2.registerEnum("Network.InitiatorType", { Parser: "parser", Script: "script", Preload: "preload", SignedExchange: "SignedExchange", Preflight: "preflight", FedCM: "FedCM", EmailVerification: "EmailVerification", Other: "other" });
  inspectorBackend2.registerEnum("Network.SetCookieBlockedReason", { SecureOnly: "SecureOnly", SameSiteStrict: "SameSiteStrict", SameSiteLax: "SameSiteLax", SameSiteUnspecifiedTreatedAsLax: "SameSiteUnspecifiedTreatedAsLax", SameSiteNoneInsecure: "SameSiteNoneInsecure", UserPreferences: "UserPreferences", ThirdPartyPhaseout: "ThirdPartyPhaseout", SyntaxError: "SyntaxError", SchemeNotSupported: "SchemeNotSupported", OverwriteSecure: "OverwriteSecure", InvalidDomain: "InvalidDomain", InvalidPrefix: "InvalidPrefix", UnknownError: "UnknownError", SchemefulSameSiteStrict: "SchemefulSameSiteStrict", SchemefulSameSiteLax: "SchemefulSameSiteLax", SchemefulSameSiteUnspecifiedTreatedAsLax: "SchemefulSameSiteUnspecifiedTreatedAsLax", NameValuePairExceedsMaxSize: "NameValuePairExceedsMaxSize", DisallowedCharacter: "DisallowedCharacter", NoCookieContent: "NoCookieContent" });
  inspectorBackend2.registerEnum("Network.CookieBlockedReason", { SecureOnly: "SecureOnly", NotOnPath: "NotOnPath", DomainMismatch: "DomainMismatch", SameSiteStrict: "SameSiteStrict", SameSiteLax: "SameSiteLax", SameSiteUnspecifiedTreatedAsLax: "SameSiteUnspecifiedTreatedAsLax", SameSiteNoneInsecure: "SameSiteNoneInsecure", UserPreferences: "UserPreferences", ThirdPartyPhaseout: "ThirdPartyPhaseout", UnknownError: "UnknownError", SchemefulSameSiteStrict: "SchemefulSameSiteStrict", SchemefulSameSiteLax: "SchemefulSameSiteLax", SchemefulSameSiteUnspecifiedTreatedAsLax: "SchemefulSameSiteUnspecifiedTreatedAsLax", NameValuePairExceedsMaxSize: "NameValuePairExceedsMaxSize", PortMismatch: "PortMismatch", SchemeMismatch: "SchemeMismatch", AnonymousContext: "AnonymousContext" });
  inspectorBackend2.registerEnum("Network.CookieExemptionReason", { None: "None", UserSetting: "UserSetting", EnterprisePolicy: "EnterprisePolicy", StorageAccess: "StorageAccess", TopLevelStorageAccess: "TopLevelStorageAccess", Scheme: "Scheme", SameSiteNoneCookiesInSandbox: "SameSiteNoneCookiesInSandbox" });
  inspectorBackend2.registerEnum("Network.AuthChallengeSource", { Server: "Server", Proxy: "Proxy" });
  inspectorBackend2.registerEnum("Network.AuthChallengeResponseResponse", { Default: "Default", CancelAuth: "CancelAuth", ProvideCredentials: "ProvideCredentials" });
  inspectorBackend2.registerEnum("Network.SignedExchangeErrorField", { SignatureSig: "signatureSig", SignatureIntegrity: "signatureIntegrity", SignatureCertUrl: "signatureCertUrl", SignatureCertSha256: "signatureCertSha256", SignatureValidityUrl: "signatureValidityUrl", SignatureTimestamps: "signatureTimestamps" });
  inspectorBackend2.registerEnum("Network.DirectSocketDnsQueryType", { Ipv4: "ipv4", Ipv6: "ipv6" });
  inspectorBackend2.registerEnum("Network.LocalNetworkAccessRequestPolicy", { Allow: "Allow", BlockFromInsecureToMorePrivate: "BlockFromInsecureToMorePrivate", WarnFromInsecureToMorePrivate: "WarnFromInsecureToMorePrivate", PermissionBlock: "PermissionBlock", PermissionWarn: "PermissionWarn" });
  inspectorBackend2.registerEnum("Network.IPAddressSpace", { Loopback: "Loopback", Local: "Local", Public: "Public", Unknown: "Unknown" });
  inspectorBackend2.registerEnum("Network.CrossOriginOpenerPolicyValue", { SameOrigin: "SameOrigin", SameOriginAllowPopups: "SameOriginAllowPopups", RestrictProperties: "RestrictProperties", UnsafeNone: "UnsafeNone", SameOriginPlusCoep: "SameOriginPlusCoep", RestrictPropertiesPlusCoep: "RestrictPropertiesPlusCoep", NoopenerAllowPopups: "NoopenerAllowPopups" });
  inspectorBackend2.registerEnum("Network.CrossOriginEmbedderPolicyValue", { None: "None", Credentialless: "Credentialless", RequireCorp: "RequireCorp" });
  inspectorBackend2.registerEnum("Network.ContentSecurityPolicySource", { HTTP: "HTTP", Meta: "Meta" });
  inspectorBackend2.registerEnum("Network.ReportStatus", { Queued: "Queued", Pending: "Pending", MarkedForRemoval: "MarkedForRemoval", Success: "Success" });
  inspectorBackend2.registerEnum("Network.DeviceBoundSessionWithUsageUsage", { NotInScope: "NotInScope", InScopeRefreshNotYetNeeded: "InScopeRefreshNotYetNeeded", InScopeRefreshNotAllowed: "InScopeRefreshNotAllowed", ProactiveRefreshNotPossible: "ProactiveRefreshNotPossible", ProactiveRefreshAttempted: "ProactiveRefreshAttempted", Deferred: "Deferred" });
  inspectorBackend2.registerEnum("Network.DeviceBoundSessionUrlRuleRuleType", { Exclude: "Exclude", Include: "Include" });
  inspectorBackend2.registerEnum("Network.DeviceBoundSessionFetchResult", { Success: "Success", SigningKeyGenerationError: "SigningKeyGenerationError", AttestationKeyGenerationError: "AttestationKeyGenerationError", SigningError: "SigningError", TransientSigningError: "TransientSigningError", ServerRequestedTermination: "ServerRequestedTermination", InvalidSessionId: "InvalidSessionId", InvalidChallenge: "InvalidChallenge", TooManyChallenges: "TooManyChallenges", InvalidFetcherUrl: "InvalidFetcherUrl", InvalidRefreshUrl: "InvalidRefreshUrl", TransientHttpError: "TransientHttpError", ScopeOriginSameSiteMismatch: "ScopeOriginSameSiteMismatch", RefreshUrlSameSiteMismatch: "RefreshUrlSameSiteMismatch", MismatchedSessionId: "MismatchedSessionId", MissingScope: "MissingScope", NoCredentials: "NoCredentials", SubdomainRegistrationWellKnownUnavailable: "SubdomainRegistrationWellKnownUnavailable", SubdomainRegistrationUnauthorized: "SubdomainRegistrationUnauthorized", SubdomainRegistrationWellKnownMalformed: "SubdomainRegistrationWellKnownMalformed", SessionProviderWellKnownUnavailable: "SessionProviderWellKnownUnavailable", RelyingPartyWellKnownUnavailable: "RelyingPartyWellKnownUnavailable", FederatedKeyThumbprintMismatch: "FederatedKeyThumbprintMismatch", InvalidFederatedSessionUrl: "InvalidFederatedSessionUrl", InvalidFederatedKey: "InvalidFederatedKey", TooManyRelyingOriginLabels: "TooManyRelyingOriginLabels", BoundCookieSetForbidden: "BoundCookieSetForbidden", NetError: "NetError", ProxyError: "ProxyError", EmptySessionConfig: "EmptySessionConfig", InvalidCredentialsConfig: "InvalidCredentialsConfig", InvalidCredentialsType: "InvalidCredentialsType", InvalidCredentialsEmptyName: "InvalidCredentialsEmptyName", InvalidCredentialsCookie: "InvalidCredentialsCookie", PersistentHttpError: "PersistentHttpError", RegistrationAttemptedChallenge: "RegistrationAttemptedChallenge", InvalidScopeOrigin: "InvalidScopeOrigin", ScopeOriginContainsPath: "ScopeOriginContainsPath", RefreshInitiatorNotString: "RefreshInitiatorNotString", RefreshInitiatorInvalidHostPattern: "RefreshInitiatorInvalidHostPattern", InvalidScopeSpecification: "InvalidScopeSpecification", MissingScopeSpecificationType: "MissingScopeSpecificationType", EmptyScopeSpecificationDomain: "EmptyScopeSpecificationDomain", EmptyScopeSpecificationPath: "EmptyScopeSpecificationPath", InvalidScopeSpecificationType: "InvalidScopeSpecificationType", InvalidScopeIncludeSite: "InvalidScopeIncludeSite", MissingScopeIncludeSite: "MissingScopeIncludeSite", FederatedNotAuthorizedByProvider: "FederatedNotAuthorizedByProvider", FederatedNotAuthorizedByRelyingParty: "FederatedNotAuthorizedByRelyingParty", SessionProviderWellKnownMalformed: "SessionProviderWellKnownMalformed", SessionProviderWellKnownHasProviderOrigin: "SessionProviderWellKnownHasProviderOrigin", RelyingPartyWellKnownMalformed: "RelyingPartyWellKnownMalformed", RelyingPartyWellKnownHasRelyingOrigins: "RelyingPartyWellKnownHasRelyingOrigins", InvalidFederatedSessionProviderSessionMissing: "InvalidFederatedSessionProviderSessionMissing", InvalidFederatedSessionWrongProviderOrigin: "InvalidFederatedSessionWrongProviderOrigin", InvalidCredentialsCookieCreationTime: "InvalidCredentialsCookieCreationTime", InvalidCredentialsCookieName: "InvalidCredentialsCookieName", InvalidCredentialsCookieParsing: "InvalidCredentialsCookieParsing", InvalidCredentialsCookieUnpermittedAttribute: "InvalidCredentialsCookieUnpermittedAttribute", InvalidCredentialsCookieInvalidDomain: "InvalidCredentialsCookieInvalidDomain", InvalidCredentialsCookiePrefix: "InvalidCredentialsCookiePrefix", InvalidScopeRulePath: "InvalidScopeRulePath", InvalidScopeRuleHostPattern: "InvalidScopeRuleHostPattern", ScopeRuleOriginScopedHostPatternMismatch: "ScopeRuleOriginScopedHostPatternMismatch", ScopeRuleSiteScopedHostPatternMismatch: "ScopeRuleSiteScopedHostPatternMismatch", SigningQuotaExceeded: "SigningQuotaExceeded", InvalidConfigJson: "InvalidConfigJson", InvalidFederatedSessionProviderFailedToRestoreKey: "InvalidFederatedSessionProviderFailedToRestoreKey", FailedToUnwrapKey: "FailedToUnwrapKey", SessionDeletedDuringRefresh: "SessionDeletedDuringRefresh", CrossOriginRegistrationSiteNotIncluded: "CrossOriginRegistrationSiteNotIncluded", PreProvisionedKeyAccessNotGranted: "PreProvisionedKeyAccessNotGranted", PreProvisionedKeyNotFound: "PreProvisionedKeyNotFound", AttestationCertificationError: "AttestationCertificationError", AttestationSigningError: "AttestationSigningError", FederatedRegistrationRedirected: "FederatedRegistrationRedirected", CrossSiteRefreshSessionConfig: "CrossSiteRefreshSessionConfig", PreProvisionedKeyInUse: "PreProvisionedKeyInUse", PreProvisionedKeyDeletedDuringRegistration: "PreProvisionedKeyDeletedDuringRegistration", CrossSiteRegistrationSessionConfig: "CrossSiteRegistrationSessionConfig" });
  inspectorBackend2.registerEnum("Network.RefreshEventDetailsRefreshResult", { Refreshed: "Refreshed", InitializedService: "InitializedService", Unreachable: "Unreachable", ServerError: "ServerError", FatalError: "FatalError", SigningQuotaExceeded: "SigningQuotaExceeded", RefreshedAsWaiter: "RefreshedAsWaiter", TransientSigningError: "TransientSigningError", InScopeRefreshNotYetNeeded: "InScopeRefreshNotYetNeeded", Canceled: "Canceled" });
  inspectorBackend2.registerEnum("Network.TerminationEventDetailsDeletionReason", { Expired: "Expired", FailedToRestoreKey: "FailedToRestoreKey", FailedToUnwrapKey: "FailedToUnwrapKey", StoragePartitionCleared: "StoragePartitionCleared", ClearBrowsingData: "ClearBrowsingData", ServerRequested: "ServerRequested", InvalidSessionParams: "InvalidSessionParams", RefreshFatalError: "RefreshFatalError", DevTools: "DevTools", Replaced: "Replaced" });
  inspectorBackend2.registerEnum("Network.ChallengeEventDetailsChallengeResult", { Success: "Success", NoSessionId: "NoSessionId", NoSessionMatch: "NoSessionMatch", CantSetBoundCookie: "CantSetBoundCookie" });
  inspectorBackend2.registerEvent("Network.dataReceived", ["requestId", "timestamp", "dataLength", "encodedDataLength", "data"]);
  inspectorBackend2.registerEvent("Network.eventSourceMessageReceived", ["requestId", "timestamp", "eventName", "eventId", "data"]);
  inspectorBackend2.registerEvent("Network.loadingFailed", ["requestId", "timestamp", "type", "errorText", "canceled", "blockedReason", "corsErrorStatus"]);
  inspectorBackend2.registerEvent("Network.loadingFinished", ["requestId", "timestamp", "encodedDataLength", "encodedBodyLength"]);
  inspectorBackend2.registerEvent("Network.requestServedFromCache", ["requestId"]);
  inspectorBackend2.registerEvent("Network.requestWillBeSent", ["requestId", "loaderId", "documentURL", "request", "timestamp", "wallTime", "initiator", "redirectHasExtraInfo", "redirectResponse", "type", "frameId", "hasUserGesture", "renderBlockingBehavior"]);
  inspectorBackend2.registerEvent("Network.resourceChangedPriority", ["requestId", "newPriority", "timestamp"]);
  inspectorBackend2.registerEvent("Network.signedExchangeReceived", ["requestId", "info"]);
  inspectorBackend2.registerEvent("Network.responseReceived", ["requestId", "loaderId", "timestamp", "type", "response", "hasExtraInfo", "frameId"]);
  inspectorBackend2.registerEvent("Network.webSocketClosed", ["requestId", "timestamp"]);
  inspectorBackend2.registerEvent("Network.webSocketCreated", ["requestId", "url", "initiator"]);
  inspectorBackend2.registerEvent("Network.webSocketFrameError", ["requestId", "timestamp", "errorMessage"]);
  inspectorBackend2.registerEvent("Network.webSocketFrameReceived", ["requestId", "timestamp", "response"]);
  inspectorBackend2.registerEvent("Network.webSocketFrameSent", ["requestId", "timestamp", "response"]);
  inspectorBackend2.registerEvent("Network.webSocketHandshakeResponseReceived", ["requestId", "timestamp", "response"]);
  inspectorBackend2.registerEvent("Network.webSocketWillSendHandshakeRequest", ["requestId", "timestamp", "wallTime", "request"]);
  inspectorBackend2.registerEvent("Network.webTransportCreated", ["transportId", "url", "timestamp", "initiator"]);
  inspectorBackend2.registerEvent("Network.webTransportConnectionEstablished", ["transportId", "timestamp"]);
  inspectorBackend2.registerEvent("Network.webTransportClosed", ["transportId", "timestamp"]);
  inspectorBackend2.registerEvent("Network.directTCPSocketCreated", ["identifier", "remoteAddr", "remotePort", "options", "timestamp", "initiator"]);
  inspectorBackend2.registerEvent("Network.directTCPSocketOpened", ["identifier", "remoteAddr", "remotePort", "timestamp", "localAddr", "localPort"]);
  inspectorBackend2.registerEvent("Network.directTCPSocketAborted", ["identifier", "errorMessage", "timestamp"]);
  inspectorBackend2.registerEvent("Network.directTCPSocketClosed", ["identifier", "timestamp"]);
  inspectorBackend2.registerEvent("Network.directTCPSocketChunkSent", ["identifier", "data", "timestamp"]);
  inspectorBackend2.registerEvent("Network.directTCPSocketChunkReceived", ["identifier", "data", "timestamp"]);
  inspectorBackend2.registerEvent("Network.directUDPSocketJoinedMulticastGroup", ["identifier", "IPAddress", "sourceAddress"]);
  inspectorBackend2.registerEvent("Network.directUDPSocketLeftMulticastGroup", ["identifier", "IPAddress", "sourceAddress"]);
  inspectorBackend2.registerEvent("Network.directUDPSocketCreated", ["identifier", "options", "timestamp", "initiator"]);
  inspectorBackend2.registerEvent("Network.directUDPSocketOpened", ["identifier", "localAddr", "localPort", "timestamp", "remoteAddr", "remotePort"]);
  inspectorBackend2.registerEvent("Network.directUDPSocketAborted", ["identifier", "errorMessage", "timestamp"]);
  inspectorBackend2.registerEvent("Network.directUDPSocketClosed", ["identifier", "timestamp"]);
  inspectorBackend2.registerEvent("Network.directUDPSocketChunkSent", ["identifier", "message", "timestamp"]);
  inspectorBackend2.registerEvent("Network.directUDPSocketChunkReceived", ["identifier", "message", "timestamp"]);
  inspectorBackend2.registerEvent("Network.requestWillBeSentExtraInfo", ["requestId", "associatedCookies", "headers", "connectTiming", "deviceBoundSessionUsages", "clientSecurityState", "siteHasCookieInOtherPartition", "appliedNetworkConditionsId"]);
  inspectorBackend2.registerEvent("Network.responseReceivedExtraInfo", ["requestId", "blockedCookies", "headers", "resourceIPAddressSpace", "statusCode", "headersText", "cookiePartitionKey", "cookiePartitionKeyOpaque", "exemptedCookies"]);
  inspectorBackend2.registerEvent("Network.responseReceivedEarlyHints", ["requestId", "headers"]);
  inspectorBackend2.registerEnum("Network.TrustTokenOperationDoneEventStatus", { Ok: "Ok", InvalidArgument: "InvalidArgument", MissingIssuerKeys: "MissingIssuerKeys", FailedPrecondition: "FailedPrecondition", ResourceExhausted: "ResourceExhausted", AlreadyExists: "AlreadyExists", ResourceLimited: "ResourceLimited", Unauthorized: "Unauthorized", BadResponse: "BadResponse", InternalError: "InternalError", UnknownError: "UnknownError", FulfilledLocally: "FulfilledLocally", SiteIssuerLimit: "SiteIssuerLimit" });
  inspectorBackend2.registerEvent("Network.trustTokenOperationDone", ["status", "type", "requestId", "topLevelOrigin", "issuerOrigin", "issuedTokenCount"]);
  inspectorBackend2.registerEvent("Network.policyUpdated", []);
  inspectorBackend2.registerEvent("Network.reportingApiReportAdded", ["report"]);
  inspectorBackend2.registerEvent("Network.reportingApiReportUpdated", ["report"]);
  inspectorBackend2.registerEvent("Network.reportingApiEndpointsChangedForOrigin", ["origin", "endpoints"]);
  inspectorBackend2.registerEvent("Network.deviceBoundSessionsAdded", ["sessions"]);
  inspectorBackend2.registerEvent("Network.deviceBoundSessionEventOccurred", ["eventId", "site", "succeeded", "sessionId", "creationEventDetails", "refreshEventDetails", "terminationEventDetails", "challengeEventDetails"]);
  inspectorBackend2.registerCommand("Network.canClearBrowserCache");
  inspectorBackend2.registerCommand("Network.canClearBrowserCookies");
  inspectorBackend2.registerCommand("Network.canEmulateNetworkConditions");
  inspectorBackend2.registerCommand("Network.clearBrowserCache");
  inspectorBackend2.registerCommand("Network.clearBrowserCookies");
  inspectorBackend2.registerCommand("Network.deleteCookies");
  inspectorBackend2.registerCommand("Network.disable");
  inspectorBackend2.registerCommand("Network.emulateNetworkConditions");
  inspectorBackend2.registerCommand("Network.emulateNetworkConditionsByRule");
  inspectorBackend2.registerCommand("Network.overrideNetworkState");
  inspectorBackend2.registerCommand("Network.enable");
  inspectorBackend2.registerCommand("Network.configureDurableMessages");
  inspectorBackend2.registerCommand("Network.getAllCookies");
  inspectorBackend2.registerCommand("Network.getCertificate");
  inspectorBackend2.registerCommand("Network.getCookies");
  inspectorBackend2.registerCommand("Network.getResponseBody");
  inspectorBackend2.registerCommand("Network.getRequestPostData");
  inspectorBackend2.registerCommand("Network.replayXHR");
  inspectorBackend2.registerCommand("Network.searchInResponseBody");
  inspectorBackend2.registerCommand("Network.setBlockedURLs");
  inspectorBackend2.registerCommand("Network.setBypassServiceWorker");
  inspectorBackend2.registerCommand("Network.setCacheDisabled");
  inspectorBackend2.registerCommand("Network.setCookie");
  inspectorBackend2.registerCommand("Network.setCookies");
  inspectorBackend2.registerCommand("Network.setExtraHTTPHeaders");
  inspectorBackend2.registerCommand("Network.setAttachDebugStack");
  inspectorBackend2.registerCommand("Network.setUserAgentOverride");
  inspectorBackend2.registerCommand("Network.streamResourceContent");
  inspectorBackend2.registerCommand("Network.getSecurityIsolationStatus");
  inspectorBackend2.registerCommand("Network.enableReportingApi");
  inspectorBackend2.registerCommand("Network.enableDeviceBoundSessions");
  inspectorBackend2.registerCommand("Network.deleteDeviceBoundSession");
  inspectorBackend2.registerCommand("Network.fetchSchemefulSite");
  inspectorBackend2.registerCommand("Network.loadNetworkResource");
  inspectorBackend2.registerCommand("Network.setCookieControls");
  inspectorBackend2.registerEnum("Overlay.LineStylePattern", { Dashed: "dashed", Dotted: "dotted" });
  inspectorBackend2.registerEnum("Overlay.ContrastAlgorithm", { Aa: "aa", Aaa: "aaa", Apca: "apca" });
  inspectorBackend2.registerEnum("Overlay.ColorFormat", { Rgb: "rgb", Hsl: "hsl", Hwb: "hwb", Hex: "hex" });
  inspectorBackend2.registerEnum("Overlay.DisplayCutoutShape", { Pill: "pill", Notch: "notch", Circle: "circle", Rectangle: "rectangle" });
  inspectorBackend2.registerEnum("Overlay.InspectMode", { SearchForNode: "searchForNode", SearchForUAShadowDOM: "searchForUAShadowDOM", CaptureAreaScreenshot: "captureAreaScreenshot", None: "none" });
  inspectorBackend2.registerEvent("Overlay.inspectNodeRequested", ["backendNodeId", "modifiers"]);
  inspectorBackend2.registerEvent("Overlay.nodeHighlightRequested", ["nodeId"]);
  inspectorBackend2.registerEvent("Overlay.screenshotRequested", ["viewport"]);
  inspectorBackend2.registerEvent("Overlay.inspectPanelShowRequested", ["backendNodeId"]);
  inspectorBackend2.registerEvent("Overlay.inspectedElementWindowRestored", ["backendNodeId"]);
  inspectorBackend2.registerEvent("Overlay.inspectModeCanceled", []);
  inspectorBackend2.registerCommand("Overlay.disable");
  inspectorBackend2.registerCommand("Overlay.enable");
  inspectorBackend2.registerCommand("Overlay.getHighlightObjectForTest");
  inspectorBackend2.registerCommand("Overlay.getGridHighlightObjectsForTest");
  inspectorBackend2.registerCommand("Overlay.getSourceOrderHighlightObjectForTest");
  inspectorBackend2.registerCommand("Overlay.hideHighlight");
  inspectorBackend2.registerCommand("Overlay.highlightFrame");
  inspectorBackend2.registerCommand("Overlay.highlightNode");
  inspectorBackend2.registerCommand("Overlay.highlightQuad");
  inspectorBackend2.registerCommand("Overlay.highlightRect");
  inspectorBackend2.registerCommand("Overlay.highlightSourceOrder");
  inspectorBackend2.registerCommand("Overlay.setInspectMode");
  inspectorBackend2.registerCommand("Overlay.setShowAdHighlights");
  inspectorBackend2.registerCommand("Overlay.setPausedInDebuggerMessage");
  inspectorBackend2.registerCommand("Overlay.setShowDebugBorders");
  inspectorBackend2.registerCommand("Overlay.setShowFPSCounter");
  inspectorBackend2.registerCommand("Overlay.setShowGridOverlays");
  inspectorBackend2.registerCommand("Overlay.setShowFlexOverlays");
  inspectorBackend2.registerCommand("Overlay.setShowScrollSnapOverlays");
  inspectorBackend2.registerCommand("Overlay.setShowContainerQueryOverlays");
  inspectorBackend2.registerCommand("Overlay.setShowInspectedElementAnchor");
  inspectorBackend2.registerCommand("Overlay.setShowPaintRects");
  inspectorBackend2.registerCommand("Overlay.setShowLayoutShiftRegions");
  inspectorBackend2.registerCommand("Overlay.setShowScrollBottleneckRects");
  inspectorBackend2.registerCommand("Overlay.setShowHitTestBorders");
  inspectorBackend2.registerCommand("Overlay.setShowWebVitals");
  inspectorBackend2.registerCommand("Overlay.setShowViewportSizeOnResize");
  inspectorBackend2.registerCommand("Overlay.setShowHinge");
  inspectorBackend2.registerCommand("Overlay.setShowDisplayCutout");
  inspectorBackend2.registerCommand("Overlay.setShowIsolatedElements");
  inspectorBackend2.registerCommand("Overlay.setShowWindowControlsOverlay");
  inspectorBackend2.registerEnum("Page.AdFrameType", { None: "none", Child: "child", Root: "root" });
  inspectorBackend2.registerEnum("Page.AdFrameExplanation", { ParentIsAd: "ParentIsAd", CreatedByAdScript: "CreatedByAdScript", MatchedBlockingRule: "MatchedBlockingRule" });
  inspectorBackend2.registerEnum("Page.SecureContextType", { Secure: "Secure", SecureLocalhost: "SecureLocalhost", InsecureScheme: "InsecureScheme", InsecureAncestor: "InsecureAncestor" });
  inspectorBackend2.registerEnum("Page.CrossOriginIsolatedContextType", { Isolated: "Isolated", NotIsolated: "NotIsolated", NotIsolatedFeatureDisabled: "NotIsolatedFeatureDisabled" });
  inspectorBackend2.registerEnum("Page.GatedAPIFeatures", { SharedArrayBuffers: "SharedArrayBuffers", SharedArrayBuffersTransferAllowed: "SharedArrayBuffersTransferAllowed", PerformanceMeasureMemory: "PerformanceMeasureMemory", PerformanceProfile: "PerformanceProfile" });
  inspectorBackend2.registerEnum("Page.PermissionsPolicyFeature", { Accelerometer: "accelerometer", AllScreensCapture: "all-screens-capture", AmbientLightSensor: "ambient-light-sensor", AriaNotify: "aria-notify", Autofill: "autofill", Autoplay: "autoplay", Bluetooth: "bluetooth", Camera: "camera", CapturedSurfaceControl: "captured-surface-control", ChDpr: "ch-dpr", ChDeviceMemory: "ch-device-memory", ChDownlink: "ch-downlink", ChEct: "ch-ect", ChPrefersColorScheme: "ch-prefers-color-scheme", ChPrefersReducedMotion: "ch-prefers-reduced-motion", ChPrefersReducedTransparency: "ch-prefers-reduced-transparency", ChRtt: "ch-rtt", ChSaveData: "ch-save-data", ChUa: "ch-ua", ChUaArch: "ch-ua-arch", ChUaBitness: "ch-ua-bitness", ChUaHighEntropyValues: "ch-ua-high-entropy-values", ChUaPlatform: "ch-ua-platform", ChUaModel: "ch-ua-model", ChUaMobile: "ch-ua-mobile", ChUaFormFactors: "ch-ua-form-factors", ChUaFullVersion: "ch-ua-full-version", ChUaFullVersionList: "ch-ua-full-version-list", ChUaPlatformVersion: "ch-ua-platform-version", ChUaWow64: "ch-ua-wow64", ChViewportHeight: "ch-viewport-height", ChViewportWidth: "ch-viewport-width", ChWidth: "ch-width", ClipboardRead: "clipboard-read", ClipboardWrite: "clipboard-write", ComputePressure: "compute-pressure", ControlledFrame: "controlled-frame", CrossOriginIsolated: "cross-origin-isolated", CrossOriginStorage: "cross-origin-storage", DeferredFetch: "deferred-fetch", DeferredFetchMinimal: "deferred-fetch-minimal", DeviceAttributes: "device-attributes", DigitalCredentialsCreate: "digital-credentials-create", DigitalCredentialsGet: "digital-credentials-get", DirectSockets: "direct-sockets", DirectSocketsMulticast: "direct-sockets-multicast", DisplayCapture: "display-capture", DocumentDomain: "document-domain", EncryptedMedia: "encrypted-media", ExecutionWhileOutOfViewport: "execution-while-out-of-viewport", ExecutionWhileNotRendered: "execution-while-not-rendered", FocusWithoutUserActivation: "focus-without-user-activation", Fullscreen: "fullscreen", Frobulate: "frobulate", Gamepad: "gamepad", Geolocation: "geolocation", Gyroscope: "gyroscope", Haptics: "haptics", Hid: "hid", IdentityCredentialsGet: "identity-credentials-get", IdleDetection: "idle-detection", KeyboardMap: "keyboard-map", LanguageDetector: "language-detector", LanguageModel: "language-model", LocalFonts: "local-fonts", LocalNetwork: "local-network", LocalNetworkAccess: "local-network-access", LoopbackNetwork: "loopback-network", Magnetometer: "magnetometer", ManualText: "manual-text", MediaPlaybackWhileNotVisible: "media-playback-while-not-visible", Microphone: "microphone", Midi: "midi", Monetization: "monetization", OnDeviceSpeechRecognition: "on-device-speech-recognition", OtpCredentials: "otp-credentials", Payment: "payment", PictureInPicture: "picture-in-picture", PrivateStateTokenIssuance: "private-state-token-issuance", PrivateStateTokenRedemption: "private-state-token-redemption", PublickeyCredentialsCreate: "publickey-credentials-create", PublickeyCredentialsGet: "publickey-credentials-get", PublickeyCredentialsRemoteClientDataJson: "publickey-credentials-remote-client-data-json", Rewriter: "rewriter", ScreenWakeLock: "screen-wake-lock", SemanticEmbedder: "semantic-embedder", Serial: "serial", SmartCard: "smart-card", SpeakerSelection: "speaker-selection", StorageAccess: "storage-access", SubApps: "sub-apps", Summarizer: "summarizer", SyncXhr: "sync-xhr", ToolComposition: "tool-composition", Translator: "translator", UnboundedElement: "unbounded-element", Unload: "unload", Usb: "usb", UsbUnrestricted: "usb-unrestricted", VerticalScroll: "vertical-scroll", WebAppInstallation: "web-app-installation", Webnn: "webnn", WebPrinting: "web-printing", WebShare: "web-share", WindowManagement: "window-management", Writer: "writer", XrSpatialTracking: "xr-spatial-tracking" });
  inspectorBackend2.registerEnum("Page.PermissionsPolicyBlockReason", { Header: "Header", IframeAttribute: "IframeAttribute", InFencedFrameTree: "InFencedFrameTree", InIsolatedApp: "InIsolatedApp" });
  inspectorBackend2.registerEnum("Page.OriginTrialTokenStatus", { Success: "Success", NotSupported: "NotSupported", Insecure: "Insecure", Expired: "Expired", WrongOrigin: "WrongOrigin", InvalidSignature: "InvalidSignature", Malformed: "Malformed", WrongVersion: "WrongVersion", FeatureDisabled: "FeatureDisabled", TokenDisabled: "TokenDisabled", FeatureDisabledForUser: "FeatureDisabledForUser", UnknownTrial: "UnknownTrial" });
  inspectorBackend2.registerEnum("Page.OriginTrialStatus", { Enabled: "Enabled", ValidTokenNotProvided: "ValidTokenNotProvided", OSNotSupported: "OSNotSupported", TrialNotAllowed: "TrialNotAllowed" });
  inspectorBackend2.registerEnum("Page.OriginTrialUsageRestriction", { None: "None", Subset: "Subset" });
  inspectorBackend2.registerEnum("Page.TransitionType", { Link: "link", Typed: "typed", Address_bar: "address_bar", Auto_bookmark: "auto_bookmark", Auto_subframe: "auto_subframe", Manual_subframe: "manual_subframe", Generated: "generated", Auto_toplevel: "auto_toplevel", Form_submit: "form_submit", Reload: "reload", Keyword: "keyword", Keyword_generated: "keyword_generated", Other: "other" });
  inspectorBackend2.registerEnum("Page.DialogType", { Alert: "alert", Confirm: "confirm", Prompt: "prompt", Beforeunload: "beforeunload" });
  inspectorBackend2.registerEnum("Page.ClientNavigationReason", { AnchorClick: "anchorClick", FormSubmissionGet: "formSubmissionGet", FormSubmissionPost: "formSubmissionPost", HttpHeaderRefresh: "httpHeaderRefresh", InitialFrameNavigation: "initialFrameNavigation", MetaTagRefresh: "metaTagRefresh", Other: "other", PageBlockInterstitial: "pageBlockInterstitial", Reload: "reload", ScriptInitiated: "scriptInitiated" });
  inspectorBackend2.registerEnum("Page.ClientNavigationDisposition", { CurrentTab: "currentTab", NewTab: "newTab", NewWindow: "newWindow", Download: "download" });
  inspectorBackend2.registerEnum("Page.ReferrerPolicy", { NoReferrer: "noReferrer", NoReferrerWhenDowngrade: "noReferrerWhenDowngrade", Origin: "origin", OriginWhenCrossOrigin: "originWhenCrossOrigin", SameOrigin: "sameOrigin", StrictOrigin: "strictOrigin", StrictOriginWhenCrossOrigin: "strictOriginWhenCrossOrigin", UnsafeUrl: "unsafeUrl" });
  inspectorBackend2.registerEnum("Page.NavigationType", { Navigation: "Navigation", BackForwardCacheRestore: "BackForwardCacheRestore" });
  inspectorBackend2.registerEnum("Page.BackForwardCacheNotRestoredReason", { NotPrimaryMainFrame: "NotPrimaryMainFrame", BackForwardCacheDisabled: "BackForwardCacheDisabled", RelatedActiveContentsExist: "RelatedActiveContentsExist", HTTPStatusNotOK: "HTTPStatusNotOK", SchemeNotHTTPOrHTTPS: "SchemeNotHTTPOrHTTPS", Loading: "Loading", WasGrantedMediaAccess: "WasGrantedMediaAccess", DisableForRenderFrameHostCalled: "DisableForRenderFrameHostCalled", DomainNotAllowed: "DomainNotAllowed", HTTPMethodNotGET: "HTTPMethodNotGET", SubframeIsNavigating: "SubframeIsNavigating", Timeout: "Timeout", CacheLimit: "CacheLimit", JavaScriptExecution: "JavaScriptExecution", RendererProcessKilled: "RendererProcessKilled", RendererProcessCrashed: "RendererProcessCrashed", SchedulerTrackedFeatureUsed: "SchedulerTrackedFeatureUsed", ConflictingBrowsingInstance: "ConflictingBrowsingInstance", CacheFlushed: "CacheFlushed", ServiceWorkerVersionActivation: "ServiceWorkerVersionActivation", SessionRestored: "SessionRestored", ServiceWorkerPostMessage: "ServiceWorkerPostMessage", EnteredBackForwardCacheBeforeServiceWorkerHostAdded: "EnteredBackForwardCacheBeforeServiceWorkerHostAdded", RenderFrameHostReused_SameSite: "RenderFrameHostReused_SameSite", RenderFrameHostReused_CrossSite: "RenderFrameHostReused_CrossSite", ServiceWorkerClaim: "ServiceWorkerClaim", IgnoreEventAndEvict: "IgnoreEventAndEvict", HaveInnerContents: "HaveInnerContents", TimeoutPuttingInCache: "TimeoutPuttingInCache", BackForwardCacheDisabledByLowMemory: "BackForwardCacheDisabledByLowMemory", BackForwardCacheDisabledByCommandLine: "BackForwardCacheDisabledByCommandLine", NetworkRequestDatAPIpeDrainedAsBytesConsumer: "NetworkRequestDatapipeDrainedAsBytesConsumer", NetworkRequestRedirected: "NetworkRequestRedirected", NetworkRequestTimeout: "NetworkRequestTimeout", NetworkExceedsBufferLimit: "NetworkExceedsBufferLimit", NavigationCancelledWhileRestoring: "NavigationCancelledWhileRestoring", NotMostRecentNavigationEntry: "NotMostRecentNavigationEntry", BackForwardCacheDisabledForPrerender: "BackForwardCacheDisabledForPrerender", UserAgentOverrideDiffers: "UserAgentOverrideDiffers", ForegroundCacheLimit: "ForegroundCacheLimit", ForwardCacheDisabled: "ForwardCacheDisabled", BrowsingInstanceNotSwapped: "BrowsingInstanceNotSwapped", BackForwardCacheDisabledForDelegate: "BackForwardCacheDisabledForDelegate", UnloadHandlerExistsInMainFrame: "UnloadHandlerExistsInMainFrame", UnloadHandlerExistsInSubFrame: "UnloadHandlerExistsInSubFrame", ServiceWorkerUnregistration: "ServiceWorkerUnregistration", CacheControlNoStore: "CacheControlNoStore", CacheControlNoStoreCookieModified: "CacheControlNoStoreCookieModified", CacheControlNoStoreHTTPOnlyCookieModified: "CacheControlNoStoreHTTPOnlyCookieModified", NoResponseHead: "NoResponseHead", Unknown: "Unknown", ActivationNavigationsDisallowedForBug1234857: "ActivationNavigationsDisallowedForBug1234857", ErrorDocument: "ErrorDocument", FencedFramesEmbedder: "FencedFramesEmbedder", CookieDisabled: "CookieDisabled", HTTPAuthRequired: "HTTPAuthRequired", CookieFlushed: "CookieFlushed", BroadcastChannelOnMessage: "BroadcastChannelOnMessage", WebViewSettingsChanged: "WebViewSettingsChanged", WebViewJavaScriptObjectChanged: "WebViewJavaScriptObjectChanged", WebViewMessageListenerInjected: "WebViewMessageListenerInjected", WebViewSafeBrowsingAllowlistChanged: "WebViewSafeBrowsingAllowlistChanged", WebViewDocumentStartJavascriptChanged: "WebViewDocumentStartJavascriptChanged", WebSocket: "WebSocket", WebTransport: "WebTransport", WebRTC: "WebRTC", MainResourceHasCacheControlNoStore: "MainResourceHasCacheControlNoStore", MainResourceHasCacheControlNoCache: "MainResourceHasCacheControlNoCache", SubresourceHasCacheControlNoStore: "SubresourceHasCacheControlNoStore", SubresourceHasCacheControlNoCache: "SubresourceHasCacheControlNoCache", ContainsPlugins: "ContainsPlugins", DocumentLoaded: "DocumentLoaded", OutstandingNetworkRequestOthers: "OutstandingNetworkRequestOthers", RequestedMIDIPermission: "RequestedMIDIPermission", RequestedAudioCapturePermission: "RequestedAudioCapturePermission", RequestedVideoCapturePermission: "RequestedVideoCapturePermission", RequestedBackForwardCacheBlockedSensors: "RequestedBackForwardCacheBlockedSensors", RequestedBackgroundWorkPermission: "RequestedBackgroundWorkPermission", BroadcastChannel: "BroadcastChannel", WebXR: "WebXR", SharedWorker: "SharedWorker", SharedWorkerMessage: "SharedWorkerMessage", SharedWorkerWithNoActiveClient: "SharedWorkerWithNoActiveClient", WebLocks: "WebLocks", WebLocksContention: "WebLocksContention", WebHID: "WebHID", WebBluetooth: "WebBluetooth", WebShare: "WebShare", RequestedStorageAccessGrant: "RequestedStorageAccessGrant", WebNfc: "WebNfc", OutstandingNetworkRequestFetch: "OutstandingNetworkRequestFetch", OutstandingNetworkRequestXHR: "OutstandingNetworkRequestXHR", AppBanner: "AppBanner", Printing: "Printing", WebDatabase: "WebDatabase", PictureInPicture: "PictureInPicture", SpeechRecognizer: "SpeechRecognizer", IdleManager: "IdleManager", PaymentManager: "PaymentManager", SpeechSynthesis: "SpeechSynthesis", KeyboardLock: "KeyboardLock", WebOTPService: "WebOTPService", OutstandingNetworkRequestDirectSocket: "OutstandingNetworkRequestDirectSocket", InjectedJavascript: "InjectedJavascript", InjectedStyleSheet: "InjectedStyleSheet", KeepaliveRequest: "KeepaliveRequest", IndexedDBEvent: "IndexedDBEvent", Dummy: "Dummy", JsNetworkRequestReceivedCacheControlNoStoreResource: "JsNetworkRequestReceivedCacheControlNoStoreResource", WebRTCUsedWithCCNS: "WebRTCUsedWithCCNS", WebTransportUsedWithCCNS: "WebTransportUsedWithCCNS", WebSocketUsedWithCCNS: "WebSocketUsedWithCCNS", SmartCard: "SmartCard", LiveMediaStreamTrack: "LiveMediaStreamTrack", UnloadHandler: "UnloadHandler", ParserAborted: "ParserAborted", ContentSecurityHandler: "ContentSecurityHandler", ContentWebAuthenticationAPI: "ContentWebAuthenticationAPI", ContentFileChooser: "ContentFileChooser", ContentSerial: "ContentSerial", ContentFileSystemAccess: "ContentFileSystemAccess", ContentMediaDevicesDispatcherHost: "ContentMediaDevicesDispatcherHost", ContentWebBluetooth: "ContentWebBluetooth", ContentWebUSB: "ContentWebUSB", ContentMediaSessionService: "ContentMediaSessionService", ContentScreenReader: "ContentScreenReader", ContentDiscarded: "ContentDiscarded", EmbedderPopupBlockerTabHelper: "EmbedderPopupBlockerTabHelper", EmbedderSafeBrowsingTriggeredPopupBlocker: "EmbedderSafeBrowsingTriggeredPopupBlocker", EmbedderSafeBrowsingThreatDetails: "EmbedderSafeBrowsingThreatDetails", EmbedderAppBannerManager: "EmbedderAppBannerManager", EmbedderDomDistillerViewerSource: "EmbedderDomDistillerViewerSource", EmbedderDomDistillerSelfDeletingRequestDelegate: "EmbedderDomDistillerSelfDeletingRequestDelegate", EmbedderOomInterventionTabHelper: "EmbedderOomInterventionTabHelper", EmbedderOfflinePage: "EmbedderOfflinePage", EmbedderChromePasswordManagerClientBindCredentialManager: "EmbedderChromePasswordManagerClientBindCredentialManager", EmbedderPermissionRequestManager: "EmbedderPermissionRequestManager", EmbedderModalDialog: "EmbedderModalDialog", EmbedderExtensions: "EmbedderExtensions", EmbedderExtensionMessaging: "EmbedderExtensionMessaging", EmbedderExtensionMessagingForOpenPort: "EmbedderExtensionMessagingForOpenPort", EmbedderExtensionSentMessageToCachedFrame: "EmbedderExtensionSentMessageToCachedFrame", EmbedderExtensionFrame: "EmbedderExtensionFrame", EmbedderPrivilegedWebContents: "EmbedderPrivilegedWebContents", RequestedByWebViewClient: "RequestedByWebViewClient", PostMessageByWebViewClient: "PostMessageByWebViewClient", CacheControlNoStoreDeviceBoundSessionTerminated: "CacheControlNoStoreDeviceBoundSessionTerminated", CacheLimitPrunedOnModerateMemoryPressure: "CacheLimitPrunedOnModerateMemoryPressure", CacheLimitPrunedOnCriticalMemoryPressure: "CacheLimitPrunedOnCriticalMemoryPressure" });
  inspectorBackend2.registerEnum("Page.BackForwardCacheNotRestoredReasonType", { SupportPending: "SupportPending", PageSupportNeeded: "PageSupportNeeded", Circumstantial: "Circumstantial" });
  inspectorBackend2.registerEvent("Page.domContentEventFired", ["timestamp"]);
  inspectorBackend2.registerEnum("Page.FileChooserOpenedEventMode", { SelectSingle: "selectSingle", SelectMultiple: "selectMultiple" });
  inspectorBackend2.registerEnum("Page.FileChooserOpenedEventType", { OpenFile: "openFile", SaveFile: "saveFile", Directory: "directory" });
  inspectorBackend2.registerEvent("Page.fileChooserOpened", ["frameId", "mode", "backendNodeId", "type", "requestId"]);
  inspectorBackend2.registerEvent("Page.frameAttached", ["frameId", "parentFrameId", "stack"]);
  inspectorBackend2.registerEvent("Page.frameClearedScheduledNavigation", ["frameId"]);
  inspectorBackend2.registerEnum("Page.FrameDetachedEventReason", { Remove: "remove", Swap: "swap" });
  inspectorBackend2.registerEvent("Page.frameDetached", ["frameId", "reason"]);
  inspectorBackend2.registerEvent("Page.frameSubtreeWillBeDetached", ["frameId"]);
  inspectorBackend2.registerEvent("Page.frameNavigated", ["frame", "type"]);
  inspectorBackend2.registerEvent("Page.documentOpened", ["frame"]);
  inspectorBackend2.registerEvent("Page.frameResized", []);
  inspectorBackend2.registerEnum("Page.FrameStartedNavigatingEventNavigationType", { Reload: "reload", ReloadBypassingCache: "reloadBypassingCache", Restore: "restore", RestoreWithPost: "restoreWithPost", HistorySameDocument: "historySameDocument", HistoryDifferentDocument: "historyDifferentDocument", SameDocument: "sameDocument", DifferentDocument: "differentDocument" });
  inspectorBackend2.registerEvent("Page.frameStartedNavigating", ["frameId", "url", "loaderId", "navigationType"]);
  inspectorBackend2.registerEvent("Page.frameRequestedNavigation", ["frameId", "reason", "url", "disposition"]);
  inspectorBackend2.registerEvent("Page.frameScheduledNavigation", ["frameId", "delay", "reason", "url"]);
  inspectorBackend2.registerEvent("Page.frameStartedLoading", ["frameId"]);
  inspectorBackend2.registerEvent("Page.frameStoppedLoading", ["frameId"]);
  inspectorBackend2.registerEvent("Page.downloadWillBegin", ["frameId", "guid", "url", "suggestedFilename"]);
  inspectorBackend2.registerEnum("Page.DownloadProgressEventState", { InProgress: "inProgress", Completed: "completed", Canceled: "canceled" });
  inspectorBackend2.registerEvent("Page.downloadProgress", ["guid", "totalBytes", "receivedBytes", "state"]);
  inspectorBackend2.registerEvent("Page.interstitialHidden", []);
  inspectorBackend2.registerEvent("Page.interstitialShown", []);
  inspectorBackend2.registerEvent("Page.javascriptDialogClosed", ["frameId", "result", "userInput"]);
  inspectorBackend2.registerEvent("Page.javascriptDialogOpening", ["url", "frameId", "message", "type", "hasBrowserHandler", "defaultPrompt"]);
  inspectorBackend2.registerEvent("Page.lifecycleEvent", ["frameId", "loaderId", "name", "timestamp"]);
  inspectorBackend2.registerEvent("Page.backForwardCacheNotUsed", ["loaderId", "frameId", "notRestoredExplanations", "notRestoredExplanationsTree"]);
  inspectorBackend2.registerEvent("Page.loadEventFired", ["timestamp"]);
  inspectorBackend2.registerEnum("Page.NavigatedWithinDocumentEventNavigationType", { Fragment: "fragment", HistoryAPI: "historyApi", Other: "other" });
  inspectorBackend2.registerEvent("Page.navigatedWithinDocument", ["frameId", "url", "navigationType"]);
  inspectorBackend2.registerEvent("Page.screencastFrame", ["data", "metadata", "sessionId"]);
  inspectorBackend2.registerEvent("Page.screencastVisibilityChanged", ["visible"]);
  inspectorBackend2.registerEvent("Page.windowOpen", ["url", "windowName", "windowFeatures", "userGesture"]);
  inspectorBackend2.registerEvent("Page.compilationCacheProduced", ["url", "data"]);
  inspectorBackend2.registerCommand("Page.addScriptToEvaluateOnLoad");
  inspectorBackend2.registerCommand("Page.addScriptToEvaluateOnNewDocument");
  inspectorBackend2.registerCommand("Page.bringToFront");
  inspectorBackend2.registerEnum("Page.CaptureScreenshotRequestFormat", { Jpeg: "jpeg", Png: "png", Webp: "webp" });
  inspectorBackend2.registerCommand("Page.captureScreenshot");
  inspectorBackend2.registerEnum("Page.CaptureSnapshotRequestFormat", { MHTML: "mhtml" });
  inspectorBackend2.registerCommand("Page.captureSnapshot");
  inspectorBackend2.registerCommand("Page.clearDeviceMetricsOverride");
  inspectorBackend2.registerCommand("Page.clearDeviceOrientationOverride");
  inspectorBackend2.registerCommand("Page.clearGeolocationOverride");
  inspectorBackend2.registerCommand("Page.createIsolatedWorld");
  inspectorBackend2.registerCommand("Page.deleteCookie");
  inspectorBackend2.registerCommand("Page.disable");
  inspectorBackend2.registerCommand("Page.enable");
  inspectorBackend2.registerCommand("Page.getAppManifest");
  inspectorBackend2.registerCommand("Page.getInstallabilityErrors");
  inspectorBackend2.registerCommand("Page.getManifestIcons");
  inspectorBackend2.registerCommand("Page.getAppId");
  inspectorBackend2.registerCommand("Page.getSubApps");
  inspectorBackend2.registerCommand("Page.getSiblingSubApps");
  inspectorBackend2.registerCommand("Page.getAdScriptAncestry");
  inspectorBackend2.registerCommand("Page.getSpellCheckCustomDictionary");
  inspectorBackend2.registerCommand("Page.getFrameTree");
  inspectorBackend2.registerCommand("Page.getLayoutMetrics");
  inspectorBackend2.registerCommand("Page.getNavigationHistory");
  inspectorBackend2.registerCommand("Page.resetNavigationHistory");
  inspectorBackend2.registerCommand("Page.getResourceContent");
  inspectorBackend2.registerCommand("Page.getResourceTree");
  inspectorBackend2.registerCommand("Page.handleJavaScriptDialog");
  inspectorBackend2.registerCommand("Page.navigate");
  inspectorBackend2.registerCommand("Page.navigateToHistoryEntry");
  inspectorBackend2.registerEnum("Page.PrintToPDFRequestTransferMode", { ReturnAsBase64: "ReturnAsBase64", ReturnAsStream: "ReturnAsStream" });
  inspectorBackend2.registerCommand("Page.printToPDF");
  inspectorBackend2.registerCommand("Page.reload");
  inspectorBackend2.registerCommand("Page.removeScriptToEvaluateOnLoad");
  inspectorBackend2.registerCommand("Page.removeScriptToEvaluateOnNewDocument");
  inspectorBackend2.registerCommand("Page.screencastFrameAck");
  inspectorBackend2.registerCommand("Page.searchInResource");
  inspectorBackend2.registerCommand("Page.setAdBlockingEnabled");
  inspectorBackend2.registerCommand("Page.setBypassCSP");
  inspectorBackend2.registerCommand("Page.getPermissionsPolicyState");
  inspectorBackend2.registerCommand("Page.getOriginTrials");
  inspectorBackend2.registerCommand("Page.setDeviceMetricsOverride");
  inspectorBackend2.registerCommand("Page.setDeviceOrientationOverride");
  inspectorBackend2.registerCommand("Page.setFontFamilies");
  inspectorBackend2.registerCommand("Page.setFontSizes");
  inspectorBackend2.registerCommand("Page.setDocumentContent");
  inspectorBackend2.registerEnum("Page.SetDownloadBehaviorRequestBehavior", { Deny: "deny", Allow: "allow", Default: "default" });
  inspectorBackend2.registerCommand("Page.setDownloadBehavior");
  inspectorBackend2.registerCommand("Page.setGeolocationOverride");
  inspectorBackend2.registerCommand("Page.setLifecycleEventsEnabled");
  inspectorBackend2.registerEnum("Page.SetTouchEmulationEnabledRequestConfiguration", { Mobile: "mobile", Desktop: "desktop" });
  inspectorBackend2.registerCommand("Page.setTouchEmulationEnabled");
  inspectorBackend2.registerEnum("Page.StartScreencastRequestFormat", { Jpeg: "jpeg", Png: "png" });
  inspectorBackend2.registerCommand("Page.startScreencast");
  inspectorBackend2.registerEnum("Page.StartScreenRecordingRequestCaptureArea", { Target: "target", BrowserWindow: "browserWindow" });
  inspectorBackend2.registerEnum("Page.StartScreenRecordingRequestFormat", { Mp4: "mp4", Webm: "webm" });
  inspectorBackend2.registerCommand("Page.startScreenRecording");
  inspectorBackend2.registerCommand("Page.stopScreenRecording");
  inspectorBackend2.registerCommand("Page.stopLoading");
  inspectorBackend2.registerCommand("Page.crash");
  inspectorBackend2.registerCommand("Page.close");
  inspectorBackend2.registerEnum("Page.SetWebLifecycleStateRequestState", { Frozen: "frozen", Active: "active" });
  inspectorBackend2.registerCommand("Page.setWebLifecycleState");
  inspectorBackend2.registerCommand("Page.stopScreencast");
  inspectorBackend2.registerCommand("Page.produceCompilationCache");
  inspectorBackend2.registerCommand("Page.addCompilationCache");
  inspectorBackend2.registerCommand("Page.clearCompilationCache");
  inspectorBackend2.registerEnum("Page.SetSPCTransactionModeRequestMode", { None: "none", AutoAccept: "autoAccept", AutoChooseToAuthAnotherWay: "autoChooseToAuthAnotherWay", AutoReject: "autoReject", AutoOptOut: "autoOptOut" });
  inspectorBackend2.registerCommand("Page.setSPCTransactionMode");
  inspectorBackend2.registerEnum("Page.SetRPHRegistrationModeRequestMode", { None: "none", AutoAccept: "autoAccept", AutoReject: "autoReject" });
  inspectorBackend2.registerCommand("Page.setRPHRegistrationMode");
  inspectorBackend2.registerCommand("Page.generateTestReport");
  inspectorBackend2.registerCommand("Page.waitForDebugger");
  inspectorBackend2.registerEnum("Page.SetInterceptFileChooserDialogRequestMode", { Handle: "handle", Cancel: "cancel" });
  inspectorBackend2.registerCommand("Page.setInterceptFileChooserDialog");
  inspectorBackend2.registerEnum("Page.HandleFileChooserRequestAction", { Accept: "accept", Cancel: "cancel" });
  inspectorBackend2.registerCommand("Page.handleFileChooser");
  inspectorBackend2.registerCommand("Page.setPrerenderingAllowed");
  inspectorBackend2.registerCommand("Page.getAnnotatedPageContent");
  inspectorBackend2.registerCommand("Page.setInputVisualization");
  inspectorBackend2.registerEvent("Performance.metrics", ["metrics", "title"]);
  inspectorBackend2.registerCommand("Performance.disable");
  inspectorBackend2.registerEnum("Performance.EnableRequestTimeDomain", { TimeTicks: "timeTicks", ThreadTicks: "threadTicks" });
  inspectorBackend2.registerCommand("Performance.enable");
  inspectorBackend2.registerEnum("Performance.SetTimeDomainRequestTimeDomain", { TimeTicks: "timeTicks", ThreadTicks: "threadTicks" });
  inspectorBackend2.registerCommand("Performance.setTimeDomain");
  inspectorBackend2.registerCommand("Performance.getMetrics");
  inspectorBackend2.registerEnum("Preload.RuleSetErrorType", { SourceIsNotJsonObject: "SourceIsNotJsonObject", InvalidRulesSkipped: "InvalidRulesSkipped", InvalidRulesetLevelTag: "InvalidRulesetLevelTag" });
  inspectorBackend2.registerEnum("Preload.SpeculationAction", { Prefetch: "Prefetch", Prerender: "Prerender", PrerenderUntilScript: "PrerenderUntilScript" });
  inspectorBackend2.registerEnum("Preload.SpeculationTargetHint", { Blank: "Blank", Self: "Self" });
  inspectorBackend2.registerEnum("Preload.PrerenderFinalStatus", { Activated: "Activated", Destroyed: "Destroyed", LowEndDevice: "LowEndDevice", InvalidSchemeRedirect: "InvalidSchemeRedirect", InvalidSchemeNavigation: "InvalidSchemeNavigation", NavigationRequestBlockedByCsp: "NavigationRequestBlockedByCsp", MojoBinderPolicy: "MojoBinderPolicy", RendererProcessCrashed: "RendererProcessCrashed", RendererProcessKilled: "RendererProcessKilled", Download: "Download", TriggerDestroyed: "TriggerDestroyed", NavigationNotCommitted: "NavigationNotCommitted", NavigationBadHttpStatus: "NavigationBadHttpStatus", ClientCertRequested: "ClientCertRequested", NavigationRequestNetworkError: "NavigationRequestNetworkError", CancelAllHostsForTesting: "CancelAllHostsForTesting", DidFailLoad: "DidFailLoad", Stop: "Stop", SslCertificateError: "SslCertificateError", LoginAuthRequested: "LoginAuthRequested", UaChangeRequiresReload: "UaChangeRequiresReload", BlockedByClient: "BlockedByClient", AudioOutputDeviceRequested: "AudioOutputDeviceRequested", MixedContent: "MixedContent", TriggerBackgrounded: "TriggerBackgrounded", MemoryLimitExceeded: "MemoryLimitExceeded", DataSaverEnabled: "DataSaverEnabled", TriggerUrlHasEffectiveUrl: "TriggerUrlHasEffectiveUrl", ActivatedBeforeStarted: "ActivatedBeforeStarted", InactivePageRestriction: "InactivePageRestriction", StartFailed: "StartFailed", TimeoutBackgrounded: "TimeoutBackgrounded", CrossSiteRedirectInInitialNavigation: "CrossSiteRedirectInInitialNavigation", CrossSiteNavigationInInitialNavigation: "CrossSiteNavigationInInitialNavigation", SameSiteCrossOriginRedirectNotOptInInInitialNavigation: "SameSiteCrossOriginRedirectNotOptInInInitialNavigation", SameSiteCrossOriginNavigationNotOptInInInitialNavigation: "SameSiteCrossOriginNavigationNotOptInInInitialNavigation", ActivationNavigationParameterMismatch: "ActivationNavigationParameterMismatch", ActivatedInBackground: "ActivatedInBackground", EmbedderHostDisallowed: "EmbedderHostDisallowed", ActivationNavigationDestroyedBeforeSuccess: "ActivationNavigationDestroyedBeforeSuccess", TabClosedByUserGesture: "TabClosedByUserGesture", TabClosedWithoutUserGesture: "TabClosedWithoutUserGesture", PrimaryMainFrameRendererProcessCrashed: "PrimaryMainFrameRendererProcessCrashed", PrimaryMainFrameRendererProcessKilled: "PrimaryMainFrameRendererProcessKilled", ActivationFramePolicyNotCompatible: "ActivationFramePolicyNotCompatible", PreloadingDisabled: "PreloadingDisabled", BatterySaverEnabled: "BatterySaverEnabled", ActivatedDuringMainFrameNavigation: "ActivatedDuringMainFrameNavigation", PreloadingUnsupportedByWebContents: "PreloadingUnsupportedByWebContents", CrossSiteRedirectInMainFrameNavigation: "CrossSiteRedirectInMainFrameNavigation", CrossSiteNavigationInMainFrameNavigation: "CrossSiteNavigationInMainFrameNavigation", SameSiteCrossOriginRedirectNotOptInInMainFrameNavigation: "SameSiteCrossOriginRedirectNotOptInInMainFrameNavigation", SameSiteCrossOriginNavigationNotOptInInMainFrameNavigation: "SameSiteCrossOriginNavigationNotOptInInMainFrameNavigation", MemoryPressureOnTrigger: "MemoryPressureOnTrigger", MemoryPressureAfterTriggered: "MemoryPressureAfterTriggered", PrerenderingDisabledByDevTools: "PrerenderingDisabledByDevTools", SpeculationRuleRemoved: "SpeculationRuleRemoved", ActivatedWithAuxiliaryBrowsingContexts: "ActivatedWithAuxiliaryBrowsingContexts", MaxNumOfRunningEagerPrerendersExceeded: "MaxNumOfRunningEagerPrerendersExceeded", MaxNumOfRunningNonEagerPrerendersExceeded: "MaxNumOfRunningNonEagerPrerendersExceeded", MaxNumOfRunningEmbedderPrerendersExceeded: "MaxNumOfRunningEmbedderPrerendersExceeded", PrerenderingUrlHasEffectiveUrl: "PrerenderingUrlHasEffectiveUrl", RedirectedPrerenderingUrlHasEffectiveUrl: "RedirectedPrerenderingUrlHasEffectiveUrl", ActivationUrlHasEffectiveUrl: "ActivationUrlHasEffectiveUrl", JavaScriptInterfaceAdded: "JavaScriptInterfaceAdded", JavaScriptInterfaceRemoved: "JavaScriptInterfaceRemoved", AllPrerenderingCanceled: "AllPrerenderingCanceled", WindowClosed: "WindowClosed", SlowNetwork: "SlowNetwork", OtherPrerenderedPageActivated: "OtherPrerenderedPageActivated", V8OptimizerDisabled: "V8OptimizerDisabled", PrerenderFailedDuringPrefetch: "PrerenderFailedDuringPrefetch", BrowsingDataRemoved: "BrowsingDataRemoved", PrerenderHostReused: "PrerenderHostReused", FormSubmitWhenPrerendering: "FormSubmitWhenPrerendering", CrossDocumentRestart: "CrossDocumentRestart", PrefetchFailedCrossOriginSubframe: "PrefetchFailedCrossOriginSubframe", UnexpectedMainFrameNavigation: "UnexpectedMainFrameNavigation", AudioOutput: "AudioOutput" });
  inspectorBackend2.registerEnum("Preload.PreloadingStatus", { Pending: "Pending", Running: "Running", Ready: "Ready", Success: "Success", Failure: "Failure", NotSupported: "NotSupported" });
  inspectorBackend2.registerEnum("Preload.PrefetchStatus", { PrefetchAllowed: "PrefetchAllowed", PrefetchFailedIneligibleRedirect: "PrefetchFailedIneligibleRedirect", PrefetchFailedInvalidRedirect: "PrefetchFailedInvalidRedirect", PrefetchFailedMIMENotSupported: "PrefetchFailedMIMENotSupported", PrefetchFailedNetError: "PrefetchFailedNetError", PrefetchFailedNon2XX: "PrefetchFailedNon2XX", PrefetchEvictedAfterBrowsingDataRemoved: "PrefetchEvictedAfterBrowsingDataRemoved", PrefetchEvictedAfterCandidateRemoved: "PrefetchEvictedAfterCandidateRemoved", PrefetchEvictedForNewerPrefetch: "PrefetchEvictedForNewerPrefetch", PrefetchHeldback: "PrefetchHeldback", PrefetchIneligibleRetryAfter: "PrefetchIneligibleRetryAfter", PrefetchIsPrivacyDecoy: "PrefetchIsPrivacyDecoy", PrefetchIsStale: "PrefetchIsStale", PrefetchNotEligibleBlockedByConnectionAllowlist: "PrefetchNotEligibleBlockedByConnectionAllowlist", PrefetchNotEligibleBrowserContextOffTheRecord: "PrefetchNotEligibleBrowserContextOffTheRecord", PrefetchNotEligibleCrossOrigin: "PrefetchNotEligibleCrossOrigin", PrefetchNotEligibleDataSaverEnabled: "PrefetchNotEligibleDataSaverEnabled", PrefetchNotEligibleExistingProxy: "PrefetchNotEligibleExistingProxy", PrefetchNotEligibleHostIsNonUnique: "PrefetchNotEligibleHostIsNonUnique", PrefetchNotEligibleNonDefaultStoragePartition: "PrefetchNotEligibleNonDefaultStoragePartition", PrefetchNotEligibleSameSiteCrossOriginPrefetchRequiredProxy: "PrefetchNotEligibleSameSiteCrossOriginPrefetchRequiredProxy", PrefetchNotEligibleSchemeIsNotHttps: "PrefetchNotEligibleSchemeIsNotHttps", PrefetchNotEligibleUserHasCookies: "PrefetchNotEligibleUserHasCookies", PrefetchNotEligibleUserHasServiceWorker: "PrefetchNotEligibleUserHasServiceWorker", PrefetchNotEligibleUserHasServiceWorkerNoFetchHandler: "PrefetchNotEligibleUserHasServiceWorkerNoFetchHandler", PrefetchNotEligibleRedirectFromServiceWorker: "PrefetchNotEligibleRedirectFromServiceWorker", PrefetchNotEligibleRedirectToServiceWorker: "PrefetchNotEligibleRedirectToServiceWorker", PrefetchNotEligibleBatterySaverEnabled: "PrefetchNotEligibleBatterySaverEnabled", PrefetchNotEligiblePreloadingDisabled: "PrefetchNotEligiblePreloadingDisabled", PrefetchNotFinishedInTime: "PrefetchNotFinishedInTime", PrefetchNotStarted: "PrefetchNotStarted", PrefetchNotUsedCookiesChanged: "PrefetchNotUsedCookiesChanged", PrefetchProxyNotAvailable: "PrefetchProxyNotAvailable", PrefetchResponseUsed: "PrefetchResponseUsed", PrefetchSuccessfulButNotUsed: "PrefetchSuccessfulButNotUsed", PrefetchNotUsedProbeFailed: "PrefetchNotUsedProbeFailed", PrefetchCancelledOnUserNavigation: "PrefetchCancelledOnUserNavigation" });
  inspectorBackend2.registerEvent("Preload.ruleSetUpdated", ["ruleSet"]);
  inspectorBackend2.registerEvent("Preload.ruleSetRemoved", ["id"]);
  inspectorBackend2.registerEvent("Preload.preloadEnabledStateUpdated", ["disabledByPreference", "disabledByDataSaver", "disabledByBatterySaver", "disabledByHoldbackPrefetchSpeculationRules", "disabledByHoldbackPrerenderSpeculationRules"]);
  inspectorBackend2.registerEvent("Preload.prefetchStatusUpdated", ["key", "pipelineId", "initiatingFrameId", "prefetchUrl", "status", "prefetchStatus", "requestId"]);
  inspectorBackend2.registerEvent("Preload.prerenderStatusUpdated", ["key", "pipelineId", "status", "effectiveAction", "prerenderStatus", "disallowedMojoInterface", "mismatchedHeaders"]);
  inspectorBackend2.registerEvent("Preload.preloadingAttemptSourcesUpdated", ["loaderId", "preloadingAttemptSources"]);
  inspectorBackend2.registerCommand("Preload.enable");
  inspectorBackend2.registerCommand("Preload.disable");
  inspectorBackend2.registerEnum("Security.MixedContentType", { Blockable: "blockable", OptionallyBlockable: "optionally-blockable", None: "none" });
  inspectorBackend2.registerEnum("Security.SecurityState", { Unknown: "unknown", Neutral: "neutral", Insecure: "insecure", Secure: "secure", Info: "info", InsecureBroken: "insecure-broken" });
  inspectorBackend2.registerEnum("Security.SafetyTipStatus", { BadReputation: "badReputation", Lookalike: "lookalike" });
  inspectorBackend2.registerEnum("Security.CertificateErrorAction", { Continue: "continue", Cancel: "cancel" });
  inspectorBackend2.registerEvent("Security.certificateError", ["eventId", "errorType", "requestURL"]);
  inspectorBackend2.registerEvent("Security.visibleSecurityStateChanged", ["visibleSecurityState"]);
  inspectorBackend2.registerEvent("Security.securityStateChanged", ["securityState", "schemeIsCryptographic", "explanations", "insecureContentStatus", "summary"]);
  inspectorBackend2.registerCommand("Security.disable");
  inspectorBackend2.registerCommand("Security.enable");
  inspectorBackend2.registerCommand("Security.setIgnoreCertificateErrors");
  inspectorBackend2.registerCommand("Security.handleCertificateError");
  inspectorBackend2.registerCommand("Security.setOverrideCertificateErrors");
  inspectorBackend2.registerEnum("ServiceWorker.ServiceWorkerVersionRunningStatus", { Stopped: "stopped", Starting: "starting", Running: "running", Stopping: "stopping" });
  inspectorBackend2.registerEnum("ServiceWorker.ServiceWorkerVersionStatus", { New: "new", Installing: "installing", Installed: "installed", Activating: "activating", Activated: "activated", Redundant: "redundant" });
  inspectorBackend2.registerEnum("ServiceWorker.ServiceWorkerRouterSourceType", { Cache: "cache", FetchEvent: "fetchEvent", Network: "network", RaceNetworkAndFetchHandler: "raceNetworkAndFetchHandler", RaceNetworkAndCache: "raceNetworkAndCache", SourceDict: "sourceDict" });
  inspectorBackend2.registerEvent("ServiceWorker.workerErrorReported", ["errorMessage"]);
  inspectorBackend2.registerEvent("ServiceWorker.workerRegistrationUpdated", ["registrations"]);
  inspectorBackend2.registerEvent("ServiceWorker.workerVersionUpdated", ["versions"]);
  inspectorBackend2.registerCommand("ServiceWorker.deliverPushMessage");
  inspectorBackend2.registerCommand("ServiceWorker.disable");
  inspectorBackend2.registerCommand("ServiceWorker.dispatchSyncEvent");
  inspectorBackend2.registerCommand("ServiceWorker.dispatchPeriodicSyncEvent");
  inspectorBackend2.registerCommand("ServiceWorker.enable");
  inspectorBackend2.registerCommand("ServiceWorker.setForceUpdateOnPageLoad");
  inspectorBackend2.registerCommand("ServiceWorker.skipWaiting");
  inspectorBackend2.registerCommand("ServiceWorker.startWorker");
  inspectorBackend2.registerCommand("ServiceWorker.stopAllWorkers");
  inspectorBackend2.registerCommand("ServiceWorker.stopWorker");
  inspectorBackend2.registerCommand("ServiceWorker.unregister");
  inspectorBackend2.registerCommand("ServiceWorker.updateRegistration");
  inspectorBackend2.registerEnum("Storage.StorageType", { Cookies: "cookies", File_systems: "file_systems", Indexeddb: "indexeddb", Local_storage: "local_storage", Shader_cache: "shader_cache", Websql: "websql", Service_workers: "service_workers", Cache_storage: "cache_storage", Storage_buckets: "storage_buckets", All: "all", Other: "other" });
  inspectorBackend2.registerEnum("Storage.StorageBucketsDurability", { Relaxed: "relaxed", Strict: "strict" });
  inspectorBackend2.registerEvent("Storage.cacheStorageContentUpdated", ["origin", "storageKey", "bucketId", "cacheName"]);
  inspectorBackend2.registerEvent("Storage.cacheStorageListUpdated", ["origin", "storageKey", "bucketId"]);
  inspectorBackend2.registerEvent("Storage.indexedDBContentUpdated", ["origin", "storageKey", "bucketId", "databaseName", "objectStoreName"]);
  inspectorBackend2.registerEvent("Storage.indexedDBListUpdated", ["origin", "storageKey", "bucketId"]);
  inspectorBackend2.registerEvent("Storage.storageBucketCreatedOrUpdated", ["bucketInfo"]);
  inspectorBackend2.registerEvent("Storage.storageBucketDeleted", ["bucketId"]);
  inspectorBackend2.registerEvent("Storage.privateVerificationTokensUpdated", []);
  inspectorBackend2.registerCommand("Storage.getStorageKeyForFrame");
  inspectorBackend2.registerCommand("Storage.getStorageKey");
  inspectorBackend2.registerCommand("Storage.clearDataForOrigin");
  inspectorBackend2.registerCommand("Storage.clearDataForStorageKey");
  inspectorBackend2.registerCommand("Storage.getCookies");
  inspectorBackend2.registerCommand("Storage.setCookies");
  inspectorBackend2.registerCommand("Storage.clearCookies");
  inspectorBackend2.registerCommand("Storage.getUsageAndQuota");
  inspectorBackend2.registerCommand("Storage.overrideQuotaForOrigin");
  inspectorBackend2.registerCommand("Storage.trackCacheStorageForOrigin");
  inspectorBackend2.registerCommand("Storage.trackCacheStorageForStorageKey");
  inspectorBackend2.registerCommand("Storage.trackIndexedDBForOrigin");
  inspectorBackend2.registerCommand("Storage.trackIndexedDBForStorageKey");
  inspectorBackend2.registerCommand("Storage.untrackCacheStorageForOrigin");
  inspectorBackend2.registerCommand("Storage.untrackCacheStorageForStorageKey");
  inspectorBackend2.registerCommand("Storage.untrackIndexedDBForOrigin");
  inspectorBackend2.registerCommand("Storage.untrackIndexedDBForStorageKey");
  inspectorBackend2.registerCommand("Storage.getTrustTokens");
  inspectorBackend2.registerCommand("Storage.clearTrustTokens");
  inspectorBackend2.registerCommand("Storage.getPrivateVerificationTokens");
  inspectorBackend2.registerCommand("Storage.getPrivateVerificationTokensIssuerConfigs");
  inspectorBackend2.registerCommand("Storage.clearPrivateVerificationTokens");
  inspectorBackend2.registerCommand("Storage.deletePrivateVerificationToken");
  inspectorBackend2.registerCommand("Storage.setPrivateVerificationTokensTracking");
  inspectorBackend2.registerCommand("Storage.setStorageBucketTracking");
  inspectorBackend2.registerCommand("Storage.deleteStorageBucket");
  inspectorBackend2.registerCommand("Storage.runBounceTrackingMitigations");
  inspectorBackend2.registerEnum("SystemInfo.SubsamplingFormat", { Yuv420: "yuv420", Yuv422: "yuv422", Yuv444: "yuv444" });
  inspectorBackend2.registerEnum("SystemInfo.ImageType", { Jpeg: "jpeg", Webp: "webp", Unknown: "unknown" });
  inspectorBackend2.registerEnum("SystemInfo.ScrollbarType", { Overlay: "overlay", Classic: "classic", Default: "default" });
  inspectorBackend2.registerCommand("SystemInfo.getInfo");
  inspectorBackend2.registerCommand("SystemInfo.getFeatureState");
  inspectorBackend2.registerCommand("SystemInfo.getSupportedScrollbarTypes");
  inspectorBackend2.registerCommand("SystemInfo.getProcessInfo");
  inspectorBackend2.registerEnum("Target.WindowState", { Normal: "normal", Minimized: "minimized", Maximized: "maximized", Fullscreen: "fullscreen" });
  inspectorBackend2.registerEvent("Target.attachedToTarget", ["sessionId", "targetInfo", "waitingForDebugger"]);
  inspectorBackend2.registerEvent("Target.detachedFromTarget", ["sessionId", "targetId"]);
  inspectorBackend2.registerEvent("Target.receivedMessageFromTarget", ["sessionId", "message", "targetId"]);
  inspectorBackend2.registerEvent("Target.targetCreated", ["targetInfo"]);
  inspectorBackend2.registerEvent("Target.targetDestroyed", ["targetId"]);
  inspectorBackend2.registerEvent("Target.targetCrashed", ["targetId", "status", "errorCode"]);
  inspectorBackend2.registerEvent("Target.targetInfoChanged", ["targetInfo"]);
  inspectorBackend2.registerCommand("Target.activateTarget");
  inspectorBackend2.registerCommand("Target.loadTarget");
  inspectorBackend2.registerCommand("Target.attachToTarget");
  inspectorBackend2.registerCommand("Target.attachToBrowserTarget");
  inspectorBackend2.registerCommand("Target.closeTarget");
  inspectorBackend2.registerCommand("Target.exposeDevToolsProtocol");
  inspectorBackend2.registerCommand("Target.createBrowserContext");
  inspectorBackend2.registerCommand("Target.getBrowserContexts");
  inspectorBackend2.registerCommand("Target.createTarget");
  inspectorBackend2.registerCommand("Target.detachFromTarget");
  inspectorBackend2.registerCommand("Target.disposeBrowserContext");
  inspectorBackend2.registerCommand("Target.getTargetInfo");
  inspectorBackend2.registerCommand("Target.getTargets");
  inspectorBackend2.registerCommand("Target.sendMessageToTarget");
  inspectorBackend2.registerCommand("Target.setAutoAttach");
  inspectorBackend2.registerCommand("Target.autoAttachRelated");
  inspectorBackend2.registerCommand("Target.setDiscoverTargets");
  inspectorBackend2.registerCommand("Target.setRemoteLocations");
  inspectorBackend2.registerCommand("Target.getDevToolsTarget");
  inspectorBackend2.registerCommand("Target.openDevTools");
  inspectorBackend2.registerEnum("Tracing.TraceConfigRecordMode", { RecordUntilFull: "recordUntilFull", RecordContinuously: "recordContinuously", RecordAsMuchAsPossible: "recordAsMuchAsPossible", EchoToConsole: "echoToConsole" });
  inspectorBackend2.registerEnum("Tracing.StreamFormat", { Json: "json", Proto: "proto" });
  inspectorBackend2.registerEnum("Tracing.StreamCompression", { None: "none", Gzip: "gzip" });
  inspectorBackend2.registerEnum("Tracing.MemoryDumpLevelOfDetail", { Background: "background", Light: "light", Detailed: "detailed" });
  inspectorBackend2.registerEnum("Tracing.TracingBackend", { Auto: "auto", Chrome: "chrome", System: "system" });
  inspectorBackend2.registerEvent("Tracing.bufferUsage", ["percentFull", "eventCount", "value"]);
  inspectorBackend2.registerEvent("Tracing.dataCollected", ["value"]);
  inspectorBackend2.registerEvent("Tracing.tracingComplete", ["dataLossOccurred", "stream", "traceFormat", "streamCompression"]);
  inspectorBackend2.registerCommand("Tracing.clone");
  inspectorBackend2.registerCommand("Tracing.end");
  inspectorBackend2.registerCommand("Tracing.flush");
  inspectorBackend2.registerCommand("Tracing.getCategories");
  inspectorBackend2.registerCommand("Tracing.getTrackEventDescriptor");
  inspectorBackend2.registerCommand("Tracing.recordClockSyncMarker");
  inspectorBackend2.registerCommand("Tracing.requestMemoryDump");
  inspectorBackend2.registerEnum("Tracing.StartRequestTransferMode", { ReportEvents: "ReportEvents", ReturnAsStream: "ReturnAsStream" });
  inspectorBackend2.registerCommand("Tracing.start");
  inspectorBackend2.registerEnum("WebAudio.ContextType", { Realtime: "realtime", Offline: "offline" });
  inspectorBackend2.registerEnum("WebAudio.ContextState", { Suspended: "suspended", Running: "running", Closed: "closed", Interrupted: "interrupted" });
  inspectorBackend2.registerEnum("WebAudio.ChannelCountMode", { ClampedMax: "clamped-max", Explicit: "explicit", Max: "max" });
  inspectorBackend2.registerEnum("WebAudio.ChannelInterpretation", { Discrete: "discrete", Speakers: "speakers" });
  inspectorBackend2.registerEnum("WebAudio.AutomationRate", { ARate: "a-rate", KRate: "k-rate" });
  inspectorBackend2.registerEvent("WebAudio.contextCreated", ["context"]);
  inspectorBackend2.registerEvent("WebAudio.contextWillBeDestroyed", ["contextId"]);
  inspectorBackend2.registerEvent("WebAudio.contextChanged", ["context"]);
  inspectorBackend2.registerEvent("WebAudio.audioListenerCreated", ["listener"]);
  inspectorBackend2.registerEvent("WebAudio.audioListenerWillBeDestroyed", ["contextId", "listenerId"]);
  inspectorBackend2.registerEvent("WebAudio.audioNodeCreated", ["node"]);
  inspectorBackend2.registerEvent("WebAudio.audioNodeWillBeDestroyed", ["contextId", "nodeId"]);
  inspectorBackend2.registerEvent("WebAudio.audioParamCreated", ["param"]);
  inspectorBackend2.registerEvent("WebAudio.audioParamWillBeDestroyed", ["contextId", "nodeId", "paramId"]);
  inspectorBackend2.registerEvent("WebAudio.nodesConnected", ["contextId", "sourceId", "destinationId", "sourceOutputIndex", "destinationInputIndex"]);
  inspectorBackend2.registerEvent("WebAudio.nodesDisconnected", ["contextId", "sourceId", "destinationId", "sourceOutputIndex", "destinationInputIndex"]);
  inspectorBackend2.registerEvent("WebAudio.nodeParamConnected", ["contextId", "sourceId", "destinationId", "sourceOutputIndex"]);
  inspectorBackend2.registerEvent("WebAudio.nodeParamDisconnected", ["contextId", "sourceId", "destinationId", "sourceOutputIndex"]);
  inspectorBackend2.registerCommand("WebAudio.enable");
  inspectorBackend2.registerCommand("WebAudio.disable");
  inspectorBackend2.registerCommand("WebAudio.getRealtimeData");
  inspectorBackend2.registerEnum("WebAuthn.AuthenticatorProtocol", { U2f: "u2f", Ctap2: "ctap2" });
  inspectorBackend2.registerEnum("WebAuthn.Ctap2Version", { Ctap2_0: "ctap2_0", Ctap2_1: "ctap2_1", Ctap2_2: "ctap2_2" });
  inspectorBackend2.registerEnum("WebAuthn.AuthenticatorTransport", { Usb: "usb", Nfc: "nfc", Ble: "ble", Cable: "cable", Hybrid: "hybrid", SmartCard: "smart-card", Internal: "internal" });
  inspectorBackend2.registerEvent("WebAuthn.credentialAdded", ["authenticatorId", "credential"]);
  inspectorBackend2.registerEvent("WebAuthn.credentialDeleted", ["authenticatorId", "credentialId"]);
  inspectorBackend2.registerEvent("WebAuthn.credentialUpdated", ["authenticatorId", "credential"]);
  inspectorBackend2.registerEvent("WebAuthn.credentialAsserted", ["authenticatorId", "credential"]);
  inspectorBackend2.registerCommand("WebAuthn.enable");
  inspectorBackend2.registerCommand("WebAuthn.disable");
  inspectorBackend2.registerCommand("WebAuthn.addVirtualAuthenticator");
  inspectorBackend2.registerCommand("WebAuthn.setResponseOverrideBits");
  inspectorBackend2.registerCommand("WebAuthn.removeVirtualAuthenticator");
  inspectorBackend2.registerCommand("WebAuthn.addCredential");
  inspectorBackend2.registerCommand("WebAuthn.getCredential");
  inspectorBackend2.registerCommand("WebAuthn.getCredentials");
  inspectorBackend2.registerCommand("WebAuthn.removeCredential");
  inspectorBackend2.registerCommand("WebAuthn.clearCredentials");
  inspectorBackend2.registerCommand("WebAuthn.setUserVerified");
  inspectorBackend2.registerCommand("WebAuthn.setAutomaticPresenceSimulation");
  inspectorBackend2.registerCommand("WebAuthn.setCredentialProperties");
  inspectorBackend2.registerEnum("WebMCP.InvocationStatus", { Completed: "Completed", Canceled: "Canceled", Error: "Error" });
  inspectorBackend2.registerEvent("WebMCP.toolsAdded", ["tools"]);
  inspectorBackend2.registerEvent("WebMCP.toolsRemoved", ["tools"]);
  inspectorBackend2.registerEvent("WebMCP.toolInvoked", ["frameId", "invocationId", "input", "toolName", "toolId"]);
  inspectorBackend2.registerEvent("WebMCP.toolResponded", ["invocationId", "status", "output", "errorText", "exception"]);
  inspectorBackend2.registerCommand("WebMCP.enable");
  inspectorBackend2.registerCommand("WebMCP.disable");
  inspectorBackend2.registerCommand("WebMCP.invokeTool");
  inspectorBackend2.registerCommand("WebMCP.cancelInvocation");
  inspectorBackend2.registerEnum("Debugger.ScopeType", { Global: "global", Local: "local", With: "with", Closure: "closure", Catch: "catch", Block: "block", Script: "script", Eval: "eval", Module: "module", WasmExpressionStack: "wasm-expression-stack" });
  inspectorBackend2.registerEnum("Debugger.ScopeEmptyReason", { NoVariables: "no-variables", AllUnavailable: "all-unavailable" });
  inspectorBackend2.registerEnum("Debugger.BreakLocationType", { DebuggerStatement: "debuggerStatement", Call: "call", Return: "return" });
  inspectorBackend2.registerEnum("Debugger.ScriptLanguage", { JavaScript: "JavaScript", WebAssembly: "WebAssembly" });
  inspectorBackend2.registerEnum("Debugger.DebugSymbolsType", { SourceMap: "SourceMap", EmbeddedDWARF: "EmbeddedDWARF", ExternalDWARF: "ExternalDWARF" });
  inspectorBackend2.registerEvent("Debugger.breakpointResolved", ["breakpointId", "location"]);
  inspectorBackend2.registerEnum("Debugger.PausedEventReason", { Ambiguous: "ambiguous", Assert: "assert", CSPViolation: "CSPViolation", DebugCommand: "debugCommand", DOM: "DOM", EventListener: "EventListener", Exception: "exception", Instrumentation: "instrumentation", OOM: "OOM", Other: "other", PromiseRejection: "promiseRejection", XHR: "XHR", Step: "step" });
  inspectorBackend2.registerEvent("Debugger.paused", ["callFrames", "reason", "data", "hitBreakpoints", "asyncStackTrace", "asyncStackTraceId", "asyncCallStackTraceId"]);
  inspectorBackend2.registerEvent("Debugger.resumed", []);
  inspectorBackend2.registerEvent("Debugger.scriptFailedToParse", ["scriptId", "url", "startLine", "startColumn", "endLine", "endColumn", "executionContextId", "hash", "buildId", "executionContextAuxData", "sourceMapURL", "hasSourceURL", "isModule", "length", "stackTrace", "codeOffset", "scriptLanguage", "embedderName"]);
  inspectorBackend2.registerEvent("Debugger.scriptParsed", ["scriptId", "url", "startLine", "startColumn", "endLine", "endColumn", "executionContextId", "hash", "buildId", "executionContextAuxData", "isLiveEdit", "sourceMapURL", "hasSourceURL", "isModule", "length", "stackTrace", "codeOffset", "scriptLanguage", "debugSymbols", "embedderName", "resolvedBreakpoints"]);
  inspectorBackend2.registerEnum("Debugger.ContinueToLocationRequestTargetCallFrames", { Any: "any", Current: "current" });
  inspectorBackend2.registerCommand("Debugger.continueToLocation");
  inspectorBackend2.registerCommand("Debugger.disable");
  inspectorBackend2.registerCommand("Debugger.enable");
  inspectorBackend2.registerCommand("Debugger.evaluateOnCallFrame");
  inspectorBackend2.registerCommand("Debugger.getPossibleBreakpoints");
  inspectorBackend2.registerCommand("Debugger.getScopeChain");
  inspectorBackend2.registerCommand("Debugger.getScriptSource");
  inspectorBackend2.registerCommand("Debugger.disassembleWasmModule");
  inspectorBackend2.registerCommand("Debugger.nextWasmDisassemblyChunk");
  inspectorBackend2.registerCommand("Debugger.getWasmBytecode");
  inspectorBackend2.registerCommand("Debugger.getStackTrace");
  inspectorBackend2.registerCommand("Debugger.pause");
  inspectorBackend2.registerCommand("Debugger.pauseOnAsyncCall");
  inspectorBackend2.registerCommand("Debugger.removeBreakpoint");
  inspectorBackend2.registerEnum("Debugger.RestartFrameRequestMode", { StepInto: "StepInto" });
  inspectorBackend2.registerCommand("Debugger.restartFrame");
  inspectorBackend2.registerCommand("Debugger.resume");
  inspectorBackend2.registerCommand("Debugger.searchInContent");
  inspectorBackend2.registerCommand("Debugger.setAsyncCallStackDepth");
  inspectorBackend2.registerCommand("Debugger.setBlackboxExecutionContexts");
  inspectorBackend2.registerCommand("Debugger.setBlackboxPatterns");
  inspectorBackend2.registerCommand("Debugger.setBlackboxedRanges");
  inspectorBackend2.registerCommand("Debugger.setBreakpoint");
  inspectorBackend2.registerEnum("Debugger.SetInstrumentationBreakpointRequestInstrumentation", { BeforeScriptExecution: "beforeScriptExecution", BeforeScriptWithSourceMapExecution: "beforeScriptWithSourceMapExecution" });
  inspectorBackend2.registerCommand("Debugger.setInstrumentationBreakpoint");
  inspectorBackend2.registerCommand("Debugger.setBreakpointByUrl");
  inspectorBackend2.registerCommand("Debugger.setBreakpointOnFunctionCall");
  inspectorBackend2.registerCommand("Debugger.setBreakpointsActive");
  inspectorBackend2.registerEnum("Debugger.SetPauseOnExceptionsRequestState", { None: "none", Caught: "caught", Uncaught: "uncaught", All: "all" });
  inspectorBackend2.registerCommand("Debugger.setPauseOnExceptions");
  inspectorBackend2.registerCommand("Debugger.setReturnValue");
  inspectorBackend2.registerCommand("Debugger.setScriptSource");
  inspectorBackend2.registerCommand("Debugger.setSkipAllPauses");
  inspectorBackend2.registerCommand("Debugger.setVariableValue");
  inspectorBackend2.registerCommand("Debugger.stepInto");
  inspectorBackend2.registerCommand("Debugger.stepOut");
  inspectorBackend2.registerCommand("Debugger.stepOver");
  inspectorBackend2.registerEvent("HeapProfiler.addHeapSnapshotChunk", ["chunk"]);
  inspectorBackend2.registerEvent("HeapProfiler.heapStatsUpdate", ["statsUpdate"]);
  inspectorBackend2.registerEvent("HeapProfiler.lastSeenObjectId", ["lastSeenObjectId", "timestamp"]);
  inspectorBackend2.registerEvent("HeapProfiler.reportHeapSnapshotProgress", ["done", "total", "finished"]);
  inspectorBackend2.registerEvent("HeapProfiler.resetProfiles", []);
  inspectorBackend2.registerCommand("HeapProfiler.addInspectedHeapObject");
  inspectorBackend2.registerCommand("HeapProfiler.collectGarbage");
  inspectorBackend2.registerCommand("HeapProfiler.disable");
  inspectorBackend2.registerCommand("HeapProfiler.enable");
  inspectorBackend2.registerCommand("HeapProfiler.getHeapObjectId");
  inspectorBackend2.registerCommand("HeapProfiler.getObjectByHeapObjectId");
  inspectorBackend2.registerCommand("HeapProfiler.getSamplingProfile");
  inspectorBackend2.registerCommand("HeapProfiler.startSampling");
  inspectorBackend2.registerCommand("HeapProfiler.startTrackingHeapObjects");
  inspectorBackend2.registerCommand("HeapProfiler.stopSampling");
  inspectorBackend2.registerCommand("HeapProfiler.stopTrackingHeapObjects");
  inspectorBackend2.registerCommand("HeapProfiler.takeHeapSnapshot");
  inspectorBackend2.registerEvent("Profiler.consoleProfileFinished", ["id", "location", "profile", "title"]);
  inspectorBackend2.registerEvent("Profiler.consoleProfileStarted", ["id", "location", "title"]);
  inspectorBackend2.registerEvent("Profiler.preciseCoverageDeltaUpdate", ["timestamp", "occasion", "result"]);
  inspectorBackend2.registerCommand("Profiler.disable");
  inspectorBackend2.registerCommand("Profiler.enable");
  inspectorBackend2.registerCommand("Profiler.getBestEffortCoverage");
  inspectorBackend2.registerCommand("Profiler.setSamplingInterval");
  inspectorBackend2.registerCommand("Profiler.start");
  inspectorBackend2.registerCommand("Profiler.startPreciseCoverage");
  inspectorBackend2.registerCommand("Profiler.stop");
  inspectorBackend2.registerCommand("Profiler.stopPreciseCoverage");
  inspectorBackend2.registerCommand("Profiler.takePreciseCoverage");
  inspectorBackend2.registerEnum("Runtime.SerializationOptionsSerialization", { Deep: "deep", Json: "json", IdOnly: "idOnly" });
  inspectorBackend2.registerEnum("Runtime.DeepSerializedValueType", { Undefined: "undefined", Null: "null", String: "string", Number: "number", Boolean: "boolean", Bigint: "bigint", Regexp: "regexp", Date: "date", Symbol: "symbol", Array: "array", Object: "object", Function: "function", Map: "map", Set: "set", Weakmap: "weakmap", Weakset: "weakset", Error: "error", Proxy: "proxy", Promise: "promise", Typedarray: "typedarray", Arraybuffer: "arraybuffer", Node: "node", Window: "window", Generator: "generator" });
  inspectorBackend2.registerEnum("Runtime.RemoteObjectType", { Object: "object", Function: "function", Undefined: "undefined", String: "string", Number: "number", Boolean: "boolean", Symbol: "symbol", Bigint: "bigint" });
  inspectorBackend2.registerEnum("Runtime.RemoteObjectSubtype", { Array: "array", Null: "null", Node: "node", Regexp: "regexp", Date: "date", Map: "map", Set: "set", Weakmap: "weakmap", Weakset: "weakset", Iterator: "iterator", Generator: "generator", Error: "error", Proxy: "proxy", Promise: "promise", Typedarray: "typedarray", Arraybuffer: "arraybuffer", Dataview: "dataview", Webassemblymemory: "webassemblymemory", Wasmvalue: "wasmvalue", Deferredmodule: "deferredmodule", Trustedtype: "trustedtype" });
  inspectorBackend2.registerEnum("Runtime.ObjectPreviewType", { Object: "object", Function: "function", Undefined: "undefined", String: "string", Number: "number", Boolean: "boolean", Symbol: "symbol", Bigint: "bigint" });
  inspectorBackend2.registerEnum("Runtime.ObjectPreviewSubtype", { Array: "array", Null: "null", Node: "node", Regexp: "regexp", Date: "date", Map: "map", Set: "set", Weakmap: "weakmap", Weakset: "weakset", Iterator: "iterator", Generator: "generator", Error: "error", Proxy: "proxy", Promise: "promise", Typedarray: "typedarray", Arraybuffer: "arraybuffer", Dataview: "dataview", Webassemblymemory: "webassemblymemory", Wasmvalue: "wasmvalue", Deferredmodule: "deferredmodule", Trustedtype: "trustedtype" });
  inspectorBackend2.registerEnum("Runtime.PropertyPreviewType", { Object: "object", Function: "function", Undefined: "undefined", String: "string", Number: "number", Boolean: "boolean", Symbol: "symbol", Accessor: "accessor", Bigint: "bigint" });
  inspectorBackend2.registerEnum("Runtime.PropertyPreviewSubtype", { Array: "array", Null: "null", Node: "node", Regexp: "regexp", Date: "date", Map: "map", Set: "set", Weakmap: "weakmap", Weakset: "weakset", Iterator: "iterator", Generator: "generator", Error: "error", Proxy: "proxy", Promise: "promise", Typedarray: "typedarray", Arraybuffer: "arraybuffer", Dataview: "dataview", Webassemblymemory: "webassemblymemory", Wasmvalue: "wasmvalue", Deferredmodule: "deferredmodule", Trustedtype: "trustedtype" });
  inspectorBackend2.registerEvent("Runtime.bindingCalled", ["name", "payload", "executionContextId"]);
  inspectorBackend2.registerEnum("Runtime.ConsoleAPICalledEventType", { Log: "log", Debug: "debug", Info: "info", Error: "error", Warning: "warning", Dir: "dir", DirXML: "dirxml", Table: "table", Trace: "trace", Clear: "clear", StartGroup: "startGroup", StartGroupCollapsed: "startGroupCollapsed", EndGroup: "endGroup", Assert: "assert", Profile: "profile", ProfileEnd: "profileEnd", Count: "count", TimeEnd: "timeEnd" });
  inspectorBackend2.registerEvent("Runtime.consoleAPICalled", ["type", "args", "executionContextId", "timestamp", "stackTrace", "context"]);
  inspectorBackend2.registerEvent("Runtime.exceptionRevoked", ["reason", "exceptionId"]);
  inspectorBackend2.registerEvent("Runtime.exceptionThrown", ["timestamp", "exceptionDetails"]);
  inspectorBackend2.registerEvent("Runtime.executionContextCreated", ["context"]);
  inspectorBackend2.registerEvent("Runtime.executionContextDestroyed", ["executionContextId", "executionContextUniqueId"]);
  inspectorBackend2.registerEvent("Runtime.executionContextsCleared", []);
  inspectorBackend2.registerEvent("Runtime.inspectRequested", ["object", "hints", "executionContextId"]);
  inspectorBackend2.registerCommand("Runtime.awaitPromise");
  inspectorBackend2.registerCommand("Runtime.callFunctionOn");
  inspectorBackend2.registerCommand("Runtime.compileScript");
  inspectorBackend2.registerCommand("Runtime.disable");
  inspectorBackend2.registerCommand("Runtime.discardConsoleEntries");
  inspectorBackend2.registerCommand("Runtime.enable");
  inspectorBackend2.registerCommand("Runtime.evaluate");
  inspectorBackend2.registerCommand("Runtime.getIsolateId");
  inspectorBackend2.registerCommand("Runtime.getHeapUsage");
  inspectorBackend2.registerCommand("Runtime.getProperties");
  inspectorBackend2.registerCommand("Runtime.globalLexicalScopeNames");
  inspectorBackend2.registerCommand("Runtime.queryObjects");
  inspectorBackend2.registerCommand("Runtime.releaseObject");
  inspectorBackend2.registerCommand("Runtime.releaseObjectGroup");
  inspectorBackend2.registerCommand("Runtime.runIfWaitingForDebugger");
  inspectorBackend2.registerCommand("Runtime.runScript");
  inspectorBackend2.registerCommand("Runtime.setAsyncCallStackDepth");
  inspectorBackend2.registerCommand("Runtime.setCustomObjectFormatterEnabled");
  inspectorBackend2.registerCommand("Runtime.setMaxCallStackSizeToCapture");
  inspectorBackend2.registerCommand("Runtime.terminateExecution");
  inspectorBackend2.registerCommand("Runtime.addBinding");
  inspectorBackend2.registerCommand("Runtime.removeBinding");
  inspectorBackend2.registerCommand("Runtime.getExceptionDetails");
}

// ../../front_end/core/protocol_client/InspectorBackend.ts
var splitQualifiedName = (string) => {
  const [domain, eventName] = string.split(".");
  return [domain, eventName];
};
var qualifyName = (domain, name) => {
  return `${domain}.${name}`;
};
var InspectorBackend = class {
  agentPrototypes = /* @__PURE__ */ new Map();
  #eventParameterNamesForDomain = /* @__PURE__ */ new Map();
  enumMap = /* @__PURE__ */ new Map();
  constructor() {
    globalThis.Protocol ||= {};
    registerCommands(this);
  }
  #getOrCreateEventParameterNamesForDomain(domain) {
    let map = this.#eventParameterNamesForDomain.get(domain);
    if (!map) {
      map = /* @__PURE__ */ new Map();
      this.#eventParameterNamesForDomain.set(domain, map);
    }
    return map;
  }
  getOrCreateEventParameterNamesForDomainForTesting(domain) {
    return this.#getOrCreateEventParameterNamesForDomain(domain);
  }
  getEventParameterNames() {
    return this.#eventParameterNamesForDomain;
  }
  static reportProtocolError(error, messageObject) {
    console.error(error + ": " + JSON.stringify(messageObject));
  }
  static reportProtocolWarning(error, messageObject) {
    console.warn(error + ": " + JSON.stringify(messageObject));
  }
  #agentPrototype(domain) {
    let prototype = this.agentPrototypes.get(domain);
    if (!prototype) {
      prototype = new AgentPrototype(domain);
      this.agentPrototypes.set(domain, prototype);
    }
    return prototype;
  }
  registerCommand(method) {
    const [domain, command] = splitQualifiedName(method);
    this.#agentPrototype(domain).registerCommand(command);
  }
  registerEnum(type, values) {
    const [domain, name] = splitQualifiedName(type);
    if (!globalThis.Protocol[domain]) {
      globalThis.Protocol[domain] = {};
    }
    globalThis.Protocol[domain][name] = values;
    this.enumMap.set(type, values);
  }
  registerEvent(eventName, params) {
    const domain = eventName.split(".")[0];
    const eventParameterNames = this.#getOrCreateEventParameterNamesForDomain(domain);
    eventParameterNames.set(eventName, params);
  }
};
var test = {
  /**
   * This will get called for every protocol message.
   * ProtocolClient.test.dumpProtocol = console.log
   */
  dumpProtocol: null,
  /**
   * Sends a raw message over main connection.
   * ProtocolClient.test.sendRawMessage('Page.enable', {}, console.log)
   */
  sendRawMessage: null,
  /**
   * Set to true to not log any errors.
   */
  suppressRequestErrors: false,
  /**
   * Set to get notified about any messages sent over protocol.
   */
  onMessageSent: null,
  /**
   * Set to get notified about any messages received over protocol.
   */
  onMessageReceived: null,
  /**
   * Runs a function when no protocol activity is present.
   * ProtocolClient.test.deprecatedRunAfterPendingDispatches(() => console.log('done'))
   */
  deprecatedRunAfterPendingDispatches: null
};
var SessionRouter = class {
  #connection;
  #sessions = /* @__PURE__ */ new Map();
  constructor(connection) {
    this.#connection = connection;
    this.#connection.observe(this);
  }
  registerSession(target, sessionId) {
    this.#sessions.set(sessionId, { target });
  }
  unregisterSession(sessionId) {
    const session = this.#sessions.get(sessionId);
    if (!session) {
      return;
    }
    if (this.#connection instanceof DevToolsCDPConnection) {
      this.#connection.resolvePendingCalls(sessionId);
    }
    this.#sessions.delete(sessionId);
  }
  onDisconnect(reason) {
    const session = this.#sessions.get("");
    if (session) {
      session.target.dispose(reason);
    }
  }
  onEvent(event) {
    const sessionId = event.sessionId || "";
    const session = this.#sessions.get(sessionId);
    session?.target.dispatch(event);
  }
  get connection() {
    return this.#connection;
  }
};
var TargetBase = class {
  sessionId;
  #router;
  #agents = /* @__PURE__ */ new Map();
  #dispatchers = /* @__PURE__ */ new Map();
  constructor(parentTarget, sessionId, connection) {
    this.sessionId = sessionId;
    if (parentTarget && !sessionId) {
      throw new Error("Specifying a parent target requires a session ID");
    }
    let router;
    if (parentTarget && parentTarget.#router) {
      router = parentTarget.#router;
    } else if (connection) {
      router = new SessionRouter(connection);
    } else {
      router = new SessionRouter(new DevToolsCDPConnection(ConnectionTransport.getFactory()()));
    }
    this.#router = router;
    router.registerSession(this, this.sessionId);
    for (const [domain, agentPrototype] of inspectorBackend.agentPrototypes) {
      const agent = Object.create(agentPrototype);
      agent.target = this;
      this.#agents.set(domain, agent);
    }
    for (const [domain, eventParameterNames] of inspectorBackend.getEventParameterNames().entries()) {
      this.#dispatchers.set(domain, new DispatcherManager(eventParameterNames));
    }
  }
  dispatch(eventMessage) {
    const [domainName, method] = splitQualifiedName(eventMessage.method);
    const dispatcher = this.#dispatchers.get(domainName);
    if (!dispatcher) {
      InspectorBackend.reportProtocolError(
        `Protocol Error: the message ${eventMessage.method} is for non-existing domain '${domainName}'`,
        eventMessage
      );
      return;
    }
    dispatcher.dispatch(method, eventMessage);
  }
  dispose(_reason) {
    if (!this.#router) {
      return;
    }
    this.#router.unregisterSession(this.sessionId);
    this.#router = null;
  }
  isDisposed() {
    return !this.#router;
  }
  router() {
    return this.#router;
  }
  // Agent accessors, keep alphabetically sorted.
  /**
   * Make sure that `Domain` is only ever instantiated with one protocol domain
   * name, because if `Domain` allows multiple domains, the type is unsound.
   */
  #getAgent(domain) {
    const agent = this.#agents.get(domain);
    if (!agent) {
      throw new Error("Accessing undefined agent");
    }
    return agent;
  }
  accessibilityAgent() {
    return this.#getAgent("Accessibility");
  }
  animationAgent() {
    return this.#getAgent("Animation");
  }
  auditsAgent() {
    return this.#getAgent("Audits");
  }
  autofillAgent() {
    return this.#getAgent("Autofill");
  }
  adsAgent() {
    return this.#getAgent("Ads");
  }
  browserAgent() {
    return this.#getAgent("Browser");
  }
  backgroundServiceAgent() {
    return this.#getAgent("BackgroundService");
  }
  cacheStorageAgent() {
    return this.#getAgent("CacheStorage");
  }
  crashReportContextAgent() {
    return this.#getAgent("CrashReportContext");
  }
  cssAgent() {
    return this.#getAgent("CSS");
  }
  debuggerAgent() {
    return this.#getAgent("Debugger");
  }
  deviceOrientationAgent() {
    return this.#getAgent("DeviceOrientation");
  }
  domAgent() {
    return this.#getAgent("DOM");
  }
  domdebuggerAgent() {
    return this.#getAgent("DOMDebugger");
  }
  domsnapshotAgent() {
    return this.#getAgent("DOMSnapshot");
  }
  domstorageAgent() {
    return this.#getAgent("DOMStorage");
  }
  emulationAgent() {
    return this.#getAgent("Emulation");
  }
  eventBreakpointsAgent() {
    return this.#getAgent("EventBreakpoints");
  }
  extensionsAgent() {
    return this.#getAgent("Extensions");
  }
  fetchAgent() {
    return this.#getAgent("Fetch");
  }
  heapProfilerAgent() {
    return this.#getAgent("HeapProfiler");
  }
  indexedDBAgent() {
    return this.#getAgent("IndexedDB");
  }
  inputAgent() {
    return this.#getAgent("Input");
  }
  ioAgent() {
    return this.#getAgent("IO");
  }
  inspectorAgent() {
    return this.#getAgent("Inspector");
  }
  layerTreeAgent() {
    return this.#getAgent("LayerTree");
  }
  logAgent() {
    return this.#getAgent("Log");
  }
  mediaAgent() {
    return this.#getAgent("Media");
  }
  memoryAgent() {
    return this.#getAgent("Memory");
  }
  networkAgent() {
    return this.#getAgent("Network");
  }
  overlayAgent() {
    return this.#getAgent("Overlay");
  }
  pageAgent() {
    return this.#getAgent("Page");
  }
  preloadAgent() {
    return this.#getAgent("Preload");
  }
  profilerAgent() {
    return this.#getAgent("Profiler");
  }
  performanceAgent() {
    return this.#getAgent("Performance");
  }
  runtimeAgent() {
    return this.#getAgent("Runtime");
  }
  securityAgent() {
    return this.#getAgent("Security");
  }
  serviceWorkerAgent() {
    return this.#getAgent("ServiceWorker");
  }
  storageAgent() {
    return this.#getAgent("Storage");
  }
  systemInfo() {
    return this.#getAgent("SystemInfo");
  }
  targetAgent() {
    return this.#getAgent("Target");
  }
  tracingAgent() {
    return this.#getAgent("Tracing");
  }
  webAudioAgent() {
    return this.#getAgent("WebAudio");
  }
  webAuthnAgent() {
    return this.#getAgent("WebAuthn");
  }
  webMCPAgent() {
    return this.#getAgent("WebMCP");
  }
  // Dispatcher registration and de-registration, keep alphabetically sorted.
  /**
   * Make sure that `Domain` is only ever instantiated with one protocol domain
   * name, because if `Domain` allows multiple domains, the type is unsound.
   */
  #registerDispatcher(domain, dispatcher) {
    const manager = this.#dispatchers.get(domain);
    if (!manager) {
      return;
    }
    manager.addDomainDispatcher(dispatcher);
  }
  /**
   * Make sure that `Domain` is only ever instantiated with one protocol domain
   * name, because if `Domain` allows multiple domains, the type is unsound.
   */
  #unregisterDispatcher(domain, dispatcher) {
    const manager = this.#dispatchers.get(domain);
    if (!manager) {
      return;
    }
    manager.removeDomainDispatcher(dispatcher);
  }
  registerAccessibilityDispatcher(dispatcher) {
    this.#registerDispatcher("Accessibility", dispatcher);
  }
  registerAutofillDispatcher(dispatcher) {
    this.#registerDispatcher("Autofill", dispatcher);
  }
  registerAnimationDispatcher(dispatcher) {
    this.#registerDispatcher("Animation", dispatcher);
  }
  registerAuditsDispatcher(dispatcher) {
    this.#registerDispatcher("Audits", dispatcher);
  }
  registerCSSDispatcher(dispatcher) {
    this.#registerDispatcher("CSS", dispatcher);
  }
  registerBackgroundServiceDispatcher(dispatcher) {
    this.#registerDispatcher("BackgroundService", dispatcher);
  }
  registerDebuggerDispatcher(dispatcher) {
    this.#registerDispatcher("Debugger", dispatcher);
  }
  unregisterDebuggerDispatcher(dispatcher) {
    this.#unregisterDispatcher("Debugger", dispatcher);
  }
  registerDOMDispatcher(dispatcher) {
    this.#registerDispatcher("DOM", dispatcher);
  }
  registerDOMStorageDispatcher(dispatcher) {
    this.#registerDispatcher("DOMStorage", dispatcher);
  }
  registerEmulationDispatcher(dispatcher) {
    this.#registerDispatcher("Emulation", dispatcher);
  }
  registerFetchDispatcher(dispatcher) {
    this.#registerDispatcher("Fetch", dispatcher);
  }
  registerHeapProfilerDispatcher(dispatcher) {
    this.#registerDispatcher("HeapProfiler", dispatcher);
  }
  registerInspectorDispatcher(dispatcher) {
    this.#registerDispatcher("Inspector", dispatcher);
  }
  registerLayerTreeDispatcher(dispatcher) {
    this.#registerDispatcher("LayerTree", dispatcher);
  }
  registerLogDispatcher(dispatcher) {
    this.#registerDispatcher("Log", dispatcher);
  }
  registerMediaDispatcher(dispatcher) {
    this.#registerDispatcher("Media", dispatcher);
  }
  registerNetworkDispatcher(dispatcher) {
    this.#registerDispatcher("Network", dispatcher);
  }
  registerOverlayDispatcher(dispatcher) {
    this.#registerDispatcher("Overlay", dispatcher);
  }
  registerPageDispatcher(dispatcher) {
    this.#registerDispatcher("Page", dispatcher);
  }
  registerPreloadDispatcher(dispatcher) {
    this.#registerDispatcher("Preload", dispatcher);
  }
  registerProfilerDispatcher(dispatcher) {
    this.#registerDispatcher("Profiler", dispatcher);
  }
  registerRuntimeDispatcher(dispatcher) {
    this.#registerDispatcher("Runtime", dispatcher);
  }
  registerSecurityDispatcher(dispatcher) {
    this.#registerDispatcher("Security", dispatcher);
  }
  registerServiceWorkerDispatcher(dispatcher) {
    this.#registerDispatcher("ServiceWorker", dispatcher);
  }
  registerStorageDispatcher(dispatcher) {
    this.#registerDispatcher("Storage", dispatcher);
  }
  registerTargetDispatcher(dispatcher) {
    this.#registerDispatcher("Target", dispatcher);
  }
  registerTracingDispatcher(dispatcher) {
    this.#registerDispatcher("Tracing", dispatcher);
  }
  registerWebAudioDispatcher(dispatcher) {
    this.#registerDispatcher("WebAudio", dispatcher);
  }
  registerWebAuthnDispatcher(dispatcher) {
    this.#registerDispatcher("WebAuthn", dispatcher);
  }
  registerWebMCPDispatcher(dispatcher) {
    this.#registerDispatcher("WebMCP", dispatcher);
  }
};
var IGNORED_ERRORS = /* @__PURE__ */ new Set([
  -32016 /* DEVTOOLS_REHYDRATION_ERROR */,
  -32015 /* DEVTOOLS_STUB_ERROR */,
  -32e3 /* SERVER_ERROR */,
  -32001 /* SESSION_NOT_FOUND */
]);
var AgentPrototype = class {
  description = "";
  domain;
  target;
  constructor(domain) {
    this.domain = domain;
  }
  registerCommand(methodName) {
    const domainAndMethod = qualifyName(this.domain, methodName);
    function invoke(request = {}) {
      return invokeCommand(this.target, domainAndMethod, request);
    }
    this["invoke_" + methodName] = invoke;
  }
};
function invokeCommand(target, method, request) {
  const connection = target.router()?.connection;
  if (!connection) {
    return Promise.resolve(
      { result: null, getError: () => `Connection is closed, can't dispatch pending call to ${method}` }
    );
  }
  return connection.send(method, request, target.sessionId).then((response) => {
    if ("error" in response && response.error) {
      if (!test.suppressRequestErrors && !IGNORED_ERRORS.has(response.error.code)) {
        console.error("Request " + method + " failed. " + JSON.stringify(response.error));
      }
      return { getError: () => response.error.message };
    }
    if ("result" in response) {
      return { ...response.result, getError: () => void 0 };
    }
    return {
      getError: () => `Command ${method} returned neither result nor an error, params: ${JSON.stringify(request, void 0, 2)}`
    };
  });
}
var DispatcherManager = class {
  #eventArgs;
  #dispatchers = [];
  constructor(eventArgs) {
    this.#eventArgs = eventArgs;
  }
  addDomainDispatcher(dispatcher) {
    this.#dispatchers.push(dispatcher);
  }
  removeDomainDispatcher(dispatcher) {
    const index = this.#dispatchers.indexOf(dispatcher);
    if (index === -1) {
      return;
    }
    this.#dispatchers.splice(index, 1);
  }
  dispatch(event, messageObject) {
    if (!this.#dispatchers.length) {
      return;
    }
    if (!this.#eventArgs.has(messageObject.method)) {
      InspectorBackend.reportProtocolWarning(
        `Protocol Warning: Attempted to dispatch an unspecified event '${messageObject.method}'`,
        messageObject
      );
      return;
    }
    for (let index = 0; index < this.#dispatchers.length; ++index) {
      const dispatcher = this.#dispatchers[index];
      if (event in dispatcher) {
        const f = dispatcher[event];
        f.call(dispatcher, messageObject.params);
      }
    }
  }
};
var inspectorBackend = new InspectorBackend();

// ../../front_end/core/protocol_client/DevToolsCDPConnection.ts
var DevToolsCDPConnection = class {
  #transport;
  #lastMessageId = 1;
  #callbacks = /* @__PURE__ */ new Map();
  #observers = /* @__PURE__ */ new Set();
  constructor(transport) {
    this.#transport = transport;
    test.sendRawMessage = this.#sendRawMessageForTesting.bind(this);
    this.#transport.setOnMessage(this.#onMessage.bind(this));
    this.#transport.setOnDisconnect((reason) => {
      this.#observers.forEach((observer) => observer.onDisconnect(reason));
    });
  }
  observe(observer) {
    this.#observers.add(observer);
  }
  unobserve(observer) {
    this.#observers.delete(observer);
  }
  send(method, params, sessionId) {
    const messageId = ++this.#lastMessageId;
    const messageObject = {
      id: messageId,
      method
    };
    if (params) {
      messageObject.params = params;
    }
    if (sessionId) {
      messageObject.sessionId = sessionId;
    }
    if (test.dumpProtocol) {
      test.dumpProtocol("frontend: " + JSON.stringify(messageObject));
    }
    if (test.onMessageSent) {
      const domain = method.split(".")[0];
      const paramsObject = JSON.parse(JSON.stringify(params || {}));
      test.onMessageSent({ domain, method, params: paramsObject, id: messageId, sessionId });
    }
    return new Promise((resolve) => {
      this.#callbacks.set(messageId, { resolve, method, sessionId });
      this.#transport.sendRawMessage(JSON.stringify(messageObject));
    });
  }
  resolvePendingCalls(sessionId) {
    for (const { resolve, method, sessionId: callbackSessionId } of this.#callbacks.values()) {
      if (sessionId !== callbackSessionId) {
        continue;
      }
      resolve({
        error: {
          message: `Session is unregistering, can't dispatch pending call to ${method}`,
          code: -32001 /* SESSION_NOT_FOUND */
        }
      });
    }
  }
  #sendRawMessageForTesting(method, params, callback, sessionId = "") {
    void this.send(method, params, sessionId).then((response) => {
      if ("error" in response && response.error) {
        callback?.(response.error, null);
      } else if ("result" in response) {
        callback?.(null, response.result);
      }
    });
  }
  #onMessage(message) {
    if (test.dumpProtocol) {
      test.dumpProtocol("backend: " + (typeof message === "string" ? message : JSON.stringify(message)));
    }
    if (test.onMessageReceived) {
      const messageObjectCopy = JSON.parse(typeof message === "string" ? message : JSON.stringify(message));
      test.onMessageReceived(messageObjectCopy);
    }
    const messageObject = typeof message === "string" ? JSON.parse(message) : message;
    if ("id" in messageObject && messageObject.id !== void 0) {
      const callback = this.#callbacks.get(messageObject.id);
      this.#callbacks.delete(messageObject.id);
      if (!callback) {
        return;
      }
      if ((callback.sessionId ?? "") !== (messageObject.sessionId ?? "")) {
        return;
      }
      callback.resolve(messageObject);
    } else if ("method" in messageObject) {
      this.#observers.forEach((observer) => observer.onEvent(messageObject));
    } else {
      InspectorBackend.reportProtocolError("Protocol Error: the message without method", messageObject);
    }
  }
};
export {
  CDPConnection_exports as CDPConnection,
  ConnectionTransport_exports as ConnectionTransport,
  DevToolsCDPConnection_exports as DevToolsCDPConnection,
  InspectorBackend_exports as InspectorBackend
};
//# sourceMappingURL=protocol_client.js.map
