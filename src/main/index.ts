import { app, shell, BrowserWindow, ipcMain, globalShortcut, screen } from 'electron';
import { join } from 'path';
import { electronApp, optimizer, is } from '@electron-toolkit/utils';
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
        const key = input.key;

        if (key === 'F11' || (alt && key === 'Enter')) {
            event.preventDefault();
            toggleFullscreen();
        }

        if (key === 'F12' || (ctrl && shift && key === 'I')) {
            event.preventDefault();
            toggleDevTools();
        }

        if (ctrl && alt && shift && key === 'R') {
            event.preventDefault();
            mainWindow.loadFile(join(__dirname, '../renderer/index.html'));
        }
        // else if (ctrl && key === 'R') {
        //   event.preventDefault()
        //   mainWindow.webContents.reload()
        // }
    });

    // globalShortcut.register('F11', toggleFullscreen)
    // globalShortcut.register('Alt+Enter', toggleFullscreen)

    //   globalShortcut.register('CmdOrCtrl+Shift+I', toggleDevTools)
    //   globalShortcut.register('F12', toggleDevTools)

    globalShortcut.register('CmdOrCtrl+R', () => {
        if (mainWindow.isFocused()) {
            mainWindow.webContents.reload();
        }
    });
    //   globalShortcut.register('CmdOrCtrl+Alt+Shift+R', () => {
    //     if (mainWindow.isFocused()) {
    //       mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
    //     }
    //   })

    mainWindow.removeMenu();

    mainWindow.on('ready-to-show', () => {
        const { width, height } = screen.getPrimaryDisplay().workAreaSize;
        if (nativeMode) {
            mainWindow.setSize(width, height);
            mainWindow.setPosition(0, 0);
            mainWindow.setFullScreen(true);
        }

        // if (!app.isPackaged) toggleDevTools();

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

    // Default open or close DevTools by F12 in development
    // and ignore CommandOrControl + R in production.
    // see https://github.com/alex8088/electron-toolkit/tree/master/packages/utils
    app.on('browser-window-created', (_, window) => {
        optimizer.watchWindowShortcuts(window);
    });

    // IPC test
    ipcMain.on('ping', () => console.log('pong'));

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

// In this file you can include the rest of your app's specific main process
// code. You can also put them in separate files and require them here.
