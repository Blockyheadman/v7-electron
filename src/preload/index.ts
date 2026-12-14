import { contextBridge, ipcRenderer } from 'electron';
import { electronAPI } from '@electron-toolkit/preload';
import { Notification as ArcNotification } from '../main/types/arcos';
import { NotificationButton as v7NotificationButton } from '../main/types/v7-electron';

// Custom APIs for renderer
const api = {};

// Use `contextBridge` APIs to expose Electron APIs to
// renderer only if context isolation is enabled, otherwise
// just add to the DOM global.
if (process.contextIsolated) {
    try {
        contextBridge.exposeInMainWorld('electron', {
            closeWindow: () => {
                ipcRenderer.send('close-window');
            },
            minimizeWindow: () => {
                ipcRenderer.send('minimize-window');
            },
            maximizeWindow: () => {
                ipcRenderer.send('maximize-window');
            },
            sendNotification: (data: ArcNotification) => {
                (data.buttons as v7NotificationButton[] | undefined) =
                    data.buttons?.map<v7NotificationButton>((val) => ({
                        caption: val.caption,
                        suggested: val.suggested
                    }));

                ipcRenderer.send('send-notification', data);
            },
            updateIconProgress: (progress: number, max: number) => {
                ipcRenderer.send('update-icon-progress', progress, max);
            },
            onPowerOff: (callback: () => void) => {
                ipcRenderer.on('power-off', (_event) => callback());
            },
            setCanClose: (canClose: boolean) => {
                ipcRenderer.send('set-can-close', canClose);
            },
            getSystem: (): Promise<NodeJS.Platform> => {
                return ipcRenderer.invoke('get-system');
            },
            handleMaximize: (callback: (isMaximized: boolean) => void) => {
                ipcRenderer.on('handle-maximize', (_event, isMaximized: boolean) =>
                    callback(isMaximized)
                );
            },
            handleFullscreen: (callback: (isFullscreen: boolean) => void) => {
                ipcRenderer.on('handle-fullscreen', (_event, isFullscreen: boolean) =>
                    callback(isFullscreen)
                );
            },
            supportIntegration: () => {
                ipcRenderer.send('support-integration');
            }
        });
        contextBridge.exposeInMainWorld('api', api);
    } catch (error) {
        console.error(error);
    }
} else {
    // @ts-ignore (define in dts)
    window.electron = electronAPI;
    // @ts-ignore (define in dts)
    window.api = api;
}
