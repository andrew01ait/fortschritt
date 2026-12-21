import type { Metadata, Viewport } from "next";
export const viewport:Viewport={width:"device-width",initialScale:1,viewportFit:"cover",themeColor:"#ffffff"};
export const metadata:Metadata={title:"fort.schritt",description:"Wie weit kommst du zu Fuß? Sieh deine Strecke auf der Karte, sammle Städte und fordere deine Freunde heraus.",manifest:"/manifest.webmanifest",icons:{icon:"/favicon.svg?v=b51",apple:"/icon-192.png?v=b51"}};
export default function RootLayout({children}:{children:React.ReactNode}) {
  return <html lang="de-AT"><head><link rel="modulepreload" href="/main.js"/><link rel="modulepreload" href="/postcards.js"/><link rel="stylesheet" href="/lib/leaflet.css"/><link rel="stylesheet" href="/style.css"/><meta name="referrer" content="no-referrer"/></head><body>{children}</body></html>;
}
