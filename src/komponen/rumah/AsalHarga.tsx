import { ExternalLink } from "lucide-react";
import { asalHarga } from "@/data/katalog";
import type { ItemKatalogRumah } from "@/data/tipe";
import { tanggalPendek } from "@/lib/format";

/** Dari mana harga sebuah tipe rumah, beserta tanggal dan tautannya. */
export function AsalHarga({ rumah: x }: { rumah: ItemKatalogRumah }) {
  const { label, tautan } = asalHarga(x);
  return (
    <p className="t-kecil mt-auto text-teks-redup">
      {label}
      {x.diambil_pada ? `, ${tanggalPendek(x.diambil_pada)}` : ""}
      {x.sumber_url?.startsWith("https://") ? (
        <>
          {" · "}
          <a href={x.sumber_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-aksen-teks underline underline-offset-2">
            {tautan}
            <ExternalLink className="size-3.5" aria-hidden />
          </a>
        </>
      ) : null}
    </p>
  );
}
