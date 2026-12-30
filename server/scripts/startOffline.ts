// Cross-platform offline mode launcher (works on Windows, macOS, Linux, Raspberry Pi)
process.env.OFFLINE_MODE = '1';
await import('../src/index.js');
export {};
