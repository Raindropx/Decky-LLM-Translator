// index.tsx - Main plugin entry point

import {
    definePlugin,
    routerHook,
    call
} from "@decky/api";

import {
    DialogButton,
    Focusable,
    PanelSection,
    PanelSectionRow,
    staticClasses,
    Tabs
} from "@decky/ui";

import {
    ComponentType,
    ReactElement,
    VFC,
    useState,
    useEffect,
    useRef,
    useCallback
} from "react";

import { BsTranslate } from "react-icons/bs";
import { ImageState, ImageOverlay } from "./Overlay";
import { GameTranslatorLogic } from "./Translator";
import { cleanupAllFontDOM } from "./fonts";
import { ActionType, ProgressInfo } from "./Input";
import { ActivationIndicator } from "./ActivationIndicator";
import { SettingsProvider, useSettings } from "./SettingsContext";
import { logger } from "./Logger";
import { getPluginUIFontFamily, resolvePluginLocale, t } from "./i18n";

// Import tab components
import { TabMain, TabTranslation, TabControls } from "./tabs";

// SVG Icons for tabs
const IconTranslate = () => (
    <svg style={{ display: "block" }} width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M12.87 15.07l-2.54-2.51.03-.03A17.52 17.52 0 0014.07 6H17V4h-7V2H8v2H1v2h11.17A15.4 15.4 0 018.87 12a15.4 15.4 0 01-2.44-4H4.3a17.38 17.38 0 003.08 5.22l-5.3 5.25 1.42 1.42L9 14.4l3.11 3.11.76-2.44zM18.5 10h-2L12 22h2l1.12-3h4.75L21 22h2l-4.5-12zm-2.62 7l1.62-4.33L19.12 17h-3.24z" fill="currentColor"/>
    </svg>
);

const IconLanguage = () => (
    <svg style={{ display: "block" }} width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zm6.93 6h-2.95a15.65 15.65 0 00-1.38-3.56A8.03 8.03 0 0118.92 8zM12 4.04c.83 1.2 1.48 2.53 1.91 3.96h-3.82c.43-1.43 1.08-2.76 1.91-3.96zM4.26 14C4.1 13.36 4 12.69 4 12s.1-1.36.26-2h3.38c-.08.66-.14 1.32-.14 2s.06 1.34.14 2H4.26zm.82 2h2.95c.32 1.25.78 2.45 1.38 3.56A7.987 7.987 0 015.08 16zm2.95-8H5.08a7.987 7.987 0 014.33-3.56A15.65 15.65 0 008.03 8zM12 19.96c-.83-1.2-1.48-2.53-1.91-3.96h3.82c-.43 1.43-1.08 2.76-1.91 3.96zM14.34 14H9.66c-.09-.66-.16-1.32-.16-2s.07-1.35.16-2h4.68c.09.65.16 1.32.16 2s-.07 1.34-.16 2zm.25 5.56c.6-1.11 1.06-2.31 1.38-3.56h2.95a8.03 8.03 0 01-4.33 3.56zM16.36 14c.08-.66.14-1.32.14-2s-.06-1.34-.14-2h3.38c.16.64.26 1.31.26 2s-.1 1.36-.26 2h-3.38z" fill="currentColor"/>
    </svg>
);

const IconGear = () => (
    <svg style={{ display: "block" }} width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.49.49 0 00.12-.61l-1.92-3.32a.49.49 0 00-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.484.484 0 00-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96a.49.49 0 00-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.07.62-.07.94s.02.64.07.94l-2.03 1.58a.49.49 0 00-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6A3.6 3.6 0 1115.6 12 3.611 3.611 0 0112 15.6z" fill="currentColor"/>
    </svg>
);

interface TranslatorTab {
    id: string;
    title: ReactElement;
    label: string;
    content: ReactElement;
}

// Steam accepts icons in the title even though Decky's declaration uses strings.
const SteamTabs = Tabs as unknown as ComponentType<{
    activeTab: string;
    onShowTab: (tabId: string) => void;
    tabs: TranslatorTab[];
}> | undefined;

// Main plugin component
const GameTranslator: VFC<{ logic: GameTranslatorLogic }> = ({ logic }) => {
    const { settings, initialized } = useSettings();
    const pluginLocale = resolvePluginLocale(settings.pluginLanguage);
    const pluginUIFontFamily = getPluginUIFontFamily(pluginLocale);
    const [overlayVisible, setOverlayVisible] = useState<boolean>(logic.isOverlayVisible());
    const [inputDiagnostics, setInputDiagnostics] = useState<any>(null);
    const [providerStatus, setProviderStatus] = useState<any>(null);
    const [currentTabRoute, setCurrentTabRoute] = useState<string>("main");
    const [pendingScrollTarget, setPendingScrollTarget] = useState<string | null>(null);
    const [webReachability, setWebReachability] = useState<{
        ocr?: { ok: boolean; reason: string; provider: string } | null;
        translation?: { ok: boolean; reason: string; provider: string } | null;
    } | null>(null);

    const currentTabRouteRef = useRef(currentTabRoute);
    const settingsRef = useRef(settings);
    useEffect(() => { currentTabRouteRef.current = currentTabRoute; }, [currentTabRoute]);
    useEffect(() => { settingsRef.current = settings; }, [settings]);

    const handleNavigateToTab = (tabId: string, scrollTargetId?: string) => {
        setCurrentTabRoute(tabId);
        setPendingScrollTarget(scrollTargetId ?? null);
    };

    useEffect(() => {
        // Don't poll overlay state if plugin is disabled
        if (!settings.enabled) {
            setOverlayVisible(false);
            return;
        }

        const checkOverlayState = () => {
            setOverlayVisible(logic.isOverlayVisible());
        };

        checkOverlayState();
        const intervalId = setInterval(checkOverlayState, 500);

        return () => {
            clearInterval(intervalId);
        };
    }, [logic, settings.enabled]);

    const probeReachability = useCallback(async () => {
        const s = settingsRef.current;
        if (currentTabRouteRef.current !== 'main' || !s?.enabled) return;
        const webOcr = new Set(['legacy_gemini_vision', 'googlecloud', 'ocrspace']);
        const probeOcr = webOcr.has(s.ocrProvider);
        if (!probeOcr) return;

        try {
            const reach = await call<[], any>('check_web_reachability');
            if (reach && !reach.error) {
                setWebReachability({ ocr: reach.ocr ?? null, translation: reach.translation ?? null });
            }
        } catch (error) {
            logger.error('GameTranslator', 'Failed to probe web reachability', error);
        }
    }, []);

    const fetchProviderStatus = useCallback(async () => {
        try {
            const result = await call<[], any>('get_provider_status');
            if (result) {
                setProviderStatus(result);
            }
        } catch (error) {
            logger.error('GameTranslator', 'Failed to fetch provider status', error);
        }
        await probeReachability();
    }, [probeReachability]);

    useEffect(() => {
        fetchProviderStatus();
        const intervalId = setInterval(fetchProviderStatus, 10000);

        return () => {
            clearInterval(intervalId);
        };
    }, [fetchProviderStatus]);

    useEffect(() => {
        if (currentTabRoute === 'main') fetchProviderStatus();
    }, [currentTabRoute, fetchProviderStatus]);

    useEffect(() => {
        setWebReachability(null);
    }, [settings.ocrProvider]);

    // Refresh diagnostics while debug mode is on
    useEffect(() => {
        if (!settings.debugMode) return;

        const refreshDiagnostics = () => {
            const diagnostics = logic.getInputDiagnostics();
            if (diagnostics) {
                setInputDiagnostics(diagnostics);
            }
        };

        // Initial fetch
        refreshDiagnostics();

        // Refresh at 10Hz (100ms) for responsive button feedback
        const intervalId = setInterval(refreshDiagnostics, 100);

        return () => {
            clearInterval(intervalId);
        };
    }, [settings.debugMode, logic]);

    // Show loading state if not initialized
    if (!initialized) {
        return (
            <div lang={pluginLocale} style={{ fontFamily: pluginUIFontFamily }}>
                <PanelSection>
                    <PanelSectionRow>
                        <div>{t("Loading...")}</div>
                    </PanelSectionRow>
                </PanelSection>
            </div>
        );
    }

    const tabs: TranslatorTab[] = [
        {
            id: "main",
            title: <IconTranslate />,
            label: t("Translate"),
            content: <TabMain logic={logic} overlayVisible={overlayVisible} providerStatus={providerStatus} webReachability={webReachability} onNavigateToTab={handleNavigateToTab} />,
        },
        {
            id: "translation",
            title: <IconLanguage />,
            label: t("Languages"),
            content: <TabTranslation logic={logic} scrollTarget={pendingScrollTarget} onScrolled={() => setPendingScrollTarget(null)} />,
        },
        {
            id: "controls",
            title: <IconGear />,
            label: t("Control"),
            content: <TabControls inputDiagnostics={inputDiagnostics} />,
        },
    ];

    return (
        <>
            <style>
                {`
                .decky-llm-translator-tabs > div > div:first-child::before {
                    background: #0D141C;
                    box-shadow: none;
                    backdrop-filter: none;
                }
                .decky-llm-translator-tabs [role="tabpanel"] {
                    padding-left: 0 !important;
                    padding-right: 0 !important;
                }
                ${pluginUIFontFamily ? `
                .decky-llm-translator-tabs,
                .decky-llm-translator-tabs * {
                    font-family: ${pluginUIFontFamily} !important;
                }
                ` : ''}
                `}
            </style>

            <div
                className="decky-llm-translator-tabs"
                lang={pluginLocale}
                data-plugin-locale={pluginLocale}
                style={{
                    height: "95%",
                    width: "300px",
                    position: "fixed",
                    marginTop: "-12px",
                    overflow: "hidden",
                    fontFamily: pluginUIFontFamily,
                }}
            >
                {SteamTabs ? (
                    <SteamTabs activeTab={currentTabRoute} onShowTab={setCurrentTabRoute} tabs={tabs} />
                ) : (
                    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
                        <Focusable flow-children="horizontal" style={{ display: "flex", padding: "8px", gap: "4px" }}>
                            {tabs.map((tab) => (
                                <DialogButton key={tab.id} onClick={() => handleNavigateToTab(tab.id)} style={{
                                    flex: 1,
                                    minWidth: 0,
                                    padding: "6px 4px",
                                    outline: tab.id === currentTabRoute ? "1px solid currentColor" : undefined,
                                }}>
                                    <span title={tab.label} aria-label={tab.label}>{tab.title}</span>
                                </DialogButton>
                            ))}
                        </Focusable>
                        <div role="tabpanel" style={{ flex: 1, overflowY: "auto" }}>
                            {tabs.find((tab) => tab.id === currentTabRoute)?.content}
                        </div>
                    </div>
                )}
            </div>
        </>
    );
};

// Activation Indicator component
const HoldActivationIndicator: VFC<{ logic: GameTranslatorLogic }> = ({logic}) => {
    const [progressInfo, setProgressInfo] = useState<ProgressInfo>({
        active: false,
        progress: 0,
        forDismiss: false,
        actionType: null,
    });

    useEffect(() => {
        logger.debug('HoldActivationIndicator', 'useEffect mounting, registering progress listener');
        let hideTimeout: ReturnType<typeof setTimeout> | null = null;

        const handleProgress = (info: ProgressInfo) => {
            // Clear any pending hide timeout
            if (hideTimeout) {
                clearTimeout(hideTimeout);
                hideTimeout = null;
            }

            // Delay hiding when progress reaches 100% to allow overlay to take over UI composition
            // This prevents Steam UI from flashing between progress bar and overlay
            if (info.active && info.progress >= 1.0) {
                // Keep showing at 100% briefly, then hide after overlay has initialized
                setProgressInfo({
                    active: true,
                    progress: 1.0,
                    forDismiss: info.forDismiss,
                    actionType: info.actionType,
                });
                hideTimeout = setTimeout(() => {
                    setProgressInfo({
                        active: false,
                        progress: 0,
                        forDismiss: info.forDismiss,
                        actionType: info.actionType,
                    });
                }, 600); // 600ms delay - covers screenshot capture time
            } else {
                setProgressInfo(info);
            }
        };

        logic.onProgress(handleProgress);
        return () => {
            logic.offProgress(handleProgress);
            if (hideTimeout) {
                clearTimeout(hideTimeout);
            }
        };
    }, [logic]);

    // Generate appropriate text based on action and progress
    const getActivationText = () => {
        if (!progressInfo.active) return "";

        const timeRequired = (
            progressInfo.forDismiss
                ? logic.getHoldTimeDismiss()
                : logic.getHoldTimeTranslate()
        ) / 1000;
        if (progressInfo.forDismiss) {
            return t('Hold to Dismiss ({time}s)', { time: timeRequired });
        }
        if (progressInfo.actionType === ActionType.ASK_AI) {
            return t('Hold to Ask AI ({time}s)', { time: timeRequired });
        }
        return t('Hold to Translate ({time}s)', { time: timeRequired });
    };

    // Only show the indicator if the plugin is enabled
    if (!logic.isEnabled()) {
        return null;
    }

    return (
        <ActivationIndicator
            visible={progressInfo.active}
            progress={progressInfo.progress}
            text={getActivationText()}
            forDismiss={progressInfo.forDismiss}
        />
    );
};

// Main App wrapped with Settings provider
const TranslatorApp: VFC<{ logic: GameTranslatorLogic }> = ({ logic }) => {
    return (
        <SettingsProvider logic={logic}>
            <GameTranslator logic={logic}/>
        </SettingsProvider>
    );
};

// Export the plugin
export default definePlugin(() => {
    // Create image state to manage the overlay
    const imageState = new ImageState();

    // Create logic instance
    const logic = new GameTranslatorLogic(imageState);

    // Add image overlay as a global component
    routerHook.addGlobalComponent("DeckyLLMTranslatorImageOverlay", () => (
        <ImageOverlay state={imageState} onDismiss={logic.dismiss}/>
    ));

    // Add activation indicator as a global component
    routerHook.addGlobalComponent("DeckyLLMTranslatorHoldActivationIndicator", () => (
        <HoldActivationIndicator logic={logic}/>
    ));

    return {
        name: "DeckyLLMTranslator",
        title: <div className={staticClasses?.Title}>Decky LLM Translator</div>,
        content: <TranslatorApp logic={logic}/>,
        icon: <BsTranslate/>,
        onDismount() {
            // Clean up resources
            logic.cleanup();
            cleanupAllFontDOM();
            routerHook.removeGlobalComponent("DeckyLLMTranslatorImageOverlay");
            routerHook.removeGlobalComponent("DeckyLLMTranslatorHoldActivationIndicator");
        },
        alwaysRender: true
    };
});
