import { findModuleExport, findVar } from '@decky/ui';

export enum UIComposition {
    Notification = 1,
    Overlay = 2,
}

function isCompositionHook(candidate: unknown): candidate is (level: UIComposition) => void {
    if (typeof candidate !== 'function') return false;

    const source = Function.prototype.toString.call(candidate);
    return source.includes('AddMinimumCompositionStateRequest')
        && source.includes('ChangeMinimumCompositionStateRequest')
        && source.includes('RemoveMinimumCompositionStateRequest')
        && !source.includes('m_mapCompositionStateRequests');
}

// Decky 4 can find private variables in Steam's ES modules. Decky 3 exposes
// only the module export lookup. A missing hook must not break the overlay.
const useSteamComposition: (level: UIComposition) => void =
    findVar?.(isCompositionHook) ?? findModuleExport?.(isCompositionHook) ?? (() => {});

// Mount only while visible so Steam releases the request when the overlay closes.
export function CompositionRequest({ level }: { level: UIComposition }) {
    useSteamComposition(level);
    return null;
}
