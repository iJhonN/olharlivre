"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CalibrationWizard } from "@/components/CalibrationWizard";
import {
  KeyboardScanner,
  type KeyboardScannerHandle,
} from "@/components/KeyboardScanner";
import {
  pararAlarmeAjuda,
  tocarAlarmeAjuda,
  tocarAvisoSonoro,
} from "@/core/speech/alarm";
import { falar, pararFala } from "@/core/speech/tts";
import { useEyeCamera } from "@/core/vision/useEyeCamera";
import type { CalibrationSamples, GazeZone } from "@/core/vision/eyeTracker";
import {
  DEFAULT_PROFILE,
  applyImportedProfile,
  decodeProfileFromHashAsync,
  ensurePageActionCount,
  loadProfile,
  saveProfile,
  ttsOptionsFromProfile,
  type ActionItem,
  type ButtonSizePref,
  type FontSizePref,
  type UserProfile,
  type ValidatedProfileImport,
} from "@/core/storage/profile";

const ZONE_LABELS: Record<GazeZone, string> = {
  left: "Esquerda",
  right: "Direita",
  up: "Cima",
  down: "Baixo",
  center: "Centro",
  none: "Sem rosto",
};

const ZONE_ORDER: Array<"left" | "center" | "right"> = ["left", "center", "right"];

const BUTTON_SIZE_CLASSES: Record<ButtonSizePref, string> = {
  normal: "gap-4 md:gap-5 p-2 md:p-4",
  large: "gap-3 md:gap-4 p-0",
  xlarge: "gap-1.5 md:gap-2 p-0",
};

const FONT_SIZE_CLASSES: Record<FontSizePref, string> = {
  normal: "text-2xl sm:text-4xl md:text-5xl",
  large: "text-4xl sm:text-5xl md:text-6xl",
  xlarge: "text-5xl sm:text-6xl md:text-7xl",
};

export default function HomePage() {
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [pageIdx, setPageIdx] = useState(0);
  const [pausado, setPausado] = useState(false);
  const [modoTeclado, setModoTeclado] = useState(false);
  const [modoCalibracao, setModoCalibracao] = useState(false);
  const [modoCategorias, setModoCategorias] = useState(false);
  const [categoriaOffset, setCategoriaOffset] = useState(0);
  const [alarmeAtivo, setAlarmeAtivo] = useState(false);
  const [alvoAtivo, setAlvoAtivo] = useState<string | null>(null);
  const [progresso, setProgresso] = useState(0);
  const [aviso, setAviso] = useState<string | null>(null);
  const [avisoFallback, setAvisoFallback] = useState<string | null>(null);
  const [rostoPerdidoAlerta, setRostoPerdidoAlerta] = useState(false);
  const [offlinePronto, setOfflinePronto] = useState(false);
  const [profileHydrated, setProfileHydrated] = useState(false);

  // Estado de confirmação para importação de perfil por link/QR (#p=...)
  const [importPendente, setImportPendente] = useState<ValidatedProfileImport | null>(null);
  const [permitirVozExternaImport, setPermitirVozExternaImport] = useState(false);

  const timerRef = useRef<number | null>(null);
  const origemDwellRef = useRef<"pointer" | "gaze" | null>(null);
  const activeTargetIdRef = useRef<string | null>(null);
  const lockedTargetIdRef = useRef<string | null>(null);
  const keyboardRef = useRef<KeyboardScannerHandle | null>(null);
  const lastFaceLostBeepRef = useRef<number>(0);
  const lastSpokenErrorRef = useRef<string | null>(null);
  const alarmeAtivoRef = useRef(false);
  const autoStartTriedRef = useRef(false);

  useEffect(() => {
    alarmeAtivoRef.current = alarmeAtivo;
  }, [alarmeAtivo]);

  const ttsOptions = useMemo(
    () =>
      ttsOptionsFromProfile(profile, (reason) => {
        setAvisoFallback(reason);
      }),
    [profile]
  );

  const falarComPerfil = useCallback(
    (texto: string) => {
      void falar(texto, ttsOptions);
    },
    [ttsOptions]
  );

  // Carrega perfil local, lê ?calibrar=1 ou #p=... (pedindo confirmação!) e re-sincroniza ao voltar do /cuidador
  useEffect(() => {
    const syncProfile = async () => {
      const hash = window.location.hash;
      if (hash.startsWith("#p=")) {
        const decoded = await decodeProfileFromHashAsync(hash.slice(3));
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
        if (decoded) {
          setPermitirVozExternaImport(false);
          setImportPendente(decoded);
          setProfileHydrated(true);
          return;
        }
        setAviso("O link de configuração é inválido ou está corrompido.");
      }

      const params = new URLSearchParams(window.location.search);
      if (params.get("calibrar") === "1") {
        setModoCalibracao(true);
        window.history.replaceState(null, "", window.location.pathname);
      }

      setProfile(loadProfile());
      setProfileHydrated(true);
    };

    const initTimer = window.setTimeout(() => void syncProfile(), 0);
    const onSync = () => void syncProfile();
    window.addEventListener("focus", onSync);
    window.addEventListener("storage", onSync);
    window.addEventListener("hashchange", onSync);
    return () => {
      window.clearTimeout(initTimer);
      window.removeEventListener("focus", onSync);
      window.removeEventListener("storage", onSync);
      window.removeEventListener("hashchange", onSync);
    };
  }, []);

  // Limpa aviso do cabeçalho automaticamente após 4,5 s
  useEffect(() => {
    if (!aviso) return;
    const id = window.setTimeout(() => setAviso(null), 4500);
    return () => window.clearTimeout(id);
  }, [aviso]);

  // Monitora prontidão do Service Worker para uso offline
  useEffect(() => {
    const checkSw = () => {
      if (typeof navigator !== "undefined" && "serviceWorker" in navigator && navigator.serviceWorker.controller) {
        setOfflinePronto(true);
      }
    };
    const id = window.setTimeout(checkSw, 0);
    const onReady = () => setOfflinePronto(true);
    window.addEventListener("olhar-livre:offline-ready", onReady);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener("olhar-livre:offline-ready", onReady);
    };
  }, []);

  const safePageIdx = pageIdx < profile.paginas.length ? pageIdx : 0;
  const paginaAtual = profile.paginas[safePageIdx] ?? profile.paginas[0];
  const acoesVisiveis = useMemo(() => {
    const targetCount: 3 | 6 = profile.gridLayout === "2x3" ? 6 : 3;
    return ensurePageActionCount(paginaAtual.acoes, targetCount);
  }, [paginaAtual.acoes, profile.gridLayout]);

  const limparTimer = useCallback(() => {
    if (timerRef.current !== null) {
      cancelAnimationFrame(timerRef.current);
      timerRef.current = null;
    }
    origemDwellRef.current = null;
    activeTargetIdRef.current = null;
  }, []);

  useEffect(
    () => () => {
      limparTimer();
      pararAlarmeAjuda();
    },
    [limparTimer]
  );

  const silenciarAlarme = useCallback(() => {
    pararAlarmeAjuda();
    pararFala();
    setAlarmeAtivo(false);
    setAviso("Alarme silenciado");
  }, []);

  const trocarPagina = useCallback(() => {
    const next = (safePageIdx + 1) % profile.paginas.length;
    const titulo = profile.paginas[next]?.titulo ?? `Página ${next + 1}`;
    setPageIdx(next);
    setAviso(`Página: ${titulo}`);
    falarComPerfil(`Página ${titulo}`);
    limparTimer();
    lockedTargetIdRef.current = null;
    setAlvoAtivo(null);
    setProgresso(0);
  }, [falarComPerfil, limparTimer, profile.paginas, safePageIdx]);

  const executarAcao = useCallback(
    (acao: ActionItem) => {
      if (pausado) return;

      const tipo = acao.tipo ?? (acao.id === "ajuda" ? "alarme" : "fala");

      if (tipo === "alarme") {
        setAlarmeAtivo(true);
        setAviso("ALERTA DE AJUDA ATIVO — chamando cuidador");
        tocarAlarmeAjuda(() => setAlarmeAtivo(false));
        falarComPerfil(acao.fala || "Preciso de ajuda");
        return;
      }

      if (tipo === "teclado") {
        limparTimer();
        lockedTargetIdRef.current = null;
        setAlvoAtivo(null);
        setProgresso(0);
        setModoCategorias(false);
        setModoTeclado(true);
        falarComPerfil(acao.fala || "Abrindo teclado");
        return;
      }

      if (tipo === "proxima_pagina") {
        trocarPagina();
        return;
      }

      if (tipo === "categorias") {
        limparTimer();
        lockedTargetIdRef.current = null;
        setAlvoAtivo(null);
        setProgresso(0);
        setCategoriaOffset(0);
        setModoCategorias(true);
        falarComPerfil("Escolher página ou teclado");
        return;
      }

      tocarAvisoSonoro("confirm");
      falarComPerfil(acao.fala);
    },
    [falarComPerfil, limparTimer, pausado, trocarPagina]
  );

  const iniciarDwell = useCallback(
    (targetId: string, onTrigger: () => void, origem: "pointer" | "gaze") => {
      if (modoTeclado || modoCalibracao || pausado || importPendente) return;

      // Proteção contra toque de Midas: exige sair do alvo antes de repetir
      if (lockedTargetIdRef.current === targetId) {
        return;
      }
      if (lockedTargetIdRef.current && lockedTargetIdRef.current !== targetId) {
        lockedTargetIdRef.current = null;
      }

      if (
        origemDwellRef.current === origem &&
        timerRef.current !== null &&
        activeTargetIdRef.current === targetId
      ) {
        return;
      }

      limparTimer();
      origemDwellRef.current = origem;
      activeTargetIdRef.current = targetId;
      const inicio = performance.now();
      const dwellMs = Math.max(profile.dwellMs || 1300, 600);

      const tick = (agora: number) => {
        const p = Math.min((agora - inicio) / dwellMs, 1);
        setAlvoAtivo(targetId);
        setProgresso(p);

        if (p >= 1) {
          lockedTargetIdRef.current = targetId;
          limparTimer();
          setAlvoAtivo(null);
          setProgresso(0);
          onTrigger();
          return;
        }

        timerRef.current = requestAnimationFrame(tick);
      };

      timerRef.current = requestAnimationFrame(tick);
    },
    [importPendente, limparTimer, modoCalibracao, modoTeclado, pausado, profile.dwellMs]
  );

  const cancelarDwell = useCallback(
    (origem?: "pointer" | "gaze") => {
      if (origem && origemDwellRef.current && origemDwellRef.current !== origem) {
        return;
      }
      lockedTargetIdRef.current = null;
      limparTimer();
      setAlvoAtivo(null);
      setProgresso(0);
    },
    [limparTimer]
  );

  const alternarPausa = useCallback(() => {
    setPausado((prev) => {
      const next = !prev;
      tocarAvisoSonoro("pause");
      setAviso(
        next
          ? "Rastreamento pausado (feche os olhos por 2s para retomar)"
          : "Rastreamento retomado"
      );
      falarComPerfil(
        next
          ? "Rastreamento pausado. Mantenha os olhos fechados por dois segundos para retomar."
          : "Rastreamento retomado."
      );
      return next;
    });
    limparTimer();
    lockedTargetIdRef.current = null;
    setAlvoAtivo(null);
    setProgresso(0);
  }, [falarComPerfil, limparTimer]);

  const onLongBlink = useCallback(() => {
    if (alarmeAtivoRef.current) {
      silenciarAlarme();
      return;
    }
    if (pausado || modoCalibracao || importPendente) return;

    if (modoTeclado) {
      keyboardRef.current?.handleLongBlink();
      return;
    }

    if (modoCategorias) {
      setModoCategorias(false);
      return;
    }

    if (profile.blinkSwitchesPage && profile.paginas.length >= 2) {
      trocarPagina();
    }
  }, [
    importPendente,
    modoCalibracao,
    modoCategorias,
    modoTeclado,
    pausado,
    profile.blinkSwitchesPage,
    profile.paginas.length,
    silenciarAlarme,
    trocarPagina,
  ]);

  // Piscada muito longa (~2.2s) pausa e retoma MESMO QUANDO PAUSADO!
  const onPauseBlink = useCallback(() => {
    if (modoCalibracao || importPendente) return;
    if (alarmeAtivoRef.current) {
      silenciarAlarme();
      return;
    }
    alternarPausa();
  }, [alternarPausa, importPendente, modoCalibracao, silenciarAlarme]);

  // Desestrutura o retorno de useEyeCamera para não ler videoRef durante a renderização
  const {
    videoRef,
    enabled: cameraEnabled,
    loading: cameraLoading,
    error: cameraError,
    clearError: clearCameraError,
    status: cameraStatus,
    start: startCamera,
    stop: stopCamera,
    setInvertY: setCameraInvertY,
    calibrateCenter,
    recordCalibrationPoint,
    resetCalibration,
  } = useEyeCamera({
    longBlinkMs: profile.longBlinkMs,
    calibration: profile.calibration,
    invertY: profile.invertY,
    onLongBlink,
    onPauseBlink,
  });

  // Liga a câmera automaticamente se a permissão já foi concedida anteriormente
  useEffect(() => {
    if (!profileHydrated || !profile.autoStartCamera || cameraEnabled || cameraLoading) {
      return;
    }
    if (autoStartTriedRef.current) return;
    autoStartTriedRef.current = true;

    if (typeof navigator === "undefined" || !navigator.permissions?.query) return;
    navigator.permissions
      .query({ name: "camera" as PermissionName })
      .then((perm) => {
        if (perm.state === "granted") {
          void startCamera();
        }
      })
      .catch(() => {
        // Alguns navegadores não suportam permissions.query("camera")
      });
  }, [cameraEnabled, cameraLoading, profile.autoStartCamera, profileHydrated, startCamera]);

  // Fala o erro de câmera quando ocorre
  useEffect(() => {
    if (cameraError && cameraError !== lastSpokenErrorRef.current) {
      lastSpokenErrorRef.current = cameraError;
      falarComPerfil(cameraError);
    } else if (!cameraError) {
      lastSpokenErrorRef.current = null;
    }
  }, [cameraError, falarComPerfil]);

  // Alerta visual e sonoro (com debounce) quando o rosto sai do enquadramento
  useEffect(() => {
    if (!cameraEnabled || cameraStatus.faceDetected || modoCalibracao) {
      const clearId = window.setTimeout(() => setRostoPerdidoAlerta(false), 0);
      return () => window.clearTimeout(clearId);
    }

    const timer = window.setTimeout(() => {
      setRostoPerdidoAlerta(true);
      const now = Date.now();
      if (now - lastFaceLostBeepRef.current > 12000) {
        lastFaceLostBeepRef.current = now;
        tocarAvisoSonoro("warning");
        falarComPerfil("Rosto fora do enquadramento da câmera.");
      }
    }, 1800);

    return () => window.clearTimeout(timer);
  }, [cameraEnabled, cameraStatus.faceDetected, falarComPerfil, modoCalibracao]);

  // Cartões do menu de categorias acessível só pelo olhar
  const categoriaCards = useMemo(() => {
    const items: Array<{ id: string; label: string; subtitle: string; cor: string; run: () => void }> =
      profile.paginas.map((pag, idx) => ({
        id: `cat-page-${pag.id}`,
        label: pag.titulo.toUpperCase(),
        subtitle: `Página ${idx + 1}`,
        cor: idx === safePageIdx ? "bg-emerald-600 text-white" : "bg-sky-700 text-white",
        run: () => {
          setPageIdx(idx);
          setModoCategorias(false);
          setAviso(`Página: ${pag.titulo}`);
          falarComPerfil(`Página ${pag.titulo}`);
        },
      }));

    items.push({
      id: "cat-keyboard",
      label: "TECLADO",
      subtitle: "Escrever livremente",
      cor: "bg-amber-500 text-slate-950",
      run: () => {
        setModoCategorias(false);
        setModoTeclado(true);
        falarComPerfil("Abrindo teclado");
      },
    });

    const pageSlice = items.slice(categoriaOffset, categoriaOffset + 2);
    const hasMore = items.length > 2;
    const thirdCard = hasMore
      ? {
          id: "cat-more",
          label: "MAIS",
          subtitle: "Outras páginas ou fechar",
          cor: "bg-slate-700 text-white",
          run: () => {
            const nextOffset = categoriaOffset + 2;
            if (nextOffset >= items.length) {
              setModoCategorias(false);
              setCategoriaOffset(0);
            } else {
              setCategoriaOffset(nextOffset);
            }
          },
        }
      : {
          id: "cat-close",
          label: "VOLTAR",
          subtitle: "Fechar menu",
          cor: "bg-slate-700 text-white",
          run: () => setModoCategorias(false),
        };

    while (pageSlice.length < 2) {
      pageSlice.push({
        id: `cat-back-${pageSlice.length}`,
        label: "VOLTAR",
        subtitle: "Fechar menu",
        cor: "bg-slate-800 text-white",
        run: () => setModoCategorias(false),
      });
    }

    return [pageSlice[0], pageSlice[1], thirdCard] as const;
  }, [categoriaOffset, falarComPerfil, profile.paginas, safePageIdx]);

  const eyesClosed =
    cameraEnabled &&
    cameraStatus.faceDetected &&
    (cameraStatus.eyesClosed || cameraStatus.closedDurationMs > 0);

  // Determina qual ação está sob o olhar (suporta 1x3 e 2x3, e ignora com olhos fechados!)
  const acaoPorOlhar = useMemo(() => {
    if (
      modoTeclado ||
      modoCalibracao ||
      modoCategorias ||
      pausado ||
      importPendente ||
      !cameraEnabled ||
      !cameraStatus.faceDetected ||
      eyesClosed
    ) {
      return null;
    }

    const colIdx = ZONE_ORDER.indexOf(
      cameraStatus.horizontalZone as "left" | "center" | "right"
    );
    if (colIdx === -1) return null;

    if (profile.gridLayout === "2x3") {
      const rowIdx = cameraStatus.mappedY < 0.5 ? 0 : 1;
      return acoesVisiveis[rowIdx * 3 + colIdx] ?? null;
    }

    return acoesVisiveis[colIdx] ?? null;
  }, [
    acoesVisiveis,
    cameraEnabled,
    cameraStatus.faceDetected,
    cameraStatus.horizontalZone,
    cameraStatus.mappedY,
    eyesClosed,
    importPendente,
    modoCalibracao,
    modoCategorias,
    modoTeclado,
    pausado,
    profile.gridLayout,
  ]);

  const categoriaPorOlhar = useMemo(() => {
    if (
      !modoCategorias ||
      modoTeclado ||
      modoCalibracao ||
      pausado ||
      !cameraEnabled ||
      !cameraStatus.faceDetected ||
      eyesClosed
    ) {
      return null;
    }
    const idx = ZONE_ORDER.indexOf(
      cameraStatus.horizontalZone as "left" | "center" | "right"
    );
    if (idx === -1) return null;
    return categoriaCards[idx] ?? null;
  }, [
    cameraEnabled,
    cameraStatus.faceDetected,
    cameraStatus.horizontalZone,
    categoriaCards,
    eyesClosed,
    modoCalibracao,
    modoCategorias,
    modoTeclado,
    pausado,
  ]);

  // Dispara dwell por olhar na tela principal ou no menu de categorias
  useEffect(() => {
    if (modoCategorias) {
      if (!categoriaPorOlhar) {
        if (origemDwellRef.current === "gaze" || eyesClosed) {
          lockedTargetIdRef.current = null;
          limparTimer();
        }
        return;
      }
      iniciarDwell(categoriaPorOlhar.id, categoriaPorOlhar.run, "gaze");
      return;
    }

    if (!acaoPorOlhar) {
      if (origemDwellRef.current === "gaze" || !cameraStatus.faceDetected || pausado || eyesClosed) {
        lockedTargetIdRef.current = null;
        limparTimer();
      }
      return;
    }

    iniciarDwell(acaoPorOlhar.id, () => executarAcao(acaoPorOlhar), "gaze");
  }, [
    acaoPorOlhar,
    cameraStatus.faceDetected,
    categoriaPorOlhar,
    executarAcao,
    eyesClosed,
    iniciarDwell,
    limparTimer,
    modoCategorias,
    pausado,
  ]);

  const salvarCalibracaoNoPerfil = useCallback((samples: CalibrationSamples) => {
    setProfile((prev) => {
      const next = { ...prev, calibration: samples };
      saveProfile(next);
      return next;
    });
    setAviso("Calibração salva neste aparelho");
  }, []);

  const alternarInverterY = useCallback(
    (invert: boolean) => {
      setCameraInvertY(invert);
      setProfile((prev) => {
        const next = { ...prev, invertY: invert };
        saveProfile(next);
        return next;
      });
    },
    [setCameraInvertY]
  );

  const confirmarImportacao = () => {
    if (!importPendente) return;
    const merged = applyImportedProfile(
      profile,
      importPendente.profile,
      permitirVozExternaImport
    );
    saveProfile(merged);
    setProfile(merged);
    setPageIdx(0);
    setImportPendente(null);
    setAviso("Configuração importada com sucesso");
    void falar("Configuração atualizada", ttsOptionsFromProfile(merged));
  };

  const gazePoint = cameraStatus.gazePoint;
  const rastreioAtivo =
    !modoTeclado &&
    !modoCalibracao &&
    cameraEnabled &&
    cameraStatus.faceDetected &&
    gazePoint !== null;

  const pauseBlinkMs = Math.max(profile.longBlinkMs * 3, 2200);
  const eyeClosePct =
    cameraEnabled && cameraStatus.closedDurationMs >= 250
      ? Math.min(Math.round((cameraStatus.closedDurationMs / pauseBlinkMs) * 100), 100)
      : 0;

  const calibratedPointsCount = Object.keys(profile.calibration ?? {}).length;
  const qualityWarning =
    cameraEnabled && cameraStatus.faceDetected ? cameraStatus.qualityWarning : null;

  return (
    <main className="relative h-dvh w-screen bg-slate-950 text-slate-100 p-3 md:p-4 flex flex-col gap-3 overflow-hidden select-none">
      <video ref={videoRef} muted playsInline className="sr-only" />

      {/* Indicador flutuante do olhar */}
      {rastreioAtivo && gazePoint && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed z-40 -translate-x-1/2 -translate-y-1/2 transition-[left,top] duration-75 ease-out"
          style={{
            left: `${gazePoint.x}px`,
            top: profile.gridLayout === "2x3" ? `${gazePoint.y}px` : "50%",
          }}
        >
          <div className="relative flex h-11 w-11 items-center justify-center rounded-full border-2 border-cyan-300 bg-cyan-400/15 shadow-[0_0_20px_rgba(34,211,238,0.5)]">
            <div className="h-2.5 w-2.5 rounded-full bg-cyan-200" />
            <span className="absolute -bottom-6 whitespace-nowrap rounded bg-slate-950/90 px-1.5 py-0.5 text-[11px] font-semibold text-cyan-200 border border-cyan-500/40">
              {ZONE_LABELS[cameraStatus.zone]}
            </span>
          </div>
        </div>
      )}

      {/* Cabeçalho */}
      <header className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-base md:text-lg font-bold tracking-tight text-slate-100">
            Olhar Livre
          </h1>
          <span className="rounded-lg bg-slate-900 border border-slate-800 px-2.5 py-1 text-xs font-semibold text-amber-300">
            {paginaAtual.titulo} ({safePageIdx + 1}/{profile.paginas.length})
          </span>
          <span className="rounded-lg bg-slate-900 border border-slate-800 px-2.5 py-1 text-xs font-mono text-cyan-300">
            {cameraEnabled
              ? cameraStatus.faceDetected
                ? `${ZONE_LABELS[cameraStatus.zone]} · X:${cameraStatus.mappedX.toFixed(2)}`
                : "Sem rosto"
              : "Câmera off"}
          </span>
          <span className="rounded-lg bg-slate-900 border border-slate-800 px-2.5 py-1 text-xs text-slate-300">
            Voz: {profile.ttsProvider}
          </span>
          {calibratedPointsCount > 0 && (
            <span className="rounded-lg bg-slate-900 border border-emerald-800/60 px-2.5 py-1 text-xs text-emerald-300">
              Calibrado ({calibratedPointsCount} pts)
            </span>
          )}
          {offlinePronto && (
            <span className="rounded-lg bg-slate-900 border border-cyan-800/60 px-2.5 py-1 text-xs text-cyan-300">
              Offline pronto
            </span>
          )}
          {aviso && (
            <span
              role="status"
              className="rounded-lg bg-emerald-950 border border-emerald-700/50 px-2.5 py-1 text-xs text-emerald-200"
            >
              {aviso}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => (cameraEnabled ? stopCamera() : void startCamera())}
            disabled={cameraLoading}
            className="rounded-xl bg-indigo-600 px-3.5 py-2 text-sm font-semibold hover:bg-indigo-500 disabled:opacity-50"
          >
            {cameraLoading
              ? "Carregando..."
              : cameraEnabled
                ? "Desligar câmera"
                : "Ativar câmera"}
          </button>

          <button
            type="button"
            onClick={() => {
              const updated = calibrateCenter();
              salvarCalibracaoNoPerfil(updated);
              falarComPerfil("Centro calibrado");
            }}
            disabled={!cameraEnabled || !cameraStatus.faceDetected}
            className="rounded-xl bg-slate-800 px-3.5 py-2 text-sm font-semibold hover:bg-slate-700 disabled:opacity-40"
          >
            Centrar
          </button>

          <button
            type="button"
            onClick={() => {
              limparTimer();
              setAlvoAtivo(null);
              setProgresso(0);
              setModoCalibracao(true);
            }}
            className="rounded-xl bg-slate-800 px-3.5 py-2 text-sm font-semibold hover:bg-slate-700"
          >
            Calibrar
          </button>

          {profile.paginas.length > 1 && (
            <button
              type="button"
              onClick={trocarPagina}
              className="rounded-xl bg-slate-800 px-3.5 py-2 text-sm font-semibold hover:bg-slate-700"
            >
              Próxima página
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              limparTimer();
              setAlvoAtivo(null);
              setProgresso(0);
              setCategoriaOffset(0);
              setModoCategorias((v) => !v);
            }}
            className="rounded-xl bg-slate-800 px-3.5 py-2 text-sm font-semibold hover:bg-slate-700"
          >
            Categorias
          </button>

          <button
            type="button"
            onClick={() => {
              limparTimer();
              setAlvoAtivo(null);
              setProgresso(0);
              setModoCategorias(false);
              setModoTeclado(true);
            }}
            className="rounded-xl bg-amber-500 text-slate-950 px-3.5 py-2 text-sm font-bold hover:bg-amber-400"
          >
            Teclado
          </button>

          <button
            type="button"
            onClick={alternarPausa}
            className={`rounded-xl px-3.5 py-2 text-sm font-semibold ${
              pausado
                ? "bg-emerald-600 hover:bg-emerald-500 text-white"
                : "bg-slate-800 hover:bg-slate-700"
            }`}
          >
            {pausado ? "Retomar" : "Pausar"}
          </button>

          <button
            type="button"
            onClick={alarmeAtivo ? silenciarAlarme : pararFala}
            className="rounded-xl bg-slate-800 px-3.5 py-2 text-sm font-semibold hover:bg-slate-700"
          >
            {alarmeAtivo ? "Silenciar alarme" : "Parar voz"}
          </button>

          <Link
            href="/cuidador"
            className="rounded-xl bg-cyan-700 px-3.5 py-2 text-sm font-semibold hover:bg-cyan-600"
          >
            Cuidador / QR
          </Link>
        </div>
      </header>

      {/* Banner de Alarme de Ajuda */}
      {alarmeAtivo && (
        <div
          role="alert"
          className="shrink-0 rounded-2xl border-2 border-amber-300 bg-rose-700 px-4 py-3 flex flex-wrap items-center justify-between gap-3 animate-pulse"
        >
          <div className="text-base md:text-lg font-black text-white">
            ALERTA DE AJUDA ATIVO — Chamando cuidador! (Pisque longo ou clique para silenciar)
          </div>
          <button
            type="button"
            onClick={silenciarAlarme}
            className="rounded-xl bg-white text-rose-900 px-4 py-2 text-sm font-black hover:bg-slate-100"
          >
            Silenciar alarme
          </button>
        </div>
      )}

      {/* Banner de erro de câmera */}
      {cameraError && (
        <div
          role="alert"
          className="shrink-0 rounded-2xl border border-rose-500/70 bg-rose-950/90 px-4 py-3 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="text-sm text-rose-100">
            <strong className="font-bold">Erro na câmera:</strong> {cameraError}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void startCamera()}
              className="rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500"
            >
              Tentar novamente
            </button>
            <button
              type="button"
              onClick={clearCameraError}
              className="rounded-xl bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
            >
              Fechar
            </button>
          </div>
        </div>
      )}

      {/* Banner de fallback de voz */}
      {avisoFallback && (
        <div
          role="status"
          className="shrink-0 rounded-xl border border-amber-600/60 bg-amber-950/80 px-4 py-2 flex items-center justify-between gap-3 text-xs md:text-sm text-amber-100"
        >
          <span>{avisoFallback}</span>
          <button
            type="button"
            onClick={() => setAvisoFallback(null)}
            className="rounded-lg bg-amber-900/80 px-2.5 py-1 text-xs font-semibold hover:bg-amber-800"
          >
            Entendi
          </button>
        </div>
      )}

      {/* Banner de pausa */}
      {pausado && (
        <div
          role="status"
          className="shrink-0 rounded-2xl border border-cyan-500/60 bg-cyan-950/80 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-sm text-cyan-100"
        >
          <span>
            <strong>Rastreamento pausado.</strong> Mantenha os olhos fechados por 2 segundos (ou
            clique em Retomar) para voltar a selecionar.
          </span>
          <button
            type="button"
            onClick={alternarPausa}
            className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500"
          >
            Retomar agora
          </button>
        </div>
      )}

      {/* Banner de rosto perdido ou qualidade de rastreamento */}
      {!pausado && rostoPerdidoAlerta && (
        <div
          role="alert"
          className="shrink-0 rounded-xl border border-amber-500/70 bg-amber-950/90 px-4 py-2.5 text-sm font-semibold text-amber-100"
        >
          Rosto fora do enquadramento — ajuste a posição da câmera ou aproxime o rosto. A seleção
          foi pausada automaticamente para evitar toques acidentais.
        </div>
      )}

      {!pausado && !rostoPerdidoAlerta && qualityWarning && (
        <div
          role="status"
          className="shrink-0 rounded-xl border border-amber-700/60 bg-amber-950/70 px-4 py-2 text-xs md:text-sm text-amber-200"
        >
          {qualityWarning.message}
        </div>
      )}

      {/* Barra de progresso quando olhos estão fechados (piscada longa / pausa) */}
      {eyeClosePct > 0 && (
        <div className="shrink-0 rounded-xl bg-slate-900 border border-cyan-700/60 px-3 py-1.5">
          <div className="flex justify-between text-xs text-cyan-200 mb-1">
            <span>
              {cameraStatus.closedDurationMs >= profile.longBlinkMs
                ? "Solte para piscada longa · Continue fechado para pausar/retomar"
                : "Olhos fechados..."}
            </span>
            <span>{eyeClosePct}%</span>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-cyan-400 transition-none"
              style={{ width: `${eyeClosePct}%` }}
            />
          </div>
        </div>
      )}

      {/* Grade principal de ações (1x3 ou 2x3) */}
      <section
        aria-label="Botões de comunicação"
        className={`grid flex-1 min-h-0 grid-cols-3 ${
          profile.gridLayout === "2x3" ? "grid-rows-2" : "grid-rows-1"
        } ${BUTTON_SIZE_CLASSES[profile.buttonSize]}`}
      >
        {acoesVisiveis.map((acao) => {
          const ativo = alvoAtivo === acao.id && !pausado && !modoCategorias;
          const mirado = acaoPorOlhar?.id === acao.id;

          return (
            <button
              key={acao.id}
              type="button"
              onPointerEnter={() =>
                iniciarDwell(acao.id, () => executarAcao(acao), "pointer")
              }
              onPointerLeave={() => cancelarDwell("pointer")}
              onClick={() => executarAcao(acao)}
              className={`relative overflow-hidden rounded-3xl flex flex-col items-center justify-center p-4 text-center font-black tracking-wide transition-transform ${
                FONT_SIZE_CLASSES[profile.fontSize]
              } ${acao.cor} ${pausado ? "opacity-35" : ""} ${
                mirado ? "ring-4 ring-cyan-300" : ""
              }`}
            >
              <span className="relative z-10 break-words">{acao.label}</span>
              {acao.tipo === "alarme" && (
                <span className="relative z-10 mt-2 text-xs sm:text-sm font-bold uppercase tracking-wider opacity-85">
                  Alarme sonoro
                </span>
              )}
              {ativo && (
                <div
                  className="absolute bottom-0 left-0 h-4 bg-white/85 transition-none"
                  style={{ width: `${Math.round(progresso * 100)}%` }}
                />
              )}
            </button>
          );
        })}
      </section>

      {/* Menu de categorias acessível pelo olhar */}
      {modoCategorias && (
        <section
          role="dialog"
          aria-modal="true"
          aria-label="Escolher categoria pelo olhar"
          className="fixed inset-0 z-40 bg-slate-950/95 p-3 md:p-4 flex flex-col gap-3"
        >
          <header className="flex items-center justify-between gap-2 rounded-2xl bg-slate-900 border border-slate-800 px-4 py-3">
            <div>
              <h2 className="text-lg font-bold text-cyan-300">
                Escolher categoria ou teclado
              </h2>
              <p className="text-xs text-slate-300">
                Olhe para uma das 3 opções abaixo. Uma piscada longa fecha este menu.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setModoCategorias(false)}
              className="rounded-xl bg-slate-800 px-3.5 py-2 text-sm font-semibold hover:bg-slate-700"
            >
              Fechar
            </button>
          </header>

          <div className="grid flex-1 min-h-0 grid-cols-3 gap-3 md:gap-4">
            {categoriaCards.map((card) => {
              const ativo = alvoAtivo === card.id && !pausado;
              const mirado = categoriaPorOlhar?.id === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  onPointerEnter={() => iniciarDwell(card.id, card.run, "pointer")}
                  onPointerLeave={() => cancelarDwell("pointer")}
                  onClick={card.run}
                  className={`relative overflow-hidden rounded-3xl flex flex-col items-center justify-center p-4 text-center font-black ${
                    card.cor
                  } ${mirado ? "ring-4 ring-cyan-300" : ""}`}
                >
                  <span className="text-3xl sm:text-5xl font-black">{card.label}</span>
                  <span className="mt-2 text-sm sm:text-base font-semibold opacity-90">
                    {card.subtitle}
                  </span>
                  {ativo && (
                    <div
                      className="absolute bottom-0 left-0 h-4 bg-white/85 transition-none"
                      style={{ width: `${Math.round(progresso * 100)}%` }}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Modal de confirmação para importação de perfil por link/QR */}
      {importPendente && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirmar importação de perfil"
          className="fixed inset-0 z-50 bg-slate-950/90 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-700 p-6 space-y-4">
            <h2 className="text-xl font-bold text-cyan-300">
              Confirmar importação de configuração?
            </h2>
            <p className="text-sm text-slate-300">
              Este link contém um perfil com{" "}
              <strong>{importPendente.profile.paginas.length} página(s)</strong> (
              {importPendente.profile.paginas.map((p) => p.titulo).join(", ")}), permanência de{" "}
              <strong>{importPendente.profile.dwellMs} ms</strong> e grade{" "}
              <strong>{importPendente.profile.gridLayout}</strong>.
            </p>

            {importPendente.hasExternalVoiceConfig && (
              <div className="rounded-xl border border-amber-600/70 bg-amber-950/70 p-3 space-y-2 text-xs text-amber-100">
                <p className="font-bold">Aviso de privacidade:</p>
                <p>
                  O link inclui configuração de servidor de voz externo (
                  {importPendente.profile.ttsProvider}). Por padrão, manteremos a voz local do
                  aparelho para que suas falas não sejam enviadas a terceiros.
                </p>
                <label className="flex items-center gap-2 pt-1 font-semibold">
                  <input
                    type="checkbox"
                    checked={permitirVozExternaImport}
                    onChange={(e) => setPermitirVozExternaImport(e.target.checked)}
                    className="h-4 w-4 accent-amber-400"
                  />
                  Confio neste endereço e quero importar o servidor de voz
                </label>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setImportPendente(null)}
                className="rounded-xl bg-slate-800 px-4 py-2 text-sm font-semibold hover:bg-slate-700"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmarImportacao}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold hover:bg-emerald-500"
              >
                Aplicar configuração
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Assistente de calibração guiada */}
      <CalibrationWizard
        open={modoCalibracao}
        cameraEnabled={cameraEnabled}
        faceDetected={cameraStatus.faceDetected}
        invertY={profile.invertY}
        onStartCamera={startCamera}
        onRecordPoint={recordCalibrationPoint}
        onResetCalibration={resetCalibration}
        onToggleInvertY={alternarInverterY}
        onSaveCalibration={salvarCalibracaoNoPerfil}
        onSpeak={falarComPerfil}
        onClose={() => setModoCalibracao(false)}
      />

      {/* Teclado pelo olhar */}
      <KeyboardScanner
        ref={keyboardRef}
        enabled={modoTeclado}
        paused={pausado}
        dwellMs={profile.dwellMs}
        horizontalZone={cameraStatus.horizontalZone}
        faceDetected={cameraEnabled && cameraStatus.faceDetected}
        eyesClosed={eyesClosed}
        onSpeak={falarComPerfil}
        onStopSpeak={pararFala}
        onClose={() => setModoTeclado(false)}
      />
    </main>
  );
}
