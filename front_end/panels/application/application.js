var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// ../../front_end/panels/application/ApplicationPanelSidebar.ts
var ApplicationPanelSidebar_exports = {};
__export(ApplicationPanelSidebar_exports, {
  AppManifestTreeElement: () => AppManifestTreeElement,
  ApplicationPanelSidebar: () => ApplicationPanelSidebar,
  BackgroundServiceTreeElement: () => BackgroundServiceTreeElement,
  CookieTreeElement: () => CookieTreeElement,
  DEFAULT_VIEW: () => DEFAULT_VIEW17,
  DOMStorageTreeElement: () => DOMStorageTreeElement,
  ExtensionStorageTreeElement: () => ExtensionStorageTreeElement,
  ExtensionStorageTreeParentElement: () => ExtensionStorageTreeParentElement,
  FrameResourceTreeElement: () => FrameResourceTreeElement,
  FrameTreeElement: () => FrameTreeElement,
  IDBDatabaseTreeElement: () => IDBDatabaseTreeElement,
  IDBIndexTreeElement: () => IDBIndexTreeElement,
  IDBObjectStoreTreeElement: () => IDBObjectStoreTreeElement,
  IndexedDBTreeElement: () => IndexedDBTreeElement,
  ResourcesSection: () => ResourcesSection,
  ServiceWorkersTreeElement: () => ServiceWorkersTreeElement,
  StorageTreeElement: () => StorageTreeElement,
  SubAppsTreeElement: () => SubAppsTreeElement
});
import * as Common19 from "../../core/common/common.js";
import * as Host4 from "../../core/host/host.js";
import * as i18n63 from "../../core/i18n/i18n.js";
import * as Platform12 from "../../core/platform/platform.js";
import * as Root2 from "../../core/root/root.js";
import * as SDK26 from "../../core/sdk/sdk.js";

// gen/front_end/generated/protocol.ts
var Accessibility;
((Accessibility2) => {
  let AXValueType;
  ((AXValueType2) => {
    AXValueType2["Boolean"] = "boolean";
    AXValueType2["Tristate"] = "tristate";
    AXValueType2["BooleanOrUndefined"] = "booleanOrUndefined";
    AXValueType2["Idref"] = "idref";
    AXValueType2["IdrefList"] = "idrefList";
    AXValueType2["Integer"] = "integer";
    AXValueType2["Node"] = "node";
    AXValueType2["NodeList"] = "nodeList";
    AXValueType2["Number"] = "number";
    AXValueType2["String"] = "string";
    AXValueType2["ComputedString"] = "computedString";
    AXValueType2["Token"] = "token";
    AXValueType2["TokenList"] = "tokenList";
    AXValueType2["DomRelation"] = "domRelation";
    AXValueType2["Role"] = "role";
    AXValueType2["InternalRole"] = "internalRole";
    AXValueType2["ValueUndefined"] = "valueUndefined";
  })(AXValueType = Accessibility2.AXValueType || (Accessibility2.AXValueType = {}));
  let AXValueSourceType;
  ((AXValueSourceType2) => {
    AXValueSourceType2["Attribute"] = "attribute";
    AXValueSourceType2["Implicit"] = "implicit";
    AXValueSourceType2["Style"] = "style";
    AXValueSourceType2["Contents"] = "contents";
    AXValueSourceType2["Placeholder"] = "placeholder";
    AXValueSourceType2["RelatedElement"] = "relatedElement";
  })(AXValueSourceType = Accessibility2.AXValueSourceType || (Accessibility2.AXValueSourceType = {}));
  let AXValueNativeSourceType;
  ((AXValueNativeSourceType2) => {
    AXValueNativeSourceType2["Description"] = "description";
    AXValueNativeSourceType2["Figcaption"] = "figcaption";
    AXValueNativeSourceType2["Label"] = "label";
    AXValueNativeSourceType2["Labelfor"] = "labelfor";
    AXValueNativeSourceType2["Labelwrapped"] = "labelwrapped";
    AXValueNativeSourceType2["Legend"] = "legend";
    AXValueNativeSourceType2["Rubyannotation"] = "rubyannotation";
    AXValueNativeSourceType2["Tablecaption"] = "tablecaption";
    AXValueNativeSourceType2["Title"] = "title";
    AXValueNativeSourceType2["Other"] = "other";
  })(AXValueNativeSourceType = Accessibility2.AXValueNativeSourceType || (Accessibility2.AXValueNativeSourceType = {}));
  let AXPropertyName;
  ((AXPropertyName2) => {
    AXPropertyName2["Actions"] = "actions";
    AXPropertyName2["Busy"] = "busy";
    AXPropertyName2["Disabled"] = "disabled";
    AXPropertyName2["Editable"] = "editable";
    AXPropertyName2["Focusable"] = "focusable";
    AXPropertyName2["Focused"] = "focused";
    AXPropertyName2["Hidden"] = "hidden";
    AXPropertyName2["HiddenRoot"] = "hiddenRoot";
    AXPropertyName2["Invalid"] = "invalid";
    AXPropertyName2["Keyshortcuts"] = "keyshortcuts";
    AXPropertyName2["Settable"] = "settable";
    AXPropertyName2["Roledescription"] = "roledescription";
    AXPropertyName2["Live"] = "live";
    AXPropertyName2["Atomic"] = "atomic";
    AXPropertyName2["Relevant"] = "relevant";
    AXPropertyName2["Root"] = "root";
    AXPropertyName2["Autocomplete"] = "autocomplete";
    AXPropertyName2["HasPopup"] = "hasPopup";
    AXPropertyName2["Level"] = "level";
    AXPropertyName2["Multiselectable"] = "multiselectable";
    AXPropertyName2["Orientation"] = "orientation";
    AXPropertyName2["Multiline"] = "multiline";
    AXPropertyName2["Readonly"] = "readonly";
    AXPropertyName2["Required"] = "required";
    AXPropertyName2["Valuemin"] = "valuemin";
    AXPropertyName2["Valuemax"] = "valuemax";
    AXPropertyName2["Valuetext"] = "valuetext";
    AXPropertyName2["Checked"] = "checked";
    AXPropertyName2["Expanded"] = "expanded";
    AXPropertyName2["Modal"] = "modal";
    AXPropertyName2["Pressed"] = "pressed";
    AXPropertyName2["Selected"] = "selected";
    AXPropertyName2["Activedescendant"] = "activedescendant";
    AXPropertyName2["Controls"] = "controls";
    AXPropertyName2["Describedby"] = "describedby";
    AXPropertyName2["Details"] = "details";
    AXPropertyName2["Errormessage"] = "errormessage";
    AXPropertyName2["Flowto"] = "flowto";
    AXPropertyName2["Labelledby"] = "labelledby";
    AXPropertyName2["Owns"] = "owns";
    AXPropertyName2["Url"] = "url";
    AXPropertyName2["ActiveFullscreenElement"] = "activeFullscreenElement";
    AXPropertyName2["ActiveModalDialog"] = "activeModalDialog";
    AXPropertyName2["ActiveAriaModalDialog"] = "activeAriaModalDialog";
    AXPropertyName2["AriaHiddenElement"] = "ariaHiddenElement";
    AXPropertyName2["AriaHiddenSubtree"] = "ariaHiddenSubtree";
    AXPropertyName2["EmptyAlt"] = "emptyAlt";
    AXPropertyName2["EmptyText"] = "emptyText";
    AXPropertyName2["InertElement"] = "inertElement";
    AXPropertyName2["InertSubtree"] = "inertSubtree";
    AXPropertyName2["LabelContainer"] = "labelContainer";
    AXPropertyName2["LabelFor"] = "labelFor";
    AXPropertyName2["NotRendered"] = "notRendered";
    AXPropertyName2["NotVisible"] = "notVisible";
    AXPropertyName2["PresentationalRole"] = "presentationalRole";
    AXPropertyName2["ProbablyPresentational"] = "probablyPresentational";
    AXPropertyName2["InactiveCarouselTabContent"] = "inactiveCarouselTabContent";
    AXPropertyName2["Uninteresting"] = "uninteresting";
  })(AXPropertyName = Accessibility2.AXPropertyName || (Accessibility2.AXPropertyName = {}));
})(Accessibility || (Accessibility = {}));
var Animation;
((Animation2) => {
  let AnimationType;
  ((AnimationType2) => {
    AnimationType2["CSSTransition"] = "CSSTransition";
    AnimationType2["CSSAnimation"] = "CSSAnimation";
    AnimationType2["WebAnimation"] = "WebAnimation";
  })(AnimationType = Animation2.AnimationType || (Animation2.AnimationType = {}));
})(Animation || (Animation = {}));
var Audits;
((Audits2) => {
  let CookieExclusionReason;
  ((CookieExclusionReason2) => {
    CookieExclusionReason2["ExcludeSameSiteUnspecifiedTreatedAsLax"] = "ExcludeSameSiteUnspecifiedTreatedAsLax";
    CookieExclusionReason2["ExcludeSameSiteNoneInsecure"] = "ExcludeSameSiteNoneInsecure";
    CookieExclusionReason2["ExcludeSameSiteLax"] = "ExcludeSameSiteLax";
    CookieExclusionReason2["ExcludeSameSiteStrict"] = "ExcludeSameSiteStrict";
    CookieExclusionReason2["ExcludeDomainNonASCII"] = "ExcludeDomainNonASCII";
    CookieExclusionReason2["ExcludeThirdPartyPhaseout"] = "ExcludeThirdPartyPhaseout";
    CookieExclusionReason2["ExcludePortMismatch"] = "ExcludePortMismatch";
    CookieExclusionReason2["ExcludeSchemeMismatch"] = "ExcludeSchemeMismatch";
  })(CookieExclusionReason = Audits2.CookieExclusionReason || (Audits2.CookieExclusionReason = {}));
  let CookieWarningReason;
  ((CookieWarningReason2) => {
    CookieWarningReason2["WarnSameSiteUnspecifiedCrossSiteContext"] = "WarnSameSiteUnspecifiedCrossSiteContext";
    CookieWarningReason2["WarnSameSiteNoneInsecure"] = "WarnSameSiteNoneInsecure";
    CookieWarningReason2["WarnSameSiteUnspecifiedLaxAllowUnsafe"] = "WarnSameSiteUnspecifiedLaxAllowUnsafe";
    CookieWarningReason2["WarnSameSiteStrictLaxDowngradeStrict"] = "WarnSameSiteStrictLaxDowngradeStrict";
    CookieWarningReason2["WarnSameSiteStrictCrossDowngradeStrict"] = "WarnSameSiteStrictCrossDowngradeStrict";
    CookieWarningReason2["WarnSameSiteStrictCrossDowngradeLax"] = "WarnSameSiteStrictCrossDowngradeLax";
    CookieWarningReason2["WarnSameSiteLaxCrossDowngradeStrict"] = "WarnSameSiteLaxCrossDowngradeStrict";
    CookieWarningReason2["WarnSameSiteLaxCrossDowngradeLax"] = "WarnSameSiteLaxCrossDowngradeLax";
    CookieWarningReason2["WarnAttributeValueExceedsMaxSize"] = "WarnAttributeValueExceedsMaxSize";
    CookieWarningReason2["WarnDomainNonASCII"] = "WarnDomainNonASCII";
    CookieWarningReason2["WarnThirdPartyPhaseout"] = "WarnThirdPartyPhaseout";
    CookieWarningReason2["WarnCrossSiteRedirectDowngradeChangesInclusion"] = "WarnCrossSiteRedirectDowngradeChangesInclusion";
    CookieWarningReason2["WarnDeprecationTrialMetadata"] = "WarnDeprecationTrialMetadata";
    CookieWarningReason2["WarnThirdPartyCookieHeuristic"] = "WarnThirdPartyCookieHeuristic";
  })(CookieWarningReason = Audits2.CookieWarningReason || (Audits2.CookieWarningReason = {}));
  let CookieOperation;
  ((CookieOperation2) => {
    CookieOperation2["SetCookie"] = "SetCookie";
    CookieOperation2["ReadCookie"] = "ReadCookie";
  })(CookieOperation = Audits2.CookieOperation || (Audits2.CookieOperation = {}));
  let InsightType;
  ((InsightType2) => {
    InsightType2["GitHubResource"] = "GitHubResource";
    InsightType2["GracePeriod"] = "GracePeriod";
    InsightType2["Heuristics"] = "Heuristics";
  })(InsightType = Audits2.InsightType || (Audits2.InsightType = {}));
  let PerformanceIssueType;
  ((PerformanceIssueType2) => {
    PerformanceIssueType2["DocumentCookie"] = "DocumentCookie";
  })(PerformanceIssueType = Audits2.PerformanceIssueType || (Audits2.PerformanceIssueType = {}));
  let MixedContentResolutionStatus;
  ((MixedContentResolutionStatus2) => {
    MixedContentResolutionStatus2["MixedContentBlocked"] = "MixedContentBlocked";
    MixedContentResolutionStatus2["MixedContentAutomaticallyUpgraded"] = "MixedContentAutomaticallyUpgraded";
    MixedContentResolutionStatus2["MixedContentWarning"] = "MixedContentWarning";
  })(MixedContentResolutionStatus = Audits2.MixedContentResolutionStatus || (Audits2.MixedContentResolutionStatus = {}));
  let MixedContentResourceType;
  ((MixedContentResourceType2) => {
    MixedContentResourceType2["Audio"] = "Audio";
    MixedContentResourceType2["Beacon"] = "Beacon";
    MixedContentResourceType2["CSPReport"] = "CSPReport";
    MixedContentResourceType2["Download"] = "Download";
    MixedContentResourceType2["EventSource"] = "EventSource";
    MixedContentResourceType2["Favicon"] = "Favicon";
    MixedContentResourceType2["Font"] = "Font";
    MixedContentResourceType2["Form"] = "Form";
    MixedContentResourceType2["Frame"] = "Frame";
    MixedContentResourceType2["Image"] = "Image";
    MixedContentResourceType2["Import"] = "Import";
    MixedContentResourceType2["JSON"] = "JSON";
    MixedContentResourceType2["Manifest"] = "Manifest";
    MixedContentResourceType2["Ping"] = "Ping";
    MixedContentResourceType2["PluginData"] = "PluginData";
    MixedContentResourceType2["PluginResource"] = "PluginResource";
    MixedContentResourceType2["Prefetch"] = "Prefetch";
    MixedContentResourceType2["Resource"] = "Resource";
    MixedContentResourceType2["Script"] = "Script";
    MixedContentResourceType2["ServiceWorker"] = "ServiceWorker";
    MixedContentResourceType2["SharedWorker"] = "SharedWorker";
    MixedContentResourceType2["SpeculationRules"] = "SpeculationRules";
    MixedContentResourceType2["Stylesheet"] = "Stylesheet";
    MixedContentResourceType2["Track"] = "Track";
    MixedContentResourceType2["Video"] = "Video";
    MixedContentResourceType2["Worker"] = "Worker";
    MixedContentResourceType2["XMLHttpRequest"] = "XMLHttpRequest";
    MixedContentResourceType2["XSLT"] = "XSLT";
  })(MixedContentResourceType = Audits2.MixedContentResourceType || (Audits2.MixedContentResourceType = {}));
  let BlockedByResponseReason;
  ((BlockedByResponseReason2) => {
    BlockedByResponseReason2["CoepFrameResourceNeedsCoepHeader"] = "CoepFrameResourceNeedsCoepHeader";
    BlockedByResponseReason2["CoopSandboxedIFrameCannotNavigateToCoopPage"] = "CoopSandboxedIFrameCannotNavigateToCoopPage";
    BlockedByResponseReason2["CorpNotSameOrigin"] = "CorpNotSameOrigin";
    BlockedByResponseReason2["CorpNotSameOriginAfterDefaultedToSameOriginByCoep"] = "CorpNotSameOriginAfterDefaultedToSameOriginByCoep";
    BlockedByResponseReason2["CorpNotSameOriginAfterDefaultedToSameOriginByDip"] = "CorpNotSameOriginAfterDefaultedToSameOriginByDip";
    BlockedByResponseReason2["CorpNotSameOriginAfterDefaultedToSameOriginByCoepAndDip"] = "CorpNotSameOriginAfterDefaultedToSameOriginByCoepAndDip";
    BlockedByResponseReason2["CorpNotSameSite"] = "CorpNotSameSite";
    BlockedByResponseReason2["SRIMessageSignatureMismatch"] = "SRIMessageSignatureMismatch";
  })(BlockedByResponseReason = Audits2.BlockedByResponseReason || (Audits2.BlockedByResponseReason = {}));
  let HeavyAdResolutionStatus;
  ((HeavyAdResolutionStatus2) => {
    HeavyAdResolutionStatus2["HeavyAdBlocked"] = "HeavyAdBlocked";
    HeavyAdResolutionStatus2["HeavyAdWarning"] = "HeavyAdWarning";
  })(HeavyAdResolutionStatus = Audits2.HeavyAdResolutionStatus || (Audits2.HeavyAdResolutionStatus = {}));
  let HeavyAdReason;
  ((HeavyAdReason2) => {
    HeavyAdReason2["NetworkTotalLimit"] = "NetworkTotalLimit";
    HeavyAdReason2["CpuTotalLimit"] = "CpuTotalLimit";
    HeavyAdReason2["CpuPeakLimit"] = "CpuPeakLimit";
  })(HeavyAdReason = Audits2.HeavyAdReason || (Audits2.HeavyAdReason = {}));
  let ContentSecurityPolicyViolationType;
  ((ContentSecurityPolicyViolationType2) => {
    ContentSecurityPolicyViolationType2["KInlineViolation"] = "kInlineViolation";
    ContentSecurityPolicyViolationType2["KEvalViolation"] = "kEvalViolation";
    ContentSecurityPolicyViolationType2["KURLViolation"] = "kURLViolation";
    ContentSecurityPolicyViolationType2["KSRIViolation"] = "kSRIViolation";
    ContentSecurityPolicyViolationType2["KTrustedTypesSinkViolation"] = "kTrustedTypesSinkViolation";
    ContentSecurityPolicyViolationType2["KTrustedTypesPolicyViolation"] = "kTrustedTypesPolicyViolation";
    ContentSecurityPolicyViolationType2["KWasmEvalViolation"] = "kWasmEvalViolation";
  })(ContentSecurityPolicyViolationType = Audits2.ContentSecurityPolicyViolationType || (Audits2.ContentSecurityPolicyViolationType = {}));
  let SharedArrayBufferIssueType;
  ((SharedArrayBufferIssueType2) => {
    SharedArrayBufferIssueType2["TransferIssue"] = "TransferIssue";
    SharedArrayBufferIssueType2["CreationIssue"] = "CreationIssue";
  })(SharedArrayBufferIssueType = Audits2.SharedArrayBufferIssueType || (Audits2.SharedArrayBufferIssueType = {}));
  let SharedDictionaryError;
  ((SharedDictionaryError2) => {
    SharedDictionaryError2["UseErrorCrossOriginNoCorsRequest"] = "UseErrorCrossOriginNoCorsRequest";
    SharedDictionaryError2["UseErrorDictionaryLoadFailure"] = "UseErrorDictionaryLoadFailure";
    SharedDictionaryError2["UseErrorMatchingDictionaryNotUsed"] = "UseErrorMatchingDictionaryNotUsed";
    SharedDictionaryError2["UseErrorUnexpectedContentDictionaryHeader"] = "UseErrorUnexpectedContentDictionaryHeader";
    SharedDictionaryError2["WriteErrorCossOriginNoCorsRequest"] = "WriteErrorCossOriginNoCorsRequest";
    SharedDictionaryError2["WriteErrorDisallowedBySettings"] = "WriteErrorDisallowedBySettings";
    SharedDictionaryError2["WriteErrorExpiredResponse"] = "WriteErrorExpiredResponse";
    SharedDictionaryError2["WriteErrorFeatureDisabled"] = "WriteErrorFeatureDisabled";
    SharedDictionaryError2["WriteErrorInsufficientResources"] = "WriteErrorInsufficientResources";
    SharedDictionaryError2["WriteErrorInvalidMatchField"] = "WriteErrorInvalidMatchField";
    SharedDictionaryError2["WriteErrorInvalidStructuredHeader"] = "WriteErrorInvalidStructuredHeader";
    SharedDictionaryError2["WriteErrorInvalidTTLField"] = "WriteErrorInvalidTTLField";
    SharedDictionaryError2["WriteErrorNavigationRequest"] = "WriteErrorNavigationRequest";
    SharedDictionaryError2["WriteErrorNoMatchField"] = "WriteErrorNoMatchField";
    SharedDictionaryError2["WriteErrorNonIntegerTTLField"] = "WriteErrorNonIntegerTTLField";
    SharedDictionaryError2["WriteErrorNonListMatchDestField"] = "WriteErrorNonListMatchDestField";
    SharedDictionaryError2["WriteErrorNonSecureContext"] = "WriteErrorNonSecureContext";
    SharedDictionaryError2["WriteErrorNonStringIdField"] = "WriteErrorNonStringIdField";
    SharedDictionaryError2["WriteErrorNonStringInMatchDestList"] = "WriteErrorNonStringInMatchDestList";
    SharedDictionaryError2["WriteErrorInvalidMatchDestList"] = "WriteErrorInvalidMatchDestList";
    SharedDictionaryError2["WriteErrorNonStringMatchField"] = "WriteErrorNonStringMatchField";
    SharedDictionaryError2["WriteErrorNonTokenTypeField"] = "WriteErrorNonTokenTypeField";
    SharedDictionaryError2["WriteErrorRequestAborted"] = "WriteErrorRequestAborted";
    SharedDictionaryError2["WriteErrorShuttingDown"] = "WriteErrorShuttingDown";
    SharedDictionaryError2["WriteErrorTooLongIdField"] = "WriteErrorTooLongIdField";
    SharedDictionaryError2["WriteErrorUnsupportedType"] = "WriteErrorUnsupportedType";
  })(SharedDictionaryError = Audits2.SharedDictionaryError || (Audits2.SharedDictionaryError = {}));
  let SRIMessageSignatureError;
  ((SRIMessageSignatureError2) => {
    SRIMessageSignatureError2["MissingSignatureHeader"] = "MissingSignatureHeader";
    SRIMessageSignatureError2["MissingSignatureInputHeader"] = "MissingSignatureInputHeader";
    SRIMessageSignatureError2["InvalidSignatureHeader"] = "InvalidSignatureHeader";
    SRIMessageSignatureError2["InvalidSignatureInputHeader"] = "InvalidSignatureInputHeader";
    SRIMessageSignatureError2["SignatureHeaderValueIsNotByteSequence"] = "SignatureHeaderValueIsNotByteSequence";
    SRIMessageSignatureError2["SignatureHeaderValueIsParameterized"] = "SignatureHeaderValueIsParameterized";
    SRIMessageSignatureError2["SignatureHeaderValueIsIncorrectLength"] = "SignatureHeaderValueIsIncorrectLength";
    SRIMessageSignatureError2["SignatureInputHeaderMissingLabel"] = "SignatureInputHeaderMissingLabel";
    SRIMessageSignatureError2["SignatureInputHeaderValueNotInnerList"] = "SignatureInputHeaderValueNotInnerList";
    SRIMessageSignatureError2["SignatureInputHeaderValueMissingComponents"] = "SignatureInputHeaderValueMissingComponents";
    SRIMessageSignatureError2["SignatureInputHeaderInvalidComponentType"] = "SignatureInputHeaderInvalidComponentType";
    SRIMessageSignatureError2["SignatureInputHeaderInvalidComponentName"] = "SignatureInputHeaderInvalidComponentName";
    SRIMessageSignatureError2["SignatureInputHeaderInvalidHeaderComponentParameter"] = "SignatureInputHeaderInvalidHeaderComponentParameter";
    SRIMessageSignatureError2["SignatureInputHeaderInvalidDerivedComponentParameter"] = "SignatureInputHeaderInvalidDerivedComponentParameter";
    SRIMessageSignatureError2["SignatureInputHeaderKeyIdLength"] = "SignatureInputHeaderKeyIdLength";
    SRIMessageSignatureError2["SignatureInputHeaderInvalidParameter"] = "SignatureInputHeaderInvalidParameter";
    SRIMessageSignatureError2["SignatureInputHeaderMissingRequiredParameters"] = "SignatureInputHeaderMissingRequiredParameters";
    SRIMessageSignatureError2["ValidationFailedSignatureExpired"] = "ValidationFailedSignatureExpired";
    SRIMessageSignatureError2["ValidationFailedInvalidLength"] = "ValidationFailedInvalidLength";
    SRIMessageSignatureError2["ValidationFailedSignatureMismatch"] = "ValidationFailedSignatureMismatch";
    SRIMessageSignatureError2["ValidationFailedIntegrityMismatch"] = "ValidationFailedIntegrityMismatch";
    SRIMessageSignatureError2["SignatureBaseUnknownDerivedComponent"] = "SignatureBaseUnknownDerivedComponent";
    SRIMessageSignatureError2["SignatureBaseMissingHeader"] = "SignatureBaseMissingHeader";
    SRIMessageSignatureError2["SignatureBaseInvalidUnencodedDigest"] = "SignatureBaseInvalidUnencodedDigest";
    SRIMessageSignatureError2["SignatureBaseUnsupportedComponent"] = "SignatureBaseUnsupportedComponent";
  })(SRIMessageSignatureError = Audits2.SRIMessageSignatureError || (Audits2.SRIMessageSignatureError = {}));
  let UnencodedDigestError;
  ((UnencodedDigestError2) => {
    UnencodedDigestError2["MalformedDictionary"] = "MalformedDictionary";
    UnencodedDigestError2["UnknownAlgorithm"] = "UnknownAlgorithm";
    UnencodedDigestError2["IncorrectDigestType"] = "IncorrectDigestType";
    UnencodedDigestError2["IncorrectDigestLength"] = "IncorrectDigestLength";
  })(UnencodedDigestError = Audits2.UnencodedDigestError || (Audits2.UnencodedDigestError = {}));
  let ConnectionAllowlistError;
  ((ConnectionAllowlistError2) => {
    ConnectionAllowlistError2["InvalidHeader"] = "InvalidHeader";
    ConnectionAllowlistError2["MoreThanOneList"] = "MoreThanOneList";
    ConnectionAllowlistError2["ItemNotInnerList"] = "ItemNotInnerList";
    ConnectionAllowlistError2["InvalidAllowlistItemType"] = "InvalidAllowlistItemType";
    ConnectionAllowlistError2["ReportingEndpointNotToken"] = "ReportingEndpointNotToken";
    ConnectionAllowlistError2["InvalidUrlPattern"] = "InvalidUrlPattern";
    ConnectionAllowlistError2["IFrameAttributeLoosensEmbeddingRequirement"] = "IFrameAttributeLoosensEmbeddingRequirement";
    ConnectionAllowlistError2["InvalidAllowConnectionAllowlistFrom"] = "InvalidAllowConnectionAllowlistFrom";
    ConnectionAllowlistError2["EmbeddingRequirementNotSatisfied"] = "EmbeddingRequirementNotSatisfied";
  })(ConnectionAllowlistError = Audits2.ConnectionAllowlistError || (Audits2.ConnectionAllowlistError = {}));
  let GenericIssueErrorType;
  ((GenericIssueErrorType2) => {
    GenericIssueErrorType2["FormLabelForNameError"] = "FormLabelForNameError";
    GenericIssueErrorType2["FormDuplicateIdForInputError"] = "FormDuplicateIdForInputError";
    GenericIssueErrorType2["FormInputWithNoLabelError"] = "FormInputWithNoLabelError";
    GenericIssueErrorType2["FormAutocompleteAttributeEmptyError"] = "FormAutocompleteAttributeEmptyError";
    GenericIssueErrorType2["FormEmptyIdAndNameAttributesForInputError"] = "FormEmptyIdAndNameAttributesForInputError";
    GenericIssueErrorType2["FormAriaLabelledByToNonExistingIdError"] = "FormAriaLabelledByToNonExistingIdError";
    GenericIssueErrorType2["FormInputAssignedAutocompleteValueToIdOrNameAttributeError"] = "FormInputAssignedAutocompleteValueToIdOrNameAttributeError";
    GenericIssueErrorType2["FormLabelHasNeitherForNorNestedInputError"] = "FormLabelHasNeitherForNorNestedInputError";
    GenericIssueErrorType2["FormLabelForMatchesNonExistingIdError"] = "FormLabelForMatchesNonExistingIdError";
    GenericIssueErrorType2["FormInputHasWrongButWellIntendedAutocompleteValueError"] = "FormInputHasWrongButWellIntendedAutocompleteValueError";
    GenericIssueErrorType2["ResponseWasBlockedByORB"] = "ResponseWasBlockedByORB";
    GenericIssueErrorType2["NavigationEntryMarkedSkippable"] = "NavigationEntryMarkedSkippable";
    GenericIssueErrorType2["BackUINavigationWouldSkipAd"] = "BackUINavigationWouldSkipAd";
    GenericIssueErrorType2["AdScriptMainFrameNavigationWithoutUserGesture"] = "AdScriptMainFrameNavigationWithoutUserGesture";
    GenericIssueErrorType2["AutofillAndManualTextPolicyControlledFeaturesInfo"] = "AutofillAndManualTextPolicyControlledFeaturesInfo";
    GenericIssueErrorType2["AutofillPolicyControlledFeatureInfo"] = "AutofillPolicyControlledFeatureInfo";
    GenericIssueErrorType2["ManualTextPolicyControlledFeatureInfo"] = "ManualTextPolicyControlledFeatureInfo";
    GenericIssueErrorType2["FormModelContextParameterMissingTitleAndDescription"] = "FormModelContextParameterMissingTitleAndDescription";
    GenericIssueErrorType2["FormModelContextMissingToolName"] = "FormModelContextMissingToolName";
    GenericIssueErrorType2["FormModelContextMissingToolDescription"] = "FormModelContextMissingToolDescription";
    GenericIssueErrorType2["FormModelContextRequiredParameterMissingName"] = "FormModelContextRequiredParameterMissingName";
    GenericIssueErrorType2["FormModelContextParameterMissingName"] = "FormModelContextParameterMissingName";
    GenericIssueErrorType2["GeolocationPromptWithoutUserGesture"] = "GeolocationPromptWithoutUserGesture";
    GenericIssueErrorType2["InterestForOnPopoverInvoker"] = "InterestForOnPopoverInvoker";
  })(GenericIssueErrorType = Audits2.GenericIssueErrorType || (Audits2.GenericIssueErrorType = {}));
  let ClientHintIssueReason;
  ((ClientHintIssueReason2) => {
    ClientHintIssueReason2["MetaTagAllowListInvalidOrigin"] = "MetaTagAllowListInvalidOrigin";
    ClientHintIssueReason2["MetaTagModifiedHTML"] = "MetaTagModifiedHTML";
  })(ClientHintIssueReason = Audits2.ClientHintIssueReason || (Audits2.ClientHintIssueReason = {}));
  let FederatedAuthRequestIssueReason;
  ((FederatedAuthRequestIssueReason2) => {
    FederatedAuthRequestIssueReason2["ShouldEmbargo"] = "ShouldEmbargo";
    FederatedAuthRequestIssueReason2["TooManyRequests"] = "TooManyRequests";
    FederatedAuthRequestIssueReason2["WellKnownHttpNotFound"] = "WellKnownHttpNotFound";
    FederatedAuthRequestIssueReason2["WellKnownNoResponse"] = "WellKnownNoResponse";
    FederatedAuthRequestIssueReason2["WellKnownBlockedByConnectionAllowlist"] = "WellKnownBlockedByConnectionAllowlist";
    FederatedAuthRequestIssueReason2["WellKnownInvalidResponse"] = "WellKnownInvalidResponse";
    FederatedAuthRequestIssueReason2["WellKnownListEmpty"] = "WellKnownListEmpty";
    FederatedAuthRequestIssueReason2["WellKnownInvalidContentType"] = "WellKnownInvalidContentType";
    FederatedAuthRequestIssueReason2["ConfigNotInWellKnown"] = "ConfigNotInWellKnown";
    FederatedAuthRequestIssueReason2["WellKnownTooBig"] = "WellKnownTooBig";
    FederatedAuthRequestIssueReason2["ConfigHttpNotFound"] = "ConfigHttpNotFound";
    FederatedAuthRequestIssueReason2["ConfigNoResponse"] = "ConfigNoResponse";
    FederatedAuthRequestIssueReason2["ConfigBlockedByConnectionAllowlist"] = "ConfigBlockedByConnectionAllowlist";
    FederatedAuthRequestIssueReason2["ConfigInvalidResponse"] = "ConfigInvalidResponse";
    FederatedAuthRequestIssueReason2["ConfigInvalidContentType"] = "ConfigInvalidContentType";
    FederatedAuthRequestIssueReason2["IdpNotPotentiallyTrustworthy"] = "IdpNotPotentiallyTrustworthy";
    FederatedAuthRequestIssueReason2["DisabledInSettings"] = "DisabledInSettings";
    FederatedAuthRequestIssueReason2["DisabledInFlags"] = "DisabledInFlags";
    FederatedAuthRequestIssueReason2["ErrorFetchingSignin"] = "ErrorFetchingSignin";
    FederatedAuthRequestIssueReason2["InvalidSigninResponse"] = "InvalidSigninResponse";
    FederatedAuthRequestIssueReason2["AccountsHttpNotFound"] = "AccountsHttpNotFound";
    FederatedAuthRequestIssueReason2["AccountsNoResponse"] = "AccountsNoResponse";
    FederatedAuthRequestIssueReason2["AccountsBlockedByConnectionAllowlist"] = "AccountsBlockedByConnectionAllowlist";
    FederatedAuthRequestIssueReason2["AccountsInvalidResponse"] = "AccountsInvalidResponse";
    FederatedAuthRequestIssueReason2["AccountsListEmpty"] = "AccountsListEmpty";
    FederatedAuthRequestIssueReason2["AccountsInvalidContentType"] = "AccountsInvalidContentType";
    FederatedAuthRequestIssueReason2["IdTokenHttpNotFound"] = "IdTokenHttpNotFound";
    FederatedAuthRequestIssueReason2["IdTokenNoResponse"] = "IdTokenNoResponse";
    FederatedAuthRequestIssueReason2["IdTokenBlockedByConnectionAllowlist"] = "IdTokenBlockedByConnectionAllowlist";
    FederatedAuthRequestIssueReason2["IdTokenInvalidResponse"] = "IdTokenInvalidResponse";
    FederatedAuthRequestIssueReason2["IdTokenIdpErrorResponse"] = "IdTokenIdpErrorResponse";
    FederatedAuthRequestIssueReason2["IdTokenCrossSiteIdpErrorResponse"] = "IdTokenCrossSiteIdpErrorResponse";
    FederatedAuthRequestIssueReason2["IdTokenInvalidRequest"] = "IdTokenInvalidRequest";
    FederatedAuthRequestIssueReason2["IdTokenInvalidContentType"] = "IdTokenInvalidContentType";
    FederatedAuthRequestIssueReason2["ErrorIdToken"] = "ErrorIdToken";
    FederatedAuthRequestIssueReason2["Canceled"] = "Canceled";
    FederatedAuthRequestIssueReason2["RpPageNotVisible"] = "RpPageNotVisible";
    FederatedAuthRequestIssueReason2["SilentMediationFailure"] = "SilentMediationFailure";
    FederatedAuthRequestIssueReason2["NotSignedInWithIdp"] = "NotSignedInWithIdp";
    FederatedAuthRequestIssueReason2["MissingTransientUserActivation"] = "MissingTransientUserActivation";
    FederatedAuthRequestIssueReason2["ReplacedByActiveMode"] = "ReplacedByActiveMode";
    FederatedAuthRequestIssueReason2["RelyingPartyOriginIsOpaque"] = "RelyingPartyOriginIsOpaque";
    FederatedAuthRequestIssueReason2["TypeNotMatching"] = "TypeNotMatching";
    FederatedAuthRequestIssueReason2["UiDismissedNoEmbargo"] = "UiDismissedNoEmbargo";
    FederatedAuthRequestIssueReason2["CorsError"] = "CorsError";
    FederatedAuthRequestIssueReason2["SuppressedBySegmentationPlatform"] = "SuppressedBySegmentationPlatform";
    FederatedAuthRequestIssueReason2["PopupBlockedByConnectionAllowlist"] = "PopupBlockedByConnectionAllowlist";
  })(FederatedAuthRequestIssueReason = Audits2.FederatedAuthRequestIssueReason || (Audits2.FederatedAuthRequestIssueReason = {}));
  let FederatedAuthUserInfoRequestIssueReason;
  ((FederatedAuthUserInfoRequestIssueReason2) => {
    FederatedAuthUserInfoRequestIssueReason2["NotSameOrigin"] = "NotSameOrigin";
    FederatedAuthUserInfoRequestIssueReason2["NotIframe"] = "NotIframe";
    FederatedAuthUserInfoRequestIssueReason2["NotPotentiallyTrustworthy"] = "NotPotentiallyTrustworthy";
    FederatedAuthUserInfoRequestIssueReason2["NoAPIPermission"] = "NoApiPermission";
    FederatedAuthUserInfoRequestIssueReason2["NotSignedInWithIdp"] = "NotSignedInWithIdp";
    FederatedAuthUserInfoRequestIssueReason2["NoAccountSharingPermission"] = "NoAccountSharingPermission";
    FederatedAuthUserInfoRequestIssueReason2["InvalidConfigOrWellKnown"] = "InvalidConfigOrWellKnown";
    FederatedAuthUserInfoRequestIssueReason2["InvalidAccountsResponse"] = "InvalidAccountsResponse";
    FederatedAuthUserInfoRequestIssueReason2["NoReturningUserFromFetchedAccounts"] = "NoReturningUserFromFetchedAccounts";
  })(FederatedAuthUserInfoRequestIssueReason = Audits2.FederatedAuthUserInfoRequestIssueReason || (Audits2.FederatedAuthUserInfoRequestIssueReason = {}));
  let EmailVerificationRequestIssueReason;
  ((EmailVerificationRequestIssueReason2) => {
    EmailVerificationRequestIssueReason2["InvalidEmail"] = "InvalidEmail";
    EmailVerificationRequestIssueReason2["DnsFetchFailed"] = "DnsFetchFailed";
    EmailVerificationRequestIssueReason2["DnsInvalidRecord"] = "DnsInvalidRecord";
    EmailVerificationRequestIssueReason2["WellKnownHttpNotFound"] = "WellKnownHttpNotFound";
    EmailVerificationRequestIssueReason2["WellKnownNoResponse"] = "WellKnownNoResponse";
    EmailVerificationRequestIssueReason2["WellKnownInvalidResponse"] = "WellKnownInvalidResponse";
    EmailVerificationRequestIssueReason2["WellKnownListEmpty"] = "WellKnownListEmpty";
    EmailVerificationRequestIssueReason2["WellKnownInvalidContentType"] = "WellKnownInvalidContentType";
    EmailVerificationRequestIssueReason2["WellKnownMissingIssuanceEndpoint"] = "WellKnownMissingIssuanceEndpoint";
    EmailVerificationRequestIssueReason2["WellKnownIssuanceEndpointCrossOrigin"] = "WellKnownIssuanceEndpointCrossOrigin";
    EmailVerificationRequestIssueReason2["WellKnownUnsupportedSigningAlgorithm"] = "WellKnownUnsupportedSigningAlgorithm";
    EmailVerificationRequestIssueReason2["TokenHttpNotFound"] = "TokenHttpNotFound";
    EmailVerificationRequestIssueReason2["TokenNoResponse"] = "TokenNoResponse";
    EmailVerificationRequestIssueReason2["TokenInvalidResponse"] = "TokenInvalidResponse";
    EmailVerificationRequestIssueReason2["TokenInvalidContentType"] = "TokenInvalidContentType";
    EmailVerificationRequestIssueReason2["TokenMalformedSdJwt"] = "TokenMalformedSdJwt";
    EmailVerificationRequestIssueReason2["TokenInvalidSdJwt"] = "TokenInvalidSdJwt";
    EmailVerificationRequestIssueReason2["KeyBindingSigningFailed"] = "KeyBindingSigningFailed";
    EmailVerificationRequestIssueReason2["RpOriginIsOpaque"] = "RpOriginIsOpaque";
    EmailVerificationRequestIssueReason2["WellKnownMissingAccountsEndpoint"] = "WellKnownMissingAccountsEndpoint";
    EmailVerificationRequestIssueReason2["UserLoggedOut"] = "UserLoggedOut";
    EmailVerificationRequestIssueReason2["WellKnownAccountsEndpointCrossOrigin"] = "WellKnownAccountsEndpointCrossOrigin";
    EmailVerificationRequestIssueReason2["AccountsHttpNotFound"] = "AccountsHttpNotFound";
    EmailVerificationRequestIssueReason2["AccountsNoResponse"] = "AccountsNoResponse";
    EmailVerificationRequestIssueReason2["AccountsInvalidResponse"] = "AccountsInvalidResponse";
    EmailVerificationRequestIssueReason2["AccountsInvalidContentType"] = "AccountsInvalidContentType";
    EmailVerificationRequestIssueReason2["AccountsEmptyList"] = "AccountsEmptyList";
    EmailVerificationRequestIssueReason2["EmailVerificationWellKnownHttpNotFound"] = "EmailVerificationWellKnownHttpNotFound";
    EmailVerificationRequestIssueReason2["EmailVerificationWellKnownNoResponse"] = "EmailVerificationWellKnownNoResponse";
    EmailVerificationRequestIssueReason2["EmailVerificationWellKnownInvalidResponse"] = "EmailVerificationWellKnownInvalidResponse";
    EmailVerificationRequestIssueReason2["EmailVerificationWellKnownInvalidContentType"] = "EmailVerificationWellKnownInvalidContentType";
    EmailVerificationRequestIssueReason2["JwksHttpNotFound"] = "JwksHttpNotFound";
    EmailVerificationRequestIssueReason2["JwksInvalidResponse"] = "JwksInvalidResponse";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtUnsupportedHeaderAlg"] = "TokenVerificationSdJwtUnsupportedHeaderAlg";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtInvalidTyp"] = "TokenVerificationSdJwtInvalidTyp";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtMissingIss"] = "TokenVerificationSdJwtMissingIss";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtMissingIat"] = "TokenVerificationSdJwtMissingIat";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtMissingCnf"] = "TokenVerificationSdJwtMissingCnf";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtMissingEmail"] = "TokenVerificationSdJwtMissingEmail";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtInvalidIssuedAt"] = "TokenVerificationSdJwtInvalidIssuedAt";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtInvalidIssuer"] = "TokenVerificationSdJwtInvalidIssuer";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtJwksMissingKeys"] = "TokenVerificationSdJwtJwksMissingKeys";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtSignatureFailed"] = "TokenVerificationSdJwtSignatureFailed";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtInvalidEmailVerified"] = "TokenVerificationSdJwtInvalidEmailVerified";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtInvalidEmail"] = "TokenVerificationSdJwtInvalidEmail";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtInvalidHolderKey"] = "TokenVerificationSdJwtInvalidHolderKey";
    EmailVerificationRequestIssueReason2["TokenVerificationKbInvalidTyp"] = "TokenVerificationKbInvalidTyp";
    EmailVerificationRequestIssueReason2["TokenVerificationKbMissingAud"] = "TokenVerificationKbMissingAud";
    EmailVerificationRequestIssueReason2["TokenVerificationKbMissingNonce"] = "TokenVerificationKbMissingNonce";
    EmailVerificationRequestIssueReason2["TokenVerificationKbMissingIat"] = "TokenVerificationKbMissingIat";
    EmailVerificationRequestIssueReason2["TokenVerificationKbMissingSdHash"] = "TokenVerificationKbMissingSdHash";
    EmailVerificationRequestIssueReason2["TokenVerificationKbInvalidIssuedAt"] = "TokenVerificationKbInvalidIssuedAt";
    EmailVerificationRequestIssueReason2["TokenVerificationKbInvalidAudience"] = "TokenVerificationKbInvalidAudience";
    EmailVerificationRequestIssueReason2["TokenVerificationKbInvalidNonce"] = "TokenVerificationKbInvalidNonce";
    EmailVerificationRequestIssueReason2["TokenVerificationKbInvalidSdHash"] = "TokenVerificationKbInvalidSdHash";
    EmailVerificationRequestIssueReason2["TokenVerificationKbMissingCnf"] = "TokenVerificationKbMissingCnf";
    EmailVerificationRequestIssueReason2["TokenVerificationKbSignatureFailed"] = "TokenVerificationKbSignatureFailed";
    EmailVerificationRequestIssueReason2["CrossOriginIframeNotSupported"] = "CrossOriginIframeNotSupported";
  })(EmailVerificationRequestIssueReason = Audits2.EmailVerificationRequestIssueReason || (Audits2.EmailVerificationRequestIssueReason = {}));
  let PartitioningBlobURLInfo;
  ((PartitioningBlobURLInfo2) => {
    PartitioningBlobURLInfo2["BlockedCrossPartitionFetching"] = "BlockedCrossPartitionFetching";
    PartitioningBlobURLInfo2["EnforceNoopenerForNavigation"] = "EnforceNoopenerForNavigation";
  })(PartitioningBlobURLInfo = Audits2.PartitioningBlobURLInfo || (Audits2.PartitioningBlobURLInfo = {}));
  let ElementAccessibilityIssueReason;
  ((ElementAccessibilityIssueReason2) => {
    ElementAccessibilityIssueReason2["DisallowedSelectChild"] = "DisallowedSelectChild";
    ElementAccessibilityIssueReason2["DisallowedOptGroupChild"] = "DisallowedOptGroupChild";
    ElementAccessibilityIssueReason2["NonPhrasingContentOptionChild"] = "NonPhrasingContentOptionChild";
    ElementAccessibilityIssueReason2["InteractiveContentOptionChild"] = "InteractiveContentOptionChild";
    ElementAccessibilityIssueReason2["InteractiveContentLegendChild"] = "InteractiveContentLegendChild";
    ElementAccessibilityIssueReason2["InteractiveContentSummaryDescendant"] = "InteractiveContentSummaryDescendant";
    ElementAccessibilityIssueReason2["AnchorMenuDescendant"] = "AnchorMenuDescendant";
    ElementAccessibilityIssueReason2["InteractiveContentMenuDescendant"] = "InteractiveContentMenuDescendant";
    ElementAccessibilityIssueReason2["TextMenuDescendant"] = "TextMenuDescendant";
  })(ElementAccessibilityIssueReason = Audits2.ElementAccessibilityIssueReason || (Audits2.ElementAccessibilityIssueReason = {}));
  let StyleSheetLoadingIssueReason;
  ((StyleSheetLoadingIssueReason2) => {
    StyleSheetLoadingIssueReason2["LateImportRule"] = "LateImportRule";
    StyleSheetLoadingIssueReason2["RequestFailed"] = "RequestFailed";
  })(StyleSheetLoadingIssueReason = Audits2.StyleSheetLoadingIssueReason || (Audits2.StyleSheetLoadingIssueReason = {}));
  let PropertyRuleIssueReason;
  ((PropertyRuleIssueReason2) => {
    PropertyRuleIssueReason2["InvalidSyntax"] = "InvalidSyntax";
    PropertyRuleIssueReason2["InvalidInitialValue"] = "InvalidInitialValue";
    PropertyRuleIssueReason2["InvalidInherits"] = "InvalidInherits";
    PropertyRuleIssueReason2["InvalidName"] = "InvalidName";
  })(PropertyRuleIssueReason = Audits2.PropertyRuleIssueReason || (Audits2.PropertyRuleIssueReason = {}));
  let PermissionElementIssueType;
  ((PermissionElementIssueType2) => {
    PermissionElementIssueType2["InvalidType"] = "InvalidType";
    PermissionElementIssueType2["FencedFrameDisallowed"] = "FencedFrameDisallowed";
    PermissionElementIssueType2["CspFrameAncestorsMissing"] = "CspFrameAncestorsMissing";
    PermissionElementIssueType2["PermissionsPolicyBlocked"] = "PermissionsPolicyBlocked";
    PermissionElementIssueType2["PaddingRightUnsupported"] = "PaddingRightUnsupported";
    PermissionElementIssueType2["PaddingBottomUnsupported"] = "PaddingBottomUnsupported";
    PermissionElementIssueType2["InsetBoxShadowUnsupported"] = "InsetBoxShadowUnsupported";
    PermissionElementIssueType2["RequestInProgress"] = "RequestInProgress";
    PermissionElementIssueType2["UntrustedEvent"] = "UntrustedEvent";
    PermissionElementIssueType2["RegistrationFailed"] = "RegistrationFailed";
    PermissionElementIssueType2["TypeNotSupported"] = "TypeNotSupported";
    PermissionElementIssueType2["InvalidTypeActivation"] = "InvalidTypeActivation";
    PermissionElementIssueType2["SecurityChecksFailed"] = "SecurityChecksFailed";
    PermissionElementIssueType2["ActivationDisabled"] = "ActivationDisabled";
    PermissionElementIssueType2["GeolocationDeprecated"] = "GeolocationDeprecated";
    PermissionElementIssueType2["InvalidDisplayStyle"] = "InvalidDisplayStyle";
    PermissionElementIssueType2["NonOpaqueColor"] = "NonOpaqueColor";
    PermissionElementIssueType2["LowContrast"] = "LowContrast";
    PermissionElementIssueType2["FontSizeTooSmall"] = "FontSizeTooSmall";
    PermissionElementIssueType2["FontSizeTooLarge"] = "FontSizeTooLarge";
    PermissionElementIssueType2["InvalidSizeValue"] = "InvalidSizeValue";
    PermissionElementIssueType2["NonSecureContext"] = "NonSecureContext";
    PermissionElementIssueType2["MissingTransientUserActivation"] = "MissingTransientUserActivation";
  })(PermissionElementIssueType = Audits2.PermissionElementIssueType || (Audits2.PermissionElementIssueType = {}));
  let WebInstallIssueReason;
  ((WebInstallIssueReason2) => {
    WebInstallIssueReason2["ManifestParsingOrNetworkError"] = "ManifestParsingOrNetworkError";
    WebInstallIssueReason2["StartUrlInvalid"] = "StartUrlInvalid";
    WebInstallIssueReason2["ManifestMissingNameOrShortName"] = "ManifestMissingNameOrShortName";
    WebInstallIssueReason2["ManifestMissingId"] = "ManifestMissingId";
    WebInstallIssueReason2["NoManifest"] = "NoManifest";
    WebInstallIssueReason2["ManifestNetworkError"] = "ManifestNetworkError";
    WebInstallIssueReason2["ManifestParsingError"] = "ManifestParsingError";
    WebInstallIssueReason2["ManifestInvalidContentType"] = "ManifestInvalidContentType";
    WebInstallIssueReason2["ManifestRedirectNotAllowed"] = "ManifestRedirectNotAllowed";
  })(WebInstallIssueReason = Audits2.WebInstallIssueReason || (Audits2.WebInstallIssueReason = {}));
  let HapticsIssueReason;
  ((HapticsIssueReason2) => {
    HapticsIssueReason2["PermissionsPolicyBlocked"] = "PermissionsPolicyBlocked";
    HapticsIssueReason2["UserActivationRequired"] = "UserActivationRequired";
  })(HapticsIssueReason = Audits2.HapticsIssueReason || (Audits2.HapticsIssueReason = {}));
  let WebMCPToolRejectionReason;
  ((WebMCPToolRejectionReason2) => {
    WebMCPToolRejectionReason2["Unspecified"] = "Unspecified";
    WebMCPToolRejectionReason2["Security"] = "Security";
    WebMCPToolRejectionReason2["Throttling"] = "Throttling";
    WebMCPToolRejectionReason2["Quality"] = "Quality";
    WebMCPToolRejectionReason2["ScanPending"] = "ScanPending";
  })(WebMCPToolRejectionReason = Audits2.WebMCPToolRejectionReason || (Audits2.WebMCPToolRejectionReason = {}));
  let BuiltInAIApi;
  ((BuiltInAIApi2) => {
    BuiltInAIApi2["Translator"] = "Translator";
    BuiltInAIApi2["LanguageDetector"] = "LanguageDetector";
    BuiltInAIApi2["LanguageModel"] = "LanguageModel";
    BuiltInAIApi2["Summarizer"] = "Summarizer";
    BuiltInAIApi2["Writer"] = "Writer";
    BuiltInAIApi2["Rewriter"] = "Rewriter";
    BuiltInAIApi2["Proofreader"] = "Proofreader";
  })(BuiltInAIApi = Audits2.BuiltInAIApi || (Audits2.BuiltInAIApi = {}));
  let BuiltInAIIssueReason;
  ((BuiltInAIIssueReason2) => {
    BuiltInAIIssueReason2["UnsupportedLanguage"] = "UnsupportedLanguage";
    BuiltInAIIssueReason2["UnsupportedDevice"] = "UnsupportedDevice";
    BuiltInAIIssueReason2["DisallowedByPolicy"] = "DisallowedByPolicy";
    BuiltInAIIssueReason2["InvalidStoragePartition"] = "InvalidStoragePartition";
    BuiltInAIIssueReason2["Offline"] = "Offline";
    BuiltInAIIssueReason2["DataSaverEnabled"] = "DataSaverEnabled";
    BuiltInAIIssueReason2["MeteredConnectionBlocked"] = "MeteredConnectionBlocked";
    BuiltInAIIssueReason2["DownloadFailed"] = "DownloadFailed";
    BuiltInAIIssueReason2["InsufficientDiskSpace"] = "InsufficientDiskSpace";
    BuiltInAIIssueReason2["LanguagePackLimitExceeded"] = "LanguagePackLimitExceeded";
    BuiltInAIIssueReason2["ServiceLimitExceeded"] = "ServiceLimitExceeded";
    BuiltInAIIssueReason2["InitializationFailed"] = "InitializationFailed";
    BuiltInAIIssueReason2["DisabledByUserSetting"] = "DisabledByUserSetting";
    BuiltInAIIssueReason2["ModelNotAvailable"] = "ModelNotAvailable";
  })(BuiltInAIIssueReason = Audits2.BuiltInAIIssueReason || (Audits2.BuiltInAIIssueReason = {}));
  let InspectorIssueCode;
  ((InspectorIssueCode2) => {
    InspectorIssueCode2["CookieIssue"] = "CookieIssue";
    InspectorIssueCode2["MixedContentIssue"] = "MixedContentIssue";
    InspectorIssueCode2["BlockedByResponseIssue"] = "BlockedByResponseIssue";
    InspectorIssueCode2["HeavyAdIssue"] = "HeavyAdIssue";
    InspectorIssueCode2["ContentSecurityPolicyIssue"] = "ContentSecurityPolicyIssue";
    InspectorIssueCode2["SharedArrayBufferIssue"] = "SharedArrayBufferIssue";
    InspectorIssueCode2["CorsIssue"] = "CorsIssue";
    InspectorIssueCode2["QuirksModeIssue"] = "QuirksModeIssue";
    InspectorIssueCode2["PartitioningBlobURLIssue"] = "PartitioningBlobURLIssue";
    InspectorIssueCode2["NavigatorUserAgentIssue"] = "NavigatorUserAgentIssue";
    InspectorIssueCode2["GenericIssue"] = "GenericIssue";
    InspectorIssueCode2["DeprecationIssue"] = "DeprecationIssue";
    InspectorIssueCode2["ClientHintIssue"] = "ClientHintIssue";
    InspectorIssueCode2["FederatedAuthRequestIssue"] = "FederatedAuthRequestIssue";
    InspectorIssueCode2["BounceTrackingIssue"] = "BounceTrackingIssue";
    InspectorIssueCode2["CookieDeprecationMetadataIssue"] = "CookieDeprecationMetadataIssue";
    InspectorIssueCode2["StylesheetLoadingIssue"] = "StylesheetLoadingIssue";
    InspectorIssueCode2["FederatedAuthUserInfoRequestIssue"] = "FederatedAuthUserInfoRequestIssue";
    InspectorIssueCode2["PropertyRuleIssue"] = "PropertyRuleIssue";
    InspectorIssueCode2["SharedDictionaryIssue"] = "SharedDictionaryIssue";
    InspectorIssueCode2["ElementAccessibilityIssue"] = "ElementAccessibilityIssue";
    InspectorIssueCode2["SRIMessageSignatureIssue"] = "SRIMessageSignatureIssue";
    InspectorIssueCode2["UnencodedDigestIssue"] = "UnencodedDigestIssue";
    InspectorIssueCode2["ConnectionAllowlistIssue"] = "ConnectionAllowlistIssue";
    InspectorIssueCode2["PermissionElementIssue"] = "PermissionElementIssue";
    InspectorIssueCode2["PerformanceIssue"] = "PerformanceIssue";
    InspectorIssueCode2["SelectivePermissionsInterventionIssue"] = "SelectivePermissionsInterventionIssue";
    InspectorIssueCode2["EmailVerificationRequestIssue"] = "EmailVerificationRequestIssue";
    InspectorIssueCode2["LazyLoadImageIssue"] = "LazyLoadImageIssue";
    InspectorIssueCode2["WebInstallIssue"] = "WebInstallIssue";
    InspectorIssueCode2["ViewportFitCoverMissingSafeAreaInsetTopIssue"] = "ViewportFitCoverMissingSafeAreaInsetTopIssue";
    InspectorIssueCode2["WebMCPToolRejectionIssue"] = "WebMCPToolRejectionIssue";
    InspectorIssueCode2["BuiltInAIIssue"] = "BuiltInAIIssue";
    InspectorIssueCode2["HapticsIssue"] = "HapticsIssue";
  })(InspectorIssueCode = Audits2.InspectorIssueCode || (Audits2.InspectorIssueCode = {}));
  let GetEncodedResponseRequestEncoding;
  ((GetEncodedResponseRequestEncoding2) => {
    GetEncodedResponseRequestEncoding2["Webp"] = "webp";
    GetEncodedResponseRequestEncoding2["Jpeg"] = "jpeg";
    GetEncodedResponseRequestEncoding2["Png"] = "png";
  })(GetEncodedResponseRequestEncoding = Audits2.GetEncodedResponseRequestEncoding || (Audits2.GetEncodedResponseRequestEncoding = {}));
})(Audits || (Audits = {}));
var Autofill;
((Autofill2) => {
  let FillingStrategy;
  ((FillingStrategy2) => {
    FillingStrategy2["AutocompleteAttribute"] = "autocompleteAttribute";
    FillingStrategy2["AutofillInferred"] = "autofillInferred";
  })(FillingStrategy = Autofill2.FillingStrategy || (Autofill2.FillingStrategy = {}));
})(Autofill || (Autofill = {}));
var BackgroundService;
((BackgroundService2) => {
  let ServiceName;
  ((ServiceName2) => {
    ServiceName2["BackgroundFetch"] = "backgroundFetch";
    ServiceName2["BackgroundSync"] = "backgroundSync";
    ServiceName2["PushMessaging"] = "pushMessaging";
    ServiceName2["Notifications"] = "notifications";
    ServiceName2["PaymentHandler"] = "paymentHandler";
    ServiceName2["PeriodicBackgroundSync"] = "periodicBackgroundSync";
  })(ServiceName = BackgroundService2.ServiceName || (BackgroundService2.ServiceName = {}));
})(BackgroundService || (BackgroundService = {}));
var Browser;
((Browser2) => {
  let WindowState;
  ((WindowState2) => {
    WindowState2["Normal"] = "normal";
    WindowState2["Minimized"] = "minimized";
    WindowState2["Maximized"] = "maximized";
    WindowState2["Fullscreen"] = "fullscreen";
  })(WindowState = Browser2.WindowState || (Browser2.WindowState = {}));
  let PermissionType;
  ((PermissionType2) => {
    PermissionType2["Ar"] = "ar";
    PermissionType2["AudioCapture"] = "audioCapture";
    PermissionType2["AutomaticFullscreen"] = "automaticFullscreen";
    PermissionType2["BackgroundFetch"] = "backgroundFetch";
    PermissionType2["BackgroundSync"] = "backgroundSync";
    PermissionType2["CameraPanTiltZoom"] = "cameraPanTiltZoom";
    PermissionType2["CapturedSurfaceControl"] = "capturedSurfaceControl";
    PermissionType2["ClipboardReadWrite"] = "clipboardReadWrite";
    PermissionType2["ClipboardSanitizedWrite"] = "clipboardSanitizedWrite";
    PermissionType2["DisplayCapture"] = "displayCapture";
    PermissionType2["DurableStorage"] = "durableStorage";
    PermissionType2["Geolocation"] = "geolocation";
    PermissionType2["HandTracking"] = "handTracking";
    PermissionType2["IdleDetection"] = "idleDetection";
    PermissionType2["KeyboardLock"] = "keyboardLock";
    PermissionType2["LocalFonts"] = "localFonts";
    PermissionType2["LocalNetwork"] = "localNetwork";
    PermissionType2["LocalNetworkAccess"] = "localNetworkAccess";
    PermissionType2["LoopbackNetwork"] = "loopbackNetwork";
    PermissionType2["Midi"] = "midi";
    PermissionType2["MidiSysex"] = "midiSysex";
    PermissionType2["Nfc"] = "nfc";
    PermissionType2["Notifications"] = "notifications";
    PermissionType2["PaymentHandler"] = "paymentHandler";
    PermissionType2["PeriodicBackgroundSync"] = "periodicBackgroundSync";
    PermissionType2["PointerLock"] = "pointerLock";
    PermissionType2["ProtectedMediaIdentifier"] = "protectedMediaIdentifier";
    PermissionType2["Sensors"] = "sensors";
    PermissionType2["SmartCard"] = "smartCard";
    PermissionType2["SpeakerSelection"] = "speakerSelection";
    PermissionType2["StorageAccess"] = "storageAccess";
    PermissionType2["VideoCapture"] = "videoCapture";
    PermissionType2["Vr"] = "vr";
    PermissionType2["WakeLockScreen"] = "wakeLockScreen";
    PermissionType2["WakeLockSystem"] = "wakeLockSystem";
    PermissionType2["WebAppInstallation"] = "webAppInstallation";
    PermissionType2["WebPrinting"] = "webPrinting";
    PermissionType2["WindowManagement"] = "windowManagement";
  })(PermissionType = Browser2.PermissionType || (Browser2.PermissionType = {}));
  let PermissionSetting;
  ((PermissionSetting2) => {
    PermissionSetting2["Granted"] = "granted";
    PermissionSetting2["Denied"] = "denied";
    PermissionSetting2["Prompt"] = "prompt";
  })(PermissionSetting = Browser2.PermissionSetting || (Browser2.PermissionSetting = {}));
  let BrowserCommandId;
  ((BrowserCommandId2) => {
    BrowserCommandId2["OpenTabSearch"] = "openTabSearch";
    BrowserCommandId2["CloseTabSearch"] = "closeTabSearch";
    BrowserCommandId2["OpenGlic"] = "openGlic";
  })(BrowserCommandId = Browser2.BrowserCommandId || (Browser2.BrowserCommandId = {}));
  let SetDownloadBehaviorRequestBehavior;
  ((SetDownloadBehaviorRequestBehavior2) => {
    SetDownloadBehaviorRequestBehavior2["Deny"] = "deny";
    SetDownloadBehaviorRequestBehavior2["Allow"] = "allow";
    SetDownloadBehaviorRequestBehavior2["AllowAndName"] = "allowAndName";
    SetDownloadBehaviorRequestBehavior2["Default"] = "default";
  })(SetDownloadBehaviorRequestBehavior = Browser2.SetDownloadBehaviorRequestBehavior || (Browser2.SetDownloadBehaviorRequestBehavior = {}));
  let DownloadProgressEventState;
  ((DownloadProgressEventState2) => {
    DownloadProgressEventState2["InProgress"] = "inProgress";
    DownloadProgressEventState2["Completed"] = "completed";
    DownloadProgressEventState2["Canceled"] = "canceled";
  })(DownloadProgressEventState = Browser2.DownloadProgressEventState || (Browser2.DownloadProgressEventState = {}));
})(Browser || (Browser = {}));
var CSS;
((CSS2) => {
  let StyleSheetOrigin;
  ((StyleSheetOrigin2) => {
    StyleSheetOrigin2["Injected"] = "injected";
    StyleSheetOrigin2["UserAgent"] = "user-agent";
    StyleSheetOrigin2["Inspector"] = "inspector";
    StyleSheetOrigin2["Regular"] = "regular";
  })(StyleSheetOrigin = CSS2.StyleSheetOrigin || (CSS2.StyleSheetOrigin = {}));
  let CSSRuleType;
  ((CSSRuleType2) => {
    CSSRuleType2["MediaRule"] = "MediaRule";
    CSSRuleType2["SupportsRule"] = "SupportsRule";
    CSSRuleType2["ContainerRule"] = "ContainerRule";
    CSSRuleType2["LayerRule"] = "LayerRule";
    CSSRuleType2["ScopeRule"] = "ScopeRule";
    CSSRuleType2["StyleRule"] = "StyleRule";
    CSSRuleType2["StartingStyleRule"] = "StartingStyleRule";
    CSSRuleType2["NavigationRule"] = "NavigationRule";
  })(CSSRuleType = CSS2.CSSRuleType || (CSS2.CSSRuleType = {}));
  let CSSMediaSource;
  ((CSSMediaSource2) => {
    CSSMediaSource2["MediaRule"] = "mediaRule";
    CSSMediaSource2["ImportRule"] = "importRule";
    CSSMediaSource2["LinkedSheet"] = "linkedSheet";
    CSSMediaSource2["InlineSheet"] = "inlineSheet";
  })(CSSMediaSource = CSS2.CSSMediaSource || (CSS2.CSSMediaSource = {}));
  let CSSAtRuleType;
  ((CSSAtRuleType2) => {
    CSSAtRuleType2["FontFace"] = "font-face";
    CSSAtRuleType2["FontFeatureValues"] = "font-feature-values";
    CSSAtRuleType2["FontPaletteValues"] = "font-palette-values";
    CSSAtRuleType2["CounterStyle"] = "counter-style";
  })(CSSAtRuleType = CSS2.CSSAtRuleType || (CSS2.CSSAtRuleType = {}));
  let CSSAtRuleSubsection;
  ((CSSAtRuleSubsection2) => {
    CSSAtRuleSubsection2["Swash"] = "swash";
    CSSAtRuleSubsection2["Annotation"] = "annotation";
    CSSAtRuleSubsection2["Ornaments"] = "ornaments";
    CSSAtRuleSubsection2["Stylistic"] = "stylistic";
    CSSAtRuleSubsection2["Styleset"] = "styleset";
    CSSAtRuleSubsection2["CharacterVariant"] = "character-variant";
  })(CSSAtRuleSubsection = CSS2.CSSAtRuleSubsection || (CSS2.CSSAtRuleSubsection = {}));
})(CSS || (CSS = {}));
var CacheStorage;
((CacheStorage2) => {
  let CachedResponseType;
  ((CachedResponseType2) => {
    CachedResponseType2["Basic"] = "basic";
    CachedResponseType2["Cors"] = "cors";
    CachedResponseType2["Default"] = "default";
    CachedResponseType2["Error"] = "error";
    CachedResponseType2["OpaqueResponse"] = "opaqueResponse";
    CachedResponseType2["OpaqueRedirect"] = "opaqueRedirect";
  })(CachedResponseType = CacheStorage2.CachedResponseType || (CacheStorage2.CachedResponseType = {}));
})(CacheStorage || (CacheStorage = {}));
var DOM;
((DOM2) => {
  let PseudoType;
  ((PseudoType2) => {
    PseudoType2["FirstLine"] = "first-line";
    PseudoType2["FirstLetter"] = "first-letter";
    PseudoType2["Checkmark"] = "checkmark";
    PseudoType2["Before"] = "before";
    PseudoType2["After"] = "after";
    PseudoType2["ExpandIcon"] = "expand-icon";
    PseudoType2["PickerIcon"] = "picker-icon";
    PseudoType2["InterestButton"] = "interest-button";
    PseudoType2["Marker"] = "marker";
    PseudoType2["Backdrop"] = "backdrop";
    PseudoType2["Column"] = "column";
    PseudoType2["Selection"] = "selection";
    PseudoType2["SearchText"] = "search-text";
    PseudoType2["TargetText"] = "target-text";
    PseudoType2["SpellingError"] = "spelling-error";
    PseudoType2["GrammarError"] = "grammar-error";
    PseudoType2["Highlight"] = "highlight";
    PseudoType2["FirstLineInherited"] = "first-line-inherited";
    PseudoType2["ScrollMarker"] = "scroll-marker";
    PseudoType2["ScrollMarkerGroup"] = "scroll-marker-group";
    PseudoType2["ScrollButton"] = "scroll-button";
    PseudoType2["Scrollbar"] = "scrollbar";
    PseudoType2["ScrollbarThumb"] = "scrollbar-thumb";
    PseudoType2["ScrollbarButton"] = "scrollbar-button";
    PseudoType2["ScrollbarTrack"] = "scrollbar-track";
    PseudoType2["ScrollbarTrackPiece"] = "scrollbar-track-piece";
    PseudoType2["ScrollbarCorner"] = "scrollbar-corner";
    PseudoType2["Resizer"] = "resizer";
    PseudoType2["InputListButton"] = "input-list-button";
    PseudoType2["ViewTransition"] = "view-transition";
    PseudoType2["ViewTransitionGroup"] = "view-transition-group";
    PseudoType2["ViewTransitionImagePair"] = "view-transition-image-pair";
    PseudoType2["ViewTransitionGroupChildren"] = "view-transition-group-children";
    PseudoType2["ViewTransitionOld"] = "view-transition-old";
    PseudoType2["ViewTransitionNew"] = "view-transition-new";
    PseudoType2["Placeholder"] = "placeholder";
    PseudoType2["FileSelectorButton"] = "file-selector-button";
    PseudoType2["DetailsContent"] = "details-content";
    PseudoType2["Picker"] = "picker";
    PseudoType2["SelectListbox"] = "select-listbox";
    PseudoType2["PermissionIcon"] = "permission-icon";
    PseudoType2["OverscrollAreaParent"] = "overscroll-area-parent";
    PseudoType2["Skeleton"] = "skeleton";
  })(PseudoType = DOM2.PseudoType || (DOM2.PseudoType = {}));
  let ShadowRootType;
  ((ShadowRootType2) => {
    ShadowRootType2["UserAgent"] = "user-agent";
    ShadowRootType2["Open"] = "open";
    ShadowRootType2["Closed"] = "closed";
  })(ShadowRootType = DOM2.ShadowRootType || (DOM2.ShadowRootType = {}));
  let CompatibilityMode;
  ((CompatibilityMode2) => {
    CompatibilityMode2["QuirksMode"] = "QuirksMode";
    CompatibilityMode2["LimitedQuirksMode"] = "LimitedQuirksMode";
    CompatibilityMode2["NoQuirksMode"] = "NoQuirksMode";
  })(CompatibilityMode = DOM2.CompatibilityMode || (DOM2.CompatibilityMode = {}));
  let PhysicalAxes;
  ((PhysicalAxes2) => {
    PhysicalAxes2["Horizontal"] = "Horizontal";
    PhysicalAxes2["Vertical"] = "Vertical";
    PhysicalAxes2["Both"] = "Both";
  })(PhysicalAxes = DOM2.PhysicalAxes || (DOM2.PhysicalAxes = {}));
  let LogicalAxes;
  ((LogicalAxes2) => {
    LogicalAxes2["Inline"] = "Inline";
    LogicalAxes2["Block"] = "Block";
    LogicalAxes2["Both"] = "Both";
  })(LogicalAxes = DOM2.LogicalAxes || (DOM2.LogicalAxes = {}));
  let ScrollOrientation;
  ((ScrollOrientation2) => {
    ScrollOrientation2["Horizontal"] = "horizontal";
    ScrollOrientation2["Vertical"] = "vertical";
  })(ScrollOrientation = DOM2.ScrollOrientation || (DOM2.ScrollOrientation = {}));
  let EnableRequestIncludeWhitespace;
  ((EnableRequestIncludeWhitespace2) => {
    EnableRequestIncludeWhitespace2["None"] = "none";
    EnableRequestIncludeWhitespace2["All"] = "all";
  })(EnableRequestIncludeWhitespace = DOM2.EnableRequestIncludeWhitespace || (DOM2.EnableRequestIncludeWhitespace = {}));
  let GetElementByRelationRequestRelation;
  ((GetElementByRelationRequestRelation2) => {
    GetElementByRelationRequestRelation2["PopoverTarget"] = "PopoverTarget";
    GetElementByRelationRequestRelation2["InterestTarget"] = "InterestTarget";
    GetElementByRelationRequestRelation2["CommandFor"] = "CommandFor";
  })(GetElementByRelationRequestRelation = DOM2.GetElementByRelationRequestRelation || (DOM2.GetElementByRelationRequestRelation = {}));
  let SetTextMarkerRequestType;
  ((SetTextMarkerRequestType2) => {
    SetTextMarkerRequestType2["Spelling"] = "spelling";
    SetTextMarkerRequestType2["Grammar"] = "grammar";
  })(SetTextMarkerRequestType = DOM2.SetTextMarkerRequestType || (DOM2.SetTextMarkerRequestType = {}));
})(DOM || (DOM = {}));
var DOMDebugger;
((DOMDebugger2) => {
  let DOMBreakpointType;
  ((DOMBreakpointType2) => {
    DOMBreakpointType2["SubtreeModified"] = "subtree-modified";
    DOMBreakpointType2["AttributeModified"] = "attribute-modified";
    DOMBreakpointType2["NodeRemoved"] = "node-removed";
  })(DOMBreakpointType = DOMDebugger2.DOMBreakpointType || (DOMDebugger2.DOMBreakpointType = {}));
  let CSPViolationType;
  ((CSPViolationType2) => {
    CSPViolationType2["TrustedtypeSinkViolation"] = "trustedtype-sink-violation";
    CSPViolationType2["TrustedtypePolicyViolation"] = "trustedtype-policy-violation";
  })(CSPViolationType = DOMDebugger2.CSPViolationType || (DOMDebugger2.CSPViolationType = {}));
})(DOMDebugger || (DOMDebugger = {}));
var Emulation;
((Emulation2) => {
  let ScreenOrientationType;
  ((ScreenOrientationType2) => {
    ScreenOrientationType2["PortraitPrimary"] = "portraitPrimary";
    ScreenOrientationType2["PortraitSecondary"] = "portraitSecondary";
    ScreenOrientationType2["LandscapePrimary"] = "landscapePrimary";
    ScreenOrientationType2["LandscapeSecondary"] = "landscapeSecondary";
  })(ScreenOrientationType = Emulation2.ScreenOrientationType || (Emulation2.ScreenOrientationType = {}));
  let DisplayFeatureOrientation;
  ((DisplayFeatureOrientation2) => {
    DisplayFeatureOrientation2["Vertical"] = "vertical";
    DisplayFeatureOrientation2["Horizontal"] = "horizontal";
  })(DisplayFeatureOrientation = Emulation2.DisplayFeatureOrientation || (Emulation2.DisplayFeatureOrientation = {}));
  let DevicePostureType;
  ((DevicePostureType2) => {
    DevicePostureType2["Continuous"] = "continuous";
    DevicePostureType2["Folded"] = "folded";
  })(DevicePostureType = Emulation2.DevicePostureType || (Emulation2.DevicePostureType = {}));
  let VirtualTimePolicy;
  ((VirtualTimePolicy2) => {
    VirtualTimePolicy2["Advance"] = "advance";
    VirtualTimePolicy2["Pause"] = "pause";
    VirtualTimePolicy2["PauseIfNetworkFetchesPending"] = "pauseIfNetworkFetchesPending";
  })(VirtualTimePolicy = Emulation2.VirtualTimePolicy || (Emulation2.VirtualTimePolicy = {}));
  let SensorType;
  ((SensorType2) => {
    SensorType2["AbsoluteOrientation"] = "absolute-orientation";
    SensorType2["Accelerometer"] = "accelerometer";
    SensorType2["AmbientLight"] = "ambient-light";
    SensorType2["Gravity"] = "gravity";
    SensorType2["Gyroscope"] = "gyroscope";
    SensorType2["LinearAcceleration"] = "linear-acceleration";
    SensorType2["Magnetometer"] = "magnetometer";
    SensorType2["RelativeOrientation"] = "relative-orientation";
  })(SensorType = Emulation2.SensorType || (Emulation2.SensorType = {}));
  let PressureSource;
  ((PressureSource2) => {
    PressureSource2["Cpu"] = "cpu";
  })(PressureSource = Emulation2.PressureSource || (Emulation2.PressureSource = {}));
  let PressureState;
  ((PressureState2) => {
    PressureState2["Nominal"] = "nominal";
    PressureState2["Fair"] = "fair";
    PressureState2["Serious"] = "serious";
    PressureState2["Critical"] = "critical";
  })(PressureState = Emulation2.PressureState || (Emulation2.PressureState = {}));
  let DisabledImageType;
  ((DisabledImageType2) => {
    DisabledImageType2["Avif"] = "avif";
    DisabledImageType2["Jxl"] = "jxl";
    DisabledImageType2["Webp"] = "webp";
  })(DisabledImageType = Emulation2.DisabledImageType || (Emulation2.DisabledImageType = {}));
  let SetDeviceMetricsOverrideRequestScrollbarType;
  ((SetDeviceMetricsOverrideRequestScrollbarType2) => {
    SetDeviceMetricsOverrideRequestScrollbarType2["Overlay"] = "overlay";
    SetDeviceMetricsOverrideRequestScrollbarType2["Classic"] = "classic";
    SetDeviceMetricsOverrideRequestScrollbarType2["Default"] = "default";
  })(SetDeviceMetricsOverrideRequestScrollbarType = Emulation2.SetDeviceMetricsOverrideRequestScrollbarType || (Emulation2.SetDeviceMetricsOverrideRequestScrollbarType = {}));
  let SetDeviceMetricsOverrideRequestViewportMeta;
  ((SetDeviceMetricsOverrideRequestViewportMeta2) => {
    SetDeviceMetricsOverrideRequestViewportMeta2["Enable"] = "enable";
    SetDeviceMetricsOverrideRequestViewportMeta2["Default"] = "default";
  })(SetDeviceMetricsOverrideRequestViewportMeta = Emulation2.SetDeviceMetricsOverrideRequestViewportMeta || (Emulation2.SetDeviceMetricsOverrideRequestViewportMeta = {}));
  let SetDeviceMetricsOverrideRequestTextLayoutMode;
  ((SetDeviceMetricsOverrideRequestTextLayoutMode2) => {
    SetDeviceMetricsOverrideRequestTextLayoutMode2["Mobile"] = "mobile";
    SetDeviceMetricsOverrideRequestTextLayoutMode2["Default"] = "default";
  })(SetDeviceMetricsOverrideRequestTextLayoutMode = Emulation2.SetDeviceMetricsOverrideRequestTextLayoutMode || (Emulation2.SetDeviceMetricsOverrideRequestTextLayoutMode = {}));
  let SetEmitTouchEventsForMouseRequestConfiguration;
  ((SetEmitTouchEventsForMouseRequestConfiguration2) => {
    SetEmitTouchEventsForMouseRequestConfiguration2["Mobile"] = "mobile";
    SetEmitTouchEventsForMouseRequestConfiguration2["Desktop"] = "desktop";
  })(SetEmitTouchEventsForMouseRequestConfiguration = Emulation2.SetEmitTouchEventsForMouseRequestConfiguration || (Emulation2.SetEmitTouchEventsForMouseRequestConfiguration = {}));
  let SetEmulatedVisionDeficiencyRequestType;
  ((SetEmulatedVisionDeficiencyRequestType2) => {
    SetEmulatedVisionDeficiencyRequestType2["None"] = "none";
    SetEmulatedVisionDeficiencyRequestType2["BlurredVision"] = "blurredVision";
    SetEmulatedVisionDeficiencyRequestType2["ReducedContrast"] = "reducedContrast";
    SetEmulatedVisionDeficiencyRequestType2["Achromatopsia"] = "achromatopsia";
    SetEmulatedVisionDeficiencyRequestType2["Deuteranopia"] = "deuteranopia";
    SetEmulatedVisionDeficiencyRequestType2["Protanopia"] = "protanopia";
    SetEmulatedVisionDeficiencyRequestType2["Tritanopia"] = "tritanopia";
  })(SetEmulatedVisionDeficiencyRequestType = Emulation2.SetEmulatedVisionDeficiencyRequestType || (Emulation2.SetEmulatedVisionDeficiencyRequestType = {}));
  let SetCPUPerformanceOverrideRequestPerformanceTier;
  ((SetCPUPerformanceOverrideRequestPerformanceTier2) => {
    SetCPUPerformanceOverrideRequestPerformanceTier2["Unknown"] = "unknown";
    SetCPUPerformanceOverrideRequestPerformanceTier2["Low"] = "low";
    SetCPUPerformanceOverrideRequestPerformanceTier2["Mid"] = "mid";
    SetCPUPerformanceOverrideRequestPerformanceTier2["High"] = "high";
    SetCPUPerformanceOverrideRequestPerformanceTier2["Ultra"] = "ultra";
  })(SetCPUPerformanceOverrideRequestPerformanceTier = Emulation2.SetCPUPerformanceOverrideRequestPerformanceTier || (Emulation2.SetCPUPerformanceOverrideRequestPerformanceTier = {}));
})(Emulation || (Emulation = {}));
var Extensions;
((Extensions2) => {
  let StorageArea;
  ((StorageArea2) => {
    StorageArea2["Session"] = "session";
    StorageArea2["Local"] = "local";
    StorageArea2["Sync"] = "sync";
    StorageArea2["Managed"] = "managed";
  })(StorageArea = Extensions2.StorageArea || (Extensions2.StorageArea = {}));
})(Extensions || (Extensions = {}));
var Fetch;
((Fetch2) => {
  let RequestStage;
  ((RequestStage2) => {
    RequestStage2["Request"] = "Request";
    RequestStage2["Response"] = "Response";
  })(RequestStage = Fetch2.RequestStage || (Fetch2.RequestStage = {}));
  let AuthChallengeSource;
  ((AuthChallengeSource2) => {
    AuthChallengeSource2["Server"] = "Server";
    AuthChallengeSource2["Proxy"] = "Proxy";
  })(AuthChallengeSource = Fetch2.AuthChallengeSource || (Fetch2.AuthChallengeSource = {}));
  let AuthChallengeResponseResponse;
  ((AuthChallengeResponseResponse2) => {
    AuthChallengeResponseResponse2["Default"] = "Default";
    AuthChallengeResponseResponse2["CancelAuth"] = "CancelAuth";
    AuthChallengeResponseResponse2["ProvideCredentials"] = "ProvideCredentials";
  })(AuthChallengeResponseResponse = Fetch2.AuthChallengeResponseResponse || (Fetch2.AuthChallengeResponseResponse = {}));
})(Fetch || (Fetch = {}));
var IndexedDB;
((IndexedDB2) => {
  let KeyType;
  ((KeyType2) => {
    KeyType2["Number"] = "number";
    KeyType2["String"] = "string";
    KeyType2["Date"] = "date";
    KeyType2["Array"] = "array";
  })(KeyType = IndexedDB2.KeyType || (IndexedDB2.KeyType = {}));
  let KeyPathType;
  ((KeyPathType2) => {
    KeyPathType2["Null"] = "null";
    KeyPathType2["String"] = "string";
    KeyPathType2["Array"] = "array";
  })(KeyPathType = IndexedDB2.KeyPathType || (IndexedDB2.KeyPathType = {}));
})(IndexedDB || (IndexedDB = {}));
var Input;
((Input2) => {
  let GestureSourceType;
  ((GestureSourceType2) => {
    GestureSourceType2["Default"] = "default";
    GestureSourceType2["Touch"] = "touch";
    GestureSourceType2["Mouse"] = "mouse";
  })(GestureSourceType = Input2.GestureSourceType || (Input2.GestureSourceType = {}));
  let MouseButton;
  ((MouseButton2) => {
    MouseButton2["None"] = "none";
    MouseButton2["Left"] = "left";
    MouseButton2["Middle"] = "middle";
    MouseButton2["Right"] = "right";
    MouseButton2["Back"] = "back";
    MouseButton2["Forward"] = "forward";
  })(MouseButton = Input2.MouseButton || (Input2.MouseButton = {}));
  let DispatchDragEventRequestType;
  ((DispatchDragEventRequestType2) => {
    DispatchDragEventRequestType2["DragEnter"] = "dragEnter";
    DispatchDragEventRequestType2["DragOver"] = "dragOver";
    DispatchDragEventRequestType2["Drop"] = "drop";
    DispatchDragEventRequestType2["DragCancel"] = "dragCancel";
  })(DispatchDragEventRequestType = Input2.DispatchDragEventRequestType || (Input2.DispatchDragEventRequestType = {}));
  let DispatchKeyEventRequestType;
  ((DispatchKeyEventRequestType2) => {
    DispatchKeyEventRequestType2["KeyDown"] = "keyDown";
    DispatchKeyEventRequestType2["KeyUp"] = "keyUp";
    DispatchKeyEventRequestType2["RawKeyDown"] = "rawKeyDown";
    DispatchKeyEventRequestType2["Char"] = "char";
  })(DispatchKeyEventRequestType = Input2.DispatchKeyEventRequestType || (Input2.DispatchKeyEventRequestType = {}));
  let DispatchMouseEventRequestType;
  ((DispatchMouseEventRequestType2) => {
    DispatchMouseEventRequestType2["MousePressed"] = "mousePressed";
    DispatchMouseEventRequestType2["MouseReleased"] = "mouseReleased";
    DispatchMouseEventRequestType2["MouseMoved"] = "mouseMoved";
    DispatchMouseEventRequestType2["MouseWheel"] = "mouseWheel";
  })(DispatchMouseEventRequestType = Input2.DispatchMouseEventRequestType || (Input2.DispatchMouseEventRequestType = {}));
  let DispatchMouseEventRequestPointerType;
  ((DispatchMouseEventRequestPointerType2) => {
    DispatchMouseEventRequestPointerType2["Mouse"] = "mouse";
    DispatchMouseEventRequestPointerType2["Pen"] = "pen";
  })(DispatchMouseEventRequestPointerType = Input2.DispatchMouseEventRequestPointerType || (Input2.DispatchMouseEventRequestPointerType = {}));
  let DispatchTouchEventRequestType;
  ((DispatchTouchEventRequestType2) => {
    DispatchTouchEventRequestType2["TouchStart"] = "touchStart";
    DispatchTouchEventRequestType2["TouchEnd"] = "touchEnd";
    DispatchTouchEventRequestType2["TouchMove"] = "touchMove";
    DispatchTouchEventRequestType2["TouchCancel"] = "touchCancel";
  })(DispatchTouchEventRequestType = Input2.DispatchTouchEventRequestType || (Input2.DispatchTouchEventRequestType = {}));
  let EmulateTouchFromMouseEventRequestType;
  ((EmulateTouchFromMouseEventRequestType2) => {
    EmulateTouchFromMouseEventRequestType2["MousePressed"] = "mousePressed";
    EmulateTouchFromMouseEventRequestType2["MouseReleased"] = "mouseReleased";
    EmulateTouchFromMouseEventRequestType2["MouseMoved"] = "mouseMoved";
    EmulateTouchFromMouseEventRequestType2["MouseWheel"] = "mouseWheel";
  })(EmulateTouchFromMouseEventRequestType = Input2.EmulateTouchFromMouseEventRequestType || (Input2.EmulateTouchFromMouseEventRequestType = {}));
})(Input || (Input = {}));
var LayerTree;
((LayerTree2) => {
  let ScrollRectType;
  ((ScrollRectType2) => {
    ScrollRectType2["RepaintsOnScroll"] = "RepaintsOnScroll";
    ScrollRectType2["TouchEventHandler"] = "TouchEventHandler";
    ScrollRectType2["WheelEventHandler"] = "WheelEventHandler";
  })(ScrollRectType = LayerTree2.ScrollRectType || (LayerTree2.ScrollRectType = {}));
})(LayerTree || (LayerTree = {}));
var Log;
((Log2) => {
  let LogEntrySource;
  ((LogEntrySource2) => {
    LogEntrySource2["XML"] = "xml";
    LogEntrySource2["Javascript"] = "javascript";
    LogEntrySource2["Network"] = "network";
    LogEntrySource2["Storage"] = "storage";
    LogEntrySource2["Appcache"] = "appcache";
    LogEntrySource2["Rendering"] = "rendering";
    LogEntrySource2["Security"] = "security";
    LogEntrySource2["Deprecation"] = "deprecation";
    LogEntrySource2["Worker"] = "worker";
    LogEntrySource2["Violation"] = "violation";
    LogEntrySource2["Intervention"] = "intervention";
    LogEntrySource2["Recommendation"] = "recommendation";
    LogEntrySource2["Other"] = "other";
  })(LogEntrySource = Log2.LogEntrySource || (Log2.LogEntrySource = {}));
  let LogEntryLevel;
  ((LogEntryLevel2) => {
    LogEntryLevel2["Verbose"] = "verbose";
    LogEntryLevel2["Info"] = "info";
    LogEntryLevel2["Warning"] = "warning";
    LogEntryLevel2["Error"] = "error";
  })(LogEntryLevel = Log2.LogEntryLevel || (Log2.LogEntryLevel = {}));
  let LogEntryCategory;
  ((LogEntryCategory2) => {
    LogEntryCategory2["Cors"] = "cors";
    LogEntryCategory2["Fetch4xx"] = "fetch-4xx";
    LogEntryCategory2["Xhr4xx"] = "xhr-4xx";
  })(LogEntryCategory = Log2.LogEntryCategory || (Log2.LogEntryCategory = {}));
  let ViolationSettingName;
  ((ViolationSettingName2) => {
    ViolationSettingName2["LongTask"] = "longTask";
    ViolationSettingName2["LongLayout"] = "longLayout";
    ViolationSettingName2["BlockedEvent"] = "blockedEvent";
    ViolationSettingName2["BlockedParser"] = "blockedParser";
    ViolationSettingName2["DiscouragedAPIUse"] = "discouragedAPIUse";
    ViolationSettingName2["Handler"] = "handler";
    ViolationSettingName2["RecurringHandler"] = "recurringHandler";
  })(ViolationSettingName = Log2.ViolationSettingName || (Log2.ViolationSettingName = {}));
})(Log || (Log = {}));
var Media;
((Media2) => {
  let PlayerMessageLevel;
  ((PlayerMessageLevel2) => {
    PlayerMessageLevel2["Error"] = "error";
    PlayerMessageLevel2["Warning"] = "warning";
    PlayerMessageLevel2["Info"] = "info";
    PlayerMessageLevel2["Debug"] = "debug";
  })(PlayerMessageLevel = Media2.PlayerMessageLevel || (Media2.PlayerMessageLevel = {}));
})(Media || (Media = {}));
var Memory;
((Memory2) => {
  let PressureLevel;
  ((PressureLevel2) => {
    PressureLevel2["Moderate"] = "moderate";
    PressureLevel2["Critical"] = "critical";
  })(PressureLevel = Memory2.PressureLevel || (Memory2.PressureLevel = {}));
})(Memory || (Memory = {}));
var Network;
((Network3) => {
  let ResourceType5;
  ((ResourceType6) => {
    ResourceType6["Document"] = "Document";
    ResourceType6["Stylesheet"] = "Stylesheet";
    ResourceType6["Image"] = "Image";
    ResourceType6["Media"] = "Media";
    ResourceType6["Font"] = "Font";
    ResourceType6["Script"] = "Script";
    ResourceType6["TextTrack"] = "TextTrack";
    ResourceType6["XHR"] = "XHR";
    ResourceType6["Fetch"] = "Fetch";
    ResourceType6["Prefetch"] = "Prefetch";
    ResourceType6["EventSource"] = "EventSource";
    ResourceType6["WebSocket"] = "WebSocket";
    ResourceType6["Manifest"] = "Manifest";
    ResourceType6["SignedExchange"] = "SignedExchange";
    ResourceType6["Ping"] = "Ping";
    ResourceType6["CSPViolationReport"] = "CSPViolationReport";
    ResourceType6["Preflight"] = "Preflight";
    ResourceType6["FedCM"] = "FedCM";
    ResourceType6["EmailVerification"] = "EmailVerification";
    ResourceType6["Other"] = "Other";
  })(ResourceType5 = Network3.ResourceType || (Network3.ResourceType = {}));
  let ErrorReason;
  ((ErrorReason2) => {
    ErrorReason2["Failed"] = "Failed";
    ErrorReason2["Aborted"] = "Aborted";
    ErrorReason2["TimedOut"] = "TimedOut";
    ErrorReason2["AccessDenied"] = "AccessDenied";
    ErrorReason2["ConnectionClosed"] = "ConnectionClosed";
    ErrorReason2["ConnectionReset"] = "ConnectionReset";
    ErrorReason2["ConnectionRefused"] = "ConnectionRefused";
    ErrorReason2["ConnectionAborted"] = "ConnectionAborted";
    ErrorReason2["ConnectionFailed"] = "ConnectionFailed";
    ErrorReason2["NameNotResolved"] = "NameNotResolved";
    ErrorReason2["InternetDisconnected"] = "InternetDisconnected";
    ErrorReason2["AddressUnreachable"] = "AddressUnreachable";
    ErrorReason2["BlockedByClient"] = "BlockedByClient";
    ErrorReason2["BlockedByResponse"] = "BlockedByResponse";
  })(ErrorReason = Network3.ErrorReason || (Network3.ErrorReason = {}));
  let ConnectionType;
  ((ConnectionType2) => {
    ConnectionType2["None"] = "none";
    ConnectionType2["Cellular2g"] = "cellular2g";
    ConnectionType2["Cellular3g"] = "cellular3g";
    ConnectionType2["Cellular4g"] = "cellular4g";
    ConnectionType2["Bluetooth"] = "bluetooth";
    ConnectionType2["Ethernet"] = "ethernet";
    ConnectionType2["Wifi"] = "wifi";
    ConnectionType2["Wimax"] = "wimax";
    ConnectionType2["Other"] = "other";
  })(ConnectionType = Network3.ConnectionType || (Network3.ConnectionType = {}));
  let CookieSameSite;
  ((CookieSameSite2) => {
    CookieSameSite2["Strict"] = "Strict";
    CookieSameSite2["Lax"] = "Lax";
    CookieSameSite2["None"] = "None";
  })(CookieSameSite = Network3.CookieSameSite || (Network3.CookieSameSite = {}));
  let CookiePriority;
  ((CookiePriority2) => {
    CookiePriority2["Low"] = "Low";
    CookiePriority2["Medium"] = "Medium";
    CookiePriority2["High"] = "High";
  })(CookiePriority = Network3.CookiePriority || (Network3.CookiePriority = {}));
  let CookieSourceScheme;
  ((CookieSourceScheme2) => {
    CookieSourceScheme2["Unset"] = "Unset";
    CookieSourceScheme2["NonSecure"] = "NonSecure";
    CookieSourceScheme2["Secure"] = "Secure";
  })(CookieSourceScheme = Network3.CookieSourceScheme || (Network3.CookieSourceScheme = {}));
  let ResourcePriority;
  ((ResourcePriority2) => {
    ResourcePriority2["VeryLow"] = "VeryLow";
    ResourcePriority2["Low"] = "Low";
    ResourcePriority2["Medium"] = "Medium";
    ResourcePriority2["High"] = "High";
    ResourcePriority2["VeryHigh"] = "VeryHigh";
  })(ResourcePriority = Network3.ResourcePriority || (Network3.ResourcePriority = {}));
  let RenderBlockingBehavior;
  ((RenderBlockingBehavior2) => {
    RenderBlockingBehavior2["Blocking"] = "Blocking";
    RenderBlockingBehavior2["InBodyParserBlocking"] = "InBodyParserBlocking";
    RenderBlockingBehavior2["NonBlocking"] = "NonBlocking";
    RenderBlockingBehavior2["NonBlockingDynamic"] = "NonBlockingDynamic";
    RenderBlockingBehavior2["PotentiallyBlocking"] = "PotentiallyBlocking";
  })(RenderBlockingBehavior = Network3.RenderBlockingBehavior || (Network3.RenderBlockingBehavior = {}));
  let RequestReferrerPolicy;
  ((RequestReferrerPolicy2) => {
    RequestReferrerPolicy2["UnsafeUrl"] = "unsafe-url";
    RequestReferrerPolicy2["NoReferrerWhenDowngrade"] = "no-referrer-when-downgrade";
    RequestReferrerPolicy2["NoReferrer"] = "no-referrer";
    RequestReferrerPolicy2["Origin"] = "origin";
    RequestReferrerPolicy2["OriginWhenCrossOrigin"] = "origin-when-cross-origin";
    RequestReferrerPolicy2["SameOrigin"] = "same-origin";
    RequestReferrerPolicy2["StrictOrigin"] = "strict-origin";
    RequestReferrerPolicy2["StrictOriginWhenCrossOrigin"] = "strict-origin-when-cross-origin";
  })(RequestReferrerPolicy = Network3.RequestReferrerPolicy || (Network3.RequestReferrerPolicy = {}));
  let CertificateTransparencyCompliance;
  ((CertificateTransparencyCompliance2) => {
    CertificateTransparencyCompliance2["Unknown"] = "unknown";
    CertificateTransparencyCompliance2["NotCompliant"] = "not-compliant";
    CertificateTransparencyCompliance2["Compliant"] = "compliant";
  })(CertificateTransparencyCompliance = Network3.CertificateTransparencyCompliance || (Network3.CertificateTransparencyCompliance = {}));
  let BlockedReason;
  ((BlockedReason2) => {
    BlockedReason2["Other"] = "other";
    BlockedReason2["Csp"] = "csp";
    BlockedReason2["MixedContent"] = "mixed-content";
    BlockedReason2["Origin"] = "origin";
    BlockedReason2["Inspector"] = "inspector";
    BlockedReason2["Integrity"] = "integrity";
    BlockedReason2["SubresourceFilter"] = "subresource-filter";
    BlockedReason2["ContentType"] = "content-type";
    BlockedReason2["CoepFrameResourceNeedsCoepHeader"] = "coep-frame-resource-needs-coep-header";
    BlockedReason2["CoopSandboxedIframeCannotNavigateToCoopPage"] = "coop-sandboxed-iframe-cannot-navigate-to-coop-page";
    BlockedReason2["CorpNotSameOrigin"] = "corp-not-same-origin";
    BlockedReason2["CorpNotSameOriginAfterDefaultedToSameOriginByCoep"] = "corp-not-same-origin-after-defaulted-to-same-origin-by-coep";
    BlockedReason2["CorpNotSameOriginAfterDefaultedToSameOriginByDip"] = "corp-not-same-origin-after-defaulted-to-same-origin-by-dip";
    BlockedReason2["CorpNotSameOriginAfterDefaultedToSameOriginByCoepAndDip"] = "corp-not-same-origin-after-defaulted-to-same-origin-by-coep-and-dip";
    BlockedReason2["CorpNotSameSite"] = "corp-not-same-site";
    BlockedReason2["SriMessageSignatureMismatch"] = "sri-message-signature-mismatch";
  })(BlockedReason = Network3.BlockedReason || (Network3.BlockedReason = {}));
  let CorsError;
  ((CorsError2) => {
    CorsError2["DisallowedByMode"] = "DisallowedByMode";
    CorsError2["InvalidResponse"] = "InvalidResponse";
    CorsError2["WildcardOriginNotAllowed"] = "WildcardOriginNotAllowed";
    CorsError2["MissingAllowOriginHeader"] = "MissingAllowOriginHeader";
    CorsError2["MultipleAllowOriginValues"] = "MultipleAllowOriginValues";
    CorsError2["InvalidAllowOriginValue"] = "InvalidAllowOriginValue";
    CorsError2["AllowOriginMismatch"] = "AllowOriginMismatch";
    CorsError2["InvalidAllowCredentials"] = "InvalidAllowCredentials";
    CorsError2["CorsDisabledScheme"] = "CorsDisabledScheme";
    CorsError2["PreflightInvalidStatus"] = "PreflightInvalidStatus";
    CorsError2["PreflightDisallowedRedirect"] = "PreflightDisallowedRedirect";
    CorsError2["PreflightWildcardOriginNotAllowed"] = "PreflightWildcardOriginNotAllowed";
    CorsError2["PreflightMissingAllowOriginHeader"] = "PreflightMissingAllowOriginHeader";
    CorsError2["PreflightMultipleAllowOriginValues"] = "PreflightMultipleAllowOriginValues";
    CorsError2["PreflightInvalidAllowOriginValue"] = "PreflightInvalidAllowOriginValue";
    CorsError2["PreflightAllowOriginMismatch"] = "PreflightAllowOriginMismatch";
    CorsError2["PreflightInvalidAllowCredentials"] = "PreflightInvalidAllowCredentials";
    CorsError2["PreflightMissingAllowExternal"] = "PreflightMissingAllowExternal";
    CorsError2["PreflightInvalidAllowExternal"] = "PreflightInvalidAllowExternal";
    CorsError2["InvalidAllowMethodsPreflightResponse"] = "InvalidAllowMethodsPreflightResponse";
    CorsError2["InvalidAllowHeadersPreflightResponse"] = "InvalidAllowHeadersPreflightResponse";
    CorsError2["MethodDisallowedByPreflightResponse"] = "MethodDisallowedByPreflightResponse";
    CorsError2["HeaderDisallowedByPreflightResponse"] = "HeaderDisallowedByPreflightResponse";
    CorsError2["RedirectContainsCredentials"] = "RedirectContainsCredentials";
    CorsError2["InsecureLocalNetwork"] = "InsecureLocalNetwork";
    CorsError2["InvalidLocalNetworkAccess"] = "InvalidLocalNetworkAccess";
    CorsError2["NoCorsRedirectModeNotFollow"] = "NoCorsRedirectModeNotFollow";
    CorsError2["LocalNetworkAccessPermissionDenied"] = "LocalNetworkAccessPermissionDenied";
  })(CorsError = Network3.CorsError || (Network3.CorsError = {}));
  let ServiceWorkerResponseSource;
  ((ServiceWorkerResponseSource2) => {
    ServiceWorkerResponseSource2["CacheStorage"] = "cache-storage";
    ServiceWorkerResponseSource2["HttpCache"] = "http-cache";
    ServiceWorkerResponseSource2["FallbackCode"] = "fallback-code";
    ServiceWorkerResponseSource2["Network"] = "network";
  })(ServiceWorkerResponseSource = Network3.ServiceWorkerResponseSource || (Network3.ServiceWorkerResponseSource = {}));
  let TrustTokenParamsRefreshPolicy;
  ((TrustTokenParamsRefreshPolicy2) => {
    TrustTokenParamsRefreshPolicy2["UseCached"] = "UseCached";
    TrustTokenParamsRefreshPolicy2["Refresh"] = "Refresh";
  })(TrustTokenParamsRefreshPolicy = Network3.TrustTokenParamsRefreshPolicy || (Network3.TrustTokenParamsRefreshPolicy = {}));
  let TrustTokenOperationType;
  ((TrustTokenOperationType2) => {
    TrustTokenOperationType2["Issuance"] = "Issuance";
    TrustTokenOperationType2["Redemption"] = "Redemption";
    TrustTokenOperationType2["Signing"] = "Signing";
  })(TrustTokenOperationType = Network3.TrustTokenOperationType || (Network3.TrustTokenOperationType = {}));
  let AlternateProtocolUsage;
  ((AlternateProtocolUsage2) => {
    AlternateProtocolUsage2["AlternativeJobWonWithoutRace"] = "alternativeJobWonWithoutRace";
    AlternateProtocolUsage2["AlternativeJobWonRace"] = "alternativeJobWonRace";
    AlternateProtocolUsage2["MainJobWonRace"] = "mainJobWonRace";
    AlternateProtocolUsage2["MappingMissing"] = "mappingMissing";
    AlternateProtocolUsage2["Broken"] = "broken";
    AlternateProtocolUsage2["DnsAlpnH3JobWonWithoutRace"] = "dnsAlpnH3JobWonWithoutRace";
    AlternateProtocolUsage2["DnsAlpnH3JobWonRace"] = "dnsAlpnH3JobWonRace";
    AlternateProtocolUsage2["UnspecifiedReason"] = "unspecifiedReason";
  })(AlternateProtocolUsage = Network3.AlternateProtocolUsage || (Network3.AlternateProtocolUsage = {}));
  let ServiceWorkerRouterSource;
  ((ServiceWorkerRouterSource2) => {
    ServiceWorkerRouterSource2["Network"] = "network";
    ServiceWorkerRouterSource2["Cache"] = "cache";
    ServiceWorkerRouterSource2["FetchEvent"] = "fetch-event";
    ServiceWorkerRouterSource2["RaceNetworkAndFetchHandler"] = "race-network-and-fetch-handler";
    ServiceWorkerRouterSource2["RaceNetworkAndCache"] = "race-network-and-cache";
  })(ServiceWorkerRouterSource = Network3.ServiceWorkerRouterSource || (Network3.ServiceWorkerRouterSource = {}));
  let InitiatorType;
  ((InitiatorType2) => {
    InitiatorType2["Parser"] = "parser";
    InitiatorType2["Script"] = "script";
    InitiatorType2["Preload"] = "preload";
    InitiatorType2["SignedExchange"] = "SignedExchange";
    InitiatorType2["Preflight"] = "preflight";
    InitiatorType2["FedCM"] = "FedCM";
    InitiatorType2["EmailVerification"] = "EmailVerification";
    InitiatorType2["Other"] = "other";
  })(InitiatorType = Network3.InitiatorType || (Network3.InitiatorType = {}));
  let SetCookieBlockedReason;
  ((SetCookieBlockedReason2) => {
    SetCookieBlockedReason2["SecureOnly"] = "SecureOnly";
    SetCookieBlockedReason2["SameSiteStrict"] = "SameSiteStrict";
    SetCookieBlockedReason2["SameSiteLax"] = "SameSiteLax";
    SetCookieBlockedReason2["SameSiteUnspecifiedTreatedAsLax"] = "SameSiteUnspecifiedTreatedAsLax";
    SetCookieBlockedReason2["SameSiteNoneInsecure"] = "SameSiteNoneInsecure";
    SetCookieBlockedReason2["UserPreferences"] = "UserPreferences";
    SetCookieBlockedReason2["ThirdPartyPhaseout"] = "ThirdPartyPhaseout";
    SetCookieBlockedReason2["SyntaxError"] = "SyntaxError";
    SetCookieBlockedReason2["SchemeNotSupported"] = "SchemeNotSupported";
    SetCookieBlockedReason2["OverwriteSecure"] = "OverwriteSecure";
    SetCookieBlockedReason2["InvalidDomain"] = "InvalidDomain";
    SetCookieBlockedReason2["InvalidPrefix"] = "InvalidPrefix";
    SetCookieBlockedReason2["UnknownError"] = "UnknownError";
    SetCookieBlockedReason2["SchemefulSameSiteStrict"] = "SchemefulSameSiteStrict";
    SetCookieBlockedReason2["SchemefulSameSiteLax"] = "SchemefulSameSiteLax";
    SetCookieBlockedReason2["SchemefulSameSiteUnspecifiedTreatedAsLax"] = "SchemefulSameSiteUnspecifiedTreatedAsLax";
    SetCookieBlockedReason2["NameValuePairExceedsMaxSize"] = "NameValuePairExceedsMaxSize";
    SetCookieBlockedReason2["DisallowedCharacter"] = "DisallowedCharacter";
    SetCookieBlockedReason2["NoCookieContent"] = "NoCookieContent";
  })(SetCookieBlockedReason = Network3.SetCookieBlockedReason || (Network3.SetCookieBlockedReason = {}));
  let CookieBlockedReason;
  ((CookieBlockedReason2) => {
    CookieBlockedReason2["SecureOnly"] = "SecureOnly";
    CookieBlockedReason2["NotOnPath"] = "NotOnPath";
    CookieBlockedReason2["DomainMismatch"] = "DomainMismatch";
    CookieBlockedReason2["SameSiteStrict"] = "SameSiteStrict";
    CookieBlockedReason2["SameSiteLax"] = "SameSiteLax";
    CookieBlockedReason2["SameSiteUnspecifiedTreatedAsLax"] = "SameSiteUnspecifiedTreatedAsLax";
    CookieBlockedReason2["SameSiteNoneInsecure"] = "SameSiteNoneInsecure";
    CookieBlockedReason2["UserPreferences"] = "UserPreferences";
    CookieBlockedReason2["ThirdPartyPhaseout"] = "ThirdPartyPhaseout";
    CookieBlockedReason2["UnknownError"] = "UnknownError";
    CookieBlockedReason2["SchemefulSameSiteStrict"] = "SchemefulSameSiteStrict";
    CookieBlockedReason2["SchemefulSameSiteLax"] = "SchemefulSameSiteLax";
    CookieBlockedReason2["SchemefulSameSiteUnspecifiedTreatedAsLax"] = "SchemefulSameSiteUnspecifiedTreatedAsLax";
    CookieBlockedReason2["NameValuePairExceedsMaxSize"] = "NameValuePairExceedsMaxSize";
    CookieBlockedReason2["PortMismatch"] = "PortMismatch";
    CookieBlockedReason2["SchemeMismatch"] = "SchemeMismatch";
    CookieBlockedReason2["AnonymousContext"] = "AnonymousContext";
  })(CookieBlockedReason = Network3.CookieBlockedReason || (Network3.CookieBlockedReason = {}));
  let CookieExemptionReason;
  ((CookieExemptionReason2) => {
    CookieExemptionReason2["None"] = "None";
    CookieExemptionReason2["UserSetting"] = "UserSetting";
    CookieExemptionReason2["EnterprisePolicy"] = "EnterprisePolicy";
    CookieExemptionReason2["StorageAccess"] = "StorageAccess";
    CookieExemptionReason2["TopLevelStorageAccess"] = "TopLevelStorageAccess";
    CookieExemptionReason2["Scheme"] = "Scheme";
    CookieExemptionReason2["SameSiteNoneCookiesInSandbox"] = "SameSiteNoneCookiesInSandbox";
  })(CookieExemptionReason = Network3.CookieExemptionReason || (Network3.CookieExemptionReason = {}));
  let AuthChallengeSource;
  ((AuthChallengeSource2) => {
    AuthChallengeSource2["Server"] = "Server";
    AuthChallengeSource2["Proxy"] = "Proxy";
  })(AuthChallengeSource = Network3.AuthChallengeSource || (Network3.AuthChallengeSource = {}));
  let AuthChallengeResponseResponse;
  ((AuthChallengeResponseResponse2) => {
    AuthChallengeResponseResponse2["Default"] = "Default";
    AuthChallengeResponseResponse2["CancelAuth"] = "CancelAuth";
    AuthChallengeResponseResponse2["ProvideCredentials"] = "ProvideCredentials";
  })(AuthChallengeResponseResponse = Network3.AuthChallengeResponseResponse || (Network3.AuthChallengeResponseResponse = {}));
  let SignedExchangeErrorField;
  ((SignedExchangeErrorField2) => {
    SignedExchangeErrorField2["SignatureSig"] = "signatureSig";
    SignedExchangeErrorField2["SignatureIntegrity"] = "signatureIntegrity";
    SignedExchangeErrorField2["SignatureCertUrl"] = "signatureCertUrl";
    SignedExchangeErrorField2["SignatureCertSha256"] = "signatureCertSha256";
    SignedExchangeErrorField2["SignatureValidityUrl"] = "signatureValidityUrl";
    SignedExchangeErrorField2["SignatureTimestamps"] = "signatureTimestamps";
  })(SignedExchangeErrorField = Network3.SignedExchangeErrorField || (Network3.SignedExchangeErrorField = {}));
  let DirectSocketDnsQueryType;
  ((DirectSocketDnsQueryType2) => {
    DirectSocketDnsQueryType2["Ipv4"] = "ipv4";
    DirectSocketDnsQueryType2["Ipv6"] = "ipv6";
  })(DirectSocketDnsQueryType = Network3.DirectSocketDnsQueryType || (Network3.DirectSocketDnsQueryType = {}));
  let LocalNetworkAccessRequestPolicy;
  ((LocalNetworkAccessRequestPolicy2) => {
    LocalNetworkAccessRequestPolicy2["Allow"] = "Allow";
    LocalNetworkAccessRequestPolicy2["BlockFromInsecureToMorePrivate"] = "BlockFromInsecureToMorePrivate";
    LocalNetworkAccessRequestPolicy2["WarnFromInsecureToMorePrivate"] = "WarnFromInsecureToMorePrivate";
    LocalNetworkAccessRequestPolicy2["PermissionBlock"] = "PermissionBlock";
    LocalNetworkAccessRequestPolicy2["PermissionWarn"] = "PermissionWarn";
  })(LocalNetworkAccessRequestPolicy = Network3.LocalNetworkAccessRequestPolicy || (Network3.LocalNetworkAccessRequestPolicy = {}));
  let IPAddressSpace;
  ((IPAddressSpace2) => {
    IPAddressSpace2["Loopback"] = "Loopback";
    IPAddressSpace2["Local"] = "Local";
    IPAddressSpace2["Public"] = "Public";
    IPAddressSpace2["Unknown"] = "Unknown";
  })(IPAddressSpace = Network3.IPAddressSpace || (Network3.IPAddressSpace = {}));
  let CrossOriginOpenerPolicyValue;
  ((CrossOriginOpenerPolicyValue2) => {
    CrossOriginOpenerPolicyValue2["SameOrigin"] = "SameOrigin";
    CrossOriginOpenerPolicyValue2["SameOriginAllowPopups"] = "SameOriginAllowPopups";
    CrossOriginOpenerPolicyValue2["RestrictProperties"] = "RestrictProperties";
    CrossOriginOpenerPolicyValue2["UnsafeNone"] = "UnsafeNone";
    CrossOriginOpenerPolicyValue2["SameOriginPlusCoep"] = "SameOriginPlusCoep";
    CrossOriginOpenerPolicyValue2["RestrictPropertiesPlusCoep"] = "RestrictPropertiesPlusCoep";
    CrossOriginOpenerPolicyValue2["NoopenerAllowPopups"] = "NoopenerAllowPopups";
  })(CrossOriginOpenerPolicyValue = Network3.CrossOriginOpenerPolicyValue || (Network3.CrossOriginOpenerPolicyValue = {}));
  let CrossOriginEmbedderPolicyValue;
  ((CrossOriginEmbedderPolicyValue2) => {
    CrossOriginEmbedderPolicyValue2["None"] = "None";
    CrossOriginEmbedderPolicyValue2["Credentialless"] = "Credentialless";
    CrossOriginEmbedderPolicyValue2["RequireCorp"] = "RequireCorp";
  })(CrossOriginEmbedderPolicyValue = Network3.CrossOriginEmbedderPolicyValue || (Network3.CrossOriginEmbedderPolicyValue = {}));
  let ContentSecurityPolicySource;
  ((ContentSecurityPolicySource2) => {
    ContentSecurityPolicySource2["HTTP"] = "HTTP";
    ContentSecurityPolicySource2["Meta"] = "Meta";
  })(ContentSecurityPolicySource = Network3.ContentSecurityPolicySource || (Network3.ContentSecurityPolicySource = {}));
  let ReportStatus;
  ((ReportStatus2) => {
    ReportStatus2["Queued"] = "Queued";
    ReportStatus2["Pending"] = "Pending";
    ReportStatus2["MarkedForRemoval"] = "MarkedForRemoval";
    ReportStatus2["Success"] = "Success";
  })(ReportStatus = Network3.ReportStatus || (Network3.ReportStatus = {}));
  let DeviceBoundSessionWithUsageUsage;
  ((DeviceBoundSessionWithUsageUsage2) => {
    DeviceBoundSessionWithUsageUsage2["NotInScope"] = "NotInScope";
    DeviceBoundSessionWithUsageUsage2["InScopeRefreshNotYetNeeded"] = "InScopeRefreshNotYetNeeded";
    DeviceBoundSessionWithUsageUsage2["InScopeRefreshNotAllowed"] = "InScopeRefreshNotAllowed";
    DeviceBoundSessionWithUsageUsage2["ProactiveRefreshNotPossible"] = "ProactiveRefreshNotPossible";
    DeviceBoundSessionWithUsageUsage2["ProactiveRefreshAttempted"] = "ProactiveRefreshAttempted";
    DeviceBoundSessionWithUsageUsage2["Deferred"] = "Deferred";
  })(DeviceBoundSessionWithUsageUsage = Network3.DeviceBoundSessionWithUsageUsage || (Network3.DeviceBoundSessionWithUsageUsage = {}));
  let DeviceBoundSessionUrlRuleRuleType;
  ((DeviceBoundSessionUrlRuleRuleType2) => {
    DeviceBoundSessionUrlRuleRuleType2["Exclude"] = "Exclude";
    DeviceBoundSessionUrlRuleRuleType2["Include"] = "Include";
  })(DeviceBoundSessionUrlRuleRuleType = Network3.DeviceBoundSessionUrlRuleRuleType || (Network3.DeviceBoundSessionUrlRuleRuleType = {}));
  let DeviceBoundSessionFetchResult;
  ((DeviceBoundSessionFetchResult2) => {
    DeviceBoundSessionFetchResult2["Success"] = "Success";
    DeviceBoundSessionFetchResult2["SigningKeyGenerationError"] = "SigningKeyGenerationError";
    DeviceBoundSessionFetchResult2["AttestationKeyGenerationError"] = "AttestationKeyGenerationError";
    DeviceBoundSessionFetchResult2["SigningError"] = "SigningError";
    DeviceBoundSessionFetchResult2["TransientSigningError"] = "TransientSigningError";
    DeviceBoundSessionFetchResult2["ServerRequestedTermination"] = "ServerRequestedTermination";
    DeviceBoundSessionFetchResult2["InvalidSessionId"] = "InvalidSessionId";
    DeviceBoundSessionFetchResult2["InvalidChallenge"] = "InvalidChallenge";
    DeviceBoundSessionFetchResult2["TooManyChallenges"] = "TooManyChallenges";
    DeviceBoundSessionFetchResult2["InvalidFetcherUrl"] = "InvalidFetcherUrl";
    DeviceBoundSessionFetchResult2["InvalidRefreshUrl"] = "InvalidRefreshUrl";
    DeviceBoundSessionFetchResult2["TransientHttpError"] = "TransientHttpError";
    DeviceBoundSessionFetchResult2["ScopeOriginSameSiteMismatch"] = "ScopeOriginSameSiteMismatch";
    DeviceBoundSessionFetchResult2["RefreshUrlSameSiteMismatch"] = "RefreshUrlSameSiteMismatch";
    DeviceBoundSessionFetchResult2["MismatchedSessionId"] = "MismatchedSessionId";
    DeviceBoundSessionFetchResult2["MissingScope"] = "MissingScope";
    DeviceBoundSessionFetchResult2["NoCredentials"] = "NoCredentials";
    DeviceBoundSessionFetchResult2["SubdomainRegistrationWellKnownUnavailable"] = "SubdomainRegistrationWellKnownUnavailable";
    DeviceBoundSessionFetchResult2["SubdomainRegistrationUnauthorized"] = "SubdomainRegistrationUnauthorized";
    DeviceBoundSessionFetchResult2["SubdomainRegistrationWellKnownMalformed"] = "SubdomainRegistrationWellKnownMalformed";
    DeviceBoundSessionFetchResult2["SessionProviderWellKnownUnavailable"] = "SessionProviderWellKnownUnavailable";
    DeviceBoundSessionFetchResult2["RelyingPartyWellKnownUnavailable"] = "RelyingPartyWellKnownUnavailable";
    DeviceBoundSessionFetchResult2["FederatedKeyThumbprintMismatch"] = "FederatedKeyThumbprintMismatch";
    DeviceBoundSessionFetchResult2["InvalidFederatedSessionUrl"] = "InvalidFederatedSessionUrl";
    DeviceBoundSessionFetchResult2["InvalidFederatedKey"] = "InvalidFederatedKey";
    DeviceBoundSessionFetchResult2["TooManyRelyingOriginLabels"] = "TooManyRelyingOriginLabels";
    DeviceBoundSessionFetchResult2["BoundCookieSetForbidden"] = "BoundCookieSetForbidden";
    DeviceBoundSessionFetchResult2["NetError"] = "NetError";
    DeviceBoundSessionFetchResult2["ProxyError"] = "ProxyError";
    DeviceBoundSessionFetchResult2["EmptySessionConfig"] = "EmptySessionConfig";
    DeviceBoundSessionFetchResult2["InvalidCredentialsConfig"] = "InvalidCredentialsConfig";
    DeviceBoundSessionFetchResult2["InvalidCredentialsType"] = "InvalidCredentialsType";
    DeviceBoundSessionFetchResult2["InvalidCredentialsEmptyName"] = "InvalidCredentialsEmptyName";
    DeviceBoundSessionFetchResult2["InvalidCredentialsCookie"] = "InvalidCredentialsCookie";
    DeviceBoundSessionFetchResult2["PersistentHttpError"] = "PersistentHttpError";
    DeviceBoundSessionFetchResult2["RegistrationAttemptedChallenge"] = "RegistrationAttemptedChallenge";
    DeviceBoundSessionFetchResult2["InvalidScopeOrigin"] = "InvalidScopeOrigin";
    DeviceBoundSessionFetchResult2["ScopeOriginContainsPath"] = "ScopeOriginContainsPath";
    DeviceBoundSessionFetchResult2["RefreshInitiatorNotString"] = "RefreshInitiatorNotString";
    DeviceBoundSessionFetchResult2["RefreshInitiatorInvalidHostPattern"] = "RefreshInitiatorInvalidHostPattern";
    DeviceBoundSessionFetchResult2["InvalidScopeSpecification"] = "InvalidScopeSpecification";
    DeviceBoundSessionFetchResult2["MissingScopeSpecificationType"] = "MissingScopeSpecificationType";
    DeviceBoundSessionFetchResult2["EmptyScopeSpecificationDomain"] = "EmptyScopeSpecificationDomain";
    DeviceBoundSessionFetchResult2["EmptyScopeSpecificationPath"] = "EmptyScopeSpecificationPath";
    DeviceBoundSessionFetchResult2["InvalidScopeSpecificationType"] = "InvalidScopeSpecificationType";
    DeviceBoundSessionFetchResult2["InvalidScopeIncludeSite"] = "InvalidScopeIncludeSite";
    DeviceBoundSessionFetchResult2["MissingScopeIncludeSite"] = "MissingScopeIncludeSite";
    DeviceBoundSessionFetchResult2["FederatedNotAuthorizedByProvider"] = "FederatedNotAuthorizedByProvider";
    DeviceBoundSessionFetchResult2["FederatedNotAuthorizedByRelyingParty"] = "FederatedNotAuthorizedByRelyingParty";
    DeviceBoundSessionFetchResult2["SessionProviderWellKnownMalformed"] = "SessionProviderWellKnownMalformed";
    DeviceBoundSessionFetchResult2["SessionProviderWellKnownHasProviderOrigin"] = "SessionProviderWellKnownHasProviderOrigin";
    DeviceBoundSessionFetchResult2["RelyingPartyWellKnownMalformed"] = "RelyingPartyWellKnownMalformed";
    DeviceBoundSessionFetchResult2["RelyingPartyWellKnownHasRelyingOrigins"] = "RelyingPartyWellKnownHasRelyingOrigins";
    DeviceBoundSessionFetchResult2["InvalidFederatedSessionProviderSessionMissing"] = "InvalidFederatedSessionProviderSessionMissing";
    DeviceBoundSessionFetchResult2["InvalidFederatedSessionWrongProviderOrigin"] = "InvalidFederatedSessionWrongProviderOrigin";
    DeviceBoundSessionFetchResult2["InvalidCredentialsCookieCreationTime"] = "InvalidCredentialsCookieCreationTime";
    DeviceBoundSessionFetchResult2["InvalidCredentialsCookieName"] = "InvalidCredentialsCookieName";
    DeviceBoundSessionFetchResult2["InvalidCredentialsCookieParsing"] = "InvalidCredentialsCookieParsing";
    DeviceBoundSessionFetchResult2["InvalidCredentialsCookieUnpermittedAttribute"] = "InvalidCredentialsCookieUnpermittedAttribute";
    DeviceBoundSessionFetchResult2["InvalidCredentialsCookieInvalidDomain"] = "InvalidCredentialsCookieInvalidDomain";
    DeviceBoundSessionFetchResult2["InvalidCredentialsCookiePrefix"] = "InvalidCredentialsCookiePrefix";
    DeviceBoundSessionFetchResult2["InvalidScopeRulePath"] = "InvalidScopeRulePath";
    DeviceBoundSessionFetchResult2["InvalidScopeRuleHostPattern"] = "InvalidScopeRuleHostPattern";
    DeviceBoundSessionFetchResult2["ScopeRuleOriginScopedHostPatternMismatch"] = "ScopeRuleOriginScopedHostPatternMismatch";
    DeviceBoundSessionFetchResult2["ScopeRuleSiteScopedHostPatternMismatch"] = "ScopeRuleSiteScopedHostPatternMismatch";
    DeviceBoundSessionFetchResult2["SigningQuotaExceeded"] = "SigningQuotaExceeded";
    DeviceBoundSessionFetchResult2["InvalidConfigJson"] = "InvalidConfigJson";
    DeviceBoundSessionFetchResult2["InvalidFederatedSessionProviderFailedToRestoreKey"] = "InvalidFederatedSessionProviderFailedToRestoreKey";
    DeviceBoundSessionFetchResult2["FailedToUnwrapKey"] = "FailedToUnwrapKey";
    DeviceBoundSessionFetchResult2["SessionDeletedDuringRefresh"] = "SessionDeletedDuringRefresh";
    DeviceBoundSessionFetchResult2["CrossOriginRegistrationSiteNotIncluded"] = "CrossOriginRegistrationSiteNotIncluded";
    DeviceBoundSessionFetchResult2["PreProvisionedKeyAccessNotGranted"] = "PreProvisionedKeyAccessNotGranted";
    DeviceBoundSessionFetchResult2["PreProvisionedKeyNotFound"] = "PreProvisionedKeyNotFound";
    DeviceBoundSessionFetchResult2["AttestationCertificationError"] = "AttestationCertificationError";
    DeviceBoundSessionFetchResult2["AttestationSigningError"] = "AttestationSigningError";
    DeviceBoundSessionFetchResult2["FederatedRegistrationRedirected"] = "FederatedRegistrationRedirected";
    DeviceBoundSessionFetchResult2["CrossSiteRefreshSessionConfig"] = "CrossSiteRefreshSessionConfig";
    DeviceBoundSessionFetchResult2["PreProvisionedKeyInUse"] = "PreProvisionedKeyInUse";
    DeviceBoundSessionFetchResult2["PreProvisionedKeyDeletedDuringRegistration"] = "PreProvisionedKeyDeletedDuringRegistration";
    DeviceBoundSessionFetchResult2["CrossSiteRegistrationSessionConfig"] = "CrossSiteRegistrationSessionConfig";
  })(DeviceBoundSessionFetchResult = Network3.DeviceBoundSessionFetchResult || (Network3.DeviceBoundSessionFetchResult = {}));
  let RefreshEventDetailsRefreshResult;
  ((RefreshEventDetailsRefreshResult2) => {
    RefreshEventDetailsRefreshResult2["Refreshed"] = "Refreshed";
    RefreshEventDetailsRefreshResult2["InitializedService"] = "InitializedService";
    RefreshEventDetailsRefreshResult2["Unreachable"] = "Unreachable";
    RefreshEventDetailsRefreshResult2["ServerError"] = "ServerError";
    RefreshEventDetailsRefreshResult2["FatalError"] = "FatalError";
    RefreshEventDetailsRefreshResult2["SigningQuotaExceeded"] = "SigningQuotaExceeded";
    RefreshEventDetailsRefreshResult2["RefreshedAsWaiter"] = "RefreshedAsWaiter";
    RefreshEventDetailsRefreshResult2["TransientSigningError"] = "TransientSigningError";
    RefreshEventDetailsRefreshResult2["InScopeRefreshNotYetNeeded"] = "InScopeRefreshNotYetNeeded";
    RefreshEventDetailsRefreshResult2["Canceled"] = "Canceled";
  })(RefreshEventDetailsRefreshResult = Network3.RefreshEventDetailsRefreshResult || (Network3.RefreshEventDetailsRefreshResult = {}));
  let TerminationEventDetailsDeletionReason;
  ((TerminationEventDetailsDeletionReason2) => {
    TerminationEventDetailsDeletionReason2["Expired"] = "Expired";
    TerminationEventDetailsDeletionReason2["FailedToRestoreKey"] = "FailedToRestoreKey";
    TerminationEventDetailsDeletionReason2["FailedToUnwrapKey"] = "FailedToUnwrapKey";
    TerminationEventDetailsDeletionReason2["StoragePartitionCleared"] = "StoragePartitionCleared";
    TerminationEventDetailsDeletionReason2["ClearBrowsingData"] = "ClearBrowsingData";
    TerminationEventDetailsDeletionReason2["ServerRequested"] = "ServerRequested";
    TerminationEventDetailsDeletionReason2["InvalidSessionParams"] = "InvalidSessionParams";
    TerminationEventDetailsDeletionReason2["RefreshFatalError"] = "RefreshFatalError";
    TerminationEventDetailsDeletionReason2["DevTools"] = "DevTools";
    TerminationEventDetailsDeletionReason2["Replaced"] = "Replaced";
  })(TerminationEventDetailsDeletionReason = Network3.TerminationEventDetailsDeletionReason || (Network3.TerminationEventDetailsDeletionReason = {}));
  let ChallengeEventDetailsChallengeResult;
  ((ChallengeEventDetailsChallengeResult2) => {
    ChallengeEventDetailsChallengeResult2["Success"] = "Success";
    ChallengeEventDetailsChallengeResult2["NoSessionId"] = "NoSessionId";
    ChallengeEventDetailsChallengeResult2["NoSessionMatch"] = "NoSessionMatch";
    ChallengeEventDetailsChallengeResult2["CantSetBoundCookie"] = "CantSetBoundCookie";
  })(ChallengeEventDetailsChallengeResult = Network3.ChallengeEventDetailsChallengeResult || (Network3.ChallengeEventDetailsChallengeResult = {}));
  let TrustTokenOperationDoneEventStatus;
  ((TrustTokenOperationDoneEventStatus2) => {
    TrustTokenOperationDoneEventStatus2["Ok"] = "Ok";
    TrustTokenOperationDoneEventStatus2["InvalidArgument"] = "InvalidArgument";
    TrustTokenOperationDoneEventStatus2["MissingIssuerKeys"] = "MissingIssuerKeys";
    TrustTokenOperationDoneEventStatus2["FailedPrecondition"] = "FailedPrecondition";
    TrustTokenOperationDoneEventStatus2["ResourceExhausted"] = "ResourceExhausted";
    TrustTokenOperationDoneEventStatus2["AlreadyExists"] = "AlreadyExists";
    TrustTokenOperationDoneEventStatus2["ResourceLimited"] = "ResourceLimited";
    TrustTokenOperationDoneEventStatus2["Unauthorized"] = "Unauthorized";
    TrustTokenOperationDoneEventStatus2["BadResponse"] = "BadResponse";
    TrustTokenOperationDoneEventStatus2["InternalError"] = "InternalError";
    TrustTokenOperationDoneEventStatus2["UnknownError"] = "UnknownError";
    TrustTokenOperationDoneEventStatus2["FulfilledLocally"] = "FulfilledLocally";
    TrustTokenOperationDoneEventStatus2["SiteIssuerLimit"] = "SiteIssuerLimit";
  })(TrustTokenOperationDoneEventStatus = Network3.TrustTokenOperationDoneEventStatus || (Network3.TrustTokenOperationDoneEventStatus = {}));
})(Network || (Network = {}));
var Overlay;
((Overlay2) => {
  let LineStylePattern;
  ((LineStylePattern2) => {
    LineStylePattern2["Dashed"] = "dashed";
    LineStylePattern2["Dotted"] = "dotted";
  })(LineStylePattern = Overlay2.LineStylePattern || (Overlay2.LineStylePattern = {}));
  let ContrastAlgorithm;
  ((ContrastAlgorithm2) => {
    ContrastAlgorithm2["Aa"] = "aa";
    ContrastAlgorithm2["Aaa"] = "aaa";
    ContrastAlgorithm2["Apca"] = "apca";
  })(ContrastAlgorithm = Overlay2.ContrastAlgorithm || (Overlay2.ContrastAlgorithm = {}));
  let ColorFormat;
  ((ColorFormat2) => {
    ColorFormat2["Rgb"] = "rgb";
    ColorFormat2["Hsl"] = "hsl";
    ColorFormat2["Hwb"] = "hwb";
    ColorFormat2["Hex"] = "hex";
  })(ColorFormat = Overlay2.ColorFormat || (Overlay2.ColorFormat = {}));
  let DisplayCutoutShape;
  ((DisplayCutoutShape2) => {
    DisplayCutoutShape2["Pill"] = "pill";
    DisplayCutoutShape2["Notch"] = "notch";
    DisplayCutoutShape2["Circle"] = "circle";
    DisplayCutoutShape2["Rectangle"] = "rectangle";
  })(DisplayCutoutShape = Overlay2.DisplayCutoutShape || (Overlay2.DisplayCutoutShape = {}));
  let InspectMode;
  ((InspectMode2) => {
    InspectMode2["SearchForNode"] = "searchForNode";
    InspectMode2["SearchForUAShadowDOM"] = "searchForUAShadowDOM";
    InspectMode2["CaptureAreaScreenshot"] = "captureAreaScreenshot";
    InspectMode2["None"] = "none";
  })(InspectMode = Overlay2.InspectMode || (Overlay2.InspectMode = {}));
})(Overlay || (Overlay = {}));
var Page;
((Page2) => {
  let AdFrameType;
  ((AdFrameType2) => {
    AdFrameType2["None"] = "none";
    AdFrameType2["Child"] = "child";
    AdFrameType2["Root"] = "root";
  })(AdFrameType = Page2.AdFrameType || (Page2.AdFrameType = {}));
  let AdFrameExplanation;
  ((AdFrameExplanation2) => {
    AdFrameExplanation2["ParentIsAd"] = "ParentIsAd";
    AdFrameExplanation2["CreatedByAdScript"] = "CreatedByAdScript";
    AdFrameExplanation2["MatchedBlockingRule"] = "MatchedBlockingRule";
  })(AdFrameExplanation = Page2.AdFrameExplanation || (Page2.AdFrameExplanation = {}));
  let SecureContextType;
  ((SecureContextType2) => {
    SecureContextType2["Secure"] = "Secure";
    SecureContextType2["SecureLocalhost"] = "SecureLocalhost";
    SecureContextType2["InsecureScheme"] = "InsecureScheme";
    SecureContextType2["InsecureAncestor"] = "InsecureAncestor";
  })(SecureContextType = Page2.SecureContextType || (Page2.SecureContextType = {}));
  let CrossOriginIsolatedContextType;
  ((CrossOriginIsolatedContextType2) => {
    CrossOriginIsolatedContextType2["Isolated"] = "Isolated";
    CrossOriginIsolatedContextType2["NotIsolated"] = "NotIsolated";
    CrossOriginIsolatedContextType2["NotIsolatedFeatureDisabled"] = "NotIsolatedFeatureDisabled";
  })(CrossOriginIsolatedContextType = Page2.CrossOriginIsolatedContextType || (Page2.CrossOriginIsolatedContextType = {}));
  let GatedAPIFeatures;
  ((GatedAPIFeatures2) => {
    GatedAPIFeatures2["SharedArrayBuffers"] = "SharedArrayBuffers";
    GatedAPIFeatures2["SharedArrayBuffersTransferAllowed"] = "SharedArrayBuffersTransferAllowed";
    GatedAPIFeatures2["PerformanceMeasureMemory"] = "PerformanceMeasureMemory";
    GatedAPIFeatures2["PerformanceProfile"] = "PerformanceProfile";
  })(GatedAPIFeatures = Page2.GatedAPIFeatures || (Page2.GatedAPIFeatures = {}));
  let PermissionsPolicyFeature;
  ((PermissionsPolicyFeature2) => {
    PermissionsPolicyFeature2["Accelerometer"] = "accelerometer";
    PermissionsPolicyFeature2["AllScreensCapture"] = "all-screens-capture";
    PermissionsPolicyFeature2["AmbientLightSensor"] = "ambient-light-sensor";
    PermissionsPolicyFeature2["AriaNotify"] = "aria-notify";
    PermissionsPolicyFeature2["Autofill"] = "autofill";
    PermissionsPolicyFeature2["Autoplay"] = "autoplay";
    PermissionsPolicyFeature2["Bluetooth"] = "bluetooth";
    PermissionsPolicyFeature2["Camera"] = "camera";
    PermissionsPolicyFeature2["CapturedSurfaceControl"] = "captured-surface-control";
    PermissionsPolicyFeature2["ChDpr"] = "ch-dpr";
    PermissionsPolicyFeature2["ChDeviceMemory"] = "ch-device-memory";
    PermissionsPolicyFeature2["ChDownlink"] = "ch-downlink";
    PermissionsPolicyFeature2["ChEct"] = "ch-ect";
    PermissionsPolicyFeature2["ChPrefersColorScheme"] = "ch-prefers-color-scheme";
    PermissionsPolicyFeature2["ChPrefersReducedMotion"] = "ch-prefers-reduced-motion";
    PermissionsPolicyFeature2["ChPrefersReducedTransparency"] = "ch-prefers-reduced-transparency";
    PermissionsPolicyFeature2["ChRtt"] = "ch-rtt";
    PermissionsPolicyFeature2["ChSaveData"] = "ch-save-data";
    PermissionsPolicyFeature2["ChUa"] = "ch-ua";
    PermissionsPolicyFeature2["ChUaArch"] = "ch-ua-arch";
    PermissionsPolicyFeature2["ChUaBitness"] = "ch-ua-bitness";
    PermissionsPolicyFeature2["ChUaHighEntropyValues"] = "ch-ua-high-entropy-values";
    PermissionsPolicyFeature2["ChUaPlatform"] = "ch-ua-platform";
    PermissionsPolicyFeature2["ChUaModel"] = "ch-ua-model";
    PermissionsPolicyFeature2["ChUaMobile"] = "ch-ua-mobile";
    PermissionsPolicyFeature2["ChUaFormFactors"] = "ch-ua-form-factors";
    PermissionsPolicyFeature2["ChUaFullVersion"] = "ch-ua-full-version";
    PermissionsPolicyFeature2["ChUaFullVersionList"] = "ch-ua-full-version-list";
    PermissionsPolicyFeature2["ChUaPlatformVersion"] = "ch-ua-platform-version";
    PermissionsPolicyFeature2["ChUaWow64"] = "ch-ua-wow64";
    PermissionsPolicyFeature2["ChViewportHeight"] = "ch-viewport-height";
    PermissionsPolicyFeature2["ChViewportWidth"] = "ch-viewport-width";
    PermissionsPolicyFeature2["ChWidth"] = "ch-width";
    PermissionsPolicyFeature2["ClipboardRead"] = "clipboard-read";
    PermissionsPolicyFeature2["ClipboardWrite"] = "clipboard-write";
    PermissionsPolicyFeature2["ComputePressure"] = "compute-pressure";
    PermissionsPolicyFeature2["ControlledFrame"] = "controlled-frame";
    PermissionsPolicyFeature2["CrossOriginIsolated"] = "cross-origin-isolated";
    PermissionsPolicyFeature2["CrossOriginStorage"] = "cross-origin-storage";
    PermissionsPolicyFeature2["DeferredFetch"] = "deferred-fetch";
    PermissionsPolicyFeature2["DeferredFetchMinimal"] = "deferred-fetch-minimal";
    PermissionsPolicyFeature2["DeviceAttributes"] = "device-attributes";
    PermissionsPolicyFeature2["DigitalCredentialsCreate"] = "digital-credentials-create";
    PermissionsPolicyFeature2["DigitalCredentialsGet"] = "digital-credentials-get";
    PermissionsPolicyFeature2["DirectSockets"] = "direct-sockets";
    PermissionsPolicyFeature2["DirectSocketsMulticast"] = "direct-sockets-multicast";
    PermissionsPolicyFeature2["DisplayCapture"] = "display-capture";
    PermissionsPolicyFeature2["DocumentDomain"] = "document-domain";
    PermissionsPolicyFeature2["EncryptedMedia"] = "encrypted-media";
    PermissionsPolicyFeature2["ExecutionWhileOutOfViewport"] = "execution-while-out-of-viewport";
    PermissionsPolicyFeature2["ExecutionWhileNotRendered"] = "execution-while-not-rendered";
    PermissionsPolicyFeature2["FocusWithoutUserActivation"] = "focus-without-user-activation";
    PermissionsPolicyFeature2["Fullscreen"] = "fullscreen";
    PermissionsPolicyFeature2["Frobulate"] = "frobulate";
    PermissionsPolicyFeature2["Gamepad"] = "gamepad";
    PermissionsPolicyFeature2["Geolocation"] = "geolocation";
    PermissionsPolicyFeature2["Gyroscope"] = "gyroscope";
    PermissionsPolicyFeature2["Haptics"] = "haptics";
    PermissionsPolicyFeature2["Hid"] = "hid";
    PermissionsPolicyFeature2["IdentityCredentialsGet"] = "identity-credentials-get";
    PermissionsPolicyFeature2["IdleDetection"] = "idle-detection";
    PermissionsPolicyFeature2["KeyboardMap"] = "keyboard-map";
    PermissionsPolicyFeature2["LanguageDetector"] = "language-detector";
    PermissionsPolicyFeature2["LanguageModel"] = "language-model";
    PermissionsPolicyFeature2["LocalFonts"] = "local-fonts";
    PermissionsPolicyFeature2["LocalNetwork"] = "local-network";
    PermissionsPolicyFeature2["LocalNetworkAccess"] = "local-network-access";
    PermissionsPolicyFeature2["LoopbackNetwork"] = "loopback-network";
    PermissionsPolicyFeature2["Magnetometer"] = "magnetometer";
    PermissionsPolicyFeature2["ManualText"] = "manual-text";
    PermissionsPolicyFeature2["MediaPlaybackWhileNotVisible"] = "media-playback-while-not-visible";
    PermissionsPolicyFeature2["Microphone"] = "microphone";
    PermissionsPolicyFeature2["Midi"] = "midi";
    PermissionsPolicyFeature2["Monetization"] = "monetization";
    PermissionsPolicyFeature2["OnDeviceSpeechRecognition"] = "on-device-speech-recognition";
    PermissionsPolicyFeature2["OtpCredentials"] = "otp-credentials";
    PermissionsPolicyFeature2["Payment"] = "payment";
    PermissionsPolicyFeature2["PictureInPicture"] = "picture-in-picture";
    PermissionsPolicyFeature2["PrivateStateTokenIssuance"] = "private-state-token-issuance";
    PermissionsPolicyFeature2["PrivateStateTokenRedemption"] = "private-state-token-redemption";
    PermissionsPolicyFeature2["PublickeyCredentialsCreate"] = "publickey-credentials-create";
    PermissionsPolicyFeature2["PublickeyCredentialsGet"] = "publickey-credentials-get";
    PermissionsPolicyFeature2["PublickeyCredentialsRemoteClientDataJson"] = "publickey-credentials-remote-client-data-json";
    PermissionsPolicyFeature2["Rewriter"] = "rewriter";
    PermissionsPolicyFeature2["ScreenWakeLock"] = "screen-wake-lock";
    PermissionsPolicyFeature2["SemanticEmbedder"] = "semantic-embedder";
    PermissionsPolicyFeature2["Serial"] = "serial";
    PermissionsPolicyFeature2["SmartCard"] = "smart-card";
    PermissionsPolicyFeature2["SpeakerSelection"] = "speaker-selection";
    PermissionsPolicyFeature2["StorageAccess"] = "storage-access";
    PermissionsPolicyFeature2["SubApps"] = "sub-apps";
    PermissionsPolicyFeature2["Summarizer"] = "summarizer";
    PermissionsPolicyFeature2["SyncXhr"] = "sync-xhr";
    PermissionsPolicyFeature2["ToolComposition"] = "tool-composition";
    PermissionsPolicyFeature2["Translator"] = "translator";
    PermissionsPolicyFeature2["UnboundedElement"] = "unbounded-element";
    PermissionsPolicyFeature2["Unload"] = "unload";
    PermissionsPolicyFeature2["Usb"] = "usb";
    PermissionsPolicyFeature2["UsbUnrestricted"] = "usb-unrestricted";
    PermissionsPolicyFeature2["VerticalScroll"] = "vertical-scroll";
    PermissionsPolicyFeature2["WebAppInstallation"] = "web-app-installation";
    PermissionsPolicyFeature2["Webnn"] = "webnn";
    PermissionsPolicyFeature2["WebPrinting"] = "web-printing";
    PermissionsPolicyFeature2["WebShare"] = "web-share";
    PermissionsPolicyFeature2["WindowManagement"] = "window-management";
    PermissionsPolicyFeature2["Writer"] = "writer";
    PermissionsPolicyFeature2["XrSpatialTracking"] = "xr-spatial-tracking";
  })(PermissionsPolicyFeature = Page2.PermissionsPolicyFeature || (Page2.PermissionsPolicyFeature = {}));
  let PermissionsPolicyBlockReason;
  ((PermissionsPolicyBlockReason2) => {
    PermissionsPolicyBlockReason2["Header"] = "Header";
    PermissionsPolicyBlockReason2["IframeAttribute"] = "IframeAttribute";
    PermissionsPolicyBlockReason2["InFencedFrameTree"] = "InFencedFrameTree";
    PermissionsPolicyBlockReason2["InIsolatedApp"] = "InIsolatedApp";
  })(PermissionsPolicyBlockReason = Page2.PermissionsPolicyBlockReason || (Page2.PermissionsPolicyBlockReason = {}));
  let OriginTrialTokenStatus;
  ((OriginTrialTokenStatus2) => {
    OriginTrialTokenStatus2["Success"] = "Success";
    OriginTrialTokenStatus2["NotSupported"] = "NotSupported";
    OriginTrialTokenStatus2["Insecure"] = "Insecure";
    OriginTrialTokenStatus2["Expired"] = "Expired";
    OriginTrialTokenStatus2["WrongOrigin"] = "WrongOrigin";
    OriginTrialTokenStatus2["InvalidSignature"] = "InvalidSignature";
    OriginTrialTokenStatus2["Malformed"] = "Malformed";
    OriginTrialTokenStatus2["WrongVersion"] = "WrongVersion";
    OriginTrialTokenStatus2["FeatureDisabled"] = "FeatureDisabled";
    OriginTrialTokenStatus2["TokenDisabled"] = "TokenDisabled";
    OriginTrialTokenStatus2["FeatureDisabledForUser"] = "FeatureDisabledForUser";
    OriginTrialTokenStatus2["UnknownTrial"] = "UnknownTrial";
  })(OriginTrialTokenStatus = Page2.OriginTrialTokenStatus || (Page2.OriginTrialTokenStatus = {}));
  let OriginTrialStatus;
  ((OriginTrialStatus2) => {
    OriginTrialStatus2["Enabled"] = "Enabled";
    OriginTrialStatus2["ValidTokenNotProvided"] = "ValidTokenNotProvided";
    OriginTrialStatus2["OSNotSupported"] = "OSNotSupported";
    OriginTrialStatus2["TrialNotAllowed"] = "TrialNotAllowed";
  })(OriginTrialStatus = Page2.OriginTrialStatus || (Page2.OriginTrialStatus = {}));
  let OriginTrialUsageRestriction;
  ((OriginTrialUsageRestriction2) => {
    OriginTrialUsageRestriction2["None"] = "None";
    OriginTrialUsageRestriction2["Subset"] = "Subset";
  })(OriginTrialUsageRestriction = Page2.OriginTrialUsageRestriction || (Page2.OriginTrialUsageRestriction = {}));
  let TransitionType;
  ((TransitionType2) => {
    TransitionType2["Link"] = "link";
    TransitionType2["Typed"] = "typed";
    TransitionType2["Address_bar"] = "address_bar";
    TransitionType2["Auto_bookmark"] = "auto_bookmark";
    TransitionType2["Auto_subframe"] = "auto_subframe";
    TransitionType2["Manual_subframe"] = "manual_subframe";
    TransitionType2["Generated"] = "generated";
    TransitionType2["Auto_toplevel"] = "auto_toplevel";
    TransitionType2["Form_submit"] = "form_submit";
    TransitionType2["Reload"] = "reload";
    TransitionType2["Keyword"] = "keyword";
    TransitionType2["Keyword_generated"] = "keyword_generated";
    TransitionType2["Other"] = "other";
  })(TransitionType = Page2.TransitionType || (Page2.TransitionType = {}));
  let DialogType;
  ((DialogType2) => {
    DialogType2["Alert"] = "alert";
    DialogType2["Confirm"] = "confirm";
    DialogType2["Prompt"] = "prompt";
    DialogType2["Beforeunload"] = "beforeunload";
  })(DialogType = Page2.DialogType || (Page2.DialogType = {}));
  let ClientNavigationReason;
  ((ClientNavigationReason2) => {
    ClientNavigationReason2["AnchorClick"] = "anchorClick";
    ClientNavigationReason2["FormSubmissionGet"] = "formSubmissionGet";
    ClientNavigationReason2["FormSubmissionPost"] = "formSubmissionPost";
    ClientNavigationReason2["HttpHeaderRefresh"] = "httpHeaderRefresh";
    ClientNavigationReason2["InitialFrameNavigation"] = "initialFrameNavigation";
    ClientNavigationReason2["MetaTagRefresh"] = "metaTagRefresh";
    ClientNavigationReason2["Other"] = "other";
    ClientNavigationReason2["PageBlockInterstitial"] = "pageBlockInterstitial";
    ClientNavigationReason2["Reload"] = "reload";
    ClientNavigationReason2["ScriptInitiated"] = "scriptInitiated";
  })(ClientNavigationReason = Page2.ClientNavigationReason || (Page2.ClientNavigationReason = {}));
  let ClientNavigationDisposition;
  ((ClientNavigationDisposition2) => {
    ClientNavigationDisposition2["CurrentTab"] = "currentTab";
    ClientNavigationDisposition2["NewTab"] = "newTab";
    ClientNavigationDisposition2["NewWindow"] = "newWindow";
    ClientNavigationDisposition2["Download"] = "download";
  })(ClientNavigationDisposition = Page2.ClientNavigationDisposition || (Page2.ClientNavigationDisposition = {}));
  let ReferrerPolicy;
  ((ReferrerPolicy2) => {
    ReferrerPolicy2["NoReferrer"] = "noReferrer";
    ReferrerPolicy2["NoReferrerWhenDowngrade"] = "noReferrerWhenDowngrade";
    ReferrerPolicy2["Origin"] = "origin";
    ReferrerPolicy2["OriginWhenCrossOrigin"] = "originWhenCrossOrigin";
    ReferrerPolicy2["SameOrigin"] = "sameOrigin";
    ReferrerPolicy2["StrictOrigin"] = "strictOrigin";
    ReferrerPolicy2["StrictOriginWhenCrossOrigin"] = "strictOriginWhenCrossOrigin";
    ReferrerPolicy2["UnsafeUrl"] = "unsafeUrl";
  })(ReferrerPolicy = Page2.ReferrerPolicy || (Page2.ReferrerPolicy = {}));
  let NavigationType;
  ((NavigationType2) => {
    NavigationType2["Navigation"] = "Navigation";
    NavigationType2["BackForwardCacheRestore"] = "BackForwardCacheRestore";
  })(NavigationType = Page2.NavigationType || (Page2.NavigationType = {}));
  let BackForwardCacheNotRestoredReason;
  ((BackForwardCacheNotRestoredReason2) => {
    BackForwardCacheNotRestoredReason2["NotPrimaryMainFrame"] = "NotPrimaryMainFrame";
    BackForwardCacheNotRestoredReason2["BackForwardCacheDisabled"] = "BackForwardCacheDisabled";
    BackForwardCacheNotRestoredReason2["RelatedActiveContentsExist"] = "RelatedActiveContentsExist";
    BackForwardCacheNotRestoredReason2["HTTPStatusNotOK"] = "HTTPStatusNotOK";
    BackForwardCacheNotRestoredReason2["SchemeNotHTTPOrHTTPS"] = "SchemeNotHTTPOrHTTPS";
    BackForwardCacheNotRestoredReason2["Loading"] = "Loading";
    BackForwardCacheNotRestoredReason2["WasGrantedMediaAccess"] = "WasGrantedMediaAccess";
    BackForwardCacheNotRestoredReason2["DisableForRenderFrameHostCalled"] = "DisableForRenderFrameHostCalled";
    BackForwardCacheNotRestoredReason2["DomainNotAllowed"] = "DomainNotAllowed";
    BackForwardCacheNotRestoredReason2["HTTPMethodNotGET"] = "HTTPMethodNotGET";
    BackForwardCacheNotRestoredReason2["SubframeIsNavigating"] = "SubframeIsNavigating";
    BackForwardCacheNotRestoredReason2["Timeout"] = "Timeout";
    BackForwardCacheNotRestoredReason2["CacheLimit"] = "CacheLimit";
    BackForwardCacheNotRestoredReason2["JavaScriptExecution"] = "JavaScriptExecution";
    BackForwardCacheNotRestoredReason2["RendererProcessKilled"] = "RendererProcessKilled";
    BackForwardCacheNotRestoredReason2["RendererProcessCrashed"] = "RendererProcessCrashed";
    BackForwardCacheNotRestoredReason2["SchedulerTrackedFeatureUsed"] = "SchedulerTrackedFeatureUsed";
    BackForwardCacheNotRestoredReason2["ConflictingBrowsingInstance"] = "ConflictingBrowsingInstance";
    BackForwardCacheNotRestoredReason2["CacheFlushed"] = "CacheFlushed";
    BackForwardCacheNotRestoredReason2["ServiceWorkerVersionActivation"] = "ServiceWorkerVersionActivation";
    BackForwardCacheNotRestoredReason2["SessionRestored"] = "SessionRestored";
    BackForwardCacheNotRestoredReason2["ServiceWorkerPostMessage"] = "ServiceWorkerPostMessage";
    BackForwardCacheNotRestoredReason2["EnteredBackForwardCacheBeforeServiceWorkerHostAdded"] = "EnteredBackForwardCacheBeforeServiceWorkerHostAdded";
    BackForwardCacheNotRestoredReason2["RenderFrameHostReused_SameSite"] = "RenderFrameHostReused_SameSite";
    BackForwardCacheNotRestoredReason2["RenderFrameHostReused_CrossSite"] = "RenderFrameHostReused_CrossSite";
    BackForwardCacheNotRestoredReason2["ServiceWorkerClaim"] = "ServiceWorkerClaim";
    BackForwardCacheNotRestoredReason2["IgnoreEventAndEvict"] = "IgnoreEventAndEvict";
    BackForwardCacheNotRestoredReason2["HaveInnerContents"] = "HaveInnerContents";
    BackForwardCacheNotRestoredReason2["TimeoutPuttingInCache"] = "TimeoutPuttingInCache";
    BackForwardCacheNotRestoredReason2["BackForwardCacheDisabledByLowMemory"] = "BackForwardCacheDisabledByLowMemory";
    BackForwardCacheNotRestoredReason2["BackForwardCacheDisabledByCommandLine"] = "BackForwardCacheDisabledByCommandLine";
    BackForwardCacheNotRestoredReason2["NetworkRequestDatAPIpeDrainedAsBytesConsumer"] = "NetworkRequestDatapipeDrainedAsBytesConsumer";
    BackForwardCacheNotRestoredReason2["NetworkRequestRedirected"] = "NetworkRequestRedirected";
    BackForwardCacheNotRestoredReason2["NetworkRequestTimeout"] = "NetworkRequestTimeout";
    BackForwardCacheNotRestoredReason2["NetworkExceedsBufferLimit"] = "NetworkExceedsBufferLimit";
    BackForwardCacheNotRestoredReason2["NavigationCancelledWhileRestoring"] = "NavigationCancelledWhileRestoring";
    BackForwardCacheNotRestoredReason2["NotMostRecentNavigationEntry"] = "NotMostRecentNavigationEntry";
    BackForwardCacheNotRestoredReason2["BackForwardCacheDisabledForPrerender"] = "BackForwardCacheDisabledForPrerender";
    BackForwardCacheNotRestoredReason2["UserAgentOverrideDiffers"] = "UserAgentOverrideDiffers";
    BackForwardCacheNotRestoredReason2["ForegroundCacheLimit"] = "ForegroundCacheLimit";
    BackForwardCacheNotRestoredReason2["ForwardCacheDisabled"] = "ForwardCacheDisabled";
    BackForwardCacheNotRestoredReason2["BrowsingInstanceNotSwapped"] = "BrowsingInstanceNotSwapped";
    BackForwardCacheNotRestoredReason2["BackForwardCacheDisabledForDelegate"] = "BackForwardCacheDisabledForDelegate";
    BackForwardCacheNotRestoredReason2["UnloadHandlerExistsInMainFrame"] = "UnloadHandlerExistsInMainFrame";
    BackForwardCacheNotRestoredReason2["UnloadHandlerExistsInSubFrame"] = "UnloadHandlerExistsInSubFrame";
    BackForwardCacheNotRestoredReason2["ServiceWorkerUnregistration"] = "ServiceWorkerUnregistration";
    BackForwardCacheNotRestoredReason2["CacheControlNoStore"] = "CacheControlNoStore";
    BackForwardCacheNotRestoredReason2["CacheControlNoStoreCookieModified"] = "CacheControlNoStoreCookieModified";
    BackForwardCacheNotRestoredReason2["CacheControlNoStoreHTTPOnlyCookieModified"] = "CacheControlNoStoreHTTPOnlyCookieModified";
    BackForwardCacheNotRestoredReason2["NoResponseHead"] = "NoResponseHead";
    BackForwardCacheNotRestoredReason2["Unknown"] = "Unknown";
    BackForwardCacheNotRestoredReason2["ActivationNavigationsDisallowedForBug1234857"] = "ActivationNavigationsDisallowedForBug1234857";
    BackForwardCacheNotRestoredReason2["ErrorDocument"] = "ErrorDocument";
    BackForwardCacheNotRestoredReason2["FencedFramesEmbedder"] = "FencedFramesEmbedder";
    BackForwardCacheNotRestoredReason2["CookieDisabled"] = "CookieDisabled";
    BackForwardCacheNotRestoredReason2["HTTPAuthRequired"] = "HTTPAuthRequired";
    BackForwardCacheNotRestoredReason2["CookieFlushed"] = "CookieFlushed";
    BackForwardCacheNotRestoredReason2["BroadcastChannelOnMessage"] = "BroadcastChannelOnMessage";
    BackForwardCacheNotRestoredReason2["WebViewSettingsChanged"] = "WebViewSettingsChanged";
    BackForwardCacheNotRestoredReason2["WebViewJavaScriptObjectChanged"] = "WebViewJavaScriptObjectChanged";
    BackForwardCacheNotRestoredReason2["WebViewMessageListenerInjected"] = "WebViewMessageListenerInjected";
    BackForwardCacheNotRestoredReason2["WebViewSafeBrowsingAllowlistChanged"] = "WebViewSafeBrowsingAllowlistChanged";
    BackForwardCacheNotRestoredReason2["WebViewDocumentStartJavascriptChanged"] = "WebViewDocumentStartJavascriptChanged";
    BackForwardCacheNotRestoredReason2["WebSocket"] = "WebSocket";
    BackForwardCacheNotRestoredReason2["WebTransport"] = "WebTransport";
    BackForwardCacheNotRestoredReason2["WebRTC"] = "WebRTC";
    BackForwardCacheNotRestoredReason2["MainResourceHasCacheControlNoStore"] = "MainResourceHasCacheControlNoStore";
    BackForwardCacheNotRestoredReason2["MainResourceHasCacheControlNoCache"] = "MainResourceHasCacheControlNoCache";
    BackForwardCacheNotRestoredReason2["SubresourceHasCacheControlNoStore"] = "SubresourceHasCacheControlNoStore";
    BackForwardCacheNotRestoredReason2["SubresourceHasCacheControlNoCache"] = "SubresourceHasCacheControlNoCache";
    BackForwardCacheNotRestoredReason2["ContainsPlugins"] = "ContainsPlugins";
    BackForwardCacheNotRestoredReason2["DocumentLoaded"] = "DocumentLoaded";
    BackForwardCacheNotRestoredReason2["OutstandingNetworkRequestOthers"] = "OutstandingNetworkRequestOthers";
    BackForwardCacheNotRestoredReason2["RequestedMIDIPermission"] = "RequestedMIDIPermission";
    BackForwardCacheNotRestoredReason2["RequestedAudioCapturePermission"] = "RequestedAudioCapturePermission";
    BackForwardCacheNotRestoredReason2["RequestedVideoCapturePermission"] = "RequestedVideoCapturePermission";
    BackForwardCacheNotRestoredReason2["RequestedBackForwardCacheBlockedSensors"] = "RequestedBackForwardCacheBlockedSensors";
    BackForwardCacheNotRestoredReason2["RequestedBackgroundWorkPermission"] = "RequestedBackgroundWorkPermission";
    BackForwardCacheNotRestoredReason2["BroadcastChannel"] = "BroadcastChannel";
    BackForwardCacheNotRestoredReason2["WebXR"] = "WebXR";
    BackForwardCacheNotRestoredReason2["SharedWorker"] = "SharedWorker";
    BackForwardCacheNotRestoredReason2["SharedWorkerMessage"] = "SharedWorkerMessage";
    BackForwardCacheNotRestoredReason2["SharedWorkerWithNoActiveClient"] = "SharedWorkerWithNoActiveClient";
    BackForwardCacheNotRestoredReason2["WebLocks"] = "WebLocks";
    BackForwardCacheNotRestoredReason2["WebLocksContention"] = "WebLocksContention";
    BackForwardCacheNotRestoredReason2["WebHID"] = "WebHID";
    BackForwardCacheNotRestoredReason2["WebBluetooth"] = "WebBluetooth";
    BackForwardCacheNotRestoredReason2["WebShare"] = "WebShare";
    BackForwardCacheNotRestoredReason2["RequestedStorageAccessGrant"] = "RequestedStorageAccessGrant";
    BackForwardCacheNotRestoredReason2["WebNfc"] = "WebNfc";
    BackForwardCacheNotRestoredReason2["OutstandingNetworkRequestFetch"] = "OutstandingNetworkRequestFetch";
    BackForwardCacheNotRestoredReason2["OutstandingNetworkRequestXHR"] = "OutstandingNetworkRequestXHR";
    BackForwardCacheNotRestoredReason2["AppBanner"] = "AppBanner";
    BackForwardCacheNotRestoredReason2["Printing"] = "Printing";
    BackForwardCacheNotRestoredReason2["WebDatabase"] = "WebDatabase";
    BackForwardCacheNotRestoredReason2["PictureInPicture"] = "PictureInPicture";
    BackForwardCacheNotRestoredReason2["SpeechRecognizer"] = "SpeechRecognizer";
    BackForwardCacheNotRestoredReason2["IdleManager"] = "IdleManager";
    BackForwardCacheNotRestoredReason2["PaymentManager"] = "PaymentManager";
    BackForwardCacheNotRestoredReason2["SpeechSynthesis"] = "SpeechSynthesis";
    BackForwardCacheNotRestoredReason2["KeyboardLock"] = "KeyboardLock";
    BackForwardCacheNotRestoredReason2["WebOTPService"] = "WebOTPService";
    BackForwardCacheNotRestoredReason2["OutstandingNetworkRequestDirectSocket"] = "OutstandingNetworkRequestDirectSocket";
    BackForwardCacheNotRestoredReason2["InjectedJavascript"] = "InjectedJavascript";
    BackForwardCacheNotRestoredReason2["InjectedStyleSheet"] = "InjectedStyleSheet";
    BackForwardCacheNotRestoredReason2["KeepaliveRequest"] = "KeepaliveRequest";
    BackForwardCacheNotRestoredReason2["IndexedDBEvent"] = "IndexedDBEvent";
    BackForwardCacheNotRestoredReason2["Dummy"] = "Dummy";
    BackForwardCacheNotRestoredReason2["JsNetworkRequestReceivedCacheControlNoStoreResource"] = "JsNetworkRequestReceivedCacheControlNoStoreResource";
    BackForwardCacheNotRestoredReason2["WebRTCUsedWithCCNS"] = "WebRTCUsedWithCCNS";
    BackForwardCacheNotRestoredReason2["WebTransportUsedWithCCNS"] = "WebTransportUsedWithCCNS";
    BackForwardCacheNotRestoredReason2["WebSocketUsedWithCCNS"] = "WebSocketUsedWithCCNS";
    BackForwardCacheNotRestoredReason2["SmartCard"] = "SmartCard";
    BackForwardCacheNotRestoredReason2["LiveMediaStreamTrack"] = "LiveMediaStreamTrack";
    BackForwardCacheNotRestoredReason2["UnloadHandler"] = "UnloadHandler";
    BackForwardCacheNotRestoredReason2["ParserAborted"] = "ParserAborted";
    BackForwardCacheNotRestoredReason2["ContentSecurityHandler"] = "ContentSecurityHandler";
    BackForwardCacheNotRestoredReason2["ContentWebAuthenticationAPI"] = "ContentWebAuthenticationAPI";
    BackForwardCacheNotRestoredReason2["ContentFileChooser"] = "ContentFileChooser";
    BackForwardCacheNotRestoredReason2["ContentSerial"] = "ContentSerial";
    BackForwardCacheNotRestoredReason2["ContentFileSystemAccess"] = "ContentFileSystemAccess";
    BackForwardCacheNotRestoredReason2["ContentMediaDevicesDispatcherHost"] = "ContentMediaDevicesDispatcherHost";
    BackForwardCacheNotRestoredReason2["ContentWebBluetooth"] = "ContentWebBluetooth";
    BackForwardCacheNotRestoredReason2["ContentWebUSB"] = "ContentWebUSB";
    BackForwardCacheNotRestoredReason2["ContentMediaSessionService"] = "ContentMediaSessionService";
    BackForwardCacheNotRestoredReason2["ContentScreenReader"] = "ContentScreenReader";
    BackForwardCacheNotRestoredReason2["ContentDiscarded"] = "ContentDiscarded";
    BackForwardCacheNotRestoredReason2["EmbedderPopupBlockerTabHelper"] = "EmbedderPopupBlockerTabHelper";
    BackForwardCacheNotRestoredReason2["EmbedderSafeBrowsingTriggeredPopupBlocker"] = "EmbedderSafeBrowsingTriggeredPopupBlocker";
    BackForwardCacheNotRestoredReason2["EmbedderSafeBrowsingThreatDetails"] = "EmbedderSafeBrowsingThreatDetails";
    BackForwardCacheNotRestoredReason2["EmbedderAppBannerManager"] = "EmbedderAppBannerManager";
    BackForwardCacheNotRestoredReason2["EmbedderDomDistillerViewerSource"] = "EmbedderDomDistillerViewerSource";
    BackForwardCacheNotRestoredReason2["EmbedderDomDistillerSelfDeletingRequestDelegate"] = "EmbedderDomDistillerSelfDeletingRequestDelegate";
    BackForwardCacheNotRestoredReason2["EmbedderOomInterventionTabHelper"] = "EmbedderOomInterventionTabHelper";
    BackForwardCacheNotRestoredReason2["EmbedderOfflinePage"] = "EmbedderOfflinePage";
    BackForwardCacheNotRestoredReason2["EmbedderChromePasswordManagerClientBindCredentialManager"] = "EmbedderChromePasswordManagerClientBindCredentialManager";
    BackForwardCacheNotRestoredReason2["EmbedderPermissionRequestManager"] = "EmbedderPermissionRequestManager";
    BackForwardCacheNotRestoredReason2["EmbedderModalDialog"] = "EmbedderModalDialog";
    BackForwardCacheNotRestoredReason2["EmbedderExtensions"] = "EmbedderExtensions";
    BackForwardCacheNotRestoredReason2["EmbedderExtensionMessaging"] = "EmbedderExtensionMessaging";
    BackForwardCacheNotRestoredReason2["EmbedderExtensionMessagingForOpenPort"] = "EmbedderExtensionMessagingForOpenPort";
    BackForwardCacheNotRestoredReason2["EmbedderExtensionSentMessageToCachedFrame"] = "EmbedderExtensionSentMessageToCachedFrame";
    BackForwardCacheNotRestoredReason2["EmbedderExtensionFrame"] = "EmbedderExtensionFrame";
    BackForwardCacheNotRestoredReason2["EmbedderPrivilegedWebContents"] = "EmbedderPrivilegedWebContents";
    BackForwardCacheNotRestoredReason2["RequestedByWebViewClient"] = "RequestedByWebViewClient";
    BackForwardCacheNotRestoredReason2["PostMessageByWebViewClient"] = "PostMessageByWebViewClient";
    BackForwardCacheNotRestoredReason2["CacheControlNoStoreDeviceBoundSessionTerminated"] = "CacheControlNoStoreDeviceBoundSessionTerminated";
    BackForwardCacheNotRestoredReason2["CacheLimitPrunedOnModerateMemoryPressure"] = "CacheLimitPrunedOnModerateMemoryPressure";
    BackForwardCacheNotRestoredReason2["CacheLimitPrunedOnCriticalMemoryPressure"] = "CacheLimitPrunedOnCriticalMemoryPressure";
  })(BackForwardCacheNotRestoredReason = Page2.BackForwardCacheNotRestoredReason || (Page2.BackForwardCacheNotRestoredReason = {}));
  let BackForwardCacheNotRestoredReasonType;
  ((BackForwardCacheNotRestoredReasonType2) => {
    BackForwardCacheNotRestoredReasonType2["SupportPending"] = "SupportPending";
    BackForwardCacheNotRestoredReasonType2["PageSupportNeeded"] = "PageSupportNeeded";
    BackForwardCacheNotRestoredReasonType2["Circumstantial"] = "Circumstantial";
  })(BackForwardCacheNotRestoredReasonType = Page2.BackForwardCacheNotRestoredReasonType || (Page2.BackForwardCacheNotRestoredReasonType = {}));
  let CaptureScreenshotRequestFormat;
  ((CaptureScreenshotRequestFormat2) => {
    CaptureScreenshotRequestFormat2["Jpeg"] = "jpeg";
    CaptureScreenshotRequestFormat2["Png"] = "png";
    CaptureScreenshotRequestFormat2["Webp"] = "webp";
  })(CaptureScreenshotRequestFormat = Page2.CaptureScreenshotRequestFormat || (Page2.CaptureScreenshotRequestFormat = {}));
  let CaptureSnapshotRequestFormat;
  ((CaptureSnapshotRequestFormat2) => {
    CaptureSnapshotRequestFormat2["MHTML"] = "mhtml";
  })(CaptureSnapshotRequestFormat = Page2.CaptureSnapshotRequestFormat || (Page2.CaptureSnapshotRequestFormat = {}));
  let PrintToPDFRequestTransferMode;
  ((PrintToPDFRequestTransferMode2) => {
    PrintToPDFRequestTransferMode2["ReturnAsBase64"] = "ReturnAsBase64";
    PrintToPDFRequestTransferMode2["ReturnAsStream"] = "ReturnAsStream";
  })(PrintToPDFRequestTransferMode = Page2.PrintToPDFRequestTransferMode || (Page2.PrintToPDFRequestTransferMode = {}));
  let SetDownloadBehaviorRequestBehavior;
  ((SetDownloadBehaviorRequestBehavior2) => {
    SetDownloadBehaviorRequestBehavior2["Deny"] = "deny";
    SetDownloadBehaviorRequestBehavior2["Allow"] = "allow";
    SetDownloadBehaviorRequestBehavior2["Default"] = "default";
  })(SetDownloadBehaviorRequestBehavior = Page2.SetDownloadBehaviorRequestBehavior || (Page2.SetDownloadBehaviorRequestBehavior = {}));
  let SetTouchEmulationEnabledRequestConfiguration;
  ((SetTouchEmulationEnabledRequestConfiguration2) => {
    SetTouchEmulationEnabledRequestConfiguration2["Mobile"] = "mobile";
    SetTouchEmulationEnabledRequestConfiguration2["Desktop"] = "desktop";
  })(SetTouchEmulationEnabledRequestConfiguration = Page2.SetTouchEmulationEnabledRequestConfiguration || (Page2.SetTouchEmulationEnabledRequestConfiguration = {}));
  let StartScreencastRequestFormat;
  ((StartScreencastRequestFormat2) => {
    StartScreencastRequestFormat2["Jpeg"] = "jpeg";
    StartScreencastRequestFormat2["Png"] = "png";
  })(StartScreencastRequestFormat = Page2.StartScreencastRequestFormat || (Page2.StartScreencastRequestFormat = {}));
  let StartScreenRecordingRequestCaptureArea;
  ((StartScreenRecordingRequestCaptureArea2) => {
    StartScreenRecordingRequestCaptureArea2["Target"] = "target";
    StartScreenRecordingRequestCaptureArea2["BrowserWindow"] = "browserWindow";
  })(StartScreenRecordingRequestCaptureArea = Page2.StartScreenRecordingRequestCaptureArea || (Page2.StartScreenRecordingRequestCaptureArea = {}));
  let StartScreenRecordingRequestFormat;
  ((StartScreenRecordingRequestFormat2) => {
    StartScreenRecordingRequestFormat2["Mp4"] = "mp4";
    StartScreenRecordingRequestFormat2["Webm"] = "webm";
  })(StartScreenRecordingRequestFormat = Page2.StartScreenRecordingRequestFormat || (Page2.StartScreenRecordingRequestFormat = {}));
  let SetWebLifecycleStateRequestState;
  ((SetWebLifecycleStateRequestState2) => {
    SetWebLifecycleStateRequestState2["Frozen"] = "frozen";
    SetWebLifecycleStateRequestState2["Active"] = "active";
  })(SetWebLifecycleStateRequestState = Page2.SetWebLifecycleStateRequestState || (Page2.SetWebLifecycleStateRequestState = {}));
  let SetSPCTransactionModeRequestMode;
  ((SetSPCTransactionModeRequestMode2) => {
    SetSPCTransactionModeRequestMode2["None"] = "none";
    SetSPCTransactionModeRequestMode2["AutoAccept"] = "autoAccept";
    SetSPCTransactionModeRequestMode2["AutoChooseToAuthAnotherWay"] = "autoChooseToAuthAnotherWay";
    SetSPCTransactionModeRequestMode2["AutoReject"] = "autoReject";
    SetSPCTransactionModeRequestMode2["AutoOptOut"] = "autoOptOut";
  })(SetSPCTransactionModeRequestMode = Page2.SetSPCTransactionModeRequestMode || (Page2.SetSPCTransactionModeRequestMode = {}));
  let SetRPHRegistrationModeRequestMode;
  ((SetRPHRegistrationModeRequestMode2) => {
    SetRPHRegistrationModeRequestMode2["None"] = "none";
    SetRPHRegistrationModeRequestMode2["AutoAccept"] = "autoAccept";
    SetRPHRegistrationModeRequestMode2["AutoReject"] = "autoReject";
  })(SetRPHRegistrationModeRequestMode = Page2.SetRPHRegistrationModeRequestMode || (Page2.SetRPHRegistrationModeRequestMode = {}));
  let SetInterceptFileChooserDialogRequestMode;
  ((SetInterceptFileChooserDialogRequestMode2) => {
    SetInterceptFileChooserDialogRequestMode2["Handle"] = "handle";
    SetInterceptFileChooserDialogRequestMode2["Cancel"] = "cancel";
  })(SetInterceptFileChooserDialogRequestMode = Page2.SetInterceptFileChooserDialogRequestMode || (Page2.SetInterceptFileChooserDialogRequestMode = {}));
  let HandleFileChooserRequestAction;
  ((HandleFileChooserRequestAction2) => {
    HandleFileChooserRequestAction2["Accept"] = "accept";
    HandleFileChooserRequestAction2["Cancel"] = "cancel";
  })(HandleFileChooserRequestAction = Page2.HandleFileChooserRequestAction || (Page2.HandleFileChooserRequestAction = {}));
  let FileChooserOpenedEventMode;
  ((FileChooserOpenedEventMode2) => {
    FileChooserOpenedEventMode2["SelectSingle"] = "selectSingle";
    FileChooserOpenedEventMode2["SelectMultiple"] = "selectMultiple";
  })(FileChooserOpenedEventMode = Page2.FileChooserOpenedEventMode || (Page2.FileChooserOpenedEventMode = {}));
  let FileChooserOpenedEventType;
  ((FileChooserOpenedEventType2) => {
    FileChooserOpenedEventType2["OpenFile"] = "openFile";
    FileChooserOpenedEventType2["SaveFile"] = "saveFile";
    FileChooserOpenedEventType2["Directory"] = "directory";
  })(FileChooserOpenedEventType = Page2.FileChooserOpenedEventType || (Page2.FileChooserOpenedEventType = {}));
  let FrameDetachedEventReason;
  ((FrameDetachedEventReason2) => {
    FrameDetachedEventReason2["Remove"] = "remove";
    FrameDetachedEventReason2["Swap"] = "swap";
  })(FrameDetachedEventReason = Page2.FrameDetachedEventReason || (Page2.FrameDetachedEventReason = {}));
  let FrameStartedNavigatingEventNavigationType;
  ((FrameStartedNavigatingEventNavigationType2) => {
    FrameStartedNavigatingEventNavigationType2["Reload"] = "reload";
    FrameStartedNavigatingEventNavigationType2["ReloadBypassingCache"] = "reloadBypassingCache";
    FrameStartedNavigatingEventNavigationType2["Restore"] = "restore";
    FrameStartedNavigatingEventNavigationType2["RestoreWithPost"] = "restoreWithPost";
    FrameStartedNavigatingEventNavigationType2["HistorySameDocument"] = "historySameDocument";
    FrameStartedNavigatingEventNavigationType2["HistoryDifferentDocument"] = "historyDifferentDocument";
    FrameStartedNavigatingEventNavigationType2["SameDocument"] = "sameDocument";
    FrameStartedNavigatingEventNavigationType2["DifferentDocument"] = "differentDocument";
  })(FrameStartedNavigatingEventNavigationType = Page2.FrameStartedNavigatingEventNavigationType || (Page2.FrameStartedNavigatingEventNavigationType = {}));
  let DownloadProgressEventState;
  ((DownloadProgressEventState2) => {
    DownloadProgressEventState2["InProgress"] = "inProgress";
    DownloadProgressEventState2["Completed"] = "completed";
    DownloadProgressEventState2["Canceled"] = "canceled";
  })(DownloadProgressEventState = Page2.DownloadProgressEventState || (Page2.DownloadProgressEventState = {}));
  let NavigatedWithinDocumentEventNavigationType;
  ((NavigatedWithinDocumentEventNavigationType2) => {
    NavigatedWithinDocumentEventNavigationType2["Fragment"] = "fragment";
    NavigatedWithinDocumentEventNavigationType2["HistoryAPI"] = "historyApi";
    NavigatedWithinDocumentEventNavigationType2["Other"] = "other";
  })(NavigatedWithinDocumentEventNavigationType = Page2.NavigatedWithinDocumentEventNavigationType || (Page2.NavigatedWithinDocumentEventNavigationType = {}));
})(Page || (Page = {}));
var Performance;
((Performance2) => {
  let EnableRequestTimeDomain;
  ((EnableRequestTimeDomain2) => {
    EnableRequestTimeDomain2["TimeTicks"] = "timeTicks";
    EnableRequestTimeDomain2["ThreadTicks"] = "threadTicks";
  })(EnableRequestTimeDomain = Performance2.EnableRequestTimeDomain || (Performance2.EnableRequestTimeDomain = {}));
  let SetTimeDomainRequestTimeDomain;
  ((SetTimeDomainRequestTimeDomain2) => {
    SetTimeDomainRequestTimeDomain2["TimeTicks"] = "timeTicks";
    SetTimeDomainRequestTimeDomain2["ThreadTicks"] = "threadTicks";
  })(SetTimeDomainRequestTimeDomain = Performance2.SetTimeDomainRequestTimeDomain || (Performance2.SetTimeDomainRequestTimeDomain = {}));
})(Performance || (Performance = {}));
var Preload;
((Preload2) => {
  let RuleSetErrorType;
  ((RuleSetErrorType2) => {
    RuleSetErrorType2["SourceIsNotJsonObject"] = "SourceIsNotJsonObject";
    RuleSetErrorType2["InvalidRulesSkipped"] = "InvalidRulesSkipped";
    RuleSetErrorType2["InvalidRulesetLevelTag"] = "InvalidRulesetLevelTag";
  })(RuleSetErrorType = Preload2.RuleSetErrorType || (Preload2.RuleSetErrorType = {}));
  let SpeculationAction;
  ((SpeculationAction2) => {
    SpeculationAction2["Prefetch"] = "Prefetch";
    SpeculationAction2["Prerender"] = "Prerender";
    SpeculationAction2["PrerenderUntilScript"] = "PrerenderUntilScript";
  })(SpeculationAction = Preload2.SpeculationAction || (Preload2.SpeculationAction = {}));
  let SpeculationTargetHint;
  ((SpeculationTargetHint2) => {
    SpeculationTargetHint2["Blank"] = "Blank";
    SpeculationTargetHint2["Self"] = "Self";
  })(SpeculationTargetHint = Preload2.SpeculationTargetHint || (Preload2.SpeculationTargetHint = {}));
  let PrerenderFinalStatus;
  ((PrerenderFinalStatus2) => {
    PrerenderFinalStatus2["Activated"] = "Activated";
    PrerenderFinalStatus2["Destroyed"] = "Destroyed";
    PrerenderFinalStatus2["LowEndDevice"] = "LowEndDevice";
    PrerenderFinalStatus2["InvalidSchemeRedirect"] = "InvalidSchemeRedirect";
    PrerenderFinalStatus2["InvalidSchemeNavigation"] = "InvalidSchemeNavigation";
    PrerenderFinalStatus2["NavigationRequestBlockedByCsp"] = "NavigationRequestBlockedByCsp";
    PrerenderFinalStatus2["MojoBinderPolicy"] = "MojoBinderPolicy";
    PrerenderFinalStatus2["RendererProcessCrashed"] = "RendererProcessCrashed";
    PrerenderFinalStatus2["RendererProcessKilled"] = "RendererProcessKilled";
    PrerenderFinalStatus2["Download"] = "Download";
    PrerenderFinalStatus2["TriggerDestroyed"] = "TriggerDestroyed";
    PrerenderFinalStatus2["NavigationNotCommitted"] = "NavigationNotCommitted";
    PrerenderFinalStatus2["NavigationBadHttpStatus"] = "NavigationBadHttpStatus";
    PrerenderFinalStatus2["ClientCertRequested"] = "ClientCertRequested";
    PrerenderFinalStatus2["NavigationRequestNetworkError"] = "NavigationRequestNetworkError";
    PrerenderFinalStatus2["CancelAllHostsForTesting"] = "CancelAllHostsForTesting";
    PrerenderFinalStatus2["DidFailLoad"] = "DidFailLoad";
    PrerenderFinalStatus2["Stop"] = "Stop";
    PrerenderFinalStatus2["SslCertificateError"] = "SslCertificateError";
    PrerenderFinalStatus2["LoginAuthRequested"] = "LoginAuthRequested";
    PrerenderFinalStatus2["UaChangeRequiresReload"] = "UaChangeRequiresReload";
    PrerenderFinalStatus2["BlockedByClient"] = "BlockedByClient";
    PrerenderFinalStatus2["AudioOutputDeviceRequested"] = "AudioOutputDeviceRequested";
    PrerenderFinalStatus2["MixedContent"] = "MixedContent";
    PrerenderFinalStatus2["TriggerBackgrounded"] = "TriggerBackgrounded";
    PrerenderFinalStatus2["MemoryLimitExceeded"] = "MemoryLimitExceeded";
    PrerenderFinalStatus2["DataSaverEnabled"] = "DataSaverEnabled";
    PrerenderFinalStatus2["TriggerUrlHasEffectiveUrl"] = "TriggerUrlHasEffectiveUrl";
    PrerenderFinalStatus2["ActivatedBeforeStarted"] = "ActivatedBeforeStarted";
    PrerenderFinalStatus2["InactivePageRestriction"] = "InactivePageRestriction";
    PrerenderFinalStatus2["StartFailed"] = "StartFailed";
    PrerenderFinalStatus2["TimeoutBackgrounded"] = "TimeoutBackgrounded";
    PrerenderFinalStatus2["CrossSiteRedirectInInitialNavigation"] = "CrossSiteRedirectInInitialNavigation";
    PrerenderFinalStatus2["CrossSiteNavigationInInitialNavigation"] = "CrossSiteNavigationInInitialNavigation";
    PrerenderFinalStatus2["SameSiteCrossOriginRedirectNotOptInInInitialNavigation"] = "SameSiteCrossOriginRedirectNotOptInInInitialNavigation";
    PrerenderFinalStatus2["SameSiteCrossOriginNavigationNotOptInInInitialNavigation"] = "SameSiteCrossOriginNavigationNotOptInInInitialNavigation";
    PrerenderFinalStatus2["ActivationNavigationParameterMismatch"] = "ActivationNavigationParameterMismatch";
    PrerenderFinalStatus2["ActivatedInBackground"] = "ActivatedInBackground";
    PrerenderFinalStatus2["EmbedderHostDisallowed"] = "EmbedderHostDisallowed";
    PrerenderFinalStatus2["ActivationNavigationDestroyedBeforeSuccess"] = "ActivationNavigationDestroyedBeforeSuccess";
    PrerenderFinalStatus2["TabClosedByUserGesture"] = "TabClosedByUserGesture";
    PrerenderFinalStatus2["TabClosedWithoutUserGesture"] = "TabClosedWithoutUserGesture";
    PrerenderFinalStatus2["PrimaryMainFrameRendererProcessCrashed"] = "PrimaryMainFrameRendererProcessCrashed";
    PrerenderFinalStatus2["PrimaryMainFrameRendererProcessKilled"] = "PrimaryMainFrameRendererProcessKilled";
    PrerenderFinalStatus2["ActivationFramePolicyNotCompatible"] = "ActivationFramePolicyNotCompatible";
    PrerenderFinalStatus2["PreloadingDisabled"] = "PreloadingDisabled";
    PrerenderFinalStatus2["BatterySaverEnabled"] = "BatterySaverEnabled";
    PrerenderFinalStatus2["ActivatedDuringMainFrameNavigation"] = "ActivatedDuringMainFrameNavigation";
    PrerenderFinalStatus2["PreloadingUnsupportedByWebContents"] = "PreloadingUnsupportedByWebContents";
    PrerenderFinalStatus2["CrossSiteRedirectInMainFrameNavigation"] = "CrossSiteRedirectInMainFrameNavigation";
    PrerenderFinalStatus2["CrossSiteNavigationInMainFrameNavigation"] = "CrossSiteNavigationInMainFrameNavigation";
    PrerenderFinalStatus2["SameSiteCrossOriginRedirectNotOptInInMainFrameNavigation"] = "SameSiteCrossOriginRedirectNotOptInInMainFrameNavigation";
    PrerenderFinalStatus2["SameSiteCrossOriginNavigationNotOptInInMainFrameNavigation"] = "SameSiteCrossOriginNavigationNotOptInInMainFrameNavigation";
    PrerenderFinalStatus2["MemoryPressureOnTrigger"] = "MemoryPressureOnTrigger";
    PrerenderFinalStatus2["MemoryPressureAfterTriggered"] = "MemoryPressureAfterTriggered";
    PrerenderFinalStatus2["PrerenderingDisabledByDevTools"] = "PrerenderingDisabledByDevTools";
    PrerenderFinalStatus2["SpeculationRuleRemoved"] = "SpeculationRuleRemoved";
    PrerenderFinalStatus2["ActivatedWithAuxiliaryBrowsingContexts"] = "ActivatedWithAuxiliaryBrowsingContexts";
    PrerenderFinalStatus2["MaxNumOfRunningEagerPrerendersExceeded"] = "MaxNumOfRunningEagerPrerendersExceeded";
    PrerenderFinalStatus2["MaxNumOfRunningNonEagerPrerendersExceeded"] = "MaxNumOfRunningNonEagerPrerendersExceeded";
    PrerenderFinalStatus2["MaxNumOfRunningEmbedderPrerendersExceeded"] = "MaxNumOfRunningEmbedderPrerendersExceeded";
    PrerenderFinalStatus2["PrerenderingUrlHasEffectiveUrl"] = "PrerenderingUrlHasEffectiveUrl";
    PrerenderFinalStatus2["RedirectedPrerenderingUrlHasEffectiveUrl"] = "RedirectedPrerenderingUrlHasEffectiveUrl";
    PrerenderFinalStatus2["ActivationUrlHasEffectiveUrl"] = "ActivationUrlHasEffectiveUrl";
    PrerenderFinalStatus2["JavaScriptInterfaceAdded"] = "JavaScriptInterfaceAdded";
    PrerenderFinalStatus2["JavaScriptInterfaceRemoved"] = "JavaScriptInterfaceRemoved";
    PrerenderFinalStatus2["AllPrerenderingCanceled"] = "AllPrerenderingCanceled";
    PrerenderFinalStatus2["WindowClosed"] = "WindowClosed";
    PrerenderFinalStatus2["SlowNetwork"] = "SlowNetwork";
    PrerenderFinalStatus2["OtherPrerenderedPageActivated"] = "OtherPrerenderedPageActivated";
    PrerenderFinalStatus2["V8OptimizerDisabled"] = "V8OptimizerDisabled";
    PrerenderFinalStatus2["PrerenderFailedDuringPrefetch"] = "PrerenderFailedDuringPrefetch";
    PrerenderFinalStatus2["BrowsingDataRemoved"] = "BrowsingDataRemoved";
    PrerenderFinalStatus2["PrerenderHostReused"] = "PrerenderHostReused";
    PrerenderFinalStatus2["FormSubmitWhenPrerendering"] = "FormSubmitWhenPrerendering";
    PrerenderFinalStatus2["CrossDocumentRestart"] = "CrossDocumentRestart";
    PrerenderFinalStatus2["PrefetchFailedCrossOriginSubframe"] = "PrefetchFailedCrossOriginSubframe";
    PrerenderFinalStatus2["UnexpectedMainFrameNavigation"] = "UnexpectedMainFrameNavigation";
    PrerenderFinalStatus2["AudioOutput"] = "AudioOutput";
  })(PrerenderFinalStatus = Preload2.PrerenderFinalStatus || (Preload2.PrerenderFinalStatus = {}));
  let PreloadingStatus;
  ((PreloadingStatus2) => {
    PreloadingStatus2["Pending"] = "Pending";
    PreloadingStatus2["Running"] = "Running";
    PreloadingStatus2["Ready"] = "Ready";
    PreloadingStatus2["Success"] = "Success";
    PreloadingStatus2["Failure"] = "Failure";
    PreloadingStatus2["NotSupported"] = "NotSupported";
  })(PreloadingStatus = Preload2.PreloadingStatus || (Preload2.PreloadingStatus = {}));
  let PrefetchStatus;
  ((PrefetchStatus2) => {
    PrefetchStatus2["PrefetchAllowed"] = "PrefetchAllowed";
    PrefetchStatus2["PrefetchFailedIneligibleRedirect"] = "PrefetchFailedIneligibleRedirect";
    PrefetchStatus2["PrefetchFailedInvalidRedirect"] = "PrefetchFailedInvalidRedirect";
    PrefetchStatus2["PrefetchFailedMIMENotSupported"] = "PrefetchFailedMIMENotSupported";
    PrefetchStatus2["PrefetchFailedNetError"] = "PrefetchFailedNetError";
    PrefetchStatus2["PrefetchFailedNon2XX"] = "PrefetchFailedNon2XX";
    PrefetchStatus2["PrefetchEvictedAfterBrowsingDataRemoved"] = "PrefetchEvictedAfterBrowsingDataRemoved";
    PrefetchStatus2["PrefetchEvictedAfterCandidateRemoved"] = "PrefetchEvictedAfterCandidateRemoved";
    PrefetchStatus2["PrefetchEvictedForNewerPrefetch"] = "PrefetchEvictedForNewerPrefetch";
    PrefetchStatus2["PrefetchHeldback"] = "PrefetchHeldback";
    PrefetchStatus2["PrefetchIneligibleRetryAfter"] = "PrefetchIneligibleRetryAfter";
    PrefetchStatus2["PrefetchIsPrivacyDecoy"] = "PrefetchIsPrivacyDecoy";
    PrefetchStatus2["PrefetchIsStale"] = "PrefetchIsStale";
    PrefetchStatus2["PrefetchNotEligibleBlockedByConnectionAllowlist"] = "PrefetchNotEligibleBlockedByConnectionAllowlist";
    PrefetchStatus2["PrefetchNotEligibleBrowserContextOffTheRecord"] = "PrefetchNotEligibleBrowserContextOffTheRecord";
    PrefetchStatus2["PrefetchNotEligibleCrossOrigin"] = "PrefetchNotEligibleCrossOrigin";
    PrefetchStatus2["PrefetchNotEligibleDataSaverEnabled"] = "PrefetchNotEligibleDataSaverEnabled";
    PrefetchStatus2["PrefetchNotEligibleExistingProxy"] = "PrefetchNotEligibleExistingProxy";
    PrefetchStatus2["PrefetchNotEligibleHostIsNonUnique"] = "PrefetchNotEligibleHostIsNonUnique";
    PrefetchStatus2["PrefetchNotEligibleNonDefaultStoragePartition"] = "PrefetchNotEligibleNonDefaultStoragePartition";
    PrefetchStatus2["PrefetchNotEligibleSameSiteCrossOriginPrefetchRequiredProxy"] = "PrefetchNotEligibleSameSiteCrossOriginPrefetchRequiredProxy";
    PrefetchStatus2["PrefetchNotEligibleSchemeIsNotHttps"] = "PrefetchNotEligibleSchemeIsNotHttps";
    PrefetchStatus2["PrefetchNotEligibleUserHasCookies"] = "PrefetchNotEligibleUserHasCookies";
    PrefetchStatus2["PrefetchNotEligibleUserHasServiceWorker"] = "PrefetchNotEligibleUserHasServiceWorker";
    PrefetchStatus2["PrefetchNotEligibleUserHasServiceWorkerNoFetchHandler"] = "PrefetchNotEligibleUserHasServiceWorkerNoFetchHandler";
    PrefetchStatus2["PrefetchNotEligibleRedirectFromServiceWorker"] = "PrefetchNotEligibleRedirectFromServiceWorker";
    PrefetchStatus2["PrefetchNotEligibleRedirectToServiceWorker"] = "PrefetchNotEligibleRedirectToServiceWorker";
    PrefetchStatus2["PrefetchNotEligibleBatterySaverEnabled"] = "PrefetchNotEligibleBatterySaverEnabled";
    PrefetchStatus2["PrefetchNotEligiblePreloadingDisabled"] = "PrefetchNotEligiblePreloadingDisabled";
    PrefetchStatus2["PrefetchNotFinishedInTime"] = "PrefetchNotFinishedInTime";
    PrefetchStatus2["PrefetchNotStarted"] = "PrefetchNotStarted";
    PrefetchStatus2["PrefetchNotUsedCookiesChanged"] = "PrefetchNotUsedCookiesChanged";
    PrefetchStatus2["PrefetchProxyNotAvailable"] = "PrefetchProxyNotAvailable";
    PrefetchStatus2["PrefetchResponseUsed"] = "PrefetchResponseUsed";
    PrefetchStatus2["PrefetchSuccessfulButNotUsed"] = "PrefetchSuccessfulButNotUsed";
    PrefetchStatus2["PrefetchNotUsedProbeFailed"] = "PrefetchNotUsedProbeFailed";
    PrefetchStatus2["PrefetchCancelledOnUserNavigation"] = "PrefetchCancelledOnUserNavigation";
  })(PrefetchStatus = Preload2.PrefetchStatus || (Preload2.PrefetchStatus = {}));
})(Preload || (Preload = {}));
var Security;
((Security2) => {
  let MixedContentType;
  ((MixedContentType2) => {
    MixedContentType2["Blockable"] = "blockable";
    MixedContentType2["OptionallyBlockable"] = "optionally-blockable";
    MixedContentType2["None"] = "none";
  })(MixedContentType = Security2.MixedContentType || (Security2.MixedContentType = {}));
  let SecurityState;
  ((SecurityState2) => {
    SecurityState2["Unknown"] = "unknown";
    SecurityState2["Neutral"] = "neutral";
    SecurityState2["Insecure"] = "insecure";
    SecurityState2["Secure"] = "secure";
    SecurityState2["Info"] = "info";
    SecurityState2["InsecureBroken"] = "insecure-broken";
  })(SecurityState = Security2.SecurityState || (Security2.SecurityState = {}));
  let SafetyTipStatus;
  ((SafetyTipStatus2) => {
    SafetyTipStatus2["BadReputation"] = "badReputation";
    SafetyTipStatus2["Lookalike"] = "lookalike";
  })(SafetyTipStatus = Security2.SafetyTipStatus || (Security2.SafetyTipStatus = {}));
  let CertificateErrorAction;
  ((CertificateErrorAction2) => {
    CertificateErrorAction2["Continue"] = "continue";
    CertificateErrorAction2["Cancel"] = "cancel";
  })(CertificateErrorAction = Security2.CertificateErrorAction || (Security2.CertificateErrorAction = {}));
})(Security || (Security = {}));
var ServiceWorker;
((ServiceWorker2) => {
  let ServiceWorkerVersionRunningStatus;
  ((ServiceWorkerVersionRunningStatus2) => {
    ServiceWorkerVersionRunningStatus2["Stopped"] = "stopped";
    ServiceWorkerVersionRunningStatus2["Starting"] = "starting";
    ServiceWorkerVersionRunningStatus2["Running"] = "running";
    ServiceWorkerVersionRunningStatus2["Stopping"] = "stopping";
  })(ServiceWorkerVersionRunningStatus = ServiceWorker2.ServiceWorkerVersionRunningStatus || (ServiceWorker2.ServiceWorkerVersionRunningStatus = {}));
  let ServiceWorkerVersionStatus;
  ((ServiceWorkerVersionStatus2) => {
    ServiceWorkerVersionStatus2["New"] = "new";
    ServiceWorkerVersionStatus2["Installing"] = "installing";
    ServiceWorkerVersionStatus2["Installed"] = "installed";
    ServiceWorkerVersionStatus2["Activating"] = "activating";
    ServiceWorkerVersionStatus2["Activated"] = "activated";
    ServiceWorkerVersionStatus2["Redundant"] = "redundant";
  })(ServiceWorkerVersionStatus = ServiceWorker2.ServiceWorkerVersionStatus || (ServiceWorker2.ServiceWorkerVersionStatus = {}));
  let ServiceWorkerRouterSourceType;
  ((ServiceWorkerRouterSourceType2) => {
    ServiceWorkerRouterSourceType2["Cache"] = "cache";
    ServiceWorkerRouterSourceType2["FetchEvent"] = "fetchEvent";
    ServiceWorkerRouterSourceType2["Network"] = "network";
    ServiceWorkerRouterSourceType2["RaceNetworkAndFetchHandler"] = "raceNetworkAndFetchHandler";
    ServiceWorkerRouterSourceType2["RaceNetworkAndCache"] = "raceNetworkAndCache";
    ServiceWorkerRouterSourceType2["SourceDict"] = "sourceDict";
  })(ServiceWorkerRouterSourceType = ServiceWorker2.ServiceWorkerRouterSourceType || (ServiceWorker2.ServiceWorkerRouterSourceType = {}));
})(ServiceWorker || (ServiceWorker = {}));
var Storage;
((Storage2) => {
  let StorageType;
  ((StorageType2) => {
    StorageType2["Cookies"] = "cookies";
    StorageType2["File_systems"] = "file_systems";
    StorageType2["Indexeddb"] = "indexeddb";
    StorageType2["Local_storage"] = "local_storage";
    StorageType2["Shader_cache"] = "shader_cache";
    StorageType2["Websql"] = "websql";
    StorageType2["Service_workers"] = "service_workers";
    StorageType2["Cache_storage"] = "cache_storage";
    StorageType2["Storage_buckets"] = "storage_buckets";
    StorageType2["All"] = "all";
    StorageType2["Other"] = "other";
  })(StorageType = Storage2.StorageType || (Storage2.StorageType = {}));
  let StorageBucketsDurability;
  ((StorageBucketsDurability2) => {
    StorageBucketsDurability2["Relaxed"] = "relaxed";
    StorageBucketsDurability2["Strict"] = "strict";
  })(StorageBucketsDurability = Storage2.StorageBucketsDurability || (Storage2.StorageBucketsDurability = {}));
})(Storage || (Storage = {}));
var SystemInfo;
((SystemInfo2) => {
  let SubsamplingFormat;
  ((SubsamplingFormat2) => {
    SubsamplingFormat2["Yuv420"] = "yuv420";
    SubsamplingFormat2["Yuv422"] = "yuv422";
    SubsamplingFormat2["Yuv444"] = "yuv444";
  })(SubsamplingFormat = SystemInfo2.SubsamplingFormat || (SystemInfo2.SubsamplingFormat = {}));
  let ImageType;
  ((ImageType2) => {
    ImageType2["Jpeg"] = "jpeg";
    ImageType2["Webp"] = "webp";
    ImageType2["Unknown"] = "unknown";
  })(ImageType = SystemInfo2.ImageType || (SystemInfo2.ImageType = {}));
  let ScrollbarType;
  ((ScrollbarType2) => {
    ScrollbarType2["Overlay"] = "overlay";
    ScrollbarType2["Classic"] = "classic";
    ScrollbarType2["Default"] = "default";
  })(ScrollbarType = SystemInfo2.ScrollbarType || (SystemInfo2.ScrollbarType = {}));
})(SystemInfo || (SystemInfo = {}));
var Target;
((Target6) => {
  let WindowState;
  ((WindowState2) => {
    WindowState2["Normal"] = "normal";
    WindowState2["Minimized"] = "minimized";
    WindowState2["Maximized"] = "maximized";
    WindowState2["Fullscreen"] = "fullscreen";
  })(WindowState = Target6.WindowState || (Target6.WindowState = {}));
})(Target || (Target = {}));
var Tracing;
((Tracing2) => {
  let TraceConfigRecordMode;
  ((TraceConfigRecordMode2) => {
    TraceConfigRecordMode2["RecordUntilFull"] = "recordUntilFull";
    TraceConfigRecordMode2["RecordContinuously"] = "recordContinuously";
    TraceConfigRecordMode2["RecordAsMuchAsPossible"] = "recordAsMuchAsPossible";
    TraceConfigRecordMode2["EchoToConsole"] = "echoToConsole";
  })(TraceConfigRecordMode = Tracing2.TraceConfigRecordMode || (Tracing2.TraceConfigRecordMode = {}));
  let StreamFormat;
  ((StreamFormat2) => {
    StreamFormat2["Json"] = "json";
    StreamFormat2["Proto"] = "proto";
  })(StreamFormat = Tracing2.StreamFormat || (Tracing2.StreamFormat = {}));
  let StreamCompression;
  ((StreamCompression2) => {
    StreamCompression2["None"] = "none";
    StreamCompression2["Gzip"] = "gzip";
  })(StreamCompression = Tracing2.StreamCompression || (Tracing2.StreamCompression = {}));
  let MemoryDumpLevelOfDetail;
  ((MemoryDumpLevelOfDetail2) => {
    MemoryDumpLevelOfDetail2["Background"] = "background";
    MemoryDumpLevelOfDetail2["Light"] = "light";
    MemoryDumpLevelOfDetail2["Detailed"] = "detailed";
  })(MemoryDumpLevelOfDetail = Tracing2.MemoryDumpLevelOfDetail || (Tracing2.MemoryDumpLevelOfDetail = {}));
  let TracingBackend;
  ((TracingBackend2) => {
    TracingBackend2["Auto"] = "auto";
    TracingBackend2["Chrome"] = "chrome";
    TracingBackend2["System"] = "system";
  })(TracingBackend = Tracing2.TracingBackend || (Tracing2.TracingBackend = {}));
  let StartRequestTransferMode;
  ((StartRequestTransferMode2) => {
    StartRequestTransferMode2["ReportEvents"] = "ReportEvents";
    StartRequestTransferMode2["ReturnAsStream"] = "ReturnAsStream";
  })(StartRequestTransferMode = Tracing2.StartRequestTransferMode || (Tracing2.StartRequestTransferMode = {}));
})(Tracing || (Tracing = {}));
var WebAudio;
((WebAudio2) => {
  let ContextType;
  ((ContextType2) => {
    ContextType2["Realtime"] = "realtime";
    ContextType2["Offline"] = "offline";
  })(ContextType = WebAudio2.ContextType || (WebAudio2.ContextType = {}));
  let ContextState;
  ((ContextState2) => {
    ContextState2["Suspended"] = "suspended";
    ContextState2["Running"] = "running";
    ContextState2["Closed"] = "closed";
    ContextState2["Interrupted"] = "interrupted";
  })(ContextState = WebAudio2.ContextState || (WebAudio2.ContextState = {}));
  let ChannelCountMode;
  ((ChannelCountMode2) => {
    ChannelCountMode2["ClampedMax"] = "clamped-max";
    ChannelCountMode2["Explicit"] = "explicit";
    ChannelCountMode2["Max"] = "max";
  })(ChannelCountMode = WebAudio2.ChannelCountMode || (WebAudio2.ChannelCountMode = {}));
  let ChannelInterpretation;
  ((ChannelInterpretation2) => {
    ChannelInterpretation2["Discrete"] = "discrete";
    ChannelInterpretation2["Speakers"] = "speakers";
  })(ChannelInterpretation = WebAudio2.ChannelInterpretation || (WebAudio2.ChannelInterpretation = {}));
  let AutomationRate;
  ((AutomationRate2) => {
    AutomationRate2["ARate"] = "a-rate";
    AutomationRate2["KRate"] = "k-rate";
  })(AutomationRate = WebAudio2.AutomationRate || (WebAudio2.AutomationRate = {}));
})(WebAudio || (WebAudio = {}));
var WebAuthn;
((WebAuthn2) => {
  let AuthenticatorProtocol;
  ((AuthenticatorProtocol2) => {
    AuthenticatorProtocol2["U2f"] = "u2f";
    AuthenticatorProtocol2["Ctap2"] = "ctap2";
  })(AuthenticatorProtocol = WebAuthn2.AuthenticatorProtocol || (WebAuthn2.AuthenticatorProtocol = {}));
  let Ctap2Version;
  ((Ctap2Version2) => {
    Ctap2Version2["Ctap2_0"] = "ctap2_0";
    Ctap2Version2["Ctap2_1"] = "ctap2_1";
    Ctap2Version2["Ctap2_2"] = "ctap2_2";
  })(Ctap2Version = WebAuthn2.Ctap2Version || (WebAuthn2.Ctap2Version = {}));
  let AuthenticatorTransport;
  ((AuthenticatorTransport2) => {
    AuthenticatorTransport2["Usb"] = "usb";
    AuthenticatorTransport2["Nfc"] = "nfc";
    AuthenticatorTransport2["Ble"] = "ble";
    AuthenticatorTransport2["Cable"] = "cable";
    AuthenticatorTransport2["Hybrid"] = "hybrid";
    AuthenticatorTransport2["SmartCard"] = "smart-card";
    AuthenticatorTransport2["Internal"] = "internal";
  })(AuthenticatorTransport = WebAuthn2.AuthenticatorTransport || (WebAuthn2.AuthenticatorTransport = {}));
})(WebAuthn || (WebAuthn = {}));
var WebMCP;
((WebMCP3) => {
  let InvocationStatus;
  ((InvocationStatus2) => {
    InvocationStatus2["Completed"] = "Completed";
    InvocationStatus2["Canceled"] = "Canceled";
    InvocationStatus2["Error"] = "Error";
  })(InvocationStatus = WebMCP3.InvocationStatus || (WebMCP3.InvocationStatus = {}));
})(WebMCP || (WebMCP = {}));
var Debugger;
((Debugger2) => {
  let ScopeType;
  ((ScopeType2) => {
    ScopeType2["Global"] = "global";
    ScopeType2["Local"] = "local";
    ScopeType2["With"] = "with";
    ScopeType2["Closure"] = "closure";
    ScopeType2["Catch"] = "catch";
    ScopeType2["Block"] = "block";
    ScopeType2["Script"] = "script";
    ScopeType2["Eval"] = "eval";
    ScopeType2["Module"] = "module";
    ScopeType2["WasmExpressionStack"] = "wasm-expression-stack";
  })(ScopeType = Debugger2.ScopeType || (Debugger2.ScopeType = {}));
  let ScopeEmptyReason;
  ((ScopeEmptyReason2) => {
    ScopeEmptyReason2["NoVariables"] = "no-variables";
    ScopeEmptyReason2["AllUnavailable"] = "all-unavailable";
  })(ScopeEmptyReason = Debugger2.ScopeEmptyReason || (Debugger2.ScopeEmptyReason = {}));
  let BreakLocationType;
  ((BreakLocationType2) => {
    BreakLocationType2["DebuggerStatement"] = "debuggerStatement";
    BreakLocationType2["Call"] = "call";
    BreakLocationType2["Return"] = "return";
  })(BreakLocationType = Debugger2.BreakLocationType || (Debugger2.BreakLocationType = {}));
  let ScriptLanguage;
  ((ScriptLanguage2) => {
    ScriptLanguage2["JavaScript"] = "JavaScript";
    ScriptLanguage2["WebAssembly"] = "WebAssembly";
  })(ScriptLanguage = Debugger2.ScriptLanguage || (Debugger2.ScriptLanguage = {}));
  let DebugSymbolsType;
  ((DebugSymbolsType2) => {
    DebugSymbolsType2["SourceMap"] = "SourceMap";
    DebugSymbolsType2["EmbeddedDWARF"] = "EmbeddedDWARF";
    DebugSymbolsType2["ExternalDWARF"] = "ExternalDWARF";
  })(DebugSymbolsType = Debugger2.DebugSymbolsType || (Debugger2.DebugSymbolsType = {}));
  let ContinueToLocationRequestTargetCallFrames;
  ((ContinueToLocationRequestTargetCallFrames2) => {
    ContinueToLocationRequestTargetCallFrames2["Any"] = "any";
    ContinueToLocationRequestTargetCallFrames2["Current"] = "current";
  })(ContinueToLocationRequestTargetCallFrames = Debugger2.ContinueToLocationRequestTargetCallFrames || (Debugger2.ContinueToLocationRequestTargetCallFrames = {}));
  let RestartFrameRequestMode;
  ((RestartFrameRequestMode2) => {
    RestartFrameRequestMode2["StepInto"] = "StepInto";
  })(RestartFrameRequestMode = Debugger2.RestartFrameRequestMode || (Debugger2.RestartFrameRequestMode = {}));
  let SetInstrumentationBreakpointRequestInstrumentation;
  ((SetInstrumentationBreakpointRequestInstrumentation2) => {
    SetInstrumentationBreakpointRequestInstrumentation2["BeforeScriptExecution"] = "beforeScriptExecution";
    SetInstrumentationBreakpointRequestInstrumentation2["BeforeScriptWithSourceMapExecution"] = "beforeScriptWithSourceMapExecution";
  })(SetInstrumentationBreakpointRequestInstrumentation = Debugger2.SetInstrumentationBreakpointRequestInstrumentation || (Debugger2.SetInstrumentationBreakpointRequestInstrumentation = {}));
  let SetPauseOnExceptionsRequestState;
  ((SetPauseOnExceptionsRequestState2) => {
    SetPauseOnExceptionsRequestState2["None"] = "none";
    SetPauseOnExceptionsRequestState2["Caught"] = "caught";
    SetPauseOnExceptionsRequestState2["Uncaught"] = "uncaught";
    SetPauseOnExceptionsRequestState2["All"] = "all";
  })(SetPauseOnExceptionsRequestState = Debugger2.SetPauseOnExceptionsRequestState || (Debugger2.SetPauseOnExceptionsRequestState = {}));
  let SetScriptSourceResponseStatus;
  ((SetScriptSourceResponseStatus2) => {
    SetScriptSourceResponseStatus2["Ok"] = "Ok";
    SetScriptSourceResponseStatus2["CompileError"] = "CompileError";
    SetScriptSourceResponseStatus2["BlockedByActiveGenerator"] = "BlockedByActiveGenerator";
    SetScriptSourceResponseStatus2["BlockedByActiveFunction"] = "BlockedByActiveFunction";
    SetScriptSourceResponseStatus2["BlockedByTopLevelEsModuleChange"] = "BlockedByTopLevelEsModuleChange";
  })(SetScriptSourceResponseStatus = Debugger2.SetScriptSourceResponseStatus || (Debugger2.SetScriptSourceResponseStatus = {}));
  let PausedEventReason;
  ((PausedEventReason2) => {
    PausedEventReason2["Ambiguous"] = "ambiguous";
    PausedEventReason2["Assert"] = "assert";
    PausedEventReason2["CSPViolation"] = "CSPViolation";
    PausedEventReason2["DebugCommand"] = "debugCommand";
    PausedEventReason2["DOM"] = "DOM";
    PausedEventReason2["EventListener"] = "EventListener";
    PausedEventReason2["Exception"] = "exception";
    PausedEventReason2["Instrumentation"] = "instrumentation";
    PausedEventReason2["OOM"] = "OOM";
    PausedEventReason2["Other"] = "other";
    PausedEventReason2["PromiseRejection"] = "promiseRejection";
    PausedEventReason2["XHR"] = "XHR";
    PausedEventReason2["Step"] = "step";
  })(PausedEventReason = Debugger2.PausedEventReason || (Debugger2.PausedEventReason = {}));
})(Debugger || (Debugger = {}));
var Runtime;
((Runtime4) => {
  let SerializationOptionsSerialization;
  ((SerializationOptionsSerialization2) => {
    SerializationOptionsSerialization2["Deep"] = "deep";
    SerializationOptionsSerialization2["Json"] = "json";
    SerializationOptionsSerialization2["IdOnly"] = "idOnly";
  })(SerializationOptionsSerialization = Runtime4.SerializationOptionsSerialization || (Runtime4.SerializationOptionsSerialization = {}));
  let DeepSerializedValueType;
  ((DeepSerializedValueType2) => {
    DeepSerializedValueType2["Undefined"] = "undefined";
    DeepSerializedValueType2["Null"] = "null";
    DeepSerializedValueType2["String"] = "string";
    DeepSerializedValueType2["Number"] = "number";
    DeepSerializedValueType2["Boolean"] = "boolean";
    DeepSerializedValueType2["Bigint"] = "bigint";
    DeepSerializedValueType2["Regexp"] = "regexp";
    DeepSerializedValueType2["Date"] = "date";
    DeepSerializedValueType2["Symbol"] = "symbol";
    DeepSerializedValueType2["Array"] = "array";
    DeepSerializedValueType2["Object"] = "object";
    DeepSerializedValueType2["Function"] = "function";
    DeepSerializedValueType2["Map"] = "map";
    DeepSerializedValueType2["Set"] = "set";
    DeepSerializedValueType2["Weakmap"] = "weakmap";
    DeepSerializedValueType2["Weakset"] = "weakset";
    DeepSerializedValueType2["Error"] = "error";
    DeepSerializedValueType2["Proxy"] = "proxy";
    DeepSerializedValueType2["Promise"] = "promise";
    DeepSerializedValueType2["Typedarray"] = "typedarray";
    DeepSerializedValueType2["Arraybuffer"] = "arraybuffer";
    DeepSerializedValueType2["Node"] = "node";
    DeepSerializedValueType2["Window"] = "window";
    DeepSerializedValueType2["Generator"] = "generator";
  })(DeepSerializedValueType = Runtime4.DeepSerializedValueType || (Runtime4.DeepSerializedValueType = {}));
  let RemoteObjectType;
  ((RemoteObjectType2) => {
    RemoteObjectType2["Object"] = "object";
    RemoteObjectType2["Function"] = "function";
    RemoteObjectType2["Undefined"] = "undefined";
    RemoteObjectType2["String"] = "string";
    RemoteObjectType2["Number"] = "number";
    RemoteObjectType2["Boolean"] = "boolean";
    RemoteObjectType2["Symbol"] = "symbol";
    RemoteObjectType2["Bigint"] = "bigint";
  })(RemoteObjectType = Runtime4.RemoteObjectType || (Runtime4.RemoteObjectType = {}));
  let RemoteObjectSubtype;
  ((RemoteObjectSubtype2) => {
    RemoteObjectSubtype2["Array"] = "array";
    RemoteObjectSubtype2["Null"] = "null";
    RemoteObjectSubtype2["Node"] = "node";
    RemoteObjectSubtype2["Regexp"] = "regexp";
    RemoteObjectSubtype2["Date"] = "date";
    RemoteObjectSubtype2["Map"] = "map";
    RemoteObjectSubtype2["Set"] = "set";
    RemoteObjectSubtype2["Weakmap"] = "weakmap";
    RemoteObjectSubtype2["Weakset"] = "weakset";
    RemoteObjectSubtype2["Iterator"] = "iterator";
    RemoteObjectSubtype2["Generator"] = "generator";
    RemoteObjectSubtype2["Error"] = "error";
    RemoteObjectSubtype2["Proxy"] = "proxy";
    RemoteObjectSubtype2["Promise"] = "promise";
    RemoteObjectSubtype2["Typedarray"] = "typedarray";
    RemoteObjectSubtype2["Arraybuffer"] = "arraybuffer";
    RemoteObjectSubtype2["Dataview"] = "dataview";
    RemoteObjectSubtype2["Webassemblymemory"] = "webassemblymemory";
    RemoteObjectSubtype2["Wasmvalue"] = "wasmvalue";
    RemoteObjectSubtype2["Deferredmodule"] = "deferredmodule";
    RemoteObjectSubtype2["Trustedtype"] = "trustedtype";
  })(RemoteObjectSubtype = Runtime4.RemoteObjectSubtype || (Runtime4.RemoteObjectSubtype = {}));
  let ObjectPreviewType;
  ((ObjectPreviewType2) => {
    ObjectPreviewType2["Object"] = "object";
    ObjectPreviewType2["Function"] = "function";
    ObjectPreviewType2["Undefined"] = "undefined";
    ObjectPreviewType2["String"] = "string";
    ObjectPreviewType2["Number"] = "number";
    ObjectPreviewType2["Boolean"] = "boolean";
    ObjectPreviewType2["Symbol"] = "symbol";
    ObjectPreviewType2["Bigint"] = "bigint";
  })(ObjectPreviewType = Runtime4.ObjectPreviewType || (Runtime4.ObjectPreviewType = {}));
  let ObjectPreviewSubtype;
  ((ObjectPreviewSubtype2) => {
    ObjectPreviewSubtype2["Array"] = "array";
    ObjectPreviewSubtype2["Null"] = "null";
    ObjectPreviewSubtype2["Node"] = "node";
    ObjectPreviewSubtype2["Regexp"] = "regexp";
    ObjectPreviewSubtype2["Date"] = "date";
    ObjectPreviewSubtype2["Map"] = "map";
    ObjectPreviewSubtype2["Set"] = "set";
    ObjectPreviewSubtype2["Weakmap"] = "weakmap";
    ObjectPreviewSubtype2["Weakset"] = "weakset";
    ObjectPreviewSubtype2["Iterator"] = "iterator";
    ObjectPreviewSubtype2["Generator"] = "generator";
    ObjectPreviewSubtype2["Error"] = "error";
    ObjectPreviewSubtype2["Proxy"] = "proxy";
    ObjectPreviewSubtype2["Promise"] = "promise";
    ObjectPreviewSubtype2["Typedarray"] = "typedarray";
    ObjectPreviewSubtype2["Arraybuffer"] = "arraybuffer";
    ObjectPreviewSubtype2["Dataview"] = "dataview";
    ObjectPreviewSubtype2["Webassemblymemory"] = "webassemblymemory";
    ObjectPreviewSubtype2["Wasmvalue"] = "wasmvalue";
    ObjectPreviewSubtype2["Deferredmodule"] = "deferredmodule";
    ObjectPreviewSubtype2["Trustedtype"] = "trustedtype";
  })(ObjectPreviewSubtype = Runtime4.ObjectPreviewSubtype || (Runtime4.ObjectPreviewSubtype = {}));
  let PropertyPreviewType;
  ((PropertyPreviewType2) => {
    PropertyPreviewType2["Object"] = "object";
    PropertyPreviewType2["Function"] = "function";
    PropertyPreviewType2["Undefined"] = "undefined";
    PropertyPreviewType2["String"] = "string";
    PropertyPreviewType2["Number"] = "number";
    PropertyPreviewType2["Boolean"] = "boolean";
    PropertyPreviewType2["Symbol"] = "symbol";
    PropertyPreviewType2["Accessor"] = "accessor";
    PropertyPreviewType2["Bigint"] = "bigint";
  })(PropertyPreviewType = Runtime4.PropertyPreviewType || (Runtime4.PropertyPreviewType = {}));
  let PropertyPreviewSubtype;
  ((PropertyPreviewSubtype2) => {
    PropertyPreviewSubtype2["Array"] = "array";
    PropertyPreviewSubtype2["Null"] = "null";
    PropertyPreviewSubtype2["Node"] = "node";
    PropertyPreviewSubtype2["Regexp"] = "regexp";
    PropertyPreviewSubtype2["Date"] = "date";
    PropertyPreviewSubtype2["Map"] = "map";
    PropertyPreviewSubtype2["Set"] = "set";
    PropertyPreviewSubtype2["Weakmap"] = "weakmap";
    PropertyPreviewSubtype2["Weakset"] = "weakset";
    PropertyPreviewSubtype2["Iterator"] = "iterator";
    PropertyPreviewSubtype2["Generator"] = "generator";
    PropertyPreviewSubtype2["Error"] = "error";
    PropertyPreviewSubtype2["Proxy"] = "proxy";
    PropertyPreviewSubtype2["Promise"] = "promise";
    PropertyPreviewSubtype2["Typedarray"] = "typedarray";
    PropertyPreviewSubtype2["Arraybuffer"] = "arraybuffer";
    PropertyPreviewSubtype2["Dataview"] = "dataview";
    PropertyPreviewSubtype2["Webassemblymemory"] = "webassemblymemory";
    PropertyPreviewSubtype2["Wasmvalue"] = "wasmvalue";
    PropertyPreviewSubtype2["Deferredmodule"] = "deferredmodule";
    PropertyPreviewSubtype2["Trustedtype"] = "trustedtype";
  })(PropertyPreviewSubtype = Runtime4.PropertyPreviewSubtype || (Runtime4.PropertyPreviewSubtype = {}));
  let ConsoleAPICalledEventType;
  ((ConsoleAPICalledEventType2) => {
    ConsoleAPICalledEventType2["Log"] = "log";
    ConsoleAPICalledEventType2["Debug"] = "debug";
    ConsoleAPICalledEventType2["Info"] = "info";
    ConsoleAPICalledEventType2["Error"] = "error";
    ConsoleAPICalledEventType2["Warning"] = "warning";
    ConsoleAPICalledEventType2["Dir"] = "dir";
    ConsoleAPICalledEventType2["DirXML"] = "dirxml";
    ConsoleAPICalledEventType2["Table"] = "table";
    ConsoleAPICalledEventType2["Trace"] = "trace";
    ConsoleAPICalledEventType2["Clear"] = "clear";
    ConsoleAPICalledEventType2["StartGroup"] = "startGroup";
    ConsoleAPICalledEventType2["StartGroupCollapsed"] = "startGroupCollapsed";
    ConsoleAPICalledEventType2["EndGroup"] = "endGroup";
    ConsoleAPICalledEventType2["Assert"] = "assert";
    ConsoleAPICalledEventType2["Profile"] = "profile";
    ConsoleAPICalledEventType2["ProfileEnd"] = "profileEnd";
    ConsoleAPICalledEventType2["Count"] = "count";
    ConsoleAPICalledEventType2["TimeEnd"] = "timeEnd";
  })(ConsoleAPICalledEventType = Runtime4.ConsoleAPICalledEventType || (Runtime4.ConsoleAPICalledEventType = {}));
})(Runtime || (Runtime = {}));

// ../../front_end/panels/application/ApplicationPanelSidebar.ts
import * as AiAssistance2 from "../../models/ai_assistance/ai_assistance.js";
import { createIcon as createIcon10 } from "../../ui/kit/kit.js";
import * as SourceFrame4 from "../../ui/legacy/components/source_frame/source_frame.js";
import * as UI32 from "../../ui/legacy/legacy.js";
import { Directives as Directives10, html as html22, render as render23 } from "../../ui/lit/lit.js";
import * as PanelsCommon3 from "../common/common.js";

// ../../front_end/panels/application/ApplicationPanelTreeElement.ts
var ApplicationPanelTreeElement_exports = {};
__export(ApplicationPanelTreeElement_exports, {
  ApplicationPanelTreeElement: () => ApplicationPanelTreeElement,
  ExpandableApplicationPanelTreeElement: () => ExpandableApplicationPanelTreeElement
});
import "../../ui/components/buttons/buttons.js";
import * as Common from "../../core/common/common.js";
import * as SDK from "../../core/sdk/sdk.js";
import * as AiAssistance from "../../models/ai_assistance/ai_assistance.js";
import * as UI from "../../ui/legacy/legacy.js";
import * as Lit from "../../ui/lit/lit.js";
var { html } = Lit;
var ApplicationPanelTreeElement = class _ApplicationPanelTreeElement extends UI.TreeOutline.TreeElement {
  resourcesPanel;
  #customItemURL;
  aiButtonContainer;
  constructor(resourcesPanel, title, expandable, jslogContext) {
    super(title, expandable, jslogContext);
    this.resourcesPanel = resourcesPanel;
    UI.ARIAUtils.setLabel(this.listItemElement, title);
    this.listItemElement.tabIndex = -1;
  }
  deselect() {
    super.deselect();
    this.listItemElement.tabIndex = -1;
  }
  get itemURL() {
    if (this.#customItemURL) {
      return this.#customItemURL;
    }
    throw new Error("Unimplemented Method");
  }
  set itemURL(value) {
    this.#customItemURL = value;
  }
  onselect(selectedByUser) {
    if (!selectedByUser) {
      return false;
    }
    const path = [];
    for (let el = this; el; el = el.parent) {
      const url = el instanceof _ApplicationPanelTreeElement && el.itemURL;
      if (!url) {
        break;
      }
      path.push(url);
    }
    this.resourcesPanel.setLastSelectedItemPath(path);
    return false;
  }
  showView(view) {
    this.resourcesPanel.showView(view);
  }
  /**
   * Creates the Ask-AI floating button on this tree element.
   * @param storageItemProvider A provider function returning the StorageItem context.
   * Using a function provider allows dynamic context resolution at click time
   * (e.g. for category headers that aren't recreated (e.g. Local Storage) whose target origin may change), while supporting
   * static contexts for individual leaf items under these general category headers.
   */
  createAiButton(storageItemProvider) {
    const STORAGE_FLOATING_BUTTON_ACTION_ID2 = "ai-assistance.storage-floating-button";
    const actionRegistry = UI.ActionRegistry.ActionRegistry.instance();
    if (!actionRegistry.hasAction(STORAGE_FLOATING_BUTTON_ACTION_ID2)) {
      return;
    }
    const action8 = actionRegistry.getAction(STORAGE_FLOATING_BUTTON_ACTION_ID2);
    if (!this.aiButtonContainer) {
      this.aiButtonContainer = this.listItemElement.createChild("span", "ai-button-container");
      const icon = AiAssistance.AiUtils.getIconName();
      const onClick = (ev) => {
        ev.stopPropagation();
        const item4 = storageItemProvider();
        if (item4) {
          UI.Context.Context.instance().setFlavor(AiAssistance.StorageItem.StorageItem, item4);
          void action8.execute();
        }
      };
      Lit.render(html`
            <devtools-floating-button
              icon-name=${icon}
              title=${action8.title()}
              jslogcontext="ask-ai"
              @click=${onClick}
              @mousedown=${(ev) => ev.stopPropagation()}>
            </devtools-floating-button>
          `, this.aiButtonContainer);
    }
  }
};
var ExpandableApplicationPanelTreeElement = class extends ApplicationPanelTreeElement {
  expandedSetting;
  categoryName;
  categoryLink;
  // These strings are used for the empty state in each top most tree element
  // in the Application Panel.
  emptyCategoryHeadline;
  categoryDescription;
  settingsKey;
  #wasDescendantSelected = false;
  constructor(resourcesPanel, categoryName, emptyCategoryHeadline, categoryDescription, settingsKey, settingsDefault = false) {
    super(resourcesPanel, categoryName, false, settingsKey);
    this.settingsKey = settingsKey;
    this.expandedSetting = Common.Settings.Settings.instance().createSetting("resources-" + settingsKey + "-expanded", settingsDefault);
    this.categoryName = categoryName;
    this.categoryLink = null;
    this.emptyCategoryHeadline = emptyCategoryHeadline;
    this.categoryDescription = categoryDescription;
  }
  createGenericStorageAiContext() {
    const target = SDK.TargetManager.TargetManager.instance().primaryPageTarget();
    const mainPageOrigin = target?.inspectedURL() ? Common.ParsedURL.ParsedURL.extractOrigin(target.inspectedURL()) : "";
    if (!mainPageOrigin) {
      return null;
    }
    if (this.settingsKey === "cookies") {
      return AiAssistance.StorageItem.CookieItem.createGenericContext(mainPageOrigin);
    }
    if (this.settingsKey === "local-storage") {
      return AiAssistance.StorageItem.DOMStorageItem.createGenericContext(mainPageOrigin, "localStorage");
    }
    if (this.settingsKey === "session-storage") {
      return AiAssistance.StorageItem.DOMStorageItem.createGenericContext(mainPageOrigin, "sessionStorage");
    }
    return null;
  }
  get itemURL() {
    return "category://" + this.categoryName;
  }
  set itemURL(value) {
    super.itemURL = value;
  }
  setLink(link2) {
    this.categoryLink = link2;
  }
  select(omitFocus, selectedByUser) {
    if (this.selected && selectedByUser && !this.expanded && this.childCount() > 0) {
      this.expand();
      const childToSelect = this.#findChildToAutoSelect();
      if (childToSelect) {
        childToSelect.select(omitFocus, true);
      }
      return false;
    }
    const previousSelected = this.treeOutline?.selectedTreeElement ?? null;
    this.#wasDescendantSelected = Boolean(previousSelected?.hasAncestor(this));
    try {
      return super.select(omitFocus, selectedByUser);
    } finally {
      this.#wasDescendantSelected = false;
    }
  }
  onselect(selectedByUser) {
    super.onselect(selectedByUser);
    if (selectedByUser && !this.#wasDescendantSelected && this.childCount() > 0) {
      if (!this.expanded) {
        this.expand();
      }
      const childToSelect = this.#findChildToAutoSelect();
      if (childToSelect) {
        childToSelect.select(
          /* omitFocus= */
          false,
          /* selectedByUser= */
          true
        );
        return false;
      }
    }
    this.#updateCategoryView();
    const item4 = this.createGenericStorageAiContext();
    UI.Context.Context.instance().setFlavor(AiAssistance.StorageItem.StorageItem, item4);
    return false;
  }
  #isOriginStorageCategory() {
    return this.settingsKey === "cookies" || this.settingsKey === "local-storage" || this.settingsKey === "session-storage";
  }
  #getMainPageOrigin() {
    const target = SDK.TargetManager.TargetManager.instance().primaryPageTarget();
    if (!target) {
      return "";
    }
    const mainFrame = target.model(SDK.ResourceTreeModel.ResourceTreeModel)?.mainFrame;
    const url = mainFrame?.unreachableUrl() || mainFrame?.url || target.inspectedURL();
    return url ? Common.ParsedURL.ParsedURL.extractOrigin(url) : "";
  }
  #findChildToAutoSelect() {
    if (!this.#isOriginStorageCategory()) {
      return null;
    }
    const selectableChildren = this.children().filter((child) => child.selectable && !child.isExpandable());
    if (selectableChildren.length === 0) {
      return null;
    }
    const mainPageOrigin = this.#getMainPageOrigin();
    if (mainPageOrigin) {
      const matchingChild = selectableChildren.find((child) => child.titleAsText() === mainPageOrigin);
      if (matchingChild) {
        return matchingChild;
      }
    }
    return selectableChildren.length === 1 ? selectableChildren[0] : null;
  }
  #updateCategoryView() {
    const headline = this.childCount() === 0 ? this.emptyCategoryHeadline : this.categoryName;
    this.resourcesPanel.showCategoryView(this.categoryName, headline, this.categoryDescription, this.categoryLink);
  }
  appendChild(child, comparator) {
    super.appendChild(child, comparator);
    if (this.selected && this.childCount() === 1) {
      this.#updateCategoryView();
    }
  }
  removeChild(child) {
    super.removeChild(child);
    if (this.selected && this.childCount() === 0) {
      this.#updateCategoryView();
    }
  }
  onattach() {
    super.onattach();
    if (this.expandedSetting.get()) {
      this.expand();
    }
    if (this.createGenericStorageAiContext()) {
      this.createAiButton(() => this.createGenericStorageAiContext());
    }
  }
  onexpand() {
    this.expandedSetting.set(true);
  }
  oncollapse() {
    this.expandedSetting.set(false);
  }
};

// ../../front_end/panels/application/AppManifestView.ts
var AppManifestView_exports = {};
__export(AppManifestView_exports, {
  AppManifestView: () => AppManifestView,
  DEFAULT_VIEW: () => DEFAULT_VIEW,
  Events: () => Events
});
import "../../ui/legacy/components/inline_editor/inline_editor.js";
import "../../ui/components/report_view/report_view.js";
import * as Common2 from "../../core/common/common.js";
import * as Host from "../../core/host/host.js";
import * as i18n from "../../core/i18n/i18n.js";
import * as Platform from "../../core/platform/platform.js";
import * as SDK2 from "../../core/sdk/sdk.js";
import * as Buttons from "../../ui/components/buttons/buttons.js";
import * as Components from "../../ui/legacy/components/utils/utils.js";
import * as UI2 from "../../ui/legacy/legacy.js";
import { Directives, html as html2, i18nTemplate, nothing, render as render2 } from "../../ui/lit/lit.js";
import * as VisualLogging from "../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/application/appManifestView.css.js
var appManifestView_css_default = `/*
 * Copyright 2016 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

:host {
  overflow: auto;
}

.inline-icon {
  width: var(--sys-size-8);
  height: var(--sys-size-8);
  margin-inline: var(--sys-size-3);

  &[name="check-circle"] {
    color: var(--icon-checkmark-green);
  }
}

.multiline-value {
  padding-top: var(--sys-size-5);
  white-space: normal;
}

select {
  margin: var(--sys-size-3);
}

.inline-button {
  vertical-align: sub;
}

devtools-report .report-row {
  margin: var(--sys-size-3) 0 var(--sys-size-3) var(--sys-size-9);
  grid-column: 1 / 3;

  > devtools-checkbox:first-child {
    margin-left: calc(var(--sys-size-4) * -1);
  }

  > devtools-icon:first-child {
    /* We have inline icons that would otherwise be mis-aligned */
    margin-inline-start: 0;
  }
}

devtools-report .report-section {
  display: grid;
  grid-column: 1 / 3;
  grid-template-columns: subgrid;
  padding-bottom: var(--sys-size-5);
  border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
  margin-bottom: var(--sys-size-5);
}

.image-wrapper,
.image-wrapper img {
  max-width: var(--sys-size-25);
  max-height: var(--sys-size-25);
  display: block;
  object-fit: contain;
}

.image-wrapper {
  display: inline-block;
  height: fit-content;
  margin-right: var(--sys-size-5);
}

.show-mask img {
  /* The safe zone is a centrally positioned circle, with radius 2/5
  * (40%) of the minimum of the icon's width and height.
  * https://w3c.github.io/manifest/#icon-masks */
  clip-path: circle(40% at 50% 50%);
}

.show-mask .image-wrapper {
  background: var(--image-file-checker);
}

/*# sourceURL=${import.meta.resolve("./appManifestView.css")} */`;

// ../../front_end/panels/application/AppManifestView.ts
import * as ApplicationComponents from "./components/components.js";
var { styleMap, classMap, ref } = Directives;
var { linkifyURL } = Components.Linkifier.Linkifier;
var { widget } = UI2.Widget;
var UIStrings = {
  /**
   * @description Header text in an empty state view when no manifest is detected in the manifest view of the Application panel.
   */
  noManifestDetected: "No manifest detected",
  /**
   * @description Explanatory text in an empty state view describing what a manifest is in the manifest view of the Application panel.
   */
  manifestDescription: "A manifest defines how your app appears on phone\u2019s home screens and what the app looks like on launch",
  /**
   * @description Header title for the manifest report in the Application panel.
   */
  appManifest: "Manifest",
  /**
   * @description Section header for errors and warnings in the manifest view of the Application panel.
   */
  errorsAndWarnings: "Errors and warnings",
  /**
   * @description Section header for installability in the manifest view of the Application panel.
   */
  installability: "Installability",
  /**
   * @description Section header for identity in the manifest view of the Application panel.
   */
  identity: "Identity",
  /**
   * @description Section header for presentation in the manifest view of the Application panel.
   */
  presentation: "Presentation",
  /**
   * @description Section header for protocol handlers in the manifest view of the Application panel.
   */
  protocolHandlers: "Protocol handlers",
  /**
   * @description Section header for icons in the manifest view of the Application panel.
   */
  icons: "Icons",
  /**
   * @description Label for the name property of a web app or shortcut item in the manifest view of the Application panel.
   */
  name: "Name",
  /**
   * @description Label for the short name property of a web app or shortcut item in the manifest view of the Application panel.
   */
  shortName: "Short name",
  /**
   * @description Label for the URL property of a shortcut item in the manifest view of the Application panel.
   */
  url: "URL",
  /**
   * @description Label for the computed app ID in the manifest view of the Application panel.
   */
  computedAppId: "Computed app ID",
  /**
   * @description Label for the Bundle ID of an Isolated Web App in the manifest view of the Application panel.
   */
  bundleId: "Bundle ID",
  /**
   * @description Label for the parent app name of a Sub-App in the manifest view of the Application panel.
   */
  parentAppName: "Parent app name",
  /**
   * @description Tooltip text explaining what the app ID is used for in the manifest view of the Application panel.
   */
  appIdExplainer: "This is used by the browser to know whether the manifest should be updating an existing application, or whether it refers to a new web app that can be installed",
  /**
   * @description Link text to open documentation in the manifest view of the Application panel.
   */
  learnMore: "Learn more",
  /**
   * @description Explanatory note about specifying an id field in the manifest view of the Application panel.
   * @example {/index.html} PH1
   * @example {(button for copying suggested value into clipboard)} PH2
   */
  appIdNote: "Note: `id` isn\u2019t specified in the manifest, `start_url` is used instead. To specify an app ID that matches the current identity, set the `id` field to {PH1} {PH2}.",
  /**
   * @description Tooltip text for a button that copies the suggested app ID to the clipboard in the manifest view of the Application panel.
   */
  copyToClipboard: "Copy suggested ID to clipboard",
  /**
   * @description Screen reader announcement when the suggested app ID is copied to the clipboard in the manifest view of the Application panel.
   * @example {/index.html} PH1
   */
  copiedToClipboard: "Copied suggested ID {PH1} to clipboard",
  /**
   * @description Label for the description property of a web app or shortcut item in the manifest view of the Application panel.
   */
  description: "Description",
  /**
   * @description Label for the start URL property in the manifest view of the Application panel.
   */
  startUrl: "Start URL",
  /**
   * @description Label for the theme color property in the manifest view of the Application panel.
   */
  themeColor: "Theme color",
  /**
   * @description Label for the background color property in the manifest view of the Application panel.
   */
  backgroundColor: "Background color",
  /**
   * @description Label for the orientation property in the manifest view of the Application panel.
   */
  orientation: "Orientation",
  /**
   * @description Label for the display property in the manifest view of the Application panel.
   * The display attribute defines the preferred display mode for the app such fullscreen or
   * standalone.
   * For more details see https://www.w3.org/TR/appmanifest/#display-member.
   */
  display: "Display",
  /**
   * @description Label for the new note URL property in the manifest view of the Application panel.
   */
  newNoteUrl: "New note URL",
  /**
   * @description Warning text indicating that the description may be truncated in the manifest view of the Application panel.
   */
  descriptionMayBeTruncated: "Description may be truncated",
  /**
   * @description Warning text indicating that some shortcuts may not be available depending on the platform in the manifest view of the Application panel.
   */
  shortcutsMayBeNotAvailable: "The maximum number of shortcuts is platform dependent. Some shortcuts may not be available.",
  /**
   * @description Checkbox label to show only the minimum safe area for maskable icons in the manifest view of the Application panel.
   */
  showOnlyTheMinimumSafeAreaFor: "Show only the minimum safe area for maskable icons",
  /**
   * @description Link text pointing to documentation on maskable icons in the manifest view of the Application panel.
   */
  documentationOnMaskableIcons: "documentation on maskable icons",
  /**
   * @description Explanatory text with a link to documentation on maskable icons in the manifest view of the Application panel.
   * @example {documentation on maskable icons} PH1
   */
  needHelpReadOurS: "Need help? Read the {PH1}.",
  /**
   * @description Label for a shortcut item in the manifest view of the Application panel.
   * @example {1} PH1
   */
  shortcutS: "Shortcut #{PH1}",
  /**
   * @description Warning text indicating that a shortcut should include a 96x96 pixel icon in the manifest view of the Application panel.
   * @example {1} PH1
   */
  shortcutSShouldIncludeAXPixel: "Shortcut #{PH1} should include a 96\xD796 pixel icon",
  /**
   * @description Label for a screenshot item in the manifest view of the Application panel.
   * @example {1} PH1
   */
  screenshotS: "Screenshot #{PH1}",
  /**
   * @description Error message explaining that the page isn't loaded in the main frame in the manifest view of the Application panel.
   */
  pageIsNotLoadedInTheMainFrame: "Page isn\u2019t loaded in the main frame",
  /**
   * @description Error message explaining that the page isn't served from a secure origin in the manifest view of the Application panel.
   */
  pageIsNotServedFromASecureOrigin: "Page isn\u2019t served from a secure origin",
  /**
   * @description Error message explaining that the page has no manifest link URL in the manifest view of the Application panel.
   */
  pageHasNoManifestLinkUrl: "Page has no manifest <link> `URL`",
  /**
   * @description Error message explaining that the manifest couldn't be fetched, is empty, or couldn't be parsed in the manifest view of the Application panel.
   */
  manifestCouldNotBeFetchedIsEmpty: "Manifest couldn\u2019t be fetched, is empty, or couldn\u2019t be parsed",
  /**
   * @description Error message explaining that the manifest start_url isn't valid in the manifest view of the Application panel.
   */
  manifestStartUrlIsNotValid: "Manifest '`start_url`' isn\u2019t valid",
  /**
   * @description Error message explaining that the manifest doesn't contain a name or short_name field in the manifest view of the Application panel.
   */
  manifestDoesNotContainANameOr: "Manifest doesn\u2019t contain a '`name`' or '`short_name`' field",
  /**
   * @description Error message explaining that the manifest display property must be one of the supported modes in the manifest view of the Application panel.
   */
  manifestDisplayPropertyMustBeOne: "Manifest '`display`' property must be one of '`standalone`', '`fullscreen`', or '`minimal-ui`'",
  /**
   * @description Error message explaining that the manifest doesn't contain an icon that fits in the manifest view of the Application panel.
   * @example {100} PH1
   */
  manifestDoesNotContainASuitable: "Manifest doesn\u2019t contain an icon that fits\u2014PNG, SVG, or WebP format of at least {PH1}px is required, the '`sizes`' attribute must be set, and the '`purpose`' attribute, if set, must include '`any`'",
  /**
   * @description Warning message discouraging declaring an icon with purpose of 'any maskable' in the manifest view of the Application panel.
   */
  avoidPurposeAnyAndMaskable: "Declaring an icon with '`purpose`' of '`any maskable`' is discouraged. It\u2019s likely to look incorrect on some platforms due to too much or too little padding.",
  /**
   * @description Error message explaining that no supplied icon is at least the required size in the manifest view of the Application panel.
   * @example {100} PH1
   */
  noSuppliedIconIsAtLeastSpxSquare: "No supplied icon is at least {PH1} pixels square in `PNG`, `SVG`, or `WebP` format, with the purpose attribute unset or set to '`any`'",
  /**
   * @description Error message explaining that a required icon couldn't be downloaded from the manifest in the manifest view of the Application panel.
   */
  couldNotDownloadARequiredIcon: "Couldn\u2019t download a required icon from the manifest",
  /**
   * @description Error message explaining that the downloaded icon was empty or corrupted in the manifest view of the Application panel.
   */
  downloadedIconWasEmptyOr: "Downloaded icon was empty or corrupted",
  /**
   * @description Error message explaining that the specified application platform isn't supported on Android in the manifest view of the Application panel.
   */
  theSpecifiedApplicationPlatform: "The specified application platform isn\u2019t supported on Android",
  /**
   * @description Error message explaining that no Play Store ID was provided in the manifest view of the Application panel.
   */
  noPlayStoreIdProvided: "No Play Store ID provided",
  /**
   * @description Error message explaining that the Play Store app URL and Play Store ID don't match in the manifest view of the Application panel.
   */
  thePlayStoreAppUrlAndPlayStoreId: "The Play Store app URL and Play Store ID don\u2019t match",
  /**
   * @description Error message explaining that the app is already installed in the manifest view of the Application panel.
   */
  theAppIsAlreadyInstalled: "The app is already installed",
  /**
   * @description Error message explaining that a URL in the manifest contains a username, password, or port in the manifest view of the Application panel.
   */
  aUrlInTheManifestContainsA: "A URL in the manifest contains a username, password, or port",
  /**
   * @description Error message explaining that the page is loaded in an incognito window in the manifest view of the Application panel.
   */
  pageIsLoadedInAnIncognitoWindow: "Page is loaded in an incognito window",
  /**
   * @description Error message explaining that the page doesn't work offline in the manifest view of the Application panel.
   */
  pageDoesNotWorkOffline: "Page doesn\u2019t work offline",
  /**
   * @description Error message explaining that the service worker couldn't be checked without a start_url field in the manifest view of the Application panel.
   */
  couldNotCheckServiceWorker: "Couldn\u2019t check `service worker` without a '`start_url`' field in the manifest",
  /**
   * @description Error message explaining that the manifest specifies prefer_related_applications as true in the manifest view of the Application panel.
   */
  manifestSpecifies: "Manifest specifies '`prefer_related_applications`: true'",
  /**
   * @description Error message explaining that prefer_related_applications is only supported on Chrome Beta and Stable channels on Android in the manifest view of the Application panel.
   */
  preferrelatedapplicationsIsOnly: "'`prefer_related_applications`' is only supported on `Chrome` Beta and Stable channels on `Android`",
  /**
   * @description Error message explaining that the manifest display_override field must specify a supported display mode in the manifest view of the Application panel.
   */
  manifestContainsDisplayoverride: "Manifest contains '`display_override`' field, and the first supported display mode must be one of '`standalone`', '`fullscreen`', or '`minimal-ui`'",
  /**
   * @description Warning message explaining that the page doesn't work offline and won't be installable in the manifest view of the Application panel.
   * @example {https://developer.chrome.com/blog/improved-pwa-offline-detection} PH1
   */
  pageDoesNotWorkOfflineThePage: "Page doesn\u2019t work offline. Starting in Chrome 93, the installability criteria are changing, and this site won\u2019t be installable. See {PH1} for more information.",
  /**
   * @description Label indicating the source of an image in the manifest view of the Application panel.
   * @example {example.com} PH1
   */
  imageFromS: "Image from {PH1}",
  /**
   * @description Section title for screenshots in the manifest view of the Application panel.
   */
  screenshot: "Screenshot",
  /**
   * @description Label for the form_factor property of a screenshot in the manifest view of the Application panel.
   */
  formFactor: "Form factor",
  /**
   * @description Label for the label property of a screenshot in the manifest view of the Application panel.
   */
  label: "Label",
  /**
   * @description Label for the platform property of a screenshot in the manifest view of the Application panel.
   */
  platform: "Platform",
  /**
   * @description Label for an icon in the manifest view of the Application panel.
   */
  icon: "Icon",
  /**
   * @description Warning message explaining that the src attribute is not set in the manifest view of the Application panel.
   * @example {Screenshot} PH1
   */
  sSrcIsNotSet: "{PH1} '`src`' isn\u2019t set",
  /**
   * @description Warning message explaining that an image URL failed to parse in the manifest view of the Application panel.
   * @example {Screenshot} PH1
   * @example {https://example.com/image.png} PH2
   */
  sUrlSFailedToParse: '{PH1} URL "{PH2}" failed to parse',
  /**
   * @description Warning message explaining that an image resource failed to load in the manifest view of the Application panel.
   * @example {Image} PH1
   * @example {https://example.com/image.png} PH2
   */
  sSFailedToLoad: "{PH1} {PH2} failed to load",
  /**
   * @description Warning message explaining that an image doesn't specify its size in the manifest view of the Application panel.
   * @example {Image} PH1
   * @example {https://example.com/image.png} PH2
   */
  sSDoesNotSpecifyItsSizeInThe: "{PH1} {PH2} doesn\u2019t specify its size in the manifest",
  /**
   * @description Warning message explaining how an image should specify its size in the manifest view of the Application panel.
   * @example {Image} PH1
   * @example {https://example.com/image.png} PH2
   */
  sSShouldSpecifyItsSizeAs: "{PH1} {PH2} should specify its size as `[width]x[height]`",
  /**
   * @description Warning message explaining that square icons are required in the manifest view of the Application panel.
   */
  sSShouldHaveSquareIcon: "Most operating systems require square icons. Include at least one square icon in the array.",
  /**
   * @description Warning message explaining that the actual size of an image doesn't match the specified size in the manifest view of the Application panel.
   * @example {100} PH1
   * @example {100} PH2
   * @example {Image} PH3
   * @example {https://example.com/image.png} PH4
   * @example {200} PH5
   * @example {200} PH6
   */
  actualSizeSspxOfSSDoesNotMatch: "Actual size ({PH1}\xD7{PH2})px of {PH3} {PH4} doesn\u2019t match specified size ({PH5}\xD7{PH6}px)",
  /**
   * @description Warning message explaining that the actual width of an image doesn't match the specified width in the manifest view of the Application panel.
   * @example {100} PH1
   * @example {Image} PH2
   * @example {https://example.com/image.png} PH3
   * @example {200} PH4
   */
  actualWidthSpxOfSSDoesNotMatch: "Actual width ({PH1}px) of {PH2} {PH3} doesn\u2019t match specified width ({PH4}px)",
  /**
   * @description Warning message explaining that the actual height of an image doesn't match the specified height in the manifest view of the Application panel.
   * @example {100} PH1
   * @example {Image} PH2
   * @example {https://example.com/image.png} PH3
   * @example {100} PH4
   */
  actualHeightSpxOfSSDoesNotMatch: "Actual height ({PH1}px) of {PH2} {PH3} doesn\u2019t match specified height ({PH4}px)",
  /**
   * @description Warning message explaining the minimum size requirement for an image in the manifest view of the Application panel.
   * @example {Image} PH1
   * @example {https://example.com/image.png} PH2
   */
  sSSizeShouldBeAtLeast320: "{PH1} {PH2} size should be at least 320\xD7320",
  /**
   * @description Warning message explaining the maximum size requirement for an image in the manifest view of the Application panel.
   * @example {Image} PH1
   * @example {https://example.com/image.png} PH2
   */
  sSSizeShouldBeAtMost3840: "{PH1} {PH2} size should be at most 3840\xD73840",
  /**
   * @description Warning message explaining the width-to-height ratio requirement for an image in the manifest view of the Application panel.
   * @example {Image} PH1
   * @example {https://example.com/image.png} PH2
   */
  sSWidthDoesNotComplyWithRatioRequirement: "{PH1} {PH2} width can\u2019t be more than 2.3 times as long as the height",
  /**
   * @description Warning message explaining the height-to-width ratio requirement for an image in the manifest view of the Application panel.
   * @example {Image} PH1
   * @example {https://example.com/image.png} PH2
   */
  sSHeightDoesNotComplyWithRatioRequirement: "{PH1} {PH2} height can\u2019t be more than 2.3 times as long as the width",
  /**
   * @description Error message explaining that a screenshot should specify a pixel size in the manifest view of the Application panel.
   * @example {https://example.com/image.png} url
   */
  screenshotPixelSize: "Screenshot {url} should specify a pixel size `[width]x[height]` instead of `any` as first size",
  /**
   * @description Warning message explaining that a screenshot with form_factor set to wide is needed for richer PWA install UI on desktop in the manifest view of the Application panel.
   */
  noScreenshotsForRicherPWAInstallOnDesktop: "Richer PWA install UI won\u2019t be available on desktop. Add at least one screenshot with the `form_factor` set to `wide`.",
  /**
   * @description Warning message explaining that a screenshot for mobile is needed for richer PWA install UI on mobile in the manifest view of the Application panel.
   */
  noScreenshotsForRicherPWAInstallOnMobile: "Richer PWA install UI won\u2019t be available on mobile. Add at least one screenshot for which `form_factor` isn\u2019t set or set to a value other than `wide`.",
  /**
   * @description Warning text indicating that no more than 8 screenshots will be displayed on desktop in the manifest view of the Application panel.
   */
  tooManyScreenshotsForDesktop: "No more than 8 screenshots will be displayed on desktop. The rest will be ignored.",
  /**
   * @description Warning text indicating that no more than 5 screenshots will be displayed on mobile in the manifest view of the Application panel.
   */
  tooManyScreenshotsForMobile: "No more than 5 screenshots will be displayed on mobile. The rest will be ignored.",
  /**
   * @description Warning text indicating that all screenshots with the same form_factor must have the same aspect ratio in the manifest view of the Application panel.
   */
  screenshotsMustHaveSameAspectRatio: "All screenshots with the same `form_factor` must have the same aspect ratio as the first screenshot with that `form_factor`. Some screenshots will be ignored.",
  /**
   * @description Message explaining that the window-controls-overlay value was found in the manifest in the manifest view of the Application panel.
   * @example {window-controls-overlay} PH1
   * @example {https://developer.mozilla.org/en-US/docs/Web/Manifest/display_override} PH2
   * @example {https://developer.mozilla.org/en-US/docs/Web/Manifest} PH3
   */
  wcoFound: "Chrome found the {PH1} value for the {PH2} field in the {PH3}",
  /**
   * @description Message explaining how to use the Window Controls Overlay API in the manifest view of the Application panel.
   * @example {https://developer.mozilla.org/en-US/docs/Web/Manifest/display_override} PH1
   */
  wcoNotFound: "Define {PH1} in the manifest to use the `Window Controls Overlay` API and customize your app\u2019s title bar",
  /**
   * @description Link text for documentation on customizing the Window Controls Overlay title bar in the manifest view of the Application panel.
   */
  customizePwaTitleBar: "Customize the `Window Controls Overlay` of your PWA\u2019s title bar",
  /**
   * @description Explanatory text with a link to documentation on the Window Controls Overlay in the manifest view of the Application panel.
   * @example {Customize the Window Controls Overlay of your PWA's title bar} PH1
   */
  wcoNeedHelpReadMore: "Need help? Read {PH1}.",
  /**
   * @description Checkbox label and tooltip for toggling Window Controls Overlay emulation in the manifest view of the Application panel.
   */
  selectWindowControlsOverlayEmulationOs: "Emulate `Window Controls Overlay`",
  /**
   * @description Screen reader announcement when scrolling to a subsection in the manifest view of the Application panel.
   * @example {Identity} PH1
   */
  onInvokeAlert: "Scrolled to {PH1}"
};
var str_ = i18n.i18n.registerUIStrings("panels/application/AppManifestView.ts", UIStrings);
var i18nString = i18n.i18n.getLocalizedString.bind(void 0, str_);
function validObjectEntries(items) {
  if (!Array.isArray(items)) {
    return [];
  }
  return items.filter((item4) => Boolean(item4) && typeof item4 === "object" && !Array.isArray(item4));
}
function renderSectionHeader(text, output) {
  return html2`
    <devtools-report-section-header
        ${ref((e) => {
    if (output && e instanceof HTMLElement) {
      output.scrollToSection.set(text, () => {
        e.scrollIntoView();
      });
    }
  })}>
      ${text}
    </devtools-report-section-header>`;
}
function renderErrors(warnings, manifestErrors, imageErrors, output) {
  return html2`
    ${renderSectionHeader(i18nString(UIStrings.errorsAndWarnings), output)}
    <div class="report-section" jslog=${VisualLogging.section("errors-and-warnings")}>
      ${manifestErrors?.map((error) => html2`<div class="report-row">
          <devtools-icon
          name=${error.critical ? "cross-circle-filled" : "warning-filled"}
          style=${styleMap({ color: error.critical ? "var(--icon-error)" : "var(--icon-warning)" })}>
        </devtools-icon>
        ${error.message}</div>
      `)}
      ${warnings?.map((warning) => html2`<div class="report-row">${warning}</div>`)}
      ${imageErrors?.map((error) => html2`<div class="report-row">${error}</div>`)}
    </div>`;
}
function renderIdentity(identityData, onCopy, output) {
  const { name, shortName, description, appId, recommendedId, bundleId, parentAppName, hasId } = identityData;
  return html2`${renderSectionHeader(i18nString(UIStrings.identity), output)}
  <div class="report-section" jslog=${VisualLogging.section("identity")}>
    <devtools-report-key>${i18nString(UIStrings.name)}</devtools-report-key>
    <devtools-report-value>${name}</devtools-report-value>
    <devtools-report-key>${i18nString(UIStrings.shortName)}</devtools-report-key>
    <devtools-report-value>${shortName}</devtools-report-value>
    <devtools-report-key>${i18nString(UIStrings.description)}</devtools-report-key>
    <devtools-report-value>${description}</devtools-report-value>
    ${appId && recommendedId ? html2`
      <devtools-report-key aria-label="App Id">${i18nString(UIStrings.computedAppId)}</devtools-report-key>
      <devtools-report-value jslog=${VisualLogging.section("identity")}>
        ${appId}
        <devtools-icon class="inline-icon" name="help" title=${i18nString(UIStrings.appIdExplainer)}
            jslog=${VisualLogging.action("help").track({ hover: true })}>
        </devtools-icon>
        <devtools-link href="https://developer.chrome.com/blog/pwa-manifest-id/"
                      jslogcontext="learn-more"
                      ${ref(setFocusOnSection(i18nString(UIStrings.identity), output))}>
          ${i18nString(UIStrings.learnMore)}
        </devtools-link>
        ${!hasId ? html2`
          <div class="multiline-value">
            ${i18nTemplate(str_, UIStrings.appIdNote, {
    PH1: html2`<code>${recommendedId}</code>`,
    PH2: html2`<devtools-button class="inline-button" @click=${onCopy}
                          .iconName=${"copy"}
                          .variant=${Buttons.Button.Variant.ICON}
                          .size=${Buttons.Button.Size.SMALL}
                          .jslogContext=${"manifest.copy-id"}
                          .title=${i18nString(UIStrings.copyToClipboard)}>
                        </devtools-button>`
  })}
        </div>` : nothing}
      </devtools-report-value>` : nothing}
    ${bundleId ? html2`
      <devtools-report-key>${i18nString(UIStrings.bundleId)}</devtools-report-key>
      <devtools-report-value>${bundleId}</devtools-report-value>
    ` : nothing}
    ${parentAppName ? html2`
      <devtools-report-key>${i18nString(UIStrings.parentAppName)}</devtools-report-key>
      <devtools-report-value>${parentAppName}</devtools-report-value>
    ` : nothing}
    </div>`;
}
function renderPresentation(presentationData, output) {
  const {
    startUrl,
    completeStartUrl,
    themeColor,
    backgroundColor,
    orientation,
    display,
    newNoteUrl,
    hasNewNoteUrl,
    completeNewNoteUrl
  } = presentationData;
  return html2`${renderSectionHeader(i18nString(UIStrings.presentation), output)}
    <div class="report-section" jslog=${VisualLogging.section("presentation")}>
      <devtools-report-key>${i18nString(UIStrings.startUrl)}</devtools-report-key>
      <devtools-report-value>
      ${completeStartUrl ? (() => {
    const link2 = linkifyURL(completeStartUrl, { text: startUrl, tabStop: true, jslogContext: "start-url" });
    output.focusOnSection.set(i18nString(UIStrings.presentation), () => link2.focus());
    return link2;
  })() : nothing}
      </devtools-report-value>
      <devtools-report-key>${i18nString(UIStrings.themeColor)}</devtools-report-key>
      <devtools-report-value>${themeColor ? html2`<devtools-color-swatch .color=${themeColor}></devtools-color-swatch>` : nothing}
      </devtools-report-value>
      <devtools-report-key>${i18nString(UIStrings.backgroundColor)}</devtools-report-key>
      <devtools-report-value>${backgroundColor ? html2`<devtools-color-swatch .color=${backgroundColor}></devtools-color-swatch>` : nothing}
      </devtools-report-value>
      <devtools-report-key>${i18nString(UIStrings.orientation)}</devtools-report-key>
      <devtools-report-value>${orientation}</devtools-report-value>
      <devtools-report-key>${i18nString(UIStrings.display)}</devtools-report-key>
      <devtools-report-value>${display}</devtools-report-value>
      ${completeNewNoteUrl ? html2`
        <devtools-report-key>${i18nString(UIStrings.newNoteUrl)}</devtools-report-key>
        <devtools-report-value>${hasNewNoteUrl ? linkifyURL(completeNewNoteUrl, { text: newNoteUrl, tabStop: true }) : nothing}
        </devtools-report-value>
      ` : nothing}
    </div>
  `;
}
function renderProtocolHandlers(data, output) {
  return html2`${renderSectionHeader(i18nString(UIStrings.protocolHandlers), output)}
    <div class="report-row">
      <devtools-widget ${widget(
    ApplicationComponents.ProtocolHandlersView.ProtocolHandlersView,
    { protocolHandlers: data.protocolHandlers, manifestLink: data.manifestLink }
  )}
        ${ref(setFocusOnSection(i18nString(UIStrings.protocolHandlers), output))}>
      </devtools-widget>
    </div>
    <devtools-report-divider></devtools-report-divider>`;
}
function renderImage(imageSrc, imageUrl, naturalWidth) {
  return html2`
    <div class="image-wrapper">
      <img src=${imageSrc} alt=${i18nString(UIStrings.imageFromS, { PH1: imageUrl })}
          width=${naturalWidth}>
    </div>`;
}
function setFocusOnSection(section9, output) {
  return (e) => {
    if (e instanceof HTMLElement) {
      output.focusOnSection.set(section9, () => e.focus());
    }
  };
}
function renderIcons(data, maskedIcons, onToggleIconMasked, output) {
  return html2`${renderSectionHeader(i18nString(UIStrings.icons), output)}
    <div class="report-section" jslog=${VisualLogging.section("icons")}>
      <div class="report-row">
        <devtools-checkbox class="mask-checkbox"
            jslog=${VisualLogging.toggle("show-minimal-safe-area-for-maskable-icons").track({ change: true })}
            @click=${(event) => onToggleIconMasked(event.target.checked)}
            ${ref(setFocusOnSection(i18nString(UIStrings.icons), output))}>
          ${i18nString(UIStrings.showOnlyTheMinimumSafeAreaFor)}
        </devtools-checkbox>
      </div>
      <div class="report-row">
        ${i18nTemplate(str_, UIStrings.needHelpReadOurS, {
    PH1: html2`
            <devtools-link href="https://web.dev/maskable-icon/" jslogcontext="learn-more">
              ${i18nString(UIStrings.documentationOnMaskableIcons)}
            </devtools-link>`
  })}
      </div>
      ${Array.from(data.icons).map(([title, images]) => {
    return html2`
        <devtools-report-key>${title}</devtools-report-key>
        <devtools-report-value class=${classMap({ "show-mask": Boolean(maskedIcons) })}>
          ${images.filter((icon) => "imageSrc" in icon).map((icon) => renderImage(icon.imageSrc, icon.imageUrl, icon.naturalWidth))}
        </devtools-report-value>
      `;
  })}
    </div>`;
}
function renderShortcuts(data) {
  return html2`${data.shortcuts.map((shortcut, index) => html2`
    ${renderSectionHeader(i18nString(UIStrings.shortcutS, { PH1: index + 1 }))}
    <div class="report-section" jslog=${VisualLogging.section("shortcuts")}>
      <devtools-report-key>${i18nString(UIStrings.name)}</devtools-report-key>
      <devtools-report-value>${shortcut.name}</devtools-report-value>
      ${shortcut.shortName ? html2`
        <devtools-report-key>${i18nString(UIStrings.shortName)}</devtools-report-key>
        <devtools-report-value>${shortcut.shortName}</devtools-report-value>
      ` : nothing}
      ${shortcut.description ? html2`
        <devtools-report-key>${i18nString(UIStrings.description)}</devtools-report-key>
        <devtools-report-value>${shortcut.description}</devtools-report-value>
      ` : nothing}
      <devtools-report-key>${i18nString(UIStrings.url)}</devtools-report-key>
      <devtools-report-value>
        ${linkifyURL(shortcut.shortcutUrl, { text: shortcut.url, tabStop: true, jslogContext: "shortcut" })}
      </devtools-report-value>
      ${Array.from(shortcut.icons).map(([title, images]) => html2`
        <devtools-report-key>${title}</devtools-report-key>
        <devtools-report-value>
          ${images.filter((icon) => "imageSrc" in icon).map((icon) => renderImage(icon.imageSrc, icon.imageUrl, icon.naturalWidth))}
        </devtools-report-value>
      `)}
    </div>`)}`;
}
function renderScreenshots(data) {
  return html2`${data.screenshots.map(({ screenshot, processedImage }, index) => html2`
    ${renderSectionHeader(i18nString(UIStrings.screenshotS, { PH1: index + 1 }))}
    <div class="report-section" jslog=${VisualLogging.section("screenshots")}>
      ${screenshot.form_factor ? html2`<devtools-report-key>${i18nString(UIStrings.formFactor)}</devtools-report-key>
          <devtools-report-value>${screenshot.form_factor}</devtools-report-value>` : nothing}
      ${screenshot.label ? html2`<devtools-report-key>${i18nString(UIStrings.label)}</devtools-report-key>
          <devtools-report-value>${screenshot.label}</devtools-report-value>` : nothing}
      ${screenshot.platform ? html2`<devtools-report-key>${i18nString(UIStrings.platform)}</devtools-report-key>
          <devtools-report-value>${screenshot.platform}</devtools-report-value>` : nothing}
      ${"imageSrc" in processedImage ? html2`
        <devtools-report-key>${processedImage.title}</devtools-report-key>
        <devtools-report-value>
          ${renderImage(processedImage.imageSrc, processedImage.imageUrl, processedImage.naturalWidth)}
        </devtools-report-value>` : nothing}
    </div>
  `)}`;
}
function renderInstallability(installabilityErrors) {
  return html2`${renderSectionHeader(i18nString(UIStrings.installability))}
    ${getInstallabilityErrorMessages(installabilityErrors).map((content) => html2`
      <div class="report-row">
        ${content}
      </div>
    `)}`;
}
function renderWindowControlsSection(data, selectedPlatform, onSelectOs, onToggleWcoToolbar, output) {
  return html2`
    ${renderSectionHeader(i18n.i18n.lockedString("Window Controls Overlay"), output)}
    <div class="report-section" jslog=${VisualLogging.section("window-controls-overlay")}>
      ${data?.hasWco && output ? html2`
        <div class="report-row">
          <devtools-icon class="inline-icon" name="check-circle"></devtools-icon>
          ${i18nTemplate(str_, UIStrings.wcoFound, {
    PH1: html2`<code class="wco">window-controls-overlay</code>`,
    PH2: html2`<code>
              <devtools-link
                href="https://developer.mozilla.org/en-US/docs/Web/Manifest/display_override"
                jslogcontext="display-override"
                ${ref(setFocusOnSection(i18n.i18n.lockedString("Window Controls Overlay"), output))}>
                display-override
              </devtools-link>
            </code>`,
    PH3: html2`${Components.Linkifier.Linkifier.linkifyURL(data.url)}`
  })}
        </div>
        ${selectedPlatform && onSelectOs && onToggleWcoToolbar ? renderWindowControls(selectedPlatform, onSelectOs, onToggleWcoToolbar) : nothing}` : html2`
          <div class="report-row">
            <devtools-icon class="inline-icon" name="info"></devtools-icon>
            ${i18nTemplate(str_, UIStrings.wcoNotFound, { PH1: html2`<code>
                <devtools-link
                    href="https://developer.mozilla.org/en-US/docs/Web/Manifest/display_override"
                    jslogcontext="display-override"
                    ${ref(setFocusOnSection(i18n.i18n.lockedString("Window Controls Overlay"), output))}>
                  display-override
                </devtools-link>
              </code>` })}
          </div>`}
        <div class="report-row">
          ${i18nTemplate(str_, UIStrings.wcoNeedHelpReadMore, { PH1: html2`<devtools-link
              href="https://learn.microsoft.com/en-us/microsoft-edge/progressive-web-apps-chromium/how-to/window-controls-overlay"
              jslogcontext="customize-pwa-tittle-bar">
            ${i18nString(UIStrings.customizePwaTitleBar)}
          </devtools-link>` })}
        </div>
    </div>`;
}
function getInstallabilityErrorMessages(installabilityErrors) {
  const errorMessages = [];
  for (const installabilityError of installabilityErrors) {
    let errorMessage;
    switch (installabilityError.errorId) {
      case "not-in-main-frame":
        errorMessage = i18nString(UIStrings.pageIsNotLoadedInTheMainFrame);
        break;
      case "not-from-secure-origin":
        errorMessage = i18nString(UIStrings.pageIsNotServedFromASecureOrigin);
        break;
      case "no-manifest":
        errorMessage = i18nString(UIStrings.pageHasNoManifestLinkUrl);
        break;
      case "manifest-empty":
        errorMessage = i18nString(UIStrings.manifestCouldNotBeFetchedIsEmpty);
        break;
      case "start-url-not-valid":
        errorMessage = i18nString(UIStrings.manifestStartUrlIsNotValid);
        break;
      case "manifest-missing-name-or-short-name":
        errorMessage = i18nString(UIStrings.manifestDoesNotContainANameOr);
        break;
      case "manifest-display-not-supported":
        errorMessage = i18nString(UIStrings.manifestDisplayPropertyMustBeOne);
        break;
      case "manifest-missing-suitable-icon":
        if (installabilityError.errorArguments.length !== 1 || installabilityError.errorArguments[0].name !== "minimum-icon-size-in-pixels") {
          console.error("Installability error does not have the correct errorArguments");
          break;
        }
        errorMessage = i18nString(UIStrings.manifestDoesNotContainASuitable, { PH1: installabilityError.errorArguments[0].value });
        break;
      case "no-acceptable-icon":
        if (installabilityError.errorArguments.length !== 1 || installabilityError.errorArguments[0].name !== "minimum-icon-size-in-pixels") {
          console.error("Installability error does not have the correct errorArguments");
          break;
        }
        errorMessage = i18nString(UIStrings.noSuppliedIconIsAtLeastSpxSquare, { PH1: installabilityError.errorArguments[0].value });
        break;
      case "cannot-download-icon":
        errorMessage = i18nString(UIStrings.couldNotDownloadARequiredIcon);
        break;
      case "no-icon-available":
        errorMessage = i18nString(UIStrings.downloadedIconWasEmptyOr);
        break;
      case "platform-not-supported-on-android":
        errorMessage = i18nString(UIStrings.theSpecifiedApplicationPlatform);
        break;
      case "no-id-specified":
        errorMessage = i18nString(UIStrings.noPlayStoreIdProvided);
        break;
      case "ids-do-not-match":
        errorMessage = i18nString(UIStrings.thePlayStoreAppUrlAndPlayStoreId);
        break;
      case "already-installed":
        errorMessage = i18nString(UIStrings.theAppIsAlreadyInstalled);
        break;
      case "url-not-supported-for-webapk":
        errorMessage = i18nString(UIStrings.aUrlInTheManifestContainsA);
        break;
      case "in-incognito":
        errorMessage = i18nString(UIStrings.pageIsLoadedInAnIncognitoWindow);
        break;
      case "not-offline-capable":
        errorMessage = i18nString(UIStrings.pageDoesNotWorkOffline);
        break;
      case "no-url-for-service-worker":
        errorMessage = i18nString(UIStrings.couldNotCheckServiceWorker);
        break;
      case "prefer-related-applications":
        errorMessage = i18nString(UIStrings.manifestSpecifies);
        break;
      case "prefer-related-applications-only-beta-stable":
        errorMessage = i18nString(UIStrings.preferrelatedapplicationsIsOnly);
        break;
      case "manifest-display-override-not-supported":
        errorMessage = i18nString(UIStrings.manifestContainsDisplayoverride);
        break;
      case "warn-not-offline-capable":
        errorMessage = i18nString(
          UIStrings.pageDoesNotWorkOfflineThePage,
          { PH1: "https://developer.chrome.com/blog/improved-pwa-offline-detection/" }
        );
        break;
      default:
        console.error(`Installability error id '${installabilityError.errorId}' is not recognized`);
        break;
    }
    if (errorMessage) {
      errorMessages.push(errorMessage);
    }
  }
  return errorMessages;
}
function renderWindowControls(selectedPlatform, onSelectOs, onToggleWcoToolbar) {
  return html2`<div class="report-row">
      <devtools-checkbox @click=${(event) => onToggleWcoToolbar(event.target.checked)}
          title=${i18nString(UIStrings.selectWindowControlsOverlayEmulationOs)}>
        ${i18nString(UIStrings.selectWindowControlsOverlayEmulationOs)}
      </devtools-checkbox>
      <select value=${selectedPlatform}
              @change=${(event) => {
    const target = event.target;
    const selectedOS = target.options[target.selectedIndex].value;
    void onSelectOs(selectedOS);
  }}
             .selectedIndex=${0}>
        <option value=${SDK2.OverlayModel.EmulatedOSType.WINDOWS}
                jslog=${VisualLogging.item("windows").track({ click: true })}>
          Windows
        </option>
        <option value=${SDK2.OverlayModel.EmulatedOSType.MAC}
                jslog=${VisualLogging.item("macos").track({ click: true })}>
          macOS
        </option>
        <option value=${SDK2.OverlayModel.EmulatedOSType.LINUX}
                jslog=${VisualLogging.item("linux").track({ click: true })}>
          Linux
        </option>
      </select>
    </div>`;
}
var DEFAULT_VIEW = (input, output, target) => {
  const {
    isEmpty,
    identityData,
    presentationData,
    protocolHandlersData,
    iconsData,
    shortcutsData,
    screenshotsData,
    installabilityErrors,
    warnings,
    errors,
    imageErrors,
    maskedIcons,
    windowControlsData,
    selectedPlatform,
    onSelectOs,
    onToggleWcoToolbar,
    onToggleIconMasked,
    onCopyId,
    url
  } = input;
  render2(html2`
    <style>${appManifestView_css_default}</style>
    <style>${UI2.inspectorCommonStyles}</style>
    ${isEmpty ? widget(UI2.EmptyWidget.EmptyWidget, {
    header: i18nString(UIStrings.noManifestDetected),
    text: i18nString(UIStrings.manifestDescription),
    link: "https://web.dev/add-manifest/"
  }) : html2`
    <devtools-report .data=${{ reportTitle: i18nString(UIStrings.appManifest), reportUrl: url }}>
      ${renderErrors(warnings, errors, imageErrors, output)}
      ${installabilityErrors?.length ? renderInstallability(installabilityErrors) : nothing}
      ${identityData && onCopyId ? renderIdentity(identityData, onCopyId, output) : nothing}
      ${presentationData ? renderPresentation(presentationData, output) : nothing}
      ${protocolHandlersData ? renderProtocolHandlers(protocolHandlersData, output) : nothing}
      ${iconsData && onToggleIconMasked ? renderIcons(iconsData, Boolean(maskedIcons), onToggleIconMasked, output) : nothing}
      ${windowControlsData && output ? renderWindowControlsSection(
    windowControlsData,
    selectedPlatform,
    onSelectOs,
    onToggleWcoToolbar,
    output
  ) : nothing}
      ${shortcutsData ? renderShortcuts(shortcutsData) : nothing}
      ${screenshotsData ? renderScreenshots(screenshotsData) : nothing}
    </devtools-report>`}`, target, { container: { attributes: { jslog: `${VisualLogging.pane("manifest")}` } } });
};
var AppManifestViewBase = Common2.ObjectWrapper.eventMixin(
  UI2.Widget.VBox
);
var AppManifestView = class extends AppManifestViewBase {
  #registeredListeners;
  #target;
  #resourceTreeModel;
  #serviceWorkerManager;
  #overlayModel;
  #manifestUrl;
  #manifestData;
  #manifestErrors;
  #installabilityErrors;
  #appIdResponse;
  #wcoToolbarEnabled = false;
  #maskedIcons = false;
  #view;
  #output = { scrollToSection: /* @__PURE__ */ new Map(), focusOnSection: /* @__PURE__ */ new Map() };
  constructor(view = DEFAULT_VIEW) {
    super({
      useShadowDom: true
    });
    this.#view = view;
    SDK2.TargetManager.TargetManager.instance().observeTargets(this);
    this.#registeredListeners = [];
    this.#manifestUrl = Platform.DevToolsPath.EmptyUrlString;
    this.#manifestData = null;
    this.#manifestErrors = [];
    this.#installabilityErrors = [];
    this.#appIdResponse = null;
  }
  scrollToSection(sectionTitle) {
    const handler = this.#output.scrollToSection.get(sectionTitle);
    if (!handler) {
      return;
    }
    handler();
    UI2.ARIAUtils.LiveAnnouncer.alert(i18nString(UIStrings.onInvokeAlert, { PH1: sectionTitle }));
  }
  focusOnSection(sectionTitle) {
    const handler = this.#output.focusOnSection.get(sectionTitle);
    if (!handler) {
      return false;
    }
    handler();
    return true;
  }
  getStaticSections() {
    return [
      { title: i18nString(UIStrings.identity), jslogContext: "identity" },
      { title: i18nString(UIStrings.presentation), jslogContext: "presentation" },
      { title: i18nString(UIStrings.protocolHandlers), jslogContext: "protocol-handlers" },
      { title: i18nString(UIStrings.icons), jslogContext: "icons" },
      { title: i18n.i18n.lockedString("Window Controls Overlay"), jslogContext: "window-controls" }
    ];
  }
  getManifestElement() {
    return this.contentElement;
  }
  targetAdded(target) {
    if (target !== SDK2.TargetManager.TargetManager.instance().primaryPageTarget()) {
      return;
    }
    this.#target = target;
    this.#resourceTreeModel = target.model(SDK2.ResourceTreeModel.ResourceTreeModel);
    this.#serviceWorkerManager = target.model(SDK2.ServiceWorkerManager.ServiceWorkerManager);
    this.#overlayModel = target.model(SDK2.OverlayModel.OverlayModel);
    if (!this.#resourceTreeModel || !this.#serviceWorkerManager || !this.#overlayModel) {
      return;
    }
    void this.#updateManifest(true);
    this.#registeredListeners = [
      this.#resourceTreeModel.addEventListener(
        SDK2.ResourceTreeModel.Events.DOMContentLoaded,
        () => {
          void this.#updateManifest(true);
        }
      ),
      this.#serviceWorkerManager.addEventListener(
        SDK2.ServiceWorkerManager.Events.REGISTRATION_UPDATED,
        () => {
          void this.#updateManifest(false);
        }
      )
    ];
  }
  targetRemoved(target) {
    if (this.#target !== target) {
      return;
    }
    if (!this.#resourceTreeModel || !this.#serviceWorkerManager || !this.#overlayModel) {
      return;
    }
    this.#resourceTreeModel = void 0;
    this.#serviceWorkerManager = void 0;
    this.#overlayModel = void 0;
    Common2.EventTarget.removeEventListeners(this.#registeredListeners);
  }
  async #updateManifest(immediately) {
    if (!this.#resourceTreeModel) {
      return;
    }
    const [{ url, data, errors }, installabilityErrors, appId] = await Promise.all([
      this.#resourceTreeModel.fetchAppManifest(),
      this.#resourceTreeModel.getInstallabilityErrors(),
      this.#resourceTreeModel.getAppId()
    ]);
    this.#manifestUrl = url;
    this.#manifestData = data;
    this.#manifestErrors = errors;
    this.#installabilityErrors = installabilityErrors;
    this.#appIdResponse = appId;
    if (immediately) {
      await this.performUpdate();
    } else {
      await this.requestUpdate();
    }
  }
  async performUpdate() {
    const url = this.#manifestUrl;
    let data = this.#manifestData;
    const errors = this.#manifestErrors;
    const installabilityErrors = this.#installabilityErrors;
    const appIdResponse = this.#appIdResponse;
    const appId = appIdResponse?.appId || null;
    const recommendedId = appIdResponse?.recommendedId || null;
    const bundleId = appIdResponse?.bundleId || null;
    const parentAppName = appIdResponse?.parentAppName || null;
    if ((!data || data === "{}") && !errors.length) {
      this.#view({ isEmpty: true }, this.#output, this.contentElement);
      this.dispatchEventToListeners("ManifestDetected" /* MANIFEST_DETECTED */, false);
      return;
    }
    this.dispatchEventToListeners("ManifestDetected" /* MANIFEST_DETECTED */, true);
    if (!data) {
      this.#view({ url, errors }, this.#output, this.contentElement);
      return;
    }
    if (data.charCodeAt(0) === 65279) {
      data = data.slice(1);
    }
    const parsedManifest = JSON.parse(data);
    const identityData = this.#processIdentity(parsedManifest, appId, recommendedId, bundleId, parentAppName);
    const presentationData = this.#processPresentation(parsedManifest, url);
    const protocolHandlersData = this.#processProtocolHandlers(parsedManifest, url);
    const iconsData = await this.#processIcons(parsedManifest, url);
    const shortcutsData = await this.#processShortcuts(parsedManifest, url);
    const screenshotsData = await this.#processScreenshots(parsedManifest, url);
    const warnings = [
      ...identityData.warnings,
      ...shortcutsData.warnings,
      ...screenshotsData.warnings
    ];
    const imageErrors = [
      ...iconsData.imageResourceErrors,
      ...shortcutsData.imageResourceErrors,
      ...screenshotsData.imageResourceErrors
    ];
    const windowControlsData = await this.#processWindowControls(parsedManifest, url);
    const selectedPlatform = this.#overlayModel?.getWindowControlsConfig().selectedPlatform;
    const onSelectOs = this.#overlayModel ? (selectedOS) => this.#onSelectOs(selectedOS, windowControlsData.themeColor) : void 0;
    const onToggleWcoToolbar = this.#overlayModel ? (enabled) => this.#onToggleWcoToolbar(enabled) : void 0;
    const onCopyId = recommendedId ? () => {
      UI2.ARIAUtils.LiveAnnouncer.alert(i18nString(UIStrings.copiedToClipboard, { PH1: recommendedId }));
      Host.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(recommendedId);
    } : void 0;
    const onToggleIconMasked = (masked) => {
      this.#maskedIcons = masked;
      this.requestUpdate();
    };
    this.#view(
      {
        maskedIcons: this.#maskedIcons,
        parsedManifest,
        url,
        identityData,
        presentationData,
        protocolHandlersData,
        iconsData,
        shortcutsData,
        screenshotsData,
        installabilityErrors,
        warnings,
        errors,
        imageErrors,
        windowControlsData,
        selectedPlatform,
        onSelectOs,
        onToggleWcoToolbar,
        onCopyId,
        onToggleIconMasked
      },
      this.#output,
      this.contentElement
    );
  }
  #stringProperty(parsedManifest, name) {
    const value = parsedManifest[name];
    if (typeof value !== "string") {
      return "";
    }
    return value;
  }
  async #loadImage(url) {
    const frameId = this.#resourceTreeModel?.mainFrame?.id;
    if (!this.#target) {
      throw new Error("no target");
    }
    if (!frameId) {
      throw new Error("no main frame found");
    }
    let content;
    try {
      const response = await SDK2.PageResourceLoader.PageResourceLoader.instance().loadResource(
        url,
        {
          target: this.#target,
          frameId,
          initiatorUrl: this.#target.inspectedURL()
        },
        /* isBinary=*/
        true
      );
      content = response.content;
    } catch {
      return null;
    }
    const image = new Image();
    const result = new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = reject;
    });
    image.src = "data:application/octet-stream;base64," + await Common2.Base64.encode(content);
    try {
      await result;
      return { naturalWidth: image.naturalWidth, naturalHeight: image.naturalHeight, src: image.src };
    } catch {
    }
    return null;
  }
  parseSizes(sizes, resourceName, imageUrl, imageResourceErrors) {
    const rawSizeArray = typeof sizes === "string" && sizes ? sizes.split(/\s+/) : [];
    const parsedSizes = [];
    for (const size of rawSizeArray) {
      if (size === "any") {
        if (!parsedSizes.find((x) => "any" in x)) {
          parsedSizes.push({ any: "any", formatted: "any" });
        }
        continue;
      }
      const match = size.match(/^(?<width>\d+)[xX](?<height>\d+)$/);
      if (match) {
        const width = parseInt(match.groups?.width || "", 10);
        const height = parseInt(match.groups?.height || "", 10);
        const formatted = `${width}\xD7${height}px`;
        parsedSizes.push({ width, height, formatted });
      } else {
        imageResourceErrors.push(i18nString(UIStrings.sSShouldSpecifyItsSizeAs, { PH1: resourceName, PH2: imageUrl }));
      }
    }
    return parsedSizes;
  }
  checkSizeProblem(size, naturalWidth, naturalHeight, resourceName, imageUrl) {
    if ("any" in size) {
      return { hasSquareSize: naturalWidth === naturalHeight };
    }
    const hasSquareSize = size.width === size.height;
    if (naturalWidth !== size.width && naturalHeight !== size.height) {
      return {
        error: i18nString(UIStrings.actualSizeSspxOfSSDoesNotMatch, {
          PH1: naturalWidth,
          PH2: naturalHeight,
          PH3: resourceName,
          PH4: imageUrl,
          PH5: size.width,
          PH6: size.height
        }),
        hasSquareSize
      };
    }
    if (naturalWidth !== size.width) {
      return {
        error: i18nString(
          UIStrings.actualWidthSpxOfSSDoesNotMatch,
          { PH1: naturalWidth, PH2: resourceName, PH3: imageUrl, PH4: size.width }
        ),
        hasSquareSize
      };
    }
    if (naturalHeight !== size.height) {
      return {
        error: i18nString(
          UIStrings.actualHeightSpxOfSSDoesNotMatch,
          { PH1: naturalHeight, PH2: resourceName, PH3: imageUrl, PH4: size.height }
        ),
        hasSquareSize
      };
    }
    return { hasSquareSize };
  }
  async #processImageResource(baseUrl, imageResource, isScreenshot) {
    const imageResourceErrors = [];
    const resourceName = isScreenshot ? i18nString(UIStrings.screenshot) : i18nString(UIStrings.icon);
    if (!imageResource || typeof imageResource !== "object" || typeof imageResource.src !== "string" || !imageResource.src) {
      imageResourceErrors.push(i18nString(UIStrings.sSrcIsNotSet, { PH1: resourceName }));
      return { imageResourceErrors };
    }
    const imageUrl = Common2.ParsedURL.ParsedURL.completeURL(baseUrl, imageResource["src"]);
    if (!imageUrl) {
      imageResourceErrors.push(
        i18nString(UIStrings.sUrlSFailedToParse, { PH1: resourceName, PH2: imageResource["src"] })
      );
      return { imageResourceErrors, imageUrl: imageResource["src"] };
    }
    const result = await this.#loadImage(imageUrl);
    if (!result) {
      imageResourceErrors.push(i18nString(UIStrings.sSFailedToLoad, { PH1: resourceName, PH2: imageUrl }));
      return { imageResourceErrors, imageUrl };
    }
    const { src, naturalWidth, naturalHeight } = result;
    const sizes = this.parseSizes(imageResource["sizes"], resourceName, imageUrl, imageResourceErrors);
    const title = sizes.map((x) => x.formatted).join(" ") + "\n" + (imageResource["type"] || "");
    let squareSizedIconAvailable = false;
    if (!imageResource.sizes) {
      imageResourceErrors.push(i18nString(UIStrings.sSDoesNotSpecifyItsSizeInThe, { PH1: resourceName, PH2: imageUrl }));
    } else {
      if (isScreenshot && sizes.length > 0 && "any" in sizes[0]) {
        imageResourceErrors.push(i18nString(UIStrings.screenshotPixelSize, { url: imageUrl }));
      }
      for (const size of sizes) {
        const { error, hasSquareSize } = this.checkSizeProblem(size, naturalWidth, naturalHeight, resourceName, imageUrl);
        squareSizedIconAvailable = squareSizedIconAvailable || hasSquareSize;
        if (error) {
          imageResourceErrors.push(error);
        } else if (isScreenshot) {
          const width = "any" in size ? naturalWidth : size.width;
          const height = "any" in size ? naturalHeight : size.height;
          if (width < 320 || height < 320) {
            imageResourceErrors.push(
              i18nString(UIStrings.sSSizeShouldBeAtLeast320, { PH1: resourceName, PH2: imageUrl })
            );
          } else if (width > 3840 || height > 3840) {
            imageResourceErrors.push(
              i18nString(UIStrings.sSSizeShouldBeAtMost3840, { PH1: resourceName, PH2: imageUrl })
            );
          } else if (width > height * 2.3) {
            imageResourceErrors.push(
              i18nString(UIStrings.sSWidthDoesNotComplyWithRatioRequirement, { PH1: resourceName, PH2: imageUrl })
            );
          } else if (height > width * 2.3) {
            imageResourceErrors.push(
              i18nString(UIStrings.sSHeightDoesNotComplyWithRatioRequirement, { PH1: resourceName, PH2: imageUrl })
            );
          }
        }
      }
    }
    const purpose = typeof imageResource["purpose"] === "string" ? imageResource["purpose"].toLowerCase() : "";
    if (purpose.includes("any") && purpose.includes("maskable")) {
      imageResourceErrors.push(i18nString(UIStrings.avoidPurposeAnyAndMaskable));
    }
    return {
      imageResourceErrors,
      squareSizedIconAvailable,
      naturalWidth,
      naturalHeight,
      title,
      imageSrc: src,
      imageUrl
    };
  }
  async #onToggleWcoToolbar(enabled) {
    this.#wcoToolbarEnabled = enabled;
    if (this.#overlayModel) {
      await this.#overlayModel.toggleWindowControlsToolbar(this.#wcoToolbarEnabled);
    }
  }
  async #onSelectOs(selectedOS, themeColor) {
    if (this.#overlayModel) {
      this.#overlayModel.setWindowControlsPlatform(selectedOS);
      this.#overlayModel.setWindowControlsThemeColor(themeColor);
      await this.#overlayModel.toggleWindowControlsToolbar(this.#wcoToolbarEnabled);
    }
  }
  #processIdentity(parsedManifest, appId, recommendedId, bundleId, parentAppName) {
    const description = this.#stringProperty(parsedManifest, "description");
    const warnings = [];
    if (description.length > 300) {
      warnings.push(i18nString(UIStrings.descriptionMayBeTruncated));
    }
    return {
      name: this.#stringProperty(parsedManifest, "name"),
      shortName: this.#stringProperty(parsedManifest, "short_name"),
      description: this.#stringProperty(parsedManifest, "description"),
      appId,
      recommendedId,
      bundleId,
      parentAppName,
      hasId: Boolean(this.#stringProperty(parsedManifest, "id")),
      warnings
    };
  }
  async #processIcons(parsedManifest, url) {
    const icons = validObjectEntries(parsedManifest["icons"]);
    const imageErrors = [];
    const processedIcons = [];
    let squareSizedIconAvailable = false;
    for (const icon of icons) {
      const result = await this.#processImageResource(
        url,
        icon,
        /** isScreenshot= */
        false
      );
      processedIcons.push(result);
      imageErrors.push(...result.imageResourceErrors);
      if (result.squareSizedIconAvailable) {
        squareSizedIconAvailable = true;
      }
    }
    const processedIconsByTitle = Map.groupBy(
      processedIcons.filter((icon) => "title" in icon),
      (img) => img.title
    );
    if (!squareSizedIconAvailable) {
      imageErrors.push(i18nString(UIStrings.sSShouldHaveSquareIcon));
    }
    return { icons: processedIconsByTitle, imageResourceErrors: imageErrors };
  }
  async #processShortcuts(parsedManifest, url) {
    const shortcuts = validObjectEntries(parsedManifest["shortcuts"]);
    const processedShortcuts = [];
    const warnings = [];
    const imageErrors = [];
    if (shortcuts.length > 4) {
      warnings.push(i18nString(UIStrings.shortcutsMayBeNotAvailable));
    }
    let shortcutIndex = 1;
    for (const shortcut of shortcuts) {
      const shortcutRawUrl = typeof shortcut.url === "string" ? shortcut.url : "";
      const shortcutUrl = typeof shortcut.url === "string" ? Common2.ParsedURL.ParsedURL.completeURL(url, shortcut.url) : Platform.DevToolsPath.EmptyUrlString;
      const shortcutIcons = validObjectEntries(shortcut.icons);
      const processedIcons = [];
      let hasShortcutIconLargeEnough = false;
      for (const shortcutIcon of shortcutIcons) {
        const result = await this.#processImageResource(
          url,
          shortcutIcon,
          /** isScreenshot= */
          false
        );
        processedIcons.push(result);
        imageErrors.push(...result.imageResourceErrors);
        if (!hasShortcutIconLargeEnough && typeof shortcutIcon.sizes === "string") {
          const shortcutIconSize = shortcutIcon.sizes.match(/^(\d+)x(\d+)$/);
          if (shortcutIconSize && Number(shortcutIconSize[1]) >= 96 && Number(shortcutIconSize[2]) >= 96) {
            hasShortcutIconLargeEnough = true;
          }
        }
      }
      const iconsByTitle = Map.groupBy(
        processedIcons.filter((icon) => "title" in icon),
        (img) => img.title
      );
      processedShortcuts.push({
        name: shortcut.name,
        shortName: shortcut.short_name,
        description: shortcut.description,
        url: shortcutRawUrl,
        shortcutUrl,
        icons: iconsByTitle
      });
      if (!hasShortcutIconLargeEnough) {
        imageErrors.push(i18nString(UIStrings.shortcutSShouldIncludeAXPixel, { PH1: shortcutIndex }));
      }
      shortcutIndex++;
    }
    return { shortcuts: processedShortcuts, warnings, imageResourceErrors: imageErrors };
  }
  async #processScreenshots(parsedManifest, url) {
    const screenshots = validObjectEntries(parsedManifest["screenshots"]);
    const processedScreenshots = [];
    const warnings = [];
    const imageErrors = [];
    let haveScreenshotsDifferentAspectRatio = false;
    const formFactorScreenshotDimensions = /* @__PURE__ */ new Map();
    for (const screenshot of screenshots) {
      const result = await this.#processImageResource(
        url,
        screenshot,
        /** isScreenshot= */
        true
      );
      processedScreenshots.push({ screenshot, processedImage: result });
      imageErrors.push(...result.imageResourceErrors);
      if (screenshot.form_factor && "naturalWidth" in result) {
        const width = result.naturalWidth;
        const height = result.naturalHeight;
        formFactorScreenshotDimensions.has(screenshot.form_factor) || formFactorScreenshotDimensions.set(screenshot.form_factor, { width, height });
        const formFactorFirstScreenshotDimensions = formFactorScreenshotDimensions.get(screenshot.form_factor);
        if (formFactorFirstScreenshotDimensions) {
          haveScreenshotsDifferentAspectRatio = haveScreenshotsDifferentAspectRatio || width * formFactorFirstScreenshotDimensions.height !== height * formFactorFirstScreenshotDimensions.width;
        }
      }
    }
    if (haveScreenshotsDifferentAspectRatio) {
      warnings.push(i18nString(UIStrings.screenshotsMustHaveSameAspectRatio));
    }
    const screenshotsForDesktop = screenshots.filter((screenshot) => screenshot.form_factor === "wide");
    const screenshotsForMobile = screenshots.filter((screenshot) => screenshot.form_factor !== "wide");
    if (screenshotsForDesktop.length < 1) {
      warnings.push(i18nString(UIStrings.noScreenshotsForRicherPWAInstallOnDesktop));
    }
    if (screenshotsForMobile.length < 1) {
      warnings.push(i18nString(UIStrings.noScreenshotsForRicherPWAInstallOnMobile));
    }
    if (screenshotsForDesktop.length > 8) {
      warnings.push(i18nString(UIStrings.tooManyScreenshotsForDesktop));
    }
    if (screenshotsForMobile.length > 5) {
      warnings.push(i18nString(UIStrings.tooManyScreenshotsForMobile));
    }
    return { screenshots: processedScreenshots, warnings, imageResourceErrors: imageErrors };
  }
  async #processWindowControls(parsedManifest, url) {
    const displayOverride = parsedManifest["display_override"] || [];
    const hasWco = displayOverride.includes("window-controls-overlay");
    const themeColor = this.#stringProperty(parsedManifest, "theme_color");
    let wcoStyleSheetText = false;
    if (this.#overlayModel) {
      wcoStyleSheetText = await this.#overlayModel.hasStyleSheetText(url);
    }
    return {
      hasWco,
      themeColor,
      wcoStyleSheetText,
      url
    };
  }
  #processPresentation(parsedManifest, url) {
    const startURL = this.#stringProperty(parsedManifest, "start_url");
    const completeURL = startURL ? Common2.ParsedURL.ParsedURL.completeURL(url, startURL) : null;
    const themeColorString = this.#stringProperty(parsedManifest, "theme_color");
    const themeColor = themeColorString ? Common2.Color.parse(themeColorString) ?? Common2.Color.parse("white") : null;
    const backgroundColorString = this.#stringProperty(parsedManifest, "background_color");
    const backgroundColor = backgroundColorString ? Common2.Color.parse(backgroundColorString) ?? Common2.Color.parse("white") : null;
    const noteTaking = parsedManifest["note_taking"] || {};
    const newNoteUrl = noteTaking["new_note_url"];
    const hasNewNoteUrl = typeof newNoteUrl === "string";
    const completeNewNoteUrl = hasNewNoteUrl ? Common2.ParsedURL.ParsedURL.completeURL(url, newNoteUrl) : null;
    return {
      startUrl: startURL,
      completeStartUrl: completeURL,
      themeColor,
      backgroundColor,
      orientation: this.#stringProperty(parsedManifest, "orientation"),
      display: this.#stringProperty(parsedManifest, "display"),
      newNoteUrl,
      hasNewNoteUrl,
      completeNewNoteUrl
    };
  }
  #processProtocolHandlers(parsedManifest, url) {
    return {
      protocolHandlers: validObjectEntries(parsedManifest["protocol_handlers"]),
      manifestLink: url
    };
  }
};
var Events = /* @__PURE__ */ ((Events5) => {
  Events5["MANIFEST_DETECTED"] = "ManifestDetected";
  return Events5;
})(Events || {});

// ../../front_end/panels/application/BackForwardCacheTreeElement.ts
import * as i18n3 from "../../core/i18n/i18n.js";
import { createIcon } from "../../ui/kit/kit.js";
import * as UI3 from "../../ui/legacy/legacy.js";
import * as ApplicationComponents2 from "./components/components.js";
var UIStrings2 = {
  /**
   * @description Label for the back/forward cache tree item in the sidebar of the Application panel.
   */
  backForwardCache: "Back/forward cache"
};
var str_2 = i18n3.i18n.registerUIStrings("panels/application/BackForwardCacheTreeElement.ts", UIStrings2);
var i18nString2 = i18n3.i18n.getLocalizedString.bind(void 0, str_2);
var BackForwardCacheTreeElement = class extends ApplicationPanelTreeElement {
  #view;
  constructor(resourcesPanel) {
    super(resourcesPanel, i18nString2(UIStrings2.backForwardCache), false, "bfcache");
    const icon = createIcon("database");
    this.setLeadingIcons([icon]);
  }
  get itemURL() {
    return "bfcache://";
  }
  onselect(selectedByUser) {
    super.onselect(selectedByUser);
    if (!this.#view) {
      this.#view = new ApplicationComponents2.BackForwardCacheView.BackForwardCacheView();
    }
    this.showView(this.#view);
    UI3.UIUserMetrics.UIUserMetrics.instance().panelShown("back-forward-cache");
    return false;
  }
};

// ../../front_end/panels/application/BackgroundServiceModel.ts
var BackgroundServiceModel_exports = {};
__export(BackgroundServiceModel_exports, {
  BackgroundServiceModel: () => BackgroundServiceModel,
  Events: () => Events2
});
import * as Platform2 from "../../core/platform/platform.js";
import * as SDK3 from "../../core/sdk/sdk.js";
var BackgroundServiceModel = class extends SDK3.SDKModel.SDKModel {
  #backgroundServiceAgent;
  #events;
  constructor(target) {
    super(target);
    this.#backgroundServiceAgent = target.backgroundServiceAgent();
    target.registerBackgroundServiceDispatcher(this);
    this.#events = /* @__PURE__ */ new Map();
  }
  enable(service) {
    this.#events.set(service, []);
    void this.#backgroundServiceAgent.invoke_startObserving({ service });
  }
  setRecording(shouldRecord, service) {
    void this.#backgroundServiceAgent.invoke_setRecording({ shouldRecord, service });
  }
  clearEvents(service) {
    this.#events.set(service, []);
    void this.#backgroundServiceAgent.invoke_clearEvents({ service });
  }
  getEvents(service) {
    return this.#events.get(service) || [];
  }
  recordingStateChanged({ isRecording, service }) {
    this.dispatchEventToListeners("RecordingStateChanged" /* RecordingStateChanged */, { isRecording, serviceName: service });
  }
  backgroundServiceEventReceived({ backgroundServiceEvent }) {
    const events = this.#events.get(backgroundServiceEvent.service);
    Platform2.assertNotNullOrUndefined(events);
    events.push(backgroundServiceEvent);
    this.dispatchEventToListeners("BackgroundServiceEventReceived" /* BackgroundServiceEventReceived */, backgroundServiceEvent);
  }
};
SDK3.SDKModel.SDKModel.register(BackgroundServiceModel, { capabilities: SDK3.Target.Capability.BROWSER, autostart: false });
var Events2 = /* @__PURE__ */ ((Events5) => {
  Events5["RecordingStateChanged"] = "RecordingStateChanged";
  Events5["BackgroundServiceEventReceived"] = "BackgroundServiceEventReceived";
  return Events5;
})(Events2 || {});

// ../../front_end/panels/application/BackgroundServiceView.ts
var BackgroundServiceView_exports = {};
__export(BackgroundServiceView_exports, {
  ActionDelegate: () => ActionDelegate,
  BackgroundServiceView: () => BackgroundServiceView,
  DEFAULT_VIEW: () => DEFAULT_VIEW2
});
import "../../ui/legacy/legacy.js";
import "../../ui/legacy/components/data_grid/data_grid.js";
import * as i18n5 from "../../core/i18n/i18n.js";
import * as Platform3 from "../../core/platform/platform.js";
import * as SDK4 from "../../core/sdk/sdk.js";
import * as Bindings from "../../models/bindings/bindings.js";
import * as Workspace from "../../models/workspace/workspace.js";
import * as Buttons2 from "../../ui/components/buttons/buttons.js";
import * as UI4 from "../../ui/legacy/legacy.js";
import { html as html3, render as render3 } from "../../ui/lit/lit.js";
import * as VisualLogging2 from "../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/application/backgroundServiceView.css.js
var backgroundServiceView_css_default = `/*
 * Copyright 2021 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  .background-service-view, .data-grid-container {
    display: flex;
    flex-direction: column;
    height: 100%;
  }

  .background-service-toolbar {
    background-color: var(--sys-color-cdt-base-container);
    border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
  }

  .data-grid {
    flex: auto;
    border: none;
  }

  [slot="insertion-point-main"] {
    overflow: auto;
  }

  .empty-state-container {
    flex: auto;
    display: flex;
    flex-direction: column;
  }

  .background-service-shortcut {
    color: var(--sys-color-on-surface-subtle);
  }

  .background-service-metadata {
    padding-left: var(--sys-size-3);
    padding-top: var(--sys-size-5);
  }

  .background-service-metadata-entry {
    padding-left: var(--sys-size-5);
    padding-bottom: var(--sys-size-3);
  }

  .background-service-metadata-name {
    color: var(--sys-color-on-surface-subtle);
    display: inline-block;
    margin-right: 0.25em;
    font-weight: bold;
  }

  .background-service-metadata-value {
    display: inline;
    margin-right: 1em;
    white-space: pre-wrap;
    word-break: break-all;
    user-select: text;
  }

  .background-service-empty-value {
    color: var(--sys-color-state-disabled);
    font-style: italic;
  }

  .background-service-record-inline-button {
    margin-bottom: var(--sys-size-4);
  }
}

/*# sourceURL=${import.meta.resolve("./backgroundServiceView.css")} */`;

// ../../front_end/panels/application/BackgroundServiceView.ts
var UIStrings3 = {
  /**
   * @description Name of the background fetch service in the background service view of the Application panel.
   */
  backgroundFetch: "Background fetch",
  /**
   * @description Name of the background sync service in the background service view of the Application panel.
   */
  backgroundSync: "Background sync",
  /**
   * @description Name of the push messaging service in the background service view of the Application panel.
   */
  pushMessaging: "Push messaging",
  /**
   * @description Name of the notifications service in the background service view of the Application panel.
   */
  notifications: "Notifications",
  /**
   * @description Name of the payment handler service in the background service view of the Application panel.
   */
  paymentHandler: "Payment handler",
  /**
   * @description Name of the periodic background sync service in the background service view of the Application panel.
   */
  periodicBackgroundSync: "Periodic background sync",
  /**
   * @description Tooltip text for the clear button in the toolbar of the background service view in the Application panel.
   */
  clear: "Clear",
  /**
   * @description Tooltip text for the save button in the toolbar of the background service view in the Application panel.
   */
  saveEvents: "Save events",
  /**
   * @description Label text for the checkbox to show events from other domains in the background service view of the Application panel.
   */
  showEventsFromOtherDomains: "Show events from other domains",
  /**
   * @description Label text for the checkbox to show events from other storage partitions in the background service view of the Application panel.
   */
  showEventsForOtherStorageKeys: "Show events from other storage partitions",
  /**
   * @description Tooltip and action title to stop recording events in the background service view of the Application panel.
   */
  stopRecordingEvents: "Stop recording events",
  /**
   * @description Tooltip, button label, and action title to start recording events in the background service view of the Application panel.
   */
  startRecordingEvents: "Start recording events",
  /**
   * @description Table column header for event timestamps in the background service view of the Application panel.
   */
  timestamp: "Timestamp",
  /**
   * @description Table column header for event names in the background service view of the Application panel.
   */
  event: "Event",
  /**
   * @description Table column header for event origins in the background service view of the Application panel.
   */
  origin: "Origin",
  /**
   * @description Table column header for storage keys in the background service view of the Application panel.
   */
  storageKey: "Storage key",
  /**
   * @description Table column header for Service Worker scopes in the background service view of the Application panel.
   */
  swScope: "Service Worker scope",
  /**
   * @description Table column header for instance IDs in the background service view of the Application panel.
   */
  instanceId: "Instance ID",
  /**
   * @description Accessible name for the background services datagrid in the Application panel.
   */
  backgroundServices: "Background services",
  /**
   * @description Header text in the preview sidebar of the background service view when no event is selected.
   */
  noEventSelected: "No event selected",
  /**
   * @description Text in the preview sidebar of the background service view instructing the user to select an event to view its metadata.
   */
  selectAnEventToViewMetadata: "Select an event to view its metadata",
  /**
   * @description Header text in the background service view when recording service activity.
   * @example {background fetch} PH1
   */
  recordingSActivity: "Recording {PH1} activity\u2026",
  /**
   * @description Header text in the background service view when no recording has been started yet.
   */
  noRecording: "No recording yet",
  /**
   * @description Informational text in the background service view explaining that DevTools records service activity for up to 3 days.
   * @example {background fetch} PH1
   */
  // eslint-disable-next-line @devtools/l10n-uistrings-sentence-punctuation -- Concatenated with recordingSActivity in UI to form a multi-sentence message.
  devtoolsWillRecordAllSActivity: "DevTools will record all {PH1} activity for up to 3 days, even when closed.",
  /**
   * @description Informational text in the background service view explaining how to start recording background service events.
   * @example {Start recording events} PH1
   * @example {Ctrl + E} PH2
   */
  startRecordingToDebug: 'Start to debug background services by using the "{PH1}" button or by pressing {PH2}',
  /**
   * @description Text indicating that a metadata value is empty in the background service view of the Application panel.
   */
  empty: "empty",
  /**
   * @description Text shown in the preview sidebar when the selected event has no metadata in the background service view of the Application panel.
   */
  noMetadataForThisEvent: "No metadata for this event"
};
var str_3 = i18n5.i18n.registerUIStrings("panels/application/BackgroundServiceView.ts", UIStrings3);
var i18nString3 = i18n5.i18n.getLocalizedString.bind(void 0, str_3);
var DEFAULT_VIEW2 = (input, output, target) => {
  const recordShortcuts = UI4.ShortcutRegistry.ShortcutRegistry.instance().shortcutsForAction("background-service.toggle-recording")[0];
  const startRecordingText = i18nString3(UIStrings3.startRecordingToDebug, {
    PH1: i18nString3(UIStrings3.startRecordingEvents),
    PH2: recordShortcuts ? recordShortcuts.title() : ""
  });
  const featureName = BackgroundServiceView.getUIString(input.serviceName).toLowerCase();
  const buttonTooltip = input.isRecording ? i18nString3(UIStrings3.stopRecordingEvents) : i18nString3(UIStrings3.startRecordingEvents);
  const dataGridTemplate = html3`
    <table>
      <tr>
        <th id="id" weight="1">${"#"}</th>
        <th id="timestamp" weight="7">${i18nString3(UIStrings3.timestamp)}</th>
        <th id="event-name" weight="8">${i18nString3(UIStrings3.event)}</th>
        <th id="origin" weight="8">${i18nString3(UIStrings3.origin)}</th>
        <th id="storage-key" weight="8">${i18nString3(UIStrings3.storageKey)}</th>
        <th id="sw-scope" weight="4">${i18nString3(UIStrings3.swScope)}</th>
        <th id="instance-id" weight="8">${i18nString3(UIStrings3.instanceId)}</th>
      </tr>
      ${input.events.map((event) => html3`
        <tr @select=${() => input.onSelectEvent(event)}
            class=${event === input.selectedEvent ? "selected" : ""}
            ?selected=${event === input.selectedEvent}>
          <td>${event.id}</td>
          <td>${event.timestamp}</td>
          <td>${event["event-name"]}</td>
          <td>${event.origin}</td>
          <td>${event["storage-key"]}</td>
          <td>${event["sw-scope"]}</td>
          <td>${event["instance-id"]}</td>
        </tr>
      `)}
    </table>
  `;
  render3(html3`
    <style>${backgroundServiceView_css_default}</style>
    <div class="background-service-view">
      <devtools-toolbar class="background-service-toolbar" jslog=${VisualLogging2.toolbar()}>
        <devtools-button title=${buttonTooltip}
            class="toolbar-button"
            .iconName=${"record-start"}
            .toggledIconName=${"record-stop"}
            .toggleType=${Buttons2.Button.ToggleType.PRIMARY}
            .toggled=${input.isRecording}
            @click=${input.toggleRecording}
            .variant=${Buttons2.Button.Variant.TOOLBAR}
            .jslogContext=${"background-service.toggle-recording"}></devtools-button>
        <devtools-button title=${i18nString3(UIStrings3.clear)} @click=${input.onClear}
            class="toolbar-button"
            .iconName=${"clear"} .variant=${Buttons2.Button.Variant.TOOLBAR}
            .jslogContext=${"background-service.clear"}></devtools-button>
        <div class="toolbar-divider"></div>
        <devtools-button title=${i18nString3(UIStrings3.saveEvents)}
            class="toolbar-button"
            @click=${input.onSave}
            .disabled=${input.events.length === 0}
            .iconName=${"download"} .variant=${Buttons2.Button.Variant.TOOLBAR}
            .jslogContext=${"background-service.save-events"}></devtools-button>
        <div class="toolbar-divider"></div>
        <devtools-checkbox
            title=${i18nString3(UIStrings3.showEventsFromOtherDomains)}
            .checked=${input.isOriginCheckboxChecked}
            @change=${(e) => input.onOriginCheckboxChanged(e.target.checked)}
            jslog=${VisualLogging2.toggle("show-events-from-other-domains").track({ click: true })}>
          ${i18nString3(UIStrings3.showEventsFromOtherDomains)}
        </devtools-checkbox>
        <devtools-checkbox
            title=${i18nString3(UIStrings3.showEventsForOtherStorageKeys)}
            .checked=${input.isStorageKeyCheckboxChecked}
            @change=${(e) => input.onStorageKeyCheckboxChanged(e.target.checked)}
            jslog=${VisualLogging2.toggle("show-events-from-other-partitions").track({ click: true })}>
          ${i18nString3(UIStrings3.showEventsForOtherStorageKeys)}
        </devtools-checkbox>
      </devtools-toolbar>
      ${input.events.length === 0 ? input.isRecording ? html3`
        ${UI4.Widget.widget(UI4.EmptyWidget.EmptyWidget, {
    header: i18nString3(UIStrings3.recordingSActivity, { PH1: featureName }),
    text: i18nString3(UIStrings3.devtoolsWillRecordAllSActivity, { PH1: featureName })
  })}
      ` : html3`
        <devtools-widget ${UI4.Widget.widget(UI4.EmptyWidget.EmptyWidget, {
    header: i18nString3(UIStrings3.noRecording),
    text: startRecordingText,
    link: input.createLearnMoreLink()
  })}>
          <devtools-button class="start-recording-button" .variant=${Buttons2.Button.Variant.TONAL} jslogContext=${"start-recording"} @click=${input.toggleRecording}>
            ${i18nString3(UIStrings3.startRecordingEvents)}
          </devtools-button>
        </devtools-widget>
      ` : html3`
        <devtools-split-view sidebar-position="second" direction="row">
          <div slot="main" class="data-grid-container">
            <devtools-data-grid class="data-grid" striped
                name=${i18nString3(UIStrings3.backgroundServices)}
                style="outline: none;"
            >
              ${dataGridTemplate}
            </devtools-data-grid>
          </div>
          <div slot="sidebar" class="preview-panel empty-state-container"
              jslog=${VisualLogging2.pane("preview").track({ resize: true })}
          >
            ${input.selectedEvent ? html3`
              <div class="background-service-metadata" jslog=${VisualLogging2.section("metadata")}>
                ${input.selectedEvent.eventMetadata.length > 0 ? input.selectedEvent.eventMetadata.map((entry) => html3`
                  <div class="background-service-metadata-entry">
                    <div class="background-service-metadata-name">${entry.key}: </div>${entry.value ? html3`<div class="background-service-metadata-value source-code">${entry.value}</div>` : html3`<div class="background-service-metadata-value background-service-empty-value">${i18nString3(UIStrings3.empty)}</div>`}
                  </div>
                `) : html3`
                  <div class="background-service-metadata-entry">
                    <div class="background-service-metadata-name background-service-empty-value">${i18nString3(UIStrings3.noMetadataForThisEvent)}</div>
                  </div>
                `}
              </div>
            ` : html3`
              ${UI4.Widget.widget(UI4.EmptyWidget.EmptyWidget, {
    header: i18nString3(UIStrings3.noEventSelected),
    text: i18nString3(UIStrings3.selectAnEventToViewMetadata)
  })}
            `}
          </div>
        </devtools-split-view>
      `}
    </div>
  `, target, {
    container: {
      attributes: {
        jslog: `${VisualLogging2.pane().context(Platform3.StringUtilities.toKebabCase(input.serviceName))}`
      }
    }
  });
};
var BackgroundServiceView = class _BackgroundServiceView extends UI4.Widget.Widget {
  #serviceName;
  #model;
  #serviceWorkerManager;
  #securityOriginManager;
  #storageKeyManager;
  #isRecording = false;
  #selectedEvent = null;
  #events = [];
  #isOriginCheckboxChecked = false;
  #isStorageKeyCheckboxChecked = false;
  #view;
  static getUIString(serviceName) {
    switch (serviceName) {
      case BackgroundService.ServiceName.BackgroundFetch:
        return i18nString3(UIStrings3.backgroundFetch);
      case BackgroundService.ServiceName.BackgroundSync:
        return i18nString3(UIStrings3.backgroundSync);
      case BackgroundService.ServiceName.PushMessaging:
        return i18nString3(UIStrings3.pushMessaging);
      case BackgroundService.ServiceName.Notifications:
        return i18nString3(UIStrings3.notifications);
      case BackgroundService.ServiceName.PaymentHandler:
        return i18nString3(UIStrings3.paymentHandler);
      case BackgroundService.ServiceName.PeriodicBackgroundSync:
        return i18nString3(UIStrings3.periodicBackgroundSync);
      default:
        return "";
    }
  }
  constructor(element, view = DEFAULT_VIEW2) {
    super(element);
    this.#view = view;
  }
  get serviceName() {
    return this.#serviceName;
  }
  set serviceName(serviceName) {
    if (this.#serviceName === serviceName) {
      return;
    }
    this.#serviceName = serviceName;
    if (this.#model) {
      this.#model.enable(this.#serviceName);
    }
    this.requestUpdate();
  }
  get model() {
    return this.#model;
  }
  set model(model) {
    if (this.#model === model) {
      return;
    }
    if (this.#model) {
      this.#model.removeEventListener("RecordingStateChanged" /* RecordingStateChanged */, this.#onRecordingStateChanged, this);
      this.#model.removeEventListener("BackgroundServiceEventReceived" /* BackgroundServiceEventReceived */, this.#onEventReceived, this);
    }
    this.#securityOriginManager?.removeEventListener(
      SDK4.SecurityOriginManager.Events.MainSecurityOriginChanged,
      this.#onOriginChanged,
      this
    );
    this.#storageKeyManager?.removeEventListener(
      SDK4.StorageKeyManager.Events.MAIN_STORAGE_KEY_CHANGED,
      this.#onStorageKeyChanged,
      this
    );
    this.#model = model;
    this.#model.addEventListener("RecordingStateChanged" /* RecordingStateChanged */, this.#onRecordingStateChanged, this);
    this.#model.addEventListener("BackgroundServiceEventReceived" /* BackgroundServiceEventReceived */, this.#onEventReceived, this);
    if (this.#serviceName) {
      this.#model.enable(this.#serviceName);
    }
    this.#serviceWorkerManager = this.#model.target().model(SDK4.ServiceWorkerManager.ServiceWorkerManager) ?? void 0;
    this.#securityOriginManager = this.#model.target().model(SDK4.SecurityOriginManager.SecurityOriginManager) ?? void 0;
    this.#securityOriginManager?.addEventListener(
      SDK4.SecurityOriginManager.Events.MainSecurityOriginChanged,
      this.#onOriginChanged,
      this
    );
    this.#storageKeyManager = this.#model.target().model(SDK4.StorageKeyManager.StorageKeyManager) ?? void 0;
    this.#storageKeyManager?.addEventListener(
      SDK4.StorageKeyManager.Events.MAIN_STORAGE_KEY_CHANGED,
      this.#onStorageKeyChanged,
      this
    );
    this.requestUpdate();
  }
  wasShown() {
    super.wasShown();
    this.requestUpdate();
  }
  /**
   * Displays all available events in the grid.
   */
  #refreshView() {
    this.#clearView();
    if (!this.#model || !this.#serviceName) {
      return;
    }
    const events = this.#model.getEvents(this.#serviceName).filter((event) => this.#acceptEvent(event));
    for (const event of events) {
      this.#addEvent(event);
    }
  }
  /**
   * Clears the grid and panel.
   */
  #clearView() {
    this.#selectedEvent = null;
    this.#events = [];
    this.requestUpdate();
  }
  /**
   * Called when the `Toggle Record` button is clicked.
   */
  toggleRecording() {
    if (!this.#model || !this.#serviceName) {
      return;
    }
    const isRecording = !this.#isRecording;
    this.#model.setRecording(isRecording, this.#serviceName);
    const featureName = _BackgroundServiceView.getUIString(this.#serviceName).toLowerCase();
    if (isRecording) {
      UI4.ARIAUtils.LiveAnnouncer.alert(
        i18nString3(UIStrings3.recordingSActivity, { PH1: featureName }) + " " + i18nString3(UIStrings3.devtoolsWillRecordAllSActivity, { PH1: featureName })
      );
    }
  }
  /**
   * Called when the `Clear` button is clicked.
   */
  #clearEvents() {
    if (this.#model && this.#serviceName) {
      this.#model.clearEvents(this.#serviceName);
    }
    this.#clearView();
  }
  #onRecordingStateChanged({ data: state }) {
    if (state.serviceName !== this.#serviceName) {
      return;
    }
    if (state.isRecording === this.#isRecording) {
      return;
    }
    this.#isRecording = state.isRecording;
    this.requestUpdate();
  }
  #onEventReceived({
    data: serviceEvent
  }) {
    if (!this.#acceptEvent(serviceEvent)) {
      return;
    }
    this.#addEvent(serviceEvent);
  }
  #onOriginChanged() {
    if (this.#isOriginCheckboxChecked) {
      return;
    }
    this.#refreshView();
  }
  #onStorageKeyChanged() {
    if (this.#isStorageKeyCheckboxChecked) {
      return;
    }
    this.#refreshView();
  }
  #addEvent(serviceEvent) {
    const data = this.#createEventData(serviceEvent);
    this.#events.push(data);
    this.requestUpdate();
  }
  /**
   * Creates the data object to pass to the DataGrid Node.
   */
  #createEventData(serviceEvent) {
    let swScope = "";
    const registration = this.#serviceWorkerManager ? this.#serviceWorkerManager.registrations().get(serviceEvent.serviceWorkerRegistrationId) : void 0;
    if (registration) {
      swScope = registration.scopeURL.substr(registration.securityOrigin.length);
    }
    return {
      id: this.#events.length + 1,
      timestamp: UI4.UIUtils.formatTimestamp(
        serviceEvent.timestamp * 1e3,
        /* full= */
        true
      ),
      origin: serviceEvent.origin,
      "storage-key": serviceEvent.storageKey,
      "sw-scope": swScope,
      "event-name": serviceEvent.eventName,
      "instance-id": serviceEvent.instanceId,
      eventMetadata: serviceEvent.eventMetadata.sort((m1, m2) => Platform3.StringUtilities.compare(m1.key, m2.key))
    };
  }
  /**
   * Filtration function to know whether event should be shown or not.
   */
  #acceptEvent(event) {
    if (event.service !== this.#serviceName) {
      return false;
    }
    if (this.#isOriginCheckboxChecked || this.#isStorageKeyCheckboxChecked) {
      return true;
    }
    const origin = event.origin.substr(0, event.origin.length - 1);
    const storageKey = event.storageKey;
    return Boolean(this.#securityOriginManager?.securityOrigins().includes(origin) || this.#storageKeyManager?.storageKeys().includes(storageKey));
  }
  #createLearnMoreLink() {
    let url = "https://developer.chrome.com/docs/devtools/javascript/background-services/";
    switch (this.#serviceName) {
      case BackgroundService.ServiceName.BackgroundFetch:
        url += "#fetch";
        break;
      case BackgroundService.ServiceName.BackgroundSync:
        url += "#sync";
        break;
      case BackgroundService.ServiceName.PushMessaging:
        url += "#push";
        break;
      case BackgroundService.ServiceName.Notifications:
        url += "#notifications";
        break;
      default:
        break;
    }
    return url;
  }
  performUpdate() {
    if (!this.#serviceName || !this.#model) {
      return;
    }
    const viewInput = {
      serviceName: this.#serviceName,
      isRecording: this.#isRecording,
      selectedEvent: this.#selectedEvent,
      events: this.#events,
      onClear: () => this.#clearEvents(),
      onSave: () => void this.#saveToFile(),
      onSelectEvent: (event) => {
        this.#selectedEvent = event;
        this.requestUpdate();
      },
      onOriginCheckboxChanged: (checked) => {
        this.#isOriginCheckboxChecked = checked;
        this.#refreshView();
      },
      onStorageKeyCheckboxChanged: (checked) => {
        this.#isStorageKeyCheckboxChecked = checked;
        this.#refreshView();
      },
      isOriginCheckboxChecked: this.#isOriginCheckboxChecked,
      isStorageKeyCheckboxChecked: this.#isStorageKeyCheckboxChecked,
      toggleRecording: () => this.toggleRecording(),
      createLearnMoreLink: () => this.#createLearnMoreLink()
    };
    this.#view(viewInput, void 0, this.contentElement);
  }
  /**
   * Saves all currently displayed events in a file (JSON format).
   */
  async #saveToFile() {
    if (!this.#serviceName || !this.#model) {
      return;
    }
    const fileName = `${this.#serviceName}-${Platform3.DateUtilities.toISO8601Compact(/* @__PURE__ */ new Date())}.json`;
    const stream = new Bindings.FileUtils.FileOutputStream(Workspace.FileManager.FileManager.instance());
    const accepted = await stream.open(fileName);
    if (!accepted) {
      return;
    }
    const events = this.#model.getEvents(this.#serviceName).filter((event) => this.#acceptEvent(event));
    await stream.write(JSON.stringify(events, void 0, 2));
    void stream.close();
  }
};
var ActionDelegate = class {
  handleAction(context, actionId) {
    const view = context.flavor(BackgroundServiceView);
    switch (actionId) {
      case "background-service.toggle-recording": {
        if (!view) {
          throw new Error("BackgroundServiceView instance is missing");
        }
        view.toggleRecording();
        return true;
      }
    }
    return false;
  }
};

// ../../front_end/panels/application/BounceTrackingMitigationsTreeElement.ts
var BounceTrackingMitigationsTreeElement_exports = {};
__export(BounceTrackingMitigationsTreeElement_exports, {
  BounceTrackingMitigationsTreeElement: () => BounceTrackingMitigationsTreeElement,
  i18nString: () => i18nString4
});
import * as i18n7 from "../../core/i18n/i18n.js";
import { createIcon as createIcon2 } from "../../ui/kit/kit.js";
import * as UI5 from "../../ui/legacy/legacy.js";
import * as ApplicationComponents3 from "./components/components.js";
var UIStrings4 = {
  /**
   * @description Label for the bounce tracking mitigations tree element in the Application panel sidebar.
   */
  bounceTrackingMitigations: "Bounce tracking mitigations"
};
var str_4 = i18n7.i18n.registerUIStrings("panels/application/BounceTrackingMitigationsTreeElement.ts", UIStrings4);
var i18nString4 = i18n7.i18n.getLocalizedString.bind(void 0, str_4);
var BounceTrackingMitigationsTreeElement = class extends ApplicationPanelTreeElement {
  #view;
  constructor(resourcesPanel) {
    super(resourcesPanel, i18nString4(UIStrings4.bounceTrackingMitigations), false, "bounce-tracking-mitigations");
    const icon = createIcon2("database");
    this.setLeadingIcons([icon]);
  }
  get itemURL() {
    return "bounce-tracking-mitigations://";
  }
  onselect(selectedByUser) {
    super.onselect(selectedByUser);
    if (!this.#view) {
      this.#view = new ApplicationComponents3.BounceTrackingMitigationsView.BounceTrackingMitigationsView();
    }
    this.showView(this.#view);
    UI5.UIUserMetrics.UIUserMetrics.instance().panelShown("bounce-tracking-mitigations");
    return false;
  }
};

// ../../front_end/panels/application/ApplicationPanelSidebar.ts
import * as ApplicationComponents13 from "./components/components.js";

// ../../front_end/panels/application/DeviceBoundSessionsModel.ts
var DeviceBoundSessionsModel_exports = {};
__export(DeviceBoundSessionsModel_exports, {
  DeviceBoundSessionModelEvents: () => DeviceBoundSessionModelEvents,
  DeviceBoundSessionsModel: () => DeviceBoundSessionsModel
});
import * as Common3 from "../../core/common/common.js";
import * as SDK5 from "../../core/sdk/sdk.js";
var DeviceBoundSessionsModel = class extends Common3.ObjectWrapper.ObjectWrapper {
  #siteSessions = /* @__PURE__ */ new Map();
  #visibleSites = /* @__PURE__ */ new Set();
  constructor() {
    super();
    SDK5.TargetManager.TargetManager.instance().observeModels(SDK5.NetworkManager.NetworkManager, this, { scoped: true });
  }
  modelAdded(networkManager) {
    networkManager.addEventListener(SDK5.NetworkManager.Events.DeviceBoundSessionsAdded, this.#onSessionsSet, this);
    networkManager.addEventListener(
      SDK5.NetworkManager.Events.DeviceBoundSessionEventOccurred,
      this.#onEventOccurred,
      this
    );
    void networkManager.enableDeviceBoundSessions();
  }
  modelRemoved(networkManager) {
    networkManager.removeEventListener(SDK5.NetworkManager.Events.DeviceBoundSessionsAdded, this.#onSessionsSet, this);
    networkManager.removeEventListener(
      SDK5.NetworkManager.Events.DeviceBoundSessionEventOccurred,
      this.#onEventOccurred,
      this
    );
  }
  addVisibleSite(site) {
    if (this.#visibleSites.has(site)) {
      return;
    }
    this.#visibleSites.add(site);
    this.dispatchEventToListeners("ADD_VISIBLE_SITE" /* ADD_VISIBLE_SITE */, { site });
  }
  clearVisibleSites() {
    if (this.getPreserveLogSetting().get()) {
      return;
    }
    this.#visibleSites.clear();
    this.dispatchEventToListeners("CLEAR_VISIBLE_SITES" /* CLEAR_VISIBLE_SITES */);
  }
  clearEvents() {
    if (this.getPreserveLogSetting().get()) {
      return;
    }
    const emptySessions = /* @__PURE__ */ new Map();
    const noLongerFailedSessions = /* @__PURE__ */ new Map();
    const emptySites = /* @__PURE__ */ new Set();
    for (const [site, sessionIdToSessionMap] of [...this.#siteSessions]) {
      let emptySessionsSiteEntry = emptySessions.get(site);
      let noLongerFailedSessionsSiteEntry = noLongerFailedSessions.get(site);
      for (const [sessionId, sessionAndEvents] of sessionIdToSessionMap) {
        sessionAndEvents.eventsById.clear();
        if (sessionAndEvents.hasErrors) {
          sessionAndEvents.hasErrors = false;
          if (!noLongerFailedSessionsSiteEntry) {
            noLongerFailedSessionsSiteEntry = [];
            noLongerFailedSessions.set(site, noLongerFailedSessionsSiteEntry);
          }
          noLongerFailedSessionsSiteEntry.push(sessionId);
        }
        if (sessionAndEvents.session) {
          continue;
        }
        sessionIdToSessionMap.delete(sessionId);
        if (!emptySessionsSiteEntry) {
          emptySessionsSiteEntry = [];
          emptySessions.set(site, emptySessionsSiteEntry);
        }
        emptySessionsSiteEntry.push(sessionId);
      }
      if (sessionIdToSessionMap.size === 0) {
        this.#siteSessions.delete(site);
        emptySites.add(site);
      }
    }
    this.dispatchEventToListeners(
      "CLEAR_EVENTS" /* CLEAR_EVENTS */,
      { emptySessions, emptySites, noLongerFailedSessions }
    );
  }
  deleteSession(site, id) {
    for (const networkManager of SDK5.TargetManager.TargetManager.instance().models(
      SDK5.NetworkManager.NetworkManager,
      { scoped: true }
    )) {
      void networkManager.deleteDeviceBoundSession({ site, id });
    }
  }
  isSiteVisible(site) {
    return this.#visibleSites.has(site);
  }
  isSessionTerminated(site, sessionId) {
    const session = this.getSession(site, sessionId);
    if (session === void 0) {
      return false;
    }
    return session.isSessionTerminated;
  }
  sessionHasErrors(site, sessionId) {
    const session = this.getSession(site, sessionId);
    if (session === void 0) {
      return false;
    }
    return session.hasErrors;
  }
  getSession(site, sessionId) {
    return this.#siteSessions.get(site)?.get(sessionId);
  }
  getPreserveLogSetting() {
    return Common3.Settings.Settings.instance().createSetting("device-bound-sessions-preserve-log", false);
  }
  #onSessionsSet({ data: sessions }) {
    for (const session of sessions) {
      const sessionAndEvents = this.#ensureSiteAndSessionInitialized(session.key.site, session.key.id);
      sessionAndEvents.session = session;
    }
    this.dispatchEventToListeners("INITIALIZE_SESSIONS" /* INITIALIZE_SESSIONS */, { sessions });
  }
  #ensureSiteAndSessionInitialized(site, sessionId) {
    let sessionIdToSessionMap = this.#siteSessions.get(site);
    if (!sessionIdToSessionMap) {
      sessionIdToSessionMap = /* @__PURE__ */ new Map();
      this.#siteSessions.set(site, sessionIdToSessionMap);
    }
    let sessionAndEvent = sessionIdToSessionMap.get(sessionId);
    if (!sessionAndEvent) {
      sessionAndEvent = {
        isSessionTerminated: false,
        hasErrors: false,
        eventsById: /* @__PURE__ */ new Map()
      };
      sessionIdToSessionMap.set(sessionId, sessionAndEvent);
    }
    return sessionAndEvent;
  }
  #onEventOccurred({ data: event }) {
    const sessionAndEvent = this.#ensureSiteAndSessionInitialized(event.site, event.sessionId);
    if (sessionAndEvent.eventsById.has(event.eventId)) {
      return;
    }
    const eventWithTimestamp = { event, timestamp: /* @__PURE__ */ new Date() };
    sessionAndEvent.eventsById.set(event.eventId, eventWithTimestamp);
    const newSession = event.creationEventDetails?.newSession || event.refreshEventDetails?.newSession;
    if (newSession) {
      sessionAndEvent.session = newSession;
    }
    if (event.succeeded && sessionAndEvent.session && event.challengeEventDetails) {
      sessionAndEvent.session.cachedChallenge = event.challengeEventDetails.challenge;
    }
    if (event.succeeded) {
      if (event.terminationEventDetails) {
        sessionAndEvent.isSessionTerminated = true;
      } else if (event.creationEventDetails) {
        sessionAndEvent.isSessionTerminated = false;
      }
    }
    if (!event.succeeded) {
      sessionAndEvent.hasErrors = true;
    }
    this.dispatchEventToListeners(
      "EVENT_OCCURRED" /* EVENT_OCCURRED */,
      { site: eventWithTimestamp.event.site, sessionId: eventWithTimestamp.event.sessionId }
    );
  }
};
var DeviceBoundSessionModelEvents = /* @__PURE__ */ ((DeviceBoundSessionModelEvents2) => {
  DeviceBoundSessionModelEvents2["INITIALIZE_SESSIONS"] = "INITIALIZE_SESSIONS";
  DeviceBoundSessionModelEvents2["ADD_VISIBLE_SITE"] = "ADD_VISIBLE_SITE";
  DeviceBoundSessionModelEvents2["CLEAR_VISIBLE_SITES"] = "CLEAR_VISIBLE_SITES";
  DeviceBoundSessionModelEvents2["EVENT_OCCURRED"] = "EVENT_OCCURRED";
  DeviceBoundSessionModelEvents2["CLEAR_EVENTS"] = "CLEAR_EVENTS";
  return DeviceBoundSessionModelEvents2;
})(DeviceBoundSessionModelEvents || {});

// ../../front_end/panels/application/DeviceBoundSessionsTreeElement.ts
var DeviceBoundSessionsTreeElement_exports = {};
__export(DeviceBoundSessionsTreeElement_exports, {
  RootTreeElement: () => RootTreeElement
});
import * as i18n9 from "../../core/i18n/i18n.js";
import { createIcon as createIcon3 } from "../../ui/kit/kit.js";
import * as UI6 from "../../ui/legacy/legacy.js";
var UIStrings5 = {
  /**
   *@description Section title in the sidebar of the Application panel. A website
   * may decide to create a session for a user, for example when the user logs
   * in. They can use a protocol to make it a "device bound session". That
   * means that when the session expires, it is only possible for it to be
   * extended on the device it was created on. Thus the session is considered
   * to be bound to that device. For more details on the protocol, see
   * https://github.com/w3c/webappsec-dbsc/blob/main/README.md and
   * https://w3c.github.io/webappsec-dbsc/.
   */
  deviceBoundSessions: "Device bound sessions",
  /**
   *@description Empty state description for the root tree element and site tree
   * elements in the Application panel sidebar. A website may decide to create a
   * session for a user, for example when the user logs in. They can use a
   * protocol to make it a "device bound session". That means that when the
   * session expires, it is only possible for it to be extended on the device it
   * was created on. Thus the session is considered to be bound to that device. A
   * session can have various events, such as when it's first created, when it's
   * extended, or when it's terminated. For more details on the protocol, see
   * https://github.com/w3c/webappsec-dbsc/blob/main/README.md and
   * https://w3c.github.io/webappsec-dbsc/.
   */
  deviceBoundSessionsCategoryDescription: "On this page you can view device bound sessions and associated events",
  /**
   *@description Label for a tree item in the Application panel sidebar. Events
   * are sometimes linked to sessions. These are grouped visually either by
   * session name or by 'No session' if any events are not linked to a session.
   */
  noSession: "No session",
  /**
   *@description Accessible label for a terminated session tree item in the Application panel sidebar.
   *@example {session_1} sessionName
   */
  terminatedSession: "{sessionName}, session terminated",
  /**
   *@description Accessible label for a session tree item with errors in the Application panel sidebar.
   *@example {session_1} sessionName
   */
  sessionWithErrors: "{sessionName}, session has errors",
  /**
   *@description Context menu item in the Application panel sidebar to clear a session.
   */
  clear: "Clear"
};
var str_5 = i18n9.i18n.registerUIStrings("panels/application/DeviceBoundSessionsTreeElement.ts", UIStrings5);
var i18nString5 = i18n9.i18n.getLocalizedString.bind(void 0, str_5);
var RootTreeElement = class extends ApplicationPanelTreeElement {
  #model;
  #sites = /* @__PURE__ */ new Map();
  constructor(storagePanel, model) {
    super(
      storagePanel,
      i18nString5(UIStrings5.deviceBoundSessions),
      /* expandable=*/
      true,
      "device-bound-sessions-root"
    );
    this.setLeadingIcons([createIcon3("lock-person")]);
    this.#model = model;
  }
  get itemURL() {
    return "device-bound-sessions://";
  }
  onselect(selectedByUser) {
    super.onselect(selectedByUser);
    this.resourcesPanel.showDeviceBoundSessionDefault(
      this.#model,
      i18nString5(UIStrings5.deviceBoundSessions),
      i18nString5(UIStrings5.deviceBoundSessionsCategoryDescription)
    );
    return false;
  }
  onbind() {
    super.onbind();
    this.#model.addEventListener("INITIALIZE_SESSIONS" /* INITIALIZE_SESSIONS */, this.#onNewSessions, this);
    this.#model.addEventListener("ADD_VISIBLE_SITE" /* ADD_VISIBLE_SITE */, this.#onVisibleSiteAdded, this);
    this.#model.addEventListener("CLEAR_VISIBLE_SITES" /* CLEAR_VISIBLE_SITES */, this.#onVisibleSitesCleared, this);
    this.#model.addEventListener("EVENT_OCCURRED" /* EVENT_OCCURRED */, this.#onEventOccurred, this);
    this.#model.addEventListener("CLEAR_EVENTS" /* CLEAR_EVENTS */, this.#onClearEvents, this);
  }
  onunbind() {
    super.onunbind();
    this.#model.removeEventListener("INITIALIZE_SESSIONS" /* INITIALIZE_SESSIONS */, this.#onNewSessions, this);
    this.#model.removeEventListener("ADD_VISIBLE_SITE" /* ADD_VISIBLE_SITE */, this.#onVisibleSiteAdded, this);
    this.#model.removeEventListener(
      "CLEAR_VISIBLE_SITES" /* CLEAR_VISIBLE_SITES */,
      this.#onVisibleSitesCleared,
      this
    );
    this.#model.removeEventListener("EVENT_OCCURRED" /* EVENT_OCCURRED */, this.#onEventOccurred, this);
    this.#model.removeEventListener("CLEAR_EVENTS" /* CLEAR_EVENTS */, this.#onClearEvents, this);
  }
  #updateSiteTreeElementVisibility(site) {
    const siteMapEntry = this.#sites.get(site);
    if (!siteMapEntry) {
      return;
    }
    const siteTreeElement = siteMapEntry.siteTreeElement;
    const isElementPresent = this.indexOfChild(siteTreeElement) >= 0;
    const isSiteAllowed = this.#model.isSiteVisible(site);
    if (isSiteAllowed && !isElementPresent) {
      this.appendChild(siteTreeElement);
    } else if (!isSiteAllowed && isElementPresent) {
      this.removeChild(siteTreeElement);
    }
  }
  #updateElementIconAndStyling(sessionElement, isSessionTerminated, sessionHasErrors) {
    const title = sessionElement.title;
    if (isSessionTerminated) {
      sessionElement.listItemElement.classList.add("device-bound-session-terminated");
      sessionElement.setLeadingIcons([createIcon3("database-off")]);
      const terminatedTitle = i18nString5(UIStrings5.terminatedSession, { sessionName: title });
      UI6.ARIAUtils.setLabel(sessionElement.listItemElement, terminatedTitle);
      return;
    }
    sessionElement.listItemElement.classList.remove("device-bound-session-terminated");
    if (sessionHasErrors) {
      sessionElement.setLeadingIcons([createIcon3("warning")]);
      const errorTitle = i18nString5(UIStrings5.sessionWithErrors, { sessionName: title });
      UI6.ARIAUtils.setLabel(sessionElement.listItemElement, errorTitle);
    } else {
      sessionElement.setLeadingIcons([createIcon3("database")]);
      UI6.ARIAUtils.setLabel(sessionElement.listItemElement, title);
    }
  }
  #updateIconAndStyling(site, sessionId) {
    const isSessionTerminated = this.#model.isSessionTerminated(site, sessionId);
    const sessionHasErrors = this.#model.sessionHasErrors(site, sessionId);
    const siteMapEntry = this.#sites.get(site);
    if (!siteMapEntry) {
      return;
    }
    const sessionElement = siteMapEntry.sessions.get(sessionId);
    if (!sessionElement) {
      return;
    }
    this.#updateElementIconAndStyling(sessionElement, isSessionTerminated, sessionHasErrors);
  }
  #removeWarningIcons(noLongerFailedSessions) {
    for (const [site, noLongerFailedSessionIds] of noLongerFailedSessions) {
      const siteData = this.#sites.get(site);
      if (siteData) {
        for (const noLongerFailedSessionId of noLongerFailedSessionIds) {
          const sessionElement = siteData.sessions.get(noLongerFailedSessionId);
          if (sessionElement) {
            const isSessionTerminated = this.#model.isSessionTerminated(site, noLongerFailedSessionId);
            this.#updateElementIconAndStyling(
              sessionElement,
              isSessionTerminated,
              /* sessionHasErrors=*/
              false
            );
          }
        }
      }
    }
  }
  #addSiteSessionIfMissing(site, sessionId) {
    let siteMapEntry = this.#sites.get(site);
    if (!siteMapEntry) {
      const siteElement = new ApplicationPanelTreeElement(
        this.resourcesPanel,
        site,
        /* expandable=*/
        true,
        "device-bound-sessions-site"
      );
      siteElement.setLeadingIcons([createIcon3("cloud")]);
      siteElement.itemURL = `device-bound-sessions://${site}`;
      const defaultOnSelect = siteElement.onselect.bind(siteElement);
      siteElement.onselect = (selectedByUser) => {
        defaultOnSelect(selectedByUser);
        this.resourcesPanel.showDeviceBoundSessionDefault(
          this.#model,
          i18nString5(UIStrings5.deviceBoundSessions),
          i18nString5(UIStrings5.deviceBoundSessionsCategoryDescription)
        );
        return false;
      };
      siteMapEntry = { siteTreeElement: siteElement, sessions: /* @__PURE__ */ new Map() };
      this.#sites.set(site, siteMapEntry);
    }
    if (!siteMapEntry.sessions.has(sessionId)) {
      const sessionElement = new ApplicationPanelTreeElement(
        this.resourcesPanel,
        sessionId ?? i18nString5(UIStrings5.noSession),
        false,
        "device-bound-sessions-session"
      );
      if (sessionId === void 0) {
        sessionElement.listItemElement.classList.add("no-device-bound-session");
      }
      sessionElement.setLeadingIcons([createIcon3("database")]);
      sessionElement.itemURL = `device-bound-sessions://${site}/${sessionId || ""}`;
      const defaultOnSelect = sessionElement.onselect.bind(sessionElement);
      sessionElement.onselect = (selectedByUser) => {
        defaultOnSelect(selectedByUser);
        this.resourcesPanel.showDeviceBoundSession(this.#model, site, sessionId);
        return false;
      };
      sessionElement.listItemElement.addEventListener("keydown", (event) => {
        const keyboardEvent = event;
        if ((keyboardEvent.key === "Delete" || keyboardEvent.key === "Backspace") && sessionId !== void 0) {
          this.#model.deleteSession(site, sessionId);
          event.consume(true);
        }
      });
      sessionElement.listItemElement.addEventListener("contextmenu", (event) => {
        if (sessionId !== void 0) {
          const contextMenu = new UI6.ContextMenu.ContextMenu(event);
          contextMenu.defaultSection().appendItem(
            i18nString5(UIStrings5.clear),
            () => this.#model.deleteSession(site, sessionId),
            { jslogContext: "clear" }
          );
          void contextMenu.show();
        }
      });
      if (sessionId === void 0) {
        siteMapEntry.siteTreeElement.insertChild(sessionElement, 0);
      } else {
        siteMapEntry.siteTreeElement.appendChild(sessionElement);
      }
      siteMapEntry.sessions.set(sessionId, sessionElement);
    }
    this.#updateSiteTreeElementVisibility(site);
  }
  #removeEmptyElements(emptySessions, emptySites) {
    for (const emptySite of emptySites) {
      const siteData = this.#sites.get(emptySite);
      if (siteData) {
        this.removeChild(siteData.siteTreeElement);
        this.#sites.delete(emptySite);
      }
    }
    for (const [site, emptySessionIds] of emptySessions) {
      const siteData = this.#sites.get(site);
      if (siteData) {
        for (const emptySessionId of emptySessionIds) {
          const sessionElement = siteData.sessions.get(emptySessionId);
          if (sessionElement) {
            siteData.siteTreeElement.removeChild(sessionElement);
            siteData.sessions.delete(emptySessionId);
          }
        }
      }
    }
  }
  #onNewSessions({ data: { sessions } }) {
    for (const session of sessions) {
      this.#addSiteSessionIfMissing(session.key.site, session.key.id);
    }
  }
  #onVisibleSiteAdded({ data: { site } }) {
    this.#updateSiteTreeElementVisibility(site);
  }
  #onVisibleSitesCleared() {
    this.removeChildren();
  }
  #onEventOccurred({ data: { site, sessionId } }) {
    this.#addSiteSessionIfMissing(site, sessionId);
    this.#updateIconAndStyling(site, sessionId);
  }
  #onClearEvents({ data: { emptySessions, emptySites, noLongerFailedSessions } }) {
    this.#removeEmptyElements(emptySessions, emptySites);
    this.#removeWarningIcons(noLongerFailedSessions);
  }
};

// ../../front_end/panels/application/ExtensionStorageModel.ts
var ExtensionStorageModel_exports = {};
__export(ExtensionStorageModel_exports, {
  Events: () => Events3,
  ExtensionStorage: () => ExtensionStorage,
  ExtensionStorageModel: () => ExtensionStorageModel
});
import * as Common4 from "../../core/common/common.js";
import * as SDK6 from "../../core/sdk/sdk.js";
var ExtensionStorage = class extends Common4.ObjectWrapper.ObjectWrapper {
  #model;
  #extensionId;
  #name;
  #storageArea;
  constructor(model, extensionId, name, storageArea) {
    super();
    this.#model = model;
    this.#extensionId = extensionId;
    this.#name = name;
    this.#storageArea = storageArea;
  }
  get model() {
    return this.#model;
  }
  get extensionId() {
    return this.#extensionId;
  }
  get name() {
    return this.#name;
  }
  // Returns a key that uniquely identifies this extension ID and storage area,
  // but which is not unique across targets, so we can identify two identical
  // storage areas across frames.
  get key() {
    return `${this.extensionId}-${this.storageArea}`;
  }
  get storageArea() {
    return this.#storageArea;
  }
  async getItems(keys) {
    const params = {
      id: this.#extensionId,
      storageArea: this.#storageArea
    };
    if (keys) {
      params.keys = keys;
    }
    const response = await this.#model.agent.invoke_getStorageItems(params);
    if (response.getError()) {
      throw new Error(response.getError());
    }
    return response.data;
  }
  async setItem(key, value) {
    const response = await this.#model.agent.invoke_setStorageItems(
      { id: this.#extensionId, storageArea: this.#storageArea, values: { [key]: value } }
    );
    if (response.getError()) {
      throw new Error(response.getError());
    }
  }
  async removeItem(key) {
    const response = await this.#model.agent.invoke_removeStorageItems(
      { id: this.#extensionId, storageArea: this.#storageArea, keys: [key] }
    );
    if (response.getError()) {
      throw new Error(response.getError());
    }
  }
  async clear() {
    const response = await this.#model.agent.invoke_clearStorageItems({ id: this.#extensionId, storageArea: this.#storageArea });
    if (response.getError()) {
      throw new Error(response.getError());
    }
  }
  matchesTarget(target) {
    if (!target) {
      return false;
    }
    const targetURL = target.targetInfo()?.url;
    const parsedURL = targetURL ? Common4.ParsedURL.ParsedURL.fromString(targetURL) : null;
    return parsedURL?.scheme === "chrome-extension" && parsedURL?.host === this.extensionId;
  }
};
var ExtensionStorageModel = class extends SDK6.SDKModel.SDKModel {
  #runtimeModel;
  #storages;
  agent;
  #enabled;
  constructor(target) {
    super(target);
    this.#runtimeModel = target.model(SDK6.RuntimeModel.RuntimeModel);
    this.#storages = /* @__PURE__ */ new Map();
    this.agent = target.extensionsAgent();
  }
  enable() {
    if (this.#enabled) {
      return;
    }
    if (this.#runtimeModel) {
      this.#runtimeModel.addEventListener(
        SDK6.RuntimeModel.Events.ExecutionContextCreated,
        this.#onExecutionContextCreated,
        this
      );
      this.#runtimeModel.addEventListener(
        SDK6.RuntimeModel.Events.ExecutionContextDestroyed,
        this.#onExecutionContextDestroyed,
        this
      );
      this.#runtimeModel.executionContexts().forEach(this.#executionContextCreated, this);
    }
    this.#enabled = true;
  }
  #getStoragesForExtension(id) {
    const existingStorages = this.#storages.get(id);
    if (existingStorages) {
      return existingStorages;
    }
    const newStorages = /* @__PURE__ */ new Map();
    this.#storages.set(id, newStorages);
    return newStorages;
  }
  #addExtension(id, name) {
    for (const storageArea of [
      Extensions.StorageArea.Session,
      Extensions.StorageArea.Local,
      Extensions.StorageArea.Sync,
      Extensions.StorageArea.Managed
    ]) {
      const storages = this.#getStoragesForExtension(id);
      const storage = new ExtensionStorage(this, id, name, storageArea);
      console.assert(!storages.get(storageArea));
      storage.getItems([]).then(() => {
        if (this.#storages.get(id) !== storages) {
          return;
        }
        if (storages.get(storageArea)) {
          return;
        }
        storages.set(storageArea, storage);
        this.dispatchEventToListeners("ExtensionStorageAdded" /* EXTENSION_STORAGE_ADDED */, storage);
      }).catch(
        () => {
        }
      );
    }
  }
  #removeExtension(id) {
    const storages = this.#storages.get(id);
    if (!storages) {
      return;
    }
    for (const [key, storage] of storages) {
      storages.delete(key);
      this.dispatchEventToListeners("ExtensionStorageRemoved" /* EXTENSION_STORAGE_REMOVED */, storage);
    }
    this.#storages.delete(id);
  }
  #executionContextCreated(context) {
    const extensionId = this.#extensionIdForContext(context);
    if (extensionId) {
      this.#addExtension(extensionId, context.name);
    }
  }
  #onExecutionContextCreated(event) {
    this.#executionContextCreated(event.data);
  }
  #extensionIdForContext(context) {
    const url = Common4.ParsedURL.ParsedURL.fromString(context.origin);
    return url?.scheme === "chrome-extension" ? url.host : void 0;
  }
  #executionContextDestroyed(context) {
    const extensionId = this.#extensionIdForContext(context);
    if (extensionId) {
      if (this.#runtimeModel?.executionContexts().some((c) => this.#extensionIdForContext(c) === extensionId)) {
        return;
      }
      this.#removeExtension(extensionId);
    }
  }
  #onExecutionContextDestroyed(event) {
    this.#executionContextDestroyed(event.data);
  }
  storageForIdAndArea(id, storageArea) {
    return this.#storages.get(id)?.get(storageArea);
  }
  storages() {
    const result = [];
    for (const storages of this.#storages.values()) {
      result.push(...storages.values());
    }
    return result;
  }
};
SDK6.SDKModel.SDKModel.register(ExtensionStorageModel, { capabilities: SDK6.Target.Capability.JS, autostart: false });
var Events3 = /* @__PURE__ */ ((Events5) => {
  Events5["EXTENSION_STORAGE_ADDED"] = "ExtensionStorageAdded";
  Events5["EXTENSION_STORAGE_REMOVED"] = "ExtensionStorageRemoved";
  return Events5;
})(Events3 || {});

// ../../front_end/panels/application/FrameDetailsView.ts
var FrameDetailsView_exports = {};
__export(FrameDetailsView_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW4,
  FrameDetailsReportView: () => FrameDetailsReportView
});
import "../../ui/kit/kit.js";
import "../../ui/components/expandable_list/expandable_list.js";
import "../../ui/components/report_view/report_view.js";
import * as Common5 from "../../core/common/common.js";
import * as i18n13 from "../../core/i18n/i18n.js";
import * as Root from "../../core/root/root.js";
import * as SDK7 from "../../core/sdk/sdk.js";
import * as Bindings2 from "../../models/bindings/bindings.js";
import * as Workspace2 from "../../models/workspace/workspace.js";
import * as PanelCommon from "../common/common.js";
import * as NetworkForward from "../network/forward/forward.js";
import * as CspEvaluator from "../../third_party/csp_evaluator/csp_evaluator.js";
import * as Buttons3 from "../../ui/components/buttons/buttons.js";
import * as UIHelpers from "../../ui/helpers/helpers.js";
import * as Components2 from "../../ui/legacy/components/utils/utils.js";
import * as UI8 from "../../ui/legacy/legacy.js";
import { html as html5, nothing as nothing3, render as render5 } from "../../ui/lit/lit.js";
import * as VisualLogging3 from "../../ui/visual_logging/visual_logging.js";
import * as ApplicationComponents4 from "./components/components.js";

// gen/front_end/panels/application/frameDetailsReportView.css.js
var frameDetailsReportView_css_default = `/*
 * Copyright 2021 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

:host {
  overflow: auto;
}

.text-ellipsis {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

button ~ .text-ellipsis {
  padding-left: var(--sys-size-2);
}

.link,
.devtools-link {
  color: var(--sys-color-primary);
  text-decoration: underline;
  cursor: pointer;
  outline-offset: var(--sys-size-2);
  padding: 0;
  margin-left: var(--sys-size-3);
  white-space: nowrap;;
}

button.link {
  border: none;
  background: none;
  font-family: inherit;
  font-size: inherit;
  height: var(--sys-size-8);
}

devtools-button.help-button {
  top: var(--sys-size-3);
  position: relative;
}

.inline-button {
  padding-left: 1ex;
}

.inline-comment {
  padding-left: 1ex;
  white-space: pre-line;
}

.inline-comment::before {
  content: "(";
}

.inline-comment::after {
  content: ")";
}

.inline-name {
  color: var(--sys-color-token-subtle);
  padding-inline: var(--sys-size-3);
  user-select: none;
  white-space: pre-line;
}

.inline-items {
  display: flex;
}

.inline-items devtools-button {
  flex: 0 0 var(--sys-size-9);
  width: var(--sys-size-9);
  height: var(--sys-size-9);
}

.inline-items .text-ellipsis {
  flex: 0 1 auto;
  min-width: 0;
  padding-left: var(--sys-size-2);
}

.span-cols {
  grid-column-start: span 2;
  margin-left: var(--sys-size-9);
  line-height: var(--sys-size-12);
}

.report-section:has(.link) {
  line-height: var(--sys-size-12);
}

.without-min-width {
  min-width: auto;
}

.bold {
  font-weight: bold;
}

@media (forced-colors: active) {
  .link,
  .devtools-link {
    color: linktext;
    text-decoration-color: linktext;
  }
}

/*# sourceURL=${import.meta.resolve("./frameDetailsReportView.css")} */`;

// ../../front_end/panels/application/OriginTrialTreeView.ts
var OriginTrialTreeView_exports = {};
__export(OriginTrialTreeView_exports, {
  OriginTrialTokenRows: () => OriginTrialTokenRows,
  OriginTrialTreeView: () => OriginTrialTreeView
});
import "../../ui/kit/kit.js";
import "../../ui/legacy/legacy.js";
import "../../ui/components/adorners/adorners.js";
import * as i18n11 from "../../core/i18n/i18n.js";
import * as UI7 from "../../ui/legacy/legacy.js";
import { Directives as Directives2, html as html4, nothing as nothing2, render as render4 } from "../../ui/lit/lit.js";

// gen/front_end/panels/application/originTrialTokenRows.css.js
var originTrialTokenRows_css_default = `/*
 * Copyright 2021 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.content {
  display: grid;
  grid-template-columns: min-content 1fr;
}

.key {
  color: var(--sys-color-token-subtle);
  padding: 0 var(--sys-size-4);
  text-align: right;
  white-space: pre;
}

.value {
  color: var(--sys-color-token-subtle);
  margin-inline-start: 0;
  padding: 0 var(--sys-size-4);
}

.error-text {
  color: var(--sys-color-error-bright);
  font-weight: bold;
}

/*# sourceURL=${import.meta.resolve("./originTrialTokenRows.css")} */`;

// gen/front_end/panels/application/originTrialTreeView.css.js
var originTrialTreeView_css_default = `/*
 * Copyright 2023 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

:host {
  .status-badge {
    border-radius: var(--sys-shape-corner-extra-small);
    padding: var(--sys-size-3);
    background: var(--sys-color-neutral-container);

    & > devtools-icon {
      vertical-align: sub;
    }
  }

  .badge-error {
    --override-adorner-text-color: var(--sys-color-error-bright);
    --override-adorner-border-color: var(--sys-color-error-bright);
  }

  .badge-success {
    --override-adorner-text-color: var(--sys-color-tertiary);
    --override-adorner-border-color: var(--sys-color-tertiary);
  }

  .badge-secondary {
    --override-adorner-text-color: var(--sys-color-token-subtle);
    --override-adorner-border-color: var(--sys-color-token-subtle);
  }

  /* Use mono-space source code font to assist reading of adorner content */
  devtools-adorner {
    font-family: var(--source-code-font-family);
  }

  .token-status-badge {
    display: none;
  }

  [aria-expanded='false'] .token-status-badge {
    display: inline-flex;
  }
}

/*# sourceURL=${import.meta.resolve("./originTrialTreeView.css")} */`;

// ../../front_end/panels/application/OriginTrialTreeView.ts
var { classMap: classMap2 } = Directives2;
var { widget: widget2 } = UI7.Widget;
var UIStrings6 = {
  /**
   * @description Label for the origin field in an origin trial token.
   */
  origin: "Origin",
  /**
   * @description Label for the trial name field in an origin trial token.
   */
  trialName: "Trial name",
  /**
   * @description Label for the expiry time field in an origin trial token.
   */
  expiryTime: "Expiry time",
  /**
   * @description Label for the usage restriction field in an origin trial token.
   */
  usageRestriction: "Usage restriction",
  /**
   * @description Label for the third party field in an origin trial token.
   */
  isThirdParty: "Third party",
  /**
   * @description Label for the subdomain matching field in an origin trial token.
   */
  matchSubDomains: "Subdomain matching",
  /**
   * @description Label for the raw token text in an origin trial token.
   */
  rawTokenText: "Raw token",
  /**
   * @description Label for the token status field in an origin trial token.
   */
  status: "Token status",
  /**
   * @description Label for a token node in the origin trials tree view.
   */
  token: "Token",
  /**
   * @description Label for a badge showing the number of origin trial tokens.
   * @example {2} PH1
   */
  tokens: "{PH1} tokens",
  /**
   * @description Label shown when there are no origin trial tokens in the frame details view of the Application panel.
   */
  noTrialTokens: "No trial tokens"
};
var str_6 = i18n11.i18n.registerUIStrings("panels/application/OriginTrialTreeView.ts", UIStrings6);
var i18nString6 = i18n11.i18n.getLocalizedString.bind(void 0, str_6);
function renderOriginTrialTree(originTrial) {
  const success = originTrial.status === Page.OriginTrialStatus.Enabled;
  return html4`
    <li role="treeitem">
      ${originTrial.trialName}
      <devtools-adorner class="badge-${success ? "success" : "error"}">
        ${originTrial.status}
      </devtools-adorner>
      ${originTrial.tokensWithStatus.length > 1 ? html4`
        <devtools-adorner class="badge-secondary">
          ${i18nString6(UIStrings6.tokens, { PH1: originTrial.tokensWithStatus.length })}
        </devtools-adorner>` : nothing2}
      <ul role="group">
        ${originTrial.tokensWithStatus.length > 1 ? originTrial.tokensWithStatus.map(renderTokenNode) : renderTokenDetailsNodes(originTrial.tokensWithStatus[0])}
      </ul>
    </li>`;
}
function renderTokenNode(token) {
  const success = token.status === Page.OriginTrialTokenStatus.Success;
  return html4`
    <li role="treeitem">
      ${i18nString6(UIStrings6.token)}
      <devtools-adorner class="token-status-badge badge-${success ? "success" : "error"}">
        ${token.status}
      </devtools-adorner>
      <ul role="group">
        ${renderTokenDetailsNodes(token)}
      </ul>
    </li>`;
}
function renderTokenDetails(token) {
  return html4`
    <li role="treeitem">
      ${widget2(OriginTrialTokenRows, { data: token })}
    </li>`;
}
function renderTokenDetailsNodes(token) {
  return html4`
    ${renderTokenDetails(token)}
    ${renderRawTokenTextNode(token.rawTokenText)}
  `;
}
function renderRawTokenTextNode(tokenText) {
  return html4`
    <li role="treeitem">
      ${i18nString6(UIStrings6.rawTokenText)}
      <ul role="group">
        <li role="treeitem">
          <div style="overflow-wrap: break-word;">
            ${tokenText}
          </div>
        </li>
      </ul>
    </li>`;
}
var ROWS_DEFAULT_VIEW = (input, _output, target) => {
  const success = input.tokenWithStatus.status === Page.OriginTrialTokenStatus.Success;
  render4(html4`
    <style>
      ${originTrialTokenRows_css_default}
      ${originTrialTreeView_css_default}
    </style>
    <div class="content">
      <div class="key">${i18nString6(UIStrings6.status)}</div>
      <div class="value">
        <devtools-adorner class="badge-${success ? "success" : "error"}">
          ${input.tokenWithStatus.status}
        </devtools-adorner>
      </div>
      ${input.parsedTokenDetails.map((field) => html4`
        <div class="key">${field.name}</div>
        <div class="value">
          <div class=${classMap2({ "error-text": Boolean(field.value.hasError) })}>
            ${field.value.text}
          </div>
        </div>
      `)}
    </div>`, target);
};
var OriginTrialTokenRows = class extends UI7.Widget.Widget {
  #view;
  #tokenWithStatus = null;
  #parsedTokenDetails = [];
  #dateFormatter = new Intl.DateTimeFormat(
    i18n11.DevToolsLocale.DevToolsLocale.instance().locale,
    { dateStyle: "long", timeStyle: "long" }
  );
  constructor(element, view = ROWS_DEFAULT_VIEW) {
    super(element, { useShadowDom: true });
    this.#view = view;
  }
  set data(data) {
    this.#tokenWithStatus = data;
    this.#setTokenFields();
  }
  connectedCallback() {
    this.requestUpdate();
  }
  #setTokenFields() {
    if (!this.#tokenWithStatus?.parsedToken) {
      return;
    }
    this.#parsedTokenDetails = [
      {
        name: i18nString6(UIStrings6.origin),
        value: {
          text: this.#tokenWithStatus.parsedToken.origin,
          hasError: this.#tokenWithStatus.status === Page.OriginTrialTokenStatus.WrongOrigin
        }
      },
      {
        name: i18nString6(UIStrings6.expiryTime),
        value: {
          text: this.#dateFormatter.format(this.#tokenWithStatus.parsedToken.expiryTime * 1e3),
          hasError: this.#tokenWithStatus.status === Page.OriginTrialTokenStatus.Expired
        }
      },
      {
        name: i18nString6(UIStrings6.usageRestriction),
        value: { text: this.#tokenWithStatus.parsedToken.usageRestriction }
      },
      {
        name: i18nString6(UIStrings6.isThirdParty),
        value: { text: this.#tokenWithStatus.parsedToken.isThirdParty.toString() }
      },
      {
        name: i18nString6(UIStrings6.matchSubDomains),
        value: { text: this.#tokenWithStatus.parsedToken.matchSubDomains.toString() }
      }
    ];
    if (this.#tokenWithStatus.status === Page.OriginTrialTokenStatus.UnknownTrial) {
      this.#parsedTokenDetails = [
        {
          name: i18nString6(UIStrings6.trialName),
          value: { text: this.#tokenWithStatus.parsedToken.trialName }
        },
        ...this.#parsedTokenDetails
      ];
    }
    this.requestUpdate();
  }
  performUpdate() {
    if (!this.#tokenWithStatus) {
      return;
    }
    const viewInput = {
      tokenWithStatus: this.#tokenWithStatus,
      parsedTokenDetails: this.#parsedTokenDetails
    };
    this.#view(viewInput, void 0, this.contentElement);
  }
};
var DEFAULT_VIEW3 = (input, _output, target) => {
  if (!input.trials.length) {
    render4(html4`
      <span class="status-badge">
        <devtools-icon class="medium" name="clear"></devtools-icon>
        <span>${i18nString6(UIStrings6.noTrialTokens)}</span>
      </span>`, target);
    return;
  }
  render4(html4`
    <style>${originTrialTreeView_css_default}</style>
    <devtools-tree .template=${html4`
      <style>${originTrialTreeView_css_default}</style>
      <ul role="tree">
        ${input.trials.map(renderOriginTrialTree)}
      </ul>
    `}>
    </devtools-tree>
  `, target);
};
var OriginTrialTreeView = class extends UI7.Widget.Widget {
  #data = { trials: [] };
  #view;
  constructor(element, view = DEFAULT_VIEW3) {
    super(element, { useShadowDom: true });
    this.#view = view;
  }
  set data(data) {
    this.#data = data;
    this.requestUpdate();
  }
  performUpdate() {
    this.#view(this.#data, void 0, this.contentElement);
  }
};

// ../../front_end/panels/application/FrameDetailsView.ts
var { widget: widget3 } = UI8.Widget;
var UIStrings7 = {
  /**
   * @description Section header for debugging information in the frame details view.
   */
  additionalInformation: "More information",
  /**
   * @description Explanation for why the debugging information section is shown in the frame details view.
   */
  thisAdditionalDebugging: 'This debugging information is shown because the "Protocol Monitor" experiment is enabled',
  /**
   * @description Field label for the frame ID in the frame details view.
   */
  frameId: "Frame ID",
  /**
   * @description Section header for document details in the frame details view.
   */
  document: "Document",
  /**
   * @description Field label for the URL in the frame details view.
   */
  url: "URL",
  /**
   * @description Tooltip for the button to open the URL in the Sources panel.
   */
  clickToOpenInSourcesPanel: "Click to open in Sources panel",
  /**
   * @description Tooltip for the button to open the URL in the Network panel.
   */
  clickToOpenInNetworkPanel: "Click to open in Network panel",
  /**
   * @description Field label for an unreachable URL in the frame details view.
   */
  unreachableUrl: "Unreachable URL",
  /**
   * @description Tooltip for the button to filter by frame in the Network panel.
   */
  clickToOpenInNetworkPanelMight: "Click to open in Network panel (might require page reload)",
  /**
   * @description Field label for the origin of a URL in the frame details view.
   */
  origin: "Origin",
  /**
   * @description Field label for the owner DOM element of the frame in the frame details view.
   */
  ownerElement: "Owner element",
  /**
   * @description Field label for the ad status in the frame details view.
   */
  adStatus: "Ad status",
  /**
   * @description Description explaining that this frame is the root frame of an ad in the frame details view.
   */
  rootDescription: "This frame has been identified as the root frame of an ad",
  /**
   * @description Value for the root ad frame type in the frame details view.
   */
  root: "root",
  /**
   * @description Description explaining that this frame is a child frame of an ad in the frame details view.
   */
  childDescription: "This frame has been identified as a child frame of an ad",
  /**
   * @description Value for the child ad frame type in the frame details view.
   */
  child: "child",
  /**
   * @description Section header for security and isolation in the frame details view.
   */
  securityIsolation: "Security & isolation",
  /**
   * @description Section header for Content Security Policy in the frame details view.
   */
  contentSecurityPolicy: "Content Security Policy (CSP)",
  /**
   * @description Field label indicating whether the frame is a secure context in the frame details view.
   */
  secureContext: "Secure context",
  /**
   * @description Value indicating affirmative status in the frame details view.
   */
  yes: "Yes",
  /**
   * @description Value indicating negative status in the frame details view.
   */
  no: "No",
  /**
   * @description Field label indicating whether the frame is cross-origin isolated in the frame details view.
   */
  crossoriginIsolated: "Cross-origin isolated",
  /**
   * @description Explanatory text indicating that localhost is always a secure context in the frame details view.
   */
  localhostIsAlwaysASecureContext: "`Localhost` is always a secure context",
  /**
   * @description Explanatory text indicating that a frame ancestor is an insecure context in the frame details view.
   */
  aFrameAncestorIsAnInsecure: "A frame ancestor is an insecure context",
  /**
   * @description Explanatory text indicating that the frame's scheme is insecure in the frame details view.
   */
  theFramesSchemeIsInsecure: "The frame\u2019s scheme is insecure",
  /**
   * @description Label prefix for the reporting endpoint in the security & isolation section of the frame details view.
   */
  reportingTo: "reporting to",
  /**
   * @description Section header for API availability in the frame details view.
   */
  apiAvailability: "API availability",
  /**
   * @description Explanation of why cross-origin isolation is needed for certain APIs in the frame details view.
   */
  availabilityOfCertainApisDepends: "Availability of certain APIs depends on the document being cross-origin isolated",
  /**
   * @description Status indicating that SharedArrayBuffer is available and transferable in the frame details view.
   */
  availableTransferable: "available, transferable",
  /**
   * @description Status indicating that SharedArrayBuffer is available but not transferable in the frame details view.
   */
  availableNotTransferable: "available, not transferable",
  /**
   * @description Status indicating that a feature is unavailable in the frame details view.
   */
  unavailable: "unavailable",
  /**
   * @description Tooltip explaining that the SharedArrayBuffer constructor is available and SABs can be transferred via postMessage in the frame details view.
   */
  sharedarraybufferConstructorIs: "`SharedArrayBuffer` constructor is available and `SABs` can be transferred via `postMessage`",
  /**
   * @description Tooltip explaining that the SharedArrayBuffer constructor is available but SABs cannot be transferred via postMessage in the frame details view.
   */
  sharedarraybufferConstructorIsAvailable: "`SharedArrayBuffer` constructor is available but `SABs` can\u2019t be transferred via `postMessage`",
  /**
   * @description Warning indicating that a feature will require a cross-origin isolated context in the future in the frame details view.
   */
  willRequireCrossoriginIsolated: "\u26A0\uFE0F will require cross-origin isolated context in the future",
  /**
   * @description Status explanation indicating that a feature requires a cross-origin isolated context in the frame details view.
   */
  requiresCrossoriginIsolated: "requires cross-origin isolated context",
  /**
   * @description Explanation that SharedArrayBuffer transfer requires enabling the permission policy in the frame details view.
   */
  transferRequiresCrossoriginIsolatedPermission: "`SharedArrayBuffer` transfer requires enabling the permission policy:",
  /**
   * @description Status indicating that a feature is available in the frame details view.
   */
  available: "available",
  /**
   * @description Tooltip indicating that the performance.measureUserAgentSpecificMemory() API is available in the frame details view.
   */
  thePerformanceAPI: "The `performance.measureUserAgentSpecificMemory()` API is available",
  /**
   * @description Tooltip indicating that the performance.measureUserAgentSpecificMemory() API is not available in the frame details view.
   */
  thePerformancemeasureuseragentspecificmemory: "The `performance.measureUserAgentSpecificMemory()` API isn\u2019t available",
  /**
   * @description Field label for the measure memory API in the frame details view.
   */
  measureMemory: "Measure memory",
  /**
   * @description Link text to open documentation in the frame details view.
   */
  learnMore: "Learn more",
  /**
   * @description Field label for the stack trace showing where the frame was created in the frame details view.
   */
  creationStackTrace: "Frame creation `stack trace`",
  /**
   * @description Tooltip explaining that the stack trace shows where the frame was created in the frame details view.
   */
  creationStackTraceExplanation: "This frame was created programmatically. The `stack trace` shows where this happened.",
  /**
   * @description Tooltip explaining that this frame is considered an ad because its parent frame is an ad in the frame details view.
   */
  parentIsAdExplanation: "This frame is considered an ad frame because its parent frame is an ad frame",
  /**
   * @description Tooltip explaining that this frame is considered an ad because its main document is an ad resource in the frame details view.
   */
  matchedBlockingRuleExplanation: "This frame is considered an ad frame because its current (or previous) main document is an ad resource",
  /**
   * @description Tooltip explaining that this frame is considered an ad because an ad script was in the stack when it was created in the frame details view.
   */
  createdByAdScriptExplanation: "An ad script was in the `(async) stack` when this frame was created. Examining the creation `stack trace` of this frame might provide more insight.",
  /**
   * @description Field label for the ad script ancestry that led to the frame creation in the frame details view.
   */
  creatorAdScriptAncestry: "Creator ad script ancestry",
  /**
   * @description Field label for the filterlist rule that identified the root script as an ad in the frame details view.
   */
  rootScriptFilterlistRule: "Root script filterlist rule",
  /**
   * @description Value indicating the absence of a value in the frame details view.
   */
  none: "None",
  /**
   * @description Explanation of origin trials in the origin trials section of the frame details view.
   */
  originTrialsExplanation: "Origin trials give you access to a new or experimental feature",
  /**
   * @description Section header in the Frame Details view for the words that the document added to its spell check
   * custom dictionary (https://github.com/Igalia/explainers/tree/main/spell-check-dictionary).
   */
  spellCheckCustomDictionary: "Spell check custom dictionary",
  /**
   * @description Explanation of the spell check custom dictionary section in the Frame Details view
   */
  spellCheckCustomDictionaryExplanation: "Words added with `document.spellCheckCustomDictionary.addWords()`. The spell checker doesn\u2019t flag them in this document.",
  /**
   * @description Label for the list of words in the spell check custom dictionary section of the Frame Details view
   */
  words: "Words",
  /**
   * @description Accessible label for a button that reloads the words in the spell check custom dictionary section
   */
  refreshSpellCheckCustomDictionary: "Refresh spell check custom dictionary"
};
var str_7 = i18n13.i18n.registerUIStrings("panels/application/FrameDetailsView.ts", UIStrings7);
var i18nString7 = i18n13.i18n.getLocalizedString.bind(void 0, str_7);
var DEFAULT_VIEW4 = (input, _output, target) => {
  if (!input.frame) {
    return;
  }
  render5(html5`
    <style>${frameDetailsReportView_css_default}</style>
    <devtools-report .data=${{ reportTitle: input.frame.displayName() }}
    jslog=${VisualLogging3.pane("frames")}>
      ${renderDocumentSection(input)}
      ${renderIsolationSection(input)}
      ${renderApiAvailabilitySection(input.frame)}
      ${renderOriginTrial(input.trials)}
      ${renderSpellCheckCustomDictionary(input.spellCheckCustomDictionaryWords, input.onRefreshSpellCheckCustomDictionary)}
      ${input.permissionsPolicies ? widget3(ApplicationComponents4.PermissionsPolicySection.PermissionsPolicySection, {
    policies: input.permissionsPolicies,
    showDetails: false
  }) : nothing3}
      ${input.protocolMonitorExperimentEnabled ? renderAdditionalInfoSection(input.frame) : nothing3}
    </devtools-report>
  `, target);
};
function renderOriginTrial(trials) {
  if (!trials) {
    return nothing3;
  }
  const data = { trials };
  return html5`
    <devtools-report-section-header>
      ${i18n13.i18n.lockedString("Origin trials")}
    </devtools-report-section-header>
    <devtools-report-section>
      <span class="report-section">
        ${i18nString7(UIStrings7.originTrialsExplanation)}
        <devtools-link href="https://developer.chrome.com/docs/web-platform/origin-trials/" class="link"
                jslogcontext="learn-more.origin-trials">
          ${i18nString7(UIStrings7.learnMore)}
        </devtools-link>
      </span>
    </devtools-report-section>
    <devtools-widget class="span-cols" ${widget3(OriginTrialTreeView, { data })}>
    </devtools-widget>
    <devtools-report-divider></devtools-report-divider>`;
}
function renderSpellCheckCustomDictionary(words, onRefresh) {
  if (!words.length) {
    return nothing3;
  }
  const rows = words.map((word) => html5`<div>${word}</div>`);
  return html5`
    <devtools-report-section-header>
      ${i18nString7(UIStrings7.spellCheckCustomDictionary)}
    </devtools-report-section-header>
    <devtools-report-section>
      <span class="report-section">
        ${i18nString7(UIStrings7.spellCheckCustomDictionaryExplanation)}
      </span>
    </devtools-report-section>
    <devtools-report-key>${i18nString7(UIStrings7.words)}</devtools-report-key>
    <devtools-report-value class="spell-check-custom-dictionary-list"
        jslog=${VisualLogging3.section("spell-check-custom-dictionary")}>
      <div class="inline-items">
        <devtools-expandable-list .data=${{ rows, title: i18nString7(UIStrings7.words) }}>
        </devtools-expandable-list>
        <devtools-button
          .iconName=${"refresh"}
          .accessibleLabel=${i18nString7(UIStrings7.refreshSpellCheckCustomDictionary)}
          .variant=${Buttons3.Button.Variant.ICON}
          .size=${Buttons3.Button.Size.SMALL}
          @click=${onRefresh}
          jslog=${VisualLogging3.action("refresh").track({ click: true })}
        ></devtools-button>
      </div>
    </devtools-report-value>
    <devtools-report-divider></devtools-report-divider>`;
}
function renderDocumentSection(input) {
  if (!input.frame) {
    return nothing3;
  }
  return html5`
      <devtools-report-section-header>${i18nString7(UIStrings7.document)}</devtools-report-section-header>
      <devtools-report-key>${i18nString7(UIStrings7.url)}</devtools-report-key>
      <devtools-report-value>
        <div class="inline-items">
          ${!input.frame?.unreachableUrl() ? renderSourcesLinkForURL(input.onRevealInSources) : nothing3}
          ${input.onRevealInNetwork ? renderNetworkLinkForURL(input.onRevealInNetwork) : nothing3}
          <div class="text-ellipsis" title=${input.frame.url}>${input.frame.url}</div>
        </div>
      </devtools-report-value>
      ${maybeRenderUnreachableURL(input.frame?.unreachableUrl())}
      ${maybeRenderOrigin(input.frame?.securityOrigin())}
      ${renderOwnerElement(input.linkTargetDOMNode)}
      ${maybeRenderCreationStacktrace(input.creationStackTrace)}
      ${maybeRenderAdStatus(input.frame?.adFrameType(), input.frame?.adFrameStatus())}
      ${maybeRenderCreatorAdScriptAncestry(input.frame?.adFrameType(), input.target, input.adScriptAncestry)}
      <devtools-report-divider></devtools-report-divider>`;
}
function renderSourcesLinkForURL(onRevealInSources) {
  return ApplicationComponents4.PermissionsPolicySection.renderIconLink(
    "label",
    i18nString7(UIStrings7.clickToOpenInSourcesPanel),
    onRevealInSources,
    "reveal-in-sources"
  );
}
function renderNetworkLinkForURL(onRevealInNetwork) {
  return ApplicationComponents4.PermissionsPolicySection.renderIconLink(
    "arrow-up-down-circle",
    i18nString7(UIStrings7.clickToOpenInNetworkPanel),
    onRevealInNetwork,
    "reveal-in-network"
  );
}
function maybeRenderUnreachableURL(unreachableUrl) {
  if (!unreachableUrl) {
    return nothing3;
  }
  return html5`
      <devtools-report-key>${i18nString7(UIStrings7.unreachableUrl)}</devtools-report-key>
      <devtools-report-value>
        <div class="inline-items">
          ${renderNetworkLinkForUnreachableURL(unreachableUrl)}
          <div class="text-ellipsis" title=${unreachableUrl}>${unreachableUrl}</div>
        </div>
      </devtools-report-value>
    `;
}
function renderNetworkLinkForUnreachableURL(unreachableUrlString) {
  const unreachableUrl = Common5.ParsedURL.ParsedURL.fromString(unreachableUrlString);
  if (unreachableUrl) {
    return ApplicationComponents4.PermissionsPolicySection.renderIconLink(
      "arrow-up-down-circle",
      i18nString7(UIStrings7.clickToOpenInNetworkPanelMight),
      () => {
        void Common5.Revealer.reveal(NetworkForward.UIFilter.UIRequestFilter.filters([
          {
            filterType: NetworkForward.UIFilter.FilterType.Domain,
            filterValue: unreachableUrl.domain()
          },
          {
            filterType: null,
            filterValue: unreachableUrl.path
          }
        ]));
      },
      "unreachable-url.reveal-in-network"
    );
  }
  return nothing3;
}
function maybeRenderOrigin(securityOrigin) {
  if (securityOrigin && !securityOrigin.isOpaque()) {
    const originString = securityOrigin.siteId();
    return html5`
        <devtools-report-key>${i18nString7(UIStrings7.origin)}</devtools-report-key>
        <devtools-report-value>
          <div class="text-ellipsis" title=${originString}>${originString}</div>
        </devtools-report-value>
      `;
  }
  return nothing3;
}
function renderOwnerElement(linkTargetDOMNode) {
  if (linkTargetDOMNode) {
    return html5`
        <devtools-report-key>${i18nString7(UIStrings7.ownerElement)}</devtools-report-key>
        <devtools-report-value class="without-min-width">
          <div class="inline-items">
            ${widget3(PanelCommon.DOMLinkifier.DOMNodeLink, { node: linkTargetDOMNode })}
          </div>
        </devtools-report-value>
      `;
  }
  return nothing3;
}
function maybeRenderCreationStacktrace(stackTrace) {
  if (stackTrace) {
    return html5`
        <devtools-report-key title=${i18nString7(UIStrings7.creationStackTraceExplanation)}>${i18nString7(UIStrings7.creationStackTrace)}</devtools-report-key>
        <devtools-report-value jslog=${VisualLogging3.section("frame-creation-stack-trace")}>
          ${widget3(
      Components2.JSPresentationUtils.StackTracePreviewContent,
      { stackTrace, options: { expandable: true } }
    )}
        </devtools-report-value>
      `;
  }
  return nothing3;
}
function getAdFrameTypeStrings(type) {
  switch (type) {
    case Page.AdFrameType.Child:
      return { value: i18nString7(UIStrings7.child), description: i18nString7(UIStrings7.childDescription) };
    case Page.AdFrameType.Root:
      return { value: i18nString7(UIStrings7.root), description: i18nString7(UIStrings7.rootDescription) };
  }
}
function getAdFrameExplanationString(explanation) {
  switch (explanation) {
    case Page.AdFrameExplanation.CreatedByAdScript:
      return i18nString7(UIStrings7.createdByAdScriptExplanation);
    case Page.AdFrameExplanation.MatchedBlockingRule:
      return i18nString7(UIStrings7.matchedBlockingRuleExplanation);
    case Page.AdFrameExplanation.ParentIsAd:
      return i18nString7(UIStrings7.parentIsAdExplanation);
  }
}
function maybeRenderAdStatus(adFrameType, adFrameStatus) {
  if (adFrameType === void 0 || adFrameType === Page.AdFrameType.None) {
    return nothing3;
  }
  const typeStrings = getAdFrameTypeStrings(adFrameType);
  const rows = [html5`<div title=${typeStrings.description}>${typeStrings.value}</div>`];
  for (const explanation of adFrameStatus?.explanations || []) {
    rows.push(html5`<div>${getAdFrameExplanationString(explanation)}</div>`);
  }
  return html5`
      <devtools-report-key>${i18nString7(UIStrings7.adStatus)}</devtools-report-key>
      <devtools-report-value class="ad-status-list" jslog=${VisualLogging3.section("ad-status")}>
        <devtools-expandable-list .data=${{ rows, title: i18nString7(UIStrings7.adStatus) }}>
        </devtools-expandable-list>
      </devtools-report-value>`;
}
function maybeRenderCreatorAdScriptAncestry(adFrameType, target, adScriptAncestry) {
  if (adFrameType === Page.AdFrameType.None) {
    return nothing3;
  }
  if (!target || !adScriptAncestry || adScriptAncestry.ancestryChain.length === 0) {
    return nothing3;
  }
  const rows = adScriptAncestry.ancestryChain.map((adScriptId) => {
    return html5`<div>
      ${widget3(
      Components2.Linkifier.ScriptLocationLink,
      { target, scriptId: adScriptId.scriptId, options: { jslogContext: "ad-script" } }
    )}
    </div>`;
  });
  const shouldRenderFilterlistRule = adScriptAncestry.rootScriptFilterlistRule !== void 0;
  return html5`
      <devtools-report-key>${i18nString7(UIStrings7.creatorAdScriptAncestry)}</devtools-report-key>
      <devtools-report-value class="creator-ad-script-ancestry-list" jslog=${VisualLogging3.section("creator-ad-script-ancestry")}>
        <devtools-expandable-list .data=${{ rows, title: i18nString7(UIStrings7.creatorAdScriptAncestry) }}>
        </devtools-expandable-list>
      </devtools-report-value>
      ${shouldRenderFilterlistRule ? html5`
        <devtools-report-key>${i18nString7(UIStrings7.rootScriptFilterlistRule)}</devtools-report-key>
        <devtools-report-value jslog=${VisualLogging3.section("root-script-filterlist-rule")}>${adScriptAncestry.rootScriptFilterlistRule}</devtools-report-value>
      ` : nothing3}
    `;
}
function renderIsolationSection(input) {
  if (!input.frame) {
    return nothing3;
  }
  return html5`
      <devtools-report-section-header>${i18nString7(UIStrings7.securityIsolation)}</devtools-report-section-header>
      <devtools-report-key>${i18nString7(UIStrings7.secureContext)}</devtools-report-key>
      <devtools-report-value>
        ${input.frame.isSecureContext() ? i18nString7(UIStrings7.yes) : i18nString7(UIStrings7.no)}\xA0${maybeRenderSecureContextExplanation(input.frame)}
      </devtools-report-value>
      <devtools-report-key>${i18nString7(UIStrings7.crossoriginIsolated)}</devtools-report-key>
      <devtools-report-value>
        ${input.frame.isCrossOriginIsolated() ? i18nString7(UIStrings7.yes) : i18nString7(UIStrings7.no)}
      </devtools-report-value>
      ${maybeRenderCoopCoepCSPStatus(input.securityIsolationInfo)}
      <devtools-report-divider></devtools-report-divider>
    `;
}
function maybeRenderSecureContextExplanation(frame) {
  const explanation = getSecureContextExplanation(frame);
  if (explanation) {
    return html5`<span class="inline-comment">${explanation}</span>`;
  }
  return nothing3;
}
function getSecureContextExplanation(frame) {
  switch (frame?.getSecureContextType()) {
    case Page.SecureContextType.Secure:
      return null;
    case Page.SecureContextType.SecureLocalhost:
      return i18nString7(UIStrings7.localhostIsAlwaysASecureContext);
    case Page.SecureContextType.InsecureAncestor:
      return i18nString7(UIStrings7.aFrameAncestorIsAnInsecure);
    case Page.SecureContextType.InsecureScheme:
      return i18nString7(UIStrings7.theFramesSchemeIsInsecure);
  }
  return null;
}
function maybeRenderCoopCoepCSPStatus(info) {
  if (info) {
    return html5`
          ${maybeRenderCrossOriginStatus(
      info.coep,
      i18n13.i18n.lockedString("Cross-Origin Embedder Policy (COEP)"),
      Network.CrossOriginEmbedderPolicyValue.None
    )}
          ${maybeRenderCrossOriginStatus(
      info.coop,
      i18n13.i18n.lockedString("Cross-Origin Opener Policy (COOP)"),
      Network.CrossOriginOpenerPolicyValue.UnsafeNone
    )}
          ${renderCSPSection(info.csp)}
        `;
  }
  return nothing3;
}
function maybeRenderCrossOriginStatus(info, policyName, noneValue) {
  if (!info) {
    return nothing3;
  }
  function crossOriginValueToString(value) {
    switch (value) {
      case Network.CrossOriginEmbedderPolicyValue.Credentialless:
        return "credentialless";
      case Network.CrossOriginEmbedderPolicyValue.None:
        return "none";
      case Network.CrossOriginEmbedderPolicyValue.RequireCorp:
        return "require-corp";
      case Network.CrossOriginOpenerPolicyValue.NoopenerAllowPopups:
        return "noopenener-allow-popups";
      case Network.CrossOriginOpenerPolicyValue.SameOrigin:
        return "same-origin";
      case Network.CrossOriginOpenerPolicyValue.SameOriginAllowPopups:
        return "same-origin-allow-popups";
      case Network.CrossOriginOpenerPolicyValue.SameOriginPlusCoep:
        return "same-origin-plus-coep";
      case Network.CrossOriginOpenerPolicyValue.RestrictProperties:
        return "restrict-properties";
      case Network.CrossOriginOpenerPolicyValue.RestrictPropertiesPlusCoep:
        return "restrict-properties-plus-coep";
      case Network.CrossOriginOpenerPolicyValue.UnsafeNone:
        return "unsafe-none";
    }
  }
  const isEnabled = info.value !== noneValue;
  const isReportOnly = !isEnabled && info.reportOnlyValue !== noneValue;
  const endpoint = isEnabled ? info.reportingEndpoint : info.reportOnlyReportingEndpoint;
  return html5`
      <devtools-report-key>${policyName}</devtools-report-key>
      <devtools-report-value>
        ${crossOriginValueToString(isEnabled ? info.value : info.reportOnlyValue)}
        ${isReportOnly ? html5`<span class="inline-comment">report-only</span>` : nothing3}
        ${endpoint ? html5`<span class="inline-name">${i18nString7(UIStrings7.reportingTo)}</span>${endpoint}` : nothing3}
      </devtools-report-value>
    `;
}
function renderEffectiveDirectives(directives) {
  const parsedDirectives = new CspEvaluator.CspParser.CspParser(directives).csp.directives;
  const result = [];
  for (const directive in parsedDirectives) {
    result.push(html5`
          <div>
            <span class="bold">${directive}</span>
            ${": " + parsedDirectives[directive]?.join(", ")}
          </div>`);
  }
  return result;
}
function renderSingleCSP(cspInfo, divider) {
  return html5`
      <devtools-report-key>
        ${cspInfo.isEnforced ? i18n13.i18n.lockedString("Content-Security-Policy") : html5`
          ${i18n13.i18n.lockedString("Content-Security-Policy-Report-Only")}
          <devtools-button
            .iconName=${"help"}
            class='help-button'
            .accessibleLabel=${i18nString7(UIStrings7.learnMore)}
            .variant=${Buttons3.Button.Variant.ICON}
            .size=${Buttons3.Button.Size.SMALL}
            @click=${() => {
    UIHelpers.openInNewTab("https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Content-Security-Policy-Report-Only");
  }}
            jslog=${VisualLogging3.link("learn-more.csp-report-only").track({ click: true })}
            ></devtools-button>`}
      </devtools-report-key>
      <devtools-report-value>
        ${cspInfo.source === Network.ContentSecurityPolicySource.HTTP ? i18n13.i18n.lockedString("HTTP header") : i18n13.i18n.lockedString("Meta tag")}
        ${renderEffectiveDirectives(cspInfo.effectiveDirectives)}
      </devtools-report-value>
      ${divider ? html5`<devtools-report-divider class="subsection-divider"></devtools-report-divider>` : nothing3}
    `;
}
function renderCSPSection(cspInfos) {
  return html5`
      <devtools-report-divider></devtools-report-divider>
      <devtools-report-section-header>
        ${i18nString7(UIStrings7.contentSecurityPolicy)}
      </devtools-report-section-header>
      ${cspInfos?.length ? cspInfos.map((cspInfo, index) => renderSingleCSP(cspInfo, index < cspInfos?.length - 1)) : html5`
        <devtools-report-key>
          ${i18n13.i18n.lockedString("Content-Security-Policy")}
        </devtools-report-key>
        <devtools-report-value>
          ${i18nString7(UIStrings7.none)}
        </devtools-report-value>
      `}
    `;
}
function renderApiAvailabilitySection(frame) {
  if (!frame) {
    return nothing3;
  }
  return html5`
      <devtools-report-section-header>
        ${i18nString7(UIStrings7.apiAvailability)}
      </devtools-report-section-header>
      <devtools-report-section>
        <span class="report-section">
          ${i18nString7(UIStrings7.availabilityOfCertainApisDepends)}
          <devtools-link
            href="https://web.dev/why-coop-coep/" class="link"
            jslogcontext="learn-more.coop-coep">
            ${i18nString7(UIStrings7.learnMore)}
          </devtools-link>
        </span>
      </devtools-report-section>
      ${renderSharedArrayBufferAvailability(frame)}
      ${renderMeasureMemoryAvailability(frame)}
      <devtools-report-divider></devtools-report-divider>`;
}
function renderSharedArrayBufferAvailability(frame) {
  if (frame) {
    const features = frame.getGatedAPIFeatures();
    if (features) {
      let renderHint2 = function(frame2) {
        switch (frame2.getCrossOriginIsolatedContextType()) {
          case Page.CrossOriginIsolatedContextType.Isolated:
            return nothing3;
          case Page.CrossOriginIsolatedContextType.NotIsolated:
            if (sabAvailable) {
              return html5`
                  <span class="inline-comment">
                    ${i18nString7(UIStrings7.willRequireCrossoriginIsolated)}
                  </span>`;
            }
            return html5`<span class="inline-comment">${i18nString7(UIStrings7.requiresCrossoriginIsolated)}</span>`;
          case Page.CrossOriginIsolatedContextType.NotIsolatedFeatureDisabled:
            if (!sabTransferAvailable) {
              return html5`
                  <span class="inline-comment">
                    ${i18nString7(UIStrings7.transferRequiresCrossoriginIsolatedPermission)}
                    <code> cross-origin-isolated</code>
                  </span>`;
            }
            break;
        }
        return nothing3;
      };
      var renderHint = renderHint2;
      const sabAvailable = features.includes(Page.GatedAPIFeatures.SharedArrayBuffers);
      const sabTransferAvailable = sabAvailable && features.includes(Page.GatedAPIFeatures.SharedArrayBuffersTransferAllowed);
      const availabilityText = sabTransferAvailable ? i18nString7(UIStrings7.availableTransferable) : sabAvailable ? i18nString7(UIStrings7.availableNotTransferable) : i18nString7(UIStrings7.unavailable);
      const tooltipText = sabTransferAvailable ? i18nString7(UIStrings7.sharedarraybufferConstructorIs) : sabAvailable ? i18nString7(UIStrings7.sharedarraybufferConstructorIsAvailable) : "";
      return html5`
          <devtools-report-key>SharedArrayBuffers</devtools-report-key>
          <devtools-report-value title=${tooltipText}>
            ${availabilityText}\xA0${renderHint2(frame)}
          </devtools-report-value>
        `;
    }
  }
  return nothing3;
}
function renderMeasureMemoryAvailability(frame) {
  if (frame) {
    const measureMemoryAvailable = frame.isCrossOriginIsolated();
    const availabilityText = measureMemoryAvailable ? i18nString7(UIStrings7.available) : i18nString7(UIStrings7.unavailable);
    const tooltipText = measureMemoryAvailable ? i18nString7(UIStrings7.thePerformanceAPI) : i18nString7(UIStrings7.thePerformancemeasureuseragentspecificmemory);
    return html5`
        <devtools-report-key>${i18nString7(UIStrings7.measureMemory)}</devtools-report-key>
        <devtools-report-value>
          <span title=${tooltipText}>${availabilityText}</span>\xA0<devtools-link class="link" href="https://web.dev/monitor-total-page-memory-usage/" jslogcontext="learn-more.monitor-memory-usage">${i18nString7(UIStrings7.learnMore)}</devtools-link>
        </devtools-report-value>
      `;
  }
  return nothing3;
}
function renderAdditionalInfoSection(frame) {
  if (!frame) {
    return nothing3;
  }
  return html5`
      <devtools-report-section-header
        title=${i18nString7(UIStrings7.thisAdditionalDebugging)}
      >${i18nString7(UIStrings7.additionalInformation)}</devtools-report-section-header>
      <devtools-report-key>${i18nString7(UIStrings7.frameId)}</devtools-report-key>
      <devtools-report-value>
        <div class="text-ellipsis" title=${frame.id}>${frame.id}</div>
      </devtools-report-value>
      <devtools-report-divider></devtools-report-divider>
    `;
}
var FrameDetailsReportView = class extends UI8.Widget.Widget {
  #frame;
  #target = null;
  #creationStackTrace = null;
  #securityIsolationInfo = null;
  #linkTargetDOMNode = null;
  #trials = null;
  #protocolMonitorExperimentEnabled = false;
  #permissionsPolicies = null;
  #linkifier = new Components2.Linkifier.Linkifier();
  #adScriptAncestry = null;
  #spellCheckCustomDictionaryWords = [];
  #view;
  constructor(element, view = DEFAULT_VIEW4) {
    super(element, { useShadowDom: true });
    this.#protocolMonitorExperimentEnabled = Root.Runtime.experiments.isEnabled(Root.ExperimentNames.ExperimentName.PROTOCOL_MONITOR);
    this.#view = view;
  }
  set frame(frame) {
    this.#frame = frame;
    void this.#frame.getPermissionsPolicyState().then((permissionsPolicies) => {
      this.#permissionsPolicies = permissionsPolicies;
      this.requestUpdate();
    });
    const { creationStackTrace: rawCreationStackTrace, creationStackTraceTarget: creationTarget } = frame.getCreationStackTraceData();
    if (rawCreationStackTrace) {
      void Bindings2.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance().createStackTraceFromProtocolRuntime(rawCreationStackTrace, creationTarget).then((creationStackTrace) => {
        this.#creationStackTrace = creationStackTrace;
        this.requestUpdate();
      });
    }
    const networkManager = frame.resourceTreeModel().target().model(SDK7.NetworkManager.NetworkManager);
    void networkManager?.getSecurityIsolationStatus(frame.id).then((securityIsolationInfo) => {
      this.#securityIsolationInfo = securityIsolationInfo;
      this.requestUpdate();
    });
    void frame.getOwnerDOMNodeOrDocument().then((linkTargetDOMNode) => {
      this.#linkTargetDOMNode = linkTargetDOMNode;
      this.requestUpdate();
    });
    void frame.getOriginTrials().then((trials) => {
      this.#trials = trials;
      this.requestUpdate();
    });
    this.#spellCheckCustomDictionaryWords = [];
    this.#refreshSpellCheckCustomDictionary();
    this.requestUpdate();
  }
  wasShown() {
    super.wasShown();
    this.#refreshSpellCheckCustomDictionary();
  }
  #refreshSpellCheckCustomDictionary() {
    const frame = this.#frame;
    if (!frame) {
      return;
    }
    void frame.getSpellCheckCustomDictionary().then((words) => {
      if (frame !== this.#frame) {
        return;
      }
      this.#spellCheckCustomDictionaryWords = words;
      this.requestUpdate();
    });
  }
  get frame() {
    return this.#frame;
  }
  async performUpdate() {
    const result = await this.#frame?.parentFrame()?.getAdScriptAncestry(this.#frame?.id);
    if (result && result.ancestryChain.length > 0) {
      this.#adScriptAncestry = result;
      this.#target = this.#frame?.resourceTreeModel().target() ?? null;
    }
    const frame = this.#frame;
    if (!frame) {
      return;
    }
    const frameRequest = frame.resourceForURL(frame.url)?.request;
    const input = {
      frame,
      target: this.#target,
      creationStackTrace: this.#creationStackTrace,
      protocolMonitorExperimentEnabled: this.#protocolMonitorExperimentEnabled,
      permissionsPolicies: this.#permissionsPolicies,
      adScriptAncestry: this.#adScriptAncestry,
      linkifier: this.#linkifier,
      linkTargetDOMNode: this.#linkTargetDOMNode,
      trials: this.#trials,
      securityIsolationInfo: this.#securityIsolationInfo,
      spellCheckCustomDictionaryWords: this.#spellCheckCustomDictionaryWords,
      onRefreshSpellCheckCustomDictionary: () => this.#refreshSpellCheckCustomDictionary(),
      onRevealInNetwork: frameRequest ? () => {
        const requestLocation = NetworkForward.UIRequestLocation.UIRequestLocation.tab(
          frameRequest,
          NetworkForward.UIRequestLocation.UIRequestTabs.HEADERS_COMPONENT
        );
        return Common5.Revealer.reveal(requestLocation);
      } : void 0,
      onRevealInSources: async () => {
        const sourceCode = this.#uiSourceCodeForFrame(frame);
        if (sourceCode) {
          await Common5.Revealer.reveal(sourceCode);
        }
      }
    };
    this.#view(input, void 0, this.contentElement);
  }
  #uiSourceCodeForFrame(frame) {
    for (const project of Workspace2.Workspace.WorkspaceImpl.instance().projects()) {
      const projectTarget = Bindings2.NetworkProject.NetworkProject.getTargetForProject(project);
      if (projectTarget && projectTarget === frame.resourceTreeModel().target()) {
        const uiSourceCode = project.uiSourceCodeForURL(frame.url);
        if (uiSourceCode) {
          return uiSourceCode;
        }
      }
    }
    return null;
  }
};

// ../../front_end/panels/application/IndexedDBModel.ts
var IndexedDBModel_exports = {};
__export(IndexedDBModel_exports, {
  Database: () => Database,
  DatabaseId: () => DatabaseId,
  Entry: () => Entry,
  Events: () => Events4,
  Index: () => Index,
  IndexedDBModel: () => IndexedDBModel,
  ObjectStore: () => ObjectStore
});
import * as Common6 from "../../core/common/common.js";
import * as SDK8 from "../../core/sdk/sdk.js";
var DEFAULT_BUCKET = "";
var IndexedDBModel = class _IndexedDBModel extends SDK8.SDKModel.SDKModel {
  storageBucketModel;
  indexedDBAgent;
  storageAgent;
  // Used in web tests
  databasesInternal;
  databaseNamesByStorageKeyAndBucket;
  updatedStorageBuckets;
  throttler;
  enabled;
  constructor(target) {
    super(target);
    target.registerStorageDispatcher(this);
    this.storageBucketModel = target.model(SDK8.StorageBucketsModel.StorageBucketsModel);
    this.indexedDBAgent = target.indexedDBAgent();
    this.storageAgent = target.storageAgent();
    this.databasesInternal = /* @__PURE__ */ new Map();
    this.databaseNamesByStorageKeyAndBucket = /* @__PURE__ */ new Map();
    this.updatedStorageBuckets = /* @__PURE__ */ new Set();
    this.throttler = new Common6.Throttler.Throttler(1e3);
  }
  static keyFromIDBKey(idbKey) {
    if (typeof idbKey === "undefined" || idbKey === null) {
      return void 0;
    }
    let key;
    switch (typeof idbKey) {
      case "number":
        key = {
          type: IndexedDB.KeyType.Number,
          number: idbKey
        };
        break;
      case "string":
        key = {
          type: IndexedDB.KeyType.String,
          string: idbKey
        };
        break;
      case "object":
        if (idbKey instanceof Date) {
          key = {
            type: IndexedDB.KeyType.Date,
            date: idbKey.getTime()
          };
        } else if (Array.isArray(idbKey)) {
          const array = [];
          for (let i = 0; i < idbKey.length; ++i) {
            const nestedKey = _IndexedDBModel.keyFromIDBKey(idbKey[i]);
            if (nestedKey) {
              array.push(nestedKey);
            }
          }
          key = {
            type: IndexedDB.KeyType.Array,
            array
          };
        } else {
          return void 0;
        }
        break;
      default:
        return void 0;
    }
    return key;
  }
  static keyRangeFromIDBKeyRange(idbKeyRange) {
    return {
      lower: _IndexedDBModel.keyFromIDBKey(idbKeyRange.lower),
      upper: _IndexedDBModel.keyFromIDBKey(idbKeyRange.upper),
      lowerOpen: Boolean(idbKeyRange.lowerOpen),
      upperOpen: Boolean(idbKeyRange.upperOpen)
    };
  }
  static idbKeyPathFromKeyPath(keyPath) {
    let idbKeyPath;
    switch (keyPath.type) {
      case IndexedDB.KeyPathType.Null:
        idbKeyPath = null;
        break;
      case IndexedDB.KeyPathType.String:
        idbKeyPath = keyPath.string;
        break;
      case IndexedDB.KeyPathType.Array:
        idbKeyPath = keyPath.array;
        break;
    }
    return idbKeyPath;
  }
  static keyPathStringFromIDBKeyPath(idbKeyPath) {
    if (typeof idbKeyPath === "string") {
      return '"' + idbKeyPath + '"';
    }
    if (idbKeyPath instanceof Array) {
      return '["' + idbKeyPath.join('", "') + '"]';
    }
    return null;
  }
  enable() {
    if (this.enabled) {
      return;
    }
    void this.indexedDBAgent.invoke_enable();
    if (this.storageBucketModel) {
      this.storageBucketModel.addEventListener(
        SDK8.StorageBucketsModel.Events.BUCKET_ADDED,
        this.storageBucketAdded,
        this
      );
      this.storageBucketModel.addEventListener(
        SDK8.StorageBucketsModel.Events.BUCKET_REMOVED,
        this.storageBucketRemoved,
        this
      );
      for (const { bucket } of this.storageBucketModel.getBuckets()) {
        this.addStorageBucket(bucket);
      }
    }
    this.enabled = true;
  }
  clearForStorageKey(storageKey) {
    if (!this.enabled || !this.databaseNamesByStorageKeyAndBucket.has(storageKey)) {
      return;
    }
    for (const [storageBucketName] of this.databaseNamesByStorageKeyAndBucket.get(storageKey) || []) {
      const storageBucket = this.storageBucketModel?.getBucketByName(storageKey, storageBucketName)?.bucket;
      if (storageBucket) {
        this.removeStorageBucket(storageBucket);
      }
    }
    this.databaseNamesByStorageKeyAndBucket.delete(storageKey);
    const bucketInfos = this.storageBucketModel?.getBucketsForStorageKey(storageKey) || [];
    for (const { bucket } of bucketInfos) {
      this.addStorageBucket(bucket);
    }
  }
  async deleteDatabase(databaseId) {
    if (!this.enabled) {
      return;
    }
    await this.indexedDBAgent.invoke_deleteDatabase(
      { storageBucket: databaseId.storageBucket, databaseName: databaseId.name }
    );
    void this.loadDatabaseNamesByStorageBucket(databaseId.storageBucket);
  }
  async refreshDatabaseNames() {
    for (const [storageKey] of this.databaseNamesByStorageKeyAndBucket) {
      const storageBucketNames = this.databaseNamesByStorageKeyAndBucket.get(storageKey)?.keys() || [];
      for (const storageBucketName of storageBucketNames) {
        const storageBucket = this.storageBucketModel?.getBucketByName(storageKey, storageBucketName)?.bucket;
        if (storageBucket) {
          await this.loadDatabaseNamesByStorageBucket(storageBucket);
        }
      }
    }
    this.dispatchEventToListeners("DatabaseNamesRefreshed" /* DatabaseNamesRefreshed */);
  }
  refreshDatabase(databaseId) {
    void this.loadDatabase(databaseId, true);
  }
  async clearObjectStore(databaseId, objectStoreName) {
    await this.indexedDBAgent.invoke_clearObjectStore(
      { storageBucket: databaseId.storageBucket, databaseName: databaseId.name, objectStoreName }
    );
  }
  async deleteEntries(databaseId, objectStoreName, idbKeyRange) {
    const keyRange = _IndexedDBModel.keyRangeFromIDBKeyRange(idbKeyRange);
    await this.indexedDBAgent.invoke_deleteObjectStoreEntries(
      { storageBucket: databaseId.storageBucket, databaseName: databaseId.name, objectStoreName, keyRange }
    );
  }
  storageBucketAdded({ data: { bucketInfo: { bucket } } }) {
    this.addStorageBucket(bucket);
  }
  storageBucketRemoved({ data: { bucketInfo: { bucket } } }) {
    this.removeStorageBucket(bucket);
  }
  addStorageBucket(storageBucket) {
    const { storageKey } = storageBucket;
    if (!this.databaseNamesByStorageKeyAndBucket.has(storageKey)) {
      this.databaseNamesByStorageKeyAndBucket.set(storageKey, /* @__PURE__ */ new Map());
      void this.storageAgent.invoke_trackIndexedDBForStorageKey({ storageKey });
    }
    const storageKeyBuckets = this.databaseNamesByStorageKeyAndBucket.get(storageKey) || /* @__PURE__ */ new Map();
    console.assert(!storageKeyBuckets.has(storageBucket.name ?? DEFAULT_BUCKET));
    storageKeyBuckets.set(storageBucket.name ?? DEFAULT_BUCKET, /* @__PURE__ */ new Set());
    void this.loadDatabaseNamesByStorageBucket(storageBucket);
  }
  removeStorageBucket(storageBucket) {
    const { storageKey } = storageBucket;
    console.assert(this.databaseNamesByStorageKeyAndBucket.has(storageKey));
    const storageKeyBuckets = this.databaseNamesByStorageKeyAndBucket.get(storageKey) || /* @__PURE__ */ new Map();
    console.assert(storageKeyBuckets.has(storageBucket.name ?? DEFAULT_BUCKET));
    const databaseIds = storageKeyBuckets.get(storageBucket.name ?? DEFAULT_BUCKET) || /* @__PURE__ */ new Map();
    for (const databaseId of databaseIds) {
      this.databaseRemovedForStorageBucket(databaseId);
    }
    storageKeyBuckets.delete(storageBucket.name ?? DEFAULT_BUCKET);
    if (storageKeyBuckets.size === 0) {
      this.databaseNamesByStorageKeyAndBucket.delete(storageKey);
      void this.storageAgent.invoke_untrackIndexedDBForStorageKey({ storageKey });
    }
  }
  updateStorageKeyDatabaseNames(storageBucket, databaseNames) {
    const storageKeyBuckets = this.databaseNamesByStorageKeyAndBucket.get(storageBucket.storageKey);
    if (storageKeyBuckets === void 0) {
      return;
    }
    const newDatabases = new Set(databaseNames.map((databaseName) => new DatabaseId(storageBucket, databaseName)));
    const oldDatabases = new Set(storageKeyBuckets.get(storageBucket.name ?? DEFAULT_BUCKET));
    storageKeyBuckets.set(storageBucket.name ?? DEFAULT_BUCKET, newDatabases);
    for (const database of oldDatabases) {
      if (!database.inSet(newDatabases)) {
        this.databaseRemovedForStorageBucket(database);
      }
    }
    for (const database of newDatabases) {
      if (!database.inSet(oldDatabases)) {
        this.databaseAddedForStorageBucket(database);
      }
    }
  }
  databases() {
    const result = [];
    for (const [, buckets] of this.databaseNamesByStorageKeyAndBucket) {
      for (const [, databases] of buckets) {
        for (const database of databases) {
          result.push(database);
        }
      }
    }
    return result;
  }
  databaseAddedForStorageBucket(databaseId) {
    this.dispatchEventToListeners("DatabaseAdded" /* DatabaseAdded */, { model: this, databaseId });
  }
  databaseRemovedForStorageBucket(databaseId) {
    this.dispatchEventToListeners("DatabaseRemoved" /* DatabaseRemoved */, { model: this, databaseId });
  }
  async loadDatabaseNamesByStorageBucket(storageBucket) {
    const { storageKey } = storageBucket;
    const { databaseNames } = await this.indexedDBAgent.invoke_requestDatabaseNames({ storageBucket });
    if (!databaseNames) {
      return [];
    }
    if (!this.databaseNamesByStorageKeyAndBucket.has(storageKey)) {
      return [];
    }
    const storageKeyBuckets = this.databaseNamesByStorageKeyAndBucket.get(storageKey) || /* @__PURE__ */ new Map();
    if (!storageKeyBuckets.has(storageBucket.name ?? DEFAULT_BUCKET)) {
      return [];
    }
    this.updateStorageKeyDatabaseNames(storageBucket, databaseNames);
    return databaseNames;
  }
  async loadDatabase(databaseId, entriesUpdated) {
    const databaseWithObjectStores = (await this.indexedDBAgent.invoke_requestDatabase({
      storageBucket: databaseId.storageBucket,
      databaseName: databaseId.name
    })).databaseWithObjectStores;
    if (!this.databaseNamesByStorageKeyAndBucket.get(databaseId.storageBucket.storageKey)?.has(databaseId.storageBucket.name ?? DEFAULT_BUCKET)) {
      return;
    }
    if (!databaseWithObjectStores) {
      return;
    }
    const databaseModel = new Database(databaseId, databaseWithObjectStores.version);
    this.databasesInternal.set(databaseId, databaseModel);
    for (const objectStore of databaseWithObjectStores.objectStores) {
      const objectStoreIDBKeyPath = _IndexedDBModel.idbKeyPathFromKeyPath(objectStore.keyPath);
      const objectStoreModel = new ObjectStore(objectStore.name, objectStoreIDBKeyPath, objectStore.autoIncrement);
      for (let j = 0; j < objectStore.indexes.length; ++j) {
        const index = objectStore.indexes[j];
        const indexIDBKeyPath = _IndexedDBModel.idbKeyPathFromKeyPath(index.keyPath);
        const indexModel = new Index(index.name, indexIDBKeyPath, index.unique, index.multiEntry);
        objectStoreModel.indexes.set(indexModel.name, indexModel);
      }
      databaseModel.objectStores.set(objectStoreModel.name, objectStoreModel);
    }
    this.dispatchEventToListeners("DatabaseLoaded" /* DatabaseLoaded */, { model: this, database: databaseModel, entriesUpdated });
  }
  loadObjectStoreData(databaseId, objectStoreName, idbKeyRange, skipCount, pageSize, callback) {
    void this.requestData(
      databaseId,
      databaseId.name,
      objectStoreName,
      /* indexName=*/
      void 0,
      idbKeyRange,
      skipCount,
      pageSize,
      callback
    );
  }
  loadIndexData(databaseId, objectStoreName, indexName, idbKeyRange, skipCount, pageSize, callback) {
    void this.requestData(
      databaseId,
      databaseId.name,
      objectStoreName,
      indexName,
      idbKeyRange,
      skipCount,
      pageSize,
      callback
    );
  }
  async requestData(databaseId, databaseName, objectStoreName, indexName, idbKeyRange, skipCount, pageSize, callback) {
    const keyRange = idbKeyRange ? _IndexedDBModel.keyRangeFromIDBKeyRange(idbKeyRange) : void 0;
    const runtimeModel = this.target().model(SDK8.RuntimeModel.RuntimeModel);
    const response = await this.indexedDBAgent.invoke_requestData({
      storageBucket: databaseId.storageBucket,
      databaseName,
      objectStoreName,
      indexName,
      skipCount,
      pageSize,
      keyRange
    });
    if (!runtimeModel || !this.databaseNamesByStorageKeyAndBucket.get(databaseId.storageBucket.storageKey)?.has(databaseId.storageBucket.name ?? DEFAULT_BUCKET)) {
      return;
    }
    if (response.getError()) {
      console.error("IndexedDBAgent error: " + response.getError());
      return;
    }
    const dataEntries = response.objectStoreDataEntries;
    const entries = [];
    for (const dataEntry of dataEntries) {
      const key = runtimeModel?.createRemoteObject(dataEntry.key);
      const primaryKey = runtimeModel?.createRemoteObject(dataEntry.primaryKey);
      const value = runtimeModel?.createRemoteObject(dataEntry.value);
      if (!key || !primaryKey || !value) {
        return;
      }
      entries.push(new Entry(key, primaryKey, value));
    }
    callback(entries, response.hasMore);
  }
  async getMetadata(databaseId, objectStore) {
    const databaseName = databaseId.name;
    const objectStoreName = objectStore.name;
    const response = await this.indexedDBAgent.invoke_getMetadata(
      { storageBucket: databaseId.storageBucket, databaseName, objectStoreName }
    );
    if (response.getError()) {
      console.error("IndexedDBAgent error: " + response.getError());
      return null;
    }
    return { entriesCount: response.entriesCount, keyGeneratorValue: response.keyGeneratorValue };
  }
  async refreshDatabaseListForStorageBucket(storageBucket) {
    const databaseNames = await this.loadDatabaseNamesByStorageBucket(storageBucket);
    for (const databaseName of databaseNames) {
      void this.loadDatabase(new DatabaseId(storageBucket, databaseName), false);
    }
  }
  indexedDBListUpdated({ storageKey, bucketId }) {
    const storageBucket = this.storageBucketModel?.getBucketById(bucketId)?.bucket;
    if (storageKey && storageBucket) {
      this.updatedStorageBuckets.add(storageBucket);
      void this.throttler.schedule(() => {
        const promises = Array.from(this.updatedStorageBuckets, (storageBucket2) => {
          void this.refreshDatabaseListForStorageBucket(storageBucket2);
        });
        this.updatedStorageBuckets.clear();
        return Promise.all(promises);
      });
    }
  }
  indexedDBContentUpdated({ bucketId, databaseName, objectStoreName }) {
    const storageBucket = this.storageBucketModel?.getBucketById(bucketId)?.bucket;
    if (storageBucket) {
      const databaseId = new DatabaseId(storageBucket, databaseName);
      this.dispatchEventToListeners("IndexedDBContentUpdated" /* IndexedDBContentUpdated */, { databaseId, objectStoreName, model: this });
    }
  }
};
SDK8.SDKModel.SDKModel.register(IndexedDBModel, { capabilities: SDK8.Target.Capability.STORAGE, autostart: false });
var Events4 = /* @__PURE__ */ ((Events5) => {
  Events5["DatabaseAdded"] = "DatabaseAdded";
  Events5["DatabaseRemoved"] = "DatabaseRemoved";
  Events5["DatabaseLoaded"] = "DatabaseLoaded";
  Events5["DatabaseNamesRefreshed"] = "DatabaseNamesRefreshed";
  Events5["IndexedDBContentUpdated"] = "IndexedDBContentUpdated";
  return Events5;
})(Events4 || {});
var Entry = class {
  key;
  primaryKey;
  value;
  constructor(key, primaryKey, value) {
    this.key = key;
    this.primaryKey = primaryKey;
    this.value = value;
  }
};
var DatabaseId = class {
  storageBucket;
  name;
  constructor(storageBucket, name) {
    this.storageBucket = storageBucket;
    this.name = name;
  }
  inBucket(storageBucket) {
    return this.storageBucket.name === storageBucket.name;
  }
  equals(databaseId) {
    return this.name === databaseId.name && this.storageBucket.name === databaseId.storageBucket.name && this.storageBucket.storageKey === databaseId.storageBucket.storageKey;
  }
  inSet(databaseSet) {
    for (const database of databaseSet) {
      if (this.equals(database)) {
        return true;
      }
    }
    return false;
  }
};
var Database = class {
  databaseId;
  version;
  objectStores;
  constructor(databaseId, version) {
    this.databaseId = databaseId;
    this.version = version;
    this.objectStores = /* @__PURE__ */ new Map();
  }
};
var ObjectStore = class {
  name;
  keyPath;
  autoIncrement;
  indexes;
  constructor(name, keyPath, autoIncrement) {
    this.name = name;
    this.keyPath = keyPath;
    this.autoIncrement = autoIncrement;
    this.indexes = /* @__PURE__ */ new Map();
  }
  get keyPathString() {
    return IndexedDBModel.keyPathStringFromIDBKeyPath(this.keyPath);
  }
};
var Index = class {
  name;
  keyPath;
  unique;
  multiEntry;
  constructor(name, keyPath, unique, multiEntry) {
    this.name = name;
    this.keyPath = keyPath;
    this.unique = unique;
    this.multiEntry = multiEntry;
  }
  get keyPathString() {
    return IndexedDBModel.keyPathStringFromIDBKeyPath(this.keyPath);
  }
};

// ../../front_end/panels/application/IndexedDBViews.ts
var IndexedDBViews_exports = {};
__export(IndexedDBViews_exports, {
  IDBDataView: () => IDBDataView,
  IDBDatabaseView: () => IDBDatabaseView,
  IDB_DATABASE_VIEW_DEFAULT_VIEW: () => IDB_DATABASE_VIEW_DEFAULT_VIEW,
  IDB_DATA_VIEW_DEFAULT_VIEW: () => IDB_DATA_VIEW_DEFAULT_VIEW,
  ObjectPropertiesSectionWidget: () => ObjectPropertiesSectionWidget
});
import "../../ui/components/report_view/report_view.js";
import "../../ui/legacy/legacy.js";
import * as i18n29 from "../../core/i18n/i18n.js";
import * as SDK14 from "../../core/sdk/sdk.js";
import * as Buttons6 from "../../ui/components/buttons/buttons.js";
import * as ObjectUI from "../../ui/legacy/components/object_ui/object_ui.js";
import * as UI17 from "../../ui/legacy/legacy.js";
import { Directives as Directives5, html as html11, nothing as nothing9, render as render12 } from "../../ui/lit/lit.js";
import * as VisualLogging12 from "../../ui/visual_logging/visual_logging.js";
import * as ApplicationComponents7 from "./components/components.js";

// gen/front_end/panels/application/indexedDBViews.css.js
var indexedDBViews_css_default = `/*
 * Copyright 2012 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  :scope.indexed-db-data-view .data-view-toolbar {
    position: relative;
    background-color: var(--sys-color-cdt-base-container);
    border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
  }

  :scope.indexed-db-data-view devtools-data-grid {
    border: 0;
    flex: auto;
  }

  .object-store-summary-bar {
    flex: 0 0 var(--sys-size-11);
    line-height: var(--sys-size-11);
    padding-left: var(--sys-size-3);
    background-color: var(--sys-color-cdt-base-container);
    border-top: var(--sys-size-1) solid var(--sys-color-divider);
    white-space: nowrap;
    text-overflow: ellipsis;
    overflow: hidden;
  }

  .object-store-summary-bar .separator {
    padding: 0 0.5em;
  }

  .key-filter-input {
    flex-grow: 0.5;
  }

  .stale-data-warning {
    display: flex;
    align-items: center;
    gap: var(--sys-size-3);
    padding: 0 var(--sys-size-3);
  }

  .stale-data-warning .warning-icon {
    width: var(--sys-size-9);
    height: var(--sys-size-9);
  }

  .data-grid-container {
    flex: auto;
    display: flex;
    flex-direction: column;
  }
}

/*# sourceURL=${import.meta.resolve("./indexedDBViews.css")} */`;

// gen/front_end/panels/application/indexedDBViewsGrid.css.js
var indexedDBViewsGrid_css_default = `/*
 * Copyright 2026 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

:host-context(.indexed-db-data-view) .data-grid .data-container tr:nth-last-child(1) {
  background-color: var(--sys-color-cdt-base-container);
}

:host-context(.indexed-db-data-view) .data-grid .data-container tr:nth-last-child(1) td {
  border: 0;
}

:host-context(.indexed-db-data-view) .data-grid .data-container tr:nth-last-child(2) td {
  border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
}

:host-context(.indexed-db-data-view) .data-grid:focus .data-container tr.selected {
  background-color: var(--sys-color-tonal-container);
  color: inherit;
}

.indexed-db-key-path {
  color: var(--sys-color-error);
  white-space: pre-wrap;
  unicode-bidi: isolate;
}

.source-code.indexed-db-key-path {
  font-size: unset !important; /* stylelint-disable-line declaration-no-important */
}

/*# sourceURL=${import.meta.resolve("./indexedDBViewsGrid.css")} */`;

// ../../front_end/panels/application/StorageItemsToolbar.ts
var StorageItemsToolbar_exports = {};
__export(StorageItemsToolbar_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW5,
  StorageItemsToolbar: () => StorageItemsToolbar,
  isClearableStorageKey: () => isClearableStorageKey,
  renderClearOptionsButton: () => renderClearOptionsButton,
  showClearOptionsMenu: () => showClearOptionsMenu,
  showOriginSiteDataClearedSnackbar: () => showOriginSiteDataClearedSnackbar
});
import "../../ui/legacy/legacy.js";
import * as Common7 from "../../core/common/common.js";
import * as i18n15 from "../../core/i18n/i18n.js";
import * as Platform4 from "../../core/platform/platform.js";
import * as SDK9 from "../../core/sdk/sdk.js";
import * as Buttons4 from "../../ui/components/buttons/buttons.js";
import * as Snackbars from "../../ui/components/snackbars/snackbars.js";
import * as UI9 from "../../ui/legacy/legacy.js";
import * as Lit2 from "../../ui/lit/lit.js";
import * as VisualLogging4 from "../../ui/visual_logging/visual_logging.js";
import * as ApplicationComponents5 from "./components/components.js";

// gen/front_end/panels/application/storageItemsToolbar.css.js
var storageItemsToolbar_css_default = `/*
 * Copyright 2026 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  .top-resources-toolbar {
    border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
    background-color: var(--sys-color-cdt-base-container);
  }
}

/*# sourceURL=${import.meta.resolve("./storageItemsToolbar.css")} */`;

// ../../front_end/panels/application/StorageItemsToolbar.ts
var UIStrings8 = {
  /**
   * @description Tooltip text for the refresh button in the storage items toolbar of the Application panel.
   */
  refresh: "Refresh",
  /**
   * @description Tooltip text for the clear all button in the storage items toolbar of the Application panel.
   */
  clearAll: "Clear all",
  /**
   * @description Tooltip text and accessible label for the menu button next to
   * the clear button in storage views of the Application panel.
   */
  moreClearOptions: "Clear options (including all site data for origin)",
  /**
   * @description Menu item in storage views of the Application panel that clears
   * all storage types for the current origin.
   */
  clearAllSiteDataForOrigin: "Clear all site data for origin",
  /**
   * @description Snackbar message shown after clearing all site data for an
   * origin from a storage view in the Application panel.
   * @example {https://example.com} PH1
   */
  clearedSiteDataForOrigin: "Cleared site data for {PH1}",
  /**
   * @description Snackbar message shown after clearing all site data from a
   * storage view in the Application panel when the origin is unavailable.
   */
  siteDataCleared: "Site data cleared",
  /**
   * @description Tooltip text for the delete selected button in the storage items toolbar of the Application panel.
   */
  deleteSelected: "Delete selected",
  /**
   * @description Screen reader announcement when the storage table is refreshed.
   */
  refreshedStatus: "Table refreshed"
};
var str_8 = i18n15.i18n.registerUIStrings("panels/application/StorageItemsToolbar.ts", UIStrings8);
var i18nString8 = i18n15.i18n.getLocalizedString.bind(void 0, str_8);
var { html: html6, nothing: nothing4, render: render6 } = Lit2;
function isClearableStorageKey(storageKey) {
  if (!storageKey) {
    return false;
  }
  const parsed = SDK9.StorageKeyManager.parseStorageKey(storageKey);
  if (parsed.components.get(SDK9.StorageKeyManager.StorageKeyComponent.NONCE_HIGH)) {
    return false;
  }
  const { origin } = parsed;
  return Boolean(origin && origin !== "null" && !origin.startsWith("data:") && !origin.startsWith("file:"));
}
function showOriginSiteDataClearedSnackbar(origin) {
  const message = origin ? i18nString8(UIStrings8.clearedSiteDataForOrigin, { PH1: origin }) : i18nString8(UIStrings8.siteDataCleared);
  Snackbars.Snackbar.Snackbar.show({ message });
}
function showClearOptionsMenu(event, config) {
  const button = event.currentTarget;
  const rect = button.getBoundingClientRect();
  const contextMenu = new UI9.ContextMenu.ContextMenu(event, {
    useSoftMenu: true,
    x: rect.left,
    y: rect.bottom,
    onSoftMenuClosed: config.onClosed
  });
  contextMenu.defaultSection().appendItem(
    config.primaryActionTitle,
    config.onPrimaryAction,
    { disabled: !config.primaryActionEnabled, jslogContext: config.primaryActionJslogContext }
  );
  contextMenu.defaultSection().appendItem(
    i18nString8(UIStrings8.clearAllSiteDataForOrigin),
    config.onClearOriginSiteData,
    { jslogContext: "storage-items-view.clear-origin-site-data" }
  );
  config.onOpen?.();
  void contextMenu.show();
}
function renderClearOptionsButton(options) {
  return html6`
    <devtools-button .title=${i18nString8(UIStrings8.moreClearOptions)}
                     .accessibleLabel=${i18nString8(UIStrings8.moreClearOptions)}
                     .accessibleExpanded=${options.open}
                     aria-haspopup="menu"
                     @click=${options.onClick}
                     id=${options.id ?? "storage-items-clear-options"}
                     jslog=${VisualLogging4.dropDown("storage-items-view.clear-options").track({
    click: true
  })}
                     .iconName=${"triangle-down"}
                     .size=${Buttons4.Button.Size.MICRO}
                     .variant=${Buttons4.Button.Variant.TOOLBAR}></devtools-button>`;
}
var DEFAULT_VIEW5 = (input, _output, target) => {
  const openClearOptionsMenu = (event) => {
    showClearOptionsMenu(event, {
      primaryActionTitle: input.deleteAllButtonTitle,
      primaryActionEnabled: input.deleteAllButtonEnabled,
      primaryActionJslogContext: "storage-items-view.clear-all",
      onPrimaryAction: input.onDeleteAll,
      onClearOriginSiteData: input.onClearOriginSiteData,
      onOpen: input.onClearOptionsMenuOpen,
      onClosed: input.onClearOptionsMenuClosed
    });
  };
  render6(
    // clang-format off
    html6`
      <style>${storageItemsToolbar_css_default}</style>
      <devtools-toolbar class="top-resources-toolbar"
                        jslog=${VisualLogging4.toolbar()}>
        <devtools-button title=${i18nString8(UIStrings8.refresh)}
                         jslog=${VisualLogging4.action("storage-items-view.refresh").track({
      click: true
    })}
                         @click=${input.onRefresh}
                         .iconName=${"refresh"}
                         .variant=${Buttons4.Button.Variant.TOOLBAR}></devtools-button>
        <devtools-toolbar-input type="filter"
                                ?disabled=${!input.filterItemEnabled}
                                @change=${input.onFilterChanged}
                                style="flex-grow:0.4"></devtools-toolbar-input>
        ${new UI9.Toolbar.ToolbarSeparator().element}
        <devtools-button title=${input.deleteAllButtonTitle}
                         @click=${input.onDeleteAll}
                         id=storage-items-delete-all
                         ?disabled=${!input.deleteAllButtonEnabled}
                         jslog=${VisualLogging4.action("storage-items-view.clear-all").track({
      click: true
    })}
                         .iconName=${input.deleteAllButtonIconName}
                         .variant=${Buttons4.Button.Variant.TOOLBAR}></devtools-button>
        ${input.canClearOriginSiteData ? renderClearOptionsButton({
      open: input.clearOptionsMenuOpen,
      onClick: openClearOptionsMenu
    }) : nothing4}
        <devtools-button title=${i18nString8(UIStrings8.deleteSelected)}
                         @click=${input.onDeleteSelected}
                         ?disabled=${!input.deleteSelectedButtonDisabled}
                         jslog=${VisualLogging4.action("storage-items-view.delete-selected").track({
      click: true
    })}
                         .iconName=${"cross"}
                         .variant=${Buttons4.Button.Variant.TOOLBAR}></devtools-button>
        ${input.mainToolbarItems.map((item4) => item4.element)}
      </devtools-toolbar>
      ${UI9.Widget.widget(UI9.Widget.WrapperWidget, { widget: input.metadataView })}`,
    // clang-format on
    target
  );
};
var StorageItemsToolbarBase = Common7.ObjectWrapper.eventMixin(
  UI9.Widget.VBox
);
var StorageItemsToolbar = class _StorageItemsToolbar extends StorageItemsToolbarBase {
  filterRegex;
  #metadataView;
  #view;
  #deleteAllButtonEnabled = true;
  #canClearOriginSiteData = false;
  #clearOptionsMenuOpen = false;
  #deleteSelectedButtonDisabled = true;
  #filterItemEnabled = true;
  #deleteAllButtonIconName = "clear";
  #deleteAllButtonTitle = i18nString8(UIStrings8.clearAll);
  #mainToolbarItems = [];
  constructor(element, view = DEFAULT_VIEW5) {
    super(element);
    this.#view = view;
    this.filterRegex = null;
  }
  set metadataView(view) {
    this.#metadataView = view;
  }
  get metadataView() {
    if (!this.#metadataView) {
      this.#metadataView = new ApplicationComponents5.StorageMetadataView.StorageMetadataView();
    }
    return this.#metadataView;
  }
  performUpdate() {
    const viewInput = {
      deleteAllButtonEnabled: this.#deleteAllButtonEnabled,
      canClearOriginSiteData: this.#canClearOriginSiteData,
      clearOptionsMenuOpen: this.#clearOptionsMenuOpen,
      deleteSelectedButtonDisabled: this.#deleteSelectedButtonDisabled,
      filterItemEnabled: this.#filterItemEnabled,
      deleteAllButtonIconName: this.#deleteAllButtonIconName,
      deleteAllButtonTitle: this.#deleteAllButtonTitle,
      mainToolbarItems: this.#mainToolbarItems,
      metadataView: this.metadataView,
      onFilterChanged: this.filterChanged.bind(this),
      onRefresh: () => {
        this.dispatchEventToListeners(_StorageItemsToolbar.Events.REFRESH);
        UI9.ARIAUtils.LiveAnnouncer.alert(i18nString8(UIStrings8.refreshedStatus));
      },
      onDeleteAll: () => {
        this.dispatchEventToListeners(_StorageItemsToolbar.Events.DELETE_ALL);
      },
      onClearOriginSiteData: () => {
        this.dispatchEventToListeners(_StorageItemsToolbar.Events.CLEAR_ORIGIN_SITE_DATA);
      },
      onClearOptionsMenuOpen: () => {
        if (!this.#clearOptionsMenuOpen) {
          this.#clearOptionsMenuOpen = true;
          this.requestUpdate();
        }
      },
      onClearOptionsMenuClosed: () => {
        if (this.#clearOptionsMenuOpen) {
          this.#clearOptionsMenuOpen = false;
          this.requestUpdate();
        }
      },
      onDeleteSelected: () => {
        this.dispatchEventToListeners(_StorageItemsToolbar.Events.DELETE_SELECTED);
      }
    };
    this.#view(viewInput, void 0, this.contentElement);
  }
  setDeleteAllTitle(title) {
    this.#deleteAllButtonTitle = title;
    this.requestUpdate();
  }
  setDeleteAllGlyph(glyph) {
    this.#deleteAllButtonIconName = glyph;
    this.requestUpdate();
  }
  appendToolbarItem(item4) {
    this.#mainToolbarItems.push(item4);
    this.requestUpdate();
  }
  setStorageKey(storageKey) {
    this.metadataView.storageKey = storageKey;
  }
  filterChanged({ detail: text }) {
    this.filterRegex = text ? new RegExp(Platform4.StringUtilities.escapeForRegExp(text), "i") : null;
    this.dispatchEventToListeners(_StorageItemsToolbar.Events.REFRESH);
  }
  hasFilter() {
    return Boolean(this.filterRegex);
  }
  setCanDeleteAll(enabled) {
    this.#deleteAllButtonEnabled = enabled;
    this.requestUpdate();
  }
  setCanClearOriginSiteData(enabled) {
    if (this.#canClearOriginSiteData === enabled) {
      return;
    }
    this.#canClearOriginSiteData = enabled;
    if (!enabled) {
      this.#clearOptionsMenuOpen = false;
    }
    this.requestUpdate();
  }
  setCanDeleteSelected(enabled) {
    this.#deleteSelectedButtonDisabled = enabled;
    this.requestUpdate();
  }
  setCanFilter(enabled) {
    this.#filterItemEnabled = enabled;
    this.requestUpdate();
  }
};
((StorageItemsToolbar2) => {
  let Events5;
  ((Events6) => {
    Events6["REFRESH"] = "Refresh";
    Events6["FILTER_CHANGED"] = "FilterChanged";
    Events6["DELETE_ALL"] = "DeleteAll";
    Events6["CLEAR_ORIGIN_SITE_DATA"] = "ClearOriginSiteData";
    Events6["DELETE_SELECTED"] = "DeleteSelected";
  })(Events5 = StorageItemsToolbar2.Events || (StorageItemsToolbar2.Events = {}));
})(StorageItemsToolbar || (StorageItemsToolbar = {}));

// ../../front_end/panels/application/StorageView.ts
var StorageView_exports = {};
__export(StorageView_exports, {
  ActionDelegate: () => ActionDelegate2,
  AllStorageTypes: () => AllStorageTypes,
  DEFAULT_VIEW: () => DEFAULT_VIEW8,
  StorageRevealable: () => StorageRevealable,
  StorageRevealer: () => StorageRevealer,
  StorageView: () => StorageView,
  storagePieColors: () => storagePieColors
});
import "../../ui/components/report_view/report_view.js";
import "../../ui/kit/kit.js";
import "../../ui/legacy/components/perf_ui/perf_ui.js";
import * as Common12 from "../../core/common/common.js";
import * as i18n27 from "../../core/i18n/i18n.js";
import * as Platform6 from "../../core/platform/platform.js";
import * as SDK13 from "../../core/sdk/sdk.js";
import * as Buttons5 from "../../ui/components/buttons/buttons.js";
import * as uiI18n from "../../ui/i18n/i18n.js";
import * as UI16 from "../../ui/legacy/legacy.js";
import { Directives as Directives4, html as html10, nothing as nothing8, render as render11 } from "../../ui/lit/lit.js";
import * as VisualLogging11 from "../../ui/visual_logging/visual_logging.js";

// ../../front_end/panels/application/ResourcesPanel.ts
var ResourcesPanel_exports = {};
__export(ResourcesPanel_exports, {
  AttemptViewWithFilterRevealer: () => AttemptViewWithFilterRevealer,
  FrameDetailsRevealer: () => FrameDetailsRevealer,
  ResourceRevealer: () => ResourceRevealer,
  ResourcesPanel: () => ResourcesPanel,
  RuleSetViewRevealer: () => RuleSetViewRevealer,
  StorageBucketRevealer: () => StorageBucketRevealer,
  WebMCPToolRevealer: () => WebMCPToolRevealer
});
import "../../ui/legacy/legacy.js";
import * as Common11 from "../../core/common/common.js";
import * as Platform5 from "../../core/platform/platform.js";
import * as SDK12 from "../../core/sdk/sdk.js";
import * as SourceFrame2 from "../../ui/legacy/components/source_frame/source_frame.js";
import * as UI15 from "../../ui/legacy/legacy.js";
import { nothing as nothing7, render as render10 } from "../../ui/lit/lit.js";
import * as VisualLogging10 from "../../ui/visual_logging/visual_logging.js";

// ../../front_end/panels/application/CookieItemsView.ts
var CookieItemsView_exports = {};
__export(CookieItemsView_exports, {
  CookieItemsView: () => CookieItemsView,
  DEFAULT_COOKIE_PREVIEW_WIDGET_VIEW: () => DEFAULT_COOKIE_PREVIEW_WIDGET_VIEW,
  DEFAULT_VIEW: () => DEFAULT_VIEW6
});
import * as Common8 from "../../core/common/common.js";
import * as i18n17 from "../../core/i18n/i18n.js";
import * as SDK10 from "../../core/sdk/sdk.js";
import * as AiAssistanceModel from "../../models/ai_assistance/ai_assistance.js";
import * as IssuesManager from "../../models/issues_manager/issues_manager.js";
import * as Geometry from "../../ui/geometry/geometry.js";
import * as CookieTable from "../../ui/legacy/components/cookie_table/cookie_table.js";
import * as UI10 from "../../ui/legacy/legacy.js";
import { html as html7, render as render7 } from "../../ui/lit/lit.js";
import * as VisualLogging5 from "../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/application/cookieItemsView.css.js
var cookieItemsView_css_default = `/*
 * Copyright 2019 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  .cookie-preview-widget {
    padding: var(--sys-size-2) var(--sys-size-4);
  }

  .cookie-preview-widget-header {
    font-weight: bold;
    user-select: none;
    white-space: nowrap;
    margin-bottom: var(--sys-size-3);
    display: flex;
    align-items: center;
  }

  .cookie-preview-widget-header-label {
    flex-shrink: 0;
  }

  .cookie-preview-widget-cookie-value {
    user-select: text;
    word-break: break-all;
    flex: 1;
    overflow: auto;
  }
}

/*# sourceURL=${import.meta.resolve("./cookieItemsView.css")} */`;

// ../../front_end/panels/application/CookieItemsView.ts
var UIStrings9 = {
  /**
   * @description Checkbox label to show URL-decoded cookie values in the cookie preview of the Application panel.
   */
  showUrlDecoded: "Show URL-decoded",
  /**
   * @description Empty state header in the cookie preview of the Application panel when no cookie is selected.
   */
  noCookieSelected: "No cookie selected",
  /**
   * @description Empty state text in the cookie preview of the Application panel when no cookie is selected.
   */
  selectACookieToPreviewItsValue: "Select a cookie to preview its value",
  /**
   * @description Checkbox label in the cookies view of the Application panel to filter cookies with issues.
   */
  onlyShowCookiesWithAnIssue: "Only show cookies with an issue",
  /**
   * @description Tooltip text for the filter checkbox in the cookies view of the Application panel to filter cookies with issues.
   */
  onlyShowCookiesWhichHaveAn: "Only show cookies that have an associated issue",
  /**
   * @description Tooltip text for the clear button in the cookies view of the Application panel to delete visible filtered cookies.
   */
  clearFilteredCookies: "Clear filtered cookies",
  /**
   * @description Tooltip text for the clear button in the cookies view of the Application panel to delete all cookies.
   */
  clearAllCookies: "Clear all cookies",
  /**
   * @description Tooltip text for the cookie value.
   */
  cookieValue: "Cookie value",
  /**
   * @description Screen reader announcement for the number of cookies shown in the table of the Application panel.
   * @example {5} PH1
   */
  numberOfCookiesShownInTableS: "Number of cookies shown in table: {PH1}"
};
var str_9 = i18n17.i18n.registerUIStrings("panels/application/CookieItemsView.ts", UIStrings9);
var i18nString9 = i18n17.i18n.getLocalizedString.bind(void 0, str_9);
var { Size } = Geometry;
var { widget: widget4 } = UI10.Widget;
var DEFAULT_COOKIE_PREVIEW_WIDGET_VIEW = (input, output, target) => {
  const cookieValue = input.cookie ? input.showDecoded ? decodeURIComponent(input.cookie.value()) : input.cookie.value() : "";
  function handleDblClickOnCookieValue(event) {
    event.preventDefault();
    const range = document.createRange();
    range.selectNode(event.currentTarget);
    const selection = window.getSelection();
    if (!selection) {
      return;
    }
    selection.removeAllRanges();
    selection.addRange(range);
  }
  render7(
    html7`<style>${cookieItemsView_css_default}</style>
    <div class="cookie-preview-widget">
      <div class="cookie-preview-widget-header">
        <span class="cookie-preview-widget-header-label">${i18nString9(UIStrings9.cookieValue)}</span>
        <devtools-checkbox
          .checked=${input.showDecoded}
          @change=${(e) => input.onShowDecodedChanged(e.target.checked)}
          title=${i18nString9(UIStrings9.showUrlDecoded)}
          jslog=${VisualLogging5.toggle("show-url-decoded").track({ click: true })}>
          ${i18nString9(UIStrings9.showUrlDecoded)}
        </devtools-checkbox>
      </div>
      <div class="cookie-preview-widget-cookie-value"
          @dblclick=${handleDblClickOnCookieValue}>
        ${cookieValue}
      </div>
    </div>
  `,
    // clang-format on
    target,
    { container: { attributes: { jslog: `${VisualLogging5.pane("cookie-preview")}` } } }
  );
};
var CookiePreviewWidget = class extends UI10.Widget.VBox {
  #view;
  #cookie;
  #showDecodedSetting;
  constructor(element, view = DEFAULT_COOKIE_PREVIEW_WIDGET_VIEW) {
    super(element);
    this.#view = view;
    this.setMinimumSize(230, 45);
    this.#cookie = null;
    this.#showDecodedSetting = Common8.Settings.Settings.instance().createSetting("cookie-view-show-decoded", false);
    this.requestUpdate();
  }
  set cookie(cookie) {
    this.#cookie = cookie;
    this.requestUpdate();
  }
  performUpdate() {
    const input = {
      cookie: this.#cookie,
      showDecoded: this.#showDecodedSetting.get(),
      onShowDecodedChanged: (showDecoded) => {
        this.#showDecodedSetting.set(showDecoded);
        this.requestUpdate();
      }
    };
    this.#view(input, void 0, this.contentElement);
  }
};
var DEFAULT_VIEW6 = (input, output, target) => {
  render7(
    html7`<style>${cookieItemsView_css_default}</style>
    <devtools-widget class="storage-view" ${widget4(UI10.Widget.VBox, { minimumSize: new Size(0, 50) })}>
      <devtools-widget ${widget4(StorageItemsToolbar, { filterRegex: null })}
        class=flex-none
        @Refresh=${input.onRefreshItems}
        @DeleteAll=${input.onDeleteAllItems}
        @ClearOriginSiteData=${input.onClearOriginSiteData}
        @DeleteSelected=${input.onDeleteSelectedItems}
        ${UI10.Widget.widgetRef(StorageItemsToolbar, (toolbar9) => {
      output.toolbar = toolbar9;
    })}
      ></devtools-widget>
      <devtools-split-view sidebar-position="second" name="cookie-items-split-view-state">
        <devtools-widget slot="main" ${widget4(UI10.Widget.VBox, { minimumSize: new Size(0, 50) })}>
          <devtools-widget slot="main" ${widget4(CookieTable.CookiesTable.CookiesTable, {
      cookieDomain: input.cookieDomain,
      cookiesData: input.cookiesData,
      saveCallback: input.onSaveCookie,
      refreshCallback: input.onRefresh,
      selectedCallback: input.onSelect,
      deleteCallback: input.onDelete,
      aiButtonIsEnabled: input.aiButtonIsEnabled,
      onAiButtonClick: input.onAiButtonClick,
      onPopulateAiContextMenu: input.onPopulateAiContextMenu,
      aiButtonTitle: input.aiButtonTitle,
      editable: true
    })}
          ></devtools-widget>
        </devtools-widget>
        <devtools-widget slot="sidebar" ${widget4(UI10.Widget.VBox, { minimumSize: new Size(0, 50) })}
          jslog=${VisualLogging5.pane("preview").track({ resize: true })}>
          ${input.selectedCookie ? html7`<devtools-widget ${widget4(CookiePreviewWidget, { cookie: input.selectedCookie })}>
                 </devtools-widget>` : html7`<devtools-widget ${widget4(UI10.EmptyWidget.EmptyWidget, {
      header: i18nString9(UIStrings9.noCookieSelected),
      text: i18nString9(UIStrings9.selectACookieToPreviewItsValue)
    })}></devtools-widget>`}
        </devtools-widget>
      </devtools-split-view>
    </devtools-widget>
  `,
    // clang-format on
    target,
    { container: { attributes: { jslog: `${VisualLogging5.pane("cookies-data")}` } } }
  );
};
var CookieItemsView = class extends UI10.Widget.VBox {
  #view;
  #model;
  #cookieDomain;
  #onlyIssuesFilterUI;
  #allCookies;
  #shownCookies;
  #selectedCookie;
  #toolbar;
  constructor(model, cookieDomain, view = DEFAULT_VIEW6) {
    super();
    this.#view = view;
    this.#model = model;
    this.#cookieDomain = cookieDomain;
    this.#onlyIssuesFilterUI = new UI10.Toolbar.ToolbarCheckbox(
      i18nString9(UIStrings9.onlyShowCookiesWithAnIssue),
      i18nString9(UIStrings9.onlyShowCookiesWhichHaveAn),
      () => {
        this.#updateWithCookies(this.#allCookies);
      },
      "only-show-cookies-with-issues"
    );
    this.#allCookies = [];
    this.#shownCookies = [];
    this.#selectedCookie = null;
    this.setCookiesDomain(model, cookieDomain);
    this.requestUpdate();
  }
  setCookiesDomain(model, domain) {
    this.#model.removeEventListener(SDK10.CookieModel.Events.COOKIE_LIST_UPDATED, this.#onCookieListUpdate, this);
    this.#model = model;
    this.#cookieDomain = domain;
    this.#toolbar?.setCanClearOriginSiteData(Boolean(this.#clearableOrigin(domain)));
    this.refreshItems();
    this.#model.addEventListener(SDK10.CookieModel.Events.COOKIE_LIST_UPDATED, this.#onCookieListUpdate, this);
  }
  performUpdate() {
    const that = this;
    const output = {
      set toolbar(toolbar9) {
        if (that.#toolbar === toolbar9) {
          return;
        }
        that.#toolbar = toolbar9;
        that.#toolbar.appendToolbarItem(that.#onlyIssuesFilterUI);
        that.#toolbar.setCanClearOriginSiteData(Boolean(that.#clearableOrigin(that.#cookieDomain)));
        that.#updateWithCookies(that.#allCookies);
      }
    };
    const cookiesData = {
      cookies: this.#shownCookies,
      cookieToBlockedReasons: this.#model.getCookieToBlockedReasonsMap()
    };
    const parsedURL = Common8.ParsedURL.ParsedURL.fromString(this.#cookieDomain);
    const host = parsedURL ? parsedURL.host : "";
    const input = {
      cookieDomain: host,
      cookiesData,
      onSaveCookie: this.#saveCookie.bind(this),
      onRefresh: this.refreshItems.bind(this),
      onSelect: this.#handleCookieSelected.bind(this),
      onDelete: this.#deleteCookie.bind(this),
      onDeleteSelectedItems: this.deleteSelectedItem.bind(this),
      onDeleteAllItems: this.deleteAllItems.bind(this),
      onClearOriginSiteData: this.clearOriginSiteData.bind(this),
      onRefreshItems: this.refreshItems.bind(this),
      selectedCookie: this.#selectedCookie,
      aiButtonIsEnabled: this.#isAiButtonEnabled(),
      onPopulateAiContextMenu: this.#onPopulateAiContextMenu.bind(this),
      onAiButtonClick: this.#onAiButtonClick.bind(this),
      aiButtonTitle: this.#isAiButtonEnabled() ? UI10.ActionRegistry.ActionRegistry.instance().getAction("ai-assistance.storage-floating-button").title() : void 0
    };
    this.#view(input, output, this.contentElement);
  }
  wasShown() {
    super.wasShown();
    this.refreshItems();
  }
  #showPreview(cookie) {
    if (cookie === this.#selectedCookie) {
      return;
    }
    this.#selectedCookie = cookie;
    this.requestUpdate();
  }
  #updateAiAssistanceContext(cookie) {
    if (cookie && cookie.httpOnly()) {
      UI10.Context.Context.instance().setFlavor(AiAssistanceModel.StorageItem.StorageItem, null);
      return;
    }
    const target = SDK10.TargetManager.TargetManager.instance().primaryPageTarget();
    const mainPageOrigin = target?.inspectedURL() ? Common8.ParsedURL.ParsedURL.extractOrigin(target.inspectedURL()) : "";
    if (!mainPageOrigin) {
      UI10.Context.Context.instance().setFlavor(AiAssistanceModel.StorageItem.StorageItem, null);
      return;
    }
    const storageItem = new AiAssistanceModel.StorageItem.CookieItem(mainPageOrigin, this.#cookieDomain, cookie?.name());
    UI10.Context.Context.instance().setFlavor(AiAssistanceModel.StorageItem.StorageItem, storageItem);
  }
  #handleCookieSelected(selectedCookie) {
    if (!this.#toolbar) {
      return;
    }
    this.#toolbar.setCanDeleteSelected(Boolean(selectedCookie));
    this.#showPreview(selectedCookie);
    this.#updateAiAssistanceContext(selectedCookie);
  }
  async #saveCookie(newCookie, oldCookie) {
    if (oldCookie && newCookie.key() !== oldCookie.key()) {
      await this.#model.deleteCookie(oldCookie);
    }
    return await this.#model.saveCookie(newCookie);
  }
  #deleteCookie(cookie, callback) {
    void this.#model.deleteCookie(cookie).then(callback);
  }
  #updateWithCookies(allCookies) {
    if (!this.#toolbar) {
      return;
    }
    this.#allCookies = allCookies;
    this.#shownCookies = this.filter(allCookies, (cookie) => `${cookie.name()} ${cookie.value()} ${cookie.domain()}`);
    if (this.#toolbar.hasFilter()) {
      this.#toolbar.setDeleteAllTitle(i18nString9(UIStrings9.clearFilteredCookies));
      this.#toolbar.setDeleteAllGlyph("filter-clear");
    } else {
      this.#toolbar.setDeleteAllTitle(i18nString9(UIStrings9.clearAllCookies));
      this.#toolbar.setDeleteAllGlyph("clear-list");
    }
    UI10.ARIAUtils.LiveAnnouncer.alert(
      i18nString9(UIStrings9.numberOfCookiesShownInTableS, { PH1: this.#shownCookies.length })
    );
    this.#toolbar.setCanFilter(true);
    this.#toolbar.setCanDeleteAll(this.#shownCookies.length > 0);
    this.#toolbar.setCanDeleteSelected(Boolean(this.#selectedCookie));
    this.requestUpdate();
  }
  filter(items, keyFunction) {
    const predicate = (object) => {
      if (!this.#onlyIssuesFilterUI.checked()) {
        return true;
      }
      if (object instanceof SDK10.Cookie.Cookie) {
        return IssuesManager.RelatedIssue.hasIssues(object, IssuesManager.IssuesManager.IssuesManager.instance());
      }
      return false;
    };
    return items.filter((item4) => this.#toolbar?.filterRegex?.test(keyFunction(item4)) ?? true).filter(predicate);
  }
  /**
   * This will only delete the currently visible cookies.
   */
  deleteAllItems() {
    UI10.Context.Context.instance().setFlavor(AiAssistanceModel.StorageItem.StorageItem, null);
    this.#showPreview(null);
    void this.#model.deleteCookies(this.#shownCookies);
  }
  #clearableOrigin(domain) {
    const parsedURL = Common8.ParsedURL.ParsedURL.fromString(domain);
    if (!parsedURL || !parsedURL.host) {
      return null;
    }
    const origin = parsedURL.securityOrigin();
    if (!origin || origin === "data:" || origin === "null") {
      return null;
    }
    return origin;
  }
  clearOriginSiteData() {
    const origin = this.#clearableOrigin(this.#cookieDomain);
    if (!origin) {
      return;
    }
    const target = this.#model.target();
    const storageKeyManager = target.model(SDK10.StorageKeyManager.StorageKeyManager);
    const storageKeys = storageKeyManager?.storageKeys() ?? [];
    const firstPartyKey = `${origin}/`;
    const storageKey = storageKeys.find((key) => key === firstPartyKey) ?? storageKeys.find((key) => SDK10.StorageKeyManager.parseStorageKey(key).origin === origin) ?? firstPartyKey;
    UI10.Context.Context.instance().setFlavor(AiAssistanceModel.StorageItem.StorageItem, null);
    this.#showPreview(null);
    StorageView.clear(target, storageKey, origin, AllStorageTypes, false);
    showOriginSiteDataClearedSnackbar(origin);
  }
  deleteSelectedItem() {
    const cookie = this.#selectedCookie;
    if (cookie) {
      this.#showPreview(null);
      void this.#model.deleteCookie(cookie);
    }
  }
  #onCookieListUpdate() {
    void this.#model.getCookiesForDomain(this.#cookieDomain).then(this.#updateWithCookies.bind(this));
  }
  refreshItems() {
    void this.#model.getCookiesForDomain(this.#cookieDomain, true).then(this.#updateWithCookies.bind(this));
  }
  #isAiButtonEnabled() {
    return UI10.ActionRegistry.ActionRegistry.instance().hasAction("ai-assistance.storage-floating-button");
  }
  #onPopulateAiContextMenu(cookie, contextMenu) {
    const openAiAssistanceId = "ai-assistance.application-panel-context";
    if (this.#isAiButtonEnabled() && UI10.ActionRegistry.ActionRegistry.instance().hasAction(openAiAssistanceId)) {
      this.#updateAiAssistanceContext(cookie);
      if (UI10.Context.Context.instance().flavor(AiAssistanceModel.StorageItem.StorageItem)) {
        contextMenu.footerSection().appendAction(openAiAssistanceId);
      }
    }
  }
  #onAiButtonClick(cookie, _event) {
    this.#updateAiAssistanceContext(cookie);
    const actionRegistry = UI10.ActionRegistry.ActionRegistry.instance();
    const storageFloatingButtonId = "ai-assistance.storage-floating-button";
    if (actionRegistry.hasAction(storageFloatingButtonId)) {
      void actionRegistry.getAction(storageFloatingButtonId).execute();
    }
  }
};

// ../../front_end/panels/application/DeviceBoundSessionsView.ts
var DeviceBoundSessionsView_exports = {};
__export(DeviceBoundSessionsView_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW7,
  DeviceBoundSessionsView: () => DeviceBoundSessionsView
});
import "../../ui/components/report_view/report_view.js";
import "../../ui/legacy/components/data_grid/data_grid.js";
import * as i18n19 from "../../core/i18n/i18n.js";
import * as SourceFrame from "../../ui/legacy/components/source_frame/source_frame.js";
import * as UI11 from "../../ui/legacy/legacy.js";
import { Directives as Directives3, html as html8, nothing as nothing5, render as render8 } from "../../ui/lit/lit.js";
import * as VisualLogging6 from "../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/application/deviceBoundSessionsView.css.js
var deviceBoundSessionsView_css_default = `/*
 * Copyright 2026 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */
@scope to (devtools-widget > *) {
  .device-bound-session-grid-wrapper {
    margin: 0 var(--sys-size-9) var(--sys-size-3);
  }

  .device-bound-session-grid-wrapper devtools-data-grid {
    display: block;
  }

  .device-bound-session-view-wrapper,
  .device-bound-session-sidebar {
    overflow-y: auto;
    scroll-behavior: smooth;
    padding-bottom: var(--sys-size-9);
  }

  .device-bound-session-no-events-wrapper,
  .device-bound-session-no-event-details {
    padding: 0 var(--sys-size-9);
  }

  .device-bound-sessions-toolbar {
    background-color: var(--sys-color-cdt-base-container);
    border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
  }
}

/*# sourceURL=${import.meta.resolve("./deviceBoundSessionsView.css")} */`;

// ../../front_end/panels/application/DeviceBoundSessionsView.ts
var { widget: widget5 } = UI11.Widget;
var UIStrings10 = {
  /**
   *@description Label for the site in the device bound sessions view of the Application panel.
   */
  keySite: "Site",
  /**
   *@description Label for the session ID in the device bound sessions view of the Application panel.
   */
  keyId: "ID",
  /**
   *@description Label for the refresh URL in the device bound sessions view of the Application panel.
   */
  refreshUrl: "Refresh URL",
  /**
   *@description Section header and datagrid name for the session scope in the device bound sessions view of the Application panel.
   */
  scope: "Scope",
  /**
   *@description Section header and datagrid name for cookies in the device bound sessions view of the Application panel.
   */
  cookieCravings: "Cookies",
  /**
   *@description Column header for the cookie name in the cookies datagrid of the device bound sessions view in the Application panel.
   */
  name: "Name",
  /**
   *@description Label for the expiration date in the device bound sessions view of the Application panel.
   */
  expiryDate: "Expiry date",
  /**
   *@description Label for a cached cryptographic challenge in the device bound sessions view of the Application panel.
   */
  cachedChallenge: "Cached challenge",
  /**
   *@description Label for the allowed refresh initiators in the device bound sessions view of the Application panel.
   */
  allowedRefreshInitiators: "Allowed refresh initiators",
  /**
   *@description Section header for the session configuration in the device bound sessions view of the Application panel.
   */
  sessionConfig: "Session config",
  /**
   *@description Label for the origin in the device bound sessions view of the Application panel.
   */
  origin: "Origin",
  /**
   *@description Label indicating whether a site is included in the device bound sessions view of the Application panel.
   */
  includeSite: "Include site",
  /**
   *@description Value indicating affirmative or true in the device bound sessions view of the Application panel.
   */
  yes: "Yes",
  /**
   *@description Value indicating negative or false in the device bound sessions view of the Application panel.
   */
  no: "No",
  /**
   *@description Column header for the URL host pattern in the scope datagrid of the device bound sessions view in the Application panel.
   */
  ruleHostPattern: "Host pattern",
  /**
   *@description Column header for the URL path prefix in the scope datagrid of the device bound sessions view in the Application panel.
   */
  rulePathPrefix: "Path prefix",
  /**
   *@description Column header for the rule type in the scope datagrid of the device bound sessions view in the Application panel.
   */
  ruleType: "Rule type",
  /**
   *@description Table cell value indicating that a rule excludes a URL in the device bound sessions view of the Application panel.
   */
  ruleTypeExclude: "Exclude",
  /**
   *@description Table cell value indicating that a rule includes a URL in the device bound sessions view of the Application panel.
   */
  ruleTypeInclude: "Include",
  /**
   *@description Event type label for a creation event in the device bound sessions view of the Application panel.
   */
  creation: "Creation",
  /**
   *@description Event type label for a refresh event in the device bound sessions view of the Application panel.
   */
  refresh: "Refresh",
  /**
   *@description Event type label and report key for a challenge event in the device bound sessions view of the Application panel.
   */
  challenge: "Challenge",
  /**
   *@description Event type label for a termination event in the device bound sessions view of the Application panel.
   */
  termination: "Termination",
  /**
   *@description Event type label for an unknown event in the device bound sessions view of the Application panel.
   */
  unknown: "Unknown",
  /**
   *@description Section header and datagrid name for events in the device bound sessions view of the Application panel.
   */
  events: "Events",
  /**
   *@description Section header and accessible label for event details in the device bound sessions view of the Application panel.
   */
  eventDetails: "Event details",
  /**
   *@description Accessible label for the session details area in the device bound sessions view of the Application panel.
   */
  sessionDetails: "Session details",
  /**
   *@description Empty state text displayed in the event details sidebar when no event row is selected in the device bound sessions view of the Application panel.
   */
  selectEventToViewDetails: "Select an event row to view details",
  /**
   *@description Column header for the event type in the events datagrid of the device bound sessions view in the Application panel.
   */
  type: "Type",
  /**
   *@description Column header for the date and time that an event occurred in the events datagrid of the device bound sessions view in the Application panel.
   */
  timestamp: "Date",
  /**
   *@description Column header for the event result in the events datagrid of the device bound sessions view in the Application panel.
   */
  result: "Result",
  /**
   *@description Table cell or report value indicating that an event succeeded in the device bound sessions view of the Application panel.
   */
  success: "Success",
  /**
   *@description Table cell or report value indicating that an event had an error in the device bound sessions view of the Application panel.
   */
  error: "Error",
  /**
   *@description Message displayed when no events have been logged in the device bound sessions view of the Application panel.
   */
  noEvents: "No events have been logged yet",
  /**
   *@description Label for the checkbox to keep the event log across page reloads in the device bound sessions view of the Application panel.
   */
  preserveLog: "Keep log",
  /**
   *@description Tooltip text for the keep log checkbox in the device bound sessions view of the Application panel.
   */
  doNotClearLogOnPageReload: "Don\u2019t clear log on page reload/navigation",
  /**
   *@description Label for the session ID in the event details section of the device bound sessions view in the Application panel.
   */
  sessionId: "Session ID",
  /**
   *@description Label for the event result in the event details section of the device bound sessions view in the Application panel.
   */
  eventResult: "Event result",
  /**
   *@description Label for the fetch result in the event details section of the device bound sessions view in the Application panel.
   */
  fetchResult: "Fetch result",
  /**
   *@description Label indicating whether the session configuration was updated in the event details section of the device bound sessions view in the Application panel.
   */
  updatedSessionConfig: "Updated session config",
  /**
   *@description Label for the refresh result in the event details section of the device bound sessions view in the Application panel.
   */
  refreshResult: "Refresh result",
  /**
   *@description Label indicating whether an event caused HTTP requests to be deferred in the event details section of the device bound sessions view in the Application panel.
   */
  causedAnyRequestDeferrals: "Caused any request deferrals",
  /**
   *@description Label for the challenge result in the event details section of the device bound sessions view in the Application panel.
   */
  challengeResult: "Challenge result",
  /**
   *@description Label for the deletion reason in the event details section of the device bound sessions view in the Application panel.
   */
  deletionReason: "Deletion reason",
  /**
   *@description Label for the URL of a failed network request in the event details section of the device bound sessions view in the Application panel.
   */
  failedRequestUrl: "Failed request URL",
  /**
   *@description Label for the network error of a failed network request in the event details section of the device bound sessions view in the Application panel.
   */
  failedRequestNetError: "Net error",
  /**
   *@description Label for the HTTP response error code of a failed network request in the event details section of the device bound sessions view in the Application panel.
   */
  failedRequestResponseCode: "Response error code",
  /**
   *@description Label for the response body of a failed network request in the event details section of the device bound sessions view in the Application panel.
   */
  failedRequestResponseBody: "Response body",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel. Key refers to a cryptographic key.
   */
  signingKeyGenerationError: "Signing key generation error",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel. Key refers to a cryptographic key.
   */
  attestationKeyGenerationError: "Attestation key generation error",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel. Signing refers to cryptographic signing.
   */
  signingError: "Signing error",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel. Signing refers to cryptographic signing.
   */
  transientSigningError: "Transient signing error",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel.
   */
  serverRequestedTermination: "Server requested termination",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel.
   */
  invalidSessionId: "Invalid session ID",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel. Challenge refers to a cryptographic string challenge.
   */
  invalidChallenge: "Invalid challenge",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel. Challenge refers to a cryptographic string challenge.
   */
  tooManyChallenges: "Too many challenges",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel.
   */
  invalidFetcherUrl: "Invalid fetcher URL",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel.
   */
  invalidRefreshUrl: "Invalid refresh URL",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel.
   */
  transientHttpError: "Transient HTTP error",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel. This means there is a URL origin written into a session configuration's scope that is causing failures because it's for a different site.
   */
  scopeOriginSameSiteMismatch: "Same-site mismatch scope origin",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel. This means the session configuration's URL for refreshing is causing failures because it's for a different site.
   */
  refreshUrlSameSiteMismatch: "Same-site mismatch refresh URL",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel. This means the session configuration's session ID does not match the relevant session ID.
   */
  mismatchedSessionId: "Mismatched session ID",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel.
   */
  missingScope: "Missing scope",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel. This means the credentials field in the session configuration is missing.
   */
  noCredentials: "No credentials",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel.
   */
  subdomainRegistrationWellKnownUnavailable: "Subdomain registration .well-known unavailable",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel.
   */
  subdomainRegistrationUnauthorized: ".well-known didn\u2019t authorize registration by subdomain",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel.
   */
  subdomainRegistrationWellKnownMalformed: "Subdomain registration .well-known content malformed",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel.
   */
  sessionProviderWellKnownUnavailable: "Session provider .well-known unavailable",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel.
   */
  relyingPartyWellKnownUnavailable: "Relying party .well-known unavailable",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel. This refers to a JSON Web Key thumbprint (https://www.rfc-editor.org/rfc/rfc7638). Federated sessions are described in https://w3c.github.io/webappsec-dbsc/.
   */
  federatedKeyThumbprintMismatch: "Federated key had incorrect thumbprint",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel. Federated sessions are described in https://w3c.github.io/webappsec-dbsc/.
   */
  invalidFederatedSessionUrl: "Federated provider URL not valid",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel. Federated sessions are described in https://w3c.github.io/webappsec-dbsc/.
   */
  invalidFederatedKey: "Federated key invalid",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel. Origin labels are described in https://w3c.github.io/webappsec-dbsc/.
   */
  tooManyRelyingOriginLabels: "Too many relying origin labels in .well-known",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel.
   */
  boundCookieSetForbidden: "Registration in a context that can\u2019t set bound cookies",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel.
   */
  netError: "Network error",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel.
   */
  proxyError: "Proxy error",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel.
   */
  emptySessionConfig: "Empty session configuration for registration",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel.
   */
  invalidCredentialsConfig: "Invalid credentials configuration",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel.
   */
  invalidCredentialsType: "Invalid credentials - empty or non-cookie type",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel.
   */
  invalidCredentialsEmptyName: "Invalid credentials - empty name",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel.
   */
  invalidCredentialsCookie: "Invalid credentials - cookie invalid",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel.
   */
  persistentHttpError: "Persistent HTTP error",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel. Challenge refers to a cryptographic string challenge.
   */
  registrationAttemptedChallenge: "Registration returned challenge error response code",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel. This refers to a URL's origin.
   */
  invalidScopeOrigin: "Invalid scope origin",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel. This refers to an URL's path / origin.
   */
  scopeOriginContainsPath: "Scope origin contains a path",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel. This refers to an HTTP request's initiator.
   */
  refreshInitiatorNotString: "Allowed refresh initiator isn\u2019t a string",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel. This refers to an HTTP request's initiator and a URL's host.
   */
  refreshInitiatorInvalidHostPattern: "Allowed refresh initiator has invalid host pattern",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel. Scope specification is defined in https://w3c.github.io/webappsec-dbsc/.
   */
  invalidScopeSpecification: "Invalid scope specification",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel. Scope specification is defined in https://w3c.github.io/webappsec-dbsc/.
   */
  missingScopeSpecificationType: "Missing scope specification type",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel. Scope specification is defined in https://w3c.github.io/webappsec-dbsc/.
   */
  emptyScopeSpecificationDomain: "Empty scope specification domain",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel. Scope specification is defined in https://w3c.github.io/webappsec-dbsc/.
   */
  emptyScopeSpecificationPath: "Empty scope specification path",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel. Scope specification is defined in https://w3c.github.io/webappsec-dbsc/.
   */
  invalidScopeSpecificationType: "Scope specification type is neither include nor exclude",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel. Scope specification is defined in https://w3c.github.io/webappsec-dbsc/.
   */
  invalidScopeIncludeSite: "Invalid include_site in scope",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel. Scope specification is defined in https://w3c.github.io/webappsec-dbsc/.
   */
  missingScopeIncludeSite: "Missing include_site in scope",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel. Federated sessions are defined in https://w3c.github.io/webappsec-dbsc/.
   */
  federatedNotAuthorizedByProvider: "Federated session not authorized by provider .well-known",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel. Federated sessions are defined in https://w3c.github.io/webappsec-dbsc/.
   */
  federatedNotAuthorizedByRelyingParty: "Federated session not authorized by relying party .well-known",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel. Federated sessions are defined in https://w3c.github.io/webappsec-dbsc/.
   */
  sessionProviderWellKnownMalformed: "Session provider .well-known content malformed",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel. Federated sessions are defined in https://w3c.github.io/webappsec-dbsc/.
   */
  sessionProviderWellKnownHasProviderOrigin: "Session provider .well-known content has provider_origin",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel. Federated sessions are defined in https://w3c.github.io/webappsec-dbsc/.
   */
  relyingPartyWellKnownMalformed: "Relying party .well-known content malformed",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel. Federated sessions are defined in https://w3c.github.io/webappsec-dbsc/.
   */
  relyingPartyWellKnownHasRelyingOrigins: "Relying party .well-known content has relying_origins",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel. Federated sessions are defined in https://w3c.github.io/webappsec-dbsc/.
   */
  invalidFederatedSessionProviderSessionMissing: "Federated session invalid due to provider session not found",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel. Federated sessions are defined in https://w3c.github.io/webappsec-dbsc/.
   */
  invalidFederatedSessionWrongProviderOrigin: "Federated session invalid due to provider origin mismatch",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel.
   */
  invalidCredentialsCookieCreationTime: "Invalid credentials - cookie creation time invalid",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel.
   */
  invalidCredentialsCookieName: "Invalid credentials - cookie name invalid",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel.
   */
  invalidCredentialsCookieParsing: "Invalid credentials - cookie parsing failed",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel.
   */
  invalidCredentialsCookieUnpermittedAttribute: "Invalid credentials - cookie attribute not permitted",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel.
   */
  invalidCredentialsCookieInvalidDomain: "Invalid credentials - cookie invalid domain",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel.
   */
  invalidCredentialsCookiePrefix: "Invalid credentials - cookie invalid prefix",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel. Scope specification is defined in https://w3c.github.io/webappsec-dbsc/.
   */
  invalidScopeRulePath: "Invalid scope rule path",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel. Scope specification is defined in https://w3c.github.io/webappsec-dbsc/.
   */
  invalidScopeRuleHostPattern: "Invalid scope rule host pattern",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel. A session can be scoped to just a specific URL origin. This error means that the session's origin does not match the provided URL host pattern.
   */
  scopeRuleOriginScopedHostPatternMismatch: "Origin-scoped session has mismatch between host pattern and origin",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel. A session can be scoped to an entire site. This error means that the session's site does not match the provided URL host pattern.
   */
  scopeRuleSiteScopedHostPatternMismatch: "Site-scoped session has mismatch between host pattern and site",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel. This refers to cryptographic signing.
   */
  signingQuotaExceeded: "Signing quota exceeded",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel.
   */
  invalidConfigJson: "Invalid session configuration JSON",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel. Federated sessions are defined in https://w3c.github.io/webappsec-dbsc/. Key refers to a cryptographic key.
   */
  invalidFederatedSessionProviderFailedToRestoreKey: "Federated session invalid due to failure to restore session provider key",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel. Key refers to a cryptographic key.
   */
  failedToUnwrapKey: "Failed to unwrap key",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel.
   */
  sessionDeletedDuringRefresh: "Session deleted during refresh",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel.
   */
  refreshed: "Refreshed",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel.
   */
  initializedService: "Service initialized",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel.
   */
  unreachable: "Endpoint unreachable",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel.
   */
  serverError: "Endpoint transient error",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel.
   */
  fatalError: "Fatal error",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel.
   */
  noSessionId: "No session ID",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel.
   */
  noSessionMatch: "No matching session ID",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel.
   */
  cantSetBoundCookie: "Not allowed to set bound cookie",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel.
   */
  expired: "Expired",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel. Key refers to a cryptographic key. This means there was an attempt to read a key from disk but it failed.
   */
  failedToRestoreKey: "Failed to restore key from disk",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel.
   */
  storagePartitionCleared: "Removed from storage partition",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel.
   */
  clearBrowsingData: "User-initiated browser data removal",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel.
   */
  invalidSessionParams: "Invalid session parameters",
  /**
   *@description Explanation for an event outcome in the device bound sessions view of the Application panel.
   */
  refreshFatalError: "Fatal error during refresh"
};
var str_10 = i18n19.i18n.registerUIStrings("panels/application/DeviceBoundSessionsView.ts", UIStrings10);
var i18nString10 = i18n19.i18n.getLocalizedString.bind(void 0, str_10);
var DEFAULT_VIEW7 = (input, _output, target) => {
  const { sessionAndEvents, preserveLogSetting, defaultTitle, defaultDescription, selectedEvent, onEventRowSelected } = input;
  const toolbarHtml = preserveLogSetting ? html8`
        <devtools-toolbar class="device-bound-sessions-toolbar">
        <devtools-checkbox title=${i18nString10(UIStrings10.doNotClearLogOnPageReload)} ${UI11.UIUtils.bindToSetting(preserveLogSetting)}>${i18nString10(UIStrings10.preserveLog)}</devtools-checkbox>
        </devtools-toolbar>
  ` : nothing5;
  if (!sessionAndEvents) {
    if (!defaultTitle || !defaultDescription) {
      render8(nothing5, target);
      return;
    }
    render8(
      html8`
      <style>${deviceBoundSessionsView_css_default}</style>
      ${toolbarHtml}
      <devtools-widget ${widget5(UI11.EmptyWidget.EmptyWidget, { header: defaultTitle, text: defaultDescription })} jslog=${VisualLogging6.pane("device-bound-sessions-empty")}></devtools-widget>
    `,
      target,
      { container: { attributes: { jslog: `${VisualLogging6.pane("device-bound-sessions")}` } } }
    );
    return;
  }
  let sessionDetailsHtml;
  if (sessionAndEvents.session) {
    const { key, inclusionRules, cookieCravings } = sessionAndEvents.session;
    sessionDetailsHtml = html8`
        <devtools-report>
          <devtools-report-section-header role="heading" aria-level="2">${i18nString10(UIStrings10.sessionConfig)}</devtools-report-section-header>
          <devtools-report-key>${i18nString10(UIStrings10.keySite)}</devtools-report-key>
          <devtools-report-value>${key.site}</devtools-report-value>
          <devtools-report-key>${i18nString10(UIStrings10.keyId)}</devtools-report-key>
          <devtools-report-value>${key.id}</devtools-report-value>
          <devtools-report-key>${i18nString10(UIStrings10.refreshUrl)}</devtools-report-key>
          <devtools-report-value>${sessionAndEvents.session.refreshUrl}</devtools-report-value>
          <devtools-report-key>${i18nString10(UIStrings10.expiryDate)}</devtools-report-key>
          <devtools-report-value>${new Date(sessionAndEvents.session.expiryDate * 1e3).toLocaleString()}</devtools-report-value>
          <devtools-report-key>${i18nString10(UIStrings10.cachedChallenge)}</devtools-report-key>
          <devtools-report-value>${sessionAndEvents.session.cachedChallenge || ""}</devtools-report-value>
          <devtools-report-key>${i18nString10(UIStrings10.allowedRefreshInitiators)}</devtools-report-key>
          <devtools-report-value>${sessionAndEvents.session.allowedRefreshInitiators.join(", ")}</devtools-report-value>
          <devtools-report-section-header role="heading" aria-level="2">${i18nString10(UIStrings10.scope)}</devtools-report-section-header>
          <devtools-report-key>${i18nString10(UIStrings10.origin)}</devtools-report-key>
          <devtools-report-value>${inclusionRules.origin}</devtools-report-value>
          <devtools-report-key>${i18nString10(UIStrings10.includeSite)}</devtools-report-key>
          <devtools-report-value>${boolToString(inclusionRules.includeSite)}</devtools-report-value>
        </devtools-report>
        ${inclusionRules.urlRules.length > 0 ? html8`
          <div class="device-bound-session-grid-wrapper">
            <devtools-data-grid class="device-bound-session-url-rules-grid" striped inline name=${i18nString10(UIStrings10.scope)}>
              <table>
                <thead>
                  <tr>
                    <th id="should-include" sortable>${i18nString10(UIStrings10.ruleType)}</th>
                    <th id="host-pattern" sortable>${i18nString10(UIStrings10.ruleHostPattern)}</th>
                    <th id="path-prefix" sortable>${i18nString10(UIStrings10.rulePathPrefix)}</th>
                  </tr>
                </thead>
                <tbody>
                  ${inclusionRules.urlRules.map((rule) => html8`
                    <tr>
                      <td>${ruleTypeToString(rule.ruleType)}</td>
                      <td>${rule.hostPattern}</td>
                      <td>${rule.pathPrefix}</td>
                    </tr>
                  `)}
                </tbody>
              </table>
            </devtools-data-grid>
          </div>
        ` : nothing5}
        <devtools-report-section-header role="heading" aria-level="2">${i18nString10(UIStrings10.cookieCravings)}</devtools-report-section-header>
        ${cookieCravings.length > 0 ? html8`
          <div class="device-bound-session-grid-wrapper">
            <devtools-data-grid class="device-bound-session-cookie-cravings-grid" striped inline name=${i18nString10(UIStrings10.cookieCravings)}>
              <table>
                <thead>
                  <tr>
                    <th id="name" sortable>${i18nString10(UIStrings10.name)}</th>
                    <th id="domain" sortable>${i18n19.i18n.lockedString("Domain")}</th>
                    <th id="path" sortable>${i18n19.i18n.lockedString("Path")}</th>
                    <th id="secure" type="boolean" align="center" sortable>${i18n19.i18n.lockedString("Secure")}</th>
                    <th id="http-only" type="boolean" align="center" sortable>${i18n19.i18n.lockedString("HttpOnly")}</th>
                    <th id="same-site" sortable>${i18n19.i18n.lockedString("SameSite")}</th>
                  </tr>
                </thead>
                <tbody>
                  ${cookieCravings.map((craving) => html8`
                    <tr>
                      <td>${craving.name}</td>
                      <td>${craving.domain}</td>
                      <td>${craving.path}</td>
                      <td>${craving.secure}</td>
                      <td>${craving.httpOnly}</td>
                      <td>${craving.sameSite}</td>
                    </tr>
                  `)}
                </tbody>
              </table>
            </devtools-data-grid>
          </div>
        ` : nothing5}`;
  }
  const events = [...sessionAndEvents.eventsById.values()];
  const eventsHtml = html8`
      <devtools-report-section-header role="heading" aria-level="2">${i18nString10(UIStrings10.events)}</devtools-report-section-header>
          ${events.length > 0 && onEventRowSelected ? html8`
            <div class="device-bound-session-grid-wrapper">
                <devtools-data-grid class="device-bound-session-events-grid" striped inline name=${i18nString10(UIStrings10.events)} ${Directives3.ref((el) => {
    if (!el || !(el instanceof HTMLElement)) {
      return;
    }
    const grid = el;
    if (!selectedEvent) {
      grid.deselectRow();
    }
  })}>
                <table>
                  <thead>
                    <tr>
                      <th id="type" sortable>${i18nString10(UIStrings10.type)}</th>
                      <th id="timestamp" sortable>${i18nString10(UIStrings10.timestamp)}</th>
                      <th id="details" sortable>${i18nString10(UIStrings10.result)}</th>
                    </tr>
                  </thead>
                  <tbody>${events.map(({ event, timestamp }) => html8`
                      <tr @select=${() => onEventRowSelected(event)}>
                        <td>${getEventTypeString(event)}</td>
                        <td>${timestamp.toLocaleString()}</td>
                        <td>${succeededToString(event.succeeded)}</td>
                      </tr>
                    `)}
                  </tbody>
                </table>
              </devtools-data-grid>
            </div>
          ` : html8`<div class="device-bound-session-no-events-wrapper">${i18nString10(UIStrings10.noEvents)}</div>`}`;
  const failedRequestDetailsGetter = (failedRequest) => {
    if (!failedRequest) {
      return nothing5;
    }
    return html8`${failedRequest.requestUrl && html8`
          <devtools-report-key>${i18nString10(UIStrings10.failedRequestUrl)}</devtools-report-key>
          <devtools-report-value>${failedRequest.requestUrl}</devtools-report-value>`}
        ${failedRequest.netError && html8`
          <devtools-report-key>${i18nString10(UIStrings10.failedRequestNetError)}</devtools-report-key>
          <devtools-report-value>${failedRequest.netError}</devtools-report-value>`}
        ${failedRequest.responseError !== void 0 ? html8`
          <devtools-report-key>${i18nString10(UIStrings10.failedRequestResponseCode)}</devtools-report-key>
          <devtools-report-value>${failedRequest.responseError}</devtools-report-value>` : nothing5}
        ${failedRequest.responseErrorBody && html8`
          <devtools-report-key>${i18nString10(UIStrings10.failedRequestResponseBody)}</devtools-report-key>
          <devtools-report-value>
            ${widget5(SourceFrame.JSONView.SearchableJsonView, {
      jsonObject: tryParseJson(failedRequest.responseErrorBody)
    })}
          </devtools-report-value>`}`;
  };
  const creationEventDetails = selectedEvent?.creationEventDetails && html8`
          <devtools-report-key>${i18nString10(UIStrings10.fetchResult)}</devtools-report-key>
          <devtools-report-value>${fetchResultToString(selectedEvent.creationEventDetails.fetchResult)}</devtools-report-value>
            ${selectedEvent.creationEventDetails.newSession && html8`
              <devtools-report-key>${i18nString10(UIStrings10.updatedSessionConfig)}</devtools-report-key>
              <devtools-report-value>${i18nString10(UIStrings10.yes)}</devtools-report-value>
            `}
          ${failedRequestDetailsGetter(selectedEvent.creationEventDetails.failedRequest)}
      `;
  const refreshEventDetails = selectedEvent?.refreshEventDetails && html8`
          <devtools-report-key>${i18nString10(UIStrings10.refreshResult)}</devtools-report-key>
          <devtools-report-value>${refreshResultToString(selectedEvent.refreshEventDetails.refreshResult)}</devtools-report-value>
          <devtools-report-key>${i18nString10(UIStrings10.causedAnyRequestDeferrals)}</devtools-report-key>
          <devtools-report-value>${boolToString(!selectedEvent.refreshEventDetails.wasFullyProactiveRefresh)}</devtools-report-value>
            ${selectedEvent.refreshEventDetails.fetchResult && html8`
              <devtools-report-key>${i18nString10(UIStrings10.fetchResult)}</devtools-report-key>
              <devtools-report-value>${fetchResultToString(selectedEvent.refreshEventDetails.fetchResult)}</devtools-report-value>
            `}
            ${selectedEvent.refreshEventDetails.newSession && html8`
              <devtools-report-key>${i18nString10(UIStrings10.updatedSessionConfig)}</devtools-report-key>
              <devtools-report-value>${i18nString10(UIStrings10.yes)}</devtools-report-value>
            `}
          ${failedRequestDetailsGetter(selectedEvent.refreshEventDetails.failedRequest)}
      `;
  const challengeEventDetails = selectedEvent?.challengeEventDetails && html8`
          <devtools-report-key>${i18nString10(UIStrings10.challengeResult)}</devtools-report-key>
          <devtools-report-value>${challengeResultToString(selectedEvent.challengeEventDetails.challengeResult)}</devtools-report-value>
          <devtools-report-key>${i18nString10(UIStrings10.challenge)}</devtools-report-key>
          <devtools-report-value>${selectedEvent.challengeEventDetails.challenge}</devtools-report-value>
          `;
  const terminationEventDetails = selectedEvent?.terminationEventDetails && html8`
          <devtools-report-key>${i18nString10(UIStrings10.deletionReason)}</devtools-report-key>
          <devtools-report-value>${deletionReasonToString(selectedEvent.terminationEventDetails.deletionReason)}</devtools-report-value>
          `;
  const eventDetailsContentHtml = selectedEvent ? html8`
        <devtools-report>
          <devtools-report-key>${i18nString10(UIStrings10.keySite)}</devtools-report-key>
          <devtools-report-value>${selectedEvent.site}</devtools-report-value>
          <devtools-report-key>${i18nString10(UIStrings10.sessionId)}</devtools-report-key>
          <devtools-report-value>${selectedEvent.sessionId}</devtools-report-value>
          <devtools-report-key>${i18nString10(UIStrings10.type)}</devtools-report-key>
          <devtools-report-value>${getEventTypeString(selectedEvent)}</devtools-report-value>
          <devtools-report-key>${i18nString10(UIStrings10.eventResult)}</devtools-report-key>
          <devtools-report-value>${succeededToString(selectedEvent.succeeded)}</devtools-report-value>
          ${creationEventDetails}
          ${refreshEventDetails}
          ${challengeEventDetails}
          ${terminationEventDetails}
        </devtools-report>
    ` : html8`<div class="device-bound-session-no-event-details">${i18nString10(UIStrings10.selectEventToViewDetails)}</div>`;
  const eventDetailsHtml = html8`
      <devtools-report-section-header role="heading" aria-level="2">${i18nString10(UIStrings10.eventDetails)}</devtools-report-section-header>
      ${eventDetailsContentHtml}
  `;
  render8(
    html8`
        <style>${deviceBoundSessionsView_css_default}</style>
        ${toolbarHtml}
        <devtools-split-view sidebar-position="second">
          <div slot="main" class="device-bound-session-view-wrapper" role="region" aria-label=${i18nString10(UIStrings10.sessionDetails)}>
            ${sessionDetailsHtml || nothing5}
            ${eventsHtml}
          </div>
          <div slot="sidebar" class="device-bound-session-sidebar" role="region" aria-label=${i18nString10(UIStrings10.eventDetails)}>
            ${eventDetailsHtml}
          </div>
        </devtools-split-view>`,
    target
  );
};
var DeviceBoundSessionsView = class extends UI11.Widget.VBox {
  #site;
  #sessionId;
  #model;
  #view;
  #defaultTitle;
  #defaultDescription;
  #selectedEvent;
  constructor(view = DEFAULT_VIEW7) {
    super();
    this.#view = view;
  }
  showSession(model, site, sessionId) {
    this.#defaultTitle = void 0;
    this.#defaultDescription = void 0;
    this.#site = site;
    this.#sessionId = sessionId;
    this.#attachModel(model);
    this.performUpdate();
  }
  showDefault(model, defaultTitle, defaultDescription) {
    this.#defaultTitle = defaultTitle;
    this.#defaultDescription = defaultDescription;
    this.#site = void 0;
    this.#sessionId = void 0;
    this.#attachModel(model);
    this.performUpdate();
  }
  #attachModel(model) {
    if (this.#model) {
      this.#model.removeEventListener("EVENT_OCCURRED" /* EVENT_OCCURRED */, this.performUpdate, this);
      this.#model.removeEventListener("CLEAR_EVENTS" /* CLEAR_EVENTS */, this.performUpdate, this);
    }
    this.#model = model;
    this.#model.addEventListener("EVENT_OCCURRED" /* EVENT_OCCURRED */, this.performUpdate, this);
    this.#model.addEventListener("CLEAR_EVENTS" /* CLEAR_EVENTS */, this.performUpdate, this);
    if (this.#selectedEvent) {
      this.#selectedEvent = void 0;
    }
  }
  performUpdate() {
    let sessionAndEvents;
    let preserveLogSetting;
    if (this.#model) {
      preserveLogSetting = this.#model.getPreserveLogSetting();
      if (this.#site) {
        sessionAndEvents = this.#model.getSession(this.#site, this.#sessionId);
      }
    }
    this.#view(
      {
        sessionAndEvents,
        preserveLogSetting,
        defaultTitle: this.#defaultTitle,
        defaultDescription: this.#defaultDescription,
        selectedEvent: this.#selectedEvent,
        onEventRowSelected: this.#onEventRowSelected.bind(this)
      },
      void 0,
      this.contentElement
    );
  }
  #onEventRowSelected(selectedEvent) {
    this.#selectedEvent = selectedEvent;
    this.performUpdate();
  }
};
function ruleTypeToString(ruleType) {
  switch (ruleType) {
    case Network.DeviceBoundSessionUrlRuleRuleType.Exclude:
      return i18nString10(UIStrings10.ruleTypeExclude);
    case Network.DeviceBoundSessionUrlRuleRuleType.Include:
      return i18nString10(UIStrings10.ruleTypeInclude);
    default:
      return ruleType;
  }
}
function getEventTypeString(event) {
  if (event.creationEventDetails) {
    return i18nString10(UIStrings10.creation);
  }
  if (event.refreshEventDetails) {
    return i18nString10(UIStrings10.refresh);
  }
  if (event.challengeEventDetails) {
    return i18nString10(UIStrings10.challenge);
  }
  if (event.terminationEventDetails) {
    return i18nString10(UIStrings10.termination);
  }
  return i18nString10(UIStrings10.unknown);
}
function fetchResultToString(fetchResult) {
  switch (fetchResult) {
    case Network.DeviceBoundSessionFetchResult.Success:
      return i18nString10(UIStrings10.success);
    case Network.DeviceBoundSessionFetchResult.SigningKeyGenerationError:
      return i18nString10(UIStrings10.signingKeyGenerationError);
    case Network.DeviceBoundSessionFetchResult.AttestationKeyGenerationError:
      return i18nString10(UIStrings10.attestationKeyGenerationError);
    case Network.DeviceBoundSessionFetchResult.SigningError:
      return i18nString10(UIStrings10.signingError);
    case Network.DeviceBoundSessionFetchResult.TransientSigningError:
      return i18nString10(UIStrings10.transientSigningError);
    case Network.DeviceBoundSessionFetchResult.ServerRequestedTermination:
      return i18nString10(UIStrings10.serverRequestedTermination);
    case Network.DeviceBoundSessionFetchResult.InvalidSessionId:
      return i18nString10(UIStrings10.invalidSessionId);
    case Network.DeviceBoundSessionFetchResult.InvalidChallenge:
      return i18nString10(UIStrings10.invalidChallenge);
    case Network.DeviceBoundSessionFetchResult.TooManyChallenges:
      return i18nString10(UIStrings10.tooManyChallenges);
    case Network.DeviceBoundSessionFetchResult.InvalidFetcherUrl:
      return i18nString10(UIStrings10.invalidFetcherUrl);
    case Network.DeviceBoundSessionFetchResult.InvalidRefreshUrl:
      return i18nString10(UIStrings10.invalidRefreshUrl);
    case Network.DeviceBoundSessionFetchResult.TransientHttpError:
      return i18nString10(UIStrings10.transientHttpError);
    case Network.DeviceBoundSessionFetchResult.ScopeOriginSameSiteMismatch:
      return i18nString10(UIStrings10.scopeOriginSameSiteMismatch);
    case Network.DeviceBoundSessionFetchResult.RefreshUrlSameSiteMismatch:
      return i18nString10(UIStrings10.refreshUrlSameSiteMismatch);
    case Network.DeviceBoundSessionFetchResult.MismatchedSessionId:
      return i18nString10(UIStrings10.mismatchedSessionId);
    case Network.DeviceBoundSessionFetchResult.MissingScope:
      return i18nString10(UIStrings10.missingScope);
    case Network.DeviceBoundSessionFetchResult.NoCredentials:
      return i18nString10(UIStrings10.noCredentials);
    case Network.DeviceBoundSessionFetchResult.SubdomainRegistrationWellKnownUnavailable:
      return i18nString10(UIStrings10.subdomainRegistrationWellKnownUnavailable);
    case Network.DeviceBoundSessionFetchResult.SubdomainRegistrationUnauthorized:
      return i18nString10(UIStrings10.subdomainRegistrationUnauthorized);
    case Network.DeviceBoundSessionFetchResult.SubdomainRegistrationWellKnownMalformed:
      return i18nString10(UIStrings10.subdomainRegistrationWellKnownMalformed);
    case Network.DeviceBoundSessionFetchResult.SessionProviderWellKnownUnavailable:
      return i18nString10(UIStrings10.sessionProviderWellKnownUnavailable);
    case Network.DeviceBoundSessionFetchResult.RelyingPartyWellKnownUnavailable:
      return i18nString10(UIStrings10.relyingPartyWellKnownUnavailable);
    case Network.DeviceBoundSessionFetchResult.FederatedKeyThumbprintMismatch:
      return i18nString10(UIStrings10.federatedKeyThumbprintMismatch);
    case Network.DeviceBoundSessionFetchResult.InvalidFederatedSessionUrl:
      return i18nString10(UIStrings10.invalidFederatedSessionUrl);
    case Network.DeviceBoundSessionFetchResult.InvalidFederatedKey:
      return i18nString10(UIStrings10.invalidFederatedKey);
    case Network.DeviceBoundSessionFetchResult.TooManyRelyingOriginLabels:
      return i18nString10(UIStrings10.tooManyRelyingOriginLabels);
    case Network.DeviceBoundSessionFetchResult.BoundCookieSetForbidden:
      return i18nString10(UIStrings10.boundCookieSetForbidden);
    case Network.DeviceBoundSessionFetchResult.NetError:
      return i18nString10(UIStrings10.netError);
    case Network.DeviceBoundSessionFetchResult.ProxyError:
      return i18nString10(UIStrings10.proxyError);
    case Network.DeviceBoundSessionFetchResult.EmptySessionConfig:
      return i18nString10(UIStrings10.emptySessionConfig);
    case Network.DeviceBoundSessionFetchResult.InvalidCredentialsConfig:
      return i18nString10(UIStrings10.invalidCredentialsConfig);
    case Network.DeviceBoundSessionFetchResult.InvalidCredentialsType:
      return i18nString10(UIStrings10.invalidCredentialsType);
    case Network.DeviceBoundSessionFetchResult.InvalidCredentialsEmptyName:
      return i18nString10(UIStrings10.invalidCredentialsEmptyName);
    case Network.DeviceBoundSessionFetchResult.InvalidCredentialsCookie:
      return i18nString10(UIStrings10.invalidCredentialsCookie);
    case Network.DeviceBoundSessionFetchResult.PersistentHttpError:
      return i18nString10(UIStrings10.persistentHttpError);
    case Network.DeviceBoundSessionFetchResult.RegistrationAttemptedChallenge:
      return i18nString10(UIStrings10.registrationAttemptedChallenge);
    case Network.DeviceBoundSessionFetchResult.InvalidScopeOrigin:
      return i18nString10(UIStrings10.invalidScopeOrigin);
    case Network.DeviceBoundSessionFetchResult.ScopeOriginContainsPath:
      return i18nString10(UIStrings10.scopeOriginContainsPath);
    case Network.DeviceBoundSessionFetchResult.RefreshInitiatorNotString:
      return i18nString10(UIStrings10.refreshInitiatorNotString);
    case Network.DeviceBoundSessionFetchResult.RefreshInitiatorInvalidHostPattern:
      return i18nString10(UIStrings10.refreshInitiatorInvalidHostPattern);
    case Network.DeviceBoundSessionFetchResult.InvalidScopeSpecification:
      return i18nString10(UIStrings10.invalidScopeSpecification);
    case Network.DeviceBoundSessionFetchResult.MissingScopeSpecificationType:
      return i18nString10(UIStrings10.missingScopeSpecificationType);
    case Network.DeviceBoundSessionFetchResult.EmptyScopeSpecificationDomain:
      return i18nString10(UIStrings10.emptyScopeSpecificationDomain);
    case Network.DeviceBoundSessionFetchResult.EmptyScopeSpecificationPath:
      return i18nString10(UIStrings10.emptyScopeSpecificationPath);
    case Network.DeviceBoundSessionFetchResult.InvalidScopeSpecificationType:
      return i18nString10(UIStrings10.invalidScopeSpecificationType);
    case Network.DeviceBoundSessionFetchResult.InvalidScopeIncludeSite:
      return i18nString10(UIStrings10.invalidScopeIncludeSite);
    case Network.DeviceBoundSessionFetchResult.MissingScopeIncludeSite:
      return i18nString10(UIStrings10.missingScopeIncludeSite);
    case Network.DeviceBoundSessionFetchResult.FederatedNotAuthorizedByProvider:
      return i18nString10(UIStrings10.federatedNotAuthorizedByProvider);
    case Network.DeviceBoundSessionFetchResult.FederatedNotAuthorizedByRelyingParty:
      return i18nString10(UIStrings10.federatedNotAuthorizedByRelyingParty);
    case Network.DeviceBoundSessionFetchResult.SessionProviderWellKnownMalformed:
      return i18nString10(UIStrings10.sessionProviderWellKnownMalformed);
    case Network.DeviceBoundSessionFetchResult.SessionProviderWellKnownHasProviderOrigin:
      return i18nString10(UIStrings10.sessionProviderWellKnownHasProviderOrigin);
    case Network.DeviceBoundSessionFetchResult.RelyingPartyWellKnownMalformed:
      return i18nString10(UIStrings10.relyingPartyWellKnownMalformed);
    case Network.DeviceBoundSessionFetchResult.RelyingPartyWellKnownHasRelyingOrigins:
      return i18nString10(UIStrings10.relyingPartyWellKnownHasRelyingOrigins);
    case Network.DeviceBoundSessionFetchResult.InvalidFederatedSessionProviderSessionMissing:
      return i18nString10(UIStrings10.invalidFederatedSessionProviderSessionMissing);
    case Network.DeviceBoundSessionFetchResult.InvalidFederatedSessionWrongProviderOrigin:
      return i18nString10(UIStrings10.invalidFederatedSessionWrongProviderOrigin);
    case Network.DeviceBoundSessionFetchResult.InvalidCredentialsCookieCreationTime:
      return i18nString10(UIStrings10.invalidCredentialsCookieCreationTime);
    case Network.DeviceBoundSessionFetchResult.InvalidCredentialsCookieName:
      return i18nString10(UIStrings10.invalidCredentialsCookieName);
    case Network.DeviceBoundSessionFetchResult.InvalidCredentialsCookieParsing:
      return i18nString10(UIStrings10.invalidCredentialsCookieParsing);
    case Network.DeviceBoundSessionFetchResult.InvalidCredentialsCookieUnpermittedAttribute:
      return i18nString10(UIStrings10.invalidCredentialsCookieUnpermittedAttribute);
    case Network.DeviceBoundSessionFetchResult.InvalidCredentialsCookieInvalidDomain:
      return i18nString10(UIStrings10.invalidCredentialsCookieInvalidDomain);
    case Network.DeviceBoundSessionFetchResult.InvalidCredentialsCookiePrefix:
      return i18nString10(UIStrings10.invalidCredentialsCookiePrefix);
    case Network.DeviceBoundSessionFetchResult.InvalidScopeRulePath:
      return i18nString10(UIStrings10.invalidScopeRulePath);
    case Network.DeviceBoundSessionFetchResult.InvalidScopeRuleHostPattern:
      return i18nString10(UIStrings10.invalidScopeRuleHostPattern);
    case Network.DeviceBoundSessionFetchResult.ScopeRuleOriginScopedHostPatternMismatch:
      return i18nString10(UIStrings10.scopeRuleOriginScopedHostPatternMismatch);
    case Network.DeviceBoundSessionFetchResult.ScopeRuleSiteScopedHostPatternMismatch:
      return i18nString10(UIStrings10.scopeRuleSiteScopedHostPatternMismatch);
    case Network.DeviceBoundSessionFetchResult.SigningQuotaExceeded:
      return i18nString10(UIStrings10.signingQuotaExceeded);
    case Network.DeviceBoundSessionFetchResult.InvalidConfigJson:
      return i18nString10(UIStrings10.invalidConfigJson);
    case Network.DeviceBoundSessionFetchResult.InvalidFederatedSessionProviderFailedToRestoreKey:
      return i18nString10(UIStrings10.invalidFederatedSessionProviderFailedToRestoreKey);
    case Network.DeviceBoundSessionFetchResult.FailedToUnwrapKey:
      return i18nString10(UIStrings10.failedToUnwrapKey);
    case Network.DeviceBoundSessionFetchResult.SessionDeletedDuringRefresh:
      return i18nString10(UIStrings10.sessionDeletedDuringRefresh);
    default:
      return fetchResult;
  }
}
function refreshResultToString(refreshResult) {
  switch (refreshResult) {
    case Network.RefreshEventDetailsRefreshResult.Refreshed:
      return i18nString10(UIStrings10.refreshed);
    case Network.RefreshEventDetailsRefreshResult.InitializedService:
      return i18nString10(UIStrings10.initializedService);
    case Network.RefreshEventDetailsRefreshResult.Unreachable:
      return i18nString10(UIStrings10.unreachable);
    case Network.RefreshEventDetailsRefreshResult.ServerError:
      return i18nString10(UIStrings10.serverError);
    case Network.RefreshEventDetailsRefreshResult.FatalError:
      return i18nString10(UIStrings10.fatalError);
    case Network.RefreshEventDetailsRefreshResult.SigningQuotaExceeded:
      return i18nString10(UIStrings10.signingQuotaExceeded);
    default:
      return refreshResult;
  }
}
function challengeResultToString(challengeResult) {
  switch (challengeResult) {
    case Network.ChallengeEventDetailsChallengeResult.Success:
      return i18nString10(UIStrings10.success);
    case Network.ChallengeEventDetailsChallengeResult.NoSessionId:
      return i18nString10(UIStrings10.noSessionId);
    case Network.ChallengeEventDetailsChallengeResult.NoSessionMatch:
      return i18nString10(UIStrings10.noSessionMatch);
    case Network.ChallengeEventDetailsChallengeResult.CantSetBoundCookie:
      return i18nString10(UIStrings10.cantSetBoundCookie);
    default:
      return challengeResult;
  }
}
function deletionReasonToString(deletionReason) {
  switch (deletionReason) {
    case Network.TerminationEventDetailsDeletionReason.Expired:
      return i18nString10(UIStrings10.expired);
    case Network.TerminationEventDetailsDeletionReason.FailedToRestoreKey:
      return i18nString10(UIStrings10.failedToRestoreKey);
    case Network.TerminationEventDetailsDeletionReason.FailedToUnwrapKey:
      return i18nString10(UIStrings10.failedToUnwrapKey);
    case Network.TerminationEventDetailsDeletionReason.StoragePartitionCleared:
      return i18nString10(UIStrings10.storagePartitionCleared);
    case Network.TerminationEventDetailsDeletionReason.ClearBrowsingData:
      return i18nString10(UIStrings10.clearBrowsingData);
    case Network.TerminationEventDetailsDeletionReason.ServerRequested:
      return i18nString10(UIStrings10.serverRequestedTermination);
    case Network.TerminationEventDetailsDeletionReason.InvalidSessionParams:
      return i18nString10(UIStrings10.invalidSessionParams);
    case Network.TerminationEventDetailsDeletionReason.RefreshFatalError:
      return i18nString10(UIStrings10.refreshFatalError);
    default:
      return deletionReason;
  }
}
function boolToString(bool) {
  return bool ? i18nString10(UIStrings10.yes) : i18nString10(UIStrings10.no);
}
function succeededToString(succeeded) {
  return succeeded ? i18nString10(UIStrings10.success) : i18nString10(UIStrings10.error);
}
function tryParseJson(body) {
  let parsedBody;
  try {
    parsedBody = JSON.parse(body);
  } catch {
    return { body };
  }
  if (typeof parsedBody === "object" && parsedBody !== null) {
    return parsedBody;
  }
  return { body: parsedBody };
}

// ../../front_end/panels/application/DOMStorageItemsView.ts
var DOMStorageItemsView_exports = {};
__export(DOMStorageItemsView_exports, {
  DOMStorageItemsView: () => DOMStorageItemsView
});
import * as Common9 from "../../core/common/common.js";
import * as i18n23 from "../../core/i18n/i18n.js";
import * as SDK11 from "../../core/sdk/sdk.js";
import * as TextUtils from "../../core/text_utils/text_utils.js";
import * as AiAssistanceModel2 from "../../models/ai_assistance/ai_assistance.js";
import * as UI13 from "../../ui/legacy/legacy.js";
import * as VisualLogging8 from "../../ui/visual_logging/visual_logging.js";
import * as PanelsCommon from "../common/common.js";

// ../../front_end/panels/application/KeyValueStorageItemsView.ts
var KeyValueStorageItemsView_exports = {};
__export(KeyValueStorageItemsView_exports, {
  KeyValueStorageItemsView: () => KeyValueStorageItemsView
});
import "../../ui/components/buttons/buttons.js";
import * as i18n21 from "../../core/i18n/i18n.js";
import * as AIAssistance from "../../models/ai_assistance/ai_assistance.js";
import * as Geometry2 from "../../ui/geometry/geometry.js";

// gen/front_end/ui/legacy/components/data_grid/dataGridAiButton.css.js
var dataGridAiButton_css_default = `/*
 * Copyright 2026 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.data-grid-data-grid-node .ai-button-container {
  display: none;
  float: right;

  devtools-floating-button {
    position: absolute;
    z-index: 999;
    /* Matches devtools-floating-button width (--sys-size-8) in floatingButton.css. */
    margin-left: calc(-1 * var(--sys-size-8));
  }
}

.data-grid-data-grid-node:hover .ai-button-container {
  display: inline-flex;
}

/*# sourceURL=${import.meta.resolve("./dataGridAiButton.css")} */`;

// ../../front_end/panels/application/KeyValueStorageItemsView.ts
import * as UI12 from "../../ui/legacy/legacy.js";
import { Directives as LitDirectives, html as html9, nothing as nothing6, render as render9 } from "../../ui/lit/lit.js";
import * as VisualLogging7 from "../../ui/visual_logging/visual_logging.js";
import * as ApplicationComponents6 from "./components/components.js";
var STORAGE_FLOATING_BUTTON_ACTION_ID = "ai-assistance.storage-floating-button";
var { ARIAUtils: ARIAUtils7 } = UI12;
var { EmptyWidget: EmptyWidget6 } = UI12.EmptyWidget;
var { VBox, widget: widget6 } = UI12.Widget;
var { Size: Size2 } = Geometry2;
var { repeat, ifDefined } = LitDirectives;
var UIStrings11 = {
  /**
   * @description Empty state header in the storage items view of the Application panel when no value is selected.
   */
  noPreviewSelected: "No value selected",
  /**
   * @description Empty state text in the storage items view of the Application panel when no value is selected.
   */
  selectAValueToPreview: "Select a value to preview",
  /**
   * @description Screen reader announcement for the number of entries shown in the storage table of the Application panel.
   * @example {5} PH1
   */
  numberEntries: "Number of entries shown in table: {PH1}",
  /**
   * @description Column header for key in the storage items datagrid of the Application panel.
   */
  key: "Key",
  /**
   * @description Column header for value in the storage items datagrid of the Application panel.
   */
  value: "Value"
};
var str_11 = i18n21.i18n.registerUIStrings("panels/application/KeyValueStorageItemsView.ts", UIStrings11);
var i18nString11 = i18n21.i18n.getLocalizedString.bind(void 0, str_11);
var MAX_VALUE_LENGTH = 4096;
var KeyValueStorageItemsView = class extends UI12.Widget.VBox {
  #preview;
  #previewValue;
  #items = [];
  #selectedKey = null;
  #view;
  #isSortOrderAscending = true;
  #editable;
  #toolbar;
  metadataView;
  #jslog;
  #classes;
  constructor(title, id, editable, view, metadataView, jslog, classes) {
    metadataView ??= new ApplicationComponents6.StorageMetadataView.StorageMetadataView();
    if (!view) {
      view = (input, output, target) => {
        render9(
          html9`
            <devtools-widget
              ${widget6(StorageItemsToolbar, { metadataView })}
              class=flex-none
              @Refresh=${input.onRefresh}
              @DeleteAll=${input.onDeleteAll}
              @ClearOriginSiteData=${input.onClearOriginSiteData}
              @DeleteSelected=${input.onDeleteSelected}
              ${UI12.Widget.widgetRef(StorageItemsToolbar, (view2) => {
            output.toolbar = view2;
          })}
            ></devtools-widget>
            <devtools-split-view sidebar-position="second" name="${id}-split-view-state">
               <devtools-widget
                  slot="main"
                  ${widget6(VBox, { minimumSize: new Size2(0, 50) })}>
                <devtools-data-grid
                  .name=${`${id}-datagrid-with-preview`}
                  striped
                  deletable
                  style="flex: auto"
                  @sort=${(e) => input.onSort(e.detail.ascending)}
                  @refresh=${input.onRefresh}
                  @create=${(e) => input.onCreate(e.detail.key, e.detail.value)}
                  @deselect=${() => input.onSelect(null)}
                >
                  <table>
                    ${input.showAiButton ? html9`
                      <style>@scope to (devtools-widget > *) { ${dataGridAiButton_css_default} }</style>
                    ` : nothing6}
                    <tr>
                      <th id="key" sortable ?editable=${input.editable}>
                        ${i18nString11(UIStrings11.key)}
                      </th>
                      <th id="value" ?editable=${input.editable}>
                        ${i18nString11(UIStrings11.value)}
                      </th>
                    </tr>
                    ${repeat(input.items, (item4) => item4.key, (item4) => html9`
                      <tr data-key=${item4.key} data-value=${item4.value}
                          @select=${() => input.onSelect(item4)}
                          @edit=${(e) => input.onEdit(item4.key, item4.value, e.detail.columnId, e.detail.valueBeforeEditing, e.detail.newText)}
                          @delete=${() => input.onDelete(item4.key)}
                          @contextmenu=${(e) => input.onContextMenu?.(item4, e.detail)}
                          selected=${input.selectedKey === item4.key || nothing6}>
                        <td>${input.showAiButton ? html9`
                            <span class="ai-button-container">
                              <devtools-floating-button
                                icon-name=${AIAssistance.AiUtils.getIconName()}
                                title=${ifDefined(input.aiButtonTitle)}
                                @click=${(e) => input.onAiButtonClick?.(item4, e)}
                              ></devtools-floating-button>
                            </span>
                          ` : nothing6}${item4.key}</td>
                        <td>${item4.value.substr(0, MAX_VALUE_LENGTH)}</td>
                      </tr>`)}
                      <tr placeholder></tr>
                  </table>
                </devtools-data-grid>
              </devtools-widget>
              <devtools-widget
                  slot="sidebar"
                  ${widget6(VBox, { minimumSize: new Size2(0, 50) })}
                  jslog=${VisualLogging7.pane("preview").track({ resize: true })}>
               ${input.preview?.element}
              </devtools-widget>
            </devtools-split-view>`,
          // clang-format on
          target,
          { container: { attributes: { jslog: input.jslog }, classes: input.classes } }
        );
      };
    }
    super();
    this.metadataView = metadataView;
    this.#editable = editable;
    this.#jslog = jslog;
    this.#classes = classes;
    this.#view = view;
    this.performUpdate();
    this.#preview = new EmptyWidget6(i18nString11(UIStrings11.noPreviewSelected), i18nString11(UIStrings11.selectAValueToPreview));
    this.#previewValue = null;
    this.showPreview(null, null);
  }
  wasShown() {
    super.wasShown();
    this.refreshItems();
  }
  performUpdate() {
    const that = this;
    const viewOutput = {
      set toolbar(toolbar9) {
        that.#toolbar = toolbar9;
      }
    };
    const viewInput = {
      items: this.#items,
      selectedKey: this.#selectedKey,
      editable: this.#editable,
      preview: this.#preview,
      jslog: this.#jslog,
      classes: this.#classes,
      showAiButton: this.isAiButtonEnabled(),
      aiButtonTitle: this.isAiButtonEnabled() && UI12.ActionRegistry.ActionRegistry.instance().hasAction(STORAGE_FLOATING_BUTTON_ACTION_ID) ? UI12.ActionRegistry.ActionRegistry.instance().getAction(STORAGE_FLOATING_BUTTON_ACTION_ID).title() : void 0,
      onSelect: (item4) => {
        this.#toolbar?.setCanDeleteSelected(Boolean(item4));
        void this.#previewEntry(item4);
        this.selectedItemChanged(item4);
      },
      onAiButtonClick: this.isAiButtonEnabled() ? (item4, event) => {
        this.onAiButtonClick(item4, event);
      } : void 0,
      onContextMenu: (item4, contextMenu) => {
        this.populateContextMenu(item4, contextMenu);
      },
      onSort: (ascending) => {
        this.#isSortOrderAscending = ascending;
      },
      onCreate: (key, value) => {
        this.#createCallback(key, value);
      },
      onEdit: (key, value, columnId, valueBeforeEditing, newText) => {
        this.#editingCallback(key, value, columnId, valueBeforeEditing, newText);
      },
      onDelete: (key) => {
        this.#deleteCallback(key);
      },
      onDeleteSelected: () => {
        this.deleteSelectedItem();
      },
      onDeleteAll: () => {
        this.deleteAllItems();
      },
      onClearOriginSiteData: () => {
        this.clearOriginSiteData();
      },
      onRefresh: () => {
        this.refreshItems();
      }
    };
    this.#view(viewInput, viewOutput, this.contentElement);
    this.doResize();
  }
  isAiButtonEnabled() {
    return false;
  }
  populateContextMenu(_item, _contextMenu) {
  }
  onAiButtonClick(_item, _event) {
  }
  get toolbar() {
    return this.#toolbar;
  }
  refreshItems() {
  }
  deleteAllItems() {
  }
  clearOriginSiteData() {
  }
  itemsCleared() {
    this.#items = [];
    this.performUpdate();
    this.#toolbar?.setCanDeleteSelected(false);
  }
  itemRemoved(key) {
    const index = this.#items.findIndex((item4) => item4.key === key);
    if (index === -1) {
      return;
    }
    this.#items.splice(index, 1);
    this.performUpdate();
    this.#toolbar?.setCanDeleteSelected(this.#items.length > 1);
  }
  itemAdded(key, value) {
    if (this.#items.some((item4) => item4.key === key)) {
      return;
    }
    this.#items.push({ key, value });
    this.performUpdate();
  }
  itemUpdated(key, value) {
    const item4 = this.#items.find((item5) => item5.key === key);
    if (!item4) {
      return;
    }
    if (item4.value === value) {
      return;
    }
    item4.value = value;
    this.performUpdate();
    if (this.#selectedKey !== key) {
      return;
    }
    if (this.#previewValue !== value) {
      void this.#previewEntry({ key, value });
    }
    this.#toolbar?.setCanDeleteSelected(true);
  }
  showItems(items) {
    const sortDirection = this.#isSortOrderAscending ? 1 : -1;
    this.#items = [...items].sort((item1, item22) => sortDirection * (item1.key > item22.key ? 1 : -1));
    const selectedItem = this.#items.find((item4) => item4.key === this.#selectedKey);
    if (!selectedItem) {
      this.#selectedKey = null;
    } else {
      void this.#previewEntry(selectedItem);
    }
    this.performUpdate();
    this.#toolbar?.setCanDeleteSelected(Boolean(this.#selectedKey));
    ARIAUtils7.LiveAnnouncer.alert(i18nString11(UIStrings11.numberEntries, { PH1: this.#items.length }));
  }
  deleteSelectedItem() {
    if (!this.#selectedKey) {
      return;
    }
    this.#deleteCallback(this.#selectedKey);
  }
  #createCallback(key, value) {
    this.setItem(key, value);
    this.#removeDupes(key, value);
    void this.#previewEntry({ key, value });
  }
  isEditAllowed(_columnIdentifier, _oldText, _newText) {
    return true;
  }
  #editingCallback(key, value, columnIdentifier, oldText, newText) {
    if (!this.isEditAllowed(columnIdentifier, oldText, newText)) {
      return;
    }
    if (columnIdentifier === "key") {
      if (typeof oldText === "string") {
        this.removeItem(oldText);
      }
      this.setItem(newText, value);
      this.#removeDupes(newText, value);
      void this.#previewEntry({ key: newText, value });
    } else {
      this.setItem(key, newText);
      void this.#previewEntry({ key, value: newText });
    }
  }
  #removeDupes(key, value) {
    for (let i = this.#items.length - 1; i >= 0; --i) {
      const child = this.#items[i];
      if (child.key === key && value !== child.value) {
        this.#items.splice(i, 1);
      }
    }
  }
  #deleteCallback(key) {
    this.removeItem(key);
  }
  showPreview(preview, value) {
    if (this.#preview && this.#previewValue === value) {
      return;
    }
    if (this.#preview) {
      this.#preview.detach();
    }
    if (!preview) {
      preview = new EmptyWidget6(i18nString11(UIStrings11.noPreviewSelected), i18nString11(UIStrings11.selectAValueToPreview));
    }
    this.#previewValue = value;
    this.#preview = preview;
    this.performUpdate();
  }
  async #previewEntry(entry) {
    if (entry?.value) {
      this.#selectedKey = entry.key;
      const preview = await this.createPreview(entry.key, entry.value);
      if (this.#selectedKey === entry.key) {
        this.showPreview(preview, entry.value);
      }
    } else {
      this.#selectedKey = null;
      this.showPreview(null, null);
    }
  }
  set jslog(jslog) {
    if (this.#jslog === jslog) {
      return;
    }
    this.#jslog = jslog;
    this.performUpdate();
  }
  get jslog() {
    return this.#jslog;
  }
  set editable(editable) {
    this.#editable = editable;
    this.performUpdate();
  }
  keys() {
    return this.#items.map((item4) => item4.key);
  }
  selectedItemChanged(_item) {
  }
};

// ../../front_end/panels/application/DOMStorageItemsView.ts
var UIStrings12 = {
  /**
   * @description Accessible name for the DOM storage items datagrid in the Application panel.
   */
  domStorageItems: "DOM storage items",
  /**
   * @description Screen reader announcement when the DOM storage items table is cleared.
   */
  domStorageItemsCleared: "DOM storage items cleared",
  /**
   * @description Screen reader announcement when a DOM storage key-value item is deleted.
   */
  domStorageItemDeleted: "The storage item was deleted"
};
var str_12 = i18n23.i18n.registerUIStrings("panels/application/DOMStorageItemsView.ts", UIStrings12);
var i18nString12 = i18n23.i18n.getLocalizedString.bind(void 0, str_12);
var DOMStorageItemsView = class extends KeyValueStorageItemsView {
  #domStorage;
  #eventListeners;
  constructor(domStorage) {
    super(
      i18nString12(UIStrings12.domStorageItems),
      "dom-storage",
      true,
      /* view=*/
      void 0,
      /* metadataView=*/
      void 0,
      /* jslog=*/
      void 0,
      ["storage-view", "table"]
    );
    this.#domStorage = domStorage;
    if (domStorage.storageKey) {
      this.toolbar?.setStorageKey(domStorage.storageKey);
    }
    this.showPreview(null, null);
    this.#eventListeners = [];
    this.setStorage(domStorage);
  }
  createPreview(key, value) {
    const protocol = this.#domStorage.isLocalStorage ? "localstorage" : "sessionstorage";
    const url = `${protocol}://${key}`;
    const provider = TextUtils.StaticContentProvider.StaticContentProvider.fromString(
      url,
      Common9.ResourceType.resourceTypes.XHR,
      value
    );
    return PanelsCommon.PreviewFactory.PreviewFactory.createPreview(
      provider,
      "text/plain"
    );
  }
  setStorage(domStorage) {
    Common9.EventTarget.removeEventListeners(this.#eventListeners);
    this.#domStorage = domStorage;
    const storageKind = domStorage.isLocalStorage ? "local-storage-data" : "session-storage-data";
    this.jslog = `${VisualLogging8.pane().context(storageKind)}`;
    if (domStorage.storageKey) {
      this.toolbar?.setStorageKey(domStorage.storageKey);
    }
    this.toolbar?.setCanClearOriginSiteData(isClearableStorageKey(domStorage.storageKey));
    this.#eventListeners = [
      this.#domStorage.addEventListener(
        SDK11.DOMStorageModel.DOMStorage.Events.DOM_STORAGE_ITEMS_CLEARED,
        this.#domStorageItemsCleared,
        this
      ),
      this.#domStorage.addEventListener(
        SDK11.DOMStorageModel.DOMStorage.Events.DOM_STORAGE_ITEM_REMOVED,
        this.#domStorageItemRemoved,
        this
      ),
      this.#domStorage.addEventListener(
        SDK11.DOMStorageModel.DOMStorage.Events.DOM_STORAGE_ITEM_ADDED,
        this.#domStorageItemAdded,
        this
      ),
      this.#domStorage.addEventListener(
        SDK11.DOMStorageModel.DOMStorage.Events.DOM_STORAGE_ITEM_UPDATED,
        this.#domStorageItemUpdated,
        this
      )
    ];
    this.refreshItems();
  }
  #domStorageItemsCleared() {
    if (this.isHidden()) {
      return;
    }
    this.itemsCleared();
  }
  itemsCleared() {
    super.itemsCleared();
    UI13.ARIAUtils.LiveAnnouncer.alert(i18nString12(UIStrings12.domStorageItemsCleared));
  }
  #domStorageItemRemoved(event) {
    if (this.isHidden()) {
      return;
    }
    this.itemRemoved(event.data.key);
  }
  itemRemoved(key) {
    super.itemRemoved(key);
    UI13.ARIAUtils.LiveAnnouncer.alert(i18nString12(UIStrings12.domStorageItemDeleted));
  }
  #domStorageItemAdded(event) {
    if (this.isHidden()) {
      return;
    }
    this.itemAdded(event.data.key, event.data.value);
  }
  #domStorageItemUpdated(event) {
    if (this.isHidden()) {
      return;
    }
    this.itemUpdated(event.data.key, event.data.value);
  }
  refreshItems() {
    void this.#refreshItems();
  }
  async #refreshItems() {
    const items = await this.#domStorage.getItems();
    if (!items || !this.toolbar) {
      return;
    }
    const { filterRegex } = this.toolbar;
    const filteredItems = items.map((item4) => ({ key: item4[0], value: item4[1] })).filter((item4) => filterRegex?.test(`${item4.key} ${item4.value}`) ?? true);
    this.showItems(filteredItems);
  }
  #setAiStorageContext(item4) {
    const storageKey = this.#domStorage.storageKey;
    if (!storageKey) {
      return;
    }
    const parsedKey = SDK11.StorageKeyManager.parseStorageKey(storageKey);
    const origin = parsedKey.origin;
    const storageType = this.#domStorage.isLocalStorage ? "localStorage" : "sessionStorage";
    const target = SDK11.TargetManager.TargetManager.instance().primaryPageTarget();
    const mainPageOrigin = target?.inspectedURL() ? Common9.ParsedURL.ParsedURL.extractOrigin(target.inspectedURL()) : "";
    if (!mainPageOrigin) {
      UI13.Context.Context.instance().setFlavor(AiAssistanceModel2.StorageItem.StorageItem, null);
      return;
    }
    const storageItem = new AiAssistanceModel2.StorageItem.DOMStorageItem(
      mainPageOrigin,
      origin,
      storageKey,
      storageType,
      item4 ? item4.key : void 0
    );
    UI13.Context.Context.instance().setFlavor(AiAssistanceModel2.StorageItem.StorageItem, storageItem);
  }
  deleteAllItems() {
    this.#domStorage.clear();
    this.#domStorageItemsCleared();
  }
  clearOriginSiteData() {
    const storageKey = this.#domStorage.storageKey;
    if (!storageKey || !isClearableStorageKey(storageKey)) {
      return;
    }
    const target = SDK11.TargetManager.TargetManager.instance().targets().find(
      (candidate) => candidate.model(SDK11.DOMStorageModel.DOMStorageModel)?.storageForId(this.#domStorage.id) === this.#domStorage
    ) ?? SDK11.TargetManager.TargetManager.instance().primaryPageTarget();
    if (!target) {
      return;
    }
    const origin = SDK11.StorageKeyManager.parseStorageKey(storageKey).origin || null;
    StorageView.clear(target, storageKey, origin, AllStorageTypes, false);
    super.itemsCleared();
    showOriginSiteDataClearedSnackbar(origin);
  }
  selectedItemChanged(item4) {
    this.#setAiStorageContext(item4);
  }
  isAiButtonEnabled() {
    return UI13.ActionRegistry.ActionRegistry.instance().hasAction("ai-assistance.storage-floating-button");
  }
  populateContextMenu(item4, contextMenu) {
    const openAiAssistanceId = "ai-assistance.application-panel-context";
    const actionRegistry = UI13.ActionRegistry.ActionRegistry.instance();
    if (actionRegistry.hasAction(openAiAssistanceId)) {
      this.#setAiStorageContext(item4);
      contextMenu.footerSection().appendAction(openAiAssistanceId);
    }
  }
  onAiButtonClick(item4, _event) {
    this.#setAiStorageContext(item4);
    const aiFloatingActionId = "ai-assistance.storage-floating-button";
    const actionRegistry = UI13.ActionRegistry.ActionRegistry.instance();
    if (actionRegistry.hasAction(aiFloatingActionId)) {
      void actionRegistry.getAction(aiFloatingActionId).execute();
    }
  }
  removeItem(key) {
    this.#domStorage?.removeItem(key);
  }
  setItem(key, value) {
    this.#domStorage?.setItem(key, value);
  }
};

// ../../front_end/panels/application/ExtensionStorageItemsView.ts
var ExtensionStorageItemsView_exports = {};
__export(ExtensionStorageItemsView_exports, {
  ExtensionStorageItemsDispatcher: () => ExtensionStorageItemsDispatcher,
  ExtensionStorageItemsView: () => ExtensionStorageItemsView
});
import * as Common10 from "../../core/common/common.js";
import * as i18n25 from "../../core/i18n/i18n.js";
import * as TextUtils2 from "../../core/text_utils/text_utils.js";
import * as JSON5 from "../../third_party/json5/json5.js";
import * as UI14 from "../../ui/legacy/legacy.js";
import * as VisualLogging9 from "../../ui/visual_logging/visual_logging.js";
import * as PanelsCommon2 from "../common/common.js";
var UIStrings13 = {
  /**
   * @description Accessible name for the extension storage items datagrid in the Application panel.
   */
  extensionStorageItems: "Extension storage items",
  /**
   * @description Screen reader announcement when the extension storage items table is cleared.
   */
  extensionStorageItemsCleared: "Extension storage items cleared"
};
var str_13 = i18n25.i18n.registerUIStrings("panels/application/ExtensionStorageItemsView.ts", UIStrings13);
var i18nString13 = i18n25.i18n.getLocalizedString.bind(void 0, str_13);
var ExtensionStorageItemsDispatcher;
((ExtensionStorageItemsDispatcher2) => {
  let Events5;
  ((Events6) => {
    Events6["ITEM_EDITED"] = "ItemEdited";
    Events6["ITEMS_REFRESHED"] = "ItemsRefreshed";
  })(Events5 = ExtensionStorageItemsDispatcher2.Events || (ExtensionStorageItemsDispatcher2.Events = {}));
})(ExtensionStorageItemsDispatcher || (ExtensionStorageItemsDispatcher = {}));
var ExtensionStorageItemsView = class extends KeyValueStorageItemsView {
  #extensionStorage;
  extensionStorageItemsDispatcher;
  constructor(extensionStorage, view) {
    super(
      i18nString13(UIStrings13.extensionStorageItems),
      "extension-storage",
      true,
      view,
      void 0,
      `${VisualLogging9.pane().context("extension-storage-data")}`,
      ["storage-view", "table"]
    );
    this.extensionStorageItemsDispatcher = new Common10.ObjectWrapper.ObjectWrapper();
    this.setStorage(extensionStorage);
  }
  get #isEditable() {
    return this.#extensionStorage.storageArea !== Extensions.StorageArea.Managed;
  }
  /**
   * When parsing a value provided by the user, attempt to treat it as JSON,
   * falling back to a string otherwise.
   */
  parseValue(input) {
    try {
      return JSON5.parse(input);
    } catch {
      return input;
    }
  }
  removeItem(key) {
    void this.#extensionStorage.removeItem(key).then(() => {
      this.refreshItems();
    });
  }
  setItem(key, value) {
    void this.#extensionStorage.setItem(key, this.parseValue(value)).then(() => {
      this.refreshItems();
      this.extensionStorageItemsDispatcher.dispatchEventToListeners("ItemEdited" /* ITEM_EDITED */);
    });
  }
  createPreview(key, value) {
    const url = "extension-storage://" + this.#extensionStorage.extensionId + "/" + this.#extensionStorage.storageArea + "/preview/" + key;
    const provider = TextUtils2.StaticContentProvider.StaticContentProvider.fromString(
      url,
      Common10.ResourceType.resourceTypes.XHR,
      value
    );
    return PanelsCommon2.PreviewFactory.PreviewFactory.createPreview(
      provider,
      "text/plain"
    );
  }
  setStorage(extensionStorage) {
    this.#extensionStorage = extensionStorage;
    this.editable = this.#isEditable;
    this.refreshItems();
  }
  #extensionStorageItemsCleared() {
    if (this.isHidden()) {
      return;
    }
    this.itemsCleared();
    UI14.ARIAUtils.LiveAnnouncer.alert(i18nString13(UIStrings13.extensionStorageItemsCleared));
  }
  deleteSelectedItem() {
    if (!this.#isEditable) {
      return;
    }
    this.deleteSelectedItem();
  }
  refreshItems() {
    void this.#refreshItems();
  }
  async #refreshItems() {
    const items = await this.#extensionStorage.getItems();
    if (!items || !this.toolbar) {
      return;
    }
    const filteredItems = Object.entries(items).map(([key, value]) => ({ key, value: typeof value === "string" ? value : JSON.stringify(value) })).filter((item4) => this.toolbar?.filterRegex?.test(`${item4.key} ${item4.value}`) ?? true);
    this.showItems(filteredItems);
    this.extensionStorageItemsDispatcher.dispatchEventToListeners(
      "ItemsRefreshed" /* ITEMS_REFRESHED */
    );
  }
  deleteAllItems() {
    if (!this.#isEditable) {
      return;
    }
    this.#extensionStorage.clear().then(
      () => {
        this.#extensionStorageItemsCleared();
      },
      () => {
        throw new Error("Unable to clear storage.");
      }
    );
  }
};

// gen/front_end/panels/application/resourcesPanel.css.js
var resourcesPanel_css_default = `/*
 * Copyright (C) 2006, 2007, 2008 Apple Inc.  All rights reserved.
 * Copyright (C) 2009 Anthony Ricaud <rik@webkit.org>
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions
 * are met:
 *
 * 1.  Redistributions of source code must retain the above copyright
 *     notice, this list of conditions and the following disclaimer.
 * 2.  Redistributions in binary form must reproduce the above copyright
 *     notice, this list of conditions and the following disclaimer in the
 *     documentation and/or other materials provided with the distribution.
 * 3.  Neither the name of Apple Computer, Inc. ("Apple") nor the names of
 *     its contributors may be used to endorse or promote products derived
 *     from this software without specific prior written permission.
 *
 * THIS SOFTWARE IS PROVIDED BY APPLE AND ITS CONTRIBUTORS "AS IS" AND ANY
 * EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED
 * WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
 * DISCLAIMED. IN NO EVENT SHALL APPLE OR ITS CONTRIBUTORS BE LIABLE FOR ANY
 * DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES
 * (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES;
 * LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND
 * ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
 * (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF
 * THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
 */

@scope to (devtools-widget > *) {
  .resources-toolbar {
    border-top: var(--sys-size-1) solid var(--sys-color-divider);
    background-color: var(--sys-color-cdt-base-container);
  }

  :scope.resources.panel .status {
    float: right;
    height: var(--sys-size-8);
    margin-top: var(--sys-size-1);
    margin-left: var(--sys-size-3);
    line-height: 1em;
  }

  .storage-view {
    display: flex;
    overflow: hidden;
  }

  .storage-view .data-grid:not(.inline) {
    border: none;
    flex: auto;
  }

  .storage-view.query {
    padding: var(--sys-size-2) 0;
    overflow: hidden auto;
  }

  .storage-view .filter-bar {
    border-top: none;
    border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
  }

  .resources-sidebar {
    padding: 0;
    overflow-x: auto;
    background-color: var(--sys-color-cdt-base-container);
  }
}

/*# sourceURL=${import.meta.resolve("./resourcesPanel.css")} */`;

// ../../front_end/panels/application/ResourcesPanel.ts
var resourcesPanelInstance;
var ResourcesPanel = class _ResourcesPanel extends UI15.Panel.PanelWithSidebar {
  resourcesLastSelectedItemSetting;
  visibleView;
  pendingViewPromise;
  categoryView;
  storageViews;
  storageViewToolbar;
  domStorageView;
  extensionStorageView;
  cookieView;
  deviceBoundSessionsView;
  sidebar;
  mode = "default";
  constructor(mode = "default") {
    super("resources");
    this.mode = mode;
    this.registerRequiredCSS(resourcesPanel_css_default);
    this.resourcesLastSelectedItemSetting = Common11.Settings.Settings.instance().createSetting("resources-last-selected-element-path", []);
    this.visibleView = null;
    this.pendingViewPromise = null;
    this.categoryView = null;
    const mainContainer = new UI15.Widget.VBox();
    mainContainer.setMinimumSize(100, 0);
    this.storageViews = mainContainer.element.createChild("div", "vbox flex-auto");
    this.storageViewToolbar = mainContainer.element.createChild("devtools-toolbar", "resources-toolbar");
    this.splitWidget().setMainWidget(mainContainer);
    this.domStorageView = null;
    this.extensionStorageView = null;
    this.cookieView = null;
    this.deviceBoundSessionsView = null;
    this.sidebar = new ApplicationPanelSidebar(this);
    this.sidebar.show(this.panelSidebarElement());
  }
  static instance(opts = { forceNew: null, mode: "default" }) {
    const { forceNew, mode } = opts;
    if (!resourcesPanelInstance || forceNew) {
      resourcesPanelInstance = new _ResourcesPanel(mode);
    }
    return resourcesPanelInstance;
  }
  static shouldCloseOnReset(view) {
    const viewClassesToClose = [
      SourceFrame2.ResourceSourceFrame.ResourceSourceFrame,
      SourceFrame2.ImageView.ImageView,
      SourceFrame2.FontView.FontView,
      StorageItemsToolbar
    ];
    return viewClassesToClose.some((type) => view instanceof type);
  }
  static async showAndGetSidebar() {
    await UI15.ViewManager.ViewManager.instance().showView("resources");
    return _ResourcesPanel.instance().sidebar;
  }
  focus() {
    this.sidebar.focus();
  }
  lastSelectedItemPath() {
    return this.resourcesLastSelectedItemSetting.get();
  }
  setLastSelectedItemPath(path) {
    this.resourcesLastSelectedItemSetting.set(path);
  }
  resetView() {
    if (this.visibleView && _ResourcesPanel.shouldCloseOnReset(this.visibleView)) {
      this.showView(null);
    }
  }
  showView(view) {
    this.pendingViewPromise = null;
    if (this.visibleView === view) {
      return;
    }
    if (this.visibleView) {
      this.visibleView.detach();
    }
    if (view) {
      view.show(this.storageViews);
    }
    this.visibleView = view;
    this.storageViewToolbar.removeToolbarItems();
    this.storageViewToolbar.classList.toggle("hidden", true);
    if (view instanceof UI15.View.SimpleView) {
      void view.toolbarItems().then((items) => {
        if (items === nothing7) {
          this.storageViewToolbar.classList.toggle("hidden", true);
        } else {
          render10(items, this.storageViewToolbar);
          this.storageViewToolbar.classList.toggle("hidden", false);
        }
      });
    }
  }
  async scheduleShowView(viewPromise) {
    this.pendingViewPromise = viewPromise;
    const view = await viewPromise;
    if (this.pendingViewPromise !== viewPromise) {
      return null;
    }
    this.showView(view);
    return view;
  }
  showCategoryView(categoryName, categoryHeadline, categoryDescription, categoryLink) {
    if (!this.categoryView) {
      this.categoryView = new UI15.EmptyWidget.EmptyWidget(categoryHeadline, categoryDescription);
      this.categoryView.element.classList.add("storage-view");
    } else {
      this.categoryView.header = categoryHeadline;
      this.categoryView.text = categoryDescription;
    }
    this.categoryView.element.setAttribute(
      "jslog",
      `${VisualLogging10.pane().context(Platform5.StringUtilities.toKebabCase(categoryName))}`
    );
    this.categoryView.link = categoryLink;
    this.showView(this.categoryView);
  }
  showDOMStorage(domStorage) {
    if (!domStorage) {
      return;
    }
    if (!this.domStorageView) {
      this.domStorageView = new DOMStorageItemsView(domStorage);
    } else {
      this.domStorageView.setStorage(domStorage);
    }
    this.showView(this.domStorageView);
  }
  showExtensionStorage(extensionStorage) {
    if (!extensionStorage) {
      return;
    }
    if (!this.extensionStorageView) {
      this.extensionStorageView = new ExtensionStorageItemsView(extensionStorage);
    } else {
      this.extensionStorageView.setStorage(extensionStorage);
    }
    this.showView(this.extensionStorageView);
  }
  showCookies(cookieFrameTarget, cookieDomain) {
    const model = cookieFrameTarget.model(SDK12.CookieModel.CookieModel);
    if (!model) {
      return;
    }
    if (!this.cookieView) {
      this.cookieView = new CookieItemsView(model, cookieDomain);
    } else {
      this.cookieView.setCookiesDomain(model, cookieDomain);
    }
    this.showView(this.cookieView);
  }
  clearCookies(target, cookieDomain) {
    const model = target.model(SDK12.CookieModel.CookieModel);
    if (!model) {
      return;
    }
    void model.clear(cookieDomain).then(() => {
      if (this.cookieView) {
        this.cookieView.refreshItems();
      }
    });
  }
  showDeviceBoundSession(model, site, sessionId) {
    if (!this.deviceBoundSessionsView) {
      this.deviceBoundSessionsView = new DeviceBoundSessionsView();
    }
    this.deviceBoundSessionsView.showSession(model, site, sessionId);
    this.showView(this.deviceBoundSessionsView);
  }
  showDeviceBoundSessionDefault(model, title, description) {
    if (!this.deviceBoundSessionsView) {
      this.deviceBoundSessionsView = new DeviceBoundSessionsView();
    }
    this.deviceBoundSessionsView.showDefault(model, title, description);
    this.showView(this.deviceBoundSessionsView);
  }
};
var ResourceRevealer = class {
  async reveal(resource) {
    const sidebar = await ResourcesPanel.showAndGetSidebar();
    await sidebar.showResource(resource);
  }
};
var FrameDetailsRevealer = class {
  async reveal(frame) {
    const sidebar = await ResourcesPanel.showAndGetSidebar();
    await sidebar.showFrame(frame);
  }
};
var RuleSetViewRevealer = class {
  async reveal(revealInfo) {
    const sidebar = await ResourcesPanel.showAndGetSidebar();
    sidebar.showPreloadingRuleSetView(revealInfo);
  }
};
var AttemptViewWithFilterRevealer = class {
  async reveal(filter) {
    const sidebar = await ResourcesPanel.showAndGetSidebar();
    sidebar.showPreloadingAttemptViewWithFilter(filter);
  }
};
var StorageBucketRevealer = class {
  async reveal(revealInfo) {
    const sidebar = await ResourcesPanel.showAndGetSidebar();
    sidebar.showStorageBucket(revealInfo.bucketInfo);
  }
};
var WebMCPToolRevealer = class {
  async reveal(tool) {
    const sidebar = await ResourcesPanel.showAndGetSidebar();
    await sidebar.showWebMCPTool(tool);
  }
};

// gen/front_end/panels/application/storageView.css.js
var storageView_css_default = `/*
 * Copyright 2016 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.report-subtitle {
  font: var(--sys-typescale-body4-regular);
  padding: 0 var(--sys-size-9) var(--sys-size-7);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

devtools-report .report-section {
  display: grid;
  grid-column: 1 / 3;
  grid-template-columns: subgrid;
}

devtools-report-section:has(.quota-override-error:empty) {
  display: none;
}

.clear-site-data-checkboxes-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(var(--sys-size-27), 1fr));
  gap: var(--sys-size-5) var(--sys-size-10);
  align-items: start;
}

.clear-site-data-checkbox-column {
  display: grid;
  row-gap: var(--sys-size-5);

  > devtools-checkbox {
    margin-left: 0;
  }
}

.clear-selected-button-row {
  margin-top: var(--sys-size-7);
}

.quota-override-notification-editor {
  border: solid var(--sys-size-1) var(--sys-color-neutral-outline);
  border-radius: var(--sys-shape-corner-extra-small);
  display: flex;
  flex: auto;
  margin-right: var(--sys-size-3);
  max-width: var(--sys-size-26);
  min-width: var(--sys-size-16);
  min-height: var(--sys-size-9);
  padding-left: var(--sys-size-3);

  &:focus {
    border-color: var(--sys-color-state-focus-ring);
  }

  &:hover:not(:focus) {
    background-color: var(--sys-color-state-hover-on-subtle);
  }
}

.quota-override-error:not(:empty) {
  padding-top: var(--sys-size-5);
  color: var(--sys-color-error);
}

.usage-breakdown-row {
  min-width: fit-content;
}

:host {
  overflow: auto;
}

.clear-storage-header {
  min-width: var(--sys-size-32);
  /* Keep in sync with ui/legacy/checkboxTextLabel.css (12px input, 6px margins). */
  --nested-checkbox-indent: var(--sys-size-11);
}

.include-third-party-cookies-row {
  margin-left: var(--nested-checkbox-indent);

  > devtools-checkbox {
    margin-left: 0;
  }
}

/*# sourceURL=${import.meta.resolve("./storageView.css")} */`;

// ../../front_end/panels/application/StorageView.ts
var { classMap: classMap3, ifDefined: ifDefined2, live, ref: ref2 } = Directives4;
var { bindToSetting } = UI16.UIUtils;
var UIStrings14 = {
  /**
   * @description Text in the storage view that expresses the amount of used and available storage quota.
   * @example {1.5 MB} PH1
   * @example {123.1 MB} PH2
   */
  storageQuotaUsed: "{PH1} used out of {PH2} storage quota",
  /**
   * @description Tooltip in the storage view that expresses the precise amount of used and available storage quota.
   * @example {200} PH1
   * @example {400} PH2
   */
  storageQuotaUsedWithBytes: "{PH1} bytes used out of {PH2} bytes storage quota",
  /**
   * @description Fragment indicating that a certain data size has been custom configured.
   * @example {1.5 MB} PH1
   */
  storageWithCustomMarker: "{PH1} (custom)",
  /**
   * @description Title text of the storage view in the Application panel.
   */
  storageTitle: "Storage",
  /**
   * @description Section title in the storage view of the Application panel.
   */
  usage: "Usage",
  /**
   * @description Unit for data size in DevTools.
   */
  mb: "MB",
  /**
   * @description Link text to learn more about Progressive Web Apps in the storage view of the Application panel.
   */
  learnMore: "Learn more",
  /**
   * @description Section title in the storage view of the Application panel for clearing site-specific storage.
   */
  clearSiteData: "Clear site data",
  /**
   * @description Button text in the storage view of the Application panel for clearing selected site-specific storage.
   */
  clearSelected: "Clear selected",
  /**
   * @description Screen reader announcement when the clear site data task is complete.
   */
  SiteDataCleared: "Site data cleared",
  /**
   * @description Checkbox label in the storage view of the Application panel for unregistering service workers.
   */
  unregisterServiceWorker: "Unregister service workers",
  /**
   * @description Checkbox label in the storage view of the Application panel for clearing local and session storage.
   */
  localAndSessionStorage: "Local and session storage",
  /**
   * @description Checkbox label in the storage view of the Application panel for clearing IndexedDB storage.
   */
  indexDB: "IndexedDB",
  /**
   * @description Checkbox label in the storage view of the Application panel for clearing cookies.
   */
  cookies: "Cookies",
  /**
   * @description Checkbox label in the storage view of the Application panel for clearing cache storage.
   */
  cacheStorage: "Cache storage",
  /**
   * @description Checkbox label in the storage view of the Application panel for including third-party cookies.
   */
  thirdPartyCookies: "Third-party cookies",
  /**
   * @description Text for error message in the storage view of the Application panel when an origin fails to load.
   * @example {https://example.com} PH1
   */
  sFailedToLoad: "{PH1} (failed to load)",
  /**
   * @description Error message in the storage view of the Application panel when a quota override fails.
   */
  internalError: "Internal error",
  /**
   * @description Error message in the storage view of the Application panel when custom quota is not a number.
   */
  pleaseEnterANumber: "Enter a number",
  /**
   * @description Error message in the storage view of the Application panel when custom quota is negative.
   */
  numberMustBeNonNegative: "Number must be non-negative",
  /**
   * @description Error message in the storage view of the Application panel when custom quota is too large.
   * @example {9000000000000} PH1
   */
  numberMustBeSmaller: "Number must be smaller than {PH1}",
  /**
   * @description Button text for the clear button in the storage view of the Application panel while clearing is in progress.
   */
  clearing: "Clearing\u2026",
  /**
   * @description Tooltip text in the storage view of the Application panel indicating storage quota is limited in Incognito mode.
   */
  storageQuotaIsLimitedIn: "Storage quota is limited in Incognito mode",
  /**
   * @description Category name for file system storage in the storage view of the Application panel.
   */
  fileSystem: "File system",
  /**
   * @description Category name for other storage types in the storage view of the Application panel.
   */
  other: "Other",
  /**
   * @description Chart title for the storage usage pie chart in the storage view of the Application panel.
   */
  storageUsage: "Storage usage",
  /**
   * @description Category name for service worker storage in the storage view of the Application panel.
   */
  serviceWorkers: "Service workers",
  /**
   * @description Checkbox label in the storage view of the Application panel to simulate custom storage quota.
   */
  simulateCustomStorage: "Simulate custom storage quota",
  /**
   * @description Category name for local storage in the storage view of the Application panel.
   */
  localStorage: "Local storage",
  /**
   * @description Category name for session storage in the storage view of the Application panel.
   */
  sessionStorage: "Session storage"
};
var storagePieColors = /* @__PURE__ */ new Map([
  [Storage.StorageType.Cache_storage, "rgb(229, 113, 113)"],
  // red
  [Storage.StorageType.Cookies, "rgb(239, 196, 87)"],
  // yellow
  [Storage.StorageType.Indexeddb, "rgb(155, 127, 230)"],
  // purple
  [Storage.StorageType.Local_storage, "rgb(116, 178, 102)"],
  // green
  [Storage.StorageType.Service_workers, "rgb(255, 167, 36)"]
  // orange
]);
var str_14 = i18n27.i18n.registerUIStrings("panels/application/StorageView.ts", UIStrings14);
var i18nString14 = i18n27.i18n.getLocalizedString.bind(void 0, str_14);
var DEFAULT_VIEW8 = (input, output, target) => {
  function renderSettingCheckbox(title, settingName, className) {
    const setting = input.settings.get(settingName);
    if (!setting) {
      throw new Error(`Missing setting for storage type: ${settingName}`);
    }
    return html10`<devtools-checkbox class=${className} title=${title} ${bindToSetting(setting)}>${title}</devtools-checkbox>`;
  }
  function renderClearSiteData() {
    return html10`
      <div class="report-section" jslog=${VisualLogging11.section("clear-storage")}>
        <devtools-report-section-header role="heading" aria-level="2">
          ${i18nString14(UIStrings14.clearSiteData)}
        </devtools-report-section-header>
        <devtools-report-section>
          <div class="clear-site-data-checkboxes-row" role="group" aria-label=${i18nString14(UIStrings14.clearSiteData)}>
            <div class="clear-site-data-checkbox-column">
              ${renderSettingCheckbox(i18nString14(UIStrings14.cacheStorage), Storage.StorageType.Cache_storage, "cache-storage-checkbox")}
              ${renderSettingCheckbox(i18nString14(UIStrings14.fileSystem), Storage.StorageType.File_systems, "file-systems-checkbox")}
              ${renderSettingCheckbox(i18nString14(UIStrings14.indexDB), Storage.StorageType.Indexeddb, "indexeddb-checkbox")}
              ${renderSettingCheckbox(i18nString14(UIStrings14.localAndSessionStorage), Storage.StorageType.Local_storage, "local-and-session-storage-checkbox")}
            </div>
            <div class="clear-site-data-checkbox-column">
              ${renderSettingCheckbox(i18nString14(UIStrings14.unregisterServiceWorker), Storage.StorageType.Service_workers, "unregister-service-worker-checkbox")}
              ${renderSettingCheckbox(i18nString14(UIStrings14.cookies), Storage.StorageType.Cookies, "cookies-checkbox cookies-row")}
              <div class="include-third-party-cookies-row">
                <devtools-checkbox class="third-party-cookies-checkbox"
                    title=${i18nString14(UIStrings14.thirdPartyCookies)}
                    ?disabled=${input.includeThirdPartyCookiesDisabled}
                    ${bindToSetting(input.includeThirdPartyCookiesSetting)}>
                  ${i18nString14(UIStrings14.thirdPartyCookies)}
                </devtools-checkbox>
              </div>
            </div>
          </div>
        </devtools-report-section>
        <devtools-report-section class="clear-selected-button-row">
          <devtools-button id="storage-view-clear-button"
              .variant=${Buttons5.Button.Variant.OUTLINED}
              .disabled=${input.clearing}
              .jslogContext=${"storage.clear-site-data"}
              @click=${input.onClear}
              ${ref2((e) => {
      output.focusClearButton = e instanceof HTMLElement ? () => e.focus() : void 0;
    })}
              >${input.clearing ? i18nString14(UIStrings14.clearing) : i18nString14(UIStrings14.clearSelected)}</devtools-button>
        </devtools-report-section>
      </div>`;
  }
  function quotaTooltip() {
    if (input.quotaUsage === null || input.quotaQuota === null) {
      return void 0;
    }
    return i18nString14(
      UIStrings14.storageQuotaUsedWithBytes,
      { PH1: input.quotaUsage.toLocaleString(), PH2: input.quotaQuota.toLocaleString() }
    );
  }
  function renderQuotaRow() {
    if (input.quotaUsage === null || input.quotaQuota === null) {
      return nothing8;
    }
    const quotaAsString = i18n27.ByteUtilities.bytesToString(input.quotaQuota);
    const usageAsString = i18n27.ByteUtilities.bytesToString(input.quotaUsage);
    const formattedQuotaAsString = i18nString14(UIStrings14.storageWithCustomMarker, { PH1: quotaAsString });
    const quota = input.quotaOverrideActive ? html10`<b>${formattedQuotaAsString}</b>` : quotaAsString;
    return html10`
      ${uiI18n.getFormatLocalizedStringTemplate(str_14, UIStrings14.storageQuotaUsed, { PH1: usageAsString, PH2: quota })}
      ${!input.quotaOverrideActive && input.quotaQuota < 125829120 ? html10`
        <devtools-icon name="info" class="small" style="color: var(--icon-info)"
            title=${i18nString14(UIStrings14.storageQuotaIsLimitedIn)}></devtools-icon>` : nothing8}`;
  }
  function renderUsage() {
    const pieChartData = {
      chartName: i18nString14(UIStrings14.storageUsage),
      size: 110,
      formatter: i18n27.ByteUtilities.bytesToString,
      showLegend: true,
      total: input.quotaUsage ?? 0,
      slices: input.pieChartSlices
    };
    const onEditorInput = (event) => {
      input.onQuotaOverrideInput(event.target.value);
    };
    const onEditorKeyUp = (event) => {
      if (event.key === "Enter" && !event.isComposing) {
        input.onApplyQuotaOverride(event.target.value);
        event.consume(true);
      }
    };
    const onEditorFocusOut = (event) => {
      input.onApplyQuotaOverride(event.target.value);
      event.consume(true);
    };
    return html10`
      <div class="report-section" jslog=${VisualLogging11.section("usage")}>
        <devtools-report-section-header role="heading" aria-level="2">
          ${i18nString14(UIStrings14.usage)}
        </devtools-report-section-header>
        <devtools-report-section class="quota-usage-row" jslog=${VisualLogging11.item("storage-usage")}
            title=${ifDefined2(quotaTooltip())}>${renderQuotaRow()}</devtools-report-section>
        <devtools-report-section>
          <devtools-link href="https://developer.chrome.com/docs/devtools/progressive-web-apps#opaque-responses"
              jslogcontext="learn-more">${i18nString14(UIStrings14.learnMore)}</devtools-link>
        </devtools-report-section>
        <devtools-report-section class="usage-breakdown-row" jslog=${VisualLogging11.item("usage-breakdown")}>
          <devtools-perf-piechart .data=${pieChartData}></devtools-perf-piechart>
        </devtools-report-section>
        <devtools-report-section class="quota-override-row">
          <devtools-checkbox .checked=${live(input.quotaOverrideEnabled)}
              title=${i18nString14(UIStrings14.simulateCustomStorage)}
              @change=${input.onToggleQuotaOverride}
              jslog=${VisualLogging11.toggle("simulate-custom-quota").track({ change: true })}>
            ${i18nString14(UIStrings14.simulateCustomStorage)}
          </devtools-checkbox>
        </devtools-report-section>
        <devtools-report-section class=${classMap3({ hidden: !input.quotaOverrideEnabled })}>
          <input class="quota-override-notification-editor"
              aria-label=${i18nString14(UIStrings14.simulateCustomStorage)}
              placeholder=${i18nString14(UIStrings14.pleaseEnterANumber)}
              .value=${live(input.quotaOverrideValue)}
              @input=${onEditorInput}
              @keyup=${onEditorKeyUp}
              @focusout=${onEditorFocusOut}
              ${ref2((e) => {
      output.focusQuotaOverrideEditor = e instanceof HTMLElement ? () => e.focus() : void 0;
    })}
              jslog=${VisualLogging11.textField("quota-override").track({ change: true })}>
          <label>${i18nString14(UIStrings14.mb)}</label>
        </devtools-report-section>
        <devtools-report-section><div class="quota-override-error">${input.quotaOverrideError}</div></devtools-report-section>
      </div>`;
  }
  render11(html10`
    <style>${storageView_css_default}</style>
    <devtools-report class="clear-storage-header" .data=${{ reportTitle: i18nString14(UIStrings14.storageTitle) }}>
      ${input.subtitle ? html10`<div class="report-subtitle" slot="toolbar">${input.subtitle}</div>` : nothing8}
      ${renderClearSiteData()}
      <devtools-report-divider></devtools-report-divider>
      ${renderUsage()}
    </devtools-report>`, target, { container: { attributes: { jslog: `${VisualLogging11.pane("clear-storage")}` } } });
};
var StorageView = class _StorageView extends UI16.Widget.VBox {
  #view;
  #viewOutput = {};
  #pieColors;
  #target = null;
  #securityOrigin = null;
  #storageKey = null;
  #subtitle = "";
  #settings;
  #includeThirdPartyCookiesSetting;
  #quotaUsage = null;
  #quotaQuota = null;
  #quotaOverrideActive = null;
  #pieChartSlices = [];
  #previousOverrideFieldValue = "";
  #quotaOverrideFieldValue = "";
  #quotaOverrideEnabled = false;
  #quotaOverrideError = "";
  #clearing = false;
  #clearTimerId;
  #throttler = new Common12.Throttler.Throttler(1e3);
  #boundOnCookiesSettingChanged = (event) => {
    this.#onCookiesSettingChanged(event.data);
  };
  #boundOnIncludeThirdPartyCookiesSettingChanged = (event) => {
    this.#onIncludeThirdPartyCookiesSettingChanged(event.data);
  };
  constructor(element, view = DEFAULT_VIEW8) {
    super(element, { useShadowDom: true });
    this.#view = view;
    this.#pieColors = storagePieColors;
    this.#settings = /* @__PURE__ */ new Map();
    for (const type of AllStorageTypes) {
      this.#settings.set(
        type,
        Common12.Settings.Settings.instance().createSetting(
          "clear-storage-" + Platform6.StringUtilities.toKebabCase(type),
          true
        )
      );
    }
    this.#includeThirdPartyCookiesSetting = Common12.Settings.Settings.instance().createSetting("clear-storage-include-third-party-cookies", false);
    const cookiesSetting = this.#settings.get(Storage.StorageType.Cookies);
    this.#onCookiesSettingChanged(Boolean(cookiesSetting?.get()));
    SDK13.TargetManager.TargetManager.instance().observeTargets(this);
  }
  #onCookiesSettingChanged(cookiesEnabled) {
    if (!cookiesEnabled && this.#includeThirdPartyCookiesSetting.get()) {
      this.#includeThirdPartyCookiesSetting.set(false);
      return;
    }
    this.requestUpdate();
  }
  #onIncludeThirdPartyCookiesSettingChanged(includeThirdPartyCookiesEnabled) {
    const cookiesSetting = this.#settings.get(Storage.StorageType.Cookies);
    if (includeThirdPartyCookiesEnabled && cookiesSetting && !cookiesSetting.get()) {
      cookiesSetting.set(true);
      return;
    }
    this.requestUpdate();
  }
  targetAdded(target) {
    if (target !== SDK13.TargetManager.TargetManager.instance().primaryPageTarget()) {
      return;
    }
    this.#target = target;
    const securityOriginManager = target.model(SDK13.SecurityOriginManager.SecurityOriginManager);
    this.#updateOrigin(
      securityOriginManager.mainSecurityOrigin(),
      securityOriginManager.unreachableMainSecurityOrigin()
    );
    securityOriginManager.addEventListener(
      SDK13.SecurityOriginManager.Events.MainSecurityOriginChanged,
      this.#originChanged,
      this
    );
    const storageKeyManager = target.model(SDK13.StorageKeyManager.StorageKeyManager);
    this.#updateStorageKey(storageKeyManager.mainStorageKey());
    storageKeyManager.addEventListener(
      SDK13.StorageKeyManager.Events.MAIN_STORAGE_KEY_CHANGED,
      this.#storageKeyChanged,
      this
    );
  }
  targetRemoved(target) {
    if (this.#target !== target) {
      return;
    }
    const securityOriginManager = target.model(SDK13.SecurityOriginManager.SecurityOriginManager);
    securityOriginManager.removeEventListener(
      SDK13.SecurityOriginManager.Events.MainSecurityOriginChanged,
      this.#originChanged,
      this
    );
    const storageKeyManager = target.model(SDK13.StorageKeyManager.StorageKeyManager);
    storageKeyManager.removeEventListener(
      SDK13.StorageKeyManager.Events.MAIN_STORAGE_KEY_CHANGED,
      this.#storageKeyChanged,
      this
    );
  }
  willHide() {
    super.willHide();
    const cookiesSetting = this.#settings.get(Storage.StorageType.Cookies);
    cookiesSetting?.removeChangeListener(this.#boundOnCookiesSettingChanged);
    this.#includeThirdPartyCookiesSetting.removeChangeListener(this.#boundOnIncludeThirdPartyCookiesSettingChanged);
  }
  wasHidden() {
    super.wasHidden();
    if (this.#clearTimerId !== void 0) {
      window.clearTimeout(this.#clearTimerId);
      this.#clearTimerId = void 0;
    }
    if (this.#clearing) {
      this.#clearing = false;
      this.requestUpdate();
    }
  }
  #originChanged(event) {
    const { mainSecurityOrigin, unreachableMainSecurityOrigin } = event.data;
    this.#updateOrigin(mainSecurityOrigin, unreachableMainSecurityOrigin);
  }
  #storageKeyChanged(event) {
    const { mainStorageKey } = event.data;
    this.#updateStorageKey(mainStorageKey);
  }
  #updateOrigin(mainOrigin, unreachableMainOrigin) {
    const oldOrigin = this.#securityOrigin;
    if (unreachableMainOrigin) {
      this.#securityOrigin = unreachableMainOrigin;
      this.#subtitle = i18nString14(UIStrings14.sFailedToLoad, { PH1: unreachableMainOrigin });
    } else {
      this.#securityOrigin = mainOrigin;
      this.#subtitle = mainOrigin;
    }
    if (oldOrigin !== this.#securityOrigin) {
      this.#quotaOverrideEnabled = false;
      this.#quotaOverrideError = "";
      this.#quotaUsage = null;
      this.#quotaQuota = null;
      this.#quotaOverrideActive = null;
      this.#pieChartSlices = [];
    }
    this.requestUpdate();
    void this.#refreshUsageAndQuota();
  }
  #updateStorageKey(mainStorageKey) {
    const oldStorageKey = this.#storageKey;
    this.#storageKey = mainStorageKey;
    this.#subtitle = mainStorageKey;
    if (oldStorageKey !== this.#storageKey) {
      this.#quotaOverrideEnabled = false;
      this.#quotaOverrideError = "";
    }
    this.requestUpdate();
  }
  async #applyQuotaOverrideFromInputField(editorString) {
    this.#quotaOverrideFieldValue = editorString;
    if (!this.#target || !this.#securityOrigin) {
      this.#quotaOverrideError = i18nString14(UIStrings14.internalError);
      this.requestUpdate();
      return;
    }
    this.#quotaOverrideError = "";
    if (editorString === "") {
      await this.#clearQuotaForOrigin(this.#target, this.#securityOrigin);
      this.#previousOverrideFieldValue = "";
      this.requestUpdate();
      return;
    }
    const quota = parseFloat(editorString);
    if (!Number.isFinite(quota)) {
      this.#quotaOverrideError = i18nString14(UIStrings14.pleaseEnterANumber);
      this.requestUpdate();
      return;
    }
    if (quota < 0) {
      this.#quotaOverrideError = i18nString14(UIStrings14.numberMustBeNonNegative);
      this.requestUpdate();
      return;
    }
    const cutoff = 9e12;
    if (quota >= cutoff) {
      this.#quotaOverrideError = i18nString14(UIStrings14.numberMustBeSmaller, { PH1: cutoff.toLocaleString() });
      this.requestUpdate();
      return;
    }
    const bytesPerMB = 1e3 * 1e3;
    const quotaInBytes = Math.round(quota * bytesPerMB);
    const quotaFieldValue = `${quotaInBytes / bytesPerMB}`;
    this.#previousOverrideFieldValue = quotaFieldValue;
    this.#quotaOverrideFieldValue = quotaFieldValue;
    this.requestUpdate();
    await this.#target.storageAgent().invoke_overrideQuotaForOrigin(
      { origin: this.#securityOrigin, quotaSize: quotaInBytes }
    );
  }
  async #clearQuotaForOrigin(target, origin) {
    await target.storageAgent().invoke_overrideQuotaForOrigin({ origin });
  }
  async #onClickCheckbox() {
    if (!this.#quotaOverrideEnabled) {
      this.#quotaOverrideEnabled = true;
      this.#quotaOverrideFieldValue = this.#previousOverrideFieldValue;
      this.requestUpdate();
      await this.updateComplete;
      this.#viewOutput.focusQuotaOverrideEditor?.();
    } else {
      this.#quotaOverrideEnabled = false;
      this.#quotaOverrideError = "";
      this.requestUpdate();
      if (this.#target && this.#securityOrigin) {
        await this.#clearQuotaForOrigin(this.#target, this.#securityOrigin);
      }
    }
  }
  #clear() {
    if (!this.#securityOrigin) {
      return;
    }
    const selectedStorageTypes = [];
    for (const type of this.#settings.keys()) {
      const setting = this.#settings.get(type);
      if (setting?.get()) {
        selectedStorageTypes.push(type);
      }
    }
    if (this.#target) {
      const includeThirdPartyCookies = this.#includeThirdPartyCookiesSetting.get();
      _StorageView.clear(
        this.#target,
        this.#storageKey,
        this.#securityOrigin,
        selectedStorageTypes,
        includeThirdPartyCookies
      );
    }
    this.#clearing = true;
    this.requestUpdate();
    window.clearTimeout(this.#clearTimerId);
    this.#clearTimerId = window.setTimeout(async () => {
      this.#clearTimerId = void 0;
      this.#clearing = false;
      this.requestUpdate();
      await this.updateComplete;
      if (this.isShowing()) {
        this.#viewOutput.focusClearButton?.();
      }
    }, 500);
    UI16.ARIAUtils.LiveAnnouncer.alert(i18nString14(UIStrings14.SiteDataCleared));
  }
  static clear(target, storageKey, originForCookies, selectedStorageTypes, includeThirdPartyCookies) {
    console.assert(Boolean(storageKey));
    if (!storageKey) {
      return;
    }
    void target.storageAgent().invoke_clearDataForStorageKey(
      { storageKey, storageTypes: selectedStorageTypes.join(",") }
    );
    const set = new Set(selectedStorageTypes);
    const hasAll = set.has(Storage.StorageType.All);
    if (set.has(Storage.StorageType.Local_storage) || hasAll) {
      const storageModel = target.model(SDK13.DOMStorageModel.DOMStorageModel);
      if (storageModel) {
        storageModel.clearForStorageKey(storageKey);
      }
    }
    if (set.has(Storage.StorageType.Indexeddb) || hasAll) {
      for (const target2 of SDK13.TargetManager.TargetManager.instance().targets()) {
        const indexedDBModel = target2.model(IndexedDBModel);
        if (indexedDBModel) {
          indexedDBModel.clearForStorageKey(storageKey);
        }
      }
    }
    if (originForCookies && (set.has(Storage.StorageType.Cookies) || hasAll)) {
      void target.storageAgent().invoke_clearDataForOrigin(
        { origin: originForCookies, storageTypes: Storage.StorageType.Cookies }
      );
      const cookieModel = target.model(SDK13.CookieModel.CookieModel);
      if (cookieModel) {
        void cookieModel.clear(void 0, includeThirdPartyCookies ? void 0 : originForCookies);
      }
    }
    if (set.has(Storage.StorageType.Cache_storage) || hasAll) {
      const target2 = SDK13.TargetManager.TargetManager.instance().primaryPageTarget();
      const model = target2?.model(SDK13.ServiceWorkerCacheModel.ServiceWorkerCacheModel);
      if (model) {
        model.clearForStorageKey(storageKey);
      }
    }
  }
  async #refreshUsageAndQuota() {
    if (this.isHidden()) {
      return;
    }
    if (!this.#securityOrigin || !this.#target) {
      this.#quotaUsage = null;
      this.#quotaQuota = null;
      this.#quotaOverrideActive = null;
      this.#pieChartSlices = [];
      this.requestUpdate();
      return;
    }
    const securityOrigin = this.#securityOrigin;
    const response = await this.#target.storageAgent().invoke_getUsageAndQuota({ origin: securityOrigin });
    if (this.#securityOrigin !== securityOrigin) {
      return;
    }
    if (response.getError()) {
      this.#quotaUsage = null;
      this.#quotaQuota = null;
      this.#quotaOverrideActive = null;
      this.#pieChartSlices = [];
      this.requestUpdate();
      if (this.isShowing()) {
        void this.#throttler.schedule(() => this.#refreshUsageAndQuota());
      }
      return;
    }
    const usageChanged = this.#quotaUsage !== response.usage;
    const quotaChanged = this.#quotaQuota !== response.quota;
    const overrideChanged = this.#quotaOverrideActive !== response.overrideActive;
    if (usageChanged || quotaChanged || overrideChanged) {
      this.#quotaUsage = response.usage;
      this.#quotaQuota = response.quota;
      this.#quotaOverrideActive = response.overrideActive;
      if (usageChanged) {
        const slices = [];
        for (const usageForType of response.usageBreakdown.sort((a, b) => b.usage - a.usage)) {
          const value = usageForType.usage;
          if (!value) {
            continue;
          }
          const title = _StorageView.getStorageTypeName(usageForType.storageType);
          const color = this.#pieColors.get(usageForType.storageType) || "#ccc";
          slices.push({ value, color, title });
        }
        this.#pieChartSlices = slices;
      }
      this.requestUpdate();
    }
    if (this.isShowing()) {
      void this.#throttler.schedule(() => this.#refreshUsageAndQuota());
    }
  }
  wasShown() {
    super.wasShown();
    const cookiesSetting = this.#settings.get(Storage.StorageType.Cookies);
    cookiesSetting?.addChangeListener(this.#boundOnCookiesSettingChanged);
    this.#includeThirdPartyCookiesSetting.addChangeListener(this.#boundOnIncludeThirdPartyCookiesSettingChanged);
    this.#onCookiesSettingChanged(Boolean(cookiesSetting?.get()));
    void this.#refreshUsageAndQuota();
  }
  performUpdate() {
    const cookiesSetting = this.#settings.get(Storage.StorageType.Cookies);
    this.#view(
      {
        subtitle: this.#subtitle,
        settings: this.#settings,
        includeThirdPartyCookiesSetting: this.#includeThirdPartyCookiesSetting,
        includeThirdPartyCookiesDisabled: !cookiesSetting?.get(),
        clearing: this.#clearing,
        quotaUsage: this.#quotaUsage,
        quotaQuota: this.#quotaQuota,
        quotaOverrideActive: this.#quotaOverrideActive,
        pieChartSlices: this.#pieChartSlices,
        quotaOverrideEnabled: this.#quotaOverrideEnabled,
        quotaOverrideValue: this.#quotaOverrideFieldValue,
        quotaOverrideError: this.#quotaOverrideError,
        onClear: () => this.#clear(),
        onToggleQuotaOverride: () => {
          void this.#onClickCheckbox();
        },
        onQuotaOverrideInput: (value) => {
          this.#quotaOverrideFieldValue = value;
        },
        onApplyQuotaOverride: (value) => {
          void this.#applyQuotaOverrideFromInputField(value);
        }
      },
      this.#viewOutput,
      this.contentElement
    );
  }
  static getStorageTypeName(type) {
    switch (type) {
      case Storage.StorageType.File_systems:
        return i18nString14(UIStrings14.fileSystem);
      case Storage.StorageType.Indexeddb:
        return i18nString14(UIStrings14.indexDB);
      case Storage.StorageType.Cache_storage:
        return i18nString14(UIStrings14.cacheStorage);
      case Storage.StorageType.Service_workers:
        return i18nString14(UIStrings14.serviceWorkers);
      default:
        return i18nString14(UIStrings14.other);
    }
  }
  /**
   * Returns the user-facing title of a storage type for the storage breakdown widget in AI assistance.
   * This method accepts arbitrary strings to accommodate custom storage types (like session_storage)
   * that do not exist in the Protocol.Storage.StorageType enum.
   */
  static getStorageTypeNameForWidget(type) {
    switch (type) {
      case "session_storage":
        return i18nString14(UIStrings14.sessionStorage);
      case "local_storage":
        return i18nString14(UIStrings14.localStorage);
      case "cookies":
        return i18nString14(UIStrings14.cookies);
      case "indexeddb":
        return i18nString14(UIStrings14.indexDB);
      case "cache_storage":
        return i18nString14(UIStrings14.cacheStorage);
      case "service_workers":
        return i18nString14(UIStrings14.serviceWorkers);
      default:
        return _StorageView.getStorageTypeName(type);
    }
  }
};
var AllStorageTypes = [
  Storage.StorageType.Cache_storage,
  Storage.StorageType.Cookies,
  Storage.StorageType.File_systems,
  Storage.StorageType.Indexeddb,
  Storage.StorageType.Local_storage,
  Storage.StorageType.Service_workers
];
var ActionDelegate2 = class {
  handleAction(_context, actionId) {
    switch (actionId) {
      case "resources.clear":
        return this.#handleClear(false);
      case "resources.clear-incl-third-party-cookies":
        return this.#handleClear(true);
    }
    return false;
  }
  #handleClear(includeThirdPartyCookies) {
    const target = SDK13.TargetManager.TargetManager.instance().primaryPageTarget();
    if (!target) {
      return false;
    }
    const resourceTreeModel = target.model(SDK13.ResourceTreeModel.ResourceTreeModel);
    if (!resourceTreeModel) {
      return false;
    }
    const securityOrigin = resourceTreeModel.getMainSecurityOrigin();
    resourceTreeModel.getMainStorageKey().then((storageKey) => {
      StorageView.clear(target, storageKey, securityOrigin, AllStorageTypes, includeThirdPartyCookies);
    }, (_) => {
    });
    return true;
  }
};
var StorageRevealable = class {
  constructor(target) {
    this.target = target;
  }
  target;
};
var StorageRevealer = class {
  async reveal(_revealable) {
    const sidebar = await ResourcesPanel.showAndGetSidebar();
    sidebar.showStorage();
  }
};

// ../../front_end/panels/application/IndexedDBViews.ts
var UIStrings15 = {
  /**
   * @description Label for database version in the IndexedDB view of the Application panel.
   */
  version: "Version",
  /**
   * @description Label for the number of object stores in the IndexedDB view of the Application panel.
   */
  objectStores: "Object stores",
  /**
   * @description Button text to delete a database in the IndexedDB view of the Application panel.
   */
  deleteDatabase: "Delete database",
  /**
   * @description Button text to refresh a database in the IndexedDB view of the Application panel.
   */
  refreshDatabase: "Refresh database",
  /**
   * @description Title of the confirmation dialog when deleting an IndexedDB database in the Application panel.
   * @example {my-database} PH1
   */
  confirmDeleteDatabase: 'Delete "{PH1}" database?',
  /**
   * @description Message in the confirmation dialog when deleting an IndexedDB database in the Application panel.
   */
  databaseWillBeRemoved: "The selected database and contained data will be removed",
  /**
   * @description Title of the confirmation dialog when clearing an object store in the IndexedDB view of the Application panel.
   * @example {table1} PH1
   */
  confirmClearObjectStore: 'Clear "{PH1}" object store?',
  /**
   * @description Message in the confirmation dialog when clearing an object store in the IndexedDB view of the Application panel.
   */
  objectStoreWillBeCleared: "The data contained in the selected object store will be removed",
  /**
   * @description Title of the IndexedDB tab in the Application panel.
   */
  idb: "IDB",
  /**
   * @description Tooltip text for the refresh button in the IndexedDB view of the Application panel.
   */
  refresh: "Refresh",
  /**
   * @description Tooltip text for the delete selected button in the IndexedDB view of the Application panel.
   */
  deleteSelected: "Delete selected",
  /**
   * @description Tooltip text for the clear object store button in the IndexedDB view of the Application panel.
   */
  clearObjectStore: "Clear object store",
  /**
   * @description Status text in the IndexedDB view of the Application panel indicating data may be stale.
   */
  dataMayBeStale: "Data may be stale",
  /**
   * @description Tooltip text in the IndexedDB view of the Application panel explaining that entries may have been modified.
   */
  someEntriesMayHaveBeenModified: "Some entries may have been modified",
  /**
   * @description Column header in the IndexedDB datagrid for the entry key.
   */
  keyString: "Key",
  /**
   * @description Column header in the IndexedDB datagrid for the entry primary key.
   */
  primaryKey: "Primary key",
  /**
   * @description Column header in the IndexedDB datagrid for the entry value.
   */
  valueString: "Value",
  /**
   * @description Accessible name for the IndexedDB datagrid in the Application panel.
   */
  indexedDb: "IndexedDB",
  /**
   * @description Label prefix for key path in the IndexedDB view of the Application panel.
   */
  keyPath: "Key path: ",
  /**
   * @description Tooltip text for the previous page button in the IndexedDB view of the Application panel.
   */
  showPreviousPage: "Show previous page",
  /**
   * @description Tooltip text for the next page button in the IndexedDB view of the Application panel.
   */
  showNextPage: "Show next page",
  /**
   * @description Placeholder text in the key filter input of the IndexedDB view in the Application panel.
   */
  filterByKey: "Filter by key (show keys greater or equal to)",
  /**
   * @description Context menu item to expand an object recursively in IndexedDB tables.
   */
  expandRecursively: "Expand recursively",
  /**
   * @description Context menu item to collapse an object in IndexedDB tables.
   */
  collapse: "Collapse",
  /**
   * @description Status text in the IndexedDB view of the Application panel showing the total number of entries.
   * @example {2} PH1
   */
  totalEntriesS: "Total entries: {PH1}",
  /**
   * @description Status text in the IndexedDB view of the Application panel showing the key generator value.
   * @example {2} PH1
   */
  keyGeneratorValueS: "Key generator value: {PH1}"
};
var str_15 = i18n29.i18n.registerUIStrings("panels/application/IndexedDBViews.ts", UIStrings15);
var i18nString15 = i18n29.i18n.getLocalizedString.bind(void 0, str_15);
var { repeat: repeat2 } = Directives5;
var { widget: widget7 } = UI17.Widget;
var IDB_DATABASE_VIEW_DEFAULT_VIEW = (input, _output, target) => {
  render12(html11`
    <style>${ApplicationComponents7.StorageMetadataView.storageMetadataViewStyle}</style>
    <devtools-report .data=${{ reportTitle: input.database?.databaseId.name ?? "" }}>
      ${input.database ? html11`
        ${ApplicationComponents7.StorageMetadataView.renderStorageMetadataReportContent(
    input.storageKey,
    input.storageBucket,
    /* showOnlyBucket= */
    true
  )}
        <devtools-report-key>${i18nString15(UIStrings15.version)}</devtools-report-key>
        <devtools-report-value>${input.database.version.toString()}</devtools-report-value>
        <devtools-report-key>${i18nString15(UIStrings15.objectStores)}</devtools-report-key>
        <devtools-report-value>${input.database.objectStores.size.toString()}</devtools-report-value>
        <devtools-report-divider></devtools-report-divider>
        <devtools-report-section>
          <devtools-button
              aria-label=${i18nString15(UIStrings15.deleteDatabase)}
              .variant=${Buttons6.Button.Variant.OUTLINED}
              @click=${input.onDeleteDatabase}
              jslog=${VisualLogging12.action("delete-database").track({
    click: true
  })}>
            ${i18nString15(UIStrings15.deleteDatabase)}
          </devtools-button>&nbsp;
          <devtools-button
              aria-label=${i18nString15(UIStrings15.refreshDatabase)}
              .variant=${Buttons6.Button.Variant.OUTLINED}
              @click=${input.onRefreshDatabase}
              jslog=${VisualLogging12.action("refresh-database").track({
    click: true
  })}>
            ${i18nString15(UIStrings15.refreshDatabase)}
          </devtools-button>
        </devtools-report-section>
      ` : nothing9}
    </devtools-report>
  `, target, { container: { attributes: { jslog: `${VisualLogging12.pane("indexeddb-data")}` } } });
};
var IDBDatabaseView = class extends UI17.Widget.VBox {
  #model;
  #database = null;
  #storageKey = null;
  #storageBucket = null;
  #view;
  constructor(model, database, element, view = IDB_DATABASE_VIEW_DEFAULT_VIEW) {
    super(element, { useShadowDom: true });
    this.#view = view;
    this.#model = model;
    if (database) {
      this.update(database);
    }
  }
  wasShown() {
    super.wasShown();
    this.requestUpdate();
  }
  get shadowRoot() {
    return this.element.shadowRoot;
  }
  performUpdate() {
    this.#view(
      {
        database: this.#database,
        storageKey: this.#storageKey,
        storageBucket: this.#storageBucket,
        onDeleteDatabase: () => {
          void this.#deleteDatabase();
        },
        onRefreshDatabase: () => {
          this.#refreshDatabaseButtonClicked();
        }
      },
      void 0,
      this.contentElement
    );
  }
  #refreshDatabaseButtonClicked() {
    if (!this.#database) {
      return;
    }
    this.#model.refreshDatabase(this.#database.databaseId);
  }
  update(database) {
    this.#database = database;
    const bucketInfo = this.#model.target().model(SDK14.StorageBucketsModel.StorageBucketsModel)?.getBucketByName(database.databaseId.storageBucket.storageKey, database.databaseId.storageBucket.name) ?? null;
    this.#storageBucket = bucketInfo;
    const storageKey = bucketInfo ? bucketInfo.bucket.storageKey : database.databaseId.storageBucket.storageKey;
    this.#storageKey = SDK14.StorageKeyManager.parseStorageKey(storageKey);
    this.requestUpdate();
  }
  async #deleteDatabase() {
    if (!this.#database) {
      return;
    }
    const ok = await UI17.UIUtils.ConfirmDialog.show(
      i18nString15(UIStrings15.databaseWillBeRemoved),
      i18nString15(UIStrings15.confirmDeleteDatabase, { PH1: this.#database.databaseId.name }),
      this,
      { jslogContext: "delete-database-confirmation" }
    );
    if (ok) {
      void this.#model.deleteDatabase(this.#database.databaseId);
    }
  }
};
var renderKeyPathString = (keyPathString) => {
  return html11`"<span class="source-code indexed-db-key-path">${keyPathString}</span>"`;
};
var renderKeyColumnHeader = (prefix, keyPath) => {
  if (keyPath === void 0 || keyPath === null || keyPath === "") {
    return html11`${prefix}`;
  }
  return html11`
    ${prefix} (${i18nString15(UIStrings15.keyPath)}${Array.isArray(keyPath) ? html11`[${keyPath.map((path, i) => html11`${i > 0 ? ", " : ""}${renderKeyPathString(path)}`)}]` : renderKeyPathString(keyPath)})`;
};
var populateContextMenu = (e) => {
  const row = e.currentTarget;
  const widgetElement = row.querySelector(".value-column devtools-widget");
  const widget13 = widgetElement ? UI17.Widget.Widget.get(widgetElement) : null;
  if (widget13?.objectTree) {
    const contextMenu = e.detail;
    contextMenu.revealSection().appendItem(i18nString15(UIStrings15.expandRecursively), () => {
      void widget13.expandRecursively();
    }, { jslogContext: "expand-recursively" });
    contextMenu.revealSection().appendItem(i18nString15(UIStrings15.collapse), () => {
      widget13.expanded = false;
    }, { jslogContext: "collapse" });
  }
};
var renderDataGrid = (input) => {
  const keyPath = input.isIndex && input.index ? input.index.keyPath : input.objectStore.keyPath;
  return html11`<devtools-data-grid row-height="auto" striped deletable style="flex: auto;" name=${i18nString15(UIStrings15.indexedDb)} .template=${html11`
    <style>${indexedDBViewsGrid_css_default}</style>
    <table>
      <tr>
        <th id="number" fixed width="50px">#</th>
        <th id="key" weight="2">${renderKeyColumnHeader(i18nString15(UIStrings15.keyString), keyPath)}</th>
        ${input.isIndex ? html11`<th id="primary-key" weight="2">${renderKeyColumnHeader(i18nString15(UIStrings15.primaryKey), input.objectStore.keyPath)}</th>` : nothing9}
        <th id="value" weight="8">${i18nString15(UIStrings15.valueString)}</th>
      </tr>
      ${repeat2(input.entries, (entry) => entry, (entry, index) => {
    return html11`
          <tr ?selected=${index + input.skipCount === input.selectedRowNumber}
              class="data-grid-data-row"
              @select=${() => input.onRowSelected(index + input.skipCount)}
              @delete=${() => input.deleteEntry(entry)}
              @contextmenu=${populateContextMenu}>
            <td>${index + input.skipCount}</td>
            <td>${widget7(ObjectPropertiesSectionWidget, { value: entry.key })}</td>
            ${input.isIndex ? html11`<td>${widget7(ObjectPropertiesSectionWidget, { value: entry.primaryKey })}</td>` : nothing9}
            <td class="value-column">${widget7(ObjectPropertiesSectionWidget, { value: entry.value })}</td>
          </tr>`;
  })}
    </table>`}>
  </devtools-data-grid>`;
};
var renderToolbar = (input) => {
  return html11`
    <devtools-toolbar class="data-view-toolbar" jslog=${VisualLogging12.toolbar()}>
      <devtools-button
        class="toolbar-button"
        .iconName=${"refresh"}
        .title=${i18nString15(UIStrings15.refresh)}
        jslog=${VisualLogging12.action("refresh").track({ click: true })}
        @click=${input.refreshButtonClicked}
        .variant=${Buttons6.Button.Variant.TOOLBAR}
      ></devtools-button>
      <devtools-button
        class="toolbar-button"
        .iconName=${"clear"}
        .title=${i18nString15(UIStrings15.clearObjectStore)}
        jslog=${VisualLogging12.action("clear-all").track({ click: true })}
        @click=${input.clearButtonClicked}
        .disabled=${input.isIndex || !input.clearButtonEnabled}
        .variant=${Buttons6.Button.Variant.TOOLBAR}>
      </devtools-button>
      ${input.canClearOriginSiteData ? renderClearOptionsButton({
    open: Boolean(input.clearOptionsMenuOpen),
    onClick: (event) => {
      showClearOptionsMenu(event, {
        primaryActionTitle: i18nString15(UIStrings15.clearObjectStore),
        primaryActionEnabled: !input.isIndex && input.clearButtonEnabled,
        primaryActionJslogContext: "clear-all",
        onPrimaryAction: () => {
          void input.clearButtonClicked();
        },
        onClearOriginSiteData: () => {
          input.onClearOriginSiteData?.();
        },
        onOpen: input.onClearOptionsMenuOpen,
        onClosed: input.onClearOptionsMenuClosed
      });
    }
  }) : nothing9}
      <devtools-button
        class="toolbar-button"
        .iconName=${"bin"}
        .title=${i18nString15(UIStrings15.deleteSelected)}
        jslog=${VisualLogging12.action("delete-selected").track({ click: true })}
        @click=${input.deleteButtonClicked}
        .disabled=${input.selectedRowNumber < 0 || input.entries.length === 0}
        .variant=${Buttons6.Button.Variant.TOOLBAR}>
      </devtools-button>

      <div class="toolbar-divider"></div>

      <devtools-button
        class="toolbar-button"
        .iconName=${"triangle-left"}
        .title=${i18nString15(UIStrings15.showPreviousPage)}
        .disabled=${input.skipCount <= 0}
        @click=${input.pageBackButtonClicked}
        .variant=${Buttons6.Button.Variant.TOOLBAR}>
      </devtools-button>
      <devtools-button
        class="toolbar-button"
        .iconName=${"triangle-right"}
        .title=${i18nString15(UIStrings15.showNextPage)}
        .disabled=${!input.hasMore}
        @click=${input.pageForwardButtonClicked}
        .variant=${Buttons6.Button.Variant.TOOLBAR}>
      </devtools-button>

      <devtools-toolbar-input
        type="filter"
        placeholder=${i18nString15(UIStrings15.filterByKey)}
        class="key-filter-input"
        .value=${input.keyFilter}
        @change=${(e) => {
    input.onKeyFilterChange(e.detail);
  }}>
      </devtools-toolbar-input>

      ${input.needsRefreshVisible ? html11`
        <div class="toolbar-divider"></div>
        <div class="toolbar-item stale-data-warning" title=${i18nString15(
    UIStrings15.someEntriesMayHaveBeenModified
  )}>
          <devtools-icon name="warning" class="warning-icon"></devtools-icon>
          <span>${i18nString15(UIStrings15.dataMayBeStale)}</span>
        </div>
      ` : nothing9}
    </devtools-toolbar>`;
};
var renderSummaryBar = (input) => {
  const metadata = input.metadata;
  if (!metadata) {
    return nothing9;
  }
  return html11`
    <div class="object-store-summary-bar">
      <span>${i18nString15(UIStrings15.totalEntriesS, { PH1: String(metadata.entriesCount) })}</span>
      ${input.objectStore.autoIncrement ? html11`
        <span class="separator">\u2758</span>
        <span>${i18nString15(UIStrings15.keyGeneratorValueS, { PH1: String(metadata.keyGeneratorValue) })}</span>` : nothing9}
    </div>`;
};
var IDB_DATA_VIEW_DEFAULT_VIEW = (input, _output, target) => {
  render12(html11`
    <style>${indexedDBViews_css_default}</style>
    ${renderToolbar(input)}
    <div class="data-grid-container">
      ${renderDataGrid(input)}
    </div>
    ${renderSummaryBar(input)}
  `, target, {
    container: {
      classes: ["indexed-db-data-view", "storage-view"],
      attributes: { jslog: `${VisualLogging12.pane("indexed-db-data-view")}` }
    }
  });
};
var IDBDataView = class extends UI17.View.SimpleView {
  #model;
  #databaseId;
  #isIndex;
  #refreshObjectStoreCallback;
  #clearingObjectStore;
  #pageSize;
  #skipCount;
  // Used in Web Tests
  entries;
  #hasMore = false;
  #selectedRowNumber = -1;
  #needsRefreshVisible = false;
  #clearButtonEnabled = true;
  #clearOptionsMenuOpen = false;
  #metadata = null;
  #keyFilter = "";
  #objectStore;
  #index;
  #lastPageSize;
  #lastSkipCount;
  #lastKey;
  #view;
  constructor(model, databaseId, objectStore, index, refreshObjectStoreCallback, view = IDB_DATA_VIEW_DEFAULT_VIEW) {
    super({
      title: i18nString15(UIStrings15.idb),
      viewId: "idb"
    });
    this.#view = view;
    this.#model = model;
    this.#databaseId = databaseId;
    this.#isIndex = Boolean(index);
    this.#refreshObjectStoreCallback = refreshObjectStoreCallback;
    this.#clearingObjectStore = false;
    this.#pageSize = 50;
    this.#skipCount = 0;
    this.entries = [];
    this.update(objectStore, index);
  }
  #pageBackButtonClicked() {
    this.#skipCount = Math.max(0, this.#skipCount - this.#pageSize);
    this.#updateData(false);
  }
  #pageForwardButtonClicked() {
    this.#skipCount = this.#skipCount + this.#pageSize;
    this.#updateData(false);
  }
  refreshData() {
    this.#updateData(true);
  }
  update(objectStore = null, index = null) {
    if (!objectStore) {
      return;
    }
    this.#objectStore = objectStore;
    this.#index = index;
    this.#selectedRowNumber = -1;
    this.#skipCount = 0;
    this.#updateData(true);
    this.performUpdate();
  }
  #parseKey(keyString) {
    let result;
    try {
      result = JSON.parse(keyString);
    } catch {
      result = keyString;
    }
    return result;
  }
  #updateData(force) {
    const key = this.#parseKey(this.#keyFilter);
    const pageSize = this.#pageSize;
    let skipCount = this.#skipCount;
    const selected = this.#selectedRowNumber !== -1 ? this.#selectedRowNumber : 0;
    this.#selectedRowNumber = Math.max(selected, this.#skipCount);
    if (!force && this.#lastKey === key && this.#lastPageSize === pageSize && this.#lastSkipCount === skipCount) {
      return;
    }
    if (this.#lastKey !== key || this.#lastPageSize !== pageSize) {
      skipCount = 0;
      this.#skipCount = 0;
    }
    this.#lastKey = key;
    this.#lastPageSize = pageSize;
    this.#lastSkipCount = skipCount;
    function callback(entries, hasMore) {
      this.entries = entries;
      this.#hasMore = hasMore;
      this.#needsRefreshVisible = false;
      if (this.entries.length === 0) {
        this.#selectedRowNumber = -1;
      } else {
        this.#selectedRowNumber = Math.min(this.#selectedRowNumber, this.#skipCount + this.entries.length - 1);
        if (this.#selectedRowNumber < this.#skipCount) {
          this.#selectedRowNumber = -1;
        }
      }
      this.performUpdate();
      this.updatedDataForTests();
    }
    const idbKeyRange = key ? window.IDBKeyRange.lowerBound(key) : null;
    if (this.#isIndex && this.#index) {
      this.#model.loadIndexData(
        this.#databaseId,
        this.#objectStore.name,
        this.#index.name,
        idbKeyRange,
        skipCount,
        pageSize,
        callback.bind(this)
      );
    } else {
      this.#model.loadObjectStoreData(
        this.#databaseId,
        this.#objectStore.name,
        idbKeyRange,
        skipCount,
        pageSize,
        callback.bind(this)
      );
    }
    void this.#model.getMetadata(this.#databaseId, this.#objectStore).then((metadata) => {
      this.#metadata = metadata;
      this.performUpdate();
    });
  }
  updatedDataForTests() {
  }
  #refreshButtonClicked() {
    this.#updateData(true);
  }
  async #clearButtonClicked() {
    const ok = await UI17.UIUtils.ConfirmDialog.show(
      i18nString15(UIStrings15.objectStoreWillBeCleared),
      i18nString15(UIStrings15.confirmClearObjectStore, { PH1: this.#objectStore.name }),
      this,
      { jslogContext: "clear-object-store-confirmation" }
    );
    if (ok) {
      this.#clearButtonEnabled = false;
      this.performUpdate();
      this.#clearingObjectStore = true;
      await this.#model.clearObjectStore(this.#databaseId, this.#objectStore.name);
      this.#clearingObjectStore = false;
      this.#clearButtonEnabled = true;
      this.performUpdate();
      this.#updateData(true);
    }
  }
  markNeedsRefresh() {
    if (this.#clearingObjectStore) {
      return;
    }
    this.#needsRefreshVisible = true;
    this.performUpdate();
  }
  async #resolveArrayKey(key) {
    const { properties } = await key.getOwnProperties(
      false
      /* generatePreview */
    );
    if (!properties) {
      return [];
    }
    const result = [];
    const propertyPromises = properties.filter((property) => !isNaN(Number(property.name))).map(async (property) => {
      const value = property.value;
      if (!value) {
        return;
      }
      let propertyValue;
      if (value.subtype === "array") {
        propertyValue = await this.#resolveArrayKey(value);
      } else {
        propertyValue = value.value;
      }
      result[Number(property.name)] = propertyValue;
    });
    await Promise.all(propertyPromises);
    return result;
  }
  async #deleteButtonClicked() {
    if (this.#selectedRowNumber < 0) {
      return;
    }
    const entry = this.entries[this.#selectedRowNumber - this.#skipCount];
    if (entry) {
      await this.#deleteEntry(entry);
    }
  }
  async #deleteEntry(entry) {
    const key = this.#isIndex ? entry.primaryKey : entry.key;
    const keyValue = key.subtype === "array" ? await this.#resolveArrayKey(key) : key.value;
    await this.#model.deleteEntries(this.#databaseId, this.#objectStore.name, window.IDBKeyRange.only(keyValue));
    this.#refreshObjectStoreCallback();
  }
  clear() {
    this.entries = [];
    this.#selectedRowNumber = -1;
    this.performUpdate();
  }
  #onRowSelected(rowNumber) {
    this.#selectedRowNumber = rowNumber;
    this.performUpdate();
  }
  #clearOriginSiteData() {
    const storageKey = this.#databaseId.storageBucket.storageKey;
    if (!isClearableStorageKey(storageKey)) {
      return;
    }
    const origin = SDK14.StorageKeyManager.parseStorageKey(storageKey).origin || null;
    StorageView.clear(this.#model.target(), storageKey, origin, AllStorageTypes, false);
    this.clear();
    showOriginSiteDataClearedSnackbar(origin);
  }
  performUpdate() {
    this.#view(
      {
        isIndex: this.#isIndex,
        index: this.#index,
        objectStore: this.#objectStore,
        entries: this.entries,
        skipCount: this.#skipCount,
        selectedRowNumber: this.#selectedRowNumber,
        clearButtonEnabled: this.#clearButtonEnabled,
        canClearOriginSiteData: isClearableStorageKey(this.#databaseId.storageBucket.storageKey),
        clearOptionsMenuOpen: this.#clearOptionsMenuOpen,
        hasMore: this.#hasMore,
        keyFilter: this.#keyFilter,
        needsRefreshVisible: this.#needsRefreshVisible,
        metadata: this.#metadata,
        refreshButtonClicked: this.#refreshButtonClicked.bind(this),
        clearButtonClicked: this.#clearButtonClicked.bind(this),
        onClearOriginSiteData: this.#clearOriginSiteData.bind(this),
        onClearOptionsMenuOpen: () => {
          if (this.#clearOptionsMenuOpen) {
            return;
          }
          this.#clearOptionsMenuOpen = true;
          this.requestUpdate();
        },
        onClearOptionsMenuClosed: () => {
          if (!this.#clearOptionsMenuOpen) {
            return;
          }
          this.#clearOptionsMenuOpen = false;
          this.requestUpdate();
        },
        deleteButtonClicked: this.#deleteButtonClicked.bind(this),
        pageBackButtonClicked: this.#pageBackButtonClicked.bind(this),
        pageForwardButtonClicked: this.#pageForwardButtonClicked.bind(this),
        onKeyFilterChange: (value) => {
          this.#keyFilter = value;
          this.#updateData(false);
        },
        onRowSelected: this.#onRowSelected.bind(this),
        deleteEntry: this.#deleteEntry.bind(this)
      },
      void 0,
      this.element
    );
  }
};
var OBJECT_PROPERTIES_SECTION_WIDGET_DEFAULT_VIEW = (input, output, target) => {
  if (!input.objectTree) {
    render12(nothing9, target);
    return;
  }
  render12(
    ObjectUI.ObjectPropertiesSection.defaultObjectPresentation(
      input.objectTree,
      void 0,
      true,
      true
      /* readOnly */
    ),
    target
  );
};
var ObjectPropertiesSectionWidget = class extends UI17.Widget.Widget {
  #objectTree = null;
  #view;
  constructor(element, view = OBJECT_PROPERTIES_SECTION_WIDGET_DEFAULT_VIEW) {
    super(element);
    this.#view = view;
  }
  set value(value) {
    if (value) {
      this.#objectTree = new ObjectUI.ObjectPropertiesSection.ObjectTree(value, {
        readOnly: true,
        propertiesMode: ObjectUI.ObjectPropertiesSection.ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED
      });
    } else {
      this.#objectTree = null;
    }
    this.requestUpdate();
  }
  get objectTree() {
    return this.#objectTree;
  }
  get expanded() {
    return this.#objectTree?.expanded ?? false;
  }
  set expanded(expanded) {
    if (this.#objectTree) {
      this.#objectTree.expanded = expanded;
      this.requestUpdate();
    }
  }
  async expandRecursively() {
    if (this.#objectTree) {
      await this.#objectTree.expandRecursively(ObjectUI.ObjectPropertiesSection.EXPANDABLE_MAX_DEPTH);
      this.requestUpdate();
    }
  }
  performUpdate() {
    this.#view({ objectTree: this.#objectTree }, void 0, this.contentElement);
  }
};

// ../../front_end/panels/application/OpenedWindowDetailsView.ts
var OpenedWindowDetailsView_exports = {};
__export(OpenedWindowDetailsView_exports, {
  DEFAULT_OPENED_WINDOW_VIEW: () => DEFAULT_OPENED_WINDOW_VIEW,
  DEFAULT_WORKER_VIEW: () => DEFAULT_WORKER_VIEW,
  OpenedWindowDetailsView: () => OpenedWindowDetailsView,
  WorkerDetailsView: () => WorkerDetailsView
});
import "../../ui/components/report_view/report_view.js";
import "../../ui/kit/kit.js";
import * as Common13 from "../../core/common/common.js";
import * as i18n31 from "../../core/i18n/i18n.js";
import * as SDK15 from "../../core/sdk/sdk.js";
import * as UI18 from "../../ui/legacy/legacy.js";
import { html as html12, nothing as nothing10, render as render13 } from "../../ui/lit/lit.js";

// gen/front_end/panels/application/openedWindowDetailsView.css.js
var openedWindowDetailsView_css_default = `/*
 * Copyright 2020 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

:host {
  overflow: auto;
}

.inline-name {
  color: var(--sys-color-state-disabled);
  padding-left: 2ex;
  user-select: none;
  white-space: pre-line;
}

.inline-name::after {
  content: ":\\A0";
}

.inline-comment {
  color: var(--sys-color-token-subtle);
  padding-left: 1ex;
  white-space: pre-line;
}

.inline-comment::before {
  content: "(";
}

.inline-comment::after {
  content: ")";
}

.icon-link.devtools-link {
  background-color: var(--sys-color-primary);
  vertical-align: sub;
}

.frame-details-report-container {
  min-width: var(--sys-size-34);
}

.text-ellipsis {
  overflow: hidden;
  text-overflow: ellipsis;
}

/*# sourceURL=${import.meta.resolve("./openedWindowDetailsView.css")} */`;

// ../../front_end/panels/application/OpenedWindowDetailsView.ts
var UIStrings16 = {
  /**
   * @description Text indicating that the opened window has access to its opener.
   */
  yes: "Yes",
  /**
   * @description Text indicating that the opened window does not have access to its opener.
   */
  no: "No",
  /**
   * @description Tooltip for the button to reveal the opener frame DOM node in the Elements panel.
   */
  clickToOpenInElementsPanel: "Click to open in Elements panel",
  /**
   * @description Section header for document details in the opened window details view and worker details view.
   */
  document: "Document",
  /**
   * @description Field label for the URL in the opened window details view and worker details view.
   */
  url: "URL",
  /**
   * @description Section header for security information in the opened window details view.
   */
  security: "Security",
  /**
   * @description Field label for the link to the opener frame in the opened window details view.
   */
  openerFrame: "Opener frame",
  /**
   * @description Field label indicating whether the opened window has access to its opener in the opened window details view.
   */
  accessToOpener: "Access to opener",
  /**
   * @description Tooltip explaining whether the opened window has access to its opener in the opened window details view.
   */
  showsWhetherTheOpenedWindowIs: "Shows whether the opened window is able to access its opener and vice versa",
  /**
   * @description Fallback title for an opened window without a title in the opened window details view.
   */
  windowWithoutTitle: "Window without title",
  /**
   * @description Suffix for the title of an opened window that has been closed in the opened window details view.
   */
  closed: "closed",
  /**
   * @description Fallback title for a worker in the worker details view.
   */
  worker: "worker",
  /**
   * @description Field label for the worker type in the worker details view.
   */
  type: "Type",
  /**
   * @description Section header for security and isolation in the worker details view.
   */
  securityIsolation: "Security & isolation",
  /**
   * @description Field label for the Cross-Origin Embedder Policy in the worker details view.
   */
  crossoriginEmbedderPolicy: "Cross-Origin Embedder Policy",
  /**
   * @description Value for dedicated Web Worker type in the worker details view.
   */
  webWorker: "Web Worker",
  /**
   * @description Value for an unknown worker type in the worker details view.
   */
  unknown: "Unknown",
  /**
   * @description Prefix for the reporting endpoint in the security & isolation section of the worker details view.
   */
  reportingTo: "reporting to"
};
var str_16 = i18n31.i18n.registerUIStrings("panels/application/OpenedWindowDetailsView.ts", UIStrings16);
var i18nString16 = i18n31.i18n.getLocalizedString.bind(void 0, str_16);
var booleanToYesNo = (b) => b ? i18nString16(UIStrings16.yes) : i18nString16(UIStrings16.no);
function linkifyIcon(iconType, title, eventHandler, label) {
  return html12`
    <button class="devtools-link link-style text-button" title=${title}
        @click=${(event) => {
    event.consume(true);
    void eventHandler();
  }}>${label ?? nothing10}<devtools-icon class="icon-link devtools-link" name=${iconType}></devtools-icon>
    </button>`;
}
async function maybeCreateLinkToElementsPanel(opener) {
  let openerFrame = null;
  if (opener instanceof SDK15.ResourceTreeModel.ResourceTreeFrame) {
    openerFrame = opener;
  } else if (opener) {
    openerFrame = SDK15.FrameManager.FrameManager.instance().getFrame(opener);
  }
  if (!openerFrame) {
    return null;
  }
  const linkTargetDOMNode = await openerFrame.getOwnerDOMNodeOrDocument();
  if (!linkTargetDOMNode) {
    return null;
  }
  const label = html12`<span>${`<${linkTargetDOMNode.nodeName().toLocaleLowerCase()}>`}</span>`;
  const linkElement = linkifyIcon(
    "code-circle",
    i18nString16(UIStrings16.clickToOpenInElementsPanel),
    () => Common13.Revealer.reveal(linkTargetDOMNode),
    label
  );
  return html12`
    <span
        @mouseenter=${() => {
    if (openerFrame) {
      void openerFrame.highlight();
    }
  }}
        @mouseleave=${() => {
    SDK15.OverlayModel.OverlayModel.hideDOMNodeHighlight(SDK15.TargetManager.TargetManager.instance());
  }}>${linkElement}</span>`;
}
var DEFAULT_OPENED_WINDOW_VIEW = (input, _output, target) => {
  render13(html12`
    <style>${openedWindowDetailsView_css_default}</style>
    <devtools-report class="frame-details-report-container" .data=${{ reportTitle: input.title }}>
      <devtools-report-section-header>${i18nString16(UIStrings16.document)}</devtools-report-section-header>
      <devtools-report-key>${i18nString16(UIStrings16.url)}</devtools-report-key>
      <devtools-report-value>
        <div class="text-ellipsis" title=${input.url}>${input.url}</div>
      </devtools-report-value>
      <devtools-report-divider></devtools-report-divider>
      <devtools-report-section-header>${i18nString16(UIStrings16.security)}</devtools-report-section-header>
      ${input.openerElement ? html12`
        <devtools-report-key>${i18nString16(UIStrings16.openerFrame)}</devtools-report-key>
        <devtools-report-value>${input.openerElement}</devtools-report-value>
      ` : nothing10}
      <devtools-report-key>${i18nString16(UIStrings16.accessToOpener)}</devtools-report-key>
      <devtools-report-value title=${i18nString16(UIStrings16.showsWhetherTheOpenedWindowIs)}>
        ${booleanToYesNo(input.canAccessOpener)}
      </devtools-report-value>
      <devtools-report-divider></devtools-report-divider>
    </devtools-report>
  `, target);
};
var OpenedWindowDetailsView = class extends UI18.Widget.VBox {
  #targetInfo;
  #isWindowClosed;
  #view;
  constructor(targetInfo, isWindowClosed, view = DEFAULT_OPENED_WINDOW_VIEW) {
    super(void 0, { useShadowDom: true });
    this.#targetInfo = targetInfo;
    this.#isWindowClosed = isWindowClosed;
    this.#view = view;
  }
  wasShown() {
    super.wasShown();
    this.requestUpdate();
  }
  async performUpdate(signal) {
    const openerElement = await this.#maybeDisplayOpenerFrame();
    if (signal?.aborted) {
      return;
    }
    this.#view(
      {
        title: this.buildTitle(),
        url: this.#targetInfo.url,
        openerElement,
        canAccessOpener: this.#targetInfo.canAccessOpener
      },
      void 0,
      this.contentElement
    );
  }
  async #maybeDisplayOpenerFrame() {
    return await maybeCreateLinkToElementsPanel(this.#targetInfo.openerFrameId);
  }
  buildTitle() {
    let title = this.#targetInfo.title || i18nString16(UIStrings16.windowWithoutTitle);
    if (this.#isWindowClosed) {
      title += ` (${i18nString16(UIStrings16.closed)})`;
    }
    return title;
  }
  setIsWindowClosed(isWindowClosed) {
    this.#isWindowClosed = isWindowClosed;
    this.requestUpdate();
  }
  setTargetInfo(targetInfo) {
    this.#targetInfo = targetInfo;
    this.requestUpdate();
  }
};
function renderCrossOriginPolicy(info) {
  if (!info) {
    return nothing10;
  }
  const isEnabled = (value2) => value2 !== Network.CrossOriginEmbedderPolicyValue.None;
  const enabled = isEnabled(info.value);
  const value = enabled ? info.value : info.reportOnlyValue;
  const endpoint = enabled ? info.reportingEndpoint : info.reportOnlyReportingEndpoint;
  return html12`${value}${!enabled && isEnabled(info.reportOnlyValue) ? html12`<span class="inline-comment">report-only</span>` : nothing10}${endpoint ? html12`<span class="inline-name">${i18nString16(UIStrings16.reportingTo)}</span><span>${endpoint}</span>` : nothing10}`;
}
var DEFAULT_WORKER_VIEW = (input, _output, target) => {
  render13(html12`
    <style>${openedWindowDetailsView_css_default}</style>
    <devtools-report class="frame-details-report-container" .data=${{ reportTitle: input.title }}>
      <devtools-report-section-header>${i18nString16(UIStrings16.document)}</devtools-report-section-header>
      <devtools-report-key>${i18nString16(UIStrings16.url)}</devtools-report-key>
      <devtools-report-value>
        <div class="text-ellipsis" title=${input.url}>${input.url}</div>
      </devtools-report-value>
      <devtools-report-key>${i18nString16(UIStrings16.type)}</devtools-report-key>
      <devtools-report-value>${input.workerType}</devtools-report-value>
      <devtools-report-divider></devtools-report-divider>
      <devtools-report-section-header>${i18nString16(UIStrings16.securityIsolation)}</devtools-report-section-header>
      <devtools-report-key>${i18nString16(UIStrings16.crossoriginEmbedderPolicy)}</devtools-report-key>
      <devtools-report-value>
        ${renderCrossOriginPolicy(input.coepPolicy)}
      </devtools-report-value>
      <devtools-report-divider></devtools-report-divider>
    </devtools-report>
  `, target);
};
var WorkerDetailsView = class extends UI18.Widget.VBox {
  #targetInfo;
  #view;
  constructor(targetInfo, view = DEFAULT_WORKER_VIEW) {
    super(void 0, { useShadowDom: true });
    this.#targetInfo = targetInfo;
    this.#view = view;
  }
  wasShown() {
    super.wasShown();
    this.requestUpdate();
  }
  workerTypeToString(type) {
    if (type === "worker") {
      return i18nString16(UIStrings16.webWorker);
    }
    if (type === "service_worker") {
      return i18n31.i18n.lockedString("Service Worker");
    }
    return i18nString16(UIStrings16.unknown);
  }
  async #updateCoopCoepStatus() {
    const target = SDK15.TargetManager.TargetManager.instance().targetById(this.#targetInfo.targetId);
    if (!target) {
      return null;
    }
    const model = target.model(SDK15.NetworkManager.NetworkManager);
    const info = model && await model.getSecurityIsolationStatus(null);
    if (!info) {
      return null;
    }
    return info.coep;
  }
  async performUpdate(signal) {
    const coepPolicy = await this.#updateCoopCoepStatus();
    if (signal?.aborted) {
      return;
    }
    this.#view(
      {
        title: this.#targetInfo.title || this.#targetInfo.url || i18nString16(UIStrings16.worker),
        url: this.#targetInfo.url,
        workerType: this.workerTypeToString(this.#targetInfo.type),
        coepPolicy
      },
      void 0,
      this.contentElement
    );
  }
};

// ../../front_end/panels/application/PreloadingTreeElement.ts
var PreloadingTreeElement_exports = {};
__export(PreloadingTreeElement_exports, {
  PreloadingRuleSetTreeElement: () => PreloadingRuleSetTreeElement,
  PreloadingSummaryTreeElement: () => PreloadingSummaryTreeElement
});
import * as i18n35 from "../../core/i18n/i18n.js";
import { createIcon as createIcon4 } from "../../ui/kit/kit.js";
import * as PreloadingHelper2 from "./preloading/helper/helper.js";

// ../../front_end/panels/application/preloading/PreloadingView.ts
var PreloadingView_exports = {};
__export(PreloadingView_exports, {
  PreloadingAttemptView: () => PreloadingAttemptView,
  PreloadingRuleSetView: () => PreloadingRuleSetView,
  PreloadingSummaryView: () => PreloadingSummaryView,
  applyFilterText: () => applyFilterText
});
import "../../ui/kit/kit.js";
import "../../ui/legacy/legacy.js";
import * as Common14 from "../../core/common/common.js";
import * as i18n33 from "../../core/i18n/i18n.js";
import * as Platform7 from "../../core/platform/platform.js";
import { assertNotNullOrUndefined as assertNotNullOrUndefined2 } from "../../core/platform/platform.js";
import * as SDK16 from "../../core/sdk/sdk.js";
import * as TextUtils3 from "../../core/text_utils/text_utils.js";
import * as Buttons7 from "../../ui/components/buttons/buttons.js";

// gen/front_end/ui/legacy/emptyWidget.css.js
var emptyWidget_css_default = `/*
 * Copyright 2015 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

:host {
  display: flex;
  flex-direction: column;
  flex: auto;
}

.empty-view-scroller,
:host(.empty-view-scroller) {
  overflow: auto;
}

::slotted(devtools-button) {
  margin-top: var(--sys-size-7);
}

/*# sourceURL=${import.meta.resolve("./emptyWidget.css")} */`;

// ../../front_end/panels/application/preloading/PreloadingView.ts
import * as UI19 from "../../ui/legacy/legacy.js";
import { Directives as Directives6, html as html13, render as render14 } from "../../ui/lit/lit.js";
import * as SettingsUI from "../../ui/settings/settings.js";
import * as VisualLogging13 from "../../ui/visual_logging/visual_logging.js";
import * as PreloadingComponents from "./preloading/components/components.js";
import * as PreloadingHelper from "./preloading/helper/helper.js";

// gen/front_end/panels/application/preloading/preloadingView.css.js
var preloadingView_css_default = `/*
 * Copyright 2022 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

:host > .widget > .empty-state {
  display: none;
}

.empty {
  &.widget > .empty-state {
    display: flex;
  }

  devtools-split-view, .pretty-print-button, devtools-toolbar {
    display: none;
  }
}

.preloading-toolbar {
  background-color: var(--sys-color-cdt-base-container);
  border-bottom: var(--sys-size-1) solid var(--sys-color-divider);

  button.toolbar-has-dropdown {
    margin: var(--sys-size-2) 0;
  }

  devtools-toolbar-input {
    max-width: var(--sys-size-29);
    flex-grow: 1;
    flex-shrink: 1;
  }
}

devtools-split-view {
  [slot="main"],
  [slot="sidebar"],
  [slot="main"] > .vbox {
    height: 100%;
  }
}

.pretty-print-button {
  border-top: var(--sys-size-1) solid var(--sys-color-divider);
}

/*# sourceURL=${import.meta.resolve("./preloading/preloadingView.css")} */`;

// gen/front_end/panels/application/preloading/preloadingViewDropDown.css.js
var preloadingViewDropDown_css_default = `/*
 * Copyright 2024 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.widget {
  padding: var(--sys-size-2) var(--sys-size-1) var(--sys-size-2) var(--sys-size-2);
}

.title {
  padding-left: var(--sys-size-5);
}

.subtitle {
  padding-left: var(--sys-size-5);
}

/*# sourceURL=${import.meta.resolve("./preloading/preloadingViewDropDown.css")} */`;

// ../../front_end/panels/application/preloading/PreloadingView.ts
var { live: live2 } = Directives6;
var { widget: widget8, widgetRef } = UI19.Widget;
var UIStrings17 = {
  /**
   * @description Tooltip for the filter by rule set dropdown in the speculative loads view.
   */
  filterFilterByRuleSet: "Filter by rule set",
  /**
   * @description Dropdown text for filtering preloading attempts by rule set when no filter is applied.
   */
  filterAllPreloads: "All speculative loads",
  /**
   * @description Dropdown subtitle for filtering preloading attempts by rule set when there are no rule sets on the page.
   */
  noRuleSets: "no rule sets",
  /**
   * @description Status text in the rule sets table indicating the rule set is valid.
   */
  validityValid: "Valid",
  /**
   * @description Status text in the rule sets table indicating the rule set is invalid.
   */
  validityInvalid: "Invalid",
  /**
   * @description Status text in the rule sets table indicating some rules in the rule set are invalid and ignored.
   */
  validitySomeRulesInvalid: "Some rules invalid",
  /**
   * @description Status text in the speculative loads table and details report indicating the preloading attempt is not yet triggered.
   */
  statusNotTriggered: "Not triggered",
  /**
   * @description Status text in the speculative loads table and details report indicating the preloading attempt is eligible but pending.
   */
  statusPending: "Pending",
  /**
   * @description Status text in the speculative loads table and details report indicating preloading is running.
   */
  statusRunning: "Running",
  /**
   * @description Status text in the speculative loads table and details report indicating preloading finished and is ready for the next navigation.
   */
  statusReady: "Ready",
  /**
   * @description Status text in the speculative loads table and details report indicating preloading was ready, then used.
   */
  statusSuccess: "Success",
  /**
   * @description Status text in the speculative loads table and details report indicating preloading failed.
   */
  statusFailure: "Failure",
  /**
   * @description Tooltip text for the button to pretty print the rule set source.
   */
  prettyPrint: "Pretty print",
  /**
   * @description Empty state header in the speculation rules view when no rules are detected.
   */
  noRulesDetected: "No rules detected",
  /**
   * @description Empty state description in the speculation rules view when no rules are detected.
   */
  rulesDescription: "On this page you will see the speculation rules used to prefetch and prerender page navigations",
  /**
   * @description Empty state header in the speculative loads view when no speculation is detected.
   */
  noPrefetchAttempts: "No speculation detected",
  /**
   * @description Empty state description in the speculative loads view when no speculation is detected.
   */
  prefetchDescription: "On this page you will see details on speculative loads",
  /**
   * @description Link text to learn more about speculation rules.
   */
  learnMore: "Learn more",
  /**
   * @description Tooltip text for the button to clear speculative loads.
   */
  clearSpeculativeLoads: "Clear speculative loads"
};
var str_17 = i18n33.i18n.registerUIStrings("panels/application/preloading/PreloadingView.ts", UIStrings17);
var i18nString17 = i18n33.i18n.getLocalizedString.bind(void 0, str_17);
var SPECULATION_EXPLANATION_URL = "https://developer.chrome.com/docs/devtools/application/debugging-speculation-rules";
var AllRuleSetRootId = /* @__PURE__ */ Symbol("AllRuleSetRootId");
var PreloadingUIUtils = class {
  static status(status) {
    switch (status) {
      case SDK16.PreloadingModel.PreloadingStatus.NOT_TRIGGERED:
        return i18nString17(UIStrings17.statusNotTriggered);
      case SDK16.PreloadingModel.PreloadingStatus.PENDING:
        return i18nString17(UIStrings17.statusPending);
      case SDK16.PreloadingModel.PreloadingStatus.RUNNING:
        return i18nString17(UIStrings17.statusRunning);
      case SDK16.PreloadingModel.PreloadingStatus.READY:
        return i18nString17(UIStrings17.statusReady);
      case SDK16.PreloadingModel.PreloadingStatus.SUCCESS:
        return i18nString17(UIStrings17.statusSuccess);
      case SDK16.PreloadingModel.PreloadingStatus.FAILURE:
        return i18nString17(UIStrings17.statusFailure);
      // NotSupported is used to handle unreachable case. For example,
      // there is no code path for
      // PreloadingTriggeringOutcome::kTriggeredButPending in prefetch,
      // which is mapped to NotSupported. So, we regard it as an
      // internal error.
      case SDK16.PreloadingModel.PreloadingStatus.NOT_SUPPORTED:
        return i18n33.i18n.lockedString("Internal error");
    }
  }
  static preloadsStatusSummary(countsByStatus) {
    const LIST = [
      SDK16.PreloadingModel.PreloadingStatus.NOT_TRIGGERED,
      SDK16.PreloadingModel.PreloadingStatus.PENDING,
      SDK16.PreloadingModel.PreloadingStatus.RUNNING,
      SDK16.PreloadingModel.PreloadingStatus.READY,
      SDK16.PreloadingModel.PreloadingStatus.SUCCESS,
      SDK16.PreloadingModel.PreloadingStatus.FAILURE
    ];
    return LIST.filter((status) => (countsByStatus?.get(status) || 0) > 0).map((status) => (countsByStatus?.get(status) || 0) + " " + this.status(status)).join(", ").toLocaleLowerCase();
  }
  // Summary of error of rule set shown in grid.
  static validity({ errorType }) {
    switch (errorType) {
      case void 0:
        return i18nString17(UIStrings17.validityValid);
      case Preload.RuleSetErrorType.SourceIsNotJsonObject:
      case Preload.RuleSetErrorType.InvalidRulesetLevelTag:
        return i18nString17(UIStrings17.validityInvalid);
      case Preload.RuleSetErrorType.InvalidRulesSkipped:
        return i18nString17(UIStrings17.validitySomeRulesInvalid);
    }
  }
  // Where a rule set came from, shown in grid.
  static location(ruleSet) {
    if (ruleSet.backendNodeId !== void 0) {
      return i18n33.i18n.lockedString("<script>");
    }
    if (ruleSet.url !== void 0) {
      return ruleSet.url;
    }
    throw new Error("unreachable");
  }
  static processLocalId(id) {
    const index = id.indexOf(".");
    return index === -1 ? id : id.slice(index + 1);
  }
};
function pageURL() {
  return SDK16.TargetManager.TargetManager.instance().scopeTarget()?.inspectedURL() ?? Platform7.DevToolsPath.EmptyUrlString;
}
function toPreloadingWarnings(event) {
  return {
    disabledByPreference: event.disabledByPreference,
    disabledByDataSaver: event.disabledByDataSaver,
    disabledByBatterySaver: event.disabledByBatterySaver,
    disabledByHoldbackPrefetchSpeculationRules: event.disabledByHoldbackPrefetchSpeculationRules,
    disabledByHoldbackPrerenderSpeculationRules: event.disabledByHoldbackPrerenderSpeculationRules
  };
}
var RULE_SET_DEFAULT_VIEW = (input, _output, target) => {
  render14(
    html13`
        <style>${emptyWidget_css_default}</style>
        <style>${preloadingView_css_default}</style>
        ${widget8(PreloadingComponents.PreloadingDisabledInfobar.PreloadingDisabledInfobar, input.warnings)}
        <div class="empty-state">
          <span class="empty-state-header">${i18nString17(UIStrings17.noRulesDetected)}</span>
          <div class="empty-state-description">
            <span>${i18nString17(UIStrings17.rulesDescription)}</span>
            <devtools-link
              class="devtools-link"
              href=${SPECULATION_EXPLANATION_URL}
              jslogcontext="learn-more"
            >${i18nString17(UIStrings17.learnMore)}</devtools-link>
          </div>
        </div>
        <devtools-split-view sidebar-position="second" show=${input.ruleSet === null ? "main" : "both"}>
          <div slot="main">
            ${widget8(PreloadingComponents.RuleSetGrid.RuleSetGrid, {
      data: { rows: input.rows, pageURL: input.pageURL },
      onSelect: input.onRuleSetSelected
    })}
          </div>
          <div slot="sidebar" jslog=${VisualLogging13.section("rule-set-details")}>
            ${widget8(PreloadingComponents.RuleSetDetailsView.RuleSetDetailsView, {
      ruleSet: input.ruleSet,
      shouldPrettyPrint: input.shouldPrettyPrint
    })}
          </div>
        </devtools-split-view>
        <div class="pretty-print-button">
          <devtools-button
            .iconName=${"brackets"}
            .toggledIconName=${"brackets"}
            .toggled=${input.shouldPrettyPrint}
            .toggleType=${Buttons7.Button.ToggleType.PRIMARY}
            .title=${i18nString17(UIStrings17.prettyPrint)}
            .variant=${Buttons7.Button.Variant.ICON_TOGGLE}
            .size=${Buttons7.Button.Size.REGULAR}
            .jslogContext=${"preloading-status-panel-pretty-print"}
            @click=${input.onPrettyPrintToggle}>
          </devtools-button>
        </div>
      `,
    target,
    { container: { classes: input.rows.length === 0 ? ["empty"] : [] } }
  );
};
var PreloadingRuleSetView = class extends UI19.Widget.VBox {
  #model;
  #focusedRuleSetId = null;
  #view;
  #warnings;
  #shouldPrettyPrint = Common14.Settings.Settings.instance().resolve(SettingsUI.SourcesSettings.autoPrettyPrintMinifiedSettingDescriptor).get();
  #onRuleSetSelected = (id) => {
    this.#focusedRuleSetId = id;
    this.requestUpdate();
  };
  #onPrettyPrintToggle = () => {
    this.#shouldPrettyPrint = !this.#shouldPrettyPrint;
    this.requestUpdate();
  };
  #onWarningsUpdated = (event) => {
    this.#warnings = toPreloadingWarnings(event.data);
    this.requestUpdate();
  };
  constructor(model, view = RULE_SET_DEFAULT_VIEW) {
    super({ useShadowDom: true });
    this.#view = view;
    this.#model = model;
    SDK16.TargetManager.TargetManager.instance().addScopeChangeListener(this.onScopeChange.bind(this));
  }
  wasShown() {
    super.wasShown();
    SDK16.TargetManager.TargetManager.instance().addModelListener(
      SDK16.PreloadingModel.PreloadingModel,
      SDK16.PreloadingModel.Events.MODEL_UPDATED,
      this.requestUpdate,
      this,
      { scoped: true }
    );
    SDK16.TargetManager.TargetManager.instance().addModelListener(
      SDK16.PreloadingModel.PreloadingModel,
      SDK16.PreloadingModel.Events.WARNINGS_UPDATED,
      this.#onWarningsUpdated,
      this,
      { scoped: true }
    );
    this.requestUpdate();
  }
  willHide() {
    super.willHide();
    SDK16.TargetManager.TargetManager.instance().removeModelListener(
      SDK16.PreloadingModel.PreloadingModel,
      SDK16.PreloadingModel.Events.MODEL_UPDATED,
      this.requestUpdate,
      this
    );
    SDK16.TargetManager.TargetManager.instance().removeModelListener(
      SDK16.PreloadingModel.PreloadingModel,
      SDK16.PreloadingModel.Events.WARNINGS_UPDATED,
      this.#onWarningsUpdated,
      this
    );
  }
  onScopeChange() {
    const model = SDK16.TargetManager.TargetManager.instance().scopeTarget()?.model(SDK16.PreloadingModel.PreloadingModel);
    assertNotNullOrUndefined2(model);
    this.#model = model;
    this.requestUpdate();
  }
  revealRuleSet(revealInfo) {
    this.#focusedRuleSetId = revealInfo.ruleSetId;
    this.requestUpdate();
  }
  #getRuleSet() {
    const id = this.#focusedRuleSetId;
    return id === null ? null : this.#model.getRuleSetById(id);
  }
  performUpdate() {
    const countsByRuleSetId = this.#model.getPreloadCountsByRuleSetId();
    const rows = this.#model.getAllRuleSets().map(({ id, value }) => {
      const countsByStatus = countsByRuleSetId.get(id) || /* @__PURE__ */ new Map();
      return {
        ruleSet: value,
        preloadsStatusSummary: PreloadingUIUtils.preloadsStatusSummary(countsByStatus)
      };
    });
    const input = {
      warnings: this.#warnings,
      rows,
      pageURL: pageURL(),
      ruleSet: this.#getRuleSet(),
      shouldPrettyPrint: this.#shouldPrettyPrint,
      onRuleSetSelected: this.#onRuleSetSelected,
      onPrettyPrintToggle: this.#onPrettyPrintToggle
    };
    this.#view(
      input,
      /* output= */
      void 0,
      this.contentElement
    );
  }
};
function applyFilterText(filterText, rows) {
  const trimmedFilter = filterText.trim();
  if (trimmedFilter === "") {
    return rows;
  }
  const FILTER_KEYS2 = ["url", "action", "status"];
  const parser = new TextUtils3.TextUtils.FilterParser([...FILTER_KEYS2]);
  const query = parser.parse(filterText.toLowerCase());
  const lastTerm = query.at(-1);
  if (!lastTerm) {
    return rows;
  }
  const isKeyWithNoValue = (lastTerm.key === void 0 || lastTerm.key === null) && FILTER_KEYS2.some((key) => lastTerm.text === `${key}:`);
  if (isKeyWithNoValue) {
    query.pop();
  }
  if (query.length === 0) {
    return rows;
  }
  return rows.filter((row) => {
    const attempt = row.pipeline.getOriginallyTriggered();
    const url = attempt.key.url.toLowerCase();
    const action8 = PreloadingComponents.PreloadingString.capitalizedAction(
      attempt.action
    ).toLowerCase();
    const status = PreloadingUIUtils.status(attempt.status).toLowerCase();
    return query.every((term) => {
      if (term.text === void 0 || term.text === null || term.text === "") {
        return true;
      }
      const searchText = term.text.toLowerCase();
      const key = term.key;
      switch (key) {
        case "url":
          return url.includes(searchText);
        case "action":
          return action8.includes(searchText);
        case "status": {
          const statusValues = searchText.split(",");
          return statusValues.some((v) => status.includes(v));
        }
        case void 0:
          return url.includes(searchText) || action8.includes(searchText) || status.includes(searchText);
        default:
          return false;
      }
    });
  });
}
var ATTEMPT_DEFAULT_VIEW = (input, output, target) => {
  render14(
    html13`
        <style>${emptyWidget_css_default}</style>
        <style>${preloadingView_css_default}</style>
        ${widget8(PreloadingComponents.PreloadingDisabledInfobar.PreloadingDisabledInfobar, input.warnings)}
        <devtools-toolbar class="preloading-toolbar" jslog=${VisualLogging13.toolbar()}>
          ${input.ruleSetSelectorToolbarItem.element}
          <devtools-toolbar-input
            type="filter"
            .value=${live2(input.filterText)}
            @change=${(e) => input.onFilterChanged(e.detail)}>
          </devtools-toolbar-input>
          <div class="toolbar-divider"></div>
          <devtools-button
            title=${i18nString17(UIStrings17.clearSpeculativeLoads)}
            aria-label=${i18nString17(UIStrings17.clearSpeculativeLoads)}
            .iconName=${"clear"}
            .variant=${Buttons7.Button.Variant.TOOLBAR}
            .jslogContext=${"clear-speculative-loads"}
            @click=${input.onClear}>
          </devtools-button>
        </devtools-toolbar>
        <div class="empty-state">
          <span class="empty-state-header">${i18nString17(UIStrings17.noPrefetchAttempts)}</span>
          <div class="empty-state-description">
            <span>${i18nString17(UIStrings17.prefetchDescription)}</span>
            <devtools-link
              class="devtools-link"
              href=${SPECULATION_EXPLANATION_URL}
              jslogcontext="learn-more"
            >${i18nString17(UIStrings17.learnMore)}</devtools-link>
          </div>
        </div>
        <devtools-split-view sidebar-position="second" ${widgetRef(
      UI19.SplitWidget.SplitWidget,
      (w) => {
        output.doSplitWidgetLayout = () => w.doLayout();
      }
    )}>
          <div slot="main" class="overflow-auto">
            ${widget8(PreloadingComponents.PreloadingGrid.PreloadingGrid, {
      rows: input.rows,
      pageURL: input.pageURL,
      onSelect: input.onAttemptSelected
    })}
          </div>
          <div slot="sidebar" class="overflow-auto">
            ${widget8(PreloadingComponents.PreloadingDetailsReportView.PreloadingDetailsReportView, {
      data: input.details
    })}
          </div>
        </devtools-split-view>
      `,
    target,
    {
      container: {
        classes: input.isEmpty ? ["empty"] : [],
        attributes: { jslog: `${VisualLogging13.pane("preloading-speculations")}` }
      }
    }
  );
};
var PreloadingAttemptView = class extends UI19.Widget.VBox {
  #model;
  // Note that we use id of (representative) preloading attempt while we show pipelines in grid.
  // This is because `NOT_TRIGGERED` preloading attempts don't have pipeline id and we can use it.
  #focusedPreloadingAttemptId = null;
  #view;
  #viewOutput = {};
  #ruleSetSelector;
  #warnings;
  #filterText = "";
  #onFilterChanged = (filterText) => {
    this.#filterText = filterText;
    this.requestUpdate();
  };
  #onClear = () => {
    const model = SDK16.TargetManager.TargetManager.instance().scopeTarget()?.model(SDK16.PreloadingModel.PreloadingModel);
    if (!model) {
      return;
    }
    model.reset();
    this.#filterText = "";
    this.#ruleSetSelector.select(null);
    this.requestUpdate();
  };
  #onAttemptSelected = ({ rowId }) => {
    this.#focusedPreloadingAttemptId = rowId;
    this.requestUpdate();
  };
  #onWarningsUpdated = (event) => {
    this.#warnings = toPreloadingWarnings(event.data);
    this.requestUpdate();
  };
  constructor(model, view = ATTEMPT_DEFAULT_VIEW) {
    super({
      useShadowDom: true
    });
    this.#view = view;
    this.#model = model;
    SDK16.TargetManager.TargetManager.instance().addScopeChangeListener(this.onScopeChange.bind(this));
    this.#ruleSetSelector = new PreloadingRuleSetSelector(() => this.requestUpdate());
  }
  wasShown() {
    super.wasShown();
    SDK16.TargetManager.TargetManager.instance().addModelListener(
      SDK16.PreloadingModel.PreloadingModel,
      SDK16.PreloadingModel.Events.MODEL_UPDATED,
      this.requestUpdate,
      this,
      { scoped: true }
    );
    SDK16.TargetManager.TargetManager.instance().addModelListener(
      SDK16.PreloadingModel.PreloadingModel,
      SDK16.PreloadingModel.Events.WARNINGS_UPDATED,
      this.#onWarningsUpdated,
      this,
      { scoped: true }
    );
    this.requestUpdate();
  }
  willHide() {
    super.willHide();
    SDK16.TargetManager.TargetManager.instance().removeModelListener(
      SDK16.PreloadingModel.PreloadingModel,
      SDK16.PreloadingModel.Events.MODEL_UPDATED,
      this.requestUpdate,
      this
    );
    SDK16.TargetManager.TargetManager.instance().removeModelListener(
      SDK16.PreloadingModel.PreloadingModel,
      SDK16.PreloadingModel.Events.WARNINGS_UPDATED,
      this.#onWarningsUpdated,
      this
    );
  }
  onScopeChange() {
    const model = SDK16.TargetManager.TargetManager.instance().scopeTarget()?.model(SDK16.PreloadingModel.PreloadingModel);
    assertNotNullOrUndefined2(model);
    this.#model = model;
    this.requestUpdate();
  }
  setFilter(filter) {
    let id = filter.ruleSetId;
    if (id !== null && this.#model.getRuleSetById(id) === void 0) {
      id = null;
    }
    this.#ruleSetSelector.select(id);
    this.#filterText = "";
    this.requestUpdate();
  }
  #getPreloadingDetailsData() {
    const id = this.#focusedPreloadingAttemptId;
    const preloadingAttempt = id === null ? null : this.#model.getPreloadingAttemptById(id);
    if (preloadingAttempt === null) {
      return null;
    }
    const pipeline = this.#model.getPipeline(preloadingAttempt);
    const ruleSets = preloadingAttempt.ruleSetIds.map((id2) => this.#model.getRuleSetById(id2)).filter((x) => x !== null);
    return {
      pipeline,
      ruleSets,
      pageURL: pageURL()
    };
  }
  performUpdate() {
    const filteringRuleSetId = this.#ruleSetSelector.getSelected();
    const rows = this.#model.getRepresentativePreloadingAttempts(filteringRuleSetId).map(({ id, value }) => {
      const attempt = value;
      const pipeline = this.#model.getPipeline(attempt);
      const ruleSets = attempt.ruleSetIds.flatMap((id2) => {
        const ruleSet = this.#model.getRuleSetById(id2);
        return ruleSet === null ? [] : [ruleSet];
      });
      const statusCode = PreloadingHelper.PreloadingForward.preloadStatusCode(attempt);
      return {
        id,
        pipeline,
        ruleSets,
        statusCode
      };
    });
    const isEmpty = rows.length === 0;
    const input = {
      warnings: this.#warnings,
      rows: applyFilterText(this.#filterText, rows),
      isEmpty,
      pageURL: pageURL(),
      details: this.#getPreloadingDetailsData(),
      ruleSetSelectorToolbarItem: this.#ruleSetSelector.item(),
      filterText: this.#filterText,
      onFilterChanged: this.#onFilterChanged,
      onClear: this.#onClear,
      onAttemptSelected: this.#onAttemptSelected
    };
    this.#view(input, this.#viewOutput, this.contentElement);
    if (!isEmpty) {
      this.#viewOutput.doSplitWidgetLayout?.();
    }
  }
  getRuleSetSelectorToolbarItemForTest() {
    return this.#ruleSetSelector.item();
  }
  selectRuleSetOnFilterForTest(id) {
    this.#ruleSetSelector.select(id);
  }
};
var SUMMARY_DEFAULT_VIEW = (input, _output, target) => {
  render14(
    html13`
        ${widget8(PreloadingComponents.PreloadingDisabledInfobar.PreloadingDisabledInfobar, input.warnings)}
        ${widget8(PreloadingComponents.UsedPreloadingView.UsedPreloadingView, { data: input.usedPreloading })}
      `,
    target,
    { container: { attributes: { jslog: `${VisualLogging13.pane("speculative-loads")}` } } }
  );
};
var PreloadingSummaryView = class extends UI19.Widget.VBox {
  #model;
  #view;
  #warnings;
  #onWarningsUpdated = (event) => {
    this.#warnings = toPreloadingWarnings(event.data);
    this.requestUpdate();
  };
  constructor(model, view = SUMMARY_DEFAULT_VIEW) {
    super({
      useShadowDom: true
    });
    this.#view = view;
    this.#model = model;
    SDK16.TargetManager.TargetManager.instance().addScopeChangeListener(this.onScopeChange.bind(this));
  }
  wasShown() {
    super.wasShown();
    SDK16.TargetManager.TargetManager.instance().addModelListener(
      SDK16.PreloadingModel.PreloadingModel,
      SDK16.PreloadingModel.Events.MODEL_UPDATED,
      this.requestUpdate,
      this,
      { scoped: true }
    );
    SDK16.TargetManager.TargetManager.instance().addModelListener(
      SDK16.PreloadingModel.PreloadingModel,
      SDK16.PreloadingModel.Events.WARNINGS_UPDATED,
      this.#onWarningsUpdated,
      this,
      { scoped: true }
    );
    this.requestUpdate();
  }
  willHide() {
    super.willHide();
    SDK16.TargetManager.TargetManager.instance().removeModelListener(
      SDK16.PreloadingModel.PreloadingModel,
      SDK16.PreloadingModel.Events.MODEL_UPDATED,
      this.requestUpdate,
      this
    );
    SDK16.TargetManager.TargetManager.instance().removeModelListener(
      SDK16.PreloadingModel.PreloadingModel,
      SDK16.PreloadingModel.Events.WARNINGS_UPDATED,
      this.#onWarningsUpdated,
      this
    );
  }
  onScopeChange() {
    const model = SDK16.TargetManager.TargetManager.instance().scopeTarget()?.model(SDK16.PreloadingModel.PreloadingModel);
    assertNotNullOrUndefined2(model);
    this.#model = model;
    this.requestUpdate();
  }
  performUpdate() {
    const input = {
      warnings: this.#warnings,
      usedPreloading: {
        pageURL: pageURL(),
        previousAttempts: this.#model.getRepresentativePreloadingAttemptsOfPreviousPage().map(({ value }) => value),
        currentAttempts: this.#model.getRepresentativePreloadingAttempts(null).map(({ value }) => value)
      }
    };
    this.#view(
      input,
      /* output= */
      void 0,
      this.contentElement
    );
  }
};
var PreloadingRuleSetSelector = class {
  #model;
  #onSelectionChanged = () => {
  };
  #toolbarItem;
  #listModel;
  #dropDown;
  constructor(onSelectionChanged) {
    const model = SDK16.TargetManager.TargetManager.instance().scopeTarget()?.model(SDK16.PreloadingModel.PreloadingModel);
    assertNotNullOrUndefined2(model);
    this.#model = model;
    SDK16.TargetManager.TargetManager.instance().addScopeChangeListener(this.#onScopeChange.bind(this));
    SDK16.TargetManager.TargetManager.instance().addModelListener(
      SDK16.PreloadingModel.PreloadingModel,
      SDK16.PreloadingModel.Events.MODEL_UPDATED,
      this.#onModelUpdated,
      this,
      { scoped: true }
    );
    this.#listModel = new UI19.ListModel.ListModel();
    this.#dropDown = new UI19.SoftDropDown.SoftDropDown(this.#listModel, this);
    this.#dropDown.setRowHeight(36);
    this.#dropDown.setPlaceholderText(i18nString17(UIStrings17.filterAllPreloads));
    this.#toolbarItem = new UI19.Toolbar.ToolbarItem(this.#dropDown.element);
    this.#toolbarItem.setTitle(i18nString17(UIStrings17.filterFilterByRuleSet));
    this.#toolbarItem.element.classList.add("toolbar-has-dropdown");
    this.#toolbarItem.element.setAttribute(
      "jslog",
      `${VisualLogging13.action("filter-by-rule-set").track({ click: true })}`
    );
    this.#onModelUpdated();
    this.#onSelectionChanged = onSelectionChanged;
  }
  #onScopeChange() {
    const model = SDK16.TargetManager.TargetManager.instance().scopeTarget()?.model(SDK16.PreloadingModel.PreloadingModel);
    assertNotNullOrUndefined2(model);
    this.#model = model;
    this.#onModelUpdated();
  }
  #onModelUpdated() {
    const ids = this.#model.getAllRuleSets().map(({ id }) => id);
    const items = [AllRuleSetRootId, ...ids];
    const selected = this.#dropDown.getSelectedItem();
    const newSelected = selected === null || !items.includes(selected) ? AllRuleSetRootId : selected;
    this.#listModel.replaceAll(items);
    this.#dropDown.selectItem(newSelected);
    this.#updateWidth(items);
  }
  // Updates the width for the DropDown element.
  #updateWidth(items) {
    const DEFAULT_WIDTH = 315;
    const urlLengths = items.map((x) => this.titleFor(x).length);
    const maxLength = Math.max(...urlLengths);
    const width = Math.min(maxLength * 6 + 16, DEFAULT_WIDTH);
    this.#dropDown.setWidth(width);
  }
  // AllRuleSetRootId is used within the selector to indicate the root item. When interacting with PreloadingModel,
  // it should be translated to null.
  #translateItemIdToRuleSetId(id) {
    if (id === AllRuleSetRootId) {
      return null;
    }
    return id;
  }
  getSelected() {
    const selectItem = this.#dropDown.getSelectedItem();
    if (selectItem === null) {
      return null;
    }
    return this.#translateItemIdToRuleSetId(selectItem);
  }
  select(id) {
    this.#dropDown.selectItem(id);
  }
  // Method for UI.Toolbar.Provider
  item() {
    return this.#toolbarItem;
  }
  // Method for UI.SoftDropDown.Delegate<Protocol.Preload.RuleSetId|typeof AllRuleSetRootId>
  titleFor(id) {
    const convertedId = this.#translateItemIdToRuleSetId(id);
    if (convertedId === null) {
      return i18nString17(UIStrings17.filterAllPreloads);
    }
    const ruleSet = this.#model.getRuleSetById(convertedId);
    if (ruleSet === null) {
      return i18n33.i18n.lockedString("Internal error");
    }
    return PreloadingComponents.PreloadingString.ruleSetTagOrLocationShort(
      ruleSet,
      pageURL()
    );
  }
  subtitleFor(id) {
    const convertedId = this.#translateItemIdToRuleSetId(id);
    const countsByStatus = this.#model.getPreloadCountsByRuleSetId().get(convertedId) || /* @__PURE__ */ new Map();
    return PreloadingUIUtils.preloadsStatusSummary(countsByStatus) || `(${i18nString17(UIStrings17.noRuleSets)})`;
  }
  // Method for UI.SoftDropDown.Delegate<Protocol.Preload.RuleSetId|typeof AllRuleSetRootId>
  createElementForItem(id) {
    const selectorElement = new PreloadingRuleSetSelectorElement(this.titleFor(id), this.subtitleFor(id));
    return selectorElement.contentElement;
  }
  // Method for UI.SoftDropDown.Delegate<Protocol.Preload.RuleSetId|typeof AllRuleSetRootId>
  isItemSelectable(_id) {
    return true;
  }
  // Method for UI.SoftDropDown.Delegate<Protocol.Preload.RuleSetId|typeof AllRuleSetRootId>
  itemSelected(_id) {
    this.#onSelectionChanged();
  }
  // Method for UI.SoftDropDown.Delegate<Protocol.Preload.RuleSetId|typeof AllRuleSetRootId>
  highlightedItemChanged(_from, _to, _fromElement, _toElement) {
  }
};
var RULE_SET_SELECTOR_ELEMENT_DEFAULT_VIEW = (input, _output, target) => {
  render14(
    html13`
        <style>${preloadingViewDropDown_css_default}</style>
        <div class="title">${Platform7.StringUtilities.trimEndWithMaxLength(input.title, 100)}</div>
        <div class="subtitle">${input.subtitle}</div>
      `,
    target
  );
};
var PreloadingRuleSetSelectorElement = class extends UI19.Widget.Widget {
  #title;
  #subtitle;
  #view;
  constructor(title, subtitle, view = RULE_SET_SELECTOR_ELEMENT_DEFAULT_VIEW) {
    super({ useShadowDom: true });
    this.markAsExternallyManaged();
    this.#title = title;
    this.#subtitle = subtitle;
    this.#view = view;
    this.requestUpdate();
  }
  performUpdate() {
    this.#view(
      { title: this.#title, subtitle: this.#subtitle },
      /* output= */
      void 0,
      this.contentElement
    );
  }
};

// ../../front_end/panels/application/PreloadingTreeElement.ts
var UIStrings18 = {
  /**
   * @description Label for the speculative loads tree item in the sidebar of the Application panel.
   */
  speculativeLoads: "Speculative loads",
  /**
   * @description Label for the rules child tree item under speculative loads in the sidebar of the Application panel.
   */
  rules: "Rules",
  /**
   * @description Label for the speculations child tree item under speculative loads in the sidebar of the Application panel.
   */
  speculations: "Speculations"
};
var str_18 = i18n35.i18n.registerUIStrings("panels/application/PreloadingTreeElement.ts", UIStrings18);
var i18nString18 = i18n35.i18n.getLocalizedString.bind(void 0, str_18);
var PreloadingTreeElementBase = class extends ApplicationPanelTreeElement {
  #model;
  #viewConstructor;
  view;
  #path;
  #selected;
  constructor(panel, viewConstructor, path, title) {
    super(panel, title, false, "speculative-loads");
    this.#viewConstructor = viewConstructor;
    this.#path = path;
    const icon = createIcon4("speculative-loads");
    this.setLeadingIcons([icon]);
    this.#selected = false;
  }
  get itemURL() {
    return this.#path;
  }
  initialize(model) {
    this.#model = model;
    if (this.#selected && !this.view) {
      this.onselect(false);
    }
  }
  onselect(selectedByUser) {
    super.onselect(selectedByUser);
    this.#selected = true;
    if (!this.#model) {
      return false;
    }
    if (!this.view) {
      this.view = new this.#viewConstructor(this.#model);
    }
    this.showView(this.view);
    return false;
  }
};
var PreloadingSummaryTreeElement = class extends ExpandableApplicationPanelTreeElement {
  #model;
  #view;
  #selected;
  #ruleSet = null;
  #attempt = null;
  constructor(panel) {
    super(panel, i18nString18(UIStrings18.speculativeLoads), "", "", "preloading");
    const icon = createIcon4("speculative-loads");
    this.setLeadingIcons([icon]);
    this.#selected = false;
  }
  // Note that
  //
  // - TreeElement.ensureSelection assumes TreeElement.treeOutline initialized.
  // - TreeElement.treeOutline is propagated in TreeElement.appendChild.
  //
  // So, `this.constructChildren` should be called just after `parent.appendChild(this)`
  // to enrich children with TreeElement.selectionElementInternal correctly.
  constructChildren(panel) {
    this.#ruleSet = new PreloadingRuleSetTreeElement(panel);
    this.#attempt = new PreloadingAttemptTreeElement(panel);
    this.appendChild(this.#ruleSet);
    this.appendChild(this.#attempt);
  }
  initialize(model) {
    if (this.#ruleSet === null || this.#attempt === null) {
      throw new Error("unreachable");
    }
    this.#model = model;
    this.#ruleSet.initialize(model);
    this.#attempt.initialize(model);
    if (this.#attempt.selected) {
      const filter = new PreloadingHelper2.PreloadingForward.AttemptViewWithFilter(null);
      this.expandAndRevealAttempts(filter);
    } else if (this.#ruleSet.selected) {
      const filter = new PreloadingHelper2.PreloadingForward.RuleSetView(null);
      this.expandAndRevealRuleSet(filter);
    } else if (this.#selected && !this.#view) {
      this.onselect(false);
    }
  }
  onselect(selectedByUser) {
    super.onselect(selectedByUser);
    this.#selected = true;
    if (!this.#model) {
      return false;
    }
    if (!this.#view) {
      this.#view = new PreloadingSummaryView(this.#model);
    }
    this.showView(this.#view);
    return false;
  }
  expandAndRevealRuleSet(revealInfo) {
    if (this.#ruleSet === null) {
      throw new Error("unreachable");
    }
    this.expand();
    this.#ruleSet.revealRuleSet(revealInfo);
  }
  expandAndRevealAttempts(filter) {
    if (this.#attempt === null) {
      throw new Error("unreachable");
    }
    this.expand();
    this.#attempt.revealAttempts(filter);
  }
};
var PreloadingRuleSetTreeElement = class extends PreloadingTreeElementBase {
  constructor(panel) {
    super(
      panel,
      PreloadingRuleSetView,
      "preloading://rule-set",
      i18nString18(UIStrings18.rules)
    );
  }
  revealRuleSet(revealInfo) {
    this.select();
    if (this.view === void 0) {
      return;
    }
    this.view?.revealRuleSet(revealInfo);
  }
};
var PreloadingAttemptTreeElement = class extends PreloadingTreeElementBase {
  constructor(panel) {
    super(
      panel,
      PreloadingAttemptView,
      "preloading://attempt",
      i18nString18(UIStrings18.speculations)
    );
  }
  revealAttempts(filter) {
    this.select();
    this.view?.setFilter(filter);
  }
};

// ../../front_end/panels/application/PrivateVerificationTokensView.ts
var PrivateVerificationTokensView_exports = {};
__export(PrivateVerificationTokensView_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW9,
  PrivateVerificationTokensView: () => PrivateVerificationTokensView
});
import "../../ui/kit/kit.js";
import "../../ui/legacy/components/data_grid/data_grid.js";
import * as Common15 from "../../core/common/common.js";
import * as i18n37 from "../../core/i18n/i18n.js";
import * as Platform8 from "../../core/platform/platform.js";
import * as SDK17 from "../../core/sdk/sdk.js";
import * as TextUtils5 from "../../core/text_utils/text_utils.js";
import * as Buttons8 from "../../ui/components/buttons/buttons.js";
import * as UI20 from "../../ui/legacy/legacy.js";
import { Directives as Directives7, html as html14, render as render15 } from "../../ui/lit/lit.js";
import * as VisualLogging14 from "../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/application/privateVerificationTokensView.css.js
var privateVerificationTokensView_css_default = `/*
 * Copyright 2026 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

:host {
  height: 100%;
  width: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.pvt-view {
  display: flex;
  flex-direction: column;
  flex: auto;
  overflow: hidden;
}

.pvt-toolbar {
  border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
  background-color: var(--sys-color-cdt-base-container);
  flex: none;
}

.pvt-toolbar devtools-toolbar-input {
  flex-grow: 0.4;
}

.table-container {
  display: flex;
  flex-direction: column;
  flex: auto;
  overflow: auto;
}

devtools-data-grid {
  width: 100%;
  border: none;
}

/*# sourceURL=${import.meta.resolve("./privateVerificationTokensView.css")} */`;

// ../../front_end/panels/application/PrivateVerificationTokensView.ts
var { repeat: repeat3 } = Directives7;
var FILTER_KEYS = [
  "issuer",
  "is-issuer",
  "is-redeemer",
  "id",
  "key-id",
  "expiration",
  "creation-time",
  "version",
  "token"
];
var filterParser = new TextUtils5.TextUtils.FilterParser(FILTER_KEYS);
var UIStrings19 = {
  /**
   * @description Text for the issuer of an item.
   */
  issuer: "Issuer",
  /**
   * @description Column header indicating whether the current origin is the issuer of the token.
   */
  isIssuer: "Is issuer",
  /**
   * @description Column header indicating whether the current origin is authorized to redeem the token.
   */
  isRedeemer: "Is redeemer",
  /**
   * @description Empty state message when no private verification tokens match the current origin.
   */
  noPrivateVerificationTokens: "No private verification tokens for this origin",
  /**
   * @description Text to clear everything.
   */
  clearAll: "Clear all",
  /**
   * @description Tooltip text that appears when hovering over the delete button in the toolbar.
   */
  deleteSelected: "Delete selected",
  /**
   * @description Column header for Token ID.
   */
  tokenId: "Token ID",
  /**
   * @description Column header for Public Key ID.
   */
  keyId: "Key ID",
  /**
   * @description Column header for token expiration date.
   */
  expiration: "Expiration",
  /**
   * @description Column header for token creation time.
   */
  creationTime: "Created",
  /**
   * @description Column header for token protocol version.
   */
  version: "Version",
  /**
   * @description Column header for base64 encoded token payload.
   */
  tokenPayload: "Token (Base64)"
};
var str_19 = i18n37.i18n.registerUIStrings("panels/application/PrivateVerificationTokensView.ts", UIStrings19);
var i18nString19 = i18n37.i18n.getLocalizedString.bind(void 0, str_19);
function renderView(input) {
  const hasTokens = input.tokens.length > 0;
  return html14`
    <div class="pvt-view" jslog=${VisualLogging14.pane("private-verification-tokens")}>
      <devtools-toolbar class="pvt-toolbar" jslog=${VisualLogging14.toolbar()}>
        <devtools-toolbar-input type="filter"
                                list="filter-suggestions"
                                @change=${(e) => input.onFilterChanged(e.detail)}>
          <datalist id="filter-suggestions">
            ${FILTER_KEYS.map((key) => html14`
              <option value=${key + ":"}></option>
              <option value=${"-" + key + ":"}></option>
            `)}
          </datalist>
        </devtools-toolbar-input>
        <div role="separator" class="toolbar-divider"></div>
        <devtools-button class="clear-all-button"
                         .disabled=${!hasTokens}
                         .iconName=${"clear"}
                         .jslogContext=${"clear-all"}
                         .title=${i18nString19(UIStrings19.clearAll)}
                         .variant=${Buttons8.Button.Variant.TOOLBAR}
                         @click=${input.onDeleteAll}></devtools-button>
        <devtools-button class="delete-selected-button"
                         .disabled=${!input.selectedTokenId}
                         .iconName=${"bin"}
                         .jslogContext=${"delete-selected"}
                         .title=${i18nString19(UIStrings19.deleteSelected)}
                         .variant=${Buttons8.Button.Variant.TOOLBAR}
                         @click=${() => input.selectedTokenId && input.onDeleteToken(input.selectedTokenId)}>
        </devtools-button>
      </devtools-toolbar>
      <div class="table-container">
        ${hasTokens ? html14`
          <devtools-data-grid striped inline deletable
                              .filters=${input.filters}
                              @deselect=${input.onDeselect}>
            <table>
              <tr>
                <th id="issuer" weight="6" sortable>${i18nString19(UIStrings19.issuer)}</th>
                <th id="is-issuer" type="boolean" align="center" weight="3" sortable>${i18nString19(UIStrings19.isIssuer)}</th>
                <th id="is-redeemer" type="boolean" align="center" weight="3" sortable>${i18nString19(UIStrings19.isRedeemer)}</th>
                <th id="id" weight="3" sortable>${i18nString19(UIStrings19.tokenId)}</th>
                <th id="key-id" weight="2" sortable>${i18nString19(UIStrings19.keyId)}</th>
                <th id="expiration" weight="5" sortable>${i18nString19(UIStrings19.expiration)}</th>
                <th id="creation-time" weight="5" sortable>${i18nString19(UIStrings19.creationTime)}</th>
                <th id="version" weight="2" sortable>${i18nString19(UIStrings19.version)}</th>
                <th id="token" weight="2">${i18nString19(UIStrings19.tokenPayload)}</th>
              </tr>
              ${repeat3(input.tokens, (token) => token.id, (token) => html14`
                <tr ?selected=${input.selectedTokenId === token.id}
                    @select=${() => input.onSelect(token.id)}
                    @delete=${() => input.onDeleteToken(token.id)}>
                  <td>${token.issuerOrigin}</td>
                  <td>${token.isIssuer}</td>
                  <td>${token.isRedeemer}</td>
                  <td>${token.id}</td>
                  <td>${token.keyId}</td>
                  <td>${token.expiration}</td>
                  <td>${token.creationTime}</td>
                  <td>${token.version}</td>
                  <td class="monospace" title=${token.token}>${token.token}</td>
                </tr>
              `)}
            </table>
          </devtools-data-grid>
        ` : html14`
          ${UI20.Widget.widget(UI20.EmptyWidget.EmptyWidget, { header: i18nString19(UIStrings19.noPrivateVerificationTokens) })}
        `}
      </div>
    </div>
  `;
}
var DEFAULT_VIEW9 = (input, _output, target) => {
  render15(html14`
    <style>${privateVerificationTokensView_css_default}</style>
    <style>${UI20.inspectorCommonStyles}</style>
    ${renderView(input)}
  `, target);
};
var PrivateVerificationTokensView = class extends UI20.Widget.VBox {
  #model = null;
  #tokens = [];
  #fetchGeneration = 0;
  #selectedTokenId = null;
  #filters = [];
  #view;
  constructor(element, view = DEFAULT_VIEW9) {
    super(element, { useShadowDom: true });
    this.#view = view;
  }
  wasShown() {
    super.wasShown();
    const targetManager = SDK17.TargetManager.TargetManager.instance();
    targetManager.observeModels(
      SDK17.PrivateVerificationTokensModel.PrivateVerificationTokensModel,
      this,
      { scoped: true }
    );
    targetManager.addEventListener(SDK17.TargetManager.Events.INSPECTED_URL_CHANGED, this.#onTokensChanged, this);
    targetManager.addModelListener(
      SDK17.SecurityOriginManager.SecurityOriginManager,
      SDK17.SecurityOriginManager.Events.MainSecurityOriginChanged,
      this.#onTokensChanged,
      this,
      { scoped: true }
    );
    if (!this.#model) {
      this.#onTokensChanged();
    }
  }
  willHide() {
    super.willHide();
    const targetManager = SDK17.TargetManager.TargetManager.instance();
    targetManager.unobserveModels(SDK17.PrivateVerificationTokensModel.PrivateVerificationTokensModel, this);
    targetManager.removeEventListener(SDK17.TargetManager.Events.INSPECTED_URL_CHANGED, this.#onTokensChanged, this);
    targetManager.removeModelListener(
      SDK17.SecurityOriginManager.SecurityOriginManager,
      SDK17.SecurityOriginManager.Events.MainSecurityOriginChanged,
      this.#onTokensChanged,
      this
    );
    if (this.#model) {
      this.modelRemoved(this.#model);
    }
  }
  modelAdded(model) {
    if (model.target() !== SDK17.TargetManager.TargetManager.instance().primaryPageTarget() || model === this.#model) {
      return;
    }
    if (this.#model) {
      this.modelRemoved(this.#model);
    }
    this.#model = model;
    model.setTracking(true);
    model.addEventListener(SDK17.PrivateVerificationTokensModel.Events.TOKENS_UPDATED, this.#onTokensChanged, this);
    this.#onTokensChanged();
  }
  modelRemoved(model) {
    if (model !== this.#model) {
      return;
    }
    model.setTracking(false);
    model.removeEventListener(SDK17.PrivateVerificationTokensModel.Events.TOKENS_UPDATED, this.#onTokensChanged, this);
    this.#model = null;
    this.#onTokensChanged();
  }
  #onTokensChanged() {
    void this.#refreshTokens();
  }
  /**
   * Fetches tokens from the backend and caches them, so that local view state
   * changes (filtering, selection) re-render without additional CDP round-trips.
   * Responses from superseded fetches are discarded.
   */
  async #refreshTokens() {
    const generation = ++this.#fetchGeneration;
    const tokens = await this.#fetchTokens();
    if (generation !== this.#fetchGeneration) {
      return;
    }
    this.#tokens = tokens;
    if (this.#selectedTokenId && !tokens.some((token) => token.id === this.#selectedTokenId)) {
      this.#selectedTokenId = null;
    }
    this.requestUpdate();
  }
  async #fetchTokens() {
    const model = this.#model;
    if (!model) {
      return [];
    }
    const currentOrigin = getInspectedOrigin(model.target());
    if (!currentOrigin) {
      return [];
    }
    const [rawTokens, configs] = await Promise.all([model.getTokens(), model.getIssuerConfigs()]);
    return toTokenRows(rawTokens, configs, currentOrigin);
  }
  performUpdate() {
    this.#view(
      {
        tokens: this.#tokens,
        filters: this.#filters,
        selectedTokenId: this.#selectedTokenId,
        onFilterChanged: (filterText) => {
          this.#filters = filterParser.parse(filterText);
          this.#selectedTokenId = null;
          this.requestUpdate();
        },
        onSelect: (tokenId) => {
          this.#selectedTokenId = tokenId;
          this.requestUpdate();
        },
        onDeselect: () => {
          if (this.#selectedTokenId === null) {
            return;
          }
          this.#selectedTokenId = null;
          this.requestUpdate();
        },
        onDeleteAll: () => void this.#clearAllTokensHandler(),
        onDeleteToken: (tokenId) => void this.#deleteTokenHandler(tokenId)
      },
      void 0,
      this.contentElement
    );
  }
  async #clearAllTokensHandler() {
    const model = this.#model;
    if (!model) {
      return;
    }
    const issuers = new Set(this.#tokens.map((token) => token.issuerOrigin));
    await Promise.all([...issuers].map((issuerOrigin) => model.clearTokens(issuerOrigin)));
    await this.#refreshTokens();
  }
  async #deleteTokenHandler(tokenId) {
    await this.#model?.deleteToken(tokenId);
    await this.#refreshTokens();
  }
};
function toTokenRows(rawTokens, configs, currentOrigin) {
  const redeemersByIssuer = new Map(configs.map((config) => [extractOrigin(config.issuerOrigin), config.redeemerOrigins.map(extractOrigin)]));
  return rawTokens.map((token) => {
    const issuerOrigin = extractOrigin(token.issuerOrigin);
    return {
      id: token.id,
      issuerOrigin,
      isIssuer: issuerOrigin === currentOrigin,
      isRedeemer: Boolean(redeemersByIssuer.get(issuerOrigin)?.includes(currentOrigin)),
      keyId: token.keyId,
      expiration: formatEpochTime(token.expiration),
      creationTime: formatEpochTime(token.creationTime),
      version: token.version,
      token: token.token
    };
  }).filter((token) => token.isIssuer || token.isRedeemer).sort((a, b) => a.issuerOrigin.localeCompare(b.issuerOrigin) || Platform8.StringUtilities.naturalOrderComparator(a.id, b.id));
}
function getInspectedOrigin(target) {
  const securityOriginManager = target.model(SDK17.SecurityOriginManager.SecurityOriginManager);
  return extractOrigin(securityOriginManager?.mainSecurityOrigin() || target.inspectedURL());
}
function extractOrigin(url) {
  return Common15.ParsedURL.ParsedURL.extractOrigin(url);
}
function formatEpochTime(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return "\u2014";
  }
  const date = new Date(seconds * 1e3);
  return Number.isNaN(date.getTime()) ? "\u2014" : date.toISOString();
}

// ../../front_end/panels/application/ReportingApiTreeElement.ts
var ReportingApiTreeElement_exports = {};
__export(ReportingApiTreeElement_exports, {
  CrashReportContextTreeElement: () => CrashReportContextTreeElement,
  ReportingApiTreeElement: () => ReportingApiTreeElement,
  i18nString: () => i18nString22
});
import * as i18n43 from "../../core/i18n/i18n.js";
import { createIcon as createIcon5 } from "../../ui/kit/kit.js";
import * as UI23 from "../../ui/legacy/legacy.js";

// ../../front_end/panels/application/CrashReportContextView.ts
var CrashReportContextView_exports = {};
__export(CrashReportContextView_exports, {
  CrashReportContextView: () => CrashReportContextView,
  DEFAULT_VIEW: () => DEFAULT_VIEW10
});
import "../../ui/legacy/legacy.js";
import * as i18n39 from "../../core/i18n/i18n.js";
import * as Platform9 from "../../core/platform/platform.js";
import * as SDK18 from "../../core/sdk/sdk.js";
import * as Buttons9 from "../../ui/components/buttons/buttons.js";
import * as UI21 from "../../ui/legacy/legacy.js";
import { html as html15, render as render16 } from "../../ui/lit/lit.js";
import * as VisualLogging15 from "../../ui/visual_logging/visual_logging.js";
import * as ApplicationComponents8 from "./components/components.js";

// gen/front_end/panels/application/crashReportContextView.css.js
var crashReportContextView_css_default = `/*
 * Copyright 2026 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  .crash-report-context-view {
    overflow: auto;
  }

  .frame-section {
    margin-top: var(--sys-size-8);
  }

  .frame-section:first-child {
    margin-top: 0;
  }

  .frame-header {
    display: flex;
    align-items: center;
    padding: var(--sys-size-4) var(--sys-size-6);
    gap: var(--sys-size-6);
    background-color: var(--sys-color-surface2);
    border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
  }

  .frame-url {
    font-weight: var(--ref-typeface-weight-bold);
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-family: var(--default-font-family);
  }
}

/*# sourceURL=${import.meta.resolve("./crashReportContextView.css")} */`;

// ../../front_end/panels/application/CrashReportContextView.ts
var UIStrings20 = {
  /**
   * @description Header text in an empty state view when no context entries are detected in the crash report context view of the Application panel.
   */
  noContext: "No context entries detected across frames",
  /**
   * @description Fallback label when a frame has no URL in the crash report context view of the Application panel.
   */
  unknownFrame: "Unknown frame",
  /**
   * @description Placeholder text for the filter input in the crash report context view of the Application panel.
   */
  filterByText: "Filter by key or value",
  /**
   * @description Tooltip text for the refresh button in the toolbar of the crash report context view in the Application panel.
   */
  refresh: "Refresh"
};
var str_20 = i18n39.i18n.registerUIStrings("panels/application/CrashReportContextView.ts", UIStrings20);
var i18nString20 = i18n39.i18n.getLocalizedString.bind(void 0, str_20);
var DEFAULT_VIEW10 = (input, _output, target) => {
  const { widget: widget13 } = UI21.Widget;
  render16(
    html15`
    <style>${crashReportContextView_css_default}</style>
    <div class="vbox flex-auto" jslog=${VisualLogging15.pane("crash-report-context")}>
      <devtools-toolbar class="crash-report-context-toolbar" role="toolbar" jslog=${VisualLogging15.toolbar()}>
        <devtools-button title=${i18nString20(UIStrings20.refresh)}
                         @click=${input.onRefresh}
                         .iconName=${"refresh"}
                         .variant=${Buttons9.Button.Variant.TOOLBAR}
                         jslog=${VisualLogging15.action("refresh").track({
      click: true
    })}>
        </devtools-button>
        <devtools-toolbar-input type="filter" placeholder=${i18nString20(UIStrings20.filterByText)}
            @change=${(e) => input.onFilterChanged(e)} class="flex-auto">
        </devtools-toolbar-input>
      </devtools-toolbar>
      ${input.frames.length > 0 ? html15`
        <div class="crash-report-context-view flex-auto">
          ${input.frames.map((frame) => html15`
            <div class="frame-section">
              <div class="frame-header">
                <span class="frame-url" title="URL: ${frame.url}\nFrame ID: ${frame.frameId}">${frame.displayName}</span>
              </div>
              <div class="grid-container">
                <devtools-widget
                  ${widget13(ApplicationComponents8.CrashReportContextGrid.CrashReportContextGrid, {
      data: {
        entries: frame.entries.map((e) => ({ key: e.key, value: e.value })),
        selectedKey: input.selectedKey || void 0,
        filters: input.filters
      }
    })}
                  @select=${(e) => input.onRowSelected(e.detail)}>
                </devtools-widget>
              </div>
            </div>
          `)}
        </div>
      ` : html15`
        ${widget13(UI21.EmptyWidget.EmptyWidget, {
      header: i18nString20(UIStrings20.noContext)
    })}
      `}
    </div>
  `,
    target
  );
};
var CrashReportContextView = class extends UI21.Widget.VBox {
  #selectedKey = null;
  #view;
  #filters = [];
  constructor(view = DEFAULT_VIEW10) {
    super();
    this.#view = view;
    this.requestUpdate();
  }
  async performUpdate() {
    const models = SDK18.TargetManager.TargetManager.instance().models(SDK18.CrashReportContextModel.CrashReportContextModel);
    const allEntries = (await Promise.all(models.map((model) => model.getEntries()))).flat().filter((entry) => entry !== null);
    const frameData = this.#processFrameData(allEntries);
    this.#view(
      {
        frames: frameData,
        selectedKey: this.#selectedKey,
        filters: this.#filters,
        onRowSelected: (key) => {
          this.#selectedKey = key;
          this.requestUpdate();
        },
        onRefresh: () => {
          this.requestUpdate();
        },
        onFilterChanged: (e) => {
          const text = e.detail;
          const textFilterRegExp = text ? Platform9.StringUtilities.createPlainTextSearchRegex(text, "i") : null;
          if (textFilterRegExp) {
            this.#filters = [
              { key: "key,value", regex: textFilterRegExp, negative: false }
            ];
          } else {
            this.#filters = [];
          }
          this.requestUpdate();
        }
      },
      void 0,
      this.contentElement
    );
  }
  #processFrameData(allEntries) {
    if (allEntries.length === 0) {
      return [];
    }
    const entriesByFrame = Map.groupBy(allEntries, (entry) => entry.frameId);
    return [...entriesByFrame.entries()].map(([frameId, frameEntries]) => {
      const frame = SDK18.FrameManager.FrameManager.instance().getFrame(frameId);
      const url = frame?.url || i18nString20(UIStrings20.unknownFrame);
      const displayName = frame?.displayName() || url;
      return {
        url,
        frameId,
        displayName,
        isMain: frame?.isMainFrame() ?? false,
        entries: frameEntries
      };
    }).sort((a, b) => {
      if (a.isMain && !b.isMain) {
        return -1;
      }
      if (!a.isMain && b.isMain) {
        return 1;
      }
      return 0;
    }).map((data) => ({
      url: data.url,
      frameId: data.frameId,
      displayName: data.displayName,
      entries: data.entries
    }));
  }
};

// ../../front_end/panels/application/ReportingApiView.ts
var ReportingApiView_exports = {};
__export(ReportingApiView_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW11,
  ReportingApiView: () => ReportingApiView,
  i18nString: () => i18nString21
});
import * as i18n41 from "../../core/i18n/i18n.js";
import * as SDK19 from "../../core/sdk/sdk.js";
import * as SourceFrame3 from "../../ui/legacy/components/source_frame/source_frame.js";
import * as UI22 from "../../ui/legacy/legacy.js";
import { html as html16, render as render17 } from "../../ui/lit/lit.js";
import * as VisualLogging16 from "../../ui/visual_logging/visual_logging.js";
import * as ApplicationComponents9 from "./components/components.js";
var { widget: widget9 } = UI22.Widget;
var UIStrings21 = {
  /**
   * @description Header text in an empty state view when no report or endpoint has been detected in the reporting API view of the Application panel.
   */
  noReportOrEndpoint: "No report or endpoint",
  /**
   * @description Explanatory text in an empty state view describing the reporting API view of the Application panel.
   */
  reportingApiDescription: "Inspect `Reporting API` reports and endpoints",
  /**
   * @description Header text in an empty state view when no report is selected in the reporting API view of the Application panel.
   */
  noReportSelected: "No report selected",
  /**
   * @description Explanatory text instructing the user how to display a report body in the reporting API view of the Application panel.
   */
  clickToDisplayBody: "Click any report to display its body"
};
var str_21 = i18n41.i18n.registerUIStrings("panels/application/ReportingApiView.ts", UIStrings21);
var i18nString21 = i18n41.i18n.getLocalizedString.bind(void 0, str_21);
var REPORTING_API_EXPLANATION_URL = "https://developer.chrome.com/docs/capabilities/web-apis/reporting-api";
var DEFAULT_VIEW11 = (input, output, target) => {
  if (input.hasReports || input.hasEndpoints) {
    render17(html16`
      <devtools-split-view sidebar-position="second" sidebar-initial-size="150" jslog=${VisualLogging16.pane("reporting-api")}>
        ${input.hasReports ? html16`
          <devtools-split-view slot="main" sidebar-position="second" sidebar-initial-size="150">
            <div slot="main">
              ${widget9(ApplicationComponents9.ReportsGrid.ReportsGrid, {
      reports: input.reports,
      onReportSelected: input.onReportSelected
    })}
            </div>
            <div slot="sidebar" class="vbox" jslog=${VisualLogging16.pane("preview").track({ resize: true })}>
              ${input.focusedReport ? widget9(SourceFrame3.JSONView.SearchableJsonView, { jsonObject: input.focusedReport.body }) : widget9(UI22.EmptyWidget.EmptyWidget, {
      header: i18nString21(UIStrings21.noReportSelected),
      text: i18nString21(UIStrings21.clickToDisplayBody)
    })}
            </div>
          </devtools-split-view>
        ` : html16`
          <div slot="main">
            ${widget9(ApplicationComponents9.ReportsGrid.ReportsGrid, {
      reports: input.reports,
      onReportSelected: input.onReportSelected
    })}
          </div>
        `}
        <div slot="sidebar">
          ${widget9(ApplicationComponents9.EndpointsGrid.EndpointsGrid, {
      endpoints: input.endpoints
    })}
        </div>
      </devtools-split-view>
    `, target);
  } else {
    render17(html16`
      <devtools-widget ${widget9(UI22.EmptyWidget.EmptyWidget, {
      header: i18nString21(UIStrings21.noReportOrEndpoint),
      text: i18nString21(UIStrings21.reportingApiDescription),
      link: REPORTING_API_EXPLANATION_URL
    })} jslog=${VisualLogging16.pane("reporting-api-empty")}></devtools-widget>
    `, target);
  }
};
var ReportingApiView = class extends UI22.Widget.VBox {
  #endpoints;
  #view;
  #networkManager;
  #reports = [];
  #focusedReport;
  constructor(view = DEFAULT_VIEW11) {
    super();
    this.#view = view;
    this.#endpoints = /* @__PURE__ */ new Map();
    SDK19.TargetManager.TargetManager.instance().observeModels(SDK19.NetworkManager.NetworkManager, this);
    this.requestUpdate();
  }
  modelAdded(networkManager) {
    if (networkManager.target() !== SDK19.TargetManager.TargetManager.instance().primaryPageTarget()) {
      return;
    }
    this.#networkManager = networkManager;
    this.#networkManager.addEventListener(
      SDK19.NetworkManager.Events.ReportingApiEndpointsChangedForOrigin,
      this.#onEndpointsChangedForOrigin,
      this
    );
    this.#networkManager.addEventListener(SDK19.NetworkManager.Events.ReportingApiReportAdded, this.#onReportAdded, this);
    this.#networkManager.addEventListener(
      SDK19.NetworkManager.Events.ReportingApiReportUpdated,
      this.#onReportUpdated,
      this
    );
    void this.#networkManager.enableReportingApi();
    this.requestUpdate();
  }
  modelRemoved(networkManager) {
    if (!this.#networkManager || this.#networkManager !== networkManager) {
      return;
    }
    this.#networkManager.removeEventListener(
      SDK19.NetworkManager.Events.ReportingApiEndpointsChangedForOrigin,
      this.#onEndpointsChangedForOrigin,
      this
    );
    this.#networkManager.removeEventListener(
      SDK19.NetworkManager.Events.ReportingApiReportAdded,
      this.#onReportAdded,
      this
    );
    this.#networkManager.removeEventListener(
      SDK19.NetworkManager.Events.ReportingApiReportUpdated,
      this.#onReportUpdated,
      this
    );
    this.#networkManager = void 0;
  }
  performUpdate() {
    const viewInput = {
      hasReports: this.#reports.length > 0,
      hasEndpoints: this.#endpoints.size > 0,
      endpoints: this.#endpoints,
      reports: this.#reports,
      focusedReport: this.#focusedReport,
      onReportSelected: this.#onReportSelected.bind(this)
    };
    this.#view(viewInput, void 0, this.element);
  }
  #onEndpointsChangedForOrigin({ data }) {
    this.#endpoints.set(data.origin, data.endpoints);
    this.requestUpdate();
  }
  #onReportAdded({ data: report }) {
    this.#reports.push(report);
    this.requestUpdate();
  }
  #onReportUpdated({ data: report }) {
    const index = this.#reports.findIndex((oldReport) => oldReport.id === report.id);
    this.#reports[index] = report;
    this.requestUpdate();
  }
  #onReportSelected(id) {
    const report = this.#reports.find((report2) => report2.id === id);
    if (report) {
      this.#focusedReport = report;
      this.requestUpdate();
    }
  }
};

// ../../front_end/panels/application/ReportingApiTreeElement.ts
var UIStrings22 = {
  /**
   * @description Label for an item in the sidebar of the Application panel.
   */
  reportingApi: "Reporting API",
  /**
   * @description Label for the crash report context item in the sidebar of the Application panel.
   */
  crashReportContext: "Crash report context"
};
var str_22 = i18n43.i18n.registerUIStrings("panels/application/ReportingApiTreeElement.ts", UIStrings22);
var i18nString22 = i18n43.i18n.getLocalizedString.bind(void 0, str_22);
var ReportingApiTreeElement = class extends ApplicationPanelTreeElement {
  #view;
  constructor(storagePanel) {
    super(storagePanel, i18nString22(UIStrings22.reportingApi), true, "reporting-api");
    const icon = createIcon5("document");
    this.setLeadingIcons([icon]);
    this.appendChild(new CrashReportContextTreeElement(this.resourcesPanel));
  }
  get itemURL() {
    return "reportingApi://";
  }
  onselect(selectedByUser) {
    super.onselect(selectedByUser);
    if (!this.#view) {
      this.#view = new ReportingApiView();
    }
    this.showView(this.#view);
    UI23.UIUserMetrics.UIUserMetrics.instance().panelShown("reporting-api");
    return false;
  }
};
var CrashReportContextTreeElement = class extends ApplicationPanelTreeElement {
  #view;
  constructor(storagePanel) {
    super(storagePanel, i18nString22(UIStrings22.crashReportContext), false, "crash-report-context");
    const icon = createIcon5("table");
    this.setLeadingIcons([icon]);
  }
  get itemURL() {
    return "reportingApi://crash-report-context";
  }
  onselect(selectedByUser) {
    super.onselect(selectedByUser);
    if (!this.#view) {
      this.#view = new CrashReportContextView();
    }
    this.#view.requestUpdate();
    this.showView(this.#view);
    UI23.UIUserMetrics.UIUserMetrics.instance().panelShown("crash-report-context");
    return false;
  }
};

// gen/front_end/panels/application/resourcesSidebar.css.js
var resourcesSidebar_css_default = `/*
 * Copyright 2016 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.tree-outline {
  li.storage-group-list-item,
  li.storage-group-list-item:not(:has(devtools-checkbox)) {
    padding: 0 var(--sys-size-8) 0 var(--sys-size-3);

    &::before {
      display: none;
    }

    &:hover .selection,
    &:active .selection::before {
      background-color: transparent;
    }

    & + ol {
      padding-left: 0;
    }
  }

  li.storage-group-list-item:not(:first-child) {
    margin-top: var(--sys-size-6);
  }
}

.icons-container devtools-icon.red-icon {
  color: var(--icon-error);
}

devtools-icon.navigator-file-tree-item {
  color: var(--icon-file-default);
}

devtools-icon.navigator-folder-tree-item {
  color: var(--icon-folder-primary);
}

devtools-icon.navigator-script-tree-item {
  color: var(--icon-file-script);
}

devtools-icon.navigator-stylesheet-tree-item {
  color: var(--icon-file-styles);
}

devtools-icon.navigator-image-tree-item,
devtools-icon.navigator-font-tree-item {
  color: var(--icon-file-image);
}

.window-closed .tree-element-title {
  text-decoration: line-through;
}

.device-bound-session-terminated {
  text-decoration: line-through;
}

.no-device-bound-session {
  font-style: italic;
}

.ai-button-container {
  display: none;
  position: absolute;
  z-index: 999;
  right: var(--sys-size-3);
}

.tree-outline li:is(:hover, .hovered) .ai-button-container {
  display: inline-flex;
}

.tree-outline li.ads-tree-element .trailing-icons {
  margin-left: auto;
  margin-right: var(--sys-size-2);
}

/*# sourceURL=${import.meta.resolve("./resourcesSidebar.css")} */`;

// ../../front_end/panels/application/ServiceWorkerCacheTreeElement.ts
var ServiceWorkerCacheTreeElement_exports = {};
__export(ServiceWorkerCacheTreeElement_exports, {
  SWCacheTreeElement: () => SWCacheTreeElement,
  ServiceWorkerCacheTreeElement: () => ServiceWorkerCacheTreeElement
});
import * as i18n47 from "../../core/i18n/i18n.js";
import * as SDK21 from "../../core/sdk/sdk.js";
import { createIcon as createIcon6 } from "../../ui/kit/kit.js";
import * as UI25 from "../../ui/legacy/legacy.js";

// ../../front_end/panels/application/ServiceWorkerCacheViews.ts
var ServiceWorkerCacheViews_exports = {};
__export(ServiceWorkerCacheViews_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW12,
  REQUEST_VIEW_DEFAULT_VIEW: () => REQUEST_VIEW_DEFAULT_VIEW,
  RequestView: () => RequestView,
  ServiceWorkerCacheView: () => ServiceWorkerCacheView
});
import "../../ui/legacy/legacy.js";
import "../../ui/legacy/components/data_grid/data_grid.js";
import * as Common16 from "../../core/common/common.js";
import * as i18n45 from "../../core/i18n/i18n.js";
import * as Platform10 from "../../core/platform/platform.js";
import * as SDK20 from "../../core/sdk/sdk.js";
import * as TextUtils7 from "../../core/text_utils/text_utils.js";
import * as Buttons10 from "../../ui/components/buttons/buttons.js";
import * as Geometry3 from "../../ui/geometry/geometry.js";
import * as UI24 from "../../ui/legacy/legacy.js";
import { html as html17, nothing as nothing11, render as render18 } from "../../ui/lit/lit.js";
import * as VisualLogging17 from "../../ui/visual_logging/visual_logging.js";
import * as Network2 from "../network/network.js";
import * as ApplicationComponents10 from "./components/components.js";

// gen/front_end/panels/application/serviceWorkerCacheViews.css.js
var serviceWorkerCacheViews_css_default = `/*
 * Copyright 2014 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  :scope.service-worker-cache-data-view .data-view-toolbar {
    position: relative;
    background-color: var(--sys-color-cdt-base-container);
    border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
    padding-right: var(--sys-size-5);
  }

  .cache-preview-panel-resizer {
    background-color: var(--sys-color-surface1);
    height: var(--sys-size-3);
    border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
  }

  .cache-storage-summary-bar {
    flex: 0 0 var(--sys-size-11);
    align-content: center;
    line-height: var(--sys-typescale-body4-line-height);
    padding-left: var(--sys-size-3);
    background-color: var(--sys-color-cdt-base-container);
    border-top: var(--sys-size-1) solid var(--sys-color-divider);
    white-space: nowrap;
    text-overflow: ellipsis;
    overflow: hidden;
  }
}

/*# sourceURL=${import.meta.resolve("./serviceWorkerCacheViews.css")} */`;

// ../../front_end/panels/application/ServiceWorkerCacheViews.ts
var { widget: widget10 } = UI24.Widget;
var UIStrings23 = {
  /**
   * @description Title of the cache storage view in the Application panel.
   */
  cache: "Cache",
  /**
   * @description Tooltip text for the refresh button in the cache storage view of the Application panel.
   */
  refresh: "Refresh",
  /**
   * @description Tooltip text for the delete selected button in the cache storage view of the Application panel.
   */
  deleteSelected: "Delete selected",
  /**
   * @description Placeholder text for the filter input in the cache storage view of the Application panel.
   */
  filterByPath: "Filter by path",
  /**
   * @description Empty state header in the cache storage view of the Application panel when no cache entry is selected.
   */
  noCacheEntrySelected: "No cache entry selected",
  /**
   * @description Empty state text in the cache storage view of the Application panel when no cache entry is selected.
   */
  selectACacheEntryAboveToPreview: "Select a cache entry above to preview",
  /**
   * @description Column header in the cache storage datagrid for the entry name.
   */
  name: "Name",
  /**
   * @description Column header in the cache storage datagrid for the time the entry was cached.
   */
  timeCached: "Time cached",
  /**
   * @description Tooltip text for the Vary header column in the cache storage datagrid of the Application panel.
   */
  varyHeaderWarning: "\u26A0\uFE0F Set ignoreVary to true when matching this entry",
  /**
   * @description Accessible name for the cache storage datagrid in the Application panel.
   */
  serviceWorkerCache: "`Service Worker` cache",
  /**
   * @description Status text in the cache storage view of the Application panel showing the number of matching entries.
   * @example {2} PH1
   */
  matchingEntriesS: "Matching entries: {PH1}",
  /**
   * @description Status text in the cache storage view of the Application panel showing the total number of entries.
   * @example {2} PH1
   */
  totalEntriesS: "Total entries: {PH1}",
  /**
   * @description Tab title for request headers in the cache storage entry preview of the Application panel.
   */
  headers: "Headers",
  /**
   * @description Tab title for response preview in the cache storage entry preview of the Application panel.
   */
  preview: "Preview"
};
var str_23 = i18n45.i18n.registerUIStrings("panels/application/ServiceWorkerCacheViews.ts", UIStrings23);
var i18nString23 = i18n45.i18n.getLocalizedString.bind(void 0, str_23);
var DEFAULT_VIEW12 = (input, _output, target) => {
  render18(html17`
    <style>${serviceWorkerCacheViews_css_default}</style>
    <devtools-toolbar class="data-view-toolbar" jslog=${VisualLogging17.toolbar()}>
      <devtools-button
        title=${i18nString23(UIStrings23.refresh)}
        aria-label=${i18nString23(UIStrings23.refresh)}
        .iconName=${"refresh"}
        .disabled=${!input.refreshEnabled}
        .variant=${Buttons10.Button.Variant.TOOLBAR}
        .jslogContext=${"cache-storage.refresh"}
        @click=${input.onRefresh}>
      </devtools-button>
      <devtools-button
        title=${i18nString23(UIStrings23.deleteSelected)}
        aria-label=${i18nString23(UIStrings23.deleteSelected)}
        .iconName=${"cross"}
        .variant=${Buttons10.Button.Variant.TOOLBAR}
        .jslogContext=${"cache-storage.delete-selected"}
        @click=${input.onDeleteSelected}>
      </devtools-button>
      ${input.canClearOriginSiteData ? renderClearOptionsButton({
    open: Boolean(input.clearOptionsMenuOpen),
    onClick: (event) => {
      showClearOptionsMenu(event, {
        primaryActionTitle: i18nString23(UIStrings23.deleteSelected),
        primaryActionEnabled: Boolean(input.selectedRequest),
        primaryActionJslogContext: "cache-storage.delete-selected",
        onPrimaryAction: input.onDeleteSelected,
        onClearOriginSiteData: () => {
          input.onClearOriginSiteData?.();
        },
        onOpen: input.onClearOptionsMenuOpen,
        onClosed: input.onClearOptionsMenuClosed
      });
    }
  }) : nothing11}
      <devtools-toolbar-input
        type="filter"
        placeholder=${i18nString23(UIStrings23.filterByPath)}
        style="flex-grow:1"
        @change=${(e) => input.onFilterChanged(e.detail)}>
      </devtools-toolbar-input>
    </devtools-toolbar>
    <devtools-widget
      class="storage-metadata-view"
      ${widget10(ApplicationComponents10.StorageMetadataView.StorageMetadataView, {
    showOnlyBucket: true,
    storageBucket: input.bucketInfo,
    storageKey: input.storageKey
  })}>
    </devtools-widget>
    <devtools-split-view direction="row" sidebar-position="first">
      <devtools-widget slot="sidebar" ${widget10(UI24.Widget.VBox, { minimumSize: new Geometry3.Size(0, 100) })}>
        <devtools-data-grid
          striped
          deletable
          class="flex-auto"
          name=${i18nString23(UIStrings23.serviceWorkerCache)}
          @refresh=${input.onRefresh}
          @deselect=${() => input.onSelect(null)}>
          <table>
            <tr>
              <th id="number" width="3px">${"#"}</th>
              <th id="name" weight="4" sortable>${i18nString23(UIStrings23.name)}</th>
              <th id="response-type" weight="1" align="right" sortable>${i18n45.i18n.lockedString("Response-Type")}</th>
              <th id="content-type" weight="1" sortable>${i18n45.i18n.lockedString("Content-Type")}</th>
              <th id="content-length" weight="1" align="right" type="numeric" sortable>${i18n45.i18n.lockedString("Content-Length")}</th>
              <th id="response-time" width="12em" weight="1" align="right" type="numeric" sortable>${i18nString23(UIStrings23.timeCached)}</th>
              <th id="vary-header" weight="1" sortable>${i18n45.i18n.lockedString("Vary Header")}</th>
            </tr>
            ${input.entries.map((item4, index) => {
    const requestUrl = item4.request.url();
    const parsed = new Common16.ParsedURL.ParsedURL(requestUrl);
    const name = parsed.isValid ? Platform10.StringUtilities.trimURL(requestUrl, parsed.domain()) : requestUrl;
    const responseType = item4.entry.responseType === "opaqueResponse" ? "opaque" : item4.entry.responseType === "opaqueRedirect" ? "opaqueredirect" : item4.entry.responseType;
    const varyHeader = item4.request.responseHeaders.find((header) => header.name.toLowerCase() === "vary")?.value || "";
    return html17`
                <tr
                  ?selected=${input.selectedRequest === item4.request}
                  @select=${() => input.onSelect(item4.request)}
                  @delete=${() => input.onDelete(item4.request)}>
                  <td>${index}</td>
                  <td class="name-column" title=${requestUrl}>${name}</td>
                  <td class="response-type-column" title=${requestUrl}>${responseType}</td>
                  <td class="content-type-column" title=${requestUrl}>${item4.request.mimeType}</td>
                  <td class="content-length-column" title=${requestUrl} data-value=${item4.request.resourceSize}>${(item4.request.resourceSize | 0).toLocaleString("en-US")}</td>
                  <td class="response-time-column" title=${requestUrl} data-value=${item4.request.endTime}>${new Date(item4.request.endTime * 1e3).toLocaleString()}</td>
                  <td class="vary-header-column" title=${varyHeader ? i18nString23(UIStrings23.varyHeaderWarning) : requestUrl}>${varyHeader}</td>
                </tr>
              `;
  })}
          </table>
        </devtools-data-grid>
      </devtools-widget>
      <div slot="main" class="vbox flex-auto" ${widget10(UI24.Widget.VBox)}>
        <div class="cache-preview-panel-resizer"></div>
        ${input.selectedRequest ? widget10(RequestView, { request: input.selectedRequest }) : widget10(UI24.EmptyWidget.EmptyWidget, {
    header: i18nString23(UIStrings23.noCacheEntrySelected),
    text: i18nString23(UIStrings23.selectACacheEntryAboveToPreview)
  })}
      </div>
    </devtools-split-view>
    ${input.returnCount !== null ? html17`
      <div class="cache-storage-summary-bar">
        <span>${input.entryPathFilter ? i18nString23(UIStrings23.matchingEntriesS, { PH1: String(input.returnCount) }) : i18nString23(UIStrings23.totalEntriesS, { PH1: String(input.returnCount) })}</span>
      </div>
    ` : nothing11}
  `, target, {
    container: {
      classes: ["service-worker-cache-data-view", "storage-view"],
      attributes: { jslog: `${VisualLogging17.pane("cache-storage-data")}` }
    }
  });
};
var ServiceWorkerCacheView = class extends UI24.View.SimpleView {
  #view;
  model;
  entriesForTest = null;
  #entries = [];
  #selectedRequest = null;
  cache;
  #refreshThrottler = new Common16.Throttler.Throttler(300);
  #entryPathFilterThrottler = new Common16.Throttler.Throttler(300);
  #refreshEnabled = true;
  #clearOptionsMenuOpen = false;
  entryPathFilter = "";
  returnCount = null;
  #loadingPromise = null;
  constructor(model, cache, view = DEFAULT_VIEW12) {
    super({
      title: i18nString23(UIStrings23.cache),
      viewId: "cache"
    });
    this.#view = view;
    this.model = model;
    this.cache = cache;
    this.update(cache);
  }
  wasShown() {
    super.wasShown();
    this.model.addEventListener(
      SDK20.ServiceWorkerCacheModel.Events.CACHE_STORAGE_CONTENT_UPDATED,
      this.#cacheContentUpdated,
      this
    );
    void this.updateData(true);
  }
  willHide() {
    super.willHide();
    this.model.removeEventListener(
      SDK20.ServiceWorkerCacheModel.Events.CACHE_STORAGE_CONTENT_UPDATED,
      this.#cacheContentUpdated,
      this
    );
  }
  async #deleteButtonClicked(request = this.#selectedRequest) {
    if (!request) {
      return;
    }
    await this.model.deleteCacheEntry(this.cache, request.url());
    this.#entries = this.#entries.filter((item4) => item4.request !== request);
    if (this.#selectedRequest === request) {
      this.#selectedRequest = null;
    }
    this.performUpdate();
  }
  update(cache = null) {
    if (!cache) {
      return;
    }
    this.cache = cache;
    this.#entries = [];
    this.#selectedRequest = null;
    void this.updateData(true);
  }
  #clearOriginSiteData() {
    const storageKey = this.cache.storageKey;
    if (!isClearableStorageKey(storageKey)) {
      return;
    }
    const origin = SDK20.StorageKeyManager.parseStorageKey(storageKey).origin || null;
    StorageView.clear(this.model.target(), storageKey, origin, AllStorageTypes, false);
    this.#entries = [];
    this.#selectedRequest = null;
    this.returnCount = 0;
    this.requestUpdate();
    showOriginSiteDataClearedSnackbar(origin);
  }
  performUpdate() {
    const bucketInfo = this.model.target().model(SDK20.StorageBucketsModel.StorageBucketsModel)?.getBucketByName(this.cache.storageBucket.storageKey, this.cache.storageBucket.name);
    this.#view(
      {
        entries: this.#entries,
        selectedRequest: this.#selectedRequest,
        refreshEnabled: this.#refreshEnabled,
        entryPathFilter: this.entryPathFilter,
        returnCount: this.returnCount,
        bucketInfo,
        storageKey: this.cache.storageKey,
        canClearOriginSiteData: isClearableStorageKey(this.cache.storageKey),
        clearOptionsMenuOpen: this.#clearOptionsMenuOpen,
        onRefresh: () => {
          void this.updateData(true);
        },
        onDeleteSelected: () => {
          void this.#deleteButtonClicked();
        },
        onClearOriginSiteData: () => {
          this.#clearOriginSiteData();
        },
        onClearOptionsMenuOpen: () => {
          if (this.#clearOptionsMenuOpen) {
            return;
          }
          this.#clearOptionsMenuOpen = true;
          this.requestUpdate();
        },
        onClearOptionsMenuClosed: () => {
          if (!this.#clearOptionsMenuOpen) {
            return;
          }
          this.#clearOptionsMenuOpen = false;
          this.requestUpdate();
        },
        onFilterChanged: (filter) => {
          void this.#entryPathFilterThrottler.schedule(() => {
            this.entryPathFilter = filter;
            return this.updateData(true);
          });
        },
        onSelect: (request) => {
          this.#selectedRequest = request;
          this.performUpdate();
        },
        onDelete: (request) => {
          void this.#deleteButtonClicked(request);
        }
      },
      void 0,
      this.contentElement
    );
  }
  updateDataCallback(entries, returnCount) {
    const selectedUrl = this.#selectedRequest?.url();
    this.#refreshEnabled = true;
    this.entriesForTest = entries;
    this.returnCount = returnCount;
    const oldEntries = /* @__PURE__ */ new Map();
    for (const item4 of this.#entries) {
      oldEntries.set(item4.entry.requestURL, item4);
    }
    let selectedRequest = null;
    this.#entries = entries.map((entry) => {
      const existing = oldEntries.get(entry.requestURL);
      const item4 = existing && existing.entry.responseTime === entry.responseTime ? existing : { entry, request: this.createRequest(entry) };
      if (entry.requestURL === selectedUrl) {
        selectedRequest = item4.request;
      }
      return item4;
    });
    this.#selectedRequest = selectedRequest;
    this.performUpdate();
    this.updatedForTest();
  }
  async updateData(force) {
    if (!force && this.#loadingPromise) {
      return await this.#loadingPromise;
    }
    this.#refreshEnabled = false;
    this.performUpdate();
    if (this.#loadingPromise) {
      return await this.#loadingPromise;
    }
    this.#loadingPromise = new Promise((resolve) => {
      this.model.loadAllCacheData(
        this.cache,
        this.entryPathFilter,
        (entries2, returnCount2) => {
          resolve({ entries: entries2, returnCount: returnCount2 });
        }
      );
    });
    const { entries, returnCount } = await this.#loadingPromise;
    this.updateDataCallback(entries, returnCount);
    this.#loadingPromise = null;
    return;
  }
  #cacheContentUpdated(event) {
    const { cacheName, storageBucket } = event.data;
    if (!this.cache.inBucket(storageBucket) || this.cache.cacheName !== cacheName) {
      return;
    }
    void this.#refreshThrottler.schedule(
      () => Promise.resolve(this.updateData(true)),
      Common16.Throttler.Scheduling.AS_SOON_AS_POSSIBLE
    );
  }
  createRequest(entry) {
    const request = SDK20.NetworkRequest.NetworkRequest.createWithoutBackendRequest(
      "cache-storage-" + entry.requestURL,
      entry.requestURL,
      Platform10.DevToolsPath.EmptyUrlString,
      null
    );
    request.requestMethod = entry.requestMethod;
    request.setRequestHeaders(entry.requestHeaders);
    request.statusCode = entry.responseStatus;
    request.statusText = entry.responseStatusText;
    request.protocol = new Common16.ParsedURL.ParsedURL(entry.requestURL).scheme;
    request.responseHeaders = entry.responseHeaders;
    request.setRequestHeadersText("");
    request.endTime = entry.responseTime;
    let header = entry.responseHeaders.find((header2) => header2.name.toLowerCase() === "content-type");
    let mimeType = Platform10.MimeType.MimeType.PLAIN;
    if (header) {
      const result = Platform10.MimeType.parseContentType(header.value);
      if (result.mimeType) {
        mimeType = result.mimeType;
      }
    }
    request.mimeType = mimeType;
    header = entry.responseHeaders.find((header2) => header2.name.toLowerCase() === "content-length");
    request.resourceSize = header && Number(header.value) || 0;
    let resourceType = Common16.ResourceType.ResourceType.fromMimeType(mimeType);
    if (!resourceType) {
      resourceType = Common16.ResourceType.ResourceType.fromURL(entry.requestURL) || Common16.ResourceType.resourceTypes.Other;
    }
    request.setResourceType(resourceType);
    request.setContentDataProvider(this.requestContent.bind(this, request));
    return request;
  }
  async requestContent(request) {
    const response = await this.cache.requestCachedResponse(request.url(), request.requestHeaders());
    if (!response) {
      return { error: "No cached response found" };
    }
    return new TextUtils7.ContentData.ContentData(
      response.body,
      /* isBase64=*/
      true,
      request.mimeType,
      request.charset() ?? void 0
    );
  }
  updatedForTest() {
  }
};
var REQUEST_VIEW_DEFAULT_VIEW = (input, _output, target) => {
  render18(html17`
    <devtools-tabbed-pane
      jslog=${VisualLogging17.section("network-item-preview")}
      @select=${(event) => input.onTabSelected(event.detail.tabId, Boolean(event.detail.isUserGesture))}>
      <devtools-widget
        id="headers"
        label=${i18nString23(UIStrings23.headers)}
        ?selected=${input.selectedTabId !== "preview"}
        ${widget10(Network2.RequestHeadersView.RequestHeadersView, { request: input.request })}>
      </devtools-widget>
      <devtools-widget
        id="preview"
        label=${i18nString23(UIStrings23.preview)}
        ?selected=${input.selectedTabId === "preview"}
        ${widget10(Network2.RequestPreviewView.RequestPreviewView, { request: input.request })}>
      </devtools-widget>
    </devtools-tabbed-pane>
  `, target);
};
var RequestView = class extends UI24.Widget.VBox {
  #view;
  #request;
  #resourceViewTabSetting;
  constructor(requestOrElement, view = REQUEST_VIEW_DEFAULT_VIEW) {
    super(requestOrElement instanceof HTMLElement ? requestOrElement : void 0);
    this.#view = view;
    this.#resourceViewTabSetting = Common16.Settings.Settings.instance().createSetting("cache-storage-view-tab", "preview");
    if (requestOrElement && !(requestOrElement instanceof HTMLElement)) {
      this.request = requestOrElement;
    }
  }
  set request(request) {
    if (this.#request === request) {
      return;
    }
    this.#request = request;
    this.requestUpdate();
  }
  wasShown() {
    super.wasShown();
    this.requestUpdate();
  }
  performUpdate() {
    if (!this.#request) {
      return;
    }
    this.#view(
      {
        request: this.#request,
        selectedTabId: this.#resourceViewTabSetting.get(),
        onTabSelected: (tabId, isUserGesture) => {
          if (isUserGesture) {
            this.#resourceViewTabSetting.set(tabId);
          }
        }
      },
      void 0,
      this.contentElement
    );
  }
};

// ../../front_end/panels/application/ServiceWorkerCacheTreeElement.ts
var UIStrings24 = {
  /**
   * @description Label for the cache storage tree element in the Application panel sidebar.
   */
  cacheStorage: "Cache storage",
  /**
   * @description Empty state title in the Application panel when no cache storage is detected.
   */
  noCacheStorage: "No cache storage detected",
  /**
   * @description Empty state description in the Application panel describing the cache storage view.
   */
  cacheStorageDescription: "On this page you can view and delete cache data",
  /**
   * @description Context menu item in the Application panel sidebar to refresh caches.
   */
  refreshCaches: "Refresh caches",
  /**
   * @description Context menu item in the Application panel sidebar to delete a cache.
   */
  delete: "Delete"
};
var str_24 = i18n47.i18n.registerUIStrings("panels/application/ServiceWorkerCacheTreeElement.ts", UIStrings24);
var i18nString24 = i18n47.i18n.getLocalizedString.bind(void 0, str_24);
var ServiceWorkerCacheTreeElement = class extends ExpandableApplicationPanelTreeElement {
  swCacheModels;
  swCacheTreeElements;
  swCacheModelObserver;
  storageBucket;
  constructor(resourcesPanel, storageBucket) {
    super(
      resourcesPanel,
      i18nString24(UIStrings24.cacheStorage),
      i18nString24(UIStrings24.noCacheStorage),
      i18nString24(UIStrings24.cacheStorageDescription),
      "cache-storage"
    );
    const icon = createIcon6("database");
    this.setLink("https://developer.chrome.com/docs/devtools/storage/cache/");
    this.setLeadingIcons([icon]);
    this.swCacheModels = /* @__PURE__ */ new Set();
    this.swCacheTreeElements = /* @__PURE__ */ new Set();
    this.storageBucket = storageBucket;
    this.initialize();
  }
  initialize() {
    this.removeChildren();
    this.swCacheModels.clear();
    this.swCacheTreeElements.clear();
    if (this.swCacheModelObserver) {
      SDK21.TargetManager.TargetManager.instance().unobserveModels(
        SDK21.ServiceWorkerCacheModel.ServiceWorkerCacheModel,
        this.swCacheModelObserver
      );
    }
    this.swCacheModelObserver = {
      modelAdded: (model) => this.serviceWorkerCacheModelAdded(model),
      modelRemoved: (model) => this.serviceWorkerCacheModelRemoved(model)
    };
    SDK21.TargetManager.TargetManager.instance().observeModels(
      SDK21.ServiceWorkerCacheModel.ServiceWorkerCacheModel,
      this.swCacheModelObserver,
      { scoped: true }
    );
  }
  onattach() {
    super.onattach();
    this.listItemElement.addEventListener("contextmenu", this.handleContextMenuEvent.bind(this), true);
  }
  handleContextMenuEvent(event) {
    const contextMenu = new UI25.ContextMenu.ContextMenu(event);
    contextMenu.defaultSection().appendItem(
      i18nString24(UIStrings24.refreshCaches),
      this.refreshCaches.bind(this),
      { jslogContext: "refresh-caches" }
    );
    void contextMenu.show();
  }
  refreshCaches() {
    for (const swCacheModel of this.swCacheModels) {
      swCacheModel.refreshCacheNames();
    }
  }
  serviceWorkerCacheModelAdded(model) {
    model.enable();
    this.swCacheModels.add(model);
    for (const cache of model.caches()) {
      this.addCache(model, cache);
    }
    model.addEventListener(SDK21.ServiceWorkerCacheModel.Events.CACHE_ADDED, this.cacheAdded, this);
    model.addEventListener(SDK21.ServiceWorkerCacheModel.Events.CACHE_REMOVED, this.cacheRemoved, this);
  }
  serviceWorkerCacheModelRemoved(model) {
    for (const cache of model.caches()) {
      this.removeCache(model, cache);
    }
    model.removeEventListener(SDK21.ServiceWorkerCacheModel.Events.CACHE_ADDED, this.cacheAdded, this);
    model.removeEventListener(SDK21.ServiceWorkerCacheModel.Events.CACHE_REMOVED, this.cacheRemoved, this);
    this.swCacheModels.delete(model);
  }
  cacheAdded(event) {
    const { model, cache } = event.data;
    this.addCache(model, cache);
  }
  cacheInTree(cache) {
    if (this.storageBucket) {
      return cache.inBucket(this.storageBucket);
    }
    return true;
  }
  addCache(model, cache) {
    if (this.cacheInTree(cache)) {
      const swCacheTreeElement = new SWCacheTreeElement(this.resourcesPanel, model, cache, this.storageBucket === void 0);
      this.swCacheTreeElements.add(swCacheTreeElement);
      this.appendChild(swCacheTreeElement);
    }
  }
  cacheRemoved(event) {
    const { model, cache } = event.data;
    if (this.cacheInTree(cache)) {
      this.removeCache(model, cache);
    }
  }
  removeCache(model, cache) {
    const swCacheTreeElement = this.cacheTreeElement(model, cache);
    if (!swCacheTreeElement) {
      return;
    }
    this.removeChild(swCacheTreeElement);
    this.swCacheTreeElements.delete(swCacheTreeElement);
    this.setExpandable(this.childCount() > 0);
  }
  cacheTreeElement(model, cache) {
    for (const cacheTreeElement of this.swCacheTreeElements) {
      if (cacheTreeElement.hasModelAndCache(model, cache)) {
        return cacheTreeElement;
      }
    }
    return null;
  }
};
var SWCacheTreeElement = class extends ApplicationPanelTreeElement {
  model;
  cache;
  view;
  constructor(resourcesPanel, model, cache, appendStorageKey) {
    let cacheName;
    if (appendStorageKey) {
      cacheName = cache.cacheName + " - " + cache.storageKey;
    } else {
      cacheName = cache.cacheName;
    }
    super(resourcesPanel, cacheName, false, "cache-storage-instance");
    this.model = model;
    this.cache = cache;
    this.view = null;
    const icon = createIcon6("table");
    this.setLeadingIcons([icon]);
  }
  get itemURL() {
    return "cache://" + this.cache.cacheId;
  }
  onattach() {
    super.onattach();
    this.listItemElement.addEventListener("contextmenu", this.handleContextMenuEvent.bind(this), true);
  }
  handleContextMenuEvent(event) {
    const contextMenu = new UI25.ContextMenu.ContextMenu(event);
    contextMenu.defaultSection().appendItem(
      i18nString24(UIStrings24.delete),
      this.clearCache.bind(this),
      { jslogContext: "delete" }
    );
    void contextMenu.show();
  }
  clearCache() {
    void this.model.deleteCache(this.cache);
  }
  update(cache) {
    this.cache = cache;
    if (this.view) {
      this.view.update(cache);
    }
  }
  onselect(selectedByUser) {
    super.onselect(selectedByUser);
    if (!this.view) {
      this.view = new ServiceWorkerCacheView(this.model, this.cache);
    }
    this.showView(this.view);
    UI25.UIUserMetrics.UIUserMetrics.instance().panelShown("service-worker-cache");
    return false;
  }
  hasModelAndCache(model, cache) {
    return this.cache.equals(cache) && this.model === model;
  }
};

// ../../front_end/panels/application/ServiceWorkersView.ts
var ServiceWorkersView_exports = {};
__export(ServiceWorkersView_exports, {
  DEFAULT_SECTION_VIEW: () => DEFAULT_SECTION_VIEW,
  DEFAULT_VIEW: () => DEFAULT_VIEW14,
  Section: () => Section,
  ServiceWorkersView: () => ServiceWorkersView,
  setThrottleDisabledForDebugging: () => setThrottleDisabledForDebugging
});
import "../../ui/components/report_view/report_view.js";
import "../../ui/kit/kit.js";
import * as Common17 from "../../core/common/common.js";
import * as Host2 from "../../core/host/host.js";
import * as i18n51 from "../../core/i18n/i18n.js";
import * as SDK23 from "../../core/sdk/sdk.js";
import * as NetworkForward2 from "../network/forward/forward.js";
import * as Buttons11 from "../../ui/components/buttons/buttons.js";
import * as Components3 from "../../ui/legacy/components/utils/utils.js";
import * as UI27 from "../../ui/legacy/legacy.js";
import { Directives as Directives8, html as html19, nothing as nothing13, render as render20 } from "../../ui/lit/lit.js";
import * as VisualLogging19 from "../../ui/visual_logging/visual_logging.js";
import * as MobileThrottling from "../mobile_throttling/mobile_throttling.js";
import * as ApplicationComponents11 from "./components/components.js";

// gen/front_end/panels/application/serviceWorkersView.css.js
var serviceWorkersView_css_default = `/*
 * Copyright 2015 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  .service-worker-version {
    display: flex;
    /* The status string can be long, allow this line of the report to wrap. */
    align-items: baseline;
    flex-wrap: wrap;

    devtools-button {
      margin-left: var(--sys-size-3);
    }
  }

  .service-worker-version-stack {
    position: relative;
  }

  .service-worker-version-stack-bar {
    position: absolute;
    top: var(--sys-size-6);
    bottom: var(--sys-size-9);
    left: var(--sys-size-3);
    content: "";
    border-left: var(--sys-size-1) solid var(--sys-color-divider);
    z-index: 0;
  }

  .service-worker-version:not(:last-child) {
    margin-bottom: var(--sys-size-4);
  }

  .service-worker-version-string {
    /* This label contains important information that needs to be legible at all
       times. Don't shrink it. */
    flex-shrink: 0;
  }

  .service-worker-active-circle,
  .service-worker-redundant-circle,
  .service-worker-waiting-circle,
  .service-worker-installing-circle {
    position: relative;
    display: inline-block;
    /* Center the --sys-size-1 stack bar (left: var(--sys-size-3)) under the circle. */
    width: calc(2 * var(--sys-size-3) + var(--sys-size-1));
    height: calc(2 * var(--sys-size-3) + var(--sys-size-1));
    z-index: 10;
    margin-right: var(--sys-size-4);
    border-radius: var(--sys-shape-corner-full);
    border: var(--sys-size-1) solid var(--sys-color-token-subtle);
    align-self: baseline;
    /* The circle should not shrink, to avoid risking becoming invisible. */
    flex-shrink: 0;
  }

  .service-worker-active-circle {
    background-color: var(--sys-color-green-bright);
  }

  .service-worker-waiting-circle {
    background-color: var(--sys-color-yellow-bright);
  }

  .service-worker-installing-circle {
    background-color: var(--sys-color-cdt-base-container);
  }

  .service-worker-redundant-circle {
    background-color: var(--sys-color-neutral-bright);
  }

  .service-worker-subtitle {
    padding-left: var(--sys-size-7);
    line-height: var(--sys-typescale-body4-line-height);
    color: var(--sys-color-state-disabled);
  }

  .link {
    margin-left: var(--sys-size-4);
  }

  .service-worker-editor-with-button {
    align-items: baseline;
    display: flex;
  }

  .service-worker-notification-editor {
    border: var(--sys-size-1) solid var(--sys-color-divider);
    display: flex;
    flex: auto;
    margin-right: var(--sys-size-3);
    max-width: var(--sys-size-32);
    min-width: var(--sys-size-19);
  }

  .report-field-value-filename,
  .service-worker-client-string {
    max-width: var(--sys-size-32);
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .report-field-value-filename {
    display: contents;
  }

  .report-field-value-subtitle {
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .service-worker-client {
    display: flex;
  }

  .service-worker-client-focus-link {
    flex: none;
    margin-left: var(--sys-size-2);
    align-self: center;
  }

  .service-worker-notification-editor.source-code {
    /** Simulate CodeMirror that is shown above */
    padding: var(--sys-size-3);
  }

  :scope.service-worker-list {
    background-color: var(--sys-color-cdt-base-container);
    overflow: auto;
  }

  .service-workers-this-origin {
    flex-shrink: 0;
    flex-grow: 0;
  }

  .devtools-link {
    line-height: var(--sys-typescale-body4-line-height);
    align-self: center;
    padding: var(--sys-size-1);
  }

  button.link {
    padding: var(--sys-size-1);
  }

  button.link:focus-visible {
    background-color: inherit;
  }

  devtools-icon.error-icon {
    color: var(--sys-color-error-bright);
    height: var(--sys-size-7);
    margin-right: var(--sys-size-2);
    vertical-align: bottom;
    width: var(--sys-size-7);
  }

  .service-worker-toolbar {
    margin-left: var(--sys-size-4);
  }

  .report-field {
    display: flex;
    padding: var(--sys-size-3) 0;
  }

  .report-field-name {
    font: var(--sys-typescale-body5-medium);
    color: var(--sys-color-on-surface-subtle);
    flex: 0 0 var(--sys-size-21);
    text-align: left;
    white-space: pre-wrap;
  }

  .report-field-value {
    font: var(--sys-typescale-body4-regular);
    flex: auto;
    padding: 0 var(--sys-size-6);
    white-space: normal;
    user-select: text;
  }

  .service-worker-section {
    border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
    grid-column: 1 / 3;
    /* 12px section bottom spacing (--sys-size-6) minus 1px bottom border (--sys-size-1). */
    padding: 0 var(--sys-size-9) calc(var(--sys-size-6) - var(--sys-size-1)) var(--sys-size-9);
  }

  .service-worker-section-container {
    display: contents;
  }

  devtools-widget {
    display: block;
  }
}

/*# sourceURL=${import.meta.resolve("./serviceWorkersView.css")} */`;

// ../../front_end/panels/application/ServiceWorkerUpdateCycleView.ts
var ServiceWorkerUpdateCycleView_exports = {};
__export(ServiceWorkerUpdateCycleView_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW13,
  ServiceWorkerUpdateCycleView: () => ServiceWorkerUpdateCycleView,
  ServiceWorkerUpdateNames: () => ServiceWorkerUpdateNames
});
import * as i18n49 from "../../core/i18n/i18n.js";
import * as SDK22 from "../../core/sdk/sdk.js";
import * as UI26 from "../../ui/legacy/legacy.js";
import { html as html18, nothing as nothing12, render as render19 } from "../../ui/lit/lit.js";
import * as VisualLogging18 from "../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/application/serviceWorkerUpdateCycleView.css.js
var serviceWorkerUpdateCycleView_css_default = `/*
 * Copyright 2020 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  .service-worker-update-timing-table {
    border: var(--sys-size-1) solid var(--sys-color-divider);
    border-spacing: 0;
    padding-left: var(--sys-size-6);
    padding-right: var(--sys-size-6);
    line-height: initial;
    table-layout: auto;
    overflow: hidden;
  }

  .service-worker-update-timing-row {
    position: relative;
    height: var(--sys-size-9);
    overflow: hidden;
    min-width: var(--sys-size-19);
  }

  .service-worker-update-timing-bar {
    position: absolute;
    min-width: var(--sys-size-1);
    top: 0;
    bottom: 0;
  }

  .service-worker-update-timing-bar-clickable::before {
    user-select: none;
    mask-image: var(--image-file-triangle-right);
    float: left;
    width: var(--sys-size-7);
    height: var(--sys-size-7);
    margin-right: var(--sys-size-2);
    content: "";
    position: relative;
    background-color: var(--icon-default);
    transition: transform 200ms;
  }

  .service-worker-update-timing-bar-clickable {
    position: relative;
    left: calc(-1 * var(--sys-size-6));
  }

  .service-worker-update-timing-bar-clickable:focus-visible {
    background-color: var(--sys-color-state-focus-highlight);
    outline: var(--sys-size-2) solid var(--sys-color-state-focus-ring);
    outline-offset: calc(-1 * var(--sys-size-2));
  }

  .service-worker-update-timing-bar-clickable[aria-expanded="true"]::before {
    transform: rotate(90deg);
  }

  .service-worker-update-timing-bar-details-collapsed {
    display: none;
  }

  .service-worker-update-timing-bar-details-expanded {
    display: table-row;
  }

  .service-worker-update-timing-bar-details:focus-visible {
    background-color: var(--sys-color-state-focus-highlight);
  }

  .service-worker-update-timing-bar.activate {
    margin-block: auto;
    height: var(--sys-size-5);
    background-color: var(--sys-color-yellow-bright);
  }

  .service-worker-update-timing-bar.wait {
    margin-block: auto;
    height: var(--sys-size-5);
    background-color: var(--sys-color-purple-bright);
  }

  .service-worker-update-timing-bar.install {
    margin-block: auto;
    height: var(--sys-size-5);
    background-color: var(--sys-color-cyan-bright);
  }

  .service-worker-update-timing-table > tbody > tr > td {
    padding: var(--sys-size-3) 0;
    padding-right: var(--sys-size-5);
  }

  table.service-worker-update-timing-table > tbody > tr.service-worker-update-timing-table-header > td {
    border-top: var(--sys-size-3) solid transparent;
    color: var(--sys-color-token-subtle);
  }

  table.service-worker-update-timing-table > tbody > tr.service-worker-update-timing-bar-details > td:first-child {
    padding-left: var(--sys-size-6);
  }

  table.service-worker-update-timing-table > tbody > tr.service-worker-update-timeline > td:first-child {
    padding-left: var(--sys-size-6);
  }
}

/*# sourceURL=${import.meta.resolve("./serviceWorkerUpdateCycleView.css")} */`;

// ../../front_end/panels/application/ServiceWorkerUpdateCycleView.ts
var UIStrings25 = {
  /**
   * @description Table column header for the version column in the Service Worker update cycle table of the Application panel.
   */
  version: "Version",
  /**
   * @description Table column header for the update activity column in the Service Worker update cycle table of the Application panel. Update is a noun.
   */
  updateActivity: "Update activity",
  /**
   * @description Table column header for the timeline column in the Service Worker update cycle table of the Application panel.
   */
  timeline: "Timeline",
  /**
   * @description Details row text displaying the start time of a phase in the Service Worker update cycle table of the Application panel.
   * @example {2026-09-14T15:30:00.000Z} PH1
   */
  startTimeS: "Start time: {PH1}",
  /**
   * @description Details row text displaying the end time of a phase in the Service Worker update cycle table of the Application panel.
   * @example {2026-09-14T15:30:00.000Z} PH1
   */
  endTimeS: "End time: {PH1}"
};
var str_25 = i18n49.i18n.registerUIStrings("panels/application/ServiceWorkerUpdateCycleView.ts", UIStrings25);
var i18nString25 = i18n49.i18n.getLocalizedString.bind(void 0, str_25);
var DEFAULT_VIEW13 = (input, _output, target) => {
  let tableRows = nothing12;
  if (input.timeRanges.length > 0) {
    const startTimes = input.timeRanges.map((r) => r.start);
    const endTimes = input.timeRanges.map((r) => r.end);
    const startTime = startTimes.reduce((a, b) => Math.min(a, b));
    const endTime = endTimes.reduce((a, b) => Math.max(a, b));
    const scale = 100 / (endTime - startTime);
    tableRows = html18`${input.timeRanges.map((range) => {
      const phaseName = range.phase;
      const left = scale * (range.start - startTime);
      const right = scale * (endTime - range.end);
      const key = `${range.id}-${range.phase}`;
      const expanded = input.expandedRows.has(key);
      return html18`
        <tr class="service-worker-update-timeline" jslog=${VisualLogging18.treeItem("update-timeline").track({
        click: true,
        resize: true,
        keydown: "ArrowLeft|ArrowRight|ArrowUp|ArrowDown|Enter|Space"
      })}>
          <td class="service-worker-update-timing-bar-clickable" tabindex="0" role="button"
              aria-expanded=${expanded ? "true" : "false"}
              aria-label=${`#${range.id} ${phaseName}`}
              @focus=${input.onFocus}
              @keydown=${(e) => input.onKeydown(e, key)}
              @click=${(e) => input.onClick(e, key)}
              jslog=${VisualLogging18.expand("timing-info").track({ click: true })}>
            #${range.id}
          </td>
          <td>${phaseName}</td>
          <td>
            <div class="service-worker-update-timing-row">
              <span class="service-worker-update-timing-bar ${phaseName.toLowerCase()}"
                    style="left: ${left}%; right: ${right}%;">\u200B</span>
            </div>
          </td>
        </tr>
        <tr class="service-worker-update-timing-bar-details ${expanded ? "service-worker-update-timing-bar-details-expanded" : "service-worker-update-timing-bar-details-collapsed"}" tabindex="0">
          <td colspan="3"><span>${i18nString25(UIStrings25.startTimeS, { PH1: new Date(range.start).toISOString() })}</span></td>
        </tr>
        <tr class="service-worker-update-timing-bar-details ${expanded ? "service-worker-update-timing-bar-details-expanded" : "service-worker-update-timing-bar-details-collapsed"}" tabindex="0">
          <td colspan="3"><span>${i18nString25(UIStrings25.endTimeS, { PH1: new Date(range.end).toISOString() })}</span></td>
        </tr>
      `;
    })}`;
  }
  render19(html18`
    <style>${serviceWorkerUpdateCycleView_css_default}</style>
    <table class="service-worker-update-timing-table" jslog=${VisualLogging18.tree("update-timing-table")}>
      <tr class="service-worker-update-timing-table-header">
        <td>${i18nString25(UIStrings25.version)}</td>
        <td>${i18nString25(UIStrings25.updateActivity)}</td>
        <td>${i18nString25(UIStrings25.timeline)}</td>
      </tr>
      ${tableRows}
    </table>
  `, target);
};
var ServiceWorkerUpdateCycleView = class extends UI26.Widget.Widget {
  #registration;
  #rows;
  #selectedRowIndex;
  #expandedRows = /* @__PURE__ */ new Set();
  #view;
  constructor(element, view = DEFAULT_VIEW13) {
    super(element);
    this.#view = view;
    this.#rows = [];
    this.#selectedRowIndex = -1;
  }
  set registration(registration) {
    this.#registration = registration;
    this.requestUpdate();
  }
  get registration() {
    return this.#registration;
  }
  set registrationFingerprint(_fingerprint) {
    this.requestUpdate();
  }
  calculateServiceWorkerUpdateRanges() {
    function addRange(ranges, range) {
      if (range.start < Number.MAX_VALUE && range.start <= range.end) {
        ranges.push(range);
      }
    }
    function addNormalizedRanges(ranges, id, startInstallTime, endInstallTime, startActivateTime, endActivateTime, status) {
      addRange(ranges, { id, phase: "Install" /* INSTALL */, start: startInstallTime, end: endInstallTime });
      if (status === ServiceWorker.ServiceWorkerVersionStatus.Activating || status === ServiceWorker.ServiceWorkerVersionStatus.Activated || status === ServiceWorker.ServiceWorkerVersionStatus.Redundant) {
        addRange(ranges, {
          id,
          phase: "Wait" /* WAIT */,
          start: endInstallTime,
          end: startActivateTime
        });
        addRange(
          ranges,
          { id, phase: "Activate" /* ACTIVATE */, start: startActivateTime, end: endActivateTime }
        );
      }
    }
    function rangesForVersion(version) {
      let state = version.currentState;
      let endActivateTime = 0;
      let beginActivateTime = 0;
      let endInstallTime = 0;
      let beginInstallTime = 0;
      const currentStatus = state.status;
      if (currentStatus === ServiceWorker.ServiceWorkerVersionStatus.New) {
        return [];
      }
      while (state) {
        if (state.status === ServiceWorker.ServiceWorkerVersionStatus.Activated) {
          endActivateTime = state.lastUpdatedTimestamp;
        } else if (state.status === ServiceWorker.ServiceWorkerVersionStatus.Activating) {
          if (endActivateTime === 0) {
            endActivateTime = state.lastUpdatedTimestamp;
          }
          beginActivateTime = state.lastUpdatedTimestamp;
        } else if (state.status === ServiceWorker.ServiceWorkerVersionStatus.Installed) {
          endInstallTime = state.lastUpdatedTimestamp;
        } else if (state.status === ServiceWorker.ServiceWorkerVersionStatus.Installing) {
          if (endInstallTime === 0) {
            endInstallTime = state.lastUpdatedTimestamp;
          }
          beginInstallTime = state.lastUpdatedTimestamp;
        }
        state = state.previousState;
      }
      const ranges = [];
      addNormalizedRanges(
        ranges,
        version.id,
        beginInstallTime,
        endInstallTime,
        beginActivateTime,
        endActivateTime,
        currentStatus
      );
      return ranges;
    }
    if (!this.#registration) {
      return [];
    }
    const versions = this.#registration.versionsByMode();
    const modes = [
      SDK22.ServiceWorkerManager.ServiceWorkerVersion.Modes.ACTIVE,
      SDK22.ServiceWorkerManager.ServiceWorkerVersion.Modes.WAITING,
      SDK22.ServiceWorkerManager.ServiceWorkerVersion.Modes.INSTALLING,
      SDK22.ServiceWorkerManager.ServiceWorkerVersion.Modes.REDUNDANT
    ];
    for (const mode of modes) {
      const version = versions.get(mode);
      if (version) {
        const ranges = rangesForVersion(version);
        return ranges;
      }
    }
    return [];
  }
  performUpdate() {
    const timeRanges = this.calculateServiceWorkerUpdateRanges();
    const input = {
      timeRanges,
      expandedRows: this.#expandedRows,
      onFocus: this.#onFocus.bind(this),
      onKeydown: this.#onKeydown.bind(this),
      onClick: this.#onClick.bind(this)
    };
    this.#view(input, this, this.contentElement);
    this.#rows = Array.from(this.contentElement.querySelectorAll(".service-worker-update-timeline"));
    if (this.#selectedRowIndex >= this.#rows.length) {
      this.#selectedRowIndex = -1;
    }
  }
  #toggle(key, expanded) {
    if (expanded) {
      this.#expandedRows.delete(key);
    } else {
      this.#expandedRows.add(key);
    }
    this.requestUpdate();
  }
  #onFocus(event) {
    const target = event.target;
    if (!target) {
      return;
    }
    const tr = target.parentElement;
    if (!tr) {
      return;
    }
    this.#selectedRowIndex = this.#rows.indexOf(tr);
  }
  #onKeydown(event, key) {
    if (!event.target) {
      return;
    }
    const keyboardEvent = event;
    const expanded = this.#expandedRows.has(key);
    if (keyboardEvent.key === "Enter" || keyboardEvent.key === " ") {
      this.#toggle(key, expanded);
      event.preventDefault();
      return;
    }
    if (!expanded && keyboardEvent.key === "ArrowRight" || expanded && keyboardEvent.key === "ArrowLeft") {
      this.#toggle(key, expanded);
      event.preventDefault();
      return;
    }
    if (keyboardEvent.key === "ArrowDown") {
      if (this.#selectedRowIndex >= 0) {
        this.#selectNextRow();
      } else {
        this.#selectFirstRow();
      }
      event.preventDefault();
    }
    if (keyboardEvent.key === "ArrowUp") {
      if (this.#selectedRowIndex >= 0) {
        this.#selectPreviousRow();
      } else {
        this.#selectLastRow();
      }
      event.preventDefault();
    }
  }
  #focusRow(row) {
    row.cells[0].focus();
  }
  #blurRow(row) {
    row.cells[0].blur();
  }
  #selectFirstRow() {
    if (this.#rows.length === 0) {
      return;
    }
    this.#selectedRowIndex = 0;
    this.#focusRow(this.#rows[0]);
  }
  #selectLastRow() {
    if (this.#rows.length === 0) {
      return;
    }
    this.#selectedRowIndex = this.#rows.length - 1;
    this.#focusRow(this.#rows[this.#selectedRowIndex]);
  }
  #selectNextRow() {
    if (this.#rows.length === 0) {
      return;
    }
    const previousRowIndex = this.#selectedRowIndex;
    this.#selectedRowIndex++;
    if (this.#selectedRowIndex >= this.#rows.length) {
      this.#selectedRowIndex = 0;
    }
    this.#blurRow(this.#rows[previousRowIndex]);
    this.#focusRow(this.#rows[this.#selectedRowIndex]);
  }
  #selectPreviousRow() {
    if (this.#rows.length === 0) {
      return;
    }
    const previousRowIndex = this.#selectedRowIndex;
    this.#selectedRowIndex--;
    if (this.#selectedRowIndex < 0) {
      this.#selectedRowIndex = this.#rows.length - 1;
    }
    this.#blurRow(this.#rows[previousRowIndex]);
    this.#focusRow(this.#rows[this.#selectedRowIndex]);
  }
  #onClick(event, key) {
    const expanded = this.#expandedRows.has(key);
    this.#toggle(key, expanded);
    event.preventDefault();
  }
};
var ServiceWorkerUpdateNames = /* @__PURE__ */ ((ServiceWorkerUpdateNames2) => {
  ServiceWorkerUpdateNames2["INSTALL"] = "Install";
  ServiceWorkerUpdateNames2["WAIT"] = "Wait";
  ServiceWorkerUpdateNames2["ACTIVATE"] = "Activate";
  return ServiceWorkerUpdateNames2;
})(ServiceWorkerUpdateNames || {});

// ../../front_end/panels/application/ServiceWorkersView.ts
var UIStrings26 = {
  /**
   * @description Section header for Service Worker registrations from other origins in the Service Workers view of the Application panel.
   */
  serviceWorkersFromOtherOrigins: "Service Workers from other origins",
  /**
   * @description Label text for the update on reload checkbox in the Service Workers view of the Application panel.
   */
  updateOnReload: "Update on reload",
  /**
   * @description Tooltip text for the update on reload setting in the Service Workers view of the Application panel.
   */
  onPageReloadForceTheService: "On page reload, force the `Service Worker` to update, and activate it",
  /**
   * @description Label text for the bypass for network checkbox in the Service Workers view of the Application panel.
   */
  bypassForNetwork: "Bypass for network",
  /**
   * @description Tooltip text for the bypass for network setting in the Service Workers view of the Application panel.
   */
  bypassTheServiceWorkerAndLoad: "Bypass the `Service Worker` and load resources from the network",
  /**
   * @description Aria label for a Service Worker registration section in the Service Workers view of the Application panel.
   * @example {https://example.com} PH1
   */
  serviceWorkerForS: "`Service Worker` for {PH1}",
  /**
   * @description Default text for the test push message input in the Service Workers view of the Application panel.
   */
  testPushMessageFromDevtools: "Test push message from DevTools",
  /**
   * @description Button label and tooltip to view Service Worker network requests in the Network panel.
   */
  networkRequests: "Network requests",
  /**
   * @description Button label and tooltip to update a Service Worker registration in the Service Workers view of the Application panel.
   */
  update: "Update",
  /**
   * @description Tooltip text for the unregister button in the Service Workers view of the Application panel.
   */
  unregisterServiceWorker: "Unregister Service Worker",
  /**
   * @description Button label to unregister a Service Worker in the Service Workers view of the Application panel.
   */
  unregister: "Unregister",
  /**
   * @description Field label for the Service Worker script source in the Service Workers view of the Application panel.
   */
  source: "Source",
  /**
   * @description Field label for the Service Worker status in the Service Workers view of the Application panel.
   */
  status: "Status",
  /**
   * @description Field label for the controlled clients of a Service Worker in the Service Workers view of the Application panel.
   */
  clients: "Clients",
  /**
   * @description Field label and button text for sending a test push message in the Service Workers view of the Application panel.
   */
  pushString: "Push",
  /**
   * @description Placeholder text and aria label for the push data input field in the Service Workers view of the Application panel.
   */
  pushData: "Push data",
  /**
   * @description Field label and button text for dispatching a sync event in the Service Workers view of the Application panel.
   */
  syncString: "Sync",
  /**
   * @description Placeholder text and aria label for the sync tag input field in the Service Workers view of the Application panel.
   */
  syncTag: "Sync tag",
  /**
   * @description Field label and button text for dispatching a periodic sync event in the Service Workers view of the Application panel.
   */
  periodicSync: "Periodic sync",
  /**
   * @description Placeholder text and aria label for the periodic sync tag input field in the Service Workers view of the Application panel.
   */
  periodicSyncTag: "Periodic sync tag",
  /**
   * @description Aria label for the link to show registration errors in the Console panel.
   * @example {3} PH1
   */
  sRegistrationErrors: "{PH1} registration errors",
  /**
   * @description Date and time when a Service Worker version update was received in the Service Workers view of the Application panel.
   * @example {7/3/2019, 3:38:37 PM} PH1
   */
  receivedS: "Received {PH1}",
  /**
   * @description Field label for Service Worker router rules in the Service Workers view of the Application panel.
   */
  routers: "Routers",
  /**
   * @description Title for a deleted Service Worker registration in the Service Workers view of the Application panel.
   * @example {https://example.com} PH1
   */
  sDeleted: "{PH1} - deleted",
  /**
   * @description Status text for an activated Service Worker version in the Service Workers view of the Application panel.
   * @example {1} PH1
   * @example {running} PH2
   */
  sActivatedAndIsS: "#{PH1} activated and is {PH2}",
  /**
   * @description Button label to stop a running Service Worker in the Service Workers view of the Application panel.
   */
  stopString: "Stop",
  /**
   * @description Button label to start a stopped Service Worker in the Service Workers view of the Application panel.
   */
  startString: "Start",
  /**
   * @description Status text indicating that a Service Worker version is redundant in the Service Workers view of the Application panel.
   * @example {2} PH1
   */
  sIsRedundant: "#{PH1} is redundant",
  /**
   * @description Status text indicating that a Service Worker version is waiting to activate in the Service Workers view of the Application panel.
   * @example {2} PH1
   */
  sWaitingToActivate: "#{PH1} waiting to activate",
  /**
   * @description Status text indicating that a Service Worker version is trying to install in the Service Workers view of the Application panel.
   * @example {2} PH1
   */
  sTryingToInstall: "#{PH1} trying to install",
  /**
   * @description Field label for the update cycle timeline in the Service Workers view of the Application panel. Update is a noun.
   */
  updateCycle: "Update cycle",
  /**
   * @description Text displaying the worker client URL in the Service Workers view of the Application panel.
   * @example {https://example.com} PH1
   */
  workerS: "Worker: {PH1}",
  /**
   * @description Tooltip text for the button to focus a client page in the Service Workers view of the Application panel.
   */
  focus: "Focus",
  /**
   * @description Link text to view all Service Worker registrations on chrome://serviceworker-internals in the Application panel.
   */
  seeAllRegistrations: "See all registrations"
};
var str_26 = i18n51.i18n.registerUIStrings("panels/application/ServiceWorkersView.ts", UIStrings26);
var i18nString26 = i18n51.i18n.getLocalizedString.bind(void 0, str_26);
var { until } = Directives8;
var { widget: widget11 } = UI27.Widget;
var { bindToSetting: bindToSetting2 } = UI27.UIUtils;
function renderToolbar2() {
  const updateOnReloadSetting = Common17.Settings.Settings.instance().createSetting("service-worker-update-on-reload", false);
  const bypassServiceWorkerSetting = Common17.Settings.Settings.instance().createSetting("bypass-service-worker", false);
  return html19`<devtools-toolbar class="service-worker-toolbar">
    ${MobileThrottling.ThrottlingManager.throttlingManager().createOfflineToolbarCheckbox().element}
    <devtools-checkbox title=${i18nString26(UIStrings26.onPageReloadForceTheService)}
                       ${bindToSetting2(updateOnReloadSetting)}>
      ${i18nString26(UIStrings26.updateOnReload)}
    </devtools-checkbox>
    <devtools-checkbox title=${i18nString26(UIStrings26.bypassTheServiceWorkerAndLoad)}
                       ${bindToSetting2(bypassServiceWorkerSetting)}>
      ${i18nString26(UIStrings26.bypassForNetwork)}
     </devtools-checkbox>
  </devtools-toolbar>`;
}
function renderOthersOriginView() {
  return html19`<div class="service-workers-other-origin"
                   jslog=${VisualLogging19.section("other-origin")}>
    <devtools-report>
      <devtools-report-section-header>
         ${i18nString26(UIStrings26.serviceWorkersFromOtherOrigins)}
      </devtools-report-section-header>
      <div class="service-worker-section">
         <devtools-link href="chrome://serviceworker-internals"
                        jslogcontext="view-all"
                        .allowPrivileged=${true}>
           ${i18nString26(UIStrings26.seeAllRegistrations)}
         </devtools-link>
      </div>
    </devtools-report>
  </div>`;
}
function getTimeStamp(registration) {
  const versions = registration.versionsByMode();
  let timestamp = 0;
  const active = versions.get(SDK23.ServiceWorkerManager.ServiceWorkerVersion.Modes.ACTIVE);
  const installing = versions.get(SDK23.ServiceWorkerManager.ServiceWorkerVersion.Modes.INSTALLING);
  const waiting = versions.get(SDK23.ServiceWorkerManager.ServiceWorkerVersion.Modes.WAITING);
  const redundant = versions.get(SDK23.ServiceWorkerManager.ServiceWorkerVersion.Modes.REDUNDANT);
  if (active) {
    timestamp = active.scriptResponseTime;
  } else if (waiting) {
    timestamp = waiting.scriptResponseTime;
  } else if (installing) {
    timestamp = installing.scriptResponseTime;
  } else if (redundant) {
    timestamp = redundant.scriptResponseTime;
  }
  return timestamp || 0;
}
function renderOriginReport(input) {
  if (!input.canManageServiceWorkers) {
    return nothing13;
  }
  const sortedSections = [...input.sections];
  sortedSections.sort((a, b) => {
    const aTimestamp = getTimeStamp(a.registration);
    const bTimestamp = getTimeStamp(b.registration);
    return bTimestamp - aTimestamp;
  });
  return html19`<div class="service-workers-this-origin" jslog=${VisualLogging19.section("this-origin")}>
    <devtools-report .data=${{ reportTitle: i18n51.i18n.lockedString("Service workers") }}>
      <div class="service-worker-toolbar" slot="toolbar">${renderToolbar2()}</div>
      ${sortedSections.map((section9) => html19`<devtools-widget class="service-worker-section-container" ${widget11(Section, { section: section9 })}></devtools-widget>`)}
    </devtools-report>
  </div>`;
}
var DEFAULT_VIEW14 = (input, _output, target) => {
  render20(
    html19`
    <style>${serviceWorkersView_css_default}</style>
    <!-- This Origin Report -->
    ${renderOriginReport(input)}
    ${renderOthersOriginView()}`,
    target,
    {
      container: {
        classes: [
          "service-worker-list",
          input.sections.length > 0 ? "service-worker-has-current" : "service-worker-list-empty"
        ],
        attributes: { jslog: `${VisualLogging19.pane("service-workers")}` }
      }
    }
  );
};
var throttleDisabledForDebugging = false;
var setThrottleDisabledForDebugging = (enable) => {
  throttleDisabledForDebugging = enable;
};
var ServiceWorkersView = class extends UI27.Widget.VBox {
  #sections;
  #manager;
  #securityOriginManager;
  #eventListeners;
  #output = void 0;
  #view;
  constructor(view = DEFAULT_VIEW14) {
    super({
      useShadowDom: true
    });
    this.#view = view;
    this.#sections = /* @__PURE__ */ new Map();
    this.#manager = null;
    this.#securityOriginManager = null;
    this.#eventListeners = /* @__PURE__ */ new Map();
    SDK23.TargetManager.TargetManager.instance().observeModels(SDK23.ServiceWorkerManager.ServiceWorkerManager, this);
  }
  wasShown() {
    super.wasShown();
    this.requestUpdate();
  }
  async performUpdate() {
    if (this.#manager) {
      for (const registration of this.#manager.registrations().values()) {
        const isCurrent = this.#isOriginCurrent(registration.securityOrigin);
        if (isCurrent && !this.#sections.has(registration)) {
          this.#sections.set(registration, { manager: this.#manager, registration });
        } else if (!isCurrent && this.#sections.has(registration)) {
          this.#sections.delete(registration);
        }
      }
    }
    const input = {
      canManageServiceWorkers: this.#manager !== null,
      sections: Array.from(this.#sections.values()).map((data) => ({ ...data }))
    };
    this.#view(input, this.#output, this.contentElement);
  }
  modelAdded(serviceWorkerManager) {
    if (serviceWorkerManager.target() !== SDK23.TargetManager.TargetManager.instance().primaryPageTarget()) {
      return;
    }
    this.#manager = serviceWorkerManager;
    this.#securityOriginManager = serviceWorkerManager.target().model(SDK23.SecurityOriginManager.SecurityOriginManager);
    for (const registration of this.#manager.registrations().values()) {
      this.#updateRegistration(registration);
    }
    this.#eventListeners.set(serviceWorkerManager, [
      this.#manager.addEventListener(
        SDK23.ServiceWorkerManager.Events.REGISTRATION_UPDATED,
        this.#registrationUpdated,
        this
      ),
      this.#manager.addEventListener(
        SDK23.ServiceWorkerManager.Events.REGISTRATION_DELETED,
        this.#registrationDeleted,
        this
      ),
      this.#securityOriginManager.addEventListener(
        SDK23.SecurityOriginManager.Events.SecurityOriginAdded,
        this.requestUpdate,
        this
      ),
      this.#securityOriginManager.addEventListener(
        SDK23.SecurityOriginManager.Events.SecurityOriginRemoved,
        this.requestUpdate,
        this
      )
    ]);
  }
  modelRemoved(serviceWorkerManager) {
    if (!this.#manager || this.#manager !== serviceWorkerManager) {
      return;
    }
    Common17.EventTarget.removeEventListeners(this.#eventListeners.get(serviceWorkerManager) || []);
    this.#eventListeners.delete(serviceWorkerManager);
    this.#manager = null;
    this.#securityOriginManager = null;
  }
  #registrationUpdated(event) {
    this.#updateRegistration(event.data);
    this.#gcRegistrations();
  }
  #gcRegistrations() {
    if (!this.#manager || !this.#securityOriginManager) {
      return;
    }
    let hasNonDeletedRegistrations = false;
    const securityOrigins = new Set(this.#securityOriginManager.securityOrigins());
    for (const registration of this.#manager.registrations().values()) {
      if (!securityOrigins.has(registration.securityOrigin) && !this.#isRegistrationVisible(registration)) {
        continue;
      }
      if (!registration.canBeRemoved()) {
        hasNonDeletedRegistrations = true;
        break;
      }
    }
    if (!hasNonDeletedRegistrations) {
      return;
    }
    for (const registration of this.#manager.registrations().values()) {
      const visible = securityOrigins.has(registration.securityOrigin) || this.#isRegistrationVisible(registration);
      if (!visible && registration.canBeRemoved()) {
        this.#removeRegistrationFromList(registration);
      }
    }
  }
  #isOriginCurrent(origin) {
    if (this.#securityOriginManager && (this.#securityOriginManager.securityOrigins().includes(origin) || this.#securityOriginManager.unreachableMainSecurityOrigin() === origin)) {
      return true;
    }
    return false;
  }
  #updateRegistration(registration, skipUpdate) {
    if (!this.#manager) {
      return;
    }
    let sectionData = this.#sections.get(registration);
    if (!sectionData) {
      if (!this.#isOriginCurrent(registration.securityOrigin)) {
        return;
      }
      sectionData = { manager: this.#manager, registration };
      this.#sections.set(registration, sectionData);
    }
    if (skipUpdate) {
      return;
    }
    this.requestUpdate();
  }
  #registrationDeleted(event) {
    this.#removeRegistrationFromList(event.data);
  }
  #removeRegistrationFromList(registration, skipVisibilityUpdate = false) {
    this.#sections.delete(registration);
    if (!skipVisibilityUpdate) {
      this.requestUpdate();
    }
  }
  #isRegistrationVisible(registration) {
    if (!registration.scopeURL) {
      return true;
    }
    return false;
  }
};
function renderHeaderButtons(input) {
  return html19`
    <devtools-button .data=${{
    variant: Buttons11.Button.Variant.TEXT,
    title: i18nString26(UIStrings26.networkRequests),
    jslogContext: "show-network-requests"
  }}
        .disabled=${input.isDeleted}
        @click=${input.onNetworkRequests}>
      ${i18nString26(UIStrings26.networkRequests)}
    </devtools-button>
    <devtools-button .data=${{
    variant: Buttons11.Button.Variant.TEXT,
    title: i18nString26(UIStrings26.update),
    jslogContext: "update"
  }}
        .disabled=${input.isDeleted}
        @click=${input.onUpdate}>
      ${i18nString26(UIStrings26.update)}
    </devtools-button>
    <devtools-button .data=${{
    variant: Buttons11.Button.Variant.TEXT,
    title: i18nString26(UIStrings26.unregisterServiceWorker),
    jslogContext: "unregister"
  }}
        .disabled=${input.isDeleted}
        @click=${input.onUnregister}>
      ${i18nString26(UIStrings26.unregister)}
    </devtools-button>`;
}
function renderSyncNotificationField(label, initialValue, placeholder, callback, jslogContext) {
  return html19`
    <div class="report-field">
    <div class="report-field-name">${label}</div>
      <div class="report-field-value">
      <form class="service-worker-editor-with-button" @submit=${(e) => {
    const { editor } = e.target;
    callback(editor.value || "");
    e.consume(true);
  }}>
        <input name="editor" class="source-code service-worker-notification-editor harmony-input" type="text"
          .value=${initialValue}
          placeholder=${placeholder}
          aria-label=${label}
          .spellcheck=${false}
          jslog=${VisualLogging19.textField().track({ change: true }).context(jslogContext)}
        >
        <devtools-button .data=${{
    type: "submit",
    variant: Buttons11.Button.Variant.OUTLINED,
    jslogContext
  }}>
          ${label}
        </devtools-button>
      </form>
      </div>
    </div>`;
}
function renderVersion(icon, label, content = nothing13) {
  return html19`
    <div class="service-worker-version">
      <div class=${icon}></div>
      <span class="service-worker-version-string" role="alert" aria-live="polite">
        ${label}
      </span>
      ${content}
    </div>`;
}
function renderClientsField(input, version) {
  if (!version?.controlledClients?.length) {
    return html19`<div class="report-field">
      <div class="report-field-name">${i18nString26(UIStrings26.clients)}</div>
      <div class="report-field-value"></div>
    </div>`;
  }
  return html19`<div class="report-field">
      <div class="report-field-name">${i18nString26(UIStrings26.clients)}</div>
      <div class="report-field-value">
      ${version.controlledClients.map((client) => html19`
        <div class="service-worker-client">
          ${until(input.renderClientInfo(client))}
       </div>`)}
    </div>
  </div>`;
}
function renderSourceField(input, version) {
  if (!version) {
    return html19`<div class="report-field">
      <div class="report-field-name">${i18nString26(UIStrings26.source)}</div>
      <div class="report-field-value"></div>
    </div>`;
  }
  const fileName = Common17.ParsedURL.ParsedURL.extractName(version.scriptURL);
  return html19`<div class="report-field">
    <div class="report-field-name">${i18nString26(UIStrings26.source)}</div>
    <div class="report-field-value">
      <div class="report-field-value-filename">
        ${Components3.Linkifier.Linkifier.renderLinkifiedUrl(version.scriptURL, {
    text: fileName,
    tabStop: true,
    jslogContext: "source-location"
  })}
        ${input.errorsLength ? html19`
          <button
              class="devtools-link link"
              tabindex="0"
              aria-label=${i18nString26(UIStrings26.sRegistrationErrors, { PH1: input.errorsLength })}
              @click=${() => Common17.Console.Console.instance().show()}>
            <devtools-icon name="cross-circle-filled" class="error-icon">
            </devtools-icon>
            ${input.errorsLength}
          </button>` : nothing13}
      </div>
      ${version.scriptResponseTime !== void 0 ? html19`
        <div class="report-field-value-subtitle">
          ${i18nString26(UIStrings26.receivedS, { PH1: new Date(version.scriptResponseTime * 1e3).toLocaleString() })}
        </div>
      ` : nothing13}
    </div>
  </div>`;
}
function renderStatusField(input, active, waiting, installing, redundant) {
  return html19`<div class="report-field">
    <div class="report-field-name">${i18nString26(UIStrings26.status)}</div>
    <div class="report-field-value">
      <div class="service-worker-version-stack">
        <div class="service-worker-version-stack-bar"></div>
        ${active ? renderVersion(
    "service-worker-active-circle",
    i18nString26(UIStrings26.sActivatedAndIsS, {
      PH1: active.id,
      PH2: SDK23.ServiceWorkerManager.ServiceWorkerVersion.RunningStatus[active.currentState.runningStatus]()
    }),
    active.isRunning() || active.isStarting() ? html19`
              <devtools-button .data=${{ jslogContext: "stop", variant: Buttons11.Button.Variant.OUTLINED }}
                              @click=${() => input.onStop(active.id)}>
                  ${i18nString26(UIStrings26.stopString)}
              </devtools-button>` : active.isStartable() ? html19`
              <devtools-button .data=${{ jslogContext: "start", variant: Buttons11.Button.Variant.OUTLINED }}
                              @click=${input.onStart}>
                  ${i18nString26(UIStrings26.startString)}
              </devtools-button>` : nothing13
  ) : redundant ? renderVersion(
    "service-worker-redundant-circle",
    i18nString26(UIStrings26.sIsRedundant, { PH1: redundant.id })
  ) : nothing13}
        ${waiting ? renderVersion(
    "service-worker-waiting-circle",
    i18nString26(UIStrings26.sWaitingToActivate, { PH1: waiting.id }),
    html19`
              <devtools-button .data=${{
      jslogContext: "skip-waiting",
      title: i18n51.i18n.lockedString("skipWaiting"),
      variant: Buttons11.Button.Variant.OUTLINED
    }}
                  @click=${input.onSkipWaiting}>
                ${i18n51.i18n.lockedString("skipWaiting")}
              </devtools-button>
              ${waiting.scriptResponseTime !== void 0 ? html19`
                <div class="service-worker-subtitle">
                  ${i18nString26(UIStrings26.receivedS, { PH1: new Date(waiting.scriptResponseTime * 1e3).toLocaleString() })}
                </div>
              ` : nothing13}
          `
  ) : nothing13}
        ${installing ? renderVersion(
    "service-worker-installing-circle",
    i18nString26(UIStrings26.sTryingToInstall, { PH1: installing.id }),
    installing.scriptResponseTime !== void 0 ? html19`
            <div class="service-worker-subtitle">
              ${i18nString26(UIStrings26.receivedS, { PH1: new Date(installing.scriptResponseTime * 1e3).toLocaleString() })}
            </div>` : nothing13
  ) : nothing13}
      </div>
    </div>
  </div>`;
}
function renderUpdateCycleField(input) {
  return html19`
    <div class="report-field">
      <div class="report-field-name">${i18nString26(UIStrings26.updateCycle)}</div>
      <div class="report-field-value">
        ${widget11(ServiceWorkerUpdateCycleView, {
    registration: input.registration,
    registrationFingerprint: input.registration.fingerprint()
  })}
      </div>
    </div>`;
}
function renderRouterField(input) {
  const active = input.activeVersion;
  const title = i18nString26(UIStrings26.routers);
  if (active?.routerRules && active.routerRules.length > 0) {
    return html19`
      <div class="report-field">
        <div class="report-field-name">${title}</div>
        <div class="report-field-value">
          ${widget11(ApplicationComponents11.ServiceWorkerRouterView.ServiceWorkerRouterView, { rules: active.routerRules })}
        </div>
      </div>`;
  }
  return nothing13;
}
var DEFAULT_SECTION_VIEW = (input, _output, target) => {
  render20(html19`
      <style>${serviceWorkersView_css_default}</style>
      <devtools-report-section-header role="heading" aria-level="2"
              aria-label=${i18nString26(UIStrings26.serviceWorkerForS, { PH1: input.title })}>
        <span style="flex: 1 1 auto">${input.title}</span>
        ${renderHeaderButtons(input)}
      </devtools-report-section-header>
      <div class="service-worker-section" jslog=${VisualLogging19.section("service-worker")}>
         ${renderSourceField(input, input.activeVersion ?? input.redundantVersion)}
         ${renderStatusField(input, input.activeVersion, input.waitingVersion, input.installingVersion, input.redundantVersion)}
         ${renderClientsField(input, input.activeVersion ?? input.redundantVersion)}
         ${renderSyncNotificationField(
    i18nString26(UIStrings26.pushString),
    input.pushData,
    i18nString26(UIStrings26.pushData),
    input.onPush,
    "push-message"
  )}
         ${renderSyncNotificationField(
    i18nString26(UIStrings26.syncString),
    input.syncTag,
    i18nString26(UIStrings26.syncTag),
    input.onSync,
    "sync-tag"
  )}
         ${renderSyncNotificationField(
    i18nString26(UIStrings26.periodicSync),
    input.periodicSyncTag,
    i18nString26(UIStrings26.periodicSyncTag),
    input.onPeriodicSync,
    "periodic-sync-tag"
  )}
         ${renderUpdateCycleField(input)}
         ${renderRouterField(input)}
      </div>
  `, target);
};
var Section = class extends UI27.Widget.VBox {
  #manager;
  registration;
  #sectionInternal;
  #fingerprint;
  #pushNotificationDataSetting;
  #syncTagNameSetting;
  #periodicSyncTagNameSetting;
  #clientInfoCache;
  #throttler;
  #view;
  constructor(element, view = DEFAULT_SECTION_VIEW) {
    super(element);
    this.#fingerprint = null;
    this.#clientInfoCache = /* @__PURE__ */ new Map();
    this.#throttler = new Common17.Throttler.Throttler(500);
    this.#view = view;
  }
  set section(data) {
    const registrationChanged = !this.registration || this.registration !== data.registration;
    this.#sectionInternal = data;
    this.#manager = data.manager;
    this.registration = data.registration;
    if (!this.#pushNotificationDataSetting) {
      this.#pushNotificationDataSetting = Common17.Settings.Settings.instance().createLocalSetting(
        "push-data",
        i18nString26(UIStrings26.testPushMessageFromDevtools)
      );
      this.#syncTagNameSetting = Common17.Settings.Settings.instance().createLocalSetting("sync-tag-name", "test-tag-from-devtools");
      this.#periodicSyncTagNameSetting = Common17.Settings.Settings.instance().createLocalSetting("periodic-sync-tag-name", "test-tag-from-devtools");
    }
    if (registrationChanged) {
      this.#clientInfoCache.clear();
    }
  }
  get section() {
    return this.#sectionInternal;
  }
  getTitle() {
    const scopeURL = this.registration.scopeURL;
    return this.registration.isDeleted ? i18nString26(UIStrings26.sDeleted, { PH1: scopeURL }) : scopeURL;
  }
  requestUpdate() {
    if (throttleDisabledForDebugging) {
      super.requestUpdate();
      return;
    }
    void this.#throttler.schedule(() => {
      super.requestUpdate();
      return Promise.resolve();
    });
  }
  performUpdate() {
    const fingerprint = this.registration.fingerprint();
    if (fingerprint === this.#fingerprint) {
      return Promise.resolve();
    }
    this.#fingerprint = fingerprint;
    const versions = this.registration.versionsByMode();
    const active = versions.get(SDK23.ServiceWorkerManager.ServiceWorkerVersion.Modes.ACTIVE);
    const waiting = versions.get(SDK23.ServiceWorkerManager.ServiceWorkerVersion.Modes.WAITING);
    const installing = versions.get(SDK23.ServiceWorkerManager.ServiceWorkerVersion.Modes.INSTALLING);
    const redundant = versions.get(SDK23.ServiceWorkerManager.ServiceWorkerVersion.Modes.REDUNDANT);
    const title = this.getTitle();
    const input = {
      title,
      isDeleted: this.registration.isDeleted,
      errorsLength: this.registration.errors?.length ?? 0,
      pushData: this.#pushNotificationDataSetting.get(),
      syncTag: this.#syncTagNameSetting.get(),
      periodicSyncTag: this.#periodicSyncTagNameSetting.get(),
      registration: this.registration,
      activeVersion: active,
      waitingVersion: waiting,
      installingVersion: installing,
      redundantVersion: redundant,
      renderClientInfo: this.#renderClientInfo.bind(this),
      onNetworkRequests: this.#networkRequestsClicked.bind(this),
      onUpdate: this.#updateButtonClicked.bind(this),
      onUnregister: this.#unregisterButtonClicked.bind(this),
      onPush: this.#push.bind(this),
      onSync: this.#sync.bind(this),
      onPeriodicSync: this.#periodicSync.bind(this),
      onStop: this.#stopButtonClicked.bind(this),
      onStart: this.#startButtonClicked.bind(this),
      onSkipWaiting: this.#skipButtonClicked.bind(this)
    };
    this.#view(input, void 0, this.contentElement);
    return Promise.resolve();
  }
  #unregisterButtonClicked() {
    this.#manager.deleteRegistration(this.registration.id);
  }
  #updateButtonClicked() {
    void this.#manager.updateRegistration(this.registration.id);
  }
  #networkRequestsClicked() {
    void Common17.Revealer.reveal(NetworkForward2.UIFilter.UIRequestFilter.filters([
      {
        filterType: NetworkForward2.UIFilter.FilterType.Is,
        filterValue: NetworkForward2.UIFilter.IsFilterType.SERVICE_WORKER_INTERCEPTED
      }
    ]));
    Host2.userMetrics.actionTaken(Host2.UserMetrics.Action.ServiceWorkerNetworkRequestClicked);
  }
  #push(data) {
    this.#pushNotificationDataSetting.set(data);
    void this.#manager.deliverPushMessage(this.registration.id, data);
  }
  #sync(tag) {
    this.#syncTagNameSetting.set(tag);
    void this.#manager.dispatchSyncEvent(this.registration.id, tag, true);
  }
  #periodicSync(tag) {
    this.#periodicSyncTagNameSetting.set(tag);
    void this.#manager.dispatchPeriodicSyncEvent(this.registration.id, tag);
  }
  async #renderClientInfo(clientId) {
    let targetInfo = this.#clientInfoCache.get(clientId);
    if (!targetInfo) {
      const response = await this.#manager.target().targetAgent().invoke_getTargetInfo({ targetId: clientId });
      if (!response.targetInfo) {
        return nothing13;
      }
      targetInfo = response.targetInfo;
      this.#clientInfoCache.set(clientId, targetInfo);
    }
    if (targetInfo.type !== "page" && targetInfo.type !== "iframe") {
      return html19`<span class="service-worker-client-string">
        ${i18nString26(UIStrings26.workerS, { PH1: targetInfo.url })}
      </span>`;
    }
    return html19`
      <span class="service-worker-client-string">${targetInfo.url}</span>
      <devtools-button
        .data=${{
      iconName: "select-element",
      variant: Buttons11.Button.Variant.ICON,
      size: Buttons11.Button.Size.SMALL,
      title: i18nString26(UIStrings26.focus),
      jslogContext: "client-focus"
    }}
        class="service-worker-client-focus-link"
        @click=${this.#activateTarget.bind(this, targetInfo.targetId)}
      ></devtools-button>`;
  }
  #activateTarget(targetId) {
    void this.#manager.target().targetAgent().invoke_activateTarget({ targetId });
  }
  #startButtonClicked() {
    void this.#manager.startWorker(this.registration.scopeURL);
  }
  #skipButtonClicked() {
    void this.#manager.skipWaiting(this.registration.scopeURL);
  }
  #stopButtonClicked(versionId) {
    void this.#manager.stopWorker(versionId);
  }
};

// ../../front_end/panels/application/StorageBucketsTreeElement.ts
var StorageBucketsTreeElement_exports = {};
__export(StorageBucketsTreeElement_exports, {
  StorageBucketsTreeElement: () => StorageBucketsTreeElement,
  StorageBucketsTreeParentElement: () => StorageBucketsTreeParentElement,
  i18nString: () => i18nString27
});
import * as i18n53 from "../../core/i18n/i18n.js";
import * as SDK24 from "../../core/sdk/sdk.js";
import { createIcon as createIcon7 } from "../../ui/kit/kit.js";
import { StorageMetadataView as StorageMetadataView5 } from "./components/components.js";
var UIStrings27 = {
  /**
   * @description Label for the storage buckets tree element in the Application panel sidebar.
   */
  storageBuckets: "Storage buckets",
  /**
   * @description Empty state title in the Application panel when no storage buckets are detected.
   */
  noStorageBuckets: "No storage buckets detected",
  /**
   * @description Empty state description in the Application panel describing the storage buckets view.
   */
  storageBucketsDescription: "On this page you can view and delete storage buckets, and their associated `Storage APIs`"
};
var str_27 = i18n53.i18n.registerUIStrings("panels/application/StorageBucketsTreeElement.ts", UIStrings27);
var i18nString27 = i18n53.i18n.getLocalizedString.bind(void 0, str_27);
var StorageBucketsTreeParentElement = class extends ExpandableApplicationPanelTreeElement {
  #bucketTreeElements = /* @__PURE__ */ new Set();
  constructor(storagePanel) {
    super(
      storagePanel,
      i18nString27(UIStrings27.storageBuckets),
      i18nString27(UIStrings27.noStorageBuckets),
      i18nString27(UIStrings27.storageBucketsDescription),
      "storage-buckets"
    );
    const icon = createIcon7("bucket");
    this.setLeadingIcons([icon]);
    this.setLink("https://github.com/WICG/storage-buckets/blob/gh-pages/explainer.md");
  }
  initialize() {
    SDK24.TargetManager.TargetManager.instance().addModelListener(
      SDK24.StorageBucketsModel.StorageBucketsModel,
      SDK24.StorageBucketsModel.Events.BUCKET_ADDED,
      this.#bucketAdded,
      this
    );
    SDK24.TargetManager.TargetManager.instance().addModelListener(
      SDK24.StorageBucketsModel.StorageBucketsModel,
      SDK24.StorageBucketsModel.Events.BUCKET_REMOVED,
      this.#bucketRemoved,
      this
    );
    SDK24.TargetManager.TargetManager.instance().addModelListener(
      SDK24.StorageBucketsModel.StorageBucketsModel,
      SDK24.StorageBucketsModel.Events.BUCKET_CHANGED,
      this.#bucketChanged,
      this
    );
    for (const bucketsModel of SDK24.TargetManager.TargetManager.instance().models(
      SDK24.StorageBucketsModel.StorageBucketsModel
    )) {
      const buckets = bucketsModel.getBuckets();
      for (const bucket of buckets) {
        this.#addBucketTreeElement(bucketsModel, bucket);
      }
    }
  }
  removeBucketsForModel(model) {
    for (const bucketTreeElement of this.#bucketTreeElements) {
      if (bucketTreeElement.model === model) {
        this.#removeBucketTreeElement(bucketTreeElement);
      }
    }
  }
  #bucketAdded({ data: { model, bucketInfo } }) {
    this.#addBucketTreeElement(model, bucketInfo);
  }
  #bucketRemoved({ data: { model, bucketInfo } }) {
    const idbDatabaseTreeElement = this.getBucketTreeElement(model, bucketInfo);
    if (!idbDatabaseTreeElement) {
      return;
    }
    this.#removeBucketTreeElement(idbDatabaseTreeElement);
  }
  #bucketChanged({ data: { model, bucketInfo } }) {
    const idbDatabaseTreeElement = this.getBucketTreeElement(model, bucketInfo);
    if (!idbDatabaseTreeElement) {
      return;
    }
    idbDatabaseTreeElement.bucketInfo = bucketInfo;
  }
  #addBucketTreeElement(model, bucketInfo) {
    if (bucketInfo.bucket.name === void 0) {
      return;
    }
    const singleBucketTreeElement = new StorageBucketsTreeElement(this.resourcesPanel, model, bucketInfo);
    this.#bucketTreeElements.add(singleBucketTreeElement);
    this.appendChild(singleBucketTreeElement);
    singleBucketTreeElement.initialize();
  }
  #removeBucketTreeElement(bucketTreeElement) {
    this.removeChild(bucketTreeElement);
    this.#bucketTreeElements.delete(bucketTreeElement);
    this.setExpandable(this.#bucketTreeElements.size > 0);
  }
  get itemURL() {
    return "storage-buckets-group://";
  }
  getBucketTreeElement(model, {
    bucket: { storageKey, name }
  }) {
    for (const bucketTreeElement of this.#bucketTreeElements) {
      if (bucketTreeElement.model === model && bucketTreeElement.bucketInfo.bucket.storageKey === storageKey && bucketTreeElement.bucketInfo.bucket.name === name) {
        return bucketTreeElement;
      }
    }
    return null;
  }
};
var StorageBucketsTreeElement = class extends ExpandableApplicationPanelTreeElement {
  #storageBucketInfo;
  #bucketModel;
  #view;
  constructor(resourcesPanel, model, bucketInfo) {
    const { bucket } = bucketInfo;
    const { origin } = SDK24.StorageKeyManager.parseStorageKey(bucketInfo.bucket.storageKey);
    super(resourcesPanel, `${bucket.name} - ${origin}`, "", "", "storage-bucket");
    this.#bucketModel = model;
    this.#storageBucketInfo = bucketInfo;
    const icon = createIcon7("database");
    this.setLeadingIcons([icon]);
  }
  initialize() {
    const { bucket } = this.bucketInfo;
    const indexedDBTreeElement = new IndexedDBTreeElement(this.resourcesPanel, bucket);
    this.appendChild(indexedDBTreeElement);
    const serviceWorkerCacheTreeElement = new ServiceWorkerCacheTreeElement(this.resourcesPanel, bucket);
    this.appendChild(serviceWorkerCacheTreeElement);
    serviceWorkerCacheTreeElement.initialize();
  }
  get itemURL() {
    const { bucket } = this.bucketInfo;
    return `storage-buckets-group://${bucket.name}/${bucket.storageKey}`;
  }
  get model() {
    return this.#bucketModel;
  }
  get bucketInfo() {
    return this.#storageBucketInfo;
  }
  set bucketInfo(bucketInfo) {
    this.#storageBucketInfo = bucketInfo;
    if (this.#view) {
      this.#view.storageBucket = this.#storageBucketInfo;
    }
  }
  onselect(selectedByUser) {
    super.onselect(selectedByUser);
    if (!this.#view) {
      this.#view = new StorageMetadataView5.StorageMetadataView();
      this.#view.enableStorageBucketControls(this.model);
      this.#view.storageBucket = this.#storageBucketInfo;
    }
    this.showView(this.#view);
    return false;
  }
};

// ../../front_end/panels/application/SubAppsView.ts
var SubAppsView_exports = {};
__export(SubAppsView_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW15,
  SubAppsView: () => SubAppsView,
  i18nString: () => i18nString28
});
import "../../ui/kit/kit.js";
import "../../ui/legacy/components/data_grid/data_grid.js";
import * as i18n55 from "../../core/i18n/i18n.js";
import * as UI28 from "../../ui/legacy/legacy.js";
import * as Lit3 from "../../ui/lit/lit.js";
import * as VisualLogging20 from "../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/application/subAppsView.css.js
var subAppsView_css_default = `/*
 * Copyright 2026 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  :scope {
    padding: var(--sys-size-9);
    height: 100%;
    display: flex;
  }

  .heading {
    font-size: var(--sys-typescale-headline5-size);
  }

  devtools-data-grid {
    margin-top: var(--sys-size-9);
  }
}

/*# sourceURL=${import.meta.resolve("./subAppsView.css")} */`;

// ../../front_end/panels/application/SubAppsView.ts
var { html: html20 } = Lit3;
var UIStrings28 = {
  /**
   * @description Heading label for Sub Apps view
   */
  subApps: "Sub apps",
  /**
   * @description Heading label for Sibling Sub Apps view
   */
  siblingSubApps: "Sibling sub apps",
  /**
   * @description Column header for the sub-app name
   */
  name: "Name",
  /**
   * @description Column header for the sub-app scope
   */
  scope: "Scope",
  /**
   * @description Column header when Manifest ID and Start URL are identical across all sub-apps
   */
  manifestIdAndStartUrl: "Manifest ID / Start URL",
  /**
   * @description Column header for Manifest ID
   */
  manifestId: "Manifest ID",
  /**
   * @description Column header for Start URL
   */
  startUrl: "Start URL"
};
var str_28 = i18n55.i18n.registerUIStrings("panels/application/SubAppsView.ts", UIStrings28);
var i18nString28 = i18n55.i18n.getLocalizedString.bind(void 0, str_28);
function stripOrigin(url) {
  try {
    const parsed = new URL(url);
    return parsed.pathname + parsed.search + parsed.hash;
  } catch {
    return url;
  }
}
var DEFAULT_VIEW15 = (input, output, target) => {
  const hasDistinctManifestId = input.subApps.some((subApp) => subApp.manifestId && subApp.startUrl && subApp.manifestId !== subApp.startUrl);
  const headingText = input.isSiblingSubApps ? i18nString28(UIStrings28.siblingSubApps) : i18nString28(UIStrings28.subApps);
  Lit3.render(html20`
    <style>${subAppsView_css_default}</style>
    <div jslog=${VisualLogging20.pane("sub-apps")}>
      <span class="heading">${headingText}</span>
      <devtools-data-grid striped inline role="grid" aria-label=${headingText}>
        <table>
          <tr>
            <th id="name" weight="10" sortable>${i18nString28(UIStrings28.name)}</th>
            <th id="scope" weight="10" sortable>${i18nString28(UIStrings28.scope)}</th>
            ${hasDistinctManifestId ? html20`
              <th id="manifest-id" weight="10" sortable>${i18nString28(UIStrings28.manifestId)}</th>
              <th id="start-url" weight="10" sortable>${i18nString28(UIStrings28.startUrl)}</th>
            ` : html20`
              <th id="manifest-id-start-url" weight="10" sortable>${i18nString28(UIStrings28.manifestIdAndStartUrl)}</th>
            `}
          </tr>
          ${input.subApps.map((subApp) => html20`
            <tr>
              <td>${subApp.name}</td>
              <td title=${subApp.scope}>${stripOrigin(subApp.scope)}</td>
              ${hasDistinctManifestId ? html20`
                <td title=${subApp.manifestId}>${stripOrigin(subApp.manifestId)}</td>
                <td title=${subApp.startUrl}>${stripOrigin(subApp.startUrl)}</td>
              ` : html20`
                <td title=${subApp.manifestId || subApp.startUrl}>${stripOrigin(subApp.manifestId || subApp.startUrl)}</td>
              `}
            </tr>
          `)}
        </table>
      </devtools-data-grid>
    </div>
  `, target);
};
var SubAppsView = class extends UI28.Widget.VBox {
  #subApps = [];
  #isSiblingSubApps = false;
  #view;
  constructor(element, view = DEFAULT_VIEW15) {
    super(element);
    this.#view = view;
  }
  get subApps() {
    return this.#subApps;
  }
  set subApps(subApps) {
    if (subApps === this.#subApps) {
      return;
    }
    this.#subApps = subApps;
    this.requestUpdate();
  }
  get isSiblingSubApps() {
    return this.#isSiblingSubApps;
  }
  set isSiblingSubApps(isSiblingSubApps) {
    if (isSiblingSubApps === this.#isSiblingSubApps) {
      return;
    }
    this.#isSiblingSubApps = isSiblingSubApps;
    this.requestUpdate();
  }
  async performUpdate() {
    this.#view({ subApps: this.#subApps, isSiblingSubApps: this.#isSiblingSubApps }, void 0, this.contentElement);
  }
};

// ../../front_end/panels/application/TrustTokensTreeElement.ts
var TrustTokensTreeElement_exports = {};
__export(TrustTokensTreeElement_exports, {
  TrustTokensTreeElement: () => TrustTokensTreeElement,
  i18nString: () => i18nString29
});
import * as i18n57 from "../../core/i18n/i18n.js";
import { createIcon as createIcon8 } from "../../ui/kit/kit.js";
import * as UI29 from "../../ui/legacy/legacy.js";
import * as ApplicationComponents12 from "./components/components.js";
var UIStrings29 = {
  /**
   * @description Label for the private state tokens tree element in the Application panel sidebar.
   */
  trustTokens: "Private state tokens"
};
var str_29 = i18n57.i18n.registerUIStrings("panels/application/TrustTokensTreeElement.ts", UIStrings29);
var i18nString29 = i18n57.i18n.getLocalizedString.bind(void 0, str_29);
var TrustTokensTreeElement = class extends ApplicationPanelTreeElement {
  #view;
  constructor(storagePanel) {
    super(storagePanel, i18nString29(UIStrings29.trustTokens), false, "private-state-tokens");
    const icon = createIcon8("database");
    this.setLeadingIcons([icon]);
  }
  get itemURL() {
    return "trustTokens://";
  }
  onselect(selectedByUser) {
    super.onselect(selectedByUser);
    if (!this.#view) {
      this.#view = new ApplicationComponents12.TrustTokensView.TrustTokensView();
    }
    this.showView(this.#view);
    UI29.UIUserMetrics.UIUserMetrics.instance().panelShown("trust-tokens");
    return false;
  }
};

// ../../front_end/panels/application/WebMCPTreeElement.ts
var WebMCPTreeElement_exports = {};
__export(WebMCPTreeElement_exports, {
  WebMCPTreeElement: () => WebMCPTreeElement
});
import * as i18n61 from "../../core/i18n/i18n.js";
import { createIcon as createIcon9 } from "../../ui/kit/kit.js";
import * as UI31 from "../../ui/legacy/legacy.js";

// ../../front_end/panels/application/WebMCPView.ts
var WebMCPView_exports = {};
__export(WebMCPView_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW16,
  PAYLOAD_DEFAULT_VIEW: () => PAYLOAD_DEFAULT_VIEW,
  PayloadWidget: () => PayloadWidget,
  TabId: () => TabId,
  ToolDetailsWidget: () => ToolDetailsWidget,
  WebMCPView: () => WebMCPView,
  filterToolCalls: () => filterToolCalls,
  getJSONEditorParameters: () => getJSONEditorParameters,
  parsePayload: () => parsePayload,
  parseToolSchema: () => parseToolSchema
});
import "../../ui/components/adorners/adorners.js";
import "../../ui/components/icon_button/icon_button.js";
import "../../ui/components/lists/lists.js";
import "../../ui/components/node_text/node_text.js";
import "../../ui/legacy/components/data_grid/data_grid.js";
import "../../ui/legacy/legacy.js";
import * as Common18 from "../../core/common/common.js";
import * as Host3 from "../../core/host/host.js";
import * as i18n59 from "../../core/i18n/i18n.js";
import * as Platform11 from "../../core/platform/platform.js";
import * as SDK25 from "../../core/sdk/sdk.js";
import * as WebMCP2 from "../../models/web_mcp/web_mcp.js";
import * as Buttons12 from "../../ui/components/buttons/buttons.js";
import * as ObjectUI2 from "../../ui/legacy/components/object_ui/object_ui.js";
import * as Components4 from "../../ui/legacy/components/utils/utils.js";
import * as UI30 from "../../ui/legacy/legacy.js";
import {
  Directives as Directives9,
  html as html21,
  nothing as nothing14,
  render as render22
} from "../../ui/lit/lit.js";
import * as VisualLogging21 from "../../ui/visual_logging/visual_logging.js";
import * as Console2 from "../console/console.js";
import * as ProtocolMonitor from "../protocol_monitor/protocol_monitor.js";

// gen/front_end/panels/application/webMCPView.css.js
var webMCPView_css_default = `/*
 * Copyright 2026 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  .webmcp-view {
    height: 100%;
    width: 100%;
  }

  .call-log,
  .tool-list {
    height: 100%;
    display: flex;
    flex-direction: column;
    overflow: auto;
    padding: 0;
  }

  .empty-view-scroller {
    flex: auto;
  }

  devtools-data-grid {
    flex: auto;
  }

  .data-grid {
    th {
      /* Match adjacent .tabbed-pane-header height (var(--sys-size-12) - var(--sys-size-1))
       * minus .data-grid top border (var(--sys-size-1)). */
      height: calc(var(--sys-size-12) - 2 * var(--sys-size-1));
    }

    td {
      vertical-align: middle;
    }

    tr.status-cancelled {
      color: var(--sys-color-on-surface-light);
    }

    tr.status-error {
      color: var(--sys-color-error);
    }

    tr.selected {
      background-color: var(--sys-color-tonal-container);
    }

    tbody tr.selected.status-error,
    tbody tr.selected.status-error.revealed {
      background-color: var(--sys-color-error-container);
      color: var(--sys-color-error);
    }

    tbody tr:hover .run-tool-action-button,
    tbody tr:focus-within .run-tool-action-button,
    &:focus-within tbody tr.selected .run-tool-action-button {
      display: flex;
    }
  }

  .section-title {
    display: flex;
    gap: var(--sys-size-2);
    background-color: var(--sys-color-surface1);
    padding: 0 var(--sys-size-3);
    line-height: var(--sys-size-10);
    overflow: hidden;
    align-items: center;
    flex: none;
    color: var(--sys-color-on-surface);
    border-bottom: var(--sys-size-1) solid var(--sys-color-divider);

    devtools-button {
      margin: calc(-1 * var(--sys-size-1)) 0;
    }
  }

  .status-cell {
    display: flex;
    align-items: center;
    gap: var(--sys-size-3);
  }

  .name-cell {
    display: flex;
    gap: var(--sys-size-5);
    align-items: center;
    min-width: 0;
  }

  .name-cell > span {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    min-width: 0;
  }

  .run-tool-action-button {
    display: none;
    width: var(--sys-size-8);
    height: var(--sys-size-8);
    padding: 0;
    border: none;
    background-color: transparent;
    cursor: pointer;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;

    devtools-icon {
      width: var(--sys-size-7);
      height: var(--sys-size-7);
      color: var(--sys-color-primary);
    }
  }

  .tool-details {
    height: 100%;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }

  .tool-details-grid {
    display: grid;
    grid-template-columns: min-content 1fr;
    gap: var(--sys-size-6);
    padding: calc(0.5*var(--sys-size-6)) var(--sys-size-8);
    align-items: flex-start;
    overflow-y: auto;

    .label {
      color: var(--sys-color-on-surface-subtle);
      white-space: nowrap;
      padding: var(--sys-size-3) 0;
    }

    .value {
      user-select: text;

      &.source-code {
        color: var(--sys-color-token-property-special);
      }

      padding: var(--sys-size-3) 0;
      color: var(--sys-color-on-surface);
      overflow-wrap: anywhere;

      &.stack-trace {
        display: flex;
        padding: 0;
        margin-top: calc(-1 * (var(--sys-size-1) + var(--sys-size-2)));
        margin-left: calc(-1 * var(--sys-size-3));
      }

      &.schema {
        padding: 0;
        min-width: 0;
        overflow: hidden;

        > devtools-widget {
          display: block;
          max-width: 100%;
        }
      }

      &.tool-origin-container {
        display: flex;
        align-items: center;
        gap: var(--sys-size-4);
      }

      .tool-origin-node {
        display: flex;
        align-items: center;
        cursor: default;
      }
    }

    .show-element {
      height: 1lh;
    }
  }

  devtools-list {
    flex: 1 1 auto;
    margin: 0;
    padding: var(--sys-size-4) 0;
    box-sizing: border-box;
  }

  .tool-item {
    display: flex;
    flex-direction: column;
    padding: var(--sys-size-5) var(--sys-size-4);
    gap: var(--sys-size-3);
    width: 100%;
    box-sizing: border-box;
    border-bottom: var(--sys-size-1) solid var(--sys-color-divider);

    &:hover {
      background-color: var(--sys-color-state-hover-on-subtle);
    }

    &.selected {
      background-color: var(--sys-color-tonal-container);
    }
  }

  .tool-name-container {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: var(--sys-size-5);

    .tool-icons {
      display: flex;
      gap: var(--sys-size-2);
      align-items: center;
    }
    /* stylelint-disable-next-line selector-type-no-unknown */
    icon-button {
      flex-shrink: 0;
      display: flex;
      align-items: center;
      cursor: pointer;
    }
  }

  .tool-name.source-code {
    color: var(--sys-color-token-property-special);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    min-width: 0;
    flex: 1;
  }

  .tool-description {
    color: var(--sys-color-on-surface);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  devtools-toolbar-input {
    flex-grow: 1;
    flex-shrink: 1;
  }

  .toolbar-text.status-error-text {
    color: var(--sys-color-error);
  }

  .toolbar-text.status-cancelled-text {
    color: var(--sys-color-on-surface-light);
  }

  .call-details-tabbed-pane {
    flex: auto;
    border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
  }

  .call-payload-view {
    display: flex;
    flex-direction: column;
    height: 100%;
  }

  .call-payload-content {
    padding: var(--sys-size-5);
    flex: auto;
    overflow: auto;
  }

  .payload-value.error-text {
    color: var(--sys-color-error);
    white-space: pre-wrap;
  }

  .sidebar-tool-details {
    flex: none;
    border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
  }

  .call-to-action {
    background-color: var(--sys-color-neutral-container);
    padding: var(--sys-size-5);
    border-radius: var(--sys-shape-corner-extra-small);
    margin: var(--sys-size-3);
  }

  .call-to-action-body {
    padding: var(--sys-size-4) 0;
    margin-left: var(--sys-size-5);
    border-left: var(--sys-size-2) solid var(--issue-color-yellow);
    padding-left: var(--sys-size-8);
    line-height: var(--sys-typescale-body3-line-height);
  }

  .call-to-action .explanation {
    font-weight: bold;
  }

  .inline-icon {
    vertical-align: middle;
  }

  .json-editor-widget {
    flex: auto;
    /* extend the JSON editor padding to match the details grid */
    padding-left: calc(var(--sys-size-8) - 1em);
    min-height: 0;
  }

  .webmcp-run-tool-button {
    align-self: flex-end;
    margin: var(--sys-size-6) var(--sys-size-8);
  }
}

/*# sourceURL=${import.meta.resolve("./webMCPView.css")} */`;

// ../../front_end/panels/application/WebMCPView.ts
var UIStrings30 = {
  /**
   * @description Section header for the available tools list in the WebMCP view of the Application panel.
   */
  toolRegistry: "Available tools",
  /**
   * @description Header text displayed when no tools are registered in the WebMCP view of the Application panel.
   */
  noToolsPlaceholderTitle: "Available `WebMCP` tools",
  /**
   * @description Informational text displayed when no tools are registered in the WebMCP view of the Application panel.
   */
  noToolsPlaceholder: "Registered `WebMCP` tools for this page will appear here. No tools have been registered or detected yet.",
  /**
   * @description Header text displayed when no tool calls have been made in the WebMCP view of the Application panel.
   */
  noCallsPlaceholderTitle: "Tool activity",
  /**
   * @description Informational text displayed when no tool calls have been made in the WebMCP view of the Application panel.
   */
  noCallsPlaceholder: "Start interacting with your `WebMCP` agent to see real-time tool calls and executions here",
  /**
   * @description Tab title and section header for the tool details in the WebMCP view of the Application panel.
   */
  toolDetails: "Details",
  /**
   * @description Tooltip and aria label for the button to reveal the tool's DOM node in the Elements panel.
   */
  viewInElementsPanel: "View in Elements panel",
  /**
   * @description Label for the frame where a tool is registered in the WebMCP view of the Application panel.
   */
  frame: "Frame",
  /**
   * @description Table column header and details label for the tool name in the WebMCP view of the Application panel.
   */
  name: "Name",
  /**
   * @description Table column header for the tool call status in the WebMCP view of the Application panel.
   */
  status: "Status",
  /**
   * @description Table column header and tab title for the tool call input in the WebMCP view of the Application panel.
   */
  input: "Input",
  /**
   * @description Table column header and tab title for the tool call output in the WebMCP view of the Application panel.
   */
  output: "Output",
  /**
   * @description Status text for a tool call that is in progress in the WebMCP view of the Application panel.
   */
  inProgress: "In progress",
  /**
   * @description Tooltip text for the clear log button in the toolbar of the WebMCP view in the Application panel.
   */
  clearLog: "Clear log",
  /**
   * @description Tooltip text for the close button in the sidebar of the WebMCP view in the Application panel.
   */
  close: "Close",
  /**
   * @description Placeholder text for the filter input in the toolbar of the WebMCP view in the Application panel.
   */
  filter: "Filter",
  /**
   * @description Tooltip text and button label for the tool types filter dropdown in the WebMCP view of the Application panel.
   */
  toolTypes: "Tool types",
  /**
   * @description Tooltip text and button label for the status types filter dropdown in the WebMCP view of the Application panel.
   */
  statusTypes: "Status types",
  /**
   * @description Tooltip text for the clear filters button in the toolbar of the WebMCP view in the Application panel.
   */
  clearFilters: "Clear filters",
  /**
   * @description Filter option label for imperative tools in the WebMCP view of the Application panel.
   */
  imperative: "Imperative",
  /**
   * @description Filter option label for declarative tools in the WebMCP view of the Application panel.
   */
  declarative: "Declarative",
  /**
   * @description Status text and filter option for a tool call that ended in an error in the WebMCP view of the Application panel.
   */
  error: "Error",
  /**
   * @description Status text and filter option for a tool call that was canceled in the WebMCP view of the Application panel.
   */
  canceled: "Canceled",
  /**
   * @description Status text and filter option for a tool call that completed successfully in the WebMCP view of the Application panel.
   */
  completed: "Completed",
  /**
   * @description Filter option for a tool call that is in progress in the WebMCP view of the Application panel.
   */
  pending: "In progress",
  /**
   * @description Summary text displaying the total number of tool calls in the WebMCP view of the Application panel.
   * @example {2} PH1
   */
  totalCalls: "{PH1} total calls",
  /**
   * @description Summary text displaying the number of failed tool calls in the WebMCP view of the Application panel.
   * @example {1} PH1
   */
  failed: "{PH1} failed",
  /**
   * @description Summary text displaying the number of canceled tool calls in the WebMCP view of the Application panel.
   * @example {1} PH1
   */
  canceledCount: "{PH1} canceled",
  /**
   * @description Summary text displaying the number of in-progress tool calls in the WebMCP view of the Application panel.
   * @example {1} PH1
   */
  inProgressCount: "{PH1} in progress",
  /**
   * @description Context menu action to copy the name of a tool in the WebMCP view of the Application panel.
   */
  copyName: "Copy name",
  /**
   * @description Context menu action to copy the description of a tool in the WebMCP view of the Application panel.
   */
  copyDescription: "Copy description",
  /**
   * @description Context menu action to cancel an in-progress tool call in the WebMCP view of the Application panel.
   */
  cancelCall: "Cancel",
  /**
   * @description Section header and button label to run a tool in the WebMCP view of the Application panel.
   */
  runTool: "Run tool",
  /**
   * @description Context menu action to reveal a tool in the tool list in the WebMCP view of the Application panel.
   */
  revealTool: "Reveal tool",
  /**
   * @description Context menu action, button title, and aria label to edit and run a tool in the WebMCP view of the Application panel.
   */
  editAndRun: "Edit and run",
  /**
   * @description Button label for the paste button in the WebMCP view of the Application panel.
   */
  paste: "Paste",
  /**
   * @description Tooltip text for the paste button in the WebMCP view of the Application panel.
   */
  pasteTooltip: "Paste tool parameters from clipboard as JSON",
  /**
   * @description Notice displayed when a tool has been unregistered in the WebMCP view of the Application panel.
   */
  toolUnregisteredNotice: "This tool has been unregistered",
  /**
   * @description Label for tool flags in the tool details section of the WebMCP view in the Application panel.
   */
  flags: "Flags",
  /**
   * @description Label for the tool description in the tool details section of the WebMCP view in the Application panel.
   */
  description: "Description",
  /**
   * @description Label for the tool origin in the tool details section of the WebMCP view in the Application panel.
   */
  origin: "Origin",
  /**
   * @description Label for the tool output schema, which describes the structure of the tool's return value, in the tool details section of the WebMCP view in the Application panel.
   */
  outputSchema: "Output schema"
};
var str_30 = i18n59.i18n.registerUIStrings("panels/application/WebMCPView.ts", UIStrings30);
var i18nString30 = i18n59.i18n.getLocalizedString.bind(void 0, str_30);
var { widget: widget12 } = UI30.Widget;
var TabId = /* @__PURE__ */ ((TabId2) => {
  TabId2["DETAILS"] = "webmcp.tool-details";
  TabId2["INPUT"] = "webmcp.call-inputs";
  TabId2["OUTPUT"] = "webmcp.call-outputs";
  return TabId2;
})(TabId || {});
function filterToolCalls(toolCalls, filterState) {
  let filtered = [...toolCalls];
  const statusTypes = filterState.statusTypes;
  if (statusTypes) {
    filtered = filtered.filter((call) => {
      const { completed, error, pending, canceled } = statusTypes;
      if (completed && call.result?.status === WebMCP.InvocationStatus.Completed) {
        return true;
      }
      if (error && call.result?.status === WebMCP.InvocationStatus.Error) {
        return true;
      }
      if (canceled && call.result?.status === WebMCP.InvocationStatus.Canceled) {
        return true;
      }
      if (pending && call.result === void 0) {
        return true;
      }
      return false;
    });
  }
  const toolTypes = filterState.toolTypes;
  if (toolTypes) {
    filtered = filtered.filter((call) => {
      const { imperative, declarative } = toolTypes;
      if (imperative && !call.tool.isDeclarative) {
        return true;
      }
      if (declarative && call.tool.isDeclarative) {
        return true;
      }
      return false;
    });
  }
  if (filterState.text) {
    const regex = Platform11.StringUtilities.createPlainTextSearchRegex(filterState.text, "i");
    filtered = filtered.filter((call) => {
      return regex.test(call.tool.name) || regex.test(call.input) || call.result?.output !== void 0 && regex.test(JSON.stringify(call.result.output)) || call.result?.errorText && regex.test(call.result.errorText);
    });
  }
  return filtered;
}
function calculateToolStats(calls) {
  const stats = /* @__PURE__ */ new Map();
  const totals = /* @__PURE__ */ new Map();
  for (const call of calls) {
    let toolStats = stats.get(call.tool);
    if (!toolStats) {
      toolStats = /* @__PURE__ */ new Map();
      stats.set(call.tool, toolStats);
    }
    toolStats.set(call.result?.status, (toolStats.get(call.result?.status) ?? 0) + 1);
    totals.set(call.result?.status, (totals.get(call.result?.status) ?? 0) + 1);
  }
  return { totals, stats };
}
function toolStatsIcon(status) {
  switch (status) {
    case WebMCP.InvocationStatus.Completed:
      return { iconName: "check-circle", iconColor: "var(--sys-color-green)" };
    case WebMCP.InvocationStatus.Error:
      return { iconName: "cross-circle-filled", iconColor: "var(--sys-color-error)" };
    case WebMCP.InvocationStatus.Canceled:
      return { iconName: "record-stop", iconColor: "var(--sys-color-on-surface-light)" };
    case void 0:
      return { iconName: "watch" };
  }
}
function getIconGroupsFromStats(toolStats) {
  const status = [
    WebMCP.InvocationStatus.Completed,
    WebMCP.InvocationStatus.Error,
    WebMCP.InvocationStatus.Canceled,
    void 0
  ];
  return status.map((status2) => ({
    ...toolStatsIcon(status2),
    iconWidth: "var(--sys-size-8)",
    iconHeight: "var(--sys-size-8)",
    text: String(toolStats?.get(status2) ?? 0),
    status: status2
  })).filter(({ text }) => text !== "0");
}
function parsePayload(payload) {
  if (payload === void 0) {
    return { valueObject: void 0, valueString: void 0 };
  }
  if (typeof payload === "string") {
    try {
      return { valueObject: JSON.parse(payload), valueString: void 0 };
    } catch {
      return { valueObject: void 0, valueString: payload };
    }
  }
  return { valueObject: payload, valueString: void 0 };
}
function getJSONEditorParameters(tool) {
  const parsedSchema = parseToolSchema(tool.inputSchema);
  const metadataByCommand = /* @__PURE__ */ new Map();
  metadataByCommand.set(tool.name, {
    parameters: parsedSchema.parameters,
    description: tool.description,
    replyArgs: []
  });
  return {
    metadataByCommand,
    typesByName: parsedSchema.typesByName,
    enumsByName: parsedSchema.enumsByName
  };
}
function renderFilterMenuButton(label, jslogContext, count, populateMenu) {
  const openMenu = (event) => {
    const buttonElement = event.currentTarget;
    const contextMenu = new UI30.ContextMenu.ContextMenu(event, {
      useSoftMenu: true,
      keepOpen: true,
      x: buttonElement.getBoundingClientRect().left,
      y: buttonElement.getBoundingClientRect().top + buttonElement.offsetHeight,
      onSoftMenuClosed: () => setTimeout(() => buttonElement.removeAttribute("aria-expanded"), 50)
    });
    populateMenu(contextMenu);
    buttonElement.setAttribute("aria-expanded", "true");
    void contextMenu.show();
  };
  return html21`
    <button
      class="toolbar-button toolbar-item toolbar-has-dropdown"
      aria-haspopup="true"
      jslog=${VisualLogging21.dropDown().track({ click: true }).context(jslogContext)}
      @click=${openMenu}
    ><devtools-adorner
        class=${Directives9.classMap({ "active-filters-count": true, hidden: count === 0 })}
        .name=${"countWrapper"}
      ><span>${count}</span></devtools-adorner><div class="toolbar-text">${label}</div><devtools-icon
        name="triangle-down"
        class="toolbar-dropdown-arrow"
      ></devtools-icon></button>`;
}
var DEFAULT_VIEW16 = (input, output, target) => {
  const tools = input.tools;
  let editorWidget = null;
  const toolStats = calculateToolStats(input.toolCalls);
  const isFilterActive = Boolean(input.filters.text) || Boolean(input.filters.toolTypes) || Boolean(input.filters.statusTypes);
  const toolTypesCount = input.filters.toolTypes ? Object.values(input.filters.toolTypes).filter(Boolean).length : 0;
  const statusTypesCount = input.filters.statusTypes ? Object.values(input.filters.statusTypes).filter(Boolean).length : 0;
  const showToolTypesContextMenu = (contextMenu) => {
    const toggle5 = (key) => {
      const current = input.filters.toolTypes ?? {};
      const next = { ...current, [key]: !current[key] };
      let toolTypesToPass = next;
      if (!next.imperative && !next.declarative) {
        toolTypesToPass = void 0;
      }
      input.onFilterChange({ ...input.filters, toolTypes: toolTypesToPass });
    };
    contextMenu.defaultSection().appendCheckboxItem(
      i18nString30(UIStrings30.imperative),
      () => toggle5("imperative"),
      { checked: input.filters.toolTypes?.imperative ?? false, jslogContext: "webmcp.imperative" }
    );
    contextMenu.defaultSection().appendCheckboxItem(
      i18nString30(UIStrings30.declarative),
      () => toggle5("declarative"),
      { checked: input.filters.toolTypes?.declarative ?? false, jslogContext: "webmcp.declarative" }
    );
  };
  const showStatusTypesContextMenu = (contextMenu) => {
    const toggle5 = (key) => {
      const current = input.filters.statusTypes ?? {};
      const next = { ...current, [key]: !current[key] };
      let statusTypesToPass = next;
      if (!next.completed && !next.error && !next.pending && !next.canceled) {
        statusTypesToPass = void 0;
      }
      input.onFilterChange({ ...input.filters, statusTypes: statusTypesToPass });
    };
    contextMenu.defaultSection().appendCheckboxItem(
      i18nString30(UIStrings30.completed),
      () => toggle5("completed"),
      { checked: input.filters.statusTypes?.["completed"] ?? false, jslogContext: "webmcp.completed" }
    );
    contextMenu.defaultSection().appendCheckboxItem(
      i18nString30(UIStrings30.error),
      () => toggle5("error"),
      { checked: input.filters.statusTypes?.["error"] ?? false, jslogContext: "webmcp.error" }
    );
    contextMenu.defaultSection().appendCheckboxItem(
      i18nString30(UIStrings30.canceled),
      () => toggle5("canceled"),
      { checked: input.filters.statusTypes?.["canceled"] ?? false, jslogContext: "webmcp.canceled" }
    );
    contextMenu.defaultSection().appendCheckboxItem(
      i18nString30(UIStrings30.pending),
      () => toggle5("pending"),
      { checked: input.filters.statusTypes?.["pending"] ?? false, jslogContext: "webmcp.pending" }
    );
  };
  const iconName = (call) => {
    switch (call.result?.status) {
      case WebMCP.InvocationStatus.Error:
        return "cross-circle-filled";
      case WebMCP.InvocationStatus.Canceled:
        return "record-stop";
      case void 0:
        return "watch";
      default:
        return "";
    }
  };
  const statusString = (call) => {
    switch (call.result?.status) {
      case WebMCP.InvocationStatus.Error:
        return i18nString30(UIStrings30.error);
      case WebMCP.InvocationStatus.Canceled:
        return i18nString30(UIStrings30.canceled);
      case WebMCP.InvocationStatus.Completed:
        return i18nString30(UIStrings30.completed);
      default:
        return i18nString30(UIStrings30.inProgress);
    }
  };
  const onIconClick = (toolName, status) => {
    let statusTypes = void 0;
    if (status === WebMCP.InvocationStatus.Completed) {
      statusTypes = { completed: true };
    } else if (status === WebMCP.InvocationStatus.Error) {
      statusTypes = { error: true };
    } else if (status === WebMCP.InvocationStatus.Canceled) {
      statusTypes = { canceled: true };
    } else if (status === void 0) {
      statusTypes = { pending: true };
    }
    input.onFilterChange({
      ...input.filters,
      text: toolName,
      statusTypes
    });
  };
  const onToolContextMenu = (event, tool) => {
    const contextMenu = new UI30.ContextMenu.ContextMenu(event);
    contextMenu.defaultSection().appendItem(i18nString30(UIStrings30.copyName), () => {
      Host3.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(tool.name);
    }, { jslogContext: "webmcp.copy-tool-name" });
    contextMenu.defaultSection().appendItem(i18nString30(UIStrings30.copyDescription), () => {
      Host3.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(tool.description);
    }, { jslogContext: "webmcp.copy-tool-description" });
    void contextMenu.show();
  };
  render22(html21`
    <style>${webMCPView_css_default}</style>
    <style>@scope to (devtools-widget > *) { ${UI30.FilterBar.filterStyles} }</style>
    <devtools-split-view class="webmcp-view" direction="row" sidebar-position="second" name="webmcp-split-view" jslog=${VisualLogging21.pane("webmcp-view")}>
      <div slot="main" class="call-log" jslog=${VisualLogging21.section("call-log")}>
        <div class="webmcp-toolbar-container" role="toolbar" jslog=${VisualLogging21.toolbar()}>
          <devtools-toolbar class="webmcp-toolbar" role="presentation" wrappable>
            <devtools-button title=${i18nString30(UIStrings30.clearLog)}
                             .iconName=${"clear"}
                             .variant=${Buttons12.Button.Variant.TOOLBAR}
                             .jslogContext=${"clear"}
                             @click=${input.onClearLogClick}></devtools-button>
            <div class="toolbar-divider"></div>
            <devtools-toolbar-input type="filter"
                                    placeholder=${i18nString30(UIStrings30.filter)}
                                    @change=${(e) => input.onFilterChange({ ...input.filters, text: e.detail })}
                                    .value=${input.filters.text}>
            </devtools-toolbar-input>
            <div class="toolbar-divider"></div>
            ${renderFilterMenuButton(
    i18nString30(UIStrings30.toolTypes),
    "webmcp.tool-types",
    toolTypesCount,
    showToolTypesContextMenu
  )}
            <div class="toolbar-divider"></div>
            ${renderFilterMenuButton(
    i18nString30(UIStrings30.statusTypes),
    "webmcp.status-types",
    statusTypesCount,
    showStatusTypesContextMenu
  )}
            <div class="toolbar-spacer"></div>
            <devtools-button title=${i18nString30(UIStrings30.clearFilters)}
                             .iconName=${"filter-clear"}
                             .variant=${Buttons12.Button.Variant.TOOLBAR}
                             .jslogContext=${"clear-filter"}
                             @click=${() => input.onFilterChange({ text: "" })}
                             ?hidden=${!isFilterActive}></devtools-button>
          </devtools-toolbar>
        </div>
        ${input.toolCalls.length > 0 ? html21`
          <devtools-split-view name="webmcp-call-split-view"
                               direction="column"
                               sidebar-position="second"
                               show=${input.selectedCall ? "both" : "main"}>
            <div slot="main" style="display: flex; flex-direction: column; overflow: hidden; height: 100%;">
              <devtools-data-grid striped .template=${html21`
                <table>
                  <style>${webMCPView_css_default}</style>
                  <tr>
                    <th id="name" weight="20">
                      ${i18nString30(UIStrings30.name)}
                    </th>
                    <th id="status" weight="20">${i18nString30(UIStrings30.status)}</th>
                            ${!input.selectedCall ? html21`
                    <th id="input" weight="30">${i18nString30(UIStrings30.input)}</th>
                    <th id="output" weight="30">${i18nString30(UIStrings30.output)}</th>
                            ` : nothing14}
                  </tr>
                      ${Directives9.repeat(
    input.toolCalls,
    (call) => call.invocationId + "-" + (call.result?.status ?? ""),
    (call) => html21`
                    <tr class=${Directives9.classMap({
      "status-error": call.result?.status === WebMCP.InvocationStatus.Error,
      "status-cancelled": call.result?.status === WebMCP.InvocationStatus.Canceled,
      selected: call === input.selectedCall
    })} jslog=${VisualLogging21.tableRow().track({ click: true })} @click=${() => input.onCallSelect(call)}
                        @contextmenu=${(e) => {
      const contextMenu = e.detail;
      const isUnregistered = !input.tools.includes(call.tool);
      contextMenu.defaultSection().appendItem(i18nString30(UIStrings30.revealTool), () => {
        input.onRevealTool(call.tool);
      }, { jslogContext: "webmcp.reveal-tool", disabled: isUnregistered });
      contextMenu.defaultSection().appendItem(i18nString30(UIStrings30.editAndRun), () => {
        const payload = parsePayload(call.input);
        input.onRevealTool(call.tool, payload.valueObject);
      }, { jslogContext: "webmcp.edit-and-run", disabled: isUnregistered });
      if (call.result === void 0) {
        contextMenu.defaultSection().appendItem(i18nString30(UIStrings30.cancelCall), () => {
          call.cancel();
        }, { jslogContext: "webmcp.cancel-call" });
      }
    }}>
                      <td @click=${(e) => {
      e.stopPropagation();
      input.onCallSelect(call, "webmcp.tool-details" /* DETAILS */);
    }}>
                        <div class="name-cell">
                          <span>${call.tool.name}</span>
                          <button class="run-tool-action-button"
                                  title=${i18nString30(UIStrings30.editAndRun)}
                                  aria-label=${i18nString30(UIStrings30.editAndRun)}
                                  jslog=${VisualLogging21.action("edit-and-run").track({ click: true })}
                                  @click=${(e) => {
      e.stopPropagation();
      const payload = parsePayload(call.input);
      input.onRevealTool(
        call.tool,
        payload.valueObject
      );
    }}>
                            <devtools-icon name="goto-filled"></devtools-icon>
                          </button>
                        </div>
                      </td>
                      <td @click=${(e) => {
      e.stopPropagation();
      input.onCallSelect(call, "webmcp.call-outputs" /* OUTPUT */);
    }}>
                        <div class="status-cell">
                          ${iconName(call) ? html21`<devtools-icon class="small" name=${iconName(call)}></devtools-icon>` : ""}
                          <span>${statusString(call)}</span>
                        </div>
                      </td>
                      ${!input.selectedCall ? html21`
                        <td @click=${(e) => {
      e.stopPropagation();
      input.onCallSelect(call, "webmcp.call-inputs" /* INPUT */);
    }}>${call.input}</td>
                        <td @click=${(e) => {
      e.stopPropagation();
      input.onCallSelect(call, "webmcp.call-outputs" /* OUTPUT */);
    }}>${call.result?.output !== void 0 ? JSON.stringify(call.result.output) : call.result?.errorText ?? ""}</td>
                        ` : nothing14}
                    </tr>
                  `
  )}
                  </table>`}>
              </devtools-data-grid>
            </div>
            <div slot="sidebar" style="height: 100%; display: flex; flex-direction: column; overflow: hidden;">
              <devtools-tabbed-pane
                class="call-details-tabbed-pane"
                @select=${(e) => input.onTabSelect(e.detail.tabId)}>
                <devtools-button
                  slot="left"
                  .iconName=${"cross"}
                  .size=${Buttons12.Button.Size.SMALL}
                  .variant=${Buttons12.Button.Variant.ICON}
                  .jslogContext=${"close"}
                  title=${i18nString30(UIStrings30.close)}
                  @click=${() => input.onCallSelect(null)}
                ></devtools-button>
                <devtools-widget
                  id=${"webmcp.tool-details" /* DETAILS */}
                  ?selected=${Directives9.live(input.selectedTab === "webmcp.tool-details" /* DETAILS */)}
                  label=${i18nString30(UIStrings30.toolDetails)}
                  ${widget12(ToolDetailsWidget, { tool: input.selectedCall?.tool, isUnregistered: input.selectedCall ? !input.tools.includes(input.selectedCall.tool) : false })}>
                </devtools-widget>
                <devtools-widget
                  id=${"webmcp.call-inputs" /* INPUT */}
                  ?selected=${Directives9.live(input.selectedTab === "webmcp.call-inputs" /* INPUT */)}
                  label=${i18nString30(UIStrings30.input)}
                  ${widget12(PayloadWidget, parsePayload(input.selectedCall?.input))}>
                </devtools-widget>
                <devtools-widget
                  id=${"webmcp.call-outputs" /* OUTPUT */}
                  ?selected=${Directives9.live(input.selectedTab === "webmcp.call-outputs" /* OUTPUT */)}
                  label=${i18nString30(UIStrings30.output)}
                  ${widget12(PayloadWidget, {
    valueObject: input.selectedCall?.result?.output,
    errorText: input.selectedCall?.result?.errorText,
    symbolizedError: input.selectedCall?.result?.symbolizedError
  })}>
                </devtools-widget>
              </devtools-tabbed-pane>
            </div>
          </devtools-split-view>
          <div class="webmcp-toolbar-container" role="toolbar" jslog=${VisualLogging21.toolbar("summary")}>
            <devtools-toolbar class="webmcp-toolbar" role="presentation" wrappable>
              <span class="toolbar-text">${i18nString30(UIStrings30.totalCalls, { PH1: input.toolCalls.length })}</span>
              <div class="toolbar-divider"></div>
              <span class="toolbar-text status-error-text">${i18nString30(
    UIStrings30.failed,
    { PH1: toolStats.totals.get(WebMCP.InvocationStatus.Error) ?? 0 }
  )}</span>
              <div class="toolbar-divider"></div>
              <span class="toolbar-text status-cancelled-text">${i18nString30(
    UIStrings30.canceledCount,
    { PH1: toolStats.totals.get(WebMCP.InvocationStatus.Canceled) ?? 0 }
  )}</span>
              <div class="toolbar-divider"></div>
              <span class="toolbar-text">${i18nString30(
    UIStrings30.inProgressCount,
    { PH1: toolStats.totals.get(void 0) ?? 0 }
  )}</span>
            </devtools-toolbar>
          </div>
        ` : html21`
        ${UI30.Widget.widget(UI30.EmptyWidget.EmptyWidget, {
    header: i18nString30(UIStrings30.noCallsPlaceholderTitle),
    text: i18nString30(UIStrings30.noCallsPlaceholder)
  })}
        `}
      </div>
      <devtools-split-view slot="sidebar"
                           direction="column"
                           sidebar-position="second"
                           name="webmcp-details-split-view"
                           show=${input.selectedTool ? "both" : "main"}>
        <div slot="main" class="tool-list" jslog=${VisualLogging21.section("tool-list")}>
          <div class="section-title">${i18nString30(UIStrings30.toolRegistry)}</div>
          ${tools.length === 0 ? html21`
          ${UI30.Widget.widget(UI30.EmptyWidget.EmptyWidget, {
    header: i18nString30(UIStrings30.noToolsPlaceholderTitle),
    text: i18nString30(UIStrings30.noToolsPlaceholder)
  })}
          ` : html21`
            <devtools-list class="square-corners">
              ${tools.map((tool) => html21`
                    <div class=${Directives9.classMap({ "tool-item": true, selected: tool === input.selectedTool?.tool })}
                         jslog=${VisualLogging21.item().track({ click: true }).context("tool")}
                         @click=${() => input.onToolSelect(tool)}
                         @contextmenu=${(e) => onToolContextMenu(e, tool)}>
                    <div class="tool-name-container">
                      <div class="tool-name source-code">${tool.name}</div>
                    <div class="tool-icons">
                      ${getIconGroupsFromStats(toolStats.stats.get(tool)).map((group) => html21`
                        <icon-button
                          .data=${{
    groups: [group],
    clickHandler: () => onIconClick(tool.name, group.status)
  }}
                          jslog=${VisualLogging21.action("filter-by-status").track({ click: true })}
                          @click=${(e) => e.stopPropagation()}></icon-button>`)}
                    </div>
                    </div>
                    <div class="tool-description">${tool.description}</div>
                </div>`)}
            </devtools-list>
          `}
        </div>
        <div slot="sidebar" class="tool-details" jslog=${VisualLogging21.section("tool-details")}>
          <div class="section-title">
            <devtools-button
              .iconName=${"cross"}
              .size=${Buttons12.Button.Size.SMALL}
              .variant=${Buttons12.Button.Variant.ICON}
              .jslogContext=${"close"}
              title=${i18nString30(UIStrings30.close)}
              @click=${() => input.onToolSelect(null)}
            ></devtools-button>
            <span>${i18nString30(UIStrings30.toolDetails)}</span>
          </div>
          ${input.selectedTool ? html21`
            <div class="sidebar-tool-details">
              ${widget12(ToolDetailsWidget, { tool: input.selectedTool.tool })}
            </div>
            <div class="section-title">
              <span>${i18nString30(UIStrings30.runTool)}</span>
              <div style="flex: auto;"></div>
              <devtools-button
                .iconName=${"import"}
                .size=${Buttons12.Button.Size.SMALL}
                .variant=${Buttons12.Button.Variant.TEXT}
                .jslogContext=${"paste"}
                title=${i18nString30(UIStrings30.pasteTooltip)}
                @click=${input.onPaste}
              >${i18nString30(UIStrings30.paste)}</devtools-button>
            </div>
            <devtools-widget
              class="json-editor-widget"
              ${widget12(ProtocolMonitor.JSONEditor.JSONEditor, {
    displayTargetSelector: false,
    displayCommandInput: false,
    displayToolbar: false,
    ...getJSONEditorParameters(input.selectedTool.tool),
    commandToDisplay: {
      command: input.selectedTool.tool.name,
      parameters: input.selectedTool.parameters || {}
    }
  })}
              ${UI30.Widget.widgetRef(ProtocolMonitor.JSONEditor.JSONEditor, (e) => {
    editorWidget = e;
  })}
              @submiteditor=${(e) => input.onRunTool({ data: e.detail })}
            ></devtools-widget>
            <devtools-button
              class="webmcp-run-tool-button"
              .variant=${Buttons12.Button.Variant.OUTLINED}
              .size=${Buttons12.Button.Size.SMALL}
              .jslogContext=${"run-tool"}
              @click=${() => {
    if (editorWidget && input.selectedTool) {
      const params = editorWidget.getParameters();
      input.onRunTool({
        data: {
          command: input.selectedTool.tool.name,
          parameters: params
        }
      });
    }
  }}>${i18nString30(UIStrings30.runTool)}</devtools-button>
          ` : nothing14}
        </div>
      </devtools-split-view>
    </devtools-split-view>
  `, target);
};
var WebMCPView = class extends UI30.Widget.VBox {
  #view;
  #selectedTool = null;
  #selectedCall = null;
  #selectedTab = void 0;
  #lastDevToolsInvocationId = null;
  #filterState = {
    text: ""
  };
  constructor(target, view = DEFAULT_VIEW16) {
    super(target);
    this.#view = view;
    SDK25.TargetManager.TargetManager.instance().observeModels(WebMCP2.WebMCPModel.WebMCPModel, {
      modelAdded: (model) => this.#webMCPModelAdded(model),
      modelRemoved: (model) => this.#webMCPModelRemoved(model)
    });
    this.requestUpdate();
  }
  #webMCPModelAdded(model) {
    model.addEventListener(WebMCP2.WebMCPModel.Events.TOOLS_ADDED, this.requestUpdate, this);
    model.addEventListener(WebMCP2.WebMCPModel.Events.TOOLS_REMOVED, this.#toolsRemoved, this);
    model.addEventListener(WebMCP2.WebMCPModel.Events.TOOL_INVOKED, this.#toolInvoked, this);
    model.addEventListener(WebMCP2.WebMCPModel.Events.TOOL_RESPONDED, this.requestUpdate, this);
  }
  #webMCPModelRemoved(model) {
    model.removeEventListener(WebMCP2.WebMCPModel.Events.TOOLS_ADDED, this.requestUpdate, this);
    model.removeEventListener(WebMCP2.WebMCPModel.Events.TOOLS_REMOVED, this.#toolsRemoved, this);
    model.removeEventListener(WebMCP2.WebMCPModel.Events.TOOL_INVOKED, this.#toolInvoked, this);
    model.removeEventListener(WebMCP2.WebMCPModel.Events.TOOL_RESPONDED, this.requestUpdate, this);
    if (this.#selectedTool && model.toolForId(this.#selectedTool.tool.toolId) === this.#selectedTool.tool) {
      this.#selectedTool = null;
    }
    if (this.#selectedCall && model.toolCallForId(this.#selectedCall.invocationId) === this.#selectedCall) {
      this.#selectedCall = null;
    }
    if (this.isShowing()) {
      this.requestUpdate();
    }
  }
  #toolInvoked(event) {
    const call = event.data;
    if (call.invocationId === this.#lastDevToolsInvocationId) {
      this.#selectedCall = call;
      this.#lastDevToolsInvocationId = null;
    }
    this.requestUpdate();
  }
  #toolsRemoved(event) {
    if (this.#selectedTool && event.data.includes(this.#selectedTool.tool)) {
      this.#selectedTool = null;
    }
    this.requestUpdate();
  }
  #handleClearLogClick = () => {
    const models = SDK25.TargetManager.TargetManager.instance().models(WebMCP2.WebMCPModel.WebMCPModel);
    for (const model of models) {
      model.clearCalls();
    }
    this.#selectedCall = null;
    this.requestUpdate();
  };
  #handleFilterChange = (filters) => {
    this.#filterState = filters;
    this.requestUpdate();
  };
  #getTools() {
    const models = SDK25.TargetManager.TargetManager.instance().models(WebMCP2.WebMCPModel.WebMCPModel);
    const tools = models.flatMap((model) => model.tools.toArray());
    return tools.sort((a, b) => a.name.localeCompare(b.name));
  }
  revealTool(tool) {
    if (!this.#getTools().includes(tool)) {
      return;
    }
    this.#selectedTool = { tool };
    this.requestUpdate();
  }
  wasShown() {
    super.wasShown();
    this.requestUpdate();
  }
  performUpdate() {
    const models = SDK25.TargetManager.TargetManager.instance().models(WebMCP2.WebMCPModel.WebMCPModel);
    const toolCalls = models.flatMap((model) => model.toolCalls);
    const filteredCalls = filterToolCalls(toolCalls, this.#filterState);
    const tools = this.#getTools();
    const input = {
      tools,
      selectedTool: this.#selectedTool,
      onToolSelect: (tool) => {
        this.#selectedTool = tool ? { tool } : null;
        this.requestUpdate();
      },
      onRevealTool: (tool, parameters) => {
        this.#selectedTool = { tool, parameters };
        this.requestUpdate();
      },
      selectedCall: this.#selectedCall,
      selectedTab: this.#selectedTab,
      onCallSelect: (call, tabId) => {
        if (call === null) {
          this.#selectedCall = null;
        } else if (this.#selectedCall === null) {
          this.#selectedCall = call;
          this.#selectedTab = tabId;
        } else {
          this.#selectedCall = call;
          this.#selectedTab = void 0;
        }
        this.requestUpdate();
      },
      onTabSelect: (tabId) => {
        this.#selectedTab = tabId;
      },
      toolCalls: filteredCalls,
      filters: this.#filterState,
      onClearLogClick: this.#handleClearLogClick,
      onFilterChange: this.#handleFilterChange,
      onRunTool: async (event) => {
        if (this.#selectedTool) {
          this.#selectedTool.parameters = event.data.parameters || {};
          this.#lastDevToolsInvocationId = await this.#selectedTool.tool.invoke(this.#selectedTool.parameters) ?? null;
          if (this.#lastDevToolsInvocationId) {
            const models2 = SDK25.TargetManager.TargetManager.instance().models(WebMCP2.WebMCPModel.WebMCPModel);
            const call = models2.flatMap((model) => model.toolCalls).find((c) => c.invocationId === this.#lastDevToolsInvocationId);
            if (call) {
              this.#selectedCall = call;
              this.#lastDevToolsInvocationId = null;
            }
          }
          this.requestUpdate();
        }
      },
      onPaste: async () => {
        try {
          const text = await navigator.clipboard.readText();
          const json = JSON.parse(text);
          if (typeof json !== "object" || json === null || Array.isArray(json)) {
            throw new Error("Pasted JSON must be an object");
          }
          if (this.#selectedTool) {
            this.#selectedTool.parameters = json;
            this.requestUpdate();
          }
        } catch {
        }
      }
    };
    this.#view(input, void 0, this.contentElement);
    this.#selectedTab = void 0;
  }
};
var schemaObjectTreeCache = /* @__PURE__ */ new WeakMap();
function getSchemaObjectTree(schema) {
  let objectTree = schemaObjectTreeCache.get(schema);
  if (!objectTree) {
    objectTree = new ObjectUI2.ObjectPropertiesSection.ObjectTree(new SDK25.RemoteObject.LocalJSONObject(schema), {
      readOnly: true,
      propertiesMode: ObjectUI2.ObjectPropertiesSection.ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED
    });
    objectTree.expanded = true;
    schemaObjectTreeCache.set(schema, objectTree);
  }
  return objectTree;
}
var PAYLOAD_DEFAULT_VIEW = (input, output, target) => {
  if (input.valueObject === void 0 && input.valueString === void 0 && !input.errorText && !input.symbolizedError) {
    render22(nothing14, target);
    return;
  }
  const isParsable = input.valueObject !== void 0;
  const createPayload = (parsedInput) => {
    const object = new SDK25.RemoteObject.LocalJSONObject(parsedInput);
    const objectTree = new ObjectUI2.ObjectPropertiesSection.ObjectTree(object, {
      readOnly: true,
      propertiesMode: ObjectUI2.ObjectPropertiesSection.ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED
    });
    objectTree.expanded = true;
    return html21`<devtools-tree .template=${html21`
          <style>${ObjectUI2.ObjectPropertiesSection.objectValueStyles}</style>
          <style>${ObjectUI2.ObjectPropertiesSection.objectPropertiesSectionStyles}</style>
          <ul role="tree">
            <li role=treeitem class="object-properties-section-root-element object-properties-section source-code" open>
              ${object.description}
              ${object.hasChildren ? ObjectUI2.ObjectPropertiesSection.renderObjectTree(objectTree) : nothing14}
            </li>
          </ul>
        `}></devtools-tree>`;
  };
  const createSourceText = (text) => html21`<div class="payload-value source-code">${text}</div>`;
  const createErrorText = (text) => html21`<div class="payload-value source-code error-text">${text}</div>`;
  const createException = (error) => {
    if (!error) {
      return nothing14;
    }
    return html21`
      <div class="payload-value source-code error-text">
        <devtools-widget
          ${UI30.Widget.widget(Console2.SymbolizedErrorWidget.SymbolizedErrorWidget, { error })}
        ></devtools-widget>
      </div>
    `;
  };
  render22(
    html21`
    <style>${webMCPView_css_default}</style>
    <div class="call-payload-view">
      <div class="call-payload-content">
            ${isParsable ? createPayload(input.valueObject) : input.valueString !== void 0 ? createSourceText(input.valueString) : input.symbolizedError ? createException(input.symbolizedError) : input.errorText ? createErrorText(input.errorText) : nothing14}
      </div>
    </div>
  `,
    target
  );
};
var PayloadWidget = class extends UI30.Widget.Widget {
  #valueObject;
  #valueString;
  #errorText;
  #symbolizedErrorPromise;
  #symbolizedError;
  #view;
  constructor(element, view = PAYLOAD_DEFAULT_VIEW) {
    super(element);
    this.#view = view;
  }
  set valueObject(valueObject) {
    this.#valueObject = valueObject;
    this.requestUpdate();
  }
  get valueObject() {
    return this.#valueObject;
  }
  set valueString(valueString) {
    this.#valueString = valueString;
    this.requestUpdate();
  }
  get valueString() {
    return this.#valueString;
  }
  set errorText(errorText) {
    this.#errorText = errorText;
    this.requestUpdate();
  }
  get errorText() {
    return this.#errorText;
  }
  async #updateSymbolizedError(symbolizedErrorPromise) {
    if (this.#symbolizedErrorPromise === symbolizedErrorPromise) {
      return;
    }
    this.#symbolizedErrorPromise = symbolizedErrorPromise;
    this.#symbolizedError = void 0;
    this.requestUpdate();
    const symbolizedError = await symbolizedErrorPromise;
    if (this.#symbolizedErrorPromise === symbolizedErrorPromise) {
      this.#symbolizedError = symbolizedError || null;
      this.requestUpdate();
    }
  }
  set symbolizedError(symbolizedErrorPromise) {
    void this.#updateSymbolizedError(symbolizedErrorPromise);
  }
  get symbolizedError() {
    return this.#symbolizedErrorPromise;
  }
  wasShown() {
    super.wasShown();
    this.requestUpdate();
  }
  performUpdate() {
    const input = {
      valueObject: this.#valueObject,
      valueString: this.#valueString,
      errorText: this.#errorText,
      symbolizedError: this.#symbolizedError
    };
    this.#view(input, void 0, this.contentElement);
  }
};
var TOOL_DETAILS_VIEW = (input, output, target) => {
  if (!input.tool) {
    render22(nothing14, target);
    return;
  }
  const tool = input.tool;
  const origin = input.origin;
  const flags = tool.flags;
  const outputSchema = tool.outputSchema;
  const formatter = new Intl.ListFormat(i18n59.DevToolsLocale.DevToolsLocale.instance().locale, {
    style: "short",
    type: "unit"
  });
  const formattedFlags = formatter.format(flags);
  render22(html21`
    <style>${webMCPView_css_default}</style>
    <div class="tool-details-grid">
      <div class="label">${i18nString30(UIStrings30.name)}</div>
      <div class="value source-code">${tool.name}</div>
      <div class="label">${i18nString30(UIStrings30.description)}</div>
      <div class="value">${tool.description}</div>
      ${flags.length > 0 ? html21`
      <div class="label">${i18nString30(UIStrings30.flags)}</div>
      <div class="value">${formattedFlags}</div>
      ` : nothing14}
      ${outputSchema ? html21`
      <div class="label">${i18nString30(UIStrings30.outputSchema)}</div>
      <div class="value schema">
        ${widget12(ObjectUI2.ObjectPropertiesSection.ObjectPropertiesSectionWidget, {
    objectTree: getSchemaObjectTree(outputSchema),
    skipProto: true,
    showOverflow: false
  })}
      </div>
      ` : nothing14}
      ${tool.frame ? html21`
      <div class="label">${i18nString30(UIStrings30.frame)}</div>
      <div class="value">${Components4.Linkifier.Linkifier.linkifyRevealable(tool.frame, tool.frame.displayName())}</div>
      ` : nothing14}
      ${origin instanceof SDK25.DOMModel.DOMNode ? html21`
      <div class="label">${i18nString30(UIStrings30.origin)}</div>
      <div class="value tool-origin-container">
        <span
            class="node-text-container source-code tool-origin-node"
            data-label="true"
            @mouseenter=${() => input.highlightNode(origin)}
            @mouseleave=${input.clearHighlight}>
          <devtools-node-text .data=${{
    nodeId: origin.getAttribute("id") || void 0,
    nodeTitle: origin.nodeNameInCorrectCase(),
    nodeClasses: origin.getAttribute("class")?.split(/\s+/).filter((s) => Boolean(s))
  }}>
          </devtools-node-text>
        </span>
        <devtools-button class="show-element"
           .title=${i18nString30(UIStrings30.viewInElementsPanel)}
           aria-label=${i18nString30(UIStrings30.viewInElementsPanel)}
           .iconName=${"select-element"}
           .jslogContext=${"elements.select-element"}
           .size=${Buttons12.Button.Size.SMALL}
           .variant=${Buttons12.Button.Variant.ICON}
           @click=${() => input.revealNode(origin)}
           ></devtools-button>
      </div>` : origin ? html21`
      <div class="label">${i18nString30(UIStrings30.origin)}</div>
      <div class="value stack-trace">
        ${widget12(
    Components4.JSPresentationUtils.StackTracePreviewContent,
    { stackTrace: origin, options: { expandable: true } }
  )}
      </div>` : nothing14}
    </div>
    ${input.isUnregistered ? html21`
      <div class="call-to-action">
        <div class="call-to-action-body">
          <div class="explanation">
            <devtools-icon class="inline-icon medium" name="warning-filled"></devtools-icon>
            ${i18nString30(UIStrings30.toolUnregisteredNotice)}
          </div>
        </div>
      </div>
    ` : nothing14}
  `, target);
};
var ToolDetailsWidget = class extends UI30.Widget.Widget {
  #tool = null;
  #origin;
  #isUnregistered = false;
  #view;
  constructor(element, view = TOOL_DETAILS_VIEW) {
    super(element);
    this.#view = view;
  }
  set isUnregistered(isUnregistered) {
    if (this.#isUnregistered === isUnregistered) {
      return;
    }
    this.#isUnregistered = isUnregistered;
    this.requestUpdate();
  }
  get isUnregistered() {
    return this.#isUnregistered;
  }
  set tool(tool) {
    if (this.#tool === tool) {
      return;
    }
    this.#tool = tool;
    this.#origin = void 0;
    if (this.#tool) {
      void this.#setToolOrigin(this.#tool);
    }
    this.requestUpdate();
  }
  async #setToolOrigin(tool) {
    const origin = await (tool.node ? tool.node.resolvePromise() : tool.stackTrace);
    if (this.#tool === tool && origin) {
      this.#origin = origin;
      this.requestUpdate();
    }
  }
  get tool() {
    return this.#tool;
  }
  #highlightNode = (node) => {
    node.highlight();
  };
  #clearHighlight = () => {
    SDK25.OverlayModel.OverlayModel.hideDOMNodeHighlight(SDK25.TargetManager.TargetManager.instance());
  };
  #revealNode = (node) => {
    void Common18.Revealer.reveal(node);
    void node.scrollIntoView();
  };
  performUpdate() {
    const viewInput = {
      tool: this.#tool,
      isUnregistered: this.#isUnregistered,
      origin: this.#origin,
      highlightNode: this.#highlightNode,
      clearHighlight: this.#clearHighlight,
      revealNode: this.#revealNode
    };
    this.#view(viewInput, void 0, this.contentElement);
  }
  wasShown() {
    super.wasShown();
    this.requestUpdate();
  }
};
var parsedSchemaCache = /* @__PURE__ */ new WeakMap();
function parseToolSchema(schema) {
  if (typeof schema === "object" && schema !== null) {
    const cached = parsedSchemaCache.get(schema);
    if (cached) {
      return cached;
    }
  }
  const typesByName = /* @__PURE__ */ new Map();
  const enumsByName = /* @__PURE__ */ new Map();
  const simpleTypesByName = /* @__PURE__ */ new Map();
  let typeCount = 0;
  function createEnumRecord(values) {
    const enumRecord = {};
    for (const val of values) {
      enumRecord[String(val)] = String(val);
    }
    return enumRecord;
  }
  function preScanDefinition(name, def) {
    if (typeof def === "boolean") {
      return;
    }
    if (def.type === "string" && def.enum) {
      enumsByName.set(name, createEnumRecord(def.enum));
    } else if (def.type && typeof def.type === "string" && def.type !== "object" && def.type !== "array") {
      let paramType = ProtocolMonitor.JSONEditor.ParameterType.STRING;
      switch (def.type) {
        case "number":
        case "integer":
          paramType = ProtocolMonitor.JSONEditor.ParameterType.NUMBER;
          break;
        case "boolean":
          paramType = ProtocolMonitor.JSONEditor.ParameterType.BOOLEAN;
          break;
      }
      simpleTypesByName.set(name, paramType);
    }
  }
  function parseDefinition(name, def) {
    if (typeof def === "boolean") {
      return;
    }
    if (def.type === "object" && def.properties) {
      const nestedParams = [];
      for (const [key, value] of Object.entries(def.properties)) {
        const isOpt = !(def.required || []).includes(key);
        nestedParams.push(parseProperty(key, value, isOpt));
      }
      typesByName.set(name, nestedParams);
    }
  }
  if (schema.definitions) {
    for (const [name, def] of Object.entries(schema.definitions)) {
      preScanDefinition(name, def);
    }
  }
  if (schema.$defs) {
    for (const [name, def] of Object.entries(schema.$defs)) {
      preScanDefinition(name, def);
    }
  }
  if (schema.definitions) {
    for (const [name, def] of Object.entries(schema.definitions)) {
      parseDefinition(name, def);
    }
  }
  if (schema.$defs) {
    for (const [name, def] of Object.entries(schema.$defs)) {
      parseDefinition(name, def);
    }
  }
  function parseProperty(name, propDef, optional) {
    if (typeof propDef === "boolean") {
      return {
        name,
        optional,
        description: "",
        type: ProtocolMonitor.JSONEditor.ParameterType.STRING,
        isCorrectType: true
      };
    }
    const prop = propDef;
    if (prop.$ref) {
      const typeRef = prop.$ref.split("/").pop() || "";
      let paramType2 = ProtocolMonitor.JSONEditor.ParameterType.OBJECT;
      if (enumsByName.has(typeRef)) {
        paramType2 = ProtocolMonitor.JSONEditor.ParameterType.STRING;
      } else {
        const simpleType = simpleTypesByName.get(typeRef);
        if (simpleType !== void 0) {
          paramType2 = simpleType;
        }
      }
      return {
        name,
        optional,
        description: prop.description || "",
        type: paramType2,
        typeRef,
        isCorrectType: true
      };
    }
    const typeStr = Array.isArray(prop.type) ? prop.type[0] : prop.type;
    let type = typeStr === "integer" ? "number" : typeStr;
    if (!typeStr) {
      if (prop.properties) {
        type = "object";
      } else if (prop.items) {
        type = "array";
      } else {
        type = "unknown";
      }
    }
    const description = prop.description || "";
    let paramType = ProtocolMonitor.JSONEditor.ParameterType.UNKNOWN;
    switch (type) {
      case "string":
        paramType = ProtocolMonitor.JSONEditor.ParameterType.STRING;
        break;
      case "number":
        paramType = ProtocolMonitor.JSONEditor.ParameterType.NUMBER;
        break;
      case "boolean":
        paramType = ProtocolMonitor.JSONEditor.ParameterType.BOOLEAN;
        break;
      case "object":
        paramType = ProtocolMonitor.JSONEditor.ParameterType.OBJECT;
        break;
      case "array":
        paramType = ProtocolMonitor.JSONEditor.ParameterType.ARRAY;
        break;
    }
    const base = {
      name,
      optional,
      description,
      type: paramType,
      isCorrectType: true
    };
    if (type === "object") {
      if (prop.properties) {
        const typeRef = `Object_${++typeCount}`;
        const nestedParams = [];
        for (const [key, value] of Object.entries(prop.properties)) {
          const isOpt = !(prop.required || []).includes(key);
          nestedParams.push(parseProperty(key, value, isOpt));
        }
        typesByName.set(typeRef, nestedParams);
        base.typeRef = typeRef;
      } else {
        base.isKeyEditable = true;
      }
    } else if (type === "array") {
      const items = prop.items && !Array.isArray(prop.items) && typeof prop.items !== "boolean" ? prop.items : void 0;
      if (items) {
        const itemTypeStr = Array.isArray(items.type) ? items.type[0] : items.type;
        if (items.$ref) {
          base.typeRef = items.$ref.split("/").pop() || "";
        } else if (itemTypeStr === "object" && items.properties) {
          const typeRef = `Object_${++typeCount}`;
          const nestedParams = [];
          for (const [key, value] of Object.entries(items.properties)) {
            const isOpt = !(items.required || []).includes(key);
            nestedParams.push(parseProperty(key, value, isOpt));
          }
          typesByName.set(typeRef, nestedParams);
          base.typeRef = typeRef;
        } else if (itemTypeStr) {
          const itemType = itemTypeStr === "integer" ? "number" : itemTypeStr;
          if (itemType === "string" && items.enum) {
            const typeRef = `Enum_${++typeCount}`;
            enumsByName.set(typeRef, createEnumRecord(items.enum));
            base.typeRef = typeRef;
          } else {
            base.typeRef = itemType;
          }
        } else {
          base.typeRef = "string";
        }
      } else {
        base.typeRef = "string";
      }
    } else if (type === "string" && prop.enum) {
      const typeRef = `Enum_${++typeCount}`;
      enumsByName.set(typeRef, createEnumRecord(prop.enum));
      base.typeRef = typeRef;
    }
    return base;
  }
  const parameters = [];
  if ((schema.type === "object" || !schema.type) && schema.properties) {
    for (const [key, value] of Object.entries(schema.properties)) {
      const isOpt = !(schema.required || []).includes(key);
      parameters.push(parseProperty(key, value, isOpt));
    }
  }
  const result = { parameters, typesByName, enumsByName };
  if (typeof schema === "object" && schema !== null) {
    parsedSchemaCache.set(schema, result);
  }
  return result;
}

// ../../front_end/panels/application/WebMCPTreeElement.ts
var WebMCPTreeElement = class extends ApplicationPanelTreeElement {
  #view;
  constructor(storagePanel) {
    super(storagePanel, i18n61.i18n.lockedString("WebMCP"), false, "web-mcp");
    const icon = createIcon9("document");
    this.setLeadingIcons([icon]);
    const newBadge = UI31.UIUtils.maybeCreateNewBadge("web-mcp");
    if (newBadge) {
      this.setTrailingIcons([newBadge]);
    }
  }
  get itemURL() {
    return "webMcp://";
  }
  onselect(selectedByUser) {
    super.onselect(selectedByUser);
    if (!this.#view) {
      this.#view = new WebMCPView();
    }
    this.showView(this.#view);
    UI31.UIUserMetrics.UIUserMetrics.instance().panelShown("web-mcp");
    return false;
  }
  revealTool(tool) {
    if (!this.#view) {
      this.#view = new WebMCPView();
    }
    this.#view.revealTool(tool);
    this.revealAndSelect(true);
  }
};

// ../../front_end/panels/application/ApplicationPanelSidebar.ts
var { ifDefined: ifDefined3, repeat: repeat4 } = Directives10;
var { clonedRef } = UI32.UIUtils;
function syncSectionChildren(listItem, title, children) {
  if (!listItem) {
    return;
  }
  const sectionTreeElement = UI32.TreeOutline.TreeElement.getTreeElementBylistItemNode(listItem);
  if (!sectionTreeElement) {
    return;
  }
  sectionTreeElement.setCollapsible(false);
  UI32.ARIAUtils.markAsHeading(sectionTreeElement.listItemElement, 3);
  UI32.ARIAUtils.setLabel(sectionTreeElement.childrenListElement, title);
  const nextSet = new Set(children);
  for (const existing of [...sectionTreeElement.children()]) {
    if (!nextSet.has(existing)) {
      sectionTreeElement.removeChild(existing);
    }
  }
  for (let i = 0; i < children.length; ++i) {
    const child = children[i];
    if (sectionTreeElement.childAt(i) !== child) {
      if (child.parent) {
        child.parent.removeChild(child);
      }
      sectionTreeElement.insertChild(child, i);
    }
  }
}
var UIStrings31 = {
  /**
   * @description Tree item label for Sub Apps in the sidebar of the Application panel.
   */
  subApps: "Sub apps",
  /**
   * @description Tree item label for Sibling Sub Apps in the sidebar of the Application panel.
   */
  siblingSubApps: "Sibling sub apps",
  /**
   * @description Section header for the application section in the sidebar of the Application panel.
   */
  application: "Application",
  /**
   * @description Tree item label for ads in the sidebar of the Application panel.
   */
  ads: "Ads",
  /**
   * @description Tooltip for the experimental feature icon next to the ads item in the sidebar of the Application panel.
   */
  experimental: "Experimental",
  /**
   * @description Tree item label for storage in the sidebar of the Application panel.
   */
  storage: "Storage",
  /**
   * @description Empty state text displayed when no local storage is detected in the Application panel.
   */
  noLocalStorage: "No local storage detected",
  /**
   * @description Tree item label for local storage in the sidebar of the Application panel.
   */
  localStorage: "Local storage",
  /**
   * @description Informational text describing the local storage view in the Application panel.
   */
  localStorageDescription: "On this page you can view, add, edit, and delete local storage key-value pairs",
  /**
   * @description Tree item label for session storage in the sidebar of the Application panel.
   */
  sessionStorage: "Session storage",
  /**
   * @description Empty state text displayed when no session storage is detected in the Application panel.
   */
  noSessionStorage: "No session storage detected",
  /**
   * @description Informational text describing the session storage view in the Application panel.
   */
  sessionStorageDescription: "On this page you can view, add, edit, and delete session storage key-value pairs",
  /**
   * @description Tree item label for extension storage in the sidebar of the Application panel.
   */
  extensionStorage: "Extension storage",
  /**
   * @description Empty state text displayed when no extension storage is detected in the Application panel.
   */
  noExtensionStorage: "No extension storage detected",
  /**
   * @description Informational text describing the extension storage view in the Application panel.
   */
  extensionStorageDescription: "On this page you can view, add, edit, and delete extension storage key-value pairs",
  /**
   * @description Label for extension session storage in the Application panel.
   */
  extensionSessionStorage: "Session",
  /**
   * @description Label for extension local storage in the Application panel.
   */
  extensionLocalStorage: "Local",
  /**
   * @description Label for extension sync storage in the Application panel.
   */
  extensionSyncStorage: "Sync",
  /**
   * @description Label for extension managed storage in the Application panel.
   */
  extensionManagedStorage: "Managed",
  /**
   * @description Tree item label for cookies in the sidebar of the Application panel.
   */
  cookies: "Cookies",
  /**
   * @description Empty state text displayed when no cookies are set in the Application panel.
   */
  noCookies: "No cookies set",
  /**
   * @description Informational text describing the cookies view in the Application panel.
   */
  cookiesDescription: "On this page you can view, add, edit, and delete cookies",
  /**
   * @description Tree item label for background services in the sidebar of the Application panel.
   */
  backgroundServices: "Background services",
  /**
   * @description Tree item label for frames in the sidebar of the Application panel.
   */
  frames: "Frames",
  /**
   * @description Tree item label for the web app manifest in the sidebar of the Application panel.
   */
  manifest: "Manifest",
  /**
   * @description Tree item label for IndexedDB in the sidebar of the Application panel.
   */
  indexeddb: "IndexedDB",
  /**
   * @description Empty state text displayed when no IndexedDB database is detected in the Application panel.
   */
  noIndexeddb: "No IndexedDB detected",
  /**
   * @description Informational text describing the IndexedDB view in the Application panel.
   */
  indexeddbDescription: "On this page you can view and delete IndexedDB key-value pairs and databases",
  /**
   * @description Context menu item to refresh IndexedDB in the Application panel sidebar.
   */
  refreshIndexeddb: "Refresh IndexedDB",
  /**
   * @description Tooltip for an empty database showing its version in the IndexedDB tree item in the Application panel sidebar.
   * @example {1.0} PH1
   */
  versionSEmpty: "Version: {PH1} (empty)",
  /**
   * @description Tooltip for a database showing its version in the IndexedDB tree item in the Application panel sidebar.
   * @example {1.0} PH1
   */
  versionS: "Version: {PH1}",
  /**
   * @description Context menu item to clear data in the Application panel sidebar.
   */
  clear: "Clear",
  /**
   * @description Tooltip for an object store showing its key path in the IndexedDB tree item in the Application panel sidebar.
   * @example {"key path"} PH1
   */
  keyPathS: "Key path: {PH1}",
  /**
   * @description Tree item label for local files in the sidebar of the Application panel.
   */
  localFiles: "Local files",
  /**
   * @description Tooltip for a cookie domain showing which frames use its cookies in the Application panel sidebar.
   * @example {https://example.com} PH1
   */
  cookiesUsedByFramesFromS: "Cookies used by frames from {PH1}",
  /**
   * @description Tree item label for opened windows in the sidebar of the Application panel.
   */
  openedWindows: "Opened windows",
  /**
   * @description Informational text describing the opened windows view in the Application panel.
   */
  openedWindowsDescription: "On this page you can view windows opened via `window.open()`",
  /**
   * @description Tree item label for Web Workers in the sidebar of the Application panel.
   */
  webWorkers: "Web Workers",
  /**
   * @description Tree item label in the frame tree when no document is detected in the Application panel sidebar.
   */
  documentNotAvailable: "No document detected",
  /**
   * @description Informational text explaining that a document was generated dynamically via document.write().
   */
  theContentOfThisDocumentHasBeen: "The content of this document has been generated dynamically via `document.write()`",
  /**
   * @description Tree item label for an opened window without a title in the sidebar of the Application panel.
   */
  windowWithoutTitle: "Window without title",
  /**
   * @description Fallback tree item label for a worker without a title or URL in the sidebar of the Application panel.
   */
  worker: "worker",
  /**
   * @description Informational text describing the dedicated workers view in the Application panel.
   */
  workerDescription: "On this page you can view dedicated workers added by the parent frame",
  /**
   * @description Accessibility announcement indicating that invoking the element scrolls to the top of the manifest.
   */
  onInvokeManifestAlert: "Manifest: invoke to scroll to the top of manifest",
  /**
   * @description Accessibility announcement indicating that invoking the element scrolls to a section in the manifest.
   * @example {"Identity"} PH1
   */
  beforeInvokeAlert: "{PH1}: invoke to scroll to this section in manifest",
  /**
   * @description Accessibility announcement indicating that the manifest view was scrolled to a section.
   * @example {"Identity"} PH1
   */
  onInvokeAlert: "Scrolled to {PH1}",
  /**
   * @description Accessibility label for the Application panel sidebar.
   */
  applicationSidebarPanel: "Application panel sidebar",
  /**
   * @description Informational text describing a frame's resources in the Application panel.
   */
  resourceDescription: "On this page you can view the frame\u2019s resources",
  /**
   * @description Tree item label in the Application panel sidebar for private verification tokens, a Privacy Sandbox API that allows sites to convey limited, privacy-preserving information across origins (https://github.com/explainers-by-googlers/private-verification-tokens).
   */
  privateVerificationTokens: "Private verification tokens"
};
var str_31 = i18n63.i18n.registerUIStrings("panels/application/ApplicationPanelSidebar.ts", UIStrings31);
var i18nString31 = i18n63.i18n.getLocalizedString.bind(void 0, str_31);
function assertNotMainTarget(targetId) {
  if (targetId === "main") {
    throw new Error("Unexpected main target id");
  }
}
function nameForExtensionStorageArea(storageArea) {
  switch (storageArea) {
    case Extensions.StorageArea.Session:
      return i18nString31(UIStrings31.extensionSessionStorage);
    case Extensions.StorageArea.Local:
      return i18nString31(UIStrings31.extensionLocalStorage);
    case Extensions.StorageArea.Sync:
      return i18nString31(UIStrings31.extensionSyncStorage);
    case Extensions.StorageArea.Managed:
      return i18nString31(UIStrings31.extensionManagedStorage);
    default:
      throw new Error(`Unrecognized storage type: ${storageArea}`);
  }
}
var DEFAULT_VIEW17 = (input, _output, target) => {
  render23(
    html22`
    <devtools-tree
      class="resources-sidebar filter-all"
      autofocus
      navigation-variant
      hide-overflow
      @mousemove=${(event) => {
      const targetNode = event.composedPath()[0];
      if (!(targetNode instanceof Node)) {
        return;
      }
      const listNode = UI32.UIUtils.enclosingNodeOrSelfWithNodeName(targetNode, "li");
      input.onTreeElementHover(
        listNode ? UI32.TreeOutline.TreeElement.getTreeElementBylistItemNode(listNode) : void 0
      );
    }}
      @mouseleave=${input.onMouseLeave}
      .template=${html22`
        <style>${resourcesSidebar_css_default}</style>
        <ul role="tree" aria-label=${i18nString31(UIStrings31.applicationSidebarPanel)}>
          ${repeat4(input.sections, (section9) => section9.jslogContext, (section9) => html22`
            <li role="treeitem"
                class="storage-group-list-item always-parent"
                aria-label=${ifDefined3(section9.ariaLabel)}
                jslog-context=${section9.jslogContext}
                selectable="false"
                open
                ${clonedRef((el) => syncSectionChildren(el, section9.title, section9.children))}>
              ${section9.title}
              <ul role="group" aria-label=${section9.title}></ul>
            </li>`)}
        </ul>`}
    ></devtools-tree>`,
    target,
    { container: { attributes: { style: "contain: layout style;" } } }
  );
};
var ApplicationPanelSidebar = class extends UI32.Widget.VBox {
  panel;
  #view;
  #applicationChildren = [];
  #storageChildren = [];
  #backgroundServiceChildren = [];
  #manifestTreeElement;
  serviceWorkersTreeElement;
  localStorageListTreeElement;
  sessionStorageListTreeElement;
  extensionStorageListTreeElement;
  indexedDBListTreeElement;
  cookieListTreeElement;
  trustTokensTreeElement;
  privateVerificationTokensTreeElement;
  cacheStorageListTreeElement;
  storageBucketsTreeElement;
  backForwardCacheListTreeElement;
  backgroundFetchTreeElement;
  backgroundSyncTreeElement;
  bounceTrackingMitigationsTreeElement;
  notificationsTreeElement;
  paymentHandlerTreeElement;
  periodicBackgroundSyncTreeElement;
  pushMessagingTreeElement;
  reportingApiTreeElement;
  webMcpTreeElement;
  subAppsTreeElement;
  adsTreeElement;
  storageTreeElement;
  deviceBoundSessionsRootTreeElement;
  deviceBoundSessionsModel;
  preloadingSummaryTreeElement;
  resourcesSection;
  domStorageTreeElements;
  #reselectRemovedDOMStorage = null;
  extensionIdToStorageTreeParentElement;
  extensionStorageModels;
  extensionStorageTreeElements;
  domains;
  // Holds main frame target.
  target;
  previousHoveredElement;
  constructor(elementOrPanel, panelOrView, view = DEFAULT_VIEW17) {
    const isElement = elementOrPanel instanceof HTMLElement || elementOrPanel === void 0;
    const panel = isElement ? panelOrView : elementOrPanel;
    super(isElement ? elementOrPanel : void 0);
    this.#view = (isElement ? view : panelOrView) ?? DEFAULT_VIEW17;
    this.panel = panel;
    const manifestTreeElement = new AppManifestTreeElement(panel);
    this.#manifestTreeElement = manifestTreeElement;
    this.#applicationChildren.push(manifestTreeElement);
    manifestTreeElement.generateChildren();
    this.subAppsTreeElement = new SubAppsTreeElement(panel);
    this.#applicationChildren.push(this.subAppsTreeElement);
    this.serviceWorkersTreeElement = new ServiceWorkersTreeElement(panel);
    this.#applicationChildren.push(this.serviceWorkersTreeElement);
    this.storageTreeElement = new StorageTreeElement(panel);
    this.#applicationChildren.push(this.storageTreeElement);
    this.webMcpTreeElement = new WebMCPTreeElement(panel);
    this.#applicationChildren.push(this.webMcpTreeElement);
    if (Root2.Runtime.hostConfig.devToolsAdsPanel?.enabled) {
      const adsTreeElement = new ApplicationPanelTreeElement(panel, i18nString31(UIStrings31.ads), false, "ads");
      adsTreeElement.listItemElement.classList.add("ads-tree-element");
      const icon = createIcon10("ads");
      adsTreeElement.setLeadingIcons([icon]);
      adsTreeElement.setTrailingIcons([
        html22`<devtools-icon name="experiment" class="medium" title=${i18nString31(UIStrings31.experimental)}></devtools-icon>`
      ]);
      adsTreeElement.itemURL = "ads://";
      let adsView;
      adsTreeElement.onselect = (selectedByUser) => {
        ApplicationPanelTreeElement.prototype.onselect.call(adsTreeElement, selectedByUser);
        if (!adsView) {
          adsView = new ApplicationComponents13.AdsView.AdsView();
        }
        adsTreeElement.showView(adsView);
        UI32.UIUserMetrics.UIUserMetrics.instance().panelShown("ads");
        return false;
      };
      this.adsTreeElement = adsTreeElement;
      this.#applicationChildren.push(this.adsTreeElement);
    }
    this.localStorageListTreeElement = new ExpandableApplicationPanelTreeElement(
      panel,
      i18nString31(UIStrings31.localStorage),
      i18nString31(UIStrings31.noLocalStorage),
      i18nString31(UIStrings31.localStorageDescription),
      "local-storage"
    );
    this.localStorageListTreeElement.setLink("https://developer.chrome.com/docs/devtools/storage/localstorage/");
    const localStorageIcon = createIcon10("table");
    this.localStorageListTreeElement.setLeadingIcons([localStorageIcon]);
    this.#storageChildren.push(this.localStorageListTreeElement);
    this.sessionStorageListTreeElement = new ExpandableApplicationPanelTreeElement(
      panel,
      i18nString31(UIStrings31.sessionStorage),
      i18nString31(UIStrings31.noSessionStorage),
      i18nString31(UIStrings31.sessionStorageDescription),
      "session-storage"
    );
    this.sessionStorageListTreeElement.setLink("https://developer.chrome.com/docs/devtools/storage/sessionstorage/");
    const sessionStorageIcon = createIcon10("table");
    this.sessionStorageListTreeElement.setLeadingIcons([sessionStorageIcon]);
    this.#storageChildren.push(this.sessionStorageListTreeElement);
    this.extensionStorageListTreeElement = new ExpandableApplicationPanelTreeElement(
      panel,
      i18nString31(UIStrings31.extensionStorage),
      i18nString31(UIStrings31.noExtensionStorage),
      i18nString31(UIStrings31.extensionStorageDescription),
      "extension-storage"
    );
    this.extensionStorageListTreeElement.setLink(
      "https://developer.chrome.com/docs/extensions/reference/api/storage/"
    );
    const extensionStorageIcon = createIcon10("table");
    this.extensionStorageListTreeElement.setLeadingIcons([extensionStorageIcon]);
    this.#storageChildren.push(this.extensionStorageListTreeElement);
    this.indexedDBListTreeElement = new IndexedDBTreeElement(panel);
    this.indexedDBListTreeElement.setLink("https://developer.chrome.com/docs/devtools/storage/indexeddb/");
    this.#storageChildren.push(this.indexedDBListTreeElement);
    this.cookieListTreeElement = new ExpandableApplicationPanelTreeElement(
      panel,
      i18nString31(UIStrings31.cookies),
      i18nString31(UIStrings31.noCookies),
      i18nString31(UIStrings31.cookiesDescription),
      "cookies"
    );
    this.cookieListTreeElement.setLink("https://developer.chrome.com/docs/devtools/storage/cookies/");
    const cookieIcon = createIcon10("cookie");
    this.cookieListTreeElement.setLeadingIcons([cookieIcon]);
    this.#storageChildren.push(this.cookieListTreeElement);
    this.trustTokensTreeElement = new TrustTokensTreeElement(panel);
    this.#storageChildren.push(this.trustTokensTreeElement);
    if (Root2.Runtime.hostConfig.devToolsPrivateVerificationTokens?.enabled) {
      const privateVerificationTokensTreeElement = new ApplicationPanelTreeElement(
        panel,
        i18nString31(UIStrings31.privateVerificationTokens),
        /* expandable= */
        false,
        "private-verification-tokens"
      );
      privateVerificationTokensTreeElement.setLeadingIcons([createIcon10("database")]);
      privateVerificationTokensTreeElement.itemURL = Platform12.DevToolsPath.urlString`privateVerificationTokens://`;
      let pvtView;
      privateVerificationTokensTreeElement.onselect = (selectedByUser) => {
        ApplicationPanelTreeElement.prototype.onselect.call(privateVerificationTokensTreeElement, selectedByUser);
        if (!pvtView) {
          pvtView = new PrivateVerificationTokensView();
        }
        privateVerificationTokensTreeElement.showView(pvtView);
        UI32.UIUserMetrics.UIUserMetrics.instance().panelShown("private-verification-tokens");
        return false;
      };
      this.privateVerificationTokensTreeElement = privateVerificationTokensTreeElement;
      this.#storageChildren.push(this.privateVerificationTokensTreeElement);
    }
    this.cacheStorageListTreeElement = new ServiceWorkerCacheTreeElement(panel);
    this.#storageChildren.push(this.cacheStorageListTreeElement);
    this.storageBucketsTreeElement = new StorageBucketsTreeParentElement(panel);
    this.#storageChildren.push(this.storageBucketsTreeElement);
    this.backForwardCacheListTreeElement = new BackForwardCacheTreeElement(panel);
    this.#backgroundServiceChildren.push(this.backForwardCacheListTreeElement);
    this.backgroundFetchTreeElement = new BackgroundServiceTreeElement(panel, BackgroundService.ServiceName.BackgroundFetch);
    this.#backgroundServiceChildren.push(this.backgroundFetchTreeElement);
    this.backgroundSyncTreeElement = new BackgroundServiceTreeElement(panel, BackgroundService.ServiceName.BackgroundSync);
    this.#backgroundServiceChildren.push(this.backgroundSyncTreeElement);
    this.bounceTrackingMitigationsTreeElement = new BounceTrackingMitigationsTreeElement(panel);
    this.#backgroundServiceChildren.push(this.bounceTrackingMitigationsTreeElement);
    this.notificationsTreeElement = new BackgroundServiceTreeElement(panel, BackgroundService.ServiceName.Notifications);
    this.#backgroundServiceChildren.push(this.notificationsTreeElement);
    this.paymentHandlerTreeElement = new BackgroundServiceTreeElement(panel, BackgroundService.ServiceName.PaymentHandler);
    this.#backgroundServiceChildren.push(this.paymentHandlerTreeElement);
    this.periodicBackgroundSyncTreeElement = new BackgroundServiceTreeElement(panel, BackgroundService.ServiceName.PeriodicBackgroundSync);
    this.#backgroundServiceChildren.push(this.periodicBackgroundSyncTreeElement);
    this.preloadingSummaryTreeElement = new PreloadingSummaryTreeElement(panel);
    this.#backgroundServiceChildren.push(this.preloadingSummaryTreeElement);
    this.preloadingSummaryTreeElement.constructChildren(panel);
    this.pushMessagingTreeElement = new BackgroundServiceTreeElement(panel, BackgroundService.ServiceName.PushMessaging);
    this.#backgroundServiceChildren.push(this.pushMessagingTreeElement);
    this.reportingApiTreeElement = new ReportingApiTreeElement(panel);
    this.#backgroundServiceChildren.push(this.reportingApiTreeElement);
    if (Root2.Runtime.hostConfig.deviceBoundSessionsDebugging?.enabled) {
      this.deviceBoundSessionsModel = new DeviceBoundSessionsModel();
      this.deviceBoundSessionsRootTreeElement = new RootTreeElement(panel, this.deviceBoundSessionsModel);
      this.#backgroundServiceChildren.push(this.deviceBoundSessionsRootTreeElement);
    }
    this.resourcesSection = new ResourcesSection(
      panel,
      () => {
        if (this.isShowing()) {
          this.requestUpdate();
        }
      },
      () => this.sidebarTree?.rootElement().lastChild() ?? void 0
    );
    this.domStorageTreeElements = /* @__PURE__ */ new Map();
    this.extensionIdToStorageTreeParentElement = /* @__PURE__ */ new Map();
    this.extensionStorageTreeElements = /* @__PURE__ */ new Map();
    this.extensionStorageModels = [];
    this.domains = {};
    SDK26.TargetManager.TargetManager.instance().observeTargets(this, { scoped: true });
    SDK26.TargetManager.TargetManager.instance().addModelListener(
      SDK26.ResourceTreeModel.ResourceTreeModel,
      SDK26.ResourceTreeModel.Events.FrameNavigated,
      this.frameNavigated,
      this,
      { scoped: true }
    );
    this.performUpdate();
    const selection = this.panel.lastSelectedItemPath();
    if (!selection.length) {
      manifestTreeElement.onselect(false);
    }
    void Promise.resolve().then(() => {
      if (!this.sidebarTree) {
        return;
      }
      this.sidebarTree.addEventListener(UI32.TreeOutline.Events.ElementAttached, this.treeElementAdded, this);
      this.treeElementAdded({ data: this.sidebarTree.rootElement() });
      const currentSelection = this.panel.lastSelectedItemPath();
      if (!currentSelection.length && !this.sidebarTree.selectedTreeElement) {
        manifestTreeElement.selectWithoutTriggeringOnSelect();
      }
    });
    SDK26.TargetManager.TargetManager.instance().observeModels(
      SDK26.DOMStorageModel.DOMStorageModel,
      {
        modelAdded: (model) => this.domStorageModelAdded(model),
        modelRemoved: (model) => this.domStorageModelRemoved(model)
      },
      { scoped: true }
    );
    SDK26.TargetManager.TargetManager.instance().observeModels(
      ExtensionStorageModel,
      {
        modelAdded: (model) => this.extensionStorageModelAdded(model),
        modelRemoved: (model) => this.extensionStorageModelRemoved(model)
      },
      { scoped: true }
    );
    SDK26.TargetManager.TargetManager.instance().observeModels(
      IndexedDBModel,
      {
        modelAdded: (model) => this.indexedDBModelAdded(model),
        modelRemoved: (model) => this.indexedDBModelRemoved(model)
      },
      { scoped: true }
    );
    SDK26.TargetManager.TargetManager.instance().observeModels(
      SDK26.StorageBucketsModel.StorageBucketsModel,
      {
        modelAdded: (model) => this.storageBucketsModelAdded(model),
        modelRemoved: (model) => this.storageBucketsModelRemoved(model)
      },
      { scoped: true }
    );
  }
  get sidebarTree() {
    return this.#manifestTreeElement.treeOutline;
  }
  // Accessed in web_tests.
  get applicationTreeElement() {
    return this.sidebarTree?.rootElement().firstChild() ?? null;
  }
  wasShown() {
    super.wasShown();
    this.requestUpdate();
  }
  performUpdate() {
    const input = {
      sections: [
        {
          title: i18nString31(UIStrings31.application),
          jslogContext: "application",
          children: this.#applicationChildren
        },
        {
          title: i18nString31(UIStrings31.storage),
          jslogContext: "storage",
          children: this.#storageChildren
        },
        {
          title: i18nString31(UIStrings31.backgroundServices),
          jslogContext: "background-services",
          children: this.#backgroundServiceChildren
        },
        {
          title: i18nString31(UIStrings31.frames),
          jslogContext: "frames",
          ariaLabel: "Resources Section",
          children: this.resourcesSection.topLevelFrameTreeElements()
        }
      ],
      onTreeElementHover: this.#onTreeElementHover,
      onMouseLeave: this.#onMouseLeave
    };
    this.#view(input, void 0, this.contentElement);
  }
  targetAdded(target) {
    if (target !== target.outermostTarget()) {
      return;
    }
    this.target = target;
    const resourceTreeModel = target.model(SDK26.ResourceTreeModel.ResourceTreeModel);
    if (!resourceTreeModel) {
      return;
    }
    if (resourceTreeModel.cachedResourcesLoaded()) {
      this.initialize();
    }
    resourceTreeModel.addEventListener(SDK26.ResourceTreeModel.Events.CachedResourcesLoaded, this.initialize, this);
    resourceTreeModel.addEventListener(
      SDK26.ResourceTreeModel.Events.WillLoadCachedResources,
      this.resetWithFrames,
      this
    );
  }
  targetRemoved(target) {
    if (target !== this.target) {
      return;
    }
    delete this.target;
    const resourceTreeModel = target.model(SDK26.ResourceTreeModel.ResourceTreeModel);
    if (resourceTreeModel) {
      resourceTreeModel.removeEventListener(SDK26.ResourceTreeModel.Events.CachedResourcesLoaded, this.initialize, this);
      resourceTreeModel.removeEventListener(
        SDK26.ResourceTreeModel.Events.WillLoadCachedResources,
        this.resetWithFrames,
        this
      );
    }
    this.resetWithFrames();
  }
  initialize() {
    for (const frame of SDK26.ResourceTreeModel.ResourceTreeModel.frames(this.target?.targetManager() ?? SDK26.TargetManager.TargetManager.instance())) {
      this.addCookieDocument(frame);
    }
    const backgroundServiceModel = this.target?.model(BackgroundServiceModel) || null;
    this.backgroundFetchTreeElement.initialize(backgroundServiceModel);
    this.backgroundSyncTreeElement.initialize(backgroundServiceModel);
    this.notificationsTreeElement.initialize(backgroundServiceModel);
    this.paymentHandlerTreeElement.initialize(backgroundServiceModel);
    this.periodicBackgroundSyncTreeElement.initialize(backgroundServiceModel);
    this.pushMessagingTreeElement.initialize(backgroundServiceModel);
    this.storageBucketsTreeElement?.initialize();
    const preloadingModel = this.target?.model(SDK26.PreloadingModel.PreloadingModel);
    if (preloadingModel) {
      this.preloadingSummaryTreeElement?.initialize(preloadingModel);
    }
    const resourceTreeModel = this.target?.model(SDK26.ResourceTreeModel.ResourceTreeModel);
    if (resourceTreeModel) {
      void this.subAppsTreeElement.update(resourceTreeModel);
    }
  }
  domStorageModelAdded(model) {
    model.enable();
    model.storages().forEach(this.addDOMStorage.bind(this));
    model.addEventListener(SDK26.DOMStorageModel.Events.DOM_STORAGE_ADDED, this.domStorageAdded, this);
    model.addEventListener(SDK26.DOMStorageModel.Events.DOM_STORAGE_REMOVED, this.domStorageRemoved, this);
  }
  domStorageModelRemoved(model) {
    model.storages().forEach(this.removeDOMStorage.bind(this));
    model.removeEventListener(SDK26.DOMStorageModel.Events.DOM_STORAGE_ADDED, this.domStorageAdded, this);
    model.removeEventListener(SDK26.DOMStorageModel.Events.DOM_STORAGE_REMOVED, this.domStorageRemoved, this);
  }
  extensionStorageModelAdded(model) {
    this.extensionStorageModels.push(model);
    model.enable();
    model.storages().forEach(this.addExtensionStorage.bind(this));
    model.addEventListener("ExtensionStorageAdded" /* EXTENSION_STORAGE_ADDED */, this.extensionStorageAdded, this);
    model.addEventListener("ExtensionStorageRemoved" /* EXTENSION_STORAGE_REMOVED */, this.extensionStorageRemoved, this);
  }
  extensionStorageModelRemoved(model) {
    console.assert(this.extensionStorageModels.includes(model));
    this.extensionStorageModels.splice(this.extensionStorageModels.indexOf(model), 1);
    model.storages().forEach(this.removeExtensionStorage.bind(this));
    model.removeEventListener("ExtensionStorageAdded" /* EXTENSION_STORAGE_ADDED */, this.extensionStorageAdded, this);
    model.removeEventListener(
      "ExtensionStorageRemoved" /* EXTENSION_STORAGE_REMOVED */,
      this.extensionStorageRemoved,
      this
    );
  }
  indexedDBModelAdded(model) {
    model.enable();
    this.indexedDBListTreeElement.addIndexedDBForModel(model);
  }
  indexedDBModelRemoved(model) {
    this.indexedDBListTreeElement.removeIndexedDBForModel(model);
  }
  storageBucketsModelAdded(model) {
    model.enable();
  }
  storageBucketsModelRemoved(model) {
    this.storageBucketsTreeElement?.removeBucketsForModel(model);
  }
  resetWithFrames() {
    this.resourcesSection.reset();
    this.reset();
  }
  treeElementAdded(event) {
    const selection = this.panel.lastSelectedItemPath();
    if (!selection.length) {
      return;
    }
    const getElementPath = (element) => {
      const elementPath = [element];
      for (let parent = element.parent; parent && "itemURL" in parent && parent.itemURL; parent = parent.parent) {
        elementPath.push(parent);
      }
      return elementPath;
    };
    let bestMatchDepth = 0;
    if (this.sidebarTree?.selectedTreeElement) {
      const selectedPath = getElementPath(this.sidebarTree.selectedTreeElement);
      let i = selection.length - 1;
      let j = selectedPath.length - 1;
      while (i >= 0 && j >= 0 && selection[i] === selectedPath[j].itemURL) {
        bestMatchDepth++;
        i--;
        j--;
      }
    }
    let elementToSelect = null;
    for (let element = event.data; element; element = element.traverseNextTreeElement(false, event.data, true)) {
      const elementPath = getElementPath(element);
      let i = selection.length - 1;
      let j = elementPath.length - 1;
      let matchDepth = 0;
      while (i >= 0 && j >= 0 && selection[i] === elementPath[j].itemURL) {
        matchDepth++;
        if (i > 0 && !elementPath[j].expanded) {
          elementPath[j].expand();
        }
        if (matchDepth > bestMatchDepth) {
          bestMatchDepth = matchDepth;
          elementToSelect = elementPath[j];
        }
        i--;
        j--;
      }
    }
    if (elementToSelect && !elementToSelect.selected) {
      elementToSelect.select();
    }
  }
  reset() {
    this.domains = {};
    this.cookieListTreeElement.removeChildren();
    this.deviceBoundSessionsModel?.clearVisibleSites();
    this.deviceBoundSessionsModel?.clearEvents();
  }
  frameNavigated(event) {
    const frame = event.data;
    if (frame.isOutermostFrame()) {
      this.reset();
      void this.subAppsTreeElement.update(frame.resourceTreeModel());
      const selectedElement = this.sidebarTree?.selectedTreeElement;
      if (selectedElement instanceof ExpandableApplicationPanelTreeElement) {
        const item4 = selectedElement.createGenericStorageAiContext();
        if (item4) {
          UI32.Context.Context.instance().setFlavor(AiAssistance2.StorageItem.StorageItem, item4);
        }
      }
    }
    this.addCookieDocument(frame);
  }
  addCookieDocument(frame) {
    const urlToParse = frame.unreachableUrl() || frame.url;
    const parsedURL = Common19.ParsedURL.ParsedURL.fromString(urlToParse);
    if (!parsedURL || parsedURL.scheme !== "http" && parsedURL.scheme !== "https" && parsedURL.scheme !== "file") {
      return;
    }
    const domain = parsedURL.securityOrigin();
    if (!this.domains[domain]) {
      this.domains[domain] = true;
      const cookieDomainTreeElement = new CookieTreeElement(this.panel, frame, parsedURL);
      this.cookieListTreeElement.appendChild(cookieDomainTreeElement);
      if (this.deviceBoundSessionsModel) {
        const target = frame.resourceTreeModel().target();
        const networkAgent = target.networkAgent();
        void networkAgent.invoke_fetchSchemefulSite({ origin: domain }).then((response) => {
          if (response.getError() || !this.deviceBoundSessionsModel) {
            return;
          }
          if (this.domains[domain]) {
            this.deviceBoundSessionsModel.addVisibleSite(response.schemefulSite);
          }
        });
      }
    }
  }
  domStorageAdded(event) {
    const domStorage = event.data;
    this.addDOMStorage(domStorage);
  }
  addDOMStorage(domStorage) {
    console.assert(!this.domStorageTreeElements.get(domStorage));
    console.assert(Boolean(domStorage.storageKey));
    const domStorageTreeElement = new DOMStorageTreeElement(this.panel, domStorage);
    this.domStorageTreeElements.set(domStorage, domStorageTreeElement);
    if (domStorage.isLocalStorage) {
      this.localStorageListTreeElement.appendChild(domStorageTreeElement, comparator);
    } else {
      this.sessionStorageListTreeElement.appendChild(domStorageTreeElement, comparator);
    }
    if (this.#reselectRemovedDOMStorage && this.#reselectRemovedDOMStorage.storageKey === domStorage.storageKey && this.#reselectRemovedDOMStorage.isLocalStorage === domStorage.isLocalStorage) {
      this.#reselectRemovedDOMStorage = null;
      if (!domStorageTreeElement.selected) {
        domStorageTreeElement.select();
      }
    }
    function comparator(a, b) {
      const aTitle = a.titleAsText().toLocaleLowerCase();
      const bTitle = b.titleAsText().toLocaleUpperCase();
      return aTitle.localeCompare(bTitle);
    }
  }
  domStorageRemoved(event) {
    const domStorage = event.data;
    this.removeDOMStorage(domStorage);
  }
  removeDOMStorage(domStorage) {
    const treeElement = this.domStorageTreeElements.get(domStorage);
    if (!treeElement) {
      return;
    }
    const wasSelected = treeElement.selected;
    const parentListTreeElement = treeElement.parent;
    if (parentListTreeElement) {
      parentListTreeElement.removeChild(treeElement);
      if (wasSelected) {
        if (domStorage.storageKey) {
          const pendingReselect = { storageKey: domStorage.storageKey, isLocalStorage: domStorage.isLocalStorage };
          this.#reselectRemovedDOMStorage = pendingReselect;
          queueMicrotask(() => {
            if (this.#reselectRemovedDOMStorage === pendingReselect) {
              this.#reselectRemovedDOMStorage = null;
            }
          });
        }
        parentListTreeElement.select();
      }
    }
    this.domStorageTreeElements.delete(domStorage);
  }
  extensionStorageAdded(event) {
    const extensionStorage = event.data;
    this.addExtensionStorage(extensionStorage);
  }
  useTreeViewForExtensionStorage(extensionStorage) {
    return !extensionStorage.matchesTarget(this.target);
  }
  getExtensionStorageAreaParent(extensionStorage) {
    if (!this.useTreeViewForExtensionStorage(extensionStorage)) {
      return this.extensionStorageListTreeElement;
    }
    const existingParent = this.extensionIdToStorageTreeParentElement.get(extensionStorage.extensionId);
    if (existingParent) {
      return existingParent;
    }
    const parent = new ExtensionStorageTreeParentElement(this.panel, extensionStorage.extensionId, extensionStorage.name);
    this.extensionIdToStorageTreeParentElement.set(extensionStorage.extensionId, parent);
    this.extensionStorageListTreeElement?.appendChild(parent);
    return parent;
  }
  addExtensionStorage(extensionStorage) {
    if (this.extensionStorageModels.find(
      (m) => m !== extensionStorage.model && m.storageForIdAndArea(extensionStorage.extensionId, extensionStorage.storageArea)
    )) {
      return;
    }
    console.assert(Boolean(this.extensionStorageListTreeElement));
    console.assert(!this.extensionStorageTreeElements.get(extensionStorage.key));
    const extensionStorageTreeElement = new ExtensionStorageTreeElement(this.panel, extensionStorage);
    this.extensionStorageTreeElements.set(extensionStorage.key, extensionStorageTreeElement);
    this.getExtensionStorageAreaParent(extensionStorage)?.appendChild(extensionStorageTreeElement, comparator);
    function comparator(a, b) {
      const getStorageArea = (e) => e.storageArea;
      const order = [
        Extensions.StorageArea.Session,
        Extensions.StorageArea.Local,
        Extensions.StorageArea.Sync,
        Extensions.StorageArea.Managed
      ];
      return order.indexOf(getStorageArea(a)) - order.indexOf(getStorageArea(b));
    }
  }
  extensionStorageRemoved(event) {
    const extensionStorage = event.data;
    this.removeExtensionStorage(extensionStorage);
  }
  removeExtensionStorage(extensionStorage) {
    if (this.extensionStorageModels.find(
      ((m) => m.storageForIdAndArea(extensionStorage.extensionId, extensionStorage.storageArea))
    )) {
      return;
    }
    const treeElement = this.extensionStorageTreeElements.get(extensionStorage.key);
    if (!treeElement) {
      return;
    }
    const wasSelected = treeElement.selected;
    const parentListTreeElement = treeElement.parent;
    if (parentListTreeElement) {
      parentListTreeElement.removeChild(treeElement);
      if (this.useTreeViewForExtensionStorage(extensionStorage) && parentListTreeElement.childCount() === 0) {
        this.extensionStorageListTreeElement?.removeChild(parentListTreeElement);
        this.extensionIdToStorageTreeParentElement.delete(extensionStorage.extensionId);
      } else if (wasSelected) {
        parentListTreeElement.select();
      }
    }
    this.extensionStorageTreeElements.delete(extensionStorage.key);
  }
  async showResource(resource, line, column) {
    this.requestUpdate();
    await this.updateComplete;
    await this.resourcesSection.revealResource(resource, line, column);
  }
  async showFrame(frame) {
    this.requestUpdate();
    await this.updateComplete;
    this.resourcesSection.revealAndSelectFrame(frame);
  }
  showPreloadingRuleSetView(revealInfo) {
    if (this.preloadingSummaryTreeElement) {
      this.preloadingSummaryTreeElement.expandAndRevealRuleSet(revealInfo);
    }
  }
  showPreloadingAttemptViewWithFilter(filter) {
    if (this.preloadingSummaryTreeElement) {
      this.preloadingSummaryTreeElement.expandAndRevealAttempts(filter);
    }
  }
  showStorageBucket(bucketInfo) {
    const bucketsModel = SDK26.TargetManager.TargetManager.instance().primaryPageTarget()?.model(
      SDK26.StorageBucketsModel.StorageBucketsModel
    );
    if (bucketsModel) {
      this.storageBucketsTreeElement?.getBucketTreeElement(bucketsModel, bucketInfo)?.revealAndSelect(true);
    }
  }
  // Selects the Storage tree element in the sidebar (which opens the StorageView component for the main Storage tab).
  showStorage() {
    this.storageTreeElement?.select();
  }
  async showWebMCPTool(tool) {
    this.requestUpdate();
    await this.updateComplete;
    this.webMcpTreeElement?.revealTool(tool);
  }
  #onTreeElementHover = (element) => {
    if (this.previousHoveredElement === element) {
      return;
    }
    if (this.previousHoveredElement) {
      this.previousHoveredElement.hovered = false;
      delete this.previousHoveredElement;
    }
    if (element instanceof FrameTreeElement) {
      this.previousHoveredElement = element;
      element.hovered = true;
    }
  };
  #onMouseLeave = () => {
    if (this.previousHoveredElement) {
      this.previousHoveredElement.hovered = false;
      delete this.previousHoveredElement;
    }
  };
};
var BackgroundServiceTreeElement = class extends ApplicationPanelTreeElement {
  serviceName;
  view;
  model;
  #selected;
  constructor(storagePanel, serviceName) {
    super(
      storagePanel,
      BackgroundServiceView.getUIString(serviceName),
      false,
      Platform12.StringUtilities.toKebabCase(serviceName)
    );
    this.serviceName = serviceName;
    this.#selected = false;
    this.view = null;
    this.model = null;
    const backgroundServiceIcon = createIcon10(this.getIconType());
    this.setLeadingIcons([backgroundServiceIcon]);
  }
  getIconType() {
    switch (this.serviceName) {
      case BackgroundService.ServiceName.BackgroundFetch:
        return "arrow-up-down";
      case BackgroundService.ServiceName.BackgroundSync:
        return "sync";
      case BackgroundService.ServiceName.PushMessaging:
        return "cloud";
      case BackgroundService.ServiceName.Notifications:
        return "bell";
      case BackgroundService.ServiceName.PaymentHandler:
        return "credit-card";
      case BackgroundService.ServiceName.PeriodicBackgroundSync:
        return "watch";
      default:
        console.error(`Service ${this.serviceName} does not have a dedicated icon`);
        return "table";
    }
  }
  initialize(model) {
    this.model = model;
    if (this.view && model) {
      this.view.model = model;
    }
    if (this.#selected && !this.view) {
      this.onselect(false);
    }
  }
  get itemURL() {
    return `background-service://${this.serviceName}`;
  }
  get selectable() {
    if (!this.model) {
      return false;
    }
    return super.selectable;
  }
  onselect(selectedByUser) {
    super.onselect(selectedByUser);
    this.#selected = true;
    if (!this.model) {
      return false;
    }
    if (!this.view) {
      this.view = new BackgroundServiceView();
      this.view.serviceName = this.serviceName;
      this.view.model = this.model;
    }
    this.showView(this.view);
    UI32.Context.Context.instance().setFlavor(BackgroundServiceView, this.view);
    UI32.UIUserMetrics.UIUserMetrics.instance().panelShown("background_service_" + this.serviceName);
    return false;
  }
};
var ServiceWorkersTreeElement = class extends ApplicationPanelTreeElement {
  view;
  constructor(storagePanel) {
    super(storagePanel, i18n63.i18n.lockedString("Service workers"), false, "service-workers");
    const icon = createIcon10("gears");
    this.setLeadingIcons([icon]);
  }
  get itemURL() {
    return "service-workers://";
  }
  onselect(selectedByUser) {
    super.onselect(selectedByUser);
    if (!this.view) {
      this.view = new ServiceWorkersView();
    }
    this.showView(this.view);
    UI32.UIUserMetrics.UIUserMetrics.instance().panelShown("service-workers");
    return false;
  }
};
var AppManifestTreeElement = class extends ApplicationPanelTreeElement {
  view;
  #suppressNextOnSelect = false;
  constructor(storagePanel) {
    super(storagePanel, i18nString31(UIStrings31.manifest), true, "manifest");
    const icon = createIcon10("document");
    this.setLeadingIcons([icon]);
    self.onInvokeElement(this.listItemElement, this.onInvoke.bind(this));
    this.view = new AppManifestView();
    UI32.ARIAUtils.setLabel(this.listItemElement, i18nString31(UIStrings31.onInvokeManifestAlert));
    const handleExpansion = (hasManifest) => {
      this.setExpandable(hasManifest);
    };
    this.view.addEventListener("ManifestDetected" /* MANIFEST_DETECTED */, (event) => handleExpansion(event.data));
  }
  get itemURL() {
    return "manifest://";
  }
  onselect(selectedByUser) {
    super.onselect(selectedByUser);
    if (this.#suppressNextOnSelect) {
      return false;
    }
    this.showView(this.view);
    UI32.UIUserMetrics.UIUserMetrics.instance().panelShown("app-manifest");
    return false;
  }
  selectWithoutTriggeringOnSelect() {
    this.#suppressNextOnSelect = true;
    this.select();
    this.#suppressNextOnSelect = false;
  }
  generateChildren() {
    const staticSections = this.view.getStaticSections();
    for (const section9 of staticSections) {
      const childTitle = section9.title;
      const child = new ApplicationPanelTreeElement(this.resourcesPanel, childTitle, false, section9.jslogContext || "");
      child.onselect = (selectedByUser) => {
        if (selectedByUser) {
          this.showView(this.view);
          this.view.scrollToSection(childTitle);
        }
        return true;
      };
      const icon = createIcon10("document");
      child.setLeadingIcons([icon]);
      child.listItemElement.addEventListener("keydown", (event) => {
        if (event.key !== "Tab" || event.shiftKey) {
          return;
        }
        if (this.view.focusOnSection(childTitle)) {
          event.consume(true);
        }
      });
      UI32.ARIAUtils.setLabel(
        child.listItemElement,
        i18nString31(UIStrings31.beforeInvokeAlert, { PH1: child.listItemElement.title })
      );
      this.appendChild(child);
    }
  }
  onInvoke() {
    this.view.getManifestElement().scrollIntoView();
    UI32.ARIAUtils.LiveAnnouncer.alert(i18nString31(UIStrings31.onInvokeAlert, { PH1: this.listItemElement.title }));
  }
};
var SubAppsTreeElement = class extends ApplicationPanelTreeElement {
  #view;
  #subApps = [];
  #isSubApp = false;
  #latestUpdate;
  constructor(storagePanel) {
    super(storagePanel, i18nString31(UIStrings31.subApps), false, "sub-apps");
    const icon = createIcon10("table");
    this.setLeadingIcons([icon]);
    this.hidden = true;
  }
  get itemURL() {
    return "sub-apps://";
  }
  onselect(selectedByUser) {
    super.onselect(selectedByUser);
    if (!this.#view) {
      this.#view = new SubAppsView();
    }
    this.#view.subApps = this.#subApps;
    this.#view.isSiblingSubApps = this.#isSubApp;
    this.showView(this.#view);
    UI32.UIUserMetrics.UIUserMetrics.instance().panelShown("sub-apps");
    return false;
  }
  /**
   * Fetches the Sub Apps of the inspected app, or its Sibling Sub Apps when
   * the inspected app is itself a Sub App. Only the most recent update is
   * applied; results of superseded updates are dropped.
   */
  update(resourceTreeModel) {
    const subAppsFetch = Promise.all([resourceTreeModel.getSubApps(), resourceTreeModel.getSiblingSubApps()]);
    const update = subAppsFetch.then(([subApps, siblingSubApps]) => {
      if (update !== this.#latestUpdate) {
        return;
      }
      if (siblingSubApps.length > 0) {
        this.#setSubApps(
          siblingSubApps,
          /* isSubApp= */
          true
        );
      } else {
        this.#setSubApps(
          subApps,
          /* isSubApp= */
          false
        );
      }
    });
    this.#latestUpdate = update;
    return update;
  }
  get latestUpdateForTest() {
    return this.#latestUpdate;
  }
  #setSubApps(subApps, isSubApp) {
    this.#subApps = subApps;
    this.#isSubApp = isSubApp;
    this.hidden = subApps.length === 0;
    const title = isSubApp ? i18nString31(UIStrings31.siblingSubApps) : i18nString31(UIStrings31.subApps);
    this.title = title;
    UI32.ARIAUtils.setLabel(this.listItemElement, title);
    if (this.#view) {
      this.#view.subApps = this.#subApps;
      this.#view.isSiblingSubApps = this.#isSubApp;
    }
  }
  getSubApps() {
    return this.#subApps;
  }
};
var StorageTreeElement = class extends ApplicationPanelTreeElement {
  view;
  constructor(storagePanel) {
    super(storagePanel, i18nString31(UIStrings31.storage), false, "storage");
    const icon = createIcon10("database");
    this.setLeadingIcons([icon]);
  }
  get itemURL() {
    return "storage://";
  }
  onselect(selectedByUser) {
    super.onselect(selectedByUser);
    if (!this.view) {
      this.view = new StorageView();
    }
    this.showView(this.view);
    UI32.UIUserMetrics.UIUserMetrics.instance().panelShown(
      Host4.UserMetrics.PanelCodes[Host4.UserMetrics.PanelCodes.storage]
    );
    return false;
  }
};
var IndexedDBTreeElement = class extends ExpandableApplicationPanelTreeElement {
  idbDatabaseTreeElements = /* @__PURE__ */ new Set();
  storageBucket;
  constructor(storagePanel, storageBucket) {
    super(
      storagePanel,
      i18nString31(UIStrings31.indexeddb),
      i18nString31(UIStrings31.noIndexeddb),
      i18nString31(UIStrings31.indexeddbDescription),
      "indexed-db"
    );
    const icon = createIcon10("database");
    this.setLeadingIcons([icon]);
    this.storageBucket = storageBucket;
    this.initialize();
  }
  initialize() {
    SDK26.TargetManager.TargetManager.instance().addModelListener(
      IndexedDBModel,
      "DatabaseAdded" /* DatabaseAdded */,
      this.indexedDBAdded,
      this,
      { scoped: true }
    );
    SDK26.TargetManager.TargetManager.instance().addModelListener(
      IndexedDBModel,
      "DatabaseRemoved" /* DatabaseRemoved */,
      this.indexedDBRemoved,
      this,
      { scoped: true }
    );
    SDK26.TargetManager.TargetManager.instance().addModelListener(
      IndexedDBModel,
      "DatabaseLoaded" /* DatabaseLoaded */,
      this.indexedDBLoaded,
      this,
      { scoped: true }
    );
    SDK26.TargetManager.TargetManager.instance().addModelListener(
      IndexedDBModel,
      "IndexedDBContentUpdated" /* IndexedDBContentUpdated */,
      this.indexedDBContentUpdated,
      this,
      { scoped: true }
    );
    this.idbDatabaseTreeElements.clear();
    for (const indexedDBModel of SDK26.TargetManager.TargetManager.instance().models(IndexedDBModel, { scoped: true })) {
      const databases = indexedDBModel.databases();
      for (let j = 0; j < databases.length; ++j) {
        this.addIndexedDB(indexedDBModel, databases[j]);
      }
    }
  }
  addIndexedDBForModel(model) {
    for (const databaseId of model.databases()) {
      this.addIndexedDB(model, databaseId);
    }
  }
  removeIndexedDBForModel(model) {
    for (const idbDatabaseTreeElement of this.idbDatabaseTreeElements) {
      if (idbDatabaseTreeElement.model === model) {
        this.removeIDBDatabaseTreeElement(idbDatabaseTreeElement);
      }
    }
  }
  onattach() {
    super.onattach();
    this.listItemElement.addEventListener("contextmenu", this.handleContextMenuEvent.bind(this), true);
  }
  handleContextMenuEvent(event) {
    const contextMenu = new UI32.ContextMenu.ContextMenu(event);
    contextMenu.defaultSection().appendItem(
      i18nString31(UIStrings31.refreshIndexeddb),
      this.refreshIndexedDB.bind(this),
      { jslogContext: "refresh-indexeddb" }
    );
    void contextMenu.show();
  }
  refreshIndexedDB() {
    for (const indexedDBModel of SDK26.TargetManager.TargetManager.instance().models(IndexedDBModel, { scoped: true })) {
      void indexedDBModel.refreshDatabaseNames();
    }
  }
  databaseInTree(databaseId) {
    if (this.storageBucket) {
      return databaseId.inBucket(this.storageBucket);
    }
    return true;
  }
  indexedDBAdded({
    data: { databaseId, model }
  }) {
    this.addIndexedDB(model, databaseId);
  }
  addIndexedDB(model, databaseId) {
    if (!this.databaseInTree(databaseId)) {
      return;
    }
    const idbDatabaseTreeElement = new IDBDatabaseTreeElement(this.resourcesPanel, model, databaseId);
    this.idbDatabaseTreeElements.add(idbDatabaseTreeElement);
    this.appendChild(idbDatabaseTreeElement);
    model.refreshDatabase(databaseId);
  }
  indexedDBRemoved({
    data: { databaseId, model }
  }) {
    const idbDatabaseTreeElement = this.idbDatabaseTreeElement(model, databaseId);
    if (!idbDatabaseTreeElement) {
      return;
    }
    this.removeIDBDatabaseTreeElement(idbDatabaseTreeElement);
  }
  removeIDBDatabaseTreeElement(idbDatabaseTreeElement) {
    idbDatabaseTreeElement.clear();
    this.removeChild(idbDatabaseTreeElement);
    this.idbDatabaseTreeElements.delete(idbDatabaseTreeElement);
    this.setExpandable(this.childCount() > 0);
  }
  indexedDBLoaded({ data: { database, model, entriesUpdated } }) {
    const idbDatabaseTreeElement = this.idbDatabaseTreeElement(model, database.databaseId);
    if (!idbDatabaseTreeElement) {
      return;
    }
    idbDatabaseTreeElement.update(database, entriesUpdated);
    this.indexedDBLoadedForTest();
  }
  indexedDBLoadedForTest() {
  }
  indexedDBContentUpdated({
    data: { databaseId, objectStoreName, model }
  }) {
    const idbDatabaseTreeElement = this.idbDatabaseTreeElement(model, databaseId);
    if (!idbDatabaseTreeElement) {
      return;
    }
    idbDatabaseTreeElement.indexedDBContentUpdated(objectStoreName);
  }
  idbDatabaseTreeElement(model, databaseId) {
    for (const element of this.idbDatabaseTreeElements) {
      if (element.databaseId.equals(databaseId) && element.model === model) {
        return element;
      }
    }
    return null;
  }
};
var IDBDatabaseTreeElement = class extends ApplicationPanelTreeElement {
  model;
  databaseId;
  idbObjectStoreTreeElements;
  database;
  view;
  constructor(storagePanel, model, databaseId) {
    super(storagePanel, databaseId.name, false, "indexed-db-database");
    this.model = model;
    this.databaseId = databaseId;
    this.idbObjectStoreTreeElements = /* @__PURE__ */ new Map();
    const icon = createIcon10("database");
    this.setLeadingIcons([icon]);
    this.model.addEventListener("DatabaseNamesRefreshed" /* DatabaseNamesRefreshed */, this.refreshIndexedDB, this);
  }
  get itemURL() {
    return "indexedDB://" + this.databaseId.storageBucket.storageKey + "/" + (this.databaseId.storageBucket.name ?? "") + "/" + this.databaseId.name;
  }
  onattach() {
    super.onattach();
    this.listItemElement.addEventListener("contextmenu", this.handleContextMenuEvent.bind(this), true);
  }
  handleContextMenuEvent(event) {
    const contextMenu = new UI32.ContextMenu.ContextMenu(event);
    contextMenu.defaultSection().appendItem(
      i18nString31(UIStrings31.refreshIndexeddb),
      this.refreshIndexedDB.bind(this),
      { jslogContext: "refresh-indexeddb" }
    );
    void contextMenu.show();
  }
  refreshIndexedDB() {
    this.model.refreshDatabase(this.databaseId);
  }
  indexedDBContentUpdated(objectStoreName) {
    const treeElement = this.idbObjectStoreTreeElements.get(objectStoreName);
    if (treeElement) {
      treeElement.markNeedsRefresh();
    }
  }
  update(database, entriesUpdated) {
    this.database = database;
    const objectStoreNames = /* @__PURE__ */ new Set();
    for (const objectStoreName of [...this.database.objectStores.keys()].sort()) {
      const objectStore = this.database.objectStores.get(objectStoreName);
      if (!objectStore) {
        continue;
      }
      objectStoreNames.add(objectStore.name);
      let treeElement = this.idbObjectStoreTreeElements.get(objectStore.name);
      if (!treeElement) {
        treeElement = new IDBObjectStoreTreeElement(this.resourcesPanel, this.model, this.databaseId, objectStore);
        this.idbObjectStoreTreeElements.set(objectStore.name, treeElement);
        this.appendChild(treeElement);
      }
      treeElement.update(objectStore, entriesUpdated);
    }
    for (const objectStoreName of this.idbObjectStoreTreeElements.keys()) {
      if (!objectStoreNames.has(objectStoreName)) {
        this.objectStoreRemoved(objectStoreName);
      }
    }
    if (this.view) {
      this.view.update(database);
    }
    this.updateTooltip();
  }
  updateTooltip() {
    const version = this.database ? this.database.version : "-";
    if (Object.keys(this.idbObjectStoreTreeElements).length === 0) {
      this.tooltip = i18nString31(UIStrings31.versionSEmpty, { PH1: version });
    } else {
      this.tooltip = i18nString31(UIStrings31.versionS, { PH1: version });
    }
  }
  get selectable() {
    if (!this.database) {
      return false;
    }
    return super.selectable;
  }
  onselect(selectedByUser) {
    super.onselect(selectedByUser);
    if (!this.database) {
      return false;
    }
    if (!this.view) {
      this.view = new IDBDatabaseView(this.model, this.database);
    }
    this.showView(this.view);
    UI32.UIUserMetrics.UIUserMetrics.instance().panelShown("indexed-db");
    return false;
  }
  objectStoreRemoved(objectStoreName) {
    const objectStoreTreeElement = this.idbObjectStoreTreeElements.get(objectStoreName);
    if (objectStoreTreeElement) {
      objectStoreTreeElement.clear();
      this.removeChild(objectStoreTreeElement);
    }
    this.idbObjectStoreTreeElements.delete(objectStoreName);
    this.updateTooltip();
  }
  clear() {
    for (const objectStoreName of this.idbObjectStoreTreeElements.keys()) {
      this.objectStoreRemoved(objectStoreName);
    }
  }
};
var IDBObjectStoreTreeElement = class extends ApplicationPanelTreeElement {
  model;
  databaseId;
  idbIndexTreeElements;
  objectStore;
  view;
  constructor(storagePanel, model, databaseId, objectStore) {
    super(storagePanel, objectStore.name, false, "indexed-db-object-store");
    this.model = model;
    this.databaseId = databaseId;
    this.idbIndexTreeElements = /* @__PURE__ */ new Map();
    this.objectStore = objectStore;
    this.view = null;
    const icon = createIcon10("table");
    this.setLeadingIcons([icon]);
  }
  get itemURL() {
    return "indexedDB://" + this.databaseId.storageBucket.storageKey + "/" + (this.databaseId.storageBucket.name ?? "") + "/" + this.databaseId.name + "/" + this.objectStore.name;
  }
  onattach() {
    super.onattach();
    this.listItemElement.addEventListener("contextmenu", this.handleContextMenuEvent.bind(this), true);
  }
  markNeedsRefresh() {
    if (this.view) {
      this.view.markNeedsRefresh();
    }
    for (const treeElement of this.idbIndexTreeElements.values()) {
      treeElement.markNeedsRefresh();
    }
  }
  handleContextMenuEvent(event) {
    const contextMenu = new UI32.ContextMenu.ContextMenu(event);
    contextMenu.defaultSection().appendItem(
      i18nString31(UIStrings31.clear),
      this.clearObjectStore.bind(this),
      { jslogContext: "clear" }
    );
    void contextMenu.show();
  }
  refreshObjectStore() {
    if (this.view) {
      this.view.refreshData();
    }
    for (const treeElement of this.idbIndexTreeElements.values()) {
      treeElement.refreshIndex();
    }
  }
  async clearObjectStore() {
    await this.model.clearObjectStore(this.databaseId, this.objectStore.name);
    this.update(this.objectStore, true);
  }
  update(objectStore, entriesUpdated) {
    this.objectStore = objectStore;
    const indexNames = /* @__PURE__ */ new Set();
    for (const index of this.objectStore.indexes.values()) {
      indexNames.add(index.name);
      let treeElement = this.idbIndexTreeElements.get(index.name);
      if (!treeElement) {
        treeElement = new IDBIndexTreeElement(
          this.resourcesPanel,
          this.model,
          this.databaseId,
          this.objectStore,
          index,
          this.refreshObjectStore.bind(this)
        );
        this.idbIndexTreeElements.set(index.name, treeElement);
        this.appendChild(treeElement);
      }
      treeElement.update(this.objectStore, index, entriesUpdated);
    }
    for (const indexName of this.idbIndexTreeElements.keys()) {
      if (!indexNames.has(indexName)) {
        this.indexRemoved(indexName);
      }
    }
    for (const [indexName, treeElement] of this.idbIndexTreeElements.entries()) {
      if (!indexNames.has(indexName)) {
        this.removeChild(treeElement);
        this.idbIndexTreeElements.delete(indexName);
      }
    }
    if (this.childCount()) {
      this.expand();
    }
    if (this.view && entriesUpdated) {
      this.view.update(this.objectStore, null);
    }
    this.updateTooltip();
  }
  updateTooltip() {
    const keyPathString = this.objectStore.keyPathString;
    let tooltipString = keyPathString !== null ? i18nString31(UIStrings31.keyPathS, { PH1: keyPathString }) : "";
    if (this.objectStore.autoIncrement) {
      tooltipString += "\n" + i18n63.i18n.lockedString("autoIncrement");
    }
    this.tooltip = tooltipString;
  }
  onselect(selectedByUser) {
    super.onselect(selectedByUser);
    if (!this.view) {
      this.view = new IDBDataView(this.model, this.databaseId, this.objectStore, null, this.refreshObjectStore.bind(this));
    }
    this.showView(this.view);
    UI32.UIUserMetrics.UIUserMetrics.instance().panelShown("indexed-db");
    return false;
  }
  indexRemoved(indexName) {
    const indexTreeElement = this.idbIndexTreeElements.get(indexName);
    if (indexTreeElement) {
      indexTreeElement.clear();
      this.removeChild(indexTreeElement);
    }
    this.idbIndexTreeElements.delete(indexName);
  }
  clear() {
    for (const indexName of this.idbIndexTreeElements.keys()) {
      this.indexRemoved(indexName);
    }
    if (this.view) {
      this.view.clear();
    }
  }
};
var IDBIndexTreeElement = class extends ApplicationPanelTreeElement {
  model;
  databaseId;
  objectStore;
  index;
  refreshObjectStore;
  view;
  constructor(storagePanel, model, databaseId, objectStore, index, refreshObjectStore) {
    super(storagePanel, index.name, false, "indexed-db");
    this.model = model;
    this.databaseId = databaseId;
    this.objectStore = objectStore;
    this.index = index;
    this.refreshObjectStore = refreshObjectStore;
  }
  get itemURL() {
    return "indexedDB://" + this.databaseId.storageBucket.storageKey + "/" + (this.databaseId.storageBucket.name ?? "") + "/" + this.databaseId.name + "/" + this.objectStore.name + "/" + this.index.name;
  }
  markNeedsRefresh() {
    if (this.view) {
      this.view.markNeedsRefresh();
    }
  }
  refreshIndex() {
    if (this.view) {
      this.view.refreshData();
    }
  }
  update(objectStore, index, entriesUpdated) {
    this.objectStore = objectStore;
    this.index = index;
    if (this.view && entriesUpdated) {
      this.view.update(this.objectStore, this.index);
    }
    this.updateTooltip();
  }
  updateTooltip() {
    const tooltipLines = [];
    const keyPathString = this.index.keyPathString;
    tooltipLines.push(i18nString31(UIStrings31.keyPathS, { PH1: keyPathString }));
    if (this.index.unique) {
      tooltipLines.push(i18n63.i18n.lockedString("unique"));
    }
    if (this.index.multiEntry) {
      tooltipLines.push(i18n63.i18n.lockedString("multiEntry"));
    }
    this.tooltip = tooltipLines.join("\n");
  }
  onselect(selectedByUser) {
    super.onselect(selectedByUser);
    if (!this.view) {
      this.view = new IDBDataView(this.model, this.databaseId, this.objectStore, this.index, this.refreshObjectStore);
    }
    this.showView(this.view);
    UI32.UIUserMetrics.UIUserMetrics.instance().panelShown("indexed-db");
    return false;
  }
  clear() {
    if (this.view) {
      this.view.clear();
    }
  }
};
var DOMStorageTreeElement = class extends ApplicationPanelTreeElement {
  domStorage;
  constructor(storagePanel, domStorage) {
    super(
      storagePanel,
      domStorage.storageKey ? SDK26.StorageKeyManager.parseStorageKey(domStorage.storageKey).origin : i18nString31(UIStrings31.localFiles),
      false,
      domStorage.isLocalStorage ? "local-storage-for-domain" : "session-storage-for-domain"
    );
    this.domStorage = domStorage;
    const icon = createIcon10("table");
    this.setLeadingIcons([icon]);
  }
  get itemURL() {
    return "storage://" + this.domStorage.storageKey + "/" + (this.domStorage.isLocalStorage ? "local" : "session");
  }
  onselect(selectedByUser) {
    super.onselect(selectedByUser);
    UI32.UIUserMetrics.UIUserMetrics.instance().panelShown("dom-storage");
    this.resourcesPanel.showDOMStorage(this.domStorage);
    const storageItem = this.#getStorageItem();
    UI32.Context.Context.instance().setFlavor(AiAssistance2.StorageItem.StorageItem, storageItem);
    return false;
  }
  /**
   * Resolves the DOM storage partition context (`localStorage` or `sessionStorage`)
   * associated with this tree element for AI assistance.
   */
  #getStorageItem() {
    const target = SDK26.TargetManager.TargetManager.instance().primaryPageTarget();
    const mainPageOrigin = target?.inspectedURL() ? Common19.ParsedURL.ParsedURL.extractOrigin(target.inspectedURL()) : "";
    if (!mainPageOrigin || !this.domStorage.storageKey) {
      return null;
    }
    const origin = SDK26.StorageKeyManager.parseStorageKey(this.domStorage.storageKey).origin;
    const storageType = this.domStorage.isLocalStorage ? "localStorage" : "sessionStorage";
    return new AiAssistance2.StorageItem.DOMStorageItem(mainPageOrigin, origin, this.domStorage.storageKey, storageType);
  }
  onattach() {
    super.onattach();
    this.listItemElement.addEventListener("contextmenu", this.handleContextMenuEvent.bind(this), true);
    const storageItem = this.#getStorageItem();
    if (storageItem) {
      this.createAiButton(() => this.#getStorageItem());
    }
  }
  handleContextMenuEvent(event) {
    const contextMenu = new UI32.ContextMenu.ContextMenu(event);
    contextMenu.defaultSection().appendItem(
      i18nString31(UIStrings31.clear),
      () => this.domStorage.clear(),
      { jslogContext: "clear" }
    );
    const storageItem = this.#getStorageItem();
    if (storageItem) {
      const openAiAssistanceId = "ai-assistance.application-panel-context";
      if (UI32.ActionRegistry.ActionRegistry.instance().hasAction(openAiAssistanceId)) {
        UI32.Context.Context.instance().setFlavor(AiAssistance2.StorageItem.StorageItem, storageItem);
        contextMenu.footerSection().appendAction(openAiAssistanceId);
      }
    }
    void contextMenu.show();
  }
};
var ExtensionStorageTreeElement = class extends ApplicationPanelTreeElement {
  extensionStorage;
  constructor(storagePanel, extensionStorage) {
    super(
      storagePanel,
      nameForExtensionStorageArea(extensionStorage.storageArea),
      false,
      "extension-storage-for-domain"
    );
    this.extensionStorage = extensionStorage;
    const icon = createIcon10("table");
    this.setLeadingIcons([icon]);
  }
  get storageArea() {
    return this.extensionStorage.storageArea;
  }
  get itemURL() {
    return "extension-storage://" + this.extensionStorage.extensionId + "/" + this.extensionStorage.storageArea;
  }
  onselect(selectedByUser) {
    super.onselect(selectedByUser);
    this.resourcesPanel.showExtensionStorage(this.extensionStorage);
    UI32.UIUserMetrics.UIUserMetrics.instance().panelShown("extension-storage");
    return false;
  }
  onattach() {
    super.onattach();
    this.listItemElement.addEventListener("contextmenu", this.handleContextMenuEvent.bind(this), true);
  }
  handleContextMenuEvent(event) {
    const contextMenu = new UI32.ContextMenu.ContextMenu(event);
    contextMenu.defaultSection().appendItem(
      i18nString31(UIStrings31.clear),
      () => this.extensionStorage.clear(),
      { jslogContext: "clear" }
    );
    void contextMenu.show();
  }
};
var ExtensionStorageTreeParentElement = class extends ApplicationPanelTreeElement {
  extensionId;
  constructor(storagePanel, extensionId, extensionName) {
    super(storagePanel, extensionName || extensionId, true, "extension-storage-for-domain");
    this.extensionId = extensionId;
    const icon = createIcon10("table");
    this.setLeadingIcons([icon]);
  }
  get itemURL() {
    return "extension-storage://" + this.extensionId;
  }
};
var CookieTreeElement = class extends ApplicationPanelTreeElement {
  target;
  #cookieDomain;
  constructor(storagePanel, frame, cookieUrl) {
    super(storagePanel, cookieUrl.securityOrigin() || i18nString31(UIStrings31.localFiles), false, "cookies-for-frame");
    this.target = frame.resourceTreeModel().target();
    this.#cookieDomain = cookieUrl.securityOrigin();
    this.tooltip = i18nString31(UIStrings31.cookiesUsedByFramesFromS, { PH1: this.#cookieDomain });
    const icon = createIcon10("cookie");
    this.setLeadingIcons([icon]);
  }
  get itemURL() {
    return "cookies://" + this.#cookieDomain;
  }
  cookieDomain() {
    return this.#cookieDomain;
  }
  /**
   * Resolves the cookie domain security context associated with this tree element
   * for AI assistance.
   */
  #getStorageItem() {
    const primaryTarget = SDK26.TargetManager.TargetManager.instance().primaryPageTarget();
    const mainPageOrigin = primaryTarget?.inspectedURL() ? Common19.ParsedURL.ParsedURL.extractOrigin(primaryTarget.inspectedURL()) : "";
    if (!mainPageOrigin || !this.#cookieDomain) {
      return null;
    }
    return new AiAssistance2.StorageItem.CookieItem(mainPageOrigin, this.#cookieDomain);
  }
  onattach() {
    super.onattach();
    this.listItemElement.addEventListener("contextmenu", this.handleContextMenuEvent.bind(this), true);
    const storageItem = this.#getStorageItem();
    if (storageItem) {
      this.createAiButton(() => this.#getStorageItem());
    }
  }
  handleContextMenuEvent(event) {
    const contextMenu = new UI32.ContextMenu.ContextMenu(event);
    contextMenu.defaultSection().appendItem(
      i18nString31(UIStrings31.clear),
      () => this.resourcesPanel.clearCookies(this.target, this.#cookieDomain),
      { jslogContext: "clear" }
    );
    const storageItem = this.#getStorageItem();
    if (storageItem) {
      const openAiAssistanceId = "ai-assistance.application-panel-context";
      if (UI32.ActionRegistry.ActionRegistry.instance().hasAction(openAiAssistanceId)) {
        UI32.Context.Context.instance().setFlavor(AiAssistance2.StorageItem.StorageItem, storageItem);
        contextMenu.footerSection().appendAction(openAiAssistanceId);
      }
    }
    void contextMenu.show();
  }
  onselect(selectedByUser) {
    super.onselect(selectedByUser);
    this.resourcesPanel.showCookies(this.target, this.#cookieDomain);
    UI32.UIUserMetrics.UIUserMetrics.instance().panelShown(
      Host4.UserMetrics.PanelCodes[Host4.UserMetrics.PanelCodes.cookies]
    );
    const storageItem = this.#getStorageItem();
    UI32.Context.Context.instance().setFlavor(AiAssistance2.StorageItem.StorageItem, storageItem);
    return false;
  }
};
var ResourcesSection = class {
  panel;
  #legacyTreeElement;
  #onFramesChanged;
  #getSectionTreeElement;
  #topLevelFrameTreeElements = [];
  treeElementForFrameId;
  treeElementForTargetId;
  constructor(storagePanel, treeElementOrOnFramesChanged, getSectionTreeElement) {
    this.panel = storagePanel;
    this.#getSectionTreeElement = getSectionTreeElement;
    if (typeof treeElementOrOnFramesChanged === "function") {
      this.#onFramesChanged = treeElementOrOnFramesChanged;
    } else if (treeElementOrOnFramesChanged) {
      this.#legacyTreeElement = treeElementOrOnFramesChanged;
      UI32.ARIAUtils.setLabel(this.#legacyTreeElement.listItemNode, "Resources Section");
    }
    this.treeElementForFrameId = /* @__PURE__ */ new Map();
    this.treeElementForTargetId = /* @__PURE__ */ new Map();
    const frameManager = SDK26.FrameManager.FrameManager.instance();
    frameManager.addEventListener(
      SDK26.FrameManager.Events.FRAME_ADDED_TO_TARGET,
      (event) => this.frameAdded(event.data.frame),
      this
    );
    frameManager.addEventListener(
      SDK26.FrameManager.Events.FRAME_REMOVED,
      (event) => this.frameDetached(event.data.frameId),
      this
    );
    frameManager.addEventListener(
      SDK26.FrameManager.Events.FRAME_NAVIGATED,
      (event) => this.frameNavigated(event.data.frame),
      this
    );
    frameManager.addEventListener(
      SDK26.FrameManager.Events.RESOURCE_ADDED,
      (event) => this.resourceAdded(event.data.resource),
      this
    );
    if (this.panel.mode !== "node") {
      SDK26.TargetManager.TargetManager.instance().addModelListener(
        SDK26.ChildTargetManager.ChildTargetManager,
        SDK26.ChildTargetManager.Events.TARGET_CREATED,
        this.windowOpened,
        this,
        { scoped: true }
      );
      SDK26.TargetManager.TargetManager.instance().addModelListener(
        SDK26.ChildTargetManager.ChildTargetManager,
        SDK26.ChildTargetManager.Events.TARGET_INFO_CHANGED,
        this.windowChanged,
        this,
        { scoped: true }
      );
      SDK26.TargetManager.TargetManager.instance().addModelListener(
        SDK26.ChildTargetManager.ChildTargetManager,
        SDK26.ChildTargetManager.Events.TARGET_DESTROYED,
        this.windowDestroyed,
        this,
        { scoped: true }
      );
      SDK26.TargetManager.TargetManager.instance().observeTargets(this, { scoped: true });
    }
  }
  // Accessed in legacy_test_runner.
  get treeElement() {
    return this.#legacyTreeElement ?? this.#getSectionTreeElement?.();
  }
  topLevelFrameTreeElements() {
    return [...this.#topLevelFrameTreeElements];
  }
  initialize() {
    const frameManager = SDK26.FrameManager.FrameManager.instance();
    for (const frame of frameManager.getAllFrames()) {
      if (!this.treeElementForFrameId.get(frame.id)) {
        this.addFrameAndParents(frame);
      }
      const childTargetManager = frame.resourceTreeModel().target().model(SDK26.ChildTargetManager.ChildTargetManager);
      if (childTargetManager) {
        for (const targetInfo of childTargetManager.targetInfos()) {
          this.windowOpened({ data: targetInfo });
        }
      }
    }
  }
  targetAdded(target) {
    if (target.type() === SDK26.Target.Type.Worker || target.type() === SDK26.Target.Type.ServiceWorker) {
      void this.workerAdded(target);
    }
    if (target.type() === SDK26.Target.Type.FRAME && target === target.outermostTarget()) {
      this.initialize();
    }
  }
  async workerAdded(target) {
    const parentTarget = target.parentTarget();
    if (!parentTarget) {
      return;
    }
    const parentTargetId = parentTarget.id();
    const frameTreeElement = this.treeElementForTargetId.get(parentTargetId);
    const targetId = target.id();
    assertNotMainTarget(targetId);
    const { targetInfo } = await parentTarget.targetAgent().invoke_getTargetInfo({ targetId });
    if (frameTreeElement && targetInfo) {
      frameTreeElement.workerCreated(targetInfo);
    }
  }
  targetRemoved(_target) {
  }
  addFrameAndParents(frame) {
    const parentFrame = frame.parentFrame();
    if (parentFrame && !this.treeElementForFrameId.get(parentFrame.id)) {
      this.addFrameAndParents(parentFrame);
    }
    this.frameAdded(frame);
  }
  expandFrame(frame) {
    if (!frame) {
      return false;
    }
    let treeElement = this.treeElementForFrameId.get(frame.id);
    if (!treeElement && !this.expandFrame(frame.parentFrame())) {
      return false;
    }
    treeElement = this.treeElementForFrameId.get(frame.id);
    if (!treeElement) {
      return false;
    }
    treeElement.expand();
    return true;
  }
  async revealResource(resource, line, column) {
    if (!this.expandFrame(resource.frame())) {
      return;
    }
    const resourceTreeElement = FrameResourceTreeElement.forResource(resource);
    if (resourceTreeElement) {
      await resourceTreeElement.revealResource(line, column);
    }
  }
  revealAndSelectFrame(frame) {
    const frameTreeElement = this.treeElementForFrameId.get(frame.id);
    frameTreeElement?.reveal();
    frameTreeElement?.select();
  }
  frameAdded(frame) {
    if (!SDK26.TargetManager.TargetManager.instance().isInScope(frame.resourceTreeModel())) {
      return;
    }
    const parentFrame = frame.parentFrame();
    const parentTreeElement = parentFrame ? this.treeElementForFrameId.get(parentFrame.id) : this.#legacyTreeElement;
    if (parentFrame && !parentTreeElement) {
      return;
    }
    const existingElement = this.treeElementForFrameId.get(frame.id);
    if (existingElement) {
      this.treeElementForFrameId.delete(frame.id);
      const existingTopLevelIndex = this.#topLevelFrameTreeElements.indexOf(existingElement);
      if (existingTopLevelIndex !== -1) {
        this.#topLevelFrameTreeElements.splice(existingTopLevelIndex, 1);
      }
      if (existingElement.parent) {
        existingElement.parent.removeChild(existingElement);
      }
    }
    const frameTreeElement = new FrameTreeElement(this, frame);
    this.treeElementForFrameId.set(frame.id, frameTreeElement);
    const targetId = frame.resourceTreeModel().target().id();
    if (!this.treeElementForTargetId.get(targetId)) {
      this.treeElementForTargetId.set(targetId, frameTreeElement);
    }
    if (parentTreeElement) {
      parentTreeElement.appendChild(frameTreeElement);
    }
    if (!parentFrame) {
      this.#topLevelFrameTreeElements.push(frameTreeElement);
      this.#onFramesChanged?.();
    }
    for (const resource of frame.resources()) {
      this.resourceAdded(resource);
    }
  }
  frameDetached(frameId) {
    const frameTreeElement = this.treeElementForFrameId.get(frameId);
    if (!frameTreeElement) {
      return;
    }
    this.treeElementForFrameId.delete(frameId);
    const topLevelIndex = this.#topLevelFrameTreeElements.indexOf(frameTreeElement);
    if (topLevelIndex !== -1) {
      this.#topLevelFrameTreeElements.splice(topLevelIndex, 1);
      this.#onFramesChanged?.();
    }
    if (frameTreeElement.parent) {
      frameTreeElement.parent.removeChild(frameTreeElement);
    }
  }
  frameNavigated(frame) {
    if (!SDK26.TargetManager.TargetManager.instance().isInScope(frame.resourceTreeModel())) {
      return;
    }
    const frameTreeElement = this.treeElementForFrameId.get(frame.id);
    if (frameTreeElement) {
      void frameTreeElement.frameNavigated(frame);
    }
  }
  resourceAdded(resource) {
    const frame = resource.frame();
    if (!frame) {
      return;
    }
    if (!SDK26.TargetManager.TargetManager.instance().isInScope(frame.resourceTreeModel())) {
      return;
    }
    const frameTreeElement = this.treeElementForFrameId.get(frame.id);
    if (!frameTreeElement) {
      return;
    }
    frameTreeElement.appendResource(resource);
  }
  windowOpened(event) {
    const targetInfo = event.data;
    if (targetInfo.openerId && targetInfo.type === "page") {
      const frameTreeElement = this.treeElementForFrameId.get(targetInfo.openerId);
      if (frameTreeElement) {
        this.treeElementForTargetId.set(targetInfo.targetId, frameTreeElement);
        frameTreeElement.windowOpened(targetInfo);
      }
    }
  }
  windowDestroyed(event) {
    const targetId = event.data;
    const frameTreeElement = this.treeElementForTargetId.get(targetId);
    if (frameTreeElement) {
      frameTreeElement.windowDestroyed(targetId);
      this.treeElementForTargetId.delete(targetId);
    }
  }
  windowChanged(event) {
    const targetInfo = event.data;
    if (targetInfo.openerId && targetInfo.type === "page") {
      const frameTreeElement = this.treeElementForFrameId.get(targetInfo.openerId);
      if (frameTreeElement) {
        frameTreeElement.windowChanged(targetInfo);
      }
    }
  }
  reset() {
    for (const frameTreeElement of this.#topLevelFrameTreeElements) {
      frameTreeElement.parent?.removeChild(frameTreeElement);
    }
    this.#topLevelFrameTreeElements.length = 0;
    this.#legacyTreeElement?.removeChildren();
    this.treeElementForFrameId.clear();
    this.treeElementForTargetId.clear();
    this.#onFramesChanged?.();
  }
};
var FrameTreeElement = class _FrameTreeElement extends ApplicationPanelTreeElement {
  section;
  frame;
  categoryElements;
  treeElementForResource;
  treeElementForWindow;
  treeElementForWorker;
  view;
  constructor(section9, frame) {
    super(section9.panel, "", false, "frame");
    this.section = section9;
    this.frame = frame;
    this.categoryElements = /* @__PURE__ */ new Map();
    this.treeElementForResource = /* @__PURE__ */ new Map();
    this.treeElementForWindow = /* @__PURE__ */ new Map();
    this.treeElementForWorker = /* @__PURE__ */ new Map();
    void this.frameNavigated(frame);
    this.view = null;
  }
  getIconTypeForFrame(frame) {
    if (frame.isOutermostFrame()) {
      return frame.unreachableUrl() ? "frame-crossed" : "frame";
    }
    return frame.unreachableUrl() ? "iframe-crossed" : "iframe";
  }
  async frameNavigated(frame) {
    const icon = createIcon10(this.getIconTypeForFrame(frame), frame.unreachableUrl() ? "red-icon" : void 0);
    this.setLeadingIcons([icon]);
    this.invalidateChildren();
    if (this.title !== frame.displayName()) {
      this.title = frame.displayName();
      UI32.ARIAUtils.setLabel(this.listItemElement, this.title);
      if (this.parent) {
        const parent = this.parent;
        parent.removeChild(this);
        parent.appendChild(this);
      }
    }
    this.categoryElements.clear();
    this.treeElementForResource.clear();
    this.treeElementForWorker.clear();
    if (this.selected) {
      this.view = new FrameDetailsReportView();
      this.view.frame = this.frame;
      this.showView(this.view);
    } else {
      this.view = null;
    }
    if (frame.isOutermostFrame()) {
      const targets = SDK26.TargetManager.TargetManager.instance().targets();
      for (const target of targets) {
        if (target.type() === SDK26.Target.Type.ServiceWorker && SDK26.TargetManager.TargetManager.instance().isInScope(target)) {
          const targetId = target.id();
          assertNotMainTarget(targetId);
          const agent = frame.resourceTreeModel().target().targetAgent();
          const targetInfo = (await agent.invoke_getTargetInfo({ targetId })).targetInfo;
          this.workerCreated(targetInfo);
        }
      }
    }
  }
  get itemURL() {
    if (this.frame.isOutermostFrame()) {
      return "frame://";
    }
    return "frame://" + encodeURI(this.frame.url);
  }
  onselect(selectedByUser) {
    super.onselect(selectedByUser);
    if (!this.view) {
      this.view = new FrameDetailsReportView();
      this.view.frame = this.frame;
    }
    UI32.UIUserMetrics.UIUserMetrics.instance().panelShown("frame-details");
    this.showView(this.view);
    this.listItemElement.classList.remove("hovered");
    SDK26.OverlayModel.OverlayModel.hideDOMNodeHighlight(SDK26.TargetManager.TargetManager.instance());
    return false;
  }
  set hovered(hovered) {
    if (hovered) {
      this.listItemElement.classList.add("hovered");
      void this.frame.highlight();
    } else {
      this.listItemElement.classList.remove("hovered");
      SDK26.OverlayModel.OverlayModel.hideDOMNodeHighlight(SDK26.TargetManager.TargetManager.instance());
    }
  }
  appendResource(resource) {
    const statusCode = resource.statusCode();
    if (statusCode >= 301 && statusCode <= 303) {
      return;
    }
    const resourceType = resource.resourceType();
    const categoryName = resourceType.name();
    let categoryElement = resourceType === Common19.ResourceType.resourceTypes.Document ? this : this.categoryElements.get(categoryName);
    if (!categoryElement) {
      categoryElement = new ExpandableApplicationPanelTreeElement(
        this.section.panel,
        resource.resourceType().category().title(),
        "",
        i18nString31(UIStrings31.resourceDescription),
        categoryName,
        categoryName === "Frames"
      );
      this.categoryElements.set(resourceType.name(), categoryElement);
      this.appendChild(categoryElement, _FrameTreeElement.presentationOrderCompare);
    }
    const resourceTreeElement = new FrameResourceTreeElement(this.section.panel, resource);
    categoryElement.appendChild(resourceTreeElement, _FrameTreeElement.presentationOrderCompare);
    this.treeElementForResource.set(resource.url, resourceTreeElement);
  }
  windowOpened(targetInfo) {
    const categoryKey = "opened-windows";
    let categoryElement = this.categoryElements.get(categoryKey);
    if (!categoryElement) {
      categoryElement = new ExpandableApplicationPanelTreeElement(
        this.section.panel,
        i18nString31(UIStrings31.openedWindows),
        "",
        i18nString31(UIStrings31.openedWindowsDescription),
        categoryKey
      );
      this.categoryElements.set(categoryKey, categoryElement);
      this.appendChild(categoryElement, _FrameTreeElement.presentationOrderCompare);
    }
    if (!this.treeElementForWindow.get(targetInfo.targetId)) {
      const windowTreeElement = new FrameWindowTreeElement(this.section.panel, targetInfo);
      categoryElement.appendChild(windowTreeElement);
      this.treeElementForWindow.set(targetInfo.targetId, windowTreeElement);
    }
  }
  workerCreated(targetInfo) {
    const categoryKey = targetInfo.type === "service_worker" ? "service-workers" : "web-workers";
    const categoryName = targetInfo.type === "service_worker" ? i18n63.i18n.lockedString("Service workers") : i18nString31(UIStrings31.webWorkers);
    let categoryElement = this.categoryElements.get(categoryKey);
    if (!categoryElement) {
      categoryElement = new ExpandableApplicationPanelTreeElement(
        this.section.panel,
        categoryName,
        "",
        i18nString31(UIStrings31.workerDescription),
        categoryKey
      );
      this.categoryElements.set(categoryKey, categoryElement);
      this.appendChild(categoryElement, _FrameTreeElement.presentationOrderCompare);
    }
    if (!this.treeElementForWorker.get(targetInfo.targetId)) {
      const workerTreeElement = new WorkerTreeElement(this.section.panel, targetInfo);
      categoryElement.appendChild(workerTreeElement);
      this.treeElementForWorker.set(targetInfo.targetId, workerTreeElement);
    }
  }
  windowChanged(targetInfo) {
    const windowTreeElement = this.treeElementForWindow.get(targetInfo.targetId);
    if (!windowTreeElement) {
      return;
    }
    if (windowTreeElement.title !== targetInfo.title) {
      windowTreeElement.title = targetInfo.title;
    }
    windowTreeElement.update(targetInfo);
  }
  windowDestroyed(targetId) {
    const windowTreeElement = this.treeElementForWindow.get(targetId);
    if (windowTreeElement) {
      windowTreeElement.windowClosed();
    }
  }
  appendChild(treeElement, comparator = _FrameTreeElement.presentationOrderCompare) {
    super.appendChild(treeElement, comparator);
  }
  /**
   * Order elements by type (first frames, then resources, last Document resources)
   * and then each of these groups in the alphabetical order.
   */
  static presentationOrderCompare(treeElement1, treeElement2) {
    function typeWeight(treeElement) {
      if (treeElement instanceof ExpandableApplicationPanelTreeElement) {
        return 2;
      }
      if (treeElement instanceof _FrameTreeElement) {
        return 1;
      }
      return 3;
    }
    const typeWeight1 = typeWeight(treeElement1);
    const typeWeight2 = typeWeight(treeElement2);
    return typeWeight1 - typeWeight2 || treeElement1.titleAsText().localeCompare(treeElement2.titleAsText());
  }
};
var resourceToFrameResourceTreeElement = /* @__PURE__ */ new WeakMap();
var FrameResourceTreeElement = class extends ApplicationPanelTreeElement {
  panel;
  resource;
  previewPromise;
  constructor(storagePanel, resource) {
    super(
      storagePanel,
      resource.isGenerated ? i18nString31(UIStrings31.documentNotAvailable) : resource.displayName,
      false,
      "frame-resource"
    );
    this.panel = storagePanel;
    this.resource = resource;
    this.previewPromise = null;
    this.tooltip = resource.url;
    resourceToFrameResourceTreeElement.set(this.resource, this);
    const icon = createIcon10("document", `navigator-file-tree-item navigator-${resource.resourceType().name()}-tree-item`);
    this.setLeadingIcons([icon]);
  }
  static forResource(resource) {
    return resourceToFrameResourceTreeElement.get(resource);
  }
  get itemURL() {
    return this.resource.url;
  }
  preparePreview() {
    if (this.previewPromise) {
      return this.previewPromise;
    }
    const viewPromise = PanelsCommon3.PreviewFactory.PreviewFactory.createPreview(this.resource, this.resource.mimeType);
    this.previewPromise = viewPromise.then((view) => view ?? new UI32.EmptyWidget.EmptyWidget("", this.resource.url));
    return this.previewPromise;
  }
  onselect(selectedByUser) {
    super.onselect(selectedByUser);
    if (this.resource.isGenerated) {
      this.panel.showCategoryView(
        "",
        i18nString31(UIStrings31.documentNotAvailable),
        i18nString31(UIStrings31.theContentOfThisDocumentHasBeen),
        null
      );
    } else {
      void this.panel.scheduleShowView(this.preparePreview());
    }
    UI32.UIUserMetrics.UIUserMetrics.instance().panelShown("frame-resource");
    return false;
  }
  ondblclick(_event) {
    Host4.InspectorFrontendHost.InspectorFrontendHostInstance.openInNewTab(
      this.resource.url,
      this.resource.frameId ?? void 0
    );
    return false;
  }
  onattach() {
    super.onattach();
    this.listItemElement.draggable = true;
    this.listItemElement.addEventListener("dragstart", this.ondragstart.bind(this), false);
    this.listItemElement.addEventListener("contextmenu", this.handleContextMenuEvent.bind(this), true);
  }
  ondragstart(event) {
    if (!event.dataTransfer) {
      return false;
    }
    event.dataTransfer.setData("text/plain", this.resource.content || "");
    event.dataTransfer.effectAllowed = "copy";
    return true;
  }
  handleContextMenuEvent(event) {
    const contextMenu = new UI32.ContextMenu.ContextMenu(event);
    contextMenu.appendApplicableItems(this.resource);
    void contextMenu.show();
  }
  async revealResource(lineNumber, columnNumber) {
    this.revealAndSelect(true);
    const view = await this.panel.scheduleShowView(this.preparePreview());
    if (!(view instanceof SourceFrame4.ResourceSourceFrame.ResourceSourceFrame) || typeof lineNumber !== "number") {
      return;
    }
    view.revealPosition({ lineNumber, columnNumber }, true);
  }
};
var FrameWindowTreeElement = class extends ApplicationPanelTreeElement {
  targetInfo;
  isWindowClosed;
  view;
  constructor(storagePanel, targetInfo) {
    super(storagePanel, targetInfo.title || i18nString31(UIStrings31.windowWithoutTitle), false, "window");
    this.targetInfo = targetInfo;
    this.isWindowClosed = false;
    this.view = null;
    this.updateIcon(targetInfo.canAccessOpener);
  }
  updateIcon(canAccessOpener) {
    const iconType = canAccessOpener ? "popup" : "frame";
    const icon = createIcon10(iconType);
    this.setLeadingIcons([icon]);
  }
  update(targetInfo) {
    if (targetInfo.canAccessOpener !== this.targetInfo.canAccessOpener) {
      this.updateIcon(targetInfo.canAccessOpener);
    }
    this.targetInfo = targetInfo;
    if (this.view) {
      this.view.setTargetInfo(targetInfo);
    }
  }
  windowClosed() {
    this.listItemElement.classList.add("window-closed");
    this.isWindowClosed = true;
    if (this.view) {
      this.view.setIsWindowClosed(true);
    }
  }
  onselect(selectedByUser) {
    super.onselect(selectedByUser);
    if (!this.view) {
      this.view = new OpenedWindowDetailsView(this.targetInfo, this.isWindowClosed);
    } else {
      this.view.requestUpdate();
    }
    this.showView(this.view);
    UI32.UIUserMetrics.UIUserMetrics.instance().panelShown("frame-window");
    return false;
  }
  get itemURL() {
    return this.targetInfo.url;
  }
};
var WorkerTreeElement = class extends ApplicationPanelTreeElement {
  targetInfo;
  view;
  constructor(storagePanel, targetInfo) {
    super(storagePanel, targetInfo.title || targetInfo.url || i18nString31(UIStrings31.worker), false, "worker");
    this.targetInfo = targetInfo;
    this.view = null;
    const icon = createIcon10("gears", "navigator-file-tree-item");
    this.setLeadingIcons([icon]);
  }
  onselect(selectedByUser) {
    super.onselect(selectedByUser);
    if (!this.view) {
      this.view = new WorkerDetailsView(this.targetInfo);
    } else {
      this.view.requestUpdate();
    }
    this.showView(this.view);
    UI32.UIUserMetrics.UIUserMetrics.instance().panelShown("frame-worker");
    return false;
  }
  get itemURL() {
    return this.targetInfo.url;
  }
};

// ../../front_end/panels/application/application.ts
import * as Components5 from "./components/components.js";
import * as PreloadingHelper3 from "./preloading/helper/helper.js";
export {
  AppManifestView_exports as AppManifestView,
  ApplicationPanelSidebar_exports as ApplicationPanelSidebar,
  ApplicationPanelTreeElement_exports as ApplicationPanelTreeElement,
  BackgroundServiceModel_exports as BackgroundServiceModel,
  BackgroundServiceView_exports as BackgroundServiceView,
  BounceTrackingMitigationsTreeElement_exports as BounceTrackingMitigationsTreeElement,
  Components5 as Components,
  CookieItemsView_exports as CookieItemsView,
  CrashReportContextView_exports as CrashReportContextView,
  DOMStorageItemsView_exports as DOMStorageItemsView,
  DeviceBoundSessionsModel_exports as DeviceBoundSessionsModel,
  DeviceBoundSessionsTreeElement_exports as DeviceBoundSessionsTreeElement,
  DeviceBoundSessionsView_exports as DeviceBoundSessionsView,
  ExtensionStorageItemsView_exports as ExtensionStorageItemsView,
  ExtensionStorageModel_exports as ExtensionStorageModel,
  FrameDetailsView_exports as FrameDetailsView,
  IndexedDBModel_exports as IndexedDBModel,
  IndexedDBViews_exports as IndexedDBViews,
  KeyValueStorageItemsView_exports as KeyValueStorageItemsView,
  OpenedWindowDetailsView_exports as OpenedWindowDetailsView,
  OriginTrialTreeView_exports as OriginTrialTreeView,
  PreloadingHelper3 as PreloadingHelper,
  PreloadingTreeElement_exports as PreloadingTreeElement,
  PreloadingView_exports as PreloadingView,
  PrivateVerificationTokensView_exports as PrivateVerificationTokensView,
  ReportingApiTreeElement_exports as ReportingApiTreeElement,
  ReportingApiView_exports as ReportingApiView,
  ResourcesPanel_exports as ResourcesPanel,
  ServiceWorkerCacheTreeElement_exports as ServiceWorkerCacheTreeElement,
  ServiceWorkerCacheViews_exports as ServiceWorkerCacheViews,
  ServiceWorkerUpdateCycleView_exports as ServiceWorkerUpdateCycleView,
  ServiceWorkersView_exports as ServiceWorkersView,
  StorageBucketsTreeElement_exports as StorageBucketsTreeElement,
  StorageItemsToolbar_exports as StorageItemsToolbar,
  StorageView_exports as StorageView,
  SubAppsView_exports as SubAppsView,
  TrustTokensTreeElement_exports as TrustTokensTreeElement,
  WebMCPTreeElement_exports as WebMCPTreeElement,
  WebMCPView_exports as WebMCPView
};
//# sourceMappingURL=application.js.map
