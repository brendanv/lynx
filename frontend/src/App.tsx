import "@fontsource-variable/inter";
import "@fontsource-variable/newsreader/opsz.css";
import "@fontsource-variable/newsreader/opsz-italic.css";
import "@fontsource-variable/jetbrains-mono";
import "@mantine/core/styles.css";
import "@mantine/spotlight/styles.css";
import "@mantine/notifications/styles.css";
import "@mantine/nprogress/styles.css";
import "@/styles/global.css";

// The theme must be imported before the router: it brings in
// theme.module.css, which has to precede every page and component CSS module
// so those can override the theme's classes.
import { theme, cssVariablesResolver } from "@/theme";
import { MantineProvider } from "@mantine/core";
import Router from "@/Router";
import { Suspense } from "react";
import { PocketBaseProvider } from "@/hooks/usePocketBase";
import { Notifications } from "@mantine/notifications";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";

const queryClient = new QueryClient();

export default function App() {
  return (
    <Suspense>
      <MantineProvider
        theme={theme}
        cssVariablesResolver={cssVariablesResolver}
      >
        <QueryClientProvider client={queryClient}>
          <ReactQueryDevtools initialIsOpen={false} />
          <Notifications />
          <PocketBaseProvider>
            <Router />
          </PocketBaseProvider>
        </QueryClientProvider>
      </MantineProvider>
    </Suspense>
  );
}
