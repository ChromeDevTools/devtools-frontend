import '../third_party/chromium/ahem/ahem.js';
declare global {
    interface Window {
        collectCssCoverage?: () => Promise<void>;
        stopAndSaveCssCoverage?: () => Promise<void>;
    }
}
