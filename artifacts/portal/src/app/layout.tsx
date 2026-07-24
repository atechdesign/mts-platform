"use client";
import { CssBaseline } from "@mui/material";
import { ThemeProvider } from "@mui/material/styles";
import { Provider } from "react-redux";
import { store } from "@/shared/store/index";
import "@/shared/styles/globals.css";
import { Providers } from "@/shared/i18n/i18n_providers";
import AppThemeProvider from "@/shared/theme/AppThemeProvider";
import dynamic from "next/dynamic";
import Loading from "./loading";
import { Suspense } from "react";
import FaviconUpdater from "./FaviconUpdater";
import ClickSpark from "@/shared/components/ClickSpark";
const ClientOnly = dynamic(() => import("@/shared/components/client-wrapper"), {
  ssr: false,
});

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="lo" suppressHydrationWarning>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png?v=2" />
        <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png?v=2" />
        <link rel="icon" type="image/png" href="/favicon.png?v=2" />
        <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=2" />
        <link rel="manifest" href="/site.webmanifest" />
        <title>Mineral Tracking System</title>
      </head>
      <body>
        <FaviconUpdater />
        <ClientOnly>
          <Suspense fallback={<Loading />}>
            <Provider store={store}>
              <AppThemeProvider>
                <Providers>
                  <ClickSpark sparkColor="#818cf8" sparkSize={10} sparkRadius={18} sparkCount={8} duration={500}>
                    {children}
                  </ClickSpark>
                </Providers>
              </AppThemeProvider>
            </Provider>
          </Suspense>
        </ClientOnly>
      </body>
    </html>
  );
}
