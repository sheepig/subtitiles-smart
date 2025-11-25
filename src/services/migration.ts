/**
 * Migration utility to clean up old localStorage data
 * Run this in the browser console to clear old configs:
 * 
 * localStorage.removeItem('subtitleSmartMergeConfig')
 * localStorage.removeItem('subtitleSmartTranslateConfig')
 * location.reload()
 */

// This file is for documentation purposes only
// The actual migration happens automatically when the app loads
export const migrateFromLocalStorage = () => {
    console.log('Migration: localStorage is no longer used');
    console.log('All configs are now stored in:', 'Electron userData directory');
    console.log('macOS:', '~/Library/Application Support/subtitles-smart/config.json');
    console.log('Windows:', '%APPDATA%/subtitles-smart/config.json');
    console.log('Linux:', '~/.config/subtitles-smart/config.json');
};
