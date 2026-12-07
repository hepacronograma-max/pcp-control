"use client";

import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";

/**
 * Último recurso: erro no layout raiz (quando nem a tela de erro normal consegue abrir).
 * Precisa ter <html> e <body> próprios e não usa os estilos globais.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[PCP Control] erro global:", error);
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="pt-BR">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#f8fafc",
          fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
          padding: 16,
        }}
      >
        <div
          style={{
            maxWidth: 420,
            width: "100%",
            background: "#fff",
            border: "1px solid #e2e8f0",
            borderRadius: 8,
            padding: 24,
            textAlign: "center",
          }}
        >
          <h1 style={{ fontSize: 18, color: "#1e293b", margin: "0 0 12px" }}>
            O PCP Control não conseguiu abrir
          </h1>
          <p style={{ fontSize: 14, color: "#475569", margin: "0 0 16px" }}>
            Seus dados estão salvos. Tente de novo em alguns segundos. Se
            continuar, avise o administrador informando o horário e o código
            abaixo.
          </p>
          {error.digest ? (
            <p style={{ fontSize: 12, fontFamily: "monospace", color: "#94a3b8" }}>
              Código: {error.digest}
            </p>
          ) : null}
          <button
            type="button"
            onClick={() => reset()}
            style={{
              height: 36,
              padding: "0 16px",
              borderRadius: 6,
              border: "none",
              background: "#1B4F72",
              color: "#fff",
              fontSize: 14,
              cursor: "pointer",
            }}
          >
            Tentar novamente
          </button>
        </div>
      </body>
    </html>
  );
}
