import { app, shell, BrowserWindow, screen, ipcMain, Notification } from 'electron';
import path, { join } from 'path';
import { electronApp, is } from '@electron-toolkit/utils';
import icon from '../../resources/icon.png?asset';
import { Notification as ArcNotification } from './types/arcos';

function closeWindow(_event: Electron.IpcMainEvent): void {
    app.quit();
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

let disableClose = true;

function setCanClose(_event: Electron.IpcMainEvent, canClose: boolean) {
    disableClose = !canClose;
}

function getSystem() {
    return process.platform;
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
        title: 'ArcOS',
        center: true,
        resizable: true,
        fullscreenable: true,
        autoHideMenuBar: true,
        ...(process.platform === 'linux' ? { icon } : {}),
        titleBarStyle: 'hidden',
        frame: false,
        ...(process.platform !== 'linux' ? { transparent: true } : {}),
        // hasShadow: false,
        webPreferences: {
            preload: join(__dirname, '../preload/index.js'),
            sandbox: false
        }
    });

    mainWindow.setBackgroundColor('transparent');
    if (process.platform === 'darwin') {
        mainWindow.setWindowButtonVisibility(false);
    }

    // mainWindow.webContents.openDevTools();

    const nativeMode = process.argv.includes('--native');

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
        if (disableClose) {
            event.preventDefault();
            mainWindow.webContents.send('power-off');
        }
    });

    mainWindow.on('maximize', () => {
        mainWindow.webContents.send('handle-maximize', true);
    });

    mainWindow.on('unmaximize', () => {
        mainWindow.webContents.send('handle-maximize', false);
    });

    mainWindow.on('enter-full-screen', () => {
        mainWindow.webContents.send('handle-fullscreen', true);
    });

    mainWindow.on('leave-full-screen', () => {
        mainWindow.webContents.send('handle-fullscreen', false);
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

    mainWindow.removeMenu();

    mainWindow.on('ready-to-show', () => {
        const { width, height } = screen.getPrimaryDisplay().workAreaSize;
        if (nativeMode) {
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

    mainWindow.show();
}

// app.disableHardwareAcceleration();
// app.commandLine.appendSwitch('enable-transparent-visuals');

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.whenReady().then(() => {
    // Set app user model id for windows
    electronApp.setAppUserModelId('nl.izk-arcos.v7-desktop');

    ipcMain.on('close-window', closeWindow);
    ipcMain.on('minimize-window', minimizeWindow);
    ipcMain.on('maximize-window', maximizeWindow);
    ipcMain.on('send-notification', sendNotification);
    ipcMain.on('update-icon-progress', updateIconProgress);
    ipcMain.on('set-can-close', setCanClose);
    ipcMain.handle('get-system', getSystem);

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
    if (process.platform !== 'darwin') {
        app.quit();
    }
});
