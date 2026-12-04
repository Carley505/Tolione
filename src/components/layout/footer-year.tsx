import { cacheLife } from "next/cache";

export async function FooterYear() {
  "use cache";
  cacheLife("max");
  return <>{new Date().getUTCFullYear()}</>;
}
