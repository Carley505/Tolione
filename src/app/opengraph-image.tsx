import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const alt =
  "Tolione GS — Your nonprofit's trusted back office (Innovate, Deliver, Grow)";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default async function Image() {
  const logoBuffer = await readFile(
    join(process.cwd(), "public/brand/tolione-logo-navy.jpg")
  );
  const logoSrc = `data:image/jpeg;base64,${logoBuffer.toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px",
          background:
            "linear-gradient(135deg, #020C30 0%, #041447 55%, #082567 100%)",
          color: "#FFFFFF",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              display: "flex",
              background: "#FFFFFF",
              borderRadius: "14px",
              padding: "14px 22px",
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={logoSrc}
              alt="Tolione GS"
              width={270}
              height={90}
              style={{ objectFit: "contain" }}
            />
          </div>
          <div
            style={{
              display: "flex",
              color: "#00B4FF",
              fontSize: 18,
              fontWeight: 700,
              letterSpacing: "0.18em",
            }}
          >
            INNOVATE • DELIVER • GROW
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div
            style={{
              display: "flex",
              fontSize: 58,
              fontWeight: 700,
              lineHeight: 1.12,
              maxWidth: "960px",
            }}
          >
            Your nonprofit&apos;s trusted back office
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 28,
              color: "#CBD5E1",
              lineHeight: 1.4,
              maxWidth: "920px",
            }}
          >
            Accurate books, strong grant applications and practical management
            support across North America and East Africa.
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
