import { renderToBuffer } from "@react-pdf/renderer";
import { CattlePDFDocument } from "@/components/cattle/CattlePDFDocument";
import type { Cattle, FarmSettings } from "@/types";

export async function renderCattlePDF(options: {
  cattle: Cattle;
  allCattle: Cattle[];
  settings: FarmSettings;
  certificateId: string;
  generatedAt: string;
  ownerName: string;
  sampleCopy: boolean;
}) {
  return renderToBuffer(
    <CattlePDFDocument
      cattle={options.cattle}
      allCattle={options.allCattle}
      settings={options.settings}
      certificateId={options.certificateId}
      generatedAt={options.generatedAt}
      ownerName={options.ownerName}
      sampleCopy={options.sampleCopy}
    />,
  );
}
