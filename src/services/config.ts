// Config storage service using Electron IPC
declare global {
    interface Window {
        ipcRenderer: {
            invoke(channel: string, ...args: any[]): Promise<any>;
        };
    }
}

export const config = {
    async get<T>(key: string): Promise<T | null> {
        try {
            const value = await window.ipcRenderer.invoke('config:get', key);
            return value !== undefined ? value : null;
        } catch (err) {
            console.error(`Failed to get config for key: ${key}`, err);
            return null;
        }
    },

    async set<T>(key: string, value: T): Promise<boolean> {
        try {
            await window.ipcRenderer.invoke('config:set', key, value);
            return true;
        } catch (err) {
            console.error(`Failed to set config for key: ${key}`, err);
            return false;
        }
    },

    async delete(key: string): Promise<boolean> {
        try {
            await window.ipcRenderer.invoke('config:delete', key);
            return true;
        } catch (err) {
            console.error(`Failed to delete config for key: ${key}`, err);
            return false;
        }
    }
};
