import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Fluxo",
  description: "Suas finanças conectadas ao banco, em um lugar só.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Fluxo", statusBarStyle: "black" },
  icons: { apple: "/apple-touch-icon.png", icon: "/icon-192.png" },
};

export const viewport: Viewport = { themeColor: "#0B0D12", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
