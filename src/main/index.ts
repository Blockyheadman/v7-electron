import { app, shell, BrowserWindow, screen } from 'electron';
import { join } from 'path';
import { electronApp, is } from '@electron-toolkit/utils';
import icon from '../../resources/icon.png?asset';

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
        webPreferences: {
            preload: join(__dirname, '../preload/index.js'),
            sandbox: false
        }
    });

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
}

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.whenReady().then(() => {
    // Set app user model id for windows
    electronApp.setAppUserModelId('nl.izk-arcos.v7-desktop');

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
