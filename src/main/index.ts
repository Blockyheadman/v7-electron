import { app, shell, BrowserWindow, screen, ipcMain, Notification } from 'electron';
import path, { join } from 'path';
import { electronApp, is } from '@electron-toolkit/utils';
import icon from '../../resources/icon.png?asset';
import { Notification as ArcNotification } from './types/arcos';

const nativeMode = process.argv.includes('--native');
const partition = 'persist:ReArcv7Electron';

let hasElectronIntegration = false;
let isRemovingFrame = false;
let removeFrame = false;
let disableClose = true;

function closeWindow(event: Electron.IpcMainEvent): void {
    const mainWindow = BrowserWindow.fromWebContents(event.sender);
    if (mainWindow) {
        mainWindow.close();
    }
}

function minimizeWindow(event: Electron.IpcMainEvent): void {
    const mainWindow = BrowserWindow.fromWebContents(event.sender);
    if (mainWindow) {
        mainWindow.minimize();
    }
}

function maximizeWindow(event: Electron.IpcMainEvent): void {
    const mainWindow = BrowserWindow.fromWebContents(event.sender);
    if (mainWindow) {
        !mainWindow.isMaximized() ? mainWindow.maximize() : mainWindow.unmaximize();
    }
}

function sendNotification(_event: Electron.IpcMainEvent, data: ArcNotification): void {
    console.debug(data);

    const notif = new Notification({
        title: data.title,
        body: data.message,
        icon: path.resolve(__dirname, '..', '..', 'resources', 'icon.png')
    });

    if (data.timeout) setTimeout(() => notif.close(), data.timeout);
    else notif.timeoutType = 'never';

    notif.show();
}

function updateIconProgress(event: Electron.IpcMainEvent, progress: number, max: number) {
    console.log('progress:', progress);
    console.log('max:', max);
    console.log('progress:', progress / max);

    const mainWindow = BrowserWindow.fromWebContents(event.sender);
    if (mainWindow) {
        if (max === 0) mainWindow.setProgressBar(0);
        else mainWindow.setProgressBar(progress / max);
    }
}

function setCanClose(_event: Electron.IpcMainEvent, canClose: boolean) {
    disableClose = !canClose;
}

function getSystem(): NodeJS.Platform {
    return process.platform;
}

function supportIntegration(event: Electron.IpcMainEvent) {
    if (hasElectronIntegration) return;
    hasElectronIntegration = true;
    removeFrame = true;

    const mainWindow = BrowserWindow.fromWebContents(event.sender);
    if (mainWindow) {
        isRemovingFrame = true;
        disableClose = false;

        mainWindow.close();
        createWindow();

        disableClose = true;
        isRemovingFrame = false;
    }
}

function isNative(): boolean {
    return nativeMode;
}

function createWindow(): void {
    // Create the browser window.
    const mainWindow = new BrowserWindow({
        width: 960,
        height: 720,
        minWidth: 800,
        minHeight: 600,
        backgroundColor: '#000',
        show: false,
        title: 'Sacruda',
        center: true,
        resizable: true,
        fullscreenable: true,
        autoHideMenuBar: true,
        ...(process.platform === 'linux' ? { icon } : {}),
        ...(nativeMode || removeFrame ? { titleBarStyle: 'hidden' } : { titleBarStyle: 'default' }),
        // ...(!nativeMode && removeFrame && process.platform === 'win32' ? { frame: false } : {}),
        // ...(!nativeMode && removeFrame && process.platform === 'win32'
        //     ? { transparent: true }
        //     : {}),
        webPreferences: {
            preload: join(__dirname, '../preload/index.js'),
            sandbox: false,
            partition: partition
        }
    });

    // reset for macOS
    disableClose = true;

    mainWindow.removeMenu();
    if (removeFrame) {
        switch (process.platform) {
            case 'win32':
                mainWindow.setBackgroundColor('transparent');
                break;
            case 'darwin':
                mainWindow.setWindowButtonVisibility(false);
                break;
        }
    }

    // mainWindow.webContents.openDevTools();

    const toggleFullscreen = () => {
        if (!nativeMode) {
            mainWindow.setFullScreen(!mainWindow.isFullScreen());
        }
    };

    const toggleDevTools = () => {
        if (!nativeMode) {
            mainWindow.webContents.toggleDevTools();
        }
    };

    mainWindow.on('close', (event: Electron.Event) => {
        if (hasElectronIntegration && disableClose) {
            event.preventDefault();
            mainWindow.webContents.send('power-off');
        }
    });

    mainWindow.on('maximize', () => {
        if (hasElectronIntegration) {
            mainWindow.webContents.send('handle-maximize', true);
        }
    });

    mainWindow.on('unmaximize', () => {
        if (hasElectronIntegration) {
            mainWindow.webContents.send('handle-maximize', false);
        }
    });

    mainWindow.on('enter-full-screen', () => {
        if (hasElectronIntegration) {
            mainWindow.webContents.send('handle-fullscreen', true);
        }
    });

    mainWindow.on('leave-full-screen', () => {
        if (hasElectronIntegration) {
            mainWindow.webContents.send('handle-fullscreen', false);
        }
    });

    mainWindow.webContents.on('before-input-event', (event, input) => {
        const ctrl = input.control;
        const shift = input.shift;
        const alt = input.alt;
        const key = input.key.toLowerCase();

        const inputType = input.type;
        const isRepeat = input.isAutoRepeat;

        if (inputType === 'keyDown' && !isRepeat) {
            if (key === 'f11' || (alt && key === 'enter')) {
                event.preventDefault();
                toggleFullscreen();
            }

            if (key === 'f12' || (ctrl && shift && key === 'i')) {
                event.preventDefault();
                toggleDevTools();
            }

            if (ctrl && key === 'r') {
                console.log('pressed CTRL+R');
                event.preventDefault();
                mainWindow.webContents.reload();
            }
        }
    });

    mainWindow.on('ready-to-show', () => {
        if (nativeMode) {
            const { width, height } = screen.getPrimaryDisplay().workAreaSize;
            mainWindow.setSize(width, height);
            mainWindow.setPosition(0, 0);
            mainWindow.setFullScreen(true);
        }

        mainWindow.show();
    });

    mainWindow.webContents.setWindowOpenHandler((details) => {
        shell.openExternal(details.url);
        return { action: 'deny' };
    });

    // HMR for renderer base on electron-vite cli.
    // Load the remote URL for development or the local html file for production.
    if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
        mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL']);
    } else {
        mainWindow.loadFile(join(__dirname, '../renderer/index.html'));
    }
}

// app.disableHardwareAcceleration();
// app.commandLine.appendSwitch('enable-transparent-visuals');

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.whenReady().then(() => {
    // Set app user model id for windows
    electronApp.setAppUserModelId('nl.izk-sacruda.v7-desktop');

    ipcMain.on('close-window', closeWindow);
    ipcMain.on('minimize-window', minimizeWindow);
    ipcMain.on('maximize-window', maximizeWindow);
    ipcMain.on('send-notification', sendNotification);
    ipcMain.on('update-icon-progress', updateIconProgress);
    ipcMain.on('set-can-close', setCanClose);
    ipcMain.handle('get-system', getSystem);
    ipcMain.on('support-integration', supportIntegration);
    ipcMain.handle('is-native', isNative);

    createWindow();

    app.on('activate', function () {
        // On macOS it's common to re-create a window in the app when the
        // dock icon is clicked and there are no other windows open.
        if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
});

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
    if (!isRemovingFrame) {
        app.quit();
    }
});
