import localFont from "next/font/local";

// TT Hoves Pro font
export const ttHovesPro = localFont({
  src: [
    {
      path: "../public/tt_hoves_pro/TT Hoves Pro Trial Regular.ttf",
      weight: "400",
      style: "normal",
    },
    {
      path: "../public/tt_hoves_pro/TT Hoves Pro Trial Italic.ttf",
      weight: "400",
      style: "italic",
    },
    {
      path: "../public/tt_hoves_pro/TT Hoves Pro Trial Light.ttf",
      weight: "300",
      style: "normal",
    },
    {
      path: "../public/tt_hoves_pro/TT Hoves Pro Trial Medium.ttf",
      weight: "500",
      style: "normal",
    },
    {
      path: "../public/tt_hoves_pro/TT Hoves Pro Trial DemiBold.ttf",
      weight: "600",
      style: "normal",
    },
    {
      path: "../public/tt_hoves_pro/TT Hoves Pro Trial Bold.ttf",
      weight: "700",
      style: "normal",
    },
    {
      path: "../public/tt_hoves_pro/TT Hoves Pro Trial ExtraBold.ttf",
      weight: "800",
      style: "normal",
    },
  ],
  display: "swap",
  variable: "--font-tt-hoves-pro",
});
