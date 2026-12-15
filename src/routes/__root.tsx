import type { QueryClient } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { LanguageProvider } from "@/contexts/LanguageProvider";
import { resolveInitialLanguage } from "@/lib/language-preference";
import { siteSettingsQuery } from "@/lib/queries";

import appCss from "../styles.css?url";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Dignity" },
      {
        name: "description",
        content: "An academic initiative dedicated to research, dialogue, and human dignity.",
      },
      { property: "og:title", content: "Dignity Academic Initiative" },
      { property: "og:type", content: "website" },
    ],
    links: [
      { rel: "icon", type: "image/png", href: "/dignity-icon.png" },
      // Home-screen shortcuts: iOS reads apple-touch-icon, Android the
      // manifest. Both are square on white -- iOS fills a transparent icon
      // with black, and the logo itself isn't square.
      { rel: "apple-touch-icon", sizes: "180x180", href: "/apple-touch-icon.png" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "stylesheet", href: appCss },
    ],
  }),
  // Resolved here rather than inside the provider so the value is decided once
  // on the server and shipped to the client with the rest of the loader data.
  // Resolving it independently on each side risks the two disagreeing, which
  // would hydrate the page in a different language than it was rendered in.
  //
  // Site Settings (menu labels, homepage text, footer) is on every page, so it
  // is fetched here, before the page is rendered, rather than after it appears.
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(siteSettingsQuery);
    return { initialLanguage: resolveInitialLanguage() };
  },
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: React.ReactNode }) {
  // The page's language, direction and Arabic font are written into the HTML
  // the server sends, so an Arabic page doesn't first appear left-to-right in
  // the English font. LanguageProvider keeps them in step when the reader
  // switches language.
  const { initialLanguage } = Route.useLoaderData();
  const isArabic = initialLanguage === "ar";

  return (
    <html
      lang={initialLanguage}
      dir={isArabic ? "rtl" : "ltr"}
      className={isArabic ? "lang-ar" : undefined}
    >
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { initialLanguage } = Route.useLoaderData();

  return (
    <LanguageProvider initialLanguage={initialLanguage}>
      <Outlet />
    </LanguageProvider>
  );
}
