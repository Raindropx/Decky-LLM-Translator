import { Router } from '@decky/ui';

export function getMainRunningApp() {
    return window.SteamUIStore?.MainRunningApp ?? Router?.MainRunningApp;
}

export function closeSteamSideMenus(): void {
    const store = window.SteamUIStore ?? Router;
    const menu = store?.GetFocusedWindowInstance?.()?.MenuStore;
    if (menu?.CloseSideMenus) {
        menu.CloseSideMenus();
    } else {
        store?.CloseSideMenus?.();
    }
}
