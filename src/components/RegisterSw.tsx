"use client";

import { useEffect } from "react";

export function RegisterSw() {
    useEffect(() => {
        if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

        const notifyReady = () => {
            window.dispatchEvent(new CustomEvent("olhar-livre:offline-ready"));
        };

        const onMessage = (event: MessageEvent) => {
            if (event.data?.type === "OLHAR_LIVRE_OFFLINE_READY") {
                notifyReady();
            }
        };

        navigator.serviceWorker.addEventListener("message", onMessage);

        navigator.serviceWorker
            .register("/sw.js", { scope: "/", updateViaCache: "none" })
            .then((reg) => {
                if (reg.active) {
                    notifyReady();
                }
            })
            .catch(() => {
                // Registro opcional: o app continua funcional mesmo se o SW falhar em ambiente restrito
            });

        return () => {
            navigator.serviceWorker.removeEventListener("message", onMessage);
        };
    }, []);

    return null;
}
