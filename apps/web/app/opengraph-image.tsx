import { ImageResponse } from "next/og";

export const alt = "Tchiva — encontre serviços em Angola";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 80,
        background: "#0a3a37",
        color: "white",
      }}
    >
      <div style={{ fontSize: 56, fontWeight: 700 }}>Tchiva</div>
      <div style={{ fontSize: 84, lineHeight: 1.1, fontWeight: 700, maxWidth: 960 }}>
        Saiba o que levar, quanto custa e onde ir.
      </div>
      <div style={{ fontSize: 34, color: "#9fd0c9" }}>Serviços em Angola, com o estado da informação à vista</div>
    </div>,
    size,
  );
}
