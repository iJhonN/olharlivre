"use client";

import Link from "next/link";

export default function CuidadorError({
    error,
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    const limparPerfilCorrompido = () => {
        if (typeof window !== "undefined") {
            window.localStorage.removeItem("olhar-livre:profile:v1");
        }
        reset();
    };

    return (
        <main className="min-h-screen bg-slate-950 text-slate-100 p-6 flex items-center justify-center">
            <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-rose-700/60 p-6 space-y-4">
                <h1 className="text-xl font-bold text-rose-300">
                    Ocorreu um erro no Painel do Cuidador
                </h1>
                <p className="text-sm text-slate-300">
                    {error.message || "Não foi possível renderizar o painel."}
                </p>
                <div className="flex flex-wrap gap-2">
                    <button
                        type="button"
                        onClick={reset}
                        className="rounded-xl bg-cyan-700 px-4 py-2 text-sm font-semibold hover:bg-cyan-600"
                    >
                        Tentar novamente
                    </button>
                    <button
                        type="button"
                        onClick={limparPerfilCorrompido}
                        className="rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold hover:bg-amber-500"
                    >
                        Restaurar perfil padrão
                    </button>
                    <Link
                        href="/"
                        className="rounded-xl bg-slate-800 px-4 py-2 text-sm font-semibold hover:bg-slate-700"
                    >
                        Voltar ao app
                    </Link>
                </div>
            </div>
        </main>
    );
}
