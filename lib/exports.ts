import type { Assessment, AssessmentResult } from "@/lib/types";
export async function exportAssessmentExcel(
  assessment: Assessment,
  results: AssessmentResult[],
) {
  const { zipSync, strToU8 } = await import("fflate");
  const escape = (value: unknown) =>
    String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  const rows: unknown[][] = [
    ["Student", "Score", "Total", "Percentage", "Submitted"],
    ...results.map((r) => [
      r.studentName,
      r.score,
      r.total,
      Math.round((r.score / r.total) * 100) / 100,
      r.submittedAt,
    ]),
  ];
  const sheetRows = rows
    .map(
      (row, ri) =>
        `<row r="${ri + 1}">${row
          .map((value, ci) => {
            const ref = `${String.fromCharCode(65 + ci)}${ri + 1}`;
            return typeof value === "number"
              ? `<c r="${ref}"><v>${value}</v></c>`
              : `<c r="${ref}" t="inlineStr"><is><t>${escape(value)}</t></is></c>`;
          })
          .join("")}</row>`,
    )
    .join("");
  const files: Record<string, Uint8Array> = {
    "[Content_Types].xml": strToU8(
      '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    ),
    "_rels/.rels": strToU8(
      '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    ),
    "xl/workbook.xml": strToU8(
      '<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Formal results" sheetId="1" r:id="rId1"/></sheets></workbook>',
    ),
    "xl/_rels/workbook.xml.rels": strToU8(
      '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
    ),
    "xl/worksheets/sheet1.xml": strToU8(
      `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${sheetRows}</sheetData></worksheet>`,
    ),
  };
  const bytes = zipSync(files, { level: 6 });
  const blob = new Blob([bytes as BlobPart], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  downloadBlob(blob, `${safeName(assessment.title)}-results.xlsx`);
}
export async function exportAssessmentPdf(
  assessment: Assessment,
  results: AssessmentResult[],
) {
  const pdfMake = (await import("pdfmake/build/pdfmake")).default;
  const fonts = (await import("pdfmake/build/vfs_fonts")).default;
  pdfMake.vfs = fonts;
  pdfMake
    .createPdf({
      pageMargins: [40, 48, 40, 48],
      defaultStyle: { font: "Roboto", fontSize: 10 },
      content: [
        { text: assessment.title, style: "header" },
        {
          text: "Formal assessment results — separate from practice progress",
          margin: [0, 4, 0, 20],
        },
        {
          table: {
            headerRows: 1,
            widths: ["*", "auto", "auto", "auto"],
            body: [
              ["Student", "Score", "Percent", "Submitted"],
              ...results.map((r) => [
                r.studentName,
                `${r.score}/${r.total}`,
                `${Math.round((r.score / r.total) * 100)}%`,
                new Date(r.submittedAt).toLocaleDateString(),
              ]),
            ],
          },
          layout: "lightHorizontalLines",
        },
      ],
      styles: { header: { fontSize: 20, bold: true } },
    })
    .download(`${safeName(assessment.title)}-results.pdf`);
}
const safeName = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9а-яё]+/gi, "-")
    .replace(/^-|-$/g, "") || "assessment";

function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
