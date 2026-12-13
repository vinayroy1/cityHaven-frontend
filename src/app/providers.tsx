"use client";

import { useEffect, useState } from "react";
import { ThemeProvider } from "next-themes";
import type { PropsWithChildren } from "react";
import { StoreProvider } from "@/store/Providers";
import { requestLocationPermissionOnce } from "@/lib/permissions";
import { captureFirstTouch } from "@/lib/attribution";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import dynamic from "next/dynamic";
import { Toaster } from "@/components/ui/sonner";
import { NavigationBridgeProvider } from "@/components/navigation/NavigationBridgeProvider";
import { CountryBootstrap } from "@/components/country/CountryBootstrap";

const QuickSignupModal = dynamic(() => import("@/components/auth/QuickSignupModal").then((m) => m.QuickSignupModal), {
  ssr: false,
});

const BuyCreditsModal = dynamic(() => import("@/components/billing/BuyCreditsModal").then((m) => m.BuyCreditsModal), {
  ssr: false,
});

const VerifyAccountBar = dynamic(() => import("@/components/auth/VerifyAccountBar").then((m) => m.VerifyAccountBar), {
  ssr: false,
});

const WelcomeCreditModal = dynamic(
  () => import("@/components/marketing/WelcomeCreditModal").then((m) => m.WelcomeCreditModal),
  { ssr: false }
);

export function Providers({ children }: PropsWithChildren) {
  const [queryClient] = useState(() => new QueryClient());

  useEffect(() => {
    captureFirstTouch();
    void requestLocationPermissionOnce({ storageKey: "globalLocationPermissionAsked" });
  }, []);

  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
      <QueryClientProvider client={queryClient}>
        <StoreProvider>
          <NavigationBridgeProvider>
            <CountryBootstrap />
            {children}
            <Toaster position="top-center" richColors closeButton duration={4000} />
            <WelcomeCreditModal />
            <QuickSignupModal />
            <BuyCreditsModal />
            <VerifyAccountBar />
          </NavigationBridgeProvider>
        </StoreProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
