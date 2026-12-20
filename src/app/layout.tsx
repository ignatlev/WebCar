import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { ToastProvider } from "@/components/ui/toast";
import { siteUrl } from "@/lib/site";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ variable: "--font-jakarta", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: "WebCar — Car Rental in Latvia",
    template: "%s | WebCar",
  },
  description:
    "Rent economy, family, electric and luxury cars from WebCar branches in Rīga, Rīga Airport, Jūrmala and Liepāja. Transparent daily prices in euro and instant online booking.",
  applicationName: "WebCar",
  openGraph: {
    type: "website",
    siteName: "WebCar",
    locale: "en_LV",
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: "#4935C8",
  width: "device-width",
  initialScale: 1,
};

const themeScript = `try{if(localStorage.getItem('webcar-theme')==='dark')document.documentElement.classList.add('dark')}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${jakarta.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full font-sans">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
